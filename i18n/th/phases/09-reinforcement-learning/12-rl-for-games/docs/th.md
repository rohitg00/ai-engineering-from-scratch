# RL สำหรับเกม — AlphaZero, MuZero และยุคการให้เหตุผลของ LLM (RL for Games — AlphaZero, MuZero, and the LLM-Reasoning Era)

> 1992: TD-Gammon เอาชนะแชมป์มนุษย์ในเกมแบ็กแกมมอนด้วย TD ล้วนๆ 2016: AlphaGo เอาชนะ Lee Sedol ได้ 2017: AlphaZero ครองความเหนือกว่าในหมากรุก โชงิ และโกะ โดยเริ่มจากศูนย์ 2025: DeepSeek-R1 พิสูจน์ว่าสูตรเดียวกันใช้ได้กับการให้เหตุผล โดยใช้ GRPO แทน PPO เกมคือ benchmark ที่ขับเคลื่อนทุกความก้าวหน้าสำคัญในช่วงนี้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 9 · 05 (DQN), Phase 9 · 08 (PPO), Phase 9 · 09 (RLHF), Phase 9 · 10 (MARL)
**Time:** ~120 minutes

## ปัญหา (The Problem)

เกมมีทุกอย่างที่ RL ต้องการ รางวัลชัดเจน (ชนะ/แพ้) มี episode ไม่จำกัด (self-play รีเซ็ตได้เรื่อยๆ) มีการจำลองที่สมบูรณ์แบบ (ตัวเกมคือ simulator เอง) มี action space แบบ discrete หรือ continuous ขนาดเล็ก และมีโครงสร้างหลาย agent ที่บังคับให้ต้องทนทานต่อฝ่ายตรงข้าม

และเกมคือสิ่งที่ใช้ทดสอบความก้าวหน้าสำคัญของ RL ทุกครั้ง ได้แก่ TD-Gammon (แบ็กแกมมอน, 1992) Atari-DQN (2013) AlphaGo (2016) AlphaZero (2017) OpenAI Five (Dota 2, 2019) AlphaStar (StarCraft II, 2019) MuZero (โมเดลที่เรียนรู้เอง, 2019) AlphaTensor (การคูณเมทริกซ์, 2022) AlphaDev (อัลกอริทึมการเรียงลำดับ, 2023) และ DeepSeek-R1 (การให้เหตุผลทางคณิตศาสตร์, 2025) ซึ่งเป็นการสาธิตล่าสุดว่าเทคนิค RL จากวงการเกมใช้ได้กับข้อความ

บทนี้สำรวจสถาปัตยกรรมหลักสามแบบ ได้แก่ AlphaZero, MuZero และ GRPO ผ่านกรอบแนวคิดเดียวที่เชื่อมทั้งหมดเข้าด้วยกันคือ **self-play + search + policy improvement** แต่ละแบบเป็นการสรุปทั่วไปของแบบก่อนหน้า โดยเฉพาะ GRPO ซึ่งคือสูตรของ AlphaZero ที่นำมาประยุกต์กับการให้เหตุผลของ LLM โดยมี token เป็น action และการตรวจสอบทางคณิตศาสตร์เป็นสัญญาณชนะ

## แนวคิด (The Concept)

![AlphaZero ↔ MuZero ↔ GRPO: same loop, different environments](../assets/rl-games.svg)

**วงจรที่เชื่อมทั้งหมดเข้าด้วยกัน**

```
while True:
    trajectory = self_play(current_policy, search)     # play game against self
    policy_target = search.improved_policy(trajectory) # search improves raw policy
    policy_net.update(policy_target, value_target)     # supervised on search output
```

**AlphaZero (2017).** Silver et al. กำหนดเกม (หมากรุก โชงิ โกะ) ที่รู้กฎอยู่แล้ว:

