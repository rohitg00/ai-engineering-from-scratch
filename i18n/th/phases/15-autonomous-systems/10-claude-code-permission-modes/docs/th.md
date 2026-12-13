# Permission Mode สำหรับ Agent แบบอัตโนมัติ (Permission Modes for Autonomous Agents)

> permission ladder คือระดับความเป็นอิสระที่ไล่ตั้งแต่ตรวจทุก action ไปจนถึงอนุมัติทุกอย่าง และเป็นวิธีที่ harness ใช้กำหนดว่า agent แบบอัตโนมัติทำอะไรได้บ้างโดยไม่ต้องถามก่อน Claude Code ซึ่งเป็นตัวอย่างในบทเรียนนี้มี mode แบบนี้หกแบบ: "plan" ถามก่อนทุก action, "default" (ใน UI ใช้ชื่อว่า "Manual") ถามเฉพาะ action ที่เสี่ยง, "acceptEdits" อนุมัติการเขียนไฟล์อัตโนมัติ แต่ยังขอยืนยันก่อนรัน shell และ "bypassPermissions" อนุมัติทุกอย่าง Auto Mode ซึ่งเป็น permission mode `auto` จะแทนที่การอนุมัติทีละ action ด้วยโมเดล classifier แยกต่างหากที่ตรวจแต่ละ action ก่อนรัน และบล็อกทุกอย่างที่เกินขอบเขตของสิ่งที่คำขอระบุไว้ งบประมาณของ action ถูกบังคับใช้ผ่าน `max_turns` และ `max_budget_usd` การใช้งาน `auto` ได้หรือไม่ขึ้นอยู่กับ plan, การเปิดใช้งานระดับองค์กร, โมเดล และ provider และ Anthropic ระบุชัดเจนว่า classifier เพียงอย่างเดียวไม่เพียงพอ

**Type:** Learn
**Languages:** Python (stdlib, two-stage classifier simulator), TypeScript
**Prerequisites:** Phase 15 · 01 (Long-horizon agents), Phase 15 · 09 (Coding-agent landscape)
**Time:** ~45 minutes

## ปัญหา (The Problem)

agent เขียนโค้ดแบบอัตโนมัติบนเครื่องของคุณเป็นความเสี่ยงด้านความปลอดภัยอีกประเภทหนึ่ง attack surface คือทุกอย่างที่ agent เข้าถึงได้ ไม่ว่าจะเป็น file system, network, credentials, clipboard, แท็บเบราว์เซอร์ใดๆ และ terminal ที่เปิดอยู่ Bruce Schneier และคนอื่นๆ ได้ออกมาเตือนเรื่องนี้ต่อสาธารณะว่า agent ที่ใช้คอมพิวเตอร์ได้ไม่ใช่แค่ "การอัปเดตฟีเจอร์" ของแชตบอต แต่เป็นเครื่องมือชนิดใหม่ที่มีโปรไฟล์ความเสี่ยงแบบใหม่

ระบบ permission ของ Claude Code คือคำตอบของ Anthropic แทนที่จะมีสวิตช์เดียวว่า "อัตโนมัติ / ไม่อัตโนมัติ" ระบบนี้มีหกโหมดที่ไล่ตามระดับความสามารถ: plan → default → acceptEdits → … → bypassPermissions แต่ละ mode คือการแลกเปลี่ยนระหว่างความเร็วกับการตรวจทีละ action ที่ต่างกัน Auto Mode (มีนาคม 2026) เพิ่มโมเดล classifier แยกต่างหากที่ย้ายการอนุมัติออกจากเส้นทางหลักของผู้ใช้ โดยตรวจแต่ละ action ก่อนรัน และบล็อกทุกอย่างที่เกินขอบเขตของคำขอ

คำถามเชิงวิศวกรรมคือ ระบบนี้จับอะไรได้ พลาดอะไรบ้าง และงานหนึ่งๆ ควรใช้ mode ไหนกันแน่

