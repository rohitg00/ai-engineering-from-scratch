# การจดจำและการยืนยันตัวผู้พูด (Speaker Recognition & Verification)

> ASR ถามว่า "พูดอะไร" ส่วน speaker recognition ถามว่า "ใครเป็นคนพูด" คณิตศาสตร์ที่ใช้เหมือนกัน คือ embedding กับ cosine แต่การตัดสินใจในระบบจริงทุกครั้งขึ้นอยู่กับตัวเลข EER เพียงตัวเดียว

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 02 (Spectrograms & Mel), Phase 5 · 22 (Embedding Models)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ผู้ใช้พูดวลีรหัสผ่านออกมา คุณอยากรู้ว่า นี่คือคนที่เขาอ้างว่าเป็นจริงหรือไม่ (*verification*, 1:1) หรือเป็นคนแรกในฐานข้อมูล enrollment ของคุณ (*identification*, 1:N) หรือไม่ใช่ทั้งสองอย่าง คือเป็นผู้พูดที่ไม่รู้จัก (*open-set*)

ก่อนปี 2018 ใช้ GMM-UBM + i-vectors ได้ EER ที่ยอมรับได้ แต่เปราะมากเมื่อช่องทางเสียงเปลี่ยน (โทรศัพท์กับแล็ปท็อป) และเมื่ออารมณ์ของผู้พูดเปลี่ยน ช่วงปี 2018–2022 ใช้ x-vectors (backbone เป็น TDNN ที่เทรนด้วย angular margin) ตั้งแต่ปี 2022 เป็นต้นมามี ECAPA-TDNN และ embedding จาก WavLM-large ถึงปี 2026 สาขานี้ถูกครองด้วยโมเดลสามตัวและเมตริกหนึ่งตัว

เมตริกนั้นคือ **EER** หรือ Equal Error Rate ตั้ง threshold การตัดสินใจให้ False Accept Rate เท่ากับ False Reject Rate จุดที่สองค่าตัดกันคือ EER ทุกงานวิจัย ทุก leaderboard และทุกการจัดซื้อจะใช้ค่านี้

## แนวคิด (The Concept)

![Enrollment + verification pipeline with embedding + cosine + EER](../assets/speaker-verification.svg)

**ไปป์ไลน์** ขั้น enrollment คือบันทึกเสียงของผู้พูดเป้าหมาย 5–30 วินาที แล้วคำนวณ embedding ที่มีมิติคงที่ (192 มิติสำหรับ ECAPA-TDNN, 256 มิติสำหรับ WavLM-large) ขั้น verification คือหา embedding ของเสียงทดสอบ คำนวณ cosine similarity แล้วเทียบกับ threshold

**ECAPA-TDNN (2020 ยังคงครองตลาดในปี 2026)** ชื่อย่อมาจาก Emphasized Channel Attention, Propagation and Aggregation - Time-Delay Neural Network ประกอบด้วยบล็อก 1D conv ที่มี squeeze-excitation, multi-head attention pooling แล้วต่อด้วย linear layer ให้ได้ 192 มิติ เทรนบน VoxCeleb 1+2 (ผู้พูด 2,700 คน, 1.1 ล้าน utterance) โดยใช้ loss แบบ Additive Angular Margin (AAM-softmax)

**WavLM-SV (2022 เป็นต้นไป)** นำ backbone SSL WavLM-large ที่เทรนมาแล้วมา fine-tune ด้วย AAM loss คุณภาพสูงกว่า แต่ช้ากว่า และมีขนาดกว่า 300 MB เทียบกับ 15 MB

**x-vector (baseline)** คือ TDNN บวก statistics pooling เป็นโมเดลคลาสสิกและยังมีประโยชน์บน CPU หรืออุปกรณ์ edge

**AAM-softmax** คือ softmax มาตรฐานที่เพิ่ม margin `m` ในพื้นที่เชิงมุม `cos(θ + m)` สำหรับคลาสที่ถูกต้อง ทำให้คลาสต่าง ๆ แยกจากกันทางมุม ค่าทั่วไปคือ `m=0.2` และ scale `s=30`

### การให้คะแนน

- **Cosine** ระหว่าง embedding ของ enrollment กับ embedding ของการทดสอบ ตัดสินด้วย threshold
- **PLDA (Probabilistic LDA)** ฉาย embedding ลงในพื้นที่แฝงที่การเป็นผู้พูดคนเดียวกันกับคนละคนมี likelihood ratio ในรูปแบบปิด ใช้เพิ่มจาก cosine ช่วยลด EER ได้ 10–20% เป็นมาตรฐานก่อนปี 2020 ปัจจุบันใช้เฉพาะในระบบแบบ closed-set
- **Score normalization** ได้แก่ `S-norm` หรือ `AS-norm` คือ normalize คะแนนแต่ละค่าเทียบกับ cohort ของค่าเฉลี่ยและส่วนเบี่ยงเบนมาตรฐานของ imposter จำเป็นมากสำหรับการประเมินข้ามโดเมน

