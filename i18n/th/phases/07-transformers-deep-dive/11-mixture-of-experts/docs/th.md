# การผสมผสานผู้เชี่ยวชาญ (MoE) (Mixture of Experts (MoE))

> dense 70B transformer หนึ่งตัวจะเปิดใช้งานทุกพารามิเตอร์สำหรับทุก token ส่วน MoE 671B เปิดใช้งานแค่ 37B ต่อ token และทำผลได้ดีกว่าในทุก benchmark sparsity คือแนวคิดการขยายสเกลที่สำคัญที่สุดของทศวรรษนี้

**Type:** Build
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 05 (Full Transformer), Phase 7 · 07 (GPT)
**Time:** ~45 minutes

## ปัญหา (The Problem)

FLOPs ของ dense transformer ตอน inference เท่ากับจำนวนพารามิเตอร์ (คูณ 2 สำหรับ forward pass) เมื่อขยายโมเดล dense ทุก token ต้องจ่ายค่าคำนวณเต็มจำนวน ภายในปี 2024 แนวหน้าของวงการชนกำแพงการคำนวณ เพื่อให้โมเดลฉลาดขึ้นอย่างมีนัยสำคัญ คุณต้องใช้ FLOPs ต่อ token เพิ่มขึ้นแบบเอ็กซ์โพเนนเชียล

Mixture of Experts ตัดความเชื่อมโยงนี้ ให้แทนที่แต่ละ FFN ด้วย $E$ expert อิสระ พร้อม router ที่เลือก $k$ expert ต่อ token พารามิเตอร์ทั้งหมด = $E \times \text{FFN size}$ พารามิเตอร์ที่ทำงานต่อ token = $k \times \text{FFN size}$ การตั้งค่าทั่วไปในปี 2026 คือ $E=256$, $k=8$ พื้นที่จัดเก็บขยายตามจำนวน $E$ ส่วนการคำนวณขยายตามจำนวน $k$

แนวหน้าของปี 2026 เป็น MoE เกือบทั้งหมด ได้แก่ DeepSeek-V3 (671B ทั้งหมด / 37B ที่ทำงาน), Mixtral 8×22B, Qwen2.5-MoE, Llama 4, Kimi K2 และ gpt-oss ใน leaderboard อิสระของ Artificial Analysis โมเดล open-source สิบอันดับแรกเป็น MoE ทั้งหมด

## แนวคิด (The Concept)

![MoE layer: router selects k of E experts per token](../assets/moe.svg)

### การสลับ FFN

block ของ dense transformer:

```
h = x + attn(norm(x))
h = h + FFN(norm(h))
```

block ของ MoE:

```
h = x + attn(norm(x))
scores = router(norm(h))              # (N_tokens, E)
top_k = argmax_k(scores)              # pick k of E per token
h = h + sum_{e in top_k}(
        gate(scores[e]) * Expert_e(norm(h))
    )
```

expert แต่ละตัวเป็น FFN อิสระ (โดยทั่วไปคือ SwiGLU) router เป็น linear layer เดียว แต่ละ token เลือก `k` expert ของตัวเอง และได้ผลรวมถ่วงน้ำหนักแบบ gated จาก output ของ expert เหล่านั้น

### ปัญหาการปรับสมดุลโหลด

ถ้า router ส่ง token 90% ไปที่ expert 3 expert ตัวอื่นจะไม่ได้งานเลย มีวิธีแก้สามแบบที่ถูกลองมาแล้ว

1. **auxiliary load-balancing loss** (Switch Transformer, Mixtral) เพิ่มบทลงโทษที่แปรตามความแปรปรวนของการใช้งาน expert วิธีนี้ได้ผล แต่เพิ่ม hyperparameter และสัญญาณ gradient อีกชุดหนึ่ง
2. **expert capacity + token dropping** (Switch รุ่นแรก) แต่ละ expert ประมวลผลได้สูงสุด $C \times N/E$ token token ที่เกินจะข้าม layer นี้ไป วิธีนี้ทำให้คุณภาพลดลง
3. **auxiliary-loss-free balancing** (DeepSeek-V3) เพิ่ม bias ต่อ expert ที่เรียนรู้ได้ เพื่อเลื่อนการเลือก top-k ของ router bias นี้ถูกอัปเดตนอก training loss จึงไม่มีบทลงโทษต่อ objective หลัก นี่คือการปลดล็อกครั้งใหญ่ของปี 2024

