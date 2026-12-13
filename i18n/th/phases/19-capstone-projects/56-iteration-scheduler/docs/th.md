# ตัวจัดตารางการวนซ้ำ (Iteration Scheduler)

> ลูปการวิจัยที่ไม่มี scheduler ก็ไม่ต่างจากคิวที่หลงคิดไปเอง scheduler คือจุดที่ลูปตัดสินใจว่าจะหยุดสำรวจอะไร และการตัดสินใจนั้นคือเกมทั้งหมด

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 50-53
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- จำลองกระบวนการวิจัยเป็นคิว hypothesis ที่ป้อนเข้าสู่ experiment slot ที่ทำงานขนานกัน โดยผลลัพธ์จากแต่ละ slot จะไหลกลับมารวมกัน
- รัน experiment หลายตัวพร้อมกันด้วย asyncio เพื่อให้ scheduler ทำให้ทุก slot มีงานอยู่ตลอดเวลา
- ให้คะแนนแต่ละ branch ของ hypothesis ด้วย UCB เพื่อให้ scheduler ตัด branch ที่ให้ผลน้อยออกได้ โดยไม่ต้องหยุดการสำรวจ
- กระจายผลที่เสร็จแล้วไปยังขั้นเขียนบทความและขั้นใส่คิวใหม่ เพื่อให้ branch ที่ให้ผลสูงสร้าง hypothesis ต่อเนื่องขึ้นมาได้
- แสดง trace ของแต่ละรอบ พร้อมคะแนนของ branch การใช้งานของ slot และการตัดสินใจ pruning

```figure
ch-ucb-scheduler
```

## ทำไมต้องใช้ scheduler ไม่ใช่ worklist (Why a scheduler, not a worklist)

worklist แบบแบนจะรันงานตามลำดับที่ส่งเข้ามา ซึ่งใช้ได้ดีเมื่อแต่ละงานเป็นอิสระต่อกัน แต่การวิจัยไม่ได้เป็นอิสระ: ผลที่ได้จาก experiment ที่สามจะเปลี่ยนลำดับความสำคัญของ experiment ที่สี่และห้า scheduler ที่อ่านผลลัพธ์ที่รวมกลับมาและจัดลำดับคิวใหม่ จะได้งานที่มีประโยชน์มากขึ้นต่อหน่วยการคำนวณ

จุดที่น่าสนใจในการออกแบบคือกฎการให้คะแนน scorer แบบ greedy จะเลือกตัวนำอยู่เสมอและไม่สำรวจเลย ส่วน scorer แบบ uniform ไม่เคยใช้ประโยชน์จากสิ่งที่รู้แล้วเลย UCB (upper confidence bound) เป็นทางสายกลาง: ใช้ประโยชน์จากตัวนำ พร้อมกับสงวนกำลังไว้ให้ branch ที่ถูกลองน้อยกว่า

## รูปร่างของระบบ (The system shape)

```mermaid
flowchart LR
    Queue[Hypothesis queue] --> Sched[Scheduler]
    Sched --> Slot1[Slot 1]
    Sched --> Slot2[Slot 2]
    Sched --> Slot3[Slot 3]
    Slot1 --> Bus[Result bus]
    Slot2 --> Bus
    Slot3 --> Bus
    Bus --> Score[UCB scorer]
    Score --> Queue
    Bus --> Paper[Paper write fan-out]
```

คิวเก็บ hypothesis ไว้ เมื่อ slot ว่าง scheduler จะเลือก hypothesis ที่มี UCB สูงที่สุด แต่ละ slot รัน experiment แบบ asynchronous experiment ที่เสร็จแล้วจะส่งผลลัพธ์ไปยัง bus bus จะอัปเดตสถิติ UCB ของ branch ต้นทาง และกระจายไปยังขั้นเขียนบทความเมื่อผลของ branch ข้ามเกณฑ์ที่กำหนด

## รูปร่างของ Hypothesis (The Hypothesis shape)

