# การรู้จำเสียงพูด (ASR) — CTC, RNN-T, Attention (Speech Recognition (ASR) — CTC, RNN-T, Attention)

> การรู้จำเสียงพูดคือการจำแนกประเภทเสียง (audio classification) ในทุก timestep โดยมีโมเดลลำดับ (sequence model) ที่รู้จักภาษาอังกฤษและความเงียบมาเชื่อมผลเข้าด้วยกัน CTC, RNN-T และ attention เป็นสามวิธีที่ใช้ทำเรื่องนี้ เลือกมาหนึ่งวิธีและทำความเข้าใจว่าทำไมจึงเลือกวิธีนั้น

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 02 (Spectrograms & Mel), Phase 5 · 08 (CNNs & RNNs for Text), Phase 5 · 10 (Attention)
**Time:** ~45 minutes

## ปัญหา (The Problem)

คุณมีคลิปเสียงความยาว 10 วินาทีที่ 16 kHz และต้องการได้สตริง "turn on the kitchen lights" ความท้าทายอยู่ที่โครงสร้าง คือเฟรมเสียงไม่ได้จับคู่แบบหนึ่งต่อหนึ่งกับตัวอักษร คำว่า "okay" อาจใช้เวลา 200 ms หรือ 1200 ms ก็ได้ ความเงียบแทรกอยู่ระหว่างประโยค ฟอนีมบางตัวยาวกว่าตัวอื่น และจำนวน token ที่จะ output ไม่ทราบล่วงหน้า

มีสามรูปแบบที่แก้ปัญหานี้ได้:

1. **CTC (Connectionist Temporal Classification)** ปล่อยความน่าจะเป็นของ token ในแต่ละเฟรม รวมถึง *blank* พิเศษ แล้วยุบตัวที่ซ้ำและ blank ตอน decode ไม่เป็น autoregressive จึงเร็ว ใช้ใน wav2vec 2.0 และ MMS
2. **RNN-T (Recurrent Neural Network Transducer)** joint network ทำนาย token ถัดไปจากเฟรมของ encoder และ token ก่อนหน้า รองรับการสตรีม ใช้ใน ASR บนอุปกรณ์ของ Google และ NVIDIA Parakeet
3. **Attention encoder-decoder** encoder บีบอัดเสียงให้เป็น hidden state แล้ว decoder ทำ cross-attention เพื่อสร้าง token แบบ autoregressive ใช้ใน Whisper และ SeamlessM4T

ในปี 2026 WER ที่ดีที่สุดบน LibriSpeech test-clean คือ 1.4% (Parakeet-TDT-1.1B, NVIDIA) และ 1.58% (Whisper-Large-v3-turbo) ความต่างด้านคุณภาพเล็กน้อยมาก แต่ความต่างด้านการ deploy นั้นมหาศาล

## แนวคิด (The Concept)

![Three ASR formulations: CTC, RNN-T, attention-encoder-decoder](../assets/asr-formulations.svg)

**แนวคิดของ CTC** ให้ encoder ส่ง output `T` เป็นการแจกแจงระดับเฟรมบน token จำนวน `V+1` ตัว (V ตัวอักษร + blank) สำหรับสตริงเป้าหมาย `y` ที่มีความยาว `U < T` การจัดแนวเฟรมแบบใดก็ตามที่ยุบแล้วได้ `y` ถือว่าใช้ได้ loss ของ CTC รวมค่าจากทุกการจัดแนวเหล่านั้น ตอน inference ให้ทำ argmax ต่อเฟรม ยุบตัวที่ซ้ำ แล้วลบ blank ออก

ข้อดี: ไม่เป็น autoregressive, รองรับการสตรีม และไม่ต้อง lookahead ข้อเสีย: *สมมติฐานความเป็นอิสระแบบมีเงื่อนไข (conditional independence assumption)* คือการทำนายของแต่ละเฟรมไม่ขึ้นกับเฟรมอื่น จึงไม่มี language model ภายใน แก้ได้ด้วย LM ภายนอกผ่าน beam search หรือ shallow fusion

**แนวคิดของ RNN-T** เพิ่มเครือข่าย *predictor* ที่ทำ embedding ประวัติของ token และ *joiner* ที่รวมสถานะของ predictor กับเฟรมของ encoder ให้เป็นการแจกแจงร่วมบน `V+1` (โดย `+1` คือ null หรือไม่ปล่อย token) โมเดลความสัมพันธ์แบบมีเงื่อนไขที่ CTC มองข้ามไปได้อย่างชัดเจน รองรับการสตรีมเพราะแต่ละขั้นขึ้นกับเฟรมในอดีตและ token ในอดีตเท่านั้น

ข้อดี: รองรับการสตรีมและมี LM ภายใน ข้อเสีย: การเทรนซับซ้อนกว่าและใช้หน่วยความจำมาก (loss lattice แบบ 3 มิติ) และ kernel ของ RNN-T loss เองก็เป็นหมวดไลบรารีที่ใหญ่พอจะแยกออกมาได้เลย

