# ภายในของ serving engine: PagedAttention, continuous batching, chunked prefill (Serving Engine Internals — PagedAttention, Continuous Batching, Chunked Prefill)

> throughput ของ serving engine สมัยใหม่อาศัยค่าเริ่มต้นสามอย่างที่ทบต้นกัน ไม่ใช่เทคนิคเดียว PagedAttention เปิดอยู่เสมอ continuous batching แทรก request ใหม่เข้าไปใน batch ที่กำลังทำงานอยู่ระหว่าง decode iteration แต่ละรอบ chunked prefill หั่น prompt ที่ยาวออกเป็นชิ้น เพื่อไม่ให้ decode token ต้องอดรอ prefill เปิดทั้งสามอย่างพร้อมกัน แล้ว Llama 3.3 70B FP8 บน H100 SXM5 ตัวเดียวจะทำได้ 2,200-2,400 tok/s ที่ 128 concurrent ซึ่งสูงกว่าค่าเริ่มต้นของ vLLM เองราว 25% และเร็วกว่า PyTorch loop แบบธรรมดา 3-4 เท่า บทเรียนนี้อ่าน scheduler และ attention kernel ของ vLLM ซึ่งเป็น reference engine ของทั้งสามเทคนิค ในระดับที่คุณวาด diagram ได้ และจบด้วย continuous batcher ขนาดเล็กใน `code/main.py` ที่จัดตาราง prefill และ decode เหมือนที่ vLLM ทำ

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy continuous batching scheduler)
**Prerequisites:** Phase 17 · 01 (Model Serving), Phase 11 (LLM Engineering)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย PagedAttention ในฐานะตัวจัดสรร KV cache: blocks, block tables และเหตุผลที่ fragmentation ยังต่ำกว่า 4% ที่ production load
- วาด diagram ของ continuous batching ในระดับ iteration: sequence ที่เสร็จแล้วออกจาก batch อย่างไร และ sequence ใหม่เข้ามาอย่างไรโดยไม่ต้องรอให้ batch ว่างก่อน
- อธิบาย chunked prefill ในหนึ่งประโยค และระบุ latency metric ที่มันปกป้อง (คำใบ้: คือ ITL tail ของ decode ที่ทำงานพร้อมกัน ไม่ใช่ mean throughput)
- ตรวจสอบการผสม feature ของ vLLM กับ compatibility matrix ของเวอร์ชันที่คุณใช้ ก่อนเปิดทุก optimization พร้อมกัน

## ปัญหา (The Problem)

loop ของ PyTorch ที่ serve แบบธรรมดาจะประมวลผลทีละ request: tokenize, prefill, decode จนถึง EOS แล้วส่งผลลัพธ์กลับ ถ้ามีผู้ใช้คนเดียวก็ยังใช้ได้ แต่ถ้ามีหนึ่งร้อยคน มันก็คือคิวของคนที่ต้องอดทนรอ วิธีแก้ที่เห็นได้ชัดคือ static batching ซึ่งเติม padding ให้ทุก request ให้ยาวเท่า prompt ที่ยาวที่สุดในหน้าต่าง เติม padding ให้ทุก decode ให้ยาวเท่า output ที่คาดว่ายาวที่สุด และทำให้ทั้ง batch ต้องรอ sequence ที่ช้าที่สุด คุณจ่ายค่า padding ที่ไม่ได้ใช้จริง และ request ที่เร็วต้องรอ request ที่ช้า

vLLM แก้ปัญหาสามอย่างพร้อมกัน PagedAttention หยุดไม่ให้ fragmentation ของ KV cache กินหน่วยความจำ GPU ไปถึง 60-80% แบบที่การจัดสรรแบบ contiguous แบบเดิมทำ continuous batching ให้ request เข้าและออกจาก batch ได้ระหว่าง decode iteration แต่ละรอบ ทำให้ batch เต็มไปด้วยงานจริงตลอดเวลา chunked prefill หั่น prompt 32k token ออกเป็นชิ้นละราว 512 token ที่สลับกับ decode ทำให้ prompt ยาวหนึ่งอันไม่ไปหยุด decode token ทุกตัวบน GPU

