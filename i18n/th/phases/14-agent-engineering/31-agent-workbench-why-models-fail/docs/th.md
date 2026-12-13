# วิศวกรรม Agent Workbench: ทำไมโมเดลที่เก่งยังล้มเหลว (Agent Workbench Engineering: Why Capable Models Still Fail)

> โมเดลที่เก่งอย่างเดียวไม่พอ agent ที่เชื่อถือได้ต้องมี workbench ที่ประกอบด้วย คำสั่ง, state, ขอบเขต, feedback, การตรวจสอบ, การรีวิว และการส่งต่องาน ถ้าขาดส่วนเหล่านี้ไป แม้แต่โมเดลระดับ frontier ก็จะให้งานที่ไม่ปลอดภัยพอจะ ship

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 26 (Failure Modes)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความสามารถของโมเดลออกจากความน่าเชื่อถือของการทำงาน
- ระบุ workbench surface ทั้งเจ็ดที่ตัดสินว่า agent จะ ship ได้หรือไม่
- เปรียบเทียบการรันที่ใช้แค่ prompt กับการรันที่มี workbench นำทาง ในงานกับ repo ขนาดเล็ก
- จัดทำรายงานรูปแบบความล้มเหลว ที่เชื่อม surface ที่พลาดแต่ละตัวกับอาการที่มันก่อขึ้น

## ปัญหา (The Problem)

คุณป้อนโมเดลระดับ frontier เข้าไปใน repo จริงแล้วสั่งให้เพิ่มการ validate input โมเดลเปิดไฟล์สี่ไฟล์ เขียนโค้ดที่ดูสมเหตุสมผล ประกาศว่าสำเร็จ แล้วหยุด คุณรันเทสต์ มีสองตัวที่ fail ไฟล์ที่สามถูกแก้ไขทั้งที่ไม่เกี่ยวกับการ validate เลย และไม่มีบันทึกว่า agent สมมติอะไรไว้ ลองอะไรก่อน หรือยังเหลืออะไรที่ต้องทำ

โมเดลไม่ได้ผิดเรื่อง Python แต่มันผิดเรื่องงาน มันไม่รู้ว่าอะไรนับว่าเสร็จแล้ว ตัวเองเขียนไฟล์ได้ตรงไหน เทสต์ตัวไหนเป็นตัวตัดสิน หรือ session ถัดไปควรรับงานต่ออย่างไร

นี่ไม่ใช่บั๊กของโมเดล แต่เป็นบั๊กของ workbench สภาพแวดล้อมรอบ agent ขาดชิ้นส่วนที่จะเปลี่ยนการ generate แบบครั้งเดียวให้กลายเป็นงานวิศวกรรมที่เชื่อถือได้และกลับมาทำต่อได้
## แนวคิด (The Concept)

workbench คือสภาพแวดล้อมการทำงานที่ห่อหุ้มโมเดลระหว่างการทำงานหนึ่งงาน มันมีเจ็ดพื้นผิว (surface):

| Surface | สิ่งที่บรรจุไว้ | สิ่งที่พังเมื่อขาดไป |
|---------|-----------------|----------------------|
| Instructions | กฎตอนเริ่มต้น การกระทำที่ห้าม นิยามของการเสร็จสมบูรณ์ | Agent เดาว่าการ ship หมายถึงอะไร |
| State | งานปัจจุบัน ไฟล์ที่แตะ บล็อกเกอร์ ขั้นถัดไป | ทุกเซสชันเริ่มจากศูนย์ |
| Scope | ไฟล์ที่อนุญาต ไฟล์ที่ห้าม เกณฑ์การยอมรับ | การแก้ไขรั่วไหลไปยังโค้ดที่ไม่เกี่ยวข้อง |
| Feedback | output จากคำสั่งจริงที่ถูกเก็บเข้าลูป | Agent ประกาศว่าสำเร็จทั้งที่ได้ 400 |
| Verification | tests, lint, smoke run, การตรวจ scope | "ดูโอเค" หลุดเข้า main |
| Review | การตรวจรอบที่สองโดยบทบาทที่ต่างกัน | ผู้สร้างตรวจการบ้านตัวเอง |
| Handoff | สิ่งที่เปลี่ยน เหตุผล และสิ่งที่เหลือ | เซสชันถัดไปต้องค้นหาทุกอย่างใหม่ |

