# Docker สำหรับงาน AI (Docker for AI)

> container ทำให้คำว่า "เครื่องผมรันได้นะ" กลายเป็นเรื่องในอดีต

**Type:** Build
**Languages:** Docker
**Prerequisites:** Phase 0, Lessons 01 and 03
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- build Docker image ที่ใช้ GPU ได้ พร้อม CUDA, PyTorch และไลบรารี AI จาก Dockerfile
- mount ไดเรกทอรีของเครื่อง host เป็น volume เพื่อเก็บโมเดล dataset และโค้ดไว้ข้ามการ rebuild container
- ตั้งค่า NVIDIA Container Toolkit เพื่อให้ container มองเห็น GPU
- จัดการแอป AI ที่มีหลาย service (inference server + vector database) ด้วย Docker Compose

## ปัญหา (The Problem)

คุณเทรนโมเดลบนแล็ปท็อปด้วย PyTorch 2.3, CUDA 12.4 และ Python 3.12 เพื่อนร่วมงานของคุณใช้ PyTorch 2.1, CUDA 11.8 และ Python 3.10 โมเดลของคุณพังบนเครื่องของเขา แต่ Dockerfile ของคุณใช้ได้ทั้งสองเครื่อง

โปรเจกต์ AI เป็นฝันร้ายเรื่อง dependency stack ทั่วไปประกอบด้วย Python, PyTorch, CUDA driver, cuDNN, ไลบรารี C ระดับระบบ และ package เฉพาะทางอย่าง flash-attn ที่ต้องใช้ compiler เวอร์ชันตรงเป๊ะ Docker รวมทั้งหมดนี้ไว้ใน image เดียวที่รันได้เหมือนกันทุกที่

## แนวคิด (The Concept)

Docker ห่อโค้ด runtime ไลบรารี และเครื่องมือระบบของคุณไว้ในหน่วยแยกที่เรียกว่า container ให้นึกถึงมันเป็น virtual machine แบบเบา ต่างกันตรงที่มันใช้ kernel ของ OS เครื่อง host ร่วมกันแทนที่จะรัน kernel ของตัวเอง จึงเริ่มทำงานได้ในไม่กี่วินาทีแทนที่จะเป็นหลายนาที

```mermaid
graph TD
    subgraph without["Without Docker"]
        A1["Your machine<br/>Python 3.12<br/>CUDA 12.4<br/>PyTorch 2.3"] -->|crashes| X1["???"]
        A2["Their machine<br/>Python 3.10<br/>CUDA 11.8<br/>PyTorch 2.1"] -->|crashes| X2["???"]
        A3["Server<br/>Python 3.11<br/>CUDA 12.1<br/>PyTorch 2.2"] -->|crashes| X3["???"]
    end

    subgraph with_docker["With Docker — Same image everywhere"]
        B1["Your machine<br/>Python 3.12 | CUDA 12.4<br/>PyTorch 2.3 | Your code"]
        B2["Their machine<br/>Python 3.12 | CUDA 12.4<br/>PyTorch 2.3 | Your code"]
        B3["Server<br/>Python 3.12 | CUDA 12.4<br/>PyTorch 2.3 | Your code"]
    end
```

### ทำไมโปรเจกต์ AI ต้องการ Docker มากกว่างานอื่น

1. **GPU driver เปราะบาง** โค้ดสำหรับ CUDA 12.4 รันบน CUDA 11.8 ไม่ได้ Docker แยก CUDA toolkit ไว้ใน container ขณะที่ใช้ GPU driver ของเครื่อง host ร่วมกันผ่าน NVIDIA Container Toolkit

2. **น้ำหนักโมเดลมีขนาดใหญ่** โมเดล 7B พารามิเตอร์มีขนาด 14 GB ใน fp16 คุณคงไม่อยากดาวน์โหลดใหม่ทุกครั้งที่ rebuild Docker volume ให้คุณ mount ไดเรกทอรีโมเดลจากเครื่อง host ได้

