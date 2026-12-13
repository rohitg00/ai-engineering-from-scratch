# Jamba — โมเดลไฮบริด SSM-Transformer (Jamba — Hybrid SSM-Transformer)

> State space models (SSMs) และ transformer ต้องการสิ่งที่ต่างกัน transformer ได้คุณภาพจาก attention แต่มีต้นทุนแบบ quadratic ส่วน SSM ได้ inference แบบ linear-time และหน่วยความจำคงที่ผ่าน recurrence แต่คุณภาพตามหลัง Jamba ของ AI21 (มีนาคม 2024) และ Jamba 1.5 (สิงหาคม 2024) รวมทั้งสองแบบไว้ในโมเดลเดียวกัน โดยใช้ Transformer layer 1 ชั้นต่อ Mamba layer 7 ชั้น, MoE ทุกบล็อกที่สลับกัน และ context window 256k ที่พอดีกับ GPU 80GB ตัวเดียว Mamba-3 (ICLR 2026) ปรับปรุงฝั่ง SSM ด้วย state space แบบ complex-valued และ MIMO projection บทเรียนนี้อ่านทั้งสองสถาปัตยกรรมตั้งแต่ต้นจนจบ และอธิบายว่าทำไมสูตรไฮบริดจึงรอดมาได้สามปีของการ scale ในขณะที่ความพยายาม long-context แบบ SSM ล้วนและ Transformer ล้วนไม่รอด

**Type:** Learn
**Languages:** Python (stdlib, layer-mix calculator), Rust
**Prerequisites:** Phase 10 · 14 (open-model architectures), Phase 10 · 17 (native sparse attention)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย primitive สามอย่างในบล็อกของ Jamba ได้แก่ Transformer layer, Mamba layer และ MoE รวมถึงสูตรการจัดเรียงแบบ 1:7:even
- บอกได้ว่า recurrence ของ SSM มีหน้าตาอย่างไรในภาพรวม และทำไมจึงทำให้ inference ใช้หน่วยความจำคงที่
- คำนวณขนาด KV cache ของโมเดล Jamba ที่ context 256k และเปรียบเทียบกับสิ่งที่โมเดล Transformer ล้วนต้องใช้
- ระบุนวัตกรรมทั้งสามของ Mamba-3 (exponential-trapezoidal discretization, complex-valued state update, MIMO) และปัญหาที่แต่ละอย่างมุ่งแก้

## ปัญหา (The Problem)

Attention มีความซับซ้อนแบบ quadratic เทียบกับความยาวของ sequence ส่วน state space model เป็นแบบ linear ความต่างนี้สะสมขึ้นเรื่อย ๆ: ที่ 256k token attention map ของ Transformer มี 65B รายการต่อ head ส่วน recurrent state ของ SSM มีขนาดคงที่โดยไม่ขึ้นกับความยาวของ sequence

โมเดล SSM ล้วน (Mamba, Mamba-2) ให้ perplexity เทียบเท่า Transformer ที่ขนาดเล็ก แต่ตามหลังในงาน state-tracking และล้มเหลวในงานดึงข้อมูลจาก in-context บางประเภท เหตุผลคือ SSM บีบประวัติทั้งหมดให้เป็น state ขนาดคงที่ เมื่อประวัติยาวขึ้น ข้อมูลก็รั่วหาย ส่วน attention จำทุกอย่างได้อย่างแม่นยำแต่ต้องจ่ายต้นทุนแบบ quadratic

วิธีแก้ที่ชัดเจนคือใช้ทั้งสองแบบ วาง Transformer layer ตรงที่การเรียกคืนข้อมูลแบบแม่นยำสำคัญ และใช้ SSM layer ในส่วนอื่น แล้วปรับอัตราส่วนให้เหมาะสม Jamba เป็นโมเดล production-grade ตัวแรกที่นำสูตรไฮบริดนี้มาใช้ในขนาดใหญ่ (รวม 52B, active 12B, context 256k, GPU 80GB ตัวเดียว) Jamba 1.5 ขยายตระกูลนี้เป็น 398B รวม / 94B active ส่วน Mamba-3 (ICLR 2026) เป็น baseline SSM ล้วนที่ดีที่สุดในปัจจุบัน ซึ่งไฮบริดสามารถสร้างขึ้นมาใหม่บนพื้นฐานนี้ได้

