# กายวิภาคของโปรแกรม: การเขียนตัวอ่าน ELF ตั้งแต่ศูนย์ (Program Anatomy: An ELF Reader From Scratch)

> โปรแกรมที่คอมไพล์แล้วคือชุดของตารางที่ชี้ไปยังกันและกัน ตัวอ่านที่คุณเขียนเองจะให้ผลลัพธ์ที่คุณตรวจสอบได้ทีละไบต์

**Type:** Build
**Languages:** Python (stdlib), TypeScript, C (fixture only)
**Prerequisites:** Phase 0 · 01 (Dev Environment) with clang installed, Python 3.10 or later, hexadecimal arithmetic
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุกฎการอนุญาตสำหรับทุกเป้าหมายในแทร็กนี้ และข้อจำกัดสี่ข้อของ 17 U.S.C. 1201(f)
- อ่าน ELF header, section header table และ string table ทั้งสองตารางด้วย `struct.unpack`
- ถอดรหัสรายการ `.symtab` และเรคอร์ด `.rela` ด้วยชื่อจาก gABI และ x86-64 psABI
- คืนค่าไบต์ที่ตรงของฟังก์ชันที่ระบุชื่อ และแมปทุก file offset ไปยังโครงสร้างที่เป็นเจ้าของ
- อ่าน program header และแมป virtual address ไปยัง file offset ผ่าน `PT_LOAD`
- อ่าน load command ของ Mach-O object และระบุว่าแต่ละคำสั่งสอดคล้องกับแนวคิดของ ELF ตัวใด

## ก่อนเริ่ม: การอนุญาตและกฎหมาย (Before You Start: Authorization and the Law)

ทุกเป้าหมายในบทที่ 32 ถึง 36 คือโปรแกรมที่คุณเขียนและคอมไพล์เอง ซอร์สคือ `code/fixtures/ledger.c` ซึ่งเป็นฟังก์ชัน C สั้นๆ สี่ฟังก์ชัน คุณเป็นเจ้าของทั้งซอร์ส คำสั่งคอมไพเลอร์ และ object file ที่คอมไพเลอร์สร้างขึ้น ไม่มีใบอนุญาตที่ต้องอ่าน ไม่มีการป้องกันที่ต้องข้าม และไม่มีโค้ดของบุคคลที่สามที่คุณเปิดดู แทร็กนี้ไม่ครอบคลุมการป้องกันซอฟต์แวร์ การตรวจสอบลิขสิทธิ์ หรือโปรแกรมที่คุณไม่ได้เป็นเจ้าของเลย

กฎนี้มีอยู่เพราะกฎหมายถือว่า disassembly คือการคัดลอก ในคดี *Sega Enterprises Ltd. v. Accolade, Inc.*, 977 F.2d 1510 (9th Cir. 1992) ศาลตัดสินว่าสำเนาระหว่างทางที่เกิดขึ้นระหว่างการทำ disassembly เป็นสำเนาภายใต้ Copyright Act จากนั้นศาลตัดสินว่า "where disassembly is the only way to gain access to the ideas and functional elements embodied in a copyrighted computer program and where there is a legitimate reason for seeking such access, disassembly is a fair use of the copyrighted work, as a matter of law." 

คดีที่สองคือ *Sony Computer Entertainment, Inc. v. Connectix Corp.*, 203 F.3d 596 (9th Cir. 2000) Connectix คัดลอก BIOS ของ PlayStation ขณะสร้าง emulator และศาลตัดสินว่าสำเนาเหล่านั้นเป็น fair use ทั้งสองคดีคุ้มครองการศึกษา ไม่มีคดีใดคุ้มครองโค้ดที่คัดลอกมาในผลิตภัณฑ์สุดท้าย

กฎหมายสองฉบับกำหนดขอบเขต 17 U.S.C. 1201(f) อนุญาตให้บุคคลที่ "has lawfully obtained the right to use a copy of a computer program" หลีกเลี่ยง access control ได้ "for the sole purpose of identifying and analyzing those elements of the program that are necessary to achieve interoperability of an independently created computer program with other programs" มีข้อจำกัดสี่ข้อซ้อนกัน ได้แก่ สำเนาที่ได้มาโดยชอบ วัตถุประสงค์เพื่อ interoperability องค์ประกอบที่ไม่ได้ "readily available" อยู่แล้ว และการวิเคราะห์ที่ไม่ละเมิดลิขสิทธิ์อยู่แล้ว Section 1201(f) เป็นข้อยกเว้นเฉพาะกฎต่อต้านการหลีกเลี่ยง (anti-circumvention) เท่านั้น คำถามเรื่องการคัดลอกยังอยู่ภายใต้ fair use

ในสหภาพยุโรป Directive 2009/24/EC Article 5(3) ครอบคลุมการศึกษา บุคคลที่มีสิทธิ์ใช้สำเนาสามารถ "observe, study or test the functioning of the program in order to determine the ideas and principles which underlie any element of the program" สิทธิ์นี้ใช้ได้ระหว่างการโหลด แสดงผล รัน ส่งต่อ หรือเก็บโปรแกรม

Article 6 อนุญาตให้ทำ decompilation โดยไม่ต้องได้รับอนุญาตจากผู้ทรงสิทธิ์ เมื่อ "indispensable to obtain the information necessary to achieve the interoperability of an independently created computer program" เงื่อนไขตรงกับ 1201(f) ผู้รับอนุญาตเป็นผู้กระทำการ ข้อมูลนั้นไม่ได้ readily available อยู่แล้ว และการกระทำอยู่ภายในขอบเขตเฉพาะส่วนที่จำเป็น Article 6(2) ห้ามใช้ผลลัพธ์เพื่อเป้าหมายอื่น หรือกับโปรแกรมที่คล้ายกันอย่างมากในการแสดงออก Article 8 ทำให้ข้อกำหนดในสัญญาที่ขัดกับ Article 6 หรือ Article 5(3) เป็นโมฆะ

| แหล่งที่มา | สิ่งที่อนุญาต | เงื่อนไข |
|---|---|---|
| 17 U.S.C. 1201(f) | หลีกเลี่ยง access control เพื่อวิเคราะห์โปรแกรม | สำเนาที่ได้มาโดยชอบ, วัตถุประสงค์ด้าน interoperability, ข้อมูลที่ไม่ได้ readily available, ไม่ละเมิดลิขสิทธิ์ |
| Directive 2009/24/EC Art. 5(3) | สังเกต ศึกษา และทดสอบโปรแกรมที่กำลังทำงาน | มีสิทธิ์ใช้สำเนา, การกระทำอยู่ภายในการโหลดและการรันตามปกติ |
| Directive 2009/24/EC Art. 6 | Decompilation | ผู้รับอนุญาต, วัตถุประสงค์ด้าน interoperability, ข้อมูลที่ไม่ได้ readily available, จำกัดเฉพาะส่วนที่จำเป็น |
| *Sega v. Accolade* | Disassembly เป็น fair use | เป็นวิธีเดียวที่จะเข้าถึงแนวคิดและองค์ประกอบเชิงฟังก์ชัน, มีเหตุผลที่ชอบธรรม |
| *Sony v. Connectix* | สำเนาระหว่างทางระหว่าง reverse engineering | ผลิตภัณฑ์สุดท้ายที่ไม่ละเมิดลิขสิทธิ์ |

เนื้อหานี้มาจากกฎหมายและคำพิพากษา ไม่ใช่คำแนะนำทางกฎหมาย เมื่อเป้าหมายในอนาคตไม่ใช่ของคุณ ให้ขอการอนุญาตเป็นลายลักษณ์อักษรก่อนเปิดไฟล์ และเก็บการอนุญาตนั้นไว้พร้อมหลักฐานของคุณ Section 2.1 ของคู่มือ Reverse Engineering 101 ให้การอ้างอิงฉบับเต็มและคดีของ CJEU

## ปัญหา (The Problem)

