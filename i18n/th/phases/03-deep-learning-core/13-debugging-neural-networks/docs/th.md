# การดีบักโครงข่ายประสาทเทียม (Debugging Neural Networks)

> โครงข่ายของคุณคอมไพล์ผ่าน รันได้ และให้ตัวเลขออกมา แต่ตัวเลขนั้นผิด และไม่มีอะไรพัง ยินดีต้อนรับสู่การดีบักรูปแบบที่ยากที่สุด คือแบบที่ไม่มีข้อความ error ให้เห็นเลย

**Type:** Build
**Languages:** Python, PyTorch
**Prerequisites:** Phase 03 Lessons 01-10 (especially backpropagation, loss functions, optimizers)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- วินิจฉัยความล้มเหลวที่พบบ่อยของ neural network (NaN loss, loss curve ที่แบนราบ, overfitting, การแกว่ง) ด้วยกลยุทธ์การดีบักแบบเป็นระบบ
- ประยุกต์ใช้เทคนิค "overfit one batch" เพื่อยืนยันว่าสถาปัตยกรรมโมเดลและ training loop ของคุณถูกต้อง
- ตรวจสอบขนาดของ gradient การกระจายของ activation และ norm ของน้ำหนัก เพื่อระบุปัญหา vanishing/exploding gradient
- สร้าง checklist สำหรับการดีบักที่ครอบคลุมปัญหาของ data pipeline, สถาปัตยกรรมโมเดล, loss function, optimizer และ learning rate

## ปัญหา (The Problem)

ซอฟต์แวร์ทั่วไปจะ crash เมื่อมันพัง null pointer โยน exception การไม่ตรงของ type ล้มเหลวตั้งแต่ตอน compile และ off-by-one error ให้ output ที่ผิดชัดเจน

Neural network ไม่ได้ให้ความสะดวกแบบนั้น

Neural network ที่พังจะรันจนจบ พิมพ์ค่า loss ออกมา และให้ prediction ออกมา loss อาจลดลง prediction อาจดูสมเหตุสมผล แต่โมเดลผิดโดยไม่มีสัญญาณ คือกำลังเรียนรู้ทางลัด จดจำ noise หรือลู่เข้าสู่ local minimum ที่ใช้งานไม่ได้ นักวิจัยของ Google ประเมินว่า 60-70% ของเวลาในการดีบัก ML ถูกใช้ไปกับบั๊ก "เงียบ" ที่ไม่ขึ้น error แต่ทำให้คุณภาพโมเดลลดลง

ความต่างระหว่างโมเดลที่ทำงานได้กับโมเดลที่พัง มักเป็นบรรทัดเดียวที่วางผิดที่ เช่น `zero_grad()` ที่หายไป มิติที่ถูกสลับ หรือ learning rate ที่ผิดไป 10 เท่า "Recipe for Training Neural Networks" (2019) ซึ่งเป็นแนวทางมาตรฐานเปิดเรื่องด้วยประโยคนี้: "ความผิดพลาดที่พบบ่อยที่สุดของ neural net คือบั๊กที่ไม่ทำให้โปรแกรมพัง"

บทเรียนนี้จะสอนให้คุณหาบั๊กเหล่านั้นให้เจอ
## แนวคิดหลัก (The Concept)

### กรอบความคิดในการดีบัก

ลืมการดีบักแบบ print-and-pray ไปได้เลย การดีบัก neural network ต้องอาศัยแนวทางที่เป็นระบบ เพราะวงจรป้อนกลับช้ามาก (หลายนาทีถึงหลายชั่วโมงต่อการเทรนหนึ่งรอบ) และอาการที่เกิดขึ้นก็กำกวม (loss ที่แย่อาจมีสาเหตุได้ถึง 20 อย่าง)

กฎทองคือ: **เริ่มจากสิ่งที่เรียบง่าย เพิ่มความซับซ้อนทีละส่วน และตรวจสอบแต่ละส่วนแยกกัน**

```mermaid
flowchart TD
    A["Loss not decreasing"] --> B{"Check learning rate"}
    B -->|"Too high"| C["Loss oscillates or explodes"]
    B -->|"Too low"| D["Loss barely moves"]
    B -->|"Reasonable"| E{"Check gradients"}
    E -->|"All zeros"| F["Dead ReLUs or vanishing gradients"]
    E -->|"NaN/Inf"| G["Exploding gradients"]
    E -->|"Normal"| H{"Check data pipeline"}
    H -->|"Labels shuffled"| I["Random-chance accuracy"]
    H -->|"Preprocessing bug"| J["Model learns noise"]
    H -->|"Data is fine"| K{"Check architecture"}
    K -->|"Too small"| L["Underfitting"]
    K -->|"Too deep"| M["Optimization difficulty"]
```

### อาการที่ 1: Loss ไม่ลดลง

นี่คืออาการที่พบบ่อยที่สุด training loop ทำงานปกติ epoch ผ่านไปเรื่อย ๆ แต่ loss กลับคงที่หรือแกว่งอย่างรุนแรง