บทเรียนนี้อ่านทั้งสามเปเปอร์และสร้าง mental model สำหรับการ "เลือกอัตราส่วนที่เหมาะสม"

## แนวคิดหลัก (The Concept)

### SSM ในหน้าเดียว

State space model ประมวลผล sequence `x_1, ..., x_N` ผ่าน state ขนาดคงที่ `h`:

```math
\begin{aligned}
h_t &= A h_{t-1} + B x_t \\
y_t &= C h_t
\end{aligned}
```

ในแต่ละขั้น state จะเปลี่ยนไปตาม linear dynamics `A` รับ input `B x_t` และให้ output `C h_t` โดย `A, B, C` เรียนรู้ได้ สิ่งสำคัญคือ การคำนวณ `y_t` ต้องใช้แค่ `h_{t-1}` และ `x_t` ไม่ต้องใช้ `x` ของขั้นก่อนหน้า หน่วยความจำจึงคงที่ และ inference ใช้ $O(1)$ ต่อ token

เคล็ดลับเรื่องคุณภาพของโมเดลอยู่ที่โครงสร้างของ `A` S4 (Gu 2021) ใช้เมทริกซ์ที่มีโครงสร้างสูง ซึ่งประเมินได้อย่างมีประสิทธิภาพเป็น long convolution ตอนเทรน Mamba (Gu, Dao 2023) แทน `A, B, C` คงที่ด้วยค่าที่ขึ้นกับข้อมูล (ส่วน "selective") Mamba-2 (2024) ทำให้โครงสร้างเรียบง่ายขึ้นอีก Mamba-3 (2026) เพิ่มความซับซ้อนกลับเข้าไปในบางจุดที่เฉพาะเจาะจง

คุณสมบัติสำคัญคือ สำหรับ decoder LLM SSM layer ทดแทน attention layer ได้ทันที โดยใช้ state ต่อ layer ที่มีขนาดคงที่แทน KV cache ที่โตขึ้นเรื่อย ๆ

### บล็อกของ Jamba

บล็อกของ Jamba จัดเรียง layer ตามตัวเลขสองค่า:

- `l`: อัตราส่วนระหว่าง attention กับ Mamba Jamba ใช้ `l = 8` หมายถึง Transformer layer 1 ชั้นต่อ Mamba layer 7 ชั้น (Mamba 7 + Attention 1 = 8 layer ต่อกลุ่ม)
- `e`: ความถี่ของ MoE Jamba ใช้ `e = 2` หมายถึง layer ทุกชั้นที่สลับกันจะใช้ MoE

ลำดับ layer ภายในบล็อก:

```
M  M  M  M  M  M  M  A    (7 Mamba + 1 Attention)
|  M  |  M  |  M  |  M    (where | marks MoE applied)
```

แต่ละบล็อกของ Jamba มี 8 layer เมื่อซ้อนลึก 4 บล็อก (รวม 32 layer) จะได้ Mamba 28 ชั้นและ Attention 4 ชั้น โดย 16 ชั้นใช้ MoE

### ทำไมต้องอัตราส่วน 1:7

AI21 ทำ ablation: อัตราส่วน attention ต่อ Mamba แบบใดให้ perplexity ต่อพารามิเตอร์ดีที่สุด และการเรียกคืนข้อมูลจาก in-context บน long-context eval ของพวกเขาดีที่สุด

- attention มากเกินไป (1:1): คุณภาพดีขึ้น แต่หน่วยความจำและความเร็วแย่ลง
- attention น้อยเกินไป (1:15): หน่วยความจำดีมาก แต่การดึงข้อมูลจาก in-context ล้มเหลว
- จุดที่เหมาะสม: 1:7 หรือ 1:8

