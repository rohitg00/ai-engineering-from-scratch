# ภาพรวมของ Autonomous Coding Agent (2026) (The Autonomous Coding Agent Landscape (2026))

> คะแนน SWE-bench Verified พุ่งจาก 4% เป็น 80.9% ภายในไม่ถึงสามปี โมเดล Claude Sonnet 4.5 ตัวเดียวกันทำได้ 43.2% บน SWE-agent v1 และ 59.8% บน Cline autonomous ซึ่งหมายความว่าโครงสร้างรอบโมเดลตอนนี้สำคัญพอ ๆ กับตัวโมเดลเอง OpenHands (เดิมชื่อ OpenDevin) เป็นแพลตฟอร์ม MIT-licensed ที่มีการพัฒนาต่อเนื่องมากที่สุด และ CodeAct loop ของมันรันการกระทำที่เป็น Python ใน sandbox โดยตรง แทนที่จะใช้ JSON tool call ตัวเลขพาดหัวเหล่านี้ซ่อนปัญหาเชิงวิธีวิทยาไว้: จาก 500 งานของ SWE-bench Verified มี 161 งานที่ต้องแก้แค่ 1–2 บรรทัด ส่วน SWE-bench Pro (งานที่ต้องแก้ 10+ บรรทัด) โมเดล frontier ตัวเดียวกันทำได้เพียง 23–59%

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, CodeAct vs JSON tool-call comparison)
**Prerequisites:** Phase 14 · 07 (Tool use), Phase 15 · 01 (Long-horizon agents)
**Time:** ~45 minutes

## ปัญหา (The Problem)

"coding agent ตัวไหนดีที่สุด" เป็นคำถามที่ถามผิด คำถามที่ถูกคือ: บนชุดงานที่ตรงกับงานของฉัน และด้วยโครงสร้างที่ฉันจะใช้งานจริงใน production ฉันจะได้ความน่าเชื่อถือแบบ end-to-end เท่าไร

ระหว่างปี 2022 ถึง 2026 วงการได้เรียนรู้ว่า scaffolding ซึ่งได้แก่ ชั้น retrieval, planner, sandbox, วงวนแก้ไขและตรวจสอบ และรูปแบบของ feedback เป็นส่วนที่รับน้ำหนักหลักของระบบ Claude Sonnet 4.5 บน SWE-agent v1 ได้ 43.2% บน SWE-bench Verified ส่วนโมเดลเดียวกันภายใน scaffold แบบ autonomous ของ Cline ได้ 59.8% ต่างกัน 16.6 จุดเต็ม ทั้งที่น้ำหนักโมเดลเหมือนกัน โมเดลพื้นฐานเป็นเพียงส่วนประกอบ ส่วนวงวนคือผลิตภัณฑ์จริง

ปัญหาที่ตามมาคือการที่ benchmark อิ่มตัวทำให้มองไม่เห็นการถดถอย SWE-bench Verified ใกล้จะอิ่มตัวแล้ว และงานง่ายจำนวนมาก (161 จาก 500 งานที่ต้องแก้ไม่เกิน 2 บรรทัด) ดันคะแนนสูงสุดให้ขึ้นไป คุณภาพในโลกจริงจะวัดได้ดีกว่าบนการกระจายตัวของงานอย่าง SWE-bench Pro (การแก้ 10+ บรรทัด) ซึ่งโมเดลชั้นนำกลุ่มเดิมยังอยู่ที่ 23–59%

## แนวคิด (The Concept)

### SWE-bench ในหนึ่งย่อหน้า

SWE-bench (Jimenez et al.) นำ GitHub issue จริงที่มี ground-truth patch มาให้ agent สร้าง patch ที่ทำให้ test suite ผ่าน SWE-bench Verified (OpenAI, 2024) คือชุดย่อย 500 งานที่มนุษย์คัดแล้ว โดยตัดงานที่กำกวมและงานที่เสียออก SWE-bench Pro คือรุ่นที่ยากกว่า เป็นงานที่ต้องแก้ 10+ บรรทัด ซึ่ง agent ระดับ frontier ทำได้เพียง 23–59%

### เส้นโค้งจาก 2022 → 2026 แสดงอะไรจริง ๆ

- **2022**: โมเดลงานวิจัยทำได้ประมาณ 4% บน SWE-bench แบบดิบ
- **2024**: GPT-4 + scaffolding แบบ Devin ได้ประมาณ 14%; SWE-agent ได้ประมาณ 12%
- **2025**: Claude 3.5/3.7 Sonnet ภายใน Aider และ SWE-agent ไปถึงช่วง 40–55%
- **2026**: Claude Sonnet 4.5 และคู่แข่งระดับ frontier ได้ 70–80%+ บน SWE-bench Verified leaderboard ของ Epoch AI ติดตามตัวเลขนี้แบบสด

ความชันของเส้นโค้งมาจากสามแหล่งที่ทบต้นกัน: โมเดลพื้นฐานที่ดีขึ้น, scaffolding ที่ดีขึ้น (CodeAct, reflection, verifier loop) และ benchmark ที่ดีขึ้น (Verified ที่ตัด noise ออก)

