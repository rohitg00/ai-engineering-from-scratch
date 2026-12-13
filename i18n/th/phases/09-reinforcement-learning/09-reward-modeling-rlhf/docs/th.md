# Reward Modeling และ RLHF (Reward Modeling & RLHF)

> มนุษย์ไม่สามารถเขียนฟังก์ชัน reward สำหรับ "การตอบกลับที่ดีของ assistant" ได้ แต่สามารถเปรียบเทียบคำตอบสองคำตอบแล้วเลือกคำตอบที่ดีกว่าได้ ให้ fit reward model จากการเปรียบเทียบเหล่านั้น แล้วใช้ RL เทรน language model กับมัน Christiano 2017 InstructGPT 2022 คือสูตรที่เปลี่ยน GPT-3 ให้กลายเป็น ChatGPT ในปี 2026 ส่วนใหญ่ถูกแทนที่ด้วย DPO แต่แนวคิดเชิงโมเดลยังคงอยู่

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 05 (Sentiment), Phase 9 · 08 (PPO)
**Time:** ~45 minutes

## ปัญหา (The Problem)

คุณเทรน language model ด้วยวัตถุประสงค์ next-token-prediction มันเขียนภาษาอังกฤษที่ถูกไวยากรณ์ได้ แต่ก็โกหก พูดวกวน และปฏิเสธในสิ่งที่ไม่ควรปฏิเสธ คุณแก้ปัญหานี้ด้วยการ pretrain เพิ่มไม่ได้ เพราะข้อมูลจากเว็บคือตัวปัญหา ไม่ใช่ทางแก้

คุณต้องการ *scalar reward* ที่บอกว่า "คำตอบ A ดีกว่าคำตอบ B สำหรับคำสั่ง X" การเขียนฟังก์ชัน reward นี้ด้วยมือเป็นไปไม่ได้ "ความช่วยเหลือ" ไม่ใช่นิพจน์เชิงปิดบน token แต่มนุษย์สามารถเปรียบเทียบผลลัพธ์สองชุดแล้วระบุความชอบได้ ซึ่งเก็บข้อมูลในขนาดใหญ่ได้ในต้นทุนต่ำ

RLHF (Christiano et al. 2017; Ouyang et al. 2022) แปลงความชอบให้เป็น reward model แล้วปรับแต่ง LM ด้วย PPO เทียบกับ reward นั้น มีสามขั้นตอน คือ SFT → RM → PPO นี่คือสูตรที่ใช้ใน ChatGPT, Claude, Gemini และ aligned-LLM อื่น ๆ ทั้งหมดในช่วงปี 2023–2025

ในปี 2026 ขั้นตอน PPO ส่วนใหญ่ถูกแทนที่ด้วย DPO (Phase 10 · 08) เพราะถูกกว่าและให้ผลลัพธ์ใกล้เคียงสำหรับการปรับ alignment แต่ส่วน *reward model* ยังเป็นพื้นฐานของ Best-of-N sampler ทุกตัว pipeline RL-from-verifiable-rewards ทุกตัว และ reasoning model ทุกตัวที่ใช้ process reward model เข้าใจ RLHF ก็เท่ากับเข้าใจ alignment stack ทั้งหมด

## แนวคิด (The Concept)

![Three-stage RLHF: SFT, RM training on pairwise prefs, PPO with KL penalty](../assets/rlhf.svg)

**ขั้นที่ 1: Supervised Fine-Tuning (SFT)** เริ่มจาก base model ที่ pretrain แล้ว แล้ว fine-tune ด้วยตัวอย่างพฤติกรรมเป้าหมายที่มนุษย์เขียนขึ้น (การตอบตามคำสั่ง คำตอบที่ช่วยเหลือ ฯลฯ) ผลลัพธ์คือโมเดล $\pi_{\text{SFT}}$ ที่ *เอนเอียงไปทางพฤติกรรมที่ดี* แต่ยังมี action space ที่ไม่มีขอบเขต

**ขั้นที่ 2: การเทรน Reward Model**

