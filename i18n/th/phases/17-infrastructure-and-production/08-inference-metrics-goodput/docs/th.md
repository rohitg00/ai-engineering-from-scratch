# เมตริกของ Inference — TTFT, TPOT, ITL, Goodput, P99 (Inference Metrics — TTFT, TPOT, ITL, Goodput, P99)

> ห้าเมตริกนี้เป็นตัวตัดสินว่า inference deployment ทำงานได้ดีหรือไม่ TTFT คือ prefill บวก queue บวก network TPOT (มักรายงานในชื่อ ITL แม้เครื่องมือต่าง ๆ จะไม่เห็นตรงกันว่า ITL นับ token แรกหรือไม่) คือค่าใช้จ่ายของ decode ต่อ token ที่ถูกจำกัดด้วยหน่วยความจำ End-to-end latency คือ TTFT บวก TPOT คูณความยาว output Throughput คือจำนวน token ต่อวินาทีที่รวมทั้ง fleet แต่เมตริกที่สำคัญต่อผลิตภัณฑ์จริง ๆ คือ goodput ซึ่งคือสัดส่วนของ request ที่ผ่าน SLO ทุกข้อพร้อมกัน Throughput สูงแต่ goodput ต่ำหมายความว่าคุณกำลังประมวลผล token ที่ไม่ไปถึงผู้ใช้ทันเวลา ตัวเลขอ้างอิงสำหรับ Llama-3.1-8B-Instruct บน TRT-LLM ในปี 2026 คือ TTFT เฉลี่ย 162 ms, TPOT เฉลี่ย 7.33 ms, E2E เฉลี่ย 1,093 ms ให้รายงาน P50, P90, P99 เสมอ อย่ารายงานแค่ค่าเฉลี่ย และระวังกับดักของการวัด: GenAI-Perf ไม่นับ TTFT ในการคำนวณ ITL ส่วน LLMPerf นับรวม ซึ่งทำให้เครื่องมือทั้งสองให้ค่า TPOT ไม่ตรงกันสำหรับการรันเดียวกัน

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy percentile calculator and goodput reporter)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ให้นิยามของ TTFT, TPOT, ITL, E2E, throughput และ goodput อย่างแม่นยำ และระบุชื่อองค์ประกอบที่แต่ละตัววัด
- อธิบายว่าทำไมค่าเฉลี่ยจึงเป็นสถิติที่ไม่เหมาะกับการให้บริการ LLM และวิธีอ่าน P50/P90/P99
- สร้าง SLO แบบหลายเงื่อนไข (เช่น TTFT<500 ms AND TPOT<15 ms AND E2E<2 s) และคำนวณ goodput เทียบกับเงื่อนไขนั้น
- ระบุเครื่องมือ benchmark สองตัวที่ให้ค่า TPOT ไม่ตรงกันสำหรับการรันเดียวกัน และอธิบายว่าเพราะเหตุใด

## ปัญหา (The Problem)

"Throughput ของเราคือ 15,000 tokens ต่อวินาที" แล้วไง ถ้า 40% ของ request ใช้เวลาเกิน 2 วินาทีแบบ end-to-end ผู้ใช้ก็ได้เลิกใช้เซสชันไปแล้ว Throughput เพียงอย่างเดียวไม่ได้บอกว่าผลิตภัณฑ์ทำงานได้จริงหรือไม่

Inference มี latency หลายแกน และแต่ละแกนล้มเหลวต่างกัน Prefill ถูกจำกัดด้วย compute และปรับขนาดตามความยาว prompt Decode ถูกจำกัดด้วยหน่วยความจำและปรับขนาดตาม batch size ความหน่วงจากคิวเป็นปัญหาเชิงปฏิบัติการ ส่วน network เป็นปัญหาระยะทางทางกายภาพ คุณจึงต้องใช้เมตริกที่แยกกันสำหรับแต่ละส่วน ต้องใช้เปอร์เซนไทล์ และต้องมีค่ารวมตัวเดียวที่บอกว่า "ผู้ใช้ได้สิ่งที่คาดหวังหรือไม่" ซึ่งก็คือ goodput

