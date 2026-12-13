# Emu3: การทำนาย Next-Token สำหรับการสร้างภาพและวิดีโอ (Emu3: Next-Token Prediction for Image and Video Generation)

> Emu3 ของ BAAI (Wang et al., กันยายน 2024) คือผลงานปี 2024 ที่น่าจะจบการถกเถียงระหว่าง diffusion กับ autoregressive ได้ โมเดล transformer แบบ decoder-only สไตล์ Llama ตัวเดียว เทรนด้วยวัตถุประสงค์ next-token-prediction อย่างเดียว บน vocabulary ร่วมที่ประกอบด้วยข้อความ + image token แบบ VQ + video token แบบ 3D VQ ผลคือเอาชนะ SDXL ในการสร้างภาพ และเอาชนะ LLaVA-1.6 ในด้านการรับรู้ ไม่มี CLIP loss ไม่มี diffusion schedule ใช้ classifier-free guidance ตอน inference เพื่อคุณภาพ แต่วัตถุประสงค์การเทรนหลักคือ next-token prediction พร้อม teacher forcing ตีพิมพ์ใน Nature บทเรียนนี้อ่านแนวคิดของ Emu3 ว่าทำไม tokenizer ที่ดีกว่าบวกกับขนาดที่ใหญ่ขึ้นก็เพียงพอแล้ว และเปรียบเทียบกับแนวทาง diffusion

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, 3D video tokenizer math + autoregressive sampler skeleton)
**Prerequisites:** Phase 12 · 11 (Chameleon)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไมวัตถุประสงค์ next-token แบบ loss เดียวของ Emu3 จึงใช้ได้ผล ทั้งที่มีความเชื่อกันมานานว่าต้องใช้ diffusion จึงจะได้คุณภาพภาพ
- อธิบาย 3D video tokenizer ว่า codebook แบบ spatiotemporal VQ หน้าตาเป็นอย่างไร และทำไม patch จึงครอบคลุมเวลาด้วย
- เปรียบเทียบ Emu3 กับ Stable Diffusion XL ในด้าน (ต้นทุนการคำนวณตอนเทรน, ต้นทุน inference, เพดานคุณภาพ)
- ระบุบทบาททั้งสามที่โมเดล Emu3 ตัวเดียวกันทำได้: Emu3-Gen (สร้างภาพ), Emu3-Chat (การรับรู้), Emu3-Stage2 (สร้างวิดีโอ)

## ปัญหา (The Problem)

ความเชื่อที่ยอมรับกันตลอดปี 2024 คือการสร้างภาพต้องใช้ diffusion เหตุผลคือ discrete image token สูญเสียข้อมูลมากเกินไปจนสร้างรายละเอียดกลับคืนมาไม่ได้ และการสุ่มแบบ autoregressive ทำให้ error สะสมข้ามหลักพัน token Stable Diffusion, DALL-E 3, Imagen และ Midjourney ล้วนใช้ diffusion ในรูปแบบใดรูปแบบหนึ่ง Chameleon (บทเรียน 12.11) ทำให้ข้อความนี้สั่นคลอนได้บางส่วนในระดับขนาดเล็ก แต่คุณภาพยังไม่ทัดเทียม SDXL

Emu3 เข้าชนข้อโต้แย้งนี้ตรงๆ ข้อเสนอคือ visual tokenizer ที่ดีกว่า + ขนาดที่มากพอ + loss แบบ next-token = การสร้างภาพที่เอาชนะ diffusion ได้ โดยใช้โมเดลเดียวกันที่ทำงานการรับรู้ได้ด้วย

ตอนที่ตีพิมพ์ แนวทางนี้เป็นที่ถกเถียงมาก ผ่านมาสองปี ตระกูลโอเพนซอร์สสำหรับการสร้างแบบรวมศูนย์ (Emu3, Show-o, Janus-Pro, Transfusion) กลายเป็นแนวทางหลักของงานวิจัย ส่วนโมเดล frontier ระดับ production ดูเหมือนจะใช้รูปแบบใดรูปแบบหนึ่งของแนวทางนี้

## แนวคิดหลัก (The Concept)

### Tokenizer ของ Emu3

