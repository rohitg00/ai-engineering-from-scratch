# ตัวดาวน์โหลด Corpus ขนาดใหญ่ (Large Corpus Downloader)

> การเทรนโมเดลภาษาเริ่มต้นก่อนที่จะมี forward pass ครั้งแรกนานมาก corpus ต้องมาอยู่บนดิสก์ในสภาพที่คลายการบีบอัดแล้ว ตัดข้อมูลซ้ำแล้ว และอ้างอิงตำแหน่งได้ และต้องวางแผนเรื่องการ resume ไว้ล่วงหน้า ก่อนที่เครือข่ายจะหลุดตอน 4 เปอร์เซ็นต์ บทเรียนนี้จะสร้างตัวดาวน์โหลดแบบ streaming ที่ดึง shard ที่ถูกบีบอัดมา คลายการบีบอัดทันทีด้วย Zstandard สร้างลายนิ้วมือของเอกสารที่เกือบซ้ำกันด้วย MinHash ร่วมกับ locality-sensitive hashing และเขียน shard manifest ที่ส่วนอื่นของ pipeline เชื่อถือได้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สตรีม shard จากระยะไกลด้วย `urllib` และคลายการบีบอัดด้วย `zstandard` โดยไม่ต้อง buffer ไฟล์ทั้งไฟล์ไว้ในหน่วยความจำ
- resume การดาวน์โหลดที่ค้างอยู่ด้วยการส่ง HTTP `Range` request ที่อิงกับ byte offset ที่ตรวจสอบแล้ว
- สร้าง MinHash signature ต่อเอกสาร แล้วจัดลง bucket ด้วย LSH เพื่อให้เอกสารที่เกือบซ้ำกันชนกัน
- สร้าง shard manifest ที่มี content hash ขนาดเป็นไบต์ จำนวนเอกสาร และผลตัดสินการ dedup

## ปัญหา (The Problem)

ครั้งแรกที่คุณเทรนบน corpus ขนาด 200 GB เครือข่ายหลุดที่ 41 เปอร์เซ็นต์ และสคริปต์จบด้วย exception `urllib` ครั้งที่สองหลุดที่ 78 เปอร์เซ็นต์ พอถึง 99 เปอร์เซ็นต์ คุณก็เขียนลูปใหม่ไปแล้วสามรอบ ความล้มเหลวสองอย่างที่ต้องออกแบบรองรับตั้งแต่นาทีแรกคือ การ resume การดาวน์โหลดที่ค้างอยู่ และการลบเอกสารซ้ำ ทั้งสองอย่างมีวิธีแก้ที่รู้จักกันดี แต่ก็ถูกข้ามเป็นประจำ เพราะ pipeline เริ่มต้นจากการเรียก `requests.get` บรรทัดเดียวที่ค่อย ๆ โตจนจัดการยาก

การ resume เป็นปัญหาของ HTTP เซิร์ฟเวอร์ต้องรองรับ `Range` ไคลเอนต์ต้องติดตาม offset ที่ตรวจสอบแล้วเทียบกับบันทึกบนดิสก์ และ offset ที่ตรวจสอบแล้วต้องอยู่รอดแม้ process ตาย หาก offset กับไฟล์ต่างกันแม้เพียงหนึ่งไบต์ การดาวน์โหลดที่ resume จะเขียนข้อมูลขยะ และ corpus จะเสียหายในแบบที่ปรากฏให้เห็นเฉพาะตอน tokenization

การ dedup เป็นปัญหาของ signature การ dedup ด้วย exact hash จะพลาดเอกสารที่เกือบซ้ำกัน เช่น บทความ Wikipedia เดียวกันที่มีส่วนท้ายต่างกันสามแบบ ไฟล์โค้ดเดียวกันที่มี license header ต่างกัน หรือบทความบล็อกเดียวกันที่มี tracking parameter ต่อท้ายทุกลิงก์ MinHash ร่วมกับ LSH จับกรณีเหล่านี้ได้ด้วยต้นทุนที่เติบโตช้ากว่าเชิงเส้น ต้นทุนคือหนึ่ง signature ต่อเอกสาร และหนึ่งการค้นหา bucket ต่อ signature

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Source[Remote shard URLs] --> Plan[Plan manifest entries]
  Plan --> Download[Streaming GET with Range]
  Download --> Verify[Hash partial bytes]
  Verify -->|mismatch| Resume[Issue Range request]
  Verify -->|match| Decompress[Stream through zstd]
  Decompress --> Iterate[Iterate JSONL documents]
  Iterate --> Sig[MinHash signature]
  Sig --> Bucket[LSH bucket lookup]
  Bucket -->|new| Keep[Append to shard]
  Bucket -->|near-duplicate| Drop[Drop with verdict]
  Keep --> Manifest[Update manifest entry]
  Drop --> Manifest
  Manifest --> Done[Shard manifest emitted]
