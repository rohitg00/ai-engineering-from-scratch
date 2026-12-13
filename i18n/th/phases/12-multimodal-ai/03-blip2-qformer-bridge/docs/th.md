# จาก CLIP ถึง BLIP-2 — Q-Former ในฐานะ modality bridge (From CLIP to BLIP-2 — Q-Former as Modality Bridge)

> CLIP จับคู่ image กับ text ได้ แต่สร้าง caption, ตอบคำถาม หรือสนทนาไม่ได้ BLIP-2 (Salesforce, 2023) แก้ปัญหานี้ด้วย bridge ขนาดเล็กที่เทรนได้: learnable query vector 32 ตัวทำ cross-attention กับ features ของ frozen ViT แล้วต่อเข้า input stream ของ frozen LLM โดยตรง bridge ขนาด 188M parameters เชื่อม ViT-g/14 เข้ากับ frozen LLM ที่ใหญ่ถึง 11B อย่าง Flan-T5-XXL ทุก adapter-based VLM จนถึงปี 2026 — MiniGPT-4, InstructBLIP และญาติของ LLaVA — ล้วนเป็นรุ่นลูกของมัน บทเรียนนี้อ่านสถาปัตยกรรมของ Q-Former อธิบายการเทรนสองขั้น และสร้างเวอร์ชันย่อที่ป้อน visual tokens เข้า frozen text decoder

**Type:** Build
**Languages:** Python, TypeScript (stdlib, cross-attention + learnable-query demo)
**Prerequisites:** Phase 12 · 02 (CLIP), Phase 7 (Transformers)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไม bottleneck ที่เทรนได้ ระหว่าง vision encoder ที่ frozen กับ LLM ที่ frozen จึงดีกว่า end-to-end finetuning ทั้งในแง่ต้นทุนและความเสถียร
- เขียน cross-attention block ที่ชุด learnable queries จำนวนคงที่ทำ attention กับ image features ภายนอก
- ไล่ขั้นตอน pretraining สองขั้นของ BLIP-2: representation (ITC + ITM + ITG) แล้วตามด้วย generative (LM loss กับ frozen decoder)
- เปรียบเทียบ Q-Former กับ MLP projector แบบเรียบง่ายที่ LLaVA ใช้ และอธิบายว่าแต่ละแบบเหมาะกับสถานการณ์ใด

## ปัญหา (The Problem)

คุณมี frozen ViT ที่ให้ patch tokens 256 ตัว แต่ละตัวมี dim 1408 ต่อหนึ่งภาพ และมี frozen LLM ขนาด 7B ที่รับ token embeddings dim 4096 bridge ที่ตรงไปตรงมาที่สุดคือ linear layer จาก 1408 เป็น 4096 ซึ่งใช้ได้ แต่การป้อน patch tokens ทั้ง 256 ตัวเข้า context ของ LLM ทำให้เสีย 256 tokens เพิ่มต่อหนึ่งภาพ ถ้าเป็น batch ขนาด 32 ภาพ โมดัลภาพก็กิน 8192 tokens ไปเฉย ๆ

คำถามของ BLIP-2 คือ: บีบการแทนค่าภาพจาก 256 tokens ให้เหลือน้อยกว่ามาก (เช่น 32) ได้ไหม โดยที่ยังเก็บข้อมูลพอให้ LLM สร้าง caption ตอบคำถาม และให้เหตุผลเกี่ยวกับภาพได้ และเทรน bridge นี้โดยไม่แตะ backbone ที่ frozen ไว้ ทำให้ต้นทุนการเทรนเหลือแค่พารามิเตอร์ของ bridge ได้ไหม

คำตอบคือ Q-Former: learnable "query" vectors 32 ตัวที่ทำ cross-attention กับ patch tokens ของ ViT ให้สรุปภาพ 32 tokens ที่ LLM นำไปใช้ต่อได้ รวม 188M parameters เทรนด้วย contrastive, matching และ generative objectives ก่อนที่จะแตะ LLM เลย

## แนวคิด (The Concept)

### Learnable queries

เคล็ดลับหลักของ Q-Former คือ แทนที่จะให้ text tokens ของ LLM ทำ attention กับ image patches ให้นำ learnable query vectors ชุดใหม่ 32 ตัวมาทำ attention กับ image patches แทน `Q` queries เป็นพารามิเตอร์ของโมเดล เรียนรู้ระหว่างการเทรน และ queries 32 ตัวชุดเดิมถูกใช้กับทุกภาพ

