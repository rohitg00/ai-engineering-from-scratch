# การเลือกระบบ Self-Hosted Serving — จับคู่ engine กับฮาร์ดแวร์และขนาดงาน (Self-Hosted Serving Selection — Matching Engine to Hardware and Scale)

> การเลือก engine ขึ้นอยู่กับฮาร์ดแวร์ ขนาดงาน และ ecosystem ไม่ได้ขึ้นอยู่กับการดูตารางอันดับ ในปี 2026 มี engine สี่ตัวที่ครองตลาด inference แบบ self-hosted ได้แก่ llama.cpp, Ollama, vLLM และ SGLang ส่วน TGI กำลังถอยไปอยู่ในโหมดบำรุงรักษา **llama.cpp** เร็วที่สุดบน CPU มี model ที่รองรับกว้างที่สุด และให้การควบคุม quantization กับ threading ได้เต็มที่ **Ollama** คือตัวติดตั้งด้วยคำสั่งเดียวสำหรับแล็ปท็อปของนักพัฒนา ควร benchmark เทียบกับ llama.cpp และ vLLM บนฮาร์ดแวร์ของคุณเองก่อนที่จะนำไปรับโหลดใกล้เคียงโปรดักชัน **TGI เข้าสู่โหมดบำรุงรักษาเมื่อวันที่ 11 ธันวาคม 2025** — รับเฉพาะการแก้บั๊ก throughput ดิบช้ากว่า vLLM ราว 10% แต่ในอดีตมี observability และการเชื่อมกับ ecosystem ของ HF ที่ดีที่สุด สถานะบำรุงรักษานี้ทำให้ TGI เป็นเดิมพันระยะยาวที่เสี่ยง SGLang หรือ vLLM จึงเป็นค่าเริ่มต้นที่ปลอดภัยกว่าสำหรับโปรเจกต์ใหม่ **vLLM** คือค่าเริ่มต้นสำหรับโปรดักชันแบบทั่วไป และปล่อยเวอร์ชันบ่อย: v0.15.1 (กุมภาพันธ์ 2026) เป็น patch release ที่แก้ปัญหาของ RTX Blackwell (SM120) ส่วน v0.34.0 ตามมาในเดือนพฤศจิกายน 2026 **SGLang** คือผู้เชี่ยวชาญด้าน agentic แบบหลายเทิร์นและงานที่มี prefix ซ้ำมาก มีการใช้งานในโปรดักชันบน GPU มากกว่า 400,000 ตัว (xAI, LinkedIn, Cursor, Oracle, GCP, Azure, AWS) ข้อจำกัดด้านฮาร์ดแวร์: ถ้าต้องการ CPU เป็นหลัก ให้ใช้ llama.cpp ถ้าเป็น AMD หรือ GPU ที่ไม่ใช่ NVIDIA vLLM คือเส้นทางที่รองรับดีที่สุด (TRT-LLM ผูกอยู่กับ NVIDIA) รูปแบบ pipeline ปี 2026: dev ใช้ Ollama, staging ใช้ llama.cpp, prod ใช้ vLLM หรือ SGLang engine แต่ละตัวใช้รูปแบบน้ำหนักที่ต่างกัน คือ GGUF สำหรับตระกูล llama.cpp และ HF safetensors สำหรับ engine บน GPU ดังนั้นอาจต้องมีขั้นตอนแปลงรูปแบบอยู่ระหว่าง stage

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, engine-decision tree walker)
**Prerequisites:** All Phase 17 lessons covering engines (04, 06, 07, 09, 18)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เลือก engine จากฮาร์ดแวร์ (CPU / AMD / NVIDIA Hopper / Blackwell), ขนาดงาน (1 ผู้ใช้ / 100 / 10,000) และลักษณะงาน (แชททั่วไป / agent / context ยาว)
- ระบุสถานะโหมดบำรุงรักษาของ TGI ในปี 2026 (11 ธันวาคม 2025) และอธิบายว่าทำไมสิ่งนี้ทำให้โปรเจกต์ใหม่เอนเอียงไปทาง vLLM หรือ SGLang
- อธิบาย pipeline แบบ dev/staging/prod รวมถึงตำแหน่งของการแปลงรูปแบบ GGUF เป็น safetensors ระหว่าง stage
- อธิบายว่าทำไม "CPU เป็นหลัก" ชี้ไปที่ llama.cpp และทำไม "AMD" ตัด TRT-LLM ออก

