# Gradient Checkpointing และ Activation Recomputation (Gradient Checkpointing and Activation Recomputation)

> Gradient checkpointing คือเทคนิคการเทรนที่ประหยัดหน่วยความจำ โดยเก็บ intermediate activations เพียงบางส่วนระหว่าง forward pass และคำนวณส่วนที่เหลือใหม่ระหว่าง backpropagation ในบทเรียนนี้คุณจะเขียนมันด้วย NumPy พร้อม cost model และ memory estimator และหาว่าเซกเมนต์ไหนคุ้มค่าที่จะคำนวณใหม่ Backprop เก็บ intermediate activations ทุกตัว ที่ 70B parameters และ 128K context นั่นคือ activations 3 TB ต่อ rank Checkpointing แลก FLOPs กับหน่วยความจำ คือคำนวณใหม่แทนการเก็บ คำถามคือจะทิ้งเซกเมนต์ไหน และคำตอบไม่ใช่ "ทิ้งทั้งหมด"

**Type:** Build
**Languages:** Python (with numpy, optional torch)
**Prerequisites:** Phase 10 Lesson 04 (Pre-Training Mini-GPT), Phase 10 Lesson 05 (Scaling & Distributed)
**Time:** ~70 minutes

## ปัญหา (The Problem)

การเทรน transformer จะเก็บ input ของทุก op ที่ถูก differentiate ใน backward สำหรับแต่ละ layer ได้แก่ input ของ attention, projection Q/K/V, output ของ softmax, input ของ FFN, output ของ norm และ residual stream สำหรับ layer ที่มี hidden size `d`, sequence length `L` และ batch `B` ค่าที่ต้องเก็บมีประมาณ `12 * B * L * d` floats ต่อ layer

สำหรับ `d=8192, L=8192, B=1` นั่นคือประมาณ 805M ค่า หรือ 1.6 GB ต่อ layer ใน BF16 โมเดล 64 layer ใช้ activations ประมาณ 103 GB และนี่ยังไม่รวมการคูณด้วย microbatch size, ยังไม่รวม intermediate ของ attention softmax (`L^2` ต่อ head) และยังไม่รวมสำเนาบางส่วนจาก tensor parallel

บิลสองด้าน: BF16 weights รวมกับ optimizer state อาจพอดีกับ 80GB แต่ activations ดันให้เกินไป Gradient checkpointing (หรือที่เรียกว่า activation recomputation) คือวิธีแก้มาตรฐาน ทิ้ง activations ส่วนใหญ่ แล้วรัน forward ใหม่ระหว่าง backward เพื่อให้ได้มันกลับมา ต้นทุนคือ FLOPs ที่เพิ่มขึ้น ประโยชน์คือหน่วยความจำลดลงตามอัตราส่วนของจำนวน checkpoint segments ต่อจำนวน layer ทั้งหมด

ถ้า checkpoint แบบไม่คิดให้รอบคอบ จะเพิ่ม FLOPs ของ forward pass ต่อ step ประมาณ 33% แต่ถ้าทำอย่างดี ด้วย selective checkpointing ตาม "smart selection" ของ Korthikanti et al. คุณประหยัดหน่วยความจำได้ 5 เท่า โดย FLOP overhead น้อยกว่า 5% และเมื่อใช้ FP8 matmuls, FSDP offload และ expert-parallel MoE เรื่องนี้สำคัญมาก เพราะคุณทั้งหน่วยความจำและการคำนวณที่สิ้นเปลืองไปไม่ได้

## แนวคิด (The Concept)

### Backward ต้องการอะไรจริง ๆ

`output = layer(input)` Backward ต้องการ `grad_input` และ `grad_params` เพื่อคำนวณมัน ต้องใช้:

- `input` (เพื่อคำนวณ `grad_params = input.T @ grad_output` สำหรับ linear layers)
- intermediate ของ activation derivative บางตัว (อนุพันธ์ของ ReLU/GELU/softmax ขึ้นกับค่า activation)

Forward pass เก็บสิ่งเหล่านี้ไว้ให้อัตโนมัติใน autograd graph ทุก `tensor.retain_grad()` และทุก op ที่ต้องใช้ input ของมันจะเก็บ reference ไว้

### Naive Full Checkpointing

