# การวนลูปฟีดแบ็กระหว่างการรัน (Runtime Feedback Loops)

> เอเจนต์ที่ไม่เห็น output จริงของคำสั่งจะต้องเดา ตัว feedback runner จะจับ stdout, stderr, exit code และเวลาที่ใช้ แล้วเก็บเป็น record ที่มีโครงสร้าง ให้ turn ถัดไปอ่านได้ เอเจนต์จึงตอบสนองต่อข้อเท็จจริง ไม่ใช่ต่อสิ่งที่มันคาดเดาเอง

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 32 (Minimal Workbench), Phase 14 · 35 (Init Script)
**Time:** ~50 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความต่างระหว่างฟีดแบ็กระหว่างการรันกับ telemetry ของ observability
- เขียน feedback runner ที่ครอบคำสั่ง shell และบันทึก record ที่มีโครงสร้าง
- ตัด output ขนาดใหญ่แบบกำหนดผลได้แน่นอน เพื่อให้ลูปอยู่ในงบ token
- ปฏิเสธที่จะให้ลูปไปต่อเมื่อไม่มีฟีดแบ็ก

## ปัญหา (The Problem)

เอเจนต์พูดว่า "กำลังรันเทสต์" ข้อความถัดไปบอกว่า "เทสต์ผ่านทั้งหมด" แต่ความจริงคือไม่มีเทสต์ไหนถูกรันเลย เอเจนต์อาจจินตนาการ output ขึ้นมาเอง หรือรันคำสั่งแล้วไม่ได้อ่านผลลัพธ์ หรืออ่านผลแล้วตัดบรรทัด error ออกไปโดยไม่รู้ตัว

feedback runner ช่วยปิดช่องว่างนี้ ทุกคำสั่งต้องผ่าน runner record แต่ละอันจะมีคำสั่ง, stdout และ stderr ที่จับได้, exit code, เวลาจริงที่ใช้ และโน้ตหนึ่งบรรทัดที่เอเจนต์เขียนไว้ เอเจนต์อ่าน record ใน turn ถัดไป ส่วน verification gate อ่าน record ทั้งหมดเมื่องานจบ

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Agent[Agent Loop] --> Runner[run_with_feedback.py]
  Runner --> Shell[subprocess]
  Shell --> Capture[stdout / stderr / exit / duration]
  Capture --> Record[feedback_record.jsonl]
  Record --> Agent
  Record --> Gate[Verification Gate]
