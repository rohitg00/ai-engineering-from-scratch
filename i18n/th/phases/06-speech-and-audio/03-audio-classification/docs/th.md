# การจำแนกเสียง — จาก k-NN บน MFCC ไปจนถึง AST และ BEATs (Audio Classification — From k-NN on MFCCs to AST and BEATs)

> ทุกอย่างตั้งแต่ "เสียงหมาเห่าหรือเสียงไซเรน" ไปจนถึง "นี่คือภาษาอะไร" ล้วนเป็นการจำแนกเสียง ฟีเจอร์ที่ใช้คือ mel ส่วนสถาปัตยกรรมเปลี่ยนไปทุกทศวรรษ ส่วนการประเมินผลยังคงเป็น AUC, F1 และ per-class recall

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 02 (Spectrograms & Mel), Phase 3 · 06 (CNNs), Phase 5 · 08 (CNNs & RNNs for Text)
**Time:** ~75 minutes

## ปัญหา (The Problem)

คุณได้คลิปเสียงความยาว 10 วินาทีมา แล้วอยากรู้ว่า "นี่คืออะไร" อาจเป็นเสียงในเมือง (ไซเรน สว่าน หมา) คำสั่งเสียงพูด (yes/no/stop) การระบุภาษา (en/es/ar) อารมณ์ของผู้พูด (angry/neutral) หรือเสียงแวดล้อม (ในอาคาร/กลางแจ้ง เสียงพูดคุยพร่ำ) ทั้งหมดนี้คือ *การจำแนกเสียง* และในปี 2026 สถาปัตยกรรมพื้นฐานก็ถึงจุดที่เสถียรแล้ว คือ log-mel → CNN หรือ Transformer → softmax

ความยากหลักของงานนี้ไม่ได้อยู่ที่ตัว neural network แต่อยู่ที่ข้อมูล ชุดข้อมูลเสียงมักมี class imbalance ที่รุนแรง มี domain shift ที่ชัด (เสียงสะอาด กับเสียงรบกวน) และมี label noise (ใครเป็นคนตัดสินว่าเป็น "urban babble" หรือ "restaurant noise") ปัญหาราว 80% อยู่ที่การคัดกรองข้อมูล การ augmentation และการประเมินผล ไม่ได้อยู่ที่การเปลี่ยน CNN เป็น Transformer

## แนวคิด (The Concept)

![Audio classification ladder: k-NN on MFCCs to AST to BEATs](../assets/audio-classification.svg)

**k-NN บน MFCC (baseline ของยุค 1990).** แผ่ MFCC ของแต่ละคลิปให้เป็นเวกเตอร์ คำนวณ cosine similarity กับคลังที่มี label แล้วคืนค่าโหวตเสียงข้างมากของ K อันดับแรก ทำงานได้ดีอย่างน่าประหลาดกับชุดข้อมูลสะอาดและขนาดเล็ก (Speech Commands, ESC-50) และรันได้โดยไม่ต้องใช้ GPU

**2D CNN บน log-mel (2015-2019).** มอง `(T, n_mels)` log-mel เป็นภาพ แล้วใช้ ResNet-18 หรือสถาปัตยกรรมแบบ VGG ทำ global mean pooling บนแกนเวลา แล้วใช้ softmax กับทุก class ยังคงเป็น baseline ในการแข่งขัน kaggle ส่วนใหญ่ในปี 2026

**Audio Spectrogram Transformer, AST (2021-2024).** แบ่ง log-mel ออกเป็น patch (เช่น patch ขนาด 16×16) เพิ่ม position embedding แล้วป้อนเข้า ViT เป็น state of the art บน AudioSet (mAP 0.485) สำหรับการเรียนรู้แบบมีการกำกับ (supervised)

**BEATs และ WavLM-base (2024-2026).** self-supervised pretraining จากข้อมูลหลายล้านชั่วโมง จากนั้น fine-tune กับงานของคุณโดยใช้ข้อมูลที่มีการกำกับเพียง 1-10% ของที่คุณเคยต้องใช้ ในปี 2026 นี่คือจุดเริ่มต้นมาตรฐานสำหรับเสียงที่ไม่ใช่เสียงพูด BEATs-iter3 เอาชนะ AST ได้ 1-2 mAP บน AudioSet ขณะที่ใช้ compute เพียง 1/4

**Whisper-encoder เป็น frozen backbone (2024).** เอา encoder ของ Whisper มาใช้ ตัด decoder ออก แล้วต่อ linear classifier เข้าไป ได้ผลใกล้เคียง SOTA ในการระบุภาษาและการจำแนกเหตุการณ์แบบง่าย โดยไม่ต้องทำ audio augmentation เลย เป็น baseline แบบ "ได้ของฟรี"

