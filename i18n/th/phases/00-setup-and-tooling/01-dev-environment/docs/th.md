# สภาพแวดล้อมการพัฒนา (Dev Environment)

> เครื่องมือกำหนดวิธีคิดของคุณ ตั้งค่าครั้งเดียว และตั้งให้ถูกตั้งแต่แรก

**Type:** Build
**Languages:** Python, Node.js, Rust
**Prerequisites:** None
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ติดตั้ง Python 3.11+, Node.js 20+ และ Rust toolchain ตั้งแต่เริ่มต้น
- ตั้งค่า virtual environment และ package manager เพื่อให้ build ซ้ำได้ผลเหมือนเดิม
- ตรวจว่าเข้าถึง GPU ผ่าน CUDA/MPS ได้ และรันการคำนวณ tensor ทดสอบ
- เข้าใจโครงสร้างสี่ชั้น: ระบบ, package, runtime และไลบรารี AI

## ปัญหา (The Problem)

คุณกำลังจะเรียน AI engineering กว่า 500 บทเรียน ด้วย Python, TypeScript, Rust และ Julia ถ้าสภาพแวดล้อมของคุณมีปัญหา ทุกบทเรียนจะกลายเป็นการต่อสู้กับเครื่องมือแทนที่จะได้เรียนรู้

คนส่วนใหญ่ข้ามขั้นตอนการตั้งค่าสภาพแวดล้อม แล้วก็เสียเวลาหลายชั่วโมงไล่แก้ import error, เวอร์ชันชนกัน และ CUDA driver ที่หายไป เราจะทำขั้นตอนนี้ครั้งเดียวให้ถูกต้อง

## แนวคิด (The Concept)

สภาพแวดล้อมสำหรับ AI engineering มีสี่ชั้น:

```mermaid
graph TD
    A["4. AI/ML Libraries\nPyTorch, JAX, transformers, etc."] --> B["3. Language Runtimes\nPython 3.11+, Node 20+, Rust, Julia"]
    B --> C["2. Package Managers\nuv, pnpm, cargo, juliaup"]
    C --> D["1. System Foundation\nOS, shell, git, editor, GPU drivers"]
```

เราติดตั้งจากล่างขึ้นบน แต่ละชั้นพึ่งพาชั้นที่อยู่ข้างล่าง

```figure
s0-env-stack
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: พื้นฐานของระบบ

ตรวจสอบระบบของคุณและติดตั้งเครื่องมือพื้นฐาน

```bash
# macOS
xcode-select --install
brew install git curl wget

# Ubuntu/Debian
sudo apt update && sudo apt install -y build-essential git curl wget unzip

# Windows (use WSL2)
wsl --install -d Ubuntu-24.04
```

### ขั้นที่ 2: Python ด้วย uv

เราใช้ `uv` เพราะเร็วกว่า pip 10-100 เท่า และจัดการ virtual environment ให้อัตโนมัติ

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh

uv python install 3.12

uv venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows

uv pip install numpy matplotlib jupyter
```

ตรวจสอบ:

```python
import sys
print(f"Python {sys.version}")

import numpy as np
print(f"NumPy {np.__version__}")
a = np.array([1, 2, 3])
print(f"Vector: {a}, dot product with itself: {np.dot(a, a)}")
```

### ขั้นที่ 3: Node.js ด้วย pnpm

สำหรับบทเรียน TypeScript (agent, MCP server, เว็บแอป)

```bash
curl -fsSL https://fnm.vercel.app/install | bash
fnm install 22
fnm use 22

npm install -g pnpm

node -e "console.log('Node', process.version)"
```

ตัวติดตั้ง fnm จะตรวจหา `unzip` ก่อน ถ้าไม่มีจะออกพร้อมข้อความ `Not installing fnm due to missing dependencies.` เพราะบน Linux มันต้องแตกไฟล์ zip ส่วนบน macOS มันติดตั้งผ่าน Homebrew macOS มี `unzip` มาให้แล้ว ส่วน Ubuntu, Debian และ WSL2 ได้มาจากคำสั่ง apt ในขั้นที่ 1 (ถ้าข้ามขั้นนั้นไป ให้รัน `sudo apt install -y unzip`)

