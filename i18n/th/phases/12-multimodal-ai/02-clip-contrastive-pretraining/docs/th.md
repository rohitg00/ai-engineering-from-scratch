# CLIP และการ Pretrain แบบ Contrastive สำหรับ Vision-Language (CLIP and Contrastive Vision-Language Pretraining)

> CLIP ของ OpenAI (2021) พิสูจน์แนวคิดเดียวที่ทรงพลังพอจะขับเคลื่อนวงการไปอีกห้าปีข้างหน้า คือการจัดแนว image encoder และ text encoder ให้อยู่ใน vector space เดียวกัน โดยใช้เพียงคู่ image-caption จากเว็บที่มีสัญญาณรบกวน และ contrastive loss ไม่ต้องใช้ supervised label เลยสักอัน ใช้ 400M คู่ ผลลัพธ์คือ embedding space ที่ทำ zero-shot classification และ image-text retrieval ได้ และถูกนำไปใช้เป็น vision tower ใน VLM ทุกตัวในปี 2026 SigLIP 2 (2025) เปลี่ยน softmax เป็น sigmoid และสเกลได้เกว่า CLIP ด้วยต้นทุนที่ต่ำกว่า บทเรียนนี้จะไล่คณิตศาสตร์ตั้งแต่ InfoNCE ไปจนถึง sigmoid pairwise loss และเขียน training step ด้วย Python ล้วน (stdlib)

**Type:** Build
**Languages:** Python, TypeScript (stdlib, InfoNCE + sigmoid loss implementations)
**Prerequisites:** Phase 12 · 01 (ViT patches), Phase 7 (Transformers)
**Time:** ~180 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- หา InfoNCE loss จาก mutual information และเขียนเวอร์ชัน vectorized ที่เสถียรเชิงตัวเลข
- อธิบายว่าทำไม sigmoid pairwise loss (SigLIP) จึงสเกลไปถึง batch 32768 ขึ้นไปได้ โดยไม่ต้องรับภาระ all-gather ที่ softmax ต้องการ
- รัน zero-shot ImageNet classification โดยสร้าง text template (`a photo of a {class}`) แล้วเลือก argmax ของ cosine similarity
- ระบุตัวแปรสำคัญสี่ตัวที่การ pretrain ของ CLIP / SigLIP ให้คุณควบคุมได้: ขนาด batch, temperature, prompt template และคุณภาพของข้อมูล

## ปัญหา (The Problem)

ก่อนยุค CLIP งาน vision เป็นแบบ supervised คือเก็บชุดข้อมูลที่มี label (เช่น ImageNet: 1.2M รูป 1000 class) แล้วเทรน CNN และนำไปใช้งาน Label มีราคาแพง label มักมีอคติไปทางสิ่งที่ผู้ทำ label เห็นตรงกันได้ และ label ไม่สามารถถ่ายโอนไปยังงานใหม่ได้โดยไม่ต้อง fine-tune

เว็บที่มีคู่ image-caption ไม่มี label ชัดเจนนับพันล้านคู่ และฟรี รูปโกลเดนรีทรีฟเวอร์ที่มี alt text ว่า "my dog Max in the park" มีสัญญาณกำกับอยู่ในตัว เพราะข้อความอธิบายรูปนั้น คำถามคือ จะแปลงสิ่งนี้ให้เป็นการเทรนที่มีประโยชน์ได้อย่างไร

คำตอบของ CLIP คือ มองคู่ image-caption เป็นงาน matching ให้ batch ของ N รูปและ N caption แล้วเรียนรู้ที่จะจับคู่แต่ละรูปกับ caption ของตัวเองให้ได้ท่ามกลางตัวหลอก N-1 ตัว สัญญาณกำกับคือ "สองสิ่งนี้เป็นของคู่กัน ส่วนอีก N-1 ไม่ใช่" ไม่มี class label ไม่มีการทำ annotation โดยคน มีแค่ contrastive loss

embedding space ที่ได้ให้มากกว่าสิ่งที่ CLIP ถูกเทรนมาเพื่อทำ การทำ zero-shot บน ImageNet ได้ผลเพราะ "a photo of a cat" ฝังตัวใกล้กับรูปแมวที่ไม่เคยถูก label ว่าเป็นแมวอย่างชัดเจน นี่คือเดิมพันที่ให้กำเนิด VLM ทุกตัวในปี 2026

## แนวคิด (The Concept)

### Dual encoder

CLIP มีสองทาวเวอร์:

- Image encoder `f`: ViT หรือ ResNet ให้ output เป็นเวกเตอร์ D มิติต่อหนึ่งรูป
- Text encoder `g`: transformer ขนาดเล็ก ให้ output เป็นเวกเตอร์ D มิติต่อหนึ่ง caption

