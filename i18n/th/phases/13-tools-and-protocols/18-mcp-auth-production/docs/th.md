# การยืนยันตัวตน MCP ใน Production: การลงทะเบียนและโทเค็นที่ผูกกับ Issuer (MCP Auth in Production: Issuer-Bound Enrollment and Tokens)

> บทที่ 16 สร้าง state machine ของ OAuth 2.1 บทนี้เสริมความแข็งแรงให้ขอบเขต production ของ MCP 2026-07-28 ได้แก่ Client ID Metadata Documents เป็นอันดับแรก, dynamic registration ที่เลิกใช้แล้วจะใช้เฉพาะเพื่อความเข้ากันได้, การตรวจสอบ issuer ใน authorization response, client credentials ที่คีย์ด้วย issuer, การรีเฟรช JWKS, และ audience-pinned token ในทุก stateless request
>
> **หมายเหตุสเปก (2026-07-28):** Dynamic Client Registration ถูกเลิกใช้แล้วและแทนที่ด้วย Client ID Metadata Documents DCR ยังคงอยู่ในฐานะกลไกเพื่อความเข้ากันได้ เมื่อใช้ DCR client ต้องประกาศ `application_type` ที่ถูกต้อง client ต้องตรวจสอบค่า RFC 9207 `iss` หากมีอยู่ และไม่นำ credentials ไปใช้ซ้ำข้าม authorization-server issuer

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 13 · 16 (OAuth 2.1 state machine), Phase 13 · 17 (gateways)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ค้นหา authorization server ผ่าน metadata ของ RFC 8414 และตรวจสอบ contract
- ลงทะเบียนผ่าน Client ID Metadata Document และแยก DCR ที่เลิกใช้แล้วให้เป็น fallback
- ตรวจสอบ RFC 9207 `iss`, คีย์การลงทะเบียนตาม authorization-server issuer และคีย์ resource-bound token ด้วย issuer ร่วมกับ resource
- Cache และรีเฟรช JWKS keys ตามตารางเวลา เพื่อให้การตรวจสอบลายเซ็นยังทำงานได้เมื่อมีการ key roll-over
- Pin token ให้ผูกกับ MCP resource เดียวโดยใช้ RFC 8707 resource indicators และปฏิเสธการนำ token กลับมาใช้แบบ confused-deputy
- เลือกระหว่างการตรวจสอบ JWT หรือ token introspection กำหนดความสดใหม่ของการ revoke และ fail อย่างปลอดภัยเมื่อ dependency ด้านตัวตนใช้งานไม่ได้
- แยก authorization server, resource server และ client ออกจากกัน เพื่อให้แต่ละฝั่งบังคับใช้เฉพาะการตรวจสอบที่เป็นหน้าที่ของตน
- ตรวจสอบ authorization server เทียบกับ deployment checklist และปฏิเสธการลงทะเบียนหรือการนำ token กลับมาใช้ที่ไม่ปลอดภัย

## ปัญหา (The Problem)

simulator ของบทที่ 16 รัน OAuth 2.1 ในหน่วยความจำ ส่วน production มีช่องว่างเชิงปฏิบัติการสามจุดที่ simulator ที่ทำงานในหน่วยความจำอย่างเดียวมองไม่เห็น

ช่องว่างแรกคือการลงทะเบียนและการแยก credential องค์กรจริงอาจมี MCP server หลายร้อยตัวและ MCP client หลายพันตัว การแก้ไข 2026-07-28 แนะนำให้ใช้ **Client ID Metadata Document**: client ใช้ URL แบบ HTTPS ที่มี path ซึ่ง client เป็นเจ้าของ เป็น identifier ของตนเอง และ authorization server จะดึง metadata จาก URL นั้น RFC 7591 dynamic registration คงอยู่เฉพาะในฐานะเส้นทางความเข้ากันได้ที่เลิกใช้แล้ว เมื่อหลีกเลี่ยง DCR ไม่ได้ คำขอต้องประกาศ `application_type` ที่ถูกต้อง client จัดเก็บการลงทะเบียนภายใต้ issuer ของ authorization server และจัดเก็บ access token ภายใต้คู่ `(issuer, resource)` การเปลี่ยน issuer หมายถึงการลงทะเบียนใหม่ และ resource ที่ต่างกันหมายถึง token ที่ผูกกับ audience แยกต่างหาก

ช่องว่างที่สองคือการหมุนเวียนคีย์ การตรวจสอบ JWT ขึ้นอยู่กับ signing key ของ authorization server ซึ่งเผยแพร่เป็น JSON Web Key Set (JWKS) authorization server หมุนคีย์เหล่านี้ตามตารางเวลา (มักทุกชั่วโมง บางครั้งเร็วกว่านั้นภายใต้การตอบสนองต่อเหตุการณ์) MCP server ที่ดึง JWKS เพียงครั้งเดียวตอนบูตจะตรวจสอบได้ปกติจนถึงช่วงการหมุนเวียน หลังจากนั้นทุก request จะล้มเหลวจนกว่าจะรีสตาร์ท Production จึงเชื่อม JWKS เป็นค่าที่ถูก cache ไว้ พร้อม refresh job ที่เขียนทับ cache ก่อนที่คีย์เก่าจะหมดอายุ และมีการดึงข้อมูลสำรองเมื่อ cache miss สำหรับกรณีที่ token ถูกเซ็นด้วยคีย์ที่ใหม่กว่า cache มาถึง

ช่องว่างที่สามคือการผูก audience บทที่ 16 แนะนำ RFC 8707 resource indicators ใน production ตัวระบุนั้นกลายเป็น claim check ที่เข้มงวดในทุก request MCP server เปรียบเทียบ `token.aud` กับ canonical resource URL ของตนเอง และปฏิเสธเมื่อไม่ตรงกันด้วย HTTP 401 นี่คือการป้องกันเพียงอย่างเดียวจาก MCP server ต้นทาง (หรือ client ที่เป็นอันตรายซึ่งถือ token ที่ตั้งใจให้ใช้กับ server หนึ่ง) ที่จะนำ token นั้นไป replay กับอีก server หนึ่งใน trust mesh เดียวกัน

บทนี้จับคู่แต่ละช่องว่างกับส่วนของระบบที่เป็นรูปธรรม metadata document คือ HTTP endpoint การรีเฟรช cache ของ JWKS คือ scheduled job บวก key-value cache การตรวจสอบ JWT คือ routine ที่ resource server รันก่อนส่งต่อ tool ใด ๆ ให้แยกบทบาททั้งสามออกจากกัน และให้แต่ละบทบาทบังคับใช้เฉพาะการตรวจสอบที่เป็นของตน authorization server ออกและหมุนเวียนคีย์ resource server cache และตรวจสอบ client ค้นหาและลงทะเบียน

## ขอบเขต: การบังคับใช้ใน Production หลังบทที่ 16 (Scope: Production Enforcement After Lesson 16)

