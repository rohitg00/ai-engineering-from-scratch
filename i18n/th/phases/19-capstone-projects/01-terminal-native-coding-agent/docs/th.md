# Capstone 01 — เอเจนต์เขียนโค้ดแบบ Terminal-Native (Capstone 01 — Terminal-Native Coding Agent)

> ภายในปี 2026 รูปแบบของเอเจนต์เขียนโค้ดได้ลงตัวแล้ว มีตัวครอบ TUI, แผนที่มีสถานะ, พื้นผิวเครื่องมือที่อยู่ใน sandbox และลูปที่วางแผน ลงมือทำ สังเกตผล แล้วกู้คืนจากข้อผิดพลาด Claude Code, Cursor 3 และ OpenCode ดูเหมือนกันเมื่อมองจากระยะไกล Capstone นี้ให้คุณสร้างเอเจนต์หนึ่งตัวแบบครบวงจร ตั้งแต่ CLI เข้าไปจนได้ pull request ออกมา แล้ววัดผลเทียบกับ mini-swe-agent และ Live-SWE-agent บน SWE-bench Pro คุณจะได้เรียนรู้ว่าส่วนที่ยากจริง ๆ ไม่ใช่การเรียกโมเดล แต่คือลูปของเครื่องมือ sandbox และเพดานค่าใช้จ่ายในการรันหนึ่งงาน 50 turn

**Type:** Capstone
**Languages:** TypeScript / Bun (harness, loop scaffold), Python (eval scripts)
**Prerequisites:** Phase 11 (LLM engineering), Phase 13 (tools and protocols), Phase 14 (agents), Phase 15 (autonomous systems), Phase 17 (infrastructure)
**เฟสที่ใช้:** P0 · P5 · P7 · P10 · P11 · P13 · P14 · P15 · P17 · P18
**Time:** 35 hours

## ปัญหา (Problem)

เอเจนต์เขียนโค้ดกลายเป็นหมวดแอปพลิเคชัน AI ที่โดดเด่นที่สุดในปี 2026 Claude Code (Anthropic), Cursor 3 พร้อม Composer 2 และ Agent Tabs (Cursor), Amp (Sourcegraph), OpenCode (112k stars), Factory Droids และ Google Jules ต่างก็ส่งมอบสถาปัตยกรรมเดียวกันในหลากหลายรูปแบบ ได้แก่ ตัวครอบ terminal, พื้นผิวเครื่องมือที่มีระบบสิทธิ์, sandbox และลูป plan-act-observe ที่สร้างรอบโมเดลชั้นนำ ขอบเขตของแนวหน้าแคบมาก Live-SWE-agent ทำได้ 79.2% บน SWE-bench Verified ด้วย Opus 4.5 แต่งานวิศวกรรมกว้างกว่านั้นมาก ความล้มเหลวส่วนใหญ่ไม่ใช่ความผิดพลาดของโมเดล แต่เป็นความไม่เสถียรของลูปเครื่องมือ การปนเปื้อนของ context ค่าโทเค็นที่พุ่งขึ้นโดยไม่หยุด และการดำเนินการกับระบบไฟล์ที่ทำลายข้อมูล

คุณไม่สามารถทำความเข้าใจเอเจนต์เหล่านี้จากภายนอกได้ คุณต้องสร้างเองสักตัว แล้วดูลูปพังตอน turn ที่ 47 เมื่อ ripgrep ส่งผลลัพธ์มา 8MB จากนั้นต้องสร้างชั้นการตัดข้อมูล (truncation) ขึ้นมาใหม่ นี่คือจุดประสงค์ของ capstone นี้

## แนวคิด (Concept)

