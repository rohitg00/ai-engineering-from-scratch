# Streaming Speech-to-Speech — Moshi, Hibiki และ Full-Duplex Dialogue (Streaming Speech-to-Speech — Moshi, Hibiki, and Full-Duplex Dialogue)

> ช่วงปี 2024-2026 เปลี่ยนวงการ voice AI ไปอย่างมาก Moshi ใช้โมเดลเดียวที่ฟังและพูดพร้อมกันได้ด้วยความหน่วง 200 ms Hibiki แปลเสียงเป็นเสียงทีละ chunk ทั้งสองตัวเลิกใช้ pipeline แบบ ASR → LLM → TTS แล้วหันมาใช้สถาปัตยกรรม full-duplex แบบรวมศูนย์บน Mimi codec tokens นี่คือดีไซน์อ้างอิงแบบใหม่

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 13 (Neural Audio Codecs), Phase 6 · 11 (Real-Time Audio), Phase 7 · 05 (Full Transformer)
**Time:** ~75 minutes

## ปัญหา (The Problem)

voice agent ทุกตัวที่สร้างจาก Lessons 11 + 12 มีขีดจำกัดความหน่วงพื้นฐานราว 300-500 ms: VAD ทำงาน, STT ประมวลผล, LLM ให้เหตุผล, TTS สร้างเสียง แต่ละขั้นมีความหน่วงขั้นต่ำของตัวเอง คุณจะปรับจูนและทำให้ขนานกันได้ แต่รูปร่างของ pipeline ก็ยังจำกัดคุณอยู่ดี

Moshi (Kyutai, 2024-2026) ตั้งคำถามอีกแบบหนึ่ง: ถ้าไม่มี pipeline เลยล่ะ? ถ้าโมเดลเดียวรับเสียงเข้าและส่งเสียงออกโดยตรง ต่อเนื่องตลอดเวลา และใช้ข้อความเป็น "inner monologue" ระหว่างทาง แทนที่จะเป็นขั้นตอนที่ต้องมี?

คำตอบคือ **full-duplex speech-to-speech** ความหน่วงในทางทฤษฎีคือ 160 ms (Mimi frame 80 ms + acoustic delay 80 ms) ความหน่วงในทางปฏิบัติคือ 200 ms บน GPU L4 ตัวเดียว ซึ่งเท่ากับครึ่งหนึ่งของที่ voice agent แบบ pipeline ที่ดีที่สุดทำได้

## แนวคิด (The Concept)

![Moshi architecture: two parallel Mimi streams + inner-monologue text](../assets/moshi-hibiki.svg)

### สถาปัตยกรรมของ Moshi

**Inputs.** Mimi codec stream สองสาย ทั้งคู่ที่ 12.5 Hz × 8 codebooks:

- Stream 1: เสียงของผู้ใช้ (เข้ารหัสด้วย Mimi, เข้ามาตลอดเวลา)
- Stream 2: เสียงของ Moshi เอง (สร้างโดย Moshi)

**The transformer.** Temporal Transformer ขนาด 7B พารามิเตอร์ประมวลผลทั้งสอง stream และ stream ข้อความ "inner monologue" ในทุก step ขนาด 80 ms มันจะ:

1. รับ Mimi tokens ล่าสุดของผู้ใช้ (8 codebooks)
2. รับ Mimi tokens ล่าสุดของ Moshi (8 codebooks ตามที่สร้างออกมา)
3. สร้าง text token ถัดไปของ Moshi (inner monologue)
4. สร้าง Mimi tokens ถัดไปของ Moshi (8 codebooks ผ่าน Depth Transformer ขนาดเล็ก)

ทั้งสาม stream ได้แก่ เสียงผู้ใช้ เสียง Moshi และข้อความของ Moshi ทำงานขนานกัน Moshi ฟังผู้ใช้ได้ขณะที่พูดอยู่ หยุดตัวเองได้เมื่อผู้ใช้แทรก และส่งเสียงรับรู้อย่าง "mhm" ได้โดยไม่ทำให้ประโยคหลักขาดตอน