ค่าเริ่มต้นของการ production ในปี 2026 คือเปิดทั้งสามอย่าง คุณต้องเข้าใจว่าแต่ละอย่างทำอะไร เพราะความล้มเหลวทั้งหมดอยู่ที่ scheduler ไม่ได้อยู่ที่ตัวโมเดล

## แนวคิด (The Concept)

### PagedAttention ในฐานะระบบหน่วยความจำเสมือน

KV cache ต่อ sequence มีขนาด `num_layers × 2 × num_heads × head_dim × seq_len × bytes_per_element` สำหรับ Llama 3.3 70B ที่ 8192 token จะอยู่ราว 1.25 GB ต่อ sequence ใน BF16 ถ้าคุณสำรอง slot 8192 ไว้ล่วงหน้าให้ทุก request แต่ request เฉลี่ยใช้แค่ 1500 token คุณจะเสีย HBM ที่สำรองไว้ไปราว 82% การ batch แบบเดิมจ่ายค่าเสียเปล่านี้

PagedAttention ยืมแนวคิดมาจาก virtual memory ของ OS KV cache ไม่ได้เป็นก้อนต่อเนื่องต่อ sequence แต่ถูกจัดสรรเป็นบล็อกขนาดคงที่ (ค่าเริ่มต้น 64 token ใน vLLM v0.34.0 และ 16 token กับ backend ROCm `ROCM_ATTN`) แต่ละ sequence มี block table ที่แมปตำแหน่ง token เชิงตรรกะไปยัง physical block ID เมื่อ sequence โตจนเกินบล็อกที่จัดสรรไว้ ก็จะเพิ่มบล็อกอีกหนึ่ง เมื่อจบ บล็อกของมันจะถูกคืนเข้า pool

fragmentation ลดลงจาก 60-80% (แบบเดิม) เหลือต่ำกว่า 4% (PagedAttention) คุณไม่ต้องเปิด PagedAttention ด้วย flag เพราะมันเป็น allocator เดียวที่ vLLM มีให้ ตัวปรับค่าคือ `--gpu-memory-utilization` ซึ่งเป็นสัดส่วนของ HBM ของ GPU ที่ vLLM instance หนึ่งตัวใช้ได้ทั้งหมด KV block จะได้ส่วนที่เหลือจากสัดส่วนนี้หลังหักน้ำหนักโมเดลและ activation ออกไป ดังนั้นค่า 0.5 จำกัด instance ทั้งหมดไว้ที่ครึ่งหนึ่งของการ์ด ใน vLLM v0.34.0 ค่าเริ่มต้นคือ 1.0 เมื่อใช้ extensible KV cache ซึ่งเปิดเป็นค่าเริ่มต้นบน CUDA และ ROCm และกำหนดขนาด cache จากหน่วยความจำว่างที่วัดได้ และเป็น 0.92 เมื่อใช้การประมาณขนาดแบบเก่า ในกรณี extensible cache ปกติให้ปล่อยค่านี้ไว้ไม่ตั้งค่า มีข้อยกเว้นหนึ่งสำหรับการจำกัดนี้ เมื่อตั้ง `--kv-cache-memory-bytes` vLLM จะกำหนดขนาด KV cache เป็นจำนวนไบต์เท่านั้น และจะไม่สนใจ `--gpu-memory-utilization` ดังนั้นค่า 0.5 จะไม่จำกัด instance ไว้ที่ครึ่งการ์ดอีกต่อไป

### Continuous batching ในระดับ iteration

"dynamic batching" แบบเก่ารอช่วงเวลาหนึ่ง (เช่น 10 ms) เพื่อให้ batch เต็ม แล้วรัน prefill + decode + decode + decode จนทุก sequence เสร็จ sequence ที่เร็วจะออกไปก่อนและนั่งว่างรอขณะที่ GPU ทำ sequence ที่ช้าให้เสร็จ

