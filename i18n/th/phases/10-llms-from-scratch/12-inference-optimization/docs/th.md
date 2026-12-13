# การเพิ่มประสิทธิภาพ Inference (Inference Optimization)

> LLM inference แบ่งเป็นสองเฟส เฟส prefill ประมวลผล prompt ของคุณแบบขนาน ซึ่งถูกจำกัดด้วยการคำนวณ (compute-bound) ส่วนเฟส decode สร้างทีละ token ซึ่งถูกจำกัดด้วยหน่วยความจำ (memory-bound) ทุกเทคนิคการ optimize จึงมุ่งแก้เฟสใดเฟสหนึ่งหรือทั้งสองเฟส

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 10, Lessons 01-08 (Transformer architecture, attention)
**Time:** ~120 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน KV-cache เพื่อกำจัดการคำนวณซ้ำซ้อนระหว่างการสร้าง token แบบ autoregressive
- อธิบายเฟส prefill และ decode ของ LLM inference และเหตุผลที่แต่ละเฟสมีคอขวดต่างกัน (compute-bound เทียบกับ memory-bound)
- เขียนแนวคิด continuous batching และ PagedAttention เพื่อใช้ GPU ให้เต็มประสิทธิภาพเมื่อมี request เข้ามาพร้อมกัน
- เปรียบเทียบเทคนิคการเพิ่มประสิทธิภาพ inference (KV-cache, speculative decoding, flash attention) และข้อแลกเปลี่ยนด้าน throughput/latency

## ปัญหา (The Problem)

คุณ deploy Llama 3 70B บน GPU 4xA100 ผู้ใช้คนเดียวได้ประมาณ 50 token ต่อวินาที รู้สึกว่าเร็วดี แต่พอผู้ใช้ 100 คนเรียก endpoint พร้อมกัน throughput ก็ตกเหลือ 3 token/วินาที/ผู้ใช้ ค่า GPU เดือนละ $25,000 ของคุณตอบกลับช้ากว่าที่คนพิมพ์เสียอีก

โมเดลเองไม่ได้เปลี่ยนไประหว่างผู้ใช้ 1 คนกับ 100 คน น้ำหนักเดิม สถาปัตยกรรมเดิม คณิตศาสตร์เดิม สิ่งที่เปลี่ยนคือวิธีจัดตารางงาน inference แบบตรงไปตรงมาทำให้เสียพลังคำนวณของ GPU ที่มีอยู่ไปกว่า 90% ผู้ใช้ที่รอ token ที่ 47 กินช่องใน batch ค้างไว้ ขณะที่ memory bus ของ GPU ว่างอยู่ระหว่าง matmul ในเวลาเดียวกัน prompt ยาว 2,000 token ของผู้ใช้คนใหม่ก็สามารถใช้ช่วงเวลาว่างนั้นคำนวณให้เกิดประโยชน์ได้

นี่ไม่ใช่ปัญหาเรื่อง scaling แต่เป็นปัญหาเรื่องการจัดตารางงาน เทคนิคในบทเรียนนี้ ได้แก่ KV caching, continuous batching, PagedAttention, speculative decoding และ prefix caching คือสิ่งที่แยกระบบที่ต้องจ่ายแพงออกจากระบบ $25k/month inference bill from a $5k/month ที่รองรับ traffic เท่ากัน

vLLM ที่รัน Llama 3 70B บน 4xA100-80GB ได้ประมาณ 50 token/วินาที/ผู้ใช้ เมื่อมี concurrency ต่ำ และรักษาระดับ 15-25 TPS/ผู้ใช้ไว้ได้เมื่อมี request พร้อมกัน 100 request ด้วย continuous batching และ PagedAttention หากไม่มีการ optimize เหล่านี้ ฮาร์ดแวร์ชุดเดียวกันจะได้เพียง 5 TPS/ผู้ใช้ที่ระดับ concurrency เท่ากัน GPU ชุดเดิม โมเดลเดิม แต่ได้ throughput มากขึ้น 4 เท่า
## แนวคิด (The Concept)

### Prefill กับ Decode

คำขอ inference ของ LLM ทุกครั้งมีสองเฟสที่แยกจากกันชัดเจน

**Prefill** ประมวลผล prompt ของอินพุตทั้งหมด เนื่องจากทราบ token ทั้งหมดแล้ว จึงคำนวณ attention ขนานกันไปทั่วทั้ง sequence ได้ นี่คือการคูณเมทริกซ์ขนาดใหญ่ ทำให้ GPU core ทำงานเต็มที่ คอขวดอยู่ที่ compute คือฮาร์ดแวร์ของคุณส่ง FLOPS ได้กี่ครั้งต่อวินาที A100 ทำได้ 312 TFLOPS (BF16) Prefill สำหรับ prompt 4,096 token บนโมเดล 70B ใช้เวลาประมาณ ~400ms บน A100 เพียงตัวเดียว

**Decode** สร้าง output token ทีละตัว token ใหม่แต่ละตัวจะ attend ไปยัง token ก่อนหน้าทั้งหมด แต่ในแต่ละ forward pass จะได้ token เพียงตัวเดียว ขนาดของ weight matrix เท่ากับตอน prefill แต่คุณกำลังคูณมันกับ vector เดียวแทนที่จะเป็นเมทริกซ์ GPU core ทำงานเสร็จในระดับไมโครวินาที จากนั้นต้องรอ batch ของ weight ถัดไปถูกส่งมาจาก memory คอขวดอยู่ที่ memory bandwidth คือความเร็วที่คุณสตรีม weight ของโมเดลจาก HBM ไปยังหน่วยคำนวณ A100 มี bandwidth 2 TB/s โมเดล 70B ใน FP16 มีขนาด 140 GB การอ่านโมเดลทั้งตัวหนึ่งรอบใช้เวลา 70ms ซึ่งเป็นขีดจำกัดต่ำสุดของ decode step หนึ่งขั้น

```mermaid
graph LR
    subgraph "Prefill (compute-bound)"
        P1["All prompt tokens"] --> P2["Parallel attention"]
        P2 --> P3["Full matmul utilization"]
    end

    subgraph "Decode (memory-bound)"
        D1["One token at a time"] --> D2["Sequential generation"]
        D2 --> D3["Waiting on memory reads"]
    end

    P3 --> D1
```

