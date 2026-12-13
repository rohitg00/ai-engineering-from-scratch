# Idiom ของคอมไพเลอร์: การ optimize ทำอะไรกับโค้ดของคุณ และจะอ่านกลับอย่างไร (Compiler Idioms: What Optimization Does to Your Code and How to Read It Back)

> คอมไพเลอร์ที่ทำ optimization จะแทนที่โครงสร้างในซอร์สด้วยรูปแบบคำสั่งที่ถูกกว่า แต่ละรูปแบบมีที่มาทางคณิตศาสตร์ และบทนี้จะสร้าง recognizer ที่ไล่ที่มานั้นย้อนกลับและตรวจสอบกับซอร์สโค้ด

**Type:** Build
**Languages:** Python, TypeScript, C, x86-64 assembly, AArch64 assembly
**Prerequisites:** Phase 13 · 33 (disassembly and control flow), Phase 13 · 34 (lifting to pseudocode), Phase 13 · 38 (calling conventions)
**Time:** ~150 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- หาค่า magic number และ shift สำหรับการหารด้วยค่าคงที่ใดก็ได้ ด้วยขอบเขตของ Granlund-Montgomery และกู้คืนตัวหารจากค่าคงที่ที่ clang ปล่อยออกมา
- ระบุวิธีทั้งห้าที่ LLVM ใช้ lower `switch` และอ่านจำนวน entry, ตำแหน่งของตาราง และ entry จาก object ได้
- อ่าน loop ที่ถูก vectorize ได้ โดยระบุ lane, accumulator, จำนวน element ต่อหนึ่ง iteration, trip-count mask, reduction และ remainder loop
- จดจำ tail call, inlined callee, branchless select และ loop ที่กลายเป็น `memset` หรือ `memcpy` ได้
- รายงานทุก idiom พร้อม instruction หลักฐานและรูปแบบซอร์สที่ถอดรหัสแล้ว บน x86-64 และ AArch64 ที่ `-O0` ถึง `-O3`
- เปรียบเทียบผลลัพธ์กับสิ่งที่ Ghidra, angr, radare2, rizin และ lldb แสดงสำหรับไบต์ชุดเดียวกัน

## ปัญหา (The Problem)

คุณคอมไพล์ `idioms.c` ที่ `-O2` แล้วถาม agent ว่า `div7u` ทำอะไร agent อ่าน `imulq $0x24924925, %rax, %rax` และตอบว่าฟังก์ชันนี้คูณด้วย 613566757 แล้ว shift และบวก ทุกคำเป็นความจริง แต่ฟังก์ชันนี้คำนวณ `x / 7`

ใน object เดียวกันมี `switch` ที่มีเจ็ดกรณีและไม่มี jump เลย `switch` ที่มีห้ากรณีซึ่งเป็น jump table, `switch` ที่มีสองกรณีซึ่งเป็น `sete` และ `cmovne` และ loop บน `n` จำนวนเต็ม ที่ประมวลผลครั้งละแปดจำนวนเต็มในสอง register `xmm` แล้วทำส่วนที่เหลือใน loop ที่สองให้เสร็จ ที่ `-O0` ซอร์สเดียวกันให้ `divl`, jump table ขนาดเจ็ด entry และ scalar loop หนึ่งตัว ที่ `-O1` switch เจ็ดกรณีกลายเป็นตารางค่า และ vector loop ยังไม่มีอยู่เลย

รูปแบบเหล่านี้คือ idiom คอมไพเลอร์ปล่อยแต่ละรูปแบบจากกฎที่คุณอ่านได้ในซอร์สของมัน และแต่ละรูปแบบสามารถถอดรหัสย้อนกลับไปยังโครงสร้างที่มันมาจากได้ การถอดรหัสคือการคำนวณทางคณิตศาสตร์ และการคำนวณนั้นตรวจสอบได้ บทที่ 34 พิสูจน์หนึ่งในนั้นคือการคูณด้วย `0x66666667` บทนี้สร้าง recognizer สำหรับทั้งหมด รันบน 18 build ที่เราสร้างเอง และตรวจสอบทั้ง 373 รายงานกับซอร์ส C

```figure
re-39-idioms-by-level
```

## Idiom คือรูปแบบที่มีที่มา (An Idiom Is a Shape With a Derivation)

Idiom คือลำดับของคำสั่งที่คอมไพเลอร์ปล่อยออกมาสำหรับโครงสร้างซอร์สหนึ่งรายการ สิ่งที่ทำให้จดจำได้มีสามอย่าง มันมีรูปร่างตายตัว operand มีค่าคงที่ที่ที่มาทำนายไว้ และรูปแบบแตกต่างจากที่โปรแกรมเมอร์จะเขียนด้วยมือ

recognizer ใน `code/main.py` ทำงานบนข้อความของ `llvm-objdump -d -r` ซึ่งบทที่ 33 กำหนดให้เป็นตัวอ้างอิงสำหรับขอบเขตของคำสั่ง มันแยกวิเคราะห์แต่ละฟังก์ชันเป็นคำสั่ง โดยมี address, bytes, mnemonic, operand และบรรทัด relocation ที่ตามหลังคำสั่งนั้น มันอ่านไฟล์ object เพื่อสองสิ่งเท่านั้น คือไบต์ของ `.rodata` ซึ่งเป็นที่อยู่ของตารางค่า และ entry ของ `.rela.rodata` ซึ่งเป็นที่อยู่ของเป้าหมาย jump table ก่อนการ link

การตรวจจับแต่ละครั้งคือ record ของ `Idiom` ที่มี `kind`, รูปแบบ `source` ที่ถอดรหัสแล้ว, รายการ address ของ `evidence`, dictionary ของ `detail` และ flag ของ `verified` flag นี้มาจากซอร์ส C `parse_source()` อ่าน `idioms.c` หาแต่ละฟังก์ชัน และดึงตัวหารที่อยู่หลัง `/` และ `%`, ตัวคูณที่อยู่หลัง `*`, กรณี `switch` และค่าของกรณีเหล่านั้น, operator `? :`, loop `for` และ callee เรียกใช้ idiom การหารจะถูกยืนยันเมื่อตัวหารของมันอยู่ในรายการการหารของฟังก์ชัน ตาราง lookup จะถูกยืนยันเมื่อ entry ของมันตรงกับค่าของกรณี โดยยอมให้ต่างกันด้วยค่าคงที่คูณ tail call จะถูกยืนยันเมื่อ callee ถูกเรียกในซอร์ส รายงาน demo จบด้วยรายการ `unverified` และ test suite ยืนยันว่ารายการนี้ว่างเปล่าสำหรับ build ทั้ง 18 ชุด

การถอดรหัสต้องใช้ชื่อ recognizer รัน symbolic evaluator ขนาดเล็กบน basic block ของแต่ละฟังก์ชันตามลำดับในการแสดง listing โดยใช้ชื่อพารามิเตอร์จากซอร์สในพารามิเตอร์ register ตามธรรมเนียม System V และ AAPCS64 จากบทที่ 38 ช่อง stack ถูกติดตามด้วยข้อความของ operand ดังนั้นโค้ดที่ `-O0` จึงอ่านผ่านการ spill ของมันได้ ที่จุดเริ่มต้นของแต่ละ block สถานะของ predecessor จะถูกรวมกัน และถ้าสถานะต่างกัน ชื่อที่ idiom ก่อนหน้ากำหนดไว้จะชนะค่าคงที่ นี่คือเหตุผลที่ `cmovll %edx, %eax` ใน `digest` ถูกอ่านกลับเป็น `sum % 10 < 5 ? sum % 10 : 5`: idiom ของ loop ตั้งชื่อ accumulator ว่า `sum`, idiom ของการหารตั้งชื่อ quotient ว่า `sum / 10` และ idiom ของ modulo ตั้งชื่อผลลัพธ์ว่า `sum % 10` ซอร์สเขียนว่า `rem > 5 ? 5 : rem` ทั้งสองนิพจน์ให้ค่าน้อยกว่าระหว่าง `rem` กับ 5 และให้ผลเท่ากันที่ `rem == 5`

## การหารด้วยค่าคงที่ (Division by a Constant)

Granlund และ Montgomery ใน "Division by Invariant Integers using Multiplication" (PLDI 1994) แทนที่ `n / d` ด้วยการคูณและ shift เลือก shift `s` และตัวคูณ `m = ceil(2^s / d)` แล้ว `floor(n * m / 2^s)` จะเท่ากับ `floor(n / d)` สำหรับทุก `n` ในช่วง เมื่อ error `e = m * d - 2^s` มีค่าน้อยพอ สำหรับ `n` แบบ unsigned 32 บิต ขอบเขตคือ `e <= 2^(s - 32)` สำหรับ signed `n` ที่มี `|n| < 2^31` ขอบเขตคือ `e <= 2^(s - 31)` และมีการปรับแก้เครื่องหมายบวก 1 เมื่อ `n` เป็นลบ เพราะ floor ปัดเศษผิดทิศทางสำหรับผลหารลบ

`magic_numbers(d, bits, signed)` ใน `main.py` ค้นหา `s` ขึ้นไปเริ่มจาก 32 และคืนคู่แรกที่สอดคล้องกับขอบเขต การค้นหานี้สร้างค่าคงที่ทุกตัวที่ clang ปล่อยออกมาใน fixture ขึ้นมาใหม่

