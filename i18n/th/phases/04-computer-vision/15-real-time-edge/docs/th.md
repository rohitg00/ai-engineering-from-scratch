# Real-Time Vision — การ deploy บนอุปกรณ์ Edge (Real-Time Vision — Edge Deployment)

> Edge inference คือวินัยในการทำให้โมเดลที่มีความแม่นยำ 90% รันได้ที่ 30 fps บนอุปกรณ์ที่มี RAM 2 GB ทุกเปอร์เซ็นต์ของความแม่นยำต้องแลกกับมิลลิวินาทีของ latency

**Type:** Learn + Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 04 (Image Classification), Phase 10 Lesson 11 (Quantization)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- วัด latency ของ inference, peak memory และ throughput ของโมเดล PyTorch ใดก็ได้ และอ่านความสัมพันธ์แลกเปลี่ยนระหว่าง FLOPs / จำนวน params / latency ให้เข้าใจ
- Quantise โมเดล vision เป็น INT8 ด้วย post-training quantisation ของ PyTorch และยืนยันว่าความแม่นยำที่สูญเสียไปน้อยกว่า 1%
- Export เป็น ONNX และคอมไพล์ด้วย ONNX Runtime หรือ TensorRT พร้อมระบุความล้มเหลวของการ export ที่พบบ่อยที่สุดสามอย่างและวิธีแก้
- อธิบายว่าควรเลือก MobileNetV3, EfficientNet-Lite, ConvNeXt-Tiny หรือ MobileViT เมื่อมีข้อจำกัดของ edge เมื่อไร

## ปัญหา (The Problem)

โมเดล vision ตอนเทรนคือสัตว์ประหลาด floating-point มี 100M พารามิเตอร์, 10 GFLOPs ต่อ forward pass และใช้ VRAM 2 GB ไม่มีอย่างใดในนี้ที่ใส่ลงในโทรศัพท์, หน่วยอินโฟเทนเมนต์ในรถยนต์, กล้องอุตสาหกรรม หรือโดรนได้ การส่งระบบ vision ออกไปใช้งานจริงหมายถึงการยัดการทำนายแบบเดิมให้อยู่ในงบประมาณที่เล็กกว่าถึง 100 เท่า

มีสามตัวปรับหลักที่ทำงานส่วนใหญ่: การเลือกโมเดล (สถาปัตยกรรมที่เล็กกว่าแต่ใช้สูตรเดิม), quantisation (INT8 แทน FP32) และ inference runtime (ONNX Runtime, TensorRT, Core ML, TFLite) การปรับทั้งสามอย่างให้ถูกต้องคือสิ่งที่แยกระหว่าง demo ที่รันบน workstation กับผลิตภัณฑ์ที่ใช้งานได้จริงบนกล้องราคา 30 ดอลลาร์

บทเรียนนี้วางพื้นฐานเรื่องวินัยการวัดผลก่อน (เราปรับปรุงสิ่งที่วัดไม่ได้ไม่ได้) แล้วจึงไล่ดูตัวปรับทั้งสามอย่าง เป้าหมายไม่ใช่การเรียนรู้ทุก edge runtime แต่คือการรู้ว่ามีตัวปรับอะไรให้ใช้บ้าง และวิธียืนยันว่าแต่ละตัวทำงานอย่างที่คุณคิด

## แนวคิดหลัก (The Concept)

### งบประมาณทั้งสามด้าน

```mermaid
flowchart LR
    M["Model"] --> LAT["Latency<br/>ms per image"]
    M --> MEM["Memory<br/>peak MB"]
    M --> PWR["Power<br/>mJ per inference"]

    LAT --> SHIP["Ship / no-ship<br/>decision"]
    MEM --> SHIP
    PWR --> SHIP

    style LAT fill:#fecaca,stroke:#dc2626
    style MEM fill:#fef3c7,stroke:#d97706
    style PWR fill:#dbeafe,stroke:#2563eb
```

