# การหาค่าที่เหมาะสมแบบ Swarm สำหรับ LLM (PSO, ACO) (Swarm Optimization for LLMs (PSO, ACO))

> การหาค่าที่เหมาะสมแบบ bio-inspired กำลังกลับมามีบทบาทกับ LLM อีกครั้ง **LMPSO** (arXiv:2504.09247) ใช้ PSO โดย velocity ของแต่ละ particle คือ prompt และ LLM จะสร้าง candidate ตัวถัดไปจาก prompt นั้น ทำงานได้ดีกับ output ที่เป็น structured sequence (เช่น math expression และโปรแกรม) **Model Swarms** (arXiv:2410.11163) มอง expert LLM แต่ละตัวเป็น PSO particle บน model-weight manifold และรายงานว่าได้ **การปรับปรุงเฉลี่ย 13.3%** เหนือ baseline 12 ตัวบน 9 dataset โดยใช้เพียง 200 instance **SwarmPrompt** (ICAART 2025) ผสม PSO กับ Grey Wolf เพื่อ prompt optimization **AMRO-S** (arXiv:2603.12933) ใช้ pheromone specialist ที่ได้แรงบันดาลใจจาก ACO สำหรับ routing ของ multi-agent LLM — **เร็วขึ้น 4.7 เท่า** มีหลักฐานการ routing ที่ตีความได้ และมีการอัปเดตแบบ asynchronous ที่มี quality gate ซึ่งแยก inference ออกจากการเรียนรู้ บทเรียนนี้เขียน PSO บน prompt parameter space และ ACO สำหรับ agent routing วัดว่าทำไมอัลกอริทึมคลาสสิกเหล่านี้จึงเหมาะกับยุค LLM และเมื่อไรที่ไม่เหมาะ

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 09 (Parallel Swarm Networks), Phase 16 · 14 (Consensus and BFT)
**Time:** ~75 minutes

## ปัญหา (Problem)

คุณมี prompt ที่ได้ 62% บน task eval ของคุณ และอยากปรับปรุงให้ดีขึ้น วิธีแรกที่คิดถึงคือการปรับ prompt ด้วยมือโดยไม่ใช้ gradient ซึ่งขยายขนาดได้ไม่ดี Reinforcement learning ต้องใช้ reward signal และ rollout จำนวนมากพอสำหรับการเทรน ส่วนการ backprop ผ่าน prompt แทบเป็นไปไม่ได้ เพราะ prompt คือ string แบบ discrete ไม่ใช่พารามิเตอร์ที่หา derivative ได้

การหาค่าที่เหมาะสมแบบ bio-inspired แบบคลาสสิก ได้แก่ PSO สำหรับ search space แบบต่อเนื่อง และ ACO สำหรับการเลือก path ถูกออกแบบมาสำหรับสถานการณ์นี้โดยเฉพาะ คือไม่ใช้ gradient ทำงานด้วย population และมีต้นทุนต่อการประเมินผลต่ำ เมื่อนำมาจับคู่กับ LLM สำหรับขั้นตอนการค้นหาที่ไม่ใช้ gradient คุณจะได้ optimizer ที่ใช้งานได้จริงอย่างน่าประหลาดใจ

รูปแบบเดียวกันนี้ใช้กับ agent *routing* ในระบบ multi-agent ได้ด้วย pheromone trail แบบ ACO บันทึกว่า agent ตัวไหนทำงานได้ดีที่สุดกับ task type แต่ละประเภท ช่วยให้ router ใช้ประโยชน์จาก trail นั้น และให้ pheromone ค่อย ๆ จางลงเพื่อให้สามารถค้นพบ route ใหม่ได้

## แนวคิด (Concept)

### ทบทวน PSO (Kennedy & Eberhart 1995)

Particle Swarm Optimization คือ population ของ particle ที่อยู่ใน search space แบบต่อเนื่อง แต่ละ particle มี position `x_i` และ velocity `v_i` ในแต่ละ iteration:

```
v_i <- w * v_i + c1 * r1 * (p_best_i - x_i) + c2 * r2 * (g_best - x_i)
x_i <- x_i + v_i
evaluate fitness(x_i)
update p_best_i if improved
update g_best if global best
```

โดย `p_best` คือค่าที่ดีที่สุดของ particle นั้นเอง `g_best` คือค่าที่ดีที่สุดของทั้ง swarm `w, c1, c2` คือน้ำหนักของ inertia, cognitive และ social ส่วน `r1, r2` คือ random factor

### PSO บน output ของ LLM — LMPSO

