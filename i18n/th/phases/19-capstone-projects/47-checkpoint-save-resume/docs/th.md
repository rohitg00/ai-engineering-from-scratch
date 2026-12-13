# การบันทึกและกู้คืน Checkpoint (Checkpoint Save and Resume)

> การขัดจังหวะการเทรนทำให้ run ล้มเหลว ส่วน checkpoint ทำให้ run เดินต่อได้ บันทึก model, optimizer, scheduler, ประวัติ loss, ตัวนับ step และสถานะ RNG แบบ atomic เพื่อให้การถูกตัดไฟเมื่อใดก็ตามยังทิ้งไฟล์ที่ใช้งานได้ไว้บนดิสก์

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 42 to 45
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เก็บสถานะการเทรนทั้งหมดไว้ใน payload เดียวที่โหลดกลับเข้าโปรเซสใหม่ได้
- เขียนการบันทึกแบบ atomic ด้วยวิธีเขียนลงไฟล์ชั่วคราวแล้วเปลี่ยนชื่อ เพื่อไม่ให้การ crash ทิ้งไฟล์ที่เขียนค้างครึ่งเดียวไว้
- กู้คืนสถานะ RNG ของ Python, NumPy และ PyTorch เพื่อให้ loss หลัง resume ตรงกับ baseline ที่ไม่ได้ถูกขัดจังหวะ
- เขียน layout ของ checkpoint แบบ sharded สำหรับโมเดลที่ไม่พอดีกับไฟล์เดียวอีกต่อไป โดยใช้ shard ที่ตรวจ hash ได้และ JSON index

## ปัญหา (The Problem)

คุณตั้งให้งานเทรนใช้เวลา 18 ชั่วโมง แต่ scheduler จำกัดการจองแต่ละครั้งไว้ที่ 4 ชั่วโมง run นี้จึงเป็นสายของงานที่ resume ต่อกันอยู่แล้ว จากนั้นคลัสเตอร์รีบูตในชั่วโมงที่ 11 ของ run เพราะมีคนที่อยู่เหนือคุณขึ้นไปอนุมัติการอัปเกรด kernel ถ้าไม่มี checkpoint คุณต้องเริ่มใหม่ทั้งหมด ถ้าไม่มี resume คุณยังเสีย optimizer state ที่ใช้เวลา 11 ชั่วโมงแรกในการเรียนรู้ไปด้วย ดังนั้นแม้น้ำหนักของโมเดลจะรอด โมเมนต์ของ AdamW ก็หายไป และ step ถัดไปจะพุ่งไปในทิศทางที่ trajectory การเทรนเคยผ่านไปแล้ว

สิ่งที่ถูกต้องคือไฟล์เดียวที่เก็บทุกอย่างที่จำเป็นต่อการเดินต่อ ได้แก่ พารามิเตอร์ของโมเดล สถานะ optimizer สถานะ scheduler ประวัติ loss สำหรับวาดกราฟ ตัวนับ step, epoch และ batch-in-epoch ปัจจุบัน และสถานะ RNG ของทุกแหล่งการสุ่ม ถ้าไม่มีสถานะ RNG เส้นโค้ง loss หลัง resume จะเป็นคนละเส้น โมเดลเดียวกัน ข้อมูลเดียวกัน แต่การสลับลำดับ, dropout mask และตัวเลขบน dashboard จะต่างกัน

การบันทึกแบบ atomic เป็นอีกครึ่งหนึ่งของข้อตกลง ถ้าเขียนทับชื่อไฟล์สุดท้ายโดยตรง การ crash กลางการเขียนจะทิ้งไฟล์เสียไว้ และตอน resume จะอ่านได้แต่ข้อมูลขยะ แต่ถ้าเขียนลงไฟล์ชั่วคราวในไดเรกทอรีเดียวกันแล้วค่อยเปลี่ยนชื่อ การ crash กลางการเขียนจะทิ้งไฟล์ดีเดิมไว้โดยไม่แตะต้อง การ rename เป็น atomic บนระบบไฟล์แบบ POSIX

## แนวคิด (The Concept)

```mermaid
flowchart TD
  ckpt[checkpoint payload] --> m[model state_dict]
  ckpt --> o[optimizer state_dict]
  ckpt --> s[scheduler state_dict]
  ckpt --> tr[train state: step, epoch, batch_in_epoch, losses]
  ckpt --> rng[rng state: python, numpy, torch_cpu, torch_cuda]
  ckpt --> meta[wall_saved_at, schema]
  ckpt --> write[atomic write: tmp file then os.replace]
```

### ห้ากลุ่มสถานะ

