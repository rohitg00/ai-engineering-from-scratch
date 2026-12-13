# Multi-Agent Debate และการทำงานร่วมกันของหลาย Agent (Multi-Agent Debate and Collaboration)

> Du et al. (ICML 2024, "Society of Minds") ให้โมเดลจำนวน N ตัวเสนอคำตอบแบบอิสระ จากนั้นวิจารณ์กันและกันซ้ำ ๆ เป็นเวลา R รอบ จนลู่เข้าหาคำตอบเดียวกัน วิธีนี้ช่วยเพิ่มความถูกต้องของข้อเท็จจริง การทำตามกฎ และการใช้เหตุผล โทโพโลยีแบบ sparse ประหยัดต้นทุน token มากกว่า full mesh

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 12 (Workflow Patterns), Phase 14 · 05 (Self-Refine and CRITIC)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายโปรโตคอล debate: ผู้เสนอ N ราย, R รอบ, ลู่เข้าหาคำตอบร่วมกัน
- อธิบายว่าทำไม debate จึงช่วยเพิ่มความถูกต้องของข้อเท็จจริง การทำตามกฎ และการใช้เหตุผล
- อธิบายโทโพโลยีแบบ sparse: ไม่จำเป็นที่ debater ทุกตัวต้องเห็นกันและกันทั้งหมด
- เขียน debate ด้วย stdlib บน LLM ที่ถูกสคริปต์ไว้ล่วงหน้า พร้อมเวอร์ชัน full mesh และ sparse แล้ววัดต้นทุน token เทียบกับความแม่นยำ

## ปัญหา (The Problem)

Self-Refine (บทที่ 05) คือโมเดลตัวเดียววิจารณ์ตัวเอง ซึ่งมีความเสี่ยงเกิด groupthink CRITIC (บทที่ 05) ใช้เครื่องมือภายนอกเป็นฐานของการวิจารณ์ ซึ่งไม่สามารถใช้ได้เสมอไป Debate นำเสนออีกรูปแบบหนึ่ง คือมีหลาย instance วิจารณ์กันข้ามตัว และลู่เข้าสู่คำตอบจากการที่มีความเห็นต่างกัน

## แนวคิดหลัก (The Concept)

### Society of Minds (Du et al., ICML 2024)

- โมเดล instance จำนวน N ตัวเสนอคำตอบให้คำถามเดียวกันแบบอิสระ
- ตลอด R รอบ แต่ละโมเดลอ่านข้อเสนอของตัวอื่นและวิจารณ์
- โมเดลปรับคำตอบของตัวเองตามคำวิจารณ์ที่ได้รับ
- หลังจบ R รอบ ระบบคืนคำตอบที่ลู่เข้าแล้ว

การทดลองดั้งเดิมใช้ N=3, R=2 เพราะต้นทุน ความแม่นยำจะดีขึ้นเมื่อมี agent และรอบมากขึ้นในปัญหาที่ยาก (MMLU, GSM8K, Chess Move Validity, การสร้างชีวประวัติ)

การรวมโมเดลต่างค่ายให้ผลดีกว่า debate ของโมเดลเดียว: ChatGPT + Bard รวมกันดีกว่าการใช้ตัวใดตัวหนึ่งเพียงลำพัง

### โทโพโลยีแบบ Sparse

งานวิจัย "Improving Multi-Agent Debate with Sparse Communication Topology" (arXiv:2406.11776, 2024-2025) แสดงว่า debate แบบ full mesh ไม่ใช่ทางเลือกที่ดีที่สุดเสมอไป โทโพโลยีแบบ sparse (star, ring, hub-and-spoke) สามารถให้ความแม่นยำเทียบเท่าในต้นทุน token ที่ต่ำกว่า debater แต่ละตัวเห็นเพียงบางส่วนของ peer

ผลที่ตามมา:

- Full mesh N=5, R=3 = 5 × 3 = 15 ข้อเสนอ โดยแต่ละตัวอ่าน peer 4 ตัว = 60 การวิจารณ์
- Star N=5, R=3 (hub หนึ่งตัว + spoke 4 ตัว) = 15 ข้อเสนอ โดย spoke อ่านเฉพาะ hub = 12 การวิจารณ์

### เมื่อใดที่ debate ช่วยได้

- **ความถูกต้องของข้อเท็จจริง** ข้อเสนออิสระ N ตัว การตรวจข้ามกันช่วยลด hallucination
- **การทำตามกฎ** ความถูกต้องของ chess move: โมเดลตัวหนึ่งพลาดกฎ อีกตัวจับได้
- **การใช้เหตุผลแบบปลายเปิด** กรอบคิดหลายแบบช่วยให้เข้าใกล้คำตอบที่ถูกต้อง

### เมื่อใดที่ debate ทำให้แย่ลง

- **UX ที่อ่อนไหวต่อ latency** การทำงาน N × R รอบแบบ serial ใช้เวลานานเกินกว่าที่อาจมี
- **การขยายระบบที่อ่อนไหวต่อต้นทุน** ใช้ N × R token ต่อคำถามหนึ่งข้อ
- **การค้นหาข้อเท็จจริงง่าย ๆ** การค้นหาหนึ่งครั้งถูกกว่าการทำ debate ห้าครั้ง

### รูปแบบการใช้งานจริงในปี 2026

