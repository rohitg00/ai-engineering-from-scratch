# Transfusion: ข้อความแบบ Autoregressive + ภาพแบบ Diffusion ใน Transformer เดียว (Transfusion: Autoregressive Text + Diffusion Image in One Transformer)

> Chameleon และ Emu3 ทุ่มทั้งหมดไปกับ discrete token ซึ่งใช้งานได้ แต่ข้อจำกัดของ quantization เห็นชัด คุณภาพภาพของโมเดลเหล่านี้หยุดนิ่งต่ำกว่าโมเดล diffusion ที่ทำงานใน continuous space Transfusion (Meta, Zhou et al., สิงหาคม 2024) เลือกทางตรงข้าม คือคงภาพให้เป็น continuous ตัด VQ-VAE ออกทั้งหมด และเทรน transformer ตัวเดียวด้วยสอง loss ได้แก่ text token ใช้ next-token-prediction ส่วน image patch ใช้ loss แบบ flow-matching / diffusion ทั้งสอง objective ปรับ weights ชุดเดียวกัน สถาปัตยกรรมเบื้องหลัง Stable Diffusion 3 (MMDiT) เป็นญาติใกล้ชิดของแนวทางนี้ บทเรียนนี้จะอ่านแนวคิดหลักของ Transfusion สร้าง trainer สอง loss แบบง่ายๆ และไล่ดู attention mask ที่ทำให้ transformer ตัวเดียวทำงานได้ทั้งสองอย่าง

**Type:** Build
**Languages:** Python, TypeScript (stdlib, two-loss trainer on MNIST-scale toy)
**Prerequisites:** Phase 12 · 11 (Chameleon), Phase 8 (Generative AI)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เชื่อม transformer ที่รันสอง loss (NTP บน text token, diffusion MSE บน image patch) บน backbone เดียว
- อธิบายว่าทำไม bidirectional attention ข้าม image patch ร่วมกับ causal attention บน text token จึงเป็นทางเลือก mask ที่ถูกต้อง
- เปรียบเทียบแนวทางแบบ Transfusion (ภาพ continuous, diffusion loss) กับแบบ Chameleon (ภาพ discrete, NTP) ในด้านการคำนวณ คุณภาพ และความซับซ้อนของโค้ด
- ระบุผลงานของ MMDiT: weights เฉพาะ modality ในทุก block และ joint attention ที่ residual stream

## ปัญหา (The Problem)

การถกเถียงเรื่อง image token แบบ discrete กับ continuous มีมาก่อน LLM เสียอีก Continuous representation (raw pixel, VAE latent) รักษารายละเอียดไว้ได้ ส่วน discrete token (VQ index) เข้ากับ vocabulary ดั้งเดิมของ transformer แต่สูญเสียรายละเอียดในขั้น quantization

Chameleon / Emu3 เลือกแนวทาง discrete: loss เดียว สถาปัตยกรรมเดียว แต่ความเที่ยงตรงของภาพถูกจำกัดด้วยคุณภาพของ tokenizer

โมเดล Diffusion เลือกแนวทาง continuous: คุณภาพภาพยอดเยี่ยม แต่เป็นโมเดลแยกจาก LLM ต้องออกแบบ noise schedule ที่ซับซ้อน และไม่สามารถผสานกับการ generate ข้อความได้อย่างสะอาด

Transfusion ตั้งคำถามว่า: เราจะได้ทั้งสองอย่างหรือไม่? คงภาพให้เป็น continuous ยังคงเทรนโมเดลเดียว และใช้สอง loss ที่ประกอบเข้าด้วยกันใน gradient step เดียว

## แนวคิด (The Concept)

### สถาปัตยกรรม two-loss

decoder-only transformer ตัวเดียวประมวลผลลำดับที่ประกอบด้วย:

- Text token (discrete, มาจาก BPE vocab)
- Image patch (continuous, บล็อกขนาด 16x16 พิกเซลที่ถูก project เข้าสู่ hidden dim ผ่าน linear embedding เหมือนอินพุตของ ViT encoder)
- `<image>` และ `</image>` คือ tag ที่ใช้ระบุตำแหน่งของ continuous patch

Forward pass ทำงานเพียงครั้งเดียว loss จะเลือก head หนึ่งจากสอง head ต่อ token:

- สำหรับ text token: cross-entropy มาตรฐานบน vocab-logits head
- สำหรับ image patch: diffusion loss บน continuous patch คือทำนาย noise ที่ถูกเพิ่มเข้าไปในแต่ละ patch

gradient ไหลผ่าน transformer body ที่ใช้ร่วมกัน ทั้งสอง loss ปรับปรุง weights ที่ใช้ร่วมกันพร้อมกัน

### Attention mask: causal สำหรับข้อความ + bidirectional สำหรับภาพ

text token ต้องเป็น causal คุณไม่สามารถให้ text token attend ไปยังข้อความในอนาคตได้ ไม่เช่นนั้น teacher forcing จะพัง ส่วน image patch แทนภาพเพียงหนึ่งภาพ จึงควร attend ถึงกันแบบ bidirectional ภายใน image block เดียวกัน

