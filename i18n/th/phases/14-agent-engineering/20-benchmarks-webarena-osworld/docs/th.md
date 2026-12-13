# Benchmark: WebArena และ OSWorld (Benchmarks: WebArena and OSWorld)

> WebArena ทดสอบความสามารถของ web agent ผ่านแอปที่โฮสต์เอง 4 ตัว ส่วน OSWorld ทดสอบความสามารถของ desktop agent บน Ubuntu, Windows และ macOS ตอนเปิดตัว (2023–2024) ทั้งสองแสดงให้เห็นช่องว่างขนาดใหญ่ระหว่าง agent ที่ดีที่สุดกับมนุษย์ ช่องว่างนี้กำลังแคบลง แต่รูปแบบของความล้มเหลวยังเหมือนเดิม

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 19 (SWE-bench, GAIA)
**Time:** ~60 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- อธิบายแอปที่โฮสต์เองทั้งสี่ตัวของ WebArena และเหตุผลที่การประเมินผลแบบ execution-based สำคัญ
- อธิบายว่าทำไม OSWorld จึงใช้ screenshot ของระบบปฏิบัติการจริง แทนที่จะใช้ accessibility API
- ระบุรูปแบบความล้มเหลวหลักสองอย่างของ OSWorld คือ GUI grounding และ operational knowledge
- สรุปสิ่งที่ OSWorld-G และ OSWorld-Human เพิ่มเข้ามาจาก benchmark หลัก

## ปัญหา (The Problem)

Generalist agent เรียกใช้ tool ได้ แต่มันควบคุมเบราว์เซอร์ผ่านการคลิก 20 ครั้งเพื่อทำ shopping checkout ให้สำเร็จได้หรือไม่ มันตั้งค่าเครื่อง Linux ได้โดยใช้แค่คีย์บอร์ดและเมาส์หรือเปล่า คำถามเหล่านี้คือสิ่งที่ WebArena และ OSWorld ตอบ

## แนวคิด (The Concept)

### WebArena (Zhou et al., ICLR 2024)

- งานแบบ long-horizon 812 งานบนเว็บแอปที่โฮสต์เองสี่ตัว ได้แก่ เว็บขายของ ฟอรัม เครื่องมือ dev คล้าย GitLab และ CMS สำหรับธุรกิจ
- มี utility เพิ่มเติม ได้แก่ แผนที่ เครื่องคิดเลข และ scratchpad
- การประเมินผลเป็นแบบ execution-based ผ่าน gym API เช่น ออเดอร์ถูกวางจริงไหม issue ถูกปิดไหม หน้า CMS ถูกอัปเดตไหม
- ตอนเปิดตัว GPT-4 agent ที่ดีที่สุดทำ success rate ได้ 14.41% ขณะที่มนุษย์ได้ 78.24%

การที่เป็นแอปที่โฮสต์เองมีความสำคัญ เพราะ benchmark จะไม่แกว่งไปมา เนื่องจากแอปเป้าหมายถูกล็อกเวอร์ชันไว้และทำซ้ำได้

### ส่วนขยาย

- **VisualWebArena**: งานที่ต้องอาศัยการมองเห็น ซึ่งความสำเร็จขึ้นอยู่กับการตีความรูปภาพ (screenshot เป็น observation ระดับหลัก)
- **TheAgentCompany** (ธ.ค. 2024): เพิ่ม terminal และงาน coding ใกล้กับสภาพแวดล้อมการทำงานระยะไกลจริงมากขึ้น

### OSWorld (Xie et al., NeurIPS 2024)

- งานคอมพิวเตอร์จริง 369 งานบน Ubuntu, Windows และ macOS
- ควบคุมคีย์บอร์ดและเมาส์แบบอิสระกับแอปพลิเคชันจริง
- ใช้ screenshot ความละเอียด 1920×1080 เป็น observation
- ตอนเปิดตัว โมเดลที่ดีที่สุดทำได้ 12.24% ขณะที่มนุษย์ได้ 72.36%

### รูปแบบความล้มเหลวหลัก

1. **GUI grounding** การแมปจาก pixel ไปยัง element โมเดลมีปัญหาในการระบุตำแหน่ง UI element ได้อย่างน่าเชื่อถือในความละเอียด 1920×1080
2. **Operational knowledge** เมนูไหนมีการตั้งค่า shortcut ไหนใช้ได้ preference pane ไหนมีตัวเลือกที่ต้องการ นี่คือความรู้ส่วนหางที่มนุษย์สะสมมาหลายปี

### งานต่อยอด

- **OSWorld-G**: ชุดทดสอบ grounding 564 ตัวอย่าง พร้อมชุดข้อมูลเทรน Jedi แยก grounding ออกจาก planning เพื่อให้วัดแต่ละส่วนแยกกันได้
- **OSWorld-Human**: ชุด gold action trajectory ที่คัดและตรวจด้วยมือ แสดงให้เห็นว่า agent ชั้นนำใช้ขั้นตอนมากกว่าที่จำเป็น 1.4–2.7 เท่า (ช่องว่างด้านประสิทธิภาพของ trajectory)

### ทำไมเรื่องนี้จึงสำคัญ

Claude computer use, OpenAI CUA และ Gemini 2.5 Computer Use (Lesson 21) ล้วนถูกเทรนด้วย workload ที่ถูกกำหนดรูปแบบโดย WebArena และ OSWorld benchmark คือเป้าหมาย ส่วนโมเดลใน production คือคำตอบที่ถูกส่งมอบจริง