**ops:byte ratio** (หรือที่เรียกว่า arithmetic intensity) วัดว่าคุณทำการคำนวณกี่ครั้งต่อ byte ที่โหลดจาก memory

```
ops:byte ratio = FLOPs per token / bytes read from memory
```

ระหว่าง prefill ที่มี batch 4,096 token คุณทำ multiply-accumulate ประมาณ 4,096 ครั้งต่อ weight ที่โหลดมา อัตราส่วนนี้สูง คุณถูกจำกัดด้วย compute ระหว่าง decode ที่ batch size 1 คุณทำ operation ประมาณ 1 ครั้งต่อ weight ที่โหลดมา อัตราส่วนนี้ต่ำ คุณถูกจำกัดด้วย memory

ข้อสรุปหลักคือ *decode ถูกจำกัดด้วย memory เพราะคุณต้องอ่านโมเดลทั้งตัวเพื่อสร้าง token เดียว* ทุกการ optimize ด้านล่างจะทำอย่างใดอย่างหนึ่งในสามอย่าง คือลดปริมาณที่อ่าน เพิ่มจำนวน token ที่ประมวลผลต่อการอ่านหนึ่งครั้ง หรือหลีกเลี่ยงการอ่านไปเลย

### KV Cache

ระหว่าง attention query ของแต่ละ token จะ attend ไปยัง key และ value vector ของทุก token ก่อนหน้า หากไม่มีการแคช การสร้าง token ที่ N ต้องคำนวณ projection ของ key และ value ใหม่สำหรับ token ก่อนหน้าทั้ง N-1 ตัว Token 1 จะถูก project ตอนสร้าง token 2 แล้วถูก project อีกตอนสร้าง token 3 และ token 4 เรื่อยไป เมื่อถึง token 1,000 คุณได้ project token 1 รวมทั้งสิ้น 999 ครั้ง

KV cache เก็บ key และ value projection ของ token ทั้งหมดก่อนหน้า เมื่อสร้าง token ที่ N คุณคำนวณ key และ value เฉพาะของ token N แล้วนำไปต่อกับ K/V ที่แคชไว้จาก token 1 ถึง N-1

```mermaid
graph TD
    subgraph "Without KV Cache"
        A1["Token 5: recompute K,V for tokens 1-4"]
        A2["Token 6: recompute K,V for tokens 1-5"]
        A3["Token 7: recompute K,V for tokens 1-6"]
    end

    subgraph "With KV Cache"
        B1["Token 5: compute K5,V5, read K1-4,V1-4 from cache"]
        B2["Token 6: compute K6,V6, read K1-5,V1-5 from cache"]
        B3["Token 7: compute K7,V7, read K1-6,V1-6 from cache"]
    end
```

**สูตรหน่วยความจำของ KV cache:**

```
KV cache size = 2 * num_layers * num_kv_heads * head_dim * seq_len * bytes_per_param
```

สำหรับ Llama 3 70B (80 layers, 8 KV heads ด้วย GQA, head_dim=128, BF16):

```
per token: 2 * 80 * 8 * 128 * 2 bytes = 327,680 bytes = 320 KB
at 4,096 tokens: 320 KB * 4,096 = 1.28 GB
at 128K tokens: 320 KB * 131,072 = 40 GB
```

บทสนทนาเดียวที่มี context 128K ของ Llama 3 70B ใช้ KV cache 40 GB ซึ่งเท่ากับครึ่งหนึ่งของหน่วยความจำ A100 หากมีผู้ใช้พร้อมกัน 100 คน และแต่ละคนใช้ 4K token KV cache อย่างเดียวจะต้องใช้ 128 GB นี่คือเหตุผลที่การจัดการ KV cache เป็นความท้าทายหลักของการ optimize inference

### การ Batch แบบต่อเนื่อง

Static batching จะรอจนมีคำขอ N รายการเข้ามา แล้วประมวลผลพร้อมกัน จากนั้นรอจน*ทุก*รายการเสร็จก่อนจึงจะรับคำขอใหม่ หากคำขอหนึ่งต้องการ 500 token และอีกคำขอต้องการ 10 token คำขอที่สั้นกว่าจะว่างอยู่ 490 decode step หลังจากเสร็จแล้ว

Continuous batching (หรือเรียกว่า iteration-level batching) จะใส่คำขอใหม่เข้า batch ทันทีที่มีคำขอใดคำขอหนึ่งเสร็จ batch จะถูกประเมินใหม่ในทุก decode step คำขอที่เสร็จหลัง 10 token จะถูกแทนที่ด้วยคำขอที่รออยู่ทันที

```mermaid
sequenceDiagram
    participant GPU
    participant R1 as Request 1 (50 tokens)
    participant R2 as Request 2 (10 tokens)
    participant R3 as Request 3 (30 tokens)
    participant R4 as Request 4 (waiting)

    Note over GPU: Static batching
    GPU->>R1: Process batch [R1, R2, R3]
    Note over R2: R2 done at step 10
    Note over R2: Wasting 40 steps...
    Note over R3: R3 done at step 30
    Note over R3: Wasting 20 steps...
    GPU->>R4: Finally start R4 at step 50

    Note over GPU: Continuous batching
    GPU->>R1: Process batch [R1, R2, R3]
    Note over R2: R2 done at step 10
    GPU->>R4: Insert R4 at step 11
    Note over R3: R3 done at step 30
```

การปรับปรุง throughput ขึ้นอยู่กับความแปรปรวนของความยาว output เมื่อความยาวเท่ากันหมด continuous batching ให้ผลเท่ากับ static batching เมื่อความยาวแปรผัน (ซึ่งเป็นกรณีทั่วไป) continuous batching ให้ throughput สูงขึ้น 2-5 เท่า เพราะช่องของ GPU ไม่เคยว่างเปล่า

### PagedAttention

