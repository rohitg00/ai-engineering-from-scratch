# การสาธิต Research แบบ End-to-End (End-to-End Research Demo)

> การสาธิตคือจุดที่ทุกสัญญาที่คุณเขียนไว้ก่อนหน้านี้ต้องทำงานร่วมกันได้ หากมีสัญญาใดรั่ว การสาธิตจะเป็นบทเรียนที่จับได้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 50-53
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เชื่อมลูป auto-research ตั้งแต่ต้นจนจบ: hypothesis seed, experiment runner, scheduler, critic loop, paper writer
- ประกอบ primitive จากบทเรียน Track D ทั้งสี่บทก่อนหน้าผ่าน import ของ Python แบบธรรมดา ไม่ใช้ framework
- รันลูปจนหยุดได้เองและส่งออกรายงานการสาธิตฉบับเดียวที่แสดง output ของทุก stage
- ทำให้การสาธิตเป็น deterministic เพื่อให้ test suite ยืนยันรูปร่างสุดท้ายได้
- แสดง failure mode ที่ชัดเจนเมื่อสัญญาของ stage ใดก็ตานพัง เพื่อไม่ให้ stage ถัดไปรันด้วย input ที่พัง

```figure
ch-research-pipeline
```

## สิ่งที่ประกอบกันที่นี่ (What composes here)

```mermaid
flowchart LR
    Seed[Seed hypotheses] --> Sched[Iteration scheduler]
    Sched --> Exp[Experiment runner]
    Exp --> Bus[Result bus]
    Bus --> Sched
    Bus --> Trig[Paper trigger]
    Trig --> Pick[Best result picker]
    Pick --> Critic[Critic loop]
    Critic --> Writer[Paper writer]
    Writer --> Report[Demo report]
```

มีหกstage Seed คือรายการ hypothesis สามข้อ scheduler รัน experiment หกรายการข้ามสาม slot ที่ทำงานขนานกัน bus รายงาน paper trigger หนึ่งรายการขึ้นไป picker เลือกผลลัพธ์ที่ดีที่สุดเพียงหนึ่งรายการ critic loop วนปรับ draft ที่สร้างจากผลลัพธ์นั้น และ paper writer ส่งออก LaTeX, BibTeX และ manifest ฉบับสุดท้าย

## ทำไมต้อง import ไม่ใช่ copy (Why import, not copy)

บทเรียนก่อนหน้าแต่ละบทมาพร้อม `main.py` ที่มี dataclass และฟังก์ชันสาธารณะ การสาธิตจะ import สิ่งเหล่านี้โดยปรับ `sys.path` ไปยังโฟลเดอร์แม่ของแต่ละบทเรียน นี่ไม่ใช่การเชื่อมต่อ framework แต่เป็น import แบบเดียวกับที่ไฟล์ test ในบทเรียนก่อนหน้าใช้อยู่แล้ว

```mermaid
flowchart TB
    Demo[57: end-to-end demo] --> A[54: PaperWriter]
    Demo --> B[55: CriticLoop]
    Demo --> C[56: IterationScheduler]
    Demo --> Inline[Inline stub: seed and runner]
```

inline stub ทำหน้าที่แทนบทเรียนที่ห้าสิบถึงห้าสิบสาม ได้แก่ตัวสร้าง seed hypothesis ขนาดเล็กและ reward function แบบ synchronous ผู้ใช้สามารถแทนที่ inline stub ด้วย primitive จริงจากบทเรียนเหล่านั้นได้ โดยปรับ import สองบรรทัด

## การรับประกัน determinism (Determinism guarantees)

การสาธิตเป็น deterministic โดยโครงสร้าง experiment runner ใช้ numpy ที่กำหนด seed ไว้ reviser ของ critic loop ไล่ผ่านมิติที่กำหนดไว้ตายตัวตามลำดับที่ตายตัว prose generator ของ paper writer คือตัวที่ mock ไว้จากบทเรียนที่ห้าสิบสี่ UCB picker ของ scheduler ตัดสินเสมอตามลำดับการวนซ้ำ ไม่ใช่การสุ่มเลือก

หาก seed เดียวกัน การสาธิตจะส่งออกรายงานเดียวกัน test ยืนยันคุณสมบัตินี้โดยรันการสาธิตสองครั้งแล้วเปรียบเทียบ manifest

## รูปร่างของรายงานการสาธิต (The demo report shape)

```mermaid
flowchart TB
    Rep[DemoReport] --> Sch[scheduler_report]
    Rep --> Pick[best_branch and best_reward]
    Rep --> Cri[critic_result]
    Rep --> Pap[paper_manifest]
    Rep --> Term[stop_reason]
```

แต่ละฟิลด์มาจาก stage ต้นทางโดยตรง การสาธิตไม่แปลง output ใดเลย แค่ประกอบเข้าด้วยกัน และนั่นคือสิ่งที่การสาธิตต้องทดสอบ

