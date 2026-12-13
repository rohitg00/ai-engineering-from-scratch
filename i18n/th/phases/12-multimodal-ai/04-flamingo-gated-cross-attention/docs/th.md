# Flamingo และ Gated Cross-Attention สำหรับ Few-Shot VLM (Flamingo and Gated Cross-Attention for Few-Shot VLMs)

> Flamingo ของ DeepMind (2022) ทำสองอย่างที่ก่อนหน้านั้นยังไม่มีใครทำ อย่างแรก มันแสดงให้เห็นว่าโมเดลเดียวสามารถประมวลผลลำดับของ image, video และ text ที่สลับกันไปมาได้ตามอำเภอใจ อย่างที่สอง มันแสดงให้เห็นว่า VLM เรียนรู้แบบ in-context ได้ คุณใส่ few-shot prompt ที่มีตัวอย่าง (image, caption) สามคู่ แล้วโมเดลก็ใส่ caption ให้ image ใหม่ได้โดยไม่ต้องทำ gradient step ใด ๆ กลไกคือ gated cross-attention layer ที่แทรกอยู่ระหว่าง layer เดิมของ frozen LLM โดยมี tanh gate ที่เรียนรู้ได้ ซึ่งเริ่มต้นที่ศูนย์ ทำให้ความสามารถด้านข้อความของ LLM ยังคงอยู่ตอน initialization บทเรียนนี้จะไล่ดูสถาปัตยกรรม Perceiver resampler และ gated cross-attention ของ Flamingo ซึ่งเป็นต้นตระกูลของ interleaved input ของ Gemini และ visual token ของ Idefics2

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, gated cross-attention + Perceiver resampler demo)
**Prerequisites:** Phase 12 · 03 (BLIP-2 Q-Former)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่า gated cross-attention รักษาความสามารถด้านข้อความของ frozen LLM ตอน initialization ได้อย่างไร ผ่าน tanh(gate) = 0
- ไล่ขั้นตอนของ Perceiver resampler: patch ของ image จำนวน N ตัว → latent query คงที่ K ตัว ผ่าน cross-attention
- อธิบายว่า Flamingo จัดการ sequence ของ image-text ที่สลับกันอย่างไร โดยใช้ causal masking ที่คำนึงถึงตำแหน่งของ image
- สร้างโครงสร้าง few-shot multimodal prompt ขึ้นมาใหม่ได้ (ตัวอย่าง image-caption สามคู่ แล้วตามด้วย query image)

## ปัญหา (The Problem)

BLIP-2 ป้อน visual token 32 ตัวเข้าไปที่ input layer ของ frozen LLM วิธีนี้ใช้ได้ดีกับ image หนึ่งรูปต่อ prompt แต่ถ้าคุณอยากป้อน *หลาย* image ที่สลับกับข้อความ เช่น "นี่คือ image A ให้ใส่ caption; นี่คือ image B ให้ใส่ caption; ทีนี้คือ image C ให้ใส่ caption" self-attention ของ LLM จะต้องจัดการทั้ง image token และ text token ใน stream เดียว และคำถามว่าตำแหน่งไหนมองเห็น image ไหนได้บ้างก็จะยุ่งยากมาก

คำตอบของ Flamingo คือ ไม่เปลี่ยน input stream ของ LLM เลย ให้แทรก cross-attention layer เพิ่มระหว่าง LLM block ที่มีอยู่แล้วแทน text token ยังคงไหลผ่าน causal self-attention ของ LLM ตามเดิม และทุก ๆ ไม่กี่ LLM block text token จะ cross-attend ไปยัง image feature ผ่าน gated layer ใหม่ด้วย gate (เริ่มที่ศูนย์) ทำให้ตอนก้าวแรกของการเทรน layer ใหม่ไม่ทำอะไรเลย โมเดลจึงทำงานเหมือน LLM ที่ผ่านการเทรนมาแล้วทุกประการ เมื่อการเทรนดำเนินไป gate จะเปิดขึ้นและข้อมูลภาพจะเริ่มไหลเข้ามา

คำถามที่สองที่ Flamingo ตอบคือ จะจัดการจำนวน image ที่ไม่แน่นอนต่อ prompt (0, 1 หรือหลายรูป) อย่างไร คำตอบคือ Perceiver resampler ซึ่งเป็น cross-attention module ขนาดเล็กที่รับ patch จำนวนเท่าใดก็ได้ แล้วให้ latent token ภาพจำนวนคงที่ออกมาต่อ image หนึ่งรูป จำนวนรวมจะโตขึ้นตามจำนวน image แต่ text token แต่ละตัวอ่าน latent ของ image เพียงรูปเดียว ดังนั้นสิ่งที่ text token ตัวใดตัวหนึ่งเห็นใน cross-attention จะมีรูปร่างเหมือนกันเสมอ ไม่ว่า prompt จะมี image กี่รูป

