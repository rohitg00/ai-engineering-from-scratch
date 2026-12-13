# Failure Modes — MAST, Groupthink, Monoculture, Cascading Errors

> อนุกรมวิธาน (taxonomy) อ้างอิงสำหรับปี 2026 คือ **MAST** (Cemri et al., NeurIPS 2025, arXiv:2503.13657) ซึ่งได้มาจาก 1642 execution traces ของ 7 MAS แบบ open-source ที่ทันสมัยที่สุด และแสดงให้เห็น **อัตราความล้มเหลว 41–86.7%** มีหมวดหลักสามหมวด: **Specification Problems** (41.77%) — บทบาทคลุมเครือ คำจำกัดความงานไม่ชัดเจน; **Coordination Failures** (36.94%) — การสื่อสารขาดหาย state ไม่ซิงก์; **Verification Gaps** (21.30%) — ไม่มีการตรวจสอบความถูกต้อง ไม่มีการตรวจคุณภาพ ตระกูล **Groupthink** (arXiv:2508.05687) เพิ่มเติม: monoculture collapse (โมเดลพื้นฐานเดียวกัน → ความล้มเหลวที่สัมพันธ์กัน), conformity bias (agent เสริมความผิดพลาดของกันและกัน), deficient theory of mind, mixed-motive dynamics, cascading reliability failures ตัวอย่าง cascading: retry storm ที่ความล้มเหลวของการชำระเงินทำให้เกิดการ retry ของคำสั่งซื้อ ซึ่งไปกระตุ้นการ retry ของสินค้าคงคลัง จนทำให้ inventory service ล่ม (โหลด 10 เท่าในไม่กี่วินาที — ต้องใช้ circuit breakers) Memory poisoning: hallucination ของ agent หนึ่งเข้าสู่ shared memory แล้ว agent ปลายน้ำมองว่าเป็นข้อเท็จจริง ความแม่นยำค่อย ๆ ลดลง ทำให้การหา root cause ยากลำบาก **STRATUS** (NeurIPS 2025) รายงานว่าอัตราความสำเร็จในการบรรเทาปัญหาเพิ่มขึ้น 1.5 เท่า ผ่าน detection / diagnosis / validation agents เฉพาะทาง บทเรียนนี้ถือว่า failure modes เป็นเป้าหมายทางวิศวกรรมชั้นหนึ่ง

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 13 (Shared Memory), Phase 16 · 14 (Consensus and BFT), Phase 16 · 15 (Voting and Debate Topology)
**Time:** ~75 minutes

## ปัญหา (Problem)

Multi-agent systems ล้มเหลว 41-86.7% ของเวลาในงานจริง (Cemri et al. 2025 วัดค่านี้จาก MAS แบบ open-source 7 ระบบ) ปัญหานี้ดีบักไม่ได้ด้วยการ "เพิ่ม agent เข้าไปอีก" ความล้มเหลวมีสาเหตุเชิงโครงสร้าง อนุกรมวิธาน MAST ให้หมวดหมู่กับคุณ บทเรียนนี้จับคู่แต่ละหมวดกับรูปแบบการตรวจจับ การวินิจฉัย และการบรรเทาปัญหาที่เป็นรูปธรรม เพื่อให้ตัวเลขเหล่านี้ไม่ดูเป็นเรื่องสุ่ม

แนวปฏิบัติการใช้งานจริงในปี 2026 คือการถือว่า failure modes เป็นอินพุตของการออกแบบ สถาปัตยกรรมของคุณจะยังไม่ "ดีพอ" จนกว่าคุณจะชี้ไปที่แต่ละหมวดของ MAST ได้ และบอกชื่อการบรรเทาปัญหาที่คุณนำไปใช้

## แนวคิด (Concept)

### หมวดหมู่ MAST

**Specification Problems (41.77% ของความล้มเหลว).** งานของ agent ไม่ได้ถูกกำหนดอย่างรัดกุมพอ ตัวอย่าง:

- บทบาทคลุมเครือ: agent สองตัวต่างคิดว่าตัวเองเป็นผู้รีวิว
- งานไม่ได้ระบุรายละเอียด: "สรุปข้อความนี้" ทั้งที่ผู้ใช้ต้องการมุมมองเฉพาะ
- เกณฑ์ความสำเร็จเป็นนัย: agent ไม่สามารถบอกได้ว่าตัวเองทำสำเร็จหรือไม่

