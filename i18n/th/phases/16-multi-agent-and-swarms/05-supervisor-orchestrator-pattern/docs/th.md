# รูปแบบ Supervisor / Orchestrator-Worker (Supervisor / Orchestrator-Worker Pattern)

> lead agent ตัวเดียววางแผนและมอบหมายงาน ส่วน worker ที่เชี่ยวชาญเฉพาะด้านจะทำงานแบบขนานใน context ของตัวเอง แล้วรายงานผลกลับ นี่คือรูปแบบเบื้องหลังระบบ Research ของ Anthropic (Claude Opus 4 เป็น lead, Sonnet 4 เป็น subagent) ซึ่งวัดผลได้ดีกว่า Opus 4 แบบ single-agent อยู่ +90.2% ใน internal research evals บทความด้านวิศวกรรมของ Anthropic รายงานว่า 80% ของความแปรปรวนบน BrowseComp อธิบายได้ด้วยการใช้ token เพียงอย่างเดียว multi-agent ชนะส่วนใหญ่เพราะ subagent แต่ละตัวได้ context window ใหม่ บทเรียนนี้สร้างรูปแบบ supervisor จาก primitive พื้นฐาน และสรุปบทเรียนด้านวิศวกรรมปี 2026 จากการ deploy จริงใน production

**Type:** Learn + Build
**Languages:** Python (stdlib, `threading`), TypeScript
**Prerequisites:** Phase 16 · 04 (Primitive Model)
**Time:** ~75 minutes

## ปัญหา (Problem)

งานวิจัยเป็นตัวอย่างงานคลาสสิกที่ระบบ single-agent ทำไม่สำเร็จ สมมติคุณถามว่า "ระหว่างปี 2023 ถึง 2026 ระบบ multi-agent เปลี่ยนไปอย่างไรบ้าง?" single agent จะอ่านเปเปอร์ห้าฉบับทีละฉบับ ใช้ context ไปครึ่งหนึ่งกับเนื้อหาของเปเปอร์เหล่านั้น แล้วต้องมาให้เหตุผลรวมทั้งหมดพร้อมกัน พอถึงฉบับที่ห้าก็ลืมฉบับแรกไปแล้ว และไม่สามารถทำงานแบบขนานได้

รูปแบบ supervisor แก้ปัญหานี้ได้ lead agent ตัวเดียววางแผนการค้นหา มอบหมายแต่ละคำถามย่อยให้ worker แล้วสังเคราะห์ผลลัพธ์ worker แต่ละตัวได้ window ขนาด 200k token ของตัวเองสำหรับคำถามแคบๆ หนึ่งข้อ lead ไม่เคยเห็นเปเปอร์ต้นฉบับเลย เห็นเพียงสรุปจาก worker

ระบบ Research บน production ของ Anthropic รายงานผล +90.2% ใน internal research evals เทียบกับ Opus 4 ตัวเดียว บทความเดียวกันระบุว่า 80% ของความแปรปรวนบน BrowseComp อธิบายได้ด้วย *การใช้ token เพียงอย่างเดียว* context ใหม่ต่อ subagent คือกลไกหลัก

## แนวคิด (Concept)

### รูปแบบ

```
                 ┌──────────────┐
                 │   Lead       │  plans, decomposes,
                 │  (Opus 4)    │  synthesizes
                 └──┬────┬───┬──┘
                    │    │   │
            ┌───────┘    │   └───────┐
            ▼            ▼           ▼
      ┌─────────┐  ┌─────────┐  ┌─────────┐
      │ Worker1 │  │ Worker2 │  │ Worker3 │
      │(Sonnet) │  │(Sonnet) │  │(Sonnet) │
      └─────────┘  └─────────┘  └─────────┘
         fresh       fresh        fresh
         context     context      context
```

lead ไม่เคยอ่านวัตถุดิบต้นฉบับ worker ไม่เห็นงานของกันและกันจนกว่า lead จะสังเคราะห์ผล ทุกลูกศรคือการส่งต่องาน (handoff) ด้วย artifact ที่แคบและเจาะจง

