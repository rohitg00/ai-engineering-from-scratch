# Chaos Engineering สำหรับ LLM ในโปรดักชัน (Chaos Engineering for LLM Production)

> Chaos engineering สำหรับ LLM เป็นสาขาเฉพาะของตัวเองในปี 2026 ข้อกำหนดเบื้องต้นก่อนรัน experiment ใน production ได้แก่ การกำหนด SLI/SLO, observability แบบ trace+metric+log, automated rollback, runbook และ on-call สถาปัตยกรรมมีสี่ plane ได้แก่ control (ตัวจัดตาราง experiment), target (services, infra, data stores), safety (guard + abort + traffic filter), observability (metric + trace + log) และ feedback (ป้อนกลับไปปรับ SLO) Guardrail เป็นสิ่งจำเป็น: burn-rate alert จะหยุด experiment หาก error-budget burn รายวันเกิน 2 เท่าของที่คาดไว้ suppression window และการ correlate ด้วย trace-ID ช่วยลด alert ซ้ำซ้อน ความถี่ที่แนะนำคือ canary เล็กรายสัปดาห์พร้อมรีวิว SLO, game day และ postmortem รายเดือน, และ cross-team resilience audit พร้อม dependency mapping รายไตรมาส experiment เฉพาะ LLM ได้แก่ memory overload, network failure, provider outage, malformed prompt และ KV cache eviction storm เครื่องมือ: Harness Chaos Engineering (คำแนะนำที่ได้จาก LLM, การลด blast radius, การเชื่อมต่อ MCP tool); LitmusChaos (CNCF); Chaos Mesh (CNCF, Kubernetes-native)

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy chaos experiment runner)
**Prerequisites:** Phase 17 · 23 (SRE for AI), Phase 17 · 13 (Observability)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุข้อกำหนดเบื้องต้นของ chaos engineering ทั้งห้าข้อ (SLI/SLO, observability, rollback, runbook, on-call) และอธิบายว่าการข้ามข้อใดข้อหนึ่งทำให้แนวปฏิบัตินี้ใช้ไม่ได้อย่างไร
- วาดไดอะแกรมของ plane ทั้งสี่ (control, target, safety, observability) และ feedback loop ไปยัง SLO
- ระบุ experiment เฉพาะ LLM ห้าแบบ (memory overload, network fail, provider outage, malformed prompt, KV eviction storm)
- เลือกเครื่องมือ (Harness, LitmusChaos, Chaos Mesh) ให้เหมาะกับ stack ที่กำหนด

## ปัญหา (The Problem)

การทดสอบ chaos ใน stack แบบดั้งเดิมเป็นที่ยอมรับกันแล้ว แต่ stack ของ LLM เพิ่ม failure mode ใหม่เข้ามา prompt ขนาด 4K token ที่มีอักขระพิษหนึ่งตัวสามารถทำให้ tokenizer ค้างไป 12 วินาที provider ต้นทางตอบ 429 gateway ของคุณ retry แล้ว service ของคุณ OOM เพราะ concurrency ที่ถูก retry ขยายขึ้น และ KV cache eviction storm ภายใต้ burst load ทำให้เกิด re-prefill cascade ที่กิน compute จนอิ่มตัว

ไม่มีปัญหาเหล่านี้ปรากฏในการทดสอบระดับ unit Chaos engineering คือวิธีที่คุณค้นพบปัญหาเหล่านี้ก่อนที่ผู้ใช้จะเจอ

## แนวคิดหลัก (The Concept)

### ข้อกำหนดเบื้องต้น

อย่ารัน chaos ใน production หากยังไม่มี:

1. **SLI/SLO** — service-level indicator และ objective ที่กำหนดไว้
2. **Observability** — trace, metric, log ที่เชื่อมเข้ากับ dashboard
3. **Automated rollback** — policy-flag rollback จาก Phase 17 · 20
4. **Runbook** — runbook ที่มีโครงสร้าง จาก Phase 17 · 23
5. **On-call** — คนที่พร้อมตอบสนอง

ขาดข้อใดข้อหนึ่ง chaos จะกลายเป็น incident จริง

### Plane ทั้งสี่ + feedback

**Control plane** — ตัวจัดตาราง experiment (Litmus workflow, Chaos Mesh schedule, Harness UI)

**Target plane** — services, pods, nodes, load balancer, data stores

**Safety plane** — kill switch, suppression window, ขีดจำกัด blast radius, error-budget gate

**Observability plane** — metric ปกติ + การ correlate ด้วย trace-ID เพื่อแยกความล้มเหลวที่เกิดจาก chaos ออกจากความล้มเหลวตามธรรมชาติ

**Feedback loop** — ผลที่พบถูกป้อนกลับไปปรับ SLO, อัปเดต runbook และแก้โค้ด

### Guardrail เป็นสิ่งจำเป็น

- **Burn-rate alert**: หยุด experiment หาก error-budget burn รายวันเกิน 2 เท่าของที่คาดไว้
- **Suppression window**: ปิดเสียง alert ที่ไม่ใช่จาก experiment ภายใน blast radius ระหว่างรัน experiment
- **Trace-ID correlation**: error ทุกตัวที่เกิดจาก experiment จะมี tag เพื่อให้ on-call dedupe ได้

### Experiment เฉพาะ LLM ห้าแบบ

1. **Memory overload** — บังคับให้เกิด KV cache preemption storm โดยส่ง request ที่มี context ยาวด้วย concurrency สูง สังเกต: service จัดการลดภาระอย่างสง่างามหรือ crash?

2. **Network failure** — ตัดการเชื่อมต่อระหว่าง inference gateway กับ provider สังเกต: fallback ทำงานภายใน SLA หรือไม่? (Phase 17 · 19)

