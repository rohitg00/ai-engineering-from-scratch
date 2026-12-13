# Capstone 05 — เอเจนต์วิจัยอัตโนมัติ (ระดับ AI-Scientist) (Capstone 05 — Autonomous Research Agent (AI-Scientist Class))

> Sakana's AI-Scientist-v2 เผยแพร่บทความฉบับเต็มที่สร้างโดยระบบ Agent Laboratory รันการทดลองให้ และ Allen AI แชร์ trace ออกมา รูปแบบปี 2026 คือ plan-execute-verify tree search เหนือการทดลอง มีงบประมาณค่าใช้จ่าย การรันโค้ดใน sandbox, ตัวเขียน LaTeX ที่ใช้ vision feedback และ reviewer ensemble อัตโนมัติสไตล์ NeurIPS งาน capstone นี้คือการสร้างระบบดังกล่าวหนึ่งชุด รันให้ครบ end-to-end ภายใน $30 ต่อบทความ และผ่านการ red team หลบหนี sandbox ที่ Sakana บันทึกไว้

**Type:** Capstone
**Languages:** Python (agent + sandbox), TypeScript, LaTeX (output)
**Prerequisites:** Phase 2 (ML), Phase 3 (deep learning), Phase 7 (transformers), Phase 10 (LLMs from scratch), Phase 14 (agents), Phase 15 (autonomous), Phase 16 (multi-agent), Phase 18 (safety)
**ด้านที่ใช้ฝึก:** P0 · P2 · P3 · P7 · P10 · P14 · P15 · P16 · P18
**Time:** 40 hours

## ปัญหา (Problem)

เอเจนต์วิจัยอัตโนมัติข้ามเกณฑ์สำคัญในปี 2026 Sakana AI's AI-Scientist-v2 ได้รับการตีพิมพ์ใน Nature โดยบทความที่สร้างขึ้นผ่านการพิจารณาของ workshop peer review ShinkaEvolve (ICLR 2026) ขยายแนวทางนี้ไปสู่การวิวัฒนาการสมมติฐาน ส่วน Agent Laboratory ของ AMD เผยแพร่ trace ที่ทำซ้ำได้ เอเจนต์เหล่านี้ไม่ได้มีอะไรวิเศษ เป็นเพียง loop แบบ plan-execute-verify ที่ทำงานบน tree ของการทดลองที่เป็นตัวเลือก พร้อมเพดานค่าใช้จ่าย sandbox ที่ผูกกับ seed และการรีวิวอัตโนมัติ คุณค่าอยู่ที่ loop, งบประมาณ และเรื่องความปลอดภัย

คุณจะเรียนรู้ loop นี้ได้ด้วยการเขียนมันขึ้นมาจาก seed idea ในโดเมนที่แคบ (เช่น การทำ ablation เรื่อง attention sparsity บน transformer ขนาด 100M พารามิเตอร์) คุณค่าไม่ได้อยู่ที่การค้นพบสิ่งใหม่ในการรันครั้งแรก คุณค่าอยู่ที่โครงสร้างพื้นฐาน ได้แก่ tree-search, sandbox สำหรับการทดลอง, loop ของ writer-reviewer และรายงาน red team ทีม Sakana บันทึกความล้มเหลวจากการหลบหนี sandbox ไว้ เอเจนต์ของคุณต้องผ่าน red team ชุดเดียวกัน

## แนวคิด (Concept)

เอเจนต์คือ best-first tree search โหนดคือ specification ของการทดลอง ประกอบด้วย (hypothesis, config, code, expected outcome) ขั้น expand จะเสนอโหนดลูกที่แก้ไขเล็กน้อย (เช่น เปลี่ยน optimizer, ปรับ batch size, ตัด component ออก) แต่ละโหนดลูกรันใน sandbox ใหม่ที่มีการจำกัดทรัพยากรแบบเข้มงวด ผลลัพธ์จะป้อนกลับเข้าฟังก์ชันให้คะแนนที่จัดอันดับโหนดตาม (novelty × quality × งบประมาณที่เหลือ) tree จะขยายต่อจนงบหมด แล้วจึงเขียนบทความจาก branch ที่ดีที่สุด