เหตุผลคือ Transformer layer รับหน้าที่การเรียกคืนข้อมูลแบบแม่นยำและการติดตาม state ส่วน Mamba layer รับงานประมวลผลส่วนใหญ่ที่มีต้นทุนต่ำ

### การเข้ารหัสตำแหน่ง

Mamba layer รับรู้ตำแหน่งอยู่แล้ว (ผ่าน recurrence) ใน hybrid ที่ใช้ Mamba เป็นฐาน attention layer เดิมไม่ได้ใช้ RoPE เพราะ SSM layer ให้ข้อมูลตำแหน่งแล้ว Jamba 1.5 เพิ่ม RoPE ให้กับ attention layer เพื่อให้ generalize กับ context ที่ยาวขึ้น เป็นการปรับปรุงภายหลังที่อิงจากการประเมิน long-context เชิงประจักษ์

### งบประมาณหน่วยความจำ

สำหรับรูปร่างของ Jamba-1 (32 layer: Mamba 28 + Attention 4, hidden 4096, attention head 32):

- KV cache (เฉพาะ attention layer): `2 * 4 * 32 * 128 * 256k * 2 = 16 GB` ที่ 256k BF16 มีเพียง attention layer 4 ชั้นที่มีส่วนร่วม โมเดล Jamba ที่ปล่อยออกมาใช้ GQA ที่มี KV head 8 ใน layer เหล่านั้น ทำให้เหลือ 4 GB ซึ่งเป็นตัวเลขที่ระบุในเปเปอร์ของ Jamba
- SSM state: `28 * hidden * state_size` ต่อ token prefix แต่เป็นขนาดคงที่ต่อ layer ไม่ขึ้นกับความยาวของ sequence state ของ Mamba ทั่วไปมีขนาด 16 ต่อ feature และ hidden 4096 รวมเป็น `28 * 4096 * 16 * 2 = 3.7 MB`

เทียบกับ Transformer ล้วนที่มี 32 layer, hidden เดียวกัน และ full MHA 32 head: `2 * 32 * 32 * 128 * 256k * 2 = 128 GB` ที่ 256k BF16 ซึ่งลด KV cache ลงได้ 8 เท่า แม้เทียบกับ baseline GQA(8) ที่โมเดลปี 2024 ส่วนใหญ่ใช้ (`2 * 32 * 8 * 128 * 256k * 2 = 32 GB`) ไฮบริด 1:7 ที่มี KV head 32 และขนาด 16 GB ก็ยังเล็กกว่า 2 เท่า ส่วน Jamba ที่ปล่อยออกมามีขนาด 4 GB ซึ่งเล็กกว่า 8 เท่า

นี่คือความหมายที่ AI21 ใช้กับคำว่า "256k context บน GPU 80GB ตัวเดียว" KV cache ของ Transformer ล้วนแบบ full-MHA จะไม่พอดี และแม้แต่ baseline แบบ GQA ก็ไม่เหลือที่ว่างให้น้ำหนักและ activation ส่วนของ Jamba ยังเหลือพอ

### Mamba-3: baseline SSM ล้วนในปี 2026

Mamba-3 (ICLR 2026, arXiv:2603.15569) นำเสนอนวัตกรรมสามอย่างในฝั่ง SSM ล้วน:

1. **Exponential-trapezoidal discretization.** แทนที่การ discretize แบบ Euler ของ Mamba-2 ด้วย recurrence ที่มีความสามารถในการแสดงออกมากกว่า เป็นการดำเนินการคล้าย convolution บน state-input ภายใน recurrence หลัก แทนที่จะเป็น outer convolution บน `x_t`

2. **Complex-valued state update.** Mamba รุ่นก่อนลดเมทริกซ์ state จาก complex (S4) เป็น real diagonal (Mamba) และเป็น scaled identity (Mamba-2) Mamba-3 นำค่า complex กลับมา ซึ่งเทียบเท่ากับ rotary embedding ที่ขึ้นกับข้อมูลบน state วิธีนี้คืนความสามารถในการติดตาม state ที่การลดความซับซ้อนแบบ real-valued ในรุ่นก่อนทำให้เสียไป

