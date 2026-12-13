# Any-Resolution Vision: Patch-n'-Pack และ NaFlex (Any-Resolution Vision: Patch-n'-Pack and NaFlex)

> ภาพจริงไม่ได้เป็นสี่เหลี่ยมจัตุรัส 224x224 ใบเสร็จมีอัตราส่วน 1:3 แผนภูมิมี 16:9 ภาพสแกนทางการแพทย์อาจเป็น 4096x4096 ส่วนภาพหน้าจอมือถือมี 9:19.5 วิธีตอบของ VLM ก่อนปี 2024 คือ resize ทุกภาพให้เป็นสี่เหลี่ยมจัตุรัสคงที่ ซึ่งทิ้งสัญญาณที่ทำให้ OCR, การทำความเข้าใจเอกสาร และการ parse ฉากที่มีความละเอียดสูงทำงานได้ NaViT (Google, 2023) แสดงให้เห็นว่าสามารถ pack patch ที่มีความละเอียดต่างกันลงในหนึ่ง batch ของ transformer ได้ด้วย block-diagonal masking M-RoPE ของ Qwen2-VL (2024) ตัดตาราง positional แบบ absolute ทิ้งไปทั้งหมด AnyRes ของ LLaVA-NeXT แบ่งภาพความละเอียดสูงเป็นไทล์ย่อยเป็น base กับ sub-image ส่วน NaFlex ของ SigLIP 2 (2025) ตอนนี้เป็น encoder มาตรฐานสำหรับ VLM แบบโอเพนซอร์สที่ต้องการ checkpoint เดียวรองรับทุกอัตราส่วนภาพ บทเรียนนี้เขียน patch-n'-pack ตั้งแต่ต้นจนจบ

**Type:** Build
**Languages:** Python, TypeScript (stdlib, patch packer + block-diagonal mask)
**Prerequisites:** Phase 12 · 01 (ViT patches), Phase 12 · 05 (LLaVA)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- Pack patch จาก batch ของภาพที่มีความละเอียดต่างกันให้เป็น sequence เดียว และสร้าง block-diagonal attention mask
- เลือกระหว่าง AnyRes tiling (LLaVA-NeXT), NaFlex (SigLIP 2) และ M-RoPE (Qwen2-VL) ให้เหมาะกับงานหนึ่ง ๆ
- คำนวณงบประมาณ token สำหรับ OCR, แผนภูมิ และภาพถ่าย โดยไม่ต้อง resize
- ระบุความล้มเหลวสามแบบของการ resize เป็นสี่เหลี่ยมจัตุรัส ได้แก่ ตัวอักษรเบี้ยว เนื้อหาถูกตัด และ token ที่เสียไปกับ padding

## ปัญหา (The Problem)

Transformer ต้องการ sequence ส่วน batch คือการซ้อนกันของ sequence ที่มีความยาวเท่ากัน ถ้าภาพของคุณเป็น 224x224 คุณจะได้ patch token 196 ตัวทุกครั้ง ไม่ต้องใช้ padding และงานก็เสร็จ เทรนที่ 224 อินเฟอร์ที่ 224 และไม่ต้องคิดเรื่องความละเอียดอีกเลย

โลกความเป็นจริงไม่ได้เป็นแบบนั้น เอกสารเป็นแนวตั้ง (8.5x11 นิ้ว ประมาณ 2:3) ภาพหน้าจอแผนภูมิเป็นแนวนอน (16:9) ใบเสร็จสูงและแคบ (1:3) ภาพทางการแพทย์มักมีขนาด 2048x2048 หรือใหญ่กว่า ส่วนภาพหน้าจอมือถือเป็น 1170x2532 (0.46:1)

ตัวเลือกสามแบบก่อนปี 2024 และเหตุผลที่แต่ละแบบล้มเหลว:

1. resize เป็นสี่เหลี่ยมจัตุรัสคงที่ (224x224 หรือ 336x336) การบีบทำให้ตัวอักษรและใบหน้าผิดรูป การย่อขนาดทำลาย label ของแผนภูมิและเนื้อหาสำหรับ OCR เป็นแนวปฏิบัติมาตรฐานจนถึง LLaVA-1.5
2. crop ให้ได้อัตราส่วนคงที่ คุณจะทิ้งภาพส่วนใหญ่ และการเลือกตำแหน่ง crop ก็เป็นปัญหาด้าน vision ของตัวมันเองอีกชั้นหนึ่ง
3. pad ให้เท่ากับด้านที่ยาวที่สุด วิธีนี้แก้การผิดรูปได้ แต่สูญเสีย token มากกว่า 50% ให้กับ padding สำหรับภาพแนวตั้ง และ attention ที่มีค่าเชิงกำลังสองก็ต้องคำนวณบน pad token เหล่านั้นทั้งหมด

คำตอบในปี 2024-2025 คือให้ transformer กิน patch ที่ความละเอียดดั้งเดิมของภาพ และหาวิธี pack batch ที่มีรูปแบบหลากหลายให้เป็น sequence เดียวโดยไม่เสียการคำนวณ

## แนวคิด (The Concept)

### NaViT และ patch-n'-pack

NaViT (Dehghani et al., 2023) คือเปเปอร์ที่แสดงให้เห็นว่าวิธีนี้ใช้ได้ในระดับใหญ่ แนวคิดนี้ทำงานแบบกลไกดังนี้:

1. สำหรับแต่ละภาพใน batch ให้คำนวณ patch grid ตามความละเอียดดั้งเดิมที่ patch size ที่เลือก (เช่น 14)
2. ทำ patch ของแต่ละภาพให้เป็นแบบ flat เป็น sequence ความยาวตัวแปรของตัวเอง
3. นำ patch ของทุกภาพมาต่อกันเป็น sequence ยาวหนึ่งเส้นสำหรับทั้ง batch
4. สร้าง block-diagonal attention mask เพื่อให้ patch ของภาพ A attend ได้เฉพาะภายในภาพ A
5. เก็บข้อมูลตำแหน่งของแต่ละ patch (2D RoPE หรือ fractional position embedding)

Batch ของภาพสามภาพ ได้แก่ 336x336 (576 token), 224x224 (256 token) และ 448x336 (768 token) จะกลายเป็น sequence เดียวยาว 1600 token พร้อม block-diagonal mask ขนาด 1600x1600 ไม่มี padding ไม่มีการคำนวณที่สูญเปล่า และ transformer รองรับอัตราส่วนภาพใดก็ได้

NaViT ยังแนะนำการ drop patch แบบ fractional ระหว่างเทรน คือ drop patch 50% แบบสุ่มทั่วทั้ง batch ซึ่งทั้งช่วยทำ regularization และทำให้เทรนเร็วขึ้น SigLIP 2 สืบทอดเทคนิคนี้มา

### AnyRes (LLaVA-NeXT)

AnyRes ของ LLaVA-NeXT คือทางเลือกเชิงปฏิบัติ เมื่อได้ภาพความละเอียดสูงและ encoder คงที่ (CLIP หรือ SigLIP ที่ 336) ให้แบ่งภาพเป็นไทล์:

1. เลือก grid layout จากชุดที่กำหนดไว้ล่วงหน้า ได้แก่ (1x1), (1x2), (2x1), (1x3), (3x1), (2x2) เป็นต้น ที่เข้ากับอัตราส่วนภาพมากที่สุด
2. แบ่งภาพทั้งภาพลงใน grid แต่ละไทล์จะกลายเป็น crop ขนาด 336x336
3. สร้าง thumbnail ด้วย คือ resize ภาพทั้งภาพเป็น 336x336 เพื่อใช้เป็น token บริบทระดับภาพรวม
4. encode ทุกไทล์ผ่าน encoder 336 ที่ถูก freeze ไว้ แล้วต่อ token ของไทล์กับ token ของ thumbnail เข้าด้วยกัน

