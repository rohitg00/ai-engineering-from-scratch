# Tool Interface: ทำไม Agent ถึงต้องมี I/O แบบมีโครงสร้าง (The Tool Interface — Why Agents Need Structured I/O)

> โมเดลภาษาสร้าง token ส่วนโปรแกรมลงมือทำงาน ช่องว่างระหว่างสองสิ่งนี้คือ tool interface ซึ่งเป็นสัญญาที่ให้โมเดลขอให้ทำการกระทำบางอย่าง และให้ host เป็นผู้ดำเนินการ ทุก stack ในปี 2026 ไม่ว่าจะเป็น function calling ของ OpenAI, Anthropic และ Gemini, `tools/call` ของ MCP หรือ task parts ของ A2A ล้วนเป็นการเข้ารหัสลูปสี่ขั้นตอนเดียวกันในรูปแบบต่างกัน บทเรียนนี้จะอธิบายลูปนั้นและแสดงกลไกขั้นต่ำที่จำเป็นในการรันมัน

**Type:** Learn
**Languages:** Python (stdlib, no LLM)
**Prerequisites:** Phase 11 (LLM completion APIs)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม LLM ที่สร้างได้แค่ข้อความ จึงไม่สามารถลงมือทำอะไรกับโลกจริงได้ด้วยตัวเอง
- วาดลูป tool call สี่ขั้นตอน (describe → decide → execute → observe) และระบุว่าใครเป็นเจ้าของแต่ละขั้นตอน
- เขียนนิยามของเครื่องมือเป็นสี่ส่วน ได้แก่ ชื่อ คำอธิบาย input ในรูป JSON Schema และฟังก์ชัน executor ที่ให้ผลลัพธ์แน่นอน
- แยกความต่างระหว่างเครื่องมือแบบ pure กับเครื่องมือที่มี side effect และอธิบายว่าทำไมการแยกนี้จึงสำคัญต่อความปลอดภัย

## ปัญหา (The Problem)

LLM จะให้ probability distribution ของ token ถัดไป นั่นคือพื้นที่ output ทั้งหมดของมัน ถ้าคุณถามโมเดลแชทว่า "ตอนนี้อากาศที่เบงกาลูรูเป็นอย่างไร" มันจะเขียนประโยคที่ฟังดูสมเหตุสมผลได้ แต่มันโทรเข้า weather API ไม่ได้ ประโยคนั้นอาจถูกโดยบังเอิญ หรือข้อมูลอาจเก่าไปสามวันแล้วก็ได้

การปิดช่องว่างนี้คือเป้าหมายของ tool interface โปรแกรม host ซึ่งอาจเป็น agent runtime ของคุณ, Claude Desktop, ChatGPT, Cursor หรือ script ที่คุณเขียนเอง จะประกาศรายการเครื่องมือที่เรียกใช้ได้ให้โมเดลทราบ เมื่อโมเดลตัดสินใจว่าต้องมีการกระทำ มันจะ emit payload ที่มีโครงสร้าง ระบุชื่อเครื่องมือและ argument ของมัน Host จะ parse payload นั้น รันเครื่องมือจริง แล้วส่งผลลัพธ์กลับให้โมเดล ลูปนี้จะดำเนินต่อไปจนกว่าโมเดลจะตัดสินใจว่าไม่ต้องเรียกเครื่องมืออีก

สัญญาเวอร์ชันแรกนี้ถูกปล่อยในเดือนมิถุนายน 2023 ในชื่อพารามิเตอร์ "functions" ของ OpenAI จากนั้น Anthropic เปิดตัว `tool_use` blocks ใน Claude 2.1 และ Gemini เพิ่ม `functionDeclarations` ตามมาอีกไม่กี่เดือน ตอนนี้ผู้ให้บริการทุกรายใช้รูปแบบเดียวกัน คือรับรายการเครื่องมือที่มีชนิดข้อมูลตาม JSON Schema และส่ง tool call กลับมาเป็น JSON payload Model Context Protocol (พฤศจิกายน 2024) ทำให้สัญญานี้เป็นภาพรวม จึงทำให้ tool registry เดียวใช้ได้กับทุกโมเดล ส่วน A2A (เมษายน 2026, v1.0) นำ primitive เดียวกันมาใช้กับการมอบหมายงานระหว่าง agent

ลูปสี่ขั้นตอนคือ invariant ที่อยู่เบื้องหลังทั้งหมดนี้ ทุกอย่างอื่นใน Phase 13 เป็นการขยายความจากลูปนี้

