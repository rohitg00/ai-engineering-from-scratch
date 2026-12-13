# Chameleon และ Early-Fusion Token-Only Multimodal Models (Chameleon and Early-Fusion Token-Only Multimodal Models)

> VLM ทุกตัวที่เราเคยเรียนมาจนถึงตอนนี้แยกภาพและข้อความออกจากกัน visual tokens มาจาก vision encoder แล้วไหลเข้า projector จากนั้นจึงมาพบกับข้อความภายใน LLM คลังคำศัพท์ของภาพและข้อความไม่เคยซ้อนทับกันเลย Chameleon (Meta, พฤษภาคม 2024) ตั้งคำถามว่า ถ้าซ้อนทับกันจะเป็นอย่างไร วิธีคือเทรน VQ-VAE ที่แปลงภาพเป็นลำดับของ discrete tokens จากคลังคำศัพท์ร่วมกัน เอกสารแบบผสมโมดัลทุกฉบับจึงกลายเป็นลำดับเดียว โดย text tokens และ image tokens สลับกันไป และใช้ autoregressive loss เพียงตัวเดียว ผลข้างเคียงคือโมเดลสร้าง output แบบผสมหลายโมดัลได้ คือสลับ text tokens กับ image tokens ในการเรียก inference ครั้งเดียว บทเรียนนี้อ่านแนวคิด early-fusion และสร้างโมเดลจำลองขนาดเล็กตั้งแต่ต้นจนจบ

**Type:** Build
**Languages:** Python, TypeScript (stdlib, VQ-VAE tokenizer + interleaved decoder)
**Prerequisites:** Phase 12 · 05, Phase 8 (Generative AI)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม shared vocabulary กับ single loss ถึงเปลี่ยนสิ่งที่โมเดลทำได้
- อธิบายวิธีที่ VQ-VAE แปลงภาพให้เป็นลำดับ discrete ที่เข้ากับ next-token objective ของ transformer ได้
- ระบุเทคนิคทำให้การเทรนเสถียรของ Chameleon ได้แก่ QK-Norm, การวาง dropout และลำดับของ LayerNorm
- เปรียบเทียบแนวทาง Q-Former ของ BLIP-2 กับ Chameleon และอธิบายว่าแต่ละแบบเหมาะกับงานแบบไหน

## ปัญหา (The Problem)

แนวทาง VLM แบบ adapter (LLaVA, BLIP-2, Qwen-VL) มองข้อความและภาพเป็นสองสิ่งที่ต่างกัน text token ผ่าน `embed(text_token)` ส่วนภาพผ่าน `visual_encoder(image) → projector → ... pseudo_tokens` โมเดลจึงมีทางเข้าของ input สองทางที่มารวมกันในช่วงกลาง

มีผลตามมาสามข้อ

1. LLM รับภาพได้อย่างเดียว ผลิตภาพออกมาไม่ได้ output เป็นข้อความเท่านั้น
2. เอกสารแบบผสมโมดัล (เช่นบทความที่สลับย่อหน้ากับรูปภาพ) จัดการยาก ต้องแยก input แบบหลายโมดัลออกมาประมวลผลนอกโมเดล หรือไม่ก็ต้องต่อการ generate หลายรอบ
3. การกระจายของข้อมูลไม่ตรงกัน visual tokens กับ text tokens อยู่คนละบริเวณของ hidden space ซึ่งสร้างปัญหาการจัดแนวที่ละเอียดอ่อน

Chameleon ปฏิเสธสมมติฐานนี้ ภาพเป็นเพียงลำดับของ discrete tokens จากคลังคำศัพท์ร่วมกัน เทรนโมเดลบนเอกสารที่สลับกันไป ใช้ loss เดียว และ autoregressive decoder ตัวเดียว ก็จะได้การ generate แบบผสมโมดัลมาโดยไม่ต้องลงแรงเพิ่ม

## แนวคิด (The Concept)

### VQ-VAE ในฐานะ image tokenizer

tokenizer คือ vector-quantized variational autoencoder มีโครงสร้างดังนี้