### Unsigned 10 ด้วยมือ

`2^35 / 10 = 3435973836.8` ค่า ceiling คือ `3435973837 = 0xCCCCCCCD` error คือ `0xCCCCCCCD * 10 - 2^35 = 2` และขอบเขตที่ `s = 35` คือ `2^3 = 8` ที่ `s = 34` error จะเป็น 6 เทียบกับขอบเขต 4 ดังนั้น 35 คือ shift ที่เล็กที่สุด ตรวจสอบด้วย `n = 123`: `123 * 3435973837 = 422624781951` และ `422624781951 >> 35 = 12`

clang ปล่อยโค้ดนี้ออกมาพอดีสำหรับ `div10u` ที่ `-O2` บน x86-64:

```text
       0: 89 f9                        	movl	%edi, %ecx
       2: b8 cd cc cc cc               	movl	$0xcccccccd, %eax
       7: 48 0f af c1                  	imulq	%rcx, %rax
       b: 48 c1 e8 23                  	shrq	$0x23, %rax
```

`0x23` คือ 35 `movl %edi, %ecx` ขยาย argument 32 บิตเป็น register 64 บิตแบบ zero-extend ซึ่งคือรูปแบบ unsigned recognizer อ่านตัวคูณจาก `movl $imm` ที่ป้อนเข้า `imulq` แบบ two-operand อ่าน shift และเรียก `divisor_from_magic(0xCCCCCCCD, 35)` ฟังก์ชันนั้นลอง `2^35 // m = 10` และ 11 แล้วยอมรับ 10 เพราะ `magic_numbers(10)` ให้ตัวคูณและ shift เดิมกลับมา

บน AArch64 ฟังก์ชันเดียวกันคือ `mov w8, #0xcccd; movk w8, #0xcccc, lsl #16; umull x8, w0, w8; lsr x0, x8, #35` ค่าคงที่มาเป็นสองครึ่ง ครึ่งละ 16 บิต การคูณคือ `umull` และ shift เขียนเป็นฐานสิบ recognizer ประกอบสองครึ่งเข้าด้วยกันและรายงานตัวหารเดิม

### Unsigned 7 ด้วยมือ พร้อมการปรับแก้ด้วยการบวก

`2^35 / 7 = 4908534052.57` ค่า ceiling คือ `4908534053 = 0x124924925` ซึ่งต้องใช้ 33 บิต error คือ 3 เทียบกับขอบเขต 8 ดังนั้น shift คือ 35 และไม่มี shift ที่เล็กกว่าใช้ได้ การคูณ 32 บิตเก็บตัวคูณไม่ได้ คอมไพเลอร์จึงคูณด้วย 32 บิตล่าง `0x24924925` และบวก dividend กลับเข้าไปด้วยลำดับคงที่:

```text
      32: 48 69 c0 25 49 92 24         	imulq	$0x24924925, %rax, %rax
      39: 48 c1 e8 20                  	shrq	$0x20, %rax
      3d: 29 c7                        	subl	%eax, %edi
      3f: d1 ef                        	shrl	%edi
      41: 01 f8                        	addl	%edi, %eax
      43: c1 e8 02                     	shrl	$0x2, %eax
```

อ่านมันเป็น `t = (n * 0x24924925) >> 32` แล้วจึง `q = (((n - t) >> 1) + t) >> 2` shift รวมคือ `32 + 1 + 2 = 35` เมื่อ `n = 100`: `t = 14`, `(100 - 14) >> 1 = 43`, `43 + 14 = 57`, `57 >> 2 = 14` recognizer ตรวจจับส่วนท้าย `sub`, `shr`, `add`, `shr` หลัง shift 32 บิต บวก `2^32` กลับเข้ากับตัวคูณ และกู้คืนค่า 7 ได้ `evaluate_division()` รันลำดับนี้ตรงๆ และ test ตรวจสอบกับ `n // 7` บนค่าขอบ 32 บิต รูปแบบ AArch64 คือ `sub w9, w0, w8; add w8, w8, w9, lsr #1; lsr w0, w8, #2` สั้นกว่าหนึ่งคำสั่ง เพราะการบวกแบบ shift ใช้เพียงคำสั่งเดียว

### Signed 3 ด้วยมือ

`2^32 / 3 = 1431655765.33` ค่า ceiling คือ `1431655766 = 0x55555556` error คือ 2 และขอบเขต signed ที่ `s = 32` คือ `2^1 = 2` ขอบเขตนี้ยังพอดีโดยไม่มีที่เหลือ ดังนั้น shift คือ 32 และ clang ใช้ `shrq $0x20` เมื่อ `n = -7`: ผลคูณคือ `-10021590362` arithmetic shift ด้วย 32 ได้ `-3` บิตเครื่องหมายถูกตั้ง ดังนั้นการปรับแก้บวก 1 และผลลัพธ์คือ `-2` ซึ่งเท่ากับ `-7 / 3` ใน C fixture แบบ signed `div10s` และ `div3s` ทั้งคู่มีการปรับแก้เป็น `shrq $0x3f` บนสำเนาของผลคูณ ตามด้วย `addl`

### ค่าคงที่ไม่ได้บอกอะไรบ้าง

ตัวคูณเพียงอย่างเดียวไม่ได้บอกตัวหาร `0x66666667` ที่ shift 34 คือ 10 ตัวคูณเดียวกันที่ shift 33 คือ 5 ตามที่บทที่ 34 แสดงไว้ ดังนั้น recognizer จึงจับคู่ตัวคูณกับ shift รวมเสมอ และ field `clangMatchesAlgorithm` บันทึกว่าคู่นี้คือคู่ที่การค้นหาให้ผลลัพธ์ เลขยกกำลังสองไม่เคยใช้การคูณ `magic_numbers()` ปฏิเสธมัน เพราะคอมไพเลอร์ปล่อย shift ที่มี sign bias แทน และ `mod8s` ในส่วนถัดไปแสดงรูปแบบนั้น

### Idiom นี้เป็นของ instruction selector

ที่ `-O0` `div10u` คือ `movl $0xa, %ecx; xorl %edx, %edx; divl %ecx` `div10s` คือ `cltd; idivl %ecx` ใน object เดียวกัน `digest` หารผลรวมของ loop ด้วย 10 ด้วย `imulq $0x66666667` flag หนึ่งตัวอธิบายความต่างนี้ fixture `idioms-x86_64-nofastisel-O0.o` ถูก build ด้วย `-O0 -mllvm -fast-isel=false` และในนั้นทุกการหารเป็นการคูณ รวมถึง `div10u` ด้วย `movl $0xcccccccd, %ecx; imulq %rcx, %rax; shrq $0x23` การหารด้วยฮาร์ดแวร์เป็นทางเลือกของ instruction selector แบบเร็วที่ `-O0` การคูณเป็นการ lower ของ SelectionDAG ซึ่งเป็นสิ่งที่ `UnsignedDivisionByConstantInfo` และ `SignedDivisionByConstantInfo` ของ LLVM สร้างขึ้น block `digest` ที่มีการหารนั้นยังมี `switch` อยู่ด้วย และ block นั้นถูกส่งไปยัง SelectionDAG recognizer รายงานทั้งสองรูปแบบ คือ `hardware idivl` และ `magic multiply` และภาพประกอบแสดงฟังก์ชัน `-O0` แบบผสม
## การหาร modulo ตามหลัง quotient (Modulo Follows the Quotient)

`x % d` คือ `x - (x / d) * d` คอมไพลเลอร์คำนวณ quotient ด้วย idiom ข้างบน คูณกลับ แล้วลบออก บน x86-64 การคูณกลับด้วย 10 คือ `addl %ecx, %ecx; leal (%rcx,%rcx,4), %ecx` ซึ่งได้ `2 * q * 5` บน AArch64 ทำได้ด้วยคำสั่งเดียว `msub w0, w8, w9, w0` ซึ่งคำนวณ `w0 - w8 * w9` ด้วย `w9 = 10` recognizer ตาม quotient register ผ่านการ copy ติดตาม accumulated factor ผ่าน `add`, `lea`, `shl` และ `imul` แล้วยอมรับ `sub` เมื่อ factor เท่ากับ divisor

เมื่อ quotient เดียวกันป้อนเข้า expression อื่นด้วย idiom ทั้งสองจะยังคงอยู่ในรายงาน ที่ `-O1` คอมไพลเลอร์คำนวณ `sum / 10` ครั้งเดียวใน `digest` แล้วใช้ทั้งสำหรับ index ของ `switch` และสำหรับ modulo บน x86-64 มันยังรวม quotient สองครั้ง คือ `leal (%rax,%rsi), %edi` สำหรับ modulo และ `addl %esi, %eax` สำหรับ switch recognizer รายงาน division หนึ่งครั้งและ modulo หนึ่งครั้ง และทำเครื่องหมายว่า quotient ถูกใช้ร่วมกัน ถ้ารายงานทำ division หายไปตรงนี้ index ของ `switch` จะอ่านไม่ได้

Signed modulo ด้วยกำลังของสองมีรูปแบบเฉพาะของตัวเอง เพราะ quotient ไม่เคยถูกคำนวณ:

```text
      92: 8d 48 07                     	leal	0x7(%rax), %ecx
      95: 85 ff                        	testl	%edi, %edi
      97: 0f 49 cf                     	cmovnsl	%edi, %ecx
      9a: 83 e1 f8                     	andl	$-0x8, %ecx
      9d: 29 c8                        	subl	%ecx, %eax
```

สำหรับ `x` ที่เป็นลบ โค้ดจะบวกด้วย 7 ก่อน mask เพื่อให้การตัดทอนปัดเข้าหาศูนย์ตามที่ C กำหนด ค่าที่ mask แล้วคือ `x` ปัดให้เป็นทวีคูณของ 8 และการลบเหลือ `x % 8` AArch64 ทำด้วย `negs w8, w0; and w9, w0, #0x7; and w8, w8, #0x7; csneg w0, w9, w8, mi`: mask ทั้ง `x` และ `-x` แล้วเลือกและ negate ตามเครื่องหมาย Ghidra ตั้งชื่อกฎของมันว่า `RuleSignMod2nOpt` พร้อมคำอธิบายสั้นว่า "Convert INT_SREM forms: `(V + (sign >> (64-n)) & (2^n-1)) - (sign >> (64-n)) => V s% 2^n`"

ที่ `-O0` AArch64 เขียน modulo เป็น `sdiv w9, w8, w10; mul w9, w9, w10; subs w0, w8, w9` recognizer ยอมรับรูปแบบนี้ด้วยและรายงาน `hardware sdiv + mul + subs`

## ห้าวิธีในการ lower switch (Five Ways to Lower a switch)

LLVM กำหนดรูปร่างของ `switch` ใน 2 จุด `SimplifyCFG::simplifySwitchLookup` ทำงานที่ `-O1` ขึ้นไป และเปลี่ยน switch ที่ทุก case ให้ค่าคงที่ ให้เป็นตารางของค่า เมื่อมีอย่างน้อยสามเคสและ target สร้าง lookup table ได้ ชนิดของตารางคือ `SingleValueKind`, `LinearMapKind`, `BitMapKind` และ `ArrayKind` pipeline `-O0` ไม่เคยรัน pass นี้ switch ที่เหลือจะไปถึง `SwitchLowering::findJumpTables` ในขั้น instruction selection ซึ่งสร้าง jump table เมื่อ cluster มีอย่างน้อย `min-jump-table-entries` entries โดยค่าเริ่มต้นคือ 4 และหนาแน่นพอ คือ `NumCases * 100 >= Range * MinDensity` โดยมี `jump-table-density` เป็น 10 สำหรับฟังก์ชันทั่วไป และ 40 ภายใต้ `-Os` ส่วนที่เหลือจะกลายเป็น binary search บน case constants โดย `splitWorkItem` เป็นตัวเลือก pivot fixtures เก็บหนึ่งฟังก์ชันต่อหนึ่งผลลัพธ์

| ฟังก์ชัน | ซอร์ส | `-O0` x86-64 | `-O2` x86-64 | `-O2` AArch64 |
|---|---|---|---|---|
| `linear_switch` | cases 0 ถึง 6 return 10 ถึง 70 | jump table, 7 entries | linear map `10*k + 10`, default -1 | `madd` และ `csinv` |
| `table_switch` | cases 0 ถึง 6 return 10 ถึง 60 แล้ว 71 | jump table, 7 entries | lookup table ที่ `.rodata+0x28` | lookup table ที่ `.rodata+0x0` |
| `call_switch` | cases 0 ถึง 4 เรียก pointer หนึ่งใน 5 ตัว | jump table, 5 entries | jump table, 5 entries | comparison tree, pivot 1 |
| `sparse_switch` | cases 1, 100, 10000, 1000000, 100000000 | compare chain | comparison tree, pivot 9999 | comparison tree, pivot 9999 |
| `two_cases` | cases 3 และ 4 return 7 และ 9 | compare chain | select chain `k != 3 ? (k == 4)*9 : 7` | `csel` สองตัว |

### lookup table ที่อ่านจาก object

`table_switch` ที่ `-O2`:

```text
      d0: b8 ff ff ff ff               	movl	$0xffffffff, %eax
      d5: 83 ff 06                     	cmpl	$0x6, %edi
      d8: 77 0c                        	ja	0xe6 <table_switch+0x16>
      da: 89 f8                        	movl	%edi, %eax
      dc: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		00000000000000df:  R_X86_64_PC32	.rodata+0x24
      e3: 8b 04 81                     	movl	(%rcx,%rax,4), %eax
      e6: c3                           	retq
```

การตรวจ bounds `cmpl $6; ja` หมายถึง 7 entries ที่ใช้ได้ relocation addend `0x24` บวกกับ 4 bytes ของ field แบบ RIP-relative ทำให้ตารางอยู่ที่ `.rodata+0x28` ซึ่งเป็นกฎที่บทเรียนที่ 33 ได้มา bytes ตรงนั้นคือ `0a 00 00 00 14 00 00 00 ...` ดังนั้น entries คือ `[10, 20, 30, 40, 50, 60, 71]` และเท่ากับค่า case ในซอร์ส assembler ตั้งชื่อตารางนี้ว่า `.Lswitch.table.table_switch` ในไฟล์ `.s` พร้อมคอมเมนต์ `@switch.table.table_switch` ใน object เหลือเพียง relocation และ bytes ไม่มีการ jump ดังนั้น control-flow graph จึงมีสามบล็อก

รูปแบบ AArch64 นำที่อยู่ของตารางมารวมกับ `adrp x8` และ `add x8, x8, #0x0` แต่ละตัวมี relocation ของตัวเองไปยัง `.rodata` และโหลดด้วย `ldr w0, [x8, w0, uxtw #2]` recognizer อ่าน addend จาก relocation `add`

### linear map ที่ไม่มีตารางเลย

`linear_switch` return `10 * (k + 1)` สำหรับ `k` ใน 0 ถึง 6 `simplifySwitchLookup` ตรวจพบความสัมพันธ์แบบ affine และสร้าง arithmetic:

```text
      b0: 83 ff 07                     	cmpl	$0x7, %edi
      b3: 8d 04 bf                     	leal	(%rdi,%rdi,4), %eax
      b6: 8d 4c 00 0a                  	leal	0xa(%rax,%rax), %ecx
      ba: b8 ff ff ff ff               	movl	$0xffffffff, %eax
      bf: 0f 42 c1                     	cmovbl	%ecx, %eax
```

evaluator อ่าน `leal (%rdi,%rdi,4)` เป็น `5*k`, `leal 0xa(%rax,%rax)` เป็น `10*k + 10` และ `cmovb` หลัง `cmpl $7` เป็น `k < 7 ? 10*k + 10 : -1` จากนั้น recognizer ตรวจสูตรกับทุก source case และทำเครื่องหมาย idiom ว่า verified AArch64 ได้ expression เดียวกันด้วย `madd w8, w0, w8, w9` และ `csinv w0, w8, wzr, lo` โดย `csinv` ร่วมกับ `wzr` ให้ผลเป็น `-1` บนเส้นทาง default

### jump table ที่อ่านจาก relocations

`call_switch` ที่ `-O2` คือรูปร่างที่บทเรียนที่ 33 กู้คืนได้จาก `grade` ที่ `-O0`: `cmpl $4; ja`, `leaq` ถึง `.rodata-0x4`, `movslq` ของ entry ขนาด 4 bytes, `addq` และ `jmpq *%rax` ห้า entries คือ relocations ใน `.rela.rodata` และ `target = addend - 4k` ให้ `0x10c, 0x107, 0x10e, 0x110, 0x109` คือห้าบล็อกที่แตกต่างกัน แต่ละบล็อก tail-jump ผ่าน function pointer fixture `dispatch` ขยายสิ่งนี้เป็น 16 cases: มี 16 relocation entries บน x86-64 และบน AArch64 เป็นตารางแบบบีบอัดที่มี 16 bytes ตัวเดียว อ่านด้วย `ldrb w11, [x9, x8]` คูณด้วย 4 ด้วย `add x10, x10, x11, lsl #2` และอ้างอิงจาก `adr` ของบล็อก case แรก recognizer ถอดรหัส `[0x24, 0x74, 0x54, ...]` จากตาราง byte และรายงาน `compressed: true`

### switch เดียวกันในสี่ระดับ

`digest` มี switch บน `sum / 10` โดยมี cases 6 ถึง 10 และค่า 1, 2, 4, 8, 8 แล้วคูณผลลัพธ์ด้วย 16 บน x86-64 มันคือ jump table ที่ `-O0`, lookup table ที่ `-O1` โดยมี entries `[16, 32, 64, 128, 128]` และเป็น jump table อีกครั้งที่ `-O2` และ `-O3` ซึ่งสี่บล็อก case เก็บ `0x10`, `0x20`, `0x40`, `0x80` ตั้งแต่ `-O1` ขึ้นไป การคูณด้วย 16 ได้ย้ายเข้าไปอยู่ในแต่ละ case ที่ `-O0` cases เก็บ 1, 2, 4 และ 8 และการคูณยังคงอยู่หลัง switch สำหรับ lookup table ของ `-O1` recognizer เทียบ entries กับค่าในซอร์ส พบ ratio คงที่ และรายงาน `foldedFactor: 16` บน AArch64 รูปแบบ `-O2` คือ comparison tree ที่มี pivot อยู่ที่ 8 มีการทดสอบความเท่ากับสำหรับ 6, 7 และ 8 และการทดสอบช่วง `sub w9, w9, #9; cmp w9, #2; b.hs` ที่ครอบคลุม cases 9 และ 10 ด้วยสองคำสั่ง recognizer รายงาน `rangeTests: [[9, 10]]`

