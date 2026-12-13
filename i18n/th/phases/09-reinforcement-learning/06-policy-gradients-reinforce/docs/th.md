# Policy Gradient — REINFORCE ตั้งแต่ศูนย์ (Policy Gradient — REINFORCE from Scratch)

> เลิกประมาณค่า value แล้วกำหนดพารามิเตอร์ให้ policy โดยตรง คำนวณ gradient ของ expected return แล้วก้าวขึ้นเนิน Williams (1992) เขียนทั้งหมดนี้ไว้ในทฤษฎีบทเดียว นี่คือเหตุผลที่ PPO, GRPO และ RL loop ของ LLM ทุกตัวถึงเกิดขึ้นมาได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 3 · 03 (Backpropagation), Phase 9 · 03 (Monte Carlo), Phase 9 · 04 (TD Learning)
**Time:** ~75 minutes

## ปัญหา (The Problem)

Q-learning และ DQN กำหนดพารามิเตอร์ให้ฟังก์ชัน *value* คุณเลือก action ด้วย `argmax Q` วิธีนี้ใช้ได้ดีกับ action แบบ discrete และ state แบบ discrete แต่จะใช้ไม่ได้เมื่อ action เป็นแบบ continuous (จะทำ `argmax` บน torque 10 มิติอย่างไร) หรือเมื่อคุณต้องการ policy แบบ stochastic (`argmax` เป็น deterministic โดยโครงสร้าง)

Policy gradient กำหนดพารามิเตอร์ให้ *policy* แทน $\pi_\theta(a \mid s)$ คือ neural network ที่ให้ output เป็นการแจกแจงของ action คุณสุ่มตัวอย่างจากมันเพื่อลงมือทำ คำนวณ gradient ของ expected return เทียบกับ $\theta$ แล้วก้าวขึ้นเนิน ไม่มี `argmax` ไม่มี Bellman recursion มีเพียง gradient ascent บน $J(\theta) = \mathbb E_{\pi_\theta}[G]$

ทฤษฎีบท REINFORCE (Williams 1992) บอกว่า gradient นี้คำนวณได้: $\nabla J(\theta) = \mathbb E_\pi[ G \cdot \nabla_\theta \log \pi_\theta(a \mid s) ]$ รัน episode หนึ่งรอบ คำนวณ return คูณด้วย $\nabla \log \pi_\theta(a \mid s)$ ในทุกขั้น หาค่าเฉลี่ย แล้วทำ gradient ascent เท่านี้ก็เสร็จ

อัลกอริทึม LLM-RL ทุกตัวในปี 2026 ไม่ว่าจะเป็น PPO, DPO หรือ GRPO ล้วนเป็นการปรับปรุงจาก REINFORCE การเข้าใจมันจนคล่องมือคือสิ่งที่ต้องมีก่อนเรียนส่วนที่เหลือของ phase นี้ รวมถึง Phase 10 · 07 (การเขียน RLHF) และ Phase 10 · 08 (DPO)

## แนวคิด (The Concept)

![Policy gradient: softmax policy, log-π gradient, return-weighted update](../assets/policy-gradient.svg)

**ทฤษฎีบท policy gradient** สำหรับ policy ใดๆ $\pi_\theta$ ที่กำหนดพารามิเตอร์ด้วย $\theta$:

```math
\nabla J(\theta) = \mathbb{E}_{\tau \sim \pi_\theta}[ \sum_{t=0}^{T} G_t \cdot \nabla_\theta \log \pi_\theta(a_t \mid s_t) ]
```

โดยที่ $G_t = \sum_{k=t}^{T} \gamma^{k-t} r_{k+1}$ คือ discounted return จากขั้นที่ $t$ ค่าคาดหวังนี้คิดจาก trajectory ทั้งเส้น $\tau$ ที่สุ่มจาก $\pi_\theta$

**การพิสูจน์สั้นมาก** หาอนุพันธ์ของ $J(\theta) = \sum_\tau P(\tau; \theta) G(\tau)$ ภายใต้ค่าคาดหวัง ใช้ $\nabla P(\tau; \theta) = P(\tau; \theta) \nabla \log P(\tau; \theta)$ (log-derivative trick) แยกตัวประกอบ $\log P(\tau; \theta) = \sum \log \pi_\theta(a_t \mid s_t) + \text{environment terms that do not depend on } \theta$ พจน์ของ environment จะหายไป พีชคณิตสองบรรทัดก็ได้ทฤษฎีบทนี้

**เทคนิคลด variance** REINFORCE แบบดั้งเดิมมี variance สูงมาก return มี noise, $\nabla \log \pi$ มี noise และผลคูณของทั้งสองยิ่งมี noise มาก วิธีแก้มาตรฐานมีสองอย่าง:

1. **การลบ baseline** แทน $G_t$ ด้วย $G_t - b(s_t)$ สำหรับ baseline $b(s_t)$ ใดๆ ที่ไม่ขึ้นกับ $a_t$ ไม่เกิด bias เพราะ $\mathbb{E}[b(s_t) \cdot \nabla \log \pi(a_t \mid s_t)] = 0$ ตัวเลือกทั่วไป: $b(s_t) = \hat{V}(s_t)$ ที่เรียนรู้โดย critic → actor-critic (บทที่ 07)
2. **Reward-to-go** แทน $\sum_t G_t \cdot \nabla \log \pi_\theta(a_t \mid s_t)$ ด้วย $\sum_t G_t^{\text{from } t} \cdot \nabla \log \pi_\theta(a_t \mid s_t)$ สำหรับ action หนึ่งๆ มีเพียง return ในอนาคตเท่านั้นที่เกี่ยวข้อง ส่วน reward ในอดีตมีแต่ noise ที่ค่าเฉลี่ยเป็นศูนย์

เมื่อรวมกันจะได้:

```math
\nabla J \approx (1/N) \sum_{i=1}^{N} \sum_{t=0}^{T_i} [ G_t^{(i)} - \hat{V}(s_t^{(i)}) ] \cdot \nabla_\theta \log \pi_\theta(a_t^{(i)} \mid s_t^{(i)})
```

ซึ่งคือ REINFORCE ที่มี baseline เป็นต้นแบบโดยตรงของ A2C (บทที่ 07) และ PPO (บทที่ 08)

**การกำหนดพารามิเตอร์ policy แบบ softmax** สำหรับ action แบบ discrete ตัวเลือกมาตรฐานคือ:

```math
\pi_\theta(a \mid s) = \exp(f_\theta(s, a)) / \sum_{a'} \exp(f_\theta(s, a'))
```

โดยที่ $f_\theta$ คือ neural network ใดๆ ที่ให้ output เป็นคะแนนต่อ action หนึ่งๆ gradient มีรูปแบบที่เรียบง่าย:

```math
\nabla_\theta \log \pi_\theta(a \mid s) = \nabla_\theta f_\theta(s, a) - \sum_{a'} \pi_\theta(a' \mid s) \nabla_\theta f_\theta(s, a')
```

กล่าวคือ คะแนนของ action ที่เลือก ลบด้วยค่าคาดหวังของคะแนนภายใต้ policy

**Gaussian policy สำหรับ action แบบ continuous** $\pi_\theta(a \mid s) = N(\mu_\theta(s), \sigma_\theta(s))$ $\nabla \log N(a; \mu, \sigma)$ มีรูปแบบ closed form ซึ่งเป็นทั้งหมดที่ SAC ใน Phase 9 · 07 ต้องใช้

```figure
policy-gradient-landscape
```

## เขียนเอง (Build It)

### ขั้นที่ 1: softmax policy network

```python
def policy_logits(theta, state_features):
    return [dot(theta[a], state_features) for a in range(N_ACTIONS)]

def softmax(logits):
    m = max(logits)
    exps = [exp(l - m) for l in logits]
    Z = sum(exps)
    return [e / Z for e in exps]
```

ใช้ linear policy (หนึ่ง weight vector ต่อหนึ่ง action) สำหรับ env แบบ tabular ส่วน Atari ให้เปลี่ยนเป็น CNN และคง softmax head ไว้

### ขั้นที่ 2: การสุ่มตัวอย่างและ log-probability

```python
def sample_action(probs, rng):
    x = rng.random()
    cum = 0
    for a, p in enumerate(probs):
        cum += p
        if x <= cum:
            return a
    return len(probs) - 1

def log_prob(probs, a):
    return log(probs[a] + 1e-12)
```

### ขั้นที่ 3: rollout พร้อมเก็บ log-prob

```python
def rollout(theta, env, rng, gamma):
    trajectory = []
    s = env.reset()
    while not done:
        logits = policy_logits(theta, s)
        probs = softmax(logits)
        a = sample_action(probs, rng)
        s_next, r, done = env.step(s, a)
        trajectory.append((s, a, r, probs))
        s = s_next
    return trajectory
```

### ขั้นที่ 4: การอัปเดต REINFORCE

```python
def reinforce_step(theta, trajectory, gamma, lr, baseline=0.0):
    returns = compute_returns(trajectory, gamma)
    for (s, a, _, probs), G in zip(trajectory, returns):
        advantage = G - baseline
        grad_log_pi_a = [-p for p in probs]
        grad_log_pi_a[a] += 1.0
        for i in range(N_ACTIONS):
            for j in range(len(s)):
                theta[i][j] += lr * advantage * grad_log_pi_a[i] * s[j]
```