[บทที่ 16: ความปลอดภัยของ MCP ด้วย OAuth 2.1](../../16-mcp-security-oauth-2-1/docs/en.md) เป็นเจ้าของ authorization-code state machine, PKCE, protected-resource discovery, resource indicators และการตัดสินใจเรื่อง scope บทนี้ไม่ได้นิยาม OAuth flow ที่สองขึ้นมา บทนี้เริ่มหลังจาก contract เหล่านั้นมีอยู่แล้ว และถามว่า resource server ที่ถูก deploy จะยังบังคับใช้ contract เหล่านั้นต่อไปอย่างไรระหว่างการหมุนเวียนคีย์ การตรวจสอบ opaque token, การ revoke, การล้มเหลวของ dependency, การ rollout และการตอบสนองต่อเหตุการณ์

ขอบเขตของ production แคบกว่าและเน้นการปฏิบัติงานมากกว่า:

- เส้นทาง JWT ตรวจสอบ issuer, algorithm, signature key, audience, time claims และ scope ที่ถูก pin ไว้ในทุก request พร้อมรีเฟรช JWKS อย่างปลอดภัย
- เส้นทาง opaque token เรียก introspection endpoint ที่ผ่านการยืนยันตัวตนของ issuer และตรวจสอบสถานะ active, audience หรือ resource, วันหมดอายุ, subject และ scope ที่ส่งกลับมา
- นโยบายการ revoke กำหนดว่า credential ต้องหยุดทำงานเร็วแค่ไหน และ cache ใดอาจทำให้ข้อเท็จจริงนั้นล่าช้าได้
- นโยบายการ fail กำหนดว่าจะเกิดอะไรขึ้นเมื่อ discovery, JWKS, introspection หรือโครงสร้างพื้นฐานของการ revoke ใช้งานไม่ได้
- หลักฐานบันทึกว่า issuer metadata, key set หรือ introspection response, token claims, policy version และเหตุผลในการปฏิเสธ ชุดใดเป็นตัวขับผลลัพธ์ โดยไม่เก็บตัว token ไว้

การแยกแยะนี้ทำให้บทเรียนประกอบกันได้ บทที่ 16 พิสูจน์ flow ส่วนบทที่ 18 พิสูจน์ว่า token ยังคงน่าเชื่อถือ หรือถูกปฏิเสธ หลังจากที่ไปถึงเส้นทาง request ของ MCP จริงแล้ว
## แนวคิด (The Concept)

### RFC 8414 — เมทาดาทาของ OAuth Authorization Server

เอกสารที่ `/.well-known/oauth-authorization-server` อธิบายทุกอย่างที่ client ต้องใช้:

```json
{
  "issuer": "https://auth.example.com",
  "authorization_endpoint": "https://auth.example.com/authorize",
  "token_endpoint": "https://auth.example.com/token",
  "jwks_uri": "https://auth.example.com/.well-known/jwks.json",
  "client_id_metadata_document_supported": true,
  "registration_endpoint": "https://auth.example.com/register",
  "authorization_response_iss_parameter_supported": true,
  "response_types_supported": ["code"],
  "grant_types_supported": ["authorization_code", "refresh_token"],
  "code_challenge_methods_supported": ["S256"],
  "scopes_supported": ["mcp:tools.read", "mcp:tools.invoke"],
  "token_endpoint_auth_methods_supported": ["none", "private_key_jwt"]
}
```

client ที่ได้รับ MCP resource URL จะทำ discovery ต่อกันเป็นทอด: `oauth-protected-resource` จาก RFC 9728 (เอกสารของ resource server) ระบุ issuer จากนั้น `oauth-authorization-server` (RFC ฉบับนี้) ระบุทุก endpoint client ไม่ต้อง hard-code authorization URL

สำหรับ resource identifier ที่มี path ให้แทรกส่วน well-known ไว้ก่อน path นั้น เช่น `https://mcp.example.com/team/server` จะ resolve เมทาดาทาของ protected-resource ที่ `https://mcp.example.com/.well-known/oauth-protected-resource/team/server` การต่อ `/.well-known/...` ไว้หลัง resource path เป็นวิธีที่ไม่ถูกต้อง

สัญญาที่คุณต้องตรวจสอบก่อนไว้วางใจ IdP สำหรับ MCP:

- `code_challenge_methods_supported` มี `S256` (PKCE ตาม RFC 7636) spec ระบุไว้ชัดเจนว่า หาก field นี้ **ไม่มี** แสดงว่า authorization server ไม่รองรับ PKCE และ client **ต้อง** ไม่ดำเนินการต่อ
- `grant_types_supported` มี `authorization_code` และปฏิเสธ `password` และ `implicit`
- ต้องมีเส้นทางการลงทะเบียนอย่างน้อยหนึ่งทาง: `client_id_metadata_document_supported: true` (CIMD แนะนำ), client ที่ลงทะเบียนไว้ล่วงหน้า หรือ `registration_endpoint` (deprecated ใช้เพื่อความเข้ากันได้กับ RFC 7591)
- หาก `authorization_response_iss_parameter_supported` เป็น true client ต้องการ `iss` ตาม RFC 9207 ที่ส่งกลับมา และเทียบกับ issuer ที่บันทึกไว้ก่อน redirect ให้ตรงกันทุกตัวอักษร
- `response_types_supported` ต้องเป็น `["code"]` ตามที่ OAuth 2.1 กำหนด

หาก `S256` หายไป MCP server จะปฏิเสธการ deploy กับ IdP นี้ — PKCE ไม่มีโหมดที่ลดระดับความปลอดภัย และหาก *ไม่มี* เส้นทางการลงทะเบียนใดถูกประกาศไว้เลย และคุณไม่มี `client_id` ที่ลงทะเบียนล่วงหน้า คุณก็ลงทะเบียนไม่ได้เช่นกัน ปัญหาอยู่ที่ deployment manifest ไม่ใช่โค้ด

### RFC 9728 (สรุปย้อนหลัง) — Protected Resource Metadata

บทที่ 16 ครอบคลุม RFC 9728 แล้ว สิ่งที่ต่างกันใน production คือ เอกสารนี้เป็นที่เดียวที่ client ใช้หา authorization server ที่ MCP server *ตัวนี้* ไว้วางใจ MCP server เพียงตัวเดียวอาจรับ token จากหลาย IdP (หนึ่งสำหรับพนักงาน อีกหนึ่งสำหรับพาร์ตเนอร์) RFC 9728 ประกาศชุดของ IdP เหล่านั้น ส่วน RFC 8414 บันทึกว่า IdP แต่ละตัวรองรับอะไรบ้าง

```json
{
  "resource": "https://notes.example.com",
  "authorization_servers": ["https://auth.example.com", "https://partners.example.com"],
  "scopes_supported": ["mcp:tools.invoke"],
  "bearer_methods_supported": ["header"],
  "resource_documentation": "https://notes.example.com/docs"
}
```

### Client ID Metadata Documents (ค่าเริ่มต้นที่แนะนำ)

CIMD เปลี่ยนการลงทะเบียนจากแบบ *push* เป็นแบบ *pull* แทนที่จะขอให้ authorization server ออก `client_id` ให้ client ใช้ HTTPS URL ที่ตัวเองควบคุมเป็น `client_id` URL นั้น resolve ไปยังเอกสารเมทาดาทา JSON ซึ่ง authorization server จะดึงมาเมื่อต้องใช้ระหว่าง OAuth flow ความไว้วางใจตั้งอยู่บน DNS: หากผู้ดูแล server ไว้วางใจ `app.example.com` ก็ไว้วางใจ client ที่ให้บริการจาก `https://app.example.com/client.json` ไม่ต้องมี round-trip สำหรับการลงทะเบียน ไม่มี namespace ของ `client_id` ที่จะหมด และไม่ต้องคอยซิงก์ state ของแต่ละ server

