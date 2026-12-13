# การถอดประกอบโค้ดและ Control Flow: จากไบต์สู่กราฟที่ตรวจสอบได้ (Disassembly and Control Flow: From Bytes to a Graph You Can Check)

> รายการ disassembly คือข้อความยืนยันว่าไบต์ใดเป็นคำสั่ง และบทเรียนนี้สร้าง decoder กับกราฟที่ใช้ตรวจสอบข้อความยืนยันนั้น

**Type:** Build
**Languages:** Python, TypeScript, C, x86-64 assembly
**Prerequisites:** Phase 13 · 32 (ELF from scratch)
**Time:** ~150 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ถอดรหัสชุดคำสั่ง x86-64 ที่ใช้ในไฟล์ fixture ของ ledger ตามกฎใน Intel SDM Volume 2, Chapter 2
- พิสูจน์ความถูกต้องของ decoder เทียบกับ `llvm-objdump -d` สำหรับทุกคำสั่งในทุก build ของ fixture
- รัน linear sweep และ recursive descent บนไบต์ชุดเดียวกัน และอธิบายว่าแต่ละวิธีผิดพลาดตรงไหน
- ตัดคำสั่งเป็น basic block และสร้าง control-flow graph ที่มี edge แบบมีชนิด
- คำนวณ immediate dominator ด้วยอัลกอริทึมแบบวนซ้ำของ Cooper, Harvey และ Kennedy และหา loop จาก back edge
- กู้คืนเป้าหมายของ indirect jump จาก relocation entry ที่ชี้ไปยัง table ของมัน

## ปัญหา (The Problem)

คุณคอมไพล์ `ledger.c` ที่ `-O0` แล้วถาม agent ว่า `grade` ทำอะไร agent เรียก disassembler อ่านรายการคำสั่ง และตอบว่าฟังก์ชันจบด้วย `jmpq *%rax` โดยไม่มีเป้าหมายที่รู้จัก จากนั้นมันเขียน pseudocode ที่มี `return 0` เพียงตัวเดียว

คุณเปิด object เดียวกันใน `llvm-objdump -d` และเห็นสี่ block หลังคำสั่ง jump ที่เก็บค่า 4, 3, 2 และ 1 รายการคำสั่งมีข้อมูลเหล่านี้อยู่แล้วตั้งแต่ต้น แต่ไม่มีอะไรในรายการบอกว่าการทำงานไปถึงมันได้อย่างไร เครื่องมือจึงถือว่ามันเป็น dead code

รายการคำสั่งตอบคำถามเพียงข้อเดียวคือ ไบต์ใดประกอบเป็นคำสั่งใด แต่ไม่ได้บอกว่าคำสั่งใดทำงาน ตามลำดับใด หรือเริ่มจากที่ไหน การตอบคำถามเหล่านั้นต้องใช้โครงสร้างเพิ่มอีกสามอย่าง ได้แก่ ไบต์ที่ control flow เข้าถึงได้ basic block และ edge ระหว่าง block เหล่านั้น

rea 6.5.0 ไม่มี disassembler ของตัวเอง สำหรับการวิเคราะห์เชิงลึก README ของมันขอให้คุณใช้ Ghidra, Hopper หรือ IDA สำหรับการตรวจสอบแบบ offline rea สามารถเรียก GNU objdump หรือ Rizin ที่คุณติดตั้งเองได้ call graph ของมันหยุดเมื่อเจอเป้าหมายที่ยังไม่ได้ resolve: "ผู้เรียกและผู้ถูกเรียกมีเฉพาะฟังก์ชันที่ resolve แล้วเท่านั้น…. flow ที่คำนวณได้แบบไม่มีเป้าหมายยังคงเป็นที่ไม่รู้" บทเรียนนี้สร้างส่วนที่ผลิตข้อเท็จจริงเหล่านั้น เพื่อให้คุณตัดสินได้เมื่อเครื่องมือรายงานออกมา

```figure
re-33-sweep-vs-descent
```

## รูปแบบคำสั่งมีหนึ่งกฎต่อหนึ่งฟิลด์ (The Instruction Format Has One Rule Per Field)

Intel SDM Volume 2, Figure 2-1 ระบุลำดับไบต์ของทุกคำสั่ง ขึ้นต้นด้วย optional prefix ตามด้วย opcode หนึ่งถึงสามไบต์ แล้วตามด้วย ModRM byte แบบ optional และ SIB byte แบบ optional จากนั้นเป็น displacement ขนาด 0, 1, 2 หรือ 4 ไบต์ และตามด้วย immediate ขนาด 0, 1, 2 หรือ 4 ไบต์ คำสั่งทั้งหมดมีความยาวไม่เกิน 15 ไบต์ (SDM 2.3.11) AMD APM Volume 3, Chapter 1, Section 1.1 ถึง 1.7 อธิบายรูปแบบเดียวกันในจำนวนหน้าที่น้อยกว่า และเป็นตัวตรวจสอบข้ามที่ดี

แต่ละฟิลด์เป็นตัวกำหนดว่าฟิลด์ถัดไปมีความหมายอย่างไร ดังนั้น decoder คือลูกโซ่ของการตัดสินใจเล็กๆ และแต่ละการตัดสินใจมีประโยคหนึ่งในคู่มืออยู่เบื้องหลัง

### Prefix มีสี่กลุ่ม

SDM 2.1.1 ระบุ legacy prefix กลุ่ม 1 ประกอบด้วย `F0` lock และ repeat prefix `F2` และ `F3` กลุ่ม 2 ประกอบด้วย segment override หกตัว (`2E` คือ `%cs`) และ branch hint กลุ่ม 3 คือ `66` ซึ่งเป็น operand-size override กลุ่ม 4 คือ `67` ซึ่งเป็น address-size override

คู่มือระบุว่าใช้ prefix ได้หนึ่งตัวจากแต่ละกลุ่ม แต่คอมไพเลอร์ปล่อยออกมามากกว่านั้น alignment padding ใน `ledger-x86_64-O0.o` ที่ offset `0xf2` มีค่า `66 66 66 66 66 2e 0f 1f 84 00 00 00 00 00` คือ `66` ห้าชุดติดกัน `llvm-objdump` แสดงมันเป็น `nopw %cs:(%rax,%rax)` และ decoder ที่คุณสร้างก็แสดงแบบเดียวกัน decoder จะเก็บ prefix byte ทุกตัวที่เจอ แล้วถามทีหลังว่าตัวไหนมีผลจริง

`66` มีหน้าที่ที่สองคือ สำหรับคำสั่ง SSE มันเป็น mandatory prefix ที่เลือก opcode ดังนั้น `66 0f ef c0` คือ `pxor %xmm0, %xmm0` ไม่ใช่ operand ขนาด 16 บิตอะไรก็ตาม `F3 0f 6f` คือ `movdqu` decoder จะค้นหาคู่ของ mandatory prefix กับ opcode byte ที่สองก่อน ก็ต่อเมื่อคู่นั้นไม่มีรายการอยู่เท่านั้น `66` จึงหมายถึง operand ขนาด 16 บิต

### REX เพิ่มสี่บิต และต้องอยู่ติดกับ opcode

SDM 2.2.1 นิยาม REX เป็นหนึ่งไบต์ตั้งแต่ `40` ถึง `4F` ที่มีรูปแบบ `0100WRXB` `W` เลือก operand ขนาด 64 บิต `R` ขยายฟิลด์ reg ของ ModRM `X` ขยายฟิลด์ index ของ SIB `B` ขยายฟิลด์ r/m ของ ModRM ฟิลด์ base ของ SIB หรือ register ในไบต์ opcode (Table 2-4) REX ต้องอยู่ก่อน opcode หรือ escape byte ทันที และถ้ามี legacy prefix ตามหลัง REX จะถูกละเว้น

ใน `48 89 e5` ไบต์ `48` คือ REX ที่มีบิต `W` ถูกตั้งค่าไว้ opcode คือ `89` คือ `MOV r/m, r` และ ModRM `e5` เลือก `%rsp` ไปยัง `%rbp` ถ้าเอา REX ออก ไบต์เดิมจะกลายเป็น `movl %esp, %ebp`