ทั้งสองทาวเวอร์ normalize output ให้มีความยาวหนึ่งหน่วย ความคล้ายคลึงจึงคือ `cos(f(x), g(y)) = f(x)^T g(y)` เพราะทั้งคู่มี unit norm

สำหรับ batch ของ $N$ คู่ (รูปภาพ, caption) ให้สร้าง similarity matrix `S` ที่มีขนาด `(N, N)`:

```math
S[i, j] = \cos(f(x_i), g(y_j)) / \tau
```

โดยที่ `tau` คือ temperature ที่เรียนรู้ได้ (CLIP กำหนดค่าเริ่มต้นที่ 0.07 และเรียนรู้ในพื้นที่ log)

### InfoNCE loss

CLIP ใช้ cross-entropy แบบสมมาตรทั้งตามแถวและตามคอลัมน์:

```
loss_i2t = CE(S, labels=identity)     # each image's positive is its own caption
loss_t2i = CE(S^T, labels=identity)   # each caption's positive is its own image
loss = (loss_i2t + loss_t2i) / 2
```

นี่คือ InfoNCE softmax ใน CE บังคับให้แต่ละรูปจับคู่กับ caption ของตัวเองได้ดีกว่า caption อื่นทุกตัวใน batch "negative" คือไอเทมอื่นทั้งหมดใน batch ยิ่ง batch ใหญ่ negative ก็ยิ่งมาก และสัญญาณก็ยิ่งแรง CLIP เทรนที่ batch 32k ขนาดจึงสำคัญ

### Temperature

`tau` ควบคุมความคมของ softmax ถ้าค่าต่ำ $\tau$ การกระจายจะแหลมคม ได้ผลคล้ายการขุด hard negative ถ้าค่าสูง $\tau$ การกระจายจะนุ่มนวล ทำให้ทุกตัวอย่างมีส่วนร่วม CLIP เรียนรู้ $\log(1/\tau)$ และมีการ clip ค่าเพื่อป้องกัน collapse SigLIP 2 กำหนดค่า $\tau$ เริ่มต้นไว้คงที่ แล้วใช้ learned bias แทน

### ทำไม sigmoid จึงสเกลได้ดีกว่า (SigLIP)

softmax ต้องการ similarity matrix ทั้งก้อนให้ซิงก์กันทั้งหมด ในการเทรนแบบกระจาย คุณต้อง all-gather ทุก embedding ไปยังทุก replica แล้วจึงทำ softmax ต้นทุนการสื่อสารนี้เพิ่มขึ้นตามกำลังสองของจำนวน world size

SigLIP แทน softmax ด้วย sigmoid ทีละองค์ประกอบ สำหรับแต่ละคู่ `(i, j)` loss คือการจัดประเภทแบบ binary ว่า "นี่คือคู่ที่ตรงกันหรือไม่" คลาสบวกคือเส้นทแยงมุม ที่เหลือคือ negative loss คือ:

```math
L = -\frac{1}{N} \sum_{(i, j)} \Big[ y_{ij} \log \mathop{\mathrm{sigmoid}}(S[i,j]) + (1-y_{ij}) \log \mathop{\mathrm{sigmoid}}(-S[i,j]) \Big]
```

`y_ij = 1` เมื่อ `i == j` และเป็น 0 ในกรณีอื่น loss ของแต่ละคู่เป็นอิสระต่อกัน ไม่ต้องใช้ all-gather GPU แต่ละตัวคำนวณ block ภายในเครื่องของตัวเองแล้วรวมผล SigLIP 2 สเกลไปที่ batch 32k-512k ได้อย่างประหยัด ในขณะที่ CLIP ต้องใช้การสื่อสารเพิ่มขึ้นตามสัดส่วน

### Zero-shot classification

เมื่อมีชื่อ class N ชื่อ ให้สร้าง text template สำหรับแต่ละ class:

```
"a photo of a {class}"
```

embed แต่ละ template ด้วย text encoder embed รูปของคุณด้วย image encoder argmax ของ cosine similarity คือ class ที่ทำนาย โดยไม่ต้องเทรนบน class เป้าหมายเลย

prompt template สำคัญ เอกสาร CLIP ต้นฉบับใช้ 80 template ต่อ class (แบบธรรมดา ศิลปะ ภาพถ่าย ภาพวาด ฯลฯ) แล้วเฉลี่ย embedding ได้เพิ่มขึ้นประมาณ 3 คะแนนบน ImageNet การใช้งานสมัยใหม่มักเลือก template หนึ่งหรือสองแบบ

### Linear probe และ fine-tuning

