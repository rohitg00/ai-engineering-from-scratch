# ห่วงโซ่อุปทานของ MCP Registry: Admission, Drift และ Rollback (MCP Registry Supply Chain: Admission, Drift, and Rollback)

> Registry entry บอกเพียงสิ่งที่ผู้เผยแพร่ประกาศไว้ ส่วน admission ใน production พิสูจน์สิ่งที่คุณดึงมา สิ่งที่คุณสังเกตเห็น สิ่งที่คุณอนุมัติ และสิ่งที่คุณสามารถกู้คืนได้อย่างปลอดภัย

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 13 · 17 (gateways and registries), Phase 13 · 18 (production authentication)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยก Registry publication, package provenance, runtime discovery และการอนุมัติในเครื่องออกจากกัน
- ตรวจสอบ namespace ของ MCP server โดยไม่เชื่อชื่อที่อยู่ในข้อมูลของ server เอง
- pin หลักฐานที่ไม่เปลี่ยนแปลงของ publication, execution-source, provenance และ live descriptor
- ตรวจจับการเปลี่ยนสถานะใน registry และ runtime drift หลังจาก admission
- rollback routing ไปยัง version ที่เคยผ่าน admission แล้ว โดยไม่เขียนประวัติทับ
- ดูแล admission ledger ที่ตรวจสอบการแก้ไขได้ และอธิบายทุกการตัดสินใจ

## ปัญหา (The Problem)

คุณพบ `com.example/inventory` ใน registry คำอธิบายดูถูกต้อง package มีอยู่จริง และ server ตอบกลับ `server/discover`

นี่ไม่ใช่ข้อเท็จจริงเพียงข้อเดียว แต่เป็นห่วงโซ่ของข้อเท็จจริงที่มาจากแหล่งอำนาจต่างกัน:

1. ผู้เผยแพร่ที่ได้รับการยืนยันตัวตนสำหรับ namespace หนึ่งส่ง record เข้ามา
2. package registry ให้ artifact ที่มี identity และ digest เฉพาะ
3. endpoint ที่กำลังทำงานรายงาน protocol version, capabilities, tools และข้อมูลการวินิจฉัยของ server
4. องค์กรของคุณตัดสินใจว่าการรวมกันแบบนี้ได้รับอนุญาต

การยุบข้อเท็จจริงเหล่านั้นให้กลายเป็น “มันอยู่ใน registry ดังนั้นเชื่อถือได้” จะสร้างจุดบอดในห่วงโซ่อุปทาน publication ที่ถูกต้องยังอาจถูก deprecate ได้ package tag อาจชี้ไปยัง artifact ที่ไม่คาดคิด หากคุณไม่ pin digest ของมัน server อาจเพิ่ม tool ที่ทำลายข้อมูลหลังจากผ่านการรีวิวแล้ว และการ rollback อาจเลือก version ที่ไม่เคยได้รับการ admit โดยไม่มีใครรู้ตัว

วิธีแก้คือ admission controller ที่มีหลักฐานอยู่ในทุกขอบเขต

## Registry คือดัชนี ไม่ใช่ระบบอนุมัติของคุณ (The Registry Is an Index, Not Your Approval System)

MCP Registry อย่างเป็นทางการเก็บ metadata ของ server record `server.json` ของมันระบุ version ของ server และประกาศ package หรือ remote endpoint อย่างน้อยหนึ่งรายการ กฎการเผยแพร่เพิ่มการยืนยัน namespace การตรวจสอบความเป็นเจ้าของ package กฎของ registry แบบจำกัด และตำแหน่ง metadata ของผู้เผยแพร่ที่จำกัดขอบเขต

การควบคุมเหล่านั้นตอบคำถามเกี่ยวกับการเผยแพร่ ส่วนนโยบาย production ของคุณยังคงต้องตอบคำถามเกี่ยวกับการ deploy:

| ขอบเขต | คำถาม | เจ้าของหลักฐาน |
|---|---|---|
| Namespace | ผู้เผยแพร่ได้รับอนุญาตให้ใช้ชื่อนี้หรือไม่? | การยืนยันตัวตนของ Registry รวมกับ namespace input ที่คุณตรวจสอบแล้ว |
| Record | ผู้เผยแพร่ประกาศอะไรไว้สำหรับ version นี้? | `server.json` digest ที่ไม่เปลี่ยนแปลง |
| Execution source | package หรือ remote endpoint ใดจะถูกรัน? | ฟิลด์ source ที่ประกาศไว้ ผลการตรวจสอบความเป็นเจ้าของ transport และ trusted digest |
| Runtime | endpoint กำลังเปิดเผยอะไรอยู่ตอนนี้? | `server/discover` และ tool descriptor |
| Admission | นโยบายของคุณอนุมัติชุดนี้ตรงตามที่ระบุหรือไม่? | local pin และ ledger entry |
| Operations | ยังปลอดภัยอยู่หรือไม่ และอะไรสามารถแทนที่ได้? | การตรวจ drift, status sync, health และ rollback route |

schema version ของ Registry และ MCP protocol version เป็นอิสระต่อกัน record อาจใช้ `2025-12-11` server schema ที่เผยแพร่แล้ว ขณะที่ live server รองรับ MCP `2026-07-28` ห้ามอนุมานค่าหนึ่งจากอีกค่าหนึ่งเด็ดขาด

```figure
mcp-registry-admission
```
## การตัดสินใจรับเข้าระบบด้วยการควบคุมเจ็ดชั้น (Seven Controls in One Admission Decision)

### 1. การตรวจสอบ namespace

ชื่อใน Official Registry ใช้ namespace ที่ผ่านการยืนยันตัวตนแล้ว โดน domain ที่ยืนยันแล้วสามารถแมปไปยัง prefix ของ domain ที่กลับลำดับได้ ตัวอย่างเช่น การควบคุม `example.com` สามารถใช้สร้างสิทธิ์สำหรับ `com.example/*` ได้

อย่ายอมรับการตรวจ prefix ของสตริง:

```python
server_name.startswith("com.example")
```

แบบนั้นจะยอมรับ `com.exampleevil/tool` ด้วย ให้แยกชื่อที่ `/` บังคับให้ slug ต้องไม่ว่าง และเปรียบเทียบส่วน namespace แบบตรงตัว ที่สำคัญกว่านั้นคือ ส่ง namespace ที่ยืนยันแล้วเข้าสู่ admission จากผลลัพธ์การยืนยันตัวตน อย่าดึงความเชื่อถือจาก record ที่ไม่น่าไว้ใจ

namespace ที่ผูกกับ GitHub และ namespace ที่ผูกกับ domain ใช้เส้นทางการยืนยันตัวตนคนละแบบ ให้ normalize ทั้งสองเส้นทางให้เป็น input ของ admission ตัวเดียว คือสตริง namespace ที่ยืนยันแล้วแบบตรงตัว

### 2. การเชื่อมโยง provenance

สำหรับ package record ให้เชื่อม declaration กับ artifact ที่ดาวน์โหลดมาผ่านฟิลด์ที่ระบุชัดเจน ได้แก่:

- ประเภท package registry
- package identifier
- package version
- ผลการตรวจสอบความเป็นเจ้าของที่ยืนยันแล้ว
- digest ของ artifact ที่ดาวน์โหลด

ให้ตรวจ transport ของ package ที่ประกาศไว้ด้วย record ที่มีเพียง remote endpoint ก็ถือว่าถูกต้อง และห้ามปฏิเสธเพียงเพราะไม่มี package สำหรับแหล่งข้อมูลแบบ remote ให้เชื่อม URL และประเภท transport ที่ประกาศไว้เข้ากับผลการยืนยันความเป็นเจ้าของ endpoint ที่ตรวจสอบแบบอิสระ และ digest ของหลักฐานการเชื่อมต่อหรือการ deploy ที่เชื่อถือได้

โค้ดตัวอย่างในบทเรียนรองรับแหล่งที่มาทั้งสองประเภท และแฮชแหล่งที่เลือกร่วมกับ Registry source, server name, Registry version, record digest และ evidence digest ค่า provenance digest ที่ได้เป็นเพียงตัวชี้แบบกะทัดรัดไปยังชุดหลักฐานทั้งหมด มันไม่ได้มาแทนการเก็บหลักฐานจริง

