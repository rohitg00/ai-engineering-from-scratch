# สภาพแวดล้อม Python (Python Environments)

> Dependency hell มีอยู่จริง และ virtual environment คือยารักษา

**Type:** Build
**Languages:** Shell
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~30 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง virtual environment ที่แยกขาดจากกันด้วย `uv`, `venv` หรือ `conda`
- เขียน `pyproject.toml` ที่มีกลุ่ม dependency แบบไม่บังคับ และสร้าง lockfile เพื่อให้ติดตั้งซ้ำได้ผลเหมือนเดิม
- วินิจฉัยและแก้ปัญหาที่พบบ่อย: ติดตั้งแบบ global, ใช้ pip ปนกับ conda, เวอร์ชัน CUDA ไม่ตรงกัน
- วางกลยุทธ์ environment แยกตาม phase สำหรับโปรเจกต์ที่ dependency ขัดกัน

## ปัญหา (The Problem)

คุณติดตั้ง PyTorch 2.4 สำหรับโปรเจกต์ fine-tuning สัปดาห์ถัดมา อีกโปรเจกต์ต้องใช้ PyTorch 2.1 เพราะ build ของ CUDA ถูกตรึงเวอร์ชันไว้ คุณอัปเกรดแบบ global โปรเจกต์แรกก็พัง พอดาวน์เกรด โปรเจกต์ที่สองก็พัง

นี่คือ dependency hell ซึ่งเกิดขึ้นตลอดในงาน AI/ML เพราะ:

- PyTorch, JAX และ TensorFlow ต่างก็มี CUDA binding ของตัวเอง
- ไลบรารีโมเดลตรึงเวอร์ชันของ framework ไว้เฉพาะเจาะจง
- `pip install` แบบ global เขียนทับของเดิมที่มีอยู่
- build สำหรับ CUDA 11.8 ใช้กับ driver CUDA 12.x ไม่ได้ (และกลับกัน)

วิธีแก้: ทุกโปรเจกต์มี environment แยกของตัวเองพร้อม package ของตัวเอง

## แนวคิด (The Concept)

```mermaid
graph TD
    subgraph without["Without virtual environments"]
        SP[System Python] --> T24["torch 2.4.0 (CUDA 12.4)\nProject A needs this"]
        SP --> T21["torch 2.1.0 (CUDA 11.8)\nProject B needs this"]
        SP --> CONFLICT["CONFLICT: only one\ntorch version can exist"]
    end

    subgraph with["With virtual environments"]
        PA["Project A (.venv/)"] --> PA1["torch 2.4.0 (CUDA 12.4)"]
        PA --> PA2["transformers 4.44"]
        PB["Project B (.venv/)"] --> PB1["torch 2.1.0 (CUDA 11.8)"]
        PB --> PB2["diffusers 0.28"]
    end
```

```figure
s0-env-isolation
```

## ลงมือสร้าง (Build It)

### ทางเลือกที่ 1: uv venv (แนะนำ)

`uv` คือ package manager ของ Python ที่เร็วที่สุด (เร็วกว่า pip 10-100 เท่า) จัดการ virtual environment, เวอร์ชันของ Python และการ resolve dependency ได้ในเครื่องมือเดียว

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh

uv python install 3.12

cd your-project
uv venv
source .venv/bin/activate
```

ติดตั้ง package:

```bash
uv pip install torch numpy
```

สร้างโปรเจกต์พร้อม `pyproject.toml` ในขั้นตอนเดียว:

```bash
uv init my-ai-project
cd my-ai-project
uv add torch numpy matplotlib
```

### ทางเลือกที่ 2: venv (มีมาในตัว)

ถ้าติดตั้ง `uv` ไม่ได้ Python มี `venv` มาให้อยู่แล้ว:

```bash
python3 -m venv .venv
source .venv/bin/activate  # Linux/macOS
.venv\Scripts\activate     # Windows

pip install torch numpy
```

ช้ากว่า `uv` แต่ใช้ได้ทุกที่ที่มี Python

### ทางเลือกที่ 3: conda (เมื่อจำเป็น)

Conda จัดการ dependency ที่ไม่ใช่ Python ได้ด้วย เช่น CUDA toolkit, cuDNN และไลบรารี C ใช้มันเมื่อ:

- คุณต้องการ CUDA toolkit เวอร์ชันเฉพาะโดยไม่ติดตั้งลงทั้งระบบ
- คุณอยู่บนคลัสเตอร์ที่ใช้ร่วมกันและติดตั้ง package ระดับระบบไม่ได้
- วิธีติดตั้งของไลบรารีบอกให้ "ใช้ conda"

```bash
# Install miniconda (not the full Anaconda)
curl -LsSf https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh -o miniconda.sh
bash miniconda.sh -b

