# Capstone 03 — ผู้ช่วยเสียงแบบเรียลไทม์ (ASR → LLM → TTS) (Capstone 03 — Real-Time Voice Assistant (ASR to LLM to TTS))

> เอเจนต์เสียงที่ให้ความรู้สึกว่า "ใช้ได้จริง" ต้องมี latency ตั้งแต่ต้นจนจบต่ำกว่า 800ms รู้ว่าเมื่อไรที่คุณพูดจบ จัดการ barge-in ได้ และเรียก tool ได้โดยไม่ทำให้เสียงหยุดชะงัก Retell, Vapi, LiveKit Agents และ Pipecat ล้วนทำได้ถึงเกณฑ์นี้ในปี 2026 โดยใช้โครงสร้างเดียวกัน คือ ASR แบบ streaming, turn-detector, LLM แบบ streaming และ TTS แบบ streaming ทั้งหมดเชื่อมผ่าน WebRTC พร้อมงบประมาณ latency ที่เข้มงวดในทุกขั้นตอน สร้างระบบนี้ขึ้นมา วัด WER, MOS และอัตรา false-cutoff แล้วทดสอบภายใต้การสูญหายของแพ็กเกต

**Type:** Capstone
**Languages:** Python (agent + pipeline), TypeScript (web client, scheduler scaffold)
**Prerequisites:** Phase 6 (speech and audio), Phase 7 (transformers), Phase 11 (LLM engineering), Phase 13 (tools), Phase 14 (agents), Phase 17 (infrastructure)
**Phases ที่ใช้:** P6 · P7 · P11 · P13 · P14 · P17
**Time:** 30 hours

## ปัญหา (Problem)

เสียงเป็นหมวดหมู่ UX ของ AI ที่เปลี่ยนแปลงเร็วที่สุดในช่วงปี 2025-2026 เพดานทางเทคนิคลดลงทุกไตรมาส OpenAI Realtime API, Gemini 2.5 Live, Cartesia Sonic-2, ElevenLabs Flash v3, LiveKit Agents 1.0 และ Pipecat 0.0.70 ทำให้เสียงตอบกลับแรกออกมาภายใต้ 800ms ได้จริง แต่เกณฑ์ไม่ได้อยู่ที่ latency เพียงอย่างเดียว สิ่งที่สำคัญคือความรู้สึกในการโต้ตอบ คือไม่ตัดผู้ใช้พูดขึ้นมา ไม่ถูกตัดเสียงเอง กู้คืนได้เมื่อถูกขัดจังหวะกลางประโยค เรียก tool กลางบทสนทนาโดยไม่ทำให้เสียงหยุดชะงัก และทนต่อเครือข่ายมือถือที่สัญญาณไม่นิ่ง

การต่อ REST call สามครั้งเข้าด้วยกันไปไม่ถึงจุดนั้น สถาปัตยกรรมต้องเป็น pipeline แบบ streaming ตลอดทั้งระบบ เมื่อสร้างขึ้นมาแล้ว โหมดความล้มเหลวจะปรากฏชัดเจน เช่น VAD ที่ปรับมาสำหรับเสียงโทรศัพท์แล้วไปตรวจจับเสียงทีวีในพื้นหลัง, turn-detector ที่รอเครื่องหมายวรรคตอนซึ่งไม่มีวันมา, หรือ TTS ที่บัฟเฟอร์ 400ms ก่อนปล่อยเสียงออกมา Capstone นี้คือการแก้ปัญหาเหล่านี้ทีละอย่างภายใต้โหลดจริง แล้วเผยแพร่รายงาน latency และคุณภาพ

## แนวคิด (Concept)

pipeline มีห้าขั้นตอนแบบ streaming ได้แก่ **audio in** (WebRTC จากเบราว์เซอร์หรือ PSTN), **ASR** (partial transcript แบบ streaming จาก Deepgram Nova-3 หรือ faster-whisper), **turn detection** (VAD ร่วมกับโมเดล turn-detector ขนาดเล็กที่อ่าน partial transcript เพื่อหาสัญญาณว่าประโยคจบแล้ว), **LLM** (สตรีม token ทันทีเมื่อตัดสินว่า turn จบแล้ว), **TTS** (สตรีมเสียงออกภายในราว 200ms หลัง token แรกของ LLM)

