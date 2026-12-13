# การสร้างเสียง (Audio Generation)

> เสียงคือสัญญาณ 1 มิติที่ความถี่ 16-48 kHz คลิป 5 วินาทีมี 80-240k ตัวอย่าง ไม่มี transformer ตัวใดที่ attend ลำดับนี้โดยตรง ทางออกของโมเดลเสียงระดับ production ทุกตัวในปี 2026 เหมือนกันหมด: neural codec (Encodec, SoundStream, DAC) บีบอัดเสียงให้เป็น discrete token ที่ 50-75 Hz แล้ว transformer หรือ diffusion model ก็สร้าง token เหล่านั้น

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 02 (Audio Features), Phase 6 · 04 (ASR), Phase 8 · 06 (DDPM)
**Time:** ~45 minutes

## ปัญหา (The Problem)

งานสร้างเสียงสามประเภท:

1. **Text-to-speech.** รับข้อความ แล้วสร้างเสียงพูด เสียงพูดที่สะอาดมีแบนด์แคบและโครงสร้างเชิงหน่วยเสียงที่ชัดเจน จึงแก้ได้ดีด้วย transformer บน token ตัวอย่างเช่น VALL-E (Microsoft), NaturalSpeech 3, ElevenLabs, OpenAI TTS
2. **Music generation.** รับ prompt (ข้อความ ทำนอง คอร์ด หรือแนวเพลง) แล้วสร้างดนตรี การกระจายตัวของข้อมูลกว้างกว่ามาก ตัวอย่างเช่น MusicGen (Meta), Stable Audio 2.5, Suno v4, Udio, Riffusion
3. **Audio effects / sound design.** รับ prompt แล้วสร้างเสียงบรรยากาศหรือ Foley ตัวอย่างเช่น AudioGen, AudioLDM 2, Stable Audio Open

ทั้งสามงานทำงานบน substrate เดียวกัน: neural audio codec + generator แบบ token-AR หรือ diffusion

## แนวคิด (The Concept)

![Audio generation: codec tokens + transformer or diffusion](../assets/audio-generation.svg)

### Neural audio codecs

Encodec (Meta, 2022), SoundStream (Google, 2021), Descript Audio Codec (DAC, 2023) encoder แบบ convolutional บีบ waveform ให้เป็นเวกเตอร์ต่อหนึ่ง timestep จากนั้น residual vector quantization (RVQ) แปลงแต่ละเวกเตอร์เป็นชุดของ index ของ codebook จำนวน K ชั้น decoder ทำย้อนกลับ เสียง 24 kHz ที่ 2 kbps ใช้ RVQ codebook 8 ชุดที่ 75 Hz ได้ 600 token ต่อวินาที

```
waveform (16000 samples/sec)
    └─ encoder conv ─┐
                     ├─ RVQ layer 1 → indices at 75 Hz
                     ├─ RVQ layer 2 → indices at 75 Hz
                     ├─ ...
                     └─ RVQ layer 8
```

### กระบวนทัศน์การสร้างสองแบบ

**Token-autoregressive.** แผ่ token ของ RVQ ให้เป็นลำดับเดียว แล้วรัน decoder-only transformer MusicGen ใช้ "delayed parallel" เพื่อปล่อย K codebook stream พร้อมกันโดยมี offset ของแต่ละ stream VALL-E สร้าง speech token จาก text prompt + ตัวอย่างเสียงของผู้พูดความยาว 3 วินาที

**Latent diffusion.** บรรจุ codec token เป็น continuous latent หรือจำลองด้วย categorical diffusion Stable Audio 2.5 ใช้ flow matching บน continuous audio latent AudioLDM 2 ใช้ text-to-mel-to-audio diffusion

แนวโน้มช่วงปี 2024-2026 คือ flow matching กำลังชนะในด้านดนตรี (inference เร็วกว่าและได้ตัวอย่างที่สะอาดกว่า) ส่วน token-AR ยังครองงานพูดอยู่ เพราะมันเป็น causal โดยธรรมชาติและ stream ได้ดี

## ภาพรวมระบบ production (Production landscape)

| ระบบ | งาน | Backbone | Latency |
|--------|------|----------|---------|
| ElevenLabs V3 | TTS | Token-AR + neural vocoder | ~300ms ถึง first token |
| OpenAI GPT-4o audio | Full-duplex speech | End-to-end multimodal AR | ~200ms |
| NaturalSpeech 3 | TTS | Latent flow matching | ไม่ใช่ streaming |
| Stable Audio 2.5 | Music / SFX | DiT + flow matching บน audio latent | ~10s สำหรับคลิป 1 นาที |
| Suno v4 | Full songs | ไม่เปิดเผย; คาดว่าเป็น token-AR | ~30s ต่อเพลง |
| Udio v1.5 | Full songs | ไม่เปิดเผย | ~30s ต่อเพลง |
| MusicGen 3.3B | Music | Token-AR บน Encodec 32kHz | Real-time |
| AudioCraft 2 | Music + SFX | Flow matching | ~5s สำหรับคลิป 5 วินาที |
| Riffusion v2 | Music | Spectrogram diffusion | ~10s |

