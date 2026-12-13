# บทเรียนแคปสโตนที่ 29: เอเจนต์เขียนโค้ดแบบ End-to-End บน Harness (Capstone Lesson 29: End-to-End Coding Agent on the Harness)

> ผลลัพธ์ของ Track A บทนี้เชื่อมต่อ gate chain, sandbox, eval harness และ OTel span เข้าด้วยกันเป็นเอเจนต์เขียนโค้ดที่ใช้งานได้จริง ซึ่งแก้บั๊กขนาดเล็ก (ระดับ fixture) ในโปรเจกต์ Python หลายไฟล์ เอเจนต์นี้เป็น deterministic policy ไม่ใช่ LLM การแทนที่นี้ทำให้บทเรียนทำซ้ำได้และแสดงให้เห็นว่าส่วนที่น่าสนใจจริงๆ คือ harness มาตลอด สัญญาเดิมยังคงเหมือนเดิมทุกประการ โมเดลจริงสามารถเสียบเข้าที่ policy seam ได้

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 19 · 25 (verification gates), Phase 19 · 26 (sandbox), Phase 19 · 27 (eval harness), Phase 19 · 28 (observability), Phase 14 · 38 (verification gates), Phase 14 · 41 (workbench for real repos), Phase 14 · 42 (agent workbench capstone)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ประกอบ gate chain, sandbox, eval harness และ span builder ให้เป็น agent loop เดียว
- เขียน deterministic policy ที่ใช้ read_file, run_tests และ write_file เพื่อแก้บั๊กของ fixture
- บังคับใช้ global step budget และ observation token budget ตลอดการรันแบบ end-to-end
- ส่ง OTel GenAI trace ที่ครบถ้วนและ Prometheus metrics สำหรับการรันทั้งหมด
- ตรวจสอบว่าเอเจนต์แก้ fixture ได้ในน้อยกว่า 12 step และไม่มี gate trip บน legal tool เลย

## ปัญหา (The Problem)

เดโมของเอเจนต์ส่วนใหญ่ทำงานแยกกัน คือ sandbox ตัวเดียว eval harness ตัวเดียว หรือ span emitter ตัวเดียว ซึ่งดูใช้ได้ดี แต่เมื่อนำมารวมกันรอยต่อจะเริ่มแสดงปัญหา

gate chain ตอบ ALLOW แต่ sandbox ปฏิเสธด้วยเหตุผลที่ chain คาดไม่ถึง eval harness บันทึกว่าผ่าน แต่ OTel span ระบุว่า gate ปฏิเสธ tool ที่เอเจนต์อ้างว่าใช้ไป ตัวนับของ Prometheus ถูกเพิ่มสองครั้งทั้งที่ควรเพิ่มครั้งเดียว งบประมาณ observation ถูกเกิน แต่เอเจนต์ยังทำงานต่อ เพราะงบประมาณถูกติดตามใน chain และ sandbox ไม่รู้เรื่องนี้

บทเรียนนี้คือ integration test ของทั้ง track เอเจนต์ต้องทำหกอย่างตามลำดับ ได้แก่ อ่านโปรเจกต์ รันเทสต์ ระบุบั๊กจากข้อความที่เทสต์ล้มเหลว เขียนการแก้ไข รันเทสต์อีกครั้ง และหยุด ทุก operation ต้องผ่าน gate chain ทุกการรัน tool ต้องผ่าน sandbox และทุก step ถูกครอบด้วย span สุดท้าย eval harness จะให้คะแนนทั้งการรัน

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Repo[Repo fixture<br/>src/fizz.py buggy<br/>tests/test_fizz.py] --> Harness
  Policy[Policy<br/>deterministic stand-in<br/>for the model] -->|tool call| Harness
  Harness[Harness<br/>gate chain / sandbox<br/>span builder / observation ledger] -->|observation| Policy
  Harness --> Out[EvalReport + JSONL<br/>+ Prometheus exposition]
```

policy ของเอเจนต์คือ state machine มีห้า state

`SURVEY`: เอเจนต์อ่านรายการไฟล์ของโปรเจกต์ state ถัดไปคือ RUN_TESTS

`RUN_TESTS`: เอเจนต์รันคำสั่งเทสต์ ถ้าเทสต์ผ่าน state machine จะหยุดด้วยสถานะ success มิเช่นนั้น state ถัดไปคือ INSPECT

`INSPECT`: เอเจนต์อ่านไฟล์ซอร์สที่ล้มเหลว state ถัดไปคือ FIX

`FIX`: เอเจนต์เขียนไฟล์ที่แก้ไขแล้ว state ถัดไปคือ VERIFY

`VERIFY`: เอเจนต์รันคำสั่งเทสต์อีกครั้ง ถ้าเทสต์ผ่านให้หยุดด้วย success มิเช่นนั้นให้หยุดด้วย failure

แต่ละ state สอดคล้องกับ tool call หนึ่งครั้ง และแต่ละ tool call ต้องผ่าน gate chain หาก tool call ถูกปฏิเสธ เอเจนต์จะรายงานการปฏิเสธนั้นใน trace แล้วหยุดทำงาน

บั๊กของ fixture คือ off-by-one ใน `fizz.py` deterministic policy ตรวจจับบั๊กจากข้อความที่เทสต์ล้มเหลวด้วย regex แล้วส่งไฟล์ที่แก้ไขแล้วออกมา การเปลี่ยน policy เป็น LLM ไม่ได้เปลี่ยนสัญญาของ harness

```figure
cg-harness-weave
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
  Policy -->|step| Dispatcher[StepDispatcher]
  Dispatcher --> Gate[GateChain.evaluate]
  Gate -->|ALLOW| Sandbox
  Gate -->|DENY| Refuse[refuse note]
  Sandbox --> Obs[Observation<br/>append to ledger]
  Obs --> Span
  Refuse --> SpanErr[Span ERROR]
  Span --> Back[back to Policy]
  SpanErr --> Back
  Back --> Policy
