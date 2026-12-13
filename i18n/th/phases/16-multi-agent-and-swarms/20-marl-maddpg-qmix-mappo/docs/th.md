# MARL — MADDPG, QMIX, MAPPO

> มรดกจาก reinforcement learning ของการประสานงานระหว่างหลายเอเจนต์ ซึ่งยังคงส่งอิทธิพลต่อระบบ LLM-agent ในปี 2026 **MADDPG** (Lowe et al., NeurIPS 2017, arXiv:1706.02275) เป็นผู้แนะนำ Centralized Training, Decentralized Execution (CTDE): ระหว่างการเทรน critic แต่ละตัวจะเห็น state และ action ของทุกเอเจนต์ ส่วนตอนทดสอบจะรันเฉพาะ actor ในเครื่อง ใช้ได้กับการตั้งค่าแบบร่วมมือ แข่งขัน และผสมกัน **QMIX** (Rashid et al., ICML 2018, arXiv:1803.11485) เป็นการแยกย่อยค่า (value decomposition) ด้วย mixing network แบบ monotonic โดย Q ของแต่ละเอเจนต์รวมกันเป็น joint Q เพื่อให้ `argmax` กระจายได้อย่างสะอาด และมีประสิทธิภาพเหนือกว่าใน StarCraft Multi-Agent Challenge (SMAC) **MAPPO** (Yu et al., NeurIPS 2022, arXiv:2103.01955) คือ PPO ที่ใช้ centralized value function และ "มีประสิทธิภาพสูงเกินคาด" ใน particle-world, SMAC, Google Research Football, Hanabi โดยแทบไม่ต้องปรับจูนค่า สิ่งเหล่านี้เป็นรากฐานของการเทรนนโยบายให้ทีมเอเจนต์ที่ต้องทำงานแบบกระจายศูนย์ MAPPO คือ baseline เริ่มต้นของ cooperative MARL ในปี 2026 บทเรียนนี้สร้างแต่ละอัลกอริทึมจากของเล่นเป็น grid-world ขนาดเล็ก เพื่อให้คุณจำแนวคิดทั้งสามได้ขึ้นใจก่อนจะแตะการเทรน LLM-agent

**Type:** Learn
**Languages:** Python (stdlib, small NumPy-free implementations), TypeScript
**Prerequisites:** Phase 09 (Reinforcement Learning), Phase 16 · 09 (Parallel Swarm Networks)
**Time:** ~90 minutes

## ปัญหา (Problem)

ระบบ LLM-agent เริ่มเทรนนโยบายสำหรับการประสานงานระหว่างเอเจนต์มากขึ้นเรื่อย ๆ เช่น เมื่อไรควรรอ เมื่อไรควรลงมือ และควรเรียกเพื่อนร่วมทีมคนไหน งานวิจัยที่บอกวิธีเทรนนโยบายแบบนี้คือ Multi-Agent Reinforcement Learning (MARL) ซึ่งมีมาก่อนกระแส LLM และมีชุดอัลกอริทึมหลักไม่กี่ตัวที่ครองอยู่

การอ่านงานวิจัย MARL โดยไม่มีคำศัพท์ของรูปแบบเหล่านี้จะทรมานมาก Centralized training with decentralized execution (CTDE), value decomposition และ centralized critic ไม่ใช่คำฮิต แต่เป็นคำตอบที่เจาะจงสำหรับปัญหาที่เจาะจง:

- Independent RL (แต่ละเอเจนต์เรียนรู้ตามลำพัง) จะ non-stationary จากมุมมองของแต่ละเอเจนต์ ซึ่งไม่ดี
- Centralized RL (เอเจนต์เดียวควบคุมทุกตัว) ไม่ scale และละเมิดข้อจำกัดของการ execute
- CTDE ได้ข้อดีของทั้งสองแบบ คือเทรนด้วยข้อมูล global แล้ว deploy ด้วยนโยบายแบบ local

## แนวคิด (Concept)

### สภาพแวดล้อมสามแบบที่งานวิจัยใช้

