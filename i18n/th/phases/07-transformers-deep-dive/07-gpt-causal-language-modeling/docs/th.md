# GPT — การเทรนโมเดลภาษาแบบ Causal (GPT — Causal Language Modeling)

> BERT มองเห็นได้ทั้งสองด้าน ส่วน GPT มองเห็นแค่อดีต causal mask คือบรรทัดโค้ดที่มีผลมากที่สุดบรรทัดหนึ่งใน AI สมัยใหม่

**Type:** Build
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 02 (Self-Attention), Phase 7 · 05 (Full Transformer), Phase 7 · 06 (BERT)
**Time:** ~75 minutes

## ปัญหา (The Problem)

โมเดลภาษาตอบคำถามเดียว: เมื่อกำหนด `t-1` token แรกมาให้ การแจกแจงความน่าจะเป็นของ token `t` เป็นอย่างไร เมื่อเทรนด้วยสัญญาณนี้ (การทำนาย next-token) คุณจะได้โมเดลที่สร้างข้อความตามอำเภอใจได้ทีละ token

หากต้องการเทรนแบบ end-to-end กับทั้งลำดับพร้อมกัน การทำนายของแต่ละตำแหน่งต้องขึ้นกับตำแหน่งก่อนหน้าเท่านั้น ไม่เช่นนั้นโมเดลจะโกงโดยการดูคำตอบไปเลย

causal mask ทำหน้าที่นี้ มันคือเมทริกซ์ upper-triangular เมทริกซ์เดียวที่มีค่า `-inf` ซึ่งบวกเข้ากับ attention score ก่อนนำไปผ่าน softmax หลัง softmax ตำแหน่งเหล่านั้นจะกลายเป็น 0 แต่ละตำแหน่งจึงสามารถ attend ได้เฉพาะตัวมันเองและตำแหน่งก่อนหน้า และเพราะใช้ mask นี้ครั้งเดียวกับทั้งลำดับ คุณจึงได้การทำนาย next-token N ครั้งแบบขนานในหนึ่ง forward pass

GPT-1 (2018), GPT-2 (2019), GPT-3 (2020), GPT-4 (2023), GPT-5 (2025), Claude, Llama, Qwen, Mistral, DeepSeek, Kimi ทั้งหมดนี้เป็น decoder-only causal transformer ที่มีลูปหลักเหมือนกัน สิ่งที่ทำให้ต่างกันคือคุณภาพของข้อมูล ขนาด และการปรับปรุงสถาปัตยกรรม รวมถึง post-training (SFT, RLHF, DPO และตัวที่สืบทอดต่อมา)

## แนวคิด (The Concept)

![Causal mask creates a triangular attention matrix](../assets/causal-attention.svg)

### mask

เมื่อกำหนดลำดับความยาว $N$ ให้สร้างเมทริกซ์ $N \times N$:

```math
M_{ij} = \begin{cases} 0 & \text{if } j \le i \\ -\infty & \text{if } j > i \end{cases}
```

บวก `M` เข้ากับ attention score ดิบก่อนผ่าน softmax $\exp(-\infty) = 0$ ตำแหน่งที่ถูก mask จึงมีน้ำหนักเป็นศูนย์ แต่ละแถวของเมทริกซ์ attention คือการแจกแจงความน่าจะเป็นเหนือตำแหน่งก่อนหน้าเท่านั้น

ต้นทุนการเขียน: การเรียก `torch.tril()` หนึ่งครั้ง เวลาในการคำนวณ: ระดับนาโนวินาที ผลต่อวงการ: ทุกอย่าง

### สามเหลี่ยมนั้นมาจากไหน

มักมีการนำเสนอ mask ว่าเป็นส่วนที่ถูกติดเพิ่มเข้ากับ attention แต่หากไล่การหาอนุพันธ์ในทิศทางกลับกัน มันจะไม่ลึกลับอีกต่อไป: attention คือการปรับปรุงครั้งที่สามของค่าเฉลี่ยแบบ prefix และสามเหลี่ยมนั้นคือขอบเขตของลูปในค่าเฉลี่ยนั้น เขียนออกมาเป็นเมทริกซ์

**ขั้นที่ 1 — ค่าเฉลี่ยแบบ prefix** สรุปแบบ causal ที่ง่ายที่สุดของลำดับ: ตำแหน่ง $i$ กลายเป็นค่าเฉลี่ยของตำแหน่ง $0 \ldots i$ เมื่อเขียนเป็นลูปคือ `out[i] = X[:i+1].mean(0)` การคำนวณเดียวกันนี้คือการคูณเมทริกซ์หนึ่งครั้ง โดยใช้เมทริกซ์ lower-triangular ที่มีค่าหนึ่ง หารแต่ละแถวด้วยจำนวนของมัน แล้วคูณ:

```python
import numpy as np

A = np.tril(np.ones((n, n)))
A = A / A.sum(axis=1, keepdims=True)
out = A @ X
```

แถว $i$ ของ $A$ คือ $[1/(i+1), \ldots, 1/(i+1), 0, \ldots, 0]$ ศูนย์เหนือเส้นทแยงคือ causality ไม่มีการ mask อนาคตออกไป เพราะอนาคตไม่เคยอยู่ในผลรวมตั้งแต่แรก

**ขั้นที่ 2 — น้ำหนักที่เรียนรู้ได้** ค่าเฉลี่ยแบบสม่ำเสมอถือว่าทุก token ในอดีตมีความเกี่ยวข้องเท่ากัน ให้แทนที่หนึ่งด้วยเมทริกซ์ score ที่เรียนรู้ได้ `S` ตอนนี้แถวไม่ได้รวมกันเป็นหนึ่งโดยโครงสร้าง ดังนั้นให้ normalize แต่ละแถวด้วย softmax แทนการหารด้วยจำนวน softmax ไม่เคยให้ผลลัพธ์เป็นศูนย์แบบเป๊ะๆ ซึ่งจะทำลาย causality เว้นแต่ score ของอนาคตจะถูกใส่เป็น `-inf` เพราะ `exp(-inf) = 0`:

```python
def softmax(x, axis):
    e = np.exp(x - np.max(x, axis=axis, keepdims=True))
    return e / e.sum(axis=axis, keepdims=True)

S = S + np.triu(np.full((n, n), -np.inf), k=1)
A = softmax(S, axis=1)
out = A @ X
```

สามเหลี่ยมเดิม เมทริกซ์ row-stochastic เดิม และ matmul เพียงหนึ่งครั้งเหมือนเดิม `-inf` mask จึงไม่ใช่กลไกใหม่ มันคือค่าศูนย์ในขั้นที่ 1 ที่ถูกแปลงไปอยู่ในโดเมนของอินพุต softmax

**ขั้นที่ 3 — น้ำหนักที่ขึ้นกับเนื้อหา** ในขั้นที่ 2 `S` ถูกกำหนดตายตัวหลังการเทรน ตำแหน่งที่ 7 จะให้น้ำหนักตำแหน่งที่ 3 เท่าเดิมเสมอ ไม่ว่า token จะพูดอะไร ให้ score ขึ้นกับตัว token เอง: `S = Q @ K.T / sqrt(d_k)` ไม่มีอะไรอื่นเปลี่ยน mask, softmax, matmul ยังเหมือนเดิมทุกประการ

สามขั้น หนึ่งสิ่งที่คงที่: เมทริกซ์ lower-triangular แบบ row-stochastic คูณกับลำดับ ค่าเฉลี่ยแบบสม่ำเสมอ น้ำหนักคงที่ที่เรียนรู้ได้ และน้ำหนักที่ขึ้นกับเนื้อหา mask ไม่เคยถูกเพิ่มเข้ามาใน attention มันสืบทอดมาจากค่าเฉลี่ยตั้งแต่แรก

```figure
mask-derivation
```

### เทรนแบบขนาน อนุมานแบบอนุกรม

การเทรน: forward pass ทั้งลำดับ `(N, d_model)` เพียงครั้งเดียว คำนวณ cross-entropy loss N ค่า (หนึ่งค่าต่อหนึ่งตำแหน่ง) รวมกัน แล้ว backprop ทำงานขนานไปตามลำดับ นี่คือเหตุผลที่การเทรน GPT สเกลได้ คุณประมวลผล 1M token ในหนึ่ง batch ด้วยการผ่าน GPU เพียงครั้งเดียว

การอนุมาน: คุณสร้างผลลัพธ์ทีละ token ป้อน `[t1, t2, t3]` ได้ `t4` ป้อน `[t1, t2, t3, t4]` ได้ `t5` ป้อน `[t1, t2, t3, t4, t5]` ได้ `t6` KV cache (บทเรียนที่ 12) เก็บ hidden state ของ `t1…tn` ไว้ เพื่อไม่ต้องคำนวณใหม่ทุกขั้น แต่ความลึกแบบอนุกรมของการอนุมานเท่ากับความยาว output นี่คือ autoregressive tax และเป็นเหตุผลที่การ decode เป็นคอขวดด้าน latency ของ LLM ทุกตัว

### loss — เลื่อนทีละหนึ่ง

เมื่อกำหนด token `[t1, t2, t3, t4]`:

- Input: `[t1, t2, t3]`
- Target: `[t2, t3, t4]`

สำหรับทุกตำแหน่ง `i` ให้คำนวณ `-log P(target_i | inputs[:i+1])` แล้วรวมกัน นี่คือ cross-entropy ของทั้งลำดับ

