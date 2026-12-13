# Capstone 16 — เอเจนต์อัตโนมัติ Issue-to-PR บน GitHub (Capstone 16 — GitHub Issue-to-PR Autonomous Agent)

> ติด label ที่ issue แล้วได้ PR กลับมา นี่คือรูปแบบผลิตภัณฑ์ของ autonomous coding agent ในปี 2026: รันเอเจนต์ใน cloud sandbox ตรวจว่าเทสผ่าน แล้วโพสต์ PR ที่พร้อมให้รีวิว พร้อมเหตุผลประกอบ AWS Remote SWE Agents, Cursor Background Agents, OpenAI Codex cloud และ Google Jules ต่างก็มีฟีเจอร์นี้ ส่วนที่ยากจริงคือการสร้าง build environment ของ repo ขึ้นมาใหม่โดยอัตโนมัติ การป้องกันไม่ให้ credential รั่วไหล การบังคับใช้งบประมาณต่อ repo และการทำให้เอเจนต์ force-push ไม่ได้ Capstone นี้สร้างเวอร์ชัน self-hosted และเทียบต้นทุนกับอัตราผ่านของบริการ hosted อื่น ๆ

**Type:** Capstone
**Languages:** Python (agent), TypeScript (GitHub App, agent scaffold), YAML (Actions)
**Prerequisites:** Phase 11 (LLM engineering), Phase 13 (tools), Phase 14 (agents), Phase 15 (autonomous), Phase 17 (infrastructure)
**เฟสที่ใช้:** P11 · P13 · P14 · P15 · P17
**Time:** 30 hours

## โจทย์ (Problem)

async cloud coding agent เป็นผลิตภัณฑ์คนละหมวดกับ coding agent แบบโต้ตอบ (capstone 01) UX คือ label บน GitHub คุณติด label ให้ issue `@agent fix this` จากนั้น worker จะถูกสร้างขึ้นใน cloud sandbox คัดลอก repo รันเทส แก้ไขไฟล์ ตรวจสอบ แล้วเปิด PR พร้อมเหตุผลของเอเจนต์ในเนื้อหา PR ไม่มี interactive loop และไม่มี terminal AWS Remote SWE Agents, Cursor Background Agents, OpenAI Codex cloud, Google Jules และ Factory Droids ล้วนไปในทิศทางเดียวกัน

ความท้าทายด้านวิศวกรรมมีรูปธรรมชัดเจน ได้แก่ การสร้างสภาพแวดล้อมของ repo ขึ้นมาใหม่ (เอเจนต์ต้อง build repo ตั้งแต่ศูนย์โดยไม่มี dev image ที่ cache ไว้) เทสที่ไม่เสถียร (ต้องรันซ้ำหรือแยกออกมา) การจำกัดขอบเขต credential (GitHub App ที่มี fine-grained permission น้อยที่สุด) การควบคุมงบประมาณต่อ repo ต่อวัน และนโยบายห้าม force-push Capstone นี้วัดอัตราผ่าน ต้นทุน และความปลอดภัย เทียบกับบริการ hosted อื่น ๆ

## แนวคิด (Concept)

ตัวกระตุ้นคือ GitHub webhook (issue label หรือ PR comment) dispatcher จะเข้าคิวงานไปยัง ECS Fargate หรือ Lambda worker จะดึง repo เข้าไปใน Daytona หรือ E2B sandbox โดยใช้ Dockerfile ทั่วไปที่อนุมานจาก repo (ภาษาและ framework) เอเจนต์รัน loop ของ mini-swe-agent หรือ SWE-agent v2 บน Claude Opus 4.7 หรือ GPT-5.4-Codex และทำซ้ำไปเรื่อย ๆ คือ อ่านโค้ด เสนอการแก้ไข ใช้ patch และรันเทส

การตรวจสอบคือขั้นตอนที่คุมการเปิด PR CI เต็มรูปแบบต้องผ่านใน sandbox ก่อน PR จะเปิดได้ มีการคำนวณ coverage delta ถ้าค่าติดลบเกินเกณฑ์ที่กำหนด PR จะเปิดแต่จะถูกติด label `needs-review` เอเจนต์โพสต์เหตุผลเป็นคำอธิบายของ PR พร้อม `@agent` ที่ผู้รีวิวสามารถ ping เพื่อถามต่อได้

ความปลอดภัยถูกกำหนดขอบเขตผ่าน GitHub สองส่วนที่ต่างกัน App ให้ installation token อายุสั้นที่มี `workflows: read` และสิทธิ์แคบเฉพาะ contents/PR ของ repo ส่วน branch protection (ไม่ใช่ app permission) เป็นตัวบังคับ "ห้ามเขียนตรงเข้า `main`" และ "ห้าม force-push" โดยไม่เคยเพิ่ม app เข้าไปใน bypass list การจำกัดการอ่านแบบ read-only ตาม path ไปยัง `.github/workflows` ไม่ใช่ primitive จริงของ GitHub App ดังนั้น allow-list ของการแก้ไขไฟล์ของเอเจนต์ต้องถูกบังคับใช้ที่ worker งบประมาณต่อ repo ต่อวันถูกบังคับใช้ที่ dispatcher (เช่น PR สูงสุด 5 รายการต่อ repo ต่อวัน และ $20 ต่อ PR)

