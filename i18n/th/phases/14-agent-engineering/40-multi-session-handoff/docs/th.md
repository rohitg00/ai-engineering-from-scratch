# Handoff ข้ามหลาย Session (Multi-Session Handoff)

> session กำลังจะจบ แต่งานยังไม่จบ handoff packet คือ artifact ที่เปลี่ยน "agent ทำงานมาหนึ่งชั่วโมง" ให้เป็น "session ถัดไปทำงานได้ผลตั้งแต่นาทีแรก" เขียนมันขึ้นมาอย่างตั้งใจ อย่าปล่อยให้เป็นสิ่งที่คิดทีหลัง

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 34 (Repo Memory), Phase 14 · 38 (Verification), Phase 14 · 39 (Reviewer)
**Time:** ~50 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุฟิลด์ทั้งเจ็ดที่ handoff packet ทุกตัวต้องมี
- สร้าง handoff จาก artifact ใน workbench โดยไม่ต้องเขียนคำอธิบายด้วยมือ
- ตัด feedback log ขนาดใหญ่ให้เหลือสรุปที่มีขนาดเหมาะกับ handoff
- ทำให้การกระทำแรกของ session ถัดไปคาดเดาได้แน่นอน

## ปัญหา (The Problem)

session จบลง agent บอกว่า "เยี่ยมเลย เราคืบหน้าไปเยอะ" จากนั้น session ถัดไปเปิดขึ้นมา agent ตัวใหม่ถามว่า "เมื่อวานค้างไว้ตรงไหน" คำตอบของ agent ตัวแรกหายไปแล้ว agent ตัวใหม่ต้องค้นหาสิ่งเดิมใหม่ รันคำสั่งเดิมซ้ำ ถามคนเดิมด้วยคำถามเดิม และเสียเวลาสามสิบนาทีเพื่อกู้คืนสิ่งที่ session ก่อนหน้าทำไว้ในสามสิบวินาทีสุดท้าย

ต้นทุนของ handoff ที่ไม่ดีจะถูกจ่ายซ้ำทุก session ตลอดอายุของงาน วิธีแก้คือ packet ที่ถูกสร้างอัตโนมัติตอนจบ session ซึ่งบันทึกว่าอะไรเปลี่ยนไป เพราะอะไร ลองอะไรไปบ้าง อะไรล้มเหลว อะไรยังค้างอยู่ และควรทำอะไรก่อนในครั้งหน้า

## แนวคิด (The Concept)

```mermaid
flowchart LR
  State[agent_state.json] --> Generator[generate_handoff.py]
  Verdict[verification_report.json] --> Generator
  Review[review_report.json] --> Generator
  Feedback[feedback_record.jsonl] --> Generator
  Generator --> Handoff[handoff.md + handoff.json]
  Handoff --> Next[Next Session]
```

### ฟิลด์ทั้งเจ็ดที่ handoff ทุกตัวต้องมี

| ฟิลด์ | คำถามที่ตอบ |
|-------|---------------------|
| `summary` | ย่อหน้าเดียวที่อธิบายสิ่งที่ทำไปแล้ว |
| `changed_files` | ภาพรวมของ diff |
| `commands_run` | สิ่งที่รันจริง |
| `failed_attempts` | สิ่งที่ลองทำและเหตุผลที่ไม่ได้ผล |
| `open_risks` | สิ่งที่อาจสร้างปัญหาให้ session ถัดไป พร้อมระดับความรุนแรง |
| `next_action` | ขั้นตอนแรกที่เป็นรูปธรรมที่ session ถัดไปจะทำ |
| `verdict_pointer` | path ไปยังรายงานการตรวจสอบและรีวิว |

ฟิลด์ `next_action` คือฟิลด์ที่รับน้ำหนักหลักของ handoff handoff ที่มีทุกอย่างยกเว้น `next_action` ก็เป็นแค่รายงานสถานะ ไม่ใช่ handoff

### handoff ถูกสร้างขึ้น ไม่ได้เขียนด้วยมือ

handoff ที่เขียนด้วยมือคือ handoff ที่จะถูกข้ามไปในวันที่งานหนัก generator อ่าน artifact ใน workbench แล้วสร้าง packet ออกมา หน้าที่ของ agent คือทำให้ workbench อยู่ในสภาพที่ generator สรุปได้ ไม่ใช่เขียนสรุปเอง

### สองรูปแบบ: อ่านโดยคนและอ่านโดยเครื่อง

`handoff.md` คือสิ่งที่คนอ่าน `handoff.json` คือสิ่งที่ agent ตัวถัดไปโหลด ทั้งสองมาจาก artifact ต้นทางชุดเดียวกัน หากสองอย่างไม่ตรงกัน ให้ยึด JSON เป็นหลัก