continuous batching ทำงานระหว่าง decode step แต่ละรอบ ให้เรียกชุดของ sequence ที่กำลังรันอยู่ว่า `RUNNING` list ในแต่ละ iteration:

1. sequence ใดก็ตามใน `RUNNING` ที่เพิ่งถึง EOS หรือ max_tokens จะถูกลบออก
2. scheduler ตรวจดู waiting queue ถ้ามี KV block ว่าง ก็จะรับ sequence ใหม่เข้ามา (prefill หรือ resume)
3. forward pass รันกับทุกอย่างที่อยู่ใน `RUNNING` ตอนนี้ และแต่ละ sequence จะให้ token ใหม่หนึ่งตัว

ขนาด batch ไม่เคยถูก pad ให้เป็นจำนวนคงที่ sequence ที่อยู่คนละตำแหน่งใน output ของตัวเองจะใช้ forward pass แบบ fused ร่วมกัน ใน vLLM ปี 2026 เรียกสิ่งนี้ว่า `V1 scheduler` ข้อกำหนดสำคัญคือ scheduler รันหนึ่งครั้งต่อ decode iteration ไม่ใช่หนึ่งครั้งต่อ request

### Chunked prefill ปกป้องส่วนหางของ ITL

Prefill เป็น compute-bound prompt 32k token บน Llama 3.3 70B ใช้เวลาราว 800 ms ของ prefill ล้วน ๆ บน H100 หนึ่งตัว ระหว่างที่ prefill ทำงาน decode token ของ sequence อื่นทุกตัวใน batch ต้องรอ ในลูปการ serve latency ของ token แรก (TTFT) ของ prompt ยาวหนึ่งอันจะกลายเป็นการกระตุกของ inter-token latency (ITL) สำหรับผู้ใช้อีกหลายสิบคน

chunked prefill แบ่ง prefill ออกเป็นชิ้นขนาดคงที่ (ค่าเริ่มต้น 512 token) และจัดตารางแต่ละชิ้นเป็นหน่วยหนึ่ง ระหว่างแต่ละชิ้น scheduler สามารถเดิน decode sequence ไปได้ทีละหนึ่ง token คุณแลกค่า prefill latency ที่เพิ่มขึ้นเล็กน้อย (ราวไม่กี่ ms ต่อชิ้น) กับ jitter ของ decode ที่ลดลงมาก P99 ITL ภายใต้ mixed load ลดจากราว 50 ms เหลือราว 15 ms ใน benchmark ที่เผยแพร่

### ค่าเริ่มต้นทั้งสามทำงานร่วมกัน

ทั้งสาม feature ต่างก็ต้องพึ่งกัน PagedAttention ให้ scheduler มี KV resource ที่ละเอียดไว้แลกเปลี่ยน continuous batching ต้องการ resource ที่ละเอียดนั้น เพื่อให้การรับ sequence ใหม่ไม่บังคับให้ต้องจัดลำดับใหม่ทั้งระบบ chunked prefill เป็นการตัดสินใจที่ scheduler ทำบน list `RUNNING` เดียวกัน มันเป็นเพียงนโยบาย scheduler อีกหนึ่งข้อ ไม่ใช่ระบบแยกต่างหาก

คุณไม่จำเป็นต้องรู้ทุก flag สิ่งที่คุณต้องรู้คือ scheduler กำลังเพิ่มประสิทธิภาพอะไร คือ goodput ภายใต้งบ KV-block โดยมีเงื่อนไขว่าต้องหั่น prefill เป็นชิ้นด้วย chunked prefill

### ตรวจสอบ compatibility matrix