workbench เป็นอิสระจากโมเดล คุณสลับโมเดลได้และยังคงพื้นผิวไว้ได้ แต่คุณสลับพื้นผิวแล้วยังคงความน่าเชื่อถือไว้ไม่ได้

```mermaid
flowchart LR
  Task[Task] --> Scope[Scope Contract]
  Scope --> State[Repo Memory]
  State --> Agent[Agent Loop]
  Agent --> Feedback[Runtime Feedback]
  Feedback --> Verify[Verification Gate]
  Verify --> Review[Reviewer]
  Review --> Handoff[Handoff]
  Handoff --> State
```

ลูปปิดลงที่ไฟล์ state ไม่ใช่ที่ประวัติแชต แชตนั้นไม่คงที่ repo คือระบบบันทึกหลัก

### Workbench กับ prompt engineering

Prompting บอกโมเดลว่าคุณต้องการอะไรในเทิร์นนี้ ส่วน workbench บอกโมเดลว่าจะทำงานข้ามเทิร์นและข้ามเซสชันอย่างไร เรื่องเล่าความล้มเหลวของ agent ส่วนใหญ่คือความล้มเหลวของ workbench ที่แต่งตัวเป็น prompt engineering

### Workbench กับ framework

framework ให้ runtime แก่คุณ (LangGraph, AutoGen, Agents SDK) ส่วน workbench ให้ agent มีที่ทำงานภายใน runtime นั้น คุณต้องการทั้งสองอย่าง mini-track นี้พูดถึงอย่างหลัง

### การให้เหตุผลจาก primitive ไม่ใช่จากอนุกรมวิธานของ vendor

ตอนนี้มีงานเขียนจำนวนมากเรื่อง "harness engineering" Addy Osmani, OpenAI, Anthropic, LangChain, Martin Fowler, MongoDB, HumanLayer, Augment Code, Thoughtworks, รายการ awesome ของ walkinglabs และกระแสบทความบน Medium และ Hacker News ต่างก็พูดถึงเรื่องนี้ พวกเขาเห็นไม่ตรงกันว่าขอบเขตของ harness คืออะไร อะไรอยู่ในขอบเขต และควรใช้คำศัพท์ไหน เราไม่จำเป็นต้องเลือกข้าง พื้นผิวทั้งเจ็ดคือเลเยอร์ UX และเบื้องหลังของ workbench ทุกตัวคือชุด primitive ของระบบกระจายที่เดียวกันซึ่งค้ำจุน backend ที่เชื่อถือได้ทุกตัว

ลองถอดป้ายชื่อ agent ออกชั่วครู่ การรัน agent คือการคำนวณที่ข้ามเวลา โพรเซส และเครื่อง เพื่อให้มันเชื่อถือได้ คุณต้องใช้ primitive ชุดเดียวกับที่ระบบ production ทุกระบบต้องใช้

| Primitive | คืออะไร | สิ่งที่มันรองรับสำหรับ agent |
|-----------|------------|------------------------------|
| Function | handler ที่มี type บริสุทธิ์เท่าที่ทำได้ เป็นเจ้าของ input และ output ของตัวเอง | การเรียก tool, การตรวจกฎ, ขั้นตอน verification, การเรียกโมเดล |
| Worker | โพรเซสอายุยืนที่เป็นเจ้าของ function หนึ่งตัวขึ้นไปและ lifecycle | builder, reviewer, verifier, MCP server |
| Trigger | แหล่งเหตุการณ์ที่เรียก function | tick ของ agent loop, HTTP request, queue message, cron, การเปลี่ยนแปลงไฟล์, hook |
| Runtime | ขอบเขตที่ตัดสินว่าอะไรรันที่ไหน ด้วย timeout และทรัพยากรอะไร | โพรเซสของ Claude Code, runtime ของ LangGraph, container ของ worker |
| HTTP / RPC | สายสื่อสารระหว่างผู้เรียกกับ worker | โปรโตคอลการเรียก tool, MCP request, model API |
| Queue | บัฟเฟอร์ถาวรระหว่าง trigger กับ worker มี back-pressure, retry, idempotency | task board, feedback log, review inbox |
| Session persistence | state ที่รอดจากการ crash การรีสตาร์ต และการสลับโมเดล | `agent_state.json`, checkpoint, KV store, ตัว repo เอง |
| Authorization policy | ใครเรียก function ไหนได้ด้วย scope อะไร | ไฟล์ที่อนุญาต/ห้าม, ขอบเขตการอนุมัติ, รายการ capability ของ MCP |

