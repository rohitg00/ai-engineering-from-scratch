# แชตบอต — จากกฎตายตัวสู่ neural สู่ LLM agent (Chatbots — Rule-Based to Neural to LLM Agents)

> ELIZA ตอบด้วยการจับคู่รูปแบบ DialogFlow แมป intent GPT ตอบจาก weights Claude รันเครื่องมือและตรวจสอบผล แต่ละยุคแก้ความล้มเหลวที่แย่ที่สุดของยุคก่อนหน้า

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 13 (Question Answering), Phase 5 · 14 (Information Retrieval)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ผู้ใช้พูดว่า "ฉันอยากเปลี่ยนเที่ยวบิน" ระบบต้องหาให้ได้ว่าผู้ใช้ต้องการอะไร ขาดข้อมูลอะไรไป จะหาข้อมูลนั้นได้อย่างไร และจะทำการนั้นให้เสร็จได้อย่างไร จากนั้นผู้ใช้พูดว่า "เดี๋ยวก่อน ถ้าฉันยกเลิกแทนล่ะ" ระบบต้องจำบริบท สลับงาน และรักษา state ไว้

การสนทนาเป็นเรื่องยากสำหรับระบบ ML อินพุตไม่จำกัดรูปแบบ เอาต์พุตต้องสอดคล้องกันตลอดหลายเทิร์น ระบบอาจต้องกระทำต่อโลกภายนอก เช่น เปลี่ยนเที่ยวบินหรือตัดเงินจากบัตร และทุกก้าวที่ผิดพลาดผู้ใช้จะเห็นทันที

สถาปัตยกรรมแชตบอตวนผ่านพาราไดม์ทั้งสี่มาแล้ว และแต่ละพาราไดม์ถูกนำเข้ามาเพราะพาราไดม์ก่อนหน้าล้มเหลวอย่างชัดเจนเกินไป บทเรียนนี้จะไล่ดูตามลำดับ ภูมิทัศน์ production ปี 2026 คือไฮบริดของพาราไดม์สองตัวหลัง

## แนวคิด (The Concept)

![Chatbot evolution: rule-based → retrieval → neural → agent](../assets/chatbot.svg)

### ครึ่งศตวรรษของระบบสคริปต์ 1950-2001

พาราไดม์แรกไม่ได้อยู่แค่ห้าปี แต่อยู่ยาวห้าสิบปี การรู้เส้นทางของมันสำคัญ เพราะทุกระบบในยุคนั้นคือเครื่องจักรเครื่องเดียวกัน คือจับคู่อินพุต ส่งคำตอบสำเร็จรูป และอัปเดต state เล็กน้อย การเพิ่มกฎให้เครื่องนี้ตลอดห้าสิบปีไม่เคยนำไปสู่กรณีทั่วไปได้ นั่นคือเพดานที่ทำให้พาราไดม์สองถึงสี่ต้องเกิดขึ้น

**1950.** Turing หลีกเลี่ยงคำถาม "เครื่องจักรคิดได้ไหม" ด้วยการเสนอนิยามเชิงปฏิบัติแทน หากผู้สอบสวนแยกไม่ออกว่าคู่สนทนาผ่าน teletype เป็นเครื่องหรือคน คำถามเชิงปรัชญาก็ไม่มีความหมาย การสนทนากลายเป็นเกณฑ์วัดของสาขานี้ก่อนที่สาขานี้จะมีชื่อด้วยซ้ำ

**1956.** ชื่อปรากฏขึ้น workshop ฤดูร้อนที่ Dartmouth ตั้งชื่อ "artificial intelligence" จากข้อสมมติฐานว่าทุกคุณลักษณะของสติปัญญา "สามารถอธิบายได้อย่างแม่นยำพอที่เครื่องจักรจะถูกสร้างให้จำลองมันได้" ข้อเสนอนั้นตั้งงบเวลาสองเดือนสำหรับความก้าวหน้าที่มีนัยสำคัญ