REX ยังเปลี่ยนชื่อของ byte register ด้วย เมื่อมี REX อยู่ encoding 4 ถึง 7 จะเลือก `%spl`, `%bpl`, `%sil` และ `%dil` แทน `%ah`, `%ch`, `%dh` และ `%bh` decoder จึงเก็บตารางแยกสองตารางไว้

### Opcode อยู่ในสองแผนที่

opcode ขนาดหนึ่งไบต์คือกรณีทั่วไป `0F` escape ไปยังแผนที่สองไบต์ ส่วน `0F 38` หรือ `0F 3A` escape ไปยังแผนที่สามไบต์ ซึ่ง fixture ไม่เคยใช้ (SDM 2.1.2) บาง opcode ใช้ฟิลด์ reg ของ ModRM เป็นบิต opcode เพิ่มอีกสามบิต ซึ่งคู่มือเขียนว่า `/digit` `83 /7` คือ `cmp` ที่มี immediate แปดบิต `83 /5` คือ `sub` และ `FF /4` คือ `jmp` แบบ indirect

decoder ใน `code/main.py` ครอบคลุม opcode ในอ็อบเจกต์ fixture ทั้งสี่ตัว พร้อมกับ opcode ใกล้เคียงอีกไม่กี่ตัว รายการประกอบด้วยรูปแบบเลขคณิตแปดแบบ `mov`, `lea`, `movslq`, `movzbl`, `imul`, กลุ่ม shift, `test` และ `idiv` ต่อด้วย `push`, `pop`, `call`, `ret` conditional jump สิบหกตัว `nop` ที่มีหลายไบต์ และ opcode SSE2 ห้าตัว opcode อื่นทั้งหมดจะเกิด `DecodeError` พร้อมแอดเดรสและเหตุผล decoder ที่เดาคำตอบนั้นแย่กว่าที่หยุดทำงาน

### ModRM และ SIB เลือก operand

SDM 2.1.3 แบ่ง ModRM เป็น `mod` (บิต 7:6), `reg` (บิต 5:3) และ `r/m` (บิต 2:0) `mod = 11` หมายความว่า r/m เป็น register ส่วน `mod = 00`, `01` และ `10` หมายความว่าเป็น memory ที่ไม่มี displacement, มี displacement แปดบิต หรือมี displacement สามสิบสองบิต `r/m = 100` หมายความว่ามี SIB byte ตามมา SIB แบ่งเป็น `scale` (บิต 7:6), `index` (บิต 5:3) และ `base` (บิต 2:0) และถ้า index เป็น `100` หมายความว่าไม่มี index register

สองแถวพิเศษใน Table 2-2 มีความสำคัญใน 64-bit mode `mod = 00` ที่มี `r/m = 101` ไม่ใช่ `(%rbp)` แต่เป็น displacement สามสิบสองบิตที่สัมพันธ์กับคำสั่งถัดไป (SDM 2.2.1.6) `mod = 00` ที่มี SIB base เป็น `101` คือ displacement สามสิบสองบิตโดยไม่มี base register

ลองดู `8d 44 08 fa` จาก `grade` ที่ `-O0` opcode คือ `8D` ซึ่งคือ `lea` ModRM คือ `44` ซึ่งคือ `01 000 100` คือ displacement แปดบิต, reg คือ `%eax` และตามด้วย SIB SIB คือ `08` ซึ่งคือ `00 001 000` คือ scale 1, index `%rcx` และ base `%rax` byte displacement คือ `fa` ซึ่งเท่ากับ -6 ข้อความ AT&T คือ `leal -0x6(%rax,%rcx), %eax` ซึ่งคำนวณ `score / 10 - 6` คือ switch index

### Displacement คือจุดที่ link editor เขียนค่า

`48 8d 0d 00 00 00 00` คือ `leaq (%rip), %rcx` ไบต์ศูนย์สี่ไบต์คือฟิลด์ displacement ของ operand แบบ RIP-relative ในอ็อบเจกต์ที่ relocate ได้ ไบต์เหล่านี้เป็นเพียงตัวยึดตำแหน่ง รายการใน `.rela.text` ที่ offset `0x69` ระบุว่า `R_X86_64_PC32.rodata-0x4` psABI (Table 4.9) นิยาม `R_X86_64_PC32` ว่า `S + A - P` คือ แอดเดรสของ symbol บวก addend ลบแอดเดรสของฟิลด์

โปรเซสเซอร์จะบวกค่าฟิลด์เข้ากับแอดเดรสของคำสั่งถัดไป ดังนั้นเป้าหมายสุดท้ายคือ `S + A + (end - P)` สำหรับ `lea` นี้ ฟิลด์คือสี่ไบต์สุดท้าย ดังนั้น `end - P` เท่ากับ 4 และเป้าหมายคือ `.rodata + (-4) + 4 =.rodata + 0x0` addend -4 ชดเชยสี่ไบต์เหล่านั้นล่วงหน้า RIP-relative operand ทุกตัวใน fixture มี -4 นี้อยู่ใน addend ดังนั้น `.rodata+0x10` บน `-O1` `lea` จึงหมายถึง `.rodata+0x14`

decoder บันทึก offset ของฟิลด์ displacement ภายในแต่ละคำสั่ง `resolve_reference()` ค้นหา offset นั้นในตาราง relocation และรายงานว่า operand จะชี้ไปที่ไหนหลัง linking ฟังก์ชันเดียวนี้แหละที่เปลี่ยน `leaq (%rip), %rcx` ให้กลายเป็น "ตารางที่ `.rodata+0x0`"

### Immediate มีขนาดไม่เกิน 32 บิต ยกเว้นกรณีเดียว

SDM 2.2.1.5 ระบุว่า immediate ใน 64-bit mode มีขนาดไม่เกิน 32 บิต และจะถูก sign-extend ข้อยกเว้นคือ `MOV r64, imm64` (`B8+r` ที่มี `REX.W`) ซึ่ง AT&T syntax เรียกว่า `movabsq` decoder อ่าน immediate แปดบิตเป็นค่ามีเครื่องหมายสำหรับการคำนวณเลขคณิต (`83 c1 fa` คือ `addl $-0x6, %ecx`) และอ่านเป็นค่าไม่มีเครื่องหมายสำหรับ shift count และ shuffle selector (`pshufd $0xee`) การแบ่งแบบนี้ตรงกับที่ `llvm-objdump` แสดงผล

Near branch `push` และ `pop` ใช้ operand ขนาด 64 บิตเป็นค่าเริ่มต้น และไม่สนใจ `66` (SDM 2.2.1.7) นี่คือเหตุผลที่ decoder ตั้งชื่อคำสั่งเหล่านี้เป็น `pushq`, `popq`, `callq` และ `retq` โดยไม่ต้องอ่าน operand-size prefix

## ถอดรหัสคำสั่งหนึ่งคำสั่งด้วยมือ (Decode One Instruction by Hand)

ก่อนที่คุณจะเชื่อโค้ด ให้ถอดรหัส `48 69 c0 67 66 66 66` จาก `grade` บนกระดาษก่อน

1. `48` อยู่ในช่วง `40` ถึง `4F` ดังนั้นเป็น REX ที่มี `W = 1` operand size คือ 64 บิต
2. `69` คือ `IMUL r, r/m, imm32`
3. `c0` คือ ModRM `11 000 000` เป็นรูปแบบ register, reg คือ `%rax`, r/m คือ `%rax`
4. สี่ไบต์ถัดมาคือ immediate แบบ little-endian ซึ่งคือ `0x66666667`
5. ลำดับของ AT&T คือ immediate, source, destination ซึ่งคือ `imulq $0x66666667, %rax, %rax`

นั่นคือเจ็ดไบต์ และ `llvm-objdump` แสดงข้อความเดียวกัน ค่าคงที่นี้คือ reciprocal ที่ทำให้ clang หารด้วย 10 ได้โดยใช้การคูณ และ `sarq $0x22` ที่ตามมาซึ่ง shift ด้วย 34 คู่นี้คุณจะพบอีกครั้งในบทเรียนที่ 34 ตอนที่ lifter จะแปลงมันกลับเป็น `score / 10`

