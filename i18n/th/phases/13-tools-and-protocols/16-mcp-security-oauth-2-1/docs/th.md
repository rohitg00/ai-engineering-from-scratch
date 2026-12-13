# การให้สิทธิ์ MCP: CIMD, Issuer Binding, PKCE และ Step-Up (MCP Authorization: CIMD, Issuer Binding, PKCE, and Step-Up)

> คำขอ MCP ระยะไกลเป็น stateless แต่การให้สิทธิ์ของคำขอนั้นไม่ใช่แบบไม่ระบุตัวตน ผูกทุก credential เข้ากับ issuer ที่สร้างมัน และผูกทุก token เข้ากับ resource ที่รับมันไปใช้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 09 (transports), Phase 13 · 15 (security)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ค้นหา authorization server ผ่าน protected-resource metadata
- เลือกใช้ Client ID Metadata Documents แทน Dynamic Client Registration ที่ถูกเลิกใช้แล้ว
- ระบุ `application_type` ที่ถูกต้องเมื่อจำเป็นต้องใช้เส้นทางความเข้ากันได้ของ DCR
- ตรวจสอบ authorization response `iss` และแยก credential ตาม issuer
- ใช้ PKCE, resource indicators, audience validation และ incremental scopes
- ส่งคำขอ MCP 2026-07-28 ที่ได้รับอนุญาตโดยไม่ใช้ protocol session

## ปัญหา (The Problem)

MCP server ระยะไกลอาจอ่านข้อมูลส่วนตัว เขียนลงระบบภายนอก หรือเริ่มงานที่มีต้นทุนสูง การยืนยันตัวตน (authentication) บอกได้เพียงว่าใครเป็นผู้ส่ง credential มา แต่การให้สิทธิ์ (authorization) ต้องตอบคำถามเพิ่มเติมด้วย:

- authorization server ตัวไหนเป็นผู้ออก credential นี้?
- token นี้มีไว้สำหรับ MCP resource ตัวไหน?
- client และ redirect URI ตัวใดทำ flow นี้จนเสร็จ?
- ผู้ใช้อนุมัติการทำงานอะไรบ้าง?
- คำขอครั้งนี้ยังอยู่ในขอบเขตที่ได้รับการอนุมัติหรือไม่?

โปรไฟล์การให้สิทธิ์ 2026-07-28 เข้มงวดขึ้นทั้งการลงทะเบียน client และการจัดการ issuer โดยให้ความสำคัญกับ Client ID Metadata Documents, เลิกใช้ Dynamic Client Registration, กำหนดให้ DCR ต้องใช้ `application_type` ที่ถูกต้อง, ตรวจสอบ issuer response ตาม RFC 9207 และห้ามนำ credential ไปใช้ข้าม issuer

กฎเหล่านี้เป็นส่วนเสริมของแกน stateless ไม่ได้คืน core handshake หรือ `Mcp-Session-Id` กลับมา
## แนวคิดหลัก (The Concept)

### ทำความรู้จักบทบาททั้งสาม

- **MCP client:** ส่งคำขอในนามของเจ้าของทรัพยากร
- **MCP resource server:** รับ access token และให้บริการ MCP endpoint
- **Authorization server:** ยืนยันตัวตนเจ้าของทรัพยากร เก็บความยินยอม และออก token

resource server และ authorization server สามารถรันร่วมกันได้ แต่ควรแยกตัวระบุและความรับผิดชอบในการตรวจสอบของแต่ละส่วนออกจากกัน

### การ authorization ใช้กับ HTTP

สเปก MCP authorization ใช้กับ transport ที่ทำงานบน HTTP เซิร์ฟเวอร์ stdio ที่รันในเครื่องทำงานภายใต้ขอบเขตความเชื่อถือของ process และระบบปฏิบัติการ อย่าเพิ่ม OAuth flow ผ่าน browser ปลอมให้ stdio เพียงเพื่อให้เหมือนกัน

สำหรับ Streamable HTTP แบบรีโมท ให้ส่ง bearer token ใน header `Authorization` ทุกคำขอ ห้ามใส่ไว้ใน URL เด็ดขาด