**Learning rate ไม่เหมาะสม** ถ้าสูงเกินไป loss จะแกว่งหรือกระโดดไปเป็น NaN ถ้าต่ำเกินไป loss จะลดลงช้ามากจนดูเหมือนนิ่ง สำหรับ Adam ให้เริ่มที่ 1e-3 สำหรับ SGD ให้เริ่มที่ 1e-1 หรือ 1e-2 ควรลองค่า learning rate 3 ค่าที่ห่างกันค่าละ 10 เท่า (เช่น 1e-2, 1e-3, 1e-4) ก่อนจะสรุปว่ามีปัญหาอย่างอื่น

**Dead ReLU** ถ้า neuron ของ ReLU ได้รับ input ที่ติดลบมาก มันจะให้ output เป็น 0 และ gradient ของมันก็เป็น 0 มันจะไม่ถูกกระตุ้นอีกเลย ถ้า neuron ตายจำนวนมากพอ network ก็เรียนรู้ไม่ได้ วิธีตรวจ: พิมพ์สัดส่วนของ activation ที่เท่ากับ 0 พอดีหลังแต่ละ ReLU layer ถ้ามากกว่า 50% ตายแล้ว ให้เปลี่ยนไปใช้ LeakyReLU หรือลด learning rate

**Vanishing gradient** ใน deep network ที่ใช้ activation แบบ sigmoid หรือ tanh gradient จะลดลงแบบ exponential ขณะที่ส่งย้อนกลับ เมื่อมาถึง layer แรก gradient จะเกือบเป็น 0 ทำให้ layer แรก ๆ หยุดเรียนรู้ วิธีแก้: ใช้ ReLU/GELU, เพิ่ม residual connection หรือใช้ batch normalization

**Exploding gradient** เป็นปัญหาตรงข้าม คือ gradient เพิ่มขึ้นแบบ exponential มักพบใน RNN และ network ที่ลึกมาก loss จะกระโดดไปเป็น NaN วิธีแก้: gradient clipping (`torch.nn.utils.clip_grad_norm_`), ลด learning rate หรือเพิ่ม normalization

### อาการที่ 2: Loss ลดลงแต่โมเดลยังแย่

loss ลดลง training accuracy ไปถึง 99% แต่ test accuracy อยู่ที่ 55% หรือโมเดลให้ output ที่ไร้เหตุผลเมื่อใช้ข้อมูลจริง

**Overfitting** โมเดลจดจำข้อมูลเทรนแทนที่จะเรียนรู้รูปแบบ ช่องว่างระหว่าง training loss กับ validation loss จะค่อย ๆ กว้างขึ้นตามเวลา วิธีแก้: เพิ่มข้อมูล, ใช้ dropout, weight decay, early stopping หรือ data augmentation

**Data leakage** ข้อมูล test หลุดเข้าไปอยู่ในการเทรน accuracy จะสูงจนน่าสงสัย สาเหตุที่พบบ่อย ได้แก่ การสับข้อมูลก่อนการแบ่ง, การทำ preprocessing โดยใช้สถิติจาก dataset ทั้งหมด และตัวอย่างซ้ำกันข้ามชุดข้อมูล วิธีแก้: แบ่งข้อมูลก่อน แล้วค่อย preprocess และตรวจหาตัวอย่างที่ซ้ำกัน

**Label ผิด** label ที่ผิดราว 5-10% พบได้ในข้อมูลจริงส่วนใหญ่ (Northcutt et al., 2021 -- "Pervasive Label Errors in Test Sets") โมเดลจะเรียนรู้ noise เหล่านั้นด้วย วิธีแก้: ใช้ confident learning เพื่อค้นหาและแก้ตัวอย่างที่ติด label ผิด หรือใช้ loss truncation เพื่อละเว้นตัวอย่างที่มี loss สูง

### อาการที่ 3: Loss เป็น NaN หรือ Inf

ค่า loss กลายเป็น `nan` หรือ `inf` การเทรนจบลงแล้ว

**Learning rate สูงเกินไป** การอัปเดต gradient กระโดดไกลเกินไปจนน้ำหนักระเบิด วิธีแก้: ลดลง 10 เท่า

**log(0) หรือ log(ค่าลบ)** cross-entropy loss คำนวณ `log(p)` ถ้าโมเดลให้ output เป็น 0 หรือความน่าจะเป็นที่ติดลบ ค่า log จะระเบิด วิธีแก้: clamp ค่าทำนายให้อยู่ในช่วง `[eps, 1-eps]` โดยที่ `eps=1e-7`

**หารด้วยศูนย์** batch normalization หารด้วยค่าเบี่ยงเบนมาตรฐาน batch ที่มีค่าคงที่จะมี std=0 วิธีแก้: เพิ่ม epsilon ให้กับตัวหาร (PyTorch ทำให้โดยค่าเริ่มต้น แต่การเขียนเองแบบกำหนดเองอาจไม่ได้ทำ)

**Numerical overflow** activation ที่มีค่ามากเมื่อป้อนเข้า `exp()` จะให้ผลเป็น Inf โดยเฉพาะ softmax วิธีแก้: ลบค่า max ก่อนทำ exponential (เทคนิค log-sum-exp)

### เทคนิคที่ 1: Gradient Checking

เปรียบเทียบ gradient เชิงวิเคราะห์ (จาก backprop) กับ gradient เชิงตัวเลข (จาก finite difference) ถ้าค่าทั้งสองไม่ตรงกัน แสดงว่า backward pass ของคุณมีบั๊ก

Numerical gradient สำหรับพารามิเตอร์ `w`:

```math
\text{grad\_numerical} = \frac{\text{loss}(w + \text{eps}) - \text{loss}(w - \text{eps})}{2 \cdot \text{eps}}
```

เมตริกวัดความตรงกัน (ผลต่างสัมพัทธ์):

```math
\text{rel\_diff} = \frac{\lvert \text{grad\_analytical} - \text{grad\_numerical} \rvert}{\max(\lvert \text{grad\_analytical} \rvert, \lvert \text{grad\_numerical} \rvert, 10^{-8})}
```

ถ้า `rel_diff < 1e-5` แสดงว่าถูกต้อง ถ้า `rel_diff > 1e-3` แทบแน่นอนว่ามีบั๊ก

```mermaid
flowchart LR
    A["Parameter w"] --> B["w + eps"]
    A --> C["w - eps"]
    B --> D["Forward pass"]
    C --> E["Forward pass"]
    D --> F["loss+"]
    E --> G["loss-"]
    F --> H["(loss+ - loss-) / 2eps"]
    G --> H
    H --> I["Compare to backprop gradient"]
```

### เทคนิคที่ 2: Activation Statistics

ติดตามค่าเฉลี่ยและส่วนเบี่ยงเบนมาตรฐานของ activation หลังแต่ละ layer ระหว่างการเทรน network ที่แข็งแรงจะรักษา activation ให้มีค่าเฉลี่ยใกล้ 0 และ std ใกล้ 1 (หลัง normalization) หรืออย่างน้อยก็มีขอบเขตจำกัด

| ตัวชี้วัดสุขภาพ | ค่าเฉลี่ย | Std | การวินิจฉัย |
|-----------------|------|-----|-----------|
| แข็งแรง | ~0 | ~1 | Network กำลังเรียนรู้ตามปกติ |
| Saturated | >>0 หรือ <<0 | ~0 | Activation ติดอยู่ที่ค่าสุดขั้ว |
| Dead | 0 | 0 | Neuron ตายแล้ว (เป็นศูนย์ทั้งหมด) |
| Exploding | >>10 | >>10 | Activation เพิ่มขึ้นโดยไม่มีขอบเขต |

### เทคนิคที่ 3: Gradient Flow Visualization

พล็อตขนาดของ gradient เฉลี่ยของแต่ละ layer ใน network ที่แข็งแรง ขนาดของ gradient ควรใกล้เคียงกันในทุก layer ถ้า layer แรก ๆ มี gradient เล็กกว่า layer หลัง ๆ ถึง 1000 เท่า แสดงว่าคุณมี vanishing gradient

```mermaid
graph LR
    subgraph "Healthy Gradient Flow"
        L1["Layer 1<br/>grad: 0.05"] --- L2["Layer 2<br/>grad: 0.04"] --- L3["Layer 3<br/>grad: 0.06"] --- L4["Layer 4<br/>grad: 0.05"]
    end
```

```mermaid
graph LR
    subgraph "Vanishing Gradient Flow"
        V1["Layer 1<br/>grad: 0.0001"] --- V2["Layer 2<br/>grad: 0.003"] --- V3["Layer 3<br/>grad: 0.02"] --- V4["Layer 4<br/>grad: 0.08"]
    end
```

### เทคนิคที่ 4: The Overfit-One-Batch Test

เทคนิคการดีบักที่สำคัญที่สุดในการเรียนรู้เชิงลึก

เลือก batch ขนาดเล็ก 1 batch (8-32 ตัวอย่าง) แล้วเทรนด้วย batch นี้อย่างน้อย 100 iteration loss ควรลดลงจนใกล้ศูนย์ และ training accuracy ควรถึง 100% ถ้าไม่เป็นเช่นนั้น แสดงว่า model หรือ training loop ของคุณมีบั๊กพื้นฐาน อย่าเพิ่งไปต่อกับการเทรนเต็มรูปแบบ

การทดสอบนี้จับปัญหาเหล่านี้ได้:
- ฟังก์ชัน loss ที่ผิดพลาด
- backward pass ที่ผิดพลาด
- สถาปัตยกรรมเล็กเกินกว่าจะแทนข้อมูลได้
- Optimizer ไม่ได้เชื่อมกับพารามิเตอร์ของโมเดล
- ข้อมูลกับ label ไม่ตรงกัน

การทดสอบนี้ใช้เวลาแค่ 30 วินาที และช่วยประหยัดเวลาหลายชั่วโมงที่ต้องไปดีบักการเทรนเต็มรูปแบบ

### เทคนิคที่ 5: Learning Rate Finder

Leslie Smith (2017) เสนอให้กวาด learning rate จากค่าที่น้อยมาก (1e-7) ไปจนถึงค่าที่มาก (10) ตลอดหนึ่ง epoch พร้อมบันทึก loss พล็อต loss เทียบกับ learning rate learning rate ที่เหมาะสมจะอยู่ประมาณ 10 เท่าต่ำกว่าจุดที่ loss เริ่มลดลงเร็วที่สุด

```mermaid
graph TD
    subgraph "LR Finder Plot"
        direction LR
        A["1e-7: loss=2.3"] --> B["1e-5: loss=2.3"]
        B --> C["1e-3: loss=1.8"]
        C --> D["1e-2: loss=0.9 -- steepest"]
        D --> E["1e-1: loss=0.5"]
        E --> F["1.0: loss=NaN -- too high"]
    end
```