arXiv:2504.09247 ปรับ PSO ให้ใช้กับ output ที่ LLM สร้างขึ้นแบบมีโครงสร้าง (เช่น math expression และโปรแกรม) แต่ละ particle คือ candidate output หนึ่งตัว velocity คือ *prompt* ที่อธิบายว่าจะปรับ output ปัจจุบันให้เข้าใกล้ค่าที่ดีที่สุดของตัวเองและของทั้ง swarm อย่างไร LLM จะสร้าง output ใหม่จาก velocity prompt นั้น "inertia" ของ velocity คือ prompt ประเภท "ปรับทีละเล็กทีละน้อย"

วิธีนี้ทำงานได้ดีเมื่อ:
- output มีโครงสร้าง (parse ได้และประเมินผลได้)
- fitness วัดได้อัตโนมัติ (รัน test หรือคำนวณเลขคณิต)
- population มีขนาดเล็ก (ประมาณ 10-30 particle) เพื่อให้จำนวนการเรียก LLM ทั้งหมดยังอยู่ในระดับที่จัดการได้

วิธีนี้ทำงานไม่ดีเมื่อ fitness ต้องให้มนุษย์รีวิว เพราะต้นทุนต่อ iteration จะสูงเกินไป

### Model Swarms

arXiv:2410.11163 นำ PSO ออกจาก output layer แล้วไปใช้ที่ *model* layer แต่ละ "particle" คือ expert LLM หนึ่งตัว (พารามิเตอร์ของโมเดล) swarm จะเคลื่อนพารามิเตอร์เข้าหาค่าที่ดีที่สุดร่วมกันด้วยการอัปเดตแบบ gradient-free รายงานว่าได้การปรับปรุงเฉลี่ย 13.3% เหนือ baseline 12 ตัวบน 9 dataset โดยใช้เพียง 200 instance ต่อ iteration

แนวคิดสำคัญคือ expert LLM เหล่านี้อยู่ใกล้กันอยู่แล้วบน parameter manifold ที่ใช้ร่วมกัน (adapter weights, LoRA delta) การใช้ PSO บน subspace มิติต่ำนี้จึงมีต้นทุนต่ำและได้ผลดี

### ทบทวน ACO (Dorigo 1992)

Ant Colony Optimization คือ มด (ant) เดินผ่าน graph โดยแต่ละ path มี pheromone trail ความน่าจะเป็นที่มดจะเลือกเดินทางแต่ละทางถ่วงน้ำหนักด้วยความแรงของ pheromone มดที่ทำ task สำเร็จจะวาง pheromone ตามคุณภาพของคำตอบ และ pheromone จะค่อย ๆ จางลงตามเวลา

### AMRO-S — ACO สำหรับ agent routing

arXiv:2603.12933 ใช้ ACO สำหรับ multi-agent routing แต่ละ task type คือ "destination" และแต่ละ agent คือ route ที่เป็นไปได้ pheromone จะเสริมความแข็งแรงให้ route ที่ให้ output ที่ดี ผลงานสำคัญได้แก่:

- **หลักฐานการ routing ที่ตีความได้** ความแรงของ pheromone เป็นสัญญาณที่มนุษย์อ่านเข้าใจได้
- **การอัปเดตแบบ asynchronous ที่มี quality gate** pheromone จะอัปเดตก็ต่อเมื่อผ่านการตรวจคุณภาพแล้ว ซึ่งแยก inference ออกจากการเรียนรู้
- **เร็วขึ้น 4.7 เท่า** บน benchmark ของ multi-agent routing

quality gate สำคัญมาก เพราะถ้าไม่มีมัน agent ที่เร็วแต่ให้ผลผิดจะสะสม pheromone และระบบจะติดอยู่กับ route ที่ไม่ดี

### เมื่อไรควรใช้ PSO / ACO กับ LLM

**ใช้ PSO เมื่อ:**
- search space เป็นแบบต่อเนื่อง หรือ map ไปยังพารามิเตอร์ต่อเนื่องได้ (prompt embedding, LoRA weight, พารามิเตอร์การ generate เชิงตัวเลข)
- fitness มีต้นทุนต่ำและวัดได้อัตโนมัติ
- population เล็กได้ (10-30)

**ใช้ ACO เมื่อ:**
- มีปัญหาเกี่ยวกับ routing หรือการเลือก path
- การตัดสินใจถูกเสริมแรงเมื่อเวลาผ่านไป (task type เดิมวนกลับมาเรื่อย ๆ)
- ต้องการหลักฐานที่ตีความได้สำหรับการตัดสินใจ routing

