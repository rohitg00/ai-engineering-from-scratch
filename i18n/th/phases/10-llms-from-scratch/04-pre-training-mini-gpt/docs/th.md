# การเทรนโมเดล GPT ขนาดเล็ก (124M พารามิเตอร์) ล่วงหน้า (Pre-Training a Mini GPT (124M Parameters))

> GPT-2 Small มี 124 ล้านพารามิเตอร์ ประกอบด้วย transformer 12 layer, attention head 12 ตัว และ embedding ขนาด 768 มิติ คุณสามารถเทรนโมเดลนี้ตั้งแต่ศูนย์บน GPU ตัวเดียวได้ในเวลาไม่กี่ชั่วโมง คนส่วนใหญ่ไม่เคยทำแบบนี้ พวกเขาใช้ checkpoint ที่เทรนไว้แล้ว แต่ถ้าคุณไม่ได้เทรนมันด้วยตัวเอง คุณก็ไม่ได้เข้าใจจริงว่าเบื้องหลังโมเดลที่คุณกำลังใช้สร้างผลิตภัณฑ์นั้นทำงานอย่างไร

**Type:** Build
**Languages:** Python (with numpy)
**Prerequisites:** Phase 10, Lessons 01-03 (Tokenizers, Building a Tokenizer, Data Pipelines)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนสถาปัตยกรรม GPT-2 เต็มรูปแบบ (124M พารามิเตอร์) ตั้งแต่ศูนย์: token embedding, positional embedding, transformer block และ language model head
- เทรนโมเดล GPT บน text corpus โดยใช้ next-token prediction ร่วมกับ cross-entropy loss
- เขียนการสร้างข้อความแบบ autoregressive ด้วย temperature sampling และการกรองแบบ top-k/top-p
- ติดตามกราฟ training loss และตรวจสอบว่าโมเดลเรียนรู้รูปแบบภาษาที่สอดคล้องกันได้

## ปัญหา (The Problem)

คุณรู้ว่า transformer คืออะไร คุณเคยอ่านไดอะแกรมมาแล้ว คุณสามารถท่องประโยค "attention is all you need" ได้ และวาดกล่องที่มีป้าย "Multi-Head Attention" บนไวท์บอร์ดได้

แต่ทั้งหมดนี้ไม่ได้หมายความว่าคุณเข้าใจสิ่งที่เกิดขึ้นเมื่อโมเดลสร้างข้อความ

GPT-2 Small มี 124,438,272 พารามิเตอร์ (รวม weight tying) ทุกตัวถูกกำหนดค่าด้วยการรัน training loop: forward pass, คำนวณ loss, backward pass, อัปเดตน้ำหนัก ประกอบด้วย transformer block 12 ตัว แต่ละตัวมี attention head 12 ตัว มี embedding space ขนาด 768 มิติ และมีคำศัพท์ 50,257 token ทุกครั้งที่โมเดลสร้าง token หนึ่งตัว พารามิเตอร์ทั้ง 124 ล้านตัวจะเข้าร่วมในลูปการคูณเมทริกซ์ต่อเนื่องเพียงชุดเดียว ซึ่งรับลำดับของ token ID และให้ probability distribution ของ token ถัดไป

ถ้าคุณไม่เคยสร้างสิ่งนี้ด้วยตัวเอง คุณกำลังทำงานกับ black box คุณใช้ API ได้ คุณ fine-tune ได้ แต่เมื่อมีอะไรผิดพลาด เช่น โมเดลเกิด hallucination, พูดซ้ำตัวเอง หรือไม่ยอมทำตามคำสั่ง คุณจะไม่มี mental model ที่บอกได้ว่า *ทำไม*

บทเรียนนี้จะสร้าง GPT-2 Small ตั้งแต่ศูนย์ ไม่ใช่ใน PyTorch แต่ใช้ numpy ทุกการคูณเมทริกซ์มองเห็นได้ชัดเจน ทุก gradient ถูกคำนวณด้วยโค้ดของคุณเอง คุณจะเห็นอย่างละเอียดว่าตัวเลข 124 ล้านตัวทำงานร่วมกันเพื่อทำนายคำถัดไปได้อย่างไร
## แนวคิดหลัก (The Concept)

### สถาปัตยกรรม GPT

GPT คือโมเดลภาษาแบบ autoregressive "Autoregressive" หมายความว่ามันสร้าง token ทีละตัว โดยแต่ละตัวขึ้นอยู่กับ token ก่อนหน้าทั้งหมด สถาปัตยกรรมนี้คือการซ้อนกันของ transformer decoder block

นี่คือกราฟการคำนวณทั้งหมดตั้งแต่ token ID ไปจนถึงความน่าจะเป็นของ token ถัดไป:

1. รับ Token ID เข้ามา Shape: (batch_size, seq_len)
2. ค้นหา Token embedding แต่ละ ID จะถูกแมปเป็นเวกเตอร์ 768 มิติ Shape: (batch_size, seq_len, 768)
3. ค้นหา Position embedding แต่ละตำแหน่ง (0, 1, 2, ...) จะถูกแมปเป็นเวกเตอร์ 768 มิติ Shape เดียวกัน
4. บวก Token embedding กับ Position embedding
5. ผ่าน transformer block 12 บล็อก
6. Layer normalization ตัวสุดท้าย
7. Linear projection ไปยังขนาด vocabulary Shape: (batch_size, seq_len, vocab_size)
8. Softmax เพื่อให้ได้ความน่าจะเป็น

