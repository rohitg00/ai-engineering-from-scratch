# การเรียกใช้ Skill และการ Routing (Skill Invocation and Routing)

> การเรียกใช้ Skill คือการตัดสินใจเรื่องสิทธิ์ก่อน แล้วจึงตัดสินใจเรื่องความเกี่ยวข้องตามมา คำอธิบาย (description) ที่ดีช่วยให้โมเดลเลือกได้ถูก ส่วนนโยบายที่ดีเป็นตัวกำหนดว่าการเลือกนั้นได้รับอนุญาตหรือไม่

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 13 · 24 (Skill Discovery and Progressive Disclosure)
**Time:** ~105 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่างการเรียกใช้โดยผู้ใช้อย่างชัดเจน (explicit user invocation), การเรียกใช้โดยโมเดลโดยนัย (implicit model invocation), การเรียกใช้โดยแอปพลิเคชัน (application invocation) และการเรียกใช้ Skill จาก Skill อื่น (skill-to-skill invocation)
- สร้างแบบจำลองให้การมองเห็นของมนุษย์และสิทธิ์ของโมเดลเป็นมิตินโยบายที่แยกอิสระต่อกัน
- เขียนคำอธิบายสำหรับ routing ที่มีทั้งเงื่อนไขกระตุ้นเชิงบวก (positive triggers) และขอบเขตกรณีที่ใกล้เคียงแต่ไม่ใช่ (near-miss boundaries)
- แยกการตรวจสอบสิทธิ์ (eligibility), การเลือก (selection), การเปิดใช้งาน (activation), การผูกอาร์กิวเมนต์ (argument binding) และการรันจริง (execution) ออกจากกันในการ trace และการทดสอบ
- ปรับฟิลด์การเรียกใช้ที่ขึ้นกับ runtime โดยไม่นำเสนอว่าเป็น frontmatter ที่พกพาได้

## ปัญหา (The Problem)

คุณติดตั้ง Skill `database-migration` ผู้ใช้สามารถรันได้ด้วยการเรียกชื่อ แต่โมเดลก็เห็นคำอธิบายของมันและเลือกใช้เมื่อมีคนถามคำถามทั่วไปเกี่ยวกับฐานข้อมูล Skill นั้นจึงเสนอการเปลี่ยน schema ทั้งที่งานนั้นต้องการแค่คำอธิบาย

คุณเพิ่ม `user-invocable: false` โดยคาดว่าจะช่วยบล็อกไม่ให้คนรันด้วยตัวเอง แต่ใน runtime อื่นฟิลด์นั้นถูกละเลย คุณเพิ่ม `disable-model-invocation: true` โดยคาดว่า Skill จะหายไปโดยสิ้นเชิง แต่ใน runtime ที่เข้าใจฟิลด์นั้น ผู้ใช้ก็ยังเรียกใช้อย่างชัดเจนได้อยู่

ชื่อฟิลด์ไม่ได้มีปัญหาอะไร ปัญหาอยู่ที่โมเดล "ผู้ใช้มองเห็นได้" "โมเดลเลือกได้" "แอปพลิเคชันโหลดล่วงหน้าได้" และ "เครื่องมือภายในสามารถรันได้" เป็นข้อเท็จจริงที่แยกกัน ค่า boolean เดียวชื่อ `invocable` ไม่สามารถแสดงทั้งหมดนี้ได้

Routing มีความล้มเหลวอีกรูปแบบหนึ่ง ถ้าคำอธิบายคลุมเครือ Skill หลายตัวจะดูเหมาะสมไปพร้อมกัน ถ้าคำอธิบายยัดคีย์เวิร์ดเต็มไปหมด งานที่ไม่เกี่ยวข้องก็จะไปกระตุ้นให้ Skill ทำงาน แค็ตตาล็อกจึงเป็นอินเทอร์เฟซเชิงความน่าจะเป็น ต้องกระชับพอให้พอดีกับบริบท และเฉพาะเจาะจงพอให้ route ได้ถูกต้อง
## แนวคิดหลัก (The Concept)

