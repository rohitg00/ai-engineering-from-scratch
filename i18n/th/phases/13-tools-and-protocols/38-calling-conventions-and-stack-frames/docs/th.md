# ธรรมเนียมการเรียกฟังก์ชันและ stack frame: System V, Windows x64 และ AArch64 (Calling Conventions and Stack Frames: System V, Windows x64, and AArch64)

> disassembly แสดงให้เห็นว่าฟังก์ชันอ่าน register ตัวไหนบ้าง แต่มีเพียง ABI เท่านั้นที่บอกว่า register เหล่านั้นหมายความว่าอะไร และ ABI ถูกเลือกจาก object header ดังนั้นบทเรียนนี้จะอ่าน header ก่อน จากนั้นตรวจสอบทุก register กับกฎที่กำหนดค่านั้นไว้

**Type:** Build
**Languages:** Python, TypeScript, C, x86-64 and AArch64 assembly
**Prerequisites:** Phase 13 · 32 (ELF from scratch), Phase 13 · 33 (disassembly and control flow)
**Time:** ~140 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เลือก calling convention จาก object header: ELF x86-64 ใช้ System V psABI, COFF AMD64 ใช้ Microsoft x64, ELF AArch64 ใช้ AAPCS64, Mach-O arm64 ใช้รูปแบบของ Apple
- ถอดรหัส prologue ของฟังก์ชันหนึ่งทีละไบต์สำหรับแต่ละ ABI และระบุตำแหน่ง offset จาก entry stack pointer ของ saved register ทุกตัว return address และ frame pointer
- อนุมานพารามิเตอร์ register ของฟังก์ชันจาก register ที่ฟังก์ชันอ่านก่อนที่จะเขียนค่าให้ และอนุมาน stack argument slot จากคำสั่ง load ที่อยู่เหนือ entry stack pointer
- แยกลำดับ register อิสระของ System V ออกจาก positional slot ของ Microsoft x64 และแยกทั้งสองแบบออกจากตัวนับ NGRN และ NSRN ของ AAPCS64
- ตรวจสอบทุกการอนุมานกับ source signature, กฎในสเปก และ unwind data ของ compiler เองใน `.pdata`, `.xdata` และ `.eh_frame`
- เปรียบเทียบว่า Ghidra, IDA, Binary Ninja, radare2, rizin และ angr ตั้งชื่อและกู้คืนข้อมูลเดียวกันอย่างไร และบันทึกว่า output ของเครื่องมือเหล่านี้ไม่ตรงกับ source ตรงจุดใด

## ปัญหา (The Problem)

คุณคอมไพล์ `convention.c` สำหรับ Linux x86-64 ที่ `-O2` แล้วถาม radare2 6.2.4 ถึงอาร์กิวเมนต์ของ `eight_args` เครื่องมือตอบมาเจ็ดตัว: `rdi`, `rsi`, `rdx`, `r8`, `r9`, `rsp+0x8` และ `rsp+0x10` ส่วน C source มีพารามิเตอร์แปดตัว bytes อ่าน `%rcx` เพียงครั้งเดียว ใน `leaq (%rdx,%rcx), %rax` และการกู้ตัวแปรของเครื่องมือไม่ได้นับ register ที่ปรากฏเฉพาะภายใน address

```figure
re-38-three-frames
```

จากนั้นคุณเปิด build สำหรับ Windows ของไฟล์เดียวกันใน rizin 0.9.1 เครื่องมือรายงาน convention เป็น `amd64` และพบ `r8`, `rcx`, `rdx` และ stack slot สามตัว object เป็น COFF ดังนั้น convention คือ Microsoft x64, register argument ตัวที่สี่คือ `r9` และมี stack slot สี่ตัว เครื่องมือทั้งสองพลาด register ต่างกันจาก source เดียวกัน

listing คือลำดับของคำสั่ง ส่วน calling convention คือสัญญาที่อยู่นอก listing: register ใดถือ argument, register ใดที่ callee ต้องคงค่าไว้, return address และ stack argument อยู่ที่ใด และ caller ต้องเหลืออะไรไว้เหนือ stack pointer เอกสารสี่ฉบับกำหนดสัญญาที่สำคัญในที่นี้ System V AMD64 psABI (Version 1.0, build ลงวันที่ 12 มีนาคม 2025) sections 3.2.1 ถึง 3.2.3 หน้า Microsoft x64 calling convention, stack usage และหน้า prolog and epilog (วันที่หน้าตั้งแต่ 2018-12-17 ถึง 2025-03-19) Arm AAPCS64 release 2025Q4 (23 มกราคม 2026) sections 6.1 ถึง 6.9 หมายเหตุแพลตฟอร์ม arm64 ของ Apple บทเรียนนี้อ่านกฎเหล่านั้น นำไปใช้กับไฟล์ C หนึ่งไฟล์ที่คอมไพล์สามแบบ และสร้าง analyzer ที่แปลง listing ให้เป็นรายการที่ตรวจสอบแล้วของตำแหน่ง parameter, saved register และ frame offset

## Header เดียวเลือกชุดกฎ (One Header Picks the Rulebook)

`convention.c` มีฟังก์ชันสิบสองตัว: `leaf_add`, `eight_args`, `mixed`, `by_value`, `big_ret`, `sum_varargs`, `keeps` และ caller ห้าตัวของฟังก์ชัน `extern` ที่มีรูปร่างเหมือนกัน struct ใช้ `long long` เพราะ `long` มีขนาด 4 ไบต์บน target MSVC และ 8 ไบต์บนอื่นๆ และ struct ที่เปลี่ยนขนาดก็เปลี่ยน convention Apple clang 17.0.0 คอมไพล์มันเจ็ดครั้งจากเครื่องนี้: `-target x86_64-unknown-linux-gnu`, `x86_64-pc-windows-msvc` และ `aarch64-unknown-linux-gnu` ที่ `-O0` และ `-O2` และ `arm64-apple-macos` ที่ `-O2` ไม่มี header ของ Linux หรือ Windows ติดตั้งอยู่ ไฟล์จึงประกาศสิ่งที่ต้องใช้เอง และ include เฉพาะ `stdarg.h` และ `stddef.h` ของ clang เอง

`describe_object()` ใน `code/main.py` อ่านค่า magic number 4 ไบต์และ machine field หนึ่งค่า แล้วระบุ contract:

|Header|ฟิลด์|ค่า|ชุดกฎ|
|---|---|---|---|
| `7f 45 4c 46` ELF | `e_machine` ที่ offset 0x12 | 62 | System V AMD64 psABI |
| `64 86` COFF | `Machine` ที่ offset 0 | 0x8664 | Microsoft x64 |
| `7f 45 4c 46` ELF | `e_machine` | 183 | AAPCS64 |
| `cf fa ed fe` Mach-O 64 | `cputype` ที่ offset 4 | 0x0100000c | AAPCS64 พร้อมความแตกต่างของ Apple |

สัญญาทั้งสามไม่ตรงกันเกือบทุกแถวในตารางถัดไป ทุกค่าอ้างอิงมาจากเอกสารที่ระบุในแถว header และทุกค่าถูกตรวจสอบด้วย test กับ fixture

|กฎ|System V psABI|Microsoft x64|AAPCS64|
|---|---|---|---|
| อาร์กิวเมนต์จำนวนเต็ม | `%rdi %rsi %rdx %rcx %r8 %r9`, register ว่างถัดไป | `RCX RDX R8 R9`, ตามตำแหน่ง | `x0` ถึง `x7`, ตาม NGRN |
| อาร์กิวเมนต์ floating-point | `%xmm0` ถึง `%xmm7`, register ว่างถัดไป | `XMM0` ถึง `XMM3`, ตามตำแหน่ง | `v0` ถึง `v7`, ตาม NSRN |
| ผลลัพธ์จำนวนเต็ม | `%rax` แล้วต่อด้วย `%rdx` | `RAX` | `x0` แล้วต่อด้วย `x1` |
| ผลลัพธ์ floating-point | `%xmm0` แล้วต่อด้วย `%xmm1` | `XMM0` | `v0` |
| ผลลัพธ์ใหญ่เกินกว่าจะใส่ใน register | address ส่งผ่านใน `%rdi` "as if it were the first argument", คืนค่าใน `%rax` | pointer อยู่ใน `RCX`, อาร์กิวเมนต์ถูกเลื่อนไปทางขวา, คืนค่าใน `RAX` | address อยู่ใน `x8`, `x0` ถึง `x7` ไม่ถูกแตะต้อง |
| Callee-saved | `%rbp %rbx %r12` ถึง `%r15` | `RBX RBP RDI RSI RSP R12` ถึง `R15`, `XMM6` ถึง `XMM15` | `r19` ถึง `r29`, `SP`, 64 บิตล่างของ `v8` ถึง `v15` |
| stack argument ตัวแรกเมื่อเข้าฟังก์ชัน | `8(%rsp)` | `40(%rsp)`, อยู่เหนือ shadow store ขนาด 32 ไบต์ | `0(sp)` |
| ใต้ stack pointer | red zone ขนาด 128 ไบต์ | "considered volatile" | ไม่มี red zone (Apple: 128 ไบต์) |
| การจัดแนวตอนเรียกฟังก์ชัน | `(%rsp + 8)` ต้องเป็นผลคูณของ 16 ตอนเข้าฟังก์ชัน | 16-byte aligned นอก prolog และ epilog | `SP mod 16 = 0` |
| ตัวบอก variadic | `%al` เก็บขอบเขตบนของจำนวน vector register ที่ใช้ | floats ถูกทำซ้ำใน integer register | ไม่มีใน register; Apple ใช้ stack slot ขนาด 8 ไบต์ |

