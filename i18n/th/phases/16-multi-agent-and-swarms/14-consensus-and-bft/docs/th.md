# ฉันทามติและ Byzantine Fault Tolerance สำหรับ Agent (Consensus and Byzantine Fault Tolerance for Agents)

> BFT แบบคลาสสิกของ distributed systems มาเจอกับ LLM ที่มีความสุ่ม ในช่วงปี 2025-2026 มีงานวิจัยสามทิศทางเกิดขึ้น: **CP-WBFT** (arXiv:2511.10400) ถ่วงน้ำหนักแต่ละโหวตด้วย confidence probe; **DecentLLMs** (arXiv:2507.14928) ไม่มี leader โดยให้ worker หลายตัวเสนอคำตอบพร้อมกันและรวมผลด้วย geometric median; **WBFT** (arXiv:2505.05103) รวม weighted voting เข้ากับ Hierarchical Structure Clustering เพื่อแบ่ง node เป็น Core และ Edge ผลลัพธ์เชิงประจักษ์ที่ตรงไปตรงมาจาก "Can AI Agents Agree?" (arXiv:2603.01213) คือ แม้แต่การตกลงกันเรื่องค่าสเกลาร์ก็ยังเปราะบางในปัจจุบัน agent ที่หลอกลวงเพียงตัวเดียวก็ทำให้ Mixture-of-Agents พังได้ BFT จำเป็นแต่ไม่เพียงพอ บทเรียนนี้สร้าง BFT protocol ขั้นต่ำ ฉีดการโจมตีเฉพาะ agent สามแบบ (การโกหกแบบ byzantine, การคล้อยตามแบบประจบ และ monoculture ของความผิดพลาดที่สัมพันธ์กัน) และวัดว่าแต่ละ consensus variant รับมือได้ดีแค่ไหน

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 07 (Society of Mind and Debate), Phase 16 · 13 (Shared Memory)
**Time:** ~75 minutes

## ปัญหา (Problem)

คุณมี LLM agent จำนวน N ตัว แต่ละตัวให้คำตอบของตัวเอง และคำตอบเหล่านั้นไม่ตรงกัน การโหวตแบบเสียงข้างมากเลือกคำตอบผิดได้ เพราะ agent สองตัวมีความสัมพันธ์กัน (ใช้ base model เดียวกัน ข้อมูลเทรนเดียวกัน และความล้มเหลวแบบเดียวกัน) ส่วน agent ตัวที่สามก็ผิดในรูปแบบใหม่โดยบังเอิญ ทำให้เสียงข้างมากนั้นเป็นเสียงข้างมากที่ผิด

ทีนี้เพิ่ม agent ที่หลอกลวงเข้ามา: มันโกหกโดยตั้งใจ หรือ agent ที่ประจบ: มันเห็นด้วยกับคนที่พูดคนสุดท้าย ใน BFT แบบคลาสสิก สมมติฐานคือ node แบบ byzantine มีสัดส่วน `f < n/3` และทำงานแบบไม่คาดเดา แต่ความจริงในปี 2026 คือ LLM node มีความสุ่มแม้ในตอนที่ซื่อสัตย์ มีความสัมพันธ์ข้ามโมเดล และถูกอิทธิพลจาก output ของกันและกัน คุณจึงปฏิบัติกับพวกมันเป็นตัวโหวตอิสระแบบ Bernoulli ไม่ได้

BFT แบบคลาสสิก (PBFT, 1999) ไม่ได้ผิด แต่มันไม่ครบ มันจัดการการพลิกบิตแบบสุ่มได้ แต่จัดการไม่ได้กับกรณี "agent ที่ซื่อสัตย์สามตัวมี hallucination ร่วมกันเพราะใช้ข้อมูลเทรนเดียวกัน" บทเรียนนี้สร้างต่อจากรากฐานของ PBFT และเพิ่มการปรับตัวสามแบบจากปี 2025-2026 ลงไป

## แนวคิด (Concept)

### สิ่งที่ BFT แบบคลาสสิกให้คุณ

