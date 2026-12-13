# การกู้คืนข้อมูลและชนิดข้อมูล: struct, array, C++ object และ DWARF (Recovering Data and Types: Structs, Arrays, C++ Objects, and DWARF)

> เดคอมไพเลอร์จะแสดง `a->balance` เมื่อมี type table และแสดง `*(int *)(param_1 + 4)` เมื่อไม่มี บทเรียนนี้สร้างตารางจากการเข้าถึงหน่วยความจำ อ่านตารางจริงจาก DWARF 5 และแสดงให้เห็นว่าทั้งสองตรงกันตรงไหน

**Type:** Build
**Languages:** Python, TypeScript, C, C++, x86-64 assembly
**Prerequisites:** Phase 13 · 33 (disassembly and control flow), Phase 13 · 34 (lifting to pseudocode)
**Time:** ~140 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อ่านการเข้าถึง member ของ struct เป็น base register บวก displacement และอ่านการเข้าถึง array เป็น base บวก index คูณ stride ตามกฎการระบุแอดเดรสใน Intel SDM
- ใช้กฎการจัดแนว (alignment) ของ System V ด้วยมือกับ `struct account` และอธิบาย padding byte แต่ละตัว
- สร้าง type-recovery pass ที่แปลงการเข้าถึงในลิสติงให้เป็น field offset, ความกว้าง, ชนิด, stride และขนาด พร้อมหลักฐานของแต่ละค่า
- เขียน DWARF 5 reader สำหรับ `.debug_info`, `.debug_abbrev`, `.debug_str_offsets` และ `.debug_addr` ของ relocatable object และตรวจสอบกับ `llvm-dwarfdump`
- เปรียบเทียบ layout ที่กู้คืนได้กับ layout ใน DWARF และระบุทุกความต่างว่าเป็นหลักฐานที่ขาดหาย, การเข้าถึงที่ถูกรวมกัน หรือชนิดที่พิสูจน์ไม่ได้
- อ่าน vtable, typeinfo และ mangled name ของ Itanium C++ จาก relocation และหา slot ของการเรียกฟังก์ชัน virtual

## ปัญหา (The Problem)

คุณคอมไพล์ `account.c` โดยไม่ใช้ `-g` แล้วถาม agent ว่า `bump` ทำอะไร agent ส่ง object ไปให้ Ghidra 12.1.4 และได้ผลลัพธ์นี้กลับมา:

```c
void bump(long param_1,int param_2)
{
  *(int *)(param_1 + 4) = param_2 + *(int *)(param_1 + 4);
  return;
}
```

ซอร์สเดียวกันที่คอมไพล์ด้วย `-g` ให้ผลจากเดคอมไพเลอร์ตัวเดียวกันนี้:

```c
int bump(account *a,int by)
{
  a->balance = by + a->balance;
  return a->balance;
}
```

คำสั่งในสอง object เหมือนกันทุกประการ ความต่างอยู่ที่ type table เมื่อมี table เดคอมไพเลอร์รู้ว่าพารามิเตอร์ตัวแรกเป็นพอยน์เตอร์ชี้ไปยัง structure ขนาด 32 byte ซึ่ง field ที่ offset 4 เป็น `int` ขนาด 4 byte ชื่อ `balance` ถ้าไม่มี table เดคอมไพเลอร์รู้เพียงว่ามีค่าขนาด 8 byte ถูกส่งเข้ามาใน `%rdi` และมีการอ่านกับเขียน 4 byte ที่ `+4`

ทุกส่วนของ table นั้นมีที่มา offset 4 มาจาก byte displacement ของ `addl 0x4(%rax), %ecx` ความกว้าง 4 มาจาก suffix `l` ชื่อมาจาก entry `DW_TAG_member` ใน `.debug_info` บทเรียนนี้สร้างทั้งสองส่วน ได้แก่ pass ที่กู้คืนสิ่งที่คำสั่งพิสูจน์ได้ และ reader ที่ถอดรหัสสิ่งที่คอมไพเลอร์บันทึกไว้ ช่องว่างระหว่างทั้งสองคือราคาของการมีชื่อชนิดข้อมูล

```figure
re-41-struct-recovery
```

## การเข้าถึง member คือ displacement (A Member Access Is a Displacement)

Intel SDM Volume 1 หัวข้อ 3.7.5 นิยาม effective address เป็น `Offset = Base + (Index * Scale) + Displacement` โดยมี scale เป็น 1, 2, 4 หรือ 8 และ displacement ขนาด 8, 16 หรือ 32 บิต หัวข้อ 3.7.5.1 เพิ่มรูปแบบ 64-bit mode `RIP + Displacement` การเข้าถึง member ของ struct ใช้รูปแบบแรกโดยไม่มี index: base register เก็บแอดเดรสของ object และ displacement คือ offset ของ member การเข้าถึง array จะเพิ่มส่วน index และ scale หรือการคูณแยกต่างหากจะบรรจุขนาดของ element

ยกตัวอย่าง `bump` ที่ `-O0` ลิสติงจาก `llvm-objdump -d -r` แสดงว่า:

```text
       4: 48 89 7d f8                  	movq	%rdi, -0x8(%rbp)
       e: 48 8b 45 f8                  	movq	-0x8(%rbp), %rax
      12: 03 48 04                     	addl	0x4(%rax), %ecx
      15: 89 48 04                     	movl	%ecx, 0x4(%rax)
```

ถอดรหัส `03 48 04` ด้วยกฎจากบทที่ 33 `03` คือ `ADD r32, r/m32` ModRM `48` คือ `01 001 000`: `mod = 01` หมายถึง memory operand ที่มี displacement 8 บิต, `reg = 001` คือ `%ecx`, `r/m = 000` คือ `%rax` byte displacement คือ `04` คำสั่งนี้อ่าน 4 byte ที่ `%rax + 4` และบวกเข้าไปใน `%ecx` suffix `l` ที่ `llvm-objdump` แสดงคือขนาดของ operand ดังนั้น field นี้กว้าง 4 byte `%rax` มาจาก frame slot ที่ `-0x8(%rbp)` ซึ่งรับ `%rdi` ซึ่งเป็น argument จำนวนเต็มตัวแรกตาม calling convention ของ System V ข้อเท็จจริงสามข้อตามมาจากตรงนี้: พารามิเตอร์ตัวแรกเป็นพอยน์เตอร์ object ที่มันชี้ไปมี field ขนาด 4 byte ที่ offset 4 และ `bump` อ่านกับเขียน field นั้น

ไม่มีอะไรในไบต์เหล่านี้บอกว่า `int`, `balance` หรือ `struct account` ไม่มีอะไรบอกว่า object มีขนาดเท่าไร 28 byte ที่เหลือของ struct มองไม่เห็นสำหรับ `bump`

## กฎ layout ของ System V (The System V Layout Rules)

x86-64 psABI หัวข้อ 3.1.2 ให้กฎสามข้อสำหรับ aggregate ข้อความต้นฉบับว่า "Structures and unions assume the alignment of their most strictly aligned component. Each member is assigned to the lowest available offset with the appropriate alignment. The size of any object is always a multiple of the object's alignment." แปลเป็นไทยได้ว่า โครงสร้างและ union มี alignment เท่ากับ component ที่ต้องการ alignment เข้มงวดที่สุด แต่ละ member ถูกวางที่ offset ต่ำสุดที่ว่างและมี alignment เหมาะสม ขนาดของ object ใด ๆ จะเป็นจำนวนเท่าของ alignment ของ object นั้นเสมอ รูปที่ 3.1 ของเอกสารเดียวกันให้ขนาดและ alignment ของ scalar: `char` 1 และ 1, `short` 2 และ 2, `int` 4 และ 4, `double` 8 และ 8, พอยน์เตอร์ใด ๆ 8 และ 8

ใช้กฎกับ struct ใน `account.c`:

```c
struct account {
    char kind;
    int balance;
    short code;
    double rate;
    const char *label;
};
```

| Member | ขนาด | Alignment | offset ต่ำสุดที่พอดี | Padding ก่อนหน้า |
|---|---|---|---|---|
| `kind` | 1 | 1 | 0 | 0 |
| `balance` | 4 | 4 | 4 | 3 (byte 1 ถึง 3) |
| `code` | 2 | 2 | 8 | 0 |
| `rate` | 8 | 8 | 16 | 6 (byte 10 ถึง 15) |
| `label` | 8 | 8 | 24 | 0 |

member ตัวสุดท้ายจบที่ 32 alignment ที่เข้มงวดที่สุดคือ 8 และ 32 หารด้วย 8 ลงตัว ขนาดจึงเป็น 32 โดยไม่มี tail padding จาก 32 byte มี 9 byte ที่เป็น padding และ psABI ระบุว่า "The contents of any padding is undefined" หรือเนื้อหาของ padding ใด ๆ ไม่ได้ถูกกำหนดไว้

ลำดับของ member เป็นตัวกำหนดขนาด member ชุดเดียวกันห้าตัวเรียงตามลำดับ `double, pointer, int, short, char` จะอยู่ที่ offset 0, 8, 16, 20, 22 และจบที่ 23 ซึ่งปัดขึ้นเป็น 24 `sysv_layout()` ใน `code/main.py` ใช้กฎทั้งสามข้อและให้ผลทั้งสองค่า โมดูล `ctypes` ของ Python ใช้กฎเดียวกันผ่าน convention ของ host compiler และ `ctypes.sizeof`, `ctypes.alignment` และ `.offset` ของแต่ละ field ให้ค่า 32, 8 และ `0, 4, 8, 16, 24` สำหรับ struct เดียวกัน โปรแกรมเองจะพิมพ์ค่าชุดที่สามเมื่อคุณ build และรันบนเครื่องนี้:

```text
sizeof 32 align 8
kind 0 balance 4 code 8 rate 16 label 24
sum 315 tag -3 projected 318.75 label_length 7
```

