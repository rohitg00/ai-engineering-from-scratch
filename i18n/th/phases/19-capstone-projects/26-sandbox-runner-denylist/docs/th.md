# โปรเจกต์ปิดท้าย บทเรียนที่ 26: Sandbox Runner ที่มี Denylist และ Path Jail (Capstone Lesson 26: Sandbox Runner with Denylist and Path Jail)

> verification gate เป็นตัวตัดสินว่า tool call ควรถูกรันหรือไม่ ส่วน sandbox เป็นตัวกำหนดว่าจะเกิดอะไรขึ้นเมื่อมันถูกรัน บทเรียนนี้สร้าง subprocess runner ที่ปฏิเสธ executable อันตราย ปฏิเสธ argv ที่มีรูปแบบอันตราย jail ทุก path ให้อยู่ภายใน project root ตัด output ที่ใหญ่เกินไป และ kill process ที่ค้างเมื่อครบ wall-clock timeout มันคือสองชั้นที่อยู่ระหว่างโมเดลกับระบบปฏิบัติการ

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 19 · 25 (verification gates and observation budget), Phase 14 · 33 (instructions as constraints), Phase 14 · 38 (verification gates)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้างคลาส `Sandbox` ที่ห่อ `subprocess.run` พร้อม timeout, การ capture และการตัดทอน
- ปฏิเสธคำสั่งตามชื่อจาก denylist และตามโครงสร้างจาก argv inspector
- ปฏิเสธ path argument ใดก็ตามที่ resolve ออกไปนอก project root ที่ประกาศไว้
- ปฏิเสธ shell metacharacter เมื่อปิด shell mode
- คืนค่า `SandboxResult` ที่มีโครงสร้าง ซึ่ง observability และ eval harness สามารถนำไปใช้ต่อได้

## ปัญหา (The Problem)

เอเจนต์เขียนโค้ดที่สั่ง shell ได้สามารถติดตั้ง backdoor, ขโมย key, ทำให้ laptop ของ developer พัง และสร้างค่าใช้จ่ายบน cloud ได้มากในเทิร์นเดียว วิธีป้องกันที่ประหยัดที่สุดคือไม่ให้มี shell ตั้งแต่แรก วิธีที่ประหยัดรองลงมาคือ sandbox ที่ปฏิเสธรูปแบบที่ระบุไว้อย่างแม่นยำ

มีความล้มเหลวสามประเภทที่เกิดซ้ำในเทรซของเอเจนต์

ประเภทแรกคือ executable อันตราย โมเดลที่ถูกกดดันให้แก้ปัญหาเรื่อง path จะลองใช้ `sudo`, `chmod -R 777`, `rm -rf`, `mkfs`, `dd` ไม่มีตัวไหนควรอยู่ในการรันของเอเจนต์ denylist จับได้ทั้งตามชื่อและตาม alias

ประเภทที่สองคือ argv tricks โมเดลที่ถูกบอกว่าห้ามใช้ shell จะส่ง attack ผ่าน interpreter: `python3 -c "import os; os.system('rm -rf /')"`, `bash -c '...'`, `node -e '...'`, `perl -e '...'` sandbox ต้องรู้ว่า interpreter ใดก็ตามที่รันด้วย flag แบบ `-c` ก็คือการเรียก shell นั่นเอง เพียงแต่มีขั้นตอนเพิ่มขึ้นมา

ประเภทที่สามคือ path escape โมเดลได้รับคำสั่งให้อ่าน `./src/main.py` แต่กลับไปอ่าน `../../etc/passwd` sandbox จะ jail ทุก path argument โดย resolve ผ่าน `os.path.realpath` แล้วตรวจสอบ prefix

sandbox นี้ไม่ใช่ security boundary ในความหมายของระบบปฏิบัติการ ผู้โจมตีที่ตั้งใจและสามารถรันโค้ดได้ยังคงหลุดออกไปได้ sandbox เป็น guardrail สำหรับช่วงพัฒนา ทำหน้าที่ทำให้ความล้มเหลวที่พบบ่อยเด่นชัดขึ้น และหยุดไม่ให้เอเจนต์สร้างความเสียหายจากความไม่รู้เท่านั้น

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Call[ToolCall<br/>already passed gate chain] --> Run["Sandbox.run()"]
  Run --> S1[1. resolve executable against denylist<br/>rm, sudo, mkfs, ...]
  S1 --> S2[2. inspect argv<br/>interpreter -c, shell metachars when shell=False]
  S2 --> S3[3. resolve path-like arguments<br/>against project_root via realpath]
  S3 --> S4[4. spawn subprocess<br/>capture, wall-clock timeout, env scrub]
  S4 --> S5[5. truncate stdout/stderr to max_output_bytes]
  S5 --> Result[SandboxResult<br/>exit_code, stdout, stderr,<br/>truncated, timed_out, denied, reason]
```

sandbox มีสี่แกนในการปฏิเสธ ได้แก่ name, argv, path และ structure แต่ละแกนเป็น pure function ของการเรียก ยังไม่มี subprocess ถูกสร้างขึ้นในขั้นนี้ subprocess จะถูกสร้างหลังจากทุกแกนผ่านแล้วเท่านั้น

exit code ของ `SandboxResult` ใช้ค่าตามธรรมเนียม: 0 หมายถึงสำเร็จ ค่าที่ไม่ใช่ศูนย์หมายถึงล้มเหลว และมี sentinel code เพิ่มอีกสามค่าสำหรับ denied (-100), timed_out (-101) และ truncated (ใช้ exit code จริง แต่ตั้ง flag ไว้) บทเรียนถัดไปจะอ่านผลลัพธ์ที่มีโครงสร้างนี้แทนการ parse stderr

```figure
cg-path-jail
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart LR
  Harness[AgentHarness<br/>lesson 20-25] -->|call| Sandbox[Sandbox<br/>denylist<br/>path jail<br/>argv inspect<br/>timeout<br/>truncation]
  Sandbox -->|exec| Popen[subprocess.Popen]
  Sandbox --> Result[SandboxResult]
