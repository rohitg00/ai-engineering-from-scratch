# การคอมไพล์ inference แบบเฉพาะฮาร์ดแวร์ — FP8 และ NVFP4 บน Blackwell (Hardware-Specialized Inference Compilation — FP8 and NVFP4 on Blackwell)

> การคอมไพล์ inference แบบเฉพาะฮาร์ดแวร์แลกความสามารถในการพกพาไปกับ throughput และ TensorRT-LLM ซึ่งใช้ได้เฉพาะ NVIDIA และถูกจูนมาสำหรับ Blackwell เป็นตัวอย่างที่ชัดที่สุดว่าการแลกแบบนี้คุ้มค่า บน GB200 NVL72 ที่ใช้ Dynamo orchestration SemiAnalysis InferenceX วัดได้ $0.012 per million tokens on a 120B model in Q1-Q2 2026, against $0.09/M บน H100 + vLLM ซึ่งเป็นช่องว่างทางเศรษฐศาสตร์ 7 เท่า สแตกนี้ทบต้นจากฟอร์แมต floating-point สองแบบร่วมกับเทคนิคการ serve สองแบบ FP8 ยังจำเป็นสำหรับ KV cache และ attention kernel เพราะมี dynamic range ที่มันต้องการ ส่วน NVFP4 (4-bit microscaling) ใช้กับ weights และ activations และ multi-token prediction (MTP) กับ disaggregated prefill/decode เพิ่มอีก 2-3 เท่า โมเดลที่รองรับตั้งแต่วันแรก (Day-0) โหลดน้ำหนัก FP4 ได้โดยตรงโดยไม่ต้องแปลงหลังการเทรน ข้อควรระวังสำหรับทีม engineering ในปี 2026 คือ TRT-LLM เป็น open-source แต่ผูกกับ NVIDIA เท่านั้น ทั้ง CUDA และ Blackwell ดังนั้นการนำมาใช้คือการแลกความสามารถในการพกพากับ throughput คำนวณตัวเลขจากส่วนผสมของโมเดลและฮาร์ดแวร์ที่คุณมีก่อนตัดสินใจ

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy FP8/NVFP4 memory and cost calculator)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 10 · 13 (Quantization)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม FP8 ยังจำเป็นสำหรับ KV cache และ attention แม้ weights จะอยู่ในรูป NVFP4
- คำนวณ HBM footprint ของโมเดล frontier ภายใต้ BF16, FP8 และ NVFP4 และให้เหตุผลว่าการประหยัดมาจากไหน
- ระบุฟีเจอร์เฉพาะของ Blackwell ที่ TRT-LLM ใช้ประโยชน์ (FP4 วันแรก, MTP, disaggregated serving, all-to-all primitives)
- ตัดสินใจว่าเมื่อไรการผูกกับ NVIDIA ของ TRT-LLM คุ้มค่ากับช่องว่างต้นทุน 7 เท่าเมื่อเทียบกับ vLLM บน Hopper

## ปัญหา (The Problem)

แนวหน้าของเศรษฐศาสตร์ inference ในปี 2026 คือ "ได้กี่ token ต่อดอลลาร์" คำตอบขึ้นอยู่กับการเลือกสี่ชั้นที่ซ้อนกัน ได้แก่ เจเนอเรชันของฮาร์ดแวร์ (Hopper H100/H200 หรือ Blackwell B200/GB200) precision (BF16 → FP8 → NVFP4) serving engine (vLLM, SGLang หรือ TRT-LLM) และ orchestration (แบบธรรมดา, แบบ disaggregated หรือ Dynamo)

บน Hopper ที่ใช้ vLLM โมเดล MoE ขนาด 120B รันที่ประมาณ $0.09 per million tokens. On Blackwell with TRT-LLM + Dynamo, the same model runs at ~$0.012 ซึ่งถูกกว่า 7 เท่า ส่วนหนึ่งของช่องว่างนี้มาจากฮาร์ดแวร์ (Blackwell ให้ LLM throughput ต่อ GPU มากกว่า Hopper 11-15 เท่า) อีกส่วนมาจากสแตก ได้แก่ น้ำหนัก FP4, MTP draft, การแยก prefill/decode และ all-to-all ของ NVLink 5 สำหรับการสื่อสารระหว่าง expert ของ MoE

