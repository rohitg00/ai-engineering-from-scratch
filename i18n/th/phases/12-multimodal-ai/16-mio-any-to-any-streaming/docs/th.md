# MIO และ Any-to-Any Streaming Multimodal Models (MIO and Any-to-Any Streaming Multimodal Models)

> GPT-4o มาพร้อมผลิตภัณฑ์ที่โมเดลแบบเปิดส่วนใหญ่ทำซ้ำไม่ได้: เอเจนต์ที่ฟังเสียง ดูวิดีโอ และตอบกลับด้วยเสียงแบบเรียลไทม์ คำตอบจากฝั่ง open ecosystem ภายในปลายปี 2024 คือ MIO (Wang et al., กันยายน 2024) MIO ทำ tokenize ข้อความ ภาพ เสียงพูด และดนตรี แล้วเทรน causal transformer หนึ่งตัวบนลำดับที่สลับกันของแต่ละ modality และสร้างผลลัพธ์จาก modality ใดก็ได้ไปยัง modality ใดก็ได้ AnyGPT (Zhan et al., กุมภาพันธ์ 2024) เป็น proof of concept, MIO คือการขยายสเกล, และ Unified-IO 2 (Allen AI, ธันวาคม 2023) เป็นญาติที่มี vision + action grounding บทเรียนนี้อ่านรูปแบบ any-to-any ได้แก่ tokenizer สี่ตัว, transformer หนึ่งตัว และการ decode ที่เหมาะกับ streaming

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, four-modality token allocator + streaming decode loop)
**Prerequisites:** Phase 12 · 11 (Chameleon), Phase 6 (Speech and Audio)
**Time:** ~120 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- ออกแบบ shared vocabulary ที่รองรับ token ของข้อความ ภาพ เสียงพูด และดนตรีโดยไม่ชนกัน
- เปรียบเทียบ SEED-Tokenizer (ภาพ) กับ SpeechTokenizer residual-VQ (เสียงพูด) ในแง่ trade-off ระหว่างการบีบอัดและการสร้างกลับ
- อธิบาย curriculum สี่ขั้นที่สร้างความสามารถ any-to-any generation
- ระบุชื่อ recipe แบบเปิดสามแบบของ any-to-any และ trade-off หลักของแต่ละแบบ: MIO, AnyGPT, Unified-IO 2

## ปัญหา (The Problem)

โมเดล multimodal แบบรวมเป็นสิ่งที่พูดได้ง่าย แต่สร้างให้ใช้งานได้ในสเกลใหญ่ได้ยาก ระบบ "any-to-any" ส่วนใหญ่จนถึงปี 2024 ทำงานแบบ pipeline: โมเดลภาพ → การแทนค่าเป็นข้อความ → โมเดลเสียงพูด → เสียง แต่ละขั้นทำให้ข้อมูลสูญหาย เพิ่ม latency และทำให้การเทรนซับซ้อนขึ้น วิดีโอเดโมของ GPT-4o แสดงทางเลือกแบบโมเดลเดียวที่ตอบสนองภายในต่ำกว่าหนึ่งวินาที ส่วนระบบแบบเปิดตามหลังอยู่หลายเดือน

ความท้าทายด้านวิศวกรรม:

- Tokenizer ต้องมีครบทุก modality, บีบอัดได้โดยไม่สูญเสียมากพอจะสร้างกลับได้, และให้ token ในอัตราที่ transformer รับไหว
- Vocabulary เดียวต้องจัดพื้นที่ให้ข้อความ (32k+), ภาพ (8k+), เสียงพูด (4k+), ดนตรี (8k+) รวมขั้นต่ำกว่าห้าหมื่นรายการ
- ข้อมูลการเทรนต้องครอบคลุมทุกคู่ input-output (text→image, image→speech, speech→image ฯลฯ) มิฉะนั้นโมเดลต้องประกอบความสามารถขึ้นเอง
- การ inference ต้อง stream output token ให้เร็วพอสำหรับ latency ของการสนทนา (<500ms time-to-first-audio-byte)

## แนวคิดหลัก (The Concept)

