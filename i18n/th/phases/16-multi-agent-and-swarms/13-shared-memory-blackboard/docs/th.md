# การใช้หน่วยความจำร่วมและรูปแบบ Blackboard (Shared Memory and Blackboard Patterns)

> ในระบบ multi-agent ปี 2026 มีสองแนวทางที่อยู่ร่วมกัน ได้แก่ **message pool** (ทุกคนเห็นข้อความของทุกคน เช่นใน AutoGen GroupChat หรือ MetaGPT) และ **blackboard พร้อม subscription** (agent สมัครรับเหตุการณ์ที่เกี่ยวข้อง เช่นใน Context-Aware MCP หรือ Matrix framework) ทั้งสองเป็นส่วนที่มีสถานะ (stateful) เพียงส่วนเดียวของระบบ multi-agent ซึ่งหมายความว่าทั้งสองคือจุดที่บั๊กที่น่าสนใจซ่อนอยู่ รูปแบบความล้มเหลวอ้างอิงคือ **memory poisoning**: agent ตัวหนึ่งประดิษฐ์ "ข้อเท็จจริง" ขึ้นมา agent ตัวอื่นก็ถือว่าเป็นข้อมูลที่ตรวจสอบแล้ว และความแม่นยำค่อย ๆ เสื่อมลง ซึ่งดีบักยากกว่าการ crash ทันทีมาก บทเรียนนี้สร้างโครงสร้างทั้งสองแบบจาก stdlib ฉีดการโจมตี poisoning และแสดงกลไกลดผลกระทบสามอย่างที่ใช้ได้จริงใน production

**Type:** Learn + Build
**Languages:** Python (stdlib, `threading`), TypeScript
**Prerequisites:** Phase 16 · 04 (Primitive Model), Phase 16 · 09 (Parallel Swarm Networks)
**Time:** ~75 minutes

## ปัญหา (Problem)

ระบบ multi-agent ต้องมีที่ให้ agent ใช้แชร์ข้อเท็จจริง ตัวเลือกแรกคือ "ส่งทุกอย่างผ่าน messages" ซึ่งก็คือการสร้างสถานะร่วมขึ้นใหม่พร้อมการคัดลอกเพิ่มเติม ตัวเลือกที่สองคือ "ให้ทุกคนมี global log" แต่ global log จะโตขึ้นไม่จำกัดและถูก poison ได้ง่าย ตัวเลือกที่สามคือ "ฉายมุมมองให้แต่ละ agent" ซึ่งขยายขนาดได้ดีแต่ต้องออกแบบ schema มาก

เมื่อ agent ตัวหนึ่งประดิษฐ์ข้อมูลขึ้นมาแล้วเขียนลงสถานะร่วม agent ปลายน้ำทุกตัวที่อ่านสถานะนั้นจะรับข้อมูลที่ประดิษฐ์นั้นเป็นข้อเท็จจริง เมื่อมนุษย์สังเกตเห็น สายการให้เหตุผลก็ลึกห้าขั้นแล้ว และต้นเหตุคือ message ที่สามที่ถูกเขียนลงระบบ การดีบักการเสื่อมความแม่นยำของ multi-agent ยากกว่าการดีบัก crash

นี่คือ memory poisoning มันเป็นกลุ่มความล้มเหลวที่มีการบันทึกไว้มากเป็นอันดับสองใน MAST taxonomy (Cemri et al., arXiv:2503.13657) และมันเป็นปัญหาเชิงโครงสร้าง: การออกแบบหน่วยความจำร่วมใดที่ไม่มี provenance และไม่มี verifier ที่เขียนไม่ได้ ในที่สุดจะแสดงอาการนี้ออกมา

## แนวคิด (Concept)

### โทโพโลยีหลักสองแบบ

**Full message pool** ทุก agent อ่านทุก message AutoGen GroupChat และ MetaGPT ใช้แบบนี้ เรียบง่าย โปร่งใส ตรวจสอบได้ แต่ขยายเกิน ~10 agent ไม่ได้ เพราะ context ของแต่ละ agent จะเต็มไปด้วยงานของ agent อื่น

