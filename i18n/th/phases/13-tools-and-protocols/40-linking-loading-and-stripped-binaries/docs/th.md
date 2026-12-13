# การลิงก์ การโหลด และไบนารีที่ถูก strip: PLT, GOT, imports, fixups และการระบุฟังก์ชัน (Linking, Loading, and Stripped Binaries: PLT, GOT, Imports, Fixups, and Function Identification)

> โปรแกรมที่ลิงก์แล้วเรียกฟังก์ชันที่ไม่ได้อยู่ในตัวมันเอง บทเรียนนี้อ่านตารางที่ link editor เขียนไว้สำหรับการเรียกเหล่านั้นในสามรูปแบบ ติดตามการเรียกหนึ่งครั้งไปยังสล็อตที่ loader จะเติมค่า และค้นหาฟังก์ชันของบิลด์หลังจากชื่อของมันถูกลบไปแล้ว

**Type:** Build
**Languages:** Python, TypeScript, C, x86-64 and arm64 assembly
**Prerequisites:** Phase 13 · 32 (ELF from scratch), 33 (disassembly and control flow), 38 (calling conventions)
**Time:** ~160 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ตัดสินจาก relocation record และ symbol table ว่า link editor จะจัดการกับมันอย่างไร: ระยะทางคงที่, PLT entry พร้อม GOT slot หรือ dynamic relocation
- อ่าน dynamic section, PLT และ GOT ของ ELF executable แบบ position-independent และติดตามการเรียกหนึ่งครั้งผ่านมันด้วยสูตรของ psABI
- อ่าน COFF object (file header 20 ไบต์, section entry 40 ไบต์, symbol 18 ไบต์, relocation 10 ไบต์) และ directory ของ import, export และ base relocation ใน PE32+ image
- ถอดรหัส chained fixup chain ของ Mach-O ทีละ word และจับคู่ทุก word กับ `dyld_info`
- ระบุว่า `strip` ลบอะไรออกและอะไรยังคงอยู่ในแต่ละรูปแบบ แล้วรันโปรแกรมที่ถูก strip เพื่อพิสูจน์ว่ายังทำงานได้
- กู้คืนจุดเริ่มต้นของฟังก์ชันจากบิลด์ arm64 ที่ถูก strip ด้วย `LC_FUNCTION_STARTS`, prologue scan และ call target, ให้คะแนนแต่ละวิธีเทียบกับ symbol table ของคู่ที่ไม่ได้ strip และตั้งชื่อฟังก์ชันด้วย signature รูปแบบ FLIRT

## ปัญหา (The Problem)

คุณลิงก์ `main.c` กับ `libledger.dylib` แล้วถาม agent ว่า `main` เรียกฟังก์ชันใดที่ `0x1000005a0` agent ถอดประกอบคำสั่งนั้นและอ่าน `bl 0x100000694` ได้ ที่อยู่นั้นมีข้อมูลสิบสองไบต์: `adrp x16`, `ldr x16, [x16, #0x38]`, `br x16` agent ติดตามการโหลดไปยัง `0x100004038` อ่านข้อมูลแปดไบต์ `00 00 00 00 00 00 10 80` แล้วรายงานว่าเป็นการเรียกผ่าน pointer ที่เสียหายเข้าไปยัง kernel space

จากนั้นคุณ strip บิลด์ static ของโปรแกรมเดียวกัน แล้วถามว่ามีกี่ฟังก์ชัน agent รัน `nm` เห็นชื่อเดียว คือ `__mh_execute_header` และตอบว่ามีหนึ่งฟังก์ชัน

คำตอบทั้งสองอ่านไฟล์ราวกับว่ามันคือโปรเซสที่กำลังทำงานอยู่ word ที่ `0x100004038` คือ chained fixup บิต 63 บอกว่าเป็น bind, สิบสองบิตบอกว่า fixup ถัดไปอยู่ที่ใด และบิตต่ำบอกว่าต้อง bind กับ import ตัวไหน dyld แทนที่ word นั้นด้วยที่อยู่ของ `_puts` ก่อนที่ `main` จะทำงาน ไฟล์ที่ถูก strip สูญเสีย symbol table แต่ยังเก็บ `LC_FUNCTION_STARTS` ไว้ ซึ่งระบุจุดเริ่มต้นของฟังก์ชันทั้งห้าในเก้าไบต์

บทเรียนนี้สร้าง reader ห้าตัวด้วย Python ที่ใช้เฉพาะ standard library: reader สำหรับ COFF ของ object ที่เราคอมไพล์เอง และ reader สำหรับ PE32+ ที่อ่าน directory ของ import, export และ base relocation reader สำหรับ Mach-O ที่อ่าน load command, stub, indirect symbol table, chained fixup chain และ exports trie โดยตรวจทุก word เทียบกับ `dyld_info` reader สำหรับ ELF ที่อ่าน dynamic section, PLT และ GOT พร้อมตัววางแผนที่บอกว่าการลิงก์ PIE ของ object ของเราจะสร้างอะไรบ้าง ตัวค้นหาฟังก์ชันสำหรับบิลด์ที่ถูก strip ที่มีสี่วิธีและคะแนนของแต่ละวิธี และตัวสร้าง signature รูปแบบ FLIRT ที่มี wildcard สำหรับไบต์ของ relocation และ CRC16 ของส่วนท้าย

เครื่องนี้ลิงก์ได้เฉพาะ Mach-O arm64 executable และ dylib ถูกลิงก์, strip และรันแล้ว ส่วน ELF และ COFF object ถูกคอมไพล์ที่นี่ด้วย `clang -target` และไม่มี link editor ของ ELF หรือ PE ติดตั้งอยู่ ดังนั้น image ที่ลิงก์แล้วสองตัวในรูปแบบนั้นถูกเขียนไบต์ต่อไบต์จากข้อกำหนดด้วยสคริปต์ Python สองตัวในโฟลเดอร์ fixtures `llvm-objdump` อ่านไฟล์เหล่านั้น และ library probe ก็อ่านด้วยเช่นกัน ไฟล์เหล่านั้นไม่ได้ถูกรัน และข้อความจะระบุไว้ในจุดที่สำคัญ

```figure
re-40-call-through-three-formats
```

## Link editor ทำอะไรกับ relocation (What the Link Editor Does With a Relocation)

บทที่ 32 อ่าน relocation record และบทที่ 33 นำ `S + A - P` ไปใช้กับ `lea` record หนึ่งระบุ ตำแหน่ง `P`, ชนิด, symbol `S` และ addend `A` x86-64 psABI Table 4.9 ให้สูตรหนึ่งสูตรต่อชนิด โดยที่ `L` คือตำแหน่งของ PLT entry ของ symbol, `G` คือ offset ของ GOT ของมัน, `GOT` คือที่อยู่ของ GOT และ `B` คือ load base ของ image มีสามผลลัพธ์ที่ครอบคลุม object ของเรา

link editor เขียนค่าลงในฟิลด์ และ record นั้นหายไป `R_X86_64_PC32` ที่อ้างถึง symbol ซึ่งนิยามอยู่ในอินพุตคือกรณีนี้ ระยะห่างระหว่างสองไบต์ใน image เดียวกันไม่เปลี่ยน ไม่ว่า load address จะเป็นเท่าใด

link editor สร้าง PLT entry และ GOT slot `R_X86_64_PLT32` ที่อ้างถึงฟังก์ชันที่ไม่ได้นิยามคือกรณีนี้ การเรียกได้รับ `L + A - P` ซึ่งคือระยะไปยัง entry นั้น entry จะกระโดดผ่าน slot record `R_X86_64_JUMP_SLOT` ใน `.rela.plt` บอก dynamic linker ให้เติม slot

link editor เก็บ relocation ไว้ให้ loader `R_X86_64_64` คือที่อยู่แบบ absolute ขนาดแปดไบต์ และ executable แบบ position-independent จะไม่รู้ที่อยู่ของมันจนกว่าจะโหลด record จึงกลายเป็น `R_X86_64_RELATIVE` ที่มีสูตร `B + A` ใน `.rela.dyn`

`main-x86_64-O1.o` มี 18 record: 14 ใน `.text`, 2 ใน `.data.rel.ro` และ 2 ใน `.rodata` `plan_dynamic_link()` ใน `code/main.py` นำกฎทั้งสามข้อมาใช้กับมันทั้งหมดร่วมกับ `ledger-x86_64-O1.o`:

| Record | จำนวน | การตัดสินใจ | เหตุผล |
|---|---|---|---|
| `R_X86_64_PC32` ถึง `.rodata`, `.L.str`, `fns`, ตารางใน `.rodata` | 16 | ใส่ในตำแหน่งเดิม | symbol ถูกนิยามในอินพุต |
| `R_X86_64_PLT32` ถึง `percent_change`, `grade`, `total`, `grade_label` | 4 | direct, ไม่มี PLT | นิยามใน `ledger-x86_64-O1.o` ดังนั้น link editor จึงลด PLT32 เป็น PC32 |
| `R_X86_64_PLT32` ถึง `puts` สองครั้ง และ `printf` สองครั้ง | 4 | PLT entry และ GOT slot | ไม่ได้นิยาม จัดหาโดย shared library |
| `R_X86_64_64` ถึง `grade` ใน `fns[]` | 2 | `R_X86_64_RELATIVE` | ฟิลด์แบบ absolute ใน PIE |

import สองตัวให้ `.plt` ขนาด 48 ไบต์ (PLT0 บวกสอง entry ขนาด 16 ไบต์), `.got.plt` ขนาด 40 ไบต์ (สาม slot สำรองบวกอีกสอง) และ `.rela.plt` ขนาด 48 ไบต์ relocation แบบ relative สองตัวให้ `.rela.dyn` ขนาด 48 ไบต์ ตัวเลขเหล่านี้มาจากข้อกำหนดที่นำมาใช้กับ record ของเรา `tiny-dyn-x86_64` ที่สร้างด้วยมือทำส่วน PLT ของแผนนี้สำหรับ import สองตัวเดียวกัน และขนาดของมันตรงกับแผน

คอมไพเลอร์เขียน `PLT32` ทุกครั้งที่มีการเรียก ไม่ว่าฟังก์ชันจะถูกนิยามหรือไม่ นับตั้งแต่ binutils 2.31 (H.J. Lu, 2018-02-13) และ LLVM 7.0.0 (D43383, 2018-02-20) link editor เป็นผู้ตัดสินใจ ดังนั้น `PLT32` ใน object จึงบอกว่า "เป็นการเรียก" และไม่บอกเลยว่าจะมี PLT entry หรือไม่ มีชนิดอีกสองชนิดที่ปรากฏในบิลด์อื่น `R_X86_64_GOTPCRELX` และ `R_X86_64_REX_GOTPCRELX` (`G + GOT + A - P`) ขอ GOT slot โดยไม่มี PLT ซึ่ง `-fno-plt` สร้างขึ้น และ link editor อาจผ่อนลงเป็น `lea` หรือ `call` แบบ direct เมื่อ symbol เป็น local (psABI Appendix B) `R_X86_64_32` และ `R_X86_64_32S` เก็บที่อยู่ไว้ใน PIE ไม่ได้ และการลิงก์จะล้มเหลว ไม่มีชนิดใดปรากฏใน object ทั้งสองของเรา
## Dynamic Section, PLT และ GOT (The Dynamic Section, the PLT, and the GOT)

gABI บทที่ 5 ระบุว่า executable ที่เข้าร่วมใน dynamic linking จะมี program header `PT_INTERP` หนึ่งรายการ ซึ่งต้องอยู่ก่อน loadable segment ใดๆ และมี `PT_DYNAMIC` หนึ่งรายการ ซึ่งครอบคลุม section `.dynamic` โดย section นี้เป็นอาร์เรย์ของคู่ `Elf64_Dyn` ซึ่งประกอบด้วย tag แบบมีเครื่องหมายและ value และจบด้วย `DT_NULL`