### Tokenizer สี่ตัวสำหรับสี่ modality

ชุด tokenizer ของ MIO:

- Text: BPE มาตรฐาน, vocab ประมาณ 32000
- Image: SEED-Tokenizer (2023) ซึ่งเป็น discrete image tokenizer ที่มี codebook 8192 รายการ และปล่อย 32 token ต่อภาพ
- Speech: SpeechTokenizer residual-VQ (2023) ซึ่งเข้ารหัสคลื่นเสียง 16kHz เป็น 8 codebook แบบลำดับชั้น ระดับแรกเป็นเนื้อหาหยาบ ระดับหลังเพิ่ม prosody และ speaker identity MIO เก็บระดับเนื้อหาไว้พร้อมระดับ timbre สามระดับแรก ระดับละ 1024 code จึงได้ speech ID 4096 รายการ
- Music: residual-VQ ที่คล้ายกัน (ตระกูล MusicGen / Encodec ของ Meta) 4-8 codebook MIO เองไม่ได้มี music tokenizer (modality ที่สี่ของมันคือวิดีโอ ซึ่งส่งเฟรมผ่าน image tokenizer) toy ในบทเรียนนี้เพิ่ม music เพื่อแสดงให้เห็นว่า modality ใหม่จองช่วง ID ของตัวเองอย่างไร

แต่ละ modality ให้ token เป็นจำนวนเต็ม token เหล่านี้ได้ช่วง ID ที่ไม่ทับซ้อนกันใน shared vocabulary:

```
text:   0..31999
image:  32000..40191  (8192 image tokens)
speech: 40192..44287  (4 codebooks x 1024 speech tokens)
music:  44288..52479  (8192 music tokens, the toy's extension)
sep:    52480..52485  (<image>, <speech>, <music>, </...>)
```

รวม: vocabulary ประมาณ 52k input embedding และ output projection ครอบคลุมทั้งหมดนี้

### การ decode แบบ streaming

การสร้างเสียงพูดใช้ residual-VQ transformer ทำนาย speech token ระดับฐาน (layer 0) ส่วน residual quantizer ที่ decode แบบขนานทำนายเลเยอร์ที่ตามมา token layer 0 แต่ละตัวแทนเสียงประมาณ 50ms ที่ 16kHz

รูปแบบการ stream:

1. ผู้ใช้พูดเข้าไมค์; audio tokenizer แบบเรียลไทม์ปล่อย speech token ทุก 50ms
2. MIO รับ token เมื่อมาถึง (prompt prefill + incremental forward)
3. Output token ถูก stream ออกมาเมื่อสร้างเสร็จ; parallel speech decoder แปลงเป็น audio sample ด้วย latency ประมาณ 50-150ms
4. Time-to-first-audio-byte: เปเปอร์ของ MIO ไม่ได้รายงานตัวเลข latency งบประมาณด้านล่างประเมินว่าดีไซน์นี้อยู่ที่ราว 300ms ในกรณีที่ดีที่สุด เทียบกับ ~250ms ของ GPT-4o

Mini-Omni (arXiv:2408.16725), GLM-4-Voice (arXiv:2412.02612) และ Moshi (arXiv:2410.00037) เป็นดีไซน์ speech-LLM แบบ streaming ที่เสริมกัน โดยเฉพาะ Moshi ทำ round-trip 160ms บน GPU ตัวเดียว

### Curriculum สี่ขั้น

curriculum การเทรนของ MIO:

1. ขั้นที่ 1 — alignment คอร์ปัสคู่ modality ขนาดใหญ่: text-image, text-speech, text-music แต่ละคู่ใช้ช่วง vocabulary ของตัวเอง ใช้เทรน shared vocabulary
2. ขั้นที่ 2 — interleaved เอกสาร multi-modality ที่สลับกัน (บล็อกที่มีภาพและวิดีโอ พอดแคสต์ที่มี transcript ฯลฯ) ใช้เทรน cross-modality context
3. ขั้นที่ 3 — speech-enhanced ข้อมูลเสียงเพิ่มเติมเพื่อยกระดับคุณภาพเสียงพูด โดยไม่ทำให้ความสามารถด้านข้อความลดลง
4. ขั้นที่ 4 — SFT การ instruction tuning ข้าม modality: VQA, captioning, narration, บทสนทนา speech-to-speech

