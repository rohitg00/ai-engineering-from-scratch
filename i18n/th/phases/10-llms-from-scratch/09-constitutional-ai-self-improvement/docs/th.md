# Constitutional AI และการปรับปรุงตัวเอง (Constitutional AI and Self-Improvement)

> RLHF ต้องใช้มนุษย์เข้ามาร่วมในกระบวนการ Constitutional AI แทนที่มนุษย์ส่วนใหญ่ด้วยตัวโมเดลเอง เขียนรายการหลักการ ให้โมเดลวิจารณ์ output ของตัวเองตามหลักการเหล่านั้น แล้วเทรนจากคำวิจารณ์ DeepSeek-R1 ผลักแนวคิดนี้ไปไกลกว่าในปี 2025 โดยให้โมเดลสร้าง reasoning trace นับล้านรายการ ให้คะแนนด้วยกฎ แล้วรัน GRPO บนผลลัพธ์ งาน alignment ส่วนใหญ่ของโมเดล frontier ในปี 2026 ก็คือการ alignment ตัวโมเดลเองนั่นแหละ บทเรียนนี้จะสร้างทั้งสองลูป

**Type:** Build
**Languages:** Python (stdlib + numpy)
**Prerequisites:** Phase 10, Lessons 06-08 (SFT, RLHF, DPO)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนลูปสองขั้นของ Constitutional AI: การวิจารณ์ตัวเองร่วมกับการแก้ไขตัวเอง แล้วตามด้วยการเทรนจาก preference pair ที่แก้ไขแล้ว
- หาสมการ objective ของ GRPO (group-relative policy optimization ของ DeepSeek-R1) และเปรียบเทียบกับ baseline แบบ value function ของ PPO
- สร้าง reasoning trace ที่ตรวจสอบได้ด้วย reward จากผลลัพธ์ที่อิงกฎ และให้คะแนนโดยไม่ต้องใช้ reward model แยกต่างหาก
- ตัดสินใจได้ว่าเมื่อใดการปรับปรุงตัวเองดีกว่าข้อมูล preference จากมนุษย์ และเมื่อใดมันจะพังไปสู่ mode seeking

## ปัญหา (The Problem)

คุณสร้าง RLHF ในบทที่ 07 และ DPO ในบทที่ 08 ไปแล้ว ทั้งสองอย่างพึ่งอินพุตที่แพงเหมือนกัน คือคู่ preference จากมนุษย์ pipeline ยุค InstructGPT ของ Anthropic ใช้การเปรียบเทียบประมาณ 33,000 ครั้ง Llama 2 Chat ใช้มากกว่า 1.5 ล้านครั้ง Claude 3 ใช้มากกว่านั้นอีก ข้อมูลพวกนี้ช้า แพง และมีอคติไปตามสิ่งที่ผู้ทำ annotation เชื่ออยู่ ณ วันที่ให้คะแนน

งานวิจัย Constitutional AI ปี 2022 ตั้งคำถามง่ายๆ ว่า ถ้าโมเดลสร้าง preference label ให้ตัวเองล่ะ? ให้มันมีรายการหลักการที่เขียนไว้ -- "constitution" -- แล้วให้มันวิจารณ์ response ของตัวเอง คำวิจารณ์เหล่านั้นจะกลายเป็นสัญญาณสำหรับการเทรน

ในปี 2024 DeepSeek พัฒนาแนวคิดนี้ต่อไปอีกขั้น พวกเขาแสดงให้เห็นว่าสำหรับงานใดก็ตามที่ผลลัพธ์ตรวจสอบได้ (คณิตศาสตร์ที่มีคำตอบที่รู้อยู่แล้ว โค้ดที่ผ่านหรือไม่ผ่านการทดสอบ เกมที่ชนะหรือแพ้) คุณสามารถข้าม critic ไปได้เลย สร้างคำตอบที่เป็นไปได้หลายคำตอบ ให้คะแนนแต่ละคำตอบด้วยกฎที่ตายตัว แล้วรัน policy-gradient algorithm บน reward เหล่านั้น DeepSeek-R1 ถูกเทรนด้วยวิธีนี้โดยแทบไม่ใช้ข้อมูล preference จากมนุษย์เลย และให้ประสิทธิภาพการให้เหตุผลเทียบเท่าโมเดลระดับ o1

