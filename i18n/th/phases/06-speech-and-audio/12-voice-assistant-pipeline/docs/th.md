# สร้าง Voice Assistant Pipeline — โปรเจกต์ Capstone ของ Phase 6 (Build a Voice Assistant Pipeline — The Phase 6 Capstone)

> รวมทุกอย่างจากบทเรียน 01-11 เข้าด้วยกัน สร้าง voice assistant ที่ฟัง คิด และพูดตอบกลับได้ ในปี 2026 นี่เป็นปัญหาทางวิศวกรรมที่แก้ได้แล้ว ไม่ใช่ปัญหางานวิจัย แต่รายละเอียดของการเชื่อมต่อระบบคือสิ่งที่ตัดสินว่าจะปล่อยใช้งานจริงได้หรือไม่

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 04, 05, 06, 07, 11; Phase 11 · 09 (Function Calling); Phase 14 · 01 (Agent Loop)
**Time:** ~120 minutes

## โจทย์ (The Problem)

สร้าง assistant แบบ end-to-end:

1. รับเสียงจากไมโครโฟน (16 kHz mono)
2. ตรวจจับจุดเริ่มและจุดจบของเสียงพูดของผู้ใช้
3. แปลงเสียงเป็นข้อความแบบ streaming
4. ส่งข้อความที่ถอดได้ให้ LLM ที่เรียก tool ได้ (timer, weather, calendar)
5. ส่งข้อความที่ LLM สร้างแบบ streaming ไปยัง TTS
6. เล่นเสียงกลับให้ผู้ใช้ฟัง
7. หยุดทันทีถ้าผู้ใช้พูดแทรกระหว่างที่ assistant กำลังตอบ

เป้าหมายด้าน latency: เสียง TTS ไบต์แรกต้องออกภายใน 800 ms นับจากที่ผู้ใช้พูดจบ บนแล็ปท็อปที่ใช้ CPU เป้าหมายด้านคุณภาพ: ไม่พลาดคำ, ไม่มี subtitle ที่หลอนขึ้นตอนเงียบ, ไม่มีการรั่วของ voice cloning, และ prompt injection ต้องไม่สำเร็จ

## แนวคิด (The Concept)

![Voice assistant pipeline: mic → VAD → STT → LLM+tools → TTS → speaker](../assets/voice-assistant.svg)

### ส่วนประกอบทั้งเจ็ด

1. **การรับเสียง (Audio capture)** ไมค์ → 16 kHz mono → แบ่งเป็นชิ้นละ 20 ms มักใช้ `sounddevice` ใน Python หรือ AudioUnit/ALSA/WASAPI แบบ native ใน production
2. **VAD (บทเรียน 11)** Silero VAD ที่ threshold 0.5, ความยาวเสียงพูดขั้นต่ำ 250 ms, silence hang-over 500 ms ใช้ส่งสัญญาณ "เริ่ม" และ "จบ"
3. **STT แบบ streaming (บทเรียน 4-5)** Whisper-streaming, Parakeet-TDT หรือ Deepgram Nova-3 (API) ให้ทั้ง partial และ final transcript
4. **LLM ที่เรียก tool ได้** GPT-4o / Claude 3.5 / Gemini 2.5 Flash ใช้ JSON schema สำหรับ tool และ stream token ออกมา
5. **TTS แบบ streaming (บทเรียน 7)** Kokoro-82M (open ที่เร็วที่สุด) หรือ Cartesia Sonic (commercial) เริ่ม TTS หลังจาก LLM ได้ 20 token
6. **การเล่นเสียง (Playback)** ส่งเสียงออกลำโพง และ encode เป็น opus สำหรับเครือข่ายที่แบนด์วิดธ์ต่ำ
7. **ตัวจัดการการพูดแทรก (Interruption handler)** ถ้า VAD ทำงานระหว่างที่เสียง TTS กำลังเล่น ให้หยุดการเล่น ยกเลิก LLM และเริ่ม STT ใหม่

### ความล้มเหลวสามแบบที่คุณจะเจอแน่นอน