- **Latency**: p50, p95, p99 การรายงานแค่ p50 (หรือค่าเฉลี่ย) จะซ่อนพฤติกรรมที่ปลายหางซึ่งสำคัญต่อระบบ real-time
- **Peak memory**: ค่าสูงสุดที่อุปกรณ์เจอจริง ไม่ใช่ค่าเฉลี่ยในสภาวะคงที่ สำคัญเพราะ OOM เป็นเรื่องร้ายแรงบนเป้าหมายแบบ embedded
- **Power / energy**: millijoules ต่อหนึ่ง inference บนอุปกรณ์ที่ใช้แบตเตอรี่ มักใช้การใช้งาน CPU/GPU * เวลาเป็นตัวแทน

ตาราง (โมเดล, latency, memory, ความแม่นยำ) คือสิ่งที่ใช้ตัดสินใจเลือก edge ทุกช่องในตารางต้องวัดบนอุปกรณ์เป้าหมาย ไม่ใช่บน workstation

### วินัยในการวัดผล

มีสามกฎที่ทุก edge profile ควรปฏิบัติตาม:

1. **Warm up** โมเดลด้วย dummy forward pass 5-10 รอบก่อนวัด cache ที่ยังไม่อุ่นและการคอมไพล์แบบ JIT ให้ตัวเลขแรกที่ไม่สะท้อนความเป็นจริง
2. **Synchronise** workload ของ GPU ด้วย `torch.cuda.synchronize()` ก่อนและหลังบล็อกที่จับเวลา ถ้าไม่ทำแบบนี้ คุณจะวัดการ dispatch ของ kernel แทนการทำงานจริงของ kernel
3. **กำหนดขนาด input** ให้ตรงกับ resolution ที่ใช้งานจริง latency ที่ 224x224 ไม่ใช่ latency ที่ 512x512

### FLOPs ในฐานะตัวแทน

FLOPs (floating-point operations ต่อ inference) เป็นตัวแทนของ latency ที่ถูกและไม่ขึ้นกับอุปกรณ์ มีประโยชน์สำหรับการเปรียบเทียบสถาปัตยกรรม แต่ชวนเข้าใจผิดถ้าใช้เป็นเวลาจริงแบบสัมบูรณ์ โมเดลที่มี FLOPs มากกว่า 10% อาจเร็วกว่าถึง 2 เท่าในทางปฏิบัติ เพราะใช้ op ที่เป็นมิตรกับฮาร์ดแวร์ (depthwise conv คอมไพล์ได้ดี ส่วน 7x7 conv ขนาดใหญ่ไม่ค่อยดี)

กฎ: ใช้ FLOPs ตอนค้นหาสถาปัตยกรรม ใช้ latency บนอุปกรณ์จริงตอนตัดสินใจ deploy

### Quantisation ในย่อหน้าเดียว

แทนที่น้ำหนักและ activation ของ FP32 ด้วย INT8 ขนาดโมเดลลดลง 4 เท่า bandwidth ของหน่วยความจำลดลง 4 เท่า และการคำนวณลดลง 2-4 เท่าบนฮาร์ดแวร์ที่มี kernel INT8 (SoC มือถือรุ่นใหม่ทุกตัว และ GPU ของ NVIDIA ที่มี Tensor Cores ทุกตัว) ความแม่นยำที่สูญเสียไปในงาน vision มักอยู่ที่ 0.1-1 เปอร์เซ็นต์ เมื่อใช้ post-training static quantisation

ประเภท:

- **Dynamic** — quantise น้ำหนักเป็น INT8 ส่วน activation คำนวณเป็น FP ทำง่าย และเร็วขึ้นเล็กน้อย
- **Static (post-training)** — quantise น้ำหนัก และ calibrate ช่วงของ activation ด้วย calibration set ขนาดเล็ก เร็วกว่า dynamic มาก
- **Quantisation-aware training (QAT)** — จำลอง quantisation ระหว่างเทรน เพื่อให้โมเดลเรียนรู้การปรับตัวกับมัน ให้ความแม่นยำดีที่สุด แต่ต้องใช้ข้อมูลที่มี label

สำหรับ vision, post-training static quantisation ให้ประโยชน์ 95% ด้วยความพยายาม 5% ใช้ QAT เฉพาะเมื่อความแม่นยำที่สูญเสียจาก PTQ ยอมรับไม่ได้

### Pruning และ distillation

