# การให้ความสนใจแบบ Differential (V2) (Differential Attention (V2))

> Softmax attention กระจายความน่าจะเป็นจำนวนเล็กน้อยไปยังทุก token ที่ไม่ตรงกัน เมื่อบริบทยาวถึง 100k token noise นี้จะสะสมจนกลบสัญญาณ Differential Transformer (Ye et al., ICLR 2025) แก้ปัญหานี้โดยคำนวณ attention เป็นผลต่างของ softmax สองตัว แล้วลบ noise พื้นฐานที่ใช้ร่วมกันออก DIFF V2 (Microsoft, มกราคม 2026) คือการเขียนใหม่สำหรับ production stack ที่ทำให้ decode latency เท่ากับ Transformer baseline ไม่ต้องใช้ custom kernel และเข้ากันได้กับ FlashAttention บทเรียนนี้ไล่ตั้งแต่ V1 ถึง V2 แบบครบวงจร พร้อม toy implementation ของการดำเนินการผลต่างที่รันด้วย Python stdlib ได้

**Type:** Build
**Languages:** Python (stdlib), Rust
**Prerequisites:** Phase 7 · 02 (self-attention), Phase 7 · 15 (attention variants), Phase 10 · 14 (architecture walkthrough)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายอย่างแม่นยำว่าทำไม softmax attention จึงมี noise floor และเหตุใดมันจึงเพิ่มขึ้นตามความยาวของบริบท
- อนุมานสูตร differential attention และอธิบายว่าเหตุใดการลบจึงตัด noise ส่วนที่ใช้ร่วมกันออก ขณะที่ยังคงสัญญาณไว้
- ไล่ดูความต่างจาก V1 ไป V2: อะไรเร็วขึ้น อะไรง่ายขึ้น อะไรเสถียรขึ้น และเหตุใดแต่ละการเปลี่ยนแปลงจึงจำเป็นสำหรับการ pre-training ระดับ production
- เขียน differential attention ตั้งแต่ศูนย์ด้วย Python ล้วน และตรวจสอบเชิงประจักษ์ว่าคุณสมบัติการตัด noise เป็นจริงบน query สังเคราะห์ที่มีทั้งสัญญาณและ noise

## ปัญหา (The Problem)

Standard softmax attention มีคุณสมบัติทางคณิตศาสตร์ที่กลายเป็นปัญหาเชิงปฏิบัติเมื่อขนาดใหญ่ขึ้น สำหรับ query `q` น้ำหนัก attention คือ `softmax(qK^T / sqrt(d))` Softmax ไม่มีทางให้ค่าศูนย์เป๊ะได้: ทุก token ที่ไม่ตรงกันจะได้ความน่าจะเป็นบวกเสมอ ความน่าจะเป็นส่วนตกค้างนี้คือ noise และมันขยายตามความยาวของบริบท ที่ 128k token แม้ token ที่ไม่ตรงกันแต่ละตัวจะได้เพียง 0.0001% ของความน่าจะเป็น แต่เมื่อรวม 127,999 ตัวเข้าด้วยกันก็มีส่วนประมาณ 13% ของทั้งหมด โมเดลต้องเรียนรู้ที่จะหลบ noise floor ที่เพิ่มขึ้นตามบริบท

ในทางปฏิบัติ สิ่งนี้แสดงออกเป็น attention-head interference: การอ้างอิงที่สร้างขึ้นเองในงาน RAG บริบทยาว, ความล้มเหลวแบบ lost-in-the-middle ในงานค้นคืนข้อมูล 100k token และความแม่นยำที่ลดลงอย่างละเอียดในเบนช์มาร์ก needle-in-haystack เมื่อเกิน 32k Differential Transformer paper (arXiv:2410.05258, ICLR 2025) วัดช่องว่างนี้ไว้ว่า DIFF Transformer ได้ perplexity ต่ำกว่า ความแม่นยำบริบทยาวสูงกว่า และ hallucination น้อยกว่า เมื่อเทียบกับ baseline ที่ขนาดเท่ากัน

