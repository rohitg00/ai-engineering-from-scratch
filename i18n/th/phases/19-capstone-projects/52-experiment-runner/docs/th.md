# ตัวรันการทดลอง (Experiment Runner)

> loop จะน่าเชื่อถือได้เท่ากับการวัดผลของมันเท่านั้น สร้าง runner ที่รับ spec แล้วรันใน subprocess แบบ sandbox และส่งออก json metrics blob ที่ evaluator เชื่อถือได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 19 Track A lessons 20-29
**Time:** ~90 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)
- เข้ารหัส experiment เป็น typed spec ที่ runner สามารถ serialise ส่งไปยัง subprocess ได้
- เปิด subprocess พร้อม timeout แบบ wall clock ที่เข้มงวดและ memory cap แบบ soft แล้วแสดงทั้งสองอย่างเป็นเงื่อนไขสิ้นสุด
- เก็บ stdout, stderr และ metrics blob แบบมีโครงสร้างไว้ใน result record เดียว
- สร้างตาราง ablation ที่ไล่ปรับ configuration knob ทีละตัวบน base spec ที่คงที่
- ทำให้ทุกผลลัพธ์เป็น deterministic เมื่อกำหนด seed เพื่อให้ evaluator เห็นตัวเลขเดิมในทุกการรัน

## ทำไมต้องใช้ subprocess (Why a subprocess)

research loop รันโค้ดที่ไม่น่าไว้วางใจ hypothesis มาจาก sampler และ experiment script ก็มาจากเส้นทางเดียวกัน การถือว่าอย่างใดอย่างหนึ่งปลอดภัยเมื่อรันใน process เดียวกันคือการเปิดทางให้เกิดการ crash ที่ล้ม orchestrator ลงไปด้วย subprocess เป็นการแยกส่วนที่ง่ายที่สุดที่ภาษาเตรียมไว้ให้: process แยกต่างหาก address space เป็นอิสระ และมี signal handle ฝั่ง parent

runner ในที่นี้ไม่ได้เขียน sandbox แบบเต็มรูปแบบ ไม่มี cgroup ไม่มี seccomp filter ไม่มี namespace remapping สิ่งที่มีคือ timeout แบบ wall clock, polling loop สำหรับตรวจการเพิ่มขึ้นของหน่วยความจำ และเส้นทาง kill ที่ยุติ process เมื่อเกินขีดจำกัดอย่างใดอย่างหนึ่ง นี่คือ runtime contract ที่ sandbox ซับซ้อนกว่านี้ทุกแบบต่อยอดไป บทเรียนนี้เก็บ contract ให้เล็กพอที่จะอ่านจบในรอบเดียว

## โครงสร้างของ ExperimentSpec (The ExperimentSpec shape)

```text
ExperimentSpec
  spec_id        : str            (stable id, "exp_001")
  hypothesis_id  : int            (link back to the queue from lesson 50)
  script_path    : str            (path to the python script to run)
  config         : dict           (passed to the script as one json arg)
  seed           : int            (deterministic seed for the experiment)
  wall_timeout_s : float          (hard timeout, killed on exceed)
  memory_cap_mb  : int            (soft cap, polled; killed on exceed)
  metric_keys    : list[str]      (which fields the evaluator will read)
```

script อยู่บนดิสก์ runner จะเขียน config ลงในพาธไฟล์ชั่วคราวที่ script อ่าน script ต้องพิมพ์ json หนึ่งบรรทัดบน stdout ที่มี key เป็นซูเปอร์เซตของ `metric_keys` สิ่งอื่นใดบน stdout จะถูกเก็บไว้แต่ metrics parser จะไม่สนใจ

```figure
cg-runner-limits
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
    A[ExperimentSpec] --> B[serialise config to temp file]
    B --> C[spawn subprocess]
    C --> D[stdout / stderr pipes]
    C --> E[wall clock timer]
    C --> F[memory poller]
    E -- exceeded --> K[kill process]
    F -- exceeded --> K
    D --> P[parse final json line]
    K --> R[result with terminal=timeout or oom]
    P --> R[result with metrics]
    R --> O[ExperimentResult]
```