อย่าเชื่อ digest ที่มาจาก artifact เดียวกับที่กำลังตรวจสอบเด็ดขาด ให้คำนวณที่จุดดาวน์โหลดที่เชื่อถือได้ หรือรับจากบริการ package ที่คุณตรวจสอบผลการยืนยันของมันแล้วเท่านั้น

### 3. ล็อกการตัดสินใจ ไม่ใช่แค่ version

Registry version คือตัวระบุการเผยแพร่ที่ไม่ซ้ำกัน metadata ที่เผยแพร่แล้วเปลี่ยนแปลงไม่ได้ ถ้า record เปลี่ยน ต้องมี version ใหม่ แนะนำให้ใช้ semantic versioning แต่ Registry ไม่บังคับ และไม่รับ version range

ดังนั้น `^1.4` จึงไม่ใช่ admission pin และ “latest” ก็ไม่ใช่เช่นกัน pin ที่มีประโยชน์ประกอบด้วย:

```json
{
  "server": "com.example/inventory",
  "version": "1.0.0",
  "recordDigest": "...",
  "source": {"kind": "package", "registryType": "pypi"},
  "sourceDigest": "...",
  "toolsetDigest": "...",
  "provenanceDigest": "...",
  "registryStatus": "active"
}
```

การล็อกหลายชั้นทำให้คุณระบุได้ว่าขอบเขตไหนเปลี่ยนไป record digest ที่เปลี่ยนภายใต้ Registry version เดิมคือความล้มเหลวด้านความสมบูรณ์ของ Registry source digest ที่เปลี่ยนภายใต้ package coordinate หรือ remote deployment เดิมคือความล้มเหลวด้านความสมบูรณ์ของ execution source และ toolset digest ที่เปลี่ยนคือ runtime drift

### 4. การตรวจจับ drift แบบ live

admission ควรสังเกต server ที่จะได้รับ traffic จริง ให้เรียก `server/discover` แสดงรายการหรือดึง tool descriptor ที่ expose ออกมาผ่านเส้นทางที่เชื่อถือได้ แล้วตรวจสอบว่า:

- `2026-07-28` อยู่ใน `supportedVersions`
- capability ที่ต้องการในเครื่องทั้งหมดมีอยู่ครบ
- tool descriptor ทุกตัวมี identity และ schema surface ที่จำเป็น
- normalized descriptor digest ตรงกับ admitted pin ในการตรวจรอบหลัง

ค่า `_meta["io.modelcontextprotocol/serverInfo"]` ที่เป็นตัวเลือกเป็นเพียงข้อมูลที่ server รายงานเองเพื่อการแสดงผล log และ debug ให้บันทึกเป็นหลักฐานเชิงวินิจฉัย แต่ห้ามใช้มันเพื่อยืนยัน namespace, ความเป็นเจ้าของ package, ความเป็นเจ้าของ endpoint, admission หรือการตัดสินใจด้านความปลอดภัยอื่นใด alias `serverInfo` โดยตรงที่อยู่นอก `_meta` ไม่ใช่ฟิลด์ contract และไม่ควรถูกยกระดับเป็นหลักฐานเชิงวินิจฉัย

ให้ normalize เฉพาะฟิลด์ที่ลำดับไม่มีความหมาย ตัวอย่างจะเรียง tool list ตามชื่อที่คงที่ก่อนแฮช ดังนั้นการเปลี่ยนลำดับรายการที่ไม่เป็นอันตรายจะไม่ก่อให้เกิด drift แต่ไม่ได้ตัดฟิลด์ของ descriptor ทิ้ง tool ใหม่ schema ที่เปลี่ยน description ที่เปลี่ยน หรือ annotation ใหม่ ล้วนเปลี่ยน pin

ตัวอย่างจะถือว่า descriptor ที่ผิดรูปแบบและการเปลี่ยนแปลงของ descriptor digest ใดก็ตามเป็น drift จากนั้นจะกักกัน (quarantine) pin ลบ route ที่ active อยู่ และบล็อกเวอร์ชันนั้นไม่ให้ถูกใช้เป็นเป้าหมาย rollback นโยบาย production อาจอนุญาตการแก้ไขเชิงบรรณาธิการได้ก็ต่อเมื่อผ่านการรีวิวใหม่ เพราะ description มีผลต่อการที่โมเดลเลือกใช้ tool metadata ที่ดูเหมือน “ไม่กระทบ” ก็สามารถเปลี่ยนพฤติกรรมของ agent ได้