### ทำไมจึงได้ผลดี

มีสามกลไก:

1. **context ใหม่ต่อ subagent** worker ที่สำรวจ "FIPA-ACL heritage" ไม่ต้องแบก 40k token ที่ lead ใช้ไปกับการวางแผน มันได้ window ขนาด 200k สำหรับคำถามเดียว
2. **ความเชี่ยวชาญผ่าน prompt** prompt ของ lead คือ "แยกย่อยและสังเคราะห์" ไม่ใช่ "วิจัย" ส่วน prompt ของ worker แต่ละตัวแคบและเจาะจง เช่น "หาว่า X เปลี่ยนไปอย่างไร" prompt ที่โฟกัสให้ output ที่โฟกัส
3. **การทำงานแบบขนาน** worker ทำงานพร้อมกัน เวลาจริง (wall-clock) จึงประมาณ `max(worker_times) + plan + synthesis` ไม่ใช่ `sum(worker_times)`

### บทเรียนด้านวิศวกรรม (Anthropic 2025)

บทความของ Anthropic ระบุบทเรียนจาก production หลายข้อที่ยังใช้ได้ในปี 2026:

- **ปรับระดับความพยายามตามความซับซ้อนของ query** query ง่าย: agent ตัวเดียว เรียก tool 3-10 ครั้ง query ซับซ้อน: agent 10 ตัวขึ้นไป lead ต้องเป็นผู้ประเมินเอง ไม่ใช่ผู้เรียกใช้
- **กว้างก่อนแคบ** แยกเป็นคำถามย่อยแบบกว้างก่อน แล้วค่อยสร้าง worker เพิ่มต่อคำถามย่อย หากคำตอบต้องการความลึก
- **Rainbow deployment** agent ทำงานยาวนานและมี state แบบ blue-green ทั่วไปจึงใช้ไม่ได้ Anthropic ใช้ rainbow คือค่อยๆ ปล่อยเวอร์ชันใหม่ ขณะที่เวอร์ชันเก่าทยอยทำงานที่ค้างอยู่ให้เสร็จ
- **การใช้ token เป็นปัจจัยหลัก** multi-agent ใช้ token ประมาณ 15× ของ single-agent ควรใช้เมื่อคุณค่าของงานคุ้มกับต้นทุนเท่านั้น

### การเปลี่ยนไปสู่แนวทางแบบ graph-native

LangGraph เดิมมี library `langgraph-supervisor` พร้อม helper ระดับสูง `create_supervisor` ในปี 2025 LangChain เปลี่ยนคำแนะนำมาเป็นการเขียนรูปแบบ supervisor ด้วย tool-calling โดยตรง เพราะการเรียก tool ให้ควบคุม *สิ่งที่ supervisor มองเห็น* ได้มากกว่า (context engineering) library ยังใช้งานได้ แต่เอกสารตอนนี้แนะนำรูปแบบ tool-calling

### รูปแบบความล้มเหลว

- **lead สร้างแผนจากการหลอน (hallucination)** ถ้า lead สร้างคำถามย่อยที่ไม่ครอบคลุมคำถามจริง worker ก็จะวิจัยอย่างแม่นยำแต่ผิดเป้าหมาย
- **worker สำรวจเกินขอบเขต** หากไม่มีขอบเขตที่ชัดเจน worker จะเลยไปนอกคำถามย่อยที่ได้รับมอบหมาย และปนเปื้อนขั้นตอนการสังเคราะห์
- **ข้อขัดแย้งตอนสังเคราะห์** worker สองตัวส่งข้อเท็จจริงที่ขัดกันกลับมา lead ต้องถามซ้ำ (เพิ่มอีกรอบ) หรือระบุความขัดแย้งนั้นอย่างชัดเจน การเลือกข้างใดข้างหนึ่งโดยไม่บอกใครคือความล้มเหลวที่เลวร้ายที่สุด เพราะผู้ใช้จะไม่มีทางรู้เลยว่าเกิดความขัดแย้งขึ้น

### เมื่อ supervisor ไม่เหมาะ

