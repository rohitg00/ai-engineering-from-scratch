# แพลตฟอร์ม LLM แบบมีผู้ให้บริการจัดการ — Bedrock, Vertex AI, Azure OpenAI (Managed LLM Platforms — Bedrock, Vertex AI, Azure OpenAI)

> ไฮเปอร์สเกลเลอร์สามเจ้า กลยุทธ์สามแบบที่ต่างกัน AWS Bedrock คือ model marketplace ที่รวม Claude, Llama, Titan, Stability, Cohere ไว้หลัง API เดียว Azure OpenAI คือความร่วมมือแบบเฉพาะกับ OpenAI พร้อม Provisioned Throughput Units (PTUs) สำหรับ capacity เฉพาะ ส่วน Vertex AI เน้น Gemini เป็นหลัก และมีจุดเด่นด้าน long-context และ multimodal ในปี 2026 Artificial Analysis วัดค่า median ของ Azure OpenAI ได้ประมาณ 50 ms และ Bedrock ประมาณ 75 ms บนโมเดลเทียบเท่า Llama 3.1 405B ความต่างนี้อธิบายได้ด้วย PTUs เพราะ capacity เฉพาะเร็วกว่า on-demand ที่ใช้ร่วมกัน กฎในการเลือกจึงไม่ใช่ "ตัวไหนเร็วที่สุด" แต่คือ "catalog ของโมเดลและพื้นผิว FinOps ตัวไหนเข้ากับผลิตภัณฑ์ของคุณ" บทเรียนนี้จะสอนให้คุณเลือกโดยเขียน tradeoff ไว้ชัดเจน ไม่ใช่เลือกจากความรู้สึก

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy cost-and-latency comparator)
**Prerequisites:** Phase 11 (LLM Engineering), Phase 13 (Tools & Protocols)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุกลยุทธ์ของแพลตฟอร์มทั้งสามแบบ (marketplace เทียบกับ exclusive เทียบกับ Gemini-first) และจับคู่แต่ละแบบกับ use case ของผลิตภัณฑ์
- อธิบายว่า Provisioned Throughput Units (PTUs) ให้อะไรกับ Azure OpenAI และทำไม on-demand ของ Bedrock จึงมักช้ากว่าราว 25 ms ที่สเกล 405B
- วาดไดอะแกรมพื้นผิวการระบุที่มาของต้นทุน FinOps ของแต่ละแพลตฟอร์ม (Bedrock Application Inference Profiles เทียบกับ Vertex project-per-team เทียบกับ Azure scopes + PTU reservations)
- เขียนนโยบาย "ขั้นต่ำสองผู้ให้บริการ" และอธิบายว่าทำไมการผูกติดกับผู้ขายรายเดียวคือความผิดพลาดที่แพงที่สุดในปี 2026

## ปัญหา (The Problem)

คุณเลือก Claude 3.7 Sonnet สำหรับผลิตภัณฑ์ของคุณแล้ว ตอนนี้ต้องให้บริการโมเดลนั้น คุณเรียก Anthropic API ตรงได้ หรือเรียกผ่าน AWS Bedrock ได้ หรือผ่าน gateway ก็ได้ API ตรงเป็นวิธีที่ง่ายที่สุด Bedrock เพิ่ม BAAs, VPC endpoints, IAM และการระบุที่มาใน CloudWatch ส่วน gateway เพิ่ม failover, billing ที่รวมศูนย์ และ rate limit ข้ามผู้ให้บริการ

คำถามที่ลึกกว่าคือเรื่อง catalog ถ้าคุณต้องใช้ Claude, Llama และ Gemini ในผลิตภัณฑ์เดียวกัน คุณซื้อทั้งหมดจากที่เดียวไม่ได้ เว้นแต่จะใช้ Bedrock, Vertex และ Azure OpenAI พร้อมกัน ไฮเปอร์สเกลเลอร์เหล่านี้ไม่ได้แทนกันได้ ทั้งสามเจ้าเดิมพันไปคนละทางว่าใครจะเป็นเจ้าของชั้นของโมเดล

บทเรียนนี้จะพาคุณดูเดิมพันทั้งสามแบบ ช่องว่างด้าน latency ช่องว่างด้าน FinOps และความเสี่ยงจากการผูกติดกับผู้ให้บริการ

## แนวคิด (The Concept)

### กลยุทธ์สามแบบ

**AWS Bedrock** — marketplace Claude (Anthropic), Llama (Meta), Titan (ของ AWS เอง), Stability (รูปภาพ), Cohere (embeddings), Mistral รวมถึง sub-catalog ของ image และ embedding API เดียว IAM ชุดเดียว และการส่งออก CloudWatch ชุดเดียว เดิมพันของ Bedrock คือลูกค้าต้องการทางเลือกมากกว่าต้องการโมเดลเดียว