- **Pruning** — ตัดน้ำหนักที่ไม่สำคัญออก (ตามขนาดของค่า) หรือตัด channel (แบบมีโครงสร้าง) ได้ผลดีกับโมเดลที่มีพารามิเตอร์เกิน แต่ใช้ได้น้อยกับสถาปัตยกรรมที่กะทัดรัดอยู่แล้ว
- **Distillation** — เทรน student ขนาดเล็กให้เลียนแบบ logits ของ teacher ขนาดใหญ่ มักกู้คืนความแม่นยำส่วนใหญ่ที่เสียไปจากการย่อโมเดล เป็นมาตรฐานสำหรับโมเดล edge ที่ใช้งานจริง

### Runtime สำหรับ inference

- **PyTorch eager** — ช้า ไม่เหมาะกับการ deploy ใช้สำหรับการพัฒนาเท่านั้น
- **TorchScript** — เป็นของเก่า ถูกแทนที่ด้วย `torch.compile` และการ export ไป ONNX
- **ONNX Runtime** — runtime กลางที่เป็นกลาง CPU, CUDA, CoreML, TensorRT, OpenVINO มี ONNX provider ทั้งหมด เริ่มจากตัวนี้
- **TensorRT** — คอมไพเลอร์ของ NVIDIA ให้ latency ที่ดีที่สุดบน GPU ของ NVIDIA (workstation และ Jetson) ใช้ร่วมกับ ONNX Runtime หรือใช้แบบ standalone ได้
- **Core ML** — runtime ของ Apple สำหรับ iOS/macOS ต้องใช้ `.mlmodel` หรือ `.mlpackage`
- **TFLite** — runtime ของ Google สำหรับ Android/ARM ต้องใช้ `.tflite`
- **OpenVINO** — runtime ของ Intel สำหรับ CPU/VPU ต้องใช้ `.xml` + `.bin`

ในทางปฏิบัติ: export PyTorch -> ONNX -> เลือก runtime ให้ตรงกับเป้าหมาย ONNX คือภาษากลางที่ทุกคนใช้

### ตัวช่วยเลือกสถาปัตยกรรมสำหรับ edge

| งบประมาณ | โมเดล | เหตุผล |
|--------|-------|-----|
| < 3M พารามิเตอร์ | MobileNetV3-Small | คอมไพล์ได้ทุกที่ เป็น baseline ที่ดี |
| 3-10M | EfficientNet-Lite-B0 | ความแม่นยำต่อพารามิเตอร์ดีที่สุดบน TFLite |
| 10-20M | ConvNeXt-Tiny | ความแม่นยำต่อพารามิเตอร์ดีที่สุด เป็นมิตรกับ CPU |
| 20-30M | MobileViT-S หรือ EfficientViT | Transformer ที่มีความแม่นยำระดับ ImageNet |
| 30-80M | Swin-V2-Tiny | ถ้า stack รองรับ window attention |

ควร quantise โมเดลทั้งหมดนี้เป็น INT8 เว้นแต่มีเหตุผลเฉพาะที่ไม่ควรทำ

```figure
cnn-param-count
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: วัด latency ให้ถูกต้อง

```python
import time
import torch

