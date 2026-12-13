# Capstone 10 — ทีมวิศวกรรมซอฟต์แวร์แบบ Multi-Agent (Capstone 10 — Multi-Agent Software Engineering Team)

> ทีมวิศวกรรมแบบ multi-agent ในปี 2026 มาลงตัวที่โครงสร้างเดียวกันแล้ว คือมี architect วางแผน มี coder หลายตัวทำงานขนานกันใน worktree แยกกัน มี reviewer คอยกั้นคุณภาพ และมี tester คอยตรวจสอบ ระบบ factory ของ SWE-AF, role-based prompting ของ MetaGPT, typed actor graph ของ AutoGen 0.4, Devin ของ Cognition และ Droids ของ Factory ต่างก็มาถึงโครงสร้างนี้โดยอิสระ การทำงานขนานผ่าน worktree เปลี่ยนเวลาที่ใช้จริงให้กลายเป็นปริมาณงานที่ทำได้มากขึ้น ส่วนที่มักพังคือ shared state และโปรโตคอลการส่งต่องาน โปรเจกต์ปิดท้ายนี้คือการสร้างทีมดังกล่าว ประเมินผลบน SWE-bench Pro และรายงานว่า handoff ไหนพังและพังบ่อยแค่ไหน

**Type:** Capstone
**Languages:** Python / TypeScript (agents, task board scaffold), Shell (worktree scripts)
**Prerequisites:** Phase 11 (LLM engineering), Phase 13 (tools), Phase 14 (agents), Phase 15 (autonomous), Phase 16 (multi-agent), Phase 17 (infrastructure)
**เฟสที่ใช้ฝึก:** P11 · P13 · P14 · P15 · P16 · P17
**Time:** 40 hours

## ปัญหา (Problem)

Coding harness แบบ single-agent ชนเพดานเมื่อต้องทำงานขนาดใหญ่ ไม่ใช่เพราะ agent แต่ละตัวอ่อน แต่เพราะ context ขนาด 200k token ไม่สามารถถือทั้ง architecture plan, codebase ส่วนย่อยสี่ส่วนที่ทำงานขนานกัน, ความเห็นจาก reviewer และผลลัพธ์จาก test ไว้พร้อมกันได้ ระบบ multi-agent factory จึงแบ่งปัญหาออกเป็นส่วน architect เป็นเจ้าของแผน coder เป็นเจ้าของการเขียนโค้ดแบบขนานใน worktree แยกกัน reviewer คอยกั้นคุณภาพ และ tester คอยตรวจสอบ สถาปัตยกรรม "factory" ของ SWE-AF, role ของ MetaGPT และ typed actor graph ของ AutoGen ล้วนอธิบายรูปร่างเดียวกันนี้

จุดที่พังได้มากที่สุดคือ handoff architect วางแผนงานที่ coder ทำไม่ได้ coder ให้ diff ที่ขัดกัน reviewer อนุมัติการแก้ไขที่ hallucinate ขึ้นมา tester เริ่มรันขณะที่ coder ยังเขียนโค้ดไม่เสร็จ คุณจะสร้างทีมแบบนี้ขึ้นมาหนึ่งทีม ให้มันรันกับ issue ของ SWE-bench Pro จำนวน 50 รายการ ติดตามทุก handoff และเผยแพร่ post-mortem

## แนวคิด (Concept)

Role คือ agent ที่มี type กำกับ **Architect** (Claude Opus 4.7) อ่าน issue เขียนแผน และแบ่งงานเป็น subtask พร้อม interface ที่ชัดเจน **Coder** (Claude Sonnet 4.7 จำนวน N instance ทำงานขนาน แต่ละตัวอยู่ใน `git worktree` + sandbox ของ Daytona) implement subtask ของตัวเองแบบอิสระ **Reviewer** (GPT-5.4) อ่าน diff ที่ merge แล้ว แล้วอนุมัติหรือขอให้แก้ไขจุดที่ระบุ **Tester** (Gemini 2.5 Pro) รัน test suite ในสภาพแวดล้อมที่แยกออกมา และรายงานผ่าน/ไม่ผ่านพร้อม artifact

การสื่อสารผ่าน task board ที่ใช้ไฟล์เป็นฐานหรือ Redis แต่ละ role รับเฉพาะ task ที่ตัวเองมีสิทธิ์จัดการ handoff คือ message ที่มี type ตาม A2A protocol ประเด็นด้านการประสานงานมีดังนี้ การแก้ merge conflict (ให้ coordinator role หรือ three-way merge อัตโนมัติ) การซิงก์ shared state (แผนจะถูกล็อกเมื่อ coder เริ่มทำงาน การ replan เป็นเหตุการณ์แยกต่างหาก) และการกั้นคุณภาพของ reviewer (reviewer อนุมัติการเปลี่ยนแปลงที่ตัวเองเป็นคนเขียนหรือเสนอไม่ได้)

