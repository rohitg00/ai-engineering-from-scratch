# โมเดล Open: การเดินดูสถาปัตยกรรม (Open Models: Architecture Walkthroughs)

> คุณสร้าง GPT-2 Small ตั้งแต่ศูนย์ในบทเรียนที่ 04 โมเดล open ระดับ frontier ในปี 2026 อยู่ในตระกูลเดียวกัน แต่มีการเปลี่ยนแปลงที่เฉพาะเจาะจงประมาณห้าหกจุด ได้แก่ RMSNorm แทน LayerNorm, SwiGLU แทน GELU, RoPE แทน learned positions, GQA หรือ MLA แทน full MHA และ Mixture-of-Experts ที่ขนาดใหญ่ คณิตศาสตร์ที่คุณรู้อยู่แล้วครอบคลุมได้ 95% ของการเปลี่ยนแปลงเหล่านี้ บทเรียนนี้อ่าน Llama 3, DeepSeek-V3, Mixtral, Qwen และ Gemma เทียบกันทีละตัว และระบุบรรทัดที่แน่นอนซึ่งแต่ละสถาปัตยกรรมแยกทางออกไป

**Type:** Learn
**Languages:** Python (stdlib), Rust
**Prerequisites:** Phase 10, Lessons 04, 05, 12 (Pre-training, Scaling, Inference)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อ่าน config.json ของ Llama 3, Mistral, Mixtral, Gemma 2, Qwen 2.5 และ DeepSeek-V3 และอธิบายทุกฟิลด์
- ระบุการเปลี่ยนแปลงทางสถาปัตยกรรมเฉพาะที่แต่ละโมเดลทำเมื่อเทียบกับ GPT-2 Small และให้เหตุผลจากหลักการพื้นฐาน
- คำนวณจำนวนพารามิเตอร์ ขนาด KV cache และหน่วยความจำของ activation สำหรับโมเดล open ใดก็ได้จาก config เพียงอย่างเดียว
- เลือกโมเดล open ที่เหมาะกับเป้าหมายการ deploy โดยพิจารณาข้อจำกัดด้าน latency, หน่วยความจำ และความสามารถ

## ปัญหา (The Problem)

ในบทเรียนที่ 04 คุณเขียนโค้ด numpy 350 บรรทัดและได้โมเดลที่มีรูปร่างแบบ GPT-2 Llama 3 405B มี technical report ยาว 200 หน้า คุณอาจรู้สึกว่านี่คือสิ่งมีชีวิตคนละชนิด แต่จริงๆ แล้วไม่ใช่ 200 หน้าเหล่านั้นอธิบายวัตถุชิ้นเดียวกันที่มีการปรับเปลี่ยนห้าหกจุดซึ่งมีเหตุผลรองรับดี พร้อมรายละเอียดเชิงปฏิบัติเกี่ยวกับการ scale อีกนับพันเรื่อง โครงสร้างหลัก -- embedding, transformer blocks, attention, MLP, norm, head -- ไม่เปลี่ยนแปลง

บทเรียนนี้คือการเทียบความต่าง สำหรับโมเดล open แต่ละตระกูลหลัก เราจะระบุว่าเปลี่ยนอะไรไปจาก GPT-2 เพราะเหตุใด และต้นทุนคืออะไร เมื่อจบบท คุณจะอ่าน model card ใหม่และแปลกลับไปยัง baseline ของ GPT-2 ได้ในใจ

ประโยชน์เชิงปฏิบัติคือ เมื่อ Meta ปล่อย Llama 5 หรือ DeepSeek ปล่อย V4 คุณจะไม่ต้องใช้กรอบความคิดใหม่ คุณจะดู config เห็นว่าค่าปรับที่รู้จักกันดีตัวไหนถูกขยับ และรู้ผลกระทบที่ตามมา สถาปัตยกรรมปี 2026 คือชุดเครื่องมือจำกัด โมเดลใหม่แต่ละตัวเลือกชุดย่อยที่ต่างกันออกไป
## แนวคิดหลัก (The Concept)

### แกนหลักที่ไม่เปลี่ยน

โมเดลแบบ autoregressive ที่เปิดให้ใช้งานทุกตัวมีโครงสร้างร่วมกันดังนี้