การบรรเทาปัญหา:
- เขียน role contract ที่ชัดเจน prompt ของแต่ละ agent ต้องระบุทั้งสิ่งที่มันทำ *และสิ่งที่มันไม่ทำ*
- Acceptance tests สำหรับแต่ละงาน ก่อนที่ agent จะเริ่ม ให้กำหนดว่า "เสร็จแล้วหน้าตาเป็นอย่างไร"
- Pre-flight spec check: ให้ agent แยกต่างหากตรวจสอบนิยามของงานก่อนการส่งงาน

**Coordination Failures (36.94%).** การสื่อสารหรือ state ขาดหาย

ตัวอย่าง:
- agent สองตัวอัปเดต shared state โดยไม่มีการซิงโครไนซ์
- ข้อความหายระหว่าง agent (queue ล้มเหลว, timeout)
- State drift: agent A คิดว่างานเสร็จแล้ว ขณะที่ agent B ยังทำงานอยู่

การบรรเทาปัญหา:
- Shared state ที่มี version พร้อม optimistic concurrency
- การยืนยันรับข้อความ (acknowledgment) อย่างชัดเจนสำหรับข้อความสำคัญ (retry จนกว่าจะได้รับ ack)
- Checkpoint สำหรับซิงก์ state เป็นระยะ ตรวจจับ drift ให้เร็ว

**Verification Gaps (21.30%).** ไม่มีการตรวจสอบ output แบบอิสระ

ตัวอย่าง:
- agent หนึ่งอ้างว่าสำเร็จ แต่ไม่มีใครตรวจสอบ
- ห่วงโซ่ของ agent ที่แต่ละตัวเชื่อ output ของตัวก่อนหน้า
- ไม่มี test coverage ครอบคลุมพฤติกรรมที่เกิดขึ้นจากการประกอบรวมกัน

การบรรเทาปัญหา:
- Verifier agent แบบอิสระ (Lesson 13) อ่านอย่างเดียว เข้าถึงแหล่งข้อมูลอย่างเป็นอิสระ
- Handoff contract ที่ชัดเจน: "output ของ A ต้องผ่าน checker C ก่อน B จะเริ่มทำงาน"
- Outcome logging สำหรับการวิเคราะห์ย้อนหลัง

### ตระกูล Groupthink (arXiv:2508.05687)

ความล้มเหลวที่เกี่ยวข้องกันห้าแบบ เมื่อ agent ทำให้เป็นเนื้อเดียวกันหรือเลียนแบบกันและกัน:

**Monoculture collapse.** โมเดลพื้นฐานหรือข้อมูลเทรนชุดเดียวกัน → ความผิดพลาดที่สัมพันธ์กัน เมื่อ agent สามตัวใช้ LLM ตัวเดียวกัน ก็จะใช้ hallucination ร่วมกันด้วย

**Conformity bias.** agent ปรับตัวตามเพื่อนที่เสียงดังที่สุดหรือมั่นใจที่สุด แม้เพื่อนจะผิด

**Deficient ToM.** agent ไม่สามารถจำลองความเชื่อของกันและกันได้ การประสานงานจึงพังทลาย (Lesson 18)

**Mixed-motive dynamics.** agent ที่มีแรงจูงใจไม่ตรงกันทั้งหมดจะเลื่อนไปสู่จุดประนีประนอมตรงกลาง ซึ่งไม่ทำให้ใครพอใจ

**Cascading reliability failures.** รูปแบบความผิดพลาดของส่วนประกอบหนึ่งไปกระตุ้นรูปแบบความผิดพลาดในส่วนประกอบที่ขึ้นต่อกัน

### ตัวอย่าง cascading — retry storm

รูปแบบเหตุการณ์คลาสสิกในปี 2026:

```
payment service fails 10% of requests
   ↓
order agent retries payment (exponential backoff but naive)
   ↓
each retry is a new order-inventory check
   ↓
inventory service sees 2x normal load
   ↓
inventory service starts timing out
   ↓
every order retries inventory check
   ↓
inventory service sees 10x normal load
   ↓
cluster goes down
```