**Attention encoder-decoder** encoder (transformer 6-32 layer) ทำงานบนเฟรม log-mel ส่วน decoder (transformer 6-32 layer) ทำ cross-attention ไปยัง output ของ encoder เพื่อสร้าง token แบบ autoregressive ไม่มีข้อจำกัดเรื่องการจัดแนว attention มองตำแหน่งไหนในเสียงก็ได้ ไม่รองรับการสตรีม เว้นแต่จะจำกัด attention (Whisper-Streaming แบบ chunked, 2024)

ข้อดี: คุณภาพสูงสุดสำหรับ ASR แบบออฟไลน์ และเทรนง่ายด้วยเครื่องมือ seq2seq มาตรฐาน ข้อเสีย: latency แบบ autoregressive เพิ่มตามความยาวของ output และสตรีมไม่ได้หากไม่ทำงานวิศวกรรมเพิ่ม

### WER: ตัวเลขเดียวที่ต้องดู

**Word Error Rate** = $(S + D + I) / N$ โดย $S$ = substitution, $D$ = deletion, $I$ = insertion, $N$ = จำนวนคำใน reference ตรงกับ Levenshtein edit distance ในระดับคำ ยิ่งต่ำยิ่งดี WER เกิน 20% โดยทั่วไปใช้งานไม่ได้ ส่วนต่ำกว่า 5% เทียบเท่ามนุษย์สำหรับเสียงอ่านออกเสียง ตัวเลขปี 2026 บน benchmark มาตรฐาน:

| โมเดล | LibriSpeech test-clean | LibriSpeech test-other | ขนาด |
|-------|------------------------|------------------------|------|
| Parakeet-TDT-1.1B | 1.40% | 2.78% | 1.1B params |
| Whisper-Large-v3-turbo | 1.58% | 3.03% | 809M |
| Canary-1B Flash | 1.48% | 2.87% | 1B |
| Seamless M4T v2 | 1.7% | 3.5% | 2.3B |

ทั้งหมดนี้ใช้สถาปัตยกรรม encoder-decoder หรือ RNN-T ส่วนระบบ CTC ล้วน (wav2vec 2.0) อยู่ที่ราว 1.8–2.1% บน test-clean

```figure
ctc-collapse
```

## สร้างมันขึ้นมา (Build It)

### ขั้นที่ 1: greedy CTC decode

```python
def ctc_greedy(frame_logits, blank=0, vocab=None):
    # frame_logits: list of per-frame probability vectors
    preds = [max(range(len(p)), key=lambda i: p[i]) for p in frame_logits]
    out = []
    prev = -1
    for p in preds:
        if p != prev and p != blank:
            out.append(p)
        prev = p
    return "".join(vocab[i] for i in out) if vocab else out
```

มีสองกฎ: ยุบตัวที่ซ้ำกันติดกัน และทิ้ง blank ตัวอย่าง: `a a _ _ a b b _ c` → `a a b c`

### ขั้นที่ 2: beam-search CTC

```python
def ctc_beam(frame_logits, beam=8, blank=0):
    import math
    beams = [([], 0.0)]  # (tokens, log_prob)
    for p in frame_logits:
        log_p = [math.log(max(pi, 1e-10)) for pi in p]
        candidates = []
        for seq, lp in beams:
            for t, lpt in enumerate(log_p):
                new = seq[:] if t == blank else (seq + [t] if not seq or seq[-1] != t else seq)
                candidates.append((new, lp + lpt))
        candidates.sort(key=lambda x: -x[1])
        beams = candidates[:beam]
    return beams[0][0]
```

ระบบ production ใช้ prefix tree beam search ร่วมกับ LM fusion โค้ดนี้เป็นเพียงโครงเชิงแนวคิด

### ขั้นที่ 3: WER

```python
def wer(ref, hyp):
    r, h = ref.split(), hyp.split()
    dp = [[0] * (len(h) + 1) for _ in range(len(r) + 1)]
    for i in range(len(r) + 1):
        dp[i][0] = i
    for j in range(len(h) + 1):
        dp[0][j] = j
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1):
            cost = 0 if r[i - 1] == h[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost,
            )
    return dp[len(r)][len(h)] / max(1, len(r))
```

### ขั้นที่ 4: inference กับ Whisper

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe("clip.wav")
print(result["text"])
```

โค้ดบรรทัดเดียวสำหรับ ASR ทั่วไปที่แข็งแกร่งที่สุดในปี 2026 รันบน GPU 24 GB ได้เร็วประมาณ 20× realtime

### ขั้นที่ 5: การสตรีมด้วย Parakeet หรือ wav2vec 2.0

```python
from transformers import pipeline
asr = pipeline("automatic-speech-recognition", model="nvidia/parakeet-tdt-1.1b")
for chunk in streaming_audio():
    print(asr(chunk, return_timestamps=True))
