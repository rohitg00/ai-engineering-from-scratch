# การอนุมานที่ Edge — Apple Neural Engine, Qualcomm Hexagon, WebGPU/WebLLM, Jetson (Edge Inference — Apple Neural Engine, Qualcomm Hexagon, WebGPU/WebLLM, Jetson)

> ข้อจำกัดหลักของ edge คือ memory bandwidth ไม่ใช่ compute DRAM บนมือถือมีแบนด์วิดท์อยู่ที่ 50-90 GB/s ส่วน HBM3 ในดาต้าเซ็นเตอร์ทำได้ 2-3 TB/s ซึ่งต่างกันถึง 30-50 เท่า การ decode ถูกจำกัดด้วย memory ช่องว่างนี้จึงเป็นตัวตัดสิน ในปี 2026 ภูมิทัศน์แบ่งออกเป็นสี่ทาง Apple M4/A18 Neural Engine ทำพีคได้ 38 TOPS ด้วย unified memory (ไม่มีการคัดลอกระหว่าง CPU กับ NPU) Qualcomm Snapdragon X Elite / 8 Gen 4 Hexagon ทำได้ 45 TOPS WebGPU + WebLLM รัน Llama 3.1 8B (Q4) ได้ประมาณ 41 tok/s บน M3 Max (ราว 70-80% ของ native) มี 17.6k GitHub stars, API ที่เข้ากับ OpenAI และครอบคลุมมือถือประมาณ 70-75% NVIDIA Jetson Orin Nano Super (8GB) รองรับ Llama 3.2 3B / Phi-3 ได้; AGX Orin รัน gpt-oss-20b ผ่าน vLLM ที่ประมาณ 40 tok/s; Jetson T4000 (JetPack 7.1) มีประสิทธิภาพเป็น 2 เท่าของ AGX Orin TensorRT Edge-LLM รองรับ EAGLE-3, NVFP4 และ chunked prefill ซึ่งแสดงในงาน CES 2026 โดย Bosch, ThunderSoft และ MediaTek

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy bandwidth-bound decode simulator)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 17 · 09 (Production Quantization)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไมการอนุมาน LLM บนมือถือถูกจำกัดด้วย memory bandwidth และ compute เป็นปัจจัยรอง
- ระบุเป้าหมาย edge ทั้งสี่ (Apple ANE, Qualcomm Hexagon, WebGPU/WebLLM, NVIDIA Jetson) และจับคู่แต่ละตัวกับ use case
- ระบุช่องว่างการรองรับ WebGPU ในปี 2026 (Firefox Android กำลังตามทัน) และการมาถึงของ Safari iOS 26
- เลือกรูปแบบ quantization ให้แต่ละเป้าหมาย (Core ML INT4 + FP16 สำหรับ ANE, QNN INT8/INT4 สำหรับ Hexagon, WebGPU Q4 สำหรับเบราว์เซอร์, NVFP4 สำหรับ Jetson Thor)

## ปัญหา (The Problem)

ลูกค้าต้องการ chatbot บนอุปกรณ์ที่ใช้เสียงเป็นหลัก เป็นส่วนตัวโดยค่าเริ่มต้น และทำงานได้แบบออฟไลน์ บน MacBook Pro M3 Max, Llama 3.1 8B Q4 รันได้ประมาณ 55 tok/s ซึ่งใช้ได้ บน iPhone 16 Pro โมเดลเดียวกันรันได้ 3 tok/s ซึ่งใช้ไม่ได้ บน Android ระดับกลางที่ใช้ Snapdragon 8 Gen 3 ได้ 7 tok/s บนเบราว์เซอร์ผ่าน WebGPU ของ Chrome Android v121+ ได้ 4-8 tok/s แล้วแต่อุปกรณ์

