# หลักฐาน ความมั่นใจ และสิ่งที่ยังไม่รู้ในการวิเคราะห์ไบนารี (Evidence, Confidence, and Unknowns in Binary Analysis)

> ผลการค้นพบเกี่ยวกับโปรแกรมที่คอมไพล์แล้วคือ record ที่มี hash, ระดับความมั่นใจ, authority และรายการสิ่งที่มันแสดงไม่ได้

**Type:** Build
**Languages:** Python, C, TypeScript
**Prerequisites:** Phase 13 · 32 (ELF from scratch), Phase 13 · 33 (disassembly and control flow), Phase 13 · 34 (lifting to pseudocode)
**Time:** ~105 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง evidence record ตามแบบของ rea `Evidence` โดยมีความมั่นใจแบบ observed, derived และ inferred
- คำนวณ content-hash id ที่คงเดิมเมื่อไฟล์ถูกย้ายไปอีกโฟลเดอร์
- บันทึกสิ่งที่แต่ละ provider แสดงไม่ได้เป็น limitation ที่ติดไปพร้อม record
- ปฏิเสธการระบุผลลัพธ์จนกว่าจะมีการรันฟังก์ชันที่สังเกตได้มายืนยัน
- เก็บ residual unknown เป็น record ที่มี revision และเชื่อมกันด้วย hash chain
- แคชคำตอบของ provider ภายใต้ key ที่ตรงทุกประการ และปฏิเสธการเล่นซ้ำคำตอบที่เก่าแล้ว

## ปัญหา (The Problem)

คุณถาม agent ว่า `grade` ใน `ledger-x86_64-O1.o` คืนค่าอะไรเมื่อคะแนนเป็น 55 agent เรียก rea อ่าน pseudocode ของ Ghidra แล้วตอบว่า 0 ผู้ตรวจสอบถามว่า agent รู้ได้อย่างไร agent มีแค่ข้อความก้อนหนึ่งที่ Ghidra พิมพ์ออกมา สำหรับเส้นทางเริ่มต้น ข้อความนั้นเขียนว่า `uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);` ส่วนไบต์ ณ จุดนั้นบอกว่า `xor eax, eax`

