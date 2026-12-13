# โมเดลภาษาวิดีโอ: Temporal Tokens และ Grounding (Video-Language Models: Temporal Tokens and Grounding)

> วิดีโอไม่ใช่การเรียงภาพนิ่งต่อกัน คลิป 5 วินาทีมีลำดับเหตุและผล มีคำกริยาการกระทำ และมีจังหวะของเหตุการณ์ ซึ่งโมเดลภาพไม่สามารถแทนค่าได้ Video-LLaMA (Zhang et al., มิถุนายน 2023) เปิดตัว video-LLM แบบ open ตัวแรกที่มี audio-visual grounding VideoChat และ Video-LLaVA ขยายรูปแบบนี้ให้กว้างขึ้น ภายในปี 2025 time-aligned M-RoPE ของ Qwen2.5-VL ทำให้ช่องว่างกับโมเดลเชิงพาณิชย์ชั้นนำแคบลง แต่ละระบบจัดการ temporal tokens ต่างกัน ได้แก่ Q-former ต่อคลิป, concat-pool ต่อเฟรม และ time-aligned M-RoPE ต่อโทเคน บทเรียนนี้อ่านรูปแบบเหล่านี้ สร้าง frame sampler แบบ uniform เทียบกับแบบ dynamic และประเมินผลบนงาน temporal grounding

**Type:** Build
**Languages:** Python (stdlib, frame sampler + temporal-grounding evaluator), TypeScript
**Prerequisites:** Phase 12 · 08 (LLaVA-OneVision)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม temporal positional encoding จึงเปลี่ยนประสิทธิภาพของ video VLM ได้ โดยไม่ขึ้นกับ vision encoder
- เปรียบเทียบการสุ่มเฟรมแบบ uniform, dynamic-FPS และ event-driven ด้วยจำนวนโทเคนต่อวินาทีเทียบกับความแม่นยำของ grounding
- อธิบายการออกแบบ Q-former ต่อคลิป (Video-LLaMA) เทียบกับ pooled ต่อเฟรม (Video-LLaVA) เทียบกับ time-aligned M-RoPE ต่อโทเคน (Qwen2.5-VL)
- ระบุ benchmark วิดีโอสี่ตัว ได้แก่ VideoMME, TempCompass, EgoSchema และ Video-MMMU

## ปัญหา (The Problem)

วิดีโอ 1 นาทีที่ 30 FPS มี 1800 เฟรม ที่ 196 visual tokens ต่อเฟรม (ViT-B ที่ 224) รวมเป็น 352k tokens ซึ่งมากกว่า context ของ LLM ใดๆ ในยุค 2024

มีกลยุทธ์ลดขนาดอยู่สามแบบ:

1. สุ่มเฟรมลง (1-8 FPS ขึ้นกับเนื้อหา)
2. pool patch tokens ของแต่ละเฟรมอย่างแรง (bilinear pool ขนาด 3x3 หรือ 4x4)
3. บีบอัดด้วย Q-former ที่รับคลิป 16 เฟรมและให้ output 64 tokens

การแลกเปลี่ยนแต่ละแบบต่างกัน การสุ่มเฟรมทำให้เสียรายละเอียดเชิงเวลา การ pool ทำให้เสียรายละเอียดเชิงพื้นที่ ส่วน Q-former เสียทั้งสองอย่างเล็กน้อยแต่ประหยัด tokens

Temporal position encoding เป็นอีกแกนหนึ่ง โมเดลรู้ได้อย่างไรว่าเฟรมที่ 5 มาก่อนเฟรมที่ 6 ตัวเลือกได้แก่ 1D temporal RoPE แบบธรรมดา (Video-LLaMA), temporal embeddings ที่เรียนรู้ได้ (Video-LLaVA) และ time-aligned M-RoPE แบบ 3 มิติเต็มรูปแบบ (Qwen2.5-VL)

## แนวคิด (The Concept)

### Video-LLaMA: Q-former ต่อคลิป + audio branch

Video-LLaMA (2023) เป็น video-LLM แบบ open ตัวแรก สถาปัตยกรรมประกอบด้วย:

- คลิป 16 เฟรมที่ 2 FPS (รวม 8 วินาที)
- ฟีเจอร์ ViT ต่อเฟรม -> Video Q-former ที่ cross-attend ข้ามทั้ง 16 เฟรม -> 32 learned queries -> LLM
- audio branch ขนาน: waveform -> ImageBind audio encoder -> Audio Q-former -> 32 queries -> LLM

จุดแข็งคือการให้เหตุผลร่วม audio-visual จุดอ่อนคือความยาวคลิปคงที่ และไม่สามารถ grounding เวลาได้ตามต้องการ

### VideoChat และ Video-LLaVA

VideoChat คงแนวคิดของ Video-LLaMA ไว้แต่ตัด audio ออกและทำให้ง่ายขึ้น Video-LLaVA (Lin et al., 2023) เทรน visual encoder ตัวเดียวบนทั้งภาพและเฟรมวิดีโอ ("alignment before projection") ทำให้ได้ representation ที่เป็นหนึ่งเดียว ทั้งสองระบบเป็น frozen-CLIP-encoder + MLP + LLM

