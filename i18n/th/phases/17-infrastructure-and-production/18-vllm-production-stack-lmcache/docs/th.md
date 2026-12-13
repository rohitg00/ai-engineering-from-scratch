# สแตกสำหรับ Production Serving — KV Offloading และ Cache-Aware Routing (Production Serving Stack — KV Offloading and Cache-Aware Routing)

> สแตก production serving รวม router, engine และ observability เข้าด้วยกันใน Kubernetes deployment เดียว และมอง KV cache เป็นทรัพยากรที่สามารถออกจาก GPU ได้ KV offloading นำ KV cache ออกจากหน่วยความจำ GPU แล้วนำกลับมาใช้ซ้ำข้าม query และ engine (CPU DRAM แล้วต่อด้วย disk/Ceph) production-stack ของ vLLM เป็น deployment อ้างอิง และ LMCache คือ offloading layer ส่วน KV Offloading Connector ของ vLLM 0.11.0 (มกราคม 2026) ทำให้การ offload เป็นแบบ asynchronous และเปลี่ยนแทนได้ผ่าน Connector API (v0.9.0+) โดยทั่วไปการ offload จะถูกซ่อนจาก request path แต่ cache miss และการ promote ยังอาจเพิ่ม end-to-end latency ได้ LMCache มีประโยชน์แม้ไม่มี shared prefix เมื่อ GPU มี KV slot หมด request ที่ถูก preempt สามารถกู้คืนจาก CPU ได้แทนการคำนวณ prefill ใหม่ ผล benchmark ที่เผยแพร่บน 16x H100 (80GB HBM) ข้าม 4 a3-highgpu-4g แสดงว่า เมื่อ KV cache เกิน HBM ทั้ง native CPU offload และ LMCache ช่วยเพิ่ม throughput ได้มาก ส่วนเมื่อ KV footprint ต่ำ ทุก config ให้ผลเท่ากับ baseline โดยมี overhead เล็กน้อย

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy KV-spill simulator)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 17 · 06 (SGLang/RadixAttention)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- วาดไดอะแกรมของชั้นต่าง ๆ ใน vLLM production-stack ได้แก่ router, engine, KV offload และ observability
- อธิบาย KV Offloading Connector API (v0.9.0+) และอธิบายว่าเส้นทาง asynchronous ของเวอร์ชัน 0.11.0 ซ่อน latency ของการ offload ได้อย่างไร
- วัดได้ว่าเมื่อใด LMCache CPU-DRAM ช่วยได้ (KV > HBM) และเมื่อใดเพิ่ม overhead (KV เล็กพอที่จะอยู่ใน HBM)
- เลือกระหว่าง native CPU offload ของ vLLM กับ LMCache connector ได้ตามข้อจำกัดของ deployment

## ปัญหา (The Problem)

การ serve ด้วย vLLM ของคุณแสดงให้เห็นว่า GPU ใช้ HBM 100% และเกิดเหตุการณ์ preemption ทุกครั้งที่ concurrency เพิ่มขึ้น request ถูกไล่ออก ถูกนำกลับเข้าคิว และคุณต้องทำ prefill prompt 2K-token เดิมซ้ำสี่ครั้งภายในหนึ่งนาที การคำนวณของ GPU ถูกใช้ไปกับ prefill ที่ซ้ำซ้อน และ goodput ต่ำกว่า throughput ดิบมาก

การเพิ่ม GPU มีต้นทุนที่เพิ่มขึ้นเป็นเส้นตรง และการเพิ่ม HBM ก็ทำไม่ได้ แต่ CPU DRAM ราคาถูก ซ็อกเก็ตเดียวมีได้ 512 GB ขึ้นไป โดย latency แย่กว่า HBM หลายลำดับขนาด แต่ยังใช้ได้ดีสำหรับ KV cache ที่ "อุ่นชั่วคราว"

LMCache นำ KV cache ออกไปเก็บที่ CPU DRAM เพื่อให้ request ที่ถูก preempt กู้คืนได้เร็ว และทำให้ prefix ที่ซ้ำกันข้าม engine ใช้ cache ร่วมกันได้ โดยไม่ต้องให้แต่ละ engine ทำ prefill ซ้ำ

## แนวคิด (The Concept)

### vLLM production-stack

`github.com/vllm-project/production-stack` คือ Kubernetes deployment อ้างอิง ประกอบด้วย:

- **Router** — cache-aware (Phase 17 · 11) รับ KV events เข้ามา
- **Engines** — vLLM worker หนึ่งตัวต่อ GPU หนึ่งตัว หรือต่อหนึ่งกลุ่ม TP/PP
- **KV cache offload** — LMCache deployment หรือ native connector
- **Observability** — Prometheus scrape, Grafana dashboard และ OTel trace
- **Control plane** — service discovery, config และ rolling update

จัดส่งมาในรูปแบบ Helm chart + operator

### KV Offloading Connector API (v0.9.0+)

vLLM 0.9.0 เปิดตัว Connector API สำหรับ KV cache backend ที่เปลี่ยนแทนได้ engine ของคุณ offload block ไปยัง connector และ connector เป็นผู้เก็บ block เหล่านั้น (RAM, disk, object storage หรือ LMCache) เมื่อ request ต้องการ block connector จะโหลดกลับมาให้

vLLM 0.11.0 (มกราคม 2026) เพิ่มเส้นทาง offload แบบ asynchronous ซึ่ง offload สามารถทำงานเบื้องหลังได้ ทำให้ engine ไม่ต้องรอในกรณีทั่วไป อย่างไรก็ตาม end-to-end latency และ throughput ยังขึ้นกับรูปแบบของ workload, cache hit rate และแรงกดดันของระบบ เอกสารของ vLLM เองระบุว่า custom-kernel offload อาจทำให้ throughput ลดลงเมื่อ hit rate ต่ำ และ async scheduling มีปัญหาการทำงานร่วมกับ speculative decoding ที่ทราบอยู่แล้ว

### Native CPU offload กับ LMCache

**Native vLLM CPU offload**: อยู่ภายใน engine เก็บ KV block ไว้ใน host RAM ติดตั้งได้เร็ว ไม่มี network hop และไม่ข้าม engine

**LMCache connector**: ทำงานระดับ cluster เก็บ block ไว้ใน LMCache server ที่ใช้ร่วมกัน (CPU DRAM + ชั้น Ceph/S3) block สามารถเข้าถึงได้จากทุก engine มีผล benchmark บน 16x H100 ที่เผยแพร่แล้ว

เลือก native เมื่อ engine เดียวมีแรงกดดัน HBM และเลือก LMCache เมื่อหลาย engine ใช้ prefix ร่วมกัน (RAG ที่มี system prompt เดียวกัน, multi-tenant ที่ใช้ template ร่วมกัน)

### พฤติกรรมจาก benchmark

การทดสอบ 16x H100 (80 GB HBM) กระจายอยู่บน 4 a3-highgpu-4g:

- KV footprint ต่ำ (prompt สั้น, concurrency ต่ำ): ทุก config เท่ากับ baseline และ LMCache เพิ่ม overhead ประมาณ 3-5%
- footprint ปานกลาง: LMCache เริ่มช่วยเรื่อง prefix reuse ข้าม engine
- KV เกิน HBM: ทั้ง native CPU offload และ LMCache เพิ่ม throughput ได้มาก โดย LMCache ได้ประโยชน์มากกว่าเพราะมีการแชร์ข้าม engine

### เมื่อ LMCache เป็นตัวตัดสิน

- Multi-tenant serving ที่ system prompt ถูกใช้ร่วมกันข้าม tenant
- RAG ที่ document chunk ซ้ำกันข้ามคิวรี
- Fine-tuned variant (LoRA) บน base เดียวกัน ซึ่งการใช้ KV ของ base-model ซ้ำช่วยลดงานที่ซ้ำซ้อน
- Workload ที่เกิด preemption บ่อย: การกู้คืนจาก CPU ถูกกว่าการทำ re-prefill

### เมื่อไม่ควรเปิดใช้

- แรงกดดัน HBM น้อย คุณจ่าย overhead โดยไม่ได้ประโยชน์
- Context สั้น (<1K token) เวลาในการถ่ายโอนมากกว่าเวลา re-prefill
- Workload แบบ single-tenant ที่มี prompt เดียว ไม่มีการใช้ซ้ำให้ดึงประโยชน์

### การทำงานร่วมกับ disaggregated serving