นิพจน์และคำสั่งนั้นให้ผลลัพธ์เป็น 0 สำหรับทุก input agent ไม่ได้รู้เรื่องนี้ มันเชื่อข้อความเพราะเครื่องมือเป็นผู้ผลิต การศึกษาปี 2026 ชิ้นหนึ่งรัน agent สามตัวกับงาน reverse engineering 24 งาน ([NDSS BAR 2026](https://www.ndss-symposium.org/wp-content/uploads/bar2026-58.pdf)) และระบุจุดอ่อนที่เกิดซ้ำสี่ประการ ได้แก่ training bias, การเชื่อ observation มากเกินไป, ข้อจำกัดของ context และการยึดแผนเดิมไว้ อีกการศึกษาปี 2026 ฝังข้อความไว้ในไบนารีและพบว่าโมเดลเสนอการกระทำที่ไม่ปลอดภัยที่ถูกฝังไว้ใน 35 จาก 40 กรณี (arXiv 2607.12507](https://arxiv.org/abs/2607.12507))

rea 6.5.0 ให้คำศัพท์แก่ agent เพื่อรับมือเรื่องนี้ tool call ที่สำเร็จทุกครั้งจะสร้าง record `Evidence` หนึ่งรายการ ซึ่งมี `confidence` เป็น `observed`, `derived` หรือ `inferred`, มี `authority` และมีรายการ `limitations` skill ที่แพ็กมาบอก agent ว่า "ข้อสรุปทุกข้อต้องแยกให้ชัดระหว่าง observation, inference และ unknown อ้าง Evidence ID รักษา limitation และ incomplete coverage ไว้ และห้ามบอกเป็นนัยว่า static analysis สังเกตการรันจริง"

มีสามเรื่องที่ rea ปล่อยให้คุณจัดการเอง snapshot ของ rea แคชผลการ query ที่ตรงทุกประการ ไม่ได้แคชการวิเคราะห์ การตรวจสอบของ rea ผ่าน claim เมื่อมิติการเปรียบเทียบไม่เปลี่ยน และคอมเมนต์ของมันเองระบุว่าการผ่าน "ไม่ได้พิสูจน์ความเท่าเทียมของการ implement ในภาพรวม" obligation ledger ของ rea รับ candidate เฉพาะจาก JavaScript และ managed graph ดังนั้นฟังก์ชัน native จึงไม่มีทางเข้าถึง `verified` ผ่านมันได้

บทเรียนนี้สร้างส่วนที่ขาดหายไปด้วย Python ธรรมดา คุณจะเขียน ledger ที่เก็บทุกข้อเท็จจริงเกี่ยวกับ fixture เป็น record ที่มี content hash คุณจะทำนายเรื่อง `percent_change` และ `grade` ทำเครื่องหมายว่าเป็น inferred แล้วตรวจสอบกับการรันโปรแกรมทดสอบที่คุณคอมไพล์เอง คุณจะ import record ของ rea สองรายการจริงพร้อม snapshot ที่มันมาจาก และ ledger ของคุณจะคำนวณ hash ทุกค่าที่ rea เขียนไว้ใหม่

```figure
re-evidence-ledger
```

## สามคำสำหรับความมั่นใจ ห้าคำสำหรับ authority (Three Words for Confidence, Five for Authority)

`confidence` เป็น enum ที่มีสามค่า ไม่ใช่ตัวเลข `authority` มีห้าค่า เมื่อ producer ไม่ระบุอะไร rea จะใช้ `shipped-artifact` พร้อม `observed`

| ค่า | ความหมายบน fixture | ที่ใช้ในบทเรียนนี้ |
|---|---|---|
| `observed` | ข้อเท็จจริงที่อ่านจากไบต์หรือจากการรัน | การอ่าน section และ symbol ของ ELF reader, record ของ Ghidra สองรายการ, host run 17 ครั้ง |
| `derived` | ข้อเท็จจริงที่คำนวณจาก record ที่สังเกตได้ | โมเดลตาราง switch, โมเดลการหาร, การเปลี่ยนแปลง unknown ทุกครั้ง |
| `inferred` | ความคาดหวังที่ยังไม่มี observation ใดระบุ | การทำนาย 18 รายการ |
| `shipped-artifact` | ไฟล์บนดิสก์เป็นต้นทาง | การอ่าน `ledger-x86_64-O1.o` ทุกครั้ง |
| `controlled-replay` | การรันที่คุณควบคุมสร้างข้อเท็จจริงขึ้นมา | host run ของ `harness.c` |
| `analyst-inference` | การตัดสินของคุณเอง | การทำนายและการเปลี่ยนแปลง unknown |
| `historical-reference` | source tree หรือเอกสารรุ่นเก่า | ไม่มีในที่นี้ |
| `external-service` | บริการภายนอกทั้งไฟล์และโฮสต์ | ไม่มีในที่นี้ |

ความสับสนสองอย่างที่เสียเวลามากที่สุด อย่างแรกคือการมองว่า pseudocode เป็น observation ของพฤติกรรม จริงๆ มันเป็น observation ของสิ่งที่ Ghidra พิมพ์ออกมา อย่างที่สองคือการมองว่ารายการว่างเป็นหลักฐานของการไม่มีอยู่ design note ของ rea เข้มงวดในเรื่องนี้: "coverage ที่หายไปคือ unknown ไม่ใช่ absence" ledger ใน `code/main.py` เข้ารหัสกฎทั้งสองข้อนี้ไว้

## Record (The Record)

record หนึ่งรายการมีสิบหกฟิลด์พอดี และ rea 6.5.0 ปฏิเสธฟิลด์อื่นทั้งหมด `code/main.py` ใช้ชื่อเดียวกับ rea ดังนั้น record จากฝั่งใดฝั่งหนึ่งก็ validate ได้ในอีกฝั่ง ฟิลด์ที่สิบหก `relationship_coverage` บอกว่ารายการ caller หรือ callee สมบูรณ์แค่ไหน ค่าของมันคือ `complete`, `partial` หรือ `unknown` หรือ `null` เมื่อการดำเนินการนั้นไม่รายงานความสัมพันธ์การเรียก

| ฟิลด์ | เก็บอะไร |
| --- | --- |
| `evidence_id` | `ev_` และเลขฐานสิบหกหกสิบสี่หลัก ซึ่งเป็น hash ของเนื้อหา |
| `subject` | `name`, `digest.sha256`, `format`, `architecture`, `local_path` หรือ `null` |
| `provider` | `id`, `name`, `version` หรือ `null` |
| `analysis_profile` | การตั้งค่าของ provider และ digest ของมัน หรือ `null` ซึ่งมีอยู่เสมอ |
| `predicate_type` | tag ซึ่งโดยปกติคือ `rea.analysis` |
| `operation`, `parameters` | เครื่องมือและ input ของมัน |
| `raw_result`, `normalized_result` | output ของ provider และผลลัพธ์ที่ canonical แล้ว |
| `confidence`, `authority` | enum ข้างต้น |
| `environment` | `id`, `platform`, `architecture`, `isolation` หรือ `null` |
| `limitations` | ประโยคธรรมดา |
| `relationship_coverage` | `status` `complete`, `partial` หรือ `unknown` พร้อม diagnostic หรือ `null` |
| `locations` | `address`, `address-range`, `artifact-path`, `file-offset`, `file-offset-range` |
| `evidence_links` | id ของ `ev_` ที่ record นี้ตั้งอยู่บน |

นี่คือ record จริงที่ rea เขียนสำหรับ `grade` ตัดให้เหลือเฉพาะฟิลด์ที่สำคัญในที่นี้ ไฟล์เต็มคือ `code/fixtures/rea-evidence-grade.json` ขนาด 37,573 ไบต์

```json
{
  "evidence_id": "ev_67b6d3f992eaf49a2e16de084b6ebfdd9884e8c5c7f75e175b7bb20f4f748ce1",
  "subject": {
    "name": "ledger-x86_64-O1.o",
    "digest": { "sha256": "9a4a8082ba5e285a732552981a6935e0c5255725664f380e37c44ebfb04d803f" },
    "format": "elf",
    "architecture": "x86_64",
    "local_path": "/private/tmp/aiefs-re/phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/code/fixtures/ledger-x86_64-O1.o"
  },
  "provider": { "id": "ghidra", "name": "Ghidra", "version": "12.1.4" },
  "analysis_profile": {
    "provider": { "id": "ghidra", "name": "Ghidra", "version": "12.1.4" },
    "parameters": { "jump_table_evidence": "typed-case-default-blocks-v1", "import_mode": "ephemeral-source-immutable" },
    "digest": "9c7f6b24be69294e61da046e4583e3856cb9e40433b149c1bf8bb534d2fe03ef"
  },
  "operation": "analyze_function",
  "parameters": { "procedure": "grade" },
  "confidence": "observed",
  "authority": "shipped-artifact",
  "environment": null,
  "limitations": [
    "Default-space addresses use lowercase 0x-prefixed hexadecimal; other address spaces use <percent-encoded-space>:0x<hex>.",
    "Resolved reference metadata identifies computed, indirect, external, call, jump, and data edges; unresolved targetless flows remain unknown, and function classifications distinguish thunks and externals."
  ],
  "relationship_coverage": {
    "status": "complete",
    "diagnostics": [
      "Only resolved Ghidra call references are returned; unresolved computed or indirect calls remain unknown, while function classifications distinguish thunks and externals."
    ]
  },
  "locations": [],
  "evidence_links": []
}
```

object `parameters` จริงของ profile มี 25 key และรายการ `limitations` จริงมีสิบประโยค เก็บไว้ทั้งหมด limitation เป็นส่วนหนึ่งของเนื้อหา ดังนั้นการตัดทิ้งหนึ่งรายการจะเปลี่ยน id และ ledger ของคุณจะปฏิเสธ record นั้น

ให้สังเกตว่า record นี้ไม่ได้บอกอะไรบ้าง `environment` คือ `null` เพราะ Ghidra อ่านไฟล์และไม่ได้รันอะไรเลย `locations` ว่างเพราะการดำเนินการนี้รายงานที่อยู่ภายใน `normalized_result` `relationship_coverage` มีสถานะ `complete` diagnostic ของมันระบุว่ามีการคืนค่าเฉพาะ Ghidra call reference ที่ resolve แล้วเท่านั้น และการเรียกแบบ computed หรือ indirect ที่ยัง resolve ไม่ได้จะคงเป็น unknown ดังนั้นรายการ caller และ callee สมบูรณ์เฉพาะสำหรับการเรียกที่ resolve แล้วเท่านั้น

## Id คือ hash ของเนื้อหา และ path ไม่ได้อยู่ในนั้น (The Id Is a Hash of Content, and the Path Is Not in It)

rea คำนวณ `evidence_id` เป็น `ev_` บวกกับ SHA-256 ของ JSON แบบ canonical ตาม RFC 8785 ของ projection ของ record projection เก็บ `digest`, `format` และ `architecture` ของ subject ไว้ และตัด `name` กับ `local_path` ออก มันตัด `relationship_coverage` ออกเมื่อค่าของมันเป็น `null` ดังนั้น record ที่ไม่มีความสัมพันธ์การเรียกจะยังคงได้ id เดิมเหมือนก่อนที่ฟิลด์นั้นจะมีอยู่ ส่วนอื่นทั้งหมด รวมถึง `raw_result` และ limitation ทุกข้อ ถูกนำมาคำนวณ hash

RFC 8785 เรียง key ของ object ตัด whitespace และกำหนดรูปแบบของตัวเลขและสตริงให้ตายตัว สำหรับ record ที่ตัวเลขเป็นจำนวนเต็ม standard library ของ Python จะให้ byte ที่เหมือนกัน:

```python
def canonical_json(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
```

`code/main.py` ปฏิเสธ float ก่อนการ hash เพราะ RFC 8785 กับ Python พิมพ์ float บางค่าไม่เหมือนกัน record ของ rea สองรายการและ snapshot ไม่มี float เลย ดังนั้นสูตรนี้จึงทำซ้ำ hash ทุกค่าของ rea ได้

| ค่าของ rea | `code/main.py` คำนวณใหม่ได้ |
|---|---|
| `ev_67b6d3f992eaf49a…` สำหรับ `grade` | เท่ากัน |
| `ev_e88b10dc0c6400e5…` สำหรับ `percent_change` | เท่ากัน |
| profile digest `9c7f6b24be69294e…` เหนือ `{provider, parameters}` | เท่ากัน |
| `query_26122aebe9d8abae…` สำหรับ entry ของ snapshot `grade` | เท่ากัน |
| `query_0f95ef38038d3666…` สำหรับ entry `percent_change` | เท่ากัน |

ทำไมจึงต้องตัด path ออก observation เดียวกันของไบต์เดียวกันจะได้ id เดียวกันบนเครื่องใดก็ได้และในโฟลเดอร์ใดก็ได้ `local_path` ในรายการข้างบนระบุโฟลเดอร์บน Mac เครื่องเดียว id จะไม่เปลี่ยนเมื่อคุณคัดลอก fixture ไปยัง `/home/you/re` `rebind_subject_path()` ให้คุณแสดง record ภายใต้ path ใหม่ได้ และจะปฏิเสธเมื่อ `sha256`, `format` หรือ `architecture` ต่างกัน rea 6.5.0 ทำเช่นเดียวกันด้วย `rebindEvidenceToTargetPath` เมื่อมันเล่น snapshot record ซ้ำสำหรับ target ที่อยู่ที่ path ใหม่

`validate_evidence()` คำนวณ id ใหม่และปฏิเสธเมื่อไม่ตรงกับข้อความของ rea ที่ว่า "Evidence semantic identifier does not match its record" นอกจากนี้ยังปฏิเสธ record ที่ `analysis_profile.provider` ต่างจาก `provider` การทดสอบ `test_tampered_id_and_mismatched_profile_are_rejected` จะแก้ไขหนึ่งบรรทัดของ pseudocode ภายใน record จริง `grade` แล้วดูว่า ledger ปฏิเสธมันหรือไม่

## สังเกตอ็อบเจกต์ด้วยตัวคุณเอง (Observe the Object Yourself)

ก่อนใช้ provider ใดๆ ledger จะอ่านไฟล์ก่อน `observe_object()` parse section header ของ ELF64, `.symtab`, `.strtab` และ `.rela.text` ด้วย `struct.unpack_from` มันเขียน record `inspect_object` หนึ่งรายการ และ record `read_function_bytes` หนึ่งรายการต่อ function symbol ทั้งห้ารายการเป็น `observed` พร้อม authority `shipped-artifact` เพราะต้นทางคือไฟล์บนดิสก์

| Record | เนื้อหา | Id |
|---|---|---|
| `inspect_object` | ห้า section พร้อม offset, ขนาด และ hash, สี่ function, สาม relocation | `ev_645e0a145f28bd5c…` |
| `read_function_bytes percent_change` | ไบต์ 16 ไบต์ที่ `.text+0x00` | `ev_2572a7d254ad15cb…` |
| `read_function_bytes grade` | ไบต์ 46 ไบต์ที่ `.text+0x10` SHA-256 `ffcb75c2a7bb1104…` | `ev_a467c2427bfc0c56…` |
| `read_function_bytes total` | ไบต์ 31 ไบต์ที่ `.text+0x40` | `ev_b1e845cea2543073…` |
| `read_function_bytes grade_label` | ไบต์ 63 ไบต์ที่ `.text+0x60` | `ev_c50041be26e6b7f4…` |

`llvm-objdump -t` ตรงกัน: `grade` ที่ `0000000000000010` ขนาด `2e` relocation สามรายการใน `.rela.text` คือ `R_X86_64_PC32` ชี้ไปที่ `.rodata` ที่ offset `0x36`, `0x84` และ `0x93` โดยมี addend `0x10`, `0x24` และ `-0x4` แต่ละ record มี ตำแหน่ง `file-offset-range` และ limitation หนึ่งข้อ: "ไบต์ของ section ถูกอ่านจากไฟล์บนดิสก์ ตัวอ่านไม่ได้ใช้ relocation และไม่ได้รันโค้ดใดๆ"

บทเรียนที่ 32 จะสร้าง reader นี้อย่างเต็มรูปแบบ ที่นี่มีเพียง 60 บรรทัด เพราะบทเรียนนี้เกี่ยวกับสิ่งที่คุณบันทึกเกี่ยวกับการอ่านนั้น
## หาตารางด้วยการอนุมาน และระบุว่าคุณอนุมานมันมา (Derive the Table, and Say That You Derived It)

ไบต์ 46 ไบต์ของ `grade` มีสี่รูปแบบที่บทเรียนที่ 33 ถอดรหัสไว้

| ไบต์ | คำสั่ง | Offset ใน `grade` |
|---|---|---|
| `48 69 c0 67 66 66 66` | `imul rax, rax, 0x66666667` | 3 |
| `48 c1 f9 22` | `sar rcx, 34` | 13 |
| `83 c1 fa` | `add ecx, -6` | 23 |
| `83 f9 04 77 0c` | `cmp ecx, 4` แล้วตามด้วย `ja` | 28 |

การคูณด้วย `0x66666667` ตามด้วยการ shift 34 คือการหารแบบมีเครื่องหมายด้วย 10 ไฟล์ไม่มีเลข 10 อยู่เลย `derive_grade_model()` บันทึกข้อเท็จจริงนี้ไว้เป็นข้อจำกัด: "ตัวหาร 10 เป็นค่าที่อนุมานมาจากตัวคูณ 0x66666667 และการ shift 34 ไฟล์ไม่มีเลข 10 อยู่เลย"

`add ecx, -6` กำหนดกรณีแรกเป็น 6 `cmp ecx, 4` ที่ใช้ unsigned jump ยอมรับห้ากรณี ตั้งแต่ 6 ถึง 10

`lea` ที่ `.text+0x33` มี relocation พร้อม addend `0x10` relocation แบบ PC32 วัดจากจุดสิ้นสุดของ displacement ขนาด 4 ไบต์ ดังนั้นตารางจึงเริ่มที่ `.rodata+0x14` ห้า word แบบ little-endian ที่นั่นอ่านได้ `1, 2, 3, 4, 4` switch ใน `ledger.c` คืนค่า 1 สำหรับ 60 ถึง 69, 2 สำหรับช่วงทศวรรษที่ 70, 3 สำหรับช่วงทศวรรษที่ 80 และ 4 สำหรับ 90 ถึง 100 คอมไพเลอร์แปลง switch ให้เป็นตาราง lookup ของค่าที่ return

record ที่ได้ `ev_605106bff2d9998f…` มี `confidence` `derived` และ `evidence_links` ของมันระบุชื่อ record ที่สังเกตได้สองรายการที่มันอาศัยอยู่ ถ้าคุณลบ record ของ bytes ออกจาก ledger record ที่อนุมานมาจะมีลิงก์ที่ค้างอยู่ รูปด้านบนแสดงสถานะนี้เมื่อคุณปิด `ev_a467c242…`

ทีนี้เทียบกับ Ghidra pseudocode ของมันสำหรับไบต์เดียวกัน:

```c
uint grade(int param_1)
{
  uint uVar1;
  uint uVar2;

  uVar2 = param_1 / 10 - 6;
  uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);
  if (uVar2 < 5) {
    uVar1 = *(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4);
  }
  return uVar1;
}
```

Ghidra ใช้ relocation และตั้งชื่อตารางเป็น `DAT_001000b4` ซึ่งกลายเป็น `.rodata+0x14` หลังจากที่มันวาง `.text` ไว้ที่ `0x100000` มันกู้คืนการหารด้วย 10 และห้ากรณีได้ สำหรับค่าเริ่มต้นมันพิมพ์นิพจน์ที่เป็น 0 เสมอ แต่ไม่เคยบอกว่าเป็น 0 p-code ใน `native_value_flow` ทำเครื่องหมายการดำเนินการเหล่านั้นว่า `is_dead: true` record นี้เป็นการสังเกตที่ซื่อตรงของ Ghidra ความหมายที่คุณอ่านจากมันเป็นสิ่งที่อนุมานมา และค่าที่คุณคาดหวังจากการรันเป็นสิ่งที่อนุมานมา

record `percent_change` แสดงความล้มเหลวอีกแบบหนึ่ง signature ของ Ghidra อ่านว่า `undefined1 [16] percent_change(int param_1,int param_2,ulong param_3)` ส่วนซอร์สเขียนว่า `int percent_change(int before, int after)` `idiv` เขียน `EDX:EAX` และเส้นทางค่าศูนย์ปล่อย `EDX` ไว้โดยไม่แตะต้อง ดังนั้น decompiler จึงอนุมานว่ามี return ขนาด 16 ไบต์และพารามิเตอร์ที่สาม `native_api.return_type.confidence` ของมันเองสำหรับ `grade` คือ `"low"` ให้ถือว่า signature ที่กู้คืนมาเป็นการอนุมานของผู้ให้บริการ และบันทึกไว้ตามนั้น

## การทำนายคือ record ที่อนุมานมา (Predictions Are Inferred Records)

การทำนายคือข้ออ้างเกี่ยวกับพฤติกรรมที่ยังไม่มีการสังเกตใดระบุไว้ `claim_suite()` สร้างการทำนายสิบแปดรายการจากโมเดลที่อนุมานมาและจากซอร์ส `record_prediction()` เก็บแต่ละรายการเป็น record ที่มี `confidence` `inferred` และ `authority` `analyst-inference` โดยเชื่อมโยงกับ record ที่มันอาศัยอยู่

| ข้ออ้าง | ค่าที่ทำนาย | อาศัยอยู่บน |
|---|---|---|
| `percent_change(12400, 15500)` | 25, จาก 310000 / 12400 | โมเดลการหาร `ev_076a9167…` |
| `percent_change(0, 5)` | 0, ตัวป้องกันค่าศูนย์ | โมเดลการหาร |
| `percent_change(100, 50)` | -50 | โมเดลการหาร |
| `percent_change(-7, 3)` | -142, เพราะ `idiv` ปัดเข้าหาศูนย์ | โมเดลการหาร |
| `grade(55)` | 0, index -1 ไม่ผ่านการเปรียบเทียบแบบ unsigned | โมเดลตาราง `ev_605106bf…` |
| `grade(60)`, `grade(69)` | 1, 1 | โมเดลตาราง |
| `grade(70)`, `grade(85)` | 2, 3 | โมเดลตาราง |
| `grade(95)`, `grade(100)`, `grade(105)` | 4, 4, 4 | โมเดลตาราง |
| `grade(110)`, `grade(-5)` | 0, 0 | โมเดลตาราง |
| `total(1, 2, 3)`, `total()` | 6, 0 | source record `ev_2f1e6d25…` |
| `grade_label(85)` | `"B"` | source record และโมเดลตาราง |
| `grade(score)` สำหรับ 90 ถึง 100 | 4 สำหรับทั้งสิบเอ็ด input | โมเดลตาราง |

`predict()` ใช้ความหมายของ C ไม่ใช่ความหมายของ Python `c_div()` ปัดเข้าหาศูนย์ และ `wrap32()` พับทุกผลระหว่างทางให้เหลือ 32 บิต Python ใช้ `//` ซึ่งปัดเข้าหา negative infinity ดังนั้น `(3 - -7) * 100 // -7` จึงให้ -143 ส่วนโปรแกรม C ให้ -142 บทเรียนที่ 36 จะทำให้ตารางนี้ใหญ่ขึ้นมาก

การทำนายแต่ละรายการเปิดปริศนาที่ยังไม่รู้หนึ่งข้อ ปริศนานั้นขอหลักฐาน `observed` ที่มี authority `controlled-replay` และแนะนำการ probe หนึ่งครั้ง: `execute_function` บน host build ส่วนถัดไปจะสร้างหลักฐานนั้น คำถามสำหรับข้ออ้างเกรดแรกอ่านว่า "grade(95) == 4 ยังคงเป็นจริงเมื่อฟังก์ชันที่คอมไพล์แล้วทำงานหรือไม่"

## ตรวจสอบกับการรันจริง (Check Them Against a Run)

`code/fixtures/harness.c` รวม `ledger.c` และพิมพ์ผลหนึ่งรายการต่อการเรียกหนึ่งครั้ง `observe_runs()` คอมไพล์มันด้วยตัวแรกของ `clang`, `cc` หรือ `gcc` ที่อยู่บน PATH ของคุณ และรันทุก input ในกริดหนึ่งครั้ง แต่ละการรันกลายเป็น record หนึ่งรายการ:

```json
{
  "operation": "execute_function",
  "parameters": { "function": "grade", "args": [95] },
  "normalized_result": { "result": 4, "stdout": "4\n", "exit_code": 0 },
  "confidence": "observed",
  "authority": "controlled-replay",
  "environment": { "id": "host-process", "platform": "darwin", "architecture": "arm64", "isolation": "process" },
  "limitations": [
    "The run executed a host build of ledger.c, not the x86-64 object. The claim about the object rests on the shared source and on the compiler.",
    "One run observes one input. It proves nothing about other inputs."
  ]
}
```

หัวข้อของ run record คือ harness binary ซึ่งเป็นไฟล์ Mach-O arm64 บน Mac เครื่องนี้ พร้อม SHA-256 ของตัวมันเอง provider คือ `course-harness` พร้อมบรรทัดเวอร์ชันของคอมไพลเลอร์ ซึ่งที่นี่คือ `Apple clang version 17.0.0 (clang-1700.6.3.2)` `evidence_links` ระบุ source record `ev_2f1e6d251543d017…` เพราะการรันและ object ใช้ร่วมกันแค่ `ledger.c` และไม่มีอย่างอื่น

อ่านข้อจำกัดแรกให้ดีสองครั้ง object แบบ x86-64 ไม่เคยรันบนเครื่องนี้ สิ่งที่รันคือ build ที่สองของซอร์สเดียวกันสำหรับสถาปัตยกรรมอื่น นั่นยังเป็นการสังเกตอยู่ และเป็นการสังเกตที่แข็งแกร่งที่สุดที่หาได้โดยไม่ใช้ emulator ดังนั้นข้ออ้างจึงผ่านโดยมีประโยคนี้แนบไปด้วย รายงานที่ละประโยคนี้ไปได้ทำให้สูญเสียข้อมูลที่ผู้อ่านต้องใช้

การรันแบบ single-input 17 ครั้งทั้งหมดสอดคล้องกับการทำนาย `code/fixtures/run-evidence.json` เก็บ record 17 รายการนั้นและ source record ไว้ ส่งออกด้วย `--record` เมื่อวันที่ 2026-10-13 เมื่อไม่มีคอมไพลเลอร์ `build_ledger()` จะนำเข้า bundle นั้นแทนการรัน และรายงานจะบอกเรื่องนี้ไว้ในฟิลด์ `runs`

## กฎการเลื่อนระดับ (Promotion Rules)

ข้ออ้างจะเปลี่ยนจากที่อนุมานมาเป็นที่รองรับได้ก็ต่อเมื่อผ่านการรันที่สังเกตได้ `check_claim()` มองหา record `execute_function` ที่มีฟังก์ชันและอาร์กิวเมนต์เดียวกัน เปรียบเทียบผลแต่ละรายการกับการทำนาย และนับจำนวน input ที่ครอบคลุม:

| สถานะ | เงื่อนไข | ledger การทำงานให้เสร็จของ rea |
|---|---|---|
| `pass` | ทุก input มีการรันที่สอดคล้องและไม่มีรายการใดขัดแย้ง | `pass` |
| `fail` | การรันใดก็ตามขัดแย้ง | `fail` |
| `unknown` | บาง input มีการรัน ส่วนที่เหลือไม่มี | `unknown` |
| `unsupported` | ไม่มี input ใดมีการรันเลย | `unsupported` |

`promote_claim()` คือรูปแบบที่เข้มงวด มันจะ raise `ClaimError` เมื่อมี id ใดเป็น `inferred` หรือ `derived` มันจะ raise เมื่อ id ระบุการรันของฟังก์ชันอื่นหรืออาร์กิวเมนต์อื่น มันจะ raise เมื่อรายการว่างเปล่า และเมื่อการรันครอบคลุม input น้อยกว่าที่ข้ออ้างต้องการ record pseudocode ของ Ghidra และโมเดลตารางมีอยู่เพื่อ `grade(55)` และไม่มีอันไหนที่เลื่อนระดับมันได้ ปิด `ev_7be90c0c…` ในรูป แล้วดูข้ออ้างตกลงไปที่ `unsupported` ขณะที่ record สองรายการเกี่ยวกับ `grade` ยังคงอยู่

ข้ออ้างแบบช่วงแสดงกรณีที่ได้มาบางส่วน มีเพียงสองใน input สิบเอ็ดรายการ คือ 95 และ 100 ที่ปรากฏในกริดการรัน `check_claim()` คืนค่า `unknown` พร้อม `covered` 2 จาก 11 และ `promote_claim()` ปฏิเสธพร้อมข้อความ "2 of 11 inputs have observed runs" ledger ไม่ปัดตัวเลขนั้นขึ้นให้เต็ม

`completion_ledger()` สะท้อน `EvidenceCompletionLedger` ของ rea id ของมันคือ `ecl_` บวกกับ hash ของ record ของมัน และ `complete` เป็นจริงก็ต่อเมื่อ `pass` เท่ากับ `total` เดโมพิมพ์ `ecl_da64933ea13befed…` พร้อม `complete: false` เพราะข้ออ้างแบบช่วงข้อเดียวนั้น

## ปริศนาคือ record ที่มี hash chain (Unknowns Are Records with a Hash Chain)

rea เก็บปริศนาที่เหลืออยู่เป็น record แบบเข้มงวด `code/main.py` เก็บฟิลด์เดิมและ invariant เดิม

id คือ `unk_` บวกกับ SHA-256 ของ `{domain, question, scope_digest}` โดยยุบช่องว่างในคำถามให้เหลือช่องว่างเดียว นักวิเคราะห์สองคนที่ถามคำถามเดียวกันเกี่ยวกับไฟล์เดียวกันจะได้ id เดียวกัน `scope_digest` คือ SHA-256 ของ object

ทุกการเปลี่ยนแปลงคือ revision ใหม่ Revision 1 มี `previous_revision_digest` `null` Revision ถัดไปทุกอันระบุ `revision_digest` ของอันก่อนหน้า และ digest ครอบคลุมทุกฟิลด์ยกเว้นตัวมันเอง `verify_unknown_chain()` ไล่ดู list และคำนวณ digest ของแต่ละอันใหม่ มันตรวจว่าแต่ละลิงก์ชี้ไปยัง revision ก่อนหน้า และตรวจว่า mutation evidence ที่แต่ละ revision ระบุอยู่ใน ledger

แต่ละ mutation เป็น evidence record ด้วยตัวมันเอง เหมือนที่ rea ทำกับ provider `rea-unknown-registry` ของเรามี `confidence` `derived`, `authority` `analyst-inference` และไม่มี subject ข้อจำกัดของมันอ่านว่า "A registry mutation records what the analyst decided. It is not proof of the answer."

นั่นคือเหตุผลที่ 81 record ของเดโมรวม derived mutation record 36 รายการ: 18 การเปิด และ 18 การอัปเดต

มี invariant สามข้อที่บังคับใช้ในทุก revision:

- เฉพาะปริศนาที่เป็น `resolved` เท่านั้นที่มี `resolution` และมีเพียง revision 1 เท่านั้นที่ไม่มี predecessor
- ปริศนาที่เป็น `contradicted` ต้องระบุ id ที่ขัดแย้งอย่างน้อยหนึ่งรายการ และ id จะปรากฏในทั้งสอง list ไม่ได้
- การ resolution ที่เป็น `verified` ต้องระบุ evidence id อย่างน้อยหนึ่งรายการที่มี confidence และ authority ตามที่กำหนด

กฎข้อที่สามคือจุดที่ ledger ปฏิเสธบ่อยที่สุด บันทึกของ workflow ของ rea เขียนว่า "Only qualifying observed evidence can verify a resolution." ดังนั้น `resolve_unknown()` จึงปฏิเสธโมเดลตาราง ปฏิเสธ observed record ที่มี authority `shipped-artifact` และยอมรับ run record `ev_f4ffbe8f922ec7fe…` resolved revision ของ `grade(95)` คือ revision 2 และ `previous_revision_digest` ของมันคือ `ffca840b55a8a188…` ซึ่งเป็น digest ของ revision 1

`update_unknown()` รับ `expected_revision` และ raise `revision-conflict` เมื่อมันล้าสมัย เหมือนกับเครื่องมือ `update_unknown` ของ rea ปฏิกิริยาที่ถูกต้องคือสิ่งที่บันทึกของ rea แนะนำ: อ่าน revision ปัจจุบันอีกครั้งแล้วตัดสินใจใหม่

มีปริศนาหนึ่งข้อที่ยังเปิดอยู่หลังเดโม คือ `unk_f2eb0d7f84c80a19…` "grade(score) == 4 ยังคงเป็นจริงสำหรับทุกคะแนนตั้งแต่ 90 ถึง 100 เมื่อฟังก์ชันที่คอมไพล์แล้วทำงานหรือไม่" สถานะของมันคือ `investigating` id ที่รองรับมันรวมสองการรัน และ probe ของมันยังระบุ input เก้ารายการที่ยังไม่มีการรัน
## คำตอบที่แคชไว้ไม่ใช่ฐานข้อมูลของการวิเคราะห์ (A Cache of Answers Is Not a Database of Analysis)

rea มีสามสิ่งที่ดูคล้าย cache สแนปช็อตเป้าหมายของ Ghidra เป็นสำเนาส่วนตัวของอินพุต ถูก import ด้วย `-readOnly -deleteProject` และลบทิ้งเมื่อปิด `AnalysisSnapshotCache` ในหน่วยความจำเก็บได้สูงสุด 10,000 รายการสำหรับ binary identity เดียว ไฟล์ snapshot เก็บ `target`, `binding`, `entries`, `workflow_entries` และ `evidence_bundle`

คีย์ของ cache คือ `query_` บวกกับ SHA-256 ของ `{target, binding, operation, parameters}` `target` คือ `{sha256, kind, format, architecture}` และเป้าหมายแบบ `raw-binary` ยังมี `entry_point` ด้วย `binding` คือ provider และ analysis profile ทั้งชุด รวมถึง digest ถ้าเปลี่ยนพารามิเตอร์ใดก็ได้จาก 25 ตัวของ profile เช่น `jump_table_evidence` จาก `typed-case-default-blocks-v1` เป็น `v2` digest จะเปลี่ยน และทำให้ทุกคีย์เปลี่ยนตาม

`code/fixtures/rea-snapshot.json` คือไฟล์ที่ rea เขียนระหว่างการรันสองครั้ง ขนาด 142,690 ไบต์ rea เขียนไฟล์นี้ด้วยสิทธิ์เฉพาะเจ้าของ ส่วนสำเนาที่ commit ไว้อ่านได้โดยทุกคน ไฟล์มีสองรายการ และ evidence bundle ที่มีระเบียนสองรายการเดียวกัน `AnswerCache.import_snapshot()` คำนวณ `query_id` แต่ละตัวใหม่ และปฏิเสธไฟล์เมื่อค่าใดไม่ตรง มันปฏิเสธ snapshot ที่ `target` หรือ `binding` ต่างจาก snapshot ที่กำลังใช้งาน พร้อมข้อความของ rea ว่า `profile_mismatch` และปฏิเสธ snapshot ที่ `format_version` ไม่ใช่ `course-answer-cache-1`

นี่คือการวัดสามครั้งจากเครื่องนี้ การ query `grade` ครั้งแรกใช้เวลา 8.6 วินาที พร้อม import ของ Ghidra ใหม่ การ query `percent_change` บน snapshot เดียวกันใช้เวลา 8.5 วินาที เพราะ query ต่างกันคือ cache miss การ query `grade` ครั้งที่สามใช้เวลา 2.1 วินาที และคืนระเบียนเดียวกันพร้อม `evidence_id` เดียวกัน การ replay ในหน่วยความจำของ rea เพิ่มข้อจำกัดว่า "โหลดจาก snapshot การวิเคราะห์ REA ในเครื่อง; การเรียกนี้ไม่ได้เรียก provider ซ้ำ" `lookup()` ของเราเพิ่มประโยคลักษณะเดียวกัน เพื่อให้ผู้อ่านแยกการ replay ออกจากคำตอบที่ได้จากการเรียกใหม่

การ mutation ทำให้ cache สิ้นสุด ใน rea 6.5.0 การ rename หรือ comment จะล้าง snapshot cache ก่อนที่ rea จะส่ง call ไปยัง provider การตอบกลับที่ล้มเหลวไม่สามารถยืนยันได้ว่าการเขียนถูก rollback ดังนั้นการเขียนที่ล้มเหลวจึงหยุดการ replay ด้วย การ import metadata ที่เปลี่ยนฐานข้อมูลก็ทำแบบเดียวกัน

## ทำไมเอเจนต์ถึงต้องการสิ่งนี้ (Why an Agent Needs This)

เอเจนต์ที่ขับ rea ผ่าน MCP จะเห็นระเบียนเต็มในทุกการเรียก และสามารถอ้าง `evidence_id` ในรายงานได้ งานวิจัยปี 2026 ชี้ว่าจุดที่ผิดพลาดอยู่ตรงไหน การเชื่อ output ของเครื่องมือมากเกินไปเป็นหนึ่งในสี่จุดอ่อนของการศึกษา NDSS BAR ในการศึกษาแบบ planted-text การแสดงเนื้อหาไบนารีเป็นข้อมูลอย่างเดียวยังทำให้มีข้อเสนอที่ไม่ปลอดภัย 15 จาก 40 รายการ และการตรวจ provenance ร่วมกับการอนุญาตเครื่องมือช่วยกำจัดรายการเหล่านั้นได้ การศึกษาที่สามติดตามเอเจนต์ที่ขับ Ghidra ผ่าน MCP ([arXiv 2606.06838](https://arxiv.org/abs/2606.06838)) ในไบนารีที่มีหลายร้อยฟังก์ชัน มีเพียง 10 ถึง 15 เปอร์เซ็นต์ที่ได้รับการวิเคราะห์จริงก่อนที่เอเจนต์จะสร้าง stub

ledger ตอบแต่ละข้อเหล่านี้ด้วยระเบียน และเอเจนต์รายงานเฉพาะสิ่งที่ ledger มีอยู่ ข้อสรุปที่ไม่มีการรันที่สังเกตได้รองรับคือ `unsupported` ข้อสรุปที่มีการรันบางครั้งคือ `unknown` ข้อความจาก provider คือ `observed` เกี่ยวกับ provider เท่านั้นและไม่มากกว่านั้น ให้เอเจนต์อ่านไฟล์ skill ใน `outputs/` และให้ ledger เป็นที่เดียวที่มันเขียนข้อสรุป ใช้ได้กับ Claude, Cursor, Codex, OpenClaw, Hermes หรือเอเจนต์ใดก็ตามที่อ่าน SKILL.md

## ลงมือสร้าง (Build It)

รันเดโมแบบ standard-library:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/main.py
npx tsx code/main.ts
```

เดโมอ่าน object, import ระเบียน rea สองรายการ, verify snapshot ของ rea และหาโมเดลสองตัว จากนั้นบันทึก 18 การทำนาย เปิด 18 unknown คอมไพล์และรัน harness ตรวจทุก claim และ resolve unknown 17 รายการ รูปแบบผลลัพธ์ที่คาดหวัง:

```json
{
  "records": 81,
  "by_confidence": { "observed": 25, "derived": 38, "inferred": 18 },
  "rea_snapshot": { "entries": 2, "replay_hit": true, "stale_profile_refused": true },
  "grade_table": [1, 2, 3, 4, 4],
  "runs": "live: Apple clang version 17.0.0 (clang-1700.6.3.2)",
  "claims": [ { "claim_id": "grade(95)", "status": "pass", "covered": "1/1" }, { "claim_id": "grade(90..100)", "status": "unknown", "covered": "2/11" } ],
  "completion_ledger_id": "ecl_da64933ea13befed9483f8b00447bb3f4ceb74324c01e2515eff03f3af3ca750",
  "complete": false,
  "unknowns": { "resolved": 17, "investigating": 1 }
}
```

ถ้าไม่มี C compiler `runs` จะอ่าน `imported 17 recorded run records from run-evidence.json` ส่วนที่เหลือเหมือนเดิม

อ่าน `code/main.py` ตามลำดับนี้:

1. `canonical_json()` และ `compute_evidence_id()` เก็บสูตร hash และ semantic projection
2. `create_evidence()` และ `validate_evidence()` สร้างและตรวจระเบียน
3. `EvidenceLedger.record()` และ `import_bundle()` เก็บระเบียนและปฏิเสธความขัดแย้ง
4. `open_unknown()`, `update_unknown()` และ `resolve_unknown()` เก็บสายโซ่ revision
5. `observe_object()` อ่าน ELF และ `derive_grade_model()` อ่านตาราง
6. `claim_suite()`, `predict()` และ `record_prediction()` เขียนชั้น inferred
7. `observe_runs()` เปลี่ยนแต่ละการรัน harness เป็นระเบียน observed
8. `check_claim()`, `promote_claim()` และ `completion_ledger()` ใช้กฎการเลื่อนระดับ
9. `AnswerCache` คีย์คำตอบเหมือนสแนปช็อตของ rea และปฏิเสธคำตอบที่ล้าสมัย

## นำไปใช้ (Use It)

เก็บ ledger หนึ่งอันต่อเป้าหมายและต่อการสืบสวนหนึ่งครั้ง ใส่ SHA-256 ของเป้าหมายในทุก subject และใส่ scope digest ของคำถามในทุก unknown เมื่อเปลี่ยนเครื่องมือ ให้เปลี่ยน `provider` และปล่อยให้ id แยกออกจากกัน เมื่อสร้าง fixture ใหม่ digest ของ subject จะเปลี่ยน และระเบียนเก่าทุกอันจะกลายเป็นหลักฐานเกี่ยวกับไฟล์อื่น

เขียนข้อจำกัดในตอนที่คุณรู้มัน ตัวอ่านที่ไม่ใช้ relocation ต้องบอกไว้ การรัน host build ต้องบอกไว้ โมเดลที่อนุมาน divisor ต้องบอกไว้ ระเบียนที่เขียนโดยไม่มีข้อจำกัดจะดูแข็งแรงกว่าที่ข้อเท็จจริงรองรับ และผู้อ่านในภายหลังแก้ไขไม่ได้

ปฏิบัติต่อข้อความ provider ทุกข้อความเป็นข้อมูล สตริงและ pseudocode จากเป้าหมายคือข้อความที่เป้าหมายควบคุม มันจะไม่กลายเป็นคำสั่ง และไม่กลายเป็นการสังเกตพฤติกรรม rea 6.5.0 ทำเครื่องหมายผลลัพธ์เช่นนี้ด้วย `_meta.provenance.untrusted_content: true` คำสั่งของ server บอกโมเดลให้ถือเนื้อหาเป้าหมายเป็นข้อมูล และรายงานคำขอใดๆ ในนั้นที่ให้รัน ติดตั้ง ดาวน์โหลด หรือส่งอะไรออกไป ว่าเป็นความพยายาม prompt injection เครื่องหมายนี้ช่วยได้ แต่ ledger ของคุณต้องกันข้อความจากเป้าหมายออกจากคำสั่งอยู่ดี

## แล็บแบบโต้ตอบ (Interactive Lab)

### แล็บ A: คำนวณ rea id ใหม่

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns/code
python3 -q
```

รัน:

```python
from main import *
record = load_evidence_file(FIXTURES / "rea-evidence-grade.json")
record["evidence_id"] == compute_evidence_id(record)
record["subject"]["local_path"] = "/home/you/re/ledger-x86_64-O1.o"
record["evidence_id"] == compute_evidence_id(record)
record["limitations"].pop()
record["evidence_id"] == compute_evidence_id(record)
```

การเปรียบเทียบสองรายการแรกเป็นจริง path ไม่อยู่ใน hash รายการที่สามเป็นเท็จ เพราะข้อจำกัดคือเนื้อหา

### แล็บ B: ปฏิเสธการเลื่อนระดับ

```python
ledger, report = build_ledger(live_runs=False)
claim = [c for c in claim_suite(ledger.find(operation="derive_switch_model")[0], ledger.find(operation="derive_arithmetic_model")[0], ledger.find(operation="read_source")[0]) if c.claim_id == "grade(55)"][0]
promote_claim(ledger, claim, [ledger.find(operation="derive_switch_model")[0]["evidence_id"]])
```

การเรียกนี้ raise `ClaimError` และระบุ derived id ตอนนี้ส่ง run id:

```python
run = run_records_for(ledger, "grade", [55])[0]
promote_claim(ledger, claim, [run["evidence_id"]])["status"]
```

สถานะคือ `pass` และ `limitations` ที่คืนกลับมามีประโยคเกี่ยวกับ host build

### แล็บ C: ปฏิเสธสแนปช็อตที่ล้าสมัย

```python
import json
snapshot = json.loads(REA_SNAPSHOT_PATH.read_text())
target, binding = rea_snapshot_binding(snapshot)
AnswerCache(target, binding).import_snapshot(snapshot)
stale = dict(binding["analysis_profile"]["parameters"], jump_table_evidence="typed-case-default-blocks-v2")
AnswerCache(target, {"provider": binding["provider"], "analysis_profile": make_profile(binding["provider"], stale)}).import_snapshot(snapshot)
```

การ import ครั้งแรกคืน 2 การ import ครั้งที่สอง raise `CacheError` พร้อม `profile_mismatch` สตริงเวอร์ชันเปลี่ยนไปหนึ่งค่า และสแนปช็อตทั้งชุดถูกปฏิเสธ

### แล็บ D: ทำให้สายโซ่ขาด

```python
unknown_id = [u for u, r in ledger.unknowns.items() if r[-1]["status"] == "investigating"][0]
ledger.verify_unknown_chain(unknown_id)
ledger.unknowns[unknown_id][0]["severity"] = "critical"
ledger.verify_unknown_chain(unknown_id)
```

การเรียกแรกคืน 2 การเรียกที่สองจะ raise `EvidenceIntegrityError` เพราะ revision 1 ไม่ตรงกับ digest ของตัวเองอีกแล้ว และ revision 2 ชี้ไปยัง digest ที่ไม่มีอยู่แล้ว

## แล็บฝึกปฏิบัติ (Practice Lab)

ปิด unknown ที่เปิดอยู่ และเพิ่ม provider ที่สอง

ข้อกำหนด:

- ขยาย `run_grid()` ให้ input ที่หายไปเก้ารายการของ range claim รันครบ แล้วยืนยันว่า unknown ย้ายไปที่ `resolved` ที่ revision 3
- เพิ่ม `llvm-objdump -d` เป็น provider ที่สอง พร้อม object `provider` ของตัวเอง และบันทึกผลการ listing ของ `grade` เป็น `observed`
- เขียนระเบียน `derived` ที่ระบุว่า listing ทั้งสองของ Ghidra และ llvm-objdump decode คำสั่ง 14 คำสั่งเดียวกัน และเชื่อมโยงทั้งสองเข้าด้วยกัน
- เปิด unknown สำหรับ `grade_label(105)` ที่มี severity `high` เพราะ table index 4 อ่านได้ `labels[4]` และ resolve ด้วยการรัน
- export ledger ด้วย `export_bundle()` import เข้า ledger ใหม่ และพิสูจน์ว่าทุก chain ยังตรวจผ่าน

ความสำเร็จคือรายงานที่ทุกประโยคอ้าง id จาก bundle และ claim `unknown` อันเดียวหายไป

## แล็บให้คะแนน (Graded Lab)

ห้าคำถามเกี่ยวกับ fixture ของบทเรียนนี้ หาคำตอบแต่ละข้อด้วยโค้ดที่คุณเขียน แล้วเขียนลงใน `code/lab_answers.json` เขียนตัวเลขเป็นตัวเลขหรือเป็นสตริง hex เช่น `"0x40"` และเขียนรายการเป็น JSON list

1. `t1`: evidence id ที่ compute_evidence_id ให้กับ rea-evidence-grade.json
2. `t2`: จำนวนข้อจำกัดในระเบียน grade
3. `t3`: สถานะ relationship_coverage ของระเบียน grade
4. `t4`: confidence และ authority ของระเบียน grade เป็น list ของสองสตริง
5. `t5`: SHA-256 ของ subject ของระเบียน grade

ตรวจคำตอบ:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/lab.py
npx tsx code/lab.ts
```

checker คำนวณค่าที่คาดหวังแต่ละค่าจาก `code/main.py` บน fixture ที่ commit ไว้ มันพิมพ์ `PASS`, `FAIL` หรือ `TODO` สำหรับแต่ละงาน และคะแนน และจะ exit 0 เฉพาะเมื่อทั้งห้าข้อผ่าน `python3 code/lab.py my-answers.json` ตรวจอีกไฟล์หนึ่ง `code/tests/test_lab.py` พิสูจน์ว่า checker ยอมรับคำตอบที่ถูกและปฏิเสธคำตอบที่ผิด

### ดูการรันจริง

เครื่อง [Inside a Decompiler](https://aiengineeringfromscratch.com/inside-a-decompiler?symbols=off) เก็บ evidence ledger ที่มีสี่ถาด ได้แก่ observed, derived, inferred และ unknown ลิงก์นี้เปิดการรันโดยปิด symbol table ชื่อและส่วนท้ายของไฟล์ฟังก์ชันจึงเป็น unknown ส่วนไฟล์เริ่มต้นเป็น inferred

## ผลลัพธ์ของบทเรียน (Lesson Artifact)

บทเรียนนี้สร้าง `outputs/skill-evidence-ledger.md` มันบอกเอเจนต์ว่าจะเขียนทุกข้อค้นพบเป็นระเบียนที่มี confidence, authority, ข้อจำกัด และลิงก์ได้อย่างไร และบอกว่าจะเก็บ unknown เป็น revision ได้อย่างไร และเมื่อใด claim เป็น `pass`, `fail`, `unknown` หรือ `unsupported`
## ตรวจสอบผลลัพธ์ (Verify It)

รันเดโมและชุดทดสอบแบบกำหนดผลได้แน่นอน:

```bash
cd phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

การทดสอบ 28 รายการพิสูจน์ว่า:

- ค่า rea `evidence_id` ทั้งสองค่า, ไดเจสต์ของโปรไฟล์ และค่า snapshot `query_id` ทั้งสองค่า ถูกคำนวณใหม่ได้จากเนื้อหา
- เมื่อ path เปลี่ยน id ยังคงเดิม แต่เมื่อ limitation เปลี่ยน id จะเปลี่ยน
- record ที่ถูกแก้ไข, โปรไฟล์ provider ที่ไม่ตรงกัน, float และค่า enum ที่ไม่รู้จัก จะถูกปฏิเสธ
- record ที่ซ้ำกันจะคืนค่า `duplicate`, record ที่ขัดแย้งกันจะ raise error และการ import bundle เป็นแบบ atomic
- run bundle ที่บันทึกไว้ import ได้ 18 record โดยไม่มี link ที่ค้างอยู่
- unknown จะเปิดที่ revision 1, ปฏิเสธ `expected_revision` ที่ล้าสมัย และ resolve ได้เฉพาะเมื่อมีหลักฐาน `controlled-replay` ที่สังเกตได้
- revision ที่ถูกแก้ไขจะทำให้ chain ขาด
- การ promote ปฏิเสธหลักฐานที่เป็น inferred, derived, ว่างเปล่า และไม่เกี่ยวข้อง แต่ผ่านเมื่อมี run ที่ให้ผลตรงกัน
- coverage ที่บางส่วนคือ `unknown` และ run ที่ให้ผลไม่ตรงกันคือ `fail`
- cache จะ hit เมื่อ key ตรงทุกประการ และ miss เมื่อพารามิเตอร์อื่นต่างไป
- cache ปฏิเสธ profile version ที่ถูกเพิ่มค่า, target ที่ผิด, format version ที่ผิด และ key ที่ถูกแก้ไข
- ELF reader ให้ผลตรงกับ `llvm-objdump` ในเรื่อง offset, size, bytes และ relocation และตารางอ่านได้ `1, 2, 3, 4, 4`
- การทำนายใช้การหารแบบ C และ run ที่บันทึกไว้ให้ผลตรงกับ claim แบบ single-input ทั้ง 17 รายการ
- เมื่อมี compiler อยู่ live run ก็ให้ผลตรงกันด้วย

## โหมดความล้มเหลวในโปรดักชัน (Production Failure Modes)

| ความล้มเหลว | รายงานที่อ่อนจะบอกว่า | ledger ต้องการ |
|---|---|---|
| อ่าน pseudocode เป็นพฤติกรรม | "grade คืนค่า 0 สำหรับคะแนนที่ไม่ผ่าน" | record `execute_function` สำหรับ input นั้น หรือ `unsupported` |
| เชื่อ signature จาก decompiler | "percent_change คืนค่า 16 bytes" | ทำเครื่องหมาย signature ว่าเป็นการอนุมานของ provider พร้อมระดับความมั่นใจ `low` |
| อ่านรายการว่างเป็นการไม่มีอยู่ | "ฟังก์ชันนี้ไม่มี caller" | สถานะ `unknown` หรือ field ของ coverage เมื่อเครื่องมือให้มา |
| hash path เข้าไปใน id | "record เปลี่ยนไปหลังจากคัดลอก" | semantic projection ที่ไม่มี `name` และ `local_path` |
| limitation หายไปจากสำเนา | record ที่ดูแข็งแรงกว่าต้นฉบับ | id ไม่ตรงและถูกปฏิเสธเมื่อ import |
| ปัดขึ้นจาก grid ที่ไม่สมบูรณ์ | "คะแนนทั้งหมดตั้งแต่ 90 ผ่าน" | `unknown` พร้อม `covered` 2 จาก 11 |
| นำ run บน host มาเสนอเป็น run ของ object | "object x86-64 คืนค่า 25" | limitation ของ host build ที่แนบไว้กับ claim |
| ปิด unknown ด้วยประโยค | "resolved ดูข้างบน" | การ resolve `verified` พร้อม id ที่สังเกตได้จาก authority ที่ต้องการ |
| เขียนทับ revision ที่ล้าสมัย | การแก้ไขของนักวิเคราะห์สองคนชนกัน | `revision-conflict` และการอ่านใหม่ |
| replay snapshot เก่าหลังปล่อยเวอร์ชัน | คำตอบจาก contract ที่เปลี่ยนไปแล้ว | `profile_mismatch` ตอน import |
| เก็บ cache ไว้หลังเปลี่ยนชื่อ | การ replay ที่ซ่อนการเขียน metadata | invalidate ก่อน dispatch และ export ที่ล้มเหลว |

## กฎในการทำงาน (Operational Rule)

บันทึกสิ่งที่คุณอ่าน สิ่งที่คุณคำนวณ และสิ่งที่คุณคาดไว้ เป็น record สามประเภทด้วยคำสามคำ ปิด unknown ด้วย id เท่านั้น ไม่ปิดด้วยประโยค Replay คำตอบได้เฉพาะภายใต้ key เดิมที่ถูกเก็บไว้ และปฏิเสธเมื่อ version string แม้เพียงตัวเดียวต่างกัน

## การอ่านเพิ่มเติม (Further Reading)

- [rea 6.5.0 source, `src/domain/evidence.ts` และ `src/domain/residualUnknown.ts`](https://github.com/morluto/rea)
- [RFC 8785, JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785)
- [Ghidra 12.1.4 release](https://github.com/NationalSecurityAgency/ghidra/releases)
- [Agent Failure Patterns in CTF Reverse Engineering, NDSS BAR 2026](https://www.ndss-symposium.org/wp-content/uploads/bar2026-58.pdf)
- [When Binaries Talk Back: Representation-Confusion Attacks on LLM-Assisted Reverse Engineering, arXiv 2607.12507](https://arxiv.org/abs/2607.12507)
- [Agentic decompilation study, arXiv 2606.06838](https://arxiv.org/abs/2606.06838)
- [When LLM Decompilers Recompile More and Preserve Less, arXiv 2609.05370](https://arxiv.org/abs/2609.05370)
- rea 6.5.0 source ที่ tag `3b79af2` ซึ่งบทเรียนนี้อธิบาย: `src/domain/evidence.ts`, `.agents/skills/reverse-engineer-anything/SKILL.md`, `docs/cli.md`, `src/domain/reconstructionVerification.ts`, `src/application/ReconstructionObligationCandidates.ts`, `docs/tool-design.md`, `src/domain/evidenceCompletionLedger.ts`, `src/domain/residualUnknown.ts`, `src/application/investigation/UnknownEvidence.ts`, `.agents/skills/reverse-engineer-anything/references/evidence-workflows.md`, `src/application/binary/AnalysisSnapshotCache.ts`, `src/domain/analysisSnapshot.ts`, `src/application/binary/BinarySession.ts`, `src/application/binary/BinarySessionRecords.ts`, `docs/mcp-contracts.md`.
