# การสเกลระบบ: การเทรนแบบ Distributed, FSDP, DeepSpeed (Scaling: Distributed Training, FSDP, DeepSpeed)

> โมเดล 124M ของคุณเทรนบน GPU ตัวเดียวได้ ลองมาดูโมเดล 7 พันล้านพารามิเตอร์ โมเดลนั้นไม่พอดีกับหน่วยความจำ ข้อมูลใช้เวลาเป็นสัปดาห์บนเครื่องเดียว การเทรนแบบ distributed ไม่ใช่ทางเลือกเมื่อสเกลใหญ่ขึ้น แต่เป็นทางเดียวที่ไปต่อได้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 10, Lesson 04 (Pre-Training a Mini GPT)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายพาราเลลิซึมทั้งสามประเภท (data, tensor, pipeline) และเมื่อไรแต่ละแบบจำเป็น โดยดูจากขนาดของโมเดลและคลัสเตอร์
- เขียนการเทรนแบบ data-parallel ด้วย PyTorch DDP โดยซิงค์ gradient ข้าม GPU หลายตัว
- คำนวณงบหน่วยความจำสำหรับโมเดลขนาดหนึ่ง (weights + optimizer states + gradients + activations) เพื่อหา hardware ขั้นต่ำที่ต้องใช้
- กำหนดค่า FSDP หรือ DeepSpeed ZeRO stage เพื่อ shard model states ข้าม GPU และทำให้โมเดลที่เกินหน่วยความจำของ GPU ตัวเดียวสามารถรันได้

## ปัญหา (The Problem)

โมเดลขนาด 7B พารามิเตอร์ใน FP16 ต้องใช้ 14GB สำหรับ weights เพียงอย่างเดียว Adam optimizer เก็บสำเนาเพิ่มอีกสองชุดของทุกพารามิเตอร์ (first และ second moment estimates) ซึ่งเพิ่มอีก 28GB Gradients ระหว่าง backpropagation เพิ่มอีก 14GB รวมแล้วคุณใช้ไป 56GB ก่อนที่จะเก็บ activation แม้แต่ตัวเดียว

NVIDIA A100 มีหน่วยความจำ 80GB

ใช้ไป 56GB จาก 80GB เหลือ 24GB สำหรับ activations ซึ่งก็คือค่ากลางที่คำนวณระหว่าง forward pass และต้องเก็บไว้ให้ backpropagation ใช้ สำหรับลำดับ 2048 tokens กับโมเดลมิติ 4096 activation ของ layer เดียวใช้ประมาณ 64MB เมื่อมี 32 layers ต้องใช้ 2GB ต่อหนึ่ง sample batch size 8 ต้องใช้ 16GB คุณมี 24GB batch size 12 จึงล้นทันที

ทีนี้ลองโมเดล 70B พารามิเตอร์ แค่ weights ก็ 140GB ใน FP16 ซึ่งไม่พอดีกับ GPU ตัวเดียว คุณต้องใช้ A100 อย่างน้อย 2 ตัว (2 x 80GB = 160GB) เพียงเพื่อเก็บ weights ถ้าเพิ่ม optimizer states และ gradients เข้าไปด้วย ก็ต้องใช้มากกว่านั้นมาก: อย่างน้อย 3 GPU ขึ้นไป และในทางปฏิบัติอาจอยู่ที่ 8-16 ตัว ขึ้นอยู่กับกลยุทธ์ sharding

Llama 3 405B ถูกเทรนบน NVIDIA H100 จำนวน 16,384 ตัว การเทรนรอบนั้นมีค่าใช้จ่ายโดยประมาณ $100 million in compute. DeepSeek V3 trained a comparable model for roughly $5.6 ล้าน ได้เพราะการออกแบบ architecture ที่ฉลาด (Mixture of Experts หมายความว่ามีเพียงส่วนหนึ่งของพารามิเตอร์ที่ทำงานต่อหนึ่ง token) และประสิทธิภาพของการเทรน

บทเรียนนี้ครอบคลุมสี่กลยุทธ์ที่ทำให้การเทรนขนาดใหญ่เป็นไปได้: data parallelism, tensor parallelism, pipeline parallelism และ fully sharded data parallelism คุณจะจำลองแต่ละแบบด้วย Python ล้วนๆ เพื่อทำความเข้าใจกลไกก่อนที่จะแตะ distributed training framework ใดๆ
## แนวคิด (The Concept)

### ทำไมต้องใช้การเทรนแบบกระจาย

นี่คือการคำนวณหน่วยความจำของโมเดลจริง ตัวเลขทุกตัวคำนวณมาจริง ไม่ใช่ประมาณ

| โมเดล | พารามิเตอร์ | น้ำหนัก (FP16) | Adam states | Gradient (FP16) | รวม (ไม่รวม activation) |
|-------|--------|----------------|-------------|------------------|----------------------|
| GPT-2 Small | 124M | 248 MB | 992 MB | 248 MB | 1.5 GB |
| Llama 3 8B | 8B | 16 GB | 64 GB | 16 GB | 96 GB |
| Llama 3 70B | 70B | 140 GB | 560 GB | 140 GB | 840 GB |
| Llama 3 405B | 405B | 810 GB | 3,240 GB | 810 GB | 4,860 GB |

คอลัมน์ "Adam states" คือตัวการสำคัญ Adam เก็บค่าเฉลี่ยสะสม (m) และความแปรปรวนสะสม (v) ของทุกพารามิเตอร์ โดยทั้งสองค่าเป็น FP32 สำหรับโมเดล 70B จะได้ 70B x 4 bytes x 2 = 560GB แค่ optimizer อย่างเดียวก็ต้องใช้ A100 ถึงเจ็ดตัว