การข้ามขั้นใดขั้นหนึ่งทำให้ความสามารถเฉพาะด้านลดลง: ข้ามขั้นที่ 2 โมเดลจะเสียความสามารถด้าน cross-modality context; ข้ามขั้นที่ 3 เสียงพูดจะออกมาไม่ดี

### Chain-of-visual-thought

MIO นำเสนอ chain-of-visual-thought: โมเดลปล่อย image token ระหว่างทางเป็นขั้นตอนการให้เหตุผล สำหรับคำถาม "แมวกำลังปีนต้นไม้อยู่หรือเปล่า?" โมเดลจะ:

1. ปล่อย `<image>` token ที่เรนเดอร์ฉาก (จากภาพ input หรือสเก็ตช์)
2. ปล่อยข้อความที่วิเคราะห์สเก็ตช์
3. ปล่อยคำตอบสุดท้าย

ภาพกลางที่เรนเดอร์ออกมาทำหน้าที่เป็น scratchpad ผลเบนช์มาร์กดีขึ้นในงาน spatial reasoning แนวคิดนี้สะท้อน chain-of-thought ของการให้เหตุผลด้วยข้อความ

### คู่แข่งใน any-to-any

- AnyGPT (arXiv:2402.12226): 4 modality (ข้อความ ภาพ เสียงพูด ดนตรี) ดีไซน์คล้ายกัน
- Unified-IO 2 (arXiv:2312.17172): เพิ่ม output ด้าน vision action, depth, normals มีความหลากหลายของงานมากกว่า แต่สเกลเล็กกว่า
- NExT-GPT (arXiv:2309.05519): LLM + diffusion decoder เฉพาะแต่ละ modality ไม่ใช่แนวทางโมเดลเดียว
- CoDi (arXiv:2305.11846): composable diffusion; any-to-any ผ่าน shared latent

MIO ใกล้เคียงกับ any-to-any แบบ pure-token ที่สุด AnyGPT เป็นบรรพบุรุษในเชิงแนวคิดของมัน

### งบประมาณ latency

สำหรับผลิตภัณฑ์แบบสนทนา ทุก component มีผลต่อ latency:

- Mic ถึง audio token: ~50ms
- Prefill (audio token + ประวัติการสนทนา): ~100ms บนโมเดล 8B
- Output token แรก: ~50ms
- Parallel residual-VQ + speech decoder: ~100-150ms

Time-to-first-audio-byte รวม: ขั้นต่ำประมาณ 300ms GPT-4o อ้างว่าได้ ~250ms Moshi อ้างว่าได้ 160ms ทั้ง MIO และ AnyGPT ไม่เผยแพร่ตัวเลขที่วัดได้ ดังนั้นให้ถือว่างบประมาณนี้เป็นค่าประมาณ ไม่ใช่ benchmark

### ทำไม any-to-any ยังยาก

แม้ในปี 2026 โมเดล any-to-any แบบเปิดยังตามหลังโมเดลแบบปิดในสองด้าน:

- คุณภาพเสียงพูด residual-VQ tokenizer สูญเสียข้อมูล เสียงสนทนาจึงฟังเหมือนหุ่นยนต์เมื่อเทียบกับเสียงระดับ ElevenLabs
- การให้เหตุผลข้าม modality การขอให้โมเดล "ร้องเพลงเกี่ยวกับสิ่งที่คุณเห็น" ยังล้มเหลวบ่อยกว่างานที่ใช้ vision ล้วน ๆ

นี่คือปัญหาวิจัยที่ยังเปิดอยู่ Qwen3-Omni (บทที่ 12.20) เป็นความพยายามแบบเปิดที่ก้าวหน้าที่สุดในปี 2025

```figure
any-to-any-stream
```

## การใช้งาน (Use It)

`code/main.py`:

- กำหนดการจัดสรร vocabulary สี่ modality และพิมพ์ออกมา
- ส่งรายการ input แบบ multimodal (ข้อความ, ภาพ, audio-clip, ดนตรี) ผ่าน tokenizer router
- จำลองการ streaming decode สำหรับการตอบกลับ text-to-speech พร้อมนับ latency
- คำนวณ time-to-first-audio-byte ที่คาดไว้จาก latency ของ encoder, prefill และ decoder

## การนำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-any-to-any-pipeline-auditor.md` รับ conversational product spec (modality ขาเข้า, modality ขาออก, เป้า latency) แล้วตรวจสอบตัวเลือกการออกแบบในตระกูล MIO และคำนวณงบประมาณ latency

## แบบฝึกหัด (Exercises)

แบบฝึกหัดที่ 1.

ผลิตภัณฑ์ของคุณรับ input เป็นเสียงพูดและส่ง output เป็นเสียงพูด เป้างบประมาณ latency แบบ end-to-end คือเท่าไร ระบุ component ที่ใช้เวลา

แบบฝึกหัดที่ 2.

SpeechTokenizer residual-VQ ใช้ 8 codebook จงเสนอเหตุผลว่าทำไมการ parallel-decode เลเยอร์ residual จึงจำเป็น (เทียบกับแบบ sequential) และช่วยลด latency ได้เท่าไร

แบบฝึกหัดที่ 3.

Vocabulary ของคุณมี text 32k + image 8k + speech 4k เพิ่ม music 8k และ separator ประมาณ 10 ตัว ต้นทุนพารามิเตอร์ของ embedding matrix ที่ hidden dim 4096 คือเท่าไร

แบบฝึกหัดที่ 4.

Chain-of-visual-thought ปล่อยภาพกลาง คำถามประเภทใดได้ประโยชน์ และประเภทใดได้รับผลเสียจาก token ที่เพิ่มขึ้น

แบบฝึกหัดที่ 5.

อ่าน Moshi (arXiv:2410.00037) อธิบายเทคนิค "inner monologue" ของมัน และเปรียบเทียบกับ chain-of-visual-thought ของ MIO

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|---------|-----------------|--------------------|
| Any-to-any | "Multimodal in/out" | โมเดลเดียวที่รับและส่งข้อความ ภาพ เสียงพูด และดนตรีได้ทุกทิศทาง |
| Residual-VQ | "ชุด speech tokenizer" | tokenization แบบ multi-codebook ที่แต่ละเลเยอร์เพิ่มข้อมูล โดยเลเยอร์ฐานเป็นเนื้อหา เลเยอร์หลังเป็น prosody |
| SEED-Tokenizer | "รหัสภาพ" | discrete image tokenizer ที่มี codebook 8192 รายการและ 32 token ต่อภาพ ใช้โดย MIO |
| Chain-of-visual-thought | "scratchpad ภาพ" | โมเดลสร้างภาพกลางเป็นขั้นตอนการให้เหตุผลก่อนคำตอบสุดท้าย |
| Time-to-first-audio-byte | "TTFAB" | latency จากเสียงของผู้ใช้ถึง audio output ชุดแรก; <500ms เพื่อให้รู้สึกเหมือนการสนทนา |
| Four-stage curriculum | "สูตรการเทรน" | Alignment -> interleaved -> speech-enhanced -> SFT เรียงตามลำดับนี้ |
## อ่านเพิ่มเติม (Further Reading)

- [Wang et al. — MIO (arXiv:2409.17692)](https://arxiv.org/abs/2409.17692)
- [Zhan et al. — AnyGPT (arXiv:2402.12226)](https://arxiv.org/abs/2402.12226)
- [Lu et al. — Unified-IO 2 (arXiv:2312.17172)](https://arxiv.org/abs/2312.17172)
- [Wu et al. — NExT-GPT (arXiv:2309.05519)](https://arxiv.org/abs/2309.05519)
- [Tang et al. — CoDi (arXiv:2305.11846)](https://arxiv.org/abs/2305.11846)