คุณคอมไพล์ `ledger.c` และรัน `llvm-objdump -t` บน object นั้น ผลลัพธ์แสดง `percent_change` ที่ value `0000000000000000` ขนาด `0000000000000010` ฟังก์ชันนั้นคือ 16 ไบต์ใดของไฟล์ขนาด 1,768 ไบต์ รายการยังแสดง `R_X86_64_PC32 .rodata+0x10` ที่ offset `0x36` และสี่ไบต์ตรงตำแหน่งนั้นในไฟล์เป็นศูนย์ มันจะกลายเป็นอะไร และเหตุใด addend จึงเป็น `0x10` ทั้งที่ตารางเริ่มที่ `0x14`

rea ตอบคำถามเรื่องเลย์เอาต์ด้วย `inspect_binary_layout` และเครื่องมือนั้นมีเฉพาะบน Linux x64 ที่มี pwntools 4.15.0 อยู่หลัง `REA_PWNTOOLS_PYTHON` บน Mac เครื่องนี้ไม่มี `address_to_file_offset` ต้องใช้ session ของ Ghidra และสำเนาไบต์ของไฟล์ต้นฉบับที่สมบูรณ์พร้อม SHA-256 ที่ตรงกัน `inspect_artifact` แสดงรายการสิ่งที่ container เก็บไว้ตาม path และ content hash มันไม่เคยเปิดตารางภายใน object file เลย ดังนั้นคุณต้องเขียนตัวอ่านเองด้วย Python ประมาณ 950 บรรทัดโดยใช้ `struct.unpack` และไม่มี dependency ใดๆ เทสต์จะเปรียบเทียบทุกตารางกับข้อความ `llvm-objdump` ที่บันทึกไว้ครั้งเดียวในไฟล์ fixtures

```figure
elf-byte-map
```

## ไฟล์คือตารางที่ชี้ไปยังตาราง (The File Is Tables That Point at Tables)

System V gABI บทที่ 4 รูปที่ 4-1 วาดมุมมองสองแบบของไฟล์เดียวกัน มุมมองการลิงก์ประกอบด้วย ELF header, program header table แบบไม่บังคับ, sections และ section header table ที่จำเป็น ส่วนมุมมองการรันประกอบด้วย ELF header, program header table ที่จำเป็น, segments และ section header table แบบไม่บังคับ gABI เพิ่มประโยคหนึ่งที่กำกับการอ่านทั้งหมด: "Only the ELF header has a fixed position in the file" โครงสร้างอื่นทุกตัวถูกค้นหาจาก offset ที่เก็บไว้ในโครงสร้างอีกตัวหนึ่ง

gABI ยังกำหนดชนิดข้อมูลแบบ scalar และระบุว่า "ELF uses no bit-fields" `Elf64_Addr` และ `Elf64_Off` มีขนาด 8 ไบต์ `Elf64_Half` มีขนาด 2 `Elf64_Word` มีขนาด 4 และ `Elf64_Xword` มีขนาด 8 x86-64 psABI หัวข้อ 4.1.1 กำหนดให้ `ELFCLASS64`, `ELFDATA2LSB`, `e_machine` `EM_X86_64` (62) และ `e_flags` เป็น 0 การใช้ little-endian ร่วมกับความกว้างคงที่หมายความว่า `struct.unpack` ที่มี prefix `<` จะอ่านทุกเรคอร์ดในการเรียกครั้งเดียว

64 ไบต์แรกของ `ledger-x86_64-O1.o`:

```text
00000000: 7f45 4c46 0201 0100 0000 0000 0000 0000  .ELF............
00000010: 0100 3e00 0100 0000 0000 0000 0000 0000  ..>.............
00000020: 0000 0000 0000 0000 2804 0000 0000 0000  ........(.......
00000030: 0000 0000 4000 0000 0000 4000 0b00 0100  ....@.....@.....
```

อ่านเทียบกับหน้า "ELF Header" ของ gABI `e_ident` คือ 16 ไบต์ `7f 45 4c 46` (magic) class 2 (64-bit) data 1 (little-endian) version 1 OS ABI 0 (System V) และ padding

จากนั้น `e_type` `0x0001` คือ `ET_REL` ซึ่งเป็น relocatable object `e_machine` `0x003e` คือ 62 `EM_X86_64` `e_entry` เป็นศูนย์เพราะ object ไม่มี entry point `e_phoff` เป็นศูนย์เพราะ object ไม่มี program header `e_shoff` คือ `0x428` ซึ่งเป็น file offset ของ section header table แถวสุดท้ายเก็บ `e_ehsize` `0x40` `e_phentsize` เป็น 0 `e_phnum` เป็น 0 `e_shentsize` `0x40` `e_shnum` `0x0b` (11 headers) และ `e_shstrndx` `0x0001`

ตัวอ่านแปลงแถวนั้นเป็นการเรียกเพียงครั้งเดียว:

```python
fields = struct.unpack_from("<HHIQQQIHHHHHH", data, 16)
```

format string คือรูปแบบตามรูปของ gABI อ่านจากซ้ายไปขวา: halfword สองตัว word หนึ่งตัว ค่า 8 ไบต์สามค่า word หนึ่งตัว และ halfword หกตัว ตัวอ่านจะปฏิเสธไฟล์ที่ magic, class หรือ byte order ไม่ตรง และปฏิเสธค่า `e_shentsize` หรือ `e_phentsize` ที่ไม่ใช่ 64 และ 56 ความกว้างที่ผิดจะทำให้ offset ทุกตัวหลังจากนั้นผิดไปหมด จึงวางการตรวจสอบนี้ไว้ตอนต้น
## Section Header และ String Table สองตาราง (Section Headers and Two String Tables)

section header แต่ละตัวเป็น `Elf64_Shdr` ขนาด 64 ไบต์ (gABI Figure 4-8): `sh_name`, `sh_type`, `sh_flags`, `sh_addr`, `sh_offset`, `sh_size`, `sh_link`, `sh_info`, `sh_addralign` และ `sh_entsize` format string คือ `<IIQQQQIIQQ` ส่วน `sh_name` เป็น offset เข้าไปใน section ที่มี index เป็น `e_shstrndx` และชื่อจะจบที่ไบต์ศูนย์ตัวแรก ใน object นี้ `e_shstrndx` เท่ากับ 1 และ clang ตั้งชื่อ section นั้นว่า `.strtab` ดังนั้นตารางเดียวจึงใช้ได้ทั้งชื่อ section และชื่อ symbol

reader พิมพ์ header ทั้ง 11 ตัวของ object แบบ -O1 ออกมา:

```text
Idx Name             Type         Flags   Offset     Size       Addr Link Info Align
  0                  NULL                    0x0      0x0        0x0    0    0     0
  1 .strtab          STRTAB                0x368     0xbe        0x0    0    0     1
  2 .text            PROGBITS     AX        0x40     0x9f        0x0    0    0    16
  3 .rela.text       RELA         I        0x2a8     0x48        0x0   10    2     8
  4 .rodata          PROGBITS     A         0xe0     0x50        0x0    0    0     8
  5 .rela.rodata     RELA         I        0x2f0     0x78        0x0   10    4     8
  6 .rodata.str1.1   PROGBITS     AMS      0x130      0xa        0x0    0    0     1
  7 .comment         PROGBITS     MS       0x13a     0x2f        0x0    0    0     1
  8 .note.GNU-stack  PROGBITS              0x169      0x0        0x0    0    0     1
  9 .llvm_addrsig    LLVM_ADDRSIG E        0x368      0x0        0x0   10    0     1
 10 .symtab          SYMTAB                0x170    0x138        0x0    1    9     8
```

