# Reflexion: การเรียนรู้เสริมแรงด้วยคำพูด (Verbal Reinforcement Learning) (Reflexion: Verbal Reinforcement Learning)

> RL แบบใช้ gradient ต้องใช้การทดลองหลายพันครั้งและ GPU cluster เพื่อแก้ failure mode เพียงอย่างเดียว ส่วน Reflexion (Shinn et al., NeurIPS 2023) ทำเรื่องเดียวกันด้วยภาษาธรรมชาติ: หลังการทดลองแต่ละครั้งที่ล้มเหลว agent จะเขียน reflection เก็บไว้ใน episodic memory แล้วใช้ memory นั้นเป็นเงื่อนไขของการทดลองครั้งถัดไป นี่คือ pattern เบื้องหลัง sleep-time compute ของ Letta, learnings ใน CLAUDE.md ของ Claude Code และ learn-rule ของ pro-workflow

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 02 (ReWOO)
**Time:** ~60 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- ระบุองค์ประกอบทั้งสามของ Reflexion (Actor, Evaluator, Self-Reflector) และบทบาทของ episodic memory
- เขียน Reflexion loop ด้วย stdlib ที่มี evaluator แบบ binary, reflection buffer และการลองใหม่แบบเริ่มต้นใหม่ทุกครั้ง
- เลือกระหว่างแหล่ง feedback แบบ scalar, heuristic และ self-evaluated ให้เหมาะกับงานที่ทำ
- อธิบายว่าทำไม verbal reinforcement จึงจับข้อผิดพลาดที่ RL แบบใช้ gradient ต้องใช้การทดลองหลายพันครั้งกว่าจะแก้ได้

## ปัญหา (The Problem)

agent ทำงานไม่สำเร็จ ใน RL มาตรฐานคุณต้องรันการทดลองอีกหลายพันครั้ง คำนวณ gradient แล้วอัปเดตน้ำหนัก ซึ่งแพง ช้า และ agent ใน production ส่วนใหญ่ไม่มีงบสำหรับการเทรนทุกครั้งที่เกิดความล้มเหลว

Reflexion (Shinn et al., arXiv:2303.11366) ตั้งคำถามที่ต่างออกไป: จะเป็นอย่างไรถ้า agent แค่คิดว่าทำไมจึงล้มเหลว แล้วลองใหม่โดยใส่ความคิดนั้นไว้ใน prompt ไม่มีการอัปเดตน้ำหนัก ไม่มี gradient มีเพียงภาษาธรรมชาติที่เก็บไว้ระหว่างการทดลอง

ผลลัพธ์คือ บน ALFWorld วิธีนี้ชนะ ReAct และ baseline อื่นที่ไม่ได้ fine-tune บน HotpotQA ก็ดีกว่า ReAct และในการสร้างโค้ด (HumanEval/MBPP) ก็ทำ state of the art ได้ในเวลานั้น ทั้งหมดนี้ทำได้โดยไม่ต้องมี gradient step แม้แต่ครั้งเดียว

## แนวคิด (The Concept)

### องค์ประกอบทั้งสาม

```
Actor         : generates a trajectory (ReAct-style loop)
Evaluator     : scores the trajectory — binary, heuristic, or self-eval
Self-Reflector: writes a natural-language reflection on the failure
```

และโครงสร้างข้อมูลอีกหนึ่งอย่าง:

```
Episodic memory: list of prior reflections, prepended to the next trial's prompt
```

การทดลองหนึ่งครั้งเริ่มจากรัน Actor จากนั้น Evaluator ให้คะแนน ถ้าคะแนนต่ำ Self-Reflector จะสร้าง reflection ("ฉันเลือก tool ผิดเพราะอ่านคำถามผิดว่าถามเรื่อง X ทั้งที่ถามเรื่อง Y") reflection นี้จะถูกเก็บลงใน episodic memory การทดลองครั้งถัดไปเริ่มต้นใหม่ทั้งหมดแต่มองเห็น reflection นั้น

### evaluator สามประเภท

1. **Scalar** — สัญญาณ binary จากภายนอก เช่น ALFWorld สำเร็จหรือล้มเหลว หรือ test ของ HumanEval ผ่านหรือไม่ผ่าน ง่ายที่สุดและให้สัญญาณชัดที่สุด
2. **Heuristic** — failure signature ที่กำหนดไว้ล่วงหน้า เช่น "ถ้า agent ทำ action เดิมซ้ำสองครั้งติดกัน ให้ถือว่าติดอยู่" "ถ้า trajectory ยาวเกิน 50 ขั้น ให้ถือว่าไม่มีประสิทธิภาพ"
3. **Self-evaluated** — LLM ให้คะแนน trajectory ของตัวเอง ใช้เมื่อไม่มี ground truth สัญญาณอ่อนกว่า และจับคู่ได้ดีกับการตรวจสอบที่อิงผลจาก tool (บทที่ 05 — CRITIC)