## System V: ลำดับ register อิสระสองชุดและ Red Zone (System V: Two Independent Register Sequences and a Red Zone)

psABI 3.2.3 จัดประเภททุก eightbyte ของทุกอาร์กิวเมนต์เป็น INTEGER, SSE หรือ MEMORY แล้วกำหนด register จากสองรายการที่ไม่ส่งผลต่อกัน "INTEGER" ใช้ "the next available register of the sequence %rdi, %rsi, %rdx, %rcx, %r8 and %r9" SSE ใช้ `%xmm0` ถึง `%xmm7` "If there are no registers available for any eightbyte of an argument, the whole argument is passed on the stack" และ memory argument "are pushed on the stack in reversed (right-to-left) order"

`eight_args(a, b, c, d, e, f, g, h)` ที่ `-O2` มีขนาด 27 ไบต์:

```text
      10: 48 01 fe                     	addq	%rdi, %rsi
      13: 48 8d 04 0a                  	leaq	(%rdx,%rcx), %rax
      17: 48 01 f0                     	addq	%rsi, %rax
      1a: 4c 01 c0                     	addq	%r8, %rax
      1d: 4c 01 c8                     	addq	%r9, %rax
      20: 48 03 44 24 08               	addq	0x8(%rsp), %rax
      25: 48 03 44 24 10               	addq	0x10(%rsp), %rax
      2a: c3                           	retq
```

Register หกตัว แล้วตามด้วยการ load สองครั้งที่ `8(%rsp)` และ `16(%rsp)` Figure 3.3 ของ psABI วาง "memory argument eightbyte 0" ไว้ที่ `16(%rbp)` เมื่อ `%rbp` เป็น frame base ซึ่งคือ `8(%rsp)` ตอนเข้าฟังก์ชันก่อนมีการ push ใดๆ `g` อยู่ที่ 8 และ `h` อยู่ที่ 16

`mixed(int i, double d, long long l, float f)` แสดงรายการทั้งสอง ตัว int ใช้ `%edi` และ `%rsi` ซึ่งเป็น INTEGER register ตัวแรกและตัวที่สอง ตัว double และ float ใช้ `%xmm0` และ `%xmm1` ซึ่งเป็น SSE register ตัวแรกและตัวที่สอง คำสั่งแรกคือ `cvtsi2sd %edi, %xmm2` และ `%xmm2` เป็น scratch register ที่ฟังก์ชันเขียนค่าก่อนจะอ่าน analyzer ที่ถือว่า destination ของ `cvtsi2sd` เป็นการอ่าน จะสร้างอาร์กิวเมนต์ floating-point ตัวที่สามขึ้นมาเอง radare2 ทำแบบนั้นพอดี และรายงาน `mixed` เป็น `(double arg1, double arg2, double arg3)` ใน `xmm0`, `xmm1`, `xmm2`

`by_value(struct pair p)` ส่ง struct ขนาด 16 ไบต์เป็น INTEGER eightbyte สองตัวใน `%rdi` และ `%rsi` และคืนค่าด้วยวิธีเดียวกัน: `leaq 0x1(%rdi), %rax; leaq -0x1(%rsi), %rdx; retq` `big_ret(long long seed)` คืนค่า 32 ไบต์ ซึ่งเป็น class MEMORY และ psABI ระบุว่า "the caller provides space for the return value and passes the address of this storage in %rdi as if it were the first argument" `seed` ย้ายไปยัง `%rsi` และฟังก์ชันเริ่มต้นด้วย `movq %rdi, %rax` เพราะ "On return %rax will contain the address that has been passed in by the caller in %rdi"

Red zone เป็นลายเซ็นอีกอย่างของ System V psABI 3.2.2: "The 128-byte area beyond the location pointed to by %rsp is considered to be reserved and shall not be modified by signal or interrupt handlers." ที่ `-O0` `eight_args` คือ `pushq %rbp; movq %rsp, %rbp` และตามด้วยการเขียนหกครั้งไปยัง `-0x8(%rbp)` ถึง `-0x30(%rbp)` โดยไม่มี `subq` การเขียนเหล่านี้อยู่ต่ำกว่า stack pointer 48 ไบต์ build ของ `-O2` ที่ `sum_varargs` จองพื้นที่ 88 ไบต์ด้วย `subq $0x58, %rsp` แล้วเขียน register save area ที่ `-0x58(%rsp)` ลงไปจนถึง `-0x80(%rsp)`: ต่ำกว่า stack pointer 128 ไบต์ ซึ่งคือ red zone ทั้งหมด Build ไฟล์เดียวกันด้วย `-mno-red-zone` และ `leaf_add` จะได้ `pushq %rax` และ `addq $0x8, %rsp` เพื่อเก็บ local ขนาด 8 ไบต์เหนือ stack pointer

การเรียกแบบ variadic จะเพิ่ม register อีกหนึ่งตัว "%al is used as hidden argument to specify the number of vector registers used" ซึ่งเป็นขอบเขตบนตั้งแต่ 0 ถึง 8 `call_varargs` กำหนดค่านี้ด้วย `xorl %eax, %eax` ที่ `-O2` และ `movb $0x0, %al` ที่ `-O0` `sum_varargs` อ่านค่านี้ก่อนเป็นอันดับแรก: `testb %al, %al; je` จะข้ามการเก็บ `movaps %xmmN` แปดตัว เมื่อไม่ได้ใช้ vector register เลย
## Microsoft x64: ตำแหน่ง, shadow store และการไม่มี red zone (Microsoft x64: Positions, a Shadow Store, and No Red Zone)

กฎของ Microsoft ขึ้นอยู่กับตำแหน่ง "อาร์กิวเมนต์ชนิด integer ถูกส่งผ่านในรีจิสเตอร์ RCX, RDX, R8 และ R9 อาร์กิวเมนต์ชนิด floating point ถูกส่งผ่านใน XMM0L, XMM1L, XMM2L และ XMM3L" และ "อาร์กิวเมนต์ floating-point และ double-precision ใน 4 พารามิเตอร์แรกถูกส่งผ่านใน XMM0 - XMM3 ขึ้นอยู่กับตำแหน่ง" `mixed` เดียวกันจะถูกส่งเข้ามาเป็น `%ecx`, `%xmm1`, `%r8`, `%xmm3`: slot 0 เป็น int ดังนั้นคือ `RCX`; slot 1 เป็น double ดังนั้นคือ `XMM1`; slot 3 เป็น float ดังนั้นคือ `XMM3` `XMM0` และ `XMM2` ยังว่างอยู่

ฝั่ง caller ต้องเว้นพื้นที่ไว้ด้วย "caller ต้องจัดสรรพื้นที่เพียงพอสำหรับเก็บพารามิเตอร์รีจิสเตอร์ 4 ตัวเสมอ แม้ callee จะไม่รับพารามิเตอร์มากขนาดนั้นก็ตาม" เอกสารเรียกพื้นที่นี้ว่า shadow store หรือ home addresses และทั้งสี่ slot "เป็นของฟังก์ชันที่ถูกเรียกโดยพฤตินัย" ตอนเข้าฟังก์ชัน `0(%rsp)` คือ return address, `8(%rsp)` ถึง `39(%rsp)` คือ home ทั้งสี่ และอาร์กิวเมนต์บน stack ตัวแรกอยู่ที่ `40(%rsp)` `eight_args` ที่ `-O2` อ่านค่า `0x28(%rsp)`, `0x30(%rsp)`, `0x38(%rsp)`, `0x40(%rsp)` ได้เป็น 40, 48, 56, 64

ฝั่ง caller แสดงการคำนวณให้เห็น `call8` ที่ `-O2` คือ `subq $0x48, %rsp` จากนั้นเก็บค่า 5, 6, 7, 8 ที่ `0x20(%rsp)` ถึง `0x38(%rsp)` ก่อน `movl $1, %ecx` และคำสั่งที่เกี่ยวข้อง 72 bytes คือ 32 สำหรับ shadow store, 32 สำหรับอาร์กิวเมนต์บน stack สี่ตัว และ 8 เพื่อให้ return address อยู่บนขอบเขต 16 byte `call_varargs` มีแต่อาร์กิวเมนต์รีจิสเตอร์ แต่ยังจัดสรร `subq $0x28, %rsp`: 32 สำหรับ shadow store และ 8 สำหรับ alignment `keeps` push รีจิสเตอร์ nonvolatile สามตัว (24 bytes) และหลังจากนั้น `subq $0x20, %rsp` เพื่อให้ `ext` พบ shadow store ขนาด 32 bytes อยู่ต่ำกว่า return address

struct ทำตามกฎของตัวเอง "อาร์กิวเมนต์ที่ไม่พอดีกับ 8 bytes หรือมีขนาดไม่ใช่ 1, 2, 4 หรือ 8 bytes ต้องถูกส่งแบบ by reference" และ "อาร์กิวเมนต์ขนาด 16 bytes ถูกส่งแบบ by reference" ดังนั้น `by_value` จึงรับ pointer ไปยังสำเนาใน `%rdx` หลังจาก hidden result pointer ใน `%rcx` "caller ต้องจัดสรรหน่วยความจำสำหรับค่าที่ return แล้วส่ง pointer ไปยังค่านั้นเป็นอาร์กิวเมนต์ตัวแรก อาร์กิวเมนต์ที่เหลือจะถูกเลื่อนไปทางขวาหนึ่งตำแหน่ง" `call_pair` สร้างสำเนาที่ `0x20(%rsp)` ด้วย `movaps` ส่ง `leaq 0x20(%rsp), %rdx` ส่ง result buffer ด้วย `leaq 0x38(%rsp), %rcx` และอ่าน `.b` กลับจาก `0x40(%rsp)`