นั่นคือทั้งโมเดล ไม่มี convolution ไม่มี recurrence มีเพียง embedding, attention, feedforward network และ layer norm ที่ซ้อนกัน 12 รอบ

```mermaid
graph TD
    A["Token IDs\n(batch, seq_len)"] --> B["Token Embeddings\n(batch, seq_len, 768)"]
    A --> C["Position Embeddings\n(batch, seq_len, 768)"]
    B --> D["Add"]
    C --> D
    D --> E["Transformer Block 1"]
    E --> F["Transformer Block 2"]
    F --> G["..."]
    G --> H["Transformer Block 12"]
    H --> I["Layer Norm"]
    I --> J["Linear Head\n(768 -> 50257)"]
    J --> K["Softmax\nNext-token probabilities"]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#0f3460,color:#fff
    style C fill:#1a1a2e,stroke:#0f3460,color:#fff
    style D fill:#1a1a2e,stroke:#16213e,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style H fill:#1a1a2e,stroke:#e94560,color:#fff
    style I fill:#1a1a2e,stroke:#16213e,color:#fff
    style J fill:#1a1a2e,stroke:#0f3460,color:#fff
    style K fill:#1a1a2e,stroke:#51cf66,color:#fff
```

### บล็อก Transformer

แต่ละบล็อกทั้ง 12 บล็อกใช้รูปแบบเดียวกัน สถาปัตยกรรมแบบ pre-norm (GPT-2 ใช้ pre-norm ไม่ใช่ post-norm แบบ transformer ต้นฉบับ):

1. LayerNorm
2. Multi-Head Self-Attention
3. Residual connection (บวก input กลับเข้าไป)
4. LayerNorm
5. Feed-Forward Network (MLP)
6. Residual connection (บวก input กลับเข้าไป)

Residual connection มีความสำคัญมาก ถ้าไม่มี gradient จะหายไปก่อนถึงบล็อกที่ 1 ระหว่าง backpropagation เมื่อมี residual connection gradient จะไหลจาก loss ไปยังทุกชั้นได้โดยตรงผ่านเส้นทาง "skip" นี่คือเหตุผลที่สามารถซ้อนได้ 12, 32 หรือแม้แต่ 96 บล็อก (มีข่าวลือว่า GPT-4 ใช้ 120 บล็อก)

### Attention: กลไกหลัก

Self-attention ทำให้ทุก token มองไปยัง token ก่อนหน้าทุกตัว และตัดสินใจว่าจะให้น้ำหนักกับแต่ละตัวเท่าไร ต่อไปนี้คือคณิตศาสตร์

สำหรับตำแหน่ง token แต่ละตำแหน่ง ให้คำนวณเวกเตอร์สามตัวจาก input:
- **Query (Q)**: "ฉันกำลังมองหาอะไร?"
- **Key (K)**: "ฉันมีอะไรอยู่?"
- **Value (V)**: "ฉันพกข้อมูลอะไรอยู่?"

```
Q = input @ W_q    (768 -> 768)
K = input @ W_k    (768 -> 768)
V = input @ W_v    (768 -> 768)

attention_scores = Q @ K^T / sqrt(d_k)
attention_scores = mask(attention_scores)   # causal mask: -inf for future positions
attention_weights = softmax(attention_scores)
output = attention_weights @ V
```

Causal mask คือสิ่งที่ทำให้ GPT เป็น autoregressive ตำแหน่งที่ 5 สามารถ attend ไปยังตำแหน่ง 0-5 ได้ แต่ไม่สามารถ attend ไปยัง 6, 7, 8 และต่อ ๆ ไป วิธีนี้ป้องกันไม่ให้โมเดล "โกง" ด้วยการมองดู token ในอนาคตระหว่างการเทรน

**Multi-head attention** แบ่ง space 768 มิติออกเป็น 12 head ละ 64 มิติ แต่ละ head เรียนรู้รูปแบบ attention ที่ต่างกัน head หนึ่งอาจติดตามความสัมพันธ์เชิงไวยากรณ์ (การเข้ากันของประธานกับกริยา) อีก head อาจติดตามความคล้ายคลึงเชิงความหมาย (คำพ้องความหมาย) และอีกตัวอาจติดตามความใกล้เคียงเชิงตำแหน่ง (คำที่อยู่ใกล้กัน) output จากทั้ง 12 head จะถูกนำมาต่อกันและ project กลับเป็น 768 มิติ