ส่วนประกอบสำคัญคือ visual tokenizer Emu3 เทรน IBQ-class tokenizer ที่กำหนดเอง (Inverse Bottleneck Quantizer, ตระกูล SBER-MoVQGAN) โดยลดความละเอียดลง 8x8 ต่อหนึ่ง token ภาพ 512x512 จะกลายเป็น 64x64 = 4096 token ที่ codebook ขนาด 32768

ตัวเลขนี้มากกว่า Chameleon ซึ่งใช้ 1024 token ต่อภาพ 512x512 ที่ K=8192 ทั้งสองแกน คือมี token มากขึ้นสี่เท่าและ codebook ใหญ่ขึ้นสี่เท่า ความจุที่เพิ่มขึ้นนี้ทำให้การสร้างภาพกลับคืนมามีคุณภาพดีขึ้น ตัวชี้วัดสำคัญคือ PSNR ของการสร้างกลับคืนที่ 30.5 dB ซึ่งสูสีกับ continuous latent space ของ Stable Diffusion ที่ 32 dB

สำหรับวิดีโอ 3D VQ tokenizer จะเข้ารหัส spatiotemporal patch (4 เฟรม x 8x8 พิกเซล) ให้เป็นจำนวนเต็มหนึ่งค่า คลิป 4 วินาทีที่ 8 FPS มี 32 เฟรม และที่ความละเอียด 256x256 พร้อมลดความละเอียดเชิงพื้นที่ 8x และเชิงเวลา 4x จำนวน token คือ (256/8) * (256/8) * (32/4) = 32 * 32 * 8 = 8,192 token

คุณภาพของ tokenizer คือเพดานของระบบ ส่วนหนึ่งของผลงาน Emu3 คือการเทรน tokenizer ที่ดีมากตัวหนึ่ง

### การเทรนด้วย loss เดียว

Emu3 ใช้วัตถุประสงค์เดียว คือ next-token prediction บน vocabulary ที่ใช้ร่วมกันระหว่าง text token, image token แบบ 2D และ video token แบบ 3D ระหว่างการเทรนมีการคูณน้ำหนักด้วยตัวคูณเฉพาะแต่ละ modality เพื่อปรับสมดุลสัดส่วนการมีส่วนร่วม แต่ฟังก์ชัน loss เหมือนกันทุกตัว

เทรนด้วยข้อมูลผสมดังนี้:
- สร้างภาพ: `<text caption> <image> image_tokens </image>`
- การรับรู้ภาพ: `<image> image_tokens </image> <question> text_tokens`
- สร้างวิดีโอ: `<text caption> <video> video_tokens </video>`
- การรับรู้วิดีโอ: คล้ายกัน
- ข้อความล้วน: NTP มาตรฐาน

โมเดลเรียนรู้เองว่าเมื่อไรควรส่ง image token และเมื่อไรควรส่ง text token จาก distribution ของข้อมูล การสร้างภาพเกิดขึ้นเพราะโมเดลทำนาย image token หลังแท็ก `<image>`

### Classifier-free guidance และ temperature

การสร้างภาพแบบ autoregressive ดีขึ้นมากเมื่อใช้ classifier-free guidance (CFG) ตอน inference Emu3 ใช้วิธีนี้ โดยสร้างผลลัพธ์สองครั้ง ครั้งแรกใช้คำบรรยายเต็ม ครั้งที่สองใช้คำบรรยายว่าง แล้วผสม logit ทั้งสองด้วย guidance weight (ค่าทั่วไปอยู่ระหว่าง 3.0-7.0) นี่คือเทคนิค CFG เดียวกับที่ diffusion ใช้ นำมาปรับใช้กับการตั้งค่าแบบ autoregressive

Temperature สำคัญ ถ้าสูงเกินไปจะเกิด artifact ถ้าต่ำเกินไปจะเกิด mode collapse temperature ที่ Emu3 แนะนำคือ 1.0 สำหรับการรับรู้ และ 0.8 สำหรับการสร้างภาพ

### สามบทบาท หนึ่งโมเดล

Emu3 มาพร้อมสาม API ที่ทำหน้าที่ต่างกัน แต่ใช้ชุดน้ำหนักพื้นฐานชุดเดียวกัน:

- Emu3-Gen การสร้างภาพ รับ text ส่ง image token ออกมา
- Emu3-Chat VQA และการเขียนคำบรรยาย รับภาพ (token) ส่ง text ออกมา
- Emu3-Stage2 การสร้างวิดีโอและ VQA ของวิดีโอ รับ text หรือวิดีโอ ส่ง text หรือวิดีโอออกมา

ไม่มี task-specific head มีเพียง prompt template ที่ต่างกัน และ checkpoint เดียวกัน

### Benchmark

จากเอกสาร Emu3 (กันยายน 2024):

- การสร้างภาพ: เอาชนะ SDXL ใน FID บน MJHQ-30K (5.4 เทียบกับ 5.6), GenEval โดยรวม (0.54 เทียบกับ 0.55 ซึ่งเป็นเสมอทางสถิติ) และคะแนนรวมของ Deep-Eval ที่เท่ากัน
- การรับรู้ภาพ: ตามหลัง LLaVA-1.6 ใน VQAv2 (75.1 เทียบกับ 81.8) และ MMMU (31.6 เทียบกับ 35.1) แต่เอาชนะใน SEED-Bench, OCRBench และ ChartQA
- การสร้างวิดีโอ: คุณภาพคลิป 4 วินาทีที่ FVD แข่งขันได้กับโมเดลยุค Sora ที่มีการวัดผลแบบสาธารณะ

ผลลัพธ์ไม่ได้ชนะทุกด้าน Emu3 แลกคะแนนด้านหนึ่งเพื่อให้อีกด้านหนึ่งดีขึ้น แต่ข้อเรียกร้องที่ว่า "next-token prediction คือทั้งหมดที่ต้องใช้" นั้นยืนได้ดีข้ามหลาย modality

### ต้นทุนการคำนวณ

Emu3 เป็นโมเดลขนาด 8B พารามิเตอร์ เอกสารไม่ได้เผยแพร่จำนวน GPU-hour ทั้งหมด เพื่อเทียบขนาด การเทรน pretraining ของ Llama-2-7B ใช้ประมาณ 184k A100 GPU-hour หรือราว 21 GPU-year โมเดล diffusion เช่น Stable Diffusion 3 ใช้งบประมาณใกล้เคียงกัน แต่ต้องใช้ text encoder แยกและ pipeline ที่ซับซ้อนกว่า

ตอน inference Emu3 ช้ากว่า SDXL ต่อภาพ: 4096 image token ที่ 30 tok/s ใช้เวลาประมาณ 2 นาทีต่อภาพ 512x512 เทียบกับ 2-5 วินาทีของ SDXL Speculative decoding และการปรับ KV-cache ช่วยลดช่องว่างนี้ แต่ไม่ได้ปิดช่องว่างทั้งหมด การสร้างภาพแบบ autoregressive ใช้การคำนวณสูง นี่คือ trade-off ที่เป็นอยู่

### ทำไมเรื่องนี้จึงสำคัญ

ผลงานเชิงลึกของ Emu3 อยู่ที่แนวคิด ถ้า next-token prediction ขยายขนาดได้จนเทียบเท่า diffusion ในการสร้างภาพ เส้นทางโมเดลรวมศูนย์ (loss เดียว backbone เดียว ใช้ได้กับทุก modality) ก็เป็นไปได้จริง โมเดลในอนาคตจะไม่ต้องใช้ text encoder แยก ไม่ต้องใช้ diffusion scheduler แยก ไม่ต้องใช้ VAE แยก มี transformer ตัวเดียว tokenizer หนึ่งตัวต่อ modality และการขยายขนาด

Show-o, Janus-Pro และ InternVL-U ต่อยอดหรือท้าทายแนวคิดนี้ ห้องปฏิบัติการจีน (BAAI, DeepSeek) เผยแพร่งานในทิศทางนี้อย่างจริงจังกว่าห้องปฏิบัติการในสหรัฐฯ ตลอดปี 2025

```figure
l5-emu3-next-token
```

## ลองใช้งาน (Use It)

`code/main.py` สร้างโค้ดตัวอย่างสองส่วน:

- เครื่องคำนวณจำนวน token ของ VQ แบบ 2D เทียบกับ 3D: รับค่า (resolution, patch, clip_length, FPS) แล้วคำนวณจำนวน token ของภาพเทียบกับวิดีโอ
- ตัวสุ่ม image-token แบบ autoregressive พร้อม classifier-free guidance ที่ temperature ที่กำหนด

