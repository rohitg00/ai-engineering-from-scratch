# Scope Contract และขอบเขตของงาน (Scope Contracts and Task Boundaries)

> โมเดลไม่รู้ว่างานจบตรงไหน scope contract คือไฟล์ต่อหนึ่งงานที่ระบุว่างานเริ่มตรงไหน จบตรงไหน และจะ rollback อย่างไรหากงานล้นออกนอกขอบเขต contract ทำให้ "อยู่ในขอบเขต" เปลี่ยนจากความหวังให้เป็นการตรวจสอบได้

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 32 (Minimal Workbench), Phase 14 · 33 (Rules as Constraints)
**Time:** ~50 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน scope contract ที่ agent อ่านตอนเริ่มงาน และ verifier อ่านตอนจบงาน
- ระบุไฟล์ที่อนุญาต ไฟล์ที่ห้าม เกณฑ์การยอมรับ แผน rollback และขอบเขตการอนุมัติ
- เขียน scope checker ที่เทียบ diff กับ contract และแจ้งการละเมิด
- ทำให้ scope creep มองเห็นได้ ตรวจสอบอัตโนมัติ และ review ได้

## ปัญหา (The Problem)

Agent มักขยายขอบเขตงานออกไปเรื่อย ๆ โจทย์คือ "แก้บั๊ก login" แต่ diff แตะ login route, email helper, database driver, README และ release script แต่ละจุดมีเหตุผลที่ฟังขึ้นในขณะนั้น แต่รวมกันแล้วเป็นการเปลี่ยนแปลงอีกแบบหนึ่ง ซึ่งไม่ใช่สิ่งที่ถูก review ไว้

Scope creep เป็น failure mode ที่ถูกเฝ้าระวังน้อยที่สุดในงานของ agent เพราะ agent เล่าแต่ละขั้นตอนด้วยความสุจริต วิธีแก้ไม่ใช่ prompt ที่เข้มขึ้น แต่คือ contract ที่เก็บอยู่บนดิสก์ซึ่งระบุสิ่งที่ตกลงไว้ พร้อมการตรวจที่เทียบผลลัพธ์กับสิ่งที่สัญญาไว้

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Task[Task] --> Contract[scope_contract.json]
  Contract --> Agent[Agent Loop]
  Agent --> Diff[final diff]
  Diff --> Checker[scope_checker.py]
  Contract --> Checker
  Checker --> Verdict{in scope?}
  Verdict -- yes --> Verify[Verification Gate]
  Verdict -- no --> Block[block + open question]
