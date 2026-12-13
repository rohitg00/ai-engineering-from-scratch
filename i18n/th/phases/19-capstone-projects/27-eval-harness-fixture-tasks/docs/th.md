# บทเรียน Capstone ที่ 27: Eval Harness พร้อม Fixture Tasks (Capstone Lesson 27: Eval Harness with Fixture Tasks)

> coding agent จะดีได้เท่ากับชุด task ที่คุณใช้วัดผลเท่านั้น บทเรียนนี้สร้าง evaluation harness ที่รับโฟลเดอร์ของ fixture task, รันแต่ละ task ผ่าน candidate agent, ให้คะแนน pass หรือ fail ด้วย verifier แบบ deterministic และรวมผลเป็น pass@1, pass@k, mean latency และ mean cost harness คือแหล่งข้อมูลจริงที่ทำให้คุณแยกได้ว่าอะไรคือ regression และอะไรคือ refactor

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 19 · 25 (verification gates), Phase 19 · 26 (sandbox runner), Phase 14 · 30 (eval-driven agent development), Phase 14 · 19 (SWE-bench and GAIA benchmarks)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- กำหนด fixture task เป็นชุดสามส่วนของ goal, setup และ verifier
- ให้คะแนนผลการรันตัวอย่างหลายครั้งต่อ task และคำนวณ pass@1 และ pass@k
- รวม latency และ cost เป็นค่า mean และ metric แบบ 95th-percentile
- เขียน verifier แบบ deterministic (file diff, exit code, regex match) ให้เป็นฟังก์ชันที่นำกลับมาใช้ซ้ำได้
- ส่งออก JSON report ที่มีโครงสร้าง ซึ่ง script ติดตาม regression นำไปอ่านได้

## ปัญหา (The Problem)

มีความล้มเหลวสามรูปแบบที่สร้างปัญหาให้กับ agent benchmark ที่สร้างขึ้นโดยไม่มี eval harness

รูปแบบแรกคือการผ่านโดยไม่ได้ตรวจสอบ agent บอกว่าแก้บั๊กแล้ว คนก็เหลือบดู diff แล้วชุดทดสอบขึ้นว่าผ่านทั้งหมด แต่อีกสามสัปดาห์ regression test ก็เจอบั๊กเดิมอีก agent นั้นให้เหตุผลได้ฟังดูสมเหตุสมผลโดยที่ไม่ได้แก้อะไรจริงเลย

รูปแบบที่สองคือ regression ที่ตรวจไม่พบ การเปลี่ยน prompt template ทำให้ agent ดีขึ้น 4% ใน task แบบ loud แต่แย่ลง 14% ใน task แบบ quiet ถ้าไม่มี goldset และคะแนนรายงานต่อ task regression นี้จะหลุดเข้า main และโผล่มาเฉพาะตอนที่ลูกค้าร้องเรียน

รูปแบบที่สามคือ per-task drift การรัน eval วันจันทร์ใช้ 100 task แต่วันศุกร์ใช้แค่ 95 task เพราะมีคนเปลี่ยนชื่อ fixture ไปห้าตัว อัตราผ่านดูเหมือนดีขึ้น 5% แต่จริง ๆ ไม่ได้ดีขึ้นเลย

harness คือโปรแกรมที่เปลี่ยนความล้มเหลวเหล่านี้ให้เป็นข้อเท็จจริง โดยรันทุก fixture ทุกครั้ง ตามลำดับที่ทำซ้ำได้ และเทียบกับ verifier ที่คืนค่า true หรือ false จากการตรวจสอบแบบ deterministic

## แนวคิดหลัก (The Concept)

```mermaid
flowchart LR
  F1[fixtures/task_001/<br/>task.json + expected/] --> Harness
  F2[fixtures/task_002/<br/>...] --> Harness
  Harness[Harness<br/>for each task:<br/>setup / run agent k samples /<br/>verify each sample /<br/>record latency, cost]
  Harness --> Report[EvalReport<br/>pass@1 / pass@k<br/>mean ms / p95 ms<br/>mean cost]
```

