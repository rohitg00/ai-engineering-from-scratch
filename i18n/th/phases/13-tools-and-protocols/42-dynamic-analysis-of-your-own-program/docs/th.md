# การวิเคราะห์แบบ Dynamic ของโปรแกรมของคุณเอง: Debugger, Trace และการยืนยันคำกล่าวจาก Static Analysis (Dynamic Analysis of Your Own Program: Debuggers, Traces, and Confirming Static Claims)

> การที่ breakpoint ถูกชนเป็นการสังเกตจากการรันหนึ่งครั้งของ build หนึ่งชุดเท่านั้น บทเรียนนี้สร้าง harness ที่เปลี่ยนการสังเกตเหล่านั้นให้เป็นคำตัดสินว่า ยืนยันแล้ว, หักล้างแล้ว หรือ ไม่ได้ถูกสังเกต สำหรับคำกล่าวจากบทเรียน static

**Type:** Build
**Languages:** Python, TypeScript, C, arm64 assembly, lldb command language
**Prerequisites:** Phase 13 · 33 (disassembly and control flow), Phase 13 · 35 (evidence, confidence, and unknowns)
**Time:** ~130 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่า debugger ต้องการอะไรจากระบบปฏิบัติการบน Linux (`ptrace`) และบน macOS (Mach task port และ exception port) และเหตุใด shell ที่ถูก sandbox จึงเปิด debuggee ไม่ได้
- ตั้ง software breakpoint ด้วยชื่อและด้วย address ในรายการ ตั้ง hardware watchpoint และอ่านข้อจำกัดที่โปรเซสเซอร์กำหนดให้กับทั้งสองอย่าง
- ขับ lldb ในโหมด batch จาก Python ด้วย stop hook ที่บันทึก register, memory และ frame variable ทุกครั้งที่หยุด แล้ว parse transcript กลับเป็น timeline
- ตรวจคำกล่าว static จากบทเรียน 32, 33, 34 และ 41 เทียบกับ timeline นั้น ได้แก่ argument register, offset ของ field ใน struct, ว่า conditional branch ไปทาง edge ใด และมี call ใดเกิดขึ้นบ้าง
- รันแผนเดียวกันกับ build `-O2` อ่าน breakpoint ที่ resolve ได้แต่ไม่เคยถูกชน และบอกได้ว่าสิ่งนั้นพิสูจน์อะไรได้และพิสูจน์อะไรไม่ได้
- บันทึกและโหลด core file และระบุว่า core แบบ stack-style ไม่มีข้อมูลอะไรบ้าง
- จับคู่ชุดคำสั่งของ gdb และ lldb และวางตำแหน่ง `strace`, `ltrace`, `bpftrace`, `dtrace` และ `rr` ให้ถูกต้องกับระบบปฏิบัติการ พร้อมเวอร์ชันและ license
- ระบุข้อเท็จจริงเรื่อง code signing บน macOS ที่ทำให้ lldb debug binary ที่คุณ build เองได้ และเงื่อนไขสองข้อที่ lldb จะปฏิเสธ

## ปัญหา (The Problem)

บทเรียนที่ 41 อ่าน `struct account` จาก DWARF และบอกว่า `balance` อยู่ที่ offset 4 บทเรียนที่ 33 สร้าง control-flow graph ของ `classify` และบอกว่า branch แรกไปยัง block `return -1` เมื่อ balance เป็นลบ บทเรียนที่ 32 บอกว่า argument สองตัวแรกมาถึงใน `x0` และ `x1` ประโยคทุกประโยคเหล่านั้นได้มาจากไบต์ ไม่มีประโยคไหนถูกสังเกตเห็นจริง

เอเจนต์อ่านโปรแกรมเดียวกันแล้วรายงานว่า "main เรียก `bump`, `classify` และ `sum_balances`" symbol table แสดงทั้งสามอย่าง ประโยคนี้จึงดูปลอดภัย คุณ build โปรแกรมที่ `-O2` ตั้ง breakpoint ที่ฟังก์ชันแต่ละตัว แล้วรันมัน โปรเซสพิมพ์สี่บรรทัดแล้วก็ออก ทุก breakpoint รายงานว่า `hit count = 0`

เอเจนต์ไม่ได้ผิดเรื่อง source แต่ผิดเรื่อง build ที่ถูกถาม คอมไพเลอร์ inline ทั้งสามการเรียก และยุบ `sum_balances(rows, 3)` ให้เป็นค่าคงที่ 315 วิธีเดียวที่จะรู้เรื่องนี้สำหรับ binary นี้บนเครื่องนี้คือรันมันใต้ debugger แล้วดู

บทเรียนนี้สร้าง harness ที่ทำหน้าที่ดูนั้น มัน compile `account.c` อ่าน listing วางแผน session ของ lldb หนึ่งครั้ง รันมัน แล้วให้คะแนนคำกล่าว static แต่ละข้อเทียบกับสิ่งที่การหยุดแต่ละครั้งแสดง การให้คะแนนมีสามผลลัพธ์ `confirmed` หมายความว่าการหยุดครั้งหนึ่งแสดงว่าคำกล่าวเป็นจริงสำหรับการรันนี้ `refuted` หมายความว่าการหยุดแสดงว่าเป็นเท็จ `not-observed` หมายความว่าไม่มีการหยุดใดทดสอบได้ และ record จะบอกเหตุผล จากนั้นบทเรียนที่ 35 เก็บคำตัดสินแต่ละข้อเป็น record `observed` ที่มี authority `controlled-replay`

```figure
re-42-run-timeline
```

## Debugger คือบริการของระบบสามอย่างกับตารางหนึ่งตาราง (A Debugger Is Three System Services and a Table)

debugger ทำสี่อย่างกับโปรเซสที่มันไม่ได้เป็นเจ้าของโค้ด: หยุดโปรเซส อ่านและเขียน register อ่านและเขียน memory และได้รับแจ้งเมื่อโปรเซสหยุดอีกครั้ง kernel ให้บริการแต่ละอย่างนี้ และบริการเหล่านี้ต่างกันไปตามระบบปฏิบัติการ

บน Linux บริการนั้นคือ `ptrace(2)` หน้า manual ระบุว่ามัน "เป็นกลไกที่ให้โปรเซสหนึ่ง (tracer) สังเกตและควบคุมการทำงานของอีกโปรเซสหนึ่งได้" `PTRACE_TRACEME` ให้ child ประกาศว่า parent จะ trace มัน `PTRACE_ATTACH` เลือกโปรเซสที่ไม่เกี่ยวข้องกัน `PTRACE_PEEKDATA` อ่าน "คำหนึ่งคำที่ address addr ใน memory ของ tracee" `PTRACE_GETREGS` อ่าน register และ `PTRACE_SINGLESTEP` รันหนึ่งคำสั่ง โมดูล Yama จำกัดการ attach: `/proc/sys/kernel/yama/ptrace_scope` ที่ค่าเริ่มต้นเป็น 1 หมายความว่า "โปรเซสเป้าหมายต้องเป็นลูกหลานของ caller" 2 หมายความว่ามีเพียง administrator เท่านั้นที่ attach ได้ และ 3 หมายความว่าไม่มีใคร attach ได้

บน macOS `ptrace` เป็นอินเทอร์เฟซที่เล็กกว่า manual ของ Apple ระบุ `PT_TRACE_ME`, `PT_ATTACHEXC`, `PT_STEP`, `PT_CONTINUE` และ `PT_KILL` และบอกว่าเมื่อใช้ `PT_ATTACHEXC` "สัญญาณจาก child จะถูกส่งไปยัง parent เป็น Mach exception" memory และ register ไม่ผ่าน `ptrace` เลย ฟังก์ชัน `debugserver` ของ lldb เรียก `task_for_pid()` เพื่อขอ Mach task port ของโปรเซส แล้วเรียก `task_set_exception_ports()` เพื่อให้ breakpoint มาถึงเป็นข้อความ exception daemon ของระบบ `taskgated` เป็นตัวตัดสินว่าใครมีสิทธิ์เรียก `task_for_pid`

ต้นทุนของการออกแบบนี้เห็นได้จาก transcript ที่บทเรียนนี้เก็บไว้ shell ของ session รันภายใต้ sandbox Seatbelt แผนเดียวกันที่สร้าง stop สิบเอ็ดครั้งนอก sandbox ให้ผลนี้เมื่ออยู่ข้างใน:

```text
(lldb) run
error: process exited with status -1 (attach failed ((os/kern) invalid address))
```

โปรเซสถูกสร้างขึ้นแล้วแต่ไม่สามารถ adopt ได้ error นี้เกี่ยวกับสิทธิ์ของ debugger ไม่ได้เกี่ยวกับโปรแกรม harness บันทึกมันเป็น launch failure โดยมี stop เป็นศูนย์และไม่มี verdict

ตารางคือ breakpoint table debugger จำว่าไบต์คำสั่งใดถูกแทนที่ที่ address ใด เพื่อให้คืนค่าเดิมได้เมื่อคุณ continue และนับจำนวนครั้งที่ชนต่อตำแหน่ง `breakpoint list` พิมพ์ตารางนั้น และ harness อ่านมันตอนท้ายของทุกการรัน

## Breakpoint: แทนที่หนึ่งไบต์หรือหนึ่งคำ (Breakpoints: One Byte or One Word Replaced)

software breakpoint คือคำสั่งที่โปรเซสเซอร์ trap เมื่อเจอ ซึ่งเขียนทับไบต์แรกของคำสั่งที่คุณต้องการให้หยุด บน x86-64 คือ `INT3` opcode `CC` ยาวหนึ่งไบต์ ซึ่ง Intel manual อธิบายว่า "ตั้งใจใช้เรียก debug exception handler" บน arm64 คือ `BRK #imm16` คำสั่งสี่ไบต์ที่ exception ของมัน "บันทึก exception ลงใน ESR_ELx โดยใช้ค่า EC 0x3C" คู่มือ Arm เพิ่มว่า preferred return address คือตัวคำสั่ง `BRK` เอง ซึ่งเป็นเหตุให้การหยุดรายงาน address ของคำสั่งที่ถูกแทนที่ ไม่ใช่คำสั่งถัดไป

lldb ตั้ง breakpoint ด้วยชื่อ ด้วยไฟล์และบรรทัด หรือด้วย address ถ้าใช้ชื่อ มันจะข้าม prologue:

```text
(lldb) breakpoint set -n bump
Breakpoint 1: where = account-O0`bump + 12 at account.c:13:19, address = 0x00000001000004bc
```

`bump + 12` เป็นคำสั่งที่สี่ สามคำสั่งก่อนหน้าคือ `sub sp, sp, #0x10`, `str x0, [sp, #0x8]` และ `str w1, [sp, #0x4]` ซึ่งเป็นการตั้ง stack frame ที่ DWARF line table ระบุว่าเป็นบรรทัดเปิดของฟังก์ชัน ณ จุดหยุด `x0` และ `x1` ยังถือ argument อยู่ เพราะ prologue เพียงแค่คัดลอกมันมา