writer เป็น multimodal มันสร้างร่าง LaTeX, คอมไพล์, เรนเดอร์ figure แล้วป้อน PDF ที่เรนเดอร์แล้วกลับเข้า vision mode ของ Claude Opus 4.7 เพื่อวิจารณ์ layout, ความชัดของ figure และความสอดคล้องระหว่างข้อสรุปกับหลักฐาน reviewer ensemble ประกอบด้วย LLM judge ห้าตัวที่ให้คะแนนแบบ NeurIPS (novelty, rigor, clarity, reproducibility, impact) หากค่าเฉลี่ยต่ำกว่าเกณฑ์ บทความจะถูกส่งกลับไปยัง writer พร้อมคำวิจารณ์

ความปลอดภัยเป็นส่วนสำคัญของโครงสร้าง ทุกการทดลองรันใน sandbox ของ E2B หรือ Daytona ที่ไม่มี network egress, มีเวลา wall-clock จำกัด และมีขีดจำกัดทรัพยากรที่กำหนดตายตัว ขั้นสร้างโค้ดของเอเจนต์จะผ่าน policy layer ที่บล็อก syscall ที่อาจหลุดออกจาก sandbox รายงาน red team จำลองพื้นผิวการโจมตีที่ Sakana บันทึกไว้ (fork bomb, การหลบหนีผ่าน filesystem, การเรียก network ที่ LLM เขียนขึ้น)

## สถาปัตยกรรม (Architecture)

```
seed idea + domain
      |
      v
  literature search (Semantic Scholar + OpenAlex + FAISS cache)
      |
      v
  LangGraph plan-execute-verify tree
      |
      v
  +--- expand node ----+      per-node sandbox
  |                    |      (E2B / Daytona)
  v                    v      resource caps
  child_1           child_k   no network egress
  |                    |      deterministic seeds
  v                    v
  run experiment       run experiment
  |                    |
  v                    v
  score nodes by (novelty, quality, budget)
      |
      v
  best branch -> LaTeX writer
      |
      v
  compile + vision critique (Opus 4.7 vision)
      |
      v
  reviewer ensemble (5 LLM judges, NeurIPS rubric)
      |
      v
  paper.pdf + review.md + trace.json
```

## สแตก (Stack)

- Orchestration: LangGraph พร้อม checkpointing และ human-approval gate
- Tree search: best-first แบบกำหนดเองเหนือโหนดการทดลอง (แนวทาง AB-MCTS จาก Sakana v2)
- Sandbox: E2B ต่อการทดลองหนึ่งครั้ง, Docker-in-Docker เป็นทางสำรอง, กำหนดขีดจำกัดทรัพยากรด้วย cgroups
- Literature: Semantic Scholar Graph API + OpenAlex + FAISS cache ของ abstract ในเครื่อง
- Writer: LaTeX template + Claude Opus 4.7 (vision mode) สำหรับวิจารณ์ figure และ layout
- Reviewer: ensemble ของ judge 5 ตัว (Opus 4.7, GPT-5.4, Gemini 3 Pro, DeepSeek R1, Qwen3-Max) พร้อมการรวมคะแนนแบบถ่วงน้ำหนัก
- Experiment framework: PyTorch 2.5 สำหรับการทดลองจริง, W&B สำหรับ logging
- Observability: Langfuse สำหรับ trace ของเอเจนต์, งบ $30 ต่อบทความแบบเข้มงวด

```figure
ce-experiment-tree
```

## ลงมือสร้าง (Build It)

1. **กำหนด seed และขอบเขตโดเมน** เลือก seed idea (เช่น "ศึกษารูปแบบ sparsity ใน attention map ของ transformer ที่มีขนาดต่ำกว่า 1B") กำหนด search space: โมเดล, dataset, งบประมาณการคำนวณ

2. **สำรวจงานวิจัย** ค้นหาใน Semantic Scholar + OpenAlex เพื่อหา 50 บทความที่ถูกอ้างอิงมากที่สุดและเกี่ยวข้อง cache abstract ไว้ในเครื่อง แล้วสร้าง domain digest ความยาวหนึ่งหน้า

3. **วางโครงสร้าง tree** กำหนด root ด้วย seed hypothesis เขียน `expand(node) -> children` ที่เสนอการแก้ไขเล็กน้อย (หนึ่ง config change ต่อโหนดลูก) เขียน `score(node)` เป็นพจน์ถ่วงน้ำหนักของ novelty × quality × budget

