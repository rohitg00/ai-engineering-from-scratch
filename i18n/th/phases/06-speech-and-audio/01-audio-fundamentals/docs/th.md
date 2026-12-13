# พื้นฐานเสียง — Waveform, Sampling, Fourier Transform (Audio Fundamentals — Waveforms, Sampling, Fourier Transform)

> Waveform คือสัญญาณดิบ Spectrogram คือ representation ส่วน Mel feature คือรูปแบบที่เหมาะกับ ML pipeline ASR และ TTS สมัยใหม่ทุกตัวต้องไต่ไปตามลำดับขั้นนี้ และขั้นแรกคือการเข้าใจ sampling และ Fourier

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1 · 06 (Vectors & Matrices), Phase 1 · 14 (Probability Distributions)
**Time:** ~45 minutes

## ปัญหา (The Problem)

ไมโครโฟนให้สัญญาณความดันเทียบกับเวลา ส่วน neural network ของคุณรับ tensor ระหว่างสองสิ่งนี้มีข้อตกลงหลายชั้นที่ถ้าฝ่าฝืนจะเกิดบั๊กแบบเงียบ เช่น โมเดลเทรนผ่านปกติแต่ WER เพิ่มเป็นสองเท่า หรือ TTS ส่งเสียงฟู่ออกมา หรือระบบ voice cloning จำไมโครโฟนแทนที่จะจำผู้พูด

บั๊กในระบบเสียงพูดทุกตัวย้อนกลับไปที่หนึ่งในสามคำถามนี้:

1. ข้อมูลถูกบันทึกที่ sample rate เท่าไร และโมเดลคาดหวังเท่าไร?
2. สัญญาณเกิด aliasing หรือไม่?
3. คุณกำลังทำงานกับ raw sample หรือกับ frequency representation?

ถ้าตอบสามข้อนี้ได้ถูกต้อง ส่วนที่เหลือของ Phase 6 ก็จัดการได้ แต่ถ้าผิด แม้แต่ Whisper-Large-v4 ก็ให้ผลลัพธ์เป็นขยะ

## แนวคิด (The Concept)

![Waveform, sampling, DFT, and frequency bins visualized](../assets/audio-fundamentals.svg)

**Waveform** คืออาร์เรย์หนึ่งมิติของค่า float ในช่วง `[-1.0, 1.0]` โดยใช้หมายเลข sample เป็นดัชนี การแปลงเป็นวินาทีทำได้โดยหารด้วย sample rate: `t = n / sr` คลิปยาว 10 วินาทีที่ 16 kHz คืออาร์เรย์ของ float จำนวน 160,000 ค่า

**Sampling rate (sr)** คือจำนวน sample ต่อวินาที ค่าที่พบบ่อยในปี 2026:

| Rate | การใช้งาน |
|------|-----|
| 8 kHz | โทรศัพท์ และ VOIP รุ่นเก่า Nyquist ที่ 4 kHz ทำให้เสียงพยัญชนะหายไป ควรเลี่ยงสำหรับ ASR |
| 16 kHz | มาตรฐานของ ASR Whisper, Parakeet, SeamlessM4T v2 ใช้ 16 kHz ทั้งหมด |
| 22.05 kHz | การเทรน TTS vocoder สำหรับโมเดลรุ่นเก่า |
| 24 kHz | TTS สมัยใหม่ (Kokoro, F5-TTS, xTTS v2) |
| 44.1 kHz | เสียงแผ่น CD และเพลง |
| 48 kHz | ภาพยนตร์ เสียงระดับมืออาชีพ และ TTS ความเที่ยงตรงสูง (VALL-E 2, NaturalSpeech 3) |

**Nyquist-Shannon** sample rate ที่ `sr` สามารถแทนความถี่ได้อย่างไม่กำกวมจนถึง `sr/2` ขอบเขต `sr/2` เรียกว่า *Nyquist frequency* พลังงานที่อยู่เหนือ Nyquist จะเกิด *aliasing* คือถูกพับลงมาเป็นความถี่ที่ต่ำกว่า และทำให้สัญญาณเสียหาย ต้องใช้ low-pass filter ก่อน downsample เสมอ

**Bit depth** 16-bit PCM (int16 มีเครื่องหมาย ช่วง ±32,767) คือรูปแบบแลกเปลี่ยนที่ใช้กันทั่วไป 24-bit ใช้กับเพลง และ 32-bit float ใช้กับ DSP ภายใน ไลบรารีอย่าง `soundfile` อ่านข้อมูลเป็น int16 แต่ให้อาร์เรย์ float32 ใน `[-1, 1]`