- **Particle World (multi-agent particle env).** ฟิสิกส์ 2D แบบง่ายที่มีงานทั้งแบบร่วมมือและแข่งขัน เป็น testbed แรกของ MADDPG
- **StarCraft Multi-Agent Challenge (SMAC).** การควบคุมยูนิตแบบ micro ที่ร่วมมือกัน และมี partial observation เป็น testbed ของ QMIX มี discrete action และ continuous state
- **Google Research Football, Hanabi, MPE.** เป็น baseline ของ MAPPO

สภาพแวดล้อมแต่ละแบบมีประเภทของ action และ observation ต่างกัน อัลกอริทึมจึงต้องเลือกให้เหมาะสม

### MADDPG (2017) — รูปแบบ CTDE

เอเจนต์แต่ละตัว `i` มี actor `mu_i(o_i)` ที่แปลง observation ของตัวเองเป็น action นอกจากนี้เอเจนต์แต่ละตัวยังมี critic `Q_i(x, a_1, ..., a_n)` ที่เห็น observation และ action ทั้งหมดระหว่างการเทรน actor จะถูกอัปเดตด้วย policy gradient โดยอ้างอิงจากการประเมินของ critic

```
actor update:    grad_theta_i J = E[grad_theta mu_i(o_i) * grad_a_i Q_i(x, a_1..n) at a_i=mu_i(o_i)]
critic update:   TD on Q_i(x, a_1..n) given next-state joint estimate
```

ทำไมต้อง CTDE: ตอนเทรนเรารู้ action ของทุกคน เราจึงใช้ข้อมูลนั้นลด variance ของ critic แต่ละตัว ตอน deploy แต่ละเอเจนต์เห็นได้เพียง `o_i` และเรียก `mu_i(o_i)`

จุดล้มเหลว: critic จะโตตาม N เอเจนต์ (input รวม action ของทุกตัว) ไม่สามารถ scale เกินประมาณ 10 เอเจนต์ได้หากไม่ใช้การประมาณค่า

### QMIX (2018) — value decomposition

ใช้ได้เฉพาะงานแบบร่วมมือ joint action-value `Q_tot` เป็นฟังก์ชันผสมแบบ monotone ของค่า Q รายเอเจนต์:

```math
Q_{\text{tot}}(\tau, a) = f\big(Q_1(\tau_1, a_1), \ldots, Q_n(\tau_n, a_n)\big), \quad \frac{\partial f}{\partial Q_i} \ge 0
```

คุณสมบัติ monotonicity รับประกันว่า `argmax_a Q_tot` สามารถคำนวณได้โดยที่แต่ละเอเจนต์เลือก `argmax_{a_i} Q_i` ของตัวเองแบบอิสระ นี่คือ **คุณสมบัติ decentralized execution** ที่คุณต้องการพอดี ตอนเทรน mixing network จะสร้าง `Q_tot` จากค่า Q รายเอเจนต์

ทำไม QMIX ชนะบน SMAC: การควบคุมยูนิต micro ของ StarCraft แบบร่วมมือมีเอเจนต์ที่เป็นเนื้อเดียวกัน observation เป็นแบบ local และ reward เป็นแบบ global ซึ่งเหมาะกับ value decomposition อย่างมาก

จุดล้มเหลว: ข้อจำกัด monotonicity เข้มงวดเกินไป งานบางอย่างมีโครงสร้าง reward ที่แยกย่อยแบบ monotone ไม่ได้ (เช่นเอเจนต์ตัวหนึ่งเสียสละเพื่อทีม) ส่วนขยาย QTRAN และ QPLEX ช่วยผ่อนข้อจำกัดนี้

### MAPPO (2022) — ค่าเริ่มต้นที่ถูกมองข้าม

Multi-Agent PPO คือ PPO ที่ใช้ centralized value function เอเจนต์แต่ละตัวมี policy ของตัวเอง ส่วน value function ทุกตัวแชร์กันหรือแยกรายเอเจนต์ก็ได้ และทั้งหมดเห็น state เต็ม Yu et al. 2022 เปรียบเทียบ MAPPO กับ MADDPG, QMIX และส่วนขยายของมันบนห้า benchmark และพบว่า:

- MAPPO เทียบเท่าหรือดีกว่าวิธี MARL แบบ off-policy บน particle-world, SMAC, Google Research Football, Hanabi และ MPE
- ต้องปรับจูน hyperparameter น้อยมาก
- การเทรนมีเสถียรภาพ และทำซ้ำผลได้ข้าม seed

ชุมชนประเมิน on-policy MARL ต่ำไปจนกระทั่งงานวิจัยนี้ออกมา ในปี 2026 MAPPO คือ baseline เริ่มต้นสำหรับ cooperative MARL วิธีใหม่ใด ๆ ต้องชนะมันให้ได้

### ทำไมวิศวกร LLM-agent ควรสนใจ

มีสามการใช้งานตรง ๆ:

1. **การเทรน router.** meta-agent เลือกว่า sub-agent ตัวไหนจะจัดการงาน นี่คือปัญหา MARL ที่มี sub-agent แบบกระจายศูนย์ N ตัวกับ router แบบรวมศูนย์หนึ่งตัว MAPPO เหมาะกับงานนี้
2. **การเกิดบทบาท (role emergence).** ในการจำลองเอเจนต์เชิงสร้างสรรค์ การเทรนให้เอเจนต์รับบทบาทที่เติมเต็มกันตามเวลาคือปัญหา MARL ที่ซ่อนอยู่ การแยกย่อยค่าแบบ QMIX บังคับให้เกิดความเติมเต็มกันโดยโครงสร้าง
3. **การใช้เครื่องมือแบบหลายเอเจนต์.** เมื่อเอเจนต์แชร์เครื่องมือและแข่งกันใช้งบประมาณ การเทรนด้วย CTDE จะได้นโยบายแบบ local ที่ deploy ได้และเคารพข้อจำกัดของทรัพยากร

ข้อควรระวังในทางปฏิบัติ: ในปี 2026 ระบบ LLM-agent ระดับ production ส่วนใหญ่ใช้ prompt กำหนดนโยบาย แทนที่จะเทรนนโยบาย MARL จะเข้ามาเมื่อคุณมี (a) ข้อมูลการโต้ตอบจำนวนมาก (b) สัญญาณ reward ที่ชัดเจน และ (c) ความพร้อมลงทุนใน infrastructure สำหรับการเทรน

### CTDE ในฐานะรูปแบบการออกแบบนอกเหนือจาก RL

แม้ไม่มีการเทรน CTDE ก็ยังเป็นรูปแบบสถาปัตยกรรมที่มีประโยชน์:

- ตอน *ออกแบบ* ให้สมมติว่าทีมมองเห็นข้อมูลทั้งหมด
- ตอน *รันจริง* บังคับให้ execute แบบกระจายศูนย์: แต่ละเอเจนต์เห็นได้เพียง `o_i`

รูปแบบนี้บังคับให้คุณเก็บ state รายเอเจนต์อย่างชัดเจนและคิดเรื่อง partial observability ตั้งแต่ต้น ระบบ multi-agent ระดับ production จำนวนมากแอบสมมติว่า state ถูกแชร์กันทุกที่ วินัยของ CTDE จะป้องกันสิ่งนั้น

### ปัญหา non-stationarity

เมื่อหลายเอเจนต์เรียนรู้พร้อมกัน สภาพแวดล้อมของแต่ละเอเจนต์ (ซึ่งรวมถึงนโยบายของคนอื่น) จะ non-stationary การพิสูจน์ใน single-agent RL แบบคลาสสิกจะใช้ไม่ได้ อัลกอริทึม MARL ในบทเรียนนี้ทั้งหมดจัดการปัญหานี้:

- MADDPG: global critic เห็น action ทั้งหมด ดังนั้นค่าที่ประมาณได้จึง stationary
- QMIX: การแยกย่อยค่าย้ายการเรียนรู้ไปยัง joint-Q space ที่นิยาม optimality ได้ชัดเจน
- MAPPO: centralized value function ลด variance จากการเปลี่ยนแปลงของนโยบายคนอื่น

