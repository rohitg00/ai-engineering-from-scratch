# การทำ Load Testing กับ LLM API — ทำไม k6 และ Locust ถึงให้ผลที่ไม่ตรงความจริง (Load Testing LLM APIs — Why k6 and Locust Lie)

> เครื่องมือ load test แบบดั้งเดิมไม่ได้ออกแบบมาเพื่อ streaming response, ความยาว output ที่เปลี่ยนไปในแต่ละครั้ง, metric ระดับ token หรือการที่ GPU อิ่มตัว ทีมส่วนใหญ่มักตกหลุมพรางสองอย่าง อย่างแรกคือ GIL trap: การวัดระดับ token ของ Locust รัน tokenization ภายใต้ Python GIL ซึ่งแย่งทรัพยากรกับการสร้าง request เมื่อ concurrency สูง tokenization backlog จึงทำให้ inter-token latency ที่รายงานสูงเกินจริง — คอขวดอยู่ที่ฝั่ง client ไม่ใช่ฝั่ง server อย่างที่สองคือ prompt-uniformity trap: การส่ง prompt เดิมซ้ำใน loop ทดสอบได้แค่จุดเดียวบน token distribution ขณะที่ traffic จริงมีความยาวที่หลากหลายและมี prefix match ที่หลากหลาย LLMPerf แก้ปัญหานี้ด้วย `--mean-input-tokens` + `--stddev-input-tokens` การจับคู่เครื่องมือในปี 2026: เครื่องมือเฉพาะทาง LLM (GenAI-Perf, LLMPerf, LLM-Locust, guidellm) ให้ความแม่นยำระดับ token; **k6 v2026.1.0** + **k6 Operator 1.0 GA (Sept 2025)** รองรับ streaming และรันแบบกระจายบน Kubernetes ผ่าน TestRun/PrivateLoadZone CRD เหมาะที่สุดสำหรับ CI/CD gate; Vegeta สำหรับทดสอบ saturation ด้วย constant rate ในภาษา Go; Locust 2.43.3 ต้องใช้ร่วมกับ LLM-Locust extension เท่านั้นจึงจะรองรับ streaming รูปแบบ load ได้แก่ steady-state, ramp, spike (ทดสอบ autoscaling) และ soak (หา memory leak)

**Type:** Build
**Languages:** Python, TypeScript (stdlib, toy realistic-prompt generator + latency collector)
**Prerequisites:** Phase 17 · 08 (Inference Metrics), Phase 17 · 03 (GPU Autoscaling)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย anti-pattern สองแบบ (GIL trap, prompt-uniformity trap) ที่ทำให้เครื่องมือ load test ทั่วไปให้ผลผิดความจริงกับ LLM API
- เลือกเครื่องมือให้เหมาะกับจุดประสงค์: LLMPerf (รัน benchmark), k6 + streaming extension (CI gate), guidellm (synthetic ขนาดใหญ่), GenAI-Perf (reference ของ NVIDIA)
- ออกแบบรูปแบบ load สี่แบบ (steady, ramp, spike, soak) และระบุ failure mode ที่แต่ละแบบตรวจจับได้
- สร้าง prompt distribution ที่สมจริง โดยใช้ค่าเฉลี่ย + ส่วนเบี่ยงเบนมาตรฐานของ input token แทนการใช้ความยาวคงที่

## ปัญหา (The Problem)

คุณทดสอบ LLM endpoint ด้วย k6 ที่ผู้ใช้พร้อมกัน 500 คน และระบบรับไหว คุณจึง deploy แต่พอขึ้น production ที่มีผู้ใช้จริงเพียง 200 คน service ก็ล่ม — P99 TTFT พุ่งสูง และ GPU ทำงานเต็มที่

เหตุการณ์นี้เกิดจากสองสาเหตุ อย่างแรก k6 ส่ง prompt ที่เหมือนกันทุกประการ 500 รายการ ทำให้ request coalescing และ prefix caching ของคุณทำให้ดูเหมือนว่ากำลังจัดการ decode พร้อมกัน 500 รายการ ทั้งที่จริงจัดการอยู่เพียงรายการเดียว อย่างที่สอง k6 ไม่ติดตาม inter-token latency บน streaming response ในแบบที่ผู้ใช้รู้สึกได้จริง เพราะมันเห็นเพียง HTTP connection เดียว ไม่ได้เห็น 500 token ที่มาถึงในช่วงเวลาที่ต่างกัน

การทำ load testing สำหรับ LLM เป็นศาสตร์เฉพาะของตัวเอง