### 5. สถานะของ Registry คือสถานะแบบ live

Registry API แนบ object `_meta` ระดับ response ไว้กับ server record แต่ละรายการ ฟิลด์ที่ Registry จัดการอยู่ภายใต้ `_meta["io.modelcontextprotocol.registry/official"]` ส่ง object `_meta` ของ response เข้า admission และอ่าน `_meta["io.modelcontextprotocol.registry/official"].status` ค่า `_meta.status` โดยตรงไม่ใช่รูปแบบ wire อย่างเป็นทางการ อย่าสับสน metadata ของ response กับ `_meta` ของ publication record เอง สถานะที่เป็นไปได้มีดังนี้:

- `active`: ถูกส่งกลับโดยค่าเริ่มต้น และมีสิทธิ์ผ่าน admission ในเครื่อง
- `deprecated`: ยังค้นพบได้พร้อมคำเตือน แต่ไม่ใช่ตัวเลือกอัตโนมัติที่ปลอดภัยอีกต่อไป
- `deleted`: ถูกซ่อนตามค่าเริ่มต้น ขณะที่ประวัติยังเข้าถึงได้ผ่านมุมมอง deleted หรือ incremental

ให้ sync สถานะหลังจาก admission ถ้า active version กลายเป็น deprecated หรือ deleted ให้กักกัน pin ของมันและหยุดส่งงานใหม่ไปยังมัน เก็บหลักฐานไว้ การลบออกจากรายการเริ่มต้นไม่ได้เป็นการอนุญาตให้ลบ audit trail ของคุณ

custom metadata ที่ผู้เผยแพร่ระบุเองจะอยู่ภายใต้ `_meta.io.modelcontextprotocol.registry/publisher-provided` ใน publication record เท่านั้น metadata ของ response ที่ Registry จัดการเป็นคนละส่วนกัน อย่าให้ผู้เผยแพร่ตั้งสถานะทางการของตัวเองได้

### 6. Rollback คือการคืนค่า route

publication ที่ไม่เปลี่ยนแปลงได้จะไม่ถูกแก้ไขระหว่าง rollback การ rollback จะเลือก pin ที่เคยผ่าน admission มาแล้วและยังมีสิทธิ์ในขณะนี้ แล้วเปลี่ยน route ที่ active

เป้าหมายที่ปลอดภัยต้องมีคุณสมบัติดังนี้:

1. มี admission record ที่เสร็จสมบูรณ์
2. ยังมีสถานะ Registry ที่ active ตามนโยบายของคุณ
3. ไม่ถูกกักกันโดยหลักฐานด้าน runtime หรือความปลอดภัย
4. ยัง resolve ไปยัง package ที่ pin ไว้และชุด live descriptor ได้
5. ผ่าน health check ปัจจุบัน

ตัวอย่างเน้นเงื่อนไขสามข้อแรก reconciler จริงควรดึง package ใหม่และตรวจ live endpoint อีกครั้งก่อนเปิดใช้งาน

### 7. เพิ่มข้อมูลลงใน admission ledger

admission database บอกว่าอะไรกำลัง active ส่วน ledger อธิบายว่าทำไม

แต่ละ entry ในตัวอย่างประกอบด้วย sequence, เวลา, event, server, version, outcome, reasons, evidence, hash ของ entry ก่อนหน้า และ hash ของตัวมันเอง การเปลี่ยน outcome ของ entry เก่าจะทำให้การตรวจสอบ entry นั้นและทุก link ที่ตามมาล้มเหลว

นี่คือการตรวจจับการแก้ไขได้ (tamper-evident) ไม่ใช่การกันการแก้ไขได้อย่างสมบูรณ์ ให้ anchor ค่า ledger head เป็นระยะไว้ใน trust domain แยกต่างหาก เช่น signed release metadata หรือ write-once storage จำกัดว่าใครสามารถ append ได้ และเก็บ authorization token, package credential, tool argument และข้อมูล endpoint ส่วนตัวออกจากหลักฐาน

## สร้างมันขึ้นมา (Build It)

controller ที่รันได้อยู่ใน `code/main.py` ใช้เฉพาะ Python standard library

