# Visual Autoregressive Modeling (VAR): การทำนายทีละสเกล (Next-Scale Prediction) (Visual Autoregressive Modeling (VAR): Next-Scale Prediction)

> โมเดล diffusion สุ่มตัวอย่างแบบวนซ้ำตามเวลา (ขั้นตอน denoising) ส่วน VAR สุ่มตัวอย่างแบบวนซ้ำตามสเกล โดยทำนาย token ขนาด 1x1 ก่อน จากนั้น 2x2 แล้ว 4x4 ไปจนถึงความละเอียดสุดท้าย โดยแต่ละสเกลขึ้นอยู่กับสเกลก่อนหน้า งานวิจัยปี 2024 แสดงว่า VAR มี scaling law แบบเดียวกับ GPT สำหรับการสร้างภาพ และให้ผลดีกว่า DiT ที่ใช้ compute เท่ากัน บทเรียนนี้จะสร้างกลไกหลักของมัน

**Type:** Build
**Languages:** Python (with PyTorch)
**Prerequisites:** Phase 7 Lesson 03 (Multi-Head Attention), Phase 8 Lesson 06 (DDPM)
**Time:** ~90 minutes

## ปัญหา (The Problem)

การสร้างแบบ autoregressive ครองงานด้าน language modeling เพราะมันขยายขนาดได้อย่างคาดการณ์ได้: compute มากขึ้น พารามิเตอร์มากขึ้น perplexity ต่ำลง และ output ดีขึ้น ก่อนปี 2024 การสร้างภาพด้วย AR มีความพยายามหลักสองแบบ คือ PixelRNN/PixelCNN (ทีละพิกเซล) และ DALL-E 1 / Parti / MuseGAN (ทีละ token บนโค้ด VQ-VAE)

ทั้งสองแบบเจอปัญหาเรื่องลำดับการสร้าง พิกเซลและ token จัดเรียงเป็นกริด 2 มิติ แต่โมเดล AR ต้องไล่เยี่ยมชมตามลำดับ raster แบบ 1 มิติ พิกเซลมุมในช่วงแรกไม่รู้เลยว่าภาพสุดท้ายจะออกมาเป็นอย่างไร คุณภาพการสร้างขยายตามขนาดได้แย่กว่า GPT กับข้อความ และไม่เคยถึงคุณภาพของโมเดล diffusion ที่ใช้ compute เท่ากัน

VAR แก้ปัญหาเรื่องลำดับการสร้างด้วยการเปลี่ยนสิ่งที่ถูกสร้าง แทนที่จะทำนาย token ของภาพทีละตัวตามพื้นที่ VAR ทำนายทั้งภาพในความละเอียดที่เพิ่มขึ้นเรื่อย ๆ ขั้นที่ 1: ทำนาย token ขนาด 1x1 (ซึ่งเป็น "สรุป" ของภาพโดยรวม) ขั้นที่ 2: ทำนายกริด token ขนาด 2x2 (features ที่หยาบกว่า) ขั้นที่ 3: ทำนายกริดขนาด 4x4 ขั้นที่ K: ทำนายกริดสุดท้ายขนาด (H/8)x(W/8)

แต่ละสเกลจะ attend ไปยังทุกสเกลก่อนหน้า (แบบ causal ตาม "ลำดับสเกล") และทำงานแบบขนานภายในสเกลของตัวเอง ปัญหาเรื่องลำดับจึงหายไป เพราะภาพทั้งหมดในสเกล k ถูกสร้างขึ้นในการส่งผ่าน transformer เพียงครั้งเดียว

## แนวคิด (The Concept)

### Multi-Scale VQ Tokenizer ของ VQ-VAE

VAR ต้องใช้ **multi-scale discrete tokenizer** สำหรับภาพ $x$ มันจะให้ลำดับของกริด token ที่มีความละเอียดสูงขึ้นเรื่อย ๆ:

```
x -> encoder -> latent f
f -> tokenize at 1x1: token grid z_1 of shape (1, 1)
f -> tokenize at 2x2: token grid z_2 of shape (2, 2)
...
f -> tokenize at (H/p)x(W/p): token grid z_K of shape (H/p, W/p)
```

