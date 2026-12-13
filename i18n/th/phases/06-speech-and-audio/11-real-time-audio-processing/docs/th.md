# การประมวลผลเสียงแบบเรียลไทม์ (Real-Time Audio Processing)

> pipeline แบบ batch ประมวลผลไฟล์ทั้งไฟล์ ส่วน pipeline แบบเรียลไทม์ต้องประมวลผล 20 มิลลิวินาทีถัดไปให้เสร็จก่อนที่ 20 มิลลิวินาทีถัดไปจะมาถึง ระบบ conversational AI, สตูดิโอกระจายเสียง และ telephony bot ทุกตัวอยู่รอดหรือพังขึ้นอยู่กับงบ latency นี้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 6 · 02 (Spectrograms), Phase 6 · 04 (ASR), Phase 6 · 07 (TTS)
**Time:** ~75 minutes

## ปัญหา (The Problem)

คุณอยากได้ voice assistant ที่ให้ความรู้สึกมีชีวิต latency ในการสลับผลัดพูดของมนุษย์อยู่ราว ~230 ms (ตั้งแต่เงียบจนถึงตอบ) ถ้าเกิน 500 ms จะรู้สึกเหมือนหุ่นยนต์ ถ้าเกิน 1500 ms จะรู้สึกเหมือนระบบพัง งบสำหรับลูป **hear → understand → respond → speak** เต็มรูปแบบในปี 2026 คือ:

| ขั้นตอน | งบเวลา |
|-------|--------|
| ไมค์ → buffer | 20 ms |
| VAD | 10 ms |
| ASR (streaming) | 150 ms |
| LLM (token แรก) | 100 ms |
| TTS (chunk แรก) | 100 ms |
| Render → ลำโพง | 20 ms |
| **รวม** | **~400 ms** |

Moshi (Kyutai, 2024) ทำ full-duplex ได้ที่ 200 ms GPT-4o-realtime (2024) อยู่ที่ราว ~320 ms ส่วน cascaded pipeline ในปี 2022 ทำได้ 2500 ms การปรับปรุง 10 เท่าเกิดจากสามเทคนิค: (1) streaming ทุกจุด, (2) asynchronous pipelining ที่ส่งผลลัพธ์บางส่วนออกไปก่อน, (3) generation ที่ขัดจังหวะได้

## แนวคิด (The Concept)

![Streaming audio pipeline with ring buffer, VAD gate, interruption](../assets/real-time.svg)

**Frame / chunk / window.** เสียงแบบเรียลไทม์ไหลเป็นบล็อกขนาดคงที่ ตัวเลือกที่นิยม: 20 ms (320 samples ที่ 16 kHz) ทุกอย่างที่อยู่ปลายน้ำต้องตามจังหวะนี้ให้ทัน

**Ring buffer.** buffer วนรอบขนาดคงที่ producer thread เขียนเฟรมใหม่ consumer thread อ่าน ช่วยไม่ให้มีการ allocate ใน hot path ขนาด ≈ latency สูงสุด × sample-rate; ring 2 วินาทีที่ 16 kHz = 32,000 samples

**VAD (Voice Activity Detection).** คัดกรองงานปลายน้ำเมื่อไม่มีใครพูด Silero VAD 4.0 (2024) ทำงานได้ <1 ms ต่อเฟรม 30 ms บน CPU `webrtcvad` คือทางเลือกเก่ากว่า

**Streaming ASR.** โมเดลที่ส่ง transcript บางส่วนออกมาขณะที่เสียงมาถึง Parakeet-CTC-0.6B ในโหมด streaming (NeMo, 2024) ให้ WER 2–5% ที่ latency 320 ms Whisper-Streaming (Macháček et al., 2023) แบ่ง chunk ของ Whisper เพื่อให้ทำ near-streaming ได้ที่ latency ราว ~2 s

**Interruption.** เมื่อผู้ใช้พูดขณะที่ assistant กำลังพูดอยู่ คุณต้อง (a) ตรวจจับ barge-in, (b) หยุด TTS, (c) ทิ้ง output ของ LLM ที่เหลือ ทั้งหมดต้องเสร็จภายใน 100 ms ไม่เช่นนั้นผู้ใช้จะรู้สึกว่า assistant ไม่ฟังเขาเลย

