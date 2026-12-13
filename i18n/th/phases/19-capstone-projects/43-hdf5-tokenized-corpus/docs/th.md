# HDF5 Tokenized Corpus

> คอร์ปัสที่ดาวน์โหลดมาต้องถูกจัดวางในรูปแบบที่ trainer สามารถสตรีมข้อมูลได้ด้วยความเร็วเต็มที่ JSONL บนดิสก์รับมือ 16 dataloader workers ไม่ได้ HDF5 ที่มี integer dataset แบบ resizable และ chunked ทำได้ บทเรียนนี้จะสร้างการ tokenize แบบสตรีมลงใน HDF5 dataset ที่ resizable, การเขียนแบบ sharded ข้ามหลายไฟล์, การอ่านแบบ chunked ตอนเทรน และ sliding-window dataloader ที่สร้าง sequence ความยาวคงที่พร้อมกฎ packing ที่ถูกต้อง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สตรีมเอกสารลงใน HDF5 integer dataset ที่ resizable โดยมีการ chunking ที่แน่นอน
- แบ่งการเขียนออกเป็นหลายไฟล์ HDF5 เพื่อจำกัดความเสียหายเมื่อเกิดข้อผิดพลาด และทำให้ขนานกันได้
- อ่าน token กลับผ่าน layout แบบ chunked ที่ใช้ page cache ของ HDF5 เพื่อให้ dataloader คัดลอกข้อมูลไปยัง batch buffer เฉพาะตอนสร้าง batch
- เขียน sliding-window dataloader ที่ส่งออก sequence ความยาวคงที่สำหรับเทรน พร้อมกฎ packing ที่ระบุชัดเจน

## ปัญหา (The Problem)

การเทรนโมเดลภาษาสมัยใหม่อ่าน token ด้วยอัตราหลายแสนตัวอย่างต่อวินาทีผ่าน worker หลายสิบตัว JSONL บนดิสก์จะพังตั้งแต่การ page fault ครั้งแรกเมื่อ cache เย็น เพราะ JSON parser ช้า ขอบเขตเอกสารไม่สามารถระบุตำแหน่งได้ และการ seek ไปยัง "sample 4,217,884" ต้องสแกนไฟล์ทั้งหมดก่อน แม้แต่ Parquet ซึ่งบีบอัดได้ดี ก็ไม่เหมาะ เพราะ trainer ไม่ต้องการ column แต่ต้องการ stream ของ token แบบแบนที่เข้าถึงแบบ random ได้ $O(1)$

HDF5 เหมาะสมเพราะมี integer-only dataset แบบ chunked และ resizable ซึ่ง chunk ของมันเป็นมิตรกับ page cache ตอนอ่าน trainer ขอ slice ของ `tokens[3_200_000 : 3_208_192]` แล้ว HDF5 คัดลอก hyperslab ที่ร้องขอจาก page cache ไปยัง NumPy array ที่จัดสรรใหม่ ต้นทุนคือ file handle หนึ่งตัวและ page-cache footprint ขนาด chunk ต่อ worker ซึ่งน้อยมากเมื่อเทียบกับต้นทุนของการ decode JSONL

ปัญหาในการสร้างคือทำให้ฝั่งการเขียนเป็นไปอย่างถูกต้อง dataset แบบ resizable ใช้ผิดได้ง่าย: ถ้าเขียนทีละเอกสาร ไฟล์ HDF5 จะกระจัดกระจายจนใช้งานไม่ได้ ถ้าเขียนเอกสารทั้งหมดใน resize เดียว การที่โปรเซสตายจะทำให้ shard ทั้งก้อนหาย วินัยที่ถูกต้องคือ buffer-then-extend โดยขนาด buffer ต้องตรงกับขนาด chunk และการเขียนแบบ sharded แบ่งงานไปยังหลายไฟล์ เพื่อให้การ crash ทำให้หายไม่เกินหนึ่ง shard

## แนวคิดหลัก (The Concept)

```mermaid
flowchart TD
  JSONL[JSONL documents] --> Tokenize[Tokenize incrementally]
  Tokenize --> Buffer[Append to in-memory buffer]
  Buffer --> Flush{buffer >= chunk?}
  Flush -- no --> Tokenize
  Flush -- yes --> Resize[Resize HDF5 dataset]
  Resize --> Write[Write buffer to new range]
  Write --> Buffer
  Buffer --> Close[Final flush + close]
  Close --> ShardDone[Shard file finalized]
  ShardDone --> MMapRead[Chunked read]
  MMapRead --> Window[Sliding-window dataloader]
  Window --> Train[Train batch]
```