### Class imbalance คือความท้าทายที่แท้จริง

ESC-50: 50 class แต่ละ class มี 40 คลิป สมดุลและง่าย UrbanSound8K: 10 class ไม่สมดุลในอัตรา 10:1 AudioSet: 632 class พร้อม long tail ที่ 100,000:1 เทคนิคที่ได้ผลมีดังนี้

- การสุ่มตัวอย่างแบบสมดุลระหว่างการเทรน (ไม่ใช่ตอนประเมินผล)
- Mixup: ทำ linear interpolation ของสองคลิป (พร้อม label ของทั้งคู่) เป็น augmentation
- SpecAugment: masking ช่วงเวลาและช่วงความถี่แบบสุ่ม เรียบง่ายแต่สำคัญมาก

### การประเมินผล

- Multiclass แบบ exclusive (Speech Commands): top-1 accuracy, top-5 accuracy
- Multiclass แบบ multi-label (AudioSet, แบบ UrbanSound): mean average precision (mAP)
- ไม่สมดุลอย่างหนัก: per-class recall + macro F1

ตัวเลขปี 2026 ที่ควรรู้:

| Benchmark | Baseline | SOTA 2026 | Source |
|-----------|----------|-----------|--------|
| ESC-50 | 82% (AST) | 97.0% (BEATs-iter3) | BEATs paper (2024) |
| AudioSet mAP | 0.485 (AST) | 0.548 (BEATs-iter3) | HEAR leaderboard 2026 |
| Speech Commands v2 | 98% (CNN) | 99.0% (Audio-MAE) | HEAR v2 results |

```figure
mfcc-pipeline
```

## เขียนขึ้นมาเอง (Build It)

### ขั้นที่ 1: featurize

```python
def featurize_mfcc(signal, sr, n_mfcc=13, n_mels=40, frame_len=400, hop=160):
    mag = stft_magnitude(signal, frame_len, hop)
    fb = mel_filterbank(n_mels, frame_len, sr)
    mels = apply_filterbank(mag, fb)
    log = log_transform(mels)
    return [dct_ii(frame, n_mfcc) for frame in log]
```

### ขั้นที่ 2: สรุปเป็นความยาวคงที่

```python
def summarize(mfcc_frames):
    n = len(mfcc_frames[0])
    mean = [sum(f[i] for f in mfcc_frames) / len(mfcc_frames) for i in range(n)]
    var = [
        sum((f[i] - mean[i]) ** 2 for f in mfcc_frames) / len(mfcc_frames) for i in range(n)
    ]
    return mean + var
```

เรียบง่ายแต่แข็งแรง ค่า mean กับ variance ข้ามแกนเวลาให้ embedding คงที่ขนาด 26 มิติสำหรับ MFCC 13 ค่าสัมประสิทธิ์ ทำงานได้ทันที และเคยเอาชนะ baseline ของ neural network ที่ทันสมัยบน ESC-50 ได้จนถึงปี 2017

### ขั้นที่ 3: k-NN

```python
def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1e-12
    nb = math.sqrt(sum(x * x for x in b)) or 1e-12
    return dot / (na * nb)

def knn_classify(q, bank, labels, k=5):
    sims = sorted(range(len(bank)), key=lambda i: -cosine(q, bank[i]))[:k]
    votes = Counter(labels[i] for i in sims)
    return votes.most_common(1)[0][0]
```

### ขั้นที่ 4: อัปเกรดเป็น CNN บน log-mel

ใน PyTorch:

```python
import torch.nn as nn

class AudioCNN(nn.Module):
    def __init__(self, n_mels=80, n_classes=50):
        super().__init__()
        self.body = nn.Sequential(
            nn.Conv2d(1, 32, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(64, 128, 3, padding=1), nn.ReLU(),
            nn.AdaptiveAvgPool2d(1),
        )
        self.head = nn.Linear(128, n_classes)

    def forward(self, x):  # x: (B, 1, T, n_mels)
        return self.head(self.body(x).flatten(1))
```

มี 3M parameters เทรนเสร็จราว 10 นาทีบน ESC-50 ด้วย RTX 4090 เดียว ได้ accuracy 80% ขึ้นไป

### ขั้นที่ 5: fine-tune audio transformer ที่ pretrain แล้ว (แสดงเป็น AST)

```python
from transformers import ASTFeatureExtractor, ASTForAudioClassification

ext = ASTFeatureExtractor.from_pretrained("MIT/ast-finetuned-audioset-10-10-0.4593")
model = ASTForAudioClassification.from_pretrained(
    "MIT/ast-finetuned-audioset-10-10-0.4593",
    num_labels=50,
    ignore_mismatched_sizes=True,
)

inputs = ext(audio, sampling_rate=16000, return_tensors="pt")
logits = model(**inputs).logits
```