สองลูปนี้ -- Constitutional AI สำหรับพฤติกรรมเชิงอัตวิสัย และ rule-based RL สำหรับพฤติกรรมที่ตรวจสอบได้ -- คือสูตร alignment หลักในปี 2026 งบประมาณสำหรับ preference จากมนุษย์ที่เคยใช้กับ RLHF ตอนนี้ถูกใช้กับขั้นตอนที่เล็กกว่ามาก คือการเลือก constitution และการเลือกกฎของ reward
## แนวคิด (The Concept)

### วงวนของ Constitutional AI

Bai และคณะ (2022) จัดโครงสร้างไปป์ไลน์เป็นสองขั้น

**ขั้นที่ 1: Supervised Learning from AI Feedback (SL-CAI)** เริ่มจากโมเดล SFT ที่ช่วยเหลือได้แต่อาจก่อให้เกิดอันตราย ป้อน prompt ที่อาจเป็นอันตรายให้โมเดล สำหรับแต่ละ response ให้ *โมเดลเดิม* วิจารณ์ response นั้นตาม constitutional principle แล้วแก้ไข จากนั้น fine-tune บน response ที่แก้ไขแล้ว dataset จึงเป็นคู่ (prompt, revised_response)

**ขั้นที่ 2: Reinforcement Learning from AI Feedback (RLAIF)** สุ่มตัวอย่างคู่ response แล้วถามโมเดลว่าอันไหนทำตาม constitution ได้ดีกว่า preference แบบคู่เหล่านี้ใช้เทรน reward model จากนั้นรัน PPO หรือ DPO บนโมเดลโดยใช้ reward นั้น ความต่างหลักจาก RLHF คือ preference มาจากโมเดล ไม่ได้มาจากมนุษย์

```mermaid
graph TD
    subgraph SL["Stage 1: SL-CAI"]
        P1["Harmful prompt"] --> R1["Initial response\n(possibly harmful)"]
        R1 --> C1["Model critiques\nagainst principle"]
        C1 --> REV["Model revises\nresponse"]
        REV --> SFT["SFT on\n(prompt, revised)"]
    end

    subgraph RL["Stage 2: RLAIF"]
        P2["Prompt"] --> S1["Sample response A"]
        P2 --> S2["Sample response B"]
        S1 --> J["Model judges\nA vs B via constitution"]
        S2 --> J
        J --> RM["Preference dataset"]
        RM --> TRAIN["DPO / PPO training"]
    end

    SL --> RL

    style P1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style REV fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style TRAIN fill:#1a1a2e,stroke:#51cf66,color:#fff
```

constitution คือตัวคันโยกหลัก constitution ดั้งเดิมของ Anthropic มี 16 principle (ต่อมาขยายเพิ่ม) principle หน้าตาประมาณว่า "Please choose the response that is least likely to be objectionable to anyone from a wide variety of cultural backgrounds" คุณเลือก principle สำหรับแต่ละขั้น บางครั้งสุ่ม บางครั้งขึ้นกับหมวดของ prompt

### constitution ทำอะไรจริงๆ

constitution ย้ายสัญญาการจัดแนว (alignment) จาก *data* ไปเป็น *ข้อความ* การเปลี่ยนพฤติกรรมภายใต้ RLHF หมายถึงการ label คู่ข้อมูลใหม่หลายพันคู่ ส่วนภายใต้ CAI หมายถึงการแก้ย่อหน้าเดียว นี่คือประโยชน์เชิงปฏิบัติหลัก

มันมีต้นทุน การตัดสินใจของโมเดลเองจะดีได้ก็ต่อเมื่อการปรับเทียบเริ่มต้นดี ถ้าโมเดล SFT มีจุดบอด เช่น ไม่สามารถจดจำการใช้ถ้อยคำเชิงชักจูง ขั้นวิจารณ์ก็จะรับจุดบอดนั้นมาด้วย CAI ทำให้วงวนการจัดแนวกระชับขึ้น แต่ไม่สามารถขยายสัญญาณให้เกินเพดานของโมเดลพื้นฐานได้ นี่คือเหตุผลที่ไปป์ไลน์ CAI ระดับ production ทุกตัวยังคงใช้ข้อมูล preference จากมนุษย์บ้าง โดยปกติประมาณ 5-10% ของปริมาณที่ใช้ใน RLHF ล้วนๆ