การ build แบบ native นั้นเป็น arm64 Arm AAPCS64 ระบุกฎ aggregate เดียวกันในหัวข้อ 5.10.1 และเอกสาร arm64 ของ Apple ก็คงขนาด scalar ทั้งห้าไว้เหมือนเดิม ตัวเลขจึงตรงกันสำหรับทั้งสอง target ไฟล์ x86-64 ของบทเรียนนี้คอมไพล์ด้วย `-target x86_64-unknown-linux-gnu` เพื่อให้ ELF reader จากบทที่ 33 และ DWARF reader ด้านล่างทำงานกับไฟล์เหล่านั้นได้

## อ่านส่วนที่เหลือของ struct ด้วยมือ (Read the Rest of the Struct by Hand)

`bump` เห็น field เดียว อีกสี่ฟังก์ชันใน `account.c` เห็นส่วนที่เหลือ และแต่ละตัวแสดงรูปแบบคำสั่งต่างกัน แอดเดรสทั้งหมดด้านล่างมาจาก `account-x86_64-O0-g.objdump.txt`

`sum_balances` ทำ index ไปยัง array ของ struct:

```text
      51: 48 8b 45 f8                  	movq	-0x8(%rbp), %rax
      55: 48 63 4d ec                  	movslq	-0x14(%rbp), %rcx
      59: 48 c1 e1 05                  	shlq	$0x5, %rcx
      5d: 48 01 c8                     	addq	%rcx, %rax
      60: 8b 40 04                     	movl	0x4(%rax), %eax
```

`%rax` คือ `list`, `%rcx` คือ `i` ที่ sign-extend เป็น 64 บิต และ `shlq $0x5` คูณด้วย 32 หลังจาก `addq` `%rax` คือ `list + 32 * i` และคำสั่ง load อ่าน 4 byte ที่ offset 4 ของ element `i` ค่า shift count เป็นจุดเดียวในอ็อบเจกต์นี้ที่ขนาดของ struct ปรากฏเป็นตัวเลข ลูปที่มีคำสั่งเหล่านี้วนตั้งแต่ `0x49` ถึง `jmp 0x49` ที่ `0x72`

`tag` อ่าน field แคบสองตัว:

```text
      8c: 0f be 00                     	movsbl	(%rax), %eax
      98: 0f bf 48 08                  	movswl	0x8(%rax), %ecx
```

`movsbl` โหลด 1 byte ที่ offset 0 และ sign-extend ดังนั้น field ที่ 0 เป็นจำนวนเต็มมีเครื่องหมายขนาด 1 byte `movswl` โหลด 2 byte ที่ offset 8 พร้อม sign extension ดังนั้น field ที่ 8 เป็นจำนวนเต็มมีเครื่องหมายขนาด 2 byte ที่ `-O1` การเข้าถึงแรกกลายเป็น `cmpb $0x6c, (%rdi)` ซึ่งยังบอกว่าเป็น 1 byte ที่ offset 0 แต่ไม่บอกเรื่องเครื่องหมาย

`projected` อ่าน float:

```text
      cc: f2 0f 2a 40 04               	cvtsi2sdl	0x4(%rax), %xmm0
      d5: f2 0f 59 40 10               	mulsd	0x10(%rax), %xmm0
```

`cvtsi2sdl` แปลงจำนวนเต็ม 32 บิตมีเครื่องหมายจาก memory เป็น double ซึ่งยืนยันว่า offset 4 เก็บจำนวนเต็มมีเครื่องหมายขนาด 4 byte `mulsd` คูณด้วย double จาก memory ดังนั้น offset 16 เก็บค่า floating-point ขนาด 8 byte

`label_length` อ่านพอยน์เตอร์แล้วตามไปอ่านค่าที่มันชี้:

```text
      f3: 48 8b 40 18                  	movq	0x18(%rax), %rax
      f7: 48 63 4d f4                  	movslq	-0xc(%rbp), %rcx
      fb: 80 3c 08 00                  	cmpb	$0x0, (%rax,%rcx)
```

`movq` อ่าน 8 byte ที่ offset 24 เมื่อดูเดี่ยว ๆ นั่นคือจำนวนเต็มขนาด 8 byte หรือพอยน์เตอร์ `cmpb` ใช้ค่าที่โหลดมาเป็น base ของ memory operand ค่าที่ถูกใช้เป็นแอดเดรสคือพอยน์เตอร์ `cmpb` อ่าน 1 byte ที่ index `%rcx` จากมัน และที่ `-O1` พอยน์เตอร์ถูกเลื่อนด้วย `leaq 0x1(%rcx), %rcx` ภายในลูป ดังนั้น element ที่มันชี้ห่างกัน 1 byte

รวมฟังก์ชันทั้งห้าเข้าด้วยกันแล้ว struct คือ `{ i8 at 0, i32 at 4, i16 at 8, f64 at 16, pointer at 24 }` โดยมี stride 32 ช่องว่างที่ 1 ถึง 3 และ 10 ถึง 15 ตรงกับ padding ที่กฎของ psABI ทำนายไว้พอดี สิ่งที่คำสั่งไม่ได้บอกคือ ชื่อ member, ว่าพอยน์เตอร์เป็น `const char *`, ชนิดที่ประกาศไว้ของ signed byte ที่ 0 ซึ่งซอร์สเขียนเป็น `char` และว่าทั้งห้าฟังก์ชันรับ type เดียวกัน ข้อสุดท้ายมาจาก `main` ที่ส่ง frame object ตัวเดียวให้ทั้งห้าฟังก์ชัน ที่ `-O0` call site ทำให้เห็นสิ่งนี้ชัด: `leaq -0x70(%rbp), %rdi` ตามด้วย `addq $0x20, %rdi` ก่อน `callq bump` และ `addq $0x40, %rdi` ก่อน `callq tag` offset 0, `0x20` และ `0x40` คือสาม element ของ array เดียวกัน และผลรวม `memcpy` ของ `0x60` byte ที่เติม array นั้นคือ 96 byte ซึ่งเป็นสาม element ขนาด 32
## ขั้นตอนการไล่ดู (The Pass)

`trace_function()` ใน `code/main.py` ไล่ดูคำสั่งของฟังก์ชันหนึ่งตามลำดับ address และเก็บ abstract state ขนาดเล็กไว้หนึ่งชุด holder คือ register ขนาด 64 บิต หรือ frame slot เช่น `-0x8(%rbp)` โดยแต่ละ holder มีค่าได้หนึ่งในสามแบบ `Pointer` คือ root บวก constant offset บวกเซ็ตของ stride โดย stride บันทึกว่ามีการบวกพหุคูณที่ไม่ทราบค่าของจำนวนไบต์นั้นเข้าไป `Index` คือจำนวนเต็มที่ไม่ทราบค่า แต่เป็นพหุคูณของ scale ค่าอื่นนอกจากนี้คือไม่มีค่า

state เริ่มต้นด้วย argument register ทั้งหกตัวของ System V ที่ถือค่า `Pointer("param0", 0)` ถึง `Pointer("param5", 0)` จากนั้นแต่ละคำสั่งจะใช้กฎหนึ่งข้อ:

- `movq` ระหว่าง register ขนาด 64 บิตกับ frame slot จะคัดลอกค่า ส่วนการเขียนขนาด 32 บิตหรือแคบกว่าลงใน register จะทำให้ register นั้นกลายเป็น `Index` ที่มี scale เท่ากับ 1
- `leaq` ที่มี pointer เป็น base จะให้ pointer ที่มี displacement บวกเข้าไป และถ้ามี index register จะบวก `scale * index_scale` เข้าไปใน strides `leaq` ที่มี base เป็น `%rbp` หรือ `%rsp` จะระบุ frame object ซึ่งเป็นวิธีที่ `main` ส่ง `rows` ไปให้
- `shlq $n` บน `Index` จะคูณ scale ของมันด้วย `2^n` และ `imulq $k` คูณด้วย `k`
- `addq` ของ pointer กับ index จะคง pointer ไว้และบวก index scale เข้าไปใน strides `addq $k` ที่ทำกับ pointer จะเลื่อน offset ของมัน และยังถูกบันทึกเป็นการเพิ่มค่าของ register นั้นด้วย
- การเรียกฟังก์ชัน (call) จะทำให้ caller-saved register ทั้งหมดกลายเป็นไม่ทราบค่า และ argument register ที่ถือ pointer จะถูกบันทึกเป็น call site
- memory operand ใดก็ตามที่ base register ถือ pointer จะกลายเป็น `Access` ที่มี root และ offset ของ pointer นั้น พร้อมความกว้างและชนิดจาก mnemonic และ store flag

ความกว้างและชนิดมาจาก mnemonic เพียงอย่างเดียว `access_width()` map คำต่อท้าย `b` `w` `l` และ `q` ไปเป็น 1, 2, 4 และ 8 ไบต์ `movsbl` และ `movswl` เป็น signed narrow load `movzbl` เป็น unsigned คำสั่ง scalar SSE `sd` และ `ss` เป็น float ขนาด 8 ไบต์และ 4 ไบต์ `cvtsi2sdl` เป็นแหล่งข้อมูลจำนวนเต็มแบบ signed ขนาด 4 ไบต์ และกลุ่ม `movaps` ขนาด 16 ไบต์เป็น vector `leaq` และรูปแบบ `nop` ไม่ถือเป็นการเข้าถึงหน่วยความจำ

```python
if memory.base in FRAME_REGISTERS:
    return Pointer(f"frame({memory.base}{format_signed(memory.displacement) if memory.displacement else ''})", 0)
base = env.get(memory.base)
if not isinstance(base, Pointer):
    return Unknown
strides = set(base.strides)
if memory.index is not None:
    index_value = env.get(memory.index)
    strides.add((index_value.scale if isinstance(index_value, Index) else 1) * memory.scale)
return Pointer(base.root, base.offset + memory.displacement, frozenset(strides), base.origin)
```