```

### การ streaming ด้วย `urllib`

`urllib.request.urlopen` ในไลบรารีมาตรฐานคืนค่าเป็นอ็อบเจกต์แบบไฟล์ ให้ห่อมันด้วย `zstandard.ZstdDecompressor().stream_reader` แล้วไบต์จะไหลจากเครือข่ายผ่านตัวคลายการบีบอัดเข้าสู่ตัววนเอกสาร โดยไม่ต้องเก็บ shard ที่ถูกบีบอัดหรือ shard ที่คลายแล้วไว้ในหน่วยความจำเลย ต้นทุนหน่วยความจำมีเพียง line buffer, MinHash signature ของเอกสารปัจจุบัน และ LSH index

### การ resume ด้วย `Range`

ตัวดาวน์โหลดเขียนสองไฟล์ต่อ shard คือตัว shard เองและ checkpoint `.partial.json` โดย checkpoint บันทึก `verified_bytes`, `expected_size`, `sha256_prefix` (คำนวณจาก `verified_bytes` ไบต์แรก) และ URL ต้นทาง ตอนเริ่มทำงาน ตัวดาวน์โหลดจะอ่าน checkpoint คำนวณ `sha256_prefix` ใหม่จากไบต์บนดิสก์ และ resume เฉพาะเมื่อ hash ที่คำนวณใหม่ตรงกัน หาก hash ไม่ตรง ไฟล์ที่ค้างอยู่จะถูกทิ้งและเริ่มดาวน์โหลดใหม่จากไบต์ศูนย์ ความเสียหายแบบเงียบจึงเกิดขึ้นไม่ได้ เพราะไบต์ที่ตรวจสอบแล้วถูกเช็กจริง ไม่ได้เป็นแค่การสันนิษฐาน

### MinHash ร่วมกับ LSH

MinHash ประมาณค่า Jaccard similarity ของสองเซ็ตโดยใช้ space ขนาดคงที่ สำหรับเอกสาร เซ็ตคือ shingle (n-gram ที่ซ้อนทับกัน) ของข้อความ signature คือค่า hash ต่ำสุด `k` ค่า หนึ่งค่าต่อหนึ่ง hash function ที่เป็นอิสระต่อกัน เอกสารสองฉบับที่มี Jaccard similarity `s` จะมีความน่าจะเป็น `s` ที่จะตรงกันในองค์ประกอบใดองค์ประกอบหนึ่งของ signature

จากนั้น LSH จะจัดกลุ่มองค์ประกอบ `k` ตัวเป็น `b` band โดยแต่ละ band มี `r` แถว ซึ่ง `k = b * r` เอกสารสองฉบับจะชนกันอย่างน้อยหนึ่ง band ด้วยความน่าจะเป็น `1 - (1 - s^r)^b` ซึ่งเป็นเกณฑ์ที่ชัดเจนรอบค่า `s` ที่คุณปรับ `(b, r)` ให้ตรงกับมัน เกณฑ์ทั่วไปสำหรับการ dedup corpus คือ `s = 0.8` ซึ่งงานวิจัยด้าน LSH ได้ค่านี้ด้วย `k = 128`, `b = 32`, `r = 4`

### Shard manifest ในฐานะสัญญา

ผลลัพธ์ถาวรอย่างเดียวของตัวดาวน์โหลดคือ manifest โดย manifest เก็บข้อมูลต่อ shard ได้แก่ URL จำนวนไบต์หลังคลายการบีบอัด จำนวนเอกสาร จำนวนเอกสารที่ไม่ซ้ำหลัง dedup และ sha256 ของไฟล์ shard สุดท้าย ขั้นตอน tokenization ถัดไปอ่าน manifest ไม่ใช่รายการไฟล์ในไดเรกทอรี หาก shard หายไปหรือ sha256 ไม่ถูกต้อง manifest จะบอกให้ขั้นตอนถัดไปปฏิเสธที่จะเริ่มทำงาน manifest คือเส้นแบ่งที่ชี้ขาดระหว่าง "ข้อมูลถูกดาวน์โหลดแล้ว" กับ "ข้อมูลถูกดาวน์โหลดแล้วและตรวจสอบได้"

```figure
cap-corpus-downloader
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` เขียนส่วนต่อไปนี้:

- `ShardPlanner` - อ่านรายการ URL ของ shard และสร้างรายการ manifest ที่วางแผนไว้
- `StreamingDownloader` - เปิด stream `urllib` พร้อม `Range` ที่เป็นตัวเลือก เขียนลงไฟล์ชั่วคราว อัปเดต checkpoint `.partial.json` ทุก chunk และตรวจสอบ prefix ของ sha256 ตอน resume
- `ZstdDocIterator` - ห่อ stream แบบไฟล์ด้วย `zstandard.ZstdDecompressor` และ yield ทีละเอกสารต่อหนึ่งบรรทัด
- `MinHasher` - สร้าง signature ที่มี `k` องค์ประกอบสำหรับสตริง โดยใช้ชุด hash seed ที่กำหนดไว้ตายตัว
- `LSHIndex` - จัด signature ลง bucket ตาม band และรายงานการชน
- `Dedup` - รวม hasher กับ index เพื่อติดป้าย `keep` หรือ `near_duplicate` ให้แต่ละเอกสาร พร้อม shard id ที่ตรงกัน
- `ManifestWriter` - รวบรวมสถิติต่อ shard และเขียน `manifest.json`

เดโมที่ท้ายไฟล์จะสร้าง corpus สังเคราะห์ขนาดเล็กบนดิสก์ บีบอัดด้วย `zstandard` ดาวน์โหลดผ่าน URL `file://` ทำ dedup และพิมพ์ manifest