วิธีของ DeepSeek-V3: หลังแต่ละ training step ให้ตรวจสอบ expert ทุกตัวว่าการใช้งานสูงหรือต่ำกว่าเป้าหมาย แล้วปรับ bias ไปทางนั้นทีละ `±γ` การเลือกใช้ `scores + bias` ส่วนความน่าจะเป็นของ expert ที่ใช้ในการ gating คือ `scores` แบบดิบที่ไม่ถูกแก้ไข วิธีนี้แยกการ routing ออกจากการแสดงผล

### shared expert

DeepSeek-V2/V3 ยังแบ่ง expert ออกเป็น *shared* และ *routed* token ทุกตัวจะผ่าน shared expert ทั้งหมด ส่วน routed expert ถูกเลือกด้วย top-k shared expert เก็บความรู้ทั่วไป ส่วน routed expert เชี่ยวชาญเฉพาะทาง V3 ใช้ shared expert 1 ตัว และ routed expert 256 ตัวโดยเลือก top-8

### fine-grained expert

MoE แบบคลาสสิก (GShard, Switch) แต่ละ expert กว้างเท่า FFN เต็มตัว จำนวน `E` มีน้อย (8–64) และ `k` ก็น้อย (1–2)

MoE แบบ fine-grained สมัยใหม่ (DeepSeek-V3, Qwen-MoE) แต่ละ expert แคบกว่า (1/8 ของขนาด FFN) จำนวน $E$ มีมาก (256 ขึ้นไป) และ $k$ มีมากกว่า (8 ขึ้นไป) พารามิเตอร์รวมเท่าเดิม แต่จำนวนการผสมผสานเพิ่มเร็วกว่ามาก ทำให้มี "expert" ที่เป็นไปได้ต่อ token ถึง $\binom{256}{8} \approx 400$ ล้านล้านแบบ คุณภาพสูงขึ้น ส่วน latency คงที่

### ต้นทุนการคำนวณ

ต่อ token ต่อ layer:

| การตั้งค่า | พารามิเตอร์ที่ทำงานต่อ token | พารามิเตอร์ทั้งหมด |
|--------|-----------------------|--------------|
| Mixtral 8×22B | ~39B | 141B |
| Llama 3 70B (dense) | 70B | 70B |
| DeepSeek-V3 | 37B | 671B |
| Kimi K2 (MoE) | ~32B | 1T |

DeepSeek-V3 ทำผลได้ดีกว่า Llama 3 70B (dense) ใน benchmark เกือบทุกตัว ขณะที่ใช้ **FLOPs ที่ทำงานต่อ token น้อยกว่า** พารามิเตอร์มากขึ้นหมายถึงความรู้มากขึ้น FLOPs ที่ทำงานมากขึ้นหมายถึงการคำนวณต่อ token มากขึ้น MoE แยกสองอย่างนี้ออกจากกัน

### ข้อจำกัด: หน่วยความจำ

expert ทั้งหมดต้องอยู่บน GPU ไม่ว่าตัวไหนจะทำงาน โมเดล 671B ต้องใช้ VRAM ประมาณ 1.3 TB สำหรับน้ำหนัก fp16 การ deploy MoE ระดับแนวหน้าต้องใช้ expert parallelism คือกระจาย expert ไปยัง GPU หลายตัว และส่ง token ข้ามเครือข่าย latency ถูกกำหนดโดยการสื่อสารแบบ all-to-all ไม่ใช่ matmul

```figure
expert-routing
```

## ลงมือสร้าง (Build It)

ดู `code/main.py` MoE layer ขนาดกะทัดรัดที่เขียนด้วย stdlib ล้วน ประกอบด้วย:

- `n_experts=8` expert แบบ SwiGLU (แต่ละตัวเป็น linear หนึ่งชั้น เพื่อการอธิบาย)
- routing แบบ top-k=2
- น้ำหนัก gating ที่ normalize ด้วย softmax
- auxiliary-loss-free balancing ผ่าน bias ต่อ expert

`code/main.rs` คือการ port เป็น Rust ที่มีฟังก์ชันและ demo เดียวกัน ใช้เฉพาะ standard library ตัวเลขสุ่มจะต่างจาก Python แต่ข้อสรุปที่พิมพ์ออกมาเหมือนกัน

```bash
python3 code/main.py
rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson
```

### ขั้นที่ 1: router

```python
def route(hidden, W_router, top_k, bias):
    scores = [sum(h * w for h, w in zip(hidden, W_router[e])) for e in range(len(W_router))]
    biased = [s + b for s, b in zip(scores, bias)]
    top_idx = sorted(range(len(biased)), key=lambda i: -biased[i])[:top_k]
    # softmax over ORIGINAL scores of the chosen experts
    chosen = [scores[i] for i in top_idx]
    m = max(chosen)
    exps = [math.exp(c - m) for c in chosen]
    s = sum(exps)
    gates = [e / s for e in exps]
    return top_idx, gates
```

bias มีผลต่อการเลือก ไม่ใช่ต่อ gate weight นี่คือเคล็ดลับของ DeepSeek-V3 bias ช่วยแก้ความไม่สมดุลของโหลดโดยไม่บิดการทำนายของโมเดล

### ขั้นที่ 2: ส่ง 100 token ผ่าน router

บันทึกว่า expert แต่ละตัวทำงานบ่อยแค่ไหน ถ้าไม่มี bias การใช้งานจะเอียง เมื่อมี loop การอัปเดต bias (`-γ` สำหรับ expert ที่ใช้มากเกินไป และ `+γ` สำหรับตัวที่ใช้น้อยเกินไป) การใช้งานจะลู่เข้าสู่การกระจายสม่ำเสมอภายในไม่กี่รอบ

### ขั้นที่ 3: เปรียบเทียบจำนวนพารามิเตอร์

พิมพ์ "dense equivalent" ของการตั้งค่า MoE สำหรับการตั้งค่าแบบ DeepSeek-V3: routed expert 256 ตัว + shared expert 1 ตัว, 8 ตัวที่ทำงาน, d_model=7168 จำนวนพารามิเตอร์ทั้งหมดมากจนน่าตกใจ ส่วนจำนวนที่ทำงานมีแค่หนึ่งในเจ็ดของ dense Llama 3 70B

## การใช้งาน (Use It)