- Policy-value network: โครงข่ายเดียว $f_\theta(s) \to (p, v)$ $p$ คือ prior เหนือการเดินที่ถูกกฎหมาย $v$ คือผลลัพธ์ของเกมที่คาดหวัง
- Monte Carlo Tree Search (MCTS): ในทุกการเดิน ขยาย tree ของลำดับการเดินที่เป็นไปได้ ใช้ $(p, v)$ เป็น prior และ bootstrap เลือก node ด้วย UCB (PUCT): $a^{\ast} = \arg\max_a Q(s, a) + c \cdot p(a \mid s) \cdot \sqrt{N(s)} / (1 + N(s, a))$
- Self-play: เล่นเกมระหว่าง agent กับ agent ที่การเดิน $t$ การกระจายการเยี่ยมชมของ MCTS $\pi_t$ จะกลายเป็นเป้าหมายการเทรน policy
- Loss: $L = (v - z)^2 - \pi \cdot \log p + c \cdot \lVert \theta \rVert^2$ โดย $z$ คือผลลัพธ์ของเกม (+1 / 0 / -1)

ไม่มีความรู้ของมนุษย์ ไม่มี heuristic ที่เขียนด้วยมือ เป็นสูตรเดียวที่เชี่ยวชาญหมากรุก โชงิ และโกะได้ หลังจาก self-play ไม่กี่สิบล้านเกมในแต่ละเกม

**MuZero (2019).** Schrittwieser et al. ตัดข้อกำหนดที่ว่าต้องรู้กฎของเกมออกไป

- แทนที่จะใช้ environment ที่กำหนดไว้ตายตัว ให้เรียนรู้ *latent dynamics model* $(h, g, f)$:
  - $h(s)$: เข้ารหัส observation ให้เป็น latent state
  - $g(s_{\text{latent}}, a)$: ทำนาย latent state ถัดไปและ reward
  - $f(s_{\text{latent}})$: ทำนาย policy prior และ value
- MCTS ทำงานใน *latent space ที่เรียนรู้มา* ใช้ search เดียวกัน และ training loop เดียวกัน
- ใช้ได้กับโกะ หมากรุก โชงิ *และ* Atari ด้วยอัลกอริทึมเดียวโดยไม่ต้องรู้กฎ

**Stochastic MuZero (2022).** เพิ่ม stochastic dynamics และ chance node ขยายไปถึงเกมระดับแบ็กแกมมอน

**Muesli, Gumbel MuZero (2022-2024).** การปรับปรุงด้านประสิทธิภาพของตัวอย่างและการ search แบบ deterministic

**GRPO (2024-2025).** สูตรของ DeepSeek-R1 เป็น loop รูปแบบเดียวกับ AlphaZero ที่นำมาใช้กับการให้เหตุผลของ language model:

- "เกม": ตอบโจทย์คณิตศาสตร์ โค้ด หรือการให้เหตุผล "ชนะ" = verifier (test case ผ่าน หรือคำตอบเชิงตัวเลขตรงกัน) คืนค่า 1
- Policy: LLM Action: token State: prompt + คำตอบที่ได้ไปแล้ว
- ไม่มี critic (ตัว PPO-style $V_\phi$) แต่สำหรับแต่ละ prompt ให้สุ่ม $G$ completion จาก policy คำนวณรางวัลของแต่ละอัน ใช้ **group-relative advantage** $A_i = (r_i - \text{mean}_r) / \text{std}_r$ เป็นสัญญาณสำหรับการอัปเดตแบบ REINFORCE
- KL penalty เทียบกับ reference policy เพื่อป้องกันการเบี่ยงเบน (คล้าย RLHF)
- Loss เต็มรูปแบบ:

  $L_{\text{GRPO}}(\theta) = -\mathbb E_{q, \lbrace o_i \rbrace} \left[ \frac{1}{G} \sum_i A_i \cdot \log \pi_\theta(o_i \mid q) \right] + \beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{ref}})$

ไม่มี reward model ที่เรียนรู้มา ไม่มี critic ไม่มี MCTS verifier แบบ rule-based เป็นตัวให้รางวัล group-relative baseline ทำหน้าที่แทน critic และขั้นตอน search ถูกตัดออก ให้คุณภาพเท่าหรือดีกว่า PPO-RLHF ใน benchmark การให้เหตุผล โดยใช้การคำนวณเพียงเศษเสี้ยวเดียว

**สูตร R1 ฉบับเต็ม.** DeepSeek-R1 (DeepSeek 2025) คือสองโมเดลในงานวิจัยเดียว:

- **R1-Zero.** เริ่มจากโมเดลพื้นฐาน DeepSeek-V3 ไม่มี SFT ใช้ GRPO โดยตรงกับรางวัลสองส่วน ได้แก่ *accuracy reward* (แบบ rule-based คือคำตอบสุดท้ายแปลงเป็นตัวเลขที่ถูกต้อง หรือโค้ดผ่าน unit test) และ *format reward* (completion ห่อ chain-of-thought ด้วยแท็ก `<think>…</think>` หรือไม่) หลังผ่านไปหลายพันขั้น ความยาวคำตอบเฉลี่ยเพิ่มจากราว 100 เป็นราว 10,000 token และคะแนน benchmark คณิตศาสตร์ขึ้นไปใกล้ระดับ o1-preview โมเดลเรียนรู้การให้เหตุผลตั้งแต่ศูนย์ ข้อเสียคือ chain of thought มักอ่านยาก ปนหลายภาษา และขาดความเรียบร้อยด้านรูปแบบ
- **R1.** แก้ปัญหาความอ่านยากของ R1-Zero ด้วย pipeline สี่ขั้น:
  1. **Cold-start SFT.** รวบรวม demonstration ของ long-CoT ที่จัดรูปแบบสะอาดไม่กี่พันชุด แล้ว supervised-finetune โมเดลพื้นฐานด้วยข้อมูลนี้ ได้จุดเริ่มต้นที่อ่านเข้าใจได้
  2. **Reasoning-oriented GRPO.** ใช้ GRPO กับรางวัล accuracy และ format บวกกับรางวัล *language-consistency* เพื่อป้องกันการสลับภาษาในคำตอบ
  3. **Rejection sampling + SFT รอบที่สอง.** สุ่มวิถีการให้เหตุผลราว 600K ชุดจาก checkpoint ของ RL เก็บเฉพาะที่มีคำตอบสุดท้ายถูกต้องและ CoT อ่านได้ แล้วรวมกับตัวอย่าง SFT ที่ไม่ใช่การให้เหตุผลราว 200K ชุด (การเขียน QA การรู้จักตัวเอง) จากนั้น finetune โมเดลพื้นฐานอีกครั้ง
  4. **Full-spectrum GRPO.** รอบ RL เพิ่มอีกหนึ่งรอบ ครอบคลุมทั้งการให้เหตุผล (รางวัลแบบ rule-based) และ alignment ทั่วไป (รางวัลจาก preference ด้านความช่วยเหลือและความไม่เป็นอันตราย)

ผลลัพธ์เทียบเท่า o1 บน AIME และ MATH-500 ในรูปแบบ open weight และมีขนาดเล็กพอที่จะ distill ได้ งานวิจัยเดียวกันยังปล่อยโมเดล dense ที่ distill แล้วหกตัว (ตั้งแต่ Qwen-1.5B ถึง Llama-70B) โดยทำ SFT จากวิถีการให้เหตุผลของ R1 โดยไม่มี RL ในฝั่ง student การ distill จาก RL teacher ที่แข็งแรงให้ผลดีกว่า RL จากศูนย์ในขนาดของ student อย่างสม่ำเสมอ

**ทำไมใช้ GRPO แทน PPO สำหรับการให้เหตุผล.** DeepSeekMath paper (ก.พ. 2024) ให้เหตุผลสามข้อ: (1) ไม่ต้องเทรน value network ทำให้ใช้หน่วยความจำน้อยลงครึ่งหนึ่ง (2) group baseline รับมือกับรางวัลแบบเบาบางที่ปลาย trajectory ซึ่งงานการให้เหตุผลสร้างขึ้นได้อย่างเป็นธรรมชาติ (3) การ normalize ต่อ prompt ทำให้ advantage เปรียบเทียบข้ามปัญหาที่มีความยากต่างกันมากได้ ซึ่ง critic เดี่ยวของ PPO ทำไม่ได้

**Search-free กับ search-based.** เกมแยกออกเป็นสองแนว:

- *เกมที่มีข้อมูลสมบูรณ์และมีขอบเขตยาว* (โกะ หมากรุก): ยังคงใช้ search เป็นหลัก AlphaZero / MuZero ครองความเหนือกว่า
- *การให้เหตุผลของ LLM*: ยังไม่มี MCTS ใน production ใช้ GRPO บน full rollout และ best-of-N สำหรับ inference compute โดย process reward model (PRM) ชี้ว่าอาจมีการนำ search ระดับขั้นตอนกลับเข้ามาอีกในอนาคต

