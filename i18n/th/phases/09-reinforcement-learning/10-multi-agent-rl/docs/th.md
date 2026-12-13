# RL แบบหลายเอเจนต์ (Multi-Agent RL)

> RL แบบเอเจนต์เดียวตั้งสมมติฐานว่าสภาพแวดล้อมคงที่ เมื่อมีผู้เรียนรู้สองตัวขึ้นไปอยู่ในโลกเดียวกัน สมมติฐานนี้จะพังลง เพราะแต่ละเอเจนต์เป็นส่วนหนึ่งของสภาพแวดล้อมของอีกฝ่าย และทั้งสองฝ่ายกำลังเปลี่ยนแปลงไปพร้อมกัน Multi-agent RL คือชุดเทคนิคที่ทำให้การเรียนรู้ลู่เข้าหาคำตอบได้ เมื่อสมมติฐาน Markov ไม่เป็นจริงอีกต่อไป

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 9 · 04 (Q-learning), Phase 9 · 06 (REINFORCE), Phase 9 · 07 (Actor-Critic)
**Time:** ~45 minutes

## ปัญหา (The Problem)

หุ่นยนต์ที่เรียนรู้การเดินหาทางในห้องเป็นปัญหา RL แบบเอเจนต์เดียว ทีมฟุตบอลไม่ใช่ AlphaStar ที่เล่นกับคู่ต่อสู้ใน StarCraft ก็ไม่ใช่ ตลาดของเอเจนต์ที่ประมูลราคาก็ไม่ใช่ รถสองคันที่เจรจากันที่สี่แยกที่ไม่มีไฟจราจรก็ไม่ใช่ ปัญหาในโลกจริงที่มีหลายฝ่ายต่อหลายฝ่ายก็ไม่ใช่เช่นกัน

ในทุกการตั้งค่าแบบหลายเอเจนต์ เมื่อมองจากมุมของเอเจนต์ใดก็ตาม เอเจนต์อื่น *คือ* ส่วนหนึ่งของสภาพแวดล้อม เมื่อพวกมันเรียนรู้และเปลี่ยนพฤติกรรม สภาพแวดล้อมจะกลายเป็น non-stationary คุณสมบัติ Markov ("สถานะถัดไปขึ้นอยู่กับเฉพาะสถานะปัจจุบันและ action ของฉัน") ถูกละเมิด เพราะสถานะถัดไปยังขึ้นอยู่กับสิ่งที่เอเจนต์อื่นเลือกด้วย และ policy ของพวกมันเป็นเป้าหมายที่เคลื่อนที่อยู่ตลอดเวลา

สิ่งนี้ทำลายการพิสูจน์การลู่เข้าแบบ tabular (การรับประกันของ Q-learning ตั้งอยู่บนสมมติฐานว่าสภาพแวดล้อมคงที่) และยังทำลาย deep RL แบบธรรมดาด้วย เอเจนต์จะไล่ล่ากันเป็นวงวนและไม่มีวันลู่เข้าหา policy ที่เสถียร คุณจึงต้องใช้เทคนิคเฉพาะของหลายเอเจนต์ เช่น centralized training / decentralized execution, counterfactual baseline, league play และ self-play

การประยุกต์ใช้ในปี 2026: ฝูงหุ่นยนต์ การจัดเส้นทางจราจร กองรถยนต์ขับเคลื่อนอัตโนมัติ market simulator ระบบ LLM หลายเอเจนต์ (Phase 16) และเกมใดก็ตามที่มีผู้เล่นที่ฉลาดมากกว่าหนึ่งคน

## แนวคิด (The Concept)

![Four MARL regimes: indep, centralized critic, self-play, league](../assets/marl.svg)

**รูปแบบทางคณิตศาสตร์: Markov Game** เป็นการขยายจาก MDP ประกอบด้วย states $S$, joint action $a = (a_1, \ldots, a_n)$, transition $P(s' \mid s, a)$ และ reward ของแต่ละเอเจนต์ $R_i(s, a, s')$ แต่ละเอเจนต์ $i$ เพิ่ม return ของตัวเองให้สูงสุดภายใต้ policy ของตัวเอง $\pi_i$ ถ้า reward เหมือนกันทุกตัว จะเป็น **fully cooperative** ถ้าเป็น zero-sum จะเป็น **adversarial** ถ้าเป็นแบบผสม จะเป็น **general-sum**

**ความท้าทายหลัก:**