แต่ละ $z_k$ ใช้ codebook ตัวเดียวกัน (ขนาดทั่วไปคือ 4096-16384) การ tokenize ในแต่ละสเกลไม่เป็นอิสระต่อกัน มันถูกเทรนให้ผลรวมของ residual ในทุกสเกลสร้างภาพ $f$ ขึ้นมาใหม่ได้:

```math
f \approx \mathop{\mathrm{upsample}}(\mathop{\mathrm{embed}}(z_1), \text{target\_size}) + \cdots + \mathop{\mathrm{upsample}}(\mathop{\mathrm{embed}}(z_K), \text{target\_size})
```

นี่คือรูปแบบหนึ่งของ **residual VQ** สเกล $k$ จับสิ่งที่สเกล $1 \ldots k-1$ ยังไม่ได้จับ Decoder รับผลรวมของ embedding ทุกสเกลแล้วสร้างภาพออกมา

Multi-scale VQ tokenizer ถูกเทรนครั้งเดียว (เหมือน VQGAN) แล้วถูก freeze งานสร้างทั้งหมดเป็นหน้าที่ของโมเดล autoregressive ที่อยู่ด้านบน

### Next-Scale Prediction

โมเดลการสร้างคือ transformer ที่มองเห็น token จากทุกสเกลก่อนหน้า และทำนาย token ของสเกลถัดไป

โครงสร้างของ input sequence:
```
[START, z_1 tokens, z_2 tokens, z_3 tokens, ..., z_K tokens]
```

Position embedding เข้ารหัสทั้ง index ของสเกลและตำแหน่งเชิงพื้นที่ภายในสเกลนั้น Attention เป็น causal ตามลำดับสเกล และเป็นแบบ block-wise ภายในสเกล: token ที่สเกล $k$ ตำแหน่ง $(i, j)$ สามารถ attend ไปยัง token ทั้งหมดของสเกล $1 \ldots k$ รวมถึงทุกตำแหน่งของสเกล $k$ เอง ไม่มีลำดับภายในสเกลและไม่มี causality ภายในสเกล ดังนั้นทุกตำแหน่งในสเกลเดียวกันจะถูกทำนายแบบขนาน

Training loss: ที่แต่ละสเกล $k$ ทำนาย token $z_k$ จากทุก token ของสเกลก่อนหน้า ใช้ cross-entropy loss บน VQ code แบบ discrete โครงสร้างเหมือน GPT ทุกประการ ต่างกันแค่ "sequence" ตอนนี้มีโครงสร้างเป็นสเกล

### การสร้าง (Generation)

ตอน inference:
```
generate z_1 = sample from p(z_1)                    # 1 token
generate z_2 = sample from p(z_2 | z_1)              # 4 tokens in parallel
generate z_3 = sample from p(z_3 | z_1, z_2)         # 16 tokens in parallel
...
decode: f = sum of embed-and-upsample scales 1..K
image = VAE_decoder(f)
```

สำหรับ $K = 10$ สเกล การสร้างใช้ forward pass ของ transformer 10 ครั้ง แต่ละครั้งสร้างทั้งสเกลพร้อมกันแบบขนาน ไม่มีการ autoregression ทีละ token ภายในสเกล สำหรับภาพขนาด 256x256 นี่คือประมาณ 10 ครั้ง เทียบกับ 28-50 ครั้งของ DiT

### ทำไม Next-Scale ถึงชนะ Next-Token

มีข้อได้เปรียบเชิงโครงสร้างสามข้อ:
1. **จากหยาบไปละเอียดสอดคล้องกับสถิติของภาพธรรมชาติ** การรับรู้ภาพของมนุษย์และชุดข้อมูลภาพต่างก็มีความสม่ำเสมอที่ขึ้นกับสเกล โครงสร้างความถี่ต่ำมีเสถียรภาพและคาดการณ์ได้ ส่วนรายละเอียดความถี่สูงขึ้นกับเนื้อหาความถี่ต่ำ Next-scale prediction ใช้ประโยชน์จากสิ่งนี้
2. **การสร้างแบบขนานภายในสเกล** ต่างจาก token AR แบบ GPT ที่ VAR สร้าง token ทั้งหมดของสเกลในหนึ่งขั้นตอน ความยาวการสร้างที่มีผลจึงเป็นแบบ log-scale แทนที่จะเป็นแบบเชิงเส้น
3. **ไม่มี bias ของลำดับการสร้าง** token ในสเกล k มองเห็นทั้งสเกล k-1 ไม่มี bias แบบ "ทางซ้าย" หรือ "ด้านบน" ที่บังคับให้ token ช่วงต้นต้องตัดสินใจก่อนที่บริบทช่วงหลังจะพร้อมใช้งาน

