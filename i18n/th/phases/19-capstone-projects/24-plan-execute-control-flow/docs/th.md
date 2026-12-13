# แผนการทำงาน Plan-Execute Control Flow

> แผนที่รับมือกับความล้มเหลวไม่ได้ก็เป็นแค่สคริปต์ สคริปต์ที่วางแผนใหม่ได้จึงจะเป็นเอเจนต์ เขียน replanner ก่อนเป็นอันดับแรก

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 lessons 01-07, Phase 14 lesson 01
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- แทนแผนเป็นลิสต์ลำดับของ step ที่มีชนิดกำกับ เพื่อให้ executor สามารถให้เหตุผลเกี่ยวกับความคืบหน้าและผลลัพธ์ได้
- รัน step ตามลำดับ พร้อมการส่งต่อความล้มเหลวกลับไปยัง planner ที่ควบคุมได้
- วางแผนใหม่จาก cursor ปัจจุบัน โดยใส่ error ก่อนหน้าไว้ใน context เพื่อให้แผนถัดไปมีข้อมูลประกอบ
- ส่ง plan diff ออกมาในทุกการแก้ไขแผน เพื่อให้ tracer หรือ UI ปลายทางแสดงได้ว่าทำไมแผนจึงเปลี่ยน
- บังคับใช้งบประมาณสองส่วน ได้แก่เพดานจำนวน step และเพดานจำนวนการวางแผนใหม่ ซึ่งเป็นขีดจำกัดตายตัว

```figure
cg-plan-replan
```

## Plan และ execute ไม่ใช่ chain-of-thought (Plan and execute, not chain-of-thought)

เอเจนต์แบบ chain-of-thought จะสร้าง token ออกมาแล้วปล่อยให้ loop เดาเอาว่า tool call จบตรงไหน ส่วนเอเจนต์แบบ plan-and-execute จะสร้างแผนที่มีโครงสร้างก่อน แล้วค่อยรันแต่ละ step อย่างกำหนดผลได้แน่นอน แผนคือข้อมูลที่ harness สามารถตรวจสอบได้ ส่วนการ execute คือ harness ที่นำข้อมูลนั้นไปผ่าน dispatcher

มีสองส่วนหลัก planner ที่สร้างแผน และ executor ที่รันแผน งานที่น่าสนใจคือสิ่งที่เกิดขึ้นเมื่อ executor เจอความล้มเหลว มีสามทางเลือก:

```text
1. Abort         (return failed, surface the error)
2. Skip          (mark step failed, continue with the rest)
3. Replan        (hand the error to the planner, get a new plan from the cursor)
```

การวางแผนใหม่คือสิ่งที่เปลี่ยนสคริปต์ให้เป็นเอเจนต์

## โครงสร้างของ Step (The Step shape)

```text
Step
  id              : int           (monotonic within a plan revision)
  tool_name       : str
  args            : dict
  expected_outcome: str           (planner's stated success condition)
  result          : Any | None
  error           : str | None
```

`expected_outcome` คือประโยคสั้น ๆ ที่ planner ส่งมาพร้อมกับ step มันไม่ได้ถูกบังคับใช้โดย executor มีไว้เพื่อสองจุดประสงค์ คือ replanner อ่านเมื่อต้องแก้ไขแผน และ event stream ส่งออกไปด้วยเพื่อให้ tracer แสดงได้ว่า "step นี้ควรจะทำ X"

## โครงสร้างของ Planner (The planner shape)

```python
def planner(goal: str, history: list[Step], last_error: str | None) -> list[Step]:
    ...
```

เป็นฟังก์ชันบริสุทธิ์ `goal` คือเป้าหมายของผู้ใช้ `history` คือ step ที่รันไปแล้ว (พร้อมผลลัพธ์และ error ที่กรอกไว้แล้ว) `last_error` เป็น None ในการเรียกครั้งแรก และเป็นข้อความ failure ล่าสุดในทุกการเรียกถัดมา planner จะคืนแผนถัดไปที่เริ่มจาก cursor

planner ไม่รู้จัก executor ไม่รู้จัก retry และไม่รู้จัก timeout มันสร้างแผนเท่านั้น แค่นั้นเอง

## Executor (The executor)

executor เป็น state machine ขนาดเล็ก แต่ละ step จะวิ่งผ่าน dispatcher ผลลัพธ์มีได้สามแบบ คือ สำเร็จ ล้มเหลวที่วางแผนใหม่ได้ และล้มเหลวร้ายแรง ความล้มเหลวที่วางแผนใหม่ได้จะส่งกลับไปที่ planner ส่วนความล้มเหลวร้ายแรง (งบประมาณเกิน หรือชนเพดานการวางแผนใหม่) จะคืนผลลัพธ์ session เป็น `FAILED`

```mermaid
stateDiagram-v2
    [*] --> EXEC
    EXEC --> NEXT: success
    NEXT --> EXEC: n+1 < len(plan)
    NEXT --> DONE: n+1 == len(plan)
    EXEC --> REPLAN: failure
    REPLAN --> EXEC: new plan, replans_used < max_replans
    REPLAN --> FAILED: replans_used >= max_replans
    FAILED --> [*]
    DONE --> [*]
```

## Plan diff เมื่อมีการแก้ไข (Plan diffs on revision)

เมื่อ planner คืนแผนใหม่หลังจากเกิดความล้มเหลว executor จะส่ง event `plan.diff` ที่มีสามฟิลด์