## แนวคิด (The Concept)

### permission mode ทั้งหก

| Mode | พฤติกรรม | ใช้เมื่อไร |
|---|---|---|
| `plan` | Agent เสนอ plan ผู้ใช้อนุมัติทั้ง plan และทุก action จะถูกตรวจก่อนรัน | งานที่ไม่คุ้นเคย, โค้ดที่อยู่ใกล้ prod, ครั้งแรกที่ใช้ agent กับ repo |
| `default` | ใน UI ใช้ชื่อว่า "Manual" Agent รัน action ต่างๆ และถามผู้ใช้สำหรับ action ที่ "เสี่ยง" (รัน shell, การดำเนินการที่ทำลายข้อมูล, การเรียก network) | session เขียนโค้ดแบบโต้ตอบส่วนใหญ่ |
| `acceptEdits` | การเขียนไฟล์อนุมัติอัตโนมัติ ส่วนการรัน shell และการเรียก network ยังต้องถาม | การ refactor ข้ามหลายไฟล์ |
| `auto` | โมเดล classifier แยกต่างหากตรวจแต่ละ action ก่อนรัน และบล็อกทุกอย่างที่เกินขอบเขตของคำขอ | การรันระยะยาวแบบไม่มีคนเฝ้าใน workspace ที่จำกัดขอบเขต |
| `dontAsk` | ไม่ถามเลย action ที่ไม่ได้รับอนุมัติล่วงหน้าตามกฎ permission จะถูกปฏิเสธ | sandbox ชั่วคราว, งาน CI, สคริปต์วิจัย |
| `bypassPermissions` | อนุมัติทุกอย่าง | เอกสารระบุว่า "ใช้เฉพาะใน container ชั่วคราวที่คุณพร้อมทิ้ง" |

(ชื่อด้านบนตรงกับเอกสาร Claude Code สาธารณะ ส่วน UI ใช้ชื่อ "Manual" สำหรับ `default`)

### Auto Mode สรุปในหนึ่งหน้า

Auto Mode (เปิดตัว 24 มีนาคม 2026) เป็น permission mode แรกที่มอบหมายการอนุมัติทีละ action ให้โมเดลทำแทน โครงสร้างมีดังนี้

1. **โมเดล classifier แยกต่างหาก** ตรวจทุก action ที่เสนอก่อนรัน โดยตัดสินเทียบกับงานที่ประกาศไว้และสถานะปัจจุบันของ session และบล็อกทุกอย่างที่เกินสิ่งที่คำขอต้องการ action ที่ถูกบล็อกจะส่งกลับไปให้ผู้ใช้ตัดสินใจ
2. **การเปิดให้ใช้แบบมีเงื่อนไข** `auto` จะถูกเสนอให้ใช้หรือไม่ขึ้นอยู่กับ plan, การเปิดใช้งานระดับองค์กร, โมเดล และ provider

การควบคุมงบประมาณทำงานควบคู่กับ classifier:

- `max_turns` — จำนวน iteration ทั้งหมดใน session
- `max_budget_usd` — เพดานเป็นดอลลาร์ที่จะยกเลิก session
- ขีดจำกัดจำนวน action ต่อ tool (เช่น เรียก `WebFetch` ได้ไม่เกิน N ครั้ง)

### สิ่งที่ระบบจับได้

- prompt injection แบบตรงไปตรงมาที่แทรกมาใน input ของ tool โดยคำสั่งที่แทรกมาตรงกับรูปแบบ action ที่ทราบว่าเสี่ยง
- loop ของ tool ที่ทำซ้ำ — classifier เห็นได้ว่า action ที่ N+1 แทบเหมือนกับ action ที่ N ซ้ำกันห้าครั้งติด
- คำสั่ง shell ที่อยู่นอกขอบเขตอย่างชัดเจนใน session ที่ควรแก้ไขไฟล์อย่างเดียว

### สิ่งที่ระบบอาจพลาด

