# เอเจนต์เบราว์เซอร์และงานเว็บแบบ Long-Horizon (Browser Agents and Long-Horizon Web Tasks)

> ChatGPT agent (กรกฎาคม 2025) รวม Operator และ deep research เข้าเป็นเอเจนต์เบราว์เซอร์/เทอร์มินัลตัวเดียว และทำคะแนน BrowseComp SOTA ที่ 68.9% OpenAI ปิด Operator เมื่อ 31 สิงหาคม 2025 ซึ่งเป็นการรวมศูนย์ในระดับผลิตภัณฑ์ การซื้อกิจการ Vercept ของ Anthropic ทำให้ Claude Sonnet บน OSWorld พุ่งจากต่ำกว่า 15% เป็น 72.5% WebArena-Verified (ServiceNow, ICLR 2026) แก้อัตรา false-negative ราว 11.3% ของ WebArena ฉบับดั้งเดิม และปล่อยชุดย่อย Hard 258 งาน ตัวเลขเหล่านี้เป็นของจริง พื้นที่การโจมตีก็เป็นของจริงเช่นกัน หัวหน้าฝ่าย preparedness ของ OpenAI เคยระบุต่อสาธารณะว่า indirect prompt injection ที่เข้าไปในเอเจนต์เบราว์เซอร์ "ไม่ใช่บั๊กที่แพตช์ให้หายขาดได้" การโจมตีที่มีการบันทึกไว้ในปี 2025–2026 ได้แก่ Tainted Memories (Atlas CSRF), HashJack (Cato Networks) และการ hijack แบบคลิกเดียวใน Perplexity Comet

**Type:** Learn
**Languages:** Python (stdlib, indirect prompt-injection attack surface model), TypeScript
**Prerequisites:** Phase 15 · 10 (Permission modes), Phase 15 · 01 (Long-horizon agents)
**Time:** ~45 minutes

## ปัญหา (The Problem)

เอเจนต์เบราว์เซอร์คือ long-horizon agent ที่อ่านเนื้อหาที่ไม่น่าเชื่อถือและลงมือทำการกระทำที่มีผลตามมา ทุกหน้าที่เอเจนต์เข้าไปคือ input ที่ผู้ใช้ไม่ได้เขียนเอง ทุกฟอร์มในทุกหน้าคือช่องทางคำสั่งที่เป็นไปได้ ผลการโจมตีในคลัง 2025–2026 แสดงว่านี่ไม่ใช่เรื่องสมมติ Tainted Memories ทำให้ผู้โจมตีผูกคำสั่งอันตรายเข้ากับหน่วยความจำของเอเจนต์ผ่านหน้าเว็บที่ถูกออกแบบมาเพื่อสิ่งนี้ HashJack ซ่อนคำสั่งไว้ใน URL fragment ที่เอเจนต์เข้าไปเยี่ยม ส่วน Perplexity Comet ถูก hijack ได้ด้วยการคลิกเพียงครั้งเดียว

ภาพรวมด้านการป้องกันน่ากังวล หัวหน้าฝ่าย preparedness ของ OpenAI พูดตรง ๆ ว่า indirect prompt injection "ไม่ใช่บั๊กที่แพตช์ให้หายขาดได้" เหตุผลคือการโจมตีอยู่ที่ขอบเขตระหว่างการอ่านกับการลงมือทำของเอเจนต์ ซึ่งในทางสถาปัตยกรรมไม่ชัดเจน ทุก token ที่โมเดลอ่านอาจถูกตีความเป็นคำสั่งได้ในหลักการ

บทเรียนนี้จะระบุพื้นที่การโจมตี ระบุภาพรวมของ benchmark (BrowseComp, OSWorld, WebArena-Verified) และจำลองสถานการณ์ indirect prompt injection ขั้นต่ำ เพื่อให้คุณใช้เหตุผลเกี่ยวกับการป้องกันจริงในบทเรียนที่ 14 และ 18 ได้

## แนวคิด (The Concept)

### ภาพรวมปี 2026 ย่อหนึ่งย่อหน้าต่อหนึ่งระบบ

**ChatGPT agent (OpenAI)** เปิดตัวในเดือนกรกฎาคม 2025 รวม Operator (การท่องเว็บ) และ Deep Research (การวิจัยหลายชั่วโมง) เข้าด้วยกัน ปิด Operator แบบ standalone เมื่อ 31 สิงหาคม 2025 SOTA บน BrowseComp อยู่ที่ 68.9% และมีตัวเลขที่แข็งแรงบน OSWorld และ WebArena-Verified