index 0 เป็น null header ที่สงวนไว้ `.text` เก็บโค้ด 159 ไบต์ที่ file offset `0x40` ต่อจาก header พอดี โดยมี flag `A` (จัดสรรในหน่วยความจำ) และ `X` (รันได้) `.rodata` เก็บข้อมูลแบบ read-only 80 ไบต์ `.rodata.str1.1` เก็บสตริง label ห้าตัว `F\0D\0C\0B\0A\0` ยาว 10 ไบต์ โดยมี flag `M` (merge ได้) และ `S` (สตริง)

`.comment` เก็บ compiler stamp ยาว 47 ไบต์ `\0Apple clang version 17.0.0 (clang-1700.6.3.2)\0` ส่วน `.llvm_addrsig` มี type เป็น `0x6fff4c03` ซึ่งอยู่ในช่วงเฉพาะ OS ตั้งแต่ `SHT_LOOS` ถึง `SHT_HIOS` ที่ gABI สงวนไว้ และ LLVM ใช้ `ELF.h` เรียกมัน flag ของมันคือ `E` เท่ากับ `SHF_EXCLUDE` ดังนั้น linker จะทิ้งมันไป

คอลัมน์ `sh_link` และ `sh_info` คือ pointer ที่ชี้ระหว่างตาราง `.rela.text` มี `sh_info` เป็น 2 และ `sh_link` เป็น 10 หมายความว่ามัน patch section 2 และดึง symbol จาก section 10 `.symtab` มี `sh_link` เป็น 1 ซึ่งเป็น string table สำหรับชื่อ symbol และ `sh_info` เป็น 9 ซึ่งเป็น index ของ symbol ตัวแรกที่ไม่ใช่ local `sh_addr` เป็นศูนย์ทุกแถว เพราะ object ยังไม่มี address linker เป็นผู้กำหนดให้

กฎของ gABI สองข้อทำให้ reader วาดแผนที่ทั้งไฟล์ได้ครบ: section "อยู่ต่อเนื่องกันและไม่ซ้อนทับกัน" และไฟล์ "อาจมีพื้นที่ที่ไม่ได้ใช้งาน" reader เรียงทุกโครงสร้างตาม offset แล้วเติมช่องว่าง:

```text
     0x0 +64    header   ELF header
    0x40 +159   section  .text
    0xdf +1     gap      inactive space
    0xe0 +80    section  .rodata
   0x130 +10    section  .rodata.str1.1
   0x13a +47    section  .comment
   0x169 +7     gap      inactive space
   0x170 +312   section  .symtab
   0x2a8 +72    section  .rela.text
   0x2f0 +120   section  .rela.rodata
   0x368 +190   section  .strtab
   0x426 +2     gap      inactive space
   0x428 +704   table    section header table
```

ช่องว่างทั้งสามรวมกัน 10 ไบต์ และทุกช่องเกิดจาก alignment `.rodata` มี `sh_addralign` เป็น 8 มันจึงเริ่มที่ `0xe0` แทนที่จะเป็น `0xdf` `.symtab` มี alignment 8 ดังนั้นจึงมีเจ็ดไบต์ที่ไม่ได้ใช้หลัง `.comment` ตาราง section header เองก็จัด alignment ที่ 8 เช่นกัน

section ที่มี type `SHT_NOBITS` ไม่กินไบต์ในไฟล์เลย reader จึงข้ามมันไปในแผนที่ ไม่มี section ใน object นี้ที่เป็น type นั้น แต่ `.bss` ในโปรแกรมที่ link แล้วเป็น type นั้น และ reader ที่เชื่อ `sh_size` ตรงนั้นจะอ่านเลยท้ายไฟล์ไป

## Symbol: Binding, Type, Section, Value, Size (Symbols: Binding, Type, Section, Value, Size)

`Elf64_Sym` หนึ่งตัวมีขนาด 24 ไบต์ (gABI Figure 4-18): `st_name`, `st_info`, `st_other`, `st_shndx`, `st_value`, `st_size` ใช้ format `<IBBHQQ` `st_info` รวมสอง field ไว้ด้วยกัน คือ binding อยู่ที่สี่บิตบน และ type อยู่ที่สี่บิตล่าง gABI ตั้งชื่อ binding ไว้ว่า `STB_LOCAL` 0, `STB_GLOBAL` 1, `STB_WEAK` 2 และ type ไว้ว่า `STT_NOTYPE` 0, `STT_OBJECT` 1, `STT_FUNC` 2, `STT_SECTION` 3, `STT_FILE` 4 สองบิตล่างของ `st_other` เก็บ visibility ซึ่ง `STV_DEFAULT` เป็น 0 ตลอดในที่นี้

```text
Idx            Value   Size Bind   Type    Section          Name
  0              0x0      0 LOCAL  NOTYPE  *UND*
  1              0x0      0 LOCAL  FILE    *ABS*            ledger.c
  2              0x0     20 LOCAL  OBJECT  .rodata          labels.rel
  3              0x0      0 LOCAL  SECTION .rodata          .rodata
  4              0x2      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.1
  5              0x4      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.2
  6              0x6      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.3
  7              0x8      2 LOCAL  OBJECT  .rodata.str1.1   .L.str.4
  8              0x0      0 LOCAL  SECTION .rodata.str1.1   .rodata.str1.1
  9              0x0     16 GLOBAL FUNC    .text            percent_change
 10             0x10     46 GLOBAL FUNC    .text            grade
 11             0x40     31 GLOBAL FUNC    .text            total
 12             0x60     63 GLOBAL FUNC    .text            grade_label
```

index 0 เป็น undefined symbol ที่สงวนไว้ `st_shndx` ระบุ section ที่นิยาม symbol นั้น โดยมีค่าสงวนสามค่า: `SHN_UNDEF` 0, `SHN_ABS` `0xfff1` สำหรับชื่อไฟล์ และ `SHN_COMMON` `0xfff2` section symbol มีชื่อว่าง `llvm-objdump` จึงพิมพ์ชื่อของ section นั้นเองแทน และ reader ก็ทำแบบเดียวกัน กฎของ gABI ที่ว่า "symbol ทั้งหมดที่มี binding เป็น STB_LOCAL ต้องมาก่อน weak และ global symbol" ปรากฏให้เห็นในเก้าแถวแรก และ `.symtab` บันทึกค่า 9 ไว้ใน `sh_info` ด้วยเหตุนี้

ใน relocatable object `st_value` คือ offset ภายใน section ของ symbol เพราะ `sh_addr` เป็นศูนย์ ดังนั้น file offset ของฟังก์ชันคือ `sh_offset + st_value - sh_addr` และความยาวของมันคือ `st_size`:

```python
section = elf.sections[symbol.st_shndx]
file_offset = section.sh_offset + (symbol.st_value - section.sh_addr)
code = elf.data[file_offset : file_offset + symbol.st_size]
```

สำหรับ `percent_change` ค่านั้นคือ `0x40 + 0` และ 16 ไบต์นั้นคือ `85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3` ขนาดสำคัญไม่น้อยกว่าจุดเริ่มต้น `grade` จบที่ `.text` offset `0x3e` สองไบต์ `66 90` ที่ตามมาคือ `nop` ที่ compiler เติมไว้เพื่อให้ `total` เริ่มที่ `0x40` ซึ่งเป็นขอบ 16 ไบต์ สองไบต์นั้นไม่ได้เป็นของ symbol ใดเลย บทที่ 33 ใช้ `st_size` เป็นเงื่อนไขหยุดของ disassembler และบทที่ 36 mask สองไบต์นั้นออกก่อนเปรียบเทียบกับผลที่ build ใหม่

## Relocation: ไบต์ศูนย์หมายถึงอะไร (Relocations: What the Zero Bytes Mean)