conda create -n myproject python=3.12
conda activate myproject

conda install pytorch torchvision torchaudio pytorch-cuda=12.4 -c pytorch -c nvidia
```

กฎข้อเดียว: ถ้าใช้ conda กับ environment ใด ให้ใช้ conda กับทุก package ใน environment นั้น การผสม `pip install` เข้าไปใน conda env ทำให้ dependency ขัดกันจนต้อง debug อย่างลำบาก

### สำหรับหลักสูตรนี้: แยก environment ตาม phase

คุณจะสร้าง environment เดียวสำหรับทั้งหลักสูตรก็ได้ แต่อย่าทำ เพราะแต่ละ phase ต้องการ dependency ต่างกัน (บางครั้งขัดกันด้วย)

กลยุทธ์:

```
ai-engineering-from-scratch/
├── .venv/                    <-- shared lightweight env for phases 0-3
├── phases/
│   ├── 04-neural-networks/
│   │   └── .venv/            <-- PyTorch env
│   ├── 05-cnns/
│   │   └── .venv/            <-- same PyTorch env (symlink or shared)
│   ├── 08-transformers/
│   │   └── .venv/            <-- might need different transformer versions
│   └── 11-llm-apis/
│       └── .venv/            <-- API SDKs, no torch needed
```

สคริปต์ใน `code/env_setup.sh` สร้าง environment พื้นฐานสำหรับหลักสูตรนี้

## พื้นฐาน pyproject.toml (pyproject.toml Basics)

ทุกโปรเจกต์ Python ควรมี `pyproject.toml` ไฟล์เดียวนี้ใช้แทน `setup.py`, `setup.cfg` และ `requirements.txt`

```toml
[project]
name = "ai-engineering-from-scratch"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "numpy>=1.26",
    "matplotlib>=3.8",
    "jupyter>=1.0",
    "scikit-learn>=1.4",
]

[project.optional-dependencies]
torch = ["torch>=2.3", "torchvision>=0.18"]
llm = ["anthropic>=0.39", "openai>=1.50"]
```

จากนั้นติดตั้ง:

```bash
uv pip install -e ".[torch]"    # base + PyTorch
uv pip install -e ".[llm]"     # base + LLM SDKs
uv pip install -e ".[torch,llm]" # everything
```

## Lockfile (Lockfiles)

lockfile ตรึงทุก dependency (รวมถึง dependency ทางอ้อม) ไว้ที่เวอร์ชันแน่นอน ทำให้รับประกันได้ว่าติดตั้งซ้ำได้ผลเหมือนเดิม ใครก็ตามที่ติดตั้งจาก lockfile จะได้ package ชุดเดียวกันทุกประการ

```bash
# uv generates uv.lock automatically when using uv add
uv add numpy

# pip-tools approach
uv pip compile pyproject.toml -o requirements.lock
uv pip install -r requirements.lock
```

commit lockfile เข้า git เมื่อมีคน clone repo ไป เขาจะติดตั้งจาก lockfile และได้เวอร์ชันที่เหมือนกันทุกตัว

## ข้อผิดพลาดที่พบบ่อย (Common Mistakes)

### 1. ติดตั้งแบบ global

```bash
pip install torch  # BAD: installs to system Python

source .venv/bin/activate
pip install torch  # GOOD: installs to virtual environment
```

ตรวจว่า package ของคุณไปอยู่ที่ไหน:

```bash
which python       # should show .venv/bin/python, not /usr/bin/python
which pip           # should show .venv/bin/pip
```

### 2. ใช้ pip ปนกับ conda

```bash
conda create -n myenv python=3.12
conda activate myenv
conda install pytorch -c pytorch
pip install some-other-package   # BAD: can break conda's dependency tracking
conda install some-other-package # GOOD: let conda manage everything
```

ถ้าจำเป็นต้องใช้ pip ใน conda (บาง package มีแค่บน pip) ให้ติดตั้ง package จาก conda ให้ครบก่อน แล้วค่อยติดตั้ง package จาก pip เป็นลำดับสุดท้าย

### 3. ลืม activate

```bash
python train.py           # uses system Python, missing packages
source .venv/bin/activate
python train.py           # uses project Python, packages found
```

prompt ของ shell ควรแสดงชื่อ environment:

```
(.venv) $ python train.py
```

### 4. commit .venv เข้า git

```bash
echo ".venv/" >> .gitignore
```

virtual environment มีขนาด 200MB-2GB ใช้ได้แค่ในเครื่อง ย้ายข้ามเครื่องไม่ได้ ให้ commit `pyproject.toml` และ lockfile แทน

### 5. เวอร์ชัน CUDA ไม่ตรงกัน

```bash
nvidia-smi                # shows driver CUDA version (e.g., 12.4)
python -c "import torch; print(torch.version.cuda)"  # shows PyTorch CUDA version

