# Proximal Policy Optimization (PPO)

> A2C ทิ้ง rollout แต่ละชุดหลังอัปเดตเพียงครั้งเดียว PPO ห่อ policy gradient ไว้ด้วย importance ratio ที่ถูก clip ทำให้คุณรันได้มากกว่า 10 epoch บนข้อมูลชุดเดิมโดยที่ policy ไม่พัง Schulman et al. (2017) ยังคงเป็นอัลกอริทึม policy gradient ค่าเริ่มต้นในปี 2026

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 9 · 06 (REINFORCE), Phase 9 · 07 (Actor-Critic)
**Time:** ~75 minutes

## ปัญหา (The Problem)

A2C (บทที่ 07) เป็น on-policy: gradient $\mathbb E_{\pi_\theta}[A \cdot \nabla \log \pi_\theta]$ ต้องใช้ข้อมูลที่สุ่มจาก $\pi_\theta$ *ปัจจุบัน* เมื่ออัปเดตไปหนึ่งครั้ง $\pi_\theta$ ก็เปลี่ยนไป ข้อมูลที่คุณใช้อยู่จึงกลายเป็น off-policy ถ้านำกลับมาใช้ซ้ำ gradient ของคุณจะมี bias

Rollout มีต้นทุนสูง บน Atari หนึ่ง rollout ข้าม 8 env × 128 step = 1024 transition และใช้เวลาของ environment ราวสิบกว่าวินาที การทิ้งข้อมูลนี้หลังทำ gradient step เพียงครั้งเดียวจึงสิ้นเปลือง

Trust Region Policy Optimization (TRPO, Schulman 2015) เป็นวิธีแก้แรก: จำกัดแต่ละการอัปเดตให้ KL divergence ระหว่าง policy เก่ากับ policy ใหม่ต่ำกว่า $\delta$ ในเชิงทฤษฎีสะอาดดี แต่ต้องแก้ conjugate-gradient ในทุกการอัปเดต ปี 2026 ไม่มีใครรัน TRPO แล้ว

PPO (Schulman et al. 2017) แทนที่ข้อจำกัด trust-region แบบเข้มงวดด้วย objective แบบ clip ที่เรียบง่าย เพิ่มโค้ดอีกบรรทัดเดียว รันสิบ epoch ต่อ rollout ไม่ต้องใช้ conjugate gradient และมีหลักประกันทางทฤษฎีที่ดีพอ เก้าปีผ่านไปมันยังเป็นอัลกอริทึม policy gradient ค่าเริ่มต้นสำหรับทุกงาน ตั้งแต่ MuJoCo ไปจนถึง RLHF

## แนวคิด (The Concept)

![PPO clipped surrogate objective: ratio clipping at 1 ± ε](../assets/ppo.svg)

**Importance ratio**

```math
r_t(\theta) = \frac{\pi_\theta(a_t \mid s_t)}{\pi_{\theta_{\text{old}}}(a_t \mid s_t)}
```

นี่คืออัตราส่วน likelihood ของ policy ใหม่เทียบกับ policy ที่ใช้เก็บข้อมูล $r_t = 1$ หมายถึงไม่เปลี่ยนแปลง $r_t = 2$ หมายถึง policy ใหม่มีโอกาสเลือก $a_t$ เป็นสองเท่าของ policy เก่า

**Clipped surrogate**

```math
L^{\text{CLIP}}(\theta) = \mathbb{E}_t \left[ \min\left( r_t(\theta) A_t, \mathop{\mathrm{clip}}(r_t(\theta), 1-\epsilon, 1+\epsilon) A_t \right) \right]
```

มีสองเทอม:

- ถ้า advantage $A_t > 0$ และ ratio พยายามเพิ่มเกิน $1 + \epsilon$ การ clip จะทำให้ gradient แบนราบ นั่นคืออย่าดัน action ที่ดีให้สูงกว่าความน่าจะเป็นเดิมเกิน $+\epsilon$
- ถ้า advantage $A_t < 0$ และ ratio พยายามลดต่ำกว่า $1 - \epsilon$ (หมายถึงเรากำลังทำให้ action ที่แย่มีโอกาสเกิดน้อยลงมากกว่าที่ policy เก่าทำ) การ clip จะทำให้ gradient แบนราบ นั่นคืออย่าดัน action ที่แย่ให้ต่ำกว่าความน่าจะเป็นเดิมเกิน $-\epsilon$

`min` จัดการกับอีกทิศทางหนึ่ง: ถ้า ratio เคลื่อนไปในทิศทางที่ *เป็นประโยชน์* คุณยังได้ gradient อยู่ (ไม่มีการ clip ในฝั่งที่จะเป็นผลเสียกับคุณ)