`Elf64_Rela` หนึ่งตัวมีขนาด 24 ไบต์ (gABI Figure 4-23): `r_offset`, `r_info` และ `r_addend` แบบมีเครื่องหมาย ใช้ format `<QQq` gABI แยก `r_info` ด้วย macro สองตัว: `ELF64_R_SYM(i)` คือ `i >> 32` และ `ELF64_R_TYPE(i)` คือ `i & 0xffffffff` ใน relocatable file `r_offset` คือ offset ภายใน section ที่ `sh_info` ของตารางระบุ ชื่อ type และสูตรมาจาก x86-64 psABI, Table 4.9 ในนั้น `S` คือค่าของ symbol, `A` คือ addend, `P` คือตำแหน่งที่ถูก patch และ `L` คือ entry ใน PLT `R_X86_64_64` คือ `S + A`, `R_X86_64_PC32` คือ `S + A - P` และ `R_X86_64_PLT32` คือ `L + A - P`

object แบบ -O1 มี record แปดตัว:

```text
  .rela.text       0x36 R_X86_64_PC32          .rodata+0x10
  .rela.text       0x84 R_X86_64_PC32          .rodata+0x24
  .rela.text       0x93 R_X86_64_PC32          .rodata-0x4
  .rela.rodata      0x0 R_X86_64_PC32          .rodata.str1.1
  .rela.rodata      0x4 R_X86_64_PC32          .L.str.1+0x4
  .rela.rodata      0x8 R_X86_64_PC32          .L.str.2+0x8
  .rela.rodata      0xc R_X86_64_PC32          .L.str.3+0xc
  .rela.rodata     0x10 R_X86_64_PC32          .L.str.4+0x10
```

ลองแยกตัวแรกออกมาดู offset `0x36` อยู่ภายใน `grade` ซึ่งครอบคลุม `0x10` ถึง `0x3e` คำสั่งที่ `0x33` คือ `48 8d 0d 00 00 00 00` ซึ่งเป็น `lea` ของ address แบบ RIP-relative และ displacement สี่ไบต์ของมันอยู่ที่ `0x36` ตัวประมวลผลบวก displacement เข้ากับ address ของคำสั่งถัดไป `0x3a`

compiler ต้องการให้ผลลัพธ์เป็น `.rodata + 0x14` ซึ่งเป็นจุดที่ตารางค่า 32 บิตห้า entry `1, 2, 3, 4, 4` เริ่มต้น ดังนั้นค่าที่เก็บไว้ต้องเป็น `(.rodata + 0x14) - 0x3a` สูตร `S + A - P` เมื่อใช้ `P = 0x36` ได้ `.rodata + A - 0x36` ตั้งสองค่าให้เท่ากันจะได้ `A = 0x14 - 4 = 0x10` addend จึงเก็บ offset ของเป้าหมายลบด้วยสี่ไบต์ระหว่าง displacement กับจุดสิ้นสุดของคำสั่ง

ตารางนั้นคือสิ่งที่ clang คอมไพล์ `switch` ใน `grade` ที่ -O1 ได้ โค้ดคำนวณ `score / 10` ด้วยการคูณด้วย `0x66666667` กับการ shift สองครั้ง ลบ 6 เปรียบเทียบกับ 4 แล้ว index เข้าตาราง object ELF แบบ -O1 ไม่เก็บ symbol ของตารางนี้ไว้ การอ้างถึงทำผ่าน section symbol `.rodata` บวก addend และมีเพียง build แบบ arm64 ของซอร์สเดียวกันเท่านั้นที่ตั้งชื่อมันว่า `l_switch.table.grade` record ที่สองที่ `0x84` ใน `grade_label` ชี้ไปที่ตารางที่สองซึ่งเก็บค่าขนาด 8 ไบต์ที่ `.rodata + 0x28` record ที่สามที่ `0x93` ชี้ไปที่ `.rodata + 0x0` ซึ่งเป็นจุดเริ่มของ `labels.rel`

record `.rela.rodata` ทั้งห้าตัวเติม `labels.rel` แต่ละ entry อยู่ที่ offset `4i` และได้ addend `4i` ดังนั้น `S + A - P` จึงเท่ากับ address ของสตริงลบด้วย base ของตาราง `grade_label` อ่าน entry ด้วย `movslq` แล้วบวก base ของตารางกลับเข้าไป ก็ได้ pointer record แรกระบุ section symbol `.rodata.str1.1` ด้วย addend 0 เพราะสตริง `F` คือไบต์แรกของ section นั้น ส่วนตัวอื่นระบุ `.L.str.1` ถึง `.L.str.4` ซึ่งเป็น local label ของ compiler สำหรับ `D`, `C`, `B` และ `A`

ซอร์สเดียวกันคอมไพล์เป็นตารางสามแบบที่ระดับ optimization สามระดับ reader แสดงความต่างนี้ได้โดยไม่ต้องใช้ disassembler:

| Build | `labels` อยู่ที่ไหน | `grade` เลือกอย่างไร | `grade_label` เข้าถึง `grade` อย่างไร |
|---|---|---|---|
| -O0 | `.data` pointer ขนาด 8 ไบต์ห้าตัว record `R_X86_64_64` ห้าตัว | jump table ใน `.rodata`: record `R_X86_64_PC32` ห้าตัวที่ชี้เข้าไปใน `.text` | เรียกด้วย `R_X86_64_PLT32 grade-0x4` |
| -O1 | `.rodata` เป็น `labels.rel` entry แบบ relative 32 บิตห้าตัว | ตารางค่าที่ `.rodata+0x14` `R_X86_64_PC32` หนึ่งตัว | inline ไม่มีการเรียก |
| -O2 | เหมือน -O1 | เหมือน -O1 | inline `total` ขยายเป็น 140 ไบต์ |

ที่ -O0 `switch` เป็น jump table จริง ซึ่งห้า entry ชี้กลับเข้าไปใน `.text` ที่ `+0x91`, `+0x8c`, `+0x87`, `+0x82` และ `+0x86` การเรียก `grade` มี addend `-0x4` ตัวเดียวกันด้วยเหตุผลเดียวกับ `lea` ที่ -O1 optimizer เห็นว่าทุก case คืนค่าคงที่ จึงแทนที่การกระโดดด้วยตารางของผลลัพธ์ บทที่ 33 จะถอดรหัสทั้งสองรูปแบบ

## Program Header: มุมมองของ Loader (Program Headers: The Loader's View)

relocatable object ไม่มี program header ดังนั้น `e_phnum` จึงเป็น 0 ส่วน executable หรือ shared object มี และ loader ไม่อ่านอย่างอื่นเลย `Elf64_Phdr` หนึ่งตัวมีขนาด 56 ไบต์ (gABI Figure 5-1): `p_type`, `p_flags`, `p_offset`, `p_vaddr`, `p_paddr`, `p_filesz`, `p_memsz`, `p_align` ใช้ format `<IIQQQQQQ` gABI กำหนดกฎสามข้อสำหรับ entry `PT_LOAD` คือ ต้องเรียงตาม `p_vaddr` จากน้อยไปมาก, `p_memsz` ที่มากกว่า `p_filesz` หมายถึงเติมศูนย์ และ `p_vaddr` สอดคล้องกับ `p_offset` มอดุโล `p_align`

ทุก target ใน track นี้เป็นโปรแกรมที่คุณ build เอง และ linker บน Mac เครื่องนี้ไม่สามารถสร้าง Linux executable จาก `ledger.o` ได้ ดังนั้น fixture `tiny-x86_64` จึงมาจาก `code/fixtures/build_tiny_elf.py` ซึ่งเขียนไฟล์ขนาด 736 ไบต์ด้วย `struct.pack` ไฟล์ประกอบด้วย ELF header, program header สองตัว, `_start` ขนาด 36 ไบต์, `.rodata` ขนาด 3 ไบต์, symbol table และ section header หกตัว `_start` เขียน `ok\n` ไปยัง file descriptor 1 แล้วออกด้วย status 42 บน Linux x86-64 มันรันได้ ส่วนที่นี่มันเป็น fixture สำหรับเส้นทางของ program header

```text
Program headers:
  PT_LOAD          r-x offset=0x0 vaddr=0x400000 filesz=0x2e0 memsz=0x2e0 align=0x1000
  PT_GNU_STACK     rw- offset=0x0 vaddr=0x0 filesz=0x0 memsz=0x0 align=0x10

entry 0x4000b0 is file offset 0xb0 through PT_LOAD
```

