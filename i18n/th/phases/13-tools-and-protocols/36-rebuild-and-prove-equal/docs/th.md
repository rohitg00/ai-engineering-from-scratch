# สร้างใหม่และพิสูจน์ว่าเท่ากัน: Differential Tests, Byte Comparison และ Evidence Loop (Rebuild and Prove Equal: Differential Tests, Byte Comparison, and the Evidence Loop)

> การผ่านเทสต์ของคุณพิสูจน์ได้เพียงว่าเท่ากันบนเทสต์เหล่านั้น ดังนั้นความเท่ากันต้องอาศัย grid ที่ครอบคลุมทุกขอบเขต และ bytes ที่ตรงกันหลังปิดบัง relocation

**Type:** Build
**Languages:** Python, C, TypeScript
**Prerequisites:** Phase 13 · 34 (lifting to pseudocode), Phase 13 · 35 (evidence, confidence, and unknowns)
**Time:** ~110 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน rebuild จาก instruction listing และระบุ evidence record ที่ rebuild นั้นมาจาก
- สร้าง input grid ที่มีหนึ่งคลาสต่อ hazard ได้แก่ zero guard, ค่าลบ, truncating division, 32-bit overflow และ divide trap
- รันต้นฉบับและ rebuild ในโปรแกรมเดียว และบันทึกทุก cell รวมถึง trap
- คอมไพล์ rebuild ใหม่ด้วย flags เดิมของต้นฉบับ แล้วเปรียบเทียบ function bytes หลังปิดบังฟิลด์ relocation
- อ่านค่าคงที่ที่ relocation ชี้ไป และเปรียบเทียบ เพื่อไม่ให้ literal ที่ผิดผ่านไปได้
- ควบคุม MCP server ของ rea ด้วย stdio client ขนาดเล็ก และบันทึกแต่ละขั้นพร้อม evidence id
- สร้าง proof record แบบ fail-closed ที่มี id เป็น hash ของ claims และ evidence links

## ปัญหา (The Problem)

คุณขอให้ rea ดึง function dossier ของ `percent_change` จาก fixture `ledger-x86_64-O1.o` ของเรา Ghidra 12.1.4 คืน pseudocode และ agent เขียน C ต่อไปนี้จากมัน:

```c
int percent_change(int before, int after) {
    if (before == 0) return 0;
    return (int)(((long)after - before) * 100 / before);
}
```

มีสี่เทสต์ที่ผ่าน: `(100, 150)` ได้ 50, `(200, 100)` ได้ -50, `(0, 5)` ได้ 0, `(50, 100)` ได้ 100 agent ยังสร้าง `grade` ใหม่เป็นคำสั่ง `if` สี่ตัวสำหรับ 90, 80, 70 และ 60 อีกหกเทสต์ผ่าน รายงานเขียนว่า "verified"

รายงานนั้นไม่ตอบคำถามเหล่านี้เลย:

- ต้นฉบับคืนค่าอะไรเมื่อ `(after - before) * 100` ไม่พอดีใน 32 บิต
- ต้นฉบับคืนค่าอะไรสำหรับคะแนน 110
- rebuild คอมไพล์ออกมาเป็น 16 bytes เดียวกับต้นฉบับหรือไม่
- เมื่อสองฟังก์ชันที่คอมไพล์แล้วมี bytes เหมือนกัน relocation ของทั้งคู่ชี้ไปยังค่าคงที่เดียวกันหรือไม่
- rebuild มาจาก evidence record ไหน และ agent อ่าน listing หรือ pseudocode
- หลักฐานนี้ได้สถานะอะไรบน host ที่ไม่มี C compiler

ทุกเป้าหมายในบทเรียนนี้เป็นโปรแกรมที่เราเขียนและคอมไพล์เอง กฎเรื่องขอบเขตและกฎหมายจากบทที่ 32 ยังใช้ได้เหมือนเดิม

```figure
re-36-prove-equal
```

## หลักฐานบอกอะไร (What the Evidence Says)

agent loop ใน `code/main.py` เรียก rea 6.5.0 ผ่าน stdio หกครั้ง การรันที่บันทึกไว้คือ `code/fixtures/runs/agent-run.json` เซิร์ฟเวอร์ตอบ `initialize` ด้วย protocol version `2025-11-25` สามการเรียกคืน Evidence records:

| ขั้นตอน | Tool | เวลา | Evidence id |
|---|---|---|---|
| 2 | `analyze_function percent_change` | 6.31 s | `ev_e88b10dc0c6400e51bb6f7fdc3eaea8d2c97cc02463f0db3e6afeefc273197cd` |
| 3 | `analyze_function grade` | 0.02 s | `ev_67b6d3f992eaf49a2e16de084b6ebfdd9884e8c5c7f75e175b7bb20f4f748ce1` |
| 4 | `read_bytes 0x1000b4, 20` | 0.00 s | `ev_c26146cfedf4c1ee146d8ff00cfa9a5d3f5335bdd9c97ccf4e1af5f6ea3ed6bc` |

การเรียกแรกจ่ายค่า import และ auto-analysis ของ Ghidra แต่ละ record มี `confidence: "observed"`, `authority: "shipped-artifact"` และ SHA-256 ของ object `9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f` Ghidra โหลด relocatable object ด้วย `.text` ที่ `0x100000` ดังนั้น `percent_change` อยู่ที่ `0x100000` และ `grade` อยู่ที่ `0x100010`

pseudocode ของ `percent_change` คือที่มาของ `long`:

```c
undefined1  [16] percent_change(int param_1,int param_2,ulong param_3)
{
  long lVar1;
  undefined1 auVar3 [16];
  if (param_1 != 0) {
    lVar1 = (long)((param_2 - param_1) * 100);
    auVar3._0_8_ = lVar1 / (long)param_1 & 0xffffffff;
    auVar3._8_8_ = lVar1 % (long)param_1 & 0xffffffff;
    return auVar3;
  }
  ...
}
```

decompiler เห็น `cltd` และ `idivl` เขียนทั้ง `edx` และ `eax` และจำลองค่าที่คืนกลับขนาด 16 bytes ด้วยการหารแบบ 64 บิต ส่วน listing ใน record เดียวกันบอกสิ่งที่ตรงไปตรงมากกว่า:

```
0x100000: TEST EDI, EDI
0x100002: JZ 0x0010000d
0x100004: SUB ESI, EDI
0x100006: IMUL EAX, ESI, 0x64
0x100009: CDQ
0x10000a: IDIV EDI
0x10000c: RET
0x10000d: XOR EAX, EAX
0x10000f: RET
```

