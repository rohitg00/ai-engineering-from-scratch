# ตั้งค่า Editor (Editor Setup)

> editor คือผู้ช่วยนักบินของคุณ ตั้งค่าครั้งเดียวให้มันไม่เกะกะ แล้วมันจะเริ่มช่วยงานคุณจริง ๆ

**Type:** Build
**Languages:** --
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~20 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ติดตั้ง VS Code พร้อม extension ที่จำเป็นสำหรับ Python, Jupyter, linting และ remote SSH
- ตั้งค่า format-on-save, type checking และการเลื่อนดู output ของ notebook สำหรับงาน AI
- ตั้งค่า Remote SSH เพื่อแก้และ debug โค้ดบนเครื่อง GPU ระยะไกลได้เหมือนอยู่ในเครื่องตัวเอง
- ประเมิน editor ทางเลือกอื่น (Cursor, Windsurf, Neovim) และข้อดีข้อเสียสำหรับงาน AI

## ปัญหา (The Problem)

คุณจะใช้เวลาหลายพันชั่วโมงใน editor เขียน Python รัน notebook debug training loop และ SSH เข้าเครื่อง GPU editor ที่ตั้งค่าไม่ดีทำให้ทุก session ติดขัด: ไม่มี autocomplete ไม่มี type hint ไม่เห็น error ในบรรทัด ต้องจัดรูปแบบโค้ดเอง และการใช้ terminal ก็เทอะทะ

การตั้งค่าให้ถูกใช้เวลา 20 นาที ถ้าข้ามไป คุณจะเสีย 20 นาทีทุกวัน

## แนวคิด (The Concept)

editor สำหรับ AI engineering ต้องมีห้าอย่าง:

```mermaid
graph TD
    L5["5. Remote Development<br/>SSH into GPU boxes, cloud VMs"] --> L4
    L4["4. Terminal Integration<br/>Run scripts, debug, monitor GPU"] --> L3
    L3["3. AI-Specific Settings<br/>Auto-format, type checking, rulers"] --> L2
    L2["2. Extensions<br/>Python, Jupyter, Pylance, GitLens"] --> L1
    L1["1. Base Editor<br/>VS Code — free, extensible, universal"]
```

```figure
s0-lsp-roundtrip
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ติดตั้ง VS Code

VS Code คือ editor ที่แนะนำ ฟรี รันได้ทุก OS รองรับ Jupyter notebook อย่างเต็มที่ และมี extension ครอบคลุมทุกอย่างที่ต้องใช้ในงาน AI

ดาวน์โหลดได้จาก [code.visualstudio.com](https://code.visualstudio.com/)

ตรวจสอบจาก terminal:

```bash
code --version
```

ถ้าหา `code` ไม่เจอบน macOS ให้เปิด VS Code กด `Cmd+Shift+P` พิมพ์ "Shell Command" แล้วเลือก "Install 'code' command in PATH"

### ขั้นที่ 2: ติดตั้ง extension ที่จำเป็น

เปิด terminal ใน VS Code (`` Ctrl+` `` ใช้ได้ทุกแพลตฟอร์ม) แล้วติดตั้ง extension ที่สำคัญสำหรับงาน AI:

```bash
code --install-extension ms-python.python
code --install-extension ms-python.vscode-pylance
code --install-extension ms-toolsai.jupyter
code --install-extension eamodio.gitlens
code --install-extension ms-vscode-remote.remote-ssh
code --install-extension ms-python.debugpy
code --install-extension ms-python.black-formatter
code --install-extension charliermarsh.ruff
```

แต่ละตัวทำอะไร:

| Extension | ทำไมต้องใช้ |
|-----------|-----|
| Python | รองรับภาษา ตรวจหา virtual env รันและ debug |
| Pylance | type checking ที่เร็ว autocomplete และ resolve import |
| Jupyter | รัน notebook ใน VS Code พร้อมตัวสำรวจตัวแปร |
| GitLens | ดูว่าใครแก้อะไร พร้อม git blame ในบรรทัด |
| Remote SSH | เปิดโฟลเดอร์บนเครื่อง GPU ระยะไกลได้เหมือนอยู่ในเครื่อง |
| Debugpy | debug Python แบบไล่ทีละขั้น |
| Black Formatter | จัดรูปแบบอัตโนมัติเมื่อบันทึก ให้สไตล์สม่ำเสมอ |
| Ruff | linting ที่เร็ว จับข้อผิดพลาดที่พบบ่อย |

ไฟล์ `code/vscode/extensions.json` ในบทเรียนนี้มีรายการ extension ที่แนะนำทั้งหมด คัดลอกไปไว้ที่ `.vscode/extensions.json` ในโฟลเดอร์โปรเจกต์ แล้ว VS Code จะเสนอให้ติดตั้งเมื่อคุณเปิดโฟลเดอร์นั้น

### ขั้นที่ 3: ตั้งค่า Settings