ตรวจทุกการผสม feature กับ compatibility matrix ของเวอร์ชัน vLLM ที่คุณใช้อยู่ก่อนเปิดทั้งหมดพร้อมกัน เพราะสิ่งที่ผสมกันได้เปลี่ยนไปในแต่ละ release ใน v0.18.0 feature matrix ระบุว่า speculative decoding เข้ากันได้กับ chunked prefill และ prefix caching ส่วนหน้า speculative-decoding ระบุความไม่เข้ากันที่รู้แล้วสองข้อ คือ pipeline parallelism ถึง v0.15.0 และ draft-model speculation ถึง v0.10.0 สำหรับวิธี draft เอง ค่าเริ่มต้นปี 2026 มักเป็น EAGLE-3 (`"method": "eagle3"`) ซึ่งครอบคลุมในหัวข้อ Phase 17 · 05

### ตัวเลขที่ควรจำ

- Llama 3.3 70B FP8, H100 SXM5, 128 concurrent, เปิดทั้งสามอย่าง: 2,200-2,400 tok/s
- โมเดลเดียวกัน vLLM ค่าเริ่มต้น (ไม่มี chunked prefill): ราว 1,800 tok/s
- โมเดลเดียวกัน forward loop ของ PyTorch แบบธรรมดา: ราว 600 tok/s
- fragmentation ที่สูญเปล่าภายใต้ PagedAttention ที่ production load: <4%
- P99 ITL ภายใต้ mixed load: ราว 15 ms ด้วย chunked prefill และราว 50 ms โดยไม่มี

### หน้าตาของ scheduler

```
while True:
    finished = [s for s in RUNNING if s.is_done()]
    for s in finished: release_blocks(s); RUNNING.remove(s)

    while WAITING and have_free_blocks_for(WAITING[0]):
        s = WAITING.pop(0)
        allocate_initial_blocks(s)
        RUNNING.append(s)

    # schedule prefill chunks + decode in one batch
    batch = []
    for s in RUNNING:
        if s.in_prefill:
            batch.append(next_prefill_chunk(s))   # e.g. 512 tokens
        else:
            batch.append(decode_one_token(s))     # 1 token

    run_forward(batch)                            # one fused GPU call
```

`code/main.py` คือ loop นี้ทั้งหมดใน Python ของ stdlib โดยใช้จำนวน token ปลอมและ forward latency ปลอม เมื่อรันจะเห็นว่า chunked prefill ทำให้ decode sequence ยังทำงานต่อได้ระหว่าง prefill ที่ยาว

```figure
tensor-parallel
```

## การใช้งาน (Use It)

`code/main.py` จำลอง scheduler แบบ vLLM ที่เปิดปิด feature ได้ ให้รันเพื่อดู:

- โหมด `NAIVE`: หนึ่ง request ต่อครั้ง ไม่มี batching
- โหมด `STATIC`: pad แล้วรอ เป็น classic batching
- โหมด `CONTINUOUS`: การรับและปล่อยในระดับ iteration
- โหมด `CONTINUOUS + CHUNKED`: prefill slice สลับกับ decode

output แสดง throughput รวม (token ต่อวินาทีเสมือน) TTFT เฉลี่ย และ P99 ITL แถว `CONTINUOUS + CHUNKED` ควรชนะบน mixed traffic

