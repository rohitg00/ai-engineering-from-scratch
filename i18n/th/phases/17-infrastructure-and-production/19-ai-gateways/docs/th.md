# AI Gateways — LiteLLM, Portkey, Kong AI Gateway, Bifrost

> gateway วางอยู่ระหว่างแอปของคุณกับผู้ให้บริการโมเดล ฟีเจอร์หลักได้แก่ provider routing, fallback, retries, rate limiting, secret references, observability และ guardrails การแบ่งส่วนตลาดในปี 2026: **LiteLLM** เป็น MIT OSS รองรับ 100+ ผู้ให้บริการ และเข้ากันได้กับ OpenAI-compatible แต่จะเริ่มมีปัญหาที่ประมาณ ~2000 RPS (ใช้หน่วยความจำ 8 GB และเกิด cascading failures ในผลเบนช์มาร์กที่เผยแพร่) เหมาะกับ Python, <500 RPS, dev/prototyping **Portkey** วางตัวเป็น control plane (guardrails, PII redaction, jailbreak detection, audit trails) เปลี่ยนเป็นโอเพนซอร์ส Apache 2.0 ในเดือนมีนาคม 2026 มี overhead ด้าน latency 20-40 ms และราคา $49/mo production tier. **Kong AI Gateway** built on Kong Gateway — Kong's own benchmark on same 12 CPUs: 228% faster than Portkey, 859% faster than LiteLLM; $100/model/month (สูงสุด 5 ในแพ็กเกจ Plus) เหมาะกับองค์กรที่ใช้ Kong อยู่แล้ว **Bifrost** (Maxim AI) — automatic retries พร้อม backoff ที่ตั้งค่าได้ และ fallback ไป Anthropic เมื่อ OpenAI ตอบ 429 **Cloudflare / Vercel AI Gateways** — managed ไม่ต้องดูแลระบบเอง มี retry พื้นฐาน การเลือก self-host ขึ้นอยู่กับ data residency ส่วน Portkey และ Kong อยู่ตรงกลางด้วยการให้ OSS และ managed แบบเลือกได้

**Type:** Learn
**Languages:** Python (stdlib, toy gateway-routing simulator)
**Prerequisites:** Phase 17 · 01 (Managed LLM Platforms), Phase 17 · 16 (Model Routing)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุฟีเจอร์หลักทั้งเจ็ดของ gateway (routing, fallback, retries, rate limits, secrets, observability, guardrails)
- จับคู่ gateway ทั้งสี่ตัวในปี 2026 (LiteLLM, Portkey, Kong AI, Bifrost) กับขีดจำกัดการขยายระบบและกรณีการใช้งาน
- อ้างอิงผลเบนช์มาร์กของ Kong (228% เทียบกับ Portkey, 859% เทียบกับ LiteLLM) และอธิบายว่าทำไมเรื่องนี้สำคัญเมื่อเกิน 500 RPS
- เลือกระหว่าง self-hosted กับ managed โดยดูจาก data residency และงบประมาณด้านการดูแลระบบ

## ปัญหา (The Problem)

แอปของคุณเรียก OpenAI, Anthropic และ Llama ที่ self-host ไว้ ผู้ให้บริการแต่ละรายมี SDK, error model, rate limit และรูปแบบการยืนยันตัวตนที่ต่างกัน คุณต้องการ failover (ถ้า OpenAI ตอบ 429 ให้ลอง Anthropic), ที่เก็บ credential เพียงจุดเดียว, observability แบบรวมศูนย์ และ rate limit ต่อ tenant

ถ้าสร้างสิ่งนี้เองที่ชั้นแอป ทุก service จะผูกติดกับทุกผู้ให้บริการ ชั้น gateway จะรวมทุกอย่างไว้ในโปรเซสเดียวที่มี API เดียว (โดยทั่วไปเข้ากันได้กับ OpenAI) แล้วกระจายคำขอไปยังผู้ให้บริการต่าง ๆ

## แนวคิด (The Concept)

### Seven core features

1. **Provider routing** — OpenAI, Anthropic, Gemini, self-hosted ฯลฯ อยู่หลัง API เดียว
2. **Fallback** — เมื่อเจอ 429, 5xx หรือความล้มเหลวด้านคุณภาพ ให้ retry ไปที่อื่น
3. **Retries** — exponential backoff และจำกัดจำนวนครั้งที่ลอง
4. **Rate limits** — ต่อ tenant, ต่อ key, ต่อโมเดล
5. **Secret references** — ดึง credential จาก vault ตอนรันไทม์ (ไม่เก็บไว้ในแอป)
6. **Observability** — OTel + GenAI attributes (Phase 17 · 13) + cost attribution
7. **Guardrails** — PII redaction, jailbreak detection, ตัวกรองหัวข้อที่อนุญาต

