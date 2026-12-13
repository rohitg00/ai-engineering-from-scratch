# Speculative Decoding และ EAGLE-3 (Speculative Decoding and EAGLE-3)

> Phase 7 · Lesson 16 พิสูจน์ทางคณิตศาสตร์ไว้แล้วว่า กฎ rejection ของ Leviathan รักษา distribution ของ verifier ไว้ได้อย่างแม่นยำ บทเรียนนี้มองในมุมของ training stack ของ speculative decoding ระดับ production ในปี 2026 EAGLE-3 เปลี่ยน draft model จากตัวประมาณราคาถูกให้เป็นเครือข่ายขนาดเล็กที่ออกแบบมาเฉพาะ และเทรนบน hidden state ของ verifier เอง จากนั้นเพิ่ม training-time test loop เพื่อให้ distribution ตอนเทรนและตอน inference ตรงกัน ผลลัพธ์คือ speedup แบบ end-to-end ที่ 3× ถึง 6.5× อัตราการยอมรับต่อ token สูงกว่า 0.9 บนงาน chat โดยไม่ต้องแลกกับ distribution ที่เพี้ยนไป ในปี 2026 inference stack ระดับ production ทุกตัวมีให้ใช้เป็นค่าเริ่มต้น

**Type:** Build
**Languages:** Python (stdlib), Rust
**Prerequisites:** Phase 7 · 16 (speculative decoding math), Phase 10 · 12 (inference optimization)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย theorem ของ Leviathan ได้ในหนึ่งประโยค และพิสูจน์ว่า speculative loop สร้างตัวอย่างที่มี distribution เดียวกับ verifier ทุกประการ
- ไล่ตามพัฒนาการสองปีตั้งแต่ spec-decoding แบบ vanilla (Leviathan 2023) ไปจนถึง EAGLE, EAGLE-2 และ EAGLE-3 พร้อมระบุข้อจำกัดที่แต่ละขั้นแก้ได้
- คำนวณ speedup ที่คาดหวังจากอัตราการยอมรับ `α` และอัตราส่วนต้นทุน draft ต่อ verifier `c` และเลือกความยาว draft ที่เหมาะสมที่สุด `N` สำหรับแต่ละกรณี
- เขียน speculative loop ฉบับเต็มตั้งแต่ศูนย์: draft, verify, reject-sample จาก residual, ย้อน KV cache กลับเมื่อถูก reject และส่ง bonus token เมื่อถูกยอมรับทั้งหมด

## ปัญหา (The Problem)

การ decode แบบ autoregressive บนโมเดล 70B ทำได้ประมาณ 35 token ต่อวินาทีบน H100 GPU ยังใช้งานไม่เต็มที่เลย ขีดจำกัดอยู่ที่ memory bandwidth: ทุก token ต้องโหลดน้ำหนัก 70B จาก HBM คำนวณหนึ่งขั้น แล้วได้ float ออกมาหนึ่งค่า หน่วยคำนวณส่วนใหญ่จึงว่างอยู่

Speculative decoding เปลี่ยนเรื่องนี้ให้เป็นปัญหา throughput ที่แก้ได้จริง draft ราคาถูกเสนอ token จำนวน `N` ตัวด้วย forward pass ขนาดเล็ก `N` ครั้ง จากนั้น verifier รันหนึ่งครั้งบน prefix พร้อม draft ทั้ง `N` ตัว หาก distribution ของ verifier ที่ตำแหน่ง `i` สอดคล้องกับ draft (ในความหมายเชิงสถิติที่เราจะนิยามให้ชัดเจน) ก็ยอมรับ ถ้าไม่ก็ reject แล้ว sample ค่าแก้ไขจาก residual distribution forward ของโมเดลใหญ่เพียงครั้งเดียวให้ token ที่ถูกยอมรับได้สูงสุด `N+1` ตัวแทนที่จะเป็นตัวเดียว

theorem ที่สำคัญคือของ Leviathan, Kalman, Matias (ICML 2023): output distribution เหมือนกับการ sample จาก verifier โดยตรงทุกประการ ไม่ใช่ใกล้เคียง แต่เหมือนกันเป๊ะ นี่คือเหตุผลทั้งหมดที่ speculative decoding ยอมรับได้ใน production — มันเป็นการปรับ latency ล้วน ๆ โดยไม่ต้องแลกกับคุณภาพ

