# Capstone 09 — เอเจนต์ย้ายโค้ด (การอัปเกรดภาษา/รันไทม์ทั้ง repo) (Capstone 09 — Code Migration Agent (Repo-Level Language / Runtime Upgrade))

> MigrationBench ของ Amazon (Java 8 ไป 17) และตัวย้ายโค้ด App Engine Py2 ไป Py3 ของ Google กำหนดมาตรฐานปี 2026 OpenRewrite ของ Moderne ทำการเขียนใหม่ของ AST แบบกำหนดผลแน่นอนในระดับใหญ่ ส่วน Grit แก้ปัญหาเดียวกันด้วย DSL แบบ codemod รูปแบบการใช้งานจริงใน production รวมทั้งสองอย่างเข้าด้วยกัน คือ substrate แบบกำหนดผลแน่นอนสำหรับการเขียนใหม่ที่ปลอดภัย บวกกับชั้นเอเจนต์สำหรับกรณีที่กำกวม มี sandbox สำหรับ build แยกตาม branch และ test harness ที่ต้องขึ้นสีเขียวก่อนเปิด PR โจทย์ capstone คือย้ายโค้ดของ repo จริง 50 ตัว แล้วเผยแพร่อัตราผ่านพร้อมการจัดประเภทความล้มเหลว

**Type:** Capstone
**Languages:** Python (agent), Java / Python (targets), TypeScript (dashboard, agent scaffold)
**Prerequisites:** Phase 5 (NLP), Phase 7 (transformers), Phase 11 (LLM engineering), Phase 13 (tools), Phase 14 (agents), Phase 15 (autonomous), Phase 17 (infrastructure)
**ด่านที่ใช้:** P5 · P7 · P11 · P13 · P14 · P15 · P17
**Time:** 30 hours

## โจทย์ (Problem)

การย้ายโค้ดขนาดใหญ่เป็นหนึ่งในการประยุกต์ใช้ coding agent ปี 2026 ที่ชัดเจนที่สุดใน production ความจริงพื้นฐานชัดเจน (test suite ผ่านหลังการย้ายหรือไม่) ผลตอบแทนเป็นของจริง (การย้ายฝูง Java 8 ขนาดใหญ่ต้องใช้คนในระดับหลายสิบคน) และมี benchmark สาธารณะ (ชุดย่อย 50 repo ของ MigrationBench) OpenRewrite ของ Moderne จัดการฝั่งที่กำหนดผลแน่นอน ส่วนชั้นเอเจนต์จัดการทุกอย่างที่ recipe ของ OpenRewrite ทำไม่ได้ ได้แก่ การเขียนใหม่ที่กำกวม การเคลื่อนของ build system ไวยากรณ์ส่วนหางยาว และการพังของ dependency ทางอ้อม

คุณจะเขียนเอเจนต์ที่รับ repo ของ Java 8 (หรือ Python 2) แล้วสร้าง branch ที่ migrate แล้วและ CI ผ่านเป็นสีเขียว คุณจะวัดอัตราผ่าน การคงไว้ของ test coverage ต้นทุนต่อ repo และสร้างการจัดประเภทความล้มเหลว การเทียบกับ baseline ที่ใช้เฉพาะเครื่องมือแบบกำหนดผลแน่นอนจะบอกคุณว่าคุณค่าของเอเจนต์อยู่ตรงไหนจริง ๆ

## แนวคิด (Concept)

pipeline มีสองชั้น **substrate แบบกำหนดผลแน่นอน** (OpenRewrite สำหรับ Java, libcst สำหรับ Python) ทำการเขียนใหม่เชิงกลส่วนใหญ่อย่างปลอดภัย ได้แก่ import, method signature, การแก้ null-safety, try-with-resources และการแทนที่ API ที่ deprecated มันเร็วและให้ diff ที่ตรวจสอบได้ **ชั้นเอเจนต์** (OpenAI Agents SDK หรือ LangGraph บน Claude Opus 4.7 และ GPT-5.4-Codex) จัดการกรณีที่ recipe ทำไม่ได้ ได้แก่ การอัปเกรดไฟล์ build (Maven/Gradle/pyproject), dependency ที่ขัดแย้งกันทางอ้อม, test ที่ flaky และ annotation แบบกำหนดเอง

แต่ละ repo จะได้ sandbox ของ Daytona ที่ติดตั้งรันไทม์เป้าหมายไว้ล่วงหน้า เอเจนต์วนรอบดังนี้ รัน build, จัดประเภทความล้มเหลว, ใช้การแก้ไขที่ตรงจุด, แล้วรันใหม่ ขีดจำกัดคือ 30 นาทีต่อ repo, $8 ต่อ repo และ 20 รอบของเอเจนต์ ถ้า test ทั้งหมดผ่านและ coverage ลดลงไม่เกิน 2 เปอร์เซ็นต์ branch จะเปิด PR ถ้าไม่ผ่าน repo นั้นจะถูกจัดเข้าหมวดความล้มเหลวพร้อมหลักฐาน

