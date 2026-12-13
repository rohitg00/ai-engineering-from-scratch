# FinOps สำหรับ LLM — Unit Economics และการระบุที่มาของค่าใช้จ่ายแบบ Multi-Tenant (FinOps for LLMs — Unit Economics and Multi-Tenant Attribution)

> FinOps แบบดั้งเดิมใช้กับค่าใช้จ่าย LLM ไม่ได้ ค่าใช้จ่ายคือธุรกรรมของ token ไม่ใช่เวลาที่ทรัพยากรทำงาน Tag จับคู่กันไม่ได้ เพราะการเรียก API คือธุรกรรม ไม่ใช่ทรัพย์สิน การตัดสินใจทางวิศวกรรม (การออกแบบ prompt, context window, ความยาว output) ก็คือการตัดสินใจทางการเงิน playbook ปี 2026 มีสามมิติของการระบุที่มาที่ต้อง instrument ตั้งแต่วันแรก: ต่อผู้ใช้ (`user_id`) สำหรับการคิดราคาตามที่นั่งและการขยายการใช้งาน, ต่อ task (`task_id` + `route`) สำหรับต้นทุนของ product surface และการจัดลำดับความสำคัญ, ต่อ tenant (`tenant_id`) สำหรับ unit economics และการต่ออายุสัญญา มี token สี่ชั้น ได้แก่ prompt, tool, memory และ response ถ้า billing รวมเป็นก้อนเดียว ค่าใช้จ่ายจะถูกซ่อนไว้ Enforcement ladder สำหรับ product แบบ multi-tenant: rate limit ต่อ tenant (2-3 เท่าของ peak ที่คาดไว้ ส่ง 429 + retry-after ให้ชัดเจน), daily spend cap (1.5-3 เท่าของเพดานตามสัญญา เมื่อถึงให้ tighten rate และแจ้งเตือน), kill switch เมื่อ spend z-score > 4 (auto-pause และปลุก on-call) Attribution patterns: tag-and-aggregate, telemetry-joiner (trace-ID → billing แม่นยำที่สุด), sampling-and-extrapolation, model-based allocation, event-sourced, real-time streaming หน่วยวัดคือ cost per resolved query และ cost per generated artifact ไม่ใช่ $/M tokens การติด tag ย้อนหลังพลาดเสมอ ให้ instrument ตอนสร้าง request

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy cost-attribution simulator with kill switch)
**Prerequisites:** Phase 17 · 13 (Observability), Phase 17 · 14 (Caching)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม FinOps แบบดั้งเดิม (tags + tiers) ใช้กับค่าใช้จ่าย LLM ไม่ได้ และระบุสามมิติการระบุที่มาใหม่
- ระบุ token สี่ชั้น (prompt, tool, memory, response) และอธิบายว่าทำไม billing แบบก้อนเดียวจึงซ่อนค่าใช้จ่าย
- ออกแบบ enforcement ladder (rate → spend cap → kill switch) สำหรับ product แบบ multi-tenant
- เลือกหน่วยวัด (cost per resolved query / artifact) แทน $/M tokens

## ปัญหา (The Problem)

บิลของคุณแสดง $40,000 แต่คุณไม่รู้ว่า:
- tenant ไหนใช้เงินไปเท่าไร
- feature ของ product ไหนทำให้เกิดค่าใช้จ่ายนี้
- มีผู้ใช้คนใดใช้งานในทางที่ผิดหรือไม่
- prompt ที่บวมขึ้น, tool calls หรือการขยายของ memory เป็นต้นเหตุหรือไม่

Tag-and-aggregate ฝั่ง provider ใช้ได้กับ cloud resource (EC2, S3) เพราะ tag ถูกส่งต่อไปยังรายการในบิล แต่การเรียก LLM API ไม่ได้ติด tag อัตโนมัติ คุณต้องประทับ user/task/tenant ที่จุดเรียก API และส่งต่อไปเรื่อย ๆ การระบุที่มาย้อนหลังพลาดกรณีขอบเสมอ

## แนวคิด (The Concept)

### สามมิติของการระบุที่มา

**ต่อผู้ใช้** (`user_id`): ใครใช้ค่าใช้จ่ายเท่าไร ใช้สำหรับการคิดราคาตามที่นั่ง, การคุยเรื่องการขยายการใช้งาน และการระบุ power user

