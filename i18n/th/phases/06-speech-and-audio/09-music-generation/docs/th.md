# การสร้างเพลงด้วย AI — MusicGen, Stable Audio, Suno และแผ่นดินไหวด้านลิขสิทธิ์ (Music Generation — MusicGen, Stable Audio, Suno, and the Licensing Earthquake)

> การสร้างเพลงในปี 2026: Suno v5 และ Udio v4 ครองตลาดเชิงพาณิชย์; MusicGen, Stable Audio Open และ ACE-Step นำหน้าฝั่งโอเพนซอร์ส ปัญหาเชิงเทคนิคส่วนใหญ่ถูกแก้ได้แล้ว ส่วนปัญหาด้านกฎหมาย (การยอมความของ Warner Music มูลค่า 500 ล้านดอลลาร์ และการยอมความของ UMG) ได้เปลี่ยนโฉมวงการในช่วงปี 2025-2026

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 02 (Spectrograms), Phase 4 · 10 (Diffusion Models)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ข้อความ → คลิปเพลงความยาว 30 วินาทีถึง 4 นาที พร้อมเนื้อร้อง เสียงร้อง และโครงสร้างเพลง มีปัญหาย่อยสามข้อ:

1. **การสร้างดนตรีบรรเลง.** ข้อความเช่น "กลองลูฟาย ฮิปฮอป พร้อมคีย์บอร์ดเสียงอุ่น" → เสียง MusicGen, Stable Audio, AudioLDM
2. **การสร้างเพลง (มีเสียงร้องและเนื้อร้อง).** "เพลงคันทรีเกี่ยวกับคืนฝนตกที่เท็กซัส" → เพลงทั้งเพลง Suno, Udio, YuE, ACE-Step
3. **การสร้างแบบมีเงื่อนไข / ควบคุมได้.** ขยายคลิปที่มีอยู่, สร้างท่อนบริดจ์ใหม่, เปลี่ยนแนวเพลง, แยกสเต็ม (stem separation) หรือ inpainting ฟีเจอร์ inpainting + stem separation ของ Udio คือสิ่งที่ต้องทำให้ได้ในปี 2026

## แนวคิด (The Concept)

![Music generation: token-LM vs diffusion, the 2026 model map](../assets/music-generation.svg)

### Token LM บนโทเค็นของ neural codec

**MusicGen** ของ Meta (2023, MIT) และอนุพันธ์อีกหลายตัว: ปรับเงื่อนไขด้วย embedding ของข้อความ/ทำนอง ทำนายโทเค็น EnCodec แบบ autoregressive (32 kHz, 4 codebook) แล้วถอดรหัสด้วย EnCodec ขนาด 300M - 3.3B พารามิเตอร์ เป็น baseline ที่แข็งแรง แต่มีปัญหาเมื่อเกิน 30 วินาที

**ACE-Step** (โอเพนซอร์ส, รุ่น 4B XL เปิดตัวเดือนเมษายน 2026) ขยายแนวคิดนี้ให้สร้างเพลงเต็มเพลงโดยอิงเนื้อร้อง เป็นสิ่งที่ใกล้เคียง Suno ที่สุดในชุมชนโอเพนซอร์ส

### Diffusion บน mel หรือ latent

**Stable Audio (2023)** และ **Stable Audio Open (2024)**: latent diffusion บนเสียงที่ถูกบีบอัด เก่งเรื่องลูป การออกแบบเสียง และเท็กซ์เจอร์เสียงบรรยากาศ แต่ไม่ค่อยดีกับเพลงเต็มที่มีโครงสร้างชัดเจน

**AudioLDM / AudioLDM2**: text-to-audio ผ่าน latent diffusion แบบ T2I ขยายไปสู่ดนตรี เอฟเฟกต์เสียง และเสียงพูด

### แบบไฮบริด (ระดับโปรดักชัน) — Suno, Udio, Lyria

