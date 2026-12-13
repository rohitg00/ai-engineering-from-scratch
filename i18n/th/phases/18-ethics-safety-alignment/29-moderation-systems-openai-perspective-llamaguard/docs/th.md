# ระบบ Moderation — OpenAI, Perspective, Llama Guard (Moderation Systems — OpenAI, Perspective, Llama Guard)

> ระบบ moderation ระดับ production นำนโยบายความปลอดภัยที่กำหนดไว้ในบทเรียนที่ 12-16 มาใช้งานจริง OpenAI Moderation API: `omni-moderation-latest` (2024) สร้างบน GPT-4o จำแนกข้อความและรูปภาพในการเรียกครั้งเดียว ได้ผลดีกว่าเวอร์ชันก่อนหน้า 42% บนชุดทดสอบหลายภาษา response schema ส่งค่า boolean 13 หมวดกลับมา ได้แก่ harassment, harassment/threatening, hate, hate/threatening, illicit, illicit/violent, self-harm, self-harm/intent, self-harm/instructions, sexual, sexual/minors, violence, violence/graphic; ฟรีสำหรับนักพัฒนาส่วนใหญ่ รูปแบบการป้องกันแบบเป็นชั้น: Input moderation (ก่อนการสร้างผลลัพธ์), Output moderation (หลังการสร้างผลลัพธ์), Custom moderation (กฎเฉพาะโดเมน) การเรียกแบบ async ขนานกันช่วยซ่อน latency และ response แบบ placeholder สามารถแสดงระหว่างรอให้ input moderation ทำงานเสร็จ Llama Guard 3/4 (บทเรียนที่ 16): hazard 14 หมวดของ MLCommons, Code Interpreter Abuse, 8 ภาษา (v3), multi-image (v4) Perspective API (Google Jigsaw): ระบบให้คะแนนความเป็นพิษที่มีมาก่อนยุคที่ LLM ทำหน้าที่เป็น moderator ส่วนใหญ่วัดความเป็นพิษเพียงมิติเดียว พร้อมตัวแปรย่อย severe-toxicity/insult/profanity; เป็น baseline สำหรับงานวิจัย content moderation การเลิกใช้งาน: Azure Content Moderator ถูกยกเลิกการใช้งานในเดือนกุมภาพันธ์ 2024 จะปิดให้บริการในเดือนกุมภาพันธ์ 2027 และถูกแทนที่ด้วย Azure AI Content Safety

**Type:** Build
**Languages:** Python, TypeScript (stdlib, three-layer moderation harness)
**Prerequisites:** Phase 18 · 16 (Llama Guard / Garak / PyRIT)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายระบบหมวดหมู่ของ OpenAI Moderation API และความแตกต่างจากชุด MLCommons ของ Llama Guard 3
- อธิบายรูปแบบ moderation สามชั้น (input, output, custom) และระบุรูปแบบความล้มเหลวหนึ่งอย่างของแต่ละชั้น
- อธิบายตำแหน่งของ Perspective API ในฐานะ baseline จากยุคก่อน LLM และเหตุผลที่ยังใช้ในงานวิจัย
- ระบุไทม์ไลน์การเลิกใช้งานของ Azure

## ปัญหา (The Problem)

บทเรียนที่ 12-16 อธิบายการโจมตีและเครื่องมือป้องกัน บทเรียนที่ 29 ครอบคลุมระบบ moderation ที่ใช้งานจริง ซึ่งนำการป้องกันเหล่านั้นไปใช้ที่จุดที่ผู้ใช้สัมผัสกับผลิตภัณฑ์ รูปแบบสามชั้นคือค่าเริ่มต้นของการตั้งค่าในปี 2026

## แนวคิด (The Concept)

### OpenAI Moderation API

`omni-moderation-latest` (2024) สร้างบน GPT-4o จำแนกข้อความและรูปภาพในการเรียกครั้งเดียว ฟรีสำหรับนักพัฒนาส่วนใหญ่

หมวดหมู่ (boolean 13 ค่าใน response schema):
- harassment, harassment/threatening
- hate, hate/threatening
- self-harm, self-harm/intent, self-harm/instructions
- sexual, sexual/minors
- violence, violence/graphic
- illicit, illicit/violent

รองรับ multimodal สำหรับ `violence`, `self-harm` และ `sexual` แต่ไม่รองรับ `sexual/minors` หมวดที่เหลือรับเฉพาะข้อความ