3. **Multi-input multi-output (MIMO) projections.** แทนที่ projection สเกลาร์ต่อ feature ใช้ projection แบบเมทริกซ์ ช่วยเพิ่มพลังในการสร้างแบบจำลองและการใช้ฮาร์ดแวร์ตอน inference โดยไม่เพิ่ม latency ของการ decode

ที่ 1.5B พารามิเตอร์ Mamba-3 เพิ่มความแม่นยำเฉลี่ยในงาน downstream ได้ 0.6 จุดเมื่อเทียบกับ Gated DeltaNet และรุ่น MIMO เพิ่มอีก 1.2 รวมเป็นการเพิ่มขึ้น 1.8 จุด ที่ขนาด state เท่ากัน Mamba-3 เทียบเท่ากับ Mamba-2 โดยใช้ state เพียงครึ่งเดียว

Mamba-3 ยังไม่ถูกนำไปใช้ในไฮบริดระดับ production ที่ขนาดใหญ่ แต่เป็นตัวเลือกที่ชัดเจนสำหรับฝั่ง SSM ของโมเดลในกลุ่ม Jamba รุ่นถัดไป

### เมื่อไหร่ควรใช้ไฮบริด

ไฮบริดเหมาะเมื่อ:

- context ยาวพอที่ KV cache ของ Transformer ล้วนเริ่มเป็นภาระ (64k ขึ้นไป)
- งานผสมระหว่างโครงสร้างระยะสั้น (เหมาะกับ SSM) กับการเรียกคืนข้อมูลระยะไกล (ต้องใช้ Transformer)
- คุณต้องการ deploy บนงบประมาณหน่วยความจำของ GPU ตัวเดียว ซึ่ง KV cache ของ Transformer เพียงอย่างเดียวจะไม่พอ

ไฮบริดไม่เหมาะเมื่อ:

- context สั้น (ต่ำกว่า 16k) โอเวอร์เฮดของ SSM จะสูญเปล่า Transformer ล้วนก็เพียงพอ
- งานต้องการ attention แบบทุกจุดไปทุกจุด (การให้เหตุผลเชิงลึก การอ้างอิงข้ามหลายเอกสาร) เพราะการที่ attention layer กระจายตัวน้อยในไฮบริดทำให้เสียประสิทธิภาพ
- คุณกำลังขยายไปสู่โมเดล frontier ระดับล้านล้านพารามิเตอร์ ปัจจุบัน Transformer ล้วน + MLA + MoE (สไตล์ DeepSeek-V3) กำลังชนะการแข่งขันด้านความสามารถ

### ภูมิทัศน์การแข่งขัน

| โมเดล | ตระกูล | ขนาด | จุดเด่นเฉพาะ |
|-------|--------|------|-------------|
| Mamba-2 | SSM ล้วน | 3B | เวลาเชิงเส้น หน่วยความจำคงที่ |
| Jamba | ไฮบริด | 52B/12B | 256k บน 80GB |
| Jamba 1.5 Large | ไฮบริด | 398B/94B | บริบทยาวระดับองค์กร |
| Mamba-3 | SSM ล้วน | 1.5B (ในเปเปอร์) | คืนความสามารถติดตาม state |
| DeepSeek-V3 | Transformer ล้วน + MoE | 671B/37B | ความสามารถระดับแนวหน้า |

ภูมิทัศน์ในปี 2026: MoE แบบ Transformer ล้วนครองแนวหน้า ส่วนไฮบริดครองตลาด context 256k ขึ้นไป ชัยชนะด้านการติดตาม state ของ Mamba-3 อาจผลักอัตราส่วนไฮบริดให้ลดลง (มี SSM มากขึ้น attention น้อยลง) ในรุ่นถัดไป

```figure
swiglu-ffn
```
## ใช้งาน (Use It)

