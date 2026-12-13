# Audio Transformers — สถาปัตยกรรมของ Whisper (Audio Transformers — Whisper Architecture)

> เสียงคือภาพของความถี่ที่เปลี่ยนไปตามเวลา Whisper คือ ViT ที่รับ mel spectrogram เข้าไปแล้วตอบกลับเป็นข้อความ

**Type:** Learn
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 05 (Full Transformer), Phase 7 · 08 (Encoder-Decoder), Phase 7 · 09 (ViT)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ก่อนหน้า Whisper (OpenAI, Radford et al. 2022) ระบบ automatic speech recognition (ASR) ที่ดีที่สุดในขณะนั้นคือ wav2vec 2.0 และ HuBERT ซึ่งเป็น self-supervised feature extractor ที่ต่อด้วย head ที่ผ่านการ fine-tune แล้ว คุณภาพสูงแต่ data pipeline มีต้นทุนสูง และพึ่งพาโดเมนมากจนเปราะบาง การรู้จำเสียงพูดหลายภาษาต้องใช้โมเดลแยกกันสำหรับแต่ละตระกูลภาษา

Whisper วางเดิมพันไว้สามอย่าง:

1. **เทรนจากทุกอย่าง** เสียงที่มีป้ายกำกับแบบหยาบ 680,000 ชั่วโมง เก็บจากอินเทอร์เน็ตครอบคลุม 97 ภาษา ไม่ใช้ corpus ทางวิชาการที่สะอาด และไม่มี phoneme label
2. **โมเดลเดียวหลายงาน** decoder ตัวเดียวถูกเทรนร่วมกันสำหรับการถอดเสียงเป็นข้อความ การแปล voice activity detection การระบุภาษา และการใส่ timestamp ผ่าน task token
3. **encoder-decoder transformer มาตรฐาน** encoder รับ log-mel spectrogram เข้าไป decoder สร้าง text token ทีละตัวแบบ autoregressive ไม่มี vocoder ไม่มี CTC ไม่มี HMM

ผลลัพธ์คือ Whisper large-v3 ทนทานต่อสำเนียง เสียงรบกวน และภาษาที่ไม่มีข้อมูลที่มีป้ายกำกับสะอาดเลย ในปี 2026 มันเป็น speech front-end เริ่มต้นของ voice assistant แบบ open-source ทุกตัว และของเชิงพาณิชย์ส่วนใหญ่

## แนวคิด (The Concept)

![Whisper pipeline: audio → mel → encoder → decoder → text](../assets/whisper.svg)

### ขั้นที่ 1 — resample + window

เสียงที่ 16 kHz ตัดหรือเติมให้ได้ 30 วินาที คำนวณ log-mel spectrogram: 80 mel bin, stride 10 ms → ประมาณ 3,000 frame × 80 feature นี่คือ "input image" ที่ Whisper มองเห็น

### ขั้นที่ 2 — convolutional stem

Conv1D สองชั้นที่ kernel 3 และ stride 2 ลด 3,000 frame ให้เหลือ 1,500 ทำให้ความยาวลำดับลดลงครึ่งหนึ่งโดยไม่เพิ่มพารามิเตอร์มากนัก

### ขั้นที่ 3 — encoder

transformer encoder 24 ชั้น (สำหรับรุ่น large) ประมวลผล 1,500 timestep ใช้ sinusoidal positional encoding, self-attention และ GELU FFN ให้ hidden state ขนาด 1,500 × 1,280

### ขั้นที่ 4 — decoder

transformer decoder 24 ชั้น สร้าง token แบบ autoregressive จาก BPE vocabulary ซึ่งเป็นชุดที่ครอบคลุม vocabulary ของ GPT-2 และมี special token เฉพาะเสียงเพิ่มเข้ามาบางส่วน

### ขั้นที่ 5 — task token

