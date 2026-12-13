# การแยก Prefill/Decode — NVIDIA Dynamo และ llm-d (Disaggregated Prefill/Decode — NVIDIA Dynamo and llm-d)

> Prefill ถูกจำกัดด้วย compute ส่วน decode ถูกจำกัดด้วย memory การรันทั้งสองอย่างบน GPU ตัวเดียวกันทำให้สูญเสียทรัพยากรไปหนึ่งอย่าง Disaggregation แยกทั้งสองส่วนไปไว้ใน pool แยกกัน และส่ง KV cache ระหว่างกันผ่าน NIXL (RDMA/InfiniBand หรือ TCP สำรอง) NVIDIA Dynamo (ประกาศที่ GTC 2025, GA เวอร์ชัน 1.0) ทำงานอยู่เหนือ vLLM/SGLang/TRT-LLM โดย Planner Profiler กับ SLA Planner จะปรับอัตราส่วน prefill:decode ให้อัตโนมัติเพื่อให้ได้ตาม SLO NVIDIA เผยแพร่ตัวเลขการเพิ่มประสิทธิภาพ throughput ในระดับประมาณนี้ โดย developer.nvidia.com (2025-06) แสดงว่า DeepSeek-R1 MoE บน GB200 NVL72 + Dynamo เพิ่มขึ้นประมาณ 6 เท่าในระดับ medium-latency ส่วนหน้าผลิตภัณฑ์ Dynamo บน developer.nvidia.com (ไม่ระบุวันที่) โฆษณาว่า MoE throughput บน GB300 NVL72 + Dynamo เพิ่มขึ้นได้สูงสุด 50 เท่าเมื่อเทียบกับ Hopper ตัวเลข "30x" เป็นค่ารวมจากรายงานของชุมชนเกี่ยวกับ stack Blackwell เต็มรูปแบบ + Dynamo + DeepSeek-R1 เราไม่พบแหล่งข้อมูลหลักที่ระบุว่า 30x พอดี จึงควรมองเป็นแนวโน้มเชิงทิศทาง llm-d (Red Hat + AWS) เป็น Kubernetes-native: prefill / decode / router เป็น Service อิสระ โดยมี HPA แยกตาม role llm-d 0.5 เพิ่ม hierarchical KV offloading, cache-aware LoRA routing, UCCL networking และ scale-to-zero ด้านต้นทุน: การรวบรวมข้อมูลภายในจากการเปิดเผยข้อมูลของลูกค้าหลายราย ชี้ว่าการเปลี่ยนจากการเสิร์ฟแบบ colocated มาเป็น disaggregated ด้วย Dynamo ภายใต้ SLA เดิม อาจประหยัดได้ 30–40% ($2M-class inference spend (i.e., $600-800K/ปี) อย่างไรก็ตามตัวเลข $2M→$600-800K โดยเฉพาะเป็นค่าประกอบภายใน ไม่ใช่กรณีศึกษาที่เผยแพร่ จึงใช้เป็นจุดอ้างอิงในระดับความขนาด ไม่ใช่แหล่งอ้างอิง Prompt สั้น (<512 tokens, output สั้น) ไม่คุ้มกับต้นทุนการส่งข้อมูล

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy disaggregated-vs-colocated simulator)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 17 · 08 (Inference Metrics)
**Time:** ~75 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม prefill กับ decode จึงต้องการการจัดสรร GPU ที่เหมาะสมต่างกัน และวัดปริมาณการสูญเสียเมื่อรันรวมกัน
- วาดไดอะแกรมสถาปัตยกรรม disaggregated ได้: prefill pool, decode pool, การส่ง KV ผ่าน NIXL และ router
- ระบุเงื่อนไขที่ disaggregation ไม่คุ้มค่า (prompt สั้น, output สั้น)
- แยกความต่างระหว่าง NVIDIA Dynamo (ทำงานอยู่เหนือ stack) กับ llm-d (Kubernetes-native) และจับคู่แต่ละตัวกับบริบทการปฏิบัติงานที่เหมาะสม

## ปัญหา (The Problem)

คุณรัน Llama 3.3 70B บน H100 จำนวน 8 ตัว ภายใต้ workload แบบผสม (prompt ยาว + output สั้น) GPU จะว่างระหว่าง decode เพราะ compute ส่วนใหญ่ถูกใช้ไปกับ prefill ภายใต้ workload อีกแบบ (prompt สั้น + output ยาว) จะเกิดสิ่งตรงกันข้าม การรัน prefill กับ decode รวมกันหมายความว่าคุณต้องจัดหาทรัพยากรเกินความจำเป็นทั้งสองส่วน