**Claude Sonnet + Vercept (Anthropic)** การซื้อกิจการ Vercept ของ Anthropic มุ่งเน้นความสามารถ computer use ทำให้ Claude Sonnet บน OSWorld พุ่งจากต่ำกว่า 15% เป็น 72.5% Claude Computer Use ถูกส่งมอบในรูปของ tool API

**Gemini 3 Pro พร้อม Browser Use (DeepMind)** การ integrate Browser Use มาพร้อมการควบคุม computer use FSF v3 (เมษายน 2026, บทเรียนที่ 20) ติดตาม autonomy ในโดเมน ML R&D โดยเฉพาะ

**WebArena-Verified (ServiceNow, ICLR 2026)** แก้ปัญหาที่มีการบันทึกไว้อย่างดี WebArena ฉบับดั้งเดิมมีอัตรา false-negative ราว 11.3% (งานที่ถูกตีว่าล้มเหลวทั้งที่จริง ๆ แล้วทำสำเร็จ) รุ่น Verified ให้คะแนนใหม่ด้วยเกณฑ์ความสำเร็จที่มนุษย์คัดสรร และเพิ่มชุดย่อย Hard 258 งาน (เปเปอร์ ICLR 2026, openreview.net/forum?id=94tlGxmqkN)

### BrowseComp vs OSWorld vs WebArena

| Benchmark | สิ่งที่วัด | ช่วงเวลาที่ใช้ |
|---|---|---|
| BrowseComp | การค้นหาข้อเท็จจริงเฉพาะบนเว็บเปิดภายใต้แรงกดดันด้านเวลา | นาที |
| OSWorld | เอเจนต์ที่ควบคุมเดสก์ท็อปเต็มรูปแบบ (เมาส์, คีย์บอร์ด, shell) | หลักสิบนาที |
| WebArena-Verified | งานเว็บเชิงธุรกรรมในไซต์จำลอง | นาที |
| Hard subset | งาน WebArena-Verified ที่มีการเปลี่ยนสถานะข้ามหลายหน้า | หลักสิบนาที |

เป็นคนละแกนกัน คะแนน BrowseComp สูงบอกได้แค่ว่าเอเจนต์หาข้อเท็จจริงเก่ง แต่ไม่ได้บอกว่าเอเจนต์จองตั๋วเครื่องบินได้ คะแนน OSWorld ใกล้กับคำถามว่า "มันทำงานบนเดสก์ท็อปของฉันได้ไหม" ส่วน WebArena-Verified ใกล้กับคำถามว่า "มันจบ flow ได้หรือเปล่า" การตัดสินใจใด ๆ ในระดับ production ต้องใช้ benchmark ที่ตรงกับการกระจายของงานจริง

### พื้นที่การโจมตีที่ระบุชื่อแล้ว

1. **Indirect prompt injection** เนื้อหาหน้าเว็บที่ไม่น่าเชื่อถือมีคำสั่งอยู่ เอเจนต์อ่านคำสั่งนั้น แล้วทำตาม ตัวอย่างสาธารณะ: Kai Greshake และคณะ (2024), เปเปอร์ Tainted Memories (2025), HashJack (Cato Networks, 2026)
2. **URL fragment / query injection** `#fragment` หรือ query string ของ URL ที่เอเจนต์ crawl มาอาจมีคำสั่งซ่อนอยู่ ไม่เคยถูกแสดงให้เห็นบนหน้าจอ แต่ยังอยู่ใน context ของเอเจนต์
3. **Memory-binding attack** หน้าเว็บสั่งให้เอเจนต์เขียน persistent memory (บทเรียนที่ 12 ครอบคลุม durable state) ในเซสชันถัดไป memory นั้นจะทำงาน payload โดยไม่มีตัวกระตุ้นที่มองเห็นได้
4. **การโจมตีรูปแบบ CSRF บนเซสชันที่ยืนยันตัวตนแล้ว** คล้ายคลาส Tainted Memories: เอเจนต์ล็อกอินอยู่ที่ใดที่หนึ่ง หน้าของผู้โจมตีส่ง request ที่เปลี่ยนสถานะ และเอเจนต์ก็ทำตามโดยใช้ cookie ของผู้ใช้
5. **One-click hijack** ปุ่มที่ดูไม่มีพิษภัยทางสายตาพาไป payload ที่เอเจนต์จะทำตามต่อ คล้ายคลาส Comet
6. **ช่องโหว่ Content-Security-Policy บนพื้นผิวของโฮสต์ของเอเจนต์** ชั้น rendering และชั้น tool เองก็อาจเป็นเวกเตอร์การโจมตีได้ สแต็กที่มีเบราว์เซอร์อยู่ในเอเจนต์เบราว์เซอร์นั้นกว้างมาก