`PT_LOAD` ตัวเดียวแมปทั้งไฟล์ขนาด 736 ไบต์ไปที่ `0x400000` reader แมป address ไปเป็น file offset โดยหา `PT_LOAD` ที่ครอบคลุม address นั้น แล้วคำนวณ `p_offset + (address - p_vaddr)` สำหรับ entry point ค่านั้นคือ `0 + (0x4000b0 - 0x400000) = 0xb0` ซึ่งเป็นจุดเริ่มของ `.text`

นี่คือการคำนวณเบื้องหลัง `address_to_file_offset` ของ rea สำหรับ target ของ Ghidra เครื่องมือนั้นคืนค่า `{address, file_offset}` ส่วน Hopper provider ก็คืน `provider_file_offset` และ `image_base_file_offset` เช่นกัน เครื่องมือนี้ต้องใช้สำเนาต้นฉบับของไฟล์ที่ครบสมบูรณ์ และ SHA-256 ของสำเนานั้นต้องตรงกับ target เอกสารของ `inspect_binary_layout` ใน rea มีบรรทัดหนึ่งที่ควรจำไว้: "linked address ไม่ใช่ runtime address" position-independent executable จะถูกโหลดที่ base ที่ kernel เลือก และ file offset เป็นพิกัดเดียวที่คงที่

program header ยังอธิบายด้วยว่าทำไม executable ที่ strip แล้วจึงยังรันได้ linker สามารถลบตาราง section header ออกทั้งหมดได้ และ `e_shoff` จะกลายเป็นศูนย์ เครื่องมือที่เดินผ่าน section จะไม่เห็นอะไรเลย ส่วน loader ไม่เคยมองมันอยู่แล้ว
## แนวคิดเดียวกันใน Mach-O (The Same Ideas in Mach-O)

Apple ไม่ได้เผยแพร่เอกสารสเปกแบบข้อความสำหรับ Mach-O ตัว header ในซอร์ส XNU คือสเปกนั้นเอง: `EXTERNAL_HEADERS/mach-o/loader.h`, `nlist.h` และ `reloc.h` ไฟล์ fixture `ledger-arm64-O1.o` คือ `ledger.c` เดียวกันที่สร้างด้วย `clang -target arm64-apple-macos -O1 -fno-asynchronous-unwind-tables -c`

`mach_header_64` มีขนาด 32 ไบต์: `magic`, `cputype`, `cpusubtype`, `filetype`, `ncmds`, `sizeofcmds`, `flags`, `reserved` magic คือ `0xfeedfacf`, `MH_MAGIC_64` `cputype` คือ `0x0100000c`, `CPU_TYPE_ARM64` `filetype` เท่ากับ 1, `MH_OBJECT` `ncmds` เท่ากับ 5 และ `sizeofcmds` เท่ากับ 616: load command ใช้ 616 ไบต์หลัง header และแต่ละตัวขึ้นต้นด้วย `{cmd, cmdsize}` flag `0x2000` คือ `MH_SUBSECTIONS_VIA_SYMBOLS`

```text
Load commands:
  0 LC_SEGMENT_64                cmdsize=472 at 0x20
  1 LC_BUILD_VERSION             cmdsize=24 at 0x1f8
  2 LC_LINKER_OPTIMIZATION_HINT  cmdsize=16 at 0x210
  3 LC_SYMTAB                    cmdsize=24 at 0x220
  4 LC_DYSYMTAB                  cmdsize=80 at 0x238
```

`LC_SEGMENT_64` (0x19) คือคำตอบของ Mach-O สำหรับทั้งสองตารางของ ELF `segment_command_64` ของมันมี `segname`, `vmaddr`, `vmsize`, `fileoff`, `filesize`, `maxprot`, `initprot`, `nsects` และ `flags` จากนั้น record ชนิด `section_64` จำนวน `nsects` ตัว ขนาดตัวละ 80 ไบต์ อยู่ใน command เดียวกัน คอมเมนต์ `loader.h` บน `MH_OBJECT` ระบุว่า section อยู่ "ใน segment ที่ไม่มีชื่อเพียงอันเดียวโดยไม่มี segment padding" fixture แสดงเรื่องนี้: มี segment เดียวที่ชื่อว่าง `fileoff` เท่ากับ 648, `filesize` เท่ากับ 456 และมีห้า section

```text
  Idx Section                    Addr   Size Offset Reloff Nreloc Type
    1 __TEXT,__text               0x0   0xd0    648   1104      6 S_REGULAR
    2 __DATA,__const             0xd0   0x28    856   1152      5 S_REGULAR
    3 __TEXT,__cstring           0xf8    0xa    896      0      0 S_CSTRING_LITERALS
    4 __TEXT,__const            0x108   0x40    912      0      0 S_REGULAR
    5 __LD,__compact_unwind     0x148   0x80    976   1192      4 S_REGULAR
```

แต่ละ section ระบุ segment แม่ของตัวเองใน `segname` ดังนั้น section สองตัวที่ชื่อ `__const` จึงแยกกันได้ เพราะตัวหนึ่งคือ `__DATA,__const` และอีกตัวคือ `__TEXT,__const` relocation เก็บแยกต่อ section ผ่าน `reloff` และ `nreloc` ส่วน ELF มี section `.rela.X` แยกต่อเป้าหมายแต่ละตัว

`relocation_info` แต่ละตัวมีขนาด 8 ไบต์ `r_address` แบบมีเครื่องหมายมาก่อน ตามด้วยฟิลด์ 32 บิตที่บรรจุเป็น `r_symbolnum` (24 บิต), `r_pcrel` (1), `r_length` (2), `r_extern` (1) และ `r_type` (4) record `__text` หกตัวคือสามคู่ของ `ARM64_RELOC_PAGE21` และ `ARM64_RELOC_PAGEOFF12` คู่ละหนึ่งต่อการอ้างอิงตารางหนึ่งรายการ `adrp` บวก `add` ของ arm64 ทำงานเท่ากับ `lea` ตัวเดียวของ x86-64 ดังนั้นแต่ละการอ้างอิงต้องใช้สอง record record `__DATA,__const` ห้าตัวคือ `ARM64_RELOC_UNSIGNED` ที่มี `r_length` เท่ากับ 3 ดังนั้นแต่ละตัวแพตช์พอยน์เตอร์แบบ absolute ขนาด 8 ไบต์

ที่ -O1 build arm64 เก็บ `labels` เป็นพอยน์เตอร์ธรรมดา ขณะที่ build x86-64 สร้างตารางแบบ relative

`LC_SYMTAB` (0x2) เก็บ `symoff` เท่ากับ 1240, `nsyms` เท่ากับ 17, `stroff` เท่ากับ 1512, `strsize` เท่ากับ 176 และ 1512 บวก 176 เท่ากับ 1688 ซึ่งคือขนาดไฟล์ แต่ละ `nlist_64` มีขนาด 16 ไบต์: `n_strx`, `n_type`, `n_sect`, `n_desc`, `n_value` `n_type` เป็น bit field `N_TYPE` (mask `0x0e`) เท่ากับ `N_SECT` (`0xe`) หมายความว่านิยามอยู่ใน section ที่มีลำดับเริ่มจาก 1 เป็น `n_sect` `N_EXT` (`0x01`) ระบุว่าเป็น external symbol

`nlist_64` ไม่มีฟิลด์ขนาด เพื่อให้ได้ 24 ไบต์ของ `_percent_change` ผู้อ่านจะใช้ address ของ symbol ถัดไปใน section เดียวกัน คือ `_grade` ที่ `0x18` ในที่นี้ symbol ของภาษา C มี `_` นำหน้า ดังนั้นฟังก์ชันนี้จึงคือ `_percent_change`

