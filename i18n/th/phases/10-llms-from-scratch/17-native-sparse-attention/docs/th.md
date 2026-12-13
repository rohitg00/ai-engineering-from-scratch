# Native Sparse Attention (DeepSeek NSA)

> ที่ 64k โทเค็น attention กินสัดส่วน 70-80% ของ latency ในขั้นตอน decode ทุก lab ที่พัฒนาโมเดลแบบ open มีแผนจะแก้ปัญหานี้ แต่ NSA ของ DeepSeek (best paper ของ ACL 2025) คือวิธีที่ได้รับการยอมรับจริง โดยใช้ attention สามสาขาทำงานขนานกัน ได้แก่ โทเค็นหยาบที่ถูกบีบอัด โทเค็นละเอียดที่เลือกเก็บไว้แบบเฉพาะจุด และ sliding window สำหรับบริบทท้องถิ่น แล้วรวมผลลัพธ์ด้วย gate ที่เรียนรู้ได้ วิธีนี้ออกแบบให้สอดคล้องกับฮาร์ดแวร์ (kernel-friendly) เทรนได้ตั้งแต่ต้น (ทำงานได้ในช่วง pre-training ไม่ใช่ใส่เพิ่มทีหลังตอน inference) และเมื่อ decode ที่ 64k ก็ทำงานเร็วกว่า FlashAttention ขณะที่คุณภาพเท่าหรือดีกว่า full attention บทเรียนนี้จะสร้างทั้งสามสาขาตั้งแต่ต้นจนจบ และแสดงให้เห็นว่าทำไม sparsity นี้จึง differentiable แบบ end-to-end

**Type:** Build
**Languages:** Python (stdlib), Rust
**Prerequisites:** Phase 7 · 12 (KV cache, flash-attention), Phase 7 · 15 (attention variants), Phase 10 · 16 (differential attention)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ attention สามสาขาของ NSA และอธิบายว่าแต่ละสาขาจับอะไร
- อธิบายว่าทำไม NSA จึง "เทรนได้โดยธรรมชาติ" ในขณะที่วิธี sparse attention รุ่นก่อนใช้ได้เฉพาะตอน inference
- คำนวณการประหยัดต้นทุนการคำนวณของ NSA เทียบกับ full attention ที่ context 64k เป็นฟังก์ชันของขนาดบล็อกการบีบอัดและค่า top-k ของการเลือก
- เขียนการรวมสามสาขาด้วย stdlib Python บนลำดับสังเคราะห์สั้นๆ และตรวจสอบว่าน้ำหนัก gating ทำงานถูกต้อง

## ปัญหา (The Problem)

Full attention ที่ความยาวลำดับ N มีต้นทุน `O(N^2)` เวลา และ `O(N)` KV cache ต่อ layer ที่ 64k โทเค็น ตัวเลขด้าน compute และ memory bandwidth สูงจนแทบใช้งานไม่ได้ ตัวเลขประมาณการเชิงทฤษฎีที่วัดจากเปเปอร์ NSA: attention คิดเป็น 70-80% ของ latency รวมของการ decode ที่ 64k ทุกอย่างที่ตามมา ได้แก่ TTFT, tokens/sec และต้นทุนต่อล้านโทเค็น ล้วนถูกกำหนดโดยต้นทุนของ attention

Sparse attention คือคำตอบที่ชัดเจนที่สุด วิธีที่ผ่านมาแบ่งได้เป็นสองกลุ่ม Fixed-pattern sparsity (sliding-window, strided, block-local) ทิ้งข้อมูลไปและล้มเหลวกับงาน long-range recall Inference-time sparsity (KV cache pruning, H2O, StreamingLLM) ถูกนำไปใช้กับโมเดลที่ pre-train มาด้วย dense attention จึงได้ประสิทธิภาพเร่งความเร็วเพียงส่วนเล็ก เพราะโมเดลไม่เคยถูกฝึกให้ส่งข้อมูลผ่านรูปแบบ sparse นั้น

Native Sparse Attention (Yuan et al., DeepSeek + PKU + UW, ACL 2025 best paper, arXiv:2502.11089) ทำทั้งสองอย่าง คือมีรูปแบบ sparsity ที่โมเดลเรียนรู้ได้ระหว่าง pre-training และ implement เป็นอัลกอริทึมที่สอดคล้องกับ kernel จึงให้การประหยัดการคำนวณได้จริงตอน inference อีกสองปีข้างหน้า NSA หรือรุ่นต่อจากมันจะเป็น attention มาตรฐานของโมเดล long-context ระดับ frontier ทุกตัว

