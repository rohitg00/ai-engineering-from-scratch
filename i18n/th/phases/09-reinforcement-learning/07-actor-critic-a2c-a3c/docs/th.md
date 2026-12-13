# Actor-Critic — A2C และ A3C (Actor-Critic — A2C and A3C)

> REINFORCE มี noise สูง เพิ่ม critic ที่เรียนรู้ $\hat{V}(s)$ แล้วลบออกจาก return คุณจะได้ advantage ที่มี expectation เท่าเดิมแต่ variance ต่ำกว่ามาก นี่คือ actor-critic A2C รันแบบ synchronous ส่วน A3C รันข้ามหลาย thread ทั้งสองเป็น mental model พื้นฐานของทุกวิธี deep-RL สมัยใหม่

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 9 · 04 (TD Learning), Phase 9 · 06 (REINFORCE)
**Time:** ~75 minutes

## ปัญหา (The Problem)

REINFORCE แบบพื้นฐานใช้งานได้ แต่ variance แย่มาก Monte Carlo return $G_t$ อาจแกว่งได้เกิน 10 เท่าระหว่าง episode การคูณ noise นี้ด้วย $\nabla \log \pi$ แล้วเฉลี่ยจะได้ gradient estimator ที่ต้องใช้หลายพัน episode กว่าจะขยับ policy ได้ระยะเท่ากับที่ทำได้ด้วย DQN update จำนวนน้อยกว่ามาก

Variance เกิดจากการใช้ raw return หากลบ baseline $b(s_t)$ ออก ซึ่งเป็นฟังก์ชันของ state ใดก็ได้ รวมถึง value ที่เรียนรู้มา expectation จะไม่เปลี่ยนและ variance ก็ลดลง baseline ที่ดีที่สุดและคำนวณได้จริงคือ $\hat{V}(s_t)$ ตอนนี้ปริมาณที่คูณกับ $\nabla \log \pi$ คือ *advantage*:

```math
A(s, a) = G - \hat{V}(s)
```

Action จะดีเมื่อให้ return สูงกว่าค่าเฉลี่ย และแย่เมื่อต่ำกว่า REINFORCE ที่มี critic ที่เรียนรู้ได้คือ *actor-critic* critic ให้ actor มีครูที่ variance ต่ำ นี่คือรากฐานของทุก deep-policy method หลังปี 2015 (A2C, A3C, PPO, SAC, IMPALA)

## แนวคิด (The Concept)

![Actor-critic: policy net plus value net, TD residual as advantage](../assets/actor-critic.svg)

**สองเครือข่าย loss ร่วมกัน:**

- **Actor** $\pi_\theta(a \mid s)$: policy ใช้สุ่ม action ตอนทำงาน และเทรนด้วย policy gradient
- **Critic** $V_\phi(s)$: ประมาณ return ที่คาดหวังจาก state และถูกเทรนเพื่อลด $(V_\phi(s) - \text{target})^2$

**The advantage** มีสองรูปแบบมาตรฐาน:

- *MC advantage:* $A_t = G_t - V_\phi(s_t)$ unbiased แต่ variance สูงกว่า
- *TD advantage:* $A_t = r_{t+1} + \gamma V_\phi(s_{t+1}) - V_\phi(s_t)$ biased (ใช้ $V_\phi$) แต่ variance ต่ำกว่ามาก เรียกอีกอย่างว่า *TD residual* $\delta_t$

**n-step advantage** เป็นการประนีประนอมระหว่างสองแบบ:

```math
A_t^{(n)} = r_{t+1} + \gamma r_{t+2} + \ldots + \gamma^{n-1} r_{t+n} + \gamma^n V_\phi(s_{t+n}) - V_\phi(s_t)
```

$n = 1$ คือ TD ล้วน ส่วน $n = \infty$ คือ MC implementation ส่วนใหญ่ใช้ $n = 5$ สำหรับ Atari และ $n = 2048$ สำหรับ PPO บน MuJoCo

**Generalized Advantage Estimation (GAE)** Schulman และคณะ (2016) เสนอค่าเฉลี่ยแบบถ่วงน้ำหนักเชิงทวีคูณเหนือ n-step advantage ทั้งหมด:

```math
A_t^{\text{GAE}} = \sum_{l=0}^{\infty} (\gamma \lambda)^l \delta_{t+l}
```

โดยที่ $\lambda \in [0, 1]$ $\lambda = 0$ คือ TD (variance ต่ำ bias สูง) $\lambda = 1$ คือ MC (variance สูง unbiased) $\lambda = 0.95$ เป็นค่าเริ่มต้นของปี 2026 ปรับจนกว่าตัวปรับ bias/variance จะอยู่ในจุดที่คุณต้องการ

**A2C: synchronous advantage actor-critic** เก็บ $T$ step จาก $N$ environment ที่รันขนานกัน คำนวณ advantage ของแต่ละ step อัปเดต actor และ critic บน batch รวม แล้วทำซ้ำ เป็นพี่น้องของ A3C ที่เรียบง่ายและ scale ได้ดีกว่า

**A3C: asynchronous advantage actor-critic** Mnih และคณะ (2016) สร้าง worker thread จำนวน $N$ ตัว แต่ละตัวรัน env ของตัวเอง worker คำนวณ gradient ในเครื่องจาก rollout ของตัวเองแล้วส่งเข้า parameter server ที่ใช้ร่วมกันแบบ asynchronous ไม่ต้องใช้ replay buffer เพราะ worker แต่ละตัวได้ trajectory ต่างกันจึงลด correlation เอง A3C พิสูจน์ว่าการเทรนบน CPU ในขนาดใหญ่ทำได้ ในปี 2026 A2C บน GPU (batch ของ env ขนาน) เป็นที่นิยมกว่า เพราะ GPU ต้องการ batch ขนาดใหญ่

**The combined loss**

```math
L(\theta, \phi) = -\mathbb{E}[ A_t \cdot \log \pi_\theta(a_t \mid s_t) ] + c_v \cdot \mathbb{E}[(V_\phi(s_t) - G_t)^2] - c_e \cdot \mathbb{E}[H(\pi_\theta(\cdot \mid s_t))]
```

มีสามส่วน: policy-gradient loss, value regression และ entropy bonus `c_v ~ 0.5` และ `c_e ~ 0.01` เป็นค่าตั้งต้นมาตรฐาน

```figure
actor-critic
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: critic

Linear critic $V_\phi(s) = w \cdot \text{features}(s)$ อัปเดตด้วย MSE:

```python
def critic_update(w, x, target, lr):
    v_hat = dot(w, x)
    err = target - v_hat
    for j in range(len(w)):
        w[j] += lr * err * x[j]
    return v_hat
```

บน tabular env critic จะ converge ภายในไม่กี่ร้อย episode สำหรับ Atari ให้แทนที่ linear critic ด้วย shared CNN trunk และ value head

### ขั้นที่ 2: n-step advantage

กำหนด rollout ความยาว $T$ และ bootstrapped final $V(s_T)$:

```python
def compute_advantages(rewards, values, gamma=0.99, lam=0.95, last_value=0.0):
    advantages = [0.0] * len(rewards)
    gae = 0.0
    for t in reversed(range(len(rewards))):
        next_v = values[t + 1] if t + 1 < len(values) else last_value
        delta = rewards[t] + gamma * next_v - values[t]
        gae = delta + gamma * lam * gae
        advantages[t] = gae
    returns = [a + v for a, v in zip(advantages, values)]
    return advantages, returns
```

`returns` คือ target ของ critic ส่วน `advantages` คือตัวที่คูณกับ $\nabla \log \pi$

### ขั้นที่ 3: combined update

```python
for step_i, (x, a, _r, probs) in enumerate(traj):
    adv = advantages[step_i]
    target_v = returns[step_i]

    # critic
    critic_update(w, x, target_v, lr_v)

    # actor
    for i in range(N_ACTIONS):
        grad_logpi = (1.0 if i == a else 0.0) - probs[i]
        for j in range(N_FEAT):
            theta[i][j] += lr_a * adv * grad_logpi * x[j]
