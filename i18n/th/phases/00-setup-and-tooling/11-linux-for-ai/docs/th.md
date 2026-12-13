# Linux สำหรับงาน AI (Linux for AI)

> งาน AI ส่วนใหญ่รันบน Linux คุณต้องรู้มากพอที่จะไม่ติดขัด

**Type:** Learn
**Languages:** --
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~30 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ไล่ดู file system ของ Linux และจัดการไฟล์ที่จำเป็นจาก command line
- จัดการสิทธิ์ของไฟล์ด้วย `chmod` และ `chown` เพื่อแก้ error "Permission denied"
- ติดตั้ง package ของระบบด้วย `apt` และเตรียมเครื่อง GPU ใหม่สำหรับงาน AI
- ระบุความต่างระหว่าง macOS กับ Linux ที่มักทำให้นักพัฒนาสะดุดเมื่อทำงานบนเครื่องระยะไกล

## ปัญหา (The Problem)

คุณพัฒนาบน macOS หรือ Windows แต่ทันทีที่ SSH เข้าเครื่อง GPU บนคลาวด์ เช่า instance ของ Lambda หรือเปิดเครื่อง EC2 คุณจะเจอ Ubuntu terminal คือช่องทางเดียวที่มี ไม่มี Finder ไม่มี Explorer ไม่มี GUI ถ้าคุณไล่ดู file system ติดตั้ง package และจัดการโปรเซสจาก command line ไม่เป็น คุณจะเสียเงินค่า GPU ที่ว่างอยู่ ระหว่างนั่ง google ว่า "how to unzip a file in Linux"

นี่คือคู่มือเอาตัวรอด ครอบคลุมเฉพาะสิ่งที่คุณต้องใช้เพื่อทำงาน AI บนเครื่อง Linux ระยะไกล ไม่มีอะไรเกินกว่านั้น

## โครงสร้าง File System (File System Layout)

Linux จัดทุกอย่างไว้ใต้ root เดียวคือ `/` ไม่มี `C:\` หรือ `/Volumes` ไดเรกทอรีที่คุณจะได้แตะจริง ๆ:

```mermaid
graph TD
    root["/"] --> home["home/your-username/<br/>Your files — clone repos, run training"]
    root --> tmp["tmp/<br/>Temporary files, cleared on reboot"]
    root --> usr["usr/<br/>System programs and libraries"]
    root --> etc["etc/<br/>Config files"]
    root --> varlog["var/log/<br/>Logs — check when something breaks"]
    root --> mnt["mnt/ or /media/<br/>External drives and volumes"]
    root --> proc["proc/ and /sys/<br/>Virtual files — kernel and hardware info"]
```

home directory ของคุณคือ `~` หรือ `/home/your-username` เกือบทุกอย่างที่คุณทำเกิดขึ้นที่นี่

## คำสั่งที่จำเป็น (Essential Commands)

นี่คือ 13 คำสั่งที่ครอบคลุมงานส่วนใหญ่ที่คุณจะทำบนเครื่อง GPU ระยะไกล

### การเคลื่อนที่

```bash
pwd                         # Where am I?
ls                          # What's here?
ls -la                      # What's here, including hidden files with details?
cd /path/to/dir             # Go there
cd ~                        # Go home
cd ..                       # Go up one level
```

### ไฟล์และไดเรกทอรี

```bash
mkdir my-project            # Create a directory
mkdir -p a/b/c              # Create nested directories in one shot

cp file.txt backup.txt      # Copy a file
cp -r src/ src-backup/      # Copy a directory (recursive)

mv old.txt new.txt          # Rename a file
mv file.txt /tmp/           # Move a file

rm file.txt                 # Delete a file (no trash, it's gone)
rm -rf my-dir/              # Delete a directory and everything inside
```

`rm -rf` ลบถาวร ย้อนกลับไม่ได้ ตรวจ path ให้ดีอีกครั้งก่อนกด enter

### การอ่านไฟล์

```bash
cat file.txt                # Print entire file
head -20 file.txt           # First 20 lines
tail -20 file.txt           # Last 20 lines
tail -f log.txt             # Follow a log file in real time (Ctrl+C to stop)
less file.txt               # Scroll through a file (q to quit)
```

### การค้นหา

```bash
grep "error" training.log           # Find lines containing "error"
grep -r "learning_rate" .           # Search all files in current directory
grep -i "cuda" config.yaml          # Case-insensitive search

