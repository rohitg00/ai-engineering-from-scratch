# การแบ่งส่วน optimiser state ของ ZeRO (ZeRO Optimizer State Sharding)

> Adam เก็บ moment estimate สองค่าต่อ parameter ทั้งคู่เป็น float32 โมเดล 7B parameter จึงใช้ optimiser state ถึง 56 GB ZeRO stage 1 แบ่ง optimiser state นี้ไปยัง N rank โดยแต่ละ rank ถือ optimiser 1/N ของทั้งหมด หลังจากทำ local step เสร็จ parameter shard ที่อัปเดตแล้วจะ broadcast กลับไป ทุก rank สร้างโมเดลเต็มขึ้นมาใหม่ และ step ถัดไปก็เริ่มได้ ประโยชน์คือหน่วยความจำของ allocation ที่ใหญ่ที่สุดใน training stack ลดลงเชิงเส้น

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track C lessons 42-49
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แบ่ง optimiser state (first moment, second moment, fp32 master copy) ไปยัง N rank เพื่อให้แต่ละ rank ถือ 1/N
- ใช้ reduce_scatter เพื่อส่งผลรวม gradient ของ shard ให้แต่ละ rank เฉพาะ shard ของตัวเอง จากนั้นใช้ allgather เพื่อ broadcast parameter shard ที่อัปเดตแล้วกลับไป
- คำนวณตารางการประหยัดหน่วยความจำของ stage 1, stage 2, stage 3 เทียบกับ vanilla DDP
- อธิบายเหตุผลในการเลือก stage 1 หรือ stage 2 หรือ stage 3 จากขนาดโมเดลและงบ bandwidth

## ปัญหา (The Problem)

Vanilla DDP ทำสำเนาทุกอย่าง ทั้ง parameter, gradient และ optimiser state มีอยู่ครบบนทุก rank สำหรับโมเดล 7B parameter ใน fp16 หมายความว่าแต่ละ rank ใช้ parameter 14 GB, gradient 14 GB และ optimiser state 56 GB (คือ Adam moment แบบ float32 สองค่า) การเทรนแบบ mixed-precision ยังเพิ่ม master copy ของน้ำหนักแบบ float32 อีก 28 GB ด้วย optimiser state เป็นส่วนที่ใหญ่ที่สุดและแบ่งได้ง่ายที่สุด เพราะถูกใช้เฉพาะตอนทำ step ไม่ได้ใช้ระหว่าง forward หรือ backward

ZeRO stage 1 แบ่ง optimiser state แต่ละ rank ถือ Adam moment 1/N หลังจาก backward แทนที่จะ allreduce gradient ทั้งก้อนแล้วค่อย step แบบ local ZeRO ใช้ reduce_scatter เพื่อให้แต่ละ rank ได้รับเฉพาะผลรวม gradient ของ shard ตัวเอง จากนั้น rank จะใช้ optimiser step กับ shard ของ master parameter จากนั้น parameter shard ที่อัปเดตแล้วจะถูก allgather กลับ เพื่อให้ทุก rank มีโมเดลเต็มสำหรับ forward ถัดไป หน่วยความจำของ optimiser ลดลง N เท่า traffic ที่วิ่งบน wire ต่อ step เท่ากับ DDP คือ reduce_scatter หนึ่งครั้งบวก allgather หนึ่งครั้ง ซึ่งเทียบเท่า allreduce หนึ่งครั้งในแง่ bandwidth ได้หน่วยความจำมาโดยไม่เสีย throughput

## แนวคิด (The Concept)

```mermaid
flowchart TD
  A[forward + backward on full model] --> B[grads complete on every rank]
  B --> C[reduce_scatter grads]
  C --> D[rank r holds summed grad shard r]
  D --> E[Adam step on shard r using local optimiser state]
  E --> F[updated param shard r]
  F --> G[allgather param shards]
  G --> H[next forward sees full model again]
```

### ระดับของ ZeRO

| ระดับ | สิ่งที่ถูกแบ่ง | หน่วยความจำต่อ rank | Comm ต่อ step |
|-------|----------------|------------------|---------------|
| DDP | ไม่มี | params + grads + optim | allreduce 1 ครั้ง |
| ZeRO-1 | optimiser state | params + grads + optim/N | reduce_scatter 1 ครั้ง + allgather 1 ครั้ง |
| ZeRO-2 | optim + grads | params + grads/N + optim/N | reduce_scatter 1 ครั้ง + allgather 1 ครั้ง |
| ZeRO-3 | optim + grads + params | params/N + grads/N + optim/N | allgather 1 ครั้งต่อ layer + reduce_scatter 1 ครั้งต่อ layer |