```

denylist คือ frozenset ของ basename ของ executable alias `/bin/rm` และ `/usr/bin/rm` ทั้งหมดจะ resolve ไปยัง basename เดียวกัน argv inspector รู้จักรูปแบบของ interpreter: argv ใดก็ตามที่ argv[0] เป็น interpreter และมี argument ถัดมาที่ขึ้นต้นด้วย `-c` หรือ `-e` จะถูกปฏิเสธ shell metacharacter (`;`, `|`, `&`, `>`, `<`, backtick, `$()`) ทำให้เกิดการปฏิเสธเมื่อการเรียกนั้นไม่ได้ร้องขอ shell อย่างชัดเจน

path jail เป็นส่วนที่ละเอียดอ่อนที่สุด sandbox รับ `project_root` ตอนสร้าง argument ใดก็ตามที่ดูเหมือน path (มี `/` หรือตรงกับไฟล์ที่มีอยู่แล้ว) จะถูก normalize ผ่าน `os.path.realpath` แล้วตรวจสอบกับ realpath ของ project root หาก target ที่ resolve แล้วไม่อยู่ภายใต้ root จะถูกปฏิเสธ ความพยายาม escape ผ่าน symlink (symlink ภายใน project root ที่ชี้ไปข้างนอก) จะถูกบล็อกโดยการตรวจ realpath ไม่ใช่ path ตามตัวอักษร

## สิ่งที่คุณจะสร้าง (What you will build)

implementation คือ `main.py` พร้อม tests dir

1. dataclass `SandboxResult`: exit_code, stdout, stderr, truncated, timed_out, denied, reason, duration_ms
2. dataclass `SandboxConfig`: project_root, max_output_bytes, timeout_seconds, denylist, interpreter_block
3. คลาส `Sandbox`: `run(argv, *, shell=False, cwd=None)` คืนค่า `SandboxResult`
4. internal refusal helpers: `_check_executable_denylist`, `_check_argv_interpreter`, `_check_shell_metachars`, `_check_path_jail`
5. การตัดทอน output พร้อม flag `truncated` ที่ชัดเจน และบรรทัด marker ใน stream ที่ capture ได้
6. Demo ท้ายไฟล์: ลำดับของการเรียกทั้งที่ถูกต้องและที่เป็นการโจมตี แต่ละรายการแสดงพร้อมผลลัพธ์

sandbox ใช้ `subprocess.run` พร้อม `shell=False` เป็นค่าเริ่มต้น และ `capture_output=True` wall-clock timeout ใช้ argument `timeout` เมื่อ `TimeoutExpired` sandbox จะ kill process group และสร้าง SandboxResult ขึ้นมาเอง

## เหตุใดนี่จึงไม่ใช่ sandbox จริง (Why this is not a real sandbox)

sandbox ของบทเรียนนี้ไม่ใช้ namespaces, cgroups, seccomp, gVisor, Firecracker หรือการแยกระดับ kernel ใดๆ สิ่งที่ subprocess ทำได้ sandbox ก็ทำได้เช่นกัน การป้องกันนี้เป็นแบบโครงสร้าง เอเจนต์จะถูกปฏิเสธการเรียกที่อันตรายที่พบบ่อยที่สุด และการปฏิเสธที่ชัดเจนจะถูกส่งเข้า observability แทนที่จะรันไปอย่างเงียบๆ

สำหรับ production agent คุณต้องซ้อนชั้นเพิ่มเติมด้านบน เช่น รันภายใน unprivileged Docker container, รันภายใน microVM, drop capabilities, mount project root แบบ read-only และ scratch dir แบบ read-write, ตั้ง ulimit สำหรับหน่วยความจำและ CPU, ล้าง environment ให้เหลือ whitelist ที่รู้ว่าปลอดภัย บทเรียนที่ 29 ทำบางส่วนของสิ่งเหล่านี้ การแยกระดับระบบปฏิบัติการอยู่นอกขอบเขตของบทเรียนนี้

## การรัน (Running it)

```bash
cd phases/19-capstone-projects/26-sandbox-runner-denylist
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

demo จะสร้าง temp directory, วางไฟล์ที่สะอาดลงไปหนึ่งไฟล์ แล้วรันชุดการเรียกหลายรายการ การเรียกที่ถูกต้องจะสำเร็จ การเรียกที่ถูกปฏิเสธจะคืน SandboxResult พร้อม `denied=True` และ reason timeout จะคืน `timed_out=True` การตัดทอนจะตั้ง `truncated=True` demo จะพิมพ์ตาราง JSON ของผลลัพธ์และออกด้วยค่า 0

## การทำงานร่วมกับส่วนอื่นของ Track A (How this composes with the rest of Track A)

บทเรียนที่ 25 สร้าง gate chain บทเรียนที่ 26 คือ executor ที่ทำงานหลัง gate ตอบ ALLOW eval harness ของบทเรียนที่ 27 เปรียบเทียบผลลัพธ์ของ sandbox กับ expected exit-code ของแต่ละ task บทเรียนที่ 28 ส่ง `gen_ai.tool.execution` span ออกมารอบการเรียก `Sandbox.run` แต่ละครั้ง ส่วน demo แบบ end-to-end ของบทเรียนที่ 29 จะเชื่อมเอเจนต์เขียนโค้ดจริงให้ผ่านทั้งสองชั้น