แบ่ง network ออกเป็น `N` segments ระหว่าง forward เก็บเฉพาะ *input* ของแต่ละ segment เมื่อ backward ต้องการ intermediate ก็รัน forward ของ segment นั้นอีกครั้งเพื่อสร้างมันขึ้นมา แล้วค่อย differentiate

ตัวอย่าง: transformer 32 layer แบ่งเป็น 32 segments โดยแต่ละ segment มี 1 layer

- หน่วยความจำ: layer inputs 32 ตัว (เล็ก) เทียบกับ 32 * (ปริมาณ activation ต่อ layer) (ใหญ่มาก)
- การคำนวณเพิ่ม: forward เพิ่มอีก 1 ครั้งต่อ segment หรือประมาณ FLOPs ของ forward เพิ่มขึ้น 33% โดยรวม (เพราะ backward ใช้ 2 เท่าของ forward ทั้ง step จึงกลายเป็น 1 + 1 + 2 = 4 หน่วย แทนที่จะเป็น 1 + 2 = 3)

นี่คือสูตรดั้งเดิมของ Chen et al. 2016: วาง checkpoint ทุก `sqrt(L)` layer เพื่อสมดุลระหว่างหน่วยความจำกับการคำนวณ สำหรับ $L=64$ ก็คือ checkpoint 8 จุด

### Selective Checkpointing (Korthikanti 2022)

Activations ไม่ได้มีต้นทุนเท่ากันทั้งหมด output ของ attention softmax มีขนาด `B*L*L*heads` และเพิ่มขึ้นแบบ *กำลังสอง* ตาม sequence length ส่วน hidden activation ของ FFN มีขนาด `B*L*4d` และเพิ่มขึ้นแบบเส้นตรง สำหรับ sequence ที่ยาว softmax จะเป็นตัวกินหน่วยความจำ

Selective checkpointing จะเก็บ activations ที่จัดเก็บได้ถูก (linear projections, residuals) และคำนวณใหม่เฉพาะตัวที่แพง (attention) คุณจ่าย FLOPs น้อยมากสำหรับการคำนวณใหม่ แต่ประหยัดหน่วยความจำ $O(L^2)$

Megatron-Core ทำสิ่งนี้เป็น activation recomputation แบบ "selective" ใช้กันในการเทรน frontier ส่วนใหญ่ตั้งแต่ปี 2024 เป็นต้นมา

### Offload

ทางเลือกแทน recompute คือส่ง activations ไปยัง CPU RAM ระหว่าง forward กับ backward ต้องใช้ bandwidth ของ PCIe และจะคุ้มเมื่อ bandwidth ที่ว่างอยู่มากกว่าต้นทุนของการ rematerialization มักใช้กลยุทธ์ผสม เช่น checkpoint บาง layer และ offload บาง layer

FSDP2 มี offload เป็นตัวเลือกหลัก Offload จะโดดเด่นเมื่อ GPU ติดคอขวดที่หน่วยความจำ แต่การถ่ายโอน CPU-GPU ยังมีที่ว่างเหลืออยู่

### Recompute Cost Model

FLOPs ต่อ step เมื่อ naive checkpointing ทุก `k` layer จากทั้งหมด `L` layer:

```
flops_fwd_normal = L * f_layer
flops_bwd_normal = 2 * L * f_layer
flops_total_normal = 3 * L * f_layer

flops_fwd_ckpt = L * f_layer
flops_recompute = L * f_layer  # one extra forward per layer in the segment
flops_bwd_ckpt = 2 * L * f_layer
flops_total_ckpt = 4 * L * f_layer
overhead = 4 / 3 - 1 = 0.33 = 33%
```

เมื่อใช้ selective checkpointing คุณจะคำนวณใหม่เฉพาะ attention kernel ไม่ใช่ทั้ง layer:

```
flops_recompute_selective = L * f_attention ~= L * f_layer * 0.15
overhead_selective = (3 + 0.15) / 3 - 1 = 0.05 = 5%
```

### Memory Savings Model

ปริมาณ activation ต่อ layer: `A` สำหรับ `L` layer หน่วยความจำ activation รวม: `L * A`

Full checkpoint (segment size 1): เก็บเฉพาะ `L * input_volume` (~`L * 1/10 A` สำหรับ transformer มาตรฐาน) ประหยัดได้ ~`9 * L * A * 1/10`

Checkpoint ทุก `k` layer: เก็บ `L/k * A` พลัสหน่วยความจำของ `k-1` layer ภายใน segment ที่กำลังทำงาน