find . -name "*.py"                 # Find all Python files under current dir
find . -name "*.ckpt" -size +1G     # Find checkpoint files larger than 1GB
```

## สิทธิ์ของไฟล์ (Permissions)

ทุกไฟล์ใน Linux มีเจ้าของและ permission bit คุณจะเจอเรื่องนี้เมื่อสคริปต์รันไม่ได้ หรือเขียนลงไดเรกทอรีไม่ได้

```bash
ls -l train.py
# -rwxr-xr-- 1 user group 2048 Mar 19 10:00 train.py
#  ^^^             owner permissions: read, write, execute
#     ^^^          group permissions: read, execute
#        ^^        everyone else: read only
```

วิธีแก้ที่พบบ่อย:

```bash
chmod +x train.sh           # Make a script executable
chmod 755 deploy.sh         # Owner: full, others: read+execute
chmod 644 config.yaml       # Owner: read+write, others: read only

chown user:group file.txt   # Change who owns a file (needs sudo)
```

เมื่อเจอข้อความ "Permission denied" เกือบทุกครั้งเป็นปัญหาเรื่องสิทธิ์ `chmod +x` หรือ `sudo` แก้ได้เกือบทุกกรณี

## การจัดการ Package (Package Management (apt))

Ubuntu ใช้ `apt` นี่คือวิธีติดตั้งซอฟต์แวร์ระดับระบบ

```bash
sudo apt update             # Refresh the package list (always do this first)
sudo apt install -y htop    # Install a package (-y skips confirmation)
sudo apt install -y build-essential  # C compiler, make, etc. Needed by many Python packages
sudo apt install -y tmux    # Terminal multiplexer (keep sessions alive after disconnect)

apt list --installed        # What's installed?
sudo apt remove htop        # Uninstall
```

package ที่มักติดตั้งบนเครื่อง GPU ใหม่:

```bash
sudo apt update && sudo apt install -y \
    build-essential \
    git \
    curl \
    wget \
    tmux \
    htop \
    unzip \
    python3-venv
```

## ผู้ใช้และ sudo (Users and sudo)

ปกติคุณล็อกอินเป็นผู้ใช้ทั่วไป บางงานต้องใช้สิทธิ์ root (ผู้ดูแลระบบ)

```bash
whoami                      # What user am I?
sudo command                # Run a single command as root
sudo su                     # Become root (exit to go back, use sparingly)
```

บน instance ของ GPU บนคลาวด์ ปกติคุณเป็นผู้ใช้คนเดียวและมีสิทธิ์ sudo อยู่แล้ว อย่ารันทุกอย่างเป็น root ใช้ sudo เฉพาะเมื่อจำเป็น

## โปรเซสและ systemd (Processes and systemd)

เมื่อการเทรนค้าง หรือคุณต้องตรวจว่ามีอะไรรันอยู่:

```bash
htop                        # Interactive process viewer (q to quit)
ps aux | grep python        # Find running Python processes
kill 12345                  # Gracefully stop process with PID 12345
kill -9 12345               # Force kill (use when graceful doesn't work)
nvidia-smi                  # GPU processes and memory usage
```

systemd จัดการ service (daemon ที่รันเบื้องหลัง) คุณจะได้ใช้ถ้ารัน inference server:

```bash
sudo systemctl start nginx          # Start a service
sudo systemctl stop nginx           # Stop it
sudo systemctl restart nginx        # Restart it
sudo systemctl status nginx         # Check if it's running
sudo systemctl enable nginx         # Start automatically on boot
```

## พื้นที่ดิสก์ (Disk Space)

เครื่อง GPU มักมีพื้นที่ดิสก์จำกัด โมเดลและ dataset ใช้พื้นที่จนเต็มได้เร็ว

```bash
df -h                       # Disk usage for all mounted drives
df -h /home                 # Disk usage for /home specifically

du -sh *                    # Size of each item in current directory
du -sh ~/.cache             # Size of your cache (pip, huggingface models land here)
du -sh /data/checkpoints/   # Check how big your checkpoints are

# Find the biggest space hogs
du -h --max-depth=1 / 2>/dev/null | sort -hr | head -20
```

วิธีประหยัดพื้นที่ที่พบบ่อย:

```bash
# Clear pip cache
pip cache purge

