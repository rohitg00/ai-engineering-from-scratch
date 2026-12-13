# SRE สำหรับ AI — Multi-Agent Incident Response, Runbook, การตรวจจับเชิงคาดการณ์ (SRE for AI — Multi-Agent Incident Response, Runbooks, Predictive Detection)

> AI SRE ใช้ LLM ที่อิงกับข้อมูลโครงสร้างพื้นฐาน (log, runbook, service topology) ผ่าน RAG เพื่อทำให้ขั้นตอนการสืบสวน การจัดทำเอกสาร และการประสานงานเป็นอัตโนมัติ รูปแบบสถาปัตยกรรมของปี 2026 คือ multi-agent orchestration ซึ่ง agent เฉพาะทาง (log, metric, runbook) ถูกประสานงานโดย supervisor โดย AI เสนอสมมติฐานและ query ส่วนมนุษย์เป็นผู้อนุมัติการตัดสินใจที่ต้องใช้วิจารณญาณ Datadog Bits AI และ Azure SRE Agent วางจำหน่ายแนวทางนี้เป็นผลิตภัณฑ์แบบ managed โดย runbook กำลังพัฒนาไปเรื่อย ๆ: NeuBird Hawkeye ใช้ adversarial evaluation (สองโมเดลวิเคราะห์ incident เดียวกัน; ถ้าตรงกัน = มั่นใจ, ถ้าไม่ตรงกัน = ไม่แน่ใจ) และ operational memory จะคงอยู่แม้ทีมมีการเปลี่ยนแปลงคน ส่วน auto-remediation ยังคงระมัดระวัง: AI เสนอ มนุษย์อนุมัติ การลงมือแบบอัตโนมัติเต็มรูปแบบจำกัดอยู่ในขอบเขตแคบ (restart pod, rollback deploy ที่ระบุเจาะจง) พร้อม guardrail ที่รัดกุม ใครที่ขายแนวคิด "ตั้งค่าแล้วปล่อยได้เลย" คือการขายเกินจริง ขอบเขตใหม่ที่กำลังเกิดขึ้นคือการคาดการณ์ก่อนเกิด incident งานวิจัยของ MIT รายงานว่า LLM ที่เทรนด้วย log ในอดีต + อุณหภูมิ GPU + รูปแบบ error ของ API ทำนาย outage ได้ 89% ล่วงหน้า 10-15 นาที ประมาณการว่า 95% ของ LLM ระดับองค์กรจะมี failover อัตโนมัติภายในสิ้นปี 2026

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy multi-agent incident triage simulator)
**Prerequisites:** Phase 17 · 13 (Observability), Phase 17 · 24 (Chaos Engineering)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- วาดแผนภาพสถาปัตยกรรม multi-agent AI SRE: supervisor + agent เฉพาะทาง (log, metric, runbook) + จุดอนุมัติโดยมนุษย์
- อธิบายว่าทำไม auto-remediation จึงจำกัดอยู่ในขอบเขตแคบ (restart pod, revert deploy) แทนที่จะกว้าง (ออกแบบสถาปัตยกรรมของ service ใหม่)
- เรียกชื่อรูปแบบ adversarial evaluation (NeuBird Hawkeye) ได้: สองโมเดลเห็นตรงกัน = มั่นใจ; เห็นไม่ตรงกัน = escalate
- อ้างอิงผลลัพธ์การตรวจจับล่วงหน้า 89% ของ MIT และข้อจำกัดเชิงปฏิบัติการ: การคาดการณ์ที่ไม่มีการลงมือทำ ก็เป็นแค่ dashboard

## ปัญหา (The Problem)

วิศวกร on-call ถูก page ตอนตี 3 "error rate สูงใน checkout" เขาเช็ก Datadog, Loki, runbook สามฉบับ และ deploy log 30 นาทีต่อมาก็พบว่าต้นเหตุคือ vLLM OOM จาก KV cache ที่พุ่งสูงขึ้น เขา restart pod แล้ว error ก็หายไป

ในปี 2026 สามารถทำ 20 นาทีแรกของการสืบสวนนั้นให้เป็นอัตโนมัติได้ การจัดกลุ่ม log ตาม service, การเชื่อมโยงกับ deploy ล่าสุด, การจับคู่กับ runbook ล้วนเป็น RAG + tool-use agent ที่มีการกำกับดูแลสามารถทำ triage รอบแรกและนำเสนอสมมติฐานได้ก่อนที่มนุษย์จะเปิด Datadog

