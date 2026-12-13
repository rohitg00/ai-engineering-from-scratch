# Multi-Token Prediction (MTP) ทำนายหลายโทเค็น

> LLM แบบ autoregressive ทุกตัวตั้งแต่ GPT-2 ถึง Llama 3 เทรนด้วย loss หนึ่งค่าต่อตำแหน่ง คือทำนาย token ถัดไป DeepSeek-V3 เพิ่ม loss ตัวที่สองต่อตำแหน่ง คือทำนาย token ที่ตามมาหลังจากนั้น พารามิเตอร์เพิ่มอีก 14B (บนโมเดล 671B) ถูกกลั่นกลับเข้าไปในโมเดลหลักผ่าน gradient flow และ MTP head ที่เทรนแล้วถูกนำกลับมาใช้ตอน inference เป็น drafter สำหรับ speculative decoding ที่มี acceptance เกิน 80% ได้ throughput ในการ generate เพิ่มขึ้น 1.8 เท่าโดยไม่ต้องเสียเพิ่ม บทเรียนนี้สร้าง sequential MTP module จาก technical report ของ DeepSeek คำนวณ loss และโครงสร้างพารามิเตอร์ของ shared head และอธิบายว่าทำไม MTP จึงรักษา causal chain ไว้ได้ ในขณะที่ parallel MTP ดั้งเดิมของ Gloeckle et al. ทำลายมันไป

**Type:** Build
**Languages:** Python (stdlib), Rust
**Prerequisites:** Phase 10 · 04 (pre-training a mini GPT), Phase 10 · 15 (speculative decoding)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ objective ของการเทรน MTP และหา joint loss ข้ามระดับการทำนาย (prediction depth)
- อธิบายความต่างระหว่าง parallel MTP head ของ Gloeckle et al. (2024) กับ sequential MTP module ของ DeepSeek-V3 และเหตุผลที่การออกแบบแบบ sequential รักษา causal chain ไว้
- คำนวณ overhead ด้านพารามิเตอร์และหน่วยความจำจากการเพิ่ม MTP module เข้าไปใน pre-training run
- เขียน MTP module หนึ่งตัวตั้งแต่ศูนย์: shared embedding, transformer block ต่อระดับ, projection และ shared output head

## ปัญหา (The Problem)

Next-token prediction คือ objective มาตรฐานในการเทรน LLM ทุก hidden state ถูกกำกับให้ทำนายเพียงสิ่งเดียว คือ token ที่อยู่ถัดไปทันที ซึ่งเป็นสัญญาณที่อ่อนมากอย่างน่าประหลาด ข้อมูลส่วนใหญ่ในลำดับข้อความขยายออกไปไกลกว่า token เดียว ไม่ว่าจะเป็นโครงสร้าง ความต่อเนื่อง ความถูกต้องของข้อเท็จจริง หรือลำดับของการคำนวณ โมเดลต้องเรียนรู้สิ่งเหล่านี้โดยสะสมสัญญาณ one-token จำนวนมากตลอดหลายล้านล้าน token

MTP ตั้งคำถามว่า ถ้า hidden state ทุกตัวถูกกำกับให้ทำนายหลาย token ในอนาคตพร้อมกันล่ะ Gloeckle et al. (Meta, 2024) แสดงให้เห็นว่าวิธีนี้ช่วยได้ การ implement ของพวกเขาวาง output head อิสระหลายตัวบน backbone โดยแต่ละตัวทำนาย offset ที่ต่างกัน ซึ่งทำงานแบบขนานและเรียบง่าย แต่ head เหล่านี้เห็น hidden state เดียวกันโดยไม่มีการปรับปรุงแบบลำดับชั้น และการทำนายก็ไม่ได้ต่อโซ่กันแบบ causal จึงนำไปใช้กับ speculative decoding ไม่ได้

