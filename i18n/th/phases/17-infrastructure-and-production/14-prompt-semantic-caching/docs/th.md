# เศรษฐศาสตร์ของ Prompt Caching และ Semantic Caching (Prompt Caching and Semantic Caching Economics)

> **ข้อมูลราคา ณ เดือน 2026-04** ตัวเลขในส่วนนี้อ้างอิงจาก rate card ของผู้ให้บริการที่บันทึกไว้ ณ วันที่เผยแพร่บทเรียนนี้ ก่อนนำไปอ้างต่อ โปรดตรวจสอบกับเอกสารที่ลิงก์ไว้

> Caching ทำงานได้ 2 ระดับ L2 (ระดับผู้ให้บริการ) prompt/prefix caching นำ attention KV ของ prefix ที่ซ้ำกลับมาใช้ใหม่ เอกสาร prompt caching ของ Anthropic ระบุว่าลดค่าใช้จ่ายได้สูงสุด 90% และลด latency ได้ 85% สำหรับ prompt ที่ยาว สำหรับ Claude 3.5 Sonnet การอ่าน cache อยู่ที่ $0.30/M vs $3.00/M เทียบกับ input ปกติ โดยมี TTL 5 นาที และค่าเขียน cache เพิ่มเป็น 2 เท่าสำหรับตัวเลือก TTL 1 ชั่วโมง (docs.anthropic.com, 2026-04) Prompt caching ของ OpenAI ทำงานอัตโนมัติกับ prompt ที่มีความยาว ≥1024 tokens และคิดราคา cached input ถูกกว่า input ปกติประมาณ 90% (platform.openai.com, 2026-04) โดยอัตราที่แน่นอนของแต่ละโมเดลขึ้นอยู่กับ rate card ณ เวลานั้น L1 (ระดับแอป) semantic caching ข้าม LLM ไปเลยเมื่อ embedding มีความคล้ายกันสูง ตัวเลข "ความแม่นยำ 95%" ที่ผู้ให้บริการระบุหมายถึงความถูกต้องของการ match ไม่ใช่ hit rate โดย hit rate ที่รายงานจาก production อยู่ระหว่าง 10% (open-ended chat) ถึง 70% (structured FAQ) และ voice agent ที่ใช้ชุด prompt คงที่รายงานอยู่ที่ 50-80% ทั้งสองผู้ให้บริการไม่ได้เผยแพร่ baseline อย่างเป็นทางการ จึงควรมองค่าเหล่านี้เป็นข้อมูลจากชุมชน ไม่ใช่การรับประกัน ข้อควรระวังตอนใช้งานจริงคือ การทำงานแบบขนานทำให้ caching ใช้ไม่ได้ผล (N requests ที่ยิงออกไปก่อนที่ cache write แรกจะเสร็จ อาจทำให้ค่าใช้จ่ายสูงขึ้นหลายเท่า) และ dynamic content ภายใน prefix ทำให้ cache hit เกิดขึ้นไม่ได้เลย ProjectDiscovery รายงานว่าเพิ่ม hit rate จาก 7% เป็น 74% (2025-11) ด้วยการย้าย dynamic text ออกจาก prefix ที่ cache ได้

**Type:** Learn
**Languages:** Python (stdlib, toy two-layer cache simulator)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 17 · 06 (SGLang RadixAttention)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง L2 prompt/prefix caching (การนำ KV กลับมาใช้ที่ผู้ให้บริการ) กับ L1 semantic caching (การข้าม LLM เมื่อ prompt คล้ายกัน)
- อธิบายการ mark แบบ explicit ด้วย `cache_control` ของ Anthropic และตัวเลือก TTL สองแบบ (5 นาที กับ 1 ชั่วโมง) พร้อมตัวคูณราคาของแต่ละแบบ
- คำนวณการประหยัดค่าใช้จ่ายรายเดือนที่คาดว่าจะได้ จาก hit rate, สัดส่วนของ prompt กับ response และราคา token
- ระบุ anti-pattern ด้านการทำงานแบบขนานที่ทำให้บิลพุ่ง 5-10 เท่า และ anti-pattern ด้าน dynamic content ที่ทำให้ hit rate ตกลงจนเหลือแทบศูนย์

## ปัญหา (The Problem)