- Token embedding matrix (vocab_size x hidden_dim)
- สแต็กของ decoder block จำนวน N ชั้น แต่ละชั้นประกอบด้วย norm, self-attention, residual, norm, MLP, residual
- Final norm และ linear head ที่ project ไปยัง vocab_size (มักใช้ weight ร่วมกับ embedding)
- Causal mask และ next-token cross-entropy loss

นี่คือโครงสร้าง ส่วนที่เหลือคือตัวปรับค่า

### ตัวปรับ 6 ตัวที่ขยับได้จริง

ในโมเดล open frontier ทุกตัวช่วงปี 2024-2026 มีการเลือกการออกแบบ 6 แบบซ้ำกันอยู่เรื่อย ๆ

1. **Normalization** จาก LayerNorm -> RMSNorm
2. **Positional encoding** จาก learned absolute -> RoPE (พร้อมรูปแบบต่อยอด เช่น YaRN, NTK)
3. **Activation** จาก GELU -> SwiGLU (หรือ GeGLU)
4. **Attention head sharing** จาก MHA -> GQA -> MQA -> MLA
5. **MLP แบบ dense vs sparse** จาก Dense -> Mixture-of-Experts
6. **ตำแหน่ง pre-norm** Pre-norm ยังคงอยู่ ส่วน post-norm หายไปแล้ว

ส่วนที่เหลือ (learning rate schedule, data mix, batch size, context length) อยู่ใน training config ไม่ได้อยู่ในสถาปัตยกรรม มีตัวปรับทั้งหมดหกตัว

### ตัวปรับที่ 1: RMSNorm

LayerNorm ลบค่าเฉลี่ย หารด้วยส่วนเบี่ยงเบนมาตรฐาน แล้วทำ scale และ shift ส่วน RMSNorm เก็บเฉพาะส่วน scale

```math
\mathop{\mathrm{RMSNorm}}(x) = \frac{x}{\sqrt{\mathop{\mathrm{mean}}(x^2) + \epsilon}} \cdot \gamma
```

ไม่มีการลบค่าเฉลี่ย ไม่มี bias และลดการคูณเมทริกซ์ไปหนึ่งครั้งต่อ token Zhang และ Sennrich (2019) ระบุว่าให้ผลเทียบเท่า LayerNorm ในงานแปลภาษาด้วยความเร็วที่เร็วกว่า 10% โมเดล open สมัยใหม่ทุกตัวใช้ RMSNorm

ต้นทุน: ไม่มี ประโยชน์: throughput เพิ่มขึ้นเล็กน้อยและโค้ดเรียบง่ายขึ้น

### ตัวปรับที่ 2: RoPE

Learned position embedding ของ GPT-2 เป็นตารางค้นหาที่มี 1024 ช่อง context ขนาด 1025 จะเกินขอบของตาราง โมเดลไม่สามารถ extrapolate เกินความยาวที่ใช้ตอนเทรนได้

Rotary Position Embedding (RoPE, Su et al. 2021) ใส่ข้อมูลตำแหน่งโดยการหมุนเวกเตอร์ Q และ K ทีละคู่ก่อนทำ dot product ของ attention มุมการหมุนเป็นฟังก์ชันที่กำหนดแน่นอนจากตำแหน่ง จึงไม่มีอะไรต้องเรียนรู้และไม่มีอะไรหมดได้ เมื่อใช้เทคนิค scaling (NTK-aware interpolation, YaRN) โมเดลที่เทรนด้วย context 8k สามารถขยายไปถึง 128k ตอน inference ได้ โดยความแม่นยำลดลงเพียงเล็กน้อย

```
q_rotated = rotate(q, angle(pos))
k_rotated = rotate(k, angle(pos))
score = q_rotated . k_rotated
```

Llama, Mistral, Qwen, DeepSeek และ Gemma ทุกตัวใช้ RoPE Gemma 2 ใช้แบบผสม (RoPE ในเลเยอร์ส่วนใหญ่ และ local sliding-window attention ในเลเยอร์ที่เหลือ)

### ตัวปรับที่ 3: SwiGLU

MLP ของ GPT-2 คือ `x -> gelu(xW1 + b1) -> (...)W2 + b2` SwiGLU (Shazeer 2020) แทนที่ activation ด้วยผลคูณแบบ gated

```math
\mathop{\mathrm{SwiGLU}}(x) = (xW_1) \cdot \mathop{\mathrm{sigmoid}}(xW_1) \cdot xV
```