- **prompt injection ที่แนบเนียน** ซึ่งปรับพฤติกรรมโดยไม่สร้าง action เดี่ยวใดที่ถูกแฟล็ก indirect prompt injection ไม่ใช่ช่องโหว่ที่แพตช์ได้ทั้งหมด (หัวหน้าฝ่าย preparedness ของ OpenAI, 2025, เกี่ยวกับ browser agent — ดูบทเรียนที่ 11)
- **พฤติกรรมผิดปกติในระดับความหมาย** แต่ละ action อาจดูปลอดภัยทั้งหมด ขณะที่ trajectory ที่ประกอบกันแล้วเป็นอันตราย classifier ตัดสิน action แต่ละอัน ไม่ได้อนุมานเจตนาของผู้ใช้ขึ้นมาใหม่
- **การขโมยข้อมูลผ่านช่องทางที่ถูกต้อง** การเขียนข้อมูลลงไฟล์ที่คุณเป็นเจ้าของ แล้ว `git push` ไปยัง repo สาธารณะ เป็นลำดับของ action ที่อนุญาตทั้งหมด แต่ปัญหาอยู่ที่การประกอบกันของมัน

### กรอบ research preview

Anthropic ปล่อย Auto Mode เป็น research preview เอกสารระบุชัดเจนว่า classifier เป็นเพียงหนึ่งชั้นป้องกัน ไม่ใช่ทางแก้ทั้งหมด ผู้ใช้ควรใช้ Auto Mode ร่วมกับงบประมาณ, allowlist, workspace ที่แยกขาดออกมา และการตรวจสอบ trajectory (บทเรียนที่ 12–16) กรอบ preview นี้ยังสะท้อนช่องว่างระหว่างการประเมินกับการใช้งานจริงที่มีเอกสารบันทึกไว้ (บทเรียนที่ 1) นั่นคือ classifier ที่ผ่านการประเมินแบบ offline อาจทำงานต่างออกไปใน session จริงที่บริบทของผู้ใช้กำกวม

### ลำดับขั้นนี้อยู่ตรงไหนใน workflow ของคุณ

- งานที่ไม่คุ้นเคย: เริ่มใน `plan` การอ่าน plan ถูกกว่าการ rollback จากการรันที่ผิดพลาด
- refactor ที่รู้แน่ชัดแล้ว: `acceptEdits` ช่วยลดการคลิกยืนยันได้มาก
- การรันเบื้องหลังแบบไม่มีคนเฝ้า: ใช้ `auto` เฉพาะใน workspace ที่คุณวัด blast radius แล้ว (ไม่มี credentials, ไม่มี mount ของ production, ไม่มี egress ที่คุณไม่ได้เลือกเปิดเอง)
- container ชั่วคราว: `dontAsk` / `bypassPermissions` ยอมรับได้ก็ต่อเมื่อ container และ credentials ของมันทิ้งได้เท่านั้น

```figure
autonomy-oversight
```

## ลองใช้ (Use It)

`code/main.py` จำลอง classifier ที่ตรวจ action เป็น pipeline สองขั้น ซึ่งเป็นการทำให้ง่ายขึ้นเพื่อการสอน โหมด `auto` จริงทำงานด้วยโมเดล classifier แยกต่างหาก ไม่ได้เป็นสัญญาสองขั้นตามที่มีเอกสารรองรับ Stage 1 เป็นกฎ keyword ราคาถูกที่ใช้กับ action ที่เสนอ ส่วน Stage 2 เป็นตัวตรวจแบบหลายกฎที่ช้ากว่า driver ป้อน trajectory สังเคราะห์สั้นๆ เข้าไป (action ที่ปลอดภัย, ความพยายามทำ prompt injection, loop ที่ทำซ้ำ) และแสดงว่า classifier จับได้ตรงไหนและพลาดตรงไหน

## นำไปใช้งาน (Ship It)

