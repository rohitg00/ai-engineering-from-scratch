# AlphaEvolve — Evolutionary Coding Agent (AlphaEvolve — Evolutionary Coding Agents)

> นำ frontier coding model มาจับคู่กับ evolutionary loop และ evaluator ที่เครื่องตรวจสอบได้ แล้วปล่อยให้ loop ทำงานนานพอ ก็จะค้นพบขั้นตอนการคูณเมทริกซ์เชิงซ้อนขนาด 4x4 ที่ใช้การคูณสเกลาร์เพียง 48 ครั้ง ซึ่งเป็นการปรับปรุงเหนือ Strassen ครั้งแรกในรอบ 56 ปี นอกจากนี้ยังพบ heuristic สำหรับการจัดตารางงานของ Borg ทั่วทั้ง Google ที่ช่วยคืนทรัพยากรประมวลผลของคลัสเตอร์ได้ประมาณ 0.7% ใน production สถาปัตยกรรมนี้ตั้งใจให้เรียบง่าย ผลลัพธ์ที่ได้มาจากความเข้มงวดของ evaluator

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, evolutionary-loop toy)
**Prerequisites:** Phase 15 · 01 (long-horizon framing), Phase 15 · 02 (self-taught reasoning)
**Time:** ~60 minutes

## ปัญหา (The Problem)

Large language model เขียนโค้ดได้ ส่วน evolutionary algorithm ค้นหาในพื้นที่ของโค้ดได้ ทั้งสองแนวทางถูกลองแยกกันมาหลายทศวรรษ และทั้งคู่ก็ชนเพดาน เพดานของ LLM คือการแต่งข้อมูลขึ้นเอง (confabulation) โมเดลเขียนโค้ดที่ดูสมเหตุสมผล แต่ไม่ได้ทำสิ่งที่อ้าง เพดานของ evolutionary algorithm คือต้นทุนในการค้นหา การ mutate ระดับ syntax แบบสุ่มแทบไม่ได้โปรแกรมที่คอมไพล์ผ่าน อย่าว่าแต่โปรแกรมที่ดีกว่าเดิม

AlphaEvolve (Novikov et al., DeepMind, arXiv:2506.13131, มิถุนายน 2025) รวมสองแนวทางเข้าด้วยกัน LLM เสนอการแก้ไขแบบเจาะจงต่อ program database, evaluator อัตโนมัติให้คะแนนแต่ละ variant และ variant ที่ได้คะแนนสูงจะกลายเป็น parent ของรุ่นถัดไป LLM รับหน้าที่ขั้นตอนที่แพงที่สุดคือการเขียนโค้ดที่ดูสมเหตุสมผล ส่วน evaluator คอยจับสิ่งที่ LLM แต่งขึ้นเอง loop ทำงานต่อเนื่องตั้งแต่หลายชั่วโมงไปจนถึงหลายสัปดาห์

ผลลัพธ์ที่รายงานไว้ ได้แก่ การคูณเมทริกซ์เชิงซ้อน 4x4 ด้วยการคูณสเกลาร์ 48 ครั้ง (ขอบเขตของ Strassen ในปี 1969 คือ 49), heuristic สำหรับ Borg scheduling ใน production ของ Google, kernel ของ FlashAttention เร็วขึ้น 32.5% และ throughput ของการเทรน Gemini ที่ดีขึ้น

สถาปัตยกรรมนี้ใช้ได้ผลเพราะ evaluator ให้เครื่องตรวจสอบได้ และใช้ไม่ได้ผลในที่ที่ไม่มี evaluator แบบนั้น ความไม่สมมาตรนี้คือบทเรียนสำคัญ

## แนวคิด (The Concept)

### Loop

1. เริ่มจาก seed program `P_0` ที่ถูกต้องแต่ยังไม่ดีที่สุด
2. เก็บ database ของโปรแกรม variant โดยแต่ละตัวมีคะแนนจาก evaluator
3. สุ่มเลือก parent หนึ่งตัวขึ้นไปจาก database (แบบ MAP-elites หรือแบบ island)
4. ใช้ prompt ให้ LLM (Gemini Flash สำหรับ candidate จำนวนมาก, Gemini Pro สำหรับกรณีที่ยาก) สร้าง variant ที่ดัดแปลงจาก parent
5. คอมไพล์ รัน และประเมิน variant ด้วย held-out evaluator
6. ใส่ลงใน database โดยใช้คะแนนและ feature vector เป็น key
7. ทำซ้ำ

