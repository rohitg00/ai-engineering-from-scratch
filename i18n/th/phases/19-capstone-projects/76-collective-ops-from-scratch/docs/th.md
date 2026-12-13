# การดำเนินการแบบ Collective ตั้งแต่ศูนย์ (Collective Ops From Scratch)

> การดำเนินการแบบ collective สี่รูปแบบที่ทำให้การเทรนแบบกระจายทำงานร่วมกันได้คือ allreduce, broadcast, allgather และ reduce_scatter ไพรมิทีฟอื่นทุกตัวที่เฟรมเวิร์กการเทรนมีให้ล้วนเป็นแค่ตัวห่อหุ้มของสี่ตัวนี้ เขียนสี่ตัวนี้ขึ้นมาครั้งเดียวบน `multiprocessing.Queue` mesh แล้วตรวจสอบกับ reference implementation ส่วนที่เหลือของเทรคนี้จะกลายเป็นแค่งานเชื่อมต่อระบบพื้นฐาน

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track C lessons 42-49
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน ring allreduce แบบสองรอบ (reduce-scatter ตามด้วย allgather) และพิสูจน์ว่าปริมาณการสื่อสารต่อ rank คือ 2(N-1)/N ไบต์ต่อ element
- สร้าง broadcast, allgather และ reduce_scatter บนพื้นฐานของการส่งแบบ point-to-point ผ่าน `multiprocessing.Queue`
- ตรวจสอบทุกไพรมิทีฟกับ `torch.distributed` gloo reference สำหรับ input เดียวกัน
- ป้องกันการเลือก ring หรือ tree ได้ด้วยเหตุผลเรื่องรูปร่างของคลัสเตอร์, latency ขั้นต่ำ และเพดานแบนด์วิดท์

## ปัญหา (The Problem)

การ allreduce แบบตรงไปตรงมาบน N rank จะส่ง tensor ไปยัง root N ครั้งและ broadcast กลับ N ครั้ง แบนด์วิดท์จึงสเกลเป็น $O(N)$ ต่อ rank root กลายเป็นคอขวด และขีดจำกัดขั้นต่ำของเวลาจริง (wall-clock) คือลิงก์ที่ช้าที่สุดคูณ N ring allreduce ทำให้สิ่งนี้แบนลงโดยแบ่งเป็น $2(N-1)$ chunk ขนาด $T/N$ ทำให้ไบต์ต่อ rank ลดลงเหลือ $2T(N-1)/N$ ซึ่งเข้าใกล้ $2T$ เมื่อ N เพิ่มขึ้น และไม่เคยเกินค่านั้นไม่ว่าคลัสเตอร์จะใหญ่แค่ไหน tree allreduce ชนะเมื่อ N น้อยและลิงก์มี latency สูง เพราะความลึกคือ $\log_2(N)$ hop แทนที่จะเป็น $2(N-1)$ ถ้าเลือก topology ผิดกับรูปร่างของคลัสเตอร์ GPU ที่ช้าที่สุดจะเป็นตัวกำหนดเวลาต่อ step

ทุกเฟรมเวิร์กการเทรนแบบกระจายที่คุณจะอ่านในเทรคนี้ต้องพึ่งพาไพรมิทีฟสี่ตัวนี้ PyTorch DDP ซิงก์ gradient ด้วย allreduce หนึ่งครั้งต่อ parameter bucket ZeRO shard optimizer state ด้วย reduce_scatter และ broadcast พารามิเตอร์ที่อัปเดตแล้วด้วย allgather FSDP เปลี่ยน forward เต็มรูปแบบให้เป็น allgather บวก reduce_scatter pipeline parallel ต้องใช้ broadcast สำหรับ activation ข้ามกลุ่ม stage ถ้าคุณเขียน collective ทั้งสี่ตัวไม่ได้ คุณก็จะให้เหตุผลไม่ได้ว่าทำไมการเทรนถึงค้าง ทำไม gradient mismatch ถึงโผล่ที่ rank 3 หรือทำไม pipeline bubble เพิ่มเป็นสองเท่าเมื่อคุณเปลี่ยน topology

