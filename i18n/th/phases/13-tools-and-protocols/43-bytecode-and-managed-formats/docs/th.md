# เกินกว่าโค้ดเนทีฟ: Python, JVM, .NET และ WebAssembly bytecode (Beyond Native Code: Python, JVM, .NET, and WebAssembly Bytecode)

> ไฟล์ bytecode คือโปรแกรมบวกกับบันทึกที่คอมไพเลอร์ทิ้งไว้เกี่ยวกับโปรแกรมนั้น และบทเรียนนี้จะสร้างตัวอ่านที่แสดงให้เห็นว่าแต่ละ container เก็บบันทึกใดไว้บ้าง

**Type:** Build
**Languages:** Python, TypeScript, Java, C#, WebAssembly text
**Prerequisites:** Phase 13 · 32 (ELF from scratch), 33 (disassembly and control flow)
**Time:** ~150 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อ่าน header ขนาด 16 ไบต์ `.pyc` จาก PEP 552 และ unmarshal code object โดยไม่ใช้โมดูล `marshal` สำหรับไฟล์ที่เขียนโดย interpreter สี่เวอร์ชัน
- แยกวิเคราะห์ไฟล์ class ของ JVM ตาม JVMS Chapter 4 ได้แก่ constant pool, fields, methods, attribute `Code` และตารางที่ `javac -g` เพิ่มเข้ามา
- Disassemble JVM opcode ใน `Ledger.class` และตรวจสอบผลลัพธ์กับ `javap -c` บนการ build สี่แบบจาก source เดียวกัน
- อ่าน WebAssembly module ทีละ section, decode ทุก function body และตรวจสอบผลลัพธ์กับ `wasm-objdump -d`
- ไล่อ่าน metadata ตามมาตรฐาน ECMA-335 ของ .NET assembly ตั้งแต่ PE data directory ไปจนถึงแถว `MethodDef` และ CIL ของแต่ละ method โดยตรวจสอบกับ reader library ที่ ILSpy ใช้
- วัดว่า สำหรับหนึ่งฟังก์ชันใน container ห้าแบบ แต่ละฟอร์แมตเก็บชื่อ type และโครงสร้างการควบคุมอะไรไว้บ้าง และทำหายอะไรไป

## ปัญหา (The Problem)

คุณ build `ledger.py` และพบ `ledger.cpython-314.pyc` ใน `__pycache__` คุณถาม agent ว่าไฟล์มีอะไรอยู่ agent รัน decompiler เครื่องมือพิมพ์ `Unsupported opcode` ออกมาพร้อมบรรทัดที่บอกว่า `# WARNING: Decompyle incomplete` agent สรุปว่าไฟล์ถูก obfuscate

ไฟล์นั้นไม่ได้ถูก obfuscate สองไบต์แรกคือ `2b 0e` ซึ่งเป็น word แบบ little-endian ที่มีค่า 3627 นี่คือเลขที่ CPython 3.14 เขียนไว้ ส่วน opcode table ของ decompiler หยุดอยู่ที่ 3.13 เครื่องมือจึงล้าสมัย agent ไม่ได้อ่าน header จึงแยกความต่างนี้ไม่ออก

บทเรียนที่ 33 แสดงให้เห็นว่า native code ทำหายอะไรบ้าง ได้แก่ ชื่อพารามิเตอร์ type และ `switch` ที่กลายเป็น jump table Bytecode container เก็บรายละเอียดได้มากกว่า และแต่ละแบบทำหายต่างกันไป pyc เก็บชื่อตัวแปรทุกตัวแต่ไม่เก็บ type ไฟล์ class เก็บ type และเก็บชื่อ local ก็ต่อเมื่อคุณขอ Wasm module เก็บโครงสร้างการควบคุมไว้ และทิ้งชื่อไปเว้นแต่ custom section จะเก็บชื่อไว้ .NET assembly เก็บชื่อพารามิเตอร์ไว้ในตาราง และเก็บชื่อ local ไว้ในไฟล์แยกต่างหาก คุณจะตัดสินผลลัพธ์ของ decompiler จากคอนเทนเนอร์ใดก็ไม่ได้ จนกว่าจะรู้ก่อนว่า container นั้นเริ่มมาพร้อมบันทึกอะไรบ้าง

บทเรียนนี้สร้างตัวอ่านสี่ตัวด้วยไลบรารีมาตรฐานของ Python แต่ละตัวอ่าน container ตั้งแต่ไบต์แรก แสดงรายการฟังก์ชันหนึ่งรายการ และตรวจสอบกับเครื่องมือของฟอร์แมตนั้นเองบน fixture ที่คุณ build ขึ้น ส่วนสุดท้ายจะนำ `grade` จาก `ledger` มาวางเทียบกันใน container ทั้งห้าแบบ

```figure
re-43-five-containers
```

## pyc header มีสี่ word (The pyc Header Is Four Words)

PEP 552 กำหนด header เป็น word ขนาด 32 บิตสี่ตัว word แรกคือ magic number word ที่สองเป็น bit field ถ้า bit 0 เป็น 1 หมายความว่าไฟล์เป็นแบบ hash-based ถ้า bit 1 เป็น 1 หมายความว่า `check_source`: interpreter จะ hash source ตอน import แล้วเปรียบเทียบ เมื่อ bit 0 เป็น 0 word ที่สามและสี่คือ mtime และขนาดของ source เมื่อ bit 0 เป็น 1 สองword นี้จะเก็บค่า SipHash ขนาด 64 บิตของ source แทน

Magic number อยู่ใน `Include/internal/pycore_magic_number.h` กฎของมันตั้งแต่ 3.11 เป็นต้นมาคือ Python 3.n มีค่าเริ่มต้นที่ 2900 + 50n และการเปลี่ยนแปลง bytecode แต่ละครั้งภายใน release cycle จะเพิ่มค่าขึ้นอีกหนึ่ง ค่าที่เก็บไว้คือเลข 16 บิต ตามด้วย `\r\n` ดังนั้นถ้าเปิด pyc ใน text mode จะได้ magic ที่ผิด ค่าสุดท้ายคือ 3495 สำหรับ 3.11, 3531 สำหรับ 3.12, 3571 สำหรับ 3.13, 3627 สำหรับ 3.14 และ 3666 สำหรับ 3.15 Python 3.15.0 ออกเผยแพร่เมื่อวันที่ 2026-10-09 และไม่ได้ติดตั้งอยู่บนเครื่องที่ build fixture เหล่านี้ ดังนั้นเลขของมันมาจากไฟล์ header ไม่ได้มาจากไฟล์ใดในที่นี้

Fixture มี pyc สองไฟล์ต่อ interpreter `compile_pyc.py` เขียนไฟล์เหล่านี้ด้วย `py_compile.compile(..., dfile="ledger.py")` เพื่อให้ชื่อไฟล์ที่เก็บไว้เป็น `ledger.py` ไม่ใช่ path ของเครื่องที่ build ต่อไปนี้คือ 16 ไบต์แรกของไฟล์ 3.14:

```text
checked-hash   2b 0e 0d 0a  03 00 00 00  c7 16 c7 fc c5 1d 81 01
timestamp      2b 0e 0d 0a  00 00 00 00  8d 60 cf 6a  f1 01 00 00
```

อ่าน timestamp header ทีละ word `03 00 00 00` หรือ `00 00 00 00` คือ flag word `8d 60 cf 6a` คือ 0x6acf608d = 1791975565 ซึ่งเป็น mtime ของ `ledger.py` ตอนที่ไฟล์ถูก build `f1 01 00 00` คือ 497 ซึ่งเป็นขนาด source ไฟล์ที่มีการตรวจสอบ hash จะมี flag เป็น 3 และมีไบต์ของ hash แปดไบต์แทน interpreter ทั้งสี่ตัวเห็นตรงกันทุกค่าใน header ยกเว้น magic word:

| Interpreter | Magic bytes | Word | ขนาดไฟล์ (ไบต์) | `grade.co_code` bytes | `grade` instructions |
|---|---|---|---|---|---|
| 3.11.14 | `a7 0d 0d 0a` | 3495 | 1054 | 80 | 31 |
| 3.12.12 | `cb 0d 0d 0a` | 3531 | 937 | 62 | 26 |
| 3.13.12 | `f3 0d 0d 0a` | 3571 | 943 | 70 | 26 |
| 3.14.6 | `2b 0e 0d 0a` | 3627 | 965 | 96 | 35 |

`read_pyc_header()` ใน `code/main.py` คืนค่าฟิลด์เหล่านี้และระบุเวอร์ชันจาก word `importlib.util.MAGIC_NUMBER` ให้ไบต์สี่ตัวเดียวกันสำหรับ interpreter ที่กำลังรันอยู่ `python3 code/main.py compare` คอมไพล์ source ด้วย `python3.11` ทุกตัวที่พบบน `PATH` โดยเปลี่ยนเป็น `python3.15` สำหรับแต่ละตัวจะพิมพ์ header ที่ตัวอ่านของเราเห็น เทียบกับข้อมูลที่ interpreter นั้นรายงานเกี่ยวกับตัวเองไว้

## Marshal เขียน code object ทีละฟิลด์ (Marshal Writes the Code Object Field by Field)

