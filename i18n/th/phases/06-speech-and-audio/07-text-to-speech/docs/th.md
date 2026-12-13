# Text-to-Speech (TTS) — จาก Tacotron สู่ F5 และ Kokoro (Text-to-Speech (TTS) — From Tacotron to F5 and Kokoro)

> ASR แปลงเสียงเป็นข้อความ ส่วน TTS ทำกลับกัน คือแปลงข้อความเป็นเสียงพูด สแต็ก TTS ปี 2026 แบ่งเป็นสามส่วน: ข้อความ → tokens, tokens → mel, mel → waveform แต่ละส่วนมีโมเดลค่าเริ่มต้นที่รันบนแล็ปท็อปได้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 02 (Spectrograms & Mel), Phase 5 · 09 (Seq2Seq), Phase 7 · 05 (Full Transformer)
**Time:** ~75 minutes

## ปัญหา (The Problem)

คุณมีสตริงว่า "Please remind me to water the plants at 6 pm." คุณต้องการคลิปเสียงยาว 3 วินาทีที่ฟังเป็นธรรมชาติ มี prosody ที่ถูกต้อง (การหยุดและการเน้นเสียง) ออกเสียง "plants" ด้วยสระที่ถูกต้อง และทำงานให้เสร็จภายใน 300 ms บน CPU สำหรับผู้ช่วยเสียงแบบเรียลไทม์ คุณยังต้องสลับเสียงพูดได้ รองรับ input ที่ผสมภาษา ("remind me at 6 pm, daijoubu?") และไม่ออกเสียงชื่อคนผิดจนน่าอาย

ไปป์ไลน์ TTS สมัยใหม่มีหน้าตาดังนี้:

1. **Text frontend** ทำ normalize ข้อความ (วันที่ ตัวเลข อีเมล) แปลงเป็น phonemes หรือ subword tokens และทำนายคุณลักษณะของ prosody
2. **Acoustic model** แปลงข้อความเป็น mel spectrogram Tacotron 2 (2017), FastSpeech 2 (2020), VITS (2021), F5-TTS (2024), Kokoro (2024)
3. **Vocoder** แปลง mel เป็น waveform WaveNet (2016), WaveRNN, HiFi-GAN (2020), BigVGAN (2022), neural codec vocoders ตั้งแต่ปี 2024 เป็นต้นมา

ในปี 2026 การแบ่ง acoustic + vocoder เริ่มเลือนไปเมื่อมีโมเดลแบบ end-to-end diffusion และ flow-matching แต่โมเดลความคิดแบบสามส่วนยังใช้ได้ดีสำหรับการ debug

## แนวคิด (The Concept)

![Tacotron, FastSpeech, VITS, F5/Kokoro side-by-side](../assets/tts.svg)

**Tacotron 2 (2017).** Seq2seq: char-embedding → BiLSTM encoder → location-sensitive attention → autoregressive LSTM decoder ที่ปล่อย mel frames ออกมา ช้า (AR) และไม่เสถียรเมื่อข้อความยาว ยังถูกอ้างอิงเป็น baseline อยู่

**FastSpeech 2 (2020).** Non-autoregressive ตัว duration predictor ให้ผลลัพธ์เป็นจำนวน mel frames ที่แต่ละ phoneme ได้รับ ทำในรอบเดียว เร็วกว่า Tacotron 10 เท่า สูญเสียความเป็นธรรมชาติไปบ้าง (จากการจัดแนว monotonic) แต่นำไปใช้งานได้ทุกที่

**VITS (2021).** เทรน encoder + flow-based duration + HiFi-GAN vocoder ร่วมกันแบบ end-to-end ด้วย variational inference คุณภาพสูง เป็นโมเดลเดียว เป็นตัวหลักของ TTS โอเพนซอร์สในช่วงปี 2022–2024 มีรุ่นย่อย: YourTTS (multi-speaker zero-shot), XTTS v2 (2024, Coqui)

**F5-TTS (2024).** Diffusion transformer บน flow matching prosody เป็นธรรมชาติ voice cloning แบบ zero-shot ด้วยเสียงอ้างอิงแค่ 5 วินาที อยู่อันดับต้นของ leaderboard TTS โอเพนซอร์สปี 2026 มี 335M params

**Kokoro (2024).** ขนาดเล็ก (82M) รันบน CPU ได้ เป็น TTS ภาษาอังกฤษที่ดีที่สุดในกลุ่มสำหรับการใช้งานแบบเรียลไทม์ มีคำศัพท์ปิดและรองรับเฉพาะภาษาอังกฤษ ใช้ apache-2.0

**OpenAI TTS-1-HD, ElevenLabs v2.5, Google Chirp-3.** เทคโนโลยีเชิงพาณิชย์ที่ล้ำสุดในตอนนี้ แท็กอารมณ์ของ ElevenLabs v2.5 ("[whispered]", "[laughing]") และเสียงตัวละคร ครองการผลิตหนังสือเสียงในปี 2026

### วิวัฒนาการของ vocoder

