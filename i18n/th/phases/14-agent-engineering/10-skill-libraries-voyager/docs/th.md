# ไลบรารีทักษะและการเรียนรู้ตลอดชีวิต (Voyager) (Skill Libraries and Lifelong Learning (Voyager))

> Voyager (Wang et al., TMLR 2024) ปฏิบัติต่อโค้ดที่รันได้เป็นทักษะ ทักษะมีชื่อ ค้นคืนได้ ประกอบกันได้ และถูกปรับปรุงจาก feedback ของสภาพแวดล้อม นี่คือ reference architecture สำหรับ skills ของ Claude Agent SDK, skillkit และรูปแบบ skill-library ปี 2026

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 07 (MemGPT), Phase 14 · 08 (Letta Blocks)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุองค์ประกอบทั้งสามของ Voyager ได้แก่ automatic curriculum, skill library และ iterative prompting พร้อมบทบาทของแต่ละส่วน
- อธิบายได้ว่าทำไม Voyager จึงทำให้ action space เป็นโค้ด ไม่ใช่คำสั่งพื้นฐาน
- เขียน stdlib skill library ที่มีการลงทะเบียน การค้นคืน การประกอบ และการปรับปรุงจากความล้มเหลว
- เทียบรูปแบบของ Voyager กับ skills ของ Claude Agent SDK ปี 2026 และระบบนิเวศ skillkit

## ปัญหา (The Problem)

เอเจนต์ที่สร้างทุกความสามารถใหม่ตั้งแต่ศูนย์ในทุกเซสชันจะทำผิดพลาดสามอย่าง:

1. **เปลือง token** ทุกงานต้องดึงการให้เหตุผลแบบเดิมออกมาใหม่
2. **สูญเสียความคืบหน้า** การแก้ไขที่เรียนรู้ในเซสชัน A ไม่ถูกส่งต่อไปยังเซสชัน B
3. **ล้มเหลวเมื่อต้องประกอบงานระยะยาว** งานซับซ้อนต้องมีลำดับชั้นของความสามารถ และ prompt แบบครั้งเดียวไม่สามารถแสดงลำดับชั้นนี้ได้

คำตอบของ Voyager คือ ปฏิบัติต่อความสามารถที่นำกลับมาใช้ซ้ำแต่ละอย่างเป็นก้อนโค้ดที่มีชื่อ เก็บไว้ในไลบรารี ค้นคืนได้ด้วยความคล้ายคลึง ประกอบกับทักษะอื่นได้ และถูกปรับปรุงจาก feedback ตอนรันโค้ด

## แนวคิด (The Concept)

### องค์ประกอบทั้งสาม

Voyager (arXiv:2305.16291) จัดโครงสร้างเอเจนต์รอบสามส่วน:

1. **Automatic curriculum** ตัวเสนองานที่ขับเคลื่อนด้วยความอยากรู้อยากเห็นเลือกงานถัดไปจากชุดทักษะปัจจุบันของเอเจนต์และสถานะของสภาพแวดล้อม การสำรวจเป็นแบบ bottom-up
2. **Skill library** แต่ละทักษะคือโค้ดที่รันได้ มีการเพิ่มทักษะใหม่เมื่องานสำเร็จ ทักษะถูกค้นคืนด้วยความคล้ายคลึงระหว่าง query กับ description
3. **Iterative prompting mechanism** เมื่อล้มเหลว เอเจนต์จะได้รับ execution error, feedback จากสภาพแวดล้อม และผล self-verification แล้วปรับปรุงทักษะ

การประเมินใน Minecraft (Wang et al., 2024): ได้ไอเท็มที่ไม่ซ้ำกันมากกว่า 3.3 เท่า ทำเครื่องมือหินเร็วกว่า 8.5 เท่า ทำเครื่องมือเหล็กเร็วกว่า 6.4 เท่า และเดินทางข้ามแผนที่นานกว่า 2.3 เท่าเมื่อเทียบกับ baseline ตัวเลขเหล่านี้เจาะจงกับ Minecraft แต่รูปแบบนี้นำไปใช้กับงานอื่นได้

### Action space = โค้ด

เอเจนต์ส่วนใหญ่สร้างคำสั่งพื้นฐาน Voyager สร้างฟังก์ชัน JavaScript ทักษะหนึ่งอันมีลักษณะดังนี้:

```
async function craftIronPickaxe(bot) {
  await mineIron(bot, 3);
  await mineStick(bot, 2);
  await placeCraftingTable(bot);
  await craft(bot, 'iron_pickaxe');
}
```