คุณไม่สามารถทำซ้ำสิ่งนี้นอกสแตกของ NVIDIA ได้ นี่คือการแลก เอาความสามารถในการพกพาไปแลกกับเศรษฐศาสตร์ ดังนั้นการเข้าใจว่าการเลือกในสแตกแต่ละอย่างให้ส่วนแบ่งของช่องว่างเท่าไรคือจุดประสงค์ของบทเรียนนี้

## แนวคิดหลัก (The Concept)

### ทำไม FP8 ยังเป็นขั้นต่ำสำหรับ KV cache

ความเข้าใจผิดที่พบบ่อยในปี 2026 คือการคิดว่า NVFP4 ใช้ได้ทุกที่ ซึ่งไม่จริง KV cache ต้องใช้ FP8 (floating point 8 บิต) เพราะเก็บ attention keys และ values ที่มี dynamic range กว้าง ถ้า quantize KV เป็น FP4 ความแม่นยำจะตกอย่างรุนแรง ส่วนหางของการกระจายจะหายไปและ attention score จะพังทลาย บิต exponent ของ FP8 ทำให้ KV cache มีช่วงค่าที่จำเป็น

NVFP4 (ปี 2025-2026) ใช้กับ weights และ activations โดยเป็น microscaling คือแต่ละบล็อกของ weights มี scale factor ของตัวเอง ทำให้บล็อกเล็ก ๆ รองรับ dynamic range ต่างกันได้โดยไม่สูญเสียจาก scale ระดับ tensor สำหรับ activations FP4 ยังใช้ได้ดีเพราะ activations มี range แคบภายในแต่ละ layer

config ของ Blackwell ที่พบทั่วไปคือ:

- Weights: NVFP4 (4-bit microscaling)
- Activations: NVFP4
- KV cache: FP8
- Attention accumulator: FP32 (เพื่อความเสถียรของ softmax)

### primitives เฉพาะ Blackwell ที่ TRT-LLM ใช้

- **FP4 weights วันแรก (Day-0)**: ผู้ให้บริการโมเดลส่ง FP4 weights มาให้โดยตรง TRT-LLM โหลดได้เลยโดยไม่ต้องแปลงหลังการเทรน ไม่มีขั้นตอน AWQ / GPTQ สำหรับ FP4
- **Multi-token prediction (MTP)**: แนวคิดเดียวกับ EAGLE (Phase 17 · 05) แต่รวมอยู่ใน build ของ TRT-LLM
- **Disaggregated serving**: prefill และ decode อยู่บน GPU pool แยกกัน และ KV cache ถูกส่งผ่าน NVLink หรือ InfiniBand แนวคิดเดียวกับ Dynamo (Phase 17 · 20)
- **All-to-all communication primitives**: NVLink 5 ลด latency ของการสื่อสาร MoE expert ลง 3 เท่าเมื่อเทียบกับ Hopper kernel ของ MoE ใน TRT-LLM ถูกจูนมาสำหรับเรื่องนี้
- **NVFP4 + MXFP8 microscaling**: การจัดการ scale-factor ที่เร่งด้วยฮาร์ดแวร์บน Blackwell Tensor Cores

### ตัวเลขที่ควรจำ

- HGX B200 ที่ $0.02/M token บน GPT-OSS-120B ผ่าน TRT-LLM
- GB200 NVL72 ที่ $0.012/M token ผ่าน Dynamo (ที่ orchestrate TRT-LLM)
- H100 + vLLM ≈ $0.09/M token บนงานที่ใกล้เคียงกัน
- throughput เพิ่ม 2.8 เท่าในสามเดือนจากการอัปเดต TRT-LLM (2026)
- LLM throughput ต่อ GPU ของ Blackwell เทียบกับ Hopper มากกว่า 11-15 เท่า
- MLPerf Inference v6.0 (เมษายน 2026): Blackwell ชนะทุก task ที่ส่งผลเข้ามา