ไม่มี red zone "หน่วยความจำทั้งหมดที่อยู่เหนือ address ปัจจุบันของ RSP ถือว่าไม่คงที่: OS หรือ debugger อาจเขียนทับหน่วยความจำนี้ระหว่าง user debug session หรือ interrupt handler" `-O0` `leaf_add` ต้องการ local 8 bytes และได้มาด้วย `pushq %rax` ตอนเข้าฟังก์ชัน และ `popq %rcx` ก่อน `retq` ซึ่งเป็นคำสั่งขนาด byte เดียวสองคำสั่ง แทนที่จะใช้ `subq` และ `addq` หน้า stack-usage กำหนด leaf ที่ทำแบบนี้ได้ไว้: "leaf function คือฟังก์ชันที่ไม่ต้องมี entry ใน function table มันเปลี่ยนแปลงรีจิสเตอร์ nonvolatile ใดๆ รวมถึง RSP ไม่ได้"

callee แบบ variadic จัดรีจิสเตอร์ของตัวเองไว้ที่ home "สำหรับฟังก์ชัน vararg หรือ unprototyped ค่า floating point ทุกค่าต้องถูกคัดลอกไปยัง general-purpose register ที่สอดคล้องกัน" `sum_varargs` ที่ `-O2` เก็บ `%rdx`, `%r8`, `%r9` ไปยัง `0x18(%rsp)`, `0x20(%rsp)`, `0x28(%rsp)` หลังจาก `pushq %rax` ซึ่งคือ entry offset 16, 24, 32 คือ home ของพารามิเตอร์รีจิสเตอร์ที่สอง สาม และสี่ `va_list` ของมันคือ `leaq 0x18(%rsp), %rax` ซึ่งเป็น home ของ `%rdx` อาร์กิวเมนต์ไม่มีชื่อตัวแรก

## AAPCS64 และสิ่งที่ Apple เปลี่ยน (AAPCS64, and What Apple Changes)

AAPCS64 6.8.2 ไล่ดูรายการกฎโดยใช้ตัวนับสองตัว C.9: อาร์กิวเมนต์ชนิด integral "ถูกคัดลอกไปยัง least significant bits ของ x[NGRN]" และ NGRN เพิ่มขึ้น C.1 ทำแบบเดียวกันกับอาร์กิวเมนต์ floating-point โดยใช้ NSRN C.12: composite ที่มีขนาดไม่เกิน `8 - NGRN` double-word "ถูกคัดลอกไปยัง general-purpose register ที่เรียงต่อกัน" C.13 กำหนด "NGRN ถูกตั้งเป็น 8" เมื่ออาร์กิวเมนต์ไปอยู่บน stack ดังนั้นจะไม่มีอะไรกลับไปยังรีจิสเตอร์หลังจากนั้น `eight_args` ใช้ `x0` ถึง `x7` และไม่แตะ stack เลย `mixed` คือ `w0`, `d0`, `x1`, `s1` `by_value` คือ `x0` และ `x1` ทั้งขาเข้าและขาออก

6.9 ระบุว่าผลลัพธ์ที่จะส่งผ่านรีจิสเตอร์ "ถูก return ในรีจิสเตอร์เดิม" มิฉะนั้น "address ของ memory block ต้องถูกส่งเป็นอาร์กิวเมนต์เพิ่มเติมให้ฟังก์ชันใน x8" `big_ret` เขียน `str x0, [x8]`, `stur q0, [x8, #0x8]`, `str x9, [x8, #0x18]` และไม่เคยเขียน `x0` `call_big` ตั้งค่า `mov x8, sp` และ `seed` คงอยู่ใน `x0` เพราะ 6.9 เพิ่มว่า "ไม่มีข้อกำหนดให้ callee รักษาค่าที่เก็บไว้ใน x8" และ `x8` ไม่ใช่หนึ่งในรีจิสเตอร์อาร์กิวเมนต์

6.1.1: "การเรียก subroutine ต้องรักษาเนื้อหาของรีจิสเตอร์ r19-r29 และ SP" 6.4.5.2: ที่ public interface "SP mod 16 = 0" stack เป็นแบบ full-descending และ "ห้ามไม่ให้ thread ใดเข้าถึง (ทั้งอ่านหรือเขียน) inactive region" ที่อยู่ต่ำกว่า จึงทำให้ Linux `-O0` `leaf_add` ปล่อย `sub sp, sp, #0x10` สำหรับ local 8 bytes ในขณะที่ System V ใช้ red zone

6.4.6 นิยาม frame record: "frame record ของค่า 64-bit สองค่าบน stack ... double-word ที่ address ต่ำที่สุดต้องชี้ไปยัง frame record ก่อนหน้า และ double-word ที่ address สูงที่สุดต้องเก็บค่าที่ส่งผ่าน LR ตอนเข้าฟังก์ชันปัจจุบัน" และ "ตำแหน่งของ frame record ภายใน stack frame ไม่ได้ระบุไว้" clang แสดงทั้งสองตำแหน่งในไฟล์เดียวนี้ `keeps` ที่ `-O2` บน Linux วาง record ไว้ด้านล่างพร้อม `stp x29, x30, [sp, #-0x30]!; mov x29, sp` ฟังก์ชันเดียวกันที่ `-O0` วาง record ไว้ด้านบนพร้อม `sub sp, sp, #0x20; stp x29, x30, [sp, #0x10]; add x29, sp, #0x10`

บันทึกเรื่อง arm64 ของ Apple คงรีจิสเตอร์และ alignment ไว้ แต่เปลี่ยน frame, red zone และการเรียกแบบ variadic "รีจิสเตอร์ frame pointer (x29) ต้องชี้ไปยัง frame record ที่ถูกต้องเสมอ บางฟังก์ชัน เช่น leaf function หรือ tail call อาจเลือกไม่สร้าง entry ในรายการนี้" build ของ `keeps` บน Apple เซฟ `x22, x21, x20, x19` ก่อนและวาง record ไว้ด้านบน: `stp x29, x30, [sp, #0x20]; add x29, sp, #0x20` "แพลตฟอร์มสงวนรีจิสเตอร์ x18 อย่าใช้รีจิสเตอร์นี้" "red zone ของ ARM64 ประกอบด้วย 128 bytes ที่อยู่ต่ำกว่า stack pointer ทันที" และ clang ยังคงปล่อย `sub sp, sp, #0x10` สำหรับ leaf `-O0` ดังนั้นคอมไพเลอร์จึงไม่ได้ใช้มันตามค่าเริ่มต้น อาร์กิวเมนต์ variadic ถูกกำหนดให้ "ไปยังจำนวน slot ขนาด 8 bytes บน stack ที่เหมาะสม" และ "type va_list เป็น alias ของ char*" `call_varargs` บน Apple เก็บค่า 10, 20, 30 ไปยัง `[sp]`, `[sp, #8]`, `[sp, #0x10]` และส่งแค่ `w0` ส่วน build บน Linux ส่ง `w1`, `w2`, `w3` และ tail-call ด้วย `b extva` `sum_varargs` ของ Apple อ่าน `add x8, sp, #0x10` ซึ่งเป็น stack pointer ของ caller มาเป็น `va_list` ของมัน; `sum_varargs` บน Linux เซฟ `x1` ไปยัง `x7` และ `q0` ไปยัง `q7` ลงใน frame ขนาด 224 bytes และกำหนดค่าเริ่มต้นให้ field ของ structure `__gr_offs` เป็น -56 และ `__vr_offs` เป็น -128 ด้วย `mov x8, #-0x38; movk x8, #0xff80, lsl #32` เดียว

สัญลักษณ์ก็ต่างกันด้วย Mach-O ใส่ `_` นำหน้าทุก C symbol ดังนั้นรายการจึงแสดง `_keeps` และฟังก์ชันแรกปรากฏภายใต้ private label `ltmp0` analyzer เปลี่ยนชื่อ label ผ่าน symbol table

## ถอดรหัส prologue หนึ่งตัวด้วยมือ สามครั้ง (Decode One Prologue by Hand, Three Times)

`keeps(int n)` เรียก `ext(i)` ในลูป และเก็บ `n`, `i` และ `acc` ไว้ข้ามการเรียก ดังนั้นทุก ABI ต้องเซฟรีจิสเตอร์ อ่านไบต์แรกของ build `-O2` สำหรับแต่ละ target

System V, 4 bytes:

1. `55` คือ `push r64` โดยรีจิสเตอร์อยู่ใน 3 บิตต่ำ: `50 + 5`, `%rbp` Depth 8, `%rbp` ถูกเซฟที่ entry offset -8
2. `41 56`: `41` คือ REX ที่ตั้งค่า `B` ไว้ `56` คือ `50 + 6` REX.B ขยาย 6 เป็น 14: `pushq %r14` ที่ -16
3. `53` คือ `50 + 3`: `pushq %rbx` ที่ -24