transformer LM ทุกตัวที่คุณเคยได้ยินมาเทรนด้วย loss นี้ ทั้ง pre-training, fine-tuning, SFT ใช้ loss เดียวกัน ต่างกันแค่ข้อมูล

### กลยุทธ์การ decode

หลังการเทรน ตัวเลือกการ sampling สำคัญกว่าที่หลายคนคิด

| วิธี | ทำอะไร | ใช้เมื่อไร |
|--------|--------------|-------------|
| Greedy | Argmax ทุกขั้น | งานที่ต้องได้ผลลัพธ์แน่นอน, code completion |
| Temperature | หาร logit ด้วย T แล้ว sample | งานสร้างสรรค์ T สูงขึ้น = ความหลากหลายมากขึ้น |
| Top-k | Sample จาก top-k token เท่านั้น | ตัดหางของ token ที่มีความน่าจะเป็นต่ำ |
| Top-p (nucleus) | Sample จากเซตที่เล็กที่สุดซึ่งความน่าจะเป็นสะสม ≥ p | ค่าเริ่มต้นตั้งแต่ปี 2020 ปรับตามรูปร่างของการแจกแจง |
| Min-p | เก็บ token ที่มี `p > min_p * max_p` | ตั้งแต่ 2024 ตัดหางยาวได้ดีกว่า top-p |
| Speculative decoding | โมเดลร่างเสนอ N token โมเดลใหญ่ตรวจสอบ | latency ลดลง 2–3 เท่า ที่คุณภาพเท่าเดิม |

ในปี 2026 min-p ร่วมกับ temperature 0.7 เป็นค่าเริ่มต้นที่สมเหตุสมผลสำหรับโมเดล open-weights Speculative decoding เป็นพื้นฐานขั้นต่ำของ production inference stack ทุกตัว

### อะไรทำให้ "สูตร GPT" ได้ผล

1. **Decoder-only** ไม่มี overhead ของ encoder หนึ่ง pass ของ attention + FFN ต่อหนึ่ง layer
2. **การสเกล** 124M → 1.5B → 175B → ล้านล้าน กฎการสเกลของ Chinchilla (บทเรียนที่ 13) บอกคุณว่าควรใช้ compute อย่างไร
3. **In-context learning** ปรากฏขึ้นที่ราว 6B–13B โมเดลทำตามตัวอย่างแบบ few-shot ได้โดยไม่ต้อง fine-tune
4. **RLHF** post-training จากความชอบของมนุษย์เปลี่ยนข้อความดิบที่ pretrain แล้วให้กลายเป็นผู้ช่วยแบบแชต
5. **Pre-norm + RoPE + SwiGLU** ทำให้การเทรนมีเสถียรภาพเมื่อสเกลขึ้น

สถาปัตยกรรมหลักแทบไม่เปลี่ยนตั้งแต่ GPT-2 สิ่งที่น่าสนใจทั้งหมดเกิดขึ้นในข้อมูล การสเกล และ post-training

```figure
causal-mask
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: causal mask

ดู `code/main.py` นี่คือบรรทัดเดียว:

```python
def causal_mask(n):
    return [[0.0 if j <= i else float("-inf") for j in range(n)] for i in range(n)]
```

บวกเข้ากับ attention score ก่อนผ่าน softmax นี่คือกลไกทั้งหมด

### ขั้นที่ 2: โมเดล GPT แบบ 2 layer

ซ้อน decoder block สองชั้น (masked self-attention + FFN ไม่มี cross-attention) เพิ่ม token embedding, positional encoding และ unembedding (ผูกน้ำหนักกับ token embedding matrix ซึ่งเป็นเทคนิคมาตรฐานตั้งแต่ GPT-2)

### ขั้นที่ 3: การทำนาย next-token แบบ end-to-end

บน vocab ของเล่นขนาด 20 token ให้สร้าง logit ทุกตำแหน่ง คำนวณ cross-entropy loss เทียบกับ target แบบเลื่อนทีละหนึ่ง ไม่มี gradient นี่เป็นการตรวจสอบความถูกต้องของ forward pass เท่านั้น

### ขั้นที่ 4: sampling

เขียน greedy, temperature, top-k, top-p, min-p รันแต่ละตัวกับ prompt คงที่แล้วเปรียบเทียบผลลัพธ์ ฟังก์ชัน sampling ใช้เพียง 10 บรรทัด

## วิธีใช้งาน (Use It)

PyTorch ในแบบฉบับปี 2026:

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
model = AutoModelForCausalLM.from_pretrained("meta-llama/Llama-3.2-3B-Instruct")
tok = AutoTokenizer.from_pretrained("meta-llama/Llama-3.2-3B-Instruct")

prompt = "Attention is all you need because"
inputs = tok(prompt, return_tensors="pt")
out = model.generate(
    **inputs,
    max_new_tokens=64,
    temperature=0.7,
    top_p=0.9,
    do_sample=True,
)
print(tok.decode(out[0]))
```