```mermaid
graph LR
    subgraph MultiHead["Multi-Head Attention (12 heads)"]
        direction TB
        I["Input (768)"] --> S1["Split into 12 heads"]
        S1 --> H1["Head 1\n(64 dims)"]
        S1 --> H2["Head 2\n(64 dims)"]
        S1 --> H3["..."]
        S1 --> H12["Head 12\n(64 dims)"]
        H1 --> C["Concat (768)"]
        H2 --> C
        H3 --> C
        H12 --> C
        C --> O["Output Projection\n(768 -> 768)"]
    end

    subgraph SingleHead["Each Head Computes"]
        direction TB
        Q["Q = X @ W_q"] --> A["scores = Q @ K^T / 8"]
        K["K = X @ W_k"] --> A
        A --> M["Apply causal mask"]
        M --> SM["Softmax"]
        SM --> MUL["weights @ V"]
        V["V = X @ W_v"] --> MUL
    end

    style I fill:#1a1a2e,stroke:#e94560,color:#fff
    style O fill:#1a1a2e,stroke:#e94560,color:#fff
    style Q fill:#1a1a2e,stroke:#0f3460,color:#fff
    style K fill:#1a1a2e,stroke:#0f3460,color:#fff
    style V fill:#1a1a2e,stroke:#0f3460,color:#fff
```

การหารด้วย $\sqrt{d_k}$ -- $\sqrt{64} = 8$ -- คือ scaling ถ้าไม่มีมัน dot product จะมีค่าใหญ่มากสำหรับเวกเตอร์มิติสูง ทำให้ softmax ไปอยู่ในช่วงที่ gradient แทบเป็นศูนย์ นี่คือหนึ่งในข้อสรุปสำคัญของเปเปอร์ "Attention Is All You Need" ฉบับดั้งเดิม

### KV Cache: เหตุใด Inference จึงเร็ว

ระหว่างการเทรน คุณประมวลผลทั้ง sequence ในครั้งเดียว ระหว่าง inference คุณสร้าง token ทีละตัว หากไม่มีการปรับปรุง การสร้าง token $N$ ต้องคำนวณ attention ใหม่สำหรับ token ก่อนหน้า $N-1$ ตัวทั้งหมด ซึ่งคิดเป็น $O(N^2)$ ต่อ token ที่สร้าง หรือ $O(N^3)$ ทั้งหมดสำหรับ sequence ความยาว $N$

KV Cache แก้ปัญหานี้ หลังจากคำนวณ K และ V ของแต่ละ token ให้เก็บไว้ เมื่อสร้าง token $N+1$ คุณจะต้องคำนวณ Q เฉพาะของ token ใหม่ และค้นหา K กับ V ที่แคชไว้จาก token ก่อนหน้าทั้งหมด ซึ่งลดต้นทุนต่อ token จาก $O(N)$ เหลือ $O(1)$ สำหรับการคำนวณ K และ V การคำนวณ attention score ยังคงเป็น $O(N)$ เพราะคุณยังต้อง attend ไปยังทุกตำแหน่งก่อนหน้า แต่คุณหลีกเลี่ยงการคูณเมทริกซ์ซ้ำซ้อนบน input ได้

สำหรับ GPT-2 ที่มี 12 layer และ 12 head KV cache เก็บ 2 (K + V) x 12 layer x 12 head x 64 มิติ = 18,432 ค่าต่อ token สำหรับ sequence 1024 token จะประมาณ 75MB ใน FP32 สำหรับ Llama 3 405B ที่มี 128 layer KV cache ของ sequence เดียวอาจเกิน 10GB นี่คือเหตุผลที่ inference กับ context ยาวถูกจำกัดด้วย memory

### Prefill กับ Decode: สองเฟสของ Inference

เมื่อคุณส่ง prompt ไปยัง LLM การ inference จะเกิดขึ้นเป็นสองเฟสที่แยกจากกัน

**Prefill** ประมวลผล prompt ทั้งหมดแบบขนาน token ทั้งหมดเป็นที่รู้ค่าแล้ว ดังนั้นโมเดลจึงคำนวณ attention ของทุกตำแหน่งพร้อมกันได้ เฟสนี้ถูกจำกัดด้วย compute -- GPU กำลังคูณเมทริกซ์ที่ throughput เต็มที่ สำหรับ prompt 1000 token บน A100 prefill ใช้เวลาประมาณ 20-50ms

**Decode** สร้าง token ทีละตัว token ใหม่แต่ละตัวขึ้นอยู่กับ token ก่อนหน้าทั้งหมด เฟสนี้ถูกจำกัดด้วย memory -- คอขวดคือการอ่านน้ำหนักของโมเดลและ KV cache จาก memory ของ GPU ไม่ใช่ตัวการคำนวณเมทริกซ์เอง compute core ของ GPU ส่วนใหญ่จะว่างรอการอ่าน memory สำหรับ GPT-2 แต่ละขั้นของ decode ใช้เวลาใกล้เคียงกันไม่ว่าการคูณเมทริกซ์จะต้องใช้ FLOP มากเท่าใด เพราะ memory bandwidth คือข้อจำกัด

ความแตกต่างนี้สำคัญสำหรับระบบ production throughput ของ prefill ขึ้นกับ compute ของ GPU (FLOPS มากขึ้น = prefill เร็วขึ้น) throughput ของ decode ขึ้นกับ memory bandwidth (memory เร็วขึ้น = decode เร็วขึ้น) นั่นคือเหตุผลที่ H100 ของ NVIDIA เน้นพัฒนา memory bandwidth เมื่อเทียบกับ A100 -- มันเร่งการสร้าง token ได้โดยตรง