| กลุ่ม | ทำไมจึงสำคัญ |
|--------|----------------|
| Model | น้ำหนักและ buffer คือส่วนที่ทำให้มันเป็นโมเดลนั้น |
| Optimizer | โมเมนตัมและ adaptive moment ถ้าไม่มีสองอย่างนี้ step ถัดไปจะกลายเป็นปัญหา optimization อีกแบบหนึ่ง |
| Scheduler | learning rate อยู่ตรงไหนบนเส้นโค้ง โดยเฉพาะ cosine schedule ที่ต้องพึ่งจุดนี้มาก |
| ตัวนับการเทรน | step, epoch, batch-in-epoch รวมถึงประวัติ loss ที่ใช้วาด dashboard |
| สถานะ RNG | ทำให้ dropout, การสลับข้อมูล และการสุ่มตัวอย่างใดๆ ภายในโมเดลกำหนดผลได้แน่นอน |

### การบันทึกแบบ atomic

```mermaid
flowchart LR
  payload[payload] --> tmpf[write to .ckpt.pt.XXXX.tmp]
  tmpf --> rename[os.replace to ckpt.pt]
  rename --> done[ckpt.pt is valid]
  crash1[crash before rename] --> orig[ckpt.pt unchanged]
  crash2[crash after rename] --> done
```

มีสองกฎ ข้อแรก ไฟล์ชั่วคราวต้องอยู่ในไดเรกทอรีเดียวกับไฟล์เป้าหมาย เพื่อให้การ rename อยู่ภายในระบบไฟล์เดียวกัน การ rename ข้ามอุปกรณ์ไม่ใช่ atomic ข้อที่สอง ชื่อไฟล์ชั่วคราวต้องไม่ซ้ำกันในแต่ละครั้งที่พยายาม เพื่อไม่ให้ผู้เขียนสองคนทับกัน

### Checkpoint แบบ sharded

เมื่อโมเดลใหญ่ขึ้น payload ไฟล์เดียวจะใหญ่เกินกว่าจะโหลดได้เร็ว ตรวจสอบได้ยาก และเจ็บปวดเมื่อ network share มีปัญหากลางการอ่าน วิธีแก้คือแบ่งสถานะพารามิเตอร์เป็น shard และเขียน index เล็กๆ ที่เชื่อม shard เหล่านั้นเข้าด้วยกัน

```mermaid
flowchart LR
  state[state_dict] --> split[split keys round robin into N shards]
  split --> s0[model.shard-000.pt]
  split --> s1[model.shard-001.pt]
  split --> sN[model.shard-NNN.pt]
  s0 --> idx[index.json]
  s1 --> idx
  sN --> idx
  meta[meta.pt: optimizer + scheduler + train_state + rng] --> idx
```

index จะบันทึกจำนวน shard, sha256 ของแต่ละ shard และ sha256 ของไฟล์ meta ตัว loader จะล้มเหลวอย่างชัดเจนทันทีเมื่อ hash ไม่ตรง shard สามารถกระจายอยู่บนดิสก์ทางกายภาพคนละตัวได้ ส่วน meta มีขนาดเล็กและถูกอ่านก่อน

### Resume ต่อกลาง epoch

การ resume ที่ข้ามไปเริ่มต้น epoch ถัดไปจะเสียเวลาไปตั้งแต่ไม่กี่นาทีจนถึงทั้งวัน วิธีแก้คือ `(epoch, batch_in_epoch)` พร้อมสถานะ RNG หลังโหลด loop การเทรนจะ fast-forward random number generator ผ่าน batch ที่ใช้ไปแล้วใน epoch ปัจจุบัน แล้วเดินต่อจาก `batch_in_epoch` โค้ดของบทเรียนทำอย่างนี้ตรงๆ และข้อยืนยันคือ trajectory ของ loss หลัง resume ต้องตรงกับ baseline ที่ไม่ได้ถูกขัดจังหวะภายใน 1e-4

```figure
cc-atomic-checkpoint
```

## ลงมือสร้าง (Build It)

`code/main.py` มี primitive สี่ตัวและ demo driver หนึ่งตัว

### ขั้นที่ 1: เก็บและกู้คืนสถานะ RNG

`capture_rng_state` คืนค่า dict ที่มีสถานะ `random.getstate` ของ Python, `np.random.get_state` ของ NumPy และไบต์ของ RNG ทั้ง CPU และ CUDA ของ PyTorch ทุกส่วนถูกเก็บเป็นตัวเลข Python, tuple และ list ธรรมดา (key array ของ NumPy ผ่าน `tolist()`) เพื่อให้ loader ในขั้นที่ 3 อ่านกลับได้โดยไม่ต้อง unpickle วัตถุใดๆ ตามอำเภอใจ `restore_rng_state` ทำงานกลับทาง tensor CPU เป็น buffer ไบต์ uint8 ซึ่ง RNG ของ PyTorch รู้วิธีใช้งาน