KV cache ของแต่ละคำขอคือบล็อกหน่วยความจำที่ต่อเนื่องกัน เมื่อคำขอเข้ามาและออกไป memory จะแตกเป็นชิ้น เหมือนกับ RAM fragmentation ในระบบปฏิบัติการ คำขอที่มี 4K token ต้องใช้ 1.28 GB แบบต่อเนื่อง แม้ว่าจะมีพื้นที่ว่างรวม 2 GB คุณอาจไม่มี 1.28 GB ที่ต่อเนื่องกันเลย ซึ่งคุณต้องเสียหน่วยความจำไปหรือปฏิเสธคำขอ

PagedAttention (จาก vLLM) นำแนวคิด virtual memory แบบ OS มาใช้กับ KV cache แทนที่จะจัดสรรบล็อกต่อเนื่องหนึ่งบล็อกต่อคำขอ มันจัดสรร "page" ขนาดคงที่ (โดยทั่วไป 16 token ต่อหน้า) page เหล่านี้อยู่ที่ไหนก็ได้ในหน่วยความจำ GPU จริง มี page table ที่แมปตำแหน่ง sequence เชิงตรรกะของแต่ละคำขอไปยังตำแหน่ง page จริง

```mermaid
graph TD
    subgraph "Contiguous allocation"
        C1["Request A: 2GB block"]
        C2["[free: 0.5GB]"]
        C3["Request B: 1GB block"]
        C4["[free: 1.5GB -- but fragmented]"]
    end

    subgraph "PagedAttention"
        P1["Page pool: 256 pages of 16 tokens each"]
        P2["Request A: pages 3,7,12,45,88..."]
        P3["Request B: pages 1,4,9,22,67..."]
        P4["No fragmentation, no waste"]
    end
```

PagedAttention ยังทำให้เกิด **copy-on-write** สำหรับ prefix ที่ใช้ร่วมกันได้ด้วย หาก 50 คำขอใช้ system prompt เดียวกัน page ของ KV cache สำหรับ system prompt นั้นจะถูกเก็บเพียงครั้งเดียว และทั้ง 50 คำขออ้างอิงถึงมัน จะมีเพียงคำขอที่แยกออกไป (ข้อความผู้ใช้ต่างกัน) เท่านั้นที่จะได้ page ของตัวเอง วิธีนี้ช่วยลดการใช้หน่วยความจำได้มากสำหรับแอปพลิเคชันที่มี system prompt ร่วมกัน

vLLM รายงานว่าการใช้ PagedAttention ทำให้หน่วยความจำที่สูญเสียไปเกือบเป็นศูนย์ (ประมาณ ~4% เทียบกับ ~60-80% ในการจัดสรรแบบดั้งเดิม)

### Speculative Decoding

Decode ช้าเพราะทำงานแบบลำดับ คือสร้าง token หนึ่งตัว ป้อนกลับ แล้วสร้างตัวถัดไป แต่ถ้าคุณเดา 5 token ถัดไปได้อย่างประหยัด แล้วตรวจสอบทั้งหมดในครั้งเดียวล่ะ

Speculative decoding ใช้ **draft model** ขนาดเล็กและเร็วเพื่อสร้าง token ผู้สมัครจำนวน K ตัว จากนั้น **target model** ขนาดใหญ่จะประมวลผล candidate ทั้ง K ตัวในการ forward pass เดียว (ซึ่งดูคล้าย prefill คือขนาน ถูกจำกัดด้วย compute และมีประสิทธิภาพ) หาก target model เห็นด้วยกับการทำนายของ draft model คุณจะยอมรับ token ทั้ง K ตัวได้ในเวลาของ forward pass ของ target เพียงครั้งเดียว หากไม่เห็นด้วยที่ตำแหน่ง j คุณจะยอมรับ token 1 ถึง j-1 และทิ้งที่เหลือ

```mermaid
graph LR
    D["Draft model (1B)"] -->|"Generate 5 tokens<br/>~5ms"| C["Candidates: the cat sat on the"]
    C --> T["Target model (70B)"]
    T -->|"Verify all 5 in one pass<br/>~70ms"| V{"Match?"}
    V -->|"4 of 5 match"| A["Accept 4 tokens in 75ms<br/>vs 280ms sequential"]
    V -->|"Mismatch at pos 5"| R["Reject token 5<br/>Resample from target"]
```

ความเร็วที่ได้ขึ้นอยู่กับ **acceptance rate** คือ draft model ทำนายตรงกับ target บ่อยแค่ไหน สำหรับ Llama 3 8B ที่ทำ draft ให้ Llama 3 70B อัตราการยอมรับ 70-85% เป็นเรื่องปกติกับภาษาธรรมชาติ ซึ่งแปลว่าได้ decode เร็วขึ้น 2-3 เท่า

มีสามวิธีของ speculative decoding ดังนี้

| วิธี | แหล่ง Draft | อัตราการยอมรับ | Overhead |
|--------|-------------|-----------------|----------|
| Draft-target (Leviathan et al.) | โมเดลขนาดเล็กแยกต่างหาก | 70-85% | หน่วยความจำของ Draft model |
| EAGLE (Li et al.) | Head ขนาดเบาบนโมเดลเป้าหมาย | 75-90% | พารามิเตอร์เพิ่มประมาณ ~1% |
| N-gram lookup | ตาราง n-gram ของ token | 40-60% | น้อยมากจนแทบไม่มี |

**EAGLE** เทรน autoregressive head ขนาดเล็กไว้บน hidden state ของ target model มันทำนาย embedding ของ token ถัดไปโดยใช้ feature จากเลเยอร์รองสุดท้ายของ target model เนื่องจากทำงานบน representation ของ target model เอง ไม่ใช่ของโมเดลแยก จึงได้อัตราการยอมรับสูงกว่าโดยใช้หน่วยความจำเพิ่มน้อยมาก EAGLE-2 เพิ่ม dynamic draft tree ที่ปรับจำนวน candidate ตามบริบท

**N-gram speculative decoding** เก็บตารางการต่อของ n-gram จาก context ปัจจุบันหรือ corpus ที่เตรียมไว้ล่วงหน้า หาก draft ตรงกับสิ่งที่เคยปรากฏในบทสนทนาเดียวกัน (รูปแบบที่ซ้ำกัน โค้ด หรือ output ที่มีโครงสร้าง) มันจะทำงานโดยไม่มี overhead ของ neural network เลย อัตราการยอมรับโดยเฉลี่ยต่ำกว่า แต่ต้นทุนต่อการเดาแต่ละครั้งแทบเป็นศูนย์