DIFF V1 มีปัญหาสามอย่างที่ทำให้มันไม่ได้เข้าไปอยู่ใน pipeline pre-training ระดับแนวหน้า: value cache ต้องถูกโหลดสองครั้งในแต่ละ decode step, ต้องใช้ custom CUDA kernel ซึ่งทำให้ใช้ FlashAttention ไม่ได้ และ RMSNorm ต่อ head ทำให้การเทรนระยะยาวที่ระดับ 70B ขึ้นไปไม่เสถียร DIFF V2 (บล็อก Microsoft unilm, 20 มกราคม 2026) แก้ทั้งสามข้อ บทเรียนนี้ไล่ทั้งสองเวอร์ชัน สร้างตัวดำเนินการผลต่าง และวัดการตัด noise บน toy query

## แนวคิด (The Concept)

### ระดับ noise พื้นฐานของ softmax

สำหรับ query `q` และ keys `K = [k_1, ..., k_N]` น้ำหนัก attention คือ:

```math
w_i = \frac{\exp(q \cdot k_i / \sqrt{d})}{\sum_j \exp(q \cdot k_j / \sqrt{d})}
```

ไม่มี `w_i` ใดเป็นศูนย์ได้เลย ถ้า `k_i` ไม่เกี่ยวข้องกับ `q` เลย คะแนน `q . k_i` จะไม่เป็น 0 — มันจะแกว่งรอบศูนย์โดยมี variance `||q||^2 / d` หลังจาก normalize ด้วย softmax แต่ละ token ที่ไม่เกี่ยวข้องยังคงมีส่วนร่วม `O(1/N)` ต่อผลรวมถ่วงน้ำหนัก ผลรวมการมีส่วนร่วมของ token ที่ไม่เกี่ยวข้องคือ `O((N-1)/N) = O(1)` — ซึ่งไม่ใช่ปริมาณเล็กน้อยเลย

สิ่งที่โมเดลต้องการคล้าย hard top-k: น้ำหนักสูงกับ token ที่ตรงกัน และน้ำหนักใกล้ศูนย์กับที่เหลือทั้งหมด softmax นั้นเรียบเกินไปที่จะทำแบบนั้นได้โดยตรง

### แนวคิด differential

แยก projection Q และ K ของแต่ละ head ออกเป็นสอง: $Q = (Q_1, Q_2)$ และ $K = (K_1, K_2)$ คำนวณ attention map สองอัน:

```math
\begin{aligned}
A_1 &= \mathop{\mathrm{softmax}}(Q_1 K_1^T / \sqrt{d}) \\
A_2 &= \mathop{\mathrm{softmax}}(Q_2 K_2^T / \sqrt{d})
\end{aligned}
```

Output:

```math
\mathop{\mathrm{DiffAttn}} = (A_1 - \lambda \cdot A_2) V
```

การลบตัดการกระจาย noise ที่ map ทั้งสองใช้ร่วมกันออกไป ถ้าทั้งสอง map มีน้ำหนักค่อนข้างสม่ำเสมอบน token ที่ไม่เกี่ยวข้อง 127k ตัว (ซึ่งจะเป็นเช่นนั้นตอน random initialization) ส่วนนั้นจะหักล้างกัน สัญญาณ — น้ำหนักที่ชัดเจนบนไม่กี่ token ที่เกี่ยวข้องจริง — จะถูกหักล้างก็ต่อเมื่อปรากฏในทั้งสอง map ที่ขนาดเท่ากัน ซึ่งจะไม่เกิดขึ้นเมื่อโมเดลเทรนแล้ว

`lambda` เป็น scalar ที่เรียนรู้ได้ต่อ head ถูกพารามิเตอร์เป็น `lambda = exp(lambda_q1 dot lambda_k1) - exp(lambda_q2 dot lambda_k2) + lambda_init` ค่านี้ติดลบได้ `lambda_init` มีค่าเริ่มต้นเป็นจำนวนบวกน้อย ๆ เช่น 0.8

### ทำไมจึงเทียบได้กับการตัด noise แบบหูฟัง

