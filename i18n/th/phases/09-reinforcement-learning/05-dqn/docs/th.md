# เครือข่าย Deep Q-Networks (DQN)

> ปี 2013: Mnih เทรนโมเดล Q-learning เพียงตัวเดียวจาก raw pixels และเอาชนะ RL agent แบบคลาสสิกทุกตัวในเกม Atari เจ็ดเกม ปี 2015: ขยายเป็น 49 เกม ตีพิมพ์ใน Nature และจุดประกายยุค deep-RL DQN คือ Q-learning บวกกับเทคนิคสามอย่างที่ทำให้ function approximation เสถียร

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 3 · 03 (Backpropagation), Phase 9 · 04 (Q-learning, SARSA)
**Time:** ~75 minutes

## ปัญหา (The Problem)

Tabular Q-learning ต้องการ Q-value แยกต่างหากสำหรับทุกคู่ (state, action) กระดานหมากรุกมี state ประมาณ ~10⁴³ ตัว เฟรม Atari คือ 210×160×3 = 100,800 features Tabular RL ล่มตั้งแต่ state หลักพัน ไม่ต้องพูดถึงหลักพันล้าน

วิธีแก้เห็นได้ชัดเมื่อมองย้อนกลับไป: แทนที่ Q-table ด้วย neural network, $Q(s, a; \theta)$ แต่กว่าจะเห็นชัดแบบนั้นก็ใช้เวลาหลายทศวรรษ การใช้ function approximation แบบไร้เดียงสากับ Q-learning จะ diverge ภายใต้ "deadly triad" ซึ่งคือ function approximation + bootstrapping + off-policy learning Mnih et al. (2013, 2015) ระบุเทคนิคเชิงวิศวกรรมสามอย่างที่ทำให้การเรียนรู้เสถียร:

1. **Experience replay** ทำให้ transition ไม่มีความสัมพันธ์กัน
2. **Target network** ทำให้ bootstrap target อยู่กับที่ (freeze)
3. **Reward clipping** ทำให้ขนาดของ gradient เป็นมาตรฐาน

DQN บน Atari คือครั้งแรกที่สถาปัตยกรรมเดียวพร้อมชุด hyperparameter ชุดเดียว แก้ปัญหาการควบคุมหลายสิบอย่างจากพิกเซลดิบได้ ทุกอย่างใน "deep-RL" ที่สร้างขึ้นหลังจากนั้น — DDQN, Rainbow, Dueling, Distributional, R2D2, Agent57 — ล้วนซ้อนอยู่บนฐานสามเทคนิคนี้

## แนวคิด (The Concept)

![DQN training loop: env, replay buffer, online net, target net, Bellman TD loss](../assets/dqn.svg)

**เป้าหมาย** DQN ลด TD loss แบบหนึ่งขั้นบน neural Q-function:

```math
L(\theta) = \mathbb{E}_{(s,a,r,s') \sim D}[ (r + \gamma \max_{a'} Q(s', a'; \theta^-) - Q(s, a; \theta))^2 ]
```

$\theta$ = online network ที่อัปเดตทุก step ด้วย gradient descent $\theta^-$ = target network ที่คัดลอกจาก $\theta$ เป็นระยะ (ทุก ~10,000 step) $D$ = replay buffer ของ transition ที่ผ่านมา

**เทคนิคทั้งสาม เรียงตามความสำคัญ:**

**Experience replay** คือ ring buffer ขนาด `~10⁶` transition ในแต่ละ training step จะสุ่ม minibatch มาแบบสม่ำเสมอ วิธีนี้ตัดความสัมพันธ์เชิงเวลา (เฟรมที่ต่อกันแทบเหมือนกัน) ทำให้ network เรียนรู้จาก transition ที่ให้รางวัลหายากได้หลายครั้ง และทำให้ gradient update ที่ต่อเนื่องกันไม่สัมพันธ์กัน ถ้าไม่มีมัน TD แบบ on-policy ร่วมกับ neural net จะ diverge บน Atari

**Target network** การใช้ network เดียวกัน $Q(\cdot; \theta)$ ทั้งสองฝั่งของสมการ Bellman ทำให้ target ขยับทุกครั้งที่อัปเดต — "ไล่กัดหางตัวเอง" วิธีแก้คือเก็บ network ที่สองชื่อ $Q(\cdot; \theta^-)$ โดยให้ weights ถูกแช่แข็งไว้ ทุก $C$ step คัดลอก $\theta \to \theta^-$ วิธีนี้ทำให้ regression target นิ่งไปได้หลายพัน gradient step ต่อครั้ง Soft updates $\theta^- \leftarrow \tau \theta + (1-\tau) \theta^-$ (ที่ใช้ใน DDPG, SAC) เป็นรูปแบบที่นุ่มนวลกว่า

