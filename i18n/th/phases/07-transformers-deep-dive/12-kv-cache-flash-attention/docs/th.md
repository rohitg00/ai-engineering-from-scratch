# KV Cache, Flash Attention และการปรับแต่ง Inference (KV Cache, Flash Attention & Inference Optimization)

> การเทรนทำงานแบบขนานและถูกจำกัดด้วย FLOP ส่วน inference ทำงานแบบต่อเนื่องและถูกจำกัดด้วยหน่วยความจำ คอขวดต่างกัน เทคนิคที่ใช้จึงต่างกันด้วย

**Type:** Build
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 02 (Self-Attention), Phase 7 · 05 (Full Transformer), Phase 7 · 07 (GPT)
**Time:** ~75 minutes

## ปัญหา (The Problem)

autoregressive decoder แบบ naive ต้องทำงาน $O(N^2)$ เพื่อสร้าง $N$ token โดยในแต่ละขั้นต้องคำนวณ attention ซ้ำทั้ง prefix ทั้งหมด ถ้าเป็นคำตอบยาว 4K token จะมีการดำเนินการ attention ประมาณ 16M ครั้ง ซึ่งส่วนใหญ่ซ้ำซ้อนโดยไม่จำเป็น เมื่อคำนวณ hidden state ของ prefix token เสร็จแล้ว ค่าจะคงที่ไม่เปลี่ยนแปลง คุณจึงแค่ต้องเอา query ของ token ใหม่ไปเทียบกับ key และ value ที่แคชไว้ของทุก token ก่อนหน้า

นอกจากนี้ attention เองก็ย้ายข้อมูลจำนวนมาก attention แบบมาตรฐานต้องสร้างเมทริกซ์คะแนนขนาด N×N, ผลลัพธ์ softmax ขนาด N×d และ output สุดท้ายขนาด N×d ซึ่งทำให้มีการอ่านและเขียนไปยัง HBM มากเกินไป เมื่อ N≥2K attention จะถูกจำกัดด้วยหน่วยความจำก่อนที่จะถูกจำกัดด้วย FLOP kernel ของ attention แบบคลาสสิกใช้ GPU รุ่นใหม่ได้ต่ำกว่าศักยภาพ 4–10 เท่า

มีการปรับแต่งสองอย่างจาก Dao et al. ที่ทำให้ inference ระดับแนวหน้าจาก "ช้า" กลายเป็น "เร็ว":

1. **KV cache** เก็บเวกเตอร์ K และ V ของทุก prefix token attention ของ token ใหม่แต่ละตัวคือ query หนึ่งตัวที่เทียบกับ key ที่แคชไว้ inference ลดลงจาก $O(N^2)$ เหลือ $O(N)$ ต่อหนึ่งขั้นของการ generate
2. **Flash Attention** แบ่งการคำนวณ attention เป็น tile เพื่อให้เมทริกซ์ N×N ทั้งก้อนไม่ต้องถูกส่งไปยัง HBM การคำนวณ softmax และ matmul ทั้งหมดเกิดขึ้นใน SRAM ได้ความเร็วเพิ่มขึ้นประมาณ 2–4 เท่าบน A100 และ 5–10 เท่าบน H100 เมื่อใช้ FP8

ปัจจุบันปี 2026 ทั้งสองอย่างเป็นมาตรฐานที่ใช้กันทั่วไป inference stack ที่ใช้งานจริงทุกตัว (vLLM, TensorRT-LLM, SGLang, llama.cpp) ต่างรองรับ และโมเดลระดับแนวหน้าทุกตัวเปิด Flash Attention ไว้

## แนวคิด (The Concept)

![KV cache growth and Flash Attention tiling](../assets/kv-cache-flash-attn.svg)

### การคำนวณขนาดของ KV cache

ต่อ decoder layer ต่อ token โดยรวมทุก KV head:

```
bytes_per_token_per_layer = 2 * n_kv_heads * d_head * dtype_size
                          ^
                          K and V
```

สำหรับโมเดล 7B ที่มี 32 layers, 32 heads (ใช้ทั้งหมดสำหรับ K และ V), d_head=128, fp16:

```
per token per layer = 2 * 32 * 128 * 2 = 16384 bytes (16 KiB)
per token (32 layers) = 512 KiB
per 32K context = 16 GiB
```

สำหรับ Llama 3 70B (80 layers, d_head=128, GQA ที่มี 8 KV heads):

```
per token per layer = 2 * 8 * 128 * 2 = 4096 bytes (4 KiB)
per 32K context = 10 GiB
```

ขนาด 10 GiB ที่ 32K จะโตเป็น 40 GiB ที่ 128K ซึ่งเท่ากับความจุทั้งหมดของ A100 ขนาด 40 GB ที่ใช้ไปกับ KV cache เพียงอย่างเดียวที่ batch size 1

**GQA คือจุดที่ทำให้ KV cache ประหยัดขึ้น** MHA ที่มี 64 KV heads จะใหญ่กว่า 8 เท่า ประมาณ 80 GiB ที่ 32K ส่วน MLA บีบอัดได้มากกว่านั้นอีก

ลองปรับมิติข้อมูลดูและดูว่าขนาดของ cache เปลี่ยนไปอย่างไร ลองเพิ่มความยาว sequence หรือ batch แล้วดูว่ามันเกิน GPU หนึ่งตัวได้เร็วแค่ไหน:

```figure
kv-cache-sizer
```

### Flash Attention: เทคนิค tiling

attention แบบมาตรฐาน:

```
S = Q @ K^T          (HBM read, N×N, HBM write)
P = softmax(S)       (HBM read, HBM write)
O = P @ V            (HBM read, HBM write)
```

มีการไป-กลับ HBM สามครั้ง บน H100 แบนด์วิดท์ของ HBM อยู่ที่ 3 TB/s ส่วน SRAM อยู่ที่ 30 TB/s ทุกครั้งที่ไป HBM จะช้าลงเป็นสิบเท่าเมื่อเทียบกับการเก็บทุกอย่างไว้บนชิป

Flash Attention:

```
for each block of Q (tile size ~128 × 128):
    load Q_tile into SRAM
    for each block of K, V:
        load K_tile, V_tile into SRAM
        compute S_tile = Q_tile @ K_tile^T     (SRAM)
        running softmax aggregation             (SRAM)
        accumulate into O_tile                  (SRAM)
    write O_tile to HBM
```

มีการไป HBM เพียงหนึ่งครั้งต่อ tile ขนาดหน่วยความจำที่ใช้โดยรวมลดลงจาก $O(N^2)$ เหลือ $O(N)$ ส่วน backward pass จะคำนวณค่าบางส่วนใหม่จาก forward pass แทนการเก็บไว้ ซึ่งประหยัดหน่วยความจำอีกทางหนึ่ง

**เทคนิคเชิงตัวเลข** running softmax จะเก็บ `(max, sum)` ข้ามแต่ละ tile เพื่อให้การ normalize ตอนสุดท้ายแม่นยำ นี่ไม่ใช่การประมาณ Flash Attention ให้ output ที่ bit-identical กับ attention แบบมาตรฐาน (ยกเว้นความคลาดเคลื่อนจาก fp16 ที่ไม่ได้เป็น associative)

**วิวัฒนาการของเวอร์ชัน:**

| เวอร์ชัน | ปี | การเปลี่ยนแปลงหลัก | Speedup บนฮาร์ดแวร์อ้างอิง |
|---------|------|-----------|-------------------------------|
| Flash 1 | 2022 | kernel แบบ tiled ใน SRAM | 2× บน A100 |
| Flash 2 | 2023 | parallelism ที่ดีขึ้น, จัดลำดับ causal เป็นอันดับแรก | 3× บน A100 |
| Flash 3 | 2024 | asynchrony ของ Hopper, FP8 | 1.5–2× บน H100 (~740 TFLOPs FP16) |
| Flash 4 | 2026 | pipeline 5 ขั้นของ Blackwell, exp2 ที่ทำใน software | เน้น inference (ใช้ได้เฉพาะ forward ในช่วงแรก) |