- **งานที่ต้องทำตามลำดับ** ถ้าขั้นที่ 2 ต้องใช้ output ของขั้นที่ 1 จริงๆ การทำแบบขนานก็ไม่ได้ประโยชน์อะไร ให้ใช้ pipeline (CrewAI Sequential, LangGraph แบบ linear graph)
- **query ง่ายๆ** single-agent จัดการได้เร็วกว่าและถูกกว่า ให้ใช้การตรวจ "ปรับระดับความพยายาม" ของ lead ก่อนสร้าง worker
- **ต้องการ determinism เข้มงวด** supervisor ใช้การมอบหมายที่ LLM เป็นผู้เลือก ถ้าการตรวจสอบย้อนหลัง/replay สำคัญกว่าความยืดหยุ่น graph แบบ static เหมาะกว่า

```figure
supervisor-hierarchy
```

## เขียนเอง (Build It)

`code/main.py` เขียน supervisor ที่มี worker ขนานสามตัวโดยใช้ `threading` lead แยก query ออกเป็นคำถามย่อย worker รันพร้อมกันบนแต่ละคำถามย่อย แล้ว lead สังเคราะห์ผล ไม่ใช้ LLM จริง worker ถูกเขียนสคริปต์ให้จำลองการ fetch และสรุปผล

โครงสร้างหลัก:

- `Lead.plan(query)` แยก query ออกเป็น 3 คำถามย่อย
- `Worker.run(sub_q)` คืนสรุปปลอม (ใน production อาจเป็น agent ที่ใช้ tool แบบใดก็ได้)
- `Lead.run(query)` เริ่ม worker ใน thread รอให้ทำงานเสร็จ (join) แล้วสังเคราะห์ผล

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

output จะแสดงแผน, trace ของ worker ที่ทำงานขนานพร้อม timestamp เริ่มต้น/สิ้นสุด และผลการสังเคราะห์สุดท้าย คุณจะเห็นว่าเวลาจริงลดลง: worker สามตัวที่ใช้ตัวละ 0.3 วินาทีรันเสร็จใน ~0.35 วินาที ไม่ใช่ 0.9

## ใช้งาน (Use It)

`outputs/skill-supervisor-designer.md` รับ query ของผู้ใช้และสร้างดีไซน์รูปแบบ supervisor: system prompt ของ lead, บทบาทของ worker, กฎการแยกคำถามย่อย และ template สำหรับการสังเคราะห์ ใช้ก่อนสร้างระบบ agent แนววิจัยใหม่

## นำขึ้น production (Ship It)

เช็กลิสต์ก่อน deploy รูปแบบ supervisor:

- **การจับคู่โมเดล** lead ใช้โมเดลระดับ reasoning (ระดับ Opus, ระดับ `o3`) worker ใช้โมเดลที่เร็วและถูกกว่า (Sonnet, `o4-mini`)
- **timeout ของ worker** worker ที่ใช้เวลาเกิน 2× ของ runtime มัธยฐานจะถูกฆ่า lead จะสร้างใหม่โดยจำกัดขอบเขตให้แคบลง หรือไปต่อโดยไม่มีผลจาก worker นั้น
- **เพดาน token ต่อ worker** กำหนดขีดจำกัดเด็ดขาด (เช่น 10× ของ input ที่คาดไว้สำหรับการสังเคราะห์) เพื่อป้องกัน worker ที่หลุดการควบคุมใช้งบเกิน
- **Observability** trace แผนของ lead, การเรียก tool ของ worker แต่ละตัว และการสังเคราะห์ นี่คือพื้นฐานของการ debug ย้อนหลังทุกกรณี
- **Rainbow rollout** agent ที่มี state และทำงานยาวนานต้องเปลี่ยนเวอร์ชันแบบค่อยเป็นค่อยไป ไม่ใช่ hot swap

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แล้วแก้ lead ให้สร้าง worker 5 ตัวแทน 3 ตัว สังเกตผลต่อเวลาจริง ในเดโมนี้ จำนวน worker เท่าไรที่ overhead ของการสร้างเริ่มมากกว่าเวลาที่ประหยัดได้จากการทำงานขนาน?
2. เขียน timeout ของ worker: ฆ่า worker ที่รันนานกว่า 0.5 วินาที แล้วให้ lead สังเคราะห์จากผลลัพธ์ที่เหลือ คุณต้องมี observability อะไรเพื่อให้รู้ว่า worker ถูกตัดทิ้ง?
3. เพิ่มขั้นตอนตรวจจับความขัดแย้งในการสังเคราะห์ของ lead: ถ้า worker สองตัวส่งคำตอบที่ขัดกัน lead ต้องระบุความขัดแย้งนั้น แทนที่จะเลือกคำตอบใดคำตอบหนึ่ง คุณจะตรวจจับความขัดแย้งได้อย่างไรโดยไม่เรียก LLM?
4. อ่านบทความวิศวกรรมเกี่ยวกับระบบ Research ของ Anthropic แล้วระบุสามแนวปฏิบัติที่เดโมจำลองนี้ต้องนำมาใช้เพื่อให้รันบน production ได้
5. เปรียบเทียบ `create_supervisor` ของ LangGraph (legacy) กับคำแนะนำใหม่แบบ tool-calling แบบไหนให้คุณควบคุมสิ่งที่ supervisor มองเห็นได้ดีกว่า? ทำไม Anthropic จึงส่งเฉพาะคำตอบย่อย ไม่ส่ง context ดิบของ worker เข้าไปในขั้นการสังเคราะห์?

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|------------------------|
| Supervisor | "Lead agent" | orchestrator agent ที่วางแผน มอบหมายงาน และสังเคราะห์ผล ไม่ลงมือทำงานเอง |
| Worker | "Subagent" | agent ที่โฟกัสเฉพาะด้าน ถูก supervisor เรียกใช้ด้วยขอบเขตแคบและ context window ของตัวเอง |
| Orchestrator-worker | "Supervisor pattern" | สิ่งเดียวกัน ต่างกันแค่ชื่อ เอกสารปี 2026 ใช้ทั้งสองชื่อ |
| Fresh context | "Clean window" | context ของ worker เริ่มจาก system prompt และคำถามที่ได้รับมอบหมายเท่านั้น ไม่รวมประวัติของ lead |
| Rainbow deployment | "Gradual rollout" | agent ที่มี state และทำงานยาวนานต้องใช้การระบายงานเวอร์ชันเก่าแล้วแทนที่ด้วยเวอร์ชันใหม่ ไม่ใช่ blue-green |
| Token dominance | "Context คือตัวแปรหลัก" | ตามที่ Anthropic ระบุ 80% ของความแปรปรวนใน research-eval มาจากจำนวน token ที่ใช้ทั้งหมด ไม่ใช่การเลือกโมเดล |
| Scale effort | "จำนวน agent ให้สอดคล้องกับความซับซ้อน" | lead ประเมินความยากของ query แล้วสร้าง worker 1 ตัวหรือ 10+ ตัวตามความเหมาะสม |
| Synthesis conflict | "Worker ขัดแย้งกัน" | worker สองตัวส่งข้อเท็จจริงที่ขัดกัน lead ต้องแสดงความขัดแย้งนั้นให้เห็น ไม่ใช่เลือกข้างใดข้างหนึ่งเงียบๆ |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic engineering — How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) — แหล่งอ้างอิงบน production สำหรับรูปแบบ supervisor
- [LangGraph workflows and agents](https://docs.langchain.com/oss/python/langgraph/workflows-agents) — ตอนนี้ supervisor แบบ tool-calling คือรูปแบบที่แนะนำ
- [LangGraph supervisor reference](https://reference.langchain.com/python/langgraph-supervisor) — helper แบบ legacy ที่ยังใช้ใน production ปี 2026
- [OpenAI cookbook — Orchestrating Agents: Routines and Handoffs](https://developers.openai.com/cookbook/examples/orchestrating_agents) — รูปแบบ supervisor แบบใช้ handoff
