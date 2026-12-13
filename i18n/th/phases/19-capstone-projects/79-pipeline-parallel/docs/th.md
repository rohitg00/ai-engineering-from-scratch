> การขนานแบบ tensor แบ่งการคูณเมทริกซ์ไปยังแต่ละ rank การขนานแบบ pipeline แบ่งโมเดลไปยังแต่ละ rank โดยแต่ละ rank รับหนึ่ง stage Microbatch ไหลผ่าน pipeline ช่วงเวลาว่างที่เกิดขึ้นตอนต้นและตอนท้ายคือ bubble และงานหลักคือการลดช่วงนี้ให้น้อยที่สุด

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track C lessons 42-49
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แบ่งโมเดลแบบลำดับออกเป็น N stage และจำลองการ forward ของ pipeline ข้าม N rank
- จัดตาราง M microbatch ให้ไหลผ่าน pipeline ด้วยตารางเวลาแบบ GPipe (forward ให้เต็มก่อน แล้วค่อย backward) และคำนวณสัดส่วนของ bubble
- เปรียบเทียบ bubble กับตารางเวลาแบบ interleaved 1F1B ที่ใช้ใน Megatron-LM และ PipeDream
- อธิบายเหตุผลในการกำหนด stage: การกระจายการคำนวณให้เท่ากันในแต่ละ stage สำคัญกว่าการกระจายจำนวนพารามิเตอร์ให้เท่ากัน

## ปัญหา (The Problem)

โมเดล 70B พารามิเตอร์ในรูปแบบ fp16 ต้องใช้หน่วยความจำ 140 GB สำหรับพารามิเตอร์เพียงอย่างเดียว GPU ระดับผู้บริโภคไม่มีที่ว่างพอสำหรับสิ่งนี้ ZeRO-3 แบ่งพารามิเตอร์ไปยังแต่ละ rank แต่ยังต้องให้ทุก rank ทำ allgather ของ layer เต็มในทุกขั้นตอน forward ซึ่งทำให้เสีย $\log(N)$ hop ต่อ layer Pipeline parallel ใช้แนวทางที่ต่างออกไป คือตัดโมเดลออกเป็น N stage แล้วนำแต่ละ stage ไปไว้บนแต่ละ rank Forward ของ layer 1 เสร็จบน rank 0 แล้วส่ง activation tensor ให้ rank 1 ส่วน rank 1 รัน layer 2 และส่งต่อให้ rank 2 ไปเรื่อย ๆ ส่วน backward ไหลในทิศทางตรงกันข้าม หน่วยความจำลดลงเป็นเชิงเส้นเพราะแต่ละ rank เก็บเพียงหนึ่ง stage แต่การคำนวณเกิดขึ้นตามลำดับ ซึ่งเป็นที่มาของปัญหา bubble

Bubble คือเวลาที่ไม่ได้ใช้งานตอนต้นของ pipeline (รอให้ microbatch แรกไปถึง stage สุดท้าย) และตอนท้าย (รอให้ microbatch สุดท้ายไหลกลับมาจนหมด) เมื่อมี M microbatch และ N stage สัดส่วน bubble ต่อ stage คือ (N-1)/(M+N-1) ที่ M=8, N=4 ค่านี้คือ 27% ที่ M=64, N=4 ค่านี้คือ 4.5% Bubble จะลดลงเมื่อมี microbatch จำนวนมากในแต่ละขั้นตอนของการเทรน ซึ่งหมายถึง batch size ต่อ microbatch ที่เล็ก และข้อจำกัดนี้คือสิ่งที่ผลักดันการออกแบบ microbatch

## แนวคิด (The Concept)

```mermaid
flowchart LR
  R0[rank 0: stage 0 / layer 0] --> R1[rank 1: stage 1 / layer 1]
  R1 --> R2[rank 2: stage 2 / layer 2]
  R2 --> R3[rank 3: stage 3 / loss]
  R3 -.backward.-> R2
  R2 -.backward.-> R1
  R1 -.backward.-> R0
```

### ตารางเวลา GPipe

เติม pipeline ด้วย forward ของ microbatch ทั้ง M ตัวก่อน แล้วจึงเริ่ม backward และระบายกลับในลำดับย้อนกลับ Activation ของทุก microbatch ต้องถูกเก็บไว้จนถึงขั้น backward ของมัน ดังนั้นหน่วยความจำจึงเพิ่มขึ้นเป็นเชิงเส้นตาม M Forward ใช้เวลา M+N-1 รอบ และ backward ใช้เวลาอีก M+N-1 รอบ งานที่เป็นประโยชน์จริงต่อ stage คือ 2M รอบ ส่วน bubble ต่อ stage คือ 2(N-1) รอบ สัดส่วน bubble คือ (N-1)/(M+N-1) เมื่อ forward และ backward แต่ละอย่างใช้เวลาหนึ่งหน่วย การเลือก M ให้มากกว่า N มาก ๆ จะช่วยซ่อน bubble ได้