# Clear apt cache
sudo apt clean

# Remove old checkpoints you don't need
rm -rf checkpoints/epoch_01/ checkpoints/epoch_02/
```

## เครือข่าย (Networking)

คุณจะดาวน์โหลดโมเดล ย้ายไฟล์ และเรียก API จาก command line

```bash
# Download files
wget https://example.com/model.bin                   # Download a file
curl -O https://example.com/data.tar.gz              # Same thing with curl
curl -s https://api.example.com/health | python3 -m json.tool  # Hit an API, pretty-print JSON

# Transfer files between machines
scp model.bin user@remote:/data/                     # Copy file to remote machine
scp user@remote:/data/results.csv .                  # Copy file from remote to local
scp -r user@remote:/data/checkpoints/ ./local-dir/   # Copy directory

# Sync directories (faster than scp for large transfers, resumes on failure)
rsync -avz --progress ./data/ user@remote:/data/
rsync -avz --progress user@remote:/results/ ./results/
```

ใช้ `rsync` แทน `scp` กับไฟล์ขนาดใหญ่ มันส่งเฉพาะไบต์ที่เปลี่ยนไป และรับมือกับการเชื่อมต่อที่หลุดได้

## tmux: ให้ session อยู่รอด (tmux: Keep Sessions Alive)

เมื่อ SSH เข้าเครื่องระยะไกล การปิดแล็ปท็อปจะทำให้การเทรนหยุด tmux ป้องกันเรื่องนี้

```bash
tmux new -s train           # Start a new session named "train"
# ... start your training, then:
# Ctrl+B, then D            # Detach (training keeps running)

tmux ls                     # List sessions
tmux attach -t train        # Reattach to session

# Inside tmux:
# Ctrl+B, then %            # Split pane vertically
# Ctrl+B, then "            # Split pane horizontally
# Ctrl+B, then arrow keys   # Switch between panes
```

รันงานเทรนที่ใช้เวลานานใน tmux เสมอ ทุกครั้ง

## WSL2 สำหรับผู้ใช้ Windows (WSL2 for Windows Users)

ถ้าคุณใช้ Windows, WSL2 ให้สภาพแวดล้อม Linux จริงโดยไม่ต้อง dual-boot

```bash
# In PowerShell (admin)
wsl --install -d Ubuntu-24.04

