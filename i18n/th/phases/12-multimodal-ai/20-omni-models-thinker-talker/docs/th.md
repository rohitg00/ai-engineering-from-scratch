# โมเดล Omni: Qwen2.5-Omni และการแยก Thinker-Talker (Omni Models: Qwen2.5-Omni and the Thinker-Talker Split)

> การเดโมผลิตภัณฑ์ของ GPT-4o ในเดือนพฤษภาคม 2024 สร้างความเปลี่ยนแปลงครั้งใหญ่ ไม่ใช่เพราะตัวโมเดลพื้นฐาน แต่เพราะรูปแบบของผลิตภัณฑ์ คืออินเทอร์เฟซเสียงที่คุณพูดคุยได้ โมเดลเห็นสิ่งที่กล้องเห็น และพูดตอบกลับได้ภายในไม่ถึง 250ms ชุมชน open source ใช้เวลาที่เหลือของปี 2024 และ 2025 ไล่ตามให้ทันผลิตภัณฑ์แบบนั้น Qwen2.5-Omni (มีนาคม 2025) เป็นดีไซน์ open ที่เป็นต้นแบบ ประกอบด้วย Thinker (transformer ขนาดใหญ่ที่สร้างข้อความ) และ Talker (transformer ที่สร้างเสียงพูดแบบขนานกัน) เชื่อมกันด้วย speech token แบบ streaming Mini-Omni ทำให้โครงสร้างนี้เรียบง่ายขึ้น Moshi ทำ latency ได้เทียบเท่า และ GLM-4-Voice ขยายไปถึงภาษาจีน บทเรียนนี้อธิบายสถาปัตยกรรม Thinker-Talker และงบประมาณ latency ที่ทำให้บทสนทนาแบบ real-time แบบ streaming ทำงานได้จริง

**Type:** Build
**Languages:** Python (stdlib, streaming pipeline latency simulator + VAD loop), TypeScript
**Prerequisites:** Phase 12 · 19 (audio-LLMs), Phase 12 · 16 (any-to-any)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยก pipeline ของการ inference ออกเป็น Thinker (การให้เหตุผลด้วยข้อความ) และ Talker (การสังเคราะห์เสียงพูด) และอธิบายว่าทำไมการทำงานขนานแบบ streaming ถึงได้ผล
- คำนวณงบประมาณ time-to-first-audio-byte (TTFAB) สำหรับการโต้ตอบแบบสนทนา ทีละส่วนประกอบ
- อธิบาย position encoding แบบ time-aligned ของ TMRoPE ที่ครอบคลุม vision, audio และ text ภายใน Thinker
- ระบุรูปแบบการสนทนาแบบ real-time สองแบบคือ half-duplex และ full-duplex และอธิบายว่า VAD turn-taking ขับเคลื่อนการส่งต่อในโหมด half-duplex อย่างไร

## ปัญหา (The Problem)

voice assistant แบบ real-time ต้องทำงานหลายอย่างพร้อมกันและรวดเร็ว:

1. ฟังผู้ใช้ tokenization ของเสียงพูดแบบ real-time และ voice activity detection (VAD) เพื่อรู้ว่าผู้ใช้พูดจบแล้ว
2. มองเห็นได้ถ้าจำเป็น input จากกล้องที่ 2-4 FPS ส่งเข้า Thinker พร้อมกับเสียง
3. คิด สร้างคำตอบจากประวัติการสนทนา
4. พูด สังเคราะห์ audio token ถอดเป็น waveform และ stream ไปยังลำโพงของผู้ใช้

แต่ละขั้นตอนเพิ่ม latency ให้ความรู้สึกเป็นบทสนทนาต้องให้ round-trip รวม < 500ms เพราะต่ำกว่านั้นผู้ใช้จะไม่รู้สึกถึงความหน่วงอีก GPT-4o อ้างว่าอยู่ที่ประมาณ 250ms Moshi ประมาณ 160ms Qwen2.5-Omni ประมาณ 350-500ms

ทุกส่วนประกอบต้องเป็น streaming ไม่มีอะไรที่ทำได้ด้วยการ "รวบรวมทั้งหมดแล้วค่อย decode"

## แนวคิด (The Concept)

### Thinker และ Talker

การแยกส่วนของ Qwen2.5-Omni มีดังนี้

- Thinker: transformer สร้างข้อความขนาด 7B-80B รับ token ของข้อความ ภาพ และเสียงที่สลับกันเป็นลำดับ แล้ว output เป็น text token ที่แทนสิ่งที่จะพูด
- Talker: transformer สร้างเสียงพูดขนาดเล็กกว่า (200M-1B) รับ text output token จาก Thinker พร้อม speech-context token ล่าสุด แล้ว output เป็น discrete speech token (index ของ residual-VQ)
- Speech decoder: waveform decoder แบบ streaming (ตระกูล SNAC, MoVQGAN) ที่รับ speech token แล้วแปลงเป็น audio sample แบบ real time