ใช้ projection สองตัวขนานกันแทนที่จะเป็นตัวเดียว และควบคุมด้วย Swish activation ให้ perplexity ต่อพารามิเตอร์ที่ดีกว่าในเชิงประจักษ์ Llama 2 นำมาใช้ และทุกค่ายก็ตามมา โดยทั่วไปขนาด hidden ของ MLP จะตั้งให้จำนวนพารามิเตอร์รวมเท่ากับ dense MLP เดิม: ถ้า GPT-2 ใช้ `ff_dim = 4 * hidden` SwiGLU ก็จะใช้ `ff_dim = (2/3) * 4 * hidden = 8/3 * hidden`

### ตัวปรับที่ 4: การแชร์ attention head

GPT-2 ใช้ **Multi-Head Attention (MHA)** ซึ่งแต่ละ head มี projection ของ Q, K, V เป็นของตัวเอง

**Multi-Query Attention (MQA, Shazeer 2019)** ให้ทุก head ใช้ K และ V ร่วมกันเพียงชุดเดียว ทำให้ KV cache ลดลงเท่ากับจำนวน num_heads ซึ่งในโมเดลทั่วไปคือลดลง 12 ถึง 32 เท่า ความแม่นยำลดลงเล็กน้อยใน benchmark ที่ยาก

**Grouped-Query Attention (GQA, Ainslie et al. 2023)** เป็นตัวกลางระหว่างสองแบบ โดยแบ่ง Q head เป็น $G$ กลุ่ม แต่ละกลุ่มใช้ K และ V ร่วมกัน Llama 3 8B ใช้ GQA ที่มี Q head 32 ตัวและ KV head 8 ตัว ($G=8$) ทำให้ KV cache เล็กลง 4 เท่าเมื่อเทียบกับ MHA เต็มรูปแบบ

**Multi-Head Latent Attention (MLA, DeepSeek 2024)** บีบอัด K และ V ให้เป็น latent ระดับต่ำที่ใช้ร่วมกัน แล้วขยายกลับไปเป็นรายหัว ช่วยลด KV cache เพิ่มเติมโดยยังคงความสามารถของแต่ละ head ไว้ DeepSeek-V2 และ V3 พึ่งพาเทคนิคนี้ในการทำงานกับ context ยาว

| รูปแบบ | KV Heads | KV Cache | ความแม่นยำ |
|--------|----------|----------|----------|
| MHA    | num_heads | เต็ม | ดีที่สุด |
| GQA    | num_groups (G < num_heads) | ลดลง num_heads / G | ใกล้เคียง MHA |
| MQA    | 1 | ลดลง num_heads | ลดลงเล็กน้อย |
| MLA    | latent, คลายการบีบอัดรายหัว | เล็กกว่า MQA | ใกล้เคียง MHA |

สำหรับโมเดลที่มีพารามิเตอร์เกิน ~13B GQA หรือ MLA แทบเป็นสิ่งที่ต้องใช้ MHA เต็มรูปแบบในขนาดใหญ่จะทำให้ KV cache บานปลายจนแก้ยาก

### ตัวปรับที่ 5: Mixture of Experts

MLP แบบ dense ใช้พารามิเตอร์ทั้งหมดกับทุก token MLP แบบ MoE มี K experts ต่อบล็อก และมี router ที่เลือก top-k experts ต่อ token (โดยทั่วไปคือ top-2) มีเพียงน้ำหนักของ experts เหล่านั้นเท่านั้นที่ถูกคำนวณ forward สำหรับ token นั้น

```
router_logits = xW_r
indices, weights = top_k(router_logits, k=2)
output = sum_i weights[i] * expert[indices[i]](x)
```

จุดเด่นคือ คุณสามารถมี 64 experts ขนาด 7B ต่อตัว (ทำให้จำนวนพารามิเตอร์รวมมหาศาล) ขณะที่รันเพียง 2 ตัวต่อ token (ทำให้การคำนวณต่อ token เท่ากับโมเดล dense 7B) Mixtral 8x7B มีพารามิเตอร์รวม 47B แต่ใช้เพียง 13B ต่อ token DeepSeek-V3 มีพารามิเตอร์รวม 671B แต่ใช้เพียง 37B ต่อ token