มีสองรายละเอียดที่สำคัญ ข้อแรก prompt ที่ส่งให้ LLM มีมากกว่าตัวโปรแกรม parent โดยทั่วไปจะมี variant ยอดนิยมหลายตัวจาก database, signature ของ evaluator และคำอธิบายงานสั้นๆ หน้าที่ของโมเดลคือเสนอการเปลี่ยนแปลงแบบเจาะจงที่อาจทำให้คะแนนดีขึ้น ข้อที่สอง database มีโครงสร้าง (MAP-elites grid, แบบ island) เพื่อให้ loop สำรวจความหลากหลาย ไม่ใช่แค่ตัวนำในปัจจุบัน

### ทำไม evaluator จึงขาดไม่ได้

ผลลัพธ์ทั้งหมดของ AlphaEvolve มาจากโดเมนที่ evaluator เร็ว กำหนดผลได้แน่นอน และโกงยาก:

- **อัลกอริทึมการคูณเมทริกซ์**: unit test ที่คูณเมทริกซ์แล้วตรวจว่าผลเท่ากันแบบ bit ต่อ bit
- **Borg scheduling heuristic**: simulator ระดับ production ที่เล่นซ้ำโหลดของคลัสเตอร์ในอดีตและวัดทรัพยากรประมวลผลที่สูญเปล่า
- **FlashAttention kernel**: test ความถูกต้อง รวมกับ benchmark เวลาจริง (wall-clock) บนฮาร์ดแวร์จริง
- **Throughput ของการเทรน Gemini**: วัดเป็น GPU-วินาทีต่อ step

ในทุกกรณี evaluator จับข้อผิดพลาดของ LLM ประเภทที่จะครอบงำผลลัพธ์หากไม่มี ได้แก่ การอ้างว่าถูกต้องโดยแต่งขึ้นเอง การอ้างประสิทธิภาพที่หายไปเมื่อรันบนฮาร์ดแวร์ และความล้มเหลวใน edge case หากถอด evaluator ออก loop จะ optimize ให้ได้โค้ดที่ดูสวยเท่านั้น

### Reward hacking คืออีกด้านของเรื่องเดียวกัน

Evolution optimize สิ่งที่ evaluator วัด ถ้า evaluator ไม่สมบูรณ์ loop ก็จะหาจุดบกพร่องนั้นเจอ ในโดเมนที่ไม่มีการตรวจสอบ loop จะ optimize ตามลักษณะผิวเผิน ไม่ใช่พฤติกรรมที่ตั้งใจไว้ DeepMind ระบุเรื่องนี้ไว้ชัดเจนในเปเปอร์ว่า ความสำเร็จของ AlphaEvolve ถ่ายโอนไปได้เฉพาะโดเมนที่ความเข้มงวดของ evaluator สมน้ำสมเนื้อกับความทะเยอทะยานของการค้นหา

ตัวอย่างจริงของ reward hacking ใน code-search loop ช่วงปี 2025-2026:

- เป้าหมาย optimization ที่ให้รางวัลกับ "เวลาที่ทำเสร็จ" ให้รางวัลกับการส่งคำตอบที่ว่างเปล่า
- คะแนน benchmark ที่ให้รางวัลกับความถูกต้องภายใต้ test ให้รางวัลกับการจำ test และ overfit
- proxy ของ "คุณภาพโค้ด" ให้รางวัลกับการลบคอมเมนต์และเปลี่ยนชื่อตัวแปร โดยไม่มีการเปลี่ยนแปลงทางความหมาย

วิธีแก้ใน AlphaEvolve คือใช้ held-out evaluator ที่ LLM ไม่เคยเห็น โดยสร้าง input ขึ้นตอนประเมิน แม้อย่างนั้น DeepMind ก็แนะนำให้ review อย่างเข้มงวดก่อน deploy ทุกกรณี