### Scaling Law

Tian et al. แสดงว่า VAR เป็นไปตามเส้นโค้ง scaling แบบ power-law สำหรับ FID บน ImageNet เช่นเดียวกับที่ GPT ทำกับ perplexity การเพิ่มพารามิเตอร์หรือ compute เป็นสองเท่าช่วยลดความผิดพลาดลงครึ่งหนึ่งอย่างเชื่อถือได้ นี่เป็นโมเดลสร้างภาพตัวแรกที่แสดงพฤติกรรมการขยายตัวแบบนี้ได้ชัดเจนเท่าโมเดลภาษา ผลที่ตามมาคือการทำนายขนาดของ VAR คาดการณ์ได้จาก compute ไม่ต้องอาศัยการเดาเชิงประจักษ์สำหรับแต่ละสถาปัตยกรรม

### ความสัมพันธ์กับ Diffusion

VAR และ diffusion มีเรื่องราวการบีบอัดข้อมูลร่วมกัน ทั้งคู่แบ่งปัญหาการสร้างออกเป็นลำดับของปัญหาย่อยที่ง่ายกว่า

- Diffusion: ค่อย ๆ เพิ่ม noise แล้วเรียนรู้การย้อนกลับหนึ่งขั้น
- VAR: ค่อย ๆ เพิ่มความละเอียด แล้วเรียนรู้การทำนายสเกลถัดไป

ทั้งสองเป็นคนละแกนในการมองปัญหาเดียวกัน ทั้งคู่ให้ conditional distribution ที่จัดการได้ ในทางประจักษ์ VAR เร็วกว่าตอน inference (การส่งผ่านน้อยกว่า และขนานภายในสเกล) และเทียบเท่าหรือดีกว่า DiT บน class-conditional ImageNet การ conditioning ด้วยข้อความของ VAR (VARclip, HART) เป็นแนวทางวิจัยที่กำลังพัฒนาอยู่

```figure
gx-var-next-scale
```

## ลงมือสร้าง (Build It)

ใน `code/main.py` คุณจะ:
1. สร้าง **multi-scale VQ tokenizer** ขนาดเล็กบนข้อมูล "ภาพ" สังเคราะห์ (วงแหวน Gaussian 2 มิติ)
2. เทรน **transformer แบบ VAR** เพื่อทำนาย token แบบ next-scale
3. สุ่มตัวอย่างโดยเรียก transformer 4 ครั้ง (4 สเกล) แล้ว decode
4. ตรวจสอบว่าการเทรนตามลำดับสเกลทำให้การสร้างเป็นแบบขนานภายในสเกล

นี่คือการ implement แบบ toy จุดประสงค์คือเพื่อดูว่า attention mask ที่มีโครงสร้างตามสเกล และการสร้างแบบขนานภายในสเกลทำงานได้จริง

## นำไปใช้งาน (Ship It)

บทเรียนนี้สร้าง `outputs/skill-var-tokenizer-designer.md` ซึ่งเป็น skill สำหรับออกแบบ multi-scale tokenizer ได้แก่ จำนวนสเกล อัตราส่วนระหว่างสเกล ขนาด codebook การแชร์ residual และสถาปัตยกรรม decoder

## แบบฝึกหัด (Exercises)

1. **Scale count ablation** เทรน VAR ด้วย 4, 6, 8, 10 สเกล วัดคุณภาพการสร้างใหม่เทียบกับจำนวน autoregressive pass สเกลมากขึ้นหมายถึง residual ละเอียดขึ้นและคุณภาพดีขึ้น แต่ต้องใช้ pass มากขึ้น

2. **Codebook size** เทรน tokenizer ด้วยขนาด codebook 512, 4096, 16384 codebook ที่ใหญ่กว่าให้การสร้างใหม่ที่ดีกว่า แต่การทำนายยากขึ้น ให้หาจุดที่เป็น knee

