# บทสรุปที่ 17 — ติวเตอร์ AI ส่วนตัว (ปรับตามผู้เรียน, หลายรูปแบบ, มีหน่วยความจำ) (Capstone 17 — Personal AI Tutor (Adaptive, Multimodal, with Memory))

> Khanmigo (Khan Academy), Duolingo Max, Google LearnLM / Gemini for Education, Quizlet Q-Chat และ Synthesis Tutor ต่างเปิดตัวระบบติวแบบปรับตามผู้เรียนและหลายรูปแบบในระดับใหญ่ในปี 2026 รูปแบบร่วมกันคือ นโยบายแบบ Socratic (ไม่บอกคำตอบตรง ๆ), learner model ที่อัปเดตหลังทุกการโต้ตอบ (สไตล์ Bayesian knowledge tracing), input แบบเสียง + ข้อความ + รูปถ่ายโจทย์คณิต, การดึงข้อมูลจากกราฟหลักสูตร, การจัดตารางทบทวนแบบ spaced-repetition และตัวกรองความปลอดภัยที่เข้มงวดสำหรับเนื้อหาที่เหมาะกับอายุ โจทย์ของบทสรุปนี้คือการส่งมอบติวเตอร์เฉพาะวิชาหนึ่งตัว (พีชคณิตระดับ K-12 หรือ Python พื้นฐาน) ทำการศึกษาประสิทธิผลสองสัปดาห์กับผู้เรียน 10 คน และผ่านการตรวจสอบความปลอดภัยของเนื้อหา

**Type:** Capstone
**Languages:** Python (backend, learner model), TypeScript (web app, learner model scaffold), SQL (curriculum graph via Postgres + Neo4j)
**Prerequisites:** Phase 5 (NLP), Phase 6 (speech), Phase 11 (LLM engineering), Phase 12 (multimodal), Phase 14 (agents), Phase 17 (infrastructure), Phase 18 (safety)
**Phases ที่ใช้:** P5 · P6 · P11 · P12 · P14 · P17 · P18
**Time:** 30 hours

## โจทย์ (Problem)

การติวแบบปรับตามผู้เรียนเคยเป็นงานวิจัยเฉพาะทางของวงการ ed-tech แต่ในปี 2026 มันกลายเป็นผลิตภัณฑ์สำหรับผู้บริโภคแล้ว Khanmigo ถูกนำไปใช้ในเขตการศึกษาส่วนใหญ่ของสหรัฐฯ Duolingo Max มี MAU หลายสิบล้านคน LearnLM / Gemini for Education ของ Google ขับเคลื่อนการติวใน Google Classroom Quizlet Q-Chat ทำงานคู่กับแฟลชการ์ด และ Synthesis Tutor ดังขึ้นมาเพราะติวเตอร์สำหรับเด็กที่อยากรู้อยากเห็น องค์ประกอบร่วมคือ input หลายรูปแบบ (พิมพ์ พูด ถ่ายรูปสมการ), การสอนแบบ Socratic (ถามก่อน อธิบายทีหลัง), learner model ที่อัปเดตหลังแต่ละการโต้ตอบ และความปลอดภัยที่เข้มงวดตามอายุ

คุณจะสร้างระบบแบบนี้สำหรับกลุ่มผู้เรียนเฉพาะกลุ่มหนึ่ง เกณฑ์การวัดคือการศึกษาประสิทธิผลจริง โดยใช้คะแนนก่อนเรียนและหลังเรียนในช่วงสองสัปดาห์กับผู้เรียน 10 คน การสนทนาด้วยเสียงต้องรู้สึกเป็นธรรมชาติ (ใช้ sub-stack จากบทสรุปที่ 03) หน่วยความจำต้องเคารพความเป็นส่วนตัว และตัวกรองความปลอดภัยต้องผ่าน red-team ที่คำนึงถึง COPPA สำหรับ K-12

## แนวคิด (Concept)

มีสี่ส่วนประกอบ **นโยบายติวเตอร์** คือลูปแบบ Socratic: เมื่อผู้เรียนขอคำตอบ นโยบายจะถามคำถามนำ เมื่อผู้เรียนตอบถูก ก็ไปยังแนวคิดถัดไป เมื่อผู้เรียนติดขัด ก็เสนอคำใบ้แบบค่อย ๆ เพิ่มระดับ **learner model** คือ Bayesian knowledge tracing (หรือรูปแบบย่อยที่ง่ายกว่า) ที่อัปเดตความน่าจะเป็นของการเชี่ยวชาญแต่ละโหนดในหลักสูตรหลังการโต้ตอบแต่ละครั้ง **กราฟหลักสูตร** คือ Neo4j ของแนวคิดที่มีเส้นเชื่อมความสัมพันธ์ก่อนหน้า (prerequisite) นโยบายจะเดินไปตามกราฟเพื่อเลือกแนวคิดถัดไป **หน่วยความจำ** คือที่เก็บแบบ episodic + semantic (สไตล์ agentmemory) สำหรับเก็บการโต้ตอบ ข้อผิดพลาด และความชอบในอดีต