## แนวคิด (The Concept)

### สามสาขาที่ทำงานขนานกัน

สำหรับแต่ละ query NSA รัน attention สามครั้ง โดยเทียบกับมุมมองที่ต่างกันสามแบบของ KV cache:

1. **Compressed branch.** โทเค็นถูกจัดกลุ่มเป็นบล็อกขนาด `l` (ปกติ 32 หรือ 64) แต่ละบล็อกถูกบีบอัดเป็น summary token เดียวผ่าน MLP ขนาดเล็กที่เรียนรู้ได้ query จะ attend ไปยังโทเค็นที่ถูกบีบอัดเหล่านี้ ได้มุมมองหยาบ (coarse-grained) ของทั้งลำดับ
2. **Selected branch.** ใช้ attention scores จาก compressed branch ระบุ top-k บล็อกที่เกี่ยวข้องกับ query ปัจจุบันมากที่สุด จากนั้นอ่านโทเค็นละเอียด (ที่ไม่ได้บีบอัด) จากบล็อกเหล่านั้น แล้ว query จะ attend ไปยังทุกโทเค็นนั้น ให้มองว่า attention ของ compressed branch เป็นสัญญาณนำทางสำหรับการเลือก
3. **Sliding-window branch.** query attend ไปยัง `W` โทเค็นล่าสุด (ปกติ 512) เพื่อบริบทท้องถิ่น สาขานี้จับ pattern ระยะสั้นที่เน้นโครงสร้าง (syntax, local coreference) ซึ่งอีกสองสาขาอาจพลาดไป

Output ของสามสาขาถูกรวมด้วย gate ต่อตำแหน่งที่เรียนรู้ได้:

```math
\text{out} = g_{\text{cmp}} \cdot \text{out}_{\text{cmp}} + g_{\text{sel}} \cdot \text{out}_{\text{sel}} + g_{\text{win}} \cdot \text{out}_{\text{win}}
```

`g_cmp, g_sel, g_win` คือ gate weights จาก MLP ขนาดเล็กบน query มันไม่จำเป็นต้องรวมกันได้ 1 — ให้น้ำหนักแต่ละสาขาได้อย่างอิสระ

### ทำไมจึงเรียกว่า "เทรนได้โดยธรรมชาติ"

ขั้นตอนการเลือก (top-k blocks) เป็น discrete การดำเนินการ discrete ทำให้ gradient flow ขาดตอน วิธี sparse attention รุ่นก่อนหน้าจะข้ามการ backprop ผ่านขั้นตอนการเลือก (ซึ่งจำกัดการเทรน) หรือใช้ continuous relaxation ที่ไม่ได้ให้ sparsity จริงตอน inference

NSA หลีกเลี่ยงปัญหานี้: attention ของ compressed branch คือ attention แบบ coarse-grained ที่ differentiable บนลำดับทั้งหมด การ top-k เพียงนำ top attention scores จาก compressed branch กลับมาใช้เลือกว่าจะโหลดบล็อกละเอียดบล็อกไหน gradient ไหลถึง scores ของ compressed branch ผ่าน output ของ compressed branch เอง ไม่ใช่ผ่านการเลือกบล็อก ภายในบล็อกที่ถูกเลือก attention บน keys และ values ที่เลือกเป็น attention ปกติ ดังนั้นส่วนที่มีต่อ output สุดท้ายก็ differentiable เช่นกัน ไม่มี gradient ไหลผ่านการเลือก index ของ `top_k` เอง มันเพียงควบคุมว่าจะโหลดบล็อกไหนจาก memory

นี่คือเหตุผลที่ NSA ใช้ใน pre-training แบบ end-to-end ได้ โมเดลเรียนรู้ที่จะส่งข้อมูลผ่านสามสาขาพร้อมกัน ทำให้เกิด pattern แบบ sparse ที่ตอน inference ให้การเร่งความเร็วตามที่สัญญาไว้จริง

### Kernel ที่สอดคล้องกับฮาร์ดแวร์

Kernel ของ NSA ถูกออกแบบมาสำหรับ memory hierarchy ของ GPU รุ่นใหม่ kernel โหลด queries ตามกลุ่ม GQA (outer loop) ดึง sparse KV blocks ที่สอดคล้องกันในแต่ละกลุ่ม (inner loop) แล้วรัน attention บน SRAM เนื่องจากแต่ละกลุ่ม query เห็นบล็อกที่ถูกเลือกชุดเดียวกัน (การเลือกทำต่อ query group ไม่ใช่ต่อ query head) การโหลด KV จึงถูกเฉลี่ยออกไปทั่วทั้งกลุ่ม arithmetic intensity จึงสูงต่อเนื่อง