`FixtureTask` คือไฟล์ JSON ขนาดเล็กหนึ่งไฟล์ พร้อมไดเรกทอรี `expected/` (ไม่บังคับ) JSON ประกาศ `id`, `goal` (prompt ที่ป้อนให้ agent), ส่ว`setup` (ไฟล์ที่จะวางลงใน scratch dir) และส่วน `verifier` ส่วน verifier ระบุชื่อฟังก์ชันใน verifier registry ของ harness และกำหนดอาร์กิวเมนต์ให้ฟังก์ชันนั้น

verifier สามรูปแบบครอบคลุม task ที่มีประโยชน์ส่วนใหญ่

รูปแบบแรกคือ `file_equals` หลังจาก agent รันเสร็จ ให้เปรียบเทียบไฟล์ที่ระบุกับเนื้อหาที่คาดหวัง วิธีนี้จับได้กรณี task แบบ "แก้บั๊กนี้ด้วยวิธีนี้เท่านั้น"

รูปแบบที่สองคือ `regex_match` เนื้อหาของไฟล์ที่ระบุจะถูกจับคู่กับ regex วิธีนี้จับได้กรณี task แบบ "ฟังก์ชันต้องมีอยู่และคืนค่า X" ซึ่งมีคำตอบที่ยอมรับได้หลายแบบ

รูปแบบที่สามคือ `shell_exit_zero` harness รันคำสั่ง shell (ผ่าน sandbox จากบทเรียนที่ 26) และถือว่า task ผ่านก็ต่อเมื่อคำสั่งจบด้วย exit code เป็นศูนย์ วิธีนี้จับได้กรณี task แบบ "ชุดทดสอบต้องผ่าน"

harness รันแต่ละ task `k` ครั้ง Pass@k คือ `1 - (1 - p)^k` โดยที่ p คืออัตราผ่านเชิงประจักษ์ harness ยังรายงานจำนวนดิบด้วย เพื่อให้คุณเห็นความแปรปรวนได้ นี่คือ plug-in estimate หรือก็คือใช้อัตราที่วัดได้ p เสมือนเป็นอัตราจริง บทเรียนที่ 72 ใช้ unbiased estimator `1 - C(n - c, k) / C(n, k)` สำหรับ `n` ตัวอย่างที่มี `c` ตัวที่ผ่าน plug-in estimate มีค่า bias ต่ำเกินไป เมื่อมี `n = k` ตัวอย่าง อย่างใน harness นี้ unbiased estimator จะได้ 1 เมื่อมีตัวอย่างใดตัวหนึ่งผ่าน และได้ 0 เมื่อไม่มีตัวใดผ่าน จึงบอกได้แค่ว่ามีตัวอย่างผ่านอย่างน้อยหนึ่งตัวหรือไม่ เพื่อเผยแพร่ตัวเลข pass@k ให้สุ่มตัวอย่าง `n > k` ตัวและใช้ estimator จากบทเรียนที่ 72 Latency คือเวลาจริงที่ใช้ต่อหนึ่งตัวอย่าง (wall-clock) Cost คือค่าที่ agent รายงานเอง (จำนวน token, USD หรือทั้งสองอย่าง) harness จะรวมค่าเหล่านี้ข้ามตัวอย่าง และแสดงตัวเลขรายต่อ task และตัวเลขรวม

```figure
pass-at-k
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
  Harness[EvalHarness] -->|load| Task[FixtureTask<br/>goal / setup / verifier]
  Harness --> Loop[for each task:<br/>prepare scratch dir from setup<br/>for sample in range k:<br/>run candidate task, scratch_dir -> SampleResult<br/>verify sample, task -> bool<br/>record per-task aggregate]
  Loop --> TaskReport[TaskReport<br/>task_id / k / passes / pass_rate<br/>mean_latency / mean_cost]
  TaskReport -->|aggregate| EvalReport[EvalReport<br/>total tasks / pass@1 / pass@k / p95 latency]
```