ค่าทั่วไปคือ $\epsilon = 0.2$ ลองพล็อต objective เป็นฟังก์ชันของ $r_t$ จะได้ฟังก์ชัน piecewise-linear ที่มี "เพดาน" แบนราบในฝั่งดี และ "พื้น" แบนราบในฝั่งแย่

**PPO loss ฉบับเต็ม**

```math
L(\theta, \phi) = L^{\text{CLIP}}(\theta) - c_v \cdot (V_\phi(s_t) - V_t^{\text{target}})^2 + c_e \cdot H(\pi_\theta(\cdot \mid s_t))
```

โครงสร้าง actor-critic เหมือนกับ A2C มีสามสัมประสิทธิ์ ซึ่งมักเป็น $c_v = 0.5$, $c_e = 0.01$, $\epsilon = 0.2$

**ลูปการเทรน**

1. เก็บ $N \times T$ transition จาก $N$ env แบบขนาน โดยแต่ละ env รัน $T$ step
2. คำนวณ advantage (GAE) แล้ว freeze ให้เป็นค่าคงที่
3. Freeze $\pi_{\theta_{\text{old}}}$ เป็น snapshot ของ $\pi_\theta$ ปัจจุบัน
4. สำหรับ $K$ epoch ในแต่ละ minibatch ของ `(s, a, A, V_target, log π_old(a|s))`:
   - คำนวณ $r_t(\theta) = \exp(\log \pi_\theta(a \mid s) - \log \pi_{\text{old}}(a \mid s))$
   - ใช้ $L^{\text{CLIP}}$ + value loss + entropy
   - ทำ gradient step
5. ทิ้ง rollout แล้วกลับไปที่ข้อ 1

$K = 10$ และ minibatch ขนาด 64 เป็นชุด hyperparameter มาตรฐาน PPO ทนทาน ค่าที่แน่นอนแทบไม่สำคัญตราบที่อยู่ภายใน ±50%

**KL-penalty variant** เปเปอร์ต้นฉบับเสนอทางเลือกหนึ่งที่ใช้ adaptive KL penalty: $L = L^{\text{PG}} - \beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{old}})$ โดยปรับ $\beta$ ตาม KL ที่สังเกตได้ เวอร์ชันที่ใช้ clipping กลายเป็นแบบที่นิยมที่สุด ส่วนเวอร์ชัน KL ยังคงอยู่ใน RLHF (ซึ่ง KL ไปยัง reference policy เป็นข้อจำกัดแยกต่างหากที่คุณต้องการอยู่แล้ว)

```figure
ppo-clip
```

## สร้างมันขึ้นมา (Build It)

### ขั้นที่ 1: เก็บ `log π_old(a | s)` ตอน rollout

```python
for step in range(T):
    probs = softmax(logits(theta, state_features(s)))
    a = sample(probs, rng)
    s_next, r, done = env.step(s, a)
    buffer.append({
        "s": s, "a": a, "r": r, "done": done,
        "v_old": value(w, state_features(s)),
        "log_pi_old": log(probs[a] + 1e-12),
    })
    s = s_next
```

Snapshot ถูกเก็บครั้งเดียวตอน rollout และไม่เปลี่ยนแปลงระหว่าง epoch ของการอัปเดต

### ขั้นที่ 2: คำนวณ GAE advantage (บทที่ 07)

เหมือนกับ A2C ทำ normalize ทั้ง batch

### ขั้นที่ 3: อัปเดตด้วย clipped surrogate

```python
for _ in range(K_EPOCHS):
    for mb in minibatches(buffer, size=64):
        for rec in mb:
            x = state_features(rec["s"])
            probs = softmax(logits(theta, x))
            logp = log(probs[rec["a"]] + 1e-12)
            ratio = exp(logp - rec["log_pi_old"])
            adv = rec["advantage"]
            surrogate = min(
                ratio * adv,
                clamp(ratio, 1 - EPS, 1 + EPS) * adv,
            )
            # backprop -surrogate, add value loss, subtract entropy
            grad_logpi = onehot(rec["a"]) - probs
            if (adv > 0 and ratio >= 1 + EPS) or (adv < 0 and ratio <= 1 - EPS):
                pg_grad = 0.0  # clipped
            else:
                pg_grad = ratio * adv
            for i in range(N_ACTIONS):
                for j in range(N_FEAT):
                    theta[i][j] += LR * pg_grad * grad_logpi[i] * x[j]
```

รูปแบบ "clip แล้ว gradient เป็นศูนย์" คือหัวใจของ PPO ถ้า policy ใหม่ drift ไปไกลเกินแล้วในทิศทางที่เป็นประโยชน์ การอัปเดตก็จะหยุด

### ขั้นที่ 4: value และ entropy

เพิ่ม MSE มาตรฐานให้ critic target และ entropy bonus ให้ actor เหมือนกับ A2C

### ขั้นที่ 5: diagnostics