ที่ `k = sqrt(L)` ทั้งหน่วยความจำและต้นทุน recompute จะปรับตาม `sqrt(L)` ซึ่งเป็น tradeoff ที่เหมาะสมที่สุดสำหรับ layer ที่มีต้นทุนเท่ากัน

### เมื่อไม่ควร Checkpoint

- layer ชั้นในสุดของ pipeline stage ที่กำลังทำงานอยู่แล้ว เพราะยังไงก็ต้องทำให้เสร็จ
- layer แรกและ layer สุดท้ายถ้าสองตัวนี้กินการคำนวณของ stage ส่วนใหญ่ (พบได้น้อยใน transformer)
- attention kernel ที่ใช้ FlashAttention อยู่แล้ว เพราะ Flash คำนวณ softmax ใหม่ได้เร็วอยู่แล้ว การทำ checkpoint ระดับ layer เพิ่มจึงได้ประโยชน์น้อย

### รูปแบบการเขียน Implementation

1. **Function wrapper:** ครอบ segment ด้วย `torch.utils.checkpoint.checkpoint(fn, input)` PyTorch จะเก็บเฉพาะ `input` และคำนวณทุกอย่างอื่นใหม่ตอน backward

2. **Decorator-based:** ติดป้ายว่า layer ไหน checkpoint ได้ แล้วให้ trainer ตัดสินตอน config ว่า segment ไหนจะถูกครอบ

3. **Manual explicit recompute:** เขียน backward pass เอง โดยเรียก `recompute_forward` ที่กำหนดเองซึ่งทำซ้ำ forward จาก input ที่เก็บไว้

ทั้งสามแบบให้ผลลัพธ์เชิงฟังก์ชันเหมือนกัน Wrapper เป็น idiom มาตรฐาน

### การทำงานร่วมกับ TP / PP / FP8

- **Tensor parallel:** checkpoint inputs ต้องถูก gather หรือ rescatter ตอน recompute ต้องจัดการต้นทุนการสื่อสารด้วย
- **Pipeline parallel:** รูปแบบทั่วไปคือ checkpoint forward ของแต่ละ pipeline stage เพื่อให้ microbatch ที่วิ่งย้อนลำดับนำหน่วยความจำ activation กลับมาใช้ได้
- **FP8 recompute:** amax history ที่อัปเดตระหว่าง recompute ต้องตรงกับของ forward เดิม ไม่เช่นนั้น FP8 scale จะเคลื่อน เฟรมเวิร์กส่วนใหญ่จะ snapshot scale ไว้

```figure
activation-recompute
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: โมเดลทดลองพร้อม Segments

```python
import numpy as np


def linear_forward(x, w, b):
    return x @ w + b


def relu(x):
    return np.maximum(x, 0)


def layer_forward(x, w1, b1, w2, b2):
    h = relu(linear_forward(x, w1, b1))
    return linear_forward(h, w2, b2)


def model_forward(x, params):
    activations = [x]
    h = x
    for w1, b1, w2, b2 in params:
        h = layer_forward(h, w1, b1, w2, b2)
        activations.append(h)
    return h, activations
```

### ขั้นที่ 2: Naive Backward ที่ต้องการ Activations ทั้งหมด

```python
def model_backward(grad_output, activations, params):
    grads = [None] * len(params)
    g = grad_output
    for i in range(len(params) - 1, -1, -1):
        w1, b1, w2, b2 = params[i]
        x_in = activations[i]
        h_pre = linear_forward(x_in, w1, b1)
        h = relu(h_pre)
        gh = g @ w2.T
        gw2 = h.T @ g
        gb2 = g.sum(axis=0)
        g_pre = gh * (h_pre > 0)
        gx = g_pre @ w1.T
        gw1 = x_in.T @ g_pre
        gb1 = g_pre.sum(axis=0)
        grads[i] = (gw1, gb1, gw2, gb2)
        g = gx
    return g, grads
```

### ขั้นที่ 3: หน่วยความจำแบบ Checkpoint-Every-k

```python
def model_forward_checkpointed(x, params, k=4):
    saved_inputs = [x]
    h = x
    for i, (w1, b1, w2, b2) in enumerate(params):
        h = layer_forward(h, w1, b1, w2, b2)
        if (i + 1) % k == 0:
            saved_inputs.append(h)
    return h, saved_inputs


