# โมเดลภาษาเสียง — Qwen2.5-Omni, Audio Flamingo, GPT-4o Audio (Audio-Language Models — Qwen2.5-Omni, Audio Flamingo, GPT-4o Audio)

> โมเดลภาษาเสียงปี 2026 สามารถให้เหตุผลจากทั้งคำพูด เสียงสิ่งแวดล้อม และดนตรี Qwen2.5-Omni-7B ทำคะแนนบน MMAU-Pro ได้เทียบเท่า GPT-4o Audio Audio Flamingo Next เอาชนะ Gemini 2.5 Pro บน LongAudioBench ช่องว่างระหว่างโมเดลโอเพนซอร์สกับโมเดลปิดแทบจะหายไปแล้ว ยกเว้นงานที่มีหลายเสียง ซึ่งทุกโมเดลทำได้ใกล้เคียงการเดาสุ่ม

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 04 (ASR), Phase 12 · 03 (Vision-Language Models), Phase 7 · 10 (Audio Transformers)
**Time:** ~45 minutes

## ปัญหา (The Problem)

คุณมีเสียงยาว 5 วินาที: เสียงหมาเห่า มีคนตะโกนว่า "stop!" แล้วก็เงียบ คำถามที่มีประโยชน์ครอบคลุมหลายมิติ:

- **Transcription.** "มีใครพูดอะไร?" — อยู่ในขอบเขตของ ASR
- **Semantic reasoning.** "คนนั้นกำลังตกอยู่ในอันตรายหรือเปล่า?" — ต้องเข้าใจเสียงเห่า เสียงตะโกน และความเงียบไปพร้อมกัน
- **Music reasoning.** "มีเครื่องดนตรีอะไรบ้างที่เล่นทำนอง?"
- **Long-audio retrieval.** "ในการบรรยาย 90 นาทีนี้ ผู้สอนอธิบาย gradient descent ตรงช่วงไหน?"

โมเดลเดียวที่ตอบทุกคำถามนี้ด้วย prompt เดียวคือ **audio-language model** (LALM / ALM) ต่างจาก ASR ล้วนตรงที่ LALM สร้างคำตอบภาษาธรรมชาติแบบอิสระ ไม่ได้ให้แค่ transcript

## แนวคิด (The Concept)

![Audio-language model: audio encoder + projector + LLM decoder](../assets/alm-architecture.svg)

### เทมเพลตสามส่วนประกอบ

LALM ทุกตัวในปี 2026 มีโครงสร้างหลักเหมือนกัน:

1. **Audio encoder.** Whisper encoder · BEATs · CLAP · WavLM · หรือ encoder ที่โมเดลแต่ละตัวออกแบบเอง
2. **Projector.** Linear หรือ MLP ที่เชื่อม feature จาก audio encoder เข้าสู่ space ของ token embedding ของ LLM
3. **LLM.** decoder ที่ใช้ Llama / Qwen / Gemma เป็นฐาน รับ token ของข้อความและเสียงที่สลับกัน แล้วสร้างข้อความออกมา

การเทรน:

- **Stage 1.** แช่แข็ง encoder + LLM แล้วเทรนเฉพาะ projector ด้วยข้อมูล ASR / captioning
- **Stage 2.** fine-tune แบบเต็มหรือ LoRA ด้วยงานเสียงที่ทำตามคำสั่ง (QA, reasoning, music understanding)
- **Stage 3 (ไม่บังคับ).** voice-in / voice-out เพิ่ม speech decoder เข้าไป Qwen2.5-Omni และ AF3-Chat ทำแบบนี้

### แผนที่โมเดลปี 2026

| โมเดล | Backbone | Audio encoder | Output modality | การเข้าถึง |
|-------|----------|---------------|-----------------|--------|
| Qwen2.5-Omni-7B | Qwen2.5-7B | กำหนดเอง + Whisper | text + speech | Apache-2.0 |
| Qwen3-Omni | Qwen3 | กำหนดเอง | text + speech | Apache-2.0 |
| Audio Flamingo 3 | Qwen2 | AF-CLAP | text | NVIDIA ห้ามใช้เชิงพาณิชย์ |
| Audio Flamingo Next | Qwen2 | AF-CLAP v2 | text | NVIDIA ห้ามใช้เชิงพาณิชย์ |
| SALMONN | Vicuna | Whisper + BEATs | text | Apache-2.0 |
| LTU / LTU-AS | Llama | CAV-MAE | text | Apache-2.0 |
| GAMA | Llama | AST + Q-Former | text | Apache-2.0 |
| Gemini 2.5 Flash/Pro (แบบปิด) | Gemini | proprietary | text + speech | API |
| GPT-4o Audio (แบบปิด) | GPT-4o | proprietary | text + speech | API |

### ตรวจสอบความจริงของ benchmark (2026)

**MMAU-Pro.** 1800 คู่ QA ครอบคลุม speech / sound / music / mixed มีชุดย่อย multi-audio รวมอยู่ด้วย