Learning rate ที่ดีที่สุดในตัวอย่างนี้: ~1e-3 (ต่ำกว่าจุดชันที่สุดหนึ่งลำดับขนาด)

### บั๊กที่พบบ่อยใน PyTorch

นี่คือบั๊กที่ทำให้นักพัฒนาในชุมชน PyTorch เสียเวลารวมกันมากที่สุด:

| บั๊ก | อาการ | วิธีแก้ |
|-----|---------|-----|
| ลืม `optimizer.zero_grad()` | Gradient สะสมข้ามแต่ละ batch, loss แกว่ง | เพิ่ม `optimizer.zero_grad()` ก่อน `loss.backward()` |
| ลืม `model.eval()` ตอนทดสอบ | Dropout และ batch norm ทำงานต่างออกไป, test accuracy ผันผวนระหว่างการรัน | เพิ่ม `model.eval()` และ `torch.no_grad()` |
| รูปร่าง tensor ผิด | Broadcasting แบบเงียบทำให้ผลลัพธ์ผิด โดยไม่มี error | พิมพ์รูปร่างหลังทุก operation ระหว่างการดีบัก |
| CPU/GPU ไม่ตรงกัน | `RuntimeError: expected CUDA tensor` | ใช้ `.to(device)` ทั้งกับ model และ data |
| ไม่ได้ detach tensor | Computation graph โตขึ้นเรื่อย ๆ, OOM | ใช้ `.detach()` หรือ `with torch.no_grad()` |
| Operation แบบ in-place ทำให้ autograd พัง | `RuntimeError: modified by in-place operation` | แทนที่ `x += 1` ด้วย `x = x + 1` |
| ข้อมูลไม่ได้ normalize | Loss ติดอยู่ที่ระดับการเดาสุ่ม | Normalize input ให้มี mean=0, std=1 |
| Label เป็น dtype ผิด | Cross-entropy ต้องการ `Long` แต่ได้ `Float` | แปลง label: `labels.long()` |

### ตารางการดีบักฉบับสมบูรณ์

| อาการ | สาเหตุที่เป็นไปได้ | สิ่งแรกที่ควรลอง |
|---------|-------------|-------------------|
| Loss ติดอยู่ที่ -log(1/num_classes) | โมเดลทำนายการแจกแจงแบบสม่ำเสมอ | ตรวจ data pipeline, ยืนยันว่า label ตรงกับ input |
| Loss เป็น NaN หลังผ่านไปไม่กี่ step | Learning rate สูงเกินไป | ลด LR ลง 10 เท่า |
| Loss เป็น NaN ทันที | log(0) หรือหารด้วยศูนย์ | เพิ่ม epsilon ในการ log/หาร |
| Loss แกว่งอย่างรุนแรง | LR สูงเกินไปหรือ batch size เล็กเกินไป | ลด LR, เพิ่ม batch size |
| Loss ลดลงแล้วคงที่ | LR สูงเกินไปสำหรับขั้น fine-tuning | เพิ่ม LR schedule (cosine หรือ step decay) |
| Training acc สูง, test acc ต่ำ | Overfitting | เพิ่ม dropout, weight decay, ข้อมูลเพิ่ม |
| Training acc = test acc = chance | โมเดลไม่ได้เรียนรู้อะไรเลย | รันการทดสอบ overfit-one-batch |
| Training acc = test acc แต่ทั้งคู่ต่ำ | Underfitting | ใช้โมเดลที่ใหญ่ขึ้น, เพิ่ม layer, เพิ่ม feature |
| Gradient เป็นศูนย์ทั้งหมด | Dead ReLU หรือ computation graph ถูก detach | เปลี่ยนไปใช้ LeakyReLU, ตรวจ `.requires_grad` |
| Out of memory ระหว่างการเทรน | Batch ใหญ่เกินไปหรือ graph ไม่ถูกคืนหน่วยความจำ | ลด batch size, ใช้ `torch.no_grad()` สำหรับการ eval |

```figure
learning-curves
```

## สร้างมันขึ้นมา (Build It)

ชุดเครื่องมือวินิจฉัยที่ตรวจสอบ activation, gradient และกราฟ loss คุณจะจงใจทำให้ network พังแล้วใช้ชุดเครื่องมือนี้วินิจฉัยปัญหาแต่ละอย่าง

### ขั้นที่ 1: คลาส NetworkDebugger

เชื่อมต่อกับโมเดล PyTorch เพื่อบันทึกสถิติของ activation และ gradient ในแต่ละ layer