### LiteLLM — MIT OSS, Python

- รองรับ 100+ ผู้ให้บริการ เข้ากันได้กับ OpenAI, มี router config, fallback และ observability พื้นฐาน
- เริ่มพังประมาณ 2000 RPS ในเบนช์มาร์กของ Kong ใช้หน่วยความจำ 8 GB และเกิด cascading failures เมื่อโหลดสูงต่อเนื่อง
- เหมาะที่สุดสำหรับ: แอป Python, <500 RPS, gateway สำหรับ dev/staging, การทดลอง routing
- ค่าใช้จ่าย: $0 สำหรับ OSS มี cloud free tier ด้วย

### Portkey — control plane positioning

- Apache 2.0 OSS ตั้งแต่เดือนมีนาคม 2026 มี guardrails, PII redaction, jailbreak detection และ audit trails
- overhead ด้าน latency ต่อคำขอ 20-40 ms
- $49/เดือน สำหรับแพ็กเกจ production ที่มี retention และ SLA
- เหมาะที่สุดสำหรับอุตสาหกรรมที่ถูกกำกับดูแล ซึ่งต้องการ guardrails และ observability รวมกันในตัว

### Kong AI Gateway — the scale play

- สร้างบน Kong Gateway (ผลิตภัณฑ์ API gateway ที่สุกงอมแล้ว เขียนด้วย lua+OpenResty)
- เบนช์มาร์กของ Kong เองบนเทียบเท่า 12 CPU: เร็วกว่า Portkey 228% และเร็วกว่า LiteLLM 859%
- ราคา: $100/model/month สูงสุด 5 ในแพ็กเกจ Plus
- เหมาะที่สุดสำหรับ: ใช้ Kong อยู่แล้ว, >1000 RPS, และยอมจ่ายค่าไลเซนส์

### Bifrost (Maxim AI)

- automatic retries พร้อม backoff ที่ตั้งค่าได้
- fallback ไป Anthropic เมื่อ OpenAI ตอบ 429 เป็นสูตรมาตรฐาน
- ผู้เล่นรายใหม่ และเป็นเชิงพาณิชย์

### Cloudflare AI Gateway / Vercel AI Gateway

- managed ไม่ต้องดูแลระบบเอง มี retry และ observability พื้นฐาน
- เหมาะที่สุดสำหรับ: แอป JavaScript ที่ให้บริการที่ edge บน Cloudflare/Vercel
- มีจำกัดกว่า Kong/Portkey ในเรื่อง guardrails และ rate limits

### Self-hosted vs managed

data residency คือปัจจัยที่บังคับการตัดสินใจ สุขภาพและการเงินมักเลือก self-host (LiteLLM, Portkey OSS หรือ Kong) ผลิตภัณฑ์สำหรับผู้บริโภคมักเลือก managed (Cloudflare AI Gateway) หรือระดับกลาง (Portkey managed) แบบไฮบริด: self-host สำหรับ tenant ที่ถูกกำกับดูแล และ managed สำหรับรายอื่น

### Latency budget

- LiteLLM: overhead ทั่วไป 5-15 ms
- Portkey: overhead 20-40 ms
- Kong: overhead 3-8 ms
- Cloudflare/Vercel: overhead 1-3 ms (ได้เปรียบจากการอยู่ที่ edge)

latency ของ gateway จะบวกเข้ากับ TTFT โดยตรง ถ้า SLA ของ TTFT P99 < 100 ms ให้เลือก Kong หรือ Cloudflare ถ้า P99 < 500 ms gateway ตัวไหนก็ได้

### Rate-limit semantics matter

token bucket แบบง่ายใช้ได้ดีถึงระดับการขยายระบบปานกลาง ระบบ multi-tenant ต้องใช้ sliding-window + burst allowance + การแบ่งระดับ tenant LiteLLM มี token-bucket, Kong มี sliding-window และ Portkey มีแบบ tiered

### Gateway + observability + routing compose