Speculative decoding *ถูกต้องเชิงคณิตศาสตร์อย่างแม่นยำ* การกระจายของ output เหมือนกับการกระจายของ target model ทุกประการ ไม่ใช่การประมาณ ขั้นตอนการตรวจสอบรับประกันว่าทุก token ที่ยอมรับมีความน่าจะเป็นเท่ากับที่ target model จะกำหนดให้เป๊ะ ๆ

### การแคช Prefix

หลายคำขอใช้ prefix ร่วมกัน เช่น system prompt ของ chatbot, บล็อก context ของ RAG หรือชุดตัวอย่าง few-shot หากไม่มี prefix caching ทุกคำขอจะต้องคำนวณ KV cache ของ token ที่ใช้ร่วมกันเหล่านี้ใหม่ตั้งแต่ศูนย์

Prefix caching จะเก็บ KV cache ของ prefix ที่พบบ่อยและนำกลับมาใช้ซ้ำข้ามคำขอ เมื่อมีคำขอใหม่ที่มี prefix ที่รู้จักเข้ามา ระบบจะคัดลอก (หรืออ้างอิง) KV entry ที่แคชไว้ และคำนวณ KV เฉพาะส่วน suffix ที่ไม่ซ้ำเท่านั้น

สำหรับ system prompt 2,000 token ที่ใช้ร่วมกันทุกคำขอ prefix caching ช่วยตัด prefill ประมาณ ~400ms ต่อคำขอ ที่ 100 คำขอต่อวินาที ซึ่งประหยัดเวลา GPU ได้ 40 วินาทีต่อวินาที มากกว่างานของ GPU หนึ่งตัว

RadixAttention ของ SGLang ใช้ prefix caching ด้วย radix tree (trie) ที่จัดทำดัชนี prefix ตามเนื้อหาของ token คำขอใดก็ตามที่ตรงกับ prefix ที่เก็บไว้จะได้ KV cache ฟรี tree นี้รองรับการจับคู่ prefix บางส่วนด้วย หากคุณใช้ prefix ร่วมกับ cached entry 1,500 จาก 2,000 token คุณจะนำ 1,500 token นั้นกลับมาใช้ และคำนวณใหม่แค่ 500 token

### เอนจินสำหรับ Inference

มีสามเอนจินที่ครองการให้บริการ LLM ในระบบจริง

| Engine | นวัตกรรมหลัก | เหมาะกับ |
|--------|---------------|----------|
| vLLM | PagedAttention, continuous batching | การเสิร์ฟงานทั่วไป ความเข้ากันได้สูงสุด |
| SGLang | RadixAttention (prefix caching), การ generate แบบมีโครงสร้าง | chatbot แบบหลายรอบ, constrained decoding |
| TensorRT-LLM | NVIDIA kernel fusion, การ quantize FP8 | throughput สูงสุดบน GPU เพียงตัวเดียวของ NVIDIA |

**vLLM** เป็นจุดเริ่มต้นที่ควรใช้เป็นค่าเริ่มต้น มันรองรับโมเดลได้หลากหลายที่สุด รันได้บน GPU ของผู้ผลิตรายใดก็ได้ (NVIDIA, AMD, Intel) และให้ throughput ที่ดีผ่าน PagedAttention + continuous batching API ที่เข้ากันได้กับ OpenAI หมายความว่าคุณสามารถใช้แทนการเรียก OpenAI API ได้ทุกครั้ง

**SGLang** ใช้รากฐานเดียวกับ vLLM แต่เพิ่ม RadixAttention สำหรับ prefix caching และ domain-specific language สำหรับโปรแกรม LLM แบบมีโครงสร้าง หาก workload ของคุณเกี่ยวกับบทสนทนาหลายรอบ การใช้เครื่องมือ หรือ constrained decoding (JSON output, การ generate ที่นำทางด้วย regex) SGLang มักเหนือกว่า vLLM ได้ 2-5 เท่าจากการใช้ prefix ซ้ำ

**TensorRT-LLM** คอมไพล์โมเดลให้เป็น NVIDIA GPU kernel ที่ optimize แล้ว มันรวม operation เข้าด้วยกัน (attention + linear + activation ใน kernel เดียว) ใช้ FP8 บน GPU H100 และเชื่อมกับ NVIDIA Triton Inference Server สำหรับการ deploy ในระบบจริง ให้ throughput สูงสุดบน GPU เพียงตัวเดียวของ NVIDIA แต่ต้องตั้งค่ามากกว่า และทำงานได้เฉพาะกับ GPU ของ NVIDIA เท่านั้น

ตัวเลขจากการใช้งานจริงของ Llama 3 70B (4xA100-80GB, BF16):

| ตัวชี้วัด | vLLM | SGLang | TensorRT-LLM |
|--------|------|--------|---------------|
| Throughput (1 ผู้ใช้) | ~50 TPS | ~55 TPS | ~65 TPS |
| Throughput (100 ผู้ใช้) | ~2,500 TPS รวม | ~3,200 TPS รวม | ~3,000 TPS รวม |
| เวลาถึง token แรก | ~400ms | ~300ms (โดน prefix cache) | ~350ms |
| Context สูงสุด | 128K | 128K | 128K |

### เฟรมเวิร์ก Ops:Byte

คุณ optimize สิ่งที่ไม่ได้วัดไม่ได้ ค่า ops:byte บอกคุณว่าคุณถูกจำกัดด้วย compute หรือ memory ซึ่งเป็นตัวกำหนดว่าการ optimize แบบไหนสำคัญ

```
Compute roof: peak FLOPS of the GPU
Memory roof:  peak bandwidth * ops:byte ratio
```

เมื่อ ops:byte ต่ำ (decode, batch เล็ก) คุณจะชนเพดานของ memory bandwidth การเพิ่ม compute (clock สูงขึ้น core มากขึ้น) ไม่ช่วยอะไร คุณต้องลดการอ่าน memory (quantization, การบีบอัด KV cache) หรือเพิ่ม batch size เพื่อกระจายการอ่านไปยังงานที่มีประโยชน์มากขึ้น

