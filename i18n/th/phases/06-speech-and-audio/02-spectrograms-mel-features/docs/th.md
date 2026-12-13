# Spectrogram, มาตราเมล และฟีเจอร์เสียง (Spectrograms, Mel Scale & Audio Features)

> Mel spectrogram คือภาพของเสียง โดยมีเวลาอยู่แกนหนึ่ง และความถี่อยู่อีกแกนหนึ่ง ซึ่งช่องความถี่ถูกเว้นระยะตามมาตราเมลให้สอดคล้องกับวิธีที่คนได้ยินระดับเสียง (pitch) Log-mel spectrogram เป็น frontend แบบคงที่ที่พบมากที่สุดสำหรับโมเดลเสียงพูดและเสียงทั่วไป แม้บางโมเดลจะเรียนรู้จาก raw waveform โดยตรง ดังนั้น frontend ต้องตรงกับโมเดลที่คุณป้อนข้อมูลให้ ในบทเรียนนี้คุณจะเขียน STFT, mel filterbank, log-mel features และ MFCC ตั้งแต่ศูนย์

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 01 (Audio Fundamentals)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ลองนึกถึงคลิป 16 kHz ความยาว 10 วินาที ซึ่งมี 160,000 float ทั้งหมดอยู่ใน `[-1, 1]` และแทบไม่มีความสัมพันธ์กับ label อย่าง "เสียงสุนัขเห่า" หรือ "คำว่า cat" เลย Raw waveform มีข้อมูลครบ แต่อยู่ในรูปแบบที่โมเดลดึงข้อมูลออกมาใช้ได้ยาก หน่วยเสียง (phoneme) เดียวกันสองครั้งที่พูดห่างกัน 100 ms จะมี raw sample ที่แตกต่างกันโดยสิ้นเชิง

Spectrogram ช่วยแก้ปัญหานี้ได้ โดยมันลดรายละเอียดของเวลาในส่วนที่การรับรู้ของมนุษย์ไม่สนใจ (เช่น jitter ระดับไมโครวินาที) และคงโครงสร้างไว้ในส่วนที่การรับรู้ให้ความสนใจ (ความถี่ใดมีพลังงานสูง ในช่วงเวลาหน้าต่างราว 10–25 ms)

Mel spectrogram ไปไกลกว่านั้น มนุษย์รับรู้ระดับเสียงแบบลอการิทึม เสียง 100 Hz กับ 200 Hz ฟังดู "ห่างกันเท่ากัน" กับเสียง 1000 Hz กับ 2000 Hz มาตราเมลจึงบิดแกนความถี่ให้สอดคล้องกับการรับรู้นี้ ตั้งแต่ปี 2010 ถึง 2026 mel-scaled spectrogram คือฟีเจอร์ที่สำคัญที่สุดในงาน speech ML

## แนวคิด (The Concept)

![Waveform to STFT to mel spectrogram to MFCC ladder](../assets/mel-features.svg)

**STFT (Short-Time Fourier Transform).** หั่น waveform ออกเป็นเฟรมที่ซ้อนทับกัน (ปกติใช้หน้าต่าง 25 ms และ hop 10 ms คิดเป็น 400 sample / 160 sample ที่ 16 kHz) คูณแต่ละเฟรมด้วยฟังก์ชันหน้าต่าง (Hann เป็นค่าเริ่มต้น ส่วน Hamming มี tradeoff ต่างออกไปเล็กน้อย) จากนั้นทำ FFT กับแต่ละเฟรม แล้วนำ magnitude spectrum มาเรียงเป็นเมทริกซ์รูปร่าง `(n_frames, n_freq_bins)` นั่นคือ spectrogram ของคุณ

**Log-magnitude.** Magnitude ดิบมีช่วงค่าครอบคลุมห้าถึงหกอันดับขนาด ให้ใช้ `log(|X| + 1e-6)` หรือ `20 * log10(|X|)` เพื่อบีบช่วง dynamic range ทุก production pipeline ใช้ log-magnitude ไม่ใช่ raw magnitude