Token amplification คือต้นทุนที่มองไม่เห็น ทุกครั้งที่ข้าม role จะมี summary prompt และ handoff context เพิ่มเข้ามา การรัน single-agent 40 turn จะกลายเป็น 160 turn รวมข้ามสี่ role เกณฑ์การให้คะแนนจึงชั่งน้ำหนัก token efficiency เทียบกับ baseline แบบ single-agent โดยตรง เพราะคำถามไม่ใช่ "multi-agent ทำงานได้ไหม" แต่คือ "มันชนะต่อดอลลาร์หรือไม่"

## สถาปัตยกรรม (Architecture)

```
GitHub issue URL
      |
      v
Architect (Opus 4.7)
   reads issue, produces plan with subtasks + interfaces
      |
      v
Task board (file / Redis)
      |
   +-- subtask 1 ---+-- subtask 2 ---+-- subtask 3 ---+-- subtask 4 ---+
   v                v                v                v                v
Coder A          Coder B          Coder C          Coder D          (4 parallel)
 (Sonnet)         (Sonnet)         (Sonnet)         (Sonnet)
 worktree A       worktree B       worktree C       worktree D
 Daytona          Daytona          Daytona          Daytona
      |                |                |                |
      +--------+-------+-------+--------+
               v
           merge coordinator  (three-way merge + conflict resolution)
               |
               v
           Reviewer (GPT-5.4)
               |
               v
           Tester  (Gemini 2.5 Pro)  -> passes? -> open PR
                                     -> fails?  -> route back to coder
```

## สแตก (Stack)

- Orchestration: LangGraph ที่มี shared state และ sub-graph ของแต่ละ agent
- Messaging: A2A protocol (Google 2025) สำหรับ message ระหว่าง agent ที่มี type
- Models: Opus 4.7 (architect), Sonnet 4.7 (coder), GPT-5.4 (reviewer), Gemini 2.5 Pro (tester)
- การแยก worktree: `git worktree add` ต่อ coder + Daytona sandbox
- Merge coordinator: three-way merge ที่เขียนเองและการแก้ conflict ที่ใช้ LLM ช่วย
- Eval: SWE-bench Pro (50 issue), สถานการณ์ SWE-AF, HumanEval++ สำหรับ unit test
- Observability: Langfuse ที่มี span กำกับ role และการนับ token ต่อ agent
- Deployment: K8s โดยแต่ละ role เป็น Deployment แยกกัน พร้อม HPA ที่ดูจาก backlog

```figure
ce-team-handoff
```

## ลงมือสร้าง (Build It)

1. **Task board** เป็น JSONL ที่เก็บในไฟล์ พร้อม message ที่มี type: `plan_request`, `subtask`, `diff_ready`, `review_needed`, `test_needed`, `approved`, `rejected`, `replan_needed` Agent subscribe ตาม tag

2. **Architect** อ่าน GitHub issue รัน Opus 4.7 ด้วย plan template ที่บังคับให้ระบุ interface ของ subtask อย่างชัดเจน (ไฟล์ที่แตะ, public function, ผลกระทบต่อ test) แล้วส่ง `plan_request` หนึ่งรายการที่มี DAG ของ subtask

3. **Coder** เป็น worker N ตัวที่ทำงานขนาน แต่ละตัวเลือก subtask หนึ่งจาก board แต่ละตัวสร้าง branch `git worktree add` ใหม่และ Daytona sandbox ของตัวเอง implement subtask แล้วส่ง `diff_ready` ที่มี patch และการเปลี่ยนแปลงของ test

4. **Merge coordinator** เมื่อ coder ทุกตัวเสร็จ จะ three-way merge branch ทั้ง N ตัวเข้าสู่ staging branch และจะใช้ LLM ช่วยแก้ conflict เฉพาะเมื่อมีไฟล์ซ้อนทับกันเท่านั้น

5. **Reviewer** GPT-5.4 อ่าน merged diff จะอนุมัติ diff ที่ตัวเองเขียนไม่ได้ ส่ง `approved` (no-op) หรือ `review_feedback` พร้อมคำขอแก้ไขที่ระบุ ซึ่งจะถูกส่งกลับไปยัง coder ที่เกี่ยวข้อง

6. **Tester** Gemini 2.5 Pro รัน test suite ใน sandbox ที่สะอาด เก็บ artifact แล้วส่ง `test_passed` หรือ `test_failed` พร้อม stacktrace test ที่ล้มเหลวจะถูกส่งวนกลับไปยัง coder ที่เป็นเจ้าของ subtask นั้น

7. **Handoff accounting** ทุก message ที่ข้ามขอบเขต role จะได้ span ใน Langfuse พร้อมขนาด payload และ model ที่ใช้ คำนวณ token amplification ต่อ subtask ด้วยสูตร (coder_tokens + reviewer_tokens + tester_tokens + architect_share / coder_tokens)

8. **Eval** รันกับ issue ของ SWE-bench Pro จำนวน 50 รายการ เทียบ pass@1 และ $ ต่อ issue ที่แก้สำเร็จกับ baseline แบบ single-agent (Sonnet 4.7 หนึ่งตัวใน worktree เดียว)

9. **Post-mortem** สำหรับแต่ละ issue ที่ล้มเหลว ให้ระบุว่า handoff ไหนพัง (แผนคลุมเครือเกินไป, merge conflict, reviewer อนุมัติผิดพลาด, tester flake) แล้วสร้าง handoff-failure histogram