DeepSeek-V3 (ธันวาคม 2024) ออกแบบ MTP ใหม่ให้เป็น sequential module ที่รักษา causal chain ไว้ในทุกระดับการทำนาย โมเดลทำนาย `t+1` จาก `h_i^(0)` จากนั้นทำนาย `t+2` จาก hidden state ใหม่ `h_i^(1)` ซึ่งรวม `h_i^(0)` เข้ากับ embedding ของ `E(t+1)` และทำแบบนี้ต่อไป แต่ละระดับเป็น transformer block ขนาดเล็กของตัวเอง shared embedding และ shared output head ช่วยให้ overhead ด้านพารามิเตอร์อยู่ในระดับที่พอประมาณ ในสเกลของ DeepSeek-V3 มีพารามิเตอร์เพิ่ม 14B ข้ามทุก MTP module บนน้ำหนักของโมเดลหลัก 671B overhead 2% นี้ให้ทั้งสัญญาณการเทรนที่หนาแน่นขึ้น และ draft สำหรับ speculative decoding ที่พร้อมใช้งานตอน inference

บทเรียนนี้สร้าง MTP module เดี่ยวหนึ่งตัวและ D-depth loss ตั้งแต่ศูนย์ คณิตศาสตร์ค่อนข้างเรียบง่าย ส่วน implementation มีประมาณ 150 บรรทัด

## แนวคิด (The Concept)

### สูตรของ sequential MTP

DeepSeek-V3 เพิ่ม `D` MTP module เข้าไปบนโมเดลหลัก โมเดลหลักทำนาย `t_{i+1}` แต่ละ module `k` (สำหรับ `k = 1..D`) ทำนาย token ที่อยู่ไกลออกไปอีก `k` ขั้น คือ `t_{i+k+1}` โดยรับ prefix ไปจนถึงตำแหน่ง `i`

Module `k` ประกอบด้วย:

- transformer block `T_k` ที่มี attention และ MLP ของตัวเอง
- projection matrix `M_k` ที่รวม hidden state จากระดับก่อนหน้ากับ embedding ของ ground-truth token ของระดับถัดไป
- shared embedding `E` (เหมือนของโมเดลหลัก)
- shared output head `Out` (เหมือนของโมเดลหลัก)

ตอนเทรน สำหรับ prefix ที่ไปถึงตำแหน่ง `i` hidden state ของแต่ละระดับคือ:

```math
\begin{aligned}
h_i^{(0)} &= \text{main model backbone at position } i \\
h_i^{(k)} &= T_k\Big( M_k \cdot \mathop{\mathrm{concat}}\big(\mathop{\mathrm{RMSNorm}}(h_i^{(k-1)}), \mathop{\mathrm{RMSNorm}}(E(t_{i+k}))\big) \Big) \quad \text{for } k \ge 1
\end{aligned}
```

การทำนายของแต่ละระดับคือ:

```math
\text{logits}_{i+k+1} = \mathop{\mathrm{Out}}(h_i^{(k)}) \quad \text{for } k = 1, \ldots, D
```

loss ของแต่ละระดับคือ cross-entropy เทียบกับ ground-truth `t_{i+k+1}`:

```math
L_k = \mathop{\mathrm{CE}}(\text{logits}_{i+k+1}, t_{i+k+1})
```

joint loss ข้ามทุกระดับคือ:

```math
L_{\text{MTP}} = \frac{\lambda}{D} \sum_{k=1}^{D} L_k
```

`lambda` คือ weighting factor ขนาดเล็ก DeepSeek-V3 ใช้ 0.3 ใน 10% แรกของการเทรน และ 0.1 หลังจากนั้น ส่วน training loss รวมคือ `L_main + L_MTP`

### ทำไมต้องเป็น sequential ไม่ใช่ parallel

parallel MTP ดั้งเดิมของ Gloeckle มี output head D ตัว โดยแต่ละตัวถูกใช้กับ `h_i^(0)` โดยตรง แต่ละ head ทำนาย `t_{i+k}` จาก hidden state เดียวกันของ backbone วิธีนี้เทรนได้ดี แต่การทำนายไม่ได้ถูกกำหนดเงื่อนไขซึ่งกันและกัน คุณใช้ output ของ `head_1` มาช่วย `head_2` ไม่ได้ เพราะ head ทำงานพร้อมกันหมด