**Mel scale.** ความถี่ `f` หน่วย Hz ถูกแปลงเป็น mel `m` ด้วย $m = 2595 \cdot \log_{10}(1 + f / 700)$ การแปลงนี้เป็นเส้นตรงโดยประมาณต่ำกว่า 1 kHz และเป็นลอการิทึมโดยประมาณเหนือ 1 kHz 80 mel bins ที่ครอบคลุม 0–8 kHz คือ input มาตรฐานของ ASR

**Mel filterbank.** ชุดของ triangular filter ที่เว้นระยะเท่ากันบนมาตราเมล แต่ละ filter คือผลรวมถ่วงน้ำหนักของ FFT bin ที่อยู่ติดกัน การคูณ STFT magnitude ด้วยเมทริกซ์ filterbank จะได้ mel spectrogram ในการ matmul เพียงครั้งเดียว

**Log-mel spectrogram.** `log(mel_spec + 1e-10)` เป็น input ของ Whisper, เป็น input ของ Parakeet และเป็น input ของ SeamlessM4T คือ audio frontend มาตรฐานของปี 2026

**MFCC.** เอา log-mel spectrogram มาทำ DCT (type II) แล้วเก็บ coefficient 13 ตัวแรก วิธีนี้ทำให้ฟีเจอร์ไม่สัมพันธ์กัน และบีบข้อมูลลงอีก เคยเป็นฟีเจอร์หลักจนถึงราวปี 2015 เมื่อ CNN/Transformer ที่ทำงานบน log-mel ดิบเริ่มทำได้ดีกว่า ปัจจุบันยังใช้ในการจดจำผู้พูด (x-vector, ECAPA)

**การแลกเปลี่ยนด้านความละเอียด.** FFT ที่ใหญ่ขึ้นให้ความละเอียดความถี่ที่ดีกว่า แต่ความละเอียดเวลาแย่ลง ค่าเริ่มต้นของงาน audio ML คือ 25 ms / 10 ms, สำหรับดนตรีใช้ 50 ms / 12.5 ms และสำหรับการตรวจจับ transient (เสียงกลอง, plosive) ใช้ 5 ms / 2 ms

```figure
spectrogram-window
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: แบ่ง waveform เป็นเฟรม

```python
def frame(signal, frame_len, hop):
    n = 1 + (len(signal) - frame_len) // hop
    return [signal[i * hop : i * hop + frame_len] for i in range(n)]
```

คลิป 16 kHz ความยาว 10 วินาที ที่มี `frame_len=400, hop=160` จะได้ 998 เฟรม

### ขั้นที่ 2: หน้าต่าง Hann

```python
import math

def hann(N):
    return [0.5 * (1 - math.cos(2 * math.pi * n / (N - 1))) for n in range(N)]
```

คูณแบบ element-wise ก่อนทำ FFT วิธีนี้กำจัด spectral leakage ที่เกิดจากการตัดสัญญาณที่ปลายซึ่งไม่เป็นศูนย์

### ขั้นที่ 3: STFT magnitude

```python
def stft_magnitude(signal, frame_len=400, hop=160):
    win = hann(frame_len)
    frames = frame(signal, frame_len, hop)
    return [magnitudes(dft([w * s for w, s in zip(win, f)])) for f in frames]
```

Production ใช้ `torch.stft` หรือ `librosa.stft` (ทำงานบน FFT และเป็น vectorized) ลูปในที่นี้มีไว้เพื่อการสอน และทำงานกับคลิปสั้นใน `code/main.py`

### ขั้นที่ 4: mel filterbank

```python
def hz_to_mel(f):
    return 2595.0 * math.log10(1.0 + f / 700.0)

def mel_to_hz(m):
    return 700.0 * (10 ** (m / 2595.0) - 1)