การโหลดจาก HuggingFace:

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
model = AutoModelForCausalLM.from_pretrained("mistralai/Mixtral-8x22B-v0.1")
```

inference ระดับ production ปี 2026: vLLM รองรับ MoE routing ในตัว SGLang มี path แบบ expert-parallel ที่เร็วที่สุด ทั้งสองจัดการ top-k selection และ expert parallelism ให้โดยอัตโนมัติ

**เมื่อไรควรเลือก MoE:**
- คุณต้องการคุณภาพระดับแนวหน้าด้วยต้นทุน inference ต่อ token ที่ต่ำกว่า
- คุณมีโครงสร้างพื้นฐาน VRAM / expert-parallel
- workload ของคุณหนักด้วย token (chat, code) ไม่ใช่หนักด้วย context (เอกสารยาว)

**เมื่อไรไม่ควรเลือก MoE:**
- การ deploy บน edge คุณต้องจ่ายพื้นที่จัดเก็บเต็มจำนวนสำหรับทุก FLOP ที่ทำงาน
- การให้บริการผู้ใช้คนเดียวที่ latency สำคัญ การ routing ของ expert เพิ่ม overhead
- โมเดลขนาดเล็ก (<7B) ข้อได้เปรียบด้านคุณภาพของ MoE จะปรากฏเฉพาะเหนือ threshold การคำนวณ (ประมาณ 6B พารามิเตอร์ที่ทำงาน)

## นำไปใช้งานจริง (Ship It)

ดู `outputs/skill-moe-configurator.md` skill นี้เลือก E, k และรูปแบบ shared-expert สำหรับ MoE ใหม่ จากงบพารามิเตอร์ จำนวน token ที่ใช้เทรน และเป้าหมายการ deploy

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` สังเกตว่าการอัปเดต bias แบบ auxiliary-loss-free ทำให้การใช้งาน expert เท่ากันอย่างไรในช่วง 50 รอบ
2. **ปานกลาง.** แทนที่ router ที่เรียนรู้ได้ด้วย router แบบ hash (กำหนดแน่นอน ไม่มีการเรียนรู้) เปรียบเทียบคุณภาพและความสมดุล ทำไม router ที่เรียนรู้ได้จึงดีกว่า
3. **ยาก.** ใช้งาน "rollout-matched routing" แบบ GRPO (เทคนิคของ DeepSeek-V3.2): บันทึกว่า expert ใดทำงานระหว่าง inference แล้วบังคับ routing เดิมระหว่างการคำนวณ gradient วัดผลกระทบบน policy-gradient setup ขนาดเล็ก

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Expert | "FFN ตัวหนึ่งในหลายตัว" | FFN อิสระ; พารามิเตอร์ที่ถูกจัดสรรให้ส่วนย่อยแบบ sparse ของการคำนวณ FFN |
| Router | "ตัวเกต" | linear layer เล็ก ๆ ที่ให้คะแนนแต่ละ token กับแต่ละ expert; การเลือกแบบ top-k |
| Top-k routing | "k expert ที่ทำงานต่อ token" | การคำนวณ FFN ของแต่ละ token ผ่าน expert จำนวน k ตัวพอดี ถ่วงน้ำหนักด้วย gate |
| Auxiliary loss | "บทลงโทษการปรับสมดุลโหลด" | เทอม loss เพิ่มเติมที่ลงโทษการใช้งาน expert ที่เอียง |
| Auxiliary-loss-free | "เทคนิคของ DeepSeek-V3" | การปรับสมดุลผ่าน bias ต่อ expert ที่ใช้กับการเลือกของ router เท่านั้น ไม่มี gradient เพิ่ม |
| Shared expert | "ทำงานตลอดเวลา" | expert เพิ่มเติมที่ทุก token ต้องผ่าน เก็บความรู้ทั่วไป |
| Expert parallelism | "แบ่งตาม expert" | กระจาย expert ต่างกันไปยัง GPU ต่างกัน และส่ง token ข้ามเครือข่าย |
| Sparsity | "พารามิเตอร์ที่ทำงาน < พารามิเตอร์ทั้งหมด" | อัตราส่วน $k \times \text{expert size} / (E \times \text{expert size})$; 37/671 ≈ 5.5% สำหรับ DeepSeek-V3 |

## อ่านเพิ่มเติม (Further Reading)

- [Shazeer et al. (2017). Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer](https://arxiv.org/abs/1701.06538) — แนวคิดต้นฉบับ
- [Fedus, Zoph, Shazeer (2022). Switch Transformer: Scaling to Trillion Parameter Models with Simple and Efficient Sparsity](https://arxiv.org/abs/2101.03961) — Switch โมเดล MoE คลาสสิก
- [Jiang et al. (2024). Mixtral of Experts](https://arxiv.org/abs/2401.04088) — Mixtral 8×7B
- [DeepSeek-AI (2024). DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437) — MLA + MoE แบบ auxiliary-loss-free + MTP
- [Wang et al. (2024). Auxiliary-Loss-Free Load Balancing Strategy for Mixture-of-Experts](https://arxiv.org/abs/2408.15664) — งานวิจัยการปรับสมดุลด้วย bias
- [Dai et al. (2024). DeepSeekMoE: Towards Ultimate Expert Specialization in Mixture-of-Experts Language Models](https://arxiv.org/abs/2401.06066) — การแยก fine-grained + shared-expert ที่ router ของบทเรียนนี้ใช้
- [Kim et al. (2022). DeepSpeed-MoE: Advancing Mixture-of-Experts Inference and Training](https://arxiv.org/abs/2201.05596) — งานต้นฉบับเรื่อง shared expert