คุณเพิ่ม prompt caching เข้าไปใน RAG service ของคุณ แต่บิลยังคงเท่าเดิม เมื่อวัด hit rate จะพบว่าอยู่ที่ 7% prompt ของคุณดูเหมือนคงที่ แต่จริงๆ ไม่ใช่ เพราะ system prompt มีวันที่ปัจจุบันที่แสดงถึงระดับนาที มี request ID และมีการสลับลำดับตัวอย่างแบบสุ่มเพื่อความหลากหลาย ผลคือทุก request เขียน cache entry ใหม่ และอ่านได้ 0 ครั้ง

อีกกรณีหนึ่ง agent ของคุณเรียก tool 10 ตัวแบบขนานต่อคำถามหนึ่งข้อ ทั้งสิบ request ไปถึงผู้ให้บริการก่อนที่ cache write แรกจะเสร็จ ผลคือเขียน 10 ครั้ง อ่าน 0 ครั้ง บิลของคุณจึงสูงกว่าที่ควรเป็นถ้ามี caching ถึง 5-10 เท่า

Caching เป็นโปรโตคอล ไม่ใช่แค่ flag ที่เปิดปิดได้ มี 2 ระดับ และแต่ละระดับมีรูปแบบความล้มเหลวที่ต่างกัน

## แนวคิด (The Concept)

### L2 — prompt/prefix caching ระดับผู้ให้บริการ

ผู้ให้บริการเก็บ attention KV ของ prefix ที่ cache ได้ และนำกลับมาใช้ซ้ำในคำขอถัดไปที่ prefix ตรงกัน คุณจ่ายค่า write ครั้งเดียว ส่วนการอ่านแทบไม่มีค่าใช้จ่าย

**Anthropic (ซีรีส์ Claude 3.5 / 3.7 / 4)**: ใส่ marker แบบ explicit `cache_control` ในคำขอ คุณระบุเองว่าบล็อกใดสามารถ cache ได้ TTL มี 2 แบบ: 5 นาที (ค่า write เป็น 1.25 เท่าของราคาปกติ) หรือ 1 ชั่วโมง (ค่า write เป็น 2 เท่าของราคาปกติ) การอ่าน cache: $0.30/M on Claude 3.5 Sonnet vs $3.00/M เทียบกับ input ปกติ ถูกกว่า 10 เท่า (docs.anthropic.com, ณ 2026-04) อัตราราคาแตกต่างกันตามโมเดล (Opus/Haiku มีการประกาศแยก) ควรตรวจสอบกับหน้าราคาล่าสุดเสมอ

**OpenAI**: caching อัตโนมัติสำหรับ prompt ≥1024 tokens (platform.openai.com, 2026-04) ไม่มี flag แบบ explicit cached input ถูกกว่า input ปกติประมาณ 10 เท่าตาม rate card ของ gpt-4o/gpt-5 ปัจจุบัน ทั้งเอกสารและ release notes ไม่ได้เผยแพร่ baseline ของ hit rate อย่างเป็นทางการ รายงานจากชุมชนระบุว่าอยู่ราว 30–60% เมื่อออกแบบ prompt อย่างระมัดระวัง ให้ใช้ `usage.cached_tokens` เพื่อวัดค่าของระบบคุณเอง

**Google (Gemini)**: context caching ผ่าน API แบบ explicit เมื่อ context ยาวถึง 1M tokens การใช้ caching ยิ่งคุ้มค่ามากขึ้น

**Self-hosted (vLLM, SGLang)**: Phase 17 · 06 ครอบคลุม RadixAttention ซึ่งเป็นรูปแบบเดียวกันแต่รันบน compute ของคุณเอง

### L1 — semantic caching ระดับแอป

ก่อนเรียก LLM ให้ hash prompt แล้ว embed จากนั้นค้นหา request ที่ cache ไว้และคล้ายกัน (cosine similarity เกิน threshold ซึ่งโดยทั่วไปคือ 0.95 ขึ้นไป) ถ้า hit ให้คืน response ที่ cache ไว้ ถ้า miss ให้เรียก LLM แล้ว cache ผลลัพธ์

Open-source: Redis Vector Similarity, GPTCache, Qdrant เชิงพาณิชย์: Portkey Cache, Helicone Cache