การจัดประเภทความล้มเหลวคือผลงานที่ส่งมอบ จาก 50 repo อะไรพังบ้าง dependency ทางอ้อม? annotation แบบกำหนดเอง? เวอร์ชันของ build tool? test flaky ที่ไม่เกี่ยวกับการย้าย? แต่ละหมวดจะมีจำนวนและ diff ตัวอย่าง ผู้เขียน recipe ในอนาคตจะใช้สามหมวดที่พบบ่อยที่สุดเป็นเป้าหมาย

## สถาปัตยกรรม (Architecture)

```
target repo
      |
      v
OpenRewrite / libcst deterministic recipes
   (safe, fast, auditable, ~70-80% of fixes)
      |
      v
Daytona sandbox per branch
      |
      v
agent loop (Claude Opus 4.7 / GPT-5.4-Codex):
   - run build -> capture failures
   - classify failures (build, test, lint)
   - apply fix (patch or retry recipe)
   - rerun
   - budget: 30 min, $8, 20 turns
      |
      v
test + coverage delta gate
      |
      v (passed)
open PR
      |
      v (failed)
file under failure class + attach repro
```

## สแต็ก (Stack)

- Substrate แบบกำหนดผลแน่นอน: OpenRewrite (Java) หรือ libcst (Python)
- เอเจนต์: OpenAI Agents SDK หรือ LangGraph บน Claude Opus 4.7 + GPT-5.4-Codex
- Sandbox: devcontainer ของ Daytona แยกตาม branch ติดตั้งรันไทม์เป้าหมายไว้ล่วงหน้า (Java 17 / Python 3.12)
- Build system: Maven, Gradle, uv (Python)
- Benchmark: ชุดย่อย 50 repo ของ MigrationBench ของ Amazon (Java 8 ไป 17), repo ของ Google App Engine Py2 ไป Py3
- Test harness: parallel runner, coverage ผ่าน Jacoco (Java) หรือ coverage.py (Python)
- Observability: Langfuse + trace bundle ต่อ repo ที่มีทุก chunk ของ diff
- Dashboard: dashboard การจัดประเภทความล้มเหลวพร้อมจำนวนต่อหมวดและ diff ตัวอย่าง

```figure
ce-migration-funnel
```

## ลงมือสร้าง (Build It)

1. **ขั้น recipe.** รัน recipe ของ OpenRewrite (Java) หรือ libcst (Python) ก่อน เพื่อจัดการ migration เชิงกลราว 70-80 เปอร์เซ็นต์ commit เป็น commit ชื่อ "recipe"

2. **ทดลอง build.** sandbox ของ Daytona: ติดตั้งรันไทม์เป้าหมาย รัน build ถ้าผ่านก็ข้ามไปที่ test ถ้าไม่ผ่านก็ส่งต่อให้เอเจนต์

3. **ลูปของเอเจนต์.** LangGraph พร้อมเครื่องมือ: `run_build`, `read_file`, `edit_file`, `run_test`, `git_diff` เอเจนต์จัดประเภทความล้มเหลว (dep, syntax, test, build-tool) แล้วใช้การแก้ไขที่ตรงจุด จากนั้นรันใหม่

4. **เพดานงบประมาณ.** 30 นาทีตามนาฬิกาต่อ repo, $8 ค่าใช้จ่าย, 20 รอบของเอเจนต์ การละเมิดเพดานใดก็ตามจะหยุดการทำงานและจัดเข้า "budget_exhausted" พร้อม diff ปัจจุบัน

5. **ด่าน test + coverage.** เมื่อ build ขึ้นเขียวแล้ว ให้รัน test suite เปรียบเทียบ coverage กับ repo ฐาน ถ้า coverage ลดลงเกิน 2 เปอร์เซ็นต์ ให้จัดเข้า "coverage_regression"

6. **เปิด PR.** เมื่อสำเร็จ ให้ push branch แล้วเปิด PR พร้อม diff และสรุปว่า recipe ใดถูกใช้ และเอเจนต์เขียน commit ใดบ้าง

7. **การจัดประเภทความล้มเหลว.** สำหรับ repo ที่ล้มเหลวแต่ละตัว ให้ติดแท็กด้วยหมวด: `dep_upgrade_required`, `build_tool_drift`, `custom_annotation`, `test_flake`, `syntax_edge_case`, `budget_exhausted` แล้วสร้าง dashboard

8. **การรัน 50 repo.** รันทั้งชุดย่อยของ MigrationBench รายงานอัตราผ่านแยกตามหมวด ต้นทุนต่อ repo การคงไว้ของ coverage และการเปรียบเทียบกับ baseline ที่ใช้เฉพาะเครื่องมือแบบกำหนดผลแน่นอน

## ใช้งาน (Use It)

```
$ migrate legacy-java-service --target java17
[recipe]   27 rewrites applied (JUnit 4->5, HashMap initializer, try-with-resources)
[build]    FAIL: cannot find symbol sun.misc.BASE64Encoder
[agent]    turn 1 classify: removed_jdk_api
[agent]    turn 2 apply: sun.misc.BASE64Encoder -> java.util.Base64
[build]    OK
[tests]    412/412 passing; coverage 84.1% -> 84.3%
[pr]       opened #1841  cost=$3.20  turns=4
```

