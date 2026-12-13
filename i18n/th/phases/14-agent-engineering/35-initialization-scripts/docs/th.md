# สคริปต์ Init สำหรับ Agent (Initialization Scripts for Agents)

> ทุก session ที่เริ่มจากศูนย์ต้องจ่ายค่าภาษีบางอย่าง Agent ต้องอ่านไฟล์เดิมซ้ำ ตรวจสอบสิ่งเดิมซ้ำ และค้นหาเส้นทางเดิมใหม่ สคริปต์ init จ่ายค่าภาษีนี้ครั้งเดียว แล้วเขียนคำตอบลงในสถานะ

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 32 (Minimal Workbench), Phase 14 · 34 (Repo Memory)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุงานที่ Agent ไม่ควรต้องทำซ้ำในทุก session
- เขียนสคริปต์ init แบบ deterministic ที่ตรวจสอบ runtime, dependency และสุขภาพของ repo
- บันทึกผลการตรวจสอบไว้ เพื่อให้ Agent อ่านผลนั้นแทนการรันการตรวจสอบซ้ำ
- ให้ล้มดัง ล้มเร็ว และมีจุดเดียวให้ไปดูเมื่อ initialization ล้มเหลว

## ปัญหา (The Problem)

เปิด session ขึ้นมา Agent ต้องเดาเวอร์ชัน Python เดาคำสั่งเทสต์ ไล่ดูรายการไฟล์ที่ root ของ repo ห้าครั้งเพื่อหา entry point พยายาม import แพ็กเกจที่ไม่ได้ติดตั้ง และถามผู้ใช้ว่าไฟล์ config อยู่ที่ไหน กว่าจะได้แก้ไขโค้ดจริงสักครั้ง token หมื่นตัวก็หมดไปกับงานเตรียมระบบ ซึ่งควรจะเสร็จได้ด้วยสคริปต์เพียงตัวเดียว

วิธีแก้คือ สคริปต์ init ตัวเดียวที่รันก่อนที่ Agent จะทำอย่างอื่น และเขียน `init_report.json` ที่ Agent จะอ่านตอนเริ่มต้นทำงาน

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Start[Session Start] --> Init[init_agent.py]
  Init --> Probes[probe runtime / deps / paths / env / tests]
  Probes --> Report[init_report.json]
  Report --> Decision{healthy?}
  Decision -- yes --> Agent[Agent Loop]
  Decision -- no --> Halt[fail loud, halt, surface to human]
```

### สิ่งที่สคริปต์ init ตรวจสอบ

| การตรวจสอบ | ทำไมถึงสำคัญ |
|-------|----------------|
| เวอร์ชัน runtime | เวอร์ชัน Python หรือ Node ผิด อาจทำให้เกิดบั๊กเวอร์ชันผิดที่ไม่มีใครรู้ตัว |
| dependency พร้อมใช้งานหรือไม่ | แพ็กเกจที่ขาดหายไปทีหลังจะแพงกว่าการจับมันตั้งแต่ตอนนี้ถึงสิบเท่า |
| คำสั่งเทสต์ | Agent ต้องรู้วิธีตรวจสอบงาน ถ้าไม่มีคำสั่งนี้ workbench ก็พังแล้ว |
| path ของ repo | path ที่ hard-code ไว้จะคลาดเคลื่อนไปเรื่อย ๆ ให้ resolve ครั้งเดียวแล้ว pin ไว้ |
| environment variables | `OPENAI_API_KEY` ที่หายไปคือจุดที่จะล้มเหลว ไม่ใช่ปริศนาตอน runtime |
| ความใหม่ของ state และ board | state ค้างจาก session ที่ crash คือกับดักที่ควรระวัง |
| commit ที่รู้ว่าใช้ได้ล่าสุด | จุดยึดสำหรับ diff ของการส่งต่องานตอนท้ายเซสชัน |

### ล้มให้ดัง ล้มให้เร็ว และล้มในที่เดียว

การตรวจสอบที่ล้มเหลวหมายถึงให้หยุดและแจ้งมนุษย์ ไม่ใช่ "Agent จะหาทางเอง" เป้าหมายทั้งหมดของ init คือปฏิเสธการเริ่มทำงานเมื่อ workbench ใช้การไม่ได้

### รันซ้ำได้โดยผลไม่เปลี่ยน

รันสองครั้งติดกัน รอบที่สองควรไม่มีอะไรเปลี่ยนนอกจาก timestamp ใหม่ Idempotency คือสิ่งที่ทำให้เสียบสคริปต์เข้ากับ CI, hooks หรือ slash command ก่อนเริ่มงานได้

### Init กับกฎตอนเริ่มทำงาน

กฎ (Phase 14 · 33) อธิบายสิ่งที่ต้องเป็นจริงก่อนจะลงมือทำ Init คือสคริปต์ที่ยืนยันว่ากฎเหล่านั้นตรวจสอบได้จริง กฎที่ไม่มี init จะกลายเป็นแค่ "ระวังให้ดี" ส่วน init ที่ไม่มีกฎ ก็จะได้แค่ความล้มเหลวที่ดูดีขึ้นมา

```figure
wb-init-probes
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน `init_agent.py`:

- ตัวตรวจสอบห้าตัว ได้แก่ เวอร์ชัน Python, รายการ dependency ผ่าน `importlib.util.find_spec`, การ resolve คำสั่งเทสต์, env vars ที่จำเป็น และความใหม่ของไฟล์สถานะ
- การตรวจสอบแต่ละตัวคืนค่า `(name, status, detail)`
- สคริปต์เขียน `init_report.json` พร้อมชุดผลตรวจสอบทั้งหมด และ exit ด้วยค่า non-zero หากมี probe ระดับ block ตัวใดล้มเหลว

รันด้วย:

```
python3 code/main.py
npx tsx code/main.ts
```

สคริปต์จะพิมพ์ตารางผลการตรวจสอบ เขียน `init_report.json` และ exit ด้วยค่า zero ในกรณีปกติ หรือ exit ด้วยค่า non-zero พร้อมรายการ probe ที่ล้มเหลว

## รูปแบบที่ใช้จริงในโปรดักชัน (Production patterns in the wild)

สามรูปแบบนี้แยกสคริปต์ init ที่มีประโยชน์ออกจากพิธีกรรม

**การยึด last-known-good commit** ตรวจสอบ commit ปัจจุบันเทียบกับไฟล์ `LKG` ที่เขียนไว้ตอน merge สำเร็จครั้งล่าสุด ถ้า diff เกินงบ (ค่าเริ่มต้นคือ 50 ไฟล์) ให้ปฏิเสธการเริ่มงานและต้องให้มนุษย์ยืนยัน baseline ใหม่ นี่คือสิ่งที่ AI Code Review ของ Cloudflare ใช้กำหนดขอบเขตของ reviewer agent ทุก session ของการรีวิวจะยึดกับ last-known-good ตัวเดียวกัน และไม่สะสมการเบี่ยงเบนข้าม session

**Lock file พร้อม TTL** เขียน `prereqs.lock` หลังจาก probe ผ่านครั้งแรกสำเร็จ การรันครั้งถัดไปจะเชื่อ lock ไปอีก N ชั่วโมง (ค่าเริ่มต้นคือ 24 ชั่วโมง) และข้าม probe ที่มีค่าใช้จ่ายสูง สคริปต์ init จะอ่าน lock ก่อน ถ้ายังใหม่อยู่และ hash ของ dependency manifest ตรงกัน ก็จะออกจากการทำงานทันที นี่คือรูปแบบเดียวกับที่ Docker ใช้กับ layer cache: probe ที่ idempotent + content hash = ข้าม

**ไม่ใช้ network ไม่ใช้ LLM และไม่มีเซอร์ไพรส์ในเส้นทางหลัก** probe ของ init คืองานท่อพื้นฐานที่ให้ผลแน่นอน probe ที่เรียก LLM เพื่อจัดประเภทความล้มเหลว หรือเรียกบริการภายนอกเพื่อตรวจ license ไม่ใช่ probe แต่เป็น workflow ถ้า probe ใช้เวลาเกินสามวินาทีใน dry run ให้มองว่าเป็นกลิ่นไม่ดีของ workbench แล้วย้ายออกจาก init หรือ cache ผลลัพธ์ไว้

## นำไปใช้จริง (Use It)

ในโปรดักชัน:

- **Claude Code hooks.** hook `pre-task` เรียกสคริปต์ init และไม่ยอมเปิด agent หากสคริปต์ล้มเหลว
- **GitHub Actions.** job `setup-agent` รันสคริปต์ init และ job ของ agent ขึ้นอยู่กับ job นี้
- **Docker entrypoint.** container ของ agent รันสคริปต์ init ก่อน exec runtime ของ agent และ log จะแสดงขึ้นมาเมื่อล้มเหลว

สคริปต์ init พกพาได้ดี เพราะไม่เรียกเฟรมเวิร์กใดโดยเฉพาะ จะห่อด้วย Bash, Make หรือไฟล์ tasks ก็ได้

## นำไปใช้งานจริง (Ship It)

`outputs/skill-init-script.md` สัมภาษณ์โปรเจกต์ จำแนกงานตั้งค่าออกเป็น probe แล้วสร้าง `init_agent.py` เฉพาะโปรเจกต์ พร้อม CI workflow ที่รันก่อนขั้นตอนของ agent ใด ๆ

## แบบฝึกหัด (Exercises)

1. เพิ่ม probe ที่เปรียบเทียบ commit ปัจจุบันกับ last-known-good commit และปฏิเสธการเริ่มงานหากมีไฟล์เปลี่ยนมากกว่า 50 ไฟล์
2. ทำให้สคริปต์เขียนไฟล์ `prereqs.lock` และปฏิเสธการเริ่มงานหาก lock เก่ากว่าเจ็ดวัน
3. เพิ่มแฟล็ก `--fix` ที่ติดตั้ง dev dependency ที่ขาดหายไปให้อัตโนมัติ แต่จะไม่แก้ runtime dependency โดยไม่ได้รับการอนุมัติ
4. ย้าย probe จากฟังก์ชันที่ hard-code ไว้ไปเป็น YAML registry และอธิบายเหตุผลของ trade-off นี้
5. กำหนดงบเวลาให้แต่ละ probe probe ที่ใช้เวลานานกว่าสามวินาทีคือกลิ่นไม่ดีของ workbench

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|----------------|------------------------|
| Probe | "การตรวจสอบ" | ฟังก์ชันแบบ deterministic ที่คืนค่า `(name, status, detail)` |
| Init report | "ผลลัพธ์การตั้งค่า" | ไฟล์ JSON ที่เขียนไว้ข้างไฟล์สถานะ เก็บผลของ probe |
| Idempotent | "รันซ้ำได้อย่างปลอดภัย" | การรันสองครั้งติดกันให้รายงานเหมือนกัน ยกเว้น timestamp |
| Fail loud | "อย่ากลืนความผิดพลาด" | หยุดและแจ้งมนุษย์ ไม่มี fallback แบบเงียบ |
| Setup tax | "ต้นทุนการ bootstrap" | token ที่ Agent ใช้ในแต่ละ session ไปกับการค้นหาสิ่งที่ชัดเจนอยู่แล้วซ้ำ |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic, Effective harnesses สำหรับ long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [GitHub Actions, composite actions สำหรับการตั้งค่า](https://docs.github.com/en/actions/sharing-automations/creating-actions/creating-a-composite-action)
- [microservices.io, GenAI dev platform: guardrails](https://microservices.io/post/architecture/2026/03/09/genai-development-platform-part-1-development-guardrails.html) — การตรวจ pre-commit + CI ในฐานะ init
- [Augment Code, How to Build Your AGENTS.md (2026)](https://www.augmentcode.com/guides/how-to-build-agents-md) — สิ่งที่คาดหวังจาก init
- [Codex Blog, Codex CLI Context Compaction](https://codex.danielvaughan.com/2026/03/31/codex-cli-context-compaction-architecture/) — การเริ่ม session ในฐานะ init ที่รับรู้ compaction
- Phase 14 · 33 — ชุดกฎที่สคริปต์นี้ทำให้เกิดขึ้น
- Phase 14 · 34 — ไฟล์สถานะที่สคริปต์นี้ seed ข้อมูลให้
- Phase 14 · 38 — ด่านตรวจสอบที่สคริปต์ init ป้อนข้อมูลให้
- Phase 14 · 40 — การส่งต่องานที่ใช้ last-known-good จากรายงานของ init