ผลต่อต้นทุน: 20-40% ของเวลา GPU ถูกเสียไปกับทรัพยากรที่ผิดชนิด คุณกำลังซื้อ compute ของ H100 เพื่อรัน decode ที่ถูกจำกัดด้วย memory หรือซื้อ bandwidth ของ HBM บน H100 เพื่อรัน prefill ที่ถูกจำกัดด้วย compute ทั้งสองกรณีเป็นการสิ้นเปลืองที่แพง

Disaggregation แยก prefill และ decode ไปไว้ใน pool ที่มีขนาดเหมาะกับคอขวดของแต่ละส่วน KV cache ถูกส่งจาก prefill pool ไปยัง decode pool ผ่าน interconnect ที่มี bandwidth สูง

## แนวคิด (The Concept)

### ทำไมคอขวดถึงต่างกัน

**Prefill** — รัน transformer กับ prompt อินพุตทั้งหมดในการ forward ครั้งเดียว การคูณเมทริกซ์เป็นส่วนหลัก ถูกจำกัดด้วย compute FP8 ของ H100 ให้ throughput ที่ใช้ได้ประมาณ 2000 TFLOPS ประสิทธิภาพของ batch ดี เพราะการ forward ครั้งเดียวประมวลผลหลาย token พร้อมกัน

**Decode** — สร้าง token ทีละตัว และอ่านน้ำหนักทั้งหมดในทุกรอบ ถูกจำกัดด้วย memory bandwidth HBM3 ให้ประมาณ 3 TB/s ประสิทธิภาพของ batch จะดีก็ต่อเมื่อมี concurrency สูง เพราะการอ่านน้ำหนักถูกเฉลี่ยออกไปตาม batch

การรวมทั้งสองส่วนเข้าด้วยกันหมายความว่าคุณซื้อ GPU ที่ปรับให้เหมาะกับทั้งสองอย่าง H100 ทำได้ดีในทั้งสองด้าน แต่ราคาเท่ากันไม่ว่าจะซื้อแบบไหน เมื่อขยายขนาดระบบ คุณอาจต้องการ prefill pool บน H100 ที่เน้น compute และ decode pool บน H200 ที่เน้น memory หรือใช้ quantization แบบเข้มข้น

### สถาปัตยกรรม

```
            ┌──────────────┐
  Request → │    Router    │ ───────────────────────┐
            └──────┬───────┘                        │
                   │                                │
                   ▼ (prompt only)                  │
            ┌──────────────┐    KV cache    ┌───────▼──────┐
            │ Prefill pool │ ─── NIXL ────► │ Decode pool  │
            │  (compute)   │                │  (memory)    │
            └──────────────┘                └──────┬───────┘
                                                   │ tokens
                                                   ▼
                                                 Client
```

NIXL เป็น transport ระหว่าง node ของ NVIDIA ใช้ RDMA/InfiniBand เมื่อมี และ TCP เป็นทางสำรองเมื่อไม่มี Latency ของการส่งข้อมูลมีอยู่จริง โดยทั่วไปอยู่ที่ 20-80 ms สำหรับ KV cache ของ prompt 4K token บน 70B FP8 นี่คือเหตุผลที่ prompt สั้นไม่คุ้มกับ disaggregation เพราะต้นทุนการส่งข้อมูลสูงกว่าสิ่งที่ประหยัดได้

### Dynamo เทียบกับ llm-d

**NVIDIA Dynamo** (ประกาศที่ GTC 2025, GA เวอร์ชัน 1.0):
- ทำงานอยู่เหนือ vLLM, SGLang, TRT-LLM ในฐานะ orchestrator
- Planner Profiler วัด workload และ SLA Planner ตั้งค่าอัตราส่วน prefill:decode ให้อัตโนมัติ
- แกนหลักเขียนด้วย Rust และขยายต่อด้วย Python
- Throughput: NVIDIA รายงาน 6 เท่าสำหรับ DeepSeek-R1 MoE บน GB200 NVL72 + Dynamo ในระดับ medium-latency (developer.nvidia.com, 2025-06) ส่วนรายงานจากชุมชนเรื่อง "สูงสุด 30 เท่า" บน stack Blackwell + Dynamo + DeepSeek-R1 เต็มรูปแบบยังไม่มีแหล่งข้อมูลหลักเพียงแหล่งเดียว ควรมองเป็นแนวโน้มเชิงทิศทาง
- GB300 NVL72 + Dynamo: MoE throughput สูงสุด 50 เท่าเมื่อเทียบกับ Hopper ตามหน้าผลิตภัณฑ์ Dynamo (developer.nvidia.com, ไม่ระบุวันที่)