ค่าเริ่มต้นในปี 2026 คือการผสมกัน: ใช้ scalar เมื่อมี ใช้ self-eval เมื่อไม่มี และใช้ heuristic เป็นราวกันตก

### ทำไมจึงใช้ได้กว้าง

Reflexion เป็น pattern ที่มีชื่อเรียกมากกว่าจะเป็นอัลกอริทึมใหม่ agent แบบ "self-healing" ใน production เกือบทั้งหมดใช้รูปแบบใดรูปแบบหนึ่งของมัน:

- sleep-time compute ของ Letta (บทที่ 08): agent อีกตัวหนึ่งคอยทบทวนบทสนทนาที่ผ่านมาและเขียนลงใน memory block
- pattern `CLAUDE.md` / "save memory" ของ Claude Code: เก็บ reflection เป็น learnings แล้วนำไปต่อท้ายส่วนต้นของ session ในอนาคต
- คำสั่ง `/learn-rule` ของ pro-workflow: เก็บคำแก้ไขไว้เป็นกฎที่ชัดเจน
- reflection node ของ LangGraph: node ที่ให้คะแนน output และส่งต่อไปปรับปรุงเมื่อจำเป็น

ทั้งหมดมาจากข้อสังเกตเดียวกัน คือภาษาธรรมชาติเป็นสื่อที่มีความสามารถพอจะส่งต่อ "สิ่งที่ฉันเรียนรู้จากความล้มเหลว" ข้ามการรันได้

### เมื่อไรที่ได้ผลและเมื่อไรที่ไม่ได้ผล

Reflexion ได้ผลเมื่อ:

- มีสัญญาณความล้มเหลวที่ชัดเจน (test ไม่ผ่าน, tool error, คำตอบผิด)
- งานอยู่ในประเภทที่ทำซ้ำได้ (คำถามประเภทเดียวกันถูกถามได้อีก)
- reflection มีที่ว่างให้ปรับปรุง trajectory (มี action budget เพียงพอ)

Reflexion ไม่ช่วยเมื่อ:

- agent ทำสำเร็จตั้งแต่ครั้งแรกอยู่แล้ว
- ความล้มเหลวมาจากภายนอก (เครือข่ายล่ม, tool เสีย) — reflection ว่า "เครือข่ายล่ม" ไม่ช่วยการรันครั้งต่อไป
- reflection กลายเป็นความเชื่อเรื่องโชคลาง — คือเก็บเรื่องเล่าเกี่ยวกับการรันที่พังแบบสุ่มเพียงครั้งเดียว

ข้อควรระวังในปี 2026 คือ memory rot: reflection สะสมเรื่อย ๆ บางอันล้าสมัยหรือผิด และการรันซ้ำจะช้าลงเมื่อ episodic buffer โตขึ้น วิธีบรรเทาคือการทำ compaction เป็นระยะ (บทที่ 06) การใส่ TTL ให้ reflection หรือใช้ agent แยกต่างหากที่ทำความสะอาดในช่วง sleep-time (Letta)

