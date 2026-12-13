# Agent Skills: สัญญาที่พกพาได้และขอบเขตของ runtime (Agent Skills: Portable Contract and Runtime Boundary)

> skill ไม่ใช่ prompt ยาวๆ ที่แค่ตั้งชื่อไฟล์ให้ดีขึ้น แต่มันคือแพ็กเกจที่ค้นหาได้ ประกอบด้วยคำสั่ง resource และ helper ที่รันได้ โดยเข้าสู่ context ของ agent ผ่านสัญญาของ runtime

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 13 · 01 (The Tool Interface), Phase 13 · 05 (Tool Schema Design)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- นิยาม agent skill โดยไม่สับสนกับ prompt, คำสั่งของ repository, tool, hook, subagent หรือ plugin
- อ่านสัญญา `SKILL.md` ที่พกพาได้ และแยกออกจากส่วนขยายที่เฉพาะกับ runtime
- อธิบายขั้นตอนของ lifecycle ได้แก่ discovery, selection, activation, การโหลด resource, การใช้ tool และการตรวจสอบ ว่าเป็นคนละขั้นตอนกัน
- ตรวจสอบแพ็กเกจ skill ก่อนที่ runtime จะวางลงใน catalog ของ agent
- เลือกระหว่าง skill, MCP tool, hook, subagent หรือโค้ดธรรมดา สำหรับงานที่เจาะจงได้

## ความสำเร็จแรกในสิบนาที (Ten-Minute First Success)

ทำขั้นตอนนี้ก่อนอ่านคำอธิบายยาว คุณจะสร้าง skill ขนาดเล็ก ติดตั้งชุด reviewer ทั้งชุดลงใน agent host จริง เรียกใช้ ตรวจผลลัพธ์ และลบออก ขั้นตอนนี้พิสูจน์ lifecycle ด้วยผลลัพธ์ที่สังเกตได้

### เตรียมความพร้อมสำหรับ lab กับ host จริง

checkpoint กับ host จริงต้องใช้ Node.js, `npx`, Python 3, host ที่รองรับ skill หนึ่งตัวที่คุณเลือก และสิทธิ์เขียนไปยัง project หรือ user scope ที่คุณเลือกใน installer ตรวจสอบคำสั่งในเครื่องก่อน:

```bash
node --version
npx --version
python3 --version
```

ตัดสินใจว่าจะใช้ host และ scope ใดก่อนติดตั้ง หากข้อกำหนดใดใช้ไม่ได้ ให้อ่านบทเรียนนี้บนเว็บไซต์ หรือทำแบบฝึกหัดแพ็กเกจแบบ manual ด้านล่างแทน วิธีสำรองนี้สอนสัญญาได้ แต่ไม่สามารถพิสูจน์การ discovery ของ host, การเรียกใช้, การรัน script ที่แนบมา หรือพฤติกรรมการถอนการติดตั้งได้ ให้ทำเครื่องหมายผลการสังเกตเหล่านั้นว่า pending ไว้

### 1. เริ่มในไดเรกทอรีทำงานที่ว่างเปล่า

รันคำสั่งเหล่านี้จากไดเรกทอรีแม่ใดก็ได้ที่คุณเก็บงานเรียนรู้ไว้:

```bash
mkdir -p agent-skills-first-run
cd agent-skills-first-run
TARGET_ROOT="$(pwd -P)"
printf 'TARGET_ROOT=%s\n' "$TARGET_ROOT"
ls -A
```

คำสั่งสุดท้ายไม่ควรแสดงผลอะไรเลย หากแสดงไฟล์ออกมา ให้เลือกไดเรกทอรีว่างอื่น เพื่อให้ขอบเขตของการ review ชัดเจน

สร้างไดเรกทอรีสำหรับ skill แรกของคุณ:

```bash
mkdir -p my-first-skill
```

สร้าง `my-first-skill/SKILL.md` ด้วยเนื้อหาต่อไปนี้:

```markdown
---
name: my-first-skill
description: Turn rough meeting notes into a compact decision record when the user asks to capture a technical decision.
---

# Decision record

Extract the decision, context, alternatives, owner, and next review date.
If the notes do not contain a decision, ask one clarifying question instead
of inventing one.
```

ตรวจสอบว่าคุณสร้างไฟล์ในไดเรกทอรีที่ต้องการแล้ว:

```bash
test -f my-first-skill/SKILL.md
```

ไม่มีผลลัพธ์และ exit code เป็น 0 หมายความว่าไฟล์มีอยู่แล้ว