## แนวคิด (The Concept)

### GIL trap (Locust)

Locust ใช้ Python และรัน tokenization ฝั่ง client ภายใต้ GIL เมื่อ concurrency สูง tokenizer จะต้องรอคิวหลังการสร้าง request ทำให้ inter-token latency ที่รายงานรวม tokenization backlog ฝั่ง client เข้าไปด้วย คุณจึงคิดว่า server ช้า ทั้งที่ปัญหาอยู่ที่ test harness

วิธีแก้: ใช้ LLM-Locust extension ที่ย้าย tokenization ไปรันในโปรเซสแยก หรือใช้ harness ที่เขียนด้วยภาษาแบบ compiled (k6, LLMPerf ที่ใช้ tokenizers.rs)

### Prompt-uniformity trap

เครื่องมือ load test ที่เรารู้จักทั้งหมดให้กำหนด prompt ได้เพียงอันเดียว ใน loop test 10,000 รอบ จะส่ง prompt เดิมเป๊ะทุกครั้ง server จึงเห็น prefix เดิมทุกครั้ง prefix cache hit เข้าใกล้ 100% และ throughput ดูดีเกินจริง

วิธีแก้: สุ่มตัวอย่างจาก prompt distribution LLMPerf ใช้ `--mean-input-tokens 500 --stddev-input-tokens 150` — ความยาวหลากหลาย เนื้อหาหลากหลาย

### รูปแบบ load สี่แบบ

1. **Steady-state** — RPS คงที่ 30-60 นาที ตรวจจับ: performance regression เทียบกับ baseline
2. **Ramp** — เพิ่ม RPS เป็นเส้นตรงจาก 0 ไปถึงเป้าหมายภายใน 15 นาที ตรวจจับ: จุดที่ความจุเริ่มรับไม่ไหว, ความผิดปกติช่วง warm-up
3. **Spike** — RPS เพิ่มขึ้นฉับพลัน 3-10 เท่าเป็นเวลา 2 นาที แล้วลดกลับ ตรวจจับ: latency ของ autoscaling, queue อิ่มตัว, ผลกระทบจาก cold-start
4. **Soak** — steady-state นาน 4-8 ชั่วโมง ตรวจจับ: memory leak, connection-pool drift, observability overflow

### การจับคู่เครื่องมือปี 2026

**LLMPerf** (Anyscale) — เขียนด้วย Python แต่ tokenization ใช้ Rust เป็นฐาน ใช้ prompt แบบค่าเฉลี่ย/ส่วนเบี่ยงเบนมาตรฐาน รองรับ streaming เป็นตัวเลือกเริ่มต้นที่ดีที่สุดสำหรับการรัน performance test

**NVIDIA GenAI-Perf** — reference ของ NVIDIA ใช้ Triton client ครอบคลุม metric ครบถ้วน โปรดทราบว่า ITL ของมันไม่รวม TTFT แต่ของ LLMPerf รวมอยู่ด้วย ดังนั้นเครื่องมือสองตัวจึงให้ค่า TPOT ต่างกันสำหรับ server ตัวเดียวกัน

**LLM-Locust** (TrueFoundry) — Locust extension ที่แก้ GIL trap ใช้ Locust DSL ที่คุ้นเคยพร้อม streaming metric

**guidellm** — การทำ benchmark แบบ synthetic ขนาดใหญ่

**k6 v2026.1.0** + **k6 Operator 1.0 GA (Sept 2025)**:
- ตัว k6 เอง (Go, compiled, ไม่มี GIL) เพิ่ม metric ที่รองรับ streaming
- k6 Operator ใช้ TestRun / PrivateLoadZone CRD สำหรับการทดสอบแบบกระจายบน Kubernetes
- เหมาะที่สุดสำหรับ CI/CD gate และการทดสอบ SLA

**Vegeta** — เขียนด้วย Go ง่ายกว่า k6 ทดสอบ HTTP saturation ด้วย constant rate ไม่รู้จัก LLM แต่เหมาะกับการทดสอบ gateway / rate limit

**Locust 2.43.3 แบบ stock** — มี GIL trap เมื่อใช้กับ LLM ต้องใช้ร่วมกับ LLM-Locust extension เท่านั้น

### SLA gate ใน CI

รัน k6 บน PR โดยมีเงื่อนไขดังนี้:

- รันอย่างละ 30-50 iteration ที่ RPS ระดับ baseline
- Gate: P50/P95 TTFT, 5xx < 5%, TPOT ต่ำกว่า threshold
- ให้ build fail เมื่อไม่ผ่านเกณฑ์

