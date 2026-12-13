# การประเมินเสียง — WER, MOS, UTMOS, MMAU, FAD และ Open Leaderboards (Audio Evaluation — WER, MOS, UTMOS, MMAU, FAD, and the Open Leaderboards)

> คุณส่งมอบสิ่งที่วัดไม่ได้ไม่ได้ บทเรียนนี้ระบุ metrics ปี 2026 สำหรับทุกงานด้านเสียง ได้แก่ ASR (WER, CER, RTFx), TTS (MOS, UTMOS, SECS, WER แบบ ASR round-trip), audio-language (MMAU, LongAudioBench), ดนตรี (FAD, CLAP) และ speaker (EER) พร้อม leaderboards ที่ใช้เปรียบเทียบ

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 04, 06, 07, 09, 10; Phase 2 · 09 (Model Evaluation)
**Time:** ~60 minutes

## ปัญหา (The Problem)

ทุกงานด้านเสียงมีหลาย metrics โดยแต่ละตัววัดคนละแกน การใช้ metric ผิดคือสาเหตุที่ทำให้โมเดลดูดีบน dashboard แต่แย่มากเมื่อใช้งานจริง รายการ canonical ปี 2026 มีดังนี้:

| งาน | หลัก | รอง |
|------|---------|-----------|
| ASR | WER | CER · RTFx · first-token latency |
| TTS | MOS / UTMOS | SECS · WER แบบ ASR round-trip · CER · TTFA |
| Voice cloning | SECS (ECAPA cosine) | MOS · CER |
| Speaker verification | EER | minDCF · FAR / FRR ที่จุดทำงาน |
| Diarization | DER | JER · speaker confusion |
| Audio classification | top-1 · mAP | macro F1 · per-class recall |
| Music generation | FAD | CLAP · listening panel MOS |
| Audio language model | MMAU-Pro | LongAudioBench · AudioCaps FENSE |
| Streaming S2S | latency P50/P95 | WER · MOS |

## แนวคิด (The Concept)

![Audio evaluation matrix — metrics vs tasks vs 2026 leaderboards](../assets/eval-landscape.svg)

### metrics ของ ASR

**WER (Word Error Rate).** `(S + D + I) / N` ก่อนให้คะแนน ให้แปลงเป็นตัวพิมพ์เล็ก ตัดเครื่องหมายวรรคตอน และ normalize ตัวเลข ใช้ `jiwer` หรือ `whisper_normalizer` ของ OpenAI &lt; 5% หมายถึงระดับเท่ามนุษย์สำหรับการอ่านออกเสียง

**CER (Character Error Rate).** สูตรเดียวกันแต่คำนวณระดับตัวอักษร ใช้กับภาษาที่มีวรรณยุกต์ (จีนกลาง กวางตุ้ง) ซึ่งการแบ่งคำไม่ชัดเจน

**RTFx (inverse real-time factor).** จำนวนวินาทีของเสียงที่ประมวลผลได้ต่อหนึ่งวินาทีของเวลาจริง ยิ่งสูงยิ่งดี Parakeet-TDT ทำได้ 3380× Whisper-large-v3 อยู่ที่ประมาณ 30×

**First-token latency.** เวลาจริงตั้งแต่เสียงเข้าจนถึง transcript token แรก สำคัญมากสำหรับ streaming Deepgram Nova-3: ประมาณ 150 ms

### metrics ของ TTS

**MOS (Mean Opinion Score).** การให้คะแนนของมนุษย์ 1-5 เป็นมาตรฐานทองคำแต่ช้า เก็บผู้ฟัง 20+ คนต่อหนึ่งตัวอย่าง และ 100+ ตัวอย่างต่อโมเดล

**UTMOS (2022-2026).** ตัวทำนาย MOS ที่เรียนรู้จากข้อมูล มีความสัมพันธ์ประมาณ 0.9 กับ MOS ของมนุษย์ในเบนช์มาร์กมาตรฐาน F5-TTS: UTMOS 3.95; ground truth: 4.08

**SECS (Speaker Encoder Cosine Similarity).** ใช้กับ voice cloning cosine ของ ECAPA embedding ระหว่างเสียงอ้างอิงกับเสียงที่โคลน &gt; 0.75 หมายถึงโคลนที่จำได้ว่าเป็นเสียงเดียวกัน