**Azure OpenAI** — ความร่วมมือแบบพิเศษ คุณได้ GPT-4 / 4o / 5, ซีรีส์ o, DALL·E, Whisper และการ fine-tune โมเดลของ OpenAI ใน datacenter ของ Azure ไม่มีโมเดลที่ไม่ใช่ของ OpenAI ใน catalog ของ "Azure OpenAI Service" โมเดลเหล่านั้นอยู่ใน Azure AI Foundry ซึ่งเป็นผลิตภัณฑ์แยก เดิมพันของ Azure คือ OpenAI ยังเป็นแนวหน้า และลูกค้าต้องการการควบคุมระดับองค์กรกับความสัมพันธ์เฉพาะนี้

**Vertex AI** — Gemini มาก่อน ที่เหลือรองลงไป มี Gemini 1.5 / 2.0 / 2.5 Flash และ Pro รวมถึง Model Garden (ของบุคคลที่สาม) เดิมพันของ Vertex คือ multimodal ที่มี long-context โดย context 1M token ของ Gemini คือจุดที่ทำให้ต่างจากเจ้าอื่น

### ช่องว่างด้าน latency ที่สเกล

Artificial Analysis รัน benchmark อย่างต่อเนื่อง บนการ deploy Llama 3.1 405B ที่เทียบเท่ากัน Azure มี median first-token latency ประมาณ 50 ms เมื่อใช้ PTUs ส่วน Bedrock แบบ on-demand ที่ใช้ร่วมกันอยู่ราว 75 ms ช่องว่างนี้ไม่ใช่ความล้มเหลวของ AWS แต่เป็นความต่างของโมเดล capacity Azure ขาย PTUs (Provisioned Throughput Units) ซึ่งสงวน GPU capacity ไว้ให้ tenant ของคุณ Bedrock มีสิ่งที่เทียบเท่าคือ Provisioned Throughput ซึ่งเริ่มต้นราว $21 ต่อชั่วโมงต่อหน่วย แต่ลูกค้าส่วนใหญ่ยังอยู่กับ on-demand ที่ใช้ร่วมกัน

capacity แบบ on-demand ที่ใช้ร่วมกันต้องแข่งกับ traffic ของลูกค้ารายอื่นทุกราย ส่วน capacity เฉพาะไม่ต้องแข่ง ถ้า SLA ของผลิตภัณฑ์คุณกำหนดให้ TTFT < 100 ms ที่ P99 คุณต้องเลือกอย่างใดอย่างหนึ่ง คือซื้อ PTUs บน Azure, ซื้อ Bedrock Provisioned Throughput หรือยอมรับความผันผวนค่าเริ่มต้น

### เศรษฐศาสตร์ของ Provisioned Throughput

PTUs ของ Azure คือบล็อก inference compute ที่สงวนไว้ ประหยัดได้สูงสุดราว 70% เมื่อเทียบกับ on-demand สำหรับ workload ที่คาดการณ์ได้ ต้นทุนคงที่ต่อชั่วโมงไม่ว่า traffic จะเป็นเท่าไร คุณจ่ายค่าการจองแม้ตอนที่ระบบว่าง จุดคุ้มทุนมักอยู่ราว utilization ที่ต่อเนื่อง 40-60%

Bedrock Provisioned Throughput: $21-$50 ต่อชั่วโมงขึ้นกับโมเดลและ region หลักการคำนวณคล้ายกัน จุดคุ้มทุนอยู่ราวครึ่งหนึ่งของ peak utilization ต้องมีการผูกพันรายเดือน

Vertex provisioned capacity ขายแยกตาม Gemini SKU ราคาแตกต่างกันตามโมเดลและ region และไม่ค่อยประกาศราคาสาธารณะ

### พื้นผิว FinOps — ตัวสร้างความต่างที่แท้จริง

**Bedrock Application Inference Profiles** ให้การระบุที่มาที่สะอาดที่สุดใน marketplace ใส่ tag ให้ profile ด้วย `team`, `product`, `feature` จากนั้นส่ง model invocation ทั้งหมดผ่าน profile นั้น CloudWatch จะแยกต้นทุนตาม profile ให้โดยไม่ต้องประมวลผลเพิ่ม เปิดตัวในปี 2025 และยังเป็น native ของไฮเปอร์สเกลเลอร์ที่ละเอียดที่สุด

**Vertex** การระบุที่มาใช้แบบ project-per-team ร่วมกับ label ทุกที่ คุณจำลองแต่ละทีมเป็น GCP project ใส่ label ให้ทุก resource แล้วใช้ BigQuery Billing Export + DataStudio สำหรับการรวมยอด ต้องทำงานมากกว่า แต่ BigQuery ให้คุณ query SQL แบบอิสระกับข้อมูลต้นทุนได้