หลังจาก cross-attention แต่ละ query จะถือสรุปแบบบีบอัดของภาพไว้ เช่น "อธิบายวัตถุหลัก", "อธิบายฉากหลัง", "นับจำนวนวัตถุ" ฯลฯ อย่างไรก็ตาม queries ไม่ได้เชี่ยวชาญด้าน semantic labels ตามตัวอักษร พวกมันเรียนรู้รูปแบบการเข้ารหัสใดก็ตามที่ทำให้ loss ของงานปลายทางลดลง

### สถาปัตยกรรม

Q-Former เป็น transformer ขนาดเล็ก (12 layers, ราว 100M parameters) ที่มีสองเส้นทาง:

1. Query path: query vectors 32 ตัวผ่าน self-attention (ระหว่างกันเอง) จากนั้น cross-attention กับ patch tokens ของ frozen ViT แล้วผ่าน FFN
2. Text path: text encoder แบบ BERT ใช้ self-attention และ FFN ร่วมกับ query path โดย text path ปิด cross-attention

ตอนเทรนทั้งสองเส้นทางทำงานพร้อมกัน queries กับ text โต้ตอบกันผ่าน self-attention ที่ใช้ร่วมกัน ทำให้ queries ปรับตามข้อความได้สำหรับงานที่ต้องการ (ITM, ITG) ส่วนตอน inference สำหรับส่งต่อให้ VLM มีเพียง queries ที่ไหลผ่าน ได้ visual tokens 32 ตัว

### การเทรนสองขั้น

BLIP-2 pretrain ผ่านสองขั้น:

Stage 1: representation learning (ไม่มี LLM) มีสาม loss:
- ITC (image-text contrastive): contrastive แบบ CLIP ระหว่าง pooled query tokens กับ CLS token ของ text
- ITM (image-text matching): binary classifier ว่าคู่ image-text นี้ตรงกันหรือไม่ ใช้ hard-negative mining
- ITG (image-grounded text generation): causal LM head บน text ที่ขึ้นกับ queries บังคับให้ queries เข้ารหัสเนื้อหาที่ text สร้างขึ้นได้

มีเพียง Q-Former ที่เทรน ViT ถูก frozen ไม่มี LLM เกี่ยวข้อง

Stage 2: generative learning แนบ frozen LLM เข้ามา (OPT-2.7B หรือ Flan-T5-XL ฯลฯ) ฉาย query outputs 32 ตัวไปยัง embedding dim ของ LLM ด้วย linear layer เล็ก ๆ แล้วนำไปต่อหน้า text prompt เทรนเฉพาะ linear projection กับ Q-Former ด้วย LM loss บนลำดับที่ต่อกันของ prompt + image + caption

หลัง stage 2 Q-Former พร้อม projection คือ visual adapter ทั้งชุด ตอน inference: image → ViT → Q-Former → linear proj → ต่อหน้า text → frozen LLM สร้าง output

### เศรษฐศาสตร์ของ parameters

BLIP-2 ที่ใช้ ViT-g/14 (1.1B, frozen) + OPT-6.7B (6.7B, frozen) + Q-Former (188M, เทรน) รวมเป็น 8B โดยเทรนเพียง 188M Q-Former มีประมาณ 2.4% ของ parameters ทั้งสแต็ก ต้นทุนการเทรนสะท้อนเรื่องนี้: ใช้เวลาหลายวันบน A100 จำนวนหยิบมือ เทียบกับหลายสัปดาห์สำหรับ end-to-end

คุณภาพ: BLIP-2 เท่าหรือดีกว่า Flamingo-80B ในงาน zero-shot VQA ขณะที่เล็กกว่า 50 เท่า bridge ใช้ได้จริง

### InstructBLIP และ Q-Former ที่รับรู้คำสั่ง

InstructBLIP (2023) ขยาย Q-Former ด้วย input เพิ่มเติม คือตัวข้อความคำสั่งเอง ตอน cross-attention queries เข้าถึงทั้ง image patches และคำสั่ง queries จึงปรับให้เข้ากับแต่ละคำสั่งได้ ("นับรถ", "อธิบายอารมณ์ของฉาก") แทนที่จะเรียนรู้การสรุปแบบคงที่ชุดเดียว ได้ผลเพิ่มขึ้นบน held-out tasks

### MiniGPT-4 และแนวทาง projector-only

MiniGPT-4 เก็บ Q-Former ไว้ แต่เทรนเฉพาะ output linear projection และ freeze ทุกอย่างอื่น ถูกกว่า แต่แลกมาด้วยคุณภาพ เพราะ queries เป็นของ BLIP-2 ไม่ใช่ของคุณ เหมาะกับการทดลองเร็ว ๆ แต่ไม่ใช่สถาปัตยกรรมที่ดีที่สุด