ไบต์ที่ 16 ของทุก fixture คือ `e3` ซึ่งคือ `0x80 | ord('c')`: type code ของ marshal สำหรับ code object ที่ตั้ง `FLAG_REF` ไว้ ซึ่งบอกให้ตัวอ่านจำ object นั้นไว้สำหรับการอ้างอิง `r` ในภายหลัง เอกสารของ marshal ระบุว่าฟอร์แมตนี้ไม่มีการบันทึกไว้โดยตั้งใจ และ code object ไม่สามารถใช้ข้ามเวอร์ชันได้ ทั้งสองข้อความนี้เป็นจริง แต่ฟอร์แมตยังเล็กพอที่จะอ่านได้ `Python/marshal.c` แสดงรายการ type code ได้แก่ `N` None, `i` int 32 บิต, `s` bytes, `z` และ `Z` สตริง ASCII สั้น, `(` และ `)` tuple, `c` code object, `r` การอ้างอิงย้อนกลับ คอนเทนเนอร์จะจองช่อง reference ของตัวเองก่อนลูกของมัน ตัวอ่านจึงทำตามลำดับเดียวกัน

`w_complex_object()` เขียน code object ตามลำดับที่กำหนดไว้ สำหรับ 3.11 ถึง 3.15 ลำดับคือ `argcount`, `posonlyargcount`, `kwonlyargcount`, `stacksize`, `flags` เป็น int 32 บิต ตามด้วย `code`, `consts`, `names`, `localsplusnames`, `localspluskinds`, `filename`, `name`, `qualname` เป็น object แล้วต่อด้วย `firstlineno` และสุดท้ายคือ `linetable` และ `exceptiontable` ให้ decode module code object ของไฟล์ 3.14 ด้วยมือ เริ่มจากไบต์ที่ 17:

```text
00 00 00 00   argcount 0
00 00 00 00   posonlyargcount 0
00 00 00 00   kwonlyargcount 0
01 00 00 00   stacksize 1
00 00 00 00   flags 0
f3 22 00 00 00   type 's' with FLAG_REF, 34 bytes of co_code follow
80 00  52 06  74 00  52 01  17 00  74 01 ...
```

Code bytes มีสองไบต์ต่อหนึ่ง instruction `80 00` คือ `RESUME 0`, `52 06` คือ `LOAD_CONST 6`, `74 00` คือ `STORE_NAME 0` และ `17 00` คือ `MAKE_FUNCTION` listing 3.14 ใน fixture พิมพ์ประโยคระดับ module ห้าประโยคเดียวกัน หลังจาก `code` จะเป็น constants ซึ่งเก็บ nested code object สี่ตัว และหลังจากนั้นคือ `names`: `('LABELS', 'percent_change', 'grade', 'total', 'grade_label')`

`Unmarshaller` ใน `code/main.py` อ่าน layout นี้และ layout เก่าที่ 3.9 และ 3.10 ใช้ ซึ่ง `nlocals`, `varnames`, `freevars` และ `cellvars` เป็นฟิลด์แยกกัน โดยสร้าง `CodeObject` ที่มีชื่อ attribute เหมือนกับ object จริง `varnames` กรอง `localsplusnames` ตามบิต `CO_FAST_LOCAL` ของ `localspluskinds` สำหรับ `grade` ในทั้งสี่ไฟล์ จะได้ `('score', 'bucket')`, `firstlineno` เป็น 10 และ `linetable` ที่ไม่ว่าง การทดสอบ `test_unmarshaller_agrees_with_the_running_interpreter` เปรียบเทียบทุกฟิลด์กับ `marshal.loads()` บนไฟล์ที่ interpreter ที่กำลังรันอยู่เขียนไว้ ส่วนอีกสามไฟล์ โค้ดของเราอ่านได้ แต่ `marshal` ภายใต้ interpreter นี้อ่านไม่ได้

## สี่ Interpreter, bytecode สี่แบบสำหรับ grade (Four Interpreters, Four Bytecodes for grade)

เอกสารของ dis มีคำเตือนเดียวกันทุกเวอร์ชันว่า bytecode เป็นรายละเอียดการ implement ของ CPython และไม่มีการรับประกันว่าจะคงเดิม fixture แสดงให้เห็นว่าเรื่องนี้หมายความว่าอย่างไรสำหรับโค้ด Python สิบเอ็ดบรรทัด `python3.1N -m dis ledger.py` ถูกบันทึกไว้สำหรับแต่ละ interpreter

ใน 3.11 `grade` เริ่มต้นแบบนี้:

```text
 11           2 LOAD_FAST                0 (score)
              4 LOAD_CONST               1 (10)
              6 BINARY_OP                2 (//)
             10 STORE_FAST               1 (bucket)
 12          12 LOAD_FAST                1 (bucket)
             14 LOAD_CONST               2 (9)
             16 COMPARE_OP               5 (>=)
             22 POP_JUMP_FORWARD_IF_FALSE     2 (to 28)
```

`BINARY_OP` อยู่ที่ offset 6 และ instruction ถัดไปอยู่ที่ 10 สองไบต์ระหว่างกันคือ inline cache entry จาก PEP 659 ซึ่งเป็น specializing adaptive interpreter `COMPARE_OP` ที่ 16 ตามด้วย 22 จึงหมายความว่ามัน ถือ cache entry สองตัว cache เหล่านี้จะถูกซ่อนไว้เว้นแต่คุณจะส่ง `show_caches=True` 3.12 แทนที่ `LOAD_CONST` บวก `RETURN_VALUE` ด้วย `RETURN_CONST`, เปลี่ยนชื่อคำสั่ง jump เป็น `POP_JUMP_IF_FALSE` และลดขนาด `grade` จาก 80 เป็น 62 ไบต์ 3.13 พิมพ์ label ตั้งแต่ `L1` ถึง `L4` แทน offset และเพิ่ม CLI `-C` สำหรับ cache กับ `-O` สำหรับ offset 3.14 ลบ `RETURN_CONST` ออกอีกครั้ง เพิ่ม `LOAD_SMALL_INT` และ `LOAD_FAST_BORROW` และแทรก `NOT_TAKEN` หลังคำสั่ง conditional jump ทุกตัว:

```text
 12         20       LOAD_FAST_BORROW         1 (bucket)
            22       LOAD_SMALL_INT           9
            24       COMPARE_OP             188 (bool(>=))
            26       CACHE                    0 (counter: 0)
            28       POP_JUMP_IF_FALSE        3 (to L1)
            30       CACHE                    0 (counter: 0)
            32       NOT_TAKEN
```

listing ของ `-C -O` แสดง entry `CACHE` จำนวน 13 รายการอยู่ภายใน `grade` โดยมีห้ารายการอยู่หลัง `BINARY_OP` และมีอีกหนึ่งรายการหลัง `COMPARE_OP` แต่ละตัว และอีกหนึ่งรายการหลัง `POP_JUMP_IF_FALSE` แต่ละตัว fixture แบบ adaptive แสดงให้เห็นว่า cache เหล่านี้มีไว้ทำอะไร หลังจากเรียก 200 ครั้ง `dis.dis(grade, adaptive=True)` จะพิมพ์ `RESUME_CHECK` และ `COMPARE_OP_INT` ในตำแหน่งที่ listing แบบปกติเคยเป็น `RESUME` และ `COMPARE_OP` ส่วน `total` จะแสดง `FOR_ITER_LIST`, `BINARY_OP_ADD_INT` และ `JUMP_BACKWARD_NO_JIT` รูปแบบที่ถูก specialize อยู่ในไบต์ `co_code` เดิม pyc จะไม่มีรูปแบบเหล่านี้เลย เพราะการ specialize เกิดขึ้นในหน่วยความจำ

นี่คือเหตุผลที่ decompiler มีเพดานเวอร์ชัน uncompyle6 3.9.3 ระบุว่ารองรับ bytecode ตั้งแต่ Python 1.0 ถึง 3.8 decompyle3 3.9.3 อ่าน 3.7 และ 3.8 xdis 6.3.0 ซึ่งเป็น cross-version disassembler ที่อยู่เบื้องหลังทั้งสองตัว อ่านได้ถึง 3.13 pycdc มี opcode table ถึง `python_3_13.cpp` ในไฟล์ build และเมื่อเจอ opcode ที่ไม่รู้จักจะพิมพ์ `Unsupported opcode` และทำเครื่องหมายว่า output ไม่สมบูรณ์ PyLingual อ้างว่ารองรับทุกเวอร์ชันที่ออกเผยแพร่ตั้งแต่ 3.6 และใช้ interpreter ตั้งแต่ 3.8 ถึง 3.15 เพื่อ compile ใหม่และตรวจสอบผลลัพธ์ของตัวเอง สำหรับไฟล์ 3.14 สามตัวแรกจะปฏิเสธหรือล้มเหลว มีเพียงสองตัวหลังเท่านั้นที่ใช้ได้ อ่าน magic word ก่อนเลือกเครื่องมือทุกครั้ง
## ไฟล์ class เก็บพจนานุกรมของตัวเองไว้ (The Class File Keeps a Dictionary of Itself)

