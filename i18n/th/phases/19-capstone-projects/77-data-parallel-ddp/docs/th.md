# Data Parallel DDP ตั้งแต่ศูนย์ (Data Parallel DDP From Scratch)

> DistributedDataParallel คือ hook ที่ซ้อนอยู่บน allreduce ให้ wrap โมเดล, broadcast พารามิเตอร์เริ่มต้นจาก rank 0 เพื่อให้ทุก rank เริ่มด้วยค่าเหมือนกัน, ติดตั้ง backward hook ให้ทุกพารามิเตอร์ที่เรียก allreduce ของ gradient ส่วนที่เหลือก็คือ gradient descent ทั้งหมดของรูปแบบนี้มีประมาณ 200 บรรทัด

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track C lessons 42-49
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน wrapper รูปร่าง `DistributedDataParallel` ที่ broadcast พารามิเตอร์เริ่มต้น และ allreduce gradient หลัง backward
- สร้าง CPU rank จำนวน N ตัวด้วย `torch.multiprocessing.spawn` บน backend gloo โดยใช้ file-based rendezvous
- พิสูจน์ความถูกต้องของการ sync gradient ด้วยการเทรนโมเดลเดียวกันบนข้อมูลเดียวกันแบบ sequential และแสดงว่าพารามิเตอร์เท่ากันในทุก step
- อธิบายเหตุผลของการใช้ bucket (gradient fusion) และ overlap (ส่ง comm ระหว่าง backward) ว่าเป็นสองการเปลี่ยนแปลงที่ทำให้ DDP ที่ใช้งานได้กลายเป็น DDP ระดับ production

## ปัญหา (The Problem)

โมเดล 1 พันล้านพารามิเตอร์ที่มี activation 12 GB ไม่สามารถใส่ใน GPU สำหรับผู้บริโภคตัวเดียวได้ และต่อให้ใส่ได้ การเทรนก็ใช้เวลาเป็นสัปดาห์ Data parallel แบ่ง batch ให้ N rank โดยแต่ละ rank คำนวณ forward และ backward บนส่วนของตัวเอง และในทุก step gradient ของทุก rank จะถูกรวมกันเพื่อให้สำเนาทั้ง N ชุดยังคงเหมือนกัน gradient ที่รวมแล้วคือค่าที่ optimizer ใช้ในการ step

หากไม่มีการ sync gradient สำเนาทั้ง N ชุดจะเริ่มแยกออกจากกันภายใน step ที่ 2 โมเดลจะไม่ใช่ "โมเดลเดียวที่เทรนด้วยข้อมูลมากขึ้น" อีกต่อไป แต่กลายเป็น N โมเดลแยกกันที่บังเอิญใช้น้ำหนักเริ่มต้นร่วมกัน ถ้าการ sync gradient ทำไม่ดี (allreduce ทีละพารามิเตอร์, ไม่ overlap, ไม่ bucket) เครือข่ายจะกลายเป็นคอขวด และ GPU จะว่างรอข้อมูลวิ่งผ่านสาย ศิลปะของ DDP คือการทำให้การ sync gradient แทบไม่มีต้นทุนเมื่อเทียบกับการคำนวณ DDP มาตรฐานของ PyTorch ทำได้โดยการ bucket gradient, overlap allreduce กับ backward ของ layer ถัดไป และใช้ NCCL บน NVLink เราทำทั้งสามอย่างบน CPU ด้วย gloo ได้ และเรียนรู้บทเรียนเดียวกัน

## แนวคิด (The Concept)

```mermaid
sequenceDiagram
  participant R0 as rank 0
  participant R1 as rank 1
  participant R2 as rank 2
  participant R3 as rank 3
  R0->>R1: broadcast params
  R0->>R2: broadcast params
  R0->>R3: broadcast params
  Note over R0,R3: forward + backward on own shard
  R0->>R1: allreduce grad bucket
  R1->>R2: allreduce grad bucket
  R2->>R3: allreduce grad bucket
  R3->>R0: allreduce grad bucket
  Note over R0,R3: optimizer.step on identical grads
```

### การดำเนินการสามอย่างที่ DDP ต้องการ

| ขั้นตอน | Collective | เหตุผล |
|-------|-----------|-----|
| เริ่มต้น | broadcast จาก rank 0 | ทุก rank เริ่มด้วยพารามิเตอร์เดียวกัน |
| หลัง backward | allreduce ของ grad แต่ละตัว | mean gradient คือค่าที่ optimizer ใช้ในการ step |
| บางครั้ง | broadcast ของ buffer | ค่า running stats ของ batchnorm ยังคงซิงก์กัน |

### ทำไมต้องใช้ mean แทน sum