เปเปอร์รายงานว่า Triton kernel ทำงานเร็วกว่า FlashAttention ถึง 9 เท่าในการ decode ที่ 64k โดยอัตราส่วนความเร็วเพิ่มขึ้นตามความยาวลำดับ มีทั้ง forward และ backward kernel

### งบประมาณการคำนวณ

ให้ `N` เป็นความยาวลำดับ `l` เป็นขนาดบล็อกการบีบอัด `k` เป็นจำนวน top-k ที่เลือก `w` เป็น sliding window `b` เป็นขนาดบล็อกที่ถูกเลือก (ปกติเท่ากับ `l`)

- Compressed branch: `O(N/l)` keys ต่อ query รวมเป็น `O(N * N / l)`
- Selected branch: `O(k * b)` keys ต่อ query รวมเป็น `O(N * k * b)`
- Sliding branch: `O(w)` keys ต่อ query รวมเป็น `O(N * w)`

รวมทั้งหมด: `O(N * (N/l + k*b + w))`

เมื่อ `N = 64k, l = 64, k = 16, b = 64, w = 512`: ต้นทุนต่อ query คือ `1000 + 1024 + 512 = 2536 keys` ส่วน full attention คือ `64000 keys` ลดการคำนวณลง 25 เท่า

เมื่อ `N = 128k, l = 64, k = 16, b = 64, w = 512`: ต้นทุนต่อ query คือ `2000 + 1024 + 512 = 3536 keys` ส่วน full attention คือ `128000 keys` ลดลง 36 เท่า ประโยชน์เพิ่มขึ้นตามความยาวลำดับ ซึ่งเป็นประเด็นสำคัญทั้งหมด

### เปรียบเทียบกับวิธีอื่น

| วิธี | Differentiable | การเร่งความเร็วจริงตอน inference | Long-range recall |
|--------|---------------|----------------------|-------------------|
| Sliding window อย่างเดียว | ได้ | ได้ | ล้มเหลว |
| Strided / block-sparse | ได้ | ได้ | ได้บางส่วน |
| KV pruning (H2O, StreamingLLM) | N/A (inference-time) | ได้ | ได้บางส่วน |
| MoBA (Moonshot) | บางส่วน | ได้ | ดี |
| NSA | ได้ (โดยธรรมชาติ) | ได้ (9 เท่าที่ 64k) | เท่ากับ full attention |

MoBA (Moonshot, arXiv:2502.13189) เผยแพร่พร้อมกันและใช้แนวทาง "สามดีกว่าหนึ่ง" ที่คล้ายกัน โดยนำหลักการของ MoE มาใช้กับบล็อกของ attention NSA และ MoBA คือสองสถาปัตยกรรมที่ควรรู้จักสำหรับการ pre-train แบบ long-context ในปี 2026

```figure
sliding-window-attention
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสามสาขาบนลำดับสังเคราะห์สั้นๆ และแสดง:

- compression MLP (ใช้ mean-pool แบบง่ายเป็น baseline เพื่อความชัดเจนเชิงการสอน; NSA จริงใช้ MLP ที่เรียนรู้ได้)
- การเลือกบล็อก top-k ที่ขับเคลื่อนด้วย scores ของ compressed branch
- sliding-window attention บน `w` โทเค็นสุดท้าย
- การรวมแบบ gated
- การพิมพ์การนับการคำนวณเทียบกับ full attention

### ขั้นที่ 1: บีบอัดโทเค็นเป็นบล็อก

```python
def compress(K, l):
    n = len(K)
    n_blocks = (n + l - 1) // l
    out = []
    for b in range(n_blocks):
        start, end = b * l, min((b + 1) * l, n)
        block = K[start:end]
        summary = [sum(row[d] for row in block) / len(block) for d in range(len(K[0]))]
        out.append(summary)
    return out