### ตารางเวลา 1F1B

ให้สลับกันทำงาน: ทันทีที่ forward ของ microbatch ไปถึง stage สุดท้าย ให้เริ่ม backward ของมันและปล่อยให้ไหลกลับ ตารางเวลาจะสลับ forward หนึ่งครั้งกับ backward หนึ่งครั้งในแต่ละ stage Bubble ยังคงเป็น N-1 แต่หน่วยความจำของ activation จะถูกจำกัดด้วยความลึกของ pipeline แทนที่จะขึ้นกับจำนวน microbatch Pipeline ที่ใช้งานจริงใช้ 1F1B (Megatron, PipeDream) บทเรียนนี้ใช้ GPipe ก่อนเพราะเรียบง่ายกว่า และให้ 1F1B เป็นแบบฝึกหัด

### ทำไมการกระจายการคำนวณให้เท่ากันในแต่ละ stage จึงสำคัญ

ถ้า stage 0 ใช้เวลา 50 ms และ stage 1 ใช้เวลา 100 ms ทุกรอบจะถูกควบคุมโดย stage 1 ส่วน stage อื่นจะว่างรอ 50 ms ต่อรอบ เพื่อรอให้ stage 1 ปล่อยงาน การนับจำนวนพารามิเตอร์ให้เท่ากันเป็นแกนที่ผิด เพราะการคำนวณของ transformer ถูกครอบงำด้วย attention และ MLP ในแต่ละ layer ส่วน embedding layer มีพารามิเตอร์จำนวนมากแต่ใช้การคำนวณน้อย ดังนั้นการกำหนด stage ควรทำให้ FLOPs ต่อ stage เท่ากัน ไม่ใช่น้ำหนักต่อ stage

### Microbatch เทียบกับ batch

Pipeline หนึ่งรัน M microbatch ที่มีขนาด B แต่ละตัว ขนาด batch ที่มีผลจริงคือ M*B Gradient ที่ปลายขั้นตอนของ pipeline คือ gradient บนตัวอย่างรวม M*B ตัว สัดส่วน bubble ขึ้นกับ M แต่ optimizer เห็นค่า M*B การปรับค่า M จึงเป็นการแลกระหว่าง bubble (ต่ำลงเมื่อ M สูง) กับหน่วยความจำต่อ microbatch (activation memory สูงขึ้นเมื่อ M สูงใน GPipe)