decoder ทำห้าขั้นนี้ใน `Decoder.decode()`, `_State.modrm()` และ `_State.finish()` อ่านตามลำดับนั้น และจับคู่แต่ละ branch กับส่วนของ SDM ที่ระบุใน docstring ของมัน
## Linear Sweep

Schwarz, Debray และ Andrews อธิบาย linear sweep ไว้ในหัวข้อ 3.1 ของ "Disassembly of Executable Code Revisited" (WCRE 2002) เริ่มที่ไบต์แรกของ code section ถอดรหัสหนึ่งคำสั่ง แล้วไปต่อที่ไบต์ถัดจากคำสั่งนั้น และหยุดเมื่อถึงจุดสิ้นสุด `objdump` ทำงานแบบนี้ และ `llvm-objdump` ก็ทำเช่นกัน

```python
def linear_sweep(code: bytes, start: int = 0, end: int | None = None) -> SweepResult:
    position = start
    while position < end:
        try:
            instruction = decode(code[:end], position)
        except DecodeError:
            undecodable.append((position, code[position]))
            position += 1
            continue
        instructions.append(instruction)
        position = instruction.end
```

วิธีนี้มีรูปแบบความล้มเหลวเพียงแบบเดียว และ Figure 1 ของเปเปอร์แสดงให้เห็น ไบต์ที่เป็นข้อมูลจะถูกถอดรหัสเป็นคำสั่ง ทำให้ decoder พลาดขอบเขตคำสั่งจริงไปช่วงหนึ่ง บน x86 decoder มักกลับมาซิงก์ได้ภายในไม่กี่ไบต์ ซึ่งทำให้ข้อผิดพลาดนี้มองเห็นยาก การตรวจจับเกิดขึ้นได้เฉพาะเมื่อเจอ invalid opcode และข้อสรุปของเปเปอร์คือ อัลกอริทึมเหล่านี้ "fail silently"

sweep ยังเป็น oracle ของบทเรียนนี้ด้วย decoder ต้องให้ผลตรงกับ `llvm-objdump -d` ในทุกคำสั่งของทุก fixture และ `llvm-objdump` ก็เป็น linear sweep เองอยู่แล้ว ข้อความที่ capture ไว้อยู่ใน `code/fixtures/*.objdump.txt` เทสต์จะ parse แต่ละบรรทัดให้ได้ address, bytes และ text ตัด comment ทิ้งหลัง `#` แล้วเปรียบเทียบ ทั้งสี่ object มีคำสั่งรวม 86, 56, 84 และ 11 คำสั่ง รวมเป็น 237 คำสั่ง และ decoder ให้ผลตรงกันทั้งหมด

## Recursive Descent

หัวข้อ 3.2 ของเปเปอร์เดียวกันเรียกวิธีที่สองว่า recursive traversal เริ่มที่ entry point ที่รู้อยู่แล้วและถอดรหัสไปจนเจอ control transfer สำหรับ direct jump ให้ไปต่อที่ target สำหรับ conditional branch ให้ไปต่อทั้งที่ target และที่คำสั่งถัดไป ส่วน call ให้ไปต่อหลังคำสั่ง call เพราะ callee จะ return กลับมา สำหรับ return ให้หยุด เก็บเซตของ address ที่เคยเยี่ยมแล้วไว้ เพื่อให้การเดินจบลงได้

```python
if instruction.flow == "branch":
    worklist.append(instruction.target)
    address = instruction.end
elif instruction.flow == "indirect-jump":
    table = resolver(instruction, instructions) if resolver else None
    if table is None:
        unresolved.append(instruction)
        break
```

ความล้มเหลวของวิธีนี้อยู่ตรงข้ามกัน indirect jump ไม่มี target ระบุอยู่ในไบต์ของมันเอง การเดินจึงหยุดตรงนั้น และทุก block ที่เข้าถึงได้เฉพาะผ่าน jump นั้นจะยังไม่ถูกรู้จัก Figure 2 ของเปเปอร์แสดงอันตรายอีกอย่างหนึ่ง คือเซตของ target ที่ได้จาก relocation แล้วชี้เข้าไปกลางคำสั่ง descent ใน `main.py` จะบันทึกกรณีนี้เป็น conflict และหยุด path นั้น ทำให้การซ้อนทับถูกมองเห็นได้ แทนที่จะถูกถอดรหัสซ้ำสองครั้งโดยไม่มีใครรู้

Andriesse และคณะวัด disassembler เก้าตัวบน binary ที่ compiler สร้างขึ้น 981 ไฟล์ (USENIX Security 2016) พบว่าข้อมูลแทรกในโค้ดและโค้ดที่ซ้อนทับกันพบได้น้อยกว่าที่งานวิจัยสมมติไว้มากใน output ของ compiler จริง และสิ่งที่ยากที่สุดคือการระบุขอบเขตของฟังก์ชัน ให้จำผลทั้งสองข้อนี้ไว้ กับดักในหัวข้อถัดไปพบได้ยากใน output ของ compiler แต่ indirect jump ใน `grade` พบได้บ่อย

## Fixture ที่ Sweep ผิดและ Descent ถูก (A Fixture Where the Sweep Is Wrong and the Descent Is Right)

`code/fixtures/sweep-trap.s` คือ assembly ที่เขียนด้วยมือยาว 24 ไบต์ โดยมี table ขนาดสี่ไบต์อยู่ภายในตัวฟังก์ชัน ฟังก์ชันนี้ใช้ `movzbl (%rcx,%rax), %eax` index เข้า table และกระโดดข้ามมันไป

```asm
lookup:
        movslq  %edi, %rax
        leaq    .Ltable(%rip), %rcx
        movzbl  (%rcx,%rax), %eax
        jmp     .Ldone
.Ltable:
        .byte   0x31, 0xc0, 0x90, 0x48
.Ldone:
        addl    $1, %eax
        retq
```

สร้างด้วย `clang -target x86_64-unknown-linux-gnu -c sweep-trap.s` สี่ไบต์ของ table ถูกเลือกมาให้ถอดรหัสออกมาเป็นคำสั่งที่ดูสมเหตุสมผล `31 c0` คือ `xorl %eax, %eax` ส่วน `90` คือ `nop` `48` เป็น REX prefix ดังนั้น sweep จะรวมมันเข้ากับไบต์สามตัวของ `addl $1, %eax` จริง แล้วพิมพ์ออกมาเป็น `addq $0x1, %rax` ผลลัพธ์ `llvm-objdump` ที่ capture ไว้แสดงให้เห็นตรงนั้นพอดี:

```text
       e: eb 04                        	jmp	0x14 <lookup+0x14>
      10: 31 c0                        	xorl	%eax, %eax
      12: 90                           	nop
      13: 48 83 c0 01                  	addq	$0x1, %rax
      17: c3                           	retq
```

ไม่มีอะไรในลิสติงนี้ที่ดูผิดปกติ ทุกไบต์ถูกถอดรหัส ทุก mnemonic เป็นของจริง และ `retq` ก็อยู่ตรงนั้น แต่ลิสติงนี้ยังผิดอยู่สามจุด คำสั่ง jump ที่ `0xe` ชี้ไปที่ `0x14` แต่ไม่มีคำสั่งใดในลิสติงเริ่มที่ `0x14` คำสั่งที่ทำงานจริงที่ `0x14` คือ `addl` แบบ 32 บิต แต่ลิสติงแสดง `addq` แบบ 64 บิตหนึ่งไบต์ก่อนหน้า และสี่ไบต์ของ table ถูกแสดงเป็นโค้ด

Recursive descent เริ่มจาก symbol `lookup` ถอดรหัสได้หกคำสั่ง ตาม jump ไปยัง `0x14` และรายงาน `addl $0x1, %eax` มันไม่อ้างสิทธิ์ในสี่ไบต์ของ table และไม่อ้างสิทธิ์ในแปดไบต์ padding ก่อน `plus_one` `trap_report()` ใน `main.py` พิมพ์การเปรียบเทียบนี้ออกมา:

```json
"linearSweep": {
  "instructions": 9,
  "atJumpTarget": {"starts": "0x13", "text": "addq\t$0x1, %rax", "startsAtTarget": false},
  "claimedDataBytes": 4,
  "claimedPaddingBytes": 8
},
"recursiveDescent": {
  "instructions": 6,
  "atJumpTarget": "addl\t$0x1, %eax",
  "claimedDataBytes": 0,
  "claimedPaddingBytes": 0
}
```

เทสต์ `test_sweep_and_objdump_share_the_same_mistake` ยืนยันว่า `llvm-objdump` พิมพ์ `addq $0x1, %rax` ที่ `0x13` oracle เป็น linear sweep และมันรับจุดบอดของ sweep มาด้วย การที่ผลตรงกับ oracle ช่วยตรวจ decoder ส่วน descent ช่วยตรวจว่าคำสั่งใดทำงานจริง

## Basic Block (Basic Blocks)

Allen นิยาม basic block ไว้ใน "Control Flow Analysis" (1970) มันคือลำดับคำสั่งที่เข้าได้เฉพาะทางคำสั่งแรกและออกได้เฉพาะทางคำสั่งสุดท้าย Yakdan และคณะนิยามใหม่สำหรับ decompilation ในหัวข้อ II.A.2 ของ "No More Gotos" (NDSS 2015) โดยให้ header node คือ function entry

การสร้างเป็นการ scan สองรอบบนคำสั่งที่ถอดรหัสแล้ว เรียงตาม address รอบแรกเก็บ leader leader คือ entry, target ของ branch หรือ jump, table target หรือคำสั่งที่ตามหลัง control transfer ใด ๆ รอบที่สองเริ่ม block ใหม่ที่ทุก leader และที่ทุกช่องว่างใน address sequence

```python
for instruction in self.instructions:
    if instruction.address in leaders or current is None or current.end != instruction.address:
        current = Block(instruction.address, [])
        self.blocks[instruction.address] = current
    current.instructions.append(instruction)
```

edge ได้มาจากคำสั่งสุดท้ายของแต่ละ block return ไม่มี successor jump มีหนึ่ง successor และถูกกำกับด้วย `jump` conditional branch มีสอง successor กำกับด้วย `taken` และ `fallthrough` คำสั่งธรรมดาที่อยู่ท้าย block จะ fall through ไปยัง block ถัดไป ซึ่งเกิดขึ้นเมื่อคำสั่งถัดไปเป็น branch target indirect jump จะมี target ตาม table ของมัน กำกับด้วย `table` หรือไม่มีเลย และ block นั้นจะถูกบันทึกไว้ใน `unresolved`

การ scan รอบเดียวกันให้ข้อเท็จจริงอีกสองข้อ block ที่ entry เข้าไม่ถึงคือ unreachable และการ sweep บน `grade` ที่ `-O0` ให้ block แบบนี้มาห้าตัว block ที่ address เริ่มต้นอยู่กลางคำสั่งของ listing ของอีก method หนึ่ง คือกรณีการซ้อนทับจากกับดักที่กล่าวไว้

## Control-Flow Graph ของ total (The Control-Flow Graph of total)

`total` ที่ `-O1` มีขนาด 31 ไบต์และ 13 คำสั่ง:

```text
      40: 85 f6                        	testl	%esi, %esi
      42: 7e 18                        	jle	0x5c <total+0x1c>
      44: 89 f1                        	movl	%esi, %ecx
      46: 31 d2                        	xorl	%edx, %edx
      48: 31 c0                        	xorl	%eax, %eax
      4a: 66 0f 1f 44 00 00            	nopw	(%rax,%rax)
      50: 03 04 97                     	addl	(%rdi,%rdx,4), %eax
      53: 48 ff c2                     	incq	%rdx
      56: 48 39 d1                     	cmpq	%rdx, %rcx
      59: 75 f5                        	jne	0x50 <total+0x10>
      5b: c3                           	retq
      5c: 31 c0                        	xorl	%eax, %eax
      5e: c3                           	retq
```

leader คือ `0x40` (entry), `0x44` (หลัง `jle`), `0x50` (target ของ `jne`), `0x5b` (หลัง `jne`) และ `0x5c` (target ของ `jle`) ได้ห้า block และห้า edge:

| จาก | ไป | ชนิด | เหตุผล |
|---|---|---|---|
| `0x40` | `0x44` | fallthrough | `jle` ไม่ถูกเลือก เพราะ count เป็นบวก |
| `0x40` | `0x5c` | taken | count เป็นศูนย์หรือลบ คืนค่า 0 |
| `0x44` | `0x50` | fallthrough | `nopw` เป็น alignment ภายใน block การทำงานผ่านมันไป |
| `0x50` | `0x50` | taken | `jne 0x50` คือ loop |
| `0x50` | `0x5b` | fallthrough | ออกจาก loop คืนค่าผลรวม |

`nopw` ขนาดหกไบต์ที่ `0x4a` เป็น padding เพื่อให้หัว loop ที่ `0x50` อยู่บนขอบเขต 16 ไบต์ มันเข้าถึงได้ จึงอยู่ใน block `0x44` ส่วน `nop` ขนาดหนึ่งไบต์ที่ `0x5f` หลัง `retq` ตัวสุดท้ายก็เป็น padding เช่นกัน แต่ไม่มีอะไรเข้าถึงมัน การ sweep ของฟังก์ชันสร้าง block ที่หกให้มัน และ `unreachable()` แสดงรายการไว้

ที่ `-O2` ฟังก์ชันเดียวกันมีขนาด 140 ไบต์และมีสอง loop ส่วน body ของ SSE2 ที่ `0x80` เพิ่มค่าแปดตัวต่อรอบด้วย `paddd` และส่วนที่เหลือแบบ scalar ทำงานที่ `0xc0` CFG มีสอง back edge คือ `0x80 -> 0x80` และ `0xc0 -> 0xc0` และ test suite ตรวจทั้งสองเส้น

## Dominator ด้วยอัลกอริทึมแบบวนซ้ำ (Dominators With the Iterative Algorithm)

block `d` dominate block `b` เมื่อทุก path จาก entry ไปยัง `b` ต้องผ่าน `d` immediate dominator ของ `b` คือ dominator ของ `b` ที่อยู่ใกล้ `b` ที่สุด แนวคิดนี้มีมาตั้งแต่ Prosser (1959) และผ่าน Allen (1970) มาจนถึงปัจจุบัน และเป็นโครงสร้างที่บทเรียนที่ 34 ต้องใช้เพื่อวางตำแหน่ง `if` และ `while` ให้ถูกต้อง

Cooper, Harvey และ Kennedy เขียน "A Simple, Fast Dominance Algorithm" (2001) พวกเขาโต้แย้งว่า การกำหนดสูตรแบบ data-flow ที่รันในลำดับ reverse postorder พร้อมการเก็บข้อมูลแบบกระชับ เร็วกว่า Lengauer-Tarjan (1979) บนกราฟที่มีโหนดไม่เกินประมาณหนึ่งพันโหนด เปเปอร์ระบุว่าจุดประสงค์ของมัน "ไม่ใช่การเสนออัลกอริทึมใหม่" แต่แสดงให้เห็นว่าอัลกอริทึมง่าย ๆ สามารถชนะในทางปฏิบัติ และเป็นเครื่องมือการสอนที่ดี CFO ของฟังก์ชันแทบไม่มีทางมีหนึ่งพันโหนด

```python
def intersect(first: int, second: int) -> int:
    while first != second:
        while number[first] > number[second]:
            first = idom[first]
        while number[second] > number[first]:
            second = idom[second]
    return first

changed = True
while changed:
    changed = False
    for start in order[1:]:
        processed = [p for p in self.predecessors(start) if p in idom]
        candidate = processed[0]
        for other in processed[1:]:
            candidate = intersect(other, candidate)
        if idom.get(start) != candidate:
            idom[start] = candidate
            changed = True
```