### 2. ติดตั้งชุด reviewer ทั้งชุด

อยู่ใน `agent-skills-first-run` แล้วรัน:

```bash
npx skills add rohitg00/ai-engineering-from-scratch --skill skill-contract-reviewer --full-depth
```

เลือก agent host และ scope ที่คุณใช้อยู่ installer ควรแสดงรายการ `skill-contract-reviewer` และปลายทางที่มันเขียนไป `--full-depth` จำเป็นต้องมี เพราะ skill ในบทเรียนนี้เป็น bundle ซ้อนที่มี reference, script และ asset

ตั้งค่า `SKILL_ROOT` เป็นไดเรกทอรีแบบ absolute ที่ installer รายงาน ต้องเป็นไดเรกทอรีที่มี `SKILL.md` ที่ติดตั้งแล้วอยู่ ไม่ใช่ไดเรกทอรีต้นฉบับของบทเรียน และไม่ใช่ workspace ปัจจุบัน:

```bash
# Replace the placeholder with the destination printed by the installer.
SKILL_ROOT="$(cd "/absolute/path/to/skill-contract-reviewer" && pwd -P)"
test -f "$SKILL_ROOT/SKILL.md"
printf 'SKILL_ROOT=%s\n' "$SKILL_ROOT"
```

หาก agent session เปิดอยู่แล้ว ให้เริ่ม session ใหม่ หรือใช้คำสั่ง rescan skill ของ host นั้น อย่าสันนิษฐานว่าทุก host จะ reload catalog ให้อัตโนมัติ

### 3. เรียกใช้แบบระบุชื่อชัดเจน

ใน agent ที่ติดตั้งแล้ว โดยมี `agent-skills-first-run` เป็น working directory ให้ใช้ไวยากรณ์ที่ host นั้นรองรับ:

| Host | การเรียกใช้แบบระบุชัดเจน |
|---|---|
| Codex | `skill-contract-reviewer` หรือเลือกจาก `/skills` แล้วระบุคำขอ review |
| Claude Code | `/skill-contract-reviewer` ตามด้วยคำขอ review |
| Portable fallback | `Use skill-contract-reviewer to review the target package.` |

ใช้ค่า absolute ที่แสดงสำหรับ `SKILL_ROOT` และ `TARGET_ROOT` ในคำขอ กำหนดให้ host ขยายค่าเหล่านั้นก่อนการรัน และแสดงคำสั่งที่ resolve แล้วอย่างแน่นอน ไม่ใช่คำสั่งที่ขึ้นกับ working directory ของ process:

```text
Use skill-contract-reviewer to review <TARGET_ROOT>/my-first-skill. The installed bundle root is <SKILL_ROOT>. Run python3 <SKILL_ROOT>/scripts/check_skill.py <TARGET_ROOT>/my-first-skill. Before running it, show the fully resolved argv. Return the validation report, selected primitives, and one sentence for each selection. Include the resolved script path, resolved target path, cwd, argv, and exit code as execution evidence.
```

คำสั่งที่ resolve แล้วควรมีรูปแบบนี้ โดยไม่มี placeholder เหลืออยู่:

```bash
python3 "/absolute/install/path/skill-contract-reviewer/scripts/check_skill.py" \
  "/absolute/workspace/path/agent-skills-first-run/my-first-skill"
```

ผลลัพธ์ที่สำเร็จต้องมีคุณสมบัติครบทั้งสามข้อ:

1. host พบ `skill-contract-reviewer` ตามชื่อ
2. reviewer อ่านสัญญาของแพ็กเกจและรัน validator ที่แนบมา
3. การตอบกลับมีรายงานการตรวจสอบที่ไม่มีข้อผิดพลาดเชิงโครงสร้างสำหรับตัวอย่าง พร้อมเหตุผลประกอบการเลือก primitive

หลักฐานการรันต้องระบุ path ของ script, target path, cwd, argument vector ที่แน่นอน และ exit code ด้วย รายงานที่ลื่นไหลแต่ไม่มีฟิลด์เหล่านี้ ไม่สามารถพิสูจน์ได้ว่า script ที่ติดตั้งมาถูกรันจริง

หาก host รายงานว่า skill ใช้ไม่ได้ ให้ตรวจสอบปลายทางการติดตั้ง rescan หรือ restart หนึ่งครั้ง แล้วลองคำขอแบบระบุชัดเจนอีกครั้ง อย่าเขียน description ของ skill ใหม่เพื่อซ่อนความล้มเหลวของการติดตั้ง

### 4. ทดสอบการเลือกแบบ implicit