### HDF5 ที่ resizable อย่างถูกต้อง

token dataset ถูกสร้างด้วย `maxshape=(None,)` และมี `chunks=(chunk_size,)` ที่กำหนดตายตัว การเขียนเริ่มจากการพัก token ไว้ใน NumPy array ที่มีความยาว `chunk_size` เมื่อ buffer เต็ม dataset จะถูก resize เพิ่มขึ้นทีละ `chunk_size` พอดี แล้วเขียน buffer ลงในช่วงใหม่ เมื่อจบ shard ส่วนที่เหลือใน buffer จะถูกเขียนลงในช่วงบางส่วนช่วงสุดท้าย การเขียนทุกครั้งเป็นแบบต่อเนื่องและจัดแนวกับ chunk ยกเว้นครั้งสุดท้าย ซึ่ง reader จะถูกสั่งให้ตัดข้อมูลที่ `token_count` ที่บันทึกไว้ใน HDF5 attributes ของ shard

### การเขียนแบบ sharded

ไฟล์ HDF5 ไฟล์เดียวคือจุดล้มเหลวเพียงจุดเดียว pipeline จึงเขียน shard ขนานกัน: แต่ละ input shard จาก Phase 19 lesson 42 จะให้ผลลัพธ์เป็น HDF5 output shard หนึ่งไฟล์ `shards.json` index จะบันทึกต่อ shard ทั้ง file path, จำนวน token, จำนวนเอกสาร และ sha256 ของ token trainer อ่าน `shards.json` เพื่อคำนวณ global offset และตรวจสอบความถูกต้องของคอร์ปัส

### การอ่านแบบ chunked

ตอนเทรน worker แต่ละตัวจะเปิดไฟล์ HDF5 ส่วนของตัวเองในโหมด `swmr=True` แล้วร้องขอ `tokens[start:stop]` layout แบบ chunk ของ HDF5 ทำให้การอ่านถูกมากเมื่อ chunk อยู่ใน cache แล้ว h5py ไม่ได้ memory-map ไฟล์ แต่อ่านทั้ง chunk ผ่าน HDF5 chunk cache และ OS page cache แล้วจึงคัดลอก hyperslab ที่ต้องการออกมา worker ไม่เคยโหลดไฟล์ทั้งไฟล์เข้าหน่วยความจำ: slice จะถูกคัดลอกไปยัง batch buffer ของ dataloader ซึ่ง dataloader จะคัดลอกต่อไปยัง training tensor ที่ pin ไว้ในหน่วยความจำตอนสร้าง batch เส้นทางร้อนมี system call หนึ่งครั้งต่อการเปลี่ยน chunk ส่วนที่เหลือคือการเข้าถึง RAM

### Sliding-window dataloader

dataloader เป็นขั้นตอนเดียวที่รู้เรื่องความยาวของ training sequence มันสุ่มเลือกตำแหน่งเริ่มต้นใน global token stream, อ่าน `window_size + 1` token แล้วคืนค่า `(input, target) = (tokens[:-1], tokens[1:])` ขอบเขตเอกสารไม่ถูกบังคับ: หน้าต่างหนึ่งอาจคร่อมสองเอกสาร โดยมี `boundary_token_id` แทรกระหว่างกัน เพื่อให้โมเดลเรียนรู้การใช้ตัวคั่นนี้ นี่คือกฎ packing มาตรฐาน และเป็นกฎที่มือใหม่มักลืม จนได้คอร์ปัสที่มี token ขอบเขตการเทรนถึง 8 เปอร์เซ็นต์ และข้อความธรรมชาติเพียง 92 เปอร์เซ็นต์

