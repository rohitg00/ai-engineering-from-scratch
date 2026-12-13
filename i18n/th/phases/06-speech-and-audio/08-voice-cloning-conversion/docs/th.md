# การโคลนเสียงและการแปลงเสียง (Voice Cloning & Voice Conversion)

> การโคลนเสียงคืออ่านข้อความของคุณด้วยเสียงของคนอื่น การแปลงเสียงคือเปลี่ยนเสียงของคุณให้เป็นเสียงของคนอื่นโดยยังคงเนื้อหาที่คุณพูดไว้ ทั้งสองอย่างอาศัยการแยกส่วนเดียวกัน คือแยกตัวตนของผู้พูดออกจากเนื้อหา

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 06 (Speaker Recognition), Phase 6 · 07 (TTS)
**Time:** ~75 minutes

## ปัญหา (The Problem)

ในปี 2026 คลิปเสียงความยาว 5 วินาทีก็เพียงพอที่จะสร้างเสียงโคลนคุณภาพสูงของใครก็ได้ด้วย GPU ทั่วไป ElevenLabs, F5-TTS, OpenVoice v2 และ VoiceBox ล้วนรองรับการโคลนแบบ zero-shot หรือ few-shot เทคโนโลยีนี้เป็นทั้งประโยชน์ (TTS เพื่อการเข้าถึง การพากย์เสียง เสียงสำหรับผู้ช่วยด้านความพิการ) และเป็นอาวุธ (สายโทรศัพท์หลอกลวง deepfake การเมือง การขโมยทรัพย์สินทางปัญญา)

งานสองอย่างที่เกี่ยวข้องกันมาก:

- **การโคลนเสียง (ฝั่ง TTS):** ข้อความ + เสียงอ้างอิง 5 วินาที → เสียงที่ออกมาเป็นเสียงนั้น
- **การแปลงเสียง (ฝั่งการพูด):** เสียงต้นทาง (บุคคล A พูดว่า X) + เสียงอ้างอิงของบุคคล B → เสียงที่เป็น B พูดว่า X

ทั้งสองงานแยกรูปคลื่นออกเป็น (เนื้อหา, ผู้พูด, prosody) แล้วประกอบเนื้อหาจากแหล่งหนึ่งเข้ากับผู้พูดจากอีกแหล่งหนึ่ง

ข้อจำกัดหลักที่คุณต้องส่งมอบภายใต้ในปี 2026: **การใส่ watermark และด่านยินยอมเป็นข้อบังคับทางกฎหมายในสหภาพยุโรป (AI Act บังคับใช้ในเดือนสิงหาคม 2026) และในรัฐแคลิฟอร์เนีย (AB 2905 มีผลในปี 2025)** pipeline ของคุณต้องปล่อย watermark ที่ฟังไม่ได้ และต้องปฏิเสธการโคลนที่ไม่ได้รับความยินยอม

## แนวคิด (The Concept)

![Voice cloning vs conversion: factorize, swap speaker, recombine](../assets/voice-cloning.svg)

**Zero-shot cloning** ส่งคลิป 5 วินาทีให้โมเดลที่ถูกเทรนมาจากผู้พูดหลายพันคน speaker encoder จะแปลงคลิปนั้นเป็น speaker embedding จากนั้น TTS decoder จะรับ embedding นั้นพร้อมข้อความเป็นเงื่อนไข

ใช้โดย: F5-TTS (2024), YourTTS (2022), XTTS v2 (2024), OpenVoice v2 (2024)

**Few-shot fine-tuning** อัดเสียงของเป้าหมาย 5-30 นาที แล้ว fine-tune โมเดลพื้นฐานด้วย LoRA ประมาณหนึ่งชั่วโมง คุณภาพจะก้าวจาก "ใช้ได้" ไปเป็น "แยกไม่ออก" Coqui และ ElevenLabs รองรับรูปแบบนี้ ส่วนชุมชนใช้กับ F5-TTS

**Voice conversion (VC)** มีสองตระกูล:

- **Recognition-synthesis** ใช้โมเดลคล้าย ASR เพื่อดึงการแทนเนื้อหา (เช่น soft phoneme posteriors หรือ PPG) แล้วสังเคราะห์ใหม่ด้วย speaker embedding ของเป้าหมาย ทนต่อภาษาและสำเนียงได้ดี ใช้โดย KNN-VC (2023), Diff-HierVC (2023)
- **Disentanglement** เทรน autoencoder ที่แยกเนื้อหา ผู้พูด และ prosody ออกจากกันใน latent space ที่คอขวด แล้วสลับ speaker embedding ตอน inference คุณภาพต่ำกว่าแต่เร็วกว่า ใช้โดย AutoVC (2019), VITS-VC variants

**การโคลนด้วย neural codec (2024 เป็นต้นไป)** VALL-E, VALL-E 2, NaturalSpeech 3, VoiceBox จัดการเสียงเป็น discrete token จาก SoundStream / EnCodec แล้วเทรนโมเดล autoregressive ขนาดใหญ่หรือ flow-matching บน codec token คุณภาพเทียบเท่า ElevenLabs กับพรอมต์สั้น ๆ