push สามครั้งเป็น 24 bytes return address เพิ่ม 8 และ 32 หารด้วย 16 ลงตัว ดังนั้น `callq ext` ภายในลูปจึง align โดยไม่ต้องใช้ `subq` ไม่มี `movq %rsp, %rbp` ดังนั้น build นี้จึงไม่มี frame pointer ส่วนตัวฟังก์ชันใช้ `%rbp` เป็นรีจิสเตอร์ callee-saved ที่เก็บ `acc` (`xorl %ebp, %ebp`, `addl %eax, %ebp`) epilogue เป็นภาพสะท้อนของ prologue: `5b 41 5e 5d c3`

Microsoft x64, 7 bytes:

1. `56` คือ `pushq %rsi` ที่ -8 `57` คือ `pushq %rdi` ที่ -16 `53` คือ `pushq %rbx` ที่ -24 ทั้งสามตัวเป็น nonvolatile ในที่นี้ และ `RDI` กับ `RSI` เคยเป็นรีจิสเตอร์อาร์กิวเมนต์ภายใต้ System V
2. `48 83 ec 20`: REX.W, opcode `83 /5` พร้อม immediate 8 บิต, ModRM `ec` คือ `11 101 100`: `subq $0x20, %rsp` Depth 56

56 บวก return address เป็น 64 ซึ่ง align แล้ว 32 bytes คือ shadow store ที่ `ext` ต้องใช้ หน้า epilog อนุญาตเฉพาะ "add RSP,constant หรือ lea RSP,constant[FPReg] ตามด้วยการ pop รีจิสเตอร์ขนาด 8 bytes ศูนย์ตัวหรือมากกว่า แล้วตามด้วย return หรือ jmp" และ bytes คือ `48 83 c4 20 5b 5f 5e c3`

AArch64, 16 bytes ในสี่ word, little-endian:

1. `a9bd7bfd` คือ `stp` แบบ pre-index บิต 31:30 `10` เลือกรีจิสเตอร์ 64 บิต บิต 25:23 `011` เลือก pre-index บิต 22 เป็น 0 สำหรับ store imm7 ที่บิต 21:15 คือ `1111010` ซึ่งเท่ากับ -6 scaled ด้วย 8: -48 Rt2 ที่บิต 14:10 คือ 30, Rn ที่บิต 9:5 คือ 31 (`sp`), Rt ที่บิต 4:0 คือ 29 `stp x29, x30, [sp, #-0x30]!`: stack pointer ลดลง 48, `x29` ไปที่ -48 และ `x30` ไปที่ -40
2. `f9000bf5` คือ `str` พร้อม offset 12 บิตแบบ unsigned scaled ด้วย 8: imm12 ที่บิต 21:10 คือ 2, Rn คือ `sp`, Rt คือ 21 `str x21, [sp, #0x10]` ที่ entry offset -32
3. `910003fd` คือ `add` immediate: imm12 เป็น 0, Rn คือ `sp`, Rd คือ 29 `mov x29, sp`: frame pointer ชี้ไปยัง record ที่ -48
4. `a9024ff4` คือ `stp` พร้อม offset แบบ signed: imm7 เป็น 4 scaled เป็น 32 Rt2 คือ 19, Rt คือ 20 `stp x20, x19, [sp, #0x20]`: `x20` ที่ -16, `x19` ที่ -8

frame มีขนาด 48 bytes: `x29` ที่ 0, `x30` ที่ 8, `x21` ที่ 16, padding 8 bytes ที่ 24, `x20` ที่ 32, `x19` ที่ 40 word ต่ำสุดของ record ชี้ไปยัง record ก่อนหน้า และ word ถัดไปเก็บ LR ตามที่ 6.4.6 กำหนด `cmp w0, #0x1` อยู่ระหว่าง store ตัวแรกกับตัวที่สอง scheduler ย้ายมันเข้าไปใน prologue และ analyzer ยอมรับคำสั่ง compare หรือ arithmetic ระหว่างการดำเนินการบน stack
## คอมไพเลอร์เขียนข้อเท็จจริงชุดเดิมซ้ำสองครั้ง (The Compiler Wrote the Same Facts Twice)

การ parse prologue ครั้งหนึ่งให้ derivation หนึ่งชุด คอมไพเลอร์จะปล่อย derivation ชุดที่สองไว้ให้ unwinder และทั้งสองชุดต้องตรงกัน

บน Windows derivation ชุดที่สองคือ `.pdata` และ `.xdata` เมื่อ build ออบเจกต์ `-O2` โดยไม่มี `-fno-asynchronous-unwind-tables` `llvm-objdump -h` จะแสดง `.xdata` ขนาด 0x34 ไบต์ และ `.pdata` ขนาด 0x48 ไบต์ 0x48 เท่ากับ 72 คือ entry `RUNTIME_FUNCTION` หกตัว แต่ละตัวยาว 12 ไบต์ และมี relocation `IMAGE_REL_AMD64_ADDR32NB` สามตัว หกฟังก์ชันนั้นคือ `sum_varargs`, `keeps`, `call8`, `call_varargs`, `call_pair` และ `call_big` ส่วนอีกหกฟังก์ชันเป็น leaf และหน้า exception handling เขียนไว้ว่า "If the search doesn't find a function table entry, the code is assumed to be part of a leaf function, and RSP directly addresses the return pointer."

ไบต์ `.xdata` ของ `keeps` คือ `01 07 04 00 07 32 03 30 02 70 01 60` `UNWIND_INFO` เริ่มด้วย Version ขนาด 3 บิต และ Flags ขนาด 5 บิต ในกรณีนี้ version เป็น 1 และไม่มี flags SizeOfProlog เป็น 7, CountOfCodes เป็น 4 และ FrameRegister กับ FrameOffset เป็น 0 แต่ละ `UNWIND_CODE` คือ offset ใน prolog หนึ่งค่า กับ opcode และ info อีกหนึ่งไบต์ `07 32`: ที่ offset 7 op 2 คือ `UWOP_ALLOC_SMALL` และ info 3 หมายถึง `3 * 8 + 8 = 32` ไบต์ `03 30`: op 0 คือ `UWOP_PUSH_NONVOL` และ register 3 คือ `rbx` `02 70`: `rdi` `01 60`: `rsi` codes ถูกเก็บเรียงจากลำดับการทำงานจริงย้อนกลับ และระบุการ push สามครั้งเดิมกับการจอง 32 ไบต์เดิมเหมือนกับไบต์ `56 57 53 48 83 ec 20` entry ของ `sum_varargs` คือ `01 01 01 00 01 02 00 00` คือ prolog ขนาด 1 ไบต์ที่มี code หนึ่งตัว และ `UWOP_ALLOC_SMALL` ขนาด 8 ไบต์ นั่นคือวิธีที่ unwinder มองเห็น `pushq %rax`: เป็นการจองพื้นที่ เพราะ `%rax` เป็น volatile และไม่มีการเซฟค่าใดเลย

บน Linux derivation ชุดที่สองคือ `.eh_frame` ซึ่ง psABI 4.2.4 นิยามไว้และ DWARF 5 section 6.4 เข้ารหัสไว้ `llvm-dwarfdump --eh-frame` บนออบเจกต์ที่ relocatable จะแสดง FDE หนึ่งตัวต่อฟังก์ชัน และ resolve relocation `R_X86_64_PC32` ทำให้ช่วง address ใช้งานได้ สำหรับ `keeps`:

```text
  DW_CFA_def_cfa_offset: +16
  DW_CFA_def_cfa_offset: +24
  DW_CFA_def_cfa_offset: +32
  DW_CFA_offset: RBX -32
  DW_CFA_offset: R14 -24
  DW_CFA_offset: RBP -16
```

CFA คือ stack pointer ก่อนการ call ซึ่งสูงกว่า entry stack pointer อยู่ 8 ดังนั้น `RBP -16` มี entry offset เป็น -8, `R14 -24` เป็น -16, `RBX -32` เป็น -24 และ CFA offset ที่ลึกที่สุดคือ 32 ซึ่งเป็น frame 24 ไบต์บวก return address FDE ของ AArch64 สำหรับ `keeps` ระบุ `DW_CFA_def_cfa: W29 +48` พร้อม `W29 -48`, `W30 -40`, `W21 -32`, `W20 -16` และ `W19 -8` ที่นั่น CFA คือ entry stack pointer เอง ดังนั้น offset ก็คือ offset ของ frame โดยไม่ต้องแปลง และ CFA ถูกนิยามจาก `x29` ขณะที่ frame record ยังใช้งานอยู่ `eh_frame_cross_check()` รันการเปรียบเทียบนี้กับ FDE ทั้ง 12 ตัวของทั้งสองออบเจกต์ มี entry หนึ่งที่ต้องระวัง: `call8` ภายใต้ System V จะ push อาร์กิวเมนต์ขาออกสองตัวกลางตัวฟังก์ชัน ทำให้ CFA offset ที่ลึกที่สุดเป็น 32 ทั้งที่ prologue frame เป็น 8 การตรวจสอบจึงเทียบกับ stack pointer ที่ลึกที่สุดซึ่งตัวฟังก์ชันไปถึง ซึ่งคือ 24 บวก 8
## สิ่งที่เครื่องมือแต่ละตัวเรียกสิ่งนี้ (What the Tools Call This)

ทุกเครื่องมือในสาขานี้มี data structure สำหรับ calling convention และขั้นตอนหนึ่งที่กำหนดค่านี้ให้กับฟังก์ชัน ชื่อต่างกันและช่องว่างที่เครื่องมือแต่ละตัวทิ้งไว้ก็ต่างกัน เครื่องมือแบบปิดอธิบายจากเอกสารประกอบ ส่วนเครื่องมือแบบเปิดรันกับ fixture แล้วและเก็บ output ไว้ข้างกับ object

