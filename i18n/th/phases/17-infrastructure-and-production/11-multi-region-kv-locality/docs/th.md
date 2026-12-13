# การให้บริการ LLM หลาย region และ KV cache locality (Multi-Region LLM Serving and KV Cache Locality)

> Round-robin load balancing ทำร้ายการ inference ของ LLM ที่ใช้ cache อย่างจริงจัง request ที่ไม่ได้ไปลงที่ node ซึ่งถือ prefix ของมันอยู่ ต้องจ่ายต้นทุน prefill เต็มจำนวน คือประมาณ 800 ms ที่ P50 สำหรับ prompt ยาว เทียบกับประมาณ 80 ms เมื่อ cache hit ในปี 2026 pattern ที่ใช้กันจริงใน production คือ cache-aware router (vLLM Router เขียนด้วย Rust และ llm-d router) ที่รับ KV-cache events และ route ตามการจับคู่ prefix-hash งานวิจัยล่าสุด (GORGO) ทำให้ความหน่วงของ network ข้าม region เป็นเทอมที่ชัดเจนในฟังก์ชันเป้าหมายของการ routing ส่วนบริการ "cross-region inference" เชิงพาณิชย์ (Bedrock cross-region inference, GKE multi-cluster gateways) มอง inference เป็นกล่องดำ มันจัดการเรื่อง availability แต่ไม่ได้จัดการเรื่อง TTFT JPMorgan และ Mayo Clinic เคย failover จาก us-east-1 ในเดือนพฤศจิกายน 2024 ใช้เวลาประมาณ 22 นาที ความจริงของ DR คือ 32% ของความล้มเหลวของ DR สำหรับ LLM เกิดจากทีมที่ backup weights ไว้แต่ลืม tokenizer files หรือ quantization configs

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy prefix-cache-aware router simulator)
**Prerequisites:** Phase 17 · 04 (vLLM Serving), Phase 17 · 06 (SGLang RadixAttention)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม round-robin load balancing ทำให้ inference ที่ใช้ cache พัง และวัดค่าความเสียหายของ TTFT เป็นตัวเลข
- วาดไดอะแกรมของ cache-aware router: input (KV-cache events), อัลกอริทึม (prefix-hash match), ตัวตัดสินเมื่อเสมอ (GPU utilization)
- ระบุสาเหตุหลัก 32% ของความล้มเหลว DR สำหรับ LLM (ขาดไฟล์ tokenizer / quantization configs) และบอก checklist DR สามไฟล์ได้
- แยกแยะบริการ cross-region เชิงพาณิชย์ (Bedrock CRI, GKE Multi-Cluster Gateway) ออกจาก KV-aware routing

## ปัญหา (The Problem)

service ของคุณรันอยู่บน us-east-1, us-west-2 และ eu-west-1 คุณวาง ALB ไว้หน้าและใช้ round-robin อัตรา prefix cache hit ใน production ตกลงเหลือ 8% TTFT P50 เพิ่มขึ้นเป็นสามเท่า log ของ vLLM แสดงว่าทุก request จ่ายต้นทุน prefill เต็มจำนวน

Round-robin เหมาะกับ stateless service อยู่แล้ว แต่ inference ของ LLM เป็นแบบ stateful โดยธรรมชาติ เพราะ KV cache เก็บทุกอย่างที่โมเดลเคยเห็น การ route แบบไม่ดูอะไรเลยก็คือการ route ไปยัง cache ที่ผิด

นอกจากนี้ ทีมของคุณมีแผน DR แล้ว คุณ backup model weights ไปยัง S3 ข้าม region เกิด regional outage คุณพยายาม failover แต่ replica ไม่ยอมสตาร์ท คุณลืมไปว่า tokenizer.json, quantization config และ RoPE scaling config อยู่ใน bucket อีกอันที่คุณไม่ได้ sync

การให้บริการ LLM หลาย region คือปัญหาเรื่อง cache ปัญหาเรื่อง routing และปัญหาเรื่องความเรียบร้อยของ DR มันไม่ใช่ปัญหาของ load balancer

## แนวคิด (The Concept)

### Cache-aware routing

request เข้ามาพร้อม prompt router จะ hash prefix (สมมติว่า 512 token แรก) แล้วถาม replica แต่ละตัวว่า "คุณมี prefix นี้ใน cache หรือเปล่า" replica จะ publish KV-cache events ผ่าน pub/sub channel ทุกครั้งที่จัดสรรหรือ evict block router เลือก replica ที่ match ถ้าไม่มีตัวไหน match ก็ตกไปใช้ตัวตัดสินเมื่อเสมอที่อิงจาก GPU utilization