- Encoder: CNN + ViT ที่แปลงภาพเป็น feature map เชิง spatial เช่น feature ขนาด 32x32 โดยแต่ละตัวมีมิติ 256
- Codebook: คลังคำศัพท์ที่เรียนรู้ได้ของ vector K ตัว (Chameleon ใช้ 8192 ตัว) มีมิติ 256 เช่นกัน
- Quantization: สำหรับ spatial feature แต่ละตำแหน่ง ให้หา codebook entry ที่ใกล้ที่สุดโดยใช้ระยะ L2 แล้วแทนที่ feature ต่อเนื่องด้วยดัชนีจำนวนเต็ม
- Decoder: CNN ที่แปลง quantized features กลับเป็นพิกเซล

การเทรน: ใช้ VAE reconstruction loss + commitment loss + codebook loss ดัชนีของ codebook จะกลายเป็นตัวอักษรแบบ discrete สำหรับภาพ

สำหรับ Chameleon ภาพหนึ่งภาพจะกลายเป็น 32*32 = 1024 tokens ที่เลือกจากคลังคำศัพท์ 8192 ตัว แล้วเอา image IDs เหล่านี้ไปอยู่ในพื้นที่ ID เดียวกับ BPE tokens ของข้อความ tokenizer เดี่ยวของ Chameleon มี 65,536 รายการ และจำนวนนี้รวม image codes 8192 ตัวและ special tokens เช่น image separators ไว้แล้ว transformer เห็นเป็นลำดับเดียว และใช้ loss เดียว

### คลังคำศัพท์ร่วมกัน

คลังคำศัพท์ของ Chameleon รวม text tokens, image tokens และ modality separators เข้าด้วยกัน แต่ละ token มี ID เดียว input embedding layer แปลงทุก ID ให้เป็น hidden vector มิติ D ส่วน output projection แปลง hidden กลับเป็น vocab logits Softmax เลือก token ถัดไปโดยไม่สนใจว่าเป็นโมดัลใด

separators สำคัญ: tag `<image>` และ `</image>` ครอบลำดับของ image tokens ตอน generate ถ้าโมเดลปล่อย `<image>` ซอฟต์แวร์ปลายทางจะรู้ว่า 1024 tokens ถัดไปคือดัชนี VQ ที่ต้องส่งให้ decoder เพื่อเรนเดอร์เป็นพิกเซล

### การ generate แบบผสมโมดัล

การ inference คือ next-token prediction ในคลังคำศัพท์ร่วม ตัวอย่าง prompt คือ "Draw a cat and describe it." Chameleon จะปล่อยออกมาดังนี้

```
<image> 4821 1029 2891 ... (1024 image tokens) </image>
The cat is orange, sitting on a windowsill...
```

โมเดลเลือกลำดับเองได้ อาจให้ภาพก่อนแล้วตามด้วยข้อความ ข้อความก่อนแล้วตามด้วยภาพ หรือสลับกันไปก็ได้ ใช้ decoder ตัวเดียวกันและ loss ตัวเดียวกัน

เทียบกับ adapter VLM ที่ generate ได้แค่ข้อความ Chameleon เปิดคำถามเรื่องโมดัลของ output ขึ้นมาใหม่

### ความเสถียรของการเทรน: QK-Norm, dropout, ลำดับ LayerNorm

การเทรนแบบ early-fusion ไม่เสถียรเมื่อขนาดใหญ่ ใน paper ของ Chameleon บันทึกเทคนิคสามอย่าง

- QK-Norm ใส่ LayerNorm ให้กับ query และ key projections ภายใน attention ก่อนนำไปคูณ dot product ช่วยป้องกันขนาดของ logit ระเบิดเมื่อโมเดลลึกขึ้น หลายโมเดลขนาดใหญ่หลังปี 2024 ก็ใช้เทคนิคนี้
- การวาง dropout ใส่ dropout หลังทุก residual-add ไม่ใช่แค่หลัง attention กับ MLP ต้องใช้การ regularization มากขึ้นเมื่อ gradient จาก image tokens อาจครอบงำ
- ลำดับ LayerNorm ใช้ Pre-LN บน residual branch (มาตรฐาน) และเพิ่ม LN อีกชั้นบน skip connection ของบล็อกสุดท้าย ช่วยทำให้ gradient flow ของชั้นสุดท้ายเสถียร