```

### ควรมีอะไรอยู่ใน scope contract

| ฟิลด์ | วัตถุประสงค์ |
|-------|---------|
| `task_id` | ลิงก์ไปยังงานบนบอร์ด |
| `goal` | ประโยคเดียวที่ผู้ review ตรวจสอบได้ |
| `allowed_files` | glob ที่ agent เขียนได้ |
| `forbidden_files` | glob ที่ agent ต้องไม่แตะ แม้จะเผลอก็ตาม |
| `acceptance_criteria` | คำสั่งทดสอบหรือบรรทัด assertion ที่พิสูจน์ว่างานเสร็จ |
| `rollback_plan` | ย่อหน้าเดียวที่ผู้ปฏิบัติงานทำตามได้เมื่อต้องหยุดงาน |
| `approvals_required` | การกระทำนอกขอบเขตที่ต้องได้รับการอนุมัติจากมนุษย์อย่างชัดเจน |

contract ที่ไม่มี `forbidden_files` ถือว่าไม่สมบูรณ์ พื้นที่เชิงลบคือครึ่งหนึ่งของ contract

### ใช้ glob ไม่ใช่ path ตรงตัว

Repo จริงมีการย้ายไฟล์อยู่เสมอ ดังนั้นให้ยึด contract กับ glob (`app/**/*.py`, `tests/test_signup*.py`) เพื่อให้การ refactor ระหว่าง session ไม่ทำให้ contract ใช้การไม่ได้

### Rollback เป็นส่วนหนึ่งของขอบเขต

การระบุวิธี rollback บังคับให้ผู้เขียน contract คิดว่าอะไรอาจผิดพลาดได้ contract ที่ rollback ไม่ได้ เป็น contract ที่ไม่ควรได้รับการอนุมัติ

### การตรวจขอบเขตคือการตรวจ diff

Agent เขียน diff ส่วน checker อ่าน diff, glob ที่อนุญาต, glob ที่ห้าม และรายการคำสั่งทดสอบที่รันไปแล้ว การละเมิดแต่ละครั้งเป็น finding ที่มี tag ซึ่ง verification gate ปฏิเสธได้

### ขอบเขตสองระดับ: feature list และ task contract

Scope contract จำกัดงานหนึ่งงาน ไม่ได้จำกัดทั้งโปรเจกต์ Agent อาจอยู่ในขอบเขตของ contract สำหรับการแก้ login ได้อย่างสมบูรณ์ แต่ในเทิร์นถัดไปกลับตัดสินใจว่าโปรเจกต์ต้องมีหน้า settings, ปุ่ม dark mode และการเขียน router ใหม่ contract ไม่เคยถามว่างานใดอยู่ในขอบเขตของโปรเจกต์ มันถามเพียงว่าไฟล์ใดอยู่ในขอบเขตของงาน

ขอบเขตระดับที่สองนี้ต้องใช้ primitive ของตัวเอง คือ `feature_list.json` ที่ agent อ่านตอนเริ่ม session มันคือ backlog ของโปรเจกต์ในรูปแบบไฟล์ที่เครื่องอ่านได้และเรียงลำดับแล้ว agent เลือก feature เพียงหนึ่งรายการที่ `status` คือ `todo` เขียน `id` ของมันลงใน scope contract ที่ใช้งานอยู่ และถูกห้ามเริ่ม feature ที่สองในเซสชันเดียวกัน "หนึ่ง feature ต่อครั้ง" หยุดเป็นเพียงบรรทัดในพรอมต์ที่ agent หาเหตุผลข้ามไปได้ และกลายเป็นค่าที่ agent อ่านจากดิสก์ และเป็นการตรวจที่ gate บังคับใช้

```json
{
  "project": "knowledge-base",
  "active": "import-pdf",
  "features": [
    { "id": "import-pdf",   "status": "in_progress", "goal": "import a PDF into the library",        "done_when": "pytest tests/test_import.py && a sample PDF appears in the library view" },
    { "id": "full-text-search", "status": "todo",     "goal": "search document text and rank hits",   "done_when": "query returns ranked results with snippets" },
    { "id": "cite-answers", "status": "todo",         "goal": "answers carry source citations",        "done_when": "every answer renders at least one clickable citation" }
  ]
}
```

| ฟิลด์ | วัตถุประสงค์ |
|-------|---------|
| `active` | feature เดียวที่ session ปัจจุบันแตะได้ ค่าว่างหมายถึงให้เลือกหนึ่งรายการแล้วตั้งค่า |
| `features[].id` | slug ที่คงที่ ซึ่ง `task_id` ของ scope contract ชี้ไป |
| `features[].status` | `todo`, `in_progress`, `done`, `blocked` มีได้เพียงหนึ่ง `in_progress` ในแต่ละครั้ง |
| `features[].goal` | ประโยคเดียวที่ผู้ review ตรวจสอบได้ |
| `features[].done_when` | บรรทัดเกณฑ์การยอมรับที่เปลี่ยน `in_progress` เป็น `done` |

มีสองกฎที่ทำให้ list เป็นส่วนที่รับน้ำหนักจริง ไม่ใช่แค่ตกแต่ง ประการแรก invariant ที่ว่า "มี `in_progress` ได้มากที่สุดหนึ่งรายการ" เป็นการตรวจตอนเริ่มต้นเอง (Phase 14 · 33): หาก list แสดงสองรายการ session จะปฏิเสธที่จะเริ่มจนกว่ามนุษย์จะแก้ไข ประการที่สอง feature list เป็นไฟล์ ไม่ใช่ข้อความในแชท เพราะแชทจะเลื่อนหลุดจากบริบท ส่วนไฟล์จะคงอยู่ข้าม session และข้าม agent การ handoff (Phase 14 · 40) เขียนสถานะของ feature ที่เสร็จแล้วกลับไปยัง `done` เพื่อให้ session ถัดไปเปิดมาเจอบอร์ดที่ถูกต้อง แทนที่จะต้องคำนวณใหม่ว่าเหลืออะไรบ้าง

contract และ list ประกอบกันด้วยหลัก least privilege ซึ่งเป็นการ merge แบบเดียวกับที่อธิบายด้านล่าง: `allowed_files` ของ task contract ต้องอยู่ภายในสิ่งที่ feature ที่ใช้งานอยู่แตะ และต้องไม่อยู่นอกเหนือจากนั้นเลย

```figure
wb-scope-bounce
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- schema ของ `scope_contract.json` (ชุดย่อยของ JSON Schema พร้อม array ของ glob)
- diff parser ที่แปลงรายการไฟล์ที่ถูกแตะพร้อมรายการคำสั่งที่รันไปแล้วให้เป็น `RunSummary`
- `scope_check` ที่คืนค่า `(violations, in_scope, off_scope)` เทียบกับ contract
- การรัน demo สองครั้ง: ครั้งหนึ่งอยู่ในขอบเขต อีกครั้งหนึ่งล้นออกนอกขอบเขต checker แจ้งการล้นพร้อมไฟล์และเหตุผลที่แน่นอน

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์: contract, การรันทั้งสองครั้ง, คำตัดสินของแต่ละการรัน และ `scope_report.json` ที่บันทึกไว้