การ load ขนาด 8 ไบต์ผ่าน pointer จะให้ pointer ใหม่ที่ root ระบุฟิลด์ซึ่งมันมาจาก เช่น `param0->0x18` เมื่อค่านั้นถูกนำไปใช้เป็น base ภายหลัง หรือถูกเลื่อนด้วย `leaq` ฟิลด์ที่มันมาจากจะถูกทำเครื่องหมายเป็น proven pointer นี่คือกฎที่เปลี่ยน offset 24 จาก "8 ไบต์" ให้เป็น "pointer"

### หลักฐานของ stride สี่ชนิด

`infer_layout()` รวมการเข้าถึงของทุก witness function และเก็บ stride จากแหล่งที่มาสี่แหล่ง พร้อมคำสั่งที่สร้างแต่ละแหล่ง

| ชนิด | มาจากไหน | build ที่แสดงให้เห็น |
|---|---|---|
| `scale` | `Index` ที่มี scale มากกว่า 1 ไปถึง pointer โดยมาจาก `shlq $0x5` หรือ `imulq` | `-O0`, `shlq $0x5, %rcx` ที่ `0x59` |
| `loop-step` | การเพิ่มค่า 64 บิตของ base หรือ index register ภายใน loop ที่มีการเข้าถึงนั้นอยู่ด้วย | `-O1`, `addq $0x20, %rdx` ที่ `0x24` |
| `offset-delta` | การเข้าถึงที่มีความกว้างเท่ากันผ่าน base register เดียวภายใน loop เดียว โดย offset ห่างกันเป็นค่าคงที่ | `-O2`, load แปดตัวที่ห่างกัน 32 |
| `call-site` | offset ที่ frame object หนึ่งถูกส่งให้ witness function | `-O0`, `main` ส่ง `rows`, `rows+0x20`, `rows+0x40` |

loop คือ backward `jmp` หรือ conditional branch และการเพิ่มค่าจะนับก็ต่อเมื่อช่วงของ loop มีทั้งการเพิ่มค่าและการเข้าถึงนั้นอยู่ด้วยกัน กฎนี้ตัด `addl $0x1, %eax` ที่เลื่อน `i` ที่ `-O0` ออกไป เพราะเป็นการบวกขนาด 32 บิต และเพราะการเข้าถึงนั้นไม่ได้ผ่าน `%eax` stride สุดท้ายคือ greatest common divisor ของทุกค่าที่พบ ขนาดจะเท่ากับ stride เมื่อ stride มีค่ามากกว่าหรือเท่ากับจุดสิ้นสุดของฟิลด์สุดท้าย

### loop ที่ทำ vectorize ที่ -O2

ที่ `-O2` clang ทำ vectorize `sum_balances` เนื้อหาของ loop ตั้งแต่ `0x50` ถึง `0xaa` อ่านข้อมูลแปดองค์ประกอบต่อรอบ:

```text
      3b: 48 8d 87 e4 00 00 00         	leaq	0xe4(%rdi), %rax
      50: 66 0f 6e 50 80               	movd	-0x80(%rax), %xmm2
      55: 66 0f 6e 98 60 ff ff ff      	movd	-0xa0(%rax), %xmm3
      61: 66 0f 6e 90 40 ff ff ff      	movd	-0xc0(%rax), %xmm2
      69: 66 0f 6e a0 20 ff ff ff      	movd	-0xe0(%rax), %xmm4
      7d: 66 0f 6e 10                  	movd	(%rax), %xmm2
      81: 66 0f 6e 58 e0               	movd	-0x20(%rax), %xmm3
      8a: 66 0f 6e 50 c0               	movd	-0x40(%rax), %xmm2
      8f: 66 0f 6e 60 a0               	movd	-0x60(%rax), %xmm4
      a0: 48 05 00 01 00 00            	addq	$0x100, %rax
      aa: 75 a4                        	jne	0x50 <sum_balances+0x40>
```

`%rax` เริ่มที่ `list + 0xe4` displacement ทั้งแปดตัววาง load ที่ offset `0x04, 0x24, 0x44, 0x64, 0x84, 0xa4, 0xc4, 0xe4` จาก `list` ซึ่งได้แก่ `4, 36, 68, 100, 132, 164, 196, 228` ค่าการเพิ่มคือ `0x100` ซึ่งเท่ากับ 256 การไล่ดูที่บันทึก offset ตามที่เห็นจะรายงานแปดฟิลด์และ struct ขนาดอย่างน้อย 232 ไบต์ listing นั้นถูกต้อง แต่ข้อสรุปผิด

`fold_unrolled()` ใช้กฎหนึ่งข้อ ภายใน loop เดียว ให้เอาการเข้าถึงที่มีความกว้างเท่ากันผ่าน base register หนึ่งตัว offset ของมันห่างกัน `d` ในที่นี้คือ 32 ถ้า loop step เป็น `k * d` และมี offset ที่แตกต่างกันพอดี `k` ตัว แสดงว่า loop ถูก unroll `k` ครั้ง และทุกการเข้าถึงคือการเข้าถึง element เดียวกันที่ offset `(offset - lowest) mod d` ในที่นี้คือ `256 = 8 * 32` โดยมี offset แปดตัว ดังนั้น load ทั้งแปดตัวจึงรวมไปที่ offset 4 และหลักฐาน stride บันทึก `offset-delta 32`, `unrolled 32` และ `loop-step 256` scalar remainder loop ที่ `0xe0` บวก `scale 32` จาก `shlq $0x5, %rdx` และ `loop-step 32` จาก `addq $0x20, %rdx` greatest common divisor ของค่าทั้งห้าคือ 32

ภาพประกอบมีปุ่มที่ปิดการ folding ได้ เมื่อปิดไว้ build `-O2` จะแสดงเจ็ดฟิลด์หลังไบต์ที่ 32 และไม่มีขนาด สถานะนี้คือสิ่งที่ผู้อ่านจะเห็นหากเชื่อ displacement โดยไม่ดู loop
## DWARF 5 จากไบต์ (DWARF 5 From the Bytes)

บิลด์ `-g` ของ `account.c` มีเซกชัน debug แปดเซกชัน `.debug_info` มีขนาด 493 ไบต์ `.debug_abbrev` 179 ไบต์ `.debug_str` 230 ไบต์ `.debug_str_offsets` 124 ไบต์ `.debug_addr` 112 ไบต์ `.debug_line` 312 ไบต์ `.debug_line_str` 12 ไบต์ และ `.debug_frame` 264 ไบต์ ส่วนนำของมาตรฐาน DWARF 5 ระบุว่า `.debug_str_offsets`, `.debug_addr` และ `.debug_line_str` เป็นของใหม่ใน Version 5 ผู้อ่านใน `code/main.py` ต้องใช้ห้าตัวแรก

### ส่วนหัวของ unit

ส่วน 7.5.1.1 ของมาตรฐานให้ส่วนหัว compilation unit ฉบับเต็ม ได้แก่ `unit_length`, `version`, `unit_type`, `address_size` และ `debug_abbrev_offset` สิบสองไบต์แรกของ `.debug_info` คือ:

```text
e9 01 00 00   unit_length = 0x1e9 = 489
05 00         version = 5
01            unit_type = DW_UT_compile
08            address_size = 8
00 00 00 00   debug_abbrev_offset = 0
```

ไบต์ `unit_type` เป็นของใหม่ใน Version 5 และมาตรฐานก็ระบุไว้ในส่วนเดียวกัน ค่า length นับเฉพาะไบต์หลังตัวมันเอง ดังนั้น unit ถัดไปจะเริ่มที่ `4 + 489 = 493` ซึ่งเป็นจุดสิ้นสุดของเซกชัน `llvm-dwarfdump --debug-info` พิมพ์ค่าห้าตัวเดิมออกมาในบรรทัด `Compile Unit:` และการทดสอบแรกจะ parse บรรทัดนั้นแล้วเทียบค่า

### Abbreviations

ส่วน 2.1 ระบุว่าแต่ละ debugging information entry "ประกอบด้วย identifying tag และชุดของ attribute" ตัว entry เองเก็บเพียง abbreviation code โค้ดนี้เลือกการประกาศใน `.debug_abbrev` (ส่วน 7.5.3) ซึ่งระบุ tag บอกว่ามี child ตามมาหรือไม่ และแสดงรายการ attribute พร้อม form ของแต่ละตัว ออบเจกต์นี้มีการประกาศ 14 รายการ ที่สำคัญต่อกรณีนี้มีสองรายการ:

```text
[12] DW_TAG_structure_type  DW_CHILDREN_yes
     DW_AT_name              DW_FORM_strx1
     DW_AT_byte_size         DW_FORM_data1
     DW_AT_decl_file         DW_FORM_data1
     DW_AT_decl_line         DW_FORM_data1
[13] DW_TAG_member           DW_CHILDREN_no
     DW_AT_name              DW_FORM_strx1
     DW_AT_type              DW_FORM_ref4
     DW_AT_decl_file         DW_FORM_data1
     DW_AT_decl_line         DW_FORM_data1
     DW_AT_data_member_location  DW_FORM_data1
```

`parse_abbreviations()` อ่านค่า ULEB128 code, ULEB128 tag, ไบต์ children หนึ่งไบต์ และคู่ attribute กับ form ไปจนถึงคู่ `0, 0` ส่วน 7.5.6 ให้การเข้ารหัส form: `data1` ยาวหนึ่งไบต์ `ref4` เป็น offset สี่ไบต์สัมพัทธ์กับ unit `strx1` เป็น index หนึ่งไบต์ไปยังตาราง string offsets `sec_offset` และ `data4` ยาวสี่ไบต์ `addrx` เป็น index ULEB128 ไปยังตาราง address `exprloc` เป็นความยาว ULEB128 ตามด้วยไบต์จำนวนเท่านั้น และ `flag_present` ไม่มีไบต์เลย

### ถอดรหัสสมาชิก balance ด้วยมือ

entry ของโครงสร้าง `account` เริ่มที่ offset `0x195` ด้วยไบต์ `0c 15 20 00 03` abbreviation code คือ 12 ซึ่งเป็นโครงสร้าง `DW_AT_name` คือ string index `0x15`, `DW_AT_byte_size` คือ `0x20` = 32, `DW_AT_decl_file` คือ 0 และ `DW_AT_decl_line` คือ 3 ซึ่งเป็นบรรทัดของ `struct account {` ในซอร์ส

