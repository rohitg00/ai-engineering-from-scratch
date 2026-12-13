# MDP, State, Action และ Reward (MDPs, States, Actions & Rewards)

> Markov Decision Process คือสิ่งที่ประกอบด้วยห้าอย่าง ได้แก่ state, action, transition, reward และ discount ทุกอย่างใน RL ไม่ว่าจะเป็น Q-learning, PPO, DPO หรือ GRPO ล้วนทำการ optimize บนโครงสร้างนี้ เรียนรู้มันครั้งเดียว แล้วคุณจะอ่านส่วนที่เหลือของ reinforcement learning ได้โดยไม่ต้องเรียนซ้ำ

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1 · 06 (Probability & Distributions), Phase 2 · 01 (ML Taxonomy)
**Time:** ~45 minutes

## ปัญหา (The Problem)

คุณกำลังเขียนบอทเล่นหมากรุก หรือตัววางแผนสต็อกสินค้า หรือ trading agent หรือ PPO loop ที่ใช้เทรนโมเดลการให้เหตุผล สี่โดเมนที่ต่างกัน แต่มีข้อเท็จจริงที่น่าแปลกใจอย่างหนึ่งคือ ทั้งสี่ย่อมยุบลงเป็นวัตถุทางคณิตศาสตร์ชิ้นเดียวกัน

Supervised learning ให้คู่ `(x, y)` แก่คุณ แล้วขอให้คุณ fit ฟังก์ชัน ส่วน reinforcement learning ไม่มี label ให้เลย มีเพียงสตรีมของ state การกระทำที่คุณเลือก และ scalar reward การเดินหมากชนะเกมหรือไม่ การตัดสินใจ restock ประหยัดเงินได้หรือไม่ การเทรดทำกำไรหรือไม่ token ที่ LLM เพิ่งสร้างนำไปสู่ reward ที่สูงขึ้นจาก judge หรือไม่

คุณเรียนรู้จากสตรีมนี้ไม่ได้ จนกว่าจะทำให้มันเป็นทางการ "สิ่งที่ฉันเห็น" "สิ่งที่ฉันทำ" "สิ่งที่เกิดขึ้นต่อไป" "ผลลัพธ์ดีแค่ไหน" แต่ละอย่างต้องกลายเป็นวัตถุที่คุณให้เหตุผลได้ การทำให้เป็นทางการนั้นคือ Markov Decision Process ทุก RL algorithm ในเฟสนี้ รวมถึง RLHF และ GRPO loop ท้ายบท ล้วน optimize บนโครงสร้างนี้

## แนวคิด (The Concept)

![Markov decision process: states, actions, transitions, rewards, discount](../assets/mdp.svg)

**วัตถุทั้งห้า**

