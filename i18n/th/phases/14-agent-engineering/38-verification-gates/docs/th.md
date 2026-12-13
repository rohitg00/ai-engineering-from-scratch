# ด่านยืนยันผลงาน (Verification Gates)

> เอเจนต์ไม่มีสิทธิ์ประกาศว่างานของตัวเองเสร็จ ด่านยืนยันผลงานจะอ่าน scope contract, feedback log, rule report และ diff แล้วตอบคำถามเดียวว่า งานนี้เสร็จจริงหรือไม่ ถ้าด่านตอบว่าไม่ งานนั้นยังไม่เสร็จ ไม่ว่าแชตจะพูดว่าอะไรก็ตาม

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 33 (Rules), Phase 14 · 36 (Scope), Phase 14 · 37 (Feedback)
**Time:** ~55 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- นิยามด่านยืนยันผลงานว่าเป็นฟังก์ชันแบบ deterministic ที่ทำงานบน artifact ของ workbench
- รวม rule report, scope report, feedback records และ diff เข้าเป็นคำตัดสินเดียว
- ส่งออก `verification_report.json` ที่ทั้ง reviewer agent และ CI อ่านได้
- ปฏิเสธการก้าวหน้าของงานทุกครั้งที่มี failure ระดับ block โดยไม่มีข้อยกเว้น

## ปัญหา (The Problem)

เอเจนต์ประกาศว่าสำเร็จได้ง่ายเกินไป มีรูปแบบความล้มเหลวหลักสามแบบ:

- "ดูดีแล้ว" โมเดลอ่าน diff ของตัวเองแล้วตัดสินว่าถูกต้อง
- "เทสต์ผ่านแล้ว" พูดด้วยความมั่นใจ แต่ไม่มีบันทึกว่าเทสต์รันจริง
- "ตรงตาม acceptance แล้ว" ตีความเกณฑ์การยอมรับอย่างหลวมจนหมายถึง "อะไรก็ตามที่คล้ายว่าเสร็จ"

วิธีแก้ใน workbench คือด่านยืนยันผลงานเพียงด่านเดียวที่อ่าน artifact ที่เอเจนต์สร้างไว้แล้ว แล้วตัดสินเอง ด่านนี้เป็น deterministic อยู่ใน version control และต่อเข้ากับ CI เอเจนต์ไม่สามารถติดสินบนมันได้

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Diff[Diff] --> Gate[verify_agent.py]
  Scope[scope_report.json] --> Gate
  Rules[rule_report.json] --> Gate
  Feedback[feedback_record.jsonl] --> Gate
  Gate --> Verdict[verification_report.json]
  Verdict --> Pass{passed?}
  Pass -- yes --> Review[Reviewer Agent]
  Pass -- no --> Refuse[refuse done + surface to human]