Phase 17 · 13 (observability) + 16 (model routing) + 19 (gateways) คือชั้นเดียวกันในโปรดักชัน เลือกเครื่องมือหนึ่งตัวที่ครอบคลุมทั้งสามอย่าง หรือเชื่อมต่อแยกกันอย่างระมัดระวัง การ deploy ในปี 2026 ส่วนใหญ่ใช้ Helicone (observability) หรือ Portkey (guardrails) ร่วมกับ Kong (scale) โดยแบ่งบทบาทกัน

### Numbers you should remember

- LiteLLM: พังที่ ~2000 RPS, ใช้หน่วยความจำ 8 GB
- Portkey: overhead 20-40 ms; Apache 2.0 ตั้งแต่เดือนมีนาคม 2026
- Kong: เร็วกว่า Portkey 228%, เร็วกว่า LiteLLM 859%
- ราคา Kong: $100/model/month, สูงสุด 5 ในแพ็กเกจ Plus
- Cloudflare/Vercel: overhead 1-3 ms ที่ edge

```figure
mx-gateway-fallback
```

## การใช้งาน (Use It)

`code/main.py` จำลองการ routing ของ gateway พร้อม fallback ข้าม 3 ผู้ให้บริการ ภายใต้การฉีด 429/5xx รายงาน latency, อัตรา retry และอัตราการเกิด fallback

## การนำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-gateway-picker.md` โดยรับข้อมูลขนาดระบบ รูปแบบการดูแล compliance และงบ latency แล้วเลือก gateway ให้

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` กำหนด fallback จาก OpenAI→Anthropic→self-hosted อัตราการเกิด fallback ที่คาดไว้จะเป็นเท่าไรเมื่ออัตราความผิดพลาดของผู้ให้บริการอยู่ที่ 5%?
2. SLA ของคุณคือ TTFT P99 < 320 ms และตัวโมเดลเองวัดได้ 300 ms ที่ P99 gateway ตัวไหนยังอยู่ในงบได้?
3. ลูกค้าด้านสุขภาพต้องการ self-hosted + PII redaction + audit เลือก Portkey OSS หรือ Kong
4. เปรียบเทียบ LiteLLM กับ Kong: ทีมควรย้ายระบบเมื่อถึงเพดาน RPS เท่าไร?
5. ออกแบบนโยบาย rate limit สำหรับ multi-tenant SaaS ที่มีแพ็กเกจฟรี, แพ็กเกจทดลอง และแพ็กเกจจ่ายเงิน จะใช้ token-bucket หรือ sliding-window?

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Gateway | "API broker" | โปรเซสที่อยู่ระหว่างแอปกับผู้ให้บริการ |
| LiteLLM | "ตัว MIT" | Python OSS รองรับ 100+ ผู้ให้บริการ พังที่ 2K RPS |
| Portkey | "guardrails gateway" | Control plane + observability, Apache 2.0 |
| Kong AI Gateway | "ตัวที่ขยายได้" | สร้างบน Kong Gateway ผู้นำด้านผลเบนช์มาร์ก |
| Bifrost | "gateway ของ Maxim" | Retries + สูตร fallback ไป Anthropic |
| Cloudflare AI Gateway | "managed ที่ edge" | gateway แบบ managed ที่ deploy บน edge ไม่ต้องดูแลระบบเอง |
| PII redaction | "data scrub" | ใช้ regex + NER ปิดบังข้อมูลก่อนส่งไปยังโมเดล |
| Jailbreak detection | "prompt injection guard" | classifier ที่ตรวจ input ของผู้ใช้ |
| Audit trail | "regulated log" | บันทึกที่แก้ไขไม่ได้ของทุกการเรียก LLM |
| Token-bucket | "rate limit แบบง่าย" | ตัวจำกัดอัตราที่อาศัยการเติมโทเคนตามเวลา |
| Sliding-window | "rate limit ที่แม่นยำ" | ตัวจำกัดอัตราแบบหน้าต่างเวลา ให้ความเป็นธรรมดีกว่า |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [Kong AI Gateway Benchmark](https://konghq.com/blog/engineering/ai-gateway-benchmark-kong-ai-gateway-portkey-litellm)
- [TrueFoundry — AI Gateways 2026 Comparison](https://www.truefoundry.com/blog/a-definitive-guide-to-ai-gateways-in-2026-competitive-landscape-comparison)
- [Techsy — Top LLM Gateway Tools 2026](https://techsy.io/en/blog/best-llm-gateway-tools)
- [LiteLLM GitHub](https://github.com/BerriAI/litellm)
- [Portkey GitHub](https://github.com/Portkey-AI/gateway)
- [Kong AI Gateway docs](https://docs.konghq.com/gateway/latest/ai-gateway/)
