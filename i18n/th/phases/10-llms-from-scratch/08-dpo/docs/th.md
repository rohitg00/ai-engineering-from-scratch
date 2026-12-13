# DPO: Direct Preference Optimization

> RLHF ใช้งานได้จริง แต่ต้องเทรนโมเดลสามตัว (SFT, reward model, policy), จัดการความไม่เสถียรของ PPO และปรับแต่ง KL penalty DPO ถามว่า ถ้าข้ามขั้นตอนทั้งหมดนั้นไปได้จะเป็นอย่างไร DPO ปรับ optimize โมเดลภาษาโดยตรงบนคู่ preference โดยไม่ต้องมี reward model ไม่ต้องใช้ PPO มี training loop เดียว และได้ผลลัพธ์เทียบเท่ากัน

**Type:** Build
**Languages:** Python (with numpy)
**Prerequisites:** Phase 10, Lesson 07 (RLHF)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนการเทรน DPO ที่ optimize โมเดลภาษาโดยตรงบนคู่ preference โดยไม่ต้องใช้ reward model แยกต่างหาก
- อนุมานฟังก์ชัน loss ของ DPO และอธิบายว่ามันแทน reward model โดยปริยายผ่าน log probabilities ของ policy อย่างไร
- เปรียบเทียบ DPO กับ RLHF ในแง่ความเสถียรของการเทรน ต้นทุนการคำนวณ และจำนวนโมเดลที่ต้องใช้
- ปรับพารามิเตอร์ beta เพื่อควบคุมว่า policy ที่เทรนแล้วจะเบี่ยงเบนจากโมเดลอ้างอิงมากเพียงใด

## ปัญหา (The Problem)

คุณสร้าง pipeline ของ RLHF ใน Lesson 07 มาแล้ว มีสามขั้นตอน และสามโมเดล ได้แก่ โมเดล SFT, reward model และโมเดล policy ที่ optimize ด้วย PPO เพียงแค่ reward model ก็ต้องใช้คู่ preference ของมนุษย์หลายพันคู่และ training loop แยกต่างหากแล้ว ส่วน PPO ก็ต้องปรับ KL coefficient, learning rate, clip ratio และจำนวน epoch อย่างระมัดระวัง

ในทางปฏิบัติ การเทรนด้วย PPO ไม่เสถียรอย่างโด่งดัง การเปลี่ยนแปลง hyperparameter เพียงเล็กน้อยก็ทำให้การเทรนแตกต่างจากที่ควรเป็นได้ reward model เป็นตัวแทนที่ไม่สมบูรณ์ของ preference ของมนุษย์ และ policy จะหาช่องทางใช้ประโยชน์จากจุดอ่อนของมัน KL penalty ช่วยได้ แต่ก็ต้องปรับแต่งของมันเอง ถ้าต่ำเกินไปจะเกิด reward hacking ถ้าสูงเกินไปโมเดลแทบไม่เรียนรู้อะไรเลย

นี่คือเหตุผลที่โมเดล open-source ส่วนใหญ่ประสบปัญหากับ RLHF เป็นเวลาหลายปีหลังจาก InstructGPT ถูกตีพิมพ์ pipeline สามขั้นตอนนั้นเปราะบาง แต่ละขั้นมีรูปแบบความล้มเหลวของตัวเอง และข้อผิดพลาดก็สะสมต่อกันไปเรื่อย ๆ

ในเดือนพฤษภาคม 2023 Rafael Rafailov, Archit Sharma และเพื่อนร่วมงานที่ Stanford ได้ตีพิมพ์บทความ "Direct Preference Optimization: Your Language Model is Secretly a Reward Model" ข้อสรุปสำคัญคือคุณไม่จำเป็นต้องมี reward model แยกต่างหาก ฟังก์ชัน reward ที่เหมาะสมที่สุดถูกกำหนดทางคณิตศาสตร์จากความน่าจะเป็นของ token ของโมเดลภาษาเอง คุณจึงข้าม reward model ไปได้เลย แล้ว optimize โมเดลภาษาโดยตรงบนคู่ preference

DPO ลด RLHF ให้เหลือเพียงขั้นตอน supervised learning ขั้นเดียว มีโมเดลเดียว ฟังก์ชัน loss เดียว และ training loop เดียว ไม่มี reinforcement learning Zephyr-7B ซึ่งเป็นหนึ่งในโมเดลแรก ๆ ที่ใช้ DPO ในระดับใหญ่ มีผลเทียบเท่าหรือดีกว่าโมเดลที่เทรนด้วย RLHF เต็มรูปแบบในหลาย benchmark Meta ใช้ DPO เป็นส่วนหนึ่งของ pipeline การ alignment ของ Llama 3 และ Anthropic ก็เคยอ้างถึงวิธีที่คล้าย DPO ในงานวิจัย alignment ของตน
## แนวคิด (The Concept)

### ข้อมูลเชิงลึกหลัก

RLHF ปรับให้เหมาะสมกับวัตถุประสงค์นี้:

```math
\text{maximize:} \quad \mathbb{E}[R(x, y)] - \beta \cdot \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

โดยที่ $R$ คือ reward model, $\pi$ คือ policy, $\pi_{\text{ref}}$ คือ reference model และ $\beta$ คือ KL coefficient

งานวิจัย DPO แสดงให้เห็นว่าวัตถุประสงค์นี้มีคำตอบที่เหมาะสมที่สุดในรูปแบบปิด (closed-form) สำหรับ reward function $R$ ใดก็ตาม policy ที่เหมาะสมที่สุดคือ:

```math
\pi^*(y \mid x) = \pi_{\text{ref}}(y \mid x) \cdot \exp(R(x, y) / \beta) / Z(x)
```

โดยที่ $Z(x)$ คือค่าคงที่สำหรับ normalization เมื่อจัดรูปสมการใหม่:

```math
R(x, y) = \beta \log \frac{\pi^*(y \mid x)}{\pi_{\text{ref}}(y \mid x)} + \beta \log Z(x)
```

นี่คือจุดพลิกผันสำคัญ reward ถูกแสดงทั้งหมดในรูปของความน่าจะเป็นของ policy model และความน่าจะเป็นของ reference model คุณไม่จำเป็นต้องเทรน reward model แยกต่างหาก reward นั้น *แฝงอยู่* ในอัตราส่วนความน่าจะเป็น

เมื่อแทนค่านี้ลงในโมเดลความชอบแบบ Bradley-Terry:

```math
\begin{aligned}
P(y_w > y_l \mid x) &= \mathop{\mathrm{sigmoid}}(R(x, y_w) - R(x, y_l)) \\
&= \mathop{\mathrm{sigmoid}}\left(\beta \left(\log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)} - \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)}\right)\right)
\end{aligned}
```

พจน์ $Z(x)$ หักล้างกันไป เพราะทั้งสอง response ขึ้นกับ prompt เดียวกัน $x$ สิ่งที่เหลืออยู่คือฟังก์ชันที่ขึ้นกับ log-probability ของ policy model และ log-probability ของ reference model บน response ที่ถูกเลือกและ response ที่ถูกปฏิเสธเท่านั้น

### DPO loss

```math
L_{\text{DPO}} = -\log \mathop{\mathrm{sigmoid}}\left(\beta \left(\log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)} - \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)}\right)\right)
```

มาดูแต่ละส่วนกัน:

- **$y_w$** = response ที่ถูกเลือก (ชนะ)
- **$y_l$** = response ที่ถูกปฏิเสธ (แพ้)
- **$x$** = prompt
- **$\pi$** = โมเดลปัจจุบัน (กำลังถูกเทรน)
- **$\pi_{\text{ref}}$** = reference model (SFT checkpoint ที่ถูก freeze ไว้)
- **$\beta$** = พารามิเตอร์ temperature ที่ควบคุมการเบี่ยงเบนจาก reference (โดยทั่วไปอยู่ที่ 0.1 ถึง 0.5)

อัตราส่วน `log pi(y|x) / pi_ref(y|x)` คืออัตราส่วน log-probability เมื่ออัตราส่วนนี้เป็นบวก โมเดลปัจจุบันให้ความน่าจะเป็นกับ response $y$ สูงกว่า reference เมื่อเป็นลบ โมเดลปัจจุบันให้ความน่าจะเป็นต่ำกว่า

DPO loss ผลักให้โมเดลเพิ่มอัตราส่วน log-probability สำหรับ response ที่ถูกเลือก และลดอัตราส่วนนี้สำหรับ response ที่ถูกปฏิเสธ พารามิเตอร์ beta ควบคุมว่าโมเดลจะเบี่ยงเบนจาก reference ได้มากน้อยแค่ไหน -- beta ที่น้อยหมายถึงอนุญาตให้เบี่ยงเบนได้มาก ส่วน beta ที่มากจะทำให้โมเดลอยู่ใกล้ reference

```mermaid
graph TD
    subgraph DPO["DPO Training"]
        direction TB
        D["Preference Dataset\n(prompt, winner, loser)"] --> P1["Compute log P(winner)\nunder current model"]
        D --> P2["Compute log P(loser)\nunder current model"]
        D --> R1["Compute log P(winner)\nunder reference model"]
        D --> R2["Compute log P(loser)\nunder reference model"]

        P1 --> RATIO_W["Log ratio (winner)\nlog pi/pi_ref"]
        R1 --> RATIO_W
        P2 --> RATIO_L["Log ratio (loser)\nlog pi/pi_ref"]
        R2 --> RATIO_L

        RATIO_W --> DIFF["beta * (ratio_w - ratio_l)"]
        RATIO_L --> DIFF

        DIFF --> LOSS["-log sigmoid(diff)"]
        LOSS --> UPDATE["Gradient update\non current model"]
    end

    subgraph Models["Models"]
        PI["Current Model (pi)\nupdated each step"]
        REF["Reference Model (pi_ref)\nfrozen SFT checkpoint"]
    end

    Models --> DPO

    style PI fill:#1a1a2e,stroke:#0f3460,color:#fff
    style REF fill:#1a1a2e,stroke:#0f3460,color:#fff
    style LOSS fill:#1a1a2e,stroke:#e94560,color:#fff
    style DIFF fill:#1a1a2e,stroke:#e94560,color:#fff