## ปัญหา (The Problem)

ทีมของคุณเริ่มโปรเจกต์ LLM แบบ self-hosted ใหม่ วิศวกรคนหนึ่งบอกให้ใช้ Ollama อีกคนบอกให้ใช้ vLLM คนที่สามถามว่า "TGI ใช้ได้เลยโดยไม่ต้องตั้งค่าไม่ใช่เหรอ" ทั้งสามคนถูกต้องในบริบทที่ต่างกัน แต่ไม่มีใครถูกในทุกบริบท

ในปี 2026 ลำดับการตัดสินใจสำคัญมาก: ฮาร์ดแวร์มาก่อน ขนาดงานมาเป็นลำดับที่สอง และลักษณะงานมาเป็นลำดับที่สาม และเหตุการณ์เฉพาะในปี 2025 คือ TGI เข้าสู่โหมดบำรุงรักษาเมื่อวันที่ 11 ธันวาคม ก็เปลี่ยนค่าเริ่มต้นสำหรับโปรเจกต์ใหม่

## แนวคิด (The Concept)

### ห้า engine

| Engine | เหมาะกับ | หมายเหตุ |
|--------|----------|-------|
| **llama.cpp** | CPU / edge / dependency น้อย / รองรับ model ได้กว้างที่สุด | เร็วที่สุดบน CPU ควบคุมได้เต็มที่ |
| **Ollama** | แล็ปท็อปนักพัฒนา ผู้ใช้คนเดียว ติดตั้งด้วยคำสั่งเดียว | ออกแบบมาสำหรับเครื่องเดียว ควร benchmark ก่อนใช้งานใกล้เคียงโปรดักชัน |
| **TGI** | ecosystem ของ HF อุตสาหกรรมที่มีการกำกับดูแล | **เข้าโหมดบำรุงรักษา 11 ธ.ค. 2025** |
| **vLLM** | โปรดักชันแบบทั่วไป 100+ ผู้ใช้ | ค่าเริ่มต้นหลักสำหรับโปรดักชัน; v0.34.0 พ.ย. 2026 |
| **SGLang** | agentic หลายเทิร์น workload ที่มี prefix เยอะ | ใช้งานในโปรดักชันบน GPU มากกว่า 400,000 ตัว |

### การตัดสินใจด้วยฮาร์ดแวร์เป็นลำดับแรก

**ต้องการ CPU เป็นหลัก** → llama.cpp Ollama ก็ใช้ได้แต่ช้ากว่า ไม่มี engine อื่นที่สู้ได้บน CPU

**GPU ของ AMD** → vLLM คือเส้นทางที่รองรับดีที่สุด (รองรับ AMD ROCm) SGLang ก็ใช้ได้ TRT-LLM ผูกกับ NVIDIA จึงไม่เข้าเกณฑ์

**NVIDIA Hopper (H100 / H200)** → vLLM หรือ SGLang หรือ TRT-LLM ทั้งสามอยู่ระดับบนสุด

**NVIDIA Blackwell (B200 / GB200)** → TRT-LLM นำด้าน throughput (Phase 17 · 07) vLLM และ SGLang ตามมาติด ๆ

**Apple Silicon (ชิวซีรีส์ M)** → llama.cpp (Metal) Ollama ห่อหุ้มสิ่งนี้อยู่ นอกจากนี้ quickstart ของ vLLM ยังมีเส้นทาง macOS ผ่าน vLLM-Metal ด้วย

### การตัดสินใจด้วยขนาดเป็นลำดับที่สอง

