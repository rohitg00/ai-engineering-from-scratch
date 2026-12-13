# Binary Diffing และ Symbolic Execution: การจับคู่ฟังก์ชันและการแก้หาอินพุต (Binary Diffing and Symbolic Execution: Matching Functions and Solving for Inputs)

> การจับคู่ระหว่างสองฟังก์ชันคือข้อยืนยันที่ถูกสร้างจาก signature หนึ่งตัวพร้อมคุณภาพหนึ่งระดับ ส่วนอินพุตที่แก้ได้คือโมเดลหนึ่งตัวของ path condition หนึ่งเส้น บทเรียนนี้สร้างทั้งสองอย่างและตรวจสอบกับ radiff2, Ghidra, angr และ z3

**Type:** Build
**Languages:** Python, C, x86-64 assembly, Java (one Ghidra script)
**Prerequisites:** Phase 13 · 33 (disassembly and control flow), 34 (lifting to pseudocode), 36 (rebuild and prove equal)
**Time:** ~150 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง function signature ห้าแบบจาก object และ listing ของมัน ได้แก่ exact bytes, bytes ที่ซ่อน relocation field, mnemonic sequence, flow-graph shape และ symbol name
- รัน greedy matcher แบบหลายขั้นตามแนวทางของ BinDiff ซึ่ง signature จะจับคู่ได้ก็ต่อเมื่อมีค่าที่ไม่ซ้ำกันทั้งสองฝั่ง และบันทึกขั้นและคุณภาพเบื้องหลังทุกการจับคู่
- ทำซ้ำกรณีที่ฟังก์ชันสองตัวที่ bytes เหมือนกันทุกประการไม่ผ่าน byte correlator บน loaded image แต่ผ่านหลังการซ่อน โดยใช้การคำนวณ relocation ที่อธิบายสี่ไบต์ที่เปลี่ยนไป
- ทำซ้ำค่าอัตราส่วนความคล้ายของ radiff2 จาก Levenshtein distance และอธิบายว่าทำไมอัตราส่วนหนึ่งจะปรากฏก็ต่อเมื่อการเปรียบเทียบใช้ 82 bytes ที่ radare2 เข้าถึง
- ไล่แจกแจง path ของฟังก์ชันบน IR ขนาดเล็ก ติดเงื่อนไขประจำแต่ละ path และแก้หาอินพุตของแต่ละ leaf ด้วย bounded search
- วัดการระเบิดของจำนวน path บน loop ที่มี bound เป็น symbolic และเปรียบเทียบจำนวน, คลาส และโมเดล กับ angr 10.0.3 และ z3 5.1.0

## ปัญหา (The Problem)

คุณ rebuild `ledger.c` ที่ `-O2` แล้วถามเอเจนต์ว่ามีอะไรเปลี่ยนไปนับตั้งแต่การ build `-O1` หรือไม่ เอเจนต์รัน differ แล้วรายงานว่า `grade` ถูกแก้ไข เพราะ bytes ของมันต่างกันในโปรแกรมที่โหลดแล้วสองตัว จากนั้นมันใช้งบประมาณไปกับการอธิบายการเปลี่ยนแปลงที่ไม่มีอยู่จริง bytes 46 ไบต์ของ `grade` เหมือนกันทุกประการในไฟล์ object ทั้งสอง differ เปรียบเทียบ image หลังจาก relocation และ `.rodata` อยู่ห่างออกไปอีก 0x70 bytes ในโปรแกรม `-O2` ดังนั้น displacement หนึ่งค่าใน `grade` จึงเพิ่มขึ้น 0x70

ในบ่ายวันเดียวกัน คุณถามว่าคะแนนค่าใดที่ทำให้ `grade` คืนค่า 4 เอเจนต์อ่าน pseudocode แล้วตอบว่า "90" ซึ่งเป็นเพียงคำตอบเดียว ฟังก์ชันคืนค่า 4 สำหรับทุกคะแนนตั้งแต่ 90 ถึง 109 และคำถามไม่มีขอบเขตกำกับ คำตอบของเอเจนต์จึงเป็นตัวอย่างหนึ่งตัว ทั้งที่คุณต้องการเซ็ต

ความผิดพลาดทั้งสองมาจากช่องว่างเดียวกัน การจับคู่และอินพุตที่แก้ได้ต่างก็เป็นข้อยืนยันที่มีวิธีการรองรับ บทเรียนนี้สร้างสองวิธีนั้นด้วย Python standard library และรันเครื่องมือระดับ production ควบคู่กันไป เมื่อเครื่องมือกับโค้ดให้ผลตรงกัน คุณจะมีการอนุมานสองทาง เมื่อไม่ตรงกัน คุณจะมี address, byte หรือ bound ให้ตรวจสอบ

```figure
re-44-matches-and-paths
```

## Function Signature คือข้อยืนยันที่มีคุณภาพ (A Function Signature Is a Claim With a Quality)

Flake นิยามการ binary diffing ในปี 2004 ว่าเป็นการสร้าง isomorphism ระหว่างเซ็ตของฟังก์ชันในโปรแกรมที่คล้ายกันสองตัว Dullien และ Rolles ขยายแนวคิดนี้ในปี 2005 ไปสู่ basic block และ instruction หน้า concepts ของ BinDiff อธิบายกลยุทธ์ที่เกิดจากงานนั้น ให้คำนวณ attribute หนึ่งค่าสำหรับทุกฟังก์ชันในทั้งสองฝั่ง ค่าที่ปรากฏเพียงครั้งเดียวในแต่ละฝั่งคือการจับคู่ ค่าที่ปรากฏมากกว่าหนึ่งครั้งคือความกำกวม และจะถูกเจาะลึกด้วย attribute ถัดไปภายใน equivalence class นั้น ค่าที่ไม่มีคู่ฝั่งตรงข้ามจะยังคงไม่ถูกจับคู่ หลังแต่ละรอบ callers และ callees ของการจับคู่ใหม่จะก่อเป็นเซ็ตเล็ก ๆ ที่ attribute ถัดไปมีแนวโน้มจะไม่ซ้ำกัน และกระบวนการจะทำซ้ำด้วย attribute ถัดไป

อัลกอริทึมการจับคู่แต่ละตัวมีคุณภาพกำกับอยู่ หน้านี้ให้คะแนน hash matching ของ bytes ฟังก์ชันดิบและ name hash matching ว่าดีมาก, flow-graph MD index และ prime signature matching (แต่ละ mnemonic คือ prime ขนาดเล็ก และคำนวณผลคูณเหนือฟังก์ชัน) ว่าดี, string reference ว่าปานกลาง และ loop count หรือ address sequence ว่าต่ำ ค่า confidence ของการจับคู่คือค่าเฉลี่ยคุณภาพของอัลกอริทึมที่ให้ผลการจับคู่นั้น ถ่วงน้ำหนักด้วย sigmoid ความคล้ายของฟังก์ชันประมาณ 25% มาจาก flow-graph edge ที่จับคู่ได้, 15% จาก basic block ที่จับคู่ได้, 10% จาก instruction ที่จับคู่ได้ และ 50% จากความต่างของ flow-graph MD index คูณด้วย confidence

บทเรียนนี้เก็บ attribute ห้าตัวจากทั้งหมดและกฎข้อสำคัญข้อเดียว คือไม่ซ้ำกันทั้งสองฝั่งหรือไม่มีการจับคู่ บทเรียนตัด MD index ออก เพราะหน้า concepts ระบุชื่อไว้โดยไม่มีสูตร และใช้ degree sequence แบบธรรมดาแทน ป้ายกำกับคุณภาพยังคงไว้ เพราะการจับคู่จะดีได้เพียงเท่ากับข้อเท็จจริงที่อ่อนที่สุดที่ก่อให้เกิดมัน

## Signature ห้าแบบจาก Function Record หนึ่งรายการ (Five Signatures From One Function Record)

differ อ่านสองอย่างต่อ object ELF ให้ bytes, ขนาดของ symbol และ `.rela.*` records ส่วน listing ของ `llvm-objdump -d` ให้ขอบเขต instruction และ mnemonic และบทเรียนที่ 33 พิสูจน์ว่า decoder ให้ผลเท่ากับ listing นั้นในทุก instruction ของ object เหล่านี้ `function_record()` ตรวจว่า bytes ของทุก instruction ที่ listing ระบุเท่ากับ bytes ของ object ที่ address นั้น และจะ raise error หากไม่เท่ากัน listing ที่ล้าสมัยคือ fixture ที่เปลี่ยนไปแล้ว

ยกตัวอย่าง `grade` ใน `ledger-x86_64-O1.o` symbol ระบุ offset 0x10 และขนาด 46 ดังนั้น record ครอบคลุมตั้งแต่ 0x10 ถึง 0x3e และไม่รวม `nop` ขนาดสองไบต์ที่ใช้จัดแนวให้ฟังก์ชันถัดไป