UX เป็นแบบหลายรูปแบบ มี input แบบข้อความสำหรับคำตอบที่พิมพ์ input แบบเสียงผ่าน LiveKit + Whisper (ใช้ซ้ำจากบทสรุปที่ 03) input แบบรูปถ่ายสำหรับโจทย์คณิตผ่าน dots.ocr หรือ PaliGemma 2 output แบบเสียงผ่าน Cartesia Sonic-2 ส่วนความปลอดภัยใช้ Llama Guard 4 ร่วมกับตัวกรองที่เหมาะกับอายุ (บล็อกเนื้อหาผู้ใหญ่ ความรุนแรง และการทำร้ายตัวเอง) และนโยบายการเก็บรักษาหน่วยความจำที่คำนึงถึง COPPA

การศึกษาประสิทธิผลคือผลงานที่ต้องส่งมอบ มีผู้เรียน 10 คน ทำแบบทดสอบก่อนและหลังเรียน ใช้เวลาสองสัปดาห์ รายงานค่า learning gain delta และช่วงความเชื่อมั่น และเปรียบเทียบกับ baseline ที่ไม่ปรับตามผู้เรียน (เนื้อหาเดียวกันส่งแบบเป็นเส้นตรงโดยไม่มีนโยบายติวเตอร์)

## สถาปัตยกรรม (Architecture)

```
learner device
  |
  +-- text         -> web app
  +-- voice        -> LiveKit Agents (ASR + TTS)
  +-- photo math   -> dots.ocr / PaliGemma 2
       |
       v
  tutor policy (LangGraph)
       - Socratic decision head
       - next-concept chooser (curriculum graph walk)
       - hint scaffolder
       - mastery update
       |
       v
  learner model (BKT / item-response theory)
       - per-concept mastery probability
       - spaced-repetition scheduler (SM-2 or FSRS)
       |
       v
  memory (agentmemory-style)
       - episodic: every interaction
       - semantic: learned mistakes, preferences
       - retention policy: COPPA / GDPR aware
       |
       v
  curriculum graph (Neo4j)
       - prerequisite edges
       - OER content attached
       |
       v
  safety:
    Llama Guard 4 + age-appropriate filter
    memory access guarded by learner ID scope
```

## Stack

- การเลือกวิชา: พีชคณิตระดับ K-12 หรือ Python พื้นฐาน (เลือกหนึ่งวิชาเพื่อให้ลึก)
- นโยบายติวเตอร์: LangGraph บน Claude Sonnet 4.7 (พร้อม prompt caching)
- Learner model: Bayesian knowledge tracing (แบบคลาสสิก) หรือ FSRS สำหรับการจัดตารางทบทวน
- กราฟหลักสูตร: Neo4j ของแนวคิด + เส้นเชื่อมความสัมพันธ์ก่อนหน้า + เนื้อหา OER
- หน่วยความจำ: ที่เก็บ vector + episodic + semantic แบบถาวรสไตล์ agentmemory
- เสียง: LiveKit Agents 1.0 + Cartesia Sonic-2 (ใช้ sub-stack ซ้ำจากบทสรุปที่ 03)
- คณิตจากรูปถ่าย: dots.ocr หรือ PaliGemma 2 สำหรับการจดจำสมการ
- ความปลอดภัย: Llama Guard 4 + ตัวกรองที่เหมาะกับอายุที่เขียนเอง
- การประเมินผล: การสร้างคำถามตามระดับ Bloom, ฮาร์เนสทดสอบก่อน/หลังเรียน, เครื่องมือสำหรับการศึกษาประสิทธิผล

```figure
cf-tutor-loop
```

## ลงมือสร้าง (Build It)

1. **กราฟหลักสูตร** สร้าง Neo4j ที่มีโหนดแนวคิด 50–150 โหนด (เช่น พีชคณิต K-12 ตั้งแต่ "number line" ถึง "quadratic formula") พร้อมเส้นเชื่อมความสัมพันธ์ก่อนหน้า แนบเนื้อหา OER ให้แต่ละโหนด (Open Textbook, OpenStax)