Flash 4 ใช้ได้เฉพาะ forward pass ตอนเปิดตัว การเทรนยังใช้ Flash 3 อยู่ การรองรับ GQA และ varlen ของ Flash 4 ยังอยู่ระหว่างดำเนินการ (กลางปี 2026)

### Speculative decoding: อีกหนึ่งทางลด latency

โมเดลขนาดเล็กที่ถูกกว่าเสนอ token N ตัว แล้วโมเดลใหญ่ตรวจสอบทั้ง N ตัวพร้อมกัน ถ้าการตรวจสอบยอมรับ k token คุณจ่ายแค่ forward pass ของโมเดลใหญ่หนึ่งครั้งเพื่อได้ k token โดยทั่วไป k อยู่ที่ 3–5 สำหรับโค้ดและข้อความทั่วไป

แนวทางค่าเริ่มต้นปี 2026:
- **EAGLE 2 / Medusa** draft head ที่รวมอยู่ในโมเดลและใช้ hidden state ร่วมกับ verifier ให้ความเร็วเพิ่มขึ้น 2–3 เท่าโดยคุณภาพไม่ลดลง
- **Speculative decoding ด้วย draft model** ให้ความเร็วเพิ่มขึ้น 2–4 เท่าบนฮาร์ดแวร์ทั่วไป
- **Lookahead decoding** ใช้ Jacobi iteration ไม่ต้องใช้ draft model เป็นเทคนิคเฉพาะทางแต่ไม่มีค่าใช้จ่าย

### Continuous batching

batching แบบคลาสสิกของ inference จะรอให้ sequence ที่ช้าที่สุดเสร็จก่อน แล้วค่อยเริ่ม batch ใหม่ ซึ่งทำให้ GPU ว่างเปล่าเมื่อคำตอบสั้นเสร็จก่อน

Continuous batching (เปิดตัวครั้งแรกใน Orca และปัจจุบันมีใน vLLM, TensorRT-LLM, SGLang) จะสลับ request ใหม่เข้า batch ทันทีที่ request เก่าเสร็จ ให้ throughput เพิ่มขึ้น 5–10 เท่าสำหรับงาน chat ทั่วไป

### PagedAttention: KV cache ในรูปแบบ virtual memory

เป็นฟีเจอร์เด่นของ vLLM KV cache ถูกจัดสรรเป็นบล็อกละ 16 token และมี page table ที่แมปตำแหน่ง logical ไปยังบล็อก physical วิธีนี้ทำให้แชร์ KV ระหว่าง sample ที่รันขนานกันได้ (beam search, parallel sampling), สลับ prefix ได้ทันทีสำหรับ prompt caching และจัดการ memory ให้ไม่กระจัดกระจายได้ ให้ throughput ดีกว่าการจัดสรรแบบ contiguous แบบ naive ถึง 4 เท่า

```figure
flash-attention-memory
```

## ลงมือสร้าง (Build It)

```figure
iso-machine {"machine":"kv-cache"}
```

ดูได้ที่ `code/main.py` หรือเวอร์ชัน Rust ที่ `code/main.rs` การรันเวอร์ชัน Rust ใช้คำสั่ง: `rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson` เราจะเขียนสิ่งต่อไปนี้:

1. decoder แบบ incremental แบบ naive $O(N^2)$
2. decoder ที่ใช้ KV cache แบบ $O(N)$
3. tiled softmax ที่จำลองอัลกอริทึม running-max ของ Flash Attention

### ขั้นที่ 1: KV cache

```python
class KVCache:
    def __init__(self, n_layers, n_heads, d_head):
        self.K = [[[] for _ in range(n_heads)] for _ in range(n_layers)]
        self.V = [[[] for _ in range(n_heads)] for _ in range(n_layers)]

    def append(self, layer, head, k, v):
        self.K[layer][head].append(k)
        self.V[layer][head].append(v)

    def read(self, layer, head):
        return self.K[layer][head], self.V[layer][head]
```

เรียบง่าย: เก็บเวกเตอร์ K และ V ของแต่ละ token ที่เพิ่มขึ้นเรื่อยๆ ใน list ที่แยกตาม layer และ head

