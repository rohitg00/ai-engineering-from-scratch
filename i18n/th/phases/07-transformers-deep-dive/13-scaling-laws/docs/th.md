# กฎการปรับขนาด (Scaling Laws)

> งานวิจัยของ Kaplan ปี 2020 บอกว่า โมเดลยิ่งใหญ่ loss ยิ่งต่ำ งานวิจัยของ Hoffmann ปี 2022 บอกว่าคุณเทรนไม่พอ compute แบ่งออกเป็นสองส่วนคือ parameters กับ tokens และการแบ่งสัดส่วนนั้นไม่ชัดเจนนัก

**Type:** Learn
**Languages:** Python, Rust
**Prerequisites:** Phase 7 · 05 (Full Transformer), Phase 7 · 07 (GPT)
**Time:** ~45 minutes

## ปัญหา (The Problem)

เมื่อคุณมี compute สำหรับการเทรนเท่ากับ C FLOPs และต้องการโมเดลที่ดีที่สุด คุณจะเจอปุ่มปรับสองตัว:

1. **จะใช้ parameters กี่ตัว (N)?** โมเดลใหญ่ขึ้น ความจุก็สูงขึ้น
2. **จะใช้ training tokens กี่ตัว (D)?** ข้อมูลมากขึ้น ก็ใช้ความจุของโมเดลได้ดีขึ้น

FLOPs สเกลโดยประมาณตาม `6 × N × D` คุณดัน N ขึ้นแล้วลด D ลง หรือดัน D ขึ้นแล้วลด N ลง แบบไหนดีกว่ากัน

ก่อนปี 2022 คำตอบคือ "ดัน N ให้สุด" GPT-3 (2020) มี 175B parameters และถูกเทรนด้วยข้อมูลประมาณ 300B tokens อัตราส่วนประมาณ 1.7 token ต่อ parameter กฎ scaling ของ Kaplan ก็สนับสนุนแนวทางนี้

Hoffmann และคณะ (2022) เทรนโมเดลตระกูลเล็กชื่อ Chinchilla แล้วพบว่าอัตราส่วนที่เหมาะที่สุดอยู่ใกล้ **20 tokens ต่อ parameter** GPT-3 เทรนไม่พอไป 10 เท่า Chinchilla (70B parameters, 1.4T tokens) เอาชนะ GPT-3 (175B, 300B tokens) ในทุก benchmark โดยมีต้นทุน inference น้อยกว่า 2.5 เท่า

ปี 2026 คือโลกของ Chinchilla แต่มีการหักมุมสำคัญหนึ่งอย่าง Llama 3 8B ถูกเทรนด้วย 15 ล้านล้าน tokens ซึ่งเป็นอัตราส่วน 1,875 tokens ต่อ parameter มากกว่าค่า Chinchilla-optimal ถึง 94 เท่า ต้นทุน inference สำคัญกว่าต้นทุนการเทรนสำหรับโมเดลที่จะถูกใช้งานในวงกว้าง ดังนั้นการ over-train (เทรนเกินค่า Chinchilla) เพื่อให้โมเดลขนาดเล็กลงและนำไปใช้งานได้ง่ายขึ้น จึงเป็นค่าเริ่มต้นของปี 2026

## แนวคิด (The Concept)

![Chinchilla curves: loss vs compute at various N/D ratios](../assets/scaling-laws.svg)

### กฎของ Hoffmann

จากงานวิจัย Chinchilla loss เป็นไปตามสมการ:

```math
L(N, D) = \frac{A}{N^\alpha} + \frac{B}{D^\beta} + E
```

- $N$ = parameters (ไม่รวม embedding)
- $D$ = training tokens
- $\alpha \approx 0.34$, $\beta \approx 0.28$ (ค่อนข้างสมมาตรกัน)
- $E \approx 1.69$ คือเพดาน irreducible loss
- $A \approx 406$, $B \approx 411$

