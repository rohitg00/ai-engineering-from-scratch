# การถอดรหัสเชิงคาดการณ์ — ร่าง ตรวจสอบ แล้วทำซ้ำ (Speculative Decoding — Draft, Verify, Repeat)

> การถอดรหัสแบบ autoregressive ทำงานแบบอนุกรม แต่ละ token ต้องรอ token ก่อนหน้า การถอดรหัสเชิงคาดการณ์ทำลายห่วงโซ่นี้: โมเดลราคาถูกร่าง N token แล้วโมเดลราคาแพงตรวจสอบทั้ง N ตัวในการ forward pass เดียว เมื่อร่างถูกต้อง คุณจ่าย forward pass ใหญ่เพียงครั้งเดียวสำหรับการสร้าง N token

**Type:** Build
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 07 (GPT Causal LM), Phase 7 · 12 (KV Cache & Flash Attention)
**Time:** ~60 minutes

## ปัญหา (The Problem)

LLM ขนาด 70B ที่สุ่ม token หนึ่งตัวใช้เวลาประมาณ 30 ms บน H100 ส่วนโมเดลร่างขนาด 3B ใช้เวลาประมาณ 3 ms ถ้าให้โมเดล 3B ร่างล่วงหน้า 5 token แล้วรัน 70B *เพียงครั้งเดียว* เพื่อตรวจสอบทั้ง 5 ตัว เวลารวมคือ $5 \times 3 + 30 = 45$ ms สำหรับ token ที่ยอมรับได้สูงสุด 5 ตัว เทียบกับ `5×30 = 150 ms` สำหรับการสร้างแบบเส้นตรง นี่คือแนวคิดหลักของการถอดรหัสเชิงคาดการณ์ทั้งหมด: แลกหน่วยความจำ GPU ที่เพิ่มขึ้นเล็กน้อย (โมเดลร่าง) กับ latency ในการถอดรหัสที่ลดลง 2–4 เท่า

เทคนิคนี้ต้องรักษา distribution ไว้ให้ได้ Speculative sampling ซึ่งนำเสนอโดย Leviathan et al. (2023) และ Chen et al. ในช่วงเวลาเดียวกัน รับประกันว่าลำดับ output จะมี **การแจกแจงเหมือนกัน** กับที่โมเดลใหญ่จะสร้างได้เองทุกประการ ไม่มีการแลกกับคุณภาพ มีแค่ความเร็วที่เพิ่มขึ้น

สี่กลุ่มหลักของคู่ draft-verifier ที่ครองวงการ inference ในปี 2026:

1. **Vanilla speculative (Leviathan 2023).** โมเดลร่างแยกต่างหาก (เช่น Llama 3 1B) + ตัวตรวจสอบ (เช่น Llama 3 70B)
2. **Medusa (Cai 2024).** decoding heads หลายตัวบนตัวตรวจสอบทำนายตำแหน่ง `t+1..t+k` พร้อมกัน ไม่ต้องใช้โมเดลร่างแยก
3. **EAGLE family (Li 2024, 2025).** โมเดลร่างน้ำหนักเบาที่ใช้ hidden states ของตัวตรวจสอบซ้ำ อัตราการยอมรับใกล้เคียง vanilla มากกว่า โดยทั่วไปได้ความเร็ว 3–4 เท่า
4. **Lookahead decoding (Fu 2024).** ใช้ Jacobi iteration ไม่ต้องใช้โมเดลร่างเลย เป็น self-speculation เฉพาะทางแต่ไม่ต้องพึ่ง dependency ใดๆ

inference stack ระดับ production ทุกตัวในปี 2026 เปิดใช้ speculative decoding เป็นค่าเริ่มต้น vLLM, TensorRT-LLM, SGLang และ llama.cpp รองรับอย่างน้อย vanilla + EAGLE-2

## แนวคิด (The Concept)

### อัลกอริทึมหลัก

กำหนด verifier $M_q$ และ draft $M_p$ ที่ถูกกว่า:

1. ให้ $x_1 \ldots x_k$ เป็น prefix ที่ถอดรหัสไปแล้ว
2. **Draft**: ใช้ $M_p$ เพื่อเสนอ $d_{k+1}, d_{k+2}, \ldots, d_{k+N}$ แบบ autoregressive พร้อมความน่าจะเป็นของ draft $p_1 \ldots p_N$
3. **ตรวจสอบแบบขนาน**: รัน $M_q$ หนึ่งครั้งบน $x_1 \ldots x_k, d_{k+1}, \ldots, d_{k+N}$ ได้ความน่าจะเป็นของ verifier $q_1 \ldots q_{N+1}$ สำหรับตำแหน่ง $k+1 \ldots k+N+1$
4. **ยอมรับ/ปฏิเสธ draft token ทีละตัวจากซ้ายไปขวา**: สำหรับแต่ละ $i$ ยอมรับด้วยความน่าจะเป็น $\min(1, q_i(d_i) / p_i(d_i))$
5. เมื่อถูกปฏิเสธครั้งแรกที่ตำแหน่ง $j$: สุ่ม $t_j$ จาก distribution "residual" $(q_j - p_j)_+$ ที่ทำให้เป็นมาตรฐาน (normalize) แล้ว draft ทั้งหมดหลังจาก $j$ จะถูกทิ้ง
6. เมื่อยอมรับทั้งหมด $N$: สุ่ม token พิเศษหนึ่งตัว $t_{N+1}$ จาก $q_{N+1}$ (bonus token ฟรี)

การใช้ residual distribution คือแนวคิดทางคณิตศาสตร์ที่ทำให้ output ยังคงมีการแจกแจงตรงกับที่ $M_q$ สุ่มจากศูนย์ทุกประการ

### ปัจจัยที่กำหนด speedup

ให้ $\alpha$ = อัตราการยอมรับที่คาดหวังต่อ draft token ให้ $c$ = อัตราส่วนต้นทุนของ draft ต่อ verifier ต่อขั้นตอน:

- การสร้างแบบ naive ใช้การเรียกโมเดลใหญ่ 1 ครั้งต่อ token
- การทำ speculative ใช้การเรียกโมเดลใหญ่ 1 ครั้งต่อ $(1 - \alpha^{N+1}) / (1 - \alpha) \approx 1/(1-\alpha)$ token เมื่อ $\alpha$ สูง

กฎคร่าวๆ ที่ใช้กันทั่วไปเมื่อ $\alpha = 0.75$ และ $N = 5$: การเรียกโมเดลใหญ่ลดลง 3 เท่า ต้นทุนของ draft ถูกกว่า 5 เท่า เวลาจริงรวมลดลงประมาณ 2.5 เท่า

**$\alpha$ ขึ้นอยู่กับ:**

- draft ประมาณ verifier ได้ดีแค่ไหน ตระกูลเดียวกันและข้อมูลเทรนเดียวกันช่วยเพิ่ม $\alpha$ ได้อย่างมาก
- กลยุทธ์การถอดรหัส Greedy draft เทียบกับ greedy verifier: $\alpha$ สูง การสุ่มด้วย temperature: จับคู่ได้ยากกว่า อัตราการยอมรับลดลง
- ประเภทงาน โค้ดและ output ที่มีโครงสร้างถูกยอมรับมากกว่า (คาดเดาได้) การเขียนเชิงสร้างสรรค์แบบอิสระถูกยอมรับน้อยกว่า

### Medusa — ร่างโดยไม่ใช้โมเดลร่าง

Medusa แทนที่โมเดลร่างด้วย output heads เพิ่มเติมบน verifier ที่ตำแหน่ง `t`:

```
shared trunk → hidden h_t
    ├── head_0: predict token at t+1  (standard LM head)
    ├── head_1: predict token at t+2
    ├── head_2: predict token at t+3
    ├── head_3: predict token at t+4
```

แต่ละ head ให้ logits ของตัวเอง ตอน inference คุณสุ่มจากแต่ละ head เพื่อได้ลำดับผู้สมัคร แล้วตรวจสอบด้วย forward pass หนึ่งครั้งโดยใช้ tree-attention ที่พิจารณาการต่อเนื่องของผู้สมัครทั้งหมดพร้อมกัน

ข้อดี: ไม่ต้องมีโมเดลที่สอง ข้อเสีย: เพิ่ม trainable parameters ต้องมีขั้นตอน supervised fine-tuning (~1B tokens) และอัตราการยอมรับต่ำกว่า speculative แบบ vanilla ที่มีโมเดลร่างดีเล็กน้อย

### EAGLE — draft ที่ดีกว่าด้วยการใช้ hidden states ซ้ำ