### CodeAct กับ JSON tool call

OpenHands (All-Hands-AI, arXiv:2407.16741, เดิมชื่อ OpenDevin) เดิมพันด้วยการออกแบบสถาปัตยกรรมที่เฉพาะเจาะจง แทนที่จะให้โมเดลส่ง JSON tool call ให้ host ถอดรหัสและรัน โมเดลจะส่งโค้ด Python ออกมา แล้ว kernel แบบ Jupyter รันมันใน sandbox agent จึงวนลูปผ่านไฟล์ เชื่อมหลาย tool เข้าด้วยกัน และดักจับ exception ของตัวเองได้ภายในการกระทำเดียว

ข้อแลกเปลี่ยนมีดังนี้:

- **JSON tool call**: แต่ละการกระทำใช้หนึ่ง turn ตรวจสอบง่าย ความสามารถในการประกอบกันจำกัด ปลอดภัยโดยค่าเริ่มต้นเพราะทุก call ผ่าน validator ที่ชัดเจน
- **CodeAct**: การกระทำเดียวอาจเป็นโปรแกรมทั้งโปรแกรม ประกอบกันได้ดี แต่ต้องมี sandbox ที่แข็งแรง (OpenHands ใช้การแยกด้วย Docker) โหมดความล้มเหลวรวมทุกอย่างที่ runtime ของ sandbox อนุญาต

ทั้งสองสถาปัตยกรรมถูกใช้งานจริงแล้ว CodeAct เป็นที่นิยมในแพลตฟอร์มโอเพนซอร์ส (OpenHands, smolagents) ส่วน JSON tool call ยังครองตลาดในบริการแบบ managed (Anthropic Managed Agents, OpenAI Assistants) ซึ่งผู้ให้บริการควบคุม executor เอง

### Scaffold ในภูมิทัศน์ปี 2026

| Scaffold | ลิขสิทธิ์ | รูปแบบการรัน | คุณสมบัติที่โดดเด่น |
|---|---|---|---|
| OpenHands (OpenDevin) | MIT | CodeAct ใน Docker | แพลตฟอร์มโอเพนซอร์สที่พัฒนาต่อเนื่องมากที่สุด; replay event stream ได้ |
| SWE-agent | MIT | Agent-Computer Interface (ACI) | scaffold end-to-end ตัวแรกสำหรับ SWE-bench |
| Aider | Apache-2 | แก้ไขผ่าน diff ในรีโพเก็บในเครื่อง | scaffold เรียบง่าย มีเสถียรภาพต่อการถดถอยสูง |
| Cline | Apache-2 | VS Code agent พร้อม tool policy | scaffold โอเพนซอร์สที่ได้คะแนนสูงสุดบน Sonnet 4.5 |
| Devin (Cognition) | Proprietary | VM แบบ managed + planner | เป็นผลิตภัณฑ์หมวด "AI software engineer" รายแรก |
| Claude Code | Proprietary | โหมดสิทธิ์ + routines | บทที่ 10 อธิบาย agent loop อย่างละเอียด |

### ทำไม scaffolding จึงครองความสำคัญ

การรันงานเขียนโค้ดคือ trajectory ระยะยาว (บทที่ 1) ความน่าเชื่อถือจะทบต้นไปตามขั้นตอน มีสามจุดที่ scaffolding ช่วยเพิ่มคะแนนได้:

1. **Retrieval**: การหาไฟล์ที่ถูกต้องเพื่ออ่านคือคอขวดที่มองไม่เห็น ACI ของ SWE-agent, file-index ของ OpenHands และ repo-map ของ Aider ล้วนแก้ปัญหานี้
2. **Verifier loop**: การรัน test อ่าน stack trace และลองใหม่ให้ผลต่างเกิน 10 จุดบน SWE-bench
3. **การจำกัดความเสียหายเมื่อเกิดข้อผิดพลาด**: sandbox ที่ rollback เมื่อเกิด error ป้องกันความเสียหายที่ทบต้น โมเดลเดียวกันที่มีและไม่มี verifier loop ดูเหมือนเป็นผลิตภัณฑ์คนละตัวเลย

### benchmark อิ่มตัวและการกระจายตัวจริง

ทั้งทีมผู้เขียน OpenHands และ Epoch AI ชี้ว่า SWE-bench Verified มีหางของงานง่าย: 161 จาก 500 งานต้องแก้แค่ 1–2 บรรทัด คะแนนสูงจึงมาจากส่วนหางนี้บางส่วน SWE-bench Pro จำกัดอยู่ที่การแก้ 10+ บรรทัด และให้คะแนนอยู่ในช่วง 23–59% แม้กับระบบระดับ frontier การกระจายตัวของงานใน production ของคุณเกือบแน่นอนว่าใกล้กับ Pro มากกว่า Verified

นัยต่อการเลือก agent: ให้รันชุดย่อยที่คล้าย Pro จาก backlog ของ bug ที่คุณมีเอง คะแนนที่สำคัญคือคะแนนบนงานที่เป็นตัวแทนของสิ่งที่คุณส่งมอบจริง