สองพจน์นี้แลกกันเมื่อคุณสเกล หาอนุพันธ์เทียบกับ $N$ ที่ compute คงที่ ($C = 6ND$) แล้วแก้สมการ เมื่อใช้ $\alpha$ และ $\beta$ ข้างบน ได้ exponent ประมาณ 0.45 สำหรับ $N$ และ 0.55 สำหรับ $D$ ดังนั้นอัตราส่วนที่เหมาะที่สุดจริงๆ จะค่อยๆ เปลี่ยนไปตามงบประมาณ; `code/main.py` หาค่านี้ด้วย grid search วิธี fitting สองวิธีแรกของงานวิจัย ซึ่งวัดค่าที่เหมาะที่สุดโดยตรง ให้ exponent ทั้งสองอยู่ที่ประมาณ 0.5 ซึ่งให้กฎเชิงประจักษ์ของอัตราส่วนคงที่ เมื่อกำหนด $D = 20N$ ใน $C = 6ND$ กฎง่ายๆ จะเขียนได้ว่า:

```math
\begin{aligned}
N_{\text{opt}} &\approx 0.22 \times (C/6)^{0.5} \\
D_{\text{opt}} &\approx 4.5 \times (C/6)^{0.5} \\
D_{\text{opt}} / N_{\text{opt}} &\approx 20
\end{aligned}
```

Compute-optimal: 20 tokens ต่อ parameter

### ทำไมยังต้อง over-train

Chinchilla-optimal ทำให้ training loss ต่อ training FLOP น้อยที่สุด แต่คุณจ่ายต้นทุนการเทรนแค่ครั้งเดียว ส่วนต้นทุน inference จ่ายไปเรื่อยๆ

สำหรับ chatbot ที่ให้บริการหนึ่งล้านล้าน tokens ต่อเดือน inference จะครองต้นทุนรวม แนวทางของ Llama คือเทรนให้เล็กลงแต่นานขึ้น 8B ที่ 15T tokens ถูกปรับให้เหมาะกับ inference อย่างมาก:

- ใส่ใน GPU ระดับผู้บริโภคได้
- latency เป็นเศษเสี้ยวของ 70B Chinchilla-optimal
- คุณภาพใกล้เคียงพอสำหรับงานส่วนใหญ่

งานวิจัยของ DeepMind ปี 2024 ("Over-training is the new optimal") ทำให้แนวคิดนี้เป็นทางการ สำหรับงานที่ inference เป็นส่วนใหญ่ อัตราส่วนที่เหมาะสมอยู่ใกล้ 100–500 tokens ต่อ parameter ขึ้นอยู่กับปริมาณการให้บริการ

### Emergence กับความราบเรียบ

ข้ออ้าง: ความสามารถบางอย่าง (เลขคณิต การให้เหตุผลหลายขั้น การทำตาม chain-of-thought) "emerge" ขึ้นมาอย่างฉับพลันที่ scale ระดับหนึ่ง

Schaeffer และคณะ (2023) โต้แย้งว่านี่เป็น measurement artifact เพราะ metric แบบ emergent ใช้การให้คะแนนแบบไม่ต่อเนื่อง (exact match, accuracy ที่ threshold) ซึ่งซ่อนการพัฒนาที่ราบเรียบใน logits เบื้องหลัง metric แบบต่อเนื่อง (cross-entropy) จะแสดงเส้นโค้งที่ราบเรียบ

ในปี 2026 ฉันทามติคือ การทำนายผ่าน continuous loss เชื่อถือได้ การกระโดดของ benchmark มักเป็นผลจาก scorer ดังนั้นให้วางงบประมาณโดยอิงกับ metric แบบต่อเนื่อง

### ภาพรวมปี 2026

Scaling laws ยังใช้ได้ แต่:

| ปัจจัย | เปลี่ยนไปอย่างไร |
|--------|-------------|
| คุณภาพข้อมูล | การคัดเลือก token ที่ "ดี" (แบบ Phi) ทำให้เส้นโค้งเลื่อนเทียบเท่า effective compute มากกว่า 2 เท่า |
| MoE | จำนวน parameters ทั้งหมดแยกออกจาก FLOPs ที่ active; scaling laws ใช้ต่อ active FLOP |
| Post-training | ความสามารถบางอย่าง (instruction following, code) เปลี่ยนมากกับ SFT+RLHF มากกว่าการ pretraining |
| Multimodality | token ของภาพและข้อความสเกลไปด้วยกัน; แต่ละ modality มีเส้นโค้งแยกกัน |
| Synthetic data | โมเดลสร้างข้อมูลสำหรับการเทรนเอง; effective compute อาจทวีคูณได้ |