ทุกการดำเนินการกว้าง 32 บิต `IMUL EAX, ESI, 0x64` คูณใน 32 บิตและเก็บครึ่งล่าง `CDQ` sign-extend `eax` ไปเป็น `edx` และ `IDIV EDI` หารคู่ 64 บิตด้วยตัวหาร 32 บิต rebuild ที่ทำตาม listing จึง `100 * (after - before) / before` ใน `int`

record ของ `grade` มีรูปแบบเดียวกัน pseudocode ระบุตารางชื่อ `*(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4)` และค่า default ที่อ่านไม่ออกซึ่งสร้างจาก `0x66666667` ส่วน listing แสดงการหารด้วย 10 เป็น `IMUL RAX, RAX, 0x66666667`, `SAR RCX, 0x22`, `SHR RAX, 0x3f`, `ADD ECX, EAX` จากนั้น `ADD ECX, -0x6`, `CMP ECX, 0x4` และ `JA` เก็บ tens ตั้งแต่ 6 ถึง 10 `XOR EAX, EAX` ก่อนการเปรียบเทียบคือค่า default 0 `LEA RCX, [0x1000b4]` และ `MOV EAX, dword ptr [RCX + RAX*0x4]` อ่านตารางของ entry ขนาด 4 bytes ห้ารายการ

ขั้นที่ 4 อ่าน 20 bytes เหล่านั้น: `01000000 02000000 03000000 04000000 04000000` ตารางคือ `1, 2, 3, 4, 4` สำหรับ tens 6, 7, 8, 9, 10 นั่นคือ `switch` ใน `ledger.c` โดย `case 10` และ `case 9` ใช้ค่า 4 ร่วมกัน

หลักฐานทั้งสองใน evidence pages ของ rea เองเริ่มจาก listing และจาก `read_bytes` ของค่าคงที่ pseudocode แรกของ DX-Ball คือ `FUN_00406400(void)` โดยไม่มี stack input และมุมมอง instruction ได้แก้ไขมัน อ่าน listing ก่อน อ้าง record id แล้วจึงเขียน C

## เขียนตัวเลือก rebuild (Write the Candidates)

โฟลเดอร์ `code/fixtures/candidates/` มี rebuild แปดตัว ฟังก์ชันหนึ่งต่อหนึ่งไฟล์ สี่ตัวทำตาม listing หรือคอมไพล์เป็นโค้ดเดียวกัน อีกสี่ตัวดูสมเหตุสมผลแต่ผิด หรือผิดในแบบที่เทสต์ที่เขียนด้วยมือหนึ่งตัวจะจับได้

| ไฟล์ | แหล่งที่มา | ทำอะไร |
|---|---|---|
| `percent_change_mul_first.c` | `100 * (after - before) / before` | listing เขียนเป็น C |
| `percent_change_split.c` | `(after * 100 - before * 100) / before` | ข้อความต่างกัน แต่ bytes เหมือนกันหลัง clang fold |
| `percent_change_wide.c` | `(int)(((long)after - before) * 100 / before)` | `long` ของ pseudocode หารก่อน wrap |
| `percent_change_div_first.c` | `(after - before) / before * 100` | หารก่อน ทำให้การปัดเศษต่างกัน |
| `grade_switch.c` | `switch (score / 10)` พร้อมห้า cases | ซอร์สต้นฉบับ |
| `grade_table.c` | `unsigned slot = score / 10 - 6; slot < 5 ? points[slot] : 0` | listing เขียนเป็น C |
| `grade_thresholds.c` | `if (score >= 90) return 4; ...` | ไม่มีขอบเขตบนสำหรับ band บนสุด |
| `grade_case10_wrong.c` | `case 10: return 3;` | entry ในตารางผิดหนึ่งรายการ |

แต่ละไฟล์คอมไพล์ด้วยคำสั่งของ fixture `clang -target x86_64-unknown-linux-gnu -O1 -fno-asynchronous-unwind-tables -c` ไฟล์ object ที่คอมไพล์แล้วถูก commit ไว้ข้างซอร์ส เพื่อให้เทสต์รันบน host ที่ไม่มี clang ได้

## ขาที่หนึ่ง: รันและเปรียบเทียบ (Leg One: Execute and Compare)

นิยามของ McKeeman ปี 1998 เรื่อง differential testing ต้องการ "two or more comparable systems" ที่ป้อน "mechanically generated test cases" และถือว่าผลลัพธ์ที่ต่างกัน การค้าง หรือการ crash เป็น bug candidate เขาตั้งชื่อส่วนที่ยากที่สุดไว้ว่า "The ugliest problem in testing is evaluating the result of a test." ในที่นี้ฟังก์ชันต้นฉบับคือ oracle เราไม่จำเป็นต้องรู้คำตอบที่ถูกต้อง เราต้องการให้ต้นฉบับกับ rebuild ไม่ต่างกันเลยบน grid ที่ครอบคลุมทุก hazard

### ออกแบบ grid

`input_grid()` ใน `code/main.py` สร้าง 92 cells สำหรับ `percent_change` มันหยิบทุกคู่จากค่า `before` สิบค่าและค่า `after` เจ็ดค่า:

```
before: 0, 1, -1, 3, -3, 7, 100, -100, 2147483647, -2147483648
after:  0, 5, -5, 105, 536870911, 2147483647, -2147483648
```

สำหรับ `grade` มันหยิบ 22 คะแนน ได้แก่ทั้งสองด้านของแต่ละขอบ band, ค่าลบ, 0, 110 และขีดจำกัด `int` สองค่า `classify()` ติดแท็กแต่ละ cell: overflow มี 32 cells, negative 17, boundary 14, plain 12 และ zero guard 7 negative truncation มี 5, rounding 2, beyond the switch 2 และ trap 1

แต่ละคลาสมีเหตุผลเดียว cells ของ zero guard ตรวจ branch `TEST EDI, EDI` cells ของค่าลบตรวจการหารแบบ truncating เพราะ C และ `idiv` ปัดเข้าหาศูนย์ ดังนั้น `-9 / 10` คือ 0 และ `-10 / 10` คือ -1 cells ของ rounding ตรวจว่าการคูณเกิดก่อนการหาร ดังนั้น `(105 - 100) * 100 / 100` คือ 5 ไม่ใช่ 0 cells ของ overflow ทำให้ `(after - before) * 100` เกิน 32 บิต ส่วน cell trap เพียงหนึ่งเดียวทำให้ผลคูณที่ wrap แล้วเท่ากับ `INT_MIN` โดยมี `before` เท่ากับ -1