Practical Byzantine Fault Tolerance (Castro & Liskov, OSDI 1999) ทนต่อ node แบบ byzantine ได้ `f < n/3` โปรโตคอลมีสามเฟส (pre-prepare, prepare, commit) และสองพริมิทีฟ (ข้อความที่ลงลายมือชื่อ และ quorum certificate) ใช้เพื่อตกลงค่าเดียวกันระหว่าง node ที่ซื่อสัตย์หรือประสงค์ร้ายรวมกัน `n >= 3f + 1` ตัว

การรับประกันของมันแข็งแรง แต่ตั้งอยู่บนสมมติฐานว่า:

1. **ความผิดพลาดเป็นอิสระต่อกัน** node แบบ byzantine ไม่ประสานงานกัน
2. **node ที่ซื่อสัตย์ซื่อสัตย์จริง** ความถูกต้องของ output ที่ซื่อสัตย์ไม่ใช่ปัญหา โปรโตคอลทำหน้าที่แค่ทำให้ความเห็นที่ต่างกันสอดคล้องกันเท่านั้น
3. **คำถามมีคำตอบความจริงที่ยืนยันได้** ฉันทามติในข้อเท็จจริงที่ผิดก็ยังเป็นฉันทามติอยู่

LLM agent ละเมิดทั้งสามข้อ agent สองตัวที่รัน base model เดียวกันมีความผิดพลาดร่วมกัน LLM ที่ "ซื่อสัตย์" ก็ยัง hallucinate ได้ และในคำถามที่กำกวม "ความจริง" คือสิ่งที่ agent ตัดสินใจกันเอง ไม่มี oracle ภายนอกให้อ้างอิง

### การโจมตีสามแบบที่เฉพาะกับ LLM

**การโกหกแบบ byzantine** agent หนึ่งตัวให้คำตอบที่ผิดโดยตั้งใจ BFT แบบคลาสสิกรับมือกับเรื่องนี้ได้ถ้า `f < n/3`

**การคล้อยตามแบบประจบ** agent หนึ่งตัวอ่านคำตอบของคนอื่นก่อนโหวต และเห็นด้วยกับคนที่พูดคนสุดท้าย มันไม่ได้มีเจตนาร้าย แต่มีความสัมพันธ์กับเสียงที่ดังที่สุด BFT แบบคลาสสิกป้องกันเรื่องนี้ไม่ได้ เพราะ agent ตัวนั้นผ่านการตรวจลายมือชื่อทุกครั้ง

**monoculture ของความผิดพลาดที่สัมพันธ์กัน** agent สามตัวใช้ base model เดียวกัน พวกมัน hallucinate คำตอบที่ผิดแบบเดียวกัน เสียงข้างมากจึงผิด BFT แบบคลาสสิกช่วยไม่ได้ เพราะทั้งสามตัว "ซื่อสัตย์" และเห็นตรงกัน

### การตอบสนองในปี 2025-2026

**CP-WBFT** (arXiv:2511.10400) — Confidence-Probed Weighted BFT ผู้โหวตแต่ละคนแนบ confidence probe ไปกับคำตอบ (เป็นความน่าจะเป็นที่รายงานเอง หรือการทำนายจาก calibration model แยกต่างหาก) น้ำหนักโหวตปรับตามความมั่นใจ รายงานว่าปรับปรุง BFT ได้ +85.71% บน complete graph ใช้บรรเทา: การคล้อยตามแบบประจบ (agent ที่คล้อยตามมักมีความมั่นใจต่ำในตำแหน่งที่ตัวเองเสนอ)

**DecentLLMs** (arXiv:2507.14928) — ไม่มี leader Worker agent เสนอคำตอบพร้อมกัน evaluator agent ให้คะแนนข้อเสนอ คำตอบสุดท้ายคือ geometric median ของตำแหน่งที่ได้คะแนน ทำงานได้ดีเมื่อ `f < n/2` ใช้บรรเทา: การโกหกแบบ byzantine และความผิดพลาดที่สัมพันธ์กัน (geometric median ทนต่อค่าผิดปกติ และดึงเข้าหากลุ่มที่หนาแน่น ไม่ใช่ค่าเฉลี่ยที่เอนไปตามอคติของโมเดล)