prompt ของ decoder เริ่มต้นด้วย control token ที่บอกโมเดลว่าต้องทำอะไร:

```
<|startoftranscript|>  <|en|>  <|transcribe|>  <|0.00|>
```

หรือ

```
<|startoftranscript|>  <|fr|>  <|translate|>   <|0.00|>
```

โมเดลถูกเทรนด้วยข้อกำหนดนี้ คุณควบคุมงานผ่าน prefix นี่คือสิ่งที่เทียบเท่ากับ instruction-tuning ในปี 2026 แต่ใช้กับเสียงพูด

### ขั้นที่ 6 — output

Beam search (width 5) พร้อม threshold ของ log-prob timestamp จะถูกทำนายทุก 0.02 วินาทีของเสียง เมื่อไม่มี token `<|notimestamps|>`

### ขนาดของ Whisper

| โมเดล | Params | Layers | d_model | Heads | VRAM (fp16) |
|-------|--------|--------|---------|-------|-------------|
| Tiny | 39M | 4 | 384 | 6 | ~1 GB |
| Base | 74M | 6 | 512 | 8 | ~1 GB |
| Small | 244M | 12 | 768 | 12 | ~2 GB |
| Medium | 769M | 24 | 1024 | 16 | ~5 GB |
| Large | 1550M | 32 | 1280 | 20 | ~10 GB |
| Large-v3 | 1550M | 32 | 1280 | 20 | ~10 GB |
| Large-v3-turbo | 809M | 32 | 1280 | 20 | ~6 GB (decoder 4 ชั้น) |

Large-v3-turbo (2024) ลด decoder จาก 32 ชั้นเหลือ 4 ชั้น การ decode เร็วขึ้น 8 เท่า โดย WER ลดลงไม่ถึง 1 จุด การปลดล็อกความเร็วในการ decode นี้คือเหตุผลที่ Whisper-turbo กลายเป็นค่าเริ่มต้นสำหรับ voice agent แบบเรียลไทม์ในปี 2026

### สิ่งที่ Whisper ทำไม่ได้

- ไม่มี diarization (ใครเป็นคนพูด) ให้ใช้ pyannote ควบคู่สำหรับส่วนนี้
- ไม่รองรับ real-time streaming มาให้ในตัว เพราะหน้าต่าง 30 วินาทีคงที่ wrapper สมัยใหม่ (`faster-whisper`, `WhisperX`) เพิ่ม streaming เข้ามาด้วย VAD + overlap
- ไม่มี long-form context เกิน 30 วินาทีถ้าไม่แบ่ง chunk จากภายนอก ในทางปฏิบัติก็ใช้ได้ดี เพราะการถอดเสียงพูดของมนุษย์แทบไม่ต้องใช้บริบทระยะไกล

### ภาพรวมในปี 2026

| งาน | โมเดล | หมายเหตุ |
|------|-------|-----------------------|
| ASR ภาษาอังกฤษ | Whisper-turbo, Moonshine | Moonshine เร็วกว่า 4 เท่าบน edge |
| ASR หลายภาษา | Whisper-large-v3 | 97 ภาษา |
| ASR แบบ streaming | faster-whisper + VAD | บรรลุเป้าหมาย latency 150 ms ได้ |
| TTS | Piper, XTTS-v2, Kokoro | รูปแบบ encoder-decoder แต่มีโครงสร้างคล้าย Whisper |
| เสียง + ภาษา | AudioLM, SeamlessM4T | text token และ audio token อยู่ใน transformer เดียวกัน |

```figure
n5-mel-decode
```

## ลงมือสร้าง (Build It)

ดู `code/main.py` เราไม่ได้เทรน Whisper แต่เราจะสร้าง pipeline ของ log-mel spectrogram และ task-token prompt formatter ซึ่งเป็นส่วนที่คุณจะได้แตะจริงใน production

### ขั้นที่ 1: สร้างเสียงสังเคราะห์