Yang, Chen, Eide และ Regehr สร้าง Csmith เพื่อ generate โปรแกรมที่ไม่มี undefined behaviour ความไม่ตรงกันของ oracle บน undefined behaviour คือ noise และไม่เคยเป็น bug report signed overflow เป็น undefined ใน C แต่ oracle ของเราคือ object ที่คอมไพล์แล้วซึ่งมีพฤติกรรมคงที่หนึ่งแบบ ดังนั้น overflow cells จึงอยู่ในขอบเขต บทเรียนคือการรู้ว่า cells ใดยึดกับมาตรฐาน และ cells ใดยึดกับ bytes ที่คอมไพล์แล้ว

### driver และ trap

`code/driver.c` อ่าน cell หนึ่งต่อบรรทัดจาก stdin และพิมพ์ inputs, ผลลัพธ์ของต้นฉบับ และผลลัพธ์ของ rebuild `build_harness()` คอมไพล์ candidate ด้วย `-Dpercent_change=cand_percent_change -Dgrade=cand_grade` ทำให้สองเวอร์ชันลิงก์เข้าโปรแกรมเดียวภายใต้ชื่อที่ต่างกัน บน host Linux x86-64 ต้นฉบับคือ fixture object เอง บน host อื่นมันคือ `ledger.c` ที่คอมไพล์แบบ native และรายงานบันทึก `original_kind: fixture-source`

driver ติดตั้ง handler `SIGFPE` ด้วย `sigsetjmp` และ `siglongjmp` สำหรับ `before = -1` และ `after = 536870911` ผลต่างคือ 536870912 และผลคูณ 32 บิตที่ wrap แล้วคือ -2147483648 บน x86-64 `idiv` ด้วย dividend นั้นและตัวหาร -1 จะ raise divide error exception เพราะผลหารไม่พอดีใน 32 บิต (Intel SDM Volume 2, IDIV) handler แปลงสิ่งนี้เป็นค่าที่บันทึกคือ `trap`

บน AArch64 `sdiv` ไม่มี trap และคืน -2147483648 สำหรับ operands เดียวกัน การรันของเราบน arm64 Mac บันทึกค่านั้นพอดี oracle จึงขึ้นกับสถาปัตยกรรม และรายงานระบุว่ารันบนสถาปัตยกรรมใด

### ผลลัพธ์

`prove_behaviour(PLAUSIBLE)` สร้าง rebuild `long` และ threshold rebuild cases naive สิบข้อผ่าน แต่ grid ล้มเหลวที่ 28 cells:

| ฟังก์ชัน | Inputs | คลาส | Original | Rebuild |
|---|---|---|---|---|
| `percent_change` | 3, 2147483647 | overflow | -133 | -1431655899 |
| `percent_change` | 100, 2147483647 | overflow | -101 | 2147483547 |
| `percent_change` | 2147483647, 5 | overflow | 0 | -99 |
| `grade` | 110 | เกินขอบ switch | 0 | 4 |
| `grade` | 2147483647 | เกินขอบ switch | 0 | 4 |

failures ของ `percent_change` ทั้ง 26 รายการเป็น overflow cells ที่มี `|before| > 1` สำหรับ `before` ที่เท่ากับ 1 หรือ -1 ผลหาร 64 บิตถูก truncate กลับไปเป็นค่าที่ wrap แล้ว ดังนั้น cells เหล่านั้นตรงกันโดยบังเอิญ threshold `grade` ล้มเหลวเพราะ switch ต้นฉบับไม่มี case สำหรับ tens ตั้งแต่ 11 ขึ้นไป และ `110 / 10` คือ 11

`prove_behaviour(EQUAL)` สร้าง `percent_change_mul_first.c` และ `grade_switch.c` cells ทั้ง 92 ตรงกันหมด ส่วน `percent_change_div_first.c` ล้มเหลวสองในสี่ cases naive ซึ่งเป็น case เดียวที่เทสต์ที่เขียนด้วยมือจับได้จริง

`oracle_disagreements()` ตรวจอีกหนึ่งอย่าง `percent_change_model()` และ `grade_model()` เป็นโมเดล Python ของ listing โดยมี `wrap32()` สำหรับการคูณ 32 บิต และ `idiv32()` สำหรับกฎสถาปัตยกรรม รายงานเปรียบเทียบโมเดลกับต้นฉบับที่สังเกตได้ในทุก cell การไม่มีความไม่ตรงกันเลยหมายความว่าโมเดลและ binary ตรงกันทุก cell โมเดลคือ derived evidence ส่วนการรันคือ observed evidence รายงานเก็บทั้งสองไว้ในฟิลด์แยกกัน
## ขาที่สอง: คอมไพล์ใหม่และเทียบกัน (Leg Two: Recompile and Compare)

พฤติกรรมบน grid เป็นขาแรก ขาที่สองถามว่า rebuild ที่คอมไพล์ด้วย compiler และ flag ชุดเดียวกันจะให้ไบต์เหมือนกันหรือไม่ โปรเจกต์ DX-Ball รายงานค่า "63 matching bytes" สำหรับ helper ของมัน โปรเจกต์ TH04 รายงานการตรงกัน 2,139 ไบต์ ทั้งสองใช้ compiler ของยุคตัวเอง ส่วน rea ทำขั้นนี้เองไม่ได้ เครื่องมือ `compare_functions` ทำ line-diff กับข้อความ provider และแนบข้อจำกัดไว้ว่า "Assembly เป็นข้อความ provider ที่มองไม่เห็นข้างใน การ normalize relocation ใช้ไม่ได้"

### อ่าน object

`ElfObject` ใน `code/main.py` อ่าน ELF64 relocatable object ไฟล์เดียวด้วย `struct.unpack_from` มันตรวจ magic, คลาส 64-bit, ข้อมูลแบบ little-endian, `e_machine` เป็น 62 และ `e_type` เป็น 1 จากนั้นไล่ section header, string table, `.symtab` และทุก section `.rela` ใน fixture `percent_change` เริ่มที่ offset 0 ของ `.text` ขนาด 16 และ `grade` อยู่ที่ `0x10` ขนาด 46 `total` เริ่มที่ `0x40` ขนาด 31 และ `grade_label` อยู่ที่ `0x60` ขนาด 63

16 ไบต์ของ `percent_change` คือ `85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3` ฟังก์ชันนี้ไม่มี relocation ส่วน `grade` มีหนึ่งรายการ: offset `0x26` ภายในฟังก์ชัน ชนิด `R_X86_64_PC32` symbol `.rodata` addend `0x10` มันอยู่ในคำสั่ง `leaq` ขนาด 7 ไบต์ที่ offset `0x23` ซึ่งสี่ไบต์สุดท้ายคือ displacement field