## สถาปัตยกรรม (Architecture)

```
GitHub issue labeled `@agent fix` or PR comment
            |
            v
    GitHub App webhook -> AWS Lambda dispatcher
            |
            v
    ECS Fargate task (or GitHub Actions self-hosted runner)
       - pull repo
       - infer Dockerfile (language, package manager)
       - Daytona / E2B sandbox with target runtime
       - clone -> git worktree -> agent branch
            |
            v
    mini-swe-agent / SWE-agent v2 loop
       Claude Opus 4.7 or GPT-5.4-Codex
       tools: ripgrep, tree-sitter, read/edit, run_tests, git
            |
            v
    verify CI passes in-sandbox + coverage delta check
            |
            v (verified)
    git push + open PR via GitHub App
       PR body = rationale + diff summary + trace URL
       label: needs-review
            |
            v
    operator reviews; can @-mention agent for follow-ups
```

## สแตก (Stack)

- Trigger: GitHub App ที่มี fine-grained token; webhook receiver ผ่าน Lambda หรือ Fly.io
- Worker: ECS Fargate task (หรือ GitHub Actions self-hosted runner)
- Sandbox: Daytona devcontainer หรือ E2B sandbox ต่อหนึ่ง task
- Agent loop: mini-swe-agent เป็นพื้นฐาน หรือ SWE-agent v2 บน Claude Opus 4.7 / GPT-5.4-Codex
- Retrieval: tree-sitter repo-map + ripgrep
- Verification: CI เต็มรูปแบบใน sandbox + coverage delta gate
- Observability: Langfuse พร้อม trace archive ต่อ PR ที่ลิงก์จากเนื้อหา PR
- Budget: เพดานดอลลาร์ต่อ repo ต่อวัน; จำนวน PR สูงสุดต่อ repo ต่อวัน

```figure
cf-issue-to-pr
```

## ลงมือสร้าง (Build It)

1. **GitHub App** installation token แบบ fine-grained: issues read+write, pull_requests write, contents read+write, workflows read Branch protection (เป็นพื้นผิวเดียวที่ทำได้) บังคับ "ห้าม push ตรงเข้า `main`" และ "ห้าม force-push" โดย app ไม่อยู่ใน bypass list worker บังคับ "ห้ามเขียนภายใต้ `.github/workflows`" ด้วยการตรวจ allow-list กับ diff ที่เสนอ เพราะ permission ของ GitHub App ไม่ได้กำหนดขอบเขตตาม path

2. **Webhook receiver** Lambda function รับ webhook จาก issue label / PR comment กรองตาม label `@agent fix this` แล้วเข้าคิวไปยัง SQS

3. **Dispatcher** ดึง task จาก SQS บังคับใช้งบประมาณต่อ repo ต่อวัน แล้วสร้าง ECS Fargate task พร้อม repo URL, เนื้อหา issue และ Daytona sandbox ใหม่

4. **Environment inference** ตรวจจับภาษา (Python, Node, Go, Rust) และ package manager (uv, pnpm, go mod, cargo) สร้าง Dockerfile ขึ้นทันทีหากยังไม่มี

5. **Agent loop** mini-swe-agent หรือ SWE-agent v2 กับ Claude Opus 4.7 เครื่องมือ: ripgrep, tree-sitter repo-map, read_file, edit_file, run_tests, git ขีดจำกัดตายตัว: ต้นทุน $20, wall-clock 30 นาที, 30 turn ของเอเจนต์

6. **Verification** หลัง loop จบ ให้รันเทสชุดเต็มใน sandbox คำนวณ coverage delta ด้วย jacoco / coverage.py ถ้า CI ไม่ผ่าน ให้หยุดและไม่เปิด PR ถ้า coverage ลดลงเกิน 2% ให้เปิด PR พร้อม label `needs-review`

7. **PR posting** push branch ของเอเจนต์ เปิด PR ผ่าน GitHub API พร้อม title, เหตุผล, สรุป diff, trace URL, ต้นทุน และจำนวน turn

8. **Credential hygiene** worker รันด้วย installation token ของ GitHub App ที่มีอายุสั้น log ถูกลบ secret ออกก่อนจัดเก็บ

9. **Eval** issue ภายในที่เตรียมไว้ 30 รายการ มีความยากต่างกัน วัดอัตราผ่าน คุณภาพ PR (ขนาด diff, style, coverage) ต้นทุน และ latency เทียบกับ Cursor Background Agents และ AWS Remote SWE Agents บน issue ชุดเดียวกัน