runner เป็นคลาสเดียวที่มีเมธอดหลักเดียว poller เป็น thread เล็ก ๆ ที่ตื่นขึ้นมาหนึ่งครั้งทุก poll interval และอ่านค่าที่เทียบเท่า `psutil` ของ subprocess จาก proc filesystem เมื่อมีให้ใช้ และถอยไปเป็น no op เมื่อแพลตฟอร์มไม่เปิดให้เข้าถึง

## ทำไมต้องใช้ memory cap แบบ soft (Why a soft memory cap)

memory cap แบบ hard ต้องใช้ `resource.setrlimit` และใช้ได้เฉพาะบน POSIX บทเรียนนี้ใช้แนวทางที่พกพาได้: poll ค่า resident set size จากแพลตฟอร์ม แล้ว kill subprocess หากเกิน cap cap นี้เป็นแบบ soft เพราะ poller มีช่วงเวลาที่ไม่เป็นศูนย์ process อาจพุ่งเกิน cap ระหว่างรอบ poll แล้วลดกลับลงมาได้ runner จึงบันทึก RSS สูงสุดที่สังเกตได้ เพื่อให้ evaluator เห็นว่าการรันเฉียดขีดจำกัดแค่ไหน

บนระบบที่ไม่รองรับการตรวจสอบ process poller จะบันทึกคำเตือนหนึ่งครั้งแล้วปิดตัวเอง timeout แบบ wall clock ยังคงใช้งานอยู่ test ของบทเรียนครอบคลุมทั้งสองเส้นทาง

## การเก็บ stdout และ stderr (Capturing stdout and stderr)

runner อ่านทั้งสอง pipe โดยดึงข้อมูลออกให้หมดเมื่อ process จบ stdout จะถูกสแกนทีละบรรทัด บรรทัดสุดท้ายที่ parse เป็น json ได้และมี `metric_keys` ที่จำเป็นครบถ้วนจะถูกใช้เป็น metrics blob บรรทัด json ก่อนหน้าจะถูกเก็บไว้ใน result เป็น `intermediate_metrics` evaluator ใช้ข้อมูลเหล่านี้สร้าง learning curve ได้

stderr ถูกเก็บลงใน result ตามที่ได้รับทุกตัวอักษร runner ไม่เคย raise เมื่อ exit code ไม่เป็นศูนย์ แต่จะบันทึกโค้ดนั้นไว้ใน result แทน exit ที่ไม่เป็นศูนย์ทุกกรณีจะถูกติดป้าย `"crash"` แม้ว่า script จะพิมพ์ metrics ออกมาแล้วก็ตาม เพื่อให้ evaluator ถือว่าการรันที่ไม่สมบูรณ์เป็นความล้มเหลวโดยค่าเริ่มต้น

## ตาราง ablation (Ablation table)

```python
def ablate(base: ExperimentSpec, knob: str, values: list[Any]) -> list[ExperimentSpec]:
    ...
```

เมื่อกำหนด base spec และชื่อ knob ฟังก์ชันตัวช่วยจะคืน spec หนึ่งตัวต่อหนึ่งค่า โดยแทนที่ `config[knob]` แต่ละ spec จะได้ `spec_id` ที่สร้างต่อยอดมา (`f"{base.spec_id}_{knob}_{value}"`) runner มี `AblationRunner` ที่รันทั้งหมดตามลำดับและคืน `AblationTable` ที่ใช้ค่า knob เป็น key