น้ำหนักโมเดลเป็นแบบปิด น่าจะเป็น AR codec LM ร่วมกับ vocoder แบบ diffusion ที่มี head เฉพาะสำหรับเสียงร้อง กลอง และทำนอง Suno v5 (2026) เป็นผู้นำด้านคุณภาพด้วยค่า ELO 1293 Udio v4 เพิ่ม inpainting + stem separation (แยกดาวน์โหลดเบส กลอง และเสียงร้องได้แยกกัน)

### การประเมินผล

- **FAD (Fréchet Audio Distance).** ระยะห่างระดับ embedding ระหว่างการกระจายของเสียงที่สร้างกับเสียงจริง โดยใช้ฟีเจอร์จาก VGGish หรือ PANNs ยิ่งต่ำยิ่งดี MusicGen small: 4.5 FAD บน MusicCaps; SOTA ประมาณ 3.0
- **Musicality (เชิงอัตนัย).** ความชอบของมนุษย์ Suno v5 ELO 1293 นำอยู่
- **Text-audio alignment.** คะแนน CLAP ระหว่างพรอมต์กับ output
- **ข้อบกพร่องด้านความเป็นดนตรี.** การเปลี่ยนจังหวะที่ไม่ตรงบีต เสียงร้องเลื่อนไปจากวลีเดิม และโครงสร้างหายไปเมื่อเกิน 30 วินาที

## แผนที่โมเดลปี 2026 (2026 model map)

| โมเดล | พารามิเตอร์ | ความยาว | เสียงร้อง | ใบอนุญาต |
|-------|--------|--------|--------|---------|
| MusicGen-large | 3.3B | 30 วินาที | ไม่มี | MIT |
| Stable Audio Open | 1.2B | 47 วินาที | ไม่มี | Stability ห้ามใช้เชิงพาณิชย์ |
| ACE-Step XL (เม.ย. 2026) | 4B | &gt; 2 นาที | มี | Apache-2.0 |
| YuE | 7B | &gt; 2 นาที | มี, หลายภาษา | Apache-2.0 |
| Suno v5 (ปิด) | ? | 4 นาที | มี, ELO 1293 | เชิงพาณิชย์ |
| Udio v4 (ปิด) | ? | 4 นาที | มี + stems | เชิงพาณิชย์ |
| Google Lyria 3 (ปิด) | ? | เรียลไทม์ | มี | เชิงพาณิชย์ |
| MiniMax Music 2.5 | ? | 4 นาที | มี | API เชิงพาณิชย์ |

## ภูมิทัศน์ทางกฎหมาย (2025-2026) (The legal landscape (2025-2026))

- **การยอมความระหว่าง Warner Music กับ Suno.** มูลค่า 500 ล้านดอลลาร์ ปัจจุบัน WMG มีอำนาจกำกับดูแลเรื่องความคล้ายเสียงที่สร้างด้วย AI สิทธิ์ดนตรี และเพลงที่ผู้ใช้สร้างบน Suno การยอมความของ UMG กับ Udio มีลักษณะคล้ายกัน
- **EU AI Act** และ **California SB 942**: เพลงที่สร้างด้วย AI ต้องแจ้งให้ทราบ
- **Riffusion / MusicGen** ภายใต้ MIT ไม่มีภาระด้านการปฏิบัติตามกฎ แต่ก็ไม่มีเสียงร้องเชิงพาณิชย์

รูปแบบที่ปลอดภัยสำหรับการนำขึ้นใช้งาน:

1. สร้างเฉพาะดนตรีบรรเลง (MusicGen, Stable Audio Open, output ที่เป็น MIT/CC0)
2. ใช้ API เชิงพาณิชย์ (Suno, Udio, ElevenLabs Music) พร้อมใบอนุญาตต่อการสร้างแต่ละครั้ง
3. เทรนบนแคตตาล็อกที่เป็นของตนเองหรือได้รับใบอนุญาต (องค์กรส่วนใหญ่มักลงเอยที่แนวทางนี้)
4. ติดแท็กผลลัพธ์ด้วยลายน้ำและ metadata