```

เป็น on-policy หนึ่ง rollout ต่อหนึ่ง update และใช้ learning rate แยกกันสำหรับ actor กับ critic

### ขั้นที่ 4: การขนาน (A3C กับ A2C)

- **A3C:** สร้าง thread จำนวน $N$ ตัว แต่ละตัวรัน env และ forward pass ของตัวเอง เป็นระยะๆ ส่ง gradient update ไปยัง master ที่ใช้ร่วมกัน master ไม่มี lock race condition ยอมรับได้ เพราะมันแค่เพิ่ม noise
- **A2C:** รัน instance ของ env จำนวน $N$ ใน process เดียว รวม observation เป็น batch `[N, obs_dim]` เดียว ทำ forward pass และ backward pass แบบ batch GPU ใช้งานได้เต็มที่ขึ้น ผลลัพธ์กำหนดค่าได้แน่นอน และเข้าใจง่ายกว่า นี่คือค่าเริ่มต้นในปี 2026

โค้ดตัวอย่างของเราเป็น single-thread เพื่อความชัดเจน การเขียนใหม่ให้เป็น A2C แบบ batch ใช้เพียงสามบรรทัดของ numpy

## ข้อควรระวัง (Pitfalls)

- **Critic bias ก่อน actor gradient** ถ้า critic เป็น random baseline ของมันจะไม่ให้ข้อมูลอะไร และคุณกำลังเทรนบน noise ล้วนๆ ให้ warm up critic สักสองสามร้อย step ก่อนเปิด policy gradient หรือใช้ learning rate ของ actor ที่ช้าลง
- **Advantage normalization** normalize advantage ให้มี mean เป็นศูนย์และ std เท่ากับหนึ่งต่อ batch ซึ่งช่วยให้การเทรนเสถียรขึ้นมากโดยแทบไม่มีต้นทุน
- **Shared trunk** สำหรับ input เป็นรูปภาพ ให้ actor และ critic ใช้ feature extractor ร่วมกันและแยก head ฟีเจอร์ที่ใช้ร่วมกันจะได้ประโยชน์จากทั้งสอง loss โดยไม่ต้องจ่ายเพิ่ม
- **On-policy contract** A2C ใช้ข้อมูลแค่สำหรับ update เดียว ถ้าใช้มากกว่านั้น gradient จะ bias (การแก้ไขด้วย importance sampling คือสิ่งที่ PPO เพิ่มเข้ามา)
- **Entropy collapse** หากไม่มี $c_e > 0$ policy จะเกือบ deterministic ภายในไม่กี่ร้อย update และหยุดสำรวจ
- **Reward scale** ขนาดของ advantage ขึ้นกับสเกลของ reward ให้ normalize reward (เช่น หารด้วย running std) เพื่อให้ขนาด gradient คงที่ข้ามงานต่างๆ

## การใช้งาน (Use It)

A2C/A3C แทบไม่ใช่ตัวเลือกสุดท้ายในปี 2026 แต่เป็นสถาปัตยกรรมที่วิธีหลังๆ ทั้งหมดพัฒนาต่อยอดมา:

| Method | ความสัมพันธ์กับ A2C |
|--------|----------------|
| PPO | A2C + clipped importance ratio สำหรับ update หลาย epoch |
| IMPALA | A3C + V-trace off-policy correction |
| SAC (Phase 9 · 07) | A2C แบบ off-policy ที่ใช้ soft-value critic (บทเรียนถัดไป) |
| GRPO (Phase 9 · 12) | A2C ที่ไม่มี critic ใช้ group-relative advantage |
| DPO | A2C ที่ยุบเป็น preference-ranking loss ไม่มีการ sampling |
| AlphaStar / OpenAI Five | A2C ที่เพิ่ม league training และ imitation pre-training |

ถ้าเจอคำว่า "advantage" ในงานวิจัยปี 2026 ให้นึกถึง actor-critic

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-actor-critic-trainer.md`:

```markdown
---
name: actor-critic-trainer
description: Produce an A2C / A3C / GAE configuration for a given environment, with advantage estimation and loss weights specified.
version: 1.0.0
phase: 9
lesson: 7
tags: [rl, actor-critic, gae]
---

Given an environment and compute budget, output:

1. Parallelism. A2C (GPU batched) vs A3C (CPU async) and the number of workers.
2. Rollout length T. Steps per env per update.
3. Advantage estimator. n-step or GAE(λ); specify λ.
4. Loss weights. `c_v` (value), `c_e` (entropy), gradient clip.
5. Learning rates. Actor and critic (separate if using).

Refuse single-worker A2C on environments with horizon > 1000 (too on-policy, too slow). Refuse to ship without advantage normalization. Flag any run with `c_e = 0` and observed entropy < 0.1 as entropy-collapsed.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เทรน actor-critic ที่ใช้ MC advantage $(G_t - V(s_t))$ บน 4×4 GridWorld เปรียบเทียบ sample efficiency กับ REINFORCE ที่ใช้ running-mean baseline จากบทที่ 06
2. **ปานกลาง** เปลี่ยนไปใช้ TD-residual advantage $(r + \gamma V(s') - V(s))$ วัด variance ของ advantage batch ลดลงเท่าไร
3. **ยาก** เขียน GAE(λ) ทดลองค่า $\lambda \in \lbrace 0, 0.5, 0.9, 0.95, 1.0 \rbrace$ หลายค่า พล็อต final return เทียบกับ sample efficiency จุดที่สมดุลระหว่าง bias/variance สำหรับงานนี้อยู่ที่ไหน

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|-----------------------|
| Actor | "The policy net" | $\pi_\theta(a \mid s)$ อัปเดตด้วย policy gradient |
| Critic | "The value net" | $V_\phi(s)$ อัปเดตด้วย MSE regression ไปยัง return / TD target |
| Advantage | "How much better than average" | $A(s, a) = Q(s, a) - V(s)$ หรือ estimator ของมัน ตัวคูณของ $\nabla \log \pi$ |
| TD residual | "δ" | $\delta_t = r + \gamma V(s') - V(s)$ one-step advantage estimate |
| GAE | "The interpolation knob" | ผลรวมถ่วงน้ำหนักเชิงทวีคูณของ n-step advantage กำหนดพารามิเตอร์ด้วย $\lambda$ |
| A2C | "Synchronous actor-critic" | Batch ข้าม env ทำ gradient step หนึ่งครั้งต่อ rollout |
| A3C | "Async actor-critic" | Worker thread ส่ง gradient ไปยัง param server ที่ใช้ร่วมกัน เป็นเปเปอร์ต้นฉบับ พบน้อยลงในปี 2026 |
| Bootstrap | "Use V at the horizon" | ตัด rollout แล้วเพิ่ม $\gamma^n V(s_{t+n})$ เพื่อปิดผลรวม |

## อ่านเพิ่มเติม (Further Reading)

- [Mnih et al. (2016). Asynchronous Methods for Deep Reinforcement Learning](https://arxiv.org/abs/1602.01783) — A3C เปเปอร์ต้นฉบับของ async actor-critic
- [Schulman et al. (2016). High-Dimensional Continuous Control Using Generalized Advantage Estimation](https://arxiv.org/abs/1506.02438) — GAE
- [Sutton & Barto (2018). Ch. 13 — Actor-Critic Methods](http://incompleteideas.net/book/RLbook2020.pdf) — รากฐาน ควรอ่านคู่กับ Ch. 9 เรื่อง function approximation เมื่อ critic เป็นนิวรอลเน็ต
- [Espeholt et al. (2018). IMPALA](https://arxiv.org/abs/1802.01561) — distributed actor-critic ที่ scale ได้ พร้อม V-trace off-policy correction
- [OpenAI Baselines / Stable-Baselines3](https://stable-baselines3.readthedocs.io/) — การ implement A2C/PPO ระดับ production ที่น่าอ่าน
- [Konda & Tsitsiklis (2000). Actor-Critic Algorithms](https://papers.nips.cc/paper/1786-actor-critic-algorithms) — ผลลัพธ์ด้าน convergence พื้นฐานของการแยก actor-critic เป็นสองช่วงเวลา (two-timescale)