ถ้าไม่มีเทคนิคเหล่านี้ การเทรน Chameleon ขนาด 34B พารามิเตอร์จะ diverge ที่ checkpoint หลายจุด แต่เมื่อมีเทคนิคเหล่านี้ การเทรนจะลู่เข้า สูตรการเทรนจึงเป็นส่วนสำคัญของผลงานพอ ๆ กับสถาปัตยกรรม

### เพดานการ reconstruct ของ tokenizer

VQ-VAE เป็นแบบ lossy ที่ codebook 8192 entries และ 1024 tokens ต่อภาพ 512x512 PSNR ของการ reconstruct จะอยู่ราว 26-28 dB ซึ่งพอสำหรับการ generate ภาพที่จำได้ แต่เห็นได้ชัดว่าแย่กว่า continuous-space diffusion (Stable Diffusion 3 ทำได้ 32+ dB)

tokenizer คือคอขวด tokenizer ที่ดีกว่า (MAGVIT-v2, IBQ, SBER-MoVQGAN) ช่วยยกเพดานนี้ได้ Emu3 (บทเรียน 12.12) ทำให้ได้คุณภาพการ generate ระดับ SDXL ด้วย tokenizer ที่ดีกว่าเพียงอย่างเดียว

### Chameleon เทียบกับ BLIP-2 / LLaVA

Chameleon (early fusion, shared vocab):
- loss เดียว decoder เดียว
- generate output แบบผสมโมดัลได้
- tokenizer คือเพดานคุณภาพ
- แพง: ต้องรัน VQ-VAE decoder ทุกครั้งที่ generate ภาพในเส้นทาง inference

BLIP-2 / LLaVA (late fusion, separate towers):
- รับภาพเข้า ส่งข้อความออกอย่างเดียว
- ใช้ LLM ที่เทรนมาแล้วซ้ำได้
- ไม่มีคอขวดของ tokenizer สำหรับการเข้าใจภาพ
- ถูก: forward pass เดียว

เลือกตามงาน ถ้าต้องการ generate ภาพ ให้เลือกตระกูล Chameleon ถ้าต้องการแค่การเข้าใจภาพ adapter VLM จะง่ายกว่า และใช้ compute จากโมเดลที่เทรนมาแล้วได้มากกว่า

### Fuyu และ AnyGPT

Fuyu (Adept, 2023) เป็นแนวทางที่ใกล้เคียงกัน มันข้าม vision encoder แยกไปเลย แล้วป้อน image patches ดิบผ่าน input projection ของ LLM ราวกับเป็น tokens โดยไม่ใช้ tokenizer ง่ายกว่า Chameleon แต่สูญเสียความสามารถ generate output ด้วยคลังคำศัพท์ร่วม

AnyGPT (Zhan et al., 2024) ขยาย Chameleon ให้ครอบคลุมสี่โมดัล ได้แก่ ข้อความ ภาพ เสียงพูด และดนตรี ใช้เทคนิค VQ-VAE แบบเดียวกันกับทุกโมดัล และใช้ transformer ร่วมกัน ได้ any-to-any generation จะอธิบายเพิ่มในบทเรียน 12.16

```figure
vq-codebook
```

## การใช้งาน (Use It)

`code/main.py` สร้างโมเดล early-fusion แบบ end-to-end ขนาดเล็ก ประกอบด้วย

- quantizer แบบ VQ-VAE ขนาดเล็ก ที่แปลง patch ขนาด 8x8 เป็นดัชนี codebook (K=16)
- คลังคำศัพท์ร่วม ได้แก่ (text ids 0..31) + (image ids 32..47) + (separators 48, 49)
- autoregressive decoder แบบจำลอง (bigram table) ที่เทรนบน synthetic captions และลำดับ image tokens
- loop การ sampling ที่ปล่อย text tokens กับ image tokens สลับกันไป เมื่อได้ prompt

โค้ดตั้งใจให้ transformer เล็กมาก (bigrams) เพื่อให้คุณติดตามการไหลของสัญญาณตั้งแต่ต้นจนจบได้

## การส่งมอบผลงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-tokenizer-vs-adapter-picker.md` เมื่อได้ product spec (เข้าใจอย่างเดียว หรือเข้าใจและ generate, คุณภาพภาพที่ต้องการ, งบประมาณค่าใช้จ่าย) มันจะเลือกระหว่าง Chameleon-family (early fusion) กับ LLaVA-family (late fusion) และให้เหตุผลด้วยกฎอย่างง่ายเชิงปริมาณ