```figure
sp-codec-tokens
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: สร้างเพลงด้วย MusicGen

```python
from audiocraft.models import MusicGen
import torchaudio

model = MusicGen.get_pretrained("facebook/musicgen-small")
model.set_generation_params(duration=10)
wav = model.generate(["upbeat synthwave with driving drums, 128 BPM"])
torchaudio.save("out.wav", wav[0].cpu(), 32000)
```

มีสามขนาด: `small` (300M, เร็ว), `medium` (1.5B), `large` (3.3B) ขนาด small เพียงพอสำหรับการทดสอบว่าไอเดียใช้ได้หรือไม่

### ขั้นที่ 2: การควบคุมด้วยทำนอง

```python
melody, sr = torchaudio.load("humming.wav")
wav = model.generate_with_chroma(
    ["jazz piano cover"],
    melody.squeeze(),
    sr,
)
```

MusicGen-melody รับ chromagram และคงทำนองไว้ขณะเปลี่ยนทิมเบอร์ มีประโยชน์กับกรณีอย่าง "ขอทำนองนี้ในรูปแบบสตริงควอเต็ต"

### ขั้นที่ 3: ประเมินผลด้วย FAD

```python
from frechet_audio_distance import FrechetAudioDistance
fad = FrechetAudioDistance()