เริ่ม agent turn ใหม่ แล้วป้อนงานเดิมโดยไม่ระบุชื่อ skill:

```text
Review <TARGET_ROOT>/my-first-skill as a reusable agent package and tell me whether its package contract is valid.
```

หาก host เปิดเผย skill ที่ถูกเลือก ให้บันทึกว่ามันเลือก `skill-contract-reviewer` หรือไม่ หาก host ไม่เปิดเผยการ routing ให้ทำเครื่องหมายการเลือกแบบ implicit ว่ายังไม่ได้ยืนยัน การเรียกใช้แบบระบุชัดเจนคือวิธีสำรองที่พกพาได้

### 5. ทำความสะอาด

ลบเฉพาะชุด reviewer ที่ติดตั้งไว้:

```bash
npx skills remove skill-contract-reviewer
```

เลือก host และ scope เดียวกับที่ใช้ตอนติดตั้ง หลังจาก rescan หรือเปิด session ใหม่ คำขอแบบระบุชัดเจนสำหรับ `skill-contract-reviewer` ควรรายงานว่าไม่พร้อมใช้งาน เก็บ `my-first-skill` ไว้สำหรับบทเรียนถัดไป หรือลบไดเรกทอรี lab เมื่อคุณเรียนจบ track แล้ว

## ปัญหา (The Problem)

สมมติว่าทีมของคุณมี workflow การปล่อยเวอร์ชันที่เชื่อถือได้ มันค้นหา change ที่ merge แล้ว ตรวจ migration note อัปเดต changelog รันคำสั่ง packaging และสร้าง checklist สำหรับ review

การใส่ workflow นี้ไว้ใน prompt เดียวทำให้คัดลอกไปวางได้ง่าย แต่ปฏิบัติการได้ยาก prompt ไม่มีตัวตนที่คงที่ ไม่มีกฎการค้นหา ไม่มีขอบเขตของ resource ไม่มีรูปแบบแพ็กเกจที่ทดสอบได้ และไม่มีคำตอบสำหรับคำถามพื้นฐาน: ใครมีสิทธิ์เรียกใช้มัน? เมื่อไรโมเดลควรเลือกมัน? script ใดรันได้บ้าง? ไฟล์ใดเชื่อถือได้? อะไรยังคงอยู่เมื่อ context ถูกบีบอัด?

ความผิดพลาดที่ตรงข้ามคือการมองทุกคำสั่งที่นำกลับมาใช้ซ้ำได้ว่าเป็น skill ทั้งหมด การตั้งค่าตามแนวทางของ repository, การทำงานอัตโนมัติที่กำหนดผลได้แน่นอน, external tool, event hook และ agent ที่รับมอบหมายงาน ล้วนแก้ปัญหาคนละอย่าง การยัดทุกอย่างลงใน `SKILL.md` ทำให้ได้ไดเรกทอรีที่ดูเหมือนพกพาได้ แต่จริงๆ แล้วพึ่งพฤติกรรมที่ไม่ได้บันทึกไว้ของ host ตัวใดตัวหนึ่ง

งานวิศวกรรมแรกคือการจัดประเภท ตัดสินให้ได้ก่อนว่าสิ่งที่คุณกำลังสร้างคืออะไร แล้วค่อยตัดสินใจว่าจะแพ็กเกจมันอย่างไร
## แนวคิด (The Concept)

### Skill คือการบรรจุความรู้เชิงขั้นตอน

Agent skill คือ directory ที่มี entry point เป็น `SKILL.md` ไฟล์ entry ประกอบด้วย YAML frontmatter ตามด้วยคำสั่งในรูปแบบ Markdown ใน directory นี้ยังอาจมี references, scripts และ assets ได้ด้วย

```figure
skill-package-anatomy
```

หน่วยที่นำไป deploy ได้คือ directory ทั้งชุด ไม่ใช่ไฟล์ Markdown เพียงไฟล์เดียว ถ้าคัดลอก `SKILL.md` มาโดยที่ references หายไป ถือว่าเป็น package ที่เสียแล้ว แม้ว่า frontmatter จะ parse ได้ก็ตาม

### นามธรรมที่อยู่ใกล้เคียงกัน

