# Production Quantization — AWQ, GPTQ, GGUF K-quants, FP8, MXFP4/NVFP4

> รูปแบบ quantization ไม่ได้มีตัวเลือกเดียวที่ใช้ได้กับทุกกรณี แต่ขึ้นอยู่กับฮาร์ดแวร์ serving engine และ workload GGUF Q4_K_M หรือ Q5_K_M ครองพื้นที่ CPU และ edge ผ่าน llama.cpp และ Ollama GPTQ ชนะภายใน vLLM เมื่อคุณต้องการ multi-LoRA บน base model เดียวกัน AWQ ที่ใช้ Marlin-AWQ kernels ให้ประมาณ 741 tok/s บนโมเดลระดับ 7B และให้ Pass@1 ดีที่สุดที่ INT4 เป็นค่าเริ่มต้นของ production บน datacenter ในปี 2026 FP8 ยังเป็นทางสายกลางบน Hopper, Ada และ Blackwell ให้คุณภาพเกือบไม่ลดลงและรองรับอย่างกว้างขวาง NVFP4 และ MXFP4 (microscaling ของ Blackwell) ค่อนข้างรุนแรงและต้องตรวจสอบต่อ block เสมอ มีกับดักสองข้อที่ทำให้ทีมพลาด ได้แก่ calibration dataset ต้องตรงกับโดเมนที่ใช้งานจริง และ KV cache แยกต่างหากจาก weight quantization บทเรียน "โมเดลของฉันเหลือ 4 GB แล้ว" มักลืม KV cache ขนาด 10-30 GB ที่ batch size ระดับ production

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy memory and throughput comparison across formats)
**Prerequisites:** Phase 10 · 13 (Quantization foundations), Phase 17 · 04 (Serving Engine Internals)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุรูปแบบ production quantization ทั้งหกและจุดที่เหมาะที่สุดของแต่ละรูปแบบในปี 2026
- เลือกรูปแบบจากฮาร์ดแวร์ (CPU กับ GPU, Hopper กับ Blackwell), engine (vLLM, TRT-LLM, llama.cpp) และ workload (chat ทั่วไป, reasoning, multi-LoRA)
- คำนวณหน่วยความจำที่ประหยัดได้จาก weights และ KV cache ที่ไม่ถูกแตะต้องสำหรับรูปแบบที่เลือก
- ระบุข้อผิดพลาดเรื่อง calibration dataset ที่ทำให้โมเดลที่ quantize แล้วมีประสิทธิภาพลดลงบน traffic ของโดเมน

## ปัญหา (The Problem)

Quantization ลดหน่วยความจำและ bandwidth ของ HBM ซึ่งตรงกับสิ่งที่ decode ต้องการพอดี โมเดล FP16 70B มี weights ขนาด 140 GB เมื่อ quantize weights เป็น INT4 (AWQ หรือ GPTQ) โมเดลจะเหลือ 35 GB ซึ่งพอดีกับ H100 หนึ่งตัวและยังมีที่ว่างสำหรับ KV cache ซึ่งสำคัญมาก เพราะที่ 128 sequences พร้อมกันและ context 2k KV cache อย่างเดียวก็ใช้ 20-30 GB

แต่ quantization ไม่ได้ไม่มีต้นทุน การ quantize แบบรุนแรงทำให้คุณภาพลดลง โดยเฉพาะงานที่ต้องใช้ reasoning มาก รูปแบบต่าง ๆ ทำงานกับ engine ต่างกัน และฮาร์ดแวร์ต่างกันรองรับ precision ต่างกันโดยธรรมชาติ ระบบนิเวศของรูปแบบในปี 2026 มีความหลากหลายจริง และคุณคัดลอกตัวเลือกของคนอื่นไม่ได้ ต้องเลือกจาก stack ของคุณเอง

## แนวคิด (The Concept)

### รูปแบบทั้งหกแบบ

