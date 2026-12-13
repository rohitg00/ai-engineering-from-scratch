# Monte Carlo Methods — การเรียนรู้จากเอพิโซดที่สมบูรณ์ (Monte Carlo Methods — Learning from Complete Episodes)

> Dynamic programming ต้องใช้โมเดล ส่วน Monte Carlo ไม่ต้องการอะไรเลยนอกจากเอพิโซด รันโพลิซี สังเกต return แล้วหาค่าเฉลี่ย นี่คือไอเดียที่เรียบง่ายที่สุดใน RL และเป็นตัวปลดล็อกทุกอย่างที่ตามมาหลังจากนี้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 9 · 01 (MDPs), Phase 9 · 02 (Dynamic Programming)
**Time:** ~75 minutes

## ปัญหา (The Problem)

Dynamic programming สวยงามทางคณิตศาสตร์ แต่มันสมมติว่าคุณสามารถ query $P(s' \mid s, a)$ สำหรับทุก state และ action ได้ ซึ่งแทบไม่มีอะไรในโลกจริงทำงานแบบนั้น หุ่นยนต์ไม่สามารถคำนวณการกระจายของพิกเซลกล้องหลังจากแรงบิดของข้อต่อได้ด้วยการวิเคราะห์ อัลกอริทึมการตั้งราคาไม่สามารถ integrate ปฏิกิริยาของลูกค้าทุกแบบที่เป็นไปได้ LLM ก็ไม่สามารถไล่นับ continuation ทั้งหมดที่เป็นไปได้หลังจาก token หนึ่งได้

คุณต้องการวิธีที่ต้องการแค่ความสามารถในการ *sample* จาก environment รันโพลิซี ได้ trajectory `s_0, a_0, r_1, s_1, a_1, r_2, …, s_T` แล้วใช้มันประมาณค่า value นั่นคือ Monte Carlo

การเปลี่ยนจาก DP มาเป็น MC สำคัญมากในเชิงปรัชญา เราย้ายจาก *โมเดลที่รู้แล้ว + backup แบบแม่นยำ* ไปสู่ *rollout ที่ sample มา + return ที่หาค่าเฉลี่ย* ความแปรปรวนเพิ่มขึ้นมาก แต่ขอบเขตการใช้งานขยายออกอย่างมหาศาล อัลกอริทึม RL ทุกตัวหลังบทเรียนนี้ ไม่ว่าจะเป็น TD, Q-learning, REINFORCE, PPO หรือ GRPO ล้วนเป็น Monte Carlo estimator ในแก่นแท้ บางครั้งมี bootstrapping ซ้อนอยู่ด้านบน

## แนวคิด (The Concept)

![Monte Carlo: rollout, compute returns, average; first-visit vs every-visit](../assets/monte-carlo.svg)

**แนวคิดหลักในหนึ่งบรรทัด:** $V^\pi(s) = \mathbb E_\pi[G_t \mid s_t = s] \approx (1/N) \sum_i G^{(i)}(s)$ โดยที่ $G^{(i)}(s)$ คือ return ที่สังเกตได้หลังจากการเยี่ยมชม $s$ ภายใต้โพลิซี $\pi$

**First-visit vs every-visit MC** เมื่อกำหนดเอพิโซดที่เยี่ยมชม state $s$ หลายครั้ง first-visit MC จะนับเฉพาะ return จากการเยี่ยมชมครั้งแรก ส่วน every-visit MC นับทุกการเยี่ยมชม First-visit MC เป็น unbiased ส่วน every-visit MC อาจมี bias เล็กน้อยหลังจากจำนวนเอพิโซดจำกัด เพราะมันหาค่าเฉลี่ยของ return จำนวนสุ่มในแต่ละเอพิโซด และจำนวนนั้นอาจมีความสัมพันธ์กับ return ได้ แต่ทั้งสองวิธีจะ converge ไปยัง $V^\pi(s)$ เมื่อจำนวนการเยี่ยมชมไปถึงอนันต์ First-visit วิเคราะห์ได้ง่ายกว่า (iid samples) ส่วน every-visit ใช้ข้อมูลมากกว่าต่อเอพิโซด และโดยทั่วไปจะ converge เร็วกว่าในทางปฏิบัติ

**Incremental mean** แทนที่จะเก็บ return ทั้งหมด ให้อัปเดตค่าเฉลี่ยสะสม:

```math
V_n(s) = V_{n-1}(s) + (1/n) [G_n - V_{n-1}(s)]
```

จัดรูปใหม่: $V_{\text{new}} = V_{\text{old}} + \alpha \cdot (\text{target} - V_{\text{old}})$ โดยมี $\alpha = 1/n$ เมื่อแทนที่ $1/n$ ด้วย step-size คงที่ $\alpha \in (0, 1)$ คุณจะได้ estimator แบบ non-stationary MC ที่ติดตามการเปลี่ยนแปลงใน $\pi$ การขยับนี้คือการก้าวกระโดดทั้งหมดจาก MC ไปสู่ TD และไปสู่อัลกอริทึม RL สมัยใหม่ทุกตัว

**การสำรวจกลายเป็นปัญหาแล้ว** DP เข้าถึงทุก state ด้วยการไล่นับ ส่วน MC เห็นเฉพาะ state ที่โพลิซีเยี่ยมชมเท่านั้น ถ้า $\pi$ เป็นแบบ deterministic บางส่วนของ state space จะไม่ถูก sample เลย และค่าประมาณ value ของมันจะค้างอยู่ที่ศูนย์ตลอดไป มีสามวิธีแก้ เรียงตามลำดับประวัติศาสตร์:

1. **Exploring starts** เริ่มแต่ละเอพิโซดจากคู่ (s, a) ที่สุ่มมา วิธีนี้รับประกันการครอบคลุม แต่ไม่สมจริงในทางปฏิบัติ (คุณไม่สามารถ "reset" หุ่นยนต์ไปยัง state ใดก็ได้ตามต้องการ)
2. **ε-greedy** เลือก action แบบ greedy เทียบกับ Q ปัจจุบัน แต่ด้วยความน่าจะเป็น $\epsilon$ จะเลือก action แบบสุ่ม คู่ state-action ทั้งหมดจะถูก sample ในที่สุดเมื่อเข้าสู่ limit
3. **Off-policy MC** เก็บข้อมูลภายใต้ behavior policy $\mu$ แล้วเรียนรู้เกี่ยวกับ target policy $\pi$ ผ่าน importance sampling มี variance สูง แต่เป็นสะพานเชื่อมไปสู่วิธีแบบ replay buffer อย่าง DQN

**Monte Carlo Control** ประเมิน → ปรับปรุง → ประเมิน เหมือน policy iteration แต่การประเมินใช้การ sample

1. รัน $\pi$ ได้เอพิโซดหนึ่ง
2. อัปเดต $Q(s, a)$ จาก return ที่สังเกตได้
3. ทำให้ $\pi$ เป็น ε-greedy เทียบกับ $Q$
4. ทำซ้ำ

Converge ไปยัง $Q^{\ast}$ และ $\pi^{\ast}$ ด้วยความน่าจะเป็น 1 ภายใต้เงื่อนไขที่ไม่เข้มงวดนัก (ทุกคู่ถูกเยี่ยมชมจำนวนอนันต์ครั้ง $\alpha$ เป็นไปตาม Robbins-Monro)

```figure
epsilon-greedy
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: rollout → รายการของ (s, a, r)

```python
def rollout(env, policy, max_steps=200):
    trajectory = []
    s = env.reset()
    for _ in range(max_steps):
        a = policy(s)
        s_next, r, done = env.step(s, a)
        trajectory.append((s, a, r))
        s = s_next
        if done:
            break
    return trajectory
```

ไม่มีโมเดล มีเพียง `env.reset()` และ `env.step(s, a)` อินเทอร์เฟซเหมือน gym environment แต่ตัดให้เหลือเพียงส่วนที่จำเป็น

### ขั้นที่ 2: คำนวณ return (reverse sweep)

```python
def returns_from(trajectory, gamma):
    returns = []
    G = 0.0
    for _, _, r in reversed(trajectory):
        G = r + gamma * G
        returns.append(G)
    return list(reversed(returns))
```

วนผ่านครั้งเดียว $O(T)$ ความสัมพันธ์เวียนกลับ $G_t = r_{t+1} + \gamma G_{t+1}$ ช่วยหลีกเลี่ยงการรวมซ้ำ

### ขั้นที่ 3: การประเมินด้วย first-visit MC

```python
def mc_policy_evaluation(env, policy, episodes, gamma=0.99):
    V = defaultdict(float)
    counts = defaultdict(int)
    for _ in range(episodes):
        trajectory = rollout(env, policy)
        returns = returns_from(trajectory, gamma)
        seen = set()
        for t, ((s, _, _), G) in enumerate(zip(trajectory, returns)):
            if s in seen:
                continue
            seen.add(s)
            counts[s] += 1
            V[s] += (G - V[s]) / counts[s]
    return V
```

งานทั้งหมดทำในสามบรรทัด: ทำเครื่องหมายว่า state ถูกเห็นแล้วในการเยี่ยมชมครั้งแรก เพิ่มตัวนับ แล้วอัปเดตค่าเฉลี่ยสะสม

### ขั้นที่ 4: ε-greedy MC control (on-policy)

```python
def mc_control(env, episodes, gamma=0.99, epsilon=0.1):
    Q = defaultdict(lambda: {a: 0.0 for a in ACTIONS})
    counts = defaultdict(lambda: {a: 0 for a in ACTIONS})

    def policy(s):
        if random() < epsilon:
            return choice(ACTIONS)
        return max(Q[s], key=Q[s].get)

    for _ in range(episodes):
        trajectory = rollout(env, policy)
        returns = returns_from(trajectory, gamma)
        seen = set()
        for (s, a, _), G in zip(trajectory, returns):
            if (s, a) in seen:
                continue
            seen.add((s, a))
            counts[s][a] += 1
            Q[s][a] += (G - Q[s][a]) / counts[s][a]
    return Q, policy
```

### ขั้นที่ 5: เปรียบเทียบกับมาตรฐาน DP

ค่าประมาณ MC ของ $V^\pi$ ของคุณควรตรงกับผลลัพธ์ DP จาก Lesson 02 เมื่อจำนวนเอพิโซด → ∞ ในทางปฏิบัติ การรัน 50,000 เอพิโซดบน 4×4 GridWorld จะได้ค่าที่อยู่ภายใน `~0.1` ของคำตอบจาก DP

## จุดที่ควรระวัง (Pitfalls)

- **เอพิโซดไม่สิ้นสุด** MC ต้องการให้เอพิโซด *จบ* ถ้าโพลิซีของคุณวนลูปได้ไม่สิ้นสุด ให้กำหนดขีดจำกัด `max_steps` และถือว่าการถึงขีดจำกัดเป็นความล้มเหลวโดยนัย GridWorld ที่ใช้โพลิซีสุ่มมักจะหมดเวลาเป็นประจำ ซึ่งเป็นเรื่องปกติ เพียงแค่ต้องแน่ใจว่านับมันอย่างถูกต้อง
- **ความแปรปรวน** MC ใช้ return เต็ม ในเอพิโซดที่ยาว ความแปรปรวนจะสูงมาก รางวัลที่โชคร้ายเพียงครั้งเดียวตอนท้ายเอพิโซดจะเลื่อน $V(s_0)$ ไปเท่ากับจำนวนนั้น วิธี TD (Lesson 04) ลดปัญหานี้ด้วย bootstrapping
- **การครอบคลุม state** Greedy MC บน Q ที่เริ่มต้นใหม่และมีค่าเท่ากันจะลองเพียง action เดียวเท่านั้น คุณ *ต้อง* สำรวจ (ε-greedy, exploring starts, UCB)
- **โพลิซีที่ไม่คงที่** ถ้า $\pi$ เปลี่ยนไป (เช่นใน MC control) return เก่าจะมาจากโพลิซีอีกตัวหนึ่ง Constant-α MC จัดการเรื่องนี้ได้ ส่วน sample-average MC จัดการไม่ได้
- **Off-policy importance sampling** น้ำหนัก $\pi(a \mid s)/\mu(a \mid s)$ จะคูณกันตลอด trajectory ความแปรปรวนจะระเบิดตามความยาว horizon ควบคุมได้ด้วย per-decision weighted IS หรือเปลี่ยนไปใช้ TD

## การใช้งาน (Use It)

บทบาทของ Monte Carlo methods ในปี 2026:

| กรณีการใช้งาน | ทำไมใช้ MC |
|----------|--------|
| เกมที่ horizon สั้น (blackjack, poker) | เอพิโซดจบตามธรรมชาติ return สะอาด |
| การประเมินแบบ offline ของโพลิซีที่บันทึกไว้ | หาค่าเฉลี่ยของ discounted return จาก trajectory ที่เก็บไว้ |
| Monte Carlo Tree Search (AlphaZero) | MC rollout จากใบของ tree นำทางการเลือก |
| การประเมิน LLM RL | คำนวณค่า reward เฉลี่ยจาก completion ที่ sample มา สำหรับโพลิซีที่กำหนด |
| การประมาณ baseline ใน PPO | เป้าหมาย advantage $A_t = G_t - V(s_t)$ ใช้ MC $G_t$ |
| การสอน RL | อัลกอริทึมที่เรียบง่ายที่สุดที่ทำงานได้จริง ตัด bootstrapping ออกเพื่อเห็นแก่นแท้ |

Deep-RL algorithm สมัยใหม่ (PPO, SAC) ทำการเชื่อมระหว่าง MC บริสุทธิ์ (full return) และ TD บริสุทธิ์ (one-step bootstrap) ผ่าน $n$-step return หรือ GAE ทั้งสองปลายเป็นอินสแตนซ์ของ estimator ตัวเดียวกัน

## นำไปใช้งาน (Ship It)

บันทึกเป็น `outputs/skill-mc-evaluator.md`:

```markdown
---
name: mc-evaluator
description: Evaluate a policy via Monte Carlo rollouts and produce a convergence report with DP-comparison if available.
version: 1.0.0
phase: 9
lesson: 3
tags: [rl, monte-carlo, evaluation]
---

Given an environment (episodic, with reset+step API) and a policy, output:

1. Method. First-visit vs every-visit MC. Reason.
2. Episode budget. Target number, variance diagnostic, expected standard error.
3. Exploration plan. ε schedule (if needed) or exploring starts.
4. Gold-standard comparison. DP-optimal V* if tabular; otherwise a bound from a Q-learning / PPO baseline.
5. Termination check. Max-step cap, timeouts, handling of non-terminating trajectories.

Refuse to run MC on non-episodic tasks without a finite horizon cap. Refuse to report V^π estimates from fewer than 100 episodes per state for tabular tasks. Flag any policy with zero-variance actions as an exploration risk.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เขียนการประเมินด้วย first-visit MC ของโพลิซีสุ่มแบบ uniform บน 4×4 GridWorld รัน 10,000 เอพิโซด พล็อต $V(0,0)$ เป็นฟังก์ชันของจำนวนเอพิโซด เทียบกับคำตอบจาก DP
2. **ปานกลาง** เขียน ε-greedy MC control ด้วย $\epsilon \in \lbrace 0.01, 0.1, 0.3 \rbrace$ เปรียบเทียบ return เฉลี่ยหลังจาก 20,000 เอพิโซด กราฟหน้าตาเป็นอย่างไร bias-variance tradeoff อยู่ตรงไหน
3. **ยาก** เขียน *off-policy* MC ด้วย importance sampling: เก็บข้อมูลภายใต้โพลิซีสุ่มแบบ uniform $\mu$ ประมาณ $V^\pi$ สำหรับโพลิซีที่ optimal แบบ deterministic $\pi$ เปรียบเทียบ plain IS กับ per-decision IS กับ weighted IS ตัวไหนมี variance ต่ำที่สุด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Monte Carlo | "การสุ่มตัวอย่าง" | ประมาณค่าคาดหวังโดยหาค่าเฉลี่ยจาก iid samples ที่มาจากการแจกแจง |
| Return $G_t$ | "รางวัลในอนาคต" | ผลรวมของ reward ที่ discount แล้ว ตั้งแต่ step $t$ จนถึงจบเอพิโซด: $\sum_{k\ge 0} \gamma^k r_{t+k+1}$ |
| First-visit MC | "นับแต่ละ state ครั้งเดียว" | มีเพียงการเยี่ยมชมครั้งแรกในเอพิโซดเท่านั้นที่มีส่วนต่อการประมาณ value |
| Every-visit MC | "ใช้ทุกการเยี่ยมชม" | ทุกการเยี่ยมชมมีส่วนร่วม มี bias เล็กน้อยสำหรับตัวอย่างจำกัด converge ในลิมิต และใช้ sample ได้มีประสิทธิภาพกว่า |
| ε-greedy | "noise สำหรับการสำรวจ" | เลือก greedy action ด้วยความน่าจะเป็น $1-\epsilon$ เลือก random action ด้วยความน่าจะเป็น $\epsilon$ |
| Importance sampling | "การแก้ไขการ sample จากการแจกแจงที่ผิด" | ถ่วงน้ำหนัก return ด้วยผลคูณของ $\pi(a \mid s)/\mu(a \mid s)$ เพื่อประมาณ $V^\pi$ จากข้อมูล $\mu$ |
| On-policy | "เรียนรู้จากข้อมูลของตัวเอง" | Target policy = behavior policy ได้แก่ MC แบบพื้นฐาน PPO SARSA |
| Off-policy | "เรียนรู้จากข้อมูลของคนอื่น" | Target policy ≠ behavior policy ได้แก่ importance-sampled MC Q-learning DQN |

## อ่านเพิ่มเติม (Further Reading)

- [Sutton & Barto (2018). Ch. 5 — Monte Carlo Methods](http://incompleteideas.net/book/RLbook2020.pdf) — ตำราอ้างอิงหลัก
- [Singh & Sutton (1996). Reinforcement Learning with Replacing Eligibility Traces](https://link.springer.com/article/10.1007/BF00114726) — การวิเคราะห์ first-visit vs every-visit
- [Precup, Sutton, Singh (2000). Eligibility Traces for Off-Policy Policy Evaluation](http://incompleteideas.net/papers/PSS-00.pdf) — off-policy MC และการควบคุม variance
- [Mahmood et al. (2014). Weighted Importance Sampling for Off-Policy Learning](https://arxiv.org/abs/1404.6362) — estimator IS แบบ variance ต่ำสมัยใหม่
- [Tesauro (1995). TD-Gammon, A Self-Teaching Backgammon Program](https://dl.acm.org/doi/10.1145/203330.203343) — การสาธิตเชิงประจักษ์ขนาดใหญ่ครั้งแรกที่ self-play แบบ MC/TD converge ไปสู่การเล่นระดับ superhuman เป็นต้นแบบเชิงแนวคิดของทุกบทเรียนในครึ่งหลังของเฟสนี้