```mermaid
graph LR
    subgraph Prefill["Phase 1: Prefill"]
        direction TB
        P1["Full prompt\n(all tokens known)"]
        P2["Parallel computation\n(compute-bound)"]
        P3["Builds KV Cache"]
        P1 --> P2 --> P3
    end

    subgraph Decode["Phase 2: Decode"]
        direction TB
        D1["Generate token N"]
        D2["Read KV Cache\n(memory-bound)"]
        D3["Append to KV Cache"]
        D4["Generate token N+1"]
        D1 --> D2 --> D3 --> D4
        D4 -.->|repeat| D1
    end

    Prefill --> Decode

    style P1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P3 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style D1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style D4 fill:#1a1a2e,stroke:#e94560,color:#fff
```

### ลูปการเทรน

การเทรน LLM คือการทำนาย token ถัดไป เมื่อได้ token [0, 1, 2, ..., N-1] ให้ทำนาย token [1, 2, 3, ..., N] loss function คือ cross-entropy ระหว่างการกระจายความน่าจะเป็นที่โมเดลทำนายกับ token ถัดไปที่เป็นค่าจริง

หนึ่งขั้นของการเทรน:

1. **Forward pass**: ส่ง batch ผ่านทั้ง 12 บล็อก ได้ logits (ค่าคะแนนก่อน softmax) ของแต่ละตำแหน่ง
2. **Compute loss**: คำนวณ cross-entropy ระหว่าง logits กับ target token (คือ input ที่เลื่อนไปหนึ่งตำแหน่ง)
3. **Backward pass**: คำนวณ gradient ของพารามิเตอร์ทั้ง 124M ตัวด้วย backpropagation
4. **Optimizer step**: อัปเดตน้ำหนัก GPT-2 ใช้ Adam พร้อม learning rate warmup และ cosine decay

learning rate schedule สำคัญกว่าที่คุณอาจคิด GPT-2 ค่อย ๆ เพิ่ม learning rate จาก 0 ไปถึงค่าสูงสุดในช่วง 2,000 step แรก แล้วลดลงตามเส้นโค้ง cosine การเริ่มด้วย learning rate สูงทำให้โมเดล diverge การคงอัตราสูงไว้ตลอดทำให้เกิดการสั่น (oscillation) ในช่วงท้ายของการเทรน รูปแบบ warmup แล้ว decay นี้ถูกใช้โดย LLM หลัก ๆ ทุกตัว

### GPT-2 Small: ตัวเลขต่าง ๆ

| ส่วนประกอบ | Shape | พารามิเตอร์ |
|-----------|-------|------------|
| Token embeddings | (50257, 768) | 38,597,376 |
| Position embeddings | (1024, 768) | 786,432 |
| Attention ต่อบล็อก ($W_q, W_k, W_v, W_{\text{out}}$) | 4 x (768, 768) | 2,359,296 |
| FFN ต่อบล็อก (up + down) | (768, 3072) + (3072, 768) | 4,718,592 |
| LayerNorm ต่อบล็อก (2 ตัว) | 2 x 768 x 2 | 3,072 |
| LayerNorm ตัวสุดท้าย | 768 x 2 | 1,536 |
| **รวมต่อบล็อก** | | **7,080,960** |
| **รวม (12 บล็อก)** | | **85,054,464 + 39,383,808 = 124,438,272** |

output projection (logits head) ใช้น้ำหนักร่วมกับเมทริกซ์ Token embedding เรียกว่า weight tying -- ช่วยลดจำนวนพารามิเตอร์ลง 38M และช่วยให้ประสิทธิภาพดีขึ้น เพราะบังคับให้โมเดลใช้ representation space เดียวกันทั้งสำหรับ input และ output
## สร้างด้วยตัวเอง (Build It)

```figure
iso-machine {"machine":"mini-gpt"}
```

### ขั้นที่ 1: Embedding Layer

Token embeddings แมปแต่ละ token จากทั้งหมด 50,257 token ไปเป็นเวกเตอร์ 768 มิติ Position embeddings เพิ่มข้อมูลว่าแต่ละ token อยู่ตรงตำแหน่งไหนในลำดับ แล้วนำทั้งสองค่ามาบวกกัน

```python
import numpy as np

class Embedding:
    def __init__(self, vocab_size, embed_dim, max_seq_len):
        self.token_embed = np.random.randn(vocab_size, embed_dim) * 0.02
        self.pos_embed = np.random.randn(max_seq_len, embed_dim) * 0.02

    def forward(self, token_ids):
        seq_len = token_ids.shape[-1]
        tok_emb = self.token_embed[token_ids]
        pos_emb = self.pos_embed[:seq_len]
        return tok_emb + pos_emb
```

ค่า standard deviation 0.02 ตอนกำหนดค่าเริ่มต้นมาจากเปเปอร์ GPT-2 ถ้าค่านี้ใหญ่เกินไป forward pass รอบแรกจะให้ค่าที่สุดโต่งจนการเทรนไม่เสถียร ถ้าเล็กเกินไป output เริ่มต้นจะแทบเหมือนกันสำหรับทุก input ทำให้สัญญาณ gradient ช่วงแรกไม่มีประโยชน์