**WebRTC Opus transport.** เฟรม 20 ms, 48 kHz, bitrate ปรับตามสภาพ 8–128 kbps เป็นมาตรฐานสำหรับเบราว์เซอร์และมือถือ LiveKit, Daily.co, Pion คือ stack ที่ใช้สร้างแอป voice ในปี 2026

**Jitter buffer.** แพ็กเก็ตจากเครือข่ายมาถึงไม่เป็นลำดับหรือมาช้า jitter buffer จะเรียงลำดับและทำให้ราบรื่น ถ้าเล็กเกินไปจะมีช่องว่างที่ได้ยิน ถ้าใหญ่เกินไปจะเพิ่ม latency โดยทั่วไปอยู่ที่ 60–80 ms

### ข้อควรระวังที่พบบ่อย

- **Thread contention.** GIL ของ Python รวมกับโมเดลหนักอาจทำให้ audio thread ขาดทรัพยากร ใช้ไลบรารี audio แบบ C-callback (sounddevice, PortAudio) และอย่าให้ Python อยู่ใน hot path
- **Sample-rate conversion latency.** การ resample ภายใน pipeline เพิ่ม 5–20 ms ให้ resample ตั้งแต่ต้น หรือใช้ resampler ที่ latency เป็นศูนย์ (PolyPhase, `soxr_hq`)
- **TTS priming.** แม้ TTS ที่เร็วอย่าง Kokoro ก็ยังมี warm-up 100–200 ms ตอนคำขอแรก ให้ cache โมเดลและ warm ด้วยการรันจำลองก่อนเทิร์นจริงแรก
- **Echo cancellation.** ถ้าไม่มี AEC เสียง output ของ TTS จะย้อนกลับเข้าไมค์และทำให้ ASR ตอบสนองต่อเสียงของ bot เอง WebRTC AEC3 เป็นค่าเริ่มต้นแบบโอเพนซอร์ส

```figure
nyquist-aliasing
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ring buffer

```python
import collections

class RingBuffer:
    def __init__(self, capacity):
        self.buf = collections.deque(maxlen=capacity)
    def write(self, frame):
        self.buf.extend(frame)
    def read(self, n):
        return [self.buf.popleft() for _ in range(min(n, len(self.buf)))]
    def level(self):
        return len(self.buf)
```

ความจุกำหนด latency การ buffer สูงสุด 32,000 samples ที่ 16 kHz = 2 วินาที

### ขั้นที่ 2: VAD gate

```python
def simple_energy_vad(frame, threshold=0.01):
    return sum(x * x for x in frame) / len(frame) > threshold ** 2
```

ในโปรดักชันให้เปลี่ยนเป็น Silero VAD:

```python
import torch
vad, _ = torch.hub.load("snakers4/silero-vad", "silero_vad")
is_speech = vad(torch.tensor(frame), 16000).item() > 0.5
```

### ขั้นที่ 3: streaming ASR

```python
# Parakeet-CTC-0.6B streaming via NeMo
from nemo.collections.asr.models import EncDecCTCModelBPE
asr = EncDecCTCModelBPE.from_pretrained("nvidia/parakeet-ctc-0.6b")
# chunk_ms=320 ms, look_ahead_ms=80 ms
for chunk in audio_stream():
    partial_text = asr.transcribe_streaming(chunk)
    print(partial_text, end="\r")
```

### ขั้นที่ 4: interruption handler

```python
class Dialog:
    def __init__(self):
        self.tts_task = None

    def on_user_speech(self, frame):
        if self.tts_task and not self.tts_task.done():
            self.tts_task.cancel()   # barge-in
        # then feed to streaming ASR

    def on_final_user_utterance(self, text):
        self.tts_task = asyncio.create_task(self.reply(text))

    async def reply(self, text):
        async for tts_chunk in llm_then_tts(text):
            speaker.write(tts_chunk)