### เริ่มจาก protected-resource metadata

resource server เผยแพร่ metadata ตาม RFC 9728:

```json
{
  "resource": "https://notes.example.com/mcp",
  "authorization_servers": ["https://auth.example.com"],
  "scopes_supported": ["notes:delete", "notes:read", "notes:write"]
}
```

client เริ่มจาก URL ของ MCP resource ดึงเอกสารนี้ เลือก authorization server ที่ประกาศไว้ แล้วจึงดึง metadata OAuth หรือ OpenID Connect ของเซิร์ฟเวอร์นั้น

เมื่อสร้าง well-known URL ตาม RFC 9728 ให้คง resource path ไว้ สำหรับ resource `https://notes.example.com/mcp` บทเรียนนี้ใช้ `https://notes.example.com/.well-known/oauth-protected-resource/mcp` การตัด suffix `/mcp` ออกอาจทำให้เลือก metadata ของ protected resource อื่นบน origin เดียวกันได้

อย่าเดา authorization server จาก hostname อย่าทำตาม issuer ที่พบจาก error body ที่ยังไม่ได้ตรวจสอบ ให้มีนโยบายกำหนดว่า client จะเชื่อถือ issuer ใดบ้าง

### ตรวจสอบ metadata ของ authorization server

metadata ควรเปิดเผย endpoint และกลไกควบคุมที่รองรับ:

```json
{
  "issuer": "https://auth.example.com",
  "authorization_endpoint": "https://auth.example.com/authorize",
  "token_endpoint": "https://auth.example.com/token",
  "code_challenge_methods_supported": ["S256"],
  "authorization_response_iss_parameter_supported": true,
  "client_id_metadata_document_supported": true
}
```

กำหนดให้ใช้ S256 สำหรับ PKCE บันทึกสตริง issuer ให้ตรงทุกตัวอักษร ค่านั้นจะกลายเป็นคีย์สำหรับการลงทะเบียนและการเก็บ token

### ปฏิบัติตามลำดับความสำคัญของการลงทะเบียน

ใช้ข้อมูล client ที่ลงทะเบียนไว้ล่วงหน้า เมื่อ client มีความสัมพันธ์ที่ชัดเจนกับ issuer ที่เลือกอยู่แล้ว มิเช่นนั้นให้เลือก Client ID Metadata Documents ก่อน เมื่อ authorization server ประกาศว่ารองรับ ใช้ DCR เป็นทางเลือกสำรองเพื่อความเข้ากันได้เท่านั้น ซึ่งถูกประกาศให้เลิกใช้แล้ว และถ้าไม่มีกลไกใดเลย ให้ขอข้อมูล client จากผู้ใช้

### ให้ความสำคัญกับ Client ID Metadata Documents

Client ID Metadata Document ให้ authorization server มี HTTPS URL ที่ทำหน้าที่ทั้งเป็น client identifier และเป็นตำแหน่งของ metadata:

```json
{
  "client_id": "https://client.example.com/oauth/metadata.json",
  "client_name": "Notes desktop client",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:8765/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"]
}
```

authorization server ดึงและตรวจสอบเอกสาร `client_id` ต้องเป็น HTTPS URL ที่มี path และค่าภายในเอกสารต้องตรงกับ URL นั้นทุกประการ ฟิลด์ที่จำเป็นในเอกสารคือ `client_id`, `client_name` และ `redirect_uris` `application_type` ปรากฏในตัวอย่างนี้ แต่ไม่ใช่ข้อกำหนดของ CIMD การใช้งานบังคับใหม่ของมันมีเฉพาะในเส้นทาง DCR

ให้มองการดึงเอกสารนี้เป็นการดำเนินการที่ละเอียดอ่อนต่อ SSRF แปลงและตรวจสอบปลายทาง ปฏิเสธ loopback, private, link-local และที่อยู่อื่นที่ไม่อนุญาต ตรวจซ้ำหลัง redirect และเมื่อ DNS เปลี่ยน จำกัดจำนวน redirect, ขนาดไบต์ และเวลา บังคับให้เป็น JSON และแคชเฉพาะตาม HTTP cache control ที่ผ่านการตรวจสอบแล้ว ให้มองว่า `client_name` และฟิลด์แสดงผลอื่น ๆ เป็นข้อความที่ไม่น่าเชื่อถือ