**Ghidra 12.1.4 (Apache-2.0).** กฎอยู่ในไฟล์ compiler specification, `.cspec`, คู่กับ SLEIGH language `x86-64-gcc.cspec` ประกาศ `<default_proto>` ชื่อ `__stdcall` "Derived from System V Application Binary Interface AMD64 Architecture Processor Supplement April 2016" พร้อมรายการ `<pentry>` สำหรับ `XMM0_Qa` ถึง `XMM7_Qa` และ `RDI, RSI, RDX, RCX, R8, R9`, stack entry ที่ offset 8, กฎ `join_dual_class` สำหรับ type ที่ยาวไม่เกิน 16 bytes, output `XMM0_Qa, XMM1_Qa, RAX, RDX`, และ `hidden_return` สำหรับส่วนที่เหลือ `x86-64-win.cspec` ประกาศ `__fastcall` โดยมี element `<group>` สี่ตัวที่จับคู่ `XMM0_Qa` กับ `RCX`, `XMM1_Qa` กับ `RDX` และอื่น ๆ ซึ่งเป็นกฎแบบ positional, stack entry ที่ offset 40, `convert_to_ptr` สำหรับ struct ขนาด 3, 5, 6 หรือ 7 bytes พร้อมคอมเมนต์ "only structs of size 8,16,32,64 bits can be packed to register", `unaffected` ที่ลิสต์ `RBX RBP RDI RSI RSP R12` ถึง `R15` และ `XMM6` ถึง `XMM15`, และ `localrange` ของ stack 8 ถึง 39 ซึ่งคือ shadow store `AARCH64.cspec` ประกาศ `__cdecl` ที่ entry แรกคือ `x8` พร้อม `storage="hiddenret"` จากนั้นคือ `q0` ถึง `q7` และ `x0` ถึง `x7`, `convert_to_ptr` สำหรับ struct ขนาด 17 bytes ขึ้นไป และ `killedbycall` ที่รวม `x8` พร้อมคอมเมนต์ "indirect result location register, which is not reflected in the pentry list" ขั้นสุดท้ายของ decompiler ชื่อ "Establish Function's Prototype" ส่วน analyzer คือ "Call Convention ID" และ "Decompiler Parameter ID" และ program option "Prototype Evaluation" เลือกโมเดลค่าเริ่มต้น

**IDA Pro และ IDA Free (Hex-Rays, เชิงพาณิชย์; release ปัจจุบัน 9.4, build 9.4.260714).** function type คือชุดการประกาศ C ที่ตั้งผ่าน SetType และ "IDA will use the type information to comment the disassembly with the information about function arguments" ตำแหน่งที่ไม่มี convention มาตรฐานใดสร้างขึ้นจะเขียนตามธรรมเนียมของ IDA เอง: `int __usercall func@<ebx>(int x, int y@<esi>)` วางผลลัพธ์ใน `EBX` และ `y` ใน `ESI` และ `@<^12.4>` ระบุตำแหน่ง stack ด้วย offset กับขนาด `__userpurge` เหมือนกันแต่ callee เป็นผู้ล้าง stack หน้าเดียวกันยังลิสต์ `__spoils` สำหรับเซ็ตที่ถูกเขียนทับ, `__hidden`, `__return_ptr` และ `__struct_ptr` สำหรับ implicit argument ที่บทเรียนนี้ให้ผู้อ่านกู้คืนด้วยมือ action "Decompile as call" ของ decompiler รับ prototype `__usercall` สำหรับ instruction เดียว IDA Free รองรับเฉพาะ x86 และ x86-64

**Binary Ninja 6.0 "Krypton" (Vector 35, เชิงพาณิชย์ มี Free edition ที่ decompile x86, x86_64, ARMv7 และ AArch64).** `Platform` "contains all information related to the execution environment of the binary, mainly the calling conventions used, the operating system, and the architecture" และรายการประกอบด้วย `linux-x86_64`, `windows-x86_64`, `linux-aarch64` และ `mac-aarch64` โดยแต่ละตัวมี `default_calling_convention` `CallingConvention` มี `int_arg_regs`, `float_arg_regs`, `callee_saved_regs`, `caller_saved_regs`, `int_return_reg`, `high_int_return_reg`, `float_return_reg` และ flag สองตัวที่เข้ารหัสความต่างในบทเรียนนี้ได้ตรงตัว คือ `arg_regs_share_index` "When True, the Nth argument consumes the Nth slot of both the integer and float register lists regardless of its type" และ `stack_reserved_for_arg_regs` "the shadow/home space used by the Windows x64 calling convention" `eligible_for_heuristics`, `required_arg_regs` และ `required_clobbered_regs` ขับเคลื่อนการตรวจจับ convention แบบ heuristic ของมัน Platform type เป็น C header ภายใต้ `types/platform/` โดยมีหนึ่งไฟล์ต่อชื่อ platform

**radare2 6.2.4 (LGPL-3.0, รันในที่นี้).** `afcl` ลิสต์ convention ที่ architecture plugin รู้จัก: `amd64 amd64syscall dlang golang golang_abi0 ms p9 reg swift` สำหรับ x86-64 และ `arm64 dlang golang p9 reg swift` สำหรับ AArch64 `afc` รายงาน convention ของฟังก์ชันปัจจุบัน `afcr` พิมพ์ `cc.amd64.arg0: rdi` ถึง `arg5: r9` และ `ret0: rax` และ profile คือไฟล์ SDB ที่ชื่อ `cc-ARCH-BITS.sdb` radare2 เลือก `amd64` สำหรับ ELF object และ `ms` สำหรับ COFF object ซึ่งเป็นการแบ่งที่ถูกต้อง `afv` ลิสต์ argument กับ variable และ `afs` พิมพ์ signature บน Linux object `-O2` `afv` พบ argument เจ็ดตัวของ `eight_args` และทิ้ง `rcx` บน Windows object มันพบ `rcx, rdx, r8` กับ stack slot สี่ตัว และทิ้ง `r9` ทั้งสอง register ที่หายไปปรากฏเฉพาะภายใน `lea` บน `mixed` มันรายงาน `double arg1 @ xmm0, arg2 @ xmm1, arg3 @ xmm2` บน Linux และไม่พบ argument เลยบน Windows บน AArch64 มันพบ `x0` ถึง `x7` สำหรับ `eight_args` และสำหรับ `big_ret` มันลิสต์ `x0` กับ `double arg2 @ d1` ทั้งที่ฟังก์ชันอ่าน `x8` และโหลดค่าคงที่เข้า `q1` ทุก signature ของ `afs` ขึ้นต้นด้วย `void` เพราะไม่อนุมาน return type ที่ `-O0` ซึ่งทุก argument ถูกเก็บลง frame `afv` พบ argument ครบทั้งแปดตัวของ `eight_args` พร้อม `rbp+0x10` และ `rbp+0x18` สำหรับคู่ stack

**rizin 0.9.1 (LGPL-3.0, รันในที่นี้) และ Cutter 2.5.0.** `afcl` ลิสต์ `amd64 amd64syscall ms reg swift` `afc` คืนค่า `amd64` สำหรับ COFF object ซึ่งหมายความว่ามี Microsoft profile อยู่แต่ไม่ได้ถูกเลือกจาก format `afi` ลิสต์ argument เจ็ดตัวของ `eight_args` บน Linux โดยยังไม่มี `rcx` และบน Windows ได้ `r8, rcx, rdx` กับ stack slot สามตัว โดยไม่มี `r9` และไม่มี slot ที่ `0x40` `afv` ไม่มีอยู่จริง คำสั่งลิสต์คือ `afvl` Cutter เป็นหน้าจอกราฟิกที่ครอบ rizin อยู่

**angr 10.0.3 (BSD-2, รันในที่นี้).** `CFGFast` ตามด้วย `CompleteCallingConventions(recover_variables=True)` ตั้ง `function.calling_convention` เป็น `SimCCSystemVAMD64`, `SimCCMicrosoftAMD64` หรือ `SimCCAArch64` ตาม binary format และตั้ง `function.prototype` เป็น signature มันกู้ argument ครบทั้งแปดตัวของ `eight_args` ได้ทั้งสามเป้าหมาย พบ hidden pointer ของ `big_ret` บน x86-64 เป็น `(BOT*, long long) -> BOT*` พบ struct ที่ส่งแบบ reference ของ `by_value` บน Windows เป็น `(BOT*, BOT*) -> BOT*` และพบ variadic `sum_varargs` ของ System V เป็น `(long long, ...)` ช่องว่างของมันต่างจากของ radare2: `mixed` ออกมาเป็น `(long long, long long, double, float)` บน System V และ AArch64 ซึ่งเป็น register ที่ถูกต้องแต่เรียงผิดลำดับ เพราะพิมพ์ integer list ก่อน float list `big_ret` บน AArch64 ออกมาเป็น `(long long) -> double` ทำให้พลาด convention `x8` และอ่าน vector store เป็นผลลัพธ์ ส่วน `sum_varargs` บน AArch64 ออกมาพร้อม 16 parameter ซึ่งคือ register save area ทั้งหมด

**อื่น ๆ.** Hopper 6.6.0 เป็น disassembler และ decompiler เชิงพาณิชย์สำหรับ macOS และ Linux การจัดการ convention ของมันไม่ได้ถูกรันหรือบันทึกไว้สำหรับบทเรียนนี้ lldb 1703 และ gdb แสดง frame ขณะรันด้วย `frame info` และ `register read` ซึ่งเป็นมุมมองแบบ dynamic ของ offset เดียวกันจากบทเรียน 42 Compiler Explorer แสดงสาม listing เคียงข้างกันจาก source ซึ่งเป็นวิธีที่เร็วที่สุดในการยืนยันกฎก่อนค้นหาในไบต์