ตัวเลขความแม่นยำที่ผู้ให้บริการอ้างถึง หมายถึงความถี่ที่ response ที่ cache ไว้ที่ได้กลับมาเหมาะสมทางความหมาย ไม่ใช่ความถี่ที่คุณ hit ค่า hit rate จาก production:

- Open-ended chat: 10-15%.
- FAQ / support แบบมีโครงสร้าง: 40-70%
- คำถามเกี่ยวกับโค้ด: 20-30% (ความต่างเพียงเล็กน้อยก็ทำให้ hit ไม่เกิดขึ้น)
- Voice agent ที่ใช้ prompt ซ้ำ: 50-80% (ใช้ชุด voice normalization ที่คงที่)

### Anti-pattern ของการทำงานแบบขนาน

Agent ของคุณเรียก tool 10 ตัวแบบขนาน ทั้ง 10 ตัวมี system prompt ขนาด 4K tokens เดียวกัน cache write ของ Anthropic ทำงานต่อ request ดังนั้น cache write แรกจะเสร็จราว 300 ms หลังจากที่ผู้ให้บริการเห็น prompt request ที่ 2-10 มาถึงในช่วงเวลาเดียวกันและแต่ละตัวเจอ cache miss คุณจ่ายค่า write premium 10 ครั้ง และไม่ได้ส่วนลดจากการอ่านเลยสักครั้ง

วิธีแก้: ทำ batch แบบ sequential-first คือส่ง request 1 เดี่ยวๆ ก่อน แล้วค่อยยิง request 2-10 เมื่อ cache ของ request 1 ถูกสร้างแล้ว วิธีนี้เพิ่ม 300 ms ให้กับ tool call แรก แต่หลีกเลี่ยงการที่บิลพุ่ง 5-10 เท่าได้

### Anti-pattern ของ dynamic content

System prompt ของคุณหน้าตาประมาณนี้:

```
You are a helpful assistant. The current time is 14:32:17.
User ID: abc123. Today is Tuesday...
```

ทุก request เป็นเอกลักษณ์ของตัวเอง ทุก request เขียน cache และ hit เป็นศูนย์

วิธีแก้: ย้ายทุกอย่างที่คงที่จริงๆ ไปไว้ใน prefix ที่ cache ได้ แล้วต่อ dynamic content ไว้หลัง cache boundary:

```
[cacheable]
You are a helpful assistant. [rules, examples, instructions]
[/cacheable]
[dynamic, not cached]
Current time: 14:32:17. User: abc123.
```

ProjectDiscovery ใช้วิธีนี้เพิ่ม cache hit rate จาก 7% เป็น 74% และเผยแพร่โครงสร้างของวิธีการนี้ด้วย

### ใช้ batch ร่วมกับ cache สำหรับงานข้ามคืน

Batch API (Phase 17 · 15) ให้ส่วนลด 50% โดยใช้เวลาประมวลผล 24 ชั่วโมง เมื่อใช้ cached input ร่วมด้วย จะได้ประมาณ 10 เท่าเพิ่มเติมจากส่วนลดนั้น งาน classification, labeling และการสร้างรายงานที่รันข้ามคืนเมื่อซ้อนกันทั้งสองวิธีแล้ว ค่าใช้จ่ายอาจลดลงเหลือประมาณ 10% ของต้นทุนแบบ synchronous ที่ไม่ใช้ cache

### ตัวเลขที่ควรจำ

ราคาที่ระบุไว้บันทึกเมื่อ 2026-04 จากเอกสารของผู้ให้บริการที่ลิงก์ไว้ และมีการเปลี่ยนแปลงทุกๆ สองสามเดือน โปรดตรวจสอบอีกครั้งก่อนนำไปใช้