## แนวคิด (The Concept)

### ขั้นที่ 1: อธิบาย (describe)

Host จะประกาศแต่ละเครื่องมือให้โมเดลทราบด้วยสามฟิลด์ ส่วนที่สี่คือ executor ซึ่งจะอยู่ฝั่ง host และไม่ถูกส่งไปถึงโมเดลเลย

- **ชื่อ** ตัวระบุที่คงที่และอ่านได้ด้วยเครื่อง เช่น `get_weather` ไม่ใช่ "weather thing"
- **คำอธิบาย** คำอธิบายภาษาธรรมชาติหนึ่งย่อหน้า เช่น "ใช้เมื่อผู้ใช้ถามเกี่ยวกับสภาพอากาศปัจจุบันของเมืองใดเมืองหนึ่ง อย่าใช้กับข้อมูลย้อนหลัง"
- **Input schema** อ็อบเจกต์ JSON Schema (draft 2020-12) ที่อธิบาย argument ของเครื่องมือ

โมเดลจะได้รับรายการนี้ ผู้ให้บริการสมัยใหม่จะแปลงการประกาศเหล่านี้เป็น system prompt ด้วย template เฉพาะของแต่ละผู้ให้บริการ ดังนั้นในฐานะผู้เรียกใช้ คุณจึงต้องจัดการแค่รูปแบบที่มีโครงสร้างเท่านั้น

### ขั้นที่ 2: ตัดสินใจ (decide)

จากข้อความของผู้ใช้และเครื่องมือที่มีอยู่ โมเดลจะเลือกพฤติกรรมหนึ่งในสามแบบ

1. **ตอบตรงๆ** เป็นข้อความ ไม่มีการเรียกเครื่องมือ
2. **เรียกเครื่องมือหนึ่งตัวหรือมากกว่า** โดย emit อ็อบเจกต์การเรียกที่มีโครงสร้าง ภายใต้ `parallel_tool_calls: true` (เป็นค่าเริ่มต้นของ OpenAI และ Gemini และเป็นตัวเลือกที่ต้องเปิดเองบน Anthropic) โมเดลสามารถ emit การเรียกหลายรายการในเทิร์นเดียวได้
3. **ปฏิเสธ** โหมด strict ของ structured outputs สามารถส่งบล็อก `refusal` ที่มีชนิดข้อมูลแทนการเรียกเครื่องมือได้

Payload ของ tool call มีสามฟิลด์ที่คงที่ ได้แก่ `id` ของการเรียก `name` ของเครื่องมือ และอ็อบเจกต์ JSON `arguments` id มีไว้เพื่อให้ host เชื่อมโยงผลลัพธ์ที่กลับมาทีหลังกับการเรียกเฉพาะครั้งนั้นได้ ซึ่งสำคัญมากเมื่อการเรียกแบบขนานกลับมาไม่ตรงลำดับ

### ขั้นที่ 3: ดำเนินการ (execute)

Host จะรับการเรียก ตรวจสอบ argument เทียบกับ schema ที่ประกาศไว้ แล้วรัน executor argument ที่ไม่ถูกต้องหมายความว่าโมเดล hallucinate ฟิลด์หรือใช้ชนิดข้อมูลผิด ซึ่งเป็นความล้มเหลวที่พบบ่อยมากในโมเดลที่ไม่แข็งแรงนัก Host ระดับ production จะจัดการ argument ที่ไม่ถูกต้องด้วยวิธีใดวิธีหนึ่งจากสามวิธี คือ ล้มทันทีและแจ้ง error ให้โมเดลทราบ, ซ่อม JSON ด้วย parser ที่มีข้อจำกัด หรือ ให้โมเดลลองใหม่โดยใส่ error จากการตรวจสอบลงใน prompt

ตัว executor เป็นโค้ดธรรมดา อาจเป็น Python, TypeScript, shell command หรือ database query มันสร้างผลลัพธ์ ซึ่งโดยทั่วไปเป็น string แต่อาจเป็นค่า JSON ใดก็ได้ หรือเป็นบล็อกเนื้อหาที่มีโครงสร้าง (ข้อความ, รูปภาพ หรือ resource reference ใน MCP) ผลลัพธ์ต้องสามารถ serialize ได้

### ขั้นที่ 4: สังเกตผล (observe)