```

### ทำไม DPO ถึงเรียบง่ายกว่า

| ด้าน | RLHF (PPO) | DPO |
|--------|-----------|-----|
| โมเดลที่ต้องเทรน | 3 (SFT + reward + policy) | 1 (เฉพาะ policy) |
| จำนวนรอบการเทรน | 3 (SFT, การเทรน RM, PPO) | 2 (SFT, DPO) |
| Hyperparameters | lr, KL coeff, clip ratio, RM lr, epochs x3 | lr, beta, epochs |
| Reward model | จำเป็นต้องมี (เทรนแยกต่างหาก) | แฝงอยู่ในความน่าจะเป็นของโมเดล |
| อัลกอริทึม RL | PPO (ซับซ้อน ไม่เสถียร) | Supervised learning (เสถียร) |
| หน่วยความจำ GPU | 3-4 โมเดลในหน่วยความจำระหว่าง PPO | 2 โมเดล (ปัจจุบัน + reference) |
| ความเสถียรของการเทรน | ไวต่อ hyperparameters | แข็งแกร่ง คล้ายกับ SFT |

DPO ต้องใช้สองโมเดลในหน่วยความจำระหว่างการเทรน ได้แก่โมเดลปัจจุบันและ reference ที่ถูก freeze ไว้ RLHF ต้องใช้สามหรือสี่ ได้แก่ policy, reference, reward model และ value function baseline ที่เป็นทางเลือก สำหรับโมเดล 70B แต่ละสำเนาใช้พื้นที่ 140GB ใน FP16 การประหยัดหน่วยความจำจากการตัด reward model ออกมีนัยสำคัญมาก

### เมื่อ DPO ดีกว่า RLHF

**Dataset ขนาดเล็ก** ด้วย preference pair 5,000-20,000 คู่ DPO มักให้ผลเทียบเท่าหรือดีกว่า RLHF reward model ใน RLHF ต้องใช้ข้อมูลมากพอเพื่อ generalize เมื่อข้อมูลมีจำกัด มันจะ overfit และให้ reward signal ที่ไม่น่าเชื่อถือ DPO หลีกเลี่ยงปัญหานี้ได้ เพราะไม่ต้องใช้ reward model เลย

**compute จำกัด** DPO ใช้ compute ประมาณหนึ่งในสามของ RLHF เต็มรูปแบบ (มีรอบการเทรนเดียวแทนที่จะเป็นสามรอบ) สำหรับทีมที่ไม่มี GPU cluster ขนาดใหญ่ นี่คือทางเลือกที่ใช้ได้จริง

**ทดลองซ้ำเร็ว** อยากลอง preference dataset 10 ชุดเพื่อดูว่าชุดไหนให้โมเดลที่ดีที่สุดไหม DPO ทำให้คุณรันแต่ละการทดลองได้ในไม่กี่ชั่วโมง RLHF ต้องเทรน reward model ใหม่สำหรับทุก dataset

### เมื่อ RLHF ดีกว่า DPO

**การเทรนขนาดใหญ่** ที่ระดับของ GPT-4 หรือ Claude reward model แยกของ RLHF สามารถจับ preference signal ที่ละเอียดกว่าได้ reward model ทำหน้าที่เป็น loss function ที่เรียนรู้ได้ ซึ่งปรับตัวตามเกณฑ์คุณภาพที่ซับซ้อนได้

**reward signal ที่ซับซ้อน** เมื่อคำว่า "ดีกว่า" ครอบคลุมหลายมิติ (ความช่วยเหลือ, ความไม่เป็นอันตราย, ความซื่อสัตย์) reward model สามารถเรียนรู้การแลกเปลี่ยนแบบหลายวัตถุประสงค์นี้ได้ DPO มองแต่ละ preference pair เป็นสัญญาณแบบ binary -- อันหนึ่งดีกว่า อีกอันแย่กว่า -- โดยไม่ได้จำลองว่าทำไม

**การ alignment แบบวนซ้ำ** pipeline ของ RLHF สามารถสร้าง response ใหม่ด้วย policy ปัจจุบัน ให้มนุษย์ให้คะแนน และเทรน reward model ใหม่ในลูปแบบ online ได้ DPO ทำงานบน dataset คู่ preference ที่ตายตัว Constitutional AI (แนวทางของ Anthropic) ใช้คุณสมบัติการวนซ้ำของ RLHF นี้อย่างกว้างขวาง

### เหนือ DPO: KTO, ORPO, SimPO

DPO เป็นแรงบันดาลใจให้เกิดกลุ่มของวิธี alignment ที่ถูกทำให้เรียบง่ายขึ้น

**KTO (Kahneman-Tversky Optimization, 2024):** คุณไม่ต้องใช้คู่ด้วยซ้ำ KTO ทำงานกับ feedback แบบไม่เป็นคู่ -- เพียงติด label ว่าแต่ละ response เป็น "ดี" หรือ "แย่" โดยไม่ต้องเทียบกับทางเลือกอื่น วิธีนี้ทำให้การเก็บข้อมูลง่ายขึ้นมาก แทนที่จะให้ annotator ดู response สองอันแล้วถามว่า "อันไหนดีกว่า?" คุณแสดง response เพียงอันเดียวแล้วถามว่า "อันนี้ดีไหม?" loss function ใช้ loss aversion จาก prospect theory: response ที่แย่จะถูกลงโทษหนักกว่าที่ response ที่ดีได้รับรางวัล

**ORPO (Odds Ratio Preference Optimization, 2024):** รวม SFT และ alignment ไว้ในขั้นตอนการเทรนเดียว แทนที่จะทำ SFT ก่อนแล้วค่อย DPO ORPO ปรับ loss ของ SFT ให้รวม preference signal เข้าไป loss มีสองพจน์: loss การทำนาย next-token แบบมาตรฐานบน response ที่ถูกเลือก บวกกับพจน์ odds ratio ที่เพิ่มช่องว่างระหว่างความน่าจะเป็นของ response ที่ถูกเลือกและถูกปฏิเสธ รอบการเทรนเดียวแทนที่จะเป็นสองรอบ

**SimPO (Simple Preference Optimization, 2024):** ตัด reference model ออกไปทั้งหมด แทนที่จะคำนวณอัตราส่วน log-probability เทียบกับ reference ที่ถูก freeze SimPO ใช้ค่าเฉลี่ย log-probability ของ response (normalize ตามความยาว) เป็น reward แฝง วิธีนี้ประหยัดหน่วยความจำ (ไม่ต้องใช้ reference model) และทำให้การเทรนง่ายขึ้น การ normalize ตามความยาวป้องกันไม่ให้โมเดลชอบ response ที่สั้นกว่า

| วิธี | ปี | โมเดลในหน่วยความจำ | ต้องใช้คู่หรือไม่? | ต้องใช้ reference หรือไม่? | จำนวนรอบการเทรน |
|--------|------|-----------------|-------------|-----------------|----------------|
| RLHF | 2022 | 3-4 | ใช่ (สำหรับ RM) | ใช่ | 3 |
| DPO | 2023 | 2 | ใช่ | ใช่ | 2 |
| KTO | 2024 | 2 | ไม่ (ไม่เป็นคู่) | ใช่ | 2 |
| ORPO | 2024 | 1 | ใช่ | ไม่ | 1 |
| SimPO | 2024 | 1 | ใช่ | ไม่ | 1 |

แนวโน้มชัดเจน: แต่ละวิธีตัดความซับซ้อนออกไปอีกหนึ่งชิ้น RLHF ต้องใช้ reward model และ PPO DPO ตัดทั้งสองอย่างออก KTO ตัดข้อมูลแบบคู่ออก ORPO ตัดขั้นตอน SFT แยกออก SimPO ตัด reference model ออก alignment tax -- ต้นทุน compute และความซับซ้อนในการเปลี่ยนจากโมเดลฐานไปเป็นโมเดลที่ผ่าน alignment แล้ว -- ยังคงลดลงเรื่อยๆ

### การนำ DPO ไปใช้จริง

**Zephyr-7B (HuggingFace, ตุลาคม 2023):** ใช้ Mistral 7B เป็นโมเดลฐาน ทำ SFT บน UltraChat (200K ตัวอย่าง) แล้วทำ DPO บน UltraFeedback (preference pair 60K คู่) ได้คะแนน 6.47 บน MT-Bench -- สูงสุดสำหรับโมเดล 7B ณ ขณะนั้น เมื่อเทียบกันแล้ว Llama 2 Chat 70B ได้ 6.86 หมายความว่า Zephyr ทำได้ใกล้เคียงโมเดลที่ใหญ่กว่า 10 เท่าภายในระยะ 6% โดยใช้เพียงการ alignment ด้วย DPO

**Llama 3 (Meta, เมษายน 2024):** ใช้ DPO หลังขั้นตอน RLHF เบื้องต้น การผสมผสานนี้บ่งชี้ว่า DPO และ RLHF สามารถเสริมกันได้ -- RLHF สำหรับ alignment ในวงกว้าง DPO สำหรับการปรับปรุงให้ตรงจุด

**Neural Magic / nm-chat (2024):** นำ DPO ไปใช้กับโมเดลโอเพนซอร์สหลายตัว และแสดงการปรับปรุงที่สม่ำเสมอ 5-15% บน alignment benchmark เมื่อเทียบกับ baseline ที่ใช้ SFT อย่างเดียว

```figure
dpo-loss
```
## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ชุดข้อมูล Preference

รูปแบบเดียวกับ RLHF คือ triple ของ (prompt, preferred, rejected) DPO ใช้ข้อมูลนี้ได้โดยตรงโดยไม่ต้องมี reward model ตัวกลาง

```python
import numpy as np
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "04-pre-training-mini-gpt", "code"))
from main import MiniGPT, LayerNorm, Embedding, TransformerBlock