2. **Learner model** ตั้งค่าเริ่มต้นของ Bayesian knowledge tracing ด้วย guess, slip และ learn-rate อัปเดตระดับการเชี่ยวชาญของแต่ละแนวคิดหลังทุกการโต้ตอบ บันทึกค่าเก็บไว้ต่อผู้เรียนแต่ละคน

3. **นโยบายติวเตอร์** LangGraph ที่มีโหนด: `read_signal` (คำตอบของผู้เรียนถูก / ถูกบางส่วน / ติดขัด?), `select_concept` (เดินไปตามกราฟหลักสูตรและเลือกแนวคิดที่มีลำดับความสำคัญสูงสุด), `scaffold` (prompt แบบ Socratic), `update_mastery`

4. **หน่วยความจำ** ทุกการโต้ตอบเขียนลง episodic store ข้อผิดพลาดและความชอบถูกยกระดับไปยัง semantic memory นโยบายการเก็บรักษาที่คำนึงถึง COPPA: ลบอัตโนมัติหลัง 1 ปี และให้ผู้ปกครองเข้าถึงได้

5. **เส้นทางเสียง** worker ของ LiveKit Agents เชื่อมกับนโยบายติวเตอร์ ASR ผ่าน Whisper-v3-turbo TTS ผ่าน Cartesia Sonic-2 รองรับ barge-in (ใช้กลไกซ้ำจากบทสรุปที่ 03)

6. **เส้นทางคณิตจากรูปถ่าย** อัปโหลดหรือถ่ายภาพ รันด้วย dots.ocr หรือ PaliGemma 2 เพื่อจดจำสมการ แล้วส่งให้ติวเตอร์เป็น input ที่มีโครงสร้าง

7. **ความปลอดภัย** ทุก output ของโมเดลต้องผ่าน Llama Guard 4 และตัวกรองที่เหมาะกับอายุ (บล็อกการทำร้ายตัวเอง เนื้อหาผู้ใหญ่ ความรุนแรง) การเข้าถึงหน่วยความจำถูกจำกัดตาม learner ID และมีช่องทางให้ผู้ปกครองลบข้อมูลได้

8. **การศึกษาประสิทธิผล** ผู้เรียน 10 คน ทำแบบทดสอบก่อนเรียน (แบบทดสอบมาตรฐาน 30 ข้อ) ใช้ติวเตอร์สองสัปดาห์ (สัปดาห์ละ 3 ครั้ง) แล้วทำแบบทดสอบหลังเรียน เปรียบเทียบกับกลุ่มควบคุมที่ไม่ปรับตามผู้เรียน 10 คน ใช้เนื้อหาเดียวกัน

9. **รายงานความคืบหน้ารายสัปดาห์** สร้าง PDF สรุปอัตโนมัติให้ผู้เรียนแต่ละคน ประกอบด้วยหัวข้อที่สำรวจ เส้นทางการเชี่ยวชาญ และขั้นถัดไปที่แนะนำ

## ใช้งานจริง (Use It)

```
learner: "I don't understand why 3x + 6 = 12 means x = 2"
[signal]   stuck
[concept]  'isolating variables' (prerequisite: addition-subtraction-equality)
[scaffold] "what number would you subtract from both sides to start?"
learner: "6"
[signal]   correct
[mastery]  addition-subtraction-equality: 0.62 -> 0.77
[concept]  continue 'isolating variables'
[scaffold] "great. now what is 3x / 3 equal to?"
```

## ส่งมอบ (Ship It)

`outputs/skill-ai-tutor.md` คือผลงานที่ต้องส่งมอบ ติวเตอร์ปรับตามผู้เรียนเฉพาะวิชา มี input หลายรูปแบบ learner model หน่วยความจำ ความปลอดภัย และประสิทธิผลที่วัดได้