**The depth transformer.** ภายใน frame หนึ่ง 8 codebooks ไม่ได้ทำนายพร้อมกัน เพราะมีการพึ่งพากันระหว่าง codebook "depth transformer" ขนาดเล็ก 2 ชั้นทำนายทีละตัวตามลำดับภายใน 80 ms นี่คือการแยกส่วนมาตรฐานของ AR codec LMs (ที่ VALL-E และ VibeVoice ก็ใช้เช่นกัน)

### ทำไมข้อความแบบ inner monologue ถึงช่วยได้

ถ้าไม่มีข้อความแบบชัดเจน โมเดลต้องเรียนรู้ภาษาแบบโดยนัยจาก acoustic stream ข้อคิดของ Moshi คือบังคับให้มันสร้าง text tokens ควบคู่ไปกับเสียง stream ข้อความนี้ก็คือ transcript ของสิ่งที่ Moshi กำลังพูดนั่นเอง ซึ่งช่วยเพิ่มความสอดคล้องเชิงความหมาย ทำให้เปลี่ยน language model head ได้ง่ายขึ้น และได้ transcript มาฟรี ๆ

### Hibiki: การแปลเสียงเป็นเสียงแบบ streaming

สถาปัตยกรรมเดียวกัน แต่เทรนด้วยคู่ข้อมูลการแปล รับเสียงต้นทางเข้าและส่งเสียงภาษาปลายทางออกอย่างต่อเนื่อง Hibiki-Zero (ก.พ. 2026) ไม่ต้องใช้ข้อมูลเทรนที่จัดแนวระดับคำ ใช้ข้อมูลระดับประโยค + การเรียนรู้เสริมแรง GRPO เพื่อปรับความหน่วงให้เหมาะที่สุด

รองรับ 4 คู่ภาษาในเบื้องต้น และสามารถปรับให้รองรับภาษาใหม่ได้ด้วยข้อมูลประมาณ 1000 ชั่วโมง

### ชุดเครื่องมือของ Kyutai โดยรวม (2026)

- **Moshi** — บทสนทนาแบบ full-duplex (ฝรั่งเศสเป็นหลัก ภาษาอังกฤษรองรับได้ดี)
- **Hibiki / Hibiki-Zero** — การแปลเสียงพร้อมกัน (simultaneous)
- **Kyutai STT** — ASR แบบ streaming (look-ahead 500 ms หรือ 2.5 s)
- **Kyutai Pocket TTS** — TTS ขนาด 100M พารามิเตอร์ ทำงานบน CPU ได้ (ม.ค. 2026)
- **Unmute** — pipeline แบบครบชุดที่รวมเครื่องมือเหล่านี้เข้าด้วยกันบน public server

Throughput บน GPU L40S: 64 session พร้อมกัน ที่ความเร็ว 3 เท่าของ real-time

### Sesame CSM — โมเดลพี่น้อง

Sesame CSM (2025) ใช้แนวคิดคล้ายกัน คือ backbone เป็น Llama-3 พร้อม Mimi codec head แต่ CSM เป็นแบบทางเดียว (รับ context + ข้อความ แล้วสร้างเสียงพูดออกมา) ไม่ใช่ full-duplex มันเป็น TTS ที่ให้ "ความรู้สึกว่ามีตัวตน" ได้ดีที่สุดในตลาด แต่ไม่ได้เทียบเท่าความสามารถ full-duplex ของ Moshi

### ตัวเลขประสิทธิภาพปี 2026

| โมเดล | ความหน่วง | กรณีการใช้งาน | License |
|-------|---------|----------|---------|
| Moshi | 200 ms (L4) | บทสนทนา full-duplex ภาษาอังกฤษ / ฝรั่งเศส | CC-BY 4.0 |
| Hibiki | framerate 12.5 Hz | การแปลแบบ streaming ฝรั่งเศส ↔ อังกฤษ | CC-BY 4.0 |
| Hibiki-Zero | เหมือนกัน | 5 คู่ภาษา ไม่ใช้ข้อมูลที่จัดแนวแล้ว | CC-BY 4.0 |
| Sesame CSM-1B | 200 ms TTFA | TTS ที่ปรับตาม context | Apache-2.0 |
| GPT-4o Realtime | ~300 ms | ปิดซอร์ส, OpenAI API | เชิงพาณิชย์ |
| Gemini 2.5 Live | ~350 ms | ปิดซอร์ส, Google API | เชิงพาณิชย์ |

