# ตั้งค่า GPU และคลาวด์ (GPU Setup & Cloud)

> เทรนบน CPU ก็พอสำหรับการเรียนรู้ แต่ถ้าจะเทรนจริงต้องใช้ GPU

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ตรวจว่ามี GPU ในเครื่องหรือไม่ด้วย `nvidia-smi` และ CUDA API ของ PyTorch
- ตั้งค่า Google Colab ให้ใช้ GPU T4 สำหรับการทดลองบนคลาวด์แบบฟรี
- วัดความเร็วการคูณเมทริกซ์บน CPU เทียบกับ GPU และวัดว่าเร็วขึ้นกี่เท่า
- ประมาณขนาดโมเดลที่ใหญ่ที่สุดที่ใส่ใน VRAM ของคุณได้ ด้วยหลักคร่าว ๆ ของ fp16

## ปัญหา (The Problem)

บทเรียนส่วนใหญ่ใน phase 1-3 รันบน CPU ได้สบาย แต่เมื่อเริ่มเทรน CNN, transformer หรือ LLM (phase 4 ขึ้นไป) คุณต้องใช้ GPU ช่วยเร่งความเร็ว การเทรนที่ใช้เวลา 8 ชั่วโมงบน CPU จะใช้แค่ 10 นาทีบน GPU

คุณมีสามทางเลือก: GPU ในเครื่อง, GPU บนคลาวด์ หรือ Google Colab (ฟรี)

## แนวคิด (The Concept)

```
Your options:

1. Local NVIDIA GPU
   Cost: $0 (you already have it)
   Setup: Install CUDA + cuDNN
   Best for: Regular use, large datasets

2. Google Colab (free tier)
   Cost: $0
   Setup: None
   Best for: Quick experiments, no GPU at home

3. Cloud GPU (Lambda, RunPod, Vast.ai)
   Cost: $0.20-2.00/hr
   Setup: SSH + install
   Best for: Serious training, large models
```

```figure
s0-gpu-dispatch
```

## ลงมือสร้าง (Build It)

### ทางเลือกที่ 1: GPU NVIDIA ในเครื่อง

ตรวจว่าคุณมีหรือไม่:

```bash
nvidia-smi
```

ติดตั้ง PyTorch พร้อม CUDA บน Linux wheel ค่าเริ่มต้นมี CUDA มาให้แล้ว บน Windows ให้คัดลอกคำสั่ง CUDA จากตัวเลือกบน pytorch.org

```bash
pip install torch torchvision torchaudio
```

จากนั้นตรวจว่า PyTorch มองเห็น GPU:

```python
import torch

print(f"CUDA available: {torch.cuda.is_available()}")
print(f"CUDA version: {torch.version.cuda}")
if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")
    print(f"Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.1f} GB")
```

### ทางเลือกที่ 2: Google Colab

1. ไปที่ [colab.research.google.com](https://colab.research.google.com)
2. Runtime > Change runtime type > T4 GPU
3. รัน `!nvidia-smi` เพื่อตรวจสอบ

อัปโหลด notebook ของหลักสูตรนี้ขึ้น Colab ได้โดยตรง

### ทางเลือกที่ 3: GPU บนคลาวด์

สำหรับ Lambda Labs, RunPod หรือ Vast.ai:

```bash
ssh user@your-gpu-instance

pip install torch torchvision torchaudio
python -c "import torch; print(torch.cuda.get_device_name(0))"
```

### ไม่มี GPU? ไม่เป็นไร

บทเรียนส่วนใหญ่รันบน CPU ได้ บทที่ต้องใช้ GPU จะบอกไว้และมีลิงก์ Colab ให้

```python
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"Using: {device}")
```

## ลงมือสร้าง: วัดความเร็ว GPU เทียบกับ CPU (Build It: GPU vs CPU benchmark)

```python
import torch
import time

size = 5000

a_cpu = torch.randn(size, size)
b_cpu = torch.randn(size, size)

start = time.time()
c_cpu = a_cpu @ b_cpu
cpu_time = time.time() - start
print(f"CPU: {cpu_time:.3f}s")

if torch.cuda.is_available():
    a_gpu = a_cpu.to("cuda")
    b_gpu = b_cpu.to("cuda")

    torch.cuda.synchronize()
    start = time.time()
    c_gpu = a_gpu @ b_gpu
    torch.cuda.synchronize()
    gpu_time = time.time() - start
    print(f"GPU: {gpu_time:.3f}s")
    print(f"Speedup: {cpu_time / gpu_time:.0f}x")
```

## แบบฝึกหัด (Exercises)

1. รัน benchmark ข้างบนแล้วเปรียบเทียบเวลาของ CPU กับ GPU
2. ถ้าไม่มี GPU ให้รันบน Google Colab แล้วเปรียบเทียบ
3. ตรวจว่าคุณมีหน่วยความจำ GPU เท่าไร และประมาณโมเดลที่ใหญ่ที่สุดที่ใส่ได้ (หลักคร่าว ๆ: 2 ไบต์ต่อพารามิเตอร์สำหรับ fp16)

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** รันโค้ดจากหัวข้อลงมือสร้างตามที่เป็นอยู่ แล้วจดเวลาของ CPU เวลาของ GPU และบรรทัด speedup ไว้ รันซ้ำอีกครั้ง เพราะการรันบน GPU ครั้งแรกรวมเวลาเริ่มต้นระบบไว้ด้วย ตัวเลขรอบที่สองจึงเป็นตัวเลขที่ควรใช้เปรียบเทียบ

**แบบฝึกหัดที่ 2.** ใน Colab ให้เลือก Runtime > Change runtime type > GPU แล้ววาง benchmark ลงใน cell รัน `!nvidia-smi` ในอีก cell ก่อน ต้องเห็นชื่อ GPU ก่อน ผล benchmark จึงจะมีความหมาย

**แบบฝึกหัดที่ 3.** อ่านหน่วยความจำทั้งหมดด้วย `torch.cuda.get_device_properties(0).total_memory / 1e9` แบบเดียวกับใน `code/gpu_check.py` นำหน่วยความจำเป็นไบต์หารด้วย 2 จะได้จำนวนพารามิเตอร์สำหรับ fp16 แล้วเผื่อที่ไว้บ้าง เพราะ activation และ CUDA context ก็ใช้หน่วยความจำด้วย

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| CUDA | "การเขียนโปรแกรม GPU" | แพลตฟอร์มประมวลผลแบบขนานของ NVIDIA ที่ให้คุณรันโค้ดบน GPU |
| VRAM | "หน่วยความจำ GPU" | Video RAM บน GPU ซึ่งแยกจาก RAM ของระบบ เป็นตัวจำกัดขนาดโมเดล |
| fp16 | "Half precision" | ทศนิยมแบบ floating point 16 บิต ใช้หน่วยความจำครึ่งหนึ่งของ fp32 โดยความแม่นยำลดลงน้อยมาก |
| Tensor Core | "ฮาร์ดแวร์คูณเมทริกซ์ความเร็วสูง" | แกนประมวลผลเฉพาะทางบน GPU สำหรับการคูณเมทริกซ์ เร็วกว่าแกนทั่วไป 4-8 เท่า |