การออกแบบ sequential ของ DeepSeek-V3 สร้าง `h_i^(k)` จาก `h_i^(k-1)` บวกกับ embedding ของ token ถัดไปที่เป็นของจริง `E(t_{i+k})` วิธีนี้รักษา causal chain ไว้: เพื่อทำนาย `t_{i+k+1}` module ที่ระดับ `k` จะเห็นสิ่งที่อยู่ที่ `t_{i+k}` โครงสร้างนี้เหมือนกับวิธีที่ autoregressive decoder ใช้ output ของตัวเองเป็น input ทำให้ MTP module ใช้เป็น drafter สำหรับ speculative decoding ได้โดยตรง

ตอน inference: ป้อน `h_i^(k-1)` และ `t_{i+k}` ที่ draft ไว้แล้วเข้า module `k` จะได้การทำนายสำหรับ `t_{i+k+1}` จากนั้นทำซ้ำ นี่คือ draft แบบ EAGLE อย่างแท้จริง โดยใช้ MTP module ที่เทรนแล้วเป็น draft network DeepSeek-V3 รายงาน acceptance เกิน 80% ใน MTP module แรก และ speedup ประมาณ 1.8 เท่า

### การนับพารามิเตอร์

สำหรับโมเดลที่มี hidden size `h` และ vocabulary ขนาด `V`:

- โมเดลหลัก: หลายพันล้านพารามิเตอร์ บวกกับ output head ขนาด `V * h` หนึ่งตัว
- shared output head: ใช้ head ของโมเดลหลักซ้ำ ไม่มีพารามิเตอร์เพิ่ม
- shared embedding: ใช้ embedding ของโมเดลหลักซ้ำ ไม่มีพารามิเตอร์เพิ่ม
- MTP module ต่อตัว:
  - projection `M_k`: `(2h) * h = 2h^2`
  - transformer block `T_k`: attention (`4h^2` สำหรับ MHA) บวก MLP (โดยทั่วไป `8h^2` สำหรับ SwiGLU ที่ ratio 8/3) ประมาณ `12h^2` ต่อ block

พารามิเตอร์เพิ่มรวมต่อ module คือ `~14h^2` สำหรับ `h = 7168` ของ DeepSeek-V3 ที่ D = 1 module มีพารามิเตอร์ตามทฤษฎี `~14 * 7168^2 = ~720M` DeepSeek-V3 รายงานตัวเลข 14B ส่วนต่างส่วนใหญ่เกิดจาก expert layer ใน MTP module ก็เป็น MoE ด้วย

### ผลตอบแทนจาก speculative decoding

ระหว่าง pre-training MTP module ทำให้การเทรนช้าลงประมาณ 10% (มี forward compute เพิ่มและมี loss เพิ่ม) ผลตอบแทนมีสองทาง:

1. สัญญาณการเทรนที่หนาแน่นขึ้น hidden state แต่ละตัวได้รับเป้าหมายกำกับ D+1 ค่า ผลที่วัดได้บน MMLU, GSM8K, MATH และ HumanEval คือการปรับปรุงที่สม่ำเสมอระดับไม่กี่เปอร์เซ็นต์ในการทดลอง ablation ของ DeepSeek-V3

2. draft สำหรับ speculative decoding ที่ไม่มีค่าใช้จ่ายตอน inference MTP module ถูกเทรนมาแล้วให้ทำนาย token ถัดไปไม่กี่ตัว เมื่อนำกลับมาใช้เป็น draft network จะให้อัตรา acceptance เกิน 80% ที่ระดับนี้ การใช้ N=3 หรือ N=5 spec decoding ให้ throughput 1.8 เท่า ต้นทุน 10% ตอนเทรนคุ้มค่าตั้งแต่การรัน inference ครั้งแรก