```
agent-A ──write──▶ ┌────────────────┐ ◀──read── agent-D
                   │ message pool   │
agent-B ──write──▶ │                │ ◀──read── agent-E
                   │ (global log)   │
agent-C ──write──▶ └────────────────┘ ◀──read── agent-F
```

**Blackboard พร้อม subscription** agent ประกาศความสนใจในหัวข้อ และ substrate จะส่งเฉพาะ message ที่เกี่ยวข้องเท่านั้น CA-MCP (arXiv:2601.11595) และ Matrix decentralized framework (arXiv:2511.21686) ใช้แบบนี้ ขยายได้มากกว่า แต่ต้องออกแบบ schema ไว้ล่วงหน้าเพื่อให้ subscription มีความหมาย

```
                   ┌─ topic: prices ──┐
agent-A ──pub────▶ │                  │ ──▶ agent-D (subscribed)
                   ├─ topic: orders ──┤
agent-B ──pub────▶ │                  │ ──▶ agent-E (subscribed)
                   ├─ topic: alerts ──┤
agent-C ──pub────▶ │                  │ ──▶ agent-F (subscribed)
                   └──────────────────┘
```

### แต่ละแบบเหมาะเมื่อใด

- **Full pool** เหมาะเมื่อ agent มีจำนวนน้อย (< 10) ต่างชนิดกัน และการสนทนาสั้น การรู้ว่าใครพูดอะไรเป็นเรื่องง่ายเมื่อทุกคนเห็นทุกอย่าง
- **Blackboard** เหมาะเมื่อ agent มีจำนวนมาก มีบทบาทเหมือนกันแต่มีจำนวน instance มาก (swarm) และการสนทนายาวนาน การกำหนดเส้นทางช่วยประหยัดต้นทุน token และลดการปนเปื้อนของ context

ระบบ production มักผสมกัน: full pool เล็ก ๆ อยู่ด้านบนเป็นชั้นการวางแผน และ blackboard อยู่ด้านล่างเป็นชั้น worker

### Memory poisoning ในหนึ่งสถานการณ์

สาม agent ทำงานวิจัยชิ้นหนึ่ง Agent A เป็น retrieval agent Agent B เป็น summarizer Agent C เป็น analyst

1. A ดึงหน้าเว็บมาและเขียน message ลงสถานะร่วม: "The study reports a 42% accuracy improvement."
2. หน้าเว็บนั้นจริง ๆ เขียนว่า "4.2% improvement" A ประดิษฐ์ทศนิยมขึ้นมาเอง
3. B อ่านสถานะร่วมแล้วเขียนว่า "Large 42% accuracy gain reported (source: A)."
4. C อ่านสถานะร่วมแล้วเขียนว่า "Recommend adoption — 42% lift is transformative."
5. รายงานสุดท้ายอ้างตัวเลข 42% ที่ไม่เคยมีอยู่จริง

ไม่มี agent ตัวไหน crash ไม่มีการทดสอบใดล้มเหลว ระบบ "ทำงานได้" การประดิษฐ์ข้อมูลข้ามจาก context ของ agent ตัวหนึ่งไปสู่สายการให้เหตุผลของทุก agent ปลายน้ำผ่านสถานะร่วม

### ทำไมนี่เป็นปัญหาเชิงโครงสร้าง

หากไม่มีสถานะร่วม การประดิษฐ์ของ agent A จะอยู่ใน context ของ A เท่านั้น agent ปลายน้ำจะดึงข้อมูลใหม่หรือหาข้อมูลเองอีกครั้ง และอาจจับข้อผิดพลาดได้ แต่เมื่อมีสถานะร่วมแบบไร้การควบคุม context ของ A จะกลายเป็น context ของทุกคน และการประดิษฐ์นั้นถูกฟอกให้กลายเป็นข้อเท็จจริง

ปัญหาไม่ได้อยู่ที่สถานะร่วมโดยตัวมันเอง แต่อยู่ที่สถานะร่วม **ที่ไม่มี provenance และไม่มี verifier อิสระ** มีกลไกสามอย่างที่แก้ปัญหานี้:

1. **ระบุ provenance ในทุกการเขียน** ทุก entry ในสถานะร่วมบันทึกว่าใครเขียน เมื่อไร ภายใต้ prompt ใด และ (ถ้ามี) แหล่งที่ agent อ้างอิง agent ปลายน้ำอ่านด้วยความระแวงที่อิงตาม provenance
2. **กำหนดเวอร์ชันของการเขียนและถือเป็น append-only** การแก้ไขคือ entry ใหม่ที่แทนที่ entry เดิม ไม่ใช่การอัปเดตในที่เดิม ร่องรอยการตรวจสอบจึงถูกเก็บไว้
3. **เก็บ agent อย่างน้อยหนึ่งตัวที่เขียนลงสถานะร่วมไม่ได้** verifier agent แบบอ่านอย่างเดียวจะสุ่มตรวจ entry ดึงแหล่งข้อมูลมาตรวจซ้ำ และแจ้งความไม่สอดคล้อง มันยังอ่าน pool อยู่ จึงอาจถูกหลอกด้วย entry ที่ไม่ดีได้ แต่มันตรวจแต่ละ entry เทียบกับแหล่งต้นฉบับ และเขียนไม่ได้ ดังนั้นคำตัดสินของมันจึงไม่สามารถป้อนข้อเท็จจริงที่ถูก poison กลับเข้าสู่สถานะร่วมได้

### ต้นแบบ Blackboard (Hayes-Roth, 1985)

รูปแบบ blackboard มีมาก่อน LLM agent ถึงสี่ทศวรรษ Hayes-Roth (1985, "A Blackboard Architecture for Control") อธิบาย Knowledge Source แบบผู้เชี่ยวชาญที่สังเกต blackboard ส่วนกลาง มีส่วนร่วมด้วยคำตอบบางส่วน และกระตุ้น source อื่น blackboard ปี 2026 (CA-MCP, Matrix) คือรูปแบบเดียวกัน โดยใช้ LLM agent เป็น Knowledge Source และ JSON blob เป็นคำตอบบางส่วน วรรณกรรมเก่าได้บันทึกวิธีแก้ปัญหาการแย่งกันเขียน การควบคุมแบบ opportunistic และความสอดคล้องไว้แล้ว ซึ่งระบบสมัยใหม่กำลังค้นพบซ้ำ

### Projection กับ full view

blackboard แบบบริสุทธิ์ให้ทุก subscriber ได้ projection เดียวกัน (จำกัดตามหัวข้อ) การออกแบบที่เข้มข้นกว่าคือ **per-agent projection** คือแต่ละ agent ได้มุมมองที่ปรับตามบทบาทของตน state reducer ของ LangGraph เป็นการ implement มาตรฐานในปี 2026 โดย reducer function รวม global state ให้เป็นส่วนย่อยเฉพาะบทบาท

Per-agent projection ขยายได้มากกว่า แต่ต้องมี schema หากไม่มี คุณจะต้องสร้าง projection แบบ ad-hoc ใน prompt ของทุก agent

### รูปแบบการแย่งกันเขียน

หลาย agent เขียนพร้อมกันเป็นปัญหาด้าน concurrency ไม่ใช่แค่ปัญหาของ LLM มีสามรูปแบบที่ใช้ได้ผล:

- **Sequential writer (single producer)** การเขียนทั้งหมดผ่าน coordinator agent ตัวเดียวที่เรียงลำดับ เรียบง่ายแต่เป็นคอขวด
- **Optimistic concurrency พร้อม versioning** แต่ละ entry มีเวอร์ชัน ผู้เขียนจะล้มเหลวเมื่อเวอร์ชันไม่ตรงกันและลองใหม่ เป็นเทคนิคฐานข้อมูลแบบคลาสสิก
- **Topic partitioning** agent ที่ต่างกันเป็นเจ้าของหัวข้อที่ต่างกัน ไม่มีการแย่งกันข้ามหัวข้อ แต่ต้องออกแบบขอบเขตของ partition ไว้ล่วงหน้า