### จุดที่การ benchmark มักผิดพลาด

- **การประเมินด้วย screenshot อย่างเดียว** OSWorld ขับเคลื่อนด้วย screenshot การประเมิน agent ที่ใช้ DOM หรือ accessibility API บน OSWorld จะพลาดความท้าทายด้าน grounding
- **การมองข้ามความยาวของ trajectory** การให้คะแนนจาก success rate อย่างเดียวจะพลาดความไม่มีประสิทธิภาพ 1.4–2.7 เท่าที่ OSWorld-Human เปิดเผย
- **แอปที่โฮสต์เองและล้าสมัย** แอปของ WebArena ล็อกเวอร์ชันเฉพาะไว้ การอัปเดตโดยไม่คัดสรรใหม่จะทำให้เปรียบเทียบผลไม่ได้

```figure
ae-agent-human-gap
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน web-agent harness แบบง่ายขึ้นมา:

- state machine ของ "แอปช้อปปิ้ง" อย่างง่าย ได้แก่ list_items, add_to_cart, checkout
- gold trajectory สำหรับ 3 งาน
- agent แบบ scripted ที่พยายามทำแต่ละงาน
- evaluator แบบ execution-based (ตรวจสอบ state) และ metric ประสิทธิภาพของ trajectory (จำนวนขั้นเทียบกับ gold)

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือ success rate และประสิทธิภาพของ trajectory ของแต่ละงาน ซึ่งสะท้อนวิธีการของ OSWorld-Human

## ใช้งานจริง (Use It)

- **WebArena Verified** ที่โฮสต์เองบน cluster ภายในสำหรับการประเมินต่อเนื่อง
- **OSWorld** บนฟลีต VM สำหรับ desktop agent
- **Computer-use agent** (Lesson 21) ได้แก่ Claude, OpenAI CUA และ Gemini ซึ่งถูกเทรนด้วย workload ลักษณะนี้ทั้งหมด
- **flow ของผลิตภัณฑ์คุณเอง** เก็บ gold trajectory สำหรับ 20 งานที่สำคัญที่สุดของคุณ แล้วรัน agent กับงานเหล่านั้นทุกสัปดาห์

## ส่งมอบ (Ship It)

`outputs/skill-web-desktop-harness.md` เขียน web/desktop agent harness ที่มีการประเมินแบบ execution-based และ metric ประสิทธิภาพของ trajectory

## แบบฝึกหัด (Exercises)

1. ขยาย toy harness ด้วยแอปตัวที่สอง (ฟอรัม) เขียน 3 งานพร้อม gold trajectory
2. เพิ่มการรายงานประสิทธิภาพของ trajectory ต่อแต่ละงาน ใน toy ของคุณ agent ช้ากว่า gold 1 เท่า 2 เท่า หรือ 3 เท่า
3. เขียน tool "ตัวล่อ" ที่ gold trajectory ไม่เคยใช้ scripted agent จะถูกล่อให้ใช้หรือไม่
4. อ่าน OSWorld-G จะแยกความล้มเหลวด้าน grounding ออกจากความล้มเหลวด้าน planning ในการประเมินของคุณเองได้อย่างไร
5. อ่าน README ของแอป WebArena เมื่ออัปเกรดแอปที่ล็อกเวอร์ชันไว้ตัวหนึ่ง อะไรจะพัง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| WebArena | "Web agent benchmark" | 812 งานบนแอปที่โฮสต์เอง 4 ตัว การประเมินแบบ gym |
| VisualWebArena | "Visual WebArena" | WebArena ที่ต้องอาศัยการมองเห็น screenshot คือ observation |
| OSWorld | "Desktop agent benchmark" | 369 งานบน Ubuntu/Windows/macOS จริง |
| GUI grounding | "Pixel-to-element mapping" | โมเดลระบุตำแหน่ง UI element ในความละเอียด 1920x1080 |
| Operational knowledge | "OS know-how" | รู้ว่าเมนูไหน shortcut ไหน preference pane ไหน |
| OSWorld-G | "Grounding suite" | ตัวอย่างสำหรับทดสอบ grounding อย่างเดียว 564 ตัวอย่าง พร้อมชุดเทรน |
| OSWorld-Human | "Gold trajectories" | ลำดับการกระทำของผู้เชี่ยวชาญมนุษย์ที่ทำด้วยมือ ใช้วัดประสิทธิภาพ |
| Trajectory efficiency | "Steps over gold" | จำนวนขั้นของ agent หารด้วยจำนวนขั้นขั้นต่ำของมนุษย์ |

## อ่านเพิ่มเติม (Further Reading)

- [Zhou et al., WebArena (arXiv:2307.13854)](https://arxiv.org/abs/2307.13854) — benchmark เว็บสี่แอป
- [Xie et al., OSWorld (arXiv:2404.07972)](https://arxiv.org/abs/2404.07972) — benchmark desktop ข้ามระบบปฏิบัติการ
- [Anthropic, Introducing computer use](https://www.anthropic.com/news/3-5-models-and-computer-use) — ความสามารถของ Claude ที่ถูกกำหนดรูปแบบโดย benchmark
- [OpenAI, Computer-Using Agent](https://openai.com/index/computer-using-agent/) — ตัวเลข OSWorld และ WebArena
