# มรดกของ FIPA-ACL และ Speech Acts (Heritage of FIPA-ACL and Speech Acts)

> ก่อน MCP ก่อน A2A มี FIPA-ACL อยู่แล้ว ในปี 2000 Foundation for Intelligent Physical Agents (FIPA ซึ่งต่อมากลายเป็นคณะกรรมการมาตรฐานของ IEEE Computer Society ในปี 2005) ได้รับรองภาษาสื่อสารของ agent ที่มี performative 20 ตัว ภาษาเนื้อหา 2 ภาษา และชุดโปรโตคอลการโต้ตอบ ได้แก่ contract net, subscribe/notify และ request-when มันค่อย ๆ เลือนหายไปจากอุตสาหกรรมเพราะภาระของ ontology หนักเกินไปสำหรับเว็บ แต่การกลับมาของระบบ multi-agent ในยุค LLM กำลังเขียนแนวคิดเดิมขึ้นมาใหม่แบบเงียบ ๆ โดยไม่มีความหมายเชิงรูปนัย: สัญญา JSON ทำหน้าที่แทน performative และภาษาธรรมชาติทำหน้าที่แทน ontology บทเรียนนี้อ่าน FIPA-ACL อย่างจริงจัง เพื่อให้คุณเห็นว่าการตัดสินใจด้านโปรโตคอลในปี 2026 ข้อไหนเป็นการคิดซ้ำ ข้อไหนเป็นของใหม่จริง และจุดไหนที่คลื่นปัจจุบันกำลังจะไปค้นพบปัญหาที่ทศวรรษ 2000 แก้ไปแล้ว

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 01 (Why Multi-Agent)
**Time:** ~60 minutes

## ปัญหา (Problem)

ภูมิทัศน์โปรโตคอลของ agent ในปี 2026 วุ่นวายมาก: MCP สำหรับ tools, A2A สำหรับ agents, ACP สำหรับ audit ระดับองค์กร, ANP สำหรับความไว้วางใจแบบกระจายศูนย์, NLIP สำหรับเนื้อหาภาษาธรรมชาติ รวมถึง CA-MCP และงานวิจัยอีกกว่าสองโหลที่เสนอมา ทุกสเปกประกาศตัวว่าเป็นรากฐาน

ถ้าอ่านอย่างตรงไปตรงมา ส่วนใหญ่กำลังคิดซ้ำแผนผังการตัดสินใจอายุยี่สิบปีที่เจาะจงมาก ทฤษฎี speech act ของ Austin (1962) และ Searle (1969) ให้แนวคิดว่า "คำพูดคือการกระทำ" KQML (1993) ทำให้แนวคิดนี้กลายเป็นโปรโตคอลบนสาย FIPA-ACL (รับรองในปี 2000) สร้างมาตรฐานอ้างอิงที่ชัดเจน: performative 20 ตัว ภาษาเนื้อหา SL0/SL1 และโปรโตคอลการโต้ตอบสำหรับ contract-net และ subscribe-notify JADE และ JACK คือแพลตฟอร์มอ้างอิงบน Java งานนี้เลือนหายไปราวปี 2010 เพราะภาระของ ontology หนักเกินไป และเว็บกำลังชนะอยู่

เมื่อคุณดู `tools/call` ของ MCP, task lifecycle ของ A2A หรือ shared context store ของ CA-MCP คุณกำลังมองการเรียบเรียง FIPA ใหม่ในรูปแบบ JSON ที่นุ่มกว่า การรู้ที่มาให้คุณรู้สองเรื่อง: นวัตกรรมใหม่ข้อไหนเป็นแค่การคิดซ้ำ และความล้มเหลวเก่าข้อไหนที่สเปกใหม่จะกลับไปเจอซ้ำอีก

## แนวคิด (Concept)

### Speech acts ในย่อหน้าเดียว

Austin สังเกตว่าประโยคบางประเภทไม่ได้บรรยายโลก แต่เปลี่ยนโลก เช่น "ฉันสัญญา" "ฉันขอ" "ฉันประกาศ" เขาเรียกสิ่งเหล่านี้ว่า performative utterance Searle จัดหมวดหมู่เป็นห้าประเภท ได้แก่ assertive, directive, commissive, expressive และ declarative KQML (Finin et al., 1993) ทำให้แนวคิดนี้ใช้งานได้กับซอฟต์แวร์ agent: ข้อความหนึ่งประกอบด้วย performative (การกระทำ) และ content (สิ่งที่การกระทำนั้นเกี่ยวข้องด้วย) FIPA-ACL แก้ช่องโหว่ของ KQML และสร้างมาตรฐานรอบ performative 20 ตัว