| Artifact | หน้าที่หลัก | ถูกโหลดหรือรันเมื่อ | สิ่งที่ไม่ควรทำตัวเป็น |
|---|---|---|---|
| Prompt | กำหนดรูปแบบของการโต้ตอบกับโมเดลหนึ่งครั้ง | แอปพลิเคชันหรือผู้ใช้ใส่เข้ามา | package ที่มีเวอร์ชันและ resources |
| Repository instructions | อธิบายกฎประจำของ codebase หนึ่ง | coding runtime เข้ามาในขอบเขตนั้น | workflow งานที่นำกลับมาใช้ซ้ำได้ |
| Agent skill | ให้ความรู้เชิงขั้นตอนที่นำกลับมาใช้ซ้ำได้ | ถูกเรียกใช้แบบชัดเจนหรือโดยนัย | ขอบเขตการอนุญาตที่เข้มงวด |
| MCP tool | เปิดเผยความสามารถระยะไกลที่มี type | โมเดลหรือแอปพลิเคชันเรียกใช้ | คู่มือการทำงานโดยละเอียด |
| Hook | รัน logic แบบแน่นอนเมื่อเกิด event | event ที่ประกาศไว้เกิดขึ้น | การ routing ของโมเดลแบบความน่าจะเป็น |
| Subagent | มอบหมายงานด้วย context และ state ที่แยกต่างหาก | orchestrator สร้างหรือเรียกใช้ | ชุดคำสั่งแบบคงที่ |
| Plugin | กระจายส่วนขยาย runtime ที่ใหญ่ขึ้น | host ติดตั้งหรือเปิดใช้งาน | ตัว contract ของ skill ที่พกพาได้เอง |
| Learned skill library | เก็บพฤติกรรมที่ค้นพบจากประสบการณ์ | policy ดึง program หรือ trajectory ก่อนหน้ากลับมา | package `SKILL.md` ที่อิงตามมาตรฐาน |

Release skill สามารถบอก agent ว่าควรตรวจสอบ release อย่างไร MCP server สามารถเปิดเผย release registry ได้ Hook สามารถห้าม direct push ได้ Subagent สามารถตรวจ candidate ได้อย่างเป็นอิสระ ชิ้นส่วนเหล่านี้ประกอบกันได้เพราะแต่ละชิ้นรับผิดชอบหน้าที่ต่างกัน

### คำว่า "skill" หมายถึงสองแนวคิดที่ต่างกัน

ระบบงานวิจัยบางครั้งเรียก program ที่เรียนรู้มา, trajectory ที่สำเร็จ หรือชิ้นส่วน policy ที่เฉพาะกับสภาพแวดล้อมว่า skill Agent สามารถสร้าง artifact เหล่านี้ระหว่างการสำรวจ ดึงกลับมาตามความคล้ายของงาน รันมัน และปรับปรุง library จาก feedback ได้ Phase 14 · 10 สร้าง library แบบ lifelong-learning ประเภทนี้

Agent Skill ใน mini-track นี้แตกต่างออกไป มันคือ package ที่เขียนขึ้นโดยมนุษย์ มี filesystem contract ที่ประกาศไว้ มี catalog metadata การเปิดเผยข้อมูลแบบค่อยเป็นค่อยไป การเรียกใช้ที่ runtime เป็นผู้จัดการ และ tools ที่ host ควบคุม Agent สามารถสร้างหรือปรับปรุงมันได้ แต่รูปแบบของ format นี้ไม่จำเป็นต้องมีการเรียนรู้

| มิติ | Agent Skill package | Learned skill library |
|---|---|---|
| หน่วยหลัก | directory `SKILL.md` | Program, policy, trajectory หรือ memory record |
| การสร้าง | เขียนขึ้น, สร้างโดยการ generate หรือคัดสรร | มักค้นพบจากประสบการณ์ในสภาพแวดล้อม |
| การเลือก | คำอธิบายใน catalog บวกกับ runtime policy | Retrieval หรือ policy เหนือ task state |
| การรัน | โมเดลทำตามคำสั่งและเรียก host tools | สภาพแวดล้อมรันพฤติกรรมหรือ code artifact ที่เก็บไว้ |
| การพกพา | Package contract ข้ามไปยัง host ที่เข้ากันได้ได้ | มักผูกกับสภาพแวดล้อมเดียวและ action space หนึ่ง |
| การประเมิน | Routing, artifact, ความปลอดภัย และความเข้ากันได้กับ host | Reward, success rate, transfer และการเติบโตของ library |

ทั้งสองแนวคิดต่างก็ห่อหุ้มความสามารถที่นำกลับมาใช้ซ้ำได้ แต่ไม่ควรใช้ข้ออ้างด้านการ implement ร่วมกันเพียงเพราะใช้ชื่อเดียวกัน

### แกนหลักที่พกพาได้