`tiny-dyn-x86_64` มีขนาด 5,184 ไบต์ เขียนโดย `build_tiny_dyn_elf.py` ตามที่ระบุใน gABI และ psABI dynamic section ของไฟล์นี้มีสิบสองคู่ที่ `0x1000`:

| Tag | หมายเลข | Value | ความหมาย |
|---|---|---|---|
| `DT_NEEDED` | 1 | `libc.so.6` | offset ใน string table, `0xb`, ไลบรารีที่ต้องโหลด |
| `DT_HASH` | 4 | `0x1a0` | SysV hash table |
| `DT_STRTAB` | 5 | `0x188` | `.dynstr` |
| `DT_SYMTAB` | 6 | `0x140` | `.dynsym`, 24 ไบต์ต่อรายการ |
| `DT_STRSZ` | 10 | `0x15` | สตริงขนาด 21 ไบต์ |
| `DT_SYMENT` | 11 | `0x18` | 24 |
| `DT_PLTGOT` | 3 | `0x10c0` | `.got.plt` |
| `DT_PLTRELSZ` | 2 | `0x30` | เรคอร์ดขนาด 24 ไบต์สองรายการ |
| `DT_PLTREL` | 20 | 7 | เรคอร์ดเหล่านี้เป็น `DT_RELA` |
| `DT_JMPREL` | 23 | `0x1b8` | `.rela.plt` |
| `DT_FLAGS_1` | `0x6ffffffb` | `0x08000000` | `DF_1_PIE`, GNU tag |
| `DT_NULL` | 0 | 0 | จุดสิ้นสุด |

gABI อธิบายเหตุผลที่ `DT_JMPREL` แยกออกมา: section นี้ "เก็บ address ของ relocation entry ที่เกี่ยวข้องกับ procedure linkage table เท่านั้น การแยก relocation entry เหล่านี้ออกมาทำให้ dynamic linker ข้ามมันไปได้ระหว่างการเริ่มต้น process หากเปิดใช้ lazy binding" `DF_BIND_NOW` ใน `DT_FLAGS`, `DF_1_NOW` ใน `DT_FLAGS_1` หรือ `LD_BIND_NOW` ใน environment จะปิด lazy binding และ dynamic linker จะประมวลผล relocation เหล่านั้นตอนเริ่มต้น

### PLT0 และ entry ของ puts

psABI หัวข้อ 5.2 แสดงรูปแบบสองแบบใน Figure 5.2 นี่คือไบต์ของไฟล์เรา:

```text
     1f0: ff 35 d2 0e 00 00    pushq  0xed2(%rip)      # 0x10c8 = GOT+8
     1f6: ff 25 d4 0e 00 00    jmpq   *0xed4(%rip)     # 0x10d0 = GOT+16
     1fc: 0f 1f 40 00          nopl   (%rax)

     200: ff 25 d2 0e 00 00    jmpq   *0xed2(%rip)     # 0x10d8 = GOT+24, the slot for puts
     206: 68 00 00 00 00       pushq  $0x0             # index 0 into DT_JMPREL
     20b: e9 e0 ff ff ff       jmp    0x1f0            # PLT0
```

ลองคำนวณดูหนึ่งครั้ง RIP-relative displacement นับจากคำสั่งถัดไป `0x1f6 + 0xed2 = 0x10c8` ซึ่งคือ `.got.plt + 8` `0x1fc + 0xed4 = 0x10d0` ซึ่งคือ `.got.plt + 16` `0x206 + 0xed2 = 0x10d8` คือ slot ที่สี่ `0x210 - 0x20 = 0x1f0` คือ PLT0 ทุก entry ยาว 16 ไบต์ ดังนั้น entry ของ `exit` เริ่มที่ `0x210` ทำการ push `$0x1` และอ่าน `0x10e0`

GOT สงวนไว้สาม slot psABI 5.2: entry ศูนย์เก็บ address ของ `_DYNAMIC` และ "entry ที่หนึ่งและสองใน global offset table ก็ถูกสงวนไว้เช่นกัน" `.got.plt` ของเราอ่านได้ `0x1000, 0, 0, 0x206, 0x216` glibc ใส่ `struct link_map` ของตัวเองใน slot หนึ่ง และ `_dl_runtime_resolve` ใน slot สอง ตอนที่โหลดไฟล์ Slot สามเก็บ `0x206` ในไฟล์ ซึ่งก็คือ `pushq` ภายใน `puts@plt` psABI: slot นั้น "เริ่มต้น ... เก็บ address ของคำสั่ง pushq ที่ตามมา"

ดังนั้นการเรียกครั้งแรกจะรัน `call 0x200`, `jmpq *0x10d8` ไปลงที่ `pushq $0`, `jmp 0x1f0` push GOT+8 แล้วกระโดดผ่าน GOT+16 เข้าไปใน resolver ซึ่งอ่านเรคอร์ด 0 ของ `DT_JMPREL`, `R_X86_64_JUMP_SLOT puts` ค้นหา `puts` ใน `libc.so.6` เขียน address ของมันลงใน `0x10d8` แล้วกระโดดไปที่นั่น การเรียกครั้งที่สองรัน `call`, `jmpq *0x10d8` แล้วไปถึงปลายทาง Drepper เขียนว่า "overhead สำหรับการเรียกทุกครั้งยกเว้นครั้งแรกจึง 'เพียง' การกระโดดทางอ้อมหนึ่งครั้ง" เชิงอรรถของ psABI เกี่ยวกับ `%r11` อธิบายการเลือก register หนึ่งตัวในบทเรียนที่ 38: มันเป็น scratch register ดังนั้น "โค้ดใน PLT ไม่จำเป็นต้อง spill register ใดๆ"

จุดเรียกใน `.text` อ่าน `e8 d4 ff ff ff` ที่ `0x227` และ `0x22c - 0x2c = 0x200` `llvm-objdump` พิมพ์ `callq 0x200 <puts@plt>` ให้ และระบุชื่อ entry จากเรคอร์ด `.rela.plt` ซึ่งเป็นวิธีเดียวกับที่ `plt_entries()` ระบุชื่อ

### สิ่งที่ไฟล์นี้ไม่มี

ไฟล์นี้ไม่มี `PT_GNU_RELRO` Jakub Jelinek เสนอ RELRO ในลิสต์ของ binutils เมื่อ 2004-01-06: ย้าย section ที่ถูกเขียนเฉพาะระหว่าง relocation ไปไว้ที่จุดเริ่มต้นของ writable segment เพื่อให้ dynamic linker `mprotect` ให้เป็น read-only ได้ภายหลัง linker script เริ่มต้นของ GNU ld ใส่ `.init_array`, `.fini_array`, `.data.rel.ro`, `.dynamic` และ `.got` ไว้ภายใน และเก็บเฉพาะสาม slot ที่สงวนไว้ของ `.got.plt` ไว้ภายใน ซึ่งมีขนาด 24 ไบต์ เพราะ slot อื่นถูกเขียนแบบ lazy นี่คือ partial RELRO `-z now` ตั้งค่า `DF_BIND_NOW` และย้าย `.got.plt` ทั้งหมดเข้าไปภายใน ซึ่งคือ full RELRO เพราะไม่มีอะไรถูกเขียนหลังจากเริ่มต้น `_dl_protect_relro` ของ glibc เรียก `mprotect(start, end - start, PROT_READ)` บนช่วงที่จัดแนวตาม page `-fno-plt` ไปอีกขั้นในฝั่งคอมไพเลอร์: การเรียกจะผ่าน `jmpq *name@GOTPCREL(%rip)` ทำให้ lazy binding เป็นไปไม่ได้ และคู่มือของ GCC ระบุว่า "สัญลักษณ์ภายนอกทั้งหมดถูก resolve ตอนโหลด"

ไฟล์นี้ไม่มี version section เช่นกัน การ link กับ `libc.so.6` จริงจะเพิ่ม `.gnu.version` ซึ่งมี `Elfxx_Half` หนึ่งรายการต่อ entry ของ `.dynsym` และ `.gnu.version_r` ซึ่งมี `Verneed` สำหรับแต่ละไลบรารีพร้อมเรคอร์ด `Vernaux` สำหรับแต่ละชื่อ version `printf@GLIBC_2.2.5` หมายความว่า: entry ของ `printf` ใน `.gnu.version` เก็บ index โดย `Vernaux` ที่มี `vna_other` เท่ากับ index นั้นมี `vna_name` "GLIBC_2.2.5" ภายใต้ `Verneed` ที่มี `vn_file` เป็น "libc.so.6" Index 0 คือ local, 1 คือ global และบิต 15 (`VERSYM_HIDDEN`, `0x8000`) ซ่อน version จาก link editor

Hash table เป็น SysV `DT_HASH` ที่มี bucket เดียวและ chain สามรายการ ขนาด 24 ไบต์ dynamic linker ต้องใช้ `DT_HASH` หรือ `DT_GNU_HASH` เพื่อค้นหา symbol ในไฟล์ ไฟล์นี้ไม่ export อะไรเลย และไม่ได้รันที่นี่ ดังนั้นการที่ glibc ยอมรับ table ที่มี bucket เดียวหรือไม่จึงยังไม่ได้ตรวจสอบ

### .dynsym, .symtab และ strip

gABI กำหนดให้ `.dynsym` และ `.dynstr` เป็น allocated section ส่วน `.symtab` และ `.strtab` เป็น unallocated section dynamic linker อ่านคู่แรกและไม่เคยอ่านคู่หลัง Drepper: "symbol table ปกติไม่ได้ถูกใช้ตอน run-time จึงไม่จำเป็นต้อง strip มันออกจากไบนารี มันไม่มีผลต่อประสิทธิภาพ"

`strip --strip-all` ของ GNU ลบ `.symtab`, `.strtab`, `.debug_*` และ `.comment` Allocated section ทุกตัวยังอยู่: `.interp`, `.dynsym`, `.dynstr`, `.gnu.hash`, `.gnu.version*`, `.rela.dyn`, `.rela.plt`, `.plt`, `.text`, `.rodata`, `.eh_frame`, `.init_array`, `.dynamic`, `.got`, `.got.plt`, `.data`, `.bss` และ note section Section header ยังอยู่ เว้นแต่คุณเพิ่ม `--strip-section-headers` (binutils 2.41) หรือรัน `llvm-strip --strip-sections` `--strip-debug` เก็บ symbol ไว้ `--only-keep-debug` เขียนไฟล์ debug ที่ `--add-gnu-debuglink` อ้างชื่อจากไฟล์ที่ถูก strip โดยมี CRC32 ใน `.gnu_debuglink` และ `ld --build-id` เขียน `.note.gnu.build-id` เพื่อให้ debugger จับคู่ทั้งสองไฟล์ได้

## COFF Object (The COFF Object)

`clang -target x86_64-pc-windows-msvc -O1 -fno-asynchronous-unwind-tables -c` สร้าง `main-x86_64.obj` และ `ledger-x86_64.obj` หน้า PE Format นิยาม object ไว้ดังนี้: file header ขนาด 20 ไบต์, ไม่มี optional header, section table ที่แต่ละ entry ขนาด 40 ไบต์, symbol table ที่แต่ละเรคอร์ดขนาด 18 ไบต์ และ relocation record ขนาด 10 ไบต์ต่อ section