```

ASR แบบสตรีมต้องใช้ attention ของ encoder แบบ chunked และการส่งต่อสถานะ (carryover state) ให้ใช้ไลบรารีที่รองรับ (NeMo สำหรับ Parakeet, `transformers` pipeline ร่วมกับ `chunk_length_s`)

## นำไปใช้ (Use It)

stack ของปี 2026:

| สถานการณ์ | ตัวเลือก |
|-----------|------|
| ภาษาอังกฤษ ออฟไลน์ คุณภาพสูงสุด | Whisper-large-v3-turbo |
| หลายภาษา ทนทาน | SeamlessM4T v2 |
| สตรีม latency ต่ำ | Parakeet-TDT-1.1B หรือ Riva |
| Edge, mobile, latency <500 ms | Whisper-Tiny แบบ quantized หรือ Moonshine (2024) |
| เสียงยาว | Whisper ร่วมกับการแบ่ง chunk ด้วย VAD (WhisperX) |
| เฉพาะโดเมน (การแพทย์ กฎหมาย) | Fine-tune wav2vec 2.0 + domain LM fusion |

## ข้อผิดพลาดที่ยังหลุดไปถึง production ในปี 2026 (Pitfalls that still ship in 2026)

- **ไม่มี VAD** การรัน Whisper บนช่วงเงียบทำให้เกิด hallucination ("Thanks for watching!") ควรกรองด้วย VAD เสมอ
- **WER ระดับตัวอักษร คำ และ subword** ควรรายงาน WER ระดับคำ *หลัง* normalization (แปลงเป็นตัวพิมพ์เล็ก ลบเครื่องหมายวรรคตอน)
- **Language ID drift** auto LID ของ Whisper มักส่งคลิปที่มีเสียงรบกวนไปเป็นภาษาญี่ปุ่นหรือเวลส์ ให้บังคับ `language="en"` เมื่อคุณรู้ภาษาอยู่แล้ว
- **คลิปยาวที่ไม่แบ่ง chunk** Whisper มีหน้าต่าง 30 วินาที ใช้ `chunk_length_s=30, stride=5` สำหรับเสียงที่ยาวกว่านั้น

## นำไปใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-asr-picker.md` เลือกโมเดล กลยุทธ์การ decode การแบ่ง chunk และ LM fusion ให้เหมาะกับเป้าหมายการ deploy ที่กำหนด

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` โค้ดนี้ greedy decode output ของ CTC ที่เตรียมไว้ด้วยมือ แล้วคำนวณ WER เทียบกับ reference
2. **ปานกลาง** เขียน prefix-tree beam search ในขั้นที่ 2 ให้ถูกต้อง (คำนึงถึงกฎการรวม blank) แล้วเปรียบเทียบกับ greedy บน dataset สังเคราะห์ 10 ตัวอย่าง
3. **ยาก** ใช้ `whisper-large-v3-turbo` บน [LibriSpeech test-clean](https://www.openslr.org/12) คำนวณ WER บน 100 utterance แรก แล้วเปรียบเทียบกับตัวเลขที่เผยแพร่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| CTC | loss ที่ใช้ token blank | marginal over การจัดแนวระหว่างเฟรมกับ token ทุกแบบ ไม่เป็น AR |
| RNN-T | loss สำหรับการสตรีม | CTC + ตัวทำนาย token ถัดไป จัดการลำดับของคำได้ |
| Attention enc-dec | แบบ Whisper | encoder + decoder ที่ทำ cross-attention คุณภาพออฟไลน์ดีที่สุด |
| WER | ตัวเลขที่ใช้รายงาน | `(S+D+I)/N` ในระดับคำ |
| Blank | ความว่างเปล่า | token พิเศษใน CTC ที่บอกว่า "เฟรมนี้ไม่ปล่อย token" |
| LM fusion | language model ภายนอก | บวก log-prob ของ LM แบบถ่วงน้ำหนักระหว่าง beam search |
| VAD | ตัวกรองความเงียบ | Voice activity detector ตัดช่วงที่ไม่ใช่เสียงพูดออก |

## อ่านเพิ่มเติม (Further Reading)

- [Graves et al. (2006). Connectionist Temporal Classification](https://www.cs.toronto.edu/~graves/icml_2006.pdf) — งานวิจัยของ CTC
- [Graves (2012). Sequence Transduction with RNNs](https://arxiv.org/abs/1211.3711) — งานวิจัยของ RNN-T
- [Radford et al. / OpenAI (2022). Whisper: Robust Speech Recognition via Large-Scale Weak Supervision](https://arxiv.org/abs/2212.04356) — งานวิจัยหลักปี 2022 ส่วน v3-turbo เป็นส่วนขยายในปี 2024
- [NVIDIA NeMo — Parakeet-TDT card](https://huggingface.co/nvidia/parakeet-tdt-1.1b) — อันดับหนึ่งของ Open ASR Leaderboard ปี 2026
- [Hugging Face — Open ASR Leaderboard](https://huggingface.co/spaces/hf-audio/open_asr_leaderboard) — benchmark สดข้ามโมเดลกว่า 25 ตัว