เริ่มจากการสาธิตแบบจำกัดขอบเขต:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift
python3 code/main.py
npx tsx code/main.ts
```

การสาธิตทำงานห้าขั้นตอน:

1. Admit `1.0.0` ที่มี namespace, package provenance, protocol, capabilities และ tools ที่ตรงกัน
2. Admit `1.1.0` และทำให้มัน active
3. สังเกต delete tool ที่ไม่คาดคิดระหว่าง runtime
4. สังเกตว่าสถานะ Registry ของ `1.1.0` กลายเป็น `deprecated`
5. คืนค่า routing ไปยัง `1.0.0` pin ที่ยังผ่าน admission อยู่

รูปแบบผลลัพธ์ที่คาดหวัง:

```json
{
  "admitted": [true, true],
  "driftAllowed": false,
  "rollbackAllowed": true,
  "activeVersion": "1.0.0",
  "ledgerValid": true
}
```

อ่านการ implement ตามลำดับนี้:

1. `namespace_for_domain()` และ `namespace_matches()` กำหนดสิทธิ์การตั้งชื่อที่แน่นอน
2. `digest()` และ `normalized_tools()` สร้างหลักฐานที่กำหนดผลได้แน่นอน
3. `RegistryAdmissionController.admit()` เชื่อม publication, provenance, runtime และนโยบายเข้าด้วยกัน
4. `check_live()` เปรียบเทียบการสังเกตใหม่กับ pin
5. `observe_registry_status()` กักกัน version ที่สถานะ Registry เปลี่ยนไป
6. `rollback()` activate เฉพาะเป้าหมายที่เคยผ่าน admission และมีสิทธิ์แล้วเท่านั้น
7. `AdmissionLedger.verify()` ตรวจจับการเปลี่ยนแปลงในประวัติที่บันทึกไว้

## นำไปใช้งาน (Use It)

วาง controller ไว้ระหว่าง discovery กับ routing:

```text
Registry sync -> artifact verifier -> live discovery -> admission controller -> route table
                                               |                 |
                                               v                 v
                                          evidence store    admission ledger
```

ใช้ identity แยกกันสำหรับงานแต่ละอย่าง Registry sync worker ต้องมีสิทธิ์อ่าน metadata artifact verifier ต้องมีสิทธิ์ดึง package reconciler ของ route ต้องมีสิทธิ์ activate pin ที่ได้รับอนุมัติ ไม่มีตัวไหนที่ต้องถือ credential ทั้งหมด

ทำให้สถานะการ rollout ชัดเจน “Approved” หมายความว่าหลักฐานผ่านนโยบายแล้ว “Active” หมายความว่า route กำลังเลือกมันอยู่ “Quarantined” หมายความว่ามันไม่สามารถรับงานใหม่ได้ “Superseded” หมายความว่ามี version อื่นที่ผ่าน admission แล้วกำลัง active อยู่ อย่ายัดความหมายทั้งสี่นี้ไว้ในค่า Boolean เดียว

ให้รัน admission ก่อนเปิดเผย server ใน `tools/list` มิฉะนั้น client อาจค้นพบ tool ได้ในช่องว่างระหว่างการเผยแพร่กับการประเมินนโยบาย

## แล็บแบบโต้ตอบ (Interactive Lab)

คุณจะได้เห็นขอบเขตแต่ละอย่างล้มเหลวทีละจุด

### แล็บ A: namespace collision

เปิด Python shell จากโฟลเดอร์โค้ด:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift/code
python3 -q
```

จากนั้นรัน:

```python
from main import namespace_matches
namespace_matches("com.example/inventory", "com.example")
namespace_matches("com.exampleevil/inventory", "com.example")
```

ผลลัพธ์แรกคือ `True` ส่วนผลลัพธ์ที่สองคือ `False` ให้แทนที่การเปรียบเทียบแบบตรงตัวด้วย `startswith` ในเครื่องของคุณ และสังเกตว่าทำไมชื่อที่สองจึงข้ามขอบเขตได้ คืนการเปรียบเทียบแบบตรงตัวก่อนไปต่อ

### แล็บ B: descriptor drift