**อย่าใช้ทั้งสองแบบเมื่อ:**
- fitness ต้องให้มนุษย์รีวิว (ต้นทุนต่อ iteration สูงเกินไป)
- search space เป็นแบบ discrete และ combinatorial ในลักษณะที่ PSO ไม่ครอบคลุม (ให้ใช้ genetic algorithm แทน)
- การตัดสินใจแบบ real-time ต้องการ latency ที่เข้มงวด (PSO/ACO ลู่เข้าช้าเมื่อเทียบกับ heuristic แบบ single-pass)

### ทำไม bio-inspired ยังได้เปรียบ

วิธีที่ใช้ gradient ต้องการสัญญาณที่หา derivative ได้ แต่ output ของ LLM และการตัดสินใจ routing ไม่ได้หา derivative ได้ง่าย ๆ วิธี pseudo-gradient (router ที่เรียนรู้ด้วย reinforcement, prompt tuner แบบ DPO) ใช้ได้ผล แต่ต้องการการเทรนที่มีต้นทุนสูง

PSO และ ACO ต้องการเพียงฟังก์ชัน *evaluator* ถ้าคุณให้คะแนน candidate output หรือการตัดสินใจ routing ได้ คุณก็สามารถ optimize ไปตาม space นั้นได้ ซึ่งทำให้เกณฑ์ในการนำไปใช้ต่ำลงมาก

### ข้อจำกัดในทางปฏิบัติ

- **งบประมาณของ population** N particle × T iteration × ต้นทุนต่อการประเมินผล สำหรับ LLM eval ที่ประมาณ ~$0.02 / call, a 20-particle PSO running 50 iterations costs ~$20 ให้วางแผนให้เหมาะสม
- **Exploration กับ exploitation** อัตราการจางของ pheromone และ inertia ของ PSO มีการแลกเปลี่ยนกัน ถ้าจางเร็วเกินไปจะลืมคำตอบที่ดี ถ้าช้าเกินไปจะติดอยู่ที่ local optimum ตั้งแต่ต้น
- **Catastrophic drift** อัลกอริทึมทั้งสองแบบสามารถลู่เข้าแล้วกลับแยกออกไปได้ หาก fitness landscape เปลี่ยน (เช่น data distribution ใหม่) ให้ติดตามความเสถียรของ best fitness

```figure
swarm-stigmergy
```

## สร้างเอง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `LMPSO` — PSO บน numeric prompt parameter (temperature, น้ำหนัก top_k) การ "generate ด้วย LLM" ของแต่ละ particle จำลองด้วย scripted fitness function รันอัลกอริทึม 30 iteration และแสดงการลู่เข้าของ g_best
- `AMRO_S` — ACO routing มี 3 agent, 4 task type, pheromone matrix และ 100 task ที่ถูก route พิมพ์การกระจายของ (task_type → การเลือก agent) ตามเวลาเพื่อแสดงการก่อตัวของ trail
- เปรียบเทียบ: random routing กับ ACO routing บน task stream เดียวกัน วัดคุณภาพและ latency

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

output ที่คาดหวัง:
- LMPSO: g_best fitness ดีขึ้นจากค่าสุ่มไปใกล้ค่าที่เหมาะสมที่สุดภายใน 30 iteration
- AMRO-S: ตาราง pheromone จะนิ่งที่ agent ที่เหมาะสมสำหรับแต่ละ task type และ ACO routing ทำได้ดีกว่า random ประมาณ 30-40% ในด้านคุณภาพ และยังลด latency ได้ด้วย (retry น้อยลง)

## ใช้งาน (Use It)

`outputs/skill-swarm-optimizer.md` ช่วยเลือกระหว่าง PSO, ACO, genetic algorithm และ gradient-based optimizer สำหรับปัญหาการ optimize LLM / agent

## นำขึ้นใช้งานจริง (Ship It)

