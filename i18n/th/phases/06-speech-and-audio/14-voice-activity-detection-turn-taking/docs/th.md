# การตรวจจับกิจกรรมเสียง (VAD) และการสลับตาพูด — Silero, Cobra และเทคนิค Flush (Voice Activity Detection & Turn-Taking — Silero, Cobra, and the Flush Trick)

> voice agent ทุกตัวขึ้นอยู่กับการตัดสินใจสองอย่าง คือ ตอนนี้ผู้ใช้กำลังพูดอยู่หรือไม่ และพูดจบแล้วหรือยัง VAD ตอบคำถามแรก turn-detection (VAD + silence hangover + semantic endpoint model) ตอบคำถามที่สอง ถ้าพลาดข้อใดข้อหนึ่ง ผู้ช่วยของคุณจะตัดคำพูดผู้ใช้ หรือไม่ยอมหยุดพูดเลย

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 11 (Real-Time Audio), Phase 6 · 12 (Voice Assistant)
**Time:** ~45 minutes

## ปัญหา (The Problem)

voice agent ตัดสินใจสามอย่างที่แตกต่างกันในทุก chunk ขนาด 20 ms:

1. **เฟรมนี้เป็นเสียงพูดหรือไม่?** — VAD แบบไบนารี ต่อเฟรม
2. **ผู้ใช้เริ่ม utterance ใหม่แล้วหรือยัง?** — onset detection
3. **ผู้ใช้พูดจบแล้วหรือยัง?** — end-pointing (turn-end)

วิธีง่ายๆ อย่าง energy threshold จะพังเมื่อมีเสียงรบกวนใดๆ ไม่ว่าจะเป็นเสียงจราจร เสียงคีย์บอร์ด หรือเสียงคนพูดพร้อมกันหลายคน คำตอบในปี 2026 คือ Silero VAD (open, deep-learned) + turn-detection model (semantic endpointing) + silence hangover ที่ปรับตามค่า VAD

## แนวคิด (The Concept)

![VAD cascade: energy → Silero → turn-detector → flush trick](../assets/vad-turn-taking.svg)

### VAD แบบสามระดับต่อเนื่อง

**ระดับที่ 1: energy gate** ถูกที่สุด ตั้ง threshold ของ RMS ไว้ที่ -40 dBFS กรองความเงียบที่ชัดเจนออกได้ แต่จะทำงานกับเสียงรบกวนใดๆ ที่สูงกว่า threshold

**ระดับที่ 2: Silero VAD** (2020-2026, MIT) มี 1M parameters ฝึกด้วยข้อมูลกว่า 6000+ ภาษา ทำงานราว ~1 ms ต่อ chunk 30 ms บน CPU thread เดียว ให้ TPR 87.7% ที่ FPR 5% เป็นค่าเริ่มต้นแบบ open-source

**ระดับที่ 3: semantic turn detector** คือ turn-detection model ของ LiveKit (2024-2026) หรือ classifier ขนาดเล็กที่คุณเขียนเอง ใช้แยกระหว่าง "หยุดพูดกลางประโยค" กับ "พูดจบแล้ว" โดยอาศัยบริบททางภาษา (น้ำเสียงและคำล่าสุด) ไม่ได้ดูแค่ความเงียบ

### พารามิเตอร์หลักและค่าเริ่มต้น

- **Threshold** Silero ให้ค่าความน่าจะเป็นออกมา จัดให้เป็นเสียงพูดเมื/ &gt; 0.5 (ค่าเริ่มต้น) หรือ &gt; 0.3 (ไวต่อเสียง) threshold ที่ต่ำลงทำให้เสียงคำแรกถูกตัดน้อยลง แต่ false positive มากขึ้น
- **ระยะเวลาเสียงพูดขั้นต่ำ** ปฏิเสธเสียงที่สั้นกว่า 250 ms ซึ่งมักเป็นเสียงไอหรือเสียงเก้าอี้
- **Silence hangover (end-pointing)** หลังจาก VAD กลับเป็น 0 ให้รอ 500-800 ms ก่อนประกาศว่าจบ turn ถ้าสั้นเกินไปจะขัดจังหวะผู้ใช้ ถ้านานเกินไปจะรู้สึกอืดอาด
- **Pre-roll buffer** เก็บเสียง 300-500 ms ก่อนที่ VAD จะทำงาน เพื่อไม่ให้คำว่า "hey" ถูกตัด

### เทคนิค flush (Kyutai 2025)