### เรื่องจริยธรรม ไม่ใช่ของเสริมภายหลัง

**Watermarking** PerTh (Perth) และ SilentCipher (2024) ฝัง ID ขนาดประมาณ 16-32 บิตลงในเสียงโดยที่หูไม่รู้สึก ทนต่อการเข้ารหัสซ้ำ การสตรีม และการแก้ไขทั่วไป มีโอเพนซอร์สที่พร้อมใช้งานจริงในระดับ production

**Consent gates** ต้องจับคู่ทุก output ที่โคลนกับ consent record ที่ตรวจสอบได้ เช่น "ฉัน Rohit เมื่อวันที่ 2026-04-22 อนุญาตให้ใช้เสียงนี้เพื่อวัตถุประสงค์ X" เก็บไว้ใน log ที่ตรวจจับการแก้ไขได้

**Detection** AASIST, RawNet2 และ Wav2Vec2-AASIST ใช้เป็น detector ได้ ความท้าทาย ASVspoof 2025 รายงาน EER 0.8–2.3% สำหรับ detector ระดับ state-of-the-art เมื่อเทียบกับ output จาก ElevenLabs, VALL-E 2 และ Bark

### ตัวเลข (2026)

| โมเดล | Zero-shot? | SECS (ความคล้ายเป้าหมาย) | WER (intel.) | พารามิเตอร์ |
|-------|-----------|--------------------|--------------|--------|
| F5-TTS | Yes | 0.72 | 2.1% | 335M |
| XTTS v2 | Yes | 0.65 | 3.5% | 470M |
| OpenVoice v2 | Yes | 0.70 | 2.8% | 220M |
| VALL-E 2 | Yes | 0.77 | 2.4% | 370M |
| VoiceBox | Yes | 0.78 | 2.1% | 330M |

SECS > 0.70 โดยทั่วไปผู้ฟังส่วนใหญ่แยกไม่ออกจากเป้าหมาย

```figure
sp-voice-factorize
```

## สร้างเลย (Build It)

### ขั้นที่ 1: แยกส่วนด้วย recognition-synthesis (เดโมเฉพาะโค้ดใน main.py)

```python
def clone_pipeline(ref_audio, text, target_embedder, tts_model):
    speaker_emb = target_embedder.encode(ref_audio)
    mel = tts_model(text, speaker=speaker_emb)
    return vocoder(mel)
```

แนวคิดเรียบง่าย ส่วนที่หนักจริง ๆ คือ `tts_model` และ speaker encoder

### ขั้นที่ 2: โคลนแบบ zero-shot ด้วย F5-TTS

```python
from f5_tts.api import F5TTS
tts = F5TTS()
wav = tts.infer(
    ref_file="rohit_5s.wav",
    ref_text="The quick brown fox jumps over the lazy dog.",
    gen_text="Please add milk and bread to my list.",
)
```

transcript ของเสียงอ้างอิงต้องตรงกับเสียงทุกคำ ถ้าไม่ตรง การจัดแนวจะพัง

### ขั้นที่ 3: แปลงเสียงด้วย KNN-VC

```python
import torch
from knnvc import KNNVC  # 2023 model, https://github.com/bshall/knn-vc
vc = KNNVC.load("wavlm-base-plus")
out_wav = vc.convert(source="my_voice.wav", target_pool=["alice_1.wav", "alice_2.wav"])
```

KNN-VC ใช้ WavLM ดึง embedding รายเฟรมของเสียงต้นทางและกลุ่มเสียงเป้าหมาย แล้วแทนที่แต่ละเฟรมของต้นทางด้วยเฟรมที่ใกล้ที่สุดในกลุ่ม เป็นวิธี non-parametric ใช้เสียงเป้าหมายแค่หนึ่งนาทีก็ทำงานได้

### ขั้นที่ 4: ฝัง watermark

```python
from silentcipher import SilentCipher
sc = SilentCipher(model="2024-06-01")
payload = b"consent_id:abc123;ts:1745353200"
watermarked = sc.embed(wav, sr=24000, message=payload)
detected = sc.detect(watermarked, sr=24000)   # returns payload bytes
```

payload ประมาณ 32 บิต ตรวจจับได้หลังจากเข้ารหัสซ้ำเป็น MP3 และหลังจากเพิ่ม noise เล็กน้อย

### ขั้นที่ 5: ด่านยินยอม

```python
def cloned_inference(text, ref_audio, consent_record):
    assert verify_signature(consent_record), "Signed consent required"
    assert consent_record["speaker_id"] == hash_speaker(ref_audio)
    wav = tts.infer(ref_file=ref_audio, gen_text=text)
    wav = watermark(wav, payload=consent_record["id"])
    return wav
```

## การใช้งาน (Use It)

stack ปี 2026:

| สถานการณ์ | เลือกใช้ |
|-----------|------|
| โคลนแบบ zero-shot 5 วินาที โอเพนซอร์ส | F5-TTS หรือ OpenVoice v2 |
| การโคลนระดับ production เชิงพาณิชย์ | ElevenLabs Instant Voice Clone v2.5 |
| การแปลงเสียง (การเขียนเสียงใหม่) | KNN-VC หรือ Diff-HierVC |
| fine-tune สำหรับผู้พูดจำนวนมาก | StyleTTS 2 + speaker adapter |
| การโคลนข้ามภาษา | XTTS v2 หรือ VALL-E X |
| การตรวจจับ deepfake | Wav2Vec2-AASIST |

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **transcript ของเสียงอ้างอิงไม่ตรง** F5-TTS และโมเดลที่คล้ายกันต้องการให้ข้อความอ้างอิงตรงกับเสียงอ้างอิงทุกตัวอักษร รวมถึงเครื่องหมายวรรคตอน
- **เสียงอ้างอิงมีก้อง** เสียงสะท้อนทำลายการโคลน ควรอัดในห้องที่ไม่มีเสียงสะท้อนและใช้ไมค์ระยะใกล้
- **อารมณ์ไม่ตรงกัน** ถ้าเสียงอ้างอิงเป็นอารมณ์ "ร่าเริง" โมเดลจะโคลนทุกอย่างออกมาร่าเริง ให้ทำให้อารมณ์ของเสียงอ้างอิงตรงกับการใช้งานเป้าหมาย
- **ภาษารั่วไหล** การโคลนผู้พูดภาษาอังกฤษแล้วสั่งให้โมเดลพูดภาษาฝรั่งเศส มักยังคงมีสำเนียงเดิมติดมาด ให้ใช้โมเดลข้ามภาษา (XTTS, VALL-E X)
- **ไม่มี watermark** ไม่สามารถส่งมอบในสหภาพยุโรปได้ตามกฎหมายตั้งแต่สิงหาคม 2026

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-voice-cloner.md` ออกแบบ pipeline การโคลนหรือการแปลงเสียงที่มี consent gate + watermark + เป้าหมายคุณภาพ

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` เดโมแสดงการสลับ speaker embedding โดยคำนวณ cosine ระหว่าง "ผู้พูด" สองคนก่อนและหลังการสลับ
2. **ปานกลาง** ใช้ OpenVoice v2 โคลนเสียงของคุณเอง วัด SECS ระหว่างเสียงอ้างอิงกับเสียงโคลน และวัด CER ด้วย Whisper
3. **ยาก** ใส่ watermark SilentCipher ให้กับเสียงโคลน 20 ชุด เข้ารหัสและถอดรหัสด้วย MP3 128 kbps แล้วตรวจจับ payload รายงาน bit-accuracy

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Zero-shot clone | 5 วินาทีก็พอ | โมเดลที่เทรนไว้แล้ว + speaker embedding ไม่มีการเทรนเพิ่ม |
| PPG | Phonetic posteriorgram | posterior ของ ASR รายเฟรม ใช้เป็นการแทนเนื้อหาที่ไม่ขึ้นกับภาษา |
| KNN-VC | การแปลงแบบเพื่อนบ้านใกล้สุด | แทนที่แต่ละเฟรมต้นทางด้วยเฟรมที่ใกล้ที่สุดในกลุ่มเป้าหมาย |
| Neural codec TTS | แบบ VALL-E | โมเดล AR บน token ของ EnCodec/SoundStream |
| Watermark | ลายเซ็นที่หูไม่ได้ยิน | บิตที่ฝังในเสียง อยู่รอดหลังการเข้ารหัสซ้ำ |
| SECS | ความเที่ยงตรงของการโคลน | cosine ระหว่าง speaker embedding ของเป้าหมายกับเสียงโคลน |
| AASIST | ตัวตรวจจับ deepfake | โมเดล anti-spoof ตรวจจับเสียงที่สังเคราะห์ขึ้น |

## อ่านเพิ่มเติม (Further Reading)

- [Chen et al. (2024). F5-TTS](https://arxiv.org/abs/2410.06885) — การโคลนแบบ zero-shot ระดับ SOTA ที่เป็นโอเพนซอร์ส
- [Baevski et al. / Microsoft (2023). VALL-E](https://arxiv.org/abs/2301.02111) และ [VALL-E 2 (2024)](https://arxiv.org/abs/2406.05370) — TTS แบบ neural codec
- [Qian et al. (2019). AutoVC](https://arxiv.org/abs/1905.05879) — การแปลงเสียงแบบ disentanglement
- [Baas, Waubert de Puiseau, Kamper (2023). KNN-VC](https://arxiv.org/abs/2305.18975) — VC แบบ retrieval
- [SilentCipher (2024) — Audio Watermarking](https://github.com/sony/silentcipher) — audio watermark 32 บิตที่พร้อมใช้งานจริง
- [ผลลัพธ์ ASVspoof 2025](https://www.asvspoof.org/) — การแข่งขันระหว่าง detector กับ synthesizer อัปเดตปี 2026