```text
removed: list of step ids that were in the old plan and are not in the new
added  : list of step ids in the new plan that were not in the old
revised: list of step ids whose tool_name or args changed
```

tracer หรือ UI สามารถแสดงผลนี้โดยขีดฆ่า step ที่ถูกเอาออก และเน้นสีให้ step ที่ถูกเพิ่มเข้ามา ประเด็นสำคัญไม่ใช่รูปแบบของ diff แต่คือการแก้ไขแผนต้องเป็น event ที่มองเห็นได้ ไม่ใช่การเขียนทับแบบเงียบ ๆ

## งบประมาณสองส่วน ทั้งสองบังคับใช้เด็ดขาด (Two budgets, both hard)

`max_steps` จำกัดจำนวนการรัน step ทั้งหมดตลอด session รวมถึงการวางแผนใหม่ ค่าเริ่มต้นคือสิบสอง และการรันที่ล้มเหลวก็นับด้วย แผนห้า step ที่ล้มเหลวที่ step สุดท้ายจะใช้งบไปห้าครั้งแล้ว ถ้าแต่ละการวางแผนใหม่ลองรัน step นั้นอีกครั้งและเพิ่มอีกสาม step ใหม่ และ step สุดท้ายของการแก้ไขรอบแรกล้มเหลวอีก นับรวมจะได้เก้า และการแก้ไขรอบที่สองต้องใช้อีกสี่ครั้ง รวมเป็นสิบสาม executor จะรันครั้งที่สิบสอง และปฏิเสธครั้งที่สิบสาม แล้วคืนค่า FAILED พร้อมเหตุผล `step_budget`

`max_replans` จำกัดจำนวนครั้งที่ planner ถูกเรียกหลังจากแผนแรก ค่าเริ่มต้นคือห้า นี่คือขีดจำกัดที่สำคัญกว่า planner ที่คืนแผนที่พังแบบเดิมห้าครั้งติดกันจะวนลูปไปเรื่อย ๆ จนกว่างบ step จะหยุดมัน การจำกัดจำนวนการวางแผนใหม่ทำให้ความล้มเหลวเกิดเร็วขึ้น และเหตุผลชัดเจนขึ้น

## Deterministic planner ในบทเรียนนี้ (The deterministic planner in this lesson)

ในบทเรียนนี้เราจะไม่เรียกโมเดล บทเรียนมาพร้อม deterministic planner ที่เลือกแผนจาก `last_error`

```text
last_error is None    -> emit a four-step plan
last_error matches X  -> emit a three-step plan that routes around X
last_error matches Y  -> emit a two-step plan that gives up gracefully
otherwise             -> return [] (signals nothing to replan)
```

สิ่งนี้เพียงพอสำหรับทดสอบพฤติกรรมของ executor ในทุก transition path ได้แก่ สำเร็จ, วางแผนใหม่หนึ่งครั้ง, วางแผนใหม่สองครั้ง, วางแผนใหม่จนหมดโควตา และงบ step หมด

## โครงสร้างผลลัพธ์ (Result shape)

```text
SessionResult
  status      : "completed" | "failed"
  reason      : str     ("goal_met" | "step_budget" | "replan_budget" | "no_plan")
  history     : list[Step]
  revisions   : list[PlanDiff]
  events      : list[Event]
```

harness loop จากบทเรียนที่ยี่สิบสามารถอ่านค่านี้ได้โดยตรง dispatcher จากบทเรียนที่ยี่สิบสามคือสิ่งที่รันแต่ละ step registry จากบทเรียนที่ยี่สิบเอ็ดตรวจสอบ args ของแต่ละ step และ transport จากบทเรียนที่ยี่สิบสองจะส่ง flow ทั้งหมดนี้ผ่าน JSON-RPC ไปยัง model client

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` นิยาม `PlanExecuteAgent`, `Step`, `PlanDiff`, `SessionResult` และ deterministic planner executor เป็นเมธอด `run(goal)` เดียวที่คืนค่า `SessionResult` plan diff คำนวณโดยเปรียบเทียบ step id และทูเพิล `(tool_name, args)`

`code/tests/test_agent.py` ครอบคลุมการทำงานเชิงเส้นที่สำเร็จ, ความล้มเหลวกลางแผนที่วางแผนใหม่หนึ่งครั้ง, การวางแผนใหม่จนหมดโควตาที่คืนค่า `failed:replan_budget`, การใช้งบ step หมด และรูปแบบ event ของ plan diff

## ไปต่อ (Going further)

มีสองส่วนขยายที่คุณจะอยากเพิ่มเมื่อเชื่อมต่อกับโมเดลจริง ประการแรกคือการแคช partial plan เมื่อแผนสำเร็จสามใน sáu step แรกแล้วล้มเหลว คุณคงไม่อยากรันสามขั้นแรกซ้ำ executor เก็บประวัติไว้อยู่แล้ว planner เพียงแค่ต้องอ่านมัน ประการที่สองคือ parallel branch executor ปัจจุบันทำงานตามลำดับอย่างเคร่งครัด planner ที่ส่ง branch อิสระออกมา (`gather_step` แทน `next_step`) สามารถรัน tool call สองตัวพร้อมกันผ่าน dispatcher ได้

ทั้งสองอย่างเพิ่มความซับซ้อนจริง และทั้งสองจะเพิ่มได้ง่ายกว่าเมื่อ executor แบบเชิงเส้นนิ่งแล้ว นั่นคือสิ่งที่บทเรียนนี้ทำ
