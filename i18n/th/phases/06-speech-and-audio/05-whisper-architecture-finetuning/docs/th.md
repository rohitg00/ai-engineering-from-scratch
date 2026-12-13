# Whisper — สถาปัตยกรรมและการ Fine-Tuning (Whisper — Architecture & Fine-Tuning)

> Whisper เป็น transformer encoder-decoder ที่มี window 30 วินาที เทรนด้วยข้อมูลคู่เสียง-ข้อความแบบ multilingual weakly-supervised จำนวน 680k ชั่วโมง ใช้สถาปัตยกรรมเดียวทำได้หลายงาน และทำงานได้ดีกับ 99 ภาษา เป็น reference ASR ของปี 2026

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 04 (ASR), Phase 5 · 10 (Attention), Phase 7 · 05 (Full Transformer)
**Time:** ~75 minutes

## ปัญหา (The Problem)

Whisper ซึ่ง OpenAI เปิดตัวในเดือนกันยายน 2022 เป็นโมเดล ASR ตัวแรกที่กลายเป็นของทั่วไป: ป้อนเสียง ได้ข้อความออกมา รองรับ 99 ภาษา ทนต่อเสียงรบกวน และรันบนแล็ปท็อปได้ ภายในปี 2024 OpenAI ปล่อย Large-v3 และ Turbo ออกมาแล้ว ถึงปี 2026 Whisper เป็น baseline หลักของทุกอย่าง ตั้งแต่การถอดเสียงพอดแคสต์ ไปจนถึงผู้ช่วยเสียงและซับไตเติล YouTube

แต่ Whisper ไม่ใช่ pipeline ที่คุณจะปฏิบัติเป็นกล่องดำไปตลอดได้ Domain shift ทำให้มันพังได้ง่าย ไม่ว่าจะเป็นศัพท์เทคนิค สำเนียงผู้พูด คำนามเฉพาะ คลิปสั้น หรือความเงียบ คุณต้องรู้ว่า:

1. ข้างในมันทำงานอย่างไรจริง ๆ
2. จะป้อนเสียงแบบ chunked, streaming หรือ long-form ให้มันอย่างถูกต้องได้อย่างไร
3. เมื่อไรควร fine-tune และทำอย่างไร

## แนวคิด (The Concept)

![Whisper encoder-decoder, tasks, chunked inference, fine-tune](../assets/whisper.svg)

**สถาปัตยกรรม.** เป็น transformer encoder-decoder มาตรฐาน

- Input: log-mel spectrogram ยาว 30 วินาที 80 mels, hop 10 ms → 3000 frames คลิปที่สั้นกว่าจะถูก zero-pad คลิปที่ยาวกว่าจะถูกแบ่งเป็น chunk
- Encoder: conv-downsample (stride 2) + `N` transformer block สำหรับ Large-v3 มี 32 เลเยอร์ มิติ 1280 และ 20 heads
- Decoder: `N` transformer block ที่มี causal self-attn + cross-attn ไปยัง output ของ encoder มีขนาดเท่ากับ encoder
- Output: BPE token บน vocab ขนาด 51,865 token

Large-v3 มี 1.55B params Turbo ใช้ decoder 4 เลเยอร์ (จาก 32) ลด latency ลง 8 เท่า โดย WER แย่ลงไม่ถึง 1%

**The prompt format.** Whisper เป็นโมเดล multitask ที่ถูกควบคุมด้วย special token ใน decoder prompt:

```
<|startoftranscript|><|en|><|transcribe|><|notimestamps|> Hello world.<|endoftext|>
```

- `<|en|>`: language tag ระบุภาษาที่พูดในเสียง ถ้าไม่ใส่ Whisper จะตรวจจับภาษาก่อน
- `<|transcribe|>` หรือ `<|translate|>`: task tag ถอดเสียงพูดตามภาษาต้นทาง หรือแปลเป็นข้อความภาษาอังกฤษ
- `<|notimestamps|>`: ข้ามการใส่ timestamp ระดับคำ (เร็วขึ้น)

Prompt คือสิ่งที่ทำให้โมเดลเดียวทำได้หลายงาน เปลี่ยน `<|en|>` เป็น `<|fr|>` แล้วมันจะถอดเสียงเป็นภาษาฝรั่งเศส

**หน้าต่าง 30 วินาที.** ทุกอย่างถูกล็อกไว้ที่ 30 วินาที คลิปที่ยาวกว่าต้องแบ่ง chunk ส่วนคลิปที่สั้นกว่าจะถูก pad Window ไม่รองรับ streaming โดยธรรมชาติ นี่คือเหตุผลที่ WhisperX, Whisper-Streaming และ faster-whisper ถูกสร้างขึ้นมา

**Log-mel normalization.** `(log_mel - mean) / std` โดยสถิติมาจาก corpus ที่ใช้เทรน Whisper เอง คุณ *ต้อง* ใช้ preprocessing ของ Whisper (`whisper.audio.log_mel_spectrogram`) ไม่ใช่ `librosa.feature.melspectrogram`

