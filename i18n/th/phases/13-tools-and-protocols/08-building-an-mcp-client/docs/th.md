# การสร้าง MCP Client: การค้นพบ การกำหนดเส้นทาง และการสำรองข้อมูลแบบสองยุค (Building an MCP Client: Discovery, Routing, and Dual-Era Fallback)

> MCP client สมัยใหม่จะส่งสัญญาของตัวเองซ้ำในทุกคำขอ การตัดสินใจด้านความเข้ากันได้ที่ยากที่สุดคือการรู้ว่าเมื่อไหร่ server เก่าเป็น server เก่าจริงๆ และเมื่อไหร่ server สมัยใหม่กำลังรายงาน error ที่แก้ไขได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13, Lesson 07
**Time:** ~85 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนทุกคำขอ MCP `2026-07-28` ด้วย metadata ปัจจุบัน
- Probe stdio server ด้วย `server/discover` และเลือกเวอร์ชันที่รองรับร่วมกัน
- อนุญาตการ probe แบบ legacy ที่มีขอบเขตจำกัด เฉพาะ peer ที่ allowlist ไว้อย่างชัดเจนเท่านั้น
- ยอมรับยุค legacy ก็ต่อเมื่อผ่านการตรวจสอบผลลัพธ์ `initialize` เชิงบวกสำหรับ revision ที่รองรับแล้ว
- รวม tool list แบบกำหนดผลได้แน่นอน โดยไม่เขียนทับชื่อที่ซ้ำกันอย่างเงียบๆ
- กำหนดเส้นทางการเรียกไปยัง peer ที่เป็นเจ้าของแต่ละ tool โดยไม่สร้าง protocol session ขึ้นมาเอง

## ปัญหา (The Problem)

agent host มักจะคุยกับ MCP server มากกว่าหนึ่งตัว มันต้องค้นพบ server แต่ละตัว รวม catalog ของ tool แก้ชื่อที่ซ้ำ กำหนดเส้นทางการเรียก และกู้คืนจาก transport failure

การปรับปรุง revision ของ `2026-07-28` ทำให้สถานะปกติเรียบง่ายขึ้น เพราะแต่ละคำขอมีข้อมูลครบในตัวเอง แต่เรื่องความเข้ากันได้ทำให้ช่วงเริ่มต้นซับซ้อนขึ้น client อาจเจอสถานการณ์ดังนี้:

- modern server ที่รองรับเวอร์ชันที่ต้องการ;
- modern server ที่ส่งกลับ version หรือ header error ที่รู้จัก;
- legacy server ที่ไม่เคยได้ยินเรื่อง `server/discover` มาก่อน;
- legacy server ที่เงียบไปจนกว่าจะได้รับ `initialize`

การมองว่า probe error ทุกอย่างคือ legacy นั้นอันตราย คำขอ modern ที่ผิดรูปแบบ server ที่โหลดหนัก process ที่ตายไปแล้ว และ server เก่า อาจทำให้เกิด timeout หรือการปิด connection แบบเดียวกันได้ สัญญาณเหล่านี้กำกวม client ต้องรวมเจตนาของผู้ปฏิบัติงานที่ชัดเจนเข้ากับหลักฐานเชิงโปรโตคอลที่เป็นบวก ก่อนจะเลือกยุค legacy

## แนวคิดหลัก (The Concept)

### Peer ไม่ใช่ protocol session

เก็บ transport peer record หนึ่งรายการต่อ server process หรือ endpoint หนึ่งตัว:

- transport handle หรือ send function;
- ยุคโปรโตคอลและเวอร์ชันที่เลือกไว้;
- ความสามารถของ server ที่ค้นพบล่าสุด;
- tool list ที่กำหนดผลได้แน่นอนล่าสุด;
- request id ที่รอผลลัพธ์อยู่ สำหรับการจับคู่;
- สุขภาพของ transport