การใช้ Phase 17 · 17 disaggregated serving ร่วมกับ LMCache ให้ผลทบต้น: KV transfer จาก prefill pool ไปยัง decode pool จะถูกเก็บลง LMCache หากไม่ได้ใช้ทันที และ query ถัดไปจะดึงจาก LMCache ได้ ส่วน Phase 17 · 11 cache-aware router สามารถส่ง request ไปยัง engine ที่ cache ภายในเครื่องหรือ cache ที่ใช้ร่วมกันผ่าน LMCache ตรงกับ request นั้น

### ตัวเลขที่ควรจำ

- vLLM 0.9.0: เปิดตัว Connector API
- vLLM 0.11.0 (ม.ค. 2026): เส้นทาง offload แบบ asynchronous ผลต่อ end-to-end latency ขึ้นกับ workload, KV hit rate และแรงกดดันของระบบ (ไม่ได้รับประกันแบบตายตัว)
- Benchmark 16x H100: LMCache ช่วยเมื่อ KV footprint เกิน HBM
- แรงกดดัน HBM น้อย: overhead 3-5% โดยไม่ได้ประโยชน์

```figure
zero-sharding
```

## การใช้งาน (Use It)

`code/main.py` จำลอง workload ที่เกิด preemption บ่อยทั้งที่เปิดและไม่เปิด LMCache รายงานจำนวน re-prefill ที่หลีกเลี่ยงได้ ค่า throughput ที่เพิ่มขึ้น และ HBM utilization ที่จุดคุ้มทุน

## การส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-vllm-stack-decider.md` ซึ่งรับรูปแบบ workload และ vLLM deployment แล้วตัดสินว่าควรใช้ native, LMCache หรือไม่ใช้ทั้งสองอย่าง

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` LMCache เริ่มคุ้มค่าที่ HBM utilization เท่าใด
2. Tenant หนึ่งใช้ system prompt 6K-token ร่วมกันใน 200 query ต่อชั่วโมง คำนวณการประหยัดที่คาดว่าจะได้จาก LMCache ต่อ tenant
3. LMCache server เป็น single point of failure ให้ออกแบบกลยุทธ์ HA (replica, fallback ไปยัง native)
4. LMCache เก็บข้อมูลลง Ceph บนฮาร์ดดิสก์แบบหมุน สำหรับ KV 4K-token ของโมเดล 70B FP8 (500 MB) การอ่านใช้เวลาเท่าใด เทียบกับการทำ re-prefill
5. ถกเถียงว่าเส้นทาง asynchronous ของ vLLM 0.11.0 "ฟรี" จริงหรือไม่ overhead ซ่อนอยู่ตรงไหน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Production-stack | "deployment อ้างอิง" | Helm chart + operator ของ Kubernetes สำหรับ vLLM |
| Connector API | "interface ของ KV backend" | interface ของ KV store ที่เปลี่ยนแทนได้ใน vLLM 0.9.0+ |
| Native CPU offload | "การล้นไปยัง engine ภายใน" | เก็บ KV ไว้ใน host RAM ของ engine เดียวกัน |
| LMCache | "KV cache ระดับ cluster" | KV cache server ข้าม engine บน CPU DRAM + disk |
| 0.11.0 async | "การ offload แบบไม่บล็อก" | การ offload ที่ซ่อนอยู่หลัง stream ของ engine |
| Preemption | "ไล่ออกเพื่อเปิดที่ว่าง" | การสลับ KV cache เมื่อ HBM เต็ม |
| Prefix reuse | "system prompt เดียวกัน" | หลาย query ใช้ส่วนต้นร่วมกัน เป็น cache hit |
| Ceph tier | "ชั้น disk" | ที่เก็บข้อมูลถาวรที่อยู่ต่ำกว่า DRAM ในลำดับชั้นของ cache |

## อ่านเพิ่มเติม (Further Reading)

- [vLLM Blog — KV Offloading Connector (ม.ค. 2026)](https://blog.vllm.ai/2026/01/08/kv-offloading-connector.html)
- [vLLM Production Stack GitHub](https://github.com/vllm-project/production-stack) — Helm chart + operator
- [LMCache for Enterprise-Scale LLM Inference (arXiv:2510.09665)](https://arxiv.org/html/2510.09665v2)
- [LMCache GitHub](https://github.com/LMCache/LMCache) — การ implement connector
- [vLLM 0.11.0 release notes](https://github.com/vllm-project/vllm/releases) — รายละเอียดเส้นทาง asynchronous