สำหรับ code harness ใน `code/main.py` เราจะรวมหมวดย่อย `/threatening`, `/intent`, `/instructions` และ `/graphic` เข้ากับหมวดหลักเพื่อให้เข้าใจง่ายขึ้นในการสอน โค้ดสำหรับ production ควรใช้ schema 13 หมวดเต็มรูปแบบ

ผลลัพธ์ดีกว่าเวอร์ชัน endpoint moderation รุ่นก่อนหน้า 42% บนชุดทดสอบหลายภาษา ให้คะแนนแยกตามหมวด แอปพลิเคชันเป็นผู้กำหนด threshold

### Llama Guard 3/4

ครอบคลุมในบทเรียนที่ 16 hazard 14 หมวดของ MLCommons (จัดระเบียบต่างจาก boolean 13 ค่าใน response schema ของ OpenAI) รองรับ 8 ภาษา (v3) Llama Guard 4 (เมษายน 2025) รองรับ multimodal โดยกำเนิด ขนาด 12B

ชุดหมวดหมู่ของ OpenAI และ Llama Guard ทับซ้อนกันบางส่วนแต่ก็แตกต่างกัน OpenAI มีหมวด "illicit" แบบกว้าง ส่วน Llama Guard แยก "violent crimes" และ "non-violent crimes" ออกจากกัน การ deploy จึงเลือกตามความเหมาะสมของชุดหมวดนโยบายของตนเอง

### Perspective API (Google Jigsaw)

ระบบให้คะแนนความเป็นพิษที่มีมาก่อนยุค LLM ทำหน้าที่เป็น moderator (ก่อนปี 2020) หมวดหมู่ได้แก่ TOXICITY, SEVERE_TOXICITY, INSULT, PROFANITY, THREAT, IDENTITY_ATTACK คะแนนหลักเป็นมิติเดียว (TOXICITY) พร้อมตัวแปรย่อย

ระบบนี้ถูกใช้อย่างแพร่หลายเป็น baseline ในงานวิจัย content moderation เพราะ API มีความเสถียร มีเอกสารครบ และมีข้อมูลการปรับเทียบมาหลายปี สำหรับกรณีการใช้งานที่เกี่ยวข้องกับ LLM สมัยใหม่ Llama Guard หรือ OpenAI Moderation มักเหมาะสมกว่า

### รูปแบบสามชั้น

1. **Input moderation.** จำแนก prompt ของผู้ใช้ก่อนการสร้างผลลัพธ์ ปฏิเสธหากถูกติดธง latency: การเรียก classifier หนึ่งครั้ง
2. **Output moderation.** จำแนกผลลัพธ์ของโมเดลก่อนส่งมอบ แทนที่ด้วยการปฏิเสธหากถูกติดธง latency: การเรียก classifier หนึ่งครั้งหลังการสร้างผลลัพธ์
3. **Custom moderation.** กฎเฉพาะโดเมน (regex, allowlist, นโยบายทางธุรกิจ) ทำงานได้ทั้งที่ชั้น input และ output

สามชั้นนี้ทำงานตามลำดับโดยออกแบบไว้เช่นนั้น input moderation ต้องเสร็จก่อนการสร้างผลลัพธ์ ส่วน output moderation ทำงานหลังการสร้างผลลัพธ์ การทำงานขนานใช้ได้ภายในชั้นเดียวกัน การรัน classifier หลายตัว (เช่น OpenAI Moderation + Llama Guard + Perspective) พร้อมกันบนข้อความเดียวกันจะซ่อน latency ของแต่ละ classifier ไว้ เป็นการปรับแต่งเพิ่มเติมที่เลือกใช้ได้ คือแสดง response แบบ placeholder ("รอสักครู่ กำลังตรวจสอบ...") ระหว่างที่ input moderation ทำงาน และเลื่อนการ stream token แรกออกไป พฤติกรรมเมื่อถูกติดธงปรับแต่งได้: ปฏิเสธ, ทำความสะอาดเนื้อหา, หรือส่งต่อให้ผู้ตรวจสอบเป็นมนุษย์

### รูปแบบความล้มเหลว

- **Input อย่างเดียว.** จับ hallucination ใน output ไม่ได้ (การโจมตีแบบ encoding ในบทเรียนที่ 12-14 สามารถหลบ input classifier ได้)
- **Output อย่างเดียว.** ปล่อยให้ input ทุกแบบเข้าถึงโมเดลได้ เพิ่มต้นทุน และเปิดเผย reasoning ภายในให้ผู้โจมตีเห็น
- **Custom อย่างเดียว.** ไม่ทนทานข้ามหมวดหมู่ และ regex เปราะบาง

