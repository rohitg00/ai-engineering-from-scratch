# Prefix-Cache Serving — RadixAttention และการใช้ KV ซ้ำ (Prefix-Cache Serving — RadixAttention and KV Reuse)

> ให้มองว่า KV cache เป็นทรัพยากรชั้นหนึ่งที่นำกลับมาใช้ซ้ำได้ ซึ่งเก็บอยู่ใน radix tree และการจัดตารางงานก็เปลี่ยนตามไปด้วย แทนที่จะใช้ FCFS (first-come, first-served) ซึ่งเป็นนโยบายเริ่มต้นของ vLLM ตัวจัดตารางงานที่รับรู้ cache จะให้ความสำคัญกับ request ที่มี prefix ร่วมกันยาวกว่า ซึ่งก็คือการท่อง radix tree แบบ depth-first เพื่อให้ branch ที่ถูกใช้บ่อยยังคงค้างอยู่ใน HBM SGLang คือ engine ที่สร้าง serving รอบแนวคิดนี้ แม้ว่านโยบายเริ่มต้นที่มาพร้อมกับมันจะเป็น `fcfs` และการจัดตารางตาม longest-prefix ต้องใช้ `--schedule-policy lpm` (ตรวจสอบกับ SGLang v1.0.0 เมื่อเดือนธันวาคม 2026) งานวิจัยของ SGLang รายงานว่าให้ throughput สูงขึ้นสูงสุด 6.4 เท่า เมื่อเทียบกับระบบ baseline ปี 2023 ในงาน benchmark ของมัน โดยมี cache hit rate ตั้งแต่ 50% ถึง 99% เอกสารของ SGLang ระบุว่ามันทำงานบน GPU มากกว่า 400,000 ตัว ข้อควรระวังคือผลประโยชน์นี้จะหายไปเมื่อการเรียงลำดับ prefix ไม่สม่ำเสมอ การเรียงลำดับจึงเป็นตัวแปรที่วิศวกรควบคุมได้

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy radix-tree cache + cache-aware scheduler)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 14 (Agentic RAG)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- วาดไดอะแกรมของ RadixAttention: prefix ถูกเก็บใน radix tree อย่างไร และ KV block ถูกแชร์ระหว่าง sequence ที่มีจุดเริ่มต้นจาก branch เดียวกันอย่างไร
- อธิบายการจัดตารางงานที่รับรู้ cache และเหตุผลที่ FCFS ใช้ไม่ได้กับ traffic ที่มี prefix เป็นจำนวนมาก
- คำนวณ speedup ที่คาดไว้สำหรับ workload หนึ่ง จาก cache hit rate ของ prefix และการกระจายตัวของความยาว prompt
- ระบุวินัยในการเรียงลำดับ prompt ที่ทำให้ตัวเลข 6.4 เท่าเป็นจริง เทียบกับการเสียโอกาสที่จะได้ประโยชน์

## ปัญหา (The Problem)

serving engine ที่ไม่มี prefix cache จะมองว่า prompt ของแต่ละ request เป็นสิ่งที่อ่านข้างในไม่ได้ แม้ว่า RAG request 5,000 รายการจะขึ้นต้นด้วย system prompt 2,000 token เดียวกันและ retrieval preamble เดียวกัน engine ก็ยัง prefill prefix 2,000 token นั้น 5,000 ครั้ง GPU ทำงานซ้ำเดิมไปเรื่อย ๆ นี่คือสถานะของ open-source serving ตอนที่ SGLang ถูกเผยแพร่ในปี 2023 vLLM มี Automatic Prefix Caching ตั้งแต่ v0.4.0 (มีนาคม 2024) และ vLLM ปัจจุบันเปิดใช้งานฟีเจอร์นี้เป็นค่าเริ่มต้นสำหรับโมเดลที่รองรับ

