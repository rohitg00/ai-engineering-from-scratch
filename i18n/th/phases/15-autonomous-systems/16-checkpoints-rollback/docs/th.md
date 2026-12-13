# Checkpoint และ Rollback (Checkpoints and Rollback)

> ทุกการเปลี่ยนสถานะของ graph จะถูกบันทึกถาวร เมื่อ worker crash lease ของมันจะหมดอายุ และ worker ตัวอื่นจะรับงานต่อจาก checkpoint ล่าสุด Cloudflare Durable Objects เก็บสถานะข้ามหลายชั่วโมงหรือหลายสัปดาห์ Propose-then-commit (บทเรียนที่ 15) กำหนดแผน rollback ให้กับแต่ละ action การตรวจสอบหลัง action (post-action verification) ช่วยปิดวงจร EU AI Act Article 14 บังคับให้ระบบความเสี่ยงสูงต้องมีการกำกับดูแลโดยมนุษย์อย่างมีประสิทธิผล ในทางปฏิบัติหมายความว่า checkpoint ต้องสืบค้นได้ rollback ต้องผ่านการซ้อม และ audit trail ต้องอยู่รอดข้ามการ deploy โหมดความล้มเหลวที่อันตรายที่สุดคือ หากไม่มี idempotency key และการตรวจ precondition การ retry หลังความล้มเหลวชั่วคราวอาจทำให้ action ที่อนุมัติไปแล้วถูกรันซ้ำสองครั้ง และ post-action verification คือสิ่งที่จับกรณีนี้ได้

**Type:** Learn
**Languages:** Python (stdlib, checkpoint and rollback state machine), TypeScript
**Prerequisites:** Phase 15 · 12 (Durable execution), Phase 15 · 15 (Propose-then-commit)
**Time:** ~60 minutes

## ปัญหา (The Problem)

Durable execution (บทเรียนที่ 12) ทำให้ agent ที่ crash สามารถกลับมาทำงานต่อได้ Propose-then-commit (บทเรียนที่ 15) ทำให้ action ที่ได้รับอนุมัติตรวจสอบย้อนหลังได้ บทเรียนนี้นำทั้งสองอย่างมารวมกัน: จะเกิดอะไรขึ้นเมื่อ action ที่อนุมัติแล้วรันได้เพียงบางส่วน แล้ว crash และกลับมาทำงานต่อ? rollback จะรันเมื่อไร และรันกับสถานะอะไร?

ระบบจริงแต่ละตัวเชื่อมส่วนนี้ต่างกัน:

- **LangGraph** บันทึก checkpoint ของทุกการเปลี่ยนสถานะของ graph ลง PostgreSQL เมื่อ worker crash lease จะถูกปล่อย และ worker ตัวอื่นจะทำงานต่อจาก checkpoint ล่าสุด workflow จะหยุดรอที่ `interrupt()` ซึ่งตัวมันเองก็ถูกบันทึกถาวรเช่นกัน
- **Cloudflare Durable Objects** เก็บสถานะรายคีย์ข้ามหลายชั่วโมงหรือหลายสัปดาห์ โดยวางการคำนวณไว้ในที่เดียวกับ storage สำหรับ action ที่ได้รับอนุมัติ
- **Microsoft Agent Framework** เปิดให้ใช้ primitive `Checkpoint` ใน workflow API การ replay ร่วมกับ idempotency ครอบคลุมเรื่อง retry

ในทุกกรณี การผสมผสานที่ใช้ได้จริงคือ: idempotency key (ป้องกันการรันซ้ำ) + การตรวจ precondition (สถานะยังเป็นแบบเดียวกับที่เราอนุมัติไว้) + post-action verify (side effect เกิดขึ้นจริง) + rollback เมื่อ verify ไม่ผ่าน

## แนวคิด (The Concept)

### ทุกการเปลี่ยนสถานะถูกบันทึกถาวร

การเปลี่ยนสถานะของ graph คือทุกขั้นตอนที่ย้าย workflow จากสถานะที่มีชื่อหนึ่งไปอีกสถานะหนึ่ง การเขียนแบบง่ายจะบันทึกถาวรเฉพาะที่จุด commit บางจุด ส่วนการเขียนระดับ production จะบันทึกทุกการเปลี่ยนสถานะ ต้นทุน (การเขียนเพิ่มเล็กน้อย) ถือว่าน้อยเมื่อเทียบกับความน่าเชื่อถือที่ได้ (replay เริ่มได้จากทุกจุด และการกู้คืนด้วย lease ทำได้แม่นยำ)

### การกู้คืนด้วย lease

เมื่อ worker crash workflow ไม่ได้หายไป เพียงแต่ lease (สิทธิ์ชั่วคราวที่ระบุว่า worker ตัวนี้กำลังรัน run นี้อยู่) หมดอายุลง จากนั้น worker ตัวอื่นจะรับ checkpoint ล่าสุดไปทำต่อ กลไก lease คือสิ่งที่ช่วยให้ระบบ production ผ่าน rolling deploy ได้โดยไม่เสียงานที่กำลังรันอยู่

