# Temporal Difference — Q-Learning และ SARSA (Temporal Difference — Q-Learning & SARSA)

> Monte Carlo ต้องรอจนกว่า episode จะจบ ส่วน TD อัปเดตหลังทุก step โดยใช้ค่าประมาณ value ของ state ถัดไปแบบ bootstrap Q-learning เป็น off-policy และมองโลกในแง่ดี ส่วน SARSA เป็น on-policy และระมัดระวังกว่า ทั้งสองวิธีเขียนได้ในโค้ดแค่บรรทัดเดียว และทั้งคู่คือรากฐานของทุกวิธี deep RL ในเฟสนี้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 9 · 01 (MDPs), Phase 9 · 02 (Dynamic Programming), Phase 9 · 03 (Monte Carlo)
**Time:** ~75 minutes

## ปัญหา (The Problem)

Monte Carlo ใช้ได้ผล แต่มีข้อกำหนดที่แพงอยู่สองข้อ คือต้องใช้ episode ที่จบลงได้เอง และอัปเดตได้ก็ต่อเมื่อได้ return สุดท้ายแล้วเท่านั้น ถ้า episode ของคุณยาว 1,000 step MC ต้องรอ 1,000 step ก่อนจะอัปเดตอะไรได้ มัน variance สูง bias ต่ำ และช้าในทางปฏิบัติ

Dynamic programming มีลักษณะตรงกันข้าม คือ backup แบบ bootstrap ที่ zero-variance แต่ต้องใช้ model ที่รู้อยู่แล้ว

Temporal difference (TD) learning อยู่ตรงกลางระหว่างสองแบบนี้ จาก transition เดียว $(s, a, r, s')$ ให้สร้าง one-step target $r + \gamma V(s')$ แล้วขยับ $V(s)$ เข้าหาค่านั้น ไม่ต้องใช้ model และไม่ต้องรอ episode ที่สมบูรณ์ มี bias จากการใช้ค่าประมาณ $V$ ทางขวาของสมการ แต่ variance ต่ำกว่า MC มาก และอัปเดต online ได้ตั้งแต่ step แรก

นี่คือจุดหมุนของ RL สมัยใหม่ทั้งหมด ไม่ว่าจะเป็น DQN, A2C, PPO หรือ SAC ส่วนที่เหลือของ Phase 9 คือชั้นของ function approximation และเทคนิคต่าง ๆ ที่ต่อยอดจาก one-step TD update ที่คุณจะเขียนในบทเรียนนี้

## แนวคิด (The Concept)

![Q-learning vs SARSA: off-policy max vs on-policy Q(s', a')](../assets/td.svg)

**สมการ TD(0) สำหรับ V:**

```math
V(s) \leftarrow V(s) + \alpha [r + \gamma V(s') - V(s)]
```