สอง flag เปลี่ยนขอบเขตเหล่านี้ `-fno-jump-tables` ทำให้ `table_switch`, `call_switch` และ switch `digest` กลายเป็น comparison tree บน x86-64 โดยมี pivot 2 และ 4 สำหรับฟังก์ชันเจ็ดเคส บน AArch64 `-mllvm -min-jump-table-entries=4` ทำให้ `call_switch` ยังเป็น comparison tree ดังนั้นบน target นั้น จำนวน entries จึงไม่ใช่ตัวตัดสินสำหรับ switch ห้าเคสของ indirect calls fixture `idioms-arm64-jt4-O2.o` บันทึกการรันนี้

GCC ตัดสินใจทั้งสองเรื่องใน `tree-switch-conversion.cc` ด้วยคลาส `jump_table_cluster`, `bit_test_cluster`, `switch_decision_tree` และ `switch_conversion` `-ftree-switch-conversion` เปิดที่ `-O2`, `-fjump-tables` และ `-fbit-tests` ที่ `-O1` และ threshold ของ jump table มาจาก `case-values-threshold` ซึ่งค่าเริ่มต้นคือค่าของเครื่องนั้น เครื่องนี้ไม่ได้ติดตั้ง GCC ดังนั้นชื่อเหล่านั้นมาจากซอร์สโค้ดและคู่มือของ GCC และ Compiler Explorer คือที่ที่ใช้ตรวจสอบ
## Loop: ถูก Vectorize, Unroll หรือถูกแทนที่ (Loops: Vectorized, Unrolled, or Replaced)

loop vectorizer ของ LLVM เปิดอยู่ที่ `-O2`, `-O3` และ `-Os` และปิดอยู่ที่ `-O0` และ `-O1` ซึ่งเป็นกฎที่มีมาตั้งแต่ LLVM 3.4 ในเดือนมกราคม 2014 `sum_n` ที่ `-O2` แสดงส่วนประกอบของรูปแบบนี้ครบทุกส่วน:

```text
     1f6: 83 fe 07                     	cmpl	$0x7, %esi
     1f9: 77 09                        	ja	0x204 <sum_n+0x14>
     206: 81 e2 f8 ff ff 7f            	andl	$0x7ffffff8, %edx
     230: f3 0f 6f 14 37               	movdqu	(%rdi,%rsi), %xmm2
     235: 66 0f fe c2                  	paddd	%xmm2, %xmm0
     239: f3 0f 6f 54 37 10            	movdqu	0x10(%rdi,%rsi), %xmm2
     23f: 66 0f fe ca                  	paddd	%xmm2, %xmm1
     243: 48 83 c6 20                  	addq	$0x20, %rsi
     24a: 75 e4                        	jne	0x230 <sum_n+0x40>
     24c: 66 0f fe c8                  	paddd	%xmm0, %xmm1
     250: 66 0f 70 c1 ee               	pshufd	$0xee, %xmm1, %xmm0
     262: 66 0f 7e c8                  	movd	%xmm1, %eax
     270: 03 04 97                     	addl	(%rdi,%rdx,4), %eax
     279: 75 f5                        	jne	0x270 <sum_n+0x80>
```

guard `cmpl $7; ja` ส่ง trip count ที่น้อยกว่า 8 ไปยัง scalar loop ส่วน mask `andl $0x7ffffff8` ปัด trip count ลงให้เป็นจำนวนที่หารด้วย 8 ลงตัว ตัว body โหลด 32 byte ต่อหนึ่ง iteration เข้าสู่ accumulator `xmm` สองตัว ตัวละสี่ lane ขนาด 32 บิต ดังนั้น vectorization factor จึงเป็น 4 และ interleave factor เป็น 2 หลังจบ loop `paddd`, `pshufd` สองตัว, `paddd` อีกสองตัว และ `movd` จะรวมแปด lane ให้เหลือเป็นจำนวนเต็มค่าเดียว loop ที่ `0x270` คือ scalar remainder สำหรับ element 0 ถึง 7 ตัวสุดท้าย ตัว recognizer หา loop จาก back edge ของมัน เห็น SIMD register อ่านจำนวน lane จาก `paddd` นับ accumulator ที่ต่างกัน หาร step `0x20` ด้วย 4 แล้วรายงาน `4 lanes x 2 accumulators = 8 elements per iteration` โดยมี mask, guard, reduction และ remainder loop เป็น field AArch64 ทำแบบเดียวกันด้วย `ldp q2, q3`, `add v.4s` สองตัว, `addv s0, v0.4s` และ `fmov w8, s0`

trip count ที่คงที่ทำให้ loop หายไป `sum4` คือ `movdqu` หนึ่งตัว, reduction และ `movd` โดยไม่มี back edge `poly8` ไม่สามารถ vectorize ได้ เพราะแต่ละ iteration ขึ้นอยู่กับ accumulator ของ iteration ก่อนหน้า คอมไพเลอร์จึง unroll แปดครั้ง: โหลดแปดครั้งที่ offset 0 ถึง `0x1c` จาก `%rdi` แต่ละครั้งตามด้วยการ shift 5 และการ subtract ที่คำนวณ `acc * 31` ตัว recognizer นับการโหลดที่ offset ต่อเนื่องกันจาก base เดียว แล้วรายงาน `loop unrolled by 8, no back edge` บน AArch64 การโหลดชุดเดียวกันนี้ปรากฏเป็นคู่ `ldp` สี่คู่

ปิด vectorizer ด้วย `-fno-vectorize -fno-slp-vectorize` แล้ว `sum_n` จะกลายเป็น scalar loop ที่ unroll 8 ครั้ง โดยมี `addl k(%rdi,%rdx,4), %eax` และ `addq $8` อย่างละแปดตัว พร้อม remainder loop ส่วน `sum4` กลายเป็น add สี่ครั้ง ตัว recognizer รายงาน `unrolled loop` โดยใช้ `copies: 8` และ `indexStep: 8` กับตัวแรก และ `copies: 4` กับตัวที่สอง

Lesson 33 พบ back edge สองตัวใน `total` ที่ `-O2` และเรียกว่าเป็นสอง loop บทเรียนนี้ตั้งชื่อให้ชัดเจน: คือ vector body หนึ่งตัวและ scalar remainder หนึ่งตัวของ source loop เดียวกัน back edge จะเป็น loop ก็ต่อเมื่อเป้าหมายของมันสามารถไปถึง back edge นั้นได้อีกครั้ง `is_loop()` ตรวจสอบเรื่องนี้ เพราะ `digest` บน AArch64 มี backward branch ไปยัง default block ที่ใช้ร่วมกัน ซึ่งไม่ใช่ loop และ recognizer เวอร์ชันแรกนับสิ่งเหล่านี้เป็น vector loop

### Loop ที่กลายเป็นการเรียก library

`LoopIdiomRecognize` เปลี่ยน loop ที่เขียนศูนย์ลงในทุก byte ให้เป็นการเรียก `memset` จาก `-O1` ขึ้นไป `fill` ที่ `-O2` คือ `testl %esi, %esi; jle; movl %esi, %edx; xorl %esi, %esi; jmp memset@PLT` การเรียกนี้เป็น tail jump พร้อม relocation `R_X86_64_PLT32 memset-0x4` และ `retq` ของฟังก์ชันอยู่เฉพาะบนเส้นทางที่ว่างเปล่าเท่านั้น ตัว recognizer รายงาน `store loop recognized as memset(...)` และตรวจสอบกับ source loop เพราะ source ไม่เคยเอ่ยถึง `memset` เลย

`copy16` เรียก `memcpy` ด้วยค่าคงที่ 16 และ x86 backend ขยายการเรียกนี้เป็น inline ในรูป `movups (%rsi), %xmm0; movups %xmm0, (%rdi)` ภายใต้ขีดจำกัด 8 store ต่อ `memcpy` ที่ `-O0` การเรียกเดียวกันนี้กลายเป็นคู่ `movq` ขนาด 8 byte สองคู่ เมื่อใช้ `-fno-builtin` การเรียกจะยังคงเป็นการเรียก คือ `jmp memcpy@PLT` กับ `movl $0x10, %edx` และ `fill` ยังคง loop ไว้ ซึ่ง vectorizer จะเปลี่ยนเป็น loop ที่ store ขนาด 16 byte `movups` สองครั้งต่อ iteration ตัว recognizer รายงาน `vectorized store loop: 2 x 16-byte stores = 32 bytes per iteration` สำหรับ build นั้น

## การเรียกที่หายไปหรือกลายเป็น Jump (Calls That Disappear or Become Jumps)