CIMD ทำให้ไม่ต้องสร้าง dynamic identifier ใหม่ทุกครั้งที่ติดต่อครั้งแรก แต่ไม่ได้ตัดความจำเป็นในการตรวจสอบ redirect URI, นโยบาย issuer หรือความยินยอมของผู้ใช้ออกไป

### DCR เป็นเส้นทางเพื่อความเข้ากันได้

Dynamic Client Registration ยังใช้ได้กับ authorization server รุ่นเก่า แต่ถูกประกาศเลิกใช้สำหรับการ implement MCP ใหม่

เมื่อใช้ DCR ให้ประกาศ `application_type`:

```json
{
  "client_name": "Notes desktop client",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:8765/callback"],
  "grant_types": ["authorization_code"],
  "response_types": ["code"]
}
```

- client แบบ desktop, มือถือ, command-line และ loopback ใช้ `native`
- แอปพลิเคชันบน browser ที่โฮสต์แบบรีโมทใช้ `web` และ redirect HTTPS แบบรีโมท

การไม่ใส่ฟิลด์นี้อาจทำให้ค่าเริ่มต้นเป็น `web` ในการ implement การลงทะเบียนของ OpenID Connect และทำให้ redirect แบบ loopback ที่ถูกต้องล้มเหลวได้

ให้โค้ด DCR อยู่หลังการตัดสินใจ fallback ที่ชัดเจน อย่า fallback แบบเงียบ ๆ หลังการตรวจสอบ CIMD ล้มเหลวโดยไม่มีเหตุผลรองรับ เพราะอาจเปลี่ยนความล้มเหลวด้านความปลอดภัยให้กลายเป็นเส้นทางลงทะเบียนที่อ่อนแอกว่า

### ผูก credential เข้ากับ issuer

เก็บข้อมูลการลงทะเบียนที่ issuer ออกให้ไว้ภายใต้ issuer ที่ตรงทุกตัวอักษร:

```text
issuer_credentials[issuer] = pre_registered_or_dcr_client
tokens[(issuer, resource)] = access_token
```

หาก protected-resource discovery เปลี่ยนจาก `https://auth-one.example` เป็น `https://auth-two.example` ให้ประเมินความเชื่อถือใหม่ ห้ามส่ง client secret, DCR client id, registration access token, refresh token หรือ access token ของ issuer แรกไปยังตัวที่สอง client ที่ลงทะเบียนไว้ล่วงหน้าและ client แบบ DCR ต้องใช้ credential ที่ issuer ใหม่ออกให้

CIMD client id ต่างออกไปเพราะเป็น HTTPS URL ที่โฮสต์เอง ไม่ใช่ credential ที่ authorization server ออกให้ CIMD URL เดียวกันนี้พกพาได้ issuer ที่เชื่อถือใหม่จะดึงและตรวจสอบเอกสารได้โดยไม่ต้องลงทะเบียนใหม่ผ่าน DCR อย่างไรก็ตาม authorization response และ token ยังต้องถูกตรวจสอบและเก็บภายใต้ issuer ใหม่

### Authorization code พร้อม PKCE

flow แบบโต้ตอบมีดังนี้:

1. สร้าง `code_verifier` ที่มี entropy สูง
2. คำนวณ `code_challenge` แบบ S256
3. ส่ง authorization request ที่มี `client_id`, `redirect_uri`, `scope`, `code_challenge` และ `resource` ตรงตามที่กำหนด
4. รับ authorization response ที่มี `code` และ `iss` เมื่อมีการส่งมา
5. ตรวจสอบ `iss` เทียบกับ issuer ที่บันทึกไว้ให้ตรงทุกตัวอักษร ก่อนนำฟิลด์ใดจาก response ไปใช้
6. แลก code กับ `code_verifier` โดยใช้ redirect URI เดิมและ `resource` เดิม
7. เก็บ token ที่ได้ภายใต้ `(issuer, resource)`