โมเดล STT แบบ streaming มี look-ahead delay (500 ms สำหรับ Kyutai STT-1B และ 2.5 s สำหรับ STT-2.6B) ปกติคุณต้องรอช่วงเวลานั้นหลังจากเสียงพูดจบ เพื่อให้ได้ transcript เทคนิค flush คือเมื่อ VAD ตรวจพบว่าเสียงพูดจบแล้ว ให้ **ส่งสัญญาณ flush ไปยัง STT** เพื่อบังคับให้ output ออกมาทันที STT ประมวลผลที่ความเร็วประมาณ 4 เท่าของ realtime ดังนั้น buffer 500 ms จึงเสร็จภายในประมาณ 125 ms

End-to-end: 125 ms จาก VAD + STT แบบ flush = latency ที่เหมาะกับการสนทนา

### เปรียบเทียบ VAD ในปี 2026

| VAD | TPR @ 5% FPR | Latency | ใบอนุญาต |
|-----|--------------|---------|---------|
| WebRTC VAD (Google, 2013) | 50.0% | 30 ms | BSD |
| Silero VAD (2020-2026) | 87.7% | ~1 ms | MIT |
| Cobra VAD (Picovoice) | 98.9% | ~1 ms | เชิงพาณิชย์ |
| pyannote segmentation | 95% | ~10 ms | MIT-ish |

Silero เป็นค่าเริ่มต้นที่เหมาะสม Cobra เป็นตัวเลือกอัปเกรดด้านการปฏิบัติตามข้อกำหนดและความแม่นยำ VAD ที่ใช้แค่ energy ไม่มีที่ยืนใน production ปี 2026

```figure
sp-vad-cascade
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: energy gate

```python
def energy_vad(chunk, threshold_dbfs=-40.0):
    rms = (sum(x * x for x in chunk) / len(chunk)) ** 0.5
    dbfs = 20.0 * math.log10(max(rms, 1e-10))
    return dbfs > threshold_dbfs
```

### ขั้นที่ 2: Silero VAD ใน Python

```python
from silero_vad import load_silero_vad, get_speech_timestamps

vad = load_silero_vad()
audio = torch.tensor(waveform_16k, dtype=torch.float32)
segments = get_speech_timestamps(
    audio, vad, sampling_rate=16000,
    threshold=0.5,
    min_speech_duration_ms=250,
    min_silence_duration_ms=500,
    speech_pad_ms=300,
)
for s in segments:
    print(f"{s['start']/16000:.2f}s - {s['end']/16000:.2f}s")
```

### ขั้นที่ 3: state machine สำหรับจบ turn

```python
class TurnDetector:
    def __init__(self, silence_hangover_ms=500, min_speech_ms=250):
        self.state = "idle"
        self.speech_ms = 0
        self.silence_ms = 0
        self.silence_hangover_ms = silence_hangover_ms
        self.min_speech_ms = min_speech_ms

    def update(self, is_speech, chunk_ms=20):
        if is_speech:
            self.speech_ms += chunk_ms
            self.silence_ms = 0
            if self.state == "idle" and self.speech_ms >= self.min_speech_ms:
                self.state = "speaking"
                return "START"
        else:
            self.silence_ms += chunk_ms
            if self.state == "speaking" and self.silence_ms >= self.silence_hangover_ms:
                self.state = "idle"
                self.speech_ms = 0
                return "END"
        return None
```

### ขั้นที่ 4: โครงสร้างของเทคนิค flush

```python
def flush_on_end(stt_client, audio_buffer):
    stt_client.send_audio(audio_buffer)
    stt_client.send_flush()
    return stt_client.recv_transcript(timeout_ms=150)