```figure
sp-fullduplex
```

## สร้างจริง (Build It)

### ขั้นที่ 1: อินเทอร์เฟซ

Moshi เปิด WebSocket server ที่รับเสียงที่เข้ารหัสด้วย Mimi เป็นชิ้นละ 80 ms และส่งเสียงที่เข้ารหัสด้วย Mimi กลับมาเป็นชิ้นละ 80 ms เช่นกัน ทั้งสองทิศทาง และต่อเนื่องตลอดเวลา

```python
import asyncio
import websockets
from moshi.client_utils import encode_audio_mimi, decode_audio_mimi

async def moshi_chat():
    async with websockets.connect("ws://localhost:8998/api/chat") as ws:
        mic_task = asyncio.create_task(stream_mic_to(ws))
        spk_task = asyncio.create_task(stream_from_to_speaker(ws))
        await asyncio.gather(mic_task, spk_task)
```

### ขั้นที่ 2: ลูป full-duplex

```python
async def stream_mic_to(ws):
    async for chunk_80ms in mic_stream_at_12_5_hz():
        mimi_tokens = encode_audio_mimi(chunk_80ms)
        await ws.send(serialize(mimi_tokens))

async def stream_from_to_speaker(ws):
    async for msg in ws:
        mimi_tokens, text_token = deserialize(msg)
        audio = decode_audio_mimi(mimi_tokens)
        await play(audio)
```

ทั้งสองทิศทางทำงานพร้อมกัน Python asyncio หรือ Rust futures เป็นตัวขนส่งมาตรฐาน

### ขั้นที่ 3: เป้าหมายการเทรน (เชิงแนวคิด)

สำหรับทุก frame ขนาด 80 ms `t`:

- Input: `user_mimi[0..t]`, `moshi_mimi[0..t-1]`, `moshi_text[0..t-1]`
- ทำนาย: `moshi_text[t]` แล้วตามด้วย `moshi_mimi[t, codebook_0..7]`

ข้อความถูกทำนายก่อนเสียง (inner monologue) ส่วนเสียงถูกทำนายทีละ codebook ตามลำดับภายใน depth transformer

### ขั้นที่ 4: Moshi ชนะตรงไหนและแพ้ตรงไหน

Moshi ชนะในเรื่อง:

- ความหน่วง end-to-end ต่ำกว่า 250 ms บนฮาร์ดแวร์ราคาถูก
- การส่งเสียงรับรู้และการแทรกที่เป็นธรรมชาติ
- ไม่ต้องมี glue code ของ pipeline

Moshi ยังแพ้ในเรื่อง:

- Tool calling (ไม่ได้ถูกเทรนมาเพื่อสิ่งนี้ คุณต้องมี LLM path แยกต่างหาก)
- การให้เหตุผลที่ยาวและซับซ้อน (Moshi เป็นโมเดลบทสนทนาขนาดราว 8B ไม่ใช่ Claude/GPT-4)
- ความถูกต้องของข้อเท็จจริงในหัวข้อเฉพาะทาง
- กรณีใช้งานระดับ enterprise ส่วนใหญ่ใน production (ปี 2026 ยังใช้ pipeline อยู่)

## นำไปใช้ (Use It)

| สถานการณ์ | เลือก |
|-----------|------|
| ผู้ช่วยเสียงที่มีความหน่วงต่ำที่สุด | Moshi |
| การโทรแปลสดระหว่างสนทนา | Hibiki |
| เดโมเสียง / งานวิจัย | Moshi, CSM |
| agent ระดับ enterprise ที่ใช้ tools | Pipeline (Lesson 12) ไม่ใช่ Moshi |
| TTS เสียงที่กำหนดเองตาม context | Sesame CSM |
| speech-to-speech ทุกภาษา | GPT-4o Realtime หรือ Gemini 2.5 Live (เชิงพาณิชย์) |