### ตัวแปรของ Whisper ในปี 2026

| ตัวแปร | Params | Latency (A100) | WER (LibriSpeech-clean) |
|---------|--------|----------------|------------------------|
| Tiny | 39M | 1× เรียลไทม์ | 5.4% |
| Base | 74M | 1× | 4.1% |
| Small | 244M | 1× | 3.0% |
| Medium | 769M | 1× | 2.7% |
| Large-v3 | 1.55B | 2× | 1.8% |
| Large-v3-turbo | 809M | 8× | 1.58% |
| Whisper-Streaming (2024) | 1.55B | streaming | 2.0% |

### การ Fine-tuning

ขั้นตอนมาตรฐานในปี 2026:

1. เก็บข้อมูลเสียงของโดเมนเป้าหมาย 10–100 ชั่วโมง พร้อม transcript ที่ align แล้ว
2. รัน `transformers.Seq2SeqTrainer` พร้อม callback `generate_with_loss`
3. Parameter-efficient: LoRA บน `q_proj`, `k_proj`, `v_proj` ของ attention layers ช่วยลดหน่วยความจำ GPU ลง 4 เท่า โดย WER เพิ่มขึ้นไม่ถึง 0.3
4. Freeze encoder ถ้าคุณมีข้อมูลน้อยกว่า 10 ชั่วโมง ให้เทรนเฉพาะ decoder
5. ใช้ tokenizer และ prompt format ของ Whisper เอง อย่าเปลี่ยน tokenizer เด็ดขาด

ผลจากชุมชน: การ fine-tune Medium ด้วยข้อมูลการพิมพ์ตามคำบอกทางการแพทย์ 20 ชั่วโมง ทำให้ WER ของคำศัพท์ทางการแพทย์ลดจาก 12% เหลือ 4.5% การ fine-tune Turbo ด้วยข้อมูลภาษาไอซ์แลนด์ 4 ชั่วโมง ทำให้ WER ลดจาก 18% เหลือ 6%

```figure
sp-asr-attention
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: รัน Whisper แบบใช้ค่าเริ่มต้น

```python
import whisper
model = whisper.load_model("large-v3-turbo")
result = model.transcribe(
    "clip.wav",
    language="en",
    task="transcribe",
    temperature=0.0,
    condition_on_previous_text=False,  # prevents runaway repetition
)
print(result["text"])
for seg in result["segments"]:
    print(f"[{seg['start']:.2f}–{seg['end']:.2f}] {seg['text']}")
```

ค่าเริ่มต้นสำคัญที่คุณควร override เสมอ ได้แก่ `temperature=0.0` (sampling ค่าเริ่มต้นคือ 0.0 → 0.2 → 0.4 … เป็น fallback chain), `condition_on_previous_text=False` (ป้องกันปัญหา hallucination ที่ลุกลามต่อเนื่อง) และ `no_speech_threshold=0.6` (การตรวจจับความเงียบ)

### ขั้นที่ 2: long-form แบบแบ่ง chunk

```python
# whisperx is the 2026 reference for long-form with word-level timestamps
import whisperx
model = whisperx.load_model("large-v3-turbo", device="cuda", compute_type="float16")
segments = model.transcribe("1hour.mp3", batch_size=16, chunk_size=30)
```

WhisperX เพิ่ม (1) การ gate ด้วย Silero VAD, (2) word-level alignment ผ่าน wav2vec 2.0, (3) diarization ผ่าน `pyannote.audio` เป็นตัวหลักสำหรับการถอดเสียงระดับ production ในปี 2026

### ขั้นที่ 3: Fine-tune ด้วย LoRA

```python
from transformers import WhisperForConditionalGeneration, WhisperProcessor
from peft import LoraConfig, get_peft_model

model = WhisperForConditionalGeneration.from_pretrained("openai/whisper-large-v3-turbo")
lora = LoraConfig(
    r=16, lora_alpha=32, target_modules=["q_proj", "v_proj"],
    lora_dropout=0.1, bias="none", task_type="SEQ_2_SEQ_LM",
)
model = get_peft_model(model, lora)
# model.print_trainable_parameters()  -> ~3M trainable / 809M total
```

จากนั้นใช้ Trainer loop มาตรฐาน checkpoint ทุก 1000 steps ประเมินด้วย WER บน held-out set

### ขั้นที่ 4: ตรวจดูว่าแต่ละเลเยอร์เรียนรู้อะไร

```python
# Grab cross-attention weights during decode to see what the decoder attends to.
with torch.inference_mode():
    out = model.generate(
        input_features=features,
        return_dict_in_generate=True,
        output_attentions=True,
    )
