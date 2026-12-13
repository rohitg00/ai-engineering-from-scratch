# Sharded Checkpoint และ Atomic Resume (Sharded Checkpoint and Atomic Resume)

> งาน training โมเดล 70B พารามิเตอร์ถูกหยุดชั่วคราวเพราะ node ล่มทุกไม่กี่ชั่วโมง รูปแบบของ checkpoint จะเป็นตัวตัดสินว่าคุณจะเสียเวลาไป 30 นาทีหรือ 30 ชั่วโมง Sharded checkpoint เขียน shard ของทุก rank แบบขนานกัน และบันทึกความเป็นเจ้าของไว้ใน manifest ตอน resume จะโหลด shard ของแต่ละ rank จากไฟล์ของตัวเองแล้วสร้าง state ขึ้นมาใหม่บน world size เดิม จากนั้น optimiser ก็ทำ step ต่อไปเหมือนไม่เคยมีอะไรเกิดขึ้น Atomic write ช่วยไม่ให้ checkpoint ที่เขียนไม่เสร็จไปทำให้ resume ครั้งถัดไปพัง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track C lessons 42-49
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- บันทึก checkpoint แบบหลาย rank เป็นไฟล์ shard ต่อ rank หนึ่งไฟล์ พร้อม manifest ที่บันทึกว่า rank ไหนเป็นเจ้าของอะไร
- ใช้รูปแบบ atomic write (เขียนลง temp path แล้ว rename) เพื่อไม่ให้การ crash กลางคันทำให้เกิด checkpoint ที่เขียนไม่เสร็จ
- Resume จาก manifest โดยตรวจสอบว่า state ของ fp16 parameters และ ZeRO optimiser state ตรงกันทุก byte ในทุก rank
- ป้องกัน manifest schema จากความล้มเหลวสามแบบ: world size เปลี่ยน, จำนวน shard ไม่ตรงกัน และการเขียนไม่สมบูรณ์

## ปัญหา (The Problem)

Checkpoint แบบธรรมดาอ่าน parameters และ optimiser state ทั้งหมดไปไว้ที่ rank 0 รวบรวมข้อมูล แล้วเขียนออกมาเป็นไฟล์เดียว สำหรับโมเดล 70B นั่นคือ state ขนาด 1.1 TB ที่ต้องวิ่งผ่าน network port ของ rank เดียว การเขียนนี้ block ทุก rank อื่นเพราะพวกมันต้องรอการ gather อยู่ bandwidth ของ IO ถูกจำกัดด้วย network link ของ GPU ตัวที่ช้าที่สุดตัวเดียว ไม่ใช่ผลรวมของทั้งหมด ในคลัสเตอร์จริง ขั้นตอน gather-then-write อาจใช้เวลานานกว่าชั่วโมงการเทรนก่อนหน้า ซึ่งหมายความว่าในหนึ่งวันของการเทรน job บันทึก checkpoint ได้น้อยกว่าหนึ่งครั้ง

Sharded checkpoint พลิกรูปแบบนี้: ทุก rank เขียน shard ของตัวเองลงไฟล์ของตัวเองแบบขนานกัน manifest บันทึกว่า rank ไหนเป็นเจ้าของ shard ไหน เพื่อให้ resume นำแต่ละ shard กลับไปยังที่เดิมได้ bandwidth ในการเขียนรวมจะขยายตามขนาดของคลัสเตอร์ checkpoint ขนาด 1 TB ที่เคยใช้เวลา 4 ชั่วโมงผ่าน rank เดียว จะใช้เวลาเพียง 4 นาทีผ่าน 64 rank นอกจากนี้ manifest ยังให้ contract สำหรับการ resume ที่ไม่เข้ากัน: การเปลี่ยน world size ตรวจจับได้, การเขียนไม่สมบูรณ์ตรวจจับได้ และ load path สามารถล้มเหลวอย่างชัดเจนแทนที่จะใช้ข้อมูลเก่าอย่างเงียบ ๆ

## แนวคิด (The Concept)

```mermaid
flowchart TD
  S0[rank 0 state] --> W0[write rank0.bin.tmp]
  S1[rank 1 state] --> W1[write rank1.bin.tmp]
  S2[rank 2 state] --> W2[write rank2.bin.tmp]
  S3[rank 3 state] --> W3[write rank3.bin.tmp]
  W0 & W1 & W2 & W3 --> M[write manifest.json.tmp]
  M --> R[rename all .tmp to final names]
  R --> Done[checkpoint complete]
```

### Manifest schema

```json
{
  "world_size": 4,
  "step": 1234,
  "wall_clock_seconds": 4521,
  "shards": [
    {"rank": 0, "path": "rank0.bin", "sha256": "...", "param_shard_offset": 0, "param_shard_numel": 65536},
    {"rank": 1, "path": "rank1.bin", "sha256": "...", "param_shard_offset": 65536, "param_shard_numel": 65536}
  ],
  "schema_version": 1
}
```