def measure_latency(model, input_shape, device="cpu", warmup=10, iters=50):
    model = model.to(device).eval()
    x = torch.randn(input_shape, device=device)
    with torch.no_grad():
        for _ in range(warmup):
            model(x)
        if device == "cuda":
            torch.cuda.synchronize()
        times = []
        for _ in range(iters):
            if device == "cuda":
                torch.cuda.synchronize()
            t0 = time.perf_counter()
            model(x)
            if device == "cuda":
                torch.cuda.synchronize()
            times.append((time.perf_counter() - t0) * 1000)
    times.sort()
    return {
        "p50_ms": times[len(times) // 2],
        "p95_ms": times[int(len(times) * 0.95)],
        "p99_ms": times[int(len(times) * 0.99)],
        "mean_ms": sum(times) / len(times),
    }
```

Warm up, synchronise และใช้ `time.perf_counter()` รายงานค่า percentile ไม่ใช่แค่ค่าเฉลี่ย

### ขั้นที่ 2: นับพารามิเตอร์และ FLOPs

```python
def parameter_count(model):
    return sum(p.numel() for p in model.parameters())

def flops_estimate(model, input_shape):
    """
    Rough FLOP count for a conv/linear-only model. For production use `fvcore` or `ptflops`.
    """
    total = 0
    def conv_hook(m, inp, out):
        nonlocal total
        c_out, c_in, kh, kw = m.weight.shape
        h, w = out.shape[-2:]
        total += 2 * c_in * c_out * kh * kw * h * w
    def linear_hook(m, inp, out):
        nonlocal total
        total += 2 * m.in_features * m.out_features
    hooks = []
    for m in model.modules():
        if isinstance(m, torch.nn.Conv2d):
            hooks.append(m.register_forward_hook(conv_hook))
        elif isinstance(m, torch.nn.Linear):
            hooks.append(m.register_forward_hook(linear_hook))
    model.eval()
    with torch.no_grad():
        model(torch.randn(input_shape))
    for h in hooks:
        h.remove()
    return total
```

สำหรับโปรเจกต์จริง ให้ใช้ `fvcore.nn.FlopCountAnalysis` หรือ `ptflops` เพราะจัดการ module ทุกประเภทได้ถูกต้อง

### ขั้นที่ 3: Post-training static quantisation

```python
def quantise_ptq(model, calibration_loader, backend="x86"):
    import torch.ao.quantization as tq
    model = model.eval().cpu()
    model.qconfig = tq.get_default_qconfig(backend)
    tq.prepare(model, inplace=True)
    with torch.no_grad():
        for x, _ in calibration_loader:
            model(x)
    tq.convert(model, inplace=True)
    return model
```

มีสามขั้นตอน: configure, prepare (ใส่ observer), calibrate ด้วยข้อมูลจริง, แล้ว convert (fuse + quantise) ต้องให้โมเดลถูก fuse ก่อน (`Conv -> BN -> ReLU` -> `ConvBnReLU`) ซึ่ง `torch.ao.quantization.fuse_modules` จัดการให้

### ขั้นที่ 4: Export เป็น ONNX

```python
def export_onnx(model, sample_input, path="model.onnx"):
    model = model.eval()
    torch.onnx.export(
        model,
        sample_input,
        path,
        input_names=["input"],
        output_names=["output"],
        dynamic_axes={"input": {0: "batch"}, "output": {0: "batch"}},
        opset_version=17,
    )
    return path
```

`opset_version=17` คือค่าเริ่มต้นที่ปลอดภัยในปี 2026 `dynamic_axes` ทำให้รันโมเดล ONNX ได้ด้วย batch size ใดก็ได้

### ขั้นที่ 5: Benchmark และเปรียบเทียบแต่ละ regime

```python
import torch.nn as nn
from torchvision.models import mobilenet_v3_small

def compare_regimes():
    model = mobilenet_v3_small(weights=None, num_classes=10)
    params = parameter_count(model)
    flops = flops_estimate(model, (1, 3, 224, 224))
    lat_fp32 = measure_latency(model, (1, 3, 224, 224), device="cpu")
    print(f"FP32 MobileNetV3-Small: {params:,} params  {flops/1e9:.2f} GFLOPs  "
          f"p50={lat_fp32['p50_ms']:.2f}ms  p95={lat_fp32['p95_ms']:.2f}ms")
```

รันฟังก์ชันเดียวกันสำหรับ `resnet50`, `efficientnet_v2_s` และ `convnext_tiny` แล้วคุณจะได้ตารางเปรียบเทียบที่ต้องใช้ในการตัดสินใจ deploy

## การนำไปใช้งานจริง (Use It)

stack ของ production มักรวมไปที่หนึ่งในสามเส้นทาง:

- **Web / serverless**: PyTorch -> ONNX -> ONNX Runtime (provider CPU หรือ CUDA) ง่ายที่สุด เพียงพอสำหรับงานส่วนใหญ่
- **NVIDIA edge (Jetson, GPU server)**: PyTorch -> ONNX -> TensorRT latency ดีที่สุด แต่ใช้ความพยายามด้านวิศวกรรมมากที่สุด
- **Mobile**: PyTorch -> ONNX -> Core ML (iOS) หรือ TFLite (Android) ทำ quantise ก่อน export

สำหรับการวัดผล `torch-tb-profiler`, `nvprof` / `nsys` และ Instruments บน macOS ให้การแยกผลละเอียดราย layer ส่วน `benchmark_app` (OpenVINO) และ `trtexec` (TensorRT) ให้ตัวเลขจาก CLI แบบ standalone

## การนำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-edge-deployment-planner.md` — prompt ที่เลือก backbone, กลยุทธ์ quantisation และ runtime จากอุปกรณ์เป้าหมายและ SLA ของ latency
- `outputs/skill-latency-profiler.md` — skill ที่เขียนสคริปต์ benchmark latency แบบสมบูรณ์ พร้อม warmup, synchronisation, percentile และการติดตาม memory

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** วัด p50 latency ของ `resnet18`, `mobilenet_v3_small`, `efficientnet_v2_s` และ `convnext_tiny` ที่ 224x224 บน CPU รายงานตารางและระบุว่าสถาปัตยกรรมใดให้ความแม่นยำต่อมิลลิวินาทีดีที่สุด
2. **(ปานกลาง)** ใช้ post-training static quantisation กับ `mobilenet_v3_small` รายงาน latency ของ FP32 เทียบกับ INT8 และความแม่นยำที่สูญเสียไปบน held-out subset ของ CIFAR-10 หรือชุดข้อมูลที่คล้ายกัน
3. **(ยาก)** Export `convnext_tiny` เป็น ONNX รันผ่าน `onnxruntime` ด้วย `CPUExecutionProvider` แล้วเปรียบเทียบ latency กับ baseline ของ PyTorch eager ระบุ layer แรกที่ ONNX Runtime เร็วกว่า และอธิบายว่าทำไม

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Latency | "เร็วแค่ไหน" | เวลาตั้งแต่ input ถึง output ใช้ percentile p50/p95/p99 ไม่ใช่ค่าเฉลี่ย |
| FLOPs | "ขนาดโมเดล" | Floating-point ops ต่อ forward pass เป็นตัวแทนคร่าว ๆ ของต้นทุนการคำนวณ |
| INT8 quantisation | "8-bit" | แทนที่น้ำหนักและ activation ของ FP32 ด้วยจำนวนเต็ม 8-bit เล็กลงประมาณ 4 เท่า เร็วขึ้น 2-4 เท่า |
| PTQ | "Post-training quantisation" | Quantise โมเดลที่เทรนแล้วโดยไม่ต้องเทรนใหม่ ทำง่ายและมักเพียงพอ |
| QAT | "Quantisation-aware training" | จำลอง quantisation ระหว่างเทรน ให้ความแม่นยำดีที่สุด ต้องใช้ข้อมูลที่มี label |
| ONNX | "รูปแบบกลาง" | รูปแบบแลกเปลี่ยนโมเดลที่ inference runtime หลักทุกตัวรองรับ |
| TensorRT | "คอมไพเลอร์ของ NVIDIA" | คอมไพล์ ONNX ให้เป็น engine ที่ปรับแต่งแล้วสำหรับ GPU ของ NVIDIA |
| Distillation | "Teacher -> student" | เทรนโมเดลเล็กให้เลียนแบบ logits ของโมเดลใหญ่ กู้คืนความแม่นยำที่เสียไปได้ส่วนใหญ่ |
## อ่านเพิ่มเติม (Further Reading)

- [EfficientNet (Tan & Le, 2019)](https://arxiv.org/abs/1905.11946) — การปรับขนาดแบบ compound เพื่อสถาปัตยกรรมที่มีประสิทธิภาพ
- [MobileNetV3 (Howard et al., 2019)](https://arxiv.org/abs/1905.02244) — สถาปัตยกรรมที่ออกแบบให้ทำงานบนมือถือเป็นหลัก พร้อม h-swish และ squeeze-excite
- [Accelerating Inference Up to 6x Faster in PyTorch with Torch-TensorRT (NVIDIA)](https://developer.nvidia.com/blog/accelerating-inference-up-to-6x-faster-in-pytorch-with-torch-tensorrt/) — วิธีทำให้ได้ตัวเลข throughput ตามที่ระบุในเปเปอร์จริง ๆ
- [ONNX Runtime docs](https://onnxruntime.ai/docs/) — quantisation, graph optimisation และการเลือก provider