ในระบบ LLM-agent non-stationarity จะแสดงออกเป็น "เอเจนต์ของฉันทำงานได้ดีเมื่อเดือนที่แล้ว แต่ตอนนี้เอเจนต์ต้นทางอีกตัวเปลี่ยนไป เอเจนต์ของฉันเลยทำงานผิดปกติ" การเทรน MARL ด้วย CTDE คือวิธีแก้ที่มีหลักการ ส่วนการแก้ระดับ prompt เร็วกว่าแต่ทนทานน้อยกว่า

### สิ่งที่บทเรียนนี้ไม่ครอบคลุม

การเทรน neural network จริงเป็นหัวข้อของ Phase 09 บทเรียนนี้สร้างเวอร์ชันนโยบายแบบ scripted ที่แสดงรูปแบบ CTDE, value decomposition และ centralized-value โดยไม่มีการอัปเดต gradient เป้าหมายคือให้คุณซึมซับรูปแบบเหล่านี้ก่อนจะหยิบไลบรารี MARL เต็มรูปแบบมาใช้ (PyMARL, MARLlib, RLlib multi-agent)

```figure
sw-ctde
```

## ลงมือสร้าง (Build It)

`code/main.py` ใช้งานการสาธิตรูปแบบสามแบบ ทั้งหมดบน grid-world แบบร่วมมือขนาดเล็กที่มี 2 เอเจนต์:

- สภาพแวดล้อม: 2 เอเจนต์บน grid ขนาด 4x4 มี pellet หนึ่งอัน Reward = 1 เมื่อเอเจนต์ใดก็ตามไปถึง pellet และงานจบ
- `IndependentAgents` — แต่ละเอเจนต์มอง เอเจนต์อื่นเป็นสภาพแวดล้อม นี่คือ baseline
- `MADDPGStyle` — centralized critic คำนวณ joint value และ actor policy อัปเดตจากค่านั้น เป็นการปรับปรุงนโยบายแบบ scripted
- `QMIXStyle` — value decomposition ด้วย monotone mixer
- `MAPPOStyle` — centralized value function และ policy อัปเดตเทียบกับ shared baseline

ทั้งสี่แบบรันบน episode ชุดเดียวกันและรายงานค่าเฉลี่ยจำนวน step ถึงเป้าหมาย รูปแบบ CTDE จะลู่เข้าสู่เส้นทางที่สั้นกว่า baseline แบบ independent

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์ที่คาดหวัง: เอเจนต์แบบ independent ใช้ประมาณ 6 step โดยเฉลี่ย ส่วนตัวแปร CTDE จะลู่เข้าสู่ประมาณ 3.5 step (เส้นทางที่เหมาะที่สุดของ grid 4x4 คือ 3) ความต่างของรูปแบบจะปรากฏแม้ใช้ policy แบบ scripted

## ลงมือใช้ (Use It)

`outputs/skill-marl-picker.md` เป็น skill ที่เลือกอัลกอริทึม MARL ให้งาน multi-agent ที่กำหนด โดยพิจารณาว่างานเป็นแบบร่วมมือหรือแข่งขัน เอเจนต์เป็นเนื้อเดียวกันหรือต่างกัน ประเภทของ action space ขนาดงาน และสัญญาณ reward

## นำขึ้นใช้งานจริง (Ship It)

MARL ใน production พบได้ยาก เมื่อคุณใช้มัน:

- **เริ่มจาก MAPPO.** งานวิจัยปี 2022 ตั้งให้มันเป็น baseline การทำซ้ำผลของมันก่อนจะช่วยประหยัดหลายสัปดาห์ที่ไปไล่วิธีที่หรูกว่า
- **บันทึก stream ของ observation และ action ของทุกเอเจนต์.** การดีบัก MARL โดยไม่มี trace รายเอเจนต์เป็นเรื่องที่สิ้นหวัง
- **แยกโค้ดการเทรนออกจากโค้ดการ execute.** CTDE คือวินัย ให้เส้นทาง execute เห็นได้จริง ๆ เพียง `o_i`
- **คำเตือนเรื่อง reward shaping.** MARL อ่อนไหวต่อการออกแบบ reward อย่างมาก บั๊กการประสานงานเพียงจุดเดียวใน shaping จะทำให้เอเจนต์เรียนรู้ที่จะเอาเปรียบมัน ให้รัน adversarial test
- **สำหรับ LLM agent** ให้พิจารณานโยบายระดับ prompt ก่อน ลงทุนในการเทรน MARL ก็ต่อเมื่อมีข้อมูลการโต้ตอบ สัญญาณ reward และ infrastructure ครบทั้งหมด
## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` วัดช่องว่างจำนวนสเต็ปถึงเป้าหมายระหว่าง agent แบบอิสระกับ agent แบบ MAPPO ช่องว่างนี้กว้างขึ้นหรือแคบลงบนกริด 6x6
2. เขียนรูปแบบการแข่งขัน: agent สองตัว pellet หนึ่งอัน และรางวัลจะได้เฉพาะตัวที่ไปถึงก่อนเท่านั้น รูปแบบใดจัดการการแข่งขันได้สะอาดกว่า ในประวัติศาสตร์คือ MADDPG
3. อ่าน MADDPG (arXiv:1706.02275) Section 3 แล้วเขียนกฎการอัปเดต critic ให้ตรงตามเดิมในรูปสัญลักษณ์เป็น pseudocode ด้วยคำพูดของคุณเอง
4. อ่าน MAPPO (arXiv:2103.01955) เหตุใดผู้เขียนจึงโต้แย้งว่า centralized value ร่วมกับ PPO ดีกว่า off-policy MARL ในเบนช์มาร์กของพวกเขา ให้ลิสต์ข้ออ้างที่แข็งแกร่งที่สุดสามข้อ
5. นำ CTDE มาใช้เป็น design pattern กับระบบ LLM-agent สมมติ (เช่น research agent + summarizer + coder) ข้อมูลร่วมใดที่มีให้ใช้ตอนออกแบบ แต่ไม่มีตอนรันจริง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| MARL | "Multi-Agent RL" | Reinforcement learning สำหรับระบบที่มีหลาย agent |
| CTDE | "Centralized Training, Decentralized Execution" | เทรนด้วยข้อมูลส่วนกลาง แล้วใช้งานด้วย policy ที่ใช้ข้อมูลในเครื่องตัวเอง |
| MADDPG | "Multi-Agent DDPG" | CTDE ที่ critic ของแต่ละ agent เห็น observation และ action ของทุกตัว |
| QMIX | "Value decomposition" | การรวม Q ของแต่ละ agent แบบ monotonic เป็นการทำงานร่วมกัน |
| MAPPO | "Multi-Agent PPO" | PPO ที่มี centralized value function เป็น baseline มาตรฐานในปี 2026 |
| Value decomposition | "Sum of individual Qs" | Joint Q ถูกแทนด้วยฟังก์ชันแบบ monotone ของ Q ของแต่ละ agent |
| Non-stationarity | "Moving targets" | environment ของแต่ละ agent เปลี่ยนไปเมื่อ agent อื่นเรียนรู้ เป็นปัญหาหลักของ MARL |
| On-policy / off-policy | "Learn from current / replay" | PPO เป็น on-policy (MAPPO) ส่วน DDPG และ Q-learning เป็น off-policy |
| SMAC | "StarCraft Multi-Agent Challenge" | เบนช์มาร์กการควบคุมย่อยแบบร่วมมือ เป็นพื้นที่ดั้งเดิมของ QMIX |

## อ่านเพิ่มเติม (Further Reading)

- [Lowe et al. — Multi-Agent Actor-Critic for Mixed Cooperative-Competitive Environments](https://arxiv.org/abs/1706.02275) — MADDPG; NeurIPS 2017
- [Rashid et al. — QMIX: Monotonic Value Function Factorisation for Deep Multi-Agent Reinforcement Learning](https://arxiv.org/abs/1803.11485) — QMIX; ICML 2018
- [Yu et al. — The Surprising Effectiveness of PPO in Cooperative Multi-Agent Games](https://arxiv.org/abs/2103.01955) — MAPPO; NeurIPS 2022
- [BAIR blog post on MAPPO](https://bair.berkeley.edu/blog/2021/07/14/mappo/) — การอธิบายผล MAPPO ที่อ่านเข้าใจง่าย
- [SMAC repository](https://github.com/oxwhirl/smac) — StarCraft Multi-Agent Challenge