## สิ่งที่ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-vllm-scheduler-reader.md` เมื่อได้ serving config (ขนาด batch, KV memory utilization, ขนาด chunked prefill, speculative config) มันจะให้การวินิจฉัย scheduler ว่าค่าเริ่มต้นตัวไหนในสามตัวเป็นคอขวด และควรปรับอะไร

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เปรียบเทียบ `STATIC` กับ `CONTINUOUS` บน workload ที่มี request สั้นและยาวปนกัน ช่องว่าง throughput มาจากไหน ประสิทธิภาพของ prefill, ประสิทธิภาพของ decode หรือ tail latency
2. แก้ไข toy scheduler ให้เพิ่ม `--max-num-batched-tokens` ค่าที่เหมาะสมสำหรับ H100 ที่รัน Llama 3.3 70B FP8 คืออะไร (คำใบ้: ค่านี้ขึ้นกับขนาด KV block และจำนวน block ว่าง ไม่ใช่ HBM ดิบ)
3. อ่าน release notes ของ vLLM v0.18.0 อีกครั้ง การผสม flag แบบใดบ้างที่ใช้ร่วมกันไม่ได้ ให้ระบุรายการ
4. คำนวณ fragmentation ที่สูญเปล่าของ KV cache สำหรับ trace ของ 1,000 request ที่มี output เฉลี่ย 1,500 token และ std 600 token ภายใต้ (a) การจัดสรรแบบ contiguous ต่อ request ที่ max 8192 และ (b) PagedAttention ที่ใช้บล็อกขนาด 16 token
5. อธิบายเป็นหนึ่งย่อหน้าว่าทำไม chunked prefill จึงช่วย P99 ITL แต่ไม่ได้ช่วย throughput เมื่อดูแยกต่างหาก ในทางปฏิบัติ ชัยชนะด้าน throughput มาจากไหน
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| PagedAttention | "เคล็ดลับ KV" | ตัวจัดสรร block ขนาดคงที่สำหรับ KV cache; fragmentation <4% |
| Block table | "page table" | แผนที่ต่อ sequence ที่แมปตำแหน่ง token เชิงตรรกะไปยัง KV block จริง |
| Continuous batching | "dynamic batching แบบที่ทำถูกต้อง" | การตัดสินใจรับและปล่อย request ทำในทุกรอบ decode |
| Chunked prefill | "การแบ่ง prefill" | แบ่ง prefill ที่ยาวเป็นช่วงละ 512 token สลับกับ decode |
| TTFT | "เวลาถึง token แรก" | Prefill + queue + network; ส่วนใหญ่ถูกกำหนดโดย prefill เมื่อ prompt ยาว |
| ITL | "latency ระหว่าง token" | เวลาระหว่าง decode token ที่ต่อเนื่องกัน; ส่วนใหญ่ขึ้นกับขนาด batch |
| Goodput | "throughput ที่ผ่าน SLO" | จำนวน request ต่อวินาทีที่ยังผ่านเป้า TTFT และ ITL (Phase 17 · 08 รายงานเป็นสัดส่วนของ request) |
| V1 scheduler | "scheduler ตัวใหม่" | scheduler ของ vLLM ในปี 2026; รัน continuous batching ร่วมกับ chunked prefill |
| `--gpu-memory-utilization` | "ปุ่มปรับหน่วยความจำ" | สัดส่วนของ HBM ที่ instance หนึ่งใช้ได้ทั้งหมด; KV block ได้ส่วนที่เหลือหลังจากหัก weights และ activations. ถูกละเว้นเมื่อมีการตั้งค่า `--kv-cache-memory-bytes` |

## การอ่านเพิ่มเติม (Further Reading)

- [เอกสาร vLLM — Speculative Decoding](https://docs.vllm.ai/en/latest/features/spec_decode/) — แหล่งข้อมูลทางการเกี่ยวกับความเข้ากันได้ของ chunked-prefill และ speculative-decoding.
- [Release Notes ของ vLLM (NVIDIA)](https://docs.nvidia.com/deeplearning/frameworks/vllm-release-notes/index.html) — รอบการปล่อยเวอร์ชันในปี 2026 และพฤติกรรมเฉพาะของแต่ละเวอร์ชัน.
- [Blog ของ vLLM — PagedAttention](https://blog.vllm.ai/2023/06/20/vllm.html) — บทความต้นฉบับที่ยังคงกำหนดวิธีคิดเกี่ยวกับ allocator.
- [เอกสาร PagedAttention (arXiv:2309.06180)](https://arxiv.org/abs/2309.06180) — การวิเคราะห์ fragmentation และการออกแบบ scheduler.
- [Aleksa Gordic — Inside vLLM](https://www.aleksagordic.com/blog/vllm) — คำอธิบาย V1 scheduler อย่างละเอียดพร้อม flame graph.