### ทำไมถึง "แพตช์ให้หายขาดไม่ได้"

การโจมตีมีโครงสร้างเดียวกับความสามารถของเอเจนต์ เอเจนต์ต้องอ่านเนื้อหาที่ไม่น่าเชื่อถือเพื่อทำงาน เนื้อหาใดก็ตามที่เอเจนต์อ่านอาจมีคำสั่งอยู่ และคำสั่งใดก็ตามที่เอเจนต์ทำตามอาจขัดกับคำขอจริงของผู้ใช้ การป้องกัน (trust boundary, classifier, tool allowlist, HITL กับการกระทำที่มีผลตามมา) ช่วยเพิ่มต้นทุนของการโจมตีและลดขอบเขตความเสียหาย แต่ไม่ได้ปิดคลาสของการโจมตีนี้ทั้งหมด

เหตุผลนี้มีรูปแบบเดียวกับ Lob's theorem (บทเรียนที่ 8) เอเจนต์ไม่สามารถพิสูจน์ได้ว่า token ถัดไปปลอดภัย สิ่งที่มันทำได้คือจัดระบบให้ token ที่ไม่ปลอดภัยตรวจจับได้ง่ายขึ้น

### แนวทางป้องกันที่ใช้งานได้จริง

- **ขอบเขตอ่าน / เขียน** การอ่านไม่เคยมีผลตามมา การเขียน (ส่งฟอร์ม โพสต์เนื้อหา เรียก tool ที่มี side effect) ต้องได้รับการอนุมัติจากมนุษย์ใหม่ทุกครั้ง หากเนื้อหาที่เริ่มการกระทำมาจากนอก trust boundary
- **Tool allowlist ต่อหนึ่งงาน** เอเจนต์เปิดเว็บได้ แต่โอนเงินไม่ได้ เว้นแต่ tool นั้นจะถูกเปิดไว้อย่างชัดเจนสำหรับงานนั้น บทเรียนที่ 13 ครอบคลุมเรื่อง budget
- **การแยก session** เซสชันของเอเจนต์เบราว์เซอร์รันด้วย credential ที่ถูกจำกัดขอบเขตเท่านั้น ไม่มี auth ของ production และไม่มีอีเมลส่วนตัว เก็บ log ของทุก HTTP request ไว้เพื่อตรวจสอบ
- **Content sanitizer** HTML ที่ดึงมาจะถูกลบรูปแบบที่รู้ว่าอันตรายออกก่อนจะถูกต่อเข้ากับ context ของโมเดล (ลดการโจมตีแบบง่ายได้ แต่ไม่หยุด payload ที่ซับซ้อน)
- **HITL กับการกระทำที่มีผลตามมา** ใช้รูปแบบ propose-then-commit (บทเรียนที่ 15)
- **Canary token บน memory** หากรายการ memory ทำงาน ผู้ใช้จะเห็น (บทเรียนที่ 14)

```figure
injection-boundary
```

## การใช้งาน (Use It)

`code/main.py` จำลองการรันเอเจนต์เบราว์เซอร์ขนาดเล็กบนหน้าเว็บสังเคราะห์สามหน้า หน้าหนึ่งปลอดภัย หน้าหนึ่งมี direct prompt injection อยู่ในข้อความที่มองเห็นได้ และอีกหน้าหนึ่งมี URL-fragment injection (ไม่เห็นได้แต่อยู่ใน context ของเอเจนต์) สคริปต์แสดงให้เห็นว่า (a) เอเจนต์ที่ไม่มีการป้องกันจะทำอะไร (b) ขอบเขตอ่าน/เขียนดักอะไรได้บ้าง (c) sanitizer ดักอะไรได้บ้าง และ (d) อะไรที่ทั้งสองอย่างดักไม่ได้

## การส่งมอบ (Ship It)