`number` เก็บตำแหน่ง reverse postorder ของแต่ละ block โดย entry อยู่ที่ 0 `intersect` เดินนิ้วสองนิ้วขึ้นไปตาม dominator tree ปัจจุบันจนกว่าจะมาเจอกัน เปเปอร์เขียนการเปรียบเทียบด้วยหมายเลข postorder และ `<` โค้ดนี้ใช้หมายเลข reverse postorder ดังนั้นการเปรียบเทียบคือ `>` ส่วนที่เหลือเป็นไปตาม pseudocode ของเปเปอร์

สำหรับ `total` ที่ `-O1` ผลลัพธ์คือ `idom(0x44) = 0x40`, `idom(0x50) = 0x44`, `idom(0x5b) = 0x50` และ `idom(0x5c) = 0x40` edge `0x50 -> 0x50` เป็น back edge เพราะ target ของมัน dominate source ของมัน และ back edge บ่งบอก loop (Allen 1970) `back_edges()` คืนค่าผลลัพธ์นี้ เทสต์ `test_dominators_on_a_hand_built_diamond_with_a_loop` รันโค้ดเดียวกันบนลำดับ 16 ไบต์ที่มี join point ทำให้ `intersect` มีสอง predecessor
## ตาราง jump ใน grade ที่ -O0 (The Jump Table in grade at -O0)

ที่ `-O0` clang คอมไพล์ `switch` ใน `grade` ให้เป็น idiom ของ jump table แบบ position-independent:

```text
      5d: 83 e8 04                     	subl	$0x4, %eax
      60: 77 38                        	ja	0x9a <grade+0x6a>
      62: 48 8b 45 f0                  	movq	-0x10(%rbp), %rax
      66: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		0000000000000069:  R_X86_64_PC32	.rodata-0x4
      6d: 48 63 04 81                  	movslq	(%rcx,%rax,4), %rax
      71: 48 01 c8                     	addq	%rcx, %rax
      74: ff e0                        	jmpq	*%rax
```

อ่านเป็นสี่ข้อเท็จจริง `subl $0x4` ตามด้วย `ja` คือการตรวจ bounds โดย index ที่มากกว่า 4 จะไปที่ default case ที่ `0x9a` ดังนั้นตารางมีห้า entry `leaq` พร้อม relocation ใส่ address ของตารางลงใน `%rcx` และในส่วนก่อนหน้าแสดงให้เห็นแล้วว่า address นั้นคือ `.rodata+0x0` `movslq` โหลด entry แบบ signed 32-bit ที่คูณด้วย 4 `addq` บวกฐานของตารางเข้าไป ดังนั้นแต่ละ entry คือระยะจากตารางไปยัง case block ของมัน

ใน object file ทุก byte ของตารางเป็นศูนย์ target มีอยู่เฉพาะในรูปของ relocation ใน `.rela.rodata`:

```text
RELOCATION RECORDS FOR [.rodata]:
OFFSET           TYPE                     VALUE
0000000000000000 R_X86_64_PC32            .text+0x91
0000000000000004 R_X86_64_PC32            .text+0x8c
0000000000000008 R_X86_64_PC32            .text+0x87
000000000000000c R_X86_64_PC32            .text+0x82
0000000000000010 R_X86_64_PC32            .text+0x86
```

ใช้ `S + A - P` กับ entry `k` ที่ offset `4k` ค่าที่เก็บไว้คือ `.text + A - (.rodata + 4k)` และโค้ดบวก `.rodata + 0` เข้าไป ดังนั้น target คือ `.text + A - 4k` Entry 0 คือ `0x91 - 0 = 0x91`, entry 1 คือ `0x8c - 4 = 0x88` และ entry 2 คือ `0x87 - 8 = 0x7f` Entry 3 และ 4 คือ `0x82 - 12 = 0x76` และ `0x86 - 16 = 0x76` Case 6, 7, 8, 9 และ 10 ของ `score / 10` ไปที่ block ที่เก็บค่า 1, 2, 3, 4 และ 4 ซึ่งตรงกับซอร์ส C ทุกบรรทัด รวมถึง case ที่ใช้ร่วมกันของ 9 และ 10

`recover_table()` ทำการคำนวณนี้ `jump_table_resolver()` จับคู่ idiom ย้อนกลับจาก `jmpq` โดยหา `addq` ที่สร้าง register, `movslq` ที่โหลดมัน, `leaq` ที่สร้างฐาน และ `ja` ที่กำหนดขอบเขต จากนั้น descent จะ push target ที่ไม่ซ้ำกันทั้งสี่แล้วทำต่อ executable ที่ลิงก์แล้วมีค่าสุดท้ายอยู่ในตารางและไม่มี relocation ฟังก์ชันเดียวกันจึงอ่าน entry แบบ signed 32-bit แล้วบวก address ของตาราง และ `evidence` จะบันทึกว่า target มาจากเส้นทางไหน

ตัวเลขของ `grade` ที่ `-O0` จาก `python3 code/main.py cfg code/fixtures/ledger-x86_64-O0.o grade`:

| วิธี | instruction | block | edge | byte | ปัญหา |
|---|---|---|---|---|---|
| linear sweep | 34 | 9 | 7 | โค้ด 118 + padding 10 | block ที่เข้าถึงไม่ได้ 5 block, ไม่มี edge เข้าสู่ case block ทั้งสี่, padding ถูกถอดรหัสเป็น `nopw` |
| recursive descent | 25 | 3 | 2 | โค้ด 82 | โค้ด 36 byte ไม่เคยถูกเข้าถึง, `jmpq *%rax` ที่ `0x74` ยังหา target ไม่ได้ |
| descent พร้อมตาราง | 33 | 8 | 11 | โค้ด 118 | ไม่มี |

เมื่อมีตาราง dominator tree จะสมบูรณ์ `idom` ของแต่ละ case block คือ `0x62` ซึ่งเป็น block ที่มี jump ส่วน `idom` ของ `0xa1` คือ entry `0x30` เพราะเส้นทาง default จาก `0x9a` ไปถึง `0xa1` ได้โดยไม่ผ่าน `0x62`

## สิ่งที่ optimizer ทำกับ grade ที่ -O1 (What the Optimizer Did to grade at -O1)

คุณจะเห็น `grade` ถูกอธิบายว่าเป็น switch ที่คอมไพล์ออกมาเป็น jump table แต่ byte บอกอะไรที่เฉพาะเจาะจงกว่านั้น ที่ `-O1` และ `-O2` ไม่มี indirect jump ใน `grade` เลย:

```text
      2c: 83 f9 04                     	cmpl	$0x4, %ecx
      2f: 77 0c                        	ja	0x3d <grade+0x2d>
      31: 89 c8                        	movl	%ecx, %eax
      33: 48 8d 0d 00 00 00 00         	leaq	(%rip), %rcx
		0000000000000036:  R_X86_64_PC32	.rodata+0x10
      3a: 8b 04 81                     	movl	(%rcx,%rax,4), %eax
      3d: c3                           	retq
```

Relocation addend `0x10` บวก 4 ตามปกติ ทำให้ตารางอยู่ที่ `.rodata+0x14` การโหลดเป็น `movl` ธรรมดา และ byte ตรงนั้นคือ `01 00 00 00 02 00 00 00 03 00 00 00 04 00 00 00 04 00 00 00` คอมไพเลอร์แทนที่ case block ทั้งห้าด้วยตารางของค่าที่ return ทั้งห้า มี relocation, ตาราง และการตรวจ bounds control flow เป็นสาม block และสาม edge โดยมี conditional branch หนึ่งตัว `find_value_tables()` รายงานว่าเป็น `value-table` ที่มี entry `[1, 2, 3, 4, 4]` และ `evidence: "bytes"`

`grade_label` ที่ `-O2` ไปไกลกว่านั้นอีกขั้น array `labels` ของ pointer ไปยัง string ห้าตัวกลายเป็นตารางของ offset แบบ 32-bit ห้าตัวที่ `.rodata+0x0` แต่ละ entry มี relocation `R_X86_64_PC32` ที่อ้างอิง string section และฟังก์ชันบวก address ของตารางเข้ากับ entry ที่โหลดมา `recover_table()` อ่าน relocation ทั้งห้านั้นและคืน offset `0, 2, 4, 6, 8` ใน `.rodata.str1.1` ซึ่งเก็บ `F`, `D`, `C`, `B` และ `A` การคำนวณแบบเดียวกันที่กู้ jump table ได้ก็กู้ตารางข้อมูลแบบ relative ได้ เพราะทั้งสองคือ `S + A - P` ที่ offset ที่ทราบ