สิ่งที่ Phase 7 · Lesson 16 ให้คุณคือคณิตศาสตร์ ส่วนบทเรียนนี้ให้ training stack draft ที่ดีให้ speedup มากกว่า draft ราคาถูกถึง 2× EAGLE, EAGLE-2 และ EAGLE-3 (Li et al., 2024–2025) เปลี่ยนแนวคิด "draft = โมเดลเดียวกันที่เล็กลง" ให้กลายเป็นวิศวกรรมที่เป็นระบบแม่นยำ inference server ระดับ production ในปี 2026 ใช้ EAGLE-3 เป็นค่าเริ่มต้น

## แนวคิด (The Concept)

### Invariant: Leviathan rejection sampling

ให้ `p(t)` เป็น distribution ของ draft สำหรับ token ถัดไปเมื่อกำหนด prefix และ `q(t)` เป็นของ verifier sample draft token `d ~ p` ยอมรับด้วยความน่าจะเป็น `min(1, q(d) / p(d))` เมื่อ reject ให้ sample จาก residual distribution `(q - p)_+ / ||(q - p)_+||_1` ตัวอย่างที่ได้จะมี distribution ตาม `q` ข้อนี้เป็นจริงไม่ว่า `p` จะแย่แค่ไหน — ยิ่งแย่ก็ยิ่ง reject บ่อย แต่ output ยังคงถูกต้องแม่นยำ

นำ `N` ของการเรียกเหล่านี้มาต่อกันโดยใช้ verifier forward pass เดียวบน `prefix + d_1 + ... + d_N` verifier ส่งคืน `q_1, q_2, ..., q_{N+1}` พร้อมกัน ไล่จากซ้ายไปขวา เมื่อเจอการ reject ครั้งแรกที่ตำแหน่ง `j` ให้ sample จาก `residual(q_j, p_j)` แล้วหยุด หากยอมรับทั้งหมด ให้ sample bonus token หนึ่งตัวจาก `q_{N+1}`

### อะไรกำหนด speedup

ให้ `α` เป็นอัตราการยอมรับที่คาดหวังต่อ draft token และ `c = cost(draft) / cost(verifier)` เป็นอัตราส่วนต้นทุน จำนวน token ที่ถูกยอมรับที่คาดหวังต่อ verifier forward หนึ่งครั้งคือ:

```math
\mathbb{E}[\text{accepted}] = \frac{1 - \alpha^{N+1}}{1 - \alpha}
```

เวลา wall time รวมที่คาดหวังต่อ token ที่ถูกยอมรับคือ `(N * c + 1) / E[accepted]` ลดค่านี้เทียบกับ `N` ก็จะได้จุดที่เหมาะสมที่สุด สำหรับ `α = 0.8, c = 0.05`: `N` ที่เหมาะสมอยู่ราว 5–7 และ speedup ได้ 3.2× สำหรับ `α = 0.95, c = 0.02`: `N` ที่เหมาะสมอยู่ราว 8–10 และ speedup เข้าใกล้ 5×

ตัวแปรที่มีผลมากที่สุดคือ `α` การเปลี่ยนจาก `α = 0.6` (draft แบบ vanilla) ไปเป็น `α = 0.9` (EAGLE-3) โดยคงค่า `N = 5` ไว้ จะเพิ่มจำนวน token ที่ถูกยอมรับที่คาดหวังต่อ verifier forward จาก 2.2 เป็น 4.1 ได้ throughput เพิ่มเกือบ 2× จาก verifier ตัวเดิม

### พัฒนาการสองปี

**Vanilla speculative (Leviathan, 2023)** draft model คือ LLM ขนาดเล็กกว่าที่เทรนแยกต่างหากจากตระกูลเดียวกัน เชื่อมต่อได้ง่าย `α ≈ 0.6` speedup ราว 2× ในกรณีที่ดีที่สุด

**EAGLE-1 (Li et al., 2024)** draft เป็น transformer ขนาดเล็ก — ปกติหนึ่งหรือสองชั้น — ที่รับ hidden state ชั้นสุดท้ายของ verifier เป็น input และทำนาย token ถัดไปโดยตรง เนื่องจาก draft เห็น feature representation ของ verifier distribution ของมันจึงใกล้เคียงกับ verifier มากขึ้น `α` เพิ่มเป็น 0.7–0.8