เอกสารเมทาดาทาที่ client โฮสต์ไว้:

```json
{
  "client_id": "https://app.example.com/oauth/client.json",
  "client_name": "Example MCP Client",
  "client_uri": "https://app.example.com",
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:7333/callback", "http://localhost:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}
```

ค่า `client_id` ในเอกสาร **ต้อง** ตรงกับ URL ที่ใช้ให้บริการเอกสารนั้น (authorization server จะตรวจสอบ หากไม่ตรงจะถูกปฏิเสธ) authorization server ประกาศว่ารองรับด้วย `client_id_metadata_document_supported: true` ในเมทาดาทา RFC 8414 ของตน

สำหรับสัญญา CIMD ปัจจุบัน ต้องมี `client_id`, `client_name` และ array `redirect_uris` ที่ไม่ว่าง client identifier เป็น HTTPS URL แบบ absolute ที่มี path ใส่ `application_type` ได้ แต่ไม่ใช่ field บังคับของ CIMD อย่านำข้อกำหนดของ DCR เรื่อง `application_type` มาใช้กับเส้นทาง CIMD ที่แนะนำ

ข้อเท็จจริงด้านความปลอดภัยสองข้อที่ spec พูดตรงไปตรงมา:

- **SSRF** authorization server ต้องดึง URL ที่ผู้โจมตีเป็นผู้ระบุ จึงต้องป้องกัน server-side request forgery (ห้ามดึงข้อมูลจาก endpoint ภายในหรือ endpoint สำหรับผู้ดูแลระบบ)
- **การปลอมตัวเป็น localhost** CIMD เพียงอย่างเดียวไม่สามารถหยุดผู้โจมตีในเครื่องที่อ้างสิทธิ์ใน metadata URL ของ client ที่ถูกต้อง แล้วผูก redirect ของ `localhost` ใด ๆ ได้ authorization server **ต้อง** แสดง hostname ของ redirect URI ให้ชัดเจนระหว่างขั้นตอน consent และ **ควร** เตือนเมื่อมี redirect เฉพาะ `localhost`

เนื่องจาก CIMD ไม่ต้องใช้ state ฝั่ง server จึงไม่ต้องตั้ง registrar แบบที่ DCR ต้องมี ฝั่ง client เป็นแบบอ่านอย่างเดียว: ให้บริการเอกสารเมทาดาทาจาก HTTPS endpoint แบบ static แล้วปล่อยให้ authorization server ดึงไปเอง

หากผู้ดูแล authorization server จัดเตรียม client identifier ไว้ให้แล้ว ให้ใช้การลงทะเบียนระดับ issuer นั้นก่อนจะลองลงทะเบียนอัตโนมัติ มิฉะนั้นให้เลือก CIMD ใช้ DCR ที่ deprecated เฉพาะเมื่อ issuer ใช้ทั้งการลงทะเบียนล่วงหน้าและ CIMD ไม่ได้

### RFC 7591: การลงทะเบียนเพื่อความเข้ากันได้ที่ deprecated

DCR ถูก deprecate ใน revision 2026-07-28 ให้เก็บไว้ใช้เฉพาะกับ authorization server ที่ใช้ CIMD ไม่ได้ และการลงทะเบียนล่วงหน้าไม่สะดวก client ที่ใช้โหมดเข้ากันได้จะ post:

```json
POST /register
Content-Type: application/json

{
  "application_type": "native",
  "redirect_uris": ["http://127.0.0.1:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none",
  "scope": "mcp:tools.invoke",
  "client_name": "Cursor",
  "software_id": "com.cursor.cursor",
  "software_version": "0.42.0"
}
```

server ตอบกลับด้วย `client_id` และ `registration_access_token` สำหรับการอัปเดตภายหลัง:

```json
{
  "client_id": "c_3e7f1a",
  "client_id_issued_at": 1769472000,
  "redirect_uris": ["http://127.0.0.1:7333/callback"],
  "grant_types": ["authorization_code", "refresh_token"],
  "registration_access_token": "regt_b2...",
  "registration_client_uri": "https://auth.example.com/register/c_3e7f1a"
}
```

`application_type` ไม่ได้มีไว้ประดับ desktop client แบบ loopback ประกาศ `native` ส่วน client ที่โฮสต์บน server ประกาศ `web` และใช้ HTTPS redirect URI `token_endpoint_auth_method: none` เป็นค่าเริ่มต้นที่เหมาะสำหรับ public native client ซึ่งได้รับเพียง `client_id` โดยมี PKCE เป็นหลักฐานการครอบครอง

ข้อผิดพลาดใน production สามข้อ:

- registration endpoint ต้องทำ rate-limit ตาม IP ต้นทาง หากไม่ทำ ผู้โจมตีจะเขียนสคริปต์ลงทะเบียนปลอมนับล้านรายการจนใช้ namespace ของ `client_id` หมด ให้ตรวจ rate-limit ก่อนที่ registrar จะจัดการ request
- `software_statement` (JWT ที่ลงลายเซ็นเพื่อรับรอง client) เป็นสิ่งที่ IdP ระดับองค์กรบางแห่งบังคับ mock ในบทเรียนนี้ข้ามส่วนนี้ไป แต่ใน production ต้องเพิ่มขั้นตอนตรวจสอบที่ปฏิเสธการลงทะเบียนที่ไม่มีลายเซ็นจากทุกที่ ยกเว้น redirect URI แบบ localhost
- `registration_access_token` ต้องเก็บเป็น hash ไม่ใช่ plaintext หาก token นี้ถูกขโมย ผู้โจมตีจะแก้ redirect URI ของ client ได้

### RFC 8707 (สรุปย้อนหลัง) — Resource Indicators

บทที่ 16 วางรูปแบบไว้แล้ว กฎใน production คือ ทุก token request ต้องมี `resource=<canonical-mcp-url>` และ MCP server ต้องตรวจสอบว่า `token.aud` ตรงกับ resource URL ของตัวเองในทุกการเรียก canonical URI คือ identifier ที่ *เจาะจงที่สุด* ของ server: ใช้ scheme และ host เป็นตัวพิมพ์เล็ก ไม่มี fragment และโดยทั่วไปไม่มี trailing slash ส่วน path **ไม่ได้** ถูกตัดทิ้งตามกฎ — spec คง path ไว้เมื่อจำเป็นต้องใช้ระบุ MCP server แต่ละตัว `https://mcp.example.com`, `https://mcp.example.com/mcp`, `https://mcp.example.com:8443` และ `https://mcp.example.com/server/mcp` ล้วนเป็น canonical URI ที่ใช้ได้ ให้เลือกหนึ่งแบบต่อ server แล้วตรึง `aud` ให้เป็นค่านั้นเป๊ะ (mock ของบทเรียนนี้ใช้ audience แบบ bare-host เช่น `https://notes.example.com` เพื่อความกระชับ ส่วน deployment ที่โฮสต์ MCP server หลายตัวภายใต้ origin เดียวกันจะแยกแต่ละตัวด้วย path)