**macOS / Apple Silicon (M1/M2/M3/M4):** ถ้าตัวติดตั้งหยุดพร้อมข้อความ `Error: Cannot install under Rosetta 2 in ARM default prefix (/opt/homebrew)` แปลว่า terminal ของคุณรันผ่าน Rosetta 2 (`arch` พิมพ์ `i386`) ในขณะที่ Homebrew เป็น build แบบ arm64 ให้ติดตั้ง fnm โดยบังคับเป็น arm64 แล้วผูกเข้ากับ shell จากนั้นรันคำสั่งข้างบนใหม่ตั้งแต่ `fnm install 22`:

```bash
arch -arm64 brew install fnm
echo 'eval "$(fnm env --use-on-cd)"' >> ~/.zshrc
source ~/.zshrc
```

### ขั้นที่ 4: Rust

สำหรับบทเรียนที่ต้องการประสิทธิภาพสูง (inference, งานระบบ)

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

rustc --version
cargo --version
```

### ขั้นที่ 5: Julia (ไม่บังคับ)

สำหรับบทเรียนที่เน้นคณิตศาสตร์ ซึ่ง Julia ทำได้ดี

```bash
curl -fsSL https://install.julialang.org | sh

julia -e 'println("Julia ", VERSION)'
```

### ขั้นที่ 6: ตั้งค่า GPU (ถ้ามี)

**NVIDIA (Linux / Windows):**

```bash
nvidia-smi