### Idempotency ร่วมกับ precondition

Idempotency อย่างเดียวไม่เพียงพอ ลองพิจารณา: workflow หนึ่งได้รับอนุมัติให้ "โอนเงิน $100 from A to B when balance > $1000" workflow ถูก commit แล้ว crash ระหว่างรัน และกลับมาทำงานต่อ ถ้าตรวจแค่ idempotency key และรันต่อ การโอนจะเกิดขึ้นครั้งเดียว (ถูกต้อง) แต่ลองคิดว่าระหว่าง crash กับ resume ยอดเงินของ A ลดลงเหลือ $500 จาก workflow อื่น การตรวจ idempotency ยังผ่าน แต่ precondition ไม่ผ่าน หากไม่มีการตรวจ precondition เราจะปล่อยให้เกิดยอดเบิกเกินบัญชี

ทุก action ที่มีผลตามมาต้องมีทั้งสองอย่าง:

- **Idempotency key**: ป้องกันการรันซ้ำ
- **การตรวจ precondition**: ยืนยันว่าสถานะยังสอดคล้องกับสิ่งที่ได้รับอนุมัติ

### Post-action verification

"tool คืนค่า 200" ไม่ถือเป็นการ verify การ verify จริงต้องอ่านสถานะของเป้าหมายซ้ำ แล้วยืนยันว่า side effect เกิดขึ้นจริง รูปแบบที่ใช้:

- อัปเดตฐานข้อมูล: `UPDATE ... RETURNING *` แล้ว assert ว่าแถวที่ได้ตรงกับสถานะที่ตั้งใจไว้
- ส่งอีเมล: ตรวจโฟลเดอร์ sent ว่ามีข้อความที่ตรงกับ message ID หลังส่ง
- เขียนไฟล์: อ่านไฟล์กลับมาแล้วคำนวณ hash
- เรียก API: เรียก `GET` ติดตามไปที่ resource เป้าหมาย

หาก verify ไม่ผ่าน แปลว่า workflow อยู่ในสถานะที่รู้แล้วว่าเสียหาย และ rollback จะเริ่มทำงาน

### แผน rollback

ทุก action ที่มีผลตามมาใน propose-then-commit (บทเรียนที่ 15) ต้องมีแผน rollback ประเภทของ rollback:

- **In-band rollback**: ย้อน side effect โดยตรง (`DELETE` หลัง `INSERT`, `Send-correction-email` หลังส่ง)
- **Compensating transaction**: action ใหม่ที่ล้างผลของ action เดิม (รูปแบบ SAGA มาตรฐาน)
- **Out-of-band rollback**: แจ้งเตือนมนุษย์ หยุด workflow และทิ้งสถานะที่เสียหายไว้ให้ตรวจสอบ

No-op rollback ("เราย้อนสิ่งนี้ไม่ได้") ต้องระบุชัดเจนใน proposal action ที่ไม่มี rollback ต้องใช้ HITL ที่เข้มขึ้นตอน commit (challenge-and-response ในบทเรียนที่ 15)

### การตีความ EU AI Act Article 14 ในเชิงปฏิบัติ

Article 14 กำหนดให้ระบบความเสี่ยงสูงต้องมี "การกำกับดูแลโดยมนุษย์อย่างมีประสิทธิผล" ในเชิงปฏิบัติ ผู้พัฒนาตีความว่า:

- ผู้ตรวจสอบ (auditor) สืบค้น checkpoint ได้
- rollback ผ่านการซ้อม (ทดสอบแบบ end-to-end อย่างน้อยหนึ่งครั้ง)
- audit trail อยู่รอดข้ามการ deploy (checkpoint backend ไม่ใช่ที่เก็บชั่วคราว)
- เมื่อ verification ล้มเหลวต้องมีการแจ้งเตือน ไม่ใช่แค่บันทึก log เงียบ ๆ

workflow ที่ crash กลางการ commit แล้วกลับมาทำงานต่อและทำ side effect จนเสร็จโดยไม่มีเส้นทาง verify + rollback จะไม่ผ่านการทดสอบตาม Article 14

### โหมดความล้มเหลวที่อันตราย: การรันซ้ำ (double-execute)

เหตุการณ์ production ที่พบบ่อยที่สุดในด้านนี้:

1. action ได้รับอนุมัติ พร้อม idempotency key k
2. การ commit เริ่มทำงาน รันสำเร็จ และคืนค่า 200
3. workflow crash ก่อนบันทึกสถานะ "committed"
4. workflow กลับมาทำงานต่อ เห็นสถานะ "approved แต่ยังไม่ committed" จึงรันซ้ำ
5. side effect เกิดขึ้นสองครั้ง