ทั้งคู่ไม่รองรับวิดีโอยาว เป็นระบบ 8-16 เฟรมทั้งคู่

### Qwen2.5-VL และ time-aligned M-RoPE

Qwen2.5-VL คง M-RoPE (Multimodal Rotary Position Embedding) ของ Qwen2-VL ไว้ และจัดแนวแกนเวลาให้ตรงกับเวลาจริง patch token แต่ละตัวมีตำแหน่ง (t, h, w) โดย t ตามค่า timestamp จริง ไม่ใช่ลำดับเฟรม Qwen2.5-Omni (บทเรียน 12.20) ต่อมาตั้งชื่อเวอร์ชันเสียงและวิดีโอของแนวคิดเดียวกันนี้ว่า TMRoPE, Time-aligned Multimodal RoPE

ความต่างหลักจาก temporal embedding แบบธรรมดา:

- ใช้เวลาสัมบูรณ์ ไม่ใช่ index โมเดลเห็นว่า "ที่ 4.2 วินาที" ไม่ใช่ "ที่เฟรม 15"
- หมุนต่อโทเคน ไม่ใช่ต่อคลิป visual token แต่ละตัวหมุนอิสระตาม timestamp ของมัน
- รองรับ dynamic FPS ถ้าสุ่มที่ 2 FPS ในส่วนหนึ่งและ 4 FPS ในอีกส่วน time-aligned M-RoPE จัดการระยะห่างที่ไม่สม่ำเสมอนี้ได้โดยธรรมชาติ

time-aligned M-RoPE ทำให้ตอบคำถามแบบ "แมวกระโดดในวินาทีที่เท่าไร" ได้ โมเดลสามารถตอบว่า "ที่ 4.2 วินาที" ส่วน Video-LLaMA ตอบได้เพียง "ช่วงต้นของคลิป"

### กลยุทธ์การสุ่มเฟรม

Uniform: สุ่ม N เฟรมให้กระจายเท่าๆ กันตลอดความยาว เรียบง่ายแต่พลาดจุดที่การเคลื่อนไหวสูงสุด

Dynamic FPS: สุ่มแบบปรับตามความเข้มของการเคลื่อนไหว ใช้ optical flow หรือ frame differencing เลือกช่วงที่เคลื่อนไหวมากเพื่อสุ่มถี่ขึ้น Qwen2.5-VL เทรนด้วยวิธีนี้

Event-driven: รัน detector น้ำหนักเบา แล้วสุ่มเพิ่มในจุดที่เกิดการกระทำ VideoAgent ใช้วิธีนี้

Keyframe + context: สุ่มที่รอยต่อของช็อตและเฟรมข้างเคียงไม่กี่เฟรม ใช้กับเนื้อหาเชิงภาพยนตร์

### การ pool ต่อเฟรม

ที่ 1 FPS และ 576 tokens ต่อเฟรม คลิป 5 นาทีจะมี 172,800 tokens ซึ่งเกิน context 128k ของ Qwen2.5-VL-72B ดังนั้นต้องลด frame rate หรือ pool tokens ต่อเฟรมก่อน

bilinear pool ขนาด 3x3 ลดเหลือ 64 tokens ต่อเฟรม -> 19,200 tokens สำหรับ 5 นาที เป็นจุดที่เหมาะสมสำหรับงานส่วนใหญ่

pool แรงขึ้น (6x6 -> 16 tokens ต่อเฟรม) สำหรับ agent workflow ที่รายละเอียดเชิงพื้นที่สำคัญน้อยกว่า

### benchmark วิดีโอสี่ตัว

- VideoMME: การเข้าใจวิดีโอแบบครอบคลุม ตั้งแต่สั้น กลาง และยาว
- TempCompass: การให้เหตุผลเชิงเวลาละเอียด คำถามแบบ "ก่อน" / "หลัง"
- EgoSchema: วิดีโอมุมมองบุคคลที่หนึ่งแบบระยะยาว
- Video-MMMU: คำถามจากวิดีโอหลายสาขาวิชาแบบ multimodal

การประเมิน video-VLM ที่ครบถ้วนต้องใช้ทั้งสี่ตัว เพราะแต่ละตัวทดสอบแกนที่ต่างกัน TempCompass เน้นเรื่องลำดับทั้งหมด EgoSchema เน้นการให้เหตุผลเกิน 3 นาที VideoMME ครอบคลุมหลายช่วงความยาว

### รูปแบบ output ของ grounding

รูปแบบ output สำหรับ temporal grounding:

- ข้อความอิสระ: "แมวกระโดดราววินาทีที่ 4" อ่านง่ายแต่ไม่แม่นยำ
- JSON แบบมีโครงสร้าง: `{"event": "jump", "start": 4.1, "end": 4.3}` Qwen2.5-VL เทรนรูปแบบนี้
- แบบใช้โทเคน: โทเคนพิเศษ `<time>4.1</time>` แทรกสลับกับคำตอบ video model บางตัวใช้วิธีนี้ ส่วน Qwen2.5-VL เข้ารหัสเวลาไว้ใน position IDs ของ M-RoPE แทน แล้วตอบเป็นข้อความหรือ JSON