### มีห้าช่องทางที่เริ่มวงจรชีวิตได้

| ผู้เรียกใช้ | รูปแบบการเรียกใช้ | การใช้งานทั่วไป | ความเสี่ยงหลัก |
|---|---|---|---|
| ผู้ใช้ที่เป็นมนุษย์ | ระบุชื่อ skill ใน UI หรือ prompt | เลือก workflow อย่างตั้งใจ | ผู้ใช้คาดหวังความพร้อมใช้งานหรือสิทธิ์ที่ host ไม่ได้ให้ |
| โมเดลหรือ autonomous agent | เลือกรายการจาก catalog ตามบริบทของงาน | ขั้นตอนผู้เชี่ยวชาญแบบอัตโนมัติ | การ routing ที่ให้ผลบวกลวง |
| แอปพลิเคชัน | เปิดใช้งานหรือ preload skill ผ่านโค้ดขณะรัน | workflow ของผลิตภัณฑ์ที่ตายตัว | การผูกติดกับ host ตัวใดตัวหนึ่งโดยซ่อนอยู่ |
| skill หรือ subagent อื่น | ร้องขอ skill ที่ระบุแน่นอนเป็น dependency ของ workflow | การประกอบรวมกัน | วงจรวนซ้ำ dependency ที่หายไป หรือบริบทรั่วไหล |
| evaluation harness | เปิดใช้งาน skill ที่ระบุแน่นอนภายใต้สถานการณ์ที่กำหนดไว้ | การวัดผลที่ทำซ้ำได้ | ทดสอบ skill แต่โดยไม่ตั้งใจข้ามนโยบายใช้งานจริงที่กำลังศึกษาอยู่ |

สเปค Agent Skills ที่พกพาได้กำหนดแพ็กเกจไว้ แต่ไม่ได้กำหนดมาตรฐาน UI แบบ slash command สากล, flag สำหรับ implicit routing, application API หรือ lifecycle ของ subagent ไว้เป็นมาตรฐานเดียว

### ห้าขั้นตอนของการเรียกใช้

```figure
skill-invocation-stages
```

ใช้คำเหล่านี้ให้ถูกต้องตามความหมาย:

- **Eligible** หมายถึง นโยบายอนุญาตให้ผู้เรียกใช้นี้ร้องขอ skill ได้
- **Selected** หมายถึง ผู้ใช้ระบุชื่อไว้ หรือ router ตัดสินว่าเกี่ยวข้อง
- **Activated** หมายถึง คำสั่งของมันเข้าไปอยู่ในบริบทการทำงานแล้ว
- **Executing** หมายถึง เอเจนต์เริ่มทำงานของโมเดลหรือเครื่องมือภายใต้คำสั่งเหล่านั้นแล้ว
- **Completed** หมายถึง output ผ่านการตรวจสอบความสำเร็จที่เป็นอิสระ

trace ที่บันทึกเฉพาะ `skill_used=true` จะซ่อนจุดขอบเขตที่ความล้มเหลวเกิดขึ้น

### การเรียกใช้โดยมนุษย์และโมเดลสร้างเมทริกซ์ 2x2

| มนุษย์เรียกใช้ได้ | โมเดลเรียกใช้ได้ | โหมด | ตัวอย่างที่เหมาะสม |
|:---:|:---:|---|---|
| ได้ | ได้ | ใช้ร่วมกัน | อธิบายโค้ด, วางแผนการทดสอบ, รีวิวเอกสาร |
| ได้ | ไม่ได้ | เฉพาะมนุษย์ | เตรียมการเผยแพร่, ส่งออกข้อมูลการเรียกเก็บเงิน, แผนการล้างข้อมูลที่ทำลายได้ |
| ไม่ได้ | ได้ | เฉพาะโมเดล | สไตล์ไกด์ภายใน, เอกสารอ้างอิงโดเมน, ขั้นตอนการซัพพอร์ตอัตโนมัติ |
| ไม่ได้ | ไม่ได้ | ปิดใช้งานหรือเฉพาะแอปพลิเคชัน | การ rollout แบบเป็นขั้นตอน, แพ็กเกจที่เลิกใช้แล้ว, การ preload ผ่านโปรแกรม |