**llm-d** (Red Hat + AWS, Kubernetes-native):
- Prefill / decode / router เป็น Kubernetes Service แยกอิสระ
- HPA แยกตาม role โดยใช้สัญญาณ queue depth (prefill) / KV utilization (decode)
- `topologyConstraint packDomain: rack` จัด prefill+decode clique ไว้ใน rack เดียวกันเพื่อการส่ง KV ที่ bandwidth สูง
- llm-d 0.5 (2026): hierarchical KV offloading, cache-aware LoRA routing, UCCL networking, scale-to-zero

ใช้ Dynamo ถ้าคุณต้องการ orchestrator แบบ stack-above ที่ถูกจัดการให้ ใช้ llm-d ถ้าคุณต้องการ primitive แบบ Kubernetes-native และยึดมั่นกับระบบนิเวศ CNCF

### ด้านเศรษฐศาสตร์

ค่าประกอบภายใน (ไม่ใช่กรณีศึกษาที่เผยแพร่ ใช้เป็นจุดอ้างอิงในระดับความขนาด):

- ค่าใช้จ่าย inference $2M ต่อปี บนการเสิร์ฟแบบ colocated
- เปลี่ยนมาใช้ disaggregated ด้วย Dynamo
- ปริมาณ request เท่าเดิม และ P99 latency SLA เท่าเดิม
- ประหยัดที่รายงานได้: $600K–$800K ต่อปี (ลดลง 30–40%)
- ไม่มีการเพิ่มฮาร์ดแวร์

ตัวเลขนี้เราประมวลผลจากการเปิดเผยข้อมูลของลูกค้าหลายราย ไม่ได้มาจากกรณีศึกษาเดียวที่อ้างอิงได้ ข้อมูลที่เผยแพร่ใกล้เคียงที่สุดคือ Baseten ที่รายงาน TTFT เร็วขึ้น 2 เท่า และ throughput สูงขึ้น 61% ด้วย Dynamo KV routing (baseten.co, 2025-10) และการคาดการณ์ของ VAST + CoreWeave ที่ 60–130% มากขึ้นต่อ token/$ ที่ KV hit rate 40–60% (vastdata.com, 2025-12) การประหยัดมาจากการปรับขนาดแต่ละ pool ให้พอดี workload ที่ prefill หนัก (RAG ที่มี prefix 8K+) ได้ประโยชน์มากกว่า workload ที่สมดุล

### เมื่อไม่ควรแยก

- Prompt < 512 tokens และ output < 200 tokens: ต้นทุนการส่งข้อมูลสูงกว่าประโยชน์ที่ได้
- Cluster ขนาดเล็ก (< 4 GPU): จำนวน pool ที่แตกต่างกันไม่พอ
- ทีมไม่สามารถดูแล GPU pool สองชุดพร้อมการ scale แยกตาม role: Dynamo ช่วยได้ แต่ไม่ได้ง่ายนัก
- ไม่มี RDMA fabric: ต้นทุนการส่งข้อมูลผ่าน TCP หนักกว่า

### Router ทำงานร่วมกับ Phase 17 · 11

Router ของ disaggregation รู้จัก KV cache (Phase 17 · 11) request จะถูกส่งไปยัง decode pool ที่ถือ prefix ของมันอยู่ หากไม่มี match request จะไหลจาก prefill ไป decode ทั้ง hit rate และ disaggregation ส่งผลต่อกันแบบทบต้น โดย cache-aware router เป็นตัวกำหนดว่าต้องทำ prefill ใหม่หรือไม่

### MoE บน Blackwell คือจุดที่ตัวเลขจริงอยู่

GB300 NVL72 + Dynamo แสดง MoE throughput เป็น 50 เท่าเมื่อเทียบกับ baseline ของ Hopper การ routing ของ expert ใน MoE ใช้ compute มากตอน prefill แต่ใช้ memory มากตอน decode (expert cache) ดังนั้น disaggregation จึงได้ประโยชน์ซ้อนสองชั้น การเสิร์ฟโมเดล frontier ในปี 2026 ส่วนใหญ่เป็น MoE (DeepSeek-V3 และ GPT-5 รุ่นย่อยในอนาคต)

### ตัวเลขที่ควรจำ

ตัวเลข benchmark เปลี่ยนแปลงได้ NVIDIA และ inference stack เผยแพร่ผลลัพธ์ที่อัปเดตทุกไตรมาส ควรตรวจสอบใหม่ก่อนนำไปอ้างอิง

