# Terminal และ Shell (Terminal & Shell)

> terminal คือบ้านของ AI engineer ทำตัวให้คุ้นเคยกับที่นี่

**Type:** Learn
**Languages:** --
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~35 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ใช้ pipe, redirect และ `grep` เพื่อกรองและประมวลผล log การเทรนจาก command line
- สร้าง session ของ tmux ที่คงอยู่ได้และมีหลาย pane สำหรับเทรนไปพร้อมกับดู GPU
- ดูทรัพยากรของระบบและ GPU ด้วย `htop`, `nvtop` และ `nvidia-smi`
- ย้ายไฟล์ระหว่างเครื่องในและเครื่องระยะไกลด้วย SSH, `scp` และ `rsync`

## ปัญหา (The Problem)

คุณจะใช้เวลาใน terminal มากกว่าใน editor ไหน ๆ ทั้งรันการเทรน ดู GPU ตาม log เชื่อม SSH ระยะไกล และจัดการ environment ทุกขั้นตอนของงาน AI ต้องผ่าน shell ถ้าคุณช้าตรงนี้ คุณก็ช้าทุกที่

บทเรียนนี้สอนทักษะ terminal ที่สำคัญสำหรับงาน AI ไม่มีประวัติของ Unix ไม่เจาะลึกการเขียนสคริปต์ Bash มีแค่สิ่งที่คุณต้องใช้

## แนวคิด (The Concept)

```mermaid
graph TD
    subgraph tmux["tmux session: training"]
        subgraph top["Top row"]
            P1["Pane 1: Training run<br/>python train.py<br/>Epoch 12/100 ..."]
            P2["Pane 2: GPU monitor<br/>watch -n1 nvidia-smi<br/>GPU: 78% | Mem: 14/24G"]
        end
        P3["Pane 3: Logs + experiments<br/>tail -f logs/train.log | grep loss"]
    end
```

สามงานรันพร้อมกันใน terminal เดียว คุณ detach ออกไป กลับบ้าน SSH กลับเข้ามา แล้ว reattach ได้ การเทรนยังรันต่อไป

```figure
s0-shell-pipeline
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: รู้จัก shell ของคุณ

ตรวจว่าคุณใช้ shell อะไรอยู่:

```bash
echo $SHELL
```

ระบบส่วนใหญ่ใช้ `bash` หรือ `zsh` ใช้ได้ดีทั้งคู่ คำสั่งในหลักสูตรนี้ใช้ได้กับทั้งสองตัว

สิ่งสำคัญที่ควรรู้:

```bash
# Move around
cd ~/projects/ai-engineering-from-scratch
pwd
ls -la

# History search (most useful shortcut you'll learn)
# Ctrl+R then type part of a previous command
# Press Ctrl+R again to cycle through matches

# Clear terminal
clear   # or Ctrl+L

# Cancel a running command
# Ctrl+C

# Suspend a running command (resume with fg)
# Ctrl+Z
```

### ขั้นที่ 2: Pipe และ redirect

pipe เชื่อมคำสั่งเข้าด้วยกัน นี่คือวิธีที่คุณประมวลผล log กรอง output และต่อเครื่องมือเป็นทอด ๆ คุณจะใช้มันตลอดเวลา

```bash
# Count how many times "loss" appears in a log
cat train.log | grep "loss" | wc -l

# Extract just the loss values from training output
grep "loss:" train.log | awk '{print $NF}' > losses.txt

# Watch a log file update in real time, filtering for errors
tail -f train.log | grep --line-buffered "ERROR"