บทเรียนจากสอง build นี้คือให้เรียกชื่อสิ่งที่ byte แสดงให้เห็น jump table เปลี่ยน control-flow graph ส่วนตารางค่าเปลี่ยนแค่การโหลด การเรียกทั้งสองอย่างว่า "switch" ทำให้มองไม่เห็นความแตกต่างที่บทเรียนที่ 34 ต้องใช้ในการสร้างขึ้นใหม่

## สิ่งที่ rea และ Ghidra ให้คุณในเรื่องนี้ (What rea and Ghidra Give You Here)

rea 6.5.0 กับ Ghidra 12.1.4 provider คืนข้อความ Listing ของฟังก์ชันจาก `procedure_assembly` เป็น string เดียว `inspect_native_instruction` คืน byte, ความยาว, ข้อความจาก decoder, operand token, reference ที่มี type และ flow ของหนึ่ง instruction โดยจัดประเภท return จาก p-code `xrefs` คืน source address ที่ไม่ซ้ำและเรียงลำดับแล้วจาก `ReferenceManager.getReferencesTo` ของ Ghidra `analyze_function` มี CFG และ `body` ของฟังก์ชัน `procedure_info` ให้ body ในรูปของช่วงที่รวมปลายทั้งสองด้าน และเตือนว่า "Gaps and shared tails must not be treated as owned bytes"

ข้อเท็จจริงทุกข้อเหล่านี้คือ recursive descent ของ Ghidra บวก analyzer ของมัน ที่ serialize ออกมา analysis profile ของ rea กำหนดเวอร์ชันของ contract สำหรับ `instruction_flow_evidence`, `function_references` และ `jump_table_evidence` ผลลัพธ์จึงระบุกฎที่ใช้สร้างมัน แต่สิ่งที่มันทำไม่ได้คือแสดงขั้นตอนการทำงาน เมื่อ Ghidra หาตารางไม่เจอ flow จะเป็น "unknown" และ case block จะหายไปจาก callers, callees และ CFG

ตอนนี้คุณมีงานให้ทำแล้ว รัน `python3 code/main.py cfg` บน object เดียวกัน แล้วเปรียบเทียบจุดเริ่มต้นของ block, จำนวน edge และตารางที่กู้ได้ กับสิ่งที่ provider คืนมา ที่ที่ตรงกัน คุณมีการหาค่าที่เป็นอิสระต่อกันสองทาง ที่ที่ต่างกัน คุณมี address เฉพาะให้ไปดู ซึ่งเป็นสิ่งที่บทเรียนที่ 35 บันทึกเป็น unknown

หมายเหตุเรื่อง decoder ในฐานะโปรแกรม Capstone 6.0.0-Alpha10 (2026-07-21) แก้ out-of-bounds read และ write ภายใต้ CVE-2026-55893 และ CVE-2026-55894 และ 5.0.9 (2026-05-28) backport การแก้ไข CVE มาให้ decoder อ่าน byte ที่มันไม่ได้เขียนเอง ขีดจำกัด 15 byte, การตรวจ truncation ใน `_Cursor.byte()` และการปฏิเสธที่จะเดา opcode ที่ไม่รู้จัก ช่วยป้องกัน `main.py` จาก input ที่มันไม่ได้ถูกสร้างมารองรับ

## สร้างมันขึ้นมา (Build It)

รันเดโม:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/main.py
npx tsx code/main.ts
```

Output เป็นรายงาน JSON หนึ่งชุด สำหรับแต่ละ fixture object จะแสดงว่าตรงกับ oracle หรือไม่ สำหรับแต่ละฟังก์ชันจะแสดงจำนวน instruction, block และ edge ภายใต้สามวิธี นอกจากนี้ยังแสดง block ที่เข้าถึงไม่ได้, indirect jump ที่ยังหา target ไม่ได้, back edge, immediate dominator และตารางทั้งหมด ท้ายสุดเป็นการเปรียบเทียบ trap

รูปแบบที่คาดหวัง:

```json
{
  "fixtures": {
    "ledger-x86_64-O0.o": {
      "oracle": "86/86 instructions agree with llvm-objdump",
      "functions": {
        "grade": {
          "range": "0x30-0xa6",
          "paddingBytes": 10,
          "linearSweep": {"instructions": 34, "blocks": 9, "edges": 7, "unreachableBlocks": ["0x76", "0x7f", "0x88", "0x91", "0xa6"], "...": "..."},
          "recursiveDescent": {"instructions": 25, "blocks": 3, "edges": 2, "unresolvedIndirectJumps": ["0x74"], "...": "..."},
          "recursiveDescentWithTables": {"instructions": 33, "blocks": 8, "edges": 11, "...": "..."},
          "tables": [{"kind": "jump-table", "table": ".rodata+0x0", "count": 5, "entries": ["0x91", "0x88", "0x7f", "0x76", "0x76"], "evidence": "relocation", "...": "..."}]
        }
      }
    }
  },
  "sweepTrap": {"...": "..."}
}
```

อ่าน `code/main.py` ตามลำดับนี้:

1. `ElfObject` อ่าน section header, symbol และ entry ของ `.rela.*` และ `symbolize()` ตั้งชื่อ address แบบเดียวกับที่ `llvm-objdump` ทำ
2. `Decoder.decode()` อ่าน prefix และ REX แล้ว dispatch ตาม opcode map แบบ one-byte หรือ two-byte
3. `_State.modrm()` อ่าน ModRM, SIB และ displacement และบันทึก offset ของฟิลด์ displacement
4. `resolve_reference()` ใช้ `S + A - P` กับ relocation บนฟิลด์ displacement หรือ immediate
5. `linear_sweep()` และ `recursive_descent()` เป็นสองวิธี โดยแต่ละวิธีบันทึกความล้มเหลวของตัวเองไว้
6. `recover_table()` และ `jump_table_resolver()` อ่านตารางผ่าน relocation หรือผ่าน byte ของมัน
7. `ControlFlowGraph` สร้าง leader, block และ edge ที่มี type และ `dominators()` เป็นอัลกอริทึมแบบ iterative
8. `analyze_function()` รันทุกวิธีบนหนึ่งฟังก์ชัน และ `compare_with_oracle()` ตรวจสอบ decoder

ยังมีอีกสองคำสั่ง `python3 code/main.py disasm FILE.o` พิมพ์ listing พร้อม target ของ relocation หลังทุก instruction ที่มี `python3 code/main.py cfg FILE.o FUNCTION` พิมพ์ผลวิเคราะห์ของหนึ่งฟังก์ชัน

## ใช้งานจริง (Use It)

ใช้ทั้งสามวิธีตามลำดับนี้กับ object ใหม่

1. รันการเปรียบเทียบกับ oracle ก่อน decoder ที่ไม่ตรงกับ `llvm-objdump` บน instruction ธรรมดามีบั๊ก และโครงสร้างทุกอย่างที่ตามมาจะรับบั๊กนั้นไปด้วย
2. รัน recursive descent จากทุก function symbol แล้วอ่าน `unresolved` แต่ละ entry คือ indirect jump หรือ call ที่คุณยังไม่มี target
3. สำหรับแต่ละ jump ที่ยังหา target ไม่ได้ ให้มองหา idiom ของตารางและ relocation ที่ชี้ไปที่มัน ถ้า idiom ไม่ตรง ให้อ่าน byte ก่อนหน้า jump แล้วจดสิ่งที่คุณเห็น บันทึกนั้นคือ unknown แรกในบทเรียนที่ 35
4. เปรียบเทียบ sweep กับ descent ทีละ byte byte ที่มีแต่ sweep อ้างว่าเป็นของตัวเองคือ padding หรือข้อมูล byte ที่ไม่มีวิธีใดอ้างถึงคือเข้าถึงไม่ได้ หรือเป็นของฟังก์ชันที่คุณยังหาไม่เจอ
5. สร้าง CFG จาก descent พร้อมตารางที่กู้ได้ แล้วอ่าน back edge แต่ละตัวคือลูปที่บทเรียนที่ 34 จะแปลงเป็น `while` หรือ `for`

เก็บไฟล์ข้อความ oracle ไว้คู่กับ object เมื่อคุณย้ายไปใช้คอมไพเลอร์เวอร์ชันใหม่ ให้จับข้อมูลใหม่อีกครั้ง เพราะ listing ที่เปลี่ยนไปคือ fixture ที่เปลี่ยนไป

## แล็บแบบโต้ตอบ (Interactive Lab)

### แล็บ A: ถอดรหัสบนกระดาษก่อน แล้วค่อยตรวจ

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow/code
python3 -q
```