ตอนนี้ลองแมปพื้นผิว workbench ทั้งเจ็ดลงบน primitive เหล่านั้น

- **Instructions** — policy + metadata ของ function กฎคือ check (function) router (`AGENTS.md`) คือ policy ที่แนบกับการเริ่มต้นของ runtime
- **State** — session persistence คือ keyed store ที่ runtime อ่านในทุกขั้น ไฟล์, KV หรือ DB ก็ได้ สิ่งที่สำคัญคือความหมายของการคงอยู่ ไม่ใช่ backend ที่เก็บข้อมูล
- **Scope** — authorization policy ต่องานแต่ละงาน glob ที่อนุญาต/ห้ามคือ ACL การต้องอนุมัติคือ permission lattice
- **Feedback** — invocation log ที่เขียนลง queue ทุกการเรียก shell คือ record ที่คงทนและ replay ได้
- **Verification** — function ที่กำหนดผลแน่นอนตาม input ถูกเรียกเมื่อปิดงาน และ fail closed
- **Review** — worker แยกต่างหากที่มีสิทธิ์อ่านอย่างเดียวบน artifact ของ builder และมีสิทธิ์เขียนอย่างเดียวบน review report
- **Handoff** — record คงทนที่ถูกปล่อยออกมาโดย trigger ตอนจบเซสชัน startup trigger ของเซสชันถัดไปจะอ่านมัน

ตัว agent loop เองคือ worker ที่รับ event (ข้อความจากผู้ใช้, ผลลัพธ์จาก tool, timer tick) เรียก function (โมเดล แล้วตาม tool ที่โมเดลเลือก) เขียน record (state, feedback) และปล่อย trigger (verify, review, handoff) ไม่มีอะไรลึกลับ รูปร่างเดียวกับ job processor

### รูปแบบที่แพร่หลาย แปลเป็น primitive

รูปแบบ harness ที่เป็นที่นิยมทุกรูปแบบลดรูปลงเหลือ primitive ทั้งแปด นี่คือตารางแปลความ

| รูปแบบจาก vendor หรือชุมชน | สิ่งที่มันเป็นจริงๆ |
|------------------------------|--------------------|
| Ralph Loop (Claude Code, Codex, หนังสือ agentic_harness) — ป้อนเจตนาเดิมกลับเข้าไปในหน้าต่างบริบทใหม่เมื่อ agent พยายามหยุดก่อนเวลา | trigger ที่ enqueue งานใหม่พร้อมบริบทที่สะอาด session persistence ส่งต่อเป้าหมาย |
| Plan / Execute / Verify (PEV) | worker สามตัว ตัวละหนึ่งบทบาท สื่อสารผ่าน state และ queue ระหว่างแต่ละเฟส |
| Harness-compute separation (OpenAI Agents SDK, เมษายน 2026) — แยก control plane ออกจาก execution plane | การกล่าวซ้ำเรื่อง control-plane / data-plane มีมาก่อนป้ายชื่อ agent หลายสิบปี |
| Open Agent Passport (OAP, มีนาคม 2026) — ลงนามและตรวจสอบทุกการเรียก tool กับ policy เชิงประกาศก่อนการรัน | authorization policy ที่บังคับใช้โดย worker ก่อนการกระทำ พร้อม audit queue ที่ลงนามแล้ว |
| Guides and Sensors (Birgitta Böckeler / Thoughtworks) — กฎ feedforward + observability ของ feedback | authorization policy + function verification + trace ของ observability |
| Progressive compaction, 5 ขั้น (reverse engineering ของ Claude Code, เมษายน 2026) | worker จัดการ state ที่ทำงานคล้าย cron บน session persistence เพื่อให้อยู่ในงบประมาณ |
| Hooks / middleware (LangChain, Claude Code) — ดักการเรียกโมเดลและ tool | trigger + function ที่ห่อเส้นทางการเรียกของ runtime |
| Skills เป็น Markdown ที่เปิดเผยแบบค่อยเป็นค่อยไป (Anthropic, Flue) | registry ของ function ที่ metadata ของ function ถูกโหลดเข้า context ทันเวลาที่ต้องใช้ |
| Sandbox agents (Codex, Sandcastle, Vercel Sandbox) | compute plane: runtime ที่มี filesystem, network และ lifecycle แยกจากกัน |
| MCP servers | worker ที่เปิดเผย function ผ่าน RPC ที่เสถียร โดยมีรายการ capability เป็น authorization |