### มาสก์ แล้วเทียบ record

ใน RELA object addend อยู่ใน record ของ relocation และไบต์ของ field ทั้งสี่เป็นศูนย์ ตัวเลือก `grade_switch.o` ก็มีศูนย์ตรงนั้นเช่นกัน การเทียบไบต์ตรง ๆ จะผ่านทั้งที่สอง relocation ระบุตำแหน่งต่างกัน `mask_relocations()` ทำให้ field เป็นศูนย์ทั้งสองฝั่งอยู่ดี วิธีเดียวกันจึงใช้ได้กับ REL object และ Mach-O ด้วย ซึ่งที่นั่น field เก็บ addend

จากนั้น `prove_bytes()` เทียบ record ของ relocation ตาม offset, ชนิด และ target section ต้นฉบับระบุ `.rodata+0x10` ส่วนตัวเลือกระบุ `.rodata-0x4` addend ต่างกันเพราะ object ของตัวเลือกไม่มีตาราง `labels.rel` อยู่หน้า switch table addend ที่ต่างกันหมายถึง offset ที่ต่างกัน ไม่ได้หมายถึงฟังก์ชันที่ต่างกัน

### อ่านค่าคงที่ที่ relocation ชี้ไป

สำหรับ field แบบ PC-relative ที่เป็นส่วนท้ายของคำสั่ง CPU จะบวกที่อยู่ของคำสั่งถัดไป ดังนั้นเป้าหมายคือ symbol + addend + 4 ในต้นฉบับได้ `.rodata+0x14` ส่วนในตัวเลือกได้ `.rodata+0x0` `read_table()` อ่าน entry ขนาด 4 ไบต์ห้ารายการที่ตำแหน่งนั้น ทั้งสองฝั่งมี `1, 2, 3, 4, 4`

จำนวนห้ามาจากลิสติ้ง: `CMP ECX, 0x4` ที่มี `JA` รับ index 0 ถึง 4 และ `[RCX + RAX*0x4]` อ่าน 4 ไบต์ต่อ index `CLAIMS` ใน `code/main.py` บันทึกรูปร่างนั้นสำหรับ `grade` และบันทึกว่า `percent_change` ไม่มี relocation

ขั้นนี้มีอยู่เพราะบั๊กที่โปรเจกต์ TH08 บันทึกไว้ การเทียบแบบเดิมของมัน "ย้อนที่อยู่เป้าหมายกลับเข้า relocation field ของคำสั่ง แล้วเทียบไบต์ของคำสั่งโดยไม่ตรวจข้อมูล floating-literal ที่ที่อยู่นั้น ดังนั้น source `0.0` จึงดูตรงกับ target `128.0` ได้เป๊ะ" การแก้ไขตรวจ 1,548 จุดอ้างอิง floating-literal และแก้เพิ่มอีกสิบสองจุด `grade_case10_wrong.c` คือเวอร์ชันของเราที่มีบั๊กนี้ code bytes 46 ไบต์เท่ากับต้นฉบับ record ของ relocation มีรูปร่างเดียวกัน และตารางของมันคือ `1, 2, 3, 4, 3` มีเพียงการเช็กค่าคงที่เท่านั้นที่ทำให้มันไม่ผ่าน

### ผลลัพธ์

| ตัวเลือก | ขนาด | ไบต์ที่มาสก์แล้ว | record ของ relocation | ตาราง | สถานะ |
|---|---|---|---|---|---|
| `percent_change_mul_first` | 16 vs 16 | เท่ากัน | ไม่มี | ไม่มี | ผ่าน |
| `percent_change_split` | 16 vs 16 | เท่ากัน | ไม่มี | ไม่มี | ผ่าน |
| `percent_change_wide` | 16 vs 26 | ขนาดต่างกัน | ไม่มี | ไม่มี | ไม่ผ่าน |
| `percent_change_div_first` | 16 vs 18 | ขนาดต่างกัน | ไม่มี | ไม่มี | ไม่ผ่าน |
| `grade_switch` | 46 vs 46 | เท่ากัน | รูปแบบเดียวกัน | `1,2,3,4,4` ทั้งคู่ | ผ่าน |
| `grade_table` | 46 vs 46 | เท่ากัน | รูปแบบเดียวกัน | `1,2,3,4,4` ทั้งคู่ | ผ่าน |
| `grade_thresholds` | 46 vs 39 | ขนาดต่างกัน | 1 vs 0 | ไม่มี | ไม่ผ่าน |
| `grade_case10_wrong` | 46 vs 46 | เท่ากัน | รูปแบบเดียวกัน | `1,2,3,4,4` vs `1,2,3,4,3` | ไม่ผ่าน |

มีสองผลลัพธ์ที่ควรดูอีกรอบ `percent_change_split.c` มี source text ต่างกันแต่ไบต์เหมือนกัน เพราะ clang มองว่า signed overflow เป็น undefined และรวม `after * 100 - before * 100` เป็นการคูณครั้งเดียว `grade_table.c` ก็ตรงกันไบต์ต่อไบต์เช่นกัน ดังนั้น compiler ไปถึงตารางเดียวกันทั้งจาก array index และจาก `switch` การตรงกันของไบต์พิสูจน์ได้ว่า compiler นี้ พร้อม flag เหล่านี้ สร้างโค้ดเดียวกันจากตัวเลือก แต่ไม่ได้พิสูจน์ว่าตัวเลือกคือ source text ดั้งเดิม

ขนาดใช้วินิจฉัยได้ แต่ไม่ใช่เกณฑ์การยอมรับ หน้า evidence ของ rea บันทึกตัวเลือกขนาด 1,825 ไบต์ที่ความยาวถูกต้อง แต่มี 467 ไบต์ต่างกัน rebuild ของ `wide` มี 26 ไบต์ เพราะ `movslq`, `imulq`, `cqto` และ `idivq` แทนที่รูปแบบ 32-bit ลิสติ้งบอกเราเรื่องความกว้างนี้ก่อนจะคอมไพล์ด้วยซ้ำ

## Agent loop บน rea (The Agent Loop Over rea)

tool MCP ของ rea หกสิบห้าตัวไม่มีคำสั่ง CLI และ `verify_reconstruction` เป็นหนึ่งในนั้น `McpStdioClient` ใน `code/main.py` คือ client ที่เล็กที่สุดที่เข้าถึงมันได้ มันเริ่ม `npx -y rea-agents@6.5.0 mcp` เขียน JSON-RPC request หนึ่งรายการต่อบรรทัดไปยัง stdin และอ่าน JSON object หนึ่งรายการต่อบรรทัดจาก stdout ในเธรดแยก มันส่ง `initialize` พร้อม protocol version `2025-11-25` จากนั้นส่ง `notifications/initialized` แล้วส่ง `tools/call` deadline เริ่มต้นต่อการเรียกคือ 330 วินาที ซึ่งเป็นตัวเลขเดียวกับที่ rea อนุญาตสำหรับการ cold start ของ Ghidra