### FP4 ทำให้คุณภาพเสียเท่าไร

NVFP4 เป็นการ quantize ที่รุนแรง ในงานที่ต้องใช้การให้เหตุผลมาก (chain-of-thought, คณิตศาสตร์, code generation ที่มี context ยาว) FP4 weights ทำให้คุณภาพลดลงเห็นได้ชัด การ calibrate ต่อบล็อกช่วยได้แต่ไม่ได้กำจัดปัญหาไปทั้งหมด ทีมที่ส่งโมเดล reasoning มักใช้ FP8 weights ร่วมกับ FP4 activations เป็นทางประนีประนอม หรือไม่ก็อยู่บน H200 ที่ใช้ FP8 ตลอด

กฎคือ ให้ตรวจคุณภาพของ task บน eval set ของคุณเสมอก่อนยืนยัน NVFP4 weights

### ทำไมนี่คือการตัดสินใจเรื่องการผูกกับ NVIDIA

TRT-LLM เป็น C++ + CUDA และมี kernel แบบ closed-source โมเดลต้องถูก compile สำหรับ GPU SKU ที่เจาะจง ไม่มี AMD ไม่มี Intel และไม่มี ARM ถ้ากลยุทธ์ infra ของคุณเป็นแบบ multi-vendor TRT-LLM ก็ไม่เหมาะกับ tier ที่ serve ด้วย TRT-LLM คุณยังสามารถ serve จาก vLLM บนฮาร์ดแวร์ผสมได้ แต่ถ้าคุณใช้ NVIDIA อย่างเดียว ช่องว่าง 7 เท่าก็คุ้มกับการผูกนี้

### สูตรปฏิบัติสำหรับปี 2026

สำหรับบิล inference ประจำปีตั้งแต่ $100M ขึ้นไป การรันบน Hopper + vLLM ทำให้เสียโอกาสประหยัดไป 7-10 เท่า ให้ย้าย workload ที่ต้นทุนสูงสุดไปยัง Blackwell + TRT-LLM + Dynamo และคง tier สำหรับการทดลองไว้ที่ H100 + vLLM เพื่อให้ทำซ้ำโมเดลได้เร็ว และตรวจคุณภาพของทุกโมเดลที่แปลงเป็น NVFP4 ก่อนขึ้น production

### โบนัสจาก disaggregation

disaggregated serving ของ TRT-LLM (แยก pool ของ prefill และ decode) ถูกอธิบายอย่างละเอียดใน Phase 17 · 20 บน Blackwell ตัวคูณจะซ้อนกัน คือ FP4 weights × การเร่งจาก MTP × การวางตำแหน่งแบบ disaggregated × cache-aware routing ตัวเลข 7 เท่าสมมติว่าใช้สแตกเต็มแบบนี้

```figure
pipeline-parallel
```

## ลองใช้งาน (Use It)