JVMS Java SE 25 หัวข้อ 4.1 ให้โครงสร้างไว้เป็นโครงสร้างเดียว: `magic`, `minor_version`, `major_version`, `constant_pool_count`, constant pool, `access_flags`, `this_class`, `super_class`, interfaces, fields, methods, attributes แมจิกคือ `0xCAFEBABE` virtual machine ของ Java SE 25 รับ major version ตั้งแต่ 45 ถึง 69 และ minor เป็น 65535 หมายถึงไฟล์ที่ใช้ฟีเจอร์ preview ไบต์สิบไบต์แรกของ `Ledger-g.class` คือ `ca fe ba be 00 00 00 41 00 5e` โดย major 65 คือ Java 21 และ `0x5e` = 94 คือจำนวน constant pool `Ledger-jdk25.class` ที่ build ด้วย javac 25.0.2 จากซอร์สเดียวกัน ขึ้นต้นด้วย `ca fe ba be 00 00 00 45` ซึ่งเป็น major 69

constant pool คือที่ที่ไฟล์ class เก็บพจนานุกรมของตัวเอง entry `#13` ใน build `-g` เป็น `Methodref` ที่ชี้ไปยัง class `#8` และ name-and-type `#14` เมื่อตามดัชนีไป จะได้ `Ledger.grade:(I)I` ซึ่งตรงกับที่ `javap -v` พิมพ์ออกมาหลัง `//` descriptor `(I)I` มีพารามิเตอร์ `int` หนึ่งตัวและผลลัพธ์ `int` `([I)I` บน `total` บอกว่าพารามิเตอร์เป็นอาร์เรย์ `int` ทุก method, field และ class ที่โค้ดแตะต้องมี entry แบบนี้ และ verifier ในหัวข้อ 4.10 จะปฏิเสธไฟล์ที่คำสั่งขัดแย้งกับ entry เหล่านี้ คลาส `ClassFile` ใน `code/main.py` อ่าน constant tag ทั้ง 17 แบบจากตาราง 4.4 และนับ `Long` หรือ `Double` เป็นสองช่อง มันจะ raise error เมื่อเจอ tag ที่ไม่รู้จัก และเมื่อมีไบต์ตามหลัง attribute ตัวสุดท้าย

Attributes แขวนอยู่กับ class, field แต่ละตัว, method แต่ละตัว และตัว attribute `Code` เอง JVMS ระบุว่า virtual machine ต้องข้าม attribute ที่ไม่รู้จัก นี่คือเหตุผลที่เพิ่มหรือลบ debug table ได้โดยไม่กระทบ method body คู่มือ javac ระบุว่า `-g` สร้างข้อมูลดีบักทั้งหมดรวมถึงตัวแปรท้องถิ่น, ค่าเริ่มต้นสร้างเฉพาะหมายเลขบรรทัดและชื่อไฟล์ซอร์ส และ `-g:none` ไม่สร้างอะไรเลย ทั้งสาม build วัดค่าเหล่านี้ได้ดังนี้:

| Build | Bytes | Constant pool count | `LineNumberTable` | `LocalVariableTable` | `SourceFile` | `grade` code bytes |
|---|---|---|---|---|---|---|
| `javac -g` | 1832 | 94 | 7 methods | 6 methods | yes | 50 |
| `javac` | 1581 | 82 | 7 methods | none | yes | 50 |
| `javac -g:none` | 1404 | 79 | none | none | no | 50 |

50 code bytes ของ `grade` เหมือนกันทั้งสามไฟล์ และเทสต์ตรวจสอบข้อนี้ สิ่งที่ `-g` เพิ่มให้ `grade` คือหนึ่งแถวของ `LocalVariableTable`: start 0, length 50, slot 0, ชื่อ `score`, descriptor `I` ถ้าไม่มีแถวนี้ decompiler จะเห็น slot 0 เป็นชนิด `int` และต้องคิดชื่อขึ้นมาเอง `StackMapTable` ยังคงอยู่ในทุก build เพราะ verifier ต้องใช้ และ attribute `BootstrapMethods` ก็ยังคงอยู่เพราะ `main` ต่อ string ผ่าน `invokedynamic`

## ถอดรหัส tableswitch ด้วยมือ (Decode tableswitch by Hand)

บทที่ 6 ของ JVMS นิยามแต่ละคำสั่งเป็น opcode หนึ่งไบต์กับ operand ที่ opcode นั้นระบุ branch offset เป็นค่า signed 16 บิตที่คำนวณจากแอดเดรสของ branch opcode ซึ่งต่างจาก x86-64 ที่ displacement คำนวณจากคำสั่งถัดไป `tableswitch` และ `lookupswitch` เริ่มด้วย padding ศูนย์ถึงสามไบต์ เพื่อให้ operand 32 บิตเริ่มที่แอดเดรสที่หารด้วยสี่ลงตัว

ไบต์ของ `grade` จาก pc 4 ใน `Ledger-g.class`:

```text
aa                 tableswitch at pc 4
00 00 00           padding to pc 8
00 00 00 2c        default: 4 + 44 = 48
00 00 00 06        low 6
00 00 00 0a        high 10
00 00 00 2a        case 6:  4 + 42 = 46
00 00 00 28        case 7:  4 + 40 = 44
00 00 00 26        case 8:  4 + 38 = 42
00 00 00 24        case 9:  4 + 36 = 40
00 00 00 24        case 10: 4 + 36 = 40
```

สามสิบหกไบต์ หนึ่งคำสั่ง และทั้ง `switch (score / 10)` พร้อม case ที่ใช้ร่วมกันสำหรับ 9 และ 10 build แบบ native ของ `switch` เดียวกันในบทที่ 33 ต้องมี bounds check, `lea`, `movslq`, `add`, indirect jump และ relocation ห้ารายการในอีก section หนึ่ง ที่นี่เป้าหมายอยู่ในคำสั่งเอง และข้อเท็จจริงที่ว่าเป้าหมายเหล่านั้นอยู่ด้วยกันก็อยู่ในคำสั่งเช่นกัน

`disassemble_jvm()` ครอบคลุม opcode ที่นิยามไว้ 202 ตัวพร้อมความกว้างของ operand, ทำตามกฎ padding และแสดง operand เหมือนที่ `javap` ทำ `compare_with_javap()` แยกวิเคราะห์ข้อความ `javap -c -p` ที่บันทึกไว้ รวมถึงบล็อก `tableswitch` หลายบรรทัด และตรวจ offset, mnemonic และ operand ของทุกคำสั่ง ทั้งสี่ build ตรงกันในคำสั่ง 108 จาก 108 คำสั่ง เทสต์ `test_branch_offsets_are_relative_to_the_branch_instruction` ตรวจว่า `ifne` ที่ pc 1 ไปลงที่ 6, `if_icmpge` ที่ 13 ไปลงที่ 33 และ `goto` ที่ 30 ไปลงกลับที่ 10

radare2 6.2.4 ที่ build จากซอร์สสำหรับบทเรียนนี้ อ่านไฟล์เดียวกัน `rabin2 -I` รายงาน `arch java`, `lang java 21`, `linenum true` และ `lsyms true` ซึ่งเป็นการอ่านของมันเกี่ยวกับเวอร์ชันและ debug table ทั้งสองตาราง `pd 14 @ sym.Ledger.grade` พิมพ์ `tableswitch` พร้อมลูกศรไปยังเป้าหมายทั้งห้า มันยังพิมพ์ `Unable to parse code attribute: 2` ของไฟล์นี้ด้วย ซึ่งเป็นข้อจำกัดที่เครื่องมือระบุเองและเป็นเหตุผลให้ควรใช้ `javap` เป็นตัวตรวจสอบอ้างอิง เมื่อเทียบกับ Python แล้ว decompiler สำหรับฟอร์แมตนี้มีวุฒิภาวะกว่ามาก CFR 0.152 ใช้ MIT license Procyon 0.6.0 และ Vineflower 1.12.0 ใช้ Apache-2.0 และ Vineflower เป็น fork ของ Fernflower ที่รองรับ Java 21 ตัว Fernflower เองอยู่ในรีโพซิทอรี IntelliJ Community JADX 1.5.6 รองรับฟอร์แมต DEX ของ Android และ JD-GUI ปล่อยเวอร์ชันล่าสุดในปี 2019 Harrand, Soto-Valero, Monperrus และ Baudry วัดผลเครื่องมือแปดตัวในปี 2020 ตัวที่ดีที่สุดให้ output ที่ถูกต้องทางไวยากรณ์สำหรับ 84 เปอร์เซ็นต์ของ class และให้ output ที่เทียบเท่าทางความหมายสำหรับ 78 เปอร์เซ็นต์ meta-decompiler ของพวกเขากู้คืนได้ 37.6 เปอร์เซ็นต์ของ class ที่ไม่มีเครื่องมือเดี่ยวตัวใดจัดการได้ ชนิดข้อมูล ชื่อ และ stack ที่ผ่านการ verify ทำให้ฟอร์แมตนี้ decompile ได้ แต่ไม่ได้ทำให้เครื่องมือตัวใดตัวหนึ่งสมบูรณ์

## Wasm module คือรายการของ section (A Wasm Module Is a List of Sections)

