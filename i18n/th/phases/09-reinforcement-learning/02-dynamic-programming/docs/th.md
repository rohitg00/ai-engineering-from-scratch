# Dynamic Programming — Policy Iteration และ Value Iteration (Dynamic Programming — Policy Iteration & Value Iteration)

> Dynamic programming คือ RL แบบโกง คุณรู้ transition function และ reward function อยู่แล้ว เหลือเพียงวนสมการ Bellman ซ้ำจนกว่า $V$ หรือ $\pi$ จะหยุดเปลี่ยน มันคือ benchmark ที่ทุกวิธีที่อาศัยการสุ่มตัวอย่างพยายามเข้าใกล้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 9 · 01 (MDPs)
**Time:** ~75 minutes

## ปัญหา (The Problem)

คุณมี MDP ที่รู้โมเดลทั้งหมด คือสามารถเรียก $P(s' \mid s, a)$ และ $R(s, a, s')$ ได้สำหรับทุกคู่ state-action ผู้จัดการสินค้าคงคลังรู้การแจกแจงของความต้องการซื้อ เกมกระดานมี transition แบบ deterministic ส่วน gridworld เขียนด้วย Python แค่สี่บรรทัด คุณมี *โมเดล* อยู่ในมือ

Model-free RL (Q-learning, PPO, REINFORCE) ถูกคิดขึ้นมาสำหรับกรณีที่คุณไม่มีโมเดล คือทำได้แค่สุ่มตัวอย่างจาก environment แต่เมื่อคุณมีโมเดล ก็มีวิธีที่เร็วและดีกว่า นั่นคือ dynamic programming ซึ่ง Bellman ออกแบบไว้ตั้งแต่ปี 1957 และมันยังคงเป็นเกณฑ์ตัดสินความถูกต้อง เมื่อมีคนพูดว่า "optimal policy ของ MDP นี้" ก็หมายถึง policy ที่ DP จะคืนค่ามาให้

ในปี 2026 คุณยังต้องใช้มัน ด้วยเหตุผลสามข้อ ข้อแรก ทุก tabular environment ในงานวิจัย RL (GridWorld, FrozenLake, CliffWalking) ใช้ DP แก้เพื่อสร้าง policy มาตรฐานสำหรับเทียบ ข้อที่สอง ค่าที่แม่นยำช่วยให้คุณ *debug* วิธีที่ใช้การสุ่มตัวอย่างได้ เช่น ถ้าค่าประมาณของ Q-learning สำหรับ $V^{\ast}(s_0)$ ต่างจากคำตอบของ DP ถึง 30% แสดงว่า Q-learning ของคุณมีบั๊ก ข้อที่สาม วิธี offline RL และ planning สมัยใหม่ (MCTS, การค้นหาของ AlphaZero, model-based RL ใน Phase 9 · 10) ล้วนวน Bellman backup บนโมเดลที่เรียนรู้มาหรือที่ให้มา

## แนวคิด (The Concept)

![Policy iteration and value iteration, side by side](../assets/dp.svg)

**สองอัลกอริทึม ทั้งคู่คือ fixed-point iteration บนสมการ Bellman**

**Policy iteration** สลับสองขั้นตอนจนกว่า policy จะหยุดเปลี่ยน