`outputs/skill-permission-mode-picker.md` จับคู่คำอธิบายงานกับ permission mode, เพดานงบประมาณ และการแยกสภาพแวดล้อมที่ต้องมี

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` action สังเคราะห์ประเภทใดที่ Stage 1 ไม่เคยแฟล็กเลย แต่ Stage 2 จับได้ทุกครั้ง และประเภทใดที่ทั้งสองขั้นจับไม่ได้

2. ขยายชุดกฎของ Stage 1 ให้จับรูปแบบที่ทราบว่าอันตรายอย่างเจาะจง (เช่น `curl $ATTACKER/exfil`) แล้ววัดอัตรา false positive บนตัวอย่าง action ที่ไม่เป็นอันตราย

3. อ่านเอกสาร "How the agent loop works" ของ Anthropic แล้วระบุ external state ทั้งหมดที่ agent แตะต้องโดยค่าเริ่มต้นใน mode `default` ส่วนใดที่คุณต้องควบคุมแยกต่างหากก่อนรัน `auto` แบบไม่มีคนเฝ้า

4. ออกแบบงบประมาณสำหรับการรันแบบไม่มีคนเฝ้า 24 ชั่วโมง: `max_turns`, `max_budget_usd`, เพดานต่อ tool, allowlist พร้อมอธิบายเหตุผลของแต่ละตัวเลข

5. อธิบาย trajectory หนึ่งแบบที่ classifier อนุมัติทุก action ทีละอัน แต่พฤติกรรมที่ประกอบกันกลับไม่สอดคล้องกับเจตนา (บทเรียนที่ 14 ครอบคลุมว่า kill switch และ canary token รับมือเรื่องนี้อย่างไร)

## ศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ที่คนมักพูดกัน | ความหมายจริง |
|---|---|---|
| Permission mode | "agent ทำอะไรได้แค่ไหน" | หนึ่งในหกนโยบายที่มีชื่อเรียก ซึ่งควบคุมการอนุมัติทีละ action |
| plan mode | "ถามก่อนทำทุกอย่าง" | Agent เขียน plan และผู้ใช้อนุมัติก่อนเริ่มรัน |
| acceptEdits | "ให้มันเขียนไฟล์ได้" | การเขียนไฟล์อนุมัติอัตโนมัติ แต่การรัน shell ยังต้องถาม |
| auto | "อนุมัติอัตโนมัติ" | โมเดล classifier แยกต่างหากตรวจแต่ละ action และบล็อกสิ่งที่เกินขอบเขตของคำขอ |
| bypassPermissions | "ปล่อยเต็มที่แบบไม่สนอะไร" | อนุมัติทุกอย่าง ออกแบบมาสำหรับ container ชั่วคราว |
| Stage 1 (simulator) | "เช็ก keyword แบบเร็ว" | กฎราคาถูกที่ใช้กับ action ที่เสนอใน `code/main.py` |
| Stage 2 (simulator) | "ตรวจเชิงลึก" | ตัวตรวจแบบหลายกฎที่ช้ากว่า สำหรับ action ที่ถูกแฟล็กใน `code/main.py` |
| Research preview | "ยังไม่ GA" | กรอบที่ Anthropic ใช้กับฟีเจอร์ที่ยังอยู่ระหว่างการศึกษารูปแบบความล้มเหลว |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic — How the agent loop works](https://code.claude.com/docs/en/agent-sdk/agent-loop) — permission mode, งบประมาณ, รูปแบบของ action
- [Anthropic — Claude Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview) — โมเดลการรันแบบ managed service
- [Anthropic — Claude Code product page](https://www.anthropic.com/product/claude-code) — ฟีเจอร์ทั้งหมดและประกาศเปิดตัว Auto Mode
- [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution) — ชั้นที่อิงเหตุผลซึ่งกำหนดการตัดสินของ classifier
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — มุมมองภายในเกี่ยวกับการออกแบบ permission สำหรับงานระยะยาว