Stage 1 คือจุดที่ได้ประโยชน์โดยเสียต้นทุนน้อยที่สุด เพราะ optimiser state กินงบหน่วยความจำส่วนใหญ่ Stage 2 ต้องมี logic สำหรับสะสม gradient shard เพิ่ม แต่ bandwidth เท่าเดิม Stage 3 (FSDP) ต้องจ่าย comm ระดับ layer ใน forward และ backward ทุกครั้ง แลกกับการลดหน่วยความจำของ parameter shard บทเรียนนี้เขียน stage 1 ให้ครบทุกส่วน

### การคำนวณหน่วยความจำ ตัวเลขจริง

สำหรับโมเดลที่มี P parameter และเทรนด้วย Adam แบบ mixed precision:

| ส่วนประกอบ | Vanilla | ZeRO-1 | เหตุผล |
|------|---------|--------|-----|
| fp16 params | 2P bytes | 2P bytes | ต้องใช้ใน forward |
| fp16 grads | 2P bytes | 2P bytes | ต้องใช้ใน backward |
| fp32 master copy | 4P bytes | 4P/N bytes | มีแค่ optimiser ที่ใช้ |
| fp32 first moment | 4P bytes | 4P/N bytes | มีแค่ optimiser ที่ใช้ |
| fp32 second moment | 4P bytes | 4P/N bytes | มีแค่ optimiser ที่ใช้ |
| รวม | 16P bytes | 4P + 12P/N bytes |   |

ที่ N=8: vanilla 16P, ZeRO-1 5.5P ลดลง 65% ที่ N=64: vanilla 16P, ZeRO-1 4.19P ลดลง 74%

### ทำไม reduce_scatter ดีกว่า allreduce แล้วค่อย shard

Allreduce ให้ทุก rank ได้ gradient ผลรวมทั้งก้อน ถ้า rank r ต้องการแค่ shard ของตัวเอง ส่วน (N-1)/N ของ gradient ที่ถูก reduce แล้วก็สูญเปล่าบน rank r Reduce_scatter ส่งเฉพาะ shard ที่แต่ละ rank เป็นเจ้าของพอดี จำนวนไบต์ต่อ rank เท่ากับ allreduce (เพราะ allreduce คือ reduce_scatter บวก allgather) แต่ครึ่งหลังถูกแทนที่ด้วย allgather ของ parameter shard ในภายหลัง ดังนั้น wire traffic รวมเท่ากับ DDP ส่วนหน่วยความจำถูกหารลง

```figure
cd-zero-shard
```

## ลงมือสร้าง (Build It)

`code/main.py` มีส่วนประกอบดังนี้

- `flatten_params(module)` และ `unflatten_into(module, flat)` ที่รวม parameter ของโมเดลเข้าเป็น tensor ก้อนเดียวแบบต่อเนื่อง และแยกกลับ โครงสร้างแบบ flat นี้ทำให้การแบ่งตาม rank เป็นแค่การ slice ธรรมดา
- `ZeroOptimizer(model, world_size, rank, lr)` ที่ถือ shard ของ master copy และ Adam moment ของ rank นั้น
- `step()` ที่รัน reduce_scatter กับ gradient แบบ flat ใช้ Adam กับ shard ของ rank แล้ว allgather parameter ที่อัปเดตแล้วกลับไป
- เดโมที่เทรน MLP 3 layer เป็นเวลา 20 step และพิมพ์งบหน่วยความจำต่อ step ควบคู่กับ baseline ของ vanilla DDP

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

ผลลัพธ์: loss ต่อ step และตารางหน่วยความจำที่แสดงว่า ZeRO-1 ถือ optimiser state 1/N บนแต่ละ rank เทียบกับ DDP ที่ถือสำเนาเต็ม

## รูปแบบการใช้งานจริงในโปรดักชัน (Production patterns in the wild)

มีสามรูปแบบที่ทำให้ ZeRO พร้อมใช้งานจริง

**การ checkpoint แบบ sharded สำคัญมาก** optimiser state ของ ZeRO-1 ถูกแบ่งไปตาม rank ต่าง ๆ ดังนั้น checkpoint ต้องบันทึกว่า rank ไหนเป็นเจ้าของอะไร บทเรียนที่ 80 สร้าง manifest ของ sharded checkpoint ที่ทำให้ ZeRO run กลับมาทำงานต่อได้บน world size เดิม ถ้าไม่มี state ที่บันทึกไว้จะอ่านไม่ได้ตอน restart