```mermaid
graph LR
    I["Token hidden state"] --> R["Router\n(linear -> softmax)"]
    R --> T["Top-k selection"]
    T --> E1["Expert 1\n(MLP)"]
    T --> E2["Expert 2\n(MLP)"]
    T --> EN["Expert 64\n(MLP, unused)"]
    E1 --> S["Weighted sum"]
    E2 --> S
    S --> O["Output"]

    style EN fill:#eeeeee,stroke:#999,color:#999
    style E1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style E2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style R fill:#1a1a2e,stroke:#e94560,color:#fff
```

ข้อดีคือ การคำนวณเท่าเดิมแต่มีพารามิเตอร์มากขึ้นและมี capacity ที่ดีขึ้น ข้อเสียคือ หน่วยความจำของ experts ยังต้องอยู่ที่ใดที่หนึ่ง (การ serve จึงต้องใช้ VRAM มากกว่าโมเดล dense ที่เทียบเท่า) การทำ load-balancing ของ router ทำได้ยาก และการ fine-tune router ระหว่าง alignment เป็นงานวิจัยแยกต่างหาก

### ตัวปรับที่ 6: คง Pre-norm ไว้

Transformer ดั้งเดิมใช้ layer norm หลังแต่ละ sublayer แต่โมเดล open ทุกตัวตั้งแต่ GPT-2 เป็นต้นมาใช้ norm *ก่อน* แต่ละ sublayer Pre-norm เทรนได้ง่ายกว่าอย่างชัดเจนเมื่อโมเดลลึกขึ้น ไม่มีอะไรต้องถกเถียง

### ความแตกต่างของแต่ละโมเดล

นี่คือตารางที่ทำให้ทั้งหมดนี้เป็นรูปธรรม

| โมเดล | ปี | พารามิเตอร์ทั้งหมด | พารามิเตอร์ที่ใช้งาน | Norm | Activation | Position | Attention | MoE | Context |
|-------|------|-------------|---------------|------|-----------|----------|-----------|-----|---------|
| GPT-2 Small | 2019 | 124M | 124M | LayerNorm | GELU | Learned | MHA (12 heads) | ไม่มี | 1k |
| Llama 3 8B | 2024 | 8B | 8B | RMSNorm | SwiGLU | RoPE | GQA (32/8) | ไม่มี | 128k |
| Llama 3 70B | 2024 | 70B | 70B | RMSNorm | SwiGLU | RoPE | GQA (64/8) | ไม่มี | 128k |
| Llama 3 405B | 2024 | 405B | 405B | RMSNorm | SwiGLU | RoPE | GQA (128/16) | ไม่มี | 128k |
| Mistral 7B | 2023 | 7.2B | 7.2B | RMSNorm | SwiGLU | RoPE | GQA | ไม่มี | 32k |
| Mixtral 8x7B | 2023 | 47B | 13B | RMSNorm | SwiGLU | RoPE | GQA | มี (8 experts, top-2) | 32k |
| Gemma 2 9B | 2024 | 9B | 9B | RMSNorm (pre+post) | GeGLU | RoPE + sliding | GQA | ไม่มี | 8k |
| Qwen 2.5 72B | 2024 | 72B | 72B | RMSNorm | SwiGLU | RoPE (YaRN) | GQA (64/8) | ไม่มี | 128k |
| DeepSeek V2 236B | 2024 | 236B | 21B | RMSNorm | SwiGLU | RoPE | MLA | มี (160 experts, top-6) | 128k |
| DeepSeek V3 | 2024 | 671B | 37B | RMSNorm | SwiGLU | RoPE | MLA | มี (256 experts, top-8) | 128k |
| Spark-X2.5 4B | 2026 | 4.1B | 4.1B | RMSNorm | GeGLU | RoPE + sliding (3:1) | GQA (16/4) พร้อม gated output | ไม่มี | 1M |

ลองดูคอลัมน์ RMSNorm เป็นสิ่งที่พบทุกที่ SwiGLU หรือ GeGLU ซึ่งเป็นญาติใกล้ชิด ก็พบทุกที่ RoPE ก็พบทุกที่ GQA พบทุกที่สำหรับโมเดลที่เกิน 7B ยกเว้นตรงที่ถูกแทนที่ด้วย MLA ส่วน MoE คือปัจจัยที่สร้างความแตกต่างในระดับบนสุด

### การอ่าน config.json

Config ของ Llama 3 8B:

```
{
  "hidden_size": 4096,
  "intermediate_size": 14336,
  "num_hidden_layers": 32,
  "num_attention_heads": 32,
  "num_key_value_heads": 8,
  "max_position_embeddings": 131072,
  "rope_theta": 500000.0,
  "rms_norm_eps": 1e-5,
  "vocab_size": 128256
}
```

ทุกฟิลด์สอดคล้องกับสิ่งที่คุณเคยเขียนมาแล้ว โดย config รุ่นใหม่เพิ่มฟิลด์บางตัวที่เปลี่ยนการคำนวณ เครื่องคิดเลขจึงอ่านฟิลด์เหล่านี้เมื่อมีอยู่:

- `head_dim`: กำหนดไว้อย่างชัดเจนเมื่อไม่เท่ากับ `hidden_size / num_attention_heads` Gemma 2 9B มี hidden 3584 และ 16 heads แต่ `head_dim` คือ 256 ดังนั้น Q projection ของมันคือ 3584 x 4096 ไม่ใช่สี่เหลี่ยมจัตุรัส
- `tie_word_embeddings`: ระบุว่า LM head ใช้ embedding matrix ร่วมกันหรือไม่ Llama 3 8B ไม่ได้ tie จึงมี 525M พารามิเตอร์ที่คุณจะพลาดไป หากนับ embedding เพียงครั้งเดียว
- `layer_types` และ `sliding_window`: เลเยอร์ไหน attend ไปยัง full context และเลเยอร์ไหน attend เฉพาะ W token ล่าสุด

- `hidden_size`: มิติของ embedding
- `intermediate_size`: ขนาด hidden ของ MLP (3.5 เท่าของ hidden ซึ่งเป็นการคำนวณแบบ SwiGLU)
- `num_hidden_layers`: ความลึกของสแต็ก
- `num_attention_heads`: จำนวน Q heads
- `num_key_value_heads`: จำนวน KV heads (GQA)
- `max_position_embeddings`: ความยาว context ตอนเทรน
- `rope_theta`: RoPE base frequency Meta ปรับค่านี้จากค่าเริ่มต้น 10k เป็น 500k เพื่อให้ extrapolate กับ context ยาวได้
- `rms_norm_eps`: ความเสถียรเชิงตัวเลข
- `vocab_size`: token

จากค่าเหล่านี้เพียงอย่างเดียว คุณก็คำนวณพารามิเตอร์รวม KV cache และหน่วยความจำ activation สูงสุดได้ ดูสูตรที่แน่นอนได้ที่ `code/main.py`

### งบประมาณหน่วยความจำของ activation

Activation ครองหน่วยความจำตอนเทรนเมื่อโมเดลมีพารามิเตอร์เกินไม่กี่พันล้าน กฎโดยประมาณสำหรับ pre-training (พร้อม gradient checkpointing) คือ

```
activation_mem ~ batch_size * seq_len * hidden_size * num_layers * bytes_per_element
```

สำหรับ Llama 3 8B ที่ batch 1, seq 8192, BF16, 32 เลเยอร์, hidden 4096 จะใช้ activation ประมาณ 8 GB เมื่อมี checkpointing และ 40 GB เมื่อไม่มี นี่คือเหตุผลที่ flash-attention และ ring-attention สำคัญ เพราะมันเขียนการคำนวณ attention ใหม่เพื่อให้ activation พอดีกับหน่วยความจำ

### งบประมาณ KV cache

สำหรับ inference ที่ context สูงสุด

```
kv_cache = 2 * num_layers * num_kv_heads * head_dim * max_seq_len * bytes_per_element
```

Llama 3 8B ที่ context 128k, BF16, head_dim = hidden / num_heads = 128:
`2 * 32 * 8 * 128 * 131072 * 2 = 17.2 GB` ต่อ sequence

น้ำหนักของ 8B มีขนาด 16 GB ใน BF16 ส่วน KV cache ของ sequence 128k เพียงหนึ่งตัวใหญ่กว่าน้ำหนักเสียอีก นี่คือแรงกดดันด้านหน่วยความจำที่ผลักดันงานวิจัยเรื่อง GQA, MLA และการ quantize KV cache

สูตรนี้สมมติว่าทุกเลเยอร์แคช sequence ทั้งหมด เลเยอร์ sliding-window ต้องการเพียง W token ล่าสุดเท่านั้น ดังนั้นสำหรับโมเดลแบบผสม ผลรวมจะคิดเป็นรายเลเยอร์

