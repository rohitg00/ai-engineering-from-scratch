# การถ่ายโอนจากซิมสู่ของจริง (Sim-to-Real) (Sim-to-Real Transfer)

> นโยบายที่เทรนในซิมูเลเตอร์แล้วล้มเหลวบนฮาร์ดแวร์จริง ก็คือนโยบายที่จำซิมูเลเตอร์นั้นไว้ Domain randomization, domain adaptation และ system identification คือเครื่องมือสามอย่างที่ทำให้ตัวควบคุมที่เรียนรู้มาข้ามช่องว่างระหว่างซิมกับความจริงได้

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 9 · 08 (PPO), Phase 2 · 10 (Bias/Variance)
**Time:** ~45 minutes

## ปัญหา (The Problem)

การเทรนหุ่นยนต์จริงช้า อันตราย และมีค่าใช้จ่ายสูง ไบพีดต้องใช้การเทรนเป็นล้านเอพิโซดกว่าจะเดินได้ และหุ่นยนต์จริงที่ล้มแม้แค่ครั้งเดียวก็อาจทำฮาร์ดแวร์พังได้ ซิมูเลชันให้การรีเซ็ตได้ไม่จำกัด ทำซ้ำผลได้แน่นอน มีสภาพแวดล้อมขนานกันได้ และไม่ทำความเสียหายทางกายภาพ

แต่ซิมูเลเตอร์ก็ไม่ได้แม่นยำเสมอไป แบริ่งมีแรงเสียดทานมากกว่าที่โมเดลของ MuJoCo ระบุ กล้องมีการบิดเบือนของเลนส์ที่ซิมูเลเตอร์ไม่ได้จำลอง มอเตอร์มีดีเลย์ แบ็คแลช และการอิ่มตัว ซึ่งโมเดลซิม 99% ข้ามไป ลม ฝุ่น และแสงที่เปลี่ยนไปทำให้นโยบายที่เทรนบนภาพเรนเดอร์ที่สะอาดเกิดปัญหาได้ **ช่องว่างระหว่างความจริง (reality gap)** คือความต่างเชิงระบบระหว่างการแจกแจงของซิมกับการแจกแจงของโลกจริง และเป็นปัญหาหลักของ RL ที่นำไปใช้งานจริงในงานหุ่นยนต์

สิ่งที่คุณต้องการคือนโยบายที่ **ทนทานต่อการเปลี่ยนการแจกแจงจากซิมไปสู่ของจริง** มีแนวทางดั้งเดิมสามแบบ คือ สุ่มค่าในซิมูเลเตอร์ (domain randomization) ปรับนโยบายด้วยข้อมูลจริงเพียงเล็กน้อย (domain adaptation / fine-tuning) หรือระบุพารามิเตอร์ของระบบจริงแล้วทำให้ซิมตรงกับมัน (system identification) ในปี 2026 สูตรที่นิยมใช้กันมากที่สุดรวมทั้งสามแบบเข้าด้วยกัน พร้อมการจำลองแบบขนานขนาดใหญ่ (Isaac Sim, Isaac Lab, Mujoco MJX บน GPU)

## แนวคิด (The Concept)

![Three sim-to-real regimes: domain randomization, adaptation, system identification](../assets/sim-to-real.svg)

**Domain Randomization (DR).** Tobin et al. 2017, Peng et al. 2018 ระหว่างการเทรน ให้สุ่มค่าทุกพารามิเตอร์ของซิมที่อาจต่างจากหุ่นยนต์จริง เช่น มวล สัมประสิทธิ์แรงเสียดทาน ค่าเกนของ PD มอเตอร์ noise ของเซนเซอร์ ตำแหน่งกล้อง แสง พื้นผิว และโมเดลการสัมผัส นโยบายจะเรียนรู้การแจกแจงแบบมีเงื่อนไขของ "ตอนนี้กำลังอยู่ในซิมไหน" และ generalize ไปทั่วช่วงทั้งหมด ถ้าหุ่นยนต์จริงอยู่ในขอบเขตที่ใช้เทรน นโยบายก็จะทำงานได้