นี่คือการจัดการข้อมูลฝั่ง client ไม่ใช่สถานะ protocol session ใน MCP สมัยใหม่ server ยังคงได้รับ version และ capabilities ปัจจุบันในทุกคำขอ

### เขียนทุกคำขอ modern ตั้งแต่ศูนย์

```python
def modern_request(request_id, method, params, version, capabilities):
    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "method": method,
        "params": {
            **params,
            "_meta": {
                "io.modelcontextprotocol/protocolVersion": version,
                "io.modelcontextprotocol/clientCapabilities": capabilities,
                "io.modelcontextprotocol/clientInfo": CLIENT_INFO,
            },
        },
    }
```

อย่าแนบ metadata ไว้กับ connection object ครั้งเดียวแล้วสันนิษฐานว่ามันไปถึง wire แล้ว ให้ประทับตราและตรวจสอบคำขอที่ serialize แล้วขั้นสุดท้าย

### การค้นพบแบบ modern

`server/discover` ส่งกลับ supported version, server capabilities, instructions, cache hint และ server identity ที่แนะนำ client จะเลือก modern version ที่สูงที่สุดซึ่งรองรับร่วมกัน

การค้นพบเป็นตัวเลือกสำหรับ client ที่รองรับ modern อย่างเดียว แต่แนะนำให้ใช้บน stdio เพราะ legacy server บางตัวยอมรับการดำเนินการก่อนการ initialize ดังนั้นการส่ง `tools/list` ก่อนอาจให้ผลสำเร็จที่กำกวม `server/discover` สร้างขอบเขตยุคที่ชัดเจน

### การ probe ความเข้ากันได้บน stdio

client แบบสองยุคบน stdio จะส่ง `server/discover` พร้อม modern metadata ที่ต้องการก่อนคำขออื่นทั้งหมด ผลลัพธ์มีสามประเภท:

1. **DiscoverResult** server เป็น modern เลือกเวอร์ชันที่รองรับร่วมกันและดำเนินการต่อด้วย metadata ต่อคำขอ
2. **Error modern ที่รู้จัก** server เป็น modern สำหรับ `-32022` ให้เลือกจาก `data.supported` แล้วส่งคำขอใหม่พร้อม request id ใหม่ สำหรับ header หรือ capability error ให้แก้ไขคำขอ อย่าส่ง `initialize`
3. **สัญญาณที่กำกวม** JSON-RPC error ที่ไม่รู้จัก timeout การปิด connection หรือ response ว่าง ไม่ได้บ่งบอกยุคใดๆ ให้ปิดการทำงานแบบ fail closed เว้นแต่ peer นั้นจะถูกตั้งค่าไว้สำหรับความเข้ากันได้แบบ legacy

Modern protocol error ที่รู้จัก ได้แก่:

- `-32020` HeaderMismatch
- `-32021` MissingRequiredClientCapability
- `-32022` UnsupportedProtocolVersion

Modern error ที่รู้จักยังคงเป็น modern แม้ peer นั้นจะอยู่ใน legacy allowlist เมื่อ server พิสูจน์แล้วว่าเข้าใจคำศัพท์ error แบบ modern การส่ง `initialize` จะเป็นการลดระดับ (downgrade)

อย่าถือว่า `-32601` เป็นหลักฐานเชิงบวกของ legacy มันทำให้ peer ที่อยู่ใน allowlist อย่างชัดเจนมีสิทธิ์ probe แบบ legacy ได้เพียงครั้งเดียวเท่านั้น กฎเดียวกันนี้ใช้กับ timeout การปิด connection หรือ response ว่าง

### การ allowlist คือเจตนาของผู้ปฏิบัติงาน ไม่ใช่หลักฐาน

ความเข้ากันได้แบบ legacy ต้องเป็นคุณสมบัติที่ระบุไว้อย่างชัดเจนของ peer configuration ที่ถูก pin ไว้หนึ่งรายการ:

```python
client.add_server("archive", archive_transport, allow_legacy=True)
```