เมื่อ ops:byte สูง (prefill, batch ใหญ่) คุณจะชนเพดานของ compute การ optimize memory bandwidth ไม่ช่วยอะไร คุณต้องใช้ GPU ที่เร็วขึ้น kernel fusion หรือความแม่นยำที่ลดลงเพื่อบีบ FLOPS ให้ได้มากขึ้น

| สถานการณ์ | ops:byte | ข้อจำกัด | วิธี optimize |
|----------|----------|-------|---------------|
| Prefill, batch=1 | ~4,096 | Compute | Kernel fusion, FP8 |
| Decode, batch=1 | ~1 | Memory | Quantization, การบีบอัด KV |
| Decode, batch=32 | ~32 | Memory | batch ใหญ่ขึ้น, continuous batching |
| Decode, batch=256 | ~256 | กำลังเปลี่ยนผ่าน | ทั้งสองอย่างสำคัญ |
| Decode, batch=1024 | ~1,024 | Compute | Kernel fusion, tensor parallelism |

จุดตัดบน A100 อยู่ที่ ops:byte ประมาณ 156 (312 TFLOPS / 2 TB/s) ต่ำกว่า 156 คุณถูกจำกัดด้วย memory สูงกว่า 156 คุณถูกจำกัดด้วย compute Continuous batching ดัน decode ให้เข้าใกล้จุดตัดนี้ โดยแพ็ก token เพิ่มเข้าไปในแต่ละ iteration

```figure
context-window-slide
```
## สร้างเอง (Build It)

### ขั้นที่ 1: KV Cache ตั้งแต่ศูนย์

เราเขียน KV cache แบบ multi-head ที่เก็บ key และ value projection ของแต่ละ layer และแต่ละ head พร้อมแสดงรูปแบบการเพิ่มขึ้นของหน่วยความจำ

```python
import numpy as np

class KVCache:
    def __init__(self, num_layers, num_heads, head_dim, max_seq_len, dtype=np.float16):
        self.num_layers = num_layers
        self.num_heads = num_heads
        self.head_dim = head_dim
        self.max_seq_len = max_seq_len
        self.dtype = dtype

        self.k_cache = np.zeros(
            (num_layers, num_heads, max_seq_len, head_dim), dtype=dtype
        )
        self.v_cache = np.zeros(
            (num_layers, num_heads, max_seq_len, head_dim), dtype=dtype
        )
        self.seq_len = 0

    def update(self, layer_idx, new_keys, new_values):
        num_new = new_keys.shape[1]
        end = self.seq_len + num_new
        self.k_cache[layer_idx, :, self.seq_len:end, :] = new_keys
        self.v_cache[layer_idx, :, self.seq_len:end, :] = new_values
        return (
            self.k_cache[layer_idx, :, :end, :],
            self.v_cache[layer_idx, :, :end, :]
        )

    def advance(self, num_tokens):
        self.seq_len += num_tokens

    def memory_bytes(self):
        return self.k_cache.nbytes + self.v_cache.nbytes

    def used_bytes(self):
        per_token = 2 * self.num_layers * self.num_heads * self.head_dim * np.dtype(self.dtype).itemsize
        return per_token * self.seq_len
```

### ขั้นที่ 2: Attention ด้วย KV Cache

multi-head attention แบบย่อที่ใช้ KV cache ในขั้น decode

```python
def scaled_dot_product_attention(query, keys, values):
    head_dim = query.shape[-1]
    scores = np.matmul(query, keys.transpose(0, 1, 3, 2)) / np.sqrt(head_dim)
    seq_len_q = scores.shape[-2]
    seq_len_k = scores.shape[-1]
    if seq_len_q > 1:
        mask = np.triu(np.ones((seq_len_q, seq_len_k), dtype=np.float32), k=seq_len_k - seq_len_q + 1)
        scores = scores + mask * (-1e9)
    max_scores = np.max(scores, axis=-1, keepdims=True)
    exp_scores = np.exp(scores - max_scores)
    attn_weights = exp_scores / np.sum(exp_scores, axis=-1, keepdims=True)
    return np.matmul(attn_weights, values)


class MultiHeadAttention:
    def __init__(self, d_model, num_heads):
        self.num_heads = num_heads
        self.head_dim = d_model // num_heads
        scale = np.sqrt(2.0 / d_model)
        self.W_q = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_k = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_v = np.random.randn(d_model, d_model).astype(np.float32) * scale
        self.W_o = np.random.randn(d_model, d_model).astype(np.float32) * scale

    def forward(self, x, kv_cache=None, layer_idx=0):
        batch, seq_len, d_model = x.shape
        Q = np.matmul(x, self.W_q).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        K = np.matmul(x, self.W_k).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        V = np.matmul(x, self.W_v).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)

        if kv_cache is not None:
            K_full, V_full = kv_cache.update(layer_idx, K[0], V[0])
            K = K_full[np.newaxis, :, :, :]
            V = V_full[np.newaxis, :, :, :]
            if seq_len == 1:
                kv_cache.advance(1)

        attn_out = scaled_dot_product_attention(Q, K, V)
        attn_out = attn_out.transpose(0, 2, 1, 3).reshape(batch, -1, d_model)
        return np.matmul(attn_out, self.W_o)
```

### ขั้นที่ 3: ตัวจำลอง Continuous Batching

ตัวนี้จำลองความแตกต่างของการจัดตารางระหว่าง static batching และ continuous batching