เมทริกซ์นี้เป็นโมเดลนโยบาย ไม่ใช่ YAML มาตรฐาน

host ตัวหนึ่งในปัจจุบันใช้ `disable-model-invocation: true` สำหรับแถวที่มนุษย์เรียกได้อย่างเดียว และ `user-invocable: false` สำหรับแถวที่โมเดลเรียกได้อย่างเดียว ค่าเริ่มต้นคือทั้งสองอย่าง host อีกตัวใช้ `agents/openai.yaml` คู่กับ `allow_implicit_invocation: false` เพื่อคงการเรียกใช้แบบระบุชื่อไว้ พร้อมปิดการเลือกแบบโดยนัย เหล่านี้คือ runtime adapter host ที่ไม่รู้จักอาจเพิกเฉยต่อค่าเหล่านี้ก็ได้

รายละเอียดที่ทำให้สับสนนั้นสำคัญ: `user-invocable: false` ไม่ได้หมายความว่า "โมเดลใช้ตัวนี้ไม่ได้" แต่หมายถึงการตัดการเรียกใช้โดยตรงจากผู้ใช้ใน host ที่กำหนดค่านั้นไว้ `disable-model-invocation: true` ไม่ได้หมายความว่า "skill ถูกปิดใช้งาน" แต่หมายถึงการตัดการเลือกที่โมเดลเริ่มเองออกไป ในขณะที่ผู้ใช้ยังเข้าถึงได้อย่างชัดเจนอยู่

### การเรียกใช้แบบระบุชื่อให้ความสำคัญกับตัวตนก่อน

การเรียกใช้แบบระบุชื่อจะส่งตัวตนเข้ามาโดยตรง:

```text
/release-readiness v2.4.0
```

หรือ:

```text
release-readiness check v2.4.0 without publishing
```

อินเทอร์เฟซ Codex ปัจจุบันระบุ `/skills` สำหรับการเลือก และชื่อ skill แบบธรรมดาในคำขอสำหรับการเรียกใช้แบบระบุชื่อ Claude Code ระบุ `/skill-name` และการขยาย argument ตาม host เฉพาะ ไวยากรณ์ที่แน่นอน การมองเห็นในเมนู กฎการใส่เครื่องหมายคำพูด และการขยายตัวแปร เป็นหน้าที่ของ host

คำขอแบบระบุชื่อยังต้องผ่านนโยบายอยู่ การระบุชื่อ skill ไม่ควรข้ามสิทธิ์ที่ขาดหาย ข้อจำกัดของ workspace ด่านการอนุมัติ หรือการแยกส่วนระหว่างรัน

### การเรียกใช้แบบโดยนัยให้ความสำคัญกับคำอธิบายก่อน

สำหรับ implicit routing โมเดลจะเห็น metadata ของ catalog ก่อน ไม่ใช่เนื้อหาทั้งหมด ดังนั้นคำอธิบายจึงเป็นอินเทอร์เฟซสำหรับการ routing ของ skill

แบบอ่อน:

```yaml
description: Helps with releases.
```

กว้างเกินไป:

```yaml
description: Use for release, version, package, build, deploy, publish, tag, changelog, GitHub, CI, or software tasks.
```

มีขอบเขตชัดเจน:

```yaml
description: Inspect an already prepared release candidate and produce a readiness report. Use when the user asks whether a version, tag, package, or image is ready to publish; do not use for ordinary build failures or feature development.
```

เวอร์ชันที่มีขอบเขตชัดเจนประกอบด้วย:

1. **ความสามารถ:** ตรวจสอบตัวเลือกที่เตรียมไว้
2. **Output:** รายงานความพร้อม
3. **ขอบเขตเชิงบวก:** ถามว่า release artifact พร้อมหรือไม่
4. **ขอบเขตเชิงลบ:** การ build และพัฒนาทั่วไปอยู่นอกขอบเขต

ขอบเขตเชิงลบมีประโยชน์เมื่อสอง skill ที่อยู่ใกล้กันใช้คำศัพท์ร่วมกัน แต่ไม่ได้มาแทนที่ near-miss eval

### Routing คือการจำแนกประเภทที่มีตัวเลือกไม่ตัดสิน

สมมติว่ามี skill `s` และคำขอ `x` ลองนึกภาพคะแนนของ router:

```text
score(s, x) = capability_match + trigger_match + context_match - exclusion_match - ambiguity_penalty
```

การให้คะแนนที่แน่นอนอาจเป็นการตัดสินใจของ LLM ไม่ใช่การคำนวณเลขคณิตก็ได้ หลักการเชิงวิศวกรรมยังคงใช้ได้: การเลือกต้องชนะทั้ง threshold และ skill คู่แข่ง เมื่อหลักฐานอ่อน ให้ไม่ตัดสิน

```figure
skill-routing-abstention
```

สำหรับ skill ที่มีผลกระทบสูง implicit routing อาจไม่เหมาะสม แม้คำอธิบายจะดีก็ตาม ให้ใช้นโยบายแบบมนุษย์เท่านั้นเมื่อต้นทุนของผลบวกลวงสูงกว่าความสะดวกของการเลือกอัตโนมัติ

### ต้องตรวจสิทธิ์ก่อนการจัดอันดับ

อย่าให้คะแนนทุก skill ที่พบ เลือกตัวที่ตรงที่สุด แล้วค่อยตรวจนโยบายของ skill นั้นทีหลัง เพราะหาก top match ถูกบล็อก จะทำให้ตัวเลือกที่มีสิทธิ์แต่คะแนนต่ำกว่าไม่ได้รับการพิจารณาโดยไม่ถูกต้อง

ใช้ลำดับนี้สำหรับ implicit routing:

1. กรอง skill ที่พบตามผู้เรียกใช้และ host adapter ที่ใช้งานอยู่
2. ให้คะแนนเฉพาะตัวเลือกที่มีสิทธิ์
3. เลือกตัวที่ตรงที่สุดในบรรดาตัวที่มีสิทธิ์ หากผ่าน threshold และกฎเรื่องความกำกวม
4. ไม่ตัดสินเมื่อไม่มีตัวเลือกที่มีสิทธิ์ หรือไม่มีคะแนนที่แข็งแรงพอ

สมมติว่า `incident-triage` ให้คะแนน `0.80` แต่ host extension ของมันปิดการเรียกใช้โดยโมเดล ส่วน `incident-review` ให้คะแนน `0.55` และอนุญาตให้โมเดลเรียกใช้ได้ router ควรประเมิน `incident-review` ว่าเป็นตัวเลือกที่มีสิทธิ์และดีที่สุด ไม่ควรเลือก `incident-triage` ปฏิเสธมัน แล้วหยุดทำงาน

ลำดับนี้ยังช่วยไม่ให้การเปลี่ยนนโยบายไปเปลี่ยนความหมายของคะแนนความเกี่ยวข้อง การมีสิทธิ์กำหนดชุดตัวเลือก ความเกี่ยวข้องจัดอันดับชุดนั้น

### Routing eval ต้องมี near miss

กรณีเชิงบวกพิสูจน์ recall:

```json
{"prompt":"Is version 2.4.0 ready to publish?","expected":"release-readiness"}
```

กรณีเชิงลบที่ชัดเจนพิสูจน์ precision ขั้นพื้นฐาน:

```json
{"prompt":"Explain rotary position embeddings.","expected":null}
```

near miss เผยคุณภาพของขอบเขต:

```json
{"prompt":"Why did today's package build fail?","expected":"build-diagnostics"}
```

