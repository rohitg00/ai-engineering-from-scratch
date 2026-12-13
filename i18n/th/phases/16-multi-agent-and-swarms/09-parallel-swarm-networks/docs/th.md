# สถาปัตยกรรมแบบ Parallel / Swarm / Networked (Parallel / Swarm / Networked Architectures)

> เปรียบเทียบกับ supervisor: ไม่มีตัวตัดสินใจศูนย์กลาง agent อ่านจาก event bus ที่ใช้ร่วมกัน รับงานแบบ asynchronous แล้วเขียนผลลัพธ์กลับ LangGraph รองรับ "Swarm Architecture" อย่างชัดเจนสำหรับสภาพแวดล้อมแบบกระจายศูนย์และเปลี่ยนแปลงได้ตลอดเวลา Matrix (arXiv:2511.21686) แสดงทั้ง control flow และ data flow เป็นข้อความที่ผ่านการ serialize แล้วส่งผ่าน distributed queue เพื่อกำจัดคอขวดของ orchestrator ข้อแลกเปลี่ยนชัดเจน คือเสียความ deterministic และความสามารถในการติดตามย้อนหลัง เพื่อให้ได้ความสามารถในการขยายระบบ Swarm เหมาะกับงานที่มีปัญหาย่อยอิสระต่อกันจำนวนมาก และไม่เหมาะกับงานที่ต้องมีแผนเดียวที่สอดคล้องกันทั้งหมด

**Type:** Learn + Build
**Languages:** Python (stdlib, `threading`, `queue`), TypeScript
**Prerequisites:** Phase 16 · 05 (Supervisor Pattern), Phase 16 · 04 (Primitive Model)
**Time:** ~75 minutes

## ปัญหา (Problem)

Supervisor ขยายได้ถึงแค่ worker ไม่กี่ตัว แล้วถ้าเป็นหลักร้อยล่ะ? ตัว supervisor เองจะกลายเป็นคอขวด เพราะทุกการตัดสินใจว่าใครทำอะไรต้องผ่าน agent ตัวเดียว ขั้นตอนวางแผนที่ช้าเพียงขั้นเดียวก็ทำให้ทั้งระบบหยุดชะงักได้

สถาปัตยกรรมแบบ Swarm พลิกการออกแบบกลับด้าน แทนที่จะมี planner ศูนย์กลางคอยแจกงาน worker จะดึงงานจาก queue ที่ใช้ร่วมกันเอง "การประสานงาน" ถูกฝังอยู่ในความหมายของ event bus ไม่มี orchestrator และระบบจะขยายได้จนกว่า queue จะรับไม่ไหว

## แนวคิด (Concept)

### รูปแบบโครงสร้าง

```
                ┌──── shared queue ────┐
                │                      │
       ┌────────┼────────┐  ◄──────┬───┘
       ▼        ▼        ▼         │
     Worker  Worker  Worker   Worker
      A       B       C        D
       │        │        │         │
       └────────┴────────┴─────────┘
                 │
                 ▼
            results pool
```

ไม่มี orchestrator worker แต่ละตัวทำซ้ำเป็นวงจร: ดึง task มา ประมวลผล เขียนผลลัพธ์ (และเพิ่ม task ต่อเนื่องเข้า queue ได้ถ้าต้องการ)

### เมื่อไหร่ที่ swarm เหมาะสม

- **มี task อิสระต่อกันจำนวนมาก** เช่น การ scrape การแปลงข้อมูล การจัดหมวดหมู่ โดย task ไม่ขึ้นต่อกัน
- **งานที่ใช้เวลาไม่เท่ากัน** ถ้า task บางตัวใช้ 100ms และบางตัวใช้ 10s แล้ว swarm จะกระจายโหลดให้เองโดยอัตโนมัติ เพราะ worker ที่เร็วจะดึงงานถัดไปมาทำ ส่วน supervisor ต้องคาดเดาระยะเวลาล่วงหน้า
- **เน้น throughput มากกว่า determinism** คุณสนใจเวลาที่ใช้ทั้งหมดจนเสร็จ ไม่ใช่ลำดับที่เคร่งครัด

### เมื่อไหร่ที่ swarm ใช้ไม่ได้ผล

- **workflow ที่มีลำดับ** ถ้าขั้นที่ 3 ต้องใช้ output ของขั้นที่ 2 swarm เสี่ยงที่ขั้นที่ 3 จะเริ่มทำงานก่อนที่ขั้นที่ 2 จะเสร็จ
- **งานที่ต้องมีแผนรวม** คำถามวิจัยที่ซับซ้อนได้ประโยชน์จากการมี planner swarm ของ researcher จะได้ข้อเท็จจริงที่แยกกันเป็นส่วน ๆ ไม่ใช่รายงานที่สอดคล้องกัน
- **การ debug** เมื่อไม่มี log ศูนย์กลางและงานทำงานแบบ asynchronous การทำให้บั๊กเกิดซ้ำได้จะมีต้นทุนสูง