## แนวคิด (The Concept)

### TTFT — เวลาถึง token แรก

`TTFT = queue_time + network_request + prefill_time`

Prefill ครองเวลาเมื่อ prompt ยาว บน Llama-3.3-70B FP8 บน H100 prompt ขนาด 32k ใช้เวลาประมาณ ~800 ms สำหรับ prefill ล้วน ๆ เวลาในคิวคือพฤติกรรมของ scheduler ภายใต้โหลด Network request คือเวลาบนสาย รวมถึง TLS TTFT คือ latency ที่ผู้ใช้เห็นก่อนที่จะมีอะไรสตรีมกลับมา

### TPOT / ITL — ความหน่วงระหว่าง token

มีหลายชื่อสำหรับปริมาณเดียวกัน `TPOT` (เวลาต่อ output token), `ITL` (ความหน่วงระหว่าง token), `decode latency per token` — ทั้งหมดหมายถึงสิ่งเดียวกัน คือเวลาระหว่าง token ที่สตรีมติดกันหลัง token แรก

`TPOT = (decode_forward_time + scheduler_overhead) / tokens_produced`

บนสแตก Llama-3.3-70B H100 เดิมที่ใช้ chunked prefill, TPOT เฉลี่ยประมาณ 7 ms ถ้าไม่ใช้ chunked prefill ระหว่างที่ sequence ข้างเคียงกำลัง prefill ยาว ๆ TPOT อาจพุ่งขึ้นถึง 50 ms ให้ดู P99 ไม่ใช่ค่าเฉลี่ย

### E2E latency — ความหน่วงแบบ end-to-end

`E2E = TTFT + TPOT * output_tokens + network_response`

สำหรับ output ยาว (>500 tokens) E2E ถูกครอบงำด้วย TPOT สำหรับ output สั้นที่มี prompt ยาว E2E ถูกครอบงำด้วย TTFT รายงาน E2E ที่ปรับตามความยาว output ด้วย

### Throughput — ปริมาณงานต่อหน่วยเวลา

`throughput = total_output_tokens / elapsed_time`

เป็นเมตริกรวม บอกประสิทธิภาพของ fleet แต่ไม่ได้บอกสุขภาพของ request แต่ละตัว

### Goodput — เมตริกที่คุณให้ความสำคัญจริง ๆ

`goodput = fraction of requests meeting (TTFT <= a) AND (TPOT <= b) AND (E2E <= c)`

SLO คือข้อกำหนดหลายเงื่อนไข request จะ "ดี" ก็ต่อเมื่อทุกเงื่อนไขเป็นจริง Goodput คือสัดส่วนนั้น บางงานวิจัยและ dashboard รายงาน goodput เป็นอัตราแทน คือจำนวน request ต่อวินาทีที่ผ่าน SLO ทุกข้อ คุณแปลงได้โดยคูณสัดส่วนด้วยอัตรา request throughput สูงที่ goodput 60% คือความล้มเหลว throughput ต่ำที่ goodput 99% คือเป้าหมาย

ในปี 2026 goodput เป็นเมตริกที่ใช้ในผลการส่งของ MLPerf Inference v6.0 และในการติดตาม SLA ภายในของผู้ให้บริการ AI platform

### ทำไมค่าเฉลี่ยจึงเป็นสถิติที่ผิด

การกระจายของ latency ใน LLM เบ้ไปทางขวา decode batch ที่มี neighbor เป็น long-prefill หนึ่งตัวอาจส่ง 500 token ด้วย TPOT ~7 ms และ 20 token ด้วย TPOT ~60 ms TPOT เฉลี่ยคือ 9 ms แต่ P99 ของ TPOT คือ 65 ms ผู้ใช้เจอ P99 บ่อย ๆ นั่นแหละคือเหตุผลที่พวกเขาจากไป

รายงานสามค่าเสมอ (P50, P90, P99) สำหรับประสบการณ์ผู้ใช้ P99 คือค่าที่คุณควรปรับให้ดีที่สุด

