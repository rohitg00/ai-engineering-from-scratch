# การป้องกัน Voice Anti-Spoofing และ Audio Watermarking — ASVspoof 5, AudioSeal, WaveVerify (Voice Anti-Spoofing & Audio Watermarking — ASVspoof 5, AudioSeal, WaveVerify)

> การโคลนเสียงถูกปล่อยใช้งานจริงเร็วกว่าระบบป้องกัน ระบบเสียงระดับ production ในปี 2026 ต้องมีสองอย่าง อย่างแรกคือ detector (AASIST, RawNet2) ที่จำแนกเสียงจริงกับเสียงปลอม อย่างที่สองคือ watermark (AudioSeal) ที่ยังคงอยู่แม้ผ่านการบีบอัดและการตัดต่อ ต้องทำทั้งสองอย่าง ไม่งั้นอย่าปล่อยฟีเจอร์ voice cloning

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 06 (Speaker Recognition), Phase 6 · 08 (Voice Cloning)
**Time:** ~75 minutes

## ปัญหา (The Problem)

มีการป้องกันสามแบบที่เกี่ยวข้องกัน:

1. **Anti-spoofing / deepfake detection** เมื่อได้รับไฟล์เสียงหนึ่งไฟล์ เสียงนั้นเป็นเสียงสังเคราะห์หรือเสียงจริง benchmark ของ ASVspoof (ASVspoof 2019 → 2021 → 5) คือมาตรฐานทอง
2. **Audio watermarking** ฝังสัญญาณที่ฟังไม่ออกลงในเสียงที่ถูกสร้างขึ้น เพื่อให้ detector ดึงออกมาได้ภายหลัง AudioSeal (Meta) และ WavMark คือตัวเลือกแบบเปิด
3. **Authenticated provenance** การลงลายเซ็นเข้ารหัสให้ไฟล์เสียงและ metadata ของมัน C2PA / Content Authenticity Initiative

Detection รับมือกับผู้โจมตีที่ไม่ให้ความร่วมมือ ส่วน watermarking รองรับการปฏิบัติตามกฎ เสียงที่สร้างโดย AI ควรระบุได้ว่าเป็นเสียงที่สร้างขึ้น ทั้งสองอย่างจำเป็นในปี 2026

## แนวคิด (The Concept)

![Anti-spoofing vs watermarking vs provenance — three defense layers](../assets/spoofing-watermark.svg)

### ASVspoof 5 — เบนช์มาร์กของปี 2024-2025

การเปลี่ยนแปลงใหญ่จาก edition ก่อนหน้า:

- **ข้อมูลจาก crowdsourcing** (ไม่ใช่เสียงสตูดิโอที่สะอาด) ทำให้สภาพแวดล้อมใกล้เคียงของจริง
- **ผู้พูดประมาณ 2000 คน** (เทียบกับประมาณ 100 คนก่อนหน้า)
- **อัลกอริทึมการโจมตี 32 แบบ** ได้แก่ TTS, voice conversion และ adversarial perturbation
- **สองแทร็ก** Countermeasure (CM) สำหรับการตรวจจับแบบ standalone และ Spoofing-robust ASV (SASV) สำหรับระบบ biometric

ผลลัพธ์ระดับ state-of-the-art บน ASVspoof 5 อยู่ที่ประมาณ 7.23% EER ส่วน ASVspoof 2019 LA รุ่นเก่าอยู่ที่ 0.42% EER ในการใช้งานจริง ให้คาดว่าจะได้ 5-10% EER กับคลิปจาก in-the-wild

### AASIST และ RawNet2 — ตระกูลโมเดลสำหรับ detection

**AASIST** (2021 อัปเดตจนถึงปี 2026) ใช้ graph-attention บน spectral feature ปัจจุบันเป็น SOTA ของ task countermeasure บน ASVspoof 5

**RawNet2** ใช้ convolutional front-end ที่รับ raw waveform พร้อม TDNN backbone เป็น baseline ที่เรียบง่ายกว่า และยังแข่งขันได้กับการ fine-tune

**NeXt-TDNN + SSL features** เป็นตัวแปรปี 2025 ที่รวม ECAPA-style, WavLM features และ focal loss ทำได้ 0.42% EER บน ASVspoof 2019 LA

### AudioSeal — watermark มาตรฐานของปี 2024

**AudioSeal** ของ Meta (ม.ค. 2024, v0.2 ธ.ค. 2024) มีการออกแบบหลักดังนี้:

- **Localized** ตรวจจับ watermark ทีละเฟรมที่ความละเอียดตัวอย่าง 16 kHz (1/16000 วินาที)
- **Generator กับ detector เทรนร่วมกัน** generator เรียนรู้การฝังสัญญาณที่ไม่ได้ยิน ส่วน detector เรียนรู้การหาสัญญาณนั้นผ่าน augmentation
- **Robust** ทนต่อการบีบอัด MP3 / AAC, EQ, การเปลี่ยนความเร็ว ±10% และ noise mix ที่ +10 dB SNR
- **Fast** detector ทำงานที่ 485 เท่าของ realtime เร็วกว่า WavMark 1000 เท่า
- **Capacity** payload 16 บิต (เข้ารหัส model ID, timestamp การสร้าง, user ID) ฝังได้ในทุก utterance