| ยุค | Vocoder | ความหน่วง | คุณภาพ |
|-----|---------|---------|---------|
| 2016 | WaveNet | ออฟไลน์เท่านั้น | SOTA ณ เวลาเปิดตัว |
| 2018 | WaveRNN | ~realtime | ดี |
| 2020 | HiFi-GAN | 100× realtime | ใกล้เคียงมนุษย์ |
| 2022 | BigVGAN | 50× realtime | ใช้ได้กับหลายผู้พูดและหลายภาษา |
| 2024 | SNAC, DAC (neural codecs) | ผสานกับโมเดล AR | discrete tokens ใช้บิตได้อย่างมีประสิทธิภาพ |

ภายในปี 2026 โมเดล "TTS" ส่วนใหญ่เป็น end-to-end จากข้อความถึง waveform โดย mel spectrogram เป็นเพียง representation ภายใน

### การประเมินผล

- **MOS (Mean Opinion Score).** สเกล 1–5 รวบรวมจาก crowd ยังเป็นมาตรฐานทอง แต่ช้ามาก
- **CMOS (Comparative MOS).** ให้เปรียบเทียบ A กับ B ให้ confidence interval แคบกว่าต่อการให้คะแนนหนึ่งครั้ง
- **UTMOS, DNSMOS.** ตัวทำนาย MOS แบบ neural ที่ไม่ต้องใช้เสียงอ้างอิง ใช้สำหรับ leaderboard
- **CER (Character Error Rate) ผ่าน ASR.** นำเสียง TTS ไปผ่าน Whisper แล้วคำนวณ CER เทียบกับข้อความ input เป็นตัววัดแทนความชัดเจนในการฟัง
- **SECS (Speaker Embedding Cosine Similarity).** วัดคุณภาพของ voice cloning

ตัวเลขปี 2026 บน LibriTTS test-clean:

| โมเดล | UTMOS | CER (ผ่าน Whisper) | ขนาด |
|-------|-------|-------------------|------|
| Ground truth | 4.08 | 1.2% | — |
| F5-TTS | 3.95 | 2.1% | 335M |
| XTTS v2 | 3.81 | 3.5% | 470M |
| VITS | 3.62 | 3.1% | 25M |
| Kokoro v0.19 | 3.87 | 1.8% | 82M |
| Parler-TTS Large | 3.76 | 2.8% | 2.3B |

```figure
sp-tts-stack
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: แปลง input เป็น phoneme

```python
from phonemizer import phonemize
ph = phonemize("Hello world", language="en-us", backend="espeak")
# 'həloʊ wɜːld'
```

Phonemes เป็นสะพานเชื่อมสากล หลีกเลี่ยงการป้อนข้อความดิบให้กับสิ่งใดก็ตามที่ต่ำกว่าคุณภาพระดับ VITS

### ขั้นที่ 2: รัน Kokoro (ค่าเริ่มต้นบน CPU ปี 2026)

```python
from kokoro import KPipeline
tts = KPipeline(lang_code="a")  # "a" = American English
audio, sr = tts("Please remind me to water the plants at 6 pm.", voice="af_bella")
# audio: float32 tensor, sr=24000
```

รันแบบออฟไลน์ ไฟล์เดียว 82M params

### ขั้นที่ 3: รัน F5-TTS พร้อม voice cloning

```python
from f5_tts.api import F5TTS
tts = F5TTS()
wav = tts.infer(
    ref_file="my_voice_5s.wav",
    ref_text="The quick brown fox jumps over the lazy dog.",
    gen_text="Please remind me to water the plants.",
)
```

ส่งคลิปอ้างอิง 5 วินาทีพร้อมข้อความถอดเสียง F5 จะ clone prosody และ timbre

### ขั้นที่ 4: vocoder HiFi-GAN ตั้งแต่ศูนย์

โค้ดยาวเกินกว่าจะใส่ในสคริปต์สอนได้ แต่โครงสร้างเป็นดังนี้:

```python
class HiFiGAN(nn.Module):
    def __init__(self, mel_channels=80, upsample_rates=[8, 8, 2, 2]):
        super().__init__()
        # 4 upsample blocks, total 256x to go from mel-rate to audio-rate
        ...
    def forward(self, mel):
        return self.blocks(mel)  # -> waveform