# Install PyTorch with CUDA
uv pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
```

**macOS / Apple Silicon (M1/M2/M3/M4):** Mac ไม่มี CUDA ซึ่งเป็นเรื่องปกติ ไม่ใช่ข้อผิดพลาด **ห้าม**ใส่ `--index-url .../cuXXX` (wheel เหล่านั้นใช้ได้เฉพาะ Linux/Windows จึงติดตั้งไม่สำเร็จ) ให้ติดตั้ง build ธรรมดา ซึ่งมี GPU backend แบบ MPS (Metal) ของ Apple อยู่แล้ว:

```bash
uv pip install torch torchvision torchaudio
```

ตรวจสอบ (ใช้ได้ทุกแพลตฟอร์ม):

```python
import torch
print(f"CUDA available: {torch.cuda.is_available()}")           # False on macOS — expected
print(f"MPS available:  {torch.backends.mps.is_available()}")   # True on Apple Silicon
if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")
```

ไม่มี GPU? ไม่เป็นไร บทเรียนส่วนใหญ่รันบน CPU ได้ สำหรับบทเรียนที่ต้องเทรนหนัก ให้ใช้ Google Colab หรือ GPU บนคลาวด์

### ขั้นที่ 7: ตรวจสอบเส้นทางที่คุณจะเริ่ม

รันทุกคำสั่งในบทเรียนนี้จาก root ของ repository คือไดเรกทอรีที่มี `README.md` และ `phases/`
การตรวจล่วงหน้า (preflight) จะตรวจเฉพาะสิ่งที่จำเป็นสำหรับเริ่มเส้นทางที่เลือก
และข้ามเครื่องมือที่ใช้ในบทหลัง ๆ เป็นค่าเริ่มต้น ผู้เรียนใหม่จึงเห็นคำตอบที่ชัดเจนเพียงข้อเดียว
แทนที่จะเจอคำเตือนเต็มหน้าจอ

เริ่มลำดับบทเรียนสำหรับผู้เริ่มต้นทั้งหมด:

```bash
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route beginner
```

หรือตรวจเฉพาะเส้นทางที่คุณต้องการ:

```bash
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route ml-foundations
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route llm-engineering
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route agents
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route mcp
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route agent-skills
python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route certification
```

เพิ่ม `--show-later` เมื่อต้องการให้ preflight เดียวกันตรวจเครื่องมือและ dependency
ที่ไม่บังคับซึ่งใช้ในบทหลัง ๆ ด้วย เครื่องมือของบทหลังที่ขาดไปจะไม่ขวางเส้นทางที่เลือก

การตรวจที่จำเป็นแต่ละข้อที่ไม่ผ่านจะแสดง path ที่ตรวจพบหรือ import error พร้อมคำสั่งแก้ไขที่ตรงตัว
เส้นทาง Agent Skills และ certification ยังแสดงรายการที่ต้องตรวจในโฮสต์ด้วยตัวเองด้วย
เพราะสคริปต์ Python พิสูจน์ไม่ได้ว่าโฮสต์ AI ค้นพบ skill แล้ว หรือว่าขอบเขต skill ที่คุณเลือกเขียนได้

เมื่อ preflight สำหรับผู้เริ่มต้นผ่าน มันจะพิมพ์บทเรียนแรกที่รันได้ออกมาตรงตัว:

```text
Ready to start Beginner course.
Next: python3 phases/01-math-foundations/01-linear-algebra-intuition/code/vectors.py
```

## นำไปใช้ (Use It)

สภาพแวดล้อมของคุณพร้อมสำหรับเส้นทางที่ตรวจแล้ว ติดตั้งเครื่องมือของบทหลัง ๆ
เมื่อบทเรียนขอให้ติดตั้ง แทนที่จะให้บทเรียนแรกต้องรอทั้งชุด
นี่คือสิ่งที่คุณจะใช้ตลอดหลักสูตร:

| ภาษา | ใช้ใน | Package Manager |
|----------|---------|-----------------|
| Python | Phase 1-12 (ML, DL, NLP, Vision, Audio, LLMs) | uv |
| TypeScript | Phase 13-17 (Tools, Agents, Swarms, Infra) | pnpm |
| Rust | Phase 12, 15-17 (ระบบที่ต้องการประสิทธิภาพสูง) | cargo |
| Julia | Phase 1 (พื้นฐานคณิตศาสตร์) | Pkg |

## ส่งมอบ (Ship It)

บทเรียนนี้ได้สคริปต์ตรวจสอบที่ใครก็รันเพื่อเช็กการตั้งค่าของตัวเองได้

ดู `outputs/prompt-env-check.md` สำหรับ prompt ที่ช่วยให้ผู้ช่วย AI วินิจฉัยปัญหาสภาพแวดล้อม

## แบบฝึกหัด (Exercises)

1. รันสคริปต์ตรวจสอบและแก้ทุกข้อที่ไม่ผ่าน
2. สร้าง Python virtual environment สำหรับหลักสูตรนี้และติดตั้ง PyTorch
3. เขียน "hello world" ทั้งสี่ภาษาแล้วรันทีละภาษา

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** รัน `python3 phases/00-setup-and-tooling/01-dev-environment/code/verify.py --route beginner` จาก root ของ repository แล้วแก้บรรทัดแรกที่ไม่ผ่านก่อนดูบรรทัดถัดไป ถือว่าเสร็จเมื่อรันสคริปต์อีกครั้งแล้ว probe ที่จำเป็นผ่านทุกข้อ

**แบบฝึกหัดที่ 2.** สร้าง environment ด้วย `uv venv` ที่ root ของ repository แล้ว activate จากนั้นติดตั้ง PyTorch ด้วยคำสั่งในขั้นที่ 6 ที่ตรงกับฮาร์ดแวร์ของคุณ รัน `python -c "import torch; print(torch.__version__)"` ภายใน environment ถ้าได้หมายเลขเวอร์ชันแปลว่าติดตั้งสำเร็จ

**แบบฝึกหัดที่ 3.** ใช้ runtime ทั้งสี่จากโครงสร้างในหัวข้อแนวคิด ได้แก่ Python, TypeScript บน Node.js, Rust และ Julia เขียนไฟล์เล็ก ๆ หนึ่งไฟล์ต่อภาษา แล้วรันด้วย `python3`, `npx tsx` (Node.js รันไฟล์ `.ts` โดยตรงไม่ได้), `cargo run` หรือ `rustc` และ `julia` แต่ละครั้งต้องพิมพ์ข้อความของคุณออกมาและจบด้วย exit code 0