### ตัวเลขอ้างอิง — Llama-3.1-8B-Instruct บน TRT-LLM, 2026

- TTFT เฉลี่ย: 162 ms
- TPOT เฉลี่ย: 7.33 ms
- E2E เฉลี่ย: 1,093 ms
- P99 ของ TPOT: อยู่ระหว่าง 10-25 ms ขึ้นอยู่กับการตั้งค่า chunked-prefill

เหล่านี้คือจุดอ้างอิงที่ NVIDIA เผยแพร่ ค่าจะเปลี่ยนไปตามขนาดโมเดล (โมเดล 70B จะแสดงค่าประมาณ 3-5 เท่า) ฮาร์ดแวร์ (H100 เทียบกับ B200 ราว 3 เท่า) และโหลด

### กับดักของการวัดผล

สองในเครื่องมือ benchmark ปี 2026 ที่ใช้กันมากที่สุดให้ค่า TPOT ไม่ตรงกันสำหรับการรันเดียวกัน:

- **NVIDIA GenAI-Perf**: ไม่นับ TTFT ในการคำนวณ ITL ITL เริ่มนับจาก token ที่ 2
- **LLMPerf**: นับรวม TTFT ITL เริ่มนับจาก token ที่ 1

สำหรับ request ที่มี TTFT 500 ms และ output 100 token ใช้เวลา decode รวม 700 ms GenAI-Perf รายงานว่า `ITL = 700/99 = 7.07 ms` ส่วน LLMPerf รายงานว่า `ITL = 1200/100 = 12.00 ms` การเลือกเครื่องมือจึงเปลี่ยนตัวเลข

ระบุเสมอว่าใช้เครื่องมือไหน และเผยแพร่นิยามเสมอ

### การสร้าง SLO

SLO ที่สมเหตุสมผลสำหรับแชตโมเดล 70B ที่ใช้โดยผู้บริโภคในปี 2026:

- TTFT P99 <= 800 ms
- TPOT P99 <= 25 ms
- E2E P99 <= 3 s สำหรับ output ที่น้อยกว่า 300 token
- เป้าหมาย goodput >= 99%

SLO ขององค์กรมักตั้ง TTFT ให้เข้มขึ้น (200-400 ms) และผ่อน E2E ลง ประเด็นคือเขียนมันลงไป วัดทั้งสามค่า และติดตาม goodput เป็นค่ารวมค่าเดียว

### วิธีวัด

- รันทราฟฟิกจริงหรือ synthetic ที่สมจริง (LLMPerf พร้อม `--mean-input-tokens 800 --stddev-input-tokens 300 --mean-output-tokens 150`)
- ตั้งเป้าการรัน benchmark ไว้ที่ 2 เท่าของ concurrency สูงสุด
- รัน 30-50 รอบ และหาเปอร์เซนไทล์จาก sample รวม
- เผยแพร่พร้อมชื่อเครื่องมือ เวอร์ชันเครื่องมือ โมเดล ฮาร์ดแวร์ concurrency และการกระจายของ prompt

```figure
throughput-latency
```

## ลองใช้งาน (Use It)

`code/main.py` คือเครื่องคำนวณ goodput แบบง่าย สร้างการกระจาย latency แบบ synthetic ใช้ SLO แล้วคำนวณ goodput นอกจากนี้ยังแสดงความต่างของ TPOT ระหว่าง GenAI-Perf กับ LLMPerf บน trace เดียวกันด้วย