- **States** $S$ ทุกสิ่งที่ agent ต้องใช้ในการตัดสินใจ ใน GridWorld คือช่องตาราง ในหมากรุกคือกระดาน ใน LLM คือ context window พร้อม memory ใดๆ
- **Actions** $A$ ตัวเลือกที่มี เช่น เดินขึ้น/ลง/ซ้าย/ขวา เดินหมาก หรือสร้าง token
- **Transitions** $P(s' \mid s, a)$ เมื่อกำหนด state $s$ และ action $a$ การแจกแจงของ state ถัดไป เป็นแบบ deterministic ในหมากรุก เป็นแบบ stochastic ในการจัดสต็อก และเกือบ deterministic ในการ decode ของ LLM
- **Rewards** $R(s, a, s')$ สัญญาณแบบ scalar ชนะ = +1 แพ้ = -1 รายได้ลบต้นทุน และพจน์ log-likelihood ratio ใน GRPO
- **Discount** $\gamma \in [0, 1)$ น้ำหนักของ reward ในอนาคตเทียบกับปัจจุบัน $\gamma = 0.99$ ให้ horizon ประมาณ 100 step ส่วน $\gamma = 0.9$ ให้ประมาณ 10 step

**Markov property** $P(s_{t+1} \mid s_t, a_t) = P(s_{t+1} \mid s_0, a_0, \ldots, s_t, a_t)$ อนาคตขึ้นอยู่กับเฉพาะ state ปัจจุบันเท่านั้น หากไม่เป็นเช่นนั้น แสดงว่าการแทน state ไม่สมบูรณ์ ซึ่งไม่ใช่ความล้มเหลวของวิธีการ แต่เป็นความล้มเหลวของ state

**Policy และ return** policy $\pi(a \mid s)$ แมป state ไปเป็นการแจกแจงของ action return $G_t = r_t + \gamma r_{t+1} + \gamma^2 r_{t+2} + \ldots$ คือผลรวมของ reward ในอนาคตที่ถูก discount value $V^\pi(s) = \mathbb{E}[G_t \mid s_t = s]$ คือ expected return ที่เริ่มจาก $s$ ภายใต้ policy $\pi$ Q-value $Q^\pi(s, a) = \mathbb{E}[G_t \mid s_t = s, a_t = a]$ คือ expected return ที่เริ่มด้วย action ที่ระบุ RL algorithm ทุกตัวประมาณค่าหนึ่งในสองค่านี้ แล้วปรับปรุง $\pi$ ให้สอดคล้องกัน

**สมการ Bellman** สมการ fixed-point ที่ทุกอย่างในเฟสนี้ใช้

```math
\begin{aligned}
V^\pi(s) &= \sum_a \pi(a \mid s) \sum_{s', r} P(s', r \mid s, a) [r + \gamma V^\pi(s')] \\
Q^\pi(s, a) &= \sum_{s', r} P(s', r \mid s, a) [r + \gamma \sum_{a'} \pi(a' \mid s') Q^\pi(s', a')]
\end{aligned}
```

สมการนี้แยก expected return ออกเป็น "reward ของ step นี้" บวกกับ "value ที่ discount แล้วของจุดที่คุณไปถึง" เป็นแบบ recursive ทุก algorithm ใน Phase 9 จะทำอย่างใดอย่างหนึ่ง คือ วนซ้ำสมการนี้จนลู่เข้า (dynamic programming) สุ่มตัวอย่างจากสมการนี้ (Monte Carlo) หรือ bootstrap หนึ่ง step (temporal difference)

```figure
discount-horizon
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: MDP แบบ deterministic ขนาดเล็ก

GridWorld ขนาด 4×4 agent เริ่มที่มุมบนซ้าย terminal อยู่ที่มุมล่างขวา reward เป็น -1 ต่อ step และ action คือ `{up, down, left, right}` ดู `code/main.py`

```python
GRID = 4
TERMINAL = (3, 3)
ACTIONS = {"up": (-1, 0), "down": (1, 0), "left": (0, -1), "right": (0, 1)}

def step(state, action):
    if state == TERMINAL:
        return state, 0.0, True
    dr, dc = ACTIONS[action]
    r, c = state
    nr = min(max(r + dr, 0), GRID - 1)
    nc = min(max(c + dc, 0), GRID - 1)
    return (nr, nc), -1.0, (nr, nc) == TERMINAL
```

ห้าบรรทัด นั่นคือ environment ทั้งหมด transition เป็น deterministic การลงโทษต่อ step คงที่ และ terminal state เป็นจุดที่ดูดกลืนทุกอย่าง

### ขั้นที่ 2: rollout policy

policy คือฟังก์ชันที่รับ state แล้วคืนการแจกแจงของ action ตัวที่ง่ายที่สุดคือ uniform random

```python
def uniform_policy(state):
    return {a: 0.25 for a in ACTIONS}

def rollout(policy, max_steps=200):
    s, total, steps = (0, 0), 0.0, 0
    for _ in range(max_steps):
        a = sample(policy(s))
        s, r, done = step(s, a)
        total += r
        steps += 1
        if done:
            break
    return total, steps
```

รัน random policy 1,000 ครั้ง return เฉลี่ยจะอยู่ประมาณ -60 ถึง -80 สำหรับกระดาน 4×4 นี้ return ที่ดีที่สุดคือ -6 (เส้นทางตรงลงและไปทางขวา) การลดช่องว่างนั้นคือทั้งหมดของ Phase 9

### ขั้นที่ 3: คำนวณ `V^π` อย่างแม่นยำด้วยสมการ Bellman

สำหรับ MDP ขนาดเล็ก สมการ Bellman คือระบบเชิงเส้น ไล่แจกแจง state ใช้ expectation แล้ววนซ้ำจนค่าหยุดเปลี่ยน

```python
def policy_evaluation(policy, gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in all_states()}
    while True:
        delta = 0.0
        for s in all_states():
            if s == TERMINAL:
                continue
            v = 0.0
            for a, pi_a in policy(s).items():
                s_next, r, _ = step(s, a)
                v += pi_a * (r + gamma * V[s_next])
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            return V
```

นี่คือ iterative policy evaluation เป็น algorithm แรกใน Sutton & Barto และเป็นรากฐานเชิงทฤษฎีของทุก RL method ที่ตามมา

### ขั้นที่ 4: `γ` คือ hyperparameter ที่มีความหมายทางกายภาพ

effective horizon มีค่าประมาณ $1 / (1 - \gamma)$ $\gamma = 0.9$ ให้ 10 step $\gamma = 0.99$ ให้ 100 step $\gamma = 0.999$ ให้ 1,000 step

ถ้าต่ำเกินไป agent จะมองการณ์ไกลไม่ได้ ถ้าสูงเกินไป credit assignment จะมีสัญญาณรบกวน เพราะหลาย step แรกต้องแบ่งความรับผิดชอบต่อ reward ที่อยู่ไกลในอนาคต LLM RLHF มักใช้ $\gamma = 1$ เพราะ episode สั้นและมีขอบเขต งาน control ใช้ `0.95–0.99` เกมกลยุทธ์ระยะยาวใช้ `0.999`

## จุดที่ควรระวัง (Pitfalls)

- **State ที่ไม่เป็น Markov** ถ้าคุณต้องใช้การสังเกตสามครั้งล่าสุดเพื่อตัดสินใจ แสดงว่า "state" ไม่ใช่แค่การสังเกตปัจจุบัน วิธีแก้: stack frames (DQN บน Atari stack 4 frame) หรือใช้ recurrent state (LSTM/GRU บนการสังเกต)
- **Sparse rewards** reward ที่มีเฉพาะตอนชนะทำให้การเรียนรู้แทบเป็นไปไม่ได้ในพื้นที่ state ขนาดใหญ่ ให้ shape reward (สัญญาณระหว่างทาง) หรือ bootstrap ด้วย imitation (Phase 9 · 09)
- **Reward hacking** การ optimize proxy reward มักให้พฤติกรรมที่ผิดปกติ boat-racing agent ของ OpenAI หมุนวนเก็บ powerup ไปเรื่อยๆ แทนที่จะจบการแข่งขัน ควรนิยาม reward จากผลลัพธ์เป้าหมายเสมอ ไม่ใช่จาก proxy
- **กำหนด discount ผิด** $\gamma = 1$ ในงานที่มี horizon ไม่จำกัด ทำให้ทุก value เป็นอนันต์ ควรจำกัดด้วย finite horizon หรือ $\gamma < 1$ เสมอ
- **สเกลของ reward** reward ที่เป็น {+100, -100} กับ {+1, -1} ให้ policy ที่ดีที่สุดเหมือนกัน แต่ขนาดของ gradient ต่างกันมาก ควร normalize ให้อยู่ราว `[-1, 1]` ก่อนป้อนเข้า PPO/DQN

## นำไปใช้ (Use It)

stack ของปี 2026 ลด RL pipeline ทุกตัวให้เป็น MDP ก่อนแตะโค้ด

| สถานการณ์ | State | Action | Reward | γ |
|-----------|-------|--------|--------|---|
| Control (locomotion, manipulation) | Joint angles + velocities | Continuous torques | Task-specific shaped | 0.99 |
| Games (chess, Go, poker) | Board + history | Legal move | Win=+1 / loss=-1 | 1.0 (finite) |
| Inventory / pricing | Stock + demand | Order qty | Revenue - cost | 0.95 |
| RLHF for LLMs | Context tokens | Next token | Reward-model score at end | 1.0 (episode ~200 tokens) |
| GRPO for reasoning | Prompt + partial response | Next token | Verifier 0/1 at end | 1.0 |

เขียน tuple ทั้งห้าให้เสร็จก่อนเขียน training loop ใดๆ bug report ส่วนใหญ่ที่ว่า "RL ใช้ไม่ได้" ย้อนกลับไปถึงการกำหนด MDP ที่ผิดตั้งแต่บนกระดาษ

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-mdp-modeler.md`:

```markdown
---
name: mdp-modeler
description: Given a task description, produce a Markov Decision Process spec and flag formulation risks before training.
version: 1.0.0
phase: 9
lesson: 1
tags: [rl, mdp, modeling]
---

Given a task (control / game / recommendation / LLM fine-tuning), output:

1. State. Exact feature vector or tensor spec. Justify Markov property.
2. Action. Discrete set or continuous range. Dimensionality.
3. Transition. Deterministic, stochastic-with-known-model, or sample-only.
4. Reward. Function and source. Sparse vs shaped. Terminal vs per-step.
5. Discount. Value and horizon justification.

Refuse to ship any MDP where the state is non-Markovian without explicit mention of frame-stacking or recurrent state. Refuse any reward that was not defined in terms of the target outcome. Flag any `γ ≥ 1.0` on an infinite-horizon task. Flag any reward range >100x the typical step reward as a likely gradient-explosion source.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** ใช้งาน GridWorld ขนาด 4×4 และ random-policy rollout ใน `code/main.py` รัน 10,000 episode รายงาน mean และ std ของ return เปรียบเทียบกับ return ที่ดีที่สุด (-6)
2. **ปานกลาง** รัน `policy_evaluation` ด้วย $\gamma \in \lbrace 0.5, 0.9, 0.99 \rbrace$ สำหรับ uniform-random policy พิมพ์ `V` เป็นตาราง 4×4 สำหรับแต่ละค่า อธิบายว่าเหตุใด state value ใกล้ terminal จึงเพิ่มขึ้นเร็วกว่าเมื่อ $\gamma$ มีค่ามากขึ้น
3. **ยาก** ทำให้ GridWorld เป็น stochastic: แต่ละ action จะลื่นไปยังทิศที่อยู่ติดกันด้วยความน่าจะเป็น $p = 0.1$ ประเมิน uniform policy ใหม่ `V[start]` ดีขึ้นหรือแย่ลง เพราะเหตุใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| MDP | "ชุดตั้งค่า reinforcement learning" | Tuple $(S, A, P, R, \gamma)$ ที่เป็นไปตาม Markov property |
| State | "สิ่งที่ agent เห็น" | Sufficient statistic สำหรับ dynamics ในอนาคตภายใต้ class ของ policy ที่เลือก |
| Policy | "พฤติกรรมของ agent" | การแจกแจงตามเงื่อนไข $\pi(a \mid s)$ หรือแมปแบบ deterministic $s \to a$ |
| Return | "reward รวม" | ผลรวมที่ discount แล้ว $\sum \gamma^t r_t$ นับจาก step ปัจจุบัน |
| Value | "state นี้ดีแค่ไหน" | Expected return ภายใต้ $\pi$ เริ่มจาก $s$ |
| Q-value | "action นี้ดีแค่ไหน" | Expected return ภายใต้ $\pi$ เริ่มจาก $s$ โดย action แรกคือ $a$ |
| สมการ Bellman | "การเรียกซ้ำของ dynamic programming" | การแยก value / Q แบบ fixed-point ออกเป็น reward ของ step เดียวบวกกับ value ของ successor ที่ discount แล้ว |
| Discount $\gamma$ | "อนาคตเทียบกับปัจจุบัน" | น้ำหนักเชิงเรขาคณิตของ reward ในอนาคตไกล; effective horizon คือ $\approx 1/(1-\gamma)$ |

## อ่านเพิ่มเติม (Further Reading)

- [Sutton & Barto (2018). Reinforcement Learning: An Introduction, 2nd ed.](http://incompleteideas.net/book/RLbook2020.pdf) หนังสือเรียนหลัก บทที่ 3 ครอบคลุม MDP และสมการ Bellman บทที่ 1 อธิบาย reward hypothesis ซึ่งเป็นรากฐานของบทเรียนทุกบทถัดไป
- [Bellman (1957). Dynamic Programming](https://press.princeton.edu/books/paperback/9780691146683/dynamic-programming) จุดกำเนิดของสมการ Bellman
- [OpenAI Spinning Up — Part 1: Key Concepts](https://spinningup.openai.com/en/latest/spinningup/rl_intro.html) บทนำ MDP แบบกระชับจากมุมมอง deep RL
- [Puterman (2005). Markov Decision Processes](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470316887) ตำราอ้างอิงด้าน operations research เกี่ยวกับ MDP และวิธีแก้แบบ exact
- [Littman (1996). Algorithms for Sequential Decision Making (PhD thesis)](https://cs.brown.edu/media/filer_public/d1/a6/d1a6f66a-289a-4b81-9596-417114843489/littman.pdf) การหาที่มาของ MDP ในฐานะกรณีเฉพาะของ dynamic programming ที่ชัดเจนที่สุด