| แนวคิด | Ghidra | IDA | Binary Ninja | radare2 / rizin | angr | บทเรียนนี้ |
|---|---|---|---|---|---|---|
| The convention object | `prototype` in a `.cspec` | calling convention keyword in the function type | `CallingConvention` on a `Platform` | `afc` name, `cc-ARCH-BITS.sdb` | `SimCC` subclass | `expected_locations(abi, name)` |
| Default per target | `<default_proto>` per cspec | compiler setting | `Platform.default_calling_convention` | `afc=`, `anal.cc` | by format | `describe_object()` |
| Argument registers | `<pentry>` list, `<group>` for positional | `@<reg>` in `__usercall` | `int_arg_regs`, `float_arg_regs`, `arg_regs_share_index` | `cc.NAME.argN` | `ARG_REGS`, `FP_ARG_REGS` | `INT_ARG_REGS`, `FLOAT_ARG_REGS` |
| Shadow store | `localrange` stack 8 to 39 | implicit | `stack_reserved_for_arg_regs` | `cc.ms.argn=stack` | `STACKARG_SP_DIFF` | `STACK_ARG_BASE[WIN64] = 40` |
| Hidden result pointer | `hidden_return`, `storage="hiddenret"` | `__return_ptr`, `__hidden` | return type too large for `int_return_reg` | not modelled | `BOT*` first argument | `HIDDEN_RETURN_REG` |
| Callee-saved | `<unaffected>` | `__spoils` lists the opposite | `callee_saved_regs` | profile | `CALLEE_CLEANUP` and arch | `CALLEE_SAVED` |
| Assigning one to a function | "Call Convention ID" analyzer, "Establish Function's Prototype" | user or type library | heuristic detection with `required_arg_regs` | `afc`, `afva`, `aaft` | `CallingConventionAnalysis` | read-before-write plus the rulebook |
## ลงมือสร้าง (Build It)

รันเดโม:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือรายงาน JSON หนึ่งฉบับ สำหรับแต่ละ object ทั้งเจ็ดตัว รายงานระบุ format, machine และ ABI ส่วนสำหรับแต่ละฟังก์ชันทั้งสิบสองตัว รายงานให้ prologue bytes, registers ที่ถูกเซฟพร้อม entry offset, ขนาด frame, frame pointer, parameter registers, stack argument offsets, spills, return register หรือ hidden pointer, ความลึกของการ call และ outgoing registers กับ stores ของ caller ทุกฟังก์ชันจบด้วย checks ของมัน ได้แก่ กฎ, ค่าที่คาดหวังจาก signature, ค่าที่สังเกตได้จาก bytes และผลว่าสองค่าตรงกันหรือไม่ รายงานจบด้วย unwind cross-checks สองรายการและ tool captures จากการวิเคราะห์ฟังก์ชัน 84 ตัว มีการรัน checks 489 รายการ และทั้ง 489 รายการตรงกัน

รูปแบบที่คาดหวัง:

```json
{
  "objects": {
    "convention-x86_64-windows-O2": {
      "format": "COFF", "machine": "AMD64", "abi": "Microsoft x64", "checks": "73/73 agree",
      "functions": {
        "keeps": {
          "prologue": ["56  pushq %rsi", "57  pushq %rdi", "53  pushq %rbx", "48 83 ec 20  subq $0x20, %rsp"],
          "frameBytes": 56,
          "savedRegisters": [{"register": "rsi", "entryOffset": -8}, {"register": "rdi", "entryOffset": -16}, {"register": "rbx", "entryOffset": -24}],
          "parameterRegisters": ["rcx"],
          "returnRegisters": ["rax"],
          "calls": [{"callee": "ext", "depth": 56}],
          "checks": [{"rule": "Microsoft x64: the caller must always allocate ...", "expected": "at least 32 bytes ...", "observed": [56], "agree": true}, "..."]
        }
      }
    }
  },
  "sehCrossCheck": ["..."],
  "ehFrameCrossCheck": {"...": "..."}
}
```

อ่าน `code/main.py` ตามลำดับนี้:

1. `describe_object()` อ่าน header ของ ELF, COFF หรือ Mach-O และ symbol table แล้วคืนค่า ABI และรายการฟังก์ชัน
2. `parse_listing()` แยกข้อความ `llvm-objdump -d -r` ออกเป็นฟังก์ชัน เก็บ relocation target ของทุก call และ jump และตัด comment ด้วย marker ของ syntax ที่ถูกต้อง: `#` สำหรับ AT&T, `//` และ `;` สำหรับ AArch64 โดย `#` ใช้นำหน้า immediate
3. `effect_x86()` และ `effect_arm()` แปลงคำสั่งหนึ่งคำสั่งให้เป็นการอ่าน, การอ่าน address, การเขียน, การโหลด, การ store และค่าการเปลี่ยนของ stack pointer operand สุดท้ายของ AT&T คือปลายทาง ส่วน operand แรกของ AArch64 คือปลายทาง ยกเว้นในคำสั่ง store, compare และ branch `lea` อ่าน address และไม่โหลดอะไรเลย ปลายทางของ `mov`, `cvtsi2sd`, `setcc` และ zero idiom `xor r, r` เป็นการเขียนอย่างเดียว การ call เขียนทั้งชุด volatile store แบบ pre-indexed ย้าย `sp` ก่อนการเข้าถึง ส่วน load แบบ post-indexed ย้ายหลังการเข้าถึง
4. `analyze_function()` ไล่อ่าน body ครั้งเดียวจนถึง `ret` แรกหรือ tail jump แรก มันติดตามความลึกของ stack pointer ที่ต่ำกว่าค่าตอน entry ดังนั้น memory operand `disp(%rsp)` อยู่ที่ entry offset `disp - depth` และ `disp(%rbp)` อยู่ที่ `frame_pointer + disp` มันบันทึก registers ประเภท argument ที่ถูกอ่านก่อนจะถูกเขียน, load ที่ระดับเดียวกันหรือสูงกว่า stack argument offset แรกของ ABI, store ของ argument registers เข้าไปใน frame, การเข้าถึงที่ต่ำกว่า stack pointer ปัจจุบัน และความลึกที่ทุก call
5. `_return_registers()` เก็บ result register ไว้เมื่อการเข้าถึงครั้งสุดท้ายก่อนออกคือการเขียน การอ่านเป็น data operand จะตัด candidate ทิ้ง ส่วนการอ่านเป็น address base ไม่ตัด ซึ่งเป็นสิ่งที่ทำให้ `rax` ยังคงอยู่ใน `big_ret` ภายใต้ Microsoft x64 โดยที่ `movq %rcx, %rax` ตามด้วย store ผ่าน `(%rax)`
6. `expected_locations()` ใช้ rulebook ทั้งสามกับ C signature: รายการ System V สองชุดพร้อม eightbyte classes, positional slots ของ Microsoft พร้อม struct แบบ by-reference และ counters ของ AAPCS64 พร้อม `x8` สำหรับผลลัพธ์ที่ใหญ่กว่า 16 bytes
7. `run_checks()` เปรียบเทียบทั้งสองและเพิ่มกฎของ frame: callee-saved registers ที่ถูกเขียนต้องถูกเซฟ, `(rsp + 8) % 16 == 0` หรือ `sp % 16 == 0` ณ ทุก call, shadow 32 bytes ณ ทุก call ของ Microsoft, ไม่มีการเข้าถึงต่ำกว่า stack pointer ภายใต้ Microsoft และ AAPCS64 และไม่เกิน 128 bytes ภายใต้ System V และ epilogue ที่สะท้อน prologue โดย stack pointer กลับไปยังค่าตอน entry
8. `seh_cross_check()` และ `eh_frame_cross_check()` อ่านข้อมูล unwind ของ object ที่ build โดยไม่มี `-fno-asynchronous-unwind-tables` และเปรียบเทียบกับผลการ parse prologue

มีคำสั่งเพิ่มอีกสามคำสั่ง `python3 code/main.py analyze convention-x86_64-windows-O2 keeps` แสดงหนึ่งฟังก์ชัน `python3 code/main.py object FILE` แสดงผลการตัดสินจาก header `python3 code/main.py seh` แสดง `UNWIND_INFO` ที่ถูก decode แล้วของทุกฟังก์ชันที่มีมัน

## นำไปใช้งาน (Use It)

ใช้ analyzer ตามลำดับนี้กับ object ใหม่ที่คุณ build