def mel_filterbank(n_mels, n_fft, sr, fmin=0, fmax=None):
    fmax = fmax or sr / 2
    mels = [hz_to_mel(fmin) + (hz_to_mel(fmax) - hz_to_mel(fmin)) * i / (n_mels + 1)
            for i in range(n_mels + 2)]
    hzs = [mel_to_hz(m) for m in mels]
    bins = [int(h * n_fft / sr) for h in hzs]
    fb = [[0.0] * (n_fft // 2 + 1) for _ in range(n_mels)]
    for m in range(n_mels):
        for k in range(bins[m], bins[m + 1]):
            fb[m][k] = (k - bins[m]) / max(1, bins[m + 1] - bins[m])
        for k in range(bins[m + 1], bins[m + 2]):
            fb[m][k] = (bins[m + 2] - k) / max(1, bins[m + 2] - bins[m + 1])
    return fb
```

80 mel ที่ครอบคลุม 0–8 kHz พร้อม `n_fft=400` ได้เมทริกซ์ `(80, 201)` คูณ STFT magnitude `(n_frames, 201)` ด้วย transpose ของเมทริกซ์นี้ จะได้ mel spectrogram `(n_frames, 80)`

### ขั้นที่ 5: log-mel

```python
def log_mel(mel_spec, eps=1e-10):
    return [[math.log(max(v, eps)) for v in frame] for frame in mel_spec]
```

ทางเลือกอื่นที่พบบ่อย ได้แก่ `librosa.power_to_db` (dB ที่ normalize กับค่าอ้างอิง) และ `10 * log10(power + eps)` Whisper ใช้ routine การ clip และ normalize ที่ซับซ้อนกว่า (ดูได้ที่ `log_mel_spectrogram` ของ Whisper)

### ขั้นที่ 6: MFCC

```python
def dct_ii(x, n_coeffs):
    N = len(x)
    return [
        sum(x[n] * math.cos(math.pi * k * (2 * n + 1) / (2 * N)) for n in range(N))
        for k in range(n_coeffs)
    ]
```

ใช้ DCT กับแต่ละเฟรมของ log-mel แล้วเก็บ coefficient 13 ตัวแรก ผลลัพธ์คือเมทริกซ์ MFCC โดย coefficient ตัวแรกมักถูกตัดทิ้ง เพราะมันเข้ารหัสพลังงานโดยรวม

## นำไปใช้งาน (Use It)

สแต็กของปี 2026:

| งาน | ฟีเจอร์ |
|------|----------|
| ASR (Whisper, Parakeet, SeamlessM4T) | 80 log-mel, hop 10 ms, หน้าต่าง 25 ms |
| TTS acoustic model (VITS, F5-TTS, Kokoro) | 80 mel, hop 5–12 ms เพื่อควบคุมเวลาได้ละเอียด |
| การจัดหมวดหมู่เสียง (AST, PANNs, BEATs) | 128 log-mel, hop 10 ms |
| Speaker embedding (ECAPA-TDNN, WavLM) | 80 log-mel หรือ SSL จาก raw waveform |
| ดนตรี (MusicGen, Stable Audio 2) | โทเคน discrete ของ EnCodec (ไม่ใช่ mel) |
| Keyword spotting | 40 MFCC สำหรับอุปกรณ์ขนาดเล็ก |

กฎคร่าวๆ: **ถ้าคุณไม่ได้ทำงานด้านดนตรี ให้เริ่มด้วย 80 log-mel** ภาระในการพิสูจน์อยู่ที่ฝั่งที่เบี่ยงออกจากค่านี้

## ข้อผิดพลาดที่ยังหลุดไปถึง production ในปี 2026 (Pitfalls that still ship in 2026)

- **จำนวน mel ไม่ตรงกัน** เทรนด้วย 80 mel แต่ inference ด้วย 128 mel ความล้มเหลวเกิดขึ้นเงียบๆ ให้ log รูปร่างของฟีเจอร์ทั้งสองปลาย
- **Sample rate ไม่ตรงกันตั้งแต่ต้นทาง** Mel ที่คำนวณที่ 22.05 kHz จะดูต่างจาก 16 kHz แก้ SR *ก่อน* ทำ featurization
- **dB กับ log** Whisper คาดหวัง log-mel ไม่ใช่ dB-mel pipeline ของ HF บางตัวตรวจจับเองอัตโนมัติ แต่โค้ดที่คุณเขียนเองจะไม่ทำ
- **Normalization drift** ใช้ per-utterance normalization ระหว่างเทรน แต่ใช้ global normalization ระหว่าง inference เป็นบั๊กใน production ที่ทำให้ WER เพิ่มขึ้นเป็นสองเท่า
- **Leakage จาก padding** การ zero-padding ที่ปลายคลิปทำให้สเปกตรัมในเฟรมท้ายๆ แบนราบ ให้ padding แบบสมมาตรหรือ replicate แทน

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-feature-extractor.md` skill นี้จะเลือกชนิดฟีเจอร์ จำนวน mel, frame/hop และ normalization ให้เหมาะกับโมเดลเป้าหมายที่กำหนด

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` สคริปต์นี้สร้าง chirp (ความถี่กวาดจาก 200 ถึง 4000 Hz) และพิมพ์ mel bin ที่มีค่าสูงสุดของแต่ละเฟรม วาดกราฟ (ไม่บังคับ) และยืนยันว่าตรงกับการกวาดความถี่
2. **ปานกลาง** รันซ้ำโดยใช้ `n_mels` ใน `{40, 80, 128}` และ `frame_len` ใน `{200, 400, 800}` วัดความกว้างของยอดแหลมคมตลอดแกนเวลา ชุดค่าผสมใดแยกแยะ chirp ได้ดีที่สุด?
3. **ยาก** Implement `power_to_db` และเปรียบเทียบความแม่นยำของ ASR จาก tiny CNN classifier บน AudioMNIST โดยใช้ (a) raw log-mel, (b) dB-mel กับ `ref=max`, (c) MFCC-13 + delta + delta-delta รายงาน top-1 accuracy

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงๆ |
|------|-----------------|-----------------------|
| Frame | ชิ้นส่วน | ชิ้นส่วน waveform ขนาด 25 ms ที่ป้อนให้ FFT หนึ่งครั้ง |
| Hop | ระยะก้าว | จำนวน sample ระหว่างเฟรมที่ต่อเนื่องกัน; 10 ms คือค่าเริ่มต้นของ ASR |
| Window | ตัว Hann/Hamming | ตัวคูณแบบ point-wise ที่ทำให้ขอบของเฟรมลดลงเป็นศูนย์ |
| STFT | ตัวสร้าง spectrogram | FFT ที่ผ่านการแบ่งเฟรมและใช้หน้าต่างแล้ว ได้เมทริกซ์ เวลา × ความถี่ |
| Mel | ความถี่ที่ถูกบิด | มาตราการรับรู้แบบลอการิทึม; `m = 2595·log10(1 + f/700)` |
| Filterbank | เมทริกซ์ | triangular filter ที่ฉาย STFT ลงบน mel bins |
| Log-mel | input ของ Whisper | `log(mel_spec + eps)`; เป็นมาตรฐานในปี 2026 |
| MFCC | ฟีเจอร์แบบดั้งเดิม | DCT ของ log-mel; 13 coefficient ที่ไม่สัมพันธ์กัน |

## อ่านเพิ่มเติม (Further Reading)

- [Davis, Mermelstein (1980). Comparison of parametric representations for monosyllabic word recognition](https://ieeexplore.ieee.org/document/1163420) — เปเปอร์ต้นฉบับของ MFCC
- [Stevens, Volkmann, Newman (1937). A Scale for the Measurement of the Psychological Magnitude Pitch](https://pubs.aip.org/asa/jasa/article-abstract/8/3/185/735757/) — มาตราเมลดั้งเดิม
- [OpenAI — Whisper source, log_mel_spectrogram](https://github.com/openai/whisper/blob/main/whisper/audio.py) — อ่าน reference implementation
- [librosa feature extraction docs](https://librosa.org/doc/latest/api/feature.html) — อ้างอิงสำหรับ `mfcc`, `melspectrogram` และ hop/window
- [NVIDIA NeMo — audio preprocessing](https://docs.nvidia.com/deeplearning/nemo/user-guide/docs/en/main/asr/asr_all.html#featurizers) — pipeline ระดับ production สำหรับโมเดล Parakeet และ Canary