### ขั้นที่ 2: Self-Attention พร้อม Causal Mask

เริ่มจาก single-head attention ก่อน Causal mask จะตั้งค่าตำแหน่งในอนาคตให้เป็น negative infinity ก่อนเข้า softmax เพื่อให้แต่ละตำแหน่งมองได้เฉพาะตัวมันเองและตำแหน่งก่อนหน้า

```python
def attention(Q, K, V, mask=None):
    d_k = Q.shape[-1]
    scores = Q @ K.transpose(0, -1, -2 if Q.ndim == 4 else 1) / np.sqrt(d_k)
    if mask is not None:
        scores = scores + mask
    weights = np.exp(scores - scores.max(axis=-1, keepdims=True))
    weights = weights / weights.sum(axis=-1, keepdims=True)
    return weights @ V
```

การเขียน softmax จะลบค่าสูงสุดออกก่อนทำ exponentiation ถ้าไม่ทำแบบนี้ exp(large_number) จะล้นจนกลายเป็น infinity นี่เป็นเทคนิคเพื่อความเสถียรเชิงตัวเลข ซึ่งไม่ได้เปลี่ยน output เลย เพราะ $\mathop{\mathrm{softmax}}(x - c) = \mathop{\mathrm{softmax}}(x)$ สำหรับค่าคงที่ $c$ ใดก็ได้

### ขั้นที่ 3: Multi-Head Attention

แบ่ง input 768 มิติออกเป็น 12 heads แต่ละ head มี 64 มิติ แต่ละ head คำนวณ attention แยกกันโดยอิสระ จากนั้นนำผลลัพธ์มาต่อกันแล้วโปรเจกต์กลับไปเป็น 768 มิติ

```python
class MultiHeadAttention:
    def __init__(self, embed_dim, num_heads):
        self.num_heads = num_heads
        self.head_dim = embed_dim // num_heads
        self.W_q = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_k = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_v = np.random.randn(embed_dim, embed_dim) * 0.02
        self.W_out = np.random.randn(embed_dim, embed_dim) * 0.02

    def forward(self, x, mask=None):
        batch, seq_len, d = x.shape
        Q = (x @ self.W_q).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        K = (x @ self.W_k).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)
        V = (x @ self.W_v).reshape(batch, seq_len, self.num_heads, self.head_dim).transpose(0, 2, 1, 3)

        scores = Q @ K.transpose(0, 1, 3, 2) / np.sqrt(self.head_dim)
        if mask is not None:
            scores = scores + mask
        weights = np.exp(scores - scores.max(axis=-1, keepdims=True))
        weights = weights / weights.sum(axis=-1, keepdims=True)
        attn_out = weights @ V

        attn_out = attn_out.transpose(0, 2, 1, 3).reshape(batch, seq_len, d)
        return attn_out @ self.W_out
```

ส่วนที่งงที่สุดของ multi-head attention คือการ reshape-transpose-reshape ซึ่งเกิดขึ้นดังนี้ tensor (batch, seq_len, 768) จะกลายเป็น (batch, seq_len, 12, 64) แล้วกลายเป็น (batch, 12, seq_len, 64) ตอนนี้แต่ละ head ทั้ง 12 มีเมทริกซ์ (seq_len, 64) ของตัวเองให้ทำ attention หลัง attention เสร็จ เราย้อนขั้นตอนกลับ คือ (batch, 12, seq_len, 64) กลายเป็น (batch, seq_len, 12, 64) แล้วกลายเป็น (batch, seq_len, 768)

### ขั้นที่ 4: Transformer Block

หนึ่ง transformer block ที่สมบูรณ์ประกอบด้วย LayerNorm, multi-head attention พร้อม residual, LayerNorm และ feedforward พร้อม residual

```python
class LayerNorm:
    def __init__(self, dim, eps=1e-5):
        self.gamma = np.ones(dim)
        self.beta = np.zeros(dim)
        self.eps = eps

    def forward(self, x):
        mean = x.mean(axis=-1, keepdims=True)
        var = x.var(axis=-1, keepdims=True)
        return self.gamma * (x - mean) / np.sqrt(var + self.eps) + self.beta


class FeedForward:
    def __init__(self, embed_dim, ff_dim):
        self.W1 = np.random.randn(embed_dim, ff_dim) * 0.02
        self.b1 = np.zeros(ff_dim)
        self.W2 = np.random.randn(ff_dim, embed_dim) * 0.02
        self.b2 = np.zeros(embed_dim)

    def forward(self, x):
        h = x @ self.W1 + self.b1
        h = np.maximum(0, h)  # GELU approximation: ReLU for simplicity
        return h @ self.W2 + self.b2


class TransformerBlock:
    def __init__(self, embed_dim, num_heads, ff_dim):
        self.ln1 = LayerNorm(embed_dim)
        self.attn = MultiHeadAttention(embed_dim, num_heads)
        self.ln2 = LayerNorm(embed_dim)
        self.ffn = FeedForward(embed_dim, ff_dim)

    def forward(self, x, mask=None):
        x = x + self.attn.forward(self.ln1.forward(x), mask)
        x = x + self.ffn.forward(self.ln2.forward(x))
        return x
```