`CoffObject` ใน `code/main.py` อ่านทั้งสี่ส่วน file header ระบุ machine `0x8664`, 10 section, 37 symbol record, `SizeOfOptionalHeader` 0 section table มีชื่อ `.text`, `.data`, `.bss`, หก section ที่ชื่อ `.rdata` และ `/16` ชื่อที่ขึ้นต้นด้วย `/` เป็น offset ฐานสิบใน string table ซึ่งเริ่มต้นด้วยค่าขนาดสี่ไบต์ของตัวเอง `/16` resolve ได้เป็น `.llvm_addrsig` ซึ่งเป็นชื่อที่ `llvm-objdump -h` พิมพ์ออกมา

Record ทั้ง 37 รายการรวม auxiliary record ด้วย section symbol (storage class 3) มี auxiliary record หนึ่งรายการที่เก็บความยาวของ section, จำนวน relocation, checksum และ COMDAT selection ห้าใน section `.rdata` มี selection 2 คือ "any" และเก็บ string literal อย่างละหนึ่งตัวภายใต้ชื่อที่ผ่านการ mangle แบบ MSVC: `??_C@_04JDDJEAHN@even?$AA@` คือสตริง "even" link editor เก็บไว้หนึ่งสำเนาของแต่ละตัว เรคอร์ดสุดท้ายคือ `.file` พร้อม auxiliary record "main.c" `llvm-objdump -t` พิมพ์รายการเหล่านี้เป็น `[ 0]`, `AUX scnlen ...`, `[ 2]` และต่อไปเรื่อยๆ โดยข้าม index ของ auxiliary record และ test จะเปรียบเทียบคู่ index กับชื่อของเรากับข้อความนั้น

Relocation: 14 รายการ `IMAGE_REL_AMD64_REL32` ใน `.text` และ 4 รายการ `IMAGE_REL_AMD64_ADDR64` ใน `.rdata` `REL32` คือ "address แบบ relative 32 บิตจากไบต์ที่ตามหลัง relocation" นั่นคือ `R_X86_64_PC32` ที่มี `-4` ฝังอยู่ในตัว: เรคอร์ด ELF มี addend `-4` เพราะเรคอร์ดมีฟิลด์ addend ส่วนเรคอร์ด COFF ไม่มี `ledger-x86_64.obj` มีสาม `REL32` ที่ `0x36`, `0x84` และ `0x93` และ `ledger-x86_64-O1.o` ของบทเรียนที่ 32 ก็มีสาม `R_X86_64_PC32` ที่ offset ทั้งสามค่าเดียวกัน โค้ดเหมือนกัน และสองรูปแบบต่างกันเพียงตำแหน่งที่เขียนเลขสี่ `ADDR64` เป็น address แบบ absolute ขนาดแปดไบต์ ซึ่งคือ table ของ pointer ไปยังสตริง `labels` และมันกลายเป็น base relocation ใน image เหมือนที่ `R_X86_64_64` กลายเป็น `R_X86_64_RELATIVE`

| | ELF `Elf64_Rela` | COFF relocation | Mach-O `relocation_info` |
|---|---|---|---|
| ขนาดเรคอร์ด | 24 ไบต์ | 10 ไบต์ | 8 ไบต์ |
| ฟิลด์ | offset, type และ symbol ใน `r_info`, addend | offset, symbol index, type | address ตามด้วยคำ 32 บิตที่ประกอบด้วย symbolnum:24, pcrel:1, length:2, extern:1, type:4 |
| addend | ระบุชัดเจน | ไม่มี อยู่ในฟิลด์ | ไม่มี หรือมีเรคอร์ด `ARM64_RELOC_ADDEND` ก่อนเรคอร์ดจริง |
| การเรียก `puts` | `R_X86_64_PLT32 puts-0x4` | `IMAGE_REL_AMD64_REL32 puts` | `ARM64_RELOC_BRANCH26 _puts` |
## อิมเมจ PE: Imports, Exports และ Base Relocations (The PE Image: Imports, Exports, and Base Relocations)

`tiny-x86_64.exe` มีขนาด 2,560 ไบต์ เขียนโดย `build_tiny_pe.py` มีหน้าที่เหมือนกับ tiny ELF คือเรียก `puts` และ `exit` จาก `msvcrt.dll` นอกจากนี้ยัง export ชื่อหนึ่งชื่อและมี base relocation หนึ่งรายการ ดังนั้นไดเรกทอรีทั้งสามที่บทเรียนนี้ต้องใช้จึงมีครบ `pefile` เวอร์ชัน 2024.8.26 และ `llvm-objdump -p` อ่านไฟล์นี้ได้ทั้งคู่ และ capture ทั้งสองชุดเป็น fixture

ไล่อ่าน header ทีละส่วน MS-DOS stub ขึ้นต้นด้วย `MZ` และที่ offset `0x3c` มี `e_lfanew`, `0x40` ถัดมาที่ `0x40` คือ signature `PE\0\0` จากนั้นเป็น COFF file header: machine `0x8664`, 4 sections, `SizeOfOptionalHeader` 240, characteristics `0x22` (executable image, large address aware) optional header ขึ้นต้นด้วยฟิลด์ `Magic` ซึ่งมีค่า `0x20b` หมายถึง PE32+ `AddressOfEntryPoint` คือ `0x1000`, `ImageBase` คือ `0x140000000`, `SectionAlignment` `0x1000`, `FileAlignment` `0x200`, `SizeOfImage` `0x5000`, `Subsystem` 3 (console) `DllCharacteristics` `0x8160` ถอดรหัสได้เป็น `HIGH_ENTROPY_VA 0x0020`, `DYNAMIC_BASE 0x0040`, `NX_COMPAT 0x0100` และ `TERMINAL_SERVER_AWARE 0x8000` จากนั้นเป็น data directory 16 รายการ แต่ละรายการประกอบด้วย RVA และ size มีการตั้งค่าไว้สี่รายการ ได้แก่ Export ที่ `0x2080` ขนาด `0x4d`, Import ที่ `0x2000` ขนาด `0x28`, Base Relocation ที่ `0x4000` ขนาด `0xc` และ IAT ที่ `0x2040` ขนาด `0x18`

แอดเดรสในอิมเมจเป็น RVA คือ offset จาก load base ตาราง section ทำหน้าที่แมปค่าเหล่านี้ไปเป็น file offset: `.text` RVA `0x1000` อยู่ที่ไฟล์ `0x200`, `.rdata` RVA `0x2000` อยู่ที่ `0x400`, `.data` RVA `0x3000` อยู่ที่ `0x600`, `.reloc` RVA `0x4000` อยู่ที่ `0x800` `PeImage.rva_to_offset()` คือตารางนั้นเอง

### ไดเรกทอรี import

ที่ RVA `0x2000` มีอาร์เรย์ของ import descriptor ขนาด 20 ไบต์ โดยปิดท้ายด้วย descriptor ที่เป็นศูนย์ ของเรามีหนึ่งรายการ: Import Lookup Table `0x2028`, timestamp 0, forwarder chain 0, name `0x2068`, Import Address Table `0x2040` name RVA ชี้ไปที่ "msvcrt.dll" lookup table เก็บ entry ขนาด 64 บิต ปิดท้ายด้วยศูนย์ ถ้าบิต 63 เป็น 1 หมายถึง import ด้วย ordinal โดย ordinal อยู่ในบิต 15 ถึง 0 ถ้าบิต 63 เป็น 0 หมายถึงบิต 30 ถึง 0 เป็น RVA ของ hint/name entry ซึ่งประกอบด้วย hint ขนาด 16 บิต ซึ่งเป็น "ดัชนีเข้าไปยัง export name pointer table" แล้วตามด้วยชื่อแบบ ASCII ของเรามีสองรายการคือ `0x2058` (hint 0, "puts") และ `0x2060` (hint 0, "exit")

สเปกระบุว่า IAT "เหมือนกับเนื้อหาของ import lookup table จนกว่าอิมเมจจะถูก bind" IAT ของเราที่ `0x2040` เก็บ RVA สองตัวเดียวกัน และเทสต์ตรวจว่า 24 ไบต์ที่ `0x2028` เท่ากับ 24 ไบต์ที่ `0x2040` "ระหว่าง binding entry ใน import address table จะถูกเขียนทับด้วยแอดเดรส 32 บิต (สำหรับ PE32) หรือ 64 บิต (สำหรับ PE32+) ของ symbol ที่กำลังถูก import" Windows loader ทำขั้นตอนนี้ก่อนที่ entry point จะรัน ไม่มี lazy binding และไม่มี stub โค้ดอ้างถึง slot นั้นโดยตรง:

```text
    100b: ff 15 2f 10 00 00    call qword ptr [rip + 0x102f]   # 0x1011 + 0x102f = 0x2040, the IAT slot of puts
    1013: ff 15 2f 10 00 00    call qword ptr [rip + 0x102f]   # 0x1019 + 0x102f = 0x2048, the IAT slot of exit
```

`FF /2` คือ indirect near call คำสั่งทั้งสองมี byte เหมือนกันเพราะแต่ละคำสั่งอยู่ห่างกันแปดไบต์และอ่าน slot ที่ห่างกันแปดไบต์เช่นกัน `iat_calls()` สแกน code section หา `ff 15` บวกหกกับ displacement แล้วระบุชื่อ slot จาก import directory

### ไดเรกทอรี export

ที่ RVA `0x2080` คือ export directory table ขนาด 40 ไบต์: flags, timestamp, version, name RVA ที่ชี้ไปที่ "tiny-x86_64.exe", ordinal base 1, address table entry 1 รายการ และ name pointer 1 รายการ ตามด้วยตารางอีกสามตาราง Export Address Table ที่ `0x20a8` เก็บ RVA หนึ่งค่า คือ `0x1000` Export Name Pointer Table ที่ `0x20ac` เก็บ RVA หนึ่งค่าที่ชี้ไปยังสตริง "tiny_entry" Export Ordinal Table ที่ `0x20b0` เก็บ unbiased index ขนาด 16 บิตหนึ่งค่า คือ 0 ชื่อ `k` แมปไปยัง address entry `ordinals[k]` และ ordinal ที่ export คือ `ordinals[k] + ordinal base` สเปกมีกฎเพิ่มที่เรายังไม่ได้ใช้: address entry ที่ชี้เข้าไปในส่วน export คือ forwarder string เช่น `MYDLL.expfunc` และ name pointer table ต้อง "เรียงตามลำดับตัวอักษร (lexically) เพื่ออนุญาตการค้นหาแบบ binary"

### การ relocate ฐาน

`.reloc` เก็บเป็นบล็อก แต่ละบล็อกขึ้นต้นด้วย page RVA และ block size ตามด้วย entry ขนาด 16 บิต โดยสี่บิตบนเป็น type และสิบสองบิตล่างเป็น page offset บล็อกเดียวของเรามี page `0x3000` size 12 entry `0xa000` type 10 `IMAGE_REL_BASED_DIR64` offset 0 และ padding entry type 0 `IMAGE_REL_BASED_ABSOLUTE` แปดไบต์ที่ RVA `0x3000` เก็บ `0x1400020d0` คือ image base บวก RVA ของสตริง "linked by hand" ถ้า loader วางอิมเมจไว้ที่อื่น มันจะบวกผลต่างเข้าไปในฟิลด์นั้น สเปกระบุว่า "ไฟล์อิมเมจไม่มี COFF relocation ... อิมเมจมีข้อมูล relocation ในรูปของ base relocation ในส่วน .reloc (เว้นแต่อิมเมจจะมี attribute IMAGE_FILE_RELOCS_STRIPPED)" `/DYNAMICBASE` เปิดเป็นค่าเริ่มต้นใน link.exe ปัจจุบัน ดังนั้นอิมเมจจึงมี `.reloc` และ `DYNAMIC_BASE`