วิธีแก้: บันทึก intent แบบ "in-flight" ก่อนรัน แล้วรันโดยใช้ idempotency key และทำเครื่องหมาย "committed" ก็ต่อเมื่อ post-action verification สำเร็จแล้วเท่านั้น หาก action รันไปแล้วแต่การเขียนสถานะล้มเหลว คุณจะรู้ว่าต้อง verify และ (ถ้าจำเป็น) รันใหม่ หากการเขียนสถานะสำเร็จแต่ action ล้มเหลว คุณจะ verify และรันเพียงครั้งเดียวผ่านเส้นทางการกู้คืน

```figure
checkpoint-replay
```

## ใช้งานจริง (Use It)

`code/main.py` เขียน workflow ที่มี checkpoint พร้อม idempotency, precondition, verify และ rollback ตัว driver จำลองสี่สถานการณ์: รันปกติ, retry หลัง crash (idempotency จับได้), precondition ไม่ผ่าน (workflow ยกเลิกโดยไม่รัน action), verify ไม่ผ่าน (rollback ทำงาน)

## นำไปใช้จริง (Ship It)

`outputs/skill-rollback-rehearsal.md` ออกแบบการทดสอบซ้อม rollback สำหรับ workflow ที่เสนอ และตรวจสอบ checkpoint backend ว่าเก็บ audit trail ไว้ถาวรหรือไม่

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แล้วตรวจสอบทั้งสี่สถานการณ์ สำหรับกรณี crash ระหว่าง commit ให้ยืนยันว่า action รันเพียงครั้งเดียวตลอดการ retry

2. ปรับรูปแบบ "ทำเครื่องหมายว่าเสร็จก่อนแล้วค่อยทำ" ให้การเขียนสถานะเกิดหลัง action แล้วรันสถานการณ์ crash อีกครั้ง วัดว่ามี action ซ้ำเกิดขึ้นกี่ครั้ง

3. ออกแบบแผน rollback สำหรับ action จริงใน production หนึ่งอย่าง (เช่น "โพสต์ลงช่อง Slack") จัดประเภทว่าเป็น in-band, compensating หรือ out-of-band แล้วอธิบายเหตุผลที่เลือก

4. เลือก workflow หนึ่งที่คุณรู้จัก ระบุทุกการเปลี่ยนสถานะ ทำเครื่องหมายแต่ละอันตามความต้องการด้านความคงทน (บันทึกถาวร / ไม่บันทึกถาวร) แล้วนับจำนวนที่ปัจจุบันคุณยังไม่ได้บันทึกถาวร

5. การทดสอบซ้อม rollback: ออกแบบการทดสอบแบบ end-to-end ที่รัน workflow จริง ทำให้มัน crash และยืนยันว่าเส้นทาง rollback ทำงาน การทดสอบนี้ต้อง assert อะไรบ้าง?

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คำที่คนมักพูด | ความหมายจริง |
|---|---|---|
| Checkpoint | "จุดบันทึก" | ทุกการเปลี่ยนสถานะของ graph ถูกบันทึกลง durable store |
| Lease | "สิทธิ์ของ worker" | สิทธิ์ชั่วคราวที่ระบุว่า worker กำลังรัน run หนึ่งอยู่ และหมดอายุเมื่อ crash |
| Precondition | "ประตูตรวจสถานะ" | การ assert ว่าสถานะยังสอดคล้องกับ action ที่ได้รับอนุมัติ |
| Post-action verify | "การอ่านซ้ำเพื่อตรวจ" | ยืนยันว่า side effect เกิดขึ้นจริงในระบบเป้าหมาย |
| In-band rollback | "ย้อนกลับโดยตรง" | ย้อน side effect ด้วย operation ที่ตรงข้ามกัน |
| Compensating transaction | "การย้อนแบบ SAGA" | action ใหม่ที่ล้างผลของ action เดิม |
| Mark-as-done-first | "ลำดับการเขียนสถานะ" | บันทึกสถานะ committed ก่อนจะคืนค่าจาก commit |
| Article 14 | "การกำกับดูแลโดยมนุษย์ตาม EU AI Act" | ในเชิงปฏิบัติ: checkpoint สืบค้นได้ rollback ผ่านการซ้อม และ audit trail ตรวจสอบได้ |

## อ่านเพิ่มเติม (Further Reading)

- [Microsoft Agent Framework — Checkpointing and HITL](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — primitive สำหรับ checkpoint และการกู้คืนด้วย lease
- [Cloudflare Agents — Human in the loop](https://developers.cloudflare.com/agents/concepts/human-in-the-loop/) — Durable Objects ในฐานะชั้นเก็บสถานะ
- [EU AI Act — Article 14: Human oversight](https://artificialintelligenceact.eu/article/14/) — เกณฑ์พื้นฐานด้านกฎหมายและข้อบังคับ
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — กรอบแนวคิดด้านความน่าเชื่อถือสำหรับ workflow ระยะยาว
- [Anthropic — Claude Code Agent SDK: agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop) — รูปแบบ workflow สำหรับ Claude Code Routines