**1 ผู้ใช้ / dev ในเครื่อง** → Ollama คำสั่งเดียว ได้ token แรกในไม่กี่วินาที

**10-100 ผู้ใช้ / ทีมขนาดเล็ก** → vLLM GPU เดียว

**100-10k ผู้ใช้ / โปรดักชัน** → vLLM production-stack (Phase 17 · 18) หรือ SGLang

**10k+ ผู้ใช้ / องค์กร** → vLLM production-stack + disaggregated (Phase 17 · 17) + LMCache (Phase 17 · 18)

### การตัดสินใจด้วยลักษณะงานเป็นลำดับที่สาม

**แชททั่วไป / Q&A** → vLLM ชนะด้วยค่าเริ่มต้นที่ใช้ได้กว้าง

**Agentic หลายเทิร์น (tools, planning, memory)** → RadixAttention ของ SGLang (Phase 17 · 06) โดดเด่นที่สุด

**RAG ที่ reuse prefix เยอะ** → SGLang

**การสร้างโค้ด** → vLLM ใช้ได้ดี SGLang ดีกว่าเล็กน้อยด้าน cache

**Context ยาว (128K+)** → vLLM + chunked prefill; SGLang + tiered KV

### กับดัก TGI ที่บำรุงรักษา

Hugging Face TGI เข้าสู่โหมดบำรุงรักษาเมื่อวันที่ 11 ธันวาคม 2025 — หลังจากนี้รับเฉพาะการแก้บั๊ก ในอดีตมี observability ระดับสูงสุด การเชื่อมกับ ecosystem ของ HF ดีที่สุด (model cards, เครื่องมือด้านความปลอดภัย) และตามหลัง vLLM เล็กน้อยด้าน throughput ดิบ

สำหรับโปรเจกต์ใหม่ในปี 2026: ให้ห่างจาก TGI เป็นค่าเริ่มต้น deployment ของ TGI ที่มีอยู่แล้วยังใช้ต่อได้ แต่ควรย้ายในภายหลัง SGLang และ vLLM คือค่าเริ่มต้นที่ปลอดภัยกว่า

### รูปแบบ pipeline

Dev (Ollama) → staging (llama.cpp) → prod (vLLM) engine แต่ละตัวใช้รูปแบบน้ำหนักที่ต่างกัน คือ GGUF สำหรับตระกูล llama.cpp และ HF safetensors สำหรับ engine บน GPU ดังนั้นอาจต้องมีขั้นตอนแปลงรูปแบบอยู่ระหว่าง stage วิศวกรทำซ้ำได้เร็วบนแล็ปท็อป staging ต้องสะท้อน quantization ของโปรดักชัน และ prod คือเป้าหมายการ serve

### ข้อควรระวังของ Ollama

Ollama เหมาะกับ dev มาก แต่ไม่เหมาะกับโปรดักชันที่ใช้ร่วมกัน: การ serialize ของ Go HTTP เพิ่มภาระ การจัดการ concurrency ง่ายกว่า vLLM และการรองรับ OpenTelemetry ยังตามหลัง ใช้ Ollama ในที่ที่มันโดดเด่น คือผู้ใช้คนเดียวและคำสั่งเดียว แล้วเปลี่ยนไปใช้ vLLM สำหรับงานที่ใช้ร่วมกัน

### self-hosted หรือ managed เป็นการตัดสินใจแยกต่างหาก

Phase 17 · 01 (managed hyperscalers) และ · 02 (inference platforms) ครอบคลุมระบบ managed บทเรียนนี้สมมติว่าคุณตัดสินใจจะ self-host แล้ว เหตุผลในการ self-host ได้แก่ data residency, การ fine-tune แบบกำหนดเอง, total cost of ownership เมื่อขนาดใหญ่ขึ้น และ domain model ที่ไม่มีให้ใช้บนระบบ hosted

### ตัวเลขที่ควรจำ