entry ของสมาชิกตัวที่สองเริ่มที่ `0x1a3` ด้วย `0d 10 88 01 00 00 00 05 04`:

1. `0d` คือ abbreviation 13 ซึ่งเป็นสมาชิก
2. `10` คือ `DW_AT_name` ในรูป `strx1`: string index 16
3. `88 01 00 00` คือ `DW_AT_type` ในรูป `ref4`: offset `0x188` จากจุดเริ่มต้นของ unit ซึ่งเป็น entry `DW_TAG_base_type` ที่ชื่อ `int`
4. `00` คือ `DW_AT_decl_file` และ `05` คือ `DW_AT_decl_line`: บรรทัดที่ 5 ของ `account.c`
5. `04` คือ `DW_AT_data_member_location`: offset 4

ส่วน 5.7.6 ระบุว่า member entry "อาจมี attribute DW_AT_data_member_location หรือ attribute DW_AT_data_bit_offset อย่างใดอย่างหนึ่ง" และค่าคงที่จำนวนเต็ม "คือ offset เป็นไบต์จากจุดเริ่มต้นของ entity ที่ครอบอยู่" ไบต์นั้นมีค่าเท่ากับ displacement ใน `addl 0x4(%rax), %ecx` และ `compare_layouts()` คือฟังก์ชันที่เอาสองค่านี้มาเทียบเคียงกัน

### String และ address ต้องผ่านสองตาราง

string index 16 ไม่ใช่ offset เข้าไปใน `.debug_str` ผู้อ่านหยิบ `DW_AT_str_offsets_base` จาก unit entry ซึ่งมีค่า 8 แล้วอ่าน entry สี่ไบต์ที่ `8 + 4 * 16` ใน `.debug_str_offsets` entry นั้นเก็บ offset ของ `"balance"` ใน `.debug_str` การอ้างอิงแบบทางอ้อมเดียวกันใช้กับ address entry ของ `sum_balances` เริ่มด้วยไบต์ `07 07`: abbreviation 7 ซึ่งเป็น subprogram แล้วตามด้วย `DW_AT_low_pc` ในรูป `addrx` index 7 entry แปดไบต์ที่ `8 + 8 * 7` ใน `.debug_addr` คือ `0x30` ซึ่งเป็น address ของฟังก์ชันใน `.text` หกรายการแรกของตารางนั้นคือ address ของ string literal ทั้งหกตัว

ในไฟล์ object แบบ relocatable ไม่มีตารางใดเก็บค่าสุดท้ายของตัวเอง ทุก entry ใน `.debug_str_offsets` เป็นศูนย์ในไฟล์ และ `.rela.debug_str_offsets` มี relocation 29 รายการ `R_X86_64_32` ที่อ้างถึง `.debug_str` โดยเก็บ offset จริงไว้ใน addend `.debug_addr` มี relocation 13 รายการ `R_X86_64_64` ที่อ้างถึง `.text` และ `.rodata.str1.1` `.debug_info` มี relocation เป็นของตัวเองสี่รายการ ได้แก่ abbreviation offset, `DW_AT_str_offsets_base` ในรูป `.debug_str_offsets+0x8`, `DW_AT_stmt_list` และ `DW_AT_addr_base` ในรูป `.debug_addr+0x8` `ElfObject.relocated()` ใช้ `S + A` กับชนิด 32-bit และ 64-bit ก่อนที่ reader จะ parse เซกชันใด ๆ symbol ของเซกชันมีค่า 0 ในไฟล์ object ดังนั้นฟิลด์จึงได้รับค่าจาก addend `llvm-dwarfdump` ทำการ resolve แบบเดียวกัน ซึ่งเป็นเหตุผลที่ผลลัพธ์ของมันแสดงชื่อและ address โดย index ถูก resolve ครบทุกตัว

### ชนิด ฟังก์ชัน และตำแหน่ง

`DwarfInfo.type_name()` ตามการอ้างอิง `DW_AT_type` ไปเรื่อย ๆ สมาชิก `label` ชี้ไปยัง `DW_TAG_pointer_type` ซึ่งชี้ไปยัง `DW_TAG_const_type` ซึ่งชี้ไปยังชนิดพื้นฐาน `char` ดังนั้นชื่อจึงประกอบเป็น `const char *` `type_size()` คืนค่า `DW_AT_byte_size` สำหรับชนิดพื้นฐานและโครงสร้าง 8 สำหรับ pointer และจำนวนคูณขนาดของ element สำหรับ array `type_kind()` ลดรูป `DW_AT_encoding` ของชนิดพื้นฐานเป็น `int` พร้อมเครื่องหมาย หรือ `float` และลดรูปชนิด pointer เป็น `pointer` ซึ่งเป็นคำศัพท์ที่การเปรียบเทียบใช้

`DwarfInfo.functions()` อ่านรายการ `DW_TAG_subprogram` หกรายการ `bump` ครอบช่วงตั้งแต่ `0x0` ถึง `0x21` ซึ่งคือ `DW_AT_low_pc` บวกกับความยาว `DW_AT_high_pc` frame base ของมันคือ `DW_OP_reg6 RBP` และพารามิเตอร์ `a` มี location expression `91 78`: `DW_OP_fbreg` พร้อมค่า SLEB128 `0x78` ซึ่งคือ -8 นั่นคือ frame slot `-0x8(%rbp)` ที่รายการคำสั่งเก็บ `%rdi` ไว้ที่ address `0x4` ข้อมูล debug กับคำสั่งอธิบาย slot เดียวกันจากสองด้าน

## เทียบสองโครงสร้าง (Compare the Two Layouts)

`compare_layouts()` ไล่ดูสมาชิกของ DWARF และหา field ที่อนุมานได้ที่ offset เดียวกัน สมาชิกที่ไม่มี field คือ `no-evidence` field ที่ขนาดต่างกันคือ `size-mismatch` สมาชิกประเภท pointer ที่ field ไม่เคยถูก dereference คือ `pointer-unproven` ชนิดที่ไม่ตรงกัน เช่น float ในขณะที่คำสั่งใช้เลขคณิตจำนวนเต็ม คือ `kind-mismatch` field ที่อนุมานได้และเริ่มภายในสมาชิกหรือภายใน padding คือ `unexpected` ขนาดจะเทียบ stride กับ `DW_AT_byte_size`

ตัวเลขของบิลด์ทั้งสามจาก `python3 code/main.py`:

| บิลด์ | การเข้าถึงผ่านพารามิเตอร์ตัวแรก | Fields | หลักฐาน stride | สมาชิกที่ตรงกัน | ขนาด |
|---|---|---|---|---|---|
| `-O0` | 11 | 5 | `scale 32`, `call-site 32`, `call-site 64` | 5 จาก 5 | 32, ตรงกัน |
| `-O1` | 9 | 5 | `loop-step 32` | 5 จาก 5 | 32, ตรงกัน |
| `-O2` | 17 | 5 หลังรวมกัน, 12 ก่อนรวม | `offset-delta 32`, `unrolled 32`, `loop-step 256`, `scale 32`, `loop-step 32` | 5 จาก 5 | 32, ตรงกัน |

ช่องว่างที่อนุมานได้คือไบต์ 1 ถึง 3 และ 10 ถึง 15 ในทุกบิลด์ และนั่นคือไบต์ padding ของเลย์เอาต์ DWARF พอดี field ที่อนุมานได้ทุกตัวอยู่ที่ตำแหน่งที่เป็นจำนวนเท่าของขนาดของตัวมันเอง ซึ่งเป็นสิ่งที่กฎ psABI กำหนด และ `natural_alignment_ok()` บันทึกข้อนี้ไว้

เมื่อเพิ่มฟังก์ชันทีละตัว ภาพจะเปลี่ยนไป ถ้ามี `bump` เพียงตัวเดียว เลย์เอาต์คือ field หนึ่งตัวที่ offset 4 ขนาดไม่ทราบ และขอบเขตล่างคือ 8 `sum_balances` เพิ่ม stride `tag` เพิ่ม offset 0 และ 8 `projected` เพิ่ม float ที่ 16 `label_length` เพิ่ม pointer ที่ 24 และพิสูจน์ว่าเป็น pointer `main` เพิ่มจุดเรียกใช้ที่ `-O0` และไม่เพิ่มอะไรที่ `-O1` และ `-O2` เพราะคอมไพเลอร์ inline การเรียกทุกครั้ง รูปจะแสดงลำดับนี้ทีละขั้นสำหรับแต่ละบิลด์

มีสามเรื่องที่เข้าถึงไม่ได้ ชื่อไม่ได้อยู่ในคำสั่ง qualifier `const` ก็ไม่ได้อยู่ในคำสั่ง ส่วนชนิดที่ชี้ไปของ `label` รู้เพียงว่า "element ห่างกันหนึ่งไบต์" จาก `leaq 0x1(%rcx), %rcx` ในลูปของ string ซึ่งสอดคล้องกับ `char` และกับ `unsigned char` และ `_Bool` ที่ `-O1` เครื่องหมายของไบต์ที่ offset 0 ไม่ทราบ เพราะ `cmpb $0x6c, (%rdi)` เปรียบเทียบโดยไม่ขยายเครื่องหมาย pass รายงาน `int8` ตรงจุดนั้น และรายงาน `i8` ที่ `-O0` ซึ่ง `movsbl` ทำการขยายเครื่องหมาย ข้อเท็จจริงเหล่านี้คือสิ่งที่บทเรียนที่ 35 บันทึกไว้ว่าเป็นสิ่งที่ยังไม่ทราบ
## วัตถุใน C++ (C++ Objects)

`shapes.cpp` กำหนด `Shape` ด้วย virtual destructor, pure virtual `area()` และ virtual `name()` และ `Rect` ซึ่งสืบทอดจาก `Shape` และเพิ่มสมาชิก `int` สองตัว ไบนารี ABI ของ Itanium C++ กำหนดวิธีที่ clang จัดวาง layout เหล่านี้บน x86-64 Linux