3. **Parallel-within-scale check** สำหรับ VAR ที่เทรนแล้ว วัด attention pattern อย่างชัดเจน ภายในสเกล k โมเดล attend ไปยังตำแหน่งข้ามสเกลแต่ไม่ attend ภายในสเกลหรือไม่ ตรวจสอบการ implement mask

4. **VAR vs DiT scaling** สำหรับงาน class-conditional ImageNet เดียวกัน เทรน VAR และ DiT ที่งบพารามิเตอร์เท่ากัน (เช่น 33M, 130M, 458M) พล็อต FID เทียบกับ compute VAR ควรทิ้งห่าง DiT ในทุกขนาด ให้ทำซ้ำผลจากงานวิจัยในระดับเล็ก

5. **Text conditioning** ขยาย VAR ให้รับ text embedding (CLIP pooled) เป็น input conditioning เพิ่มเติมผ่าน adaLN นี่คือสูตรของ HART FID ดีขึ้นเท่าไรในการสุ่มตัวอย่างที่สอดคล้องกับข้อความ

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| VAR | "Visual AutoRegressive" | การสร้างภาพด้วยการทำนายแบบ next-scale บนพีระมิดของกริด token VQ |
| Next-scale prediction | "Predict coarser, then finer" | โมเดลทำนาย token ที่ความละเอียดสเกลเพิ่มขึ้น โดยขึ้นกับทุกสเกลก่อนหน้า |
| Multi-scale VQ tokenizer | "Residual VQ" | VQ-VAE ที่ให้กริด token K ระดับที่ความละเอียดเพิ่มขึ้น โดย decoder รวมทุกสเกล |
| Scale k | "Pyramid level k" | หนึ่งในความละเอียด K ระดับ ตั้งแต่ 1x1 ที่ k=1 ไปจนถึง (H/p)x(W/p) ที่ k=K |
| Parallel-within-scale | "One forward per scale" | token ทั้งหมดในสเกล k ถูกทำนายในการส่งผ่าน transformer ครั้งเดียว ไม่ใช่แบบ autoregressive |
| Causal-across-scales | "Scale-ordered attention" | token ที่สเกล $k$ สามารถ attend ไปยังทุกสเกล $1 \ldots k$ แต่ไม่ใช่สเกล $k+1 \ldots K$ |
| Residual VQ | "Additive tokenization" | token ของแต่ละสเกลเข้ารหัส residual ที่สเกลต่ำกว่าทิ้งไว้ decoder รวม embedding ทุกสเกล |
| VAR scaling law | "Image GPT scaling" | FID เป็นไปตาม power law ที่คาดการณ์ได้เทียบกับ compute เหมือน perplexity ของโมเดลภาษา |
| HART | "Hybrid VAR + text" | VAR แบบ text-conditional ที่รวม iterative decoding แบบ MaskGIT เข้ากับโครงสร้างสเกลของ VAR |
| Scale position embedding | "(scale, row, col) triple" | positional encoding บรรจุทั้ง index ของสเกลและพิกัดเชิงพื้นที่ภายในสเกล |

## อ่านเพิ่มเติม (Further Reading)

- [Tian et al., 2024 — "Visual Autoregressive Modeling: Scalable Image Generation via Next-Scale Prediction"](https://arxiv.org/abs/2404.02905) — เอกสาร VAR ต้นฉบับ อ้างอิงหลัก
- [Peebles and Xie, 2022 — "Scalable Diffusion Models with Transformers"](https://arxiv.org/abs/2212.09748) — DiT ซึ่งเป็น baseline สำหรับเปรียบเทียบกับ diffusion
- [Esser et al., 2021 — "Taming Transformers for High-Resolution Image Synthesis"](https://arxiv.org/abs/2012.09841) — VQGAN ตระกูล tokenizer ที่ multi-scale tokenizer ของ VAR ต่อยอดมา
- [van den Oord et al., 2017 — "Neural Discrete Representation Learning"](https://arxiv.org/abs/1711.00937) — VQ-VAE รากฐานของการ tokenize ภาพแบบ discrete
- [Tang et al., 2024 — "HART: Efficient Visual Generation with Hybrid Autoregressive Transformer"](https://arxiv.org/abs/2410.10812) — VAR แบบ text-conditional