อิมเมจ PE ไม่มี symbol table ให้ strip ฟิลด์ `PointerToSymbolTable` ใน file header "ควรเป็นศูนย์สำหรับอิมเมจ เพราะข้อมูล debug แบบ COFF ถูกประกาศว่าเลิกใช้แล้ว" และชื่อต่างๆ อยู่ในไฟล์ PDB แยกต่างหาก สิ่งที่คงอยู่ในทุกอิมเมจคือ import directory, export directory และสำหรับโค้ด 64 บิตคือ `.pdata` ซึ่งมี entry `RUNTIME_FUNCTION` รายการระบุจุดเริ่มต้นและจุดสิ้นสุดของทุกฟังก์ชันที่จองสแตกหรือเรียกฟังก์ชันอื่น leaf function ไม่ปรากฏอยู่ในนั้น

## อิมเมจ Mach-O: Load Commands, Stubs และ Indirect Symbol Table (The Mach-O Image: Load Commands, Stubs, and the Indirect Symbol Table)

`ledger_main` คือไฟล์ executable arm64 ที่ link แล้ว `otool -h` แสดง load command 19 รายการและ flags `0x00200085` ค่า `MH_NOUNDEFS 0x1`, `MH_DYLDLINK 0x4`, `MH_TWOLEVEL 0x80` และ `MH_PIE 0x200000` รวมกันได้ค่านั้น load command 19 รายการประกอบด้วย `LC_SEGMENT_64` สี่รายการ (`__PAGEZERO`, `__TEXT`, `__DATA_CONST`, `__LINKEDIT`), `LC_LOAD_DYLIB` สองรายการ (`@rpath/libledger.dylib` แล้วตามด้วย `/usr/lib/libSystem.B.dylib`) และอย่างละหนึ่งรายการของ `LC_DYLD_CHAINED_FIXUPS`, `LC_DYLD_EXPORTS_TRIE`, `LC_SYMTAB`, `LC_DYSYMTAB`, `LC_LOAD_DYLINKER`, `LC_UUID`, `LC_BUILD_VERSION`, `LC_SOURCE_VERSION`, `LC_MAIN`, `LC_RPATH`, `LC_FUNCTION_STARTS`, `LC_DATA_IN_CODE` และ `LC_CODE_SIGNATURE` `MachoFile.command_names()` ให้รายการเดียวกันในลำดับเดียวกับ `otool -l`

`__TEXT` เริ่มที่ `0x100000000` `__text` มีขนาด 256 ไบต์ที่ `0x100000558` `main` และไม่มีอย่างอื่น เพราะฟังก์ชัน ledger ทั้งสี่อยู่ในไดลิบ `__stubs` มีขนาด 84 ไบต์ที่ `0x100000658` คือ stub เจ็ดตัวขนาดตัวละสิบสองไบต์ `__DATA_CONST` เริ่มที่ `0x100004000` ด้วย `__got` ขนาด 64 ไบต์ มี pointer slot แปดช่องชนิด section `S_NON_LAZY_SYMBOL_POINTERS` และ `__const` ขนาด 32 ไบต์ คือตาราง `fns[]` และ `names[]` ของ `main.c`

### สตับหนึ่งตัว เขียนด้วยมือ

สตับของ `_puts` อยู่ที่ `0x100000694`:

```text
    30 00 00 90    adrp x16, 0x100004000
    10 1e 40 f9    ldr  x16, [x16, #0x38]
    00 02 1f d6    br   x16
```

`0x90000030` คือ `adrp` register คือ 5 บิตล่าง ได้ 16 `immlo` คือบิต 30 ถึง 29 ได้ 0 `immhi` คือบิต 23 ถึง 5 ได้ 1 ค่าคือ `immhi << 2 | immlo = 4` เป็นหน่วยของหน้าขนาด 4,096 ไบต์ ดังนั้น target page คือหน้าของคำสั่ง `0x100000000` บวก `0x4000` `0xf9401e10` คือ `ldr` โดยใช้ unsigned 12-bit offset ที่ scale ด้วย 8: บิต 21 ถึง 10 ได้ 7 คูณ 8 ได้ `0x38` ดังนั้น load จึงอ่าน `0x100004038` `0xd61f0200` คือ `br x16` stub arm64 ในซอร์สของ ld64 ตรงกับ `StubAtom` สามคำสั่งนี้พอดี

ชื่อที่เป็นของ slot มาจาก indirect symbol table `LC_DYSYMTAB` ชี้ไปยัง index 15 ตัวในตาราง symbol section ของ stubs ระบุใน `reserved1` ว่าช่วง index ของมันเริ่มตรงไหน และระบุใน `reserved2` ว่าแต่ละ stub มีขนาดเท่าไร (12) section ของ pointer ใช้ `reserved1` และ slot ละแปดไบต์ `__stubs` เริ่มที่ index 0 และ `__got` เริ่มที่ index 7 ดังนั้น stub 5 แมปไปยัง symbol table entry 10 คือ `_puts` และ slot 7 ของ `__got` แมปไปยัง entry เดียวกัน `otool -Iv` แสดงผลทั้งสองช่วง และ `indirect_table()` สร้างทุกแถวซ้ำได้

### เนมสเปซสองระดับ

ตัว `nm -m` แสดง `(undefined) external _puts (from libSystem)` และ `(undefined) external _grade (from libledger)` ชื่อไลบรารีมาจาก symbol record เอง `nlist.h` กำหนด `GET_LIBRARY_ORDINAL(n_desc)` เป็นบิต 15 ถึง 8 ของ `n_desc` โดยค่า 1 คือ `LC_LOAD_DYLIB` ตัวแรก ค่า 2 คือตัวที่สอง `0xfe` สำหรับ dynamic lookup และ `0xff` สำหรับ executable `ld(1)`: "เมื่อใช้ -two_levelnamespace (ค่าเริ่มต้น) linker จะค้นหาเฉพาะ dylib ที่ระบุในบรรทัดคำสั่งสำหรับ symbol และบันทึกว่า symbol ถูกพบใน dylib ใด" `nm_lines()` render ระเบียนทั้งสิบสองจาก `n_type`, `n_sect`, `n_desc` และ `n_value` และเทสต์เทียบผลลัพธ์บรรทัดต่อบรรทัดกับ `nm -m` ที่ capture ไว้ link ใหม่ด้วย `-Wl,-flat_namespace` แล้วอ่าน `otool -h` เพื่อดูว่าบิต `MH_TWOLEVEL` หายไป
## Chained Fixups แบบทีละไบต์ (Chained Fixups, Byte for Byte)

`LC_DYLD_CHAINED_FIXUPS` คือ `linkedit_data_command`: `dataoff 0x8000`, `datasize 208` ข้อมูล 208 ไบต์ตามหลัง `fixup-chains.h`

ส่วนหัวประกอบด้วยฟิลด์ขนาด 32 บิตเจ็ดฟิลด์: `fixups_version 0`, `starts_offset 32`, `imports_offset 80`, `symbols_offset 112`, `imports_count 8`, `imports_format 1` (`DYLD_CHAINED_IMPORT`), `symbols_format 0` (ไม่บีบอัด) `llvm-objdump --macho --chained-fixups` พิมพ์ค่าทั้งเจ็ดนี้ออกมา และเทสต์จะเปรียบเทียบค่าเหล่านั้น

ที่ offset 32 มี `dyld_chained_starts_in_image`: `seg_count 4` และ offset สี่ค่า หนึ่งค่าต่อ segment โดย segment ที่ไม่มี fixup จะเป็นศูนย์ มีเพียง `__DATA_CONST` เท่านั้นที่มี fixup `dyld_chained_starts_in_segment` ของมันอ่านได้ `size 24`, `page_size 0x4000`, `pointer_format 6` (`DYLD_CHAINED_PTR_64_OFFSET`, "target เป็น vm offset"), `segment_offset 0x4000`, `max_valid_pointer 0`, `page_count 1` และ `page_start` หนึ่งตัวที่เป็น 0 ซึ่ง `DYLD_CHAINED_PTR_START_NONE`, `0xffff` จะหมายถึงหน้าที่ไม่มี fixup

chain เริ่มที่ file offset `0x4000 + 0` แต่ละ word ขนาด 64 บิตบรรจุข้อมูลสองอย่าง คือค่าที่จะเขียนลงตรงนั้น และตำแหน่งของ word ถัดไป

```text
  dyld_chained_ptr_64_bind    ordinal:24  addend:8  reserved:19  next:12  bind:1 = 1
  dyld_chained_ptr_64_rebase  target:36   high8:8   reserved:7   next:12  bind:1 = 0
```

อ่าน word แรกที่ `0x8010000000000000` บิต 63 ถูกตั้งค่า จึงเป็น bind `next` คือบิต 62 ถึง 51 `0x002` หน่วยเป็น 4 ไบต์ ดังนั้น fixup ถัดไปอยู่ห่างออกไป 8 ไบต์ ordinal เป็น 0 อ่าน word ที่สิบสองที่ `0x4058` ได้ `0x00000000000006db` บิต 63 เป็น 0 จึงเป็น rebase `next` เป็น 0 หมายถึงจุดสิ้นสุดของ chain target คือ `0x6db` ซึ่งเป็น vm offset และเมื่อบวกกับ image base `0x100000000` จะได้ `0x1000006db` ซึ่งเป็นสตริง "odd" ใน `__cstring` word ก่อนหน้า `0x00100000000006d6` rebase `names[0]` ให้เป็น "even"

การไล่ตรวจผ่านสิบสอง word ได้แก่ bind แปดรายการใน `__got` มี ordinal 0 ถึง 7, bind สองรายการใน `__const` มี ordinal 0 (ทั้งสอง entry ของ `fns[]` ชี้ไปที่ `_grade`) และ rebase สองรายการของ `names[]` `chained_fixups()` คืนค่าเหล่านี้พร้อม file offset และ raw word ของแต่ละตัว และเทสต์จะเปรียบเทียบคู่สิบสองคู่ของ `(offset, raw)` กับ `dyld_info -fixup_chain_details` ซึ่งพิมพ์ `raw: 0x8010000000000000 bind: (next: 002, bindOrdinal: 0x000000)` สำหรับตัวแรก

ตาราง imports ที่ offset 80 มีแปด entry ขนาด 32 บิต ได้แก่ `lib_ordinal:8`, `weak_import:1`, `name_offset:23` โดยมีชื่ออยู่ที่ offset 112 ordinal 0 ถึง 3 คือ `_grade`, `_grade_label`, `_percent_change`, `_total` จาก library 1 และ 4 ถึง 7 คือ `___stack_chk_fail`, `___stack_chk_guard`, `_printf`, `_puts` จาก library 2 `fixup_rows()` รวมสองตารางเข้าด้วยกันเป็นบรรทัดที่ `dyld_info -fixups` พิมพ์ออกมา เช่น `__DATA_CONST __got 0x100004038 bind libSystem/_puts` และเทสต์เปรียบเทียบทั้งสิบสองรายการ

ดังนั้น "corrupt pointer" ที่ `0x100004038` คือ import ตัวที่ 7 dyld ไล่ chain นี้หนึ่งครั้งตอนโหลด และเขียน address ของ `_puts` ลงใน slot Apple อธิบายไว้ใน session WWDC22 ว่า "ในตำแหน่ง pointer 64 บิตใน DATA บางบิตเก็บ offset ของตำแหน่ง fixup ถัดไป และมีอีกหนึ่งบิตที่บอกว่า fixup นั้นเป็น bind หรือ rebase" Xcode 13 ทำให้รูปแบบนี้เป็นค่าเริ่มต้นสำหรับ deployment target macOS 12 หรือ iOS 15 และ Xcode 13.3 ขยายไปถึง macOS 11 และ iOS 13.4 รูปแบบนี้ไม่มี lazy binding ทุก slot ถูก bind ก่อนที่ `main` จะรัน