ทุกรายการในตารางนั้นคือชุมชน agent มาถึง primitive ที่มีชื่ออยู่แล้วในระบบกระจาย แล้วตั้งชื่อใหม่ให้มัน ป้ายชื่อเหล่านี้มีประโยชน์สำหรับการตลาด แต่ไม่มีประโยชน์ในฐานะคำศัพท์ทางวิศวกรรม

### หลักฐานจริงบอกอะไร

ข้ออ้างที่ว่า harness สำคัญกว่าโมเดลมีตัวเลขรองรับแล้วตอนนี้ ควรรู้ไว้ เพราะมันเป็นข้อโต้แย้งเดียวที่ซื่อตรงต่อแนวคิด "แค่รอโมเดลที่ฉลาดกว่า"

- Terminal Bench 2.0 — โมเดลเดิม การเปลี่ยน harness ทำให้ coding agent ขยับจากนอก 30 อันดับแรกไปอยู่อันดับห้า (LangChain, *Anatomy of an Agent Harness*)
- Vercel — ลบ tool ของ agent ไปถึง 80% อัตราความสำเร็จเพิ่มจาก 80% เป็น 100% (MongoDB)
- Harvey — agent ด้านกฎหมายมีความแม่นยำเพิ่มขึ้นมากกว่าสองเท่าจากการปรับ harness เพียงอย่างเดียว (MongoDB)
- 88% ของโครงการ AI agent ระดับองค์กรไม่สามารถไปถึง production ความล้มเหลวกระจุกตัวอยู่ที่ runtime ไม่ใช่การให้เหตุผล (preprints.org, *Harness Engineering for Language Agents*, มีนาคม 2026)
- การศึกษา benchmark ปี 2025 ข้ามเฟรมเวิร์กโอเพนซอร์สยอดนิยมสามตัวรายงานอัตราการทำงานสำเร็จประมาณ 50% WebAgent ที่ใช้บริบทยาวตกจาก 40-50% เหลือต่ำกว่า 10% ในสภาวะบริบทยาว ส่วนใหญ่เกิดจาก infinite loop และการสูญเสียเป้าหมาย (รายงานอย่างกว้างขวางในงานเขียนต้นปี 2026)

ข้อสรุปไม่ใช่ว่า "harness ชนะตลอดไป" โมเดลก็ดูดซับเทคนิคของ harness ไปเรื่อยๆ ข้อสรุปคือ ในวันนี้ งานวิศวกรรมที่รับน้ำหนักหลักอยู่รอบตัวโมเดล ไม่ใช่ข้างใน และ primitive ที่แบกน้ำหนักนั้นคือสิ่งที่ระบบ production ทุกระบบต้องการมาตลอด

### เมื่อ writeup ของ vendor หยุดแค่ครึ่งทาง

ส่วนนี้คุณไม่จำเป็นต้องสุภาพ

- *Anatomy of an Agent Harness* ของ LangChain อธิบายองค์ประกอบหลักของ harness ได้แก่ prompts, tools, hooks, sandboxes, orchestration, memory, skills, subagents และ runtime แบบ "dumb loop" แต่ไม่ได้เอ่ยถึง queue, worker ในฐานะหน่วยการ deploy, ความหมายของ trigger, session persistence ในฐานะความกังวลแยกต่างหาก หรือ authorization policy มันมอง harness เป็นวัตถุที่คุณตั้งค่า ไม่ใช่ระบบที่คุณ deploy
- *Agent Harness Engineering* ของ Addy Osmani วางกรอบ `Agent = Model + Harness` และรูปแบบ ratchet แต่หยุดก่อนจะบอกว่า harness ประกอบขึ้นจากอะไร มันอ่านเหมือนจุดยืน ไม่ใช่สเปก
- Anthropic และ OpenAI ลงลึกที่สุดในเรื่องพื้นผิว แต่ยังอยู่ภายใน runtime ของตัวเอง ประกาศ "harness-compute separation" ใน Agents SDK เดือนเมษายน 2026 เป็นงานชิ้นแรกจาก vendor ที่รับรองการแยก control-plane / data-plane อย่างชัดเจน นั่นเป็นแนวคิด primitive ไม่ใช่แนวคิดใหม่
- หนังสือ agentic_harness ปฏิบัติต่อ harness เป็นวัตถุ config (*Agentic Engineering* ของ Jaymin West บทที่ 6) และประโยคที่แข็งแรงที่สุดในนั้นคือ "harness คือขอบเขตความปลอดภัยหลักในระบบ agentic" ซึ่งก็แค่ authorization policy ที่เขียนซ้ำ
- กระทู้ Hacker News ยังคงไปถึงจุดเดียวกัน กระทู้เมษายน 2026 *The agent harness belongs outside the sandbox* โต้แย้งว่า harness ควรอยู่ "ในลักษณะของ hypervisor ที่อยู่นอกทุกสิ่งและอนุญาตการเข้าถึงตามบริบทและผู้ใช้" ซึ่งอีกครั้งคือ authorization policy ในฐานะ plane แยกต่างหาก