fad.get_fad_score("generated_folder/", "reference_folder/")
```

คำนวณระยะห่าง embedding ของ VGGish มีประโยชน์สำหรับการทดสอบ regression ระดับแนวเพลง แต่ไม่ใช่สิ่งที่ใช้แทนผู้ฟังที่เป็นมนุษย์ได้

### ขั้นที่ 4: เพิ่มเข้าสู่เวิร์กโฟลว์ LLM-music

นำมารวมกับแนวคิดจากบทเรียนที่ 7-8:

```python
prompt = "Write a 30-second jazz loop. Describe the drums, bass, and piano voicing."
description = llm.complete(prompt)
music = musicgen.generate([description], duration=30)
```

## นำไปใช้งาน (Use It)

| เป้าหมาย | สแต็ก |
|------|-------|
| การออกแบบเสียงดนตรีบรรเลง | Stable Audio Open |
| เกม / ดนตรีแบบปรับตามสถานการณ์ | Google Lyria RealTime (ปิด) |
| เพลงเต็มพร้อมเสียงร้อง (เชิงพาณิชย์) | Suno v5 หรือ Udio v4 พร้อมใบอนุญาตที่ชัดเจน |
| เพลงเต็มพร้อมเสียงร้อง (โอเพนซอร์ส) | ACE-Step XL หรือ YuE |
| จิงเกิลโฆษณาสั้น | MusicGen ที่ควบคุมด้วยทำนองจากตัวอย่างที่ฮัมไว้ |
| ฉากหลังของมิวสิกวิดีโอ | MusicGen + Stable Video Diffusion |

## กับดักที่ยังพบในการใช้งานจริงปี 2026 (Pitfalls that still ship in 2026)

- **พรอมต์ที่ใช้เลี่ยงลิขสิทธิ์.** "เพลงในสไตล์ของ Taylor Swift" — Suno/Udio เชิงพาณิชย์กรองพรอมต์เหล่านี้แล้ว แต่โมเดลโอเพนซอร์สไม่ได้กรอง ให้เพิ่มรายการกรองของคุณเอง
- **การวนซ้ำ / การเลื่อนไปเมื่อเกิน 30 วินาที.** โมเดล AR มักวนลูป ให้ใช้ crossfade ระหว่างการสร้างหลายครั้ง หรือใช้ ACE-Step เพื่อให้โครงสร้างสอดคล้องกัน
- **การเลื่อนของจังหวะ (tempo drift).** โมเดลมักหลุดจาก BPM ให้ใส่แท็ก BPM ในพรอมต์ และกรองภายหลังด้วย `beat_track` ของ librosa
- **ความชัดของเสียงร้อง.** Suno ทำได้ดีเยี่ยม ส่วนโมเดลโอเพนซอร์สมักเบลอคำ หากเนื้อร้องสำคัญ ให้ใช้ API เชิงพาณิชย์หรือ fine-tune
- **เอาต์พุตโมโน.** โมเดลโอเพนซอร์สสร้างเสียงโมโนหรือสเตอริโอปลอม ให้อัปเกรดด้วยการสร้างสเตอริโอที่เหมาะสม (ezst, stereo diffusion ของ Cartesia)

## นำขึ้นระบบจริง (Ship It)

บันทึกเป็น `outputs/skill-music-designer.md` เลือกโมเดล กลยุทธ์ใบอนุญาต แผนความยาวและโครงสร้าง และ metadata สำหรับการแจ้งให้ทราบ สำหรับการนำระบบสร้างเพลงขึ้นใช้งาน

## แบบฝึกหัด (Exercises)

1. **ระดับง่าย.** รัน `code/main.py` สคริปต์นี้จะสร้างคอร์ดโปรเกรสชันและรูปแบบกลองออกมาเป็นสัญลักษณ์ ASCII เป็นการ์ตูนของการสร้างเพลง หากต้องการ ให้เล่นผ่าน MIDI renderer ตัวใดก็ได้
2. **ระดับกลาง.** ติดตั้ง `audiocraft` สร้างคลิปความยาว 10 วินาทีจากพรอมต์แนวเพลง 4 แนวด้วย MusicGen-small แล้ววัด FAD เทียบกับชุดแนวเพลงอ้างอิง
3. **ระดับยาก.** ใช้ ACE-Step (หรือ MusicGen-melody) สร้างทำนองเดียวกันสามเวอร์ชันด้วยพรอมต์ทิมเบอร์ที่ต่างกัน แล้วคำนวณความคล้ายของ CLAP กับพรอมต์เพื่อตรวจสอบความสอดคล้อง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| FAD | Audio FID | ระยะ Fréchet ระหว่างการกระจายของ embedding ของเสียงจริงกับเสียงที่สร้าง |
| Chromagram | ทำนองในรูปแบบ pitch | เวกเตอร์ 12 มิติต่อเฟรม เป็น input ของการควบคุมด้วยทำนอง |
| Stems | แทร็กเครื่องดนตรี | เบส กลอง เสียงร้อง และทำนองที่แยกออกมาเป็นไฟล์ WAV |
| Inpainting | สร้างท่อนนั้นใหม่ | ปิดบังช่วงเวลาหนึ่ง โมเดลจะสร้างเฉพาะช่วงนั้นใหม่ |
| CLAP | CLIP ของข้อความ-เสียง | embedding แบบ contrastive ของเสียงและข้อความ ใช้ประเมิน text-audio alignment |
| EnCodec | codec ของดนตรี | neural codec ของ Meta ที่ MusicGen ใช้ 32 kHz, 4 codebook |

## อ่านเพิ่มเติม (Further Reading)

- [Copet et al. (2023). MusicGen](https://arxiv.org/abs/2306.05284) — เบนช์มาร์กแบบ autoregressive โอเพนซอร์ส
- [Evans et al. (2024). Stable Audio Open](https://arxiv.org/abs/2407.14358) — ตัวเลือกเริ่มต้นสำหรับการออกแบบเสียง
- [ACE-Step](https://github.com/ace-step/ACE-Step) — ตัวสร้างเพลงเต็มแบบโอเพนซอร์ส 4B เดือนเมษายน 2026
- [Suno v5 platform docs](https://suno.com) — ผู้นำด้านคุณภาพเชิงพาณิชย์
- [AudioLDM2](https://arxiv.org/abs/2308.05734) — latent diffusion สำหรับดนตรีและเอฟเฟกต์เสียง
- [WMG-Suno settlement coverage](https://www.musicbusinessworldwide.com/warner-music-group-settles-with-suno-strikes-first-of-its-kind-deal-with-ai-song-generator/) — บรรทัดฐานเมื่อ พ.ย. 2025