**Azure** พึ่ง scope ระดับ subscription/resource-group ร่วมกับ tag โดยมี PTU reservations เป็นวัตถุต้นทุนชั้นหนึ่ง Tag สืบทอดจาก resource group ไม่ใช่จาก request ดังนั้นการระบุที่มาต่อ request ต้องใช้ custom metrics ของ Application Insights หรือ gateway ที่ประทับ header ให้

รูปแบบโดยรวมคือ Bedrock ระบุที่มาได้สะอาดที่สุดแบบ native, Vertex ยืดหยุ่นที่สุดผ่าน BigQuery และ Azure ทึบที่สุดถ้าไม่ติด instrumentation เอง

### การผูกติดกับผู้ให้บริการคือความเสี่ยงของปี 2026

การผูกพันกับไฮเปอร์สเกลเลอร์เจ้าเดียวใช้ได้เมื่อมีโมเดลเดียวครองตลาด แต่ในปี 2026 แนวหน้าเปลี่ยนทุกเดือน ไตรมาสหนึ่งเป็น Claude 3.7 อีกไตรมาสเป็น Gemini 2.5 และไตรมาสถัดไปเป็น GPT-5 การล็อกกับแพลตฟอร์มเดียวทำให้คุณตกจากแนวหน้าไปราวสองในสาม

รูปแบบที่ทีมที่ทำงานได้ดีนำมาใช้คือ ขั้นต่ำสองผู้ให้บริการสำหรับทุก LLM call ที่สำคัญต่อผลิตภัณฑ์ คู่ที่พบบ่อยคือ Bedrock กับ Azure OpenAI โดยใช้ Claude จากเจ้าหนึ่ง GPT จากอีกเจ้า มี failover ระหว่างสองเจ้า และใช้ gateway เดียวกัน ต้นทุนที่เพิ่มขึ้นแทบไม่มีเพราะ gateway เลือกเส้นทางที่เหมาะสมให้ ส่วนความพร้อมใช้งานที่เพิ่มขึ้นตอนเกิด outage (เช่นเหตุการณ์ Azure OpenAI เดือนมกราคม 2025 และ outage ของ AWS us-east-1) มีความสำคัญมาก

### Data residency, BAAs และอุตสาหกรรมที่มีกฎระเบียบ

Bedrock: มี BAAs ในภูมิภาคส่วนใหญ่, VPC endpoints, guardrails เป็นค่าเริ่มต้นที่พบบ่อยในฟินเทค
Azure OpenAI: HIPAA, SOC 2, ISO 27001, EU data residency เป็นค่าเริ่มต้นสำหรับองค์กรที่อยู่ภายใต้กฎระเบียบ
Vertex: HIPAA, GDPR, data residency ตาม region และชุด compliance ของ Google Cloud

ทั้งสามเจ้าผ่านเกณฑ์พื้นฐานได้ ความต่างอยู่ที่นโยบายการเก็บข้อมูล วิธีจัดการ log และว่า abuse monitoring อ่าน traffic ของคุณหรือไม่ (ส่วนใหญ่เป็น opt-in ค่าเริ่มต้น และลูกค้าองค์กรสามารถ opt-out ได้)

### ตัวเลขที่ควรจำ

- median TTFT ของ Azure OpenAI บนโมเดลเทียบเท่า Llama 3.1 405B: ~50 ms (ใช้ PTUs)
- median TTFT ของ Bedrock แบบ on-demand: ~75 ms
- Bedrock Provisioned Throughput: $21-$50 ต่อชั่วโมงต่อหน่วย
- จุดคุ้มทุนของ Azure PTU: utilization ที่ต่อเนื่อง ~40-60%
- การประหยัดของ PTU เทียบกับ on-demand ที่ utilization สูง: สูงสุด 70%

```figure
i4-platform-lanes
```

## การใช้งาน (Use It)

`code/main.py` เปรียบเทียบแพลตฟอร์มทั้งสามบน workload สังเคราะห์ โดยจำลองเศรษฐศาสตร์ของ on-demand เทียบกับ PTU ความผันผวนของ TTFT และความแม่นยำของการระบุที่มาของต้นทุน ลองรูปนี้เพื่อดูว่า PTUs คุ้มค่าตรงไหน และความหลากหลายของ catalog โมเดลชนะช่องว่าง TTFT ตรงไหน

## การนำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-managed-platform-picker.md` เมื่อได้โปรไฟล์ workload (โมเดลที่ต้องใช้, SLA ของ TTFT, ปริมาณต่อวัน, ข้อกำหนด compliance) มันจะแนะนำแพลตฟอร์มหลัก แพลตฟอร์มสำรอง และแผน instrumentation ด้าน FinOps

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` utilization ที่ต่อเนื่องเท่าไรที่ทำให้ Azure PTU ถูกกว่า on-demand สำหรับโมเดลระดับ 70B คำนวณจุดคุ้มทุนและเทียบกับช่วง 40-60% ที่ประกาศไว้
2. ผลิตภัณฑ์ของคุณต้องใช้ Claude 3.7 Sonnet และ GPT-4o ออกแบบการ deploy สองผู้ให้บริการ — โมเดลไหนไปที่ไฮเปอร์สเกลเลอร์ใด มี gateway อยู่ด้านหน้าอะไร และนโยบาย failover เป็นอย่างไร
3. ลูกค้าด้านสุขภาพที่อยู่ภายใต้กฎระเบียบต้องการ BAAs, data residency ใน US-East และ TTFT ที่ P99 ต่ำกว่า 100ms เลือกแพลตฟอร์มและให้เหตุผลด้วยฟีเจอร์เฉพาะสามอย่าง
4. คุณพบว่าบิล Bedrock เดือนนี้เพิ่มขึ้น 4 เท่าทั้งที่ traffic ไม่เปลี่ยน ถ้าไม่มี Application Inference Profiles คุณจะหาต้นตอได้อย่างไร ถ้ามี profiles จะใช้เวลาเท่าไร
5. อ่านหน้าราคาของ Anthropic API และ Bedrock สำหรับ workload Claude ที่ 100M token ต่อเดือน อันไหนถูกกว่า ระหว่าง Anthropic API ตรง, Bedrock on-demand หรือ Bedrock Provisioned Throughput
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Bedrock | "บริการ LLM ของ AWS" | marketplace ของโมเดลจาก Claude, Llama, Titan, Mistral และ Cohere |
| Azure OpenAI | "ChatGPT ของ Azure" | โมเดลของ OpenAI ที่มีให้เฉพาะบน Azure datacenter พร้อมระบบควบคุมสำหรับองค์กร |
| Vertex AI | "LLM ของ Google" | แพลตฟอร์มที่เน้น Gemini เป็นหลัก พร้อม Model Garden สำหรับโมเดลจากผู้ให้บริการภายนอก |
| PTU | "dedicated capacity" | Provisioned Throughput Unit — GPU สำหรับ inference ที่จองไว้ คิดราคาต่อชั่วโมง |
| Application Inference Profile | "การแท็กใน Bedrock" | โปรไฟล์ค่าใช้จ่ายและการใช้งานต่อผลิตภัณฑ์ พร้อม tag และรองรับ CloudWatch โดยตรง |
| Model Garden | "catalog ของ Vertex" | ส่วนของโมเดลจากภายนอกใน Vertex AI ที่แยกออกจาก Gemini |
| Two-provider minimum | "ความสำรองของ LLM" | นโยบายที่ให้ทุกเส้นทาง LLM ที่สำคัญรันอยู่บน hyperscaler อย่างน้อย 2 เจ้า |
| BAA | "เอกสารของ HIPAA" | Business Associate Agreement; จำเป็นสำหรับ PHI; ผู้ให้บริการทั้งสามเจ้ามีให้ |
| Abuse monitoring | "ตัวเฝ้าดู log" | การสแกนความปลอดภัยฝั่งผู้ให้บริการสำหรับ prompt และ output; ปิดได้ในระดับองค์กร |

## อ่านเพิ่มเติม (Further Reading)

- [AWS Bedrock Pricing](https://aws.amazon.com/bedrock/pricing/) — ตารางราคาอ้างอิงอย่างเป็นทางการ และราคา Provisioned Throughput
- [Azure OpenAI Service Pricing](https://azure.microsoft.com/en-us/pricing/details/azure-openai/) — เศรษฐศาสตร์ของ PTU และตารางราคา
- [Vertex AI Generative AI Pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing) — ระดับราคาของ Gemini และค่าธรรมเนียมเพิ่มของ Model Garden
- [Artificial Analysis LLM Leaderboard](https://artificialanalysis.ai/) — การวัด latency และ throughput อย่างต่อเนื่องข้ามผู้ให้บริการ
- [The AI Journal — AWS Bedrock vs Azure OpenAI CTO Guide 2026](https://theaijournal.co/2026/03/aws-bedrock-vs-azure-openai/) — กรอบการตัดสินใจสำหรับองค์กร
- [Finout — Bedrock vs Vertex vs Azure FinOps](https://www.finout.io/blog/bedrock-vs.-vertex-vs.-azure-cognitive-a-finops-comparison-for-ai-spend) — กลไกการ attribution เทียบกันแบบข้างกัน