ส่วนที่อยู่ในวงเล็บคือ TD error $\delta = r + \gamma V(s') - V(s)$ ซึ่งเป็นเวอร์ชัน online ของ $G_t - V(s_t)$ ใน MC การลู่เข้าต้องการให้ อัตราการเรียนรู้ $\alpha$ เป็นไปตามเงื่อนไข Robbins-Monro ($\sum \alpha = \infty$, $\sum \alpha^2 < \infty$) และทุก state ต้องถูกเยี่ยมชมจำนวนครั้งที่ไม่จำกัด

**Q-learning** เป็นวิธี TD แบบ off-policy สำหรับ control:

```math
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma \max_{a'} Q(s', a') - Q(s, a)]
```

ตัวดำเนินการ `max` สมมติว่าจะทำตาม greedy policy ตั้งแต่ $s'$ เป็นต้นไป ไม่ว่า agent จะเลือก action จริงอะไรก็ตาม การแยกส่วนนี้ทำให้ Q-learning เรียนรู้ $Q^{\ast}$ ในขณะที่ agent สำรวจด้วย ε-greedy Mnih และคณะ (2015) นำแนวคิดนี้ไปสู่ deep Q-learning บน Atari (บทเรียนที่ 05)

**SARSA** เป็นวิธี TD แบบ on-policy:

```math
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma Q(s', a') - Q(s, a)]
```

ชื่อมาจาก tuple $(s, a, r, s', a')$ SARSA ใช้ action $a'$ ที่ agent เลือกทำจริงในขั้นถัดไป ไม่ใช่ greedy `argmax` มันลู่เข้าไปยัง $Q^\pi$ ของ ε-greedy $\pi$ ที่กำลังทำงานอยู่ ซึ่งเมื่อเข้าใกล้ขีดจำกัดจะกลายเป็น $Q^{\ast}$ $\epsilon \to 0$

**ความต่างในงาน cliff-walking** ในงาน cliff-walking แบบคลาสสิก (ตกจากหน้าผา = reward -100) Q-learning เรียนรู้เส้นทางที่ optimal ตามขอบหน้าผา แต่บางครั้งก็โดนโทษระหว่างการสำรวจ ส่วน SARSA เรียนเส้นทางที่ปลอดภัยกว่า โดยเว้นออกมาหนึ่ง step จากหน้าผา เพราะมันนำ noise จากการสำรวจมาคิดรวมอยู่ในค่า Q ของมันด้วย เมื่อเทรนไปนานพอ ทั้งสองวิธีจะถึง optimal ที่ $\epsilon \to 0$ แต่ในทางปฏิบัติความต่างนี้สำคัญ เมื่อยังมีการสำรวจเกิดขึ้นตอน deploy พฤติกรรมของ SARSA จะระมัดระวังกว่า

**Expected SARSA** แทนที่ $Q(s', a')$ ด้วยค่าคาดหวังภายใต้ $\pi$:

```math
Q(s, a) \leftarrow Q(s, a) + \alpha [r + \gamma \sum_{a'} \pi(a' \mid s') Q(s', a') - Q(s, a)]
```

มี variance ต่ำกว่า SARSA (เพราะไม่ต้องสุ่ม sample ของ $a'$) และยังเป็น on-policy target เหมือนเดิม มักเป็นค่าเริ่มต้นในตำราสมัยใหม่

**n-step TD และ TD(λ)** เป็นการสอดแทรกระหว่าง TD(0) กับ MC โดยรอ $n$ step ก่อนจะ bootstrap $n=1$ คือ TD ส่วน $n=\infty$ คือ MC TD(λ) เฉลี่ยรวมทุก $n$ ด้วยน้ำหนักแบบ geometric $(1-\lambda)\lambda^{n-1}$ deep RL ส่วนใหญ่ใช้ $n$ ที่อยู่ระหว่าง 3 ถึง 20

```figure
qlearning-gridworld
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: SARSA บน ε-greedy policy

```python
def sarsa(env, episodes, alpha=0.1, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})

    def choose(s):
        if random() < epsilon:
            return choice(ACTIONS)
        return max(Q[s], key=Q[s].get)

    for _ in range(episodes):
        s = env.reset()
        a = choose(s)
        while True:
            s_next, r, done = env.step(s, a)
            a_next = choose(s_next) if not done else None
            target = r + (gamma * Q[s_next][a_next] if not done else 0.0)
            Q[s][a] += alpha * (target - Q[s][a])
            if done:
                break
            s, a = s_next, a_next
    return Q
```

แปดบรรทัด ความต่างเดียวจาก Q-learning คือบรรทัด target

### ขั้นที่ 2: Q-learning

```python
def q_learning(env, episodes, alpha=0.1, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})
    for _ in range(episodes):
        s = env.reset()
        while True:
            a = choose(s, Q, epsilon)
            s_next, r, done = env.step(s, a)
            target = r + (gamma * max(Q[s_next].values()) if not done else 0.0)
            Q[s][a] += alpha * (target - Q[s][a])
            if done:
                break
            s = s_next
    return Q