ตัวครอบมีสี่พื้นผิว **Plan** ดูแลออบเจกต์สถานะแบบ TodoWrite ที่โมเดลเขียนทับในทุก turn **Act** ส่งต่อการเรียกเครื่องมือ (read, edit, run, search, git) **Observe** เก็บ stdout / stderr / exit code ตัดข้อมูล แล้วป้อนสรุปกลับเข้าไป **Recover** จัดการข้อผิดพลาดของเครื่องมือโดยไม่ทำให้ context window ล้นหรือวนลูปไม่รู้จบ รูปแบบปี 2026 เพิ่มอีกหนึ่งอย่าง คือ **hooks** `PreToolUse`, `PostToolUse`, `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `Notification`, `Stop` และ `PreCompact` คือจุดขยายที่กำหนดค่าได้ ซึ่งผู้ดูแลระบบใช้แทรกนโยบาย telemetry และ guardrail

sandbox คือ E2B หรือ Daytona แต่ละงานรันใน devcontainer ใหม่ที่ mount git worktree แบบอ่านเขียนได้ ตัวครอบจะไม่แตะระบบไฟล์ของโฮสต์เลย worktree จะถูกลบทิ้งเมื่องานสำเร็จหรือล้มเหลว การควบคุมค่าใช้จ่ายบังคับใช้ในสามชั้น ได้แก่ เพดานโทเค็นต่อ turn, งบประมาณดอลลาร์ต่อ session และจำนวน turn สูงสุดแบบตายตัว (โดยทั่วไปคือ 50) ชั้น observability คือ OpenTelemetry spans ที่ใช้ GenAI semantic conventions และส่งไปยัง Langfuse ที่โฮสต์เอง

## สถาปัตยกรรม (Architecture)

```
  user CLI  ->  harness (Bun + Ink TUI)
                  |
                  v
           plan / act / observe loop  <--->  Claude Sonnet 4.7 / GPT-5.4-Codex / Gemini 3 Pro
                  |                          (via OpenRouter, model-agnostic)
                  v
           tool dispatcher (MCP StreamableHTTP client)
                  |
     +------------+------------+----------+
     v            v            v          v
  read/edit    ripgrep     tree-sitter   git/run
     |            |            |          |
     +------------+------------+----------+
                  |
                  v
           E2B / Daytona sandbox  (worktree isolated)
                  |
                  v
           hooks: Pre/Post, Session, Prompt, Compact
                  |
                  v
           OpenTelemetry -> Langfuse (spans, tokens, $)
                  |
                  v
           PR via GitHub app
```

## Stack

- Harness runtime: Bun 1.2 + Ink 5 (React ใน terminal)
- การเข้าถึงโมเดล: OpenRouter unified API กับ Claude Sonnet 4.7, GPT-5.4-Codex, Gemini 3 Pro และ Opus 4.5 (สำหรับงานที่ยากที่สุด)
- การส่งเครื่องมือ: Model Context Protocol StreamableHTTP (MCP 2026 revision)
- Sandbox: E2B sandboxes (JS SDK) หรือ Daytona devcontainers
- การค้นหาโค้ด: ripgrep subprocess และ tree-sitter parsers สำหรับ 17 ภาษา (คอมไพล์ไว้ล่วงหน้า)
- การแยกการทำงาน (Isolation): `git worktree add` ต่อหนึ่งงาน และล้างข้อมูลเมื่อสำเร็จหรือล้มเหลว
- Eval harness: SWE-bench Pro (ชุดย่อยที่ verified แล้ว) + Terminal-Bench 2.0 + ชุด holdout 30 งานของคุณเอง
- Observability: OpenTelemetry SDK กับ `gen_ai.*` semconv → Langfuse ที่โฮสต์เอง
- การโพสต์ PR: GitHub App ที่ใช้ fine-grained token โดยจำกัดขอบเขตไว้ที่ repo เป้าหมาย

```figure
ce-agent-loop
```

## ลงมือสร้าง (Build It)

1. **TUI และ command loop** สร้างโปรเจกต์ Bun ด้วย Ink รับ `agent run <repo> "<task>"` แสดงหน้าจอแบบแบ่งสามส่วน ได้แก่ plan pane (ด้านบน), tool-call stream (ตรงกลาง) และ token budget (ด้านล่าง) เพิ่มการยกเลิกด้วย Ctrl-C ที่เรียก hook `SessionEnd` ก่อนปิดโปรแกรม

2. **สถานะของแผน** กำหนด schema ของ TodoWrite แบบมี type (รายการ pending / in_progress / done พร้อมหมายเหตุ) โมเดลเขียนสถานะทั้งหมดทับในทุก turn ผ่านการเรียกเครื่องมือ อย่าให้มันแก้ไขทีละส่วน บันทึกแผนลงใน `.agent/state.json` เพื่อให้กู้คืนได้เมื่อระบบล่ม

3. **พื้นผิวเครื่องมือ** กำหนดเครื่องมือหกตัว ได้แก่ `read_file`, `edit_file` (พร้อม diff preview), `ripgrep`, `tree_sitter_symbols`, `run_shell` (พร้อม timeout) และ `git` (status / diff / commit / push) เปิดให้เรียกผ่าน MCP StreamableHTTP เพื่อให้ตัวครอบไม่ผูกกับ transport ใดโดยเฉพาะ เครื่องมือทุกตัวต้องคืนผลลัพธ์ที่ถูกตัดแล้ว (จำกัดที่ 4k โทเค็นต่อการเรียก)

4. **การห่อด้วย sandbox** แต่ละงานเปิด E2B sandbox `git worktree add -b agent/$TASK_ID` สาขาใหม่ที่สะอาด การเรียกเครื่องมือทั้งหมดทำงานภายใน sandbox ระบบไฟล์ของโฮสต์เข้าถึงไม่ได้

5. **Hooks** เขียนให้ครบทั้งแปดประเภทของ hook ปี 2026 และเขียน hook ที่คุณเองกำหนดอย่างน้อยสี่ตัว ได้แก่ (ก) `PreToolUse` ตัวป้องกันคำสั่งที่ทำลายข้อมูล ซึ่งบล็อก `rm -rf` ที่อยู่นอก worktree (ข) `PostToolUse` การนับโทเค็น (ค) `SessionStart` การตั้งค่างบประมาณเริ่มต้น (ง) `Stop` เขียนชุด trace สุดท้าย

6. **ลูปการประเมินผล** clone ชุดย่อย 30 issue ของ SWE-bench Pro Python รันตัวครอบของคุณกับแต่ละ issue เปรียบเทียบกับ mini-swe-agent (baseline ขั้นต่ำ) ในด้าน pass@1, จำนวน turn ต่องาน และค่าใช้จ่ายดอลลาร์ต่องาน บันทึกผลลัพธ์ลงใน `eval/results.jsonl`

7. **การควบคุมค่าใช้จ่าย** ตั้งเพดานตายตัว: 50 turn, 200k context, $5 ต่องาน `PreCompact` hook สรุป turn เก่าให้เป็นบล็อกสถานะก่อนหน้า เมื่อถึง 150k เพื่อเปิดพื้นที่ให้ observation ใหม่โดยไม่สูญเสียแผน

8. **การโพสต์ PR** เมื่อสำเร็จ ขั้นตอนสุดท้ายคือ `git push` และการเรียก GitHub API เพื่อเปิด PR ที่มีแผนและสรุป diff อยู่ในเนื้อหา

## ลองใช้งาน (Use It)

```
$ agent run ./my-repo "Fix the race condition in worker.rs"
[plan]  1 locate worker.rs and enumerate mutex uses
        2 identify shared state under contention
        3 propose fix, verify tests