signature แบบ exact-bytes คือ SHA-256 ของ bytes 46 ไบต์ signature แบบ masked-bytes จะตั้งค่า relocation field ทุกตัวเป็นศูนย์ก่อน ในที่นี้มีหนึ่ง field คือ record `R_X86_64_PC32 .rodata+0x10` ที่ offset 0x36 กว้างสี่ไบต์ เป็น displacement ของ `leaq (%rip), %rcx` ที่ 0x33 ใน object แบบ RELA สี่ไบต์นั้นเป็นศูนย์อยู่แล้ว ดังนั้นสอง signature นี้ให้ผลตรงกันสำหรับทุกฟังก์ชันของทุก object ที่นี่ การซ่อนมีไว้สำหรับหัวข้อถัดไป

signature แบบ mnemonic ทำ hash ลำดับของ mnemonic 14 ตัว:

```text
movslq imulq movq sarq shrq addl addl xorl cmpl ja movl leaq movl retq
```

signature แบบ flow-graph shape มาจาก basic block และ typed edge ของบทเรียนที่ 33 โดยจำกัดเฉพาะ block ที่ entry เข้าถึงได้ `grade` ที่ `-O1` มี block สามตัวและ edge สามเส้น block 0x10 จบด้วย `ja 0x3d` มี taken edge กับ fallthrough edge, block 0x31 fallthrough ไปยัง 0x3d และ 0x3d return degree sequence ระบุ (in, out) ของแต่ละ block เรียงตามลำดับ ดังนั้น signature จึงอ่านได้ว่า `3b 3e [0/2,1/1,2/0]` สำหรับ `grade` ที่ `-O0` record แก้ indirect jump ผ่าน entry ห้าตัวของ `.rela.rodata` ตรงตามที่บทเรียนที่ 33 ทำ ซึ่งได้ block แปดตัว edge สิบเอ็ดเส้น และมี edge ประเภท `table` สี่เส้น

signature แบบชื่อคือชื่อของ symbol เป็นข้อเท็จจริงที่แข็งแกร่งที่สุดเมื่อมีอยู่ และไม่มีอะไรเลยเมื่อ build ถูก strip

มี field เพิ่มอีกหนึ่งที่จะใช้ในกรณี patch ภายหลัง เมื่อฟังก์ชันมี relocation `lea` ที่ชี้เข้า `.rodata`, bounds check และ indexed load `referenced_table()` อ่านตารางในแบบเดียวกับบทเรียนที่ 36 คือ `cmpl $0x4` ที่อยู่ก่อน `ja` ให้ entry ห้าตัว และ load `movl (%rcx,%rax,4), %eax` ให้ขนาดตัวละสี่ไบต์ สำหรับ `grade` ที่ `-O1` ตารางที่ `.rodata+0x14` อ่านได้ `1, 2, 3, 4, 4`

## Greedy Matcher (The Greedy Matcher)

`match_functions()` รันแต่ละขั้นตามลำดับ ในแต่ละขั้นจะจัดกลุ่มฟังก์ชันที่ยังไม่ถูกจับคู่ทั้งสองฝั่งตาม signature ของขั้นนั้น และยอมรับทุกค่าที่มีฟังก์ชันเพียงหนึ่งตัวในแต่ละฝั่ง การจับคู่จะบันทึกขั้น, คุณภาพของขั้นนั้น, signature อื่นทุกตัวที่เห็นตรงกัน และอัตราส่วนความคล้าย

```python
for stage in order:
    for signature, candidates in left_groups.items():
        partners = right_groups.get(signature, [])
        if len(candidates) != 1 or len(partners) != 1:
            continue
        a, b = candidates[0], partners[0]
        agreeing = [s.id for s in STAGES if a.signatures()[s.id] == b.signatures()[s.id]]
        matches.append(Match(a, b, stage, agreeing, radare2_ratio(a.raw, b.raw), data_equal))
```

ลำดับในบทเรียนรันขั้นโครงสร้างสี่ขั้นก่อนและใช้ชื่อเป็นขั้นสุดท้าย เพื่อให้ขั้นโครงสร้างได้รับการทดสอบ และชื่อจะให้คะแนนผลภายหลัง สำหรับ `-O1` เทียบกับ `-O2`:

| ฟังก์ชัน | ขั้น | Signature ที่เห็นตรงกัน | ความคล้าย |
|---|---|---|---|
| `percent_change` | exact bytes | ทั้งห้าตัว | 1.000 |
| `grade` | exact bytes | ทั้งห้าตัว | 1.000 |
| `total` | ชื่อ | เฉพาะชื่อ | 0.171 |
| `grade_label` | exact bytes | ทั้งห้าตัว | 1.000 |

`total` ขยายจาก 31 bytes และ 13 instruction เป็น 140 bytes และ 41 instruction เพราะ clang ทำ vectorise ให้ loop ด้วย SSE2 และคง scalar remainder loop ไว้ shape ของมันเปลี่ยนจาก block ห้าตัวกับ edge ห้าเส้น เป็น block สิบตัวกับ edge สิบสามเส้น ไม่มีโครงสร้างใดเหลืออยู่ มีเพียง symbol เท่านั้นที่เชื่อมสองฟังก์ชันนี้เข้าด้วยกัน

สำหรับ `-O0` เทียบกับ `-O1` ลำดับเดิมให้การจับคู่ที่ผิดหนึ่งครั้ง:

| ฟังก์ชันที่ -O0 | จับคู่กับที่ -O1 | ขั้น | ชื่อตรงกันหรือไม่ |
|---|---|---|---|
| `percent_change` | `grade_label` | flow-graph shape | ไม่ |
| `grade` | `grade` | ชื่อ | ใช่ |
| `total` | `total` | ชื่อ | ใช่ |
| `grade_label` | ไม่ถูกจับคู่ | | |

`percent_change` ที่ `-O0` เป็นรูปข้าวหลามตัดสี่ block: entry ที่แตกกิ่งตาม `before == 0`, สองแขน และ join ที่ return degree sequence ของมันคือ `0/2, 1/1, 1/1, 2/0` `grade_label` ที่ `-O1` มี `grade` ถูก inline และมีข้าวหลามตัดแบบเดียวกันล้อมรอบ bounds check shape นี้ไม่ซ้ำกันทั้งสองฝั่ง และกฎยอมรับมัน ป้ายคุณภาพระดับปานกลางคือคำเตือน และขั้นชื่อซึ่งรันภายหลังขัดแย้งกับผลนี้ การจับคู่ที่ผิดยังกิน `grade_label` ฝั่งขวาไป ทำให้คู่ `percent_change` และ `grade_label` ที่ถูกต้องยังคงไม่ถูกจับคู่

ลำดับของ BinDiff รันการจับคู่ด้วยชื่อเป็นขั้นที่สองเมื่อมีชื่อจริง และ `BINDIFF_ORDER` ในโค้ดก็ทำแบบเดียวกัน ด้วยลำดับนั้น ฟังก์ชัน `-O0` ทั้งสี่ตัวจับคู่กับเวอร์ชัน `-O1` ได้ด้วยชื่อ ซึ่งเป็นผลที่ Ghidra รายงานด้านล่าง บทเรียนเก็บทั้งสองลำดับไว้ในเดโมเพื่อให้ความล้มเหลวมองเห็นได้ flow-graph shape ที่มีสี่ node คือรูปร่างของทุก `if` และ `else` ที่ join ก่อนถึง return
## ไบต์เหมือนกัน แต่ operand ถูกย้ายตำแหน่ง (Identical Bytes, Relocated Operand)

Ghidra ใช้ relocation ตอนที่ import object ดังนั้น byte correlator ของมันจึงเปรียบเทียบ image ที่โหลดแล้ว และบทเรียนที่ 36 จึง mask ฟิลด์ของ relocation ด้วยเหตุผลนี้ `load_image()` ทำซ้ำขั้นตอน import โดยไล่ผ่าน allocated section ตามลำดับใน header จัดแนวของแต่ละ section ให้ตรงกับ `sh_addralign` แล้ววางทุก section เริ่มจาก 0x100000 จากนั้นใช้ record ทุกรายการ: `S + A - P` เขียนเป็นค่า signed 32-bit สำหรับ `R_X86_64_PC32` และ `R_X86_64_PLT32` ส่วน `S + A` เขียนเป็น 64 bits สำหรับ `R_X86_64_64`

Layout ตรงกับ Ghidra 12.1.4 ในทุก section start ของทั้งสองโปรแกรม ซึ่ง test suite ตรวจสอบกับผลลัพธ์ Version Tracking ที่บันทึกไว้:

| Section | โปรแกรม `-O1` | โปรแกรม `-O2` |
|---|---|---|
| `.text` | 0x100000, 159 bytes | 0x100000, 271 bytes |
| `.rodata` | 0x1000a0 | 0x100110 |
| `.rodata.str1.1` | 0x1000f0 | 0x100160 |

`.text` ยาวขึ้น 112 bytes ที่ `-O2` ซึ่งเป็นส่วนที่ `total` โตขึ้น ดังนั้น `.rodata` จึงเริ่มช้าไปอีก 0x70 bytes `grade` อยู่ที่ 0x100010 ในทั้งสองโปรแกรม `leaq` ที่ offset 0x33 มี displacement field ที่ 0x36 และจบที่ 0x3a เมื่อบวก relocation addend 0x10 กับค่า 4 ตามปกติ ก็ได้ตารางอยู่ที่ `.rodata+0x14`

ใน image ของ `-O1`: `0x1000a0 + 0x14 - 0x10003a = 0x7a = 122` ใน image ของ `-O2`: `0x100110 + 0x14 - 0x10003a = 0xea = 234` ไบต์ของฟิลด์คือ `7a 00 00 00` ในภาพหนึ่ง และ `ea 00 00 00` ในอีกภาพหนึ่ง มี 1 ไบต์จาก 46 ไบต์ที่ต่างกัน Levenshtein ratio อยู่ที่ 0.978 และขั้น exact-bytes ไม่ผ่าน ขั้น masked-bytes ตั้งค่าฟิลด์เป็นศูนย์แล้วผ่าน `grade_label` ถูกย้ายไป 0x70 เท่ากับตารางของมัน displacement จึงยังเท่ากัน และมันผ่าน exact bytes ทั้งในสองมุมมอง

Ghidra รายงานการแบ่งผลแบบเดียวกัน ระหว่าง `-O1` กับ `-O2` Exact Function Bytes Match พบ `percent_change` และ `grade_label` Exact Function Instructions Match พบสองตัวนั้นบวกกับ `grade` และ Exact Function Mnemonics Match พบชุดเดียวกันสามตัว instruction correlator mask operand ซึ่งครอบคลุม displacement ส่วน image view ของบทเรียนให้ exact-bytes match เฉพาะสองฟังก์ชันที่ Ghidra's byte correlator พบ และให้ masked-bytes agreement เฉพาะสามฟังก์ชันที่ instruction correlator พบ test suite ยืนยันความเท่ากันทั้งสองชุด

rea 6.5.0 ของ `compare_functions` ทำ line-diff ข้อความจาก provider และบน assembly dimension มันแนบข้อจำกัดว่า "relocation normalization is unavailable" loader และ mask ในบทเรียนนี้ให้ normalization นั้นเอง

## radiff2 วัดอะไร (What radiff2 Measures)

radare2 6.2.4 มาพร้อม `radiff2` เมื่อใช้ `-AC` มันจะวิเคราะห์ไฟล์ทั้งสองและพิมพ์หนึ่งแถวต่อหนึ่งฟังก์ชัน ได้แก่ size และ address ฝั่งซ้าย MATCH หรือ UNMATCH ค่า ratio และ size กับ address ฝั่งขวา ต่อไปนี้คือแถวที่บันทึกไว้สำหรับ object ของเรา:

| คู่ | `percent_change` | `grade` | `total` | `grade_label` |
|---|---|---|---|---|
| `-O0` เทียบกับ `-O1` | UNMATCH 0.130435 | UNMATCH 0.426829 | UNMATCH 0.106061 | UNMATCH 0.269841 |
| `-O1` เทียบกับ `-O2` | MATCH 1.000000 | MATCH 1.000000 | UNMATCH 0.171429 | MATCH 1.000000 |
| `-O1` เทียบกับ `-O1` | MATCH 1.000000 | MATCH 1.000000 | MATCH 1.000000 | MATCH 1.000000 |

ratio ในซอร์สของ radare2 คือ `1 - distance / max(len_a, len_b)` โดย distance คือ Levenshtein distance ระหว่าง function fingerprint สองตัว และ fingerprint คือการต่อ basic block ของฟังก์ชันตามลำดับ address ค่า threshold ของการ match คือ 0.7 `radare2_ratio()` ใน `code/main.py` ใช้สูตรเดียวกันกับ raw function bytes และให้ค่า 0.130435, 0.106061, 0.269841 และ 0.171429 ตรงถึงทศนิยมหกตำแหน่ง

แต่มันไม่ได้ให้ค่า 0.426829 สำหรับ `grade` ที่ `-O0` เมื่อคิดจาก 118 bytes ของฟังก์ชัน ratio อยู่ที่ 0.296610 radare2 พิมพ์ `118` ในคอลัมน์ size fingerprint ของมันสั้นกว่า เพราะไม่มี relocation ที่ถูกนำไปใช้ มันจึงแก้ jump table ไม่ได้ การวิเคราะห์จึงไปถึงแค่ entry block ซึ่งเป็น block ที่จบด้วย `jmpq *%rax` default case และ return รวมได้ 82 bytes ซึ่งเป็น 82 bytes เดียวกับที่ plain recursive descent ของบทเรียนที่ 33 อ้างไว้ Levenshtein distance ระหว่าง 82 bytes นั้นกับ 46 bytes ที่ `-O1` คือ 47 และ `1 - 47/82 = 0.426829` เมื่อใช้ `-e bin.relocs.apply=true` radare2 พบ 118 bytes ครบ และพิมพ์ 0.288136 ซึ่งเท่ากับ ratio ของบทเรียนบน relocated image ที่สี่ displacement bytes ต่างจากฟิลด์ศูนย์ของ object เครื่องมือสองตัวจะเห็นตรงกันก็ต่อเมื่อเปรียบเทียบไบต์เดียวกัน และคอลัมน์ size ไม่ได้บอกว่าไบต์ใดถูกใส่เข้าไป

`-O` จำกัด fingerprint ให้เหลือเฉพาะ opcode bytes และตั้ง operand เป็นศูนย์ ค่า ratio ของ `-O0` เทียบกับ `-O1` เพิ่มขึ้นเป็น 0.239130, 0.512195, 0.303030 และ 0.523810 ส่วน `total` ที่ `-O1` เทียบกับ `-O2` เพิ่มเป็น 0.192857 นอกจากนี้ยังมี distance ระดับทั้งไฟล์: `-s` (Myers) รายงาน similarity 0.956 และ distance 162 ระหว่างสอง object ส่วน `-ss` (Levenshtein) ให้ 0.927 และ 137 ตัวเลขเหล่านี้รวม header, symbol table และ relocation section ด้วย จึงไม่ได้บอกอะไรเกี่ยวกับฟังก์ชันเลย

## Correlator ของ Ghidra Version Tracking (Ghidra Version Tracking Correlators)

เครื่องมือ Version Tracking ของ Ghidra จับคู่โปรแกรมต้นทางกับโปรแกรมปลายทางด้วย correlator กลุ่ม function correlator ได้แก่ Exact Function Bytes Match, Exact Function Instructions Match (operand ถูก mask), Exact Function Mnemonics Match และ Duplicate Function Instructions Match (แบบ 1:N และ N:M) กลุ่ม data correlator ได้แก่ Exact, Duplicate และ Similar Data Match กลุ่ม symbol correlator จับคู่ชื่อแบบตรงทุกตัว แบบซ้ำ หรือแบบคล้ายกัน reference correlator ใช้ match ที่ยอมรับแล้วเพื่อหา match เพิ่ม ฟังก์ชันต้องถูกนิยามในโปรแกรมปลายทาง และความยาวฟังก์ชันขั้นต่ำมีค่าเริ่มต้นที่ 10 bytes Auto Version Tracking รัน Exact Symbol Name, Exact Data, Exact Function Bytes, Exact Function Instructions, Exact Function Mnemonics, Duplicate Function Instructions แล้วตามด้วย reference correlator และสร้าง implied match สำหรับ match ที่ถูกยอมรับ BSim correlator ถูกเพิ่มใน 11.2

บทเรียนนี้เก็บผล correlator แบบ headless `capture_ghidra_vt.sh` import object ทั้งสามเข้าโปรเจกต์ แล้วรัน `ListVersionTrackingMatches.java` ซึ่งเป็นสคริปต์สั้นที่ extend `AbstractGhidraVersionTrackingScript` เปิดโปรแกรมต้นทางและปลายทางด้วย path รัน correlator ที่ไม่ใช่ reference หกตัวตามลำดับของ Auto Version Tracking และพิมพ์หนึ่งบรรทัดต่อ block, ฟังก์ชัน, correlator และ match ทุกตัวเลขในส่วนนี้มาจากไฟล์ข้อความสองไฟล์นั้น