การแยกส่วนนี้สำคัญ Thinker ต้องใหญ่เพื่อให้การให้เหตุผลดี ส่วน Talker เล็กได้เพราะงานของมันเป็นงานเฉพาะที่ คือแปลงข้อความเป็น speech token Talker ที่ใหญ่ขึ้นไม่ได้แสดงอารมณ์ได้มากขึ้น แค่ช้าลง

การรันทั้งสองส่วนแบบขนาน:

1. Thinker สร้าง text token $t_i$
2. Talker รับ $t_i$ (ผ่าน streaming) แล้วสร้าง speech token $s_i, s_{i+1}, \ldots, s_{i+k}$
3. Speech decoder รับ speech token ตามที่มาถึง แล้วสร้าง audio sample
4. เมื่อ Thinker ไปถึง text token $t_{i+3}$ Talker ได้ stream เสียงของ $t_0, \ldots, t_{i+2}$ ออกไปแล้ว

### TMRoPE — ตำแหน่งหลายโมดัลที่สอดคล้องกับเวลา

Thinker ต้องรวม image frame (เข้ามาที่ประมาณ 4 FPS), audio frame (เข้ามาที่ 50 frame ต่อวินาที) และข้อความจากประวัติการสนทนา การเรียงลำดับแบบง่ายๆ (ภาพทั้งหมด แล้วเสียงทั้งหมด แล้วข้อความ) จะทำให้สูญเสียการจัดแนวตามเวลา

TMRoPE กำหนด timestamp แบบสัมบูรณ์ให้กับทุก token เช่น vision token ที่ t=2.3s audio token ที่ t=2.32s และ text token จากผู้ใช้ที่ว่า "stop" ที่ t=2.35s RoPE หมุน attention ตาม timestamp ทำให้โมเดลเห็นว่า token เหล่านี้เกิดขึ้นพร้อมกันในเชิงเวลา

นี่คือโครงสร้างพื้นฐานที่ทำให้ประโยคอย่าง "เขาโบกมือขณะพูดว่าสวัสดี" ทำงานได้ โมเดลเห็น video frame และเสียงในช่วงเวลาเดียวกัน

### การสังเคราะห์เสียงพูดแบบ streaming

speech token ต้อง stream Mini-Omni (Xie & Wu, 2024) เสนอแนวคิด "language model ที่ฟังได้ พูดได้ ขณะคิดไปด้วยแบบ streaming" โดย text output token ของ Thinker และ speech output token ของ Talker สลับกันอยู่ในลำดับเดียวกัน Talker เริ่มทำงานทันทีที่ Thinker ยืนยัน text token ถัดไป ไม่มีขอบเขต batch

Moshi (Défossez และคณะ, ตุลาคม 2024) เป็น open implementation ที่เร็วที่สุด ให้ TTFAB 160ms บน A100 ตัวเดียว สถาปัตยกรรมคือโมเดล transformer 7B ตัวเดียวที่สร้าง text และ speech token สลับตำแหน่งกัน โดยมี "inner monologue" แยก stream ของการคิดออกจาก stream ของการพูด ในทางปฏิบัติ นี่คือ Thinker + Talker ที่รวมเป็นโมเดลเดียวด้วยการเทรนที่ออกแบบมาอย่างระมัดระวัง

### VAD และการสลับผลัดพูด

Voice activity detection ทำงานที่ฝั่ง input มีสองรูปแบบ

- Half-duplex: ผู้ใช้พูด โมเดลฟัง โมเดลพูด ผู้ใช้ฟัง มีการส่งต่อชัดเจนผ่านการตรวจจับความเงียบด้วย VAD (ประมาณ 200ms)
- Full-duplex: ทั้งสองฝ่ายพูดพร้อมกันได้ โมเดลสามารถ backchannel ("อืม") หรือแทรกได้ ซึ่งยากกว่ามาก Moshi รองรับรูปแบบนี้

Qwen2.5-Omni รองรับ half-duplex เป็นค่าเริ่มต้น โดยสลับผลัดพูดด้วย silence threshold ส่วน full-duplex ต้องจัดการที่ชั้น application

### Qwen3-Omni (พฤศจิกายน 2025)

รุ่นต่อจากนี้ ใช้ Thinker ขนาด Qwen3-80B มี Talker ที่ใหญ่ขึ้น และ TMRoPE-v2 ที่ปรับปรุงแล้ว latency ใกล้เคียง 250ms ของ GPT-4o มี open weights และผลการทดสอบบน OmniBench แข่งขันกับ Gemini 2.0 Live ได้

### งบประมาณ latency ในระบบจริง

สำหรับการโต้ตอบแบบ streaming ทั่วไป

- ไมค์ -> audio token: 40-80ms
- Prefill (prompt + ประวัติ): 100-200ms ที่ 7B และมากกว่านั้นมากที่ 70B
- text token แรกของ Thinker: 40ms
- Talker ประมวลผล text token แรก: 20ms
- speech token แรกถูกยืนยัน: 40ms
- Residual-VQ decode: 30ms
- Speech waveform decode: 50-80ms