```figure
cc-hdf5-corpus
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `Tokenizer` - tokenizer แบบ byte-level ที่กำหนดผลแน่นอน ใช้ได้ดีพอสำหรับเดโม อินเทอร์เฟซคือ `encode(text) -> list[int]` และ `vocab_size`
- `HDF5ShardWriter` - เปิด integer dataset ที่ resizable, พัก token ไว้จนถึงขนาด chunk, resize และเขียนเป็นช่วงขนาดคงที่, และบันทึก `token_count` กับ `sha256` เป็น HDF5 attributes เมื่อปิดไฟล์
- `ShardedTokenizationPipeline` - วนอ่านเอกสารอินพุต ส่งแต่ละเอกสารไปยัง writer และส่งออก `shards.json` index
- `MmapTokenStore` - เปิดไฟล์ shard สำหรับการอ่านแบบ chunked (ชื่อนี้เป็นเพียงความสะดวก เพราะ h5py อ่าน chunk ไม่ได้ mmap ไฟล์), คำนวณ global offset และเปิดเผย API `get_slice(start, stop)` เพียงตัวเดียว
- `SlidingWindowDataloader` - สุ่มเลือกหน้าต่างจาก global stream และส่งออก NumPy array `(input_ids, target_ids)`

ที่ท้ายไฟล์มีเดโมที่สร้างคอร์ปัสขนาดเล็กในหน่วยความจำ, tokenize ออกเป็นสอง shard, เปิดเพื่ออ่านแบบ chunked, รัน dataloader สิบ batch แล้วพิมพ์ shape ของแต่ละ batch และ checksum

รันด้วย:

```bash
python3 code/main.py
```

สคริปต์จะจบด้วยรหัส zero และพิมพ์ batch checksum ออกมา

## รูปแบบสำหรับงานจริง (Production Patterns)

มีสี่รูปแบบที่ทำให้บทเรียนนี้ขยายไปสู่การเทรนจริงได้

**ขนาด chunk เท่ากับการอ่านทั่วไป** trainer อ่าน `window_size + 1` token ต่อหนึ่ง sample ตั้ง chunk ของ HDF5 ให้เป็นผลคูณของ `window_size` การอ่านก็จะจัดแนวกับ page cache ถ้า chunk ไม่ตรงกัน throughput จะลดลงครึ่งหนึ่ง เพราะทุก sample ต้องแตะสอง chunk

**จำนวน token อยู่ใน attributes ไม่ใช่ใน dataset** ช่วงท้ายของ dataset อาจเต็มไม่เต็ม เพราะขนาด chunk ไม่หารลงตัวกับขอบเขตเอกสาร ให้เก็บ `token_count` จริงเป็น HDF5 attribute บน dataset และให้ reader ตัดข้อมูลที่ค่านั้น ถ้าไม่ทำแบบนี้ reader จะอ่านเลยขอบไปยัง token ที่เติม zero และโมเดลจะเรียนรู้ที่จะทำนาย zero

**sha256 แบบ sharded พร้อมการตรวจสอบแบบขนาน** แต่ละ shard มี sha256 ของ token bytes ของตัวเอง trainer สามารถตรวจสอบทุก shard แบบขนานก่อนเริ่มเทรนได้ sha256 ที่ไม่ถูกต้องจะทำให้การรันล้มเหลวตั้งแต่ต้น ไม่ใช่มาพบปัญหาตอน epoch ที่สามหลังจากผ่านไปสิบหกชั่วโมง

**`swmr=True` ทั้งสองฝั่ง โดยมี `libver="latest"` ที่ writer** โหมด Single-Writer-Multiple-Reader ต้องให้ writer เปิดด้วย `libver="latest"`, สร้างทุก dataset ตั้งแต่ต้น แล้วตั้งค่า `file.swmr_mode = True` หลังจากนั้น writer ต้องเรียก `dataset.flush()` หลังทุกการ resize เพื่อให้ reader worker (ที่เปิดด้วย `swmr=True`) เห็นข้อมูลที่สอดคล้องกัน การข้าม `libver="latest"` หรือเปิด SWMR หลังจากมีการเปลี่ยนโครงสร้าง เป็นสาเหตุที่พบบ่อยของข้อผิดพลาด "file is locked"

## การใช้งาน (Use It)

รูปแบบสำหรับงานจริง:

- **หนึ่ง HDF5 ต่อหนึ่ง source shard** downloader (lesson 42) ให้ shard หนึ่งต่อ URL และขั้นตอน tokenization (บทเรียนนี้) ให้ HDF5 หนึ่งไฟล์ต่อ source shard การ map แบบ 1:1 ทำให้การ resume และการกู้คืนเมื่อล้มเหลวบางส่วนง่ายมาก
- **ID ของ boundary token** boundary token เป็นส่วนหนึ่งของ vocab ของ tokenizer และเป็น token เดียวที่ dataloader แทรกเข้าไป ถ้าโมเดลควรละเลยมัน loss ของการเทรนจะ mask boundary token นั้น ไม่เช่นนั้นโมเดลจะเรียนรู้ใช้มันเป็นตัวคั่น sequence
- **`shards.json` เป็นแหล่งข้อมูลจริง** การเพิ่ม shard ใหม่หมายถึงการเขียน HDF5, คำนวณ sha256 ของมัน, แล้วต่อท้ายรายการ trainer อ่านไฟล์นี้ครั้งเดียวตอนเริ่มต้น และไม่แตะรายการไดเรกทอรีอีกเลย

## ส่งมอบ (Ship It)

`outputs/skill-hdf5-tokenized-corpus.md` ในโปรเจกต์จริงจะอธิบายว่า tokenizer ตัวไหนป้อนเข้า pipeline, ขนาด chunk ใดที่ตรงกับหน้าต่างของ trainer, `shards.json` เก็บอยู่ที่ใดใน version control และ dataloader worker ถูกแบ่งไปยังไฟล์ต่าง ๆ อย่างไร บทเรียนนี้ส่งมอบแค่เอนจินเท่านั้น

## แบบฝึกหัด (Exercises)

1. เพิ่มแฟล็ก `--compression gzip` ให้ HDF5 writer แล้ววัดต้นทุน throughput บนคอร์ปัสเดโม และป้องกันค่าเริ่มต้นที่เลือก
2. เพิ่ม seed ที่กำหนดผลแน่นอนให้ sliding-window dataloader แล้วตรวจสอบว่าสองการรันที่ใช้ seed เดียวกันให้ batch ที่เหมือนกัน
3. เพิ่มโหมด `--validate` ที่อ่านทุก shard, คำนวณ sha256 ของ token ใหม่, แล้วเปรียบเทียบกับ `shards.json` CI ควรรันโหมดนี้ก่อนเริ่มเทรน
4. เปรียบเทียบ throughput ของ dataloader ที่ขนาด chunk เท่ากับ ครึ่งหนึ่ง และสองเท่าของขนาดหน้าต่าง รายงานผลของ page cache
5. เพิ่มแฟล็ก `--max-document-tokens` ที่ตัดเอกสารที่ยาวมากตอนเขียน ป้องกันข้อแลกเปลี่ยนนี้เทียบกับการตัดสินใจตอนอ่าน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Resizable dataset | "Append-only" | HDF5 dataset ที่มี `maxshape=(None,)` ซึ่งขยายขึ้นผ่านการเรียก `resize` เป็นช่วงขนาด chunk |
| Chunked layout | "วิธีที่ HDF5 เก็บข้อมูล" | บล็อกบนดิสก์ขนาดคงที่ที่ HDF5 อ่านและ cache เป็นหน่วยเดียว ทำให้ dataloader อ่านช่วงที่ต่อเนื่องได้ถูก |
| `swmr` mode | "Read-while-write" | โหมด Single-Writer-Multiple-Reader ที่ให้ dataloader worker ใช้ไฟล์ร่วมกันได้อย่างปลอดภัย |
| Shard index | "shards.json" | ดัชนีถาวรของ token shard ทั้งหมด พร้อม offset และ content hash |
| Sliding window | "Training sample" | ช่วงความยาวคงที่ของ global token stream ที่ trainer จับคู่กับเป้าหมาย shift-by-one |
## อ่านเพิ่มเติม (Further Reading)

- [เอกสาร HDF5 chunking](https://support.hdfgroup.org/documentation/hdf5/latest/hdf5_chunking.html) - โครงสร้าง dataset แบบ chunked ที่ปรับขนาดได้ ซึ่งบทเรียนนี้ใช้
- [คู่มือผู้ใช้ h5py](https://docs.h5py.org/en/stable/) - Python bindings สำหรับ HDF5
- [การจัดเก็บแบบ chunked ของ h5py](https://docs.h5py.org/en/stable/high/dataset.html#chunked-storage) - h5py อ่าน dataset แบบ chunked และกำหนดขนาด chunk cache อย่างไร
- เฟส 19 · 42 - ตัวดาวน์โหลดที่ output ของมันบทเรียนนี้นำมาแบ่งเป็น token
- เฟส 19 · 44 - cosine schedule ที่ใช้ dataloader นี้
- เฟส 19 · 45 - AMP loop ที่ครอบขั้นตอนการเทรน