มีสามอย่างที่ต้องดูในทุกการอัปเดต:

- **Mean KL** $\mathbb{E}[\log \pi_{\text{old}} - \log \pi_\theta]$ ควรอยู่ใน `[0, 0.02]` ถ้าเกิน `0.1` ให้ลด `K_EPOCHS` หรือ `LR`
- **Clip fraction** — สัดส่วนของ sample ที่ ratio อยู่นอก $[1-\epsilon, 1+\epsilon]$ ควรอยู่ที่ `~0.1-0.3` ถ้า `~0` แปลว่า clip ไม่เคยทำงาน → เพิ่ม `LR` หรือ `K_EPOCHS` ถ้า `~0.5+` แปลว่าคุณ over-fit กับ rollout → ลดค่าเหล่านั้น
- **Explained variance** $1 - \text{Var}(V_{\text{target}} - V_{\text{pred}}) / \text{Var}(V_{\text{target}})$ เป็นเมตริกวัดคุณภาพของ critic ควรไต่ขึ้นเข้าใกล้ 1 เมื่อ critic เรียนรู้

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **ตั้งค่า clip coefficient ไม่เหมาะสม** $\epsilon = 0.2$ เป็นมาตรฐานโดยพฤตินัย การลดเป็น `0.1` ทำให้การอัปเดตขี้ขลาดเกินไป ส่วน `0.3+` เสี่ยงต่อความไม่เสถียร
- **จำนวน epoch มากเกินไป** $K > 20$ มักทำให้ไม่เสถียร เพราะ policy drift ไปไกลจาก $\pi_{\text{old}}$ ควรจำกัดจำนวน epoch โดยเฉพาะกับ network ขนาดใหญ่
- **ไม่ทำ reward normalization** reward ที่มีสเกลใหญ่จะกินช่วงของ clip ควร normalize reward (ด้วย running std) ก่อนคำนวณ advantage
- **ลืมทำ advantage normalization** การ normalize แบบ zero-mean/unit-std ต่อ batch เป็นมาตรฐาน การข้ามขั้นตอนนี้ทำให้ PPO พังในเบนช์มาร์กส่วนใหญ่
- **ไม่ได้ decay learning rate** PPO ได้ประโยชน์จากการ decay LR แบบเชิงเส้นลงไปจนถึงศูนย์ การใช้ LR คงที่มักแย่กว่า
- **คำนวณ importance ratio ผิด** ให้ใช้ `exp(log_new - log_old)` เสมอเพื่อความเสถียรเชิงตัวเลข ไม่ใช่ `new / old`
- **เครื่องหมายของ gradient ผิด** การ maximize surrogate = *minimize* $-L^{\text{CLIP}}$ เครื่องหมายที่กลับด้านเป็นบั๊กของ PPO ที่พบบ่อยที่สุด

## นำไปใช้ (Use It)

PPO เป็นอัลกอริทึม RL ค่าเริ่มต้นของปี 2026 ในหลายโดเมนอย่างน่าประหลาดใจ:

| กรณีใช้งาน | PPO variant |
|----------|-------------|
| MuJoCo / การควบคุมหุ่นยนต์ | PPO กับ Gaussian policy, GAE(0.95) |
| Atari / เกมแบบ discrete | PPO กับ categorical policy, rollout แบบต่อเนื่อง 128 step |
| RLHF สำหรับ LLM | PPO กับ KL penalty ไปยัง reference model, reward จาก RM ตอนจบ response |
| agent เล่นเกมขนาดใหญ่ | IMPALA + PPO (AlphaStar, OpenAI Five) |
| LLM สำหรับ reasoning | GRPO (บทที่ 12) — PPO variant ที่ไม่มี critic |
| ข้อมูลที่มีแต่ preference | DPO — รูปแบบ closed-form ที่ยุบ PPO+KL ลงมา ไม่ต้องสุ่มแบบ online |

*รูปร่างของ loss* ใน PPO — clipped surrogate + value + entropy — เป็นโครงสำหรับ DPO, GRPO และ pipeline RLHF เกือบทุกแบบ

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-ppo-trainer.md`:

```markdown
---
name: ppo-trainer
description: Produce a PPO training config and a diagnostic plan for a given environment.
version: 1.0.0
phase: 9
lesson: 8
tags: [rl, ppo, policy-gradient]
---

Given an environment and training budget, output:

1. Rollout size. `N` envs × `T` steps.
2. Update schedule. `K` epochs, minibatch size, LR schedule.
3. Surrogate params. `ε` (clip), `c_v`, `c_e`, advantage normalization on.
4. Advantage. GAE(`λ`) with explicit `γ` and `λ`.
5. Diagnostics plan. KL, clip fraction, explained variance thresholds with alerts.

