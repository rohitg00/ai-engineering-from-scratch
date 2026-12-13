# Git และการทำงานร่วมกัน (Git & Collaboration)

> Version control ไม่ใช่ทางเลือก ทุกการทดลอง ทุกโมเดล และทุกบทเรียนที่คุณสร้างที่นี่จะถูกติดตามไว้

**Type:** Learn
**Languages:** --
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~30 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ตั้งค่าตัวตนใน git และใช้ขั้นตอนประจำวันคือ add, commit และ push
- สร้างและ merge branch สำหรับการทดลองแยกส่วน โดยไม่ทำให้ main พัง
- เขียน `.gitignore` ที่ไม่รวม model checkpoint และไฟล์ binary ขนาดใหญ่
- ไล่ดูประวัติ commit ด้วย `git log` เพื่อเข้าใจว่าโปรเจกต์พัฒนามาอย่างไร

## ปัญหา (The Problem)

คุณกำลังจะเขียนไฟล์โค้ดหลายร้อยไฟล์ตลอด 20 phase ถ้าไม่มี version control คุณจะทำงานหาย ทำของพังโดยย้อนกลับไม่ได้ และไม่มีทางทำงานร่วมกับคนอื่นได้

Git คือเครื่องมือ GitHub คือที่ที่โค้ดอยู่ บทเรียนนี้สอนเฉพาะสิ่งที่คุณต้องใช้ในหลักสูตรนี้เท่านั้น

## แนวคิด (The Concept)

```mermaid
sequenceDiagram
    participant WD as Working Directory
    participant SA as Staging Area
    participant LR as Local Repo
    participant R as Remote (GitHub)
    WD->>SA: git add
    SA->>LR: git commit
    LR->>R: git push
    R->>LR: git fetch
    LR->>WD: git pull
```

สามเรื่องที่ต้องจำ:
1. บันทึกบ่อย ๆ (`git commit`)
2. push ขึ้น remote (`git push`)
3. แตก branch สำหรับการทดลอง (`git checkout -b experiment`)

```figure
s0-commit-dag
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ตั้งค่า git

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

### ขั้นที่ 2: ขั้นตอนประจำวัน

```bash
git status
git add file.py
git commit -m "Add perceptron implementation"
git push origin main
```

### ขั้นที่ 3: แตก branch สำหรับการทดลอง

```bash
git checkout -b experiment/new-optimizer

# ... make changes, commit ...

git checkout main
git merge experiment/new-optimizer
```

### ขั้นที่ 4: ทำงานกับ repo ของหลักสูตรนี้

คุณ push เข้า repo ของหลักสูตรโดยตรงไม่ได้ เพราะมีแค่ maintainer ที่มีสิทธิ์เขียน ให้ fork บน GitHub ก่อน (ปุ่ม Fork มุมขวาบน) เพื่อให้ `origin` ชี้ไปที่สำเนาของคุณเอง:

```bash
git clone https://github.com/YOUR-USERNAME/ai-engineering-from-scratch.git
cd ai-engineering-from-scratch

git checkout -b my-progress
# work through lessons, commit your code
git push origin my-progress
```

## นำไปใช้ (Use It)

สำหรับหลักสูตรนี้ คุณต้องใช้แค่คำสั่งเหล่านี้:

| คำสั่ง | ใช้เมื่อ |
|---------|------|
| `git clone` | ดึง repo ของหลักสูตรมา |
| `git add` + `git commit` | บันทึกงานของคุณ |
| `git push` | สำรองงานขึ้น GitHub |
| `git checkout -b` | ลองอะไรใหม่โดยไม่ทำให้ main พัง |
| `git log --oneline` | ดูว่าทำอะไรไปแล้วบ้าง |

แค่นั้นเอง หลักสูตรนี้ไม่ต้องใช้ rebase, cherry-pick หรือ submodule

## แบบฝึกหัด (Exercises)

1. fork repo นี้ clone fork ของคุณ สร้าง branch ชื่อ `my-progress` สร้างไฟล์ commit แล้ว push
2. สร้าง `.gitignore` ที่ไม่รวมไฟล์ model checkpoint (`.pt`, `.pth`, `.safetensors`)
3. ดูประวัติ commit ของ repo นี้ด้วย `git log --oneline` แล้วอ่านว่าบทเรียนถูกเพิ่มเข้ามาอย่างไร

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** กด Fork บน GitHub แล้ว `git clone` URL ของ fork ของคุณเอง หลังจาก `git push -u origin my-progress` ให้เปิด fork ของคุณบน GitHub และยืนยันว่ารายการ branch มี `my-progress` พร้อมไฟล์ของคุณ

**แบบฝึกหัดที่ 2.** เพิ่ม pattern หนึ่งบรรทัดต่อหนึ่งนามสกุล เช่น `*.pt` ลงในไฟล์ `.gitignore` ที่ root ของ repository สร้างไฟล์เปล่าของแต่ละนามสกุลแล้วรัน `git status` ต้องไม่มีไฟล์ใดโผล่ในรายการ untracked files

**แบบฝึกหัดที่ 3.** รัน `git log --oneline` แล้วตามด้วย `git log --oneline -- phases/00-setup-and-tooling` เพื่อดูเฉพาะ commit ที่แก้ phase นี้ เลือก commit หนึ่งแล้วรัน `git show --stat <hash>` เพื่อดูว่ามันเพิ่มไฟล์บทเรียนอะไรบ้าง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| Commit | "การเซฟ" | ภาพ snapshot ของทั้งโปรเจกต์ ณ จุดเวลาหนึ่ง |
| Branch | "สำเนาหนึ่งชุด" | pointer ที่ชี้ไปยัง commit และเลื่อนไปข้างหน้าเมื่อคุณทำงาน |
| Merge | "การรวมโค้ด" | การนำการเปลี่ยนแปลงจาก branch หนึ่งไปใส่อีก branch หนึ่ง |
| Remote | "คลาวด์" | สำเนาของ repo ที่โฮสต์ไว้ที่อื่น (GitHub, GitLab) |