### Mangled names

ส่วนที่ 5.1.2 ของ ABI ระบุว่า "a name is mangled by prefixing `_Z` to an encoding of its name" ออบเจ็กต์นี้มี symbol แบบนี้ 19 ตัว `_ZNK4Rect4areaEv` อ่านได้ว่า `_Z` จากนั้น `N` สำหรับ nested name, `K` สำหรับ const member function, `4Rect` และ `4area` เป็น source name ที่มี length prefix, `E` ใช้ปิด nested name และ `v` สำหรับ parameter list ที่ว่างเปล่า `llvm-cxxfilt` แสดงผลเป็น `Rect::area() const` `_Z8describeRK5Shapei` คือ `describe(Shape const&, int)`: `R` คือ reference, `K` คือ const, `5Shape` คือ class และ `i` คือ `int` special name ในส่วนที่ 5.1.4 ได้แก่ `_ZTV` สำหรับ vtable, `_ZTI` สำหรับ typeinfo และ `_ZTS` สำหรับ string ชื่อ typeinfo constructor และ destructor คือ `C1`, `C2`, `D0`, `D1` และ `D2` ดังนั้น `_ZN4RectD0Ev` และ `_ZN4RectD2Ev` จึงแสดงผลเป็น `Rect::~Rect()` เหมือนกัน: deleting destructor และ base-object destructor ใช้ source name เดียวกัน

`Demangler` ใน `code/main.py` ครอบคลุมชุดย่อยนั้น รวมถึง builtin type code ในส่วนที่ 5.1.5.2 และการแทนที่ `S_` ในส่วนที่ 5.1.10 การทดสอบรันกับ name ทั้ง 19 ตัวและเทียบผลกับผลลัพธ์ `llvm-cxxfilt --no-strip-underscore` ที่บันทึกไว้ แฟลกนี้สำคัญบน macOS เพราะเครื่องมือจะตัด underscore นำหน้าออกหนึ่งตัวโดยค่าเริ่มต้น และหลังจากนั้นจะจดจำ `Z8describe...` ไม่ได้

### The vtable from its relocations

ส่วนที่ 2.5.2 ของ ABI ระบุองค์ประกอบของ virtual table ตามลำดับ ได้แก่ virtual call offsets, virtual base offsets, offset to top, typeinfo pointer และ virtual function pointers address point ซึ่งเป็นค่าที่ vptr ของออบเจ็กต์เก็บไว้ คือ address ของ function pointer ตัวแรก (ส่วนที่ 2.6.2) `Rect` ไม่มี virtual base ดังนั้น table ของมันประกอบด้วย offset to top, typeinfo และ function

symbol `_ZTV4Rect` มีขนาด 0x30 ไบต์ คือ slot ขนาด 8 ไบต์หกช่อง ในออบเจ็กต์ทุกไบต์เป็นศูนย์ เนื้อหาอยู่ใน `.rela.data.rel.ro._ZTV4Rect`:

```text
0000000000000008 R_X86_64_64              _ZTI4Rect
0000000000000010 R_X86_64_64              _ZN4RectD2Ev
0000000000000018 R_X86_64_64              _ZN4RectD0Ev
0000000000000020 R_X86_64_64              _ZNK4Rect4areaEv
0000000000000028 R_X86_64_64              _ZNK4Rect4nameEv
```

Slot 0 เก็บ offset to top ซึ่งเป็น 0 และไม่ต้องมี relocation Slot 1 คือ typeinfo address point อยู่ที่ `+16` จากจุดนั้น slot 0 คือ complete-object destructor, slot 1 คือ deleting destructor, slot 2 คือ `area` และ slot 3 คือ `name` `read_vtable()` อ่านขนาดของ symbol, relocation ที่อยู่ในช่วงนั้น และค่าศูนย์ที่ offset 0 table ของ `Shape` มีรูปร่างเดียวกัน โดยมี `__cxa_pure_virtual` อยู่ที่ slot 2 ซึ่งเป็นฟังก์ชันรันไทม์ที่การเรียก pure virtual จะไปถึง

### RTTI

ส่วนที่ 2.9.4 อธิบาย `std::type_info` ว่าเป็น vptr ตามด้วย pointer ไปยังชื่อ type ที่ผ่าน mangle แล้ว และระบุ derived class `_ZTI4Rect` มี relocation สามตัว: `_ZTVN10__cxxabiv120__si_class_type_infoE+0x10`, `_ZTS4Rect` และ `_ZTI5Shape` ตัวแรกคือ vtable ของ `__si_class_type_info` ซึ่งเป็น class ที่ ABI ใช้กับ type ที่มี public non-virtual base เพียงตัวเดียวที่ offset ศูนย์ และ `+0x10` คือ address point ของ vtable นั้น ตัวที่สองชี้ไปยัง string `4Rect` ซึ่งเป็นชื่อ type ที่ผ่าน mangle แล้ว และ `name()` บน `type_info` จะคืนค่า string นั้นพอดี ตัวที่สามคือ base `_ZTI5Shape` ใช้ `__class_type_info` และไม่มี base pointer `read_typeinfo()` คืนข้อมูลสามอย่างนี้

### The virtual call

`describe` ที่ `-O0` ทำการเรียก virtual หนึ่งครั้ง:

```text
       f: 48 8b 7d f8                  	movq	-0x8(%rbp), %rdi
      13: 48 8b 07                     	movq	(%rdi), %rax
      16: ff 50 10                     	callq	*0x10(%rax)
```

`movq` ตัวแรกโหลด object pointer ตัวที่สองอ่าน 8 ไบต์ที่ offset 0 ของออบเจ็กต์ ซึ่งคือ vptr เพราะ ABI วาง vptr ไว้ก่อนในคลาสที่มี virtual function `callq` เดินผ่าน `0x10` ข้าม vptr ไป และ `0x10 / 8` คือ slot 2 `find_virtual_calls()` จับรูปแบบนี้ได้และรายงานทั้งสองตัวเลือก ได้แก่ `Rect::area() const` จาก `_ZTV4Rect` และ `__cxa_pure_virtual` จาก `_ZTV5Shape` ตัวไหนจะทำงานขึ้นอยู่กับออบเจ็กต์ ซึ่งเป็นเหตุผลที่การเรียกนี้เป็นแบบ indirect

DWARF บันทึก slot เดียวกันนี้ไว้ entry `DW_TAG_subprogram` ของ `area` ในทั้งสองคลาสมี `DW_AT_vtable_elem_location (DW_OP_constu 0x2)` `name` มี slot 3 และ destructor มี slot 0 `Rect` เป็น `DW_TAG_structure_type` ขนาด 16 ไบต์ มี entry `DW_TAG_inheritance` สำหรับ `Shape` ที่ offset 0 และสมาชิก `w` ที่ offset 8 และ `h` ที่ offset 12 `Shape` มีขนาด 8 ไบต์ และมีสมาชิก artificial หนึ่งตัวคือ `_vptr$Shape` การอนุมานอิสระสองทางให้ slot 2 สำหรับ `area` ได้แก่ relocation table และ debug entries

ที่ `-O1` ออบเจ็กต์ไม่มี vtable เลย `main` สร้าง `Rect` เป็นตัวแปรโลคอล ดังนั้นคอมไพเลอร์จึงระบุ `r.name()` และ `describe(r, 2)` ได้ตั้งแต่ตอนคอมไพล์และ inline มันไป ไม่มีโค้ดใดรับ address ของ table จึงไม่ถูก emit ออกมา แต่ `describe` ยังคงมี `movq (%rdi), %rax` และ `callq *0x10(%rax)` เพราะพารามิเตอร์ของมันรับ `Shape` ใดก็ได้ การไม่มี vtable เป็นข้อเท็จจริงของ object file หนึ่งไฟล์ และการทดสอบ `test_the_optimised_object_keeps_the_call_pattern_but_drops_the_vtables` ตรวจทั้งสองส่วน

ABI ของ Microsoft ต่างจากทุกรายละเอียดเหล่านี้ decorated name ขึ้นต้นด้วย `?` และเข้ารหัส calling convention ดังนั้น `void test(void)` ที่คอมไพล์เป็น C++ `__cdecl` จึงกลายเป็น `?test@@ZAXXZ` RTTI locator อยู่ที่ `vfptr[-1]` ในรูปของ `_RTTICompleteObjectLocator` และ symbol คือ `??_7` สำหรับ vftable และ `??_R4` สำหรับ locator เอกสารของ Microsoft เองระบุว่า "no standards for C++ naming between compiler vendors" fixture ของบทเรียนนี้ใช้ Itanium เท่านั้น

## วิธีที่เครื่องมือแสดงชนิดข้อมูลที่กู้คืนมา (How the Tools Present Recovered Types)

ทุกแถวด้านล่างที่ระบุ output ถูกสร้างบนเครื่องนี้และบันทึกลงใน `code/fixtures/tools/` แถวของเครื่องมือที่ไม่ได้ติดตั้งบนเครื่องนี้จะอธิบายจากเอกสารของเครื่องมือนั้น และระบุไว้ชัดเจน