มีประเด็นข้ามขั้นตอนสามอย่าง **Barge-in**: เมื่อผู้ใช้เริ่มพูดขณะที่เอเจนต์กำลังพูด TTS จะถูกยกเลิกและ ASR จะเริ่มรับเสียงทันที **Tool use**: การเรียกฟังก์ชันกลางบทสนทนา (สภาพอากาศ, ปฏิทิน) ต้องทำงานบน side channel โดยไม่ทำให้เสียงหยุด เอเจนต์จะเติม token การรับทราบล่วงหน้า ("รอสักครู่...") หาก latency เกิน 300ms **Backpressure**: เมื่อแพ็กเกต สูญหาย partial transcript จะถูกพักไว้, VAD จะยกระดับ threshold ของ speech gate และเอเจนต์จะหลีกเลี่ยงการพูดทับข้อความที่ยังไม่ได้รับการยืนยัน

เกณฑ์การวัดเป็นเชิงปริมาณ WER ต่ำกว่า 8% บน Hamming VAD benchmark ที่ SNR 15 dB, first-audio-out p50 ต่ำกว่า 800ms จาก 100 การโทรที่วัดผล, อัตรา false-cutoff ต่ำกว่า 3%, MOS สูงกว่า 4.2 สำหรับ TTS และรองรับ 50 การโทรพร้อมกันบน g5.xlarge เครื่องเดียว ตัวเลขเหล่านี้คือผลงานที่ต้องส่งมอบ

## สถาปัตยกรรม (Architecture)

```
browser / Twilio PSTN
        |
        v
   WebRTC / SIP edge
        |
        v
  LiveKit Agents 1.0  (or Pipecat 0.0.70)
        |
   +----+--------------+--------------+-----------------+
   |                   |              |                 |
   v                   v              v                 v
  ASR              VAD v5         turn-detector     side-channel
(Deepgram         (Silero)          (LiveKit)        tools
 Nova-3 /         speech-gate    completion score    (weather,
 Whisper-v3)      per 20ms        on partials        calendar)
   |                   |              |
   +--------+----------+--------------+
            v
        LLM (streaming)
     GPT-4o-realtime / Gemini 2.5 Flash /
     cascaded Claude Haiku 4.5
            |
            v
        TTS streaming
     Cartesia Sonic-2 / ElevenLabs Flash v3
            |
            v
     audio back to caller
            |
            v
   OpenTelemetry voice traces -> Langfuse
```

## Stack

- Transport: LiveKit Agents 1.0 (WebRTC) พร้อม Twilio PSTN gateway; Pipecat 0.0.70 เป็นเฟรมเวิร์กทางเลือก
- ASR: Deepgram Nova-3 (streaming, partial แรกภายใต้ 300ms) หรือ faster-whisper Whisper-v3-turbo แบบ self-hosted
- VAD: Silero VAD v5 ร่วมกับ LiveKit turn-detector (transformer ขนาดเล็กที่อ่าน partial transcript)
- LLM: OpenAI GPT-4o-realtime สำหรับการผสานรวมที่แน่นหนา, Gemini 2.5 Flash Live หรือ Claude Haiku 4.5 แบบ cascaded (streaming completions, เส้นทางเสียงแยกต่างหาก)
- TTS: Cartesia Sonic-2 (first-byte ต่ำที่สุด), ElevenLabs Flash v3 หรือ Orpheus แบบ open-source สำหรับ self-host
- Tools: FastMCP side-channel สำหรับสภาพอากาศ/ปฏิทิน/การจอง; เอเจนต์ส่ง filler ล่วงหน้าหาก tool ใช้เวลามากกว่า 300ms
- Observability: OpenTelemetry voice spans, Langfuse voice traces พร้อม audio replay
- Deployment: g5.xlarge เครื่องเดียว (VRAM 24GB) สำหรับ Whisper และ Orpheus แบบ self-hosted; hosted API สำหรับ latency ต่ำที่สุด

```figure
ce-voice-latency
```

## ลงมือสร้าง (Build It)

1. **WebRTC session** ตั้ง LiveKit room และ web client ที่สตรีมเสียงจากไมโครโฟน ฝั่งเซิร์ฟเวอร์ แนบ agent worker ที่เข้าร่วม room