### การตัด feedback log

`feedback_record.jsonl` ฉบับเต็มอาจมีหลายร้อยรายการ handoff จะเก็บเฉพาะ K รายการสุดท้ายรวมกับทุกรายการที่ exit code ไม่เป็นศูนย์ session ถัดไปจะโหลด log ฉบับเต็มเมื่อจำเป็น แต่ packet ยังคงมีขนาดเล็ก

### ทิ้งสถานะให้สะอาด

handoff อธิบายงาน ส่วนสถานะที่สะอาดทำให้งานกลับมาทำต่อได้ สองอย่างนี้ไม่เหมือนกัน `handoff.md` ที่สมบูรณ์แบบก็ไร้ค่า ถ้า session ถัดไปเปิดขึ้นมาแล้วเจอ diff ที่ใช้แค่ครึ่งเดียว ไฟล์ชั่วคราวที่ agent ลืมไป branch ที่หลงเหลืออยู่ และเทสต์ที่ error ก่อนจะได้รันด้วยซ้ำ agent ตัวถัดไปจะเสียสิบนาทีแรกไปกับการเก็บกวาดของ agent ก่อนหน้า แทนที่จะได้สร้างงาน และต้นทุนนี้จะสะสมทุก session ตลอดอายุของงาน

ดังนั้น session ไม่ได้จบเมื่อฟีเจอร์ทำงานได้ แต่จบเมื่อ workbench อยู่ในสภาพที่ generator สรุปได้ และ session ถัดไปเชื่อถือได้ การเก็บกวาดเป็นเฟสของตัวเอง ทำก่อน handoff และเป็นการตรวจสอบ ไม่ใช่นิสัย เพราะนิสัยคือสิ่งที่จะถูกข้ามไปในวันที่งานหนัก

| การตรวจสอบ | สะอาดหมายความว่า | สกปรกจะขัดขวางเพราะ |
|-------|-------------|----------------------|
| Working tree | ทุกการเปลี่ยนแปลงถูก commit หรือ stash อย่างชัดเจนพร้อมโน้ต | diff ที่ใช้แค่ครึ่งเดียวดูเหมือนงานที่ตั้งใจทำให้ agent ตัวถัดไป |
| Temp artifacts | ไม่มี `*.tmp` โฟลเดอร์ scratch debug print หรือบล็อกโค้ดที่ comment ทิ้งไว้ | ไฟล์หลงเหลือทำให้ diff และความเข้าใจของ agent ตัวถัดไปผิดเพี้ยน |
| Tests | ผ่านทั้งหมด หรือ fail พร้อมระบุความล้มเหลวใน `open_risks` | เทสต์ที่ fail แบบเงียบ ๆ คือกับดักที่ session ถัดไปจะก้าวเข้าไป |
| Feature board | สถานะ `feature_list.json` ตรงกับความจริง (Phase 14 · 36) | บอร์ดที่ไม่อัปเดตจะพา session ถัดไปไปทำงานที่เสร็จแล้ว |
| Branch | อยู่บน branch ที่คาดไว้ ไม่มี detached HEAD ไม่มี orphan branch | branch ผิดทำให้ commit แรกของ session ถัดไปไปลงผิดที่ |

เฟส cleanup จะสร้าง `clean_state.json` ของปัญหาที่ขัดขวาง รายการว่างคือเงื่อนไขเบื้องต้นที่ handoff generator ตรวจสอบก่อนเขียน packet handoff ที่สร้างบน working tree ที่สกปรกไม่ใช่ handoff แต่เป็นงานยุ่งเหยิงที่ส่งต่อมา artifact ทั้งสองทำงานคู่กัน cleanup พิสูจน์ว่า workbench ปลอดภัยที่จะทิ้งไว้ ส่วน handoff พิสูจน์ว่า session ถัดไปรู้ว่าต้องเริ่มตรงไหน

```figure
wb-handoff-packet
```

## ลงมือสร้าง (Build It)

`code/main.py` ทำสิ่งต่อไปนี้:

- loader ที่รวบรวม state, verdict, review และ feedback เข้าเป็น `WorkbenchSnapshot` เดียว
- ฟังก์ชัน `generate_handoff(snapshot) -> (markdown, payload)`
- filter ที่เลือก feedback K รายการสุดท้ายรวมกับทุก exit ที่ไม่ใช่ศูนย์
- demo run ที่เขียน `handoff.md` และ `handoff.json` ไว้ข้างสคริปต์

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์: เนื้อหา handoff ที่พิมพ์ออกมา พร้อมไฟล์ทั้งสองบนดิสก์

