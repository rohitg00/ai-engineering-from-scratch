# Minimal Agent Workbench (The Minimal Agent Workbench)

> workbench ที่เล็กที่สุดแต่ใช้งานได้จริงประกอบด้วยสามไฟล์ ได้แก่ root instructions router, state file และ task board ส่วนอื่นทั้งหมดต่อยอดอยู่บนสามไฟล์นี้ ถ้า repo ไม่สามารถรองรับสามไฟล์นี้ได้ ไม่มีโมเดลไหนช่วยได้

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 31 (Why Capable Models Still Fail)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายสามไฟล์ที่ประกอบกันเป็น workbench ขั้นต่ำที่ใช้งานได้
- อธิบายว่าทำไม root router ที่สั้นจึงดีกว่า `AGENTS.md` แบบเดี่ยวที่ยาว
- สร้าง state file ที่ agent อ่านได้ทุก turn และเขียนเมื่อจบ turn
- สร้าง task board ที่ใช้งานข้ามหลาย session ได้โดยไม่ต้องพึ่งประวัติแชท

## ปัญหา (The Problem)

ทีมส่วนใหญ่เริ่มทำ workbench ด้วยการเขียน `AGENTS.md` ยาว 3000 บรรทัดแล้วถือว่าเสร็จ โมเดลโหลดไฟล์นั้นเข้าไป ข้ามส่วนที่สรุปไม่ได้ และยังพลาดในจุดเดิมที่เคยพลาดมาตลอด

คุณต้องทำตรงกันข้าม คือมีไฟล์ root ขนาดเล็กที่พา agent ไปยังไฟล์ที่ลึกกว่าเฉพาะเมื่อเกี่ยวข้อง มี state ที่คงทนซึ่ง agent อ่านก่อนลงมือและเขียนหลังทำเสร็จ และมี task board ที่บอกว่าอะไรกำลังดำเนินอยู่ อะไรติดขัด และอะไรคือสิ่งถัดไป

สามไฟล์ ไฟล์ละหน้าที่ แต่ละไฟล์อ่านด้วยเครื่องได้ดีพอที่จะพัฒนาต่อเป็นระบบจริงได้ในภายหลัง

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Agent[Agent Loop] --> Router[AGENTS.md]
  Router --> State[agent_state.json]
  Router --> Board[task_board.json]
  State --> Agent
  Board --> Agent