### ขั้นที่ 2: tiled softmax

```python
def tiled_softmax_dot(q, K, V, tile=4):
    """Flash-attention-style softmax(qK^T)V with running max/sum."""
    m = float("-inf")
    s = 0.0
    out = [0.0] * len(V[0])
    for start in range(0, len(K), tile):
        k_block = K[start:start + tile]
        v_block = V[start:start + tile]
        scores = [sum(qi * ki for qi, ki in zip(q, k)) for k in k_block]
        new_m = max(m, *scores)
        exp_old = math.exp(m - new_m) if m != float("-inf") else 0.0
        exp_new = [math.exp(sc - new_m) for sc in scores]
        s = s * exp_old + sum(exp_new)
        for j in range(len(out)):
            out[j] = out[j] * exp_old + sum(e * v[j] for e, v in zip(exp_new, v_block))
        m = new_m
    return [o / s for o in out]
```

ให้ output ที่ bit-identical กับ `softmax(qK) V` ในครั้งเดียว แต่ในทุกช่วงเวลา working set จะเป็นบล็อก `tile × d_head` ไม่ใช่ `N × d_head` ทั้งก้อน

### ขั้นที่ 3: เปรียบเทียบ naive กับ cached decoding

นับจำนวนการดำเนินการ attention ทั้งสอง decoder ทำการเทียบ query-key เหมือนกัน ขั้น `t` attend กับ `t` token ดังนั้นจำนวนรวมคือ 1 + 2 + ... + N = N(N+1)/2 โค้ดใช้ N = 10 และแสดงผล 55 สำหรับทั้งสอง decoder สำหรับการ generate 100 token ทั้งสอง decoder ทำการเทียบ 5050 ครั้ง cache ประหยัดการคำนวณ projection ของ K และ V หากไม่มี cache ทุกขั้นจะคำนวณ K และ V ใหม่สำหรับ prefix ทั้งหมด ดังนั้นการ generate 100 token จะคำนวณ token state 5050 ตัว เมื่อมี cache K และ V ของแต่ละ token จะคำนวณเพียงครั้งเดียว การ generate เดียวกันจึงคำนวณ token state แค่ 100 ตัว

## ใช้งานจริง (Use It)

```python
# HuggingFace transformers auto-enables KV cache on decoder-only generate().
from transformers import AutoModelForCausalLM
model = AutoModelForCausalLM.from_pretrained(
    "meta-llama/Llama-3.2-3B",
    attn_implementation="flash_attention_2",  # use FA3 if Hopper
    torch_dtype="bfloat16",
)
# generate() uses KV cache automatically
```

vLLM สำหรับ production:

```bash
pip install vllm
vllm serve meta-llama/Llama-3.1-70B-Instruct \
    --tensor-parallel-size 4 \
    --max-model-len 32768 \
    --enable-prefix-caching \
    --kv-cache-dtype fp8
```

การ cache prefix ข้าม request เป็นจุดที่ได้ประโยชน์มากในปี 2026 system prompt, ตัวอย่าง few-shot หรือเอกสาร context ยาวชุดเดิม จะนำ KV กลับมาใช้ซ้ำได้ในการเรียกแต่ละครั้ง สำหรับงานของ agent ที่มี prompt ของ tool ซ้ำกัน prefix caching ให้ throughput เพิ่มขึ้น 5 เท่าเป็นประจำ

## นำขึ้นใช้งาน (Ship It)