| เครื่องมือ | เวอร์ชัน, ลิขสิทธิ์ | type อยู่ที่ไหน | บน fixture ของเรา |
|---|---|---|---|
| Ghidra | 12.1.4, 2026-09-21, Apache-2.0 | Data Type Manager ที่มี built-in, user-defined และ derived types; archive `.gdt`; type ที่โปรแกรมใช้จะถูกคัดลอกเข้าไป | เมื่อมี DWARF: `/DWARF/account.c/account size=32 align=8` และ `a->balance = by + a->balance;` เมื่อไม่มี: `*(int *)(param_1 + 4)` พร้อม `long param_1`, `tag(char *param_1)` และ `*(char **)(param_1 + 0x18)` |
| IDA Pro | 9.4, 2026-07-13, เชิงพาณิชย์; IDA Free ใช้ไม่ได้เชิงพาณิชย์และมี cloud decompiler สำหรับ x86 เท่านั้น | หน้าต่าง Local Types, type library `.til`, การ import DWARF และ PDB ไปยังโฟลเดอร์ `dwarf` หรือ `pdb` | ไม่ได้ติดตั้ง มีเฉพาะเอกสาร |
| Binary Ninja | 6.0, 2026-09-03, เชิงพาณิชย์พร้อมรุ่น Free | การแก้ไข type, การ import และ export header, type archive, debug info จาก DWARF และ PDB, type library, platform types | ไม่ได้ติดตั้ง มีเฉพาะเอกสาร |
| radare2 | 6.2.4, 2026-10-05, LGPLv3 | `ts`, `tsc`, `afvd` | `ts` และ `tsc account` ไม่แสดงผลอะไรสำหรับ relocatable object ที่ `bin.dbginfo=true`; `pdf` แสดง `mov dword [rax + 4], ecx` พร้อม comment ระบุบรรทัดซอร์สจาก DWARF |
| rizin | 0.9.1, 2026-06-29, LGPL core | `ts`, `tsc`, `afvd` | `tsc account` แสดง `struct account { char kind; int balance; short code; double rate; const char *label; };` จาก DWARF; build ที่ไม่มี `-g` แสดงเฉพาะ type ของ header ที่มาพร้อมกันเท่านั้น |
| lldb | lldb-1703.0.236.21 | `image lookup -t` | `byte-size = 32` และข้อความ `compiler_type` เต็มจาก ELF object |
| gdb | ไม่ได้ติดตั้งบนเครื่องนี้ | `ptype /o` แสดง "the offsets and sizes of fields in a struct" พร้อมทำเครื่องหมาย hole | มีเฉพาะเอกสาร |
| pyelftools | 0.33, public domain | Python API บน `.debug_info` | สคริปต์ 43 บรรทัดแสดงสมาชิกห้าตัวเดียวกันและ `unit version 5` |
| llvm-dwarfdump | Apple LLVM 17.0.0 | `--debug-info`, `--debug-abbrev`, `--debug-str-offsets` | เป็นออราเคิลสำหรับการทดสอบ reader ทุกครั้ง |

output ของ Ghidra เมื่อไม่มี DWARF แสดงให้เห็นกฎสองข้อเดียวกันทำงานอยู่ decompiler ของมันกำหนด `char *` ให้กับพารามิเตอร์ของ `tag` เพราะฟังก์ชันเปรียบเทียบหนึ่งไบต์ผ่านพารามิเตอร์นั้น และกำหนด `char **` ให้กับฟิลด์ที่ `0x18` เพราะ `label_length` dereference ค่าที่โหลดมาแล้วเปรียบเทียบไบต์ นี่คือกฎสองข้อเดียวกับที่ pass ในบทเรียนนี้ใช้: ความกว้างมาจากคำสั่ง และ pointer มาจากการ dereference เอกสารของ decompiler ของ Ghidra ระบุว่า p-code varnode "do not necessarily have a data-type associated with them" และ decompiler "ultimately assigns a formal data-type" ด้วยการ propagate ตัวเลือก "Infer constant pointers" ขยาย propagation เดียวกันนี้ไปยังค่าคงที่ Ghidra 12.1 เพิ่มการกู้คืน bitfield ให้ decompiler ซึ่ง fixture ของบทเรียนนี้ไม่ได้ใช้

ตารางที่ทำด้วยมือเป็นอีกครึ่งหนึ่งของเรื่อง Data Type Manager ของ Ghidra, Local Types ของ IDA, type archive ของ Binary Ninja และ `td` ของ rizin ทั้งหมดให้คุณกำหนด type ให้ struct จาก layout ที่กู้คืนมา แล้วดู decompiler render ใหม่ pass นี้บอกคุณว่าควรกำหนด type อะไรและฟิลด์ไหนยังเป็นการเดา

rea 6.5.0 พร้อม provider ของ Ghidra ส่งคืน decompiler text เป็น record ทุกอย่างในแถวของ Ghidra ใช้ได้กับมัน แต่ record นั้นเก็บชื่อ type โดยไม่มีหลักฐานที่ทำให้ได้ชื่อเหล่านั้นมา การรัน `python3 code/main.py infer` บน listing เดียวกันจะให้หลักฐานนั้นแก่คุณ
## การค้นคว้าเรื่อง Type Inference (Type Inference Research)

ขั้นตอนในบทนี้คือครึ่งแรกของระบบ type inference ซึ่งก็คือการสร้าง constraint โดยจำกัดให้ทำกับ struct เดียวที่เข้าถึงมาจาก parameter งานในสาขานี้ไปไกลกว่านั้นแล้ว

- TIE (Lee, Avgerinos, Brumley, NDSS 2011) มองการสร้างใหม่ของ type เป็นการสร้างและแก้ constraint บน binary IR วัดความอนุรักษ์นิยมและความแม่นยำ และเปรียบเทียบกับ decompiler เชิงพาณิชย์ บนโปรแกรม coreutils 87 ตัว
- Retypd (Noonan, Loginov, Cok, PLDI 2016) เพิ่ม subtyping, polymorphism และ recursive type และรายงานการสร้าง annotation ของ pointer `const` กลับมาได้ด้วย recall 98% มีการเขียนเป็น open-source ภายใต้ชื่อของ GrammaTech
- OSPREY (Zhang และคณะ, IEEE S&P 2021) มองแต่ละตำแหน่งหน่วยความจำเป็น random variable และอนุมานชนิดที่น่าจะเป็นไปได้มากที่สุด
- DIRTY (Chen และคณะ, USENIX Security 2022) และ ReSym (Xie และคณะ, CCS 2024) ประมวลผล output ของ decompiler ซ้ำด้วยโมเดลที่เรียนรู้มา และ ReSym รายงาน precision 72.9% สำหรับ layout ของ struct ทั้งหมด
- RecStruct (Chen และคณะ, USENIX Security 2026) กู้คืน nested struct โดยไม่ใช้ decompiler ด้วย flow-insensitive symbolic execution และ union-find บน stack slot

Stack struct คือสิ่งแรกที่ขั้นตอนของบทเรียนนี้ข้ามไป ที่ `-O1` `main` เก็บ `rows` ไว้บน stack และโค้ดที่ถูก inline อ่าน `0x24(%rsp)`, `0x40(%rsp)`, `0x48(%rsp)`, `0x30(%rsp)` และ `0x38(%rsp)` offset เหล่านั้นเมื่อหารด้วย 32 เหลือเศษ 4, 0, 8, 16 และ 24 ซึ่งเป็น struct เดียวกัน แต่ไม่มี parameter ให้ใช้เป็นจุดเริ่ม Practice Lab ให้คุณกู้คืนมันขึ้นมา

## สร้างเอง (Build It)

รัน demo:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types
python3 code/main.py
npx tsx code/main.ts
```

Output คือรายงาน JSON หนึ่งฉบับที่มีห้าส่วน `dwarf` เก็บ unit header, structure และ function ของ object `-O0` `oracles` เก็บ layout ตามกฎ psABI, layout ของ `ctypes`, layout ของ DWARF, การรันแบบ native และ flag `agree` `builds` เก็บ access, layout ที่อนุมานได้ และการเปรียบเทียบของแต่ละ object ทั้งสามตัว `cxx` เก็บชื่อที่ demangle แล้ว vtable ทั้งสองตัว typeinfo record ทั้งสองตัว virtual call และ DWARF slot `tools` แสดงรายการ output ของเครื่องมือที่ถูกจับไว้

รูปแบบที่คาดหวัง:

```json
{
  "dwarf": {"unit": {"unitLength": 489, "version": 5, "unitType": "DW_UT_compile", "addressSize": 8, "abbrevOffset": 0}, "...": "..."},
  "oracles": {"agree": true, "psabiRules": {"size": 32, "align": 8, "...": "..."}, "...": "..."},
  "builds": {
    "O0": {"layout": {"stride": 32, "size": 32, "gaps": [1, 2, 3, 10, 11, 12, 13, 14, 15], "...": "..."}, "comparison": {"matches": 5, "members": 5, "...": "..."}},
    "O1": {"...": "..."},
    "O2": {"...": "..."}
  },
  "cxx": {"virtualCalls": [{"slot": 2, "candidates": {"Shape": "__cxa_pure_virtual", "Rect": "_ZNK4Rect4areaEv"}, "...": "..."}], "...": "..."}
}
```

อ่าน `code/main.py` ตามลำดับนี้:

1. `ElfObject` อ่าน section, symbol และ relocation และ `relocated()` ใช้ `S + A` กับ debug section
2. `parse_abbreviations()` และ `DwarfInfo._parse_unit()` อ่าน header, abbreviation table และ entry แล้ว resolve `strx` และ `addrx` ผ่านสองตารางนั้น
3. `DwarfInfo.struct_layouts()` และ `functions()` แปลง entry เป็น record ของ `StructLayout` และ `FunctionInfo` โดยมี `type_name()`, `type_size()` และ `type_kind()`
4. `parse_listing()`, `parse_memory()` และ `access_width()` อ่านข้อความ `llvm-objdump`
5. `trace_function()` คือ abstract state machine และ `fold_unrolled()` กับ `infer_layout()` แปลง access ให้เป็น layout
6. `compare_layouts()` สร้างแถวสถานะ และ `sysv_layout()` กับ `ctypes_layout()` เป็น oracle อีกสองตัว
7. `Demangler`, `read_vtable()`, `read_typeinfo()` และ `find_virtual_calls()` ครอบคลุม C++ object

มีคำสั่งอีกสี่คำสั่ง `python3 code/main.py dwarf FILE.o` พิมพ์ structure และ function ของ DWARF 5 relocatable object ใดก็ได้ `python3 code/main.py infer LISTING.txt [FILE.o]` รัน pass กับ listing และ ถ้ามี object ก็เปรียบเทียบกับ DWARF ของมัน `python3 code/main.py demangle NAME...` และ `python3 code/main.py vtable FILE.o` ครอบคลุมส่วน C++

## นำไปใช้ (Use It)

กับ object ใหม่ที่คุณสร้างเอง:

1. จับ `llvm-objdump -d -r` ของ object แล้วเก็บไว้ข้างๆ object pass จะอ่านข้อความนั้น
2. รัน `python3 code/main.py infer` กับ listing อ่านบรรทัด witnesses ก่อนเป็นอันดับแรก มันระบุ function ที่ใช้ parameter แรกเป็น memory base ถ้า function ใดหายไป แปลว่า parameter ของมันไม่เคยไปถึง memory operand หรือไปถึงผ่านเส้นทางที่ pass ไม่ได้ติดตาม
3. อ่านแต่ละ field พร้อมจำนวน access หนึ่ง access คือหนึ่ง witness บันทึก field ที่มี witness เดียวว่าเป็นการอนุมาน
4. อ่านหลักฐานเรื่อง stride รายการ `call-site` หรือ `scale` มีน้ำหนักมาก รายการ `loop-step` เดียวที่ไม่มีชนิดอื่นประกอบมีน้ำหนักน้อย เพราะ loop ที่ unroll แล้วจะรายงาน step ของหลาย element ถ้า `unrolled` ปรากฏ ให้ตรวจ fold ด้วยตนเอง
5. ถ้ามี build `-g` ให้รันการเปรียบเทียบและอ่านทุกแถวที่ไม่ใช่ `match` แถว `no-evidence` ระบุสมาชิกที่ไม่มี function ใดแตะ แถว `unexpected` ระบุ access ที่ pass วางตำแหน่งไม่ได้
6. พิมพ์ layout ลงใน type manager ของเครื่องมือเป็น struct และบันทึกว่า field, ชื่อ และชนิดใดเป็นการเดา

เก็บ oracle ทั้งสามไว้ใกล้มือ เมื่อกฎ `ctypes` และ DWARF ไม่ตรงกันบน layout ที่คุณเขียนขึ้น แปลว่าคุณพบ packed struct, bit-field หรือ target ที่มีกฎต่างออกไป

## ห้องปฏิบัติการเชิงโต้ตอบ (Interactive Lab)

### Lab A: ถอดรหัส member entry

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types/code
python3 -q
```

