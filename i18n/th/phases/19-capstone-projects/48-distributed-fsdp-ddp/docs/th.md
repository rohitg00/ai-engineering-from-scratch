# Distributed Data Parallel และ FSDP ตั้งแต่ศูนย์ (Distributed Data Parallel and FSDP from Scratch)

> การเทรนแบบหลาย rank ประกอบด้วย collective สองตัวและกฎหนึ่งข้อ: broadcast พารามิเตอร์ตอนเริ่มต้น หาค่าเฉลี่ยของ gradient หลัง backward และไม่ปล่อยให้ rank ต่าง ๆ เห็นไม่ตรงกันว่าอยู่ step ไหน

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 42 to 45
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เปิดใช้ process group ข้าม N rank ด้วย backend `gloo` โดยไม่ต้องใช้ฮาร์ดแวร์พิเศษ
- เขียน DDP wrapper ขั้นต่ำที่ broadcast พารามิเตอร์ตอนสร้าง และ all-reduce gradient หลัง backward
- พิสูจน์ว่าผลของ all-reduce ของ gradient ราย rank ตรงกับ gradient ของ single process ที่รับ input ที่ต่อกันแล้ว
- ร่างภาพของการแบ่ง parameter ใน FSDP: แต่ละ rank เก็บเพียงส่วนหนึ่ง tensor เต็มจะถูกรวบรวมก่อน forward pass และทิ้งไปหลังจากนั้น

## ปัญหา (The Problem)

โมเดลพอดีกับอุปกรณ์เครื่องเดียว แต่ dataset ไม่พอดี เป้าหมายด้านการ optimize คือได้ตัวอย่างต่อวินาทีจริง (wallclock) เป็น N เท่า ตัวเลือกแรกคือ data parallel: แต่ละ rank รันโมเดลเดียวกันกับคนละส่วนของ batch แล้วหาค่าเฉลี่ยของ gradient ก่อน optimizer step ตัวเลือกที่สองคือ FSDP: โมเดลก็ไม่พอดีกับอุปกรณ์เครื่องเดียวเช่นกัน ดังนั้นแต่ละ rank จะเก็บเพียงเศษหนึ่งของ parameter ทุกตัว และสร้าง tensor เต็มขึ้นมาใหม่ทีละ layer ระหว่าง forward pass

ปัญหาที่เจอจริงคืองานบัญชีที่ต้องดูแล ถ้า parameter เริ่มเพี้ยนกันระหว่าง rank การรันนั้นจะเสียหายโดยที่ไม่มีใครรู้ ถ้าหาค่าเฉลี่ยของ gradient แต่ไม่หาค่าเฉลี่ยของ loss แดชบอร์ดก็จะแสดงผลผิด ถ้า collective backend ตกลงกันเรื่องโทโพโลยีไม่ได้ การรันจะค้างไปเรื่อย ๆ ทางแก้คือเขียน collective ด้วยมือครั้งเดียวและอย่าเชื่อ wrapper ที่คุณทำซ้ำเองไม่ได้

บทเรียนนี้รันบน CPU ไม่ได้สมมติว่ามี CUDA backend `gloo` มาพร้อมกับ PyTorch build ทุกตัวและรองรับ worker `torch.multiprocessing` ตัว โค้ดเดียวกันสลับไปใช้ `nccl` บนโหนดที่มีหลาย GPU ได้โดยไม่ต้องเปลี่ยนโครงสร้าง

## แนวคิด (The Concept)

```mermaid
flowchart TB
  init[rank 0 process] --> seed[seed model on rank 0]
  init --> spawn[spawn ranks 1..N-1]
  spawn --> pg[init_process_group: backend, world_size, master_addr, master_port]
  pg --> bcast[broadcast model parameters from rank 0]
  bcast --> loop[training loop per rank]
  loop --> shard[each rank: own slice of the batch]
  shard --> fwd[forward + backward locally]
  fwd --> ar[all_reduce gradients, divide by world_size]
  ar --> step[optimizer.step on every rank with the same gradient]
  step --> loop
```

### Collective สองตัวที่สำคัญ

| Collective | สิ่งที่ทำ | ใช้เมื่อ |
|------------|--------------|------|
| `broadcast` | คัดลอก tensor จาก rank หนึ่งไปยังทุก rank อื่น | Parameter init, scheduler state, การ sync แบบหนึ่งไปทุกตัว |
| `all_reduce` | รวม (หรือหาค่าเฉลี่ย หรือค่าสูงสุด) tensor ข้ามทุก rank ทุก rank ได้ผลลัพธ์เดียวกัน | หาค่าเฉลี่ยของ gradient หลัง backward |
| `all_gather` | แต่ละ rank ส่ง tensor เข้ามา ทุก rank ได้ผลเป็นการต่อกันของทั้งหมด | รวบรวม logits, unshard parameter ของ FSDP |

สัญญาของ DDP คือ `broadcast` ตอนสร้าง และ `all_reduce` หลัง backward ส่วนภาพร่างของ FSDP เพิ่ม `all_gather` ก่อน forward pass ของแต่ละ layer