**WER แบบ ASR round-trip.** รัน Whisper บนผลลัพธ์ของ TTS แล้วคำนวณ WER เทียบกับข้อความอินพุต ใช้จับการถดถอยของความชัดเจนในการฟัง SOTA ปี 2026: &lt; 2% WER บนชุดทดสอบภาษาอังกฤษ (ชุดภาษาจีนกลางรายงาน CER แทน)

**TTFA (time-to-first-audio).** latency ตามเวลาจริง Kokoro-82M: ประมาณ 100 ms; F5-TTS: ~1 s

### เฉพาะ voice cloning

**SECS + MOS + CER** เป็นชุดสามค่า การโคลนที่ได้ SECS สูงแต่ MOS ต่ำหมายความว่าน้ำเสียงถูกต้องแต่ฟังไม่เป็นธรรมชาติ ตรงกันข้ามคือเสียงเป็นธรรมชาติแต่เป็นคนพูดผิด

### speaker verification

**EER (Equal Error Rate).** ค่าเกณฑ์ที่ False Accept Rate เท่ากับ False Reject Rate ECAPA บน VoxCeleb1-O: 0.87%

**minDCF (min Detection Cost).** ต้นทุนถ่วงน้ำหนักที่จุดทำงานที่เลือก (มักเป็น FAR=0.01) เกี่ยวข้องกับการใช้งานจริงมากกว่า EER

### Diarization

**DER (Diarization Error Rate).** `(FA + Miss + Confusion) / total_speaker_time` เสียงที่พลาด + เสียงที่แจ้งเตือนผิด + การสับสนผู้พูด แต่ละค่าเป็นเศษส่วน การประชุม AMI: DER ~10-20% เป็นไปได้จริง pyannote 3.1 + Precision-2 เชิงพาณิชย์: &lt;10% DER กับเสียงที่บันทึกดี

**JER (Jaccard Error Rate).** ทางเลือกแทน DER ทนทานต่อความเอนเอียงจากช่วงเสียงสั้น

### Audio classification

แบบ multi-label: **mAP (mean Average Precision)** เฉลี่ยทุกคลาส AudioSet: 0.548 mAP สำหรับ BEATs-iter3

แบบ multi-class เฉพาะตัว: **top-1, top-5 accuracy** Speech Commands v2: 99.0% top-1 (Audio-MAE)

ข้อมูลไม่สมดุล: **macro F1** + **per-class recall** รายงานแยกตามคลาส เพราะ accuracy รวมจะซ่อนว่าคลาสไหนล้มเหลว

### การสร้างเพลง

**FAD (Fréchet Audio Distance).** ระยะห่างระหว่างการกระจายของ VGGish embedding ของเสียงจริงกับเสียงที่สร้าง MusicGen-small บน MusicCaps: 4.5 MusicLM: 4.0 ยิ่งต่ำยิ่งดี

**CLAP Score.** คะแนนความสอดคล้องระหว่างข้อความกับเสียง โดยใช้ CLAP embedding &gt; 0.3 หมายถึงความสอดคล้องที่ยอมรับได้

**Listening panel MOS.** ยังคงเป็นการตัดสินขั้นสุดท้ายสำหรับเพลงระดับผู้บริโภค Suno v5 ได้ ELO 1293 บนเบนช์มาร์ก paired-preference ของ Suno เอง นี่เป็นตัวเลขจากผู้ขาย TTS Arena จัดอันดับเสียงพูด ไม่ใช่เพลง

### เบนช์มาร์ก audio-language

**MMAU (Massive Multi-Audio Understanding).** 10k คู่คำถาม-คำตอบเสียง

**MMAU-Pro.** 1800 ข้อยาก แบ่งเป็นสี่หมวด: speech / sound / music / multi-audio โอกาสสุ่มถูก 25% ในแบบ 4 ตัวเลือก Gemini 2.5 Pro โดยรวมประมาณ 60%; multi-audio ประมาณ 22% ในทุกโมเดล

**LongAudioBench.** คลิปหลายนาทีพร้อมคำค้นเชิงความหมาย Audio Flamingo Next เหนือกว่า Gemini 2.5 Pro

**AudioCaps / Clotho.** เบนช์มาร์กการสร้างคำบรรยาย เมตริก SPICE, CIDEr, FENSE

### Streaming speech-to-speech

**Latency P50 / P95 / P99.** เวลาจริงตั้งแต่ผู้ใช้พูดจบจนถึงการตอบกลับที่ได้ยินครั้งแรก Moshi: 200 ms; GPT-4o Realtime: 300 ms