```python
import heapq

class Request:
    def __init__(self, request_id, prompt_tokens, output_tokens, arrival_step):
        self.request_id = request_id
        self.prompt_tokens = prompt_tokens
        self.output_tokens = output_tokens
        self.arrival_step = arrival_step
        self.tokens_generated = 0
        self.start_step = None
        self.end_step = None

    def is_done(self):
        return self.tokens_generated >= self.output_tokens


def simulate_static_batching(requests, batch_size):
    step = 0
    completed = []
    queue = list(requests)
    queue.sort(key=lambda r: r.arrival_step)

    while queue:
        batch = []
        while queue and len(batch) < batch_size:
            r = queue.pop(0)
            r.start_step = max(step, r.arrival_step)
            batch.append(r)

        if batch:
            step = max(step, max(r.start_step for r in batch))
            max_output = max(r.output_tokens for r in batch)
            for r in batch:
                r.tokens_generated = r.output_tokens
                r.end_step = step + max_output
            step += max_output
            completed.extend(batch)

    return completed


def simulate_continuous_batching(requests, batch_size):
    step = 0
    completed = []
    queue = sorted(requests, key=lambda r: r.arrival_step)
    queue_idx = 0
    active = []
    waiting = []

    while queue_idx < len(queue) or active or waiting:
        while queue_idx < len(queue) and queue[queue_idx].arrival_step <= step:
            waiting.append(queue[queue_idx])
            queue_idx += 1

        while waiting and len(active) < batch_size:
            r = waiting.pop(0)
            r.start_step = step
            active.append(r)

        if not active:
            if waiting:
                step += 1
                continue
            elif queue_idx < len(queue):
                step = queue[queue_idx].arrival_step
                continue
            else:
                break

        for r in active:
            r.tokens_generated += 1

        done = [r for r in active if r.is_done()]
        for r in done:
            r.end_step = step + 1
            completed.append(r)
        active = [r for r in active if not r.is_done()]

        step += 1

    return completed


def batching_stats(completed):
    latencies = [r.end_step - r.arrival_step for r in completed]
    total_time = max(r.end_step for r in completed) - min(r.arrival_step for r in completed)
    total_tokens = sum(r.output_tokens for r in completed)
    return {
        "avg_latency": np.mean(latencies),
        "p50_latency": np.median(latencies),
        "p99_latency": np.percentile(latencies, 99),
        "total_time": total_time,
        "throughput": total_tokens / total_time if total_time > 0 else 0,
    }
```

### ขั้นที่ 4: Prefix Cache

prefix cache แบบ trie ที่เก็บ KV entry สำหรับ prefix ที่ใช้ร่วมกัน

```python
class TrieNode:
    def __init__(self):
        self.children = {}
        self.kv_data = None
        self.hit_count = 0


class PrefixCache:
    def __init__(self, max_entries=1000):
        self.root = TrieNode()
        self.max_entries = max_entries
        self.total_entries = 0
        self.hits = 0
        self.misses = 0

    def _walk(self, token_ids):
        node = self.root
        depth = 0
        for tid in token_ids:
            if tid not in node.children:
                break
            node = node.children[tid]
            depth += 1
        return node, depth

    def lookup(self, token_ids):
        node, depth = self._walk(token_ids)
        if depth > 0:
            self.hits += 1
            current = self.root
            for tid in token_ids[:depth]:
                current = current.children[tid]
                current.hit_count += 1
            kv_entries = []
            current = self.root
            for tid in token_ids[:depth]:
                current = current.children[tid]
                if current.kv_data is not None:
                    kv_entries.append(current.kv_data)
            return depth, kv_entries
        self.misses += 1
        return 0, []

    def insert(self, token_ids, kv_per_token):
        node = self.root
        for i, tid in enumerate(token_ids):
            if tid not in node.children:
                if self.total_entries >= self.max_entries:
                    return i
                node.children[tid] = TrieNode()
                self.total_entries += 1
            node = node.children[tid]
            if i < len(kv_per_token):
                node.kv_data = kv_per_token[i]
        return len(token_ids)

    def hit_rate(self):
        total = self.hits + self.misses
        return self.hits / total if total > 0 else 0.0
```

### ขั้นที่ 5: ตัวจำลอง Speculative Decoding

เราจำลอง speculative decoding แบบ draft-target โดยปรับ acceptance rate ได้

```python
class DraftModel:
    def __init__(self, vocab_size, acceptance_rate=0.8):
        self.vocab_size = vocab_size
        self.acceptance_rate = acceptance_rate

    def generate(self, context, num_tokens):
        tokens = np.random.randint(0, self.vocab_size, size=num_tokens)
        return tokens

    def get_probs(self, context, token):
        probs = np.random.dirichlet(np.ones(self.vocab_size))
        return probs


class TargetModel:
    def __init__(self, vocab_size):
        self.vocab_size = vocab_size

    def get_probs(self, context, tokens=None):
        if tokens is not None:
            return [np.random.dirichlet(np.ones(self.vocab_size)) for _ in tokens]
        return np.random.dirichlet(np.ones(self.vocab_size))


def speculative_decode(draft_model, target_model, context, num_speculative=5,
                       draft_cost=1.0, target_cost=10.0, verify_cost=12.0):
    total_tokens = 0
    total_cost = 0.0
    accepted_counts = []
    context = list(context)

    max_tokens = 100

    while total_tokens < max_tokens:
        draft_tokens = draft_model.generate(context, num_speculative)
        total_cost += draft_cost * num_speculative

        target_probs = target_model.get_probs(context, draft_tokens)
        total_cost += verify_cost

        accepted = 0
        for i, token in enumerate(draft_tokens):
            draft_p = draft_model.get_probs(context + list(draft_tokens[:i]), token)
            target_p = target_probs[i]

            r = np.random.random()
            acceptance_prob = min(1.0, target_p[token] / (draft_p[token] + 1e-10))

            if r < draft_model.acceptance_rate:
                accepted += 1
                context.append(token)
                total_tokens += 1
            else:
                new_token = np.random.choice(draft_model.vocab_size, p=target_p)
                context.append(new_token)
                total_tokens += 1
                break

        accepted_counts.append(accepted)

        if accepted == num_speculative:
            bonus_probs = target_model.get_probs(context)
            bonus_token = np.random.choice(draft_model.vocab_size, p=bonus_probs)
            context.append(bonus_token)
            total_tokens += 1

    sequential_cost = total_tokens * target_cost
    return {
        "total_tokens": total_tokens,
        "speculative_cost": total_cost,
        "sequential_cost": sequential_cost,
        "speedup": sequential_cost / total_cost if total_cost > 0 else 1.0,
        "avg_accepted": np.mean(accepted_counts),
        "acceptance_rate": np.mean(accepted_counts) / num_speculative,
    }


def compare_speculation_strategies(vocab_size=1000, num_trials=20):
    results = {}

    for name, acceptance_rate, spec_tokens in [
        ("Draft-target (8B->70B)", 0.78, 5),
        ("EAGLE", 0.85, 6),
        ("N-gram", 0.50, 4),
        ("No speculation", 0.0, 0),
    ]:
        if spec_tokens == 0:
            results[name] = {
                "speedup": 1.0,
                "acceptance_rate": 0.0,
                "avg_accepted": 0.0,
            }
            continue

        trial_results = []
        for _ in range(num_trials):
            draft = DraftModel(vocab_size, acceptance_rate=acceptance_rate)
            target = TargetModel(vocab_size)
            context = list(np.random.randint(0, vocab_size, size=10))
            result = speculative_decode(draft, target, context, num_speculative=spec_tokens)
            trial_results.append(result)

        results[name] = {
            "speedup": np.mean([r["speedup"] for r in trial_results]),
            "acceptance_rate": np.mean([r["acceptance_rate"] for r in trial_results]),
            "avg_accepted": np.mean([r["avg_accepted"] for r in trial_results]),
        }

    return results
```