### Performative ทั้งยี่สิบของ FIPA (รายการบางส่วน)

| Performative | ความหมาย |
|---|---|
| `inform` | "ฉันบอกคุณว่า P เป็นจริง" |
| `request` | "ฉันขอให้คุณทำ X" |
| `query-if` | "P เป็นจริงหรือไม่?" |
| `query-ref` | "ค่าของ X คืออะไร?" |
| `propose` | "ฉันเสนอให้เราทำ X" |
| `accept-proposal` | "ฉันตอบรับข้อเสนอ" |
| `reject-proposal` | "ฉันปฏิเสธข้อเสนอ" |
| `agree` | "ฉันตกลงที่จะทำ X" |
| `refuse` | "ฉันปฏิเสธที่จะทำ X" |
| `confirm` | "ฉันยืนยันว่า P เป็นจริง" |
| `disconfirm` | "ฉันปฏิเสธ P" |
| `not-understood` | "ข้อความของคุณแยกวิเคราะห์ไม่ได้" |
| `cfp` | "เรียกหาข้อเสนอเกี่ยวกับ X" |
| `subscribe` | "แจ้งฉันเมื่อ X เปลี่ยน" |
| `cancel` | "ยกเลิก X ที่กำลังดำเนินอยู่" |
| `failure` | "ฉันลองทำ X แล้วแต่ล้มเหลว" |

รายการเต็มอยู่ใน `fipa00037.pdf` (FIPA ACL Message Structure) ประเด็นไม่ได้อยู่ที่การท่องจำ แต่อยู่ที่ว่าแต่ละตัวสอดคล้องกับ primitive ที่โปรโตคอล LLM ในที่สุดก็จะเพิ่มกลับเข้ามาอีก

### ข้อความ FIPA-ACL มาตรฐาน

```
(inform
  :sender       agent1@platform
  :receiver     agent2@platform
  :content      "((price IBM 83))"
  :language     SL0
  :ontology     finance
  :protocol     fipa-request
  :conversation-id   conv-42
  :reply-with   msg-17
)
```

มีเจ็ดฟิลด์ที่บรรจุซองโปรโตคอล และหนึ่งฟิลด์ (`content`) ที่บรรจุ payload ฟิลด์ที่เหลือคือสิ่งที่คุณจะคิดซ้ำทุกครั้งที่เพิ่ม retry, threading และ ontology เข้าไปในโปรโตคอล JSON

### แพลตฟอร์มดั้งเดิมสองตัว

**JADE** (Java Agent DEvelopment framework, 1999–ทศวรรษ 2020) เป็นรันไทม์ที่รองรับ FIPA และถูกใช้มากที่สุด Agent สืบทอดคลาสฐาน แลกเปลี่ยนข้อความ ACL ทำงานภายใน container และประสานงานด้วย "behaviors" ไลบรารีโปรโตคอลการโต้ตอบมาพร้อม contract-net, subscribe-notify, request-when และ propose-accept

**JACK** (Agent Oriented Software, เชิงพาณิชย์) เน้นการให้เหตุผลแบบ BDI (Belief-Desire-Intention) บนข้อความ FIPA มีความเป็นทางการมากกว่า แต่ถูกนำไปใช้น้อยกว่า

ทั้งสองแพลตฟอร์มเสื่อมลงเมื่อ web stack เข้ายึด use case ของ multi-agent MCP และ A2A คือ "container" ระดับรันไทม์ของปี 2026

### ทำไม FIPA จึงเลือนหาย

- **ภาระของ ontology** FIPA ต้องใช้ ontology ที่ใช้ร่วมกันเพื่อแยกวิเคราะห์ `content` การตกลง ontology ต้องใช้กระบวนการมาตรฐานหลายปี เว็บใช้แค่ HTTP + JSON
- **ความหมายเชิงรูปนัยที่ไม่มีใครใช้** SL (Semantic Language) ให้เงื่อนไขความจริงที่เข้มงวด แต่ระบบ production ส่วนใหญ่ใช้เนื้อหาอิสระและไม่สนรูปนัยนั้น
- **การผูกติดกับเครื่องมือ** JADE รองรับแค่ Java และ JACK เป็นเชิงพาณิชย์ ทีมที่ใช้หลายภาษาจึงเลี่ยงทั้งสองตัว
- **อินเทอร์เน็ตชนะ stack** REST ตามด้วย JSON-RPC และ gRPC เข้ามาแทนการขนส่งของ ACL

### การกลับมาของ LLM คือ FIPA ฉบับเบา

เปรียบเทียบ FIPA `request` กับ MCP `tools/call`:

```
(request                                {
  :sender  agent1                         "jsonrpc": "2.0",
  :receiver tool-server                   "method":  "tools/call",
  :content "(lookup stock IBM)"           "params":  {"name":"lookup_stock",
  :ontology finance                                   "arguments":{"symbol":"IBM"}},
  :conversation-id c42                    "id": 42
)                                        }
```

ซองเดียวกัน แต่ไวยากรณ์ต่างกัน ทั้งคู่บรรจุ: ใครเป็นผู้ส่ง ส่งถึงใคร เจตนา payload และ correlation id ไม่มีอันไหนเป็นการปฏิวัติเหนืออีกอันหนึ่ง เป็นเพียงการแลกเปลี่ยนที่ต่างกันบนการออกแบบเดียวกัน

การสำรวจปี 2025 ของ Liu et al. ("A Survey of Agent Interoperability Protocols: MCP, ACP, A2A, ANP", arXiv:2505.02279) ทำให้สายสัมพันธ์นี้ชัดเจน: MCP สอดคล้องกับ speech act แบบใช้ tool, A2A กับ speech act ระหว่าง agent ด้วยกัน, ACP กับ speech act แบบ audit trail และ ANP กับส่วนขยายของ decentralized identity สเปกใหม่คือลูกหลานของ ACL ที่ใช้ไวยากรณ์ JSON และความหมายที่หลวมกว่า

### ข้อแลกเปลี่ยนที่บอกตรง ๆ

**สิ่งที่ FIPA ให้และสเปกสมัยใหม่ตัดออก:**

- ความหมายเชิงรูปนัย คุณสามารถพิสูจน์ได้ว่า `inform` หมายความว่าผู้ส่งเชื่อในเนื้อหานั้น
- แคตตาล็อกมาตรฐานของ performative คุณไม่ต้องมาถกเถียงซ้ำว่า "เราควรมี `cancel` หรือไม่?"
- รูปแบบโปรโตคอลการโต้ตอบที่สะสมมาหลายสิบปี ได้แก่ contract-net, subscribe-notify, propose-accept พร้อมคุณสมบัติความถูกต้องที่ทราบแล้ว

**สิ่งที่สเปกสมัยใหม่ให้และ FIPA ไม่มี:**

- payload แบบ JSON ที่ใช้ได้กับเครื่องมือสมัยใหม่ทุกตัว
- เนื้อหาภาษาธรรมชาติที่ LLM ตีความได้โดยไม่ต้องมี ontology ที่เขียนด้วยมือ
- การขนส่งบน web stack (HTTP, SSE, WebSocket)
- การค้นหาความสามารถผ่าน MCP `server/discover` แบบ live และ A2A Agent Cards

ความหมายของเจตนาที่หลวมกว่าทำให้การ implement ง่ายขึ้น นั่นคือข้อแลกเปลี่ยนที่แท้จริง

### โปรโตคอลการโต้ตอบที่คุ้มค่าแก่การนำกลับมาใช้

FIPA มีโปรโตคอลการโต้ตอบประมาณ 15 แบบ สามแบบที่คุ้มค่าแก่การนำมาใช้ในระบบ multi-agent ของ LLM:

1. **Contract Net Protocol (CNP)** Manager ส่ง `cfp` (call for proposals) ผู้เสนอราคาตอบด้วย `propose` แล้ว manager ตอบรับหรือปฏิเสธ นี่คือรูปแบบตลาดงานมาตรฐาน (Phase 16 · 16 Negotiation)
2. **Subscribe/Notify** ผู้ติดตามส่ง `subscribe` ผู้เผยแพร่ส่ง `inform` ทุกครั้งที่หัวข้อเปลี่ยน นี่คือ event bus ทุกตัวในปี 2026
3. **Request-When** "ทำ X เมื่อเงื่อนไข Y เป็นจริง" การกระทำที่หน่วงเวลาพร้อมเงื่อนไขเบื้องต้น ในปี 2026 สิ่งที่คล้ายกันคือ deferred task ใน durable workflow engine (Phase 16 · 22 Production Scaling)

แต่ละแบบแมปเข้ากับ message queue สมัยใหม่, HTTP + polling หรือการสตรีมด้วย SSE ได้อย่างสะอาด

### สิ่งที่พังเมื่อตัด ontology ออก