```mermaid
flowchart TB
    Hyp[Hypothesis] --> Id[id]
    Hyp --> Branch[branch id]
    Hyp --> Payload[payload dict]
    Hyp --> Stats[runs and reward sum]
    Stats --> Runs[runs int]
    Stats --> Sum[reward sum float]
```

`branch` คือคีย์สำหรับสถิติ UCB hypothesis หลายตัวอาจใช้ branch เดียวกันได้ (branch คือทิศทางการวิจัย ส่วน hypothesis คือการทดลองหนึ่งครั้งภายในทิศทางนั้น) `runs` คือจำนวน experiment ที่เสร็จแล้วของ branch นั้น `reward_sum` คือ reward สะสม UCB อ่านค่าทั้งสองนี้

## การให้คะแนนด้วย UCB (UCB scoring)

สูตร UCB ที่ใช้ในบทเรียนนี้คือ UCB1 แบบคลาสสิก

```math
\text{ucb}(\text{branch}) = \text{mean\_reward}(\text{branch}) + c \sqrt{ \frac{\ln(\text{total\_runs})}{\text{runs}(\text{branch})} }
```

`total_runs` คือจำนวน experiment ทั้งหมดที่เสร็จแล้วในทุก branch `c` คือน้ำหนักของการสำรวจ บทเรียนนี้ตั้งค่าเริ่มต้นเป็น `sqrt(2)` branch ที่ยังไม่เคยรันเลยจะได้ `+inf` ทำให้ branch ที่ยังไม่ได้ลองถูกจัดตารางก่อนเสมอ branch ที่มี mean reward สูงจะคงคะแนนสูงไว้จนกว่า branch อื่นจะตามทัน ส่วน branch ที่รันมาหลายครั้งแต่ได้ reward ไม่มาก จะถูกแซงโดยทางเลือกที่รันน้อยกว่า

ด่าน pruning แยกต่างหากจาก picker pruning จะตัด branch ออกจากการจัดตารางในอนาคต เมื่อ mean reward ของ branch ต่ำกว่าค่าขั้นต่ำสัมบูรณ์ (ค่าเริ่มต้น `0.2`) หลังจากผ่านการทดลองอย่างน้อย `prune_after_runs` ครั้ง (ค่าเริ่มต้น `3`) ซึ่งช่วยให้คิวมีขนาดจำกัด

## Parallel slot ด้วย asyncio (Parallel slots with asyncio)

scheduler ขับ experiment ด้วย `asyncio.create_task` แต่ละ task รัน experiment runner (เป็น `async def` callable) ซึ่งคืนค่า `Result` main loop รอชุดของ task ที่กำลังทำงานด้วย `asyncio.wait(..., return_when=asyncio.FIRST_COMPLETED)` และเรียกการอัปเดตคะแนนทุกครั้งที่ task เสร็จ

```mermaid
sequenceDiagram
    autonumber
    participant S as Scheduler
    participant Q as Hypothesis queue
    participant R as Experiment runner
    participant T as In-flight tasks
    S->>Q: pop highest UCB
    S->>R: create_task(run(hypothesis))
    R-->>T: Result (task completes)
    S->>T: await wait(FIRST_COMPLETED)
    S->>S: update UCB stats
    S->>Q: re-queue follow-ups
```

มี slot สามตัวทำงานพร้อมกัน main loop จะไม่ค้างรอ experiment เดียว scheduler จะเริ่ม task ใหม่ทันทีที่ slot ว่าง ไปจนกว่าคิวจะว่างและไม่มี task ที่กำลังทำงานอยู่

## Fan-out: ตัวกระตุ้นการเขียนบทความ (Fan-out: paper triggers)

เมื่อ mean reward ของ branch ข้าม `paper_threshold` (ค่าเริ่มต้น `0.7`) และ branch นั้นยังไม่เคยผลิตบทความ scheduler จะกระจายเหตุการณ์ `paper.trigger` ไปยัง output list ในขั้นถัดไป paper writer จากบทเรียนที่ห้าสิบสี่จะหยิบเหตุการณ์นี้ไปใช้ ในบทเรียนนี้ trigger ถูกเก็บไว้เป็น list เพื่อให้ test ตรวจสอบได้