| Correlator | `-O0` ไปยัง `-O1` | `-O1` ไปยัง `-O2` |
|---|---|---|
| Exact Symbol Name Match | 4 ฟังก์ชัน | 4 ฟังก์ชัน, 5 data item (`labels.rel`, `.L.str.1` ถึง `.L.str.4`) |
| Exact Data Match | 0 | 0 |
| Exact Function Bytes Match | 0 | 2 (`percent_change`, `grade_label`) |
| Exact Function Instructions Match | 0 | 3 (เพิ่ม `grade`) |
| Exact Function Mnemonics Match | 0 | 3 |
| Duplicate Function Instructions Match | 0 | 0 |

ทุกฟังก์ชันที่เปลี่ยนระหว่าง `-O0` และ `-O1` จึงมีเพียงชื่อที่ match ซึ่งเป็นผลลัพธ์เดียวกับที่ matcher ของบทเรียนให้ตามลำดับของ BinDiff Match ทุกตัวพิมพ์ similarity 1.000 และ confidence 10.000 หน้าช่วยเหลือระบุว่า exact correlator มี similarity 1.0 และ confidence 1.0 ดังนั้นสเกลของ confidence ที่พิมพ์ออกมาจึงยังไม่แน่ชัด บทเรียนนี้บันทึกประเด็นนี้ไว้และยังไม่แก้ไข

Program Differences ภายใต้เมนู Tools เป็นอีกเรื่องหนึ่ง มันเปรียบเทียบสองโปรแกรมที่มี address space เดียวกัน โดยดูจากไบต์ label code unit reference comment และฟังก์ชันที่อยู่ address เดียวกัน มันเป็น diff ที่จัดแนวตาม address และจะไม่ match อะไรที่ถูกย้ายที่

## Diaphora และ Binary Ninja จากเอกสารของทั้งสองตัว (Diaphora and Binary Ninja, From Their Documentation)

Diaphora เป็น plugin ของ IDA Pro ที่เปิดตัวครั้งแรกในปี 2015 และเป็นเวอร์ชัน 3.4.2 ณ วันที่ 2026-08-18 ตั้งแต่ 2.0 เป็นต้นมาใช้ AGPL-3.0 และต้องใช้ IDAPython จึงรันใน IDA Home หรือ IDA Pro ได้ แต่รันใน IDA Free ไม่ได้ มันส่งออกแต่ละ database เป็น SQLite และรัน heuristic เป็น SQL query แต่ละ heuristic มีชื่อ หมวดหมู่ Best, Partial หรือ Unreliable ชนิดของ ratio และ flag เสริม เช่น SAME_CPU หรือ SLOW ชื่อในซอร์สปัจจุบันอ่านเหมือนขั้นตอนของบทเรียนนี้ แต่มีมากกว่า ได้แก่ Bytes hash, Same address and mnemonics, Same cleaned assembly, Mnemonics small-primes-product, Same nodes, edges, loops and strongly connected components, Topological sort hash และ pseudo-code fuzzy hash ที่ต้องใช้ Hex-Rays decompiler release note ของมันแสดงประวัติการปรับแต่ง: slow heuristic จะรันเฉพาะเมื่อมีฟังก์ชันประมาณ 2,000 ตัวหรือน้อยกว่า และ "Same graph" ถูกย้ายไปหมวด unreliable การย้ายนั้นคือ four-block diamond ของบทเรียนนี้ที่ถูกมองในระดับใหญ่

Binary Ninja 6.0 เปิดตัวเมื่อ 2026-09-03 เพิ่ม Binary Similarity เป็น framework ที่มี provider และ resolver มันมาพร้อม BinDiff เป็น structural provider และ WARP สำหรับ exact function match ที่ยอมรับ relocatable operand คู่มือของมันบอกให้ใช้ WARP เมื่อฟังก์ชันตรงกันยกเว้น relocatable instruction และใช้ BinDiff เมื่อฟังก์ชันยังมีโครงสร้างเกี่ยวข้องกันหลัง recompile ฟีเจอร์นี้มีเฉพาะ edition Ultimate Binary Ninja ไม่มีการติดตั้งผ่าน package manager ที่นี่และไม่ได้รันจริง ย่อหน้านี้จึงมาจากเอกสารของมันเท่านั้น

BinDiff เองเป็น open source ตั้งแต่ 2023-09-25 ภายใต้ Apache-2.0 โดยเวอร์ชันล่าสุดคือ v8 มันต้องใช้ disassembler และ plugin BinExport ซึ่งรองรับ IDA Pro 9.4 ขึ้นไป Binary Ninja และ Ghidra เส้นทางฟรีสำหรับผู้เรียนคือ Ghidra + BinExport + BinDiff command line บทเรียนนี้ไม่ได้รันมันและ Practice Lab ของบทเรียนให้คุณลองทำเอง
## เหมือนโค้ด ต่างค่าคงที่ (Same Code, Different Constant)

บทเรียนที่ 36 เก็บ candidate rebuild ของ `grade` ที่ตารางมี 3 เป็นรายการสุดท้าย ในขณะที่ต้นฉบับมี 4 `grade_case10_wrong.o` มี 46 code bytes เหมือนกับ `grade` ที่ `-O1` ตัว matcher จับคู่กันด้วย bytes ที่ตรงกันทุกตัว และทุก signature ก็ตรงกัน การตรวจสอบ referenced-table อ่าน `1, 2, 3, 4, 4` ผ่าน relocation หนึ่งตัว และอ่าน `1, 2, 3, 4, 3` ผ่านอีกตัว แล้วรายงานว่า `dataEqual: false` ฟังก์ชัน `-O1` อีกสามตัวไม่ถูกจับคู่ทางฝั่งซ้าย เพราะ candidate object มีฟังก์ชันเพียงหนึ่งตัว

นี่คือรูปแบบของ patch analysis function differ ที่หยุดอยู่แค่การเปรียบเทียบ bytes จะบอกว่าไม่มีอะไรเปลี่ยน เหตุผลเดียวกันนี้คือสาเหตุที่ Ghidra มี Exact Data Match และ BinDiff มี string-reference matching เวอร์ชันในบทเรียนนี้เรียบง่าย: สำหรับแต่ละคู่ที่จับได้ ให้เปรียบเทียบ bytes ที่ relocations ของแต่ละฟังก์ชันชี้ไป โดยใช้จำนวนจาก bounds check และความกว้างจาก load

## Symbolic Execution: Paths, Conditions, Solvers

King อธิบาย symbolic execution ไว้ในปี 1976 input กลายเป็น symbol แต่ละ statement อัปเดต symbolic store แต่ละ branch เพิ่ม condition เข้าไปใน path และ solver จะตัดสินว่า path นั้นเป็นไปได้หรือไม่ พร้อมสร้าง concrete input ที่เดินตาม path นั้น ฟังก์ชันที่มี branch จะกลายเป็นต้นไม้ของ path และ leaf คือ return ที่มี condition ติดอยู่

Baldoni, Coppa, D'Elia, Demetrescu และ Finocchi สำรวจสาขานี้ในปี 2018 ส่วนที่ 5 ของงานระบุว่า path explosion คือต้นทุนหลัก executor อาจแตกสาขาที่ทุก branch ทำให้จำนวน state เพิ่มแบบ exponential ตามจำนวน branch และ loop ที่ bound ขึ้นกับ symbolic input จะให้ path ที่ไม่มีที่สิ้นสุด วิธีลดผลกระทบที่พวกเขาแสดงไว้ ได้แก่ การตัด path ที่เป็นไปไม่ได้ด้วยการแก้สมการที่ทุก branch, summaries สำหรับฟังก์ชันและ loop, state merging และ under-approximation Concolic execution รัน โปรแกรมทั้งแบบ concrete และ symbolic พร้อมกัน บันทึก condition ตาม concrete run ปฏิเสธอันหนึ่ง แล้วขอ input ถัดไปจาก solver ระบบที่ถูกอ้างถึงคือ DART (2005), CUTE (2005) และ SAGE (2008)

KLEE (Cadar, Dunbar, Engler, OSDI 2008) เป็น symbolic virtual machine บน LLVM bitcode ดังนั้น input ของมันคือ `clang -emit-llvm` output ไม่ใช่ binary มันมาพร้อม POSIX environment model และ replay library บนโปรแกรม GNU coreutils 89 ตัว มันได้ line coverage 84.5% เทียบกับ 67.7% จากเทสต์ของนักพัฒนา และพบ bug ร้ายแรง 56 รายการ KLEE 3.2 ออกเมื่อ 2025-12-23 ภายใต้ NCSA licence และแนะนำให้ใช้ LLVM 16