optimizer Muon (Kimi Moonlight, 2024) แสดงให้เห็น effective compute ที่เพิ่มขึ้นประมาณ 2 เท่าเมื่อเทียบกับ AdamW ที่ข้อมูลเท่ากัน การเทรนบางรอบในปี 2026 ใช้ Muon เป็นค่าเริ่มต้น มันเปลี่ยนค่าคงที่สัมบูรณ์ในสมการ scaling law แต่ไม่ได้เปลี่ยนรูปร่างของมัน

```figure
scaling-laws
```

## สร้างเอง (Build It)

ดู `code/main.py` เราจะเขียนสมการ loss ของ Chinchilla และหาค่า compute-optimal $(N, D)$ ที่งบประมาณ compute หลายระดับ

### ขั้นที่ 1: Chinchilla loss

```python
def chinchilla_loss(N, D, A=406.4, B=410.7, alpha=0.34, beta=0.28, E=1.69):
    return A / N ** alpha + B / D ** beta + E
```

พล็อต $L$ เป็น contour เทียบกับ $(N, D)$ ที่ $C = 6ND$ คงที่ แล้วหาค่าต่ำสุด

### ขั้นที่ 2: compute-optimal frontier

สำหรับงบประมาณ compute ตั้งแต่ `1e17` ถึง `1e25` FLOPs ให้หา $(N, D)$ ที่ทำให้ loss ต่ำที่สุดภายใต้เงื่อนไข $6ND = C$ ตรวจสอบว่าอัตราส่วน $D/N \approx 20$

### ขั้นที่ 3: ต้นทุนของการ over-train

คำนวณ loss ที่เพิ่มขึ้นเมื่อคุณเทรนโมเดลที่เล็กกว่า 10 เท่า (N เป็น 1/10 ของค่าที่เหมาะที่สุด และ D เป็น 10 เท่าของค่าที่เหมาะที่สุด) รายงาน FLOPs ของ inference ที่ประหยัดได้ (แปรผันตาม N) เป็นการแลกเปลี่ยน

### ขั้นที่ 4: เทียบกับโมเดลจริง

ใส่คู่ `(N, D)` ที่รู้ค่าของ GPT-3, Chinchilla, Llama 3 8B, DeepSeek-V3 (active params) แล้วเทียบ loss ที่ทำนายกับ loss ที่รายงาน

## นำไปใช้ (Use It)

คุณคงไม่ค่อยได้เทรนโมเดล frontier ด้วยตัวเอง แต่ scaling laws จะบอกคุณได้ว่า:

1. **fine-tune ของคุณมีข้อมูลพอหรือไม่** ถ้าข้อมูลเฉพาะงานของคุณต่ำกว่า 20 tokens ต่อ param ของโมเดลฐาน ให้คาดว่าจะอิ่มตัวที่เพดาน loss ระดับหนึ่ง
2. **ควรเลือกโมเดลฐานที่ใหญ่กว่าหรือไม่** ถ้าคุณใช้งบประมาณส่วนใหญ่ไปกับ inference ให้เลือกโมเดลที่เล็กกว่าและเทรนนานกว่า
3. **ผลตอบแทนลดลงตรงไหน** เกิน 1000 เท่าของ Chinchilla-optimal การเปลี่ยนแปลงของ log-loss จะกลายเป็น noise

**ทิศทางการวิจัยในปี 2026:**

- **ระบอบที่ข้อมูลจำกัด** เว็บมี token คุณภาพสูงจำนวนจำกัด (ประมาณ 5–10 ล้านล้าน tokens ภาษาอังกฤษหลังการกรอง) การ pretraining ระดับ frontier กำลังเข้าใกล้เพดานนี้ synthetic data, หลายภาษา, หลาย modality และ fine-tuning ที่ขยายด้วย RLHF คือคันโยกถัดไป
- **ตัวคูณ compute** optimizer Muon, MoE และการคัดเลือกข้อมูลที่ดีขึ้น แต่ละอย่างเปลี่ยนค่าคงที่สัมบูรณ์ ไม่ได้เปลี่ยนค่า asymptote
- **Scaling laws สำหรับ RL** ยังเป็นคำถามเปิด หลักฐานช่วงแรกชี้ว่ามีความสัมพันธ์แบบ power-law กับจำนวน sample ของ RL แต่ exponent ต่างจากการ pretraining มาก