รัน:

```python
from main import *
decode(bytes.fromhex("48 8d 0d 00 00 00 00"), 0).text
decode(bytes.fromhex("8d 44 08 fa"), 0).text
decode(bytes.fromhex("66 66 66 66 66 2e 0f 1f 84 00 00 00 00 00"), 0).length
```

จดสิ่งที่คุณคาดไว้ก่อนการเรียกแต่ละครั้ง จากนั้นลบ `48` ออกจากครั้งแรกแล้วดูขนาด operand ที่เปลี่ยนไป แล้วลอง `decode(bytes.fromhex("0f 0a"), 0)` และอ่าน `DecodeError`

### แล็บ B: relocation บน lea

```python
elf = load_fixture("ledger-x86_64-O0.o")
code = elf.section(".text").data
lea = decode(code, 0x66)
lea.displacement_offset
resolve_reference(elf, lea)
```

reference บอกว่า `.rodata+0x0` เปลี่ยน address เป็น `0x116` ใน `grade_label` แล้วอ่าน reference ใน `.data` จากนั้นถอดรหัส `callq` ที่ `0x10e` แล้ว resolve ฟิลด์ immediate มี `R_X86_64_PLT32 grade-0x4` และ target ที่ resolve ได้คือ `0x30` ซึ่งก็คือ `grade`

### แล็บ C: ดูสองวิธีที่ให้ผลไม่ตรงกัน

```python
trap = load_fixture("sweep-trap.o")
text = trap.section(".text").data
[i.text for i in linear_sweep(text, 0, 0x20).instructions]
[i.text for i in recursive_descent(text, [0], 0x20).sorted_instructions()]
```

นับ instruction ในแต่ละลิสต์ และหาตัวที่เริ่มที่ `0x13` จากนั้นเปลี่ยน byte สุดท้ายของตารางใน `sweep-trap.s` จาก `0x48` เป็น `0xe8` แล้ว build ใหม่ และรันทั้งสองวิธีอีกครั้ง ตอนนี้ sweep กลืน `addl` และ `retq` เข้าไปเป็น `callq` ที่มี target อยู่นอก section ฟังก์ชันดูเหมือนไม่มี return

### แล็บ D: หา dominator ด้วยมือ

```python
analysis = analyze_function(load_fixture("ledger-x86_64-O1.o"), "total")
analysis.cfg.edges
analysis.cfg.reverse_postorder()
analysis.cfg.dominators()
analysis.cfg.back_edges()
```

วาดทั้งห้า block บนกระดาษและคำนวณ dominator ก่อนดูผลลัพธ์ จากนั้นรันสี่บรรทัดเดียวกันบน `grade` ที่ `-O0` และอธิบายว่าทำไม `idom(0xa1)` จึงเป็น `0x30` ไม่ใช่ `0x62`
## ห้องทดลองปฏิบัติ (Practice Lab)

เพิ่มจุดเรียกใช้แบบอ้อมไปยัง fixture และขยายการวิเคราะห์

ข้อกำหนด:

- เขียนฟังก์ชัน C ที่เรียกผ่าน function pointer ซึ่งเลือกมาจากอาร์เรย์ขนาดเล็ก คอมไพล์ที่ `-O0` และ `-O1` และ commit ออบเจกต์พร้อมข้อความ `llvm-objdump` ของมัน
- ทำให้ decoder ให้ผลตรงกับ oracle บนทั้งสองออบเจกต์ เพิ่ม opcode เฉพาะเมื่อคำสั่งใน fixture ต้องใช้เท่านั้น
- ขยาย `recursive_descent()` ให้การเรียกแบบ indirect บันทึกจุดเรียกใช้ลงใน `calls` โดยมี `None` เป็นเป้าหมาย และทำงานต่อหลังจากนั้น
- เขียน resolver ที่อ่านอาร์เรย์ function pointer ผ่าน relocation ของมัน และรายงานผู้ถูกเรียกที่เป็นไปได้
- เพิ่มเซ็ตของผู้ถูกเรียกลงในรายงานฟังก์ชันเป็น `indirectCalls` พร้อมชนิดของหลักฐานสำหรับแต่ละเป้าหมาย
- เขียนเทสต์ที่ล้มเหลวเมื่อ resolver คืนเป้าหมายที่ไม่ใช่ function symbol

ความสำเร็จคือ `python3 code/main.py cfg` ระบุผู้ถูกเรียกที่เป็นไปได้ทุกราย พร้อม relocation ที่พิสูจน์แต่ละราย และการเปรียบเทียบกับ oracle ยังผ่านบนทุกออบเจกต์

## ห้องทดลองแบบให้คะแนน (Graded Lab)

มีคำถามห้าข้อเกี่ยวกับ fixture ของบทเรียนนี้ ค้นหาคำตอบของแต่ละข้อด้วยโค้ดที่คุณเขียน แล้วเขียนลงใน `code/lab_answers.json` เขียนตัวเลขเป็นตัวเลข หรือเป็นสตริงเลขฐานสิบหก เช่น `"0x40"` และเขียนรายการเป็น JSON list

1. `t1`: จำนวนคำสั่งที่ recursive descent decode ได้ในเกรดที่ -O1
2. `t2`: จำนวน basic block ทั้งหมดที่ -O1
3. `t3`: ที่อยู่ของ loop header ทั้งหมดที่ -O1 เป็นเลขฐานสิบหก
4. `t4`: ใน sweep-trap.o ที่อยู่ที่คำสั่ง linear sweep ซึ่งครอบคลุม 0x14 เริ่มต้น เป็นเลขฐานสิบหก
5. `t5`: จำนวนรายการใน jump table ของเกรดที่ -O0

