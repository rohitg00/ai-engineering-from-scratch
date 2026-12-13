# Voice Agents: Pipecat และ LiveKit (Voice Agents: Pipecat and LiveKit)

> Voice agent เป็นหมวดการใช้งานจริงระดับหลักในปี 2026 Pipecat ให้ pipeline แบบ frame-based ด้วย Python (VAD → STT → LLM → TTS → transport) ส่วน LiveKit Agents เชื่อม AI model เข้ากับผู้ใช้ผ่าน WebRTC เป้าหมาย latency ในการใช้งานจริงอยู่ที่ 450–600ms end-to-end สำหรับ stack ระดับพรีเมียม

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop), Phase 14 · 12 (Workflow Patterns)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย pipeline แบบ frame-based ของ Pipecat: DOWNSTREAM (จาก source ไปยัง sink) และ UPSTREAM (control)
- ระบุขั้นตอนมาตรฐานของ voice pipeline และ transport ที่ Pipecat รองรับ
- อธิบาย voice agent class สองประเภทของ LiveKit Agents (MultimodalAgent, VoicePipelineAgent) และว่าแต่ละประเภทเหมาะกับกรณีใด
- สรุปความคาดหวังเรื่อง latency ในการใช้งานจริงปี 2026 และ latency เหล่านั้นมีผลต่อการเลือกสถาปัตยกรรมอย่างไร

## ปัญหา (The Problem)

Voice agent ไม่ใช่ text loop ที่แปะ TTS เข้าไป งบ latency เข้มงวดมาก (~600ms) audio บางส่วนเป็นค่าเริ่มต้น turn detection คือ model และ transport มีตั้งแต่ telephony SIP ไปจนถึง WebRTC คุณจะเลือกเขียน frame-based pipeline (Pipecat) หรือพึ่งพา platform (LiveKit) ก็ได้

## แนวคิด (The Concept)

### Pipecat (pipecat-ai/pipecat)

- framework สำหรับ pipeline แบบ frame-based ด้วย Python
- chain แบบ `Frame` → `FrameProcessor`
- สองทิศทางของการไหลข้อมูล:
  - **DOWNSTREAM** — จาก source ไปยัง sink (audio เข้า, TTS ออก)
  - **UPSTREAM** — feedback และ control (การยกเลิก, metrics, barge-in)
- `PipelineTask` จัดการ lifecycle ด้วย event (`on_pipeline_started`, `on_pipeline_finished`, `on_idle_timeout`) และ observer สำหรับ metrics/tracing/RTVI

pipeline ทั่วไปหน้าตาแบบนี้:

```
VAD (Silero) → STT → LLM (context alternates user/assistant) → TTS → transport
```

Transport ที่รองรับ: Daily, LiveKit, SmallWebRTCTransport, FastAPI WebSocket, WhatsApp

Pipecat Flows เพิ่มการสนทนาที่มีโครงสร้าง (state machine) Pipecat Cloud คือ runtime แบบ managed

### LiveKit Agents (livekit/agents)

- เชื่อม AI model เข้ากับผู้ใช้ผ่าน WebRTC
- แนวคิดหลัก: `Agent`, `AgentSession`, `entrypoint`, `AgentServer`
- voice agent class สองประเภท:
  - **MultimodalAgent** — audio ตรงผ่าน OpenAI Realtime หรือเทียบเท่า
  - **VoicePipelineAgent** — cascade ของ STT → LLM → TTS ให้การควบคุมในระดับข้อความ
- Semantic turn detection ผ่าน transformer model
- รองรับ MCP มาในตัว
- Telephony ผ่าน SIP
- มากกว่า 50 model โดยไม่ต้องใช้ API key ผ่าน LiveKit Inference และอีกมากกว่า 200 ผ่าน plugin

### แพลตฟอร์มเชิงพาณิชย์

Vapi (~450–600ms บน stack ระดับพรีเมียมที่ปรับแต่งแล้ว) และ Retell (~600ms end-to-end จากการทดสอบ 180 call) สร้างต่อยอดจากสองตัวนี้ เลือก platform เมื่อคุณต้องการ voice stack แบบ managed โดยไม่มีทีม WebRTC

### รูปแบบนี้พลาดตรงไหน

- **ไม่จัดการ barge-in** ผู้ใช้พูดแทรก แต่ agent ยังพูดต่อ ต้องใช้ UPSTREAM cancel frame ใน Pipecat และกลไกที่เทียบเท่าใน LiveKit
- **ไม่สนใจค่า confidence ของ STT** transcript ที่ confidence ต่ำถูกส่งเข้า LLM ราวกับเป็นความจริงแท้ ควรกรองตาม confidence หรือขอให้ยืนยัน
- **TTS ถูกตัดกลางประโยค** เมื่อ pipeline ยกเลิกกลางคำพูด TTS ต้องรับรู้เรื่องนี้หรือตัด audio ให้ถูกต้อง
- **ไม่สนใจงบ latency** แต่ละ component เพิ่ม 50–200ms รวมค่าของ chain ทั้งหมดก่อนส่งงานขึ้นใช้งานจริง