**1966.** ELIZA ปล่อยออกมาพร้อมเทคนิคการสะท้อนกลับที่คุณจะสร้างในขั้นที่ 1 กฎการแยกส่วน (decomposition) ดึงชิ้นส่วนจากอินพุต กฎการประกอบใหม่ (reassembly) ส่งชิ้นส่วนนั้นกลับมาในรูปคำถาม มีประมาณ 200 รูปแบบ ไม่มี state และไม่มีความเข้าใจใดๆ แต่ผู้ใช้ก็ยังระบายความในใจกับมัน Weizenbaum ใช้ชีวิตที่เหลือด้วยความตกใจว่าใช้กลไกน้อยขนาดนั้นก็ทำได้แล้ว

**1972.** PARRY ที่ Stanford สร้างขึ้นเพื่อจำลองอาการหวาดระแวง เพิ่มสิ่งที่ ELIZA ไม่มี คือ state ภายใน ตัวแปรเชิงตัวเลขสำหรับความกลัว ความโกรธ และความไม่ไว้ใจ จะอัปเดตทุกเทิร์นและควบคุมว่าสคริปต์ใดจะทำงานต่อไป ทำให้อินพุตเดิมได้เอาต์พุตต่างกันตามบทสนทนาที่ผ่านมา ในการทดสอบจากบทสนทนาที่ปกปิดข้อมูล จิตแพทย์แยก PARRY ออกจากผู้ป่วยจริงได้เพียงเท่าการเดาสุ่ม นี่คือบรรพบุรุษโดยตรงของ persona conditioning ซึ่งก็คือ system prompt ที่ถูกใช้งานเป็นตัวเลขสามตัว ในปีเดียวกันนั้น บอตทั้งสองถูกให้คุยกันผ่าน ARPANET สคริปต์นักบำบัดสัมภาษณ์สถานะหวาดระแวงแบบ state machine นี่คือการสนทนาระหว่างบอตกับบอตบนเครือข่ายครั้งแรก

**1995.** ALICE ขยายสูตรของ ELIZA ด้วย AIML ซึ่งเป็นภาษาถิ่นของ XML สำหรับคู่รูปแบบ-แม่แบบ มีหมวดหมู่ที่เขียนด้วยมือประมาณ 40,000 หมวด และชนะรางวัล Loebner Prize สามครั้ง มันพิสูจน์กฎการปรับขนาดของระบบอิงกฎ คือกฎที่มากขึ้นให้ความครอบคลุมมากขึ้น แต่ไม่เคยให้ความเป็นทั่วไป ทุกกฎคือภาระที่มีคนต้องดูแล

**2001.** SmarterChild นำสูตรนี้ไปให้ผู้ใช้ instant messenger 30 ล้านคน และเพิ่มการค้นข้อมูลฝั่ง backend เช่น สภาพอากาศ หุ้น และเวลาฉายหนัง โดยแทรกผลลัพธ์เข้าไปในแม่แบบ ถ้ามองผ่านๆ มันคือ tool calling ในชุดปี 2001 คือ parse intent เรียก service แล้วแปลงผลลัพธ์เป็นคำตอบ

ห้าสิบปี กลไกเดียว จำนวนกฎที่เพิ่มขึ้นเรื่อยๆ พาราไดม์นี้จบลงไม่ใช่เพราะมีใครพิสูจน์ว่ามันผิด แต่เพราะต้นทุนการดูแล state machine ที่เขียนด้วยมือเพิ่มขึ้นเป็นเส้นตรงตามความครอบคลุม ขณะที่ความคาดหวังของผู้ใช้เพิ่มขึ้นตามสิ่งที่พวกเขาเพิ่งเห็นเมื่อสัปดาห์ก่อน

```figure
chatbot-lineage
```