# Sort experiments by final accuracy
grep "final_accuracy" results/*.log | sort -t= -k2 -n -r

# Redirect stdout and stderr to separate files
python train.py > output.log 2> errors.log

# Redirect both to the same file
python train.py > train_full.log 2>&1
```

redirect สี่แบบและ pipe ที่คุณต้องใช้:

| สัญลักษณ์ | ทำอะไร |
|--------|-------------|
| `>` | เขียน stdout ลงไฟล์ (เขียนทับ) |
| `>>` | ต่อท้าย stdout ลงไฟล์ |
| `2>` | เขียน stderr ลงไฟล์ |
| `2>&1` | ส่ง stderr ไปที่เดียวกับ stdout |
| `\|` | ส่ง stdout ของคำสั่งหนึ่งไปเป็น stdin ของคำสั่งถัดไป |

### ขั้นที่ 3: โปรเซสเบื้องหลัง

การเทรนใช้เวลาหลายชั่วโมง คุณคงไม่อยากเปิด terminal ค้างไว้ตลอด

```bash
# Run in background (output still goes to terminal)
python train.py &

# Run in background, immune to hangup (closing terminal won't kill it)
nohup python train.py > train.log 2>&1 &

# Check what's running in background
jobs
ps aux | grep train.py

# Bring a background job to foreground
fg %1

# Kill a background process
kill %1
# or find its PID and kill that
kill $(pgrep -f "train.py")
```

ความต่างระหว่าง `&`, `nohup` และ `screen`/`tmux`:

| วิธี | อยู่รอดเมื่อปิด terminal? | reattach ได้? |
|--------|-------------------------|---------------|
| `command &` | ไม่ | ไม่ |
| `nohup command &` | ได้ | ไม่ (ดูจากไฟล์ log) |
| `screen` / `tmux` | ได้ | ได้ |

งานใดที่ยาวกว่าไม่กี่นาที ให้ใช้ tmux

### ขั้นที่ 4: tmux

tmux ให้คุณสร้าง session ของ terminal ที่คงอยู่ได้และมีหลาย pane นี่คือเครื่องมือที่มีประโยชน์ที่สุดเพียงตัวเดียวสำหรับจัดการการเทรน

```bash
# Install
# macOS
brew install tmux
# Ubuntu
sudo apt install tmux

# Start a named session
tmux new -s training

# Split horizontally
# Ctrl+B then "

# Split vertically
# Ctrl+B then %

# Navigate between panes
# Ctrl+B then arrow keys

# Detach (session keeps running)
# Ctrl+B then d

# Reattach
tmux attach -t training

# List sessions
tmux ls

# Kill a session
tmux kill-session -t training
```

session ทั่วไปของงาน AI:

```bash
tmux new -s train

# Pane 1: start training
python train.py --epochs 100 --lr 1e-4

# Ctrl+B, " to split, then run GPU monitor
watch -n1 nvidia-smi

# Ctrl+B, % to split vertically, tail the logs
tail -f logs/experiment.log

# Now detach with Ctrl+B, d
# SSH out, go get coffee, come back
# tmux attach -t train
```

### ขั้นที่ 5: ดูทรัพยากรด้วย htop และ nvtop

```bash
# System processes (better than top)
htop

# GPU processes (if you have NVIDIA GPU)
# Install: sudo apt install nvtop (Ubuntu) or brew install nvtop (macOS)
nvtop

# Quick GPU check without nvtop
nvidia-smi

# Watch GPU usage update every second
watch -n1 nvidia-smi

# See which processes are using the GPU
nvidia-smi --query-compute-apps=pid,name,used_memory --format=csv
```

คีย์ของ `htop` ที่คุณจะได้ใช้:
- `F6` หรือ `>` เพื่อเรียงตามคอลัมน์ (เรียงตามหน่วยความจำเพื่อหาหน่วยความจำรั่ว)
- `F5` เพื่อสลับมุมมองแบบต้นไม้ (ดูโปรเซสลูก)
- `F9` เพื่อ kill โปรเซส
- `/` เพื่อค้นหาชื่อโปรเซส

### ขั้นที่ 6: SSH เข้าเครื่อง GPU ระยะไกล

เมื่อเช่า GPU บนคลาวด์ (Lambda, RunPod, Vast.ai) คุณจะเชื่อมต่อผ่าน SSH

```bash
# Basic connection
ssh user@gpu-box-ip

# With a specific key
ssh -i ~/.ssh/my_gpu_key user@gpu-box-ip

# Copy files to remote
scp model.pt user@gpu-box-ip:~/models/

# Copy files from remote
scp user@gpu-box-ip:~/results/metrics.json ./

# Sync a whole directory (faster for many files)
rsync -avz ./data/ user@gpu-box-ip:~/data/

# Port forward (access remote Jupyter/TensorBoard locally)
ssh -L 8888:localhost:8888 user@gpu-box-ip
# Now open localhost:8888 in your browser

# SSH config for convenience
# Add to ~/.ssh/config:
# Host gpu
#     HostName 192.168.1.100
#     User ubuntu
#     IdentityFile ~/.ssh/gpu_key
#
# Then just:
# ssh gpu
```

### ขั้นที่ 7: alias ที่มีประโยชน์สำหรับงาน AI

เพิ่มบรรทัดนี้ลงใน `~/.bashrc` หรือ `~/.zshrc`:

```bash
source phases/00-setup-and-tooling/10-terminal-and-shell/code/shell_aliases.sh
```

หรือคัดลอกเฉพาะตัวที่ต้องการ alias หลัก ๆ:

```bash
# GPU status at a glance
alias gpu='nvidia-smi --query-gpu=index,name,utilization.gpu,memory.used,memory.total,temperature.gpu --format=csv,noheader'

# Kill all Python training processes
alias killtraining='pkill -f "python.*train"'

# Quick virtual environment activate
alias ae='source .venv/bin/activate'

# Watch training loss
alias watchloss='tail -f logs/*.log | grep --line-buffered "loss"'
```

ดูชุดเต็มได้ที่ `code/shell_aliases.sh`

### ขั้นที่ 8: รูปแบบการใช้ terminal ที่พบบ่อยในงาน AI

รูปแบบเหล่านี้เจอซ้ำ ๆ ในการทำงานจริง:

```bash
# Run training, log everything, notify when done
python train.py 2>&1 | tee train.log; echo "DONE" | mail -s "Training complete" you@email.com

# Compare two experiment logs side by side
diff <(grep "accuracy" exp1.log) <(grep "accuracy" exp2.log)

# Find the largest model files (clean up disk space)
find . -name "*.pt" -o -name "*.safetensors" | xargs du -h | sort -rh | head -20

# Download a model from Hugging Face
wget https://huggingface.co/model/resolve/main/model.safetensors

# Untar a dataset
tar xzf dataset.tar.gz -C ./data/

# Count lines in all Python files (see how big your project is)
find . -name "*.py" | xargs wc -l | tail -1

# Check disk space (training data fills disks fast)
df -h
du -sh ./data/*

# Environment variable check before training
env | grep -i cuda
env | grep -i torch
```

## นำไปใช้ (Use It)

นี่คือช่วงที่เครื่องมือแต่ละตัวจะได้ใช้ในหลักสูตรนี้:

| เครื่องมือ | ใช้เมื่อ |
|------|----------------|
| tmux | ทุกครั้งที่เทรน (Phase 3 ขึ้นไป) |
| `tail -f` + `grep` | ดู log การเทรน |
| `nohup` / `&` | งานเบื้องหลังสั้น ๆ |
| `htop` / `nvtop` | debug การเทรนที่ช้า, error OOM |
| SSH + `rsync` | ทำงานบน GPU บนคลาวด์ |
| Pipe + redirect | ประมวลผลผลการทดลอง |
| Alias | ประหยัดเวลากับคำสั่งที่พิมพ์ซ้ำ ๆ |

## แบบฝึกหัด (Exercises)

1. ติดตั้ง tmux สร้าง session ที่มีสาม pane แล้วรัน `htop` ใน pane หนึ่ง `watch -n1 date` ในอีก pane และสคริปต์ Python ใน pane ที่สาม จากนั้น detach แล้ว reattach
2. เพิ่ม alias จาก `code/shell_aliases.sh` ลงในไฟล์ตั้งค่า shell แล้วโหลดใหม่ด้วย `source ~/.zshrc` (หรือ `~/.bashrc`)
3. สร้าง log การเทรนปลอมด้วย `for i in $(seq 1 100); do echo "epoch $i loss: $(echo "scale=4; 1/$i" | bc)"; sleep 0.1; done > fake_train.log` แล้วใช้ `grep`, `tail` และ `awk` ดึงเฉพาะค่า loss ออกมา
4. ตั้งค่า SSH config สำหรับเซิร์ฟเวอร์ที่คุณเข้าถึงได้ (หรือใช้ `localhost` เพื่อฝึกไวยากรณ์)

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** เริ่มด้วย `tmux new -s practice` แล้วแบ่ง pane ด้วย prefix `Ctrl+B` ตามด้วย `"` และ `%` ย้ายระหว่าง pane ด้วย `Ctrl+B` และปุ่มลูกศร detach ด้วย `Ctrl+B` แล้ว `d` รัน `tmux ls` และ attach กลับด้วย `tmux attach -t practice` โปรแกรมทั้งสามต้องยังรันอยู่

**แบบฝึกหัดที่ 2.** คัดลอกบรรทัดจาก `code/shell_aliases.sh` ไปต่อท้าย `~/.zshrc` หรือ `~/.bashrc` แล้วรัน `source` กับไฟล์นั้น รัน `alias` หรือ `type <name>` กับ alias ใหม่ตัวใดตัวหนึ่งเพื่อยืนยันว่า shell รู้จักมันแล้ว

**แบบฝึกหัดที่ 3.** รัน `tail -5 fake_train.log` ก่อนเพื่อดูรูปแบบของบรรทัด แล้วกรองด้วย `grep loss` และพิมพ์เฉพาะ field สุดท้ายด้วย `awk '{print $NF}'` output ต้องเป็นตัวเลข 100 ตัวที่ค่อย ๆ ลดลง

**แบบฝึกหัดที่ 4.** คัดลอกบล็อก `Host gpu` จากบทเรียนไปไว้ใน `~/.ssh/config` แล้วเปลี่ยน `HostName` และ `User` เป็นของเซิร์ฟเวอร์คุณ หรือเป็น `localhost` และชื่อผู้ใช้ของคุณ รัน `ssh -G gpu` เพื่อพิมพ์ค่าที่ SSH จะใช้ ถ้าคุณมีเซิร์ฟเวอร์ SSH ที่เข้าถึงได้และรับ key ของคุณ ให้รัน `ssh gpu` เพื่อเชื่อมต่อ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| Shell | "terminal" | โปรแกรมที่แปลความหมายคำสั่งของคุณ (bash, zsh, fish) |
| tmux | "Terminal multiplexer" | โปรแกรมที่ให้คุณรันหลาย session ของ terminal ในหน้าต่างเดียว และ detach/reattach ได้ |
| Pipe | "ขีดตั้ง" | ตัวดำเนินการ `\|` ที่ส่ง output ของคำสั่งหนึ่งไปเป็น input ของอีกคำสั่ง |
| PID | "Process ID" | หมายเลขเฉพาะที่กำหนดให้กับทุกโปรเซสที่รันอยู่ ใช้ติดตามหรือ kill โปรเซสนั้น |
| nohup | "No hangup" | รันคำสั่งให้ไม่ได้รับผลจากสัญญาณ hangup การปิด terminal จึงไม่ทำให้มันหยุด |
| SSH | "การเชื่อมต่อเซิร์ฟเวอร์" | Secure Shell โปรโตคอลที่เข้ารหัสสำหรับรันคำสั่งบนเครื่องระยะไกล |