feedforward network ขยาย input 768 มิติเป็น 3,072 มิติ (4 เท่า) ใช้ nonlinearity แล้วโปรเจกต์กลับเป็น 768 มิติ รูปแบบขยายแล้วหดนี้ทำให้โมเดลมี representation ภายในที่ "กว้าง" ขึ้นสำหรับทำงานกับแต่ละตำแหน่ง GPT-2 ใช้ GELU activation แต่ที่นี่เราใช้ ReLU เพื่อให้ง่ายขึ้น ความต่างนี้น้อยมากสำหรับการทำความเข้าใจสถาปัตยกรรม

### ขั้นที่ 5: GPT Model แบบเต็ม

นำ transformer block 12 ตัวมาซ้อนกัน เพิ่ม embedding layer ไว้ด้านหน้า และ output projection ไว้ด้านหลัง

```python
class MiniGPT:
    def __init__(self, vocab_size=50257, embed_dim=768, num_heads=12,
                 num_layers=12, max_seq_len=1024, ff_dim=3072):
        self.embedding = Embedding(vocab_size, embed_dim, max_seq_len)
        self.blocks = [
            TransformerBlock(embed_dim, num_heads, ff_dim)
            for _ in range(num_layers)
        ]
        self.ln_f = LayerNorm(embed_dim)
        self.vocab_size = vocab_size
        self.embed_dim = embed_dim

    def forward(self, token_ids):
        seq_len = token_ids.shape[-1]
        mask = np.triu(np.full((seq_len, seq_len), -1e9), k=1)

        x = self.embedding.forward(token_ids)
        for block in self.blocks:
            x = block.forward(x, mask)
        x = self.ln_f.forward(x)

        logits = x @ self.embedding.token_embed.T
        return logits

    def count_parameters(self):
        total = 0
        total += self.embedding.token_embed.size
        total += self.embedding.pos_embed.size
        for block in self.blocks:
            total += block.attn.W_q.size + block.attn.W_k.size
            total += block.attn.W_v.size + block.attn.W_out.size
            total += block.ffn.W1.size + block.ffn.b1.size
            total += block.ffn.W2.size + block.ffn.b2.size
            total += block.ln1.gamma.size + block.ln1.beta.size
            total += block.ln2.gamma.size + block.ln2.beta.size
        total += self.ln_f.gamma.size + self.ln_f.beta.size
        return total
```

สังเกต weight tying ไว้: `logits = x @ self.embedding.token_embed.T` output projection ใช้เมทริกซ์ token embedding ร่วมกัน (แบบ transpose) นี่ไม่ได้เป็นแค่เทคนิคประหยัดพารามิเตอร์ มันหมายความว่าโมเดลใช้ vector space เดียวกันทั้งในการทำความเข้าใจ token (embeddings) และการทำนาย token (output)

### ขั้นที่ 6: Training Loop

การเทรนจริงบนพารามิเตอร์ 124M จำเป็นต้องใช้ GPU และ PyTorch ลูปการเทรนนี้แสดงกลไกบนโมเดลขนาดเล็กที่รันด้วย pure numpy เราใช้โมเดลจิ๋ว (4 layers, 4 heads, 128 dims) เพื่อให้จัดการได้

```python
def cross_entropy_loss(logits, targets):
    batch, seq_len, vocab_size = logits.shape
    logits_flat = logits.reshape(-1, vocab_size)
    targets_flat = targets.reshape(-1)

    max_logits = logits_flat.max(axis=-1, keepdims=True)
    log_softmax = logits_flat - max_logits - np.log(
        np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
    )

    loss = -log_softmax[np.arange(len(targets_flat)), targets_flat].mean()
    return loss


def train_mini_gpt(text, vocab_size=256, embed_dim=128, num_heads=4,
                   num_layers=4, seq_len=64, num_steps=200, lr=3e-4):
    tokens = np.array(list(text.encode("utf-8")[:2048]))
    model = MiniGPT(
        vocab_size=vocab_size, embed_dim=embed_dim, num_heads=num_heads,
        num_layers=num_layers, max_seq_len=seq_len, ff_dim=embed_dim * 4
    )

    print(f"Model parameters: {model.count_parameters():,}")
    print(f"Training tokens: {len(tokens):,}")
    print(f"Config: {num_layers} layers, {num_heads} heads, {embed_dim} dims")
    print()

    for step in range(num_steps):
        start_idx = np.random.randint(0, max(1, len(tokens) - seq_len - 1))
        batch_tokens = tokens[start_idx:start_idx + seq_len + 1]

        input_ids = batch_tokens[:-1].reshape(1, -1)
        target_ids = batch_tokens[1:].reshape(1, -1)

        logits = model.forward(input_ids)
        loss = cross_entropy_loss(logits, target_ids)

        if step % 20 == 0:
            print(f"Step {step:4d} | Loss: {loss:.4f}")

    return model
```

loss จะเริ่มใกล้ ln(vocab_size) สำหรับ vocabulary ระดับ byte 256 token ค่านี้คือ ln(256) = 5.55 โมเดลที่สุ่มจะให้ความน่าจะเป็นเท่ากันทุก token เมื่อการเทรนดำเนินไป loss จะลดลง เพราะโมเดลเรียนรู้รูปแบบที่พบบ่อย เช่น "th" หลัง "t" หรือการเว้นวรรคหลังจุด และอื่น ๆ