มีสามฟิลด์ที่เป็นแกนหลัก `world_size` ทำให้การ resume บน size ที่ต่างออกไปล้มเหลวอย่างชัดเจนแทนที่จะทำให้ข้อมูลเสียหายอย่างเงียบ ๆ `sha256` ต่อ shard ใช้จับการเขียนที่ไม่สมบูรณ์หรือข้อมูลที่เสียหาย `param_shard_offset` และ `param_shard_numel` ต่อ shard ช่วยให้ loader สร้าง flat parameter tensor กลับมาที่ตำแหน่งที่ถูกต้องได้

### Atomic write

รูปแบบมาตรฐานคือ เขียนทุก shard ลงใน `<name>.tmp` เขียน manifest ลงใน `manifest.json.tmp` fsync แต่ละไฟล์ จากนั้น rename shard แล้ว rename manifest เป็นลำดับสุดท้าย POSIX rename หนึ่งครั้งภายใน filesystem เดียวกันเป็น atomic: ไฟล์ใหม่จะอยู่ครบสมบูรณ์หรือไฟล์เก่ายังอยู่ การ rename หลายครั้งไม่ใช่ transaction ดังนั้น manifest rename คือ commit point และ loader จะตรวจ hash ของทุก shard เทียบกับ hash ใน manifest เขียน checkpoint แต่ละครั้งลงใน step directory ของตัวเอง เพื่อให้ crash ก่อนการ rename manifest ยังคงทิ้ง checkpoint ก่อนหน้าไว้เป็น checkpoint ที่ใช้งานอยู่ การใช้ directory เดิมซ้ำจะทำให้การันตีนี้พัง เพราะการ rename shard จะไปแทนที่ shard เก่าก่อนที่ manifest ใหม่จะถูกเขียน หากไม่มี atomic write การ crash อาจทิ้ง shard ที่เขียนไม่ครบไว้พร้อมกับ manifest ที่ชี้ไปยังมัน และการ load จะทำให้ optimiser state เสียหายตอน resume

### Three failure modes ที่ schema ต้องป้องกัน

| ความล้มเหลว | อาการ | การป้องกัน |
|---------|---------|---------|
| World size เปลี่ยน | resume บน N=8 ด้วย manifest จาก N=4 | world_size ใน manifest ไม่ตรง, ล้มเหลวอย่างชัดเจน |
| จำนวน shard ไม่ตรง | resume พบไฟล์ rank*.bin น้อยกว่าจำนวน shard ใน manifest | นับ shard และตรวจว่ามีครบทุกไฟล์ |
| การเขียนไม่สมบูรณ์ | shard file ถูกตัดกลางคันระหว่าง flush | ตรวจ sha256 ตอน load |

การป้องกันแต่ละแบบจะปฏิเสธการ load ที่ผิดตั้งแต่เนิ่น ๆ ทางเลือกอื่นคือความเสียหายเงียบที่จะปรากฏ 100 step ให้หลัง เมื่อ loss กลายเป็น NaN

### ทำไมต้องไฟล์ต่อ rank ไม่ใช่ไฟล์ใหญ่ไฟล์เดียว

การเขียนพร้อมกันลงไฟล์เดียวผ่าน `O_APPEND` ใช้ได้บน POSIX สำหรับการเขียนที่ align ตาม byte แต่ในทางปฏิบัติ offset ภายใน shard หนึ่งครอบคลุมบริเวณขนาดเป็น MB และการ lock จะกลายเป็นคอขวด ไฟล์ต่อ rank ไม่มีการแย่งทรัพยากรกัน และได้ประโยชน์จาก striping เมื่อ filesystem ที่อยู่เบื้องหลังเป็น parallel (Lustre, GPFS) สแตก production ทั้งหมด (DeepSpeed, FSDP, NeMo) ใช้ไฟล์ต่อ rank ด้วยเหตุผลนี้