- TGI โหมดบำรุงรักษา: 11 ธันวาคม 2025
- vLLM v0.15.1: กุมภาพันธ์ 2026 แก้ปัญหา RTX Blackwell (SM120) v0.34.0: พฤศจิกายน 2026
- ขนาดการใช้งาน SGLang ในโปรดักชัน: GPU มากกว่า 400,000 ตัว
- throughput ของ Ollama เทียบกับ llama.cpp หรือ vLLM: ไม่มีตัวเลขจากแหล่งหลัก ให้วัดบนฮาร์ดแวร์ของคุณ

```figure
data-parallel
```

## ลงมือใช้ (Use It)

`code/main.py` คือตัวเดินผ่าน decision tree: รับฮาร์ดแวร์ + ขนาด + ลักษณะงาน แล้วเลือก engine และอธิบายเหตุผล

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-engine-picker.md` รับข้อจำกัด เลือก engine และเขียนแผนการย้ายระบบ

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ด้วยฮาร์ดแวร์ / ขนาด / ลักษณะงานของคุณ ผลลัพธ์ตรงกับที่คุณคิดไว้ไหม
2. โครงสร้างพื้นฐานของคุณมี H100 จำนวน 12 ตัวและ MI300X ของ AMD จำนวน 8 ตัว จะเลือก engine อะไร ทำไม TRT-LLM ถึงถูกตัดออก
3. ทีมหนึ่งอยากใช้ TGI ในปี 2026 เพราะ "เป็นสิ่งที่เรารู้จัก" จงโต้แย้งกรณีการย้ายระบบ
4. จาก Ollama dev ไปสู่ vLLM prod อะไรบ้างที่เปลี่ยนไปในด้าน quantization, การตั้งค่า และ observability
5. ผลิตภัณฑ์ RAG ที่มี prefix length P99 เท่ากับ 8K และ reuse สูงข้าม tenant เลือก engine และประกอบ stack ร่วมกับ Phase 17 · 11 + 18

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| llama.cpp | "ตัวสำหรับ CPU" | รองรับ model กว้างที่สุด เร็วที่สุดบน CPU |
| Ollama | "ตัวสำหรับแล็ปท็อป" | ติดตั้งด้วยคำสั่งเดียว throughput ระดับ dev |
| TGI | "ตัว serve ของ HF" | โหมดบำรุงรักษาตั้งแต่ ธ.ค. 2025 |
| vLLM | "ค่าเริ่มต้น" | baseline โปรดักชันที่ใช้กว้างในปี 2026 |
| SGLang | "ตัว agentic" | prefix เยอะ, RadixAttention |
| TRT-LLM | "ผูกกับ NVIDIA" | ผู้นำ throughput บน Blackwell เฉพาะ NVIDIA |
| GGUF | "รูปแบบของ llama.cpp" | ชุด K-quant variant ที่รวมมาให้ |
| Production-stack | "vLLM บน K8s" | deployment อ้างอิงของ Phase 17 · 18 |
| Pipeline pattern | "dev→stage→prod" | Ollama → llama.cpp → vLLM; รูปแบบน้ำหนักต่างกันในแต่ละ engine |

## อ่านเพิ่มเติม (Further Reading)

- [AI Made Tools — vLLM vs Ollama vs llama.cpp vs TGI 2026](https://www.aimadetools.com/blog/vllm-vs-ollama-vs-llamacpp-vs-tgi/)
- [Morph — llama.cpp vs Ollama 2026](https://www.morphllm.com/comparisons/llama-cpp-vs-ollama)
- [n1n.ai — Comprehensive LLM Inference Engine Comparison](https://explore.n1n.ai/blog/llm-inference-engine-comparison-vllm-tgi-tensorrt-sglang-2026-03-13)
- [PremAI — 10 Best vLLM Alternatives 2026](https://blog.premai.io/10-best-vllm-alternatives-for-llm-inference-in-production-2026/)
- [TGI maintenance announcement](https://github.com/huggingface/text-generation-inference) — release notes.
- [vLLM v0.15.1 release notes](https://github.com/vllm-project/vllm/releases)
