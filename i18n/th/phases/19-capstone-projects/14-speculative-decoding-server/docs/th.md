# Capstone 14 — เซิร์ฟเวอร์ inference แบบ Speculative Decoding (Capstone 14 — Speculative-Decoding Inference Server)

> Speculative decoding — draft ตัวราคาถูกเสนอ token ล่วงหน้า แล้ว target model ตรวจสอบทั้งหมดในการ forward pass เดียว — ตอนนี้เป็นการ optimization ที่พร้อมใช้งานจริงใน production ไม่ใช่เทคนิควิจัยอีกต่อไป EAGLE-3 ใน vLLM 0.7 ให้ throughput เพิ่มขึ้น 2.5-3 เท่าบน traffic จริง P-EAGLE (AWS 2026) ดันการ speculation แบบขนานให้ไปได้ไกลกว่าเดิม SpecForge ของ SGLang ใช้เทรน draft head ในระดับใหญ่ Speculators ของ Red Hat เผยแพร่ draft ที่ align แล้วสำหรับโมเดลโอเพนซอร์สยอดนิยม TensorRT-LLM ทำให้ speculative decoding เป็นฟีเจอร์หลักบน NVIDIA สแต็ก serving ระดับ production ในปี 2026 คือ vLLM หรือ SGLang ที่ใช้ draft ตระกูล EAGLE, การ quantize แบบ FP8 หรือ INT4 และ HPA ที่สเกลตาม queue-wait งาน capstone นี้คือการ serve โมเดลโอเพนซอร์สสองตัวให้ได้ throughput อย่างน้อย 2.5 เท่าของ baseline พร้อมรายงาน tail latency ฉบับเต็ม

**Type:** Capstone
**Languages:** Python (serving), TypeScript, C++ / CUDA (kernel inspection), YAML (configs)
**Prerequisites:** Phase 3 (deep learning), Phase 7 (transformers), Phase 10 (LLMs from scratch), Phase 17 (infrastructure)
**Phases ที่ใช้:** P3 · P7 · P10 · P17
**Time:** 30 hours

## ปัญหา (Problem)

Speculative decoding กลายเป็นของทั่วไปในปี 2026 EAGLE-3 draft head เทรนจาก hidden states ของ target model และทำนาย N token ล่วงหน้า จากนั้น target model ตรวจสอบในการ pass เดียว อัตรา acceptance 60-80% แปลเป็น throughput end-to-end 2-3 เท่า vLLM 0.7 รองรับฟีเจอร์นี้มาในตัว SGLang + SpecForge ให้ training pipeline Speculators ของ Red Hat เผยแพร่ draft ที่ align แล้วสำหรับ Llama 3.3 70B, Qwen3-Coder-30B MoE และ GPT-OSS-120B

ความยากอยู่ที่การดำเนินงาน serving ไม่ใช่ตัวโมเดล อัตรา acceptance เปลี่ยนไปตามการกระจายตัวของ traffic (ShareGPT เทียบกับโค้ดเทียบกับข้อมูลเฉพาะโดเมน) Tail latency เมื่อ rejection เกิดขึ้นแย่กว่าการไม่ใช้ speculation ดังนั้นคุณต้องรายงาน p99 ที่ batch size หลายขนาด ไม่ใช่แค่ tokens/sec ในสภาวะคงที่ ต้นทุนต่อ 1M token เทียบกับ API ของ Anthropic / OpenAI คือสิ่งที่ทำให้ตัวเลขน่าเชื่อถือ

## แนวคิด (Concept)

Speculative decoding มีสองชั้น **draft** model (EAGLE-3 head, ngram หรือโมเดลขนาดเล็กที่ align กับ target) เสนอ token ที่เป็นไปได้ k ตัวในแต่ละขั้น **target** model ตรวจสอบทั้ง k ตัวใน pass เดียว prefix ใดที่ได้รับการยอมรับจะแทนที่เส้นทาง greedy อัตรา acceptance ขึ้นอยู่กับความ align ระหว่าง draft กับ target และการกระจายของ input

EAGLE-3 ชนะ draft แบบ ngram ใน traffic ส่วนใหญ่ P-EAGLE รัน speculation แบบขนานเพื่อให้ draft tree ลึกขึ้น ข้อแลกเปลี่ยนคือ P99 latency เมื่อเกิด rejection จะสูงขึ้น เพราะ verify pass มีขนาดใหญ่ขึ้น config ของ serving ต้องรายงาน latency แยกตาม batch size เพื่อให้เห็นปัญหานี้