Host จะต่อผลลัพธ์ของเครื่องมือเข้ากับบทสนทนา (เป็นข้อความที่มี role `tool` และ `id` ที่ตรงกัน) แล้วเรียกโมเดลอีกครั้ง ตอนนี้โมเดลมี output ของเครื่องมืออยู่ใน context และสามารถให้คำตอบสุดท้ายหรือขอเรียกเครื่องมือเพิ่มได้ กระบวนการนี้จะดำเนินต่อไปจนกว่าโมเดลจะหยุด emit การเรียก หรือ host จะถึงขีดจำกัดความปลอดภัยของจำนวนรอบ

### การแบ่งระดับความเชื่อถือ

เครื่องมือมีสองประเภทที่สำคัญต่อความปลอดภัย

- **Pure** อ่านอย่างเดียว ให้ผลลัพธ์แน่นอน และไม่มี side effect เช่น `get_weather`, `search_docs`, `get_current_time` เรียกล่วงหน้าได้อย่างปลอดภัย
- **Consequential** เปลี่ยนแปลงสถานะ ใช้จ่ายเงิน หรือแตะต้องข้อมูลผู้ใช้ เช่น `send_email`, `delete_file`, `execute_trade` ต้องมีการควบคุมการเข้าถึง

"Rule of Two" ของ Meta สำหรับความปลอดภัยของ agent ในปี 2026 ระบุว่าในเทิร์นเดียว ต้องมีสิ่งเหล่านี้รวมกันได้มากที่สุดสองอย่าง คือ input ที่ไม่น่าเชื่อถือ ข้อมูลอ่อนไหว และการกระทำที่มี consequence Tool interface คือจุดที่คุณบังคับใช้กฎนี้ได้ ด้วยการปฏิเสธการเรียก ขอให้ผู้ใช้ยืนยัน หรือยกระดับขอบเขตสิทธิ์ ดูบทความความปลอดภัยฉบับเต็มได้ที่ Phase 13 · 15 และนโยบายสิทธิ์ระดับ agent ได้ที่ Phase 14 · 09

### ลูปนี้อยู่ที่ไหนบ้าง

| บริบท | ใครเป็นผู้อธิบาย | ใครเป็นผู้ตัดสินใจ | ใครเป็นผู้ดำเนินการ |
|-------|------------------|--------------------|---------------------|
| Function calling แบบเทิร์นเดียว (OpenAI/Anthropic/Gemini) | นักพัฒนาแอป | LLM | นักพัฒนาแอป |
| MCP | MCP server | LLM ผ่าน MCP client | MCP server |
| A2A | ผู้เผยแพร่ Agent Card | agent ที่เรียกใช้ | agent ที่ถูกเรียก |
| เว็บเบราว์เซอร์ (agent แบบ function-calling) | Browser extension / WebMCP | LLM | Browser runtime |

ทุกที่ใช้สี่ขั้นตอนเดียวกัน ชื่อคอลัมน์เปลี่ยนไป แต่โครงสร้างไม่เปลี่ยน

### ทำไมไม่สั่งให้โมเดล emit JSON ไปเลย

"ขอให้โมเดลตอบเป็น JSON" คือรูปแบบก่อนยุค function calling และมันล้มเหลวประมาณ 5 ถึง 15 เปอร์เซ็นต์ของเวลาในโมเดลระดับ frontier และล้มเหลวบ่อยกว่ามากในโมเดลขนาดเล็ก ความล้มเหลวได้แก่ ขาดวงเล็บ, มี trailing comma, ฟิลด์ที่ hallucinate และชนิดข้อมูลผิด คุณจึงต้องมีขั้นซ่อม JSON, การลองใหม่ หรือ constrained decoder

Native function calling ดีกว่าด้วยเหตุผลสามข้อ ข้อแรก ผู้ให้บริการเทรนโมเดลแบบ end-to-end บนรูปแบบการเรียกที่แน่นอน ทำให้อัตรา JSON ที่ถูกต้องขึ้นไปถึง 98 ถึง 99 เปอร์เซ็นต์ในโหมด strict ข้อที่สอง payload ของการเรียกอยู่ในช่อง protocol ของตัวเอง ไม่ได้อยู่ในข้อความอิสระ ดังนั้น tool call จะไม่รั่วไหลเข้าไปในคำตอบที่ผู้ใช้เห็น ข้อที่สาม ผู้ให้บริการบังคับให้ schema ถูกต้องด้วย constrained decoding (strict mode ของ OpenAI, `tool_use` ของ Anthropic, `responseSchema` ของ Gemini) output จึงรับประกันว่าผ่านการตรวจสอบ