H100 หนึ่งตัวมี 80GB Llama 3 405B ต้องใช้ H100 อย่างน้อย 61 ตัวเพื่อเก็บน้ำหนัก optimizer และ gradient และเมื่อรวม activation เข้าไปอีก จำนวนก็ยิ่งเพิ่มขึ้น Meta ใช้ GPU 16,384 ตัวไม่ใช่เพราะอยากใช้ แต่เพราะจำเป็น

### Data Parallelism

กลยุทธ์การกระจายที่ง่ายที่สุด คือคัดลอกโมเดลทั้งตัวไปยัง GPU จำนวน N ตัว แบ่ง batch ของการเทรนในแต่ละ step ออกเป็น N ส่วนเท่า ๆ กัน แต่ละ GPU รัน forward pass และ backward pass กับข้อมูลส่วนของตัวเอง หลัง backward pass จะนำ gradient จากทุก GPU มาหาค่าเฉลี่ย จากนั้นทุก GPU อัปเดตน้ำหนักของสำเนาตัวเองด้วย gradient เฉลี่ยชุดเดียวกัน ทำให้ทุกสำเนาตรงกันเสมอ

**ข้อดี:** throughput เพิ่มขึ้นแบบเชิงเส้น GPU จำนวน N ตัวประมวลผลข้อมูลได้มากขึ้น N เท่าต่อ step การสื่อสารจำกัดอยู่ที่การหาค่าเฉลี่ยของ gradient ซึ่งทำซ้อนกับการคำนวณได้

**ข้อเสีย:** ทุก GPU ต้องเก็บโมเดล optimizer states และ gradient ครบทั้งชุด สำหรับโมเดล 70B แต่ละ GPU ต้องใช้ 840GB Data parallelism ไม่ได้ช่วยลดหน่วยความจำต่อ GPU เลย ช่วยลดได้แค่เวลาเทรน

**คณิตศาสตร์:** Effective batch size = per_gpu_batch_size x N ถ้า N=64 GPUs และ batch ต่อ GPU เท่ากับ 16 จะได้ effective batch เท่ากับ 1,024 Llama 3 ใช้ effective batch size 16 ล้าน token ต่อ step

```mermaid
graph TD
    subgraph DataParallel["Data Parallelism (N=4 GPUs)"]
        B["Full Batch\n(1024 samples)"] --> S["Split"]
        S --> G1["GPU 1\nFull Model Copy\n256 samples"]
        S --> G2["GPU 2\nFull Model Copy\n256 samples"]
        S --> G3["GPU 3\nFull Model Copy\n256 samples"]
        S --> G4["GPU 4\nFull Model Copy\n256 samples"]
        G1 --> AR["AllReduce\nAverage Gradients"]
        G2 --> AR
        G3 --> AR
        G4 --> AR
        AR --> U["Update\n(identical on all GPUs)"]
    end

    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style G1 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G3 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G4 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style AR fill:#1a1a2e,stroke:#51cf66,color:#fff
    style U fill:#1a1a2e,stroke:#51cf66,color:#fff
```

### Tensor Parallelism

แบ่ง layer แต่ละตัวออกไปยังหลาย GPU การคูณเมทริกซ์หนึ่งครั้งจะถูกแบ่งให้ GPU หลายตัวช่วยกันคำนวณคนละส่วนของผลลัพธ์

ลองพิจารณาเมทริกซ์น้ำหนักขนาด (8192, 8192) ใน feedforward layer เมื่อใช้ tensor parallelism แบบ 4 ทาง แต่ละ GPU จะเก็บ shard ขนาด (8192, 2048) แต่ละ GPU คูณ input กับ shard ของตัวเองและได้ผลลัพธ์บางส่วน จากนั้นนำผลลัพธ์บางส่วนมารวมกัน (ผ่าน all-reduce หรือ all-gather) เป็น output เต็ม

**ข้อดี:** ลดหน่วยความจำต่อ GPU สำหรับน้ำหนักของโมเดล เมื่อแบ่งโมเดล 70B ไปยัง 8 GPU แต่ละ GPU จะเก็บน้ำหนักของพารามิเตอร์ประมาณ 8.75B

**ข้อเสีย:** ต้องมีการสื่อสารระหว่าง GPU ที่เร็วหลังจบทุก layer all-reduce หลัง matmul แต่ละครั้งเพิ่ม latency วิธีนี้ทำงานได้ดีกับ NVLink (900 GB/s ระหว่าง GPU ใน node เดียวกัน) แต่ทำงานได้ไม่ดีเมื่อข้าม node ที่เชื่อมด้วย InfiniBand (400 Gb/s หรือประมาณ 50 GB/s) ดังนั้น tensor parallelism แทบทุกครั้งจึงถูกจำกัดอยู่ภายใน node เดียว (8 GPU)

**การใช้งานจริง:** Megatron-LM เป็นผู้บุกเบิก tensor parallelism Llama 3 405B ใช้ tensor parallelism แบบ 8 ทางภายในแต่ละ node

### Pipeline Parallelism

แบ่งโมเดลตาม layer GPU 1 รัน layer 1-8 GPU 2 รัน layer 9-16 GPU 3 รัน layer 17-24 GPU 4 รัน layer 25-32 ข้อมูลไหลผ่าน pipeline GPU 1 คำนวณ layer ของตัวเองแล้วส่ง activation ไปให้ GPU 2 ซึ่งคำนวณ layer ของตัวเองแล้วส่งต่อให้ GPU 3 ไปเรื่อย ๆ