ความต่างของ throughput นี้ไม่ใช่ปัญหาการ port โค้ด แต่มาจากช่องว่างของแบนด์วิดท์คูณกับรูปแบบ quantization และคูณกับว่า NPU เข้าถึงได้จาก user-space หรือไม่ การอนุมานบน edge ในปี 2026 คือปัญหาสี่แบบที่ต้องใช้วิธีแก้สี่แบบ

## แนวคิด (The Concept)

### Bandwidth คือเพดานที่แท้จริง

การ decode ต้องอ่านน้ำหนักทั้งชุดในทุกโทเค็น โมเดล 7B ที่เป็น Q4 มีขนาด 3.5 GB การอ่าน 3.5 GB ที่ 50 GB/s ใช้เวลา 70 ms ซึ่งเท่ากับเพดานทางทฤษฎีประมาณ 14 tok/s ที่ 90 GB/s (DRAM มือถือระดับสูง) เพดานจะขยับไปที่ประมาณ 25 tok/s ไม่ว่า compute จะมากแค่ไหนก็ไม่ช่วยให้ผ่านตัวเลขนี้ไปได้

HBM3 ในดาต้าเซ็นเตอร์ที่ 3 TB/s อ่าน 3.5 GB เดียวกันได้ในเวลา 1.2 ms เพดานอยู่ที่ 830 tok/s โมเดลเดียวกัน น้ำหนักเดียวกัน แต่ subsystem ของ memory ต่างกัน

### Apple Neural Engine (M4 / A18)

- ทำได้สูงสุด 38 TOPS มี unified memory (CPU และ ANE ใช้ pool เดียวกัน) จึงไม่มี overhead จากการคัดลอก
- เข้าถึงผ่าน Core ML + โมเดลที่ compile แล้ว หรือผ่าน Metal Performance Shaders (MPS) ผ่าน PyTorch `.mlmodel`
- Llama.cpp backend ของ Metal ใช้ MPS ไม่ได้ใช้ ANE โดยตรง การใช้ ANE แบบ native ต้องแปลงโมเดลเป็น Core ML
- เส้นทางที่ใช้จริงดีที่สุดสำหรับแอป iOS ในปี 2026 คือ Core ML ที่ใช้น้ำหนัก INT4 ร่วมกับ activation เป็น FP16

### Qualcomm Hexagon (Snapdragon X Elite / 8 Gen 4)

- ทำได้สูงสุด 45 TOPS ทำงานร่วมกับ CPU และ GPU ใน SoC แต่อยู่ในโดเมน memory แยกต่างหาก
- QNN (Qualcomm Neural Network) SDK และ AI Hub ให้การแปลงจาก PyTorch/ONNX
- Chat template, Llama 3.2 และ Phi-3 ถูกส่งมอบเป็น artifact ระดับแรกบน AI Hub

### NPU ของ Intel / AMD (Lunar Lake, Ryzen AI 300)

- 40-50 TOPS ซอฟต์แวร์ตามหลัง Apple/Qualcomm OpenVINO กำลังพัฒนาขึ้นแต่ยังเฉพาะกลุ่ม
- เหมาะกับแอป copilot บน Windows ARM และเป็น native บนเดสก์ท็อป AMD/Intel สำหรับงาน local-first

### WebGPU + WebLLM

- รันโมเดลในเบราว์เซอร์ผ่าน compute shader ของ WebGPU ไม่ต้องติดตั้งอะไร
- Llama 3.1 8B Q4 ได้ประมาณ 41 tok/s บน M3 Max ราว 70-80% ของ native ที่ใช้ backend เดียวกัน
- WebLLM มี 17.6k GitHub stars มี JS API ที่เข้ากับ OpenAI และใช้ Apache 2.0
- การรองรับในปี 2026: Chrome Android v121+, Safari iOS 26 GA, Firefox Android ยังตามไม่ทัน โดยรวมครอบคลุมมือถือประมาณ 70-75%

### ตระกูล NVIDIA Jetson