| รูปแบบ | บิต | จุดที่เหมาะที่สุด | Engines |
|--------|------|-----------|---------|
| GGUF Q4_K_M / Q5_K_M | 4-5 | CPU, edge, laptop | llama.cpp, Ollama |
| GPTQ | 4-8 | Multi-LoRA บน vLLM | vLLM, TGI |
| AWQ | 4 | GPU production บน datacenter | vLLM (Marlin-AWQ), TGI |
| FP8 | 8 | datacenter บน Hopper/Ada/Blackwell | vLLM, TRT-LLM, SGLang |
| MXFP4 | 4 | multi-user บน Blackwell | TRT-LLM |
| NVFP4 | 4 | multi-user บน Blackwell | TRT-LLM |

### GGUF — ค่าเริ่มต้นสำหรับ CPU/edge

GGUF เป็นไฟล์ format ไม่ใช่ quantization scheme โดยตรง มันรวม K-quant variants (Q2_K, Q3_K_M, Q4_K_M, Q5_K_M, Q6_K, Q8_0) ไว้ในคอนเทนเนอร์เดียว Q4_K_M และ Q5_K_M เป็นค่าเริ่มต้นของ production ให้คุณภาพใกล้ BF16 ที่ 4-5 บิต เป็นตัวเลือกที่ดีที่สุดสำหรับการ serve บน CPU หรือ edge เพราะ llama.cpp เป็น inference engine สำหรับ CPU ที่เร็วที่สุดอย่างมาก

บทลงโทษด้านประสิทธิภาพใน vLLM: ประมาณ 93 tok/s บน 7B เพราะ format นี้ไม่ได้ถูกปรับให้เหมาะกับ GPU kernels ใช้ GGUF เมื่อเป้าหมายการ deploy คือ CPU/edge เท่านั้น

### GPTQ — multi-LoRA ใน vLLM

GPTQ เป็น post-training quantization algorithm ที่มีขั้นตอน calibration Marlin kernels ทำให้มันเร็วบน GPU (เร็วกว่า GPTQ แบบไม่ใช้ Marlin 2.6 เท่า) ประมาณ 712 tok/s บน 7B

จุดเด่นที่ไม่เหมือนใคร: GPTQ-Int4 รองรับ LoRA adapters ใน vLLM ถ้าคุณ serve base model พร้อม fine-tuned variants อีก 10-50 ตัว (แต่ละตัวเป็น LoRA) GPTQ คือเส้นทางของคุณ NVFP4 ยังไม่รองรับ LoRA ณ ต้นปี 2026

### AWQ — ค่าเริ่มต้นของ GPU ใน datacenter

Activation-aware Weight Quantization ปกป้อง weights ที่สำคัญที่สุดประมาณ 1% ระหว่าง quantization Marlin-AWQ kernels เร็วกว่าแบบ naive 10.9 เท่า ได้ประมาณ 741 tok/s บน 7B และ Pass@1 ดีที่สุดในบรรดารูปแบบ INT4

เลือก AWQ สำหรับการ serve บน GPU ใหม่ ยกเว้นคุณต้องการ multi-LoRA (GPTQ) หรือ FP4 แบบเข้มข้นของ Blackwell (NVFP4)

### FP8 — ทางสายกลางที่เชื่อถือได้

floating point 8 บิต ให้คุณภาพเกือบไม่ลดลงและรองรับอย่างกว้างขวาง Hopper Tensor Cores เร่ง FP8 ได้โดยตรง Blackwell สืบทอดความสามารถนี้ FP8 เป็นค่าเริ่มต้นที่ปลอดภัยในปี 2026 เมื่อคุณภาพต่อรองไม่ได้ (reasoning, การแพทย์, code generation) การประหยัดหน่วยความจำได้ครึ่งหนึ่งของ INT4 แต่ความเสี่ยงด้านคุณภาพต่ำกว่ามาก

### MXFP4 / NVFP4 — Blackwell แบบเข้มข้น

Microscaling FP4 แต่ละ block ของ weights มี scale factor ของตัวเอง เข้มข้นแต่ถูกเร่งด้วยฮาร์ดแวร์บน Blackwell Tensor Cores ลด bytes ต่อ token ลงครึ่งหนึ่งเมื่อเทียบกับ FP8 ซึ่งเป็นข้อได้เปรียบด้านเศรษฐศาสตร์ใน Phase 17 · 07