`tail_caller` คืนค่า `tail_target(x + 1)` ที่ `-O0` มันคือ `addl $0x1, %edi; callq tail_target@PLT; addq $0x10, %rsp; popq %rbp; retq` ที่ `-O2` มันคือ `incl %edi; jmp tail_target@PLT` และไม่มีอย่างอื่น frame ของผู้เรียกหายไป และ callee จะ return ไปยังผู้เรียกของผู้เรียก บน AArch64 jump คือ `b tail_target` พร้อม `R_AARCH64_JUMP26` ตัว recognizer ถือว่า `jmp` หรือ `b` ที่มี call relocation เป็น tail call การทำ recursive descent ของ Lesson 33 ต้องถือว่ามันเป็นการออกจากฟังก์ชัน เพราะเป้าหมายอยู่นอกฟังก์ชัน

`twice_sum` เรียก `leaf_add` ที่ `-O0` การเรียกยังอยู่ คือ `callq leaf_add@PLT` ตั้งแต่ `-O1` เป็นต้นไป body ของ `leaf_add` คือ `leal (%rdi,%rsi), %eax` ปรากฏอยู่ภายใน `twice_sum` และไม่มีการเรียกเหลืออยู่ ที่ `-O0` clang ทำเครื่องหมายทุกฟังก์ชันเป็น `optnone` และ `noinline` และรันเฉพาะ always-inliner เท่านั้น ตัว recognizer รู้จาก source ว่า `twice_sum` เรียก `leaf_add` จึงค้นหาแล้วไม่พบการเรียกหรือ tail jump ไปยังมัน จากนั้นมองหารูปร่างของ body ของ callee ใน caller คือ mnemonic และ source operand โดยตัด destination ออก ดังนั้น `add w8, w1, w0` ใน caller บน AArch64 จึงตรงกับ `add w0, w1, w0` ใน callee การตรงกันหนึ่งจุดก็เป็นหลักฐานแล้ว

`dispatch` รวมทั้งสองอย่างเข้าด้วยกัน: jump table 16 รายการที่ทุก case เป็น `movl %esi, %edi; jmp fN@PLT` ตัว recognizer รายงาน switch หนึ่งตัวและ tail call 16 ตัว ซึ่งตรวจสอบกับการเรียก 16 ครั้งใน source ทั้งหมด

## Branch ที่กลายเป็นการย้ายข้อมูล (Branches That Became Data Moves)

`clamp_max` คือ `movl %esi, %eax; cmpl %esi, %edi; cmovgl %edi, %eax` ตัว evaluator ตั้งชื่อ `%edi` เป็น `a` และ `%esi` เป็น `b` บันทึกการเปรียบเทียบ และอ่าน `cmovg` เป็น `a > b ? a : b` ซึ่งเป็นข้อความใน source `abs_int` คือ `movl %edi, %eax; negl %eax; cmovsl %edi, %eax` และอ่านเป็น `-x < 0 ? x : -x` ส่วน AArch64 เขียนเป็น `cmp w0, #0; cneg w0, w0, mi` และอ่านเป็น `x < 0 ? -x : x` `is_pos` คือ `xorl %eax, %eax; testl %edi, %edi; setg %al` ซึ่งอ่านเป็น `(x > 0)` สิ่งเหล่านี้คือ `-fif-conversion` ตามคำเรียกของ GCC และเป็นการเลือก `cmov` ตามคำเรียกของ LLVM pass `X86CmovConversion` ของ LLVM สามารถเปลี่ยน `cmov` กลับเป็น branch ได้ เมื่อประเมินว่าคุ้มค่า ซึ่งเป็นเหตุผลที่ source เดียวกันอาจแสดงเป็นรูปแบบใดรูปแบบหนึ่งใน loop

ที่ `-O0` ไม่มีสิ่งเหล่านี้เลย `clamp_max` คือการเปรียบเทียบ, `jle`, store สองครั้งไปยัง slot เดียวกัน และการโหลดหนึ่งครั้ง ตัว recognizer ไม่รายงานอะไรให้มันที่ `-O0` และ `branchless select` จาก `-O1` ซึ่งเป็นหนึ่งในข้อเท็จจริงที่รูปภาพนี้ทำให้มองเห็นได้

`mul9` คือ `leal (%rdi,%rdi,8), %eax` หนึ่งตัว และ recognizer รายงาน `strength reduction` พร้อม `x * 9` เพราะ source คูณด้วย 9 มันทำเช่นนี้เฉพาะเมื่อ source มีตัวคูณนั้น `lea` ที่ใช้ scale index ของ table ไม่ใช่การคูณ

## ฟีเจอร์ Hardening สองอย่างที่หน้าตาเหมือน Idiom (Two Hardening Features That Look Like Idioms)

stack protector เป็นฟีเจอร์ของคอมไพเลอร์ และทิ้งรูปร่างที่ agent จะอ่านเป็นตรรกะของโปรแกรมได้ `canary.c` ที่คอมไพล์ด้วย `-fstack-protector-strong` สำหรับ x86-64 Linux ให้ผลลัพธ์ดังนี้:

```text
       7: 64 48 8b 04 25 28 00 00 00   	movq	%fs:0x28, %rax
      10: 48 89 44 24 40               	movq	%rax, 0x40(%rsp)
      26: 64 48 8b 0c 25 28 00 00 00   	movq	%fs:0x28, %rcx
      2f: 48 3b 4c 24 40               	cmpq	0x40(%rsp), %rcx
      34: 75 05                        	jne	0x3b <with_canary+0x3b>
      3b: e8 00 00 00 00               	callq	0x40 <plain_leaf>
		000000000000003c:  R_X86_64_PLT32	__stack_chk_fail-0x4
```

`%fs:0x28` คือ `stack_guard` ใน `tcbhead_t` ของ glibc ที่ byte offset 40 และ `getIRStackGuard` ของ LLVM ระบุ slot นั้นสำหรับ glibc, bionic และ Fuchsia prologue คัดลอก guard ไว้เหนือ buffer, epilogue เปรียบเทียบ และเส้นทางที่ล้มเหลวเรียก `__stack_chk_fail` บน AArch64 Linux guard มาจาก global `__stack_chk_guard` ผ่าน GOT ด้วย `adrp` และ `ldr` และเส้นทางที่ล้มเหลวคือ `bl __stack_chk_fail` ตัว recognizer รายงานแหล่งที่มาของ guard, slot, การเปรียบเทียบ และการเรียกเมื่อล้มเหลว `plain_leaf` ซึ่งไม่มี array จึงไม่มี canary ภายใต้ `strong` ซึ่งป้องกันฟังก์ชันที่มี array, `alloca` หรือตัวแปร local ที่ถูกเอา address ไปใช้ บันทึกงานวิจัยยังบันทึกรูปแบบของ MSVC ภายใต้ `/GS` ซึ่งเป็น cookie ที่ผสมกับ `%rsp` และตรวจสอบด้วย `__security_check_cookie` เครื่องนี้ไม่มี MSVC linker จึงอธิบายรูปแบบนั้นจากผลลัพธ์ assembly ของคอมไพเลอร์เท่านั้น

`-fcf-protection=full` วาง `endbr64` คือ byte `f3 0f 1e fa` เป็นคำสั่งแรกของทุกฟังก์ชัน มันเป็น landing pad สำหรับ indirect branch บนโปรเซสเซอร์ที่มี control-flow enforcement และบนโปรเซสเซอร์อื่นจะทำงานเป็น `nop` pattern การเริ่มต้นฟังก์ชัน x86-64 ของ Ghidra มีรูปแบบของ `push rbp; mov rbp, rsp` ที่มี prefix `endbr64` ด้วยเหตุผลนี้ ตัว recognizer รายงานมันเป็น `cet landing pad` เพื่อไม่ให้ฟังก์ชันที่เริ่มด้วยสี่ byte ที่ไม่คุ้นเคยถูกเข้าใจผิดว่าเป็นข้อมูล
## สิ่งที่ decompiler ยุบรวมเข้าด้วยกัน (What the Decompilers Fold)

decompiler ทุกตัวในบทที่ 37 รันการหาค่าเหล่านี้บางส่วนเป็นกฎการเขียนใหม่ (rewrite rules) decompiler ของ Ghidra ตั้งชื่อกฎเหล่านี้ไว้ใน `ruleaction.cc` `RuleDivOpt` คือ "Convert INT_MULT and shift forms into INT_DIV or INT_SDIV" โดยมีรูปแบบ `sub( (zext(V)*c), d) >> e => V / (2^n/(c-1)) where n = d*8 + e` และรูปแบบ signed ที่มี `sext` และ `s>>` `RuleModOpt` คือ "Simplify expressions that optimize INT_REM and INT_SREM" `RuleDivTermAdd` จัดการขั้นแก้ไขการบวก (add fix-up) `RuleSignDiv2` เปลี่ยน `(V + -1*(V s>> 31)) s>> 1` ให้เป็น `V s/ 2` และ `RulePositiveDiv` เปลี่ยนการหารแบบ signed ของค่าที่บิตเครื่องหมายชัดเจนให้เป็นแบบ unsigned บทที่ 37 จับภาพ Ghidra 12.1.4 บน `grade` ของบทที่ 33 ที่ `-O1` และผลลัพธ์แสดงเป็น `uVar2 = param_1 / 10 - 6;` การหารนั้นถูกยุบรวมแล้ว