```python
from main import *
times = iter(f"2026-08-21T12:00:{n:02d}+00:00" for n in range(10))
c = RegistryAdmissionController(clock=lambda: next(times))
meta = {OFFICIAL_META_KEY: {"status": "active"}}
c.admit(sample_record("1.0.0"), meta, "com.example", evidence_for("1.0.0"), sample_live("1.0.0"))
c.check_live("com.example/inventory", "1.0.0", sample_live("1.0.0", True))
```

ตรวจสอบเหตุผลและสถานะของ route package และ Registry record ไม่ได้เปลี่ยนแปลง แต่ผิวของ tool ที่ runtime เปลี่ยนไป controller จึงกักกันและปิดการใช้งาน pin นี่คือเหตุผลที่การควบคุม supply chain ต้องดำเนินต่อไปหลังการติดตั้ง

### แล็บ C: สถานะและ rollback

admit `1.1.0` ทำเครื่องหมายว่า deprecated แล้วลองใช้เป้าหมาย rollback ทั้งสองตัว:

```python
c.admit(sample_record("1.1.0"), meta, "com.example", evidence_for("1.1.0"), sample_live("1.1.0"))
c.observe_registry_status("com.example/inventory", "1.1.0", "deprecated")
c.rollback("com.example/inventory", "1.1.0", "unsafe retry")
c.rollback("com.example/inventory", "1.0.0", "restore known release")
c.ledger.verify()
```

เป้าหมายที่ถูกกักกันจะถูกปฏิเสธ ส่วน pin ที่ active ก่อนหน้านั้นจะถูกยอมรับ และ ledger ยังคงถูกต้อง
## ห้องแล็บฝึกปฏิบัติ (Practice Lab)

ขยาย controller ด้วยด่านอนุมัติสองคน

ข้อกำหนด:

- จัดเก็บการอนุมัติเป็น evidence reference ที่มีลายเซ็น ไม่ใช่ชื่อที่แก้ไขได้ใน pin
- กำหนดให้ toolset ที่มี tool ซึ่งมี `destructiveHint: true` ต้องมีตัวตนของผู้รีวิวที่ต่างกันสองคน
- ปฏิเสธตัวตนของผู้รีวิวที่ซ้ำกัน
- เก็บความพยายาม admission เดิมไว้ใน ledger เมื่อการอนุมัติยังไม่ครบ
- เขียนเทสต์สำหรับกรณีไม่มีการอนุมัติ มีหนึ่งการอนุมัติ การอนุมัติซ้ำ และการอนุมัติที่แตกต่างกันสองรายการ
- ห้ามบันทึกลายเซ็น credential หรือ argument ของ tool ที่เป็นข้อมูลส่วนตัวทั้งหมดลงใน log

ความสำเร็จหมายถึง tool ที่ทำลายข้อมูลจะเปิดใช้งานไม่ได้ จนกว่าตัวตนทั้งสองจะอนุมัติ digest ของ record, package และ toolset ที่ตรงกันทุกตัว

## สิ่งที่ส่งมอบ (Shipped Artifact)

บทเรียนนี้ส่งมอบ `outputs/skill-mcp-registry-admission.md` ใช้เป็น runbook แบบแบนราบที่นำกลับมาใช้ซ้ำได้ เมื่อรีวิว Registry เวอร์ชันใหม่หรือสืบสวน drift มันกำหนด input, กฎการปฏิเสธ, evidence bundle, การปรับสถานะให้ตรงกัน และหลักฐานการ rollback โดยไม่ขึ้นกับชื่อ class ตัวอย่าง

## ตรวจสอบผลลัพธ์ (Verify It)

รันการสาธิตและชุดเทสต์แบบ deterministic:

```bash
cd phases/13-tools-and-protocols/30-mcp-registry-supply-chain-and-drift
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

การตรวจสอบควรพิสูจน์ได้ว่า:

- ขอบเขต namespace ที่ตรงทุกตัวอักษรปฏิเสธ prefix ที่หน้าตาคล้ายกัน
- มีเพียงสถานะ Registry ที่เป็นทางการภายใต้ namespace เท่านั้นที่ทำให้เวอร์ชันมีสิทธิ์ได้
- package และหลักฐานระยะไกลที่ยังไม่ได้ตรวจสอบหรือไม่ตรงกันจะถูกปฏิเสธ
- metadata ของผู้เผยแพร่ไม่สามารถแอบอ้างเป็น metadata ที่ Registry จัดการได้
- การเรียงลำดับ tool ถูก normalize โดยไม่ซ่อนการเปลี่ยนแปลงของ descriptor
- โครงสร้าง package และ tool ที่ผิดรูปแบบถูกปฏิเสธอย่างปลอดภัย
- `serverInfo` ยังคงใช้เพื่อการวินิจฉัยเท่านั้น และไม่เคยให้สิทธิ์ admission
- descriptor drift ต้องถูก quarantine, ปิดใช้งาน และบล็อกการ rollback กลับไปยัง pin
- การเปลี่ยนสถานะต้อง quarantine pin ที่กำลังใช้งาน
- การ rollback ต้องไม่เลือกเวอร์ชันที่ถูก quarantine หรือไม่รู้จัก
- การแก้ไข ledger ต้องถูกตรวจพบ

## รูปแบบความล้มเหลวเมื่อใช้งานจริง (Production Failure Modes)

| ความล้มเหลว | สาเหตุ | การตอบสนองที่ต้องมี |
|---|---|---|
| ชื่อดูถูกต้องแต่ namespace ยังไม่เคยถูกยืนยันตัวตน | Policy เชื่อข้อความใน record | ปฏิเสธจนกว่า trusted namespace verifier จะให้ prefix ที่ตรงทุกตัวอักษร |
| พิกัด package เดิมให้ bytes ใหม่ | upstream ที่แก้ไขได้ หรือ distribution ที่ถูกเจาะ | หยุดการ activate, เก็บ digest ทั้งสองไว้, ตรวจสอบที่ขอบเขตการ fetch |
| “Latest” เปลี่ยนโดยไม่ผ่านการรีวิว | การเลือกแบบ floating หลุดออกจาก pin | resolve เฉพาะเวอร์ชันและ digest ที่ admit แล้วอย่างตรงตัวเท่านั้น |
| tool ใหม่ปรากฏหลังการอนุมัติ | runtime drift หรือการ deploy คนละชุด | quarantine route และเก็บ observation ของ descriptor ใหม่ |
| เวอร์ชันที่ deprecated ยังคง active | การ sync สถานะขาดหายหรือล่าช้า | ปรับสถานะให้ตรงกันตามตารางเวลา และก่อนการ activate |
| record ที่ถูกลบหายไปจาก default sync | client ขอเฉพาะ record ที่ active | ใช้การ reconcile แบบ incremental หรือรับรู้การลบ และเก็บประวัติในเครื่องไว้ |
| เป้าหมาย rollback ไม่เคยถูก admit | route control และสถานะการอนุมัติไม่เชื่อมกัน | ปฏิเสธการ rollback และรัน admission ใหม่สำหรับเป้าหมาย |
| ledger ตรวจสอบผ่านในเครื่องหลังผู้โจมตีเขียนทุก entry ใหม่ | hash chain ไม่มี external anchor | เผยแพร่ signed ledger head ไปยัง trust domain แยกต่างหาก |
| หลักฐานมี bearer token หรือ argument ของ tool | การ log คัดลอก request ทั้งก้อน | redact ตอนเก็บข้อมูล และเก็บเฉพาะหลักฐานขั้นต่ำที่จำเป็น |

## กฎการปฏิบัติงาน (Operational Rule)

การเผยแพร่ตอบคำถามว่า “ตัวตนนี้มีสิทธิ์เผยแพร่ชื่อนี้หรือไม่?” ส่วน admission ตอบคำถามว่า “เราจะรัน artifact ตัวนี้และเปิดเผยพฤติกรรมตัวนี้หรือไม่?” แยกการตัดสินใจสองอย่างนี้ออกจากกัน pin ทุกการเชื่อมต่อ และให้การ rollback เลือกจากหลักฐาน ไม่ใช่จากความจำ

## อ่านเพิ่มเติม (Further Reading)

- [ข้อกำหนด server.json ของ Registry อย่างเป็นทางการ](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md)
- [สัญญา OpenAPI ของ Registry อย่างเป็นทางการ](https://registry.modelcontextprotocol.io/openapi.yaml)
- [การค้นหา server ของ MCP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