```figure
react-trace
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน Reflexion บนปริศนาจำลอง: สร้างลิสต์ 3 ตัวที่มีผลรวมเท่ากับค่าเป้าหมาย Actor ส่งลิสต์ตัวเลือกออกมา Evaluator ตรวจผลรวม และ Self-Reflector เขียนหนึ่งบรรทัดว่าผิดพลาดตรงไหน reflection จะถูกเก็บลงใน episodic memory สำหรับการทดลองครั้งถัดไป

องค์ประกอบ:

- `Actor` — policy ที่เขียนสคริปต์ไว้ และจะทำได้ดีขึ้นเมื่อเห็น reflection
- `Evaluator.binary()` — ตัดสินผ่าน/ไม่ผ่านจากผลรวมเป้าหมาย
- `SelfReflector` — สร้างการวินิจฉัยความล้มเหลวหนึ่งบรรทัด
- `EpisodicMemory` — ลิสต์ที่มีขอบเขตจำกัดพร้อมความหมายแบบ TTL

รันดู:

```
python3 code/main.py
npx tsx code/main.ts
```

trace แสดงการทดลองสามครั้ง ครั้งที่ 1 ล้มเหลว จึงเก็บ reflection ครั้งที่ 2 เห็น reflection และดีขึ้นแต่ยังล้มเหลว ครั้งที่ 3 สำเร็จ ลองเทียบกับการรัน baseline (ไม่มี reflection) ซึ่งจะติดอยู่ที่คำตอบของครั้งที่ 1

## ใช้งานจริง (Use It)

LangGraph มี reflection มาเป็น node pattern คำสั่ง `/memory` ของ Claude Code และ `/learn-rule` ของ pro-workflow เก็บ episodic buffer ไว้ภายนอกเป็นไฟล์ markdown sleep-time compute ของ Letta รัน Self-Reflector ในช่วงที่ระบบว่าง เพื่อให้ agent หลักยังรักษา latency ไว้ได้ OpenAI Agents SDK ไม่มี Reflexion ให้โดยตรง คุณต้องสร้างเองด้วย Guardrail แบบกำหนดเองที่ปฏิเสธ trajectory ตามคะแนน และ memory `Session` ที่คงอยู่ข้ามการรัน

## นำไปใช้จริง (Ship It)

`outputs/skill-reflexion-buffer.md` สร้างและดูแล episodic buffer พร้อมการเก็บ reflection, TTL และการกำจัดรายการซ้ำ เมื่อได้รับประเภทของงานและความล้มเหลว มันจะสร้าง reflection ที่ช่วยการทดลองครั้งถัดไปได้จริง (ไม่ใช่แค่ "ระวังให้มากขึ้น" แบบกว้าง ๆ)

## แบบฝึกหัด (Exercises)

1. เปลี่ยนจาก evaluator แบบ binary เป็นแบบ scalar ที่คืนค่าระยะห่าง (ห่างจากเป้าหมายแค่ไหน) ลู่เข้าเร็วขึ้นหรือไม่
2. เพิ่ม TTL 10 trial ให้ reflection หลังจากจุดนั้น reflection ที่เก่ากว่าทำให้แย่ลงหรือช่วยได้
3. เขียน heuristic evaluator: ให้ถือว่า trial ติดอยู่ถ้า action เดิมซ้ำ สิ่งนี้ทำงานร่วมกับ Self-Reflector อย่างไร
4. รัน Reflexion โดยใช้ Actor แบบ adversarial ที่เพิกเฉยต่อ reflection ต้องทำ prompt engineering กับ reflection ขั้นต่ำเท่าใดจึงจะบังคับให้ Actor สังเกตเห็น
5. อ่านหัวข้อ 4 ของเปเปอร์ Reflexion เรื่อง AlfWorld แล้วทำความเข้าใจในเชิงแนวคิดว่าอัตราความสำเร็จเพิ่มขึ้น 130% ได้อย่างไร ความต่างหลักเมื่อเทียบกับ ReAct แบบดั้งเดิมคืออะไร

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Reflexion | "Self-correction" | Shinn et al. 2023 — Actor, Evaluator, Self-Reflector พร้อม episodic memory |
| Verbal reinforcement | "การเรียนรู้โดยไม่ใช้ gradient" | reflection ภาษาธรรมชาติที่นำไปต่อท้ายส่วนต้นของ prompt ในการทดลองครั้งถัดไป |
| Episodic memory | "reflection รายงาน" | buffer ที่มีขอบเขตจำกัดซึ่งเก็บ reflection ก่อนหน้าของงานหนึ่งประเภท |
| Scalar evaluator | "สัญญาณสำเร็จแบบ binary" | ผ่าน/ไม่ผ่าน หรือคะแนนตัวเลขที่มาจาก ground truth |
| Heuristic evaluator | "ตัวตรวจจับตามรูปแบบ" | failure signature ที่กำหนดไว้ล่วงหน้า (เช่น stuck-loop, too-many-steps) |
| Self-evaluator | "LLM-as-judge ตัดสิน trace ของตัวเอง" | ทางเลือกสำรองที่สัญญาณอ่อนกว่าเมื่อไม่มี ground truth — ควรจับคู่กับการตรวจสอบที่อิงผลจาก tool |
| Memory rot | "reflection ที่ล้าสมัย" | episodic buffer เต็มไปด้วยรายการที่ล้าสมัย แก้ด้วย compaction/TTL |
| Sleep-time reflection | "self-reflection แบบ async" | รัน Self-Reflector นอกเส้นทางหลัก เพื่อให้ agent หลักยังคงเร็ว |

## อ่านเพิ่มเติม (Further Reading)

- [Shinn et al., Reflexion: Language Agents with Verbal Reinforcement Learning (arXiv:2303.11366)](https://arxiv.org/abs/2303.11366) — เปเปอร์ต้นฉบับ
- [Letta, Sleep-time Compute](https://www.letta.com/blog/sleep-time-compute) — async reflection ใน production
- [Anthropic, Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) — การจัดการ episodic buffer ในฐานะส่วนหนึ่งของ context
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — reflection node pattern
