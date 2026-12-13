# Shadow Traffic, Canary Rollout และ Progressive Deployment สำหรับ LLM (Shadow Traffic, Canary Rollout, and Progressive Deployment for LLMs)

> การ rollout ของ LLM รวมส่วนที่ยากที่สุดของการ deploy ซอฟต์แวร์เข้าไว้ด้วยกัน: ไม่มี unit test, รูปแบบความล้มเหลวที่กระจัดกระจาย และสัญญาณที่มาช้า ลำดับขั้นคือ (1) shadow mode — ส่ง request ของ prod ซ้ำไปยังโมเดลผู้สมัคร บันทึก log และเปรียบเทียบ โดยไม่กระทบผู้ใช้เลย ซึ่งจับปัญหา distribution ที่เห็นชัดได้ แต่ไม่ได้การันตีคุณภาพ; (2) canary rollout — ค่อย ๆ เปลี่ยน traffic 10% → 25% → 50% → 75% → 100% โดยมี gate ในแต่ละขั้น ติดตาม latency percentile, cost ต่อ request, อัตรา error/refusal, การกระจายความยาวของ output และอัตรา feedback จากผู้ใช้; (3) A/B testing สำหรับทางเลือกที่แตกต่างกันจริง หลังจากยืนยันความเสถียรแล้ว Non-determinism ลดให้หมดไปไม่ได้ — ความแปรปรวนของ accuracy สูงสุด 15% ระหว่างการรันด้วย input เดิมทุกประการ เกิดจาก GPU FP non-associativity รวมกับความแปรปรวนของ batch size ค่าใช้จ่ายเป็นตัวแปร ไม่ใช่ค่าคงที่ — โมเดลที่ดีขึ้น 20% อาจแพงกว่าต่อการเรียกถึง 3 เท่า ความเร็วในการ rollback เป็นตัวตัดสิน: ถ้า rollback ต้อง redeploy แสดงว่าคุณช้าเกินไป นโยบายอยู่ใน config/flag ส่วนโมเดลอยู่ใน registry ที่ pin digest ไว้ rollback = สลับ policy + ย้อน threshold + pin โมเดลเก่า ภายในไม่กี่วินาที

**Type:** Learn
**Languages:** Python (stdlib, toy canary-progression simulator)
**Prerequisites:** Phase 17 · 13 (Observability), Phase 17 · 21 (A/B Testing)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง shadow mode (เปรียบเทียบโดยไม่กระทบผู้ใช้), canary (ทดสอบกับ traffic จริงแบบค่อยเป็นค่อยไป) และ A/B (การเปรียบเทียบหลังยืนยันความเสถียรแล้ว)
- ระบุ canary metric ที่เฉพาะกับ LLM ห้าตัว (latency, cost ต่อ request, error/refusal, การกระจายความยาว output, feedback จากผู้ใช้)
- อธิบายว่า non-determinism ของ LLM (สูงสุด 15%) เปลี่ยนความหมายของคำว่า "เสถียร" ใน rollout อย่างไร
- ออกแบบ rollback path ที่ใช้เวลาเป็นวินาที (สลับ policy) ไม่ใช่เป็นชั่วโมง (redeploy)

## ปัญหา (The Problem)

คุณ ship โมเดลใหม่ การประเมิน offline แสดงว่า accuracy เพิ่มขึ้น 3% คุณเปิดใช้งานบน production ภายใน 24 ชั่วโมง cost เพิ่มขึ้น 40% อัตรา thumbs-down ของผู้ใช้เพิ่มขึ้น 8% และมีลูกค้าสามรายแจ้ง ticket ว่า "ตอบแปลก ๆ" คุณจึง rollback การ redeploy ใช้เวลา 3 ชั่วโมง สุดสัปดาห์ของคุณพังหมด

ทุกอย่างในเหตุการณ์นี้หลีกเลี่ยงได้ Shadow mode จะจับการพุ่งของ cost 40% ได้ก่อนที่ผู้ใช้คนใดจะเห็น Canary จะหยุดที่ 10% ตั้งแต่ thumbs-down เริ่มขยับ การ rollback ด้วย policy flag จะใช้เวลาแค่ 30 วินาที วินัยในการทำงานคือสิ่งที่เติมช่องว่างระหว่าง "การประเมิน offline ดูดี" กับ "ผู้ใช้จริงมีความสุข"

## แนวคิด (The Concept)

### Shadow mode

Candidate ได้รับ request เดียวกับ production โดย output จะถูกบันทึกไว้ ไม่ถูกส่งกลับไปยังผู้ใช้ ไม่กระทบผู้ใช้เลย สิ่งที่ควร log:

- เนื้อหา output (เปรียบเทียบกับ production)
- จำนวน token (ผลต่างของ cost)
- Latency
- Refusal และ error

จับได้: cost ที่พุ่งขึ้น, ความยาวที่ถดถอย, การเปลี่ยนแปลง refusal ที่เห็นชัด, hard error สิ่งที่จับไม่ได้: ความแตกต่างของคุณภาพที่ผู้ใช้จะรับรู้ Shadow เป็นการ smoke test ไม่ใช่การทดสอบคุณภาพ

### Canary rollout

การเปลี่ยน traffic แบบค่อยเป็นค่อยไปพร้อม gate ลำดับทั่วไปคือ 1% → 10% → 25% → 50% → 75% → 100% ตรวจ gate ด้วย 5 metric ในแต่ละขั้น:

1. **Latency percentile** — P50, P95, P99 เกณฑ์ที่ฝ่าฝืน: P99 ของ canary > 1.5 เท่าของ baseline
2. **Cost ต่อ request** — ค่าเฉลี่ยถ่วงน้ำหนักเป็นดอลลาร์ เกณฑ์ที่ฝ่าฝืน: สูงกว่า baseline เกิน 20%
3. **อัตรา error / refusal** — 5xx รวมกับ refusal ที่ชัดเจน เกณฑ์ที่ฝ่าฝืน: 2 เท่าของ baseline
4. **การกระจายความยาวของ output** — ค่าเฉลี่ยและ P99 เกณฑ์ที่ฝ่าฝืน: การเปลี่ยนแปลงของ distribution
5. **อัตรา feedback จากผู้ใช้** — thumbs-down / การเปิด ticket เกณฑ์ที่ฝ่าฝืน: 1.5 เท่าของ baseline

### Non-determinism คือ variance รูปแบบใหม่

Input เดิมให้ output ที่ไม่เหมือนกัน สาเหตุ:

- GPU FP non-associativity (ลำดับการ reduce ของ floating-point เปลี่ยนไปตาม batch)
- ความแปรปรวนของ batch size (prompt เดียวกันใน batch ขนาด 128 กับ batch ขนาด 16)
- Sampling (temperature > 0)

วัดได้: ความแปรปรวนของ accuracy สูงสุด 15% ระหว่างการรันชุด eval เดิม "เสถียร" ใน rollout หมายถึง metric อยู่ในช่วง variance ที่คาดไว้ ไม่ได้หมายถึงเหมือนกับ baseline ตั้ง gate ให้สูงกว่า noise floor

### ค่าใช้จ่ายเป็นตัวแปร

โมเดลที่ดีขึ้น 20% อาจมีราคาแพงกว่าต่อการเรียก 3 เท่า Cost ต่อ request เป็นหนึ่งใน gate ทั้งห้า การ ship โมเดลที่ "ดีกว่า" แต่ทำลาย unit economics เป็นกรณีที่ต้อง rollback

### Rollback คืออาวุธหลัก

- Policy flag (ระบบ feature flag): สลับเปอร์เซ็นต์ใน config ใช้เวลาไม่กี่วินาที
- Model pinning (registry digest): โมเดลที่ pin ไว้จะไม่อัปเกรดอัตโนมัติ
- Rollback = ย้อน flag + ตั้ง pinned digest กลับเป็นเวอร์ชันก่อนหน้า ใช้เวลาเป็นวินาที ไม่ใช่เป็นชั่วโมง

ถ้า stack ของคุณต้อง redeploy เพื่อ rollback ให้แก้เรื่องนั้นก่อนเริ่ม rollout

### เครื่องมือ

**Argo Rollouts** / **Flagger** — controller ของ progressive delivery บน Kubernetes ทำงานร่วมกับ weighted routing ของ Istio/Linkerd

**Istio weighted routing** — การแบ่ง traffic ระดับ service mesh

**KServe / Seldon Core** — model serving ที่มี canary ในตัว

**Feature flag** — LaunchDarkly, Flagsmith, Unleash สลับระดับ policy โดยไม่ต้อง redeploy

### จังหวะการวัดผล

Gate ของ canary ตรวจทุก 5-15 นาทีตามปริมาณ traffic 1% ของ 1,000 req/นาที (10 req/นาทีไปยัง canary) ให้ data point 50-150 จุดในช่วง 5-15 นาที ซึ่งเพียงพอสำหรับ latency แต่มี noise มากสำหรับ feedback ของผู้ใช้ ที่ 10% จะได้ข้อมูลมากกว่าประมาณ 10 เท่า การไล่ขั้นควรหยุดรอนานพอให้สะสมตัวอย่างเพียงพอในแต่ละขั้น