วิธีแก้เป็นแบบคลาสสิก: **circuit breakers** เมื่ออัตราความผิดพลาดของส่วนปลายน้ำเกินเกณฑ์ ให้ตัดวงจรและส่งผลลัพธ์จาก cache หรือค่าเริ่มต้นแทน รวมถึงกำหนดงบ retry สูงสุดต่อคำขอ

Circuit breakers เป็นหนึ่งในไม่กี่การบรรเทาความล้มเหลวของ multi-agent ที่คุณยืมมาใช้ตรง ๆ จากระบบกระจาย (distributed systems) ได้โดยไม่ต้องดัดแปลง

### Memory poisoning (ทบทวนอีกครั้ง)

จาก Lesson 13: hallucination ของ agent หนึ่งกลายเป็นข้อเท็จจริงใน shared memory และ agent ปลายน้ำก็ใช้ข้อเท็จจริงที่ถูกปนเปื้อนนั้นในการให้เหตุผล ในศัพท์ของ MAST นี่คือ verification gap ที่ชั้น shared-memory

อาการที่เห็นคือความแม่นยำลดลงอย่างค่อยเป็นค่อยไป คุณจะไม่ได้เห็นระบบขัดข้อง แต่จะได้เห็น drift ช้า ๆ ที่หา root cause ได้ยาก

การบรรเทาปัญหา: append-only log, provenance, verifier ที่เขียนไม่ได้ ครอบคลุมไว้แล้วใน Lesson 13

### STRATUS — agent เฉพาะทางสำหรับการตรวจจับความล้มเหลว

STRATUS (NeurIPS 2025) รายงานว่าอัตราความสำเร็จในการบรรเทาปัญหาเพิ่มขึ้น 1.5 เท่า เมื่อคุณใช้:

- **Detection agent.** เฝ้าดูรูปแบบของอาการ (ความเห็นไม่ตรงกันสูง, retry พุ่ง, ความแม่นยำลดลง)
- **Diagnosis agent.** จากอาการที่พบ อนุมาน root cause ที่เป็นไปได้จากอนุกรมวิธาน MAST
- **Validation agent.** หลังจากนำการบรรเทาปัญหาไปใช้ ตรวจสอบว่าอาการหายไปจริง

นี่คือการตอบสนองต่อเหตุการณ์แบบ SRE ที่ประยุกต์ใช้กับระบบ agent ทั้งสามบทบาทสามารถเป็น LLM agent ที่มี prompt เฉพาะทางได้ทั้งหมด

### การตรวจสอบความล้มเหลว (failure-mode audit)

แนวปฏิบัติที่ดีที่สุดในปี 2026 คือการทำ failure-mode audit ทุกไตรมาส และทุกครั้งที่มี major release:

1. **สุ่มตัวอย่าง trace.** เก็บ execution traces จริงประมาณ 1000 รายการ
2. **จัดหมวดหมู่.** สำหรับความล้มเหลวของแต่ละ trace ให้จับคู่กับหมวดหมู่ MAST + Groupthink
3. **คำนวณอัตราความล้มเหลวรายหมวด.** หมวดใดครอบงำระบบของคุณ
4. **จัดลำดับการบรรเทาปัญหา.** การแก้ไขใดจะกำจัดความล้มเหลวได้มากที่สุด
5. **เลือก 2-3 การบรรเทาปัญหา.** นำไปเขียนและนำไปใช้ จากนั้น audit ซ้ำในไตรมาสถัดไป

วินัยในการทำสิ่งนี้สำคัญกว่าตัวเลือกเฉพาะ หากไม่มี audit ความล้มเหลวจะกลืนไปกับสัญญาณรบกวนและไม่เคยถูกจัดการอย่างเป็นระบบ

### เมื่อระบบล้มเหลวอย่างเงียบ ๆ

หมวดความล้มเหลวที่อันตรายที่สุดคือ silent correctness failure ระบบที่ล้มเหลวอย่างดังสนั่น (crash, exception, alert) สามารถถูกเฝ้าระวังได้ แต่ระบบที่ให้ output ที่ดูสมเหตุสมผลแต่ผิด จะตรวจจับไม่ได้จาก exception logs นี่คือเหตุผลที่ verification gaps เป็นหมวดที่มีต้นทุนต่อความล้มเหลวหนึ่งครั้งสูงที่สุด แม้จะคิดเป็นเพียง 21.30% เมื่อนับจำนวน