`code/main.py` คำนวณ HBM footprint, decode throughput (ในโหมด memory-bound) และ $/M-token ของโมเดลหนึ่งตัวบนสามสแตก ได้แก่ H100 + BF16 + vLLM, H100 + FP8 + vLLM และ B200 + NVFP4/FP8 + TRT-LLM รันเพื่อดูผลทบต้นและส่วนแบ่งของช่องว่างที่แต่ละการเปลี่ยนแปลงให้

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-trtllm-blackwell-advisor.md` โดยเมื่อได้ workload ขนาดโมเดล และปริมาณ token ต่อปี มันจะตัดสินว่าสแตก Blackwell + TRT-LLM คุ้มค่ากับการผูกกับ NVIDIA หรือไม่

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สำหรับโมเดล MoE 120B ที่มี active parameters 30% ให้คำนวณ decode throughput ที่จำกัดด้วย memory bandwidth บน H100 BF16, H100 FP8 และ B200 NVFP4/FP8 การกระโดดที่ใหญ่ที่สุดมาจากไหน
2. ลูกค้ารายหนึ่งใช้เงิน $2M/ปี กับ H100 + vLLM จำนวน Blackwell GPU ขั้นต่ำที่ต้องซื้อเพื่อให้คืนทุนการย้ายมาใช้ TRT-LLM ภายใน 12 เดือนเป็นเท่าไร เมื่อพิจารณาช่องว่างเศรษฐศาสตร์ 7 เท่า
3. หลังการแปลง weights เป็น NVFP4 คุณเห็นความแม่นยำบน MATH ลดลง 3 จุด ให้ระบุสองแนวทางการกู้คืน: แบบเน้นคุณภาพ (คง FP8 weights ไว้) และแบบเน้นต้นทุน (calibrate ด้วยข้อมูลในโดเมน)
4. อ่านผลลัพธ์ MLPerf v6.0 inference task ไหนที่ช่องว่างระหว่าง Blackwell กับ Hopper แคบที่สุด และเพราะอะไร
5. คำนวณ HBM ที่ต้องใช้สำหรับโมเดล 405B ที่ใช้ NVFP4 weights + FP8 KV cache ที่ context 128k โมเดลนี้พอดีกับ GB200 NVL72 node เดียวหรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| FP8 | "float แปดบิต" | floating point 8 บิต ใช้กับ KV cache และ attention เพราะมี dynamic range |
| NVFP4 | "micro สี่บิต" | ฟอร์แมต FP 4 บิตแบบ microscaling ของ NVIDIA ใช้กับ weights และ activations บน Blackwell |
| MXFP8 | "MX แปด" | FP8 แบบ microscaling ที่เร่งด้วยฮาร์ดแวร์บน Blackwell Tensor Cores |
| FP4 วันแรก (Day-0) | "ส่ง FP4 weights มา" | ผู้ให้บริการโมเดลปล่อย weights ที่เป็น FP4 อยู่แล้ว ไม่มีขั้นตอนแปลงหลังการเทรน |
| MTP | "multi-token prediction" | draft ของ speculative decoding ที่รวมอยู่ใน TRT-LLM (Phase 17 · 05) |
| Disaggregated serving | "แยก prefill/decode" | prefill และ decode อยู่บน GPU pool แยกกัน และ KV ถูกส่งผ่าน NVLink/IB |
| All-to-all | "การสื่อสาร MoE expert" | รูปแบบการสื่อสารที่ส่ง token ไปยัง GPU ของ expert NVLink 5 ลดลง 3 เท่า |
| InferenceX | "เบนช์มาร์ก inference ของ SemiAnalysis" | เบนช์มาร์กต้นทุนต่อ token ที่อุตสาหกรรมยอมรับในปี 2026 |

## อ่านเพิ่มเติม (Further Reading)

- [NVIDIA — Blackwell Ultra MLPerf Inference v6.0](https://developer.nvidia.com/blog/nvidia-blackwell-ultra-sets-new-inference-records-in-mlperf-debut/) — ผลลัพธ์ MLPerf เดือนเมษายน 2026
- [NVIDIA — MoE Inference on Blackwell](https://developer.nvidia.com/blog/delivering-massive-performance-leaps-for-mixture-of-experts-inference-on-nvidia-blackwell/) — all-to-all ของ NVLink 5 และ MoE kernels
- [TensorRT-LLM Overview](https://nvidia.github.io/TensorRT-LLM/overview.html) — เอกสารอ้างอิงทางการของ engine
- [NVIDIA — Introducing Dynamo](https://developer.nvidia.com/blog/introducing-nvidia-dynamo-a-low-latency-distributed-inference-framework-for-scaling-reasoning-ai-models/) — orchestration แบบ disaggregated ที่อยู่เหนือ TRT-LLM
- [MLPerf Inference](https://mlcommons.org/benchmarks/inference-datacenter/) — ชุดเบนช์มาร์กที่เผยแพร่ตัวเลขของ Blackwell