การเขียน CFG ตรงตามสูตรของ Emu3 คือผสม logit แบบมีเงื่อนไขและไม่มีเงื่อนไขด้วย guidance weight

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-token-gen-cost-analyzer.md` เมื่อรับสเปกผลิตภัณฑ์การสร้าง (ภาพหรือวิดีโอ, resolution เป้าหมาย, ระดับคุณภาพ, งบ latency) มันจะคำนวณจำนวน token, ต้นทุน inference และเลือกว่าควรใช้ตระกูล Emu3 หรือ diffusion

## แบบฝึกหัด (Exercises)

1. Emu3 ใช้ 4096 token ต่อภาพ 512x512 ที่การลดความละเอียด 8x8 จงคำนวณค่าที่เทียบเท่าสำหรับ 1024x1024 และ 2048x2048 แล้ว latency ของ inference เปลี่ยนไปอย่างไร
2. อ่านหัวข้อ 3.3 ของ Emu3 เรื่อง video tokenizer อธิบายรูปร่าง patch ของ 3D VQ และเหตุผลที่มันครอบคลุม 4 เฟรม x 8x8 พิกเซล แทนที่จะเป็นเฟรมเดียว
3. Classifier-free guidance weight 5.0 เทียบกับ 3.0 ให้ผลต่อภาพอย่างไร ไล่คณิตศาสตร์ใน `code/main.py` ให้ดู
4. คำนวณ FLOP ของการเทรน Emu3 (8B) ที่สมมติ 300B token แล้วเทียบกับ Stable Diffusion 3 อันไหนมีค่าเทรนแพงกว่า
5. Emu3 เอาชนะ SDXL ใน FID แต่แพ้ specialized VLM ใน VQAv2 จงอธิบายว่าทำไมแนวทาง unified-loss จึงแสดงจุดแข็งต่างจากโมเดลเฉพาะทาง ใน benchmark ที่ต่างกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงๆ |
|------|-----------------|------------------------|
| Next-token prediction | "NTP" | loss แบบ autoregressive มาตรฐาน: ทำนาย token[i+1] จาก token[0..i] ใช้ได้กับทุก modality เมื่อถูกแปลงเป็น token |
| IBQ tokenizer | "Inverse bottleneck quantizer" | ประเภทหนึ่งของ VQ-VAE ที่มี codebook ใหญ่กว่า (32768 ขึ้นไป) และการสร้างกลับคืนที่ดีกว่าของ Chameleon |
| 3D VQ | "Spatiotemporal quantizer" | codebook ที่ระบุด้วย (เวลา, แถว, คอลัมน์) หนึ่ง token ครอบคลุม 4 เฟรม x 8x8 พิกเซล |
| Classifier-free guidance | "CFG" | ผสม logit แบบมีเงื่อนไขและไม่มีเงื่อนไขด้วยค่าน้ำหนัก gamma ช่วยเพิ่มคุณภาพภาพตอน inference |
| Unified vocabulary | "Shared tokens" | text, image และ video ทั้งหมดดึงจาก integer space เดียวกัน โมเดลทำนาย modality ใดก็ได้ที่มาถัดไป |
| MJHQ-30K | "Image gen benchmark" | benchmark คุณภาพระดับ Midjourney ที่มี 30k prompt Emu3 รายงาน FID บนชุดนี้ |

## อ่านเพิ่มเติม (Further Reading)

- [Wang et al. — Emu3: การทำนาย Next-Token คือทั้งหมดที่ต้องใช้ (arXiv:2409.18869)](https://arxiv.org/abs/2409.18869)
- [Sun et al. — Emu: Generative Pretraining in Multimodality (arXiv:2307.05222)](https://arxiv.org/abs/2307.05222)
- [Liu et al. — LWM (arXiv:2402.08268)](https://arxiv.org/abs/2402.08268)
- [Yu et al. — MAGVIT-v2 (arXiv:2310.05737)](https://arxiv.org/abs/2310.05737)
- [Tian et al. — VAR (arXiv:2404.02905)](https://arxiv.org/abs/2404.02905)