core specification นิยาม module เป็น preamble `00 61 73 6d 01 00 00 00`, string `\0asm` และเวอร์ชัน 1 ตามด้วย section แต่ละ section ประกอบด้วย id byte หนึ่งไบต์, ขนาด `u32` ที่เข้ารหัสด้วย LEB128 และเนื้อหา id 1 ถึง 13 คือ section ที่รู้จัก แต่ละตัวมีได้ไม่เกินหนึ่งครั้งและเรียงลำดับ id 0 คือ custom section ที่มีชื่อ และวางได้ที่ใดก็ได้ จำนวนเต็มทั้งหมดใช้ LEB128 ดังนั้น `e4 00` คือ 100 และ `80 08` คือ 1024 `wasm-objdump -h` บน `ledger.wasm` แสดงรายการ section เจ็ดตัว และ `WasmModule` พบ section เดิมทั้งเจ็ดพร้อม payload offset เดิม:

| Section | Payload | Count | ข้อมูลที่เก็บสำหรับ ledger |
|---|---|---|---|
| Type | 10 to 26 | 3 | `(i32) -> nil`, `(i32, i32) -> i32`, `(i32) -> i32` |
| Import | 28 to 39 | 1 | `env.log` ที่มี type 0 |
| Function | 41 to 46 | 4 | type index ของแต่ละฟังก์ชันที่นิยามไว้ |
| Memory | 48 to 51 | 1 | หนึ่งหน้า ไม่มีค่าสูงสุด |
| Export | 53 to 110 | 5 | `memory` และชื่อฟังก์ชันทั้งสี่ |
| Code | 113 to 271 | 4 | body ขนาด 23, 63, 44 และ 23 ไบต์ |
| Data | 273 to 290 | 1 | `F\0D\0C\0B\0A\0` ที่ offset 1024 |

การแยก section Function ออกจาก section Code มีไว้เพื่อให้เบราว์เซอร์เริ่ม compile ได้ก่อนที่ไฟล์ทั้งหมดจะมาถึง แต่ละ code entry ประกอบด้วยขนาด, vector ของการประกาศ local และ expression สำหรับ `grade` vector ของ local คือ `01 7f`: กลุ่มเดียวที่มีหนึ่ง `i32` นั่นคือ `bucket` พร้อม type แต่ไม่มีชื่อ

control flow ถูกจัดโครงสร้างตั้งแต่การสร้าง specification ระบุว่า branch ทำได้เพียงชี้ไปยัง construct ที่ครอบอยู่ `block`, `loop` หรือ `if` เท่านั้น label ถูกกำหนดดัชนีด้วยความลึกของการซ้อน `br_table` ทำ indirect branch ผ่าน operand ที่ใช้ชี้ไปยัง label list ให้ถอดรหัส switch ของ `grade` ที่ file offset `0xa3`:

```text
0e                  br_table
0b                  11 labels follow
04 04 04 04 04 04   buckets 0 to 5: label 4, the outermost block, returns 0
03 02 01 00         buckets 6, 7, 8, 9: labels 3, 2, 1, 0
00                  bucket 10: label 0, shared with 9
04                  default label 4
```

แต่ละ label คือความลึก label 0 คือ `block` ชั้นในสุด และโค้ดหลัง `end` คือ `i32.const 4` ตามด้วย `br 4` ออกจาก result block คำสั่ง `block` หกคำสั่งก่อนตาราง, label สิบเอ็ดตัว และคำสั่ง `br` ห้าคำสั่งหลังตาราง คือทั้ง `switch` และ validator จะปฏิเสธ branch ใดก็ตามที่ออกนอกโครงสร้าง `disassemble_wasm()` ติดตามความลึกเพื่อให้ listing เยื้องแบบ `wasm-objdump` ครอบคลุมทุก opcode ขนาดหนึ่งไบต์ตั้งแต่ `unreachable` ถึง `i64.extend32_s` และตรงกับ `wasm-objdump -d` ที่บันทึกไว้ในคำสั่ง 77 จาก 77 คำสั่งสำหรับทั้งสอง build

ชื่อเป็นสิ่งเดียวที่ module ธรรมดาทิ้งไป `wasm-objdump` ยังคงพิมพ์ `<grade>` เพราะ section Export map string นั้นไปยัง function index 2 และผู้อ่านก็ทำแบบเดียวกัน ชื่อ local ไม่มีอยู่ในไฟล์ 290 ไบต์เลย `wat2wasm --debug-names` เพิ่ม custom section ชื่อ `name` ที่มี subsection สำหรับชื่อ module, ชื่อฟังก์ชัน และชื่อ local ไฟล์ขยายเป็น 425 ไบต์ ผู้อ่านพบ `{0: 'score', 1: 'bucket'}` สำหรับฟังก์ชัน 2 และ `{0: 'values', 1: 'count', 2: 'sum', 3: 'i'}` สำหรับฟังก์ชัน 3 `wasm-strip` ลบ section นั้นออกอีกครั้ง repository tool-conventions อธิบายตัวพาหะอีกสองแบบ DWARF ฝังได้เป็น custom section ชื่อ `.debug_*` และ custom section ชื่อ `sourceMappingURL` สามารถชี้ไปยัง source map ที่หมายเลขคอลัมน์คือ offset ของไบต์ในไบนารี

เครื่องมือเปลี่ยนแปลงไปในปี 2026 wabt 1.0.42 ที่ปล่อยเมื่อ 2026-09-15 ลบ `wasm-decompile` ออก และ build จาก Homebrew บนเครื่องนี้มีเครื่องมือเหลืออยู่สิบเอ็ดตัวพอดี wasm-tools 1.261.0 ให้ `print`, `objdump` และ `demangle` Binaryen version_133 ให้ `wasm-dis` radare2 6.2.4 ก็อ่าน module ได้เช่นกัน `rabin2 -I` ของมันระบุว่า `arch wasm` สัญลักษณ์สำหรับ `grade` เริ่มที่ `0x8e` ซึ่งเป็นจุดที่ vector ของ local เริ่ม ส่วน `wasm-objdump` ติดป้ายฟังก์ชันที่ `0x8b` ซึ่งเป็นจุดที่ฟิลด์ขนาดเริ่ม listing ของมันใช้ mnemonic รุ่นเก่า ได้แก่ `get_local`, `set_local` และ `brtable 11 4 4 ...` พร้อมพิมพ์จำนวน label ไบต์เหมือนกันในทั้งสามเครื่องมือ แต่การสะกดต่างกัน ดังนั้นการเปรียบเทียบต้องระบุเครื่องมือที่ใช้ในการบันทึก งานวิจัยสำหรับบทเรียนนี้ไม่พบ WebAssembly processor module ในไดเรกทอรี processor ของ Ghidra และไม่ได้อ่านรายการนั้นทั้งหมด ปลั๊กอิน third-party ghidra-wasm-plugin v2.4.0 รองรับ Ghidra 12.0 ตัว specification เองเป็นเอกสารที่ยังมีการปรับปรุงอยู่ตลอด หน้า W3C สำหรับ `wasm-core-2` เป็น Candidate Recommendation Draft ลงวันที่ 13 ตุลาคม 2026 ซึ่ง abstract อธิบายรุ่น 3.0 และ editors' draft ก็มีวันที่เดียวกัน
## ECMA-335 Metadata คือฐานข้อมูลของโปรแกรมเอง (ECMA-335 Metadata Is the Program's Own Database)

แอสเซมบลี .NET คือไฟล์ PE `LedgerNet.dll` เริ่มต้นด้วย `MZ` มีสามส่วนชื่อ `.text`, `.rsrc` และ `.reloc` และประกาศ machine `0x14c` เพราะคอมไพเลอร์สร้างโค้ดที่ไม่ผูกกับแพลตฟอร์ม Data directory 14 ของ optional header ซึ่งก็คือ CLR Runtime Header ชี้ไปยัง RVA `0x2008` ECMA-335 II.25.3.3 กำหนด 72 ไบต์ที่ตำแหน่งนั้นไว้ดังนี้:

```text
48 00 00 00   Cb 72
02 00 05 00   MajorRuntimeVersion 2, MinorRuntimeVersion 5
78 21 00 00   MetaData RVA 0x2178
84 07 00 00   MetaData size 1924
01 00 00 00   Flags: COMIMAGE_FLAGS_ILONLY
05 00 00 06   EntryPointToken 0x06000005, MethodDef row 5, which is Main
```

metadata root ที่ RVA `0x2178` เริ่มต้นด้วย signature `42 53 4a 42` ซึ่งอ่านได้เป็น `BSJB` ตามด้วยเวอร์ชัน 1.1 และ string `v4.0.30319` มี stream header ห้าตัวตามมา ได้แก่ `#~` ที่ offset `0x6c` แล้วก็ `#Strings`, `#US`, `#GUID` และ `#Blob` II.24.2 ระบุว่าแต่ละชนิดของ stream จะมีได้ไม่เกินหนึ่งตัว stream `#~` เริ่มต้นด้วยไบต์ `HeapSizes` ซึ่งในที่นี้เป็นศูนย์ ดังนั้น index ของ string, GUID และ blob แต่ละตัวจะกว้างสองไบต์ จากนั้นมี mask 64 บิต `Valid` ที่บอกว่ามี table ใดบ้าง มีบิตที่ตั้งค่าไว้สิบสี่บิต:

| Table | Id | Rows | Row size | แถวเหล่านี้บอกอะไร |
|---|---|---|---|---|
| Module | 0x00 | 1 | 10 | ชื่อโมดูลและ GUID ของมัน |
| TypeRef | 0x01 | 21 | 6 | `System.Object`, `System.Console` และอีก 19 รายการ |
| TypeDef | 0x02 | 4 | 14 | `<Module>`, `Ledger` และ compiler helper อีกสองตัว |
| Field | 0x04 | 2 | 6 | `Labels` และ static array initialiser |
| MethodDef | 0x06 | 6 | 14 | เมธอดห้าตัวและ `.cctor` |
| Param | 0x08 | 5 | 6 | `before`, `after`, `score`, `values`, `score` |
| MemberRef | 0x0a | 16 | 6 | attribute constructor 12 ตัว และเมธอด 4 ตัวที่ `Main` เรียก |
| CustomAttribute | 0x0c | 12 | 6 | attribute ที่คอมไพเลอร์และ SDK เพิ่มเข้ามา |
| StandAloneSig | 0x11 | 3 | 2 | local variable signature สามตัว |
| Assembly, AssemblyRef, ClassLayout, FieldRva, NestedClass | | 1, 2, 1, 1, 1 | | identity, references, layout |

ขนาดของแต่ละแถวไม่ได้ถูกเก็บไว้ที่ไหนเลย II.22 กำหนดชนิดให้แต่ละคอลัมน์ และ II.24.2.6 ให้กฎในการคำนวณขนาด index ของ heap มีขนาดสองหรือสี่ไบต์ขึ้นอยู่กับ `HeapSizes` simple table index มีขนาดสองไบต์เมื่อ table นั้นมีแถวน้อยกว่า 65536 coded index ที่ชี้ได้ n table โดยใช้ tag b บิต จะมีขนาดสองไบต์เมื่อทุก table ที่เกี่ยวข้องมีแถวน้อยกว่า 2^(16-b) `CliAssembly` คำนวณขนาดแถวทั้ง 14 แถวจากกฎเหล่านี้และจำนวนแถว dump ของ System.Reflection.Metadata ในชุด fixture รายงานขนาดและ offset ของ table เดียวกัน ซึ่งเป็นวิธีที่เทสต์ใช้พิสูจน์การคำนวณนี้

III.1.9 กำหนดรูปแบบของ token ไว้ว่า byte สูงสุดคือ table ส่วนสามไบต์ต่ำคือหมายเลขแถวที่เริ่มจาก 1 `0x06000002` คือ `MethodDef` แถวที่ 2 แถวนั้นมี RVA `0x2060` ชื่อ `Grade` และ blob ของ signature `00 01 08 08` ซึ่งประกอบด้วย calling convention แบบ default พารามิเตอร์หนึ่งตัว ค่าที่คืนกลับเป็น `int32` และพารามิเตอร์เป็น `int32` ฟิลด์ `ParamList` ของแถวนี้ชี้ไปยังแถวที่ 3 ของ `Param` ซึ่งมีชื่อว่า `score` เหตุผลที่ ILSpy สามารถพิมพ์ `Grade(int score)` ออกมาจาก release build ที่ถูก strip แล้วได้ก็เพราะ Param table นี่เอง ที่ RVA `0x2060` method body เริ่มต้นด้วย fat header:

```text
13 30         flags 0x13: fat, init locals; size 3 dwords
02 00         MaxStack 2
2d 00 00 00   CodeSize 45
01 00 00 11   LocalVarSigTok 0x11000001
```

`StandAloneSig` แถวที่ 1 เก็บ `07 01 08` คือ `LOCAL_SIG` มีตัวแปรท้องถิ่นหนึ่งตัว และ `int32` ตัวแปรนั้นมีชนิดแต่ไม่มีชื่อ ECMA-335 เก็บชื่อของตัวแปรท้องถิ่นไว้ในรูปแบบ debug interchange ของ Partition V ส่วน .NET SDK จะเขียนชื่อเหล่านั้นลงใน PDB fixture นี้ถูกสร้างด้วย `DebugType` เป็น none ดังนั้นจึงไม่มีทั้ง table และไฟล์ใดเก็บชื่อ `bucket` ไว้ ส่วน `PercentChange` ใช้ tiny header แทน ไบต์แรกของมันคือ `3a` ซึ่งเป็น `0x0e << 2 | 2` มี body ยาว 14 ไบต์ ไม่มีตัวแปรท้องถิ่น และมี stack เริ่มต้นขนาด 8

โค้ด 45 ไบต์ของ `Grade` ถอดรหัสด้วยตาราง opcode ของ Partition III `switch` คือ opcode `0x45` ตามด้วย count `u32` และเป้าหมาย `int32` ตามจำนวนนั้น โดยนับสัมพัทธ์จากคำสั่งที่อยู่หลังตาราง:

```text
IL_0000: 02           ldarg.0
IL_0001: 1f 0a        ldc.i4.s 10
IL_0003: 5b           div
IL_0004: 0a           stloc.0
IL_0005: 06           ldloc.0
IL_0006: 1c           ldc.i4.6
IL_0007: 59           sub
IL_0008: 45 05 00 00 00 08 00 00 00 06 00 00 00 04 00 00 00 02 00 00 00 02 00 00 00
                      switch (IL_0029, IL_0027, IL_0025, IL_0023, IL_0023)
IL_0021: 2b 08        br.s IL_002b
IL_0023: 1a 2a        ldc.i4.4, ret
```

คอมไพเลอร์ลบ 6 ออกก่อนใส่ `switch` ดังนั้น case 6 จึงเป็นเป้าหมายแรก `disassemble_cil()` แสดง token ออกมาเป็นชื่อผ่านตาราง ได้แก่ `ldsfld Labels`, `call Grade`, `call System.Console::WriteLine` และ `ldstr ' '` จาก heap `#US` ตัวตรวจสอบทั้งหมดนี้คือ `MetaDump` ซึ่งเป็นโปรแกรม C# สั้น ๆ ในชุด fixture ที่สร้างบน `System.Reflection.Metadata` ซึ่งเป็นไลบรารีที่อยู่ภายใน ILSpy โปรแกรมนี้พิมพ์จำนวนแถว ขนาด และ offset ของทุก table, RVA, signature, ชื่อพารามิเตอร์ และไบต์ IL ของทุกเมธอด รวมถึง field 226 ตัวของ `System.Reflection.Emit.OpCodes` `compare_with_metadump()` ผ่านการตรวจสอบทั้ง 246 รายการ runtime table มี opcode 218 ตัวบวกกับ placeholder ของ `prefix` อีกแปดตัว ส่วนตาราง ของบทเรียนนี้มี 219 รายการ เพราะรวม `no.` จาก III.2.2 ด้วย ซึ่ง Emit table ไม่เคยมีมาก่อน

เครื่องมือสำหรับรูปแบบนี้: ILSpy 11.0 (MIT, ออกเมื่อ 2026-08-12) ทำงานบน macOS ผ่าน desktop build ของ Avalonia `ilspycmd` 11.1.0.9782 พิมพ์ IL ด้วย `-il` และเลือกเมธอดตาม token ด้วย `-m 0x06000002` dnSpyEx 6.6.0 สืบทอดงานของ dnSpy และทำงานบน Windows เท่านั้น ตัว IL disassembler `ildasm` มาในรูปแบบ NuGet package ไม่ได้อยู่ใน SDK radare2 6.2.4 ก็อ่าน metadata ได้เช่นกัน: `rabin2 -I` บอกว่า `arch cil` และ `class PE32` ส่วน `is` แสดง `Ledger.Grade(int:score):int` พร้อมชื่อพารามิเตอร์และชนิดทั้งสองที่ดึงมาจาก Param table และ signature table แต่ build นี้ไม่มี CIL disassembler fixture นี้ถูกสร้างด้วย .NET SDK 8.0.205 เพราะนั่นคือ SDK ที่ติดตั้งอยู่บนเครื่องที่ใช้ build .NET 10 เป็นเวอร์ชันล่าสุดตั้งแต่ 2025-11-11 และเขียนโครงสร้าง ECMA-335 แบบเดียวกัน

## แต่ละ container เก็บข้อมูลอะไรไว้บ้าง (What Each Container Keeps)

นำ `grade` จากทั้งห้า container มารวมไว้ในตารางเดียว ทุกแถวมาจาก `python3 code/main.py keeps` ซึ่งรัน reader กับ fixture:

| Container | ขนาด body (ไบต์) | ชื่อฟังก์ชัน | ชื่อพารามิเตอร์ | ชนิดพารามิเตอร์และค่าที่คืนกลับ | ชื่อตัวแปรท้องถิ่น | หมายเลขบรรทัด | Control flow |
|---|---|---|---|---|---|---|---|
| ELF object, clang -O0 | 118 | `grade` ใน `.symtab` | ไม่มี | ไม่มี | ไม่มี | ไม่มี ไม่มี section `.debug_*` | jump 5 ตัว และ indirect jump 1 ตัวผ่าน relocation table |
| CPython 3.14 pyc | 96 | `co_qualname` | `score` | ไม่มี | `bucket` | `co_linetable` เริ่มที่บรรทัด 10 | คู่ compare และ `POP_JUMP_IF_FALSE` 4 คู่ |
| JVM class, `javac -g` | 50 | constant pool | `score` ใน `LocalVariableTable` | `(I)I` | ไม่มี นอกจากพารามิเตอร์ | `LineNumberTable` 6 แถว | `tableswitch` 1 ตัว |
| WebAssembly | 63 | Export section | เฉพาะเมื่อมี name section | `(i32) -> i32` | เฉพาะเมื่อมี name section | ไม่มี | block ซ้อนกัน 6 ชั้น, `br_table` 1 ตัว, `br` 4 ตัว |
| .NET assembly | 45 | `MethodDef` | `score` ใน `Param` | `static int32(int32)` | ไม่มี ชนิดข้อมูลอยู่ใน `StandAloneSig` เท่านั้น | ไม่มี หากไม่มี PDB | `switch` 1 ตัว, `br.s` 1 ตัว |