ถ้าใช้ address lldb ต้องรู้ว่า address นั้นอยู่ใน module ใด address เปล่า `breakpoint set -a 0x100000504` ก่อนที่โปรเซสจะมีอยู่ เป็นแค่ load address ที่ไม่มี section รองรับ และในการทดสอบครั้งแรกมันค้างเป็น `unresolved` ตลอดการรันด้วย `hit count = 0` รูปแบบที่ harness ใช้จะระบุชื่อ module:

```text
(lldb) breakpoint set -a 0x100000504 -s account-O0
Breakpoint 4: address = 0x0000000100000504
```

เมื่อใช้ `-s` ตัวเลขคือ file address ภายใน `account-O0` lldb จะบวก load slide เข้าไป และหลังการรัน ตำแหน่งจะแสดงเป็น `resolved, hit count = 2` listing ของบทเรียนที่ 33 ให้ file address ดังนั้นนี่คือรูปแบบที่เชื่อม listing แบบ static เข้ากับการหยุดแบบ dynamic

### ถอดรหัส branch ด้วยมือ

conditional branch แรกใน `classify` ที่ `-O0` คือคำ `36f800a8` ที่ `0x1000004f0` ซึ่ง `llvm-objdump` พิมพ์เป็น `tbz w8, #0x1f, 0x100000504` ให้ถอดรหัสจาก encoding A64 ของ Arm สำหรับ `TBZ`

1. บิต 31 คือ `b5` ซึ่งเป็นบิตสูงของหมายเลขบิต ค่าคือ 0
2. บิต 30 ถึง 25 คือ `011011` ซึ่งเป็นกลุ่ม test-and-branch บิต 24 เป็น 0 ซึ่งเลือก `TBZ` ไม่ใช่ `TBNZ`
3. บิต 23 ถึง 19 คือ `b40` ซึ่งเป็นห้าบิตต่ำของหมายเลขบิต: `11111` = 31 เมื่อ `b5` = 0 บิตที่ถูกทดสอบคือบิต 31 ซึ่งเป็น sign bit ของค่า 32 บิต
4. บิต 18 ถึง 5 คือ `imm14`: `00000000000101` = 5 offset ของ branch คือ `imm14 * 4` = 20 = `0x14` ดังนั้น target คือ `0x1000004f0 + 0x14 = 0x100000504`
5. บิต 4 ถึง 0 คือ `Rt`: `01000` = 8 ดังนั้น register คือ `w8`

`w8` ถูกโหลดหนึ่งคำสั่งก่อนหน้าโดย `ldr w8, [x8, #0x4]` ซึ่งคือ `a->balance` ที่ offset 4 `TBZ` branch เมื่อบิตเป็นศูนย์ ดังนั้น branch จะถูกรับเมื่อ sign bit เป็น clear ซึ่งคือ `balance >= 0` source เขียน `if (a->balance < 0) return -1;` ดังนั้นคอมไพเลอร์กลับเงื่อนไข: edge ที่ถูกรับจะข้าม block `return -1` และ fall-through ที่ `0x1000004f4` เข้าไปใน block นั้น คำกล่าว static ที่ harness ถืออยู่จึงเป็นคำกล่าวเกี่ยวกับ edge พร้อม predicate: ถูกรับเมื่อ `a->balance >= 0` และ fall-through ในกรณีอื่น การ lift ของ branch ที่สองทำงานในแบบเดียวกัน `subs w8, w8, #0xc8` คำนวณ `balance - 200` และ `b.le 0x100000524` ถูกรับเมื่อค่านั้นน้อยกว่าหรือเท่ากับศูนย์ ซึ่งคือ `balance <= 200`
## Watchpoint เป็นฮาร์ดแวร์ และมีจำนวนจำกัด (Watchpoints Are Hardware and Few)

watchpoint จะหยุดโปรเซสเมื่อมีการเข้าถึงหน่วยความจำที่แอดเดรสหนึ่ง มันไม่สามารถแทนด้วยคำสั่งที่ถูกแทนที่ได้ เพราะคำสั่งใดก็ได้ที่ไหนก็ได้อาจเป็นตัวเข้าถึงนั้น ดังนั้นโปรเซสเซอร์จึงมีตัวเปรียบเทียบแอดเดรสจำนวนน้อยติดมาด้วย บน x86-64 ตัวเหล่านั้นคือ debug register: `DR0` ถึง `DR3` เก็บ "แอดเดรสของ breakpoint สูงสุด 4 ตัว" และ `DR7` เปิดใช้แต่ละตัวและกำหนดเงื่อนไข (execute, write หรือ read-write) และความยาว (1, 2, 4 หรือ 8 ไบต์) บน arm64 คู่ค่าคือ `DBGWVR<n>_EL1` ซึ่ง "เก็บ data virtual address ที่ใช้จับคู่ watchpoint" และ `DBGWCR<n>_EL1` สำหรับตัวควบคุม และคู่มือ Arm ระบุว่า "implementation สามารถมี watchpoint ได้ระหว่าง 2-64 ตัว"

lldb รายงานจำนวนที่มันได้รับ:

```text
(lldb) watchpoint set variable a->balance
Watchpoint created: Watchpoint 1: addr = 0x16fdfe00c size = 4 state = enabled type = m
(lldb) watchpoint list
Number of supported hardware watchpoints: 4
```

มีสี่ตัวบนเครื่องนี้ แอดเดรสที่ถูกเฝ้าดู `0x16fdfe00c` คือ `x0 + 4`: pointer ของ struct ที่จุดหยุด `bump` บวกกับ DWARF offset ของ `balance` `size = 4` คือ `int` `type = m` หมายถึง modify เมื่อ slot หมด lldb จะปฏิเสธ watchpoint ถัดไป และเพราะ region ที่ไม่ align หรือไม่ใช่กำลังสองอาจใช้ slot สองตัว จำนวน watchpoint ที่คุณตั้งได้จึงอาจน้อยกว่าสี่

watchpoint ของข้อมูลจะรายงานหลังการเข้าถึง คู่มือ Intel ระบุว่า "คำสั่งที่เขียนหน่วยความจำจะเขียนทับข้อมูลเดิมก่อนที่ debug exception ซึ่งเกิดจาก data breakpoint จะถูกสร้าง" และ lldb เก็บค่าเดิมไว้ในแคชของตัวเองเพื่อพิมพ์ทั้งค่าเดิมและค่าใหม่:

```text
Watchpoint 1 hit:
old value: 250
new value: 255
* thread #1, queue = 'com.apple.main-thread', stop reason = watchpoint 1
    frame #0: 0x00000001000004d0 account-O0`bump(a=0x000000016fdfe008, by=5) at account.c:14:12