```

การเทรน: adversarial (discriminator บน window สั้น) + mel-spectrogram reconstruction loss + feature-matching loss ตอนนี้เป็นของที่หาได้ทั่วไปแล้ว ให้ใช้ checkpoint ที่เทรนไว้แล้วจาก repo `hifi-gan` หรือ nvidia-NeMo

### ขั้นที่ 5: ไปป์ไลน์ทั้งหมด (pseudocode)

```python
text = "Please remind me at 6 pm."
phones = phonemize(text)
mel = acoustic_model(phones, speaker=alice)      # [T, 80]
wav = vocoder(mel)                                # [T * 256]
soundfile.write("out.wav", wav, 24000)
```

## การนำไปใช้งาน (Use It)

สแต็กปี 2026:

| สถานการณ์ | เลือก |
|-----------|------|
| ผู้ช่วยเสียงภาษาอังกฤษแบบเรียลไทม์ | Kokoro (CPU) หรือ XTTS v2 (GPU) |
| Voice cloning จากเสียงอ้างอิง 5 วินาที | F5-TTS |
| เสียงตัวละครเชิงพาณิชย์ | ElevenLabs v2.5 |
| การอ่านหนังสือเสียง | ElevenLabs v2.5 หรือ XTTS v2 + fine-tune |
| ภาษาที่มีทรัพยากรน้อย | เทรน VITS ด้วยข้อมูลภาษาเป้าหมาย 5–20 ชั่วโมง |
| อารมณ์ที่แสดงออก / แท็กอารมณ์ | ElevenLabs v2.5 หรือ fine-tune StyleTTS 2 |

ผู้นำโอเพนซอร์สในปี 2026: **F5-TTS สำหรับคุณภาพ, Kokoro สำหรับประสิทธิภาพ** อย่าหยิบ Tacotron มาใช้ เว้นแต่คุณจะเป็นนักประวัติศาสตร์

## ข้อควรระวัง (Pitfalls)

- **ไม่มี text normalizer** "Dr. Smith" จะอ่านว่า "Doctor" หรือ "Drive"? "2026" จะอ่านว่า "twenty twenty six" หรือ "two zero two six"? ต้อง normalize ก่อนเข้า phonemizer
- **ชื่อเฉพาะที่อยู่นอก vocabulary (OOV).** "Ghumare" จะกลายเป็น "ghyu-mair" หรือไม่? ให้เตรียมโมเดล grapheme-to-phoneme สำรองไว้สำหรับ token ที่ไม่รู้จัก
- **Clipping.** Output ของ vocoder แทบไม่ค่อย clip แต่การไม่ตรงกันของ mel scaling ตอน inference อาจทำให้เกิน ±1.0 ควร `np.clip(wav, -1, 1)` เสมอ
- **Sample-rate ไม่ตรงกัน.** Kokoro ให้ output 24 kHz แต่ pipeline ปลายทางของคุณคาดหวัง 16 kHz → ต้อง resample ไม่เช่นนั้นจะเกิด aliasing

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-tts-designer.md` ออกแบบ TTS pipeline สำหรับเสียง ความหน่วง และภาษาเป้าหมายที่กำหนด

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` สร้าง phoneme dictionary จาก vocab ตัวอย่าง ประมาณระยะเวลาของแต่ละ phoneme และพิมพ์ "mel" schedule ปลอมออกมา
2. **ปานกลาง.** ติดตั้ง Kokoro สังเคราะห์ประโยคเดียวกันด้วยเสียง `af_bella` และ `am_adam` เปรียบเทียบระยะเวลาเสียงและคุณภาพที่รับรู้ได้
3. **ยาก.** อัดคลิปอ้างอิง 5 วินาทีของตัวคุณเอง ใช้ F5-TTS clone เสียงนั้น รายงาน SECS ระหว่างเสียงอ้างอิงกับ output ที่ clone แล้ว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Phoneme | หน่วยเสียง | คลาสเสียงเชิงนามธรรม; ภาษาอังกฤษมี 39 หน่วย (ARPABet) |
| Duration predictor | ระยะเวลาของแต่ละ phoneme | output ของโมเดลที่ไม่ใช่ AR; จำนวน frames เป็นจำนวนเต็มต่อ phoneme |
| Vocoder | mel → waveform | neural net ที่แมป mel-spec ไปเป็น raw samples |
| HiFi-GAN | vocoder มาตรฐาน | ใช้ GAN; เป็นตัวหลักช่วงปี 2020–2024 |
| MOS | คุณภาพเชิงอัตวิสัย | คะแนนเฉลี่ย 1–5 จากผู้ประเมินที่เป็นมนุษย์ |
| SECS | metric ของ voice clone | cosine similarity ระหว่าง speaker embedding ของเป้าหมายกับ output |
| F5-TTS | SOTA โอเพนซอร์สปี 2024 | Flow-matching diffusion; zero-shot cloning |
| Kokoro | ผู้นำ TTS อังกฤษบน CPU | โมเดล 82M params, Apache 2.0 |

## อ่านเพิ่มเติม (Further Reading)

- [Shen et al. (2017). Tacotron 2](https://arxiv.org/abs/1712.05884) — seq2seq baseline
- [Kim, Kong, Son (2021). VITS](https://arxiv.org/abs/2106.06103) — end-to-end แบบ flow-based
- [Chen et al. (2024). F5-TTS](https://arxiv.org/abs/2410.06885) — SOTA โอเพนซอร์สปัจจุบัน
- [Kong, Kim, Bae (2020). HiFi-GAN](https://arxiv.org/abs/2010.05646) — vocoder ที่ยังถูกใช้งานในปี 2026
- [Kokoro-82M บน HuggingFace](https://huggingface.co/hexgrad/Kokoro-82M) — TTS ภาษาอังกฤษบน CPU ปี 2024