angr ทำงานบน binary `angr.Project` มี CLE loader ที่ map object และ apply relocations, lifter ที่แปลง block เป็น VEX IR (`block.vex`) โดยมี pypcode เป็นทางเลือก และมี factory สำหรับสร้าง state `SimState` เก็บ registers, memory และ solver `SimulationManager` ทำงานกับ stashes ของ state ที่ชื่อ `active`, `deadended`, `found`, `avoided` และ `errored` โดย `explore(find=..., avoid=...)` ครอบมันไว้ ในแต่ละ step engine จะทำงานตามลำดับ: failure, syscall, hook, unicorn สำหรับข้อมูล concrete และ VEX เป็น fallback claripy คือ solver front end ที่อยู่บน Z3 และใน angr 10.0 มันเป็น implementation ภาษา Rust ที่ vendored มาให้ และถูก import เป็น `from angr import claripy` angr 10.0.3 อัปโหลดเมื่อ 2026-10-10 ใช้ BSD-2-Clause และต้องใช้ Python 3.12 ขึ้นไป Z3 5.1.0 ออกเมื่อ 2026-08-16 ภายใต้ MIT เป็น solver เบื้องหลัง angr, Triton และ backend ทางเลือกของ KLEE

## Executor ขนาดเล็กบน IR ของบทที่ 34 (A Tiny Executor Over the Lesson 34 IR)

executor ใน `code/main.py` ใช้ IR ขนาดเล็กที่มีรูปแบบ statement ตามบทเรียนที่ 34: `Assign`, `Branch`, `Jump`, `Return` รวมถึง terminator `Switch` ที่ Practice Lab ของบทเรียนที่ 34 ขอให้เพิ่ม Expression มี `Const`, `Var`, `Bin` พร้อมความกว้าง, `Cast`, `Load` จากตาราง concrete ที่มีชื่อ และ `Not` ฟังก์ชัน fixture ทั้งสี่ถูก lift ด้วยมือในระดับที่บทเรียนที่ 34 ไปถึงหลัง simplification ซึ่ง multiply `0x66666667` กลายเป็น `score / 10` และทุก IR block จะระบุ instruction addresses ที่มาของมัน `check_ir_against_listing()` ยืนยันว่า addresses เหล่านั้นครอบคลุม listing ของฟังก์ชันพอดีหนึ่งครั้ง

`grade` ที่ `-O0` ใน IR นั้น:

```text
0x30: local_8 = score; local_10 = score / 10 - 6; if (local_10 >u 4) goto 0x9a else 0x62
0x62: switch local_10 -> 0x91, 0x88, 0x7f, 0x76, 0x76
0x76: local_4 = 4; goto 0xa1        0x7f: local_4 = 3; goto 0xa1
0x88: local_4 = 2; goto 0xa1        0x91: local_4 = 1; goto 0xa1
0x9a: local_4 = 0                    0xa1: return local_4
```

เป้าหมายของ switch มาจาก `jump_table_targets()` ซึ่งใช้การคำนวณ relocation แบบเดียวกับบทเรียนที่ 33 ดังนั้น IR จึงอ่าน fixture ได้ตรงกับของจริง

`execute()` เก็บ worklist ของ path state State ประกอบด้วย block ปัจจุบัน, trace ของ block, condition list และ environment ที่แมปแต่ละตัวแปรไปยัง expression บน inputs `Assign` แทนค่า environment ลงใน source แล้วเก็บผลลัพธ์ `Branch` แทนค่าลงใน condition แล้วขอ solver สองครั้ง ครั้งแรกเพิ่ม condition เข้าไป ครั้งที่สองเพิ่มค่าปฏิเสธของมัน ฝั่งที่ solver พอใจไม่ได้จะถูกตัดทิ้ง ซึ่งคือ eager pruning ที่ survey อธิบายไว้ `Switch` จัดกลุ่ม table entries ตาม target และแตกสาขาหนึ่งครั้งต่อ target ที่แตกต่างกัน โดยใช้ disjunction ของสมการ entry ซึ่งเป็นวิธีที่ angr จัดการกับ symbolic jump target เช่นกัน `Return` แทนค่าลงใน value แล้วปิด leaf Trace ที่ยาวกว่า step limit จะถูกทำเครื่องหมายว่า truncated และหยุด path นั้น

ไล่ path ไปยัง `return 4` ด้วยมือ entry กำหนด `local_10 = score / 10 - 6` Branch condition `local_10 >u 4` เป็นเท็จบน path นี้ ดังนั้น condition list จึงเก็บ `!(score / 10 - 6 >u 4)` switch entries 3 และ 4 ชี้ไปที่ 0x76 ทั้งคู่ ดังนั้นการแตกสาขาไปยัง 0x76 จะเพิ่ม `score / 10 - 6 == 3 || score / 10 - 6 == 4` Block 0x76 กำหนด `local_4 = 4` กระโดดไป 0xa1 และ return แทนค่าได้ `4` Leaf คือคู่ของ condition นั้นกับค่านั้น

solver คือ `BoundedSearch` มี finite domain ของแต่ละ input ไล่ผลคูณของ domain ทั้งหมด และประเมินแต่ละ constraint ด้วยความหมายแบบ C: 32-bit wraparound, การหารแบบตัดทิ้งเศษ, การเปรียบเทียบแบบ signed และ unsigned และ shift แบบ arithmetic หรือ logical การหารด้วยศูนย์หรือ table index ที่อยู่นอกตารางจะทำให้ assignment นั้นไม่ผ่าน constraint สำหรับ `score` ในช่วง -200 ถึง 1200 path ทั้งห้าของ `grade` ใช้ 44,460 ครั้งในการประเมิน และใช้เวลาไม่กี่มิลลิวินาที เมื่อแก้สมการของแต่ละ leaf เพื่อหาเซ็ต input จะได้ผลดังนี้:

| Leaf | Returns | Condition | Scores in the bound |
|---|---|---|---|
| 0x76 | 4 | `!(q >u 4) && (q == 3 \|\| q == 4)` | 90 ถึง 109, 20 inputs |
| 0x7f | 3 | `!(q >u 4) && q == 2` | 80 ถึง 89, 10 inputs |
| 0x88 | 2 | `!(q >u 4) && q == 1` | 70 ถึง 79, 10 inputs |
| 0x91 | 1 | `!(q >u 4) && q == 0` | 60 ถึง 69, 10 inputs |
| 0x9a | 0 | `q >u 4` | 1,351 inputs, ส่วนที่เหลือของ bound |

`q` แทน `score / 10 - 6` คลาสเดียวกันนี้ได้จาก `grade` ที่ `-O1` โดย IR มีสอง path คือ table path ที่ return `lookup_14[q]` และ default path ที่ return 0 และคำถามกลายเป็น constraint บนค่าที่ return เพราะไม่มี case block ให้เข้าถึง ตาราง `lookup_14` ถูกอ่านจาก `.rodata` ของ object ที่ 0x14

bound คือขีดจำกัดของวิธีนี้ การค้นหาแบบมีขอบเขตจะสมบูรณ์ภายใน domain และเงียบเมื่ออยู่นอก domain ในช่วง -200 ถึง 1200 ไม่มีคะแนนใน 60 ถึง 109 ที่ return 0 และไม่มีคะแนน 110 ขึ้นไปที่ return ค่าที่ไม่เป็นศูนย์ z3 พิสูจน์ทั้งสองข้อสำหรับทุกคะแนนใน 2^32 และส่วนถัดไปจะแสดงว่าสองวิธีนี้ให้ witness ต่างกันตรงไหน

## วัด Path Explosion (Path Explosion Measured)

`total` ที่ `-O1` คือ loop จากบทเรียนที่ 33: มีการทดสอบบน `count` มี loop body ที่บวก `values[rdx]` และเพิ่ม `rdx` และมี `jne` กลับไปยัง body ตราบเท่าที่ `rdx != rcx` ใน IR `rcx` คือ `zext64(count)` และ `rdx` เริ่มที่ 0 ทุกรอบที่วนกลับบน back edge จะแตกสาขาตาม `rdx != count` โดยที่ `rdx` เป็นค่าคงที่ ดังนั้น path สำหรับ `count = c` จะรัน body `c` ครั้งแล้วออก เมื่อ `count` ถูกจำกัดไว้ที่ 0 ถึง 2 executor จะพบ 3 path เมื่อจำกัดที่ 0 ถึง 4 จะพบ 5 และเมื่อจำกัดที่ 0 ถึง 8 จะพบ 9 ทุก path return ผลรวมแบบ triangular ของจำนวนรอบของมัน: (0, 0), (1, 1), (2, 3) ไปจนถึง (8, 36) angr รายงาน deadended states 3, 5 และ 9 และคู่ของจำนวนรอบกับผลรวมเก้าคู่เดิมในทั้งสามระดับ optimization รวมถึง `-O2` ซึ่ง vector loop ต้องการจำนวนอย่างน้อย 8 จึงไม่เคยเปลี่ยนจำนวน path ในช่วงนี้