```figure
f3-selfplay-ladder
```

## ลงมือสร้าง (Build It)

โค้ดใน `code/main.py` เขียน **GRPO ฉบับย่อ** คือ bandit ที่มีหลายกลุ่มของตัวอย่าง อัลกอริทึมเหมือนกับที่ใช้กับ LLM ทุกประการ ต่างกันเพียง policy และ environment ที่เรียบง่ายกว่า มันสอนเรื่อง *loss* และ *group-relative advantage* ซึ่งเป็นนวัตกรรมปี 2024 จาก DeepSeekMath

### ขั้นที่ 1: verifier environment ขนาดเล็ก

```python
QUESTIONS = [
    {"prompt": "q1", "correct": 3},
    {"prompt": "q2", "correct": 1},
]

def verify(prompt_idx, answer_token):
    return 1.0 if answer_token == QUESTIONS[prompt_idx]["correct"] else 0.0
```

ใน GRPO จริง verifier จะรัน unit test หรือตรวจสอบความเท่ากันทางคณิตศาสตร์

### ขั้นที่ 2: policy คือ softmax เหนือ token คำตอบ K ตัวต่อหนึ่ง prompt

```python
def policy_probs(theta, p_idx):
    return softmax(theta[p_idx])
```

เทียบเท่ากับ output ของ final layer ของ LLM ที่ขึ้นกับ prompt

### ขั้นที่ 3: group sampling และ group-relative advantage

```python
def grpo_step(theta, p_idx, G=8, beta=0.01, lr=0.1, rng=None):
    probs = policy_probs(theta, p_idx)
    samples = [sample(probs, rng) for _ in range(G)]
    rewards = [verify(p_idx, s) for s in samples]
    mean_r = sum(rewards) / G
    std_r = stddev(rewards) + 1e-8
    advs = [(r - mean_r) / std_r for r in rewards]

    for a, A in zip(samples, advs):
        grad = onehot(a) - probs
        for i in range(len(probs)):
            theta[p_idx][i] += lr * A * grad[i]
    # KL penalty: pull theta toward reference
    for i in range(len(probs)):
        theta[p_idx][i] -= beta * (theta[p_idx][i] - reference[p_idx][i])
```

group-relative advantage คือเทคนิคของ DeepSeek ปี 2024 ไม่ต้องใช้ critic "baseline" คือค่าเฉลี่ยของกลุ่ม และการ normalize ใช้ส่วนเบี่ยงเบนมาตรฐานของกลุ่ม

### ขั้นที่ 4: เปรียบเทียบกับ REINFORCE baseline (ไม่มี value)

setup เดียวกัน การคำนวณเท่ากัน ใช้ REINFORCE ธรรมดา GRPO ลู่เข้าได้เร็วกว่าและมั่นคงกว่า

### ขั้นที่ 5: สังเกต entropy และ KL

การวินิจฉัยเดียวกับ RLHF ได้แก่ KL เฉลี่ยเทียบกับ reference, entropy ของ policy และรางวัลตามเวลา เมื่อค่าเหล่านี้คงที่แล้ว การเทรนก็เสร็จสิ้น

## จุดที่ควรระวัง (Pitfalls)

- **Reward hacking ผ่านการเล่นกับ verifier.** GRPO รับความเสี่ยงของ RLHF มาด้วย: ถ้า verifier ผิดพลาดหรือถูกหลอกได้ LLM จะหาช่องโหว่นั้นเจอ verifier ที่ทนทาน (หลาย test case หรือ formal proof) จึงสำคัญ
- **Group size เล็กเกินไป.** ความแปรปรวนของ group-mean baseline เป็นไปตาม $1/G$ (standard error เป็นไปตาม $1/\sqrt{G}$) ต่ำกว่า $G = 4$ สัญญาณ advantage จะมี noise มาก ค่าที่นิยมใช้คือ $G = 8$ ถึง 64
- **Length bias.** completion ของ LLM ที่มีความยาวต่างกันจะมี log-probability ต่างกัน ควร normalize ด้วยจำนวน token ใช้ sequence-level log-prob หรือตัดให้ไม่เกินความยาวสูงสุด
- **วนซ้ำของ pure self-play.** การเทรนแบบ AlphaZero อาจติดอยู่ในวงจรการครองความเหนือกว่าในเกม general-sum ลดได้ด้วย opponent pool ที่หลากหลาย (league play, Lesson 10)
- **Search-policy mismatch.** AlphaZero เทรน policy ให้เลียนแบบ output ของ search ถ้า policy net เล็กเกินไปจนแทนการกระจายของ search ไม่ได้ การเทรนจะชะงัก
- **Compute floor.** MuZero / AlphaZero ต้องใช้การคำนวณมหาศาล การทดลอง ablation หนึ่งครั้งมักใช้เวลาหลายร้อย GPU-hour มีเดโมขนาดย่อให้เรียนรู้ได้ (เช่น AlphaZero บน Connect Four)
- **ความครอบคลุมของ verifier.** unit test ที่ผ่านสำหรับวิธีแก้ที่มีบั๊กจะเสริมบั๊กนั้น ต้องออกแบบ verifier ให้จับ edge case ได้
## การใช้งาน (Use It)