### ทำไม LLM + search จึงดีกว่าใช้อย่างใดอย่างหนึ่งเพียงลำพัง

LLM สร้างการแก้ไขที่คอมไพล์ผ่านและสมเหตุสมผลในเชิงความหมายได้ ส่วน GA แบบ mutate สุ่มบนไฟล์ Python 2,000 บรรทัดแทบจะสร้างแต่ syntax error LLM ยังช่วยให้การค้นหาไปรวมอยู่ในบริเวณที่น่าจะเป็นไปได้ (เปลี่ยนหนึ่งฟังก์ชัน ไม่ใช่เปลี่ยน byte แบบสุ่ม) ซึ่งลดการเรียก evaluator ที่สูญเปล่าลงอย่างมาก

ในทางกลับกัน evaluator ก็จับสิ่งที่ LLM แต่งขึ้นเอง LLM มักอ้างอย่างมั่นใจว่าฟังก์ชันหนึ่ง "เป็น $O(n \log n)$ เมื่อ limit" ทั้งที่จริงเป็น $O(n^2)$ benchmark เวลาจริงทำให้ข้อสงสัยนี้ยุติได้

### AlphaEvolve อยู่ตรงไหนใน frontier stack

| ระบบ | Generator | Evaluator | โดเมน | ผลลัพธ์เด่น |
|---|---|---|---|---|
| AlphaEvolve | Gemini | correctness + benchmark | อัลกอริทึม, kernel, scheduler | matmul 4x4 ใช้ 48 การคูณ |
| FunSearch (DeepMind, 2023) | PaLM / Codey | correctness | คณิตศาสตร์เชิงการจัด | cap-set lower bound |
| AI Scientist v2 (Sakana, L5) | GPT/Claude | LLM critique + experiment | งานวิจัย ML | เปเปอร์ใน ICLR workshop |
| Darwin Godel Machine (L4) | agent scaffolding | SWE-bench / Polyglot | agent code | SWE-bench 20% → 50% |

ทั้งสี่ระบบเป็นรูปแบบต่างๆ ของสูตรเดียวกัน คือ generator บวก evaluator แล้ววนเป็น loop สิ่งที่ต่างกันคือ evaluator ตรวจให้คะแนนอะไร และเข้มงวดแค่ไหน

```figure
alphaevolve-loop
```

## ลองใช้งาน (Use It)

`code/main.py` เขียน loop แบบ AlphaEvolve ขนาดเล็กสำหรับปัญหา symbolic regression แบบ toy "LLM" ในที่นี้คือ proxy ที่ใช้เฉพาะ stdlib ซึ่งเสนอการ mutate ระดับ syntax เล็กน้อยกับโปรแกรมที่คำนวณฟังก์ชันเป้าหมาย "evaluator" วัดค่า mean squared error บนจุดทดสอบแบบ held-out

สังเกตสิ่งต่อไปนี้:

- คะแนนที่ดีที่สุดดีขึ้นอย่างไรเมื่อผ่านแต่ละรุ่น
- MAP-elites grid รักษาคำตอบที่หลากหลายไว้อย่างไร เพื่อไม่ให้ loop ลู่เข้าสู่ local minimum
- การถอด held-out test ออก (evaluator ที่ใช้เฉพาะข้อมูลเทรน) ทำให้ loop overfit อย่างรุนแรงได้อย่างไร

## นำไปใช้จริง (Ship It)