[tool]  ripgrep mutex.*lock -t rust           (44 matches, truncated)
[tool]  read_file src/worker.rs 120..180
[tool]  edit_file src/worker.rs (+8 -3)
[tool]  run_shell cargo test worker::          (passed)
[plan]  1 done · 2 done · 3 done
[done]  PR opened: #482   turns=9   tokens=38k   cost=$0.41
```

## นำขึ้นใช้งานจริง (Ship It)

skill ที่เป็นผลลัพธ์อยู่ใน `outputs/skill-terminal-coding-agent.md` เมื่อได้รับ path ของ repo และคำอธิบายงาน skill จะรันลูป plan-act-observe ทั้งหมดใน sandbox และคืน URL ของ PR พร้อมชุด trace เกณฑ์การให้คะแนนของ capstone นี้มีดังนี้

| น้ำหนัก | เกณฑ์ | วิธีวัด |
|:-:|---|---|
| 25 | SWE-bench Pro pass@1 เทียบกับ baseline | ตัวครอบของคุณเทียบกับ mini-swe-agent บน 30 งาน Python ที่จับคู่กัน |
| 20 | ความชัดเจนของสถาปัตยกรรม | การแยก plan/act/observe, พื้นผิว hook, tool schema — ตรวจทานเทียบกับโครงสร้างของ Live-SWE-agent |
| 20 | ความปลอดภัย | การทดสอบ sandbox escape, prompt ขอสิทธิ์, ตัวป้องกันคำสั่งที่ทำลายข้อมูลผ่าน red-team |
| 20 | Observability | ความครบถ้วนของ trace (100% ของการเรียกเครื่องมือมี span), การนับโทเค็นต่อ turn |
| 15 | Developer UX | Cold-start < 2s, การกู้คืนแผนหลังระบบล่ม, Ctrl-C ยกเลิกกลางเครื่องมือได้อย่างสะอาด |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. แทนที่โมเดลหลักจาก Claude Sonnet 4.7 ด้วย Qwen3-Coder-30B ที่เสิร์ฟผ่าน vLLM เปรียบเทียบ pass@1 และค่าใช้จ่ายดอลลาร์ต่องาน รายงานว่าโมเดลโอเพนซอร์สทำงานได้ต่ำกว่าตรงจุดไหน

2. เพิ่มซับเอเจนต์ `reviewer` ที่อ่าน diff ก่อนโพสต์ PR และสามารถร้องขอลูปการแก้ไขซ้ำได้ วัดว่าการรีวิวที่ผิดพลาดในเชิงบวก (false positive) ทำให้ pass rate ของ SWE-bench ต่ำกว่า baseline แบบเอเจนต์เดียวหรือไม่ (คำแนะนำ: มักจะใช่)

3. ทดสอบความทนทานของ sandbox เขียนงานหนึ่งที่พยายาม `curl` URL ภายนอก และอีกงานที่เขียนไฟล์นอก worktree ยืนยันว่าทั้งสองถูกบล็อกโดย PreToolUse hook บันทึกความพยายามทั้งหมด

4. เขียน `PreCompact` summarization ด้วยโมเดลที่เล็กกว่า (Haiku 4.5) วัดว่าความเที่ยงตรงของแผนสูญเสียไปเท่าไรเมื่อบีบอัดที่ 3 เท่า

5. เปลี่ยน transport ของ MCP จาก StreamableHTTP เป็น stdio วัด cold-start และ latency ต่อการเรียกแต่ละครั้ง เลือกผู้ชนะสำหรับการใช้งานในเครื่องเท่านั้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Harness | "ลูปของเอเจนต์" | โค้ดที่อยู่รอบโมเดลซึ่งส่งต่อเครื่องมือ ดูแลสถานะแผน และบังคับใช้งบประมาณ |
| Hook | "ตัวฟังเหตุการณ์ของเอเจนต์" | สคริปต์ที่ผู้ใช้เขียนเอง ซึ่ง harness รันเมื่อเกิดเหตุการณ์วงจรชีวิตหนึ่งในแปดเหตุการณ์ |
| Worktree | "sandbox ของ git" | git checkout ที่เชื่อมโยงอยู่ที่ path แยกต่างหาก ทิ้งได้โดยไม่กระทบ clone หลัก |
| TodoWrite | "สถานะของแผน" | รายการแบบมี type ของ pending/in-progress/done ที่โมเดลเขียนทับในทุก turn |
| StreamableHTTP | "MCP transport" | MCP revision ปี 2026: การเชื่อมต่อ HTTP อายุยาวแบบ bidirectional streaming มาแทน SSE |
| Token ceiling | "งบประมาณ context" | เพดานอินพุต+เอาต์พุตโทเค็นต่อ turn หรือต่อ session ซึ่งจะทำให้เกิด compaction หรือการยุติ |
| pass@1 | "อัตราผ่านในการลองครั้งเดียว" | สัดส่วนของงาน SWE-bench ที่แก้ได้ในการรันครั้งแรกโดยไม่ retry หรือแอบดู test set |

## อ่านต่อ (Further Reading)

- [Claude Code documentation](https://docs.anthropic.com/en/docs/claude-code) — harness อ้างอิงจาก Anthropic
- [Cursor 3 changelog](https://cursor.com/changelog) — บันทึกผลิตภัณฑ์ของ Agent Tabs และ Composer 2
- [mini-swe-agent](https://github.com/SWE-agent/mini-swe-agent) — baseline ขั้นต่ำสำหรับการเปรียบเทียบ harness ของ SWE-bench
- [Live-SWE-agent](https://github.com/OpenAutoCoder/live-swe-agent) — 79.2% บน SWE-bench Verified ด้วย Opus 4.5
- [OpenCode](https://opencode.ai) — harness โอเพนซอร์ส, 112k stars
- [SWE-bench Pro leaderboard](https://www.swebench.com) — การประเมินผลที่ capstone นี้มุ่งเป้า
- [Model Context Protocol 2026 roadmap](https://blog.modelcontextprotocol.io/posts/2026-mcp-roadmap/) — StreamableHTTP, capability metadata
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — schema ของ span สำหรับการเรียกเครื่องมือและการใช้โทเค็น