- **Non-stationarity.** $P(s' \mid s, a_i)$ จากมุมมองของเอเจนต์ $i$ ขึ้นอยู่กับ $\pi_{-i}$ ซึ่งกำลังเปลี่ยนแปลงอยู่
- **Credit assignment.** เมื่อใช้ reward ร่วมกัน เอเจนต์ตัวใดเป็นผู้ก่อให้เกิดผลลัพธ์นั้น?
- **Exploration coordination.** เอเจนต์ต้องสำรวจกลยุทธ์ที่เสริมกัน ไม่ใช่สำรวจ state เดียวกันซ้ำซ้อน
- **Scalability.** joint action space เพิ่มขึ้นแบบเอ็กซ์โปเนนเชียลตาม $n$
- **Partial observability.** แต่ละเอเจนต์เห็นเฉพาะ observation ของตัวเอง ส่วน global state ถูกซ่อนอยู่

**รูปแบบหลักสี่แบบ:**

**1. Independent Q-learning / independent PPO (IQL, IPPO).** แต่ละเอเจนต์เรียนรู้ Q หรือ policy ของตัวเอง โดยถือว่าเอเจนต์อื่นเป็นส่วนหนึ่งของสภาพแวดล้อม วิธีนี้เรียบง่ายและบางครั้งก็ใช้ได้ผล (โดยเฉพาะเมื่อ experience replay ทำหน้าที่เป็นเทคนิคการจำลองพฤติกรรมเอเจนต์ที่ช่วยให้การเรียนรู้ราบรื่นขึ้น) การรับประกันการลู่เข้าเชิงทฤษฎี: ไม่มี ในทางปฏิบัติ: ใช้ได้ดีกับงานที่เชื่อมโยงกันหลวม ๆ แต่ใช้ไม่ได้ดีกับงานที่เชื่อมโยงกันแน่นหนา

**2. Centralized training, decentralized execution (CTDE).** เป็นพาราไดม์สมัยใหม่ที่ใช้กันมากที่สุด แต่ละเอเจนต์มี *policy* ของตัวเอง $\pi_i$ ที่ขึ้นกับ observation ในเครื่อง $o_i$ ซึ่งเป็น decentralized execution ปกติตอนใช้งานจริง ส่วนระหว่าง *การเทรน* centralized critic $Q(s, a_1, \ldots, a_n)$ จะรับ global state เต็มรูปแบบและ joint action ตัวอย่างได้แก่:
- **MADDPG** (Lowe et al. 2017): DDPG ที่มี centralized critic ต่อเอเจนต์หนึ่งตัว
- **COMA** (Foerster et al. 2017): counterfactual baseline ถามว่า "reward ของฉันจะเป็นอย่างไรถ้าฉันเลือก action $a'$ แทน?" เพื่อแยกให้เห็นว่าฉันมีส่วนร่วมเท่าไร
- **MAPPO** / **IPPO** ที่ใช้ shared critic (Yu et al. 2022): PPO ที่มี value function แบบรวมศูนย์ เป็นแนวทางหลักของ cooperative MARL ในปี 2026
- **QMIX** (Rashid et al. 2018): value decomposition $Q_{\text{tot}}(s, a) = f(Q_1(s, a_1), \ldots, Q_n(s, a_n))$ พร้อม monotonic mixing

**3. Self-play.** สำเนาสองชุดของเอเจนต์เดียวกันเล่นกัน คู่ต่อสู้ของฉันคือ policy ของฉันเองจาก snapshot ในอดีต ตัวอย่างได้แก่ AlphaGo / AlphaZero / MuZero และ OpenAI Five วิธีนี้ทำงานได้ดีที่สุดในเกม zero-sum เพราะสัญญาณการเทรนมีความสมมาตร

**4. League play.** เป็นการขยาย self-play ไปสู่สภาพแวดล้อมแบบ general-sum / adversarial โดยเก็บประชากรของ policy ทั้งในอดีตและปัจจุบันไว้ สุ่มคู่ต่อสู้จากลีก แล้วเทรนเทียบกับพวกมัน และเพิ่ม exploiters (เชี่ยวชาญในการเอาชนะตัวที่ดีที่สุดในปัจจุบัน) และ main exploiters (เชี่ยวชาญในการเอาชนะ exploiters) ตัวอย่างคือ AlphaStar (StarCraft II) วิธีนี้จำเป็นเมื่อเกมมีวงจรกลยุทธ์แบบ "กรรไกร-หิน-กระดาษ"

**Communication.** ให้เอเจนต์ส่ง message ที่เรียนรู้มาแล้ว $m_i$ ถึงกันได้ วิธีนี้ใช้ได้ผลในการตั้งค่าแบบร่วมมือ Foerster et al. (2016) แสดงให้เห็นว่าการสื่อสารระหว่างเอเจนต์ที่หาอนุพันธ์ได้สามารถเทรนแบบ end-to-end ได้ ระบบหลายเอเจนต์ที่ใช้ LLM ในปัจจุบัน (Phase 16) โดยพื้นฐานแล้วสื่อสารกันด้วยภาษาธรรมชาติ

```figure
f3-marl-orbit
```

## ลงมือสร้าง (Build It)

บทเรียนนี้ใช้ GridWorld ขนาด 6×6 ที่มีเอเจนต์ร่วมมือสองตัว ทั้งสองเริ่มจากมุมตรงข้ามกันและต้องไปถึงเป้าหมายร่วม reward ร่วมกันคือ `-1` ต่อก้าวในขณะที่เอเจนต์ใดตัวหนึ่งยังเคลื่อนที่อยู่ และ `+10` เมื่อทั้งสองตัวไปถึงแล้ว ดู `code/main.py`

### ขั้นที่ 1: env หลายเอเจนต์

```python
class CoopGridWorld:
    def __init__(self):
        self.size = 6
        self.goal = (5, 5)

    def reset(self):
        return ((0, 0), (5, 0))  # two agents

    def step(self, state, actions):
        a1, a2 = state
        new1 = move(a1, actions[0])
        new2 = move(a2, actions[1])
        done = (new1 == self.goal) and (new2 == self.goal)
        reward = 10.0 if done else -1.0
        return (new1, new2), reward, done
```

*joint* action space คือ `|A|² = 16` ส่วน global state คือตำแหน่งของทั้งสองเอเจนต์

### ขั้นที่ 2: Q-learning แบบอิสระ

แต่ละเอเจนต์รัน Q-table ของตัวเอง โดยใช้ joint state เป็นคีย์ ในแต่ละก้าว ทั้งสองตัวเลือก action แบบ ε-greedy เก็บ joint transition แล้วแต่ละตัวอัปเดต Q ของตัวเองด้วย reward ร่วม

```python
def independent_q(env, episodes, alpha, gamma, epsilon):
    Q1, Q2 = defaultdict(default_q), defaultdict(default_q)
    for _ in range(episodes):
        s = env.reset()
        done = False
        while not done:
            a1 = epsilon_greedy(Q1, s, epsilon)
            a2 = epsilon_greedy(Q2, s, epsilon)
            s_next, r, done = env.step(s, (a1, a2))
            if done:
                Q1[s][a1] += alpha * (r - Q1[s][a1])
                Q2[s][a2] += alpha * (r - Q2[s][a2])
                break
            target1 = r + gamma * max(Q1[s_next].values())
            target2 = r + gamma * max(Q2[s_next].values())
            Q1[s][a1] += alpha * (target1 - Q1[s][a1])
            Q2[s][a2] += alpha * (target2 - Q2[s][a2])
            s = s_next
```

วิธีนี้ใช้ได้กับงานนี้เพราะ reward มีความหนาแน่นและสอดคล้องกัน แต่จะใช้ไม่ได้กับงานที่เชื่อมโยงกันแน่นหนา (เช่น เมื่อเอเจนต์ตัวหนึ่งต้อง *รอ* อีกตัว)

### ขั้นที่ 3: Q แบบรวมศูนย์พร้อมการอัปเดตค่าที่แยกส่วน

ใช้ Q เดียวบน joint action $Q(s, a_1, a_2)$ อัปเดตจาก reward ร่วม ตอน execution ให้กระจายการทำงานโดยการ marginalize: $\pi_i(s) = \arg\max_{a_i} \max_{a_{-i}} Q(s, a_1, a_2)$ วิธีนี้แลกพื้นที่ joint action ที่เพิ่มแบบเอ็กซ์โปเนนเชียลกับมุมมองระดับโลกที่ *ถูกต้อง*

### ขั้นที่ 4: self-play แบบง่าย (เอเจนต์ 2 ตัวแบบปรปักษ์)

เอเจนต์เดียวกันแต่สองบทบาท เทรนเอเจนต์ A กับเอเจนต์ B หลังจาก $K$ episode ให้คัดลอกน้ำหนักของ A ไปยัง B การเทรนแบบสมมาตรทำให้ความก้าวหน้าสม่ำเสมอ นี่คือสูตรของ AlphaZero ในขนาดย่อ

## จุดที่ควรระวัง (Pitfalls)

- **Non-stationary replay.** Experience replay กับเอเจนต์อิสระให้ผลแย่กว่าแบบเอเจนต์เดียว เพราะ transition เก่าถูกสร้างขึ้นโดยคู่ต่อสู้ที่ล้าสมัยแล้ว วิธีแก้: relabel หรือถ่วงน้ำหนักตามความใหม่
- **Credit assignment ambiguity.** reward ร่วมหลัง episode ที่ยาวนั้นไม่มีวิธีชัดเจนในการบอกว่าเอเจนต์ใดมีส่วนร่วม วิธีแก้: counterfactual baseline (COMA) หรือ reward shaping ต่อเอเจนต์
- **Policy drift / chasing.** best response ของแต่ละเอเจนต์เปลี่ยนไปทุกครั้งที่อีกฝ่ายอัปเดต วิธีแก้: centralized critic, learning rate ที่ช้าลง หรือ freeze ทีละตัว
- **Reward hacking via coordination.** เอเจนต์ค้นพบ exploit แบบประสานงานที่ผู้ออกแบบไม่ได้คาดไว้ เช่น เอเจนต์ประมูลลู่เข้าหาการประมูลศูนย์บาท วิธีแก้: ออกแบบ reward อย่างระมัดระวัง และกำหนดข้อจำกัดด้านพฤติกรรม
- **Exploration redundancy.** เอเจนต์ทั้งสองสำรวจคู่ state-action เดียวกัน วิธีแก้: entropy bonus ต่อเอเจนต์ หรือ role-conditioning
- **League cycles.** self-play ล้วน ๆ อาจติดอยู่ในวงจรการครองความได้เปรียบ วิธีแก้: league play ที่มีคู่ต่อสู้หลากหลาย
- **Sample explosion.** `n` เอเจนต์ × state space × joint action ใช้ function approximation เพื่อประมาณค่า และใช้ factored action space (output head ของ policy หนึ่งอันต่อเอเจนต์)

## การนำไปใช้ (Use It)

แผนที่การประยุกต์ใช้ MARL ในปี 2026:

| โดเมน | วิธีการ | หมายเหตุ |
|--------|--------|-------|
| การนำทางและการจัดการวัตถุแบบร่วมมือ | MAPPO / QMIX | CTDE; shared critic กับ decentralized actors |
| เกมสองผู้เล่น (หมากรุก, โกะ, โป๊กเกอร์) | Self-play ด้วย MCTS (AlphaZero) | Zero-sum; การเทรนแบบสมมาตร |
| เกมหลายผู้เล่นที่ซับซ้อน (Dota, StarCraft) | League play + imitation pretraining | OpenAI Five, AlphaStar |
| กองรถยนต์ขับเคลื่อนอัตโนมัติ | CTDE MAPPO / PPO พร้อม attention | Partial obs; ขนาดทีมที่เปลี่ยนแปลงได้ |
| ตลาดประมูล | Game-theoretic equilibrium + RL | Mean-field RL เมื่อ `n` → ∞ |
| ระบบ LLM หลายเอเจนต์ (Phase 16) | การสื่อสารด้วยภาษาธรรมชาติ + role conditioning | RL loop ที่ชั้นการวางแผนของเอเจนต์ |

ในปี 2026 พื้นที่ที่เติบโตเร็วที่สุดของ MARL คือระบบที่ใช้ LLM: ฝูงเอเจนต์ภาษาที่เจรจา โต้แย้ง และสร้างซอฟต์แวร์ RL ปรากฏในรูปของ preference optimization บนผลลัพธ์ระดับ *trajectory* ไม่ใช่ระดับ token (Phase 16 · 03)

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-marl-architect.md`:

```markdown
---
name: marl-architect
description: Pick the right multi-agent RL regime (IPPO, CTDE, self-play, league) for a given task.
version: 1.0.0
phase: 9
lesson: 10
tags: [rl, multi-agent, marl, self-play]
---

Given a task with `n` agents, output:

1. Regime classification. Cooperative / adversarial / general-sum. Justify.
2. Algorithm. IPPO / MAPPO / QMIX / self-play / league. Reason tied to coupling tightness and reward structure.
3. Information access. Centralized training (what global info goes to the critic)? Decentralized execution?
4. Credit assignment. Counterfactual baseline, value decomposition, or reward shaping.
5. Exploration plan. Per-agent entropy, population-based training, or league.

Refuse independent Q-learning on tightly-coupled cooperative tasks. Refuse to recommend self-play for general-sum with cycle risks. Flag any MARL pipeline without a fixed-opponent eval (cherry-picked self-play numbers are common).
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เทรน independent Q-learning บน GridWorld แบบร่วมมือ 2 เอเจนต์ ต้องใช้กี่ episode จนกว่า mean return จะมากกว่า 0? พล็อต learning curve ของ joint
2. **ปานกลาง.** เพิ่มงานแบบ "coordination": เป้าหมายจะถูกนับก็ต่อเมื่อทั้งสองเอเจนต์เหยียบลงไปพร้อมกันในเทิร์นเดียวกัน Independent Q ยังลู่เข้าอยู่หรือไม่? อะไรพังลง?
3. **ยาก.** implement centralized critic สำหรับการเทรนแบบ MAPPO และเปรียบเทียบความเร็วในการลู่เข้ากับ independent PPO บนงาน coordination
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงคืออะไร |
|------|-----------------|-----------------------|
| Markov game | "Multi-agent MDP" | $(S, A_1, \ldots, A_n, P, R_1, \ldots, R_n)$; แต่ละ agent มี reward ของตัวเอง |
| CTDE | "Centralized training, decentralized execution" | ใช้ joint critic ตอนเทรน; policy ของแต่ละ agent ใช้เฉพาะ obs ในเครื่องของตัวเอง |
| IPPO | "Independent PPO" | แต่ละ agent รัน PPO แยกกัน เป็น baseline ที่เรียบง่าย และมักถูกประเมินต่ำกว่าความเป็นจริง |
| MAPPO | "Multi-agent PPO" | PPO ที่ใช้ centralized value function ซึ่งขึ้นกับ global state |
| QMIX | "Monotonic value decomposition" | $Q_{\text{tot}} = f_{\text{monotone}}(Q_1, \ldots, Q_n)$ ทำให้ decentralized argmax ใช้งานได้ |
| COMA | "Counterfactual multi-agent" | Advantage = Q ของฉันลบด้วย Q ที่คาดหวัง โดยหาค่าเฉลี่ยทุก action ของฉัน |
| Self-play | "Agent vs past self" | agent เดียว สองบทบาท; เป็นมาตรฐานสำหรับเกม zero-sum |
| League play | "Population training" | เก็บ policy ในอดีตไว้ แล้วสุ่มคู่ต่อสู้จากพูล; จัดการกับวงจรของกลยุทธ์ได้ |

## การอ่านเพิ่มเติม (Further Reading)

- [Lowe et al. (2017). Multi-Agent Actor-Critic for Mixed Cooperative-Competitive Environments (MADDPG)](https://arxiv.org/abs/1706.02275) — CTDE ที่ใช้ centralized critic
- [Foerster et al. (2017). Counterfactual Multi-Agent Policy Gradients (COMA)](https://arxiv.org/abs/1705.08926) — counterfactual baseline สำหรับการกระจาย credit
- [Rashid et al. (2018). QMIX: Monotonic Value Function Factorisation](https://arxiv.org/abs/1803.11485) — การแยกย่อย value function ด้วยคุณสมบัติ monotonicity
- [Yu et al. (2022). The Surprising Effectiveness of PPO in Cooperative Multi-Agent Games (MAPPO)](https://arxiv.org/abs/2103.01955) — PPO ให้ผลดีเกินคาดสำหรับ MARL
- [Vinyals et al. (2019). Grandmaster level in StarCraft II using multi-agent reinforcement learning (AlphaStar)](https://www.nature.com/articles/s41586-019-1724-z) — league play ในระดับใหญ่
- [Silver et al. (2017). Mastering the game of Go without human knowledge (AlphaGo Zero)](https://www.nature.com/articles/nature24270) — self-play ล้วนในเกม zero-sum
- [Sutton & Barto (2018). Ch. 15 — Neuroscience & Ch. 17 — Frontiers](http://incompleteideas.net/book/RLbook2020.pdf) — มีการอธิบายสั้นๆ ของตำราเกี่ยวกับสถานการณ์หลาย agent และปัญหา non-stationarity ที่ CTDE ถูกออกแบบมาเพื่อแก้
- [Zhang, Yang & Başar (2021). Multi-Agent Reinforcement Learning: A Selective Overview](https://arxiv.org/abs/1911.10635) — survey ที่ครอบคลุม MARL แบบ cooperative, competitive และ mixed พร้อมผลลัพธ์ด้าน convergence