zero-shot เป็นจุดเริ่มต้นเท่านั้น linear probe (เทรน linear layer หนึ่งชั้นบน feature ของ CLIP ที่ถูกแช่แข็งสำหรับ class เป้าหมายของคุณ) ทำได้ดีกว่า zero-shot ในงานที่อยู่ในโดเมนเดียวกัน การ fine-tune เต็มรูปแบบทำได้ดีกว่า linear probe ในโดเมนเดียวกัน แต่อาจทำให้การถ่ายโอนแบบ zero-shot แย่ลง ทั้งสามแนวทางมีจุดแลกเปลี่ยนที่ต่างกัน

### SigLIP 2: NaFlex และ dense features

SigLIP 2 (2025) เพิ่มสิ่งต่อไปนี้:
- NaFlex: โมเดลเดียวรองรับอัตราส่วนภาพและความละเอียดที่หลากหลาย
- dense features ที่ดีขึ้นสำหรับ segmentation และ depth estimation เพื่อใช้เป็น backbone ที่ถูกแช่แข็งใน VLM
- รองรับหลายภาษา เทรนบมากกว่า 100 ภาษา ในขณะที่ CLIP รองรับเฉพาะภาษาอังกฤษ
- สเกลถึง 1B พารามิเตอร์ ในขณะที่ CLIP หยุดอยู่ที่ 400M

ในปี 2026 VLM แบบ open ส่วนใหญ่ใช้ SigLIP 2 SO400m/14 เป็น vision tower ค่าเริ่มต้น ส่วน CLIP ยังเป็นค่าเริ่มต้นสำหรับการค้นคืน image-text ล้วน ๆ ในกรณีที่การกระจายข้อมูลการเทรนของ LAION-2B ตรงกับรูปแบบ query ของคุณ

### ALIGN, BASIC, OpenCLIP, EVA-CLIP

ALIGN (Google, 2021): แนวคิดเดียวกับ CLIP ใช้สเกล 1.8B คู่ โดย 90% มี noise พิสูจน์ว่าข้อมูลที่มี noise สเกลได้ OpenCLIP (LAION): การ reproduce CLIP แบบ open บน LAION-400M / 2B มีหลายขนาด และเป็น checkpoint แบบ open ที่นิยมใช้เป็นหลัก EVA-CLIP: เริ่มต้นจาก masked image modeling เป็น backbone ที่แข็งแรงสำหรับ VLM BASIC: การผสมระหว่าง CLIP กับ ALIGN ของ Google ทั้งหมดอยู่ในตระกูลเดียวกัน ต่างกันที่ข้อมูลและการปรับแต่ง

### เพดานของ zero-shot

โมเดลระดับ CLIP ติดเพดานประมาณ 76% ใน zero-shot บน ImageNet (CLIP-G, OpenCLIP-G) การก้าวข้ามเพดานนี้ต้องใช้ข้อมูลที่ใหญ่กว่ามาก (SigLIP 2 ได้เกิน 80%) หรือการเปลี่ยนสถาปัตยกรรม (supervised head พารามิเตอร์มากขึ้น) benchmark กำลังอิ่มตัว คุณค่าที่แท้จริงคือ embedding space ที่ VLM ปลายทางนำไปใช้

```figure
multimodal-fusion
```

## การใช้งาน (Use It)

`code/main.py` เขียนสิ่งต่อไปนี้:

1. dual encoder ตัวอย่าง (feature ของรูปจาก hash และ feature ของตัวอักษรจาก text) เพื่อให้คุณเห็นรูปร่างของ InfoNCE โดยไม่ต้องใช้ numpy
2. InfoNCE loss ด้วย Python ล้วน (ความเสถียรเชิงตัวเลขผ่าน log-sum-exp)
3. sigmoid pairwise loss เพื่อเปรียบเทียบ
4. routine สำหรับ zero-shot classification คำนวณ cosine similarity กับชุด text prompt แล้วเลือก argmax เป็นคำทำนาย

รันและดู loss curve ค่าตัวเลขสัมบูรณ์เป็นแค่ของจำลอง แต่รูปร่างของกราฟตรงกับที่ trainer ของ CLIP จริงให้ออกมา

## การส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-clip-zero-shot.md` รับชุดรูปภาพ (ผ่าน path) และรายการ class เป้าหมาย แล้วสร้าง text prompt ด้วย template ของ CLIP embed ทั้งสองฝั่งด้วย checkpoint ที่ระบุไว้ (เช่น `openai/clip-vit-large-patch14`) และคืนค่าคำทำนาย top-1 / top-5 พร้อมคะแนน similarity skill นี้จะไม่ยืนยันอะไรเกี่ยวกับ class ที่ไม่อยู่ในรายการ prompt

## แบบฝึกหัด (Exercises)