`LC_DYSYMTAB` (0xb) เก็บกฎ locals-first แบบเดียวกับ `sh_info` ของ ELF: `ilocalsym` เท่ากับ 0, `nlocalsym` เท่ากับ 13, `iextdefsym` เท่ากับ 13, `nextdefsym` เท่ากับ 4 `LC_BUILD_VERSION` (0x32) เก็บ `platform` เท่ากับ 1 (macOS), `minos` เท่ากับ 26.0 และ `sdk` เท่ากับ 26.2 เป็นจำนวนเต็มแบบ packed `XXXX.YY.ZZ` command นี้คือเหตุผลที่ fixture arm64 ถูก commit เป็นไบต์ build บน Mac ที่ใช้ SDK อีกตัวจะได้ไฟล์ที่ต่างออกไป

`compare_formats` ของผู้อ่านวางสองไฟล์เคียงข้างกัน:

| แนวคิด | ELF, `ledger-x86_64-O1.o` | Mach-O, `ledger-arm64-O1.o` |
|---|---|---|
| ตัวตนของไฟล์ | `e_ident` `7f 45 4c 46`, class 64, data LSB | `magic` `0xfeedfacf` |
| เครื่องเป้าหมาย | `e_machine` 62, `EM_X86_64` | `cputype` `0x100000c`, `CPU_TYPE_ARM64` |
| ชนิดของไฟล์ | `e_type` 1, `ET_REL` | `filetype` 1, `MH_OBJECT` |
| ตารางอยู่ที่ไหน | `e_shoff` `0x428`, 11 section header | 5 load command, 616 ไบต์หลัง header |
| โค้ด | `.text` ที่ `0x40` ขนาด `0x9f` flags `AX` | `__TEXT,__text` ที่ 648 ขนาด `0xd0` อยู่ใน segment ที่ไม่มีชื่อ |
| ชื่อ symbol | `.symtab` (section 10), ชื่ออยู่ใน `.strtab` ถึง `sh_link` 1 | `LC_SYMTAB` `symoff` 1240, `nsyms` 17, ชื่ออยู่ที่ `stroff` 1512 |
| ขนาด symbol | `st_size`: `percent_change` มี 16 ไบต์ | ไม่มีฟิลด์: symbol ถัดไปลบตัวนี้ได้ 24 ไบต์ |
| Relocation | `.rela.text`, 3 record, `R_X86_64_PC32` | `__text` `reloff` 1104, 6 record, `PAGE21` และ `PAGEOFF12` |
| ไบต์ของฟังก์ชัน | `percent_change`: 16 ไบต์ที่ `0x40` | `_percent_change`: 24 ไบต์ที่ `0x288` |

rea อ่าน Mach-O ผ่าน `inspect_macho` ซึ่งรัน `otool -h -l`, `nm -gjU`, `dyld_info -imports -exports` และ `dwarfdump --uuid` ถึง `xcrun` ผู้อ่านของคุณไม่ต้องใช้ตัวไหนเลย และมันอ่าน `symoff` และ `stroff` ตัวเดียวกับที่ `otool -l` พิมพ์ออกมา เครื่องมือ `open_binary` ของ rea ตรวจจับ ELF, MZ, PE และ Mach-O แบบ thin หรือ universal จาก magic byte มันยังอ่าน `e_machine` ที่ offset 18 ด้วยตัวเองด้วย นั่นคือ 20 ไบต์แรกของสิ่งที่คุณสร้างในบทนี้ สำหรับไฟล์ที่ไม่มี header คุณให้ `format: raw-binary`, architecture และ entry address Ghidra provider ปฏิเสธ binary แบบ universal และขอ slice ที่ thin แล้ว ผู้อ่านของคุณทำแบบเดียวกันเมื่อเจอ `0xcafebabe`

## สร้างเอง (Build It)

รันตัวอ่านที่ใช้ standard library:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/main.py
npx tsx code/main.ts
```

demo อ่าน `ledger-x86_64-O1.o` และพิมพ์ header, section, symbol, relocation และ file offset map จากนั้นพิมพ์สตริงไบต์ของฟังก์ชันทั้งสี่ อ่าน `ledger-arm64-O1.o` และพิมพ์ตารางเปรียบเทียบ จบด้วย program header ของ `tiny-x86_64` บรรทัดที่คาดไว้:

```text
percent_change: 16 bytes at file offset 0x40: 85 ff 74 09 29 fe 6b c6 64 99 f7 ff c3 31 c0 c3
grade: 46 bytes at file offset 0x50: 48 63 c7 48 69 c0 67 66 66 66 ...
entry 0x4000b0 is file offset 0xb0 through PT_LOAD
```

ส่ง path เพื่ออ่านไฟล์เดียว: `python3 code/main.py code/fixtures/ledger-x86_64-O0.o` ตัวอ่านจะเลือก ELF หรือ Mach-O จากสี่ไบต์แรก

อ่าน `code/main.py` ตามลำดับนี้:

1. `ElfFile._read_header()` ตรวจ magic, class, byte order และขนาด entry แล้วแยก header ออกมา
2. `ElfFile._read_sections()` และ `read_cstring()` อ่านตาราง section header และแปลงชื่อผ่าน `e_shstrndx`
3. `ElfFile._read_symbols()` แยก `st_info` แปลงชื่อผ่าน `sh_link` และทำให้ section index ที่สงวนไว้ยังอ่านได้
4. `ElfFile._read_relocations()` วนทุก section `SHT_RELA` แยก `r_info` และตั้งชื่อชนิดจาก Table 4.9
5. `ElfFile.function_span()` และ `function_bytes()` แปลง symbol ให้เป็นช่วงในไฟล์และไบต์ที่อยู่ในช่วงนั้น
6. `ElfFile.file_offset_map()` เรียงทุกโครงสร้างตาม offset และเติมพื้นที่ที่ไม่ได้ใช้
7. `ElfFile._read_program_headers()` และ `address_to_file_offset()` จัดการ executable
8. `MachOFile` อ่าน header, load command, `LC_SEGMENT_64` พร้อม section ของมัน, `LC_SYMTAB`, `LC_BUILD_VERSION` และ relocation ต่อ section
9. `compare_formats()` ตั้งชื่อแนวคิดเดียวกันในทั้งสองไฟล์ ด้วยค่าที่อ่านจากแต่ละไฟล์

## นำไปใช้ (Use It)

import ตัวอ่านในบทเรียนถัดไปด้วย `from main import ElfFile` หลังจากเพิ่มไดเรกทอรี `code` ของบทนี้เข้าไปใน `sys.path` บทที่ 33 ขอ `function_bytes` และ `relocations_for(".text")` จากมัน บทที่ 35 บันทึกผลลัพธ์ของมันเป็นหลักฐานที่สังเกตได้ บทที่ 36 ขอ relocation offset ที่ต้อง mask ก่อนการเปรียบเทียบไบต์

คอมไพล์ C ของคุณเองให้เป็น object ด้วยคำสั่ง `clang -target x86_64-unknown-linux-gnu -c` เดิม แล้วรันตัวอ่านกับไฟล์นั้น เพิ่มชื่อ relocation ก็ต่อเมื่อ x86-64 psABI Table 4.9 ระบุไว้ เพิ่มชนิด section ก็ต่อเมื่อ gABI หรือ toolchain ที่สร้างไฟล์มีเอกสารไว้ เมื่อตัวอ่านเจอค่าที่ไม่มีชื่อ มันจะพิมพ์ตัวเลขเป็นเลขฐานสิบหกแทนการเดา

## แล็บแบบโต้ตอบ (Interactive Lab)

### Lab A: header ด้วยมือ

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/code
python3 -q
```

รัน:

```python
import struct
from main import ElfFile, FIXTURES
data = (FIXTURES / "ledger-x86_64-O1.o").read_bytes()
data[:4], data[4], data[5]
struct.unpack_from("<HHIQQQIHHHHHH", data, 16)
elf = ElfFile(data)
elf.header.e_shoff, elf.header.e_shnum, elf.sections[elf.header.e_shstrndx].name
```