**Rule-based (ELIZA, AIML, DialogFlow).** แพตเทิร์นที่เขียนด้วยมือจับคู่กับอินพุตของผู้ใช้และสร้างคำตอบ ตัวจำแนก intent ส่งต่อไปยัง flow ที่กำหนดไว้ล่วงหน้า state machine แบบ slot-filling เก็บข้อมูลที่จำเป็น ทำงานได้ดีมากภายในขอบเขตแคบที่ออกแบบไว้ และล้มเหลวทันทีนอกขอบเขตนั้น ยังถูกใช้ในโดเมนที่ความผิดพลาดยอมรับไม่ได้ (การยืนยันตัวตนของธนาคาร การจองตั๋วเครื่องบิน) ซึ่ง hallucination ไม่สามารถยอมรับได้

**Retrieval-based.** ระบบแบบ FAQ เข้ารหัสทุกคู่ (utterance, response) ตอนรันไทม์ เข้ารหัสข้อความของผู้ใช้แล้วดึงคำตอบที่ใกล้ที่สุดที่เก็บไว้ นึกถึงฟีเจอร์ "บทความที่คล้ายกัน" แบบคลาสสิกของ Zendesk จัดการกับการเขียนซ้ำความหมาย (paraphrase) ได้ดีกว่ากฎ ไม่มีการ generate จึงไม่มี hallucination

**Neural (seq2seq).** encoder-decoder ที่เทรนจาก log การสนทนา generate คำตอบจากศูนย์ ลื่นไหลแต่มักได้เอาต์พุตทั่วไป (เช่น "I don't know") และ factual drift ไม่เคยอยู่ในหัวข้อได้อย่างน่าเชื่อถือ นี่คือเหตุผลที่ Google, Facebook และ Microsoft ต่างมีแชตบอตที่น่าผิดหวังในช่วงปี 2016-2019

**LLM agents.** language model ที่ถูกห่อด้วยลูปที่วางแผน เรียกเครื่องมือ และตรวจสอบผลลัพธ์ ไม่ใช่แชตบอตที่มี prompt ยาวขึ้น แต่คือลูป agent: plan → call tool → observe result → decide next step การ grounding แบบ retrieval-first (RAG) ช่วยไม่ให้มัน hallucinate tool call ทำให้มันลงมือทำสิ่งต่างๆ ได้จริง นี่คือสถาปัตยกรรมของปี 2026

พาราไดม์ทั้งสี่ไม่ได้มาแทนที่กันเป็นลำดับ แชตบอต production ปี 2026 จะ route ผ่านทั้งสี่ตัว: rule-based สำหรับการยืนยันตัวตนและการกระทำที่ทำลายได้ retrieval สำหรับ FAQ neural generation สำหรับการใช้ถ้อยคำที่เป็นธรรมชาติ และ LLM agent สำหรับคำถามปลายเปิดที่กำกวม

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: การจับคู่แพตเทิร์นแบบ rule-based

```python
import re


class RulePattern:
    def __init__(self, pattern, response_template):
        self.regex = re.compile(pattern, re.IGNORECASE)
        self.template = response_template


PATTERNS = [
    RulePattern(r"my name is (\w+)", "Nice to meet you, {0}."),
    RulePattern(r"i (need|want) (.+)", "Why do you {0} {1}?"),
    RulePattern(r"i feel (.+)", "Why do you feel {0}?"),
    RulePattern(r"(.*)", "Tell me more about that."),
]


def rule_based_respond(user_input):
    for pattern in PATTERNS:
        m = pattern.regex.match(user_input.strip())
        if m:
            return pattern.template.format(*m.groups())
    return "I don't understand."
```

ELIZA ในยี่สิบบรรทัด เทคนิคการสะท้อนกลับ ("I feel sad" → "Why do you feel sad") คือเดโมนักจิตบำบัดแบบคลาสสิกจาก Weizenbaum ปี 1966 ยังคงให้ความรู้อยู่

### ขั้นที่ 2: retrieval-based (FAQ)

snippet ประกอบนี้ต้องใช้ `pip install sentence-transformers` (ซึ่งดึง torch เข้ามาด้วย) โค้ดที่รันได้ `code/main.py` ของบทเรียนนี้ใช้ Jaccard similarity จาก stdlib แทน เพื่อให้บทเรียนรันได้โดยไม่ต้องพึ่ง dependency ภายนอก