ผูกการเลือกนี้กับ command หรือ endpoint ที่ตั้งค่าไว้ อย่าใช้ wildcard ที่ทำให้ server ใดก็ได้เลือกเข้าสู่ความหมายที่อ่อนกว่าได้เอง peer ที่ไม่มี `allow_legacy=True` จะล้มเหลวหลังจากผลการค้นพบที่กำกวม และจะไม่ได้รับ `initialize` เด็ดขาด

allowlist ให้สิทธิ์ในการ probe เท่านั้น ไม่ได้เลือกยุค client ส่ง `initialize` หนึ่งครั้งภายใต้ deadline ที่ transport บังคับใช้ จากนั้นต้องมีครบทุกข้อต่อไปนี้:

- JSON-RPC `2.0` response ที่มี request id ตรงกัน;
- `result` เพียงหนึ่งรายการ และไม่มี `error`;
- `protocolVersion` ที่อยู่ในชุด legacy revision ที่ client ตั้งค่าไว้;
- ฟิลด์ `capabilities` ที่เป็น object;
- ฟิลด์ `serverInfo` ที่เป็น object ซึ่งมีฟิลด์ `name` และ `version` เป็น string ที่ไม่ว่าง

timeout การปิด connection error response ผลลัพธ์ที่ผิดรูปแบบ id ที่ไม่ตรงกัน หรือ revision ที่ไม่รองรับ จะทำให้ล้มเหลวแบบ fail closed มีเพียง positive result ที่ถูกต้องตามโครงสร้างเท่านั้นที่จะเลือกยุค legacy โค้ดส่ง `legacy_probe_timeout_ms` ให้กับ transport adapter และ stdio หรือ HTTP adapter ตัวจริงต้องบังคับใช้ deadline นั้น ไม่ใช่แค่บันทึกไว้

แคชยุคที่เลือกไว้สำหรับ transport peer อย่า probe ใหม่ก่อนทุกการเรียก

### Legacy คือ branch เพื่อความเข้ากันได้

เมื่อ bounded probe ส่งหลักฐาน legacy เชิงบวกที่ถูกต้องกลับมา client จะใช้ legacy version ที่เลือกไว้ตามที่นิยามใน revision นั้นทุกประการ:

1. ตรวจสอบ response envelope และ correlation id
2. ตรวจสอบว่า revision ที่ตกลงกันอยู่ในชุด legacy ที่ตั้งค่าไว้
3. บันทึก capabilities และ server identity ที่ผ่านการตรวจสอบแล้ว
4. ส่ง `notifications/initialized` เฉพาะเมื่อผ่านการตรวจสอบทั้งหมดแล้วเท่านั้น
5. ใช้ legacy request shape ตลอดอายุการทำงานของ transport นั้น

branch นี้มีไว้เพื่อการทำงานร่วมกับ peer ที่รู้จัก ไม่ใช่การออกแบบเริ่มต้นสำหรับ server หรือคำขอใหม่ หาก transport รีสตาร์ทหรือ endpoint เปลี่ยน ให้ทิ้งแคชยุคของ peer แล้วเจรจาใหม่

### การค้นพบและแคช tool

สำหรับ peer ที่ active ทุกตัว ให้เรียก `tools/list` ผลลัพธ์แบบ modern จะมี `resultType`, `ttlMs` และ `cacheScope` ให้เคารพ freshness hint ภายใต้ authorization context ที่ถูกต้อง และดึงข้อมูลใหม่เมื่อหมดอายุ หรือเมื่อมี subscribed list-change event

client ต้องถือว่าการไม่มี `resultType` จาก legacy server คือ `"complete"` อย่าบังคับให้ response จากยุคที่เจรจาไว้ก่อนหน้ามี cache field แบบ modern

server ควรส่งลำดับที่กำหนดผลได้แน่นอนกลับมา client ก็ควรเรียงลำดับก่อนการรวมด้วย เพื่อให้ลำดับใน local registry ไม่ขึ้นอยู่กับจังหวะการเริ่มต้น process