### ความสัมพันธ์กับ EAGLE

EAGLE เทรน draft model ขนาดเล็กแยกต่างหากหลังจาก pre-training ส่วน MTP ฝัง draft ไว้ในช่วง pre-training ทั้งสองแนวทางให้ accept rate ใกล้เคียงกัน แต่ผ่าน pipeline ที่ต่างกัน

| มิติ | EAGLE-3 | MTP (DeepSeek-V3) |
|-----------|---------|------------------|
| เทรนเมื่อไหร่ | หลัง pre-training | ระหว่าง pre-training |
| เข้ากันได้กับน้ำหนักที่มีอยู่แล้ว | ได้ | ไม่ได้ (ต้องเทรนใหม่) |
| พารามิเตอร์ของ draft | transformer layer 1-2 ชั้น | transformer block 1 ตัว บวก projection |
| Acceptance rate | 0.88-0.92 | 0.80+ ที่ depth 1 |
| ประโยชน์นอกเหนือจากความเร็ว | Speculative decoding เท่านั้น | สัญญาณการเทรนที่หนาแน่นขึ้น บวกความเร็ว |

```figure
multi-token-predict
```

## ลงมือสร้าง (Build It)

`code/main.py` สร้าง MTP module หนึ่งตัวแบบ end to end: shared embedding, projection, transformer block และ shared output head จากนั้นคำนวณ cross-entropy loss ของแต่ละระดับบนลำดับข้อมูลสังเคราะห์สั้นๆ และพิมพ์จำนวนพารามิเตอร์แยกตามส่วนประกอบ ใช้ vocabulary ของเล่นขนาด 32 token เพื่อให้ตัวเลขอ่านง่าย

### ขั้นที่ 1: ตาราง shared embedding

ใช้ตาราง `vocab_size x hidden` ตารางเดียวร่วมกันทั้งโมเดลหลักและทุก MTP module ในทุกระดับ ไม่ใช่สำเนาที่สอง แต่เป็น tensor เดียวกันจริงๆ

### ขั้นที่ 2: การรวมข้อมูลในแต่ละระดับ

```python
def combine(prev_hidden, next_token_embed, M_k):
    # concat along feature dim, then project down to hidden
    concat = rms_norm(prev_hidden) + rms_norm(next_token_embed)  # vector addition stand-in
    projected = matvec(M_k, concat)
    return projected
```

DeepSeek-V3 จริงจะต่อ vector ที่ผ่าน RMSNorm แล้วสองตัวเข้าด้วยกันเป็น `[2h]` และฉายด้วย matrix `h x 2h` ส่วน toy ใช้การบวก vector เพื่อให้โค้ดสั้นและใช้เฉพาะ stdlib

### ขั้นที่ 3: transformer block ที่ระดับ k

ประกอบด้วย self-attention และ MLP ใน toy ใช้ linear attention block หนึ่งชั้นและ SwiGLU MLP เพื่อให้เห็นโครงสร้างชัดเจนโดยไม่ต้องใช้ numpy

### ขั้นที่ 4: shared output head

ใช้ output projection ของโมเดลหลักซ้ำ ได้ logits เหนือ vocabulary

### ขั้นที่ 5: loss ของแต่ละระดับ

คำนวณ cross-entropy ของ softmax(logits) เทียบกับ ground-truth token ที่ offset `k+1` แล้วรวมข้ามทุกระดับด้วย scaling factor `lambda / D`

### ขั้นที่ 6: การนับพารามิเตอร์

พิมพ์จำนวนพารามิเตอร์รวม จำนวนของส่วนที่ใช้ร่วมกัน (embedding, head) และจำนวนพารามิเตอร์เพิ่มต่อ module แสดงอัตราส่วนของพารามิเตอร์ MTP ที่เพิ่มเข้ามาเทียบกับขนาดของโมเดลหลัก