**ต่อ task** (`task_id` + `route`): product surface ไหนมีต้นทุนเท่าไร ใช้สำหรับการจัดลำดับ feature และการตัดสินใจว่าจะตัด feature ที่แพงออกหรือไม่

**ต่อ tenant** (`tenant_id`): ลูกค้ารายไหนทำกำไร ใช้สำหรับ unit economics, การกำหนดราคาตอนต่อสัญญา และเกณฑ์ของแต่ละ tier

ให้ instrument ทั้งสามมิติที่จุดเรียก API ตั้งแต่วันแรก การทำย้อนหลังแย่กว่าเสมอ

### Token สี่ชั้น

| ชั้น | ตัวอย่าง | สัดส่วนโดยทั่วไปของทั้งหมด |
|-------|---------|---------------------|
| Prompt | system + input ของผู้ใช้ | 40-60% |
| Tool | ผลลัพธ์ของ tool call ที่ส่งกลับเข้ามา | 20-40% (งานของ agent) |
| Memory | การสนทนาก่อนหน้า / เอกสารที่ดึงมา | 10-30% |
| Response | output ของโมเดล | 10-30% |

การรวมทั้งสี่ชั้นเป็นก้อนเดียวทำให้การ optimize มองไม่เห็นอะไร ให้แยกออกมาใน schema การระบุที่มาของคุณ

### Enforcement ladder

1. **Rate limit** ต่อ tenant 2-3 เท่าของ peak ที่คาดไว้ ตอบ 429 พร้อม `Retry-After` tenant จะรู้สึกติดขัด แต่จะไม่มีบิลที่ไม่คาดคิด

2. **Daily spend cap** ต่อ tenant 1.5-3 เท่าของเพดานตามสัญญา เมื่อถึงให้ tighten rate limit และแจ้ง customer-success

3. **Kill switch** เมื่อ spend z-score > 4 เทียบกับ baseline ของ tenant ระบบจะ auto-pause tenant ปลุก on-call และส่งต่อให้ ops และ CS

### รูปแบบการระบุที่มา

- **Tag-and-aggregate**: ประทับ metadata ลงใน header แล้วรวมทีหลัง ง่ายแต่หยาบ
- **Telemetry joiner**: join trace กับ billing ผ่าน trace ID แม่นยำที่สุด เป็นสิ่งที่ทีมที่โตแล้วทำกัน
- **Sampling + extrapolation**: สุ่มตัวอย่าง 5-10% แล้วคูณ ประหยัดค่าใช้จ่ายสำหรับการประมาณคร่าว ๆ แต่พลาดส่วนหาง
- **Model-based allocation**: ใช้ regression เพื่อหา cost driver สำหรับข้อมูลเก่าที่ไม่มี tag
- **Event-sourced**: เก็บค่าใช้จ่ายเป็น event ใน stream (Kafka / Kinesis) แบบเรียลไทม์
- **Real-time streaming**: dashboard อัปเดตภายในหนึ่งวินาที

### Cost per X คือหน่วยวัด

$/M tokens เป็นภาษาของผู้ขาย หน่วยวัดที่เป็นของ product คือ:

- cost per resolved support ticket
- cost per generated article
- cost per successful agent task
- cost per user-session-minute

ผูกค่าใช้จ่ายเข้ากับผลลัพธ์ของ product ไม่เช่นนั้นการ optimize จะไม่มีจุดยึด

### รูปร่างของ cost attribution trace

```
trace_id: abc123
  user_id: u_42
  tenant_id: t_7
  task_id: task_classify_doc
  route: model_haiku
  layers:
    prompt_tokens: 1800
    tool_tokens: 600
    memory_tokens: 400
    response_tokens: 150
  cost_usd: 0.0135
  cached_input: true
  batch: false
```

ส่ง event ทุกครั้งที่มีการเรียก เก็บไว้ใน data lake แล้วรวมตามแต่ละมิติ สิ่งนี้อยู่ใน observability stack ของ Phase 17 · 13

### ผลประหยัดแบบทบต้นจาก stack