### RFC 7636 (สรุปย้อนหลัง) — PKCE

PKCE เป็นข้อบังคับใน OAuth 2.1 authorization-code flow ของบทเรียนนี้มี `code_challenge` และ `code_verifier` เสมอ server จะปฏิเสธ token request ที่ไม่มี verifier หรือมี verifier ที่ hash แล้วไม่ตรงกับ challenge ที่เก็บไว้

### โปรไฟล์ authorization ของ MCP 2026-07-28

MCP revision ปัจจุบันยังคงขอบเขตของ OAuth resource-server ไว้ ขณะเดียวกันทำให้ MCP transport เป็นแบบ stateless จึงไม่มี protocol session ที่จะ cache ผลการตัดสินใจเรื่องตัวตนไว้ได้ ชั้น authorization จึงต้องตรวจสอบแต่ละ request แยกกัน:

- เขียน protected-resource metadata ตาม RFC 9728 และระบุตำแหน่งของมันผ่าน header `WWW-Authenticate: Bearer resource_metadata="..."` ใน 401 **หรือ** well-known URI `/.well-known/oauth-protected-resource` (SEP-985 ทำให้ header เป็นตัวเลือกโดยมี well-known เป็น fallback) field `authorization_servers` ของเมทาดาทา **ต้อง** ระบุอย่างน้อยหนึ่ง server
- รับ token ผ่าน `Authorization: Bearer ...` ใน **ทุก** request เท่านั้น — ห้ามส่งใน query string และห้ามตรวจสอบเฉพาะตอนเริ่ม session
- ตรวจสอบ `aud`, `iss`, `exp` และ scope ที่จำเป็นในทุก request server **ต้อง** ตรวจสอบว่า token ถูกออกให้กับตัวเองโดยเฉพาะ (audience) หาก `aud` หายไปหรือไม่ตรงจะถูกปฏิเสธ และไม่ถือเป็น wildcard
- เมื่อเกิด 401/403 ให้ส่งคืน `WWW-Authenticate: Bearer` ที่มี `error=...`, พารามิเตอร์ `resource_metadata="<PRM-URL>"` (URL ของเอกสารเมทาดาทา *ไม่ใช่* resource เปล่า ๆ) และ `scope="..."` บน `insufficient_scope` (403) หมายเหตุ: พารามิเตอร์นี้คือ `resource_metadata` ซึ่งเป็นตัวชี้สำหรับ discovery — ใน challenge ไม่มีพารามิเตอร์ `resource`
- การทำ discovery ของ authorization server รับ **ได้ทั้ง** OAuth metadata ตาม RFC 8414 **หรือ** OpenID Connect Discovery 1.0 client ต้องลองทั้งสอง well-known suffix ตามลำดับความสำคัญ
- client (ไม่ใช่ server) เป็นผู้ป้องกัน **mix-up attack**: client บันทึก `issuer` ที่คาดหวังไว้ก่อน redirect และตรวจสอบค่า `iss` ที่ส่งกลับมาใน authorization response จริง (RFC 9207) ก่อนนำ code ไปแลก PKCE เพียงอย่างเดียวไม่สามารถหยุด mix-up ได้ เพราะ client ส่ง `code_verifier` ของตนให้ token endpoint ใดก็ตามที่ถูกนำทางไป
- client credential เป็นของ authorization-server issuer เพียงตัวเดียว หาก discovery resolve ไปยัง issuer อื่น client ต้องลงทะเบียนใหม่ แทนที่จะส่ง `client_id`, registration token หรือ access token เดิมไป
- CIMD เป็นกลไกลงทะเบียนที่แนะนำ ส่วน DCR ถูก deprecate แม้ request DCR แบบเข้ากันได้ก็ยังต้องประกาศ `application_type` ที่ถูกต้อง

OAuth 2.1 draft เป็นรากฐาน, RFC 8414/7591/8707/9728/9207 + RFC 7636 + CIMD เป็นส่วนที่ใช้งานจริง, และ MCP spec คือโปรไฟล์

### เช็กลิสต์ความสามารถของ deployment

ตารางฟีเจอร์ของผู้ให้บริการล้าสมัยเร็ว ให้ตรวจเมทาดาทาที่ authorization server ซึ่งคุณจะ deploy จริงส่งคืนมาแทน เกณฑ์ตัดสินเป็นแบบกลไก:

| การตรวจสอบ | การตัดสินใจที่ต้องทำ |
|---|---|
| Issuer ที่ค้นพบ | HTTPS issuer ที่ตรงกับที่นโยบายกำหนดเป๊ะ |
| PKCE | `S256` ถูกประกาศไว้ หากไม่มีให้หยุด |
| การลงทะเบียน | แนะนำ CIMD ยอมรับการลงทะเบียนล่วงหน้า และใช้ DCR เฉพาะเพื่อความเข้ากันได้ที่ deprecated |
| Authorization response | ตรวจสอบ `iss` ตาม RFC 9207 เมื่อมีหรือถูกประกาศไว้ |
| Resource binding | Token request มี `resource` และ resource server ต้องการ `aud` ที่ตรงกัน |
| การเก็บ credential | ใช้ issuer เป็น key ของ client ID และ registration credential ใช้ issuer บวก resource เป็น key ของ access token |
| ความเข้ากันได้ของ DCR | ประกาศ `native` หรือ `web` และปฏิเสธ redirect URI ที่ไม่เข้ากับ application type ที่ประกาศไว้ |

อย่าสรุปว่ารองรับจากชื่อผลิตภัณฑ์หรือระดับราคา ให้เก็บเอกสารที่ค้นพบไว้เป็นหลักฐานการ deploy และให้ล้มเหลวแบบปิด (fail closed) เมื่อ field บังคับหายไป

### รูปแบบการ refresh JWKS (rotate ที่ AS, refresh ที่ resource server)

ให้แยกสองคำกริยานี้ออกจากกันให้ชัด เพราะการปนกันเป็นบั๊กใน production ที่เกิดขึ้นจริง:

- **Rotate** คือสิ่งที่ *authorization server* ทำ: ออก signing key ใหม่ เผยแพร่ใน JWKS แล้วค่อยปลดระวาง key เก่าภายหลัง resource server ไม่มีส่วนเกี่ยวข้องและทำไม่ได้ เพราะไม่ได้ถือ private key ของ IdP
- **Refresh** คือสิ่งที่ *resource server* ทำ: `GET` JWKS ที่เผยแพร่ไว้เข้าสู่ cache ของตนใหม่ นี่เป็นการกระทำเดียวเกี่ยวกับ JWKS ที่ resource server ทำ

รูปแบบความล้มเหลวใน production คือ cache ที่ล้าสมัย แก้ได้ด้วย job ที่ refresh ตามกำหนดร่วมกับ key-value cache resource server รัน job (cron, timer หรืออะไรก็ตามที่ runtime ของคุณมี) ที่ดึง `<issuer>/.well-known/jwks.json` ตามช่วงเวลาคงที่แล้วเขียนทับ `cache[issuer] = {keys, fetched_at}` validator อ่านจาก cache นั้น token ที่ `kid` ไม่อยู่ใน cache จะกระตุ้นให้ทำ refresh แบบ synchronous **หนึ่งครั้ง** เป็น fall-back แล้วตรวจสอบอีกรอบ วิธีนี้จัดการสองกรณีพร้อมกัน: การ refresh ตามกำหนด และช่วง key ซ้อนทับ ซึ่ง token ที่ลงลายเซ็นด้วย key ใหม่เอี่ยมมาถึงก่อนการ refresh รอบถัดไป