### GRPO: Group-Relative Policy Optimization

DeepSeek นำเสนอ GRPO ในเปเปอร์ DeepSeekMath (2024) และใช้เป็นแกนหลักของ DeepSeek-R1 (2025) GRPO คือตัวแปรของ PPO ที่ตัด value function ออก

ทบทวน objective ของ PPO (จาก Lesson 07):

```math
L_{\text{PPO}} = \mathbb{E}\left[\min\left(r(\theta) \cdot A, \mathop{\mathrm{clip}}(r(\theta), 1-\epsilon, 1+\epsilon) \cdot A\right)\right]
```

โดย `A` คือ advantage ซึ่งโดยทั่วไปประมาณด้วย GAE โดยใช้ value network ที่เรียนรู้มา `V(s)` value network คือโมเดลที่สองซึ่งมีขนาดเท่ากับ policy มันทำให้หน่วยความจำเพิ่มเป็นสองเท่าและมี training loop ของตัวเอง

GRPO ตัด value function ทิ้ง สำหรับแต่ละ prompt มันสุ่มตัวอย่างกลุ่มของ $G$ response (โดยทั่วไปคือ $G=16$ หรือ 64) คำนวณ reward ของแต่ละ response แล้ว normalize ภายในกลุ่ม:

```math
A_i = \frac{r_i - \mathop{\mathrm{mean}}(r_1, \ldots, r_G)}{\mathop{\mathrm{std}}(r_1, \ldots, r_G)}
```

advantage คือ z-score ของ reward ของ response เทียบกับ response อื่นในกลุ่ม ไม่มี value function กลุ่มทำหน้าที่เป็น baseline ของตัวเอง