Stack: cache + batch + route + gateway เมื่อใช้ครบทั้งสี่:
- Cache L2 (Phase 17 · 14): input ถูกลงประมาณ 10 เท่า
- Batch (Phase 17 · 15): ลด 50%
- Route ไปยังโมเดลราคาถูก (Phase 17 · 16): ลดต้นทุน 60%
- Gateway efficiency (Phase 17 · 19): redundancy + retries

กรณีดีที่สุดเมื่อซ้อนกันทั้งหมด: เหลือประมาณ 5-10% ของ baseline แบบไร้การ optimize ทีมส่วนใหญ่เปิดใช้งานแค่ 2-3 ตัวเลือก มีไม่กี่ทีมที่ใช้ครบทั้งสี่

### ตัวเลขที่ควรจำ

- มิติการระบุที่มา: ต่อผู้ใช้, ต่อ task, ต่อ tenant
- token สี่ชั้น: prompt, tool, memory, response
- Kill switch: spend z-score > 4
- หน่วยวัด: cost per resolved query ไม่ใช่ $/M tokens
- การ optimize แบบซ้อนกันเหลือได้ประมาณ 5-10% ของ baseline

```figure
i4-spend-ladder
```

## การใช้งาน (Use It)

`code/main.py` จำลองบริการ LLM แบบ multi-tenant ด้วย enforcement ladder สามระดับ ฉีด tenant ที่ใช้งานในทางที่ผิดเข้าไป และแสดงให้เห็นว่า kill switch ทำงาน

## การนำไปใช้งานจริง (Ship It)

บทเรียนนี้ผลิต `outputs/skill-finops-plan.md` จาก product และขนาดที่กำหนด จะออกแบบ schema การระบุที่มาและ enforcement ladder

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` kill switch ทำงานที่ z-score เท่าไร คุณเลือก threshold อย่างไร
2. ออกแบบ dashboard ค่าใช้จ่ายต่อ tenant และต่อ task คือ 5 มุมมองอะไรที่คุณสร้างเป็นอันดับแรก
3. tenant ที่ใหญ่ที่สุดของคุณมี unit economics ติดลบ เสนอการแทรกแซงสามข้อ เรียงตามผลกระทบต่อลูกค้า
4. คำนวณ cost per resolved ticket สำหรับ support product: 3M tokens/ticket, ประมาณ 800 tickets/วัน, input ทั้งหมดคิดที่อัตรา cached ของ GPT-5 คือ $0.125/M (ราคาเปิดตัวจาก list price ให้ตรวจสอบ rate card ปัจจุบัน)
5. โต้แย้งว่าการติด tag ย้อนหลังเคยใช้ได้จริงหรือไม่ เมื่อไรที่ยอมรับได้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Per-user attribution | "user-level cost" | `user_id` ประทับในทุกการเรียก |
| Per-task attribution | "feature cost" | `task_id` + `route` ระบุ product surface |
| Per-tenant attribution | "customer cost" | `tenant_id` ใช้ขับเคลื่อน unit economics |
| Four token layers | "cost layers" | prompt + tool + memory + response |
| Rate limit | "429 guard" | เพดานต่อ tenant ที่ gateway บังคับใช้ |
| Daily spend cap | "daily ceiling" | งบประมาณเฉพาะ tenant พร้อมการแจ้งเตือน |
| Kill switch | "auto-pause" | spend z-score > 4 ทำให้ระงับอัตโนมัติ |
| Cost per resolved | "product unit metric" | ต้นทุนที่ผูกกับผลลัพธ์ของ product ไม่ใช่ token |
| Telemetry joiner | "trace-to-billing" | รูปแบบการระบุที่มาที่แม่นยำที่สุด |
| Stacked optimization | "cache+batch+route+gateway" | ผลประหยัดที่ทบต้นลงเหลือประมาณ 5-10% ของ baseline |

## อ่านเพิ่มเติม (Further Reading)

- [FinOps Foundation — FinOps for AI Overview](https://www.finops.org/wg/finops-for-ai-overview/)
- [FinOps School — Cost per Unit 2026 Guide](https://finopsschool.com/blog/cost-per-unit/)
- [Digital Applied — LLM Agent Cost Attribution 2026](https://www.digitalapplied.com/blog/llm-agent-cost-attribution-guide-production-2026)
- [PointFive — Managed LLMs in Azure OpenAI](https://www.pointfive.co/blog/finops-for-ai-economics-of-managed-llms-in-azure-open-ai)