1. หา InfoNCE สำหรับ batch ของ 4 คู่ด้วยมือ สร้าง similarity matrix ขนาด 4x4 คำนวณ softmax ดึงเส้นทแยงมุมออกมา แล้วคำนวณ cross-entropy ตรวจสอบการ implement ด้วย Python ของคุณเทียบกับการคำนวณด้วยมือนี้

2. SigLIP ใช้พารามิเตอร์ bias `b` นอกเหนือจาก temperature: `S'[i,j] = S[i,j]/tau + b` `b` มีบทบาทอย่างไรเมื่อ batch มีความไม่สมดุลของ class สูง (มี negative ต่อแถวมากกว่า positive มาก) อ่าน SigLIP Section 3 (arXiv:2303.15343)

3. สร้าง zero-shot classifier สำหรับแยกแมวกับหมา ลองใช้ prompt template สองแบบ ได้แก่ `a photo of a {class}` และ `a picture of a {class}` วัดความแม่นยำบนรูปทดสอบ 100 รูป การใช้ template หลายแบบรวมกันให้ผลดีกว่า template เดียวหรือไม่

4. คำนวณต้นทุนการสื่อสารของ softmax InfoNCE เทียบกับ sigmoid pairwise สำหรับการรันบน GPU 512 ตัวที่ batch 32k อันไหนสเกลเป็น $O(N)$ อันไหนสเกลเป็น $O(N^2)$ อ้างอิง SigLIP Section 4

5. อ่านเปเปอร์ scaling laws ของ OpenCLIP (arXiv:2212.07143, Cherti et al.) ทำซ้ำข้อสรุปของพวกเขาเรื่องการสเกลข้อมูลจากกราฟ: เมื่อขนาดโมเดลคงที่ ความสัมพันธ์แบบ log-linear ระหว่างความแม่นยำ zero-shot บน ImageNet กับขนาดข้อมูลการเทรนเป็นอย่างไร
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|------------------------|
| InfoNCE | "Contrastive loss" | Cross-entropy บน similarity matrix ของ batch โดย positive ของแต่ละไอเทมคือไอเทมที่จับคู่กัน ส่วน negative คือทุกอย่างที่เหลือ |
| Sigmoid loss | "SigLIP loss" | Binary cross-entropy ต่อคู่ ไม่ใช้ softmax ไม่ต้องใช้ all-gather และขยายขนาดได้ถูกในการเทรนแบบ distributed |
| Temperature | "tau" | สเกลาร์ที่ปรับสเกล logits ก่อนเข้า softmax/sigmoid ใช้ควบคุมความคมของการแจกแจง |
| Zero-shot | "no-finetune classification" | ใช้ text prompt สร้าง embedding ของแต่ละคลาส แล้วจำแนกด้วย cosine similarity ไม่มีการเทรนบนคลาสเป้าหมาย |
| Prompt template | "a photo of a ..." | โครงข้อความที่ครอบชื่อคลาส ส่งผลต่อความแม่นยำของ zero-shot ราว 1-5 จุด |
| Dual encoder | "Two-tower" | image encoder หนึ่งตัวกับ text encoder หนึ่งตัว โดย output อยู่ใน shared D-dim space |
| Hard negative | "Tough distractor" | negative ที่คล้ายกับ positive มากพอ จนโมเดลต้องพยายามแยกออกจากกัน |
| Linear probe | "Frozen + one layer" | เทรนเฉพาะ linear classifier บน frozen features ใช้วัดคุณภาพของ feature |
| NaFlex | "Native flexible resolution" | ความสามารถของ SigLIP 2 ในการรับภาพที่ aspect ratio และความละเอียดใดก็ได้ โดยไม่ต้อง resize |
| Temperature scaling | "log-parametrized tau" | CLIP parametrize `log(1/tau)` ในรูป log เพื่อให้ gradient ทำงานได้ดี และ clip เพื่อกันไม่ให้ tau ยุบลงใกล้ศูนย์ |

## อ่านเพิ่มเติม (Further Reading)

- [Radford et al. — Learning Transferable Visual Models From Natural Language Supervision (arXiv:2103.00020)](https://arxiv.org/abs/2103.00020) — เปเปอร์ CLIP
- [Zhai et al. — Sigmoid Loss for Language Image Pre-Training (arXiv:2303.15343)](https://arxiv.org/abs/2303.15343) — SigLIP
- [Tschannen et al. — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786) — รองรับหลายภาษา + NaFlex
- [Jia et al. — ALIGN (arXiv:2102.05918)](https://arxiv.org/abs/2102.05918) — การขยายขนาดด้วยข้อมูลเว็บที่มี noise
- [Cherti et al. — Reproducible scaling laws for contrastive language-image learning (arXiv:2212.07143)](https://arxiv.org/abs/2212.07143) — scaling laws ของ OpenCLIP