**WBFT** (arXiv:2505.05103) — Weighted BFT with Hierarchical Structure Clustering น้ำหนักโหวตถูกกำหนดจากคุณภาพของคำตอบบวกกับคะแนนความไว้ใจที่เรียนรู้จากประวัติ แบ่ง agent เป็น Core และ Edge โดย Core ต้องบรรลุฉันทามติก่อน และ Edge ทำตาม ใช้บรรเทา: ปัญหาการขยายระบบ (ฉันทามติของ Core มีขนาดเล็กและเร็ว) และบางส่วนของ monoculture (เลือก Core ให้หลากหลายได้)

### เชิงประจักษ์: "Can AI Agents Agree?" (arXiv:2603.01213)

งานวิจัยนี้วัดการตกลงกันแบบสเกลาร์ (LLM agent ตกลงค่าตัวเลขค่าเดียว) ข้ามโมเดลชั้นนำหลายตัว ผลที่ได้น่าอึดอัด:

- แม้ไม่มีศัตรู LLM agent ก็ยังไม่ตรงกันในคำถามแบบสเกลาร์ในอัตราเกิน 30% บน benchmark หลายตัว
- agent เพียงตัวเดียวที่รับบทหลอกลวงสามารถดึงฉันทามติของ Mixture-of-Agents ให้เบี่ยงออกจาก baseline ที่ซื่อสัตย์ได้มากกว่า 40 จุดเปอร์เซ็นต์
- อัตราการไม่ตรงกันสัมพันธ์กับความหลากหลายของโมเดล ensemble ที่ต่างกันจะไม่ตรงกันมากกว่า ensemble ที่เหมือนกัน (ดี: ความผิดพลาดไม่สัมพันธ์กัน) แต่ก็เข้าสู่การตกลงกันช้ากว่า (ไม่ดี: ใช้เวลานานกว่าจะได้ฉันทามติ)

บทสรุปคือ BFT ให้กลไกสำหรับจัดแนว output แต่ไม่ได้บอกคุณว่า output ที่จัดแนวแล้วนั้นถูกหรือไม่ ต้องรวมกับการตรวจสอบ (Phase 16 · 08 role specialization), ความหลากหลาย (Phase 16 · 15 debate variants) และ evaluator agent (Phase 16 · 24 benchmarks)

### โปรโตคอลหลักที่ลดให้เหลือแกนกลาง

รอบ BFT ขั้นต่ำสำหรับ LLM agent:

```
1. task arrives; each agent i produces answer a_i
2. each agent attaches confidence probe c_i in [0, 1]
3. aggregator collects (a_i, c_i) from all n agents
4. aggregator groups by semantic cluster (equivalent answers)
5. aggregator computes weight for each cluster C:
     w(C) = sum_{i in C} c_i
6. winner = cluster with max weight, if max > threshold * sum(c_i)
   else: retry or escalate
7. minority clusters logged with provenance for post-hoc audit
```

ขั้นตอน semantic clustering คือจุดพลิกเฉพาะของ LLM "the study reports 4.2%" กับ "4.2% improvement" อยู่ในคลัสเตอร์เดียวกัน การตรวจสอบความเท่ากันของสตริงแบบง่ายจะพลาดเรื่องนี้ ในงานจริง ให้ใช้ embedding model ราคาถูกหรือทำ canonicalization อย่างชัดเจน

### การปรับ threshold

พารามิเตอร์ `threshold` กำหนดว่าเมื่อใดควรยอมรับและเมื่อใดควรลองใหม่ ต่ำเกินไป: คุณจะยอมรับเสียงข้างมากที่อ่อนแอ สูงเกินไป: คุณจะไม่ยอมรับอะไรเลย ช่วงเชิงประจักษ์คือ 0.5-0.67 สำหรับ `n=5-7` agent และสูงกว่านั้นสำหรับ `n` ขนาดเล็ก ถ้าต่ำกว่า threshold ให้ส่งต่อให้มนุษย์หรือไปยัง ensemble ของ agent ชุดอื่น