ลองนึกภาพไมโครโฟนที่มี noise สองตัวกำลังบันทึกเสียงพูดเดียวกัน แต่ละตัวจับทั้งผู้พูดและ noise พื้นหลังที่สัมพันธ์กัน เมื่อลบตัวหนึ่งออกจากอีกตัว noise ที่ใช้ร่วมกันก็หายไป เสียงพูดยังอยู่รอด เพราะสัญญาณทั้งสองต่างกันในเฟสหรือแอมพลิจูดมากพอที่จะป้องกันการหักล้างทั้งหมด `lambda` ต่อ head เรียนรู้สมดุลนี้พอดี

### V1 กับ V2: ส่วนต่าง

V1 รักษาจำนวนพารามิเตอร์ให้เท่ากับ Transformer baseline เพื่อให้ได้ query สองชุดต่อ head จึงลด head dimension ลงครึ่งหนึ่ง ซึ่งทำให้ความสามารถในการแสดงออกของ head ลดลง และที่เจ็บปวดกว่านั้นคือ value cache ต่อ head ลดลงครึ่งหนึ่ง decode ต้องโหลด value cache สองครั้งต่อ step (หนึ่งครั้งต่อ softmax branch) ผลคือ decode ช้ากว่า baseline ทั้งที่จำนวนพารามิเตอร์เท่ากัน

V2 เพิ่มจำนวน query head เป็นสองเท่าและคง KV head ไว้เท่าเดิม (ยืมพารามิเตอร์มาจาก up-projection) head dimension ยังเท่ากับ baseline หลังการลบ มิติที่เพิ่มขึ้นจะถูก project กลับลงมาให้ตรงกับ projection $O_W$ ของ Transformer baseline สามสิ่งเกิดขึ้นพร้อมกัน:

1. ความเร็ว decode เท่ากับ baseline (KV cache ถูกโหลดครั้งเดียว)
2. FlashAttention ทำงานได้โดยไม่ต้องแก้ (ไม่ต้องใช้ custom kernel)
3. Arithmetic intensity ตอน decode สูงขึ้น (คำนวณมากขึ้นต่อไบต์ที่โหลดจาก HBM)

V2 ยังตัด RMSNorm ต่อ head ที่ V1 ใช้เพื่อทำให้การลบเสถียรออกไปด้วย ที่ระดับ pre-training ขนาด 70B RMSNorm นี้ทำให้การเทรนช่วงท้ายไม่เสถียร V2 แทนที่ด้วยแผน initialization ที่เรียบง่ายกว่า ซึ่งทำให้การเทรนเสถียรโดยไม่ต้องมีโมดูลเพิ่ม

### ควรใช้เมื่อใด

| งาน | ประโยชน์ |
|----------|---------|
| RAG บริบทยาว (64k+) | attention map สะอาดขึ้น, การอ้างอิงที่สร้างขึ้นเองน้อยลง |
| Needle-in-haystack benchmarks | ความแม่นยำเพิ่มขึ้นอย่างมีนัยสำคัญเมื่อเกิน 32k |
| Multi-document QA | การรบกวนข้ามเอกสารน้อยลง |
| Code completion ที่ 8k | เพิ่มขึ้นเล็กน้อย ไม่คุ้มกับการเปลี่ยนสถาปัตยกรรม |
| Short chat (< 4k) | แทบแยกไม่ออกจาก baseline |

ค่าที่ได้เพิ่มขึ้นตามความยาวของบริบท ที่ 4k token noise floor เล็กพอที่ standard attention จะใช้ได้ดี ที่ 128k มันกำลังสร้างความเสียหายให้คุณ

### ทำงานร่วมกับตัวปรับค่าอื่นในปี 2026 อย่างไร

| ฟีเจอร์ | เข้ากันได้กับ DIFF V2 หรือไม่ |
|---------|------------------------|
| GQA | ได้ (V2 เพิ่ม Q head ไม่ได้เพิ่ม KV head) |
| MLA (DeepSeek) | ได้ในหลักการ ยังไม่มี paper ที่เผยแพร่ซึ่งรวมทั้งสองเข้าด้วยกัน |
| MoE | ได้ (attention เป็นอิสระจาก MLP block) |
| RoPE | ได้ (ไม่เปลี่ยนแปลง) |
| YaRN / long-context scaling | ได้ (ตรงจุดที่ DIFF ช่วยได้มากที่สุด) |
| FlashAttention | ได้ใน V2 (V1 ไม่ได้) |
| Speculative decoding | ได้ (การเปลี่ยนแปลง attention มองไม่เห็นสำหรับ spec-decode loop) |