`code/main.py` คือเครื่องคำนวณหน่วยความจำสำหรับสถาปัตยกรรมแบบ hybrid เมื่อให้อัตราส่วน SSM-Transformer และ config ของ hidden size / จำนวน layer มันจะคำนวณ:

- KV cache ที่ context เป้าหมาย
- หน่วยความจำของ SSM state
- หน่วยความจำรวมที่ context N สำหรับโมเดลหลายขนาด

เครื่องคำนวณรองรับ:

- Pure-Transformer baseline (KV cache เพิ่มขึ้นตาม N)
- Jamba-style hybrid อัตราส่วน 1:7
- Pure-SSM (ไม่มี KV cache เลย)

ตัวเลขมาจากเปเปอร์ Jamba-1 และ Jamba-1.5 โดยตรงสำหรับ shape ที่เผยแพร่แล้ว และคำนวณจากการประมาณค่าสำหรับ variant สมมติ

ข้อควรพิจารณาในการนำไปใช้งานจริง:

- inference server สำหรับ production ส่วนใหญ่ (vLLM, SGLang) รองรับ Jamba และ Mamba ให้ตรวจสอบเวอร์ชันที่เจาะจง
- ที่ context 256k ข้อได้เปรียบด้านหน่วยความจำของ Jamba จะแสดงออกมาในด้าน throughput ของคำขอพร้อมกัน ใน VRAM ขนาดเท่ากัน คุณจะใส่ sequence ของ Jamba ได้มากกว่า sequence ของ Transformer
- Mamba-3 ในรูปแบบโมเดลเดี่ยวยังไม่ได้ใช้งานจริงบน production ตอนนี้อยู่ในระยะ research preview ที่ขนาด 1.5B

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-hybrid-picker.md` เมื่อได้รับข้อกำหนดของ workload (โปรไฟล์ความยาว context, ส่วนผสมของ task, งบหน่วยความจำ) มันจะแนะนำระหว่าง Transformer ล้วน, hybrid แบบ Jamba และ SSM ล้วน พร้อมเหตุผลที่ชัดเจนเรื่องการแลกเปลี่ยนระหว่างหน่วยความจำและคุณภาพ

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เพื่อคำนวณ KV cache ที่ context 256k สำหรับ Transformer ล้วนขนาด 32 layer (hidden 4096, 32 heads) และสำหรับ Jamba-1 hybrid ที่มี shape เดียวกัน จากนั้นตรวจสอบว่าหน่วยความจำลดลงประมาณ 8 เท่าตามที่เปเปอร์ของ AI21 อ้างไว้จริง

2. แก้ไขเครื่องคำนวณให้จำลอง hybrid อัตราส่วน 1:3 (Mamba 4 : Attention 1) และ 1:15 (Mamba 14 : Attention 1) พล็อตกราฟ KV cache เทียบกับอัตราส่วน อัตราส่วนใดที่ทำให้ KV cache เท่ากับหน่วยความจำของ SSM state

3. อ่านส่วนที่ 3 ของเปเปอร์ Jamba (arXiv:2403.19887) อธิบายว่าทำไม AI21 จึงใช้ Mamba-1 แทน Mamba-2 ทั้งที่ Mamba-2 เร็วกว่า คำใบ้: ส่วน ablation ของ hybrid มีบันทึกเรื่องนี้ไว้

4. คำนวณ parameter overhead ของ MoE ที่อยู่ทุก layer สลับกันใน Jamba 1.5 Large (รวม 398B, active 94B) เทียบอัตราส่วน active กับ DeepSeek-V3 (37B/671B) และอธิบายว่าทำไมสถาปัตยกรรมของ Jamba จึงดันอัตราส่วน active ให้สูงขึ้น

5. อ่านส่วนที่ 3 ของเปเปอร์ Mamba-3 (arXiv:2603.15569) อธิบายในสามประโยคว่าทำไมการอัปเดต state แบบ complex-valued จึงเทียบเท่ากับ data-dependent rotary embedding เชื่อมคำตอบกับการพิสูจน์ RoPE ใน Phase 7 · Lesson 04

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| State space model (SSM) | "Recurrence ที่มี state คงที่" | layer ที่มี recurrence ที่เรียนรู้ได้ `h_t = A h_{t-1} + B x_t` ใช้หน่วยความจำคงที่ต่อหนึ่ง token |
| Selective SSM | "เคล็ดลับของ Mamba" | พารามิเตอร์ A, B, C ที่ขึ้นกับข้อมูล ทำให้โมเดลมีความสามารถในการเลือกคล้าย gating ในเวลาเชิงเส้น |
| Attention-to-Mamba ratio | "มี attention layer กี่ตัว" | ใน Jamba `l = 8` หมายถึง attention layer 1 ตัวต่อ Mamba layer 7 ตัว |
| Jamba block | "กลุ่ม 8 layer" | attention 1 ตัว + Mamba 7 ตัว + MoE ที่ตำแหน่งสลับกัน |
| SSM state | "บัฟเฟอร์ซ่อนเร้น" | state ต่อ layer ที่มีขนาดคงที่ ใช้แทน KV cache สำหรับ Mamba layer |
| 256k context | "ตัวเลขเรือธงของ Jamba" | ความยาว sequence ที่ Jamba-1 รองรับบน GPU 80GB ตัวเดียว ส่วน Transformer ล้วนทำไม่ได้ที่ขนาดนั้น |
| Mamba-3 | "SSM ล้วนปี 2026" | สถาปัตยกรรม SSM ล้วนที่ดีที่สุดในปัจจุบัน มี complex state + MIMO เป็นพื้นฐานที่ hybrid ถูกสร้างขึ้นใหม่รอบ ๆ |
| MIMO | "Multi-input multi-output" | นวัตกรรมของ Mamba-3 ที่ใช้ projection แบบ matrix-valued แทน scalar ต่อ feature |
| Exponential-trapezoidal discretization | "recurrence ของ Mamba-3" | recurrence ที่แสดงออกได้มากกว่า ครอบคลุมการ discretize แบบ Euler method ของ Mamba-2 |
| Hybrid architecture | "ผสม attention กับ SSM" | โมเดลใด ๆ ที่สลับ layer ของ Transformer และ SSM Jamba เป็นต้นแบบสำหรับ production |

## อ่านเพิ่มเติม (Further Reading)

- [Lieber et al. — Jamba: A Hybrid Transformer-Mamba Language Model (arXiv:2403.19887)](https://arxiv.org/abs/2403.19887) — เปเปอร์ Jamba ต้นฉบับ การทดลอง ablation อัตราส่วน และข้ออ้างเรื่อง 256k context
- [AI21 — Jamba 1.5: Hybrid Transformer-Mamba at Scale (arXiv:2408.12570)](https://arxiv.org/abs/2408.12570) — ตระกูลที่ขยายขนาดแล้ว และการเผยแพร่สาธารณะ 398B/94B และ 12B/52B
- [Gu, Dao — Mamba: Linear-Time Sequence Modeling with Selective State Spaces (arXiv:2312.00752)](https://arxiv.org/abs/2312.00752) — เปเปอร์ selective SSM ที่ Jamba สร้างต่อยอด
- [Dao, Gu — Mamba-2 (arXiv:2405.21060)](https://arxiv.org/abs/2405.21060) — ตัวสืบทอดที่ทำให้ structured state space เรียบง่ายขึ้น
- [Lahoti et al. — Mamba-3 (arXiv:2603.15569, ICLR 2026)](https://arxiv.org/abs/2603.15569) — complex-valued state, MIMO, แนวหน้าของ SSM ล้วนปี 2026
- [Gu et al. — Efficiently Modeling Long Sequences with Structured State Spaces (arXiv:2111.00396)](https://arxiv.org/abs/2111.00396) — เปเปอร์ S4 จุดเริ่มต้นของสายวิวัฒนาการ SSM สำหรับ LLM