Gradient $\nabla \log \pi(a \mid s) = e_a - \pi(\cdot \mid s)$ (onehot ของ $a$ ลบด้วยความน่าจะเป็น) คือหัวใจของ softmax policy gradient จำให้ขึ้นใจ

### ขั้นที่ 5: baseline

ค่าเฉลี่ยเคลื่อนที่ของ $G$ ในช่วง episode ล่าสุดก็ลด variance ได้มากพอให้ GridWorld ขนาด 4×4 ทำงานได้ โดยใช้ประมาณ 500 episode จึงจะ converge ถ้าอัปเกรด baseline เป็น $\hat{V}(s)$ ที่เรียนรู้ได้ คุณจะได้ actor-critic

## ข้อควรระวัง (Pitfalls)

- **Gradient ระเบิด** Return อาจมีค่าสูงมาก ให้ normalize $G$ เป็น `~N(0, 1)` ทั่วทั้ง batch ก่อนคูณด้วย $\nabla \log \pi$ เสมอ
- **Entropy collapse** Policy converge ไปที่ action ที่เกือบ deterministic เร็วเกินไป หยุดสำรวจ และติดอยู่กับที่ วิธีแก้: เพิ่ม entropy bonus $\beta \cdot H(\pi(\cdot \mid s))$ เข้าไปใน objective
- **Variance สูง** REINFORCE แบบดั้งเดิมต้องใช้หลายพัน episode วิธีแก้มาตรฐานคือ critic baseline (บทที่ 07) หรือ trust region ของ TRPO/PPO (บทที่ 08)
- **ใช้ sample ไม่คุ้ม** On-policy หมายความว่าคุณต้องทิ้งทุก transition หลังอัปเดตหนึ่งครั้ง การแก้ off-policy ด้วย importance sampling ช่วยนำข้อมูลกลับมาใช้ได้ แต่ต้องแลกกับ variance ที่สูงขึ้น (ratio ของ PPO คือน้ำหนัก IS ที่ถูก clip)
- **Gradient แบบ non-stationary** Gradient เดียวกันจาก 100 episode ก่อนหน้าใช้ $\pi$ ที่เก่าแล้ว วิธีแบบ on-policy จึงอัปเดตทุกๆ ไม่กี่ rollout
- **Credit assignment** ถ้าไม่ใช้ reward-to-go reward ในอดีตจะเพิ่ม noise ให้ใช้ reward-to-go เสมอ

## นำไปใช้ (Use It)

ในปี 2026 แทบไม่มีใครรัน REINFORCE ตรงๆ แล้ว แต่สูตร gradient ของมันอยู่ในทุกที่:

| กรณีใช้งาน | วิธีที่พัฒนาต่อยอด |
|----------|---------------|
| Continuous control | PPO / SAC ที่ใช้ Gaussian policy |
| LLM RLHF | PPO ที่มี KL penalty ทำงานบน policy ระดับ token |
| LLM reasoning (DeepSeek) | GRPO — REINFORCE ที่ใช้ baseline แบบ group-relative และไม่มี critic |
| Multi-agent | REINFORCE ที่ใช้ centralized critic (MADDPG, COMA) |
| หุ่นยนต์ที่ใช้ action แบบ discrete | A2C, A3C, PPO |
| กรณีที่มีเฉพาะ preference | DPO — REINFORCE ที่เขียนใหม่เป็น loss แบบ preference-likelihood ไม่ต้องสุ่มตัวอย่าง |

เมื่อคุณเห็น `loss = -advantage * log_prob` ใน training script ปี 2026 นั่นคือ REINFORCE ที่มี baseline งานวิจัยทั้งฉบับ (DPO, GRPO, RLOO) ก็เป็นเพียงเทคนิคลด variance ที่ต่อยอดจากบรรทัดเดียวนี้

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-policy-gradient-trainer.md`:

```markdown
---
name: policy-gradient-trainer
description: Produce a REINFORCE / actor-critic / PPO training config for a given task and diagnose variance issues.
version: 1.0.0
phase: 9
lesson: 6
tags: [rl, policy-gradient, reinforce]
---

Given an environment (discrete / continuous actions, horizon, reward stats), output:

1. Policy head. Softmax (discrete) or Gaussian (continuous) with parameter counts.
2. Baseline. None (vanilla), running mean, learned `V̂(s)`, or A2C critic.
3. Variance controls. Reward-to-go on by default, return normalization, gradient clip value.
4. Entropy bonus. Coefficient β and decay schedule.
5. Batch size. Episodes per update; on-policy data freshness contract.