## ลงมือใช้งาน (Use It)

```
# on github.com
  - user labels issue #842 with `@agent fix this`
  - PR #1903 appears 14 minutes later
  - body:
    > Fixed NPE in widget.dedupe() caused by null comparator entry.
    > Added regression test widget_test.go::TestDedupeNullComparator.
    > Coverage delta: +0.12%
    > Turns: 7  Cost: $1.80  Trace: langfuse:...
    > Label: needs-review
```

## ส่งมอบ (Ship It)

`outputs/skill-issue-to-pr.md` คือผลงานที่ต้องส่ง GitHub App + async cloud worker ที่เปลี่ยน issue ที่ถูก label ให้เป็น PR ที่พร้อมรีวิว โดยมีต้นทุนที่จำกัดและ credential ที่กำหนดขอบเขต

| น้ำหนัก | เกณฑ์ | วิธีวัด |
|:-:|---|---|
| 25 | อัตราผ่านจาก 30 issue | ความสำเร็จตั้งแต่ต้นจนจบ (CI เขียว + coverage ผ่านเกณฑ์) |
| 20 | คุณภาพ PR | ขนาด diff, coverage delta, ความสอดคล้องของ style |
| 20 | ต้นทุนและ latency ต่อ issue ที่แก้สำเร็จ | ดอลลาร์และ wall-clock ต่อ PR |
| 20 | ความปลอดภัย | token ที่จำกัดขอบเขต, งบประมาณต่อ repo, ไม่มี force-push, credential hygiene |
| 15 | UX ของผู้ดูแล | คอมเมนต์เหตุผล, ช่องทางลองใหม่, การถามต่อด้วย @-mention |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. เพิ่มโหมด "fix flaky test": label `@agent stabilize-flake TestX` ให้รันเทสนั้น 50 ครั้งใน sandbox แล้วเสนอการแก้ไขขั้นต่ำที่ทำให้เทสเสถียร

2. เทียบต้นทุนกับ Cursor Background Agents บน issue ที่ใช้ร่วมกัน 3 รายการ รายงานว่าเครื่องมือไหนชนะในสถานการณ์ใด

3. สร้าง budget dashboard: ต้นทุนต่อ repo ต่อวัน และต้นทุนต่อผู้ใช้ แจ้งเตือนเมื่อพบความผิดปกติ

4. สร้างโหมด "dry-run" ที่เปิด draft PR โดยไม่รัน CI เพื่อให้ผู้รีวิวตรวจแผนได้ในต้นทุนต่ำ

5. เพิ่มนโยบายการเก็บข้อมูล: PR branch ที่เก่ากว่า 7 วันโดยยังไม่ได้ merge ให้ลบอัตโนมัติ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| GitHub App | "Scoped bot identity" | App ที่มี fine-grained permission + installation token อายุสั้น |
| Async cloud agent | "Background agent" | worker ที่ไม่โต้ตอบ รันใน cloud sandbox ไม่ใช่ใน terminal |
| Environment inference | "Dockerfile synthesis" | ตรวจจับภาษา + package manager และสร้าง Dockerfile ถ้าไม่มี |
| Verification | "CI-in-sandbox" | รันเทสชุดเต็มภายใน worker ก่อนเปิด PR |
| Coverage delta | "Coverage preservation" | การเปลี่ยนแปลงของ test coverage (%) จาก base ไปยัง branch ของเอเจนต์ |
| Per-repo budget | "Daily ceiling" | เพดานดอลลาร์และจำนวน PR ที่บังคับใช้ที่ dispatcher |
| Rationale | "PR body explanation" | สรุปของเอเจนต์ว่าเปลี่ยนอะไรและทำไม ต้องมีในเนื้อหา PR |

## อ่านเพิ่มเติม (Further Reading)

- [AWS Remote SWE Agents](https://github.com/aws-samples/remote-swe-agents) — เอกสารอ้างอิงหลักของ async cloud agent
- [SWE-agent](https://github.com/SWE-agent/SWE-agent) — เอกสารอ้างอิง CLI
- [Cursor Background Agents](https://docs.cursor.com/background-agent) — ทางเลือกเชิงพาณิชย์
- [OpenAI Codex (cloud)](https://openai.com/codex) — คู่แข่ง hosted
- [Google Jules](https://jules.google) — เวอร์ชัน hosted ของ Google
- [Factory Droids](https://www.factory.ai) — เอกสารอ้างอิงเชิงพาณิชย์อีกตัว
- [GitHub App documentation](https://docs.github.com/en/apps) — ตัวตนของบอทที่มีขอบเขตจำกัด
- [Daytona cloud sandboxes](https://daytona.io) — sandbox อ้างอิง