คุณไม่จำเป็นต้องเห็นต่างกับงานเหล่านี้เพื่อจะมองเห็นช่องว่าง พวกเขากำลังเขียนคำอธิบาย UX ของระบบที่มีอยู่แล้ว ส่วนเรากำลังเขียนตัวระบบ เมื่อระบบถูกสร้างอย่างถูกต้อง พื้นผิวทั้งเจ็ดจะตกออกมาจาก primitive เอง เมื่อสร้างผิด ไม่มีการขัดเกลา `AGENTS.md` ใดที่จะแก้ queue ที่หายไปได้

ดังนั้นเมื่อคุณได้ยินคำว่า "harness engineering" จากที่อื่น ให้แปลเป็น primitive Prompts และกฎคือ policy กับ function scaffolding คือ runtime guardrails คือ authorization + verification hooks คือ trigger memory คือ session persistence Ralph Loop คือ requeue subagents คือ worker sandboxes คือ compute plane คำศัพท์เปลี่ยนไป แต่วิศวกรรมไม่เปลี่ยน workbench คือ UX ที่ agent มองเห็น ส่วน harness ในความหมายที่จะอยู่รอดข้ามการรีแฟรมของ vendor ครั้งต่อไปคือ function, worker, trigger, runtime, queue, persistence และ policy ที่ต่อเชื่อมกันอย่างถูกต้อง

```figure
wb-seven-surfaces
```
## สร้างจริง (Build It)

`code/main.py` รันงานเล็กๆ ใน repo สองครั้ง ครั้งแรกใช้เฉพาะ prompt ครั้งที่สองใช้เมื่อเชื่อม surface ทั้งเจ็ดเข้าไปแล้ว ใช้โมเดลเดียวกันและงานเดียวกัน สคริปต์จะนับว่า surface ใดหายไปในการรันที่ล้มเหลว แล้วพิมพ์รายงาน failure-mode

งาน repo ถูกออกแบบให้เล็กโดยตั้งใจ คือเพิ่ม input validation ให้ handler ไฟล์เดียวแบบ FastAPI และเขียนเทสต์ที่ผ่าน

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือ log เปรียบเทียบสองการรันเคียงข้างกัน `failure_modes.json` ที่สรุปการรันแบบ prompt-only และบรรทัดเดียวที่บอก verdict ของการรันแบบ workbench

agent นี้เป็น stub แบบ rule-based ที่เขียนง่ายๆ ประเด็นอยู่ที่ surface ไม่ใช่โมเดล ตลอดส่วนที่เหลือของ mini-track นี้ คุณจะสร้าง surface แต่ละตัวขึ้นใหม่เป็น artifact จริงที่นำกลับมาใช้ซ้ำได้

## การนำไปใช้ (Use It)

มี workbench surface อยู่แล้วในงานจริงสามที่ แม้ไม่มีใครเรียกมันแบบนั้น:

- **Claude Code, Codex, Cursor.** `AGENTS.md` และ `CLAUDE.md` คือ instructions surface slash command คือ scope และ hook คือ verification
- **LangGraph, OpenAI Agents SDK.** checkpoint และ session store คือ state surface ส่วน handoff คือ handoff surface
- **CI ใน repo จริง.** tests, lint และ type-check คือ verification PR template คือ handoff และ CODEOWNERS คือ review

Workbench engineering คือวินัยในการทำให้ surface เหล่านี้ชัดเจนและนำกลับมาใช้ซ้ำได้ แทนที่จะปล่อยให้แต่ละทีมต้องค้นพบมันเองใหม่ทุกครั้ง