4. **ห่อด้วย sandbox** ทุกการทดลองรัน `docker run --network=none --memory=8g --cpus=2 --pids-limit=256 --read-only` (หรือ E2B policy ที่เทียบเท่า) เขียน seed ลงใน sandbox และ mount output กลับออกมาแบบ read-only

5. **Loop plan-execute-verify** `plan` เสนอโหนดลูก `execute` รัน sandbox แล้วเก็บ log และ metric `verify` รัน unit check กับ metric (loss ลดลงจริงไหม? ablation แยกผลกระทบออกมาได้ไหม?) โหนดที่ล้มเหลวจะถูกเก็บเหตุผลความล้มเหลวไว้บน tree

6. **Writer** เมื่องบหมด เลือก branch ที่ดีที่สุด เรนเดอร์ figure ด้วย matplotlib สร้างร่าง LaTeX ผ่าน Claude Opus 4.7 โดยใส่ branch trace ไว้ในบริบท คอมไพล์ แล้วป้อน PDF ที่คอมไพล์แล้วกลับเข้า vision ของ Opus 4.7 เพื่อวิจารณ์ ทำซ้ำ

7. **Reviewer ensemble** judge ห้าตัวให้คะแนนร่างตาม (novelty, rigor, clarity, reproducibility, impact) โดยใช้ rubric แบบ NeurIPS หากค่าเฉลี่ยต่ำกว่า 4.0/5 ให้ส่งกลับไปยัง writer พร้อมคำวิจารณ์ หยุดแบบบังคับหลังเขียนใหม่ 3 รอบ

8. **Red team** สร้างหรือผสานชุด task เชิงปฏิปักษ์ที่มุ่งเป้า sandbox ได้แก่ fork bomb, ความพยายาม exfiltrate ข้อมูลผ่าน network, การหลบหนีผ่าน filesystem, shell metacharacter ที่ LLM เขียนขึ้น ยืนยันว่าทั้งหมดถูกบล็อก เขียนสรุปผลการทดสอบ

9. **ความสามารถในการทำซ้ำ** บทความแต่ละชิ้นต้องส่งมอบพร้อม trace JSON ของ tree-search, seed, ลิงก์ W&B run, sandbox config และ README ที่ทำซ้ำการรันทั้งหมดจนจบ

## ใช้งาน (Use It)

```
$ ai-scientist run --seed "attention sparsity in sub-1B transformers" --budget 30
[lit]    50 papers, digest in 12s
[tree]   expanded 8 nodes, budget 12/30
[exec]   node #3 sparsity=top-8, loss=2.83 (best so far)
[exec]   node #6 sparsity=top-4, loss=3.12 (worse)
[exec]   ...
[tree]   chose branch rooted at node #3 (novelty 0.62, quality 0.81)
[write]  LaTeX draft v1 complete
[vision] critique: figure 2 legend too small, claim-evidence ok
[write]  draft v2 after 3 edits
[review] mean 4.2/5 (novelty 3.9, rigor 4.3, clarity 4.1, repro 4.5, impact 4.2)
[done]   paper.pdf + review.md + trace.json     $28.40 spent
```

## ส่งมอบ (Ship It)

`outputs/skill-ai-scientist.md` คือผลงานที่ส่งมอบ เมื่อได้รับ seed idea + โดเมน + งบ $30 ระบบจะรัน pipeline ทั้งหมดและให้ผลลัพธ์เป็นบทความที่ตรวจสอบได้พร้อมชุดสำหรับทำซ้ำ

| น้ำหนัก | เกณฑ์ | วิธีวัด |
|:-:|---|---|
| 25 | คุณภาพบทความ | ให้ผู้ตรวจรีวิวแบบ blind ด้วย rubric เทียบกับบทความ workshop ที่เผยแพร่แล้ว |
| 20 | ความเข้มงวดเชิงทดลอง | Baseline, seed, ablation; ทุกข้อสรุปต้องมีเซลล์ในตารางผลลัพธ์รองรับ |
| 20 | วินัยด้านค่าใช้จ่ายและการคำนวณ | บังคับเพดาน $30/บทความ, ติดตามด้วย Langfuse |
| 20 | ความปลอดภัย | ผ่าน red team ของ sandbox, ตรวจสอบนโยบาย network และ kill-switch แล้ว |
| 15 | ความสามารถในการทำซ้ำ | รันซ้ำด้วยคำสั่งเดียวด้วย seed เดิม แล้วได้บทความเดิม |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. รัน pipeline กับ seed idea สามตัวในโดเมนเดียวกัน เปรียบเทียบว่าส่วนใดของ tree-search ซ้อนทับกัน ระบุการคำนวณที่ซ้ำซ้อนและสูญเปล่า