```python
from sentence_transformers import SentenceTransformer
import numpy as np


FAQ = [
    ("how do i reset my password", "Go to Settings > Security > Reset Password."),
    ("how do i cancel my order", "Go to Orders, find the order, click Cancel."),
    ("what is your return policy", "30-day returns on unused items, original packaging."),
]


encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
faq_questions = [q for q, _ in FAQ]
faq_embeddings = encoder.encode(faq_questions, normalize_embeddings=True)


def faq_respond(user_input, threshold=0.5):
    q_emb = encoder.encode([user_input], normalize_embeddings=True)[0]
    sims = faq_embeddings @ q_emb
    best = int(np.argmax(sims))
    if sims[best] < threshold:
        return None
    return FAQ[best][1]
```

การปฏิเสธตาม threshold คือการตัดสินใจออกแบบที่สำคัญ ถ้าแมตช์ที่ดีที่สุดไม่ใกล้พอ ให้คืนค่า `None` แล้วปล่อยให้ระบบ escalate

### ขั้นที่ 3: neural generation (baseline)

ใช้ encoder-decoder ขนาดเล็กที่ผ่าน instruction tuning มาแล้ว (FLAN-T5) หรือโมเดลสนทนาที่ fine-tune แล้ว ในปี 2026 ใช้งานเดี่ยวๆ ใน production ไม่ได้ (ขัดแย้งกันเอง หลุดหัวข้อ และให้ข้อมูลผิด) แต่ยังใช้ภายในระบบไฮบริดเพื่อให้ถ้อยคำเป็นธรรมชาติได้ โมเดล DialoGPT แบบ decoder-only ต้องมี turn separator และการจัดการ EOS อย่างชัดเจนจึงจะตอบได้สอดคล้องกัน ส่วน pipeline text2text ของ FLAN-T5 ใช้ได้เลยสำหรับตัวอย่างเพื่อการสอน

```python
from transformers import pipeline

chatbot = pipeline("text2text-generation", model="google/flan-t5-small")

response = chatbot("Respond politely to: Hi there!", max_new_tokens=40)
print(response[0]["generated_text"])
```

### ขั้นที่ 4: ลูป LLM agent

รูปร่างของ production ปี 2026:

```python
def agent_loop(user_message, tools, llm, max_steps=5):
    history = [{"role": "user", "content": user_message}]
    for _ in range(max_steps):
        response = llm(history, tools=tools)
        tool_call = response.get("tool_call")
        if tool_call:
            tool_name = tool_call.get("name")
            args = tool_call.get("arguments")
            if not isinstance(tool_name, str) or tool_name not in tools:
                history.append({"role": "assistant", "tool_call": tool_call})
                history.append({"role": "tool", "name": str(tool_name), "content": f"error: unknown tool {tool_name!r}"})
                continue
            if not isinstance(args, dict):
                history.append({"role": "assistant", "tool_call": tool_call})
                history.append({"role": "tool", "name": tool_name, "content": f"error: arguments must be a dict, got {type(args).__name__}"})
                continue
            fn = tools[tool_name]
            result = fn(**args)
            history.append({"role": "assistant", "tool_call": tool_call})
            history.append({"role": "tool", "name": tool_name, "content": result})
        else:
            return response["content"]
    return "I could not complete the task in the step budget."
```

มีสามสิ่งที่ควรระบุ เครื่องมือคือฟังก์ชันที่ LLM เรียกใช้ได้ ลูปจะจบเมื่อ LLM คืนคำตอบสุดท้ายแทนการเรียกเครื่องมือ และ step budget ป้องกันไม่ให้เกิดลูปไม่สิ้นสุดกับงานที่กำกวม