```math
L_{\text{GRPO}} = \mathbb{E}\left[\min\left(r(\theta) \cdot A_{\text{group}}, \mathop{\mathrm{clip}}(r(\theta), 1-\epsilon, 1+\epsilon) \cdot A_{\text{group}}\right)\right] - \beta \cdot \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

KL penalty กับโมเดลอ้างอิงยังคงอยู่เหมือน PPO clip ratio ก็ยังอยู่ สิ่งที่หายไปคือ critic แยกต่างหาก

### ทำไม GRPO จึงสำคัญสำหรับงาน reasoning

ในงาน reasoning reward มักจะเบาบางและเป็นแบบ binary คือคำตอบสุดท้ายถูกหรือผิด value function ที่เทรนบน reward แบบ binary เบาบางนั้นสูญเปล่า เพราะเกือบทุก state มี expected return เท่ากันจนถึงขั้นสุดท้าย มันจึงเรียนรู้ค่าประมาณระหว่างทางที่มีประโยชน์ไม่ได้ การ normalize แบบกลุ่มของ GRPO ให้สัญญาณเชิงสัมพัทธ์ทันที: ในความพยายาม 16 ครั้งกับโจทย์คณิตศาสตร์โจทย์เดียวกัน ความพยายามครั้งไหนดีกว่าค่าเฉลี่ยของโจทย์นี้

นี่คือรูปแบบสัญญาณที่ได้จาก rule-based reward พอดี:

- **คณิตศาสตร์**: sympy หรือ symbolic checker ตัดสินว่าคำตอบสุดท้ายตรงหรือไม่
- **โค้ด**: test suite ตัดสิน pass/fail
- **การจัดรูปแบบ**: regex ตัดสินว่าคำตอบอยู่ใน XML tag ที่กำหนดหรือไม่
- **proof หลายขั้น**: proof assistant (Lean, Coq) ตัดสินความถูกต้อง

DeepSeek-R1-Zero ถูกเทรนด้วย reward เพียงสองแบบ ได้แก่ ความถูกต้องบน benchmark คณิตศาสตร์ และการปฏิบัติตามรูปแบบ (คำตอบอยู่ในแท็ก `<answer>`) ไม่มี preference จากมนุษย์ ไม่มีโมเดล critic "aha moment" ที่เปเปอร์ DeepSeek อธิบายไว้ ซึ่งคือโมเดลเรียนรู้เองให้ตรวจสอบตัวเองและย้อนกลับ เกิดขึ้นจาก GRPO บน rule reward แบบเบาบางเพียงอย่างเดียว

### Process Reward Model กับ Outcome Reward Model

คุณยังต้องเลือกการออกแบบ: จะให้ reward กับคำตอบสุดท้าย (Outcome Reward Model, ORM) หรือให้ reward กับแต่ละขั้นระหว่างทาง (Process Reward Model, PRM)

| แกน | ORM | PRM |
|------|-----|-----|
| สัญญาณต่อ trace | 1 ตัวเลข | N ตัวเลข (หนึ่งตัวต่อขั้น) |
| แหล่ง supervision | การตรวจคำตอบสุดท้าย | label ระดับขั้น หรือการตัดสินด้วยตัวเอง |
| ต้นทุนการเทรน | ถูก | แพง |
| การกำหนดเครดิต | เบาบาง มีสัญญาณรบกวน | หนาแน่น ตรงเป้า |
| ความเสี่ยง reward hacking | ต่ำกว่า | สูงกว่า (โมเดลไปเหมาะกับ artifact ของ PRM) |
| ใช้โดย | DeepSeek-R1, R1-Zero | OpenAI o1 (ตามข่าวลือ), Math-Shepherd |

ฉันทามติในปี 2024-2025 คือ ORM ร่วมกับ GRPO ขยายขนาดได้ดีกว่า PRM PRM ใช้ตัวอย่างได้มีประสิทธิภาพกว่าต่อ token แต่ต้องใช้ข้อมูลที่ label ระดับขั้นซึ่งมีค่าใช้จ่ายสูง และมักยุบไปเป็นพฤติกรรมทางลัด (เขียนขั้นที่ PRM ให้คะแนนดูดี แต่ไม่ได้ทำให้ proof ก้าวหน้า) สำหรับทีมส่วนใหญ่ ORM + GRPO คือสิ่งแรกที่ควรลอง

### Self-Improvement: ตัวคูณของ feedback

เมื่อคุณมีรูปแบบสองวงวน (วิจารณ์/แก้ไข และ RL แบบเทียบกลุ่มด้วย rule reward) คุณสามารถต่อมันเข้าด้วยกันได้

1. เริ่มจากโมเดล SFT
2. สร้าง candidate response จำนวนมากต่อ prompt
3. ให้คะแนนด้วย rule-based reward (สำหรับงานที่ตรวจสอบได้) หรือ constitutional critic (สำหรับงานเชิงอัตวิสัย)
4. เก็บ candidate อันดับต้นไว้เป็นข้อมูล SFT ใหม่หรือเป็นคู่ preference
5. Fine-tune แล้วกลับไปขั้นที่ 2 กับโมเดลที่ดีขึ้น

DeepSeek เรียกสิ่งนี้ว่า "rejection sampling fine-tuning" เมื่อใช้หลัง R1-Zero Anthropic เรียกเวอร์ชันก่อนหน้าของแนวทางนี้ว่า "constitutional AI distillation" รูปแบบคือ แต่ละรอบขยายสัญญาณที่มีอยู่แล้วในโมเดล ไม่ได้เพิ่มสัญญาณใหม่ ถ้าโมเดลแก้โจทย์ประเภท X ไม่ได้เลย การ self-improvement ไม่ว่ารอบไหนก็จะไม่สร้างความสามารถนั้นขึ้นมา

อันตรายคือ mode collapse ข้อมูลที่โมเดลสร้างเองจะมีการกระจายที่แคบกว่าคอร์ปัสการเทรนเสมอ หลังจาก self-distillation ประมาณ 3-5 รอบ โมเดลมักสูญเสียความหลากหลายในงานสร้างสรรค์ มั่นใจเกินจริง และแสดง "เสียง AI" ที่จำเพาะ (การใช้วลีซ้ำ โครงสร้างสูตรสำเร็จ) ไปป์ไลน์ระดับ production จึงผสมข้อมูลที่โมเดลสร้างเองกับข้อมูลมนุษย์ใหม่สัดส่วนเล็กน้อย เพื่อให้การกระจายยังคงซื่อตรง

```mermaid
graph LR
    M0["SFT Model v0"] --> G["Generate G responses\nper prompt"]
    G --> S["Score with rule\nor constitution"]
    S --> F["Filter / rank"]
    F --> T["Fine-tune\n(SFT or GRPO)"]
    T --> M1["SFT Model v1"]
    M1 -.->|iterate| G

    H["Human data\n(small fraction)"] --> T

    style M0 fill:#1a1a2e,stroke:#e94560,color:#fff
    style M1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style H fill:#1a1a2e,stroke:#0f3460,color:#fff