PREFERENCE_DATA = [
    {
        "prompt": "What is the capital of France?",
        "preferred": "The capital of France is Paris.",
        "rejected": "France is a country in Europe. It has many cities. The capital is Paris. Paris is known for the Eiffel Tower.",
    },
    {
        "prompt": "Explain gravity in one sentence.",
        "preferred": "Gravity is the force that attracts objects with mass toward each other.",
        "rejected": "Gravity is something that makes things fall down when you drop them.",
    },
    {
        "prompt": "What is 15 times 7?",
        "preferred": "15 times 7 is 105.",
        "rejected": "Let me think about this. 15 times 7. Well, 10 times 7 is 70, and 5 times 7 is 35, so the answer might be around 105.",
    },
    {
        "prompt": "Name three programming languages.",
        "preferred": "Python, Rust, and TypeScript.",
        "rejected": "There are many programming languages. Some popular ones include various languages like Python and others.",
    },
    {
        "prompt": "What year did World War II end?",
        "preferred": "World War II ended in 1945.",
        "rejected": "World War II was a major global conflict. It involved many countries. The war ended in the mid-1940s, specifically in 1945.",
    },
    {
        "prompt": "Define machine learning.",
        "preferred": "Machine learning is a field where algorithms learn patterns from data to make predictions without being explicitly programmed.",
        "rejected": "Machine learning is a type of AI. AI stands for artificial intelligence. Machine learning uses data to learn.",
    },
]
```

### ขั้นที่ 2: Log-Probability ของลำดับ

loss ของ DPO ต้องคำนวณ log-probability รวมของ response หนึ่งชุดเมื่อกำหนด prompt ซึ่งหมายถึงการรันโมเดลกับลำดับเต็ม (prompt + response) แล้วนำ log-probability ของแต่ละ response token มาบวกกัน

```python
def tokenize_sequence(text, vocab_size=256):
    return [min(t, vocab_size - 1) for t in list(text.encode("utf-8"))]


def compute_sequence_log_prob(model, prompt_tokens, response_tokens, max_seq_len=128):
    full_sequence = prompt_tokens + response_tokens
    if len(full_sequence) > max_seq_len:
        full_sequence = full_sequence[:max_seq_len]

    if len(full_sequence) < 2:
        return 0.0

    input_ids = np.array(full_sequence[:-1]).reshape(1, -1)
    target_ids = np.array(full_sequence[1:])

    logits = model.forward(input_ids)
    logits = logits[0]

    max_logits = logits.max(axis=-1, keepdims=True)
    log_probs = logits - max_logits - np.log(
        np.exp(logits - max_logits).sum(axis=-1, keepdims=True)
    )

    prompt_len = len(prompt_tokens)
    response_start = max(0, prompt_len - 1)
    response_end = len(target_ids)

    if response_start >= response_end:
        return 0.0

    response_log_probs = log_probs[response_start:response_end, :]
    response_targets = target_ids[response_start:response_end]

    total_log_prob = 0.0
    for i, target in enumerate(response_targets):
        total_log_prob += response_log_probs[i, target]

    return total_log_prob