### การหาค่าเฉลี่ยของ gradient ให้ตรงกับ gradient แบบ single-process

โมเดลที่เทรนบน batch ขนาด B ข้าม N rank ต้องให้ gradient เดียวกับ single process ที่เทรนบน batch ขนาด N*B หัวใจคือการรวม gradient ราย rank แล้วหารด้วย N จะได้ gradient ของ loss เฉลี่ย ซึ่งตรงกับผลที่ cross entropy แบบ mean reduction จะให้กับ batch เต็ม โค้ดของบทเรียนยืนยันเรื่องนี้ด้วย `max-abs-diff < 1e-3` ระหว่าง gradient จาก all-reduce แบบ manual กับ gradient อ้างอิงจาก single process

### ภาพร่างของ FSDP

```mermaid
flowchart LR
  param[full parameter] --> split[split into N equal flat shards]
  split --> r0[rank 0 holds shard 0]
  split --> r1[rank 1 holds shard 1]
  split --> rN[rank N-1 holds shard N-1]
  r0 --> gather[all_gather before forward]
  r1 --> gather
  rN --> gather
  gather --> full[full tensor on every rank]
  full --> fwd[forward through this layer]
  fwd --> drop[drop full tensor, keep only the shard]
```

ข้อดีด้านหน่วยความจำนั้นชัดเจน: หน่วยความจำของ parameter ต่อ rank ลดลงเหลือ 1/N ค่าใช้จ่ายคือการ gather ซึ่งต้องจ่ายทุก forward pass FSDP ระดับ production ซ้อนการ gather ไว้กับการคำนวณของ layer ก่อนหน้า ทำให้เวลาจริง (wallclock) ที่เสียไปน้อยกว่าที่การคำนวณแบบไร้เดียงสาจะทำนาย บทเรียนนี้ทำ round-trip กับทุก parameter และยืนยันว่าการสร้างขึ้นใหม่ได้ผลเท่ากับต้นฉบับทุกบิต

### CPU และ backend gloo

CUDA คือเป้าหมายใน production แต่เส้นทางโค้ดเดียวกันก็มีอยู่บน CPU `gloo` คือ collective backend สำหรับ CPU ซึ่งช้ากว่า `nccl` บน GPU หลายระดับ แต่ API เหมือนกันทุกประการ process group ของบทเรียนถูก initialize ด้วย `backend="gloo"` และ rank ถูก spawn ด้วย `torch.multiprocessing` แทน `torchrun` ทั้งสองจบที่การเรียก `torch.distributed` ชุดเดียวกัน บนโหนดที่มีหลาย GPU สิ่งที่เปลี่ยนมีเพียง `backend="nccl"`, device tensor และ `torchrun` ที่ใช้เปิดการรัน

```figure
cg-allreduce-ring
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` คือ artifact ที่รันได้

### ขั้นที่ 1: เปิดใช้ process group

```python
os.environ["MASTER_ADDR"] = "127.0.0.1"
os.environ["MASTER_PORT"] = str(port)
dist.init_process_group(backend="gloo", rank=rank, world_size=world_size)
```

`MASTER_ADDR` และ `MASTER_PORT` คือจุดนัดพบ: ทุก rank เชื่อมต่อไปยังพอร์ตเดียวกันบน host เดียวกัน บทเรียนเลือกพอร์ตว่างด้วยเทคนิค bind-and-close เพื่อเลี่ยงการชนกันเมื่อหลายการรันใช้เครื่องเดียวกัน

### ขั้นที่ 2: broadcast ตอนสร้าง

`MinimalDDP.__init__` วนผ่านทุก parameter และ buffer แล้วเรียก `dist.broadcast(tensor, src=0)` ค่าของ rank 0 จะกลายเป็น init มาตรฐาน ถ้าไม่ทำขั้นนี้ แต่ละ rank จะ initialize ด้วย seed ของตัวเอง และ rank จะเริ่มเพี้ยนกันตั้งแต่ step แรก

### ขั้นที่ 3: all-reduce gradient หลัง backward

```python
def all_reduce_grads_(module, world_size):
    for p in module.parameters():
        if p.grad is None:
            p.grad = torch.zeros_like(p.data)
        dist.all_reduce(p.grad.data, op=dist.ReduceOp.SUM)
        p.grad.data.div_(world_size)
```

ทุก rank จะได้ gradient เฉลี่ยเดียวกัน ตอนนี้ optimizer step เป็นฟังก์ชันของ input เดียวกันบนทุก rank ซึ่งเป็นเหตุผลที่ parameter ยังคง sync กันตลอดการรัน

### ขั้นที่ 4: พิสูจน์ความเทียบเท่า

`manual_all_reduce_matches_single_process` สร้างโมเดลเดียวกันบน rank 0 แล้วเปรียบเทียบ gradient หลัง all-reduce กับ gradient ที่ single process จะคำนวณจาก input ที่ต่อกันแล้ว ค่า max-abs-diff อยู่ราว 1e-8

### ขั้นที่ 5: รอบไป-กลับของ FSDP