เมื่อไม่มี ontology ที่ใช้ร่วมกัน agent ต้องอนุมานความหมายจากเนื้อหาภาษาธรรมชาติ โหมดความล้มเหลวที่มีบันทึกไว้ในปี 2026 คือ **semantic drift**: agent สองตัวใช้คำเดียวกัน (`"customer"`) กับแนวคิดที่ต่างกันเล็กน้อย agent ฝั่งรับลงมือตามการตีความที่ผิด และไม่มี schema validator ตัวใดจับได้ ข้อกำหนด ontology ของ FIPA จะปฏิเสธข้อความนั้นตั้งแต่ตอนแยกวิเคราะห์

วิธีลดความเสี่ยงโดยไม่ต้องใช้ ontology เต็มรูปแบบ:

- JSON Schema บน `content` ปฏิเสธข้อผิดพลาดเชิงโครงสร้างตั้งแต่ระดับ wire
- Typed artifacts (A2A) ปฏิเสธ modality ที่ผิด
- Performative ที่ระบุชัดในซอง ทำให้เจตนาไม่คลุมเครือแม้เนื้อหาจะเป็นภาษาธรรมชาติ

### สเปกปี 2026 แมปกับที่มาจาก speech act

| สเปกสมัยใหม่ | ตัวเทียบใน FIPA | สิ่งที่ยังคงไว้ | สิ่งที่ตัดออก |
|---|---|---|---|
| MCP `tools/call` | `request` | เจตนาที่ระบุชัด, correlation id | ความหมายเชิงรูปนัย, ontology |
| MCP `resources/read` | `query-ref` | เจตนาที่ระบุชัด, correlation id | ความหมายเชิงรูปนัย |
| A2A Task lifecycle | contract-net + request-when | วงจรชีวิตแบบ async, การเปลี่ยนสถานะ | การรับประกันความสมบูรณ์เชิงรูปนัย |
| A2A streaming events | subscribe/notify | การ push แบบ async | การsubscribe ด้วย typed predicate |
| CA-MCP shared context | blackboard (Hayes-Roth 1985) | หน่วยความจำร่วมที่หลายฝ่ายเขียนได้ | โมเดลความสอดคล้องเชิงตรรกะ |
| NLIP | เนื้อหาภาษาธรรมชาติ | เป็น LLM-native | schema |

เมื่ออ่านตารางจากบนลงล่าง รูปแบบคือ: เก็บ primitive เชิงโครงสร้างไว้ ตัดรูปนัยทิ้ง แล้วปล่อยให้ LLM จัดการความคลุมเครือเอง

```figure
sw-contract-net
```
## ลงมือสร้าง (Build It)

`code/main.py` เป็นตัวแปลภาษา FIPA-ACL ที่ใช้เฉพาะ standard library ของ Python โดยเข้ารหัสและถอดรหัสซองข้อความ ACL มาตรฐาน และแสดงให้เห็นว่าโครงสร้างข้อความของ MCP และ A2A ทุกแบบลดรูปลงเหลือเจ็ดฟิลด์เดียวกันได้อย่างไร เดโมนี้:

- เข้ารหัสข้อความรูปแบบ MCP และ A2A ห้าข้อความให้เป็น FIPA-ACL
- ถอดรหัส FIPA-ACL กลับเป็นรูปแบบสมัยใหม่ที่เทียบเท่ากัน
- รัน Contract Net negotiation แบบง่ายระหว่างผู้จัดการหนึ่งคนกับผู้เสนอราคาสามคน โดยใช้ `cfp`, `propose`, `accept-proposal`, `reject-proposal`

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือ trace เปรียบเทียบเคียงข้างกัน แสดงข้อความสมัยใหม่แต่ละข้อความทั้งในรูปแบบ JSON ปี 2026 และในรูปแบบ FIPA-ACL จากนั้นเป็นการแปลงไปกลับของ contract-net bid หนึ่งรายการ primitive ของโปรโตคอลยังคงอยู่ครบหลังการแปลงไปกลับ ต่างกันเพียงไวยากรณ์เท่านั้น

## ใช้งาน (Use It)

`outputs/skill-fipa-mapper.md` เป็น skill ที่อ่านสเปกของ agent protocol ใดก็ได้ แล้วสร้างการแมปไปยัง FIPA-ACL ใช้ก่อนนำโปรโตคอลใหม่มาใช้ เพื่อตอบคำถามว่า: "นี่เป็นของใหม่จริงหรือเป็น `inform` ที่เขียนด้วยไวยากรณ์ JSON?"

## ส่งขึ้นใช้งานจริง (Ship It)

อย่านำ FIPA-ACL กลับมาใช้ แต่ให้นำ checklist ของมันกลับมาใช้แทน:

- intent primitive (performative) ของแต่ละข้อความคืออะไร
- มี correlation id สำหรับ request-response และการยกเลิกหรือไม่
- มี content language ที่ระบุชัดเจนหรือไม่ (JSON-RPC, plain text, structured typed artifact)
- interaction protocol เป็น first-class หรือคุณกำลังเขียน contract-net ขึ้นใหม่ตั้งแต่ศูนย์
- จะเกิดอะไรขึ้นเมื่อ agent สองตัวไม่เห็นตรงกันเรื่องความหมายของ content (semantic drift)

บันทึกคำถามทั้งห้าข้อนี้สำหรับโปรโตคอลใหม่ทุกตัวก่อนนำขึ้นใช้งานจริง

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สังเกตการเข้ารหัสแบบไป-กลับ ระบุว่า performative ของ FIPA ตัวใดสอดคล้องกับ `tools/call`, `resources/read` และการสร้าง task ของ A2A
2. ขยาย contract-net demo ด้วย performative `cancel` ที่ให้ผู้จัดการถอนงานกลางการประมูลได้ กรณีความล้มเหลวใดที่ `cancel` แก้ได้ แต่การ retry อย่างเดียวแก้ไม่ได้
3. อ่าน FIPA ACL Message Structure (http://www.fipa.org/specs/fipa00037/) ส่วน 4.1–4.3 เลือก performative หนึ่งตัวที่ไม่ได้อยู่ในบทเรียนนี้ แล้วอธิบายสิ่งที่เทียบเท่าใน JSON-RPC สมัยใหม่
4. อ่าน Liu et al., arXiv:2505.02279 สำหรับ MCP, A2A, ACP, ANP แต่ละตัว ระบุว่าเก็บและตัดตระกูล performative ของ FIPA ตัวใดออกบ้าง
5. ออกแบบ JSON-Schema ขั้นต่ำสำหรับฟิลด์ `content` ของ performative `request` ในระบบของคุณเอง schema นั้นให้อะไรกับคุณที่ภาษาธรรมชาติล้วนให้ไม่ได้ และมีต้นทุนอะไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Speech act | "ถ้อยคำที่ทำบางสิ่ง" | Austin/Searle: มองถ้อยคำเป็นการกระทำ เป็นต้นแบบเชิงทฤษฎีของ ACL |
| FIPA | "XML เก่าๆ อันนั้น" | Foundation for Intelligent Physical Agents กำหนดมาตรฐาน ACL ในปี 2000 และกลายเป็นคณะกรรมการมาตรฐานของ IEEE Computer Society ในปี 2005 |
| ACL | "Agent Communication Language" | ฟอร์แมตซองข้อความของ FIPA: performative + content + metadata |
| Performative | "คำกริยา" | คลาสของเจตนาในข้อความ: `inform`, `request`, `propose`, `cfp` ฯลฯ |
| KQML | "รุ่นก่อนของ FIPA" | Knowledge Query and Manipulation Language (1993) ง่ายกว่าและแคบกว่า |
| Ontology | "คำศัพท์ที่ใช้ร่วมกัน" | นิยามเชิงรูปนัยของแนวคิดที่ content language พูดถึง |
| SL0 / SL1 | "content language ของ FIPA" | Semantic Language ระดับ 0 และ 1 ตระกูล content language เชิงรูปนัย |
| Contract Net | "ตลาดงาน" | ผู้จัดการส่ง cfp ผู้เสนอราคาตอบกลับด้วยข้อเสนอ แล้วผู้จัดการตอบรับ เป็น interaction protocol มาตรฐาน |
| Interaction protocol | "รูปแบบของชุดข้อความ" | ลำดับของ performative ที่ทราบความถูกต้องแน่ชัด เช่น request-when, subscribe-notify |

## อ่านเพิ่มเติม (Further Reading)

- [Liu et al. — A Survey of Agent Interoperability Protocols: MCP, ACP, A2A, ANP](https://arxiv.org/html/2505.02279v1) — การสำรวจปี 2025 ที่เชื่อมสเปกสมัยใหม่เข้ากับรากฐานของ FIPA
- [FIPA ACL Message Structure Specification (fipa00037)](http://www.fipa.org/specs/fipa00037/) — ฟอร์แมตซองข้อความที่ได้รับการรับรองในปี 2000
- [FIPA Communicative Act Library Specification (fipa00037)](http://www.fipa.org/specs/fipa00037/) — แคตตาล็อก performative ฉบับเต็ม
- [MCP specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) — tool-use แบบ stateless ในปัจจุบัน ซึ่งเทียบเท่ากับ `request`/`query-ref`
- [A2A specification](https://a2a-protocol.org/latest/specification/) — agent-peer สมัยใหม่ที่เทียบเท่ากับ contract-net และ subscribe-notify