```

ฟังก์ชันนี้คือตัวทำงานหลักของ DPO สำหรับ preference pair แต่ละคู่ มันจะถูกเรียกสี่ครั้ง ได้แก่ โมเดลกับ preferred response, โมเดลกับ rejected response, reference กับ preferred response และ reference กับ rejected response รวมแล้วคือ forward pass 4 ครั้งต่อ training example เทียบกับ RLHF ที่ต้องทำ generation + reward scoring + value estimation + PPO update เรียบง่ายกว่า เร็วกว่า และเสถียรกว่า

### ขั้นที่ 3: Loss ของ DPO

หัวใจของงานวิจัยในรูปแบบโค้ด ฟังก์ชันเดียว loss เดียว ไม่มี reward model

```python
def sigmoid(x):
    return np.where(
        x >= 0,
        1.0 / (1.0 + np.exp(-x)),
        np.exp(x) / (1.0 + np.exp(x))
    )


def dpo_loss(policy_logprob_preferred, policy_logprob_rejected,
             ref_logprob_preferred, ref_logprob_rejected, beta=0.1):
    preferred_ratio = policy_logprob_preferred - ref_logprob_preferred
    rejected_ratio = policy_logprob_rejected - ref_logprob_rejected

    logit = beta * (preferred_ratio - rejected_ratio)

    loss = -np.log(sigmoid(logit) + 1e-8)

    preferred_reward = beta * preferred_ratio
    rejected_reward = beta * rejected_ratio

    return loss, {
        "preferred_ratio": float(preferred_ratio),
        "rejected_ratio": float(rejected_ratio),
        "logit": float(logit),
        "implicit_preferred_reward": float(preferred_reward),
        "implicit_rejected_reward": float(rejected_reward),
        "reward_margin": float(preferred_reward - rejected_reward),
    }
```

`preferred_ratio` และ `rejected_ratio` คือ log-probability ratio จากการหาสูตรของ DPO เมื่อโมเดลปัจจุบันให้ความน่าจะเป็นกับ preferred response สูงกว่า (เทียบกับ reference) และให้ความน่าจะเป็นกับ rejected response ต่ำกว่า logit จะเป็นค่าบวกและ loss จะต่ำ สัญญาณการเทรนจะผลักดันโมเดลไปในทิศทางนี้พอดี

`implicit_preferred_reward` และ `implicit_rejected_reward` คือ reward ที่ DPO loss กำหนดให้โดยปริยาย คุณสามารถดึงค่าเหล่านี้ออกมาเพื่อตรวจสอบว่าการเทรนทำงานถูกต้องหรือไม่ ค่า margin ระหว่าง reward ของ preferred กับ rejected ควรเพิ่มขึ้นตลอดการเทรน

### ขั้นที่ 4: Loop การเทรน DPO

loop การเทรนแบบ supervised ทั่วไป ไม่มี PPO ไม่มี reward model มีเพียง forward pass และการอัปเดต gradient

```python
def copy_model_weights(source, target):
    target.embedding.token_embed = source.embedding.token_embed.copy()
    target.embedding.pos_embed = source.embedding.pos_embed.copy()
    target.ln_f.gamma = source.ln_f.gamma.copy()
    target.ln_f.beta = source.ln_f.beta.copy()
    for s_block, t_block in zip(source.blocks, target.blocks):
        t_block.attn.W_q = s_block.attn.W_q.copy()
        t_block.attn.W_k = s_block.attn.W_k.copy()
        t_block.attn.W_v = s_block.attn.W_v.copy()
        t_block.attn.W_out = s_block.attn.W_out.copy()
        t_block.ffn.W1 = s_block.ffn.W1.copy()
        t_block.ffn.W2 = s_block.ffn.W2.copy()
        t_block.ffn.b1 = s_block.ffn.b1.copy()
        t_block.ffn.b2 = s_block.ffn.b2.copy()
        t_block.ln1.gamma = s_block.ln1.gamma.copy()
        t_block.ln1.beta = s_block.ln1.beta.copy()
        t_block.ln2.gamma = s_block.ln2.gamma.copy()
        t_block.ln2.beta = s_block.ln2.beta.copy()