- **เริ่มเล็ก** ใช้ 10-20 particle และ 20-50 iteration ขยายขนาดเฉพาะเมื่อกราฟการลู่เข้าแสดงให้เห็นการพัฒนาที่ชัดเจน
- **บันทึก pheromone หรือ g_best ต่อ iteration** การ debug swarm optimizer โดยไม่มี trail จะลำบากมาก
- **ใส่ quality gate ให้การอัปเดต** โดยเฉพาะ ACO routing: agent ที่เร็วแต่ผิดต้องไม่สะสม pheromone
- **รีเซ็ตการจางเมื่อ distribution เปลี่ยน** เมื่อ eval distribution ของคุณเปลี่ยน pheromone เก่าจะล้าสมัย ให้รีเซ็ตหรือเพิ่มอัตราการจางชั่วคราว
- **จำกัดต้นทุนต่อ iteration** ให้มี metric ต้นทุนต่อ iteration PSO ที่เสียเงิน $500 ต่อ iteration แต่ได้เพิ่ม 0.5% ไม่คุ้มที่จะนำขึ้นใช้งาน

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สังเกตการลู่เข้าของ LMPSO ปรับขนาด population เป็น 5, 10, 20, 50 ขนาดไหนที่เวลาในการลู่เข้าเริ่มอิ่มตัว
2. ทดลอง "catastrophic drift": หลัง iteration ที่ 30 ให้เปลี่ยน fitness function PSO ปรับตัวได้เร็วแค่ไหน การรีเซ็ต `p_best` ช่วยได้หรือไม่
3. เพิ่ม quality gate ให้ AMRO-S: วาง pheromone เฉพาะการรันที่มี eval score มากกว่า 0.7 การลู่เข้าเปลี่ยนไปอย่างไรเมื่อเทียบกับเวอร์ชันที่ไม่มี gate
4. อ่าน LMPSO (arXiv:2504.09247) แมป "velocity เป็น prompt" ของงานวิจัยกลับไปยัง velocity เชิงตัวเลขของคุณ อะไรหายไปในการจำลอง และอะไรยังคงอยู่
5. อ่าน AMRO-S (arXiv:2603.12933) เขียน "inference fast-path" ที่แยกออกจากกันพร้อมการอัปเดต pheromone แบบ asynchronous การทำแบบนี้เปลี่ยน latency ของระบบภายใต้โหลดต่อเนื่องอย่างไร
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริงๆ |
|------|----------------|------------------------|
| PSO | "Particle Swarm Optimization" | Kennedy-Eberhart 1995 ตัวปรับค่าเหมาะสมแบบ population-based ที่ไม่ใช้ gradient |
| ACO | "Ant Colony Optimization" | Dorigo 1992 การปรับค่าเหมาะสมเส้นทาง/route ผ่านร่องรอยฟีโรโมน |
| LMPSO | "PSO ที่ใช้ LLM สร้างผลลัพธ์" | arXiv:2504.09247 velocity คือ prompt; LLM สร้างตัวเลือกที่เป็นไปได้ |
| Model Swarms | "PSO บนน้ำหนักของ expert" | arXiv:2410.11163 การอัปเดตแบบไม่ใช้ gradient บน subspace ของพารามิเตอร์โมเดล |
| AMRO-S | "ACO สำหรับ agent routing" | arXiv:2603.12933 เมทริกซ์ฟีโรโมนที่กำหนดต่อ task-type × agent |
| p_best / g_best | "best ส่วนบุคคล / best ของทั้งฝูง" | คำตอบที่ดีที่สุดของแต่ละ particle และของทั้งฝูงที่พบจนถึงตอนนี้ |
| Pheromone | "หน่วยความจำการ routing" | ค่าความแรงบนเส้นเชื่อม; ลดลงตามเวลา; ถูกเพิ่มตามคุณภาพ |
| Quality-gated update | "เรียนรู้เฉพาะจากการรันที่ดี" | การเพิ่มฟีโรโมนขึ้นอยู่กับการตรวจสอบคุณภาพ |
| Catastrophic drift | "distribution shift" | fitness landscape เปลี่ยนไป; p_best และฟีโรโมนเก่ากลายเป็นข้อมูลล้าสมัย |

## อ่านเพิ่มเติม (Further Reading)

- [Kennedy & Eberhart — Particle Swarm Optimization](https://ieeexplore.ieee.org/document/488968) — บทความ PSO ปี 1995
- [Dorigo — Ant Colony Optimization](https://www.aco-metaheuristic.org/about.html) — รากฐาน ACO ปี 1992
- [LMPSO — Language Model Particle Swarm Optimization](https://arxiv.org/abs/2504.09247) — PSO สำหรับผลลัพธ์ LLM ที่มีโครงสร้าง
- [Model Swarms — gradient-free LLM expert optimization](https://arxiv.org/abs/2410.11163) — PSO บน subspace ของน้ำหนักโมเดล
- [AMRO-S — ant-colony multi-agent routing](https://arxiv.org/abs/2603.12933) — การ routing ที่ขับเคลื่อนด้วยฟีโรโมนพร้อมด่านตรวจคุณภาพ