### ขั้นที่ 6: ตัววัดหน่วยความจำของ KV Cache

คำนวณความต้องการหน่วยความจำของ KV cache สำหรับ configuration ของโมเดลจริง

```python
MODEL_CONFIGS = {
    "Llama-3-8B": {
        "num_layers": 32, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 8, "gqa": True,
    },
    "Llama-3-70B": {
        "num_layers": 80, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 70, "gqa": True,
    },
    "Llama-3-405B": {
        "num_layers": 126, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 405, "gqa": True,
    },
    "Mistral-7B": {
        "num_layers": 32, "num_kv_heads": 8, "head_dim": 128,
        "model_params_b": 7, "gqa": True,
    },
    "GPT-4-est": {
        "num_layers": 120, "num_kv_heads": 96, "head_dim": 128,
        "model_params_b": 1800, "gqa": False,
    },
}


def kv_cache_memory(config, seq_len, dtype_bytes=2):
    per_token = 2 * config["num_layers"] * config["num_kv_heads"] * config["head_dim"] * dtype_bytes
    total = per_token * seq_len
    return {
        "per_token_bytes": per_token,
        "per_token_kb": per_token / 1024,
        "total_bytes": total,
        "total_mb": total / (1024 ** 2),
        "total_gb": total / (1024 ** 3),
    }


def memory_budget(config, gpu_memory_gb, model_dtype_bytes=2, kv_dtype_bytes=2):
    model_memory_gb = config["model_params_b"] * 1e9 * model_dtype_bytes / (1024 ** 3)
    overhead_gb = gpu_memory_gb * 0.1
    available_for_kv = gpu_memory_gb - model_memory_gb - overhead_gb

    if available_for_kv <= 0:
        return {"error": "Model does not fit in GPU memory", "model_memory_gb": model_memory_gb}

    per_token = 2 * config["num_layers"] * config["num_kv_heads"] * config["head_dim"] * kv_dtype_bytes
    max_tokens = int(available_for_kv * (1024 ** 3) / per_token)

    return {
        "gpu_memory_gb": gpu_memory_gb,
        "model_memory_gb": round(model_memory_gb, 1),
        "overhead_gb": round(overhead_gb, 1),
        "available_for_kv_gb": round(available_for_kv, 1),
        "max_total_tokens": max_tokens,
        "max_users_at_2k": max_tokens // 2048,
        "max_users_at_4k": max_tokens // 4096,
        "max_users_at_32k": max_tokens // 32768,
    }
```

## นำไปใช้ (Use It)

กับ vLLM:

```python
from vllm import LLM, SamplingParams

llm = LLM(
    model="meta-llama/Meta-Llama-3-70B-Instruct",
    tensor_parallel_size=4,
    enable_prefix_caching=True,
    max_model_len=8192,
    gpu_memory_utilization=0.9,
)

params = SamplingParams(temperature=0.7, max_tokens=256)
outputs = llm.generate(["Explain inference optimization in one paragraph."], params)
```

กับ SGLang สำหรับ prefix caching + structured output:

```python
import sglang as sgl

@sgl.function
def classify(s, text):
    s += sgl.system("You are a classifier. Output JSON only.")
    s += sgl.user(f"Classify this text: {text}")
    s += sgl.assistant(sgl.gen("result", regex=r'\{"label": "(positive|negative|neutral)"\}'))

runtime = sgl.Runtime(model_path="meta-llama/Meta-Llama-3-70B-Instruct", tp_size=4)
sgl.set_default_backend(runtime)

results = classify.run_batch([
    {"text": "This product is amazing!"},
    {"text": "Terrible experience."},
    {"text": "It was okay I guess."},
])
```

กับ TensorRT-LLM:

```python
import tensorrt_llm
from tensorrt_llm.runtime import ModelRunner

runner = ModelRunner.from_dir("./llama-70b-trt-engine/", rank=0)

outputs = runner.generate(
    batch_input_ids=[tokenizer.encode("Explain KV caching.")],
    max_new_tokens=256,
    temperature=0.7,
)
```

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น:
- `outputs/skill-inference-optimization.md` -- skill สำหรับวินิจฉัยและปรับแต่งการเสิร์ฟ inference ของ LLM

## แบบฝึกหัด (Exercises)

1. ปรับแก้ตัววัดหน่วยความจำของ KV cache ให้เปรียบเทียบการ quantize KV cache แบบ FP16, FP8 และ INT4 สำหรับ Llama 3 70B ที่ context 4K ให้คำนวณจำนวนผู้ใช้พร้อมกันสูงสุดของแต่ละแบบบน 4xA100-80GB การ quantize KV เป็น INT4 ควรทำให้ความจุผู้ใช้เพิ่มขึ้นประมาณ 4 เท่า

