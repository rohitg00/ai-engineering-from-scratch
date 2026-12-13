# Speculative Decoding และ EAGLE (Speculative Decoding and EAGLE)

> การสร้าง token หนึ่งตัวด้วย LLM ระดับ frontier ต้องรัน forward pass เต็มรูปแบบบนพารามิเตอร์หลายพันล้านตัว forward pass นี้มีกำลังการประมวลผลเกินความจำเป็นมาก ในส่วนใหญ่ของเวลา โมเดลขนาดเล็กกว่ามากสามารถทายตัว token ถัดไปอีก 3-5 ตัวได้ถูกต้อง และโมเดลใหญ่เพียงต้อง *ตรวจสอบ* ผลทายนั้น เมื่อการทายถูก คุณได้ 5 token ในราคาของ 1 token Speculative decoding (Leviathan et al. 2023) ทำให้สิ่งนี้เป็นจริงแบบตรงตามเป้า และ EAGLE-3 (2025) ดันอัตราการยอมรับขึ้นไปที่ประมาณ 4.5 token ต่อการ verify หนึ่งครั้ง ซึ่งให้ความเร็วขึ้น 4-5 เท่า โดยการกระจายผลลัพธ์ยังตรงกัน

**Type:** Build
**Languages:** Python (with numpy)
**Prerequisites:** Phase 10 Lesson 12 (Inference Optimization), Phase 10 Lesson 04 (Pre-training Mini-GPT)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ค่า decode throughput ของโมเดลระดับ 70B บน H100 มักอยู่ที่ 40-80 token ต่อวินาที token แต่ละตัวต้องใช้ forward pass เต็มรูปแบบที่อ่านน้ำหนักของโมเดลทั้งหมดจาก HBM คุณจะทำให้โมเดลเล็กลงไม่ได้โดยไม่เปลี่ยนผลลัพธ์ที่ออกมา คุณจะเพิ่ม batch size เกินหน่วยความจำไม่ได้ คุณติดอยู่ตรงนี้ จนกว่าจะทำให้โมเดลส่ง output ได้มากกว่าหนึ่ง token ต่อ forward pass หนึ่งครั้ง

การสร้างแบบ autoregressive ดูเหมือนทำงานแบบ serial โดยธรรมชาติ: `x_{t+1} = sample(p(· | x_{1:t}))` แต่ยังมีโอกาสทำงานพร้อมกันอยู่ ถ้าคุณมี predictor ราคาถูกที่บอกว่า "token ถัดไปอีก 4 ตัวน่าจะเป็น [a, b, c, d]" คุณจะ verify ทั้ง 5 ตำแหน่งได้ใน **forward pass เดียวของโมเดลใหญ่** แล้วยอมรับ prefix ที่ตรงกันยาวที่สุด

Leviathan, Kalai, Matias (2023, "Fast Inference from Transformers via Speculative Decoding") ทำให้สิ่งนี้เป็นจริงแบบตรงตามเป้าด้วยกฎ accept/reject ที่ชาญฉลาด ซึ่งรักษาการกระจายการ sampling ของโมเดลเป้าหมายไว้ ได้ output การกระจายแบบเดิม เร็วขึ้น 2-4 เท่า

## แนวคิด (The Concept)

### โครงสร้างสองโมเดล

- **Target model** `M_p`: โมเดลใหญ่ ช้า และคุณภาพสูง ซึ่งเป็นตัวที่คุณต้องการ sample ออกมาจริง การกระจาย: `p(x)`
- **Draft model** `M_q`: โมเดลขนาดเล็ก เร็ว และคุณภาพต่ำกว่า การกระจาย: `q(x)` เล็กกว่า 5-30 เท่า

ในแต่ละขั้น:

1. Draft model เสนอ `K` token แบบ autoregressive: `x_1, x_2, ..., x_K ~ q`
2. Target model รัน forward pass ครั้งเดียวบนทุกตำแหน่ง `K+1` แบบขนาน โดยให้ผล `p(x_k)` สำหรับแต่ละ token ที่เสนอ
3. ยอมรับหรือปฏิเสธแต่ละ token จากซ้ายไปขวาด้วยกฎ rejection sampling ที่ปรับแล้วด้านล่าง ยอมรับ prefix ที่ตรงกันยาวที่สุด
4. ถ้ามี token ใดถูกปฏิเสธ ให้ sample token แทนจากการกระจายที่ถูกแก้ไขแล้ว แล้วหยุด ไม่เช่นนั้นให้ sample bonus token หนึ่งตัวจาก `p(· | x_1...x_K)`