แบบใช้โทเคนแม่นยำที่สุดสำหรับการใช้งานต่อเนื่อง output แบบ JSON ของ Qwen2.5-VL parse ได้ทันที

### แนวปฏิบัติที่ดีในปี 2026

สำหรับ video VLM ในปี 2026:

- Encoder: SigLIP 2 หรือ ViT แบบ native-resolution พร้อม time-aligned M-RoPE ใน LLM (Qwen2.5-VL)
- การสุ่มเฟรม: dynamic FPS (1-4 ขึ้นกับการเคลื่อนไหว) พร้อมเพดานจำนวนเฟรมสูงสุด
- การ pool ต่อเฟรม: bilinear 3x3
- Output: JSON แบบมีโครงสร้างที่มีฟิลด์ time และ event
- Benchmark: VideoMME + TempCompass สำหรับทั่วไป และ EgoSchema สำหรับระยะยาว

```figure
video-temporal-patches
```

## ลงมือใช้ (Use It)

`code/main.py` ประกอบด้วย:

- frame sampler แบบ uniform และ dynamic-FPS
- เครื่องมือประเมิน temporal grounding แบบง่าย: กำหนด event "ground truth" ที่เวลา T และ output ของโมเดล แล้วให้คะแนนความแม่นยำพร้อม tolerance
- การเปรียบเทียบระหว่าง Video-LLaMA (16 เฟรม, Q-former), Video-LLaVA (8 เฟรม, MLP) และ Qwen2.5-VL (dynamic FPS + time-aligned M-RoPE)

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-video-vlm-frame-planner.md` เมื่อได้โจทย์วิดีโอ (การเฝ้าระวัง, การจดจำการกระทำ, temporal grounding, การสรุป) มันจะเลือก frame sampler, pooling factor, รูปแบบ output และระดับความแม่นยำที่คาดหวัง

## แบบฝึกหัด (Exercises)

1. สำหรับสาธิตการทำอาหารความยาว 3 นาที ให้เลือกระหว่าง uniform กับ dynamic FPS พร้อมอธิบายด้วยจำนวนโทเคน

2. time-aligned M-RoPE เพิ่มความสามารถอะไรโดยเฉพาะที่ตารางการฝัง temporal embedding แบบธรรมดาทำไม่ได้

3. เขียน JSON schema สำหรับ temporal grounding ที่ VLM เรียนรู้ให้ output ได้ ให้รวม error cases ด้วย

4. อ่านหัวข้อที่ 3 ของ Video-LLaVA เรื่อง "Alignment Before Projection" เหตุใดวิธีนี้จึงดีกว่าการเทรน image encoder และ video encoder แยกกัน

5. จาก leaderboard ของ VideoMME ณ ปี 2026 ช่องว่างระหว่างโมเดล open ที่ดีที่สุดกับโมเดลเชิงพาณิชย์ที่ดีที่สุดคือเท่าไร ส่วนใดของช่องว่างนี้มาจาก temporal encoding และส่วนใดมาจากขนาดของ LLM ฐาน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| Temporal grounding | "คำตอบที่ระบุเวลา" | VLM ให้ช่วงเวลาที่แน่นอนว่าเหตุการณ์เกิดขึ้นเมื่อไร |
| Time-aligned M-RoPE | "TMRoPE" | rotary position แบบ 3 มิติ ที่แกนเวลาตามเวลาสัมบูรณ์ Qwen2.5-VL ใช้กับวิดีโอ และ Qwen2.5-Omni ตั้งชื่อรูปแบบเสียงและวิดีโอของมันว่า TMRoPE |
| Dynamic FPS | "การสุ่มตามการเคลื่อนไหว" | สุ่มเฟรมมากขึ้นในช่วงที่เคลื่อนไหวสูง และน้อยลงในช่วงที่นิ่ง |
| Frame pooling | "บีบอัดเชิงพื้นที่ต่อเฟรม" | ลดจำนวน patch ต่อเฟรมด้วย bilinear interpolation ก่อนเข้า LLM |
| Video Q-former | "ตัวบีบอัดคลิป" | คอขวด cross-attention ที่แมป N เฟรมไปเป็น K learned queries |
| VideoMME | "video bench" | benchmark วิดีโอแบบครอบคลุมช่วงสั้น/กลาง/ยาว มากกว่า 2500 ตัวอย่าง |

## การอ่านเพิ่มเติม (Further Reading)

- [Zhang et al. — Video-LLaMA (arXiv:2306.02858)](https://arxiv.org/abs/2306.02858)
- [Li et al. — VideoChat (arXiv:2305.06355)](https://arxiv.org/abs/2305.06355)
- [Lin et al. — Video-LLaVA (arXiv:2311.10122)](https://arxiv.org/abs/2311.10122)
- [Qwen Team — Qwen2.5-VL (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)
- [Lin et al. — VILA-1.5 (arXiv:2312.07533)](https://arxiv.org/abs/2312.07533)