### การรวม namespace ที่ป้องกันการชนกัน

server สองตัวอาจเปิดเผย `search` ชื่อเดียวกันได้ ให้เลือก policy ที่ประกาศไว้:

1. **เติม prefix เมื่อชนกัน** เก็บชื่อ canonical แรกไว้ และเปิดเผยการชนกันถัดไปเป็น `<server>/<tool>`
2. **ปฏิเสธเมื่อชนกัน** ไม่โหลด tool ที่ซ้ำ และแสดง configuration error ที่ชัดเจน
3. **เขียนทับอย่างเงียบๆ** ห้ามใช้เด็ดขาด เพราะมันซ่อนว่า server ใดจะได้รับ action ที่ model เลือก

เก็บทั้งชื่อ canonical และชื่อ local model จะเห็นชื่อ canonical ส่วน `tools/call` ขาออกใช้ชื่อ local ที่ server เจ้าของประกาศไว้

### การกำหนดเส้นทางการเรียก

การกำหนดเส้นทางเป็นเพียงการค้นหาแบบ pure:

```text
canonical tool name
  -> peer name + local tool name
  -> new JSON-RPC request id
  -> modern request metadata or explicit legacy shape
  -> matching response id
```

อย่าส่งการเรียกเมื่อ transport ที่เป็นเจ้าของไม่พร้อมใช้งาน ให้เชื่อมต่อใหม่หรือรีสตาร์ท transport แล้วรันการค้นพบและ `tools/list` ใหม่ คำขอ modern ที่กำลังดำเนินอยู่และสูญหายเมื่อ transport เสีย สามารถส่งซ้ำด้วย JSON-RPC id ใหม่ได้ เมื่อ safety policy ของการดำเนินการนั้นอนุญาต

### การแจ้งเตือนและการ subscribe

การเปลี่ยนแปลงของ list และ resource แบบ modern จะมาทาง stream `subscriptions/listen` ที่ client เป็นฝ่ายเปิดเท่านั้น client ส่ง notification filter รอ `notifications/subscriptions/acknowledged` แล้วจับคู่ event กับ listen request id ใน notification metadata

เมื่อการเชื่อมต่อหลุด ให้เปิด listen request ใหม่และดึง list หรือ resource ที่เกี่ยวข้องมาใหม่ stream แบบ modern ไม่สามารถกลับมาทำงานต่อด้วย `Last-Event-ID` ได้

### ไม่มีคำขอที่ server เป็นฝ่ายเริ่ม

server แบบ modern จะไม่เรียก client ด้วย JSON-RPC request อิสระสำหรับ sampling, elicitation หรือ roots แต่จะส่ง `input_required` กลับมา แล้ว client จะส่งคำขอเดิมซ้ำหลังจากตอบ input request ที่ฝังมาแล้ว

อย่าบล็อกตัวอ่าน response ของ peer ระหว่างที่กำลังตอบ input ให้รักษาการจับคู่ไว้ และสร้าง JSON-RPC id ใหม่สำหรับการส่งซ้ำ

```figure
tp-client-merge
```

## การใช้งาน (Use It)

`code/main.py` ใช้ peer function ภายใน process เพื่อให้การตัดสินใจเชิงโปรโตคอลมองเห็นได้ มันเชื่อมต่อกับ modern peer สองตัวและ legacy peer หนึ่งตัวที่ allowlist ไว้โดยตั้งใจ จากนั้นรวมและกำหนดเส้นทาง tool ของพวกมัน transport callable จะรับงบประมาณ timeout เพื่อไม่ให้ compatibility branch ซ่อน probe ที่ไม่มีขอบเขตได้