- **ข้อดี:** ไม่ต้องใช้ข้อมูลจริง สูตรเดียวใช้ได้กับหุ่นยนต์หลายตัว
- **ข้อเสีย:** การสุ่มมากเกินไปทำให้ได้นโยบาย "อเนกประสงค์" แต่ระมัดระวังเกินเหตุ noise มากเกินไปก็เท่ากับ regularization มากเกินไป

**System Identification (SI).** ปรับพารามิเตอร์ของซิมูเลเตอร์ให้เข้ากับข้อมูลจากโลกจริงก่อนการเทรน ถ้าคุณวัดแรงเสียดทานของข้อต่อแขนบนหุ่นยนต์จริงได้ ก็เอาค่านั้นใส่เข้าซิมได้เลย จากนั้นเทรนนโยบายที่คาดหวังค่าเหล่านั้น วิธีนี้ต้องเข้าถึงระบบจริง แต่ช่วยลดช่องว่างระหว่างความจริงได้โดยตรง

- **ข้อดี:** เป้าหมายการเทรนแม่นยำและมี noise ต่ำ
- **ข้อเสีย:** ความคลาดเคลื่อนของโมเดลที่เหลืออยู่จะมองไม่เห็นสำหรับนโยบาย และผลเล็ก ๆ ที่ยังระบุไม่ได้ (เช่น deadband ของมอเตอร์) ก็ยังทำให้การนำไปใช้งานพังได้

**Domain Adaptation.** เทรนในซิม แล้ว fine-tune ด้วยข้อมูลจริงจำนวนเล็กน้อย มีสองแบบ:

- **Real2Sim2Real:** เรียนรู้ residual simulator $f(s, a, z) - f_{\text{sim}}(s, a)$ จาก rollout ของโลกจริง แล้วเทรนในซิมที่ได้รับการแก้ไข วิธีนี้ปิดช่องว่างได้โดยไม่ต้องใช้ข้อมูลจริงมาก
- **Observation adaptation:** เทรนนโยบายที่แมป obs จากของจริงไปเป็น obs แบบซิม ผ่าน feature extractor ที่เรียนรู้มา (เช่น GAN แบบ pixel-to-pixel) ตัวควบคุมยังอยู่ในซิม

**Privileged learning / teacher-student.** Miki et al. 2022 (ANYmal quadruped) เทรน *teacher* ในซิมที่เข้าถึงข้อมูลพิเศษได้ (ground truth ของแรงเสียดทาน ความสูงของพื้นที่ และ IMU drift) จากนั้นกลั่น *student* ที่เห็นเฉพาะ obs จากเซนเซอร์จริง student เรียนรู้ที่จะอนุมานฟีเจอร์พิเศษเหล่านั้นจากประวัติ obs และทนทานต่อพารามิเตอร์ทางกายภาพที่ต่างกัน

**Massively parallel simulation.** ปี 2024–2026 Isaac Lab, Mujoco MJX และ Brax รันหุ่นยนต์ขนานกันหลายพันตัวบน GPU ตัวเดียว PPO ที่มีฮิวมานอยด์ขนาน 4,096 ตัวสะสมประสบการณ์เท่ากับหลายปีได้ในไม่กี่ชั่วโมง "ช่องว่างระหว่างความจริง" จะแคบลงเมื่อการแจกแจงของการเทรนกว้างขึ้น และ DR แทบไม่มีต้นทุนเพิ่มเมื่อแต่ละ env ทั้ง 4,096 ตัวมีพารามิเตอร์สุ่มต่างกัน

**สูตรสำหรับโลกจริงในปี 2026 (ตัวอย่างการเดินของควอดรูเปด):**