## รูปแบบที่ใช้จริงในโปรดักชัน (Production patterns in the wild)

Codex CLI, Claude Code และ OpenCode แต่ละตัวมีวิธี compaction ที่ต่างกัน handoff packet ที่มีโครงสร้างจะวางอยู่บนทั้งสามตัว

**กลยุทธ์ compaction แตกต่างกัน แต่ schema ของ packet ไม่แตกต่าง** POST /v1/responses/compact ของ Codex CLI เป็น AES blob ฝั่งเซิร์ฟเวอร์ที่อ่านไม่ได้ (เส้นทางเร็วสำหรับโมเดลของ OpenAI) ส่วน fallback คือ "handoff summary" ฝั่ง local ที่แนบเป็นข้อความ `_summary` role user Claude Code รัน progressive compaction ห้าขั้นตอนเมื่อ context ถึง 95% OpenCode ซ่อนข้อความตาม timestamp และใช้สรุปด้วย LLM ที่มี 5 หัวข้อ สามกลไกที่ต่างกัน แต่ความต้องการเดียวกัน คือ serialize สิ่งที่เหลือรอดจากการบีบอัดให้เป็น artifact ที่พกพาได้ packet คือ artifact นั้น

**handoff ใน session ใหม่ไม่ใช่ compaction** Compaction ยืด session ออกไป ส่วน handoff ปิด session หนึ่งอย่างเรียบร้อยแล้วเริ่มอันถัดไป กรอบความคิดของ Hermes Issue #20372 (เมษายน 2026) ถูกต้อง เมื่อการบีบอัดในที่เดิมเริ่มทำให้คุณภาพลดลง agent ควรเขียน handoff แบบกระชับ จบ session และกลับมาทำต่อใน context ใหม่ packet คือสิ่งที่ทำให้การเปลี่ยนผ่านนี้ไม่มีต้นทุนสูง ความผิดพลาดคือการบีบอัดต่อไปจนคุณภาพพังทลาย วิธีแก้คือวางงบประมาณให้มี handoff ที่เร็วและสะอาดตั้งแต่ต้น

**handoff ที่ active เพียงหนึ่งอันต่อ branch และหัวข้อ** การประสานงานหลาย agent พังเพราะ handoff ที่ล้าสมัยมากกว่าเพราะ output ของโมเดลที่ไม่ดี ให้ใส่ `branch` `last_known_good_commit` และ `status` ของ `active | superseded | archived` เสมอ handoff ที่ล้าสมัยจะถูกเก็บเข้าคลัง มีเพียงอันที่ active เท่านั้นที่ขับเคลื่อน session ถัดไป นี่คือความแตกต่างระหว่าง handoff ที่เป็นแค่โน้ต กับ handoff ที่เป็น state

**สรุปงานตอน context อยู่ที่ 50-75% ไม่ใช่รอจนชนกำแพง** playbook แบบเขียนด้วยมือ (CLAUDE.md + HANDOVER.md) รายงานผลลัพธ์ดีที่สุดเมื่อ session จบตอนใช้งบ context ที่ 50-75% แทนที่จะเป็น 95% packet generator ทำงานได้สะอาดก่อนที่ artifact จากการบีบอัดจะไปปนเปื้อน state ต้นทาง การเขียนตอน context ยังครบถ้วนนั้นถูกกว่ามาก ส่วนการเขียนตอนที่โมเดลเริ่มหลงทิศทางแล้วจะแพงกว่ามาก

## นำไปใช้ (Use It)

รูปแบบการใช้งานจริง:

- **Session-end hook** runtime จะเรียก generator เมื่อผู้ใช้ปิดแชต packet จะถูกเก็บไว้ใน `outputs/handoff/<session_id>/`
- **PR template** markdown ที่ generator สร้างยังใช้เป็นเนื้อหาของ PR ได้ด้วย ผู้รีวิวอ่านได้โดยไม่ต้องเปิดไฟล์อื่นอีกห้าไฟล์
- **Cross-agent handoff** สร้างด้วยผลิตภัณฑ์หนึ่ง (Claude Code) แล้วทำต่อด้วยอีกตัว (Codex) packet คือภาษากลางที่ทั้งสองเข้าใจ

packet มีขนาดเล็ก สม่ำเสมอ และผลิตได้ถูก การประหยัดต้นทุนจะทบต้นไปทุก session

## นำขึ้นระบบ (Ship It)

`outputs/skill-handoff-generator.md` จะสร้าง generator ที่ปรับตาม path ของ artifact ในโปรเจกต์ end-of-session hook ที่เรียกใช้มัน และ schema `handoff.json` ที่ agent ตัวถัดไปอ่านตอนเริ่มทำงาน