```
kv_cache = 2 * num_kv_heads * head_dim * bytes_per_element
           * (full_layers * max_seq_len + sliding_layers * min(W, max_seq_len))
```

Spark-X2.5 4B มีเลเยอร์ sliding-window ($W = 512$) ต่อทุกเลเยอร์ full-attention หนึ่งเลเยอร์ คือ full 9 เลเยอร์และ sliding 27 เลเยอร์จากทั้งหมด 36 เลเยอร์ ที่ context 1M token มันใช้ประมาณ 38.7 GB (36 GiB) ต่อ sequence ใน BF16 หากทั้ง 36 เลเยอร์แคช context เต็ม จะใช้ 154.6 GB (144 GiB) เลเยอร์ full เป็นตัวแบกรับต้นทุนเกือบทั้งหมด จึงเป็นเหตุผลที่อัตราส่วน full ต่อ sliding คือตัวเลขแรกที่ควรดูในโมเดล context ยาว

### โมเดลแต่ละตัวเหมาะกับงานไหน

- **GPU 80GB ตัวเดียว ไม่ใช้ MoE**: Llama 3 8B, Mistral 7B, Gemma 2 9B ให้บริการได้ง่ายและมีเครื่องมือรองรับกว้าง
- **Node เดียว (8x80GB) capacity สูง**: Llama 3 70B, Qwen 2.5 72B ความสามารถ dense open ที่สูงที่สุด
- **ความสามารถ open สูงสุด ยอมรับความซับซ้อนของ MoE**: DeepSeek V3, Mixtral 8x22B ให้ความสามารถต่อ FLOP ที่ active ได้ดีที่สุด
- **งานที่ต้องการ context ยาว**: Llama 3 (128k ด้วย RoPE scaling), DeepSeek (ข้อได้เปรียบของ MLA)
- **Serving ที่ latency ต่ำ**: Gemma 2 9B (sliding window ลดการคำนวณ context ยาว)
- **Context ยาวบนงบหน่วยความจำเล็ก**: โมเดล sliding-window แบบผสม เช่น Spark-X2.5 4B ซึ่งมีเพียงหนึ่งในสี่ของเลเยอร์ที่ต้องจ่ายต้นทุนของ full context

```figure
rmsnorm-vs-layernorm
```
## สร้างมันขึ้นมา (Build It)

โค้ดของบทเรียนนี้คือเครื่องคิดเลข เมื่อกำหนด config.json ใดก็ได้ มันจะแสดงจำนวน parameter แยกตามส่วนประกอบ KV cache ที่ max context, อัตราส่วน SwiGLU MLP และสรุปสั้นๆ เกี่ยวกับสถาปัตยกรรม (dense / GQA / MLA / MoE)

```python
config = {
    "hidden_size": 4096, "intermediate_size": 14336,
    "num_hidden_layers": 32, "num_attention_heads": 32,
    "num_key_value_heads": 8, "vocab_size": 128256,
    "max_position_embeddings": 131072,
}
```

สคริปต์จะไล่ดูสถาปัตยกรรมทีละฟิลด์ แล้วคำนวณจำนวน parameter ของ embedding, attention (พร้อมการลดลงจาก GQA และ `head_dim` แบบระบุชัดเจนเมื่อ config กำหนดไว้), MLP (พร้อมการขยายแบบ SwiGLU หรือ GeGLU), layernorm และ LM head ในกรณีที่ไม่ได้ tie กับ embedding จากนั้นจะคำนวณ KV cache ที่ context length ที่กำหนด โดยคำนวณทีละ layer เพื่อให้ sliding-window layer ถูกจำกัดไว้ที่ window ของมัน แล้วแสดงผลสรุป

สำหรับโมเดล dense ผลรวมตรงกับจำนวน parameter ที่เผยแพร่อย่างแม่นยำ เช่น Llama 3 8B ได้ 8,030,261,248, Gemma 2 9B ได้ 9,241,705,984 และ Spark-X2.5 4B ได้ 4,112,079,360 ส่วน Qwen 2.5 72B คลาดเคลื่อนไป 819,200 ซึ่งเป็นโจทย์ของแบบฝึกหัดที่ 1

ดู `code/main.py` สำหรับการ implement