tuple แสดง `e_type` เท่ากับ 1, `e_machine` เท่ากับ 62 และ `e_shoff` เท่ากับ 1064 ซึ่งคือ `0x428` บรรทัดสุดท้ายแสดงว่า section 1, `.strtab`, เก็บชื่อของ section

### Lab B: ตารางค่าเบื้องหลัง switch

```python
rodata = elf.section_bytes(elf.section(".rodata"))
[int.from_bytes(rodata[i : i + 4], "little") for i in range(0x14, 0x28, 4)]
[int.from_bytes(rodata[i : i + 8], "little") for i in range(0x28, 0x50, 8)]
[r for r in elf.relocations_for(".text") if r.symbol == ".rodata"]
```

ทั้งสองตารางอ่าน `1, 2, 3, 4, 4` ตรวจสอบกับ `ledger.c`: `grade(65)` คำนวณ `65 / 10 - 6 = 0` และอ่าน entry 0 ซึ่งคือ 1 ค่าของ `case 6` `grade(100)` อ่าน entry 4 ซึ่งคือ 4 ค่าที่ `case 10` และ `case 9` ใช้ร่วมกัน

### Lab C: สาม build จาก source เดียว

```python
for level in ("O0", "O1", "O2"):
    obj = ElfFile.from_path(FIXTURES / f"ledger-x86_64-{level}.o")
    print(level, [s.name for s in obj.sections if s.name in (".data", ".rodata")])
    print(level, sorted({r.type_name for r in obj.relocations}))
    print(level, {s.name: s.st_size for s in obj.symbols if s.type == "FUNC"})
```

object -O0 มี section `.data` และ relocation สามชนิด object -O1 และ -O2 ไม่มี `.data` และมีหนึ่งชนิด `total` มี 66 ไบต์ที่ -O0, 31 ที่ -O1 และ 140 ที่ -O2

### Lab D: ฟังก์ชันเดียวกันใน Mach-O

```python
from main import MachOFile
macho = MachOFile.from_path(FIXTURES / "ledger-arm64-O1.o")
[(c.name, c.cmdsize) for c in macho.load_commands]
macho.function_span("_percent_change")
macho.function_bytes("_percent_change")[:4].hex()
```

ช่วงนี้มี 24 ไบต์ที่ file offset 648 สี่ไบต์แรกคือ `a0000034` ซึ่งเป็นรูปแบบ little-endian ของคำสั่ง `0x340000a0` ที่ `llvm-objdump -d` พิมพ์เป็น `cbz w0, 0x14` นั่นคือ guard `before == 0` เป็นการทดสอบแบบเดียวกับที่ build x86-64 เข้ารหัสเป็น `85 ff 74 09`

## แล็บฝึกปฏิบัติ (Practice Lab)

ขยายตัวอ่านให้รองรับโปรแกรมที่ link แล้ว บนเครื่อง Linux x86-64 build `clang -O1 -shared -fPIC code/fixtures/ledger.c -o libledger.so` และ `clang -O1 code/fixtures/ledger.c -o ledger_main` โดยมี `main` ที่คุณเพิ่มเข้าไป จากนั้นรันตัวอ่านกับทั้งสองไฟล์

ข้อกำหนด:

- อ่าน `.dynsym` ด้วย layout `Elf64_Sym` เดิม เพราะ `SHT_DYNSYM` เท่ากับ 11 และ record ไม่เปลี่ยน
- อ่าน `.dynamic` เป็น record `Elf64_Dyn` ของ `d_tag` และ `d_val` และตั้งชื่อ `DT_NEEDED`, `DT_STRTAB`, `DT_SYMTAB`, `DT_RELA` และ `DT_JMPREL` จากหน้า "Dynamic Section" ของ gABI
- แสดงรายการ undefined symbol ด้วย `st_shndx` `SHN_UNDEF` เป็น import และ record `R_X86_64_JUMP_SLOT` ใน `.rela.plt` เป็นจุดเรียกที่เข้าถึงสัญลักษณ์เหล่านั้น
- จับคู่ทุก segment ของ `PT_LOAD` กับ section ที่อยู่ข้างใน โดยใช้กฎของ gABI ที่ว่า segment ของไฟล์ object มี section ตั้งแต่หนึ่งตัวขึ้นไป
- พิสูจน์ด้วย `address_to_file_offset` ว่าไบต์ของทุกฟังก์ชันที่นิยามไว้ใน shared object คือไบต์ที่ `function_bytes` คืนค่ามา
- บันทึกข้อความผลลัพธ์ของ `llvm-objdump -h -t -r -p` และ `llvm-objdump -T` สำหรับทั้งสองไฟล์ลงใน `code/fixtures/` แล้วเปรียบเทียบตัวอ่านกับผลเหล่านั้นในเทสต์

ความสำเร็จคือ import list, segment map และช่วงของทุกฟังก์ชัน ตรงกับผลลัพธ์ของเครื่องมือที่บันทึกไว้ โดยไม่มีการรันเครื่องมือใด ๆ ระหว่างเทสต์

## แล็บที่ให้คะแนน (Graded Lab)

มีห้าคำถามเกี่ยวกับ fixture ของบทนี้ หาคำตอบแต่ละข้อด้วยโค้ดที่คุณสร้างขึ้น แล้วเขียนลงใน `code/lab_answers.json` เขียนตัวเลขเป็นตัวเลข หรือเป็นสตริงเลขฐานสิบหกเช่น `"0x40"` และเขียนลิสต์เป็น JSON list

1. `t1`: e_shoff ของ ledger-x86_64-O1.o เป็นตัวเลข
2. `t2`: st_size ของ percent_change ใน ledger-x86_64-O1.o
3. `t3`: file offset ของ .text ใน ledger-x86_64-O1.o เป็นเลขฐานสิบหก
4. `t4`: ชื่อชนิด relocation ใน ledger-x86_64-O0.o เรียงลำดับแล้ว เป็นลิสต์
5. `t5`: ค่า int ทั้งห้าที่ .rodata+0x14 ใน ledger-x86_64-O1.o เป็นลิสต์

ตรวจคำตอบของคุณ:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/lab.py
npx tsx code/lab.ts
```

ตัวตรวจคำนวณค่าที่คาดหวังแต่ละค่าจาก `code/main.py` บน fixture ที่ commit ไว้ มันพิมพ์ `PASS`, `FAIL` หรือ `TODO` สำหรับแต่ละงาน พร้อมคะแนน และจะ exit 0 ก็ต่อเมื่อผ่านทั้งห้าข้อ `python3 code/lab.py my-answers.json` ตรวจอีกไฟล์หนึ่ง `code/tests/test_lab.py` พิสูจน์ว่าตัวตรวจยอมรับคำตอบที่ถูกและปฏิเสธคำตอบที่ผิด

### ดูการทำงาน

เครื่อง [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler) ทำงานบทนี้เป็นสองสถานีแรก ม้วนฟิล์ม (reel) อ่าน header ของไฟล์ object ที่เก็บ `percent_change` และตู้ (cabinet) เปิด `.text` แล้วอ่าน symbol ปิด Symbols เพื่อดูว่าตารางสัญลักษณ์เก็บข้อเท็จจริงใดไว้บ้าง
## ผลลัพธ์ของบทเรียน (Lesson Artifact)

บทเรียนนี้สร้าง`outputs/skill-program-anatomy-elf-from-scratch.md` ใช้ได้กับ Claude, Cursor, Codex, OpenClaw, Hermes หรือ agent ใดก็ได้ที่อ่าน SKILL.md skill นี้แปลง compiled object หรือ executable ที่คุณสร้างขึ้นให้เป็น layout report report นี้ระบุช่วง file ของทุก structure, symbol และ relocation โดยตรวจสอบกับ output ของเครื่องมือที่บันทึกไว้

## ตรวจสอบผลลัพธ์ (Verify It)

รันเดโมและชุดทดสอบแบบ deterministic:

```bash
cd phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