**Fourier Transform** สัญญาณจำกัดใดๆ คือผลรวมของคลื่นไซน์ที่ความถี่ต่างๆ Discrete Fourier Transform (DFT) คำนวณจาก sample จำนวน `N` ค่า ได้สัมประสิทธิ์เชิงซ้อน `N` ค่า หนึ่งค่าต่อหนึ่ง frequency bin โดย `bin k` ตรงกับความถี่ `k · sr / N` Hz ขนาด (magnitude) คือแอมพลิจูดที่ความถี่นั้น และมุม (angle) คือเฟส

**FFT** Fast Fourier Transform คืออัลกอริทึม `O(N log N)` สำหรับ DFT เมื่อ `N` เป็นเลขยกกำลังของ 2 ไลบรารีเสียงทุกตัวใช้ FFT อยู่เบื้องหลัง FFT ขนาด 1024 sample ที่ 16 kHz ให้ frequency bin ที่ใช้งานได้ 512 bin ครอบคลุม 0–8 kHz ที่ความละเอียด 15.6 Hz

**Framing + window** เราไม่ทำ FFT กับคลิปทั้งคลิป แต่ตัดเป็น *frame* ที่ซ้อนทับกัน (โดยทั่วไป 25 ms และเลื่อนทีละ 10 ms) คูณแต่ละ frame ด้วย window function (Hann, Hamming) เพื่อกำจัดความไม่ต่อเนื่องที่ขอบ แล้วจึงทำ FFT กับแต่ละ frame นี่คือ Short-Time Fourier Transform (STFT) บทที่ 02 ต่อเนื่องจากจุดนี้

```figure
mel-scale
```

## เขียนเอง (Build It)

### ขั้นที่ 1: อ่านคลิปและ plot waveform

`code/main.py` ใช้เฉพาะโมดูล `wave` ใน stdlib เพื่อให้เดโมไม่ต้องพึ่ง dependency ใดๆ สำหรับ production คุณจะใช้ `soundfile` หรือ `torchaudio.load` (ทั้งสองคืนค่าเป็น tuple `(waveform, sr)`):

```python
import soundfile as sf
waveform, sr = sf.read("clip.wav", dtype="float32")  # shape (T,), sr=int
```

### ขั้นที่ 2: สังเคราะห์คลื่นไซน์จากหลักการพื้นฐาน

```python
import math

def sine(freq_hz, sr, seconds, amp=0.5):
    n = int(sr * seconds)
    return [amp * math.sin(2 * math.pi * freq_hz * i / sr) for i in range(n)]
```

คลื่นไซน์ 440 Hz (โน้ต A มาตรฐาน) ที่ 16 kHz ยาว 1 วินาที คือ float จำนวน 16,000 ค่า เขียนไฟล์ด้วย `wave.open(..., "wb")` โดยใช้การเข้ารหัส 16-bit PCM

### ขั้นที่ 3: คำนวณ DFT ด้วยมือ

```python
def dft(x):
    N = len(x)
    out = []
    for k in range(N):
        re = sum(x[n] * math.cos(-2 * math.pi * k * n / N) for n in range(N))
        im = sum(x[n] * math.sin(-2 * math.pi * k * n / N) for n in range(N))
        out.append((re, im))
    return out
```

`O(N²)` — ใช้ยืนยันความถูกต้องกับ `N=256` ได้ แต่ใช้กับเสียงจริงไม่ได้เลย โค้ดจริงเรียก `numpy.fft.rfft` หรือ `torch.fft.rfft`

### ขั้นที่ 4: หาความถี่เด่น

ดัชนีของ magnitude peak `k_star` ตรงกับความถี่ `k_star * sr / N` เมื่อรันกับคลื่นไซน์ 440 Hz ควรได้ peak ที่ bin `440 * N / sr`

### ขั้นที่ 5: สาธิต aliasing

Sample คลื่นไซน์ 7 kHz ที่ 10 kHz (Nyquist = 5 kHz) โทน 7 kHz อยู่เหนือ Nyquist จึงพับลงมาเป็น `10 − 7 = 3 kHz` ทำให้ FFT peak ไปปรากฏที่ 3 kHz นี่คือการสาธิต aliasing แบบคลาสสิก และเป็นเหตุผลที่ DAC/ADC ทุกตัวมาพร้อม brick-wall low-pass filter

## ใช้งานจริง (Use It)

stack ที่คุณจะใช้ส่งมอบจริงในปี 2026:

| งาน | ไลบรารี | เหตุผล |
|------|---------|-----|
| อ่าน/เขียน WAV/FLAC/OGG | `soundfile` (wrapper ของ libsndfile) | เร็วที่สุด เสถียร และคืนค่าเป็น float32 |
| Resample | `torchaudio.transforms.Resample` หรือ `librosa.resample` | มี anti-aliasing ที่ถูกต้องในตัว |
| STFT / Mel | `torchaudio` หรือ `librosa` | ใช้กับ GPU ได้ดี อยู่ใน ecosystem ของ PyTorch |
| Real-time streaming | `sounddevice` หรือ `pyaudio` | binding ของ PortAudio ที่ใช้ได้ข้ามแพลตฟอร์ม |
| ตรวจสอบไฟล์ | `ffprobe` หรือ `soxi` | CLI เร็ว และรายงาน sr/channel/codec |