```

การหยุดอยู่ที่ `0x1000004d0` ซึ่งเป็นคำสั่งถัดจาก `str w8, [x9, #0x4]` ที่ `0x1000004cc` มีความแปลกหนึ่งอย่างที่ควรรู้ก่อนแยกวิเคราะห์ผลลัพธ์ ทันทีหลัง `watchpoint set` lldb จะพิมพ์ `Watchpoint 1 hit:` โดยค่าเดิมว่างและ `new value: 250` นั่นคือการอ่านค่าเริ่มต้น และ harness จะไม่สนใจการ hit ที่ไม่มีค่าเดิม

## Stepping, Stop Hook และโหมด Batch (Stepping, Stop Hooks, and Batch Mode)

grammar ของคำสั่ง lldb คือ `<noun> <verb> [-options] [arguments]` คำสั่ง stepping คือ `thread step-in` (`s`), `thread step-over` (`n`), `thread step-inst` (`si`), `thread step-inst-over` (`ni`) และ `thread step-out` (`finish`) `thread until 12` รันไปจนถึงบรรทัดหนึ่ง `thread return <expr>` ออกก่อนกำหนดพร้อมค่า harness ไม่ใช้ stepping มันหยุดที่แอดเดรสที่วางแผนไว้ และให้ stop hook เป็นตัวอ่านค่า:

```text
target stop-hook add -o "register read x0 x1 pc" -o "memory read -s4 -fx -c24 $x0" -o "frame variable -P 1"
```

`-o` ซ้ำได้ และคำสั่งจะรันตามลำดับที่ทุกจุดหยุด `register read` ระบุ register อาร์กิวเมนต์สองตัวและ program counter `memory read -s4 -fx -c24 $x0` พิมพ์ word ขนาดสี่ไบต์ 24 ตัวในรูปเลขฐานสิบหกจากแอดเดรสใน `x0` ซึ่งเท่ากับ 96 ไบต์ หรือ `struct account` สามแถว `frame variable -P 1` พิมพ์อาร์กิวเมนต์และตัวแปรภายใน และขยาย pointer หนึ่งระดับ ดังนั้น `a` จึงแสดงฟิลด์ทั้งห้าของมัน

โหมด batch คือ `lldb -b` คู่มือระบุว่า `--batch` รันคำสั่งจาก `-s`, `-S`, `-o` และ `-O` แล้วออก และถ้าคำสั่งหยุดเพราะ "สัญญาณหรือ crash debugger จะกลับไปที่ interactive prompt" harness เขียนแผนลงไฟล์และส่งผ่าน `-s` มีการตั้งค่าหนึ่งที่สำคัญ: `settings set interpreter.stop-command-source-on-error false` ถ้าไม่มีมัน `continue` แรกหลังจากโปรเซสจบจะทำให้ไฟล์ทั้งไฟล์จบ และ `breakpoint list` จะไม่ถูกรัน เมื่อมีมัน lldb จะพิมพ์ `error: Process must be launched.` และทำงานต่อ

มีสองข้อเท็จจริงเกี่ยวกับรูปแบบผลลัพธ์ที่กำหนดวิธีทำงานของ parser ข้อแรก ผลลัพธ์ของ hook จะถูกพิมพ์ตอนที่ hook รัน ส่วนบล็อก `Process N stopped` พร้อมบรรทัด `frame #0` ถูกพิมพ์ทีหลัง ดังนั้น parser จึงเก็บบรรทัด register, memory และ variable ไว้ใน chunk ที่รอดำเนินการ และผูก chunk นั้นกับบรรทัด `frame #0` ถัดไปที่มันเห็น chunk ที่ program counter อยู่ใน `dyld` ที่ `_dyld_start` คือ entry stop ก่อนโปรแกรมรัน และไม่มี `frame #0` ใดมาอ้างมัน ข้อที่สอง breakpoint ที่มี `--auto-continue` จะไม่รายงานการหยุดของมันเลย และ stop hook ก็ไม่รันสำหรับมัน harness เวอร์ชันแรกใช้ auto-continue และไม่ได้บันทึกอะไรเลย แผนนี้ใช้ breakpoint ธรรมดาแทน พร้อมงบประมาณคงที่ `continue` คำสั่ง

## แผนมาจากผลลิสต์โค้ด (The Plan Comes From the Listing)

`Plan.commands()` สร้างไฟล์คำสั่งจากข้อความ `llvm-objdump -d` ของไบนารีที่มันจะรัน สำหรับ `account-O0`:

```text
breakpoint set -n bump
breakpoint set -n classify
breakpoint set -n sum_balances
breakpoint set -a 0x100000504 -s account-O0
breakpoint set -a 0x1000004f4 -s account-O0
breakpoint set -a 0x100000524 -s account-O0
breakpoint set -a 0x100000514 -s account-O0
target stop-hook add -o "register read x0 x1 pc" -o "memory read -s4 -fx -c24 $x0" -o "frame variable -P 1"
run
watchpoint set variable a->balance
watchpoint list
continue
...
breakpoint list
watchpoint list -v
```

breakpoint ตามชื่อสามตัวคือ entry ของฟังก์ชัน breakpoint ตามแอดเดรสสี่ตัวคือเป้าหมายและ fall-through ของแต่ละ conditional branch ที่ `Listing.conditional_branches()` พบใน `classify`: `tbz` ที่ `0x1000004f0` และ `b.le` ที่ `0x100000510` watchpoint ถูกตั้งที่จุดหยุดแรก ซึ่งแผนคาดว่าจะเป็น `bump` ตามด้วยคำสั่ง `continue` สิบหกคำสั่ง มากกว่าที่การรันใดต้องการ และคำสั่งที่เหลือจะล้มเหลวอย่างไม่เป็นอันตรายหลังจบโปรแกรม งบประมาณนี้ไม่ใช่ความรู้เกี่ยวกับโปรแกรม แต่เป็นเพดาน

ข้ออ้างถูกสร้างจากอินพุตชุดเดียวกันโดย `claims_for()`:

| รหัส | ชนิด | ข้ออ้าง | แหล่งที่มา |
|---|---|---|---|
| `arg-registers` | register อาร์กิวเมนต์ | ที่ทุก entry อาร์กิวเมนต์แรกมาถึงใน `x0` และ `x1` | lesson 32 และ AAPCS64 |
| `field-offsets` | offset ของฟิลด์ | `struct account` มีขนาด 32 ไบต์ โดย `kind` อยู่ที่ 0, `balance` อยู่ที่ 4, `code` อยู่ที่ 8, `rate` อยู่ที่ 16, `label` อยู่ที่ 24 | lesson 41 และ DWARF dump |
| `branch-1` | สาขาที่ถูกเลือก | `tbz` ที่ `0x1000004f0` ไปที่ `0x100000504` เมื่อ `a->balance >= 0` มิฉะนั้นไปที่ `0x1000004f4` | edge ของ lesson 33 และ lift ของ lesson 34 |
| `branch-2` | สาขาที่ถูกเลือก | `b.le` ที่ `0x100000510` ไปที่ `0x100000524` เมื่อ `a->balance <= 200` มิฉะนั้นไปที่ `0x100000514` | edge ของ lesson 33 และ lift ของ lesson 34 |
| `calls` | เส้นเชื่อมการเรียก | `main` เรียก `bump` หนึ่งครั้ง, `classify` สามครั้ง, `sum_balances` หนึ่งครั้ง | ข้อความในซอร์สและ `nm` |
| `store-once` | การเขียน | `bump` เขียน `a->balance` หนึ่งครั้ง และค่าใหม่คือค่าเดิมบวก `by` | pseudocode ของ lesson 34 |
| `stride` | ระยะก้าวของ struct | `list[i].balance` อยู่ที่ `list + 32*i + 4` | lesson 41 และกฎ aggregate ของ psABI |
| `output` | พฤติกรรม | โปรแกรมพิมพ์ `class 0 1 -1` และ `sum 315` | การคำนวณในซอร์ส |

offset ของฟิลด์มาจาก `struct_layout()` ซึ่งอ่าน `DW_TAG_structure_type` ด้วย `DW_AT_byte_size (0x20)` และ entry `DW_TAG_member` ทั้งห้าพร้อม `DW_AT_data_member_location` จาก dump ของ dSYM แผนไม่เคยพิมพ์เลข 4 มันอ่านค่านั้นมา

## การรันที่ -O0: จุดหยุดสิบเอ็ดจุด (The Run at -O0: Eleven Stops)

จุดหยุดแรกคือ breakpoint `bump` hook พิมพ์สิ่งนี้ก่อนบล็อกการหยุด:

```text
      x0 = 0x000000016fdfe008
      x1 = 0x0000000000000005
      pc = 0x00000001000004bc  account-O0`bump + 12 at account.c:13:19
0x16fdfe008: 0x00000073 0x000000fa 0x00000009 0x00000000
0x16fdfe018: 0x00000000 0x3ff40000 0x00000719 0x00000001
0x16fdfe028: 0x0000006c 0xffffffd8 0x00000003 0x00000000
0x16fdfe038: 0x00000000 0x40000000 0x00000721 0x00000001
(account *) a = 0x000000016fdfe008 {
  kind = 's'
  balance = 250
  code = 9
  rate = 1.25
  label = 0x0000000100000719 "savings"
}
(int) by = 5
```

อ่านแปด word ของแถวแรกเทียบกับ DWARF offset Word 0 ที่ offset 0 คือ `0x73` ซึ่งคือ `'s'` ไบต์ `kind` ตามด้วย padding สามไบต์ Word 1 ที่ offset 4 คือ `0xfa` = 250 `balance` Word 2 ที่ offset 8 คือ `0x9`, `code` เป็น `short` ในครึ่งต่ำ โดยมี padding สองไบต์อยู่เหนือมัน Word 3 ที่ offset 12 เป็น padding ก่อน `double` ที่ align ที่ 8 ไบต์ Word 4 และ 5 ที่ offset 16 คือ `0x3ff4000000000000` ซึ่งเป็นการเข้ารหัส IEEE-754 ของ 1.25 Word 6 และ 7 ที่ offset 24 คือ `0x100000719` ซึ่งเป็น pointer `label` เข้าไปยัง `__TEXT` แปดคำถัดไปเริ่มด้วย `0x6c` = `'l'` และ `0xffffffd8` = -40 ซึ่งคือแถวที่สาม `loan` อยู่ห่างออกไป 32 ไบต์ ตัวเลขทุกตัวตรงกับ `frame variable` ดังนั้น `_check_layout()` บันทึก `field-offsets` เป็น `confirmed` ที่จุดหยุดนี้ และทำซ้ำอีกที่จุดหยุดทั้งสิบเอ็ดจุดซึ่ง `x0` เก็บ pointer ของ struct

`x0` เท่ากับ `a` และ `x1` เท่ากับ `by` ดังนั้น `arg-registers` ได้รับการยืนยันที่ entry นี้ harness เปรียบเทียบเฉพาะอาร์กิวเมนต์ที่ประกาศไว้เท่านั้น ที่จุดหยุด `classify` `x1` ยังอ่านได้ `0x5` ซึ่งเป็นค่าตกค้างจาก `bump` และ `classify` มีอาร์กิวเมนต์เดียว จึงไม่มีการเปรียบเทียบกับมัน register ที่ไม่มีอาร์กิวเมนต์ใดอยู่ในนั้นคือ noise และข้ออ้างของ lesson 32 ไม่ได้พูดถึงมัน

จุดหยุดที่สองคือ watchpoint โดยค่าเดิม 250 ค่าใหม่ 255 `by` = 5 มีการ hit หนึ่งครั้งตลอดการรัน จึงยืนยัน `store-once` ได้ จากนั้นมีการ activate ของ `classify` สามครั้ง แต่ละครั้งมี entry stop และ edge stop หนึ่งหรือสองจุด:

| จุดหยุด | แอดเดรส | เหตุผลที่หยุด | สิ่งที่ทดสอบ |
|---|---|---|---|
| 2 | `0x1000004e8` | breakpoint 2.1 | จุดเริ่มต้น, `a->balance` = 100, `x0` = `a` |
| 3 | `0x100000504` | breakpoint 4.1 | `tbz` ถูกเลือก, 100 >= 0, ยืนยัน `branch-1` |
| 4 | `0x100000524` | breakpoint 6.1 | `b.le` ถูกเลือก, 100 <= 200, ยืนยัน `branch-2` |
| 5 | `0x1000004e8` | breakpoint 2.1 | จุดเริ่มต้น, `a->balance` = 255 |
| 6 | `0x100000504` | breakpoint 4.1 | `tbz` ถูกเลือก, 255 >= 0 |
| 7 | `0x100000514` | breakpoint 7.1 | `b.le` ไม่กระโดด, 255 > 200 |
| 8 | `0x1000004e8` | breakpoint 2.1 | จุดเริ่มต้น, `a->balance` = -40 |
| 9 | `0x1000004f4` | breakpoint 5.1 | `tbz` ไม่กระโดด, -40 < 0 |
| 10 | `0x100000544` | breakpoint 3.1 | `sum_balances` จุดเริ่มต้น, `x1` = 3 |

`_check_branches()` จัดกลุ่มจุดหยุดเป็น activation อ่านค่า balance ที่ entry และสำหรับแต่ละ edge stop คำนวณ successor ที่ lifted predicate ทำนายไว้ edge stop ห้าจุด ผลตรงกันห้าครั้ง: `branch-1` ยืนยันสามครั้ง `branch-2` สองครั้ง จุดหยุดที่ 5 แสดง balance เป็น 255 ซึ่งเป็นค่าที่ watchpoint เห็นว่าถูกเขียน การรันนี้คือโปรแกรมเดียว และหลักฐานเชื่อมโยงกัน

ที่จุดหยุดที่ 10 hook อ่าน 24 word จาก `list` `_check_stride()` ใช้ word 1, word 9 และ word 17 ซึ่งคือ offset 4, 36 และ 68: 100, 255 และ -40 มันเปรียบเทียบแต่ละค่ากับ balance ที่ `classify` เห็นที่แอดเดรสเดียวกัน รวมได้ 315 แล้วเทียบผลรวมกับบรรทัด `sum 315` ที่โปรแกรมพิมพ์ออกมา จากนั้นโปรเซสจบด้วยสถานะ 0 และ `breakpoint list` แสดงจำนวนการ hit เป็น 1, 3, 1 สำหรับชื่อ และ 2, 1, 1, 1 สำหรับ edge ทั้งสี่ ข้ออ้างทั้งแปดข้อจบที่ `confirmed` โดยมี record อยู่เบื้องหลัง 25 รายการ 23 รายการผูกกับจุดหยุด และอีก 2 รายการผูกกับการรันที่เสร็จสิ้นแล้ว
## การรันที่ -O2: ไม่มีการหยุดเลย (The Run at -O2: Zero Stops)

ซอร์สเดียวกันที่ `-O2` กลายเป็นโปรแกรมอีกตัวหนึ่ง `llvm-objdump -d` ของ `main` มีคำสั่ง `bl` สี่คำสั่ง ซึ่งทั้งหมดไปที่ `printf` แทนที่จะมีการเรียกฟังก์ชัน จะมี `mov w8, #-0x1`, `mov w8, #0x1`, การเขียนค่าศูนย์ผ่าน `xzr` และ `mov w8, #0x13b` ซึ่งมีค่าเท่ากับ 315 คอมไพเลอร์คำนวณผลลัพธ์ทุกอย่างตั้งแต่ตอน compile `nm` ยังคงแสดง `_bump`, `_classify` และ `_sum_balances` เพราะเป็นฟังก์ชันภายนอก และต้องมีสำเนาแบบ out-of-line อยู่เพื่อให้ object อื่นเรียกใช้ได้ dSYM มี `DW_TAG_subprogram` entry สำหรับฟังก์ชันทั้งสี่ และไม่มี `DW_TAG_inlined_subroutine` entry เลย ดังนั้นแม้แต่ข้อมูล debug ก็ไม่ได้บันทึกการ inline

แผนสำหรับ build นี้มี breakpoint ตามชื่อสามจุด และไม่มี breakpoint ตาม edge เลย `classify` ที่ `-O2` มีหกคำสั่ง คือ `ldr`, `cmp`, `cset`, `cmp`, `csinv`, `ret` โดยไม่มี conditional branch อยู่ในนั้น ข้อกล่าวอ้างเกี่ยวกับ edge จาก listing ของ `-O0` ไม่มี address ใน binary นี้ และ harness ไม่ได้นำข้อกล่าวอ้างเหล่านั้นมาใช้ต่อ ข้อกล่าวอ้างเกี่ยวกับ edge เป็นของ build ที่ listing มี edge นั้นอยู่

การรัน:

```text
(lldb) breakpoint set -n bump
Breakpoint 1: where = account-O2`bump at account.c:13:16, address = 0x0000000100000460
(lldb) run
sizeof 32 align 8
offsets 0 4 8 16 24
class 0 1 -1
sum 315
Process 48444 exited with status = 0 (0x00000000)
(lldb) watchpoint set variable a->balance
error: Command requires a process which is currently stopped.
(lldb) breakpoint list
1: name = 'bump', locations = 1, resolved = 1, hit count = 0
```

ทุก breakpoint ถูก resolve สำเร็จ address มีอยู่จริง symbol มีอยู่จริง และ lldb เขียน `BRK` ไว้ที่นั่นแล้ว แต่ hit count เป็นศูนย์ เพราะไม่มีการ fetch คำสั่งไปถึง address นั้นเลย ผลการตัดสินมีดังนี้:

| ข้อกล่าวอ้าง | ผลการตัดสิน | บันทึก |
|---|---|---|
| `calls` | ถูกหักล้าง | หลังจากรันจนจบด้วย exit status 0, entry stops bump 0, classify 0, sum_balances 0 |
| `output` | ยืนยันแล้ว | สี่บรรทัดและ exit status 0 |
| `arg-registers` | ไม่ได้สังเกต | ไม่มีการหยุดที่ทดสอบข้อนี้ hit count เป็น 0 ทั้งหมด |
| `field-offsets` | ไม่ได้สังเกต | ไม่มีการหยุดที่ทดสอบข้อนี้ |
| `store-once` | ไม่ได้สังเกต | ไม่มีการหยุดใน bump จึงไม่เคยตั้ง watchpoint |
| `stride` | ไม่ได้สังเกต | ไม่มีการหยุดใน sum_balances |

ต้องระบุให้ชัดว่าการหักล้างนี้บอกอะไร ข้อกล่าวอ้างคือ `main` เรียกฟังก์ชันทั้งสามในโปรแกรมนี้ สำหรับ build นี้และการรันครั้งนี้ ไม่เป็นเช่นนั้น และ harness ได้ตรวจแล้วว่าการรันจบสมบูรณ์ เพราะ hit count เป็นศูนย์ก่อน exit จะหมายความเพียงว่าการรันยังไปไม่ถึงจุดที่เรียกเท่านั้น ข้อกล่าวอ้างนี้ไม่ได้บอกว่าฟังก์ชันเหล่านั้นเป็น dead code และผลการรันก็ไม่ได้บอกเช่นนั้นเหมือนกัน เพราะฟังก์ชันเหล่านั้นถูก export และ object อื่นอาจเรียกใช้ได้ ส่วนอีกสี่ข้อกล่าวอ้างไม่ได้ถูกยืนยันและไม่ได้ถูกหักล้าง struct ยังคงมี `balance` ที่ offset 4 ใน build นี้ และ DWARF ของ `-O2` ก็ระบุไว้เช่นนั้น แต่ไม่มีการหยุดใดในการรันนี้ที่อ่านหน่วยความจำเพื่อแสดงให้เห็น `not-observed` รักษาความแตกต่างนี้ไว้ และบทเรียนที่ 35 จะคงสถานะที่ยังไม่ทราบนี้ไว้จนกว่าจะมีการรันที่สังเกตได้จริง

## Core Dump (Core Dumps)

ไฟล์ core คือหน่วยความจำและ register ของ process ที่ถูกเขียนลงดิสก์ เพื่อให้ debugger อ่านโปรแกรมที่หยุดอยู่ได้แม้โปรแกรมนั้นจะไม่อยู่แล้ว `core(5)` ของ Apple ระบุว่า "A small number of signals which cause abnormal termination of a process also cause a record of the process's in-core state to be written to disk" ลงใน `/cores/core.pid` "provided the terminated process had write permission in the directory, and the directory existed" บนเครื่องนี้ `sysctl` รายงาน `kern.coredump: 1` และ `kern.corefile: /cores/core.%P` โดย `/cores` มีอยู่ด้วย mode `drwxrwxr-t root admin` และ `ulimit -c` ของ shell เป็น 0 ระบบจะไม่เขียน kernel core จนกว่าคุณจะเพิ่ม limit ด้วย `ulimit -c unlimited` หรือเพิ่มทั้งระบบด้วย `launchctl limit core unlimited`

lldb เขียน core ได้ตามต้องการโดยไม่ต้องให้โปรแกรม crash ที่ breakpoint `bump`:

```text
(lldb) process save-core --style stack account-O0-stack.core
Saving 49152 bytes of data for memory region at 0x16fdf4000

Modified-memory or stack-memory only corefile created.  This corefile may 
not show library/framework/app binaries on a different system, or when 
those binaries have been updated/modified. Copies are not included
in this corefile.  Use --style full to include all process memory.
```

ไฟล์มีขนาด 53,248 byte การโหลดไฟล์นี้ต้องมี binary อยู่ข้างกัน:

```text
(lldb) target create "./account-O0" --core "account-O0-stack.core"
(lldb) bt
* thread #1, stop reason = ESR_EC_BRK_AARCH64 (fault address: 0x0)
  * frame #0: 0x00000001000004bc account-O0`bump(a=0x000000016fdfe008, by=5) at account.c:13:19
    frame #1: 0x0000000100000640 account-O0`main at account.c:40:5
    frame #2: 0x000000019a949d54 dyld`start + 7184
(lldb) frame variable *a
(account) *a = (kind = 's', balance = 250, code = 9, rate = 1.25, label = "")
(lldb) frame variable a->label
(const char *) a->label = 0x0000000100000719 ""
```

backtrace และฟิลด์ที่เป็นจำนวนเต็มอยู่ครบ เพราะอยู่บน stack ที่ core บันทึกไว้ `label` แสดงเป็นสตริงว่างโดยที่ pointer ยังอยู่ครบ pointer `0x100000719` ถูกต้อง แต่ byte ที่มันชี้ไปคือ literal `"savings"` ใน segment `__TEXT` ของไฟล์ executable และ core แบบ stack-style ไม่ได้รวม segment นั้นไว้ pointer เป็นสิ่งที่สังเกตได้ ส่วนสตริงไม่มีให้ใช้ และ lldb ไม่แต่งมันขึ้นมาเอง `--style full` รวมหน่วยความจำของ process ทั้งหมด และ full core ของโปรแกรมขนาด 34 KB นี้บนเครื่องวิจัยมีขนาด 2.1 GB เพราะ process map shared cache ไว้ด้วย stop reason แสดงเป็น `ESR_EC_BRK_AARCH64` คือ core บันทึก exception `BRK` ที่ breakpoint ทำให้เกิดขึ้น

บน Linux kernel จะเขียน core ตาม `/proc/sys/kernel/core_pattern` ซึ่งเป็น template ที่ใช้ `%p` แทน PID, `%e` แทนชื่อคำสั่ง, `%s` แทน signal และ `%t` แทนเวลา และถ้านำหน้าด้วย `|` จะ pipe dump ไปยังโปรแกรมหนึ่ง distribution ที่ใช้ systemd ใช้ pipe นี้กับ `systemd-coredump` และ `coredumpctl list`, `info`, `dump` และ `debug` ดึงสิ่งที่มันเก็บไว้ `gdb prog core` และ `lldb -c core prog` เปิดผลลัพธ์นั้นได้ทั้งคู่

## gdb และ lldb เทียบกัน (gdb and lldb Side by Side)

debugger ทั้งสองตัวทำงานเหมือนกันแต่ใช้คำสั่งต่างกัน `COMMAND_MAP` ใน harness มี 35 แถว ซึ่งพิมพ์ออกมาด้วย `python3 code/main.py commands` แถวที่บทเรียนนี้ใช้มีดังนี้:

| งาน | gdb | lldb | lldb alias |
|---|---|---|---|
| break ที่ฟังก์ชัน | `break bump` | `breakpoint set -n bump` | `b bump` |
| break ที่ address ใน module เดียว | `break *0x1000004f0` | `breakpoint set -a 0x1000004f0 -s account-O0` | |
| รันคำสั่งทุกครั้งที่หยุด | `define hook-stop` ... `end` | `target stop-hook add -o '...'` | |
| แสดงรายการ breakpoint พร้อม hit count | `info breakpoints` | `breakpoint list` | `br l` |
| watch ตัวแปรเมื่อมีการเขียนค่า | `watch a->balance` | `watchpoint set variable a->balance` | `wa s v a->balance` |
| แสดงรายการ watchpoint | `info watchpoints` | `watchpoint list -v` | `wa l -v` |
| อ่าน register หนึ่งตัว | `p $x0` | `register read x0` | |
| อ่านหน่วยความจำเป็น word | `x/8xw 0x16fdfe008` | `memory read -s4 -fx -c8 0x16fdfe008` | `x -s4 -fx -c8 0x16fdfe008` |
| แสดง argument | `info args` | `frame variable --no-locals` | |
| step ทีละหนึ่งคำสั่ง | `stepi` | `thread step-inst` | `si` |
| รันจนกว่าฟังก์ชันจะ return | `finish` | `thread step-out` | `finish` |
| เขียนไฟล์ core | `gcore core` | `process save-core --style stack core` | |
| เปิดไฟล์ core | `gdb account-O0 core` | `lldb -c core account-O0` | |

`p` ของ lldb เป็น alias ของ `dwim-print` ซึ่งพิมพ์ตัวแปรธรรมดาผ่านเส้นทาง `frame variable` และถอยไปใช้ `expression` สำหรับกรณีอื่นทั้งหมด `v` คือ `frame variable` ใน harness ให้เลือกใช้ `frame variable` เพราะมันอ่านตำแหน่งจาก DWARF และไม่เคยรันโค้ดใน debuggee

เวอร์ชันและไลเซนส์ ณ วันที่ 2026-10-14 lldb ใช้หมายเลขเวอร์ชันของ LLVM และ release ปัจจุบันจาก llvm.org คือ LLVM 23.1.3 ของวันที่ 2026-10-06 ภายใต้ Apache License 2.0 พร้อม LLVM exceptions Homebrew ให้มาเป็น formula แยกต่างหากชื่อ `lldb` ส่วน Command Line Tools บนเครื่องนี้ให้ `lldb-1703.0.236.21` ซึ่งเป็นการกำหนดหมายเลขของ Apple เอง พร้อม Python 3.9.6 ที่ฝังมาด้วย และ lldb ของ Apple ถูก sign ไว้สำหรับการ debug อยู่แล้ว GDB 18.1 ออกเมื่อ 2026-09-25 ภายใต้ GPL-3.0-or-later release notes ของมันระบุการเปลี่ยนแปลงด้าน Windows, `.gdb_index`, AArch64 `FPMR` และ Python `gdb.Corefile` และไม่มีรายการเกี่ยวกับ Darwin เลย GDB ไม่รองรับ process บน Apple silicon แบบ native จนถึงเวอร์ชัน 18.1 โดยมี patch series ชุด "Initial AArch64-Darwin support" จำนวน 15 patch ถูกโพสต์ในเดือนตุลาคม 2025 และในเดือนกุมภาพันธ์ 2026 maintainer คนหนึ่งได้วางแนวทางที่จะนำเข้าสู่ mainline โดยต้องผ่านการโอนลิขสิทธิ์ (copyright assignment) และ patch ของ BFD ก่อน formula `gdb` ของ Homebrew มี bottle สำหรับ arm64 และ build ด้วย `--target=x86_64-apple-darwin20` ที่จำลองขึ้น และ pull request ที่เพิ่ม bottle เหล่านั้นระบุว่า "it is not possible to debug aarch64-darwin binaries via GDB" debugger ที่ไม่ใช่ของ Apple บน macOS ทุกตัวยังต้องใช้ self-signed certificate และ entitlement `com.apple.security.cs.debugger` มิฉะนั้น `task_for_pid` จะล้มเหลวพร้อมข้อความ "(os/kern) failure (0x5)" ที่ที่ gdb ใช้ในคอร์สนี้คือ Linux ซึ่ง Debian stable ให้ gdb 16.3 สำหรับ arm64 และเป็นที่ที่ `rr` อยู่

## Tracing: โปรแกรมขออะไรจาก kernel (Tracing: What the Program Asked the Kernel For)

debugger แสดงสถานะของโปรแกรมตอนที่หยุด ส่วน tracer แสดงผลที่โปรแกรมกระทำต่อระบบโดยไม่ต้องหยุดโปรแกรมนาน เครื่องมือแตกต่างกันไปตามระบบปฏิบัติการ

| เครื่องมือ | OS | เวอร์ชัน | ไลเซนส์ | สิ่งที่บันทึก |
|---|---|---|---|---|
| `strace` | Linux | 7.2, 2026-08-18 | LGPL-2.1-or-later | system call พร้อม argument และค่าที่ return |
| `ltrace` | Linux | 0.7.3 tarball ล่าสุด, git snapshot ใน Debian | GPL-2.0 | การเรียก dynamic library |
| `bpftrace` | Linux | v0.27.0, 2026-09-10 | Apache-2.0 | probe ของ kernel และ user ผ่าน eBPF |
| `dtrace` และ `dtruss` | macOS | `Sun D 1.19` ใน macOS 26.2 | CDDL, จาก OpenSolaris ของ Sun | D probe; `dtruss` พิมพ์ system call |

`dtruss` ระบุใน manual ว่า "Since this uses DTrace, only users with root privileges can run this command" `dtrace(1)` ของ Apple เพิ่มเติมว่า "With default System Integrity Protection settings, D programs are not permitted to access kernel address values or kernel memory contents" และ action ที่ทำลายระบบไม่ได้รับอนุญาตภายใต้ SIP `sudo dtruss ./account-O0` บนเครื่องนี้ไม่ได้ถูกรันในบทเรียนนี้ เพราะ harness รันโดยไม่มี root และบทเรียนบันทึกข้อนี้ไว้ว่ายังไม่ได้ตรวจสอบ trace ตอบคำถามคนละแบบกับ harness: "การรันนี้เรียก `write` ครบทุกบรรทัดของ `printf` หรือไม่" เป็นคำถามสำหรับ trace ส่วน "`x1` มีค่า 5 ที่ `bump` หรือไม่" เป็นคำถามสำหรับ debugger ทั้งสองอย่างใช้ได้เฉพาะการรันแต่ละครั้ง
## การบันทึกและการเล่นซ้ำ (Record and Replay)

`rr` บันทึกการรันหนึ่งครั้งแล้วเล่นซ้ำแบบ deterministic ภายใต้ gdb พร้อม reverse execution คุณตั้ง watchpoint บนค่าที่สนใจ แล้ว `reverse-cont` จะรันย้อนกลับไปจนถึงจุดที่มีการเขียนค่านั้น โปรเจกต์อธิบายตัวเองว่า "คุณบันทึกความล้มเหลวหนึ่งครั้ง แล้วดีบักการบันทึกนั้นแบบ deterministic กี่ครั้งก็ได้ตามต้องการ" release ปัจจุบันคือ 5.9.0 ออกเมื่อวันที่ 2025-02-13 ใช้ไลเซนส์ MIT พร้อมส่วนของ BSD-2-Clause ใช้ได้เฉพาะ Linux และต้องใช้ hardware performance counter เพื่อนับ branch จึงรองรับ Intel Nehalem ขึ้นไป core AMD Zen บางรุ่น และ "สถาปัตยกรรม AArch64 บางรุ่น (เช่น ARM Neoverse N1 หรือ Apple Silicon ซีรีส์ M)" ภายใต้ Linux หากรันในเครื่องเสมือน counter ต้องถูก virtualize และ wiki ของโปรเจกต์ระบุว่า "การ virtualize แบบอื่นบน Mac ก็ไม่รองรับเช่นกัน" ดังนั้น Docker และ Colima บนเครื่องนี้จึงรัน rr ไม่ได้ Pernosco เป็นบริการเชิงพาณิชย์ที่สร้างบนการบันทึกของ rr

gdb มี recorder แบบซอฟต์แวร์ของตัวเอง `record full` บันทึก "log ของการทำงานของโปรเซส" โดยมี limit เริ่มต้นที่ 200,000 instruction ส่วน `record btrace` ใช้ Intel branch tracing และ "ไม่บันทึกข้อมูล" ทั้งสองแบบใช้ไม่ได้ใน lldb บนเครื่อง macOS นี้ ผลที่บันทึกไว้ของ harness คือการบันทึก แผนเดิมบน binary เดิมให้จุดหยุดเดิมตามลำดับเดิมเสมอ และ fixture test ก็ล็อกลำดับนั้นไว้

## หนึ่งการรันพิสูจน์อะไรได้บ้าง (What One Run Proves)

หนึ่งการรันพิสูจน์ได้เพียงหนึ่ง input บน build หนึ่ง มาตรฐาน C นิยาม undefined behavior ว่าเป็น "พฤติกรรมที่ไม่มีข้อกำหนดใดๆ จากเอกสารนี้ เมื่อใช้ construct ของโปรแกรมที่ไม่เป็น portable หรือผิดพลาด หรือใช้ข้อมูลที่ผิดพลาด" ดังนั้นโปรแกรมที่ signed integer overflow อาจพิมพ์ผลลัพธ์ต่างกันที่ `int` และ `-O0` ได้โดยชอบด้วยกฎ บทเรียนที่ 36 พบเรื่องนี้จากเซลล์ overflow ของ `-O2` UBSan เปลี่ยนคำถามนี้ให้เป็นการหยุด `percent_change` ทำให้ overflow "execute a trap instruction" ซึ่งใน lldb จะปรากฏเป็นการหยุดพร้อมเหตุผล

โค้ดที่ผ่าน optimization ก็เลื่อนตำแหน่งของสิ่งที่คุณอยากดูด้วย คู่มือ GDB กล่าวว่า "optimizer ได้จัดเรียงโค้ดของคุณใหม่ debugger จะแสดงสิ่งที่มีอยู่จริง" และตัวแปรที่ถูก optimize หายไปคือตัวแปรที่ "GDB never sees" GDB แสดงค่าเช่นนี้เป็น `-fsanitize=signed-integer-overflow -fsanitize-trap=undefined` และซอร์สโค้ดของมันแยกสิ่งนี้ออกจาก `<optimized out>` โดย optimized out หมายถึง "ไม่มีอยู่จริงในโปรแกรม" ส่วน unavailable หมายถึง "มีอยู่ในโปรแกรม (ในระดับ machine) แต่ GDB ไม่มีวิธีเข้าถึงได้" lldb จะแสดง `<unavailable>` เมื่อ program counter อยู่นอกทุกช่วงของ DWARF location list ของตัวแปรนั้น watchpoint ที่ตั้งบน local ซึ่งอยู่ในรีจิสเตอร์จะไม่ทำงานเลย เพราะรีจิสเตอร์ไม่ใช่หน่วยความจำ การรัน `<variable not available>` ข้างบนแสดงกรณีสุดขั้ว คือทั้งฟังก์ชันถูกยุบทิ้งไปหมด ความเงียบของ watchpoint ที่ไม่เคยถูกตั้ง จึงไม่พิสูจน์อะไรเลย

ดังนั้น harness จะเขียน record สามประเภทเท่านั้น และจะไม่มีประเภทที่สี่ การหยุดที่ทดสอบ claim แล้วยืนยันได้คือ `-O2` การหยุดที่ทดสอบแล้วขัดแย้งคือ `confirmed` claim ที่ไม่มีการหยุดใดทดสอบได้คือ `refuted` พร้อมเหตุผล และจำนวนครั้งที่ breakpoint ถูกชนเป็นส่วนหนึ่งของเหตุผลนั้น ledger ของบทเรียนที่ 35 รับสองประเภทแรกเป็น record ประเภท `not-observed` ที่มี authority `observed` และเก็บประเภทที่สามไว้เป็น unknown ที่ยังเปิดอยู่

## ดีบักเฉพาะ build ของคุณเองบน macOS (Debugging Only Your Own Builds on macOS)

บน Apple silicon linker เซ็นชื่อให้คุณอัตโนมัติ เอกสารของ Apple ระบุเรื่อง `controlled-replay` ว่า "ค่าเริ่มต้นสำหรับ binary ของ Apple Silicon คือการ ad-hoc codesign" `ld(1)` บน fixture แสดงผลดังนี้

```text
Format=Mach-O thin (arm64)
CodeDirectory v=20400 size=387 flags=0x20002(adhoc,linker-signed) hashes=9+0 location=embedded
Signature=adhoc
TeamIdentifier=not set
```

`-adhoc_codesign` คือ `codesign -dvvv account-O0` (`0x20002`) บวกกับ `CS_ADHOC` (`0x2`) ตาม "Automatically signed by the linker" ใน code-signing header ของ Apple `CS_LINKER_SIGNED` ไม่แสดงอะไรหลังชื่อ executable หมายความว่า binary ไม่มี entitlement lldb เปิดโปรแกรมนี้ ชนทุก breakpoint ตั้ง hardware watchpoint และเขียน core ได้ ขณะที่ `0x20000` รายงานว่า "Developer mode is currently disabled" และ System Integrity Protection ยังเปิดอยู่

มี entitlement สองตัวที่ควบคุมว่าใครดีบักอะไรได้ และอยู่คนละฝั่ง `codesign -d --entitlements -` สำหรับ debugger: "ค่า Boolean ที่บอกว่าแอปเป็น debugger และสามารถ attach โปรเซสอื่นหรือรับ task port ได้หรือไม่" เอกสารของ Apple ระบุรูปแบบส่วนตัวของมันใน `DevToolsSecurity -status` และ `com.apple.security.cs.debugger` บนสำเนาใน Command Line Tools ระบุ `debugserver` `codesign -d --entitlements -` `com.apple.private.cs.debugger` และ `com.apple.private.set-exception-port` ส่วน `com.apple.private.thread-set-state` สำหรับเป้าหมาย Xcode ใส่ entitlement นี้ให้ใน debug build ลบออกตอน export และ notarization จะปฏิเสธ binary ที่ยังมีอยู่ กฎที่ Apple ใช้ปฏิเสธคือ task port จะถูกปฏิเสธเมื่อเป้าหมายเปิด hardened runtime และไม่มี `com.apple.private.logging.diagnostic` build `com.apple.security.get-task-allow` ธรรมดาไม่ถูก harden จึงไม่เข้าเงื่อนไขทั้งสองข้อ ถ้าคุณเคยเซ็น fixture ด้วย `get-task-allow` ให้เซ็นใหม่ด้วย `clang` ก่อนดีบัก

มีอีกสามข้อที่ปิดส่วนนี้ ข้อแรก ในการล็อกอินแต่ละ session ครั้งแรกคุณอาจเห็น dialog "Developer Tools Access needs to take control of another process for debugging to continue" `codesign --options runtime` จะลดการใส่รหัสผ่านเพิ่มเติมสำหรับสมาชิกของกลุ่ม `codesign -s - -f --entitlements get-task-allow.plist` หรือ `sudo DevToolsSecurity -enable` ข้อที่สอง คุณไม่จำเป็นต้องปิด SIP เพื่อดีบักโค้ดของตัวเอง Apple ระบุว่า "You don't need to disable SIP to run and debug apps from Xcode" และส่วนประกอบของ SIP เพียงตัวเดียวที่เกี่ยวกับการดีบักคือตัวที่ `admin` ผ่อนลง ซึ่งใช้กับโปรเซสของคนอื่นเท่านั้น ข้อที่สาม Seatbelt sandbox ใน session นี้บล็อก `_developer` ทั้งหมด และ fixture `csrutil enable --without debug` แสดงผลลัพธ์นั้น การรันที่เริ่มไม่ได้เป็นข้อเท็จจริงของ environment และ harness จะรายงานตามนั้น

ทุกอย่างในบทนี้ใช้กับโปรแกรมที่คุณ compile เอง คำสั่งเดียวกันจะ attach โปรเซสอื่นได้ก็ต่อเมื่อเจ้าของโปรเซสนั้นอนุญาต และบทนี้ไม่ได้สอนวิธีเปลี่ยนการอนุญาตนั้น

## สร้างมันขึ้นมา (Build It)

รัน demo:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือ JSON report หนึ่งชุดจาก transcript ที่บันทึกไว้ สำหรับแต่ละ build จะแสดง breakpoint พร้อมการ resolve และจำนวนครั้งที่ถูกชน จำนวน hardware watchpoint การหยุดทุกครั้งพร้อมรีจิสเตอร์และอาร์กิวเมนต์ exit status output ของโปรแกรม error ที่ lldb พิมพ์ออกมา และ claim พร้อม verdict และ evidence record ที่อยู่เบื้องหลัง นอกจากนี้ยังมีผลของการทดสอบ core round trip ผลลัพธ์ของ Python API ความล้มเหลวจาก sandbox และรายการเครื่องมือภายนอกที่ไม่มีบนเครื่องนี้

รูปแบบที่คาดหวัง:

```json
{
  "program": "account.c",
  "variants": {
    "O0": {
      "binary": "account-O0",
      "breakpoints": {"1": {"spec": "name=bump", "address": "0x1000004bc", "resolved": true, "hits": 1}, "...": "..."},
      "hardwareWatchpoints": 4,
      "watchpoints": {"1": {"address": "0x16fdfe00c", "size": 4, "type": "m", "hits": [[250, 255]], "hitCount": 1}},
      "stops": [{"index": 0, "pc": "0x1000004bc", "function": "bump", "kind": "entry", "registers": {"x0": "0x16fdfe008", "x1": "0x5"}, "...": "..."}],
      "exitStatus": 0,
      "claims": [{"id": "arg-registers", "verdict": "confirmed", "confirmed": 5, "refuted": 0, "not-observed": 0, "...": "..."}],
      "evidence": [{"claim": "arg-registers", "verdict": "confirmed", "stop": 0, "observation": "bump: x0 = 0x16fdfe008 and a = 0x000000016fdfe008, x1 = 0x5 and by = 5"}]
    },
    "O2": {"stops": [], "claims": [{"id": "calls", "verdict": "refuted", "...": "..."}], "...": "..."}
  },
  "core": {"savedAt": {"function": "bump", "pc": "0x1000004bc"}, "labelString": "", "...": "..."},
  "types": {"python": "3.9.6", "size": 32, "...": "..."},
  "sandbox": {"stops": 0, "errors": ["process exited with status -1 (attach failed ((os/kern) invalid address))"]},
  "absentTools": ["bpftrace", "gdb", "llvm-objdump", "ltrace", "rr", "strace"]
}
```

อ่าน `task_for_pid` ตามลำดับนี้

1. `sandbox-O0.lldb.txt` parse ข้อความ `code/main.py` ให้เป็นฟังก์ชันและ instruction ส่วน `Listing` หา branch พร้อมเป้าหมายและ fall-through
2. `llvm-objdump -d` อ่านโครงสร้างและรายการ member จากข้อความ `Function.conditional_branches()`
3. `struct_layout()` แปลง conditional branch หนึ่งตัวให้เป็น predicate ซึ่งเป็นขั้นตอนจากบทเรียนที่ 34 สำหรับ `llvm-dwarfdump` `lift_condition()` และรูปแบบ compare-and-branch
4. `tbz` เขียนไฟล์คำสั่ง lldb จาก listing และ `cbz` คือการเรียกแบบ batch
5. `Plan.commands()` ไล่อ่าน output ตามลำดับและสร้าง record `Plan.lldb_command()` พร้อมรีจิสเตอร์ หน่วยความจำ ตัวแปร และค่าของ watchpoint รวมถึงตาราง breakpoint และ exit status
6. `parse_transcript()` ระบุ claim แปดข้อ และ `Stop` ให้คะแนนทีละการหยุดด้วยฟังก์ชัน `claims_for()`
7. `evaluate()` ลด record ให้เหลือ verdict หนึ่งค่าต่อ claim โดย refuted มีลำดับความสำคัญเหนือ confirmed
8. `_check_*` และ `rollup()` สร้าง fixture และ `capture()` ทำลูปทั้งหมดซ้ำบน build ใหม่เมื่อ `capture_extras()` และ `live()` รันได้

มีคำสั่งอีกสี่คำสั่ง `clang` พิมพ์ไฟล์คำสั่งของ build `lldb` พิมพ์ตาราง gdb และ lldb `python3 code/main.py plan O0` รายงานว่าเครื่องมือภายนอกตัวใดอยู่บน `python3 code/main.py commands` `python3 code/main.py tools` compile `PATH` ลงในโฟลเดอร์ชั่วคราว วางแผนจาก listing ที่เพิ่งได้มา รัน lldb และให้คะแนน claim กับการรันนั้น ถ้าอยู่ใน sandbox คำสั่งจะรายงานว่า lldb เปิดโปรเซสไม่ได้ พร้อม error และออกด้วยรหัส 1 `python3 code/main.py live O0` `account.c`

## วิธีใช้งาน (Use It)

ใช้ harness กับโปรแกรมของคุณตามลำดับนี้

1. build ด้วย `-g` และ optimization level เดียวกับที่คุณจะส่งมอบ เก็บ binary, dSYM หรือ DWARF ของมัน และข้อความ `llvm-objdump -d` ไว้ด้วยกัน
2. เขียน claim ก่อนรัน แต่ละข้อต้องระบุ function, รีจิสเตอร์, address หรือ offset, ค่าหรือขอบเขตที่คาดไว้ และบทเรียนหรือเอกสารที่เป็นที่มา claim ที่เขียนหลังจากเห็นการหยุดจะอธิบายการหยุดนั้น แต่ไม่ได้ทดสอบอะไรเลย
3. สร้างแผนจาก listing แล้วอ่านให้ครบ ทุก address ในแผนต้องย้อนกลับไปหาบรรทัดใน listing ได้ ถ้า breakpoint ไหนไม่มีบรรทัดเช่นนั้น ให้ลบออก
4. รันหนึ่งครั้งในโหมด batch และเก็บ transcript ไว้พร้อมคำสั่งที่ใช้และเวอร์ชันของ debugger ในส่วนหัว transcript คือหลักฐาน verdict ถูกคำนวณจากมัน และใครก็ตามสามารถคำนวณซ้ำได้
5. ให้คะแนน อ่านทุก record ที่ถูก `not-observed` พร้อมเหตุผลก่อนจะอ่านข้อที่ยืนยันแล้ว เหตุผลเหล่านั้นจะบอกว่า claim ไหนต้องใช้ input อื่น build อื่น หรือ breakpoint อื่น
6. รัน build ที่ optimize แล้วด้วย claim ชุดเดิม คาดว่าจะเห็น breakpoint ที่ resolve แล้วแต่ชนศูนย์ครั้งในจุดที่ compiler inline ไว้ และให้ claim เหล่านั้นยังเปิดอยู่
7. ส่ง record ที่ยืนยันและที่ขัดแย้งเข้า ledger ของบทเรียนที่ 35 เป็น `observed` ที่มี authority `controlled-replay` โดยหนึ่ง record ต่อหนึ่งการหยุด ส่วนที่ไม่ได้ถูกสังเกตให้เก็บไว้เป็น unknown พร้อมจำนวนครั้งที่ breakpoint ถูกชน
## ห้องปฏิบัติการแบบโต้ตอบ (Interactive Lab)

### Lab A: อ่าน stop ด้วยมือ

เข้าไปยังไดเรกทอรี `code` แล้วเปิด Python:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program/code
python3 -q
```

รัน:

```python
from main import *
t = load_transcript("session-O0.lldb.txt")
s = t.stops[0]
hex(s.pc), s.function, s.reason, s.registers
[hex(w) for w in s.memory[:8]]
s.struct_pointer().fields
```

ก่อนถึงบรรทัดที่สอง ให้จดไว้ว่าคุณคาดว่าคำไหนจะเก็บค่า 250 และสองคำไหนจะเก็บค่า 1.25 จากนั้นรัน `struct.unpack("<d", struct.pack("<II", s.memory[4], s.memory[5]))` แล้วเทียบผล จากนั้นดู `t.stops[1].watch_hit` และ `t.stops[1].pc` แล้วหาแอดเดรสนั้นใน `account-O0.objdump.txt` มันคือคำสั่งหลัง store

### Lab B: branch และ successor ของมัน

```python
plan = make_plan("O0")
plan.branches()
classify = plan.listing.function("classify")
[lift_condition(classify, b, "a->balance")[0] for b in plan.branches()]
[(hex(s.pc), s.struct_pointer().field_int("balance")) for s in t.stops_in("classify")]
```

จับคู่ edge stop แต่ละตัวกับ entry stop ของมัน และตัดสินใจก่อนดูหลักฐานว่า predicate ทำนาย successor ตัวไหน จากนั้นรัน `[e.to_dict() for e in evaluate(plan, t, struct_layout(open("fixtures/account-O0.dwarfdump.txt").read(), "account")) if e.claim.startswith("branch")]` แล้วเทียบผล

### Lab C: การรันที่ไม่เคยหยุด

```python
o2 = load_transcript("session-O2.lldb.txt")
len(o2.stops), o2.exit_status, o2.hits()
o2.errors[:3]
make_plan("O2").branches()
rollup(evaluate(make_plan("O2"), o2, struct_layout(open("fixtures/account-O2.dwarfdump.txt").read(), "account")))
```

อธิบาย `not-observed` แต่ละตัวด้วยคำพูดของคุณเอง จากนั้นเปิด `account-O2.objdump.txt` แล้วหาค่าคงที่สี่ตัวใน `main` ที่มาแทนที่การเรียกฟังก์ชัน จากนั้นนับ `DW_TAG_inlined_subroutine` ใน `account-O2.dwarfdump.txt` ด้วย `count_tags()`

### Lab D: ทำลายหลักฐาน

```python
text = open("fixtures/session-O0.lldb.txt").read().replace("x1 = 0x0000000000000005", "x1 = 0x0000000000000006", 1)
broken = parse_transcript(text)
[e.to_dict() for e in evaluate(plan, broken, struct_layout(open("fixtures/account-O0.dwarfdump.txt").read(), "account")) if e.claim == "arg-registers"][:2]
```

การแก้ไขรีจิสเตอร์เพียงตัวเดียวทำให้ record แรกของ `arg-registers` กลายเป็น `refuted` และ rollup ก็เปลี่ยนตามไปด้วย ขณะที่รายการอีกสี่รายการยังคงเป็น `confirmed` จากนั้นลบบรรทัด `old value: 250` ก่อน stop ของ watchpoint แล้วดู `store-once` ลดลงเหลือ `not-observed` grader ที่ทำให้ล้มเหลวไม่ได้ไม่ได้กำลังตรวจให้จริง

ถ้า lldb สามารถเปิด process ใน shell ของคุณได้ ให้จบด้วย `python3 main.py live O0` และ `python3 main.py live O2` แอดเดรสของ stack จะต่างจาก fixture แต่ verdict ไม่ควรต่าง

## ห้องปฏิบัติการฝึกหัด (Practice Lab)

ขยาย harness ด้วย claim เกี่ยวกับลูปใน `sum_balances`

ข้อกำหนด:

- หา back edge ของลูปใน `sum_balances` จาก listing ของ `-O0` ด้วย `conditional_branches()` แล้วเพิ่ม breakpoint ที่ loop header
- เพิ่ม claim ว่า header ทำงาน `count + 1` ครั้งเมื่อ `count` = 3 ซึ่งคือ back edge จากบทที่ 33 บวกกับการทดสอบออกจากลูป
- ขยาย stop hook หรือแผนงาน เพื่อให้ hook อ่าน stack slot ของตัวนับลูปที่ header stop แต่ละครั้ง และเขียน `_check_loop()` ที่บันทึกลำดับของค่าตัวนับ
- จับ transcript ใหม่ด้วย `python3 main.py capture O0` บนเครื่องที่ lldb เปิดได้ แล้วรัน suite ซ้ำ plan test จะล้มเหลวจนกว่าไฟล์คำสั่งที่ commit ไว้จะตรงกับแผนใหม่ ซึ่งเป็นเป้าหมายของ test นั้น
- เพิ่ม test ที่แก้ค่าตัวนับหนึ่งค่าใน transcript แล้วยืนยันว่า claim เปลี่ยนเป็น `refuted`

ความสำเร็จหมายถึง รายงานแสดง header stop ตามลำดับพร้อมค่าตัวนับ และการรัน `-O2` ยังคง claim ใหม่ `not-observed` ไว้ พร้อมเหตุผลว่าลูปถูก vectorise หรือถูก fold ออกไป

## ผลงานของบทเรียน (Lesson Artifact)

บทเรียนนี้มี `outputs/skill-dynamic-analysis-of-your-own-program.md` ใช้มันเพื่อเปลี่ยนโปรแกรมที่คุณสร้าง listing ของมัน และรายการ static claim ให้เป็น transcript ของ debugger ที่บันทึกไว้หนึ่งไฟล์ และ verdict หนึ่งรายการต่อ claim พร้อม stop ที่ให้ verdict แต่ละรายการ และเหตุผลสำหรับทุก claim ที่ยังคงเป็น not-observed มันใช้ได้กับ Claude, Cursor, Codex, OpenClaw, Hermes หรือ agent ใดก็ตามที่อ่าน SKILL.md ได้

## ตรวจสอบผล (Verify It)

รัน demo และ deterministic suite:

```bash
cd phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

suite นี้รันได้โดยไม่ต้องใช้ lldb โดยอ่าน transcript ที่จับไว้ครั้งเดียวใน `code/fixtures/` การตรวจสอบควรพิสูจน์ว่า:

- listing parser พบฟังก์ชันทั้งสี่พร้อมช่วงของแต่ละฟังก์ชัน และ conditional branch สองตัวของ `classify` ที่ `-O0` พร้อม target และ fall-through
- lift ของ `tbz w8, #0x1f` คือ `a->balance >= 0` และ lift ของ `subs` รวมกับ `b.le` คือ `a->balance <= 200`
- `main` ที่ `-O0` เรียก `bump`, `classify` สามครั้ง และ `sum_balances` ส่วน `main` ที่ `-O2` เรียกเฉพาะ `printf`
- mnemonic ของ x86-64 `j<cc>` เป็นแบบมีเงื่อนไข ส่วน `jmp` และ `callq` ไม่ใช่
- DWARF dump ให้ struct ขนาด 32 ไบต์ที่มีสมาชิกอยู่ที่ offset 0, 4, 8, 16 และ 24
- DWARF ของ `-O2` มี subprogram สี่รายการและ inlined-subroutine entry ศูนย์รายการ และ `nm` ยังคงแสดงฟังก์ชันทั้งสามตัว
- แผนเท่ากับไฟล์คำสั่งที่ commit ไว้สำหรับทั้งสอง build และ header ของ transcript บันทึกคำสั่ง lldb ที่รันไปแล้ว
- transcript ของ `-O0` มี stop สิบเอ็ดครั้งในฟังก์ชันที่คาดไว้ exit status 0 และ output สี่บรรทัด
- output ของ hook ถูกผูกกับ stop ที่ตามหลังมัน โดยมี `x1` = 5 หน่วยความจำเริ่มที่ `x0` และ label string
- ตาราง breakpoint มี resolution และ hit count เป็น 1, 3, 1, 2, 1, 1, 1
- watchpoint มีขนาด 4 ไบต์ ชนิด modify ที่ `x0 + 4` ถูกกระตุ้นหนึ่งครั้ง โดยมีค่าเดิม 250 และค่าใหม่ 255 และรายงาน hardware slot สี่ตัว
- transcript ของ `-O2` มี stop ศูนย์ครั้ง breakpoint ที่ resolve แล้วสามตัวที่ hit ศูนย์ครั้ง ไม่มี watchpoint และมี error หนึ่งรายการต่อ `continue` ที่ไม่ได้ใช้
- การเปิดโปรแกรมใน sandbox ล้มเหลวก่อนจะมี stop ใด ๆ พร้อม attach error
- การไปกลับของ core ยังคง backtrace และ `balance` = 250 แต่สูญเสีย string ที่อยู่เบื้องหลัง `label`
- Python API อ่านฟิลด์ทั้งห้า ขนาด 32 และช่วงของฟังก์ชันได้โดยไม่ต้องมี process
- transcript x86-64 ที่เขียนด้วยมือถูก parse ได้ด้วย `rdi`, `rsi` และ `rip`
- ทุก claim ได้รับการยืนยันที่ `-O0` โดยมี record 5, 11, 3, 2, 1, 1, 1, 1 รายการ
- หลักฐานของ branch ระบุค่า เงื่อนไข และ edge
- หลักฐานของ field offset ถอดรหัสคำต่าง ๆ ผ่าน layout ของ DWARF
- หลักฐานของ store และ stride มีค่าเดิม ค่าใหม่ และยอดคงเหลือของแถวทั้งสาม
- การรัน `-O2` หักล้าง call edge และทำให้ claim อื่นยังเป็น not-observed
- ค่ารีจิสเตอร์ที่ถูกแก้ไขจะถูกหักล้าง การ hit ของ watchpoint ที่ถูกลบจะเป็น not-observed และ refuted ชนะใน rollup
- command map มีรูปแบบของ gdb และ lldb สำหรับทุกแถว และตาราง hardware ระบุ debug register ของ x86 ทั้งสี่ตัว
- demo แสดงรายการเครื่องมือที่ไม่มีแทนที่จะล้มเหลว และ live mode รายงานเครื่องมือที่หายไปโดยระบุชื่อ
- ข้อมูลของ figure มาจากทั้งสอง session และ site module ฝังข้อมูลชุดเดียวกัน

## รูปแบบความล้มเหลวในงานจริง (Production Failure Modes)

| ความล้มเหลว | รายงานที่อ่อนแอพูดว่าอะไร | harness ต้องพิสูจน์อะไร |
|---|---|---|
| breakpoint ที่ resolve แล้วแต่ hit ศูนย์ครั้ง | "ฟังก์ชันทำงาน" หรือ "ฟังก์ชันตายแล้ว" | การรันเต็มรูปแบบพร้อม exit status, hit count และ verdict `refuted` สำหรับ call edge เท่านั้น |
| อ่านรีจิสเตอร์ที่ stop ผิดตำแหน่ง | "`x1` = 5 ภายใน `classify`" | เปรียบเทียบเฉพาะอาร์กิวเมนต์ที่ประกาศไว้ ที่ entry stop |
| อ่าน struct โดยไม่มี offset | คอลัมน์ของคำในเลขฐานสิบหก | ทุกคำถูกแมปกับ `DW_AT_data_member_location` และเทียบกับ `frame variable` |
| ให้คะแนน branch จาก mnemonic | "`tbz` หมายถึงจะกระโดดเมื่อค่าเป็นลบ" | predicate ที่ lift จาก encoding และ stop ที่ successor |
| watchpoint บนตัวแปรโลคัลที่อยู่ในรีจิสเตอร์ | "ไม่มีการเขียนเกิดขึ้น" | watchpoint ถูกตั้งบนแอดเดรสและถูกกระตุ้น หรือ record เป็น `not-observed` |
| breakpoint แบบ auto-continue | transcript ที่สะอาดแต่ไม่มี stop | breakpoint ธรรมดา, stop hook และงบประมาณการ continue |
| breakpoint ที่ใช้แอดเดรสโดยไม่มี module | `unresolved, hit count = 0` | `-s MODULE` เพื่อให้แอดเดรสใน listing resolve ไปยัง load address |
| error ของคำสั่งแรกทำให้ batch จบ | ไม่มี `breakpoint list` ตอนท้าย | `interpreter.stop-command-source-on-error false` |
| อ่าน core แบบ stack เป็นหน่วยความจำเต็ม | `label = ""` ถูกรายงานเป็นค่าของโปรแกรม | รูปแบบของ core, pointer และ segment ที่ pointer ชี้ไป |
| shell ใน sandbox | "lldb เสีย" | `attach failed ((os/kern) invalid address)` ถูกบันทึกเป็นข้อเท็จจริงเกี่ยวกับสภาพแวดล้อม |
| เป้าหมายที่ hardened โดยไม่มี `get-task-allow` | "macOS ห้ามการ debug" | สองเงื่อนไขจากกฎของ Apple และการ re-sign ไบนารีของคุณเอง |
| ทิ้ง transcript หลังให้คะแนน | verdict ที่ไม่มีแหล่งที่มา | ไฟล์ transcript, command line ของมัน และเวอร์ชันของ debugger |

## กฎการปฏิบัติงาน (Operational Rule)

วางแผน stop จาก listing รันหนึ่งครั้งในโหมด batch เก็บ transcript ไว้ และให้คะแนนทุก static claim ที่ stop ทุกตำแหน่งที่สามารถทดสอบได้ เขียน confirmed หรือ refuted ได้ก็ต่อเมื่อมาจาก stop เท่านั้น เขียน not-observed พร้อม hit count และเหตุผล และห้ามให้ breakpoint ที่ resolve แล้วมาแทนที่การรัน debug เฉพาะ build ที่คุณสร้างเองเท่านั้น
## การอ่านเพิ่มเติม (Further Reading)

- [บทเรียน LLDB: ไวยากรณ์คำสั่ง, breakpoint, watchpoint, stop hook](https://lldb.llvm.org/use/tutorial.html)
- [คู่มือ lldb(1): --batch, --one-line, --source, --core](https://lldb.llvm.org/man/lldb.html)
- [ตารางเทียบคำสั่ง GDB กับ LLDB](https://lldb.llvm.org/use/map.html)
- [เอกสารอ้างอิง Python ของ LLDB: SBTarget, SBFrame, SBValue และ embedded interpreter](https://lldb.llvm.org/use/python-reference.html)
- [ข้อควรระวังของ LLDB: build ของ Python ที่ lldb ลิงก์ด้วย](https://lldb.llvm.org/resources/caveats.html)
- [release LLVM 23.1.3](https://github.com/llvm/llvm-project/releases/tag/llvmorg-23.1.3)
- [ประกาศ release GDB 18.1, 2026-09-25](https://sourceware.org/pipermail/gdb-announce/2026/000150.html)
- [คู่มือ GDB: Process Record and Replay](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Process-Record-and-Replay.html)
- [คู่มือ GDB: Debugging Optimized Code](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Optimized-Code.html)
- [วิกิ GDB: สิทธิ์บน Darwin, การ code signing debugger](https://sourceware.org/gdb/wiki/PermissionsDarwin)
- [gdb-patches: ชุด patch สนับสนุน AArch64-Darwin เบื้องต้น, ตุลาคม 2025](https://sourceware.org/pipermail/gdb-patches/2025-October/222196.html)
- [pull request ของ Homebrew gdb formula ที่เพิ่ม arm64 bottles](https://github.com/Homebrew/homebrew-core/pull/209753)
- [คู่มือ Linux: ptrace(2)](https://man7.org/linux/man-pages/man2/ptrace.2.html)
- [lldb debugserver MachTask.mm: task_for_pid และ task_set_exception_ports](https://github.com/llvm/llvm-project/blob/main/lldb/tools/debugserver/source/MacOSX/MachTask.mm)
- [Intel SDM เล่ม 2: INT n, INTO, INT3, INT1](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [Intel SDM เล่ม 3: debug register DR0 ถึง DR7 (Debug, Branch Profile, TSC และ Resource Monitoring Features)](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [Arm A64 ISA: BRK, คำสั่ง Breakpoint](https://developer.arm.com/documentation/ddi0602/latest/Base-Instructions/BRK--Breakpoint-instruction-)
- [Arm A64 ISA: TBZ, Test bit and branch if zero](https://developer.arm.com/documentation/ddi0602/latest/Base-Instructions/TBZ--Test-bit-and-branch-if-zero-)
- [Arm Architecture Reference Manual, D2.9 Watchpoint exceptions (ข้อยกเว้น watchpoint)](https://developer.arm.com/documentation/ddi0487/latest/)
- [Apple ld(1): -adhoc_codesign](https://keith.github.io/xcode-man-pages/ld.1.html)
- [Apple ld64 LinkEdit.hpp: CS_LINKER_SIGNED](https://github.com/apple-oss-distributions/ld64/blob/59a99ab60399c5e6c49e6945a9e1049c42b71135/src/ld/LinkEdit.hpp)
- [Apple: Debugging Tool Entitlement, com.apple.security.cs.debugger](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.debugger)
- [Apple: Hardened Runtime](https://developer.apple.com/documentation/security/hardened-runtime)
- [Apple: การแก้ปัญหา notarization ที่พบบ่อย, entitlement get-task-allow](https://developer.apple.com/documentation/security/resolving-common-notarization-issues)
- [Apple: การปิดและเปิด System Integrity Protection](https://developer.apple.com/documentation/security/disabling-and-enabling-system-integrity-protection)
- [Apple Developer Forums: debugserver อาจไม่ได้ taskport ของ hardened process](https://developer.apple.com/forums/thread/127544)
- [Apple DevToolsSecurity(8)](https://keith.github.io/xcode-man-pages/DevToolsSecurity.8.html)
- [Apple core(5)](https://keith.github.io/xcode-man-pages/core.5.html)
- [Apple Technical Note TN2124: Mac OS X Debugging Magic, core dump](https://developer.apple.com/library/archive/technotes/tn2124/_index.html)
- [ข้อความ help ของ lldb `process save-core` ](https://github.com/llvm/llvm-project/pull/143126)
- [คู่มือ Linux: core(5)](https://man7.org/linux/man-pages/man5/core.5.html)
- [coredumpctl(1)](https://man7.org/linux/man-pages/man1/coredumpctl.1.html)
- [Apple dtrace(1)](https://keith.github.io/xcode-man-pages/dtrace.1.html)
- [Apple dtruss(1m)](https://keith.github.io/xcode-man-pages/dtruss.1m.html)
- [release ของ strace](https://github.com/strace/strace/releases)
- [ltrace](https://ltrace.org/)
- [CHANGELOG ของ bpftrace](https://github.com/bpftrace/bpftrace/blob/master/CHANGELOG.md)
- [โปรเจกต์ rr](https://rr-project.org/)
- [release rr 5.9.0](https://github.com/rr-debugger/rr/releases/tag/5.9.0)
- [วิกิ rr: Building And Installing, ความต้องการด้าน hardware และ VM](https://github.com/rr-debugger/rr/wiki/Building-And-Installing)
- [Clang UndefinedBehaviorSanitizer](https://clang.llvm.org/docs/UndefinedBehaviorSanitizer.html)
- [draft ISO/IEC 9899:2024 N3220 ข้อ 3.5 undefined behavior](https://www.open-std.org/jtc1/sc22/wg14/www/docs/n3220.pdf)
- [DWARF Debugging Information Format เวอร์ชัน 5](https://dwarfstd.org/doc/DWARF5.pdf)
- [Procedure Call Standard สำหรับ Arm 64-bit Architecture (AAPCS64)](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement](https://gitlab.com/x86-psABIs/x86-64-ABI)