def model_backward_checkpointed(grad_output, saved_inputs, params, k=4):
    grads = [None] * len(params)
    g = grad_output
    segments = [(j * k, min((j + 1) * k, len(params))) for j in range(len(saved_inputs))]
    for seg_idx in range(len(saved_inputs) - 1, -1, -1):
        start, end = segments[seg_idx]
        if start >= end:
            continue
        x_in = saved_inputs[seg_idx]
        _, seg_acts = model_forward(x_in, params[start:end])
        g, seg_grads = model_backward(g, seg_acts, params[start:end])
        for j, gr in enumerate(seg_grads):
            grads[start + j] = gr
    return g, grads
```

### ขั้นที่ 4: Cost Model

```python
def checkpoint_cost(n_layers, segment_size, flops_per_layer=1.0):
    fwd = n_layers * flops_per_layer
    recompute = n_layers * flops_per_layer
    bwd = 2 * n_layers * flops_per_layer
    return {
        "fwd": fwd,
        "recompute": recompute,
        "bwd": bwd,
        "total": fwd + recompute + bwd,
        "overhead_vs_no_ckpt": (fwd + recompute + bwd) / (fwd + bwd) - 1.0,
    }


def selective_checkpoint_cost(n_layers, attention_fraction=0.15,
                              flops_per_layer=1.0):
    fwd = n_layers * flops_per_layer
    recompute = n_layers * attention_fraction * flops_per_layer
    bwd = 2 * n_layers * flops_per_layer
    return {
        "fwd": fwd,
        "recompute": recompute,
        "bwd": bwd,
        "total": fwd + recompute + bwd,
        "overhead_vs_no_ckpt": (fwd + recompute + bwd) / (fwd + bwd) - 1.0,
    }
```

### ขั้นที่ 5: Memory Estimator

```python
def activation_memory_mb(n_layers, hidden=8192, seq=8192,
                        batch=1, bytes_per_value=2):
    per_layer = 12 * batch * seq * hidden * bytes_per_value
    return n_layers * per_layer / 1e6