ถ้า draft ตรงกับ target อย่างสมบูรณ์ คุณจะได้ K+1 token ต่อ target forward หนึ่งครั้ง ถ้า draft ผิดที่ตำแหน่งที่ 1 คุณจะได้เพียง 1 token

### กฎความถูกต้อง

Speculative decoding **พิสูจน์ได้ว่าเทียบเท่าในเชิงการกระจายกับการ sampling จาก p** กฎการปฏิเสธคือ:

```
For each drafted token x_t:
    r ~ Uniform(0, 1)
    if r < p(x_t) / q(x_t):
        accept x_t
    else:
        sample replacement from residual: (p - q)+ / ||(p - q)+||_1
        stop
```

โดยที่ `(p - q)+` หมายถึง positive part ของผลต่างแบบ pointwise เมื่อ draft กับ target เห็นตรงกัน (`p ≈ q`) อัตราการยอมรับจะเกือบ 1 เมื่อทั้งสองไม่ตรงกัน การกระจาย residual ถูกสร้างขึ้นเพื่อให้ตัวอย่างโดยรวมยังคงเป็น `p` อย่างตรงตามเป้า

**กรณี greedy** สำหรับการ sampling ที่ temperature=0 ให้เช็คแค่ว่า `argmax(p) == x_t` หรือไม่ ถ้าใช่ ให้ยอมรับ ถ้าไม่ ให้ output `argmax(p)` แล้วหยุด

### ความเร็วที่คาดหวัง

ถ้าอัตราการยอมรับระดับ token ของ draft model คือ `α` จำนวน token ที่คาดว่าจะได้ต่อ target forward หนึ่งครั้งคือ:

```math
\mathbb{E}[\text{tokens}] = \frac{1 - \alpha^{K+1}}{1 - \alpha} \qquad K = \text{draft length}, \ \alpha \in [0, 1]
```

เมื่อ `α = 0.8, K = 4` จะได้ `(1 - 0.8^5)/(1 - 0.8) = 3.36` token ต่อ forward หนึ่งครั้ง target forward หนึ่งครั้งมีต้นทุนประมาณ `cost_q * K + cost_p` (K ขั้นของ draft บวกหนึ่ง target verify) ถ้า `cost_p >> cost_q * K` อัตราส่วนความเร็วของ throughput จะเป็น `3.36× / 1 = 3.36×`

พารามิเตอร์จริงเพียงตัวเดียวคือ `α` ซึ่งขึ้นอยู่กับความสอดคล้องระหว่าง draft กับ target ทั้งหมด draft ที่ดีคือทุกอย่าง

### การเทรน Draft: Distillation

โมเดลเล็กที่สุ่มขึ้นมาจะเป็น draft ที่ไม่ดี วิธีมาตรฐานคือ distill จาก target:

1. เลือกสถาปัตยกรรมขนาดเล็ก (~1B สำหรับ target 70B, ~500M สำหรับ target 7B)
2. รัน target model บน text corpus ขนาดใหญ่ แล้วเก็บการกระจาย next-token ของมัน
3. เทรน draft ด้วย KL divergence เทียบกับการกระจายของ target (ไม่ใช่เทียบกับ token ground-truth)

ผลลัพธ์: `α` โดยทั่วไปอยู่ที่ 0.6-0.8 สำหรับ coding และ 0.7-0.85 สำหรับ chat ภาษาธรรมชาติ ความเร็วได้ 2-3 เท่าใน production

### EAGLE: Tree Drafting + การนำ Feature กลับมาใช้

Li, Wei, Zhang, Zhang (2024, "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty") สังเกตความไม่มีประสิทธิภาพสองอย่างใน speculative decoding แบบมาตรฐาน:

1. Draft ทำ K ขั้นแบบ serial โดยแต่ละขั้นใช้ทั้ง stack แต่ draft สามารถนำ feature (hidden state) ของ target จาก verify ล่าสุดกลับมาใช้ได้ เพราะ target คำนวณ representation ที่สมบูรณ์ไว้แล้ว ส่วน draft กำลังคำนวณใหม่ตั้งแต่ศูนย์
2. Draft ให้ output เป็นเส้นตรง ถ้า draft สามารถให้ output เป็น *tree* ของตัวเลือก (แต่ละ node มีการทายหลายแบบ) forward pass เดียวของ target ก็สามารถ verify หลาย path ของตัวเลือกพร้อมกันผ่าน tree attention mask และเลือก branch ที่ยอมรับได้ยาวที่สุด

