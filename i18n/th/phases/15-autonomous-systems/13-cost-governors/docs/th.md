# Action Budget, Iteration Cap และ Cost Governor (Action Budgets, Iteration Caps, and Cost Governors)

> ค่าใช้จ่าย LLM รายเดือนของ agent อีคอมเมิร์ซขนาดกลางตัวหนึ่งพุ่งจาก $1,200 to $4,800 หลังทีมเปิดใช้ skill "order-tracking" นี่ไม่ใช่บั๊กด้านราคา แต่เป็น agent ที่เจอ loop ใหม่แล้วใช้จ่ายอยู่ใน loop นั้นไม่หยุด Agent Governance Toolkit ของ Microsoft (2 เมษายน 2026) รวบรวมแนวป้องกันความล้มเหลวประเภทนี้ไว้เป็นระบบ ได้แก่ `max_tokens` ต่อ request, งบ token และงบเงินต่อ task, เพดานต่อวัน/ต่อเดือน, iteration cap, tiered model routing, prompt caching, context windowing, HITL checkpoint สำหรับ action ที่มีต้นทุนสูง และ kill switch เมื่อใช้งบเกิน Claude Code Agent SDK ของ Anthropic ก็มี primitive ชุดเดียวกันนี้ แต่ใช้ชื่อต่างออกไป ส่วน financial velocity limit เช่น ตัดการเข้าถึงเมื่อใช้เกิน $50 ภายใน 10 นาที จะจับ loop ได้เร็วกว่าเพดานรายเดือน

**Type:** Learn
**Languages:** Python (stdlib, layered cost-governor simulator), TypeScript
**Prerequisites:** Phase 15 · 10 (Permission modes), Phase 15 · 12 (Durable execution)
**Time:** ~60 minutes

## ปัญหา (The Problem)

Agent ที่ทำงานอัตโนมัติเสียเงินจริงในทุก turn output ที่แย่ของ chatbot คือคำตอบที่แย่ แต่ loop ที่แย่ของ agent คือบิลค่าใช้จ่าย ในวงการเรียกความล้มเหลวแบบนี้ว่า "Denial of Wallet" คือ agent คิดต่อ เรียก tool ต่อ และคิดเงินต่อไปเรื่อย ๆ โดยไม่มีอะไรหยุดมันได้ เพราะไม่มีใครออกแบบกลไกหยุดไว้

วิธีแก้ไม่ใช่ตัวเลขเพียงตัวเดียว แต่เป็นชุดของข้อจำกัดที่ครอบคลุมช่วงเวลาและความละเอียดต่างกัน ได้แก่ ต่อ request, ต่อ task, ต่อชั่วโมง, ต่อวัน และต่อเดือน ชุดข้อจำกัดที่ออกแบบมาดีจะจับ loop ที่หลุดการควบคุมได้ภายในไม่กี่นาที จับการรั่วไหลช้า ๆ ได้ภายในไม่กี่ชั่วโมง และจับ release ที่มีปัญหาได้ภายในหนึ่งวัน นอกจากนี้ ชุดข้อจำกัดเดียวกันนี้ยังเป็นสิ่งเดียวที่ช่วยควบคุมงบได้เมื่อ agent ทำงานระยะยาวและเป็นอิสระ

นี่เป็นบทเรียนด้านวิศวกรรม คณิตศาสตร์ที่ใช้ง่ายมาก แต่ความเข้มงวดในทางปฏิบัติคือจุดที่ทีมส่วนใหญ่พลาด ข้อจำกัดทุกข้อในรายการด้านล่างมีชื่อระบุอยู่ใน Microsoft Agent Governance Toolkit หรือเอกสารของ Anthropic Claude Code Agent SDK

## แนวคิด (The Concept)

### ชุด cost governor