**ข้อดี:** การสื่อสารระหว่าง GPU น้อยมาก ส่งแค่ activation ที่รอยต่อของ layer ซึ่งมีขนาดเล็กเมื่อเทียบกับ gradient หรือน้ำหนัก ใช้ข้าม node ได้เพราะต้องการ bandwidth ต่ำ

**ข้อเสีย:** เกิด pipeline bubble ขณะที่ GPU 4 กำลังคำนวณ forward pass ของ micro-batch 1 อยู่ GPU 1, 2 และ 3 จะว่างงาน (เพราะส่งส่วนของตัวเองต่อไปแล้ว) ตอน backward pass รูปแบบนี้จะย้อนกลับ ถ้าใช้ pipeline แบบง่าย ๆ การใช้งาน GPU จะเหลือแค่ 1/N เมื่อมี pipeline stage จำนวน N

**GPipe และ PipeDream** แก้ปัญหา bubble ด้วยการแบ่ง batch ออกเป็น micro-batch GPU 1 เริ่มทำ micro-batch 2 ทันทีที่ forward micro-batch 1 เสร็จ ทำให้การคำนวณของแต่ละ pipeline stage ซ้อนทับกันได้ เมื่อมี micro-batch จำนวน M และ stage จำนวน N สัดส่วน bubble จะลดเหลือ (N-1)/M ถ้าใช้ M=16 micro-batch กับ N=4 stage จะมี bubble เท่ากับ 3/16 = 18.75% ของเวลาที่ว่างงาน

### FSDP: Fully Sharded Data Parallel

FSDP รวมความสามารถในการขยายขนาดของ data parallelism เข้ากับประสิทธิภาพด้านหน่วยความจำของการทำ sharding แทนที่แต่ละ GPU จะเก็บโมเดลครบทั้งชุด แต่ละ GPU จะเก็บแค่ 1/N ของพารามิเตอร์ gradient และ optimizer states

ก่อน forward pass ของแต่ละ layer FSDP จะรัน **all-gather** เพื่อรวบรวมพารามิเตอร์เต็มจากทุก GPU เข้าสู่หน่วยความจำของแต่ละ GPU หลัง forward pass แต่ละ GPU จะทิ้งพารามิเตอร์ที่ไม่ใช่ของตัวเอง ระหว่าง backward จะรัน all-gather อีกครั้งเพื่อสร้างพารามิเตอร์ขึ้นมาใหม่สำหรับคำนวณ gradient หลัง backward pass จะใช้ **reduce-scatter** กระจาย shard ของ gradient เพื่อให้แต่ละ GPU เก็บ gradient แค่ 1/N

**คณิตศาสตร์สำหรับโมเดล 70B บน 8 GPU:**

| ส่วนประกอบ | ไม่ใช้ FSDP | ใช้ FSDP |
|-----------|-------------|-----------|
| น้ำหนัก (FP16) | 140 GB ต่อ GPU | 17.5 GB ต่อ GPU |
| Adam states (FP32) | 560 GB ต่อ GPU | 70 GB ต่อ GPU |
| Gradient (FP16) | 140 GB ต่อ GPU | 17.5 GB ต่อ GPU |
| **รวม** | **840 GB ต่อ GPU** | **105 GB ต่อ GPU** |

ถ้าไม่ใช้ FSDP คุณจะใส่โมเดล 70B ลงใน GPU 80GB ตัวเดียวไม่ได้ เมื่อใช้ FSDP บน 8 GPU แต่ละ GPU ใช้ 105GB ซึ่งก็ยังใส่ไม่พออยู่ดี คุณต้องใช้ GPU อย่างน้อย 16 ตัวจึงจะต่ำกว่า 80GB ต่อ GPU หรือไม่ก็ใช้ FSDP ร่วมกับ activation checkpointing (คำนวณ activation ใหม่ระหว่าง backward แทนการเก็บไว้)

ต้นทุนการสื่อสารสูงกว่า data parallelism แบบธรรมดา เพราะต้องทำ all-gather ก่อนทุก layer แต่การประหยัดหน่วยความจำทำให้การเทรนที่เคยเป็นไปไม่ได้กลายเป็นไปได้

```mermaid
graph TD
    subgraph FSDP["FSDP: Fully Sharded Data Parallel (4 GPUs)"]
        direction TB
        S["Model: 4 layers, sharded"]

        subgraph GPU1["GPU 1"]
            G1S["Shard: 1/4 params\n1/4 optimizer\n1/4 gradients"]
        end
        subgraph GPU2["GPU 2"]
            G2S["Shard: 1/4 params\n1/4 optimizer\n1/4 gradients"]
        end
        subgraph GPU3["GPU 3"]
            G3S["Shard: 1/4 params\n1/4 optimizer\n1/4 gradients"]
        end
        subgraph GPU4["GPU 4"]
            G4S["Shard: 1/4 params\n1/4 optimizer\n1/4 gradients"]
        end

        AG["All-Gather\n(reconstruct full params\nbefore each layer)"]
        FW["Forward Pass\n(full params temporarily)"]
        RS["Reduce-Scatter\n(distribute gradient shards\nafter backward)"]

        S --> GPU1
        S --> GPU2
        S --> GPU3
        S --> GPU4
        GPU1 --> AG
        GPU2 --> AG
        GPU3 --> AG
        GPU4 --> AG
        AG --> FW
        FW --> RS
    end

    style G1S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G3S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G4S fill:#1a1a2e,stroke:#0f3460,color:#fff
    style AG fill:#1a1a2e,stroke:#e94560,color:#fff
    style FW fill:#1a1a2e,stroke:#51cf66,color:#fff
    style RS fill:#1a1a2e,stroke:#e94560,color:#fff
```