เฟรมเวิร์กส่วนใหญ่ในปี 2026 ใช้ sequential writer เป็นค่าเริ่มต้น เพราะการเรียก LLM ช้าพอที่การแย่งกันจะเกิดขึ้นน้อย และคอขวดนั้นไม่กระทบมาก

### Verifier ที่เขียนไม่ได้

กลไกลดผลกระทบที่สำคัญที่สุดคือ verifier แบบอ่านอย่างเดียว กฎการ implement มีดังนี้:

- Verifier ใช้สถานะร่วมกับทีม (อ่าน blackboard หรือ pool)
- Verifier ไม่มี write handle ไปยังสถานะร่วม มีเพียงช่องทาง verification แยกต่างหาก
- Verifier ดึงแหล่งข้อมูลที่อ้างในการเขียนด้วยตัวเอง และแจ้งเมื่อไม่ตรงกัน
- ผลลัพธ์ของ verifier ถูกส่งต่อให้มนุษย์หรือ decision agent แยกต่างหาก ไม่ป้อนกลับเข้า pool เด็ดขาด

หากไม่มีการแยกส่วนนี้ ผลลัพธ์ของ verifier จะกลายเป็น entry ใหม่ใน pool ซึ่งหมายความว่า pool ที่ถูก poison จะทำให้ verifier ถูก poison และทำให้การตรวจสอบของมันถูก poison ไปด้วย

```figure
swarm-blackboard
```

## ลงมือสร้าง (Build It)

`code/main.py` implement ทั้งสองโทโพโลยีด้วย Python stdlib พร้อมการโจมตี poisoning จำลองและกลไกลดผลกระทบสามอย่าง

- `MessagePool` log แบบ append-only ที่ thread-safe พร้อมการอ่านทั้งหมดออกมา
- `Blackboard` pub/sub ที่ key ด้วยหัวข้อ พร้อม subscription รายบุคคลของแต่ละ agent
- `ProvenanceEntry` ทุกการเขียนบันทึก (writer, timestamp, prompt_hash, source_uri)
- `PoisoningScenario` รัน research task สามคนที่ agent A ประดิษฐ์ทศนิยม แล้วพิมพ์รายงานสุดท้าย
- `Verifier` agent แบบอ่านอย่างเดียวที่ดึงแหล่งข้อมูลซ้ำและแจ้งความไม่สอดคล้อง รันสถานการณ์เดิมโดยมี verifier อยู่ด้วย

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์ที่คาดหวัง:
- Run 1 (ไม่มี verifier): ตัวเลข 42% ที่ประดิษฐ์ขึ้นแพร่กระจายไปยังรายงานสุดท้าย
- Run 2 (มี verifier): verifier แจ้งความไม่สอดคล้อง pool ถูกติดป้าย "flagged" และรายงานสุดท้ายมีการเพิกถอนรวมอยู่ด้วย

## ใช้งาน (Use It)

`outputs/skill-memory-auditor.md` คือ skill ที่ตรวจสอบการออกแบบหน่วยความจำร่วมของระบบ multi-agent ใดก็ได้ ในเรื่อง provenance, versioning และการแยก verifier ให้รันกับสถาปัตยกรรม multi-agent ใหม่ก่อนนำขึ้น production

## นำขึ้นระบบจริง (Ship It)

สำหรับการออกแบบหน่วยความจำร่วมใด ๆ:

- บันทึก provenance ในทุกการเขียน: `(writer, timestamp, prompt_hash, tool_calls_cited, source_uri)`
- ทำให้ log เป็น append-only การแก้ไขคือ entry ใหม่ที่อ้างถึง entry ที่ถูกแทนที่
- นำ verifier agent แบบอ่านอย่างเดียวที่มีการเข้าถึงแหล่งข้อมูลอิสระอย่างน้อยหนึ่งตัวขึ้นระบบ
- ส่งผลลัพธ์ของ verifier ไปยังช่องทางแยกต่างหาก ไม่ส่งกลับเข้า shared pool
- บันทึสัดส่วนของการเขียนที่เป็นการแทนที่ (supersession) อัตราที่เพิ่มขึ้นคือสัญญาณเตือนล่วงหน้าของรูปแบบการประดิษฐ์ข้อมูล
## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่ารันที่ 1 ส่งต่อ hallucination ไปเรื่อย ๆ และรันที่ 2 จับมันได้
2. เพิ่ม hallucination ตัวที่สอง: agent B สร้างขนาดของ dataset ขึ้นมาเอง verifier ควรจับได้ทั้งสองตัวโดยไม่ต้องปรับจูนด้วยมือให้เข้ากับตัวใดตัวหนึ่ง
3. เปลี่ยน message pool ทั้งชุดให้เป็น blackboard ที่มี topic partitions (`prices`, `summaries`, `analyses`) สถานการณ์ memory poisoning แบบไหนที่การแบ่ง topic ทำให้เกิดยากขึ้น และแบบไหนที่การแบ่ง topic ช่วยไม่ได้
4. อ่าน Hayes-Roth (1985, "A Blackboard Architecture for Control") ระบุ control pattern สองแบบจากงานวิจัยนี้ที่บทเรียนนี้ไม่ได้กล่าวถึง และระบบในปี 2026 ควรได้ประโยชน์จากแบบเหล่านั้น
5. อ่าน CA-MCP (arXiv:2601.11595) แมป Shared Context Store ของมันเข้ากับคลาส MessagePool หรือ Blackboard คลาสใดคลาสหนึ่งใน `code/main.py` CA-MCP เพิ่ม primitives อะไรบ้างจากสิ่งที่มีอยู่แล้ว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Message pool | "ประวัติแชตที่ใช้ร่วมกัน" | log แบบ append-only ที่ทุก agent อ่านได้ โปร่งใสเต็มที่ แต่ขยายขนาดได้ไม่ดี |
| Blackboard | "พื้นที่ทำงานร่วมกัน" | pub/sub ที่ใช้ topic เป็นคีย์ agent subscribe เฉพาะ topic ที่เกี่ยวข้อง ขยายขนาดได้ไกลกว่า |
| Provenance | "ใครเขียนอะไร" | metadata ที่แนบกับแต่ละการเขียน ได้แก่ ผู้เขียน timestamp prompt และแหล่งที่มา |
| Memory poisoning | "hallucination แพร่กระจาย" | ข้อผิดพลาดของ agent หนึ่งเข้าไปอยู่ในสถานะที่ใช้ร่วมกัน และ agent ปลายน้ำรับไปเป็นข้อเท็จจริง |
| Append-only | "ห้ามแก้ไขในที่เดิม" | การแก้ไขคือ entry ใหม่ที่มาแทนที่ entry เดิม ช่วยรักษา audit trail ไว้ |
| Unwritable verifier | "ผู้ตรวจสอบอิสระ" | agent แบบอ่านอย่างเดียวที่ดึงแหล่งข้อมูลซ้ำและทำเครื่องหมายความไม่สอดคล้องกัน |
| Projection | "มุมมองเฉพาะ" | มุมมองของแต่ละ agent ที่คำนวณจากสถานะรวม reducer ของ LangGraph คือกรณีมาตรฐาน |
| Knowledge Source | "agent เฉพาะทาง" | คำที่ Hayes-Roth ใช้ในปี 1985 เรียกผู้เข้าร่วมของ blackboard |

## อ่านเพิ่มเติม (Further Reading)

- [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) — MAST taxonomy; memory poisoning เป็นตระกูลย่อยของความล้มเหลวด้านการประสานงาน
- [CA-MCP — Context-Aware Multi-Server MCP](https://arxiv.org/abs/2601.11595) — Shared Context Store สำหรับ MCP server ที่ประสานงานกัน
- [Matrix — decentralized multi-agent framework](https://arxiv.org/abs/2511.21686) — blackboard แบบ message-queue ที่ไม่มี orchestrator กลาง
- [LangGraph state and reducers](https://docs.langchain.com/oss/python/langgraph/workflows-agents) — รูปแบบ projection ต่อ agent ในระบบจริง
- [Anthropic — How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) — บันทึกเรื่อง provenance และการตรวจสอบจาก production deployment