**Reward clipping** ขนาดของ reward ใน Atari มีตั้งแต่ 1 ถึง 1000+ การ clip ให้อยู่ในช่วง $\lbrace-1, 0, +1 \rbrace$ ช่วยไม่ให้เกมใดเกมหนึ่งครอบงำ gradient ใช้ผิดเมื่อขนาดของ reward มีความหมาย แต่ใช้ได้ดีกับ Atari ที่สนแค่เครื่องหมายของ reward

**Double DQN** Hasselt (2016) แก้ปัญหา maximization bias โดยใช้ online net *เลือก* action และใช้ target net *ประเมิน* action นั้น

```math
\text{target} = r + \gamma Q(s', \arg\max_{a'} Q(s', a'; \theta); \theta^-)
```

เปลี่ยนแทนกันได้ทันที และดีกว่าอย่างสม่ำเสมอ ควรใช้เป็นค่าเริ่มต้น

**การปรับปรุงอื่น ๆ (Rainbow, 2017):** prioritized replay (สุ่ม transition ที่มี TD-error สูงให้บ่อยขึ้น), dueling architecture (แยก $V(s)$ และ advantage head), noisy networks (การสำรวจที่เรียนรู้ได้), n-step returns, distributional Q (C51/QR-DQN), multi-step bootstrapping แต่ละอย่างเพิ่มประสิทธิภาพได้ไม่กี่เปอร์เซ็นต์ และผลที่ได้รวมกันแบบบวกไปได้คร่าว ๆ

```figure
f3-dqn-stability
```

## สร้างเอง (Build It)

โค้ดในส่วนนี้ใช้เฉพาะ stdlib ไม่ใช้ numpy — เราใช้ MLP แบบ hidden layer เดียวที่เขียนขึ้นเองบน GridWorld แบบต่อเนื่องขนาดเล็ก ทำให้ทุก training step ใช้เวลาแค่ไม่กี่ไมโครวินาที อัลกอริทึมเหมือนกับ Atari DQN ทุกประการเมื่อขยายขนาด

### ขั้นที่ 1: replay buffer

```python
class ReplayBuffer:
    def __init__(self, capacity):
        self.buf = []
        self.capacity = capacity
    def push(self, s, a, r, s_next, done):
        if len(self.buf) == self.capacity:
            self.buf.pop(0)
        self.buf.append((s, a, r, s_next, done))
    def sample(self, batch, rng):
        return rng.sample(self.buf, batch)
```

ความจุประมาณ 10⁶ สำหรับ Atari ตามที่ DQN ต้นฉบับใช้ (เก็บ 50,000 transition ก่อนเริ่มเรียนรู้) สำหรับ toy env ของเราแค่ 5,000 ก็เพียงพอ

### ขั้นที่ 2: Q-network ขนาดเล็ก (MLP เขียนเอง)

```python
class QNet:
    def __init__(self, n_in, n_hidden, n_actions, rng):
        self.W1 = [[rng.gauss(0, 0.3) for _ in range(n_in)] for _ in range(n_hidden)]
        self.b1 = [0.0] * n_hidden
        self.W2 = [[rng.gauss(0, 0.3) for _ in range(n_hidden)] for _ in range(n_actions)]
        self.b2 = [0.0] * n_actions
    def forward(self, x):
        h = [max(0.0, sum(w * xi for w, xi in zip(row, x)) + b) for row, b in zip(self.W1, self.b1)]
        q = [sum(w * hi for w, hi in zip(row, h)) + b for row, b in zip(self.W2, self.b2)]
        return q, h
```

Forward pass: linear → ReLU → linear นี่คือ network ทั้งหมด

### ขั้นที่ 3: การอัปเดต DQN

```python
def train_step(online, target, batch, gamma, lr):
    grads = zeros_like(online)
    for s, a, r, s_next, done in batch:
        q, h = online.forward(s)
        if done:
            y = r
        else:
            q_next, _ = target.forward(s_next)
            y = r + gamma * max(q_next)
        td_error = q[a] - y
        accumulate_grads(grads, online, s, h, a, td_error)
    apply_sgd(online, grads, lr / len(batch))
```

โครงสร้างเหมือน Q-learning จากบทที่ 04 แต่มีสองความต่าง: (ก) เรา backprop ผ่าน $Q(\cdot; \theta)$ ที่หาอนุพันธ์ได้ แทนการเข้าถึง table ด้วย index (ข) target ใช้ $Q(\cdot; \theta^-)$