```figure
score-matching
```

## สร้างเอง (Build It)

`code/main.py` จำลองแนวคิดหลัก: เทรน next-token transformer ขนาดเล็กบนลำดับ "audio token" สังเคราะห์ที่สร้างจากสองสไตล์ที่ต่างกัน (สลับ token ต่ำกับสูงสำหรับสไตล์ A, ramp แบบโมโนโทนิกสำหรับสไตล์ B) ปรับเงื่อนไขตามสไตล์แล้วสุ่มตัวอย่าง

### ขั้นที่ 1: audio token สังเคราะห์

```python
def make_tokens(style, length, vocab_size, rng):
    if style == 0:  # "speech-like": alternating
        return [i % vocab_size for i in range(length)]
    # "music-like": ramp
    return [(i * 3) % vocab_size for i in range(length)]
```

### ขั้นที่ 2: เทรน token predictor ขนาดเล็ก

predictor แบบ bigram ที่ปรับเงื่อนไขตามสไตล์ ประเด็นคือรูปแบบ: codec token → การเทรนด้วย cross-entropy → การสุ่มตัวอย่างแบบ autoregressive

### ขั้นที่ 3: สุ่มตัวอย่างแบบมีเงื่อนไข

กำหนด style token และ starting token แล้วสุ่ม next token จาก distribution ที่ทำนายไว้ ทำซ้ำไปจนได้ 20-40 token

## จุดที่ควรระวัง (Pitfalls)

- **คุณภาพของ codec จำกัดคุณภาพของ output.** ถ้า codec แทนเสียงไม่ได้อย่างซื่อตรง คุณภาพของ generator จะช่วยอะไรไม่ได้ DAC คือ open model ที่ดีที่สุดในตอนนี้
- **RVQ error accumulation.** แต่ละชั้นของ RVQ จำลอง residual ของชั้นก่อนหน้า error ที่ชั้น 1 จะถูกส่งต่อ การสุ่มตัวอย่างด้วย temperature 0 ในชั้นที่สูงขึ้นช่วยได้
- **โครงสร้างของดนตรี.** token 30 วินาทีคือ 20k+ token ที่ 75 Hz ซึ่ง transformer จัดการยาก MusicGen ใช้ sliding window + prompt continuation ส่วน Stable Audio ใช้คลิปที่สั้นกว่าพร้อม crossfading
- **Artifact ที่รอยต่อ.** การ crossfading ระหว่างคลิปที่สร้างต้องทำ overlap-add อย่างระมัดระวัง
- **ความต้องการข้อมูลที่สะอาด.** โมเดลสร้างดนตรีต้องการข้อมูลดนตรีที่มีลิขสิทธิ์หลายหมื่นชั่วโมง คดีที่ Suno / Udio ถูก RIAA ฟ้อง (2024) ทำให้ประเด็นนี้ปรากฏขึ้นมา
- **จริยธรรมของการโคลนเสียง.** ตัวอย่างเสียง 3 วินาทีพร้อม text prompt ก็เพียงพอที่ VALL-E / XTTS / ElevenLabs จะโคลนเสียงได้ ทุกโมเดล production ต้องมีระบบตรวจจับการใช้ในทางที่ผิดและรายการปฏิเสธการใช้ (opt-out list)

## นำไปใช้ (Use It)

| งาน | Stack ปี 2026 |
|------|------------|
| TTS เชิงพาณิชย์ | ElevenLabs, OpenAI TTS หรือ Azure Neural |
| การโคลนเสียง (ผ่านการยืนยันความยินยอม) | XTTS v2 (open) หรือ ElevenLabs Pro |
| ดนตรีประกอบพื้นหลัง รวดเร็ว | Stable Audio 2.5 API, Suno หรือ Udio |
| ดนตรีพร้อมเนื้อร้อง | Suno v4 หรือ Udio v1.5 |
| Sound effect / Foley | AudioCraft 2, ElevenLabs SFX หรือ Stable Audio Open |
| Real-time voice agent | GPT-4o realtime หรือ Gemini Live |
| งานวิจัยดนตรีแบบ open-weights | MusicGen 3.3B, Stable Audio Open 1.0, AudioLDM 2 |
| Dubbing / การแปล | HeyGen, ElevenLabs Dubbing |

## ส่งมอบ (Ship It)