## แนวคิด (The Concept)

```mermaid
flowchart LR
  R0[rank 0] --> Q01[(queue 0 to 1)]
  Q01 --> R1[rank 1]
  R1 --> Q12[(queue 1 to 2)]
  Q12 --> R2[rank 2]
  R2 --> Q23[(queue 2 to 3)]
  Q23 --> R3[rank 3]
  R3 --> Q30[(queue 3 to 0)]
  Q30 --> R0
```

### Ring allreduce ในสองรอบ

แบ่ง tensor เป็น N chunk ขนาดเท่ากันที่ index 0..N-1 แต่ละ rank เป็นเจ้าของ chunk ที่ index เท่ากับ rank ของตัวเอง รอบที่ 1 คือ reduce-scatter ซึ่งทำงาน N-1 step ใน step s, rank r ส่ง chunk (r - s) mod N ไปยัง rank (r + 1) mod N และรับ chunk (r - s - 1) mod N จาก rank (r - 1) mod N แล้วบวก chunk ที่รับมาเข้ากับสำเนาในเครื่องของตัวเอง หลังจาก N-1 step rank r จะเป็นเจ้าของผลรวมเต็มของ chunk r รอบที่ 2 คือ allgather ซึ่งทำงานอีก N-1 step โดยหมุน chunk ที่เสร็จแล้วไปรอบ ring จนทุก rank ถือผลรวมเต็มของทุก chunk

| Primitive | ไบต์ต่อ rank | จำนวน step | เมื่อควรใช้ |
|-----------|---------------|-------|-------------|
| Ring allreduce | 2T(N-1)/N | 2(N-1) | T ขนาดใหญ่, คลัสเตอร์ที่เป็นเนื้อเดียวกันและมีแบนด์วิดท์สูง |
| Tree allreduce | T log2(N) | 2 log2(N) | T ขนาดเล็กหรือลิงก์ที่มี latency สูง |
| Broadcast | T | tree ของ log2(N) | การ init พารามิเตอร์, การตั้งค่าแบบ scalar |
| Allgather | T(N-1)/N | N-1 | forward แบบ sharded, การ unshard ของ ZeRO |
| Reduce_scatter | T(N-1)/N | N-1 | การ shard gradient ของ ZeRO |

### Queue mesh ในฐานะตัวแทนของ NCCL

NCCL ทำงานผ่าน PCIe และ NVLink โดยมีการลดค่า (reduction) ที่ offload ไปยังฮาร์ดแวร์ บน CPU คุณไม่มีสิ่งนั้น ขอบ ring แต่ละขอบที่เป็น `multiprocessing.Queue` ให้การส่งแบบ point-to-point ที่เรียงลำดับได้ โดยมี producer หนึ่งตัวและ consumer หนึ่งตัว การลดค่าเกิดขึ้นใน user space ดังนั้นคุณต้องจ่าย overhead ของ Python แต่รูปแบบการส่งข้อมูลเหมือนกับ ring allreduce ของ NCCL ทุกประการ ให้เหตุผลเรื่องความถูกต้องบนเวอร์ชัน queue แล้วพฤติกรรมบนคลัสเตอร์จะตามมาเอง

### ตรวจสอบกับ gloo

ทุกไพรมิทีฟจะมาพร้อม unit test ที่เปรียบเทียบ output ของมันกับ `torch.distributed` ที่ init ด้วย gloo backend บน tensor เดียวกันและ world size เดียวกัน ถ้า ring allreduce ของคุณต่างจาก gloo มากกว่า float32 epsilon test จะล้มเหลว การตรวจสอบกับ reference implementation เป็นสิ่งที่ข้ามไม่ได้ ถ้าไม่มีมัน ไพรมิทีฟจะดูถูกต้องไปจนถึง step 10000 ของการเทรนจริง