ภาพรวมของ game-RL ในปี 2026 แยกตามโดเมน:

| โดเมน | วิธีหลักที่ใช้ |
|--------|-----------------|
| เกมกระดานแบบ two-player zero-sum (Go, chess, shogi) | AlphaZero / MuZero / KataGo |
| เกมไพ่ที่มีข้อมูลไม่สมบูรณ์ (poker) | CFR + deep learning (DeepStack, Libratus, Pluribus) |
| เกม Atari / เกมแบบพิกเซล | Muesli / MuZero / IMPALA-PPO |
| เกมกลยุทธ์หลายผู้เล่นขนาดใหญ่ (Dota, StarCraft) | PPO + self-play + league (OpenAI Five, AlphaStar) |
| การให้เหตุผลทางคณิตศาสตร์/โค้ดของ LLM | GRPO (DeepSeek-R1, Qwen-RL, การทำซ้ำแบบ open) |
| การ alignment ของ LLM | DPO / RLHF-PPO (ไม่ใช่ GRPO; verifier เป็น preference ไม่ใช่ verifiable) |
| Robotics | PPO + DR (ไม่ใช่ game-RL แต่ใช้เครื่องมือ policy-gradient ชุดเดียวกัน) |
| ปัญหาเชิงจัดหมู่ (Combinatorial problems) | AlphaZero variants (AlphaTensor, AlphaDev) |

*สูตร* — self-play, การปรับปรุงด้วย search, และ policy distillation — ครอบคลุมทั้งข้อความ พิกเซล และการควบคุมเชิงกายภาพ GRPO เป็นตัวที่ใหม่ที่สุดในกลุ่มนี้ และยังจะมีอีกมาก

## ลงมือสร้าง (Ship It)

บันทึกเป็น `outputs/skill-game-rl-designer.md`:

```markdown
---
name: game-rl-designer
description: Design a game-RL or reasoning-RL training pipeline (AlphaZero / MuZero / GRPO) for a given domain.
version: 1.0.0
phase: 9
lesson: 12
tags: [rl, alphazero, muzero, grpo, self-play]
---

Given a target (perfect-info game / imperfect-info / Atari / LLM reasoning / combinatorial), output:

1. Environment fit. Known rules? Markov? Stochastic? Multi-agent? Informs AlphaZero vs MuZero vs GRPO.
2. Search strategy. MCTS (PUCT with learned prior), Gumbel-sampled, best-of-N, or none.
3. Self-play plan. Symmetric self-play / league / offline data / verifier-generated.
4. Target signal. Game outcome / verifier reward / preference / learned model. Include robustness plan.
5. Diagnostics. Win rate vs baseline, ELO curve, verifier pass rate, KL to reference.

Refuse AlphaZero on imperfect-info games (route to CFR). Refuse GRPO without a trusted verifier. Refuse any game-RL pipeline without a fixed baseline opponent set (self-play ELO is uncalibrated otherwise).
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เขียน GRPO bandit ใน `code/main.py` เทรนด้วย 2 prompts × 4 answer tokens ต่อชุด ให้คอนเวิร์จภายใน < 1,000 updates ด้วย $G=8$
2. **ปานกลาง.** เสียบ PPO (clipped) และ vanilla REINFORCE เปรียบเทียบ sample efficiency และ reward variance กับ GRPO บน bandit เดียวกัน
3. **ยาก.** ขยายเป็น "reasoning chain" ความยาว 2: agent ส่ง output สองโทเคน และ verifier ให้รางวัลกับคู่นั้น วัดว่า GRPO จัดการ credit assignment ข้ามลำดับสองขั้นอย่างไร (คำใบ้: คำนวณ group advantage ต่อ *full sequence* แล้วส่งกลับไปยังตำแหน่งโทเคนทั้งสอง)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| MCTS | "Tree search กับ net ที่เรียนรู้แล้ว" | Monte Carlo Tree Search; การเลือกแบบ UCB1/PUCT ด้วย priors จาก $(p, v)$ ที่เรียนรู้แล้ว |
| AlphaZero | "Self-play + MCTS" | Policy-value net ที่เทรนให้ตรงกับจำนวน visit ของ MCTS และผลของเกม |
| MuZero | "AlphaZero ที่มีโมเดลเรียนรู้เอง" | วนลูปแบบเดียวกันแต่ทำใน latent space ผ่าน dynamics ที่เรียนรู้ได้ |
| GRPO | "PPO แบบไม่มี critic" | Group Relative Policy Optimization; REINFORCE ที่ใช้ group-mean baseline + KL |
| PUCT | "UCB ของ AlphaZero" | $Q + c \cdot p \cdot \sqrt{N} / (1 + N_a)$ — ถ่วงดุลระหว่างค่าประมาณ value กับ prior |
| Self-play | "Agent ที่ต่อสู้กับตัวเองในอดีต" | มาตรฐานสำหรับ zero-sum; สัญญาณการเทรนที่สมมาตร |
| League play | "Self-play แบบ population" | สุ่มคู่ต่อสู้จากทั้งอดีต ปัจจุบัน และ exploiters |
| Verifier reward | "Verifiable RL" | รางวัลมาจาก checker ที่ให้ผลแน่นอน (tests ผ่าน, คำตอบตรงกัน) |
| Process reward | "PRM" | ให้คะแนนแต่ละขั้นของการให้เหตุผล ไม่ใช่แค่คำตอบสุดท้าย |

## อ่านเพิ่มเติม (Further Reading)

- [Silver et al. (2017). Mastering the game of Go without human knowledge (AlphaGo Zero)](https://www.nature.com/articles/nature24270).
- [Silver et al. (2018). A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play (AlphaZero)](https://www.science.org/doi/10.1126/science.aar6404).
- [Schrittwieser et al. (2020). Mastering Atari, Go, chess and shogi by planning with a learned model (MuZero)](https://www.nature.com/articles/s41586-020-03051-4).
- [Vinyals et al. (2019). Grandmaster level in StarCraft II (AlphaStar)](https://www.nature.com/articles/s41586-019-1724-z).
- [DeepSeek-AI (2024). DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models (GRPO)](https://arxiv.org/abs/2402.03300) — งานวิจัยที่แนะนำ GRPO และ group-relative baseline.
- [DeepSeek-AI (2025). DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning](https://arxiv.org/abs/2501.12948) — สูตร R1 สี่ขั้นตอนฉบับเต็มพร้อม ablation ของ R1-Zero.
- [Brown et al. (2019). Superhuman AI for multiplayer poker (Pluribus)](https://www.science.org/doi/10.1126/science.aay2400) — CFR + deep learning ในระดับใหญ่.
- [Tesauro (1995). Temporal Difference Learning and TD-Gammon](https://dl.acm.org/doi/10.1145/203330.203343) — งานวิจัยที่จุดประกายทั้งหมดนี้.
- [Hugging Face TRL — GRPOTrainer](https://huggingface.co/docs/trl/main/en/grpo_trainer) — เอกสารอ้างอิงระดับ production สำหรับการใช้ GRPO กับ custom reward functions.
- [Qwen Team (2024). Qwen2.5-Math — GRPO replication](https://github.com/QwenLM/Qwen2.5-Math) — การทำซ้ำแบบ open ของสูตร R1 ในหลายขนาด.
- [Sutton & Barto (2018). Ch. 17 — Frontiers of Reinforcement Learning](http://incompleteideas.net/book/RLbook2020.pdf) — กรอบแนวคิดในตำราสำหรับ self-play, search และ "designed reward" ซึ่ง R1 นำไปใช้ในระดับ LLM.