mask:

```
M[i, j] = 1 if:
  (i is text and j is text and j <= i)   # causal for text
  OR (i is image and j is image and same_image_block(i, j))   # bidirectional within image
  OR (i is text and j is image and j < i)   # text attends to images that closed before it
  OR (i is image and j is text and j < i_image_start)   # image attends to preceding text
```

ทำเป็น block-triangular mask ทั้งในการเทรนและ inference

### Diffusion loss ภายใน transformer

diffusion loss เป็นแบบมาตรฐาน: เพิ่ม noise เข้าไปใน image patch แล้วให้โมเดลทำนาย noise (หรือ clean patch ก็ได้ ซึ่งเทียบเท่ากัน) เวอร์ชันของ Transfusion ใช้ flow matching คือทำนาย velocity field จาก noisy ไปยัง clean

ระหว่างการเทรน:
1. สำหรับแต่ละ image patch $x_0$ สุ่ม timestep $t$
2. สุ่ม noise $\epsilon$ แล้วคำนวณ $x_t = (1-t) \cdot x_0 + t \cdot \epsilon$ (ใช้ linear interpolation สำหรับ flow matching)
3. transformer ทำนาย $v_\theta(x_t, t)$; $\text{loss} = \mathop{\mathrm{MSE}}(v_\theta(x_t, t), \epsilon - x_0)$
4. ทำ backprop พร้อมกับ text NTP loss จากลำดับเดียวกัน

ในขั้นตอน inference การ generate ทำดังนี้:
- Text token: การ sampling แบบ autoregressive มาตรฐาน
- Image patch: loop การ sampling แบบ diffusion (โดยทั่วไป 10-30 step) ที่ขึ้นกับ text token ก่อนหน้า

### MMDiT: รุ่นย่อยของ Stable Diffusion 3

Stable Diffusion 3 (Esser et al., มีนาคม 2024) เปิดตัว MMDiT (Multimodal Diffusion Transformer) ใกล้เคียงกับช่วงเวลาที่ Transfusion ออกมา สถาปัตยกรรมทั้งสองเป็นพี่น้องกัน

ความแตกต่างหลักของ MMDiT:

- Weights เฉพาะ modality ในแต่ละ block แต่ละ transformer block มี Q, K, V และ MLP weights แยกกันสำหรับ text token และ image patch Attention เป็นแบบ joint (ข้าม modality) ส่วนที่เหลือเป็นเฉพาะ modality
- การเทรนแบบ Rectified flow เป็น flow-matching รูปแบบหนึ่งที่มีวิธี sampling ที่รู้จักกันดีและคณิตศาสตร์ที่ง่ายกว่า DDPM
- ขนาด MMDiT เป็น backbone ของ SD3 (รุ่น 2B และ 8B params) ส่วนเปเปอร์ของ Transfusion ขยายขนาดถึง 7B

ทั้งสองแนวทางไปถึงแนวคิดหลักเดียวกัน คือ transformer ตัวเดียวทำ NTP กับข้อความ และ diffusion กับ continuous image representation

### ทำไมแนวทางนี้จึงดีกว่าแบบ Chameleon

ช่องว่างคุณภาพระหว่าง continuous-diffusion กับ discrete-NTP ในการสร้างภาพวัดได้จริง เปเปอร์ของ Transfusion รายงานว่า:

- ที่ 7B params ชนะโมเดลแบบ Chameleon ขนาดเท่ากันด้วย FID ที่ดีกว่า 3-5 จุด
- ไม่ต้องเทรน tokenizer เพิ่ม image encoder ก็ง่ายกว่า (ใช้ Linear projection เข้าสู่ hidden เหมือน input layer ของ ViT)
- ใน inference การ denoise image patch สามารถทำแบบขนานได้ ต่างจาก image token แบบ autoregressive

ข้อเสีย: Transfusion เป็นโมเดลที่มีสอง loss ทำให้ dynamics ของการเทรนยุ่งยากขึ้น ต้องปรับ loss weights และความไม่ตรงกันของ schedule ระหว่าง NTP กับ diffusion อาจทำให้ head ใด head หนึ่งครอบงำ

### สิ่งที่อยู่ถัดไป

Janus-Pro (บทเรียน 12.15) พัฒนาแนวคิดของ Transfusion ต่อโดยแยก vision encoder สำหรับการเข้าใจกับการ generate ออกจากกัน ใช้ SigLIP สำหรับอย่างหนึ่ง และ VQ สำหรับอีกอย่าง โดยยังใช้ transformer body ร่วมกัน Show-o (บทเรียน 12.14) เปลี่ยน diffusion เป็น discrete-diffusion (masked prediction) สายตระกูล unified-generation แตกแขนงอย่างรวดเร็วหลัง Transfusion