**Mixed precision คือหัวใจ** ZeRO เป็นเทคนิค mixed-precision และสิ่งที่ถูกแบ่งคือ fp32 master copy ถ้ารัน ZeRO โดยไม่ใช้ mixed precision จะต้องจ่ายต้นทุนหน่วยความจำของ fp32 master โดยไม่ได้ประโยชน์ของ forward แบบ fp16 ที่ควรจะได้มา การรันโปรดักชันจึงใช้ ZeRO คู่กับ autocast หรือ bf16 weight เสมอ

**Stage 1 คือประโยชน์ที่แทบไม่เสียอะไร** comm เท่ากับ DDP ในแง่ bandwidth การประหยัดหน่วยความจำเป็นเชิงเส้นตาม N ต้นทุนเดียวคือการจัดการ bookkeeping ของ optimiser shard โปรดักชัน stack มักตั้งค่าเริ่มต้นเป็น stage 1 เว้นแต่หน่วยความจำของ gradient หรือ parameter ก็เป็นปัญหาด้วย Stage 2 แบ่ง gradient โดยไม่เพิ่ม bandwidth มีเพียง stage 3 เท่านั้นที่แบ่ง parameter เอง และแลกมาด้วย comm ระดับ layer

## การใช้งาน (Use It)

รูปแบบการใช้งานจริง:

- **DeepSpeed ZeRO** คือ implementation อ้างอิง `deepspeed_config.json` เลือก stage 1/2/3 และขนาด partition
- **PyTorch FSDP** คือเวอร์ชันที่เป็น native ของ PyTorch `ShardingStrategy.SHARD_GRAD_OP` คือ ZeRO-2 และ `FULL_SHARD` คือ ZeRO-3
- **HuggingFace Accelerate** ห่อทั้ง DeepSpeed และ FSDP ไว้ใต้ config เดียวกัน

## นำไปใช้จริง (Ship It)

บทเรียนที่ 79 (pipeline parallel) คือแกนการแบ่งส่วนอีกแกนที่ตั้งฉากกัน แทนที่จะแบ่ง optimiser state ของโมเดลเดียวกัน pipeline จะแบ่ง layer ไปยัง rank ต่าง ๆ บทเรียนที่ 81 นำ DDP + ZeRO มาประกอบกันในเดโม end-to-end

## แบบฝึกหัด (Exercises)

1. ขยายไปเป็น ZeRO-2 โดยแบ่ง gradient: แต่ละ rank เก็บ gradient เฉพาะ shard ของตัวเอง ทำได้โดยตั้งค่าส่วนที่ไม่ใช่ shard ให้เป็นศูนย์หลังจาก backward
2. เพิ่ม memory profiler ที่พิมพ์การใช้ไบต์ fp32 จริงบน rank 0 เทียบกับค่าที่คาดจากสูตร
3. วัดเวลา wall-clock ต่อ step ของ vanilla DDP กับ ZeRO-1 และแยกเป็น forward, backward, comm
4. เขียน gradient clipping ภายใต้ ZeRO-1: L2 norm ต้องคำนวณข้ามทุก shard ผ่านการ allreduce ของ norm ยกกำลังสองในเครื่องแต่ละตัว
5. เขียน "naive ZeRO" ที่ใช้ allreduce แทน reduce_scatter วัดความต่างของเวลาบน wire และอธิบายการเลือก reduce_scatter ด้วยตัวเลข

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| ZeRO-1 | "แบ่ง optimiser" | แต่ละ rank ถือ fp32 master + Adam moment 1/N |
| ZeRO-2 | "แบ่ง grads ด้วย" | แต่ละ rank ทิ้ง gradient ที่ไม่ใช่ shard หลังจาก reduce_scatter ด้วย |
| ZeRO-3 | "แบ่ง params" | แต่ละ rank ถือ fp16 params 1/N และ allgather ทุก layer ใน forward |
| Master copy | "น้ำหนัก fp32" | สำเนา parameter ความแม่นยำสูงที่ optimiser ใช้อัปเดต |
| Reduce_scatter | "แบ่งผลรวม" | ส่งผลรวม gradient ของ shard ให้แต่ละ rank เฉพาะ shard ของตัวเอง |

## อ่านเพิ่มเติม (Further Reading)

- [Rajbhandari et al, ZeRO: Memory Optimizations Toward Training Trillion Parameter Models](https://arxiv.org/abs/1910.02054)
- [เอกสาร DeepSpeed ZeRO](https://www.deepspeed.ai/tutorials/zero/)
- [เอกสาร PyTorch FSDP](https://pytorch.org/docs/stable/fsdp.html)
- Phase 19 บทเรียนที่ 76 - reduce_scatter และ allgather ที่บทเรียนนี้ต่อยอดจาก
- Phase 19 บทเรียนที่ 80 - sharded checkpointing ที่ state ของ ZeRO ต้องใช้