```python
import torch
import torch.nn as nn
import math


class NetworkDebugger:
    def __init__(self, model):
        self.model = model
        self.activation_stats = {}
        self.gradient_stats = {}
        self.loss_history = []
        self.lr_losses = []
        self.hooks = []
        self._register_hooks()

    def _register_hooks(self):
        for name, module in self.model.named_modules():
            if isinstance(module, (nn.Linear, nn.Conv2d, nn.ReLU, nn.LeakyReLU)):
                hook = module.register_forward_hook(self._make_activation_hook(name))
                self.hooks.append(hook)
                hook = module.register_full_backward_hook(self._make_gradient_hook(name))
                self.hooks.append(hook)

    def _make_activation_hook(self, name):
        def hook(module, input, output):
            with torch.no_grad():
                out = output.detach().float()
                self.activation_stats[name] = {
                    "mean": out.mean().item(),
                    "std": out.std().item(),
                    "fraction_zero": (out == 0).float().mean().item(),
                    "min": out.min().item(),
                    "max": out.max().item(),
                }
        return hook

    def _make_gradient_hook(self, name):
        def hook(module, grad_input, grad_output):
            if grad_output[0] is not None:
                with torch.no_grad():
                    grad = grad_output[0].detach().float()
                    self.gradient_stats[name] = {
                        "mean": grad.mean().item(),
                        "std": grad.std().item(),
                        "abs_mean": grad.abs().mean().item(),
                        "max": grad.abs().max().item(),
                    }
        return hook

    def record_loss(self, loss_value):
        self.loss_history.append(loss_value)

    def check_loss_health(self):
        if len(self.loss_history) < 2:
            return "NOT_ENOUGH_DATA"
        recent = self.loss_history[-10:]
        if any(math.isnan(v) or math.isinf(v) for v in recent):
            return "NAN_OR_INF"
        if len(self.loss_history) >= 20:
            first_half = sum(self.loss_history[:10]) / 10
            second_half = sum(self.loss_history[-10:]) / 10
            if second_half >= first_half * 0.99:
                return "NOT_DECREASING"
        if len(recent) >= 5:
            diffs = [recent[i+1] - recent[i] for i in range(len(recent)-1)]
            if max(diffs) - min(diffs) > 2 * abs(sum(diffs) / len(diffs)):
                return "OSCILLATING"
        return "HEALTHY"

    def check_activations(self):
        issues = []
        for name, stats in self.activation_stats.items():
            if stats["fraction_zero"] > 0.5:
                issues.append(f"DEAD_NEURONS: {name} has {stats['fraction_zero']:.0%} zero activations")
            if abs(stats["mean"]) > 10:
                issues.append(f"EXPLODING_ACTIVATIONS: {name} mean={stats['mean']:.2f}")
            if stats["std"] < 1e-6:
                issues.append(f"COLLAPSED_ACTIVATIONS: {name} std={stats['std']:.2e}")
        return issues if issues else ["HEALTHY"]

    def check_gradients(self):
        issues = []
        grad_magnitudes = []
        for name, stats in self.gradient_stats.items():
            grad_magnitudes.append((name, stats["abs_mean"]))
            if stats["abs_mean"] < 1e-7:
                issues.append(f"VANISHING_GRADIENT: {name} abs_mean={stats['abs_mean']:.2e}")
            if stats["abs_mean"] > 100:
                issues.append(f"EXPLODING_GRADIENT: {name} abs_mean={stats['abs_mean']:.2e}")
        if len(grad_magnitudes) >= 2:
            first_mag = grad_magnitudes[0][1]
            last_mag = grad_magnitudes[-1][1]
            if last_mag > 0 and first_mag / last_mag > 100:
                issues.append(f"GRADIENT_RATIO: first/last = {first_mag/last_mag:.0f}x (vanishing)")
        return issues if issues else ["HEALTHY"]

    def print_report(self):
        print("\n=== NETWORK DEBUGGER REPORT ===")
        print(f"\nLoss health: {self.check_loss_health()}")
        if self.loss_history:
            print(f"  Last 5 losses: {[f'{v:.4f}' for v in self.loss_history[-5:]]}")
        print("\nActivation diagnostics:")
        for item in self.check_activations():
            print(f"  {item}")
        print("\nGradient diagnostics:")
        for item in self.check_gradients():
            print(f"  {item}")
        print("\nPer-layer activation stats:")
        for name, stats in self.activation_stats.items():
            print(f"  {name}: mean={stats['mean']:.4f} std={stats['std']:.4f} zero={stats['fraction_zero']:.1%}")
        print("\nPer-layer gradient stats:")
        for name, stats in self.gradient_stats.items():
            print(f"  {name}: abs_mean={stats['abs_mean']:.2e} max={stats['max']:.2e}")

    def remove_hooks(self):
        for hook in self.hooks:
            hook.remove()
        self.hooks.clear()
```

### ขั้นที่ 2: การทดสอบ Overfit-One-Batch

```python
def overfit_one_batch(model, x_batch, y_batch, criterion, lr=0.01, steps=200):
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)
    model.train()
    print("\n=== OVERFIT ONE BATCH TEST ===")
    print(f"Batch size: {x_batch.shape[0]}, Steps: {steps}")

    for step in range(steps):
        optimizer.zero_grad()
        output = model(x_batch)
        loss = criterion(output, y_batch)
        loss.backward()
        optimizer.step()

        if step % 50 == 0 or step == steps - 1:
            with torch.no_grad():
                preds = (output > 0).float() if output.shape[-1] == 1 else output.argmax(dim=1)
                targets = y_batch if y_batch.dim() == 1 else y_batch.squeeze()
                acc = (preds.squeeze() == targets).float().mean().item()
            print(f"  Step {step:3d} | Loss: {loss.item():.6f} | Accuracy: {acc:.1%}")

    final_loss = loss.item()
    if final_loss > 0.1:
        print(f"\n  FAIL: Loss did not converge ({final_loss:.4f}). Model or training loop is broken.")
        return False
    print(f"\n  PASS: Loss converged to {final_loss:.6f}")
    return True
```

### ขั้นที่ 3: Learning Rate Finder