ข้อสังเกตคือ prompt ในงาน agentic และ RAG เกือบทุกครั้งมี prefix ยาวที่ใช้ร่วมกัน ได้แก่ system prompt, tool schema, few-shot example, header ของ retrieval และประวัติการสนทนา ทั้งหมดนี้ซ้ำกันข้าม request ถ้าเก็บ KV cache ของ prefix นั้นไว้ครั้งเดียวแล้วนำกลับมาใช้ซ้ำ ก็ไม่ต้อง prefill มันอีก

RadixAttention ทำสิ่งนี้ตรง ๆ โดย token จะถูกทำดัชนีใน radix tree แต่ละ node เป็นเจ้าของ KV block สำหรับลำดับ token บนเส้นทางจาก root มาถึง node นั้น request ใหม่จะเดินไปตามต้นไม้ node ใดที่ token ตรงกันจะใช้ KV block ของ node นั้นซ้ำ ต้นทุน prefill จึงขึ้นอยู่กับ suffix "ใหม่" เท่านั้น ไม่ได้ขึ้นกับ prompt ทั้งหมด

ความท้าทายอยู่ที่การจัดตารางงาน ถ้า request สองรายการใช้ prefix 2,000 token ร่วมกัน และรายการที่สามใช้ prefix เดียวกันแค่ 200 token คุณต้องการให้ serve สองรายการแรกไปพร้อมกัน เพื่อให้ prefix ยาวอยู่ใน HBM ต่อไป FCFS ทำตรงกันข้าม มันจะ serve รายการที่มาก่อน ซึ่งอาจทำให้ branch ที่ใช้บ่อยถูกขับออกก่อนที่ request ที่มี prefix ยาวรายการถัดไปจะเข้ามาใช้

## แนวคิด (The Concept)

### radix tree ในฐานะดัชนี KV

radix tree (compact trie) เก็บลำดับ token แต่ละ node เป็นเจ้าของช่วง token และ KV block ที่คำนวณไว้สำหรับช่วงนั้น node ลูกจะต่อลำดับออกไปด้วย token หนึ่งตัวหรือมากกว่า

```
root
 |- "You are a helpful assistant..."  (2,000 tokens, 124 KV blocks)
      |- "Context: <doc A>..."        (500 tokens, 31 blocks)
           |- "Question: Alice..."    (80 tokens, 5 blocks)
           |- "Question: Bob..."      (95 tokens, 6 blocks)
      |- "Context: <doc B>..."        (520 tokens, 33 blocks)
```

request ใหม่เข้ามาพร้อม system prompt + "Context: <doc A>" + "Question: Carol" scheduler จะเดินไปดู prefix ของ system ตรงกัน (นำ 124 block กลับมาใช้) จากนั้น branch ของ doc A ตรงกัน (นำ 31 block กลับมาใช้) แล้วจึงจัดสรร block ใหม่เฉพาะสำหรับ "Question: Carol" (4 block) ต้นทุน prefill คือ 4 block ของ token ใหม่ ถ้าไม่มี tree จะเป็น 160 block ประหยัด prefill ได้ราว 40 เท่า

### การจัดตารางงานที่รับรู้ cache

การนำ cache ที่ผูกกับ radix tree กลับมาใช้ซ้ำจะไร้ประโยชน์ ถ้า cache มีการเปลี่ยนแปลงเข้าออกตลอดเวลา มีสองนโยบายหลัก

1. **Depth-first dispatch** เมื่อเลือก request ถัดไปจากคิว ให้เลือก request ที่อยู่บน branch เดียวกับชุดที่กำลังรันอยู่ วิธีนี้ทำให้ branch ที่ใช้บ่อยยังคงถูกยึดไว้
2. **LRU ระดับ branch ไม่ใช่ระดับ block** ขับ branch ทั้งเส้นออก (เริ่มจาก leaf ที่ถูกใช้น้อยที่สุด) แทนที่จะขับ block ทีละตัว เพื่อให้รูปร่างของ cache สอดคล้องกับรูปร่างของ radix tree

FCFS ละเมิดทั้งสองนโยบาย request ที่ใช้ร่วม 2,000 token ต้องรอหลัง request ที่ใช้ร่วมแค่ 50 token แล้ว branch 2,000 token ก็ถูกขับออกเพื่อให้พื้นที่กับ branch 50 token