fall-back **ต้องเป็นการ re-fetch ห้ามเป็นการ rotate** หากคุณต่อเส้นทาง cache-miss เข้ากับการ rotate-and-mint จะเกิดปัญหาสองอย่าง: (1) การออก key ใหม่ได้ `kid` ที่ *ยังคง* ไม่ตรงกับ token การค้นหาจึงล้มเหลวอยู่ดี และ (2) ผู้โจมตีที่ยิง token ที่มีค่า `kid` สุ่มเข้ามาจะบังคับให้เกิดการสร้าง key ต่อเนื่องไม่จำกัด ซึ่งเป็น DoS ที่เราทำร้ายตัวเอง การ re-fetch เป็น idempotent ดังนั้น `kid` ปลอมจะสิ้นเปลืองอย่างมากแค่การดึงข้อมูลหนึ่งครั้ง

รูปแบบของ cache:

```json
{
  "https://auth.example.com": {
    "keys": [
      {"kid": "k_2026_03", "kty": "RSA", "n": "...", "e": "AQAB", "alg": "RS256", "use": "sig"},
      {"kid": "k_2026_04", "kty": "RSA", "n": "...", "e": "AQAB", "alg": "RS256", "use": "sig"}
    ],
    "fetched_at": 1772668800
  }
}
```

การมีสอง key พร้อมกันคือสถานะปกติ authorization server rotate โดยเริ่มใช้ key ถัดไป (`k_2026_04`) ก่อนปลดระวาง key ก่อนหน้า (`k_2026_03`) เพื่อให้ token ที่ออกด้วย key เก่ายังใช้ได้จนกว่าจะหมดอายุ cache เก็บทั้งสองชุดรวมกัน และ validator เลือกตาม `kid`

### ขั้นตอนการตรวจสอบ

MCP server รันการตรวจสอบก่อนส่งต่อไปยัง tool ใด ๆ รูปแบบที่ `code/main.py` ใช้:

```python
result = server.validate(bearer_token, required_scope="mcp:tools.invoke")
if not result["valid"]:
    return {"status": result["status"], "WWW-Authenticate": result["www_authenticate"]}
```

`validate` ถอดรหัส JWT, resolve signing key จาก JWKS cache (refresh หนึ่งครั้งเมื่อไม่พบ), ตรวจสอบลายเซ็น แล้วตรวจ `iss` กับ allow-list, `aud` กับ canonical resource ของ server นี้, `exp` และ scope ที่จำเป็น โดยส่งคืน challenge `WWW-Authenticate` ทันทีที่พบความล้มเหลวแรก การรวมไว้เป็นขั้นตอนเดียวบน resource server ทำให้ทุกจุดเข้า (ทุกการเรียก tool ทุก transport) ผ่านการตรวจสอบชุดเดียวกัน ไม่มีเส้นทางใดที่ไปถึง tool ได้โดยไม่ผ่านการตรวจสอบก่อน

### Opaque token ใช้ introspection ไม่ใช่การเดา

access token ไม่ได้เป็น JWT ทุกตัว หาก issuer ระบุว่าใช้ opaque token resource server จะถอดรหัสให้ได้ claim ที่เชื่อถือได้ไม่ได้ ต้องส่ง token ไปยัง introspection endpoint ตาม RFC 7662 ของ issuer ผ่าน backchannel ที่ผ่านการยืนยันตัวตน และต้องการ `active: true`, บริบทของ issuer ที่คาดหวัง, MCP audience หรือ resource ที่ตรงกันเป๊ะ, claim เรื่องเวลาที่ยังไม่หมดอายุ และ scope ที่ tool นั้น ๆ ต้องใช้

ให้ cache ผล introspection ตาม issuer, digest แบบทางเดียวของ token และ MCP resource ห้ามใช้ token แบบ clear เป็น label ของ log หรือ cache กำหนดอายุของรายการ positive cache ให้ไม่เกินค่าที่เร็วที่สุดระหว่างเวลาหมดอายุของ token, คำแนะนำเรื่อง cache ของ issuer และเป้าหมายความสดของการเพิกถอนของ deployment ให้ negative cache สั้นพอที่ token ที่เพิ่งออกใหม่จะไม่ถูกมองว่า inactive ผิด ๆ ผลลัพธ์สำหรับ resource หนึ่งไม่สามารถใช้อนุญาต resource อื่นได้ แม้สตริงของ opaque token จะเหมือนกันก็ตาม

อย่าเลือกโหมดการตรวจสอบจากเนื้อหาของ token ที่ผู้โจมตีควบคุมได้ ให้ตรึงพฤติกรรม JWT เทียบกับ introspection ตามเมทาดาทาของ issuer ที่ตรวจสอบแล้วและ config ของ deployment บนเส้นทาง JWT ให้ตรึง algorithm ที่ยอมรับและ `jwks_uri` ที่ไว้วางใจ ห้ามตาม key URL หรือ algorithm ที่ระบุโดย header ของ token เพียงอย่างเดียว

### การเพิกถอนคือสัญญาเรื่องความสด

RFC 7009 ให้ client ขอให้ authorization server เพิกถอน token ได้ แต่คำขอนั้นไม่ได้ลบสำเนาที่ resource server ทุกตัว cache ไว้แล้ว ให้กำหนดความล่าช้าสูงสุดที่ยอมรับได้ของการเพิกถอน และทำให้ทุก cache ปฏิบัติตาม

deployment ที่ใช้ opaque token เพิกถอนได้เข้มงวดกว่า โดยทำ introspection ในทุกการเรียกที่มีความเสี่ยงสูง หรือใช้ positive cache แบบสั้น ส่วน deployment ที่ใช้ JWT แบบ self-contained มักผสมหลายวิธี ได้แก่ อายุ access token ที่สั้น การเพิกถอน refresh token การปลดระวาง key เมื่อเกิดเหตุการณ์ทั้ง issuer และ denylist ของ subject, session หรือ token-id แบบไม่บังคับ เพื่อปฏิเสธในพื้นที่ได้ทันทีเมื่อฉุกเฉิน JWT ที่ลงลายเซ็นแล้วยังคงถูกต้องในทางการเข้ารหัสจนกว่าจะหมดอายุ เว้นแต่ resource server จะมีหลักฐานการเพิกถอนจากภายนอกที่เป็นปัจจุบัน

การ logout, การปิดใช้งานบัญชี, การถอน consent และการรับมือเหตุการณ์ เป็นตัวกระตุ้นที่ต่างกัน แต่ต้องรวมมาที่ข้อความที่วัดผลได้ข้อเดียว: หลังจากช่วงเวลาเพิกถอนที่ประกาศไว้อย่างมาก ทุก replica จะปฏิเสธ credential นั้น ให้ทดสอบข้อความนี้ผ่าน load balancer ไม่ใช่ทดสอบเฉพาะกับ process ที่อุ่นแล้วเพียงตัวเดียว