```figure
a5-scaffold-delta
```

## นำไปใช้ (Use It)

`code/main.py` เปรียบเทียบ scaffold ของ agent แบบของเล่นสองตัวบนชุดงานขนาดเล็กที่กำหนดไว้:

1. scaffold **JSON tool call** ที่ทำหนึ่งการกระทำต่อหนึ่ง turn
2. scaffold **CodeAct** ที่ส่ง snippet Python ขนาดเล็กต่อหนึ่งการกระทำ

ทั้งสองใช้ "โมเดล" จำลองที่ทำงานด้วยกฎตายตัว เพื่อให้การเปรียบเทียบแยก scaffold ออกจากคุณภาพของโมเดล ผลลัพธ์แสดงว่า scaffold CodeAct แก้งานได้มากกว่าในจำนวน turn ที่น้อยกว่า แลกกับรัศมีความเสียหายต่อการกระทำหนึ่งครั้งที่ใหญ่ขึ้น

## นำไปใช้งานจริง (Ship It)

`outputs/skill-scaffold-audit.md` ช่วยคุณตรวจสอบ scaffold ของ coding agent ที่เสนอมาก่อนนำไปใช้: คุณภาพของ retrieval, การมี verifier, การแยก sandbox และความเหมาะสมของ benchmark กับการกระจายตัวของงานจริง

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แต่ละ scaffold ใช้กี่ turn บนชุดงานเดียวกัน และรัศมีความเสียหายต่อการกระทำหนึ่งครั้งของแต่ละตัวคือเท่าไร

2. อ่านเปเปอร์ OpenHands (arXiv:2407.16741) เปเปอร์โต้แย้งว่า CodeAct ดีกว่า JSON tool call ในงานที่ซับซ้อน ระบุโหมดความล้มเหลวหนึ่งข้อที่เปเปอร์ยอมรับ และเขียนหนึ่งประโยคว่าโหมดนั้นจะกลายเป็นปัญหาหลักใน production เมื่อใด

3. เลือกงานหนึ่งจาก backlog ของ bug ที่ต้องแก้ 10+ บรรทัดข้ามสองไฟล์ ประมาณความน่าจะเป็นที่โมเดล frontier จะสำเร็จแบบ end-to-end ภายใต้ (a) JSON tool call และ (b) CodeAct และอธิบายเหตุผลของช่องว่างนั้น

4. SWE-bench Verified มี 161 งานแบบไฟล์เดียวที่แก้ 1–2 บรรทัด ให้สร้างคะแนนที่ไม่รวมงานเหล่านั้น อันดับของ leaderboard เปลี่ยนไปอย่างไร

5. อ่าน "Introducing SWE-bench Verified" (OpenAI) อธิบายวิธีการเฉพาะที่ใช้ในการตัดงานที่กำกวมออก และระบุประเภทของงานหนึ่งประเภทที่การคัดกรองนี้อาจพลาด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|---|---|---|
| SWE-bench | "benchmark สำหรับการเขียนโค้ด" | GitHub issue จริงที่มี ground-truth patch และ test suite |
| SWE-bench Verified | "ชุดย่อยที่คัดแล้ว" | 500 งานที่มนุษย์คัดแล้ว ยังมีหางของงานง่ายอยู่ |
| SWE-bench Pro | "ชุดย่อยที่ยากกว่า" | การแก้ 10+ บรรทัด; frontier อยู่ที่ 23–59% |
| CodeAct | "code-as-action" | agent ส่ง Python; kernel แบบ Jupyter รันใน sandbox |
| JSON tool call | "function calling" | แต่ละการกระทำคือ payload JSON ที่มีโครงสร้าง ถูกตรวจสอบก่อนรัน |
| Scaffold | "agent framework" | Retrieval + planner + executor + verifier loop ที่ห่อโมเดลพื้นฐานไว้ |
| ACI (Agent-Computer Interface) | "รูปแบบของ SWE-agent" | ชุดคำสั่งที่ออกแบบให้เหมาะกับการใช้งานของ LLM ไม่ใช่ shell ของมนุษย์ |
| Verifier loop | "test-and-retry" | รัน test อ่านผลลัพธ์ แก้ patch; เป็นการปรับปรุงความน่าเชื่อถือที่สำคัญที่สุดที่ไม่เกี่ยวกับโมเดล |

## อ่านเพิ่มเติม (Further Reading)

- [Jimenez et al. — SWE-bench](https://www.swebench.com/) — benchmark ต้นฉบับและวิธีการ
- [OpenAI — Introducing SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/) — วิธีที่สร้างชุดย่อยที่คัดแล้ว
- [Wang et al. — OpenHands: An Open Platform for AI Software Developers](https://arxiv.org/abs/2407.16741) — สถาปัตยกรรม CodeAct และการออกแบบ event-stream
- [Epoch AI — SWE-bench leaderboard](https://epoch.ai/benchmarks) — คะแนนที่ติดตามแบบสด
- [Anthropic — Measuring agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy) — กรอบการพิจารณาความน่าเชื่อถือของ coding agent ในงานระยะยาว