- Orin Nano Super (8GB): รองรับ Llama 3.2 3B และ Phi-3 ได้ด้วย tok/s ที่ดี
- AGX Orin: รัน gpt-oss-20b ผ่าน vLLM ได้ที่ประมาณ 40 tok/s
- Thor / T4000 (JetPack 7.1): ประสิทธิภาพ 2 เท่าของ AGX Orin และรองรับ EAGLE-3 กับ NVFP4
- TensorRT Edge-LLM (2026) รองรับ EAGLE-3 speculative decoding, น้ำหนัก NVFP4 และ chunked prefill คือการนำการปรับแต่งจากดาต้าเซ็นเตอร์มาใช้บน edge

### การเลือก quantization ตามเป้าหมาย

| เป้าหมาย | รูปแบบ | หมายเหตุ |
|--------|--------|-------|
| Apple ANE | น้ำหนัก INT4 + activation FP16 | เส้นทางการแปลงด้วย Core ML |
| Qualcomm Hexagon | QNN INT8 / INT4 | ตัวแปลงของ AI Hub |
| WebGPU / WebLLM | Q4 MLC (q4f16_1) | ใช้ `mlc_llm convert_weight` + `.wasm` ที่ compile แล้ว; ไม่รองรับ GGUF |
| Jetson Orin Nano | Q4 GGUF หรือ TRT-LLM INT4 | จำกัดด้วย memory |
| Jetson AGX / Thor | NVFP4 + FP8 KV | เส้นทาง Edge-LLM |

### กับดักของ context ยาวบน edge

context 128K ของ Llama 3.1 เป็นฟีเจอร์ของดาต้าเซ็นเตอร์ บนโทรศัพท์ที่มี RAM 8 GB ใช้โมเดล 4 GB + KV cache 2 GB สำหรับ 32K โทเค็น + OS อีกส่วนหนึ่ง ก็จะเกิด OOM การ deploy บน edge จึงต้องจำกัด context ไว้ที่ 4K-8K เว้นแต่จะยอมรับ KV quantization แบบรุนแรง (Q4 KV)

### เสียงคือ killer app

voice agent ไวต่อ latency (โทเค็นแรกต้องมาภายใน 500 ms) การอนุมานในเครื่องตัด network latency ออกไปทั้งหมด เมื่อรวมกับ speech-to-text (Whisper Turbo รันบน edge ได้) การอนุมานบน edge ก็กลายเป็นลูปเสียงที่มีคุณภาพระดับ production

### ตัวเลขที่ควรจำ

- Apple M4 / A18 ANE: 38 TOPS
- Qualcomm Hexagon SD X Elite: 45 TOPS
- WebLLM บน M3 Max: ประมาณ 41 tok/s กับ Llama 3.1 8B Q4
- AGX Orin: ประมาณ 40 tok/s กับ gpt-oss-20b ผ่าน vLLM
- ช่องว่างแบนด์วิดท์ระหว่างดาต้าเซ็นเตอร์กับ edge: 30-50 เท่า
- การครอบคลุม WebGPU บนมือถือ: ประมาณ 70-75% (Firefox Android ตามหลัง)

```figure
edge-bandwidth-pipe
```

## การใช้งาน (Use It)

`code/main.py` คำนวณเพดาน throughput ของการ decode ทางทฤษฎีจากคณิตศาสตร์ที่จำกัดด้วยแบนด์วิดท์ ข้ามเป้าหมาย edge ต่าง ๆ เทียบกับ benchmark ที่วัดได้จริง และชี้ว่าแบนด์วิดท์ ไม่ใช่ compute คือคอขวดตรงไหน

## การนำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-edge-target-picker.md` เมื่อได้รับแพลตฟอร์ม (iOS/Android/เบราว์เซอร์/Jetson) โมเดล และงบด้าน latency/memory มันจะเลือกรูปแบบ quantization และ pipeline การแปลงให้

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สำหรับโมเดล 7B ที่เป็น Q4 บน Snapdragon 8 Gen 3 (แบนด์วิดท์ประมาณ 77 GB/s) คำนวณเพดานของการ decode เทียบกับ 6-8 tok/s ที่วัดได้ รันไทม์นี้มีประสิทธิภาพดีหรือไม่
2. WebGPU บน Android ต้องใช้ Chrome v121+ ออกแบบ fallback สำหรับเบราว์เซอร์รุ่นเก่า โดยทำฝั่ง server ผ่าน OpenAI-compatible API เดียวกัน
3. แอป iOS ของคุณต้องการการ stream ด้วย context 4K ชุดโมเดล/รูปแบบแบบไหนที่ทำให้ memory ที่ใช้งานอยู่ต่ำกว่า 4 GB บน iPhone 16 ได้
4. Jetson AGX Orin รัน gpt-oss-20b ที่ 40 tok/s ส่วน Jetson Nano รองรับได้แค่ 3B ถ้าผลิตภัณฑ์ของคุณต้องรันบนทั้งสองตัว คุณจะรวม inference stack ให้เป็นหนึ่งเดียวได้อย่างไร
5. โต้แย้งข้อความ "WebLLM พร้อมใช้งานจริงในระดับ production ในปี 2026" โดยอ้างอิงการครอบคลุม ประสิทธิภาพ และช่องว่างของ Firefox Android

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| ANE | "Apple neural engine" | NPU บนอุปกรณ์ใน M-series และ A-series; unified memory |
| Hexagon | "Qualcomm NPU" | NPU ของ Snapdragon; ใช้ QNN SDK ในการเข้าถึง |
| WebGPU | "browser GPU" | API GPU ของเบราว์เซอร์ที่ W3C มาตรฐาน; Chrome/Safari ปี 2026 |
| WebLLM | "browser LLM runtime" | โปรเจกต์ MLC-LLM; Apache 2.0; JS ที่เข้ากับ OpenAI |
| Jetson | "NVIDIA edge" | ตระกูล Orin Nano / AGX / Thor / T4000 |
| TRT Edge-LLM | "edge TensorRT" | การ port TensorRT-LLM สู่ edge ปี 2026; EAGLE-3 + NVFP4 |
| Unified memory | "shared pool" | CPU และ NPU เห็น RAM เดียวกัน; ไม่มี overhead จากการคัดลอก |
| Bandwidth-bound | "memory limited" | การ decode ถูกควบคุมด้วยจำนวนไบต์ต่อวินาทีที่อ่านน้ำหนัก |
| Core ML | "Apple conversion" | framework ของ Apple สำหรับโมเดลที่รันบน ANE โดยตรง |
| QNN | "Qualcomm stack" | Qualcomm Neural Network SDK |

## อ่านเพิ่มเติม (Further Reading)

- [On-Device LLMs State of the Union 2026](https://v-chandra.github.io/on-device-llms/) — ภาพรวมภูมิทัศน์และ benchmark
- [NVIDIA Jetson Edge AI](https://developer.nvidia.com/blog/getting-started-with-edge-ai-on-nvidia-jetson-llms-vlms-and-foundation-models-for-robotics/) — Orin / AGX / Thor
- [NVIDIA TensorRT Edge-LLM](https://developer.nvidia.com/blog/accelerating-llm-and-vlm-inference-for-automotive-and-robotics-with-nvidia-tensorrt-edge-llm/) — ประกาศการ port สู่ edge ปี 2026
- [WebLLM (arXiv:2412.15803)](https://arxiv.org/html/2412.15803v2) — การออกแบบและ benchmark
- [Apple Core ML](https://developer.apple.com/documentation/coreml) — การแปลงโมเดลให้รันบน ANE โดยตรง
- [Qualcomm AI Hub](https://aihub.qualcomm.com/) — โมเดลที่แปลงไว้แล้วสำหรับ Hexagon