near miss นี้มี `package` และ `build` ร่วมกับ release skill แต่อยู่ในหมวดอื่น ชุดทดสอบ routing ที่มีแต่กรณีเชิงบวกที่ชัดเจนและกรณีเชิงลบที่ไม่เกี่ยวข้องจะประเมินคุณภาพสูงเกินจริง

### Argument มีสามรูปแบบการแทนค่า

argument ของการเรียกใช้ต้องข้ามขอบเขตหลายชั้น:

```figure
skill-argument-boundaries
```

ที่ขอบเขตแต่ละชั้น ให้รักษาเจตนาไว้โดยไม่ปฏิบัติต่อข้อความเหมือนโค้ด

- parser ของ host เป็นผู้กำหนดไวยากรณ์คำสั่งและการใส่เครื่องหมายคำพูด
- skill จะได้รับข้อความหรือตัวแปรที่ผูกไว้ตามกฎของ host
- คำสั่งจะตรวจสอบค่าที่จำเป็นและค่าเริ่มต้น
- การเรียกใช้ tool จะแปลงค่าให้เป็น typed schema และตรวจสอบซ้ำ

อย่าแทรก argument ดิบลงในคำสั่ง shell ควรใช้สคริปต์ที่เรียกด้วย argument vector หรือ typed MCP tool จะดีกว่า

### การเรียกใช้จากแอปพลิเคชันคือการจัดการเวิร์กโฟลว์อย่างชัดเจน

ผลิตภัณฑ์สามารถเปิดใช้งาน skill ได้ เพราะ workflow ของมันรู้ประเภทงานอยู่แล้ว ตัวอย่างเช่น บริการรีวิว pull request สามารถ preload `pull-request-risk-review` หลังจากที่ผู้ใช้กด Review

วิธีนี้ตัดความไม่แน่นอนของการ routing ออกไป แต่ก็สร้าง dependency กับ runtime API ให้เก็บ adapter นั้นไว้นอกส่วนเนื้อหาที่พกพาได้:

```figure
skill-host-adapter
```

skill ควรยังอ่านเข้าใจได้เมื่อถูกเปิดโดย client อื่นที่เป็นไปตามมาตรฐาน

### การเรียกใช้ระหว่าง skill คือขอบเขตที่คล้าย tool

สมมติว่า `release-readiness` ร้องขอ `security-change-review` เมื่อไฟล์ dependency มีการเปลี่ยนแปลง

ผู้เรียกใช้ควรระบุ:

- ตัวตนของ skill เป้าหมาย;
- งานที่มีขอบเขตชัดเจนและ path ของ artifact;
- สัญญาการตอบกลับที่คาดหวัง;
- เหตุผลในการเรียกใช้;
- ทางเลือกสำรองหากใช้งานไม่ได้;
- กฎความลึกสูงสุดหรือกฎการป้องกันวงจรวนซ้ำ

```json
{
  "target_skill": "security-change-review",
  "task": "Review dependency changes in the candidate diff",
  "inputs": ["artifacts/release.diff"],
  "expected": "risk-report.json",
  "max_depth": 2
}
```

skill ที่สองไม่ได้ถูกวางลงใน skill แรกแบบไม่ตรวจสอบ host เป็นผู้ตัดสินว่าจะเปิดใช้งานอย่างไร และจะแชร์บริบทหรือไม่ รันใน fork หรือส่งผลกลับมาผ่านผลลัพธ์ของ tool

### วงจรชีวิตของบริบทขึ้นอยู่กับ host

หลังจากเปิดใช้งานแล้ว เนื้อหาของ skill อาจคงอยู่ในบทสนทนา ถูกสรุประหว่าง compaction หรือรันในบริบทที่มอบหมายต่อ สิทธิ์การใช้ tool อาจอยู่แค่หนึ่ง turn ขณะที่คำสั่งคงอยู่นานกว่า subagent อาจได้รับ skill โดยไม่มีประวัติทั้งหมดของ parent