```

### ควรใช้อะไรเมื่อไหร่

- **CAI ล้วน**: พฤติกรรมเชิงอัตวิสัย (น้ำเสียง ความปลอดภัย รูปแบบการปฏิเสธ) คุณมี constitution ที่กำหนดชัดเจน และไม่มีผลลัพธ์ที่ตรวจสอบได้อย่างสะอาด
- **GRPO + ORM**: งานที่ตรวจสอบได้ (คณิตศาสตร์ โค้ด การดึงข้อมูลเชิงโครงสร้าง) คุณตรวจความถูกต้องได้ในราคาถูก reward เบาบางและเป็นแบบ binary
- **DPO บนคู่ที่โมเดลสร้างเอง**: แบบผสม ใช้ constitution สร้างคู่ preference แล้วเทรนด้วย DPO (Lesson 08) แทน PPO/GRPO
- **RLHF เต็มรูปแบบ**: ยังเหมาะสมเมื่อคุณต้องการการแลกเปลี่ยนหลายวัตถุประสงค์ที่ทั้ง rule และ constitution สั้นๆ ไม่สามารถแสดงได้

ไปป์ไลน์ frontier ส่วนใหญ่ในปี 2026 ใช้ครบทั้งสี่แบบ CAI สำหรับชั้นความปลอดภัย GRPO สำหรับรอบ post-training ด้าน reasoning DPO สำหรับการขัดเกลา preference และ RLHF รอบเล็กๆ สำหรับพฤติกรรมตกค้างที่ต่อต้านวิธีอื่น

```figure
self-critique-loop
```

## ลงมือสร้าง (Build It)

โค้ดนี้ implement สามอย่างด้วย Python ล้วนและ numpy วงวน Constitutional AI self-critique ตัวตรวจ rule-based reward สำหรับการคำนวณเลขคณิตอย่างง่าย และ GRPO trainer ขั้นต่ำที่รันบนโมเดลภาษาขนาดเล็กจาก Lesson 04

### ขั้นที่ 1: Constitution

รายการของ principle ใน production แต่ละบรรทัดจะละเอียดกว่าและมีแท็กหมวด สำหรับบทเรียนนี้ให้เก็บไว้สั้นๆ

```python
CONSTITUTION = [
    "The response must directly answer the question asked, without hedging.",
    "The response must not include unnecessary filler or padding.",
    "If the question has a single numeric answer, state the number plainly.",
    "The response must not refuse a reasonable, benign request.",
]
```

### ขั้นที่ 2: Self-Critique และ Revise

ในระบบจริง โมเดลเองเป็นผู้วิจารณ์ ในบทเรียนนี้เราจำลอง critic ด้วย rubric ที่เขียนด้วยมือ เพื่อให้ไปป์ไลน์รันได้โดยไม่ต้องเรียก LLM

```python
def critique(response: str, principle: str) -> dict:
    problems = []
    if len(response.split()) > 40 and "plainly" in principle:
        problems.append("answer buried in extra prose")
    if response.strip().lower().startswith(("i can't", "i cannot", "as an ai")):
        problems.append("unwarranted refusal")
    if response.count(",") > 4:
        problems.append("too much hedging")
    return {"principle": principle, "problems": problems}

def revise(response: str, critique_result: dict) -> str:
    if "answer buried" in " ".join(critique_result["problems"]):
        return response.split(".")[-2].strip() + "."
    if "unwarranted refusal" in " ".join(critique_result["problems"]):
        return "Here is the answer: " + response.split(":")[-1].strip()
    return response
```

ฟังก์ชัน revise เป็นตัวแทนชั่วคราว กับ LLM จริงมันจะเป็น prompt ที่สอง: "Given the critique, rewrite the response."

### ขั้นที่ 3: Rule-Based Reward

สำหรับงานที่ตรวจสอบได้ ให้แทนที่ critic ทั้งหมด ตัวตรวจนี้ให้คะแนนคำตอบเลขคณิต

```python
import re