- เก็บคู่ของคำตอบ $(y_+, y_-)$ สำหรับ prompt $x$ ที่มนุษย์ติดป้ายว่า "y_+ ถูกเลือกเหนือกว่า y_-"
- เทรน reward model $R_\phi(x, y)$ ให้กำหนดคะแนนสูงกว่าให้กับ $y_+$
- Loss: **Bradley-Terry pairwise logistic**:

  $L(\phi) = -\mathbb{E}[ \log \sigma(R_\phi(x, y_+) - R_\phi(x, y_-)) ]$

  $\sigma$ คือ sigmoid ผลต่างของ reward บ่งบอกถึง log-odds ของความชอบ BT เป็นมาตรฐานตั้งแต่ปี 1952 (Bradley-Terry) และเป็นตัวเลือกหลักใน RLHF สมัยใหม่

- $R_\phi$ มักจะเริ่มต้นจากโมเดล SFT โดยเพิ่ม scalar head ไว้ด้านบน ใช้ transformer backbone เดียวกัน และมี linear layer เดียวทำหน้าที่ส่ง output เป็น reward

**ขั้นที่ 3: PPO เทียบกับ RM พร้อม KL penalty**

- กำหนดค่าเริ่มต้นของ policy ที่เทรนได้ $\pi_\theta$ จาก $\pi_{\text{SFT}}$ และเก็บ *reference* $\pi_{\text{ref}} = \pi_{\text{SFT}}$ ที่ถูก freeze ไว้
- Reward ที่ท้ายการตอบหนึ่งครั้ง $y$:

  $r_{\text{total}}(x, y) = R_\phi(x, y) - \beta \cdot \mathrm{KL}(\pi_\theta(\cdot \mid x) \Vert \pi_{\text{ref}}(\cdot \mid x))$

  KL penalty ป้องกันไม่ให้ $\pi_\theta$ เบี่ยงออกจาก $\pi_{\text{SFT}}$ ไปไกลโดยไม่มีขอบเขต มันเป็น *regularizer* ไม่ใช่ trust region แบบบังคับ $\beta$ โดยทั่วไปอยู่ที่ 0.01-0.05
- รัน PPO (Lesson 08) ด้วย reward นี้ advantage คำนวณบน trajectory ระดับ token แต่ RM ให้คะแนนเฉพาะคำตอบทั้งหมด

**ทำไมต้องใช้ KL** ถ้าไม่มี KL PPO จะหากลยุทธ์ reward-hacking ได้อย่างง่ายดาย เพราะ RM ถูกเทรนเฉพาะกับการตอบที่อยู่ในการแจกแจงเดียวกัน คำตอบที่อยู่นอกการแจกแจงอาจได้คะแนนสูงกว่าคำตอบที่มนุษย์เขียนทุกชิ้น KL ทำให้ $\pi_\theta$ อยู่ใกล้ manifold ที่ RM ถูกเทรนมา มันคือปุ่มปรับที่สำคัญที่สุดใน RLHF

**สถานะในปี 2026:**

- **DPO** (Rafailov 2023): พีชคณิตแบบ closed-form ยุบ Stage 2 และ 3 ให้เป็น supervised loss เดียวบนข้อมูลความชอบ ไม่มี RM และไม่มี PPO คุณภาพบน alignment benchmark เท่ากัน ใช้ compute เพียงส่วนเล็ก ๆ ครอบคลุมใน Phase 10 · 08
- **GRPO** (DeepSeek 2024–2025): PPO ที่ใช้ group-relative baseline แทน critic และได้ reward จาก *verifier* (โค้ดรันได้ / คำตอบคณิตศาสตร์ตรงกัน) แทน RM ที่มนุษย์เทรน เป็นวิธีหลักสำหรับ reasoning model ครอบคลุมใน Phase 9 · 12
- **Process reward models (PRMs):** ให้คะแนนผลลัพธ์บางส่วน (แต่ละขั้นของการให้เหตุผล) ใช้ได้ทั้งใน RLHF และในรูปแบบ GRPO สำหรับ reasoning
- **Constitutional AI / RLAIF:** ใช้ aligned LLM สร้างความชอบแทนมนุษย์ ช่วยขยายงบประมาณข้อมูลความชอบ