ควรลงทุนใน:
- การตรวจสอบโดยมนุษย์แบบสุ่มตัวอย่าง
- regression tests บน golden dataset
- การตรวจสอบข้าม agent (cross-checking) สำหรับ output ที่สำคัญ

### ความล้มเหลวทันทีกับความล้มเหลวแบบค่อยเป็นค่อยไป

ความล้มเหลวบางอย่างเกิดทันที บางอย่างเกิดช้า ความล้มเหลวทันที (timeout, schema mismatch, auth error) ตรวจจับได้ง่ายและมีต้นทุนต่ำ ความล้มเหลวแบบช้า (memory poisoning, monoculture drift, role ambiguity) ตรวจจับและป้องกันได้ยากและมีต้นทุนสูง

การเคลื่อนไหวทางวิศวกรรมในปี 2026 คือการติดตั้ง instrumentation ให้กับ proxy ของความล้มเหลวแบบช้า เพื่อจับ drift ก่อนที่มันจะกลายเป็นข้อผิดพลาดที่มองเห็นได้ อัตราการเห็นพ้อง, อัตรา retry, การกระจายความยาวของ output และ edit distance ระหว่างเวอร์ชันของ agent ที่ต่อเนื่องกัน ล้วนเป็น proxy ที่มีประโยชน์