### Prompt distribution ที่สมจริง

สร้างจากตัวอย่าง traffic จริง (ถ้ามี) หรือจาก distribution ที่เผยแพร่อยู่แล้ว (เช่น prompt จาก ShareGPT สำหรับแชท, HumanEval สำหรับโค้ด) ป้อนค่าเฉลี่ย + ส่วนเบี่ยงเบนมาตรฐานให้ LLMPerf และหลีกเลี่ยงการวน loop ด้วย prompt เดียวทุกกรณี

### ตัวเลขที่คุณควรจำ

- k6 Operator 1.0 GA: กันยายน 2025
- k6 v2026.1.0: metric ที่รองรับ streaming
- การรัน LLMPerf โดยทั่วไป: 100-1000 request ที่ concurrency X
- CI gate โดยทั่วไป: 30-50 iteration ต่อ PR
- รูปแบบทั้งสี่: steady, ramp, spike, soak

```figure
load-pattern-waves
```

## ลองใช้งาน (Use It)

`code/main.py` จำลอง load test ด้วย prompt distribution ที่สมจริง วัดค่า TPOT ที่แท้จริง และสาธิต uniform-prompt trap

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-load-test-plan.md` โดยรับ workload และ SLA แล้วเลือกเครื่องมือพร้อมออกแบบรูปแบบ load ทั้งสี่

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เปรียบเทียบ distribution แบบ uniform กับแบบสมจริง — ช่องว่างอยู่ตรงไหน?
2. เขียน k6 script สำหรับ CI gate: TTFT P95 < 800 ms ที่ 100 concurrent, ใช้เวลารัน 5 นาที
3. soak test ของคุณแสดงว่า memory เพิ่มขึ้น 50 MB/ชั่วโมง ระบุสามสาเหตุที่เป็นไปได้ และ instrumentation ที่ใช้แยกแยะระหว่างสาเหตุเหล่านั้น
4. ทำ spike test จาก 10 RPS ไปเป็น 100 RPS เวลา recovery ที่คาดไว้คือเท่าไร หากมี Karpenter + vLLM production-stack อยู่แล้ว (Phase 17 · 03 + 18)?
5. GenAI-Perf รายงาน TPOT=6ms ส่วน LLMPerf รายงาน TPOT=11ms บน server ตัวเดียวกัน จงอธิบาย

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| LLMPerf | "harness สำหรับ LLM" | เครื่องมือ benchmark ของ Anyscale รองรับ streaming |
| GenAI-Perf | "เครื่องมือของ NVIDIA" | harness อ้างอิงของ NVIDIA |
| LLM-Locust | "Locust สำหรับ LLM" | Locust extension ที่แก้ GIL trap |
| guidellm | "benchmark แบบ synthetic" | เครื่องมือ synthetic ขนาดใหญ่ |
| k6 Operator | "k6 บน K8s" | k6 แบบกระจายที่ใช้ CRD |
| GIL trap | "overhead ของ Python client" | tokenization backlog ทำให้ latency ที่รายงานสูงเกินจริง |
| Prompt-uniformity trap | "คำโกหกจาก prompt เดียว" | วน loop ด้วย prompt เดิมจน hit cache ทำให้ throughput สูงเกินจริง |
| Steady-state | "load คงที่" | RPS คงที่เป็นเวลา N นาที |
| Ramp | "ไล่ขึ้นเป็นเส้นตรง" | จาก 0 ถึงเป้าหมายตลอดช่วงเวลาที่กำหนด |
| Spike | "burst test" | เพิ่มเป็นหลายเท่าฉับพลันแล้วลดกลับ |
| Soak | "test ระยะยาว" | รันหลายชั่วโมงเพื่อตรวจจับ leak |

## อ่านเพิ่มเติม (Further Reading)

- [TianPan — Load Testing LLM Applications](https://tianpan.co/blog/2026-03-19-load-testing-llm-applications)
- [PremAI — Load Testing LLMs 2026](https://blog.premai.io/load-testing-llms-tools-metrics-realistic-traffic-simulation-2026/)
- [NVIDIA NIM — Introduction to LLM Inference Benchmarking](https://docs.nvidia.com/nim/large-language-models/1.0.0/benchmarking.html)
- [TrueFoundry — LLM-Locust](https://www.truefoundry.com/blog/llm-locust-a-tool-for-benchmarking-llm-performance)
- [LLMPerf](https://github.com/ray-project/llmperf)
- [k6 Operator](https://github.com/grafana/k6-operator)