## Fan-out: hypothesis ต่อเนื่อง (Fan-out: follow-up hypotheses)

เมื่อผลที่ให้ yield สูงเข้ามา scheduler สามารถเรียก `expander` ที่ผู้ใช้ระบุ เพื่อสร้าง hypothesis ต่อเนื่องหนึ่งตัวหรือมากกว่าบน branch เดียวกันได้ expander เป็น pure function จาก `Result` ไปยัง `list[Hypothesis]` บทเรียนนี้มี deterministic expander มาให้ ซึ่งสร้าง hypothesis ต่อเนื่องสองตัวสำหรับทุกผลที่ reward เกินเกณฑ์ของบทความ

## งบประมาณ (Budgets)

มีงบประมาณสองส่วนที่ช่วยป้องกันไม่ให้ scheduler วนลูปโดยไม่หยุด

```text
max_experiments    : total count of experiments run across all branches
max_seconds        : wall-clock cap (asyncio time)
```

เมื่อเงื่อนไขใดเงื่อนไขหนึ่งทำงาน scheduler จะหยุดจัดตาราง task ใหม่ รอ task ที่กำลังทำงานให้เสร็จ และคืน trace สุดท้าย trace นี้มี `stop_reason` อยู่ด้วย

## Trace และรายงานสุดท้าย (The Trace and final report)

การตัดสินใจจัดตารางแต่ละครั้ง (pick, dispatch, result, prune, fan-out) จะส่ง event หนึ่งรายการออกมา รายงานสุดท้ายสรุปสถิติของแต่ละ branch จำนวนการรันทั้งหมด เวลา wall-clock รวม และ paper trigger ที่ถูกยิงไป บทเรียนถัดไป ซึ่งเป็น end-to-end demo จะอ่านรายงานนี้เพื่อขับเคลื่อน paper writer

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` กำหนด `Hypothesis`, `Result`, `BranchStats`, `IterationScheduler` และ factory `make_deterministic_runner` ที่คืน asyncio experiment runner ซึ่งมี reward ที่คาดการณ์ได้ runner จะ sleep ตามค่า `delay_ms` ที่กำหนดไว้ (ค่าเริ่มต้น `5ms`) เพื่อให้เห็นการทำงานพร้อมกันได้

`code/tests/test_scheduler.py` ครอบคลุม: UCB เลือก branch ที่ยังไม่ได้ลองก่อน การใช้งาน parallel slot, paper trigger เมื่อข้ามเกณฑ์, branch pruning หลังการทดลองที่ให้ผลน้อย, hypothesis ต่อเนื่องแบบ fan-out และการออกจากลูปเพราะงบประมาณ (ทั้งจำนวน experiment และ wall clock)

## ไปต่อ (Going further)

มีส่วนขยายสามอย่างที่ implementation จริงมักต้องการ ประการแรก สถิติ UCB ที่คงอยู่ข้าม session: สถิติปัจจุบันอยู่ในหน่วยความจำ scheduler จริงควร checkpoint สถิติเหล่านี้ เพื่อให้เมื่อรีสตาร์ทแล้วงบประมาณการสำรวจที่ใช้ไปแล้วยังอยู่ ประการที่สอง multi-objective scoring: แทนที่จะเป็น reward เดียว แต่ละผลลัพธ์จะส่ง vector ออกมา และ UCB กลายเป็น picker แบบ Pareto ประการที่สาม contextual bandits: picker ปรับการตัดสินใจตาม feature ของ hypothesis (ความยาว, ความซับซ้อน) เพื่อให้ hypothesis ที่คล้ายกันใช้การสำรวจร่วมกัน

scheduler คือจุดที่การวิจัยกลายเป็นมากกว่า worklist เมื่อ UCB ถูกเชื่อมต่อและ slot ทำงานขนานกันแล้ว การปรับปรุงอื่นทุกอย่างจะต่อยอดได้จากตรงนี้