1. รัน `python3 code/main.py object FILE.o` แล้วจดค่า ABI ที่มันระบุไว้ หาก header กับคำสั่ง build ของคุณไม่ตรงกัน ให้หยุด เพราะอย่างใดอย่างหนึ่งผิด
2. เก็บ `llvm-objdump -d -r FILE.o` ไว้คู่กับ object แล้วรันการวิเคราะห์ อ่าน prologue bytes และ registers ที่ถูกเซฟก่อนสิ่งอื่นใด แล้วเทียบขนาด frame กับคำสั่ง push และ `sub`
3. อ่าน parameter registers และ stack offsets เทียบกับ signature ในซอร์สของคุณ register ที่ signature อธิบายไม่ได้คือ hidden pointer, variadic marker หรือ scratch register ที่ analyzer เข้าใจผิดว่าเป็น argument กรณีหลังเป็นบั๊กในตาราง effect ให้แก้ด้วยกฎทั่วไปสำหรับคำสั่งนั้น
4. อ่าน checks ที่ไม่ตรงกัน ถ้ามี แต่ละรายการระบุกฎที่มันอิงอยู่ ดังนั้นสิ่งแรกที่ต้องตรวจคือกฎ จากนั้นคือ bytes แล้วจึงเป็น analyzer
5. เมื่อ object มีข้อมูล unwind ให้รัน cross-check การหาผลสองทางที่ตรงกันคือหลักฐานที่แข็งแกร่งที่สุดที่บทเรียนนี้สร้างขึ้น
6. เมื่อมีเครื่องมืออื่นติดตั้งอยู่ ให้เก็บผลลัพธ์ของมันด้วยคำสั่งที่ตรงทุกประการแล้วเปรียบเทียบ จุดที่ตรงกันทำให้คุณมีสามผลการหา จุดที่ต่างกันทำให้คุณมี register เฉพาะและคำสั่งเฉพาะให้ตรวจ ซึ่งเป็นข้อค้นพบสำหรับบทเรียนที่ 35

## ห้องทดลองเชิงโต้ตอบ (Interactive Lab)