### DeepSpeed ZeRO

ZeRO (Zero Redundancy Optimizer) ของ DeepSpeed มีแนวคิดเหมือน FSDP ทุกประการ แต่ Microsoft พัฒนาขึ้นมาอย่างอิสระ โดยกำหนดไว้สามระดับ แต่ละระดับทำ sharding มากขึ้นเรื่อย ๆ

| ระดับ | สิ่งที่ทำ shard | การประหยัดหน่วยความจำ | การสื่อสาร |
|-------|--------|---------------|---------------|
| ZeRO-1 | Optimizer states อย่างเดียว | ลดลง ~4 เท่า | เท่ากับ data parallelism |
| ZeRO-2 | + Gradient | ลดลง ~8 เท่า | มากขึ้นเล็กน้อย |
| ZeRO-3 | + พารามิเตอร์ | ลดลง ~N เท่า (N GPU) | All-gather ทุก layer |

ZeRO-3 เทียบเท่ากับ FSDP ชื่อเรียกต่างกัน แต่กลไกเหมือนกัน PyTorch เพิ่ม FSDP เป็นการimplement แบบ native หลังจาก DeepSpeed พิสูจน์แนวคิดนี้แล้ว

DeepSpeed ยังเพิ่ม ZeRO-Offload (ย้าย optimizer states ไปไว้ใน CPU RAM ซึ่งถูกกว่าและมีขนาดใหญ่กว่า) และ ZeRO-Infinity (ย้ายไปไว้ใน NVMe SSD) วิธีเหล่านี้แลกความเร็วในการคำนวณกับความจุหน่วยความจำ คือการดำเนินการที่ถูกย้ายออกไปจะช้าลง แต่ได้หน่วยความจำ GPU ว่างเพิ่มขึ้น

### Mixed Precision Training

การเทรนสมัยใหม่ใช้รูปแบบ floating-point หลายแบบพร้อมกัน

- **Forward pass**: FP16 หรือ BF16 (16-bit) ใช้หน่วยความจำครึ่งหนึ่งของ FP32 และ matmul รันเร็วขึ้น 2 เท่าบน tensor core
- **Master weights**: FP32 (32-bit) optimizer เก็บไว้เพื่อให้ความแม่นยำเชิงตัวเลขระหว่างการอัปเดตน้ำหนัก
- **Loss scaling**: คูณ loss ด้วยค่าคงที่ขนาดใหญ่ก่อน backward pass เพื่อป้องกันไม่ให้ gradient แบบ FP16 underflow เป็นศูนย์ แล้วหารด้วยค่าคงที่เดิมก่อนถึงขั้นตอนของ optimizer

BF16 (Brain Float 16) มีช่วงของ exponent เท่ากับ FP32 (exponent 8 บิต) แต่มีความแม่นยำน้อยกว่า (mantissa 7 บิต เทียบกับ 23 บิตของ FP32) จึงแทบไม่ต้องใช้ loss scaling เพราะแสดงช่วงของค่าได้เท่ากัน ส่วน FP16 มี exponent 5 บิตและ mantissa 10 บิต แสดงค่าละเอียดได้ แต่จะ overflow/underflow เมื่อขนาดของค่าสุดโต่งมาก

TPU ของ Google ใช้ BF16 เป็นค่าเริ่มต้น A100 และ H100 ของ NVIDIA รองรับทั้ง FP16 และ BF16 ปัจจุบันวงการส่วนใหญ่ย้ายมาใช้ BF16 เพราะไม่ต้องปวดหัวกับ loss scaling

**เปรียบเทียบหน่วยความจำสำหรับโมเดล 7B:**

| Precision | น้ำหนัก | Optimizer | Gradient | รวม |
|-----------|---------|-----------|-----------|-------|
| FP32 ทั้งหมด | 28 GB | 56 GB | 28 GB | 112 GB |
| Mixed (BF16 + FP32 master) | 14 GB | 56 GB | 14 GB | 84 GB |

Mixed precision ประหยัดได้ 28GB สำหรับโมเดลนี้ Optimizer states ยังคงเป็น FP32 เสมอ ซึ่งเป็นส่วนที่กินหน่วยความจำมากที่สุด

### Megatron-LM และ 3D Parallelism

การเทรนขนาดใหญ่จริงรวม parallelism ทั้งสามแบบเข้าด้วยกัน

- **Data parallelism** ข้ามกลุ่มของ node (เพิ่มขนาด batch)
- **Tensor parallelism** ภายใน node (แบ่ง layer ไปยัง 8 GPU)
- **Pipeline parallelism** ข้าม node (แบ่งกลุ่มของ layer ไปยังหลายเครื่อง)

Llama 3 405B บน H100 จำนวน 16,384 ตัว:
- tensor parallelism แบบ 8 ทางภายในแต่ละ node (8 GPU ต่อ node)
- pipeline parallelism แบบ 16 ทางข้าม node (16 pipeline stage)
- data parallelism แบบ 128 ทางในมิติที่เหลือ (16,384 / 8 / 16 = 128)

การแยกเป็น 3 มิตินี้ (8 x 16 x 128 = 16,384) คือวิธีขยายไปสู่ GPU หลายพันตัว แต่ละ GPU เห็น shard ของข้อมูลที่ต่างกัน (data parallel) เก็บ layer แต่ละตัวเพียงหนึ่งส่วน (tensor parallel) และคำนวณชุดของ layer ที่ต่างกัน (pipeline parallel)