### WavMark

baseline แบบเปิดที่มีมาก่อน AudioSeal ใช้ invertible neural network ได้ 32 บิตต่อวินาที มีปัญหาดังนี้:

- การ sync แบบ brute-force ช้า
- ถูกลบออกได้ด้วย Gaussian noise หรือการบีบอัด MP3
- ไม่เหมาะกับการทำงานแบบ real-time

### WaveVerify (กรกฎาคม 2025)

แก้จุดอ่อนของ AudioSeal โดยเฉพาะการแก้ไขเชิงเวลา (การย้อนกลับ, การเปลี่ยนความเร็ว) ใช้ generator แบบ FiLM และ detector แบบ Mixture-of-Experts ให้ผลใกล้เคียงกับ AudioSeal ในการโจมตีมาตรฐาน และรับมือกับการตัดต่อเชิงเวลาได้

### ช่องโหว่ที่ผู้โจมตีใช้ประโยชน์

จาก AudioMarkBench: "under pitch shift, all watermarks show Bit Recovery Accuracy below 0.6, indicating near-complete removal." **การเปลี่ยน pitch คือการโจมตีที่ใช้ได้กับทุกระบบ** ไม่มี watermark ปี 2026 ตัวไหนทนต่อการปรับ pitch ที่รุนแรงได้อย่างสมบูรณ์ นี่คือเหตุผลที่ต้องใช้ detection (AASIST) ควบคู่กับ watermarking

### C2PA / Content Authenticity Initiative

ไม่ใช่เทคนิค ML แต่เป็นรูปแบบ manifest ไฟล์เสียงมี metadata ที่ลงลายเซ็นเข้ารหัสระบุเครื่องมือที่สร้าง ผู้เขียน และวันที่ Audobox และ Seamless ใช้วิธีนี้ เหมาะกับการระบุที่มา แต่ไม่ช่วยอะไรเลยถ้าผู้ไม่หวังดีเข้ารหัสไฟล์ใหม่และลบ metadata ออก

```figure
v4-audio-watermark
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: detector แบบ spectral-feature อย่างง่าย (toy)

```python
def spectral_rolloff(spec, percentile=0.85):
    cum = 0
    total = sum(spec)
    if total == 0:
        return 0
    threshold = total * percentile
    for k, v in enumerate(spec):
        cum += v
        if cum >= threshold:
            return k
    return len(spec) - 1

def is_suspicious(audio):
    spec = magnitude_spectrum(audio)
    rolloff = spectral_rolloff(spec)
    return rolloff / len(spec) > 0.92
```

เสียงสังเคราะห์มักมีพลังงานความถี่สูงที่แบนราบผิดปกติ detector ระดับ production ใช้ AASIST ไม่ได้ใช้วิธีนี้ แต่แนวคิดยังใช้ได้

### ขั้นที่ 2: ฝังและตรวจจับด้วย AudioSeal

```python
from audioseal import AudioSeal
import torch

generator = AudioSeal.load_generator("audioseal_wm_16bits")
detector = AudioSeal.load_detector("audioseal_detector_16bits")

audio = load_wav("generated.wav", sr=16000)[None, None, :]
payload = torch.tensor([[1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0]])
watermark = generator.get_watermark(audio, sample_rate=16000, message=payload)
watermarked = audio + watermark

result, decoded_payload = detector.detect_watermark(watermarked, sample_rate=16000)
# result: float in [0, 1] — probability of watermark presence
# decoded_payload: 16 bits; match against embedded payload
```

### ขั้นที่ 3: การประเมินด้วย EER

```python
def eer(real_scores, fake_scores):
    thresholds = sorted(set(real_scores + fake_scores))
    best = (1.0, 0.0)
    for t in thresholds:
        far = sum(1 for s in fake_scores if s >= t) / len(fake_scores)
        frr = sum(1 for s in real_scores if s < t) / len(real_scores)
        if abs(far - frr) < best[0]:
            best = (abs(far - frr), (far + frr) / 2)
    return best[1]
```

### ขั้นที่ 4: การเชื่อมต่อระบบจริง

```python
def safe_tts(text, voice, clone_reference=None):
    if clone_reference is not None:
        verify_consent(user_id, clone_reference)
    audio = tts_model.synthesize(text, voice)
    audio_with_wm = audioseal_embed(audio, payload=build_payload(user_id, model_id))
    manifest = c2pa_sign(audio_with_wm, user_id, timestamp=now())
    return audio_with_wm, manifest