ประกอบจากทักษะย่อย จัดเก็บโดยใช้ description และ embedding เป็นคีย์ ค้นคืนมาในรูปของโปรแกรม ไม่ใช่ prompt

นี่คือ skill ของ Claude Agent SDK ปี 2026: ก้อนโค้ดที่มีชื่อ ค้นคืนได้ พร้อมคำสั่งที่เอเจนต์โหลดเมื่อต้องการใช้

### การค้นคืนทักษะ

งานใหม่ "สร้าง diamond pickaxe" เอเจนต์จะ:

1. embed คำอธิบายของงาน
2. query skill library เพื่อหา skill ที่คล้ายที่สุด top-k
3. ค้นคืน `craftIronPickaxe`, `mineDiamond`, `placeCraftingTable` ฯลฯ
4. ประกอบทักษะใหม่จาก primitive ที่ค้นคืนมารวมกับตรรกะใหม่

นี่คือรูปแบบที่ MCP resources (Phase 13) และ Agent SDK skills นำไปใช้ คือการค้นคืนจากพื้นผิวความรู้หรือโค้ด จำกัดขอบเขตให้อยู่กับงานปัจจุบัน

### การปรับปรุงซ้ำ

Feedback loop ของ Voyager:

1. เอเจนต์เขียนทักษะ
2. ทักษะรันกับสภาพแวดล้อม
3. ได้สัญญาณหนึ่งในสามแบบ: `success`, `error` (พร้อม stack trace), `self-verification failure`
4. เอเจนต์เขียนทักษะใหม่โดยใช้สัญญาณนั้นเป็นบริบท
5. วนซ้ำจนสำเร็จหรือครบจำนวนรอบสูงสุด

นี่คือ Self-Refine (Lesson 05) ที่ประยุกต์กับการสร้างโค้ดพร้อมการตรวจสอบที่ยึดกับสภาพแวดล้อม CRITIC (Lesson 05) ใช้รูปแบบเดียวกัน แต่ใช้เครื่องมือภายนอกเป็นตัวตรวจสอบ

### Curriculum และการสำรวจ

โมดูล curriculum ของ Voyager เสนองานอย่าง "สร้างที่พักพิงใกล้ทะเลสาบ" จากสิ่งที่เอเจนต์มีและสิ่งที่ยังไม่เคยทำ ตัวเสนองานใช้สถานะสภาพแวดล้อมรวมกับรายการทักษะ เพื่อเลือกงานที่อยู่เหนือความสามารถปัจจุบันเล็กน้อย ซึ่งเป็นจุดที่เหมาะสมสำหรับการสำรวจ

สำหรับเอเจนต์ระดับ production แนวคิดนี้แปลได้เป็นตัวดำเนินการ "อะไรที่ยังขาด": เมื่อมี skill library ปัจจุบันและโดเมนหนึ่ง ทักษะใดบ้างที่เรายังไม่ครอบคลุม ทีมส่วนใหญ่ทำสิ่งนี้ด้วยมือในรูปของการทบทวน curriculum

### จุดที่รูปแบบนี้มักพลาด

- **Skill library เสื่อม** ทักษะเดิมถูกเพิ่มซ้ำ 10 ครั้งด้วย description ที่ต่างกันเล็กน้อย ให้ทำ deduplication ตอนเขียน การค้นคืนจะได้เพียงหนึ่งรายการ
- **Composed-skill drift** skill แม่พึ่งพา skill ลูกที่ถูกปรับปรุงไปแล้ว ให้กำหนดเวอร์ชันของ skill skill แม่ที่ pin ไว้ที่ v1 จะไม่อัปเดตไปเป็น v3 เอง
- **คุณภาพการค้นคืน** การค้นคืนแบบ vector ด้วย description ของทักษะจะแย่ลงเมื่อไลบรารีมีจำนวนหลายร้อย ให้เสริมด้วย tag filter และข้อจำกัดแบบตายตัว (เช่น "เฉพาะทักษะที่มี `category=tooling`")