```python
def find_learning_rate(model, x_data, y_data, criterion, start_lr=1e-7, end_lr=10, steps=100):
    import copy
    original_state = copy.deepcopy(model.state_dict())
    optimizer = torch.optim.SGD(model.parameters(), lr=start_lr)
    lr_mult = (end_lr / start_lr) ** (1 / steps)

    model.train()
    results = []
    best_loss = float("inf")
    current_lr = start_lr

    print("\n=== LEARNING RATE FINDER ===")

    for step in range(steps):
        optimizer.zero_grad()
        output = model(x_data)
        loss = criterion(output, y_data)

        if math.isnan(loss.item()) or loss.item() > best_loss * 10:
            break

        best_loss = min(best_loss, loss.item())
        results.append((current_lr, loss.item()))

        loss.backward()
        optimizer.step()

        current_lr *= lr_mult
        for param_group in optimizer.param_groups:
            param_group["lr"] = current_lr

    model.load_state_dict(original_state)

    if len(results) < 10:
        print("  Could not complete LR sweep -- loss diverged too quickly")
        return results

    min_loss_idx = min(range(len(results)), key=lambda i: results[i][1])
    suggested_lr = results[max(0, min_loss_idx - 10)][0]

    print(f"  Swept {len(results)} steps from {start_lr:.0e} to {results[-1][0]:.0e}")
    print(f"  Minimum loss {results[min_loss_idx][1]:.4f} at lr={results[min_loss_idx][0]:.2e}")
    print(f"  Suggested learning rate: {suggested_lr:.2e}")

    return results
```

### ขั้นที่ 4: Gradient Checker

```python
def _flat_to_multi_index(flat_idx, shape):
    multi_idx = []
    remaining = flat_idx
    for dim in reversed(shape):
        multi_idx.insert(0, remaining % dim)
        remaining //= dim
    return tuple(multi_idx)


def gradient_check(model, x, y, criterion, eps=1e-4):
    model.train()
    x_double = x.double()
    y_double = y.double()
    model_double = model.double()

    print("\n=== GRADIENT CHECK ===")
    overall_max_diff = 0
    checked = 0

    for name, param in model_double.named_parameters():
        if not param.requires_grad:
            continue

        layer_max_diff = 0

        model_double.zero_grad()
        output = model_double(x_double)
        loss = criterion(output, y_double)
        loss.backward()
        analytical_grad = param.grad.clone()

        num_checks = min(5, param.numel())
        for i in range(num_checks):
            idx = _flat_to_multi_index(i, param.shape)
            original = param.data[idx].item()

            param.data[idx] = original + eps
            with torch.no_grad():
                loss_plus = criterion(model_double(x_double), y_double).item()

            param.data[idx] = original - eps
            with torch.no_grad():
                loss_minus = criterion(model_double(x_double), y_double).item()

            param.data[idx] = original

            numerical = (loss_plus - loss_minus) / (2 * eps)
            analytical = analytical_grad[idx].item()

            denom = max(abs(numerical), abs(analytical), 1e-8)
            rel_diff = abs(numerical - analytical) / denom

            layer_max_diff = max(layer_max_diff, rel_diff)
            checked += 1

        overall_max_diff = max(overall_max_diff, layer_max_diff)
        status = "OK" if layer_max_diff < 1e-5 else "MISMATCH"
        print(f"  {name}: max_rel_diff={layer_max_diff:.2e} [{status}]")

    model.float()

    print(f"\n  Checked {checked} parameters")
    if overall_max_diff < 1e-5:
        print("  PASS: Gradients match (rel_diff < 1e-5)")
    elif overall_max_diff < 1e-3:
        print("  WARN: Small differences (1e-5 < rel_diff < 1e-3)")
    else:
        print("  FAIL: Gradient mismatch detected (rel_diff > 1e-3)")
    return overall_max_diff
```

### ขั้นที่ 5: Network ที่พังโดยตั้งใจ

ตอนนี้ให้นำชุดเครื่องมือไปใช้กับ network ที่พัง แล้ววินิจฉัยแต่ละตัว