1. **คำแรกถูกตัด** VAD เริ่มช้าไปนิดหนึ่ง คำว่า "hey" ของผู้ใช้จึงหายไป ให้ตั้ง threshold ตอนเริ่มที่ 0.3 ไม่ใช่ 0.5
2. **สับสนตอนพูดแทรกระหว่างตอบ** LLM ยังสร้างคำตอบต่อหลังผู้ใช้พูดแทรก ทำให้ assistant พูดทับผู้ใช้ ต้องเชื่อม VAD → ยกเลิก LLM
3. **หลอนตอนเงียบ** Whisper จะพ่นข้อความ "Thanks for watching" ออกมาในเฟรมเงียบช่วงอุ่นเครื่อง ต้องใช้ VAD gate ทุกครั้ง

### stack อ้างอิงสำหรับ production ปี 2026

| Stack | Latency | License | หมายเหตุ |
|-------|---------|---------|-------|
| LiveKit + Deepgram + GPT-4o + Cartesia | 350-500 ms | commercial API | ค่าเริ่มต้นของอุตสาหกรรมในปี 2026 |
| Pipecat + Whisper-streaming + GPT-4o + Kokoro | 500-800 ms | ส่วนใหญ่เป็น open | ทำเองได้ง่าย |
| Moshi (full-duplex) | 200-300 ms | CC-BY 4.0 | โมเดลเดียว; สถาปัตยกรรมต่างออกไป ดูบทเรียน 15 |
| Vapi / Retell (managed) | 300-500 ms | commercial | เปิดใช้งานได้เร็วที่สุด; ปรับแต่งได้จำกัด |
| Whisper.cpp + llama.cpp + Kokoro-ONNX | offline | open | ความเป็นส่วนตัว / edge |

```figure
v4-voice-latency
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: การรับเสียงจากไมค์พร้อมการแบ่งชิ้น (pseudocode)

```python
import sounddevice as sd

def mic_stream(chunk_ms=20, sr=16000):
    q = queue.Queue()
    def cb(indata, frames, time, status):
        q.put(indata.copy().flatten())
    with sd.InputStream(channels=1, samplerate=sr, blocksize=int(sr * chunk_ms/1000), callback=cb):
        while True:
            yield q.get()