**EAGLE-2 (Li et al., 2024)** เพิ่ม dynamic draft tree: แทนที่จะเสนอ token เป็นลำดับเดียวจำนวน `N` ตัว ก็เสนอ tree ขนาดเล็กของตัวเลือก ให้คะแนนแต่ละตัวด้วย verifier ใน forward pass เดียว (tree attention) แล้วเดินตามเส้นทางที่ความน่าจะเป็นสูงสุด ความยาว draft จึงปรับได้ตามแต่ละขั้น `α` ต่อ token บนเส้นทางที่ถูกยอมรับเพิ่มขึ้นเกิน 0.85

**EAGLE-3 (Li et al., 2025, NeurIPS)** เปลี่ยนอีกสองอย่าง อย่างแรก ตัด feature-prediction loss ทิ้งทั้งหมด — EAGLE-1/2 เทรน draft ให้ตรงกับ hidden state ของ verifier ซึ่งจำกัดว่าข้อมูลที่เพิ่มขึ้นจะช่วยได้แค่ไหน EAGLE-3 เทรนบนการทำนาย token โดยตรง อย่างที่สอง training-time test (TTT): ระหว่างเทรน draft จะป้อนการทำนายก่อนหน้าของตัวเองกลับเป็น input หลายขั้น เหมือนที่ทำงานตอน inference วิธีนี้ทำให้ distribution ตอนเทรนและตอนทดสอบตรงกัน และหยุดการสะสมของข้อผิดพลาด speedup ที่วัดได้: สูงสุด 6.5× บน chat และ throughput ดีขึ้น 38% ที่ batch 64 ใน SGLang บน H100

### การย้อน KV cache (rollback)

การ verify ขยาย KV cache ของ verifier ออกไป `N` รายการใน pass เดียว หากเกิดการ reject ที่ตำแหน่ง `j` เนื้อหาใน cache หลังตำแหน่ง `j-1` จะผิด มีวิธีเขียนที่พบบ่อยสองแบบ: เขียนลง scratch buffer แล้ว commit เมื่อยอมรับ (vLLM, TensorRT-LLM) หรือเก็บ KV cache จริงไว้พร้อมความยาวเชิงตรรกะ แล้วตัดทอนเมื่อ reject ไม่ว่าแบบไหน ต้นทุนของ rollback คือไม่กี่ byte ต่อ layer ต่อ head ซึ่งน้อยมากเมื่อเทียบกับต้นทุนของ forward pass

สำหรับ tree search ของ EAGLE-2 verifier รัน attention ด้วย mask แบบ non-causal ที่เป็นไปตามโครงสร้างของ tree งานวิศวกรรมส่วนนี้ละเอียดจุกจิก แต่การคำนวณก็คือการเรียก flash-attention มาตรฐานพร้อม mask แบบกำหนดเอง

### สถาปัตยกรรม draft ในปี 2026

| กลยุทธ์ | ประเภท draft | `α` | Speedup | ต้นทุนการเทรน |
|----------|-----------|-----|---------|---------------|
| Vanilla | LLM ขนาดเล็กแยกต่างหาก | 0.55-0.70 | 1.8-2.3× | ไม่มี (ใช้โมเดลขนาดเล็กที่มีอยู่เดิม) |
| Medusa | LM head เพิ่มเติมบน verifier | 0.65-0.75 | 2-3× | ~1B SFT token |
| EAGLE-1 | transformer 1 ชั้นบน hidden state | 0.70-0.80 | 2.5-3× | ~60B token |
| EAGLE-2 | EAGLE-1 + dynamic draft tree | 0.80-0.88 | 3-4× | ~60B token |
| EAGLE-3 | Multi-layer feature fusion + TTT | 0.88-0.92 | 3.0-6.5× | ~60-200B token |
| Lookahead | ไม่มี draft (Jacobi iteration) | N/A | 1.3-1.6× | ไม่มี |