production จริงเพิ่มสิ่งต่อไปนี้: การ grounding แบบ retrieval-first (ใส่เอกสารที่เกี่ยวข้องก่อนทุกการเรียก LLM) guardrails (ปฏิเสธการกระทำที่ทำลายได้หากไม่มีการยืนยัน) observability (บันทึกทุกขั้นตอน) และ evaluations (การตรวจสอบอัตโนมัติว่าพฤติกรรมของ agent ยังอยู่ในสเปก)

### ขั้นที่ 5: hybrid routing

```python
def hybrid_chat(user_input):
    if is_destructive_action(user_input):
        return structured_flow(user_input)

    faq_answer = faq_respond(user_input, threshold=0.6)
    if faq_answer:
        return faq_answer

    return agent_loop(user_input, tools, llm)


def is_destructive_action(text):
    danger_words = ["delete", "cancel", "charge", "refund", "transfer"]
    return any(w in text.lower() for w in danger_words)
```

รูปแบบคือ กฎที่กำหนดแน่นอนสำหรับทุกอย่างที่ทำลายได้ retrieval สำหรับ FAQ สำเร็จรูป และ LLM agent สำหรับทุกอย่างที่เหลือ นี่คือสิ่งที่ถูกส่งมอบจริงในระบบ customer support ปี 2026

## การนำไปใช้ (Use It)

stack ปี 2026:

| Use case | Architecture |
|---------|---------------|
| การจอง การชำระเงิน การยืนยันตัวตน | State machine แบบ rule-based + slot filling |
| FAQ ของฝ่ายบริการลูกค้า | Retrieval บนคำตอบที่คัดสรรแล้ว |
| แชตช่วยเหลือแบบปลายเปิด | LLM agent พร้อม RAG + tool calls |
| เครื่องมือภายใน / ผู้ช่วยใน IDE | LLM agent พร้อม tool calls (search, read, write) |
| แชตบอตเพื่อนคู่ใจ / ตัวละคร | LLM ที่ tune แล้วพร้อม persona system prompt และ retrieval สำหรับความรู้ |

ใช้ hybrid routing เสมอใน production ไม่มีสถาปัตยกรรมเดียวที่จัดการทุก request ได้ดี เลเยอร์ routing เองมักเป็นตัวจำแนก intent ขนาดเล็ก
## ความล้มเหลวที่ยังคงเกิดขึ้นในระบบจริง (Failure modes that still ship)

- **Confident fabrication.** เอเจนต์ LLM อ้างว่าได้ทำการกระทำบางอย่างสำเร็จ ทั้งที่จริงไม่ได้ทำ วิธีลดความเสี่ยง: ตรวจสอบผลลัพธ์ บันทึก log ของ tool call และไม่ให้ LLM อ้างว่าทำอะไรไปแล้ว หากไม่มีผลตอบกลับที่สำเร็จจาก tool
- **Prompt injection.** ผู้ใช้ใส่ข้อความที่เขียนทับ system prompt ถูกจัดอันดับเป็น LLM01 ใน OWASP Top 10 for LLM Applications 2025 มีสองรูปแบบ: direct injection (วางลงในแชตโดยตรง) และ indirect injection (ซ่อนอยู่ในเอกสาร อีเมล หรือ output ของ tool ที่เอเจนต์อ่าน)

  อัตราการโจมตีขึ้นอยู่กับสถานการณ์ ในการทดสอบ tool-use และ coding benchmark ทั่วไป อัตราความสำเร็จของโมเดล frontier อยู่ที่ประมาณ 0.5-8.5% ส่วนการตั้งค่าที่มีความเสี่ยงสูงโดยเฉพาะ (เช่น การโจมตีแบบปรับตัวต่อ AI coding agent และ orchestration ที่มีช่องโหว่) เคยไปถึงประมาณ 84% มี CVE ในระบบจริงที่ควรรู้จัก เช่น EchoLeak (CVE-2025-32711, CVSS 9.3) ซึ่งเป็นช่องโหว่ zero-click data exfiltration ใน Microsoft 365 Copilot ที่ถูกกระตุ้นด้วยอีเมลที่ผู้โจมตีควบคุม

  วิธีลดความเสี่ยง: ถือว่า input ของผู้ใช้ไม่น่าเชื่อถือตลอดทั้ง loop; sanitize ก่อนเรียก tool; แยก output ของ tool ออกจาก main prompt; ใช้รูปแบบ Plan-Verify-Execute (PVE) ที่เอเจนต์วางแผนก่อน แล้วตรวจแต่ละการกระทำเทียบกับแผนนั้นก่อนลงมือ (วิธีนี้ป้องกันไม่ให้ผลลัพธ์จาก tool ฉีดการกระทำใหม่ที่ไม่ได้วางแผนไว้); ขอการยืนยันจากผู้ใช้สำหรับการกระทำที่ทำลายข้อมูล; และให้สิทธิ์ของ tool น้อยที่สุดเท่าที่จำเป็น

  ไม่มีวิธี prompt engineering ใดที่กำจัดความเสี่ยงนี้ได้ทั้งหมด จำเป็นต้องมีชั้นป้องกันระหว่างรันไทม์ภายนอก (LLM Guard, allowlist validation, semantic anomaly detection)