**WER / MOS** บนผลลัพธ์

**Barge-in responsiveness.** เวลาตั้งแต่ผู้ใช้แทรกจนผู้ช่วยหยุดพูด เป้าหมาย &lt; 150 ms

### Leaderboards ปี 2026

| Leaderboard | ครอบคลุม | URL |
|------------|--------|-----|
| Open ASR Leaderboard (HF) | ภาษาอังกฤษ + หลายภาษา + เสียงยาว | `huggingface.co/spaces/hf-audio/open_asr_leaderboard` |
| TTS Arena (HF) | TTS ภาษาอังกฤษ | `huggingface.co/spaces/TTS-AGI/TTS-Arena` |
| Artificial Analysis Speech | TTS + STT, ELO จากการโหวตแบบคู่ | `artificialanalysis.ai/speech` |
| MMAU-Pro | การให้เหตุผลของ LALM | `sonalkum.github.io/mmau-pro` |
| SpeakerBench / VoxSRC | การจดจำผู้พูด | `voxsrc.github.io` |
| MMAU music subset | LALM ด้านดนตรี | (อยู่ภายใน MMAU) |
| HEAR benchmark | เสียงแบบ self-supervised | `hearbenchmark.com` |

```figure
sp-wer-align
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: WER พร้อม normalization

```python
from jiwer import wer, Compose, ToLowerCase, RemovePunctuation, Strip

transform = Compose([ToLowerCase(), RemovePunctuation(), Strip()])
score = wer(
    truth="Please turn on the lights.",
    hypothesis="please turn on the light",
    truth_transform=transform,
    hypothesis_transform=transform,
)
# ~0.17
```

### ขั้นที่ 2: WER แบบ round-trip ของ TTS

```python
def ttr_wer(tts_model, asr_model, texts):
    errors = []
    for txt in texts:
        audio = tts_model.synthesize(txt)
        recog = asr_model.transcribe(audio)
        errors.append(wer(truth=txt, hypothesis=recog))
    return sum(errors) / len(errors)
```

### ขั้นที่ 3: SECS สำหรับ voice cloning

```python
from speechbrain.inference.speaker import EncoderClassifier
sv = EncoderClassifier.from_hparams("speechbrain/spkrec-ecapa-voxceleb")

emb_ref = sv.encode_batch(load_wav("reference.wav"))
emb_clone = sv.encode_batch(load_wav("cloned.wav"))
secs = torch.nn.functional.cosine_similarity(emb_ref, emb_clone, dim=-1).item()
```

### ขั้นที่ 4: FAD สำหรับการสร้างเพลง

```python
from frechet_audio_distance import FrechetAudioDistance
fad = FrechetAudioDistance()
score = fad.get_fad_score("generated_folder/", "reference_folder/")
```

### ขั้นที่ 5: EER สำหรับ speaker verification (โค้ดเดียวกับบทเรียนที่ 6)

```python
def eer(same_scores, diff_scores):
    thresholds = sorted(set(same_scores + diff_scores))
    best = (1.0, 0.0)
    for t in thresholds:
        far = sum(1 for s in diff_scores if s >= t) / len(diff_scores)
        frr = sum(1 for s in same_scores if s < t) / len(same_scores)
        if abs(far - frr) < best[0]:
            best = (abs(far - frr), (far + frr) / 2)
    return best[1]