```

STT (Kyutai, Deepgram, AssemblyAI) ต้องรองรับ flush จึงจะใช้วิธีนี้ได้ Whisper streaming ไม่รองรับ เพราะทำงานแบบ block และต้องรอ chunk ทุกครั้ง

## วิธีใช้งาน (Use It)

| สถานการณ์ | ตัวเลือก VAD |
|-----------|-----------|
| โอเพนซอร์ส เร็ว ใช้งานทั่วไป | Silero VAD |
| ศูนย์บริการลูกค้าเชิงพาณิชย์ | Cobra VAD |
| ทำงานบนอุปกรณ์ (มือถือ) | Silero VAD ONNX |
| งานวิจัย / diarization | pyannote segmentation |
| ตัวสำรองที่ไม่มี dependency | WebRTC VAD (legacy) |
| ต้องการคุณภาพการจบ turn | ใช้ Silero ร่วมกับ LiveKit turn-detector ซ้อนกัน |

กฎง่ายๆ: อย่าส่ง VAD ที่ใช้แค่ energy ขึ้น production เว้นแต่คุณไม่มีทางเลือกอื่นจริงๆ

## ข้อผิดพลาดที่ควรระวัง (Pitfalls)

- **threshold คงที่** ใช้ได้ในที่เงียบ แต่พังในที่มีเสียงรบกวน ให้ calibrate บนอุปกรณ์ หรือเปลี่ยนไปใช้ Silero
- **silence hangover สั้นเกินไป** agent จะขัดจังหวะกลางประโยค 500-800 ms คือช่วงที่เหมาะกับการพูดสนทนา
- **silence hangover นานเกินไป** รู้สึกอืดอาด ควรทำ A/B test กับผู้ใช้เป้าหมาย
- **ไม่มี pre-roll buffer** เสียง 200-300 ms แรกของผู้ใช้จะหายไป ควรเก็บ rolling pre-roll เสมอ
- **ละเลย semantic endpointing** ประโยคอย่าง "อืม ขอคิดก่อนนะ..." มีช่วงหยุดยาว ผู้ใช้ไม่ชอบถูกตัดขณะกำลังคิด ควรใช้ turn-detector ของ LiveKit หรือตัวอื่นที่คล้ายกัน

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-vad-tuner.md` เลือก VAD model, threshold, hangover, pre-roll และกลยุทธ์ turn-detection ให้เหมาะกับงานที่ต้องทำ

## แบบฝึกหัด (Exercises)

1. **ระดับง่าย** รัน `code/main.py` โปรแกรมนี้จำลองลำดับเสียงพูด ความเงียบ เสียงพูด และเสียงไอ แล้วทดสอบ VAD ทั้งสามระดับ
2. **ระดับปานกลาง** ติดตั้ง `silero-vad` ประมวลผลไฟล์เสียงความยาว 5 นาที ปรับ threshold เพื่อลดทั้งการตัดคำแรกและการทริกเกอร์ผิด แล้วรายงาน precision/recall
3. **ระดับยาก** สร้าง turn-detector ขนาดเล็ก: Silero VAD + MLP 3 ชั้นบน embedding ของ 10 คำสุดท้าย (ใช้ sentence-transformers) เทรนด้วย dataset การจบ turn ที่ติดป้ายด้วยมือ และทำ F1 ให้ดีกว่า Silero อย่างเดียวอย่างน้อย 10%

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริงๆ |
|------|-----------------|-----------------------|
| VAD | ตัวตรวจจับเสียง | แบบไบนารีต่อเฟรม: เฟรมนี้เป็นเสียงพูดหรือไม่? |
| Turn detection | End-pointing | การรวม VAD, silence hangover และ semantic endpoint |
| Silence hangover | การรอหลังพูด | เวลาที่รอก่อนประกาศว่า turn จบ; 500-800 ms |
| Pre-roll | buffer ก่อนพูด | เก็บเสียง 300-500 ms ก่อนที่ VAD จะทำงาน |
| Flush trick | ทริกของ Kyutai | VAD → flush-STT → 125 ms แทนการหน่วง 500 ms |
| Semantic endpoint | "เขาตั้งใจจะหยุดหรือเปล่า?" | ตัวจำแนกแบบ ML ที่ดูคำพูด ไม่ได้ดูแค่ความเงียบ |
| TPR @ FPR 5% | จุดบน ROC | benchmark มาตรฐานของ VAD; 87.7% สำหรับ Silero, 50% สำหรับ WebRTC |

## อ่านเพิ่มเติม (Further Reading)

- [Silero VAD](https://github.com/snakers4/silero-vad) — VAD แบบโอเพนซอร์สที่เป็นมาตรฐานอ้างอิง
- [Picovoice Cobra VAD](https://picovoice.ai/products/voice/voice-activity-detection/) — ผู้นำด้านความแม่นยำเชิงพาณิชย์
- [Kyutai — Unmute + เทคนิค flush](https://kyutai.org/stt) — เทคนิคทางวิศวกรรมที่ทำให้ต่ำกว่า 200 ms
- [LiveKit — turn detection](https://docs.livekit.io/agents/logic/turns/) — semantic endpointing ใน production
- [WebRTC VAD](https://webrtc.googlesource.com/src/) — baseline รุ่นเก่า
- [pyannote segmentation](https://github.com/pyannote/pyannote-audio) — การแบ่งส่วนระดับ diarization
