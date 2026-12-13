# Tree of Thoughts และ LATS: การค้นหาอย่างจงใจ (Tree of Thoughts and LATS: Deliberate Search)

> trajectory ของ chain-of-thought เพียงเส้นเดียวไม่มีที่ว่างให้ย้อนกลับ (backtrack) ToT (Yao et al., 2023) เปลี่ยนการให้เหตุผลให้เป็นต้นไม้ที่มีการประเมินตนเอง (self-evaluation) ในแต่ละ node ส่วน LATS (Zhou et al., 2024) รวม ToT เข้ากับ ReAct และ Reflexion ภายใต้ Monte Carlo Tree Search โดย Game of 24 เพิ่มจาก 4% (CoT) เป็น 74% (ToT) และ LATS ได้ pass@1 ถึง 92.7% บน HumanEval

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 03 (Reflexion)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- มองการให้เหตุผลเป็นการค้นหา: node คือ "thought" และ edge คือ "การขยาย" (expansion) ส่วน value คือ "ความมีแนวโน้มดีมากเพียงใด"
- เขียน ToT-style BFS tree search ด้วย stdlib พร้อมการให้คะแนนแบบ self-evaluation
- ขยายไปเป็น LATS MCTS loop แบบย่อ ที่มี select / expand / simulate / backpropagate
- ตัดสินใจว่าเมื่อไรการค้นหาคุ้มกับจำนวน token ที่เพิ่มขึ้นหลายเท่า (Game of 24, การสร้างโค้ด) และเมื่อไรใช้ trajectory เดียวก็เพียงพอ (Q&A ง่าย ๆ)

## ปัญหา (The Problem)

Chain-of-thought คือการเดินเป็นเส้นตรง ถ้าขั้นแรกผิด ทุกขั้นถัดมาจะทำงานบนสมมติฐานที่ผิด บน Game of 24 (ใช้ตัวเลขสี่ตัวกับ + − × ÷ เพื่อให้ได้ 24) GPT-4 ที่ใช้ CoT ได้ความแม่นยำเพียง 4% โมเดลเลือก subexpression ผิดตั้งแต่ต้นและกู้กลับมาไม่ได้

สิ่งที่การให้เหตุผลต้องการคือความสามารถในการเสนอหลายตัวเลือก ประเมินแต่ละตัว เลือกตัวที่มีแนวโน้มดี และย้อนกลับเมื่อเจอทางตัน นั่นคือการค้นหา Tree of Thoughts และ LATS เป็นสองรูปแบบมาตรฐานของแนวคิดนี้

## แนวคิด (The Concept)

### Tree of Thoughts (Yao et al., NeurIPS 2023)

แต่ละ node คือขั้นกลางที่มีความสอดคล้องกันในตัวเอง ("thought") แต่ละ node ขยายไปเป็น child thought ได้ K ตัว LLM ประเมินแต่ละ node ด้วยตนเองผ่าน scoring prompt การค้นหาสำรวจต้นไม้ด้วย BFS, DFS หรือ beam

```
                     (root: "find 24 from 4 6 4 1")
                    /               |            \
           ("6 - 4 = 2")    ("4 + 1 = 5")    ("4 * 6 = 24")  <- Score: HIGH
              /   \              |                  |
          ...    ...          ...                finish
```

Self-evaluation คือส่วนที่รับน้ำหนักหลักของระบบ เปเปอร์นำเสนอสามแบบ ได้แก่ `sure / likely / impossible` classification, `1..10` numeric score และการโหวตระหว่างตัวเลือก ทั้งสามแบบเอาชนะ CoT ได้อย่างมากบน Game of 24 (4% -> 74% กับ GPT-4)

### LATS (Zhou et al., ICML 2024)

LATS รวม ToT, ReAct และ Reflexion ภายใต้ MCTS โดย LLM ทำหน้าที่สามบทบาท:

- **Policy**: เสนอ action ถัดไปที่เป็นตัวเลือก (แบบ ReAct)
- **Value function**: ให้คะแนน trajectory บางส่วน (self-eval แบบ ToT)
- **Self-reflector**: เมื่อล้มเหลว ให้เขียน reflection เป็นภาษาธรรมชาติ (แบบ Reflexion) แล้วนำไปใช้เป็นจุดตั้งต้นของ rollout ครั้งต่อไป

