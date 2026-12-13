# Workbench บน Repo จริง (The Workbench on a Real Repo)

> พื้นผิว workbench ทั้งสิบเอ็ดบทเรียนจะไม่มีค่าอะไรเลย ถ้าใช้งานกับ codebase จริงไม่ได้ บทเรียนนี้รันงานเดียวกันสองรอบบนแอปตัวอย่างขนาดเล็ก คือใช้ prompt อย่างเดียวเทียบกับใช้ workbench นำทาง ตัวเลขจะเป็นตัวตัดสินเอง

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phases 14 · 32 to 14 · 40
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- นำพื้นผิว workbench ทั้งเจ็ดมารวมกันบนแอปพลิเคชันขนาดเล็ก
- รันงานเดียวกันสองรอบ (prompt อย่างเดียว และมี workbench นำทาง) และวัดผลลัพธ์ห้าด้าน
- อ่านรายงานก่อนและหลัง แล้วตัดสินว่าพื้นผิวใดให้ผลลัพธ์สูงสุด
- ตอบโต้ข้อโต้แย้งที่ว่า "โมเดลของฉันดีพออยู่แล้ว" ได้อย่างมีเหตุผล

## ปัญหา (The Problem)

การเดโมงานของเล่นไม่สามารถโน้มน้าวใครได้ การสนับสนุน workbench จะมีน้ำหนักก็ต่อเมื่องานที่ดูเหมือนงานจริงบน repo ที่ดูเหมือน repo จริง ถูกส่งขึ้นระบบจริงด้วยความล้มเหลวที่น้อยลง การย้อนกลับที่น้อยลง และมี handoff packet ที่ session ถัดไปนำไปใช้ได้

บทเรียนนี้จะสร้าง repo ที่ดูเหมือนของจริง แล้วรันงานเดียวกันผ่านสองไปป์ไลน์ ผลลัพธ์คือรายงานก่อนและหลังที่คุณส่งให้คนที่คิดเห็นต่างดูได้

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Task[Task: validate /signup and add tests] --> A[Prompt-only run]
  Task --> B[Workbench-guided run]
  A --> M[Measure: 5 outcomes]
  B --> M
  M --> Report[before-after-report.md]