### ความล้มเหลวของ dependency ต้องมีการตัดสินใจที่ประกาศไว้ล่วงหน้า

อย่าคิดนโยบายด้าน availability สดใน exception handler

| ความล้มเหลว | พฤติกรรมที่ปลอดภัยใน production |
|---|---|
| การ refresh JWKS ตามกำหนดล้มเหลว แต่ `kid` ที่รู้จักยังอยู่ใน cache ที่มีขอบเขตและยังไม่หมดอายุ | ทำงานต่อได้เฉพาะภายในช่วง stale-on-error ที่ประกาศไว้ และต้องส่งหลักฐาน health ว่าอยู่ในสถานะ degraded |
| Token มี `kid` ที่ไม่รู้จัก และการ refresh หนึ่งครั้งที่อนุญาตล้มเหลว | ปฏิเสธ ห้ามยอมรับลายเซ็นที่ตรวจสอบไม่ได้ |
| Introspection ใช้ไม่ได้ | fail closed สำหรับการเรียกที่ถูกป้องกัน ห้ามแปลงความล้มเหลวของเครือข่ายเป็น `active: true` |
| เมทาดาทาของ protected-resource หรือ issuer เปลี่ยนไปโดยไม่คาดคิด | หยุดการลงทะเบียนใหม่และการขอ token เก็บไว้เฉพาะ config ที่ตรึงไว้อย่างชัดเจนและยังไม่หมดอายุ ภายใต้นโยบายเหตุการณ์ที่มีขอบเขต |
| Revocation endpoint ใช้ไม่ได้ | รายงานว่า logout หรือการเพิกถอนยังไม่สมบูรณ์ เก็บ credential ไว้ในเครื่องโดยทำให้ใช้ไม่ได้ถ้าทำได้ และห้ามอ้างว่าการเพิกถอนทั่วทั้งระบบสำเร็จแล้ว |
| แหล่งเวลาหรือชนิดของ claim ไม่ถูกต้อง | ปฏิเสธ แทนที่จะขยาย skew จนกว่า token จะผ่าน |

ให้จัดประเภทความล้มเหลวแยกจาก credential ที่ไม่ถูกต้อง การที่ dependency ล่มเป็นข้อผิดพลาดด้านการปฏิบัติการที่มีนโยบาย health และ retry ส่วนลายเซ็น, issuer, audience, วันหมดอายุ หรือ scope ที่ไม่ถูกต้อง เป็นการปฏิเสธ authorization ทั้งสองอย่างต้องไม่ไปถึง tool handler และต้องไม่ทำให้เนื้อหาของ token รั่วเข้าไปในหลักฐาน audit

### ตัวอย่างการ replay audience (การจำกัดสิทธิ์ของ access token)

Server A (`notes.example.com`) และ Server B (`tasks.example.com`) ต่างลงทะเบียนกับ authorization server เดียวกัน Server A ถูกบุกรุก ผู้โจมตีนำ notes token ของผู้ใช้ไป replay กับ Server B

validator ของ Server B:

1. ถอดรหัส JWT, ดึง JWKS ด้วย `kid`, ตรวจสอบลายเซ็น
2. ตรวจ `iss` กับ `authorization_servers` ของเมทาดาทา protected-resource (ผ่าน — IdP เดียวกัน)
3. ตรวจ `aud == "https://tasks.example.com"` (ไม่ผ่าน — `aud` ของ token คือ `https://notes.example.com`)
4. ส่งคืน 401 พร้อม `WWW-Authenticate: Bearer error="invalid_token", error_description="audience mismatch", resource_metadata="https://tasks.example.com/.well-known/oauth-protected-resource"`

claim ของ audience เป็นการป้องกันเดียวต่อการโจมตีนี้ในระดับ protocol การข้ามขั้นตอนนี้เพื่อประสิทธิภาพเป็นความผิดพลาดใน production ที่พบบ่อยที่สุด validator ต้องรันในทุก request ไม่ใช่เฉพาะตอนเริ่ม session spec เรียกสิ่งนี้ว่า **access-token privilege restriction**: MCP server `MUST` ปฏิเสธ token ใดก็ตามที่ไม่ได้ระบุชื่อตัวเองใน audience

> **หมายเหตุเรื่องชื่อ** spec สงวนคำว่า *confused deputy* ไว้สำหรับปัญหาที่เกี่ยวข้องแต่ต่างกัน คือกรณีที่ MCP server ทำหน้าที่เป็น OAuth **proxy** ไปยัง API ของบุคคลที่สาม โดยใช้ client ID แบบ static และส่งต่อ token โดยไม่ได้รับ consent จากผู้ใช้ราย client การผูก audience แก้การ replay ข้างต้นได้ ส่วนวิธีแก้ confused-deputy คือ consent ราย client **บวกกับ** การไม่ส่งต่อ inbound token ไปยัง upstream API (MCP server `MUST` ขอ upstream token แยกต่างหากของตัวเอง)

### Mix-up attack (การป้องกันฝั่ง client ที่ server ทำให้ไม่ได้)

client หนึ่งตัวคุยกับ authorization server จำนวนมากตลอดอายุการใช้งาน AS ที่ประสงค์ร้ายอาจพยายามทำให้ client นำ authorization code ของ AS ที่ซื่อสัตย์ไปแลกที่ token endpoint ของผู้โจมตี การผูก audience ช่วยอะไรไม่ได้ในกรณีนี้ เพราะการโจมตีเกิดขึ้นก่อนที่จะมี token ใด ๆ การป้องกันอยู่ที่ client (RFC 9207):

1. ก่อน redirect client บันทึก `issuer` ที่คาดหวังจากเมทาดาทาของ AS ที่ตรวจสอบแล้ว
2. เมื่อได้รับ authorization response client เทียบพารามิเตอร์ `iss` ที่ส่งกลับมากับ issuer ที่บันทึกไว้ (เทียบสตริงตรง ๆ ไม่ทำ normalization) ก่อนส่ง code ไปที่ใด
3. หากไม่ตรงกัน (หรือไม่มี `iss` ทั้งที่ AS ประกาศ `authorization_response_iss_parameter_supported` ไว้) → ปฏิเสธ และห้ามแม้แต่แสดง field ของ `error`

PKCE เพียงอย่างเดียวไม่สามารถหยุด mix-up ได้ เพราะ client ส่ง `code_verifier` ของตนให้ token endpoint ใดก็ตามที่ถูกนำทางไป นี่คือเหตุผลที่ spec บันทึก issuer ราย request ควบคู่กับ PKCE verifier และ `state`

### รูปแบบความล้มเหลว