ข้อควรระวัง:
- ยังไม่รองรับ LoRA (ต้นปี 2026)
- เห็นคุณภาพที่ลดลงในงานที่ใช้ reasoning มาก
- ตรวจสอบกับ eval set ของคุณสำหรับแต่ละโมเดล

### กับดักของ calibration

AWQ และ GPTQ ต้องใช้ calibration dataset ซึ่งโดยทั่วไปคือ C4 หรือ WikiText สำหรับโมเดลเฉพาะโดเมน (code, การแพทย์, กฎหมาย) การ calibrate ด้วยข้อความเว็บทั่วไปทำให้ algorithm ตัดสินใจผิดว่าควรปกป้อง weights ตัวไหน Pass@1 บน HumanEval อาจลดลงหลายจุด

วิธีแก้คือ calibrate ด้วยข้อมูลในโดเมน โดยทั่วไปหลายร้อยตัวอย่างจากโดเมนก็เพียงพอ ทดสอบกับ eval set ก่อนนำขึ้นใช้งาน

### กับดักของ KV cache

AWQ ลด weights เหลือ 4 บิต ส่วน KV cache แยกต่างหากและยังคงเป็น FP16/FP8 สำหรับโมเดล 70B ที่ใช้ AWQ:

- Weights: ~35 GB (INT4 จาก 140 GB)
- KV cache ที่ 128 concurrent × context 2k: ~20 GB
- Activations: ~5 GB
- รวม: ~60 GB พอดีกับ H100 80GB

การพูดว่า "ฉัน quantize โมเดลเหลือ 4 GB" แบบไม่ระวังจะลืมอีก 30-50 GB ที่เหลือ ต้องวางงบ HBM แบบองค์รวม

แยกต่างหาก การ quantize KV cache (FP8 KV หรือ INT8 KV) เป็นตัวเลือกอีกอย่างที่มี tradeoff ของตัวเอง มันส่งผลต่อความแม่นยำของ attention โดยตรง และไม่ใช่สิ่งที่ได้มาฟรี

### AWQ INT4 อันตรายสำหรับ reasoning

Chain-of-thought, คณิตศาสตร์, code generation ที่มี context ยาว งานเหล่านี้เสียคุณภาพอย่างเห็นได้ชัดจาก quantization ที่รุนแรง AWQ INT4 ลดลงประมาณ 3-5 คะแนนบน MATH สำหรับงานที่ใช้ reasoning มาก ให้ ship FP8 หรือ BF16 และยอมรับต้นทุนหน่วยความจำ

### คู่มือการเลือกในปี 2026

- CPU/edge serve: GGUF Q4_K_M จบ
- GPU serve, chat ทั่วไป, ไม่ใช้ LoRA: AWQ
- GPU serve, multi-LoRA: GPTQ พร้อม Marlin
- งาน reasoning: FP8
- Blackwell datacenter ที่ตรวจสอบคุณภาพแล้ว: NVFP4 + FP8 KV
- ไม่แน่ใจ: รัน eval 1,000 ตัวอย่างกับแต่ละรูปแบบที่เป็นตัวเลือก

```figure
gpu-memory-breakdown
```

## การใช้งาน (Use It)

`code/main.py` คำนวณขนาดหน่วยความจำ (weights + KV + activations) และ throughput เทียบกันของรูปแบบทั้งหกสำหรับโมเดลหลายขนาด แสดงให้เห็นว่า KV cache ครองพื้นที่ตรงไหน การบีบอัด weights คุ้มค่าตรงไหน และ FP8 เป็นตัวเลือกที่ปลอดภัยตรงไหน

[เครื่อง Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?dtype=fp8&users=64) แสดง FP8 บน NVIDIA L4 น้ำหนักลดจาก 15.28 GB เหลือ 8.81 GB พื้นที่ KV pool เพิ่มจาก 24,094 เป็น 142,369 tokens และ output ที่วัดได้ที่ 64 users เพิ่มจาก 250.85 เป็น 735.91 tokens ต่อวินาที

## การนำขึ้นใช้งาน (Ship It)