EAGLE-1/2/3 (Li et al., 2024–2025) ทำให้โมเดลร่างเป็น transformer ขนาดเล็ก (โดยทั่วไป 1 layer) ที่รับ hidden states ของ layer สุดท้ายของ verifier เนื่องจาก draft เห็น feature representation ของ verifier การทำนายจึงสัมพันธ์กับ output distribution ของ verifier อย่างแข็งแกร่ง อัตราการยอมรับเพิ่มจากประมาณ 0.6 (vanilla) เป็น 0.85+ ตัวเลขเหล่านี้เป็นอัตราต่อ token บน chat benchmark โดยใช้ draft ที่เทรนบนข้อมูล chat ที่ตรงกัน ใน production traffic แบบผสม Phase 17 · 05 ใช้ค่าวางแผนที่ 0.6 ถึง 0.8 สำหรับ EAGLE-3 และ domain traffic อาจต่ำกว่านี้

EAGLE-3 (2025) เพิ่ม tree search เหนือผู้สมัครการต่อเนื่อง vLLM และ SGLang ใช้ EAGLE-2/3 เป็นเส้นทาง spec เริ่มต้นสำหรับ Llama 3/4 และ Qwen 3

### การทำงานของ KV cache

การตรวจสอบป้อน $N$ draft tokens เข้า verifier ในการ forward pass เดียว ซึ่งทำให้ KV cache ของ verifier ยาวขึ้น $N$ รายการ หาก draft บางตัวถูกปฏิเสธ คุณต้อง roll back cache ไปยังความยาว prefix ที่ยอมรับ

การ implement ระดับ production (`--speculative-config` ของ vLLM, LookaheadDecoder ของ TensorRT-LLM) จัดการเรื่องนี้ด้วย scratch KV buffers เขียนก่อน แล้วค่อย commit เมื่อยอมรับ ไม่ได้ยากในเชิงแนวคิด แต่ซับซ้อนในการ implement

```figure
draft-verify-tokens
```

## สร้างเอง (Build It)

ดู `code/main.py` เราจะ implement อัลกอริทึม speculative-sampling หลัก (ขั้นตอน rejection + residual distribution) ด้วย:

- "big model" ที่เป็น softmax แบบ deterministic เหนือ distribution ที่เขียนมือ (เพื่อให้ตรวจสอบคณิตศาสตร์การยอมรับได้เชิงวิเคราะห์)
- "draft model" ที่เป็นการรบกวนของ big model
- ลูปยอมรับ/ปฏิเสธที่ให้ marginal distribution เดียวกับการสุ่มตรงจาก verifier

`code/main.rs` เป็นพอร์ต Rust ที่มีฟังก์ชันและเดโมเดียวกัน ใช้เฉพาะ standard library ตัวเลขสุ่มจะต่างจากของ Python แต่ข้อสรุปที่พิมพ์ออกมาเหมือนกัน

```bash
python3 code/main.py
rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson
```

### ขั้นที่ 1: ขั้นตอน rejection

```python
def accept_or_reject(q_prob, p_prob, draft_token, u):
    ratio = q_prob / p_prob if p_prob > 0 else float("inf")
    return u < min(1.0, ratio)
```

`u` คือเลขสุ่มแบบ uniform `q_prob` คือความน่าจะเป็นของ verifier สำหรับ draft token `p_prob` คือความน่าจะเป็นของโมเดลร่าง ทฤษฎีบทของ Leviathan คือการตัดสินใจแบบ Bernoulli นี้ ตามด้วยการสุ่มจาก residual เมื่อถูกปฏิเสธ จะรักษา distribution ของ verifier ไว้อย่างแม่นยำ

### ขั้นที่ 2: residual distribution

```python
def residual_dist(q, p):
    raw = [max(0.0, qi - pi) for qi, pi in zip(q, p)]
    s = sum(raw)
    return [r / s for r in raw]
```

ลบ `p` ออกจาก `q` แบบ element-wise, clamp ค่าลบให้เป็นศูนย์, normalize ใหม่ สุ่มจาก distribution นี้ทุกครั้งที่ถูกปฏิเสธ

### ขั้นที่ 3: หนึ่ง speculative step