| โมเดล | ภาพรวม | Speech | Sound | Music | Multi-audio |
|-------|---------|--------|-------|-------|-------------|
| Gemini 2.5 Pro | ~60% | 73.4% | 51.9% | 64.9% | ~22% |
| Gemini 2.5 Flash | ~57% | 73.4% | 50.5% | 64.9% | 21.2% |
| GPT-4o Audio | 52.5% | — | — | — | 26.5% |
| Qwen2.5-Omni-7B | 52.2% | 57.4% | 47.6% | 61.5% | ~20% |
| Audio Flamingo 3 | ~54% | — | — | — | — |
| Audio Flamingo Next | SOTA บน LongAudioBench | — | — | — | — |

**คอลัมน์ multi-audio น่าตกใจสำหรับทุกโมเดล** การเดาสุ่มในคำถามเลือกตอบ 4 ตัวเลือกได้ 25% และโมเดลส่วนใหญ่ทำได้ราวๆ นั้น LALM ยังเปรียบเทียบคลิปสองคลิปได้ไม่ดี

### LALM มีประโยชน์ตรงไหนในปี 2026

- **ตรวจสอบความถูกต้องของการบันทึกสายคอลเซ็นเตอร์.** "พนักงานพูดข้อความแจ้งเตือนที่กำหนดไว้หรือเปล่า?"
- **การเข้าถึงสำหรับผู้พิการ.** อธิบายเหตุการณ์ทางเสียงให้ผู้ใช้ที่หูหนวก (ไม่ใช่แค่การถอดเสียงเป็นข้อความ)
- **การกลั่นกรองเนื้อหา.** ตรวจจับถ้อยคำรุนแรง น้ำเสียงคุกคาม และบริบทของเสียงรอบข้าง
- **การแบ่งบทพอดแคสต์ / การประชุม.** สรุปเชิงความหมาย ไม่ใช่แค่แบ่งตามช่วงที่ผู้พูดสลับกัน
- **การวิเคราะห์คลังเพลง.** "หาเพลงทั้งหมดที่มีการเปลี่ยน key ในท่อน B"

### ตรงไหนที่ LALM ยังใช้ไม่ได้ (ณ ตอนนี้)

- ทฤษฎีดนตรีเชิงละเอียด (ต่ำกว่าระดับคอร์ด)
- การให้เหตุผลที่ระบุผู้พูดในบทสนทนายาวๆ (คุณภาพลดลงเมื่อเกิน 10 นาที)
- การเปรียบเทียบหลายเสียง (22-26% แทบไม่ต่างจากการเดาสุ่ม)
- การให้เหตุผลแบบ streaming แบบเรียลไทม์ (ส่วนใหญ่เป็น offline batch inference)

```figure
v4-alm-tokens
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: query Qwen2.5-Omni

```python
from transformers import AutoModelForCausalLM, AutoProcessor

processor = AutoProcessor.from_pretrained("Qwen/Qwen2.5-Omni-7B")
model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen2.5-Omni-7B", torch_dtype="auto")

audio, sr = load_wav("clip.wav", sr=16000)
messages = [{
    "role": "user",
    "content": [
        {"type": "audio", "audio": audio},
        {"type": "text", "text": "What sounds do you hear, and what's happening?"},
    ],
}]
inputs = processor.apply_chat_template(messages, tokenize=True, return_tensors="pt")
output = model.generate(**inputs, max_new_tokens=200)
print(processor.decode(output[0], skip_special_tokens=True))
```

### ขั้นที่ 2: รูปแบบของ projector

```python
import torch.nn as nn

class AudioProjector(nn.Module):
    def __init__(self, audio_dim=1280, llm_dim=4096):
        super().__init__()
        self.down = nn.Linear(audio_dim, llm_dim)
        self.act = nn.GELU()
        self.up = nn.Linear(llm_dim, llm_dim)

    def forward(self, audio_features):
        return self.up(self.act(self.down(audio_features)))
```

เท่านี้เอง projector มักเป็น linear 1-3 ชั้น การเทรนด้วยคู่ ASR (เสียง → transcript) คือ pretext task ของ Stage 1

### ขั้นที่ 3: benchmark MMAU / LongAudioBench

```python
from datasets import load_dataset
mmau = load_dataset("gamma-lab-umd/MMAU-Pro", split="test")
mcq = mmau.filter(lambda item: len(item["choices"] or []) > 1)

correct = 0
for item in mcq:
    answer = call_model(item["audio_path"], item["question"], item["choices"])
    if answer == item["answer"]:
        correct += 1
