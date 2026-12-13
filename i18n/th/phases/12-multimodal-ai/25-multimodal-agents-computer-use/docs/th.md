# Multimodal Agent และ Computer-Use (Capstone) (Multimodal Agents and Computer-Use (Capstone))

> ผลิตภัณฑ์แนวหน้าของปี 2026 คือ multimodal agent ที่อ่าน screenshot, คลิกปุ่ม, นำทางใน web UI, กรอกฟอร์ม และทำ workflow ให้เสร็จตั้งแต่ต้นจนจบ SeeClick และ CogAgent (2024) พิสูจน์แล้วว่า GUI grounding ซึ่งเป็นความสามารถพื้นฐานทำได้จริง Ferret-UI เพิ่มการรองรับ mobile ChartAgent นำเสนอการใช้ visual tool กับกราฟ VisualWebArena และ AgentVista (2026) คือ benchmark ที่โมเดลแนวหน้ากำลังไล่ตาม และแม้แต่ Gemini 3 Pro กับ Claude Opus 4.7 ก็ยังได้คะแนนเพียง ~30% ในงานยากของ AgentVista Capstone นี้รวมทุกแนวทางของ Phase 12 เข้าด้วยกัน ได้แก่ perception (VLM ความละเอียดสูง), reasoning (LLM ที่ใช้ tool ได้), grounding (output เป็นพิกัด), long-horizon memory และการประเมินผล

**Type:** Capstone
**Languages:** Python (stdlib, action schema + agent loop skeleton), TypeScript
**Prerequisites:** Phase 12 · 05 (LLaVA), Phase 12 · 09 (Qwen-VL JSON), Phase 14 (Agent Engineering)
**Time:** ~240 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- ออกแบบ agent loop แบบ multimodal: perceive → reason → act → observe → repeat
- สร้าง output schema สำหรับ GUI grounding (พิกัดคลิก, พิมพ์ข้อความ, scroll, drag) ที่ VLM สามารถ emit ออกมาเป็น JSON ได้
- เปรียบเทียบ agent ที่ใช้ screenshot อย่างเดียว กับ agent ที่ใช้ accessibility tree และ agent แบบ hybrid
- ตั้งค่าการประเมินผล multimodal agent benchmark บนชุดย่อยขนาดเล็กของ VisualWebArena

## ปัญหา (The Problem)

workflow ของเว็บไซต์จองตั๋ว: "หาเที่ยวบินไปโตเกียววันที่ 15 เมษายน ที่นั่งริมทางเดิน ราคาไม่เกิน $800 แล้วจองให้เลย"

multimodal agent ต้องทำสิ่งต่อไปนี้:

1. ถ่าย screenshot ของเบราว์เซอร์
2. แปลง screenshot + URL + เป้าหมาย ให้เป็นแผน
3. emit action ที่มีโครงสร้าง: click (ที่ x,y), type "Tokyo" (ที่ element E), scroll down, select (radio button)
4. สั่งให้เบราว์เซอร์ทำ action นั้น
5. สังเกตสถานะใหม่ (screenshot ถัดไป)
6. ทำซ้ำจนกว่างานจะเสร็จ

ทุกขั้นตอนคือการเรียก VLM แบบ multimodal หนึ่งครั้ง output ของ VLM ต้องเป็น JSON ที่ parse ได้ ข้อผิดพลาดจะสะสมต่อกันไปตามแต่ละขั้น การกู้คืนจากข้อผิดพลาดจึงสำคัญ

## แนวคิด (The Concept)

### GUI grounding — ความสามารถพื้นฐาน

GUI grounding คือ เมื่อได้รับ screenshot และคำสั่งภาษาธรรมชาติ ให้ output พิกัด (x, y) ที่จะคลิก (หรือ action อื่น)

SeeClick (arXiv:2401.10935) เป็นผลงานโอเพนซอร์สชิ้นแรกที่ทำได้ในระดับใหญ่ โดย fine-tune VLM บนข้อมูล GUI ทั้งแบบสังเคราะห์และของจริง แล้วให้ output พิกัดเป็น token ข้อความธรรมดา และใช้งานได้ผล

CogAgent (arXiv:2312.08914) เพิ่มการ encode ความละเอียดสูง 1120x1120 สำหรับ UI ที่หนาแน่น ได้คะแนน ~84% ในงานนำทางเว็บ

Ferret-UI (arXiv:2404.05719) เน้น UI บนมือถือ และผสานกับข้อมูล accessibility ของ iOS

รูปแบบ output มักเป็น JSON:

```json
{"action": "click", "x": 384, "y": 220, "element_desc": "Search button"}
```

`element_desc` ช่วยในการกู้คืน: ถ้าพิกัดเลื่อนไปจากเดิมระหว่าง screenshot คำใบ้เชิงความหมายจะช่วยให้ระบบทำ grounding ใหม่ได้

### Action schema

action schema ทั่วไปมี action 6-10 ประเภท:

- `click`: (x, y)
- `type`: (text, x?, y?)
- `scroll`: (direction, amount)
- `drag`: (x0, y0, x1, y1)
- `select`: (option_index)
- `hover`: (x, y)
- `navigate`: (url)
- `wait`: (ms)
- `done`: (success, explanation)

agent emit หนึ่ง action ต่อหนึ่งขั้น browser wrapper จะรัน action แล้วคืนสถานะใหม่

### Screenshot อย่างเดียว vs accessibility tree

input มีสองโหมด:

- Screenshot อย่างเดียว: ใช้รูปเต็ม ไม่มีข้อมูลเชิงโครงสร้าง เป็นแบบที่ทั่วไปที่สุด ใช้ได้กับทุกแอป
- Accessibility tree: ข้อมูล DOM / accessibility ของ iOS ที่มีโครงสร้าง น่าเชื่อถือกว่ามากสำหรับ grounding ใช้ได้เมื่อมี tree ให้ใช้
- Hybrid: ใช้ทั้งสองอย่าง โดยใช้ tree เป็นตัว ground ที่เชื่อถือได้สำหรับ action เล็ก ๆ และใช้ screenshot สำหรับบริบทเชิงความหมาย

agent ใน production ใช้ hybrid เมื่อทำได้ การทำ browser automation (Selenium + accessibility) จะมี tree เสมอ ส่วนแอปบนเดสก์ท็อปมีบ้างไม่มีบ้าง

### Long-horizon memory

workflow 20 ขั้นสร้าง screenshot 20 ภาพ context ของ VLM เต็มเร็วมาก มีกลยุทธ์การบีบอัดสามแบบ:

- Summary-chain: ทุก 5 ขั้น ให้สรุปสิ่งที่เกิดขึ้น แล้วทิ้ง screenshot เก่า
- Skip-frame: เก็บภาพแรก ภาพสุดท้าย และภาพที่ 3 ทุกภาพ
- Tool-recorded log: รัน action แล้วเก็บ log ข้อความว่าทำอะไรไปบ้าง ไม่ต้องกลับไปดู screenshot เก่าอีก

computer-use API ของ Claude ใช้รูปแบบ log ซึ่งง่ายกว่าและเชื่อถือได้กว่า

### Visual tool use

ChartAgent (arXiv:2510.04514) นำเสนอ visual tool use สำหรับการทำความเข้าใจกราฟ ได้แก่ crop, zoom, OCR และการเรียก detection ภายนอก agent สามารถ output "crop to region (100, 200, 300, 400) then call OCR" เป็น tool call ได้ tool จะคืนข้อความ แล้ว VLM ก็ใช้เหตุผลต่อไป

รูปแบบนี้ใช้ได้กว้างขึ้นอีก ทั้ง set-of-mark prompting, การ annotate ภูมิภาคของภาพ และ tool ตรวจจับภายนอก ล้วนอยู่ใน schema เดียวกันคือ "output tool call แล้วรับ response ที่มีโครงสร้างกลับมา"

### Benchmark ของปี 2026

- ScreenSpot-Pro. GUI grounding บน web screenshot ~1k ภาพ SOTA แบบโอเพนซอร์สคือ Qwen2.5-VL-72B ~85% โมเดลแนวหน้า ~90%
- VisualWebArena. งานเว็บแบบ end-to-end (ช็อปปิ้ง, ฟอรัม, ประกาศซื้อขาย) SOTA แบบโอเพนซอร์ส ~20% Gemini 3 Pro ~27%
- AgentVista (arXiv:2602.23166). benchmark ที่ยากที่สุดของปี 2026 เป็น workflow สมจริงใน 12 โดเมน โมเดลแนวหน้าได้ 27-40% โมเดลโอเพนซอร์สได้ 10-20%
- WebArena / WebShop. benchmark รุ่นเก่า โมเดลแนวหน้าทำได้เกือบเต็มแล้ว

### ทำไมถึงยังยาก

คอขวดด้านประสิทธิภาพของ agent:

1. Visual grounding ในระดับละเอียด "คลิกปุ่ม X เล็ก ๆ" มักพลาดบนความละเอียดระดับมือถือ
2. การวางแผนระยะยาว หลังจาก 10 action agent จะเริ่มหลุดจากเป้าหมาย
3. การกู้คืนจากข้อผิดพลาด เมื่อคลิกพลาด (ผิดปุ่ม) การตรวจจับและกู้คืนแทบไม่มีอยู่ในข้อมูลที่ใช้เทรน
4. บริบทข้ามหน้า การกระโดดไปมาระหว่างแท็บหรือฟอร์มยาว ๆ ทำให้สูญเสียสถานะ

ทิศทางการวิจัย: สถาปัตยกรรม memory, การวางแผนใหม่อย่างชัดเจน, การตรวจสอบแบบ multimodal (เทียบ screenshot เพื่อดูว่า action สำเร็จหรือไม่)