1. **`max_tokens` ต่อ request** เรียบง่าย ป้องกันไม่ให้การเรียกครั้งเดียวสร้าง completion ที่ยาวไม่จำกัด
2. **งบ token ต่อ task** ตลอดการรันทั้งหมด ห้ามใช้เกิน N token และหยุดทันทีเมื่อถึงเพดาน
3. **งบเงินต่อ task** เหมือนงบ token แต่นับเป็นสกุลเงิน `max_budget_usd` ใน Claude Code
4. **เพดานการเรียกต่อ tool** เรียก `WebFetch` ได้ไม่เกิน N ครั้ง เรียก `shell_exec` ได้ไม่เกิน N ครั้ง และอื่น ๆ
5. **Iteration cap (`max_turns`)** จำนวนรอบทั้งหมดของ agent loop ป้องกัน loop การให้เหตุผลที่ไม่รู้จบ
6. **เพดานต่อนาที / ต่อชั่วโมง / ต่อวัน / ต่อเดือน** เป็น rolling window จับการรั่วไหลในช่วงเวลาที่ต่างกัน
7. **Financial velocity limit** เช่น "ถ้าใช้จ่ายเกิน $50 ภายใน 10 นาที ให้ตัดการเข้าถึง" จับการเผาเงินจาก loop ได้ก่อนที่เพดานรายเดือนจะทำงาน
8. **Tiered model routing** ใช้โมเดลขนาดเล็กเป็นค่าเริ่มต้น และเลื่อนไปใช้โมเดลที่ใหญ่กว่าก็ต่อเมื่อ classifier ตัดสินว่า task นั้นจำเป็นจริง
9. **Prompt caching** เก็บ system prompt และ context ที่คงที่ไว้ใน cache ของ provider ทำให้ต้นทุน token จากการส่งซ้ำเกือบเป็นศูนย์
10. **Context windowing** ใช้ compaction / summarization เพื่อรักษา context ที่ใช้งานอยู่ให้ต่ำกว่าเกณฑ์ ช่วยลดต้นทุน token ได้โดยตรง
11. **HITL checkpoint สำหรับ action ที่มีต้นทุนสูง** ก่อน action ที่รู้ว่าแพง (เช่น tool call ที่ใช้เวลานาน, การดาวน์โหลดขนาดใหญ่, การอัปเกรดไปใช้โมเดลที่แพงขึ้น) ต้องให้คนกดอนุมัติก่อน
12. **Kill switch เมื่อใช้งบเกิน** session จะถูกยกเลิกทันทีที่เพดานใดเพดานหนึ่งทำงาน มีการบันทึกเหตุการณ์ และต้องมีช่องทางแยกต่างหากเพื่อเปิดใช้งานอีกครั้ง

### ทำไมต้องใช้เป็นชุด ไม่ใช่เพดานเดียว

เพดานรายเดือนเพียงอย่างเดียวจะจับ agent ที่ควบคุมไม่ได้ก็ต่อเมื่อเงินหมดไปแล้ว ส่วนเพดานต่อ request เพียงอย่างเดียวจะไม่จับอะไรเลยในระดับ session ความล้มเหลวแต่ละแบบต้องใช้ช่วงเวลาที่ต่างกัน:

- **Loop ที่ควบคุมไม่ได้** (agent ติดอยู่ใน retry ทุก 5 วินาที): จับได้ด้วย velocity limit
- **การรั่วไหลช้า ๆ** (agent ทำงานมากกว่าที่คาดราว 2 เท่าต่อ task): จับได้ด้วยเพดานรายวัน
- **Release ที่มีปัญหา** (เวอร์ชันใหม่ใช้ token มากขึ้น 5 เท่า): จับได้ด้วยเพดานรายสัปดาห์ / รายเดือน
- **ปริมาณงานพุ่งแบบถูกต้อง** (มีความต้องการจริง ไม่ใช่บั๊ก): จับได้ด้วยเพดานรายชั่วโมง / รายวัน พร้อม log ที่ชัดเจน

### พื้นผิวการควบคุมงบของ harness

Claude Code Agent SDK เปิดให้ใช้ (ตามเอกสารสาธารณะ):

- `max_turns` — iteration cap
- `max_budget_usd` — เพดานเงิน โดย session จะถูกยกเลิกเมื่อใช้เกิน
- `allowed_tools` / `disallowed_tools` — allowlist และ denylist ของ tool
- Hook point ก่อนการใช้ tool สำหรับทำ cost-accounting แบบกำหนดเอง

ใช้ร่วมกับลำดับขั้นของ permission mode (บทที่ 10) session แบบ `autoMode` ที่ไม่มี `max_budget_usd` คือความเป็นอิสระที่ไม่มีการกำกับดูแล Anthropic ระบุชัดว่า Auto Mode ต้องมีการควบคุมงบ เพราะ classifier ไม่เกี่ยวข้องกับเรื่องต้นทุน

### EU AI Act และ OWASP Agentic Top 10

Agent Governance Toolkit ของ Microsoft ครอบคลุม OWASP Agentic Top 10 และข้อกำหนดของ EU AI Act มาตรา 14 (การกำกับดูแลโดยมนุษย์) สำหรับ production ใน EU การทำ logging และการบังคับใช้เพดานไม่ใช่ทางเลือก

### กรณีที่สังเกตพบ $1,200 → $4,800

กรณีจริงในเอกสารของ Microsoft: agent อีคอมเมิร์ซที่ค่าใช้จ่ายรายเดือนเพิ่มขึ้นสี่เท่าหลังมีการเพิ่ม tool ใหม่ tool นั้นให้ agent ตรวจสอบสถานะคำสั่งซื้อซ้ำ ๆ ในทุก session ไม่มีการตรวจจับ loop ไม่มีเพดานต่อ tool และไม่มีการแจ้งเตือนเมื่อค่าใช้จ่ายเพิ่มขึ้นเมื่อเทียบกับสัปดาห์ก่อน วิธีแก้คือเพิ่มเพดานต่อ tool และการแจ้งเตือนเมื่อค่าใช้จ่ายรายวันเติบโต กรณีนี้เป็นแม่แบบได้ กล่าวคือ ทุก tool ใหม่ที่เพิ่มเข้ามาคือ loop ที่อาจเกิดขึ้นได้อีกจุดหนึ่ง และ tool ใหม่ทุกตัวต้องมีเพดานและการแจ้งเตือนของตัวเอง