```figure
reward-model
```

## ลงมือสร้าง (Build It)

บทเรียนนี้ใช้ "prompt" และ "response" สังเคราะห์ขนาดเล็กที่แทนด้วยสตริง RM เป็นตัวให้คะแนนเชิงเส้นบนการแทนค่าแบบ bag-of-tokens ไม่มี LLM จริงอยู่ในนี้ สิ่งที่สำคัญคือ *รูปแบบ* ของ pipeline ไม่ใช่ขนาด ดู `code/main.py`

### ขั้นที่ 1: ข้อมูลความชอบสังเคราะห์

```python
PROMPTS = ["help me", "answer me", "explain this"]
GOOD_WORDS = {"clear", "specific", "kind", "thorough"}
BAD_WORDS = {"vague", "rude", "wrong", "short"}

def make_pair(rng):
    x = rng.choice(PROMPTS)
    y_good = rng.choice(list(GOOD_WORDS)) + " " + rng.choice(list(GOOD_WORDS))
    y_bad = rng.choice(list(BAD_WORDS)) + " " + rng.choice(list(BAD_WORDS))
    return (x, y_good, y_bad)
```

ในการ RLHF จริง ขั้นนี้จะถูกแทนที่ด้วยผู้ติดป้ายที่เป็นมนุษย์ แต่รูปแบบ `(prompt, preferred_response, rejected_response)` ยังคงเหมือนเดิม

### ขั้นที่ 2: Bradley-Terry reward model

คะแนนเชิงเส้น: `R(x, y) = w · bag(y)` เทรนเพื่อลด BT pairwise log-loss:

```python
def rm_train_step(w, x, y_pos, y_neg, lr):
    r_pos = dot(w, bag(y_pos))
    r_neg = dot(w, bag(y_neg))
    p = sigmoid(r_pos - r_neg)
    for tok, cnt in bag(y_pos).items():
        w[tok] += lr * (1 - p) * cnt
    for tok, cnt in bag(y_neg).items():
        w[tok] -= lr * (1 - p) * cnt
```

หลังจากอัปเดตไม่กี่ร้อยครั้ง `w` จะให้น้ำหนักบวกกับ token ของคำดี และน้ำหนักลบกับ token ของคำไม่ดี

### ขั้นที่ 3: policy แบบ PPO ที่อยู่บน RM

policy ของเราที่เป็นของเล่นจะสร้าง token เดียวจากคำศัพท์ เราให้คะแนน token นั้นด้วย RM คำนวณ $\log \pi_\theta(\text{token} \mid \text{prompt})$ เพิ่ม KL-to-reference penalty แล้วใช้ clipped PPO surrogate

```python
def rlhf_step(theta, ref, w, prompt, rng, eps=0.2, beta=0.1, lr=0.05):
    logits_theta = policy_logits(theta, prompt)
    probs = softmax(logits_theta)
    token = sample(probs, rng)
    logits_ref = policy_logits(ref, prompt)
    probs_ref = softmax(logits_ref)
    reward = dot(w, bag([token])) - beta * kl(probs, probs_ref)
    # ppo-style update on theta, treating reward as the return
    ...
```

### ขั้นที่ 4: ติดตาม KL

ติดตามค่าเฉลี่ย $\mathrm{KL}(\pi_\theta \Vert \pi_{\text{ref}})$ ทุกการอัปเดต ถ้ามันขยับเกิน `~5-10` (per-response KL หน่วยเป็น nats รวมทุก token ซึ่งเป็นหน่วยที่ TRL บันทึก) แสดงว่า policy เบี่ยงไปไกลจาก $\pi_{\text{SFT}}$ มาก ไม่ว่าจะเป็นเพราะ $\beta$ ต่ำเกินไป (ให้เพิ่มค่าเพื่อดึง policy กลับ) หรือ reward hacking กำลังเริ่มต้น นี่คือเครื่องมือวินิจฉัยอันดับหนึ่งใน RLHF จริง