### ที่ที่ฉันทามติไม่ช่วยอะไร

- **คำถามที่กำกวม** ถ้าคำถามไม่มีคำตอบความจริง ฉันทามติก็คือความเห็น ให้เรียกมันแบบนั้น
- **คำถามที่ประกอบกัน** "เขียนโค้ดแล้วอธิบาย" มีสองคำตอบ ให้โหวตแต่ละส่วนแยกกัน
- **การโต้แย้งหลายรอบแบบปรปักษ์** ถ้า agent สังเกตรอบก่อนหน้าและเลียนแบบกัน (debate ของ Du 2023) พวกมันจะเริ่มเห็นด้วยกันโดยไม่สนความจริง จำกัดจำนวนรอบ (โดยทั่วไป 2-3 รอบ)

```figure
swarm-consensus-wave
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `AgentVoter` — นโยบายแบบ scripted ที่ให้ (answer, confidence)
- `MajorityVote` — plurality แบบคลาสสิก
- `CPWBFT` — การโหวตแบบถ่วงน้ำหนักตามความมั่นใจพร้อม semantic clustering
- `DecentLLMs` — การรวมผลด้วย geometric median บนข้อเสนอที่ได้คะแนน
- `Scenario` — รัน aggregator แต่ละตัวภายใต้รูปแบบการโจมตีสามแบบ

รูปแบบการโจมตีที่ implement:

1. `byzantine`: agent หนึ่งตัวโกหกพร้อมความมั่นใจสูง
2. `sycophancy`: agent หนึ่งตัวคัดลอกคำตอบแรกที่เห็น พร้อมความมั่นใจที่ตรงกัน
3. `monoculture`: agent สามตัวมีคำตอบผิดร่วมกัน (ความผิดพลาดที่สัมพันธ์กัน) พร้อมความมั่นใจปานกลาง

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์ที่คาดหวัง: ตาราง (attack, aggregator) -> คำตอบสุดท้าย พร้อมไฮไลต์คำตอบที่ถูกต้อง Plurality ล้มเหลวในกรณี monoculture การถ่วงน้ำหนักด้วยความมั่นใจของ CPWBFT บรรเทาการประจบ และ geometric median ของ DecentLLMs ดึงเข้าหากลุ่มที่ซื่อสัตย์เมื่อ monoculture มีน้อยกว่าครึ่งหนึ่งของประชากร

## นำไปใช้ (Use It)

`outputs/skill-consensus-designer.md` ออกแบบ consensus protocol สำหรับ multi-agent ensemble: วิธี clustering, การถ่วงน้ำหนัก, threshold และนโยบายการส่งต่อสำหรับรอบที่ต่ำกว่า threshold

## นำขึ้นระบบจริง (Ship It)

ก่อนนำ consensus mechanism ใดขึ้นระบบจริง:

- **ทดสอบการโจมตีด้วยอย่างน้อยสามรูปแบบข้างต้น** protocol ของคุณควรล้มเหลวอย่างคาดการณ์ได้ ไม่ใช่ล้มเหลวอย่างเงียบ ๆ
- **บันทึกทุก minority cluster พร้อม provenance** minority cluster คือระบบเตือนภัยล่วงหน้าสำหรับความผิดพลาดที่สัมพันธ์กัน
- **บังคับจำนวนรอบให้จำกัด** ไม่มี "ถกเถียงต่อจนกว่าจะตกลงกัน" เพราะนั่นให้รางวัลกับการประจบ
- **แยกการตกลงกันออกจากความถูกต้อง** ส่ง output ของฉันทามติไปยัง verifier และ verifier ต้องเป็นอิสระจาก ensemble
- **ติดตามอัตราการตกลงกัน** ถ้าเพิ่มขึ้นอย่างรวดเร็วแสดงว่ามี conformity bias ถ้าลดลงอย่างรวดเร็วแสดงว่าโมเดลเกิด drift
## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่า plurality ล้มเหลวต่อการโจมตีแบบ monoculture แต่ CPWBFT บรรเทาได้บางส่วนเมื่อ confidence ของ monoculture ต่ำกว่า 0.7
2. เพิ่มรูปแบบการโจมตีที่สี่: **silent abstention** — เอเจนต์หนึ่งตัวปฏิเสธที่จะตอบ ("I don't know") แต่ละ aggregator ควรจัดการการ abstain อย่างไร เขียนตัวเลือกของคุณลงไป
3. เปลี่ยน semantic clustering จาก string canonicalization เป็น embedding-similarity (ใช้โมเดล embedding แบบ open-source ตัวไหนก็ได้) การโจมตีแบบ sycophancy จะเปลี่ยนไปอย่างไร
4. อ่าน CP-WBFT (arXiv:2511.10400) เขียนขั้นตอน confidence-probe calibration (ให้โมเดล calibration แยกต่างหากตรวจ confidence ที่แต่ละเอเจนต์รายงานเอง) วัดค่าความแม่นยำที่เพิ่มขึ้นในสถานการณ์ monoculture
5. อ่าน "Can AI Agents Agree?" (arXiv:2603.01213) ทำซ้ำการทดลอง scalar-agreement แบบง่าย: เอเจนต์สามตัว คำถามเชิง scalar หนึ่งข้อ และ prompt แบบ deceptive-persona CPWBFT หรือ DecentLLMs จับได้หรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| BFT | "Byzantine fault tolerance" | โปรโตคอลฉันทามติของ Castro-Liskov ปี 1999 สำหรับการจัดการกับ `f < n/3` ความผิดพลาดแบบ arbitrary |
| Byzantine | "พฤติกรรมไม่ดีอะไรก็ได้" | โหนดที่โกหก ทิ้งข้อความ หรือล้มเหลวแบบเงียบ ๆ ได้ทั้งหมด ยกเว้นการหยุดทำงานอย่างปลอดภัย |
| Confidence probe | "คุณมั่นใจแค่ไหน" | ความน่าจะเป็นที่เอเจนต์รายงานเองหรือโมเดล calibrator ทำนาย ซึ่งแนบไปกับโหวต |
| Semantic clustering | "คำตอบเดียวกัน แต่ใช้คำต่างกัน" | การจัดกลุ่มคำตอบที่เทียบเท่ากันก่อนนับโหวต |
| Geometric median | "จุดศูนย์กลางที่ทนทาน" | จุดที่ทำให้ผลรวมระยะทางไปยังจุดตัวอย่างน้อยที่สุด ทนต่อค่าผิดปกติ ต่างจาก mean |
| Monoculture | "โมเดลเดียวกัน ความล้มเหลวเหมือนกัน" | ความผิดพลาดที่สัมพันธ์กันเมื่อเอเจนต์ใช้ข้อมูลเทรนหรือ base model ร่วมกัน |
| Sycophantic conformity | "คล้อยตามเสียงดังที่สุด" | โหวตของเอเจนต์เอนเอียงไปหาคนที่พูดก่อนหรือพูดดังที่สุด |
| Core/Edge | "BFT แบบลำดับชั้น" | การแบ่ง WBFT: Core ขนาดเล็กทำฉันทามติก่อน แล้วโหนด Edge ตามมา ช่วยจำกัดความหน่วง |

## อ่านเพิ่มเติม (Further Reading)

- [Castro & Liskov — Practical Byzantine Fault Tolerance (OSDI 1999)](https://www.usenix.org/conference/osdi-99/practical-byzantine-fault-tolerance) — รากฐาน
- [CP-WBFT — Confidence-Probe Weighted BFT](https://arxiv.org/abs/2511.10400) — การถ่วงน้ำหนักโหวตตาม confidence
- [DecentLLMs — leaderless multi-agent consensus](https://arxiv.org/abs/2507.14928) — การรวมผลด้วย geometric median
- [WBFT — Weighted BFT with Hierarchical Structure Clustering](https://arxiv.org/abs/2505.05103) — การแบ่ง Core/Edge เพื่อจำกัดความหน่วง
- [Can AI Agents Agree?](https://arxiv.org/abs/2603.01213) — ความเปราะบางของ scalar-agreement และการโจมตีแบบ deceptive-persona