การ deploy ใช้ Kubernetes vLLM 0.7 รัน replica หนึ่งตัวต่อหนึ่ง GPU หรือต่อหนึ่ง tensor-parallel shard HPA สเกลตาม queue-wait แทน CPU การ quantize แบบ FP8 (Marlin) และ INT4 (AWQ) ทำให้หน่วยความจำ GPU อยู่ในขอบเขตของ H100 / H200 รายงาน end-to-end ประกอบด้วย throughput, อัตรา acceptance, p50/p99 ที่ batch 1/8/32 และ $/1M token

## สถาปัตยกรรม (Architecture)

```
request ingress
    |
    v
vLLM server (0.7) or SGLang (0.4)
    |
    +-- draft: EAGLE-3 heads | P-EAGLE parallel | ngram fallback
    +-- target: Llama 3.3 70B | Qwen3-Coder-30B | GPT-OSS-120B
    |     quantized FP8-Marlin or INT4-AWQ
    |
    v
verify pass: batch k draft tokens through target
    |
    v (accept prefix; resample for rejected suffix)
    v
token stream back to client
    |
    v
Prometheus metrics: throughput, acceptance rate, queue wait, latency p50/p99
    |
    v
HPA on queue-wait metric
```

## Stack

- Serving: vLLM 0.7 หรือ SGLang 0.4
- Speculative methods: EAGLE-3 draft heads, P-EAGLE parallel speculation, ngram fallback
- Draft training: SpecForge (SGLang) หรือ Red Hat Speculators
- Target models: Llama 3.3 70B, Qwen3-Coder-30B MoE, GPT-OSS-120B
- Quantization: FP8 (Marlin), INT4 AWQ
- Deployment: Kubernetes + NVIDIA device plugin; HPA บน queue-wait metric
- Eval: ShareGPT, MT-Bench-v2, GSM8K, HumanEval สำหรับการวัด acceptance ที่กระจายตามโดเมน
- Reference: TensorRT-LLM speculative decoding สำหรับ vendor baseline

```figure
cf-spec-decode
```

## ลงมือสร้าง (Build It)

1. **เตรียม target model.** เลือก Llama 3.3 70B quantize เป็น FP8 ด้วย Marlin แล้ว deploy บน vLLM 0.7 บน 1xH100 (หรือ 2x tensor-parallel)

2. **แหล่ง draft.** ดึง EAGLE-3 draft head ที่ align แล้วจาก Red Hat Speculators (หรือเทรนเองด้วย SpecForge) แล้วโหลดเข้า config ของ speculative decoding ใน vLLM

3. **ตัวเลข baseline.** ก่อนเปิด speculation วัด tokens/s ที่ batch 1/8/32, p50/p99 latency และการใช้งาน GPU เผยแพร่ตัวเลขเหล่านี้

4. **เปิด EAGLE-3.** เปลี่ยน config แล้วรัน benchmark เดิมซ้ำ รายงาน speedup, อัตรา acceptance และผลต่างของ p99 tail latency

5. **P-EAGLE.** เปิด parallel speculation วัด draft tree ที่ลึกกว่าเมื่อเทียบกับ EAGLE-3 แบบ serial รายงานจุดที่ P-EAGLE เริ่มช่วยและจุดที่เริ่มทำให้แย่ลง

6. **Domain traffic.** รัน ShareGPT, HumanEval และ traffic เฉพาะโดเมนผ่าน server เดียวกัน วัดอัตรา acceptance ของแต่ละการกระจาย ระบุว่า draft เริ่มเคลื่อนออกจากเป้าเมื่อใด

7. **Target model ตัวที่สอง.** รัน pipeline เดิมกับ Qwen3-Coder-30B MoE การทำ draft ยากกว่า เพราะมี noise จาก MoE routing รายงานผล

8. **K8s HPA.** Deploy บน K8s โดยให้ HPA ติดตาม `queue_wait_ms` แสดงการ scale-out เมื่อ load เพิ่มเป็นสามเท่า

9. **เปรียบเทียบต้นทุน.** คำนวณ $/1M token เทียบกับ Anthropic Claude Sonnet 4.7 และ OpenAI GPT-5.4 บน eval ชุดเดียวกัน เผยแพร่ผล

## นำไปใช้ (Use It)

```
$ curl https://infer.example.com/v1/chat/completions -d '{"messages":[...]}'
[serve]     vLLM 0.7, Llama 3.3 70B FP8, EAGLE-3 active
[decode]    bs=8, accepted_tokens_per_step=3.2, acceptance_rate=0.76
[latency]   first-token 42ms, full-response 980ms (620 tokens)
[cost]      $0.34 per 1M output tokens at sustained throughput
```