## นำไปใช้งานจริง (Ship It)

ดู `outputs/skill-training-budget-estimator.md` skill จะเลือก `(N, D, hours, GPU)` สำหรับการเทรนรอบใหม่ โดยพิจารณาจากงบประมาณ compute ข้อจำกัดของการ deploy และ loss เป้าหมาย

## แบบฝึกหัด (Exercises)

1. **ง่าย** รัน `code/main.py` พิมพ์ $(N, D)$ ที่เหมาะที่สุดตาม Chinchilla สำหรับงบประมาณ compute `1e20`, `1e22`, `1e24` เทียบกับตารางโมเดลจริง
2. **ปานกลาง** เขียนฟังก์ชัน loss ของ Hoffmann เป็นฟังก์ชันของ compute พล็อต loss เทียบกับ `log10(C)` สำหรับ compute-optimal frontier ระบุว่ากฎทำนายว่าเราต้องใช้ FLOPs ถึง $>10^{28}$ จึงจะลด cross-entropy ลงอีก 0.1
3. **ยาก** fit scaling law ของคุณเองจากโมเดลเล็ก 5 ตัว (100K ถึง 10M parameters) ที่เทรนด้วยข้อมูลชุดเดียวกัน ประมาณค่า $\alpha$ และ $E$ exponent ของคุณตรงกับที่เผยแพร่แค่ไหน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Parameters (N) | "ขนาดโมเดล" | จำนวนน้ำหนักที่ไม่รวม embedding; กำหนดความจุ |
| Tokens (D) | "ข้อมูลเทรน" | จำนวน training tokens ที่โมเดลเห็น; กำหนดว่า parameters ถูกใช้ได้ดีแค่ไหน |
| Compute (C) | "FLOPs ที่ใช้" | ประมาณ `6 × N × D` สำหรับ transformer มาตรฐาน |
| Chinchilla-optimal | "D/N ≈ 20" | อัตราส่วนที่ทำให้ loss ต่อ FLOP ของการ pretraining ต่ำที่สุด |
| Over-training | "เกิน Chinchilla" | ใช้ training FLOPs เพิ่มเพื่อประหยัด inference FLOPs; D/N >> 20 |
| Irreducible loss | "เพดาน" | พจน์ $E$ ใน scaling law คือ entropy ของตัวข้อมูลเอง |
| Emergent capability | "การกระโดดฉับพลันเมื่อ scale" | มักเป็น scorer artifact; continuous loss จะราบเรียบ |
| Effective compute | "ตัวคูณประสิทธิภาพการเทรน" | ข้อมูล / optimizer / สถาปัตยกรรมที่ดีขึ้นช่วยให้ FLOP หนึ่งไปได้ไกลขึ้น |

## อ่านเพิ่มเติม (Further Reading)

- [Kaplan et al. (2020). Scaling Laws for Neural Language Models](https://arxiv.org/abs/2001.08361) — งานวิจัย scaling law ฉบับแรก; เทรนไม่พอ
- [Hoffmann et al. (2022). Training Compute-Optimal Large Language Models](https://arxiv.org/abs/2203.15556) — Chinchilla
- [Schaeffer et al. (2023). Are Emergent Abilities of Large Language Models a Mirage?](https://arxiv.org/abs/2304.15004) — emergence ในฐานะ measurement artifact
- [Sardana, Frankle (2024). Beyond Chinchilla-Optimal: Accounting for Inference in Language Model Scaling Laws](https://arxiv.org/abs/2401.00448) — ทำไมการ over-train ของ Llama จึงถูกต้องสำหรับ workload ของมัน
- [Jordan et al. (2024). Muon: An optimizer for hidden layers in neural networks](https://kellerjordan.github.io/posts/muon/) — ตัวคูณ compute 2 เท่า