# These must be compatible.
# PyTorch CUDA version must be <= driver CUDA version.
```

## นำไปใช้ (Use It)

รันสคริปต์ตั้งค่าเพื่อสร้าง environment สำหรับหลักสูตร:

```bash
bash phases/00-setup-and-tooling/06-python-environments/code/env_setup.sh
```

สคริปต์จะสร้าง `.venv` ที่ root ของ repo พร้อมติดตั้งและตรวจสอบ dependency หลักให้

## แบบฝึกหัด (Exercises)

1. รัน `env_setup.sh` และยืนยันว่าการตรวจทุกข้อผ่าน
2. สร้าง virtual environment ตัวที่สอง ติดตั้ง numpy อีกเวอร์ชันลงไป และยืนยันว่าสอง environment แยกขาดจากกัน
3. เขียน `pyproject.toml` สำหรับโปรเจกต์ที่ต้องใช้ทั้ง PyTorch และ Anthropic SDK
4. จงใจติดตั้ง package แบบ global (โดยไม่ activate venv) สังเกตว่ามันไปอยู่ที่ไหน แล้วถอนการติดตั้ง

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** รัน `bash phases/00-setup-and-tooling/06-python-environments/code/env_setup.sh` จาก root ของ repository อ่าน output ทีละบรรทัด ถ้าการตรวจข้อใดไม่ผ่าน ให้แก้ข้อนั้นข้อเดียวแล้วรันสคริปต์ใหม่ จนไม่มีข้อใดไม่ผ่าน

**แบบฝึกหัดที่ 2.** สร้าง environment ตัวที่สองในโฟลเดอร์ใหม่ด้วย `uv venv` แล้ว activate จากนั้นติดตั้ง numpy เวอร์ชันเก่าโดยระบุเวอร์ชัน เช่น `numpy==1.26.4` รัน `python -c "import numpy; print(numpy.__version__)"` ในแต่ละ environment เวอร์ชันที่ได้ต้องต่างกัน

**แบบฝึกหัดที่ 3.** เริ่มจากตัวอย่างในหัวข้อพื้นฐาน pyproject.toml แล้วใส่ `torch` และ `anthropic` ไว้ใต้ `dependencies` รัน `uv pip install -e .` หรือ `uv sync` ใน environment ใหม่ ไฟล์ถูกต้องเมื่อ import ทั้งสอง package ได้โดยไม่มี error

**แบบฝึกหัดที่ 4.** deactivate ทุก environment รัน `pip install --user <small package>` แล้วรัน `pip show <package>` และอ่านบรรทัด `Location` ถอนการติดตั้งด้วย `pip uninstall <package>` แล้วรัน `pip show` อีกครั้งเพื่อยืนยันว่ามันหายไปแล้ว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| Virtual environment | "venv" | ไดเรกทอรีแยกที่มีตัวแปลภาษา Python และ package ของตัวเอง แยกจาก Python ของระบบ |
| Lockfile | "dependency ที่ตรึงเวอร์ชันไว้" | ไฟล์ที่ระบุทุก package พร้อมเวอร์ชันที่แน่นอน รับประกันว่าติดตั้งได้เหมือนกันทุกเครื่อง |
| pyproject.toml | "setup.py ตัวใหม่" | ไฟล์ตั้งค่าโปรเจกต์ Python มาตรฐาน ใช้แทน setup.py/setup.cfg/requirements.txt |
| Transitive dependency | "dependency ของ dependency" | package B ขึ้นกับ C ถ้าคุณติดตั้ง A ซึ่งขึ้นกับ B แล้ว C คือ transitive dependency ของ A |
| CUDA mismatch | "GPU ของฉันใช้ไม่ได้" | PyTorch ถูกคอมไพล์มาสำหรับ CUDA คนละเวอร์ชันกับที่ driver ของ GPU รองรับ |