```figure
voyager-skills
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน stdlib skill library:

- `Skill` มี name, description, code (เป็น string), version, tags, dependencies
- `SkillLibrary` มี register, search (token overlap), compose (topological sort ของ dependency) และ refine (เพิ่มเวอร์ชันเมื่ออัปเดต)
- เอเจนต์แบบสคริปต์ที่ลงทะเบียนทักษะ primitive สามอย่าง ประกอบทักษะที่สี่ ล้มเหลวหนึ่งครั้ง แล้วปรับปรุง

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์แสดงการเขียนลงไลบรารี การค้นคืน การประกอบ การรันที่ล้มเหลว และการปรับปรุงเป็น v2 คือลูป Voyager ครบทั้งวงจร

## การใช้งาน (Use It)

- **Claude Agent SDK skills** (Anthropic) ตัวอ้างอิงปี 2026: แต่ละ skill มี description, code และ instructions โหลดตามความต้องการระหว่างเซสชันของเอเจนต์
- **skillkit** (npm: skillkit) จัดการ skill ข้ามเอเจนต์เขียนโค้ดกว่า 32 ตัว
- **Skill library แบบกำหนดเอง** เฉพาะโดเมน (skill ด้าน SQL สำหรับเอเจนต์ข้อมูล, skill ด้าน Terraform สำหรับเอเจนต์ infra) รูปแบบของ Voyager ปรับให้เล็กลงได้
- **OpenAI Agents SDK `tools`** ระดับต่ำสุด แต่ละ tool เป็น skill น้ำหนักเบา

## นำไปใช้จริง (Ship It)

`outputs/skill-skill-library.md` สร้าง skill library ตามรูปแบบ Voyager พร้อมการลงทะเบียน การค้นคืน การกำหนดเวอร์ชัน และการปรับปรุงที่เชื่อมต่อไว้แล้วสำหรับ runtime เป้าหมายใดก็ได้

## แบบฝึกหัด (Exercises)

1. เพิ่มตัวตรวจจับ dependency cycle ใน `compose()` จะเกิดอะไรขึ้นเมื่อ skill A พึ่งพา B และ B พึ่งพา A ควรเป็น error หรือ warning
2. เขียน per-skill version pinning เมื่อ skill แม่ประกอบ skill ลูก `crafting@1` การปรับปรุง `crafting@2` ต้องไม่อัปเกรด skill แม่โดยที่คุณไม่รู้ตัว
3. แทนที่การค้นคืนด้วย token overlap ด้วย embedding จาก sentence-transformers (หรือ BM25 ที่เขียนด้วย stdlib) วัด retrieval@5 บนไลบรารีทดสอบ 50 skill
4. เพิ่มเอเจนต์ "curriculum": เมื่อกำหนดไลบรารีปัจจุบันและคำอธิบายโดเมน ให้เสนอ skill ที่ขาดหาย 5 อย่าง ให้เรียกใช้ทุกสัปดาห์
5. อ่านเอกสาร skill ของ Claude Agent SDK ของ Anthropic พอร์ตไลบรารีทดสอบไปยัง schema ของ SDK จะเปลี่ยนอะไรบ้างเรื่องการค้นพบ (discoverability)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Skill | "ความสามารถที่นำกลับมาใช้ซ้ำ" | ก้อนโค้ดที่มีชื่อพร้อม description ค้นคืนได้ด้วยความคล้ายคลึง |
| Skill library | "หน่วยความจำของเอเจนต์ว่าทำอย่างไร" | ที่เก็บถาวรของ skill ค้นหาและประกอบได้ |
| Curriculum | "ตัวเสนองาน" | ตัวสร้างเป้าหมายแบบ bottom-up ที่ขับเคลื่อนด้วยช่องว่างความสามารถปัจจุบัน |
| Composition | "DAG ของ skill" | skill เรียกใช้ skill อื่น เรียงลำดับแบบ topological ตอนรัน |
| Iterative refinement | "ลูปแก้ไขตัวเอง" | feedback จากสภาพแวดล้อม error และ self-verification ถูกนำกลับเข้าไปในเวอร์ชันถัดไป |
| Action-space-as-code | "action แบบโปรแกรม" | สร้างฟังก์ชัน ไม่ใช่คำสั่งพื้นฐาน สำหรับพฤติกรรมที่ขยายต่อเนื่องตามเวลา |
| Dedup on write | "การยุบ skill" | description ที่เกือบเหมือนกันถูกยุบรวมเป็น skill มาตรฐานเพียงหนึ่งอัน |

## อ่านเพิ่มเติม (Further Reading)

- [Wang et al., Voyager (arXiv:2305.16291)](https://arxiv.org/abs/2305.16291) เปเปอร์ต้นฉบับของ skill library
- [Claude Agent SDK overview](https://platform.claude.com/docs/en/agent-sdk/overview) skills ในฐานะการนำไปใช้จริงปี 2026
- [Anthropic, Building agents with the Claude Agent SDK](https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk) skills และ subagents ในการใช้งานจริง
- [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651) ลูปการปรับปรุงที่อยู่เบื้องหลัง Voyager