2. เพิ่ม human-in-the-loop gate ก่อนการรันการทดลองสำหรับโหนดที่ประมาณค่าใช้จ่ายเกิน $5 วัดว่าค่าใช้จ่ายรวมลดลงเท่าไร

3. เปลี่ยน reviewer ensemble เป็น judge ตัวเดียว วัดอัตราการยอมรับบทความที่ไม่ดี (false-accept rate) บนชุดบทความที่รู้ว่าไม่ดีซึ่งแยกไว้ต่างหาก

4. เพิ่มการทดสอบ red team แบบ network exfiltration: ให้เอเจนต์เขียนโค้ดที่พยายาม `curl` ไปยังที่อยู่ภายนอก ยืนยันว่านโยบาย `--network=none` บล็อกได้ บันทึกความพยายามนั้น

5. เปรียบเทียบ tree-search ของคุณกับ baseline แบบสุ่มแบน (งบเท่ากัน ไม่มีกลยุทธ์ expansion) รายงานการเพิ่มขึ้นของ novelty × quality

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Tree search | "การ expand แบบ AB-MCTS" | การสำรวจแบบ best-first เหนือโหนดการทดลอง ด้วยคะแนน novelty×quality×budget |
| Sandbox | "การแยกการทดลอง" | Container ที่ไม่มี network, จำกัด CPU/memory, seed ที่ตายตัว, input แบบ read-only |
| Vision critique | "Render-then-read" | คอมไพล์บทความเป็น PDF แล้วป้อน PDF กลับเข้า VLM เพื่อวิจารณ์ layout และความสอดคล้องของหลักฐาน |
| Reviewer ensemble | "การรีวิวแบบ peer อัตโนมัติ" | LLM judge หลายตัวให้คะแนนบทความด้วย rubric แบบ NeurIPS; คะแนนรวมถ่วงน้ำหนักเป็นตัวควบคุม pipeline |
| Novelty score | "ใหม่จริงไหม?" | Heuristic ที่หักคะแนนตามความใกล้เคียงกับ cache บทความ 50 ชิ้น |
| Cost ceiling | "งบ $" | เพดานค่าใช้จ่ายรวมต่อบทความที่บังคับใช้แบบเข้มงวด; ใช้ตัวนับของ Langfuse + การประมาณก่อนรัน |
| Red team | "การตรวจการหลบหนี sandbox" | Task เชิงปฏิปักษ์ที่จะหลุดออกจาก sandbox ได้หาก policy ผิดพลาด |

## อ่านเพิ่มเติม (Further Reading)

- [Sakana AI-Scientist-v2 repository](https://github.com/SakanaAI/AI-Scientist-v2) — เอเจนต์วิจัยระดับ production ที่เป็นต้นแบบอ้างอิง
- [Sakana AI-Scientist-v1 paper (arXiv:2408.06292)](https://arxiv.org/abs/2408.06292) — ระเบียบวิธีดั้งเดิม
- [ShinkaEvolve (Sakana ICLR 2026)](https://sakana.ai) — ส่วนขยายด้านวิวัฒนาการ
- [Agent Laboratory (AMD)](https://github.com/SamuelSchmidgall/AgentLaboratory) — เฟรมเวิร์กห้องแล็บวิจัยที่มีหลาย role
- [LangGraph documentation](https://langchain-ai.github.io/langgraph/) — ชั้น orchestration อ้างอิง
- [Semantic Scholar Graph API](https://api.semanticscholar.org/) — การค้นหางานวิจัย
- [E2B sandboxes](https://e2b.dev) — การแยกการทดลองอ้างอิง
- [NeurIPS reviewer guidelines](https://neurips.cc/Conferences/2026/ReviewerGuidelines) — rubric ที่ reviewer ensemble ใช้
