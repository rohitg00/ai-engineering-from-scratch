# เศรษฐศาสตร์แพลตฟอร์ม Inference — Fireworks, Together, Baseten, Modal, Replicate, Anyscale (Inference Platform Economics — Fireworks, Together, Baseten, Modal, Replicate, Anyscale)

> ตลาด inference ในปี 2026 ไม่ได้มีแค่การเช่า GPU อีกต่อไป แต่แยกออกเป็นสามกลุ่ม ได้แก่ ชิปเฉพาะทาง (Groq, Cerebras, SambaNova) แพลตฟอร์ม GPU (Baseten, Together, Fireworks, Modal) และตลาดที่เน้น API เป็นหลัก (Replicate, DeepInfra) Fireworks ระดมทุนที่มูลค่า $1/hr per GPU on May 1, 2026, and $4B จากการประมวลผลมากกว่า 10T tokens ต่อวัน ซึ่งบอกว่าโมเดลที่ขับเคลื่อนด้วยปริมาณใช้งานได้ผล Baseten ปิดรอบระดมทุนที่ $300M Series E at $5B ในเดือนมกราคม 2026 กฎการวางตำแหน่งเชิงการแข่งขันเรียบง่าย Fireworks เน้นความหน่วงต่ำ Together เน้นความหลากหลายของแคตตาล็อก Baseten เน้นความพร้อมใช้งานระดับองค์กร Modal เน้น DX แบบ Python-native Replicate เน้นการเข้าถึงงานมัลติมodal และ Anyscale เน้น Python แบบกระจายงาน บทเรียนนี้ให้เมทริกซ์ที่คุณสามารถส่งให้ผู้ก่อตั้งธุรกิจได้เลย

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy per-call economics comparator)
**Prerequisites:** Phase 17 · 01 (Managed LLM Platforms), Phase 17 · 04 (Serving Engine Internals)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุกลุ่มตลาดทั้งสาม (ชิปเฉพาะทาง แพลตฟอร์ม GPU และที่เน้น API) และจับคู่ผู้ให้บริการแต่ละรายกับกลุ่มของมัน
- อธิบายว่าทำไมโมเดลราคา API แบบ "per-token" จึงเข้าใกล้เส้นโค้งต้นทุนของ serving engine ไม่ใช่ของฮาร์ดแวร์
- คำนวณต้นทุนต่อคำขอของผู้ให้บริการอย่างน้อยสามราย และอธิบายว่าเมื่อไรการคิดราคาต่อนาที (Baseten, Modal) จะดีกว่า per-token
- ระบุว่าแพลตฟอร์มใดเป็นค่าเริ่มต้นที่เหมาะกับ workload ประเภทหนึ่ง (serverless แบบพุ่งสูงเป็นช่วง ๆ, throughput สูงและคงที่, โมเดลที่ fine-tune แล้ว, มัลติมodal)

## ปัญหา (The Problem)

คุณประเมินแพลตฟอร์ม hyperscaler แบบจัดการไว้แล้ว และตัดสินใจว่าต้องการผู้ให้บริการที่เฉพาะทางและเร็วกว่า เช่น Fireworks สำหรับความหน่วง Together สำหรับความหลากหลาย หรือ Baseten สำหรับโมเดลที่ fine-tune เอง ตอนนี้คุณมีตัวเลือกจริงหกราย และหน้าราคาของแต่ละรายก็ไม่ตรงกันเลย Fireworks แสดง $/M tokens; Baseten shows $/นาที ส่วน Modal แสดง $/second; Replicate shows $/prediction คุณเปรียบเทียบกันตรง ๆ ไม่ได้ถ้าไม่ได้จำลอง workload ก่อน

ที่แย่กว่านั้นคือโมเดลธุรกิจเบื้องหลังหน้าราคาของแต่ละรายต่างกัน Fireworks รัน custom engine ของตัวเอง (FireAttention) บน GPU ที่ใช้ร่วมกัน ราคาต่อ token จึงสะท้อนเส้นโค้งการใช้งานของพวกเขา Baseten ให้ Truss กับ GPU เฉพาะ ดังนั้นราคาต่อนาทีสะท้อนการใช้งานแบบพิเศษ Modal เป็น serverless แบบ Python จริง ๆ คิดเงินต่อวินาทีและ cold start ต่ำกว่าหนึ่งวินาที ผลลัพธ์เดียวกัน (การตอบกลับของ LLM) แต่มีฟังก์ชันต้นทุนสามแบบ