### latency ทั่วไปปี 2026

- VAD: 20–60ms
- STT บางส่วน: 100–250ms
- LLM token แรก: 150–400ms
- TTS audio แรก: 100–200ms
- Transport RTT: 30–80ms

end-to-end 450–600ms ถือว่าอยู่ในระดับพรีเมียม 800–1200ms พบได้ทั่วไป ค่าใดที่เกิน 1500ms จะรู้สึกว่าระบบเสีย

```figure
voice-pipeline
```

## ลงมือสร้าง (Build It)

`code/main.py` คือ pipeline แบบ frame-based สำหรับทดลองเล่น ที่มี:

- ชนิด `Frame` (audio, transcript, text, tts_audio, control)
- interface `Processor` ที่ทำงานร่วมกับ `process(frame)`
- pipeline ห้าขั้นตอน (VAD → STT → LLM → TTS → transport) ที่เขียนเป็น processor แบบกำหนดสคริปต์ไว้ล่วงหน้า
- UPSTREAM cancel frame สำหรับสาธิต barge-in

รันด้วยคำสั่ง:

```
python3 code/main.py
npx tsx code/main.ts
```

trace จะแสดงการไหลปกติ และการยกเลิก barge-in ที่หยุด TTS กลางประโยค

## การนำไปใช้ (Use It)

- **Pipecat** สำหรับการควบคุมเต็มรูปแบบ — custom processor, Python เป็นหลัก, provider ที่เปลี่ยนได้
- **LiveKit Agents** สำหรับการ deploy ที่เน้น WebRTC และ telephony
- **Vapi / Retell** สำหรับ voice agent แบบ hosted โดยไม่ต้องมีทีม WebRTC
- **OpenAI Realtime / Gemini Live** สำหรับ audio เข้า/audio ออกโดยตรง (MultimodalAgent)

## ส่งขึ้นใช้งานจริง (Ship It)

`outputs/skill-voice-pipeline.md` สร้างโครงของ voice pipeline แบบ Pipecat ที่มี VAD + STT + LLM + TTS + transport พร้อมการจัดการ barge-in

## แบบฝึกหัด (Exercises)

1. เพิ่ม metrics observer ให้ toy pipeline ของคุณ นับจำนวน frame ต่อ stage ต่อวินาที latency สะสมอยู่ตรงไหน
2. เขียน confidence-gated STT: ถ้าต่ำกว่า threshold ให้ขอให้พูดซ้ำ "could you repeat that?"
3. เพิ่ม semantic turn detection: กฎง่ายๆ คือถ้า transcript ลงท้ายด้วย "?" ให้ถือว่าจบ turn
4. อ่านเอกสาร transport ของ Pipecat สลับ stdlib transport ไปใช้ config ของ SmallWebRTCTransport (stub)
5. วัด OpenAI Realtime เทียบกับ cascade STT+LLM+TTS ด้วย query เดียวกัน การควบคุมในระดับข้อความมี latency cost เท่าไร

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| Frame | "Event" | หน่วยข้อมูลที่มีชนิดใน pipeline (audio, transcript, text, control) |
| Processor | "Pipeline stage" | ตัวจัดการที่มี process(frame) |
| DOWNSTREAM | "Forward flow" | จาก source ไปยัง sink: audio เข้า, เสียงพูดออก |
| UPSTREAM | "Feedback flow" | Control: cancel, metrics, barge-in |
| VAD | "Voice activity detection" | ตรวจจับเมื่อผู้ใช้กำลังพูด |
| Semantic turn detection | "Smart end-of-turn" | การตัดสินใจโดย model ว่าผู้ใช้พูดจบแล้ว |
| MultimodalAgent | "Direct audio agent" | Audio เข้า, audio ออก ไม่มีข้อความคั่นกลาง |
| VoicePipelineAgent | "Cascade agent" | STT + LLM + TTS; การควบคุมในระดับข้อความ |

## อ่านเพิ่มเติม (Further Reading)

- [Pipecat docs](https://docs.pipecat.ai/getting-started/introduction) — pipeline แบบ frame-based, processor, transport
- [LiveKit Agents docs](https://docs.livekit.io/agents/) — WebRTC + องค์ประกอบพื้นฐานด้านเสียง
- [Vapi](https://vapi.ai/) — แพลตฟอร์ม voice แบบ managed
- [Retell AI](https://www.retellai.com/) — voice แบบ managed มีการวัด benchmark ของ latency