```bash
cd code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

เทสต์พิสูจน์ขอบเขตที่ demo ทั่วไปมองข้าม:

- คำขอ modern ทำซ้ำ metadata;
- `-32022` ส่งคำขอ modern discovery ซ้ำโดยไม่ต้อง initialization;
- modern error ที่รู้จักไม่เคยลดระดับ แม้กับ peer ที่อยู่ใน allowlist;
- timeout การปิด connection response ว่าง และ error ที่ไม่รู้จัก ไม่ทำให้เกิด `initialize` หากไม่มี allowlist;
- peer ที่อยู่ใน allowlist จะกลายเป็น legacy ก็ต่อเมื่อได้ผลลัพธ์ `initialize` ที่ถูกต้องและรองรับเท่านั้น;
- ผลลัพธ์ legacy ที่ผิดรูปแบบและไม่รองรับทำให้ peer ไม่พร้อมใช้งาน;
- ยุคที่เลือกสำเร็จจะถูกแคชไว้ตลอดอายุการทำงานของ transport
## ส่งมอบ (Ship It)

บทเรียนนี้ส่งมอบ`outputs/skill-mcp-client-harness.md` โดยวางโครงสร้างเบื้องต้นสำหรับ request stamping แบบ modern, การเจรจา era ของ stdio, การรวม namespace แบบ deterministic, routing และ branch ความเข้ากันได้แบบ legacy ที่ fail-closed

## แบบฝึกหัด (Exercises)

1. ทำให้ fake server คืนค่า `-32022` ทั้งที่ไม่มีเวอร์ชันที่รองรับร่วมกัน ยืนยันว่า client ล้มเหลวแทนที่จะส่ง `initialize`
2. ใส่ fake legacy server ลงใน allowlist ทำให้ `initialize` probe แบบจำกัดขอบเขตของมัน timeout แล้วพิสูจน์ว่า peer ยังคงอยู่ในสถานะ `unknown` และใช้งานไม่ได้
3. เพิ่มรายการ tool `cacheScope: "private"` สำหรับ authorization context สองแบบ ยืนยันว่า client ไม่เคยแชร์ผลลัพธ์ที่ cache ไว้ของ context หนึ่งกับอีก context หนึ่ง
4. เปลี่ยน collision policy เป็น rejection แล้วทำให้ startup ล้มเหลวพร้อมระบุชื่อ peer ทั้งสองในข้อความ error
5. เพิ่ม `subscriptions/listen` simulator แบบจำกัดจำนวน เมื่อ stream ขาดหาย ให้ re-listen ด้วย request id ใหม่และ refetch tools

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| Peer | บันทึฝั่ง client สำหรับ server transport หนึ่งตัวและข้อมูลที่ค้นพบ |
| Protocol era | metadata รายคำขอแบบ modern หรือความหมายของการ initialize แบบ legacy |
| Discovery probe | `server/discover` เริ่มต้นที่ใช้ระบุ stdio era |
| Recognized modern error | error ที่ยืนยันว่าเป็นพฤติกรรม modern และห้ามการ fallback ไปยัง legacy |
| Legacy allowlist | การตั้งค่าของผู้ดูแลที่อนุญาต compatibility probe แบบจำกัดหนึ่งครั้งสำหรับ peer ที่ pin ไว้ |
| Positive legacy evidence | ผลลัพธ์ `initialize` ที่ถูกต้องและสัมพันธ์กัน สำหรับ legacy revision ที่รองรับอย่างชัดเจน |
| Merged namespace | ชื่อ tool มาตรฐานจาก peer ที่ active ทั้งหมด |
| Collision policy | กฎ prefix หรือ reject สำหรับชื่อ tool ที่ซ้ำกัน |
| Era cache | พฤติกรรม modern หรือ legacy ที่เลือกแล้ว ถูกเก็บไว้สำหรับ transport peer หนึ่งตัว |
| Transport recovery | restart หรือ reconnect, discover ใหม่, list ใหม่ และ retry อย่างปลอดภัยด้วย id ใหม่ |

## อ่านเพิ่มเติม (Further Reading)

- [MCP Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/)
- [MCP Server Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [MCP stdio Transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [MCP Versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [MCP Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