### ทำไม LLaVA จึงเลือกแบบเรียบง่ายกว่า

LLaVA (2023, Lesson 12.05) แทนที่ Q-Former ด้วย MLP สองชั้นธรรมดาที่ฉาย patch tokens ของ ViT ทุกตัวเข้าสู่พื้นที่ของ LLM ได้ 576 tokens ต่อภาพสำหรับ grid ขนาด 24x24 ทั้งหมดป้อนเข้า LLM การบีบอัดแย่กว่า แต่ LLM ได้ทำ attention กับ patches ดิบ ตอนนั้นแนวทางนี้เป็นที่ถกเถียง แต่ภายในปลายปี 2023 มันกลายเป็นแนวทางหลัก เพราะ visual instruction data (LLaVA-Instruct-150k) พิสูจน์ว่า MLP เทรนให้เก็บสัญญาณได้พอ ข้อแลกเปลี่ยนคือ context ของ LLaVA เต็มเร็วกว่า แต่ขยายไปสู่ multi-image และ video ได้อย่างเป็นธรรมชาติ

ถึงปี 2026 วงการแยกออกเป็นสองทาง Q-Former ยังอยู่ในที่ที่งบ token สำคัญ (video ยาว, ภาพจำนวนมาก) ส่วน MLP projector ครองพื้นที่ที่คุณภาพต่อ token ดิบเป็นเรื่องหลัก

### Gated cross-attention: Flamingo บรรพบุรุษ

Flamingo (Lesson 12.04) มาก่อน BLIP-2 และใช้แนวคิด cross-attention เดียวกัน แต่ทำที่ทุก layer ของ frozen LLM ไม่ใช่เป็น bridge เดียว BLIP-2 แสดงให้เห็นว่าบีบอัดให้เหลือแค่ input layer ก็ยังใช้ได้ Gemini และ Idefics ผสมทั้งสองแนว: interleaved input tokens รวมกับ gated cross-attention แบบเลือกได้สำหรับ in-context few-shot

### ลูกหลานปี 2026

- Q-Former: BLIP-2, InstructBLIP, MiniGPT-4 และ video-language models ส่วนใหญ่ เพราะเรื่องงบ token
- Perceiver resampler: ตัวแปรของ Flamingo (Lesson 12.04); ตระกูล Idefics, Eagle, OmniMAE
- MLP projector: LLaVA, LLaVA-NeXT, LLaVA-OneVision, Cambrian-1
- Attention pool: VILA, PaliGemma

ทั้งสี่แบบใช้ได้ทั้งหมด คำถามที่ตัดสินคือคุณถูกจำกัดด้วยงบ token หรือด้วยคุณภาพต่อ token

```figure
modality-projection
```

## ลองใช้งาน (Use It)

`code/main.py` สร้าง cross-attention แบบ Q-Former ด้วย stdlib:

1. จำลอง image patch tokens 256 ตัว (dim 128)
2. สร้าง learnable queries 32 ตัว (dim 128)
3. รัน scaled-dot-product cross-attention (Q จาก queries, K/V จาก patches)
4. ฉายไปยัง LLM-dim (512) ด้วย linear layer
5. ได้ output เป็น visual tokens 32 ตัวที่ LLM ใช้ได้ทันที