3. **สถาปัตยกรรมหลาย service เป็นเรื่องปกติ** แอป AI จริงไม่ได้มีแค่สคริปต์ Python ตัวเดียว แต่มี inference server, vector database สำหรับ RAG และอาจมี web frontend Docker Compose จัดการทั้งหมดได้ด้วยคำสั่งเดียว

### คำศัพท์หลัก

| คำศัพท์ | ความหมาย |
|------|---------------|
| Image | แม่แบบแบบอ่านอย่างเดียว เปรียบเหมือนสูตรอาหาร build มาจาก Dockerfile |
| Container | ตัวที่กำลังรันอยู่ของ image เปรียบเหมือนครัวที่กำลังทำอาหาร |
| Dockerfile | ชุดคำสั่งสำหรับ build image ทีละ layer |
| Volume | ที่เก็บข้อมูลถาวรที่อยู่รอดแม้ container จะ restart |
| docker-compose | เครื่องมือสำหรับกำหนดแอปที่มีหลาย container ด้วย YAML |

### รูปแบบ container ที่พบบ่อยในงาน AI

```
Dev Container
  Full toolkit. Editor support. Jupyter. Debugging tools.
  Used during development and experimentation.

Training Container
  Minimal. Just the training script and dependencies.
  Runs on GPU clusters. No editor, no Jupyter.

Inference Container
  Optimized for serving. Small image. Fast cold start.
  Runs behind a load balancer in production.
```

```figure
s0-image-layers
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ติดตั้ง Docker

```bash
# macOS
brew install --cask docker
open /Applications/Docker.app

# Ubuntu
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log out and back in for group change to take effect
```

ตรวจสอบ:

```bash
docker --version
docker run hello-world
```

### ขั้นที่ 2: ติดตั้ง NVIDIA Container Toolkit (Linux ที่มี GPU NVIDIA)

ขั้นนี้ทำให้ Docker container เข้าถึง GPU ของคุณได้ ผู้ใช้ macOS และ Windows (WSL2) ข้ามได้ เพราะ Docker Desktop ส่งต่อ GPU ด้วยวิธีอื่นบนแพลตฟอร์มเหล่านั้น

```bash
distribution=$(. /etc/os-release;echo $ID$VERSION_ID)
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
curl -s -L https://nvidia.github.io/libnvidia-container/$distribution/libnvidia-container.list | \
    sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' | \
    sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list

sudo apt-get update
sudo apt-get install -y nvidia-container-toolkit
sudo nvidia-ctk runtime configure --runtime=docker
sudo systemctl restart docker
```

ทดสอบการเข้าถึง GPU ภายใน container:

```bash
docker run --rm --gpus all nvidia/cuda:12.4.1-base-ubuntu22.04 nvidia-smi
```

ถ้าเห็นข้อมูล GPU ของคุณ แปลว่า toolkit ทำงานแล้ว

### ขั้นที่ 3: ทำความเข้าใจ base image

การเลือก base image ที่ถูกต้องช่วยประหยัดเวลา debug ได้หลายชั่วโมง

```
nvidia/cuda:12.4.1-devel-ubuntu22.04
  Full CUDA toolkit. Compilers included.
  Use for: building packages that need nvcc (flash-attn, bitsandbytes)
  Size: ~4 GB

nvidia/cuda:12.4.1-runtime-ubuntu22.04
  CUDA runtime only. No compilers.
  Use for: running pre-built code
  Size: ~1.5 GB

pytorch/pytorch:2.6.0-cuda12.4-cudnn9-runtime
  PyTorch pre-installed on top of CUDA.
  Use for: skipping the PyTorch install step
  Size: ~6 GB

python:3.12-slim
  No CUDA. CPU only.
  Use for: inference on CPU, lightweight tools
  Size: ~150 MB