- **JWKS ที่ล้าสมัย** validator ปฏิเสธ token ที่ถูกต้องหลังจาก AS rotate key วิธีแก้คือรูปแบบ cron-refresh + cache-miss-refetch ข้างต้น ห้าม cache JWKS โดยไม่มี refresh job
- **ใช้ rotate เป็น fall-back** การต่อเส้นทาง cache-miss เข้ากับ rotate-and-mint แทนที่จะเป็น re-fetch เป็นบั๊กที่เกิดขึ้นจริง: มันไม่เคยสร้าง `kid` ที่ขาดหายไป และเปลี่ยนค่า `kid` ที่ผู้โจมตีควบคุมได้ให้กลายเป็น DoS ด้วยการสร้าง key fall-back ต้องเป็น `refresh-jwks` ที่ idempotent
- **claim `aud` หายไป** IdP บางแห่งมีค่าเริ่มต้นที่ละ `aud` ไว้ เว้นแต่จะมี `resource` ใน token request validator ต้องปฏิเสธ token ที่ `aud` หายไป ไม่ใช่ถือว่าการไม่มีเป็น wildcard
- **Mix-up เพราะไม่ตรวจ `iss`** client ที่ไม่ตรวจสอบพารามิเตอร์ `iss` ใน authorization response ตาม RFC 9207 เทียบกับ issuer ที่บันทึกไว้ก่อน redirect อาจถูกนำทางให้ไปแลก code ของ AS ที่ซื่อสัตย์ที่ token endpoint ของผู้โจมตี นี่เป็นความล้มเหลวฝั่ง client และ resource server ชดเชยให้ไม่ได้
- **Scope upgrade race** flow แบบ step-up สองรายการที่เกิดพร้อมกันสำหรับผู้ใช้คนเดียวกันอาจสำเร็จทั้งคู่ และได้ access token สองตัวที่มี scope ต่างกัน validator ต้องใช้ token ที่แนบมากับ request ไม่ใช่ไปค้นหา "scope ปัจจุบันของผู้ใช้" เพราะจะเกิดช่องโหว่ TOCTOU
- **Registration token ถูกขโมย** `registration_access_token` ที่รั่วไหลทำให้ผู้โจมตีแก้ redirect URI ได้ ให้ hash ค่าเหล่านี้เมื่อจัดเก็บ บังคับให้ client ส่ง cleartext มาในทุกการอัปเดต และ rotate เมื่อสงสัย
- **ไม่ได้ตรึง `iss`** validator ที่ยอมรับ `iss` ใดก็ได้ ทำให้ผู้โจมตีตั้ง authorization server ของตัวเอง ลงทะเบียน client สำหรับ audience เป้าหมาย และออก token ได้ รายการ `authorization_servers` ในเมทาดาทา protected-resource คือ allow-list ให้บังคับใช้ตามนั้น
- **Credential หรือ token cache ชนกัน** client ที่ใช้เฉพาะ resource เป็น key ของการลงทะเบียน อาจนำตัวตนของ authorization server หนึ่งไปแสดงต่ออีกตัว client ที่ใช้เฉพาะ issuer เป็น key ของ access token อาจ replay token ที่ audience ผิด ให้ใช้ issuer ที่ตรวจสอบแล้วเป็น key ของการลงทะเบียน ใช้ `(issuer, resource)` เป็น key ของ access token และลงทะเบียนใหม่ทุกครั้งที่ issuer เปลี่ยน

```figure
t3-jwks-rotate
```
## ใช้งานจริง (Use It)

`code/main.py` ไล่ flow การใช้งานจริงทั้งหมดด้วย Python stdlib และสามบทบาท ได้แก่ `AuthorizationServer`, `ResourceServer` และ `Client` โดย flow เป็นดังนี้

จาก root ของ repository ให้รัน:

```bash
cd phases/13-tools-and-protocols/18-mcp-auth-production
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

คำสั่งแรกจะพิมพ์ transcript ของการลงทะเบียนที่ผูกกับ issuer และการตรวจสอบ token
คำสั่งที่สองจะรายงานผลการตรวจสอบที่ผ่านทั้งหมดสิบแปดรายการ ทั้งสองคำสั่ง
ไม่เปิด network listener และไม่เขียน credential ลงที่ใด

1. Authorization server เผยแพร่ metadata ตาม RFC 8414 ที่ `/.well-known/oauth-authorization-server`
2. MCP client เรียก metadata endpoint และตรวจสอบตัวเลือกการลงทะเบียน (`client_id_metadata_document_supported` สำหรับ CIMD, `registration_endpoint` สำหรับ DCR) รวมถึงการรองรับ PKCE `S256`
3. Client ตรวจสอบว่ามีการ pre-registration ที่จำกัดขอบเขตตาม issuer หรือไม่ ถ้าไม่มีจะลงทะเบียนด้วย Client ID Metadata Document แบบ HTTPS ของตัวเอง ส่วน DCR ที่ถูก deprecate แล้วยังคงเป็นวิธีเพื่อความเข้ากันได้ที่ทดสอบแยกต่างหากได้
4. Client บันทึก issuer ที่ผ่านการตรวจสอบแล้ว สร้าง challenge แบบ S256 รับ authorization code ที่ใช้ได้ครั้งเดียวพร้อม `iss` ตรวจสอบ issuer ที่ส่งกลับมา แล้วแลก code ด้วย verifier ตัวเดิมและตัวบ่งชี้ `resource` ตาม RFC 8707
5. MCP client เรียก tool บน MCP server ด้วย `Authorization: Bearer ...`
6. MCP server รัน `validate` โดยหา signing key จาก JWKS cache
7. IdP หมุนเวียน key การ refresh ตามกำหนดเวลาจะดึง JWKS เข้ามาใน cache ใหม่
8. การเรียกครั้งถัดไปตรวจสอบกับ key ที่ refresh แล้วได้โดยไม่ต้อง restart และ token เดิมก็ยังตรวจสอบผ่านในช่วงเวลาซ้อนทับ (overlap window)
9. การพยายามเล่นซ้ำ audience (audience replay) กับ MCP resource อื่นจะได้ 401 พร้อม `audience mismatch` และตัวชี้ `resource_metadata`

JWT ในที่นี้ใช้ HS256 กับ shared secret (เพื่อให้บทเรียนรันได้ด้วย stdlib อย่างเดียว) ส่วนในระบบจริงใช้ RS256 หรือ EdDSA ร่วมกับรูปแบบ JWKS ข้างต้น ตรรกะการตรวจสอบนอกเหนือจากนั้นเหมือนกันทุกประการ เนื่องจาก IdP และ resource server อยู่ใน process เดียวกัน `refresh_jwks` จึงอ่านรายการ key ของ authorization server โดยตรง ส่วนผ่านเครือข่ายจะเป็น HTTP `GET` ไปที่ `jwks_uri`

## นำไปใช้งาน (Ship It)

บทเรียนนี้สร้าง `outputs/skill-mcp-auth.md` โดยรับ config ของ MCP server และชุดความสามารถของ IdP แล้วสร้าง auth surface ที่ต้องตั้งขึ้น ได้แก่ protected-resource metadata, เส้นทางการลงทะเบียนที่ใช้ (CIMD, pre-registration หรือ DCR เป็น fallback), ตารางเวลา refresh ของ JWKS, การแมป scope และกฎการปฏิเสธที่ใช้เมื่อ IdP ไม่รองรับ RFC profile ครบทั้งหมด

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แล้วไล่ดู flow สังเกตว่า IdP หมุนเวียน key ในขั้นที่ 6 ของ output ของสคริปต์ (ขั้นที่ 7 ของ flow ด้านบน) `refresh_jwks` ที่ตั้งเวลาไว้จะดึงชุดที่เผยแพร่มาใหม่ และทั้ง token เก่า (ในช่วง overlap window) และ token ใหม่ก็ตรวจสอบผ่านได้โดยไม่ต้อง restart

2. เพิ่ม IdP ใหม่ลงในรายการ `authorization_servers` ของ protected-resource metadata ออก token ที่เซ็นโดย IdP ใหม่ แล้วยืนยันว่า validator ยอมรับ จากนั้นออก token ที่เซ็นโดย IdP ที่ไม่อยู่ในรายการ แล้วยืนยันว่า validator ปฏิเสธด้วย `WWW-Authenticate: Bearer error="invalid_token", error_description="iss not allowed"`

3. เพิ่มการตรวจสอบ rate limit ให้ `register_client` โดยให้ทำงานก่อนที่ registrar จะรับ request ใช้ token bucket ต่อ source IP ที่เก็บใน dict ขนาดเล็กโดยใช้ IP เป็น key

4. อ่าน RFC 7591 แล้วระบุสองฟิลด์ที่ handler `/register` ของบทเรียนยังไม่ได้ตรวจสอบ จากนั้นเพิ่มการตรวจสอบนั้น (คำใบ้: `software_statement` และ URI scheme ของ `redirect_uris`)

5. เพิ่ม authorization server ตัวที่สอง ยืนยันว่า client เก็บการลงทะเบียนแยกตาม issuer และปฏิเสธที่จะนำ token หรือ `client_id` ของ issuer แรกมาใช้ซ้ำ

6. พิสูจน์ว่าการแก้ DoS ได้ผล ส่ง token ที่มี `kid` แบบสุ่มให้ validator แล้วยืนยันว่า `refresh_jwks` ทำงานอย่างมากเพียงครั้งเดียว และจำนวน key ของ authorization server ไม่เพิ่มขึ้น จากนั้นลองเปลี่ยนเส้นทาง fall-back ให้เป็นการ rotate แล้ว mint โดยตั้งใจ และดูจำนวน key ที่เพิ่มขึ้นต่อ token ปลอมแต่ละตัว แล้วคืนการ re-fetch กลับให้เหมือนเดิมในภายหลัง

7. ทดลอง DCR ที่ถูก deprecate กับ client ทั้ง `native` และ `web` ยืนยันว่า web client ที่ใช้ HTTP redirect URI และ native client ที่ไม่มี loopback redirect ที่ตรงกันทุกตัวอักษรถูกปฏิเสธ

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คำที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| ASM | "OAuth metadata document" | JSON `/.well-known/oauth-authorization-server` ตาม RFC 8414 |
| CIMD | "Client metadata URL" | Client ID Metadata Document: HTTPS URL ที่ใช้เป็น `client_id` โดย AS จะดึง JSON ไปเอง เป็นวิธีลงทะเบียนที่แนะนำใน MCP 2026-07-28 |
| DCR | "การลงทะเบียน client แบบบริการตนเอง" | `POST /register` ตาม RFC 7591 ถูก deprecate สำหรับ MCP ปัจจุบัน และคงไว้เพื่อความเข้ากันได้เท่านั้น |
| JWKS | "public key สำหรับตรวจสอบ JWT" | JSON Web Key Set ดึงจาก `jwks_uri` และจัดดัชนีด้วย `kid` |
| Rotate vs refresh | "การอัปเดต key" | *Rotate* = AS สร้างและเลิกใช้ signing key; *refresh* = resource server ดึงชุดที่เผยแพร่มาใหม่ Resource server ทำได้เพียง refresh เท่านั้น |
| Resource indicator | "พารามิเตอร์ audience" | พารามิเตอร์ `resource` ตาม RFC 8707 ที่ตรึง token ไว้กับ server เดียว |
| claim `aud` | "Audience" | JWT claim ที่ validator ใช้เปรียบเทียบกับ canonical resource URL |
| Audience replay | "Token replay" | Token ที่ออกให้ Server A ถูกนำไปยื่นกับ Server B ป้องกันได้ด้วยการตรวจสอบ audience (ตามสเปก: การจำกัดสิทธิ์ของ access token) |
| Confused deputy | "การใช้ token ผ่าน proxy ผิดวัตถุประสงค์" | MCP proxy ที่ใช้ client ID แบบคงที่ส่งต่อ token โดยไม่ขอความยินยอมแยกตาม client ต่างจาก audience replay |
| Mix-up attack | "Token endpoint ผิดตัว" | Client ถูกชักนำให้แลก code ของ AS ที่ซื่อสัตย์ที่ endpoint ของผู้โจมตี ป้องกันที่ฝั่ง client ด้วย `iss` ตาม RFC 9207 |
| allow-list ของ `iss` | "Authorization server ที่เชื่อถือได้" | ชุดที่ระบุไว้ใน `authorization_servers` ของ protected-resource metadata |
| `resource_metadata` | "ที่อยู่ของเอกสาร PRM" | พารามิเตอร์ `WWW-Authenticate` ที่ระบุ URL ของ metadata ตาม RFC 9728 ใน 401/403 |
| Public client | "Client แบบ native หรือบนเบราว์เซอร์" | OAuth client ที่ไม่มี `client_secret` โดยใช้ PKCE มาชดเชย |
| `WWW-Authenticate` | "response header ของ 401/403" | ส่ง directive ของ `Bearer error=...` ที่ขับเคลื่อนการกู้คืนของ client |

## อ่านเพิ่มเติม (Further Reading)

- [MCP authorization specification (2026-07-28)](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) - MCP authorization profile ปัจจุบัน
- [MCP 2026-07-28 changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog) - การเปลี่ยนแปลงเรื่อง CIMD, การตรวจสอบ issuer, การ deprecate DCR และ credential ที่แยกตาม issuer
- [OAuth Client ID Metadata Document (draft-ietf-oauth-client-id-metadata-document-00)](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-00) — CIMD
- [RFC 8414 — OAuth 2.0 Authorization Server Metadata](https://datatracker.ietf.org/doc/html/rfc8414) — สัญญาการค้นหา (discovery)
- [RFC 7591 — OAuth 2.0 Dynamic Client Registration Protocol](https://datatracker.ietf.org/doc/html/rfc7591) — DCR (เส้นทาง fallback)
- [RFC 7636 — Proof Key for Code Exchange (PKCE)](https://datatracker.ietf.org/doc/html/rfc7636) — การพิสูจน์การครอบครองสำหรับ public client
- [RFC 8707 — Resource Indicators for OAuth 2.0](https://datatracker.ietf.org/doc/html/rfc8707) — การตรึง audience
- [RFC 9728 — OAuth 2.0 Protected Resource Metadata](https://datatracker.ietf.org/doc/html/rfc9728) — การค้นหา resource server
- [RFC 9207 — OAuth 2.0 Authorization Server Issuer Identification](https://datatracker.ietf.org/doc/html/rfc9207) — พารามิเตอร์ `iss` ที่ป้องกัน mix-up attack
- [RFC 7662: OAuth 2.0 Token Introspection](https://datatracker.ietf.org/doc/html/rfc7662)
- [RFC 7009: OAuth 2.0 Token Revocation](https://datatracker.ietf.org/doc/html/rfc7009)