Feedback จาก environment (observation) ถูกผสมเข้าไปใน value function เพื่อให้การค้นหาอิงผลลัพธ์จริงของ tool ไม่ใช่แค่ความเห็นของโมเดล ผลลัพธ์ ณ ตอนตีพิมพ์เปเปอร์: HumanEval pass@1 92.7% กับ GPT-4 (SOTA), WebShop เฉลี่ย 75.9 กับ GPT-3.5 (ใกล้เคียงกับการ fine-tune แบบใช้ gradient)

### MCTS แบบเรียบง่ายที่สุด

มีสี่ phase ต่อหนึ่ง iteration:

1. **Select** — เดินจาก root ไปยัง leaf โดยใช้ UCT (upper confidence bound for trees)
2. **Expand** — สร้าง child K ตัวผ่าน policy
3. **Simulate** — ทำ rollout จาก child โดยใช้ policy แล้วให้คะแนน leaf ด้วย value function (หรือ reward จาก environment)
4. **Backpropagate** — อัปเดตจำนวนการเยี่ยมชมและค่าประมาณของ value ย้อนขึ้นไปตามเส้นทาง

สูตร UCT: `Q(s, a) + c * sqrt(ln N(s) / N(s, a))` พจน์แรกคือ exploitation ส่วนพจน์ที่สองคือ exploration ปรับ `c` ตามแต่ละงาน

### ความจริงเรื่องต้นทุน

การค้นหาทำให้ token พุ่งสูง ToT บน Game of 24 ใช้ token มากกว่า CoT 100–1000 เท่า LATS ก็ใกล้เคียงกัน นี่ไม่ใช่ของฟรี ควรสงวนการค้นหาไว้สำหรับ:

- งานที่ trajectory เดียวพิสูจน์แล้วว่าไม่เพียงพอ (Game of 24, โค้ดที่ซับซ้อน)
- งานที่ wall-clock สำคัญน้อยกว่าความถูกต้อง
- งานที่มี value function ที่ถูกและเชื่อถือได้ (unit test สำหรับโค้ด, เป้าหมายที่ระบุชัดสำหรับโจทย์คณิตศาสตร์)

ถ้างานของคุณมีคำตอบที่ถูกเพียงข้อเดียวและ evaluator มี noise การค้นหามักทำให้แย่ลง เพราะจะเจอคำตอบที่ผิดแต่ "ได้คะแนนดี"

### ตำแหน่งของเทคนิคนี้ในปี 2026

agent ใน production ส่วนใหญ่ไม่ได้รัน LATS แต่รัน ReAct ร่วมกับการตรวจสอบที่อิง tool (CRITIC, บทเรียนที่ 05) การค้นหาปรากฏในกลุ่มเฉพาะทาง:

- coding agent ที่รันเทสต์เป็น value function (แบบ HumanEval)
- deep-research agent ที่สำรวจเส้นทางของ query หลายเส้น
- workflow ที่เน้นการวางแผนภายใน subgraph ของ LangGraph

AlphaEvolve (บทเรียนที่ 11) คือกรณีสุดขั้วของปี 2025: การค้นหาเชิงวิวัฒนาการบนโค้ด โดยมี fitness ที่เครื่องตรวจสอบได้ และให้ผลลัพธ์ระดับแนวหน้า (การปรับปรุง 4x4 matmul ครั้งแรกในรอบ 56 ปี)

```figure
tree-of-thoughts
```

## เขียนเอง (Build It)

`code/main.py` เขียน:

- ToT BFS ขนาดเล็กบนงานจำลอง "เลือกการดำเนินการทางคณิตศาสตร์"
- LATS MCTS loop แบบย่อบนงานเดียวกัน (Select / Expand / Simulate / Backpropagate) พร้อมการเลือกด้วย UCT
- value function ที่ประกอบคะแนนเชิงสัญลักษณ์เข้ากับคะแนน self-eval

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

trace แสดงให้เห็น ToT ขยายตัวเลือกสามตัวต่อ node ด้วย BFS เทียบกับ LATS ที่ลู่เข้าสู่ rollout ที่ดีที่สุดผ่าน MCTS โดยพิมพ์จำนวน token ของทั้งสองแบบ