หากไม่มี bound executor จะไม่มีวันเสร็จ เพราะทุกจำนวนรอบคือ path ที่เป็นไปได้หนึ่งเส้นเพิ่มขึ้น เพดาน 24 block ต่อ path ของบทเรียนที่รันด้วย `count` ถึง 64 จะให้ 22 path ตัดทิ้ง 2 และไม่เคยเริ่มอีก 41 path จากทั้งหมด 65 path ที่มีอยู่ รายงานจะแสดงตัวเลขสามค่านี้ ค่าใช้จ่ายในการแก้สมการก็เพิ่มขึ้นด้วย: 33 ครั้งการประเมินที่ bound 2, 115 ที่ 4, 531 ที่ 8 และ 6,900 สำหรับการรันที่มีเพดาน
## angr และ z3 กับคำถามชุดเดียวกัน (angr and z3 on the Same Questions)

`capture_angr.py` รัน angr 10.0.3 กับทั้งสามออบเจกต์ CLE โหลดแต่ละ relocatable object ด้วย ELF backend ที่ 0x400000, ใช้ 13 relocation กับ `-O0` และ 8 กับตัวอื่น, และ resolve สี่ symbol ได้ สำหรับ `grade` ที่มี symbolic argument ขนาด 64 บิตหนึ่งตัว, `run()` จบด้วย 5 deadended state ที่ `-O0` และ 2 ที่ `-O1` และ `-O2` ใช้เวลา 0.475, 0.408 และ 0.318 วินาทีตามลำดับ เมื่อเพิ่ม `eax == v` เข้าไปในแต่ละ deadended state แล้วให้ solver หาค่าต่ำสุดและสูงสุดแบบ signed ได้ 60 ถึง 69, 70 ถึง 79, 80 ถึง 89 และ 90 ถึง 109 สำหรับ `v` ตั้งแต่ 1 ถึง 4 ในทุกระดับ และ -2147483648 ถึง 2147483647 สำหรับ 0 การตรวจสอบข้ามทั้งสองแบบให้ผล unsat

รูปแบบ reach-a-block ใช้ CFGFast กับ `grade` ที่ `-O0` ซึ่งแสดงรายการ 8 บล็อกที่บทเรียนที่ 33 พบ จากนั้นใช้ `explore(find=0x400076)` กับบล็อกที่เก็บค่า 4 พบหนึ่ง state ที่ยังมี 3 constraint ทำงานอยู่ ใช้เวลา 0.47 วินาที มีค่าต่ำสุด 90 และค่าสูงสุด 109 บน argument และตัวอย่าง 91, 93, 94, 97 และ 101

สำหรับ `percent_change` มีสอง deadended state ที่มี constraint `before[31:0] != 0` และ `before[31:0] == 0` เมื่อถาม non-zero state เรื่อง `eax == 50` ได้ `before = 21055744, after = 332315210` ที่ `-O0`, `40566804, 834296877` ที่ `-O1` และ `-24484867, 993934694` ที่ `-O2` การค้นหาแบบมีขอบเขตในช่วง -16 ถึง 16 ตอบ `before = -10, after = -15` z3 เมื่อถามคำถามเดียวกันกับรายการจากบทเรียนที่ 34 ตอบ `before = -25092599, after = 305712160` test suite ประเมินทั้งห้าคู่ด้วย IR evaluator และแต่ละคู่ได้ 50 โมเดลพิสูจน์ได้ว่ามี input อยู่ แต่มันไม่ใช่ตัว input เอง และเครื่องมือที่ถูกต้องสามตัวให้คำตอบที่ต่างกันสามคำตอบ

`capture_z3.py` จำลองรายการ `-O1` ของ `grade` ด้วย bit-vector 32 บิต โดยใช้การคูณ การ shift สองแบบ และตาราง แล้วถามคำถามเพิ่มอีกสี่ข้อ รายการนี้แตกต่างจากซอร์ส `switch` สำหรับ score 32 บิตบางค่า ผลเป็น unsat ใช้เวลา 0.068 วินาที ซึ่งหมายความว่าฟังก์ชันที่คอมไพล์แล้วเท่ากับซอร์สสำหรับ input ทั้ง 2^32 ค่า รายการนี้แตกต่างจากการสร้าง threshold ใหม่ของบทเรียนที่ 36: sat ที่ score 706346536 โดย `score / 10` คือ 70634653 และ switch ตกไปที่ default ขณะที่ threshold คืนค่า 4 ความต่างเดียวกันเมื่อจำกัดช่วงเป็น 0 ถึง 109 ผลเป็น unsat ซึ่งเป็นเหตุผลที่ grid ของบทเรียนที่ 36 มองไม่เห็นมัน สำหรับ `percent_change`, `before == 3` ที่ได้ผลลัพธ์ -133 เป็น sat ที่ `after = 1073741823` ซึ่งเป็น overflow cell ของบทเรียนที่ 36 และการค้นหาแบบมีขอบเขตพบ witness ที่สองภายในโดเมนของมัน คือ `after = -1` ซึ่ง `(-1 - 3) * 100 / 3` truncate เป็น -133 โดยไม่มี overflow เลย

## สร้างเลย (Build It)

รันเดโม:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution
python3 code/main.py
```

output คือ JSON report หนึ่งฉบับ `diffs` เก็บผลการจับคู่ระดับ object file และ loaded image ของ `-O0` เทียบกับ `-O1` และ `-O1` เทียบกับ `-O2` รวมถึงคู่ `-O0` ตามลำดับของ BinDiff `toolComparison` วางขั้นของบทเรียนไว้ข้าง verdict และ ratio ของ radiff2 พร้อม Ghidra correlator สำหรับทุกฟังก์ชัน `patch` คือกรณี `grade_case10_wrong.o` `radare2Ratios` ทำซ้ำตัวเลขของ radiff2 `gradeRelocationCase` แสดง layout และ displacement ทั้งสองค่า `symbolic` เก็บ path, class และจำนวน explosion

อ่าน `code/main.py` ตามลำดับนี้:

1. `ElfObject` อ่าน section, symbol และ `.rela.*` record `parse_listing()` อ่าน text ของ `llvm-objdump`
2. `jump_table_targets()` และ `build_cfg()` ให้ reachable block และ typed edge `FunctionRecord.signatures()` สร้าง signature ทั้งห้า
3. `load_image()` วาง section ที่ถูกจัดสรรแล้วและใช้ `S + A - P` และ `S + A`
4. `match_functions()` คือ staged matcher `levenshtein()` และ `radare2_ratio()` ให้ค่าความคล้าย
5. `parse_radiff2()` และ `parse_ghidra_vt()` อ่าน output ของเครื่องมือที่บันทึกไว้เพื่อใช้เปรียบเทียบ
6. `evaluate()`, `substitute()` และ `BoundedSearch` คือ expression semantics และ solver
7. `execute()` liệt kê path `solve_returns()` ขอชุด input จากแต่ละ leaf
8. `grade_ir_o0()`, `grade_ir_o1()`, `percent_change_ir_o1()` และ `total_ir_o1()` คือ hand lift พร้อม instruction address ของแต่ละตัว

มีคำสั่งเพิ่มอีกสามคำสั่ง `python3 code/main.py diff A.o B.o` diff สองออบเจกต์ที่มี listing วางอยู่ข้างๆ และ `--image` diff loaded image ของทั้งสอง `python3 code/main.py paths grade O0` พิมพ์ path และ class ของฟังก์ชันหนึ่ง `paths total 8` พิมพ์ loop พร้อม bound `python3 code/main.py figure-data` พิมพ์ข้อมูลที่ interactive figure ฝังไว้

## ใช้งาน (Use It)

ใช้ differ และ executor ตามลำดับนี้กับสอง build ของโปรแกรมของคุณเอง

1. บันทึก listing ของแต่ละออบเจกต์และให้ `function_record()` ตรวจสอบกับ byte จริง แก้ listing ให้เรียบร้อยก่อนสิ่งอื่นทั้งหมด
2. diff object file ก่อน อ่านขั้นของทุก match และถือว่าการจับคู่จาก flow-graph shape เป็นเพียงข้อเสนอแนะ จนกว่า signature ที่สองจะเห็นตรงกัน
3. diff loaded image ฟังก์ชันที่เปลี่ยนจาก byte ที่ตรงทุกตัวไปเป็น byte ที่ mask แสดงว่ามันเคลื่อนที่เทียบกับข้อมูลของมัน และการคำนวณ displacement จะบอกชื่อ section ที่ย้ายไป
4. สำหรับทุก match ให้เปรียบเทียบตารางที่ถูกอ้างอิง โค้ดเดียวกันที่มี constant ต่างกันคือฟังก์ชันที่ถูกแก้ไข
5. รันขั้น names แล้วเปรียบเทียบ เมื่อ build มี symbol ให้รัน ลำดับ BinDiff และใช้ผลเชิงโครงสร้างเพื่อให้คะแนนแต่ละขั้นเท่านั้น
6. เมื่อเครื่องมือรายงาน ratio ให้หาก่อนว่า byte ใดถูกนำมาคำนวณ แล้วค่อยเอาไปเทียบกับของคุณเอง
7. สำหรับฟังก์ชันที่คุณต้องการ input ให้เขียน IR โดยหนึ่ง statement มีหนึ่ง address รัน `execute()` พร้อม bound ให้ทุก symbolic loop counter และ solve แต่ละ leaf รายงาน bound ควบคู่กับผลลัพธ์
8. เมื่อมี angr หรือ z3 ให้รัน query เดียวกันผ่านเครื่องมือเหล่านั้นและเปรียบเทียบ class bound ตัวอย่างหนึ่งคือโมเดลเพียงหนึ่งตัว

## Interactive Lab

### Lab A: ห้า signature ด้วยมือ

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution/code
python3 -q
```