### ห้องทดลอง A: หนึ่งคำสั่ง สามผลลัพธ์

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames/code
python3 -q
```

รัน:

```python
from main import *
effect(Instruction(0, "48 8d 04 0a", "leaq", "(%rdx,%rcx), %rax"), SYSV)
effect(Instruction(0, "f2 0f 2a d7", "cvtsi2sd", "%edi, %xmm2"), SYSV)
effect(Instruction(0, "a9bd7bfd", "stp", "x29, x30, [sp, #-0x30]!"), AAPCS64)
```

จดการอ่าน, การอ่าน address, การเขียน และ stack delta ที่คุณคาดไว้ก่อนแต่ละ call แล้วเปลี่ยน `[sp, #-0x30]!` เป็น `[sp], #0x30` ด้วย `ldp` และดูว่า delta เปลี่ยนจาก `sp_delta` ไปเป็น `post_sp_delta`

### ห้องทดลอง B: เฟรมของ keeps

```python
info, listing = load_fixture("convention-aarch64-linux-O2")
keeps = analyze_function("keeps", listing["keeps"], info.abi)
keeps.saved
keeps.frame_pointer
[c.to_dict() for c in frame_cells(keeps)]
```

เทียบ offsets กับผลการ decode ด้วยมือด้านบน จากนั้น load `convention-arm64-macos-O2` แล้วรันสามบรรทัดเดิม record จะย้ายไปที่ -16 และมี registers สี่ตัวอยู่ต่ำกว่ามัน จากนั้น load `convention-x86_64-linux-O2-fp` แล้วอ่าน `saved` สำหรับ `keeps`: frame pointer กลับมาแล้ว และ `pushq %rax` ที่มีหน้าที่เดียวคือทำให้ `(rsp + 8)` เป็นพหุคูณของ 16 ณ จุด call ก็กลับมาด้วย

### ห้องทดลอง C: read-before-write บน mixed

```python
info, listing = load_fixture("convention-x86_64-linux-O2")
mixed = analyze_function("mixed", listing["mixed"], info.abi)
mixed.param_registers
mixed.return_registers
expected_locations(SYSV, "mixed")["parameters"]
expected_locations(WIN64, "mixed")["parameters"]
```

รายการของ System V คือ `rdi, xmm0, rsi, xmm1` และรายการของ Microsoft คือ `rcx, xmm1, r8, xmm3` ตอนนี้ load object ของ Windows แล้วรันสามบรรทัดแรกอีกครั้ง จากนั้นเปิดผล capture ของ radare2 สำหรับ object ของ Linux แล้วหา `[afv mixed]`: double สามตัว หาคำสั่งที่อธิบายตัวที่สาม

### ห้องทดลอง D: ความเห็นที่สองจาก unwinder

```python
for row in seh_cross_check():
    print(row["function"], row["sizeOfProlog"], row["unwindPushes"], row["unwindAllocBytes"], row["agree"])
for row in eh_frame_cross_check("convention-x86_64-linux-O2-eh"):
    print(row["function"], row["cfiSaved"], row["cfiMaxOffset"], row["deepestStack"], row["agree"])
```

หา `pushq %rax` ของ `sum_varargs` ในตาราง SEH และอธิบายว่าทำไม unwind code จึงบันทึกมันว่าเป็นการจองพื้นที่ จากนั้นหา `call8` ในตาราง `.eh_frame` และอธิบายเลข 32

## ห้องฝึกปฏิบัติ (Practice Lab)

เพิ่มเป้าหมายที่สี่และ rulebook ที่สี่

ข้อกำหนด:

- compile `convention.c` ด้วย `-target x86_64-apple-macos -O2` และเก็บ listing ของมัน ขยาย `describe_object()` ให้อ่าน `cputype` ของ Mach-O 0x01000007 และแมปไปยัง System V psABI ที่ Apple ใช้บน x86-64 โดยมี symbol prefix `_`
- ตรวจว่าทุกฟังก์ชันตรงกับ checks ของ System V บันทึกความต่างหนึ่งจุดที่คุณพบใน prologues: Darwin คง frame pointer ไว้ในทุกระดับ optimization
- เพิ่ม build `-fstack-protector-strong` ของ object Linux x86-64 ขยายการสแกน prologue ให้ canary load จาก `%fs:0x28` และ store ที่อยู่ต่ำกว่า locals ถูกบันทึกเป็น `canary` cell และการ compare ก่อน `ret` ถูกบันทึกเป็น check ที่ป้องกัน epilogue
- เพิ่ม test ที่ล้มเหลวเมื่อ canary store ถูกนับเป็น argument ที่ถูก spill
- เขียน frame ของโค้ดรูปแบบ `with_canary` ด้วยมือก่อนรัน analyzer และเก็บรูปวาดไว้คู่กับ test

ความสำเร็จคือ `python3 code/main.py` รายงาน object ใหม่โดยทุก check ตรงกัน และ frame cells ของฟังก์ชันที่ถูกป้องกันแสดง canary อยู่ระหว่าง locals กับ registers ที่ถูกเซฟ

## ผลงานของบทเรียน (Lesson Artifact)

บทเรียนนี้มี `outputs/skill-calling-conventions-and-stack-frames.md` ใช้มันเพื่อเปลี่ยน object ที่คุณ build, listing ของมัน และ C signatures ให้เป็นตำแหน่งของ parameter, โครงสร้าง frame, return register และการตรวจทุก inference เทียบกับกฎที่มันอิงอยู่และกับข้อมูล unwind ของ compiler มันต้องใช้ผลการตัดสิน ABI จาก header ก่อนเป็นอันดับแรก ห้ามอ่านปลายทาง `cvtsi2sd` หรือ `xor r, r` เป็นการอ่าน และจบด้วยความไม่ตรงกันครั้งแรก
## ตรวจสอบผล (Verify It)

รัน demo และชุดทดสอบแบบ deterministic:

```bash
cd phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

การตรวจสอบควรพิสูจน์ได้ว่า:

- เฮดเดอร์ ELF, COFF และ Mach-O ของอ็อบเจกต์ทั้งเจ็ดระบุ System V, Microsoft x64, AAPCS64 และ Apple arm64
- symbol table ของทุกอ็อบเจกต์แสดงฟังก์ชันเดียวกันสิบสองตัว โดย prefix `_` ของ Mach-O และ label `ltmp0` ถูก resolve แล้ว
- listing parser ยังคง `ext` เป็น call target และคงค่า immediate ของ AArch64 เช่น `#-0x30` ไว้โดยไม่เปลี่ยนแปลง
- `leaq (%rdx,%rcx), %rax` อ่าน address register สองตัวและไม่โหลดอะไรเลย; `xorl %eax, %eax` และ `cvtsi2sd` เป็นแบบเขียนอย่างเดียว; `stp` แบบ pre-indexed ย้าย `sp` ก่อนการ store และ `ldp` แบบ post-indexed ย้ายหลังการ load
- `keeps` ที่ `-O2` คือ `55 41 56 53` บน System V โดยมี frame ขนาด 24 ไบต์และไม่มี frame pointer, คือ `56 57 53 48 83 ec 20` บน Microsoft x64 โดยมี frame ขนาด 56 ไบต์, และคือ `a9bd7bfd` ตัวแรกบน AArch64 โดย record อยู่ที่ -48
- บิลด์ของ Apple วาง record ที่ -16 เหนือ saved register สี่ตัว
- ทุกฟังก์ชันมี frame pointer ที่ `-O0` บน Linux และไม่มีที่ `-O2` และ `-fno-omit-frame-pointer` นำมันกลับมาด้วยการ push เพื่อ alignment
- leaf `-O0` ใช้ red zone 8 ไบต์ภายใต้ System V, `pushq %rax` ภายใต้ Microsoft x64 และ `sub sp, sp, #0x10` ภายใต้ AAPCS64; `-mno-red-zone` ลบการใช้ red zone ออก
- ทุก epilogue สะท้อน prologue ของตัวเอง และ stack pointer กลับมาที่ค่าตอนเข้าฟังก์ชัน
- `eight_args` อ่าน register หกตัวและ slot 8 กับ 16, register สี่ตัวและ slot 40 ถึง 64, หรือ `x0` ถึง `x7` ที่ optimization ทั้งสองระดับ
- `mixed` คือ `rdi, xmm0, rsi, xmm1` ภายใต้ System V และคือ `rcx, xmm1, r8, xmm3` ภายใต้ Microsoft x64 โดยมี `xmm0` เป็นผลลัพธ์ทั้งสองแบบ
- struct ขนาด 16 ไบต์ถูกส่งผ่าน register สองตัวภายใต้ System V และ AAPCS64 และส่งแบบ reference ผ่าน hidden pointer ภายใต้ Microsoft x64
- struct ขนาด 32 ไบต์ถูกคืนค่าผ่าน `rdi`, `rcx` หรือ `x8`
- callee แบบ variadic อ่าน `%al`, home `rdx, r8, r9` ที่ 16, 24, 32, บันทึก `x1` ไปยัง `x7` และ `q0` ไปยัง `q7`, หรืออ่าน stack pointer ของ caller บน Apple
- caller ตั้งค่า register ที่คาดไว้, store 7 และ 8 ที่ 0 และ 8 หรือ 5 ถึง 8 ที่ 32 ถึง 56, ตั้ง `%al` เป็นศูนย์สำหรับการเรียกแบบ variadic, และส่งแอดเดรสของ result buffer ผ่าน `rdi`, `rcx` หรือ `x8`
- การตรวจสอบทั้ง 489 รายการสอดคล้องกับกฎของแต่ละรายการ
- รายการ `UNWIND_INFO` ทั้งหกตรงกับผลการ parse prologue และ leaf ไม่มีรายการเลย
- FDE ทั้ง 24 รายการตรงกับ offset ของ saved register และ stack pointer ที่ลึกที่สุด
- เครื่องมือบันทึกผลของ `amd64` และ `ms` ของ radare2, `amd64` ของ rizin บนอ็อบเจกต์ COFF, `rcx` ที่หายไป, double สามตัว และ prototype ของ angr
- ข้อมูลรูปที่ฝังอยู่ในโมดูลของเว็บไซต์ตรงกับผลลัพธ์ของ analyzer

## รูปแบบความล้มเหลวในระบบจริง (Production Failure Modes)

| ความล้มเหลว | สิ่งที่เครื่องมือที่อ่อนรายงาน | สิ่งที่การวิเคราะห์ต้องพิสูจน์ |
|---|---|---|
| อ็อบเจกต์ COFF ถูกอ่านเป็น System V | `rdi` และ `rsi` ถูกนับเป็น argument ทั้งที่ฟังก์ชันไม่เคยอ่าน | เฮดเดอร์ระบุ 0x8664; convention คือ Microsoft x64 |
| register ถูกอ่านเฉพาะภายใน `lea` | มี argument เจ็ดตัวสำหรับฟังก์ชันที่มีแปดตัว | base และ index register ถูกนับเป็นการอ่าน |
| ปลายทาง `cvtsi2sd` ถูกนับเป็นการอ่าน | มี double argument ตัวที่สามใน `xmm2` | การเขียนครั้งแรกไปยัง `xmm2` เป็นการเขียน; `mixed` มี SSE argument สองตัว |
| positional slot ถูกอ่านเป็นลำดับต่อเนื่อง | `xmm0` ถูกระบุเป็น double argument บน Windows | slot 1 คือ `XMM1`, slot 3 คือ `XMM3` |
| `push rbp` ถูกนับเป็น frame pointer | มี frame pointer ในฟังก์ชัน `-O2` ที่ใช้ `rbp` เป็น accumulator | มีเพียง `mov %rsp, %rbp` หลังการ push เท่านั้นที่สร้าง frame pointer ได้ |
| วัด red zone จาก stack pointer ตอนเข้าฟังก์ชัน | 216 ไบต์ "ต่ำกว่า stack pointer" | 128 ไบต์ต่ำกว่า stack pointer ปัจจุบัน หลังจาก `sub` ขนาด 88 ไบต์ |
| shadow store ถูกนับเป็น local | stack argument อยู่ที่ 8 ถึง 32 | stack argument ของ Microsoft เริ่มที่ 40 |
| `lea` ถูกนับเป็นการ load | stack argument ที่ `0x60(%rsp)` ใน callee แบบ variadic | `lea` คำนวณ `overflow_arg_area`; ไม่ load อะไรเลย |
| hidden pointer ถูกอ่านเป็น argument ปกติ | `big_ret(void *, long long)` | pointer ถูก store ผ่านและถูกคัดลอกไปยัง `rax`, `rax` หรือคงอยู่ใน `x8` |
| เทียบ CFA ที่ลึกที่สุดกับ frame ของ prologue | ค่าไม่ตรงกันในฟังก์ชันที่ push outgoing argument | เทียบกับ stack pointer ที่ลึกที่สุดซึ่งตัวฟังก์ชันไปถึง |
| ระบุ convention จาก ISA | `amd64` สำหรับอ็อบเจกต์ COFF | ฟอร์แมตเป็นตัวเลือกกฎ แล้ว ISA จึงเลือก register |
| เชื่อ prototype จากเครื่องมือเพียงตัวเดียว | double สามตัว หรือ parameter แบบ variadic สิบหกตัว | signature ของ source หรือการคำนวณครั้งที่สองต้องตรงกัน |

## กฎในการทำงาน (Operational Rule)

อ่านเฮดเดอร์ก่อนคำสั่งแรก และระบุชื่อ rulebook ที่ใช้ วางทุก saved register และทุก argument ที่ offset จาก stack pointer ตอนเข้าฟังก์ชัน แล้วตรวจสอบกับกฎที่วางมันไว้ และกับ unwind data ที่ compiler เขียนไว้สำหรับ frame เดียวกัน ให้ถือ prototype ของเครื่องมือเป็นเพียงข้อเรียกร้องจนกว่า bytes หรือ source จะยืนยัน

## อ่านเพิ่มเติม (Further Reading)

- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, Version 1.0 (ส่วนที่ 3.2.1 ถึง 3.2.3, 4.2.4)](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [calling convention ของ Microsoft x64](https://learn.microsoft.com/en-us/cpp/build/x64-calling-convention)
- [การใช้ stack ของ Microsoft x64](https://learn.microsoft.com/en-us/cpp/build/stack-usage)
- [prolog และ epilog ของ Microsoft x64](https://learn.microsoft.com/en-us/cpp/build/prolog-and-epilog)
- [การจัดการ exception ของ Microsoft x64: RUNTIME_FUNCTION, UNWIND_INFO, UNWIND_CODE](https://learn.microsoft.com/en-us/cpp/build/exception-handling-x64)
- [Arm Procedure Call Standard for the Arm 64-bit Architecture (AAPCS64), รุ่น 2025Q4](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [Apple: การเขียนโค้ด ARM64 สำหรับแพลตฟอร์มของ Apple](https://developer.apple.com/documentation/xcode/writing-arm64-code-for-apple-platforms)
- [DWARF Debugging Information Format Version 5, ส่วนที่ 6.4 Call Frame Information](https://dwarfstd.org/doc/DWARF5.pdf)
- [ค่าเริ่มต้นของ frame-pointer ใน Clang driver, `useFramePointerForTargetByDefault` ใน `CommonArgs.cpp`](https://github.com/llvm/llvm-project/blob/main/clang/lib/Driver/ToolChains/CommonArgs.cpp)
- [เอกสารอ้างอิงคำสั่ง Clang: `-fomit-frame-pointer`, `-momit-leaf-frame-pointer`](https://clang.llvm.org/docs/ClangCommandLineReference.html)
- [การเปลี่ยนแปลงใน Fedora 38: เปิด frame pointer เป็นค่าเริ่มต้น](https://fedoraproject.org/wiki/Changes/fno-omit-frame-pointer)
- [Ubuntu 24.04: การวิศวกรรมประสิทธิภาพด้วย frame pointer เป็นค่าเริ่มต้น](https://ubuntu.com/blog/ubuntu-performance-engineering-with-frame-pointers-by-default)
- [compiler specification ของ Ghidra: `x86-64-gcc.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/x86/data/languages/x86-64-gcc.cspec)
- [compiler specification ของ Ghidra: `x86-64-win.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/x86/data/languages/x86-64-win.cspec)
- [compiler specification ของ Ghidra: `AARCH64.cspec`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/AARCH64/data/languages/AARCH64.cspec)
- [Hex-Rays: SetType และ `__usercall` convention](https://docs.hex-rays.com/ida-actions/settype)
- [Hex-Rays: Decompile เป็น call](https://docs.hex-rays.com/ida-actions/hx_userdefinedcall)
- [Binary Ninja API 6.0: โมดูล `callingconvention`](https://api.binary.ninja/binaryninja.callingconvention-module.html)
- [Binary Ninja API 6.0: โมดูล `platform`](https://api.binary.ninja/binaryninja.platform-module.html)
- [เอกสารผู้ใช้ Binary Ninja: platform types](https://docs.binary.ninja/guide/types/platformtypes.html)
- [The Official Radare2 Book: บท calling conventions](https://book.rada.re/analysis/calling_conventions.html)
- [The Official Radare2 Book: การวิเคราะห์โค้ด](https://book.rada.re/analysis/code_analysis.html)
- [เอกสารของ angr: decompiler analysis passes รวมถึงการกู้คืน calling convention](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [ประกาศรุ่น radare2 6.2.4](https://github.com/radareorg/radare2/releases/tag/6.2.4)
- [ประกาศรุ่น rizin 0.9.1](https://github.com/rizinorg/rizin/releases/tag/v0.9.1)