```

### สิ่งที่อยู่ใน feedback record

| ฟิลด์ | เหตุผลที่สำคัญ |
|-------|----------------|
| `command` | argv ที่แน่นอน ไม่มีเซอร์ไพรส์จากการขยาย shell |
| `stdout_tail` | N บรรทัดสุดท้าย การตัดแบบกำหนดผลได้ |
| `stderr_tail` | N บรรทัดสุดท้าย แยกออกจาก stdout |
| `exit_code` | สัญญาณความสำเร็จที่ชัดเจนไม่กำกวม |
| `duration_ms` | ตรวจจับ probe ที่ช้าและโปรเซสที่ทำงานไม่หยุด |
| `started_at` | timestamp สำหรับการเล่นซ้ำ |
| `agent_note` | หนึ่งบรรทัดที่เอเจนต์เขียนว่าคาดหวังอะไรไว้ |

### การตัดข้อมูลต้องกำหนดผลได้แน่นอน

log ขนาด 50 MB ทำลายลูปได้ runner จะตัดทั้งส่วนหัวและส่วนท้ายด้วย marker `...truncated N lines...` โดยการตัดต้องกำหนดผลได้แน่นอน เพื่อให้ output เดิมได้ record เดิมเสมอ ไม่มีการสุ่มตัวอย่าง ส่วนที่เอเจนต์ต้องเห็น เช่น error สุดท้ายหรือสรุปสุดท้าย จะอยู่ท้ายสุดเสมอ

### ฟีดแบ็กกับ telemetry

Telemetry (Phase 14 · 23, OTel GenAI conventions) มีไว้ให้ผู้ปฏิบัติงานที่เป็นคนดูการรันข้ามช่วงเวลา ส่วนฟีดแบ็กมีไว้สำหรับ turn ถัดไปของการรันนั้น ทั้งสองใช้ฟิลด์ร่วมกันได้ แต่เก็บคนละไฟล์และมีนโยบายการเก็บรักษาต่างกัน

### ปฏิเสธที่จะไปต่อหากไม่มีฟีดแบ็ก

ถ้า runner เกิด error ก่อนจะจับ exit ได้ record จะมี `exit_code: null` และ `error: <reason>` ลูปของเอเจนต์ต้องปฏิเสธที่จะอ้างว่าสำเร็จเมื่อ exit เป็น `null` ไม่มี exit ก็ไม่มีความคืบหน้า

```figure
wb-feedback-loop
```

## ลงมือสร้าง (Build It)

`code/main.py` ทำหน้าที่ดังนี้:

- `run_with_feedback(command, agent_note)` ที่ครอบ `subprocess.run` จับ stdout/stderr/exit/เวลา ตัดข้อมูลแบบกำหนดผลได้ และเขียนต่อท้ายไฟล์ `feedback_record.jsonl`
- ตัวโหลดขนาดเล็กที่อ่าน JSONL แบบสตรีมเข้าไปเป็น list ของ Python
- เดโมที่รันสามคำสั่ง (สำเร็จ, ล้มเหลว, ช้า) และพิมพ์ record สุดท้ายของแต่ละคำสั่ง

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือ feedback record สามรายการที่ถูกเขียนต่อท้ายใน `feedback_record.jsonl` โดยพิมพ์ record สุดท้ายของแต่ละคำสั่งออกมาให้เห็นทันที ลองดูไฟล์ด้วย tail ขณะรันซ้ำ จะเห็นลูปสะสมข้อมูลขึ้นเรื่อย ๆ

## รูปแบบใช้งานจริงในโปรดักชัน (Production patterns in the wild)

มีสามรูปแบบที่ทำให้ runner นี้พร้อมส่งมอบใช้งานจริง

**ปกปิดข้อมูลตอนเขียน ไม่ใช่ตอนอ่าน** record ใดที่แตะ stdout หรือ stderr อาจทำให้ความลับรั่วไหลได้ runner จึงมีขั้นตอนปกปิดก่อนจะเขียนต่อท้าย JSONL โดยตัดบรรทัดที่ตรงกับ `^Bearer `, `password=`, `api[_-]?key=`, `AKIA[0-9A-Z]{16}` (AWS), `xox[baprs]-` (Slack) การปกปิดตอนอ่านเป็นกับดักที่อันตราย เพราะไฟล์บนดิสก์คือสิ่งที่ผู้โจมตีเข้าถึงได้ ควรตรวจสอบรูปแบบการปกปิดทุกไตรมาสเทียบกับรูปแบบความลับที่พบจริงใน runtime ของโปรดักชัน

**นโยบายการหมุนไฟล์ ไม่ใช่ไฟล์เดียว** จำกัด `feedback_record.jsonl` ไว้ที่ 1 MB ต่อไฟล์ เมื่อเกินให้หมุนไปเป็น `.1`, `.2` และลบ `.5` ทิ้ง ลูปของเอเจนต์อ่านเฉพาะไฟล์ปัจจุบัน ค่าใช้จ่ายขณะรันจึงมีขอบเขต ส่วนที่เก็บใน CI artifact storage จะได้ชุดไฟล์ที่หมุนแล้วทั้งหมด หากไม่มีการหมุนไฟล์ ไฟล์จะกลายเป็นคอขวดทุกครั้งที่เรียกตัวโหลด

**id ของคำสั่งแม่สำหรับลูกโซ่การลองใหม่** ทุก record จะได้ `command_id` และการลองใหม่จะมี `parent_command_id` ชี้กลับไปยังความพยายามก่อนหน้า รายการ "ความพยายามที่ล้มเหลว" ของผู้ตรวจทาน (Phase 14 · 40) และการตรวจสอบของ verification gate จะไล่ตามลูกโซ่นี้ หากไม่มีลิงก์นี้ การลองใหม่จะดูเหมือนความสำเร็จที่เป็นอิสระต่อกัน และการตรวจสอบจะซ่อนประวัติความล้มเหลวไว้

## ลองใช้งาน (Use It)

รูปแบบที่ใช้ในโปรดักชัน:

- **Bash tool ของ Claude Code** tool นี้จับ stdout, stderr, exit และเวลาอยู่แล้ว runner ในบทเรียนนี้เป็นตัวเทียบเท่าที่ไม่ผูกกับ framework ใด ใช้ได้กับเอเจนต์โปรดักต์ใดก็ได้
- **LangGraph nodes** ครอบ shell node ทุกตัวด้วย runner เพื่อให้ record ถูกเก็บไว้นอก graph state
- **CI logs** ส่ง JSONL เข้า CI artifact store ผู้ตรวจทานสามารถเล่นซ้ำคำสั่งใดก็ได้โดยไม่ต้องรัน session ใหม่

runner เป็น wrapper บาง ๆ ที่รอดจากการย้าย framework ทุกครั้ง เพราะมันเป็นเจ้าของโครงสร้างของ record

## ส่งมอบ (Ship It)

`outputs/skill-feedback-runner.md` สร้าง `run_with_feedback.py` เฉพาะโปรเจกต์ที่มีงบการตัดข้อมูลเหมาะสม พร้อม JSONL writer ที่เชื่อมกับ workbench และตัวโหลดที่เอเจนต์อ่านในทุก turn

## แบบฝึกหัด (Exercises)

1. เพิ่มฟิลด์ `cwd` ใน record แต่ละอัน เพื่อให้แยกคำสั่งเดียวกันที่รันจากไดเรกทอรีต่างกันได้
2. เพิ่มขั้นตอน `redaction` ที่ตัดบรรทัดที่ตรงกับ `^Bearer ` หรือ `password=` ทดสอบกับ record ตัวอย่าง
3. จำกัดขนาดรวมของ `feedback_record.jsonl` ไว้ที่ 1 MB โดยหมุนไปเป็นไฟล์ `.1`, `.2` อธิบายและป้องกันนโยบายการหมุนไฟล์ของคุณ
4. เพิ่ม `parent_command_id` เพื่อให้ลูกโซ่การลองใหม่มองเห็นได้ว่าคำสั่งใดสร้าง input ที่คำสั่งถัดไปใช้
5. ส่ง JSONL เข้า TUI ขนาดเล็กที่ไฮไลต์ exit ที่ไม่ใช่ศูนย์ล่าสุด ระบุแปดฟีเจอร์หลักที่ TUI ต้องแสดงเพื่อให้มีประโยชน์ในการรีวิว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|---------|------------|---------------------|
| Feedback record | "Run log" | รายการ JSONL ที่มีโครงสร้าง ประกอบด้วยคำสั่ง, output, exit และเวลา |
| Tail truncation | "ตัด log" | การตัดส่วนหัวและส่วนท้ายแบบกำหนดผลได้ เพื่อให้ record พอดีกับงบ token |
| Refuse-on-null | "บล็อกเมื่อไม่มีข้อมูล" | ลูปต้องไม่ไปต่อเมื่อ `exit_code` เป็น null |
| Agent note | "Expectation tag" | การคาดการณ์หนึ่งบรรทัดที่เอเจนต์เขียนไว้ก่อนอ่านผลลัพธ์ |
| Telemetry split | "ไฟล์ log สองไฟล์" | ฟีดแบ็กสำหรับ turn ถัดไป, telemetry สำหรับผู้ปฏิบัติงาน |

## อ่านเพิ่มเติม (Further Reading)

- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [Guardrails AI x MLflow — deterministic safety, PII, quality validators](https://guardrailsai.com/blog/guardrails-mlflow) — รูปแบบการปกปิดข้อมูลเป็น regression test
- [Aport.io, Best AI Agent Guardrails 2026: Pre-Action Authorization Compared](https://aport.io/blog/best-ai-agent-guardrails-2026-pre-action-authorization-compared/) — การจับข้อมูลก่อนและหลัง tool
- [Andrii Furmanets, AI Agents in 2026: Practical Architecture for Tools, Memory, Evals, Guardrails](https://andriifurmanets.com/blogs/ai-agents-2026-practical-architecture-tools-memory-evals-guardrails) — พื้นผิวของ observability
- Phase 14 · 23 — OTel GenAI conventions สำหรับฝั่ง telemetry
- Phase 14 · 24 — แพลตฟอร์ม observability ของเอเจนต์ (Langfuse, Phoenix, Opik)
- Phase 14 · 33 — กฎที่บังคับให้มีฟีดแบ็กก่อนประกาศว่าเสร็จ
- Phase 14 · 38 — verification gate ที่อ่าน JSONL