Allreduce-SUM หารด้วย world_size จะได้ mean gradient mean ไม่ขึ้นกับ world_size: learning rate ที่ปรับจูนที่ rank เดียวจะใช้ได้กับ rank สี่ตัว เพราะขนาดของ gradient ต่อ step ไม่เปลี่ยน ถ้า Allreduce-SUM โดยไม่หาร คุณจะต้องปรับ learning rate ใหม่ทุกครั้งที่เปลี่ยนขนาดคลัสเตอร์ DDP ทำการ wrap SUM แล้วหาร ให้ทำแบบเดียวกันในบทเรียนนี้

### ทำไมต้อง bucket gradient

Transformer มี parameter tensor หลายพันตัว การเรียก allreduce หนึ่งครั้งต่อ tensor ต้องจ่าย latency ขั้นต่ำของ gloo หลายพันครั้ง DDP จัดกลุ่ม gradient เป็น bucket ขนาดประมาณ 25 MB และเรียก allreduce หนึ่งครั้งต่อ bucket ปริมาณไบต์รวมที่ส่งผ่านสายเท่าเดิม แต่ latency ถูกเฉลี่ยไปบน bucket สำหรับโมเดลเล็กของบทเรียน เราจะรวมทุกอย่างไว้ใน bucket เดียว โครงสร้างนี้คือสิ่งที่จะนำไปใช้ต่อได้

### ทำไมต้องกำหนด seed

ทุก rank ต้องเรียก `torch.manual_seed(seed + rank)` สำหรับการสับข้อมูล แต่ต้องเรียก `torch.manual_seed(seed)` สำหรับการกำหนดค่าพารามิเตอร์เริ่มต้น seed เดียวกันสำหรับการสับข้อมูลหมายความว่าทุก rank จะเห็นลำดับ batch เดียวกัน (ซึ่งทำลายจุดประสงค์ของ data parallel) สำหรับพารามิเตอร์ การ broadcast จาก rank 0 ตอนสร้างคือสิ่งที่ทำให้สำเนาเหมือนกัน และมันจะเขียนทับค่าที่แต่ละ rank กำหนดไว้เอง seed การ init ที่ใช้ร่วมกันคือตัวสำรอง: ถ้าข้ามการ broadcast หรือการ broadcast ทำงานผิด การ init ที่ขึ้นกับ rank จะทำให้แต่ละสำเนามีน้ำหนักเริ่มต้นต่างกัน และการ sync gradient เพียงอย่างเดียวจะไม่ดึงให้กลับมาเหมือนกันได้ ให้ seed pattern ถูกต้อง ไม่เช่นนั้นการทดสอบความเท่ากันของพารามิเตอร์จะล้มเหลวตั้งแต่ step 1