ทำไมต้องปรับ knob ทีละตัว การไล่ค่าแบบ full factorial ขยายตัวแบบเอกซ์โพเนนเชียลและให้ผลลัพธ์ที่ evaluator ตีความไม่ได้ การปรับทีละ knob ให้แกนที่ชัดเจนที่ evaluator นำไป plot ได้ บทเรียนนี้รองรับการไล่ค่าหลาย knob เฉพาะในรูปของ ablation แบบ knob เดียวที่ทำซ้ำ โดยผู้เรียกเป็นผู้ประกอบเข้าด้วยกัน

## Determinism ความเป็นกำหนดได้

ทุก spec มี seed runner ส่ง seed ต่อให้ script ผ่าน config dict (`config["__seed"] = spec.seed`) mock experiment script ใน `code/experiments/` ใช้ seed นี้และให้ metrics ที่เหมือนกันทุกครั้งที่รัน evaluator ในบทเรียนที่ห้าสิบสามพึ่งพาคุณสมบัตินี้ หากไม่มี determinism สิ่งที่ดูเหมือน "regression" อาจเป็นแค่การ initialise ค่าสุ่มต่างกัน

## mock experiment script (The mock experiment script)

บทเรียนนี้มี experiment script หนึ่งตัว: `code/experiments/sparsity_experiment.py` เป็น script จริงที่อ่านไฟล์ config จำลองการเทรนขนาดเล็กด้วยการสุ่มของ numpy แล้วพิมพ์ json metrics blob script รองรับ knob `sleep_s` สำหรับทดสอบ timeout และ knob `allocate_mb` สำหรับทดสอบ memory poller

การจำลองนี้ไม่ได้เทรนอะไรจริง เป็นเพียงการคำนวณเชิงตัวเลขที่เลียนแบบรูปแบบของ training loop ได้แก่ loss curve, perplexity สุดท้าย และเวลาที่ใช้ จุดประสงค์ของบทเรียนคือ runner ไม่ใช่การจำลอง experiment script จริงจะ import โมเดลเข้ามา

## โครงสร้างของ result (Result shape)

```text
ExperimentResult
  spec_id              : str
  hypothesis_id        : int
  exit_code            : int
  terminal             : "ok" | "timeout" | "oom" | "crash"
  wall_time_s          : float
  peak_rss_mb          : float | None
  metrics              : dict
  intermediate_metrics : list[dict]
  stdout_tail          : str
  stderr_tail          : str
```

evaluator อ่าน `metrics` และ `terminal` ก่อน หาก terminal เป็นอย่างอื่นนอกจาก `"ok"` experiment จะนับเป็นการรันที่ล้มเหลวและ verdict ของ evaluator จะถูกกำหนดโดยอัตโนมัติ หากไม่ใช่ metrics จะถูกส่งต่อไปยัง significance test

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` กำหนด `ExperimentSpec`, `ExperimentResult`, `ExperimentRunner`, `AblationRunner` และเดโมแบบ deterministic การจัดการ subprocess อยู่ในคลาสเดียว memory poller เป็น thread เล็ก ๆ ส่วนตัวช่วย ablation เป็นฟังก์ชันเดียว

`code/experiments/sparsity_experiment.py` คือ mock experiment ที่ใช้ใน test อ่านพาธไฟล์ config จาก argv และเขียน json metrics หนึ่งบรรทัดเมื่อทำงานเสร็จ

`code/tests/test_runner.py` ครอบคลุมเส้นทางที่สำเร็จ เส้นทาง timeout เส้นทาง crash ตาราง ablation และการตรวจ determinism ระหว่างการรันสองครั้ง

## ตำแหน่งในภาพรวม (Where this slots in)

บทเรียนที่ห้าสิบสร้าง hypothesis บทเรียนที่ห้าสิบเอ็ดกรองสิ่งที่งานวิจัยเดิมสรุปไว้แล้วออก บทเรียนที่ห้าสิบสองรัน experiment สำหรับสิ่งที่เหลืออยู่ บทเรียนที่ห้าสิบสามอ่านผลลัพธ์ รัน significance test และเขียน verdict ที่ orchestrator เก็บไว้กับ id ของ hypothesis