## ลงมือใช้งาน (Use It)

```
$ team run --issue https://github.com/acme/widget/issues/842
[architect] plan: 4 subtasks (parser, cache, api, migration)
[board]     dispatched to 4 coders in parallel worktrees
[coder-A]   subtask parser  -> 42 lines, tests pass locally
[coder-B]   subtask cache   -> 88 lines, tests pass locally
[coder-C]   subtask api     -> 31 lines, tests pass locally
[coder-D]   subtask migration -> 19 lines, tests pass locally
[merge]     3-way merge: 0 conflicts
[reviewer]  comments on cache (thread pool sizing); routed to coder-B
[coder-B]   revision: 92 lines; submits
[reviewer]  approved
[tester]    all 412 tests pass
[pr]        opened #3382   4 coders, 1 revision, $4.90, 18m
```

## ส่งมอบ (Ship It)

`outputs/skill-multi-agent-team.md` คือผลงานที่ต้องส่ง เมื่อได้รับ URL ของ issue และระดับ parallelism ทีมจะสร้าง PR ที่พร้อม merge พร้อมการนับ token แยกตาม role

| น้ำหนัก | เกณฑ์ | วิธีการวัด |
|:-:|---|---|
| 25 | SWE-bench Pro pass@1 | pass@1 บน subset 50 issue ที่จับคู่กัน |
| 20 | Parallel speedup | เวลาที่ใช้จริงเทียบกับ baseline แบบ single-agent |
| 20 | Review quality | อัตรา false approval บน injected-bug probe |
| 20 | Token efficiency | token รวมต่อ issue ที่แก้สำเร็จเทียบกับ single-agent |
| 15 | Coordination engineering | การแก้ merge conflict และ handoff-failure histogram |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. ฉีด bug ที่เห็นได้ชัดเข้าไปใน diff ระหว่างการรัน (เพิ่ม `return None` ก่อนส่วนเนื้อหาหลัก) วัดอัตรา false approval ของ reviewer ปรับ prompt ของ reviewer จนอัตรา false approval ต่ำกว่า 5%

2. ลดเหลือ coder สองตัว (architect + coder สองตัว + reviewer + tester โดยแต่ละ coder รันสอง subtask ตามลำดับ) เปรียบเทียบเวลาที่ใช้จริงและอัตราความสำเร็จ

3. แทนที่ merge coordinator ด้วยข้อจำกัดแบบ single-writer (subtask แตะชุดไฟล์ที่ไม่ซ้อนทับกัน) วัดภาระการวางแผนที่ตกกับ architect

4. เปลี่ยน reviewer จาก GPT-5.4 เป็น Claude Opus 4.7 วัดอัตรา false approval และส่วนต่างของต้นทุน token

5. เพิ่ม role ที่ห้า คือ documenter (Haiku 4.5) หลังการ review มันจะสร้าง changelog entry วัดว่าคุณภาพของเอกสารคุ้มกับ token ที่เพิ่มขึ้นหรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Parallel worktree | "isolated branch" | `git worktree add` ที่สร้าง working tree ใหม่ให้ coder แต่ละตัว |
| Task board | "shared message bus" | ที่เก็บไฟล์หรือ Redis ของ message ที่มี type ซึ่ง agent subscribe |
| Handoff | "role boundary" | message ใดก็ตามที่ส่งจาก context ของ role หนึ่งไปยังอีก role |
| Token amplification | "multi-agent overhead" | token รวมจากทุก role หารด้วย token ของ single-agent สำหรับงานเดียวกัน |
| A2A protocol | "agent-to-agent" | spec ของ Google ปี 2025 สำหรับ message ระหว่าง agent ที่มี type |
| Merge coordinator | "integrator" | ส่วนประกอบที่รัน three-way merge และไกล่เกลี่ย conflict |
| False approval | "reviewer hallucination" | reviewer อนุมัติ diff ที่มี bug ที่รู้อยู่แล้ว |

## อ่านเพิ่มเติม (Further Reading)

- [SWE-AF factory architecture](https://github.com/Agent-Field/SWE-AF) — multi-agent factory อ้างอิงของปี 2026
- [MetaGPT](https://github.com/FoundationAgents/MetaGPT) — framework multi-agent ที่ใช้ role เป็นฐาน
- [AutoGen v0.4](https://github.com/microsoft/autogen) — typed actor framework ของ Microsoft
- [Cognition AI (Devin)](https://cognition.ai) — ผลิตภัณฑ์อ้างอิง
- [Factory Droids](https://www.factory.ai) — ผลิตภัณฑ์อ้างอิงอีกตัว
- [Google A2A protocol](https://a2a-protocol.org/latest/) — spec สำหรับการส่ง message ระหว่าง agent
- [git worktree documentation](https://git-scm.com/docs/git-worktree) — ระบบแยกพื้นที่ทำงานที่เป็นรากฐาน
- [SWE-bench Pro](https://www.swebench.com) — เป้าหมายการประเมินผล