DeepSeek V3 เลือกแนวทางที่ต่างออกไป สถาปัตยกรรม Mixture of Experts ของพวกเขาเปิดใช้งานพารามิเตอร์เพียง 37B จากทั้งหมด 671B ต่อ token ซึ่งหมายความว่าแต่ละ GPU ต้องคำนวณ (และเก็บ activation) เฉพาะพารามิเตอร์ที่ถูกเปิดใช้งานเท่านั้น พวกเขาเทรนบน GPU H800 จำนวน 2,048 ตัว ซึ่งน้อยกว่า 1/8 ของจำนวน GPU ของ Meta ด้วยต้นทุน $5.6M vs Meta's estimated $100M

```mermaid
graph TD
    subgraph ThreeD["3D Parallelism (Llama 3 405B)"]
        direction TB
        subgraph DP["Data Parallel (128-way)\nSplit batch across 128 groups"]
            subgraph PP["Pipeline Parallel (16-way)\nSplit layers across 16 stages"]
                subgraph TP["Tensor Parallel (8-way)\nSplit each layer across 8 GPUs"]
                    G1["GPU 1\nSlice of layers 1-N"]
                    G2["GPU 2\nSlice of layers 1-N"]
                    G8["GPU 8\nSlice of layers 1-N"]
                end
            end
        end
    end

    N1["Total: 8 x 16 x 128 = 16,384 GPUs"]

    style G1 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G2 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style G8 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style N1 fill:#1a1a2e,stroke:#e94560,color:#fff
```

```figure
paged-kv-cache
```
## สร้างเอง (Build It)

### ขั้นที่ 1: จำลอง Data Parallelism

แบ่ง batch ออกไปยัง GPU จำลองหลายตัว แต่ละ GPU คำนวณ forward pass บน shard ของตัวเอง จากนั้นหาค่าเฉลี่ยของ "gradient" (ในที่นี้เราจำลองด้วยค่า loss)

```python
import numpy as np

def simulate_data_parallelism(data, num_gpus, model_fn):
    batch_size = len(data)
    shard_size = batch_size // num_gpus
    remainder = batch_size % num_gpus

    gpu_losses = []
    gpu_gradients = []

    offset = 0
    for gpu_id in range(num_gpus):
        extra = 1 if gpu_id < remainder else 0
        shard = data[offset:offset + shard_size + extra]
        offset += shard_size + extra

        loss, grad = model_fn(shard)
        gpu_losses.append(loss)
        gpu_gradients.append(grad)

    avg_loss = np.mean(gpu_losses)
    avg_gradient = np.mean(gpu_gradients, axis=0)

    return avg_loss, avg_gradient
```

การดำเนินการ all-reduce (การหาค่าเฉลี่ยของ gradient) เป็นการสื่อสารเพียงอย่างเดียวใน data parallelism ในทางปฏิบัติ งานนี้ใช้ไลบรารี NCCL บน GPU ของ NVIDIA ซึ่งทำ ring all-reduce: แต่ละ GPU ส่ง 1/N ของ gradient ให้เพื่อนบ้านด้านหนึ่ง และรับ 1/N จากเพื่อนบ้านอีกด้านหนึ่ง หลังจาก N-1 ขั้นตอน ทุก GPU จะมีค่าเฉลี่ยที่สมบูรณ์ ปริมาณการสื่อสารรวม: 2 x gradient_size x (N-1)/N ซึ่งเข้าใกล้ 2 เท่าของขนาด gradient เมื่อ N มีค่ามาก

### ขั้นที่ 2: จำลอง Tensor Parallelism

แบ่งเมทริกซ์น้ำหนักออกไปยัง GPU แต่ละ GPU คำนวณการคูณเมทริกซ์บางส่วน แล้วรวมผลลัพธ์เข้าด้วยกัน

```python
def simulate_tensor_parallelism(input_data, weight_matrix, num_gpus):
    d_in, d_out = weight_matrix.shape
    assert d_out % num_gpus == 0, f"d_out {d_out} not divisible by num_gpus {num_gpus}"
    shard_size = d_out // num_gpus

    partial_results = []
    for gpu_id in range(num_gpus):
        start = gpu_id * shard_size
        end = start + shard_size
        weight_shard = weight_matrix[:, start:end]

        partial = input_data @ weight_shard
        partial_results.append(partial)

    full_output = np.concatenate(partial_results, axis=-1)

    direct_output = input_data @ weight_matrix
    error = np.abs(full_output - direct_output).max()

    return full_output, error
```

ค่า error ควรเป็นศูนย์พอดี (หรือ machine epsilon) Tensor parallelism ถูกต้องทางคณิตศาสตร์ 100% ให้ผลลัพธ์เหมือนกับการคูณเมทริกซ์เต็มบน GPU ตัวเดียว การแบ่งทำตามมิติ output ดังนั้น GPU แต่ละตัวได้ชุดคอลัมน์ที่ต่างกัน และการต่อกันจะได้ผลลัพธ์เต็มกลับมา

สำหรับ column-parallel linear layer (แบ่งตามมิติ output) ให้ใช้การต่อ (concatenate) ส่วน row-parallel (แบ่งตามมิติ input) ให้ใช้การบวก (sum) ใน FFN ของ transformer, linear ตัวแรก (ขยาย) ใช้ column-parallel และ linear ตัวที่สอง (หด) ใช้ row-parallel วิธีนี้จึงไม่ต้องมี all-reduce ระหว่างสองเลเยอร์

### ขั้นที่ 3: จำลอง Pipeline Parallelism