1. ซิมขนานขนาดใหญ่ที่สุ่มแรงโน้มถ่วง แรงเสียดทาน ค่าเกนมอเตอร์ และน้ำหนักบรรทุก
2. เทรน teacher policy ด้วยข้อมูลพิเศษ (แผนที่พื้นที่ ความเร็วตัวหุ่นจาก ground truth)
3. กลั่น student policy จาก teacher โดยใช้เฉพาะ proprioception (encoder ของข้อต่อขา)
4. ทางเลือก: observation adaptation ผ่าน autoencoder บน IMU จริง
5. นำไปใช้งาน Zero-shot บนสภาพแวดล้อมมากกว่า 10 แบบ ถ้าล้มเหลว ให้ fine-tune บนหุ่นยนต์จริงเป็นเวลาหลายนาทีด้วย PPO ที่มีข้อจำกัดด้านความปลอดภัย

```figure
f3-reality-gap
```

## ลงมือสร้าง (Build It)

โค้ดของบทเรียนนี้เป็นการสาธิต domain randomization แบบย่อบน GridWorld ที่มี transition แบบ *มี noise* เราเทรนนโยบายที่เจอค่า slip probability ที่สุ่มขึ้นใน "ซิม" แล้วประเมินบน "ของจริง" ด้วยระดับ slip ที่ไม่เคยเห็นระหว่างการเทรน รูปแบบนี้ map ตรงไปยังการถ่ายโอนจาก MuJoCo ไปยังฮาร์ดแวร์ได้

### ขั้นที่ 1: ซิมที่มีพารามิเตอร์

```python
def step(state, action, slip):
    if rng.random() < slip:
        action = random_perpendicular(action)
    ...
```

`slip` คือพารามิเตอร์ที่ซิมูเลเตอร์เปิดให้ปรับ ในงานหุ่นยนต์จริงมันอาจเป็นแรงเสียดทาน มวล หรือค่าเกนของมอเตอร์ อะไรก็ได้ที่เปลี่ยนไประหว่างซิมกับของจริง

### ขั้นที่ 2: เทรนด้วย DR

ที่จุดเริ่มต้นของแต่ละเอพิโซด ให้สุ่ม `slip ~ Uniform[0.0, 0.4]` เทรนด้วย PPO / Q-learning หรืออะไรก็ได้ ทำแบบนี้ไปหลายเอพิโซด

### ขั้นที่ 3: ประเมินแบบ zero-shot บน slip ของ "ของจริง"

ประเมินบน `slip ∈ {0.0, 0.1, 0.2, 0.3, 0.5, 0.7}` สี่ค่าแรกอยู่ในขอบเขตของการเทรน ส่วน `0.5` และ `0.7` อยู่นอกขอบเขต นโยบายที่เทรนด้วย DR ควรยังทำงานใกล้เคียงค่าที่เหมาะสมที่สุดภายในขอบเขต และเสื่อมลงอย่างนุ่มนวลเมื่ออยู่นอกขอบเขต นโยบายที่เทรนด้วย slip คงที่จะเปราะบางเมื่ออยู่นอก slip ที่ใช้เทรน

### ขั้นที่ 4: เทียบกับการเทรนแบบแคบ

เทรนนโยบายที่สองด้วย `slip = 0.0` เท่านั้น แล้วประเมินบนชุด `slip` เดิม คุณควรเห็นผลลัพธ์ตกลงอย่างรุนแรงทันทีที่ slip ของของจริง > 0

## ข้อควรระวัง (Pitfalls)