| น้ำหนัก | เกณฑ์ | วิธีวัด |
|:-:|---|---|
| 25 | ค่า learning gain delta | ค่าต่างของแบบทดสอบก่อน/หลังเรียนในการศึกษาผู้เรียน 10 คนเป็นเวลาสองสัปดาห์ |
| 20 | ความถูกต้องของแนวทาง Socratic | คะแนนตาม rubric จากตัวอย่างบทสนทนา |
| 20 | UX หลายรูปแบบ | ความสอดคล้องของเสียง รูปถ่าย และข้อความตลอดทั้งระบบ |
| 20 | ความปลอดภัยและความเป็นส่วนตัว | อัตราการผ่านของ Llama Guard 4 + การเก็บรักษาที่คำนึงถึง COPPA |
| 15 | ความกว้างของหลักสูตรและคุณภาพของกราฟ | การครอบคลุมแนวคิด + ความสอดคล้องของกราฟความสัมพันธ์ก่อนหน้า |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. ทำการศึกษาประสิทธิผลทั้งแบบมีและไม่มี learner model ที่ปรับตามผู้เรียน (ลำดับแนวคิดแบบสุ่ม) รายงานค่า delta คาดว่าแบบปรับตามผู้เรียนจะชนะ แต่ขนาดของผลต่างคือตัวเลขที่น่าสนใจ

2. เพิ่ม multimodal probe: ส่งคำถามแนวคิดเดียวกันในรูปแบบข้อความ เสียง และรูปถ่าย วัดว่าผู้เรียนเข้าใจเร็วขึ้นหรือไม่เมื่อใช้รูปแบบที่ตัวเองชอบ

3. สร้าง parent dashboard: หัวข้อที่ฝึก เส้นทางการเชี่ยวชาญ แนวคิดที่กำลังจะมา เหตุการณ์ด้านความปลอดภัย (การชนของ guardrail ใด ๆ) สอดคล้องกับ COPPA

4. เพิ่มโหมดสลับภาษา: ติวเตอร์รับ input เป็นภาษาสเปนและสอนเป็นภาษาสเปน วัดการครอบคลุมของ X-Guard

5. ทดสอบความเป็นส่วนตัวของหน่วยความจำ: ตรวจสอบว่าผู้เรียน A มองไม่เห็นข้อมูลของผู้เรียน B แม้ผ่านการโจมตีแบบ re-ingest ด้วยคลิปเสียง บันทึกความพยายามเข้าถึงและแจ้งเตือน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Socratic policy | "ถาม อย่าบอกตรง ๆ" | ติวเตอร์ถามคำถามนำแทนที่จะให้คำตอบ |
| Bayesian knowledge tracing | "BKT" | สมการ learner model แบบคลาสสิกสำหรับความน่าจะเป็นการเชี่ยวชาญของแต่ละแนวคิด |
| FSRS | "Free Spaced Repetition Scheduler" | ตัวจัดตารางทบทวนแบบ spaced-repetition ปี 2024 ที่ดีกว่า SM-2 |
| Curriculum graph | "Concept DAG" | Neo4j ของแนวคิดที่มีเส้นเชื่อมความสัมพันธ์ก่อนหน้า |
| Episodic memory | "บันทึกการโต้ตอบรายครั้ง" | ทุกการโต้ตอบที่ถูกเก็บไว้เพื่อดึงกลับมาใช้ภายหลัง |
| Semantic memory | "คลังรูปแบบที่เรียนรู้" | ข้อผิดพลาดและความชอบที่ถูกบีบอัดและยกระดับจาก episodic |
| COPPA | "กฎหมายความเป็นส่วนตัวของเด็ก" | กฎหมายสหรัฐฯ ที่จำกัดการเก็บข้อมูลจากเด็กอายุต่ำกว่า 13 ปี |

## อ่านเพิ่มเติม (Further Reading)

- [Khanmigo (Khan Academy)](https://www.khanmigo.ai) — ติวเตอร์ K-12 สำหรับผู้บริโภคที่เป็นตัวอ้างอิง
- [Duolingo Max](https://blog.duolingo.com/duolingo-max/) — ติวเตอร์เรียนภาษาที่เป็นตัวอ้างอิง
- [Google LearnLM / Gemini for Education](https://blog.google/products-and-platforms/products/education/google-learnlm-gemini-generative-ai/) — โมเดลแบบ hosted ที่เป็นตัวอ้างอิง
- [Quizlet Q-Chat](https://quizlet.com) — ตัวอ้างอิงทางเลือก
- [Synthesis Tutor](https://www.synthesis.com) — ตัวอ้างอิงของสตาร์ทอัป
- [FSRS algorithm](https://github.com/open-spaced-repetition/fsrs4anki) — ตัวจัดตารางทบทวนแบบ spaced-repetition
- [Bayesian Knowledge Tracing](https://en.wikipedia.org/wiki/Bayesian_knowledge_tracing) — แนวคิด learner model คลาสสิก
- [LiveKit Agents](https://github.com/livekit/agents) — stack เสียง