การเปลี่ยนแปลงของ EAGLE-1:
- Input ของ draft = final hidden state ของ target ที่ตำแหน่ง t ไม่ใช่ token ดิบ
- สถาปัตยกรรม draft = transformer decoder layer เดียว (ไม่ใช่โมเดลเล็กแยกต่างหาก)
- Output = tree ที่มีตัวเลือก K = 4-8 ตัวต่อความลึก โดยความลึก 4-6

EAGLE-2 (2024) เพิ่ม dynamic tree topology: tree จะกว้างขึ้นตรงที่ draft ไม่มั่นใจ และแคบลงตรงที่ draft มั่นใจ ช่วยเพิ่ม `α_effective` โดยไม่เพิ่มต้นทุนของ verify

EAGLE-3 (Li et al. 2025, "EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test") ตัดการพึ่งพา feature ของชั้นบนสุดที่กำหนดตายตัวออก และเทรน draft ด้วย loss ใหม่ที่เรียกว่า "test-time simulation" โดย draft จะถูกเทรนด้วย output ที่ตรงกับการกระจายตอนทดสอบของ target แทนที่จะเป็นการกระจายตอนเทรนแบบ teacher-forced อัตราการยอมรับเพิ่มจาก 0.75 (EAGLE-2) เป็น 0.82 (EAGLE-3) และจำนวน token เฉลี่ยต่อ verify จาก 3.0 เป็น 4.5 ตัวเลขเหล่านี้มาจาก reference setup เพียงชุดเดียว การยอมรับขึ้นอยู่กับคู่โมเดล tree ของ draft และ traffic: Phase 10 · 15 ระบุ 0.88 ถึง 0.92 ต่อ token ของ accepted path ใน chat benchmark และ Phase 17 · 05 วางแผนไว้ที่ 0.6 ถึง 0.8 สำหรับ general chat ใน production

### การตรวจสอบด้วย Tree Attention

เมื่อ draft ให้ output เป็น tree target model จะ verify tree นั้นใน forward pass เดียว โดยใช้ **tree attention mask** ซึ่งเป็น causal mask ที่เข้ารหัสโครงสร้าง tree แทนที่จะเป็นเส้นตรงล้วน ๆ แต่ละ token จะ attend เฉพาะ ancestor ของตัวเองใน tree การ verify ยังคงเป็น forward หนึ่งครั้งและ matmul หนึ่งครั้ง mask เชิงโครงสร้างใช้ KV entry เพิ่มแค่ไม่กี่ตัว

```
        root
       /    \
      a      b
     / \    / \
    c  d   e   f
```

ถ้า `a, b` คือตัวเลือกของ token แรกที่แข่งขันกัน และ `c, d, e, f` คือตัวเลือกของ token ที่สอง ตำแหน่งทั้งหกจะถูก verify ใน forward pass เดียว output คือ prefix ที่ยาวที่สุดตาม accepted path ใดก็ได้

### เมื่อไรที่ได้ผล เมื่อไรที่ไม่ได้ผล

**ได้ผล:**
- Chat / completion ที่มีข้อความคาดเดาได้ (code, ภาษาอังกฤษทั่วไป, output ที่มีโครงสร้าง) `α` จะสูง
- การตั้งค่าที่มี compute ของ GPU เหลือใช้ระหว่าง decode (ช่วง memory-bound) Tree drafting ใช้ FLOPs ที่มีอยู่

**ไม่ได้ผล / ไม่ได้ประโยชน์:**
- Output ที่สุ่มสูง (creative writing ที่ temperature สูง) `α` จะลดลงสู่ `1/|vocab|`
- Batch serving ที่มี concurrency สูงมาก เพราะ batching ใช้ FLOPs เต็มอยู่แล้ว เหลือที่ว่างน้อยสำหรับ tree verification
- โมเดล target ขนาดเล็กมากที่ draft ไม่ได้เล็กกว่าเท่าไร

ทีม production มักรายงานความเร็ว wall-clock ที่ 2-3 เท่าสำหรับ chat, 3-5 เท่าสำหรับการสร้าง code และแทบไม่ได้อะไรเลยสำหรับ creative writing

```figure
speculative-decoding
```

## ลงมือสร้าง (Build It)

`code/main.py`:

- `speculative_decode(target, draft, prompt, K, temperature)` อ้างอิงที่เขียนกฎการปฏิเสธแบบตรงตามเป้า และตรวจสอบว่ามันรักษาการกระจายของ target ไว้ (empirical KL < 0.01 เทียบกับการ sampling target แบบปกติ)
- EAGLE-style tree drafter ที่สร้าง tree ความลึก K ด้วยการแตกกิ่งแบบ top-p
- ตัวสร้าง tree attention mask ที่ให้ causal pattern ที่ถูกต้องสำหรับ verifier
- Acceptance-rate harness ที่รันทั้งสองแบบบน LM ขนาดเล็ก (distill GPT-2-small หนึ่งตัวจาก target GPT-2-medium)