**vLLM Router** (Rust, production-stack ปี 2026): subscribe `kv.cache.block_added` events, ดูแล index ของ prefix-hash → replica และ route ด้วยการ lookup $O(1)$ ถ้าไม่มี match ก็ใช้ least-queue-depth

**llm-d router**: pattern เดียวกัน เป็น Kubernetes-native publish events ผ่าน ControlPlane API

**SGLang RadixAttention** (Phase 17 · 06) คือตัวที่ทำงานเทียบเท่าภายใน replica เดียว ส่วน cross-replica routing อยู่ก่อนหน้านั้นอย่างเคร่งครัด

### ตัวเลข

TTFT P50 ของ prompt 2K token บน Llama 3.3 70B FP8, H100:
- Cache hit (replica เดียวกัน, prefix อยู่ใน cache): ประมาณ 80 ms
- Cache miss (cold prefill): ประมาณ 800 ms

ช่องว่าง 10 เท่า ถ้า router ทำให้ prefix cache hit ได้ 60-80% ข้าม replica คุณจะได้ประสิทธิภาพใกล้เคียง single replica ด้วยความจุของ N replica ถ้า hit ได้แค่ 10% ก็ใกล้เคียงกับการ scale แบบไร้ประสิทธิภาพ

### Cross-region มีข้อจำกัดใหม่ คือความหน่วงของ network

RTT ระหว่าง region:
- us-east-1 ↔ us-west-2: ประมาณ 65 ms
- us-east-1 ↔ eu-west-1: ประมาณ 75 ms
- us-east-1 ↔ ap-southeast-1: ประมาณ 220 ms

ถ้า routing ส่ง request จาก us-east-1 ไปยัง prefix ที่ hot อยู่บน ap-southeast-1 prefill ที่ประหยัดได้ (800 → 80 ms คือ 720 ms) จะเหลือประมาณ 500 ms เมื่อจ่าย RTT ประมาณ 220 ms แล้ว และส่วนต่างนั้นหายไปทั้งหมดถ้า region ปลายทาง queue request หรือ prefix ถูก evict ไปแล้ว GORGO (งานวิจัยปี 2026) ทำให้เรื่องนี้ชัดเจน ต้อง minimize `prefill_time + network_latency` ร่วมกัน ไม่ใช่แค่ prefill อย่างเดียว ส่วนใหญ่คำตอบคือให้ routing อยู่ในระดับ regional ไว้ ยกเว้น prefix ขนาดหลายเมกะไบต์ที่ prefill เป็นตัวกินเวลาหลัก

### บริการ "cross-region inference" เชิงพาณิชย์ไม่ช่วยในเรื่องนี้

AWS Bedrock cross-region inference จะส่ง request ไปยัง region อื่นโดยอัตโนมัติเมื่อความจุตึง มันเพิ่มประสิทธิภาพด้าน availability ไม่ใช่ TTFT และมอง inference เป็นกล่องดำ GKE Multi-Cluster Gateway ก็เหมือนกัน คือ failover ระดับ service โดยไม่รู้เรื่อง KV cache

คุณยังต้องมี cache-aware router ในระดับแอปแม้จะใช้บริการเหล่านี้ พวกมันจัดการกรณี "us-east-1 กำลังไฟไหม้" ส่วน cache-aware routing จัดการกรณี TTFT

### ความเรียบร้อยของ DR: ปัญหาไฟล์ที่หายไป 32%

ตัวเลขที่ถูกอ้างถึงบ่อยในปี 2026: 32% ของความล้มเหลว DR สำหรับ LLM เกิดขึ้นเพราะทีม backup weights ไว้ แต่ลืม:

- `tokenizer.json` หรือ `tokenizer.model`
- Quantization configs (`quantize_config.json`, AWQ scales, GPTQ zero-points)
- Model-specific configs (RoPE scaling, attention masks, chat templates)
- Engine config (`vllm_config.yaml`, sampling defaults, LoRA adapter manifests)

วิธีแก้คือ DR manifest ขั้นต่ำสามไฟล์:

1. ไฟล์ทั้งหมดใต้ HF model repo (weights + configs + tokenizer)
2. serving config ที่เฉพาะกับ engine
3. deployment manifest (K8s YAML, Dockerfile, dependency lock)

และ: รัน DR drill ทุกไตรมาส การ failover ของ JPMorgan จาก us-east-1 ใช้เวลากู้คืน 22 นาทีในเดือนพฤศจิกายน 2024 ได้เพราะ playbook ถูกซ้อมมาแล้ว