การแก้ไขแบบอัตโนมัติเต็มรูปแบบเป็นปัญหาอีกแบบหนึ่ง Restart pod: ปลอดภัย Scale GPU pool: ปลอดภัยถ้า policy อนุญาต ออกแบบสถาปัตยกรรมของ service ใหม่: ไม่ได้เด็ดขาด วินัยสำคัญคือการขีดเส้นให้แคบ

## แนวคิด (The Concept)

### สถาปัตยกรรม multi-agent

```
          Incident
             │
             ▼
        Supervisor
        /    |    \
       ▼     ▼     ▼
  Log agent  Metric agent  Runbook agent
       │     │     │
       └─────┴─────┘
             │
             ▼
        Hypothesis + evidence
             │
             ▼
        Human approval
             │
             ▼
        Action (narrow set)
```

Supervisor แตก incident ออกเป็น sub-query agent เฉพาะทางมีสิทธิ์เข้าถึง tool (ค้นหา log, PromQL, ดึงเอกสาร) Supervisor สังเคราะห์ผลและนำเสนอสมมติฐานพร้อมหลักฐานให้มนุษย์ มนุษย์อนุมัติหรือเปลี่ยนทิศทาง

### ขอบเขตของ auto-remediation

**ปลอดภัย (แคบ)**: restart pod, revert deploy ที่ระบุเจาะจง, scale pool ภายในขอบเขตที่อนุมัติไว้ล่วงหน้า, เปิด feature flag ที่อนุมัติไว้ล่วงหน้า

**ไม่ปลอดภัย (กว้าง)**: เปลี่ยน service topology, แก้ resource limit, deploy โค้ดใหม่, เปลี่ยน IAM, แก้ไขฐานข้อมูล

ใครที่ขายแนวคิด "ตั้งค่าแล้วปล่อยได้เลย" คือการขายเกินจริง ชุดการกระทำที่ปลอดภัยจะขยายขึ้นเมื่อ AI SRE เติบโต แต่ขอบเขตนั้นมีอยู่จริง

### Adversarial evaluation (NeuBird Hawkeye)

สองโมเดลวิเคราะห์ incident เดียวกันโดยอิสระต่อกัน ถ้าทั้งคู่เห็นตรงกันเรื่องต้นเหตุ ความมั่นใจจะสูง ถ้าเห็นไม่ตรงกัน ให้ escalate ไปหามนุษย์พร้อมแสดงสมมติฐานทั้งสองให้เห็น เป็นรูปแบบที่เรียบง่ายแต่ใช้กรองต้นเหตุที่เกิดจาก hallucination ได้อย่างมีประสิทธิภาพ

### Operational memory

การเปลี่ยนแปลงคนในทีมคือสิ่งที่บั่นทอน SRE แบบดั้งเดิมอย่างเงียบ ๆ เพราะความรู้ที่ไม่ได้บันทึกไว้จะออกไปพร้อมกับคน AI SRE เก็บ runbook + post-mortem ไว้ใน vector DB และ agent จะดึงมาใช้ทุกครั้งที่เกิด incident ใหม่ เมื่อวิศวกรใหม่เข้ามา AI ก็มีประวัติครบถ้วน

### การคาดการณ์ก่อนเกิด incident

งานวิจัยของ MIT ปี 2025: LLM ที่เทรนด้วย log ในอดีต อุณหภูมิ GPU และรูปแบบ error ของ API ทำนาย outage ได้ 89% ล่วงหน้า 10-15 นาทีก่อนเกิดเหตุบน test set

ข้อควรตระหนักตามความเป็นจริง: การคาดการณ์ที่ไม่มีการลงมือทำก็เป็นแค่ dashboard คำถามเชิงปฏิบัติการคือ "เมื่อเราคาดการณ์ได้แล้ว เราจะทำอะไร?" จะ drain ล่วงหน้า? จะ page? จะ auto-scale? คำตอบขึ้นอยู่กับ policy ของแต่ละที่

### ผลิตภัณฑ์ในปี 2026

- **Datadog Bits AI** — SRE copilot แบบ managed ภายใน Datadog
- **Azure SRE Agent** — ทำงานบน Azure โดยตรง
- **NeuBird Hawkeye** — adversarial eval + operational memory
- **PagerDuty AIOps** — triage + การกำจัดรายการซ้ำ
- **Incident.io Autopilot** — incident commander + การประสานงาน

### Runbook as code