พารามิเตอร์ `resource` จาก RFC 8707 ปรากฏทั้งใน authorization request และ token request ใช้ระบุ URI มาตรฐานของ MCP server

### ตรวจสอบ `iss` ให้ตรงทุกตัวอักษร

RFC 9207 ป้องกันไม่ให้ authorization response จาก issuer หนึ่งถูกสับสนกับ response จากอีก issuer หนึ่ง

เมื่อมี `iss` ให้เทียบกับ issuer ที่บันทึกไว้โดยไม่แปลงตัวพิมพ์, ไม่เปลี่ยน trailing slash, ไม่ตัด default port และไม่ normalize percent-encoding เมื่อไม่ตรงกัน ห้ามดำเนินการกับ code และห้ามแม้แต่แสดงรายละเอียด error ใน response นั้นที่อาจถูกผู้โจมตีควบคุม

authorization server ที่ใส่ `iss` จะประกาศ `authorization_response_iss_parameter_supported: true` client ปัจจุบันยังตรวจสอบ `iss` ที่ปรากฏอยู่ แม้ไม่มีการประกาศนั้น

### ตรวจสอบ audience ที่ MCP server

resource server รับเฉพาะ token ที่ออกให้ตัวเองเท่านั้น:

```text
token.issuer == configured_authorization_server
token.audience == canonical_mcp_resource
```

token ที่ไม่ถูกต้อง หมดอายุ issuer ผิด หรือ audience ผิด จะได้รับ 401 MCP server ต้องไม่รับหรือส่งต่อ token ที่ออกให้บริการอื่น

### ขอ scope ปัจจุบันที่น้อยที่สุด

เริ่มจาก scope ที่ต้องใช้ในตอนนี้ หากเครื่องมือในภายหลังต้องการมากกว่านั้น เซิร์ฟเวอร์จะตอบ 403 พร้อม scope challenge ที่เป็นทางการ:

```text
WWW-Authenticate: Bearer error="insufficient_scope",
  scope="notes:delete",
  resource_metadata="https://notes.example.com/.well-known/oauth-protected-resource/mcp"
```

client อธิบายสิทธิ์ใหม่ ขอความยินยอม ทำ authorization flow ใหม่ด้วยชุด scope ที่รวมกันแล้ว และส่ง MCP request อีกครั้งด้วย JSON-RPC id ใหม่

อย่าสมมติว่า scope ที่ถูก challenge เป็นส่วนย่อยของ `scopes_supported` challenge นั้นเป็นข้อมูลที่เชื่อถือได้สำหรับการดำเนินการปัจจุบัน

### Authorization กับ stateless MCP wire

การเรียกเครื่องมือที่ได้รับอนุญาตแล้วยังคงต้องมี request envelope ปัจจุบันครบถ้วน:

```text
POST /mcp
Authorization: Bearer <access-token>
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: notes.delete
```

```json
{
  "jsonrpc": "2.0",
  "id": 12,
  "method": "tools/call",
  "params": {
    "name": "notes.delete",
    "arguments": {"id": "note-7"},
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": {
        "name": "oauth-lesson-client",
        "version": "1.0.0"
      }
    }
  }
}
```

token ใช้อนุญาต principal ส่วน metadata ของคำขอใช้ต่อรองพฤติกรรมของโปรโตคอล สองอย่างนี้แทนกันไม่ได้

ตรวจสอบ wire ตามลำดับที่กำหนดไว้: ชนิดข้อมูลของ JSON-RPC และ metadata, ความเท่ากันของ header กับ body แล้วจึงตรวจการรองรับโปรโตคอล หาก routing หรือ version header ไม่ตรงกัน ให้ตอบ HTTP 400 พร้อม `-32020` หาก header และ body ระบุเวอร์ชันที่ไม่รองรับตรงกัน ให้ตอบ HTTP 400 พร้อม `-32022` และ `data` ต้องเป็น `{"supported":["2026-07-28"],"requested":"<actual>"}` ทุกตัวอักษร method ที่ไม่รู้จักให้ตอบ HTTP 404 พร้อม `-32601`