candidate คือ callable: `Callable[[FixtureTask, str], SampleResult]` harness สร้าง scratch directory ผ่าน `tempfile.mkdtemp()` และส่ง path ของมันในรูปแบบ string ธรรมดา harness ไม่สนใจว่า candidate ทำงานอย่างไร candidate อาจเป็น patch applier แบบ deterministic (มีประโยชน์สำหรับทดสอบ harness เอง), LLM agent จริง หรือ fuzzer ก็ได้ สัญญาที่ใช้ร่วมกันคือ SampleResult

## สิ่งที่คุณจะสร้าง (What you will build)

`main.py` มาพร้อม:

1. `FixtureTask` (dataclass)
2. `SampleResult` (dataclass) ที่มี success_self_reported, latency_ms, cost_units, edits
3. dataclass `TaskReport` และ `EvalReport` ที่มี `to_dict()`
4. `VerifierRegistry` สำหรับ map ชื่อ verifier ไปยังฟังก์ชัน verifier ที่มาพร้อมระบบ ได้แก่ file_equals, regex_match, shell_exit_zero
5. class `EvalHarness` รันโฟลเดอร์ของ task กับ candidate และคืนค่าเป็น EvalReport
6. fixture task ห้าตัวที่รวมอยู่ใน `tasks/`:
   - off-by-one ใน `fizzbuzz`
   - missing return ใน `factorial`
   - typo ในข้อความ error
   - function body ว่างเปล่า
   - off-by-one ในการไล่ linked list
7. candidate อ้างอิงแบบ deterministic (`apply_known_fixes`) ที่ harness ใช้สาธิต pass@1 ที่ผ่านสมบูรณ์เท่ากับ 1.0
8. demo พิมพ์ EvalReport เป็น JSON และจบด้วย exit code เป็นศูนย์

fixture task ถูกรวมเป็นไฟล์ JSON ใน `tasks/` พร้อมไฟล์ซอร์สคู่กันใน `tasks/<id>/buggy/` และ `tasks/<id>/expected/` harness คัดลอก buggy ไปยัง scratch dir ส่งให้ candidate และตรวจสอบกับ expected

## ทำไมต้อง pass@k ไม่ใช่แค่ pass@1 (Why pass@k and not just pass@1)

LLM agent จริงมีความสุ่ม pass@1 ที่ 0.6 ดูเหมือนความล้มเหลว แต่ pass@5 ที่ 0.95 บอกว่า agent ให้คำตอบถูกต้องส่วนใหญ่ของเวลา แต่เลือกผิดในตัวอย่างช่วงต้น วิธีแก้คือการ sampling และการจัดอันดับ ไม่ใช่การเทรนเพิ่มเสมอไป Pass@k ทำให้เรื่องนี้มองเห็นได้

Pass@k ถูกรายงานควบคู่กับ pass@1 เพราะ pass@k อาจบดบังความล้มเหลวจริงได้ ถ้าโมเดลตอบถูกเพียงหนึ่งครั้งจากยี่สิบครั้ง คุณก็ไม่มี agent ที่ใช้งานได้จริง harness แสดงทั้งสองค่า

## harness ทำงานร่วมกับส่วนอื่นของ Track A อย่างไร (How this composes with the rest of Track A)

บทเรียนที่ 25 สร้าง gate chain บทเรียนที่ 26 สร้าง sandbox harness ใช้ sandbox สำหรับ verifier `shell_exit_zero` ทุกตัว บทเรียนที่ 28 ห่อการรัน harness แต่ละครั้งด้วย OTel trace บทเรียนที่ 29 รัน demo แบบ end-to-end กับ fixture ที่รวมมาหนึ่งตัว และยืนยันว่า pass@1 = 1.0 สำหรับ candidate อ้างอิง

## การรัน (Running it)

```bash
cd phases/19-capstone-projects/27-eval-harness-fixture-tasks
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

demo พิมพ์ EvalReport ในรูปแบบ JSON ซึ่งรวม pass@1, pass@5, mean latency และรายละเอียดแยกตาม task exit code เป็นศูนย์ ชุดทดสอบครอบคลุมฟังก์ชัน verifier การคำนวณ pass@k การโหลด fixture และ harness แบบ end-to-end กับ candidate อ้างอิงที่รวมมา