## ใช้งาน (Use It)

LangGraph มีการสำรวจแบบ ToT มาให้ในรูปแบบ subgraph และบล็อกของทีม LangChain เรื่อง LATS (พฤษภาคม 2024) เป็นบทช่วยสอนอ้างอิง LlamaIndex มี agent `TreeOfThoughts` สำหรับ agent ใน production ปี 2026 ส่วนใหญ่ รูปแบบนี้มักอยู่หลัง gate `if task_complexity > threshold: use_search()` — ดู evaluator-optimizer pattern ในบทเรียนที่ 05

## นำไปใช้จริง (Ship It)

`outputs/skill-search-policy.md` เลือกระหว่าง ReAct แบบเส้นตรง, ToT, LATS และการค้นหาเชิงวิวัฒนาการ ตามลักษณะของงาน งบประมาณ และความแม่นยำของ evaluator

## แบบฝึกหัด (Exercises)

1. รัน LATS แบบย่อด้วย UCT c=0.1 เทียบกับ c=2.0 trace เปลี่ยนไปอย่างไร
2. เปลี่ยน value function เป็นตัวให้คะแนนที่มี noise มากขึ้น (เพิ่ม jitter แบบสุ่ม) MCTS ยังหา leaf ที่ดีที่สุดเจอหรือไม่ อัตราส่วนสัญญาณต่อ noise ขั้นต่ำที่ยังทนได้คือเท่าใด
3. เขียน ToT แบบ beam-search (เก็บ top-k ในแต่ละระดับ) และเปรียบเทียบกับ BFS แบบไหนดีกว่าเมื่อมีงบ token จำกัด
4. อ่านหัวข้อ 5.1 ของ LATS แล้วทำซ้ำจำนวน trajectory บน HumanEval: ต้องใช้กี่ rollout จึงจะได้ pass@1 ตามที่รายงาน
5. อ่านส่วนอภิปรายของเปเปอร์ LATS เรื่อง "เมื่อไรที่ LATS ช่วยได้น้อยลง" แล้วเขียนกฎการตัดสินใจหนึ่งย่อหน้าที่จับคู่ลักษณะของงานกับกลยุทธ์การค้นหา

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Tree of Thoughts | "CoT แบบแตกกิ่ง" | Yao et al. — ต้นไม้ของ thought node ที่มี self-evaluation |
| LATS | "MCTS สำหรับ LLM" | Zhou et al. — รวม ToT + ReAct + Reflexion ภายใต้ MCTS |
| UCT | "Upper confidence bound" | สูตรการเลือกที่สมดุลระหว่าง exploitation (Q) และ exploration (ln N / n) |
| Value function | "state นี้ดีแค่ไหน" | คะแนนจาก LLM ที่ใช้ prompt หรือ reward จาก environment ซึ่งป้อนเข้า backprop |
| Policy | "ตัวเสนอ action" | ตัวสร้างแบบ ReAct ที่ปล่อย thought/action ถัดไปที่เป็นตัวเลือกออกมา |
| Rollout | "trajectory จำลอง" | เดินจาก node ไปยัง leaf ด้วย policy แล้วให้คะแนนด้วย value |
| Backpropagate | "อัปเดต ancestor" | ส่ง reward ของ leaf ย้อนขึ้นตามเส้นทาง พร้อมอัปเดตจำนวนการเยี่ยมชมและ Q |
| Search cost | "token พุ่งสูง" | 100-1000 เท่าของ CoT บน Game of 24 ควรประเมินงบก่อนนำมาใช้ |

## อ่านเพิ่มเติม (Further Reading)

- [Yao et al., Tree of Thoughts (arXiv:2305.10601)](https://arxiv.org/abs/2305.10601) — เปเปอร์ต้นฉบับ
- [Zhou et al., LATS (arXiv:2310.04406)](https://arxiv.org/abs/2310.04406) — MCTS ที่ใช้ feedback แบบ Reflexion
- [LangGraph overview](https://docs.langchain.com/oss/python/langgraph/overview) — รูปแบบ subgraph สำหรับการค้นหา
- [AlphaEvolve (arXiv:2506.13131)](https://arxiv.org/abs/2506.13131) — การค้นหาเชิงวิวัฒนาการที่ใช้ evaluator แบบโปรแกรม