Runbook พัฒนาจากหน้า Confluence ไปเป็น markdown ที่มีการทำ version พร้อมส่วนที่มีโครงสร้าง (อาการ, สมมติฐาน, การตรวจสอบ, การลงมือทำ) Runbook ที่มีโครงสร้างช่วยให้การดึงข้อมูลของ RAG ดีขึ้น การเริ่มนำ AI SRE มาใช้ทุกครั้งควรเริ่มจากการเปลี่ยน runbook ที่ไม่มีโครงสร้างให้เป็นแบบมีโครงสร้าง

### ตัวเลขที่คุณควรจำ

- การตรวจจับล่วงหน้าของ MIT: 89% ของ outage, ล่วงหน้า 10-15 นาที
- Multi-agent triage: supervisor + (log, metric, runbook) + มนุษย์
- ชุด auto-remediation ที่ปลอดภัย: restart pod, revert deploy, scale ภายในขอบเขต
- Adversarial eval: สองโมเดลวิเคราะห์โดยอิสระ; เห็นตรงกัน = มั่นใจ

```figure
i4-incident-agents
```

## ลองใช้งาน (Use It)

`code/main.py` จำลอง multi-agent triage: log agent พบ error, metric agent พบ CPU spike, runbook agent จับคู่กับปัญหาที่รู้จัก Supervisor จัดอันดับสมมติฐาน

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-ai-sre-plan.md` โดยพิจารณาจาก on-call ปัจจุบัน ปริมาณ incident และความพร้อมของทีม เพื่อออกแบบแผนการนำ AI SRE มาใช้

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` จะเกิดอะไรขึ้นถ้า log agent กับ metric agent เห็นไม่ตรงกัน? Supervisor แก้ไขอย่างไร?
2. กำหนดการกระทำ auto-remediation ที่ "ปลอดภัย" สามอย่างสำหรับ service ของคุณ พร้อมให้เหตุผลของแต่ละอย่าง
3. เขียน template ของ runbook ที่มีโครงสร้าง: ส่วนต่าง ๆ, ฟิลด์ที่จำเป็น, คำสั่งสำหรับตรวจสอบ
4. ระบบตรวจจับเชิงคาดการณ์แจ้งเตือนล่วงหน้า 12 นาที policy ของคุณคืออะไร — page, drain ล่วงหน้า หรือทั้งสองอย่าง?
5. ให้เหตุผลว่าทีม 3 คนควรนำ AI SRE มาใช้ในปี 2026 หรือรอก่อน โดยพิจารณาความพร้อม ปริมาณงาน และความเสี่ยง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง ๆ |
|------|----------------|------------------------|
| AI SRE | "agent สำหรับ on-call" | การสืบสวน + ประสานงาน incident ที่ใช้ LLM เป็นแกนหลัก |
| Supervisor agent | "ตัว orchestrator" | agent ระดับบนสุดที่แตก incident เป็น sub-query |
| Specialized agent | "domain agent" | sub-agent ที่มีสิทธิ์เข้าถึง tool (log, metric, runbook) |
| Auto-remediation | "AI แก้ให้เอง" | การกระทำแคบที่อนุมัติไว้ล่วงหน้า ไม่ใช่การออกแบบสถาปัตยกรรมใหม่แบบกว้าง |
| Operational memory | "runbook แบบ vector" | post-mortem + runbook ใน vector DB สำหรับ RAG |
| Adversarial eval | "การตรวจสองโมเดล" | วิเคราะห์โดยอิสระ; เห็นตรงกัน = มั่นใจ |
| NeuBird Hawkeye | "ตัวที่ใช้ adversarial" | ผลิตภัณฑ์ที่ใช้รูปแบบ adversarial-eval + memory |
| Bits AI | "SRE agent ของ Datadog" | AI SRE แบบ managed โดย Datadog |
| Pre-incident prediction | "การตรวจจับล่วงหน้า" | การทำนาย outage ล่วงหน้า 10-15 นาที |

## อ่านเพิ่มเติม (Further Reading)

- [incident.io — AI SRE Complete Guide 2026](https://incident.io/blog/what-is-ai-sre-complete-guide-2026)
- [InfoQ — Human-Centred AI for SRE](https://www.infoq.com/news/2026/01/opsworker-ai-sre/)
- [DZone — AI in SRE 2026](https://dzone.com/articles/ai-in-sre-whats-actually-coming-in-2026)
- [Datadog Bits AI](https://www.datadoghq.com/product/bits-ai/)
- [NeuBird Hawkeye](https://www.neubird.ai/)
- [awesome-ai-sre](https://github.com/agamm/awesome-ai-sre)