```

## การใช้งาน (Use It)

ทุกการ deploy ให้มี eval harness ที่กำหนดไว้แน่นอน และรันทุกครั้งที่โมเดลอัปเดต กฎหลักสามข้อ:

1. **Normalize ก่อนให้คะแนน** แปลงเป็นตัวพิมพ์เล็ก ตัดเครื่องหมายวรรคตอน ขยายตัวเลข รายงานกฎ normalization ที่ใช้
2. **รายงานการกระจาย ไม่ใช่ค่าเฉลี่ย** P50/P95/P99 สำหรับ latency per-class recall สำหรับ classification รายหมวดสำหรับ MMAU
3. **รันเบนช์มาร์กสาธารณะมาตรฐานหนึ่งตัว** ถึงแม้ข้อมูล production ของคุณจะต่างออกไป การรายงานบน Open ASR / TTS Arena / MMAU ช่วยให้ผู้ตรวจเปรียบเทียบได้อย่างยุติธรรม

## ข้อควรระวัง (Pitfalls)

- **การ extrapolate ของ UTMOS** เทรนจากเสียงพูดสะอาดแบบ VCTK ให้คะแนนเสียงที่มีสัญญาณรบกวน โคลน หรืออารมณ์ได้ไม่ดี
- **อคติของแผงผู้ประเมิน MOS** ผู้ปฏิบัติงาน Amazon Mechanical Turk 20 คน ≠ ผู้ใช้เป้าหมาย 20 คน หากมีความเสี่ยงสูง ให้จ่ายเงินเพื่อจ้างแผงผู้เชี่ยวชาญเฉพาะด้าน
- **FAD ขึ้นอยู่กับชุดอ้างอิง** เทียบกับการกระจายอ้างอิงชุดเดียวกันในทุกโมเดล
- **WER รวม** WER โดยรวม 5% อาจซ่อน WER 30% ในเสียงที่มีสำเนียง รายงานแยกตามกลุ่มประชากร
- **เบนช์มาร์กสาธารณะอิ่มตัว** โมเดลแนวหน้าส่วนใหญ่ใกล้เพดานในเบนช์มาร์กมาตรฐาน สร้างชุด held-out ภายในที่สะท้อนทราฟฟิกของคุณ

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-audio-evaluator.md` เลือก metrics เบนช์มาร์ก และรูปแบบการรายงานสำหรับการปล่อยโมเดลเสียงทุกตัว

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` คำนวณ WER / CER / EER / SECS / FAD-ish / MMAU-ish จากอินพุตตัวอย่างง่าย ๆ
2. **ปานกลาง** เขียน harness สำหรับ WER แบบ round-trip ของ TTS รันผลลัพธ์ Kokoro หรือ F5-TTS ผ่าน Whisper คำนวณ WER จาก 50 prompt ทำเครื่องหมาย prompt ที่มี WER &gt; 10%
3. **ยาก** ให้คะแนนโมเดล LALM ที่คุณเลือกในบทเรียนที่ 10 บนชุดย่อย speech + multi-audio ของ MMAU-Pro (ชุดละ 50 ข้อ) รายงาน accuracy รายหมวดและเปรียบเทียบกับตัวเลขที่เผยแพร่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| WER | คะแนน ASR | `(S+D+I)/N` ในระดับคำหลัง normalization |
| CER | WER ระดับตัวอักษร | สำหรับภาษาที่มีวรรณยุกต์หรือระบบระดับตัวอักษร |
| MOS | ความเห็นของมนุษย์ | การให้คะแนน 1-5; ผู้ฟัง 20+ คน × 100 ตัวอย่าง |
| UTMOS | ตัวทำนาย MOS ด้วย ML | โมเดลที่เรียนรู้จากข้อมูล มีความสัมพันธ์ประมาณ 0.9 กับ MOS ของมนุษย์ |
| SECS | ความคล้ายของ voice clone | cosine ของ ECAPA ระหว่างเสียงอ้างอิงกับเสียงโคลน |
| EER | คะแนน speaker verification | ค่าเกณฑ์ที่ FAR = FRR |
| DER | คะแนน diarization | (FA + Miss + Confusion) / ทั้งหมด |
| FAD | คุณภาพการสร้างเพลง | Fréchet distance บน VGGish embedding |
| RTFx | ปริมาณงานที่ประมวลผลได้ | จำนวนวินาทีเสียงต่อหนึ่งวินาทีเวลาจริง |

## อ่านเพิ่มเติม (Further Reading)

- [jiwer](https://github.com/jitsi/jiwer) — ไลบรารี WER/CER พร้อมยูทิลิตี normalization
- [UTMOS (Saeki et al. 2022)](https://arxiv.org/abs/2204.02152) — ตัวทำนาย MOS ที่เรียนรู้จากข้อมูล
- [Fréchet Audio Distance (Kilgour et al. 2019)](https://arxiv.org/abs/1812.08466) — มาตรฐานการสร้างเพลง
- [Open ASR Leaderboard](https://huggingface.co/spaces/hf-audio/open_asr_leaderboard) — อันดับสดปี 2026
- [TTS Arena](https://huggingface.co/spaces/TTS-AGI/TTS-Arena) — อันดับ TTS จากการโหวตของมนุษย์
- [MMAU-Pro benchmark](https://sonalkum.github.io/mmau-pro/) — อันดับการให้เหตุผลของ LALM
- [HEAR benchmark](https://hearbenchmark.com/) — เบนช์มาร์ก SSL ด้านเสียง