```

### ขั้นที่ 4: เขียน Dockerfile สำหรับการพัฒนา AI

นี่คือ Dockerfile ใน `code/Dockerfile` ลองไล่อ่านไปทีละส่วน:

```dockerfile
FROM --platform=linux/amd64 nvidia/cuda:12.4.1-devel-ubuntu22.04

ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    software-properties-common \
    git \
    curl \
    build-essential \
    && add-apt-repository -y ppa:deadsnakes/ppa \
    && apt-get update && apt-get install -y --no-install-recommends \
    python3.12 \
    python3.12-venv \
    python3.12-dev \
    && rm -rf /var/lib/apt/lists/*

RUN update-alternatives --install /usr/bin/python python /usr/bin/python3.12 1

RUN curl -sSL https://raw.githubusercontent.com/pypa/get-pip/3b73145063be545b649ad9ca83ea8da5fc915a4f/public/get-pip.py -o /tmp/get-pip.py \
    && echo "a341e1a43e38001c551a1508a73ff23636a11970b61d901d9a1cad2a18f57055  /tmp/get-pip.py" | sha256sum -c - \
    && python /tmp/get-pip.py \
    && rm /tmp/get-pip.py \
    && update-alternatives --install /usr/bin/pip pip /usr/local/bin/pip3.12 1

RUN python -m pip install --no-cache-dir --upgrade pip setuptools wheel

RUN python -m pip install --no-cache-dir \
    torch==2.6.0+cu124 \
    torchvision==0.21.0+cu124 \
    torchaudio==2.6.0+cu124 \
    --index-url https://download.pytorch.org/whl/cu124

RUN python -m pip install --no-cache-dir \
    numpy \
    pandas \
    scikit-learn \
    matplotlib \
    jupyter \
    transformers \
    datasets \
    accelerate \
    safetensors

WORKDIR /workspace

VOLUME ["/workspace", "/models"]

EXPOSE 8888

CMD ["python"]
```

build:

```bash
docker build -t ai-dev -f phases/00-setup-and-tooling/07-docker-for-ai/code/Dockerfile .
```

ครั้งแรกจะใช้เวลาสักพัก (ดาวน์โหลด CUDA base image + PyTorch) การ build ครั้งต่อ ๆ ไปจะใช้ layer ที่ cache ไว้

**macOS / Apple Silicon (M1/M2/M3/M4):** `--platform=linux/amd64` ในบรรทัด `FROM` คือสิ่งที่ทำให้ build สำเร็จบน Mac CUDA base image มีรุ่น arm64 ด้วย และ Docker Desktop จะเลือกรุ่นนั้นให้อัตโนมัติบน Apple Silicon แต่ PyTorch เผยแพร่ wheel `cu124` สำหรับ x86_64 เท่านั้น layer `pip install torch==2.6.0+cu124` จึงล้มเหลวด้วยข้อความ `No matching distribution found for torch==2.6.0+cu124` การระบุ platform จะดึง image แบบ x86_64 มารันผ่านการจำลอง: build ช้าลงและ container ไม่มี GPU (Mac ไม่มี CUDA อยู่แล้ว) บน Mac ให้ตัด `--gpus all` ออกจากคำสั่ง `docker run` ด้านล่าง ถ้าจะทำงานที่ใช้ GPU บน Apple Silicon ให้รันบทเรียนบนเครื่องโดยตรงด้วย build แบบ MPS จากบทที่ 01 และเก็บ image นี้ไว้ใช้กับเครื่อง Linux x86_64 ที่มี GPU NVIDIA

รัน:

```bash
docker run --rm -it --gpus all \
    -v $(pwd):/workspace \
    -v ~/models:/models \
    ai-dev python -c "import torch; print(f'PyTorch {torch.__version__}, CUDA: {torch.cuda.is_available()}')"
```

รัน Jupyter ภายใน container:

```bash
docker run --rm -it --gpus all \
    -v $(pwd):/workspace \
    -v ~/models:/models \
    -p 8888:8888 \
    ai-dev jupyter notebook --ip=0.0.0.0 --port=8888 --no-browser --allow-root
```

### ขั้นที่ 5: mount volume สำหรับข้อมูลและโมเดล

การ mount volume สำคัญมากในงาน AI ถ้าไม่มี โมเดลขนาด 14 GB ที่ดาวน์โหลดมาจะหายไปเมื่อ container หยุด

```bash
# Mount your code
-v $(pwd):/workspace

# Mount a shared models directory
-v ~/models:/models

# Mount datasets
-v ~/datasets:/data
```

ในสคริปต์เทรน ให้โหลดจาก path ที่ mount ไว้:

```python
from transformers import AutoModel

model = AutoModel.from_pretrained("/models/llama-7b")
```

โมเดลอยู่บน filesystem ของเครื่อง host คุณ rebuild container ได้บ่อยเท่าที่ต้องการโดยไม่ต้องดาวน์โหลดใหม่

### ขั้นที่ 6: Docker Compose สำหรับแอป AI หลาย service

แอป RAG จริงต้องมี inference server และ vector database Docker Compose รันทั้งสองได้ด้วยคำสั่งเดียว

ดู `code/docker-compose.yml`:

```yaml
services:
  ai-dev:
    build:
      context: .
      dockerfile: Dockerfile
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
    volumes:
      - ../../../:/workspace
      - ~/models:/models
      - ~/datasets:/data
    ports:
      - "8888:8888"
    stdin_open: true
    tty: true
    command: jupyter notebook --ip=0.0.0.0 --port=8888 --no-browser --allow-root

  qdrant:
    image: qdrant/qdrant:v1.12.5
    ports:
      - "6333:6333"
      - "6334:6334"
    volumes:
      - qdrant_data:/qdrant/storage

volumes:
  qdrant_data:
```

เริ่มทุกอย่าง:

```bash
cd phases/00-setup-and-tooling/07-docker-for-ai/code
docker compose up -d
```

ตอนนี้ container สำหรับพัฒนา AI ของคุณเข้าถึง vector database ได้ที่ `http://qdrant:6333` ผ่านชื่อ service เพราะ Docker Compose สร้าง network ที่ใช้ร่วมกันให้อัตโนมัติ

ทดสอบการเชื่อมต่อจากภายใน container ของ AI:

```python
from qdrant_client import QdrantClient

client = QdrantClient(host="qdrant", port=6333)
print(client.get_collections())
```

หยุดทุกอย่าง:

```bash
docker compose down
```

เพิ่ม `-v` เพื่อลบ volume ของ qdrant ไปด้วย:

```bash
docker compose down -v
```

### ขั้นที่ 7: คำสั่ง Docker ที่มีประโยชน์สำหรับงาน AI

```bash
# List running containers
docker ps

# List all images and their sizes
docker images

# Remove unused images (reclaim disk space)
docker system prune -a

# Check GPU usage inside a running container
docker exec -it <container_id> nvidia-smi

# Copy a file from container to host
docker cp <container_id>:/workspace/results.csv ./results.csv

# View container logs
docker logs -f <container_id>
```

## นำไปใช้ (Use It)

ตอนนี้คุณมีสภาพแวดล้อมการพัฒนา AI ที่สร้างซ้ำได้แล้ว สำหรับส่วนที่เหลือของหลักสูตร:

- ใช้ `docker compose up` เพื่อเริ่ม dev environment และ vector database พร้อมกัน
- mount โค้ด โมเดล และข้อมูลเป็น volume เพื่อไม่ให้อะไรหายระหว่างการ rebuild
- เมื่อบทเรียนต้องการ Python package ใหม่ ให้เพิ่มลงใน Dockerfile แล้ว rebuild
- แชร์ Dockerfile ให้เพื่อนร่วมทีม แล้วเขาจะได้ environment เดียวกันทุกประการ

### ไม่มี GPU?

ลบ flag `--gpus all` และบล็อก deploy ของ NVIDIA ออก container ยังใช้ได้กับบทเรียนที่รันบน CPU PyTorch จะตรวจพบว่าไม่มี CUDA และใช้ CPU แทนโดยอัตโนมัติ

## แบบฝึกหัด (Exercises)

1. build Dockerfile แล้วรัน `python -c "import torch; print(torch.__version__)"` ภายใน container
2. เริ่ม stack ของ docker-compose และยืนยันว่าเข้าถึง Qdrant จาก container ของ AI ได้ที่ `http://qdrant:6333/collections`
3. เพิ่ม `flask` ลงใน Dockerfile rebuild แล้วรัน API server ง่าย ๆ บนพอร์ต 5000 โดยแมปพอร์ตด้วย `-p 5000:5000`
4. วัดขนาด image ด้วย `docker images` ลองเปลี่ยน base image จาก `devel` เป็น `runtime` แล้วเปรียบเทียบขนาด

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** build ด้วยคำสั่ง `docker build -t ai-dev -f phases/00-setup-and-tooling/07-docker-for-ai/code/Dockerfile .` จากบทเรียน แล้วรันการ import ภายใน `docker run --rm ai-dev` บน Mac ให้ตัด `--gpus all` ออกตามที่บทเรียนอธิบาย container ต้องพิมพ์เวอร์ชันที่ขึ้นต้นด้วย `2.6.0`

**แบบฝึกหัดที่ 2.** รัน `docker compose up -d` ในโฟลเดอร์ `code/` แล้วเปิด shell ใน service `ai-dev` ด้วย `docker compose exec ai-dev bash` ข้างในนั้นให้รัน `curl http://qdrant:6333/collections` ถ้าได้ JSON ตอบกลับมา แปลว่าชื่อ service resolve ได้บน network ของ compose

**แบบฝึกหัดที่ 3.** เพิ่มบรรทัด `RUN pip install flask` ลงใน Dockerfile rebuild แล้วเริ่ม server ด้วย `host="0.0.0.0"` เพราะ server ที่ bind กับ localhost ภายใน container จะเข้าถึงจากภายนอกไม่ได้ เปิด `http://localhost:5000` บนเครื่องของคุณเพื่อยืนยันว่าการแมปพอร์ตใช้ได้

**แบบฝึกหัดที่ 4.** รัน `docker images ai-dev` แล้วจดค่าในคอลัมน์ SIZE เปลี่ยน `devel` เป็น `runtime` ในบรรทัด `FROM` build ด้วย tag ใหม่ แล้วเปรียบเทียบขนาดทั้งสอง image แบบ runtime ไม่มี compiler และ header

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| Container | "VM แบบเบา" | โปรเซสที่แยกขาดซึ่งใช้ kernel ของเครื่อง host โดยมี filesystem และ network ของตัวเอง |
| Image layer | "ขั้นตอนที่ cache ไว้" | คำสั่งแต่ละบรรทัดใน Dockerfile สร้าง layer หนึ่งชั้น layer ที่ไม่เปลี่ยนจะถูก cache ไว้ การ rebuild จึงเร็ว |
| NVIDIA Container Toolkit | "GPU ใน Docker" | runtime hook ที่เปิดให้ container ใช้ GPU ของเครื่อง host ผ่าน flag `--gpus` |
| Volume mount | "โฟลเดอร์ที่แชร์กัน" | ไดเรกทอรีบนเครื่อง host ที่แมปเข้าไปใน container การเปลี่ยนแปลงยังอยู่หลัง container หยุด |
| Base image | "จุดเริ่มต้น" | image ใน `FROM` ที่ Dockerfile ของคุณ build ต่อยอด เป็นตัวกำหนดว่ามีอะไรติดตั้งไว้แล้วบ้าง |
