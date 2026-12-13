# ตระกูล Qwen-VL และวิดีโอ Dynamic-FPS (Qwen-VL Family and Dynamic-FPS Video)

> ตระกูล Qwen-VL — Qwen-VL (2023), Qwen2-VL (2024), Qwen2.5-VL (2025), Qwen3-VL (2025) — คือสายตระกูลโมเดล vision-language แบบเปิดที่มีอิทธิพลมากที่สุดในปี 2026 แต่ละรุ่นมีการเดิมพันด้านสถาปัตยกรรมที่ชี้ขาดเพียงหนึ่งอย่าง และระบบนิเวศแบบเปิดทั้งหมดก็ลอกเลียนตามภายในสิบสองเดือน ได้แก่ dynamic resolution แบบ native ผ่าน M-RoPE, การสุ่มเฟรมแบบ dynamic-FPS ที่จัดแนวเวลาแบบ absolute, window attention ใน ViT และรูปแบบ output ของ agent ที่มีโครงสร้าง เมื่อถึง Qwen3-VL สูตรก็เริ่มนิ่งแล้ว: encoder แบบ 2D-RoPE-ViT ที่รับ input ตาม aspect ratio เดิม, MLP projector ที่ต่อเข้ากับ Qwen3 language base ขนาดใหญ่ และขั้นตอนการเทรนที่ให้ความสำคัญกับ OCR, grounding และพฤติกรรม agent ในฐานะเป้าหมายหลัก บทเรียนนี้อ่านตระกูลโมเดลตามลำดับเวลา เพื่อให้คุณเข้าใจว่าทำไมทุกตัวปรับค่าจึงอยู่ตรงตำแหน่งที่เป็นอยู่

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, M-RoPE encoder + dynamic-FPS sampler)
**Prerequisites:** Phase 12 · 06 (patch-n'-pack)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณการหมุนสามแกนของ M-RoPE (temporal, height, width) และอธิบายว่าทำไมต้องใช้ทั้งสามแกน
- เลือกกลยุทธ์การสุ่มเฟรมแบบ dynamic-FPS สำหรับวิดีโอหนึ่ง และให้เหตุผลเรื่องการแลกระหว่าง tokens-per-second กับความแม่นยำในการตรวจจับเหตุการณ์
- ระบุการอัปเกรดสี่รุ่นของ Qwen-VL ตามลำดับ และอธิบายว่าแต่ละรุ่นทำให้เกิดอะไรขึ้นได้บ้าง
- เชื่อมต่อรูปแบบ output เป็น JSON ของ agent แบบ Qwen2.5-VL และ parse tool call ที่มีโครงสร้างจาก response ของ VLM

## ปัญหา (The Problem)

Qwen-VL เปิดตัวในเดือนสิงหาคม 2023 เพื่อตอบโต้ LLaVA-1.5 และ BLIP-2 ช่องว่างที่ทีม Qwen มุ่งเป้ามีสามด้าน ได้แก่ ความละเอียด วิดีโอ และ output ที่มีโครงสร้าง

ความละเอียด: LLaVA-1.5 ทำงานที่ 336x336 ใช้ได้กับรูปถ่าย แต่ใช้กับใบแจ้งหนี้ภาษาจีนหรือภาพสกรีนช็อตสเปรดชีตที่หนาแน่นไม่ได้เลย นวัตกรรมแรกของ Qwen-VL คือความละเอียด 448x448 และ output เป็น bounding box ที่ผูกกับ grounding ทำให้โมเดลชี้ไปยังวัตถุต่าง ๆ ได้

วิดีโอ: Video-LLaMA ซ้อน encoder ต่อเฟรมแล้วป้อนเข้า LLM ซึ่งใช้ได้กับคลิปสั้น แต่ไม่เหมาะกับวิดีโอหลายนาทีที่แกนเวลาคือสัญญาณสำคัญ ทีม Qwen ต้องการ encoder เดียวที่เข้าใจเวลาได้

Output ที่มีโครงสร้าง: LLaVA ให้ output เป็นข้อความอิสระ แต่ agent ต้องการ JSON Qwen-VL จึงถูกเทรนด้วยรูปแบบ output เป็น JSON ที่ชัดเจน รวมถึงพิกัด bounding box ในรูปข้อความ

Qwen-VL ทุกรุ่นขยายแกนใดแกนหนึ่งในสามแกนนี้

## แนวคิด (The Concept)

### Qwen-VL (สิงหาคม 2023)

รุ่นแรก ใช้ OpenCLIP ViT-bigG/14 เป็น encoder (2.5B params), Q-Former ที่เข้ากันได้กับ LLama (1 ขั้น ใช้ 256 queries) และ Qwen-7B เป็น base ผลงานหลักมีดังนี้:

- ความละเอียด 448x448 (ในตอนนั้นถือเป็น SOTA ของ VLM แบบเปิด)
- Grounding: เทรนด้วยคู่ภาพ-ข้อความที่มี output เป็น coordinate token แบบชัดเจน เช่น "The cat is at <box>(112, 204), (280, 344)</box>"
- เทรนภาษาจีนและอังกฤษแบบหลายภาษาตั้งแต่ต้น

ผลลัพธ์ benchmark ในตอนนั้น: สูสีกับ GPT-4V ในภาษาอังกฤษ และนำหน้าในภาษาจีน หัวข้อเด่นที่แท้จริงคือ grounding supervision

### Qwen2-VL (กันยายน 2024) — M-RoPE และความละเอียดแบบ native

Qwen2-VL แทนที่สแต็กความละเอียดคงที่ + Q-Former ด้วย encoder ViT ที่รองรับ dynamic resolution แบบ native การเปลี่ยนแปลงหลักมีดังนี้:

- Dynamic resolution แบบ native ViT รับ HxW ใดก็ได้ที่หารด้วย 28 ได้ (patch 14 พร้อม spatial merge 2 เท่า) ภาพขนาด 1120x672 (patch ที่ merge แล้ว 40x24) จะให้ visual tokens 960 ตัว ไม่มีการ resize, ไม่มีการแบ่ง tile และไม่มี thumbnail
- M-RoPE (Multimodal RoPE) แต่ละ token มี position แบบ 3 มิติ (t, h, w) แทนที่จะเป็น 1 มิติ สำหรับภาพ t=0 สำหรับวิดีโอ t = frame_index RoPE หมุน vector ของ query/key ด้วยความถี่ของแต่ละแกน ไม่มี positional embedding table
- MLP projector ตัด Q-Former ออก แล้วใช้ MLP สองชั้นกับ merged patch tokens
- วิดีโอแบบ dynamic FPS วิดีโอถูกสุ่มที่ 1-2 FPS เป็นค่าเริ่มต้น แต่โมเดลรับจำนวนเฟรมได้ตามต้องการ

ผลลัพธ์: Qwen2-VL-7B เทียบเท่า GPT-4o ในหลาย benchmark ด้านมัลติโมดัล และเอาชนะได้ใน DocVQA (94.5 เทียบกับ 88.4) การเปลี่ยนสถาปัตยกรรมคือก้าวที่ชี้ขาด

### Qwen2.5-VL (กุมภาพันธ์ 2025) — dynamic FPS + เวลาแบบ absolute

การเปลี่ยนแปลงครั้งใหญ่ของ Qwen2.5-VL อยู่ที่วิดีโอ Dynamic FPS ไม่ได้หมายถึงแค่ "สุ่มเฟรมให้มากขึ้นเมื่อจำเป็น" งานวิจัยได้ทำให้เป็นทางการดังนี้:

- เวลาแบบ absolute ใน position IDs แทนที่จะใช้ frame index (เฟรม 0, 1, 2...) แกน temporal ของ M-RoPE จะตามเวลาจริงของ timestamp ทำให้ช่องว่างระหว่าง ID ของสองเฟรมสะท้อนจำนวนวินาทีที่ห่างกัน "At 0:04, the cat jumps." ไม่มี text token พิเศษมาบรรจุเวลา ดังนั้นการเข้ารหัสจึงไม่เพิ่มความยาว sequence
- Dynamic FPS สุ่มที่ 1 FPS สำหรับฟุตเทจช้า และ 4+ FPS สำหรับฉากแอ็กชัน ผู้ใช้หรือผู้เทรนเป็นคนเลือก M-RoPE จะปรับตามเอง
- Window attention ใน ViT spatial attention ใช้แบบ window (local ภายในบล็อก) เพื่อ throughput และใช้ global attention ทุกไม่กี่ชั้น
- รูปแบบ output JSON ที่ชัดเจน เทรนด้วยข้อมูล tool-call: "{\"tool\": \"click\", \"coords\": [380, 220]}" พร้อมใช้งานกับ agent ทันที
- MRoPE-v2 scaling position ถูก scale ตามขนาด input สูงสุด เพื่อให้วิดีโอยาว 10 นาทียังอยู่ในช่วงความถี่ที่ใช้ได้

Benchmark: Qwen2.5-VL-72B เอาชนะ GPT-4o ใน benchmark วิดีโอส่วนใหญ่ เทียบเท่า Gemini 2.0 ในด้านเอกสาร และสร้าง SOTA ของโมเดลแบบเปิดสำหรับ GUI grounding (ScreenSpot: ความแม่นยำ 84% เทียบกับ 38% ของ GPT-4o)

### Qwen3-VL (พฤศจิกายน 2025)

Qwen3-VL เป็นการอัปเกรดแบบค่อยเป็นค่อยไปที่รวมของเดิมมากกว่าคิดใหม่: LLM backbone ที่ใหญ่ขึ้น (Qwen3-72B), ข้อมูลการเทรนที่ขยายขึ้น, OCR ที่ดีขึ้น และการให้เหตุผลที่แข็งแกร่งขึ้นผ่าน "thinking mode" ของ Qwen3 ViT และ M-RoPE ยังคงเดิม งานวิจัยเน้นการปรับปรุงข้อมูลและการเทรนมากกว่าสถาปัตยกรรม

บทสรุปของสายตระกูลคือ: ภายในปี 2025 สถาปัตยกรรม Qwen-VL เริ่มนิ่งแล้ว รุ่นที่ตามมาขยายคอมพิวต์และข้อมูล ไม่ได้เปลี่ยนพื้นฐาน

### M-RoPE เชิงคณิตศาสตร์

RoPE แบบดั้งเดิมหมุน query `q` ที่มีมิติ `d` ตาม position `m` โดยใช้พิกัดเป็นคู่:

```math
\begin{aligned}
q_{\text{rot}}[2i] &= q[2i] \cos(m \theta_i) - q[2i+1] \sin(m \theta_i) \\
q_{\text{rot}}[2i+1] &= q[2i] \sin(m \theta_i) + q[2i+1] \cos(m \theta_i) \\
\theta_i &= 10000^{-2i/d}
\end{aligned}
```

M-RoPE แบ่งมิติ hidden ออกเป็นสามแถบ สมมติ `d = 96` กำหนด 32 มิติให้ temporal, 32 มิติให้ height และ 32 มิติให้ width แต่ละแถบหมุนตาม position ของแกนของตัวเอง patch ที่ตำแหน่ง (t=5, h=10, w=20) จะได้รับการหมุน `R_t(5)`, `R_h(10)`, `R_w(20)` ที่ใช้กับแถบทั้งสามตามลำดับ

Text tokens ใช้ `t = text_index, h = 0, w = 0` (หรือค่าที่ normalize แล้ว) เพื่อให้ยังเข้ากันได้ Video frames ใช้ `t = frame_time, h = row, w = col` ภาพเดี่ยวใช้ `t = 0`

ประโยชน์คือ position encoding เพียงตัวเดียวรองรับ text, ภาพ และวิดีโอ โดยไม่ต้องมีโค้ดแยกสาขาหรือ position table ที่ต่างกัน

### ตรรกะการสุ่มแบบ Dynamic-FPS

กำหนดวิดีโอที่มีความยาว `T` วินาที และงบ target-tokens `B`:

1. คำนวณ FPS สูงสุดที่คุณรับไหว: `fps_max = B / (T * tokens_per_frame)`
2. เลือก target FPS จาก `{1, 2, 4, 8}` ที่เป็นไปตาม `fps <= fps_max`
3. หากการเคลื่อนไหวสูง (heuristic ของ optical flow หรือคำขอจากผู้ใช้โดยตรง) ให้เลือก FPS ที่สูงขึ้น หากการเคลื่อนไหวต่ำ ให้เลือกค่าที่ต่ำลง
4. สุ่มเฟรมอย่างสม่ำเสมอที่ FPS ที่เลือก แล้วตั้ง M-RoPE temporal ID ของแต่ละเฟรมจาก timestamp เป็นวินาที

Qwen2.5-VL เทรนตรรกะนี้โดยปริยาย ตอนใช้งาน (inference) ผู้ใช้ควบคุมผ่านพารามิเตอร์ `fps` วิดีโอแอ็กชัน 60 วินาทีที่ 4 FPS โดยแต่ละเฟรม 81 tokens = 19440 tokens ซึ่งจัดการได้ใน context 32k

### Output ของ agent ที่มีโครงสร้าง

การเทรน agent ของ Qwen2.5-VL มุ่งเป้าไปที่ tool call ที่มีโครงสร้างโดยตรง:

```
{
  "tool": "mouse_click",
  "coords": [1024, 512],
  "button": "left",
  "modifier": null
}
```

การ parse เป็นแบบ deterministic: ใช้ JSON.parse กับ output ของโมเดล เทียบกับ "click at (1024, 512)" แบบข้อความอิสระที่ต้องใช้ regex และจัดการความกำกวม การเปลี่ยนแปลงนี้คือเหตุผลที่คะแนน ScreenSpot ของ Qwen2.5-VL พุ่งจาก 55% ของ Qwen2-VL ไปเป็น 84%

```figure
mm-mrope-axes
```

## การใช้งาน (Use It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- การคำนวณ M-RoPE position สำหรับ sequence แบบ packed ที่ผสม text, image patches และ video frames
- ตัวสุ่ม dynamic-FPS: รับ (duration, budget, motion_level) แล้วเลือก FPS และส่ง timestamp ของเฟรมออกมา
- ตัว parse JSON output ของ Qwen2.5-VL แบบง่าย ที่จัดการ tool-call response ที่มี coordinate fields

รันมัน แล้วลองสังเกตความต่างเมื่อคุณสลับจาก fixed-FPS มาเป็น dynamic-FPS กับวิดีโอความยาว 5 นาที

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-qwen-vl-pipeline-designer.md` เมื่อได้รับงานวิดีโอ (การมอนิเตอร์, agent, การจดจำแอ็กชัน, การเข้าถึงได้) มันจะส่งออกการตั้งค่า Qwen2.5-VL (งบเฟรม, กลยุทธ์ FPS, flag ของ window-attention, โหมด output ของ agent) และประมาณการ latency ใช้สิ่งนี้ทุกครั้งที่คุณ deploy โมเดลในตระกูล Qwen-VL สำหรับผลิตภัณฑ์วิดีโอ

## แบบฝึกหัด (Exercises)

1. คำนวณการหมุนของ M-RoPE สำหรับ patch ที่ตำแหน่ง (t=3, h=5, w=7) โดยมี hidden 48 (แถบละ 16 มิติ, base theta 10000) แสดงมุมการหมุนของคู่สามคู่แรกในแต่ละแถบ

2. กล้องวงจรปิดที่บันทึกที่ 1 FPS เป็นเวลา 10 นาที จะได้กี่เฟรม ที่ความละเอียด 384 พร้อม pool 3x จะได้ tokens ทั้งหมดกี่ตัว context 32k ค่าเริ่มต้นของ Qwen2.5-VL รองรับได้หรือไม่

3. เลือก FPS สำหรับการแข่งเทนนิส 30 วินาที, วิดีโอสาธิตการทำอาหาร 30 วินาที และการบันทึก UI-agent 30 วินาที พร้อมให้เหตุผลแต่ละข้อด้วยตรรกะ dynamic-FPS

4. Qwen2.5-VL ตัด Q-Former ออกทั้งหมด ทำไม MLP แบบง่ายจึงใช้ได้ในปี 2025 แต่ไม่ได้ในปี 2023 (คำใบ้: ขนาดข้อมูลและคุณภาพของ encoder)

5. Parse tool-call JSON output ของ Qwen2.5-VL สามรายการให้เป็น Python dict อะไรล้มเหลวกับ JSON ที่ผิดรูป และ Qwen cookbook แนะนำกลยุทธ์การกู้คืนแบบใด
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|-----------------|------------------------|
| M-RoPE | "Multimodal RoPE" | rotary position embedding แบบ 3 มิติ ที่มี band สำหรับ temporal, height และ width ใน hidden dim |
| Dynamic FPS | "การสุ่มตัวอย่างอัจฉริยะ" | อัตราการสุ่มเฟรมที่เลือกให้แต่ละวิดีโอ โดยพิจารณาจาก motion, ระยะเวลา และ token budget |
| Absolute time encoding | "M-RoPE ที่ซิงก์ตามเวลา" | กำหนด temporal position ID จาก timestamp ของแต่ละเฟรม ทำให้โมเดลเห็นเวลาจริงเป็นวินาที ไม่ใช่ดัชนีเฟรม และไม่ต้องใช้ token เพิ่ม |
| Window attention | "attention แบบท้องถิ่น" | spatial self-attention ที่จำกัดอยู่ในหน้าต่างขนาดเล็กเพื่อความเร็ว และเพิ่ม global attention เป็นระยะ |
| Structured agent output | "JSON mode" | ข้อมูล supervision ตอนเทรนที่สอน VLM ให้ output เป็น JSON ที่ parse ได้ พร้อม coords และชื่อ tool |
| min_pixels / max_pixels | "ขอบเขตความละเอียด" | ตัวควบคุมต่อ request ของ Qwen2.5-VL ที่จำกัดจำนวน pixel รวม และจึงจำกัดจำนวน token ด้วย |
| Grounding | "ชี้ไปที่มัน" | output พิกัด bounding box เป็น text token ใช้มาตั้งแต่ Qwen-VL v1 |

## อ่านเพิ่มเติม (Further Reading)

- [Bai et al. — Qwen-VL (arXiv:2308.12966)](https://arxiv.org/abs/2308.12966)
- [Wang et al. — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)
- [Qwen Team — Qwen2.5-VL รายงานทางเทคนิค (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)
- [Qwen Team — Qwen3-VL (arXiv:2511.21631)](https://arxiv.org/abs/2511.21631)
- [Zhu et al. — InternVL3 (arXiv:2504.10479)](https://arxiv.org/abs/2504.10479)