## การจัดการ failure mode (Failure mode handling)

แต่ละ stage จะสำเร็จหรือโยน typed error

```text
Scheduler ........ returns SchedulerReport with stop_reason
                   in {queue_empty, max_experiments, deadline}
Best-result pick . raises NoTriggerError if no paper trigger fired
Critic loop ...... returns LoopResult with status converged or stopped
Paper writer ..... raises PaperValidationError on contract break
```

หาก stage ใดล้มเหลว การสาธิตจะหยุดทันทีด้วย typed exception test ยืนยันสัญญานี้: `test_no_triggers_raises_typed_error` และ `test_best_picker_raises_when_no_triggers` ตรวจว่า picker โยน `NoTriggerError` / `BestResultError` เมื่อไม่มี branch ใดเรียก trigger และ writer จะไม่ถูกเรียกเลย

## picker ผลลัพธ์ที่ดีที่สุด (The best-result picker)

scheduler ส่ง paper trigger ออกมาตาม branch picker เลือก branch ที่มี mean reward สูงที่สุดจากทุก trigger หากคะแนนเท่ากัน จะตัดสินตามลำดับตัวอักษรของ branch id เพื่อให้การสาธิตเป็น deterministic picker เป็นฟังก์ชัน pure ขนาดเล็ก และ test ยืนยันมันด้วย scheduler report ที่กำหนดตายตัว

## เชื่อม critic loop (Wiring the critic loop)

critic loop ในบทเรียนที่ห้าสิบห้าทำงานกับ `MiniPaper` การสาธิตสร้าง `MiniPaper` จาก branch ที่ถูกเลือก โดยใส่ branch id ลงใน abstract, เติมสองส่วน (Introduction และ Results) และตั้งค่า `originality_tag` จาก mean reward ของ branch (สูงถ้า `>= 0.8`, กลางถ้า `>= 0.6`, ต่ำในกรณีอื่น)

จากนั้น reviser จะวนปรับ draft จนลู่เข้า output จะถูกส่งเข้า paper writer

## เชื่อม paper writer (Wiring the paper writer)

paper writer ในบทเรียนที่ห้าสิบสี่ทำงานกับโครงสร้าง `Paper` เต็มรูปแบบที่มี figure และ bibliography การสาธิตยกระดับ `MiniPaper` ที่ลู่เข้าแล้วผ่าน `mini_to_full_paper` ซึ่งแนบ figure หนึ่งรูปสำหรับ branch ที่ถูกเลือก และ bibliography สังเคราะห์ขนาดเล็กที่สร้างจากการรวม cite key ที่ critic เสนอ ทุก cite ที่การสาธิตเพิ่มจะถูกเพิ่มลงในรายการ bibliography ด้วย เพื่อให้การตรวจสอบผ่าน

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` กำหนด `BestResultError`, `NoTriggerError`, `DemoReport`, `pick_best_branch`, `build_mini_paper`, `mini_to_full_paper` และ `run_demo` การ import ที่ด้านบนปรับ `sys.path` เพียงครั้งเดียวและดึง `PaperWriter`, `CriticLoop` และ `IterationScheduler` จากบทเรียนของแต่ละตัว

`code/tests/test_e2e.py` ครอบคลุม: การสาธิตรันจนจบและส่งรายงานที่มีห้าฟิลด์ครบถ้วน, determinism ข้ามสองการรัน, NoTriggerError เมื่อไม่มี branch ใดข้าม threshold, PaperValidationError เมื่อสัญญาของ writer พัง, paper manifest มี figure ของ branch ที่ถูกเลือก และ stop reason ของ scheduler เป็นหนึ่งในค่าที่คาดไว้

## ไปต่ออีกขั้น (Going further)

มีสามส่วนขยายที่น่าเชื่อมต่อเมื่อการสาธิตผ่านแล้ว ประการแรก state ถาวร: ผลลัพธ์ของแต่ละ stage เขียนลง JSON store ขนาดเล็ก เพื่อให้รีสตาร์ตแล้วทำงานต่อได้โดยไม่ต้องรัน stage ที่ราคาถูกซ้ำ ประการที่สอง dashboard: trace event จาก scheduler และ critic loop แสดงเป็น timeline เดียว ประการที่สาม การเรียก model จริง: แทนที่ prose generator ที่ mock และ critic แบบ deterministic ด้วยตัวที่ขับเคลื่อนด้วย model การเชื่อมต่อจะไม่เปลี่ยน

หน้าที่ของการสาธิตคือพิสูจน์ว่าการประกอบคือสถาปัตยกรรม บทเรียนห้าบท import สี่รายการ รายงานหนึ่งฉบับ ครั้งต่อไปที่คุณเพิ่ม stage การเชื่อมต่อจะเพิ่มขึ้นพอดีหนึ่งบรรทัด
