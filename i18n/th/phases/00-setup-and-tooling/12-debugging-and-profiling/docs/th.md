# Debug และ Profiling (Debugging and Profiling)

> bug ที่แย่ที่สุดในงาน AI ไม่ทำให้โปรแกรมพัง มันเทรนกับข้อมูลขยะอย่างเงียบ ๆ แล้วรายงานกราฟ loss ที่สวยงาม

**Type:** Build
**Language:** Python
**Prerequisites:** Lesson 1 (Dev Environment), basic PyTorch familiarity
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ใช้ `breakpoint()` แบบมีเงื่อนไขและ `debug_print` เพื่อตรวจรูปร่าง dtype และค่า NaN ของ tensor ระหว่างเทรน
- profile training loop ด้วย `cProfile`, `line_profiler` และ `tracemalloc` เพื่อหาคอขวด
- ตรวจจับ bug ที่พบบ่อยในงาน AI: รูปร่างไม่ตรงกัน, loss เป็น NaN, ข้อมูลรั่ว และ tensor อยู่ผิด device
- ตั้งค่า TensorBoard เพื่อแสดงกราฟ loss, histogram ของน้ำหนัก และการกระจายของ gradient

## ปัญหา (The Problem)

โค้ด AI พังต่างจากโค้ดทั่วไป เว็บแอปพังพร้อม stack trace แต่ training loop ที่ตั้งค่าผิดจะรันไป 8 ชั่วโมง เผาเงินค่า GPU ไป $200 แล้วได้โมเดลที่ทำนายค่าเฉลี่ยออกมาทุก input โค้ดไม่เคย error เลย bug คือ tensor ที่อยู่ผิด device, `.detach()` ที่ลืมใส่ หรือ label ที่รั่วเข้าไปใน feature

คุณต้องมีเครื่องมือ debug ที่จับความล้มเหลวแบบเงียบเหล่านี้ได้ ก่อนที่มันจะเผาเวลาและทรัพยากรประมวลผลของคุณ

## แนวคิด (The Concept)

การ debug งาน AI ทำงานในสามระดับ:

```mermaid
graph TD
    L3["3. Training Dynamics<br/>Loss curves, gradient norms, activations"] --> L2
    L2["2. Tensor Operations<br/>Shapes, dtypes, devices, NaN/Inf values"] --> L1
    L1["1. Standard Python<br/>Breakpoints, logging, profiling, memory"]
```

คนส่วนใหญ่กระโดดไประดับ 3 ทันที (นั่งจ้อง TensorBoard) แต่ 80% ของ bug ในงาน AI อยู่ที่ระดับ 1 และ 2

```figure
s0-flame-hot
```

## ลงมือสร้าง (Build It)

### ส่วนที่ 1: debug ด้วย print (ใช่ มันได้ผล)

การ debug ด้วย print มักถูกมองข้าม ซึ่งไม่ควร สำหรับโค้ด tensor, print ที่เล็งจุดถูกดีกว่าการไล่ทีละขั้นใน debugger เพราะคุณต้องเห็นรูปร่าง dtype และช่วงของค่าพร้อมกันในทีเดียว

```python
def debug_print(name, tensor):
    print(f"{name}: shape={tensor.shape}, dtype={tensor.dtype}, "
          f"device={tensor.device}, "
          f"min={tensor.min().item():.4f}, max={tensor.max().item():.4f}, "
          f"mean={tensor.mean().item():.4f}, "
          f"has_nan={tensor.isnan().any().item()}")
```

เรียกฟังก์ชันนี้หลังทุกการคำนวณที่น่าสงสัย เมื่อเจอ bug แล้วก็ลบ print ออก ง่าย ๆ

### ส่วนที่ 2: Python Debugger (pdb และ breakpoint)

debugger ที่มีมาในตัวถูกประเมินต่ำเกินไปสำหรับงาน AI ใส่ `breakpoint()` ไว้ใน training loop แล้วตรวจ tensor แบบโต้ตอบได้

```python
def training_step(model, batch, criterion, optimizer):
    inputs, labels = batch
    outputs = model(inputs)
    loss = criterion(outputs, labels)

    if loss.item() > 100 or torch.isnan(loss):
        breakpoint()

    loss.backward()
    optimizer.step()
```

เมื่อ debugger หยุดให้คุณ คำสั่งที่มีประโยชน์:

- `p outputs.shape` เพื่อตรวจรูปร่าง
- `p loss.item()` เพื่อดูค่า loss
- `p torch.isnan(outputs).sum()` เพื่อนับจำนวน NaN
- `p model.fc1.weight.grad` เพื่อตรวจ gradient
- `c` เพื่อทำงานต่อ, `q` เพื่อออก