print(f"Accuracy: {correct / len(mcq):.3f}")
```

`audio_path` ชี้ไปยัง `data.zip` ของ dataset repo (ประมาณ 47 GB) ดังนั้นให้ดาวน์โหลดและแตกไฟล์ก่อนให้คะแนน ลูป exact-match นี้เป็นแค่การตรวจสอบเบื้องต้น ไม่ใช่ตัวให้คะแนน benchmark จริง ตัวเลขที่ได้จึงเทียบกับผลลัพธ์ MMAU-Pro ที่เผยแพร่ไม่ได้ ตัวประเมินอย่างเป็นทางการจับคู่คำตอบแบบเลือกตอบด้วย embedding similarity (NV-Embed-v2) ให้คะแนนคำตอบปลายเปิดด้วย LLM judge และตรวจคำตอบของการทำตามคำสั่งด้วยกฎ regex: เขียน prediction ลงในคอลัมน์ `model_output` แล้วรัน `evaluate_mmau_pro_comprehensive.py` จาก [MMAU-Pro repo](https://github.com/sonalkum/MMAUPro). รายงาน `category` แต่ละหมวด (speech, sound, music, multi และอื่นๆ) แยกกัน ค่ารวมจะซ่อนจุดที่โมเดลล้มเหลว

## นำไปใช้ (Use It)

| งาน | ตัวเลือกปี 2026 |
|------|-----------------|
| QA เสียงแบบปลายเปิด (open) | Qwen2.5-Omni-7B |
| โอเพนซอร์สที่ดีที่สุดสำหรับเสียงยาว | Audio Flamingo Next |
| แบบปิดที่ดีที่สุด | Gemini 2.5 Pro |
| เอเจนต์ voice-in / voice-out | Qwen2.5-Omni หรือ GPT-4o Audio |
| การให้เหตุผลเกี่ยวกับดนตรี | Audio Flamingo 3 หรือ 2 (AF-CLAP ที่เน้นดนตรี) |
| ตรวจสอบสายคอลเซ็นเตอร์ | Gemini 2.5 Pro ผ่าน API พร้อม RAG บนเอกสารนโยบายของคุณ |

## ข้อผิดพลาดที่พบบ่อย (Pitfalls)

- **เชื่อถือ multi-audio มากเกินไป.** ถ้างานของคุณต้องการ "คลิปไหนมี X" ประสิทธิภาพระดับการเดาสุ่มคือเรื่องจริง
- **เสียงยาวแล้วคุณภาพตก.** เมื่อเกิน 10 นาที การระบุผู้พูดของโมเดลส่วนใหญ่จะพัง แบ่งผู้พูดก่อน (Lesson 6) แล้วค่อยสรุป
- **หลอนเมื่อเป็นความเงียบ.** เป็นปัญหาแบบเดียวกับ Whisper ที่ LALM ที่ใช้ Whisper encoder ก็สืบทอดมา ใช้ VAD กั้นก่อน
- **เลือกเฉพาะผลที่ดี (benchmark cherry-picking).** บล็อกของผู้ผลิตมักไฮไลต์หมวดที่ดีที่สุด ให้รัน ชุดย่อย multi-audio ของ MMAU-Pro ด้วยตัวเอง

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-alm-picker.md` เลือก LALM + ชุดย่อยของ benchmark + output modality (text หรือ speech) สำหรับงานทำความเข้าใจเสียงที่กำหนด

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` เพื่อดู projector pattern จำลอง และการส่งต่อ (audio-embedding, text-tokens) → output tokens ผ่าน LALM ปลอม
2. **ปานกลาง.** ให้คะแนน Qwen2.5-Omni-7B บน 100 รายการ speech ของ MMAU-Pro แล้วเทียบกับตัวเลขที่ paper รายงาน
3. **ยาก.** สร้าง baseline การ captioning เสียงแบบขั้นต่ำ: BEATs encoder + projector 2 ชั้น + Llama-3.2-1B ที่แช่แข็ง fine-tune เฉพาะ projector บน AudioCaps แล้วเทียบกับ SALMONN บน Clotho-AQA

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| LALM | Audio ChatGPT | Audio encoder + projector + LLM decoder ต่อกันเป็นลำดับ |
| Projector | Adapter | MLP ขนาดเล็กที่แมป feature เสียงเข้าสู่ space ของ LLM embedding |
| MMAU | The benchmark | คู่ audio-QA 10k คู่ ครอบคลุม speech, sound, music |
| MMAU-Pro | MMAU ที่ยากกว่า | คำถาม multi-audio / เน้น reasoning 1800 ข้อ |
| LongAudioBench | Long-form eval | คลิปหลายนาทีพร้อมคำถามเชิงความหมาย |
| Voice-in / voice-out | Speech-native | โมเดลรับเสียงพูดและส่งเสียงพูดออกมาโดยไม่ผ่านข้อความ |

## อ่านเพิ่มเติม (Further Reading)

- [Chu et al. (2024). Qwen2-Audio](https://arxiv.org/abs/2407.10759) — สถาปัตยกรรมอ้างอิง
- [Alibaba (2025). Qwen2.5-Omni](https://huggingface.co/Qwen/Qwen2.5-Omni-7B) — speech-in-speech-out
- [NVIDIA (2025). Audio Flamingo 3](https://arxiv.org/abs/2507.08128) — ผู้นำโอเพนซอร์สด้านเสียงยาว
- [NVIDIA (2026). Audio Flamingo Next](https://arxiv.org/abs/2604.10905) — SOTA ของ LongAudioBench
- [Tang et al. (2023). SALMONN](https://arxiv.org/abs/2310.13289) — ผู้บุกเบิก dual-encoder
- [MMAU-Pro leaderboard](https://sonalkum.github.io/mmau-pro/) — อันดับล่าสุดปี 2026