### ขั้นที่ 5: สูตรการใช้งานจริงด้วย TRL

เมื่อเข้าใจ pipeline ของเล่นแล้ว นี่คือลูปเดียวกันในรูปแบบที่ผู้ใช้ library เขียนจริง Hugging Face [TRL](https://huggingface.co/docs/trl) คือ implementation อ้างอิง `RewardTrainer` สำหรับ Stage 2 และ `PPOTrainer` (มี KL-to-reference อยู่ในตัว) สำหรับ Stage 3

```python
# Stage 2: reward model from pairwise preferences
from trl import RewardTrainer, RewardConfig
from transformers import AutoModelForSequenceClassification, AutoTokenizer

tok = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B-Instruct")
rm = AutoModelForSequenceClassification.from_pretrained(
    "meta-llama/Llama-3.1-8B-Instruct", num_labels=1
)

# dataset rows: {"prompt", "chosen", "rejected"} — Bradley-Terry format
trainer = RewardTrainer(
    model=rm,
    tokenizer=tok,
    train_dataset=preference_data,
    args=RewardConfig(output_dir="./rm", num_train_epochs=1, learning_rate=1e-5),
)
trainer.train()
```

```python
# Stage 3: PPO against the RM with KL penalty to the SFT reference
from trl import PPOTrainer, PPOConfig, AutoModelForCausalLMWithValueHead

policy = AutoModelForCausalLMWithValueHead.from_pretrained("./sft-checkpoint")
ref    = AutoModelForCausalLMWithValueHead.from_pretrained("./sft-checkpoint")  # frozen

ppo = PPOTrainer(
    config=PPOConfig(learning_rate=1.41e-5, batch_size=64, init_kl_coef=0.05,
                     target_kl=6.0, adap_kl_ctrl=True),
    model=policy, ref_model=ref, tokenizer=tok,
)

for batch in dataloader:
    responses = ppo.generate(batch["query_ids"], max_new_tokens=128)
    rewards   = rm(torch.cat([batch["query_ids"], responses], dim=-1)).logits[:, 0]
    stats     = ppo.step(batch["query_ids"], responses, rewards)
    # stats includes: mean_kl, clip_frac, value_loss — the three PPO diagnostics
```

library ทำสามอย่างให้คุณ `adap_kl_ctrl=True` ใช้ตารางปรับ β แบบ adaptive ถ้า KL ที่สังเกตได้เกิน `target_kl` β จะเพิ่มเป็นสองเท่า ถ้าต่ำกว่าครึ่งหนึ่ง β จะลดลงครึ่งหนึ่ง โดยธรรมเนียมแล้ว reference model ต้องถูก freeze คุณต้องไม่ให้พารามิเตอร์ไปใช้ร่วมกับ `policy` โดยไม่ตั้งใจ และ value head อยู่บน backbone เดียวกับ policy (`AutoModelForCausalLMWithValueHead` แนบ scalar MLP head) ซึ่งเป็นเหตุผลที่ TRL รายงาน `policy/kl` และ `value/loss` แยกกัน

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **Over-optimization / reward hacking** RM ไม่สมบูรณ์ $\pi_\theta$ จะหาคำตอบเชิงปฏิปักษ์ที่ได้คะแนนสูงแต่ไม่ดี อาการคือ reward พุ่งขึ้นเรื่อย ๆ ขณะที่คะแนนประเมินจากมนุษย์คงที่หรือลดลง วิธีแก้: หยุดก่อนกำหนด เพิ่ม $\beta$ หรือขยายข้อมูลเทรน RM
- **Length hacking** RM ที่เทรนจากคำตอบที่ช่วยเหลือมักให้รางวัลความยาวโดยนัย policy จึงเรียนรู้การเติมคำให้ยาวขึ้น วิธีแก้: reward ที่ normalize ตามความยาว หรือ RLAIF ที่ใช้ RM ที่รับรู้ความยาว
- **RM ที่เล็กเกินไป** RM ต้องมีขนาดอย่างน้อยเท่ากับ policy RM ขนาดเล็กไม่สามารถให้คะแนนผลลัพธ์ของ policy ได้อย่างถูกต้อง
- **การปรับ KL** β ต่ำเกินไปทำให้ drift และ reward hacking β สูงเกินไปทำให้ policy แทบไม่เปลี่ยน เทคนิคมาตรฐานคือ β แบบ *adaptive* ที่เล็งไปยัง KL คงที่ในแต่ละ step
- **Noise ของข้อมูลความชอบ** ประมาณ 30% ของป้ายจากมนุษย์มีสัญญาณรบกวนหรือกำกวม ปรับได้โดยเทรน RM บนข้อมูลที่กรองตามความเห็นตรงกัน หรือใช้ temperature บน BT
- **ปัญหา off-policy** ข้อมูล PPO จะ off-policy เล็กน้อยหลัง epoch แรก ให้ติดตามสัดส่วน clip เหมือนใน Lesson 08

## การนำไปใช้ (Use It)

RLHF ในปี 2026 มีหลายชั้น:

| ชั้น | เป้าหมาย | วิธีการ |
|-------|--------|--------|
| การทำตามคำสั่ง ความช่วยเหลือ ความไม่เป็นอันตราย | Alignment | DPO (Phase 10 · 08) ได้รับความนิยมมากกว่า RLHF-PPO |
| ความถูกต้องในการให้เหตุผล (คณิตศาสตร์ โค้ด) | Capability | GRPO ที่มี verifier reward (Phase 9 · 12) |
| งานหลายขั้นตอนระยะยาว | Agentic | PPO / GRPO ที่มี process reward model ต่อขั้นตอน |
| พฤติกรรมความปลอดภัยและการปฏิเสธ | Safety | RLHF-PPO ที่มี safety RM แยกต่างหาก หรือ Constitutional AI |
| Best-of-N ตอน inference | Alignment แบบเร็ว | ใช้ RM ตอน decode ไม่ต้องเทรน policy |
| Reward distillation | Inference compute | เทรน "reward head" ขนาดเล็กบน LM ที่ freeze ไว้ |

RLHF คือ *วิธีหลัก* ในช่วงปี 2022–2024 ในปี 2026 pipeline การ alignment ระดับ production ใช้ DPO เป็นหลัก และใช้ PPO เฉพาะขั้นที่ต้องการ RM จำนวนมากหรือขั้นที่สำคัญต่อความปลอดภัย

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-rlhf-architect.md`:

```markdown
---
name: rlhf-architect
description: Design an RLHF / DPO / GRPO alignment pipeline for a language model, including RM, KL, and data strategy.
version: 1.0.0
phase: 9
lesson: 9
tags: [rl, rlhf, alignment, llm]
---

Given a base LM, a target behavior (alignment / reasoning / refusal / agent), and a preference or verifier budget, output:

1. Stage. SFT? RM? DPO? GRPO? With justification.
2. Preference or verifier source. Humans, AI feedback, rule-based, unit-test-pass, or reward distillation.
3. KL strategy. Fixed β, adaptive β, or DPO (implicit KL).
4. Diagnostics. Mean KL, reward stability, over-optimization guard (holdout human eval).
5. Safety gate. Red-team set, refusal rate, safety RM separate from helpfulness RM.

Refuse to ship RLHF-PPO without a KL monitor. Refuse to use an RM smaller than the target policy. Refuse length-only rewards. Flag any pipeline that does not hold back a blind human-eval set as lacking over-optimization protection.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เทรน Bradley-Terry reward model ใน `code/main.py` บนคู่ความชอบสังเคราะห์ 500 คู่ วัด pairwise accuracy บนคู่ที่เก็บไว้ทดสอบ 100 คู่ ควรเกิน 90%
2. **ปานกลาง** รันลูป toy PPO-RLHF ด้วย $\beta \in \lbrace 0.0, 0.1, 1.0 \rbrace$ สำหรับแต่ละชุด พล็อต RM score เทียบกับ KL-to-reference ตามการอัปเดต ชุดไหนเกิด reward hacking
3. **ยาก** ใช้งาน DPO (closed-form preference-likelihood loss) บนข้อมูลความชอบชุดเดียวกัน แล้วเปรียบเทียบกับ pipeline RLHF-PPO ในแง่ compute ที่ใช้และ RM score สุดท้ายที่ได้
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|-----------------------|
| RLHF | "Alignment RL" | pipeline สามขั้นตอนประกอบด้วย SFT + RM + PPO (Christiano 2017, Ouyang 2022) |
| Reward Model (RM) | "The scoring net" | ฟังก์ชันสเกลาร์ที่เรียนรู้มาเพื่อให้เข้ากับ preference แบบคู่ผ่าน Bradley-Terry |
| Bradley-Terry | "Pairwise logistic loss" | $P(y_+ \succ y_-) = \sigma(R(y_+) - R(y_-))$; objective มาตรฐานของ RM |
| KL penalty | "Stay near the reference" | $\beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{ref}})$ ใน reward; regularizer ที่ป้องกัน reward hacking |
| Reward hacking | "Goodhart's law" | Policy ใช้ประโยชน์จากข้อบกพร่องของ RM; อาการคือ reward เพิ่มขึ้นแต่การประเมินโดยมนุษย์คงที่ |
| RLAIF | "AI-labeled preferences" | RLHF ที่ label มาจาก LM อื่นแทนมนุษย์ |
| PRM | "Process Reward Model" | ให้คะแนนขั้นตอนการให้เหตุผลบางส่วน; ใช้ในไปป์ไลน์ reasoning |
| Constitutional AI | "Anthropic's method" | preference ที่ AI สร้างขึ้น โดยมีกฎที่ชัดเจนเป็นแนวทาง |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [Christiano et al. (2017). Deep Reinforcement Learning from Human Preferences](https://arxiv.org/abs/1706.03741) — เปเปอร์ที่เริ่มต้น RLHF
- [Ouyang et al. (2022). InstructGPT — Training language models to follow instructions with human feedback](https://arxiv.org/abs/2203.02155) — สูตรเบื้องหลัง ChatGPT
- [Stiennon et al. (2020). Learning to summarize with human feedback](https://arxiv.org/abs/2009.01325) — RLHF รุ่นแรกๆ สำหรับการสรุปความ
- [Rafailov et al. (2023). Direct Preference Optimization](https://arxiv.org/abs/2305.18290) — DPO; ค่าเริ่มต้นหลัง RLHF ในปี 2026
- [Bai et al. (2022). Constitutional AI: Harmlessness from AI Feedback](https://arxiv.org/abs/2212.08073) — RLAIF และลูป self-critique
- [Anthropic RLHF paper (Bai et al. 2022). Training a Helpful and Harmless Assistant](https://arxiv.org/abs/2204.05862) — เปเปอร์ HH
- [Hugging Face TRL library](https://huggingface.co/docs/trl) — ใช้ใน production `RewardTrainer` และ `PPOTrainer` อ่าน source ของ trainer เพื่อดูรายละเอียด adaptive-KL และ value-head
- [Hugging Face — Illustrating Reinforcement Learning from Human Feedback](https://huggingface.co/blog/rlhf) โดย Lambert, Castricato, von Werra, Havrilla — walk-through มาตรฐานของไปป์ไลน์สามขั้นตอนพร้อมไดอะแกรม
- [von Werra et al. (2020). TRL: Transformer Reinforcement Learning](https://github.com/huggingface/trl) — ไลบรารี; `examples/` มีสคริปต์ RLHF แบบ end-to-end สำหรับ Llama, Mistral และ Qwen
- [Sutton & Barto (2018). Ch. 17.4 — Designing Reward Signals](http://incompleteideas.net/book/RLbook2020.pdf) — มุมมองสมมติฐานของ reward; เป็นพื้นฐานที่จำเป็นก่อนคิดเรื่อง reward hacking