สำหรับภาพ 672x672 ที่ใช้ grid 2x2 บวก thumbnail จะได้ visual token 4 * 576 + 576 = 2880 ตัว แพงแต่ได้ผล LLM เห็นทั้งรายละเอียดเฉพาะจุดและบริบทภาพรวม

AnyRes เป็นทางที่เหมาะเมื่อ encoder ของคุณถูก freeze และรองรับความละเอียดเดียว แต่มันทำให้จำนวน token พุ่งขึ้นมากสำหรับภาพขนาดใหญ่ (ภาพ 1344x1344 ที่ grid 4x4 ได้ 9216 + 576 ≈ 9800 token ซึ่งเกินบริบท 8k ของ LLM ก่อนที่จะมีข้อความเข้ามาเลย)

### M-RoPE (Qwen2-VL)

Qwen2-VL แนะนำ Multimodal Rotary Position Embedding แทนที่จะใช้ตำแหน่งแบบ fractional ของ NaViT หรือการแบ่งไทล์กับ thumbnail ของ AnyRes แต่ละ patch มีตำแหน่งแบบ 3 มิติ (temporal, height, width) การหมุนของ query/key จัดการกับ H, W และความยาว temporal ที่เป็นค่าใดก็ได้

M-RoPE รองรับ dynamic resolution โดยกำเนิดโดยไม่ต้องเทรนใหม่ ตอนอินเฟอร์ คุณป้อนภาพขนาด HxW ใดก็ได้ patch embedder จะสร้าง token จำนวน H/14 x W/14 แต่ละ token ได้รับตำแหน่ง (t=0, r=row, c=col) RoPE หมุน attention ด้วยความถี่ที่เหมาะสม เสร็จสิ้น Qwen2.5-VL และ Qwen3-VL ใช้แนวทางนี้ต่อ ส่วน V2PE ของ InternVL3 เป็นแนวคิดเดียวกันแต่เข้ารหัสแบบแปรผันตาม modality

ต่างจาก AnyRes, M-RoPE ใช้ $O(H \times W / P^2)$ token ที่ความละเอียดดั้งเดิม โดยไม่มีค่าโอเวอร์เฮดแบบคูณจากการแบ่งไทล์ ส่วนต่างจาก NaViT มันยังคาดหวังภาพเดียวต่อหนึ่ง forward pass ดังนั้นการทำ batch ข้ามความละเอียดยังต้องใช้ patch-n'-pack ซ้อนทับอยู่ด้านบน

### NaFlex (SigLIP 2)

NaFlex คือโหมด native-flex ของ checkpoint SigLIP 2 โมเดลตัวเดียวรองรับความยาว sequence หลายแบบ (256, 729, 1024 token) ตอนอินเฟอร์ ภายในใช้ patch-n'-pack แบบ NaViT ระหว่างเทรน และใช้ตำแหน่ง absolute แบบ fractional ต่อ patch จุดขายคือ checkpoint เดียว คุณเลือก token budget ตอนอินเฟอร์ตามงาน

สำหรับงาน semantic (classification, retrieval) ใช้ 256 token สำหรับ OCR หรือการทำความเข้าใจแผนภูมิ ใช้ 1024 token ไม่ต้องเทรนใหม่

### packing mask

Block-diagonal mask คือจุดที่การ implement ส่วนใหญ่มักพลาด สำหรับ packed sequence ความยาว `N_total` ที่ครอบคลุมภาพ `i=0..B-1` โดยมีความยาว `n_i` mask `M` ขนาด `(N_total, N_total)` จะเป็น 1 ถ้าดัชนีทั้งสองอยู่ใน block ของภาพเดียวกัน ไม่เช่นนั้นเป็น 0 คุณสร้างมันจาก list ความยาวสะสมได้:

```
offsets = [0, n_0, n_0+n_1, ..., N_total]
M[i, j] = 1 iff there exists b where offsets[b] <= i < offsets[b+1] and offsets[b] <= j < offsets[b+1]
```