## รูปแบบการใช้งานจริงในระบบ production (Production patterns in the wild)

ผู้ปฏิบัติงานคนหนึ่งที่ใช้ "specsmaxxing" (scope contract ในรูปแบบ YAML ก่อนเรียก agent) รายงานว่าอัตรา rabbit-hole ลดลงจาก 52% เหลือ 21% ภายในสามสัปดาห์ โดยไม่ได้เปลี่ยน agent contract เป็นตัวที่ทำงาน ไม่ใช่โมเดล มีสามรูปแบบที่ทำให้ผลลัพธ์นี้คงอยู่

**งบประมาณการละเมิด ไม่ใช่ความล้มเหลวแบบไบนารี** `agent-guardrails` (merge gate แบบ OSS ที่ Claude Code, Cursor, Windsurf, Codex ผ่าน MCP ใช้) มาพร้อม `violationBudget` ต่อหนึ่งงาน การหลุดขอบเขตเล็กน้อยที่อยู่ในงบประมาณจะแสดงเป็นคำเตือน และ merge gate จะปฏิเสธก็ต่อเมื่อเกินงบประมาณเท่านั้น จับคู่กับ `violationSeverity: "error" | "warning"` งบประมาณคือสิ่งที่แยกระหว่าง gate ที่ถูกนำไปใช้จริงกับ gate ที่ถูกปิดใช้งานโดยทีมที่ไม่ชอบมัน

**ความไม่สมมาตรของความรุนแรงตามกลุ่ม path** การเขียนนอกขอบเขตไปยัง `docs/**` มักเป็น `warn` ส่วนการเขียนนอกขอบเขตไปยัง `scripts/**`, `migrations/**`, `config/prod/**` เป็น `block` เสมอ ความไม่สมมาตรนี้ต้องอยู่ใน contract ไม่ใช่ใน runtime เพราะเป็นเรื่องเฉพาะของโปรเจกต์และเปลี่ยนไปในแต่ละงาน

**งบประมาณเวลาและเครือข่ายควบคู่กับงบประมาณไฟล์** ฟิลด์ `time_budget_minutes` กำหนดขอบเขตของเวลาจริง (wall clock) และ runtime จะปฏิเสธการทำงานต่อหลังจากเกินเวลานั้นโดยไม่ได้รับการอนุมัติซ้ำ allowlist ของ `network_egress` บน hostname ป้องกันไม่ให้ agent เรียก external API ที่ไม่ได้เป็นส่วนของงานโดยเงียบ ๆ สิ่งเหล่านี้ก็เป็นมิติของขอบเขตเช่นกัน glob ของไฟล์เป็นสิ่งจำเป็น แต่ไม่เพียงพอ

**ความหมายของการ merge หลาย contract (least privilege)** เมื่อมี scope contract สองชุดใช้งานพร้อมกัน (เช่น contract ระดับโปรเจกต์บวกกับ contract เฉพาะงาน) การ merge คือ: **intersect** `allowed_files` (contract ทั้งสองต้องอนุญาต path นั้น), **union** `forbidden_files` (อันใดอันหนึ่งห้ามได้), `time_budget_minutes` คือข้อจำกัดที่เข้มที่สุด (min), `approvals_required` สะสมค่า `network_egress` คือ `None` หมายถึงไม่บังคับใช้, `[]` หมายถึงปฏิเสธทั้งหมด, `[...]` เป็น allowlist ภายใต้การ merge `None` จะยึดตามอีกฝั่ง, สอง list จะ intersect กัน และ deny-all ยังคงเป็น deny-all ระบุเรื่องนี้ไว้ใน schema ของ contract เพื่อให้การ merge เป็นกลไกที่แน่นอนและตรวจ review ได้

## วิธีใช้งาน (Use It)

รูปแบบการใช้งานจริง:

- **Claude Code slash commands** คำสั่ง `/scope` เขียน contract และปักหมุดไว้เป็นบริบทของ session Subagent อ่าน contract ก่อนลงมือทำ
- **GitHub PR** push contract เป็นไฟล์ JSON ใน PR body หรือเป็น artifact ที่ commit ไว้ใน repo CI รัน scope checker กับ merge diff
- **LangGraph interrupts** การละเมิดขอบเขตจะ trigger interrupt และ handler จะถามมนุษย์ว่า contract ต้องขยายขอบเขตหรือ agent ต้องถอยกลับ