## Ship It

`outputs/skill-inference-server.md` อธิบายสิ่งที่ต้องส่งมอบ คือ serving stack ที่วัดผลแล้วพร้อม speculative decoding, รายงาน benchmark ฉบับเต็ม และการ deploy บน K8s

| Weight | Criterion | How it is measured |
|:-:|---|---|
| 25 | Measured speedup vs baseline | throughput 2.5 เท่าขึ้นไปที่คุณภาพเท่ากันบนสองโมเดล |
| 20 | Acceptance rate on realistic traffic | รายงานอัตรา acceptance แยกตามการกระจายข้อมูล |
| 20 | P99 tail-latency discipline | p99 ที่ batch 1/8/32 ทั้งที่มีและไม่มี speculation |
| 20 | Ops | K8s deploy, HPA บน queue-wait, rollout ราบรื่น |
| 15 | Write-up and methodology | คำอธิบายที่ชัดเจนว่าเปลี่ยนอะไรและเพราะเหตุใด |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. วัดการเสื่อมของอัตรา acceptance เมื่อ draft ช้ากว่า target หนึ่งเวอร์ชัน (เช่น Llama 3.3 -> 3.4 drift) สร้าง monitoring alert

2. เขียน ngram-fallback: หาก acceptance ของ EAGLE-3 ลดต่ำกว่าเกณฑ์ ให้สลับไปใช้ draft แบบ ngram รายงานการปรับปรุงความน่าเชื่อถือ

3. รันการทดลอง MoE แบบควบคุม: Qwen3-Coder-30B ตัวเดิมโดยใส่ routing noise กับไม่ใส่ วัดความไวของ draft acceptance ต่อ noise

4. ขยายไปยัง H200 (141 GB) รายงานพื้นที่ว่างต่อ replica ที่เพิ่มขึ้นตามขนาดโมเดล และตอบว่าคุณสามารถ serve Llama 3.3 70B ที่ไม่ได้ quantize ได้หรือไม่

5. Benchmark speculative decoding ของ TensorRT-LLM บนฮาร์ดแวร์ H100 เดียวกัน รายงานว่าจุดใดที่ชนะ vLLM

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Draft model | "Speculator" | โมเดลขนาดเล็กที่เสนอ N token ให้ target ตรวจสอบ |
| EAGLE-3 | "2026 draft architecture" | Draft head ที่เทรนจาก hidden states ของ target; acceptance ประมาณ 75% |
| P-EAGLE | "Parallel speculation" | Tree ของ draft branch ที่ถูกตรวจสอบใน target pass เดียว |
| Acceptance rate | "Hit rate" | สัดส่วนของ drafted token ที่ได้รับการยอมรับโดยไม่ต้อง resample |
| Quantization | "FP8 / INT4" | การใช้น้ำหนักความแม่นยำต่ำลงเพื่อให้โมเดลใหญ่ขึ้นพอดีในหน่วยความจำ GPU |
| Queue wait | "HPA metric" | เวลาที่ request รอใน pending queue ก่อนเริ่ม inference |
| Speculators hub | "Aligned drafts" | Hub ของ Red Hat Neural Magic ที่รวบรวม draft แบบ EAGLE สำหรับโมเดลโอเพนซอร์สยอดนิยม |

## อ่านเพิ่มเติม (Further Reading)

- [vLLM EAGLE and P-EAGLE documentation](https://docs.vllm.ai) — serving stack อ้างอิง
- [P-EAGLE (AWS 2026)](https://aws.amazon.com/blogs/machine-learning/p-eagle-faster-llm-inference-with-parallel-speculative-decoding-in-vllm/) — เปเปอร์ parallel speculative decoding และการ integrate
- [SGLang SpecForge](https://github.com/sgl-project/SpecForge) — pipeline สำหรับเทรน draft head
- [Red Hat Speculators](https://github.com/neuralmagic/speculators) — hub ของ draft ที่ align แล้ว
- [TensorRT-LLM speculative decoding](https://nvidia.github.io/TensorRT-LLM/) — ทางเลือกจากผู้ผลิต
- [Fireworks.ai serving architecture](https://fireworks.ai/blog) — ตัวอย่างเชิงพาณิชย์
- [EAGLE-3 paper (arXiv:2503.01840)](https://arxiv.org/abs/2503.01840) — เปเปอร์ของวิธีการ
- [vLLM repository](https://github.com/vllm-project/vllm) — โค้ดและ benchmark