- **Anthropic orchestrator-workers** (บทที่ 12) หนึ่งในรูปแบบของ debate ที่มีขั้นตอน synthesis
- **LangGraph supervisor** (บทที่ 13) router กลาง + specialist agent สามารถเขียน debate เป็น node หนึ่งได้
- **OpenAI Agents SDK** (บทที่ 16) agent ส่งต่องานไปมาเพื่อวิจารณ์ซ้ำ ๆ
- **Multi-agent evals** จับคู่ debate กับ evaluator-optimizer เพื่อให้ได้สัญญาณจาก eval

### จุดที่รูปแบบนี้มักผิดพลาด

- **Convergence collapse** agent ทั้งหมดลู่เข้าหาคำตอบผิดคำตอบแรก แก้ได้ด้วยการบังคับให้มีรอบที่ต้องแสดงความเห็นต่าง
- **Hub failure** ในโทโพโลยีแบบ star hub ที่ผิดพลาดจะทำให้ทุกตัวได้รับผลเสีย แก้ได้ด้วยการหมุนเวียน hub หรือใช้หลาย hub
- **Prompt homogenization** agent ทุกตัวใช้ prompt เดียวกัน จึงให้คำตอบเหมือนกัน แก้ได้ด้วยการใช้ prompt และ/หรือโมเดลที่หลากหลาย

```figure
debate-converge
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน debate ด้วย stdlib:

- คลาส `Debater` (LLM ที่ถูกสคริปต์ไว้ล่วงหน้า พร้อมการเปลี่ยนความเห็นของ debater แต่ละตัว)
- ตัวรัน `FullMeshDebate` และ `SparseDebate`
- คำถามสามข้อ: ข้อเท็จจริงหนึ่งข้อ กฎหนึ่งข้อ และการใช้เหตุผลหนึ่งข้อ
- ตัวชี้วัด: คำตอบที่ลู่เข้า จำนวนรอบจนถึงการลู่เข้า และจำนวนการวิจารณ์ทั้งหมด

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์: ความแม่นยำและต้นทุนของแต่ละโปรโตคอล sparse ให้ผลเทียบเท่า full mesh ในคำถาม 2 จาก 3 ข้อ ในต้นทุนที่ต่ำกว่า

## การใช้งาน (Use It)

- **Anthropic orchestrator-workers** สำหรับ debate ง่าย ๆ ที่มี worker 2-3 ตัว
- **LangGraph** สำหรับ debate หลายรอบที่มี state และ checkpointing
- **Custom** สำหรับงานวิจัยหรือการรับประกันความถูกต้องเฉพาะทาง

## การนำไปใช้จริง (Ship It)

`outputs/skill-debate.md` สร้างโครงของ multi-agent debate ที่ปรับ topology, N, R และกฎการลู่เข้าได้

## แบบฝึกหัด (Exercises)

1. เขียนกฎ "forced disagreement": ในรอบที่ 1 debater ทุกตัวต้องเสนอข้อเสนอที่ไม่ซ้ำกัน วัดผลต่อความเร็วในการลู่เข้า
2. เพิ่มการรวมคำตอบแบบถ่วงน้ำหนักด้วย confidence: debater ส่งคืน (answer, confidence) และ aggregator ถ่วงน้ำหนักตาม confidence ช่วยได้หรือไม่
3. เปลี่ยน "agent" หนึ่งตัวเป็น LLM ที่ถูกสคริปต์ไว้อีกตัวที่มีความเห็นต่างออกไป ความหลากหลายช่วยเพิ่มความแม่นยำหรือไม่
4. วัดต้นทุน token ของ full mesh เทียบกับ sparse บนคำถามทั้ง 3 ข้อ แล้ววาดกราฟต้นทุนเทียบกับความแม่นยำ
5. อ่านงานวิจัย Society of Minds พอร์ต toy ของคุณไปเป็น N=5, R=3 อะไรพัง และอะไรดีขึ้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Debate | "การวิจารณ์ข้าม agent" | ผู้เสนอ N ราย, การวิจารณ์ข้ามกัน R รอบ, ลู่เข้าหาคำตอบเดียว |
| Full mesh | "ทุกคนอ่านทุกคน" | debater ทุกตัวอ่าน peer ทุกตัวในทุกรอบ |
| Sparse topology | "มองเห็น peer ได้จำกัด" | debater อ่านเฉพาะ peer บางส่วน |
| Hub-and-spoke | "โทโพโลยีแบบ star" | debater กลางหนึ่งตัว, spoke N-1 ตัวอ่านเฉพาะ hub |
| Convergence | "การเห็นพ้องกัน" | debater ลู่เข้าหาคำตอบร่วมกัน |
| Society of Minds | "งาน debate ของ Du et al." | วิธี multi-agent debate จาก ICML 2024 |

## อ่านเพิ่มเติม (Further Reading)

- [Du et al., Improving Factuality and Reasoning in Language Models through Multiagent Debate (arXiv:2305.14325)](https://arxiv.org/abs/2305.14325) — งานต้นฉบับของ multi-agent debate
- [Sparse Communication Topology (arXiv:2406.11776)](https://arxiv.org/abs/2406.11776) — ผลลัพธ์ของโทโพโลยีแบบ sparse
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — orchestrator-workers ในฐานะรูปแบบหนึ่งของ debate
- [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651) — คู่เทียบของการวิจารณ์ตัวเองของโมเดลเดียว