### ตัวเลขที่ควรรู้ (2026)

| โมเดล | VoxCeleb1-O EER | พารามิเตอร์ | Throughput (A100) |
|-------|-----------------|-------------|-------------------|
| x-vector (คลาสสิก) | 3.10% | 5 M | 400× RT |
| ECAPA-TDNN | 0.87% | 15 M | 200× RT |
| WavLM-SV large | 0.42% | 316 M | 20× RT |
| Pyannote 3.1 segmentation + embedding | 0.65% | 6 M | 100× RT |
| ReDimNet (2024) | 0.39% | 24 M | 100× RT |

### Diarization

"ใครพูดเมื่อไหร่" ในคลิปที่มีผู้พูดหลายคน ไปป์ไลน์คือ VAD → แบ่ง segment → embed แต่ละ segment → cluster (agglomerative หรือ spectral) → ทำให้ขอบเขตเรียบขึ้น สแตกสมัยใหม่คือ `pyannote.audio` 3.1 ซึ่งรวม speaker segmentation, embedding และ clustering ไว้ในการเรียกเพียงครั้งเดียว DER ระดับ SOTA ปี 2026 บน AMI อยู่ที่ราว 15% (ลดลงจาก 23% ในปี 2022)

```figure
sp-eer-crossover
```

## สร้างเอง (Build It)

### ขั้นที่ 1: embedding ของเล่นจากสถิติ MFCC

```python
def embed_mfcc_stats(signal, sr):
    frames = featurize_mfcc(signal, sr, n_mfcc=13)
    mean = [sum(f[i] for f in frames) / len(frames) for i in range(13)]
    std = [
        math.sqrt(sum((f[i] - mean[i]) ** 2 for f in frames) / len(frames))
        for i in range(13)
    ]
    return mean + std  # 26-d
```

ยังห่างจาก SOTA มาก ใช้เพื่อการสอนเท่านั้น `code/main.py` ใช้โค้ดนี้เป็นต้นแบบพิสูจน์แนวคิดบนข้อมูลผู้พูดสังเคราะห์

### ขั้นที่ 2: cosine similarity และ threshold

```python
def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    return dot / (na * nb) if na and nb else 0.0

def verify(enroll, test, threshold=0.75):
    return cosine(enroll, test) >= threshold
```

### ขั้นที่ 3: คำนวณ EER จากคู่ similarity

```python
def eer(same_scores, diff_scores):
    thresholds = sorted(set(same_scores + diff_scores))
    best = (1.0, 1.0, 0.0)  # (fa, fr, threshold)
    for t in thresholds:
        fr = sum(1 for s in same_scores if s < t) / len(same_scores)
        fa = sum(1 for s in diff_scores if s >= t) / len(diff_scores)
        if abs(fa - fr) < abs(best[0] - best[1]):
            best = (fa, fr, t)
    return (best[0] + best[1]) / 2, best[2]
```

ฟังก์ชันคืนค่า (eer, threshold_at_eer) ให้รายงานทั้งสองค่า

### ขั้นที่ 4: ใช้งานจริงด้วย SpeechBrain

```python
from speechbrain.pretrained import EncoderClassifier

clf = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb")

# enroll: average the embeddings of 3-5 clean samples
enroll = torch.stack([clf.encode_batch(load(x)) for x in enrollment_clips]).mean(0)
# verify
score = clf.similarity(enroll, clf.encode_batch(load("test.wav"))).item()
verdict = score > 0.25   # ECAPA typical threshold; tune on your data
```

### ขั้นที่ 5: diarize ด้วย pyannote

```python
from pyannote.audio import Pipeline

pipe = Pipeline.from_pretrained("pyannote/speaker-diarization-3.1")
diarization = pipe("meeting.wav", num_speakers=None)
for turn, _, speaker in diarization.itertracks(yield_label=True):
    print(f"{turn.start:.1f}–{turn.end:.1f}  {speaker}")
```

## นำไปใช้ (Use It)

สแตกปี 2026