## การนำไปใช้ (Use It)

MTP ถูกรวมเข้าใน DeepSeek-V3 (ธันวาคม 2024) และซีรีส์ DeepSeek-R1 ตอน inference:

- serving stack ของ DeepSeek เองใช้ MTP module เป็น speculative decoder ได้ทันทีโดยไม่ต้องตั้งค่าเพิ่ม
- vLLM และ SGLang มี integration path สำหรับ MTP ของ DeepSeek-V3 ณ เดือนเมษายน 2026
- tutorial ของ AMD ROCm SGLang แสดงการตั้งค่า MTP speculative decoding โดยเฉพาะ พร้อม speedup 1.8 เท่าที่วัดได้บน checkpoint V3

เมื่อควรใช้ MTP ใน pre-training run ใหม่:

- คุณควบคุม pre-training pipeline ทั้งหมดได้และต้องการสัญญาณการเทรนที่หนาแน่นขึ้น
- คุณรู้ว่าจะ serve โมเดลในสเกลใหญ่และต้องการ speculative decoding โดยไม่เสียค่าใช้จ่ายเพิ่ม
- hidden size ของคุณอย่างน้อย 4096 ในสเกล 1B overhead จะสร้างความเสียหายมากกว่าประโยชน์ที่ได้

เมื่อไม่ควรใช้:

- การ fine-tune โมเดล dense ที่ pre-train มาแล้ว เพราะ MTP module ไม่ได้ถูกเทรน
- โมเดลงานวิจัยที่ต้องการ baseline ที่สะอาดไว้เปรียบเทียบ เพราะ MTP เปลี่ยนสถาปัตยกรรม
## ส่งมอบผลลัพธ์ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-mtp-planner.md` โดยรับ specification การรัน pre-training (ขนาดโมเดล, ข้อมูล, compute) แล้วคืนแผนสำหรับการรวม MTP ได้แก่ จำนวน depth D, ตาราง `lambda` schedule, memory overhead และการเชื่อมต่อ speculative decoding ตอน inference

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แสดงว่า loss ของแต่ละ depth ลดลงแบบ monotonic เมื่อ synthetic signal แข็งแรงขึ้น แก้ synthetic ให้ใช้ fixed pattern แล้วตรวจสอบว่าทั้ง loss ของ depth-1 และ depth-2 converge

2. คำนวณ parameter overhead ของโมเดล dense 70B (hidden 8192, 80 เลเยอร์) ที่มีโมดูล MTP D=1 เทียบกับ overhead 14B ที่ DeepSeek-V3 รายงาน อธิบายว่าทำไมตัวเลขของ DeepSeek จึงสูงกว่า: บล็อก transformer ของ MTP สืบทอดโครงสร้าง MoE เดียวกัน ทำให้จำนวน parameter ต่อโมดูลพองขึ้น

3. เขียน D=2 ในโมเดลทดลอง (toy): เพิ่มโมดูล MTP ตัวที่สองที่รับ $h^{(1)}$ และทำนาย `t_{i+3}` ตรวจสอบว่า joint loss และการนับ parameter ตรงกับสมการ 19-21 ใน paper ของ DeepSeek

4. เปลี่ยนโมเดลทดลองไปใช้ parallel MTP (สไตล์ Gloeckle): เพิ่ม output head D ตัวบน hidden state หลัก โดยแต่ละตัวทำนาย offset ต่างกัน วัด loss ของแต่ละ depth เทียบกับเวอร์ชัน sequential บน synthetic signal เดียวกัน เวอร์ชัน sequential ควรให้ loss ของ depth-k ต่ำกว่าเมื่อ k > 1 เพราะมันขึ้นกับการทำนายระดับกลาง