`agent_loop()` ทำหกการเรียกและบันทึกแต่ละครั้ง:

```json
{
  "step": 2,
  "tool": "analyze_function",
  "arguments": {"procedure": "percent_change"},
  "seconds": 6.31,
  "is_error": false,
  "evidence_id": "ev_e88b10dc0c6400e51bb6f7fdc3eaea8d2c97cc02463f0db3e6afeefc273197cd",
  "confidence": "observed",
  "authority": "shipped-artifact",
  "limitations": ["Resolved reference metadata identifies computed, indirect, external, call, jump, and data edges; unresolved targetless flows remain unknown, and function classifications distinguish thunks and externals.", "..."],
  "result_sha256": "..."
}
```

Evidence record ฉบับเต็มเก็บภายใต้ id ของมันในไฟล์เดียวกัน pseudocode และลิสติ้งที่การ rebuild มาจากเป็นส่วนหนึ่งของ fixture `table_address()` หา operand `LEA` ในลิสติ้ง `grade` แล้วป้อนให้ `read_bytes` `open_binary`, `get_evidence_bundle` และ `close_binary` ไม่คืน Evidence record และถูกบันทึกโดยมี id เป็น null

`run_agent(live=True)` ขับ rea เมื่อ `npx` อยู่บน path และ `GHIDRA_INSTALL_DIR` ระบุไดเรกทอรี ไม่เช่นนั้นมันจะเล่นซ้ำ fixture และบอกไว้ใน stderr การเทสต์ไปอีกขั้น `code/tests/fake_rea_server.py` คือ stand-in server ที่ตอบแต่ละ `tools/call` ด้วย record ที่บันทึกไว้สำหรับ tool และ arguments เดียวกัน client และ loop รันกับมันทุกครั้งที่เทสต์รัน โดยไม่มี rea, Ghidra หรือ Java ติดตั้งอยู่เลย

### verifier ของ rea พูดอะไรได้และพูดอะไรไม่ได้

`verify_reconstruction` ของ rea รับ claim ที่ชี้ไปยัง Evidence การเทียบ แล้วคืน pass, fail หรือ unknown ต่อ claim ข้อจำกัดคงที่ของมันเขียนว่า "Pass หมายถึง claim ที่ประกาศไว้ทุกข้อผ่าน แต่ไม่ได้ยืนยันว่าการ implement เทียบเท่ากันทั้งระบบ" claim เกี่ยวกับฟังก์ชันเทียบข้อความ provider จาก `compare_functions` claim เชิงพฤติกรรมเทียบ process capture สองชุดที่บันทึกจาก `compare_process_captures` เมื่อ source record มี call coverage ไม่สมบูรณ์ claim เกี่ยวกับการเรียกจะเป็น `unknown` ไม่มีอะไรภายใน rea ที่คอมไพล์ฟังก์ชันที่ rebuild แล้วหรือรันมันบน grid input ของคุณ สองขาในบทเรียนนี้คือส่วนที่ rea ปล่อยให้คุณทำเอง

obligation ledger ของ rea คาดหวัง proof record ที่มี `predicate_type: "rea.reconstruction-proof"`, `operation: "verify_reconstruction_obligations"`, `confidence: "observed"` และ `normalized_result.passed === true` ไม่มี tool สาธารณะของ rea ตัวไหนสร้างมันขึ้นมา `build_proof()` ใน `code/main.py` สร้างมันขึ้น:

```json
{
  "predicate_type": "rea.reconstruction-proof",
  "operation": "verify_reconstruction_obligations",
  "confidence": "observed",
  "authority": "controlled-replay",
  "normalized_result": {
    "passed": true,
    "status": "pass",
    "claims": [
      {"claim_id": "percent_change.behaviour", "kind": "behavioral", "status": "pass", "evidence_ids": ["ev_e88b10dc..."]},
      {"claim_id": "grade.behaviour", "kind": "behavioral", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]},
      {"claim_id": "percent_change.bytes", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_e88b10dc..."]},
      {"claim_id": "grade.bytes", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]},
      {"claim_id": "grade.referenced-constants", "kind": "structural-function", "status": "pass", "evidence_ids": ["ev_67b6d3f9..."]}
    ]
  },
  "evidence_links": ["ev_e88b10dc...", "ev_67b6d3f9..."],
  "evidence_id": "ev_..."
}
```

id คือ `ev_` บวก SHA-256 ของ record โดยไม่รวม id คำนวณจาก JSON แบบ compact ที่เรียง key แล้ว `aggregate()` เป็นแบบ fail-closed: `fail` ชนะ จากนั้น `unknown` และ claim list ที่ว่างเปล่าคือ `unknown` บนโฮสต์ที่ไม่มี C compiler สอง behaviour claim เป็น `unknown` ดังนั้น record จึงระบุ `unknown` แม้ว่าทั้งสอง byte claim จะผ่าน `authority` คือ `controlled-replay` เพราะหลักฐานมาจาก harness ของเราเอง ไม่ได้มาจากไฟล์ object เพียงอย่างเดียว

## งานวิจัยว่าอย่างไร (What the Research Says)

Liu, Raff และ Micinski วัดระบบ decompilation แปดระบบในเก้าการตั้งค่าในปี 2026 candidate ที่ผ่านทุกเทสต์ที่ benchmark รวมไว้ยังคงต่างกันบน input ที่ fuzz แล้ว อัตรานี้อยู่ที่ 4.9 เปอร์เซ็นต์โดยรวม และสูงถึง 13 เปอร์เซ็นต์สำหรับระบบหนึ่ง จากฟังก์ชันจาก library บน GitHub 300 ตัวและฟังก์ชันที่อิงกับ CVE 287 ตัว โมเดล refinement ที่แข็งแรงที่สุดเพิ่ม build rate ของ Ghidra จาก 75 เปอร์เซ็นต์เป็น 90 เปอร์เซ็นต์ ในฟังก์ชันชุดเดียวกัน อัตราการจับคู่พฤติกรรมลดจาก 74 เปอร์เซ็นต์เป็น 62 เปอร์เซ็นต์ พวกเขาสืบสาเหตุไปที่ field, type, callee และ guard ที่ถูกประดิษฐ์ขึ้น ซึ่งเข้ามาแทนที่ส่วนที่ไม่รู้ซึ่งมองเห็นได้ที่ decompiler แบบดั้งเดิมทิ้งไว้

