# Self-Refine และ CRITIC: การปรับปรุง output แบบวนซ้ำ (Self-Refine and CRITIC: Iterative Output Improvement)

> Self-Refine (Madaan et al., 2023) ใช้ LLM ตัวเดียวใน 3 บทบาท ได้แก่ generate, feedback และ refine ภายใน loop เดียว โดยได้ผลลัพธ์ดีขึ้นเฉลี่ย +20 แบบ absolute บน 7 งาน ส่วน CRITIC (Gou et al., 2023) ทำให้ขั้นตอน feedback แข็งแรงขึ้นด้วยการส่งการตรวจสอบผ่านเครื่องมือภายนอก ในปี 2026 pattern นี้มีอยู่ในทุก framework ในชื่อ "evaluator-optimizer" (Anthropic) หรือ guardrail loop (OpenAI Agents SDK)

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 03 (Reflexion)
**Time:** ~60 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- อธิบาย prompt ทั้งสามของ Self-Refine (generate, feedback, refine) และอธิบายว่าทำไม history จึงสำคัญต่อ refine prompt
- อธิบายข้อสังเกตสำคัญของ CRITIC: LLM ไม่น่าเชื่อถือในการตรวจสอบตัวเองหากไม่มีหลักฐานอ้างอิงจากภายนอก
- เขียน Self-Refine loop ด้วย stdlib พร้อม history และ verifier ภายนอกแบบทางเลือก
- จับคู่ pattern นี้กับ workflow "evaluator-optimizer" ของ Anthropic และ output guardrails ของ OpenAI Agents SDK

## ปัญหา (The Problem)

agent สร้างคำตอบที่เกือบถูกต้อง บางทีโค้ดสักบรรทัดมี syntax error บางทีสรุปยาวเกินไป บางทีแผนงานตกหล่น edge case สิ่งที่คุณต้องการคือให้ agent วิจารณ์ output ของตัวเองแล้วแก้ไขให้ถูกต้อง

Self-Refine แสดงให้เห็นว่าวิธีนี้ใช้ได้ผลกับโมเดลตัวเดียว โดยไม่ต้องมีข้อมูลสำหรับเทรนและไม่ต้องใช้ RL แต่มีข้อแม้ว่า LLM ตรวจสอบตัวเองได้ไม่ดีเมื่อเป็นข้อเท็จจริงที่ยาก CRITIC เสนอวิธีแก้ คือส่งขั้นตอน verify ผ่านเครื่องมือภายนอก (search, code interpreter, calculator, test runner)

เมื่อรวมสองงานวิจัยนี้เข้าด้วยกัน จะได้ค่าเริ่มต้นของการปรับปรุงแบบวนซ้ำในปี 2026 คือ generate, verify (ใช้เครื่องมือภายนอกเมื่อทำได้), refine และหยุดเมื่อ verifier ผ่าน

## แนวคิด (The Concept)

### Self-Refine (Madaan et al., NeurIPS 2023)

LLM ตัวเดียว ทำงาน 3 บทบาท:

```
generate(task)            -> output_0
feedback(task, output_0)  -> critique_0
refine(task, output_0, critique_0, history) -> output_1
feedback(task, output_1)  -> critique_1
refine(task, output_1, critique_1, history) -> output_2
...
stop when feedback says "no issues" or budget exhausted.
```

รายละเอียดสำคัญ: `refine` เห็น history ทั้งหมด คือ output และ critique ก่อนหน้าทุกรอบ จึงไม่ทำผิดซ้ำ งานวิจัยทำ ablation เรื่องนี้ไว้ และพบว่าถ้าตัด history ออก คุณภาพจะลดลงอย่างมาก

ผลลัพธ์หลัก: ดีขึ้น +20 แบบ absolute โดยเฉลี่ยจาก 7 งาน (คณิตศาสตร์, โค้ด, acronym, บทสนทนา) รวมถึง GPT-4 โดยไม่ต้องเทรนเพิ่ม ไม่ใช้เครื่องมือภายนอก และใช้โมเดลตัวเดียว

### CRITIC (Gou et al., arXiv:2305.11738, v4 ก.พ. 2024)

จุดอ่อนของ Self-Refine คือขั้นตอน feedback เป็น LLM ให้คะแนนตัวเอง ซึ่งไม่น่าเชื่อถือเมื่อเป็นข้อเท็จจริง (hallucination มักดูน่าเชื่อถือสำหรับโมเดลที่สร้างมันขึ้นมา) CRITIC แทนที่ `feedback(task, output)` ด้วย `verify(task, output, tools)` โดย `tools` ประกอบด้วย:

- search engine สำหรับตรวจข้อเท็จจริง
- code interpreter สำหรับตรวจความถูกต้องของโค้ด
- calculator สำหรับการคำนวณ
- verifier เฉพาะโดเมน (unit test, type checker, linter)

verifier สร้าง critique ที่มีโครงสร้างและอิงผลจากเครื่องมือ จากนั้น refiner จึงปรับปรุงงานโดยอิงจาก critique นี้

ผลลัพธ์หลัก: CRITIC ทำได้ดีกว่า Self-Refine ในงานด้านข้อเท็จจริง เพราะ critique มีหลักฐานอ้างอิง ส่วนงานที่ไม่มี verifier ภายนอก (การเขียนเชิงสร้างสรรค์, การจัดรูปแบบ) CRITIC จะลดรูปเป็น Self-Refine

### เงื่อนไขการหยุด

มีสองรูปแบบที่พบบ่อย:

1. **verifier ผ่าน** การทดสอบภายนอกคืนค่าสำเร็จ เป็นแบบที่ควรใช้เมื่อทำได้ (unit test, type checker, guardrail assertion)
2. **ไม่มี feedback** โมเดลบอกว่า "output ใช้ได้แล้ว" ถูกกว่าแต่ไม่น่าเชื่อถือ ควรใช้คู่กับเพดานจำนวนรอบสูงสุด

ค่าเริ่มต้นในปี 2026 คือใช้ทั้งสองแบบร่วมกัน: "หยุดเมื่อ verifier ผ่าน หรือโมเดลบอกว่าใช้ได้แล้ว และรอบ >= 2 หรือรอบ >= max_iterations"

### Evaluator-Optimizer (Anthropic, 2024)

บทความของ Anthropic เมื่อเดือนธันวาคม 2024 ระบุ pattern นี้เป็นหนึ่งใน workflow pattern ทั้งห้า มีสองบทบาท:

- Evaluator: ให้คะแนน output และสร้าง critique
- Optimizer: แก้ไข output ตาม critique

วนซ้ำจนกว่า evaluator จะผ่าน นี่คือ Self-Refine/CRITIC ในมุมมองของ Anthropic รายละเอียดด้านวิศวกรรมสำคัญที่ Anthropic เพิ่มเข้ามาคือ prompt ของ evaluator และ optimizer ควรต่างกันอย่างมีนัยสำคัญ เพื่อไม่ให้โมเดลเพียงแค่อนุมัติให้ผ่านไปเฉยๆ

### Output guardrails ของ OpenAI Agents SDK

OpenAI Agents SDK มี pattern นี้ในชื่อ "output guardrails" guardrail คือ validator ที่ทำงานกับ output สุดท้ายของ agent หาก guardrail ทำงาน (raise `OutputGuardrailTripwireTriggered`) output จะถูกปฏิเสธและ agent สามารถลองใหม่ได้ guardrail เรียกใช้เครื่องมือได้ (แบบ CRITIC) หรือเป็นฟังก์ชันล้วนๆ ก็ได้ (แบบ Self-Refine)

### ข้อผิดพลาดที่พบในปี 2026

- **Rubber-stamp loop** โมเดลตัวเดียวกันทำทั้ง generation และ critique ด้วย prompt สไตล์เดียวกัน จะลงเอยที่ "ดูดีแล้ว" ให้ใช้ prompt ที่มีโครงสร้างต่างกัน หรือใช้โมเดลที่เล็กกว่าและถูกกว่าสำหรับ critique
- **Over-refinement** การ refine แต่ละรอบเพิ่ม latency และ token ควรตั้งงบไว้ 1-3 รอบ หลังจากนั้นให้ส่งต่อให้คนตรวจสอบ
- **CRITIC กับงานที่ไม่ซับซ้อน** หากไม่มี verifier ภายนอก CRITIC จะเสื่อมเป็น Self-Refine อย่าเสีย latency ไปกับ verifier จำลอง

```figure
self-refine
```

## เขียนเอง (Build It)

`code/main.py` เขียน Self-Refine และ CRITIC บนงานตัวอย่างขนาดเล็ก คือสร้างรายการ bullet สั้นๆ จากหัวข้อที่กำหนด verifier ตรวจรูปแบบ (3 bullet โดยแต่ละอันยาวไม่เกิน 60 ตัวอักษร) CRITIC เพิ่ม "fact verifier" ภายนอกที่ลงโทษ hallucination ที่รู้จักอยู่แล้ว

ส่วนประกอบ:

- `generate` — ตัวสร้างที่เขียนสคริปต์ไว้ล่วงหน้า
- `feedback` — self-critique แบบ LLM
- `verify_external` — verifier แบบ CRITIC ที่อิงหลักฐานภายนอก
- `refine` — เขียน output ใหม่โดยอิง history
- เงื่อนไขการหยุด — verifier ผ่าน หรือครบ 4 รอบ