```

### AGENTS.md เป็น router ไม่ใช่คู่มือ

`AGENTS.md` ที่ดีต้องสั้น โดยชี้ให้ agent ไปยัง:

- state file (ตอนนี้อยู่ตรงไหน)
- task board (เหลืออะไรบ้าง)
- กฎที่ลึกกว่า (ภายใต้ `docs/agent-rules.md`)
- คำสั่ง verification (รู้ได้อย่างไรว่าใช้งานได้)

เนื้อหาที่ยาวกว่านี้ให้ไปอยู่ในเอกสารที่ลึกกว่า และโหลดเฉพาะเมื่อจำเป็น คู่มือยาว ๆ มักถูกเมิน router สั้น ๆ มักถูกทำตาม

### agent_state.json คือ system of record

state เก็บ: task id ที่กำลังทำ ไฟล์ที่แตะต้อง assumption ที่ตั้งไว้ blocker และ action ถัดไป agent อ่านมันทุก turn และ session ถัดไปอ่านมันแทนการย้อนดูแชท

state อยู่ในไฟล์เพราะประวัติแชทไม่น่าเชื่อถือ session หายได้ บทสนทนาถูกตัดทอนได้ แต่ไฟล์ไม่หาย

### task_board.json คือ queue

task board เก็บทุก task พร้อมสถานะ `todo | in_progress | done | blocked` เป็น queue ที่ agent ดึงงานมาทำเมื่อ state ว่าง และเป็น queue ที่คุณอ่านเมื่ออยากรู้ว่า agent เดินถูกทางหรือไม่

task บน board มี id, goal, owner (`builder`, `reviewer` หรือ `human`) และ acceptance criteria โดยตั้งใจให้ board เล็ก เมื่อมันยาวเกินหนึ่งหน้าจอ แปลว่าคุณมีปัญหาเรื่องการวางแผน ไม่ใช่ปัญหาของ board

### สามไฟล์คือพื้นฐาน ไม่ใช่เพดาน

บทเรียนถัดไปจะเพิ่ม scope contract, feedback runner, verification gate, reviewer checklist และ handoff packet ทั้งหมดนี้ตั้งอยู่บนสามไฟล์ที่เรากำลังสร้างตรงนี้

```figure
wb-three-files
```

## เขียนเอง (Build It)

`code/main.py` เขียน workbench ขั้นต่ำลงใน repo ว่าง และสาธิต agent turn เดียวที่:

1. อ่าน `agent_state.json`
2. ดึง task ถัดไปจาก `task_board.json` ถ้า state ว่าง
3. แก้ไฟล์เดียวที่อยู่ใน scope
4. เขียน state ที่อัปเดตแล้วกลับไป

รันได้ดังนี้:

```
python3 code/main.py
npx tsx code/main.ts
```

สคริปต์จะสร้าง `workdir/` ไว้ข้างตัวเอง วางสามไฟล์ลงไป รันหนึ่ง turn และพิมพ์ diff ออกมา ลองรันซ้ำเพื่อดูว่า turn ที่สองต่องานจาก turn แรกอย่างไร

## ใช้งานจริง (Use It)

ในผลิตภัณฑ์ agent ระดับ production สามไฟล์เดียวกันนี้ปรากฏภายใต้ชื่อที่ต่างกัน:

- **Claude Code:** `AGENTS.md` หรือ `CLAUDE.md` เป็น router, store แบบ `.claude/state.json` เป็น state, hook เป็น board
- **Codex / Cursor:** workspace rules เป็น router, session memory เป็น state, task ที่เข้าคิวใน chat sidebar เป็น board
- **Custom Python agent:** ไฟล์เดียวกับที่คุณเพิ่งเขียน

ชื่อเปลี่ยน แต่รูปแบบไม่เปลี่ยน

## รูปแบบ production ที่พบในโลกจริง (Production patterns in the wild)

workbench ขั้นต่ำจะรอดเมื่อใช้กับ monorepo จริงได้ เมื่อมีสามรูปแบบมาต่อยอด ทั้งสามเป็นอิสระต่อกัน เลือกเฉพาะที่ repo ของคุณต้องการจริง ๆ

**`AGENTS.md` แบบซ้อนกันที่ให้ไฟล์ที่ใกล้ที่สุดมีอำนาจเหนือกว่า** OpenAI มีไฟล์ `AGENTS.md` 88 ไฟล์ใน repo หลัก หนึ่งไฟล์ต่อหนึ่ง subcomponent Codex, Cursor, Claude Code และ Copilot ต่างไล่จากไฟล์ที่กำลังทำงานขึ้นไปหา root ของ repo และต่อ `AGENTS.md` ทุกไฟล์ที่พบระหว่างทางเข้าด้วยกัน ไฟล์ใน sub-directory ขยายความจากไฟล์ root Codex เพิ่ม `AGENTS.override.md` เพื่อแทนที่แทนการขยาย กลไก override นี้เป็นของ Codex เท่านั้น จึงควรหลีกเลี่ยงเมื่อทำงานข้ามเครื่องมือ ตัวเลขจากการวัดของ Augment Code คือจุดที่สำคัญ: ไฟล์ `AGENTS.md` ที่ดีที่สุดให้คุณภาพที่เพิ่มขึ้นเทียบเท่าการอัปเกรดจาก Haiku เป็น Opus ส่วนไฟล์ที่แย่ที่สุดทำให้ output แย่กว่าไม่มีไฟล์เลย

**anti-pattern ที่ต้องปฏิเสธ แม้จะดูเหมือนครอบคลุม** คำสั่งที่ขัดแย้งกันทำให้ agent ถอยจากโหมด interactive ไปเป็นโหมด greedy โดยไม่มีสัญญาณเตือน (ICLR 2026 AMBIG-SWE: resolve rate ลดจาก 48.8% เหลือ 28%) ให้ใส่ลำดับความสำคัญเป็นตัวเลข แทนที่จะเรียงซ้อนกันแบบแบน กฎด้าน style ที่ตรวจสอบไม่ได้ ("ทำตาม Google Python Style Guide") โดยไม่มีคำสั่งบังคับใช้ ทำให้ agent แต่งเรื่องว่าตนทำตามกฎแล้ว จึงควรจับคู่ทุกกฎ style กับคำสั่ง lint ที่แน่นอน การขึ้นต้นด้วย style แทนที่จะเป็นคำสั่งทำให้เส้นทาง verification ถูกฝังไว้ ให้วางคำสั่งก่อน style ไว้ท้ายสุด การเขียนให้มนุษย์อ่านแทนที่จะเขียนให้ agent เปลืองงบ context ความกระชับคือข้อดี

**symlink ข้ามเครื่องมือ** ไฟล์ root เดียวพร้อม symlink (`ln -s AGENTS.md CLAUDE.md`, `ln -s AGENTS.md .github/copilot-instructions.md`, `ln -s AGENTS.md .cursorrules`) ทำให้ coding agent ทุกตัวใช้แหล่งข้อมูลหลักเดียวกัน `nx ai-setup` ของ Nx ทำขั้นตอนนี้ให้อัตโนมัติข้าม Claude Code, Cursor, Copilot, Gemini, Codex และ OpenCode จาก config เดียว

## นำไปใช้งาน (Ship It)

`outputs/skill-minimal-workbench.md` สร้าง workbench สามไฟล์สำหรับ repo ใหม่ใด ๆ ได้แก่ router `AGENTS.md` ที่ปรับให้เข้ากับโปรเจกต์, `agent_state.json` ที่มี key ถูกต้อง และ `task_board.json` ที่ใส่ backlog ปัจจุบันไว้ให้แล้ว

## แบบฝึกหัด (Exercises)

1. เพิ่ม timestamp `last_run` ลงใน `agent_state.json` และให้ปฏิเสธการรันถ้าไฟล์เก่ากว่า 24 ชั่วโมง เว้นแต่ operator ยืนยัน
2. เพิ่มฟิลด์ `priority` ใน task board และแก้ตัวดึงงานให้เลือก `todo` ที่มี priority สูงสุดเสมอ
3. ย้าย `task_board.json` ไปเป็น JSON Lines เพื่อให้แต่ละ task เป็นหนึ่งบรรทัด และ diff ใน version control สะอาด
4. เขียน `lint_workbench.py` ที่ fail ถ้า `AGENTS.md` ยาวเกิน 80 บรรทัดหรืออ้างถึงไฟล์ที่ไม่มีอยู่จริง
5. ตัดสินใจว่าถ้าเสียไฟล์ใดไปหนึ่งในสามไฟล์จะเจ็บที่สุด แล้วอธิบายเหตุผลของคุณ

## ศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Router | `AGENTS.md` | ไฟล์ root สั้น ๆ ที่ชี้ agent ไปยังเอกสารและไฟล์ที่ลึกกว่า |
| State file | "โน้ต" | บันทึกที่เครื่องอ่านได้ว่า agent อยู่ตรงไหน เขียนทุก turn |
| Task board | "backlog" | queue งานแบบ JSON ที่มี status, owner และ acceptance |
| System of record | "แหล่งความจริง" | ไฟล์ที่ workbench ถือเป็นข้อมูลที่เชื่อถือได้เมื่อไม่มีแชทแล้ว |

## อ่านเพิ่มเติม (Further Reading)

- [agents.md — the open spec](https://agents.md/) — ถูกนำไปใช้โดย Cursor, Codex, Claude Code, Copilot, Gemini, OpenCode
- [Augment Code, A good AGENTS.md is a model upgrade. A bad one is worse than no docs at all](https://www.augmentcode.com/blog/how-to-write-good-agents-dot-md-files) — คุณภาพที่เพิ่มขึ้นซึ่งวัดได้จริง
- [Blake Crosley, AGENTS.md Patterns: What Actually Changes Agent Behavior](https://blakecrosley.com/blog/agents-md-patterns) — อะไรได้ผลและอะไรไม่ได้ผลจากการทดลองจริง
- [Datadog Frontend, Steering AI Agents in Monorepos with AGENTS.md](https://dev.to/datadog-frontend-dev/steering-ai-agents-in-monorepos-with-agentsmd-13g0) — ลำดับความสำคัญแบบซ้อนกันในทางปฏิบัติ
- [Nx Blog, Teach Your AI Agent How to Work in a Monorepo](https://nx.dev/blog/nx-ai-agent-skills) — การสร้างจากแหล่งเดียวสำหรับหกเครื่องมือ
- [The Prompt Shelf, AGENTS.md Best Practices: Structure, Scope, and Real Examples](https://thepromptshelf.dev/blog/agents-md-best-practices/) — ลำดับหัวข้อที่ผ่านการ review ได้
- [Anthropic, Claude Code subagents](https://code.claude.com/docs/en/sub-agents)
- Phase 14 · 31 — failure mode ที่ workbench ขั้นต่ำนี้รองรับได้
- Phase 14 · 34 — schema ของ durable state ที่บทเรียนนี้แสดงให้ดูล่วงหน้า