สร้างคลื่นไซน์ 440 Hz ความยาว 1 วินาที ที่ sample rate 16 kHz ได้ 16,000 sample

### ขั้นที่ 2: log-mel spectrogram (แบบย่อ)

mel spectrogram เต็มรูปแบบต้องใช้ FFT เราจึงทำเวอร์ชันย่อที่แบ่ง frame และคำนวณ energy ของแต่ละ frame เพื่อแสดง pipeline โดยไม่ต้องใช้ `librosa`:

```python
def frame_signal(x, frame_size=400, hop=160):
    frames = []
    for start in range(0, len(x) - frame_size + 1, hop):
        frames.append(x[start:start + frame_size])
    return frames
```

Frame = 25 ms, hop = 10 ms ตรงกับการแบ่งหน้าต่างของ Whisper เพื่อการสอน energy ของแต่ละ frame ทำหน้าที่แทน mel bin

### ขั้นที่ 3: เติมให้ครบ 30 วินาที

Whisper ประมวลผลเป็น chunk ละ 30 วินาทีเสมอ เติม (หรือตัด) spectrogram ให้เป็น 3,000 frame

### ขั้นที่ 4: สร้าง prompt token

```python
def whisper_prompt(lang="en", task="transcribe", timestamps=True):
    tokens = ["<|startoftranscript|>", f"<|{lang}|>", f"<|{task}|>"]
    if not timestamps:
        tokens.append("<|notimestamps|>")
    return tokens
```

นี่คือพื้นที่ควบคุมงานทั้งหมด เป็น prefix ขนาด 4 token

## การใช้งาน (Use It)

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe("meeting.wav", language="en", task="transcribe")
print(result["text"])
print(result["segments"][0]["start"], result["segments"][0]["end"])
```

เร็วกว่า และใช้งานร่วมกับ OpenAI ได้:

```python
from faster_whisper import WhisperModel
model = WhisperModel("large-v3-turbo", compute_type="int8_float16")
segments, info = model.transcribe("meeting.wav", vad_filter=True)
for s in segments:
    print(f"{s.start:.2f} - {s.end:.2f}: {s.text}")