คัดลอกค่าตั้งจาก `code/vscode/settings.json` ในบทเรียนนี้ หรือตั้งเองผ่าน `Settings > Open Settings (JSON)`

ค่าตั้งหลักสำหรับงาน AI:

```jsonc
{
    "python.analysis.typeCheckingMode": "basic",
    "editor.formatOnSave": true,
    "editor.rulers": [88, 120],
    "notebook.output.scrolling": true,
    "files.autoSave": "afterDelay"
}
```

ทำไมค่าเหล่านี้สำคัญ:

- **Type checking แบบ basic**: จับชนิดของ argument ที่ผิดได้ก่อนรัน ช่วยประหยัดเวลา debug เรื่องรูปร่าง tensor ไม่ตรงกันและพารามิเตอร์ของ API ที่ผิด
- **Format on save**: ไม่ต้องคิดเรื่องจัดรูปแบบอีกเลย Black จัดการให้
- **เส้นไม้บรรทัดที่ 88 และ 120**: Black ตัดบรรทัดที่ 88 ส่วนเส้นที่ 120 บอกว่า docstring และ comment เริ่มยาวเกินไปแล้ว
- **เลื่อนดู output ของ notebook**: training loop พิมพ์ออกมาเป็นพันบรรทัด ถ้าไม่มีการเลื่อน แผง output จะยาวล้นจอ
- **Auto-save**: คุณจะลืมบันทึก แล้วสคริปต์เทรนจะรันโค้ดเก่า auto-save ช่วยป้องกันเรื่องนี้

### ขั้นที่ 4: เชื่อม Terminal

terminal ใน VS Code คือที่ที่คุณรันสคริปต์เทรน ดู GPU และจัดการ environment

ตั้งค่าให้เหมาะสม:

```jsonc
{
    "terminal.integrated.defaultProfile.osx": "zsh",
    "terminal.integrated.defaultProfile.linux": "bash",
    "terminal.integrated.fontSize": 13,
    "terminal.integrated.scrollback": 10000
}
```

คีย์ลัดที่มีประโยชน์:

| การทำงาน | macOS | Linux/Windows |
|--------|-------|---------------|
| เปิด/ปิด terminal | `` Ctrl+` `` | `` Ctrl+` `` |
| terminal ใหม่ | `` Ctrl+Shift+` `` | `` Ctrl+Shift+` `` |
| แบ่ง terminal | `Cmd+\` | `Ctrl+Shift+5` |

การแบ่ง terminal มีประโยชน์มาก: ฝั่งหนึ่งรันสคริปต์ อีกฝั่งดู GPU ด้วย `nvidia-smi -l 1` หรือ `watch -n 1 nvidia-smi`

### ขั้นที่ 5: พัฒนาระยะไกล (SSH เข้าเครื่อง GPU)

นี่คือ extension ที่สำคัญที่สุดสำหรับงาน AI คุณจะเทรนบนเครื่องระยะไกล (VM บนคลาวด์, เซิร์ฟเวอร์ของแล็บ, Lambda, Vast.ai) Remote SSH ให้คุณเปิด filesystem ของเครื่องระยะไกล แก้ไฟล์ รัน terminal และ debug ได้เหมือนทุกอย่างอยู่ในเครื่องตัวเอง

การตั้งค่า:

1. ติดตั้ง extension Remote SSH (ทำไปแล้วในขั้นที่ 2)
2. กด `Ctrl+Shift+P` (หรือ `Cmd+Shift+P`) แล้วพิมพ์ "Remote-SSH: Connect to Host"
3. ใส่ `user@your-gpu-box-ip`
4. VS Code จะติดตั้งส่วน server ของมันบนเครื่องระยะไกลให้อัตโนมัติ

ถ้าต้องการเข้าโดยไม่ใช้รหัสผ่าน ให้ตั้งค่า SSH key:

```bash
ssh-keygen -t ed25519 -C "your-email@example.com"
ssh-copy-id user@your-gpu-box-ip
```

เพิ่ม host ลงใน `~/.ssh/config` เพื่อความสะดวก:

```
Host gpu-box
    HostName 203.0.113.50
    User ubuntu
    IdentityFile ~/.ssh/id_ed25519
    ForwardAgent yes