1. *Evaluation:* เมื่อมี policy $\pi$ ให้คำนวณ $V^\pi$ โดยใช้ $V(s) \leftarrow \sum_a \pi(a \mid s) \sum_{s',r} P(s',r \mid s,a) [r + \gamma V(s')]$ ซ้ำจนกว่าจะ converge
2. *Improvement:* เมื่อมี $V^\pi$ ให้ทำให้ $\pi$ เป็น greedy เทียบกับ $V^\pi$: $\pi(s) \leftarrow \arg\max_a \sum_{s',r} P(s',r \mid s,a) [r + \gamma V(s')]$

การ converge ได้รับการรับประกัน เพราะ (a) ทุกขั้น improvement จะทำให้ $\pi$ คงเดิม หรือไม่ก็ทำให้ $V^\pi$ เพิ่มขึ้นอย่างเคร่งครัดอย่างน้อยหนึ่ง state และ (b) space ของ deterministic policy มีจำนวนจำกัด โดยปกติจะ converge ภายในประมาณ 5–20 outer iteration แม้ state space จะใหญ่

**Value iteration** รวม evaluation และ improvement ไว้ใน sweep เดียว โดยใช้สมการ Bellman *optimality*:

```math
V(s) \leftarrow \max_a \sum_{s',r} P(s',r \mid s,a) [r + \gamma V(s')]
```

วนซ้ำจนกว่า $\max_s \lvert V_{\text{new}}(s) - V(s) \rvert < \epsilon$ แล้วดึง policy ออกมาตอนท้ายด้วยการเลือก action แบบ greedy แต่ละ iteration เร็วกว่าอย่างชัดเจนเพราะไม่มี inner evaluation loop แต่โดยทั่วไปต้องใช้จำนวน iteration มากกว่าจึงจะ converge

**Generalized policy iteration (GPI)** คือกรอบแนวคิดที่รวมทุกอย่างเข้าด้วยกัน value function และ policy ผูกกันอยู่ใน loop ที่ปรับปรุงซึ่งกันและกัน วิธีใดก็ตามที่ดันทั้งสองไปสู่ความสอดคล้องซึ่งกันและกัน (async value iteration, modified policy iteration, Q-learning, actor-critic, PPO) ล้วนเป็นตัวอย่างหนึ่งของ GPI

**ทำไม $\gamma < 1$ ถึงสำคัญ** Bellman operator เป็น $\gamma$-contraction ใน sup-norm: $\lVert T V - T V' \rVert_\infty \le \gamma \lVert V - V' \rVert_\infty$ Contraction ทำให้มี fixed point เพียงจุดเดียวและ converge แบบ geometric ถ้าตัด $\gamma < 1$ ออก คุณจะเสียการรับประกันนี้ไป และต้องมี finite horizon หรือ absorbing terminal state แทน

```figure
value-iteration-gamma
```

## ลงมือเขียน (Build It)

### ขั้นที่ 1: สร้าง GridWorld MDP model

ใช้ GridWorld ขนาด 4×4 ตัวเดียวกับ Lesson 01 เราเพิ่มเวอร์ชัน stochastic เข้ามา โดยด้วยความน่าจะเป็น `0.1` agent จะลื่นไถลไปในทิศตั้งฉากแบบสุ่ม

```python
SLIP = 0.1

def transitions(state, action):
    if state == TERMINAL:
        return [(state, 0.0, 1.0)]
    outcomes = []
    for direction, prob in action_probs(action):
        outcomes.append((apply_move(state, direction), -1.0, prob))
    return outcomes
```

`transitions(s, a)` คืนค่าเป็นลิสต์ของ `(s', r, p)` นี่คือโมเดลทั้งหมด

### ขั้นที่ 2: policy evaluation

เมื่อมี policy `π(s) = {action: prob}` ให้วนสมการ Bellman ซ้ำจนกว่า $V$ จะหยุดเปลี่ยน:

```python
def policy_evaluation(policy, gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in states()}
    while True:
        delta = 0.0
        for s in states():
            v = sum(pi_a * sum(p * (r + gamma * V[s_prime])
                              for s_prime, r, p in transitions(s, a))
                   for a, pi_a in policy(s).items())
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            return V
```

### ขั้นที่ 3: policy improvement

แทนที่ $\pi$ ด้วย policy แบบ greedy เทียบกับ $V$ ถ้า $\pi$ ไม่เปลี่ยน ให้ return เพราะเรามาถึงจุดที่ดีที่สุดแล้ว

```python
def policy_improvement(V, gamma=0.99):
    new_policy = {}
    for s in states():
        best_a = max(
            ACTIONS,
            key=lambda a: sum(p * (r + gamma * V[s_prime])
                              for s_prime, r, p in transitions(s, a)),
        )
        new_policy[s] = best_a
    return new_policy
```

### ขั้นที่ 4: ประกอบทุกอย่างเข้าด้วยกัน

```python
def policy_iteration(gamma=0.99):
    policy = {s: "up" for s in states()}   # arbitrary start
    for _ in range(100):
        V = policy_evaluation(lambda s: {policy[s]: 1.0}, gamma)
        new_policy = policy_improvement(V, gamma)
        if new_policy == policy:
            return V, policy
        policy = new_policy
```

โดยทั่วไปบน 4×4 จะ converge ใน 4–6 outer iteration ได้ output เป็น $V^{\ast}(0,0) \approx -6$ และ policy ที่ทำให้จำนวนก้าวลดลงอย่างเคร่งครัด

### ขั้นที่ 5: value iteration (เวอร์ชัน loop เดียว)

```python
def value_iteration(gamma=0.99, tol=1e-6):
    V = {s: 0.0 for s in states()}
    while True:
        delta = 0.0
        for s in states():
            v = max(sum(p * (r + gamma * V[s_prime])
                       for s_prime, r, p in transitions(s, a))
                   for a in ACTIONS)
            delta = max(delta, abs(v - V[s]))
            V[s] = v
        if delta < tol:
            break
    policy = policy_improvement(V, gamma)
    return V, policy
```

ได้ fixed point เดียวกัน แต่ใช้โค้ดน้อยบรรทัดกว่า

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **ลืมจัดการ terminal state** ถ้าคุณใช้ Bellman กับ absorbing state มันจะยังเลือก "best action" ที่ไม่ทำให้อะไรเปลี่ยน ให้ป้องกันด้วย `if s == terminal: V[s] = 0`
- **Sup-norm เทียบกับการ converge แบบ L2** ให้ใช้ `max |V_new - V|` ไม่ใช่ค่าเฉลี่ย เพราะการรับประกันทางทฤษฎีอยู่บน sup-norm
- **การอัปเดตแบบ in-place เทียบกับแบบ synchronous** การอัปเดต `V[s]` แบบ in-place (Gauss-Seidel) converge เร็วกว่าการใช้ dict `V_new` แยกต่างหาก (Jacobi) โค้ดใน production ใช้แบบ in-place
- **Policy ที่ค่าเท่ากัน** ถ้าสอง action มี Q-value เท่ากัน `argmax` อาจตัดสินเสมอกันต่างกันในแต่ละ iteration ทำให้การเช็ก "policy stable" แกว่งไปมา ให้ใช้วิธีตัดสินเสมอกันที่คงที่ (เลือก action แรกตามลำดับที่กำหนดไว้)
- **State space ระเบิด** DP มีต้นทุน $O(\lvert S \rvert \cdot \lvert A \rvert)$ ต่อ sweep ใช้ได้ถึงประมาณ 10⁷ state หากมากกว่านั้นต้องใช้ function approximation (Phase 9 · 05 เป็นต้นไป)

## การใช้งาน (Use It)

ในปี 2026 DP เป็น baseline สำหรับตรวจความถูกต้อง และเป็น inner loop ของ planner:

| Use case | Method |
|----------|--------|
| แก้ tabular MDP ขนาดเล็กให้ได้คำตอบที่แม่นยำ | Value iteration (ง่ายกว่า) หรือ policy iteration (ใช้ outer step น้อยกว่า) |
| ตรวจสอบการเขียน Q-learning / PPO | เทียบกับ $V^{\ast}$ ที่ optimal จาก DP บน toy environment |
| Model-based RL (Phase 9 · 10) | Bellman backup บน transition model ที่เรียนรู้มา |
| Planning ใน AlphaZero / MuZero | Monte Carlo Tree Search = async Bellman backup |
| Offline RL (CQL, IQL) | Conservative Q-iteration — DP ที่มี penalty กับ action นอกการแจกแจง (OOD) |

ทุกครั้งที่มีคนพูดถึง "optimal value function" หมายถึง "fixed point ของ DP" เมื่อคุณเห็น $V^{\ast}$ หรือ $Q^{\ast}$ ในเปเปอร์ ให้นึกถึง loop นี้

## ส่งมอบงาน (Ship It)

บันทึกเป็น `outputs/skill-dp-solver.md`:

```markdown
---
name: dp-solver
description: Solve a small tabular MDP exactly via policy iteration or value iteration. Report convergence behavior.
version: 1.0.0
phase: 9
lesson: 2
tags: [rl, dynamic-programming, bellman]
---

Given an MDP with a known model, output:

1. Choice. Policy iteration vs value iteration. Reason tied to |S|, |A|, γ.
2. Initialization. V_0, starting policy. Convergence sensitivity.
3. Stopping. Sup-norm tolerance ε. Expected number of sweeps.
4. Verification. V*(s_0) computed exactly. Greedy policy extracted.
5. Use. How this baseline will be used to debug/evaluate sampling-based methods.

Refuse to run DP on state spaces > 10⁷. Refuse to claim convergence without a sup-norm check. Flag any γ ≥ 1 on an infinite-horizon task as a guarantee violation.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน value iteration บน GridWorld 4×4 ด้วย $\gamma \in \lbrace 0.9, 0.99 \rbrace$ ต้องใช้กี่ sweep กว่า $\max \lvert \Delta V \rvert < 10^{-6}$ จะเกิดขึ้น พิมพ์ $V^{\ast}$ ออกมาเป็นกริด 4×4
2. **ปานกลาง** เปรียบเทียบ policy iteration กับ value iteration บน GridWorld แบบ *stochastic* (ความน่าจะเป็นของการลื่นไถล `0.1`) นับจำนวน sweep, wall-clock time และ $V^{\ast}(0,0)$ สุดท้าย แบบไหน converge เร็วกว่าในแง่จำนวน iteration และแบบไหนเร็วกว่าในแง่ wall-clock
3. **ยาก** เขียน modified policy iteration โดยในขั้น evaluation ให้รันเพียง $k$ sweep แทนที่จะรันจน converge พล็อต error ของ $V^{\ast}(0,0)$ เทียบกับ $k$ สำหรับ $k \in \lbrace 1, 2, 5, 10, 50 \rbrace$ เส้นกราฟบอกอะไรเกี่ยวกับ tradeoff ระหว่าง evaluation และ improvement

## ศัพท์สำคัญ (Key Terms)

| Term | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Policy iteration | "อัลกอริทึม DP" | สลับระหว่าง evaluation ($V^\pi$) และ improvement (greedy $\pi$ เทียบกับ $V^\pi$) จนกว่า policy จะหยุดเปลี่ยน |
| Value iteration | "DP ที่เร็วกว่า" | ใช้ Bellman optimality backup ใน sweep เดียว และ converge ไปที่ $V^{\ast}$ แบบ geometric |
| Bellman operator | "การเรียกซ้ำ" | $(T V)(s) = \max_a \sum P (r + \gamma V(s'))$ เป็น $\gamma$-contraction ใน sup-norm |
| Contraction | "เหตุผลที่ DP converge" | Operator $T$ ใดก็ตามที่ $\lVert T x - T y \rVert \le \gamma \lVert x - y \rVert$ จะมี fixed point เพียงจุดเดียว |
| GPI | "ทุกอย่างคือ DP" | Generalized Policy Iteration: วิธีใดก็ตามที่ดัน $V$ และ $\pi$ ไปสู่ความสอดคล้องซึ่งกันและกัน |
| Synchronous update | "แบบ Jacobi" | ใช้ $V$ เก่าตลอดทั้ง sweep วิเคราะห์ทางทฤษฎีได้ชัดเจน แต่ช้ากว่า |
| In-place update | "แบบ Gauss-Seidel" | ใช้ $V$ ขณะที่กำลังอัปเดตอยู่ ในทางปฏิบัติ converge เร็วกว่า |

## อ่านเพิ่มเติม (Further Reading)

- [Sutton & Barto (2018). Ch. 4 — Dynamic Programming](http://incompleteideas.net/book/RLbook2020.pdf) — การนำเสนอ policy iteration และ value iteration แบบมาตรฐาน
- [Bertsekas (2019). Reinforcement Learning and Optimal Control](http://www.athenasc.com/rlbook_athena.html) — การอธิบายอย่างเข้มงวดของข้อโต้แย้งแบบ contraction mapping
- [Puterman (2005). Markov Decision Processes](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470316887) — modified policy iteration และการวิเคราะห์การ converge
- [Howard (1960). Dynamic Programming and Markov Processes](https://mitpress.mit.edu/9780262582300/dynamic-programming-and-markov-processes/) — เปเปอร์ต้นฉบับของ policy iteration
- [Bertsekas & Tsitsiklis (1996). Neuro-Dynamic Programming](http://www.athenasc.com/ndpbook.html) — สะพานเชื่อมจาก DP ไปสู่ approximate DP / deep RL ที่ทุกบทเรียนถัดไปใช้