input ของกฎเหล่านั้นมองเห็นได้โดยไม่ต้องใช้ Java venv ของ pypcode 4.0.1 แปลงด้วยข้อกำหนด SLEIGH ชุดเดียวกับที่ Ghidra ใช้ และ `code/fixtures/idioms-x86_64-O2.lifts.json` เก็บ P-code ดิบของ `div10s` มี 112 รายการสำหรับ 7 คำสั่ง ในจำนวนนี้ 7 รายการเป็นเครื่องหมาย `IMARK` ที่เปิดแต่ละคำสั่ง ได้แก่ `RAX = RAX * unique[95a00:8]` หลัง `unique[95a00:8] = sext(0x66666667)`, `RCX = RCX >> unique[d1a00:4]` และ `RAX = RAX s>> unique[c5c00:4]` `shrq` มี 41 operation และ `sarq` มี 40 ส่วนใหญ่คำนวณ flag `RuleDivOpt` จับคู่การคูณและการ shift สองครั้งในสตรีมนี้ และ dead-code elimination ลบ flag ที่ไม่มีใครอ่าน

angr 10.0.3 รันบนอ็อบเจกต์ `-O2` ของเรา และ `idioms-x86_64-O2.angr.json` เก็บผลลัพธ์ decompiler ของมันสำหรับ 20 ฟังก์ชัน มันยุบรูปแบบ unsigned: `div10u` เป็น `return a0 / 10;` แต่ไม่ยุบรูปแบบ signed: `div10s` เป็น `v1 = a0 * 1717986919; return ((long long)(v1) >> 0x22) + (v1 >> 63);` และ `mod10s` เป็น `a0 - (...) * 2 * 5` สำหรับ `div7u` มันพิมพ์ `(a0 / 7 + ((a0 * 6 / 7 & 0xffffffff) >> 1 & 0xffffffff) & 0xffffffff) >> 2` ซึ่งเทอม fix-up ยังคงอยู่ในรูปการคำนวณ มันยุบ `mul9` เป็น `a0 * 9`, `linear_switch` เป็น `(a0 < 7 ? a0 * 10 + 10 : 0xffffffff)`, `clamp_max` เป็น `((int)a1 < (int)a0 ? a0 : a1)`, `is_pos` เป็น `a0 > 0` และ `fill` เป็น `return memset(a0, 0, a1);` มันพิมพ์ `table_switch` เป็นการโหลด `*(int *)(4 * a0 + 4195400)` โดยไม่มีค่า, `sum_n` ด้วย intrinsic `_mm_add_epi32` และ `_mm_shuffle_epi32`, และ `tail_caller` เป็น `tail_target(); return;` โดยอาร์กิวเมนต์หายไป ใน `digest` jump table กลายเป็น `goto *((void *)(...))` โดยเขียนการคำนวณของตารางออกมาอย่างชัดเจน

radare2 6.2.4 และ rizin 0.9.1 ที่ build จาก source ลงใน research cache ถูกรันบนอ็อบเจกต์เดียวกัน คำสั่ง `pdc` ของ radare2 พิมพ์ `div10s` เป็น `rax = rax * 0x66666667; rcx >>>= 0x3f; rax >>= 0x22; eax += ecx` ซึ่งเป็น pseudo-C ระดับ register โดยไม่มีการยุบรวม และ `table_switch` เป็น `eax = dword [rcx + rax*4]` พร้อมคอมเมนต์ `RELOC 32 .rodata` ที่ `lea` rizin ไม่มี decompiler ในตัว; คำสั่ง `aoi` ของมันพิมพ์ RzIL ของ `imul` เป็นผลคูณ 128 บิต lldb-1703.0.236.21 โหลดอ็อบเจกต์ ELF และคำสั่ง `disassemble -n div10s` พิมพ์ 7 คำสั่งเดิมเป็น `llvm-objdump` เพราะทั้งสองใช้ disassembler ของ LLVM Capstone 5.0.7 decode ไบต์เดียวกันและรายงานกลุ่มอย่าง `ret` และ `mode64` มันเป็น decoder และ idiom จะไม่ปรากฏในผลลัพธ์ของ decoder เลย IDA Pro และ Binary Ninja ไม่ได้รันในที่นี้ เอกสารของทั้งสองอธิบายขั้นตอนที่การเขียนใหม่เหล่านี้เกิดขึ้น ได้แก่ microcode optimization และ pass MLIL ไป HLIL และบทนี้ไม่ได้อ้างว่า idiom ใดบ้างที่มันยุบรวม

Compiler Explorer เป็นเครื่องมือสำหรับทิศทางไปข้างหน้า วาง `idioms.c` เลือก compiler entry เช่น "x86-64 clang 18.1.0" หรือ "ARM64 GCC 14.2.0" แล้วตั้งค่า flag บริการนี้มี compiler entry ภาษา C ประมาณ 1,050 รายการ และมี API: `GET /api/compilers/c` คืนค่า identifier และ `POST /api/compiler/<id>/compile` คืนค่าแอสเซมบลีในรูป JSON บทความ ACM Queue ปี 2019 ของ Matt Godbolt อธิบาย idiom การหาร, การนับ population, เงื่อนไขแบบ chained และการหาผลรวม ด้วยเครื่องมือนี้ ใช้มันสำหรับผลลัพธ์ของ GCC ซึ่งเครื่องนี้สร้างไม่ได้ และเปรียบเทียบ threshold ของ jump table และค่าเริ่มต้นของ vectorization ของ `-O2` ใน GCC 12 กับผลลัพธ์ clang ใน fixtures

## สร้างมันขึ้นมา (Build It)

รัน demo:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือรายงาน JSON หนึ่งไฟล์ สำหรับแต่ละการ build ทั้ง 18 รายการ จะแสดงทุกฟังก์ชันและ idiom ของมัน พร้อม kind, รูปแบบต้นฉบับ, evidence address, ผลการตรวจสอบ และฟิลด์รายละเอียด ท้ายรายงานมี kind matrix ของแต่ละ build การเปรียบเทียบ `-O2` กับ `-O3` สำหรับทั้งสองสถาปัตยกรรม และรายการ `unverified`

รูปแบบที่คาดหวัง:

```json
{
  "builds": {
    "idioms-x86_64-O2": {
      "arch": "x86_64", "level": "O2", "flags": "x86_64",
      "functions": {
        "div7u": [{"kind": "division", "source": "x / 7", "evidence": ["0x30", "0x32", "0x39", "0x3d", "0x3f", "0x41", "0x43"], "verified": true, "form": "magic multiply with add fix-up", "magic": "0x24924925", "effectiveMagic": "0x124924925", "shift": 35, "...": "..."}],
        "table_switch": [{"kind": "switch", "source": "switch (k) as lookup table", "table": ".rodata+0x28", "entries": 7, "values": [10, 20, 30, 40, 50, 60, 71], "...": "..."}],
        "sum_n": [{"kind": "vector loop", "lanes": 4, "accumulators": 2, "elementsPerIteration": 8, "...": "..."}]
      }
    }
  },
  "kindMatrix": {"idioms-x86_64-O2": {"division": 5, "modulo": 3, "switch": 6, "vector loop": 3, "...": "..."}},
  "sameCodeAtO2AndO3": {"x86_64": {"identical": true}, "arm64": {"identical": false, "differences": ["..."]}},
  "unverified": []
}
```

อ่าน `code/main.py` ตามลำดับนี้:

1. `parse_listing()` แปลงข้อความ `llvm-objdump -d -r` เป็นฟังก์ชัน คำสั่ง และ relocation ที่แนบมา สำหรับทั้งสองสถาปัตยกรรม
2. `ElfFile` อ่าน section, symbol และรายการ `.rela.*` และ `words()` อ่านรายการ table
3. `magic_numbers()`, `divisor_from_magic()` และ `evaluate_division()` คือการหาค่าแบบ Granlund-Montgomery ไปข้างหน้า ย้อนกลับ และในรูปลำดับคำสั่ง
4. `parse_source()` ดึง construct ที่การตรวจสอบต้องใช้จากไฟล์ C
5. `Evaluator` คือ symbolic pass ทีละ block ที่ตั้งชื่อ register และ stack slot
6. `find_divisions()` และ `find_modulos()` จับคู่รูปแบบการคูณ การ shift, fix-up, การคูณกลับ และกำลังสองของ 2
7. `find_switches()` จัดประเภท jump table, lookup table, linear map, select chain, comparison tree และ compare chain
8. `find_vector_loops()`, `find_unrolled_loops()`, `find_tail_calls()`, `find_inlined_calls()`, `find_selects()`, `find_memory_builtins()`, `find_stack_protector()`, `find_cet()` และ `find_strength_reduction()` ครอบคลุมส่วนที่เหลือ
9. `analyze_function()` รันทั้งหมดตามลำดับ โดยส่งชื่อผลลัพธ์ของแต่ละ idiom เข้าสู่ evaluator pass ถัดไป

มีคำสั่งเพิ่มอีกสามคำสั่ง `python3 code/main.py scan FILE.objdump.txt [FUNCTION]` รัน recognizer บน listing หนึ่งรายการ โดยหาอ็อบเจกต์และไฟล์ C ที่ตรงกันซึ่งอยู่ข้างๆ `python3 code/main.py magic DIVISOR [signed]` พิมพ์ตัวคูณ, shift, error และว่าเอกลักษณ์ยังเป็นจริงที่ค่าขอบหรือไม่ `python3 code/main.py figure-data` พิมพ์ข้อมูลที่รูปภาพฝังไว้