คอลัมน์ `α` คืออัตราการยอมรับต่อ token ตามเส้นทางที่ถูกยอมรับ บน chat benchmark โดยใช้ draft ที่เทรนบนข้อมูล chat ที่ตรงกัน ถือเป็นช่วงค่าบน Phase 10 · 25 อ้างค่า 0.82 สำหรับ EAGLE-3 จากการตั้งค่าอื่น และ Phase 17 · 05 วางแผน rollout ระดับ production ที่ 0.6 ถึง 0.8 บน chat ทั่วไป ให้วัด `α` บน traffic ของคุณเองก่อนเลือก `N`

ใน production ปี 2026: vLLM และ SGLang ใช้ EAGLE-3 เป็นค่าเริ่มต้นเมื่อมีให้ใช้ และใช้ EAGLE-2 ในกรณีอื่น TensorRT-LLM มีเส้นทาง Medusa ที่เร็วที่สุดสำหรับโมเดลสาธารณะของ Meta และ NVIDIA ส่วน llama.cpp มาพร้อม draft แบบ vanilla สำหรับการ deploy บน CPU

```figure
l5-spec-decode-eagle
```
## สร้างมัน (Build It)

ดู `code/main.py` นี่คือลูป speculative ของ Leviathan ฉบับเต็มที่รวมทุกชิ้นส่วนไว้ด้วยกัน ได้แก่ draft ทีละ N โทเคน, การ verify แบบขนานด้วย verifier, การปฏิเสธตามตำแหน่ง, การสุ่มจาก residual, bonus token, KV rollback และการตรวจสอบเชิงประจักษ์ว่า output distribution ตรงกับการสุ่มตัวอย่างโดยตรงจาก `q`

### ขั้นที่ 1: กฎการปฏิเสธ

```python
def accept(q_prob, p_prob, u):
    if p_prob <= 0:
        return True
    return u < min(1.0, q_prob / p_prob)
```

### ขั้นที่ 2: residual distribution

```python
def residual(q, p):
    raw = [max(0.0, qi - pi) for qi, pi in zip(q, p)]
    s = sum(raw)
    if s == 0:
        return list(q)
    return [r / s for r in raw]
```

### ขั้นที่ 3: หนึ่งขั้นตอน speculative แบบเต็ม

ฟังก์ชัน `spec_step` จะ draft `N` โทเคนจาก `p` จากนั้น verify ทั้งหมดในการประเมินแบบขนาน `q` ครั้งเดียว สำหรับแต่ละโทเคนที่ draft ไว้ จะใช้กฎการปฏิเสธ และเมื่อถูกปฏิเสธครั้งแรก จะสุ่มโทเคนแก้ไขจาก residual หากทุกโทเคนถูกยอมรับ จะปล่อย bonus token จาก `q_{N+1}`

### ขั้นที่ 4: การบันทึก KV rollback

simulator เก็บ logical `kv_length` ของแต่ละ worker เมื่อยอมรับ draft `k` ตัว จะ `kv_length += k` หากถูกปฏิเสธที่ตำแหน่ง `j` cache จะถูกเขียนเกิน `j` ไปแล้ว แต่ logical length จะถูกตั้งเป็น `prefix_length + j + 1` ซึ่งเกินโทเคนแก้ไขไปหนึ่งตำแหน่ง การอ่านหลังจากนั้นจะตัดให้เหลือเท่ากับ logical length

### ขั้นที่ 5: การตรวจสอบ Leviathan

รัน speculative step 50,000 ครั้ง นับ empirical distribution ของโทเคนที่ถูกยอมรับ แล้วเทียบกับตัวอย่างโดยตรง 50,000 ตัวจาก `q` ค่า chi-square ควรต่ำกว่าค่าวิกฤตมาก ทฤษฎีนี้ผ่านในทางปฏิบัติ

### ขั้นที่ 6: speedup เทียบกับ α

ไล่ค่าคุณภาพของ draft โดยทำให้ `p` คลาดเคลื่อนจาก `q` ด้วยแอมพลิจูดที่ต่างกัน วัด `α` จากนั้นพล็อตจำนวนโทเคนที่คาดหวังต่อการเรียก verifier หนึ่งครั้งเป็นฟังก์ชันของ `α` และ `N` โค้ดจะพิมพ์ตารางที่แสดงว่าคุณภาพ draft ระดับ EAGLE-3 (`α ≈ 0.9`) ทำให้ได้ 4–5 โทเคนต่อการเรียก verifier หนึ่งครั้งได้อย่างไร