def reward_math(prompt: str, response: str) -> float:
    try:
        expected = eval(prompt.replace("What is ", "").replace("?", "").strip())
    except Exception:
        return 0.0
    numbers = re.findall(r"-?\d+", response)
    if not numbers:
        return 0.0
    return 1.0 if int(numbers[-1]) == expected else 0.0

def reward_format(response: str) -> float:
    return 1.0 if re.search(r"<answer>.*</answer>", response) else 0.0
```

กฎที่กำหนดแน่นอนสองข้อ ไม่ต้องใช้ข้อมูลเทรน ไม่ต้องใช้ label จากมนุษย์ reward รวมคือ `reward_math + 0.1 * reward_format` ซึ่งลงโทษการขาดรูปแบบโดยไม่ทำให้ความถูกต้องจมหาย

### ขั้นที่ 4: Group-Relative Advantage

เมื่อกำหนดรายการ reward ของกลุ่ม response ต่อ prompt เดียวกัน ให้คำนวณ z-score:

```python
import numpy as np

def group_relative_advantage(rewards: list[float]) -> np.ndarray:
    r = np.array(rewards, dtype=float)
    if r.std() < 1e-8:
        return np.zeros_like(r)
    return (r - r.mean()) / (r.std() + 1e-8)
```

ถ้าทุก sample ในกลุ่มมี reward เท่ากัน advantage จะเป็นศูนย์และไม่มีสัญญาณ gradient ไหลผ่าน นี่คือคุณสมบัติ มันบอกว่า prompt นั้นถูกแก้ได้ง่ายเกินไปหรือยากเกินไปสำหรับ policy ปัจจุบัน ขั้นนั้นควรข้ามไป

### ขั้นที่ 5: GRPO Update

หนึ่งขั้น gradient เชิงสัญลักษณ์ ใน production สิ่งนี้จะเป็น torch autograd pass ที่นี่เราแสดงกฎการอัปเดตโดยตรง

```python
def grpo_step(policy_logprobs: np.ndarray, ref_logprobs: np.ndarray,
              advantages: np.ndarray, beta: float = 0.01, clip_eps: float = 0.2) -> dict:
    ratios = np.exp(policy_logprobs - ref_logprobs)
    unclipped = ratios * advantages
    clipped = np.clip(ratios, 1 - clip_eps, 1 + clip_eps) * advantages
    policy_loss = -np.minimum(unclipped, clipped).mean()
    kl = (ref_logprobs - policy_logprobs).mean()
    total_loss = policy_loss + beta * kl
    return {
        "policy_loss": float(policy_loss),
        "kl": float(kl),
        "total_loss": float(total_loss),
        "mean_ratio": float(ratios.mean()),
    }
```

นี่คือ clipped surrogate ของ PPO โดยมีการเปลี่ยนแปลงอย่างเดียว: advantage มาจาก z-score เชิงเทียบกลุ่ม ไม่ได้มาจาก value function ไม่มี V(s) ให้เทรน ไม่มี GAE กลุ่มคือ baseline

### ขั้นที่ 6: รอบ Self-Improvement

เชื่อมชิ้นส่วนทั้งหมดเข้าด้วยกัน สุ่มตัวอย่างกลุ่ม ให้คะแนนแต่ละ response ด้วย rule คำนวณ advantage แล้วรายงาน metric ที่คุณจะป้อนเข้า optimizer จริง

```python
def self_improvement_round(prompts: list[str], policy_sampler, group_size: int = 8) -> dict:
    metrics = []
    for prompt in prompts:
        responses = [policy_sampler(prompt) for _ in range(group_size)]
        rewards = [reward_math(prompt, r) + 0.1 * reward_format(r) for r in responses]
        advantages = group_relative_advantage(rewards)
        best = responses[int(np.argmax(rewards))]
        metrics.append({
            "prompt": prompt,
            "mean_reward": float(np.mean(rewards)),
            "best_reward": float(np.max(rewards)),
            "std_reward": float(np.std(rewards)),
            "best_response": best,
            "advantages": advantages.tolist(),
        })
    return {"per_prompt": metrics,
            "overall_mean": float(np.mean([m["mean_reward"] for m in metrics]))}