### รูปแบบเดิมที่มันแทนที่

`ledger_main_nochain` คือ link เดียวกันที่ใช้ `-Wl,-no_fixup_chains` แต่แทนที่จะเป็น `LC_DYLD_INFO_ONLY` มันมีตารางที่เข้ารหัสเป็นไบต์สี่ตาราง ได้แก่ rebase 8 ไบต์, bind 72, lazy bind 120 และ export 64 นอกจากนี้ยังมีสาม section ที่ไฟล์ chained ไม่มี ได้แก่ `__TEXT,__stub_helper` (108 ไบต์), `__got` ขนาดเพียง 16 ไบต์ที่เก็บ `___stack_chk_guard` และ `dyld_stub_binder` และ `__DATA,__la_symbol_ptr` (56 ไบต์ เจ็ด slot) `dyld_info -fixups` แสดงแถว `lazy-bind` เจ็ดแถว และ rebase เจ็ดรายการที่ชี้ lazy slot แต่ละตัวไปยัง trampoline ของตัวเองใน `__stub_helper` trampoline จะ push index และ jump ไปที่ `dyld_stub_binder` ซึ่งจะ resolve ชื่อและเขียน slot นั่นคือ PLT และ GOT จากส่วนก่อนหน้าในรูปแบบของ Mach-O: `__la_symbol_ptr` คือ `.got.plt` `__stub_helper` คือ PLT0 และ `pushq $index` และ `dyld_stub_binder` คือ `_dl_runtime_resolve` `code/main.py` รายงาน offset และ section ของไฟล์นี้ แต่ไม่ได้ decode bind opcode ซึ่งแบบฝึกหัดในห้องปฏิบัติการจะให้ทำส่วนนั้น

### exports trie

`LC_DYLD_EXPORTS_TRIE` คือ prefix tree แต่ละ node ประกอบด้วย terminal size แบบ uleb128 จากนั้น ถ้าค่านี้ไม่เป็นศูนย์ จะมี flags แบบ uleb128 และ offset แบบ uleb128 ตามด้วยหนึ่งไบต์ที่เก็บจำนวน child และสำหรับแต่ละ child จะมี string edge และ node offset แบบ uleb128 `exports_trie()` ไล่ผ่านมัน เมื่อทำกับ `libledger.dylib` จะได้ `_percent_change 0x410`, `_grade 0x428`, `_total 0x464`, `_grade_label 0x498` ซึ่งเป็น offset สี่ค่าที่ `dyld_info -exports` พิมพ์ออกมา เมื่อทำกับ executable จะได้ `__mh_execute_header`, `_fns` และ `_main`

## สิ่งที่ strip ทิ้งไว้ (What strip Leaves)

man page ของ Apple `strip(1)` ระบุว่า เมื่อไม่ใส่ option ใดๆ กับ executable ที่ link แบบ dynamic มันจะทำงานเหมือน `-u -r` คือเก็บ undefined symbol และ symbol ที่ถูกอ้างอิงแบบ dynamic ไว้ `-x` ลบ local symbol ออก `-N` ลบทั้ง symbol table และ string table ออกทั้งหมด "สำหรับ dynamic shared library ระดับการ strip สูงสุดมักเป็น -x" เพราะ "มีเพียง global symbol เท่านั้นที่กระบวนการ dynamic linking ใช้"

สังเกตจาก fixture ของเรา `strip ledger_main` ทำให้ `LC_SYMTAB` ลดจาก 12 เป็น 10 record และลบ `_main`, `_fns` และ `_names` ออก undefined import แปดตัวยังคงอยู่ เพราะ dyld ต้องใช้ชื่อของมันในการ bind และ `__mh_execute_header` ยังคงอยู่เพราะมันคือ `REFERENCED_DYNAMICALLY` record ที่สิบเป็น stab ประเภท `N_OPT` ชื่อ `radr://5614542` ซึ่งเครื่องมือของ Apple เขียนไว้เพื่อให้ตารางไม่ว่างเปล่า `nm` ไม่พิมพ์มันออกมา โปรแกรมที่ strip แล้วพิมพ์สามบรรทัดเหมือนกับต้นฉบับและจบด้วยค่า 0 `LC_FUNCTION_STARTS` ยังมี function start หนึ่งรายการ คือ `main`

`strip libledger.dylib` เมื่อไม่ใส่ option ใดๆ ทำได้มากกว่าที่ `-x` ตามปกติใน man page: `LC_SYMTAB` มี 0 record และ `nm` พิมพ์ "no symbols" exports trie ยังคงแสดงฟังก์ชันทั้งสี่ที่ offset เดิม เพราะ dyld bind ผ่าน trie และไม่เคย bind ผ่าน `LC_SYMTAB` `LC_FUNCTION_STARTS` ยังแสดง start สี่รายการอยู่ แล็บ C ลิงก์ `main.c` ใหม่กับ dylib ที่ strip แล้ว เพื่อแสดงว่า link editor ก็ใช้ trie เช่นกัน

| รายการ | ELF หลัง `--strip-all` | PE image | Mach-O หลัง `strip` |
|---|---|---|---|
| static symbol table | ไม่มีแล้ว | ไม่เคยมีอยู่ในไฟล์ image | ชื่อ local และ defined หายไป undefined import ยังคงอยู่ |
| ชื่อที่ loader ใช้ bind | `.dynsym` และ `.dynstr` ยังคงอยู่ | import directory ยังคงอยู่ | imports ยังคงอยู่ใน `LC_SYMTAB` และใน chained imports table |
| ชื่อที่ export | `.dynsym` ยังคงอยู่ | export directory ยังคงอยู่ | exports trie ยังคงอยู่ |
| function starts | FDE ของ `.eh_frame` เว้นแต่จะ build โดยไม่มี unwind table | `.pdata` สำหรับฟังก์ชันที่ไม่ใช่ leaf | `LC_FUNCTION_STARTS` ยังคงอยู่ |
| debug information | `.debug_*` หายไป | อยู่ใน PDB ไม่เคยอยู่ในไฟล์ image | อยู่ใน dSYM ไม่เคยอยู่ในไฟล์ image |
| section หรือ load command header | ยังคงอยู่ เว้นแต่ `--strip-section-headers` | ยังคงอยู่ | ยังคงอยู่ |

## การหาฟังก์ชันโดยไม่มีสัญลักษณ์ (Finding Functions Without Symbols)

`static-arm64-O2` link `main-arm64-O2.o` และ `ledger-arm64-O2.o` เข้าเป็น executable เดียวที่มีห้าฟังก์ชันอยู่ใน `__text` `nm -n` ของไฟล์ที่ยังไม่ได้ strip คือข้อมูลอ้างอิงที่ถูกต้อง ได้แก่ `_main` ที่ `0x100000500` (244 ไบต์), `_percent_change` ที่ `0x1000005f4` (24), `_grade` ที่ `0x10000060c` (60), `_total` ที่ `0x100000648` (248), `_grade_label` ที่ `0x100000740` (72) `static-arm64-O2.stripped` ไม่มี symbol `N_SECT` อยู่ภายใน `__text` `FunctionFinder` ทดลองสี่วิธีกับมัน และ `score()` เปรียบเทียบแต่ละรายการกับข้อมูลอ้างอิง

### LC_FUNCTION_STARTS

command ชี้ไปที่เก้าไบต์ใน `__LINKEDIT` คือ `80 0a f4 01 18 3c f8 01 00` รูปแบบนี้เป็นค่า delta แบบ uleb128 โดยค่าแรกคิดจาก address ของ `__TEXT` `80 0a` คือ `0x500` ดังนั้น function start แรกคือ `0x100000500` `f4 01` คือ `0xf4` ดังนั้นได้ `0x1000005f4` `18` ให้ `0x10000060c` `3c` ให้ `0x100000648` `f8 01` ให้ `0x100000740` และ `00` เป็นตัวปิดรายการ ถูกห้าจากห้า ไม่มี false positive ทั้งที่ `-O0` และ `-O2` link editor เขียนตารางนี้ไว้ให้ unwinder และ crash reporter และ `strip` ไม่แตะต้องมัน Ghidra อ่านมันใน analyzer "Mach-O Function Starts" ของตัวเอง `dyld_info -function_starts` พิมพ์มันออกมา และ LIEF เปิดเผยมันเป็น `function_starts`

### การสแกน prologue

start pattern ของ AARCH64 ใน Ghidra ขึ้นต้นด้วย `fd 7b bf a9` ซึ่งคือ `stp x29, x30, [sp, #-0x10]!` ในไฟล์ของเรา มันพบ 0 จาก 5 ทั้งสองระดับ clang ปล่อย `sub sp, sp, #N` ก่อน แล้วตามด้วย `stp x29, x30, [sp, #M]` ที่มี offset เป็นบวก ดังนั้นรูปแบบ pre-index จึงไม่เกิดขึ้นเลย mask สำหรับ `sub sp, sp, #imm`, `(word & 0xff0003ff) == 0xd10003ff` พบ 5 จาก 5 ที่ `-O0` ซึ่งทุกฟังก์ชันมี frame และพบ 1 จาก 5 ที่ `-O2` ซึ่ง `percent_change`, `grade`, `total` และ `grade_label` เป็น leaf function ที่ไม่มี frame เลย `percent_change` ขึ้นต้นด้วย `cbz w0, ...` การสแกน prologue รายงานสิ่งที่คอมไพเลอร์เลือกจะปล่อยออกมา และบทที่ 38 แสดงให้เห็นว่าบ่อยครั้งสิ่งนั้นคือไม่มีอะไรเลย

การสแกนทั้งสองแบบไม่ให้ false positive ในที่นี้ เพราะโปรแกรมมีขนาดเล็ก pattern ขนาดหนึ่งไบต์ เช่น `55` ของ x86-64 ที่ `push rbp` จะไปโดนภายในคำสั่งอื่น ซึ่งเป็นเหตุผลที่ไฟล์ pattern ของ Ghidra สำหรับ x86-64 จับคู่ post-pattern อย่าง `55 48 89 e5` กับ pre-pattern เช่น `ret` หรือ `nop` ที่ต้องเป็นตัวจบของฟังก์ชันก่อนหน้า

### เป้าหมายของการเรียกฟังก์ชัน

`bl` ทุกตัวใน `__text` ชี้ไปที่ function start เพราะ `bl` ที่กระโดดเข้าไปกลางฟังก์ชันเป็นสิ่งที่คอมไพเลอร์ไม่ปล่อยออกมาสำหรับ C การเข้ารหัสคือ `0x94000000` โดยใช้ word offset แบบ signed 26 บิต `bl` ที่ `0x1000005a0` อ่านได้ `3d 00 00 94`: `0x3d` คือ 61 คูณ 4 ได้ `0xf4` ดังนั้นเป้าหมายคือ `0x100000694` ใน `ledger_main` นั่นคือ stub ของ `_puts` ในการ build แบบ static `call_targets()` รวบรวมเป้าหมายที่อยู่ภายใน `__text` ตัดตัวที่ตกอยู่ใน `__stubs` ออก และเพิ่ม entry ของ `LC_MAIN` เพราะไม่มีอะไรเรียก `main` ถูกห้าจากห้าทั้งสองระดับ Nucleus (Andriesse, Slowinska, Bos, 2017) สร้างการตรวจจับฟังก์ชันบนแนวคิดนี้สำหรับโค้ดที่คอมไพเลอร์สร้างขึ้น และ Andriesse กับคณะวัดในปี 2016 ว่าขอบเขตของฟังก์ชันคือส่วนที่ยากที่สุดของ disassembly ยากกว่าขอบเขตของคำสั่งเสียอีก
## ลายเซ็นรูปแบบ FLIRT (A FLIRT-Shaped Signature)