## ใช้งานมัน (Use It)

การใช้งานระดับ production ด้วย `vllm serve` กับ EAGLE-3:

```bash
vllm serve meta-llama/Llama-3.3-70B-Instruct \
  --speculative-config '{
    "model": "yuhuili/EAGLE3-LLaMA3.3-Instruct-70B",
    "num_speculative_tokens": 5,
    "method": "eagle3"
  }'
```

SGLang ที่ใช้ EAGLE-3 ที่ batch 64 บน H100 ให้ throughput สูงกว่าการ decode แบบ vanilla ที่ batch 64 ราว 1.38 เท่า ตามที่ระบุในเปเปอร์ EAGLE-3

ควรใช้ speculative decoding เมื่อ:

- เวิร์กโหลดแชตแบบโต้ตอบที่ p50 latency สำคัญกว่า peak throughput
- การสร้างโค้ดและ output ที่มีโครงสร้าง (JSON, SQL) ซึ่ง `α` สูงกว่า 0.9 เพราะ target distribution คาดเดาได้มาก
- การสร้างข้อความยาว (หลายพันโทเคน) ซึ่ง speedup เฉลี่ยยังคงให้ผลต่อเนื่อง

ไม่ควรใช้เมื่อ:

- โมเดลขนาดเล็กมาก (< 3B) เพราะ draft ไม่ได้ถูกกว่า verifier มากนัก
- deployment บน CPU ที่ batch 1 ขนาดเล็กมาก เพราะ memory overhead ของ draft model อาจไม่คุ้ม
- การสุ่มตัวอย่างเชิงสร้างสรรค์ที่ temperature สูงมาก ซึ่ง `α` พังลง

## ส่งมอบมัน (Ship It)

บทเรียนนี้สร้าง `outputs/skill-eagle3-tuner.md` เมื่อได้เวิร์กโหลดการ inference (โมเดล, batch size, target latency, task profile) มันจะแนะนำกลยุทธ์ speculative decoding และพารามิเตอร์การปรับจูน (draft family, `N`, tree depth, การสลับตาม temperature)

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่าค่า chi-square ของการตรวจสอบ distribution ของ Leviathan ยังต่ำกว่าค่าวิกฤต 95% บน 50,000 ตัวอย่าง

2. ไล่ค่า `N` จาก 1 ถึง 10 โดยคง `α` ไว้ที่ 0.9 และ `c` ไว้ที่ 0.04 พล็อตจำนวนโทเคนที่คาดหวังต่อการเรียก verifier หนึ่งครั้ง และ wall time จริงต่อโทเคน หาค่า `N` ที่ทำให้ wall time ต่ำที่สุด และอธิบายรูปร่างของกราฟ

3. แก้โค้ดเพื่อจำลอง tree search แบบ EAGLE-2: ในแต่ละขั้น draft จะเสนอ tree ที่มีรูปร่าง `[2, 2, 2]` (candidate path แปดเส้น) verifier รันหนึ่งครั้ง และ path ที่ถูกยอมรับและมี probability สูงที่สุดจะชนะ คำนวณ `α` ต่อ leaf และจำนวนโทเคนทั้งหมดต่อการเรียก verifier หนึ่งครั้ง เทียบกับ linear-chain spec-decoding ที่ใช้ compute เท่ากัน

4. เขียน simulator สำหรับ batched KV rollback ของสองลำดับที่ทำงานพร้อมกัน ลำดับ A ถูกยอมรับ draft ทั้งหมด ลำดับ B ถูกปฏิเสธที่ตำแหน่ง 2 แสดงว่า `kv_length` ที่ถูกต้องถูกอัปเดตแยกตามลำดับ และไม่มีงานใดสูญเปล่า