Phase 13 · 02 เปรียบเทียบ API ของผู้ให้บริการทั้งสามรายแบบเคียงข้างกัน ส่วน Phase 13 · 04 ลงลึกเรื่อง structured outputs

### Circuit breaker

ลูปจะสิ้นสุดเมื่อโมเดลหยุด emit การเรียก หรือ host ถึงจำนวนเทิร์นสูงสุด ระบบ production มักตั้งค่านี้ไว้ระหว่าง 5 ถึง 20 เทิร์น ถ้าเกินกว่านั้น แทบแน่นอนว่าคุณกำลังติดอยู่ในลูปที่โมเดลออกไม่ได้ Claude Code ตั้งค่าเริ่มต้นไว้ที่ 20, OpenAI Assistants ที่ 10 และโหมด agent ของ Cursor ที่ 25

ทางเลือกคือลูปที่ไม่มีขอบเขต ซึ่งจะปรากฏขึ้นทุกหกเดือนในรูปของโพสต์ post-mortem ที่ว่า "agent ใช้เงิน API ไป 400 ดอลลาร์ข้ามคืน" อย่า ship โดยไม่มีขอบเขต

Phase 14 · 12 ครอบคลุม error recovery และ self-healing อย่างละเอียด ส่วน Phase 17 ครอบคลุม rate limit ระดับ production

### Phase 13 จะไปต่อที่ไหน

- บทเรียน 02 ถึง 05 ขัดเกลาพื้นผิว tool-call ระดับผู้ให้บริการ
- บทเรียน 06 ถึง 14 ขยายลูปให้เป็นภาพรวมใน MCP
- บทเรียน 15 ถึง 18 ป้องกันลูปจาก server ที่เป็นศัตรู ผู้ใช้ที่มีเจตนาร้าย และพื้นผิว remote auth ที่ไม่ได้รับการยืนยันตัวตน
- บทเรียน 19 ถึง 22 ขยายรูปแบบนี้ไปสู่การทำงานร่วมกันระหว่าง agent, observability, routing และการแพ็กเกจ
- บทเรียน 23 ส่ง ecosystem ที่สมบูรณ์ซึ่งใช้ primitive ทุกตัว

บทเรียนที่เหลือทุกบทเป็นการขยายความของลูปสี่ขั้นตอนนี้ ให้จำไว้เป็น invariant

```figure
tp-tool-loop
```

## วิธีใช้งาน (Use It)

`code/main.py` รันลูปสี่ขั้นตอนโดยไม่ใช้ LLM ฟังก์ชัน "decider" ปลอมจะจำลองโมเดลด้วยการจับคู่รูปแบบจากข้อความของผู้ใช้ ส่วน executor, schema validator และ harness ของขั้น observe เป็นของจริง รันเพื่อดูลำดับการร้องขอและการตอบกลับทั้งหมด พร้อมสถานะกลางที่พิมพ์ออกมาได้ จากนั้นในบทเรียนถัดไปคุณจะแทนที่ fake decider ด้วยผู้ให้บริการจริงรายใดก็ได้

สิ่งที่ควรสังเกต

- tool registry เก็บสี่ฟิลด์ต่อเครื่องมือ ได้แก่ ชื่อ คำอธิบาย schema และ reference ของ executor มีเพียงสามฟิลด์แรกเท่านั้นที่ส่งไปยังโมเดล
- validator เป็นชุดย่อยขั้นต่ำของ JSON Schema (types, required, enum, min/max) เขียนด้วยไลบรารีมาตรฐานเท่านั้น Phase 13 · 04 มีตัวที่สมบูรณ์กว่า
- ลูปจำกัดจำนวนรอบไว้ที่ห้า agent ระดับ production ต้องการ circuit breaker แบบนี้พอดี
## Ship It

บทเรียนนี้สร้าง `outputs/skill-tool-interface-reviewer.md` ขึ้นมา โดยรับ tool definition ฉบับร่าง (name + description + schema + โครงของ executor) แล้วตรวจสอบความพร้อมสำหรับ loop: name เป็น machine-stable หรือไม่, description เป็น usage brief ที่สมบูรณ์หรือไม่, schema ใช้ JSON Schema 2020-12 ถูกต้องหรือไม่, และการแยกประเภท pure กับ consequential ชัดเจนหรือไม่