```

### ด่านตรวจอะไรบ้าง

| การตรวจ | artifact ต้นทาง | ระดับความรุนแรง |
|-------|-----------------|----------|
| คำสั่ง acceptance ทั้งหมดถูกรัน | `feedback_record.jsonl` | block |
| คำสั่ง acceptance ทั้งหมดจบด้วย exit code ศูนย์ | `feedback_record.jsonl` | block |
| scope check ไม่มีการเขียนไฟล์ที่ต้องห้าม | `scope_report.json` | block |
| scope check ไม่มีการเขียนไฟล์นอกขอบเขต | `scope_report.json` | block หรือ warn |
| rule ที่มีระดับ block ผ่านทั้งหมด | `rule_report.json` | block |
| ไม่มี exit code `null` ใน feedback | `feedback_record.jsonl` | block |
| ไฟล์ที่ถูกแตะตรงกับ `scope.allowed_files` | ทั้งสองแหล่ง | warn |

finding ระดับ `warn` ใส่หมายเหตุให้คำตัดสิน ส่วน finding ระดับ `block` จะป้องกัน `passed: true`

### Deterministic ไม่ใช่ probabilistic

ด่านต้องให้คำตัดสินเดิมทุกครั้งสำหรับชุด artifact เดิม ไม่มี LLM มาตัดสิน LLM ควรอยู่ฝั่ง reviewer (Phase 14 · 39) ที่เป้าหมายคือการประเมินเชิงคุณภาพ ไม่ใช่การให้สถานะ

### รายงานเดียว เส้นทางเดียว

ด่านส่งออก `verification_report.json` หนึ่งฉบับต่อการปิดงานหนึ่งงาน เขียนไว้ภายใต้ `outputs/verification/<task_id>.json` และ CI ใช้เส้นทางเดียวกัน ถ้ามีหลายด่านที่ใช้เส้นทางต่างกัน แหล่งข้อมูลจริงจะแตกออกเป็นหลายสาย

### ปฏิเสธโดยไม่มีข้อยกเว้น

เอเจนต์ไม่สามารถ override finding ระดับ block ได้ มีเพียงมนุษย์เท่านั้นที่ override ได้ โดยต้องมี `override_reason` ที่บันทึกไว้ และ `overridden_by` user id ของผู้ลงนาม การ override เป็นการเปลี่ยนแปลงที่ลงนามแล้ว ไม่ใช่การตัดสินใจของเอเจนต์

```figure
wb-gate-sequence
```

## สร้างจริง (Build It)

`code/main.py` เขียนสิ่งเหล่านี้:

- ตัวโหลดสำหรับ input artifact แต่ละตัว ทั้งหมดเป็น stub ในเครื่อง เพื่อให้บทเรียนอยู่ในตัวเองได้
- ฟังก์ชัน pure `verify(task_id, artifacts) -> VerdictReport`
- ตัวพิมพ์ผลที่แสดงผลรายการตรวจแต่ละข้อและผ่าน/ไม่ผ่านสุดท้าย
- เดโมที่มีสามสถานการณ์: ผ่านโดยสมบูรณ์, scope creep และขาด acceptance

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์: รายงานคำตัดสินสามฉบับ แต่ละฉบับบันทึกไว้ข้างสคริปต์

## รูปแบบการใช้งานจริงในระบบโปรดักชัน (Production patterns in the wild)

มีห้ารูปแบบที่ยกระดับด่านจาก "งาน lint อีกงานหนึ่ง" ไปเป็น "จุดตัดสินสุดท้าย"

**การป้องกันหลายชั้น ไม่ใช่ด่านเดียว** Pre-commit hook → CI status check → pre-tool authz hook → pre-merge gate แต่ละชั้นเป็น deterministic ดังนั้นความล้มเหลวในชั้นหนึ่งจะถูกจับโดยชั้นถัดไป playbook ของ microservices.io เดือนมีนาคม 2026 ระบุชัดว่า pre-commit hook ข้ามไม่ได้ เพราะไม่เหมือน skill ฝั่งโมเดล มันไม่ได้พึ่งให้เอเจนต์ทำตามคำสั่ง ด่านยืนยันผลงานอยู่ที่ชั้น CI / pre-merge

**ป้องกันด้วยการตรวจแบบ deterministic โมเดลเป็นผู้ตัดสินเฉพาะเรื่องความละเอียดอ่อน** การจับคู่ Hybrid Norm ของ Anthropic ปี 2026: verifiable rewards (unit test, schema check, exit code) ตอบคำถามว่า "โค้ดแก้ปัญหาได้หรือไม่" ส่วน LLM rubric ตอบว่า "โค้ดอ่านง่าย ปลอดภัย และเป็นไปตามสไตล์หรือไม่" ด่านรันกลุ่มแรก reviewer (Phase 14 · 39) รันกลุ่มที่สอง การนำสองอย่างมาปนกันจะทำให้สัญญาณยุบรวมจนแยกไม่ออก

**override log ที่มีการลงนาม ไม่ใช่เธรดใน Slack** ทุกการ override จะเขียนหนึ่งแถวลงใน `outputs/verification/overrides.jsonl` ประกอบด้วย timestamp, รหัส finding, เหตุผล, ผู้ลงนาม และ commit HEAD ปัจจุบัน runtime จะปฏิเสธ override ใดก็ตามที่ไม่มีลายเซ็น และ audit trail ถูกติดตามผ่าน git นี่คือเส้นแบ่งระหว่างนโยบาย override ที่ใช้งานได้จริงกับ override ที่เป็นแค่พิธีการ

**ระดับ coverage ขั้นต่ำเป็นการตรวจระดับหลัก** `coverage_report.json` ป้อนเข้าการตรวจ `coverage_floor` (ค่าเริ่มต้น 80%) ด่านจะไม่ผ่านถ้า coverage ที่วัดได้ต่ำกว่าระดับขั้นต่ำ หรือต่ำกว่าระดับขั้นต่ำของ merge ก่อนหน้าเกิน 1 เปอร์เซ็นต์ ถ้าไม่มีการตรวจนี้ เอเจนต์จะลบเทสต์ที่ล้มเหลวอย่างเงียบ ๆ และรายงานยืนยันผลก็จะยังเขียวอยู่

**โหมด `--strict` ยกระดับ warn ให้เป็น block** สำหรับ release branch, PR ที่ต้องกันการ ship หรือการจัดลำดับหลังเหตุการณ์ `--strict` ทำให้ทุก warning กลายเป็นการล้มเหลวทันที flag นี้ต้องเปิดเองรายสาขา ไม่ใช่ค่าเริ่มต้นส่วนกลาง เพราะการเข้มงวดทุกอย่างจะกัดกร่อนการทำงานประจำวัน

## การนำไปใช้ (Use It)

รูปแบบการใช้งานจริง:

- **ขั้น CI** งาน `verify_agent` รันด่านกับ artifact สุดท้ายของเอเจนต์ การป้องกัน merge จะไม่ยอมรับหากไม่มี `passed: true`
- **Pre-handoff hook** runtime ของเอเจนต์เรียกด่านก่อนสร้างเอกสาร handoff ไม่มีคำตัดสินสีเขียว ก็ไม่มี handoff
- **การคัดแยกด้วยมือ** ผู้ปฏิบัติการอ่านรายงานเมื่อเอเจนต์อ้างว่าสำเร็จและมนุษย์สงสัย

ด่านเป็นจุดตัดสินสุดท้ายในขั้นตอนของ workbench ทุกส่วนอื่นอยู่ต้นน้ำของมัน

## นำขึ้นใช้งานจริง (Ship It)

`outputs/skill-verification-gate.md` เชื่อมด่านเข้ากับโปรเจกต์เฉพาะ: คำสั่ง acceptance ใดป้อนเข้าด่าน กฎใดมีระดับ block การเขียนนอกขอบเขตใดยอมรับได้ และ override audit log เก็บอย่างไร

## แบบฝึกหัด (Exercises)

1. เพิ่มการตรวจ `coverage_floor`: คำสั่งเทสต์ต้องสร้างรายงาน coverage ที่อย่างน้อย 80% ตัดสินใจว่า artifact ใดจะเป็นตัวถือค่าขั้นต่ำ
2. รองรับโหมด `--strict` ที่ยกระดับทุก `warn` เป็น `block` บันทึกกรณีที่โหมดเข้มงวดควรเป็นค่าเริ่มต้นที่ถูกต้อง
3. ให้ด่านสร้างสรุปเป็น Markdown เพิ่มจาก JSON อธิบายเหตุผลว่าฟิลด์ใดควรอยู่ในสรุป
4. เพิ่มการตรวจ `time_since_last_human_touch`: ไฟล์ใดก็ตามที่ถูกแก้ภายใน 60 วินาทีหลังการกดคีย์บอร์ดของมนุษย์ จะได้รับการยกเว้นจากการแจ้งเตือนนอกขอบเขต
5. รันด่านกับ diff จริงของเอเจนต์จากผลิตภัณฑ์ของคุณ มี finding กี่รายการที่เป็นของจริง และกี่รายการเป็นสัญญาณรบกวน ด่านต้องขยายตรงไหนบ้าง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Verification gate | "ตัวตรวจที่คอยหยุดทุกอย่าง" | ฟังก์ชัน deterministic บน artifact ของ workbench ที่ให้คำตัดสินผ่าน/ไม่ผ่าน |
| Block severity | "ล้มเหลวแบบเด็ดขาด" | finding ที่ป้องกัน `passed: true` และต้องมีการ override ที่ลงนาม |
| Override log | "ทำไมเราถึงปล่อยผ่าน" | รายการที่ลงนามแล้ว มีเหตุผลและ user id และถูกตรวจสอบโดยการรีวิว |
| Acceptance command | "หลักฐาน" | shell command ที่ exit code เป็นศูนย์คือสิ่งที่ `done` หมายถึง |
| One report path | "แหล่งข้อมูลหลัก" | `outputs/verification/<task_id>.json` ที่ทั้ง CI และมนุษย์ใช้ร่วมกัน |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic, การออกแบบ harness สำหรับแอปพลิเคชันที่รันนาน](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [guardrails ของ OpenAI Agents SDK](https://openai.github.io/openai-agents-python/guardrails/)
- [microservices.io, GenAI dev platform: guardrails](https://microservices.io/post/architecture/2026/03/09/genai-development-platform-part-1-development-guardrails.html) — การป้องกันหลายชั้นระหว่าง pre-commit และ CI
- [ICMD, playbook ปี 2026 สำหรับ Agentic AI Ops](https://icmd.app/article/the-2026-playbook-for-agentic-ai-ops-guardrails-costs-and-reliability-at-scale-1776661990431) — ขั้นบันไดของด่านอนุมัติ (draft → approval → auto ภายใต้ threshold)
- [Type-Checked Compliance: Deterministic Guardrails (arXiv 2604.01483)](https://arxiv.org/pdf/2604.01483) — Lean 4 ในฐานะขอบเขตบนของการ gate แบบ deterministic
- [logi-cmd/agent-guardrails — spec ของ merge gate](https://github.com/logi-cmd/agent-guardrails) — ด่าน scope + mutation-testing
- [Guardrails AI x MLflow](https://guardrailsai.com/blog/guardrails-mlflow) — validator แบบ deterministic ที่ทำหน้าที่เป็นตัวให้คะแนนใน CI
- Phase 14 · 27 — การป้องกัน prompt injection (คู่ตรงข้ามของด่าน)
- Phase 14 · 36 — scope contract ที่ด่านนี้บังคับใช้
- Phase 14 · 37 — feedback log ที่ด่านนี้ให้คะแนน
- Phase 14 · 39 — reviewer agent ที่ด่านส่งต่อให้