5. ใช้โมดูล MTP ที่เทรนแล้วเป็น draft แบบ EAGLE: เรียกโมดูล k เพื่อเสนอ `t_{i+k+1}` ตอน inference วัด acceptance rate ของ draft token เหล่านี้เทียบกับการทำนายของโมเดลหลักบน held-out sequence ถ้าได้ 50% ขึ้นไปในโมเดลทดลอง แสดงว่าคุณทำซ้ำคุณสมบัติเชิง empirical ของ MTP-as-draft ได้แล้ว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| MTP module | "บล็อก loss เสริม" | บล็อก transformer ขนาดเล็กพร้อม projection ที่ทำนาย token ที่อยู่ข้างหน้า `k` ตำแหน่งจากโมเดลหลัก |
| Prediction depth | "ใช้ offset ไหน" | จำนวนเต็ม `k` ที่ทำให้โมดูล `k` ทำนาย `t_{i+k+1}` จาก prefix ถึงตำแหน่ง `i` (โมเดลหลักคือ depth 0 และทำนาย `t_{i+1}`) |
| Parallel MTP | "สไตล์ Gloeckle" | head อิสระ D ตัวบน hidden state ของ backbone เดียวกัน ไม่มี conditional chain |
| Sequential MTP | "สไตล์ DeepSeek-V3" | แต่ละโมดูลขึ้นกับ hidden state ของ depth ก่อนหน้า บวกกับ embedding ของ token ถัดไป ทำให้คงห่วงโซ่ causal ไว้ |
| Shared output head | "นำ head หลักมาใช้ซ้ำ" | โมดูล MTP เรียกใช้ LM head ของโมเดลหลัก ไม่ใช่ output projection แยกต่างหาก |
| Shared embedding | "นำตารางหลักมาใช้ซ้ำ" | ใช้ตาราง vocabulary embedding เดียวกันทุกที่ ไม่มีพารามิเตอร์ซ้ำซ้อน |
| Projection matrix $M_k$ | "รวม hidden + token ถัดไป" | เลเยอร์ linear `h x 2h` ที่รวม hidden state ก่อนหน้ากับ embedding ของ target token เข้าเป็น input ของ depth ถัดไป |
| Joint loss $L_{\text{MTP}}$ | "loss เสริมเฉลี่ย" | ค่าเฉลี่ยเลขคณิตของ cross-entropy loss ของแต่ละ depth คูณด้วย `lambda` |
| Acceptance rate at depth 1 | "MTP draft ถูกบ่อยแค่ไหน" | อัตราที่ top-1 prediction ของโมดูล MTP ที่ D=1 ตรงกับ top-1 prediction ของโมเดลหลัก; อยู่ที่ 80% ขึ้นไปใน DeepSeek-V3 |
| Lambda weighting | "ความสำคัญของ loss เสริม" | ตัวคูณปรับสเกลต่อ depth; เริ่มต้นการเทรนที่ 0.3 และลดเหลือ 0.1 ในช่วงหลังของ DeepSeek-V3 |

## อ่านเพิ่มเติม (Further Reading)

- [DeepSeek-AI — DeepSeek-V3 Technical Report (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — คำอธิบาย sequential MTP ฉบับเต็ม (Section 2.2) รวมถึงสมการ joint loss และความเร็วที่เพิ่มขึ้น 1.8 เท่าตอน inference
- [Gloeckle et al. — Better & Faster Large Language Models via Multi-token Prediction (arXiv:2404.19737)](https://arxiv.org/abs/2404.19737) — baseline ของ parallel MTP ที่การออกแบบของ DeepSeek พัฒนาต่อยอด
- [DeepSeek-V3 model card on Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-V3) — รวม 685B (671B หลัก + 14B MTP), หมายเหตุการ deploy
- [Leviathan et al. — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192)](https://arxiv.org/abs/2211.17192) — กรอบงาน speculative decoding ที่ MTP เข้ามาเสริม
- [Li et al. — EAGLE-3 (arXiv:2503.01840)](https://arxiv.org/abs/2503.01840) — สถาปัตยกรรม draft ของ EAGLE ปี 2025 ซึ่งเป็นคู่แข่งที่ MTP ต้องแข่งขันด้วย