`fsdp_round_trip_sketch` แฟลต parameter แต่ละตัว ปรับขนาดให้เป็นจำนวนเท่าของ `world_size` แบ่งส่วน all-gather แล้วตัด padding ออก การสร้างขึ้นใหม่ของทุก rank เท่ากับต้นฉบับ นี่คือขั้น unshard ส่วนขั้นย้อนกลับ (re-shard หลัง forward) คือการตัด slice จาก tensor ที่ gather มาแล้วเพียงหนึ่งส่วน

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

world size เริ่มต้นคือ 2 โปรเซส CPU สองตัวถูก spawn คุยกันผ่าน `gloo` แล้วจบด้วย exit code 0 ผลลัพธ์ `outputs/ddp-demo.json` แสดงผลรวมของ parameter ราย rank norm ของ gradient หลัง all-reduce ผลของ FSDP round-trip และค่าความต่างระหว่าง gradient แบบ manual กับอ้างอิง

## การนำไปใช้ (Use It)

stack สำหรับการเทรนใน production เรียกใช้ primitive ชุดเดียวกันนี้ PyTorch `DistributedDataParallel` เพิ่ม: gradient hook หลัง backward ที่ซ้อน all-reduce ไว้กับ backward, all-reduce แบบ bucket ที่รวม gradient เล็ก ๆ หลายตัวเข้าเป็น collective เดียว และ context `no_sync` ที่บทเรียนที่ 46 ใช้

FSDP ของ PyTorch เพิ่ม: มุมมอง flat parameter ต่อ layer เพื่อให้แต่ละ rank เก็บ buffer ต่อเนื่องหนึ่งก้อน การซ้อน unshard ของ layer ถัดไปไว้กับการคำนวณของ layer ปัจจุบัน และตัวเลือก CPU offload สำหรับ shard

รูปแบบโดยรวมยังเหมือนเดิม: broadcast ตอนเริ่มต้น reduce หลัง backward และแบ่ง parameter เมื่อมันไม่พอดีอีกต่อไป

## การส่งมอบ (Ship It)

`outputs/skill-distributed-fsdp-ddp.md` มีสูตรสำหรับสคริปต์เทรนใหม่: เปิด process group ด้วย `gloo` สำหรับ CPU และ `nccl` สำหรับ GPU ห่อโมเดลด้วย DDP shell ที่ broadcast ตอนสร้างและ reduce หลัง backward และแบ่ง parameter ได้ตามต้องการด้วยรูปแบบ all_gather จากภาพร่างของ FSDP

## แบบฝึกหัด (Exercises)

1. รันด้วย `--world-size 4` แล้วยืนยันว่าการกระจายของ param ต่ำกว่า 1e-3 ตลอดการรัน
2. แทนที่การหาค่าเฉลี่ยแบบ manual ด้วย `dist.all_reduce(op=dist.ReduceOp.AVG)` แล้วจับเวลาความต่าง
3. เพิ่ม post-backward hook ใน DDP wrapper เพื่อให้ all-reduce ซ้อนกับส่วนที่เหลือของ backward วัดการปรับปรุงของเวลาจริง (wallclock)
4. เขียนขั้น re-shard ของ FSDP: หลัง forward pass ให้แทนที่ tensor เต็มด้วย local shard อีกครั้ง ยืนยันว่าหน่วยความจำต่อ rank ลดลง
5. เปลี่ยน backend เป็น `nccl` บนเครื่องที่มี CUDA จดไว้ว่า environment variable ตัวไหนเปลี่ยน และตัวไหนยังเหมือนเดิม

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Backend | "gloo หรือ nccl" | ไลบรารีที่ implement collective op; gloo คือ CPU, nccl คือ GPU |
| World size | "จำนวน rank ทั้งหมด" | จำนวนโปรเซสใน group; group คือหน่วยที่ collective ทำงานด้วย |
| Rank | "รหัส worker" | ตัวระบุโปรเซสภายใน group นับจากศูนย์ |
| All-reduce | "รวม grad" | รวม tensor ข้ามทุก rank ทุก rank ได้ผลลัพธ์เดียวกัน |
| Unshard | "รวบรวม params" | สร้าง tensor เต็มขึ้นใหม่จาก slice ของแต่ละ rank ผ่าน all_gather |

## อ่านเพิ่มเติม (Further Reading)

- เอกสาร PyTorch `torch.distributed` เกี่ยวกับความหมายของ collective ที่บทเรียนนี้อาศัย
- รายการ collective ของไลบรารี `gloo` ที่มีรูปแบบเหมือนกับ primitive ของ `nccl` ที่ทำงานบน CUDA
- เฟส 19 บทเรียนที่ 46 สำหรับรูปแบบ gradient accumulation ที่ห่อ all-reduce ของ DDP ไว้ใน `no_sync`
- เฟส 19 บทเรียนที่ 47 สำหรับโครงสร้าง checkpoint ที่รอดจากการรัน DDP และ FSDP
- เอกสาร PyTorch FSDP สำหรับการ implement ระดับ production ของการแบ่ง parameter ที่ร่างไว้ที่นี่
