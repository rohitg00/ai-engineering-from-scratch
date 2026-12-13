# เมตริกการประเมินโค้ด (Code Exec Metric)

> โค้ดที่ generate ออกมาจะถูกต้องก็ต่อเมื่อผ่านเทสต์ harness ของ eval ต้องดึงโค้ดออกมา รันโดยไม่ทำให้ host crash และนับ pass-rate ได้อย่างซื่อตรง บทเรียนนี้จะสร้างพื้นผิวนั้นขึ้นมา

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track B foundations, lessons 70 and 71
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning objectives)

- ดึง code block ออกจากผลลัพธ์ generation แบบอิสระ ในรูปแบบที่สอดคล้องกับกฎ post-process จากบทเรียนที่ 70
- รันโค้ดผู้สมัครใน subprocess ที่แยกออกมา พร้อม wall-clock timeout, output cap และ import denylist
- ให้คะแนน task เป็นสัดส่วนของ assertion string ที่ส่งมา ซึ่งผ่านกับโค้ดผู้สมัคร
- คำนวณ pass-at-k สำหรับ task ที่สุ่ม generation หลายชุดจากโมเดลเดียว
- ถือว่า sandbox crash, syntax error และ timeout เป็น fail mode ชั้นหนึ่ง โดยมี exit code ที่แตกต่างกันซึ่ง runner สามารถ log ได้

```figure
sandbox-runner
```

## ทำไมต้องใช้ subprocess ที่แยกออกมา (Why an isolated subprocess)

การ `exec` แบบ inline เป็นความเสี่ยงทั้งด้านความปลอดภัยและความเสถียร `while True: pass` ที่ generate ออกมาจะทำให้ eval ค้างไปตลอดกาล `import shutil; shutil.rmtree('/')` ที่ generate ออกมานั้นร้ายแรงตามที่ชื่อบอกจริง ๆ วิธีแก้คือเปิด Python interpreter ใหม่ทุกครั้งสำหรับโค้ดผู้สมัครแต่ละตัว ส่งโค้ดผ่าน stdin เขียนผลลัพธ์ของ assertion ไปที่ stdout และฆ่า process ถ้ามันทำงานเกินเวลา ส่วน host eval process จะทำงานต่อไปตามปกติ

eval จริงอย่าง HumanEval, MBPP, BigCodeBench และ LiveCodeBench ล้วนใช้ subprocess sandbox บางตัวซ้อน Docker ไว้ด้านบน เราหยุดที่ subprocess ด้วยเหตุผลหนึ่ง คือมันพกพาได้ เป็น stdlib และจับ failure mode ที่สำคัญสำหรับ eval เพื่อการศึกษาได้ การ deploy จริงจะเพิ่ม seccomp, network isolation และ filesystem แบบอ่านอย่างเดียว บทเรียนเรื่องการ hardening ถัดไปอยู่นอกเส้นทางนี้

## โครงสร้างของ task แบบ code-exec (The shape of a code-exec task)

task ประเภท `code_exec` จะเก็บ assertion string ไว้ใน `targets` runner จะดึง fenced code block ออกจาก generation สร้าง test harness ครอบโค้ดนั้น แล้วรันผลลัพธ์

```mermaid
flowchart TD
    A[generation text] -->|extract_code_block| B[code string]
    C[task.targets list of assertions] --> D[build runner script]
    B --> D
    D --> E[spawn python subprocess<br/>timeout, denylist, output cap]
    E -->|stdout JSON| F[per-assertion results]
    E -->|timeout| G[result: timeout]
    E -->|nonzero exit| H[result: error]
    F --> I[score = passed / total]
    G --> I
    H --> I
```

คะแนนคือเศษส่วนใน `[0, 1]` task ที่มี assertion สามข้อและผ่านสองข้อจะได้ 0.667 runner จะคืนรูปแบบเดิมไม่ว่าอะไรจะล้มเหลว โดย subprocess crash จะถูกแมปเป็น error code แบบ normalised ไม่ปล่อยให้ Python traceback ไหลขึ้นไปถึง harness

## denylist (The denylist)

denylist ทำงานบนการ import Before การรันโค้ดผู้สมัคร runner script จะเขียน import ของโมดูลอันตรายใหม่ให้เป็น stub ที่ raise `ImportError("denied")` รายการนี้ถูกออกแบบให้ระมัดระวังโดยตั้งใจ ได้แก่ `os.system`, `subprocess`, `socket`, `requests`, `urllib`, `urllib.request`, `urllib.error`, `urllib.parse`, `ctypes`, `shutil`, `http.client`, `asyncio.subprocess`

เราไม่ได้ทำเป็นว่ามันป้องกันได้ทุกอย่าง โค้ด adversarial ที่ตั้งใจจริงสามารถหลุดออกจาก in-process sandbox ใดก็ได้ใน Python denylist เป็นตัวสำรอง ส่วนตัวควบคุมที่รับน้ำหนักหลักคือ wall-clock timeout กับ output cap

```python
DENIED = {
    "os.system": True,
    "subprocess": True,
    "socket": True,
    "shutil": True,
    "requests": True,
    "urllib": True,
    "ctypes": True,
}
```

เราห่อโค้ดผู้สมัครด้วยการเพิ่ม `import sys` ไว้ด้านหน้า และ guard ที่ monkey-patch `os.system` ให้ raise template เต็มอยู่ใน `main.py`

## wall-clock timeout

ทุก subprocess จะได้งบเวลาเริ่มต้นสามวินาทีแบบ wall-clock runner ใช้ `subprocess.run(..., timeout=t)` ถ้า timeout ทำงาน runner จะจับ `TimeoutExpired` ฆ่า process และบันทึกเหตุผลการจบเป็น `timeout` สำหรับ task นั้น คะแนนของ task นั้นเป็นศูนย์ และ runner จะไปต่อ