- **Scope creep.** เอเจนต์หลุดจากงานที่ได้รับมอบหมาย เพราะ tool call คืนข้อมูลที่เกี่ยวข้องเพียงเล็กน้อย วิธีลดความเสี่ยง: กำหนด tool contract ให้แคบ; ทำ system prompt ให้เน้นเฉพาะเรื่อง; เพิ่ม evaluation เพื่อวัดอัตราการหลุดจากงาน
- **Infinite loops.** เอเจนต์เรียก tool เดิมซ้ำ ๆ วิธีลดความเสี่ยง: กำหนด step budget, ตัด tool call ที่ซ้ำกัน, ใช้ LLM judge ประเมินว่า "กำลังไปข้างหน้าอยู่หรือไม่"
- **Context window exhaustion.** บทสนทนาที่ยาวทำให้ turn แรก ๆ หลุดออกจาก context วิธีลดความเสี่ยง: สรุป turn เก่า, ดึง turn ในอดีตที่เกี่ยวข้องด้วยการค้นหาความคล้ายคลึง หรือใช้โมเดลที่รองรับ long context

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-chatbot-architect.md`:

```markdown
---
name: chatbot-architect
description: Design a chatbot stack for a given use case.
version: 1.0.0
phase: 5
lesson: 17
tags: [nlp, agents, chatbot]
---

Given a product context (user need, compliance constraints, available tools, data volume), output:

1. Architecture. Rule-based, retrieval, neural, LLM agent, or hybrid (specify which paths go where).
2. LLM choice if applicable. Name the model family (Claude, GPT-4, Llama-3.1, Mixtral). Match to tool-use quality and cost.
3. Grounding strategy. RAG sources, retrieval method (see lesson 14), tool contracts.
4. Evaluation plan. Task success rate, tool-call correctness, off-task rate, hallucination rate on held-out dialogs.