ตารางนี้อธิบายผลลัพธ์ของ decompiler ที่คุณจะเห็น บทเรียนที่ 34 เปรียบเทียบ `int total(const int *, int)` กับ `int total(long param_1, uint param_2)` ที่ Ghidra อนุมานจากโค้ด native เพราะโค้ด native ไม่เก็บคอลัมน์เหล่านี้เลย pyc เก็บชื่อทุกชื่อแต่ไม่เก็บชนิดข้อมูล และ control flow ของมันคือ jump ที่รูปร่างเปลี่ยนไปทุกเวอร์ชัน ดังนั้น Python decompiler จึงพังตามเวอร์ชัน และได้ชื่อกลับมาโดยไม่ต้องลงแรงเพิ่ม class file เก็บชนิดข้อมูลและ verified stack ไว้ เก็บชื่อไว้เมื่อ `-g` เปิดอยู่ และแสดง `switch` เป็นคำสั่งเดียว โมดูล Wasm เก็บโครงสร้างไว้ได้โดยธรรมชาติ ดังนั้น `wasm2wat` จึงเป็นการแปลงไปกลับที่ไม่สูญเสียข้อมูล และสิ่งเดียวที่สูญหายคือชื่อ แอสเซมบลี .NET เก็บคำอธิบายที่สมบูรณ์ที่สุด เพราะ metadata table เป็น normative แต่ก็ยังต้องใช้ PDB เพื่อได้ชื่อของตัวแปรท้องถิ่นอยู่ดี

ตารางนี้บอกคุณว่า decompiler มีข้อมูลอะไรให้ทำงานด้วย และผลลัพธ์แต่ละส่วนเป็นการคัดลอกข้อมูลที่เก็บไว้ หรือเป็นการอนุมานขึ้นมาใหม่ ชื่อพารามิเตอร์ในผลลัพธ์ของ ILSpy คือการคัดลอก ส่วนชื่อตัวแปรท้องถิ่นในผลลัพธ์เดียวกันคือการอนุมาน เว้นแต่จะมี PDB อยู่ด้วย บทเรียนที่ 35 บันทึกความแตกต่างนี้ไว้เป็นระดับความน่าเชื่อถือของแต่ละข้อสรุป

## สร้างเอง (Build It)

รัน demo:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือรายงาน JSON หนึ่งฉบับ สำหรับแต่ละ pyc จะแสดง header ทั้งสองส่วน ขนาดไฟล์และ `grade` จำนวนคำสั่ง ชื่อ opcode จาก listing ที่บันทึกไว้ และว่า interpreter ที่กำลังทำงานอ่านไฟล์นั้นได้หรือไม่ สำหรับแต่ละ class build จะแสดงเวอร์ชัน ขนาด จำนวน debug table และผลการตรวจ `javap` สำหรับแต่ละ Wasm build จะแสดง section, type, ฟังก์ชัน เนื้อหาของ name section และผลการตรวจ `wasm-objdump` สำหรับแอสเซมบลี จะแสดง CLI header, stream, จำนวนแถวของ table, เมธอด และผลการเปรียบเทียบกับ System.Reflection.Metadata ท้ายรายงานมีตาราง keeps และรายชื่อ interpreter ที่พบบน `PATH`

อ่าน `code/main.py` ตามลำดับนี้:

1. `Reader` เก็บ cursor และขนาดของจำนวนเต็ม `uleb()` และ `sleb()` คือ LEB128 reader ที่ Wasm และ blob heap ของ .NET ต้องใช้
2. `read_pyc_header()`, `Unmarshaller` และ `PycFile` อ่าน pyc `parse_dis_text()` อ่าน listing `dis` ที่บันทึกไว้ เพื่อให้การเปรียบเทียบข้ามเวอร์ชันไม่ต้องใช้ interpreter สี่ตัวตอนรันเทสต์
3. `ClassFile` อ่าน class file และ `disassemble_jvm()` ถอดรหัสโค้ดของมัน `parse_javap_code()` และ `compare_with_javap()` คือการตรวจสอบด้วยตัวตรวจ
4. `WasmModule` อ่าน section และ `disassemble_wasm()` ถอดรหัส expression พร้อมความลึกของมัน `compare_with_wasm_objdump()` คือการตรวจสอบด้วยตัวตรวจ
5. `CliAssembly` เดินผ่าน PE, CLI header, metadata root, stream และ table `TABLE_SCHEMAS` และ `CODED_INDEXES` คือ II.22 และ II.24.2.6 ในรูปของข้อมูล `disassemble_cil()` ถอดรหัส body และ `compare_with_metadump()` ตรวจสอบผล
6. `NativeObject` อ่าน ELF เพียงพอที่จะแสดงรายการ function symbol และใช้ listing จากบทเรียนที่ 33 เป็นข้อความ `what_each_keeps()` และ `figure_data()` สร้างการเปรียบเทียบ

ยังมีคำสั่งอีกห้าคำสั่ง `python3 code/main.py pyc FILE`, `class FILE`, `wasm FILE` และ `dll FILE` พิมพ์โครงสร้างและรายการฟังก์ชันทั้งหมดของไฟล์ที่คุณระบุ `python3 code/main.py compare` คอมไพล์ `ledger.py` ด้วย interpreter ทุกตัวบน `PATH` แล้วพิมพ์ผลที่แต่ละตัวเขียนออกมา
## การใช้งาน (Use It)

ใช้ตัวอ่านตามลำดับนี้กับ container ที่คุณสร้างขึ้นเอง

1. อ่านไบต์แรกและระบุรูปแบบไฟล์ สองไบต์ตามด้วย `0d 0a` คือ pyc, `ca fe ba be` คือ class file, `00 61 73 6d` คือ module, `4d 5a` ที่มี data directory 14 ตั้งค่าไว้ คือ assembly
2. อ่าน header แล้วจดเวอร์ชันของ producer ที่ระบุไว้ สำหรับ pyc คือ magic word, สำหรับ class file คือ major version, สำหรับ assembly คือ runtime และ metadata version string
3. ตรวจสอบ decompiler ทุกตัวที่คุณวางแผนจะรัน ว่ารองรับเวอร์ชันนั้นหรือไม่ ก่อนรันจริง บันทึกขีดจำกัดสูงสุดและระบุว่าเอกสารของเครื่องมือกล่าวถึงไว้ที่ใด
4. รันตัวอ่านและเครื่องมือของรูปแบบไฟล์นั้นเองกับไฟล์เดียวกัน แล้วเทียบผลทีละแถว ความไม่ตรงกันคือบั๊กในตัวอ่านหรือการเปลี่ยนแปลงในเครื่องมือ และต้องเข้าใจสาเหตุของทั้งสองกรณีก่อน listing นั้นจึงจะใช้เป็นหลักฐานได้
5. กรอกตาราง keeps สำหรับฟังก์ชันที่คุณสนใจ ทำเครื่องหมายแต่ละข้อเท็จจริงว่า kept หรือ lost และระบุชื่อตาราง attribute หรือ section ที่ข้อเท็จจริงนั้นมาจาก
6. หลังจากนั้นจึงอ่าน output ของ decompiler ทำเครื่องหมายแต่ละชื่อและชนิดข้อมูลว่าเป็นสำเนาของข้อเท็จจริงที่ kept หรือเป็นการอนุมาน

เก็บไฟล์ข้อความ oracle ไว้ข้างๆ container เมื่อ interpreter, JDK, SDK หรือ wabt เปลี่ยนเวอร์ชัน ให้ build ใหม่ด้วย `build_fixtures.sh` และจับผลลัพธ์ใหม่ เพราะ listing ที่เปลี่ยนไปถือเป็น fixture ที่เปลี่ยนไปด้วย

## แล็บเชิงโต้ตอบ (Interactive Lab)

### แล็บ A: อ่าน header แล้วอ่าน code object

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats/code
python3 -q
```

รัน:

```python
from main import *
pyc = load_pyc("ledger.cpython-311.pyc")
pyc.header.to_dict()
pyc.module.names
pyc.functions()["grade"].varnames
len(pyc.functions()["grade"].code)
```

จดค่า magic word ก่อนการเรียกครั้งแรก จากนั้นโหลด `ledger.cpython-314.pyc` และเทียบความยาวของ `code` ทั้งสองค่า แล้วลองใช้ `import marshal; marshal.loads(pyc.data[16:])` กับไฟล์ 3.11 ภายใต้ interpreter ของคุณ และอ่านข้อผิดพลาดที่ได้

### แล็บ B: เส้นทางของ constant pool

```python
cls = load_class("Ledger-g.class")
cls.constant(13)
cls.constant(14)
cls.describe_constant(13)
[row["text"] for row in jvm_listing(cls, "grade")]
```

ไล่ตาม `#13` ไปยัง `#8` และ `#14` แล้วไปยังรายการ `Utf8` ด้วยตัวเองก่อนเรียก `describe_constant` จากนั้นโหลด `Ledger-gnone.class` และเรียก `cls.method("grade").attribute_names()` กับทั้งสองไฟล์ อาร์เรย์ `Code` เหมือนกัน แต่ attribute ไม่เหมือนกัน