```figure
ci-ring-allreduce
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` ทำสิ่งต่อไปนี้:

- คลาส `Mesh` ที่เชื่อม N instance ของ `multiprocessing.Queue` เข้าเป็น ring และเปิดเผย `send(dst, tensor)` กับ `recv(src)` ต่อ rank
- `ring_allreduce(mesh, rank, world_size, tensor)` ที่รันอัลกอริทึมสองรอบ
- `broadcast(mesh, rank, world_size, tensor, src)` บน tree แบบลอการิทึม
- `allgather(mesh, rank, world_size, tensor)` โดยใช้การหมุน N-1 ครั้ง
- `reduce_scatter(mesh, rank, world_size, tensor)` ในฐานะครึ่งแรกของ allreduce
- `_gloo_reference(op, world_size, tensor)` ที่รัน input เดียวกันผ่าน `torch.distributed` ด้วย gloo เพื่อเปรียบเทียบแบบ byte-equal

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

ผลลัพธ์: ตารางการตรวจสอบรายไพรมิทีฟที่เปรียบเทียบ output ของ queue-mesh กับ gloo ตามด้วยตัวนับไบต์ต่อ rank ที่พิสูจน์การสเกล 2T(N-1)/N

## รูปแบบการใช้งานจริงในระบบ (Production patterns in the wild)

มีรูปแบบสามอย่างที่ทำให้ไพรมิทีฟแข็งแรงพอจะปล่อยใช้งานได้

**จัดกลุ่ม gradient เป็น bucket ก่อน allreduce** โมเดลขนาด 1B พารามิเตอร์มี gradient tensor หลายหมื่นตัว การทำ allreduce หนึ่งครั้งต่อ tensor จะจ่าย latency ขั้นต่ำ N ครั้ง DDP จัดกลุ่ม gradient เป็น bucket ขนาดราว 25 MB และออก allreduce หนึ่งครั้งต่อ bucket โดย tensor เล็กๆ จะไปพร่วมกับ tensor ใหญ่ ถ้าไม่ทำ bucketing overhead ของ latency จะครอบงำ step

**ทับซ้อนการสื่อสารกับการคำนวณ** Backward คำนวณ gradient ทีละเลเยอร์ตามลำดับย้อนกลับ ทันทีที่ gradient ของเลเยอร์สุดท้ายพร้อม ให้เริ่ม allreduce ของมันขณะที่เลเยอร์ถัดไปยังคำนวณต่อ PyTorch DDP ต่อการทำงานนี้ด้วย bucket-ready hook การทับซ้อนช่วยลดเวลาการสื่อสารที่มองเห็นได้ลงครึ่งหนึ่งเมื่อเครือข่ายมีช่องว่างเหลือ

**เลือก ring หรือ tree ตามขนาดข้อความ ไม่ใช่ตามความเชื่อ** NCCL มี topology detector ที่เลือก ring สำหรับข้อความที่ใหญ่กว่าราว 1 MB และเลือก tree สำหรับที่เล็กกว่า จุดตัดคือการแลกระหว่างแบนด์วิดท์กับ latency: เหนือ 1 MB พจน์แบนด์วิดท์ 2T(N-1)/N เป็นตัวกำหนด และ ring ชนะ ต่ำกว่า 1 MB จำนวน hop log2(N) ชนะ การ hard-code topology เดียวทำให้เสียปริมาณงาน (throughput) เมื่อขนาดข้อความไม่ตรงกัน

## นำไปใช้ (Use It)

รูปแบบการใช้งานจริง:

- **PyTorch DDP.** เรียก `dist.all_reduce` กับ gradient ที่จัดเป็น bucket หลัง backward ขนาด bucket ปรับได้ ค่าเริ่มต้น 25 MB เหมาะสมสำหรับ Ethernet 100Gbit
- **DeepSpeed ZeRO.** ออก reduce_scatter เพื่อ shard gradient และ allgather เพื่อสร้างพารามิเตอร์เต็มกลับมาก่อน forward ไพรมิทีฟของบทเรียนนี้คือการเรียกที่ ZeRO ทำจริงๆ ทุกประการ
- **FSDP.** Forward เริ่มด้วย allgather เพื่อ unshard เลเยอร์ คำนวณ แล้วจึง reduce ด้วย reduce_scatter และทิ้ง unshard ไพรมิทีฟเดียวกัน แต่ตารางเวลาต่างกัน

## ส่งมอบ (Ship It)

ใช้ไพรมิทีฟของ queue-mesh ในบทเรียน 77-81 บทเรียน 77 ต่อ allreduce เข้ากับ DDP บทเรียน 78 ต่อ reduce_scatter เข้ากับ ZeRO บทเรียน 79 ย้าย activation ของ pipeline ด้วย send และ recv แบบ point-to-point ไม่ใช่ collective บทเรียน 81 รวมทั้งสี่ตัวเข้าเป็น demo end-to-end

## แบบฝึกหัด (Exercises)

1. เพิ่มตัวแปร tree allreduce และสลับระหว่าง ring กับ tree ตามขนาดข้อความ วัดจุดตัด
2. เพิ่ม `recv_timeout_ms` เพื่อให้ rank ที่ค้างแสดง deadline error แทนที่จะค้างไปตลอดกาล
3. แทนที่ `multiprocessing.Queue` ด้วย TCP socket สำหรับไพรมิทีฟทั้งสี่ ใช้เทสต์ชุดเดิม บนสายจริง
4. เพิ่ม hook การวัดแบนด์วิดท์ เพื่อให้ตัวนับไบต์ต่อ rank บันทึกลง JSONL
5. เปรียบเทียบเวลาจริงของ ring กับ tree บน 4 rank สำหรับ tensor ขนาด 1KB, 1MB และ 16MB พิสูจน์จุดตัดเชิงประจักษ์

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริงๆ |
|------|----------------|------------------------|
| Allreduce | "ผลรวมข้าม rank" | หลังการเรียก ทุก rank ถือ tensor ที่ลดค่าแล้วชุดเดียวกัน |
| Ring | "topology ที่เร็ว" | chunk ขนาด T/N จำนวน N-1 ตัวไหลวนรอบวงกลมสองครั้ง |
| Tree | "topology แบบลอการิทึม" | การลดค่าเดินตาม binary tree ความลึกคือ log2(N) hop |
| Allgather | "ต่อ shard เข้าด้วยกัน" | ทุก rank จบด้วย shard ของทุก rank อื่น |
| Reduce_scatter | "แบ่งผลรวม" | แต่ละ rank จบด้วยผลรวมของ chunk เดียวเท่านั้น |
| Bucket | "รวม tensor เล็กเข้าด้วยกัน" | รวม allreduce เล็ก N ตัวให้เป็นตัวเดียวที่ใหญ่ |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [PyTorch Distributed: การดำเนินการแบบ collective ของ NCCL](https://pytorch.org/docs/stable/distributed.html#collective-functions)
- [เปเปอร์ Horovod ring allreduce](https://arxiv.org/abs/1802.05799)
- [การเลือก topology และอัลกอริทึมของ NCCL](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/index.html)
- [Patarasuk และ Yuan, อัลกอริทึม allreduce ที่เหมาะสมที่สุดด้านแบนด์วิดท์](https://www.cs.fsu.edu/~xyuan/paper/09jpdc.pdf)
- Phase 10 บทเรียน 05 - ภาพรวมการเทรนแบบกระจาย
- Phase 19 บทเรียน 77 - DDP ที่ต่อบนไพรมิทีฟเหล่านี้