- DeepSeek-R1 บน GB200 NVL72 + Dynamo: throughput ประมาณ 6 เท่าเทียบกับ baseline ในระดับ medium-latency (developer.nvidia.com, 2025-06) ส่วนรายงาน "สูงสุด 30 เท่า" จากชุมชนบน stack Blackwell + Dynamo เต็มรูปแบบเป็นค่ารวมเชิงทิศทางที่ไม่มีแหล่งข้อมูลหลักเพียงแหล่งเดียว
- GB300 NVL72 + Dynamo: MoE throughput สูงสุด 50 เท่าเทียบกับ Hopper (developer.nvidia.com, ไม่ระบุวันที่)
- ค่าประมาณการประหยัด (ค่าประกอบภายใน ไม่ใช่กรณีศึกษาเดียว): ค่าใช้จ่ายประจำปี $600-800K/year off a $2M ภายใต้ SLA เดิม
- เกณฑ์ของ disaggregation: prompt > 512 tokens และ output > 200 tokens
- การส่ง KV ผ่าน NIXL: 20-80 ms สำหรับ KV ของ prompt 4K บน 70B FP8

```figure
prefill-decode-split
```

## ลองใช้งาน (Use It)

`code/main.py` จำลองการเสิร์ฟแบบ colocated เทียบกับ disaggregated รายงาน throughput, ต้นทุนต่อ request และจุดตัดตามความยาว prompt

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-disaggregation-decider.md` โดยรับ workload และ cluster เป็นอินพุต แล้วตัดสินว่าควรใช้ disaggregation หรือไม่

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` disaggregation เอาชนะ colocation ที่ความยาว prompt เท่าไร
2. ออกแบบ prefill pool และ decode pool สำหรับบริการ RAG ที่มี prefix P99 ยาว 8K และ output 300
3. Dynamo เทียบกับ llm-d: เลือกหนึ่งตัวสำหรับทีมที่ใช้ Kubernetes อย่างเดียวและไม่มีความต้องการด้าน Python runtime
4. คำนวณต้นทุนการส่ง KV: prefill 4K บน 70B FP8 ≈ KV 500 MB ที่ RDMA 100 GB/s การส่งใช้เวลา 5 ms ที่ TCP 10 GB/s ใช้เวลา 50 ms ปัจจัยใดสำคัญต่อ SLA ของคุณ
5. การ routing ของ expert ใน MoE เปลี่ยนรูปแบบการเข้าถึง KV disaggregation ทำงานอย่างไรกับ MoE ที่เปิดใช้ expert ต่างกันในแต่ละ token
## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| Disaggregated serving | "split prefill/decode" | แยก GPU pool ออกเป็นรายเฟส แต่ละเฟสมี pool ของตัวเอง |
| NIXL | "NVIDIA transport" | การถ่ายโอน KV ข้าม node ของ Dynamo (RDMA/TCP) |
| NVIDIA Dynamo | "the orchestrator" | ตัวประสานงานระดับ stack เหนือ vLLM/SGLang/TRT-LLM |
| llm-d | "Kubernetes native" | stack disaggregated บน K8s ของ Red Hat และ AWS |
| Planner Profiler | "Dynamo auto-config" | วัด workload และกำหนดอัตราส่วนของ pool |
| SLA Planner | "Dynamo policy" | จับคู่อัตรา prefill:decode โดยอัตโนมัติเพื่อให้ตรงตาม SLO |
| `packDomain: rack` | "llm-d topology" | วาง prefill และ decode ไว้ใน rack เดียวกันเพื่อให้ KV ถ่ายโอนเร็ว |
| UCCL | "unified collective" | เลเยอร์ networking ของ llm-d 0.5 สำหรับการ scale-to-zero |
| MoE expert routing | "expert per token" | รูปแบบของ DeepSeek-V3; disaggregation ช่วยได้ |

## อ่านเพิ่มเติม (Further Reading)

- [NVIDIA — Introducing Dynamo](https://developer.nvidia.com/blog/introducing-nvidia-dynamo-a-low-latency-distributed-inference-framework-for-scaling-reasoning-ai-models/)
- [NVIDIA — Disaggregated LLM Inference on Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/)
- [TensorRT-LLM Disaggregated Serving blog](https://nvidia.github.io/TensorRT-LLM/blogs/tech_blog/blog5_Disaggregated_Serving_in_TensorRT-LLM.html)
- [llm-d GitHub](https://github.com/llm-d/llm-d)
- [llm-d 0.5 release notes](https://github.com/llm-d/llm-d/releases)