### ขั้นที่ 4: ลูปหลัก

ในแต่ละ episode ให้เลือก action แบบ ε-greedy บน $Q(\cdot; \theta)$ ใส่ transition ลงใน buffer สุ่ม minibatch อัปเดต gradient หนึ่งครั้ง และ sync $\theta^- \leftarrow \theta$ เป็นระยะ รูปแบบโดยรวมเป็นดังนี้:

```python
for episode in range(N):
    s = env.reset()
    while not done:
        a = epsilon_greedy(online, s, epsilon)
        s_next, r, done = env.step(s, a)
        buffer.push(s, a, r, s_next, done)
        if len(buffer) >= batch:
            train_step(online, target, buffer.sample(batch), gamma, lr)
        if steps % sync_every == 0:
            target = copy(online)
        s = s_next
```

บน GridWorld ขนาดเล็กของเราที่มี state เป็น one-hot 16 มิติ agent เรียนรู้ policy ที่ใกล้เคียงที่สุดได้ในประมาณ 500 episode ส่วนบน Atari ให้ขยายเป็น 200M เฟรม และเพิ่ม CNN feature extractor

## ข้อควรระวัง (Pitfalls)

- **Deadly triad** Function approximation + off-policy + bootstrapping อาจ diverge ได้ DQN บรรเทาปัญหานี้ด้วย target net กับ replay อย่าตัดออกอย่างใดอย่างหนึ่ง
- **Exploration** ε ต้องลดลง โดยทั่วไปจาก 1.0 เป็น 0.01 ตลอด ~10% แรกของการเทรน ถ้าสำรวจในช่วงต้นไม่พอ Q-net จะลู่เข้าสู่ local basin
- **Overestimation** `max` บน Q ที่มี noise จะมี bias ไปทางค่าที่สูงเกิน ควรใช้ Double DQN ทุกครั้งเมื่อขึ้น production
- **Reward scale** ให้ clip หรือ normalize reward ขนาดของ gradient แปรผันตามขนาดของ reward
- **Replay buffer coldstart** อย่าเทรนจนกว่า buffer จะมี transition หลักพันกว่า gradient ช่วงแรกที่ใช้แค่ ~20 ตัวอย่างจะ overfit
- **ความถี่ในการ sync target** ถี่เกินไปก็เท่ากับไม่มี target net ห่างเกินไปก็ได้ target ที่ค้างเก่า Atari DQN ใช้ 10,000 env step กฎคร่าว ๆ คือ sync ทุกประมาณ 1/100 ของระยะเวลาการเทรนทั้งหมด
- **Observation preprocessing** Atari DQN ซ้อน 4 เฟรมเพื่อให้ state เป็น Markov env ใดที่มีข้อมูลความเร็ว ต้องใช้ frame-stacking หรือ recurrent state

## การใช้งาน (Use It)

ในปี 2026 DQN แทบไม่ใช่ state-of-the-art แล้ว แต่ยังคงเป็นอัลกอริทึม off-policy ที่เป็นมาตรฐานอ้างอิง:

| งาน | วิธีที่เลือกใช้ | ทำไมไม่ใช้ DQN? |
|------|------------------|--------------|
| การกระทำแบบ discrete คล้าย Atari | Rainbow DQN หรือ Muesli | เฟรมเวิร์กเดียวกัน แต่มีเทคนิคมากกว่า |
| การควบคุมแบบต่อเนื่อง | SAC / TD3 (เฟส 9 · 07) | DQN ไม่มี policy network |
| On-policy / throughput สูง | PPO (เฟส 9 · 08) | ไม่มี replay buffer ขยายขนาดได้ง่ายกว่า |
| Offline RL | CQL / IQL / Decision Transformer | Q target แบบ conservative ไม่มีปัญหา bootstrapping ระเบิด |
| Action space แบบ discrete ขนาดใหญ่ (recommender) | DQN ที่มี action embedding หรือ IMPALA | ใช้ได้ดี; รายละเอียดปลีกย่อยสำคัญ |
| LLM RL | PPO / GRPO | ทำงานระดับ sequence ไม่ใช่ระดับ step ใช้ loss ที่ต่างกัน |

บทเรียนเหล่านี้ยังคงถูกนำไปใช้ต่อ Replay และ target network ปรากฏใน SAC, TD3, DDPG, SAC-X, self-play buffer ของ AlphaZero และทุกวิธี offline RL Reward clipping ยังคงอยู่ในรูปของ advantage normalization ใน PPO สถาปัตยกรรมนี้คือพิมพ์เขียวนั่นเอง

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-dqn-trainer.md`:

```markdown
---
name: dqn-trainer
description: Produce a DQN training config (buffer, target sync, ε schedule, reward clipping) for a discrete-action RL task.
version: 1.0.0
phase: 9
lesson: 5
tags: [rl, dqn, deep-rl]
---