```

**เมื่อใดควรเลือก Whisper ในปี 2026:**

- ASR หลายภาษาด้วยโมเดลเดียว
- การถอดเสียงที่ทนทานสำหรับเสียงที่มีเสียงรบกวนและหลากหลาย
- งานวิจัย / ต้นแบบ ASR เป็นจุดเริ่มต้นที่เร็วที่สุด

**เมื่อใดควรเลือกตัวอื่น:**

- streaming บน edge ที่ latency ต่ำมาก Moonshine ชนะ Whisper เมื่อคุณภาพใกล้เคียงกัน
- AI สนทนาแบบเรียลไทม์ที่ต้องการ latency ต่ำกว่า 200 ms ให้ใช้ ASR แบบ streaming โดยเฉพาะ
- Speaker diarization Whisper ทำไม่ได้ ให้เพิ่ม pyannote เข้าไป

## นำขึ้นใช้งานจริง (Ship It)

ดู `outputs/skill-asr-configurator.md` skill นี้เลือก ASR model, พารามิเตอร์ของการ decode และ preprocessing pipeline สำหรับแอปพลิเคชันเสียงใหม่

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` ตรวจสอบว่าสัญญาณ 1 วินาทีที่ 16 kHz และ hop 10 ms ได้จำนวน frame ประมาณ 100 frame สำหรับ 30 วินาที ได้ประมาณ 3,000 frame
2. **ปานกลาง** สร้าง log-mel spectrogram เต็มรูปแบบโดยใช้ `numpy.fft` ตรวจสอบว่า 80 mel bin ตรงกับ `librosa.feature.melspectrogram(n_mels=80)` ภายในค่าความคลาดเคลื่อนเชิงตัวเลข
3. **ยาก** เขียน streaming inference: แบ่งเสียงเป็นหน้าต่างละ 10 วินาทีโดยซ้อนทับกัน 2 วินาที รัน Whisper กับแต่ละ chunk แล้วรวม transcript วัด word-error rate เทียบกับการประมวลผลครั้งเดียวบนตัวอย่าง podcast ความยาว 5 นาที

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|-----------------------|
| Mel spectrogram | "Audio image" | การแสดงผลสองมิติ: frequency bin อยู่บนแกนหนึ่ง time frame อยู่บนอีกแกนหนึ่ง โดยค่า energy ของแต่ละช่องอยู่ในสเกล log |
| Log-mel | "What Whisper sees" | Mel spectrogram ที่ผ่านฟังก์ชัน log ใช้ประมาณการรับรู้ความดังของมนุษย์ |
| Frame | "One time slice" | หน้าต่าง sample ขนาด 25 ms ซ้อนทับกันที่ stride 10 ms |
| Task token | "Prompt prefix for speech" | special token เช่น `<\|transcribe\|>` / `<\|translate\|>` ใน prompt ของ decoder |
| Voice activity detection (VAD) | "Find the speech" | ตัวกรองที่ตัดความเงียบออกก่อนเข้า ASR ช่วยลดต้นทุนได้มาก |
| CTC | "Connectionist Temporal Classification" | loss ของ ASR แบบดั้งเดิมสำหรับการเทรนที่ไม่ต้องจัดแนว Whisper ไม่ได้ใช้ตัวนี้ |
| Whisper-turbo | "Small decoder, full encoder" | encoder ของ large-v3 + decoder 4 ชั้น ทำให้ decode เร็วขึ้น 8 เท่า |
| Faster-whisper | "The production wrapper" | การ implement ใหม่บน CTranslate2 ใช้ int8 quantization เร็วกว่า reference ของ OpenAI 4 เท่า |

## อ่านเพิ่มเติม (Further Reading)

- [Radford et al. (2022). Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) — เปเปอร์ของ Whisper
- [OpenAI Whisper repo](https://github.com/openai/whisper) — โค้ดอ้างอิงและ model weights อ่าน `whisper/model.py` เพื่อดู Conv1D stem + encoder + decoder ตั้งแต่ต้นจนจบในประมาณ 400 บรรทัด
- [OpenAI Whisper — `whisper/decoding.py`](https://github.com/openai/whisper/blob/main/whisper/decoding.py) — ตรรกะของ beam-search และ task-token ที่อธิบายในขั้นที่ 5–6 อยู่ที่นี่ 500 บรรทัด อ่านได้ครบทั้งหมด
- [Baevski et al. (2020). wav2vec 2.0: A Framework for Self-Supervised Learning of Speech Representations](https://arxiv.org/abs/2006.11477) — ต้นแบบก่อนหน้า ยังคงเป็น feature ที่ดีที่สุดในบางกรณี
- [SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) — production wrapper เร็วกว่า reference 4 เท่า
- [Jia et al. (2024). Moonshine: Speech Recognition for Live Transcription and Voice Commands](https://arxiv.org/abs/2410.15608) — ASR ปี 2024 ที่เหมาะกับ edge มีโครงสร้างคล้าย Whisper แต่เล็กกว่า
- [HuggingFace blog — "Fine-Tune Whisper For Multilingual ASR with 🤗 Transformers"](https://huggingface.co/blog/fine-tune-whisper) — แนวทาง fine-tuning มาตรฐาน รวมถึง mel spectrogram preprocessor และการจัดการ token-timestamp
- [HuggingFace `modeling_whisper.py`](https://github.com/huggingface/transformers/blob/main/src/transformers/models/whisper/modeling_whisper.py) — implementation เต็มรูปแบบ (encoder, decoder, cross-attention, generation) ที่สะท้อนไดอะแกรมสถาปัตยกรรมของบทเรียน