| สถานการณ์ | เลือก |
|-----------|-------|
| verification แบบ closed-set 1:1 บนอุปกรณ์ edge | ECAPA-TDNN + cosine threshold |
| verification แบบ open-set บนคลาวด์ | WavLM-SV + AS-norm |
| Diarization (การประชุม, พอดแคสต์) | `pyannote/speaker-diarization-3.1` |
| Anti-spoofing (ตรวจ replay / deepfake) | AASIST หรือ RawNet2 |
| Embedded ขนาดเล็ก (KWS + enrollment) | Titanet-Small (NeMo) |

## ข้อควรระวัง (Pitfalls)

- **ช่องทางไม่ตรงกัน** โมเดลที่เทรนบน VoxCeleb (วิดีโอจากเว็บ) ไม่เหมือนเสียงจากสายโทรศัพท์ ต้องประเมินบนช่องทางเป้าหมายเสมอ
- **utterance สั้น** EER แย่ลงอย่างมากเมื่อเสียงทดสอบสั้นกว่า 3 วินาที
- **enrollment ที่มีเสียงรบกวน** enrollment ที่มี noise เพียงครั้งเดียวทำให้ anchor เสียหาย ให้ใช้เสียงที่สะอาดอย่างน้อย 3 ตัวอย่างแล้วหาค่าเฉลี่ย
- **ใช้ threshold คงที่กับทุกสภาวะ** ต้องปรับ threshold บน dev set ที่แยกไว้ซึ่งมาจากโดเมนเป้าหมายเสมอ
- **ใช้ cosine กับ embedding ที่ไม่ normalize** ให้ทำ L2-normalize ก่อน ไม่อย่างนั้นขนาดของเวกเตอร์จะครอบงำผลลัพธ์

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-speaker-verifier.md` ระบุโมเดล วิธี enrollment แผนการปรับ threshold และมาตรการป้องกันการฉ้อโกง

## แบบฝึกหัด (Exercises)

1. **ระดับง่าย** รัน `code/main.py` โค้ดนี้สร้าง "ผู้พูด" สังเคราะห์ (โปรไฟล์น้ำเสียงต่างกัน) ทำ enrollment แล้วคำนวณ EER บนรายการคู่ทดสอบ 100 คู่
2. **ระดับกลาง** ใช้ ECAPA ของ SpeechBrain กับ utterance 30 ไฟล์จาก VoxCeleb1 (5 ผู้พูด × 6 ไฟล์ต่อคน) คำนวณ EER ด้วย cosine และด้วย PLDA แล้วเปรียบเทียบ
3. **ระดับยาก** สร้างไปป์ไลน์เต็มรูปแบบ คือ enroll → diarize → verify ด้วย `pyannote.audio` แล้วประเมิน DER บน dev set ของ AMI

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|---------|-------------|--------------|
| EER | ตัวเลขหลักของเมตริก | threshold ที่ False Accept เท่ากับ False Reject |
| Verification | 1:1 | "นี่คืออลิซใช่ไหม" |
| Identification | 1:N | "ใครกำลังพูดอยู่" |
| Open-set | อาจมีคนที่ไม่รู้จัก | ชุดทดสอบอาจมีผู้พูดที่ยังไม่ได้ enroll |
| Enrollment | การลงทะเบียน | การคำนวณ embedding อ้างอิงของผู้พูด |
| AAM-softmax | loss | softmax ที่มี additive angular margin บังคับให้คลัสเตอร์แยกจากกัน |
| PLDA | การให้คะแนนแบบคลาสสิก | Probabilistic LDA การให้คะแนนด้วย likelihood ratio บน embedding |
| DER | เมตริกของ diarization | Diarization Error Rate คือ miss + false alarm + confusion |

## อ่านเพิ่มเติม (Further Reading)

- [Snyder et al. (2018). X-Vectors: Robust DNN Embeddings for Speaker Recognition](https://www.danielpovey.com/files/2018_icassp_xvectors.pdf) — เปเปอร์คลาสสิกเรื่อง deep embedding
- [Desplanques et al. (2020). ECAPA-TDNN](https://arxiv.org/abs/2005.07143) — สถาปัตยกรรมหลักในช่วงปี 2020–2026
- [Chen et al. (2022). WavLM: Large-Scale Self-Supervised Pre-Training for Full Stack Speech Processing](https://arxiv.org/abs/2110.13900) — backbone SSL สำหรับ SV และ diarization
- [Bredin et al. (2023). pyannote.audio 3.1](https://github.com/pyannote/pyannote-audio) — สแตก diarization และ embedding สำหรับใช้งานจริง
- [VoxCeleb leaderboard (updated 2026)](https://www.robots.ox.ac.uk/~vgg/data/voxceleb/) — อันดับ EER ปัจจุบันของโมเดลต่าง ๆ
