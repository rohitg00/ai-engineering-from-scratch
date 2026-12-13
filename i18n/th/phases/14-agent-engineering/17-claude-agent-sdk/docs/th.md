# ฮาร์เนสในรูปแบบไลบรารี — Subagent และ Session Store (The Harness as a Library — Subagents and Session Store)

> ฮาร์เนสที่คุณ import ได้: built-in tool, subagent สำหรับแยก context, hook, การส่งต่อ W3C trace และการคงอยู่ของ session Claude Agent SDK คือตัวอย่างอ้างอิง เป็นรูปแบบไลบรารีของฮาร์เนสของ Claude Code ส่วน Claude Managed Agents เป็นทางเลือกแบบโฮสต์สำหรับงาน async ที่ใช้เวลานาน

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 10 (Skill Libraries)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายความแตกต่างระหว่าง Anthropic Client SDK (raw API) กับ Claude Agent SDK (โครงสร้างของฮาร์เนส)
- อธิบาย subagent ในแง่การทำงานขนานและการแยก context และบอกว่าควรใช้เมื่อใด
- ระบุ surface ของ session store ใน Python SDK (`append`, `load`, `list_sessions`, `delete`, `list_subkeys`) และบทบาทของ `--session-mirror`
- เขียนฮาร์เนสแบบ stdlib ที่มี built-in tool, การสร้าง subagent พร้อม context ที่แยกออกมา, lifecycle hook และ session store

## ปัญหา (The Problem)

raw LLM API ให้คุณได้เพียงหนึ่งรอบของการสื่อสาร เอเจนต์ที่ใช้งานจริงต้องมีการรัน tool, MCP server, lifecycle hook, การสร้าง subagent, การคงอยู่ของ session และการส่งต่อ trace Claude Agent SDK มอบโครงสร้างนี้มาในรูปไลบรารี เป็นฮาร์เนสชุดเดียวกับที่ Claude Code ใช้ แต่เปิดให้เขียนเอเจนต์แบบกำหนดเองได้

## แนวคิด (The Concept)

### Client SDK กับ Agent SDK

- **Client SDK (`anthropic`).** Messages API แบบ raw คุณต้องดูแลลูป tool และ state เอง
- **Agent SDK (`claude-agent-sdk`).** มีการรัน built-in tool, การเชื่อมต่อ MCP, hook, การสร้าง subagent และ session store คือลูปของ Claude Code ในรูปไลบรารี

### Built-in tool

SDK มาพร้อม tool มากกว่า 10 ตัว ได้แก่ การอ่าน/เขียนไฟล์, shell, grep, glob, web fetch และอื่นๆ tool ที่กำหนดเองลงทะเบียนผ่าน interface tool-schema มาตรฐาน

### Subagent

Anthropic ระบุวัตถุประสงค์ไว้สองอย่าง:

1. **การทำงานขนาน.** รันงานที่ไม่ขึ้นต่อกันพร้อมกัน เช่น "หาไฟล์ทดสอบของแต่ละโมดูลทั้ง 20 ตัวนี้" คือ subagent task ขนานจำนวน 20 งาน
2. **การแยก context.** subagent ใช้ context window ของตัวเอง มีเพียงผลลัพธ์เท่านั้นที่ส่งกลับมายัง orchestrator งบ context ของ orchestrator จึงถูกรักษาไว้

ส่วนที่เพิ่มใน Python SDK ล่าสุด: `list_subagents()`, `get_subagent_messages()` สำหรับอ่าน transcript ของ subagent

### Session store

มี protocol เทียบเท่ากับ TypeScript:

- `append(session_id, message)` — เพิ่ม turn
- `load(session_id)` — คืนค่าบทสนทนา
- `list_sessions()` — liệt kê session ทั้งหมด
- `delete(session_id)` — ลบพร้อม cascade ไปยัง subagent session
- `list_subkeys(session_id)` — แสดงรายการ key ของ subagent

`--session-mirror` (CLI flag) คัดลอก transcript ไปยังไฟล์ภายนอกขณะที่ stream ใช้สำหรับการดีบัก

### Hook

lifecycle hook ที่คุณลงทะเบียนได้:

- `PreToolUse`, `PostToolUse` — กั้นหรือบันทึก log การเรียก tool
- `SessionStart`, `SessionEnd` — ตั้งค่าและรื้อถอน
- `UserPromptSubmit` — ทำงานกับ input ของผู้ใช้ก่อนที่โมเดลจะเห็น
- `PreCompact` — ทำงานก่อนการ compact context
- `Stop` — ทำความสะอาดเมื่อเอเจนต์จบการทำงาน
- `Notification` — การแจ้งเตือนผ่านช่องทางเสริม

Hook คือวิธีที่ pro-workflow (อ้างอิงจาก Phase 14 ของหลักสูตร) และระบบที่คล้ายกันใช้เพิ่มพฤติกรรมข้ามส่วนของระบบ

### W3C trace context

OTel span ที่ทำงานอยู่ฝั่ง caller จะถูกส่งต่อเข้าไปยัง CLI subprocess ผ่าน header ของ W3C trace context ทำให้ trace ที่ครอบคลุมหลาย process แสดงเป็น trace เดียวใน backend ของคุณ

### Claude Managed Agents