### ตัวเลข benchmark ที่ควรจำ

ตัวเลขทั้งหมดยกเว้นตัวสุดท้ายมาจากงานวิจัยของ SGLang (arXiv:2312.07104) ซึ่งวัดเทียบกับระบบ baseline ปี 2023

- throughput สูงขึ้นสูงสุด 6.4 เท่า ในงานทั้งหมดของงานวิจัย ได้แก่ agent control, logical reasoning, few-shot benchmark, JSON decoding, RAG pipeline และ multi-turn chat
- cache hit rate ใน benchmark เหล่านั้นอยู่ที่ 50% ถึง 99% การจัดตารางงานที่รับรู้ cache ได้ 96% ของ hit rate ที่เหมาะที่สุดโดยเฉลี่ย
- ให้บริการ Chatbot Arena เป็นเวลาหนึ่งเดือน ได้ hit rate 52.4% สำหรับ LLaVA-NeXT-34B และ 74.1% สำหรับ Vicuna-33B ซึ่งลด first-token latency ของ Vicuna-33B ลง 1.7 เท่าโดยเฉลี่ย
- สำหรับ vLLM ปัจจุบันไม่มีตัวเลขจากแหล่งต้นฉบับให้จดจำ ทั้งสอง engine แคช prefix ได้แล้วในตอนนี้ ดังนั้นให้วัดจาก traffic ของคุณเอง
- มี GPU มากกว่า 400,000 ตัวที่รัน SGLang ตามเอกสารของมัน (อ่านเมื่อเดือนธันวาคม 2026)

### ข้อควรระวังเรื่องการเรียงลำดับ

ประโยชน์ขนาดนั้นขึ้นอยู่กับการเรียงลำดับ prompt template ที่สม่ำเสมอ ถ้า client ของคุณสร้าง prompt เป็น `[system, tools, context, history, question]` ในบาง request และเป็น `[system, context, tools, history, question]` ในบาง request tree จะหา prefix ที่ใช้ร่วมกันไม่เจอ สิ่งที่มนุษย์เห็นว่าเป็น prefix เดียวกัน สำหรับ radix tree คือสองลำดับที่ต่างกันโดยสิ้นเชิง

ตัวแปรที่วิศวกรควบคุมได้: prompt template ของคุณคือ cache key ให้ตรึงลำดับไว้ ใส่สิ่งที่ไม่เปลี่ยนแปลง (system, tools, schemas) ไว้ก่อน ตามด้วย retrieval context และวางคำถามของผู้ใช้ไว้ท้ายสุด อย่าแทรกเนื้อหาที่เปลี่ยนแปลงตามพลวัตเข้าไปใน prefix

ผลการทดลองของงานวิจัย (ablation) แสดงให้เห็นว่าทำไมเรื่องนี้จึงสำคัญ hit rate ของ cache ที่สูงขึ้นทำให้ batch size ใหญ่ขึ้น throughput สูงขึ้น และ latency ต่ำลง (รูปที่ 8)

มีกรณีศึกษาหนึ่งที่รายงานไว้ ProjectDiscovery เขียนว่าการย้ายเนื้อหาที่เปลี่ยนแปลงออกจาก prefix ที่แคชได้ ทำให้ deployment ของพวกเขาเพิ่ม cache hit rate จาก 7% เป็น 74% ด้วยการเปลี่ยนแปลงเพียงครั้งเดียว นี่คือตัวเลขของบริษัทเองสำหรับ traffic ของตัวเอง ไม่ใช่ผลการวัดที่ทำในคอร์สนี้

### RadixAttention ชนะและแพ้ตรงไหน

ชนะ:
- RAG (retrieval preamble เดียวกัน คำถามที่เปลี่ยนไป)
- Agent (tool schema เดียวกัน query ที่เปลี่ยนไป)
- Chat ที่มี system prompt ยาว
- workload แบบ voice / vision ที่มี preamble ซ้ำกัน