ตัวอย่างนี้ fine-tune AST จาก Hub BEATs ซึ่งเป็นค่าเริ่มต้นมาตรฐานของปี 2026 ไม่ได้อยู่บน Hugging Face Hub ให้ดาวน์โหลด checkpoint จาก [BEATs release ใน microsoft/unilm](https://github.com/microsoft/unilm/tree/master/beats) แล้วโหลดด้วยคลาส `BEATs` และ `BEATsConfig` ของ repo นั้น ส่วน fine-tuning loop จะยังคงรูปแบบเดิม

## นำไปใช้ (Use It)

stack ปี 2026:

| สถานการณ์ | เริ่มด้วย |
|-----------|-----------|
| ชุดข้อมูลเล็กมาก (<1000 คลิป) | k-NN บนค่า mean ของ MFCC (baseline ของคุณ) + audio augmentation |
| ชุดข้อมูลขนาดกลาง (1K–100K) | fine-tune BEATs หรือ AST |
| ชุดข้อมูลขนาดใหญ่ (>100K) | เทรนตั้งแต่ศูนย์ หรือ fine-tune Whisper-encoder |
| Real-time, edge | CNN บน MFCC 40 ค่า quantize เป็น int8 (แบบ KWS) |
| Multi-label (AudioSet) | BEATs-iter3 พร้อม BCE loss + mixup + SpecAugment |
| การระบุภาษา | MMS-LID, SpeechBrain VoxLingua107 baseline |

กฎในการตัดสินใจ: **เริ่มจาก frozen backbone ไม่ใช่โมเดลใหม่ที่เขียนขึ้นเอง** การ fine-tune BEATs head จะได้ผลราว 95% ของ SOTA ภายในไม่กี่ชั่วโมง ไม่ใช่หลายสัปดาห์

## นำออกไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-classifier-designer.md` เลือกสถาปัตยกรรม augmentation กลยุทธ์การสร้างสมดุลของ class และ eval metric สำหรับงานจำแนกเสียงที่กำหนด

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` จะเทรน baseline k-NN บน MFCC กับชุดข้อมูลสังเคราะห์ 4 class (pure tone ที่ระดับเสียงต่างกัน) รายงาน confusion matrix
2. **ปานกลาง.** แทนที่ `summarize` ด้วย [mean, var, skew, kurtosis] 4-moment pooling เอาชนะ mean+var บนชุดข้อมูลสังเคราะห์ชุดเดิมได้หรือไม่
3. **ยาก.** ใช้ `torchaudio` เทรน 2D CNN บน ESC-50 fold 1 รายงาน accuracy จาก 5-fold cross-validation เพิ่ม SpecAugment (time mask = 20, freq mask = 10) แล้วรายงานค่าความต่าง

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| AudioSet | ImageNet ของเสียง | ชุดข้อมูล YouTube ของ Google ที่มี 2M คลิป 632 class มี label แบบ weak |
| ESC-50 | benchmark การจำแนกขนาดเล็ก | 50 class × 40 คลิปของเสียงแวดล้อม |
| AST | Audio Spectrogram Transformer | ViT บน patch ของ log-mel; SOTA ปี 2021 |
| BEATs | self-supervised audio | โมเดลของ Microsoft, iter3 นำหน้า AudioSet ณ ปี 2026 |
| Mixup | augmentation แบบจับคู่ | `x = λ·x1 + (1-λ)·x2; y = λ·y1 + (1-λ)·y2` |
| SpecAugment | augmentation แบบ mask | ทำให้ช่วงเวลาและช่วงความถี่แบบสุ่มของ spectrogram เป็นศูนย์ |
| mAP | metric หลักของ multi-label | Mean average precision ข้าม class และ threshold |

## อ่านเพิ่มเติม (Further Reading)

- [Gong, Chung, Glass (2021). AST: Audio Spectrogram Transformer](https://arxiv.org/abs/2104.01778) — สถาปัตยกรรมอ้างอิงในช่วงปี 2021–2024
- [Chen et al. (2022, rev. 2024). BEATs: Audio Pre-Training with Acoustic Tokenizers](https://arxiv.org/abs/2212.09058) — ค่าเริ่มต้นตั้งแต่ปี 2024 เป็นต้นไป
- [Park et al. (2019). SpecAugment](https://arxiv.org/abs/1904.08779) — augmentation เสียงที่โดดเด่นที่สุด
- [Piczak (2015). ESC-50 dataset](https://github.com/karolpiczak/ESC-50) — benchmark 50 class ที่ยังคงใช้งานอยู่
- [Gemmeke et al. (2017). AudioSet](https://research.google.com/audioset/) — อนุกรมวิธาน YouTube 632 class ที่ยังคงเป็นมาตรฐานทอง