ชุดทดสอบพิสูจน์ว่า:

- ทุก section index, ชื่อ, ขนาด, address และ kind ตรงกับข้อความ `llvm-objdump -h` ที่บันทึกไว้ สำหรับ x86-64 object สามไฟล์และ executable ขนาดเล็ก
- ทุก symbol value, binding, type, section, size และ name ตรงกับข้อความ `llvm-objdump -t` ที่บันทึกไว้
- ทุก relocation offset, ชื่อ type, symbol และ addend ตรงกับข้อความ `llvm-objdump -r` ที่บันทึกไว้ รวมถึง `R_X86_64_PLT32` และ `R_X86_64_64` ที่ -O0
- program header ทั้งสองของ `tiny-x86_64` ตรงกับข้อความ `llvm-objdump -p` ที่บันทึกไว้ และ object ไม่มี program header
- `percent_change` มีขนาด 16 byte ที่ file offset `0x40` พร้อม byte ที่คาดไว้ และทุกฟังก์ชันอยู่ภายใน `.text`
- file offset map ครอบคลุมทุก byte ของ fixture แต่ละตัวหนึ่งครั้ง โดย alignment gap สามจุดของ object -O1 อยู่ในตำแหน่งที่ถูกต้อง
- entry point ของ `tiny-x86_64` map ไปยัง file offset `0xb0` ถึง `PT_LOAD` และ relocatable object ปฏิเสธการ map address
- Mach-O header, load command ทุกตัว, segment, section ทั้งห้า, `LC_SYMTAB` และ `LC_BUILD_VERSION` ตรงกับข้อความ `--private-headers` ที่บันทึกไว้
- Mach-O symbol และ relocation 15 รายการตรงกับข้อความ `llvm-objdump` ที่บันทึกไว้ และ `_percent_change` มีขนาด 24 byte ที่ offset 648
- magic ผิด, class 32-bit, ไฟล์ big-endian, table ที่ถูกตัดทอน, universal binary และไฟล์ C source ทั้งหมดจะ raise `FormatError`
- `build_tiny_elf.py` สร้าง `tiny-x86_64` ที่ commit ไว้ขึ้นมาใหม่ได้ตรงทุก byte
- figure module `site/figures-re-32.js` มี byte ที่ตรงเป๊ะกับ `ledger-x86_64-O1.o`

## รูปแบบความล้มเหลวในระบบจริง (Production Failure Modes)

| ความล้มเหลว | สิ่งที่การอ่านแบบอ่อนรายงาน | สิ่งที่ผู้อ่านต้องพิสูจน์ |
|---|---|---|
| `st_value` ถูกใช้เป็น file offset | "`percent_change` อยู่ที่ 0" | offset คือ `sh_offset + st_value - sh_addr` ซึ่งในที่นี้คือ `0x40` |
| padding ถูกนับเป็น code | "`grade` มีขนาด 48 byte" | `st_size` มีขนาด 46 byte และ `66 90` ที่ตามมาไม่ได้เป็นของ symbol ใดเลย |
| อ่านชื่อ section จาก table ที่ผิด | ชื่อเพี้ยนหรือเกิด exception | `e_shstrndx` ระบุ table ที่ถูกต้อง ในที่นี้คือ section 1 |
| เชื่อ `sh_size` สำหรับ `SHT_NOBITS` | อ่านเกินจุดสิ้นสุดของไฟล์ | `.bss` ไม่มี byte ในไฟล์ และ map ข้ามไป |
| byte ที่เป็นศูนย์ถูกอ่านเป็น operand | "`lea 0(%rip)`" | record `.rela.text` ที่ `0x36` ระบุ `.rodata+0x10` |
| addend ถูกอ่านเป็น target offset | "table เริ่มที่ `0x10`" | `S + A - P` เมื่อรวมกับจุดสิ้นสุดของ instruction ได้ `0x14` |
| เดิน section บน executable ที่ถูก strip | "ไฟล์นี้ไม่มี code" | `PT_LOAD` map ทุก address ที่ loader ใช้ |
| address ที่ link แล้วถูกมองเป็น runtime address | offset ผิดภายใต้ base แบบสุ่ม | file offset จาก `PT_LOAD` คือพิกัดที่คงที่ |
| ค้นหา section ของ Mach-O ด้วย `sectname` เพียงอย่างเดียว | section ชื่อ `__const` สองอันถูกรวมเป็นอันเดียว | `segname,sectname` คือชื่อ |
| คาดหวังฟิลด์ขนาดใน `nlist_64` | exception หรือ byte ศูนย์ | symbol ถัดไปใน section เดียวกันเป็นจุดสิ้นสุดของฟังก์ชัน |
| อ่าน universal binary เป็น Mach-O ตัวเดียว | "magic `0xcafebabe` ไม่รู้จัก" | ปฏิเสธและขอ thinned slice |
| object arm64 ที่ build ใหม่บน Mac อีกเครื่อง | "fixture เปลี่ยนไป" | `LC_BUILD_VERSION` บันทึก SDK ดังนั้น byte ที่ commit ไว้คือ fixture |

## กฎการใช้งาน (Operational Rule)

อ่าน header ที่คุณเชื่อถือได้ ไล่ตาม offset ที่ header เก็บไว้ และระบุชื่อทุก field ตาม specification ที่กำหนดไว้ เก็บ output ของเครื่องมือที่ใช้เทียบไว้เป็น fixture ที่ commit ไว้ เพื่อให้การเปรียบเทียบทำงานได้โดยไม่ต้องใช้เครื่องมือ เมื่อค่าใดไม่มีชื่อใน specification ให้พิมพ์ตัวเลขนั้นออกมา ตัวอ่านที่คุณตรวจสอบได้ทีละ byte คือตัวที่บทเรียนถัดไปทั้งหมดจะต่อยอดจากมัน

## อ่านเพิ่มเติม (Further Reading)

- หน้า [System V gABI, chapter 4: Object Files](https://www.sco.com/developers/gabi/latest/ch4.intro.html) และ [ELF Header](https://www.sco.com/developers/gabi/latest/ch4.eheader.html), [Sections](https://www.sco.com/developers/gabi/latest/ch4.sheader.html), [Symbol Table](https://www.sco.com/developers/gabi/latest/ch4.symtab.html) และ [Relocation](https://www.sco.com/developers/gabi/latest/ch4.reloc.html)
- [System V gABI, chapter 5: Program Header](https://www.sco.com/developers/gabi/latest/ch5.pheader.html) และ [Dynamic Linking](https://www.sco.com/developers/gabi/latest/ch5.dynamic.html)
- [System V ABI, AMD64 Architecture Processor Supplement](https://gitlab.com/x86-psABIs/x86-64-ABI), ตาราง 4.9 Relocation Types
- [Apple XNU `loader.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/loader.h), [`nlist.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/nlist.h) และ [`reloc.h`](https://github.com/apple-oss-distributions/xnu/blob/main/EXTERNAL_HEADERS/mach-o/reloc.h)
- [17 U.S.C. 1201](https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title17-section1201&num=0&edition=prelim) และ [Directive 2009/24/EC](https://eur-lex.europa.eu/eli/dir/2009/24/oj/eng)
- [Sega v. Accolade, 977 F.2d 1510](https://law.resource.org/pub/us/case/reporter/F2/977/977.F2d.1510.92-15655.html) และ [Sony v. Connectix, 203 F.3d 596](https://law.resource.org/pub/us/case/reporter/F3/203/203.F3d.596.99-15852.html)
- [rea 6.5.0 `docs/binary-diagnostics.md`](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/binary-diagnostics.md) และ [`docs/ghidra-provider.md`](https://github.com/morluto/rea/blob/rea-agents-6.5.0/docs/ghidra-provider.md)