```

### ขั้นที่ 2: attention ของ compressed branch

รัน softmax attention ของ query กับ compressed keys scores ของ compressed branch ทำหน้าที่เป็นสัญญาณสำหรับการเลือก top-k ด้วย

### ขั้นที่ 3: การเลือกบล็อก top-k

เลือก index ของบล็อกที่ถูกบีบอัดซึ่งได้คะแนนสูงสุด `k` อันดับแรก โหลดโทเค็นต้นฉบับที่ไม่ถูกบีบอัดจากบล็อกเหล่านั้น แล้วรัน attention บนโทเค็นเหล่านั้น

### ขั้นที่ 4: sliding-window attention

นำ `w` โทเค็นสุดท้ายมาทำ standard attention

### ขั้นที่ 5: gate และรวมผล

MLP ขนาดเล็กบน query ให้ gate weights สามค่า output สุดท้ายคือผลรวมถ่วงน้ำหนักของ output สามสาขา

### ขั้นที่ 6: การนับการคำนวณ

พิมพ์จำนวน keys ที่ attend ต่อ query ของแต่ละสาขาและยอดรวม เปรียบเทียบกับ `N` (full attention) บนลำดับสังเคราะห์ 1024 โทเค็นที่ `l = 32, k = 4, w = 128` NSA เห็น `32 + 128 + 128 = 288` keys ต่อ query เทียบกับ 1024 ของ full attention — น้อยกว่า 3.5 เท่า

## การใช้งาน (Use It)

NSA ถูกใช้งานใน long-context pre-training pipeline ของ DeepSeek เอง สถานะการรวมเข้ากับ inference stack สาธารณะ ณ เดือนเมษายน 2026:

- **DeepSeek internal**: มีมาในตัว น้ำหนักที่เผยแพร่ใช้ NSA หรือ DSA (Deepseek Sparse Attention) รุ่นต่อจากมัน
- **vLLM**: รองรับ NSA แบบทดลอง อยู่ระหว่างพัฒนาสำหรับน้ำหนัก DeepSeek-V3.x
- **SGLang**: เผยแพร่ผล benchmark ของ NSA แล้ว เส้นทาง production จะตาม vLLM
- **llama.cpp / CPU**: ไม่รองรับ ค่า overhead ของการแยกย่อย kernel ไม่คุ้มกับ throughput ของ CPU

เมื่อใดควรใช้ NSA:

- การ pre-training หรือ continued-training ที่มุ่งเป้า context 64k ขึ้นไป โดยมีงบประมาณการคำนวณที่จริงจัง
- การ inference ของ checkpoint long-context ของ DeepSeek เอง เพราะน้ำหนักเป็น NSA-native

เมื่อใดไม่ควรใช้:

- การให้บริการโมเดล pre-trained ที่ใช้ dense attention อยู่แล้ว คุณไม่สามารถ retrofit NSA ได้โดยไม่ทำ continued training
- Context ต่ำกว่า 16k ค่า overhead ของสามสาขาจะมากกว่าการประหยัดที่ได้
- Chat แบบ interactive ที่ batch-1 การ decode ที่ไวต่อ latency ได้ประโยชน์ แต่เฉพาะเมื่อ context ยาวเท่านั้น
## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-nsa-integrator.md` เมื่อรับข้อกำหนดการเทรน pre-training สำหรับ long-context ระบบจะสร้างแผนการผสาน NSA ซึ่งประกอบด้วย ขนาดบล็อกการบีบอัด, top-k, sliding window, ความกว้างของ gate MLP, การเลือก kernel และชุด eval long-context ที่เฉพาะเจาะจงซึ่งจะใช้ยืนยันว่าการเปลี่ยนสถาปัตยกรรมนี้มีเหตุผลรองรับ

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` บน synthetic ขนาด 1024 token แล้วไล่ทดสอบค่า `(l, k, w)` ผ่านสาม preset และพิมพ์จำนวนการคำนวณออกมา ระบุ preset ที่ให้จำนวน key ต่อ query ต่ำที่สุด โดยยังคงได้ recall 95% เมื่อเทียบกับ full attention ในการทดสอบ needle-in-haystack

2. แทนที่ตัวบีบอัดแบบ mean-pool ด้วย MLP ที่เรียนรู้ได้ขนาดเล็ก (2 ชั้น, hidden 32) เทรนบน synthetic task ที่สัญญาณคือค่าเฉลี่ยของบล็อก วัดช่องว่าง perplexity เทียบกับ baseline แบบ mean-pool บนข้อมูล held-out

3. เขียน gate MLP โดยรับ query เป็น input และให้ output เป็นสามค่าสเกลาร์ แสดงให้เห็นว่า gate ทำงานอย่างสมเหตุสมผล: ให้น้ำหนักใกล้เคียงกันทุกสาขาเมื่อ query เป็นแบบสุ่ม และให้น้ำหนักมากกับสาขาที่ถูกเลือกเมื่อ query ไปตรงกับบล็อกที่อยู่ไกลในอดีต

4. คำนวณงบประมาณหน่วยความจำของ KV cache สำหรับโมเดล 70B ที่เปิดใช้ NSA ที่ context 128k โดย KV heads เท่ากับ 8, head dim เท่ากับ 128, ใช้ BF16 เปรียบเทียบกับ full attention และ MLA (ตัวเลขของ MLA ดูได้จาก Phase 10 · 14) ระบุความยาวลำดับ (sequence length) ที่ KV cache ของสาขา fine-grained ใน NSA มีขนาดเท่ากับ full attention

5. อ่าน Section 4 ของเปเปอร์ NSA (arXiv:2502.11089) และอธิบายในสามประโยคว่าทำไมคะแนน attention ของสาขาที่ถูกบีบอัดจึงถูกนำกลับมาใช้ในการเลือก top-k แทนที่จะคำนวณคะแนนสำหรับ routing แยกต่างหาก เชื่อมคำตอบกับการไหลของ gradient

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Compressed branch | "มุมมองภาพรวม" | attention บน key ที่เฉลี่ยรายบล็อก ซึ่งให้บริบทโดยรวมด้วย $O(N/l)$ key ต่อ query |
| Selected branch | "บล็อก top-k" | attention แบบละเอียดบน `k` บล็อกที่มีคะแนนจาก compressed branch สูงที่สุด |
| Sliding window | "บริบทท้องถิ่น" | attention บน `W` token ล่าสุด สำหรับรูปแบบระยะสั้น |
| Native trainability | "เทรนตอน pre-train ด้วย sparsity เปิดอยู่" | รูปแบบ sparsity ถูกเรียนรู้ระหว่าง pre-training ไม่ได้ถูกเพิ่มเข้ามาทีหลังตอน inference |
| Compression block size l | "ขนาดกลุ่มสำหรับมุมมองภาพรวม" | จำนวน token ที่ถูกรวมเป็นสรุปหนึ่งค่า โดยทั่วไปอยู่ที่ 32-64 |
| Top-k | "จำนวนบล็อกที่เก็บไว้" | จำนวนบล็อกที่ถูกบีบอัดซึ่งจะอ่าน token ที่ยังไม่ถูกบีบอัดของมัน โดยทั่วไปอยู่ที่ 16 |
| Sliding window W | "รัศมี attention ท้องถิ่น" | โดยทั่วไปอยู่ที่ 512 ถ้าสั้นกว่านั้นจะทำให้ความต่อเนื่องเฉพาะที่แย่ลง ถ้ายาวกว่าจะสิ้นเปลืองการคำนวณ |
| Branch gate | "วิธีผสมทั้งสาม" | เอาต์พุตของ MLP ต่อตำแหน่งที่กำหนดน้ำหนักการมีส่วนร่วมของทั้งสามสาขา |
| Hardware alignment | "sparsity ที่เหมาะกับ kernel" | รูปแบบ sparse ที่เลือกมาเพื่อให้ GPU kernel จริงทำความเร็วได้ตามทฤษฎี |
| DSA | "ตัวต่อยอดของ NSA" | Deepseek Sparse Attention สถาปัตยกรรมที่ตามหลัง NSA ในสายของ DeepSeek |

## อ่านเพิ่มเติม (Further Reading)

- [Yuan et al. — Native Sparse Attention: Hardware-Aligned and Natively Trainable Sparse Attention (arXiv:2502.11089, ACL 2025 Best Paper)](https://arxiv.org/abs/2502.11089) — เปเปอร์ต้นฉบับ
- [DeepSeek-V3 Technical Report (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — สายสถาปัตยกรรมที่ NSA มุ่งเป้า
- [Moonshot AI — MoBA: Mixture of Block Attention for Long-Context LLMs (arXiv:2502.13189)](https://arxiv.org/abs/2502.13189) — งานที่พัฒนาขนานกัน เป็น attention แบบ MoE บนบล็อก
- [Beltagy et al. — Longformer: The Long-Document Transformer (arXiv:2004.05150)](https://arxiv.org/abs/2004.05150) — จุดกำเนิดของ sliding window
- [Xiao et al. — StreamingLLM: Efficient Streaming Language Models with Attention Sinks (arXiv:2309.17453)](https://arxiv.org/abs/2309.17453) — baseline ด้าน sparsity ตอน inference ที่ NSA ปรับปรุงให้ดีขึ้น
- [Dao et al. — FlashAttention-2 (arXiv:2307.08691)](https://arxiv.org/abs/2307.08691) — baseline แบบ full attention ที่ kernel ของ NSA เอาชนะได้ที่ 64k