รัน:

```python
from main import *
elf = load_object("account-x86_64-O0-g.o")
dwarf = DwarfInfo(elf)
dwarf.header()
elf.section(".debug_info").data[0x1a3:0x1ac].hex(" ")
dwarf.dies[0x1a3].attributes
dwarf.type_name(dwarf.type_of(dwarf.dies[0x1a3]))
```

ถอดรหัสไบต์เก้าไบต์บนกระดาษด้วย abbreviation 13 ก่อนดู dictionary จากนั้นอ่าน raw section โดยไม่มี relocation คือ `elf.section(".debug_str_offsets").data[8:16].hex()` และ section ที่ relocate แล้วคือ `elf.relocated(".debug_str_offsets")[8:16].hex()` แล้วอธิบายความแตกต่าง

### Lab B: ติดตาม function หนึ่งตัว

```python
listing = load_listing("account-x86_64-O0-g.objdump.txt")
trace = trace_function("label_length", listing["label_length"])
[(hex(a.address), a.root, a.offset, a.width, a.kind) for a in trace.accesses]
trace.pointer_uses
trace_function("sum_balances", listing["sum_balances"]).loops
```

ก่อนรัน เขียนลงไปว่า access ใดพิสูจน์ว่า offset 24 เป็น pointer จากนั้นรันบรรทัดเดียวกันกับ listing `-O1` และหา `leaq 0x1(%rcx), %rcx` ใน `trace.increments`

### Lab C: fold loop ที่ vectorize แล้ว

```python
o2 = load_listing("account-x86_64-O2-g.objdump.txt")
trace = trace_function("sum_balances", o2["sum_balances"])
sorted({a.offset for a in trace.accesses})
folded, evidence = fold_unrolled(trace, trace.accesses)
sorted({a.offset for a in folded}), [(e.kind, e.value, e.text) for e in evidence]
```

จากนั้นรัน `analyze_build("O2", fold=False)["comparison"]` และนับแถว `unexpected` เปลี่ยนกฎ fold ให้ต้องการให้ step ของ loop เป็น `k * d` พอดี โดยมี `k` อย่างน้อย 2 และยืนยันว่า loop `-O1` ที่มี access เดียวและ step 32 ไม่ถูกแตะต้อง

### Lab D: vtable และชื่อ

```python
shapes = load_object("shapes-x86_64-O0-g.o")
read_vtable(shapes, "_ZTV4Rect")
read_typeinfo(shapes, "_ZTI4Rect")
demangle("_ZNK4Rect4areaEv"), demangle("_Z8describeRK5Shapei")
find_virtual_calls(load_listing("shapes-x86_64-O0-g.objdump.txt"), [read_vtable(shapes, "_ZTV5Shape"), read_vtable(shapes, "_ZTV4Rect")])
```

คำนวณ slot จาก `callq *0x10(%rax)` บนกระดาษ แล้วยืนยันกับ `DwarfInfo(shapes).struct("Rect").virtual_methods` จากนั้นโหลด `shapes-x86_64-O1-g.o` และลองใช้ `read_vtable` กับมัน อ่าน `ElfError` และอธิบายว่าทำไม symbol จึงหายไป

## ห้องปฏิบัติการฝึกปฏิบัติ (Practice Lab)

กู้คืน stack struct ใน `main` ที่ `-O1`

ข้อกำหนด:

- ขยาย `trace_function()` ให้ frame slot region เป็น root ได้ โดยเริ่มจาก store `movaps` ที่เติม `0x0(%rsp)` ถึง `0x5f(%rsp)` จาก `.data.rel.ro` ซึ่งเป็น initializer 96 ไบต์ของ `rows`
- กำหนด access ที่ถูก inline ได้แก่ `0x24(%rsp)`, `0x40(%rsp)`, `0x48(%rsp)`, `0x30(%rsp)` และ `0x38(%rsp)` ให้เป็นของ root นั้น และรายงาน offset ของมันเมื่อหารด้วย stride ที่เป็นไปได้
- หา stride 32 จาก loop ที่ `0x120` ถึง `0x12c` ซึ่ง `%r14` เริ่มที่ 4 และเพิ่มขึ้นทีละ `0x20` จนถึง `0x64` และแสดงว่า loop bound `0x64` คือสามelement บวกกับ field offset
- เปรียบเทียบผลกับ layout ของ DWARF ให้ได้ห้าการจับคู่ และบันทึกว่าชนิดใดยังไม่ได้รับการพิสูจน์
- เพิ่ม test ที่จะล้มเหลวเมื่อ frame root ถูกระบุว่าเป็น parameter

ความสำเร็จคือ `python3 code/main.py infer` บน listing `-O1` แสดง `main` เป็น witness ที่มี frame root และการเปรียบเทียบแสดงห้าการจับคู่จาก `main` เพียงอย่างเดียว

## ผลงานประกอบบทเรียน (Lesson Artifact)

บทเรียนนี้มี `outputs/skill-recovering-data-and-types.md` ใช้มันเพื่อเปลี่ยน listing และ debug build ที่เลือกได้ ให้เป็น struct layout พร้อมหลักฐานของแต่ละ field, stride พร้อมแหล่งที่มา, การเปรียบเทียบกับ DWARF และรายการสิ่งที่ยังไม่รู้ ต้องมีตาราง access, หลักฐาน stride, การตรวจ fold, oracle ของ DWARF เมื่อมี และคำแถลงเรื่องชื่อและ qualifier ที่ไม่มี instruction ใดให้ได้

## ตรวจสอบ (Verify It)

รัน demo และชุดทดสอบที่ deterministic:

```bash
cd phases/13-tools-and-protocols/41-recovering-data-and-types
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

การตรวจสอบควรพิสูจน์ว่า:

- unit header, abbreviation 14 รายการ และ offset ของสมาชิกห้าตัว ตรงกับ `llvm-dwarfdump`
- ชื่อมาถึงผ่านตาราง `.debug_str_offsets` ที่ relocate แล้ว และ `str_offsets_base` กับ `addr_base` ของ unit เป็น 8
- หกฟังก์ชันมี range, `DW_OP_reg6 RBP` และ `DW_OP_fbreg` location ตามที่ dump แสดง และ low address ของมันเท่ากับจุดเริ่มของ function ใน listing
- object ที่ไม่มี `.debug_info` จะ raise และ LEB128 decoder จัดการ `0x78` เป็น -8 ได้
- `pyelftools` และ `lldb` พิมพ์ layout เดียวกันกับ reader
- กฎ psABI, `ctypes`, DWARF และการรันแบบ native ให้ offset `0, 4, 8, 16, 24` และขนาด 32 และ struct ที่จัดลำดับใหม่มีขนาด 24 ไบต์
- listing parser อ่านได้ 13 instruction ใน `bump`, ผูก `R_X86_64_PLT32 bump-0x4` กับ call ที่ `0x194` และพบ backward jump ที่ `0x72`
- memory operand, ความกว้าง, ชนิด และเครื่องหมาย ถูกถอดรหัสจากข้อความ AT&T และ mnemonic ได้
- `bump` ที่ `-O0` อ่าน pointer กลับจาก frame slot และทำ access สามครั้งที่ offset 4
- stride มาจาก `shlq $0x5` ที่ `-O0`, จาก `addq $0x20, %rdx` ที่ `-O1` และจาก load แปดตัวที่ fold ด้วย step 256 ที่ `-O2`
- `label_length` พิสูจน์ pointer ที่ offset 24 โดยการ dereference
- `main` ส่ง frame object หนึ่งตัวที่ offset 0, `0x20` และ `0x40` ที่ `-O0` และเรียกเพียง `printf` ที่ `-O1` เท่านั้น
- ทุก build ตรงกับสมาชิกห้าจากห้าตัวที่มีขนาด 32 และช่องว่างเท่ากับ padding ของ DWARF
- หากไม่ทำ folding build ของ `-O2` จะรายงานเจ็ด field หลังไบต์ที่ 32 และไม่มีขนาด
- demangler สร้าง string `llvm-cxxfilt` ทั้ง 19 รายการกลับมาได้ครบ
- vtable ทั้งสอง, typeinfo record ทั้งสอง และ virtual call ที่ `0x16` resolve เป็น slot 2 และ DWARF เห็นตรงกัน
- C++ object `-O1` คงรูปแบบการเรียกไว้และไม่มี vtable
- capture ของ Ghidra, rizin และ radare2 แสดง struct พร้อม DWARF และแสดง offset ดิบเมื่อไม่มี DWARF
- interactive figure ฝังข้อมูลชุดเดียวกับที่การวิเคราะห์สร้างขึ้น
## รูปแบบความล้มเหลวในระบบจริง (Production Failure Modes)

| ความล้มเหลว | สิ่งที่เครื่องมือที่อ่อนรายงาน | สิ่งที่การวิเคราะห์ต้องพิสูจน์ |
|---|---|---|
| ลูปที่ถูก unroll | แปดฟิลด์ที่ห่างกัน 32 ไบต์ และ struct ขนาด 232 ไบต์ | ก้าวของลูปที่ 256 เท่ากับ 8 เท่าของผลต่างออฟเซ็ตที่ 32 ดังนั้นมีเพียงหนึ่งฟิลด์ที่ออฟเซ็ต 4 |
| การอ่าน stride จากการเพิ่มค่าเพียงครั้งเดียว | `sizeof` 256 จาก `addq $0x100` | ตัวหารร่วมมากของทุกแหล่งที่มาของ stride พร้อม `addq $0x20` ของส่วนท้ายแบบ scalar |
| ฟิลด์ 8 ไบต์ถูกเรียกว่า pointer | `void *` ที่ออฟเซ็ต 24 | การเข้าถึงภายหลังใช้ค่าที่โหลดมาเป็น base หรือไม่ก็ชนิดยังคงเป็น `int64` |
| pointer ถูกเรียกว่า integer | `long` ที่ออฟเซ็ต 24 | การ dereference ที่ `0xfb` ที่บันทึกไว้เป็นหลักฐานของ pointer |
| การเปรียบเทียบแบบแคบ | `char` พร้อมเครื่องหมาย | `cmpb` ไม่มีเครื่องหมาย มีเพียง `movsbl` หรือ `movzbl` เท่านั้นที่มี |
| ฟังก์ชันห้าตัวถูกสมมติว่าใช้ชนิดเดียวกัน | struct เดียวโดยไม่มีหลักฐานของ aliasing | call site ใน `main` ที่ส่ง frame object เดียวกัน หรือการยืนยันอย่างชัดเจนจากนักวิเคราะห์ |
| อ่านสตริงจาก `.debug_str` ด้วยดัชนี | ชื่อที่เป็นขยะจาก relocatable object | `str_offsets_base` พร้อมรายการ `.debug_str_offsets` ที่ถูก relocate แล้ว |
| อ่านแอดเดรสเป็นตัวเลข | `low_pc` เป็น 0 สำหรับทุกฟังก์ชัน | `addrx` ผ่านตาราง `.debug_addr` ที่ถูก relocate แล้ว |
| object DWARF 4 | ตัวอ่านที่ parse header ผิด | ตรวจสอบเวอร์ชันที่ฟิลด์ header ที่สอง; เวอร์ชัน 4 ไม่มีไบต์ `unit_type` |
| ไม่พบ vtable | "คลาสนี้ไม่มี virtual function" | object `-O1` inline ทุก call; object `-O0` มีตารางและ relocation ของมัน |
| อ่าน slot ของ vtable จาก base ที่ผิด | หมายเลข slot ที่คลาดไปสอง | address point อยู่ห่างจาก symbol 16 ไบต์ หลัง offset-to-top และ typeinfo |
| ชื่อ mangled ถูกตัดออก | `Z8describeRK5Shapei` ถูกทิ้งไว้ตามเดิม | `--no-strip-underscore` บน macOS หรือ demangler ที่ตรวจหา `_Z` |
| struct ถูกกำหนดชนิดจากการเดาของเครื่องมือหนึ่ง | `char *param_1` ถูกนำมาใช้เป็นชนิดของฟิลด์ | ความกว้างและการ dereference ที่เขียนเป็นหลักฐาน และชื่อที่ถูกทำเครื่องหมายว่าเป็นการเดา |

## กฎในการปฏิบัติงาน (Operational Rule)

กู้คืนฟิลด์จากการเข้าถึงและ stride จากลูป แล้วแนบคำสั่งที่เกี่ยวข้องกับแต่ละอย่าง ยุบลูปที่ถูก unroll ก่อนที่คุณจะเชื่อถือออฟเซ็ตที่เกินกว่า stride อ่าน DWARF ผ่าน abbreviations และตารางที่ถูก relocate ของมัน ห้ามอ่านด้วยดัชนีเข้า string section เด็ดขาด เปรียบเทียบทีละฟิลด์ และเขียนสมาชิกทุกตัวที่ไม่มีหลักฐาน pointer ทุกตัวที่ยังไม่ได้พิสูจน์ และชื่อทุกชื่อเป็น unknown ในวัตถุ (object) ของ C++ ให้อ่าน vtable จาก relocation ของมัน และอ่าน slot จาก call จากนั้นใช้ DWARF เพื่อยืนยัน slot ที่คุณอ่านได้

## อ่านเพิ่มเติม (Further Reading)

- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, ส่วนที่ 3.1.2: Data Representation](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Procedure Call Standard for the Arm 64-bit Architecture (AAPCS64), ส่วนที่ 5.10: Composite Types](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst)
- [การเขียนโค้ด ARM64 สำหรับแพลตฟอร์มของ Apple](https://developer.apple.com/documentation/xcode/writing-arm64-code-for-apple-platforms)
- [Intel 64 and IA-32 Architectures Software Developer's Manual, Volume 1, ส่วนที่ 3.7.5: Specifying an Offset](https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html)
- [DWARF Debugging Information Format Version 5, ส่วนที่ 2.1, 5.7.6, 7.5.1.1, 7.5.3, 7.5.6](https://dwarfstd.org/doc/DWARF5.pdf)
- [Itanium C++ ABI, ส่วนที่ 2.5 (Virtual Table Layout), 2.9 (Run-Time Type Information), 5.1 (External Names)](https://itanium-cxx-abi.github.io/cxx-abi/abi.html)
- [Microsoft Learn: Decorated names](https://learn.microsoft.com/en-us/cpp/build/reference/decorated-names?view=msvc-170) และ [Name Decoration](https://learn.microsoft.com/en-us/cpp/error-messages/tool-errors/name-decoration?view=msvc-170)
- [คู่มือคำสั่ง llvm-dwarfdump](https://llvm.org/docs/CommandGuide/llvm-dwarfdump.html) และ [คู่มือคำสั่ง llvm-cxxfilt](https://llvm.org/docs/CommandGuide/llvm-cxxfilt.html)
- [Python ctypes: การจัดวางโครงสร้าง, sizeof, alignment](https://docs.python.org/3/library/ctypes.html)
- [Ghidra Data Type Manager](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Base/src/main/help/help/topics/DataTypeManagerPlugin/data_type_manager_description.htm), [Decompiler Concepts](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/main/help/help/topics/DecompilePlugin/DecompilerConcepts.html), [Decompiler Options](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/Decompiler/src/main/help/help/topics/DecompilePlugin/DecompilerOptions.html), และ [รุ่น Ghidra 12.1.4](https://github.com/NationalSecurityAgency/ghidra/releases/tag/Ghidra_12.1.4_build)
- [คู่มือผู้ใช้ IDA 9.1: Types](https://docs.hex-rays.com/9.1/user-guide/types), [โพสต์ประกาศรุ่น IDA 9.4](https://hex-rays.com/blog/ida-9.4-release-a-new-dyld-shared-cache-swift-analysis-new-teams-add-on-and-more-), และ [IDA Free](https://hex-rays.com/ida-free)
- [คู่มือผู้ใช้ Binary Ninja: Types](https://docs.binary.ninja/guide/types/) และ [Binary Ninja 6.0 Krypton](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html)
- [รุ่น radare2 6.2.4](https://github.com/radareorg/radare2/releases/tag/6.2.4) และ [รุ่น rizin v0.9.1](https://github.com/rizinorg/rizin/releases/tag/v0.9.1)
- [คู่มือ GDB: Examining the Symbol Table, ptype /o](https://sourceware.org/gdb/current/onlinedocs/gdb.html/Symbols.html)
- [pyelftools บน PyPI](https://pypi.org/project/pyelftools/)
- [Lee, Avgerinos, Brumley, "TIE: Principled Reverse Engineering of Types in Binary Programs" (NDSS 2011)](https://www.ndss-symposium.org/ndss2011/tie-principled-reverse-engineering-of-types-in-binary-programs/)
- [Noonan, Loginov, Cok, "Polymorphic Type Inference for Machine Code" (PLDI 2016)](https://arxiv.org/abs/1603.05495) และ [ที่เก็บโค้ด retypd](https://github.com/GrammaTech/retypd)
- [Zhang et al., "OSPREY: Recovery of Variable and Data Structure via Probabilistic Analysis for Stripped Binary" (IEEE S&P 2021)](https://ieeexplore.ieee.org/document/9519451/)
- [Chen et al., "Augmenting Decompiler Output with Learned Variable Names and Types" (USENIX Security 2022)](https://www.usenix.org/conference/usenixsecurity22/presentation/chen-qibin)
- [Xie et al., "ReSym: Harnessing LLMs to Recover Variable and Data Structure Symbols from Stripped Binaries" (CCS 2024)](https://dl.acm.org/doi/10.1145/3658644.3670340)
- [Chen et al., "RecStruct" (USENIX Security 2026)](https://www.usenix.org/conference/usenixsecurity26/presentation/chen-yuxin)