ในระบบ production คุณจะใช้ Adam optimizer ร่วมกับ gradient accumulation, learning rate warmup และ gradient clipping แต่วงจร forward-pass-loss-backward-update ยังเหมือนเดิมทุกประการ ต่างกันตรงที่ optimizer ซับซ้อนกว่า

### ขั้นที่ 7: Text Generation

Generation ใช้โมเดลที่เทรนแล้วทำนายทีละ token ในแต่ละครั้ง การทำนายจะถูกสุ่มจาก output distribution (หรือเลือกแบบ greedy ด้วย argmax)

```python
def generate(model, prompt_tokens, max_new_tokens=100, temperature=0.8):
    tokens = list(prompt_tokens)
    seq_len = model.embedding.pos_embed.shape[0]

    for _ in range(max_new_tokens):
        context = np.array(tokens[-seq_len:]).reshape(1, -1)
        logits = model.forward(context)
        next_logits = logits[0, -1, :]

        next_logits = next_logits / temperature
        probs = np.exp(next_logits - next_logits.max())
        probs = probs / probs.sum()

        next_token = np.random.choice(len(probs), p=probs)
        tokens.append(next_token)

    return tokens
```

Temperature ควบคุมความสุ่ม Temperature 1.0 ใช้ distribution ดิบ Temperature 0.5 ทำให้คมขึ้น (กำหนดได้แน่นอนมากขึ้น โมเดลเลือกตัวเลือกอันดับต้น ๆ บ่อยขึ้น) Temperature 1.5 ทำให้แบนลง (สุ่มมากขึ้น token ที่มีความน่าจะเป็นต่ำมีโอกาสมากขึ้น) Temperature 0.0 คือ greedy decoding (เลือก token ที่มีความน่าจะเป็นสูงสุดเสมอ)

หน้าต่าง `tokens[-seq_len:]` จำเป็น เพราะโมเดลมี context length สูงสุด (1024 สำหรับ GPT-2) เมื่อเกินค่านี้ คุณต้องตัด token ที่เก่าที่สุดออก นี่คือ "context window" ที่ทุกคนพูดถึงกัน

```figure
sampling-decoder
```

## นำไปใช้ (Use It)

### เดโมการเทรนและ Generation แบบเต็ม

```python
corpus = """The transformer architecture has revolutionized natural language processing.
Attention mechanisms allow the model to focus on relevant parts of the input.
Self-attention computes relationships between all pairs of positions in a sequence.
Multi-head attention splits the representation into multiple subspaces.
Each attention head can learn different types of relationships.
The feedforward network provides nonlinear transformations at each position.
Residual connections enable gradient flow through deep networks.
Layer normalization stabilizes training by normalizing activations.
Position embeddings give the model information about token ordering.
The causal mask ensures autoregressive generation during training.
Pre-training on large text corpora teaches the model general language understanding.
Fine-tuning adapts the pre-trained model to specific downstream tasks."""

model = train_mini_gpt(corpus, num_steps=200)

prompt = list("The transformer".encode("utf-8"))
output_tokens = generate(model, prompt, max_new_tokens=100, temperature=0.8)
generated_text = bytes(output_tokens).decode("utf-8", errors="replace")
print(f"\nGenerated: {generated_text}")
```

บน corpus ขนาดเล็กด้วยโมเดลขนาดเล็ก text ที่ได้จะกึ่ง ๆ สอดคล้องกันได้มากที่สุด โมเดลจะเรียนรู้รูปแบบระดับ byte บางส่วนจาก text ที่ใช้เทรน แต่ไม่สามารถ generalize ได้เหมือน GPT-2 ที่ใช้ข้อมูลเทรน 40GB และสถาปัตยกรรม 124M พารามิเตอร์เต็มรูปแบบ ประเด็นไม่ได้อยู่ที่คุณภาพของ output ประเด็นคือคุณสามารถตามรอยทุกขั้นตอนได้ ตั้งแต่ embedding lookup, การคำนวณ attention, การแปลงด้วย feedforward, logit projection, softmax ไปจนถึง sampling ทุก operation มองเห็นได้หมด

## ส่งมอบ (Ship It)

บทเรียนนี้ผลิต `outputs/prompt-gpt-architecture-analyzer.md` คือ prompt ที่วิเคราะห์การเลือกสถาปัตยกรรมของโมเดลสไตล์ GPT ใดก็ได้ ป้อนไฟล์ model card หรือ technical report เข้าไป แล้วมันจะแยกแยะการจัดสรรพารามิเตอร์ การออกแบบ attention และการตัดสินใจเรื่อง scaling

## แบบฝึกหัด (Exercises)

1. ปรับโมเดลให้ใช้ 24 layers และ 16 heads แทน 12/12 นับจำนวนพารามิเตอร์ การเพิ่มความลึกเป็นสองเท่าเปรียบเทียบกับการเพิ่มความกว้าง (embedding dimension) เป็นสองเท่าอย่างไร