แพ้ (ไม่มี prefix ที่ใช้ร่วมกันให้นำกลับมาใช้):
- การ generate แบบ single-shot ด้วย prompt ที่ไม่ซ้ำกัน (code completion, open-ended chat ที่ไม่มี system prompt)
- prompt แบบไดนามิกที่ทุก request แทรกเนื้อหาที่ไม่ซ้ำเข้าไปใน prefix

### ทำไมนี่จึงเป็นปัญหาของ scheduler ไม่ใช่แค่ปัญหาของ kernel

คุณสามารถ implement การใช้ KV ซ้ำเป็นเทคนิคระดับ kernel ได้ ข้อค้นพบของ SGLang คือการนำกลับมาใช้จะคุ้มค่าก็ต่อเมื่อ scheduler ทำให้ branch ที่ใช้บ่อยยังค้างอยู่ นโยบาย "ใช้ซ้ำถ้ามีอยู่" แบบง่าย ๆ จะทำให้ cache เปลี่ยนแปลงตลอดเวลาภายใต้ load ที่ผสมกัน scheduler ที่ทำดัชนีด้วย radix tree คือสิ่งที่เปลี่ยนเทคนิค kernel ให้กลายเป็นประโยชน์ในระบบ production

### ความสัมพันธ์กับ vLLM

สองระบบนี้ไม่ได้แข่งขันกันแบบเคร่งครัด และทั้งคู่แคช prefix vLLM เพิ่ม Automatic Prefix Caching ใน v0.4.0 (มีนาคม 2024) ภายใต้ `--enable-prefix-caching` และในปัจจุบันมันเปิดใช้งานเป็นค่าเริ่มต้นสำหรับโมเดลที่รองรับ (ตรวจสอบกับ v0.34.0 เมื่อเดือนพฤศจิกายน 2026; `--no-enable-prefix-caching` จะปิดมัน) การออกแบบของทั้งสองต่างกัน vLLM hash KV block แต่ละตัวพร้อมกับทุกอย่างที่อยู่ก่อนหน้า และนำ run ของ full block ที่ยาวที่สุดตอนต้น prompt กลับมาใช้ ส่วน scheduler เริ่มต้นของมันคือ first-come, first-served ส่วน SGLang ทำดัชนี cache เป็น radix tree นโยบายเริ่มต้นของมันคือ `--schedule-policy` ซึ่งก็คือ `fcfs` (ตรวจสอบกับ v1.0.0 เมื่อเดือนธันวาคม 2026); `--schedule-policy lpm` จัดตารางงานตาม longest shared prefix สำหรับ workload ที่ถูกครอบงำด้วยการใช้ prefix ซ้ำ ให้ลองใช้ SGLang กับ `--schedule-policy lpm` ก่อน สำหรับ serving ทั่วไปที่ไม่มีรูปแบบ prefix ชัดเจน vLLM มักเป็นค่าเริ่มต้นที่ใช้กัน ให้วัดทั้งสองระบบด้วย traffic ของคุณเอง

```figure
roofline
```

## ลงมือใช้ (Use It)

`code/main.py` implement radix-tree KV cache แบบจำลอง พร้อม scheduler สองนโยบาย ได้แก่ FCFS และ cache-aware มันรัน workload เดียวกันผ่านทั้งสองนโยบาย และรายงาน prefix-cache hit rate กับผลต่างของ throughput จากนั้นรัน workload "ที่สลับลำดับ" เพื่อแสดงให้เห็นว่าประโยชน์หายไป

[Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?workload=shared&shared=4096) machine แสดง radix cache บนการรันจริงบน L4 มีสี่กลุ่ม แต่ละกลุ่มมี system prompt 4,096 token ของตัวเอง request แรกของแต่ละกลุ่มจะคำนวณ prompt ของมัน ตราบใดที่ prompt นั้นยังอยู่ใน cache request ถัดมาของกลุ่มจะคำนวณเฉพาะคำถาม 128 token ปิด radix cache เพื่อดูว่า first token ค่ามัธยฐานเปลี่ยนจาก 479 ms เป็น 14,706 ms

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-radix-scheduler-advisor.md` เมื่อได้รับคำอธิบาย workload (รูปแบบของ prompt template, รูปแบบการ retrieval, จำนวน tenant ที่ทำงานพร้อมกัน) มันจะสร้างข้อกำหนดการเรียงลำดับ prompt และคำตัดสินว่าควรนำ SGLang มาใช้หรือไม่

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เปรียบเทียบ FCFS และ cache-aware บน workload เดียวกัน ผลต่างมาจากไหน ได้แก่การประหยัด prefill, การประหยัด decode หรือ queue delay
2. แก้ไข workload ให้ prompt สลับลำดับของ `[system, tools, context]` แบบสุ่ม รันใหม่ hit rate เปลี่ยนไปอย่างไร และทำไม
3. คำนวณต้นทุน HBM ของการคงไว้ซึ่ง system prompt 2,000 token ในรูปของ radix branch หนึ่งเส้นบน Llama 3.1 8B เทียบกับต้นทุนของ batch 16 sequence ที่ไม่ใช้ prefix ร่วมกัน
4. อ่านงานวิจัย RadixAttention ของ SGLang อธิบายในสามประโยคว่าทำไม LRU eviction แบบรูปร่างต้นไม้จึงดีกว่า LRU แบบรูปร่าง block ภายใต้ load ที่มี prefix เป็นจำนวนมาก
5. ลูกค้ารายหนึ่งรายงานว่า cache hit rate อยู่ที่แค่ 8% ระบุสามสาเหตุที่เป็นไปได้ และการวินิจฉัยที่คุณจะรันสำหรับแต่ละสาเหตุ
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| RadixAttention | "ตัวที่เป็นของ SGLang" | KV cache ที่จัดทำดัชนีเป็น radix tree เพื่อให้ prefix ที่ใช้ร่วมกันนำ block กลับมาใช้ซ้ำได้ |
| Radix tree | "trie แบบกระชับ" | Tree ที่แต่ละโหนดดูแลช่วงของ token และ KV block ของตัวเอง |
| Cache-aware scheduler | "เลือก hot branch ก่อน" | Scheduler ที่ให้ความสำคัญกับ request ที่ใช้ branch ที่อยู่ในแคชอยู่แล้ว |
| Prefix-cache hit rate | "prompt ส่วนไหนได้มาฟรีบ้าง" | สัดส่วนของ prompt token ที่ดึงมาจาก KV block ที่นำกลับมาใช้ซ้ำได้ |
| FCFS | "มาก่อนได้ก่อน" | การจัดตารางแบบเริ่มต้นที่ทำลาย prefix locality |
| Branch-level LRU | "ลบโหนดปลาย" | นโยบายการลบที่ออกแบบให้เข้ากับโครงสร้างของ radix tree |
| Prompt template ordering | "คีย์ของแคช" | ลำดับของส่วนประกอบใน prompt เป็นตัวกำหนดว่า tree จะใช้ร่วมกันได้แค่ไหน |
| System prompt pinning | "prefix ที่อยู่ในแคชถาวร" | ตรึงส่วน system prompt ที่ไม่เปลี่ยนแปลงไว้ เพื่อไม่ให้ถูกลบออกซ้ำ ๆ |

## อ่านเพิ่มเติม (Further Reading)

- [SGLang GitHub](https://github.com/sgl-project/sglang) — ซอร์สโค้ดและเอกสาร
- [SGLang documentation](https://sgl-project.github.io/) — รายละเอียดของ RadixAttention และการจัดตาราง
- [SGLang paper — Efficiently Programming Large Language Models (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) — เอกสารอ้างอิงด้านการออกแบบ
- [LMSYS blog — SGLang with RadixAttention](https://www.lmsys.org/blog/2024-01-17-sglang/) — ตัวเลข benchmark และเหตุผลเบื้องหลังตัวจัดตาราง
- [vLLM — Automatic Prefix Caching](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/) — การ implement แบบ hash ของ vLLM (hash หนึ่งค่าต่อ KV block ที่เชื่อมกับ prefix ของมัน) สำหรับเปรียบเทียบ