## แบบฝึกหัด (Exercises)

1. เพิ่ม tool ที่สี่ให้กับ `code/main.py` ชื่อ `get_stock_price(ticker)` เขียน description ว่า "Use when the user asks for a current stock price by ticker. Do not use for historical prices or market summaries." รัน harness และยืนยันว่า fake decider ส่ง query ที่มี ticker ไปยัง tool ใหม่

2. ทดสอบให้ schema validator พัง ส่ง call ที่ `arguments` object ขาด required field และยืนยันว่า host ปฏิเสธก่อนการรัน จากนั้นส่ง call ที่มี field ไม่รู้จักเพิ่มเข้ามา ตัดสินใจว่า host ควรปฏิเสธหรือข้ามไป พร้อมให้เหตุผลด้านความปลอดภัยประกอบการเลือก

3. แยกประเภท tool ทุกตัวใน harness ว่าเป็น pure หรือ consequential เพิ่ม flag `consequential: true` ใน registry entry ที่ต้องใช้ และปรับ loop ให้พิมพ์บรรทัด "would confirm with user" ทุกครั้งที่เลือก consequential tool นี่คือโครงสร้างของ confirmation gate ที่ production host ทุกตัวต้องมี

4. วาด loop สี่ขั้นบนกระดาษ โดยกรอกตาราง provider-column ด้านบนสำหรับ client ที่คุณชอบ (Claude Desktop, Cursor, ChatGPT หรือ custom stack) แล้วเทียบกับ variant ที่เฉพาะกับ MCP ใน Phase 13 · 06

5. อ่าน function-calling guide ของ OpenAI ตั้งแต่ต้นจนจบ ระบุ field เดียวที่อยู่ใน request แต่ไม่อยู่ใน loop สี่ขั้นตามที่นำเสนอในที่นี้ อธิบายว่ามันเพิ่มอะไรให้ และเหตุใดมันจึงสะดวกแต่ไม่จำเป็น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Tool | "สิ่งที่โมเดลเรียกใช้ได้" | ชุดสามส่วนของ name + input ที่มี type ตาม JSON Schema + executor function |
| Function calling | "Native tool use" | การรองรับ API ระดับ provider สำหรับส่ง structured tool call แทนที่จะตอบเป็นข้อความร้อยแก้ว |
| Tool call | "คำขอของโมเดลให้ลงมือทำ" | JSON payload ที่มี `id`, `name`, `arguments` ซึ่งโมเดลส่งออกมา |
| Tool result | "สิ่งที่ tool ส่งกลับมา" | output ของ executor ที่ห่อด้วยข้อความบทบาท `tool` พร้อม id ที่ตรงกัน |
| Parallel tool calls | "เรียกหลายตัวพร้อมกัน" | call object หลายตัวในการตอบของโมเดลรอบเดียว เป็นอิสระต่อกันและเรียงลำดับได้ด้วย id |
| Strict mode | "การันตี JSON" | constrained decoding ที่บังคับให้ output ของโมเดลตรวจสอบผ่าน schema ที่ประกาศไว้ |
| Pure tool | "tool แบบอ่านอย่างเดียว" | ไม่มี side effect ปลอดภัยที่จะรันซ้ำ |
| Consequential tool | "tool ที่ลงมือทำ" | เปลี่ยนแปลงสถานะภายนอก ต้องมี gate, audit หรือการยืนยันจากผู้ใช้ |
| Four-step loop | "วงจรการเรียก tool" | describe → decide → execute → observe |
| Host | "Agent runtime" | โปรแกรมที่ถือ tool registry, เรียกโมเดล และรัน executor |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI — Function calling guide](https://platform.openai.com/docs/guides/function-calling) — เอกสารอ้างอิงหลักสำหรับการประกาศ tool และรูปแบบ call แบบ OpenAI
- [Anthropic — Tool use overview](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview) — รูปแบบ block `tool_use` / `tool_result` ของ Claude
- [Google — Gemini function calling](https://ai.google.dev/gemini-api/docs/function-calling) — `functionDeclarations` และความหมายของการเรียกแบบขนานใน Gemini
- [Model Context Protocol — Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) — การขยายแนวคิด tool interface แบบ stateless และไม่ผูกกับ provider ในปัจจุบัน
- [JSON Schema — 2020-12 release notes](https://json-schema.org/draft/2020-12/release-notes) — dialect ของ schema ที่ tool API สมัยใหม่ทุกตัวใช้