เบื้องหลัง `generate()` รัน forward pass ดึง logit ของตำแหน่งสุดท้าย sample token ถัดไป ต่อท้าย แล้วทำซ้ำ production inference stack ของ LLM ทุกตัว (vLLM, TensorRT-LLM, llama.cpp, Ollama, MLX) ใช้ลูปเดียวกันนี้ แต่มีการปรับแต่งอย่างหนัก เช่น batched prefill, continuous batching, การแบ่งหน้าของ KV cache และ speculative decoding

**GPT กับ BERT บรรทัดเดียวต่อตัว:** GPT ทำนาย $P(x_t \mid x_{<t})$ ส่วน BERT ทำนาย $P(x_{\text{masked}} \mid x_{\text{unmasked}})$ loss เป็นตัวกำหนดว่าโมเดลสามารถ generate ได้หรือไม่

## นำไปใช้จริง (Ship It)

ดู `outputs/skill-sampling-tuner.md` skill นี้เลือกพารามิเตอร์ sampling สำหรับงาน generation ใหม่ และแจ้งเตือนเมื่อจำเป็นต้องใช้การ decode แบบกำหนดผลได้แน่นอน

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` และตรวจสอบว่า causal attention matrix เป็น lower-triangular หลัง softmax ตรวจสอบแบบสุ่ม: แถว 3 ควรมีน้ำหนักเฉพาะคอลัมน์ 0–3
2. **ปานกลาง** เขียน beam search ที่ความกว้าง 4 เปรียบเทียบ perplexity ของ beam-4 กับ greedy บน prompt สั้น 10 ตัว beam ชนะเสมอหรือไม่ (คำใบ้: มักเป็นจริงสำหรับการแปล ไม่ใช่แชตปลายเปิด)
3. **ยาก** เขียน speculative decoding โดยใช้โมเดล 2 layer ขนาดเล็กเป็นตัวร่าง และโมเดล 6 layer เป็นตัวตรวจสอบ วัด wall-clock speedup จาก 100 completion ที่มีความยาว 64 ยืนยันว่า output ตรงกับ greedy ของตัวตรวจสอบ
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|-----------------------|
| Causal mask | "สามเหลี่ยม" | เมทริกซ์สามเหลี่ยมบน `-inf` ที่บวกเข้ากับ attention score เพื่อให้ตำแหน่ง `i` มองเห็นได้เฉพาะตำแหน่ง `≤ i` เท่านั้น |
| Next-token prediction | "loss" | ค่า cross-entropy ระหว่าง distribution ของโมเดลกับ token ถัดไปที่ถูกต้อง ณ ทุกตำแหน่ง |
| Autoregressive | "สร้างทีละตัว" | นำ output ย้อนกลับมาเป็น input; การประมวลผลขนานทำได้เฉพาะตอนเทรน ไม่ใช่ตอน generate |
| Logits | "คะแนนก่อน softmax" | output ดิบของ LM head ก่อนผ่าน softmax; การ sampling ทำบนค่าเหล่านี้ |
| Temperature | "ปุ่มปรับความสร้างสรรค์" | หาร logits ด้วย $T$; $T \to 0$ = greedy, $T \to \infty$ = uniform |
| Top-p | "nucleus sampling" | ตัด distribution ให้เหลือเซตที่เล็กที่สุดซึ่งผลรวมถึง $\ge p$; sample จากส่วนที่เหลือ |
| Min-p | "ดีกว่า top-p" | เก็บ token ที่ `p ≥ min_p × max_p`; จุดตัดปรับตามความแหลมของ distribution |
| Speculative decoding | "draft + verify" | โมเดลราคาถูกเสนอ N token; โมเดลใหญ่ verify แบบขนาน |
| Teacher forcing | "เทคนิคตอนเทรน" | ตอนเทรน ป้อน token ก่อนหน้าที่ถูกต้องจริง ไม่ใช่ค่าที่โมเดลทำนาย เป็นมาตรฐานของทุก seq2seq LM |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [Radford et al. (2018). Improving Language Understanding by Generative Pre-Training](https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf) — GPT-1.
- [Radford et al. (2019). Language Models are Unsupervised Multitask Learners](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) — GPT-2.
- [Brown et al. (2020). Language Models are Few-Shot Learners](https://arxiv.org/abs/2005.14165) — GPT-3 และ in-context learning.
- [Leviathan, Kalman, Matias (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) — เปเปอร์เรื่อง spec decoding.
- [HuggingFace `modeling_llama.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/llama/modeling_llama.py) — โค้ดอ้างอิงมาตรฐานของ causal LM.