## ข้อควรระวัง (Pitfalls)

- **Tool calling มีจำกัด** Moshi เป็นโมเดลบทสนทนา ไม่ใช่ agent framework ให้ใช้ร่วมกับ pipeline สำหรับ tools
- **การปรับให้เป็นเสียงเฉพาะ** Moshi ใช้ persona เดียวที่เทรนไว้ การโคลนเสียงต้องเป็นการเทรนแยกอีกรอบ
- **ความครอบคลุมภาษา** ฝรั่งเศส + อังกฤษดีมาก ภาษาอื่นมีจำกัด Hibiki-Zero ช่วยได้ แต่คุณยังต้องมีข้อมูลเทรนอยู่ดี
- **ต้นทุนทรัพยากร** session ของ Moshi หนึ่งตัวจะกิน GPU slot หนึ่งตลอด จึงไม่ใช่รูปแบบ deploy แบบ shared-tenant ที่ประหยัด

## ส่งมอบ (Ship It)

บันทึกเป็น `outputs/skill-duplex-pipeline.md` เลือกระหว่าง pipeline กับสถาปัตยกรรม full-duplex สำหรับ workload ของ voice agent พร้อมเหตุผล

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` มันจำลองสถาปัตยกรรม two-stream + inner-monologue ในเชิงสัญลักษณ์
2. **ปานกลาง.** ดึง Moshi จาก HuggingFace รัน server ทดสอบบทสนทนาหนึ่งครั้ง วัดความหน่วงตามเวลาจริงตั้งแต่ผู้ใช้พูดจบจนถึง Moshi เริ่มตอบ
3. **ยาก.** เอา pipeline agent จาก Lesson 12 ของคุณมาเทียบค่า P50 latency กับ Moshi บนประโยคทดสอบที่จับคู่กัน 20 ประโยค แล้วเขียนสรุปว่าเมื่อไรที่ pipeline ชนะในเชิงสถาปัตยกรรมอยู่ดี

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Full-duplex | ฟังและพูดพร้อมกัน | เสียงสอง stream ทำงานพร้อมกันบนโมเดลเดียวกัน |
| Inner monologue | text stream ของโมเดล | Moshi ส่ง text tokens ควบคู่ไปกับ audio output ของมัน |
| Depth transformer | ตัวทำนายระหว่าง codebook | transformer ขนาดเล็กที่ทำนาย 8 codebooks ภายใน frame 80 ms เดียว |
| Mimi | codec ของ Kyutai | 12.5 Hz × 8 codebooks; semantic+acoustic; เป็นตัวขับเคลื่อน Moshi |
| Streaming S2S | เสียง → เสียงแบบสด | การแปล/บทสนทนาทีละ chunk ไม่มีขั้นตอน pipeline |
| Back-channeling | การตอบรับแบบ "Mhm" | Moshi ส่งเสียงรับรู้เล็ก ๆ ได้โดยไม่ทำให้ตาพูดของมันขาดตอน |

## อ่านเพิ่มเติม (Further Reading)

- [Défossez et al. (2024). Moshi — speech-text foundation model](https://arxiv.org/html/2410.00037v2) — บทความวิจัยต้นฉบับ
- [Kyutai Labs (2026). Hibiki-Zero](https://arxiv.org/abs/2602.12345) — การแปลแบบ streaming โดยไม่ใช้ข้อมูลที่จัดแนวแล้ว
- [Sesame (2025). Crossing the uncanny valley of voice](https://www.sesame.com/research/crossing_the_uncanny_valley_of_voice) — สเปกของ CSM
- [Kyutai — Moshi repo](https://github.com/kyutai-labs/moshi) — ติดตั้ง + server
- [OpenAI — Realtime API](https://platform.openai.com/docs/guides/realtime) — คู่แข่งเชิงพาณิชย์แบบปิดซอร์ส
- [Kyutai — Delayed Streams Modeling](https://github.com/kyutai-labs/delayed-streams-modeling) — เฟรมเวิร์ก STT/TTS ที่อยู่เบื้องหลัง