## นำไปใช้ (Use It)

ใช้ recognizer ตามลำดับนี้กับอ็อบเจกต์ใหม่ที่คุณ build

1. จับ `llvm-objdump -d -r` จากอ็อบเจกต์ และเก็บคำสั่ง compiler ที่ใช้จริงไว้ข้างกัน recognizer อ่านสถาปัตยกรรมจาก header ของ listing
2. รัน `scan` บน listing แล้วอ่านรายการ `unverified` ก่อน แต่ละรายการคือ construct ที่ source parser มองไม่เห็น หรือรูปร่างที่ recognizer อ่านผิด และทั้งสองกรณีควรตรวจดู evidence address
3. สำหรับการหารทุกครั้ง ให้อ่านฟิลด์ `algorithm` เมื่อ `clangMatchesAlgorithm` เป็น true แสดงว่า compiler เลือก shift ที่เล็กที่สุดที่ถูกต้อง เมื่อเป็น false compiler มีเหตุผลที่คุณยังไม่รู้; จดค่าคงที่ไว้
4. สำหรับทุก switch ให้เปรียบเทียบ `lowering` ข้ามระดับการ build ที่คุณทำ table ที่กลายเป็น tree หรือ tree ที่กลายเป็น table บ่งบอก threshold ที่คุณระบุชื่อได้จาก source ของ LLVM
5. สำหรับทุก loop ให้อ่าน `elementsPerIteration` และ `scalarRemainderLoop` แล้วยืนยันว่า back edge สองเส้นที่บทที่ 33 รายงานเป็น source loop เดียวกัน
6. รัน decompiler หนึ่งตัวบนอ็อบเจกต์เดียวกัน อ้างข้อความของมันข้าง idiom แต่ละตัว และบันทึกว่าตัวใดถูกยุบรวม บันทึกนี้คือ baseline สำหรับบทที่ 45

## ห้องปฏิบัติการแบบโต้ตอบ (Interactive Lab)

### Lab A: หาค่า magic number แล้วค้นหามัน

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization/code
python3 -q
```

รัน:

```python
from main import *
magic_numbers(10), magic_numbers(10, signed=True)
magic_numbers(7), magic_numbers(7, signed=True)
divisor_from_magic(0x66666667, 34, signed=True), divisor_from_magic(0x66666667, 33, signed=True)
```

คำนวณ `ceil(2^35 / 10)` บนกระดาษก่อนการเรียกครั้งแรก จากนั้นเพิ่มฟังก์ชัน `unsigned div13(unsigned x) { return x / 13; }` ลงในสำเนาของ `idioms.c` build ที่ `-O2` ด้วยคำสั่งใน `build_fixtures.sh` แล้วตรวจค่าคงที่ใน listing เทียบกับ `magic_numbers(13)`

### Lab B: ตารางกับต้นไม้

```python
listing = load_listing("idioms-x86_64-O2.objdump.txt")
elf = load_elf("idioms-x86_64-O2.o")
sources = load_source("idioms.c")
[i.to_dict() for i in analyze_function(listing, "table_switch", elf, sources)]
[i.to_dict() for i in analyze_function(listing, "sparse_switch", elf, sources)]
elf.words(".rodata", 0x28, 7)
```

เปลี่ยน `71` กลับเป็น `70` ในสำเนาของ `table_switch` build ใหม่ที่ `-O2` แล้วดู lookup table กลายเป็น linear map จากนั้นเปลี่ยนค่า case หนึ่งค่าเป็น 1000 แล้วดูว่ามันยังคงเป็น table `ArrayKind` อยู่

### Lab C: loop ที่สามการตั้งค่า

```python
for name in ("idioms-x86_64-O1", "idioms-x86_64-O2", "idioms-x86_64-novec-O2"):
    print(name, [i.source for i in analyze_function(load_listing(name + ".objdump.txt"), "sum_n", load_elf(name + ".o"), sources)])
```

วาด control-flow graph ของ `sum_n` ที่ `-O2` ด้วยมือ ทำเครื่องหมาย guard, mask, vector body, reduction และ remainder loop แล้วเปรียบเทียบกับฟิลด์ `detail`

### Lab D: ผลหารที่ใช้ร่วมกัน

```python
for name in ("idioms-x86_64-O1", "idioms-arm64-O1"):
    print([(i.kind, i.source, i.detail.get("sharedQuotient")) for i in analyze_function(load_listing(name + ".objdump.txt"), "digest", load_elf(name + ".o"), sources)])
```

อ่าน listing `-O1` ของ `digest` และหาสองคำสั่งที่รวมผลหารเข้ากับ sign fix-up ของมันบน x86-64 จากนั้นอธิบายว่าทำไม build ของ AArch64 ต้องการเพียงคำสั่งเดียว

## ห้องปฏิบัติการฝึกปฏิบัติ (Practice Lab)

เพิ่ม bit trick ลงใน fixtures และขยาย recognizer

ข้อกำหนด:

- เขียนฟังก์ชัน `popcount`, `ctz` และ `rotl` ด้วย GCC builtin และ shift-or rotate, build ที่ `-O2` ทั้งแบบมีและไม่มี `-mpopcnt -mbmi` และ commit อ็อบเจกต์พร้อม listing ของมัน
- จดจำลำดับ population-count `0x55555555`, `0x33333333`, `0x0f0f0f0f`, `0x01010101` ที่ `TargetLowering::expandCTPOP` ปล่อยออกมา และรายงานเป็น `popcount` โดยใช้ค่าคงที่ทั้งสี่เป็นหลักฐาน
- จดจำ `rep bsfl` ว่าเป็นการเข้ารหัส `tzcnt`-or-`bsf` และ `roll %cl` ว่าเป็น rotate แล้ว decode ทั้งสองเป็น builtin
- เพิ่ม kind ใหม่ลงในการตรวจสอบ `parse_source()` เพื่อให้ idiom `popcount` ถูกตรวจสอบก็ต่อเมื่อ source เรียก `__builtin_popcount`
- เพิ่ม test ต่อ idiom หนึ่งตัวที่อ่านค่าคงที่จาก listing ของ fixture

ความสำเร็จคือ `python3 code/main.py` รายงาน kind ใหม่ทั้งสามพร้อม `verified: true` ในทั้งสอง build และชุดทดสอบยังรายงานรายการ `unverified` ที่ว่างเปล่า

## อาร์ติแฟกต์ของบทเรียน (Lesson Artifact)

บทเรียนนี้มี `outputs/skill-compiler-idioms-and-optimization.md` ใช้มันเพื่อเปลี่ยน listing, อ็อบเจกต์ และ source ของมันให้เป็นรายงาน idiom ที่ตรวจสอบแล้วพร้อมการเปรียบเทียบ decompiler ต้องมี evidence address สำหรับทุกข้ออ้าง, การหาค่า magic number สำหรับทุกการหาร, lowering kind และ entry source สำหรับทุก switch และบรรทัด decompiler ที่อ้างอิงสำหรับทุก idiom
## ตรวจสอบ (Verify It)

รันเดโมและชุดทดสอบแบบ deterministic:

```bash
cd phases/13-tools-and-protocols/39-compiler-idioms-and-optimization
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

การตรวจสอบควรพิสูจน์ว่า:

- ตัวแยกวิเคราะห์ listing อ่านฟังก์ชัน 25 รายการจาก object `-O2` เก็บไบต์ไว้ และผูก `R_X86_64_PC32 .rodata+0x24` เข้ากับ `leaq` ใน `table_switch`
- ตัวอ่าน ELF คืนค่า `[10, 20, 30, 40, 50, 60, 71]` จาก `.rodata+0x28` และ relocation สิบรายการใน `.rela.rodata`
- `magic_numbers` คืนค่า `0xcccccccd` ที่ shift 35, `0x66666667` ที่ 34, `0x124924925` ที่ 35 และรูปแบบ add, `0x55555556` ที่ 32 และ `0xaaaaaaab` ที่ 33
- เอกลักษณ์ (identity) เป็นจริงกับค่าขอบ 32 บิตสำหรับทุกตัวหารตั้งแต่ 2 ถึง 64 ที่ไม่ใช่กำลังสอง ทั้งแบบ signed และ unsigned
- `divisor_from_magic` กู้คืนค่า 10, 5, 7 และ 3 จากคู่ของมัน และปฏิเสธคู่ที่ผิด
- ลำดับ add fix-up คำนวณ `n // 7` ได้ถูกต้องเป๊ะ
- การหารทั้งสี่บน x86-64 รายงาน multiplier, shift, divisor และรูปแบบได้ถูกต้อง และการหารทั้งสี่บน AArch64 ถอดรหัส `mov` และ `movk` ได้
- `-O0` ใช้ `divl` และ `idivl`, `-O0 -fast-isel=false` ใช้การคูณ และ `digest` ที่ `-O0` ผสมทั้งสองแบบเข้าด้วยกัน
- modulo ถูกจดจำเป็น multiply-back, `msub`, กำลังสอง (power-of-two), `sdiv` บวก `mul` บวก `subs` และ hardware `idivl`
- quotient ที่ใช้ร่วมกันทำให้ทั้งการหารและ modulo อยู่ที่ `-O1`
- การ lowering ทั้งห้าถูกจัดประเภทที่ `-O2` บนทั้งสองสถาปัตยกรรม พร้อมสูตร ค่า เป้าหมาย pivot และ select expression
- switch `-O0` เป็น jump table บน x86-64 และเป็น compare chain บน AArch64
- switch `digest` เป็น jump table จากนั้นเป็น lookup table ที่ fold factor เป็น 16 แล้วเป็น jump table ที่มีเป้าหมายต่างกันสี่รายการบน x86-64 และเป็น comparison tree ที่มีการทดสอบช่วง 9 ถึง 10 บน AArch64
- `-fno-jump-tables` สร้าง comparison tree และ `dispatch` 16 กรณีอ่านเป้าหมายจาก relocation บน x86-64 และจากตารางไบต์ที่ถูกบีบอัดบน AArch64
- vector loop รายงาน 4 lane, accumulator 2 ตัว, 8 องค์ประกอบต่อรอบ, mask, guard, reduction และ remainder loop
- loop ที่จำนวนรอบคงที่จะถูก vectorize ทั้งหมดหรือ unroll ทั้งหมด และ `-fno-vectorize` unroll ด้วยค่า 8
- `-O1` ไม่มีการ vectorize, `-O2` และ `-O3` เหมือนกันบน x86-64 และบน AArch64 ต่างกันเฉพาะที่ `call_switch` โดย `-O3` มี 17 คำสั่ง และ `-O2` มี 18 คำสั่ง
- `-fno-builtin` แปลง store loop ให้เป็น vectorized store loop และคง `memcpy` ให้เป็น call
- tail call, การแทนที่ด้วย `memset`, การคัดลอก 16 ไบต์แบบ inline และการคัดลอกแบบ two-move ของ `-O0` ถูกจดจำได้
- callee ที่ถูก inline ถูกค้นพบจาก `-O1` ด้วยรูปร่างของ body
- select ถอดรหัสเป็น `a > b ? a : b`, `-x < 0 ? x : -x`, `(x > 0)` และ `sum % 10 < 5 ? sum % 10 : 5`
- stack protector รายงาน `%fs:0x28`, slot และ `__stack_chk_fail` และ `endbr64` ถูกรายงานในทุกฟังก์ชันของ build ที่เปิด CET
- ตัวแยกวิเคราะห์ source อ่านพารามิเตอร์ที่เป็น function pointer, case ของ switch, การเรียกฟังก์ชัน และชื่อ accumulator
- ทุก idiom ในทุก build ได้รับการตรวจสอบแล้ว และ kind matrix ตรงกัน
- รูปแบบ interactive ฝังข้อมูลชุดเดียวกับที่การวิเคราะห์สร้างขึ้น

## โหมดความล้มเหลวในการใช้งานจริง (Production Failure Modes)

| ความล้มเหลว | สิ่งที่เครื่องมือที่อ่อนรายงาน | สิ่งที่การวิเคราะห์ต้องพิสูจน์ |
|---|---|---|
| การคูณด้วยค่าคงที่คี่ขนาดใหญ่ | "คูณด้วย 1717986919" | ค่าคงที่คือ `ceil(2^s / d)` สำหรับ `d` หนึ่งค่า error เป็นไปตามขอบเขต และ shift เป็นค่าที่น้อยที่สุดที่ใช้ได้ |
| การแก้ไขแบบ add หลัง shift 32 บิต | คำสั่งเลขคณิตห้าคำสั่ง | multiplier กว้าง 33 บิต และส่วนท้ายคือรูปแบบ add ของวิธีเดียวกัน |
| multiplier เดียวกัน shift ต่างกัน | ตัวหารเดียวกัน | shift เป็นตัวเลือกตัวหาร: 34 คือ 10, 33 คือ 5 |
| modulo แบบ signed ของกำลังสอง | "บวก 7, mask, ลบ" | bias ปัดเข้าหาศูนย์ และผลลัพธ์คือ `x % 8` |
| การโหลดแบบ indexed จาก `.rodata` | "jump table" | lookup table ของค่า โดย entry อ่านจากไบต์ที่ addend บวก 4 |
| เลขคณิตแบบ affine และ `cmov` | "คำนวณ 10k + 10" | switch ที่ lowering เป็น linear map ซึ่งตรวจสอบกับทุก case ใน source |
| compare chain ที่แบ่งตามลำดับ | "ลำดับของ if" | binary search บนค่าคงที่ของ case โดยระบุ pivot |
| branch ย้อนกลับไปยัง default block | "loop" | เป้าหมายออกจาก region ด้วย unconditional jump และเป็น shared tail |
| back edge สองเส้นในฟังก์ชันเดียว | "loop สองอัน" | loop ใน source เพียงอันเดียว ประกอบด้วย vector body และ scalar remainder |
| `jmp memset@PLT` ที่ไม่มี `ret` | "ฟังก์ชันไม่มี return" | tail call ที่ return ผ่าน callee แทนที่ store loop |
| callee ที่หายไปจาก call graph | "ไม่เคยถูกเรียก" | ถูก inline: รูปร่างของ body ของ callee ปรากฏอยู่ใน caller |
| การโหลดและเปรียบเทียบ `%fs:0x28` | "อ่านข้อมูล thread-local" | canary ของ stack protector พร้อม fail path ไปยัง `__stack_chk_fail` |
| ไบต์คี่สี่ไบต์ที่จุดเริ่มต้นของฟังก์ชัน | "ข้อมูลก่อนฟังก์ชัน" | `endbr64` คือ CET landing pad |
| decompiler แสดงเลขคณิตดิบ | "เครื่องมือผิด" | เครื่องมือไม่ได้ใช้ fold; การ derivation ให้รูปแบบ source และ output ที่อ้างอิงบันทึกช่องว่างนี้ไว้ |

## กฎการปฏิบัติงาน (Operational Rule)

จับคู่รูปร่าง รัน derivation ย้อนกลับ และเขียนค่าคงที่ที่พิสูจน์มัน รายงานทุก idiom พร้อมแอดเดรสหลักฐานและรูปแบบ source ที่ถอดรหัสได้ ตรวจสอบแต่ละอันกับ source ที่คุณคอมไพล์ และอ้างอิงสิ่งที่ decompiler แต่ละตัวพิมพ์ออกมาจากไบต์เดียวกัน

## อ่านเพิ่มเติม (Further Reading)

- [Granlund, Montgomery, "Division by Invariant Integers using Multiplication" (PLDI 1994)](https://gmplib.org/~tege/divcnst-pldi94.pdf)
- [Warren, Hacker's Delight, ฉบับที่ 2, Chapter 10: Integer Division By Constants](https://www.informit.com/store/hackers-delight-9780321842688)
- [Lemire, Kaser, Kurz, "Faster Remainder by Direct Computation" (2019)](https://arxiv.org/abs/1902.01961)
- [libdivide, ไลบรารี header-only สำหรับการหารด้วยค่าคงที่ตอนรันไทม์](https://github.com/ridiculousfish/libdivide)
- [LLVM `DivisionByConstantInfo.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Support/DivisionByConstantInfo.cpp)
- [LLVM `SwitchLoweringUtils.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/SwitchLoweringUtils.cpp) และ [`TargetLoweringBase.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/TargetLoweringBase.cpp)
- [LLVM `SimplifyCFG.cpp`, `simplifySwitchLookup`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Transforms/Utils/SimplifyCFG.cpp)
- [เอกสาร LLVM Auto-Vectorization](https://llvm.org/docs/Vectorizers.html) และ [LLVM 3.4 release notes](https://releases.llvm.org/3.4/docs/ReleaseNotes.html)
- [LLVM `LoopIdiomRecognize.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Transforms/Scalar/LoopIdiomRecognize.cpp)
- [LLVM `X86CmovConversion.cpp`](https://github.com/llvm/llvm-project/blob/release/20.x/llvm/lib/Target/X86/X86CmovConversion.cpp)
- [LLVM `StackProtector.cpp`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/CodeGen/StackProtector.cpp) และ [`X86ISelLoweringCall.cpp`, `getIRStackGuard`](https://github.com/llvm/llvm-project/blob/main/llvm/lib/Target/X86/X86ISelLoweringCall.cpp)
- [glibc `sysdeps/x86_64/nptl/tls.h`, `tcbhead_t`](https://sourceware.org/git/?p=glibc.git;a=blob;f=sysdeps/x86_64/nptl/tls.h)
- [GCC `tree-switch-conversion.cc`](https://github.com/gcc-mirror/gcc/blob/master/gcc/tree-switch-conversion.cc), [GCC Optimize Options](https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html) และ [GCC 12 release notes](https://gcc.gnu.org/gcc-12/changes.html)
- [Ghidra decompiler `ruleaction.cc`](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/decompile/cpp/ruleaction.cc)
- [angr decompiler documentation](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [radare2 book: decompilers](https://book.rada.re/arch/decompile.html)
- [Compiler Explorer API](https://github.com/compiler-explorer/compiler-explorer/blob/main/docs/API.md)
- [Godbolt, "Optimizations in C++ Compilers: A practical journey", ACM Queue 17(5), 2019](https://queue.acm.org/detail.cfm?id=3372264)
- [Microsoft, `/GS` (Buffer Security Check)](https://learn.microsoft.com/en-us/cpp/build/reference/gs-buffer-security-check)