ข้อกำหนดของ Agent Skills ต้องการ frontmatter สองฟิลด์:

```yaml
---
name: release-readiness
description: Inspect a release candidate when the user asks whether a version is ready to publish.
---
```

`name` คือตัวระบุที่คงที่ ต้องเป็นไปตามกฎการตั้งชื่อของข้อกำหนด และต้องตรงกับชื่อ parent directory `description` ทั้งเป็นเอกสารและเป็น routing metadata ควรบอกว่า skill ทำอะไรและใช้ได้เมื่อใด

ฟิลด์เสริมที่พกพาได้มีดังนี้:

| ฟิลด์ | วัตถุประสงค์ | หมายเหตุเรื่องการพกพา |
|---|---|---|
| `license` | ระบุเงื่อนไขการใช้งานของ package | ข้อกำหนดหลัก |
| `compatibility` | ระบุความต้องการของสภาพแวดล้อม | ข้อกำหนดหลัก |
| `metadata` | เก็บข้อมูลส่วนขยายที่เป็นค่า string | ข้อกำหนดหลัก |
| `allowed-tools` | แนะนำ tools ที่อนุมัติไว้ล่วงหน้า | ทดลองใช้; การรองรับของ host แตกต่างกัน |

Markdown body เก็บคำสั่งการทำงาน ควรกำหนด workflow, จุดตัดสินใจ, พฤติกรรมเมื่อล้มเหลว และเส้นทางตรงไปยัง resources ที่ช่วยสนับสนุน

```markdown
# Release readiness

Use this workflow for a release candidate, not for ordinary development builds.

1. Read `references/release-policy.md`.
2. Run `python3 scripts/inspect_release.py --format json`.
3. Stop if the report contains a blocking failure.
4. Produce the checklist from `assets/release-checklist.md`.
5. Ask for approval before any publish or tag action.
```

### ส่วนขยายของ runtime คือชั้นที่สอง

host บางตัวยอมรับ frontmatter เพิ่มเติมหรือไฟล์ configuration ประกอบ ฟิลด์เหล่านั้นอาจมีประโยชน์ แต่ไม่ได้พกพาได้โดยอัตโนมัติ

| พฤติกรรม | ตัวอย่างส่วนขยายของ host | เป็นแกนหลักที่พกพาได้หรือไม่ |
|---|---|:---:|
| ซ่อน skill จาก model routing แต่ยังให้ผู้ใช้เรียกโดยตรงได้ | `disable-model-invocation` | ไม่ |
| ซ่อน skill จากเมนูคำสั่งของผู้ใช้แต่ยังให้ model routing ได้ | `user-invocable` | ไม่ |
| แสดงความช่วยเหลือเรื่อง argument ในเมนูคำสั่ง | `argument-hint` | ไม่ |
| รัน skill ใน context ที่มอบหมายออกไป | `context`, `agent` | ไม่ |
| ตรึงการตั้งค่า model หรือ reasoning | `model`, `effort` | ไม่ |
| ลงทะเบียน lifecycle automation | `hooks` | ไม่ |
| ปิดการเรียกใช้โดยนัยใน Codex | นโยบาย `agents/openai.yaml` | ไม่ |

ให้มองส่วนขยายแต่ละตัวเป็น adapter ทำให้ workflow หลักยังใช้งานได้โดยไม่มีมัน บันทึก fallback ไว้ และทดสอบ host ที่ใช้มัน runtime อาจละเว้นฟิลด์ที่ไม่รู้จัก ปฏิเสธมัน หรือเก็บมันไว้โดยไม่ได้ implement พฤติกรรมนั้นก็ได้

### Frontmatter คือ metadata ที่ทำงานได้

Metadata เปลี่ยนพฤติกรรมของระบบก่อนที่จะอ่าน body ของ skill

- `name` ที่ผิดรูปแบบอาจทำให้การค้นหาล้มเหลว
- `description` ที่คลุมเครืออาจ route คำขอผิดได้
- flag ที่กำหนดให้มนุษย์เท่านั้นอาจทำให้ skill หายไปจาก catalog ของโมเดล
- การอนุญาต tool อาจเปลี่ยนว่า host จะขอสิทธิ์หรือไม่
- การตั้งค่า context อาจย้ายการรันไปยัง agent session แยกต่างหาก

ให้ตรวจ frontmatter เหมือน configuration code ตรวจสอบมัน กำหนดเวอร์ชันให้มัน และรวมพฤติกรรมของมันไว้ในการประเมิน

### วงจรชีวิตของ skill

```figure
skill-runtime-lifecycle
```