## แบบฝึกหัด (Exercises)

1. เพิ่มฟิลด์ `assumptions_to_validate` ที่แสดงทุกสมมติฐานที่ builder บันทึกไว้แต่ reviewer ให้คะแนนไม่สูงกว่า 1
2. ตัดสรุป feedback แตกต่างกันระหว่างการรันที่ล้มเหลวกับที่ผ่าน และอธิบายเหตุผลที่ไม่สมมาตรนี้
3. ใส่รายการ "คำถามถึงคน" เกณฑ์ใดที่ทำให้คำถามเข้าไปอยู่ใน packet แทนที่จะส่งเป็นข้อความในแชต
4. ทำให้ generator เป็น idempotent คือรันสองครั้งได้ packet เดิม สิ่งใดต้องคงที่เพื่อให้เป็นจริงได้
5. เพิ่มส่วน "prerequisites ของ session ถัดไป" ที่ระบุ artifact ที่ session ถัดไปต้องโหลดก่อนลงมือทำ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Handoff packet | "Session summary" | artifact ที่สร้างขึ้นและมีฟิลด์ทั้งเจ็ด ทั้งในรูปแบบ markdown และ JSON |
| Next action | "What to do first" | ขั้นตอนเดียวที่เป็นรูปธรรมซึ่งเริ่ม session ถัดไป |
| Feedback trim | "Log summary" | ระเบียน K รายการสุดท้ายรวมกับทุก exit ที่ไม่ใช่ศูนย์ |
| Status report | "What we did" | เอกสารที่ไม่มี `next_action`; มีประโยชน์ แต่ไม่ใช่ handoff |
| Verdict pointer | "Receipt" | path ไปยังรายงานการตรวจสอบและรีวิว เพื่อให้ตรวจสอบย้อนกลับได้ |
## อ่านเพิ่มเติม (Further Reading)

- [Anthropic, การออกแบบ harness ที่มีประสิทธิภาพสำหรับ agent ที่ทำงานยาวนาน](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [การส่งต่องาน (handoffs) ใน OpenAI Agents SDK](https://openai.github.io/openai-agents-python/handoffs/)
- [Codex Blog, Context Compaction ของ Codex CLI: สถาปัตยกรรม การตั้งค่า และการจัดการเซสชันที่ยาว](https://codex.danielvaughan.com/2026/03/31/codex-cli-context-compaction-architecture/) — POST /v1/responses/compact และ local fallback
- [Justin3go, ลดความจำที่หนักอึ้ง: Context Compaction ใน Codex, Claude Code, OpenCode](https://justin3go.com/en/posts/2026/04/09-context-compaction-in-codex-claude-code-and-opencode) — การเปรียบเทียบ compaction ของผู้ให้บริการสามราย
- [JD Hodges, Claude Handoff Prompt: วิธีรักษาบริบทข้ามเซสชัน (2026)](https://www.jdhodges.com/blog/ai-session-handoffs-keep-context-across-conversations/) — CLAUDE.md + HANDOVER.md, งบประมาณ context 50-75%
- [Mervin Praison, การจัดการการส่งต่องานในเซสชันการเขียนโค้ดแบบหลาย agent: เริ่ม context ใหม่โดยไม่สูญเสียความต่อเนื่อง](https://mer.vin/2026/04/managing-handoffs-in-multi-agent-coding-sessions-fresh-context-without-losing-continuity/) — กรอบแนวคิดแบบ distributed systems
- [Hermes Issue #20372 — การส่งต่อไปยังเซสชันใหม่อัตโนมัติเมื่อการบีบอัดเริ่มมีความเสี่ยง](https://github.com/NousResearch/hermes-agent/issues/20372)
- [Hermes Issue #499 — ปรับปรุงคุณภาพ Context Compaction ใหม่ทั้งระบบ](https://github.com/NousResearch/hermes-agent/issues/499) — prompt ที่เน้นการส่งต่องาน (handoff) ใน Codex CLI
- [Microsoft Agent Framework, การบีบอัดบริบท (Compaction)](https://learn.microsoft.com/en-us/agent-framework/agents/conversations/compaction)
- [OpenCode, การจัดการ Context และ Compaction](https://deepwiki.com/sst/opencode/2.4-context-management-and-compaction)
- [LangChain, Context Engineering สำหรับ agent](https://www.langchain.com/blog/context-engineering-for-agents)
- ระยะที่ 14 · 34 — ไฟล์สถานะที่ generator อ่าน
- ระยะที่ 14 · 38 — ผลการตรวจสอบยืนยันที่ packet อ้างถึง
- ระยะที่ 14 · 39 — รายงานของผู้รีวิวที่รวมอยู่ใน packet