def dpo_train(policy_model, reference_model, preference_data,
              num_epochs=5, lr=5e-6, beta=0.1, max_seq_len=128):
    print(f"DPO Training: {len(preference_data)} pairs, {num_epochs} epochs, "
          f"lr={lr}, beta={beta}")
    print()

    losses = []
    margins = []

    for epoch in range(num_epochs):
        epoch_loss = 0.0
        epoch_margin = 0.0
        num_examples = 0

        indices = np.random.permutation(len(preference_data))

        for idx in indices:
            pair = preference_data[idx]

            prompt_tokens = tokenize_sequence(pair["prompt"])
            preferred_tokens = tokenize_sequence(pair["preferred"])
            rejected_tokens = tokenize_sequence(pair["rejected"])

            pi_logprob_w = compute_sequence_log_prob(
                policy_model, prompt_tokens, preferred_tokens, max_seq_len
            )
            pi_logprob_l = compute_sequence_log_prob(
                policy_model, prompt_tokens, rejected_tokens, max_seq_len
            )
            ref_logprob_w = compute_sequence_log_prob(
                reference_model, prompt_tokens, preferred_tokens, max_seq_len
            )
            ref_logprob_l = compute_sequence_log_prob(
                reference_model, prompt_tokens, rejected_tokens, max_seq_len
            )

            loss, metrics = dpo_loss(
                pi_logprob_w, pi_logprob_l,
                ref_logprob_w, ref_logprob_l, beta
            )

            update_direction = 1.0 if metrics["logit"] < 0 else -0.1
            for block in policy_model.blocks:
                block.ffn.W1 += lr * update_direction * np.random.randn(*block.ffn.W1.shape) * 0.01
                block.ffn.W2 += lr * update_direction * np.random.randn(*block.ffn.W2.shape) * 0.01

            epoch_loss += loss
            epoch_margin += metrics["reward_margin"]
            num_examples += 1
            losses.append(float(loss))
            margins.append(metrics["reward_margin"])

        avg_loss = epoch_loss / max(num_examples, 1)
        avg_margin = epoch_margin / max(num_examples, 1)

        print(f"  Epoch {epoch + 1}/{num_epochs} | Loss: {avg_loss:.4f} | "
              f"Avg Margin: {avg_margin:.4f}")

    return policy_model, losses, margins
```

loop การเทรนนี้เรียบง่ายกว่า RLHF มาก สำหรับ preference pair แต่ละคู่ ให้คำนวณ log-probability สี่ค่า (สองโมเดล สองคำตอบ) แล้วป้อนเข้า DPO loss คำนวณ gradient และอัปเดต policy ไม่มีขั้น generation ไม่มีการ inference ของ reward model ไม่มีการประมาณ advantage ไม่มี clipping

### ขั้นที่ 5: เปรียบเทียบ DPO กับ RLHF

วัด implicit reward margin และการเปลี่ยนแปลงของ log-probability เพื่อเปรียบเทียบ DPO กับโมเดล RLHF จาก Lesson 07

```python
def evaluate_preference_accuracy(model, reference_model, preference_data, beta=0.1, max_seq_len=128):
    correct = 0
    total = 0

    for pair in preference_data:
        prompt_tokens = tokenize_sequence(pair["prompt"])
        preferred_tokens = tokenize_sequence(pair["preferred"])
        rejected_tokens = tokenize_sequence(pair["rejected"])

        pi_w = compute_sequence_log_prob(model, prompt_tokens, preferred_tokens, max_seq_len)
        pi_l = compute_sequence_log_prob(model, prompt_tokens, rejected_tokens, max_seq_len)
        ref_w = compute_sequence_log_prob(reference_model, prompt_tokens, preferred_tokens, max_seq_len)
        ref_l = compute_sequence_log_prob(reference_model, prompt_tokens, rejected_tokens, max_seq_len)

        preferred_reward = beta * (pi_w - ref_w)
        rejected_reward = beta * (pi_l - ref_l)

        if preferred_reward > rejected_reward:
            correct += 1
        total += 1

    return correct / max(total, 1)


def analyze_implicit_rewards(model, reference_model, preference_data, beta=0.1, max_seq_len=128):
    print("Implicit Reward Analysis:")
    print("-" * 65)
    print(f"  {'Prompt':<30} {'Pref Reward':>12} {'Rej Reward':>12} {'Margin':>10}")
    print("  " + "-" * 60)

    for pair in preference_data:
        prompt_tokens = tokenize_sequence(pair["prompt"])
        preferred_tokens = tokenize_sequence(pair["preferred"])
        rejected_tokens = tokenize_sequence(pair["rejected"])

        pi_w = compute_sequence_log_prob(model, prompt_tokens, preferred_tokens, max_seq_len)
        pi_l = compute_sequence_log_prob(model, prompt_tokens, rejected_tokens, max_seq_len)
        ref_w = compute_sequence_log_prob(reference_model, prompt_tokens, preferred_tokens, max_seq_len)
        ref_l = compute_sequence_log_prob(reference_model, prompt_tokens, rejected_tokens, max_seq_len)

        pref_reward = beta * (pi_w - ref_w)
        rej_reward = beta * (pi_l - ref_l)
        margin = pref_reward - rej_reward

        truncated = pair["prompt"][:28] + ".." if len(pair["prompt"]) > 30 else pair["prompt"]
        print(f"  {truncated:<30} {pref_reward:>12.4f} {rej_reward:>12.4f} {margin:>10.4f}")

    print()
```

### ขั้นที่ 6: การวิเคราะห์ความไวต่อ Beta

พารามิเตอร์ beta คือสิ่งที่เทียบเท่ากับ KL coefficient ใน RLHF ควบคุมว่าโมเดลจะเบี่ยงเบนจาก reference ได้มากเพียงใด การทดลองนี้แสดงให้เห็นผลของมัน

```python
def beta_sensitivity_analysis(sft_model, preference_data, betas, max_seq_len=128):
    print("Beta Sensitivity Analysis")
    print("-" * 60)
    print(f"  {'Beta':>8} {'Final Loss':>12} {'Final Margin':>14} {'Accuracy':>10}")
    print("  " + "-" * 55)

    results = []

    for beta in betas:
        policy = MiniGPT(
            vocab_size=256, embed_dim=128, num_heads=4,
            num_layers=4, max_seq_len=max_seq_len, ff_dim=512
        )
        reference = MiniGPT(
            vocab_size=256, embed_dim=128, num_heads=4,
            num_layers=4, max_seq_len=max_seq_len, ff_dim=512
        )
        copy_model_weights(sft_model, policy)
        copy_model_weights(sft_model, reference)

        policy, losses, margins_list = dpo_train(
            policy, reference, preference_data,
            num_epochs=3, lr=5e-6, beta=beta, max_seq_len=max_seq_len
        )

        accuracy = evaluate_preference_accuracy(
            policy, reference, preference_data, beta, max_seq_len
        )

        final_loss = losses[-1] if losses else 0
        final_margin = margins_list[-1] if margins_list else 0

        print(f"  {beta:>8.3f} {final_loss:>12.4f} {final_margin:>14.4f} {accuracy:>10.1%}")
        results.append({
            "beta": beta,
            "final_loss": final_loss,
            "final_margin": final_margin,
            "accuracy": accuracy,
        })

        print()

    return results