contract เดินทางไปพร้อมกับงาน เมื่องานปิด contract จะถูกเก็บถาวรไว้ภายใต้ `outputs/scope/closed/`

## นำขึ้นใช้งานจริง (Ship It)

`outputs/skill-scope-contract.md` สร้าง scope contract จากคำอธิบายงาน และ checker ที่เข้าใจ glob ซึ่งรันใน CI กับทุก diff ของ agent

## แบบฝึกหัด (Exercises)

1. เพิ่มฟิลด์ `network_egress` ที่แสดงรายการ external host ที่อนุญาต ปฏิเสธการรันที่แตะ host อื่น
2. ขยาย checker ให้ fail แบบอ่อนกับ `docs/**` และ fail แบบแข็งกับ `scripts/**` อธิบายเหตุผลของความไม่สมมาตรนี้
3. ทำให้ contract ได้ `allowed_files` มาจากฟิลด์ `goal` โดยใช้ชุดกฎแบบ static (ไม่ใช้ LLM) อะไรผิดพลาดในกรณีขอบกรณีแรก
4. เพิ่ม `time_budget_minutes` และปฏิเสธการทำงานต่อเมื่อ wall clock เกินค่านั้น
5. รันสอง contract กับ diff เดียวกัน ความหมายของการ merge ที่ถูกต้องคืออะไรเมื่อทั้งสองใช้งานพร้อมกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Scope contract | "ใบสรุปงาน" | JSON ต่อหนึ่งงานที่ระบุไฟล์ที่อนุญาต/ห้าม เกณฑ์การยอมรับ และ rollback |
| Scope creep | "มันไปแตะ... ด้วย" | ไฟล์นอก contract ถูกเปลี่ยนแปลงในงานเดียวกัน |
| Rollback plan | "เราย้อนกลับได้" | runbook ย่อหน้าเดียวสำหรับผู้ปฏิบัติงานเพื่อหยุดงาน |
| Approval boundary | "ต้องขออนุมัติ" | การกระทำที่ถูกระบุใน contract ว่าต้องได้รับการอนุมัติจากมนุษย์อย่างชัดเจน |
| Diff check | "การตรวจ path" | เทียบไฟล์ที่ถูกแตะกับ glob ของ contract |
## อ่านเพิ่มเติม (Further Reading)

- [interrupts แบบ human-in-the-loop ของ LangGraph](https://langchain-ai.github.io/langgraph/concepts/human_in_the_loop/)
- [นโยบายการอนุมัติ tool ของ OpenAI Agents SDK](https://platform.openai.com/docs/guides/agents-sdk)
- [logi-cmd/agent-guardrails — ด่านตรวจ merge และการตรวจสอบขอบเขต](https://github.com/logi-cmd/agent-guardrails) — งบประมาณการละเมิดและระดับความรุนแรง
- [Dev|Journal, การป้องกัน configuration drift ของ AI agent ด้วย Agent Contract Testing](https://earezki.com/ai-news/2026-05-05-i-built-a-tiny-ci-tool-to-keep-ai-agent-configs-from-drifting-in-my-repo/) — `--strict` โหมดที่ไม่ต้องใช้ external dependency
- [Agentic Coding ไม่ใช่กับดัก (production logs)](https://dev.to/jtorchia/agentic-coding-is-not-a-trap-i-answered-the-viral-hn-post-with-my-own-production-logs-33d9) — ตัวเลขยืนยันจาก specsmaxxing: 52% → 21%
- [glob ของ permission ใน OpenCode](https://opencode.ai/docs/agents/) — ขอบเขตแยกตาม permission แบบละเอียด
- [Knostic, ความปลอดภัยของ AI Coding Agent: โมเดลภัยคุกคามและกลยุทธ์การป้องกัน](https://www.knostic.ai/blog/ai-coding-agent-security) — ขอบเขตเป็นส่วนหนึ่งของ least privilege
- [Augment Code, เทมเพลต AI Spec](https://www.augmentcode.com/guides/ai-spec-template) — ระบบขอบเขตสามระดับ (must/ask/never)
- เฟสที่ 14 · 27 — การป้องกัน prompt injection ที่ใช้คู่กับ scope lock
- เฟสที่ 14 · 33 — ชุดกฎที่สัญญาฉบับนี้ปรับให้เข้ากับแต่ละงาน
- เฟสที่ 14 · 38 — verification gate ที่ checker รายงานผลเข้าไป