```python
def speculative_step(p_target, q_draft, K, temperature=1.0):
    """One round of speculative decoding. Returns list of accepted tokens."""
    # 1. Draft K tokens
    draft_tokens = []
    q_dists = []
    state = draft_state_init()
    for _ in range(K):
        probs = softmax(q_draft(state) / temperature)
        t = np.random.choice(len(probs), p=probs)
        draft_tokens.append(t)
        q_dists.append(probs)
        state = draft_step(state, t)

    # 2. Target computes p at every drafted position + 1 extra
    p_probs_all = target_forward_batched(p_target, draft_tokens, temperature)

    # 3. Accept/reject left-to-right
    accepted = []
    for k, tok in enumerate(draft_tokens):
        r = np.random.uniform()
        if r < p_probs_all[k][tok] / q_dists[k][tok]:
            accepted.append(tok)
        else:
            residual = np.maximum(p_probs_all[k] - q_dists[k], 0)
            residual /= residual.sum()
            accepted.append(np.random.choice(len(residual), p=residual))
            return accepted
    # 4. All K accepted → sample bonus token from target
    accepted.append(np.random.choice(len(p_probs_all[-1]), p=p_probs_all[-1]))
    return accepted
```

## การใช้งาน (Use It)

- **vLLM** และ **SGLang** มาพร้อม speculative decoding เป็นฟีเจอร์หลัก ใน vLLM ให้ส่ง `--speculative-config` เป็น JSON object ที่มี `method`, `model` และ `num_speculative_tokens` ส่วน EAGLE-3 คือ `"method": "eagle3"`
- **NVIDIA TensorRT-LLM** รองรับ Medusa และ EAGLE tree โดยตรง
- **Reference draft model**: `Qwen/Qwen3-0.6B` (draft สำหรับ Qwen3-32B), `meta-llama/Llama-3.2-1B-Instruct` (draft สำหรับ Llama 3.x 70B)
- **Medusa heads** (Cai et al. 2024, "Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads"): แทนที่จะใช้ draft model ให้เพิ่ม prediction head แบบขนาน K ตัวเข้าไปในตัว target เอง นำไปใช้งานได้ง่ายกว่า แต่อัตราการยอมรับต่ำกว่า EAGLE เล็กน้อย

## การนำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-speculative-tuning.md` ซึ่งเป็น skill ที่วิเคราะห์ workload ของโมเดล target และเลือกค่า: draft model, K (ความยาวของ draft), ความกว้างของ tree, temperature และเวลาที่ควร fallback ไปใช้ plain decode

## แบบฝึกหัด (Exercises)

1. ลงมือเขียนกฎการปฏิเสธแบบตรงตามเป้าและตรวจสอบเชิงประจักษ์ รัน 10K ตัวอย่างผ่าน `speculative_decode` และผ่านการ sampling target แบบปกติ แล้วคำนวณ TV distance ระหว่างการกระจาย output ทั้งสอง ค่าควรน้อยกว่า 0.01

2. คำนวณสูตรความเร็ว กำหนด `α` และ `K` ให้คงที่ แล้ววาดกราฟจำนวน token ที่คาดว่าจะได้ต่อ target forward หนึ่งครั้ง หาค่า $K$ ที่เหมาะที่สุดสำหรับ $\alpha \in \lbrace 0.5, 0.7, 0.9 \rbrace$

3. เทรน draft ขนาดเล็ก เอา target GPT-2 ขนาด 124M แล้ว distill draft GPT-2 ขนาด 30M จาก 100M token ด้วย KL loss วัด `α` บน text ที่ไม่ได้ใช้เทรน ค่าที่คาดไว้คือ 0.6-0.7

4. ลงมือเขียน EAGLE-style tree drafting แทนที่จะเป็นเส้นตรง ให้ draft ให้ output เป็น top-3 branch ในแต่ละความลึก สร้าง tree attention mask แล้วตรวจสอบว่า target ยอมรับ branch ที่ถูกต้องยาวที่สุด