```

`max` แยก target ออกจาก behavior สัญลักษณ์เดียวนี้คือความต่างระหว่าง on-policy กับ off-policy

### ขั้นที่ 3: กราฟ learning curve

ติดตาม mean return ทุก 100 episode Q-learning ลู่เข้าเร็วกว่าบน GridWorld แบบ deterministic ที่เรียบง่าย ส่วน SARSA ระมัดระวังกว่าในงาน cliff-walking บน GridWorld 4×4 ใน `code/main.py` ทั้งสองวิธีจะใกล้ optimal หลังจาก ~2,000 episode ด้วย $\alpha=0.1, \epsilon=0.1$

### ขั้นที่ 4: เปรียบเทียบกับคำตอบจริงของ DP

รัน value iteration (บทเรียนที่ 02) เพื่อหา $Q^{\ast}$ แล้วตรวจสอบ $\max_{s,a} \lvert Q_{\text{learned}}(s,a) - Q^{\ast}(s,a) \rvert$ agent แบบ TD ที่ทำงานถูกต้องควรได้ค่าอยู่ภายใน `~0.5` บน GridWorld 4×4 หลังจาก 10,000 episode

## ข้อควรระวัง (Pitfalls)

- **ค่า Q เริ่มต้นสำคัญ** Optimistic init ($Q = 0$ สำหรับงานที่ reward เป็นลบ) ช่วยกระตุ้นการสำรวจ ส่วน pessimistic init อาจทำให้ greedy policy ติดอยู่ตลอดไป
- **ตาราง α** ค่าคงที่ $\alpha$ ใช้ได้กับปัญหาที่ไม่ stationary ส่วน $\alpha_n = 1/n$ ที่ลดลงเรื่อย ๆ ให้การลู่เข้าในทางทฤษฎี แต่ช้าเกินไปในทางปฏิบัติ ให้ตั้ง $\alpha$ ไว้ใน `[0.05, 0.3]` แล้วติดตาม learning curve
- **ตาราง ε** เริ่มจากค่าสูง ($\epsilon=1.0$) แล้วลดลงไปถึง $\epsilon=0.05$ "GLIE" (greedy in the limit with infinite exploration) คือเงื่อนไขของการลู่เข้า
- **Max bias ใน Q-learning** ตัวดำเนินการ `max` มี bias ไปทางบวกเมื่อ $Q$ มี noise ทำให้ค่าถูกประมาณสูงเกินจริง Double Q-learning ของ Hasselt (ที่ DDQN ใช้ในบทเรียนที่ 05) แก้ปัญหานี้ด้วยตาราง Q สองตาราง
- **Episode ที่ไม่จบ** TD เรียนรู้ได้โดยไม่มี terminal แต่คุณต้องจำกัดจำนวน step หรือจัดการ bootstrap ให้ถูกต้องที่จุดจำกัดนั้น มาตรฐานคือถือว่าจุดจำกัดไม่ใช่ terminal และยังคง bootstrap ต่อไป
- **State hashing** ถ้า state เป็น tuple หรือ tensor ให้ใช้ key ที่ hash ได้ (ใช้ tuple ไม่ใช่ list และใช้ tuple ของ float ที่ปัดค่าแล้ว ไม่ใช่ค่าดิบ)

## การนำไปใช้ (Use It)

ภาพรวมของ TD ในปี 2026:

| งาน | วิธี | เหตุผล |
|------|--------|--------|
| สภาพแวดล้อมแบบ tabular ขนาดเล็ก | Q-learning | เรียนรู้ optimal policy ได้โดยตรง |
| งานที่ on-policy และต้องคำนึงถึงความปลอดภัย | SARSA / Expected SARSA | ระมัดระวังระหว่างการสำรวจ |
| state มีมิติสูง | DQN (Phase 9 · 05) | Q-function เป็น neural net ที่ใช้ replay และ target net |
| continuous action | SAC / TD3 (Phase 9 · 07) | TD update บน Q-network โดยมี policy net ทำหน้าที่ส่ง action |
| LLM RL (ที่ใช้ reward model) | PPO / GRPO (Phase 9 · 08, 12) | Actor-critic ที่ใช้ advantage แบบ TD ผ่าน GAE |
| Offline RL | CQL / IQL (Phase 9 · 08) | Q-learning ที่มี conservative regularization |

ราว 90% ของ "RL" ที่คุณอ่านในงานวิจัยปี 2026 คือการขยายจาก Q-learning หรือ SARSA ให้เข้าใจ tabular update ให้แม่นก่อนจะอ่านต่อ

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-td-agent.md`:

```markdown
---
name: td-agent
description: Pick between Q-learning, SARSA, Expected SARSA for a tabular or small-feature RL task.
version: 1.0.0
phase: 9
lesson: 4
tags: [rl, td-learning, q-learning, sarsa]
---

Given a tabular or small-feature environment, output:

1. Algorithm. Q-learning / SARSA / Expected SARSA / n-step variant. One-sentence reason tied to on-policy vs off-policy and variance.
2. Hyperparameters. α, γ, ε, decay schedule.
3. Initialization. Q_0 value (optimistic vs zero) and justification.
4. Convergence diagnostic. Target learning curve, `|Q - Q*|` check if DP is possible.
5. Deployment caveat. How will exploration behave at inference? Is SARSA's conservatism needed?

Refuse to apply tabular TD to state spaces > 10⁶. Refuse to ship a Q-learning agent without a max-bias caveat. Flag any agent trained with ε held at 1.0 throughout (no exploitation phase).
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เขียน Q-learning และ SARSA บน GridWorld 4×4 พล็อต learning curve (mean return ทุก 100 episode) สำหรับ 2,000 episode วิธีไหนลู่เข้าเร็วกว่ากัน?
2. **ปานกลาง.** สร้างสภาพแวดล้อม cliff-walking (ขนาด 4×12 แถวสุดท้ายคือหน้าผาที่ reward เป็น -100 และ reset กลับไปยังจุดเริ่มต้น) เปรียบเทียบ policy สุดท้ายของ Q-learning และ SARSA แคปภาพหน้าจอเส้นทางที่แต่ละวิธีเดิน วิธีไหนเข้าใกล้หน้าผามากกว่า?
3. **ยาก.** เขียน Double Q-learning บน GridWorld ที่ reward มี noise (เพิ่ม Gaussian noise $\sigma=5$ ให้กับ reward ของแต่ละ step) แสดงให้เห็นว่า Q-learning ประมาณค่า $V^{\ast}(0,0)$ สูงเกินจริงในระดับที่มีนัยสำคัญ ขณะที่ Double Q-learning ไม่เป็นเช่นนั้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| TD error | "สัญญาณที่ใช้อัปเดต" | $\delta = r + \gamma V(s') - V(s)$ คือ residual แบบ bootstrap |
| TD(0) | "TD แบบ one-step" | อัปเดตหลังทุก transition โดยใช้เฉพาะค่าประมาณของ state ถัดไป |
| Q-learning | "พื้นฐาน off-policy RL" | TD update ที่ใช้ `max` เหนือ action ของ next state เรียนรู้ $Q^{\ast}$ โดยไม่ขึ้นกับ behavior policy |
| SARSA | "Q-learning แบบ on-policy" | TD update ที่ใช้ action ถัดไปจริง เรียนรู้ $Q^\pi$ สำหรับ ε-greedy π ปัจจุบัน |
| Expected SARSA | "SARSA ที่ variance ต่ำ" | แทนที่ $a'$ ที่สุ่มมาด้วยค่าคาดหวังภายใต้ π |
| GLIE | "ตารางการสำรวจที่ถูกต้อง" | Greedy in the Limit with Infinite Exploration จำเป็นต่อการลู่เข้าของ Q-learning |
| Bootstrapping | "ใช้ค่าประมาณปัจจุบันใน target" | สิ่งที่แยก TD ออกจาก MC เป็นแหล่งที่มาของ bias แต่ช่วยลด variance ได้มาก |
| Maximization bias | "Q-learning ประมาณค่าสูงเกินไป" | `max` เหนือค่าประมาณที่มี noise จะมี bias ไปทางบวก แก้ได้ด้วย Double Q-learning |

## อ่านเพิ่มเติม (Further Reading)

- [Watkins & Dayan (1992). Q-learning](https://link.springer.com/article/10.1007/BF00992698) — เอกสารต้นฉบับและการพิสูจน์การลู่เข้า
- [Sutton & Barto (2018). บทที่ 6 — Temporal-Difference Learning](http://incompleteideas.net/book/RLbook2020.pdf) — TD(0), SARSA, Q-learning, Expected SARSA
- [Hasselt (2010). Double Q-learning](https://papers.nips.cc/paper_files/paper/2010/hash/091d584fced301b442654dd8c23b3fc9-Abstract.html) — วิธีแก้ maximization bias
- [Seijen, Hasselt, Whiteson, Wiering (2009). A Theoretical and Empirical Analysis of Expected SARSA](https://ieeexplore.ieee.org/document/4927542) — แรงจูงใจเบื้องหลัง expected SARSA
- [Rummery & Niranjan (1994). On-line Q-learning using connectionist systems](https://www.researchgate.net/publication/2500611_On-Line_Q-Learning_Using_Connectionist_Systems) — เอกสารที่ตั้งชื่อ SARSA (ตอนนั้นเรียกว่า "modified connectionist Q-learning")
- [Sutton & Barto (2018). บทที่ 7 — n-step Bootstrapping](http://incompleteideas.net/book/RLbook2020.pdf) — ขยาย TD(0) ไปเป็น TD(n) เส้นทางจาก Q-learning ไปสู่ eligibility traces และต่อมาคือ GAE ใน PPO