3. **Provider outage simulation** — ให้ OpenAI ตอบ 429 100% สังเกต: routing failover ไป Anthropic หรือไม่? (Phase 17 · 16, 19)

4. **Malformed prompt** — ฉีด payload ที่ทำให้ tokenizer ค้าง (เช่น unicode ซ้อนลึก, UTF-8 codepoint ขนาดใหญ่) สังเกต: request เดียวทำให้ worker ค้างหรือไม่?

5. **KV eviction storm** — บังคับ eviction โดยทำให้ block budget ของ vLLM เต็ม สังเกต: LMCache กู้คืนได้หรือ service เสื่อมลง?

### ความถี่

- **รายสัปดาห์** — canary experiment เล็กๆ ใน staging อาจ 5% ของ production
- **รายเดือน** — game day ตามสถานการณ์ที่กำหนด มีทีมข้ามสายงานเข้าร่วม และ postmortem
- **รายไตรมาส** — resilience audit ข้ามทีม และอัปเดต dependency map

### เครื่องมือ

- **Harness Chaos Engineering** — เชิงพาณิชย์; คำแนะนำ experiment ที่ได้จาก AI; การลด blast radius; การเชื่อมต่อ MCP tool
- **LitmusChaos** — CNCF graduated; อิงตาม workflow ของ Kubernetes
- **Chaos Mesh** — CNCF sandbox; รูปแบบ CRD แบบ Kubernetes-native
- **Gremlin** — เชิงพาณิชย์; รองรับกว้าง
- **AWS FIS** / **Azure Chaos Studio** — บริการ cloud ที่ให้มาแบบ managed

### เริ่มจากเล็กๆ

experiment แรก: kill pod ของ decode replica หนึ่งตัวภายใต้ traffic ปกติ สังเกตการ reroute และการกู้คืน หากทำงานได้และดูปลอดภัย ค่อยขยับไปทำ network chaos

experiment แรกเฉพาะ LLM: ฉีด 429 จาก provider หนึ่งเป็นเวลา 5 นาที สังเกต fallback ทีมส่วนใหญ่มักพบว่า fallback ของตนยังไม่ได้รับการทดสอบอย่างครบถ้วน

### ตัวเลขที่ควรจำ

- Plane สี่ตัว: control, target, safety, observability
- Burn-rate pause: 2 เท่าของ budget burn รายวันที่คาดไว้
- ความถี่: canary รายสัปดาห์, game day รายเดือน, audit รายไตรมาส
- Experiment LLM ห้าแบบ: memory, network, provider, malformed prompt, KV storm

```figure
i4-chaos-guard
```

## นำไปใช้ (Use It)

`code/main.py` จำลอง chaos experiment สามแบบพร้อมด่าน safety plane แสดงว่า experiment ใดจะทำให้ burn-rate abort ทำงาน

## นำส่ง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-chaos-plan.md` โดยรับ stack และระดับความพร้อมมาแล้วเลือก experiment แรกสามแบบและเครื่องมือที่ใช้

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` experiment ใดทำให้ด่าน burn-rate ทำงาน และเพราะเหตุใด?
2. ออกแบบ chaos experiment ห้าแบบแรกสำหรับ RAG service ที่ใช้ vLLM พร้อมเกณฑ์ความสำเร็จ
3. burn-rate alert ของคุณหยุด experiment หนึ่งตัว คุณจะระบุได้อย่างไรว่าสาเหตุหลักคือ chaos หรือเหตุการณ์ตามธรรมชาติ?
4. ให้เหตุผลว่า chaos ควรรันใน production หรือรันเฉพาะใน staging เท่านั้น และเมื่อใด production จึงเป็นคำตอบที่ถูก
5. ระบุ failure mode เฉพาะ LLM สามแบบที่ generic network-chaos ไม่สามารถจำลองได้

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| SLI / SLO | "เป้าหมายของ service" | Indicator + objective; ข้อกำหนดเบื้องต้นที่จำเป็น |
| Blast radius | "ขอบเขต" | ชุดของ service / ผู้ใช้ที่ได้รับผลกระทบจาก experiment |
| Burn-rate alert | "ด่าน budget" | แจ้งเตือนเมื่ออัตรา error-budget burn > 2 เท่าของที่คาดไว้ |
| Game day | "การซ้อมรายเดือน" | การซ้อม chaos ข้ามทีมตามกำหนดการ |
| LitmusChaos | "CNCF workflow" | เครื่องมือ chaos ของ Kubernetes ที่เป็น CNCF graduated |
| Chaos Mesh | "CNCF CRD" | CNCF sandbox สำหรับ chaos แบบ Kubernetes-native |
| Harness CE | "commercial AI-assisted" | Harness chaos ที่มีคำแนะนำจาก AI |
| Malformed prompt | "tokenizer bomb" | input ที่ทำให้ tokenization ค้าง |
| KV eviction storm | "preemption cascade" | eviction จำนวนมากที่กระตุ้นให้เกิด re-prefill |

## อ่านเพิ่มเติม (Further Reading)

- [DevSecOps School — Chaos Engineering 2026 Guide](https://devsecopsschool.com/blog/chaos-engineering/)
- [Ankush Sharma — Observability for Large Language Models (Apress, 2026)](https://link.springer.com/book/10.1007/979-8-8688-2827-0)
- [LitmusChaos (CNCF)](https://litmuschaos.io/)
- [Chaos Mesh (CNCF)](https://chaos-mesh.org/)
- [Harness Chaos Engineering](https://www.harness.io/products/chaos-engineering)
- [AWS FIS](https://aws.amazon.com/fis/)