```

ขึ้นอยู่กับ async I/O และการ stream TTS ที่ยกเลิกได้ การเรียก peerconnection.stop() ของ WebRTC บน audio track คือวิธีมาตรฐาน

## การใช้งาน (Use It)

stack ปี 2026:

| ชั้น | ตัวเลือก |
|-------|------|
| Transport | LiveKit (WebRTC) หรือ Pion (Go) |
| VAD | Silero VAD 4.0 |
| Streaming ASR | Parakeet-CTC-0.6B หรือ Whisper-Streaming |
| LLM token แรก | Groq, Cerebras, vLLM-streaming |
| Streaming TTS | Kokoro หรือ ElevenLabs Turbo v2.5 |
| Echo cancel | WebRTC AEC3 |
| End-to-end แบบ native | OpenAI Realtime API หรือ Moshi |

## ข้อผิดพลาดที่ควรหลีกเลี่ยง (Pitfalls)

- **Buffering 500 ms to be safe.** buffer *คือ* พื้นของ latency ของคุณ ให้ลดขนาดลง
- **Not pinning threads.** audio callback ที่มี priority ต่ำกว่า UI thread = เสียงกระตุกเมื่อโหลดสูง
- **TTS chunks too small.** chunk ที่น้อยกว่า 200 ms ทำให้ vocoder artifacts ได้ยิน ช่วง 320 ms คือจุดที่เหมาะที่สุด
- **No jitter buffer.** เครือข่ายจริงมีการสั่น ถ้าไม่ทำให้ราบรื่นจะเกิดเสียงป๊อป
- **Single-shot error handling.** pipeline เสียงต้องไม่พังง่าย ข้อยกเว้นเพียงครั้งเดียวจะฆ่า session

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-realtime-designer.md` ออกแบบ pipeline เสียงแบบเรียลไทม์พร้อมงบ latency ที่ชัดเจนต่อขั้นตอน

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` จำลอง ring buffer + energy VAD และแสดง latency ของแต่ละขั้นสำหรับสตรีมปลอม 10 วินาที
2. **ปานกลาง.** ใช้ `sounddevice` เขียน passthrough loop ที่ประมวลผลไมค์ของคุณทีละเฟรม 20 ms และพิมพ์สถานะ VAD ของแต่ละเฟรม
3. **ยาก.** เขียน full duplex echo test ด้วย `aiortc`: browser → WebRTC → Python → WebRTC → browser วัด glass-to-glass latency ด้วยพัลส์ 1 kHz

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Ring buffer | คิววนรอบ | FIFO ขนาดคงที่แบบ lock-free (หรือ SPSC แบบ lock) สำหรับเฟรมเสียง |
| VAD | ตัวกั้นความเงียบ | โมเดลหรือ heuristic ที่ระบุว่าเป็นเสียงพูดหรือไม่ใช่เสียงพูด |
| Streaming ASR | STT แบบเรียลไทม์ | ส่งข้อความบางส่วนออกมาขณะที่เสียงมาถึง; มี lookahead จำกัด |
| Jitter buffer | ตัวทำให้เครือข่ายราบรื่น | คิวที่เรียงแพ็กเก็ตที่มาไม่เป็นลำดับใหม่; โดยทั่วไป 60–80 ms |
| AEC | การตัดเสียงสะท้อน | ลบเส้นทาง feedback จากลำโพงเข้าไมค์ |
| Barge-in | ผู้ใช้ขัดจังหวะ | ระบบตรวจจับเสียงผู้ใช้ระหว่าง TTS กำลังเล่น; ต้องยกเลิกการเล่น |
| Full duplex | พูดพร้อมกันได้สองทาง | ผู้ใช้และ bot พูดพร้อมกันได้; Moshi เป็น full duplex |

## อ่านเพิ่มเติม (Further Reading)

- [Macháček et al. (2023). Whisper-Streaming](https://arxiv.org/abs/2307.14743) — Whisper แบบ near-streaming ที่แบ่งเป็น chunk
- [Kyutai (2024). Moshi](https://kyutai.org/Moshi.pdf) — full-duplex ที่ latency 200 ms
- [LiveKit Agents framework (2024)](https://docs.livekit.io/agents/) — การจัดการ audio agent ระดับโปรดักชัน
- [Silero VAD repo](https://github.com/snakers4/silero-vad) — VAD ที่ต่ำกว่า 1 ms, Apache 2.0
- [WebRTC AEC3 paper](https://webrtc.googlesource.com/src/+/main/modules/audio_processing/aec3/) — การตัดเสียงสะท้อนแบบโอเพนซอร์ส