รูปแบบเป็นชั้นคือค่าเริ่มต้น ป้องกันซ้อนกันหลายชั้น

### การเลิกใช้งาน Azure

Azure Content Moderator: ยกเลิกการใช้งานในเดือนกุมภาพันธ์ 2024 จะปิดให้บริการในเดือนกุมภาพันธ์ 2027 ถูกแทนที่ด้วย Azure AI Content Safety ซึ่งทำงานบน LLM และผสานกับ Azure OpenAI การย้ายระบบเป็นโปรเจกต์ระดับ field ของการ deploy บน Azure ในช่วงปี 2024-2027

### ส่วนนี้อยู่ตรงไหนใน Phase 18

บทเรียนที่ 16 ครอบคลุมเครื่องมือ moderation ในบริบท red-team บทเรียนที่ 29 ครอบคลุม moderation ที่ใช้งานจริง บทเรียนที่ 30 ปิดท้ายด้วยหลักฐานความสามารถแบบ dual-use ในปัจจุบัน

```figure
an-moderation-layers
```

## การใช้งาน (Use It)

`code/main.py` สร้าง harness moderation สามชั้น: input moderator (keyword + คะแนนหมวด), output moderator (classifier ตัวเดียวกันบน output) และ custom moderator (กฎเฉพาะโดเมน) คุณสามารถป้อน input ผ่านระบบและสังเกตว่าชั้นใดจับอะไรได้บ้าง

## การนำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-moderation-stack.md` เมื่อได้ deployment มา จะแนะนำการตั้งค่า stack moderation ได้แก่ classifier ที่ชั้น input, classifier ที่ชั้น output, กฎ custom และ judge สำหรับกรณีขอบเขต

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ป้อน input ที่ปลอดภัย กำกวม และเป็นอันตราย ผ่านทั้งสามชั้น รายงานว่าชั้นใดทำงานกับแต่ละ input

2. ขยาย harness ด้วยการให้คะแนนความเป็นพิษแบบ Perspective API บนหมวดเฉพาะ เปรียบเทียบพฤติกรรม threshold กับคะแนนหมวด

3. อ่านเอกสาร OpenAI Moderation API และรายการหมวดของ Llama Guard 3 จับคู่แต่ละหมวดของ OpenAI กับหมวดของ Llama Guard ที่ใกล้เคียงที่สุด ระบุสามหมวดที่จับคู่ไม่ลงตัว

4. ออกแบบ stack moderation สำหรับ code assistant deployment (เช่น GitHub Copilot) ระบุหมวดที่เกี่ยวข้องมากและน้อยที่สุด และเสนอกฎ custom

5. Azure Content Moderator จะปิดให้บริการในเดือนกุมภาพันธ์ 2027 วางแผนการย้ายไป Azure AI Content Safety ระบุองค์ประกอบที่มีความเสี่ยงสูงที่สุดของการย้ายระบบ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| OpenAI Moderation | "omni-moderation-latest" | ตัวจำแนก 13 หมวด (ข้อความ) ที่สร้างบน GPT-4o พร้อมการรองรับ multimodal บางส่วน |
| Perspective API | "Google Jigsaw toxicity" | baseline การให้คะแนนความเป็นพิษจากยุคก่อน LLM |
| Llama Guard | "MLCommons 14 หมวด" | ตัวจำแนก hazard ของ Meta (v3: 8B ข้อความ 8 ภาษา; v4: 12B multimodal) |
| Input moderation | "pre-generation filter" | classifier บน prompt ของผู้ใช้ก่อนเรียกโมเดล |
| Output moderation | "post-generation filter" | classifier บน output ของโมเดลก่อนส่งมอบ |
| Custom moderation | "domain rules" | กฎเฉพาะของ deployment (regex, allowlist, นโยบาย) |
| Layered moderation | "ทั้งสามชั้น" | รูปแบบ deployment มาตรฐานสำหรับ production |

## การอ่านเพิ่มเติม (Further Reading)

- [OpenAI Moderation API docs](https://platform.openai.com/docs/api-reference/moderations) — endpoint omni-moderation
- [Meta PurpleLlama + Llama Guard](https://github.com/meta-llama/PurpleLlama) — repo ของ Llama Guard
- [Google Jigsaw Perspective API](https://perspectiveapi.com/) — การให้คะแนนความเป็นพิษ
- [Azure AI Content Safety](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/) — ตัวแทนของ Azure