บทเรียนนี้จำลองทั้งหกรายและบอกว่าแต่ละรายชนะในกรณีใด

## แนวคิด (The Concept)

### กลุ่มตลาดทั้งสาม

**ชิปเฉพาะทาง (Custom silicon)** ได้แก่ Groq (LPU), Cerebras (WSE) และ SambaNova (RDU) โดยทั่วไป decode เร็วกว่าคลัสเตอร์ที่ใช้ GPU ประมาณ 5-10 เท่าบนโมเดลเดียวกัน ราคาต่อ token สูงกว่า (Groq อยู่ที่ราว $0.99/M สำหรับ Llama-70B ช่วงปลายปี 2025) แต่ไม่มีใครเอาชนะได้ในงานที่ไวต่อความหน่วง Groq เป็นตัวเลือกสำหรับใช้งานจริงของ voice agent และการแปลแบบเรียลไทม์

**แพลตฟอร์ม GPU (GPU platforms)** ได้แก่ Baseten, Together, Fireworks, Modal และ Anyscale ทำงานบน NVIDIA (H100, H200, B200 ในปี 2026) หรือบางครั้งบน AMD เป็นชั้นเศรษฐกิจระหว่าง "การเช่า GPU ดิบ" (RunPod, Lambda) กับ "บริการจัดการของ hyperscaler" (Bedrock)

**ตลาดที่เน้น API เป็นหลัก (API-first marketplaces)** ได้แก่ Replicate, DeepInfra, OpenRouter และ Fal มีแคตตาล็อกกว้าง คิดเงินต่อ prediction หรือต่อวินาที และเน้นให้เรียกใช้งานได้เร็วที่สุด

### Fireworks — แพลตฟอร์ม GPU ที่เน้นความหน่วงต่ำ

- engine FireAttention (custom) โฆษณาว่าความหน่วงต่ำกว่า vLLM 4 เท่าบนค่าคอนฟิกที่เทียบเท่ากัน
- batch tier ราว 50% ของอัตรา serverless สำหรับ workload ที่ไม่โต้ตอบ
- โมเดลที่ fine-tune แล้วถูก serve ในอัตราเดียวกับโมเดลฐาน ซึ่งเป็นจุดต่างที่แท้จริงเมื่อเทียบกับผู้ให้บริการที่คิดราคาพรีเมียมสำหรับ LoRA ของคุณ
- กลางปี 2026: ปรับราคาเช่า GPU แบบ on-demand ขึ้น $1/ชั่วโมง มีผลตั้งแต่ 1 พฤษภาคม 2026 ราคาแบบ volume เจรจาได้เมื่อใช้ในระดับใหญ่
- สัญญาณทางการเงิน: มูลค่า $4B ประมวลผลมากกว่า 10T tokens ต่อวัน

### Together — เน้นความหลากหลาย

- มากกว่า 200 โมเดล รวมถึง open-source ที่ปล่อยออกมาภายในไม่กี่วันหลังต้นทางเผยแพร่
- ถูกกว่า Replicate 50-70% สำหรับโมเดล LLM ที่เทียบเท่ากัน การวางตำแหน่ง "AI Native Cloud" คือปริมาณและแคตตาล็อก
- inference, fine-tuning และการเทรนอยู่ใน API เดียว

### Baseten — เน้นความพร้อมใช้งานระดับองค์กร