รันมัน:

```bash
python3 code/main.py
```

สคริปต์จบด้วยรหัสศูนย์และพิมพ์สรุป manifest

## รูปแบบสำหรับ Production (Production Patterns)

มีสี่รูปแบบที่ช่วยให้บทเรียนนี้ขยายไปใช้กับ corpus จริงได้

**ทำ checkpoint ก่อนเขียน** `.partial.json` ต้องถูก `fsync` ก่อนที่ไบต์จะถูกต่อท้ายลงใน shard มิฉะนั้นหากไฟดับ ลำดับจะกลับกัน คือไบต์ของ shard อยู่บนดิสก์แล้ว แต่ checkpoint ไม่มี การ resume ครั้งถัดไปจึงเข้าใจว่ามีไบต์ที่ตรวจสอบแล้วน้อยกว่าความจริง และไบต์ส่วนท้ายที่ซ้ำกันจะทำให้ไฟล์เสียหาย ให้ทำ checkpoint ก่อนแล้วจึงเขียน วินัยนี้เหมือนกับ write-ahead log

**LSH index แบบแบ่ง shard** LSH index เดียวที่ครอบคลุมทั้ง corpus ใส่ใน RAM ไม่ได้ที่ขนาด 200 GB ให้แบ่ง LSH index ตาม band hash ตัวแรก เก็บพาร์ทิชันไว้บนดิสก์ และค้นเฉพาะพาร์ทิชันที่ signature ใหม่จะตกลงไป ต้นทุนคือการอ่านดิสก์เพิ่มหนึ่งครั้งต่อเอกสาร ข้อดีคือ LSH index ไม่เป็นเพดานหน่วยความจำที่ตายตัวอีกต่อไป

**ใช้ tombstone ไม่ใช่การลบ** เอกสารซ้ำที่ถูกตัดทิ้งจะถูกบันทึกใน manifest ด้วยผลตัดสิน `near_duplicate` และ shard id ของเอกสารที่มันชนด้วย การลบทิ้งจะทำให้สูญเสียความเชื่อมโยงระหว่างเอกสารซ้ำกับเอกสารที่ถูกเก็บไว้ การใช้ tombstone รักษา audit trail ไว้ และเปิดทางให้ขั้นตอนปลายน้ำเปลี่ยนใจเรื่องเกณฑ์ได้

**sha256 ต่อ shard ใน manifest และ sha256 ของ manifest** ตัว manifest เองก็ต้องมี content hash ขั้นตอนปลายน้ำต้องตรวจสอบ hash ของ manifest ก่อนจะเชื่อรายการต่อ shard หากไม่มีสิ่งนี้ manifest จะกลายเป็นพื้นผิวโจมตีที่เงียบ ผู้โจมตีที่แก้ไฟล์ได้เพียงไฟล์เดียวก็ทำให้ทั้ง pipeline เสียหายได้

## ใช้งานจริง (Use It)

รูปแบบสำหรับ production:

- **resume ในทุกการรัน CI** CI runner เป็นแบบชั่วคราว ตัวดาวน์โหลดต้องสมมติว่าดิสก์ว่างเปล่าในทุกการรัน และกู้คืนจาก cache หรือจากต้นทาง `--cache-dir` เป็นแฟลกระดับหลัก
- **dedup ก่อน tokenization** tokenization มีต้นทุนสูง การรันมันสองครั้งกับเอกสารเดียวกันคือต้นทุนสองเท่าสำหรับ loss curve เดิม dedup อยู่ต้นน้ำของ tokenization ไม่ใช่ปลายน้ำ
- **manifest เป็นด่านตรวจก่อน merge** การเทรนอ่าน sha256 ของ manifest จาก commit ที่ตรึงไว้ dataset เวอร์ชันใหม่ต้องมี commit ของ manifest ใหม่ ความเชื่อมโยงระหว่างโค้ดกับข้อมูลคือ git ไม่ใช่เรื่องเล่าปากต่อปาก

## นำไปใช้งานจริง (Ship It)

`outputs/skill-corpus-downloader.md` ในโปรเจกต์จริงจะอธิบายว่า URL ใดป้อนเข้าตัวดาวน์โหลด ไดเรกทอรี checkpoint จัดวางอย่างไร dedup ใช้ความกว้างของ shingle และชุดสามค่า `(k, b, r)` เท่าใด และ manifest อยู่ที่ไหนใน version control บทเรียนนี้ส่งมอบตัว engine

## แบบฝึกหัด (Exercises)

1. เพิ่มแฟลก `--shingle-width` และวัดว่าผลตัดสินการ dedup เปลี่ยนไปอย่างไรที่ความกว้าง 3, 5, 9 พร้อมอธิบายเหตุผลของค่าเริ่มต้นที่คุณเลือก
2. เพิ่มการรองรับ gzip ควบคู่กับ zstd โดยตรวจดู magic bytes ตัวดาวน์โหลดไม่ควรบังคับให้ผู้เรียกระบุ codec
3. เพิ่มโหมด `--resume-only` ที่ปฏิเสธการเริ่มดาวน์โหลดใหม่หากไม่พบ checkpoint มีประโยชน์ใน CI เพื่อป้องกันไม่ให้การรันครั้งหนึ่งดึงข้อมูล 200 GB ซ้ำโดยไม่ตั้งใจ
4. ย้าย LSH index ไปไว้ในไฟล์ shelf หรือ sqlite และวัด throughput เทียบกับแบบในหน่วยความจำ
5. เพิ่มการตรวจสอบ sha256 ของ manifest ตอนเริ่มทำงาน ตัวดาวน์โหลดควร fail closed หาก manifest บนดิสก์ไม่ตรงกับ hash ของ manifest ใน `manifest.lock`

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนทั่วไปเรียกว่า | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Shard | "ไฟล์หนึ่งไฟล์" | ส่วนของ corpus ที่สมบูรณ์ในตัวเองและมี sha256 ของตัวเอง ใช้เป็นหน่วยของการ resume และ dedup |
| MinHash signature | "ลายนิ้วมือ" | sketch ของเซ็ตที่มี `k` องค์ประกอบ โดยแต่ละองค์ประกอบคือค่าต่ำสุดของ hash อิสระหนึ่งตัวบนเซ็ตนั้น |
| LSH band | "Bucket" | กลุ่มขององค์ประกอบ signature จำนวน `r` ตัวที่ใช้เป็นคีย์ bucket เดียวในการตรวจจับการชน |
| Verified bytes | "offset สำหรับ resume" | ไบต์บนดิสก์ที่ prefix ของ sha256 ตรงกับ checkpoint ซึ่งเป็น offset เดียวที่ปลอดภัยสำหรับการ resume |
| Manifest | "ดัชนี" | บันทึกถาวรเพียงชุดเดียวของสิ่งที่ตัวดาวน์โหลดสร้างขึ้น รวมถึง content hash |
## อ่านเพิ่มเติม (Further Reading)

- [RFC 7233](https://datatracker.ietf.org/doc/html/rfc7233) - HTTP Range requests โปรโตคอลสำหรับดาวน์โหลดต่อจากจุดที่ค้างไว้
- [Zstandard format specification](https://datatracker.ietf.org/doc/html/rfc8478) - รูปแบบ frame ที่ทำให้การ decompress แบบ streaming ปลอดภัย
- [MinHash](https://en.wikipedia.org/wiki/MinHash) - ตระกูลของ signature ที่บทเรียนนี้ใช้
- [Locality-sensitive hashing](https://en.wikipedia.org/wiki/Locality-sensitive_hashing) - วิธี banding ที่อยู่เบื้องหลังค่า threshold ของการ dedup
- เฟส 19 · 43 - คอร์ปัสที่ tokenize แล้วในรูปแบบ HDF5 ซึ่งตัวดาวน์โหลดป้อนข้อมูลให้
- เฟส 19 · 44 - cosine schedule ที่ใช้เทรนบนคอร์ปัสนี้
- เฟส 19 · 45 - AMP loop ที่ใช้ schedule ดังกล่าว