timeout คืออาร์กิวเมนต์ `timeout_s` ของ `run_candidate` โดยบทเรียนที่ 75 runner จะตั้งค่านี้หนึ่งครั้งต่อการรันผ่าน `code_exec_timeout_s` unit test ที่ทำงานนานสามารถขอเวลาเพิ่มได้ แต่ `run_candidate` จะจำกัดค่าให้อยู่ระหว่าง 0.1 ถึงสามสิบวินาที เพื่อให้ suite มีขอบเขตที่แน่นอน

## output cap

subprocess อาจ flood stdout จนหน่วยความจำของ host หมด runner จะ stream stdout เข้า buffer และฆ่า child ทันทีที่ยอดรวมสะสมเกิน 256 KB ผลลัพธ์จะถูกบันทึกเป็น `exit_code = error` พร้อม detail string `"output overflow"` เรื่องนี้เกิดขึ้นจริงเมื่อ generation เขียน infinite loop ที่พิมพ์ออกมาโดยไม่ตั้งใจ

## pass-at-k

pass-at-k คือ unbiased estimator ที่ HumanEval และตัวอื่น ๆ ใช้ เมื่อมี `n` sample อิสระต่อ task และ `c` ชุดผ่าน ความน่าจะเป็นที่ sample ขนาด `k` จาก `n` จะมี solution ที่ผ่านอย่างน้อยหนึ่งชุดคือ:

```
pass_at_k(n, c, k) = 1 - C(n - c, k) / C(n, k)
```

เมื่อ `n - c < k` ตัวเศษ `C(n - c, k)` จะเป็นศูนย์ตามธรรมเนียมปกติ (คุณไม่สามารถเลือก `k` ชุดที่ล้มเหลวจากจำนวนที่น้อยกว่า `k` ได้) ดังนั้นค่าจึงเป็น `1` การ implement จัดการ edge case นี้โดยตรง เราเปิดเผย `pass_at_k(n, c, k)` ไว้ให้ leaderboard layer ในบทเรียนที่ 74 ใช้

```mermaid
flowchart LR
    A[task with n=10 samples] --> B[run each sample]
    B --> C[c samples passed]
    C --> D[pass_at_1 = c/n]
    C --> E[pass_at_5 = 1 - C n-c, 5 / C n, 5]
    C --> F[pass_at_10 = 1 if c>0 else 0]
```

## exit code (Exit codes)

runner คืนผลลัพธ์หนึ่งในห้าแบบต่อ task:

- `pass` เมื่อ assertion ผ่านทุกข้อ
- `assertion_fail` เมื่อโค้ดรันได้ แต่มี assertion อย่างน้อยหนึ่งข้อล้มเหลว
- `syntax_error` เมื่อโค้ด import ไม่ได้หรือมี SyntaxError
- `timeout` เมื่อ wall clock หมดเวลา
- `error` สำหรับ crash อื่น ๆ ทั้งหมด รวมถึงการชน denylist และ output overflow (overflow จะแสดงด้วย detail `"output overflow"`)

คะแนนยังคงเป็นเศษส่วน exit code เป็นเพียง metadata บทเรียนถัดไปสามารถตัดสินใจได้ว่าจะนับ timeout เป็นศูนย์หรือเป็นข้อมูลที่หายไป

## บทเรียนนี้ไม่ได้ทำอะไร (What this lesson does not do)

บทเรียนนี้ไม่ได้ให้ sandbox จริงแก่คุณ ไม่ได้รันโค้ดที่ไม่น่าเชื่อถือจากเว็บเปิด และไม่ได้จัดการ task ที่มี state เช่น file I/O หรือ network call สิ่งเหล่านั้นต้องใช้ container หรือ microVM จุดประสงค์ของบทเรียนนี้คือ contract ได้แก่ subprocess ที่แยกออกมา denylist timeout output cap คำศัพท์ exit code ที่สะอาด และคณิตศาสตร์ของ pass-at-k

## วิธีอ่านโค้ด (How to read the code)

`main.py` กำหนด `extract_code`, `run_candidate`, `score_code_exec` และ `pass_at_k` subprocess runner script ถูกสร้างเป็น string แล้วส่งเป็น `-c` ให้ Python interpreter ใหม่ เทสต์ใน `code/tests/test_exec.py` ครอบคลุม exit code ทั้งสี่แบบ รวมถึง pass-at-k ด้วยตัวอย่างที่ทำแล้วในสไตล์ HumanEval

อ่าน `main.py` ตั้งแต่ต้นจนจบ runner template คือชิ้นส่วนที่รับน้ำหนักหลัก จ้องดู assertion loop จนคุณทำนายได้ว่า JSON envelope ที่มันเขียนกลับไปให้ parent process จะมีหน้าตาอย่างไร

## ไปต่อ (Going further)

เมื่อรูปแบบ subprocess ทำงานได้แล้ว ประเด็นถัดไปคือการพกพา Python เวอร์ชันต่าง ๆ จัดการ SIGKILL บน Windows ต่างกัน วิธีแก้ที่สะอาดที่สุดคือใส่ runner ไว้ใน Docker image หลังจากนั้นคือแทนที่ assertion string ด้วยไฟล์ unit test จริง เพื่อให้ eval ตรงกับสิ่งที่ CI ของ production ทำ เมื่อถึงจุดนั้นให้หยุดเรียก assertion string ว่าเป็นเทสต์ เพราะมันเป็นเทสต์ของเล่นที่มี failure mode แบบของเล่น