```

### ขั้นที่ 2: การเก็บ turn ที่ควบคุมด้วย VAD

```python
def capture_turn(stream, vad, pre_roll_ms=300, silence_ms=500):
    buf, pre, triggered = [], collections.deque(maxlen=pre_roll_ms // 20), False
    silent = 0
    for chunk in stream:
        pre.append(chunk)
        if vad(chunk):
            if not triggered:
                buf = list(pre)
                triggered = True
            buf.append(chunk)
            silent = 0
        elif triggered:
            silent += 20
            buf.append(chunk)
            if silent >= silence_ms:
                return b"".join(buf)
```

### ขั้นที่ 3: STT → LLM → TTS แบบ streaming

```python
async def turn(audio_bytes):
    transcript = await stt.transcribe(audio_bytes)
    async for token in llm.stream(transcript):
        async for audio in tts.stream(token):
            await speaker.play(audio)
```

### ขั้นที่ 4: การเรียก tool ภายใน loop ของ LLM

```python
tools = [
    {"name": "get_weather", "parameters": {"location": "string"}},
    {"name": "set_timer", "parameters": {"seconds": "int"}},
]

async for chunk in llm.stream(user_text, tools=tools):
    if chunk.type == "tool_call":
        result = dispatch(chunk.name, chunk.args)
        continue_streaming(result)
    if chunk.type == "text":
        await tts.stream(chunk.text)
```

### ขั้นที่ 5: การจัดการการพูดแทรก

```python
tts_task = asyncio.create_task(tts_loop())
while True:
    chunk = await mic.get()
    if vad(chunk):
        tts_task.cancel()
        await speaker.stop()
        await new_turn()
        break
```

## การใช้งาน (Use It)

ดู `code/main.py` สำหรับ simulation ที่รันได้จริง ซึ่งเชื่อมทั้งเจ็ดส่วนประกอบด้วยโมเดล stub เพื่อให้เห็นโครงสร้างของ pipeline แม้ไม่มีฮาร์ดแวร์ สำหรับการใช้งานจริง ให้แทนที่ stub ด้วย:

- `silero-vad` (`pip install silero-vad`)
- `deepgram-sdk` หรือ `openai-whisper`
- `openai` (`gpt-4o`) หรือ `anthropic`
- `kokoro` หรือ `cartesia`
- `sounddevice` สำหรับ I/O

## ข้อควรระวัง (Pitfalls)

- **เก็บ PII ไว้ตลอดไป** เสียงของทั้ง turn ถือเป็น PII ในเขตอำนาจส่วนใหญ่ ให้เก็บไม่เกิน 30 วัน และเข้ารหัสตอนจัดเก็บ
- **ไม่มี barge-in** ผู้ใช้จะพูดแทรกแน่นอน assistant ต้องหยุดพูดทันที
- **TTS ที่บล็อก** TTS แบบ synchronous จะบล็อก event loop ให้ใช้ async หรือ thread แยก
- **ไม่มีการจัดการ error ของ tool call** tool ล้มเหลวได้เสมอ LLM ต้องได้รับ error กลับไปและลองใหม่หนึ่งครั้ง จากนั้นค่อยลดระดับการทำงานลงอย่างสง่างาม
- **ตัวกรองการหลอนเข้มเกินไป** ถ้ากรองมากเกินไป assistant จะตอบซ้ำว่า "I can't help with that." ถ้ากรองน้อยเกินไป มันจะพูดอะไรก็ได้ ให้ปรับค่าด้วย held-out set
- **ไม่มีตัวเลือก wake word** การฟังตลอดเวลาเป็นความเสี่ยงด้านความเป็นส่วนตัว ให้เพิ่ม wake-word gate (Porcupine หรือ openWakeWord)

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-voice-assistant-architect.md` เมื่อกำหนดงบประมาณ ขนาด ภาษา และข้อจำกัดด้านการปฏิบัติตามกฎระเบียบแล้ว ให้สร้าง spec ของ stack ทั้งหมด

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` โปรแกรมนี้จำลอง turn เต็มหนึ่งรอบแบบ end-to-end ด้วยโมดูล stub และพิมพ์ latency ของแต่ละขั้น
2. **ปานกลาง** แทนที่ STT stub ด้วยโมเดล Whisper จริงบน `.wav` ที่บันทึกไว้ล่วงหน้า วัด WER และ latency แบบ end-to-end
3. **ยาก** เพิ่มการเรียก tool: เขียน `get_weather` (API ใดก็ได้) และ `set_timer` ให้ LLM ส่งคำขอผ่าน tool เหล่านี้ แล้วตรวจสอบว่าเมื่อผู้ใช้พูดว่า "set a 5 minute timer" function ที่ถูกต้องทำงาน และคำตอบที่พูดออกมายืนยันการทำงานนั้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Turn | รอบการสนทนาของผู้ใช้และ assistant | เสียงพูดของผู้ใช้หนึ่งช่วงที่ VAD กำหนดขอบเขต + การตอบของ LLM-TTS หนึ่งครั้ง |
| Barge-in | การพูดแทรก | ผู้ใช้พูดขณะที่ assistant กำลังพูด และ assistant หยุดพูด |
| Wake word | "Hey assistant" | ตัวตรวจจับคำสำคัญสั้นๆ เช่น Porcupine, Snowboy, openWakeWord |
| End-pointing | การกำหนดจุดจบของ turn | การตัดสินใจด้วย VAD และความเงียบขั้นต่ำว่าผู้ใช้พูดจบแล้ว |
| Pre-roll | บัฟเฟอร์ก่อนเริ่มพูด | เก็บเสียง 200-400 ms ก่อนที่ VAD จะทำงาน เพื่อป้องกันคำแรกถูกตัด |
| Tool call | การเรียกฟังก์ชัน | LLM ส่ง JSON ออกมา runtime ทำการเรียกใช้ และผลลัพธ์ถูกป้อนกลับเข้า loop |

## อ่านเพิ่มเติม (Further Reading)

- [LiveKit — voice agent quickstart](https://docs.livekit.io/agents/) — reference ระดับ production
- [Pipecat — voice agent examples](https://github.com/pipecat-ai/pipecat) — framework ที่ทำเองได้ง่าย
- [OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime) — เส้นทาง voice แบบ managed ที่เป็น voice-native
- [Kyutai Moshi](https://github.com/kyutai-labs/moshi) — reference แบบ full-duplex (บทเรียน 15)
- [Porcupine wake-word](https://picovoice.ai/products/porcupine/) — การ gate ด้วย wake word
- [Anthropic — tool use guide](https://docs.anthropic.com/en/docs/build-with-claude/tool-use) — การเรียกฟังก์ชันของ LLM