แบ่งเลเยอร์ของโมเดลไปยัง virtual GPU แสดงปัญหา bubble ที่ stage ต้นๆ ต้องว่างงานขณะที่ stage ปลายๆ กำลังคำนวณ

```python
def simulate_pipeline_parallelism(num_layers, num_stages, num_microbatches):
    layers_per_stage = num_layers // num_stages

    timeline = {}
    clock = 0

    for mb in range(num_microbatches):
        for stage in range(num_stages):
            start_time = max(
                timeline.get((stage, mb - 1, "fwd"), (0, 0))[1] if mb > 0 else 0,
                timeline.get((stage - 1, mb, "fwd"), (0, 0))[1] if stage > 0 else 0,
            )
            end_time = start_time + layers_per_stage
            timeline[(stage, mb, "fwd")] = (start_time, end_time)

    last_fwd_end = max(v[1] for v in timeline.values())

    for mb in range(num_microbatches - 1, -1, -1):
        for stage in range(num_stages - 1, -1, -1):
            deps = [last_fwd_end]
            if mb < num_microbatches - 1 and (stage, mb + 1, "bwd") in timeline:
                deps.append(timeline[(stage, mb + 1, "bwd")][1])
            if stage < num_stages - 1 and (stage + 1, mb, "bwd") in timeline:
                deps.append(timeline[(stage + 1, mb, "bwd")][1])
            start_time = max(deps)
            end_time = start_time + layers_per_stage
            timeline[(stage, mb, "bwd")] = (start_time, end_time)

    total_time = max(v[1] for v in timeline.values())
    compute_time = num_microbatches * num_stages * layers_per_stage * 2
    bubble_fraction = 1.0 - compute_time / (total_time * num_stages)

    return timeline, total_time, bubble_fraction
```

เมื่อมี 4 stage และ 1 micro-batch สัดส่วน bubble อยู่ที่ 75% หมายความว่า GPU สามในสี่ว่างงานตลอดเวลา เมื่อเพิ่มเป็น 16 micro-batch สัดส่วนจะลดลงเหลือประมาณ 19% ค่าใช้จ่ายของการกำจัด bubble คือหน่วยความจำ คุณต้องเก็บ activation ของทุก micro-batch ที่กำลังประมวลผลพร้อมกัน

### ขั้นที่ 4: เครื่องคำนวณหน่วยความจำ

คำนวณหน่วยความจำที่ต้องใช้ในการเทรนโมเดลขนาดใดก็ได้อย่างแม่นยำ

```python
def memory_calculator(
    params_billions,
    precision_bytes=2,
    optimizer="adam",
    num_gpus=1,
    sharding="none",
    sequence_length=2048,
    batch_size_per_gpu=1,
    hidden_dim=None,
    num_layers=None,
):
    params = params_billions * 1e9

    weight_memory = params * precision_bytes

    if optimizer == "adam":
        optimizer_memory = params * 4 * 2
    elif optimizer == "sgd":
        optimizer_memory = params * 4
    else:
        optimizer_memory = 0

    gradient_memory = params * precision_bytes

    total_no_activation = weight_memory + optimizer_memory + gradient_memory

    if hidden_dim and num_layers:
        activation_per_layer = (
            sequence_length * batch_size_per_gpu * hidden_dim * precision_bytes * 4
        )
        activation_memory = activation_per_layer * num_layers
    else:
        activation_memory = params * precision_bytes * 0.5

    if sharding == "fsdp" or sharding == "zero3":
        weight_memory /= num_gpus
        optimizer_memory /= num_gpus
        gradient_memory /= num_gpus
    elif sharding == "zero2":
        optimizer_memory /= num_gpus
        gradient_memory /= num_gpus
    elif sharding == "zero1":
        optimizer_memory /= num_gpus

    per_gpu_total = weight_memory + optimizer_memory + gradient_memory + activation_memory

    return {
        "params_billions": params_billions,
        "weights_gb": weight_memory / 1e9,
        "optimizer_gb": optimizer_memory / 1e9,
        "gradients_gb": gradient_memory / 1e9,
        "activations_gb": activation_memory / 1e9,
        "per_gpu_total_gb": per_gpu_total / 1e9,
        "total_across_gpus_gb": per_gpu_total * num_gpus / 1e9,
        "fits_on_80gb": per_gpu_total / 1e9 <= 80,
        "num_gpus": num_gpus,
        "sharding": sharding,
    }
```

เครื่องคำนวณนี้ตอบคำถามที่วิศวกร ML ถามกันทุกคน: "ฉันต้องใช้ GPU กี่ตัว" ใส่ขนาดโมเดลแล้วดูว่าพอดีหรือไม่ ปรับกลยุทธ์ sharding จนกว่าผลรวมต่อ GPU จะต่ำกว่า 80GB

### ขั้นที่ 5: จำลอง Mixed Precision

เปรียบเทียบการใช้หน่วยความจำระหว่าง FP32, FP16 และการเทรนแบบ mixed precision

```python
def mixed_precision_comparison(params_billions):
    params = params_billions * 1e9

    fp32_weights = params * 4
    fp32_optimizer = params * 4 * 2
    fp32_gradients = params * 4
    fp32_total = fp32_weights + fp32_optimizer + fp32_gradients

    fp16_weights = params * 2
    fp16_master = params * 4
    fp16_optimizer = params * 4 * 2
    fp16_gradients = params * 2
    fp16_total = fp16_weights + fp16_master + fp16_optimizer + fp16_gradients

    mixed_weights = params * 2
    mixed_optimizer = params * 4 * 2
    mixed_gradients = params * 2
    mixed_total = mixed_weights + mixed_optimizer + mixed_gradients

    return {
        "fp32_total_gb": fp32_total / 1e9,
        "fp16_with_master_gb": fp16_total / 1e9,
        "mixed_bf16_gb": mixed_total / 1e9,
        "savings_vs_fp32": 1 - mixed_total / fp32_total,
    }
```