```figure
differential-attention
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน differential attention ด้วย Python ล้วน toy query ที่มีโครงสร้างสัญญาณบวก noise ที่รู้ล่วงหน้าช่วยให้คุณวัดอัตราส่วนการตัด noise ได้โดยตรง

### ขั้นที่ 1: standard softmax attention

ใช้ matrix op ของ stdlib: list ซ้อน list, matmul ที่เขียนเอง, softmax ที่ลบ max ออกเพื่อความเสถียรเชิงตัวเลข

```python
def softmax(row):
    m = max(row)
    exps = [math.exp(x - m) for x in row]
    s = sum(exps)
    return [e / s for e in exps]
```

### ขั้นที่ 2: แยก Q, K ออกเป็นสองครึ่ง

สไตล์ V1: ลด head dimension ลงครึ่งหนึ่ง สไตล์ V2: คง head dimension ไว้และเพิ่มจำนวน head เป็นสองเท่า toy implementation ใช้ V1 เพื่อความชัดเจนในการสอน คณิตศาสตร์เหมือนกัน ต่างกันแค่วิธีจัดการข้อมูล

### ขั้นที่ 3: softmax สองสาขา + การลบ

```python
A1 = [softmax([dot(q1, k) / scale for k in K1]) for q1 in Q1]
A2 = [softmax([dot(q2, k) / scale for k in K2]) for q2 in Q2]
diff_weights = [[a1 - lam * a2 for a1, a2 in zip(r1, r2)] for r1, r2 in zip(A1, A2)]
out = [[sum(w * v[j] for w, v in zip(row, V)) for j in range(d_v)] for row in diff_weights]
```

หมายเหตุ: น้ำหนัก output ติดลบได้ ไม่เป็นไร value cache ยังรองรับการมีส่วนร่วมที่มีเครื่องหมายได้ projection V ที่ตามมาจะดูดซับเครื่องหมายนั้นเอง

### ขั้นที่ 4: วัดการตัด noise

สร้าง sequence สังเคราะห์ความยาว 1024 วาง signal token ไว้ที่ตำแหน่งที่รู้ล่วงหน้า แล้วเติมส่วนที่เหลือด้วย noise คำนวณ (a) น้ำหนัก standard softmax attention ที่ตำแหน่ง signal และ (b) น้ำหนัก differential attention วัดอัตราส่วน signal-to-noise ในแต่ละแบบ DIFF attention ให้ผลอย่างสม่ำเสมอว่ามี signal-to-noise ratio สูงกว่า 3 ถึง 10 เท่า ขึ้นอยู่กับว่าสองสาขาถูกเทรนให้แตกต่างกันมากเพียงใด

### ขั้นที่ 5: นับพารามิเตอร์ V1 กับ V2

จาก config (hidden=4096, heads=32, d_head=128) ให้พิมพ์:

- Baseline Transformer: Q, K, V แต่ละตัวขนาด `hidden * hidden`, MLP ที่ 4 * hidden
- DIFF V1: Q, K แต่ละตัวขนาด `hidden * hidden`, V ขนาด `hidden * hidden` (ไม่เปลี่ยนแปลง), ลด head dimension ลงครึ่งหนึ่งภายใน เพิ่มพารามิเตอร์ `lambda` ต่อ head $(O(\text{heads} \cdot d_{\text{head}}))$
- DIFF V2: Q ขนาด `2 * hidden * hidden`, K ขนาด `hidden * hidden`, V ขนาด `hidden * hidden` มิติที่เพิ่มขึ้นถูก project กลับลงก่อน $O_W$ เพิ่มพารามิเตอร์เท่ากับ `lambda`

toy จะวัดต้นทุนพารามิเตอร์เพิ่มเติมของ V2 (ประมาณ `hidden * hidden` ต่อ attention block) และพิมพ์ออกมา
## การใช้งาน (Use It)

DIFF V2 ยังไม่ได้ถูกนำไปใช้งานในทุก production inference server ณ เดือนเมษายน 2026 แต่การผสานรวมกำลังดำเนินการอยู่ใน vLLM และ SGLang ระหว่างนี้ รูปแบบนี้ปรากฏอยู่ใน:

- โมเดล long-context ภายในของ Microsoft ที่ใช้งานจริงบน production
- งาน replication ด้านงานวิจัยในการเทรนโมเดล open หลายชุดที่มุ่งเป้า context 256k ขึ้นไป
- สถาปัตยกรรมแบบ hybrid ที่ผสม DIFF attention เข้ากับ sliding-window attention สลับกันในแต่ละ layer

สถานการณ์ที่คุณควรหยิบเทคนิคนี้มาใช้ในปี 2026:

- การเทรนโมเดลใหม่ตั้งแต่ศูนย์ที่มุ่งเป้า effective context 64k ขึ้นไป ให้เพิ่ม differential attention ตั้งแต่ต้น เพราะการเทรนใหม่ภายหลังมีค่าใช้จ่ายสูงมาก
- การ fine-tune โมเดล long-context ในกรณีที่ความล้มเหลวแบบ lost-in-the-middle เป็นปัญหาหลักในผล eval ของคุณ LoRA บน Q projections สามารถประมาณโครงสร้างของ DIFF ได้

สถานการณ์ที่ไม่ควรใช้:

- คุณกำลังให้บริการโมเดล dense ที่เทรนไว้แล้วและมีประสิทธิภาพ long-context ที่เสถียร ค่าใช้จ่ายในการเทรนใหม่แทบไม่คุ้มกับน้ำหนักที่มีอยู่
- context ของคุณต่ำกว่า 16k เสมอ ระดับ noise floor แทบไม่มีผล

## ส่งมอบผลงาน (Ship It)

บทเรียนนี้สร้าง `outputs/skill-diff-attention-integrator.md` โดยรับ model architecture, context length เป้าหมาย, โปรไฟล์ hallucination และงบประมาณการเทรน แล้วสร้างแผนการผสานรวม differential attention สำหรับการเทรนล่วงหน้าชุดใหม่หรือ LoRA fine-tune

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ตรวจสอบว่า signal-to-noise ratio ที่รายงานสำหรับ differential attention สูงกว่า softmax attention แบบมาตรฐานบน synthetic query ปรับค่า noise amplitude และแสดงจุด crossover ที่ standard attention เริ่มใช้งานไม่ได้
2. คำนวณผลต่างของจำนวนพารามิเตอร์จาก baseline ไปยัง DIFF V1 และจาก baseline ไปยัง DIFF V2 สำหรับโมเดลระดับ 7B (hidden=4096, heads=32, d_head=128, 32 layers) แสดงว่าส่วนประกอบใดมีพารามิเตอร์เพิ่มขึ้นและส่วนใดคงเดิม
3. อ่าน Section 3 ของ DIFF V1 paper (arXiv:2410.05258) และ Section 2 ของ DIFF V2 Hugging Face blog อธิบายใน 2 ประโยคว่าทำไม per-head RMSNorm ของ V1 จึงจำเป็น และทำไม V2 จึงตัดออกได้โดยไม่ทำให้การเทรนลู่ออก
4. เขียน ablation โดยคำนวณ differential attention ด้วย `lambda = 0` (softmax ตัวแรกล้วน ๆ) และ `lambda = 1` (การลบเต็มรูปแบบ) วัดว่า signal-to-noise เปลี่ยนไปอย่างไรตลอดช่วงการไล่ค่า แล้วระบุ `lambda` ที่ทำให้ signal-to-noise สูงสุด
5. ต่อยอด toy ไปเป็น GQA + DIFF V2 เลือก KV heads 8 ตัวและ Q heads 32 ตัว แสดงว่าขนาด KV cache ตรงกับโมเดล GQA baseline ที่มีการตั้งค่า (8, 32) เดียวกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|------------------------|
| Differential attention | "softmax สองตัวลบกัน" | แบ่ง Q, K เป็นสองครึ่ง คำนวณ softmax map สองชุด ลบชุดที่สอง(คูณด้วย $\lambda$) ออกจากชุดแรก จากนั้นคูณด้วย V |
| Noise floor | "หางที่ไม่เป็นศูนย์ของ softmax" | น้ำหนัก $O(1/N)$ ที่ softmax ให้กับทุก token ที่ไม่เกี่ยวข้อง ซึ่งรวมกันได้ $O(1)$ เมื่อ context ยาวขึ้น |
| lambda | "ค่าสเกลของการลบ" | สเกลาร์ที่เรียนรู้ได้ต่อ head ซึ่งกำหนดพารามิเตอร์เป็น `exp(lq1.lk1) - exp(lq2.lk2) + lambda_init` และอาจเป็นค่าลบได้ |
| DIFF V1 | "เวอร์ชัน ICLR 2025" | Differential Transformer ต้นฉบับ ลด head dim ลงครึ่งหนึ่งเพื่อคงจำนวนพารามิเตอร์ ต้องใช้ kernel เฉพาะ และ decode ช้ากว่า |
| DIFF V2 | "การแก้ไขเดือนมกราคม 2026" | เพิ่ม Q heads เป็นสองเท่าโดยคง KV heads ไว้ ให้ความเร็ว decode เท่ากับ baseline และทำงานร่วมกับ FlashAttention ได้ |
| Per-head RMSNorm | "ตัวปรับเสถียรของ V1" | norm เพิ่มเติมที่ V1 ใช้หลังการลบ V2 ตัดออกเพื่อป้องกันความไม่เสถียรในช่วงท้ายการเทรน |
| Signal-to-noise ratio | "ความสูญเปล่าของ attention" | อัตราส่วนระหว่างน้ำหนักที่ตำแหน่ง signal จริง กับค่าเฉลี่ยของน้ำหนักที่ตำแหน่งที่ไม่เกี่ยวข้อง |
| Lost in the middle | "รูปแบบความล้มเหลวของ long-context" | ปรากฏการณ์เชิงประจักษ์ที่ความแม่นยำในการดึงข้อมูลลดลงสำหรับเอกสารที่อยู่กลาง long context — DIFF attention ช่วยลดปัญหานี้ |
| Arithmetic intensity | "FLOPs ต่อไบต์ที่โหลด" | อัตราส่วนที่ V2 เพิ่มขึ้นในช่วง decode จากการเพิ่ม query ต่อการโหลด KV หนึ่งครั้ง สำคัญสำหรับ decode ที่ถูกจำกัดด้วยหน่วยความจำ |

## อ่านเพิ่มเติม (Further Reading)

- [Ye et al. — Differential Transformer (arXiv:2410.05258, ICLR 2025)](https://arxiv.org/abs/2410.05258) — paper ต้นฉบับที่มีทฤษฎีการตัด noise และ ablation ของ long-context
- [Microsoft unilm — Differential Transformer V2 (Hugging Face blog, มกราคม 2026)](https://huggingface.co/blog/microsoft/diff-attn-v2) — การเขียนใหม่สำหรับ production stack ให้ decode เท่ากับ baseline และเข้ากันได้กับ FlashAttention
- [Understanding Differential Transformer Unchains Pretrained Self-Attentions (arXiv:2505.16333)](https://arxiv.org/abs/2505.16333) — การวิเคราะห์เชิงทฤษฎีว่าทำไมการลบจึงฟื้นโครงสร้าง pretrained attention
- [Shared DIFF Transformer (arXiv:2501.17900)](https://arxiv.org/html/2501.17900) — เวอร์ชันที่แชร์พารามิเตอร์
- [Vaswani et al. — Attention Is All You Need (arXiv:1706.03762)](https://arxiv.org/abs/1706.03762) — Transformer baseline ที่ DIFF นำไปลบออก
- [Liu et al. — Lost in the Middle (arXiv:2307.03172)](https://arxiv.org/abs/2307.03172) — benchmark long-context ที่ DIFF attention มุ่งเป้า