นี่คือการ debug แบบมีเงื่อนไข คุณจะหยุดเฉพาะเมื่อมีอะไรดูผิดปกติ สำหรับการเทรน 10,000 step เรื่องนี้สำคัญมาก

### ส่วนที่ 3: Python Logging

เปลี่ยนจาก print มาใช้ logging เมื่อการ debug เกินกว่าการตรวจแบบเร็ว ๆ

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler("training.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

logger.info("Starting training: lr=%.4f, batch_size=%d", lr, batch_size)
logger.warning("Loss spike detected: %.4f at step %d", loss.item(), step)
logger.error("NaN loss at step %d, stopping", step)
```

logging ให้ timestamp ระดับความรุนแรง และการเขียนลงไฟล์ เมื่อการเทรนล้มตอนตีสาม คุณอยากได้ไฟล์ log ไม่ใช่ output ใน terminal ที่เลื่อนหายไปแล้ว

### ส่วนที่ 4: จับเวลาแต่ละส่วนของโค้ด

การรู้ว่าเวลาหมดไปกับอะไรคือก้าวแรกของการปรับประสิทธิภาพ

```python
import time

class Timer:
    def __init__(self, name=""):
        self.name = name

    def __enter__(self):
        self.start = time.perf_counter()
        return self

    def __exit__(self, *args):
        elapsed = time.perf_counter() - self.start
        print(f"[{self.name}] {elapsed:.4f}s")

with Timer("data loading"):
    batch = next(dataloader_iter)

with Timer("forward pass"):
    outputs = model(batch)

with Timer("backward pass"):
    loss.backward()
```

สิ่งที่มักพบ: การโหลดข้อมูลกินเวลา 60% ของการเทรน วิธีแก้คือ `num_workers > 0` ใน DataLoader ไม่ใช่ GPU ที่เร็วขึ้น

### ส่วนที่ 5: cProfile และ line_profiler

เมื่อต้องการมากกว่าการจับเวลาเอง:

```bash
python -m cProfile -s cumtime train.py
```

คำสั่งนี้แสดงทุกการเรียกฟังก์ชันเรียงตามเวลาสะสม สำหรับการ profile ทีละบรรทัด:

```bash
pip install line_profiler
```

```python
@profile
def train_step(model, data, target):
    output = model(data)
    loss = F.cross_entropy(output, target)
    loss.backward()
    return loss

# Run with: kernprof -l -v train.py
```

### ส่วนที่ 6: Profiling หน่วยความจำ

#### หน่วยความจำ CPU ด้วย tracemalloc

```python
import tracemalloc

tracemalloc.start()

# your code here
model = build_model()
data = load_dataset()

snapshot = tracemalloc.take_snapshot()
top_stats = snapshot.statistics("lineno")
for stat in top_stats[:10]:
    print(stat)
```

#### หน่วยความจำ CPU ด้วย memory_profiler

```bash
pip install memory_profiler
```

```python
from memory_profiler import profile

@profile
def load_data():
    raw = read_csv("data.csv")       # watch memory jump here
    processed = preprocess(raw)       # and here
    return processed
```

รันด้วย `python -m memory_profiler your_script.py` เพื่อดูการใช้หน่วยความจำทีละบรรทัด

#### หน่วยความจำ GPU ด้วย PyTorch

```python
import torch

if torch.cuda.is_available():
    print(torch.cuda.memory_summary())

    print(f"Allocated: {torch.cuda.memory_allocated() / 1e9:.2f} GB")
    print(f"Cached: {torch.cuda.memory_reserved() / 1e9:.2f} GB")
```

เมื่อเจอ OOM (Out of Memory):

1. ลด batch size (สิ่งแรกที่ต้องลองเสมอ)
2. ใช้ `torch.cuda.empty_cache()` เพื่อคืนหน่วยความจำที่ cache ไว้
3. ใช้ `del tensor` ตามด้วย `torch.cuda.empty_cache()` กับค่ากลางทางขนาดใหญ่
4. ใช้ mixed precision (`torch.cuda.amp`) เพื่อลดการใช้หน่วยความจำลงครึ่งหนึ่ง
5. ใช้ gradient checkpointing กับโมเดลที่ลึกมาก

### ส่วนที่ 7: bug ที่พบบ่อยในงาน AI และวิธีจับ

#### รูปร่างไม่ตรงกัน (Shape Mismatch)

bug ที่พบบ่อยที่สุด tensor มีรูปร่าง `[batch, features]` ในขณะที่โมเดลคาดหวัง `[batch, channels, height, width]`

```python
def check_shapes(model, sample_input):
    print(f"Input: {sample_input.shape}")
    hooks = []

    def make_hook(name):
        def hook(module, inp, out):
            in_shape = inp[0].shape if isinstance(inp, tuple) else inp.shape
            out_shape = out.shape if hasattr(out, "shape") else type(out)
            print(f"  {name}: {in_shape} -> {out_shape}")
        return hook

    for name, module in model.named_modules():
        hooks.append(module.register_forward_hook(make_hook(name)))

    with torch.no_grad():
        model(sample_input)

    for h in hooks:
        h.remove()
```

รันฟังก์ชันนี้หนึ่งครั้งกับ batch ตัวอย่าง มันจะแสดงทุกการเปลี่ยนรูปร่างในโมเดลของคุณ

#### Loss เป็น NaN (NaN Loss)

loss เป็น NaN แปลว่ามีอะไรระเบิด สาเหตุที่พบบ่อย:

- learning rate สูงเกินไป
- หารด้วยศูนย์ใน loss ที่เขียนเอง
- log ของศูนย์หรือจำนวนลบ
- gradient ระเบิดใน RNN

```python
def detect_nan(model, loss, step):
    if torch.isnan(loss):
        print(f"NaN loss at step {step}")
        for name, param in model.named_parameters():
            if param.grad is not None:
                if torch.isnan(param.grad).any():
                    print(f"  NaN gradient in {name}")
                if torch.isinf(param.grad).any():
                    print(f"  Inf gradient in {name}")
        return True
    return False
```

#### ข้อมูลรั่ว (Data Leakage)

โมเดลของคุณได้ความแม่นยำ 99% บน test set ฟังดูดี แต่นั่นคือ bug

```python
def check_data_leakage(train_set, test_set, id_column="id"):
    train_ids = set(train_set[id_column].tolist())
    test_ids = set(test_set[id_column].tolist())
    overlap = train_ids & test_ids
    if overlap:
        print(f"DATA LEAKAGE: {len(overlap)} samples in both train and test")
        return True
    return False
```

ตรวจการรั่วเชิงเวลาด้วย: การใช้ข้อมูลอนาคตไปทำนายอดีต ให้เรียงตาม timestamp ก่อนแบ่งข้อมูล

#### อยู่ผิด Device (Wrong Device)

tensor ที่อยู่คนละ device (CPU กับ GPU) ทำให้เกิด runtime error แต่บางครั้ง tensor ตัวหนึ่งค้างอยู่บน CPU อย่างเงียบ ๆ ขณะที่ทุกอย่างอยู่บน GPU และการเทรนก็แค่ช้าลง

```python
def check_devices(model, *tensors):
    model_device = next(model.parameters()).device
    print(f"Model device: {model_device}")
    for i, t in enumerate(tensors):
        if t.device != model_device:
            print(f"  WARNING: tensor {i} on {t.device}, model on {model_device}")
```

### ส่วนที่ 8: พื้นฐาน TensorBoard

TensorBoard แสดงให้เห็นว่าเกิดอะไรขึ้นภายในการเทรนตลอดช่วงเวลา

```bash
pip install tensorboard
```

```python
from torch.utils.tensorboard import SummaryWriter

writer = SummaryWriter("runs/experiment_1")

for step in range(num_steps):
    loss = train_step(model, batch)

    writer.add_scalar("loss/train", loss.item(), step)
    writer.add_scalar("lr", optimizer.param_groups[0]["lr"], step)

    if step % 100 == 0:
        for name, param in model.named_parameters():
            writer.add_histogram(f"weights/{name}", param, step)
            if param.grad is not None:
                writer.add_histogram(f"grads/{name}", param.grad, step)

writer.close()
```

เปิดใช้งาน:

```bash
tensorboard --logdir=runs
```

สิ่งที่ต้องสังเกต:

- **Loss ไม่ลดลง**: learning rate ต่ำเกินไป หรือสถาปัตยกรรมโมเดลมีปัญหา
- **Loss แกว่งอย่างรุนแรง**: learning rate สูงเกินไป
- **Loss กลายเป็น NaN**: ความไม่เสถียรเชิงตัวเลข (ดูหัวข้อ NaN ด้านบน)
- **Train loss ลดลง แต่ val loss เพิ่มขึ้น**: overfitting
- **Histogram ของน้ำหนักยุบลงไปที่ศูนย์**: vanishing gradient
- **Histogram ของ gradient ระเบิด**: ต้องใช้ gradient clipping

### ส่วนที่ 9: Debugger ของ VS Code

สำหรับการ debug แบบโต้ตอบ ให้ตั้งค่า VS Code ด้วย `launch.json`:

```json
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Debug Training",
            "type": "debugpy",
            "request": "launch",
            "program": "${file}",
            "console": "integratedTerminal",
            "justMyCode": false
        }
    ]
}
```

ตั้ง breakpoint โดยคลิกที่ขอบซ้ายของ editor ใช้แผง Variables เพื่อตรวจคุณสมบัติของ tensor ส่วน Debug Console ให้คุณรัน expression ของ Python อะไรก็ได้ระหว่างที่โปรแกรมหยุดอยู่

เหมาะกับการไล่ทีละขั้นใน pipeline เตรียมข้อมูลที่คุณอยากเห็นทุกการแปลง

## นำไปใช้ (Use It)

นี่คือขั้นตอนการ debug ที่จับ bug ส่วนใหญ่ในงาน AI ได้:

1. **ก่อนเทรน**: รัน `check_shapes` กับ batch ตัวอย่าง ยืนยันว่ามิติของ input และ output ตรงตามที่คาดไว้
2. **10 step แรก**: ใช้ `debug_print` กับ loss, output และ gradient ยืนยันว่าไม่มีค่าใดเป็น NaN และค่าอยู่ในช่วงที่สมเหตุสมผล
3. **ระหว่างเทรน**: log ค่า loss, learning rate และ gradient norm ใช้ TensorBoard แสดงผลเป็นภาพ
4. **เมื่อมีอะไรพัง**: ใส่ `breakpoint()` ที่จุดที่ล้มเหลว แล้วตรวจ tensor แบบโต้ตอบ
5. **ด้านประสิทธิภาพ**: จับเวลาการโหลดข้อมูลเทียบกับ forward pass และ backward pass ถ้าใกล้ OOM ให้ profile หน่วยความจำ

## ส่งมอบ (Ship It)

รันสคริปต์ชุดเครื่องมือ debug:

```bash
python phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py
```

ดู `outputs/prompt-debug-ai-code.md` สำหรับ prompt ที่ช่วยวินิจฉัย bug เฉพาะของงาน AI

## แบบฝึกหัด (Exercises)

1. รัน `debug_tools.py` แล้วอ่าน output ของแต่ละส่วน แก้โมเดลจำลองให้เกิด NaN (คำใบ้: หารด้วยศูนย์ใน forward pass) แล้วดูตัวตรวจจับจับมันได้
2. profile training loop ด้วย `cProfile` แล้วหาฟังก์ชันที่ช้าที่สุด
3. ใช้ `tracemalloc` หาว่าบรรทัดไหนใน pipeline โหลดข้อมูลจองหน่วยความจำมากที่สุด
4. ตั้งค่า TensorBoard สำหรับการเทรนแบบง่าย แล้วระบุว่าโมเดล overfit หรือไม่
5. ใช้ `breakpoint()` ภายใน training loop ฝึกตรวจรูปร่าง device และค่า gradient ของ tensor จาก prompt ของ debugger

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** รัน `python3 phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py` แล้วอ่าน output ของแต่ละฟังก์ชันสาธิต จากนั้นแก้โมเดลใน `demo_nan_detection` ให้ output หารด้วยศูนย์ แล้วรันใหม่ `detect_nan` ต้องพิมพ์คำเตือน NaN พร้อมหมายเลข step

**แบบฝึกหัดที่ 2.** รันลูปภายใต้ `python -m cProfile -s cumtime your_script.py` หรือห่อด้วย `cProfile.Profile()` อ่านแถวบนสุดของคอลัมน์ `cumtime` ฟังก์ชันที่ใช้เวลามากที่สุดและเป็นโค้ดของคุณเองคือตัวที่ช้าที่สุด

**แบบฝึกหัดที่ 3.** เรียก `tracemalloc.start()` ก่อนโค้ดโหลดข้อมูล และ `tracemalloc.take_snapshot()` หลังจากนั้น แบบเดียวกับใน `demo_memory_tracking` พิมพ์ `snapshot.statistics("lineno")[:5]` บรรทัดแรกจะแสดงไฟล์และหมายเลขบรรทัดที่จองหน่วยความจำมากที่สุด

**แบบฝึกหัดที่ 4.** log ค่า training loss และ validation loss ลงใน `SummaryWriter` ทุก epoch แล้วรัน `tensorboard --logdir=runs` ถ้า training loss ยังลดลงต่อเนื่องขณะที่ validation loss เพิ่มขึ้น แปลว่าโมเดล overfit

**แบบฝึกหัดที่ 5.** ใส่ `breakpoint()` ไว้ในลูปหลัง `loss.backward()` แล้วรันสคริปต์ ที่ prompt `(Pdb)` ให้พิมพ์ `x.shape`, `x.device` และ `next(model.parameters()).grad` แล้วพิมพ์ `c` เพื่อไปยัง step ถัดไป