อย่าเขียน skill ที่พึ่งพาสมมติฐานเรื่องอายุที่มองไม่เห็น ให้เก็บ output ที่ต้องคงอยู่ไว้ในไฟล์หรือ typed state ทำให้การเข้ามาใหม่ปลอดภัย และระบุให้ชัดว่าต้องโหลดอะไรซ้ำหลังจากถูกขัดจังหวะ

```markdown
On resume, read `artifacts/release-readiness.json` if it exists.
Revalidate the candidate commit before continuing.
Do not repeat an external write whose idempotency key is already recorded.
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` เขียนนโยบายและการ routing เป็น adapter แยกกัน

โมเดลประกอบด้วย:

- `Actor` สำหรับผู้เรียกใช้ที่เป็นมนุษย์ โมเดล autonomous agent แอปพลิเคชัน skill และ harness;
- `SkillMetadata` สำหรับตัวตนของการ routing;
- `InvocationPolicy` สำหรับเมทริกซ์มนุษย์/โมเดล;
- `InvocationRequest` และ `InvocationDecision` สำหรับ input และ outcome ที่ตามรอยได้;
- `CorePolicyAdapter` สำหรับพฤติกรรมที่พกพาได้โดยไม่มี host extension;
- `ExtensionPolicyAdapter` สำหรับฟิลด์ runtime ที่รู้จัก;
- `build_invocation_matrix(policy)` สำหรับมุมมอง 2x2;
- `route_request(skills, request, adapter)` สำหรับการกรองสิทธิ์ก่อนการจัดอันดับความเกี่ยวข้อง การเลือก และการปฏิเสธ

รันมัน:

```bash
cd phases/13-tools-and-protocols/25-skill-invocation-and-routing
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

เดโมจะพิมพ์เมทริกซ์หนึ่งชุดและผลการตัดสินใจสำหรับช่องทางที่มนุษย์เรียกแบบระบุชื่อ โมเดลเรียกแบบโดยนัย autonomous agent แอปพลิเคชัน การประกอบ skill และ harness ผลลัพธ์ของ extension adapter แสดงให้เห็นว่า top lexical match ที่ถูกบล็อกจะถูกตัดออกก่อนที่ตัวเลือกอื่นที่มีสิทธิ์จะถูกจัดอันดับ นอกจากนี้ยังมี allowlist ที่ตรงกับชื่อเป๊ะ ไม่ต้องใช้ model API ตัว router แบบกำหนดผลแน่นอนมีไว้เพื่อให้เห็นขอบเขตของนโยบายได้ชัดเจน ไม่ได้อ้างว่าการจับคู่คำศัพท์เลียนแบบการ routing ของโมเดลจริงในระบบ production

### ทำไม core และ extension adapter จึงแยกกัน

หาก parser ตัวเดียวกำหนดความหมายให้ทุกฟิลด์ frontmatter ที่พบ มันจะเผลอยกระดับ convention ของ runtime ให้กลายเป็นมาตรฐานปลอมโดยไม่รู้ตัว การแยก adapter บังคับให้ผู้เรียกใช้ระบุว่า host semantics ใดกำลังทำงานอยู่

`CorePolicyAdapter` ใช้เฉพาะนโยบายที่แอปพลิเคชันจัดหาให้ ส่วน `ExtensionPolicyAdapter` รู้จักชุดฟิลด์ของ host ที่ระบุไว้อย่างชัดเจน และบันทึกว่าฟิลด์ใดเปลี่ยนการตัดสินใจ
## ใช้งาน (Use It)

เขียน invocation contract ก่อนเผยแพร่ skill:

```yaml
actors:
  human: allow
  model: deny
  application: allow
  skill: deny
explicit_name: release-readiness
arguments:
  candidate: required
  publish: fixed_false
ambiguity: ask_user
missing_dependency: stop
context:
  durable_state: artifacts/release-readiness.json
  max_composition_depth: 2