2. ขยายตัวจำลอง continuous batching ให้ติดตาม GPU utilization (สัดส่วนของ batch slot ที่ถูกใช้ในแต่ละ step) วาดกราฟ utilization ตามเวลาทั้ง static batching และ continuous batching ด้วยคำขอ 50 รายการที่มีความยาว output เป็นไปตามการแจกแจงแบบ Pareto (shape=1.5, scale=20) continuous batching ควรรักษา utilization ให้มากกว่า 80%

3. เขียนเวอร์ชัน grouped-query attention (GQA) ของ KV cache โดยที่ `num_kv_heads < num_query_heads` Llama 3 70B ใช้ query head 64 ตัวแต่มี KV head เพียง 8 ตัว ให้คำนวณการประหยัดหน่วยความจำเทียบกับ full multi-head attention (ขนาด KV cache ลดลง 8 เท่า)

4. สร้าง prefix cache ที่ใช้การขับออกแบบ LRU ตั้ง max_entries เป็น 500 และสร้างคำขอ 1,000 รายการ โดย 60% ใช้ prefix ร่วมหนึ่งใน 5 prefix ที่พบบ่อย วัด hit rate และเปรียบเทียบกับ cache ที่ไม่จำกัดขนาด ถ้าการขับออกทำได้ดี hit rate ควรอยู่เหนือ 55%

5. ขยายตัวจำลอง speculative decoding ให้รองรับ tree-based speculation (แบบ EAGLE-2) แทนที่จะสร้างเป็นสายโซ่เดียวของ K draft token ให้สร้างต้นไม้ของ candidate (เช่น แตก 2 สาขาในแต่ละระดับ 3 ระดับ ได้ leaf candidate 8 ตัว) เปรียบเทียบจำนวน token ที่ถูกยอมรับทั้งหมดต่อรอบการ verify กับ linear speculation

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|----------------------|
| Prefill | "การประมวลผล prompt" | การคำนวณ attention ของ input token ทั้งหมดพร้อมกัน เป็น compute-bound เพราะการคูณเมทริกซ์ทั้งก้อนทำให้ GPU core ทำงานเต็มที่ |
| Decode | "การสร้าง token" | การสร้าง token หนึ่งตัวต่อ forward pass โดยต้องอ่านน้ำหนักของโมเดลทั้งหมดทุกครั้ง เป็น memory-bound เพราะการคำนวณเสร็จก่อนที่น้ำหนักชุดถัดไปจะมาถึง |
| KV cache | "การ cache สถานะ attention" | การเก็บ key และ value projection ของ token ก่อนหน้าทั้งหมด เพื่อไม่ต้องคำนวณซ้ำในทุก decode step -- แลกหน่วยความจำกับการคำนวณ |
| Continuous batching | "Dynamic batching" | การใส่คำขอใหม่เข้าไปใน batch ที่กำลังทำงานทันทีที่คำขอใดคำขอหนึ่งเสร็จ โดยประเมินในทุก decode iteration แทนที่จะรอให้ทั้ง batch เสร็จก่อน |
| PagedAttention | "Virtual memory ของ KV cache" | การจัดสรร KV cache เป็นหน้าขนาดคงที่แทนที่จะเป็นบล็อกต่อเนื่อง ช่วยขจัดการแตกกระจายของหน่วยความจำและทำให้ใช้ copy-on-write กับ prefix ที่ใช้ร่วมกันได้ |
| Speculative decoding | "Draft และ verify" | การใช้โมเดล draft ที่เร็วเสนอ token หลายตัว แล้ว verify ทั้งหมดใน forward pass เดียวของ target model -- ให้ผลลัพธ์ตรงทางคณิตศาสตร์ และเร็วขึ้น 2-3 เท่า |
| EAGLE | "Self-speculative decoding" | รูปแบบของ speculative decoding ที่เทรน head ขนาดเล็กจาก hidden state ของ target model เอง ได้ acceptance rate สูงกว่าการใช้โมเดล draft แยกต่างหาก |
| Prefix caching | "การนำ KV ของ system prompt กลับมาใช้" | การเก็บ KV cache entry ที่คำนวณแล้วสำหรับ prefix ที่พบบ่อย (system prompt, few-shot example) และนำกลับมาใช้ข้ามคำขอ เพื่อข้ามการ prefill ที่ซ้ำซ้อน |
| Ops:byte ratio | "Arithmetic intensity" | อัตราส่วนของจำนวน operation การคำนวณต่อไบต์หน่วยความจำที่อ่าน ใช้ตัดสินว่า workload เป็น compute-bound (ค่าสูง) หรือ memory-bound (ค่าต่ำ) |
| Time to first token | "TTFT" | ระยะเวลาตั้งแต่ได้รับคำขอจนถึงการสร้าง output token แรก -- ส่วนใหญ่ถูกกำหนดโดยเวลา prefill เมื่อ prompt ยาว |

## อ่านเพิ่มเติม (Further Reading)

- Kwon et al., "Efficient Memory Management for Large Language Model Serving with PagedAttention" (2023) -- บทความของ vLLM ที่แนะนำการจัดการ KV cache แบบ paged ซึ่งปัจจุบันเป็นมาตรฐานของอุตสาหกรรมสำหรับการเสิร์ฟ inference
- Leviathan et al., "Fast Inference from Transformers via Speculative Decoding" (2023) -- บทความพื้นฐานที่พิสูจน์ว่า speculation แบบ draft-verify ให้การกระจายของ target model ที่ถูกต้องตรงทุกประการ พร้อมความเร็วเพิ่ม 2-3 เท่า
- Li et al., "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty" (2024) -- ได้ acceptance rate สูงขึ้นด้วยการเทรน head บน feature ของ target model เอง แทนที่จะใช้โมเดล draft แยก
- Zheng et al., "SGLang: Efficient Execution of Structured Language Model Programs" (2024) -- แนะนำ RadixAttention สำหรับ prefix caching และโมเดลการเขียนโปรแกรมสำหรับ LLM program ที่เรียกหลายครั้ง
- Williams et al., "Roofline: An Insightful Visual Performance Model for Multicore Architectures" (2009) -- บทความ roofline ต้นฉบับที่ทำให้กรอบ ops:byte เป็นทางการ สำหรับการใช้เหตุผลเกี่ยวกับคอขวดของ compute เทียบกับ memory