Hex-Rays อธิบาย FLIRT ไว้ในเอกสารของตน: pattern คือ "32 ไบต์แรกของฟังก์ชัน โดยไบต์ที่แปรผันทั้งหมดถูกทำเครื่องหมายไว้" ไบต์ที่แปรผันมาจาก fixup และ external reference, pattern ถูกเก็บในโครงสร้างแบบต้นไม้, และเกินกว่า pattern "เราคำนวณ CRC16 ของไบต์ตั้งแต่ตำแหน่งที่ 33 จนถึงไบต์แปรผันตัวแรก" แล้วเก็บความยาวนั้นไว้ ฟังก์ชันสองตัวที่มี pattern และ CRC เดียวกันจะถูกแยกด้วยไบต์ท้ายที่ตำแหน่งซึ่งต่างกัน จากนั้นจึงดูชื่อที่ฟังก์ชันอ้างถึง การชนที่ไม่มีอะไรแยกได้ถูก "แก้ด้วยปัญญาธรรมชาติ" ฟังก์ชันที่สั้นกว่าสี่ไบต์และไม่มี external reference จะถูกตัดออก และ "ไฟล์ signature ไม่มีไบต์ใดจากไลบรารีต้นฉบับ ยกเว้นชื่อของฟังก์ชัน"

`signatures_from_object()` สร้างสิ่งนั้นจาก `ledger-arm64-O2.o` และ `main-arm64-O2.o` ในลักษณะเดียวกับที่ FLAIR สร้างจากออบเจกต์ของไลบรารี แต่ละเรคคอร์ด `relocation_info` ครอบคลุมหนึ่งคำสี่ไบต์ และไบต์เหล่านั้นกลายเป็นไบต์แปรผัน โครงสร้างบรรทัด `.pat` ซึ่งบันทึกไว้ใน parser ของ rizin ประกอบด้วย pattern, ความยาวของ CRC, CRC16, ความยาวของฟังก์ชัน, `:0000` และชื่อ และ `^offset name` สำหรับชื่อที่ถูกอ้างถึงแต่ละชื่อ:

```text
A00000342800004B890C8052087D091B000DC01AC0035FD6 00 0000 0018 :0000 _percent_change
E8CC8C52C8CCAC72087C289B09FD7FD308FD62930801090B081900511F110071 04 9AAF 003C :0000 _grade ^0000 l_switch.table.grade ^0001 l_switch.table.grade
E8CC8C52C8CCAC72087C289B09FD7FD308FD62930801090B081900511F110071 04 9AAF 0048 :0000 _grade_label ^0000 l_switch.table.grade_label ^0001 l_switch.table.grade_label ^0002 _labels ^0003 _labels
```

`_percent_change` มี 24 ไบต์ ดังนั้น pattern ของมันคือทั้งฟังก์ชัน และความยาวของ CRC เป็น 0 `_grade` มี 60 ไบต์ และ relocation แรกอยู่ที่ไบต์ 36 ดังนั้น CRC ครอบคลุมสี่ไบต์ CRC16 ใช้ตามที่ parser สาธารณะ `.pat` ใช้: polynomial `0x8408`, ค่าเริ่มต้น `0xffff`, complement แล้วสลับสองไบต์ ค่าของมันสำหรับสตริง ASCII "123456789" คือ `0x6e90` และเทสต์ยืนยันค่านี้ไว้

`match_signatures()` ลองทุก signature ที่จุดเริ่มต้นของทุกฟังก์ชันในบิลด์ที่ถูก strip โดยตรวจ pattern ก่อน แล้วจึงตรวจ CRC ที่ `-O0` ฟังก์ชันทั้งห้าได้ชื่อครบและไม่มีการชนเลย ที่ `-O2` สองบรรทัดข้างบนชนกัน `grade_label` ถูก inline `grade` ดังนั้นสองฟังก์ชันจึงมีสามสิบหกไบต์แรกและ CRC สี่ไบต์เหมือนกัน ทั้งสอง signature ตรงกันที่ `0x10000060c` และที่ `0x100000740` ไบต์ท้ายแยกทั้งสองออกจากกัน: ที่ไบต์ 44 `_grade` มี `20` และ `_grade_label` มี `28` ซึ่งคือ `ldr w0, [x9, w8, uxtw #2]` เทียบกับ `ldr x8, [x9, w8, uxtw #3]` และความยาวคือ 60 เทียบกับ 72 รายงานบันทึกทั้งสองการชนและไบต์ที่ตัดสินมัน ได้ชื่อครบห้าจากห้า ทั้งสองระดับ

เทสต์ `test_object_bytes_equal_linked_bytes_outside_relocated_words` ตรวจสอบสมมติฐานตั้งต้น: ทุกไบต์ที่ไม่แปรผันของแต่ละฟังก์ชันในออบเจกต์เท่ากับไบต์ที่ offset เดียวกันในไฟล์ executable ที่ link แล้ว ดังนั้น link editor เปลี่ยนแปลงเฉพาะคำที่ถูก relocate เท่านั้น `_total` ไม่มี relocation และไม่มีไบต์แปรผันเลย

### เครื่องมือต่างๆ ทำอะไรกับแนวคิดเดียวกัน

IDA Pro 9.4 มาพร้อม FLIRT signature แยกตาม processor และมีเครื่องมือ `sigmake` สำหรับสร้างมัน IDA Free รองรับเฉพาะ x86 และ x86-64 และใช้สำหรับงานที่ไม่ใช่เชิงพาณิชย์ Lumina เป็นเซิร์ฟเวอร์ที่จัดเก็บ metadata ของฟังก์ชันโดยใช้ md5 ของฟังก์ชันเป็นคีย์ และข้ามฟังก์ชันที่มีขนาดต่ำกว่า 32 ไบต์ Ghidra 12.1.4 (Apache-2.0) มี Function ID ซึ่งมีทั้ง full hash บน mnemonic และโหมดการอ้างแอดเดรส ที่ "ทนทานต่อการเปลี่ยนแปลงจากการ link" และ specific hash ที่เพิ่ม constant operand โดยให้คะแนนต่อคำสั่งที่ match และใช้ฟังก์ชันแม่และฟังก์ชันลูกเป็นตัวตัดสินเมื่อคะแนนเท่ากัน ฐานข้อมูลที่มาพร้อมมีเฉพาะไลบรารีของ Visual Studio เท่านั้น และคุณต้องเติมฐานข้อมูลของตัวเองจากไบนารีของคุณเอง Binary Ninja 6.0 Krypton (เชิงพาณิชย์ มีรุ่น Free) ใช้ WARP (Apache-2.0): GUID ของฟังก์ชันคือ UUIDv5 บน GUID ของ basic block ซึ่งแต่ละตัวเป็น UUIDv5 บนไบต์ของบล็อกหลังจากเซ็ต "คำสั่งที่ relocate ได้ทั้งหมด" เป็นศูนย์และตัด NOP ทิ้ง โดยมีฟังก์ชันที่ถูกเรียก ฟังก์ชันที่เรียก และฟังก์ชันที่อยู่ติดกันเป็นข้อจำกัด BinDiff 8 (Apache-2.0) จับคู่ฟังก์ชันระหว่างไบนารีสองไฟล์ด้วยลำดับขั้นตอนที่กำหนดไว้แน่นอน ตั้งแต่การ match ด้วย hash ไปจนถึง MD index ของ flow graph และการ match ลำดับการเรียก แล้วถ่วงน้ำหนักความคล้ายจาก edge, บล็อก, คำสั่ง และ MD index ของ flow graph ที่ match ได้ Diaphora 3.4.3 (AGPL-3.0, ใช้ได้เฉพาะ IDA) เพิ่ม small primes product ซึ่งแต่ละ mnemonic ถูกแมปเป็นจำนวนเฉพาะและฟังก์ชันคือผลคูณของจำนวนเหล่านั้น เป็นลายนิ้วมือแบบ multiset ที่ไม่ขึ้นกับลำดับ radare2 6.2.4 (LGPL-3.0) มี zignatures (`zg`, `z/`, `zb`) และอ่านไฟล์ FLIRT `.sig` ด้วย `zfs` rizin 0.9.1 (LGPL-3.0) สร้าง `.pat` หรือ `.sig` จากไบนารีที่เปิดอยู่ด้วย `Fc` และนำไปใช้ด้วย `Fs`

IDA และ Binary Ninja เป็นซอฟต์แวร์ปิด และที่นี่อธิบายจากเอกสารของมัน radare2 และ rizin ไม่ได้ติดตั้งบนเครื่องนี้ และคำสั่งของมันถูกอ้างจากหนังสือและซอร์สโค้ดของมัน เครื่องมือที่ทำงานกับ fixture เหล่านี้คือ `clang`, `ld`, `llvm-objdump`, `otool`, `nm`, `strip` และ `dyld_info` จาก Command Line Tools และ LIEF 1.0.0, pyelftools 0.33 และ pefile 2024.8.26 ผ่าน probe LIEF อ่านทุกรูปแบบที่นี่ รวมถึงออบเจกต์ COFF ซึ่งรองรับตั้งแต่เวอร์ชัน 0.17.0 และรายงานการ bind สิบรายการและการ rebase สองรายการบน `ledger_main` ซึ่งเป็น fixup สิบสองรายการเดิม pyelftools อ่านได้เฉพาะไฟล์ ELF pefile ปฏิเสธ `main-x86_64.obj` ด้วย `PEFormatError: 'DOS Header magic not found.'` และอ่าน image ขนาดเล็กได้

## สร้างเอง (Build It)

รันเดโม:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือรายงาน JSON หนึ่งไฟล์ที่มีห้าส่วน `elf` เก็บจำนวน relocation ของออบเจกต์ทั้งสอง แผน link และ dynamic section, PLT และ GOT ของ `tiny-dyn-x86_64` `coff` เก็บ section, relocation, ฟังก์ชัน และชื่อที่ไม่ได้นิยามของออบเจกต์ทั้งสอง `pe` เก็บ header, directory, import, export, base relocation และ IAT call ของ `tiny-x86_64.exe` `macho` เก็บ `ledger_main` พร้อม stub, chained fixup, แถว fixup และ export, layout แบบเดิมของ `ledger_main_nochain`, dylib และรายงาน strip สองฉบับ `identification` เก็บ truth, วิธีการสี่แบบพร้อมคะแนน และ signature พร้อมการชนของมัน ที่ `-O0` และ `-O2`

รูปแบบผลลัพธ์ที่คาดไว้:

```json
{
  "elf": {"linkPlan": {"pltSymbols": ["puts", "printf"], "sizes": {".plt": 48, ".got.plt": 40, ".rela.plt": 48, ".rela.dyn": 48}, "...": "..."}, "tiny-dyn-x86_64": {"...": "..."}},
  "coff": {"main-x86_64.obj": {"...": "..."}},
  "pe": {"imports": [{"dll": "msvcrt.dll", "iat": "0x2040", "...": "..."}], "...": "..."},
  "macho": {"ledger_main": {"flags": "0x200085", "fixupRows": ["__DATA_CONST __got 0x100004000 bind libledger/_grade", "..."], "...": "..."}, "strip": {"...": "..."}},
  "identification": {"O2": {"methods": {"functionStarts": {"recall": "5/5"}, "prologueSub": {"recall": "1/5"}, "...": "..."}, "correctNames": 5}}
}
```

อ่าน `code/main.py` ตามลำดับนี้:

1. `ElfFile` อ่าน header, section, ตารางสัญลักษณ์ทั้งสองตาราง และ relocation ส่วน `dynamic_entries()`, `jump_slots()`, `plt_entries()` และ `plt0()` อ่าน image ที่ link แล้ว
2. `plan_dynamic_link()` ใช้ Table 4.9 และ section 5.2 กับเรคคอร์ด relocation ของออบเจกต์ที่ relocate ได้
3. `CoffObject` อ่าน file header, ตาราง section, สัญลักษณ์ขนาด 18 ไบต์พร้อมเรคคอร์ดเสริม และ relocation ขนาด 10 ไบต์
4. `PeImage` อ่าน MS-DOS stub, PE signature, optional header, data directory, section และ directory ของ import, export และ base relocation และ `iat_calls()` ถอดรหัส `ff 15`
5. `MachoFile` อ่าน load command, segment, เรคคอร์ด `nlist`, ตาราง indirect symbol, stub, chained fixup, exports trie และ object relocation
6. `FunctionFinder` รันตัวค้นหาจุดเริ่มต้นทั้งสี่ตัว และ `score()` เปรียบเทียบแต่ละตัวกับ truth
7. `signatures_from_object()` และ `match_signatures()` สร้างและนำ FLIRT-shaped signature ไปใช้
8. ฟังก์ชัน `parse_*` อ่านข้อความที่บันทึกจากเครื่องมือ ซึ่งเทสต์ใช้เทียบ

คำสั่งเพิ่มเติม: `python3 code/main.py elf FILE`, `coff FILE`, `pe FILE` และ `macho FILE` พิมพ์รายงานหนึ่งฉบับ `python3 code/main.py plan OBJECT...` พิมพ์แผน link สำหรับชุดออบเจกต์ ELF ใดก็ได้ `python3 code/main.py functions STRIPPED UNSTRIPPED OBJECT...` ให้คะแนนตัวค้นหาและ signature บนคู่บิลด์อีกคู่ที่คุณสร้างเอง

## ใช้งาน (Use It)

ใช้ reader ตามลำดับนี้กับโปรแกรมที่คุณสร้างเอง

1. อ่าน header และระบุรูปแบบกับชนิด: relocatable object, executable หรือ shared library reader จะปฏิเสธสิ่งที่มันไม่รู้จัก และการปฏิเสธนั้นก็เป็นข้อมูลอย่างหนึ่ง
2. แสดงรายการ import พร้อมผู้ให้บริการ: `DT_NEEDED` และ `.dynsym` directory ของ import หรือ chained imports table และ `LC_LOAD_DYLIB` ทุกการเรียกไปยังชื่อในรายการนี้จะออกนอก image
3. ตาม call หนึ่งครั้งด้วยมือจนถึง slot ของมัน จดไบต์ของ call, ไบต์ของ stub หรือ PLT, แอดเดรสของ slot, คำในไฟล์ และสิ่งที่ loader เขียนลงไปตรงนั้น ถ้าคำในไฟล์ดูเหมือนขยะ ให้ถอดรหัสมันเป็น fixup ก่อนจะเรียกมันว่าขยะ
4. เปรียบเทียบตารางสัญลักษณ์กับ export และจุดเริ่มต้นของฟังก์ชัน ชื่อที่ loader ต้องใช้จะคงอยู่ `strip` ส่วนชื่อที่มีแต่ debugger ต้องใช้จะไม่คงอยู่ บอกให้ได้ว่าชื่อที่หายไปอยู่ในกลุ่มใด
5. ในบิลด์ที่ถูก strip ให้รันตัวค้นหาที่คุณรันได้ และให้คะแนนเทียบกับฝาแฝดที่ยังไม่ strip ในขณะที่ยังมีมันอยู่ ให้ความสำคัญกับตารางที่ link editor เขียนไว้ `LC_FUNCTION_STARTS`, `.pdata` หรือ `.eh_frame` มากกว่า byte pattern และใช้ call target เพื่อเติมช่องว่าง
6. สร้าง signature จากออบเจกต์ของคุณเองและนำไปใช้ บันทึกทุกการชนและไบต์ที่แยกมัน ชื่อที่ signature สองตัวอ้างสิทธิ์จะยังเป็นสิ่งที่ไม่รู้จักจนกว่าไบต์ท้ายหรือชื่อที่ถูกอ้างถึงจะตัดสินมัน

เก็บข้อความที่บันทึกจากเครื่องมือไว้กับไฟล์ เมื่อ toolchain เปลี่ยนไป ให้บันทึกใหม่ เพราะรายการที่เปลี่ยนไปคือ fixture ที่เปลี่ยนไป
## ห้องปฏิบัติการแบบโต้ตอบ (Interactive Lab)

### Lab A: PLT ทำด้วยมือ

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/code
python3 -q
```

รัน:

```python
from main import *
elf = load_elf("tiny-dyn-x86_64")
[(e.tag_name, e.text) for e in elf.dynamic_entries()]
elf.plt0()
[(e.symbol, hex(e.address), hex(e.slot), hex(e.slot_initial)) for e in elf.plt_entries()]
[hex(w) for w in elf.got_plt_words()]
```

ก่อนเรียกแต่ละครั้ง ให้คำนวณคำตอบจากไบต์ในข้อความข้างต้น จากนั้นเปลี่ยน `IMPORTS` ใน `build_tiny_dyn_elf.py` ให้เป็นสามชื่อ build ใหม่ แล้วทำนายขนาดใหม่ของ `.plt`, `.got.plt` และ `.rela.plt` ก่อนที่คุณจะอ่านค่าเหล่านั้น

### Lab B: fixup แบบ chain หนึ่งรายการ

```python
exe = load_macho("ledger_main")
stub = next(s for s in exe.stubs() if s.symbol == "_puts")
stub.lines()
raw = int.from_bytes(exe.read(stub.slot, 8), "little")
hex(raw), raw >> 63, (raw >> 51) & 0xfff, raw & 0xffffff
[(i.index, i.name, i.library) for i in exe.chained_fixups()["imports"]]
```

ให้ถอดรหัส bind word บนกระดาษก่อน ได้แก่ bind bit, ฟิลด์ `next` ที่นับเป็นหน่วยละสี่ไบต์ และ ordinal จากนั้นอ่าน word ที่อยู่ถัดไปอีกแปดไบต์ แล้วยืนยันว่าเป็น fixup ตัวถัดไป จากนั้นอ่าน word สุดท้ายของ chain ที่ `0x100004058` และอธิบายว่าทำไม `next` ของมันจึงเป็นศูนย์

### Lab C: strip แล้ว relink

ในไดเรกทอรี fixtures ให้ link โปรแกรมใหม่กับ dylib ที่ strip ออกทั้งหมด:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries/code/fixtures
clang -target arm64-apple-macos -O1 main.c -L. -lledger.stripped -Wl,-rpath,@executable_path -o /tmp/relinked
nm /tmp/relinked | grep ' U '
dyld_info -exports libledger.stripped.dylib
```

การ link สำเร็จ แม้ library จะมี `LC_SYMTAB` ว่างเปล่า เพราะ link editor อ่าน exports trie แทน จากนั้นรัน `python3 ../main.py macho libledger.stripped.dylib` และเปรียบเทียบ `symtab`, `exports` และ `functionStarts` จากนั้น strip static build ด้วย `-N` แทน แล้วดูว่า `dyld_info -function_starts` ยังพิมพ์อะไรออกมาบ้าง

### Lab D: collision

```python
from main import *
stripped = load_macho("static-arm64-O2.stripped")
sigs = signatures_from_object(load_macho("ledger-arm64-O2.o"))
[s.pat_line() for s in sigs]
starts = FunctionFinder(stripped).function_starts()
match_signatures(sigs, stripped, starts)
```

อ่าน collision record ทั้งสองรายการ จากนั้นสร้าง signature จาก `ledger-arm64-O0.o` จับคู่กับ `static-arm64-O0.stripped` และอธิบายจากบรรทัด `.pat` ว่าทำไมจึงไม่เกิด collision ที่ `-O0` จากนั้นย่อ `PATTERN_LENGTH` ให้เหลือ 16 แล้วนับว่ามีกี่ฟังก์ชันที่ collide

## ห้องปฏิบัติการฝึกปฏิบัติ (Practice Lab)

ถอดรหัสตาราง binding แบบ legacy และเพิ่ม PE finder

ข้อกำหนด:

- ถอดรหัส `LC_DYLD_INFO_ONLY` opcode stream แบบ rebase, bind และ lazy bind ของ `ledger_main_nochain` ให้เป็นแถวที่มี segment, section, address, type และ target และทำให้ได้เท่ากับ 21 แถวใน ข้อความ `dyld_info -fixups` ที่จับมาได้
- เพิ่ม program header `PT_GNU_RELRO` และ `DT_FLAGS` ที่มี `DF_BIND_NOW` ถึง `build_tiny_dyn_elf.py` ย้าย `.got.plt` เข้าไปอยู่ในช่วงที่ครอบคลุม และทำให้ `llvm-objdump -p` แสดง header ใหม่ ระบุใน README ของ fixtures ว่าส่วนใดของ full RELRO ที่ทำซ้ำได้ และส่วนใดที่มีเพียง glibc เท่านั้นที่ทำได้
- เขียน reader `.pdata` สำหรับ PE32+ image และ function finder ที่ใช้ `RUNTIME_FUNCTION` begin address สร้าง object ด้วย `clang -target x86_64-pc-windows-msvc -c` โดยไม่ใช้ `-fno-asynchronous-unwind-tables` อ่าน `.pdata` relocation ของมัน และระบุว่าฟังก์ชันใดในนั้นเป็น leaf function ที่ตารางนั้นไม่มี
- เขียนเทสต์สำหรับ reader แต่ละตัวที่เปรียบเทียบกับข้อความจาก tool ที่จับมาได้

ความสำเร็จหมายความว่า `python3 code/main.py macho ledger_main_nochain` พิมพ์ fixup rows 21 แถวชุดเดียวกับที่ `dyld_info` พิมพ์ ELF ขนาดเล็กมี `PT_GNU_RELRO` ที่ `llvm-objdump` แสดงรายการ และ finder `.pdata` ระบุชื่อฟังก์ชันที่มันหาได้ และแสดงรายการ leaf function ที่มันหาไม่ได้

## ผลงานประจำบทเรียน (Lesson Artifact)

บทเรียนนี้มี `outputs/skill-linking-loading-and-stripped-binaries.md` ใช้มันเพื่อเปลี่ยนโปรแกรมที่คุณสร้างให้เป็นรายการ import พร้อม provider การไล่ตาม call หนึ่งครั้งไปยัง slot ที่ loader เติมค่า คำอธิบายว่า `strip` ลบอะไรออกและเหลืออะไรไว้ และการกู้คืน function start และชื่อที่มีคะแนนใน build ที่ถูก strip แล้ว ต้องมี unstripped twin เป็น ground truth รายการผลลัพธ์จาก tool ที่จับมาได้สำหรับทุก claim และบันทึกของ collision ทุกรายการ

## ตรวจสอบผล (Verify It)

รัน demo และชุดทดสอบแบบ deterministic:

```bash
cd phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries
python3 code/main.py
npx tsx code/main.ts
python3 code/tests/test_main.py
```

การตรวจสอบควรพิสูจน์ว่า:

- dynamic section ของ `tiny-dyn-x86_64` ตรงกับ `llvm-objdump -p` ทุก tag และ `DT_FLAGS_1` มี `DF_1_PIE`
- ระเบียน `R_X86_64_JUMP_SLOT` ทั้งสองตรงกับ `llvm-objdump -R` และระบุ `puts` และ `exit`
- PLT0 push GOT+8 และ jump ผ่าน GOT+16 แต่ละ entry อ่าน slot ของตน และ push index ของตน และแต่ละ slot เก็บ address ของ `pushq` ของตัวเอง
- section และ program header ของ ELF ขนาดเล็กตรงกับ `llvm-objdump -h -p`
- ระเบียน relocation ของ ELF object ทั้งสองตรงกับ `llvm-objdump -r`
- link plan พบ PLT symbol สองตัว direct call สี่ครั้ง relative relocation สองรายการ และขนาดของ image ขนาดเล็ก
- ตาราง section ของ COFF, ระเบียน symbol 37 รายการพร้อม auxiliary record และ relocation ตรงกับ `llvm-objdump -h -t -r` และ `/16` resolve ไปยัง `.llvm_addrsig`
- ระเบียน `REL32` ของ COFF สามรายการของ `ledger` อยู่ที่ offset `PC32` ของ ELF ทั้งสามตำแหน่ง
- PE header, `DllCharacteristics` และ data directory ตรงกับ `llvm-objdump -p`
- import directory, hint/name entry และ IAT ตรงกับ `llvm-objdump` และ `pefile` และ IAT เท่ากับ lookup table ก่อน binding
- export directory และ base relocation `DIR64` ถอดรหัสได้ และ pointer ที่ถูก relocate ระบุสตริง "linked by hand"
- `ff 15` ที่ RVA `0x100b` resolve ไปยัง IAT slot ของ `puts`
- flag ของ Mach-O, ชื่อ load command 19 รายการ และ library สองตัว ตรงกับ `otool`
- stub เจ็ดตัวถอดรหัสเป็น `__got` slot แปดตัว และ indirect symbol table ตรงกับ `otool -Iv`
- header ของ chained fixups ตรงกับ `llvm-objdump --macho --chained-fixups`
- การไล่ chain ทำซ้ำ raw word ทั้งสิบสองของ `dyld_info -fixup_chain_details` ได้ครบ
- แถว fixup และตาราง import ตรงกับ `dyld_info -fixups` และ `-imports`
- exports trie ตรงกับ `dyld_info -exports` ทั้งสำหรับ dylib และสำเนาที่ strip แล้ว
- `nm_lines()` เท่ากับ `nm -m` ทั้งสำหรับ executable และสำเนาที่ strip แล้ว
- `strip` ลบ `_main`, `_fns` และ `_names` ออก เก็บชื่อไว้เก้าชื่อและ `radr://5614542` stab หนึ่งรายการ และโปรแกรมที่ strip แล้วพิมพ์ผลลัพธ์เดิมออกมา
- layout แบบ legacy มี `LC_DYLD_INFO_ONLY` lazy pointer เจ็ดตัว และ rebase เข้าไปยัง `__stub_helper`
- relocation ของ arm64 object ตรงกับ `llvm-objdump -r`
- `LC_FUNCTION_STARTS` กู้คืนได้ห้าจากห้าทั้งสองระดับ และเท่ากับ `nm` และ `dyld_info -function_starts`
- การ scan `sub sp` พบห้าจากห้าที่ `-O0` และหนึ่งจากห้าที่ `-O2` และการ scan frame `stp` ไม่พบเลย
- เป้าหมาย `bl` บวกกับ entry `LC_MAIN` กู้คืนได้ห้าจากห้า
- signature ระบุชื่อฟังก์ชันทั้งห้าทั้งสองระดับ และบันทึกการแยก collision `grade` ด้วย byte 44
- CRC16 ของ "123456789" คือ `0x6e90` และไบต์แปดไบต์ใต้คู่ GOT-load ของ `main` เป็น variant
- ทุกไบต์ของ object ที่ไม่ใช่ variant เท่ากับไบต์ที่ link แล้ว
- demo และข้อมูลของ figure รายงาน address เดียวกัน และ site module ฝังข้อมูลเดียวกันใน ES5

## รูปแบบความล้มเหลวในการใช้งานจริง (Production Failure Modes)

| ความล้มเหลว | สิ่งที่ tool ที่อ่อนรายงาน | สิ่งที่การวิเคราะห์ต้องพิสูจน์ |
|---|---|---|
| `bl` หรือ `call` ที่ลงไปใน stub | "เรียกฟังก์ชันที่ไม่มีชื่อที่ 0x694" | ไบต์ของ stub, slot ที่มันโหลด และ import ที่ slot นั้น bind |
| GOT word ที่อ่านจากไฟล์ | "pointer เสียหาย 0x8010000000000007" | bit 63 คือ bind, `next` คือ 2, ordinal 7 คือ `_puts` จาก library 2 |
| `PLT32` ใน object | "ทุก call ผ่าน PLT" | defined symbol ถูกลดรูปเป็นระยะตรง (direct distance) เท่านั้น ส่วน undefined เท่านั้นที่ได้ entry |
| อ่าน partial RELRO เป็น full | "GOT เป็น read-only" | slot `.got.plt` หลังสาม slot ที่สงวนไว้อยู่นอก `PT_GNU_RELRO` โดยไม่มี `-z now` |
| เปรียบเทียบ `REL32` ของ COFF กับ `PC32` ของ ELF | "build บน Windows มี relocation ต่างกัน" | offset เหมือนกัน `-4` อยู่ทั้งใน addend ของ ELF และในฟิลด์ของ COFF |
| อ่าน IAT ก่อนโหลด | "import ชี้ไปยังสตริง" | IAT เท่ากับ lookup table จนกว่า loader จะ bind และสตริงเหล่านั้นคือ hint/name entry |
| dylib ที่ strip แล้ว | "ไม่มี symbol ไม่มีการ export อะไร" | exports trie และ `LC_FUNCTION_STARTS` แสดงรายการฟังก์ชันทุกตัว |
| `nm` บน executable ที่ strip แล้ว | "มีฟังก์ชันเดียว" | `LC_FUNCTION_STARTS` แสดงรายการ start ห้ารายการ ยาวเก้าไบต์ |
| การ scan prologue ที่ `-O2` | "มีฟังก์ชันเดียว" | leaf function สี่ตัวไม่มี frame เป้าหมายของ call และตาราง start จะพบมัน |
| ฟังก์ชันสองตัวใช้ 36 ไบต์ร่วมกัน | "grade_label คือ grade" | ไบต์ท้ายที่ตำแหน่ง 44 และความยาว 60 กับ 72 แยก collision ออก |
| การรัน tool กับ build ของเครื่องอื่น | ตัวเลขในข้อความนี้ | จับผลลัพธ์ทุกรายการใหม่จาก fixtures ของคุณเอง |

## กฎการปฏิบัติงาน (Operational Rule)

ติดตามทุก external call ตั้งแต่จุดที่เรียกไปจนถึง slot ที่ loader เติมค่า และถอดรหัส word ใน slot นั้นตามที่ format กำหนด ก่อนที่คุณจะเรียกมันว่า address ให้ strip ก็ต่อเมื่อคุณได้บันทึกแล้วว่า loader ยังต้องใช้อะไรบ้าง กู้คืน function start จากตารางที่ link editor เขียนไว้ก่อนที่คุณจะ scan หาไบต์ ให้คะแนน finder ทุกตัวเทียบกับ twin ที่มี symbol และบันทึก signature collision ทุกรายการพร้อมไบต์ที่แยกมันออก

## อ่านเพิ่มเติม (Further Reading)

- [System V gABI, chapter 5: Program Loading and Dynamic Linking](https://www.sco.com/developers/gabi/latest/ch5.dynamic.html)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement: section 5.2 and Table 4.9](https://gitlab.com/x86-psABIs/x86-64-ABI)
- [Drepper, "How To Write Shared Libraries", version 4.1.2](https://akkadia.org/drepper/dsohowto.pdf)
- [Drepper, "ELF Symbol Versioning"](https://akkadia.org/drepper/symbol-versioning)
- [Jelinek, "Little hardening DSOs/executables against exploits", binutils list, 2004-01-06](https://www.sourceware.org/ml/binutils/2004-01/msg00070.html)
- [Taylor, "Linker relro", 2008](https://www.airs.com/blog/archives/189)
- [binutils commit bd7ab16b: PLT32 for calls, 2018-02-13](https://gnu.googlesource.com/binutils-gdb/+/bd7ab16b4537788ad53521c45469a1bdae84ad4a) และ [LLVM D43383](https://reviews.llvm.org/D43383)
- [GNU Binutils: strip](https://sourceware.org/binutils/docs/binutils/strip.html) และ [llvm-objcopy](https://llvm.org/docs/CommandGuide/llvm-objcopy.html)
- [Microsoft, PE Format](https://learn.microsoft.com/en-us/windows/win32/debug/pe-format)
- [CALL instruction reference, FF /2](https://www.felixcloutier.com/x86/call)
- [Apple, mach-o/loader.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h) และ [mach-o/nlist.h](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/nlist.h)
- [Apple dyld, mach-o/fixup-chains.h](https://github.com/apple-oss-distributions/dyld/blob/main/include/mach-o/fixup-chains.h)
- [Apple ld64, stub_arm64.hpp](https://github.com/apple-oss-distributions/ld64/blob/main/src/ld/passes/stubs/stub_arm64.hpp)
- [Xcode 13 release notes: chained fixups](https://developer.apple.com/documentation/xcode-release-notes/xcode-13-release-notes) และ [WWDC22 session 110362, "Link fast: Improve build and launch times"](https://developer.apple.com/videos/play/wwdc2022/110362/)
- [strip(1)](https://keith.github.io/xcode-man-pages/strip.1.html), [ld(1)](https://keith.github.io/xcode-man-pages/ld.1.html) และ [dyld(1)](https://keith.github.io/xcode-man-pages/dyld.1.html)
- [Hex-Rays, IDA F.L.I.R.T. Technology: In-Depth](https://docs.hex-rays.com/core/flirt/concepts/ida-f.l.i.r.t.-technology-in-depth) และ [Lumina overview](https://docs.hex-rays.com/add-ons/lumina/overview)
- [Ghidra Function ID help](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/FunctionID/src/main/help/help/topics/FunctionID/FunctionID.html) และ [AARCH64 function start patterns](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Processors/AARCH64/data/patterns/AARCH64_LE_patterns.xml)
- [Vector 35, WARP](https://github.com/Vector35/warp) และ [Binary Ninja WARP guide](https://docs.binary.ninja/guide/warp.html)
- [BinDiff manual](https://www.zynamics.com/bindiff/manual/) และ [BinDiff source](https://github.com/google/bindiff)
- [Diaphora](https://github.com/joxeankoret/diaphora)
- [rizin pat.c, ตัว parser ของ .pat](https://github.com/rizinorg/rizin/blob/dev/librz/sign/pat.c), [radare2 flirt.c](https://github.com/radareorg/radare2/blob/master/libr/anal/flirt.c) และ [radare2 book: Zignatures](https://book.rada.re/signatures/zignatures.html)
- [Andriesse et al., "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse) และ [Andriesse, Slowinska, Bos, "Compiler-Agnostic Function Detection in Binaries" (EuroS&P 2017)](https://danielandriesse.com/papers/eurosp-2017.pdf)
- [Bao et al., ByteWeight (USENIX Security 2014)](https://www.usenix.org/conference/usenixsecurity14/technical-sessions/presentation/bao) และ [Shin, Song, Moazzezi, "Recognizing Functions in Binaries with Neural Networks" (USENIX Security 2015)](https://www.usenix.org/conference/usenixsecurity15/technical-sessions/presentation/shin)
- [LIEF changelog](https://lief.re/doc/latest/changelog.html), [pyelftools](https://github.com/eliben/pyelftools) และ [pefile](https://github.com/erocarrera/pefile)