### ขั้นที่ 2: บันทึกแบบ atomic

`atomic_save` เขียน payload ลงไฟล์ชั่วคราวในไดเรกทอรีเป้าหมาย จากนั้น `os.replace` สลับไฟล์นั้นเข้าไปแทนชื่อสุดท้าย `atomic_write_json` ทำแบบเดียวกันกับ index ของ sharded

### ขั้นที่ 3: round trip ของ checkpoint แบบเต็ม

`save_checkpoint` รวม model, optimizer, scheduler, train state และ RNG เข้าเป็น dict เดียว `load_checkpoint` ทำกลับทางและคืนค่า `TrainState` ฟิลด์ schema คือจุดเชื่อมสำหรับการอัปเกรดในอนาคต การเปลี่ยนรูปแบบไฟล์จะเพิ่มค่า version string และ loader จะส่งต่อไปยังตัวจัดการที่ตรงกับเวอร์ชัน

`load_checkpoint` เรียก `torch.load(..., weights_only=True)` ไฟล์ `.pt` คือ pickle และการ unpickle ไฟล์ที่ไม่น่าเชื่อถือด้วย `weights_only=False` จะรันโค้ดใดก็ได้ที่ไฟล์ระบุ ตัว weights-only loader รับเฉพาะ tensor และ container ของ primitive แล้วปฏิเสธทุกอย่างอื่น ซึ่งเป็นเหตุผลที่ขั้นที่ 1 เก็บสถานะ RNG ไว้เป็น list ธรรมดา การตรวจความสมบูรณ์จะยก `ValueError` แทนที่จะใช้ `assert` เพราะ `python -O` จะลบ assert ทิ้ง ให้ใช้ torch 2.6 ขึ้นไป เพราะก่อนรุ่นนั้น `weights_only=True` มี bypass ที่รู้จักกันดี (CVE-2025-32434) การรับประกันที่บทเรียนนี้พึ่งพาจึงใช้ได้เฉพาะตั้งแต่ 2.6 เป็นต้นไป

### ขั้นที่ 4: รูปแบบ sharded

`save_sharded_checkpoint` กระจาย parameter key แบบ round-robin ไปยัง N shard เขียนแต่ละ shard ด้วยการบันทึกแบบ atomic ของตัวเอง เขียนไฟล์ meta ที่มีสถานะ optimizer, scheduler และ train state และเขียน JSON index ที่มี sha256 ของแต่ละ shard `load_sharded_checkpoint` ตรวจทุก shard ก่อนรวมกัน และปฏิเสธ shard path ใดๆ ที่ resolve ไปนอกไดเรกทอรี checkpoint

### ขั้นที่ 5: demo การ resume

`run_resume_demo` เทรนโมเดลขนาดเล็กเป็นจำนวน `total_steps` step บันทึก checkpoint ที่ `interrupt_at` แล้วเทรนต่อ โปรเซสที่สองกู้คืน checkpoint และรัน step ที่เหลือ ฟังก์ชันคืนค่าผลต่างสัมบูรณ์สูงสุดระหว่าง trajectory ของ loss ทั้งสองหลังจุดที่ถูกขัดจังหวะ เมื่อกู้คืน RNG แล้ว ผลต่างจะเป็นศูนย์หรือ noise ระดับ floating-point

รันดังนี้:

```bash
python3 code/main.py
```

demo แบบ single-file และ sharded ต่างยืนยันว่า max-diff ต่ำกว่า 1e-4 สรุปผลจะปรากฏใน `outputs/resume-demo.json`

## การใช้งานจริง (Use It)

stack การเทรนระดับ production มี checkpointing มาพร้อม trainer รูปแบบเหมือนกัน คือ model + optimizer + scheduler + ตัวนับ + RNG เขียนแบบ atomic และตั้งชื่อตาม step เพื่อให้หา checkpoint ล่าสุดได้ง่าย layout แบบ sharded เป็นพื้นฐานของการโหลดโมเดลขนาดใหญ่ด้วยการอ่านขนาน และ index.json คือสิ่งที่ทำให้มันทำงานได้

สี่รูปแบบที่ควรบังคับใช้:

- **โหลดด้วย `weights_only=True`** checkpoint ที่ดึงมาจาก shared drive หรือจากการดาวน์โหลดคือ input ที่ไม่น่าเชื่อถือ weights-only loader จะกันไม่ให้ไฟล์อันตรายรันโค้ดบนเครื่องที่ resume
- **Schema เป็น string ใน payload** การ migration จะแยกสาขาตามค่านี้ ถ้าไม่มี คุณจะพัฒนารูปแบบไฟล์ได้โดยไม่ทำให้ run เก่าพัง
- **ทำ sha256 ทุก shard** การดาวน์โหลดที่ถูกตัดทอนโดยไม่มีใครรู้เป็นบั๊กที่แย่ที่สุด loader จะล้มเหลวทันทีหรือไม่ก็ล้มเหลวช้าไปเลย
- **กำหนดความถี่ของ checkpoint ให้ตรงไปตรงมา** บันทึกทุก N step และทุกนาทีตามเวลาจริง แล้วแต่อย่างไหนสั้นกว่า มิฉะนั้น step ที่ยาวและทำให้ crash จะเสียงานไปทั้งช่วงเวลา

## นำไปใช้จริง (Ship It)

`outputs/skill-checkpoint-save-resume.md` คือสูตรสำหรับสคริปต์เทรนใหม่ทุกตัว ได้แก่รูปร่างของ payload, การเขียนแบบ atomic, การเก็บ RNG และ sharded index วาง skill นี้ลงใน repo, ต่อ `save_checkpoint` เข้ากับจุดบันทึกตามรอบ และต่อ `load_checkpoint` ตอนเริ่มต้น แล้ว run ของคุณจะรอดจากการถูกฆ่า

## แบบฝึกหัด (Exercises)

1. แทนที่การ sharding แบบ round-robin ด้วยการ sharding ตามกลุ่มพารามิเตอร์ (เลเยอร์ที่ลงท้ายด้วย `.weight` เทียบกับ `.bias`) layout แบบไหนเหมาะกว่าในกรณีใด
2. ขยาย loop การบันทึกให้เก็บ checkpoint ล่าสุด K ตัวและลบตัวเก่ากว่านั้น K ที่เหมาะสมควรเป็นเท่าไรเมื่อดิสก์มีพื้นที่น้อย
3. เพิ่ม flag `--ckpt-every-seconds` ที่สั่งให้บันทึกตามช่วงเวลาตามนาฬิกา ไม่ใช่แค่จำนวน step
4. เพิ่มเส้นทางการตรวจ checksum ที่รันตอนเริ่มต้น สแกนทุก checkpoint ในไดเรกทอรี และรายงานว่าตัวไหนเสียหาย
5. เขียนฟังก์ชัน `migrate_v1_to_v2` ที่เพิ่มฟิลด์ใหม่ใน payload และเพิ่มค่า schema string จากนั้นทำให้ load รองรับทั้งสองเวอร์ชัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Atomic save | "เขียนแล้วภาวนา" | เขียนลงไฟล์ชั่วคราวในไดเรกทอรีเดียวกัน แล้ว os.replace ไปยังชื่อเป้าหมาย |
| State dict | "น้ำหนัก" | พารามิเตอร์และ buffer ของโมเดล จัดทำดัชนีตามชื่อพารามิเตอร์ |
| Sharded checkpoint | "ไฟล์โมเดลขนาดใหญ่" | หลายไฟล์ หนึ่งไฟล์ต่อ shard พร้อมไฟล์ meta และ JSON index ที่มี sha256 |
| RNG state | "random seed" | สถานะที่เก็บไว้ของ python random, numpy, torch CPU, torch CUDA ไม่ใช่แค่ seed |
| Mid-epoch resume | "เริ่มใหม่" | fast-forward RNG และเดินต่อจาก batch ถัดไปในepoch เดิม |
## แหล่งอ่านเพิ่มเติม (Further Reading)

- ความหมายของ POSIX `rename` เรื่องความเป็น atomic ที่ `os.replace` อาศัยอยู่
- เอกสารของ PyTorch เกี่ยวกับ `torch.save` และ `torch.load` รวมถึง `map_location` สำหรับการ restore ข้ามอุปกรณ์ และ `weights_only` สำหรับการโหลดไฟล์ที่ไม่น่าเชื่อถือ
- บทเรียน Phase 19 lesson 46 ครอบคลุม gradient accumulation ซึ่ง checkpoint payload ของบทเรียนนี้ต้องคงอยู่ผ่านการทำงานดังกล่าว
- บทเรียน Phase 19 lesson 48 ครอบคลุม distributed wrapper ที่มีรูปแบบ state dict ซึ่งวิธีการในบทเรียนนี้รองรับอยู่
- เอกสารของ Linux kernel `fsync` เกี่ยวกับการรับประกันความคงทน (durability) ที่อยู่เบื้องหลัง atomic rename