# After restart, open Ubuntu from Start menu
sudo apt update && sudo apt upgrade -y
```

WSL2 รัน kernel ของ Linux จริง ทุกอย่างในบทเรียนนี้ใช้ได้ข้างใน ไฟล์ Windows ของคุณอยู่ที่ `/mnt/c/Users/YourName/` เมื่อมองจากใน WSL

การส่งต่อ GPU ใช้ได้เมื่อติดตั้ง driver ของ NVIDIA ฝั่ง Windows ให้ติดตั้ง driver NVIDIA สำหรับ Windows (ไม่ใช่ของ Linux) แล้ว CUDA จะใช้ได้ภายใน WSL2

## จุดที่มักสะดุด: จาก macOS มา Linux (Gotchas: macOS to Linux)

สิ่งที่จะทำให้คุณสะดุดถ้าย้ายมาจาก macOS:

| macOS | Linux | หมายเหตุ |
|-------|-------|-------|
| `brew install` | `sudo apt install` | บางครั้งชื่อ package ต่างกัน `brew install htop` กับ `sudo apt install htop` ใช้ได้เหมือนกัน แต่ `brew install readline` กับ `sudo apt install libreadline-dev` ไม่ใช่ชื่อเดียวกัน |
| `open file.txt` | `xdg-open file.txt` | แต่บนเครื่องระยะไกลคุณจะไม่มี GUI ให้ใช้ `cat` หรือ `less` |
| `pbcopy` / `pbpaste` | ไม่มี | การ pipe เข้า/ออก clipboard ใช้ผ่าน SSH ไม่ได้ |
| `~/.zshrc` | `~/.bashrc` | macOS ใช้ zsh เป็นค่าเริ่มต้น เซิร์ฟเวอร์ Linux ส่วนใหญ่ใช้ bash |
| `/opt/homebrew/` | `/usr/bin/`, `/usr/local/bin/` | ไฟล์โปรแกรมอยู่คนละที่ |
| `sed -i '' 's/a/b/' file` | `sed -i 's/a/b/' file` | sed ของ macOS ต้องมีสตริงว่างหลัง `-i` แต่ Linux ไม่ต้อง |
| filesystem ไม่สนตัวพิมพ์เล็ก-ใหญ่ | filesystem สนตัวพิมพ์เล็ก-ใหญ่ | บน Linux `Model.py` กับ `model.py` เป็นคนละไฟล์ |
| ขึ้นบรรทัดใหม่ด้วย `\n` | ขึ้นบรรทัดใหม่ด้วย `\n` | เหมือนกัน แต่ Windows ใช้ `\r\n` ซึ่งทำให้สคริปต์ bash พัง รัน `dos2unix` เพื่อแก้ |

## สรุปคำสั่งฉบับย่อ (Quick Reference Card)

```
Navigation:     pwd, ls, cd, find
Files:          cp, mv, rm, mkdir, cat, head, tail, less
Search:         grep, find
Permissions:    chmod, chown, sudo
Packages:       apt update, apt install
Processes:      htop, ps, kill, nvidia-smi
Services:       systemctl start/stop/restart/status
Disk:           df -h, du -sh
Network:        curl, wget, scp, rsync
Sessions:       tmux new/attach/detach
```

```figure
s0-process-fork
```

## แบบฝึกหัด (Exercises)

1. SSH เข้าเครื่อง Linux เครื่องไหนก็ได้ (หรือเปิด WSL2) แล้วไปที่ home directory สร้างโฟลเดอร์โปรเจกต์ สร้างไฟล์เปล่าสามไฟล์ข้างในด้วย `touch` แล้วแสดงรายการด้วย `ls -la`
2. ติดตั้ง `htop` ด้วย apt รันมัน แล้วหาว่าโปรเซสไหนใช้หน่วยความจำมากที่สุด
3. เริ่ม session ของ tmux รัน `sleep 300` ข้างใน detach แสดงรายการ session แล้ว reattach
4. ใช้ `df -h` ตรวจพื้นที่ดิสก์ที่เหลือ แล้วใช้ `du -sh ~/.cache/*` หาว่าอะไรใช้พื้นที่ใน cache ของคุณ
5. ย้ายไฟล์จากเครื่องในไปเครื่องระยะไกลด้วย `scp` แล้วย้ายแบบเดียวกันด้วย `rsync` และเปรียบเทียบประสบการณ์

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** ใช้ `cd ~`, `mkdir` และ `cd` เข้าโฟลเดอร์ใหม่ แล้วรัน `touch` ตามด้วยชื่อไฟล์สามชื่อ ใน output ของ `ls -la` ให้ตรวจว่าทั้งสามไฟล์มีขนาด 0 และเจ้าของเป็นชื่อผู้ใช้ของคุณ

**แบบฝึกหัดที่ 2.** ติดตั้งด้วย `sudo apt install -y htop` เปิดมัน แล้วกด `F6` (หรือคลิกชื่อคอลัมน์) เพื่อเรียงตาม `MEM%` โปรเซสที่อยู่บนสุดของรายการคือตัวที่ใช้หน่วยความจำมากที่สุด

**แบบฝึกหัดที่ 3.** ใช้ `tmux new -s train` จากบทเรียน รัน `sleep 300` แล้ว detach ด้วย `Ctrl+B` ตามด้วย `d` รัน `tmux ls` เพื่อดู session แล้ว `tmux attach -t train` คำสั่ง `sleep` ต้องยังรันอยู่

**แบบฝึกหัดที่ 4.** รัน `df -h` แล้วอ่านคอลัมน์ `Avail` ของ file system ที่เก็บ home folder ของคุณ จากนั้นรัน `du -sh ~/.cache/* | sort -h` เพื่อให้โฟลเดอร์ที่ใหญ่ที่สุดอยู่บรรทัดสุดท้าย

**แบบฝึกหัดที่ 5.** คัดลอกไฟล์ด้วย `scp file.txt user@host:~/` แล้วรัน `rsync -avP file.txt user@host:~/` กับไฟล์เดียวกัน รันคำสั่ง `rsync` ซ้ำอีกครั้ง: มันแทบไม่ส่งอะไรเลย เพราะไฟล์ฝั่งปลายทางไม่ได้เปลี่ยน
