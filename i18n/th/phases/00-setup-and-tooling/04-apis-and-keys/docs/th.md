# API และคีย์ (APIs & Keys)

> AI API ทุกตัวทำงานแบบเดียวกัน: ส่ง request ไป แล้วได้ response กลับมา รายละเอียดเปลี่ยนไป แต่รูปแบบไม่เปลี่ยน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~30 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เก็บ API key อย่างปลอดภัยด้วย environment variable และไฟล์ `.env`
- เรียก LLM API ทั้งผ่าน Anthropic Python SDK และผ่าน HTTP โดยตรง
- เปรียบเทียบรูปแบบ request/response ของ SDK กับ HTTP โดยตรงเพื่อใช้ debug
- ระบุและจัดการ error ที่พบบ่อยของ API รวมถึงการยืนยันตัวตนและ rate limit

## ปัญหา (The Problem)

ตั้งแต่ Phase 11 คุณจะเรียก LLM API (Anthropic, OpenAI, Google) และใน Phase 13-16 คุณจะสร้าง agent ที่เรียก API เหล่านี้ซ้ำเป็นลูป คุณต้องรู้ว่า API key ทำงานอย่างไร เก็บอย่างไรให้ปลอดภัย และเรียก API ครั้งแรกอย่างไร

## แนวคิด (The Concept)

```mermaid
sequenceDiagram
    participant C as Your Code
    participant S as API Server
    C->>S: HTTP Request (with API key)
    S->>C: HTTP Response (JSON)
```

การเรียก API ทุกครั้งประกอบด้วย:
1. endpoint (URL)
2. API key (การยืนยันตัวตน)
3. request body (สิ่งที่คุณต้องการ)
4. response body (สิ่งที่ได้กลับมา)

```figure
s0-secret-inject
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: เก็บ API key ให้ปลอดภัย

ห้ามใส่ API key ไว้ในโค้ด ให้ใช้ environment variable

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
export OPENAI_API_KEY="sk-..."
```

หรือใช้ไฟล์ `.env` (และเพิ่มไฟล์นี้ลงใน `.gitignore`):

```
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
```

### ขั้นที่ 2: เรียก API ครั้งแรก (Python)

```python
import os

import anthropic

client = anthropic.Anthropic()

MODEL = os.environ.get("LLM_MODEL", "claude-sonnet-5")

response = client.messages.create(
    model=MODEL,
    max_tokens=256,
    messages=[{"role": "user", "content": "What is a neural network in one sentence?"}]
)

print(response.content[0].text)
```

`LLM_MODEL` ใช้เลือก model id ของ Anthropic โดยค่าเริ่มต้นคือ alias ของ Sonnet แบบไม่ระบุวันที่ ผู้ให้บริการอื่น (OpenAI, Google และอื่น ๆ) ใช้รูปแบบเดียวกันคือคีย์คู่กับ model id แต่แต่ละเจ้ามี SDK, endpoint และ schema ของ request/response เป็นของตัวเอง

### ขั้นที่ 3: เรียก API ครั้งแรก (TypeScript)

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const MODEL = process.env.LLM_MODEL ?? "claude-sonnet-5";

const response = await client.messages.create({
  model: MODEL,
  max_tokens: 256,
  messages: [{ role: "user", content: "What is a neural network in one sentence?" }],
});

console.log(response.content[0].text);
```

### ขั้นที่ 4: HTTP โดยตรง (ไม่ใช้ SDK)

```python
import os
import urllib.request
import json

url = "https://api.anthropic.com/v1/messages"
headers = {
    "Content-Type": "application/json",
    "x-api-key": os.environ["ANTHROPIC_API_KEY"],
    "anthropic-version": "2023-06-01",
}
body = json.dumps({
    "model": os.environ.get("LLM_MODEL", "claude-sonnet-5"),
    "max_tokens": 256,
    "messages": [{"role": "user", "content": "What is a neural network in one sentence?"}],
}).encode()

req = urllib.request.Request(url, data=body, headers=headers, method="POST")
with urllib.request.urlopen(req) as resp:
    result = json.loads(resp.read())
    print(result["content"][0]["text"])
```

นี่คือสิ่งที่ SDK ทำอยู่เบื้องหลัง การเข้าใจการเรียกผ่าน HTTP โดยตรงช่วยได้มากเวลา debug

## นำไปใช้ (Use It)

สำหรับหลักสูตรนี้:

| API | ต้องใช้เมื่อ | ฟรี |
|-----|-----------------|-----------|
| Anthropic (Claude) | Phase 11-16 (agent, tool) | เครดิต $5 เมื่อสมัคร |
| OpenAI | Phase 11 (เปรียบเทียบ) | เครดิต $5 เมื่อสมัคร |
| Hugging Face | Phase 4-10 (โมเดล, dataset) | ฟรี |

ตอนนี้ยังไม่ต้องมีครบทุกตัว ค่อยตั้งค่าเมื่อบทเรียนต้องใช้

## ส่งมอบ (Ship It)

บทเรียนนี้ได้:
- `outputs/prompt-api-troubleshooter.md` - วินิจฉัย error ของ API ที่พบบ่อย

## แบบฝึกหัด (Exercises)

1. ขอ API key ของ Anthropic แล้วเรียก API ครั้งแรก
2. ลองแบบ HTTP โดยตรง แล้วเปรียบเทียบรูปแบบ response กับแบบ SDK
3. จงใจใช้ API key ที่ผิด แล้วอ่านข้อความ error

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** สร้างคีย์ใน Anthropic Console ใส่ไว้ใน `ANTHROPIC_API_KEY` ตามที่บทเรียนแสดง แล้วรัน `code/first_api_call.py` ถือว่าสำเร็จเมื่อสคริปต์พิมพ์คำตอบของโมเดลออกมาโดยไม่มี error

**แบบฝึกหัดที่ 2.** ทั้งสองฟังก์ชันใน `code/first_api_call.py` พิมพ์แค่ข้อความและจำนวน token ให้เพิ่ม `print(response)` ใน `call_with_sdk()` และ `print(result)` ใน `call_raw_http()` แล้วรันสคริปต์เพื่อดู response เต็มทั้งสองแบบ เปรียบเทียบชื่อ field: JSON ดิบมี field `content`, `usage` และ `stop_reason` แบบเดียวกับที่ SDK แปลงเป็น attribute ของ object

**แบบฝึกหัดที่ 3.** ตั้ง `ANTHROPIC_API_KEY` เป็นค่าปลอมใน terminal เดียว แล้วรันสคริปต์อีกครั้ง หา HTTP status code และประเภทของ error ใน output การยืนยันตัวตนที่ล้มเหลวจะคืน status 401

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| API key | "รหัสผ่านของ API" | สตริงเฉพาะที่ระบุบัญชีของคุณและอนุญาตให้ส่ง request |
| Rate limit | "โดนบีบความเร็ว" | จำนวน request สูงสุดต่อนาที/ชั่วโมง เพื่อป้องกันการใช้ในทางที่ผิดและให้ทุกคนใช้ได้อย่างเป็นธรรม |
| Token | "คำหนึ่งคำ" (ในบริบทของ API) | หน่วยคิดเงิน: token ขาเข้าและขาออกนับและคิดเงินแยกกัน |
| Streaming | "คำตอบแบบเรียลไทม์" | การรับ response ทีละคำ แทนที่จะรอจนได้ response ทั้งหมด |