เครื่องมือ [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?users=1) แสดงให้เห็นว่าเวลาต่อ output token มาจากไหนบน NVIDIA L4 การ decode หนึ่งขั้นอ่านน้ำหนักโมเดล 16.41 GB ซึ่งใช้เวลาอย่างน้อย 54.7 ms ที่ 300 GB/s ส่วนขั้นที่วัดได้ใช้เวลา 60.16 ms

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-slo-goodput-gate.md` เมื่อได้ workload และ SLO แล้ว มันจะสร้างสูตร benchmark ที่พร้อมใช้งานกับ CI/CD ซึ่งใช้ goodput เป็นเกณฑ์กั้นการ deploy แทน throughput

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สร้างการกระจายที่มี tail spike 1% goodput เปลี่ยนไปอย่างไรเมื่อคุณเข้มค่า P99 TPOT จาก 30 ms เป็น 15 ms
2. ผู้ขายรายหนึ่งอ้างว่า "15,000 tok/s บน Llama 3.3 70B H100" จงระบุคำถามสามข้อที่ควรถามก่อนเชื่อถือตัวเลขนี้
3. ทำไม chunked prefill จึงช่วยปกป้อง P99 TPOT แต่ไม่ได้ปกป้อง TPOT เฉลี่ย
4. สร้าง SLO สำหรับผู้บริโภคของ voice assistant (token แรกถูก "ได้ยิน" ไม่ใช่ "อ่าน") เมตริกไหนที่ผู้ใช้มองเห็นได้มากที่สุด
5. อ่าน README ของ LLMPerf และเอกสารของ GenAI-Perf ระบุเมตริกอื่นอีกสามตัวที่เครื่องมือทั้งสองให้ค่าไม่ตรงกัน

## คำศัพท์สำคัญ (Key Terms)

| Term | คนมักพูดว่า | หมายความว่าจริง ๆ |
|------|----------------|------------------------|
| TTFT | "เวลาถึง token แรก" | Queue + network + prefill; ครอบงำด้วย prefill เมื่อ prompt ยาว |
| TPOT | "เวลาต่อ output token" | ค่าใช้จ่ายของ decode ต่อ token หลัง token แรก ที่ถูกจำกัดด้วยหน่วยความจำ |
| ITL | "ความหน่วงระหว่าง token" | เหมือนกับ TPOT ในเครื่องมือส่วนใหญ่ (ไม่ใช่ทั้งหมด ดู GenAI-Perf) |
| E2E | "end to end" | TTFT + TPOT * output_len; บวก network ฝั่ง response เพิ่มเข้าไป |
| Throughput | "tok/s" | ประสิทธิภาพของ fleet; ไร้ประโยชน์หากไม่มี percentile ของ latency |
| Goodput | "อัตราที่ผ่าน SLO" | สัดส่วนของ request ที่ผ่านทุกเงื่อนไข SLO พร้อมกัน |
| P99 | "tail" | latency แย่สุด 1 ใน 100; เมตริกประสบการณ์ผู้ใช้ |
| SLO multi-constraint | "ข้อกำหนดรวม" | AND ของขอบ latency ทั้งสามค่า; request ล้มเหลวหากข้อใดข้อหนึ่งถูกละเมิด |
| GenAI-Perf vs LLMPerf | "กับดักของเครื่องมือ" | เครื่องมือให้ผลไม่ตรงกันว่า ITL นับรวม TTFT หรือไม่ |

## อ่านเพิ่มเติม (Further Reading)

- [NVIDIA NIM — LLM Benchmarking Metrics](https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html) — นิยามมาตรฐานของ TTFT, ITL, TPOT
- [Anyscale — LLM Serving Benchmarking Metrics](https://docs.anyscale.com/llm/serving/benchmarking/metrics) — นิยามทางเลือกและสูตรการวัด
- [BentoML — LLM Inference Metrics](https://bentoml.com/llm/inference-optimization/llm-inference-metrics) — การวัดเชิงปฏิบัติบน deployment จริง
- [LLMPerf](https://github.com/ray-project/llmperf) — benchmark โอเพนซอร์สที่ใช้ Ray
- [GenAI-Perf](https://github.com/triton-inference-server/perf_analyzer/blob/main/genai-perf/README.md) — เครื่องมือ benchmark ของ NVIDIA
- [MLPerf Inference](https://mlcommons.org/benchmarks/inference-datacenter/) — benchmark ที่อิงกับ goodput และเป็นที่ยอมรับในอุตสาหกรรม