กฎการตัดสินใจ: **ทำให้ sample rate ตรงกันก่อนสิ่งอื่นทั้งหมด** Whisper คาดหวัง float32 แบบ mono ที่ 16 kHz ถ้าป้อน 44.1 kHz stereo เข้าไป คุณจะได้ผลลัพธ์ขยะที่ดูเหมือนบั๊กของโมเดล

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-audio-loader.md` skill นี้ช่วยให้คุณตรวจสอบว่า audio input ตรงกับที่โมเดลปลายทางคาดหวัง และ resample ได้อย่างถูกต้องเมื่อไม่ตรง

## แบบฝึกหัด (Exercises)

1. **ง่าย** สังเคราะห์เสียงผสมความยาว 1 วินาทีจาก 220 Hz + 440 Hz + 880 Hz ที่ 16 kHz แล้วรัน DFT ยืนยันว่ามีสาม peak ที่ bin ตามที่คาดไว้
2. **ปานกลาง** อัดไฟล์ WAV เสียงของคุณยาว 3 วินาทีที่ 48 kHz แล้ว downsample เป็น 16 kHz ด้วย `torchaudio.transforms.Resample` (มี anti-aliasing) จากนั้น downsample เป็น 16 kHz อีกครั้งด้วย decimation แบบตรงๆ (เอาทุก sample ที่สาม) แล้วทำ FFT ทั้งสองแบบ aliasing ปรากฏที่ไหน?
3. **ยาก** เขียน STFT ตั้งแต่ศูนย์โดยใช้เพียง `math` และ DFT จากขั้นที่ 3 ขนาด frame 400, hop 160, ใช้ Hann window แล้ว plot magnitude ด้วย `matplotlib.pyplot.imshow` นี่คือ spectrogram ของบทที่ 02

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| Sample rate | จำนวน sample ต่อวินาที | ความถี่เป็น Hz ที่ ADC วัดสัญญาณ |
| Nyquist | ความถี่สูงสุดที่แทนได้ | `sr/2` พลังงานที่อยู่เหนือค่านี้จะเกิด aliasing กลับลงมา |
| Bit depth | ความละเอียดของแต่ละ sample | `int16` = 65,536 ระดับ `float32` = ความแม่นยำ 24-bit ใน `[-1, 1]` |
| DFT | Fourier transform สำหรับลำดับข้อมูล | sample `N` ค่า → สัมประสิทธิ์ความถี่เชิงซ้อน `N` ค่า |
| FFT | DFT ที่เร็ว | อัลกอริทึม `O(N log N)` ที่ต้องมี `N` = เลขยกกำลังของ 2 |
| Bin | คอลัมน์ความถี่ | `k · sr / N` Hz ความละเอียด = `sr / N` |
| STFT | Spectrogram เบื้องหลัง | FFT ที่แบ่ง frame และใช้ window ไล่ไปตามเวลา |
| Aliasing | ความถี่ผีที่แปลกประหลาด | พลังงานที่อยู่เหนือ Nyquist สะท้อนกลับลงมายัง bin ที่ต่ำกว่า |

## อ่านเพิ่มเติม (Further Reading)

- [Shannon (1949). Communication in the Presence of Noise](https://people.math.harvard.edu/~ctm/home/text/others/shannon/entropy/entropy.pdf) — เปเปอร์ที่เป็นที่มาของ sampling theorem
- [Smith — The Scientist and Engineer's Guide to Digital Signal Processing](https://www.dspguide.com/ch8.htm) — ตำรา DSP มาตรฐานที่เปิดให้อ่านฟรี
- [librosa docs — audio primer](https://librosa.org/doc/latest/auto_tutorials/index.html) — คำแนะนำเชิงปฏิบัติพร้อมโค้ด
- [Heinrich Kuttruff — Room Acoustics (6th ed.)](https://www.taylorfrancis.com/books/mono/10.1201/9781315372150/room-acoustics-heinrich-kuttruff) — แหล่งอ้างอิงว่าทำไมเสียงในโลกจริงจึงไม่ใช่คลื่นไซน์ที่สะอาด
- [Steve Eddins — FFT Interpretation notebook](https://blogs.mathworks.com/steve/2020/03/30/fft-spectrum-and-spectral-densities/) — ทำให้เข้าใจ frequency bin ได้ภายใน 10 นาที