```

contract นี้เป็นเอกสารออกแบบสำหรับ adapter และ test ไม่ใช่ frontmatter ที่พกพาข้ามระบบได้ `SKILL.md` เว้นแต่จะมีมาตรฐานรองรับอย่างเป็นทางการ

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง bundle `skill-invocation-router` ประกอบด้วย invocation-model reference, host policy ตัวอย่าง และ CLI แบบไม่ execute ที่ประเมินคำขอเดียวจาก human, model, autonomous-agent, application, skill-composition หรือ harness แล้วคืนค่า JSON decision ที่มี channel, adapter, score และ reason

CLI สำหรับคำขอเดียวเป็นเพียง policy probe ไม่ใช่การประเมิน trigger แบบเต็มรูปแบบ ให้ใช้ชุดตัวอย่าง positive และ near-miss ที่มีป้ายกำกับใน Lesson 27 เพื่อคำนวณ confusion counts, precision, recall และความเสถียรเมื่อรันซ้ำ

## แบบฝึกหัด (Exercises)

1. สร้างแถวทั้งสี่ของตาราง human/model matrix และเขียนกรณีการใช้งานที่ถูกต้องหนึ่งกรณีสำหรับแต่ละแถว
2. เพิ่ม application-only activation ให้ `CorePolicyAdapter` พิสูจน์ว่า human และ model caller ยังคงถูกปฏิเสธ
3. เขียน near miss สิบรายการสำหรับ deployment skill แต่ละ prompt ต้องใช้คำศัพท์ร่วมกับ skill แต่ต้องอยู่ในอีก workflow หนึ่ง
4. เพิ่ม ambiguity margin ระหว่างคะแนน routing สองอันดับแรก คืนค่า `ask` เมื่อ margin แคบเกินไป
5. เพิ่มความลึกสูงสุดของการ composition สำหรับคำขอ skill-to-skill และตรวจจับ cycle ของ skill สองตัว
6. รันชุดตัวอย่างที่มีป้ายกำกับชุดเดียวกันผ่าน core adapter และ extension adapter อธิบายทุกการตัดสินใจที่เปลี่ยนไป

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|---|---|---|
| Explicit invocation | "Slash command" | ผู้กระทำระบุตัวตนของ skill โดยตรง ภายใต้ policy |
| Implicit invocation | "โมเดลเป็นคนเลือก" | router เลือกจาก catalog metadata ที่มีสิทธิ์ โดยอิงจากบริบทของงาน |
| User-invocable | "มนุษย์ใช้ได้" | คุณสมบัติของเมนูหรือการเรียกใช้โดยตรงที่ขึ้นกับ host ไม่ใช่ field พื้นฐานของ core |
| Model-invocable | "Agent ใช้ได้" | สิทธิ์ในการถูกเลือกโดยโมเดลแบบ implicit ภายใต้ host policy |
| Invocation adapter | "Frontmatter parser" | โค้ดที่แมป field และ API ของ host ไปเป็น policy model ที่ประกาศไว้ |
| Near miss | "Hard negative" | คำขอที่ไม่ควร trigger แต่คล้ายกับ input ที่ skill ตั้งใจรับ |
| Abstention | "ไม่มี skill ถูกเลือก" | ผลลัพธ์ของ routing ที่ตั้งใจไม่เลือกเมื่อไม่มีหลักฐานหรือคลุมเครือ |

## อ่านเพิ่มเติม (Further Reading)

- [Optimizing skill descriptions](https://agentskills.io/skill-creation/optimizing-descriptions) สำหรับ positive trigger, ความเฉพาะเจาะจง และการประเมินผล
- [Evaluating skills](https://agentskills.io/skill-creation/evaluating-skills) สำหรับการออกแบบ eval ของ trigger และ output
- [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills) สำหรับตัวควบคุม explicit และ implicit invocation ของ Codex ในปัจจุบัน
- [Claude Code skills](https://code.claude.com/docs/en/skills) สำหรับ `user-invocable`, `disable-model-invocation`, arguments และ delegated context ของ host หนึ่งตัว