## ส่งมอบ (Ship It)

`outputs/skill-workbench-audit.md` คือ skill แบบพกพาที่ตรวจ repo ที่มีอยู่แล้วว่ามี workbench surface ทั้งเจ็ดอยู่ครบไหม และรายงานว่าตัวไหนหายไป ตัวไหนมีแค่บางส่วน และตัวไหนสมบูรณ์ วางไว้ข้างๆ agent setup ใดก็ได้ มันจะบอกคุณว่าควรแก้อะไรก่อน

## แบบฝึกหัด (Exercises)

1. เลือก repo ที่คุณรัน agent อยู่แล้ว ให้คะแนน surface ทั้งเจ็ดตั้งแต่ 0 (หายไป) ถึง 2 (สมบูรณ์) surface ใดอ่อนที่สุดของคุณ
2. ขยาย `main.py` ให้การรันแบบ prompt-only สร้างคำอ้างว่า "สำเร็จ" ปลอมขึ้นมาด้วย ตรวจสอบว่า verification gate จะจับมันได้หรือไม่
3. เพิ่ม surface ที่แปดสำหรับผลิตภัณฑ์ของคุณเอง อธิบายว่าทำไมมันจึงไม่รวมเข้ากับ surface เจ็ดตัวเดิมตัวใดตัวหนึ่ง
4. รันสคริปต์อีกครั้งด้วย stub agent อีกตัวที่ hallucinate การเขียนไฟล์เพิ่มมาหนึ่งไฟล์ surface ใดจะจับได้เป็นตัวแรก
5. แมป failure mode ที่เกิดซ้ำในอุตสาหกรรมห้าแบบจาก เฟส 14 · 26 ไปยัง surface ทั้งเจ็ด แต่ละ surface ถูกออกแบบมาเพื่อรองรับ mode ใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Workbench | "การตั้งค่า" | surface ที่ถูกออกแบบมาไว้รอบโมเดลเพื่อทำให้งานเชื่อถือได้ |
| Surface | "เอกสาร" หรือ "สคริปต์" | input ที่มีชื่อกำกับและอ่านได้ด้วยเครื่อง ซึ่ง agent อ่านหรือเขียนทุก turn |
| System of record | "บันทึกย่อ" | ไฟล์ที่ agent ยึดเป็นความจริงเมื่อประวัติแชตหายไป |
| Definition of done | "เกณฑ์ตรวจรับ" | checklist ที่เป็นวัตถุประสงค์และอ้างอิงกับไฟล์ ซึ่ง agent ไม่สามารถทำให้ผ่านได้ด้วยการแต่ง |
| Workbench audit | "การตรวจความพร้อมของ repo" | การตรวจ surface ทั้งเจ็ดเพื่อชี้ชิ้นส่วนที่ขาดก่อนเริ่มงาน |

## อ่านต่อ (Further Reading)

อ่านเหล่านี้ในฐานะข้อมูลประกอบ ไม่ใช่ในฐานะแหล่งอ้างอิงที่ตัดสินได้ แต่ละชิ้นเป็น taxonomy เพียงบางส่วน แปลทุกแนวคิดกลับไปเป็น primitive (function, worker, trigger, runtime, HTTP/RPC, queue, persistence, policy) ก่อนตัดสินใจนำมาใช้

งานเขียนจากผู้ผลิต:

- [Addy Osmani, Agent Harness Engineering](https://addyosmani.com/blog/agent-harness-engineering/) — `Agent = Model + Harness` และ ratchet pattern; เนื้อหาด้าน infrastructure ค่อนข้างน้อย
- [LangChain, The Anatomy of an Agent Harness](https://blog.langchain.com/the-anatomy-of-an-agent-harness/) — องค์ประกอบหลักของ harness: prompts, tools, hooks, orchestration, sandboxes, memory, skills, subagents, runtime; ไม่รวม queues, deployment, authz
- [OpenAI, Harness engineering: leveraging Codex in an agent-first world](https://openai.com/index/harness-engineering/) — มุมมองของทีม Codex ต่อ surface รอบ runtime ของพวกเขา
- [OpenAI, Unrolling the Codex agent loop](https://openai.com/index/unrolling-the-codex-agent-loop/) — agent loop ที่ถูกย่อให้เหลือเพียง `while` เหนือ function calls
- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) — surface สำหรับงานระยะยาวภายใน runtime เฉพาะตัว
- [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps) — บันทึกการออกแบบเชิงประยุกต์
- [LangChain Deep Agents harness capabilities](https://docs.langchain.com/oss/python/deepagents/harness) — surface ของ runtime config

งานเขียนจากผู้ปฏิบัติที่มีรายละเอียดใช้งานได้จริง:

- [Martin Fowler / Birgitta Böckeler, Harness engineering for coding agent users](https://martinfowler.com/articles/harness-engineering.html) — guides (feedforward) และ sensors (feedback); กรอบคิดแบบ control theory ที่ชัดที่สุด
- [HumanLayer, Skill Issue: Harness Engineering for Coding Agents](https://www.humanlayer.dev/blog/skill-issue-harness-engineering-for-coding-agents) — "มันไม่ใช่ปัญหาของโมเดล แต่เป็นปัญหาของการตั้งค่า"
- [MongoDB, The Agent Harness: Why the LLM Is the Smallest Part of Your Agent System](https://www.mongodb.com/company/blog/technical/agent-harness-why-llm-is-smallest-part-of-your-agent-system) — ตัวเลขยืนยัน: Vercel จาก 80% เป็น 100%, Harvey ความแม่นยำเพิ่มเป็น 2 เท่า, Terminal Bench จาก Top 30 เป็น Top 5
- [Augment Code, Harness Engineering for AI Coding Agents](https://www.augmentcode.com/guides/harness-engineering-ai-coding-agents) — คำแนะนำแบบเริ่มจากข้อจำกัด
- [Sequoia podcast, Harrison Chase on Context Engineering Long-Horizon Agents](https://sequoiacap.com/podcast/context-engineering-our-way-to-long-horizon-agents-langchains-harrison-chase/) — ให้ความสำคัญกับเรื่อง runtime มากกว่าเรื่องโมเดล

หนังสือ เปเปอร์ และ reference implementation:

- [Jaymin West, Agentic Engineering — Chapter 6: Harnesses](https://www.jayminwest.com/agentic-engineering-book/6-harnesses) — เนื้อหาระดับหนังสือ ที่มองว่า harness คือขอบเขตความปลอดภัยหลัก
- [preprints.org, Harness Engineering for Language Agents (March 2026)](https://www.preprints.org/manuscript/202603.1756) — กรอบคิดเชิงวิชาการแบ่งเป็น control / agency / runtime
- [walkinglabs/awesome-harness-engineering](https://github.com/walkinglabs/awesome-harness-engineering) — รายการอ่านที่คัดสรรแล้ว ครอบคลุม context, evaluation, observability, orchestration
- [ai-boost/awesome-harness-engineering](https://github.com/ai-boost/awesome-harness-engineering) — รายการคัดสรรอีกชุด (tools, evals, memory, MCP, permissions)
- [HKUDS/OpenHarness](https://github.com/HKUDS/OpenHarness) — agent harness แบบโอเพนซอร์สที่มี personal agent มาในตัว

กระทู้บน Hacker News ที่ควรอ่านเพื่อดูความเห็นที่ไม่ตรงกัน ไม่ใช่ฉันทามติ:

- [HN: Effective harnesses for long-running agents](https://news.ycombinator.com/item?id=46081704)
- [HN: Improving 15 LLMs at Coding in One Afternoon. Only the Harness Changed](https://news.ycombinator.com/item?id=46988596)
- [HN: The agent harness belongs outside the sandbox](https://news.ycombinator.com/item?id=47990675) — โต้แย้งว่าการอนุญาต (authorization) ควรอยู่บน plane แยกต่างหาก

การอ้างอิงข้ามหลักสูตรนี้:

- เฟส 14 · 23 — OpenTelemetry GenAI conventions: ชั้น observability ที่งานด้าน sensors ชี้ไปถึง
- เฟส 14 · 26 — แคตตาล็อก failure mode ที่ surface ทั้งเจ็ดถูกออกแบบมาเพื่อรองรับ
- เฟส 14 · 27 — การป้องกัน prompt injection ที่อยู่บน primitive ของ authorization policy
- เฟส 14 · 29 — Production runtimes (queue, event, cron): ที่ซึ่ง primitive ในบทเรียนนี้ไปอยู่ในการ deploy จริง