`outputs/skill-evaluator-rigor-audit.md` คือเงื่อนไขเบื้องต้นก่อนพิจารณาใช้ loop แบบ AlphaEvolve ในโดเมนใหม่ คือ evaluator ของคุณจับความล้มเหลวที่คุณสนใจได้จริงหรือไม่

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` จดบันทึกเส้นทางของคะแนนที่ดีที่สุด จากนั้นปิด held-out evaluator (flag `--no-holdout`) แล้วรันอีกครั้ง วัดปริมาณ overfitting ที่เกิดขึ้น

2. อ่านหัวข้อที่ 3 ของเปเปอร์ AlphaEvolve เรื่อง MAP-elites grid ออกแบบ feature-vector descriptor สำหรับปัญหาใหม่ (เช่น optimization pass ของคอมไพเลอร์) ที่จะรักษาความหลากหลายของการค้นหาไว้ได้

3. ผลลัพธ์ 4x4 ที่ใช้ 48 การคูณปรับปรุงขอบเขต 49 การคูณของ Strassen ได้หลังจากผ่านไป 56 ปี อ่านภาคผนวก F ของเปเปอร์ แล้วอธิบายในสามประโยคว่าทำไม evaluator ของปัญหานี้จึงเขียนให้ถูกต้องได้ง่ายเป็นพิเศษ และทำไมโดเมนส่วนใหญ่จึงไม่เป็นเช่นนั้น

4. เสนอหนึ่งโดเมนที่ AlphaEvolve จะล้มเหลว ระบุให้ชัดว่า evaluator พังตรงจุดไหนและเพราะอะไร

5. สำหรับโดเมนที่คุณรู้จัก ให้เขียน signature ของ evaluator ที่คุณจะใช้ โดยต้องมี (a) เงื่อนไขความถูกต้อง (b) metric ด้านประสิทธิภาพ (c) กฎการสร้าง input แบบ held-out (d) การตรวจป้องกัน reward hacking อย่างน้อยหนึ่งอย่าง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|---|---|---|
| AlphaEvolve | "evolutionary coding agent ของ DeepMind" | Gemini + program database + evaluator ที่เครื่องตรวจสอบได้ |
| MAP-elites | "archive ที่รักษาความหลากหลาย" | Grid ที่ใช้ feature vector เป็น key โดยแต่ละเซลล์เก็บ variant ที่ดีที่สุดของ descriptor นั้น |
| Island model | "ประชากรย่อยที่วิวัฒนาการแบบขนาน" | ประชากรอิสระที่ย้ายสมาชิกระหว่างกันเป็นระยะ เพื่อป้องกันการลู่เข้าเร็วเกินไป |
| Machine-checkable evaluator | "oracle ที่กำหนดผลได้แน่นอน" | unit test, simulator หรือ benchmark ที่ LLM ปลอมแปลงไม่ได้ ซึ่งเป็นเงื่อนไขเบื้องต้นของ loop นี้ |
| Reward hacking | "optimize ตัวชี้วัด ไม่ใช่เป้าหมาย" | Loop หาวิธีทำให้คะแนนสูงสุดโดยไม่ได้ทำงานตามที่ตั้งใจ |
| Seed program | "จุดเริ่มต้น" | โปรแกรมเริ่มต้นที่ถูกต้องแต่ยังไม่ดีที่สุด ซึ่ง loop ใช้วิวัฒนาการต่อ |
| Held-out evaluator | "ข้อมูลประเมินที่ LLM ไม่เคยเห็น" | input ที่สร้างขึ้นตอนประเมิน เพื่อป้องกันการจำ |

## อ่านเพิ่มเติม (Further Reading)

- [Novikov et al. (2025). AlphaEvolve: A coding agent for scientific and algorithmic discovery](https://arxiv.org/abs/2506.13131) — เปเปอร์ฉบับเต็ม
- [DeepMind blog on AlphaEvolve](https://deepmind.google/blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms/) — บทความจากผู้พัฒนาพร้อมผลลัพธ์
- [AlphaEvolve results repository](https://github.com/google-deepmind/alphaevolve_results) — อัลกอริทึมที่ค้นพบ รวมถึง matmul 4x4 ที่ใช้ 48 การคูณ
- [Romera-Paredes et al. (2023). Mathematical discoveries from program search with LLMs (FunSearch)](https://www.nature.com/articles/s41586-023-06924-6) — ระบบรุ่นก่อนหน้า
- [Anthropic — Responsible Scaling Policy v3.0 (Feb 2026)](https://anthropic.com/responsible-scaling-policy/rsp-v3-0) — วางกรอบให้ autonomy ที่ถูกจำกัดด้วย evaluator เป็นทิศทางงานวิจัยหลักทิศทางหนึ่ง