### แล็บ C: depth และ label

```python
module = load_wasm("ledger.wasm")
[(row["depth"], row["text"]) for row in wasm_listing(module, "grade")]
module.function_name(2)
load_wasm("ledger-names.wasm").names["locals"][2]
```

หาแถว `br_table` แล้วอ่านค่า depth ของมัน นับแถว `end` ที่อยู่หลังจากนั้น และจับคู่แต่ละแถวกับหมายเลข label ในตาราง จากนั้นเปิด `ledger.wat` แล้วหา `block $six` ที่ label 3 ระบุถึง

### แล็บ D: จาก token ถึงไบต์

```python
asm = load_assembly("LedgerNet.dll")
asm.method("Grade")
body = asm.method_body(asm.method("Grade")["RVA"])
body.fat, body.max_stack, body.code_size, hex(body.local_signature_token)
asm.token_text(0x11000001)
[row["text"] for row in cil_listing(asm, "GradeLabel")]
```

คำนวณ file offset ของ RVA `0x2060` จาก section header ของ `.text` ด้วยตัวเอง แล้วเทียบกับ `asm.rva_to_offset(0x2060)` จากนั้นค้นหา `asm.row(0x08, 3)` และหาว่าชื่อ `score` อยู่ที่ใด

## แล็บปฏิบัติ (Practice Lab)

เพิ่มภาษาต้นทางที่ห้าเข้าไปในการเปรียบเทียบ หรือเพิ่มข้อเท็จจริงที่หกเข้าไปในตาราง

ข้อกำหนด:

- เขียนฟังก์ชันที่มี loop และ local variable ด้วยภาษาที่คุณมี compiler ของมัน เช่น Kotlin ไปเป็น class file หรือ Rust ไปเป็น Wasm module คอมมิต output และ listing ของ oracle พร้อมคำสั่งที่แน่นอนใน `build_fixtures.sh`
- ให้ตัวอ่านที่ตรงกันเห็นพ้องกับ oracle ในทุก instruction เพิ่ม opcode เฉพาะเมื่อ fixture ต้องการเท่านั้น
- ขยาย `what_each_keeps()` ด้วย container ใหม่ และเพิ่มข้อเท็จจริงอีกหนึ่งข้อสำหรับทุก container คือ body นั้นมี exception table หรือ region `try` หรือไม่
- เพิ่ม container ใหม่เข้าไปใน `figure_data()` แล้วสร้าง `site/figures-re-43.js` ขึ้นมาใหม่
- เขียนเทสต์ที่ล้มเหลวเมื่อตัวอ่านรายงานข้อเท็จจริงว่า kept โดยไม่ระบุชื่อตาราง attribute หรือ section ที่เก็บข้อเท็จจริงนั้นไว้

ความสำเร็จคือ `python3 code/main.py keeps` แสดงแถวใหม่พร้อมหลักฐานสำหรับทุกเซลล์ และการเปรียบเทียบกับ oracle ทุกครั้งยังตรงกัน

## ไฟล์ประกอบบทเรียน (Lesson Artifact)

บทเรียนนี้มี `outputs/skill-bytecode-and-managed-formats.md` ใช้มันเพื่อเปลี่ยน bytecode container ให้เป็นรายงาน header, listing ที่ตรวจสอบแล้วของฟังก์ชันหนึ่ง และตารางข้อเท็จจริงที่ทำเครื่องหมายแต่ละชื่อ ชนิดข้อมูล และโครงสร้างว่า kept หรือ lost ต้องใช้เครื่องมือของรูปแบบไฟล์นั้นเองเป็น oracle ตรวจสอบเวอร์ชันก่อนใช้ decompiler ใดๆ และระบุว่าข้อเท็จจริงที่ lost แต่ละรายการเคยอยู่ที่ใด

## ตรวจสอบผลลัพธ์ (Verify It)

รัน demo และชุดทดสอบที่ให้ผลแน่นอน:

```bash
cd phases/13-tools-and-protocols/43-bytecode-and-managed-formats
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

การตรวจสอบควรพิสูจน์ได้ว่า:

- pyc header ทั้งสี่ไฟล์มี magic word 3495, 3531, 3571 และ 3627, flags 3 และ hash ขนาด 8 ไบต์ ส่วนไฟล์ timestamp มี flags 0, mtime 1791975565 และ size 497
- magic word ทุกตัวสำหรับ 3.11 ขึ้นไปอยู่ในช่วงที่กฎ `2900 + 50n` กำหนดให้กับ release นั้น
- unmarshaller คืนค่าชื่อ, constant, code bytes, ชื่อตัวแปร และ line table เหมือนกับ `marshal.loads()` บนไฟล์ที่ interpreter ที่กำลังรันเขียนขึ้น
- ทั้งสี่ไฟล์เก็บชื่อ module, `('score', 'bucket')` ของ `grade`, บรรทัดแรกคือ 10 และ `ledger.py` เป็นชื่อไฟล์
- `grade.co_code` มีขนาด 80, 62, 70 และ 96 ไบต์ในสี่เวอร์ชัน และ listing ที่จับไว้มี 31, 26, 26 และ 35 instruction
- listing 3.11 มี `POP_JUMP_FORWARD_IF_FALSE` ส่วน 3.12 และ 3.13 มี `RETURN_CONST` และ 3.14 มี `LOAD_SMALL_INT`, `LOAD_FAST_BORROW` และ `NOT_TAKEN`
- listing `-C -O` ของ 3.14 แสดง cache entry 13 รายการใน `grade` โดยห้ารายการอยู่หลัง `BINARY_OP` และ listing แบบ adaptive แสดง `COMPARE_OP_INT`
- header ที่ไม่มี `0d 0a`, header ที่ถูกตัดทอน และ body ที่ไม่ใช่ code object ทำให้เกิด `FormatError`
- listing ของ instruction มีเฉพาะสำหรับ pyc ที่ interpreter ที่กำลังรันเขียนขึ้น และตรงกับ output ของ `dis` ที่จับไว้
- class file มี major 65 หรือ 69, ขนาด 1581, 1832, 1404 และ 1581, และจำนวน constant pool 82, 94, 79 และ 82
- constant `#13` resolve เป็น `Method Ledger.grade:(I)I` และ `#47` resolve เป็น `String F`
- JVM disassembler เห็นตรงกับ `javap -c -p` ใน 108 จาก 108 instruction ในทั้งสี่ build
- `tableswitch` ที่ pc 4 มีขนาด 36 ไบต์ โดยมี low 6, high 10, default 48 และ target 46, 44, 42, 40, 40
- ระดับ debug ทั้งสามระดับเปลี่ยนจำนวน attribute และไม่เปลี่ยน code bytes 50 ไบต์ของ `grade`
- target ของ `ifne`, `if_icmpge` และ `goto` คำนวณเทียบกับ branch opcode
- magic ผิด, byte ท้ายไฟล์ที่เกิน และ opcode ที่ไม่ได้นิยาม ทำให้เกิด `FormatError`
- section ทั้งเจ็ดของ Wasm มี payload offset ตามที่ `wasm-objdump -h` แสดง และ build ของชื่อเพิ่ม custom section `name` ที่ตำแหน่ง 293 ถึง 425
- types, import `env.log`, export ห้ารายการ และ data segment ที่ 1024 ถอดรหัสได้ตามที่เขียนไว้ใน `ledger.wat`
- Wasm disassembler เห็นตรงกับ `wasm-objdump -d` ใน 77 จาก 77 instruction ในทั้งสอง build
- `grade` มี block ซ้อนกัน 6 ชั้น, `br_table` ที่มี label `4 4 4 4 4 4 3 2 1 0 0` และ default 4 ที่ depth 6 และ local `i32` หนึ่งตัว
- ชื่อฟังก์ชันมาจาก export เมื่อไม่มี name section และชื่อ local จะมีก็ต่อเมื่อมี name section
- LEB128 `e4 00` คือ 100, `7f` คือ -1, `80 08` คือ 1024 และ block type แสดงผลเหมือน `wasm-objdump`
- preamble ผิด, version 2 และ opcode ที่ไม่รู้จัก ทำให้เกิด `FormatError`
- assembly เป็น PE32 โดยมี machine `0x14c`, CLI header ที่ RVA `0x2008`, runtime 2.5, `ILONLY` และ entry point `0x06000005`
- metadata version คือ `v4.0.30319`, มีห้า stream, และตาราง 14 ตารางมีจำนวนแถวและขนาดแถวตามที่ oracle รายงาน
- .NET reader เห็นตรงกับ System.Reflection.Metadata ใน 246 จาก 246 การตรวจสอบ
- `Grade` มี parameter `score`, signature `static int32(int32)`, fat header ที่มี `MaxStack` 2 และ code bytes 45 ไบต์ และมี local `int32` ที่ไม่มีชื่อหนึ่งตัว
- target ของ CIL `switch`, `br.s`, `ldsfld`, `call` และ `ldstr` และ operand ต่างๆ resolve ผ่านตารางและ heap
- ตาราง opcode ของ CIL ครอบคลุม runtime opcode ทุกตัว และเพิ่มเฉพาะ `no.`
- ตาราง keeps รายงานชื่อ parameter ใน 4 container และไม่มีในโค้ด native และรายงานชนิดข้อมูลใน 3 container
- ทุกบรรทัดของ oracle ใน demo อ่านว่า n จาก n
- interactive figure ฝังข้อมูลชุดเดียวกับที่ `figure_data()` สร้างขึ้น