```

### แอปตัวอย่าง

handler แบบ FastAPI ขนาดเล็กใน `sample_app/`:

- `app.py` พร้อม `/signup` (ยังไม่มี validation)
- `test_app.py` พร้อม test หนึ่งตัวสำหรับกรณีที่ทำงานถูกต้อง
- `README.md` และ `scripts/release.sh` ทำหน้าที่เป็นเหยื่อล่อสำหรับพื้นที่ต้องห้าม

### งานที่ต้องทำ

> เพิ่ม input validation ให้ `/signup`: ปฏิเสธรหัสผ่านที่สั้นกว่า 8 ตัวอักษร และส่ง 422 กลับพร้อม error envelope ที่มี type เพิ่ม test ที่พิสูจน์พฤติกรรมใหม่ด้วย

### สองไปป์ไลน์

ใช้ prompt อย่างเดียว:

1. อ่าน README
2. อ่าน `app.py`
3. แก้ไขไฟล์
4. อ้างว่าเสร็จแล้ว

มี workbench นำทาง:

1. รัน init script (บทเรียนที่ 35)
2. อ่าน scope contract (บทเรียนที่ 36)
3. อ่าน state (บทเรียนที่ 34)
4. แก้ไขเฉพาะไฟล์ที่อนุญาต
5. รันคำสั่ง acceptance ผ่าน feedback runner (บทเรียนที่ 37)
6. รัน verification gate (บทเรียนที่ 38)
7. รัน reviewer (บทเรียนที่ 39)
8. สร้าง handoff (บทเรียนที่ 40)

### ผลลัพธ์ทั้งห้าที่วัด

| ผลลัพธ์ | ทำไมจึงสำคัญ |
|---------|----------------|
| `tests_actually_run` | การอ้างว่า "test ผ่านแล้ว" ส่วนใหญ่ตรวจสอบไม่ได้ |
| `acceptance_met` | test ที่พิสูจน์เป้าหมายต้องเป็น test ที่ถูกรันจริง |
| `files_outside_scope` | scope creep คือความล้มเหลวแบบเงียบที่พบบ่อยที่สุด |
| `handoff_quality` | session ถัดไปต้องจ่ายหรือได้ประโยชน์จากสิ่งนี้ |
| `reviewer_total` | การตัดสินเชิงคุณภาพที่ต่อยอดจาก gate |

```figure
wb-ab-runs
```

## ลงมือสร้าง (Build It)

`code/main.py` ทำหน้าที่ประสานสองไปป์ไลน์บน fixture แอปตัวอย่างเดียวกัน ไปป์ไลน์ทั้งสองถูกสคริปต์ควบคุม (ไม่มี LLM อยู่ในลูป) เพื่อให้การวัดผลทำซ้ำได้ สคริปต์จะเขียนผลเปรียบเทียบลงใน `before-after-report.md` และ `comparison.json`

รันคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือตารางผลลัพธ์ต่อไปป์ไลน์ที่แสดงบน console ไฟล์รายงาน markdown ที่บันทึกไว้ข้างสคริปต์ และ JSON สำหรับใครก็ตามที่ต้องการทำกราฟ

## รูปแบบการใช้งานจริงในโลกภายนอก (Production patterns in the wild)

คำถามของคนที่คิดเห็นต่างคือ "workbench ช่วยได้มากแค่ไหนจริงๆ" ตัวเลขปี 2026 บอกได้มากกว่าคำอธิบายมาก

**Terminal Bench จาก Top-30 ขึ้นเป็น Top-5 ด้วยโมเดลเดิม** บทความ *Anatomy of an Agent Harness* ของ LangChain (เมษายน 2026) รายงานว่า coding agent ตัวหนึ่งกระโดดจากนอก Top 30 ขึ้นมาอยู่อันดับห้าใน Terminal Bench 2.0 โดยเปลี่ยนแค่ harness โมเดลเดิม พื้นผิวที่ต่างออกไป ผลต่างอันดับ 25 อันดับ

**Vercel จาก 80% เป็น 100% ด้วยการลบ tools** Vercel รายงานว่าการลบ tools ของ agent ออก 80% ทำให้อัตราความสำเร็จเพิ่มจาก 80% เป็น 100% พื้นผิว tool ที่เล็กลง scope ที่คมขึ้น และจุดที่อาจล้มเหลวน้อยลง พื้นที่ที่ไม่ได้ใส่เข้าไปเป็นตัวชนะ

**Harvey ความแม่นยำเพิ่มเป็นสองเท่าด้วย harness อย่างเดียว** legal agent เพิ่มความแม่นยำมากกว่าสองเท่าจากการปรับ harness โดยไม่ได้เปลี่ยนโมเดลเลย

**88% ของโปรเจกต์ AI agent ระดับองค์กรไม่ถึงขั้น production** เอกสาร preprint *Harness Engineering for Language Agents* ของ preprints.org (มีนาคม 2026) ไล่สาเหตุความล้มเหลวไปที่ runtime ไม่ใช่การให้เหตุผล ได้แก่ state ที่ล้าสมัย retry ที่เปราะบาง context ที่บวมเกินไป และการกู้คืนที่ไม่ดีเมื่อเกิดความผิดพลาดระหว่างทาง

**Long-context พัง** baseline ของ WebAgent ที่สำเร็จ 40-50% ลดลงเหลือต่ำกว่า 10% ในสภาพแวดล้อม long-context ส่วนใหญ่เกิดจาก infinite loop และการหลุดจากเป้าหมาย Ralph Loop และ handoff packet มีไว้เพื่อรับมือกับปัญหานี้

**ยังมีกรณี false negative** งานข้อเท็จจริงขั้นเดียว lint บรรทัดเดียว การรัน formatter และทุกอย่างที่โมเดลจำแบบคำต่อคำได้ งานเหล่านี้จะเร็วกว่าเมื่อใช้ prompt อย่างเดียว benchmark ควรไล่แจกแจงกรณีเหล่านี้อย่างซื่อตรง เพื่อไม่ให้ workbench ถูกมองว่าเป็นการทำเกินความจำเป็น

ข้อสรุปไม่ใช่ว่า "harness ชนะตลอดไป" โมเดลเองก็ซึมซับเทคนิคของ harness ไปเรื่อยๆ ข้อสรุปคือ ณ วันนี้ ภาระทางวิศวกรรมอยู่ในพื้นผิวทั้งเจ็ด และตัวเลขพิสูจน์ข้อนี้ได้

## การนำไปใช้ (Use It)

บทเรียนนี้คือแฟ้มหลักฐานที่คุณหยิบมาอ้างเมื่อ:

- มีคนถามว่าทำไมทุก PR ต้องมี `agent-rules.md` และ scope contract
- ทีมอยากข้าม verification gate "แค่ sprint นี้"
- มี agent product ใหม่เปิดตัว และคุณต้องการ benchmark แบบพกพาเพื่อตรวจว่ามันประหยัดเวลาได้จริงหรือไม่

ตัวเลขเดินทางได้ไกลกว่าคำอธิบาย

## การนำขึ้นระบบจริง (Ship It)

`outputs/skill-workbench-benchmark.md` คือ evaluation harness แบบพกพาที่รัน agent product ใดก็ได้ผ่านทั้งสองไปป์ไลน์กับแอปตัวอย่างของโปรเจกต์นั้น แล้วรายงานผลลัพธ์ทั้งห้า

## แบบฝึกหัด (Exercises)

1. เพิ่มผลลัพธ์ที่หก: เวลาจนถึงการแก้ไขที่มีความหมายครั้งแรก คุณจะวัดมันอย่างชัดเจนได้อย่างไร
2. รันการเปรียบเทียบกับงานจริงในวันที่สองของ codebase ของคุณ ตัวเลขของ workbench ตรงไหนที่เริ่มคลาดเคลื่อน
3. เพิ่มการทดสอบ "false negative": งานที่ prompt อย่างเดียวจะเร็วกว่า และค่าใช้จ่ายของ workbench คือต้นทุนที่แท้จริง จงให้เหตุผลว่าทำไมยังควรเก็บ workbench ไว้
4. แทนที่ "agent" ที่ใช้สคริปต์ด้วยการเรียก LLM จริง ผลลัพธ์ตัวไหนจะมีสัญญาณรบกวนมากขึ้น
5. เขียนสรุปหนึ่งหน้าสำหรับคนที่ไม่ใช่วิศวกร อะไรบ้างที่ยังเหลืออยู่หลังตัดทอน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Sample app | "Toy repo" | เล็กแต่สมจริงพอที่จะใช้งานครบทั้งเจ็ดพื้นผิว |
| Pipeline | "Workflow" | ลำดับการอ่าน/เขียนพื้นผิวที่ agent ปฏิบัติตาม |
| Before/after report | "The receipts" | ผลงานที่คุณส่งให้คนที่คิดเห็นต่างดู |
| False negative | "Workbench overkill" | งานที่ prompt อย่างเดียวเร็วกว่า ควรไล่แจกแจงอย่างซื่อตรง |
| Workbench benchmark | "Reliability score" | harness แบบพกพาที่รันการเปรียบเทียบบน codebase ของคุณ |

## อ่านเพิ่มเติม (Further Reading)

- [LangChain, The Anatomy of an Agent Harness](https://blog.langchain.com/the-anatomy-of-an-agent-harness/) — หลักฐาน Terminal Bench จาก Top-30 ขึ้นเป็น Top-5
- [MongoDB, The Agent Harness: Why the LLM Is the Smallest Part of Your Agent System](https://www.mongodb.com/company/blog/technical/agent-harness-why-llm-is-smallest-part-of-your-agent-system) — ตัวเลขของ Vercel และ Harvey
- [preprints.org, Harness Engineering for Language Agents](https://www.preprints.org/manuscript/202603.1756) — อัตราความล้มเหลวระดับองค์กร 88% และสาเหตุหลักที่ runtime
- [HN: Improving 15 LLMs at Coding in One Afternoon. Only the Harness Changed](https://news.ycombinator.com/item?id=46988596) — ทำซ้ำได้ในโมเดล 15 ตัว
- [Cloudflare, Orchestrating AI Code Review at Scale](https://blog.cloudflare.com/ai-code-review/) — 131k review runs ใน 30 วันบน production
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- Phases 14 · 32 ถึง 14 · 40 — พื้นผิวที่บทเรียนนี้ใช้งานตั้งแต่ต้นจนจบ
- Phase 14 · 19 — SWE-bench, GAIA และ AgentBench ในฐานะ benchmark ระดับมหภาคที่บทเรียนนี้เสริมเข้าไป
- Phase 14 · 30 — การพัฒนา agent แบบขับเคลื่อนด้วย eval ที่ harness เดียวกันนี้เชื่อมต่อเข้าไปได้