รัน:

```python
from main import *
grade = {r.name: r for r in fixture_records("ledger-x86_64-O1.o")}["grade"]
grade.raw.hex(" ")
grade.masked_bytes() == grade.raw
grade.mnemonics
grade.cfg_shape()
grade.signatures()
```

จดสี่ byte ที่ offset 0x26 ของฟังก์ชันไว้ก่อนพิมพ์ `grade.raw` จากนั้นรันบรรทัดเดียวกันกับ `grade` จาก `ledger-x86_64-O0.o` และนับ `table` edge ใน `grade.edges`

### Lab B: ดู relocation ทำลาย byte hash

```python
case = grade_relocation_case()
case["layout"]
case["displacements"], case["rodataShift"]
case["objectBytesEqual"], case["imageBytesEqual"], case["maskedImageBytesEqual"]
```

คำนวณ `0x100110 + 0x14 - 0x10003a` บนกระดาษก่อนอ่าน `displacements` จากนั้นเปลี่ยน base ใน `load_image()` เป็น 0x400000 และยืนยันว่า displacement ไม่เปลี่ยน เพราะทั้งสอง operand เคลื่อนที่ไปพร้อมกัน

### Lab C: false match และลำดับที่หลีกเลี่ยงมันได้

```python
report = diff_fixtures("ledger-x86_64-O1.o", "ledger-x86_64-O2.o")
[(m.left.name, m.right.name, m.stage) for m in report.matches]
report = diff_fixtures("ledger-x86_64-O0.o", "ledger-x86_64-O1.o")
[(m.left.name, m.right.name, m.stage, m.names_agree) for m in report.matches]
report = diff_fixtures("ledger-x86_64-O0.o", "ledger-x86_64-O1.o", stages=BINDIFF_ORDER)
[(m.left.name, m.right.name, m.stage) for m in report.matches]
```

พิมพ์ `records(...)["percent_change"].cfg_shape()` สำหรับ `-O0` และ `grade_label` สำหรับ `-O1` แล้วอ่าน degree sequence ทั้งสองชุด จากนั้นเขียนขั้นที่หกที่ hash mnemonic ที่เรียงลำดับแล้ว เพื่อให้ลำดับไม่มีผลอีกต่อไป และดูว่ามันแยกทั้งสองออกจากกันได้หรือไม่

### Lab D: path และ bound

```python
report = grade_paths("O0")
[(p["trace"], p["condition"], p["returns"]) for p in report["paths"]]
report["returns"]["4"]
total_paths(2), total_paths(4), total_paths(8)
total_paths(64, step_limit=24)["truncated"]
```

เปลี่ยน `SCORE_DOMAIN` เป็น `range(0, 110)` และรัน `grade_paths("O0")` ใหม่ class ของ 0 จะเหลือ 60 input และการตรวจสอบข้ามทั้งสองยังคงเป็นจริง จากนั้นตั้งโดเมนเป็น `range(90, 100)` และอ่านว่า leaf ใดบ้างที่ไม่มีโมเดลเลย

## Practice Lab

รัน BinDiff กับ fixture และเปรียบเทียบกับผลลัพธ์สามชุดที่คุณมีอยู่แล้ว

ข้อกำหนด:

- ติดตั้ง BinExport extension ใน Ghidra 12.1.4 และ export โปรแกรมบัญชีทั้งสามตัว บันทึก release tag ของ BinExport และเวอร์ชันของ Ghidra
- ติดตั้ง BinDiff 8 command line และสร้างผลลัพธ์ `-O0` เทียบกับ `-O1` และ `-O1` เทียบกับ `-O2` ด้วยตัวเลือก similarity-only
- บันทึก similarity และ confidence ของแต่ละฟังก์ชันลงใน `code/fixtures/` ด้วยคำสั่งตรงตามที่ระบุใน `build_fixtures.sh`
- ขยาย `tool_comparison()` ด้วยคอลัมน์ `bindiff` และเพิ่ม test ที่เปรียบเทียบชุด match ของ BinDiff บน `-O1` กับ `-O2` กับชุด masked-bytes ของบทเรียน
- เขียนหนึ่งย่อหน้าที่ระบุ algorithm ที่ BinDiff ใช้สำหรับ `grade` และบอกว่ามันเปรียบเทียบ loaded image หรือไม่

ความสำเร็จคือ เดโมแสดงคอลัมน์เครื่องมือสี่คอลัมน์ต่อฟังก์ชัน และ test ใหม่ระบุความเท่ากันหนึ่งข้อหรือความต่างที่มีคำอธิบายหนึ่งข้อ

## Lesson Artifact

บทเรียนนี้มี `outputs/skill-binary-diffing-and-symbolic-execution.md` ใช้มันเปลี่ยนสอง build และหนึ่งฟังก์ชันให้เป็น staged diff ที่มีคุณภาพที่ระบุไว้ต่อ match มีคำอธิบายของทุกฟังก์ชันที่ไม่ได้จับคู่หรือถูกเปลี่ยนแปลง และมี path report ที่มีชุด input ที่ solve แล้วต่อ leaf พร้อม bound ที่สร้างมันขึ้นมา
## ตรวจสอบผลลัพธ์ (Verify It)

รันเดโมและชุดทดสอบ:

```bash
cd phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

การตรวจสอบต้องพิสูจน์ให้ได้ว่า:

- symbol table ให้ฟังก์ชันสี่ตัวที่มีขนาด 46, 118, 66, 39 ที่ `-O0`, 16, 46, 31, 63 ที่ `-O1` และ 16, 46, 140, 63 ที่ `-O2`
- record ของ `.rela.text` ใน object `-O1` ตรงกับที่ `llvm-objdump -r` แสดงผลออกมา
- ทุก instruction ที่แสดงอยู่ในช่วงของ symbol และ byte ของมันเท่ากับ object และถ้า byte เปลี่ยนไปหนึ่งตัวจะเกิด error
- `total` ที่ `-O1` มีห้า block ห้า edge และหนึ่ง self loop และ shape string ของมันเป็น deterministic
- `grade` ที่ `-O0` กู้ jump-table target ได้ห้าตัวจาก `.rela.rodata` และมีแปด block กับสิบเอ็ด edge
- เมื่อไม่มีตาราง `grade` ที่ `-O0` จะไปถึง 82 byte ในสี่ block
- `percent_change` ที่ `-O0` และ `grade_label` ที่ `-O1` มี shape สี่ block เหมือนกัน
- exact hash และ masked hash ตรงกันในทุกฟังก์ชันของ relocatable object
- `-O1` และ `-O2` ใช้ byte ร่วมกันสามฟังก์ชัน ส่วน `-O0` และ `-O1` ไม่มีฟังก์ชันที่ใช้ร่วมกันเลย
- ตารางที่ถูกอ้างอิงของ `grade` อ่านได้ `1, 2, 3, 4, 4` และของตัวเลือกอ่านได้ `1, 2, 3, 4, 3`
- loader วาง `.text`, `.rodata` และ `.rodata.str1.1` ในตำแหน่งเดียวกับที่ Ghidra วางในทั้งสองโปรแกรม
- `R_X86_64_PC32` ถูกเขียนเป็น `S + A - P` และให้ displacement 122 และ entry `R_X86_64_64` ใน `.data` ได้รับ address ของ string
- `grade` byte ตรงกันใน object แต่ต่างกันใน image ด้วยการเลื่อน 0x70 และ masking ทำให้กลับมาตรงกันอีกครั้ง
- `-O1` เทียบกับ `-O2` จับคู่สามฟังก์ชันด้วย exact byte และจับคู่ `total` ด้วยชื่อ ส่วน image view จับคู่ `grade` ด้วย masked byte โดยมี similarity 1 - 1/46
- ลำดับในบทเรียนทำให้เกิดการจับคู่ flow-graph shape ผิดหนึ่งคู่ที่ `-O0` เทียบกับ `-O1` ส่วนลำดับของ BinDiff จับคู่ทั้งสี่ฟังก์ชันด้วยชื่อ
- patch candidate ตรงกันที่ byte แต่ไม่ตรงที่ข้อมูลที่ถูกอ้างอิง
- Levenshtein ratio ให้ค่า 0.130435, 0.106061, 0.269841, 0.171429, 0.426829 บน 82 byte และให้ relocated-bytes ratio ตรงกับที่ radiff2 แสดงเมื่อใช้ relocation
- MATCH set ของ radiff2 เท่ากับ stage exact-bytes และ byte correlator กับ instruction correlator ของ Ghidra เท่ากับ exact set และ masked set ของ image view
- Ghidra พบเพียงชื่อบน `-O0` เทียบกับ `-O1` โดยทุกการจับคู่มี similarity 1.0 และ confidence 10.0
- IR ที่ lift ด้วยมือครอบคลุมทุก instruction ที่แสดงอย่างละหนึ่งครั้ง และ evaluator ทำตามความหมายของภาษา C
- `grade` มีห้า path ที่ `-O0` พร้อมเงื่อนไขของ switch และสอง path ที่ `-O1` ที่มี class เดียวกัน
- bounded class 60 ถึง 69, 70 ถึง 79, 80 ถึง 89, 90 ถึง 109 เท่ากับของ angr ทั้งสามระดับ และเท่ากับของ z3 โดยมี deadended state 5 และ 2 ตัว และช่วง reach-a-block คือ 90 ถึง 109
- cross check สองรายการไม่มี model ภายใน bound ใน angr หรือใน z3 และ z3 พิสูจน์ได้ว่า listing เท่ากับ switch ในซอร์สโค้ด
- ทุก model ของ `percent_change` จากการค้นหาแบบ bounded, angr และ z3 ประเมินค่าได้เท่ากับค่าที่ร้องขอ
- `total` ให้ 3, 5, 9 path ตามผลรวมแบบสามเหลี่ยม เหมือนกับ angr และ step cap คืนค่า 22 และตัดทิ้ง 2
- ข้อมูลของ figure มีทั้งสอง view ตัวเลข relocation และห้า leaf พร้อม input set ของมัน และ site module ฝังข้อมูลชุดเดียวกัน

## รูปแบบความล้มเหลวใน Production (Production Failure Modes)

| ความล้มเหลว | สิ่งที่เครื่องมืออ่อนรายงาน | สิ่งที่การวิเคราะห์ต้องพิสูจน์ |
|---|---|---|
| Byte hash บน loaded image | "grade modified" ระหว่างสอง build ที่มีโค้ดเหมือนกัน | field offset, displacement สองตัว และการเลื่อนของ section ส่วน masked hash ตรงกัน |
| Masked hash บน relocatable object | "masking ไม่ได้ทำให้ต่างกัน" | field เป็นศูนย์อยู่แล้ว ส่วน relocation record และค่าคงที่ที่ถูกอ้างอิงเป็นตัวบอกการเปลี่ยนแปลง |
| ใช้ flow-graph shape อย่างเดียว | คู่ของฟังก์ชันที่ไม่เกี่ยวกันแต่ดูมั่นใจ | signature ตัวที่สองตรงกัน หรือชื่อขัดแย้งกันและต้องตัดการจับคู่ทิ้ง |
| จับคู่ชื่อก่อนโครงสร้างบน stripped build | ไม่มีอะไรตรงกันเลย | stage เชิงโครงสร้างพร้อม quality ของมัน และรายการที่ไม่ได้จับคู่ |
| เปรียบเทียบ ratio ข้ามเครื่องมือ | "radiff2 บอก 0.43 แต่บทเรียนบอก 0.30" | แต่ละฝั่งทำ fingerprint จาก byte ชุดไหน คือ 82 byte เมื่อไม่มี relocation และ 118 เมื่อมี |
| โค้ดเดียวกัน แต่ค่าคงที่ต่างกัน | "exact match" | ตารางที่อ่านผ่าน relocation และการตรวจสอบ bound |
| รายงาน model เดียวว่าเป็น input | "คะแนนคือ 90" | class 90 ถึง 109 พร้อมจำนวน และ bound ที่ใช้ค้นหา |
| รายงานการค้นหาแบบ bounded ว่าเป็น unsat | "ไม่มี input ใดให้ -133" | unsat เฉพาะภายใน bound เท่านั้น ส่วน z3 พบ 1073741823 นอก bound |
| Symbolic loop ที่ไม่มี bound | timeout | bound หรือ cap, path ที่คืนมา ที่ถูกตัดทิ้ง และที่ไม่เคยเริ่ม |
| อ้างว่ารันเครื่องมือปิดแล้ว ทั้งที่ไม่ได้รัน | ตัวเลขที่ไม่มีหลักฐานการรัน | ไฟล์ capture ที่มีคำสั่งและเวอร์ชัน หรือประโยคที่ระบุว่าอ้างอิงจากเอกสารเท่านั้น |

## กฎการปฏิบัติ (Operational Rule)

จับคู่ด้วย signature ทีละอย่าง ยอมรับเฉพาะค่าที่ไม่ซ้ำกันทั้งสองฝั่ง และเก็บ stage กับ quality ไว้คู่กับการจับคู่ diff ทั้ง object และ loaded image แล้วอธิบายทุกฟังก์ชันที่เปลี่ยน stage ระหว่างสองแบบ ใช้ solver enumerate path ที่ทุก branch กำหนด bound ให้ทุก symbolic loop และรายงาน input set พร้อม bound ของมัน model เดียวที่ไม่มี bound เป็นเพียงตัวอย่างหนึ่งเท่านั้น

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [BinDiff concepts: matching strategy, algorithms, and quality ratings](https://github.com/google/bindiff/blob/main/docs/concepts.md)
- [BinDiff repository and the v8 open-source release](https://github.com/google/bindiff/releases/tag/v8)
- [BinExport README: IDA Pro, Binary Ninja, and Ghidra exporters](https://github.com/google/binexport)
- [Flake, "Structural Comparison of Executable Objects" (DIMVA 2004) and Dullien, Rolles, "Graph-based comparison of Executable Objects" (SSTIC 2005), shipped in the BinDiff repository](https://github.com/google/bindiff/tree/main/docs/papers)
- [Diaphora README and heuristics source](https://github.com/joxeankoret/diaphora)
- [Ghidra Version Tracking correlators help page](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/Features/VersionTracking/src/main/help/help/topics/VersionTrackingPlugin/VT_Correlators.html)
- [Ghidra Auto Version Tracking help page](https://www.ghidradocs.com/11.0_PUBLIC/help/VersionTracking/help/topics/VersionTrackingPlugin/VT_AutoVT.html)
- [Ghidra 12.1.4 release](https://github.com/NationalSecurityAgency/ghidra/releases)
- [Binary Ninja 6.0 "Krypton" release notes](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html) and [Binary Similarity user guide](https://docs.binary.ninja/guide/similarity.html)
- [radare2 book: radiff2](https://book.rada.re/tools/radiff2/intro.html) and [radare2 6.2.4 source](https://github.com/radareorg/radare2/releases/tag/6.2.4)
- [King, "Symbolic execution and program testing" (CACM 1976)](https://dl.acm.org/doi/10.1145/360248.360252)
- [Baldoni et al., "A Survey of Symbolic Execution Techniques" (ACM Computing Surveys 2018)](https://dl.acm.org/doi/10.1145/3182657)
- [Cadar, Sen, "Symbolic execution for software testing: three decades later" (CACM 2013)](https://dl.acm.org/doi/10.1145/2408776.2408795)
- [Cadar, Dunbar, Engler, "KLEE: Unassisted and Automatic Generation of High-Coverage Tests for Complex Systems Programs" (OSDI 2008)](https://www.usenix.org/legacy/events/osdi08/tech/full_papers/cadar/cadar.pdf) and [KLEE 3.2 release](https://github.com/klee/klee/releases/tag/v3.2)
- [Shoshitaishvili et al., "SoK: (State of) The Art of War: Offensive Techniques in Binary Analysis" (IEEE S&P 2016)](https://oaklandsok.github.io/papers/shoshitaishvili2016.pdf)
- [angr documentation: loading, simulation managers, and the simulation pipeline](https://docs.angr.io/en/latest/core-concepts/toplevel.html) and [angr 10.0.3 on PyPI](https://pypi.org/project/angr/)
- [Z3 5.1.0 release](https://github.com/Z3Prover/z3/releases/tag/z3-5.1.0)
- [Triton dynamic binary analysis library](https://github.com/JonathanSalwan/Triton)
- [System V Application Binary Interface, AMD64 Architecture Processor Supplement, Table 4.9: Relocation Types](https://gitlab.com/x86-psABIs/x86-64-ABI)