# out.cross_attentions: layer × head × step × src_len
```

ให้แสดงผลเป็น heatmap คุณจะเห็น diagonal alignment เมื่อ decoder steps ไล่ดู encoder frames diagonal นั้นคือแนวคิดของ Whisper เกี่ยวกับ word timestamps

## นำไปใช้งาน (Use It)

stack ของปี 2026:

| สถานการณ์ | ตัวเลือก |
|-----------|------|
| ภาษาอังกฤษทั่วไป แบบ offline | Large-v3-turbo ผ่าน `whisperx` |
| มือถือ / edge | Whisper-Tiny quantized (int8) หรือ Moonshine |
| long-form หลายภาษา | Large-v3 ผ่าน `whisperx` + diarization |
| ภาษาที่มีทรัพยากรน้อย | Fine-tune Medium หรือ Turbo ด้วย LoRA |
| Streaming (latency 2 วินาที) | Whisper-Streaming หรือ Parakeet-TDT |
| timestamp ระดับคำ | WhisperX (forced alignment ผ่าน wav2vec 2.0) |

`faster-whisper` (CTranslate2 backend) เป็น inference runtime ที่เร็วที่สุดทั้ง CPU+GPU ในปี 2026 เร็วกว่า vanilla 4 เท่า โดย output เหมือนกันทุกประการ

## ข้อผิดพลาดที่ยังหลุดมาถึงในปี 2026 (Pitfalls that still ship in 2026)

- **ข้อความที่ถูกสร้างขึ้นมาเองตอนเงียบ.** Whisper ที่เทรนจากคำบรรยายมีวลีอย่าง "Thanks for watching!", "Subscribe!" และเนื้อเพลงรวมอยู่ด้วย ให้ใช้ VAD gate ก่อนเรียกใช้เสมอ
- **`condition_on_previous_text` ลุกลาม.** hallucination หนึ่งครั้งทำให้ window ถัดไปเสียหาย ให้ตั้ง `False` ไว้ เว้นแต่คุณต้องการความต่อเนื่องข้าม chunk
- **การ pad คลิปสั้น.** คลิป 2 วินาทีที่ถูก pad เป็น 30 วินาที อาจเกิด hallucination ในช่วงเงียบท้ายคลิป ให้ใช้ `pad=False` หรือ VAD gate
- **สถิติ mel ผิด.** การใช้ mel ของ librosa แทนของ Whisper จะได้ output ที่เกือบสุ่ม ให้ใช้ `whisper.audio.log_mel_spectrogram`

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-whisper-tuner.md` ออกแบบ pipeline การ fine-tune หรือ inference ของ Whisper สำหรับโดเมนที่กำหนด

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` มัน tokenize prompt แบบ Whisper คำนวณงบประมาณ decoded shape และพิมพ์ chunk schedule สำหรับคลิป 10 นาที
2. **ปานกลาง.** ติดตั้ง `faster-whisper` ถอดเสียงพอดแคสต์ 10 นาที แล้วเปรียบเทียบ WER กับ transcript ที่มนุษย์ทำ ลองเทียบ `language="auto"` กับ forced `language="en"`
3. **ยาก.** ใช้ HF `datasets` เลือกภาษาที่ Whisper ทำได้ไม่ดี (เช่น Urdu) fine-tune Medium ด้วย LoRA เป็นเวลา 2 epochs บนข้อมูล 2 ชั่วโมง แล้วรายงานผลต่างของ WER

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดกันว่า | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| 30-sec window | ขีดจำกัดของ Whisper | ขีดจำกัดอินพุตแบบตายตัว ให้แบ่ง chunk เสียงที่ยาวกว่า |
| SOT | Start-of-transcript | `<\|startoftranscript\|>` เริ่มต้น decoder prompt |
| Timestamps token | การ align ตามเวลา | ทุก offset 0.02 วินาทีคือ special token ใน vocab 51k |
| Turbo | ตัวแปรที่เร็ว | decoder 4 เลเยอร์ เร็วขึ้น 8 เท่า WER แย่ลงไม่ถึง 1% |
| WhisperX | ตัวห่อหุ้ม long-form | VAD + Whisper + wav2vec alignment + diarization |
| LoRA fine-tune | การ tuning ที่ประหยัด | เพิ่ม low-rank adapter เข้าไปใน attention และเทรนประมาณ 0.3% ของ params |
| Hallucination | ความล้มเหลวที่เงียบ | Whisper สร้างภาษาอังกฤษที่ลื่นไหลจากเสียงรบกวนหรือความเงียบ |

## อ่านเพิ่มเติม (Further Reading)

- [Radford et al. (2022). Whisper paper](https://arxiv.org/abs/2212.04356) — สถาปัตยกรรมเดิมและสูตรการเทรน
- [OpenAI (2024). Whisper Large-v3-turbo release](https://github.com/openai/whisper/discussions/2363) — decoder 4 เลเยอร์ เร็วขึ้น 8 เท่า
- [Bain et al. (2023). WhisperX](https://arxiv.org/abs/2303.00747) — long-form, word-aligned, diarized
- [Systran — faster-whisper repo](https://github.com/SYSTRAN/faster-whisper) — ใช้ CTranslate2 เร็วขึ้น 4 เท่า
- [HuggingFace — Whisper fine-tune tutorial](https://huggingface.co/blog/fine-tune-whisper) — แนวทาง LoRA / full-FT แบบมาตรฐาน