Refuse REINFORCE-no-baseline on horizons > 500 steps. Refuse continuous-action control with a softmax head. Flag any run with `β = 0` and observed policy entropy < 0.1 as entropy-collapsed.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เขียน REINFORCE บน GridWorld ขนาด 4×4 ด้วย linear softmax policy เทรน 1,000 episode โดยไม่ใช้ baseline พลอต learning curve และวัด variance (std ของ return)
2. **ปานกลาง** เพิ่ม baseline แบบค่าเฉลี่ยเคลื่อนที่ แล้วเทรนอีกครั้ง เปรียบเทียบประสิทธิภาพการใช้ sample และ variance กับรอบที่ไม่มี baseline baseline ช่วยลดจำนวนขั้นที่ใช้จนถึง converge ได้เท่าไร
3. **ยาก** เพิ่ม entropy bonus $\beta \cdot H(\pi)$ ลองกวาดค่า $\beta \in \lbrace 0, 0.01, 0.1, 1.0 \rbrace$ พลอต return สุดท้ายและ entropy ของ policy จุดที่เหมาะสมที่สุดของงานนี้อยู่ตรงไหน

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริงๆ |
|------|-----------------|-----------------------|
| Policy gradient | "เทรน policy โดยตรง" | $\nabla J(\theta) = \mathbb{E}[G \cdot \nabla \log \pi_\theta(a \mid s)]$ ซึ่งได้มาจาก log-derivative trick |
| REINFORCE | "อัลกอริทึม PG ดั้งเดิม" | Williams (1992) เป็น Monte Carlo return คูณกับ gradient ของ log-policy |
| Log-derivative trick | "Score function estimator" | $\nabla P(\tau;\theta) = P(\tau;\theta) \cdot \nabla \log P(\tau;\theta)$ ทำให้ gradient ของค่าคาดหวังคำนวณได้จริง |
| Baseline | "การลด variance" | $b(s)$ ใดๆ ที่ลบออกจาก $G$ ไม่เกิด bias เพราะ $\mathbb{E}[b \cdot \nabla \log \pi] = 0$ |
| Reward-to-go | "นับเฉพาะ return ในอนาคต" | $G_t^{\text{from } t}$ แทน $G_0$ แบบเต็ม ถูกต้องและมี variance ต่ำกว่า |
| Entropy bonus | "กระตุ้นการสำรวจ" | พจน์ $+\beta \cdot H(\pi(\cdot \mid s))$ ช่วยไม่ให้ policy collapse |
| On-policy | "เทรนจากสิ่งที่เพิ่งเห็น" | ค่าคาดหวังของ gradient คิดเทียบกับ policy ปัจจุบัน จึงนำข้อมูลเก่ามาใช้ซ้ำโดยตรงไม่ได้ |
| Advantage | "ดีกว่าค่าเฉลี่ยแค่ไหน" | $A(s, a) = G(s, a) - V(s)$ คือปริมาณที่มีเครื่องหมาย ซึ่ง REINFORCE ที่มี baseline นำไปคูณ |

## อ่านเพิ่มเติม (Further Reading)

- [Williams (1992). Simple Statistical Gradient-Following Algorithms for Connectionist Reinforcement Learning](https://link.springer.com/article/10.1007/BF00992696) — เปเปอร์ REINFORCE ต้นฉบับ
- [Sutton et al. (2000). Policy Gradient Methods for Reinforcement Learning with Function Approximation](https://papers.nips.cc/paper_files/paper/1999/hash/464d828b85b0bed98e80ade0a5c43b0f-Abstract.html) — ทฤษฎีบท policy gradient ฉบับสมัยใหม่ที่ใช้ร่วมกับ function approximation
- [Sutton & Barto (2018). Ch. 13 — Policy Gradient Methods](http://incompleteideas.net/book/RLbook2020.pdf) — การอธิบายแบบตำราเรียน
- [OpenAI Spinning Up — VPG / REINFORCE](https://spinningup.openai.com/en/latest/algorithms/vpg.html) — คำอธิบายที่ชัดเจนเชิงการสอน พร้อมโค้ด PyTorch
- [Peters & Schaal (2008). Reinforcement Learning of Motor Skills with Policy Gradients](https://homes.cs.washington.edu/~todorov/courses/amath579/reading/PolicyGradient.pdf) — การลด variance และมุมมองแบบ natural-gradient ที่เชื่อม REINFORCE เข้ากับตระกูล trust region (TRPO, PPO)