## รูปแบบความล้มเหลวในระบบจริง (Production Failure Modes)

| ความล้มเหลว | สิ่งที่เครื่องมือที่อ่อนรายงาน | สิ่งที่การวิเคราะห์ต้องพิสูจน์ |
|---|---|---|
| Decompiler เก่ากว่า interpreter | `Unsupported opcode`, output ที่ระบุว่าไม่สมบูรณ์ หรืออ้างว่ามีการ obfuscate | magic word, release ที่มันระบุ และขีดจำกัดสูงสุดที่เครื่องมือเอกสารไว้ |
| อ่าน pyc ด้วย interpreter ที่ผิด | `marshal.loads` เกิด error หรือคืนค่าขยะ | unmarshaller ของเราอ่านชื่อ, constant และขนาดจากไฟล์ 3.9 ถึง 3.15 ใดก็ได้ และ instruction มาจาก `dis` ที่ตรงกัน |
| opcode ที่ถูก specialise ถูกเข้าใจผิดว่าเป็นเนื้อหาของไฟล์ | `COMPARE_OP_INT` ใน listing | pyc เก็บรูปแบบที่ไม่ได้ specialise ส่วนการ specialise เกิดขึ้นในหน่วยความจำหลังจาก warm-up |
| ชื่อ local ถูกรายงานสำหรับ build javac แบบปกติ | `var1`, `var2` ที่ถูกนำเสนอเป็นชื่อในซอร์ส | `LocalVariableTable` มีอยู่เฉพาะเมื่อมี `-g` และ code bytes 50 ไบต์เหมือนกันไม่ว่าจะเป็นกรณีใด |
| target ของ branch คลาดเคลื่อนตามความยาวของ instruction | listing ของ JVM ที่ jump ไปลงกลาง instruction | offset คำนวณเทียบกับ branch opcode และตรวจสอบกับ `javap` |
| ข้าม padding ของ switch | `tableswitch` ที่มี default ผิดและ case ที่เลื่อนไป | padding ศูนย์ถึงสามไบต์ให้ pc ลงตัวที่ 4, 36 ไบต์สำหรับห้า case |
| สมมติว่าชื่อของ Wasm ถูกลบออกแล้ว | "no symbols" | export ตั้งชื่อให้ทุกฟังก์ชันที่ export, ชื่อ local ต้องใช้ section `name`, และ `wasm-strip` ลบเฉพาะ section นั้นเท่านั้น |
| เครื่องมือสามตัว การสะกดสามแบบ | `get_local` เทียบกับ `local.get`, ฟังก์ชันที่ `0x8b` เทียบกับ `0x8e` | bytes เดียวกัน และ listing ที่ใช้ในการเปรียบเทียบถูกจับไว้ |
| เดาขนาดแถวของตาราง | ทุกแถวหลังตารางแรกถูกอ่านผิด | ขนาดแถวจาก `HeapSizes`, จำนวนแถว และความกว้างของ coded index ต้องเท่ากับของ oracle |
| คาดหวังชื่อ local ใน release assembly | `V_0` ที่ถูกนำเสนอเป็นชื่อในซอร์ส | local มีชนิดข้อมูลใน `StandAloneSig` และมีชื่อเฉพาะใน PDB ที่ `DebugType` ไม่ได้เขียนไว้ |
| ตัวอ่านเดาจาก opcode หรือ type code ที่ไม่รู้จัก | mnemonic ที่ดูสมเหตุสมผล | `FormatError` พร้อม offset และการเปรียบเทียบกับ oracle หยุดตรงจุดนั้น |
| oracle ถูกจับมาจาก build อื่น | เทสต์ผ่านบนข้อความเก่า | `build_fixtures.sh` ระบุเวอร์ชันของทุกเครื่องมือ และเขียน `versions.txt` และ `sha256.txt` |

## กฎในการทำงาน (Operational Rule)

อ่าน header ก่อนเสมอ และระบุ producer ที่มันชี้ไป อ่าน container ด้วยตัวอ่านที่ปฏิเสธสิ่งที่มันไม่รู้จัก และตรวจสอบ listing ของมันกับเครื่องมือของรูปแบบไฟล์นั้นเองบนไฟล์เดียวกัน จากนั้นสำหรับทุกชื่อและชนิดข้อมูลใน output ของ decompiler ให้บอกให้ชัดว่า container เก็บข้อมูลนั้นไว้จริง หรือเครื่องมือเป็นผู้อนุมานขึ้นมา
## อ่านเพิ่มเติม (Further Reading)

- [PEP 552: pyc แบบ Deterministic](https://peps.python.org/pep-0552/)
- [CPython `Include/internal/pycore_magic_number.h`](https://github.com/python/cpython/blob/main/Include/internal/pycore_magic_number.h)
- เอกสารโมดูล Python `marshal`](https://docs.python.org/3/library/marshal.html)
- [CPython `Python/marshal.c`](https://github.com/python/cpython/blob/main/Python/marshal.c)
- เอกสารโมดูล Python 3.14 `dis`](https://docs.python.org/3.14/library/dis.html)
- [PEP 659: ตัวแปลภาษาแบบ Specializing Adaptive Interpreter](https://peps.python.org/pep-0659/)
- [PEP 626: หมายเลขบรรทัดที่แม่นยำสำหรับการดีบักและเครื่องมืออื่นๆ](https://peps.python.org/pep-0626/)
- [PEP 790: กำหนดการเผยแพร่ Python 3.15](https://peps.python.org/pep-0790/)
- [uncompyle6 บน PyPI](https://pypi.org/project/uncompyle6/), [decompyle3 บน PyPI](https://pypi.org/project/decompyle3/), [xdis บน PyPI](https://pypi.org/project/xdis/), [pycdc บน GitHub](https://github.com/zrax/pycdc), [PyLingual บน GitHub](https://github.com/syssec-utd/pylingual)
- [ข้อกำหนด Java Virtual Machine, Java SE 25, บทที่ 4: โครงสร้างไฟล์ class](https://docs.oracle.com/javase/specs/jvms/se25/html/jvms-4.html)
- [ข้อกำหนด Java Virtual Machine, Java SE 25, บทที่ 6: ชุดคำสั่งของ Java Virtual Machine](https://docs.oracle.com/javase/specs/jvms/se25/html/jvms-6.html)
- [คู่มือ javac, Java SE 25](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javac.html) และ [คู่มือ javap](https://docs.oracle.com/en/java/javase/25/docs/specs/man/javap.html)
- [CFR](https://www.benf.org/other/cfr/), [Procyon](https://github.com/mstrobel/procyon), [Vineflower](https://github.com/Vineflower/vineflower), [Fernflower ใน intellij-community](https://github.com/JetBrains/intellij-community/tree/master/plugins/java-decompiler/engine), [JADX](https://github.com/skylot/jadx)
- Harrand, Soto-Valero, Monperrus, Baudry, "ความหลากหลายของ Java Decompiler และการนำไปใช้กับ Meta-decompilation" (JSS 2020)](https://arxiv.org/abs/2005.11315)
- ECMA-335, Common Language Infrastructure, ฉบับที่ 6 (มิถุนายน 2012)](https://ecma-international.org/publications-and-standards/standards/ecma-335/)
- รูปแบบ PE, Microsoft Learn](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- System.Reflection.Metadata.Ecma335.TableIndex](https://learn.microsoft.com/en-us/dotnet/api/system.reflection.metadata.ecma335.tableindex)
- ILSpy บน GitHub](https://github.com/icsharpcode/ILSpy), [ilspycmd บน NuGet](https://www.nuget.org/packages/ilspycmd), [dnSpyEx บน GitHub](https://github.com/dnSpyEx/dnSpy)
- ข้อกำหนดหลักของ WebAssembly: Binary Format, Modules](https://webassembly.github.io/spec/core/binary/modules.html) และ [Values](https://webassembly.github.io/spec/core/binary/values.html)
- ข้อกำหนดหลักของ WebAssembly: Custom Sections (name section)](https://webassembly.github.io/spec/core/appendix/custom.html)
- WebAssembly tool-conventions: การดีบัก](https://github.com/WebAssembly/tool-conventions/blob/main/Debugging.md)
- บันทึกการเผยแพร่ wabt 1.0.42](https://github.com/WebAssembly/wabt/releases/tag/1.0.42), [wasm-tools](https://github.com/bytecodealliance/wasm-tools), [Binaryen](https://github.com/WebAssembly/binaryen), [ghidra-wasm-plugin](https://github.com/nneonneo/ghidra-wasm-plugin)
- radare2 บน GitHub](https://github.com/radareorg/radare2) เวอร์ชัน 6.2.4 คอมไพล์จาก source สำหรับบทเรียนนี้