## ส่งมอบ (Ship It)

`outputs/skill-migration-agent.md` คือผลงานที่ส่งมอบ เมื่อได้ repo มา มันจะรัน recipe แบบกำหนดผลแน่นอนก่อน แล้วรันลูปของเอเจนต์เพื่อสร้าง branch ที่ migrate แล้วและขึ้นเขียว หรือจัด repo เข้าหมวดความล้มเหลว

| น้ำหนัก | เกณฑ์ | วิธีการวัด |
|:-:|---|---|
| 25 | อัตราผ่านของ MigrationBench | pass@1 ของชุดย่อย 50 repo |
| 20 | การคงไว้ของ test coverage | ค่าเฉลี่ยผลต่าง coverage เทียบกับฐาน |
| 20 | ต้นทุนต่อ repo ที่ migrate สำเร็จ | $/repo ในการรันที่ผ่าน |
| 20 | การผสานเอเจนต์กับเครื่องมือแบบกำหนดผลแน่นอน | สัดส่วนการแก้ไขที่ OpenRewrite จัดการเทียบกับที่เอเจนต์เขียน |
| 15 | รายงานการวิเคราะห์ความล้มเหลว | ความครบถ้วนของการจัดประเภทพร้อมตัวอย่าง |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. รัน pipeline การย้ายด้วย OpenRewrite อย่างเดียว (ไม่ใช้เอเจนต์) เปรียบเทียบอัตราผ่านกับ pipeline เต็ม ระบุกรณีที่มีเพียงเอเจนต์เท่านั้นที่สร้างความแตกต่าง

2. ทำการตรวจ "lint-clean": หลังการย้าย ให้รัน style linter (spotless สำหรับ Java, ruff สำหรับ Python) ทำให้ PR ล้มเหลวถ้ามี lint error ใหม่เกิดขึ้น วัดอัตราของกรณีที่คง coverage ไว้ได้แต่ style ถดถอย

3. เพิ่มตัวปรับ "minimal-diff": หลังจาก branch ของเอเจนต์ผ่าน test แล้ว ให้ตัดการเปลี่ยนแปลงที่ไม่จำเป็นออกด้วยการรอบที่สอง รายงานการลดขนาดของ diff

4. ขยายไปยังการย้ายที่สาม: Node 18 ไป Node 22 ใช้ sandbox wrapping เดิม แล้วเปลี่ยนชั้น recipe เป็น codemod ที่เขียนเอง

5. วัด time-to-first-green-build (TTFGB) เป็นตัวชี้วัด UX เป้าหมาย: p50 ต่ำกว่า 10 นาที

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Deterministic substrate | "Recipe engine" | OpenRewrite / libcst: การเขียนใหม่ AST แบบประกาศที่มีการรับประกันความปลอดภัย |
| Codemod | "Code-modifying program" | กฎการเขียนใหม่ที่เปลี่ยนซอร์สโค้ดแบบกลไก |
| Build drift | "Tool version skew" | การเปลี่ยนพฤติกรรมเล็กน้อยของ Maven / Gradle / uv ระหว่างเวอร์ชันหลัก |
| Failure class | "Taxonomy bucket" | เหตุผลที่มีป้ายกำกับว่าทำไม repo ไม่ถูก migrate: dep, syntax, test, build-tool, budget |
| Coverage delta | "Coverage preservation" | การเปลี่ยนแปลงของ % test coverage จากฐานไปยัง branch ที่ migrate แล้ว |
| Agent turn | "Tool-call round" | หนึ่งรอบ plan -> act -> observe ในลูปของเอเจนต์ |
| Budget exhaustion | "Hit the ceiling" | repo ใช้ขีดจำกัด 30 นาที / $8 / 20 รอบ โดยไม่ผ่าน |

## อ่านเพิ่มเติม (Further Reading)

- [Amazon MigrationBench](https://aws.amazon.com/blogs/devops/amazon-introduces-two-benchmark-datasets-for-evaluating-ai-agents-ability-on-code-migration/) — benchmark มาตรฐานปี 2026
- [Moderne.io OpenRewrite platform](https://www.moderne.io) — เอกสารอ้างอิง substrate แบบกำหนดผลแน่นอน
- [OpenRewrite documentation](https://docs.openrewrite.org) — การเขียน recipe
- [Grit.io](https://www.grit.io) — DSL ของ codemod ทางเลือก
- [OpenAI sandboxed migration cookbook](https://developers.openai.com/cookbook/examples/agents_sdk/sandboxed-code-migration/sandboxed_code_migration_agent) — เอกสารอ้างอิง Agents SDK
- [Google App Engine Py2 to Py3 migrator](https://cloud.google.com/appengine) — benchmark การย้ายทางเลือก
- [libcst](https://github.com/Instagram/LibCST) — substrate แบบกำหนดผลแน่นอนของ Python
- [Daytona sandboxes](https://daytona.io) — sandbox ต่อ branch อ้างอิง