```python
def demo_broken_networks():
    torch.manual_seed(42)
    x = torch.randn(64, 10)
    y = (x[:, 0] > 0).long()

    print("\n" + "=" * 60)
    print("BUG 1: Learning rate too high (lr=10)")
    print("=" * 60)
    model1 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger1 = NetworkDebugger(model1)
    optimizer1 = torch.optim.SGD(model1.parameters(), lr=10.0)
    criterion = nn.CrossEntropyLoss()
    for step in range(20):
        optimizer1.zero_grad()
        out = model1(x)
        loss = criterion(out, y)
        debugger1.record_loss(loss.item())
        loss.backward()
        optimizer1.step()
    debugger1.print_report()
    debugger1.remove_hooks()

    print("\n" + "=" * 60)
    print("BUG 2: Dead ReLUs from bad initialization")
    print("=" * 60)
    model2 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 32), nn.ReLU(), nn.Linear(32, 2))
    with torch.no_grad():
        for m in model2.modules():
            if isinstance(m, nn.Linear):
                m.weight.fill_(-1.0)
                m.bias.fill_(-5.0)
    debugger2 = NetworkDebugger(model2)
    optimizer2 = torch.optim.Adam(model2.parameters(), lr=1e-3)
    for step in range(50):
        optimizer2.zero_grad()
        out = model2(x)
        loss = criterion(out, y)
        debugger2.record_loss(loss.item())
        loss.backward()
        optimizer2.step()
    debugger2.print_report()
    debugger2.remove_hooks()

    print("\n" + "=" * 60)
    print("BUG 3: Missing zero_grad (gradients accumulate)")
    print("=" * 60)
    model3 = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger3 = NetworkDebugger(model3)
    optimizer3 = torch.optim.SGD(model3.parameters(), lr=0.01)
    for step in range(50):
        out = model3(x)
        loss = criterion(out, y)
        debugger3.record_loss(loss.item())
        loss.backward()
        optimizer3.step()
    debugger3.print_report()
    debugger3.remove_hooks()

    print("\n" + "=" * 60)
    print("HEALTHY NETWORK: Correct setup for comparison")
    print("=" * 60)
    model_good = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    debugger_good = NetworkDebugger(model_good)
    optimizer_good = torch.optim.Adam(model_good.parameters(), lr=1e-3)
    for step in range(50):
        optimizer_good.zero_grad()
        out = model_good(x)
        loss = criterion(out, y)
        debugger_good.record_loss(loss.item())
        loss.backward()
        optimizer_good.step()
    debugger_good.print_report()
    debugger_good.remove_hooks()

    print("\n" + "=" * 60)
    print("OVERFIT-ONE-BATCH TEST (healthy model)")
    print("=" * 60)
    model_test = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    overfit_one_batch(model_test, x[:8], y[:8], criterion)

    print("\n" + "=" * 60)
    print("LEARNING RATE FINDER")
    print("=" * 60)
    model_lr = nn.Sequential(nn.Linear(10, 32), nn.ReLU(), nn.Linear(32, 2))
    find_learning_rate(model_lr, x, y, criterion)

    print("\n" + "=" * 60)
    print("GRADIENT CHECK")
    print("=" * 60)
    model_grad = nn.Sequential(nn.Linear(10, 8), nn.ReLU(), nn.Linear(8, 2))
    gradient_check(model_grad, x[:4], y[:4], criterion)
```

## ใช้งานมันจริง (Use It)

### เครื่องมือในตัวของ PyTorch

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(768, 256),
    nn.ReLU(),
    nn.Linear(256, 10),
)

with torch.autograd.detect_anomaly():
    output = model(input_tensor)
    loss = criterion(output, target)
    loss.backward()

for name, param in model.named_parameters():
    if param.grad is not None:
        print(f"{name}: grad_mean={param.grad.abs().mean():.2e}")
```

### การเชื่อมต่อกับ Weights & Biases

```python
import wandb

wandb.init(project="debug-training")

for epoch in range(100):
    loss = train_one_epoch()
    wandb.log({
        "loss": loss,
        "lr": optimizer.param_groups[0]["lr"],
        "grad_norm": torch.nn.utils.clip_grad_norm_(model.parameters(), float("inf")),
    })

    for name, param in model.named_parameters():
        if param.grad is not None:
            wandb.log({f"grad/{name}": wandb.Histogram(param.grad.cpu().numpy())})
```

### TensorBoard

```python
from torch.utils.tensorboard import SummaryWriter

writer = SummaryWriter("runs/debug_experiment")

for epoch in range(100):
    loss = train_one_epoch()
    writer.add_scalar("Loss/train", loss, epoch)

    for name, param in model.named_parameters():
        writer.add_histogram(f"weights/{name}", param, epoch)
        if param.grad is not None:
            writer.add_histogram(f"gradients/{name}", param.grad, epoch)