```figure
ci-ddp-grad-sync
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `MiniMLP`: MLP สามชั้นที่เล็กพอจะ converge ได้ในไม่กี่วินาที แต่ใหญ่พอที่จะเผยให้เห็นการเชื่อมต่อ
- `DistributedDataParallel(model, world_size)`: broadcast พารามิเตอร์ตอนสร้าง และคืน wrapper ที่ `sync_grads` หาร gradient ที่ allreduce-SUM ไว้แล้วด้วย world_size
- `worker(rank, world_size, ...)`: loop การเทรนเต็มรูปแบบพร้อม `torch.distributed` init บน gloo, forward, backward, sync, step
- `_reference_single_process_loop(...)`: เทรนโมเดลเดียวกันบนข้อมูลเดียวกันแบบ sequential บน rank เดียว ใช้ในการทดสอบความเท่ากันของพารามิเตอร์แบบ byte ต่อ byte หลังแต่ละ step

รันด้วย:

```bash
python3 code/main.py
```

Output: ตารางการเทรนรายสเต็ปที่เปรียบเทียบ loss และ parameter checksum ของโปรเซสเดียวกับการรัน DDP บน 4 rank สองเส้นทางให้ loss curve ที่เหมือนกันจนถึง float epsilon ซึ่งพิสูจน์ว่าการ sync gradient ถูกต้อง

## รูปแบบ production ในโลกจริง (Production patterns in the wild)

มีสามรูปแบบที่ทำให้ DDP แข็งแรงพอจะส่งขึ้น production

**หา unused parameter** บาง forward path ข้ามพารามิเตอร์แบบมีเงื่อนไข (early exit, mixture-of-experts router) พารามิเตอร์ที่ถูกข้ามจะไม่มี gradient แต่ hook ของ bucket-ready ของ DDP ยังรอพวกมันอยู่ และ allreduce จะ deadlock `find_unused_parameters=True` บอกให้ DDP ตรวจดูว่าพารามิเตอร์ตัวไหนได้รับ gradient ก่อนทำการ reduce ต้นทุนคือการเดิน graph ทุก step ดังนั้นให้ปิดไว้ เว้นแต่ forward ของคุณมี branch

**การ optimize กราฟแบบ static** เมื่อ forward เสถียรข้ามแต่ละ step `static_graph=True` ช่วยให้ DDP คำนวณตาราง bucket ล่วงหน้าได้ การ optimize นี้สำคัญในระดับ scale: การคำนวณล่วงหน้าช่วยประหยัดไม่กี่มิลลิวินาทีต่อ step ซึ่งสะสมเป็นจำนวนมากเมื่อทำ 10000 step

**การ accumulate gradient ต้องระมัดระวัง** การสะสม gradient ข้าม K microbatch โดยไม่ sync ทุก microbatch ให้ throughput เพิ่มขึ้น 10 เท่า DDP มี `no_sync()` เป็น context manager ที่หยุด allreduce หลัง backward ถ้าลืมใช้ manager คุณจะ allreduce K ครั้งโดยเปล่าประโยชน์ และ throughput จะตกลงถึงระดับต่ำสุด

## การใช้งาน (Use It)

รูปแบบ production:

- **PyTorch DDP** การ implement มาตรฐาน `torch.nn.parallel.DistributedDataParallel(model)` เชื่อมต่อ bucketing, overlap และ no_sync context
- **HuggingFace Accelerate** เพิ่ม launcher ที่จัดการ env var ของ `torchrun` และการ wrap โมเดล ใช้ DDP ตัวเดียวกันเบื้องหลัง
- **Megatron-LM data parallel** รวม DDP กับ tensor parallel สำหรับโมเดลขนาดใหญ่ ส่วน data-parallel เป็นรูปแบบ allreduce-after-backward เดียวกัน

## นำไปใช้จริง (Ship It)

Lesson 78 (ZeRO sharding) แทนที่ allreduce ทีละพารามิเตอร์ด้วย reduce_scatter เพื่อให้แต่ละ rank เก็บเฉพาะ shard ของ optimizer state ของตัวเอง Lesson 81 ประกอบ DDP เข้ากับ ZeRO เป็นเดโมแบบ end-to-end

## แบบฝึกหัด (Exercises)

1. เพิ่ม gradient bucket ที่กำหนดขนาดได้ และวัดความเร็วที่เพิ่มขึ้นเทียบกับการเรียก allreduce หนึ่งครั้งต่อพารามิเตอร์บนโมเดลที่ลึกกว่า
2. เขียน `no_sync()` เป็น context manager และตรวจสอบว่าการ accumulate gradient ตรงกับ baseline ของโปรเซสเดียวข้าม K microbatch
3. เพิ่มโหมด `find_unused_parameters` ที่ forward บางครั้งข้ามหนึ่งใน layer ของ MLP ถ้าไม่ใช้ flag การรันควร deadlock
4. แทน gloo ด้วยการ sync แบบ `torch.distributed.barrier()` เท่านั้น เพื่อรู้สึกถึงความแตกต่างระหว่างการ sync แบบ allreduce กับแบบ barrier
5. วัดโอเวอร์เฮดของการ sync gradient เป็นเศษส่วนของเวลาต่อ step สำหรับ batch size 1, 16, 256 และอธิบายการ scale

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| DDP | "Data parallel" | Wrapper ที่ broadcast พารามิเตอร์และ allreduce gradient ในทุก step |
| Bucket | "Fuse grads" | จัดกลุ่ม allreduce ขนาดเล็ก N ตัวให้เป็นการเรียกเดียวขนาดใหญ่ |
| Overlap | "Hide comm" | เริ่ม allreduce ขณะที่ layer ถัดไปยังคำนวณ backward อยู่ |
| no_sync | "Accumulate" | ข้าม allreduce หลัง backward สำหรับการ accumulate gradient |
| find_unused | "Branchy forward" | ตรวจหาพารามิเตอร์ที่ไม่มี gradient ก่อนการ reduce |

## อ่านเพิ่มเติม (Further Reading)

- [เอกสาร PyTorch DistributedDataParallel](https://pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html)
- [บทแนะนำ PyTorch DDP internals](https://pytorch.org/tutorials/intermediate/ddp_tutorial.html)
- [Li et al, PyTorch Distributed: Experiences on Accelerating Data Parallel Training](https://arxiv.org/abs/2006.15704)
- Phase 19 Lesson 76 - collectives ที่ DDP สร้างอยู่บน
- Phase 19 Lesson 78 - ZeRO sharding แทนที่ allreduce ทีละพารามิเตอร์ด้วย reduce_scatter