- การอ่าน cache ของ Anthropic: $0.30/M บน Claude 3.5 Sonnet ถูกกว่า fresh input ประมาณ 10 เท่า (docs.anthropic.com)
- ค่า write premium ของ Anthropic: 1.25 เท่า (TTL 5 นาที) หรือ 2 เท่า (TTL 1 ชั่วโมง)
- OpenAI auto-cache: ใช้กับ prompt ≥1024 tokens โดยราคา cached input อยู่ประมาณ 10% ของ fresh input ตาม rate card ปัจจุบัน (platform.openai.com)
- Semantic cache hit rate (รายงานจากชุมชน): ประมาณ 10% สำหรับ open chat; สูงสุดประมาณ 70% สำหรับ FAQ แบบมีโครงสร้าง; 50-80% สำหรับ voice agent ที่ใช้ชุด prompt คงที่ ไม่ใช่ baseline ที่ผู้ให้บริการระบุไว้เป็นทางการ
- ProjectDiscovery: 7% → 74% hit rate จากการย้าย dynamic ออกจาก prefix (project blog, 2025-11)
- Anti-pattern ของการทำงานแบบขนาน: รายงานทั่วไประบุว่าบิลพุ่ง 5–10 เท่า เมื่อ N parallel requests พลาด cache write แรก

```figure
semantic-cache-hit
```

## ลงมือใช้งาน (Use It)

`code/main.py` จำลอง L1 + L2 caching บน workload แบบผสม รายงาน hit rate และบิล และแสดงต้นทุนส่วนเกินจากการทำงานแบบขนาน

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-cache-auditor.md` เมื่อได้ prompt template และ traffic มา เครื่องมือจะตรวจสอบความสามารถในการ cache และแนะนำการปรับโครงสร้างใหม่

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สลับ flag ของการทำงานแบบขนาน บิลเปลี่ยนไปเท่าไร
2. System prompt ของคุณมีวันที่อยู่ ให้ย้ายออก แล้วแสดงการคำนวณ hit rate ก่อนและหลังการเปลี่ยนแปลง
3. คำนวณจุดคุ้มทุนระหว่าง TTL 1 ชั่วโมง (write 2 เท่า) กับ TTL 5 นาที (write 1.25 เท่า) โดยใช้ request arrival rate ของคุณ
4. Semantic cache ที่ threshold 0.95 มี hit 20% ที่ 0.85 มี hit 50% แต่คุณเจอ cached response ที่ไม่ถูกต้อง เลือก threshold ที่เหมาะสมและอธิบายเหตุผล
5. คุณ batch sub-query แบบขนาน 10 รายการต่อคำถามของผู้ใช้หนึ่งข้อ เขียนใหม่ให้เหมาะกับ caching โดยไม่เพิ่ม end-to-end latency

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| L2 prompt cache | "prefix cache" | ผู้ให้บริการเก็บ KV ของ prefix ที่ซ้ำกัน |
| `cache_control` | "Anthropic cache marker" | attribute แบบ explicit ที่ใช้ระบุบล็อกที่ cache ได้ |
| Cache write premium | "write tax" | ค่าใช้จ่ายเพิ่มเมื่อ miss ครั้งแรกแล้วต้องเขียนลง cache (1.25 เท่า หรือ 2 เท่า) |
| L1 semantic cache | "embedding cache" | การ hash และ embed ระดับแอปก่อนเรียก LLM |
| GPTCache | "LLM caching lib" | library L1 cache แบบ OSS ที่ได้รับความนิยม |
| Cache hit rate | "hits / total" | สัดส่วนของ request ที่ได้รับการตอบจาก cache |
| Parallelization anti-pattern | "the N-write trap" | N parallel requests miss cache N ครั้ง |
| Dynamic content trap | "the time-in-prompt trap" | dynamic bytes ใน prefix ทำให้ hit rate หายไป |
| RadixAttention | "intra-replica cache" | การ implement prefix-cache ของ SGLang |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic Prompt Caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — ความหมายอย่างเป็นทางการของ `cache_control` และ TTL
- [OpenAI Prompt Caching](https://platform.openai.com/docs/guides/prompt-caching) — พฤติกรรมการ caching อัตโนมัติและเงื่อนไขการเข้าเกณฑ์
- [TianPan — Semantic Caching สำหรับ LLMs ใน Production](https://tianpan.co/blog/2026-04-10-semantic-caching-llm-production)
- [ProjectDiscovery — ลดค่าใช้จ่าย LLM 59% ด้วย Prompt Caching](https://projectdiscovery.io/blog/how-we-cut-llm-cost-with-prompt-caching)
- [DigitalOcean / Anthropic — Prompt Caching](https://www.digitalocean.com/blog/prompt-caching-with-digital-ocean)