- **สุ่มมากเกินไป** ถ้าเทรนบน `slip ∈ [0, 0.9]` นโยบายจะระมัดระวังจนไม่ลองเส้นทางที่เหมาะสมที่สุดเลย ให้ตรงกับการแจกแจงที่ *คาดหวัง* ในโลกจริง ไม่ใช่ "อะไรก็เกิดขึ้นได้"
- **สุ่มน้อยเกินไป** ถ้าเทรนบนช่วงที่แคบมาก นโยบายจะ generalize ไม่ได้เลย ให้ใช้ curriculum แบบปรับตัว (Automatic Domain Randomization) ที่ขยายการแจกแจงเมื่อนโยบายดีขึ้น
- **กำหนดพื้นที่พารามิเตอร์ผิด** ถ้าสุ่มสิ่งที่ผิด (เช่น สีของกล้องทั้งที่ช่องว่างจริงคือดีเลย์ของมอเตอร์) DR จะไม่ช่วยอะไร ให้ทำโปรไฟล์หุ่นยนต์จริงก่อน
- **ข้อมูลพิเศษรั่วไหล** teacher ที่ใช้สถานะ global ในการเลือก action ไม่ใช่แค่ observation อาจได้ student ที่ตามไม่ทัน ตรวจให้แน่ใจว่านโยบายของ teacher สามารถทำได้จริงโดย student เมื่อเห็นประวัติ observation
- **การถ่ายโอนจากซิมไปยังซิมล้มเหลว** ถ้านโยบายของคุณไม่ทนทานต่อซิมเวอร์ชันที่ยากกว่า มันก็จะไม่ทนทานต่อโลกจริงเช่นกัน ให้ทดสอบบนซิมเวอร์ชัน held-out เสมอก่อนนำไปใช้งาน
- **ไม่มีขอบเขตความปลอดภัยของโลกจริง** นโยบายที่ทำงานได้ในซิมและ "ใช้ได้กับของจริง" โดยไม่มี safety shield ระดับล่างก็ยังทำฮาร์ดแวร์พังได้ ให้เพิ่ม rate limit, torque limit และ joint limit ในตัวควบคุมที่ไม่ใช่การเรียนรู้

## การใช้งาน (Use It)

stack ของ sim-to-real ในปี 2026:

| โดเมน | Stack |
|--------|-------|
| การเคลื่อนที่ด้วยขา (ANYmal, Spot, ฮิวมานอยด์) | Isaac Lab + DR + teacher / student ที่มีข้อมูลพิเศษ |
| การจัดการวัตถุ (มือ dexterous, pick-and-place) | Isaac Lab + DR + DR-GAN สำหรับภาพ |
| การขับขี่อัตโนมัติ | CARLA / NVIDIA DRIVE Sim + DR + fine-tune บนของจริง |
| การแข่งโดรน | RotorS / Flightmare + DR + online adaptation |
| การจัดการนิ้ว/ในมือ | OpenAI Dactyl (DR ในขนาดที่ไม่เคยมีมาก่อน) |
| แขนอุตสาหกรรม | MuJoCo-Warp + SI + fine-tune บนของจริงเล็กน้อย |

สำหรับการควบคุมทุกขนาด เวิร์กโฟลว์เป็นไปในทิศทางเดียวกัน คือ ปรับซิมให้ดีที่สุดเท่าที่ทำได้ สุ่มในส่วนที่ปรับไม่ได้ เทรนนโยบายขนาดใหญ่ กลั่น แล้วนำไปใช้งานพร้อม safety shield

## นำไปใช้งาน (Ship It)

บันทึกเป็น `outputs/skill-sim2real-planner.md`:

```markdown
---
name: sim2real-planner
description: Plan a sim-to-real transfer pipeline for a given robot + task, covering DR, SI, and safety.
version: 1.0.0
phase: 9
lesson: 11
tags: [rl, sim2real, robotics, domain-randomization]
---

Given a robot platform, a task, and access to real hardware time, output:

1. Reality gap inventory. Suspected sources ranked by expected impact (contact, sensing, actuation delay, vision).
2. DR parameters. Exact list, ranges, distribution. Justify each range against real measurements.
3. SI steps. Which parameters to measure; measurement method.
4. Teacher/student split. What privileged info the teacher uses; what obs the student uses.
5. Safety envelope. Low-level limits, emergency stops, backup controller.

Refuse to deploy without (a) a zero-shot sim-variant test, (b) a safety shield, (c) a rollback plan. Flag any DR range wider than 3× measured real variability as likely over-randomized.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เทรน Q-learning agent บน GridWorld ที่มี slip คงที่ (slip=0.0) ประเมินบน $\text{slip} \in \lbrace 0.0, 0.1, 0.3, 0.5 \rbrace$ พล็อต return เทียบกับ slip
2. **ปานกลาง.** เทรน DR Q-learning agent ที่สุ่ม `slip ~ Uniform[0, 0.3]` ประเมินชุด sweep เดิม DR ช่วยได้มากแค่ไหนที่ slip=0.5 (out-of-distribution)?
3. **ยาก.** เขียน curriculum: เริ่มที่ slip=0.0 แล้วขยายช่วง DR ทุกครั้งที่นโยบายทำได้ถึง 90% ของค่าที่เหมาะสมที่สุด วัดจำนวน environment step ทั้งหมดที่ใช้เพื่อถึง slip=0.3 แบบ zero-shot เทียบกับ baseline DR แบบคงที่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Reality gap | "ความต่างระหว่าง sim กับของจริง" | การเปลี่ยนการแจกแจงระหว่างฟิสิกส์/การรับรู้ในการเทรนกับตอนนำไปใช้งาน |
| Domain randomization (DR) | "เทรนข้ามซิมที่สุ่ม" | สุ่มพารามิเตอร์ของซิมระหว่างการเทรนเพื่อให้นโยบาย generalize ได้ |
| System identification (SI) | "วัดของจริงแล้ว fit ซิม" | ประมาณค่าพารามิเตอร์ทางกายภาพของระบบจริง แล้วตั้งค่าซิมให้ตรงกัน |
| Domain adaptation | "fine-tune ด้วยข้อมูลจริง" | fine-tune เล็กน้อยกับโลกจริงหลังเทรนในซิม อาจปรับ obs หรือ dynamics |
| Privileged info | "ground truth ของ teacher" | ข้อมูลที่มีเฉพาะในซิม student ต้องอนุมานจากประวัติ obs |
| Teacher/student | "กลั่นจาก privileged -> observable" | teacher เทรนด้วยทางลัด student เรียนรู้เลียนแบบโดยไม่ใช้ทางลัดเหล่านั้น |
| ADR | "Automatic Domain Randomization" | curriculum ที่ขยายช่วง DR เมื่อนโยบายดีขึ้น |
| Real2Sim | "ปิดช่องว่างด้วยข้อมูลจริง" | เรียนรู้ residual เพื่อให้ซิมเลียนแบบ rollout ของจริง |
## แหล่งข้อมูลเพิ่มเติม (Further Reading)

- [Tobin et al. (2017). Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World](https://arxiv.org/abs/1703.06907) — งานวิจัย DR ต้นฉบับ (ด้าน vision สำหรับหุ่นยนต์)
- [Peng et al. (2018). Sim-to-Real Transfer of Robotic Control with Dynamics Randomization](https://arxiv.org/abs/1710.06537) — DR สำหรับ dynamics และการเคลื่อนที่ของหุ่นยนต์สี่ขา
- [OpenAI et al. (2019). Solving Rubik's Cube with a Robot Hand](https://arxiv.org/abs/1910.07113) — Dactyl, ADR ในระดับใหญ่
- [Miki et al. (2022). Learning robust perceptive locomotion for quadrupedal robots in the wild](https://www.science.org/doi/10.1126/scirobotics.abk2822) — teacher-student สำหรับ ANYmal
- [Makoviychuk et al. (2021). Isaac Gym: High Performance GPU Based Physics Simulation for Robot Learning](https://arxiv.org/abs/2108.10470) — simulation แบบขนานขนาดใหญ่ที่ขับเคลื่อนการ deploy ในปี 2025–2026
- [Akkaya et al. (2019). Automatic Domain Randomization](https://arxiv.org/abs/1910.07113) — วิธี curriculum แบบ ADR
- [Sutton & Barto (2018). Ch. 8 — Planning and Learning with Tabular Methods](http://incompleteideas.net/book/RLbook2020.pdf) — กรอบแนวคิด Dyna (ใช้โมเดลสำหรับ planning + rollout) ซึ่งเป็นพื้นฐานของ pipeline sim-to-real สมัยใหม่
- [Zhao, Queralta & Westerlund (2020). Sim-to-Real Transfer in Deep Reinforcement Learning for Robotics: a Survey](https://arxiv.org/abs/2009.13303) — อนุกรมวิธานของวิธี sim-to-real พร้อมผลลัพธ์ benchmark