```

บทเรียนนี้เป็นอิสระในตัวเอง primitive จากบทเรียนก่อนหน้าแต่ละตัวถูกเขียนใหม่ในขนาดขั้นต่ำใน `main.py` (gate, sandbox, ledger, span) เพื่อให้บทเรียนรันได้โดยไม่ต้อง import โมดูลอื่นในชุดเดียวกัน ชื่อทั้งหมดตรงกับบทเรียนที่ 25-28 ทุกประการ เพื่อให้การเชื่อมโยงเชิงแนวคิดชัดเจน

## สิ่งที่คุณจะสร้าง (What you will build)

`main.py` ประกอบด้วย:

1. primitive ขั้นต่ำของ harness โดยใช้ชื่อเดียวกับบทเรียนที่ 25-28: `GateChain`, `Sandbox`, `ObservationLedger`, `SpanBuilder`, `MetricsRegistry`
2. คลาส `CodingAgentPolicy`: state machine ที่มีห้า state
3. ฟังก์ชันช่วย `Repo`: เตรียม scratch dir พร้อม fixture ที่มีบั๊กที่แนบมา
4. คลาส `AgentRun`: ขับเคลื่อน policy ส่งคำสั่งผ่าน harness และคืนค่า `AgentRunReport`
5. fixture ที่แนบมา (`fixture_repo/`) ประกอบด้วย src/fizz.py, tests/test_fizz.py และโฟลเดอร์ expected/ สำหรับ eval harness
6. เดโม: รัน policy แบบ end-to-end พิมพ์ trace ทีละ step ตรวจสอบว่าผ่าน แล้วพิมพ์ metrics

fixture ที่แนบมามีโครงสร้างเดียวกับโครงสร้างของ task ในบทที่ 27 คือมีไฟล์บั๊กและไฟล์เทสต์ ข้อความที่เทสต์ล้มเหลวมีข้อมูลเพียงพอให้ deterministic policy ระบุการแก้ไขได้ LLM จริงจะทำงานเดียวกันนี้ได้ช้ากว่าและมีความจำที่กว้างกว่า แต่จะไม่เปลี่ยนความคาดหวังของ harness

## ทำไม policy จึงไม่ใช่ LLM (Why the policy is not an LLM)

LLM จริงต้องใช้ API key การเรียกผ่านเครือข่าย และความสุ่มที่ตรวจสอบไม่ได้ ส่วนที่บทเรียนนี้ให้ความสำคัญคือ harness การใช้ deterministic policy ทำให้บทเรียนรันได้บนแล็ปท็อปของนักพัฒนาทุกเครื่องโดยไม่มี dependency ภายนอก และทำให้ test suite ยืนยันจำนวน step ที่แน่นอนได้

policy ของบทเรียนเป็นส่วนย่อยที่เคร่งครัดของสิ่งที่เอเจนต์ LLM ทำ policy อ่าน repo เห็นเทสต์ที่ล้มเหลว ระบุบรรทัดที่มีปัญหา และส่งการแก้ไขออกมา เอเจนต์ LLM ผ่าน loop เดียวกันด้วยสัญญา harness เดียวกัน งานบันทึกข้อมูลจึงเหมือนกันทุกประการ

## เดโมยืนยันอะไรบ้าง (What the demo asserts)

เดโมแบบ end-to-end ยืนยันห้าข้อตอนจบการทำงาน และ test suite ยืนยันซ้ำด้วยโปรแกรม

policy แก้ fixture ได้ในน้อยกว่า 12 step

งบประมาณ observation ไม่เคยถูกเกิน

ไม่มีการปฏิเสธจาก gate เกิดขึ้นกับ legal tool (เอเจนต์ไม่เคยสร้างชื่อ tool ที่ถูกปฏิเสธขึ้นมาเอง)

ทุก step มี span ที่สอดคล้องกันใน traces.jsonl

ผลลัพธ์ Prometheus exposition มีรายการ `tools_called_total{tool="read_file"}` และ histogram `tool_latency_ms`

## บทเรียนนี้เชื่อมโยงกับ Track A อย่างไร (How this composes with the rest of Track A)

บทเรียนนี้คือส่วนที่รวมทุกอย่างเข้าด้วยกัน บทเรียนที่ 25 เขียน gate chain บทเรียนที่ 26 เขียน sandbox บทเรียนที่ 27 เขียน eval harness และบทเรียนที่ 28 เขียน observability บทเรียนที่ 29 พิสูจน์ว่าทั้งหมดทำงานร่วมกันเป็นระบบ harness ของเอเจนต์จริงสามารถต่อยอดจากจุดนี้ได้ โดยเปลี่ยน deterministic policy เป็นโมเดล เปลี่ยน fixture ที่แนบมาเป็นงานบน repo จริง และเปลี่ยน JSONL exporter เป็น OTLP

## การรันบทเรียน (Running it)

```bash
cd phases/19-capstone-projects/29-end-to-end-coding-task-demo
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

เดโมพิมพ์ trace ราย step รายงานผลการประเมินสุดท้ายจาก eval และ Prometheus exposition โค้ดออกเป็นศูนย์ เทสต์ครอบคลุมการเปลี่ยนสถานะของ policy การปฏิเสธจาก gate กับ tool call สังเคราะห์ การรันแบบ end-to-end บน fixture ที่แนบมา และ invariant ของ step budget