Refuse `K > 30` or `ε > 0.3` (unsafe trust region). Refuse any PPO run without advantage normalization or KL/clip monitoring. Flag clip fraction sustained above 0.4 as drift.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน PPO บน GridWorld ขนาด 4×4 ด้วย $\epsilon=0.2, K=4$ เปรียบเทียบ sample efficiency กับ A2C (หนึ่ง epoch ต่อ rollout) ที่จำนวน env step เท่ากัน
2. **ปานกลาง** ทำ sweep ของ $K \in \lbrace 1, 4, 10, 30 \rbrace$ พล็อต return เทียบกับ env step และติดตาม mean KL ต่อการอัปเดต ที่ค่า $K$ เท่าใด KL จึงพุ่งสูงใน task นี้
3. **ยาก** แทนที่ clipped surrogate ด้วย adaptive KL penalty ($\beta$ เพิ่มเป็นสองเท่าถ้า $\mathrm{KL} > 2 \cdot \text{target}$ และลดลงครึ่งหนึ่งถ้า $\mathrm{KL} < \text{target}/2$) เปรียบเทียบ return สุดท้าย ความเสถียร และการที่ไม่มี clip

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงๆ |
|------|-----------------|-----------------------|
| Importance ratio | "r_t(θ)" | $\pi_\theta(a \mid s) / \pi_{\text{old}}(a \mid s)$ คือความเบี่ยงเบนจาก policy ที่ใช้เก็บข้อมูล |
| Clipped surrogate | "เทคนิคหลักของ PPO" | $\min(r \cdot A, \mathop{\mathrm{clip}}(r, 1-\epsilon, 1+\epsilon) \cdot A)$ gradient แบนราบเมื่อเลย clip ไปในฝั่งที่เป็นประโยชน์ |
| Trust region | "เจตนาของ TRPO / PPO" | จำกัด KL ของแต่ละการอัปเดตเพื่อรับประกันว่าการปรับปรุงเป็นไปในทิศทางเดียว (monotone) |
| KL penalty | "Trust region แบบอ่อน" | PPO อีกแบบ: $L - \beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{old}})$ $\beta$ แบบ adaptive |
| Clip fraction | "การ clip ทำงานบ่อยแค่ไหน" | Diagnostic — ควรอยู่ที่ 0.1-0.3 ถ้าอยู่นอกช่วงนี้แปลว่าตั้งค่าไม่เหมาะสม |
| Multi-epoch training | "การใช้ข้อมูลซ้ำ" | เทรน K epoch บนแต่ละ rollout โดยยอมแลก variance เพื่อ sample efficiency |
| On-policy-ish | "เกือบเป็น on-policy" | PPO เป็น on-policy ในนาม แต่การใช้ K>1 epoch ใช้ข้อมูลที่ off-policy เล็กน้อยได้อย่างปลอดภัย |
| PPO-KL | "PPO อีกแบบ" | variant ที่ใช้ KL-penalty ใช้ใน RLHF ที่ KL ไปยัง reference เป็นข้อจำกัดอยู่แล้ว |

## อ่านเพิ่มเติม (Further Reading)

- [Schulman et al. (2017). Proximal Policy Optimization Algorithms](https://arxiv.org/abs/1707.06347) — เปเปอร์ต้นฉบับ
- [Schulman et al. (2015). Trust Region Policy Optimization](https://arxiv.org/abs/1502.05477) — TRPO ซึ่งเป็นรุ่นก่อนหน้าของ PPO
- [Andrychowicz et al. (2021). What Matters In On-Policy RL? A Large-Scale Empirical Study](https://arxiv.org/abs/2006.05990) — ทดลองถอด hyperparameter ของ PPO ทีละตัว
- [Ouyang et al. (2022). Training language models to follow instructions with human feedback](https://arxiv.org/abs/2203.02155) — InstructGPT สูตร PPO ใน RLHF
- [OpenAI Spinning Up — PPO](https://spinningup.openai.com/en/latest/algorithms/ppo.html) — คำอธิบายสมัยใหม่ที่ชัดเจนพร้อมโค้ด PyTorch
- [CleanRL PPO implementation](https://github.com/vwxyzjn/cleanrl) — PPO แบบไฟล์เดียวที่ใช้เป็นข้อมูลอ้างอิง และถูกใช้ในหลายเปเปอร์
- [Hugging Face TRL — PPOTrainer](https://huggingface.co/docs/trl/main/en/ppo_trainer) — สูตรระดับ production สำหรับ PPO บนโมเดลภาษา ควรอ่านควบคู่กับบทที่ 09 (RLHF)
- [Engstrom et al. (2020). Implementation Matters in Deep Policy Gradients](https://arxiv.org/abs/2005.12729) — เปเปอร์ "37 code-level optimizations" ที่ชี้ว่าเทคนิคของ PPO ข้อไหนจำเป็นจริง และข้อไหนเป็นแค่คำเล่าลือ