### Data residency เป็นอีกแกนหนึ่งที่แยกจากกัน

ข้อมูล PHI ของลูกค้าในยุโรปห้ามออกจากยุโรป ถ้า cache-aware router ของคุณส่ง request ที่เริ่มจากปารีสไปยัง us-east-1 เพื่อ match prefix คุณละเมิด GDPR ไม่ว่าจะได้ TTFT ดีขึ้นเท่าไร ให้แบ่ง router ตามขอบเขต residency ก่อนที่จะไปปรับแต่งเรื่อง cache

### ตัวเลขที่ควรจำ

- ช่องว่าง TTFT ระหว่าง cache hit กับ miss: ประมาณ 10 เท่า (80 ms vs 800 ms บน prompt 2K)
- RTT ระหว่าง US-EU ระหว่าง region: ประมาณ 75 ms
- ความล้มเหลว DR: 32% เกิดจากการขาด tokenizer/quant configs
- JPMorgan failover จาก us-east-1 เดือนพฤศจิกายน 2024: 22 นาที (SLA 30 นาที)

```figure
cache-aware-router
```

## การใช้งาน (Use It)

`code/main.py` จำลองกลยุทธ์ routing สามแบบ (round-robin, cache-aware regional, cache-aware global) บน workload หลาย region แล้วรายงาน cache hit rate, TTFT P50/P99 และค่าใช้จ่ายข้าม region

## การส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-multi-region-router.md` โดยรับ region, ข้อจำกัด residency และ SLA แล้วออกแบบแผน routing

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` prompt ยาวเท่าไรที่ทำให้ cross-region routing ชนะ local-only routing เมื่อ RTT คือ 75 ms
2. อัตรา cache hit ของคุณตกจาก 70% เหลือ 12% ให้วินิจฉัยสาเหตุที่เป็นไปได้สามข้อ และ observable ที่จะยืนยันแต่ละข้อ
3. ออกแบบ DR manifest สำหรับโมเดล 70B ที่ quantize ด้วย AWQ และให้บริการใน vLLM พร้อม LoRA adapter 5 ตัว ระบุทุกไฟล์และทุก config
4. โต้แย้งว่า Bedrock cross-region inference "เพียงพอ" สำหรับ fintech ที่มี TTFT SLO เข้มงวดหรือไม่ อ้างพฤติกรรมเฉพาะเจาะจง
5. request ที่เริ่มจากปารีสไป match prefix บน us-east-1 คุณจะ route ไหม เขียน policy มา

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Cache-aware routing | "smart LB" | route ตาม prefix-hash match ไปยัง replica ที่ถือ KV cache |
| KV-cache events | "cache pub-sub" | replica publish การ add/evict block, router ทำ index |
| Prefix hash | "cache key" | hash ของ N token แรก ใช้เป็นตัว lookup ของ router |
| GORGO | "cross-region routing research" | arXiv 2602.11688; ความหน่วงของ network เป็นเทอมที่ชัดเจน |
| Cross-region inference | "Bedrock CRI" | ผลิตภัณฑ์ของ AWS; failover เรื่อง availability ไม่ได้รับรู้ TTFT |
| DR manifest | "รายการ backup" | ทุกไฟล์ที่ต้องใช้เพื่อกู้คืน ไม่ใช่แค่ weights |
| Data residency | "ขอบเขต GDPR" | ข้อจำกัดทางกฎหมายว่า region ไหนเห็นข้อมูลผู้ใช้ได้ |
| RTT | "round-trip time" | ความหน่วงของ network; 75 ms US-EU, 220 ms US-APAC |
| LLM-aware LB | "cache-hit LB" | cache-aware router ในฐานะหมวดผลิตภัณฑ์ |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [BentoML — Multi-cloud and cross-region inference](https://bentoml.com/llm/infrastructure-and-operations/multi-cloud-and-cross-region-inference)
- [arXiv — GORGO (2602.11688)](https://arxiv.org/html/2602.11688v1) — การนำ KV-cache กลับมาใช้ข้าม region พร้อมเทอมความหน่วงของ network
- [TianPan — Multi-Region LLM Serving Cache Locality](https://tianpan.co/blog/2026-04-17-multi-region-llm-serving-data-residency-routing)
- [AWS Bedrock Cross-Region Inference](https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html) — เอกสารการ failover เรื่อง availability
- [vLLM Production Stack Router](https://github.com/vllm-project/production-stack) — source code ของ cache-aware router