```figure
cost-governor-stack
```

## ลองใช้ (Use It)

`code/main.py` จำลองการรัน agent ทั้งแบบที่มีและไม่มีชุด cost governor แบบหลายชั้น agent ที่จำลองขึ้นจะไหลเข้าสู่ polling loop หลังผ่านไปหลาย turn ชุดแบบหลายชั้นจับได้ภายใน velocity window ขณะที่เพดานรายเดือนเพียงอย่างเดียวจะไม่ทำงานจนกว่าจะผ่านไปอีกหลายวัน

## นำไปใช้งานจริง (Ship It)

`outputs/skill-agent-budget-audit.md` ตรวจสอบชุด cost governor ของการ deploy agent ที่เสนอมา และชี้ชั้นที่ขาดหายไป

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่า velocity limit ทำงานก่อน iteration cap บน trajectory แบบ polling loop จากนั้นปิด velocity limit แล้ววัดว่า agent "ใช้จ่าย" ไปเท่าไรก่อนที่ iteration cap จะจับได้

2. ออกแบบชุดเพดานต่อ tool สำหรับ browser agent (บทที่ 11) tool ใดต้องมีเพดานเข้มที่สุด และ tool ใดรันโดยไม่จำกัดได้โดยไม่มีความเสี่ยง

3. อ่านเอกสาร Microsoft Agent Governance Toolkit แล้วรวบรวมเพดานทุกประเภทที่ toolkit ระบุ จับคู่แต่ละประเภทกับรูปแบบความล้มเหลวหนึ่งแบบ (loop ที่ควบคุมไม่ได้, การรั่วไหลช้า ๆ, release ที่มีปัญหา, ปริมาณงานพุ่ง)

4. ประเมินราคาการรันข้ามคืนโดยไม่มีคนดูแลสำหรับ task ที่สมจริง (เช่น "คัดแยก 50 issue ใน repo") ตั้ง `max_budget_usd` ไว้ที่ 2 เท่าของค่าประมาณของคุณ แล้วอธิบายเหตุผลของ 2 เท่านั้น

5. `max_budget_usd` ของ Claude Code ทำงานตามต้นทุนรวมของ session ให้ออกแบบ velocity limit เสริมที่คุณจะบังคับใช้จากภายนอก อะไรเป็นตัวกระตุ้นให้ตัดการเข้าถึง และการเปิดใช้งานอีกครั้งมีหน้าตาเป็นอย่างไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|---|---|---|
| Denial of Wallet | "บิลพุ่งไม่หยุด" | Agent loop ที่สร้างค่าใช้จ่ายโดยไม่มีเพดานมาหยุด |
| max_tokens | "เพดานต่อ request" | ขีดจำกัดบนของขนาด completion หนึ่งครั้ง |
| max_turns | "Iteration cap" | ขีดจำกัดบนของจำนวนรอบ agent loop ใน session |
| max_budget_usd | "Kill switch ด้านเงิน" | เพดานต้นทุนของ session โดยจะยกเลิกเมื่อใช้เกิน |
| Velocity limit | "เพดานอัตราการใช้จ่าย" | ขีดจำกัดการใช้จ่ายในช่วงเวลาสั้น (เช่น $50 / 10 นาที) |
| Tiered routing | "ใช้โมเดลเล็กก่อน" | ใช้โมเดลราคาถูกเป็นค่าเริ่มต้น และเลื่อนระดับก็ต่อเมื่อ classifier เห็นว่าจำเป็น |
| Prompt caching | "Cache ของ system prompt" | Cache ฝั่ง provider ลดต้นทุน token ของการส่งซ้ำให้เกือบเป็นศูนย์ |
| HITL checkpoint | "ด่านอนุมัติโดยคน" | ต้องให้คนกดอนุมัติก่อนทำ action ที่มีต้นทุนสูง |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic Claude Code Agent SDK — agent loop and budgets](https://code.claude.com/docs/en/agent-sdk/agent-loop) — `max_turns`, `max_budget_usd`, allowlist ของ tool
- [Microsoft Agent Framework — human-in-the-loop and governance](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — checkpoint ของ cost governor
- [Anthropic — Claude Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview) — การควบคุมต้นทุนฝั่ง provider
- [Anthropic — Prompt caching (Claude API docs)](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) — กลไกการทำงานของ caching
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — โปรไฟล์ต้นทุนของ agent ที่ทำงานระยะยาว