def memory_after_checkpoint(n_layers, segment_size, hidden=8192,
                           seq=8192, batch=1, bytes_per_value=2):
    n_seg = max(1, n_layers // segment_size)
    saved = (n_seg + segment_size) * 1 * batch * seq * hidden * bytes_per_value
    return saved / 1e6
```

### ขั้นที่ 6: ขนาด Segment ที่เหมาะสมที่สุด

```python
def optimal_segment(n_layers):
    return int(round(np.sqrt(n_layers)))
```

### ขั้นที่ 7: การตัดสินใจ Selective Checkpoint

```python
def should_recompute(layer_type, activation_bytes, recompute_flops_ratio):
    if layer_type == "attention" and activation_bytes > 100 * 1e6:
        return True
    if layer_type == "ffn" and activation_bytes > 500 * 1e6:
        return recompute_flops_ratio < 0.1
    return False
```

## ใช้งาน (Use It)

- **torch.utils.checkpoint**: `from torch.utils.checkpoint import checkpoint` — wrapper มาตรฐานใน PyTorch ครอบฟังก์ชันหนึ่ง เก็บเฉพาะ inputs และคำนวณใหม่ตอน backward
- **Megatron-Core activation recomputation**: รองรับโหมด `selective`, `full` และ `block` เป็นมาตรฐานในการเทรน frontier ตั้งแต่ปี 2024
- **FSDP2 offload**: `module.to_empty(device="cpu")` พร้อม `offload_policy` ใน FSDP2 จะ shard activations ไปยัง CPU แทนการคำนวณใหม่
- **DeepSpeed ZeRO-Offload**: CPU offload สำหรับ optimizer states และ activations ใช้เสริม checkpointing

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/prompt-activation-recompute-policy.md` คือ prompt ที่รับ model config (layers, hidden, seq, batch) และหน่วยความจำ GPU ที่มี แล้วออกนโยบาย recompute ต่อ layer (none / selective / full / offload)

## แบบฝึกหัด (Exercises)

1. ตรวจสอบความถูกต้อง รัน `model_forward` + `model_backward` (activations ทั้งหมด) เทียบกับ `model_forward_checkpointed` + `model_backward_checkpointed` (segments) parameter gradients ต้องเหมือนกันจนถึงระดับ machine precision

2. ไล่ขนาด segment `k` จาก 1 ถึง `L` พล็อต FLOP overhead และหน่วยความจำ หาจุดหักของกราฟ

3. เขียน selective checkpointing: เก็บ input ของ attention module แต่ไม่เก็บ intermediate ของมัน วัด FLOP overhead เทียบกับ full-layer checkpointing สำหรับโมเดล 32 layer ที่ seq=8192

4. เพิ่ม offload บันทึก segment inputs ไปยัง "CPU buffer" จำลอง (เป็น list แยกต่างหาก) วัด "PCIe bandwidth" เป็น bytes/time แล้วหาจุดคุ้มทุนระหว่าง offload กับ recompute

5. เบนช์มาร์ก transformer ของ PyTorch จริงทั้งแบบมีและไม่มี `torch.utils.checkpoint` วัดหน่วยความจำ (ผ่าน `torch.cuda.max_memory_allocated`) และเวลาต่อ step
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Gradient checkpointing | "ประหยัดหน่วยความจำด้วยการคำนวณ forward ซ้ำ" | เก็บเฉพาะ input ของแต่ละ segment แล้วคำนวณ intermediate ใหม่ระหว่าง backward เพื่อให้ได้ tensor ที่ใช้คำนวณ gradient |
| Activation recomputation | "เหมือน checkpointing" | ชื่อที่คนในวงการ HPC ใช้เรียกเทคนิคเดียวกัน |
| Segment size (k) | "จำนวน layer ต่อ checkpoint" | จำนวน layer ที่ intermediate ของมันถูกทิ้งและคำนวณใหม่พร้อมกัน |
| Selective checkpointing | "เทคนิคของ Korthikanti" | คำนวณใหม่เฉพาะ activation ที่เก็บแล้วกินที่มาก (attention softmax) และเก็บ activation ที่ถูกกว่าไว้ |
| Full checkpointing | "แบบพื้นฐานที่สุด" | คำนวณ intermediate ของทุก layer ใหม่ในทุก segment |
| Block checkpointing | "แบบหยาบ" | checkpoint ทั้ง transformer block มีความละเอียดระดับใหญ่ที่สุด |
| FLOP overhead | "ค่าใช้จ่ายด้านการคำนวณ" | FLOP เพิ่มต่อ step = (FLOP ของการคำนวณใหม่) / (FLOP ของ fwd + bwd) โดยแบบพื้นฐานอยู่ที่ 33% และแบบ selective อยู่ที่ 5% |
| Activation offload | "ส่งไป CPU" | ย้าย activation ไปเก็บไว้ใน CPU RAM ระหว่าง forward->backward เป็นทางเลือกแทนการคำนวณใหม่ |
| sqrt-L rule | "ค่าที่เหมาะสมแบบคลาสสิก" | สำหรับ layer ที่มีต้นทุนเท่ากัน ระยะห่างของ checkpoint ที่เหมาะสมที่สุดคือ $\sqrt{L}$ layer |
| Attention-softmax volume | "ปัญหา O(L^2)" | $L^2 \cdot \text{heads} \cdot \text{batch}$ float เป็นส่วนหลักของหน่วยความจำ activation เมื่อ context ยาว |

## อ่านเพิ่มเติม (Further Reading)

- [Chen et al., 2016 -- "Training Deep Nets with Sublinear Memory Cost"](https://arxiv.org/abs/1604.06174) -- งานต้นฉบับที่ทำให้ gradient checkpointing เป็นทางการ
- [Korthikanti et al., 2022 -- "Reducing Activation Recomputation in Large Transformer Models"](https://arxiv.org/abs/2205.05198) -- selective activation recomputation และการวิเคราะห์ต้นทุนแบบเป็นทางการ
- [Pudipeddi et al., 2020 -- "Training Large Neural Networks with Constant Memory using a New Execution Algorithm"](https://arxiv.org/abs/2002.05645) -- แนวทางอีกแบบที่ใช้หน่วยความจำคงที่ผ่าน reverse-mode rematerialization
- [Ren et al., 2021 -- "ZeRO-Offload: Democratizing Billion-Scale Model Training"](https://arxiv.org/abs/2101.06840) -- activation offload ในระดับใหญ่
- [PyTorch torch.utils.checkpoint docs](https://pytorch.org/docs/stable/checkpoint.html) -- API มาตรฐาน
- [Megatron Bridge activation recomputation documentation](https://docs.nvidia.com/nemo/megatron-bridge/latest/training/activation-recomputation.html) -- โหมด selective, full และ block