บทเรียนนี้สร้าง `outputs/skill-quantization-picker.md` เมื่อกำหนด hardware, ขนาดโมเดล, ประเภท workload และค่าความทนต่อคุณภาพ ระบบจะเลือกรูปแบบและจัดทำแผน calibration/validation

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สำหรับโมเดล 70B ที่ 128 concurrent กับ context 2k ให้คำนวณ HBM รวมของแต่ละรูปแบบ รูปแบบใดที่ทำให้พอดีกับ H100 80GB ตัวเดียว
2. คุณมีโมเดล code ขนาด 7B เลือกรูปแบบและให้เหตุผล ถ้าค่าความทนต่อคุณภาพที่ตั้งไว้ผิด เส้นทางการกู้คืนคืออะไร
3. คำนวณขนาด calibration dataset ที่ต้องใช้เพื่อ calibrate AWQ สำหรับโมเดลโดเมนการแพทย์ เหตุใดข้อมูลมากขึ้นจึงไม่ได้ดีเสมอไป
4. อ่าน paper หรือ release notes ของ Marlin-AWQ kernel อธิบายใน 3 ประโยคว่าทำไม AWQ ถึงได้ 741 tok/s บน 7B ขณะที่ GPTQ แบบดิบได้ประมาณ 712
5. ควรรวม AWQ weights เข้ากับ FP8 KV cache เมื่อไร เทียบกับการเก็บ KV ไว้ที่ BF16

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| GGUF | "llama.cpp format" | ไฟล์ format ที่รวม K-quant variants; ค่าเริ่มต้นของ CPU/edge |
| Q4_K_M | "คิว โฟร์ เค เอ็ม" | K-quant 4 บิตขนาด medium; ค่าเริ่มต้นของ GGUF สำหรับ production |
| GPTQ | "จี-พี-ที-คิว" | INT4 แบบ post-train พร้อม calibration; รองรับ LoRA ใน vLLM |
| AWQ | "เอ-ดับเบิลยู-คิว" | INT4 แบบ activation-aware; ใช้ Marlin kernels; Pass@1 ดีที่สุดที่ INT4 |
| Marlin kernels | "fast INT4 kernels" | CUDA kernels แบบกำหนดเองสำหรับ INT4 บน Hopper; เร็วขึ้นประมาณ 10 เท่า |
| FP8 | "eight-bit float" | precision ค่าเริ่มต้นที่ปลอดภัยบน Hopper/Ada/Blackwell |
| MXFP4 / NVFP4 | "microscaling four" | Blackwell 4-bit FP พร้อม scale factor ต่อ block |
| Calibration dataset | "cal data" | ข้อความที่ใช้เลือกพารามิเตอร์ quantization; ต้องตรงกับโดเมน |
| KV cache quantization | "KV INT8" | ตัวเลือกที่แยกจาก weights; ส่งผลต่อความแม่นยำของ attention |

## อ่านเพิ่มเติม (Further Reading)

- [VRLA Tech — LLM Quantization 2026](https://vrlatech.com/llm-quantization-explained-int4-int8-fp8-awq-and-gptq-in-2026/) — การเปรียบเทียบ benchmark
- [Jarvis Labs — vLLM Quantization Complete Guide](https://jarvislabs.ai/blog/vllm-quantization-complete-guide-benchmarks) — ตัวเลข throughput แยกตามรูปแบบ
- [PremAI — GGUF vs AWQ vs GPTQ vs bitsandbytes 2026](https://blog.premai.io/llm-quantization-guide-gguf-vs-awq-vs-gptq-vs-bitsandbytes-compared-2026/) — การเลือกทีละรูปแบบ
- [vLLM docs — Quantization](https://docs.vllm.ai/en/latest/features/quantization/index.html) — รูปแบบที่รองรับและ flags
- [AWQ paper (arXiv:2306.00978)](https://arxiv.org/abs/2306.00978) — สูตร AWQ ต้นฉบับ
- [GPTQ paper (arXiv:2210.17323)](https://arxiv.org/abs/2210.17323) — สูตร GPTQ ต้นฉบับ