- เฟรมเวิร์ก Truss: แพ็กเกจโมเดลพร้อม dependencies, secrets และค่าคอนฟิกการ serve ไว้ใน manifest เดียว
- มี GPU ตั้งแต่ T4 ถึง B200 คิดเงินต่อนาทีพร้อมการลดผลกระทบของ cold start ในระดับที่เหมาะสม
- ผ่าน SOC 2 Type II และพร้อมสำหรับ HIPAA เป็นตัวเลือกที่พบบ่อยในฟินเทคและเฮลท์แคร์
- ระดมทุน $5B valuation, January 2026 Series E ($300M จาก CapitalG, IVP และ NVIDIA

### Modal — เน้น Python-native

- Infrastructure-as-code ด้วย Python ล้วน ๆ ใส่ decorator ให้ฟังก์ชันด้วย `@modal.function(gpu="A100")` แล้ว deploy ด้วยคำสั่งเดียว
- คิดเงินต่อวินาที cold start ใช้เวลา 2-4 วินาทีเมื่อมี pre-warming และต่ำกว่า 1 วินาทีสำหรับโมเดลขนาดเล็ก
- มูลค่า $87M Series B at $1.1B (ปี 2025) ได้คะแนนประสบการณ์นักพัฒนาสูงที่สุดในการสำรวจอิสระ

### Replicate — มัลติมodal ที่หลากหลาย

- คิดเงินต่อ prediction เป็นแพลตฟอร์มค่าเริ่มต้นสำหรับโมเดลภาพ วิดีโอ และเสียง
- มี ecosystem การเชื่อมต่อ (Zapier, Vercel, ปลั๊กอิน CMS)
- ราคาต่อ token ของ LLM สู้ได้น้อยกว่า แต่ชนะด้านความหลากหลายของงานมัลติมodal

### Anyscale — Ray-native

- สร้างบน Ray โดย RayTurbo คือ inference engine ของ Anyscale ที่เป็นกรรมสิทธิ์ (แข่งกับ vLLM)
- เหมาะกับ workload Python แบบกระจายงาน ที่ขั้นตอน inference เป็นเพียงโหนดหนึ่งในกราฟที่ใหญ่กว่า
- คลัสเตอร์ Ray แบบจัดการ เชื่อมต่อกับ Ray AIR และ Ray Serve อย่างแน่นหนา

### Per-token กับ per-minute — เมื่อไรแต่ละแบบชนะ

Per-token เหมาะเมื่อ workload ไม่ไวต่อความหน่วงและมาเป็นช่วง ๆ คุณจ่ายเฉพาะสิ่งที่ใช้ Per-minute เหมาะเมื่อการใช้งานสูงและคาดเดาได้ คุณจะได้เปรียบ per-token เมื่อ GPU ถูกใช้จนเต็มกำลัง

กฎคร่าว ๆ คือ สำหรับ workload ที่ใช้งาน GPU เฉพาะได้มากกว่าราว 30% อย่างต่อเนื่อง การคิดต่อนาที (Baseten, Modal) จะเริ่มดีกว่า per-token (Fireworks, Together) ต่ำกว่านั้น per-token ชนะ เพราะคุณไม่ต้องจ่ายค่า GPU ที่ว่างอยู่

### Custom engine คือคูเมืองที่แท้จริง

ทุกแพลตฟอร์มข้างต้นอ้างว่ามี custom engine ที่เหนือกว่า vLLM และ SGLang เช่น FireAttention, RayTurbo และ inference stack ของ Baseten การอ้างเรื่อง custom engine มักเป็นการตลาดที่เกินจริง กรอบที่ตรงไปตรงมากว่าคือ vLLM และ SGLang ครอบคลุมราว 80% ของ inference แบบ open-source ในการใช้งานจริง ส่วนจุดต่างที่ชั้นแพลตฟอร์มคือ DX การระบุที่มาของค่าใช้จ่าย และ SLA

### ตัวเลขที่ควรจำ

- Fireworks ปรับราคาเช่า GPU ขึ้น $1/ชม. มีผลตั้งแต่ 1 พฤษภาคม 2026
- Fireworks อ้างว่าความหน่วงต่ำกว่า vLLM 4 เท่าบนค่าคอนฟิกที่เทียบเท่า
- Together ถูกกว่า Replicate 50-70% สำหรับ LLM
- มูลค่า Baseten: $5B (Series E, Jan 2026, $300M (รอบระดมทุน)
- มูลค่า Modal: $1.1B (Series B, 2025)
- per-minute ชนะ per-token เมื่อการใช้งานอย่างต่อเนื่องสูงกว่าราว 30%

```figure
cost-per-token
```

## ลงมือใช้ (Use It)

`code/main.py` เปรียบเทียบผู้ให้บริการทั้งหกบน workload สังเคราะห์ข้ามโมเดลราคาต่าง ๆ รายงานเป็น $/day and effective $/M tokens รันเพื่อหาจุดคุ้มทุนระหว่าง per-token กับ per-minute

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-inference-platform-picker.md` เมื่อได้รับโปรไฟล์ workload, SLA และงบประมาณ ระบบจะเลือกแพลตฟอร์ม inference หลักและบอกชื่อตัวเลือกรองที่ใกล้เคียงที่สุด

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` การใช้งานอย่างต่อเนื่องระดับใดที่ Baseten (per-minute) เริ่มชนะ Fireworks (per-token) สำหรับโมเดล 70B บน H100 หนึ่งตัว ให้หาจุดตัดด้วยตัวคุณเองและเปรียบเทียบกับกฎคร่าว ๆ
2. ผลิตภัณฑ์ของคุณให้บริการสร้างภาพ แชต และ speech-to-text เลือกแพลตฟอร์มสำหรับแต่ละ modality และบอกชื่อ gateway pattern ที่รวมทั้งหมดเข้าด้วยกัน
3. Fireworks ขึ้นราคา $1/ชม. บนโมเดลหลักของคุณ คำนวณผลกระทบต่อต้นทุนเฉลี่ยถ้า 40% ของ traffic ย้ายไปยัง batch tier (ลด 50%)
4. ลูกค้าที่อยู่ภายใต้กฎระเบียบต้องการ SOC 2 Type II + HIPAA + GPU เฉพาะ แพลตฟอร์มใดสามรายที่ใช้ได้ และรายใดชนะด้าน FinOps
5. เปรียบเทียบต้นทุนต่อ 1,000 predictions สำหรับ Llama 3.1 70B บน Fireworks serverless, Together on-demand, Baseten dedicated และ Replicate API รายใดถูกที่สุดที่ 10 predictions ต่อวัน และที่ 10,000

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| Custom silicon | "non-GPU chips" | Groq LPU, Cerebras WSE, SambaNova RDU — optimized for decode |
| FireAttention | "Fireworks engine" | Custom attention kernel; marketed at 4x lower latency than vLLM |
| Truss | "Baseten's format" | Model packaging manifest; dependencies + secrets + serving config |
| Per-token | "API pricing" | Charge by tokens consumed; pay for no idle |
| Per-minute | "dedicated pricing" | Charge by wall-clock GPU time; wins at high utilization |
| Per-prediction | "Replicate pricing" | Charge per model invocation; common for image/video |
| RayTurbo | "Anyscale engine" | Proprietary inference on Ray; competes with vLLM on Ray clusters |
| Batch tier | "50% off" | Non-interactive queue at reduced rate; common on Fireworks, OpenAI |
| Fine-tuned at base rate | "Fireworks LoRA" | Charge LoRA-served requests at base model's rate (differentiator) |

## อ่านเพิ่มเติม (Further Reading)

- [Fireworks Pricing](https://fireworks.ai/pricing) — อัตราต่อ token, batch tier และการเช่า GPU
- [Baseten Pricing](https://www.baseten.co/pricing/) — อัตราต่อนาที, committed capacity และระดับองค์กร
- [Modal Pricing](https://modal.com/pricing) — อัตรา GPU ต่อวินาทีและ free tier
- [Together AI Pricing](https://www.together.ai/pricing) — แคตตาล็อกโมเดลและอัตราต่อ token
- [Anyscale Pricing](https://www.anyscale.com/pricing) — RayTurbo และราคา Ray แบบจัดการ
- [Northflank — Fireworks AI Alternatives](https://northflank.com/blog/7-best-fireworks-ai-alternatives-for-inference) — การประเมินเปรียบเทียบ
- [Infrabase — AI Inference API Providers 2026](https://infrabase.ai/blog/ai-inference-api-providers-compared) — ภาพรวมของผู้ให้บริการ