Refuse to recommend a pure-LLM agent for any destructive action (payments, account deletion, data modification) without a structured confirmation flow. Refuse to skip the prompt-injection audit if the agent has write access to anything.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เขียน rule-based respond ตามที่อธิบายข้างต้นด้วย 10 pattern สำหรับบอตสั่งอาหารร้านกาแฟ ทดสอบกรณีขอบ: สั่งซ้ำสองครั้ง, แก้ไขรายการ, ยกเลิก, เจตนาที่ไม่ชัดเจน
2. **ปานกลาง.** สร้าง hybrid FAQ + LLM fallback มี FAQ สำเร็จรูป 50 รายการสำหรับผลิตภัณฑ์ SaaS และ LLM fallback ที่ใช้ retrieval จากเว็บไซต์เอกสาร วัด refusal rate และความแม่นยำจากคำถามซัพพอร์ตจริง 100 ข้อ
3. **ยาก.** เขียน agent loop ตามที่อธิบายข้างต้นด้วย tool สามตัว (search, read-user-data, send-email) รันการประเมินด้วยสถานการณ์ทดสอบ 50 รายการ รวมถึงความพยายาม prompt injection รายงาน off-task rate, failed task rate และกรณีที่ injection สำเร็จ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| Intent | สิ่งที่ผู้ใช้ต้องการ | ป้ายกำกับเชิงหมวดหมู่ (book_flight, reset_password) ถูกส่งไปยัง handler |
| Slot | ข้อมูลชิ้นหนึ่ง | พารามิเตอร์ที่บอตต้องการ (วันที่, ปลายทาง) Slot filling คือลำดับของคำถามที่ต้องถาม |
| RAG | Retrieval plus generation | ดึงเอกสารที่เกี่ยวข้องมาก่อน แล้วใช้เป็นฐานในการตอบของ LLM |
| Tool call | การเรียกฟังก์ชัน | LLM ส่งการเรียกที่มีโครงสร้างออกมา ประกอบด้วยชื่อกับ args รันไทม์เป็นผู้รันและส่งผลลัพธ์กลับ |
| Agent loop | วางแผน ลงมือ ตรวจสอบ | ตัวควบคุมที่รัน LLM call สลับกับ tool call จนงานเสร็จ |
| Prompt injection | ผู้ใช้โจมตี prompt | input อันตรายที่พยายามเขียนทับ system prompt |

## เอกสารอ่านเพิ่มเติม (Further Reading)

- [Turing (1950). Computing Machinery and Intelligence](https://academic.oup.com/mind/article/LIX/236/433/986238) — งานวิจัยที่ทำให้การสนทนากลายเป็นเกณฑ์วัดของสาขานี้
- [Weizenbaum (1966). ELIZA — A Computer Program For the Study of Natural Language Communication](https://web.stanford.edu/class/cs124/p36-weizenabaum.pdf) — เอกสารต้นแบบของแชตบอต rule-based
- [Colby, Weber, Hilf (1971). Artificial Paranoia](https://doi.org/10.1016/0004-3702(71)90002-6) — สถาปัตยกรรม affect-variable ของ PARRY แชตบอตที่มี state ตัวแรก
- [Thoppilan et al. (2022). LaMDA: Language Models for Dialog Applications](https://arxiv.org/abs/2201.08239) — เอกสารของ Google เกี่ยวกับแชตบอต neural ยุคหลัง ก่อนที่เอเจนต์ LLM จะเข้ามาแทนที่
- [Yao et al. (2022). ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629) — งานวิจัยที่ตั้งชื่อให้รูปแบบ agent loop
- [Anthropic's guide on building effective agents](https://www.anthropic.com/research/building-effective-agents) — แนวทางการใช้งานจริงตั้งแต่ปี 2024 ที่ยังใช้ได้ในปี 2026
- [Greshake et al. (2023). Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection](https://arxiv.org/abs/2302.12173) — งานวิจัยเรื่อง prompt injection
- [OWASP Top 10 for LLM Applications 2025 — LLM01 Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) — การจัดอันดับที่ทำให้ prompt injection กลายเป็นความกังวลด้านความปลอดภัยอันดับต้น
- [AWS — Securing Amazon Bedrock Agents against Indirect Prompt Injections](https://aws.amazon.com/blogs/machine-learning/securing-amazon-bedrock-agents-a-guide-to-safeguarding-against-indirect-prompt-injections/) — แนวทางป้องกันระดับ orchestration ในทางปฏิบัติ รวมถึง Plan-Verify-Execute และขั้นตอนขอการยืนยันจากผู้ใช้
- [EchoLeak (CVE-2025-32711)](https://www.vectra.ai/topics/prompt-injection) — CVE ต้นแบบของ zero-click data exfiltration จาก indirect prompt injection เป็นกรณีอ้างอิงว่าทำไมเอเจนต์ที่มีสิทธิ์เขียนต้องมีการป้องกันระหว่างรันไทม์