## แนวคิด (The Concept)

### frozen LLM

Flamingo เริ่มจาก Chinchilla 70B LLM ที่ถูก freeze ไว้ น้ำหนัก 70B ทั้งหมดไม่ถูกแตะต้อง text self-attention และ FFN เดิมทำงานตามปกติ

### Perceiver resampler

สำหรับแต่ละ image ใน prompt ViT จะให้ patch token ออกมา $N$ ตัว Perceiver resampler มี latent ที่เรียนรู้ได้แบบคงที่ $K$ ตัว (Flamingo ใช้ $K=64$ ตัว) แต่ละ resampler block มีสองขั้นย่อย:

1. Cross-attention: latent $K$ ตัวมอง patch token $N$ ตัว (Q มาจาก latent, K/V มาจาก patch)
2. Self-attention + FFN ภายในกลุ่ม latent

หลังผ่าน resampler block 6 ชั้น output จะเป็น visual token $K=64$ ตัวที่มีมิติ 1024 ไม่ว่า ViT จะให้ patch ออกมากี่ตัวก็ตาม image ขนาด 224x224 (196 patch) และ image ขนาด 480x480 (900 patch) จะออกมาเป็น resampler token 64 ตัวเท่ากัน

สำหรับ video resampler จะถูกใช้ในมิติเวลา: patch ของแต่ละเฟรมจะให้ latent 64 ตัว และ temporal positional encoding ช่วยให้โมเดลแยกความต่างระหว่าง $t=0$ กับ $t=N$ ได้ video ทั้งคลิปจะกลายเป็น visual token $T \cdot 64$ ตัว

### Gated cross-attention

ระหว่าง LLM layer ของ frozen LLM ทุก $M$ layer (Flamingo ใช้ $M=4$) ให้แทรก gated cross-attention block ใหม่เข้าไป:

```
x_after_llm_block = llm_block(x_before)
cross = cross_attn(x_after, resampler_output)
gated = tanh(alpha) * cross + x_after
x_before_next_block = gated
```

- `alpha` คือ scalar ที่เรียนรู้ได้ เริ่มต้นที่ศูนย์
- `tanh(0) = 0` ดังนั้นตอน init กิ่ง gated นี้จะให้ค่าศูนย์
- เมื่อ `alpha` ขยับออกจากศูนย์ ผลของ cross-attention จะเพิ่มขึ้นอย่างนุ่มนวล
- residual connection ทำให้แม้ gate จะเปิดเต็มที่ ก็ไม่ได้เขียนทับ text representation ของ LLM เพียงแค่บวกข้อมูลภาพเพิ่มเข้าไปข้างบน

นี่คือการออกแบบที่สำคัญที่สุดของ Flamingo: การปรับเงื่อนไขด้วยภาพเป็นแบบบวกเพิ่ม มี gate และมีค่าเป็นศูนย์ตอน initialization Flamingo ที่ step 0 ก็คือ Chinchilla 70B ที่สมบูรณ์แบบสำหรับ input ที่เป็นข้อความล้วน

### Masked cross-attention สำหรับ input ที่สลับกัน

ใน prompt อย่าง "<image A> caption A <image B> caption B <image C> ?" text token แต่ละตัวควรมองเห็นเฉพาะ image ที่อยู่ก่อนหน้าตัวมันใน sequence เท่านั้น cross-attention mask บังคับว่า text token ที่ตำแหน่ง `t` จะ attend เฉพาะ resampler token ของ image `i_t` โดยที่ `i_t` คือ image ล่าสุดที่อยู่ก่อนตำแหน่ง `t` และ token จาก image อื่นทั้งหมดจะถูก mask ออก "เห็นแค่ image ล่าสุดที่อยู่ก่อนหน้า" หรือ "เห็น image ก่อนหน้าทั้งหมด" ต่างก็เป็นทางเลือกที่ใช้ได้ Flamingo เลือกแบบแรก

### Few-shot in-context learning

prompt ของ Flamingo หน้าตาประมาณนี้:

```
<image1> A photo of a cat. <image2> A photo of a dog. <image3> A photo of a
```

โมเดลจะเห็นรูปแบบของการเติมคำตอบ แล้วให้ output เป็น "bird" (หรืออะไรก็ตามที่ image3 แสดง) โดยไม่มี gradient step ความสามารถ in-context learning ของ frozen LLM ถูกส่งผ่าน gated cross-attention ไปได้ทั้งหมด นี่คือจุดเด่นของงานวิจัยและเป็นเหตุผลว่าทำไมมันสำคัญ

### ข้อมูลสำหรับการเทรน

Flamingo เทรนจากชุดข้อมูลสามชุด:

1. MultiModal MassiveWeb (M3W): หน้าเว็บ 43M หน้าที่มี image และข้อความสลับกัน โดยสร้างลำดับการอ่านขึ้นมาใหม่
2. Image-Text Pairs: ALIGN (1.8B คู่) รวมกับ LTIP (312M คู่) รวมแล้วประมาณ 2.1B คู่
3. Video-Text Pairs (VTP): คลิป video สั้น 27M คลิป

OBELICS (2023) เป็นการสร้างคลังเว็บแบบ interleaved ขึ้นมาใหม่แบบเปิด ซึ่ง Idefics, Idefics2 และโมเดล "Flamingo-like" แบบเปิดส่วนใหญ่ใช้เทรน

### OpenFlamingo และ Otter

OpenFlamingo (2023) คือการสร้างขึ้นใหม่แบบเปิด สถาปัตยกรรมเหมือนกันทุกอย่าง (Perceiver resampler + gated cross-attention บน frozen LLaMA หรือ MPT) มี checkpoint ขนาด 3B, 4B, 9B คุณภาพตามหลัง Flamingo เพราะ base LLM เล็กกว่าและข้อมูลน้อยกว่า

Otter (2023) สร้างต่อจาก OpenFlamingo โดยทำ instruction tuning บน MIMIC-IT (ชุดข้อมูล multimodal instruction) ซึ่งแสดงให้เห็นว่า gated cross-attention ใช้ได้ดีกับการทำตาม instruction ด้วย

### ลูกหลานของ Flamingo

- Idefics / Idefics2 / Idefics3: สายตระกูล gated cross-attention ของ Hugging Face ที่ค่อย ๆ เรียบง่ายขึ้นเรื่อย ๆ (Idefics2 ตัด resampler ออก แล้วใช้ patch token โดยตรงพร้อม adaptive pooling แทน)
- การเปลี่ยนจาก Flamingo ไปสู่ Chameleon: ภายในปี 2024 หลายทีมย้ายไปใช้ early-fusion (บทเรียน 12.11) แต่ gated cross-attention แบบ Flamingo ยังคงใช้ในระบบโปรดักชันที่จำเป็นต้อง freeze backbone
- interleaved input ของ Gemini: ในเชิงแนวคิดสืบทอดความยืดหยุ่นของรูปแบบ interleaved จาก Flamingo แม้กลไกที่แน่นอนจะเป็นความลับทางการค้า

### เปรียบเทียบกับ BLIP-2

| | BLIP-2 | Flamingo |
|---|---|---|
| สะพานเชื่อมภาพ | Q-Former ครั้งเดียวที่ input | Gated cross-attention ทุก M layer |
| Visual token | 32 ต่อ image | 64 ต่อ image ต่อ cross-attn layer |
| frozen LLM | ใช่ | ใช่ |
| few-shot in-context | อ่อน | แข็งแรง — จุดเด่นของงานวิจัย |
| input แบบ interleaved | ไม่รองรับโดยธรรมชาติ | รองรับ เป็นเป้าหมายการออกแบบ |
| ข้อมูลสำหรับการเทรน | 130M คู่ | ~2.1B คู่ + 27M คลิป video + 43M หน้า interleaved |
| จำนวนพารามิเตอร์ | 188M ที่เทรน | ~10B ที่เทรน (cross-attn layer) |
| การคำนวณ | หลายวันบน A100 จำนวน 8 ตัว | หลายสัปดาห์บน TPUv4 หลายพันตัว |

เลือก BLIP-2 สำหรับ single-image VQA ที่งบจำกัด เลือก Flamingo/Idefics2 สำหรับการให้เหตุผลกับ interleaved, few-shot หรือหลาย image

```figure
cross-attention-fusion
```

## ลงมือใช้ (Use It)

`code/main.py` สาธิต:

1. Perceiver resampler บน fake patch token จำนวน 36 ตัว พร้อม latent ที่เรียนรู้ได้ 8 ตัว (cross-attention เขียนด้วย Python ล้วน)
2. ขั้น gated cross-attention โดยที่ `alpha = 0` → output เท่ากับ input (LLM ไม่เปลี่ยน) จากนั้น `alpha = 2.0` → ผลของภาพถูกผสมเข้ามา
3. ตัวสร้าง interleaved mask ที่ให้ attention mask แบบ 2 มิติสำหรับ sequence "(image 1) (text 1) (image 2) (text 2)"

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-gated-bridge-diagnostic.md` จาก config ของ VLM แบบเปิด (มี resampler หรือไม่ ความถี่ของ cross-attn กลไก gate เป็นแบบไหน) โดยระบุองค์ประกอบของสายตระกูล Flamingo และอธิบายกลยุทธ์การ freeze ใช้ดีบักได้ว่าทำไม fine-tune ถึงทำให้ประสิทธิภาพด้านข้อความแย่ลง (คำตอบ: gate เปิดกว้างเกินไปเร็วเกินไป)

## แบบฝึกหัด (Exercises)

1. คำนวณจำนวนพารามิเตอร์ด้านภาพของ Flamingo-9B: LLM 9B + cross-attention layer ที่ใช้ gated 1.4B + resampler 64M พารามิเตอร์ที่ถูกเทรนคิดเป็นสัดส่วนเท่าไรของพารามิเตอร์ทั้งหมด

2. เขียน gated residual `y = tanh(alpha) * cross + x` ด้วย PyTorch แสดงผลการทดลองว่าเมื่อ `alpha=0` แล้ว `y==x` เท่ากันพอดีตอน init

3. อ่าน OpenFlamingo Section 3.2 (arXiv:2308.01390) เกี่ยวกับวิธีจัดการหลาย image ใน batch เดียวเมื่อแต่ละ prompt มีจำนวน image ไม่เท่ากัน อธิบายกลยุทธ์ padding

4. ทำไม cross-attention mask ของ Flamingo จึงให้ text token attend ไปยัง *image ล่าสุดที่อยู่ก่อนหน้าเท่านั้น* แทนที่จะเป็น image ก่อนหน้าทั้งหมด อ่าน Flamingo paper Section 2.4 แล้วอธิบายข้อแลกเปลี่ยนนี้

5. In-context few-shot: สร้าง prompt ที่มีตัวอย่าง "image → สีของวัตถุหลัก" จำนวน 4 ตัวอย่าง สำหรับ Flamingo variant ใหม่ อธิบายรูปแบบความแม่นยำที่คาดว่าจะเกิดขึ้นเมื่อเปลี่ยนจำนวนตัวอย่างจาก 0 ถึง 8
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักเรียกว่า | ความหมายจริง |
|------|----------------|------------------------|
| Perceiver resampler | "Fixed-latent cross-attention" | โมดูลที่สร้าง K tokens แบบคงที่จากจำนวน input patches ที่ไม่แน่นอน |
| Gated cross-attention | "Tanh-gated bridge" | Residual layer `y = tanh(alpha)*cross + x` ที่มี alpha เรียนรู้ได้ โดยเริ่มต้นที่ 0 |
| Interleaved input | "Mixed sequence" | รูปแบบ prompt ที่มีรูปภาพและข้อความสลับกันได้อย่างอิสระตามลำดับการอ่าน |
| Frozen LLM | "No LLM gradients" | น้ำหนักของ LLM ฝั่งข้อความไม่อัปเดต มีเพียง resampler และ cross-attn layers ที่เทรน |
| Few-shot | "In-context examples" | ใส่คู่ตัวอย่าง (image, answer) จำนวนไม่กี่คู่ใน prompt โมเดลก็เรียนรู้ทั่วไปได้โดยไม่ต้อง finetune |
| OBELICS | "Interleaved web corpus" | dataset แบบเปิดที่มี 141M หน้าเว็บ ซึ่งมีรูปภาพและข้อความเรียงตามลำดับการอ่าน |
| Chinchilla | "70B frozen base" | LLM ฝั่งข้อความที่ถูก freeze ของ Flamingo มาจากงานวิจัย Chinchilla ของ DeepMind |
| Gate schedule | "How alpha moves" | อัตราที่ gate ของ cross-attention เปิดขึ้นระหว่างการเทรน |
| Cross-attn frequency | "Every M layers" | ความถี่ในการแทรก gated cross-attention block โดย Flamingo ใช้ $M=4$ |
| OpenFlamingo | "Open reproduction" | checkpoint แบบเปิดของ MosaicML/LAION ขนาด 3-9B มีสถาปัตยกรรมเหมือนกับ Flamingo |

## การอ่านเพิ่มเติม (Further Reading)

- [Alayrac et al. — Flamingo (arXiv:2204.14198)](https://arxiv.org/abs/2204.14198) — งานวิจัยต้นฉบับ
- [Awadalla et al. — OpenFlamingo (arXiv:2308.01390)](https://arxiv.org/abs/2308.01390) — การทำซ้ำแบบเปิด
- [Laurençon et al. — OBELICS (arXiv:2306.16527)](https://arxiv.org/abs/2306.16527) — corpus เว็บแบบ interleaved
- [Jaegle et al. — Perceiver IO (arXiv:2107.14795)](https://arxiv.org/abs/2107.14795) — สถาปัตยกรรม Perceiver ทั่วไป
- [Li et al. — Otter (arXiv:2305.03726)](https://arxiv.org/abs/2305.03726) — ลูกหลานของ Flamingo ที่ผ่าน instruction-tuning
- [Laurençon et al. — Idefics2 (arXiv:2405.02246)](https://arxiv.org/abs/2405.02246) — การทำให้แนวทาง Flamingo เรียบง่ายขึ้นในยุคปัจจุบัน