ดู `outputs/skill-inference-optimizer.md` skill นี้จะเลือก implementation ของ attention, กลยุทธ์ KV cache, quantization และ speculative decoding สำหรับการ deploy inference ใหม่

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` ยืนยันว่า naive decoder และ cached decoder ให้ output เหมือนกัน แล้วสังเกตความต่างของจำนวนการดำเนินการ
2. **ปานกลาง.** เขียน prefix caching: เมื่อมี prompt P และ completion หลายตัว ให้รัน forward pass หนึ่งครั้งบน P เพื่อเติม KV cache จากนั้นแตกสาขาไปยังแต่ละ completion วัด speedup เทียบกับการ encode P ใหม่ทุกครั้ง
3. **ยาก.** เขียน PagedAttention แบบจำลอง: KV cache ที่แบ่งเป็นบล็อกคงที่ละ 16 token พร้อม free-list เมื่อ sequence เสร็จ ให้คืนบล็อกเข้า pool จำลอง chat completion 1,000 รายการที่มีความยาวต่างกัน แล้วเปรียบเทียบการกระจัดกระจายของ memory กับการจัดสรรแบบ contiguous

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริงๆ |
|------|-----------------|-----------------------|
| KV cache | "เทคนิคที่ทำให้ decoding เร็ว" | K และ V ที่เก็บไว้จากทุก prefix token ที่ query ใหม่จะ attend ไปหาแทนการคำนวณซ้ำ |
| HBM | "หน่วยความจำหลักของ GPU" | High Bandwidth Memory; 80 GB บน H100, 192 GB บน B200 แบนด์วิดท์ ~3 TB/s |
| SRAM | "หน่วยความจำบนชิป" | หน่วยความจำเร็วต่อ SM ประมาณ 256 KB ต่อ SM บน H100 แบนด์วิดท์ ~30 TB/s |
| Flash Attention | "kernel ของ attention แบบ tiled" | คำนวณ attention โดยไม่ต้องสร้าง N×N ทั้งก้อนใน HBM |
| Continuous batching | "batching ที่ไม่ต้องรอ" | สลับ sequence ที่เสร็จออก และใส่ sequence ใหม่เข้าไป โดยไม่ต้องรอให้ batch ว่าง |
| PagedAttention | "ฟีเจอร์เด่นของ vLLM" | KV cache ที่จัดสรรเป็นบล็อกคงที่พร้อม page table ช่วยขจัดการกระจัดกระจายของ memory |
| Prefix caching | "นำ prompt ยาวกลับมาใช้ซ้ำ" | cache KV ของ prefix ที่ใช้ร่วมกันข้าม request เป็นการลดต้นทุนสำคัญสำหรับ agent |
| Speculative decoding | "draft แล้วตรวจสอบ" | โมเดล draft ราคาถูกเสนอ token แล้วโมเดลใหญ่ตรวจสอบ k ตัวในการ forward pass เดียว |
## อ่านเพิ่มเติม (Further Reading)

- [Dao et al. (2022). FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness](https://arxiv.org/abs/2205.14135) — Flash 1
- [Dao (2023). FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning](https://arxiv.org/abs/2307.08691) — Flash 2
- [Shah et al. (2024). FlashAttention-3: Fast and Accurate Attention with Asynchrony and Low-precision](https://arxiv.org/abs/2407.08608) — Flash 3
- [FlashAttention-4 release notes (Dao-AILab, 2026)](https://github.com/Dao-AILab/flash-attention) — pipeline 5 ขั้นของ Blackwell และเทคนิค software-exp2 ให้อ่าน README ของ repo เพื่อดูข้อควรระวังเรื่องการเปิดตัวที่รองรับเฉพาะ forward ซึ่งบทเรียนนี้กล่าวถึง
- [Kwon et al. (2023). Efficient Memory Management for Large Language Model Serving with PagedAttention](https://arxiv.org/abs/2309.06180) — เปเปอร์ของ vLLM
- [Leviathan et al. (2023). Fast Inference from Transformers via Speculative Decoding](https://arxiv.org/abs/2211.17192) — spec decoding
- [Li et al. (2024). EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty](https://arxiv.org/abs/2401.15077) — เปเปอร์ EAGLE-1/2 สำหรับแนวทาง integrated-draft ที่บทเรียนนี้อ้างถึง
- [Cai et al. (2024). Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads](https://arxiv.org/abs/2401.10774) — แนวทางของ Medusa ที่อ้างถึงควบคู่กับ EAGLE
- [vLLM docs — PagedAttention](https://docs.vllm.ai/en/latest/design/kernel/paged_attention.html) — เนื้อหาเชิงลึกฉบับอ้างอิงเกี่ยวกับการออกแบบ block ขนาด 16 token และ page table