2. เขียนฟังก์ชัน GELU activation $(\mathop{\mathrm{GELU}}(x) = x \cdot 0.5 \cdot (1 + \mathop{\mathrm{erf}}(x / \sqrt{2})))$ และแทนที่ ReLU ใน feedforward network เทรนด้วยแต่ละ activation 500 steps แล้วเปรียบเทียบ loss สุดท้าย

3. เพิ่ม KV cache ในฟังก์ชัน generation เก็บ tensor K และ V ของแต่ละ layer หลัง forward pass แรก แล้วนำกลับมาใช้กับ token ถัด ๆ ไป วัดความเร็วที่เพิ่มขึ้น: generate 200 tokens ทั้งแบบมีและไม่มี cache แล้วเปรียบเทียบเวลาจริง

4. เขียน top-k sampling (พิจารณาเฉพาะ k token ที่มีความน่าจะเป็นสูงสุด) และ top-p sampling (nucleus sampling: พิจารณาเซตที่เล็กที่สุดของ token ที่ความน่าจะเป็นสะสมเกิน p) เปรียบเทียบคุณภาพ output ที่ temperature 0.8 ระหว่าง top-k=50 กับ top-p=0.95

5. เขียนโปรแกรมพล็อตกราฟ training loss เทรนโมเดล 1000 steps แล้วพล็อต loss เทียบกับ step ระบุทั้งสามช่วง: การลดลงอย่างรวดเร็วในช่วงแรก (เรียนรู้ byte ที่พบบ่อย), ช่วงกลางที่ลดช้ากว่า (เรียนรู้รูปแบบ byte) และช่วงราบ (overfitting บน corpus ขนาดเล็ก) รูปร่างของกราฟนี้เหมือนกันไม่ว่าคุณจะเทรนโมเดล 128 มิติหรือ GPT-4

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|----------------------|
| Autoregressive | "มันสร้างทีละคำ" | แต่ละ output token ขึ้นอยู่กับ token ก่อนหน้าทั้งหมด -- โมเดลทำนาย P(token_n \| token_0, ..., token_{n-1}) |
| Causal mask | "มันมองไม่เห็นอนาคต" | เมทริกซ์สามเหลี่ยมบนที่มีค่า -infinity ใช้กันไม่ให้ attention ไปยังตำแหน่งในอนาคตระหว่างการเทรน |
| Multi-head attention | "หลาย attention pattern" | การแบ่ง Q, K, V ออกเป็นหลาย head ขนานกัน (เช่น 12 heads ละ 64 มิติสำหรับ GPT-2) เพื่อให้แต่ละ head เรียนรู้ความสัมพันธ์ประเภทต่างกันได้ |
| KV Cache | "แคชเพื่อความเร็ว" | การเก็บ tensor Key และ Value ที่คำนวณไว้แล้วจาก token ก่อนหน้า เพื่อหลีกเลี่ยงการคำนวณซ้ำระหว่าง autoregressive generation |
| Prefill | "การประมวลผล prompt" | เฟสแรกของ inference ที่ประมวลผล prompt token ทั้งหมดพร้อมกันแบบขนาน -- ถูกจำกัดด้วยความเร็วการคำนวณของ GPU (compute-bound) |
| Decode | "การสร้าง token" | เฟสที่สองของ inference ที่สร้าง token ทีละตัว -- ถูกจำกัดด้วยแบนด์วิดท์หน่วยความจำของ GPU (memory-bound) |
| Weight tying | "การแชร์ embeddings" | การใช้เมทริกซ์เดียวกันทั้งสำหรับ input token embeddings และ output projection head -- ประหยัด 38M พารามิเตอร์ใน GPT-2 |
| Residual connection | "Skip connection" | การบวก input เข้ากับ output ของ sublayer โดยตรง (x + sublayer(x)) -- ทำให้ gradient ไหลได้ในเครือข่ายที่ลึก |
| Layer normalization | "การ normalize activations" | การ normalize ตามมิติของ feature ให้มี mean 0 และ variance 1 โดยมี scale และ bias ที่เรียนรู้ได้ |
| Cross-entropy loss | "ทำนายผิดไปมากแค่ไหน" | $-\log(\text{probability assigned to the correct next token})$ เฉลี่ยจากทุกตำแหน่ง -- เป็น objective มาตรฐานในการเทรน LLM |

## อ่านเพิ่มเติม (Further Reading)

- [Radford et al., 2019 -- "Language Models are Unsupervised Multitask Learners" (GPT-2)](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) -- เปเปอร์ GPT-2 ที่แนะนำตระกูลโมเดลตั้งแต่ 124M ถึง 1.5B พารามิเตอร์
- [Vaswani et al., 2017 -- "Attention Is All You Need"](https://arxiv.org/abs/1706.03762) -- เปเปอร์ transformer ต้นฉบับที่มี scaled dot-product attention และ multi-head attention
- [Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- วิธีที่ Meta ขยายสถาปัตยกรรม GPT ไปถึง 405B พารามิเตอร์ด้วย GPU 16K ตัว
- [Pope et al., 2022 -- "Efficiently Scaling Transformer Inference"](https://arxiv.org/abs/2211.05102) -- เปเปอร์ที่ทำให้เป็นทางการเรื่อง prefill กับ decode และการวิเคราะห์ KV cache