```figure
cd-pipeline-bubble
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `PipelineStage`: `nn.Module` ขนาดเล็กที่เก็บพารามิเตอร์ของหนึ่ง stage และเปิดเผย `forward(activation)`
- `Pipeline(stages, num_microbatches)`: จัดตารางเวลา GPipe บน stage จำลอง โดยใช้เวลาจริงที่จำลองของแต่ละ stage
- `bubble_fraction(num_stages, num_microbatches)`: รูปแบบปิดของ (N-1)/(M+N-1)
- เดโม 4 stage ที่พิมพ์ trace ของแต่ละ microbatch และสัดส่วน bubble ที่วัดได้

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

Output: แผนภูมิ Gantt แบบ stage ต่อ microbatch และเปอร์เซ็นต์ bubble เทียบกับค่าที่ทำนายจากรูปแบบปิด

## รูปแบบที่ใช้จริงในงานโปรดักชัน (Production patterns in the wild)

มีสามรูปแบบที่ทำให้ pipeline parallel แข็งแรงพอที่จะส่งมอบได้

**Activation checkpointing ใช้คู่กับ pipeline** เมื่อมี M microbatch ที่กำลังทำงานอยู่ใน GPipe หน่วยความจำของ activation จะเท่ากับ M เท่าของ microbatch หนึ่งตัว Activation checkpointing จะคำนวณ forward ซ้ำในตอน backward จึงแลกการคำนวณกับหน่วยความจำ การใช้ร่วมกันนี้ทำให้ pipeline ใช้งานได้จริงกับลำดับยาว ๆ

**สมดุลของ stage ต้องวัดจริง ไม่ใช่สันนิษฐาน** ทีมที่ทำงานกับโปรดักชันจะรันขั้นตอน profiling เพื่อวัดการคำนวณจริงของแต่ละ layer (FLOPs และเวลาจริง) บนฮาร์ดแวร์เป้าหมาย แล้วแบ่ง stage ตามค่าที่วัดได้ แฟล็ก `--num-layers-per-stage` ของ Megatron-LM รับรายการเพื่อให้จำนวน layer ในแต่ละ stage ไม่เท่ากันได้ เมื่อ stage มีต้นทุนต่อ layer ที่ต่างกัน

**Send-recv schedule ต้องหลีกเลี่ยง deadlock** Pipeline ที่ทุก stage ส่งก่อนรับจะเกิด deadlock บนสาย วิธีแก้มาตรฐานคือการสลับลำดับ: stage ของ rank คู่ส่งก่อนแล้วจึงรับ ส่วน stage ของ rank คี่รับก่อนแล้วจึงส่ง บทเรียนนี้จัดตารางของ rank อย่างชัดเจนเพื่อให้เห็นรูปแบบนี้

## นำไปใช้ (Use It)

รูปแบบที่ใช้จริง:

- **Megatron-LM** เป็นมาตรฐานอ้างอิงของ pipeline parallel ในระดับใหญ่ ใช้ 1F1B และรองรับการรวม tensor + pipeline + data parallel เข้าด้วยกัน
- **DeepSpeed Pipeline** ทำงานร่วมกับ ZeRO โดย ZeRO-1 + pipeline เป็นการผสมที่พบบ่อยสำหรับโมเดลโอเพนซอร์สที่ใหญ่ที่สุด
- **PyTorch Pipe** คือ wrapper ของ pipeline ที่เป็นของ PyTorch โดยตรง สร้างบน `torch.distributed.pipeline.sync.Pipe`

## ส่งมอบ (Ship It)

บทเรียนที่ 80 เก็บ shard ของพารามิเตอร์ในแต่ละ stage ไว้ในไฟล์ checkpoint แบบ sharded บทเรียนที่ 81 ประกอบ DDP + ZeRO + pipeline เข้าด้วยกันในเดโมแบบ end-to-end (ในแนวคิด เดโมคงให้ pipeline เป็นแบบจำลองเพื่อให้รันได้เร็ว)

## แบบฝึกหัด (Exercises)

1. เขียน 1F1B และตรวจสอบว่าสัดส่วน bubble เท่ากับของ GPipe แต่หน่วยความจำของ activation ถูกจำกัดไว้
2. วัดเวลาจริงของแต่ละ stage บนโมเดลที่ลึกกว่า และปรับสมดุล stage ตามเวลาจริงที่วัดได้
3. เพิ่ม gradient accumulation ข้าม microbatch ของ pipeline และตรวจสอบว่า gradient เท่ากับ gradient ของ forward แบบ full-batch ที่เทียบเท่า
4. ใช้ activation checkpointing ร่วมกับ pipeline และวัดการลดลงของหน่วยความจำเทียบกับต้นทุนการคำนวณ
5. รวม pipeline เข้ากับ DDP (แต่ละ pipeline rank ถูกทำซ้ำข้ามกลุ่ม data-parallel) และให้เหตุผลผ่านตารางเวลาแบบ 2 มิติ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|------------------------|
| Pipeline | "Model parallel ตามความลึก" | หนึ่ง stage ต่อหนึ่ง rank โดย activation ไหลจาก stage ไป stage |
| Bubble | "เวลาว่างของ pipeline" | ช่วง (N-1) ขั้นตอนตอนต้นและตอนท้ายที่บาง stage ไม่มีงานทำ |
| Microbatch | "ส่วนหนึ่งของ batch" | หน่วยของ forward/backward หนึ่งหน่วย; bubble ลดลงเมื่อ M เพิ่มขึ้น |
| GPipe | "เติมแล้วระบาย" | forward ทั้ง M ตัวก่อน backward ใด ๆ; activation memory สูง |
| 1F1B | "ตารางเวลาแบบสลับ" | forward หนึ่งครั้งและ backward หนึ่งครั้งต่อ stage; activation memory ถูกจำกัด |

## อ่านเพิ่มเติม (Further Reading)

- [Huang et al, GPipe: Efficient Training of Giant Neural Networks](https://arxiv.org/abs/1811.06965)
- [Narayanan et al, PipeDream: Generalized Pipeline Parallelism for DNN Training](https://arxiv.org/abs/1806.03377)
- [Megatron-LM pipeline parallel docs](https://github.com/NVIDIA/Megatron-LM)
- เฟส 19 บทเรียนที่ 76 - primitive ของ send/recv ที่ตารางเวลาใช้
- เฟส 19 บทเรียนที่ 78 - ZeRO ไม่ขึ้นต่อ pipeline และมักถูกนำมาใช้ร่วมกัน