ลูกศรแต่ละเส้นคือขอบเขตที่มีโหมดความล้มเหลวของตัวเอง

1. **Discovery** ค้นหา package ที่เป็นไปได้ในตำแหน่งที่ตั้งค่าไว้
2. **Validation** ปฏิเสธ package ที่ผิดรูปแบบหรือไม่ปลอดภัยก่อนการเผยแพร่ใน catalog
3. **Cataloging** เปิดเผย `name` และ `description` ที่กระชับ ไม่ใช่ package ทั้งชุด
4. **Selection** ตัดสินว่า skill เกี่ยวข้องหรือไม่
5. **Activation** โหลด body เข้าสู่ context ที่โมเดลมองเห็น
6. **Disclosure** อ่าน references หรือ assets ก็ต่อเมื่อ branch ต้องการ
7. **Execution** ใช้ host tools ภายใต้กฎการอนุญาตและการแยกส่วนของ host
8. **Verification** ตรวจ artifact ที่ผลิตออกมาโดยเป็นอิสระจากคำกล่าวของโมเดล

การรวมขั้นตอนเหล่านี้เข้าด้วยกันทำให้เกิดความเข้าใจที่ผิด Skill ที่ถูก discovery ไม่ได้หมายความว่ากำลังทำงาน Skill ที่ทำงานอยู่ไม่ได้มีสิทธิ์ทำทุกอย่างที่มันบรรยาย การเรียก tool ที่ได้รับอนุญาตไม่ได้เป็นหลักฐานว่าผลลัพธ์ถูกต้อง

### Skill กับ tool เป็นคนละแกน

MCP ตอบคำถามว่า "แอปพลิเคชันนี้เรียกความสามารถอะไรได้บ้าง และ schema ของมันเป็นอย่างไร" ส่วน skill ตอบคำถามว่า "agent ควรเข้าหางานประเภทนี้อย่างไร"

```figure
skill-tool-orthogonality
```

Skill อาจระบุชื่อ tool ได้ แต่ host เป็นผู้เป็นเจ้าของ registry ของความสามารถจริง ถ้าไม่มี tool นั้น skill ควรระบุ fallback หรือล้มเหลวอย่างชัดเจน ไม่ควรให้ความหมายว่าการระบุชื่อความสามารถจะสร้างความสามารถนั้นขึ้นมา

### Skill กับ repository instructions อยู่ในขอบเขตที่ต่างกัน

Repository instructions อธิบายสภาพแวดล้อมที่คุณอยู่ในขณะนั้น ได้แก่ คำสั่ง, ข้อตกลง, ไฟล์ที่ generate และขอบเขต ส่วน skill ให้ขั้นตอนที่นำกลับมาใช้ซ้ำได้สำหรับงานที่อาจเกิดขึ้นในหลาย repository

เมื่อทั้งสองอย่างใช้ได้ คำขอของผู้ใช้ที่กำลังดำเนินอยู่และกฎของ repository จะเป็นตัวจำกัด skill generic refactoring skill ต้องไม่ override กฎของ repository ที่ห้ามแก้ไขไฟล์ที่ generate ขึ้น

### Skill ไม่ import กันและกัน

Skill หนึ่งอาจสั่งให้ agent เรียกอีก skill หนึ่ง แต่นี่ไม่ใช่ import ในระดับภาษา skill ที่สองยังต้องผ่าน runtime discovery, การตรวจสิทธิ์, activation, การอนุญาต และการจัดการ context

ให้เขียน dependency ระหว่าง skill เป็นเส้นเชื่อมของ workflow ที่สังเกตได้:

```markdown
After producing the candidate changelog, invoke the `release-risk-review` skill.
Pass the candidate path and require a blocking or non-blocking verdict.
If that skill is unavailable, stop and report the missing dependency.
```

วิธีนี้ทำให้ dependency ทดสอบได้ และทำให้ host มีโอกาสบังคับใช้ policy

## ลงมือสร้าง (Build It)

`code/main.py` implement validator ขนาดเล็กที่ยึดตามมาตรฐาน และตัวเลือก artifact โค้ดใช้ stdlib เท่านั้นเพื่อให้ทุกกฎมองเห็นได้ชัดเจน

Validator เปิดเผย:

- `parse_frontmatter(text)` สำหรับแยก metadata ออกจาก body
- `validate_skill_text(text, directory_name, allowed_runtime_extensions=())` สำหรับตรวจฟิลด์ที่จำเป็น, การตั้งชื่อ, ส่วนขยายที่ไม่รู้จัก, การมีอยู่ของ body และขีดจำกัดที่พกพาได้
- `ValidationIssue` และ `SkillReport` สำหรับคืนหลักฐานที่มีโครงสร้าง แทนที่จะคืนค่าบูลีนเพียงค่าเดียวที่อธิบายไม่ได้
- `FrontmatterSyntaxError` สำหรับ input ที่ไม่สามารถตีความได้อย่างปลอดภัย

Chooser เปิดเผย `TaskShape` และ `select_primitives(task)` มันจับคู่ความต้องการของงานกับโค้ดธรรมดา, repository instructions, skill, hook, subagent หรือ MCP tool

รัน lab:

```bash
cd "$(git rev-parse --show-toplevel)"
cd phases/13-tools-and-protocols/22-skills-and-agent-sdks
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

บล็อกคำสั่งนี้ต้องใช้ local clone และต้องเริ่มจากที่ใดก็ได้ภายใน
clone นั้น เพื่อให้ `git rev-parse --show-toplevel` หา root ของ repository ได้

Demo จะพิมพ์ JSON สำหรับ skill แบบพกพาที่ถูกต้องหนึ่งตัว, skill ที่มีส่วนขยายของ host หนึ่งตัว, package ที่ไม่ถูกต้องหนึ่งตัว และการตัดสินใจเรื่องรูปร่างของงานอีกหลายรายการ ให้ตรวจ issue code ตัวตรวจสอบ package ควรอธิบายวิธีแก้ artifact โดยไม่เดาแทนผู้เขียน

### ลำดับการ validate มีความสำคัญ

ให้ตรวจข้อเท็จจริงเชิงโครงสร้างที่ประหยัดต้นทุนก่อนกฎเนื้อหาที่ลึกกว่า:

```figure
skill-validation-order
```

ลำดับนี้ป้องกันไม่ให้ความผิดพลาดรองมาบดบังข้อกำหนดแรกที่ถูกละเมิด
## ใช้งานอย่างไร (Use It)

ก่อนเขียนสกิล ให้กรอกการ์ดตัดสินใจนี้ก่อน:

| คำถาม | ถ้าใช่ | Primitive ที่น่าจะใช่ |
|---|---|---|
| งานนี้ต้องใช้การตัดสินใจของโมเดลที่นำกลับมาใช้ซ้ำได้ข้ามหลายขั้นตอนหรือไม่? | ขั้นตอนดำเนินการนิ่งแล้ว แต่การตัดสินใจแตกต่างกันไป | Skill |
| ต้องเกิดขึ้นทุกครั้งที่มี event ทริกเกอร์หรือไม่? | การพลาดการทำงานแม้เพียงครั้งเดียวยอมรับไม่ได้ | Hook หรือ application code |
| โมเดลต้องใช้ความสามารถภายนอกที่มี input มีชนิดข้อมูลกำกับหรือไม่? | การดำเนินการนั้นอยู่นอก context ของโมเดล | Tool หรือ MCP server |
| งานนี้ต้องการ context, state หรือความเป็นเจ้าของที่แยกออกมาหรือไม่? | worker แยกต่างหากจะส่งผลลัพธ์ที่มีขอบเขตกลับมา | Subagent |
| คำแนะนำนี้เจาะจงกับ repository เดียวหรือไม่? | มันอธิบายคำสั่งและข้อจำกัดในเครื่อง | Repository instructions |
| การโต้ตอบครั้งเดียวเพียงพอหรือไม่? | ไม่จำเป็นต้องมี package lifecycle | Prompt |

เวิร์กโฟลว์ production จำนวนมากใช้มากกว่าหนึ่งแถวในตารางนี้ การ์ดนี้ช่วยป้องกันไม่ให้ artifact เดียวแสร้งทำเป็นให้ทุกคุณสมบัติได้

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง bundle `skill-contract-reviewer` ภายใต้ `outputs/` ซึ่งประกอบด้วย:

- `SKILL.md` แบบพกพาที่ตรวจสอบ package สกิลที่เสนอมา;
- เช็กลิสต์อ้างอิงสำหรับ portable contract และการเลือก primitive;
- สคริปต์ตรวจสอบแบบ deterministic;
- fixture ของรูปแบบงานที่ครอบคลุม prompts, skills, tools, hooks, โค้ดทั่วไป และ subagents

ให้ติดตั้ง bundle ทั้งชุด ไม่ใช่แค่ไฟล์ entry:

```bash
cd "$(git rev-parse --show-toplevel)"
python3 scripts/install_skills.py /tmp/aiefs-skills --phase 13 --type skill
```

ตัวติดตั้งของคอร์สจะรายงานสกิลของ Phase 13 แต่ละตัวที่ถูกคัดลอก และเขียน `/tmp/aiefs-skills/manifest.json` ลงในปลายทางที่สะอาดนี้ ปลายทางนี้ตรวจสอบรูปแบบ package ส่วน first-success loop ข้างต้นตรวจสอบการค้นพบและการเรียกใช้ในโฮสต์จริง

บทเรียนถัดไปจะเจาะลึกแต่ละขั้นของ lifecycle บทที่ 24 สร้างการค้นพบและ progressive disclosure บทที่ 25 สร้างนโยบายการเรียกใช้และการ routing บทที่ 26 แยกสิทธิ์การเข้าถึงออกจาก sandboxing และบทที่ 27 เปลี่ยน package ทั้งหมดให้เป็น release artifact ที่ผ่านการประเมิน

## แบบฝึกหัด (Exercises)

1. จำแนกเวิร์กโฟลว์ห้าอย่างจากทีมของคุณเองโดยใช้ `TaskShape` ให้เหตุผลสำหรับทุกกรณีที่คุณเลือก primitive มากกว่าหนึ่งตัว
2. เพิ่ม boundary test เพื่อพิสูจน์ว่าค่า `compatibility` ที่ยาว 500 ตัวอักษรผ่าน และค่าที่ยาว 501 ตัวอักษรล้มเหลวเป็น specification error
3. เพิ่ม runtime extension หนึ่งรายการลงใน allowlist เขียน test ที่พิสูจน์ว่าไฟล์เดิมยังแยกแยะได้จากสกิลที่เป็น portable-only
4. แยก prompt ที่ยาว 400 บรรทัดออกเป็น `SKILL.md` หนึ่งไฟล์ reference หนึ่งไฟล์ script contract หนึ่งไฟล์ และ output template หนึ่งไฟล์ ให้แต่ละไฟล์รับผิดชอบข้อมูลเพียงประเภทเดียว
5. ออกแบบการตอบสนองต่อความล้มเหลวสำหรับสกิลที่อ้างถึง MCP tool ที่ใช้ไม่ได้ อย่าแทนที่ tool ด้วยตัวที่มีสิทธิ์กว้างกว่าโดยเงียบ ๆ
6. ตรวจสอบสกิลที่มีอยู่แล้ว และติดป้ายทุกประโยคว่าเป็น routing, procedure, policy, reference pointer หรือ output contract ย้ายสิ่งที่ไม่ควรอยู่ตรงนั้นออกไป

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|---|---|---|
| Agent skill | "prompt ที่บันทึกไว้" | ไดเรกทอรีที่ค้นพบได้ ประกอบด้วยคำสั่งเชิงขั้นตอนและทรัพยากรเสริมที่เป็นทางเลือก |
| Portable core | "ฟิลด์ที่ runtime ทุกตัวใช้ร่วมกัน" | contract ที่กำหนดโดย Agent Skills specification |
| Runtime extension | "frontmatter เพิ่มเติม" | การตั้งค่าเฉพาะโฮสต์ที่พฤติกรรมต้องใช้ adapter ที่เข้ากันได้ |
| Activation | "สกิลทำงานแล้ว" | เนื้อหาของสกิลเข้าไปอยู่ใน context ที่โมเดลมองเห็น การทำงานจริงอาจเกิดขึ้นทีหลัง |
| Skill dependency | "import สกิลอื่น" | ขอบการเรียกใช้ที่ runtime เป็นตัวกลาง พร้อมการตรวจสอบความพร้อมใช้งานและนโยบาย |
| Tool contract | "function schema" | input, output, สิทธิ์, side effect, ข้อผิดพลาด และหลักฐานของความสามารถหนึ่งรายการ |

## อ่านเพิ่มเติม (Further Reading)

- [Agent Skills specification](https://agentskills.io/specification) สำหรับ contract ของไดเรกทอรีและ frontmatter แบบ portable
- [Agent Skills best practices](https://agentskills.io/skill-creation/best-practices) สำหรับขอบเขต คำสั่ง และการจัดระเบียบทรัพยากร
- [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills) สำหรับพฤติกรรมการค้นพบและการเรียกใช้ของ Codex ในปัจจุบัน
- [Claude Code skills](https://code.claude.com/docs/en/skills) สำหรับ extension ด้านการเรียกใช้ อาร์กิวเมนต์ tool และ delegated context ของ runtime หนึ่งตัว