ข้อผิดพลาดของคำขอทุกกรณี รวมถึง 401 invalid token และ 403 insufficient scope เป็น JSON-RPC error envelope ที่มี `id` ของคำขอเดิม ข้อมูลกู้คืนที่มีโครงสร้างควรอยู่ใน error `data` ที่เป็นทางเลือก ส่วน `WWW-Authenticate` ยังคงเป็น HTTP response header Notification ไม่มี `id` จึงไม่ได้รับ JSON-RPC body HTTP notification ที่รับแล้วจะตอบ 202 พร้อม body ว่าง

เซิร์ฟเวอร์ implement `server/discover` และประกาศ tools จึงต้อง implement method `tools/list` ที่บังคับไว้ด้วย tool descriptor แต่ละตัวมีชื่อที่คงที่, description และค่า `inputSchema` ระดับ root เป็น object รายการนั้นให้ผลลัพธ์แน่นอน (deterministic) และคืนค่า `resultType`, metadata ที่ระบุตัวตนของเซิร์ฟเวอร์, `ttlMs` ที่มีขอบเขตจำกัด และ `cacheScope` การ discovery และรายการ tool ที่ไม่ขึ้นกับผู้ใช้สามารถให้บริการได้ก่อนการ authorization ใช้นโยบายปกติและ private caching หากค่าใดค่าหนึ่งแตกต่างกันตาม principal

### ห้ามส่งต่อ token

MCP server ต้องไม่ส่งต่อ MCP access token ของ client ไปยัง API ปลายทาง ให้ขอ token แยกสำหรับปลายทางที่มี audience ถูกต้อง หรือใช้การออกแบบ token exchange ที่ระบุไว้อย่างชัดเจน การตรวจสอบ audience จะได้ผลก็ต่อเมื่อบริการปฏิเสธ token ที่ออกให้คนอื่น

### Refresh token

Refresh token เป็นทางเลือก เมื่อมีการออกให้ ให้เก็บเป็นความลับและใช้ issuer กับ resource เป็นคีย์ อย่าสมมติว่ามันมีอยู่เสมอ ให้หมุนเวียน (rotate) เมื่อ authorization server รองรับการ rotation และตรวจจับการนำค่าที่ถูกยกเลิกแล้วกลับมาใช้ซ้ำ

```figure
t3-scope-stepup
```
## สร้างระบบ (Build It)

`code/main.py` คือตัวจำลองโปรโตคอลและการอนุญาต (authorization) ที่ทำงานอยู่ในโปรเซสเดียวกัน มันรองรับการค้นหา protected resource, เมทาดาทาของ authorization server, การลงทะเบียน CIMD, การ fallback ไปยัง DCR ตามเวอร์ชัน, การตรวจสอบประเภทแอปพลิเคชัน, PKCE, การตรวจสอบ issuer, token ที่ผูกกับ resource, การยกระดับ scope (scope step-up), `server/discover`, `tools/list` และคำขอ tool แบบ stateless

โมเดลนี้รับ request body ที่ parse แล้วและ routing header มันไม่ใช่ HTTP adapter ที่สมบูรณ์ และไม่ได้ parse `Content-Type` หรือ `Accept` ให้เชื่อมต่อกับ Streamable HTTP adapter ของบทเรียน 09 ซึ่งต้องใช้ `Content-Type: application/json` และค่า `Accept` ที่มีทั้ง `application/json` และ `text/event-stream`

รันด้วยคำสั่ง:

```bash
cd phases/13-tools-and-protocols/16-mcp-security-oauth-2-1
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

ผลลัพธ์จะแสดง discovery ก่อน ตามด้วยการลงทะเบียน CIMD, การอ่านข้อมูลตามปกติ, การยกระดับ scope สองครั้งแยกกัน และการเก็บ credential ที่ใช้ issuer เป็นคีย์

## นำไปใช้งาน (Use It)

แมปออบเจ็กต์ของตัวจำลองกับคอมโพเนนต์ในระบบจริงดังนี้:

- `ResourceServer.protected_resource_metadata` กลายเป็น endpoint ของ RFC 9728
- `AuthorizationServer.metadata` กลายเป็น discovery ตาม RFC 8414 หรือ OpenID Connect
- `Client.enroll` กลายเป็นการ resolve CIMD พร้อมสาขาความเข้ากันได้ของ DCR ที่ระบุไว้อย่างชัดเจน
- client credential ที่ issuer ออกให้และ `tokens_by_issuer_resource` กลายเป็น record ที่เข้ารหัส URL ของ CIMD อาจยังพกพาไปใช้ได้ ขณะที่ผลการอนุญาตยังคงผูกกับ issuer
- `ResourceServer.handle` กลายเป็น middleware ที่ตรวจสอบ MCP header ปัจจุบัน, token และ scope ของ tool ก่อนส่งต่อ โดยยังคงให้ทุก error ของคำขออยู่ใน JSON-RPC envelope ที่ตรงกัน

## ส่งมอบ (Ship It)

บทเรียนนี้ส่งมอบ `outputs/skill-oauth-scope-planner.md` ตอนนี้มันออกแบบลำดับความสำคัญของการลงทะเบียน, การเก็บ credential ที่ผูกกับ issuer, ประเภทแอปพลิเคชัน, PKCE, resource indicator, scope challenge และขอบเขตของคำขอแบบ stateless ในปัจจุบัน

## แบบฝึกหัด (Exercises)

1. เพิ่ม refresh-token rotation และปฏิเสธการใช้ refresh token ก่อนหน้าซ้ำ
2. เพิ่ม issuer allowlist เมื่อ issuer เปลี่ยน ให้ใช้ซ้ำเฉพาะ CIMD URL ที่พกพาได้เท่านั้น และปฏิเสธ credential กับ token ทั้งหมดที่ issuer ออกให้ก่อนหน้า
3. เพิ่มวันหมดอายุให้ authorization code และยืนยันว่าการแลกรหัสที่ช้าเกินไปจะล้มเหลว
4. สร้าง web client ที่ใช้ HTTPS redirect ระยะไกล แล้วเปรียบเทียบ metadata ของ DCR กับ native client
5. เพิ่ม resource ที่สองภายใต้ issuer เดียวกัน และยืนยันว่า access token ของมันใช้กับ resource แรกไม่ได้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|------|---------|
| Protected-resource metadata | เอกสาร RFC 9728 ที่ระบุ resource และ authorization server |
| CIMD | เอกสาร metadata ผ่าน HTTPS ที่ URL ของมันคือ OAuth client identifier |
| DCR | การลงทะเบียน client แบบไดนามิกที่ถูกยกเลิกแล้ว แต่คงไว้เพื่อความเข้ากันได้ |
| `application_type` | `native` หรือ `web` ที่ใช้ตรวจสอบกฎของ redirect URI |
| PKCE | verifier และ S256 challenge ที่ป้องกัน authorization code ที่ถูกดักจับ |
| `iss` | ตัวระบุ issuer ของ authorization response ตาม RFC 9207 |
| Resource indicator | พารามิเตอร์ตาม RFC 8707 ที่ผูก token request กับ MCP resource |
| Audience | resource ที่ token นั้นใช้ได้ |
| Step-up | การให้ความยินยอมใหม่และการออก token สำหรับ scope เพิ่มเติมของการดำเนินการปัจจุบัน |
| Issuer-bound credentials | record ของการลงทะเบียนและ token ที่แยกตาม issuer ของ authorization server แบบตรงทุกตัวอักษร |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [ข้อกำหนดการอนุญาตของ MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [RFC 9728: เมทาดาทาของ OAuth 2.0 Protected Resource](https://www.rfc-editor.org/rfc/rfc9728)
- [RFC 8707: Resource Indicators สำหรับ OAuth 2.0](https://www.rfc-editor.org/rfc/rfc8707)
- [RFC 9207: การระบุ Issuer ของ OAuth 2.0 Authorization Server](https://www.rfc-editor.org/rfc/rfc9207)
- [ร่าง OAuth Client ID Metadata Document](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/)