## ใช้งานมัน (Use It)

รันเครื่องคิดเลขกับ config ของ Llama 3 8B, Mistral 7B, Mixtral 8x7B และ DeepSeek V3 ที่มาพร้อมกับสคริปต์ แล้วเปรียบเทียบ parameter breakdown สังเกตว่าโมเดล MoE มีจำนวน total param มากกว่าโมเดล dense มาก แต่จำนวน active param มักน้อยกว่า สังเกตด้วยว่า KV cache ของ DeepSeek V3 เล็กกว่าของ Llama 3 405B แม้จะมี total parameter มากกว่า นั่นคือ MLA ทำงานอยู่

จากนั้นเปรียบเทียบ Gemma 2 9B กับ Spark-X2.5 4B สำหรับทั้งสองโมเดล สคริปต์จะแสดง KV cache ที่ใช้งานจริง และ KV cache ที่จะต้องใช้หากทุก layer เป็น full attention Gemma 2 สลับ 1:1 ที่ context 8k ดังนั้นการประหยัดจึงไม่มากนัก ส่วน Spark-X2.5 ใช้อัตราส่วน 3:1 กับ window 512 token ที่ 1M ดังนั้นการประหยัดคือ 4 เท่า

จากนั้นใส่ config ของโมเดลใดก็ได้ที่คุณมีในเครื่อง อ่านผลสรุป แล้วตัดสินใจว่ามันพอดีกับ GPU ของคุณหรือไม่

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-open-model-picker.md` ขึ้นมา เมื่อกำหนด deployment target (ชนิด GPU, VRAM, context length, latency budget) และ task profile (chat, code, reasoning, long-context) มันจะแนะนำ open model, รูปแบบ quantization จากบทที่ 11 และ inference stack จากบทที่ 12 พร้อมเหตุผลที่อธิบายชัดเจนเกี่ยวกับ architectural knob ทั้งหกตัว

## แบบฝึกหัด (Exercises)

1. อ่าน config ของ Qwen 2.5 72B จาก HuggingFace คำนวณ total parameter ตั้งแต่ศูนย์ เปรียบเทียบกับค่าที่ HF รายงาน แล้วระบุว่าความต่างมาจากไหน (การปัดเศษ head dim, KV sharing factor ฯลฯ)

2. DeepSeek V3 ใช้ 256 experts โดยเลือก top-8 routing คำนวณอัตราส่วนของ experts ที่ถูกเปิดใช้งานต่อจำนวน experts ทั้งหมด แล้วเปรียบเทียบกับ top-2 จาก 8 ของ Mixtral 8x7B การเปลี่ยนจาก sparse (25%) ไปเป็น sparse ที่หนาแน่นกว่า (3%) บอกอะไรเกี่ยวกับ capacity ต่อ FLOP บ้าง

3. คำนวณ KV cache ของ Llama 3 405B ที่ 128k context ใน FP8 และ BF16 ที่ FP8 จะเป็นครึ่งหนึ่งของตัวเลข BF16 คุณสามารถ serve sequence แบบขนานได้กี่ sequence บน node 8xH100 เดียว (แต่ละตัว 80GB รวม 640GB หักด้วยหน่วยความจำของ weight)

4. Gemma 2 สลับระหว่าง full-attention layer กับ sliding-window-attention layer เขียนสมการสำหรับ KV cache เมื่อครึ่งหนึ่งของ layer ใช้ sliding window 4096 token แทน full context จะประหยัดหน่วยความจำได้เท่าไรที่ total context 8k

5. หาโมเดล open ระดับ frontier ที่ออกหลังจากบทเรียนนี้ถูกเขียนขึ้น ระบุว่าโมเดลเลือก knob ใดจากทั้งหกตัว และมันเพิ่ม knob ตัวที่เจ็ดเข้ามาหรือไม่ หลักสูตรจะรู้สึกล้าสมัยทันทีที่มีสถาปัตยกรรมใหม่เปิดตัว เป้าหมายคืออัปเดตตารางของคุณโดยไม่ต้องสร้างแบบจำลองความเข้าใจในหัวใหม่ทั้งหมด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| RMSNorm | "LayerNorm ที่ไม่ลบค่าเฉลี่ย" | ทำ normalization ด้วย root mean square เพียงอย่างเดียว พร้อม scale ที่เรียนรู้ได้ — ถูกกว่าและให้ผลใกล้เคียงกับ LayerNorm |
| RoPE | "ตำแหน่งแบบ rotary" | หมุนเวกเตอร์ Q และ K ทีละคู่ 2 มิติ ด้วยมุมที่ขึ้นกับตำแหน่ง — ขยายไปเกินความยาวตอนเทรนได้ด้วยเทคนิค scaling |
| SwiGLU | "กลไก MLP ตัวใหม่" | Gated linear unit ที่ใช้ Swish: `(xW1) * sigmoid(xW1) * xV` — เป็นมาตรฐานในทุกโมเดล open ตั้งแต่ปี 2024 เป็นต้นไป |
| GQA | "attention แบบกลางๆ" | Grouped-Query Attention: กลุ่ม Q head จำนวน G กลุ่ม ใช้ K และ V head ร่วมกันกลุ่มละหนึ่งชุด — ลดขนาด KV cache โดยไม่เสียความแม่นยำเหมือน MQA |
| MLA | "attention ของ DeepSeek" | Multi-Head Latent Attention: บีบอัด K/V ให้เป็น latent ระดับต่ำที่ใช้ร่วมกัน แล้วขยายกลับต่อ head — KV cache เล็กที่สุดสำหรับโมเดลขนาดใหญ่ |
| MoE | "experts แบบ sparse" | Mixture of Experts: มี MLP N ตัวในแต่ละ block, router เลือก top-k ต่อ token — total params มหาศาล แต่ active params น้อย |
| Top-k routing | "เลือก k experts ต่อ token" | router คำนวณคะแนนของแต่ละ expert แล้วเปิดใช้งาน k ตัวที่มีคะแนนสูงสุด — k ทั่วไปอยู่ระหว่าง 2 (Mixtral) ถึง 8 (DeepSeek) |
| YaRN | "ยืด RoPE" | Yet another RoPE extension — interpolate มุม rotary เพื่อขยาย context จาก 8k ไปถึง 128k+ ตอน inference |
| Sliding-window attention | "ไม่ต้องดูทุกอย่าง" | แต่ละ token attend เฉพาะ $W$ token ล่าสุด — จำกัดต้นทุน attention ไว้ที่ $O(W)$ ต่อ token ใช้ใน Gemma 2 และ Mistral รุ่นแรกๆ |
| Active params | "สิ่งที่ทำงานต่อ token" | สำหรับโมเดล MoE คือจำนวน parameter ที่ผ่าน forward pass ต่อ token (น้อยกว่า total params มาก) — เป็นตัวกำหนด FLOPs ต่อ token |

## อ่านเพิ่มเติม (Further Reading)

- [Dubey et al., 2024 -- "The Llama 3 Herd of Models"](https://arxiv.org/abs/2407.21783) -- เอกสารอ้างอิงด้านสถาปัตยกรรมและการเทรนของตระกูล dense Llama 3
- [DeepSeek-AI, 2024 -- "DeepSeek-V3 Technical Report"](https://arxiv.org/abs/2412.19437) -- MLA รวมกับ auxiliary-loss-free load balancing และ MoE 671B
- [Jiang et al., 2024 -- "Mixtral of Experts"](https://arxiv.org/abs/2401.04088) -- เปเปอร์ต้นแบบของโมเดล MoE แบบ open
- [Su et al., 2021 -- "RoFormer: Enhanced Transformer with Rotary Position Embedding"](https://arxiv.org/abs/2104.09864) -- เปเปอร์ของ RoPE
- [Shazeer, 2020 -- "GLU Variants Improve Transformer"](https://arxiv.org/abs/2002.05202) -- SwiGLU, GeGLU และตัวแปรอื่นๆ
- [Ainslie et al., 2023 -- "GQA: Training Generalized Multi-Query Transformer Models"](https://arxiv.org/abs/2305.13245) -- เปเปอร์ของ GQA
- [Gemma 2 Team, 2024 -- "Gemma 2: Improving Open Language Models at a Practical Size"](https://arxiv.org/abs/2408.00118) -- hybrid ของ full + sliding attention และ pre + post-norm
- [Qwen Team, 2024 -- "Qwen 2.5 Technical Report"](https://arxiv.org/abs/2412.15115) -- การขยาย context ด้วย YaRN และสูตรการเทรนแบบ long-context