### Capstone: ลงมือสร้าง

งาน capstone: สร้าง computer-use agent ที่:

1. อ่าน HTML + screenshot ของหน้า mock ของเว็บไซต์จองตั๋ว
2. วางแผนลำดับหลายขั้น: search → select → fill form → submit
3. emit action เป็น JSON ที่ตรงกับ action schema
4. ประเมินผลบนชุดย่อยคงที่ 10 งาน

บทเรียนนี้มี scaffold code ที่ขยายไปเป็นเบราว์เซอร์จริงได้ง่าย

```figure
mm-agent-loop
```

## ลองใช้งาน (Use It)

`code/main.py` คือ scaffold ของ capstone:

- นิยาม action schema เป็น JSON (10 action: เก้าอย่างที่ระบุไว้ข้างต้นบวก `screenshot_region` ซึ่งเป็น tool crop + zoom)
- สถานะของ mock browser ในรูปแบบ dict
- โครงของ agent loop: รับสถานะ, emit action, ทำตาม, วนซ้ำ
- mini-benchmark 10 งาน (หน้าเว็บสังเคราะห์) เพื่อวัดอัตราความสำเร็จแบบ end-to-end
- hook สำหรับกู้คืนจากข้อผิดพลาดเมื่อ action ล้มเหลว

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-multimodal-agent-designer.md` เมื่อได้รับผลิตภัณฑ์ computer-use (โดเมน, ชุด action, เป้าหมายการประเมินผล) จะออกแบบ agent loop ทั้งหมด, กลยุทธ์ memory, โหมด grounding และคะแนน benchmark ที่คาดไว้

## แบบฝึกหัด (Exercises)

1. schema ในโค้ดเพิ่ม tool `screenshot_region` (crop + zoom) เข้ากับ action หลักเก้าอย่าง งานแบบไหนได้ประโยชน์จากมัน

2. อ่าน AgentVista (arXiv:2602.23166) แล้วอธิบายหมวดงานที่ยากที่สุด และเหตุผลที่โมเดลแนวหน้ายังทำไม่สำเร็จ

3. การบีบอัด long-horizon memory: ออกแบบ summary-chain ที่เก็บ screenshot ไว้ใช้งานจริงไม่เกิน 4 ภาพ และบันทึก log ได้ไม่จำกัดจำนวน

4. เขียน hook กู้คืนจากข้อผิดพลาด: เมื่อ action ล้มเหลว (หาปุ่มไม่เจอ) agent ควรทำอะไรต่อ

5. เปรียบเทียบ Claude 4.7 ที่ใช้ screenshot อย่างเดียว กับ Qwen2.5-VL แบบ hybrid ที่ใช้ screenshot + accessibility tree บนงานเว็บ 10 งาน แบบไหนชนะในงานประเภทใด

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | จริง ๆ แล้วหมายถึง |
|------|-----------------|------------------------|
| GUI grounding | "พิกัดคลิก" | โมเดล output (x,y) ของเป้าหมายตามคำสั่งบน screenshot |
| Action schema | "นิยาม tool" | คำอธิบายแบบ JSON ของ action ที่ใช้ได้ (click, type, scroll, drag) |
| Accessibility tree | "DOM ที่มีโครงสร้าง" | ลำดับชั้นของ UI ที่เครื่องอ่านได้ จาก API ของเบราว์เซอร์/iOS |
| Hybrid agent | "Screenshot + tree" | ใช้ทั้งภาพและข้อมูลเชิงโครงสร้าง เชื่อถือได้มากกว่าการใช้อย่างใดอย่างหนึ่ง |
| Visual tool use | "Zoom/crop/detect" | agent เรียก tool ด้านภาพภายนอก (OCR, detection) ระหว่างวางแผน |
| Summary-chain | "การบีบอัด memory" | สรุปข้อความเป็นระยะ เพื่อแทนที่ประวัติ screenshot ที่ยาว |
| VisualWebArena | "E2E web bench" | benchmark ปี 2024 สำหรับงานเว็บแบบ end-to-end |
| AgentVista | "bench ยากของปี 2026" | workflow สมจริง 12 โดเมน แม้แต่ Gemini 3 Pro ก็ได้ ~30% |

## อ่านเพิ่มเติม (Further Reading)

- [Cheng et al. — SeeClick (arXiv:2401.10935)](https://arxiv.org/abs/2401.10935)
- [Hong et al. — CogAgent (arXiv:2312.08914)](https://arxiv.org/abs/2312.08914)
- [You et al. — Ferret-UI (arXiv:2404.05719)](https://arxiv.org/abs/2404.05719)
- [ChartAgent (arXiv:2510.04514)](https://arxiv.org/abs/2510.04514)
- [Koh et al. — VisualWebArena (arXiv:2401.13649)](https://arxiv.org/abs/2401.13649)
- [AgentVista (arXiv:2602.23166)](https://arxiv.org/abs/2602.23166)