```

### เช็คลิสต์การดีบัก (ก่อนการเทรนเต็มรูปแบบ)

1. รันการทดสอบ overfit-one-batch ถ้าไม่ผ่าน ให้หยุด
2. พิมพ์สรุปโมเดล ตรวจว่าจำนวนพารามิเตอร์สมเหตุสมผล
3. รัน forward pass หนึ่งครั้งด้วยข้อมูลสุ่ม ตรวจรูปร่างของ output
4. เทรนห้า epoch ตรวจว่า loss ลดลง
5. ตรวจสถิติของ activation ไม่มี layer ที่ตาย และไม่มีการระเบิด
6. ตรวจการไหลของ gradient ไม่มี vanishing และไม่มี exploding
7. ตรวจ data pipeline พิมพ์ตัวอย่างสุ่ม 5 ตัวอย่างพร้อม label
## Ship It

บทเรียนนี้ให้ผลลัพธ์ดังนี้:
- `outputs/prompt-nn-debugger.md` -- prompt สำหรับวินิจฉัยความล้มเหลวของการเทรน neural network
- `outputs/skill-debug-checklist.md` -- checklist แบบ decision tree สำหรับดีบักปัญหาการเทรน

รูปแบบการ deploy ที่สำคัญสำหรับการดีบัก:
- เพิ่ม monitoring hook ลงในสคริปต์การเทรนบน production
- บันทึกสถิติของ activation และ gradient ลงใน W&B หรือ TensorBoard ทุก N step
- ตั้ง alert อัตโนมัติเมื่อ loss เป็น NaN, dead neuron (>80% เป็นศูนย์) หรือ gradient explosion
- รัน overfit-one-batch test ทุกครั้งที่เปลี่ยนสถาปัตยกรรมหรือ data pipeline

## แบบฝึกหัด (Exercises)

1. **เพิ่มตัวตรวจจับ exploding gradient** แก้ไข `NetworkDebugger` ให้ตรวจจับเมื่อ gradient เกิน threshold และแนะนำค่า gradient clipping โดยอัตโนมัติ ทดสอบกับ network 20 ชั้นที่ไม่มี normalization

2. **เขียนตัวฟื้นชีพ dead neuron** เขียนฟังก์ชันที่ระบุ dead ReLU neuron (ที่ output เป็น 0 เสมอ) และ reinitialize น้ำหนักขาเข้าของมันด้วย Kaiming initialization แสดงให้เห็นว่าวิธีนี้กู้ network ที่มี neuron ตายเกิน 70% ได้

3. **เขียน learning rate finder พร้อมการพล็อต** ขยาย `find_learning_rate` ให้บันทึกผลเป็น CSV และเขียนสคริปต์แยกที่อ่าน CSV และแสดงกราฟ LR เทียบกับ loss ด้วย matplotlib ระบุ LR ที่เหมาะสมสำหรับ ResNet-18 บน CIFAR-10

4. **สร้างตัวตรวจสอบ data pipeline** เขียนฟังก์ชันที่ตรวจหา: ตัวอย่างซ้ำกันระหว่าง train/test split, ความไม่สมดุลของการกระจาย label (อัตราส่วนเกิน 10:1), การ normalize input (mean ใกล้ 0, std ใกล้ 1) และค่า NaN/Inf ในข้อมูล รันกับ dataset ที่ตั้งใจทำให้เสียหาย

5. **ดีบักความล้มเหลวจริง** นำ mini-framework จากบทที่ 10 มาใส่ bug ที่ซ่อนอยู่ (เช่น transpose เมทริกซ์น้ำหนักใน backward) และใช้ gradient checking เพื่อระบุว่าพารามิเตอร์ตัวไหนมี gradient ไม่ถูกต้อง บันทึกกระบวนการดีบัก

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Silent bug | "มันรันได้แต่ผลลัพธ์ไม่ดี" | bug ที่ไม่แสดง error แต่ทำให้คุณภาพโมเดลลดลง ซึ่งเป็นรูปแบบความล้มเหลวที่พบบ่อยที่สุดใน ML |
| Dead ReLU | "neuron ตายหมดแล้ว" | ReLU neuron ที่ input เป็นค่าลบตลอดเวลา จึง output 0 และได้รับ gradient 0 ตลอดไป |
| Vanishing gradients | "ชั้นแรกๆ หยุดเรียนรู้" | gradient ลดลงแบบ exponential ผ่านแต่ละชั้น ทำให้น้ำหนักในชั้นแรกๆ แทบไม่ถูกอัปเดต |
| Exploding gradients | "loss กลายเป็น NaN" | gradient เพิ่มขึ้นแบบ exponential ผ่านแต่ละชั้น ทำให้การอัปเดตน้ำหนักใหญ่จนล้น |
| Gradient checking | "ตรวจว่า backprop ถูกต้อง" | การเปรียบเทียบ gradient เชิงวิเคราะห์จาก backprop กับ gradient เชิงตัวเลขจาก finite difference |
| Overfit-one-batch | "การทดสอบดีบักที่สำคัญที่สุด" | การเทรนบน batch เล็กๆ เพียงชุดเดียวเพื่อยืนยันว่าโมเดลเรียนรู้ได้จริง ถ้าเรียนไม่ได้ แปลว่ามีอะไรผิดพื้นฐาน |
| LR finder | "ไล่หา learning rate ที่เหมาะสม" | การเพิ่ม learning rate แบบ exponential ตลอดหนึ่ง epoch แล้วเลือกค่าที่ก่อน loss จะ diverge |
| Data leakage | "ข้อมูล test หลุดเข้าไปในการเทรน" | เมื่อข้อมูลจาก test set ปนเปื้อนการเทรน ทำให้ accuracy สูงเกินจริง |
| Activation statistics | "ติดตามสุขภาพของแต่ละชั้น" | การติดตาม mean, std และสัดส่วนของศูนย์ใน output ของแต่ละชั้น เพื่อตรวจหา neuron ที่ตาย อิ่มตัว หรือระเบิด |
| Gradient clipping | "จำกัดขนาดของ gradient" | การลด gradient เมื่อ norm เกิน threshold เพื่อป้องกันการอัปเดตจาก exploding gradient |

## อ่านเพิ่มเติม (Further Reading)

- Smith, "Cyclical Learning Rates for Training Neural Networks" (2017) -- งานวิจัยที่แนะนำ learning rate range test (LR finder)
- Northcutt et al., "Pervasive Label Errors in Test Sets Destabilize Machine Learning Benchmarks" (2021) -- แสดงว่า 3-6% ของ label ใน ImageNet, CIFAR-10 และ benchmark หลักอื่นๆ ผิด
- Zhang et al., "Understanding Deep Learning Requires Rethinking Generalization" (2017) -- งานวิจัยที่แสดงว่า neural network สามารถจดจำ label สุ่มได้ ซึ่งเป็นเหตุผลที่ overfit-one-batch test ใช้ได้ผล
- เอกสารของ PyTorch เกี่ยวกับ `torch.autograd.detect_anomaly` และ `torch.autograd.set_detect_anomaly` สำหรับการตรวจจับ NaN/Inf แบบในตัว