```

ตอนนี้ `Remote-SSH: Connect to Host > gpu-box` จะเชื่อมต่อได้ทันที

## ทางเลือกอื่น (Alternatives)

### Cursor

[cursor.com](https://cursor.com) คือ VS Code ฉบับ fork ที่มี AI สร้างโค้ดในตัว ใช้ extension และรูปแบบ settings เดียวกัน ถ้าคุณใช้ Cursor ทุกอย่างในบทเรียนนี้ยังใช้ได้ ให้ import `settings.json` และ `extensions.json` ชุดเดียวกัน

### Windsurf

[windsurf.com](https://windsurf.com) คือ VS Code ฉบับ fork อีกตัวที่เน้น AI เป็นหลัก เรื่องเดียวกัน: extension เดียวกัน รูปแบบ settings เดียวกัน และรองรับ Remote SSH เหมือนกัน

### Vim/Neovim

ถ้าคุณใช้ Vim หรือ Neovim อยู่แล้วและทำงานได้คล่อง ก็ใช้ต่อไป การตั้งค่าขั้นต่ำสำหรับงาน Python ด้าน AI:

- **pyright** หรือ **pylsp** สำหรับ type checking (ผ่าน Mason หรือติดตั้งเอง)
- **nvim-lspconfig** สำหรับเชื่อมกับ language server
- **jupyter-vim** หรือ **molten-nvim** สำหรับรันโค้ดแบบ notebook
- **telescope.nvim** สำหรับค้นหาไฟล์และ symbol
- **none-ls.nvim** คู่กับ black และ ruff สำหรับจัดรูปแบบและ linting

ถ้ายังไม่เคยใช้ Vim อย่าเพิ่งเริ่มตอนนี้ เส้นทางการเรียนรู้ของมันจะแย่งเวลากับการเรียน AI engineering ให้ใช้ VS Code

## นำไปใช้ (Use It)

เมื่อตั้งค่าแบบนี้แล้ว งานประจำวันของคุณจะเป็นแบบนี้:

1. เปิดโฟลเดอร์โปรเจกต์ใน VS Code (หรือเชื่อมต่อผ่าน Remote SSH ไปยังเครื่อง GPU)
2. เขียน Python ใน editor พร้อม autocomplete, type hint และ error ในบรรทัด
3. รัน Jupyter notebook ใน editor ด้วย extension Jupyter
4. ใช้ terminal ใน VS Code สำหรับสคริปต์เทรน `uv pip install` และดู GPU
5. ตรวจการเปลี่ยนแปลงด้วย GitLens ก่อน commit

## แบบฝึกหัด (Exercises)

1. ติดตั้ง VS Code และ extension ทั้งหมดที่ระบุในขั้นที่ 2
2. คัดลอก `settings.json` จากบทเรียนนี้ไปไว้ในการตั้งค่า VS Code ของคุณ
3. เปิดไฟล์ Python แล้วยืนยันว่า Pylance แสดง type hint และ Black จัดรูปแบบเมื่อบันทึก
4. ถ้าเข้าถึงเครื่องระยะไกลได้ ให้ตั้งค่า Remote SSH แล้วเปิดโฟลเดอร์บนเครื่องนั้น

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** ติดตั้ง extension จากตารางในขั้นที่ 2 หรือติดตั้งแต่ละ ID ใน `code/vscode/extensions.json` ด้วย `code --install-extension <id>` รัน `code --list-extensions` แล้วเทียบแต่ละ ID กับในไฟล์

**แบบฝึกหัดที่ 2.** เปิด Settings > Open Settings (JSON) แล้วคัดลอกเนื้อหาของ `code/vscode/settings.json` ลงไป ถ้าไฟล์มีค่าตั้งอยู่แล้ว ให้รวม key เข้าด้วยกันและรักษาให้เป็น JSON ที่ถูกต้อง VS Code จะขีดเส้นแดงในไฟล์ที่เสีย

**แบบฝึกหัดที่ 3.** เขียนฟังก์ชันที่มี type annotation แล้ววางเมาส์บนจุดที่เรียกฟังก์ชันนั้น Pylance จะแสดงชนิดที่อนุมานได้ เพิ่มช่องว่างเกินในบรรทัดหนึ่งแล้วบันทึกไฟล์ Black ต้องจัดบรรทัดนั้นใหม่เมื่อบันทึก

**แบบฝึกหัดที่ 4.** เพิ่มเซิร์ฟเวอร์ลงใน `~/.ssh/config` ก่อน และยืนยันว่า `ssh <host>` ใช้ได้ใน terminal จากนั้นใช้คำสั่ง Remote SSH เพื่อเชื่อมต่อ แถบสถานะจะแสดงชื่อ host เมื่อ VS Code รันบนเครื่องระยะไกล

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| LSP | "เครื่องมือ autocomplete" | Language Server Protocol: มาตรฐานที่ให้ editor ดึงข้อมูลชนิด คำแนะนำการเติมคำ และการวินิจฉัย จาก server เฉพาะภาษา |
| Pylance | "ปลั๊กอิน Python" | language server ของ Python จาก Microsoft ที่ใช้ Pyright ทำ type checking และ IntelliSense |
| Remote SSH | "ทำงานบนเซิร์ฟเวอร์" | extension ของ VS Code ที่รัน server ขนาดเล็กบนเครื่องระยะไกลและส่งหน้าจอมาที่ editor ในเครื่องคุณ |
| Format on save | "prettier อัตโนมัติ" | editor รัน formatter (Black, Ruff) ทุกครั้งที่บันทึก สไตล์โค้ดจึงสม่ำเสมอเสมอ |