```python
def spec_step(prefix, q_model, p_model, N, rng):
    drafts = []
    p_probs = []
    ctx = list(prefix)
    for _ in range(N):
        p_dist = p_model(ctx)
        d = sample(p_dist, rng)
        drafts.append(d)
        p_probs.append(p_dist[d])
        ctx.append(d)

    q_dists = [q_model(prefix + drafts[:i]) for i in range(N + 1)]

    for i, d in enumerate(drafts):
        u = rng.random()
        q_prob = q_dists[i][d]
        p_prob = p_probs[i]
        if u < min(1.0, q_prob / p_prob if p_prob > 0 else float("inf")):
            prefix = prefix + [d]
        else:
            res = residual_dist(q_dists[i], p_model(prefix))
            prefix = prefix + [sample(res, rng)]
            return prefix
    prefix = prefix + [sample(q_dists[N], rng)]
    return prefix
```

ยอมรับห้าตัว → bonus หนึ่งตัว → ได้หก token จากการรัน verifier หนึ่งครั้ง

### ขั้นที่ 4: วัดอัตราการยอมรับ

รัน speculative step 10,000 ครั้งที่ระดับคุณภาพ draft ต่างๆ พล็อตอัตราการยอมรับเทียบกับ KL divergence ระหว่าง distribution ของ draft กับ verifier คุณควรเห็นความสัมพันธ์แบบ monotone ที่ชัดเจน

### ขั้นที่ 5: ตรวจสอบความเท่าเทียมของ distribution

เชิงประจักษ์: histogram ของ token ที่ลูป speculative สร้างควรตรงกับ histogram ที่ได้จากการสุ่มตรงจาก verifier นี่คือทฤษฎีบทของ Leviathan ในทางปฏิบัติ การทดสอบ chi-square ยืนยันว่าอยู่ในช่วง sampling error

## ใช้งาน (Use It)

Production:

```bash
# vLLM with EAGLE
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --speculative-config '{"method": "eagle", "model": "/models/llama-3.1-eagle-70b", "draft_tensor_parallel_size": 1, "num_speculative_tokens": 5}'

# vLLM with vanilla draft model
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --speculative-config '{"method": "draft_model", "model": "meta-llama/Llama-3.2-1B-Instruct", "num_speculative_tokens": 5}'
```

TensorRT-LLM มี Medusa path ที่เร็วที่สุด ณ กลางปี 2026 `faster-whisper` ห่อหุ้ม speculative decoding สำหรับ Whisper-large ด้วย draft ขนาดเล็ก

**การเลือก draft:**

| กลยุทธ์ | เลือกใช้เมื่อ | ความเร็วที่เพิ่มขึ้น |
|----------|--------------|---------|
| Vanilla draft (ตระกูล Llama 1B/3B) | ต้องการ prototype เร็ว ไม่ต้องเทรน | 1.8–2.3× |
| Medusa heads | สามารถ fine-tune verifier ได้ | 2–3× |
| EAGLE-2 / 3 | Production ต้องการความเร็วสูงสุด | 3–4× |
| Lookahead | ไม่มี draft ไม่ต้องเทรน ไม่มี parameter เพิ่ม | 1.3–1.6× |

**เมื่อไม่ควรใช้ spec-decode:**

- การสร้างลำดับเดียวที่มี 1–5 token เพราะโอเวอร์เฮดจะกลายเป็นตัวกำหนดหลัก
- การสุ่มแบบสร้างสรรค์สุดขีด/temperature สูง ($\alpha$ ลดลง)
- deployment ที่หน่วยความจำจำกัด (โมเดลร่างเพิ่ม VRAM)

## ส่งมอบ (Ship It)