รันได้ดังนี้:

```
python3 code/main.py
npx tsx code/main.ts
```

เปรียบเทียบผลรันของ Self-Refine กับ CRITIC CRITIC จับข้อผิดพลาดด้านข้อเท็จจริงที่ Self-Refine พลาดไปได้ เพราะ verifier ภายนอกมีหลักฐานอ้างอิงที่ self-critic ไม่มี

## ใช้งานจริง (Use It)

evaluator-optimizer ของ Anthropic คือ pattern นี้ในภาษาที่เหมาะกับ Claude output guardrails ของ OpenAI Agents SDK มีโครงสร้างแบบ CRITIC (guardrail เรียกใช้เครื่องมือได้) LangGraph มี reflection node ที่ทำงานคล้าย Self-Refine ส่วน Gemini 2.5 Computer Use ของ Google เพิ่ม safety evaluator ทุกขั้นตอน ซึ่งเป็น CRITIC แบบหนึ่ง: ทุก action จะถูกตรวจสอบก่อน commit

## นำไปใช้งาน (Ship It)

`outputs/skill-refine-loop.md` กำหนดค่า evaluator-optimizer loop จากลักษณะงาน, ความพร้อมของ verifier และงบจำนวนรอบ แล้วสร้าง prompt สำหรับ generator, evaluator/verifier และ optimizer พร้อมนโยบายการหยุด

## แบบฝึกหัด (Exercises)

1. รันตัวอย่างด้วย max_iterations=1 CRITIC ยังช่วยได้หรือไม่
2. แทนที่ verifier ภายนอกด้วย verifier ที่มี noise (false positive แบบสุ่ม 30%) loop ทำงานอย่างไร นี่คือสภาพจริงของ guardrail stack ส่วนใหญ่ในปี 2026
3. เขียนตัวแปรแบบ "generator กับ critic ใช้โมเดลต่างกัน" คือโมเดลใหญ่ generate และโมเดลเล็ก critique ได้ผลดีกว่าการใช้โมเดลเดียวกันหรือไม่
4. อ่าน CRITIC ส่วนที่ 3 (arXiv:2305.11738 v4) ระบุหมวดหมู่เครื่องมือตรวจสอบทั้งสามหมวด พร้อมยกตัวอย่างหมวดละหนึ่งตัวอย่าง
5. จับคู่ `output_guardrails` ของ OpenAI Agents SDK กับบทบาท verifier ของ CRITIC SDK ทำอะไรผิดพลาด และทำอะไรได้ถูกต้อง

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Self-Refine | "LLM ที่แก้ตัวเองได้" | loop แบบ generate -> feedback -> refine ในโมเดลเดียว พร้อม history |
| CRITIC | "การตรวจสอบที่อิงเครื่องมือ" | แทนที่ feedback ด้วย verifier ภายนอก (search, code, calc, tests) |
| Evaluator-Optimizer | "workflow pattern ของ Anthropic" | สองบทบาท คือ evaluator ให้คะแนน และ optimizer แก้ไข วนซ้ำจนลู่เข้า |
| Output guardrail | "การตรวจสอบภายหลัง" | validator ของ OpenAI Agents SDK ที่ทำงานหลังจาก agent สร้าง output |
| Verify step | "ขั้นตอน critique" | การตัดสินใจที่สำคัญที่สุด: อิงหลักฐานภายนอกหรือให้คะแนนตัวเอง |
| Refine history | "สิ่งที่โมเดลเคยลองไปแล้ว" | output และ critique ก่อนหน้าที่ใส่ไว้หน้า refine prompt ถ้าตัดออกคุณภาพจะพังลง |
| Rubber-stamp loop | "ความล้มเหลวจากการเห็นด้วยกับตัวเอง" | critique ที่ใช้ prompt เดียวกันคืนค่า "ดูดี" แก้ได้ด้วย prompt ที่มีโครงสร้างต่างกัน |
| Stop condition | "การทดสอบการลู่เข้า" | verifier ผ่าน หรือไม่มี feedback และถึงเพดานจำนวนรอบ ห้ามใช้เงื่อนไขเดียว |

## อ่านเพิ่มเติม (Further Reading)

- [Madaan et al., Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651) — งานวิจัยต้นฉบับ
- [Gou et al., CRITIC (arXiv:2305.11738)](https://arxiv.org/abs/2305.11738) — การตรวจสอบที่อิงเครื่องมือ
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — workflow pattern แบบ evaluator-optimizer
- [OpenAI Agents SDK docs](https://openai.github.io/openai-agents-python/) — output guardrails ในฐานะ verifier แบบ CRITIC