บันทึก `outputs/skill-audio-brief.md` Skill รับ audio brief (งาน, ความยาว, สไตล์, เสียง, license) แล้วส่งออก: โมเดล + การโฮสต์, รูปแบบ prompt (genre tag, style descriptor, structural marker), สายโซ่ codec + generator + vocoder, seed protocol และแผนการประเมิน (MOS / CLAP score / CER สำหรับ TTS / user A/B)

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` และกำหนด style อย่างชัดเจน ตรวจว่าลำดับที่สร้างตรงกับรูปแบบของสไตล์
2. **ปานกลาง.** เพิ่ม delayed parallel decoding: จำลอง token 2 stream ที่ต้อง offset ห่างกัน 1 step เทรน joint predictor
3. **ยาก.** ใช้ HuggingFace transformers รัน MusicGen-small ในเครื่อง สร้างคลิป 10 วินาทีด้วย prompt 3 แบบที่ต่างกัน แล้ว A/B เทียบว่าตรงกับสไตล์แค่ไหน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Codec | "Neural compression" | Encoder / decoder สำหรับเสียง; output ปกติเป็น token ที่ 50-75 Hz |
| RVQ | "Residual VQ" | ชุด quantizer ซ้อนกัน K ชั้น แต่ละชั้นจำลอง residual ของชั้นก่อนหน้า |
| Token | "One codec symbol" | Index แบบ discrete ที่ชี้ไปยัง codebook; ปกติ 1024 หรือ 2048 |
| Delayed parallel | "Offset codebooks" | ปล่อย token stream K ชุดโดยมี offset ที่เยื้องกันเพื่อลดความยาวลำดับ |
| Flow matching | "The 2024 win for audio" | ทางเลือกที่เป็นเส้นทางตรงกว่า diffusion; สุ่มตัวอย่างเร็วกว่า |
| Voice prompt | "3-second sample" | Speaker embedding หรือ token prefix ที่กำหนดทิศทางเสียงที่โคลน |
| Mel spectrogram | "The visual" | Spectrogram เชิงการรับรู้แบบ log-magnitude ใช้โดยระบบ TTS หลายระบบ |
| Vocoder | "Mel to wave" | ส่วนประกอบแบบ neural ที่แปลง mel spectrogram กลับเป็นเสียง |

## หมายเหตุ production: เสียงคือปัญหาแบบ streaming (Production note: audio is a streaming problem)

เสียงคือ output modality เดียวที่ผู้ใช้คาดหวังให้มาถึง *ขณะที่กำลังถูกสร้าง* ไม่ใช่มาทีเดียวทั้งหมด ในแง่ production หมายความว่า TPOT สำคัญ (Time Per Output Token) เพราะความเร็วในการฟังของผู้ใช้คือ throughput เป้าหมาย ไม่ใช่ความเร็วในการอ่าน สำหรับเสียง 16kHz ที่ tokenize ได้ประมาณ 75 token ต่อวินาที (Encodec) เซิร์ฟเวอร์ต้องสร้างอย่างน้อย 75 token ต่อวินาทีต่อผู้ใช้เพื่อให้การเล่นราบรื่น

ผลเชิงสถาปัตยกรรมสองข้อ:

- **โมเดล flow-matching สำหรับเสียง stream ได้ไม่ง่าย.** Stable Audio 2.5 และ AudioCraft 2 เรนเดอร์คลิปที่มีความยาวคงที่ในรอบเดียว ถ้าจะ stream ต้องแบ่งคลิปเป็นช่วงแล้ว overlap รอยต่อ ซึ่งนึกถึง sliding-window diffusion ทำให้เพิ่ม latency 100-300ms เมื่อเทียบกับโมเดล codec AR

ถ้าผลิตภัณฑ์คือ "live voice chat" หรือ "real-time music continuation" ให้เลือกเส้นทาง codec AR ถ้าเป็น "เรนเดอร์คลิป 30 วินาทีเมื่อกดส่ง" flow matching ชนะทั้งเรื่องคุณภาพและ latency รวม

## อ่านเพิ่มเติม (Further Reading)

- [Défossez et al. (2022). Encodec: High Fidelity Neural Audio Compression](https://arxiv.org/abs/2210.13438) — มาตรฐาน codec
- [Zeghidour et al. (2021). SoundStream](https://arxiv.org/abs/2107.03312) — neural audio codec ตัวแรกที่ใช้กันอย่างกว้างขวาง
- [Kumar et al. (2023). High-Fidelity Audio Compression with Improved RVQGAN (DAC)](https://arxiv.org/abs/2306.06546) — DAC
- [Wang et al. (2023). Neural Codec Language Models are Zero-Shot Text to Speech Synthesizers (VALL-E)](https://arxiv.org/abs/2301.02111) — VALL-E
- [Copet et al. (2023). Simple and Controllable Music Generation (MusicGen)](https://arxiv.org/abs/2306.05284) — MusicGen
- [Liu et al. (2023). AudioLDM 2: Learning Holistic Audio Generation with Self-supervised Pretraining](https://arxiv.org/abs/2308.05734) — AudioLDM 2
- [Stability AI (2025). Stable Audio 2.5](https://stability.ai/news-updates/stability-ai-introduces-stable-audio-25-the-first-audio-model-built-for-enterprise-sound-production-at-scale) — text-to-music ปี 2025 ด้วย flow matching