ดู `outputs/skill-spec-decode-picker.md` skill จะเลือกกลยุทธ์ speculative decoding (vanilla / Medusa / EAGLE / lookahead) และพารามิเตอร์การปรับจูน (N, draft temperature) สำหรับ inference workload ใหม่

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` ยืนยันว่า distribution ของ token จาก speculative ตรงกับ distribution จากการสุ่มตรงจาก verifier บน 50,000 token ภายใน chi-square p > 0.05
2. **ปานกลาง.** พล็อต speedup (token ต่อ forward pass ของโมเดลใหญ่) เป็นฟังก์ชันของ $N$ สำหรับ $\alpha = 0.5, 0.7, 0.85$ ระบุ $N$ ที่เหมาะสมที่สุดสำหรับแต่ละ $\alpha$ (คำใบ้: จำนวน token ที่คาดหวังต่อการเรียก verify = $(1 - \alpha^{N+1}) / (1 - \alpha)$)
3. **ยาก.** implement Medusa ขนาดเล็ก: เอา GPT capstone จากบทเรียนที่ 14 เพิ่ม LM heads อีก 3 ตัวที่ทำนายตำแหน่ง t+2, t+3, t+4 เทรนบน tinyshakespeare ด้วย joint multi-head loss เปรียบเทียบอัตราการยอมรับกับ vanilla draft ที่สร้างจากการตัด (truncate) โมเดลเดียวกัน
4. **ยาก.** implement rollback: เริ่มด้วย KV cache ของ prefix 10 token ป้อน draft token 5 ตัว จำลองการปฏิเสธที่ตำแหน่ง 3 ตรวจสอบว่าการอ่าน cache ในรอบถัดไปตรงกับ "prefix + draft ที่ยอมรับ 2 ตัวแรก"
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Draft model | "ตัวถูก" | โมเดลขนาดเล็กกว่าที่เสนอ candidate token โดยทั่วไปถูกกว่า verifier 10–50 เท่า |
| Verifier | "ตัวใหญ่" | โมเดลเป้าหมายที่เรารักษา distribution ไว้ ทำงานหนึ่งครั้งต่อ speculative step |
| Acceptance rate ($\alpha$) | "draft ทายถูกบ่อยแค่ไหน" | ความน่าจะเป็นต่อ token ที่ verifier ยอมรับ draft ปกติอยู่ที่ 0.7–0.9 |
| Residual distribution | "ตัวสำรองเมื่อถูกปฏิเสธ" | `(q - p)_+` ที่ normalize แล้ว การสุ่มจากตัวนี้เมื่อถูกปฏิเสธจะรักษา distribution ของ verifier ไว้ |
| Bonus token | "ตัวฟรี" | เมื่อ draft ทั้ง N ตัวถูกยอมรับหมด จะสุ่ม token เพิ่มอีกหนึ่งตัวจาก distribution ของ step ถัดไปของ verifier |
| Medusa | "speculative แบบไม่ใช้ draft" | หลาย LM head บน verifier ทำนายตำแหน่ง t+1..t+k พร้อมกัน |
| EAGLE | "draft จาก hidden state" | transformer draft ขนาดเล็กที่ใช้ hidden state ของ layer สุดท้ายของ verifier เป็นเงื่อนไข |
| Lookahead decoding | "Jacobi iteration" | self-speculation โดยใช้ fixed-point iteration ไม่มี draft model |
| Tree attention | "verify หลาย candidate พร้อมกัน" | การ verify แบบแตกกิ่งที่พิจารณาหลาย continuation ของ draft พร้อมกัน |
| KV rollback | "ยกเลิก draft ที่ถูกปฏิเสธ" | KV buffer ชั่วคราว commit เมื่อยอมรับ และทิ้งเมื่อปฏิเสธ |

## อ่านเพิ่มเติม (Further Reading)

- [Leviathan, Kalman, Matias (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) — อัลกอริทึมหลักและทฤษฎีบทความเท่าเทียม
- [Chen et al. (2023). Accelerating Large Language Model Decoding with Speculative Sampling](https://arxiv.org/abs/2302.01318) — งานที่เสนอแนวคิดเดียวกันพร้อมกัน มีการพิสูจน์ Bernoulli-rejection ที่ชัดเจน
- [Cai et al. (2024). Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads](https://arxiv.org/abs/2401.10774) — paper ของ Medusa การ verify ด้วย tree attention
- [Li et al. (2024). EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty](https://arxiv.org/abs/2401.15077) — EAGLE-1 draft ที่ใช้ hidden state เป็นเงื่อนไข
- [Li et al. (2024). EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees](https://arxiv.org/abs/2406.16858) — EAGLE-2 ความลึกของ tree ที่ปรับตามสถานการณ์
- [Li et al. (2025). EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test](https://arxiv.org/abs/2503.01840) — EAGLE-3
- [Fu et al. (2024). Break the Sequential Dependency of LLM Inference Using Lookahead Decoding](https://arxiv.org/abs/2402.02057) — แนวทาง lookahead ที่ไม่ใช้ draft
- [vLLM docs — Speculative Decoding](https://docs.vllm.ai/en/latest/features/spec_decode.html) — เอกสารอ้างอิงมาตรฐานสำหรับ production ที่รวมทั้งสี่กลยุทธ์ไว้ครบ
- [SafeAILab / EAGLE reference implementation](https://github.com/SafeAILab/EAGLE) — โค้ดอ้างอิงของ EAGLE-1/2/3