TTFAB รวม: 320-490ms ที่ 7B, 600-900ms ที่ 70B คุณภาพระดับ frontier มักหมายถึง 70B ขึ้นไป จึงเป็นที่มาของช่องว่างด้าน latency ระดับ frontier

### การคำนวณอัตราของ token

ที่เสียงพูด 16kHz โดยมี speech token พื้นฐาน 50 Hz คุณต้องการ speech token 50 ตัวต่อวินาทีของ output Talker ต้องสร้าง ≥50 tok/s เพื่อตามให้ทัน ที่ throughput ของ LLM ทั่วไปอยู่ที่ 30-80 tok/s บน H100 Talker ขนาดเล็ก (200-300M) เร็วพอ ส่วน Talker 7B จะตามไม่ทัน

นี่คือเหตุผลที่มีโมเดล Talker ขนาดเล็กเฉพาะทางอยู่ แทนที่จะใช้โมเดลหลักไปเลย

```figure
l5-thinker-talker
```

## การใช้งาน (Use It)

`code/main.py`:

- จำลอง pipeline แบบ Thinker-Talker ด้วยอัตราการสร้าง token ที่ mock ขึ้น
- คำนวณ TTFAB สำหรับขนาดโมเดลและ sample rate ของไมค์ที่ปรับค่าได้
- สาธิตการสลับผลัดพูดแบบ half-duplex ด้วย silence threshold ของ VAD

## การนำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-omni-streaming-budget.md` จาก TTFAB เป้าหมายและชุดฟีเจอร์ของผลิตภัณฑ์เสียงแบบ real-time (vision-in, สองภาษา, full-duplex) จะเลือกระหว่าง Qwen2.5-Omni, Qwen3-Omni, Moshi หรือ Mini-Omni และกำหนดขนาดของ Thinker/Talker

## แบบฝึกหัด (Exercises)

1. TTFAB เป้าหมายของคุณคือ 300ms ถ้าใช้ Thinker 7B และ Talker 300M ให้เขียน latency ของทุกส่วนประกอบออกมา

2. Qwen2.5-Omni ใช้ TMRoPE จงอธิบายว่าโมเดลเห็นอะไรในกรณีที่ผู้ใช้เริ่มพูดที่ t=1s และกล้องจับท่าทางได้ที่ t=1.2s

3. full-duplex ต้องให้โมเดลส่งเสียงออกในขณะที่กำลังฟัง เสนอรูปแบบข้อมูลสำหรับเทรนที่สอนพฤติกรรมนี้

4. อ่าน Section 4 ของ paper ของ Moshi อธิบายการแยก "inner monologue" และเหตุผลที่มันหลีกเลี่ยงการแยก Thinker-Talker ได้

5. คำนวณงบประมาณ throughput: Talker ต้องสร้าง token เร็วแค่ไหนจึงจะตามทัน เสียงพูด 16kHz ที่ 50 base-layer token ต่อวินาที

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Thinker | "สมองที่ใช้คิด" | transformer ขนาดใหญ่ที่สร้างข้อความ ระบุว่าจะพูดอะไร |
| Talker | "ปากที่สร้างเสียงพูด" | transformer ขนาดเล็กที่สร้าง speech token แบบ discrete จากข้อความของ Thinker |
| TTFAB | "งบประมาณ latency" | Time-to-first-audio-byte: ตั้งแต่ผู้ใช้พูดจบจนถึง audio sample แรกที่ส่งออก |
| TMRoPE | "RoPE แบบ time-aligned" | การเข้ารหัสตำแหน่งที่ใช้ timestamp สัมบูรณ์ข้าม vision, audio และ text |
| Half-duplex | "การสลับผลัดพูด" | ผู้ใช้และโมเดลสลับกันพูด VAD silence ตรวจจับว่าผู้ใช้พูดจบแล้ว |
| Full-duplex | "พูดพร้อมกัน" | โมเดลพูดและฟังพร้อมกันได้ สามารถ backchannel ได้ |
| Inner monologue | "การแยกแบบ Moshi" | การออกแบบโมเดลเดียวที่ stream การคิดและ stream การพูดสลับกัน |

## อ่านเพิ่มเติม (Further Reading)

- [Xu et al. — Qwen2.5-Omni (arXiv:2503.20215)](https://arxiv.org/abs/2503.20215)
- [Qwen Team — Qwen3-Omni (arXiv:2509.17765)](https://arxiv.org/html/2509.17765v1)
- [Xie & Wu — Mini-Omni (arXiv:2408.16725)](https://arxiv.org/abs/2408.16725)
- [Défossez et al. — Moshi (arXiv:2410.00037)](https://arxiv.org/abs/2410.00037)
- [Zeng et al. — GLM-4-Voice (arXiv:2412.02612)](https://arxiv.org/abs/2412.02612)