```

ทุกการสร้างเสียงต้องส่งมอบ (1) watermark, (2) manifest ที่ลงลายเซ็น และ (3) audit log ที่เป็นไปตามนโยบายการเก็บรักษาข้อมูล

## การนำไปใช้ (Use It)

| กรณีการใช้งาน | การป้องกัน |
|----------|---------|
| ปล่อยใช้งาน TTS / voice cloning | ฝัง AudioSeal ทุก output (ขาดไม่ได้) |
| ปลดล็อกด้วยเสียง biometric | ใช้ AASIST + ECAPA ร่วมกัน พร้อม liveness challenge |
| ตรวจจับการฉ้อโกงในศูนย์บริการโทรศัพท์ | ใช้ AASIST กับตัวอย่าง 20% ของสายที่เข้ามา |
| ความถูกต้องของพอดแคสต์ | ลงลายเซ็น C2PA ตอนอัปโหลด และใช้ AudioSeal หากเป็นเสียงที่สร้างโดย AI |
| การวิจัย / เทรน detector | ชุดข้อมูล train/dev/eval ของ ASVspoof 5 |

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **มี watermark แต่ไม่เคยรัน detector** ไม่มีประโยชน์ ควรใส่ detector ไว้ใน CI ด้วย
- **Detection ที่ไม่ได้ calibrate** AASIST ที่เทรนบน ASVspoof LA จะ overfit และความแม่นยำในการใช้งานจริงจะลดลง ต้อง calibrate กับโดเมนของตัวเอง
- **ช่องโหว่จากการเปลี่ยน pitch** การเปลี่ยน pitch ที่รุนแรงจะลบ watermark ส่วนใหญ่ได้ ควรมี detection เป็นทางสำรอง
- **ลบ metadata แล้วเผยแพร่ซ้ำ** C2PA ถูกข้ามได้ง่ายมากด้วยการเข้ารหัสใหม่ ควรใช้การป้องกันแบบเข้ารหัสและ perceptual (watermark) ไปพร้อมกันเสมอ
- **ใช้ liveness เป็น detection** การให้ผู้ใช้พูดวลีสุ่ม ช่วยกัน replay attack ได้ แต่กัน real-time cloning ไม่ได้

## นำขึ้นระบบจริง (Ship It)

บันทึกเป็น `outputs/skill-spoof-defender.md` เลือก detection model, watermark, provenance manifest และ operational playbook สำหรับการ deploy ระบบสร้างเสียง

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` toy detector กับ toy watermark embed/detect บนเสียงสังเคราะห์
2. **ปานกลาง.** ติดตั้ง `audioseal` ฝัง payload 16 บิตลงใน output ของ TTS แล้ว decode ใหม่ จากนั้นทำให้เสียงเสียหายด้วย noise และวัด Bit Recovery Accuracy
3. **ยาก.** Fine-tune RawNet2 หรือ AASIST บน ASVspoof 2019 LA วัด EER แล้วทดสอบกับชุดข้อมูลที่ไม่ได้ใช้เทรนซึ่งเป็นคลิปที่สร้างด้วย F5-TTS ดูว่า OOD detection ลดลงเท่าไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|-----------------------|
| ASVspoof | เบนช์มาร์ก | การแข่งขันที่จัดทุกสองปี ปี 2024 คือ ASVspoof 5 |
| CM (countermeasure) | Detector | Classifier ที่แยกเสียงพูดจริงออกจากเสียงสังเคราะห์หรือเสียงที่ถูกแปลง |
| SASV | Speaker verif + CM | การตรวจสอบ biometric และการตรวจจับ spoof แบบรวมกัน |
| AudioSeal | watermark ของ Meta | Localized, payload 16 บิต, เร็วกว่า WavMark 485 เท่า |
| Bit Recovery Accuracy | ความอยู่รอดของ watermark | สัดส่วนของบิตใน payload ที่กู้คืนได้หลังการโจมตี |
| C2PA | Provenance manifest | metadata เข้ารหัสที่ระบุการสร้างและความเป็นเจ้าของ |
| AASIST | ตระกูล detector | Anti-spoofing แบบ graph-attention ที่เป็น SOTA |

## อ่านเพิ่มเติม (Further Reading)

- [Todisco et al. (2024). ASVspoof 5](https://dl.acm.org/doi/10.1016/j.csl.2025.101825) — เบนช์มาร์กปัจจุบัน
- [Defossez et al. (2024). AudioSeal](https://arxiv.org/abs/2401.17264) — watermark มาตรฐาน
- [Chen et al. (2025). WaveVerify](https://arxiv.org/abs/2507.21150) — detector แบบ MoE สำหรับการโจมตีเชิงเวลา
- [Jung et al. (2022). AASIST](https://arxiv.org/abs/2110.01200) — backbone การตรวจจับระดับ SOTA
- [AudioMarkBench (2024)](https://proceedings.neurips.cc/paper_files/paper/2024/file/5d9b7775296a641a1913ab6b4425d5e8-Paper-Datasets_and_Benchmarks_Track.pdf) — การประเมินความทนทาน
- [C2PA specification](https://spec.c2pa.org/specifications/specifications/2.4/index.html) — รูปแบบ provenance manifest