สิ่งที่หลายคนแปลกใจที่สุดคือ mixed precision ไม่ได้ลดหน่วยความจำลงครึ่งหนึ่ง สถานะของ optimizer (m และ v ของ Adam) ยังคงเป็น FP32 ไม่ว่าจะใช้ precision แบบใด สำหรับโมเดล 7B การเทรนด้วย FP32 ใช้ 112GB ส่วน mixed precision ใช้ 84GB ซึ่งลดลง 25% ไม่ใช่ 50% ตัว optimizer นี่แหละที่กินหน่วยความจำส่วนใหญ่

## นำไปใช้ (Use It)

### รันการจำลองทั้งหมด

```python
def run_all_demos():
    print("=" * 70)
    print("DATA PARALLELISM SIMULATION")
    print("=" * 70)

    np.random.seed(42)
    data = np.random.randn(64, 32)
    weight = np.random.randn(32, 16)

    def model_fn(batch):
        output = batch @ weight
        loss = np.mean(output ** 2)
        grad = 2 * batch.T @ (batch @ weight) / len(batch)
        return loss, grad

    for n_gpus in [1, 2, 4, 8]:
        loss, grad = simulate_data_parallelism(data, n_gpus, model_fn)
        print(f"  {n_gpus} GPUs: loss={loss:.4f}, grad_norm={np.linalg.norm(grad):.4f}")

    print()
    print("=" * 70)
    print("TENSOR PARALLELISM SIMULATION")
    print("=" * 70)

    x = np.random.randn(4, 8192)
    W = np.random.randn(8192, 8192)

    for n_gpus in [1, 2, 4, 8]:
        output, error = simulate_tensor_parallelism(x, W, n_gpus)
        print(f"  {n_gpus} GPUs: output_shape={output.shape}, max_error={error:.2e}")

    print()
    print("=" * 70)
    print("PIPELINE PARALLELISM SIMULATION")
    print("=" * 70)

    for n_mb in [1, 4, 8, 16, 32]:
        _, total_t, bubble = simulate_pipeline_parallelism(32, 4, n_mb)
        print(f"  {n_mb:2d} micro-batches: total_time={total_t:4d}, bubble={bubble:.1%}")

    print()
    print("=" * 70)
    print("MEMORY CALCULATOR")
    print("=" * 70)

    configs = [
        (7, "none", 1),
        (7, "fsdp", 8),
        (70, "none", 1),
        (70, "fsdp", 8),
        (70, "fsdp", 16),
        (405, "fsdp", 64),
        (405, "fsdp", 128),
    ]

    print(f"  {'Model':>8} {'Sharding':>8} {'GPUs':>5} {'Per-GPU':>10} {'Fits 80GB':>10}")
    print("  " + "-" * 50)
    for params, shard, gpus in configs:
        result = memory_calculator(params, num_gpus=gpus, sharding=shard)
        fits = "Yes" if result["fits_on_80gb"] else "No"
        print(f"  {params:>6}B {shard:>8} {gpus:>5} {result['per_gpu_total_gb']:>8.1f}GB {fits:>10}")

    print()
    print("=" * 70)
    print("MIXED PRECISION COMPARISON")
    print("=" * 70)

    for params_b in [7, 13, 70, 405]:
        result = mixed_precision_comparison(params_b)
        print(f"  {params_b}B: FP32={result['fp32_total_gb']:.0f}GB, "
              f"Mixed BF16={result['mixed_bf16_gb']:.0f}GB, "
              f"Savings={result['savings_vs_fp32']:.0%}")
```

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/prompt-distributed-training-planner.md` ซึ่งเป็น prompt ที่รับขนาดโมเดลและฮาร์ดแวร์ที่มี แล้วสร้างแผนการเทรนแบบกระจายที่สมบูรณ์: กลยุทธ์ parallelism งบประมาณหน่วยความจำ ค่าใช้จ่ายด้านการสื่อสาร และ throughput ที่คาดว่าจะได้

## แบบฝึกหัด (Exercises)

1. แก้ไขเครื่องคำนวณหน่วยความจำให้รวม activation checkpointing ด้วย เมื่อใช้ checkpointing จะเก็บ activation เฉพาะที่เลเยอร์ทุกๆ K ตัว (โดยทั่วไป K=1 หมายความว่าคำนวณใหม่ทั้งหมด) แสดงการแลกเปลี่ยนระหว่างหน่วยความจำกับการคำนวณ: checkpointing ประหยัดหน่วยความจำได้เท่าไร และทำให้การเทรนช้าลงเท่าไร (ประมาณ 33% การคำนวณเพิ่มขึ้นสำหรับ full checkpointing)

2. ขยายการจำลอง pipeline parallelism ให้รองรับตาราง 1F1B (one forward, one backward) ที่ PipeDream ใช้ เปรียบเทียบสัดส่วน bubble กับตารางแบบธรรมดาสำหรับ 4 stage และ 8 micro-batch ตาราง 1F1B ควรใช้หน่วยความจำสูงสุดน้อยกว่า เพราะเริ่ม backward pass เร็วขึ้น

3. เขียนตัวจำลอง gradient accumulation แทนที่จะทำ all-reduce หลังทุก micro-batch ให้สะสม gradient ไว้ในเครื่องเป็นเวลา K ขั้นตอน แล้วจึงทำ all-reduce แสดงว่าวิธีนี้ลดการสื่อสารลงได้ K เท่า แต่ได้ gradient สุดท้ายที่เหมือนเดิมทุกประการ (และการเทรนจึงได้ผลเหมือนกัน)

4. สร้างตัวประมาณค่าใช้จ่าย เมื่อกำหนดขนาดโมเดล จำนวน token เป้าหมาย ชนิด GPU (A100 ราคา $2/hr, H100 at $3.50/ชั่วโมง) และกลยุทธ์ parallelism ให้ประมาณค่าใช้จ่ายรวมของการเทรนเป็นดอลลาร์ ตรวจสอบกับค่าใช้จ่ายที่ทราบแล้ว: มีรายงานว่า Llama 3 405B ใช้ค่าใช้จ่ายประมาณ $100M, DeepSeek V3 cost ~$5.6M

5. เพิ่ม ZeRO-Offload ในเครื่องคำนวณหน่วยความจำ สมมติว่า CPU RAM มี 512GB ต่อ node และ NVMe มี 2TB แสดงว่าการย้าย สถานะของ optimizer ไปยัง CPU ทำให้โมเดล 70B เทรนบน 4 GPU แทนที่จะเป็น 16 GPU ได้ โดยแลกกับขั้นตอน optimizer ที่ช้าลง 30-50%

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Data parallelism | "คัดลอกโมเดลไปทุก GPU" | แต่ละ GPU ประมวลผล data shard ที่ต่างกัน gradient ถูกหาค่าเฉลี่ยผ่าน all-reduce หลังทุกขั้นตอน |
| Tensor parallelism | "แบ่งเลเยอร์ไปยังหลาย GPU" | แบ่งเมทริกซ์น้ำหนักเพื่อให้แต่ละ GPU คำนวณส่วนหนึ่งของการคูณเมทริกซ์ ต้องใช้ NVLink ที่เร็ว |
| Pipeline parallelism | "แบ่งเลเยอร์ไปยังหลาย GPU" | แต่ละ GPU รันกลุ่มเลเยอร์ที่ต่างกัน ข้อมูลไหลผ่าน pipeline พร้อม micro-batch เพื่อลด bubble |
| FSDP | "Shard ทุกอย่าง" | Fully Sharded Data Parallel: แต่ละ GPU เก็บน้ำหนัก, gradient และสถานะ optimizer เพียง 1/N ทำ all-gather ก่อนการคำนวณ |
| ZeRO | "เวอร์ชันของ FSDP จาก DeepSpeed" | Zero Redundancy Optimizer มี 3 stage: shard optimizer (Stage 1), + gradient (Stage 2), + parameter (Stage 3) |
| All-reduce | "หาค่าเฉลี่ยข้าม GPU" | การดำเนินการแบบ collective ที่ทุก GPU ได้ผลรวม (หรือค่าเฉลี่ย) ของ input จาก GPU ทั้งหมด โดยทั่วไปทำเป็น ring all-reduce |
| All-gather | "รวบรวมจากทุก GPU" | การดำเนินการแบบ collective ที่ทุก GPU ได้การต่อกันของข้อมูลจาก GPU ทั้งหมด ใช้ใน FSDP เพื่อสร้างพารามิเตอร์เต็มขึ้นมาใหม่ |
| Reduce-scatter | "รวมแล้วกระจาย" | การดำเนินการแบบ collective ที่รวม (บวก) ข้อมูลและกระจายแต่ละ chunk ไปยัง GPU ที่ต่างกัน ใช้ใน FSDP เพื่อ shard gradient |
| Mixed precision | "เทรนด้วยความละเอียดครึ่งหนึ่ง" | ใช้ FP16/BF16 สำหรับ forward/backward และ FP32 สำหรับสถานะ optimizer ประหยัดหน่วยความจำได้ประมาณ 25% ไม่ใช่ 50% เพราะ optimizer กินหน่วยความจำส่วนใหญ่ |
| Pipeline bubble | "เวลาว่างใน pipeline" | สัดส่วนเวลาที่ GPU ว่างรอข้อมูลจาก stage ก่อนหน้า ลดลงได้ด้วยการใช้ micro-batch มากขึ้น |

## อ่านเพิ่มเติม (Further Reading)

- [Rajbhandari et al., 2020 -- "ZeRO: Memory Optimizations Toward Training Trillion Parameter Models"](https://arxiv.org/abs/1910.02054) -- เปเปอร์ DeepSpeed ZeRO ที่กำหนดการแบ่ง sharding สามระดับ
- [Shoeybi et al., 2020 -- "Megatron-LM: Training Multi-Billion Parameter Language Models Using Model Parallelism"](https://arxiv.org/abs/1909.08053) -- tensor parallelism ของ NVIDIA สำหรับ transformer
- [Narayanan et al., 2021 -- "Efficient Large-Scale Language Model Training on GPU Clusters Using Megatron-LM"](https://arxiv.org/abs/2104.04473) -- 3D parallelism ที่รวม data, tensor และ pipeline
- [Zhao et al., 2023 -- "PyTorch FSDP: Experiences on Scaling Fully Sharded Data Parallel"](https://arxiv.org/abs/2304.11277) -- การ implement FSDP แบบ native ของ PyTorch
- [Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- รายละเอียดการเทรนด้วย GPU 16,384 ตัวและ 3D parallelism
- [DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437) -- สถาปัตยกรรม MoE ลดค่าใช้จ่ายการเทรนลงเป็นระดับหนึ่งเลยทีเดียว