## แบบฝึกหัด (Exercises)

1. Chameleon ใช้ K=8192 codebook entries และ 1024 tokens ต่อภาพ 512x512 ประมาณอัตราการบีบอัดเมื่อเทียบกับภาพ RGB 24-bit ภาพนี้เป็นแบบ lossy หรือไม่ สูญเสียมากแค่ไหน

2. ภาพ 4K (3840x2160) ที่ความหนาแน่นของ VQ-VAE เท่าเดิมจะได้กี่ image tokens โมเดลแบบ Chameleon จะ generate ภาพ 4K ในการเรียก inference ครั้งเดียวได้หรือไม่ อะไรพังก่อน ระหว่าง context, คุณภาพของ tokenizer หรือ KV cache

3. เขียน QK-Norm ด้วย pure Python กำหนด query และ key ขนาด 64 มิติ แสดง dot product ก่อนและหลัง LayerNorm ทำไมการควบคุมขนาดจึงสำคัญเมื่อโมเดลลึก

4. อ่าน Chameleon Section 2.3 เรื่องความเสถียรของการเทรน อธิบายความล้มเหลวที่แน่ชัดซึ่ง paper สังเกตพบที่ขนาด 34B เมื่อไม่มี QK-Norm "norm explosion" มีลักษณะเฉพาะอย่างไร

5. ขยาย decoder จำลองให้ตอบกลับแบบผสมโมดัลเมื่อได้ prompt ที่เป็นข้อความอย่างเดียว วัดว่าโมเดลเลือกภาพก่อนหรือข้อความก่อนบ่อยแค่ไหน เมื่อการกระจายของข้อมูลที่ใช้เทรนเป็น 60% ข้อความก่อน / 40% ภาพก่อน
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| Early fusion | "โทเค็นที่รวมเป็นหนึ่ง" | ภาพที่ถูกแปลงเป็นโทเค็นแบบ discrete ซึ่งใช้ vocabulary เดียวกับ transformer ตั้งแต่ขั้นแรก |
| VQ-VAE | "ตัวทำโทเค็นภาพ" | CNN + ViT + codebook ที่แมปภาพเป็นดัชนีจำนวนเต็มที่ transformer ทำนายได้ |
| Shared vocabulary | "หนึ่งพจนานุกรม" | ช่องว่าง ID โทเค็นเดียวที่ครอบคลุมข้อความ ภาพ และตัวคั่น modality |
| QK-Norm | "ตัวทำให้ attention เสถียร" | LayerNorm ที่ใช้กับ query และ key ก่อนนำมาคูณจุด ป้องกันไม่ให้ norm พุ่งสูงผิดปกติ |
| Mixed-modality generation | "ผลลัพธ์ทั้งข้อความและภาพ" | inference ที่สร้างโทเค็นข้อความและภาพสลับกันได้เองในรอบเดียว |
| Codebook size | "K รายการ" | จำนวน vector แบบ discrete ที่ VQ-VAE ใช้ควอนไทซ์ได้ เป็นการแลกการบีบอัดกับความเที่ยงตรง |
| Tokenizer ceiling | "ขีดจำกัดการสร้างกลับ" | PSNR ที่ดีที่สุดที่ถอดรหัสจาก VQ token ได้ ซึ่งกำหนดคุณภาพภาพของโมเดล |

## การอ่านเพิ่มเติม (Further Reading)

- [ทีม Chameleon — Chameleon: Mixed-Modal Early-Fusion Foundation Models (arXiv:2405.09818)](https://arxiv.org/abs/2405.09818)
- [Aghajanyan et al. — CM3 (arXiv:2201.07520)](https://arxiv.org/abs/2201.07520)
- [Yu et al. — CM3Leon (arXiv:2309.02591)](https://arxiv.org/abs/2309.02591)
- [Zhan et al. — AnyGPT (arXiv:2402.12226)](https://arxiv.org/abs/2402.12226)
- [Adept — บล็อก Fuyu-8B (adept.ai)](https://www.adept.ai/blog/fuyu-8b)