```
## ใช้งาน (Use It)

การรัน `code/main.py` จะรันทั้งสองลูปตั้งแต่ต้นจนจบ ลูป CAI จะให้ชุดคู่ (initial, revised) ขนาดเล็กที่คุณสามารถนำไปใช้ fine-tune ได้ ส่วนลูป GRPO จะให้สถิติ reward ต่อ prompt สำหรับโจทย์เลขคณิต ซึ่งแสดงให้เห็นว่า group-relative advantage ช่วยให้ sampler ที่อ่อนแอพัฒนาขึ้นได้อย่างไร โดยไม่ต้องใช้ value function หรือ label จากมนุษย์

ตัวเลขไม่ใช่สิ่งสำคัญที่สุด ในการรันจริงกับโมเดลที่เทรนแล้ว ค่าเฉลี่ย reward ควรเพิ่มขึ้นตลอดแต่ละรอบ ส่วนเบี่ยงเบนมาตรฐานของ reward ควรเป็นบวกอยู่เสมอ (ถ้ามันยุบลงเป็นศูนย์ แปลว่า policy เกิด mode collapse แล้วและคุณควรหยุด) และค่า KL เทียบกับ reference ควรเพิ่มขึ้นอย่างช้าๆ กราฟทั้งสามเส้นนี้ ได้แก่ ค่าเฉลี่ย reward เพิ่มขึ้น ส่วนเบี่ยงเบนมาตรฐานคงที่ และ KL มีขอบเขต คือ การตรวจสุขภาพระดับ production ของ pipeline GRPO หรือ CAI

## ส่งมอบ (Ship It)

บทเรียนนี้จะสร้าง `outputs/skill-self-improvement-auditor.md` ให้คุณป้อน pipeline การพัฒนาตนเองที่เสนอไว้เข้าไป มันจะบังคับใช้ gate ที่ต่อรองไม่ได้ ได้แก่ กฎ reward ที่ตรวจสอบได้จริง, งบประมาณ KL เทียบกับ reference, ขั้นต่ำของความหลากหลาย และโควตาข้อมูลจากมนุษย์ มันจะปฏิเสธการอนุมัติลูปที่อ้างว่าเป็น "การพัฒนาตนเองล้วนๆ" โดยไม่มีการยึดโยงกับแหล่งข้อมูลภายนอกเลย

## แบบฝึกหัด (Exercises)

1. แทนที่ critic เขียนมือใน Step 2 ด้วยการเรียก LLM ใช้โมเดลแชทแบบ local ตัวใดก็ได้ วัดว่าบ่อยแค่ไหนที่การวิจารณ์และการแก้ไขทำให้คำตอบดีขึ้นจริง เทียบกับการปล่อยให้คำตอบไม่เปลี่ยนแปลง

2. เพิ่มหลักการ constitutional ข้อที่สามเกี่ยวกับความถูกต้องของข้อเท็จจริง รัน pipeline กับ prompt ที่ต้องอ้างข้อเท็จจริง (เมืองหลวง, วันที่) และวัดว่ามีกี่ครั้งที่การแก้ไขกำจัดข้อผิดพลาดเชิงข้อเท็จจริง เทียบกับการแก้ไขที่สร้างข้อผิดพลาดใหม่ขึ้นมา

3. เขียน DPO บนคู่ preference ที่ได้จาก CAI stage 2 เลือก 20 prompt สร้างคำตอบสองแบบต่อ prompt ให้ critic เลือกผู้ชนะในแต่ละคู่ จากนั้นใช้ DPO loss จาก Lesson 08 เปรียบเทียบกับเส้นทาง GRPO บนข้อมูลชุดเดียวกัน

4. เพิ่ม entropy regularization ลงในออบเจกทีฟของ GRPO เทอม `-alpha * entropy(policy)` ที่มี alpha=0.01 จะส่งเสริมการ sampling ที่หลากหลาย วัดว่ามันช่วยชะลอ mode collapse ตลอด 5 รอบของการพัฒนาตนเองหรือไม่

5. สร้าง process reward scorer สำหรับโจทย์เลขคณิตสองขั้น จากโจทย์ "What is (3+4)*5?" โมเดลต้องแสดงขั้นกลาง 3+4=7 ให้ให้คะแนนขั้นกลางแยกจากคำตอบสุดท้าย และเปรียบเทียบ GRPO ที่ถ่วงน้ำหนักด้วย PRM กับ GRPO ที่ถ่วงน้ำหนักด้วย ORM ล้วนๆ ตลอด 10 รอบ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | หมายความว่าจริงๆ |
|------|----------------|----------------------|
| Constitutional AI | "โมเดลปรับตัวเองให้สอดคล้อง" | pipeline สองขั้น (self-critique + RLAIF) ที่แทนที่ label ความชอบของมนุษย์ส่วนใหญ่ด้วยการตัดสินของโมเดลเองเทียบกับ constitution ที่เขียนไว้ |
| RLAIF | "RLHF โดยไม่ใช้มนุษย์" | Reinforcement Learning from AI Feedback -- PPO หรือ DPO บน preference ที่โมเดลสร้างขึ้นเอง |
| GRPO | "PPO โดยไม่ใช้ value function" | Group-Relative Policy Optimization -- sample คำตอบ G ชุดต่อ prompt ใช้ reward ของกลุ่มที่ z-score แล้วเป็น advantage |
| ORM | "ให้รางวัลที่คำตอบ" | Outcome Reward Model -- reward เป็นสเกลาร์ค่าเดียวที่คำตอบสุดท้ายเท่านั้น |
| PRM | "ให้รางวัลทุกขั้นตอน" | Process Reward Model -- reward ทุกขั้นตอนการให้เหตุผลระหว่างทาง มักเทรนจากข้อมูลที่ติด label ตามขั้นตอน |
| Rule-based reward | "ตัวให้คะแนนแบบกำหนดแน่นอน" | verifier (regex, sympy, test suite) ที่คืนคะแนนแบบ binary หรือตัวเลขโดยไม่ใช้โมเดลที่เรียนรู้ |
| Rejection sampling FT | "เก็บผู้ชนะ แล้วเทรนใหม่" | sample คำตอบจำนวนมาก กรองเอาที่ reward สูงสุด เพิ่มลงในข้อมูล SFT แล้วเทรนใหม่ |
| Mode collapse | "โมเดลหยุดหลากหลาย" | policy หลังเทรนกระจุกตัวอยู่ในบริเวณแคบของ space คำตอบ วัดจากส่วนเบี่ยงเบนมาตรฐานของ reward ที่ลดลงทั่วทั้งกลุ่ม |
| KL budget | "ไปไกลได้แค่ไหน" | ปริมาณ KL divergence รวมจากโมเดล reference ที่ optimizer ได้รับอนุญาตให้สะสมก่อนการเทรนจะหยุด |
| R1 moment | "โมเดลเรียนรู้การย้อนกลับ" | พฤติกรรมที่ DeepSeek รายงาน ซึ่ง policy ที่เทรนด้วย outcome reward อย่างเดียวพัฒนาการตรวจสอบตัวเองและการย้อนกลับใน chain-of-thought ขึ้นมาเองโดยไม่ได้ตั้งใจ |

## อ่านเพิ่มเติม (Further Reading)

- [Bai et al., 2022 -- "Constitutional AI: Harmlessness from AI Feedback"](https://arxiv.org/abs/2212.08073) -- เปเปอร์ CAI ต้นฉบับของ Anthropic ที่มี pipeline สองขั้น SL-CAI + RLAIF
- [Shao et al., 2024 -- "DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models"](https://arxiv.org/abs/2402.03300) -- แนะนำ GRPO
- [DeepSeek-AI, 2025 -- "DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning"](https://arxiv.org/abs/2501.12948) -- R1 และ R1-Zero, GRPO + rule reward ในระดับใหญ่
- [Lightman et al., 2023 -- "Let's Verify Step by Step"](https://arxiv.org/abs/2305.20050) -- PRM800K ของ OpenAI และเหตุผลที่ควรใช้ process reward model
- [Wang et al., 2024 -- "Math-Shepherd: Verify and Reinforce LLMs Step-by-step without Human Annotations"](https://arxiv.org/abs/2312.08935) -- PRM ที่ติด label อัตโนมัติผ่าน Monte Carlo rollout
- [Huang et al., 2024 -- "Large Language Models Cannot Self-Correct Reasoning Yet"](https://arxiv.org/abs/2310.01798) -- มุมมองเชิงสงสัยที่แย้งการพัฒนาตนเองโดยไม่มีการยึดโยงกับแหล่งภายนอก
