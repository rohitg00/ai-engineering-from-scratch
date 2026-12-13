# การประเมินผลและเบนช์มาร์กสำหรับการประสานงาน (Evaluation and Coordination Benchmarks)

> เบนช์มาร์กห้าตัวจากปี 2025-2026 ครอบคลุมพื้นที่การประเมินผล multi-agent **MultiAgentBench / MARBLE** (ACL 2025, arXiv:2503.01935) ประเมินโครงสร้างเครือข่ายแบบ star/chain/tree/graph ด้วย milestone KPI; **graph เหมาะที่สุดสำหรับงานวิจัย** และ cognitive planning ช่วยเพิ่มอัตราการบรรลุ milestone ราว 3% **COMMA** ประเมินการประสานงานแบบ multimodal และ asymmetric-information; โมเดลระดับสูงที่สุด รวมถึง GPT-4o ยังเอาชนะ random baseline ไม่ได้ **MedAgentBoard** (arXiv:2505.12371) ครอบคลุมงานทางการแพทย์สี่หมวด และมักพบว่า multi-agent ไม่ได้เหนือกว่า single-LLM เสมอไป **AgentArch** (arXiv:2509.10769) ทดสอบสถาปัตยกรรม enterprise agent ที่รวม tool-use + memory + orchestration เข้าด้วยกัน **SWE-bench Pro** ([arXiv:2509.16941](https://arxiv.org/abs/2509.16941)) มี 1865 ปัญหาจาก 41 repo ครอบคลุมแอปธุรกิจ บริการ B2B และเครื่องมือสำหรับนักพัฒนา; โมเดลชั้นนำทำคะแนนบน Pro ได้ราว 23% เทียบกับ 70%+ บน Verified ซึ่งเป็นการตรวจสอบความจริงเรื่อง contamination **Claude Opus 4.7** (เมษายน 2026) รายงานผล **64.3%** บน Pro โดยใช้การประสานงานแบบ agent-teams อย่างชัดเจน (ยังไม่มีแหล่งหลักจาก Anthropic ที่เผยแพร่ ให้ถือว่าเป็นผลเบื้องต้น); Verdent (agent scaffold) ได้ **76.1% pass@1** บน Verified ([Verdent technical report](https://www.verdent.ai/blog/swe-bench-verified-technical-report)) **AAAI 2026 Bridge Program WMAC** (https://multiagents.org/2026/) เป็นจุดรวมของชุมชนในปี 2026 บทเรียนนี้ต่อยอดจากเมตริกของ MARBLE, รัน sweep เปรียบเทียบ topology กับเมตริก และยืนยันกฎว่า "แค่ผ่าน SWE-bench Verified ไม่ใช่หลักฐานของการ generalize"

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 15 (Voting and Debate Topology), Phase 16 · 23 (Failure Modes)
**Time:** ~75 minutes

## ปัญหา (Problem)

เมื่อมีเปเปอร์อ้างว่า "ระบบ multi-agent ของเรายอดเยี่ยมกว่า" คำถามคือ ดีกว่าอะไร ในอะไร และวัดอย่างไร ยุคการประเมิน multi-agent ในปี 2023-2024 วุ่นวายมาก ทุกคนเลือกเมตริก baseline และชุดงานของตัวเอง เบนช์มาร์กในปี 2025-2026 ได้วางโครงสร้างให้เป็นระเบียบ

หากไม่มีเบนช์มาร์กที่ใช้ร่วมกัน คุณจะเปรียบเทียบระบบ multi-agent สองระบบได้อย่างมีความหมายไม่ได้ ที่แย่กว่านั้นคือ หากไม่มีเบนช์มาร์กแบบ hold-out โมเดลชั้นนำอาจเกิด contamination ได้ SWE-bench Verified กลายเป็นส่วนหนึ่งของ training corpus บางส่วนภายในกลางปี 2025 คะแนนของโมเดลชั้นนำจึงพองขึ้น และ Pro ถูกออกแบบมาเพื่อเป็นการตรวจสอบความจริงที่ไม่มี contamination

บทเรียนนี้ไล่ดูเบนช์มาร์กมาตรฐานห้าตัวของปี 2026 ระบุว่าแต่ละตัววัดอะไร และสอนให้คุณอ่านข้ออ้างเกี่ยวกับเบนช์มาร์กอย่างมีวิจารณญาณ

## แนวคิด (Concept)

### MultiAgentBench (MARBLE) — ACL 2025

arXiv:2503.01935 ประเมินโครงสร้างการประสานงานสี่แบบ (star, chain, tree, graph) บนงานวิจัย การเขียนโค้ด และการวางแผน KPI แบบ milestone ติดตามความคืบหน้าบางส่วน ไม่ใช่แค่ผลสำเร็จขั้นสุดท้าย

ผลที่วัดได้:

- โครงสร้าง **Graph** เหมาะที่สุดสำหรับสถานการณ์งานวิจัย เพราะรองรับการวิจารณ์แบบ any-to-any
- **Chain** เหมาะที่สุดสำหรับการเขียนโค้ดแบบปรับปรุงทีละขั้น
- **Star** เหมาะที่สุดสำหรับการรวมข้อเท็จจริงอย่างรวดเร็ว
- **Coordination tax** ปรากฏเมื่อจำนวน agent เกินราว 4 ตัวบน graph
- **Cognitive planning** เพิ่มอัตราการบรรลุ milestone ราว 3% ข้ามโครงสร้างทั้งหมด

ใช้เมื่อ: คุณต้องการเปรียบเทียบโครงสร้างการประสานงานแบบเทียบกันได้ตรง ๆ repo ของ MARBLE (https://github.com/ulab-uiuc/MARBLE) มี evaluator ให้ใช้

### COMMA — multimodal asymmetric information

ครอบคลุมงานที่ agent มี modality ของการสังเกตต่างกันและต้องประสานงานโดยไม่แชร์ข้อมูลทั้งหมด ผลที่รายงานทำให้ไม่สบายใจ: โมเดลชั้นนำ รวมถึง GPT-4o ยังเอาชนะ **random baseline** ในการทำงานร่วมกันระหว่าง agent บน COMMA ไม่ได้ สัญญาณที่ได้คือ multi-agent ที่ทำงานกับหลาย modality ยังได้รับการเทรนและประเมินน้อยเกินไป LLM จัดการความร่วมมือแบบ modality เดียวได้พอใช้ แต่การประสานงานข้าม modality พังลง

ใช้เมื่อ: ระบบของคุณมีการประสานงานแบบ multimodal หรือ asymmetric-information ผลลัพธ์เป็นศูนย์ของ COMMA เป็นคำเตือนให้วัดผลก่อนอ้างว่าได้ผล

### MedAgentBoard — การทดสอบความทนทานเชิงโดเมน

arXiv:2505.12371 มีงานทางการแพทย์สี่หมวด: การวินิจฉัย การวางแผนการรักษา การสร้างรายงาน และการสื่อสารกับผู้ป่วย เปรียบเทียบ multi-agent กับ single-LLM และระบบ rule-based แบบดั้งเดิม

ข้อค้นพบ: multi-agent **ไม่ได้** เหนือกว่า single-LLM ในหมวดส่วนใหญ่ ข้อได้เปรียบของ multi-agent แคบมาก การแตกงานย่อยช่วยเมื่อ subtask แยกจากกันได้ชัดเจน (การวินิจฉัย + การรักษา) แต่กลับเป็นผลเสียเมื่อค่าใช้จ่ายด้านการประสานงานมากกว่าประโยชน์จากการเชี่ยวชาญ (การสร้างรายงาน)

ใช้เมื่อ: โดเมนของคุณมี single-LLM baseline ที่ชัดเจน หากบทเรียนของ MedAgentBoard ใช้ได้ทั่วไป ระบบ multi-agent จำนวนมากที่ถูกเสนอก็ออกแบบเกินความจำเป็น

### AgentArch — สถาปัตยกรรม enterprise

arXiv:2509.10769 ครอบคลุมสภาพแวดล้อม enterprise ที่มี tool use, memory และ orchestration ซ้อนกัน เบนช์มาร์กแยกผลของแต่ละชั้นออกมา: การเพิ่ม tool ช่วยได้เท่าไร การเพิ่ม memory ช่วยได้เท่าไร การเพิ่ม multi-agent orchestration ช่วยได้เท่าไร

ใช้เมื่อ: คุณกำลังออกแบบ enterprise agent stack และต้องพิสูจน์ความจำเป็นของแต่ละชั้น AgentArch ช่วยหลีกเลี่ยงการซื้อฟีเจอร์ที่คุณไม่สามารถวัดคุณค่าได้

### SWE-bench Pro — การตรวจสอบความจริง

arXiv:2509.16941 มี 1865 ปัญหาจาก 41 repository ครอบคลุมแอปธุรกิจ บริการ B2B และเครื่องมือสำหรับนักพัฒนา ถูกออกแบบให้ **ไม่มี contamination** ด้วย training cutoff ที่ใหม่กว่า โมเดลชั้นนำทำคะแนนบน Pro ได้ราว 23% เทียบกับ 70%+ บน Verified ช่องว่างนี้คือสัญญาณของ contamination

คะแนนเดือนเมษายน 2026:
- Claude Opus 4.7 บน Pro: **64.3%** (รายงานพร้อมการประสานงานแบบ agent-teams อย่างชัดเจน ยังไม่มีแหล่งหลักจาก Anthropic ที่เผยแพร่ ให้ถือว่าเป็นผลเบื้องต้น)
- Verdent (agent scaffold) บน Verified: **76.1% pass@1** ([technical report](https://www.verdent.ai/blog/swe-bench-verified-technical-report))
- คะแนนดิบของโมเดลชั้นนำบน Pro โดยไม่มี agent scaffolding: ราว 23-35% ([SWE-bench Pro paper](https://arxiv.org/abs/2509.16941))

สรุปคือ "เราเอาชนะ SWE-bench Verified ได้" ไม่ใช่หลักฐานของความสามารถอีกต่อไป Pro คือการทดสอบชี้ขาดในปัจจุบัน การใช้ agent-teams scaffolding ให้ผลเพิ่มที่วัดได้บน Pro (ราว 30-40 จุด) ซึ่งเป็นหนึ่งในหลักฐานเชิงประจักษ์ที่แข็งแกร่งที่สุดสำหรับการประสานงานแบบ multi-agent ในปี 2026

### AAAI 2026 WMAC

AAAI 2026 Bridge Program — Workshop on Multi-Agent Coordination (https://multiagents.org/2026/) เป็นจุดรวมของชุมชนในปี 2026 สำหรับงานวิจัย multi-agent AI เอกสารที่ได้รับการตอบรับและ proceedings ของ workshop คือเวทีมาตรฐานสำหรับการประเมินวิธีการใหม่ ให้ยึดข้ออ้างที่ได้รับการตอบรับจาก WMAC มากกว่า arXiv preprint เมื่อต้องตัดสินใจเรื่อง production

### อ่านข้ออ้างเกี่ยวกับเบนช์มาร์กอย่างมีวิจารณญาณ — เช็กลิสต์ปี 2026

เมื่อมีคนอ้างผลลัพธ์ของ multi-agent:

1. **เบนช์มาร์กไหน split ไหน?** SWE-bench Verified กับ Pro แตกต่างกันมาก ตัวเลขที่รายงานบน split ผิดไม่มีค่าอะไรเลย
2. **ตรวจ contamination** เบนช์มาร์กถูกปล่อยหลัง training cutoff ของโมเดลหรือไม่ ถ้าไม่ ให้ระวังไว้ก่อน
3. **เทียบกับ baseline** เทียบกับ single-LLM, เทียบกับ random, เทียบกับงาน multi-agent ก่อนหน้า ไม่ใช่ "เทียบกับเวอร์ชันที่ไม่ได้ tune ของระบบเดียวกัน"
4. **ความมีนัยสำคัญทางสถิติ** จำนวนการทดลอง N, p-value, confidence interval โมเดลชั้นนำมีความแปรปรวนสูง การรันครั้งเดียวทำให้เข้าใจผิดได้
5. **ความหลากหลายของงาน** งานเดียวหรือหลายงาน? การ generalize สำคัญต่อการใช้งานจริง
6. **เปิดเผยค่าใช้จ่าย** จำนวน token ต่องาน และเวลา wall-clock คำตอบ 90% ที่มีต้นทุน 20 เท่าเป็นการตัดสินใจทางธุรกิจ ไม่ใช่ข้ออ้างด้านความสามารถ

### สิ่งที่เบนช์มาร์กทั้งหมดวัดได้ไม่ดี

- **การประสานงานระยะยาว** หลายวันของการโต้ตอบแบบ wall-clock เบนช์มาร์กปัจจุบันทั้งหมดรันระยะสั้น
- **ความทนทานต่อการโจมตี** จะเกิดอะไรขึ้นเมื่อ agent ตัวหนึ่งเป็นอันตรายหรือถูกบุกรุก
- **Drift เมื่อใช้งานจริง** เบนช์มาร์กเป็นแบบคงที่ แต่ distribution ของ production เปลี่ยนไป
- **ประสิทธิภาพที่ normalize ด้วยต้นทุน** เบนช์มาร์กส่วนใหญ่รายงานความแม่นยำดิบ ไม่ใช่ความแม่นยำต่อดอลลาร์

การสร้างเบนช์มาร์กภายในของคุณเองสำหรับแกนที่คุณใส่ใจจริง ๆ มักเป็นทางเลือกที่ถูกต้อง

```figure
a5-bench-gap
```

## ลงมือสร้าง (Build It)

`code/main.py` เป็นการเดินดูแบบไม่โต้ตอบ:

- จำลองระบบ multi-agent 3 ระบบบนงานทดสอบง่าย ๆ
- คำนวณเมตริก milestone แบบ MARBLE สำหรับแต่ละระบบ
- รันการตรวจ contamination โดยกันงานบางส่วนออกจากชุด "training"
- เปรียบเทียบกับ random baseline อย่างชัดเจน
- พิมพ์ scorecard สำหรับข้ออ้างเกี่ยวกับเบนช์มาร์ก

รัน:

```bash
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์ที่คาดหวัง: scorecard ของระบบที่มีความแม่นยำดิบ milestone achievement ต้นทุนต่องาน ผลต่างจาก random baseline และหมายเหตุการตรวจ contamination

## ใช้งาน (Use It)

`outputs/skill-benchmark-reader.md` อ่านข้ออ้างเกี่ยวกับเบนช์มาร์ก multi-agent ใด ๆ และใช้เช็กลิสต์การตรวจสอบ ผลลัพธ์: เกรดและข้อควรระวัง

## นำขึ้นระบบจริง (Ship It)

วินัยในการประเมินผลสำหรับ production:

- **สร้างเบนช์มาร์กภายใน** ที่สะท้อน distribution ของ production จริงของคุณ เบนช์มาร์กสาธารณะช่วยให้ข้อมูล แต่ไม่สามารถแทนที่ได้
- **ใส่ random baseline** ในทุกการเปรียบเทียบ หากคุณเอาชนะ random ได้ไม่มากในงานประสานงาน งานนั้นอาจถูกกำหนดไว้ไม่ดี
- **รายงานต้นทุนควบคู่กับความแม่นยำ** ทั้ง token cost และ wall-clock ทีม ops ต้องการทั้งสองอย่าง
- **สร้างเบนช์มาร์กใหม่ทุกไตรมาส** distribution ของ production เปลี่ยนไป เบนช์มาร์กที่เก่าจะให้ข้อมูลที่ผิด
- **หลีกเลี่ยงการ overfit กับเบนช์มาร์กที่เผยแพร่** หากทีมของคุณกำลังเพิ่มประสิทธิภาพเพื่อตัวเลขของ SWE-bench Pro โดยเฉพาะ ประสิทธิภาพบน production จะถดถอย
## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แล้วระบุว่าในสามระบบจำลอง ระบบใดมี cost-per-milestone ดีที่สุด ผลนี้ตรงกับระบบที่มี raw accuracy สูงสุดหรือไม่
2. อ่าน MultiAgentBench (arXiv:2503.01935) สำหรับโดเมนงานของคุณเอง ให้ตัดสินใจว่า MARBLE จะแนะนำ topology ใดในสี่แบบ และอธิบายเหตุผลจากผลลัพธ์ในเปเปอร์
3. อ่านเปเปอร์ SWE-bench Pro อะไรที่ทำให้ benchmark นี้ทนต่อ contamination โดยเฉพาะ และเทคนิคเดียวกันนี้นำไปใช้กับ benchmark อื่นที่คุณสนใจได้หรือไม่
4. อ่านผลการค้นพบของ COMMA เรื่องการประสานงานแบบ multimodal ออกแบบงานประสานงานแบบ multimodal ที่เรียบง่ายซึ่งคุณสามารถเพิ่มเข้าไปใน benchmark ภายในของคุณได้ อะไรจะถือว่าเป็นสัญญาณที่มีประโยชน์
5. นำ checklist สำหรับตรวจสอบข้ออ้างของ benchmark ไปใช้กับผลลัพธ์หลักของเปเปอร์ multi-agent ล่าสุดหนึ่งฉบับ คุณจะให้เกรดกับข้ออ้างนั้นเท่าไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| MARBLE | "MultiAgentBench" | ACL 2025; topology แบบ star/chain/tree/graph พร้อม milestone KPIs |
| COMMA | "benchmark แบบ multimodal" | การประสานงาน multimodal แบบข้อมูลไม่สมมาตร; frontier models ทำได้แย่กว่าการเดาแบบสุ่ม |
| MedAgentBoard | "การทดสอบความเครียดตามโดเมน" | สี่หมวดทางการแพทย์; มักพบว่า multi-agent ไม่ได้เหนือกว่า single-LLM อย่างชัดเจน |
| AgentArch | "benchmark สำหรับองค์กร" | ชั้นของ tools + memory + orchestration ซ้อนกัน |
| SWE-bench Pro | "ทนต่อ contamination" | 1865 ปัญหา, 41 repos; ~23% เทียบกับ 70%+ บน Verified (สัญญาณของ contamination) |
| Milestone achievement | "ให้คะแนนบางส่วน" | benchmark ที่ให้คะแนนจากความคืบหน้า ไม่ใช่แค่ความสำเร็จสุดท้าย |
| Contamination | "benchmark หลุดเข้าไปในข้อมูลเทรน" | หลังเผยแพร่ benchmark มักหลุดเข้าไปในชุดข้อมูลเทรน ทำให้คะแนนสูงเกินจริง |
| WMAC | "โปรแกรม Bridge ของ AAAI 2026" | workshop เรื่อง Multi-Agent Coordination; จุดรวมของชุมชน |

## อ่านเพิ่มเติม (Further Reading)

- [MultiAgentBench / MARBLE](https://arxiv.org/abs/2503.01935) — benchmark ด้าน topology พร้อม milestone KPIs
- [MARBLE repository](https://github.com/ulab-uiuc/MARBLE) — implementation อ้างอิง
- [MedAgentBoard](https://arxiv.org/abs/2505.12371) — การทดสอบความเครียดตามโดเมน; multi-agent มักไม่ได้เหนือกว่าอย่างชัดเจน
- [AgentArch](https://arxiv.org/abs/2509.10769) — สถาปัตยกรรม agent สำหรับองค์กร
- [SWE-bench leaderboards](https://www.swebench.com/) — คะแนน Verified และ Pro ของ frontier models
- [AAAI 2026 WMAC](https://multiagents.org/2026/) — จุดรวมของชุมชนในปี 2026