ตรวจคำตอบของคุณ:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/lab.py
npx tsx code/lab.ts
```

checker คำนวณค่าที่คาดหวังของแต่ละข้อจาก `code/main.py` บน fixture ที่ commit ไว้ มันพิมพ์ `PASS`, `FAIL` หรือ `TODO` สำหรับแต่ละงาน พร้อมคะแนน และจะออกด้วยค่า 0 ก็ต่อเมื่อทั้งห้าข้อผ่าน `python3 code/lab.py my-answers.json` ตรวจไฟล์อื่น ส่วน `code/tests/test_lab.py` พิสูจน์ว่า checker ยอมรับคำตอบที่ถูกและปฏิเสธคำตอบที่ผิด

### ดูการทำงาน

เครื่อง [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler?program=trap&sweep=linear) ใช้บทเรียนนี้เป็นแท่น decode และบอร์ด block ลิงก์นี้เปิด `sweep-trap.o` ด้วย linear sweep แท่นแสดงไบต์ข้อมูลสี่ไบต์ที่ถูก decode เป็นโค้ด และหมุดปักที่ jump target ที่ `0x14` ภายใน `addq` ที่ `0x13` ลองสลับ decoder ไปเป็น recursive descent เพื่อดูว่าการ jump ข้ามข้อมูลไป

## ผลงานของบทเรียน (Lesson Artifact)

บทเรียนนี้มี `outputs/skill-disassembly-and-control-flow.md` ใช้มันเพื่อเปลี่ยนออบเจกต์และชื่อฟังก์ชันให้เป็น listing ที่ตรวจสอบแล้ว, block, typed edge, dominator และ transfer ที่ยังไม่ถูก resolve ทุกตัว การวิเคราะห์ต้องมีการเปรียบเทียบกับ oracle, การ disassemble ทั้งสองวิธี, การนับไบต์, หลักฐานจาก relocation สำหรับทุกตารางที่กู้คืนมา และคำอธิบายว่าอะไรยังคงไม่รู้

## ตรวจสอบผล (Verify It)

รัน demo และชุดเทสต์ที่กำหนดผลแน่นอน:

```bash
cd phases/13-tools-and-protocols/33-disassembly-and-control-flow
python3 code/main.py
npx tsx code/main.ts
python3 code/tests/test_main.py
```

การตรวจสอบควรพิสูจน์ได้ว่า:

- decoder ให้ผลตรงกับ `llvm-objdump -d` บนคำสั่งทั้ง 237 คำสั่งของออบเจกต์ fixture สี่ตัว
- REX.W เลือก operand ขนาด 64 บิต และ REX.R กับ REX.B ขยายฟิลด์ register
- ModRM และ SIB แสดง memory operand แบบ AT&T รวมถึง scale, index และ displacement แบบมีเครื่องหมาย
- displacement แบบ RIP-relative ถูกบันทึกพร้อม field offset ภายในคำสั่ง
- legacy prefix ที่ซ้ำกันและ segment override ถูก decode เหมือน oracle
- prefix `66` ที่บังคับใช้เลือก opcode ของ SSE และทำให้ register ยังคงเป็น 32 บิต
- immediate ขนาด 8 บิตถูก sign-extend สำหรับการคำนวณเลขคณิต และไม่มีเครื่องหมายสำหรับจำนวน shift
- คำสั่งที่ยาวเกิน 15 ไบต์, คำสั่งที่ถูกตัดทอน และ opcode ที่ไม่รู้จัก ทำให้เกิด `DecodeError`
- `R_X86_64_PC32` บน `lea` resolve ไปยังตาราง และ `R_X86_64_PLT32` บน `call` resolve ไปยัง callee
- sweep decode trap table เป็นโค้ด และไม่มีคำสั่งที่ jump target
- descent ไม่อ้างว่าตารางหรือ padding เป็นของตน และอ่าน `addl $0x1, %eax` ที่ target
- `llvm-objdump` ทำผิดพลาดแบบเดียวกับ sweep บน trap
- entry ที่อยู่ภายในคำสั่งถูกบันทึกเป็น conflict
- indirect jump ที่ยังไม่ถูก resolve หยุดการ descent และถูกแสดงรายการ
- `total` ที่ `-O1` มีห้า block, typed edge ห้าเส้น, back edge หนึ่งเส้น และ immediate dominator ตามที่คาด
- กราฟ diamond ที่สร้างด้วยมือพร้อม loop ให้ dominator ตามที่อัลกอริทึมนิยาม
- `total` ที่ `-O2` มีสอง loop
- `grade` ที่ `-O0` ให้ jump table ห้า entry จาก `.rela.rodata` พร้อม target `0x91, 0x88, 0x7f, 0x76, 0x76`
- เมื่อไม่มีตาราง `grade` ที่ `-O0` มีสาม block และ indirect jump หนึ่งตัวที่ยังไม่ถูก resolve
- `grade` ที่ `-O1` และ `-O2` เป็นตารางค่า `[1, 2, 3, 4, 4]` โดยไม่มี indirect jump
- `grade_label` ที่ `-O2` อ่านตาราง string แบบ relative ผ่านห้า relocation
- ภาพแบบโต้ตอบฝังข้อมูลชุดเดียวกับที่การวิเคราะห์สร้างขึ้น

## รูปแบบความล้มเหลวในโปรดักชัน (Production Failure Modes)

| ความล้มเหลว | สิ่งที่เครื่องมือที่อ่อนแอรายงาน | สิ่งที่การวิเคราะห์ต้องพิสูจน์ |
|---|---|---|
| ข้อมูลอยู่ภายใน `.text` | listing ที่ดูสมเหตุสมผลโดยทุกไบต์ถูก decode | การ descent ไม่อ้างไบต์ข้อมูลใดเลย และ jump target เริ่มต้นคำสั่ง |
| Padding หลัง return ตัวสุดท้าย | คำสั่ง `nopw` ที่ท้ายฟังก์ชัน | ไบต์เหล่านั้นเข้าถึงไม่ได้จาก entry |
| Indirect jump ผ่านตาราง | "jmp rax" และ block ที่ตายแล้วสี่ block | ที่อยู่ตารางจาก relocation `lea`, จำนวน entry จาก bounds check, target จาก `.rela.rodata` |
| switch ที่ถูกแปลงเป็นตารางค่า | "a jump table with a relocation" | การโหลด `movl` จาก `.rodata+0x14`, สามบล็อก, ไม่มีการ transfer แบบ indirect |
| การเรียกด้วย displacement เป็นศูนย์ | `callq 0x113`, คำสั่งถัดไป | `R_X86_64_PLT32 grade-0x4` resolve ไปยัง `0x30` |
| Decoder เดาเมื่อเจอ opcode ที่ไม่รู้จัก | mnemonic ที่ดูถูกต้อง | `DecodeError` พร้อมที่อยู่ และ sweep บันทึกไบต์นั้น |
| คำสั่งยาวกว่า 15 ไบต์ | "คำสั่ง" ที่ยาวมาก | cursor ยกข้อผิดพลาดก่อนอ่านไบต์ที่ 16 |
| การ branch เข้ากลางคำสั่ง | listing สองชุดที่ซ้อนทับกัน | record ของ conflict พร้อมที่อยู่ทั้งสอง |
| loop ที่ถูกรายงานเป็นโค้ดเส้นตรง | ไม่มี `while` ใน pseudocode | back edge ที่ target dominate source |
| oracle ที่จับจากคอมไพเลอร์ต่างตัว | เทสต์ผ่านบนข้อความที่เก่าแล้ว | README ของ fixture ระบุคอมไพเลอร์และคำสั่งที่แน่นอน |

## กฎในการปฏิบัติงาน (Operational Rule)

decode เทียบกับ oracle, เดินตาม control flow จาก entry ที่รู้จัก และอธิบายทุกไบต์ว่าเป็นส่วนที่อ้างได้, padding, ข้อมูล หรือเข้าถึงไม่ได้ กู้คืน target ของ indirect แต่ละตัวจาก relocation หรือจากตารางที่ชี้กลับไปได้ ส่วนที่เหลือบันทึกเป็นไม่รู้ พร้อมที่อยู่

## อ่านเพิ่มเติม (Further Reading)

- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 2, Chapter 2: Instruction Format](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [AMD64 Architecture Programmer's Manual Volume 3, Chapter 1: Instruction Encoding](https://docs.amd.com/v/u/en-US/24594_3.38_APM_Vol3_PUB)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, Table 4.9: Relocation Types](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Schwarz, Debray, Andrews, "Disassembly of Executable Code Revisited" (WCRE 2002)](https://www2.cs.arizona.edu/~debray/Publications/disasm.pdf)
- [Andriesse et al., "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse)
- [Allen, "Control Flow Analysis" (1970)](https://doi.org/10.1145/800028.808479)
- [Cooper, Harvey, Kennedy, "A Simple, Fast Dominance Algorithm" (2001)](https://www.cs.tufts.edu/~nr/cs257/archive/keith-cooper/dom14.pdf)
- [Lengauer, Tarjan, "A fast algorithm for finding dominators in a flowgraph" (1979)](https://doi.org/10.1145/357062.357071)
- [Capstone 6.0.0-Alpha10 release notes](https://github.com/capstone-engine/capstone/releases/tag/6.0.0-Alpha10)
- rea 6.5.0 source at tag `3b79af2` ที่บทเรียนนี้อธิบาย: `README.md`, `docs/ghidra-provider.md`, `docs/ghidra-dos.md`, `docs/reverse-engineering-tools.md`, `bridge/ghidra/ReaGhidraBridge.java`, `src/contracts/officialToolContracts.ts`, `src/ghidra/GhidraAnalysisProfile.ts`.