### ขั้น A/B เป็นทางเลือก

ถ้าโมเดลใหม่แตกต่างจากเดิมชัดเจน (พฤติกรรม, เส้นโค้ง cost, หรือน้ำเสียงต่างกัน) ให้ทำ A/B test ที่ 50% หลังจาก canary ผ่าน แต่ถ้าเป็นเพียงเวอร์ชันที่ปรับปรุงจากพฤติกรรมเดิม ให้ข้ามไปที่ 100% เมื่อ canary gate ผ่าน "ปรับปรุง" หมายถึง offline eval แสดงให้เห็นการเพิ่มขึ้น Canary gate ไม่ได้วัด task completion การข้ามขั้นนี้จึงเป็นการเชื่อ eval ในส่วนนั้น

### ตัวเลขที่ควรจำ

- ลำดับ canary: 1% → 10% → 25% → 50% → 75% → 100%
- เพดาน non-determinism: variance สูงสุด 15% ระหว่างการรันด้วย input เดิม
- canary metric ห้าตัว: latency, cost, error/refusal, ความยาว output, feedback จากผู้ใช้
- Cost gate: สูงกว่า baseline เกิน 20% ถือว่าฝ่าฝืน
- Rollback: ใช้เวลาเป็นวินาที ไม่ใช่เป็นชั่วโมง

```figure
i4-canary-ramp
```

## ลงมือใช้งาน (Use It)

`code/main.py` จำลองการ rollout แบบ canary โดยฉีด regression เข้าไป รายงานว่าการ rollout หยุดที่ขั้นใด และ gate ตัวใดถูกกระตุ้น

## นำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-rollout-runbook.md` โดยรับโมเดลผู้สมัคร baseline และระดับความเสี่ยงที่ยอมรับได้ แล้วออกแบบแผน shadow→canary→100%

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ฉีด cost regression 25% canary หยุดที่ขั้นใด
2. โมเดลใหม่ของคุณมี accuracy เพิ่มขึ้น 3% ใน offline แต่ cost ต่อ request สูงขึ้น 18% จะ ship หรือไม่ ขึ้นอยู่กับ policy เขียนทั้งสองทางเลือก
3. ออกแบบ rollback ที่ใช้เวลาไม่เกิน 60 วินาทีตั้งแต่ต้นจนจบ ระบุ infrastructure ที่ต้องมี
4. Non-determinism แสดง ±7% ใน eval ของคุณ ตั้ง canary gate เพื่อไม่ให้แจ้งเตือนผิดพลาด คุณใช้ตัวคูณ (multiplier) เท่าไร
5. Shadow mode จับ cost ที่พุ่ง 40% ก่อน canary เขียน alert rule ที่จะทำงานใน shadow

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| Shadow mode | "duplicate to new" | การส่งไปยังโมเดลใหม่แบบไม่กระทบผู้ใช้เพื่อ log เท่านั้น |
| Canary | "progressive traffic" | การ rollout ทีละน้อยต่อผู้ใช้จริงพร้อม gate |
| Gates | "rollout checks" | เกณฑ์ของ metric ที่หยุดไม่ให้ไปขั้นถัดไป |
| Non-determinism | "LLM variance" | ความต่างระหว่างการรันที่ลดให้หมดไปไม่ได้ |
| Policy flag | "flag flip rollback" | rollback ระดับ config ใช้เวลาเป็นวินาที ไม่ใช่เป็นชั่วโมง |
| Model pin | "registry digest" | การอ้างอิงเวอร์ชันโมเดลที่เปลี่ยนแปลงไม่ได้ |
| Argo Rollouts | "K8s progressive" | controller สำหรับ canary/rollback แบบ Kubernetes-native |
| KServe | "inference K8s" | model serving ที่มี primitive ของ canary |
| Istio weighted | "mesh split" | ตัวแบ่ง traffic ระดับ service mesh |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [TianPan — Releasing AI Features Without Breaking Production](https://tianpan.co/blog/2026-04-09-llm-gradual-rollout-shadow-canary-ab-testing)
- [MarkTechPost — Safely Deploying ML Models](https://www.marktechpost.com/2026/03/21/safely-deploying-ml-models-to-production-four-controlled-strategies-a-b-canary-interleaved-shadow-testing/)
- [APXML — Advanced LLM Deployment Patterns](https://apxml.com/courses/mlops-for-large-models-llmops/chapter-4-llm-deployment-serving-optimization/advanced-llm-deployment-patterns)
- [Argo Rollouts docs](https://argo-rollouts.readthedocs.io/)
- [Flagger docs](https://docs.flagger.app/)