5. วัดโหมดความล้มเหลว รัน speculative decode ที่ temperature=1.5 (ความสุ่มสูง) แสดงว่า α ลดลงจนเหลือน้อย และอัลกอริทึมช้ากว่า plain decode เพราะ overhead ของ draft
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|------------------------|
| โมเดลเป้าหมาย (Target model) | "โมเดลตัวใหญ่" | โมเดลที่ช้าแต่มีคุณภาพสูง ซึ่งคุณต้องการดึงตัวอย่างจาก (การแจกแจง p) |
| โมเดลร่าง (Draft model) | "ตัวทำนายล่วงหน้า" | ตัวทำนายขนาดเล็กและเร็ว (การแจกแจง q); เล็กกว่า 5-30 เท่า |
| K / ความยาวร่าง (draft length) | "มองไปข้างหน้า" | จำนวน token ที่ทำนายไว้ต่อหนึ่งรอบการตรวจสอบ |
| α / อัตราการยอมรับ (acceptance rate) | "อัตราการโดน" | ความน่าจะเป็นต่อ token ที่ข้อเสนอของโมเดลร่างจะถูกยอมรับ |
| กฎการปฏิเสธแบบแม่นยำ (Exact rejection rule) | "การทดสอบการยอมรับ" | การเปรียบเทียบ r < p/q ที่รักษาการแจกแจงของโมเดลเป้าหมายไว้ |
| การแจกแจงส่วนที่เหลือ (Residual distribution) | "p-q ที่ปรับแก้แล้ว" | (p - q)+ / ||(p - q)+||_1 คือการแจกแจงที่ใช้สุ่มตัวอย่างเมื่อถูกปฏิเสธ |
| การร่างแบบต้นไม้ (Tree drafting) | "การทำนายแบบแตกกิ่ง" | โมเดลร่างให้ผลลัพธ์เป็นโครงสร้างต้นไม้ของตัวเลือก ซึ่งตรวจสอบได้ในรอบเดียวด้วย tree-structured attention mask |
| Tree attention mask | "มาสก์เชิงโทโพโลยี" | causal mask ที่เข้ารหัสโครงสร้างต้นไม้ เพื่อให้แต่ละโหนดให้ความสนใจเฉพาะบรรพบุรุษของมัน |
| Medusa heads | "หัวทำนายขนาน" | K หัวทำนายเพิ่มเติมบนตัวโมเดลเป้าหมายเอง ไม่มีโมเดลร่างแยกต่างหาก |
| การใช้ feature ซ้ำของ EAGLE (EAGLE feature reuse) | "การร่างจาก hidden state" | input ของโมเดลร่างคือ hidden state ตัวสุดท้ายของโมเดลเป้าหมาย ไม่ใช่ token ดิบ ซึ่งทำให้โมเดลร่างเล็กลง |
| Test-time simulation loss | "การเทรน EAGLE-3" | เทรนโมเดลร่างด้วยเอาต์พุตที่ตรงกับการแจกแจงของโมเดลเป้าหมายตอนทดสอบ ไม่ใช่ teacher forcing |

## อ่านเพิ่มเติม (Further Reading)

- [Leviathan, Kalai, Matias, 2023 — "Fast Inference from Transformers via Speculative Decoding"](https://arxiv.org/abs/2211.17192) — กฎการปฏิเสธแบบแม่นยำ และการวิเคราะห์ความเร็วเชิงทฤษฎี
- [Chen, Borgeaud, Irving et al., 2023 — "Accelerating Large Language Model Decoding with Speculative Sampling"](https://arxiv.org/abs/2302.01318) — เปเปอร์ speculative sampling ที่เผยแพร่พร้อมกันจาก DeepMind
- [Cai, Li, Geng, Wang, Wang, Zhu, Dao, 2024 — "Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads"](https://arxiv.org/abs/2401.10774) — ทางเลือกแบบ parallel heads แทนโมเดลร่าง
- [Li, Wei, Zhang, Zhang, 2024 — "EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty"](https://arxiv.org/abs/2401.15077) — การใช้ feature ซ้ำและการร่างแบบต้นไม้
- [Li et al., 2024 — "EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees"](https://arxiv.org/abs/2406.16858) — โครงสร้างต้นไม้แบบไดนามิก
- [Li et al., 2025 — "EAGLE-3: Scaling up Inference Acceleration of Large Language Models via Training-Time Test"](https://arxiv.org/abs/2503.01840) — การจับคู่ระหว่างเวลาเทรนกับเวลาทดสอบ
- [Fu, Haotian, Peng et al., 2024 — "Break the Sequential Dependency of LLM Inference Using Lookahead Decoding"](https://arxiv.org/abs/2402.02057) — Jacobi/lookahead decoding ทางเลือกที่ไม่ต้องใช้ speculator