คำนวณทั้งหมดด้วย pure Python (nested loops บน vectors) เป็นของเล่นแต่รูปร่างถูกต้อง พิมพ์ attention-weight matrix ออกมาด้วย เพื่อให้เห็นว่าแต่ละ query ดึงข้อมูลจาก patches ตัวไหน

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-modality-bridge-picker.md` เมื่อได้รับการตั้งค่า VLM เป้าหมาย (จำนวน token ของ vision encoder, งบ context ของ LLM, ข้อจำกัดในการ deploy, เป้าหมายคุณภาพ) จะแนะนำว่าควรใช้ Q-Former, MLP หรือ Perceiver resampler พร้อมเหตุผลสั้น ๆ และประมาณจำนวน parameters ของ bridge แต่ละแบบ

## แบบฝึกหัด (Exercises)

1. เขียน cross-attention block ใน PyTorch ตรวจสอบว่าเมื่อมี queries 32 ตัวและ keys/values 256 ตัว attention-weight matrix มีขนาด 32 x 256 และผลรวมของแต่ละแถวเท่ากับ 1 หลัง softmax

2. ใน BLIP-2 stage 1 Q-Former รัน loss สามตัวพร้อมกัน: ITC, ITM, ITG เขียน forward signature ของแต่ละตัวเป็น pseudo-code ตัวไหนต้องให้ text encoder path ทำงานอยู่

3. เปรียบเทียบจำนวน parameters: Q-Former (12 layers, hidden 768) กับ MLP projector สองชั้น (1408 → 4096, สองชั้น) ที่ขนาด LLM เท่าไรที่ต้นทุน 188M ของ Q-Former คืนทุนด้วยประสิทธิภาพการเทรน

4. อ่านส่วนที่ 3.2 ของ BLIP-2 paper (arXiv:2301.12597) เรื่องการ initialize Q-Former อธิบายว่าทำไมการ initialize จาก BERT-base (ไม่ใช่สุ่ม) ช่วยให้ convergence เร็วขึ้น

5. สำหรับวิดีโอยาว 10 นาที ที่ sample ที่ 1 FPS ได้ 60 เฟรม คำนวณต้นทุน token ต่อเฟรมในกรณี (Q-Former → 32 tokens/เฟรม) เทียบกับ (MLP projector → 576 tokens/เฟรม) แต่ละ bridge ใส่เฟรมได้กี่เฟรมใน context window 128k tokens ของ LLM ก่อนที่ prompt text จะเหลือที่ว่างเลย
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Q-Former | "transformer สำหรับ query" | transformer ขนาดเล็กที่มี learnable query vector 32 ตัว ซึ่งทำ cross-attention กับ feature ของ ViT ที่ frozen |
| Learnable queries | "soft prompt สำหรับ vision" | ชุดพารามิเตอร์คงที่ที่ทำหน้าที่เป็นฝั่ง query ของ cross-attention เรียนรู้ต่อโมเดล และใช้ร่วมกันกับทุก input |
| Cross-attention | "Q มาจากตรงนี้ K/V มาจากตรงนั้น" | attention ที่ query, key และ value มาจากแหล่งต่างกัน เป็นวิธีที่ query ดึงข้อมูลจาก patch ของ ViT |
| ITC | "image-text contrastive" | loss แบบ CLIP ที่ใช้กับ pooled query ของ Q-Former เทียบกับ CLS ของข้อความ |
| ITM | "image-text matching" | binary classifier บนคู่ที่ผ่านการขุด hard negative บังคับให้ query แยกความไม่ตรงกันในระดับละเอียดได้ |
| ITG | "image-grounded text generation" | loss ของ causal LM ที่ข้อความถูกสร้างขึ้นโดยขึ้นกับ query บังคับให้ query เข้ารหัสเนื้อหาที่ถอดเป็นข้อความได้ |
| Two-stage pretraining | "เรียนรู้ representation ก่อนแล้วค่อย generative" | ขั้นที่ 1 เทรน Q-Former เพียงอย่างเดียว (ITC/ITM/ITG) ขั้นที่ 2 ต่อ frozen LLM และเทรนเฉพาะ projection + Q-Former |
| Frozen backbone | "ห้าม fine-tune" | น้ำหนักของ vision encoder และ LLM ถูกตรึงไว้ มีเพียง bridge เท่านั้นที่เทรน |
| Projection head | "linear ไปยังมิติของ LLM" | linear layer สุดท้ายที่แมป output ของ Q-Former ไปยังมิติ embedding ของ LLM |
| Perceiver resampler | "เวอร์ชันของ Flamingo" | cross-attention แบบ learnable-query ที่คล้ายกัน Flamingo รันมันหนึ่งครั้งต่อภาพเพื่อสร้าง latent ที่คงที่ แล้วอ่านค่าเหล่านั้นผ่าน gated cross-attention ในทุก LLM layer |

## อ่านเพิ่มเติม (Further Reading)

- [Li et al. — BLIP-2 (arXiv:2301.12597)](https://arxiv.org/abs/2301.12597) — เปเปอร์หลัก
- [Li et al. — BLIP (arXiv:2201.12086)](https://arxiv.org/abs/2201.12086) — รุ่นก่อนหน้าที่มี ITC/ITM/ITG ครบชุด
- [Li et al. — ALBEF (arXiv:2107.07651)](https://arxiv.org/abs/2107.07651) — "align before fuse" ต้นแบบเชิงแนวคิดของการเทรนขั้นที่ 1
- [Dai et al. — InstructBLIP (arXiv:2305.06500)](https://arxiv.org/abs/2305.06500) — Q-Former ที่รับรู้คำสั่ง (instruction-aware)
- [Zhu et al. — MiniGPT-4 (arXiv:2304.10592)](https://arxiv.org/abs/2304.10592) — แนวทางที่ใช้เฉพาะ projector
- [Jaegle et al. — Perceiver IO (arXiv:2107.14795)](https://arxiv.org/abs/2107.14795) — สถาปัตยกรรมทั่วไปสำหรับ cross-attention แบบ learnable-query