```figure
ci-sharded-checkpoint
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- dataclass `ShardManifest` ที่มี schema ข้างต้นพร้อม `to_json`/`from_json`
- `save_sharded(state_dict_per_rank, dir, step)` ที่เขียน binary state ของทุก rank ลงไฟล์ของตัวเองด้วยรูปแบบ atomic temp-then-rename จากนั้นเขียน manifest
- `load_sharded(dir, expected_world_size)` ที่อ่าน manifest, ตรวจ sha256 ของแต่ละ shard และคืนค่า state dict ต่อ rank
- round-trip test: สร้าง state ต่อ rank, บันทึก, โหลด, แล้ว assert ว่า byte ตรงกัน

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

ผลลัพธ์: เขียนไฟล์ shard 4 ไฟล์พร้อม manifest จากนั้นโหลดกลับมาและตรวจสอบว่า byte ตรงกัน

## รูปแบบ production ที่ใช้งานจริง (Production patterns in the wild)

มีสามรูปแบบที่ทำให้ checkpoint แข็งแรงพอที่จะนำไปใช้งานจริง

**Async write** สแตก production จะสั่งเขียน checkpoint บน thread หรือ process แยก เพื่อให้การเทรนดำเนินต่อไปได้ จุด barrier อยู่ที่ checkpoint ถัดไป: อย่าเริ่มการ save ครั้งถัดไปจนกว่าการ save ก่อนหน้าจะเสร็จสมบูรณ์ DeepSpeed มี flag `async_io` ที่ทำหน้าที่นี้โดยตรง บทเรียนนี้ยังคงให้การเขียนเป็น synchronous เพื่อให้เห็นขั้นตอนชัดเจน

**เขียนลง local fast disk ก่อน แล้วค่อย async upload** เขียนลง NVMe ภายในเครื่อง (เร็ว) จากนั้น async upload ไปยัง S3 หรือ GCS รูปแบบสองชั้นนี้ทำให้ checkpoint ภายในคลัสเตอร์เร็วพอสำหรับการ resume ขณะที่ยังส่งสำเนาที่ทนทานออกไปนอกคลัสเตอร์เพื่อเก็บถาวร manifest ภายในเก็บ local path ส่วน upload manifest เก็บ remote path

**การ rotation สำคัญ** การรันจริงจะเก็บ checkpoint ล่าสุด K ชุด (โดยทั่วไป 3-5) และลบชุดที่เก่าที่สุดออก หากไม่มี rotation disk จะเต็มกลางการรัน และ checkpoint ถัดไปจะล้มเหลว เมื่อมี rotation การ save ครั้งถัดไปจะลบชุดที่เก่าที่สุดก่อน เพื่อคืนพื้นที่

## นำไปใช้งาน (Use It)

รูปแบบ production:

- **DeepSpeed checkpointing** `deepspeed.save_checkpoint(tag=step)` เขียนไฟล์ต่อ rank และไฟล์ `latest` ที่ชี้ไปยัง tag ที่ใช้งานอยู่
- **PyTorch FSDP checkpointing** `torch.distributed.checkpoint` save sharded state พร้อม `Planner` ที่กำหนด layout ของแต่ละ rank
- **NeMo** ห่อ DeepSpeed และ FSDP ด้วย API `save_to_checkpoint` แบบเดียวกันที่เพิ่ม metadata

## นำไปใช้จริง (Ship It)

บทเรียนที่ 81 จะ save sharded checkpoint ของการรัน DDP+ZeRO แบบ end-to-end และโหลดกลับบน world size เดิม เพื่อพิสูจน์ว่า resume contract ใช้ได้จริง

## แบบฝึกหัด (Exercises)

1. เพิ่ม async write: เริ่มการ save บน thread แล้วปล่อยให้การเทรนดำเนินต่อไป block การ save ครั้งถัดไปจนกว่าการ save ก่อนหน้าจะเสร็จ
2. เพิ่ม `last_5_steps` rotation: เก็บ checkpoint ล่าสุด 5 ชุด และลบชุดที่เก่าที่สุดก่อนการ save ชุดใหม่
3. เพิ่ม verification path ที่ใช้ CRC อย่างเดียวสำหรับการ reload ในวงรอบภายใน (rotation ทำให้ checkpoint กลายเป็นชุดที่ใช้งานอยู่ใหม่โดยไม่ต้องตรวจ sha256 แบบเต็ม)
4. เพิ่มการ load ข้าม world size: rebalance shard จาก N=4 ไป N=8 โดยอ่าน manifest, ต่อข้อมูล (concatenate) แล้ว re-shard
5. เพิ่มการ upload ไปยัง S3 จำลอง (directory ที่สอง) และเขียน upload manifest อธิบายและป้องกันนโยบายการเก็บข้อมูลสองชั้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|----------------|------------------------|
| Sharded checkpoint | "Per-rank save" | แต่ละ rank เขียนไฟล์ shard ของตัวเองแบบขนานกัน |
| Manifest | "Index" | ไฟล์ JSON ที่บันทึก path ของ shard, offset และ sha256 |
| Atomic write | "tmp then rename" | เขียนลง .tmp แล้ว POSIX rename เพื่อให้เมื่อ crash ไฟล์เดิมยังคงใช้งานได้ |
| Partial write | "Truncated shard" | การ crash ระหว่างเขียนทำให้ shard เสียหาย; sha256 จะตรวจจับได้ |
| Rotation | "Keep last K" | ลบ checkpoint ที่เก่าที่สุดก่อนเขียนชุดใหม่ เพื่อจำกัดการใช้พื้นที่ disk |

## อ่านเพิ่มเติม (Further Reading)

- [DeepSpeed checkpointing](https://deepspeed.readthedocs.io/en/latest/model-checkpointing.html)
- [PyTorch torch.distributed.checkpoint](https://pytorch.org/docs/stable/distributed.checkpoint.html)
- [POSIX rename atomicity](https://pubs.opengroup.org/onlinepubs/9699919799/functions/rename.html)
- Phase 19 Lesson 78 - ZeRO state ที่ checkpoint นี้ถูกออกแบบมาให้บันทึก
- Phase 19 Lesson 81 - เดโม end-to-end ที่ round-trip state ที่บันทึกไว้