นี่เป็นบรรทัดเดียวใน PyTorch ด้วย `torch.block_diag` หรือจะใช้ gather แบบชัดเจนก็ได้ ส่วน variable-length path ของ FlashAttention (`cu_seqlens`) ข้าม mask ไปเลย และ attend ภายในแต่ละ sequence โดยใช้ tensor ของความยาวสะสมโดยตรง ซึ่งเร็วกว่า dense mask ประมาณ 10 เท่าสำหรับ batch ทั่วไป

### งบประมาณ token

เลือกกลยุทธ์ตามงาน:

- OCR / เอกสาร: 1024-4096 token ใช้ SigLIP 2 NaFlex ที่ 1024 หรือ AnyRes 3x3 บวก thumbnail
- แผนภูมิและ UI: 729-1024 token ที่ความละเอียดดั้งเดิม 384-448 ใช้ dynamic resolution ของ Qwen2.5-VL พร้อมจำกัด max pixels
- ภาพถ่ายธรรมชาติ: 256-576 token ก็เพียงพอ LLM ปลายทางได้เห็นข้อมูลมากพอ จ่าย token ในจุดที่ความหนาแน่นของเนื้อหาสูง
- วิดีโอ: 64-128 token ต่อเฟรมหลัง spatial pooling ที่ 2-8 FPS บทเรียน 12.17 ครอบคลุมเรื่องนี้

กฎการใช้งานจริงในปี 2026 คือ กำหนด max-pixels cap ตามงาน encode ที่อัตราส่วนภาพดั้งเดิมจนถึง cap นั้น pack batch และข้าม padding Qwen2.5-VL เปิดให้ใช้ `min_pixels` และ `max_pixels` สำหรับตัวปรับค่านี้โดยเฉพาะ

```figure
mm-patch-n-pack
```

## การใช้งาน (Use It)

`code/main.py` implement patch-n'-pack สำหรับ batch ของภาพที่มีรูปแบบหลากหลาย โดยใช้พิกัด pixel แบบจำนวนเต็ม มันทำสิ่งต่อไปนี้:

- รับ list ของขนาดภาพ (H, W)
- คำนวณความยาว patch sequence ของแต่ละภาพที่ patch size 14
- Pack ทั้งหมดเป็น sequence เดียวที่มีความยาวรวม `sum(n_i)`
- สร้าง block-diagonal attention mask (แบบ dense เพื่อให้เข้าใจง่าย)
- เทียบต้นทุนของ packed กับการ resize เป็นสี่เหลี่ยมจัตุรัสและการแบ่งไทล์แบบ AnyRes
- แสดงตาราง token budget สำหรับ batch ผสม (ใบเสร็จ, แผนภูมิ, ภาพหน้าจอ, ภาพถ่าย)

ลองรันดู ตัวเลขที่ได้คือเหตุผลที่ VLM แบบโอเพนซอร์สทุกตัวในปี 2026 ใช้ patch-n'-pack

## การนำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-resolution-budget-planner.md` เมื่อได้ workload ที่มีอัตราส่วนภาพหลากหลาย (OCR, แผนภูมิ, ภาพถ่าย, เฟรมวิดีโอ) และงบ token รวม มันจะเลือกกลยุทธ์ที่เหมาะสม (NaFlex, AnyRes, M-RoPE หรือ fixed-square) และส่งออกการตั้งค่าต่อ request ใช้ skill นี้เมื่อคุณกำลังกำหนดขนาด VLM สำหรับผลิตภัณฑ์ มันช่วยป้องกันการพุ่งของ token เป็น 10 เท่าแบบเงียบ ๆ ที่ทำลายงบ latency

## แบบฝึกหัด (Exercises)

1. ใบเสร็จขนาด 600x1500 (1:2.5) ที่ patch size 14 จะได้กี่ token ที่ความละเอียดดั้งเดิม และหลัง resize เป็นสี่เหลี่ยมจัตุรัส 336 จะได้กี่ token อันไหนทำให้ความแม่นยำของ OCR ลดลงมากกว่ากันในทางปฏิบัติ