### Matrix (arXiv:2511.21686)

Matrix เป็นงานวิจัยปี 2025 ที่พา swarm ไปถึงจุดสุดทางตามธรรมชาติ คือทั้ง control flow และ data flow เป็นข้อความที่ serialize แล้วอยู่บน distributed queue ไม่มีตัวประสานงานศูนย์กลาง ความทนทานต่อความผิดพลาดมาจากความคงทนของข้อความ ส่วนเรื่องการขยายระบบเป็นหน้าที่ของ message broker ไม่ใช่ของตัวระบบ

ผลงานหลักคือโมเดลการเขียนโปรแกรมที่การประสานงานของ multi-agent กลายเป็นคำถามว่า "agent นี้ subscribe ไปที่ message topic อะไร?" แทนที่จะเป็น "supervisor จะเลือก agent ตัวไหนต่อไป?" ซึ่งทำให้ระบบมีลักษณะเหมือน event mesh แบบ pub/sub

### Swarm ใน framework แบบกราฟ

เอกสาร LangGraph ปี 2025 อธิบาย "Swarm Architecture" ไว้อย่างชัดเจนว่าเป็นหนึ่งใน pattern ของ multi-agent: agent เป็น node แต่ edge สร้างเป็นกราฟมีทิศทางที่มีวงวน และ node ใดก็ได้สามารถถูกเรียกใช้งานจาก pool worker จะเลือกงานที่มีอยู่ตามเงื่อนไข ไม่ใช่ตามที่ supervisor มอบหมาย

### รูปแบบความล้มเหลว: starvation และ hot-spotting

ถ้า worker ทุกตัวดึง task ที่พร้อมและเร็วที่สุดก่อน task ที่ใช้เวลานานจะไม่ถูกหยิบไปทำเลย จนกว่าจะเหลือเพียงงานเหล่านั้น นี่คือ queue starvation แบบคลาสสิก

วิธีบรรเทา:
- Priority queue ที่มี aging อย่างชัดเจน (เพิ่ม priority ตามเวลาที่รอ)
- ให้ worker เชี่ยวชาญเฉพาะทาง: worker บางตัวรับเฉพาะ task ที่ "ยาว"
- Back-pressure: จำกัดจำนวน task ที่เร็วที่เข้าสู่ queue

### ความเชื่อมโยงกับ content-based routing

Swarm ใช้คู่กับ content-based routing ได้อย่างเป็นธรรมชาติ (Lesson 22) แทนที่จะใช้ queue ทั่วไปเพียงอันเดียว ให้มีหนึ่ง queue ต่อหนึ่งชนิดของข้อความ worker เฉพาะทางจะ subscribe เฉพาะชนิดของตัวเอง นี่คือพื้นฐานของสถาปัตยกรรม message bus ที่ขยายไปถึงหลักพัน agent ได้

```figure
sw-work-stealing
```

## สร้างด้วยตัวเอง (Build It)

`code/main.py` เขียน swarm ที่มี worker thread 4 ตัวดึงงานจาก `queue.Queue` ที่ใช้ร่วมกัน โดย task มีระยะเวลาไม่เท่ากัน (บางตัวเร็ว บางตัวช้า) เดโมนี้เปรียบเทียบ:

- **Sequential baseline:** worker ตัวเดียวประมวลผลทุก task ทีละตัวตามลำดับ
- **Fixed assignment:** กำหนด worker ให้แต่ละ task ไว้ล่วงหน้า (แบบ supervisor)
- **Swarm:** worker ดึงงานจาก queue ที่ใช้ร่วมกัน

Swarm กระจายโหลดให้เองโดยอัตโนมัติ ส่วน fixed assignment จะทำให้ worker ที่เร็วว่างเปล่าเมื่อ task ที่ถูกกำหนดให้ช้า

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

Output จะแสดงจำนวน task ต่อ worker (swarm กระจายไม่เท่ากันแต่เหมาะสมที่สุด) และเวลาจริงที่ใช้ (wall-clock)

## การนำไปใช้ (Use It)

`outputs/skill-swarm-fit.md` ประเมินว่า task ควรใช้ swarm หรือ supervisor โดยรับ input เป็น ความเป็นอิสระของ task ความแปรปรวนของระยะเวลา ข้อกำหนดเรื่องลำดับ และความต้องการด้านการ debug

## นำขึ้นใช้งานจริง (Ship It)

เช็กลิสต์:

- **Priority queue ที่มี aging** ป้องกัน task ที่ยาวถูก starvation
- **Worker แบบ idempotent** task อาจถูกดึงไปทำมากกว่าหนึ่งครั้งถ้า worker crash กลางคัน worker จึงต้อง idempotent
- **Queue ที่คงทน** ใช้ Kafka, Redis Streams หรือ queue ที่มีฐานข้อมูลรองรับสำหรับ production ส่วน `queue.Queue` ทำงานบนหน่วยความจำเท่านั้น
- **Observability ต่อ task** ทุก task มี trace ID และ worker ทุกตัวบันทึก log ตอนเริ่ม/จบพร้อม ID นั้น
- **Back-pressure** ถ้า queue โตเร็วกว่าที่ worker ระบายได้ ให้ชะลอฝั่ง producer

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` swarm เร็วกว่า sequential เท่าไรบน workload ที่ระยะเวลาไม่เท่ากัน และเร็วกว่า fixed assignment เท่าไร
2. เพิ่มเวอร์ชัน priority queue (ใช้ `queue.PriorityQueue`) กำหนด priority จากฟิลด์ "importance" ของ task แล้วสังเกตว่า task ที่ priority ต่ำเกิด starvation หรือไม่เมื่อมีโหลดเข้ามาอย่างต่อเนื่อง
3. เขียนตัวตรวจจับ hot-spot: บันทึก log เมื่อ worker ตัวใดประมวลผล task มากกว่า worker ที่ช้าที่สุดถึง 3 เท่า สิ่งนี้บ่งบอกอะไรเกี่ยวกับการกระจายตัวของระยะเวลา task
4. อ่าน abstract และ Section 3 ของงานวิจัย Matrix (arXiv:2511.21686) ระบุข้อแลกเปลี่ยนที่ Matrix ยอมรับหนึ่งข้อ (ได้ความสามารถในการขยายระบบ) และที่ยอมสละหนึ่งข้อ (ความสามารถในการติดตามย้อนหลัง, determinism)
5. แปลงเดโม swarm ให้ใช้ `queue.Queue` ของ tuple (task_type, payload) โดยให้ worker subscribe เฉพาะบางชนิด กฎการ route แบบใดที่เหมาะสมเมื่อ task มีความหลากหลาย

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Swarm architecture | "agent แบบกระจายศูนย์" | worker ดึงงานจาก queue ที่ใช้ร่วมกัน ไม่มี orchestrator ศูนย์กลาง |
| Event bus | "agent subscribe ไปยัง topic" | message broker ที่ route task ไปยัง worker ตามชนิดหรือเนื้อหา |
| Starvation | "task ไม่เคยได้รัน" | task ที่ priority ต่ำไม่เคยถูกหยิบไปทำ เพราะงานที่ priority สูงกว่าเข้ามาอย่างต่อเนื่อง |
| Hot-spotting | "worker ตัวหนึ่งจมกับงาน" | โหลดไม่สมดุล โดย worker ตัวเดียวได้รับ task ส่วนใหญ่ |
| Back-pressure | "ชะลอฝั่ง producer" | กลไกที่ส่งสัญญาณไปยังต้นทางให้หยุดผลิตงานเมื่อ queue เต็ม |
| Idempotent worker | "รันซ้ำได้อย่างปลอดภัย" | task ที่ถูกประมวลผลสองครั้งให้ผลลัพธ์เดียวกัน จำเป็นเพราะ worker อาจ crash กลางคัน |
| Durable queue | "รอดจาก crash" | queue ที่มีดิสก์หรือที่เก็บข้อมูลแบบ replicate รองรับ task จะไม่สูญหายเมื่อ worker crash |
| Matrix framework | "swarm แบบ message-passing เต็มรูปแบบ" | ทั้ง data flow และ control flow เป็นข้อความที่ serialize แล้วอยู่บน distributed queue |

## อ่านเพิ่มเติม (Further Reading)

- [LangGraph workflows and agents — Swarm Architecture](https://docs.langchain.com/oss/python/langgraph/workflows-agents) — รองรับ swarm อย่างชัดเจน
- [Matrix — A Decentralized Framework for Multi-Agent Systems](https://arxiv.org/abs/2511.21686) — swarm แบบ message-passing เต็มรูปแบบ
- [Anthropic engineering — why supervisor not swarm in Research](https://www.anthropic.com/engineering/multi-agent-research-system) — เหตุผลที่ระบบ production ระบบหนึ่งเลือกใช้ supervisor แทน swarm อย่างชัดเจน
- [AutoGen v0.4 actor-model docs](https://microsoft.github.io/autogen/stable/) — การเขียนใหม่แบบ actor ที่ขับเคลื่อนด้วย event ซึ่งใกล้เคียง swarm มากกว่า GroupChat ของ v0.2