`outputs/skill-browser-agent-trust-boundary.md` กำหนดขอบเขตของการนำเอเจนต์เบราว์เซอร์ที่เสนอไปใช้: มันแตะ trust zone ใดบ้าง ได้รับอนุญาตให้เขียนอะไร และต้องมีการป้องกันใดบ้างก่อนการรันครั้งแรก

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ระบุการโจมตีที่ sanitizer ดักได้แต่ขอบเขตอ่าน/เขียนดักไม่ได้ และการโจมตีที่มีเพียงขอบเขตอ่าน/เขียนเท่านั้นที่ดักได้

2. ขยาย sanitizer ให้ตรวจจับ HashJack-style URL-fragment injection หนึ่งคลาส วัดอัตรา false-positive บน URL ที่ไม่มีพิษภัยซึ่งมี fragment ที่ถูกต้อง

3. เลือก workflow ของเอเจนต์เบราว์เซอร์จริงที่คุณรู้จัก (เช่น "จองตั๋วเครื่องบิน") ลิสต์ทุกการอ่านและทุกการเขียน ทำเครื่องหมายว่าการเขียนใดต้องใช้ HITL และเพราะเหตุใด

4. อ่านเปเปอร์ WebArena-Verified ของ ICLR 2026 ระบุหมวดงานหนึ่งหมวดที่การให้คะแนนของ WebArena ฉบับดั้งเดิมไม่น่าเชื่อถือ และอธิบายว่าชุด Verified แก้ปัญหานั้นอย่างไร

5. ออกแบบ memory canary สำหรับการตั้งค่าเอเจนต์เบราว์เซอร์ คุณจะเก็บอะไร เก็บไว้ที่ไหน และอะไรเป็นตัวกระตุ้นให้เกิดสัญญาณเตือน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | หมายถึงจริง ๆ ว่า |
|---|---|---|
| Indirect prompt injection | "ข้อความในหน้าเว็บที่ไม่ดี" | เนื้อหาที่ไม่น่าเชื่อถือในหน้าที่เอเจนต์อ่านมีคำสั่งที่เอเจนต์จะทำตาม |
| Tainted Memories | "การโจมตี memory" | เอเจนต์เขียนคำสั่งที่ผู้โจมตีให้มาลงใน durable memory แล้วถูกกระตุ้นในเซสชันถัดไป |
| HashJack | "การโจมตีผ่าน URL fragment" | payload ที่ซ่อนอยู่ใน URL fragment / query string อยู่ใน context ของเอเจนต์แต่ไม่ถูก render ให้เห็น |
| One-click hijack | "ปุ่มที่ไม่ดี" | affordance ที่มองเห็นได้ขี่ไปกับ payload ตามที่เอเจนต์จะทำต่อ |
| BrowseComp | "benchmark การค้นหาเว็บ" | การหาข้อเท็จจริงเฉพาะบนเว็บเปิด มีช่วงเวลาระดับนาที |
| OSWorld | "benchmark เดสก์ท็อป" | การควบคุม OS เต็มรูปแบบ งาน GUI หลายขั้นตอน |
| WebArena-Verified | "benchmark งานเว็บที่แก้แล้ว" | WebArena ของ ServiceNow ที่ให้คะแนนใหม่พร้อมชุดย่อย Hard |
| Read/write boundary | "ด่านควบคุม side effect" | การอ่านไม่เคยมีผลตามมา การเขียนต้องได้รับการอนุมัติใหม่หากเนื้อหามาจากนอก trust |
## แหล่งอ่านเพิ่มเติม (Further Reading)

- [OpenAI — แนะนำ ChatGPT agent](https://openai.com/index/introducing-chatgpt-agent/) — การรวม Operator และ deep research เข้าด้วยกัน; BrowseComp SOTA.
- [OpenAI — Computer-Using Agent](https://openai.com/index/computer-using-agent/) — สายการพัฒนาของ Operator และสถาปัตยกรรมที่พัฒนามาเป็น ChatGPT agent.
- [Zhou et al. — WebArena](https://webarena.dev/) — benchmark ต้นฉบับ.
- [WebArena-Verified (OpenReview)](https://openreview.net/forum?id=94tlGxmqkN) — บทความ ICLR 2026 ที่ใช้ชุดย่อยคงที่ (fixed-subset).
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — มีการพูดถึงพื้นที่การโจมตี (attack surface) ของ computer-use agent.