ประเภท `percent_change_wide.c` ของเราเป็นหนึ่งในประเภทที่ถูกประดิษฐ์ขึ้นนั้น pseudocode เสนอ `long` การ rebuild เก็บมันไว้ ผลลัพธ์คอมไพล์ได้ ผ่านสิบเทสต์ และล้มเหลว 26 เซลล์ overflow การ rebuild แบบ grade-threshold เป็น guard ที่ถูกประดิษฐ์ขึ้น ทั้งสองจะนับเป็น re-executable ภายใต้ metric ของ LLM4Decompile ซึ่งคอมไพล์ output ใหม่และรัน assertion ของ benchmark pseudo-C ของ Ghidra เองผ่าน 20.12 เปอร์เซ็นต์ของ assertion เหล่านั้นบน HumanEval-Decompile

DecompileBench วัดฟังก์ชัน 23,400 ตัวจาก 130 โปรแกรมจริง พบว่าวิธีที่ใช้ LLM ได้คะแนน functionality correctness ต่ำกว่า industrial decompiler ถึง 52.2 เปอร์เซ็นต์ แต่ได้คะแนน understandability สูงกว่า

หลักฐานสามแบบที่วงการใช้คือสามขาที่คุณสร้างได้ Phoenix และ DREAM คอมไพล์ output ใหม่และรันเทสต์ของโปรแกรมต้นฉบับ McKeeman และ Csmith รัน generated input กับต้นฉบับโดยให้ input อยู่ภายใน defined behaviour Ramos และ Engler ตรวจสอบฟังก์ชัน C สองตัวด้วย bounded symbolic execution ซึ่งพิสูจน์ความเท่ากันบนทุก path ที่สำรวจได้จนถึงขนาด input หนึ่ง บทเรียนนี้สร้างสองแบบแรก แบบที่สามคือ practice lab ใน evidence ledger ของบทเรียนที่ 35 เมื่อ grid เล็กเกินกว่าจะเชื่อถือได้
## ลงมือสร้าง (Build It)

รัน harness ที่ใช้ standard library:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/main.py
npx tsx code/main.ts
```

หากมี clang อยู่ใน path demo จะคอมไพล์ candidate ทั้งสองคู่และรัน 92 cell สำหรับแต่ละคู่ จากนั้นคอมไพล์ candidate แปดตัวใหม่ replay การรันของ agent และสร้าง proof record ขึ้นมา หากไม่มี clang จะอ่าน object ที่ commit ไว้แล้วรายงาน behaviour claim เป็น `unknown`

ผลลัพธ์ที่คาดหวังบน Mac ที่ใช้ arm64:

```json
{
  "host": "aarch64 Darwin",
  "originalKind": "fixture-source",
  "gridCells": 92,
  "plausible": {"naivePassed": true, "gridMismatches": 28, "oracleDisagreements": 0},
  "equal": {"naivePassed": true, "gridMismatches": 0, "oracleDisagreements": 0},
  "legTwo": {
    "percent_change_mul_first": {"status": "pass", "reasons": []},
    "percent_change_wide": {"status": "fail", "reasons": ["size 16 vs 26 bytes"]},
    "grade_case10_wrong": {"status": "fail", "reasons": ["referenced constants differ: [1, 2, 3, 4, 4] vs [1, 2, 3, 4, 3]"]}
  },
  "agentRun": {"mode": "replayed fixture", "server": {"name": "rea", "version": "6.5.0", "protocolVersion": "2025-11-25"}},
  "proof": {"status": "pass", "evidence_id": "ev_..."}
}
```

อ่าน `code/main.py` ตามลำดับนี้:

1. `wrap32()` `c_div()` `idiv32()` และฟังก์ชัน `*_model()` ทั้งสองตัว เก็บ integer semantics ของ listing
2. `input_grid()` และ `classify()` สร้างและ tag cell ทั้ง 92 cell
3. `build_harness()` และ `execute()` คอมไพล์โปรแกรมหนึ่งตัวจาก original, candidate ที่เปลี่ยนชื่อแล้ว และ `driver.c` จากนั้นรัน cell
4. `prove_behaviour()` คืน leg-one report ที่มี mismatch และความไม่ตรงกันระหว่าง model
5. `ElfObject` อ่าน header, symbol และ record ของ `.rela` `mask_relocations()` และ `read_table()` เตรียมการเปรียบเทียบ
6. `prove_bytes()` คืน leg-two report ที่มีขนาด ช่วงที่ถูก mask รูปแบบ relocation และ table
7. `McpStdioClient` และ `agent_loop()` สั่งงาน rea และบันทึกแต่ละขั้น
8. `build_proof()` และ `aggregate()` สร้าง record แบบ fail-closed

## นำไปใช้ (Use It)

หากต้องการพิสูจน์ว่าฟังก์ชันใหม่เท่ากัน ให้ทำขั้นตอนต่อไปนี้ซ้ำ:

1. ดึง `analyze_function` ของฟังก์ชันนั้นและบันทึก evidence id อ่าน listing ก่อน pseudocode
2. เขียน candidate จากความกว้างของ operation ใน listing และคงชื่อฟังก์ชันเดิมของ original ไว้
3. ไล่รายการ multiply, add, subtract และ divide ทั้งหมดใน listing แล้วเพิ่ม grid input ที่ทำให้แต่ละ operation ล้น (wrap) ที่ความกว้างของตัวเอง
4. เพิ่มทั้งสองฝั่งของทุก compare constant ใน listing สำหรับ `grade` ค่าเหล่านั้นคือ 6 และ 4 หลังการ subtract
5. เพิ่มทุก divisor ที่อาจทำให้เกิด trap บน target และบันทึกว่า architecture ใดเป็นผู้รัน grid
6. รันทั้งสอง leg และอ่าน reason ก่อนดู status
7. เก็บ proof record ไว้ข้าง candidate `evidence_links` ของมันบอกผู้อ่านว่า claim นี้อ้างอิง record ใดบ้าง

รันทั้งสอง leg ใหม่ทุกครั้งที่ compiler อัปเดต byte ที่ตรงกันเป็นข้อยืนยันเกี่ยวกับ compiler ตัวเดียวที่ใช้ flags ชุดเดียวเท่านั้น

## ห้องทดลองแบบโต้ตอบ (Interactive Lab)

### Lab A: model และการรัน

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal/code
python3 -q
```

รัน:

```python
from main import *
percent_change_model(3, INT_MAX)
percent_change_model(-1, 536870911, "x86_64")
percent_change_model(-1, 536870911, "aarch64")
report = prove_behaviour(PLAUSIBLE)
report.naive_passed, len(report.mismatches), report.mismatches[0]
```

การเรียกครั้งแรกได้ -133 ซึ่งคือผลคูณที่ล้นแล้วหารด้วย 3 การเรียกครั้งที่สองได้ `'trap'` และครั้งที่สามได้ -2147483648 report แสดงว่า naive case ผ่าน 10 กรณี และ grid cell ไม่ผ่าน 28 cell เปรียบเทียบ `report.oracle_disagreements` กับ list ว่าง

### Lab B: อ่าน object

```python
obj = ElfObject(ORIGINAL_OBJECT)
grade = obj.function("grade")
grade.size, grade.data[0x26:0x2a].hex(), grade.relocations
read_table(obj, grade.relocations[0], 5, 4)
```

field bytes คือ `00000000` relocation ระบุ `.rodata` ที่มี addend `0x10` และ table อ่านได้ `[1, 2, 3, 4, 4]`

### Lab C: ทำให้ constant หนึ่งตัวผิด

```python
report = prove_bytes("grade", CANDIDATES / "grade_case10_wrong.o")
report.masked_equal, report.relocations_match, report.tables_equal, report.reasons()
```

bytes ตรงกัน record ตรงกัน แต่ table ไม่ตรง ตอนนี้แก้ `grade_case10_wrong.c` ให้ `case 10` คืนค่า 4 อีกครั้ง คอมไพล์ใหม่ด้วยคำสั่ง fixture แล้วดู status เปลี่ยนเป็น `pass`

### Lab D: สั่งงาน rea

เมื่อติดตั้ง rea 6.5.0 และ Ghidra 12.1.4 แล้ว:

```bash
GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec \
JAVA_HOME=/opt/homebrew/opt/openjdk@21 \
python3 code/main.py --live
GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec \
JAVA_HOME=/opt/homebrew/opt/openjdk@21 \
npx tsx code/main.ts --live
```

`analyze_function` แรกใช้เวลาหลายวินาทีขณะที่ Ghidra import object เปรียบเทียบ evidence id ใหม่กับการรันที่ commit ไว้ bytes เดียวกันภายใต้ analysis profile เดียวกันจะให้ id เดียวกัน เพราะ id คือ content hash ที่ไม่รวม file path

## แล็บฝึกปฏิบัติ (Practice Lab)

ขยายทั้งสอง leg ไปยัง `total` และ `grade_label` จาก object เดียวกัน

ข้อกำหนด:

- สำหรับ `total` input คือ array และ count สร้าง cell ที่มี count เป็น 0, count ติดลบ, มี element หนึ่งตัว และผลรวมที่ล้นที่ 32 บิต
- สำหรับ `grade_label` ฟังก์ชันเรียก `grade` แบบ inline และอ่าน `labels.rel` ซึ่งเป็น table ของ relative string offset ห้าตัว โดยแต่ละตัวมี relocation ของตัวเองอยู่ใน `.rela.rodata`
- เพิ่ม entry ของ `CLAIMS` สำหรับ `grade_label` ที่มี relocation สองรายการ และ table ของ entry ขนาด 4 byte ห้ารายการ แล้วเปรียบเทียบ string ที่ entry เหล่านั้นชี้ไป
- บันทึกว่า cell ใดที่ model และการรันให้ผลไม่ตรงกัน (หากมี) และอธิบายแต่ละกรณีจาก listing
- เพิ่ม claim หนึ่งรายการต่อ leg ต่อฟังก์ชันลงใน proof record และคง aggregate ให้เป็น fail-closed

ถือว่าสำเร็จเมื่อ proof record แสดงสี่ฟังก์ชัน ทุก claim มี evidence id และ `grade_label` ล้มเหลวเมื่อ label string หนึ่งต่างกัน

## แล็บให้คะแนน (Graded Lab)

คำถามห้าข้อเกี่ยวกับ fixture ของบทเรียนนี้ หาคำตอบแต่ละข้อด้วยโค้ดที่คุณสร้าง แล้วเขียนลงใน `code/lab_answers.json` เขียนตัวเลขเป็นตัวเลขหรือเป็น hex string เช่น `"0x40"` และเขียน list เป็น JSON list

1. `t1`: percent_change_model(3, 105) บน x86_64
2. `t2`: percent_change_model(0, 5) บน x86_64
3. `t3`: grade_model(100)
4. `t4`: จำนวน cell ใน input_grid()
5. `t5`: จำนวน grid cell ที่ model x86_64 เกิด trap

ตรวจคำตอบของคุณ:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/lab.py
npx tsx code/lab.ts
```

checker คำนวณค่าที่คาดหวังแต่ละค่าจาก `code/main.py` บน fixture ที่ commit ไว้ มันพิมพ์ `PASS`, `FAIL` หรือ `TODO` สำหรับแต่ละงาน พร้อมคะแนน และจะ exit ด้วยค่า 0 ก็ต่อเมื่อผ่านครบทั้งห้าข้อ `python3 code/lab.py my-answers.json` ตรวจอีกไฟล์หนึ่ง `code/tests/test_lab.py` พิสูจน์ว่า checker ยอมรับคำตอบที่ถูกและปฏิเสธคำตอบที่ผิดได้

### ดูการทำงานจริง

หน้า [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler) machine จบด้วย pseudocode และจัดเป็น inferred หน้านั้นไม่ได้พิสูจน์ข้อความดังกล่าว บทเรียนนี้คือขั้นตอนที่เปลี่ยน claim นั้นให้เป็นสิ่งที่ตรวจสอบได้แล้ว

## ทักษะผลลัพธ์ (Output Skill)

บทเรียนนี้สร้าง `outputs/skill-rebuild-and-prove-equal.md` ใช้มันเพื่อเปลี่ยน evidence ของฟังก์ชันและการ rebuild candidate ให้เป็น proof สองขาและ proof record ทักษะนี้กำหนดให้ต้องอ่าน listing ก่อน pseudocode, มี grid ที่ครอบคลุมทุก hazard class, มีการ mask relocation พร้อมการตรวจ constant และมี aggregate แบบ fail-closed

## ตรวจสอบ (Verify It)

รัน demo และ test suite:

```bash
cd phases/13-tools-and-protocols/36-rebuild-and-prove-equal
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

35 test พิสูจน์ว่า:

- `c_div()` ตัดทิ้งเข้าหาศูนย์ และ `wrap32()` เป็นไปตาม two's complement
- model ให้ -133 สำหรับ `(3, INT_MAX)`, `trap` สำหรับ trap cell บน x86-64 และ -2147483648 บน AArch64
- grid มี 92 cell และครอบคลุมทุก hazard class และ naive case หลีกเลี่ยงทุก hard class
- ELF reader พบสี่ฟังก์ชันที่ offset และขนาดตามที่บันทึกไว้
- `percent_change` มีขนาด 16 byte และไม่มี relocation ส่วน `grade` มี `R_X86_64_PC32` หนึ่งรายการที่ `0x26`
- relocation field bytes เป็นศูนย์ และการ mask ไม่เปลี่ยนแปลงอะไรใน RELA object นี้
- candidate ที่ commit ไว้ทั้งแปดตัวได้ status ที่คาดหวัง พร้อม reason ที่บันทึกไว้
- `grade_case10_wrong` ผ่านการเทียบ masked bytes และล้มเหลวเฉพาะการตรวจ constant
- การรัน leg-one ที่บันทึกไว้แสดงว่า naive ผ่านสิบกรณี mismatch 28 รายการ และความไม่ตรงกันของ model เป็นศูนย์
- เมื่อมี compiler ทั้งสองคู่จะ rebuild และรันใหม่ได้ผลลัพธ์เดียวกัน
- การรันของ agent กำหนดเป้าหมายเป็น object ที่ commit ไว้ด้วย SHA-256 ตามลำดับ และทุกขั้น Evidence มี `ev_` id
- record ของ `read_bytes` ตรงกับ table ที่ ELF reader พบ
- client สั่งงาน fake server และบันทึก evidence id ชุดเดียวกับการรันจริง
- ผลลัพธ์ error จาก server ถูกบันทึกลงใน run record
- `aggregate()` เป็น fail-closed และ proof id คำนวณซ้ำได้จากเนื้อหา

## โหมดความล้มเหลวในระบบจริง (Production Failure Modes)

| ความล้มเหลว | รายงานที่อ่อนจะบอกว่า | harness ต้องพิสูจน์อะไร |
|---|---|---|
| การ rebuild ยังคง `long` ของ decompiler ไว้ | "test สิบรายการผ่าน" | 26 overflow cell ต่างจาก original |
| การใช้ threshold แทน switch | "ทุก grade band ผ่าน" | 110 และค่ามากกว่าคืน 0 ใน original |
| หารก่อนคูณ | "สูตรเท่ากันทางพีชคณิต" | rounding cell ต่างกัน และ naive case ล้มเหลว |
| ข้าม trap cell | "ไม่มี crash" | x86-64 raise `#DE`, AArch64 คืน `INT_MIN` และ report ระบุ host |
| เทียบ byte โดยไม่ mask | "bytes เท่ากัน" | record ของ relocation ระบุ offset ที่ต่างกัน |
| mask โดยไม่อ่าน constant | "bytes เท่ากันหลัง mask" | `1,2,3,4,3` ต่างจาก `1,2,3,4,4` |
| ใช้ขนาดเป็นเกณฑ์การยอมรับ | "ความยาวเท่ากัน" | byte ที่ต่างกันอยู่ภายในความยาวเดียวกัน |
| compiler หรือ flags ต่างกัน | "bytes ต่างกัน การ rebuild ผิด" | source เดียวกันให้ bytes ต่างกัน ดังนั้นการเปรียบเทียบเป็นโมฆะ |
| ปฏิบัติต่อ model เหมือนผลสังเกต | "model ตรงกัน" | การรันคือผลที่สังเกตได้ model คือสิ่งที่ได้มา และความไม่ตรงกันถูกแสดงรายการไว้ |
| claim ที่ไม่มี evidence id | "verified" | ทุก claim เชื่อมโยงกับ `ev_` record ของฟังก์ชันที่ครอบคลุม |
| ไม่มี compiler บน CI host | "passed" | behaviour claim เป็น `unknown` และ aggregate เป็น `unknown` |
| อ่าน pseudocode เป็น source | "decompiler ว่าเป็น long" | listing แสดง `IMUL EAX`, `CDQ`, `IDIV EDI` |

## กฎการปฏิบัติงาน (Operational Rule)

เขียนการ rebuild จาก listing และระบุ record ที่มาของมัน รันเทียบกับ original บน grid ที่ทำให้ค่ากลางทุกค่าล้นและครอบคลุมทุก compare constant คอมไพล์ใหม่ด้วย flags เดิมของ original, mask ฟิลด์ relocation, เปรียบเทียบ record และอ่าน constant ที่ record เหล่านั้นชี้ไป บันทึกแต่ละ claim พร้อม evidence id และให้ claim ที่ยืนยันไม่ได้คงสถานะ unknown

## อ่านเพิ่มเติม (Further Reading)

- [McKeeman, Differential Testing for Software, Digital Technical Journal 10(1), 1998](https://www.cs.tufts.edu/comp/150FP/archive/bill-mckeeman/DifferentailTesting.pdf)
- [Yang, Chen, Eide, Regehr, Finding and Understanding Bugs in C Compilers, PLDI 2011](https://doi.org/10.1145/1993498.1993532)
- [Ramos, Engler, Practical, Low-Effort Equivalence Verification of Real Code, CAV 2011](https://doi.org/10.1007/978-3-642-22110-1_55)
- [Schwartz, Lee, Woo, Brumley, Native x86 Decompilation Using Semantics-Preserving Structural Analysis, USENIX Security 2013](https://www.usenix.org/conference/usenixsecurity13/technical-sessions/presentation/schwartz)
- [Liu, Raff, Micinski, When LLM Decompilers Recompile More and Preserve Less, arXiv 2609.05370, 2026](https://arxiv.org/abs/2609.05370)
- [Gao et al., DecompileBench, Findings of ACL 2025](https://aclanthology.org/2025.findings-acl.1194/)
- [Tan et al., LLM4Decompile, arXiv 2403.05286, 2024](https://arxiv.org/abs/2403.05286)
- [System V gABI, บทที่ 4, Relocation](https://www.sco.com/developers/gabi/latest/ch4.reloc.html)
- [repository ของ x86-64 psABI, ชนิด relocation](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Intel 64 and IA-32 Architectures Software Developer's Manual, เล่ม 2, IDIV](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [Arm Architecture Reference Manual for A-profile, DDI 0487, SDIV](https://developer.arm.com/documentation/ddi0487/latest)
- [สัญญา MCP ของ rea 6.5.0](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/mcp-contracts.md)
- [บัญชีข้อผูกพันการสร้างใหม่ (reconstruction obligation ledgers) ของ rea 6.5.0](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/reconstruction-obligation-ledgers.md)