2. **ASR streaming** ป้อนเฟรม PCM ขนาด 20ms เข้า Deepgram Nova-3 (หรือ faster-whisper บน GPU) สมัครรับ partial และ final transcript บันทึก latency ของแต่ละ partial

3. **VAD และ turn detector** รัน Silero VAD v5 บนสตรีมเฟรม เมื่อเกิดเหตุการณ์ speech-end ให้เรียก LiveKit turn-detector กับ partial transcript ล่าสุด จะยืนยัน "turn complete" ก็ต่อเมื่อ VAD ตรวจพบความเงียบ 500ms และ turn-detector ให้คะแนนความสมบูรณ์มากกว่า 0.6

4. **LLM stream** เมื่อ turn จบ ให้เริ่มเรียก LLM ด้วยบทสนทนาที่สะสมอยู่บวกกับ final transcript สตรีม token ออกมา เมื่อได้ token แรก ส่งต่อให้ TTS

5. **TTS stream** Cartesia Sonic-2 สตรีม audio chunk กลับมา chunk แรกต้องออกจากเซิร์ฟเวอร์ภายใน 200ms หลัง token แรกของ LLM ส่ง chunk เข้า LiveKit room และ client เล่นผ่าน jitter buffer ของ WebRTC

6. **Barge-in** เมื่อ VAD ตรวจพบเสียงผู้ใช้ใหม่ขณะที่ TTS กำลังเล่น ให้ยกเลิกสตรีม TTS ทันที ทิ้ง output ของ LLM ที่เหลือ และเปิด ASR ใหม่ เผยแพร่ `tts_canceled` span

7. **Tool side channel** ลงทะเบียนสภาพอากาศและปฏิทินเป็น function-calling tool เมื่อถูกเรียก ให้ยิง call พร้อมกัน หากยังไม่ตอบกลับภายใน 300ms ให้ LLM ส่ง "รอสักครู่ ขอเช็คให้" เป็น filler แล้วดำเนินต่อเมื่อ tool ส่งผลลัพธ์กลับมา

8. **Eval harness** บันทึก 100 การโทร คำนวณ WER (เทียบกับ transcript ที่แยกไว้), อัตรา false-cutoff (TTS ถูกยกเลิกขณะที่ผู้ใช้กำลังพูดอยู่กลางประโยค), first-audio-out p50, TTS MOS (ให้มนุษย์ประเมินหรือใช้ NISQA) และการทดสอบ jitter-loss (ทิ้งแพ็กเกต 3%)

9. **Load test** ยิง 50 การโทรพร้อมกันบน g5.xlarge เครื่องเดียว ด้วยผู้โทรจำลอง วัด first-audio-out p95 ที่ยั่งยืน

## การใช้งาน (Use It)

```
caller: "what is the weather in tokyo tomorrow"
[asr  ] partial @280ms: "what is the"
[asr  ] partial @540ms: "what is the weather"
[turn ] completion score 0.82 at @820ms; commit
[llm  ] tool call emitted @880ms
[tool ] weather.tokyo tomorrow -> 68/52 partly cloudy @940ms
[llm  ] first token @990ms
[tts  ] first audio-out @1040ms: "Tokyo tomorrow will be partly cloudy..."
turn latency: 1040ms user-stop -> audio-out
```

## ส่งมอบ (Ship It)

`outputs/skill-voice-agent.md` คือผลงานที่ต้องส่งมอบ เมื่อได้รับโดเมน (customer support, scheduling หรือ kiosk) ระบบจะตั้งค่า LiveKit agent พร้อม pipeline ASR/VAD/LLM/TTS ที่ปรับจนได้ตามเกณฑ์การวัด เกณฑ์การให้คะแนน:

| น้ำหนัก | เกณฑ์ | วิธีการวัด |
|:-:|---|---|
| 25 | End-to-end latency | p50 first-audio-out ต่ำกว่า 800ms จาก 100 การโทรที่บันทึกไว้ |
| 20 | คุณภาพการผลัดกันพูด | อัตรา false-cutoff ต่ำกว่า 3% บน Hamming VAD benchmark |
| 20 | ความถูกต้องของการใช้ tool | การเรียก tool กลางบทสนทนาที่ได้ข้อมูลถูกต้องโดยไม่ทำให้เสียงหยุดชะงัก |
| 20 | ความทนทานต่อการสูญหายของแพ็กเกต | WER และความเสถียรของการผลัดกันพูดเมื่อมีการทิ้งแพ็กเกต 3% |
| 15 | ความครบถ้วนของ eval harness | การวัดที่ทำซ้ำได้พร้อม config ที่เผยแพร่สาธารณะ |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. สลับจาก Deepgram Nova-3 ไปใช้ faster-whisper v3 turbo บน g5.xlarge วัดช่องว่างของ latency และ WER ระบุจุดที่การตัดสินใจระหว่าง CPU กับ GPU มีผลสำคัญ

2. เพิ่มนโยบายการจัดลำดับการขัดจังหวะ: เอเจนต์ควรทำอย่างไรเมื่อผู้ใช้ barge-in ระหว่าง tool call เปรียบเทียบสามนโยบาย (hard cancel, finish-tool-then-stop, queue next turn)

3. รัน adversarial turn-detector test: ให้ผู้ใช้หยุดพูดนานกลางประโยค ปรับ threshold ของความเงียบใน VAD และ threshold ของคะแนน turn-detector เพื่อให้อัตรา false-cutoff ต่ำที่สุดโดยไม่เกิน 900ms

4. ปรับใช้เอเจนต์เดียวกันบน PSTN ผ่าน Twilio เปรียบเทียบ first-audio-out ของ PSTN กับ WebRTC อธิบายความแตกต่างของ jitter buffer และ codec

5. เพิ่ม voice activity detection สำหรับภาษาที่ไม่ใช่อังกฤษ (ญี่ปุ่น, สเปน) วัดอัตรา false-trigger ของ Silero VAD v5 เทียบกับ fine-tune เฉพาะภาษา

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|------------------------|
| Turn detection | "End of utterance" | classifier ที่รับความเงียบจาก VAD และ partial transcript แล้วตัดสินว่าผู้ใช้พูดจบแล้ว |
| Barge-in | "Interruption handling" | การยกเลิก TTS กลางการเล่นเมื่อ VAD ตรวจพบเสียงผู้ใช้ใหม่ |
| First-audio-out | "Latency" | เวลาตั้งแต่ผู้ใช้หยุดพูดจนถึง audio packet แรกที่ออกจากเซิร์ฟเวอร์ |
| VAD | "Speech gate" | โมเดลที่จัดประเภทเฟรมเสียงว่าเป็นเสียงพูดหรือความเงียบ; Silero VAD v5 เป็นค่าเริ่มต้นปี 2026 |
| Jitter buffer | "Audio smoothing" | บัฟเฟอร์ฝั่ง client ที่พักแพ็กเกตไว้ชั่วครู่เพื่อรองรับความแปรปรวนของเครือข่าย |
| Filler | "Acknowledgment token" | วลีสั้นที่เอเจนต์ส่งออกเพื่อหลีกเลี่ยงความเงียบเมื่อ tool ทำงานช้า |
| MOS | "Mean opinion score" | คะแนนคุณภาพเสียงพูดตามการรับรู้ของมนุษย์; NISQA คือตัววัดอัตโนมัติที่ใช้แทน |

## อ่านเพิ่มเติม (Further Reading)

- [LiveKit Agents 1.0](https://github.com/livekit/agents) — เฟรมเวิร์ก WebRTC agent อ้างอิง
- [Pipecat](https://github.com/pipecat-ai/pipecat) — เฟรมเวิร์ก streaming agent ที่เน้น Python เป็นทางเลือก
- [OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime) — เอกสารอ้างอิงสำหรับโมเดลเสียงแบบผสานรวม
- [Deepgram Nova-3 documentation](https://developers.deepgram.com/docs) — เอกสารอ้างอิง streaming ASR
- [Silero VAD v5](https://github.com/snakers4/silero-vad) — โมเดลอ้างอิง VAD
- [Cartesia Sonic-2](https://docs.cartesia.ai) — เอกสารอ้างอิง TTS latency ต่ำ
- [Retell AI architecture](https://docs.retellai.com) — สถาปัตยกรรม voice agent ใช้งานจริง
- [Vapi.ai production stack](https://docs.vapi.ai) — เอกสารอ้างอิงทางเลือกสำหรับการใช้งานจริง