5. อ่าน Section 4 (Training-Time Test) ของเปเปอร์ EAGLE-3 อธิบายในสองประโยคว่าทำไมการเทรน draft แบบธรรมดาที่ไม่มี TTT จึงเจอ exposure bias และทำไมการป้อน prediction ของ draft เองระหว่างการเทรนจึงแก้ปัญหานี้ได้ เชื่อมโยงกับงานวิจัย scheduled sampling ใน seq2seq

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| Leviathan rule | "min(1, q over p)" | การ accept/reject แบบ Bernoulli ด้วยความน่าจะเป็น `min(1, q(d)/p(d))` ซึ่งคง verifier distribution ไว้อย่างแม่นยำเมื่อสุ่มจาก residual ตอนถูกปฏิเสธ |
| Residual distribution | "(q minus p) plus, normalized" | `(q - p)_+` ที่ clamp ให้ไม่ต่ำกว่าศูนย์แล้ว renormalize ซึ่งเป็น distribution ที่ถูกต้องสำหรับการสุ่มเมื่อถูกปฏิเสธ |
| Acceptance rate α | "how often the draft is right" | ความน่าจะเป็นของการ Bernoulli success ต่อโทเคนที่คาดหวังภายใต้กฎการปฏิเสธ ใช้กำกับการคำนวณ speedup ทั้งหมด |
| EAGLE-1 | "hidden-state draft" | draft transformer ขนาดเล็กที่ใช้ hidden state ของ layer สุดท้ายของ verifier เป็นเงื่อนไข (Li et al., 2024) |
| EAGLE-2 | "dynamic draft tree" | EAGLE-1 บวกกับ tree ของ continuation ที่เป็นไปได้ ให้คะแนนด้วย tree attention ในการผ่าน verifier เพียงครั้งเดียว |
| EAGLE-3 | "training-time test" | ตัด feature-prediction loss ออก เทรนด้วยการทำนายโทเคนโดยตรง โดยป้อน output ของ draft เองระหว่างการเทรน |
| Training-time test (TTT) | "exposure bias fix" | รัน draft แบบ autoregressive ระหว่างการเทรน เพื่อให้ input distribution ตอนเทรนและตอนทดสอบตรงกัน ซึ่งเป็นแนวคิดเดียวกับ scheduled sampling โดยตรง |
| KV rollback | "undo rejected drafts" | การจัดการ bookkeeping ที่รีเซ็ต KV cache ของ verifier ให้กลับไปยังความยาว accepted-prefix หลังถูกปฏิเสธ |
| Bonus token | "the free one" | เมื่อ draft ทั้ง `N` ตัวถูกยอมรับ จะสุ่มโทเคนเพิ่มอีกหนึ่งตัวจาก `q_{N+1}` โดยไม่เสีย verifier cost เพิ่ม |
| Tree attention | "verify many candidates at once" | attention ที่ใช้ non-causal mask ซึ่งเคารพโครงสร้างของ draft tree คำนวณ `q_i` ของทุก node ใน tree ในการ forward pass เดียว |

## อ่านเพิ่มเติม (Further Reading)

- [Leviathan, Kalman, Matias — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192, ICML 2023)](https://arxiv.org/abs/2211.17192) — เปเปอร์พื้นฐานและทฤษฎีความเท่าเทียม
- [Chen et al. — Accelerating Large Language Model Decoding with Speculative Sampling (arXiv:2302.01318)](https://arxiv.org/abs/2302.01318) — การนำเสนอแบบอิสระพร้อมกันพร้อมบทพิสูจน์ที่ชัดเจน
- [Li et al. — EAGLE: Speculative Sampling Requires Rethinking Feature Uncertainty (arXiv:2401.15077)](https://arxiv.org/abs/2401.15077) — EAGLE-1, draft ที่ขึ้นกับ hidden state
- [Li et al. — EAGLE-2: Faster Inference of Language Models with Dynamic Draft Trees (arXiv:2406.16858)](https://arxiv.org/abs/2406.16858) — dynamic tree search
- [Li et al. — EAGLE-3: Scaling up Inference Acceleration via Training-Time Test (arXiv:2503.01840, NeurIPS 2025)](https://arxiv.org/abs/2503.01840) — ค่าเริ่มต้นสำหรับ production ในปี 2026
- [Cai et al. — Medusa: Multiple Decoding Heads (arXiv:2401.10774)](https://arxiv.org/abs/2401.10774) — แนวทางทางเลือกที่ไม่ใช้ draft model
- [vLLM Speculative Decoding documentation](https://docs.vllm.ai/en/latest/features/spec_decode.html) — เอกสารอ้างอิงมาตรฐานสำหรับ production ที่มีทุกกลยุทธ์พร้อมใช้งาน