โมเดล production แบบปิดที่ output ภาพได้โดยตรงอาจใช้โมเดลลูกหลานของตระกูลนี้บางตัว แต่สถาปัตยกรรมของมันไม่ได้เผยแพร่ ดังนั้นให้ถือว่าข้อความที่อ้างเช่นนั้นเป็นการคาดเดา

```figure
cfg-guidance-scale
```

## ลงมือใช้งาน (Use It)

`code/main.py` สร้าง Transfusion แบบจำลองง่ายๆ บนปัญหาขนาดเล็กที่คล้าย MNIST:

- คำบรรยายข้อความเป็นลำดับจำนวนเต็มสั้นๆ ที่อธิบายตัวเลขหลัก (0-9)
- ภาพเป็นตาราง 4x4 ของ byte
- linear projection คู่ที่ใช้ weights ร่วมกันทำหน้าที่แทน transformer; NTP loss สำหรับข้อความ, MSE loss สำหรับ noisy patch
- loop การเทรนสลับไปมาระหว่างสอง loss และ attention mask ถูกเขียนไว้อย่างชัดเจน
- ตัวอย่าง mask จะพิมพ์รูปแบบ attention แบบ block-triangular สำหรับลำดับ text, image, text ไม่มีการรัน generation: sampler จริงจะถอดรหัสข้อความทีละ token แล้วค่อย denoise image patch ไปหลาย step ตามที่แบบฝึกหัดด้านล่างนับ

transformer ในนี้เป็นของเล่น ส่วนที่เป็นของจริงคือระบบเชื่อมต่อสอง loss, การสร้าง attention mask และ inference loop

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-two-loss-trainer-designer.md` เมื่อได้รับงานเทรนแบบ multimodal ใหม่ (text + image, text + audio, text + video) มันจะออกแบบ schedule สอง loss (loss weights, รูปร่าง mask, block ที่ใช้ร่วมกันหรือเฉพาะ modality) และแจ้งความเสี่ยงในการ implement

## แบบฝึกหัด (Exercises)

1. โมเดลแบบ Transfusion เทรน text token 70% และ image patch 30% loss ของ image diffusion มีขนาดประมาณ 10 เท่าของ text NTP loss น้ำหนักของ loss แต่ละตัวควรเป็นเท่าไรเพื่อให้สมดุลกัน
2. เขียน block-triangular mask สำหรับลำดับ: `[T, T, <image>, P, P, P, P, </image>, T]` ทำเครื่องหมายแต่ละ entry ด้วย 0 หรือ 1
3. MMDiT มี QKV weights เฉพาะ modality การทำเช่นนี้เพิ่ม parameter count มากเท่าไรเมื่อเทียบกับ transformer ที่ใช้ร่วมกันทั้งหมดของ Transfusion ที่ 7B params คุ้มค่าหรือไม่
4. Generation: เมื่อได้ text prompt โมเดลรัน NTP 50 token แล้วถึง `<image>` จากนั้นรัน diffusion บน 256 patch เป็นเวลา 20 denoise step รวมแล้วมีการ forward pass กี่ครั้ง
5. อ่าน Section 3 ของเปเปอร์ SD3 อธิบาย rectified flow และเหตุผลที่มันลู่เข้าได้ด้วย inference step น้อยกว่า DDPM

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| การเทรนสอง loss | "NTP + diffusion" | transformer ตัวเดียวปรับ weights ทั้ง cross-entropy บน text token และ MSE บน continuous image patch ใน gradient step เดียวกัน |
| Flow matching | "Rectified flow" | รูปแบบ diffusion ที่ทำนาย velocity field จาก noise ไปยังข้อมูลที่สะอาด มีคณิตศาสตร์ที่ง่ายกว่า DDPM |
| MMDiT | "Multimodal DiT" | สถาปัตยกรรมของ Stable Diffusion 3: joint attention, MLP และ norm ที่เฉพาะ modality |
| Block-triangular mask | "Causal text + bidirectional image" | Attention mask ที่เป็น causal ข้ามข้อความ แต่เป็น bidirectional ภายในบริเวณภาพ |
| Continuous image representation | "No VQ" | Image patch ในรูปของเวกเตอร์จำนวนจริง ไม่ใช่ดัชนี codebook แบบจำนวนเต็ม |
| Velocity prediction | "v-parameterization" | output ของ network คือ velocity field ระหว่าง noise กับข้อมูล ไม่ใช่ตัว noise เอง |

## อ่านเพิ่มเติม (Further Reading)

- [Zhou et al. — Transfusion (arXiv:2408.11039)](https://arxiv.org/abs/2408.11039)
- [Esser et al. — Stable Diffusion 3 / MMDiT (arXiv:2403.03206)](https://arxiv.org/abs/2403.03206)
- [Peebles & Xie — DiT (arXiv:2212.09748)](https://arxiv.org/abs/2212.09748)
- [Zhao et al. — MonoFormer (arXiv:2409.16280)](https://arxiv.org/abs/2409.16280)
- [Xie et al. — Show-o (arXiv:2408.12528)](https://arxiv.org/abs/2408.12528)