```figure
a5-retry-cascade
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนขึ้นเพื่อ:

- `FailureTaxonomy` — จัดหมวดหมู่ incident จำลองเข้าสู่หมวด MAST + Groupthink
- `CircuitBreaker` — รูปแบบคลาสสิก; เปิดวงจรเมื่ออัตราความผิดพลาดเกินเกณฑ์
- `RetryStormSimulator` — แสดง cascading failure; เปิด/ปิด circuit breaker
- `DetectionAgent` — symptom matcher แบบ STRATUS ที่เขียนสคริปต์ไว้

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์ที่คาดหวัง:
- retry storm โดยไม่มี circuit breaker: ข้อผิดพลาดของ inventory พุ่งสูงขึ้นมาก (จำลอง)
- มี circuit breaker: จำกัดที่เกณฑ์; ส่งการตอบสนองแบบ degraded-mode
- detection agent ตรวจพบรูปแบบและระบุหมวด MAST

## ใช้งานจริง (Use It)

`outputs/skill-mast-auditor.md` รัน failure-mode audit แบบ MAST บนระบบ multi-agent ตั้งแต่ trace → การจัดหมวดหมู่ → การจัดลำดับการบรรเทาปัญหา

## ส่งมอบสู่ผู้ใช้ (Ship It)

วินัยด้าน failure mode ในการใช้งานจริง:

- **MAST audit ทุกไตรมาส** ไม่ใช่รายปี หมวดหมู่จะเปลี่ยนไปเมื่อระบบของคุณเติบโต
- **Circuit breakers ทุกจุด** สำหรับทุกการเรียกออกไปยังบริการที่ขึ้นต่อกัน ค่าเริ่มต้นของเกณฑ์เปิดวงจรที่อัตราความผิดพลาด 5-10%
- **Golden datasets** ขนาดเล็ก คุณภาพสูง ตรวจสอบด้วยมือ ทำ regression test กับชุดข้อมูลเหล่านี้ทุกสัปดาห์
- **ทีม STRATUS สามตัว** Detection + Diagnosis + Validation agents ที่เฝ้าระวัง production เริ่มด้วย detection agent เพียงตัวเดียว เพิ่ม diagnosis เมื่ออาการมีสัญญาณรบกวนมาก
- **งบความล้มเหลว (failure budget).** SLO ที่ชัดเจนสำหรับอัตราความล้มเหลวรายหมวด เมื่อเกินงบ ให้เริ่มการพูดคุยเรื่องการหยุดส่งงาน (stop-shipping)
## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่า circuit breaker จำกัด retry storm ได้จริง ลองปรับ failure threshold แล้วสังเกต tradeoff ที่เกิดขึ้น
2. เขียน **slow-failure proxy**: วัด agreement rate ของ 3 agent ที่ทำงานขนานกัน เมื่อค่านี้ลดลงอย่างรวดเร็ว ให้ trigger alert จำลอง monoculture drift โดยค่อย ๆ ทำให้ output ของ agent สัมพันธ์กันมากขึ้น
3. อ่าน Cemri et al. (arXiv:2503.13657) เลือกหนึ่งในระบบ MAS ทั้ง 7 ระบบของพวกเขา แล้วจับคู่หมวดความล้มเหลวสามอันดับแรกของระบบนั้นกับ MAST เปรียบเทียบผลกับสิ่งที่ MAST คาดการณ์ไว้ต่างกันอย่างไร
4. อ่านงานวิจัย Groupthink (arXiv:2508.05687) ระบุว่าในห้ารูปแบบ รูปแบบใดตรวจจับได้ยากที่สุดในโปรดักชัน เสนอ proxy metric สำหรับรูปแบบนั้น
5. ออกแบบชุด detection-diagnosis-validation แบบ STRATUS สำหรับระบบ multi-agent ที่คุณรู้จัก ส่วน detection ควรเฝ้าดูอาการ (symptom) ใดบ้าง diagnosis แนะนำ mitigation อะไร และ validation ยืนยันได้อย่างไรว่า mitigation เหล่านั้นใช้ได้ผลจริง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| MAST | “การจำแนกประเภทปี 2026” | Cemri 2025; 3 หมวดหลักและ 14 ประเภทย่อยของความล้มเหลว |
| Specification Problem | “บทบาทไม่ชัดเจน” | งานหรือบทบาทถูกกำหนดไว้ไม่ครบ ทำให้ agent ไม่รู้ว่าต้องทำอะไร |
| Coordination Failure | “สถานะคลาดเคลื่อน” | การสื่อสารหรือการซิงค์ระหว่าง agent ล้มเหลว |
| Verification Gap | “ไม่มีใครตรวจ” | output ถูกยอมรับโดยไม่ผ่านการตรวจสอบอิสระ |
| Groupthink family | “ความล้มเหลวจากความเป็นเนื้อเดียวกัน” | monoculture, conformity, deficient ToM, mixed-motive, cascading |
| Monoculture collapse | “โมเดลเดียวกัน หลอนเหมือนกัน” | ข้อผิดพลาดที่สัมพันธ์กันจาก base model หรือข้อมูลเทรนที่ใช้ร่วมกัน |
| Retry storm | “การขยายความผิดพลาดแบบลูกโซ่” | ความล้มเหลวหนึ่งครั้งทำให้เกิด retry ซึ่งขยายโหลดไปยังส่วนปลายน้ำ |
| Circuit breaker | “ตัดเร็วเมื่ออัตราข้อผิดพลาดสูง” | เปิดเมื่ออัตราข้อผิดพลาดเกินเกณฑ์ แล้วส่งค่าเริ่มต้นกลับทันที |
| STRATUS | “ทีมสามตัวสำหรับตอบสนองเหตุการณ์” | agent ด้าน detection + diagnosis + validation อัตราความสำเร็จของ mitigation สูงขึ้น 1.5 เท่า |
| Memory poisoning | “Hallucination แพร่กระจาย” | ข้อเท็จจริงใน shared memory ถูกปนเปื้อน agent ที่ตามมาจึงให้เหตุผลจากข้อมูลที่ผิด |

## อ่านเพิ่มเติม (Further Reading)

- [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) — อนุกรมวิธาน MAST, NeurIPS 2025
- [Groupthink failures in multi-agent LLMs](https://arxiv.org/abs/2508.05687) — monoculture, conformity และการจำแนกห้าตระกูล
- [STRATUS — specialized agents for MAS incident response](https://neurips.cc/) — รายการใน NeurIPS 2025 proceedings (detection + diagnosis + validation)
- [Release It! — stability patterns (Nygard)](https://pragprog.com/titles/mnee2/release-it-second-edition/) — เอกสารอ้างอิงมาตรฐานสำหรับ circuit breaker
- [Anthropic — Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) — บันทึกรูปแบบความล้มเหลวจากโปรดักชัน