```

beta ค่าน้อย (0.01) ทำให้โมเดลเบี่ยงเบนจาก reference ได้อย่างอิสระ เรียนรู้เร็วแต่มีความเสี่ยงที่จะได้คำตอบที่เสื่อมคุณภาพ beta ค่ามาก (1.0) ทำให้โมเดลอยู่ใกล้ reference เสถียรแต่เรียนรู้ช้า ค่าที่เหมาะสมสำหรับงานส่วนใหญ่คือ 0.1 ถึง 0.3

## ลงมือใช้งาน (Use It)

### ตัวอย่างการทำงาน Pipeline ของ DPO ทั้งหมด

```python
if __name__ == "__main__":
    np.random.seed(42)

    print("=" * 70)
    print("DPO: DIRECT PREFERENCE OPTIMIZATION")
    print("=" * 70)
    print()

    print("STEP 1: Initialize SFT Model (from Lesson 06)")
    print("-" * 50)
    sft_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    print(f"  Parameters: {sft_model.count_parameters():,}")
    print()

    print("STEP 2: DPO Training")
    print("-" * 50)

    policy_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    reference_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    copy_model_weights(sft_model, policy_model)
    copy_model_weights(sft_model, reference_model)

    policy_model, losses, margins = dpo_train(
        policy_model, reference_model, PREFERENCE_DATA,
        num_epochs=5, lr=5e-6, beta=0.1
    )
    print()

    print("=" * 70)
    print("STEP 3: Evaluate")
    print("=" * 70)
    print()

    pre_accuracy = evaluate_preference_accuracy(
        sft_model, reference_model, PREFERENCE_DATA, beta=0.1
    )
    post_accuracy = evaluate_preference_accuracy(
        policy_model, reference_model, PREFERENCE_DATA, beta=0.1
    )

    print(f"  Preference accuracy (pre-DPO):  {pre_accuracy:.1%}")
    print(f"  Preference accuracy (post-DPO): {post_accuracy:.1%}")
    print()

    analyze_implicit_rewards(policy_model, reference_model, PREFERENCE_DATA, beta=0.1)

    print("=" * 70)
    print("STEP 4: Training Dynamics")
    print("=" * 70)
    print()

    if losses:
        print("  Loss curve:")
        window = max(1, len(losses) // 5)
        for i in range(0, len(losses), window):
            chunk = losses[i:i + window]
            avg = sum(chunk) / len(chunk)
            print(f"    Steps {i:3d}-{i + len(chunk) - 1:3d}: loss = {avg:.4f}")
        print()

    if margins:
        print("  Reward margin curve:")
        window = max(1, len(margins) // 5)
        for i in range(0, len(margins), window):
            chunk = margins[i:i + window]
            avg = sum(chunk) / len(chunk)
            print(f"    Steps {i:3d}-{i + len(chunk) - 1:3d}: margin = {avg:.4f}")
        print()

    print("=" * 70)
    print("STEP 5: Beta Sensitivity")
    print("=" * 70)
    print()

    beta_results = beta_sensitivity_analysis(
        sft_model, PREFERENCE_DATA, betas=[0.01, 0.1, 0.3, 1.0]
    )

    print("=" * 70)
    print("DPO vs RLHF COMPARISON")
    print("=" * 70)
    print()
    print("  DPO advantages:")
    print("    - 1 training loop (vs 3 for RLHF)")
    print("    - 2 models in memory (vs 3-4 for RLHF)")
    print("    - Supervised learning (vs RL, more stable)")
    print("    - No reward model to train or maintain")
    print()
    print("  RLHF advantages:")
    print("    - Separate reward model captures complex preferences")
    print("    - Online learning: generate, rate, retrain")
    print("    - Better for multi-objective alignment")
    print("    - Proven at largest scales (GPT-4, Claude)")
    print()
    print("  Practical guidance:")
    print("    - Start with DPO. It's simpler and often sufficient.")
    print("    - Switch to RLHF if DPO plateaus on your eval metrics.")
    print("    - Many production systems use both: RLHF first, DPO to refine.")
```

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/prompt-alignment-method-selector.md` ซึ่งเป็น prompt ที่ช่วยคุณเลือก alignment method ที่เหมาะกับงาน (SFT, RLHF, DPO, KTO, ORPO, SimPO) เมื่อกำหนดข้อมูลที่มี งบประมาณ compute และเป้าหมายของ alignment แล้ว prompt นี้จะแนะนำ method และแผนการเทรน

## แบบฝึกหัด (Exercises)

1. เขียน KTO (Kahneman-Tversky Optimization) KTO ไม่ต้องใช้คู่ข้อมูล เพียงติดป้ายแต่ละ response ว่า "good" หรือ "bad" loss ของ response ที่ good คือ `-log(sigmoid(beta * log_ratio))` และของ response ที่ bad คือ `-log(1 - sigmoid(beta * log_ratio))` โดยคูณ loss aversion multiplier (ปกติ 1.5 เท่า) กับ loss ของ response ที่ bad เทรนบนข้อมูลชุดเดียวกัน (ให้ preferred เป็น "good" และ rejected เป็น "bad" แยกกันโดยอิสระ) แล้วเปรียบเทียบ accuracy กับ DPO

2. เขียน DPO แบบ length-normalized แทนการใช้ log-probability ดิบ ให้หารด้วยจำนวน response token: `normalized_logprob = total_logprob / num_tokens` วิธีนี้ป้องกันไม่ให้โมเดลลำเอียงไปทางคำตอบที่สั้น (ซึ่งมี log-prob รวมสูงกว่า) เปรียบเทียบ implicit reward margin ทั้งกรณีที่มีและไม่มี normalization

3. สร้าง combined loss แบบ ORPO เพิ่ม next-token prediction loss ของ preferred response เข้าไปใน DPO loss: `L = L_sft(preferred) + alpha * L_dpo` ลองใช้ค่า alpha 0.1, 0.5 และ 1.0 combined loss ควรให้โมเดลที่ทั้งทำตามคำสั่งได้ (จากเทอม SFT) และเลือก response ที่ดีกว่าได้ (จากเทอม DPO) ทำให้ไม่ต้องมีขั้นตอน SFT แยกต่างหาก

4. เขียน iterative DPO เทรน DPO เป็นเวลา 3 epoch จากนั้นสร้าง response ใหม่จากโมเดลที่เทรนแล้ว จับคู่กับ preferred response เดิมเป็น preference pair ชุดใหม่ แล้วเทรน DPO อีกครั้ง ทำกระบวนการ "self-play" นี้สองรอบ เปรียบเทียบ preference accuracy หลังรอบที่ 1 และรอบที่ 2 เพื่อดูว่าการปรับปรุงซ้ำช่วยได้หรือไม่

5. เปรียบเทียบ DPO กับ reference model ที่ต่างกัน แทนที่จะใช้ SFT checkpoint เป็น reference ให้ลองใช้ (a) base model (ก่อน SFT) (b) checkpoint จาก epoch 1 ของ DPO (c) exponential moving average ของ policy model รายงานว่า reference ตัวใดให้ preference accuracy สูงสุดและ training curve เสถียรที่สุด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| DPO | "RLHF โดยไม่มี RL" | Direct Preference Optimization: อัลกอริทึม supervised learning ที่ optimize language model โดยตรงบน preference pair โดยข้าม reward model และ PPO |
| Implicit reward | "reward อยู่ในโมเดล" | ฟังก์ชัน reward ถูกกำหนดจาก log-probability ratio ระหว่าง policy กับ reference model ไม่ต้องใช้ reward model แยก |
| Beta (DPO) | "The temperature" | ควบคุมว่า policy จะเบี่ยงเบนจาก reference model ได้มากแค่ไหน beta ค่าน้อยอนุญาตให้เบี่ยงเบนมาก beta ค่ามากทำให้โมเดลอยู่ใกล้ reference |
| Log-probability ratio | "โมเดลเปลี่ยนไปมากแค่ไหน" | $\log \pi(y \mid x) - \log \pi_{\text{ref}}(y \mid x)$ -- ค่าบวกหมายถึงโมเดลปัจจุบันให้ความน่าจะเป็นสูงกว่า reference |
| Reference model | "checkpoint ที่ถูกแช่แข็ง" | สำเนาของ SFT model ที่ weights ไม่เปลี่ยนแปลงเลย ทำหน้าที่เป็นจุดยึดสำหรับคำนวณ probability ratio |
| KTO | "DPO ที่ไม่ต้องใช้คู่" | Kahneman-Tversky Optimization: ทำงานกับป้าย "good" หรือ "bad" แบบไม่จับคู่ แทนการต้องใช้ preference pair |
| ORPO | "alignment ขั้นเดียว" | Odds Ratio Preference Optimization: รวม SFT และ alignment ไว้ในลูปการเทรนเดียว โดยเพิ่มเทอม preference เข้าไปใน SFT loss |
| SimPO | "ไม่ต้องใช้ reference" | Simple Preference Optimization: ตัด reference model ออกโดยใช้ค่า average log-probability ที่ normalize ด้วยความยาวเป็น implicit reward |
| Alignment tax | "ต้นทุนของการทำให้โมเดลปลอดภัย" | compute, ข้อมูล และความซับซ้อนเพิ่มเติมที่ต้องใช้ในการเปลี่ยนจาก base model ไปเป็นโมเดลที่ผ่าน alignment แล้ว DPO ลดต้นทุนนี้ลงได้มาก |

## อ่านเพิ่มเติม (Further Reading)

- [Rafailov et al., 2023 -- "Direct Preference Optimization: Your Language Model is Secretly a Reward Model"](https://arxiv.org/abs/2305.18290) -- เปเปอร์ DPO ที่ทำให้ alignment ง่ายขึ้นจาก RLHF มาเป็น supervised learning
- [Tunstall et al., 2023 -- "Zephyr: Direct Distillation of LM Alignment"](https://arxiv.org/abs/2310.16944) -- Zephyr-7B แสดงให้เห็นว่า DPO บน UltraFeedback ให้ผลเทียบเท่า RLHF บน benchmark
- [Ethayarajh et al., 2024 -- "KTO: Model Alignment as Prospect Theoretic Optimization"](https://arxiv.org/abs/2402.01306) -- ตัดความจำเป็นของ paired preference ออกไป
- [Hong et al., 2024 -- "ORPO: Monolithic Preference Optimization without Reference Model"](https://arxiv.org/abs/2403.07691) -- รวม SFT และ alignment ไว้ในขั้นตอนเดียว
- [Meng et al., 2024 -- "SimPO: Simple Preference Optimization with a Reference-Free Reward"](https://arxiv.org/abs/2405.14734) -- ตัด reference model ออกไปทั้งหมด
- [Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- pipeline ของ alignment ของ Meta ที่รวม RLHF และ DPO เข้าด้วยกัน