2. สร้าง block-diagonal mask สำหรับ batch ของภาพสี่ภาพที่มีความยาว 256, 576, 729, 1024 ตรวจสอบว่า attention matrix มีขนาด 2585x2585 และมีค่าที่ไม่ใช่ศูนย์พอดี `256^2 + 576^2 + 729^2 + 1024^2` ค่า

3. สำหรับภาพ 1792x896 ที่ patch 14 ให้เปรียบเทียบ (a) resize เป็นสี่เหลี่ยมจัตุรัส 336 แล้ว encode, (b) AnyRes 2x1 บวก thumbnail, (c) M-RoPE ที่ความละเอียดดั้งเดิม วิธีไหนใช้ token น้อยที่สุด และวิธีไหนรักษารายละเอียดได้มากที่สุด

4. Implement การ drop patch แบบ fractional: กำหนด packed sequence ให้ drop token 50% แบบสม่ำเสมอและสุ่ม แล้วอัปเดต block-diagonal mask ให้สอดคล้อง วัดการเปลี่ยนแปลงของความเบาบาง (sparsity) ของ mask

5. อ่าน Section 3.2 ของเปเปอร์ Qwen2-VL (arXiv:2409.12191) อธิบายในสองประโยคว่า `min_pixels` และ `max_pixels`ควบคุมอะไร และทำไมขอบเขตทั้งสองค่าจึงสำคัญ
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Patch-n'-pack | "การ packing แบบ NaViT" | นำลำดับ patch ที่มีความยาวต่างกันจากรูปภาพหลายรูปมาต่อกันในมิติ batch เดียว |
| Block-diagonal mask | "packing mask" | attention mask ที่จำกัดให้ patch ของแต่ละรูปภาพ attend ได้เฉพาะ patch ของตัวเอง ไม่ attend ไปยังรูปอื่นใน pack |
| AnyRes | "การ tiling แบบ LLaVA-NeXT" | แบ่งรูปความละเอียดสูงออกเป็นตารางของ tile ขนาดคงที่ พร้อม global thumbnail แล้ว encode ทุก tile ด้วย encoder ที่มีขนาดคงที่ |
| NaFlex | "SigLIP 2 native-flex" | checkpoint ของ SigLIP 2 ตัวเดียวที่รองรับงบ 256/729/1024 token ตอน inference โดยไม่ต้องเทรนใหม่ |
| M-RoPE | "Multimodal RoPE" | rotary position encoding แบบ 3 มิติ (time, row, column) ที่รองรับ H, W, T ตามค่าที่กำหนดโดยไม่ต้องใช้ position table |
| cu_seqlens | "การ packing แบบ FlashAttention" | tensor ของความยาวสะสมที่ FlashAttention varlen path ใช้แทน dense block-diagonal mask |
| min_pixels / max_pixels | "ขอบเขตความละเอียด" | ตัวปรับค่าต่อ request ของ Qwen2.5-VL ที่จำกัดจำนวน token สำหรับ input ที่มีขนาดเล็กหรือใหญ่มาก |
| Visual token budget | "มีกี่ token ต่อรูป" | จำนวน patch token โดยประมาณที่ออกมาต่อรูปภาพ ซึ่งกำหนดงบ prompt ของ LLM และต้นทุนของ attention |

## อ่านเพิ่มเติม (Further Reading)

- [Dehghani และคณะ — Patch n' Pack: NaViT (arXiv:2307.06304)](https://arxiv.org/abs/2307.06304)
- [Wang และคณะ — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)
- [Laurençon และคณะ — What matters when building vision-language models? (Idefics2, arXiv:2405.02246)](https://arxiv.org/abs/2405.02246)
- [Tschannen และคณะ — SigLIP 2 (arXiv:2502.14786)](https://arxiv.org/abs/2502.14786)
- [Qwen Team — Qwen2.5-VL Technical Report (arXiv:2502.13923)](https://arxiv.org/abs/2502.13923)