Given a discrete-action environment (observation shape, action count, horizon, reward scale), output:

1. Network. Architecture (MLP / CNN / Transformer), feature dim, depth.
2. Replay buffer. Capacity, minibatch size, warmup size.
3. Target network. Sync strategy (hard every C steps or soft τ).
4. Exploration. ε start / end / schedule length.
5. Loss. Huber vs MSE, gradient clip value, reward clipping rule.
6. Double DQN. On by default unless explicit reason to disable.

Refuse to ship a DQN with no target network, no replay buffer, or ε held at 1. Refuse continuous-action tasks (route to SAC / TD3). Flag any reward range > 10× per-step mean as needing clipping or scale normalization.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` พล็อตกราฟ return ต่อ episode ต้องใช้กี่ episode ค่าเฉลี่ยสะสมจึงจะเกิน -10?
2. **ปานกลาง.** ปิด target network (ใช้ online net ทั้งสองฝั่งของ Bellman target) วัดความไม่เสถียรของการเทรน return สั่นหรือ diverge หรือไม่?
3. **ยาก.** เพิ่ม Double DQN: ใช้ online net เลือก `argmax a'` และใช้ target net ประเมิน เปรียบเทียบ bias ของ `Q(s_0, best_a)` เทียบกับ $V^{\ast}(s_0)$ จริง หลัง 1,000 episode ทั้งแบบมีและไม่มี Double DQN บน GridWorld ที่มี reward มี noise

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| DQN | "Deep Q-learning" | Q-learning ที่ใช้ neural Q-function, replay buffer และ target network |
| Experience replay | "Transition ที่สลับลำดับ" | Ring buffer ที่สุ่มตัวอย่างแบบสม่ำเสมอในทุก gradient step ทำให้ข้อมูลไม่สัมพันธ์กัน |
| Target network | "Bootstrap ที่แช่แข็ง" | สำเนา Q ที่คัดลอกเป็นระยะ ใช้ใน Bellman target ช่วยให้การเทรนเสถียร |
| Deadly triad | "ทำไม RL ถึง diverge" | Function approximation + bootstrapping + off-policy ไม่มีการันตีการลู่เข้า |
| Double DQN | "วิธีแก้ maximization bias" | Online net เลือก action target net ประเมินค่า |
| Dueling DQN | "หัว V และ A" | แยก Q = V + A - mean(A) ได้ output เดิม แต่การไหลของ gradient ดีกว่า |
| Rainbow | "รวมทุกเทคนิค" | DDQN + PER + dueling + n-step + noisy + distributional รวมกันในตัวเดียว |
| PER | "Replay แบบมีลำดับความสำคัญ" | สุ่ม transition โดยให้น้ำหนักตามขนาดของ TD-error |

## อ่านเพิ่มเติม (Further Reading)

- [Mnih et al. (2013). Playing Atari with Deep Reinforcement Learning](https://arxiv.org/abs/1312.5602) — บทความ workshop ของ NeurIPS ปี 2013 ที่จุดประกาย deep RL
- [Mnih et al. (2015). Human-level control through deep reinforcement learning](https://www.nature.com/articles/nature14236) — บทความ Nature ที่เสนอ DQN 49 เกม
- [Hasselt, Guez, Silver (2016). Deep Reinforcement Learning with Double Q-learning](https://arxiv.org/abs/1509.06461) — DDQN
- [Wang et al. (2016). Dueling Network Architectures](https://arxiv.org/abs/1511.06581) — dueling DQN
- [Hessel et al. (2018). Rainbow: Combining Improvements in Deep RL](https://arxiv.org/abs/1710.02298) — บทความที่รวมเทคนิคต่าง ๆ เข้าด้วยกัน
- [Sutton & Barto (2018). Ch. 9 — On-policy Prediction with Approximation](http://incompleteideas.net/book/RLbook2020.pdf) — ตำราที่อธิบาย "deadly triad" (function approximation + bootstrapping + off-policy) ซึ่ง target network และ replay buffer ของ DQN ถูกออกแบบมาเพื่อควบคุม
- [CleanRL DQN implementation](https://docs.cleanrl.dev/rl-algorithms/dqn/) — implementation DQN ไฟล์เดียวที่ใช้ในการทดลอง ablation อ่านคู่กับเวอร์ชันตั้งแต่ศูนย์ของบทเรียนนี้จะดี