ทางเลือกแบบโฮสต์ (beta header `managed-agents-2026-04-01`) รองรับงาน async ที่ใช้เวลานาน มี prompt caching และ compaction มาให้ในตัว แลกการควบคุมกับโครงสร้างพื้นฐานที่ถูกจัดการให้

### จุดที่รูปแบบนี้มักผิดพลาด

- **การสร้าง subagent มากเกินไป.** สร้าง subagent 100 ตัวสำหรับงานเล็กๆ 100 งาน ค่า overhead จะกลายเป็นส่วนใหญ่ ให้รวมงานเป็นชุดแทน
- **Hook ที่เพิ่มขึ้นเรื่อยๆ.** ทุกทีมเพิ่ม hook เข้ามา เวลาเริ่มต้นระบบจึงพุ่งสูง ให้ทบทวน hook ทุกไตรมาส
- **Session บวมขึ้น.** session สะสมเรื่อยๆ ขนาดจึงโตขึ้น ให้ใช้ `list_sessions` ร่วมกับนโยบายหมดอายุ

```figure
ae-subagent-isolation
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนโครงสร้างของ SDK ด้วย stdlib:

- `Tool`, `ToolRegistry` พร้อม built-in `read_file`, `write_file`, `list_dir`
- `Subagent` — context ส่วนตัว รันแบบแยกอิสระ และส่งผลลัพธ์กลับ
- `SessionStore` — append, load, list, delete, list_subkeys
- `Hooks` — `pre_tool_use`, `post_tool_use`, `session_start`, `session_end`
- เดโม: เอเจนต์หลักสร้าง subagent 3 ตัวแบบขนาน (แยก context ทั้งหมด) รวบรวมผลลัพธ์ แล้วคงอยู่ session

รันโค้ด:

```
python3 code/main.py
npx tsx code/main.ts
```

trace จะแสดงการแยก context ของ subagent (ขนาด context ของ orchestrator ยังคงอยู่ในขอบเขต), การรัน hook และการคงอยู่ของ session

## นำไปใช้งาน (Use It)

- **Claude Agent SDK** สำหรับผลิตภัณฑ์ที่เน้น Claude และต้องการโครงสร้างฮาร์เนสของ Claude Code
- **Claude Managed Agents** สำหรับงาน async ที่ใช้เวลานานแบบโฮสต์
- **OpenAI Agents SDK** (บทเรียนที่ 16) สำหรับผลิตภัณฑ์ที่เน้น OpenAI
- **LangGraph + custom tool** หากต้องการ state machine ในรูปแบบกราฟแทน

## ส่งมอบ (Ship It)

`outputs/skill-claude-agent-scaffold.md` สร้างโครงแอป Claude Agent SDK ที่มี subagent, hook, session store, การเชื่อม MCP server และการส่งต่อ W3C trace

## แบบฝึกหัด (Exercises)

1. เพิ่มตัวสร้าง subagent ที่รวม 20 งานเป็นชุดละ 5 subagent ที่ทำงานขนาน วัดขนาด context ของ orchestrator เทียบกับแบบหนึ่ง subagent ต่อหนึ่งงาน
2. เขียน hook `PreToolUse` ที่จำกัดอัตราการเรียก `write_file` (5 ครั้งต่อนาทีต่อ session) ติดตามพฤติกรรมที่เกิดขึ้น
3. เชื่อม `list_subkeys` เพื่อแสดงผลต้นไม้ของ subagent การซ้อนกันลึกๆ จะหน้าตาเป็นอย่างไร
4. ย้ายโค้ดทดลองไปใช้แพ็กเกจ Python `claude-agent-sdk` จริง การลงทะเบียน tool เปลี่ยนไปอย่างไรบ้าง
5. อ่านเอกสารของ Claude Managed Agents คุณจะเปลี่ยนจาก self-hosted ไปเป็น managed เมื่อใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Agent SDK | "Claude Code ในรูปไลบรารี" | โครงสร้างฮาร์เนส: tool, MCP, hook, subagent, session store |
| Subagent | "เอเจนต์ลูก" | context แยกต่างหาก มี budget ของตัวเอง ผลลัพธ์ถูกส่งขึ้นไปยังตัวหลัก |
| Session store | "ฐานข้อมูลบทสนทนา" | คงอยู่ โหลด แสดงรายการ และลบ turn พร้อม cascade ไปยัง subagent |
| Hook | "lifecycle callback" | ก่อน/หลัง tool, session, prompt submit, compact, stop |
| W3C trace context | "trace ข้ามโปรเซส" | span ของ parent ถูกส่งต่อเข้าไปยัง CLI subprocess |
| Managed Agents | "ฮาร์เนสแบบโฮสต์" | งาน async ที่ใช้เวลานานซึ่ง Anthropic เป็นผู้โฮสต์ |
| `--session-mirror` | "ตัวคัดลอก transcript" | เขียน turn ของ session ลงไฟล์ภายนอกขณะที่ stream |
| MCP server | "พื้นผิวของ tool" | แหล่ง tool/resource ภายนอกที่เชื่อมกับเอเจนต์ |

## อ่านเพิ่มเติม (Further Reading)

- [ภาพรวม Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — รูปแบบไลบรารีของ Claude Code
- [Anthropic, Building agents with the Claude Agent SDK](https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk) — รูปแบบการใช้งานจริง
- [ภาพรวม Claude Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview) — ทางเลือกแบบโฮสต์
- [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — ตัวเทียบเคียง
