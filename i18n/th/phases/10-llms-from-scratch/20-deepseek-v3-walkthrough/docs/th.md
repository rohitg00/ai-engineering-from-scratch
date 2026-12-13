# การไล่อ่านสถาปัตยกรรม DeepSeek-V3 (DeepSeek-V3 Architecture Walkthrough)

> Phase 10 · บทที่ 14 ระบุ knob ทางสถาปัตยกรรมหกตัวที่โมเดลแบบเปิดทุกตัวปรับ DeepSeek-V3 (ธันวาคม 2024, 671B พารามิเตอร์ทั้งหมด, 37B active) ปรับครบทั้งหกตัว และเพิ่มอีกสี่อย่าง ได้แก่ Multi-Head Latent Attention, การปรับสมดุลโหลดแบบไม่ใช้ auxiliary loss, Multi-Token Prediction และการเทรนแบบ DualPipe บทนี้อ่านสถาปัตยกรรมของ DeepSeek-V3 ตั้งแต่ต้นจนจบ และคำนวณจำนวนพารามิเตอร์ทุกตัวจาก config ที่เผยแพร่ เมื่อจบบทนี้ คุณจะอธิบายได้ว่าทำไมอัตราส่วน 671B/37B จึงเป็นการเดิมพันที่ถูกต้อง และทำไม MLA + MoE รวมกันจึงเอาชนะแต่ละอย่างเมื่อใช้เดี่ยวๆ ที่ระดับ frontier

**Type:** Learn
**Languages:** Python (stdlib, parameter calculator), Rust
**Prerequisites:** Phase 10 · 14 (open-model walkthroughs), Phase 10 · 17 (NSA), Phase 10 · 18 (MTP), Phase 10 · 19 (DualPipe)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อ่าน config ของ DeepSeek-V3 ตั้งแต่ต้นจนจบ และอธิบายแต่ละ field ในรูปของ knob ของ GPT-2 หกตัว บวกกับส่วนเพิ่มเฉพาะของ DeepSeek อีกสี่อย่าง
- คำนวณจำนวนพารามิเตอร์ทั้งหมด (671B) จำนวนพารามิเตอร์ active (37B) และองค์ประกอบที่มีส่วนต่อแต่ละค่า
- คำนวณขนาด KV cache ของ MLA ที่ context 128k และเปรียบเทียบกับสิ่งที่โมเดล dense ที่มีพารามิเตอร์ active เท่ากันและใช้ GQA ต้องจ่าย
- ระบุนวัตกรรมเฉพาะของ DeepSeek สี่อย่าง (MLA, MTP, auxiliary-loss-free routing, DualPipe) และบอกว่าแต่ละอย่างมุ่งเป้าไปที่ส่วนใดของ stack สถาปัตยกรรมและการเทรน

## ปัญหา (The Problem)

DeepSeek-V3 เป็นโมเดลแบบเปิดระดับ frontier ตัวแรกที่สถาปัตยกรรมต่างจากตระกูล Llama อย่างมีนัยสำคัญ Llama 3 405B คือ "GPT-2 ที่ปรับ knob หกตัว" ส่วน DeepSeek-V3 คือ GPT-2 ที่ปรับ knob ครบหกตัวและเพิ่มอีกสี่ การอ่าน config ของ Llama 3 เป็นการอุ่นเครื่องก่อนอ่าน config ของ DeepSeek แต่โครงสร้างเชิงลึก ได้แก่ รูปร่างของ attention block ตรรกะของ routing และ objective ตอนเทรน ต่างกันมากพอที่คุณต้องมีการไล่อ่านแยกต่างหาก

ประโยชน์ของการเรียนรู้เรื่องนี้คือ การเปิดน้ำหนักของ DeepSeek-V3 เปลี่ยนความหมายของ "ความสามารถระดับ frontier" ในโมเดลแบบเปิด สถาปัตยกรรมนี้คือพิมพ์เขียวที่การเทรนในปี 2026 จำนวนมากกำลังคัดลอก การเข้าใจมันจึงเป็นพื้นฐานขั้นต่ำสำหรับทุกบทบาทที่เกี่ยวข้องกับการเทรนหรือ inference ของ LLM ระดับ frontier

## แนวคิด (The Concept)

### แกนหลักที่คงที่ อีกครั้ง

DeepSeek-V3 ยังคงเป็น autoregressive ยังคงซ้อน decoder block ยังคงมี attention, MLP และ RMSNorm สองตัวในทุก block ยังใช้ SwiGLU ใน MLP และ RoPE ใช้ pre-norm และ weight-tied embedding พื้นฐานเดียวกับทุกโมเดล Llama หรือ Mistral

### จุดหักมุม: MLA แทน GQA

จาก Phase 10 · 14 คุณรู้แล้วว่า GQA ลดขนาด KV cache โดยให้กลุ่ม Q head หลายกลุ่มใช้ K และ V ร่วมกัน Multi-Head Latent Attention (MLA) ไปไกลกว่านั้น: K และ V ถูกบีบอัดให้เป็น latent representation แบบ low-rank ร่วมกัน (`kv_lora_rank`) แล้วค่อยขยายกลับเป็นรายหัวตอนคำนวณ KV cache เก็บเฉพาะ latent ซึ่งโดยทั่วไปคือ 512 float ต่อ token ต่อ layer ไม่ใช่ 8 x 128 = 1024 float

ที่ context 128k DeepSeek-V3 ที่ใช้ MLA (latent ร่วมหนึ่งตัว `c^{KV}` ต่อ token ต่อ layer; K และ V ได้มาจาก latent นี้ผ่าน up-projection ที่สามารถรวมเข้ากับ matmul ถัดไปได้):

```
kv_cache = num_layers * kv_lora_rank * max_seq_len * bytes_per_element
         = 61 * 512 * 131072 * 2
         = 7.6 GB
```

GQA baseline สมมติ (รูปร่างแบบ Llama 3 70B, KV head 8 ตัว, head dimension 128) จะต้องจ่าย:

```
kv_cache = 2 * 61 * 8 * 128 * 131072 * 2
         = 30.5 GB
```

MLA มี cache เล็กกว่า cache GQA แบบ Llama-3-70B ที่ context 128k ถึง 4 เท่า

ข้อแลกเปลี่ยนคือ MLA เพิ่มขั้นตอน decompression หนึ่งขั้นต่อการคำนวณ attention หนึ่งครั้ง (ต่อ head) การคำนวณเพิ่มนี้เล็กมากเมื่อเทียบกับแบนด์วิดท์ที่ประหยัดได้ สุทธิแล้วได้ประโยชน์สำหรับ inference ที่ context ยาว

### การ routing: การปรับสมดุลโหลดแบบไม่ใช้ auxiliary loss

MoE router ตัดสินใจว่า top-k expert ตัวใดจะประมวลผล token แต่ละตัว router แบบไร้เดียงสามักกระจุกงานไว้กับ expert ไม่กี่ตัว ทำให้ตัวอื่นว่าง วิธีแก้มาตรฐานคือเพิ่มเทอม auxiliary loss ที่ลงโทษความไม่สมดุลของโหลด วิธีนี้ใช้ได้ แต่ทำให้ประสิทธิภาพของ main task ลดลงเล็กน้อย

DeepSeek-V3 นำเสนอแนวทางแบบไม่ใช้ auxiliary loss โดยเพิ่มค่า bias รายบุคคลของ expert เข้าไปใน router logit และปรับค่าเหล่านี้ระหว่างการเทรนด้วยกฎง่ายๆ: ถ้า expert `e` โอเวอร์โหลด ให้ลด `bias_e` ถ้าโหลดน้อยเกินไป ให้เพิ่ม ไม่มีเทอม loss เพิ่มเติม การเทรนจึงสะอาด และโหลดของ expert ยังคงสมดุล

ผลต่อ main loss: ไม่สามารถวัดได้ ผลต่อสถาปัตยกรรม MoE: สะอาดขึ้น ไม่มี hyperparameter ของ auxiliary loss ให้ต้องปรับจูน

### MTP: การเทรนที่หนาแน่นขึ้น + draft ฟรี

จาก Phase 10 · 18 คุณรู้แล้วว่า DeepSeek-V3 เพิ่มโมดูล MTP จำนวน D=1 ที่ทำนาย token ที่อยู่สองตำแหน่งข้างหน้า ตอน inference โมดูลที่เทรนแล้วถูกนำกลับมาใช้เป็น draft สำหรับ speculative decoding ที่มี acceptance rate เกิน 80% ตอนเทรน hidden state แต่ละตัวถูกกำกับด้วยเป้าหมาย D+1 = 2 ตัว ซึ่งให้สัญญาณที่หนาแน่นกว่า

พารามิเตอร์: 14B ซ้อนอยู่บนโมเดลหลัก 671B โอเวอร์เฮด: 2.1%

### การเทรน: DualPipe

จาก Phase 10 · 19 คุณรู้แล้วว่า DualPipe คือ pipeline สองทิศทางที่ซ้อนทับ chunk ของ forward และ backward กับการสื่อสาร all-to-all ข้ามโหนด ที่สเกล 2,048 H800 ของ DeepSeek-V3 มันกู้คืนเวลา GPU ประมาณ 245k ชั่วโมงที่ 1F1B จะสูญเสียไปกับ pipeline bubble

### config ทีละ field

นี่คือ config ของ DeepSeek-V3 (ฉบับย่อ):

```
hidden_size: 7168
intermediate_size: 18432   (dense MLP hidden size, used on first few layers)
moe_intermediate_size: 2048 (expert MLP hidden size)
num_hidden_layers: 61
first_k_dense_layers: 3    (first 3 layers use dense MLP)
num_attention_heads: 128
num_key_value_heads: 128   (formally equal to num_heads under MLA, but
                           the real compression is in kv_lora_rank)
kv_lora_rank: 512          (MLA latent dimension)
num_experts: 256            (MoE expert count per block)
num_experts_per_tok: 8      (top-8 routing)
shared_experts: 1           (always-on shared expert per block)
max_position_embeddings: 163840
rope_theta: 10000.0
vocab_size: 129280
mtp_module: 1               (1 MTP module at depth 1)
```

ไล่อ่านดังนี้:

- `hidden_size=7168`: มิติของ embedding
- `num_hidden_layers=61`: ความลึกรวมของ block
- `first_k_dense_layers=3`: 3 block แรกใช้ dense MLP ขนาด 18432 ส่วน 58 block ที่เหลือใช้ MoE
- `num_attention_heads=128`: query head 128 ตัว
- `kv_lora_rank=512`: K และ V ถูกบีบอัดให้เหลือ latent dimension นี้ และขยายกลับเป็นรายหัวตอนคำนวณ
- `num_experts=256, num_experts_per_tok=8`: แต่ละ MoE block มี expert 256 ตัว และ route แบบ top-8
- `shared_experts=1`: นอกเหนือจาก routed expert 256 ตัว มี shared expert ที่เปิดใช้งานตลอดเวลาอีก 1 ตัว ซึ่งทำงานกับทุก token ให้คิดว่ามันคือ "พื้นฐานแบบ dense" ที่รับประกันว่าทุก token จะได้รับอะไรบางอย่างที่เชื่อถือได้
- `moe_intermediate_size=2048`: ขนาด hidden ของ MLP ของแต่ละ expert เล็กกว่า dense MLP เพราะมี expert 256 ตัว

### การคำนวณพารามิเตอร์

การคำนวณเต็มอยู่ใน `code/main.py` ส่วนสำคัญมีดังนี้:

- Embedding: `vocab * hidden = 129280 * 7168 = ~0.93B`
- 3 dense block แรก: attention แบบ MLA (~84M ต่อ block ตามการนับแบบย่อของ calculator) + dense SwiGLU MLP (`3 * 7168 * 18432 = ~396M` ต่อ block) + norm รวมประมาณ 1.4B
- 58 MoE block: attention แบบ MLA (~84M) + routed expert 256 ตัว (ตัวละ `3 * 7168 * 2048 = ~44M`) + shared expert 1 ตัว (~44M) + router + norm รวมประมาณ 11.4B ต่อ block รวม expert ทั้งหมด รวมแล้วประมาณ 661B สำหรับ 58 MoE block
- โมดูล MTP: โมดูลที่เผยแพร่มีขนาด 14B ส่วน calculator ใช้ dense stand-in ขนาดประมาณ 0.8B

ผลรวมทั้งหมด: calculator ได้ประมาณ 664B เทียบกับ 671B ที่เผยแพร่สำหรับโมเดลหลัก Hugging Face checkpoint มีขนาด 685B เพราะรวมโมดูล MTP 14B เข้ากับ 671B ความต่างที่เหลือประมาณ 1% มาจากการทำให้ง่ายขึ้น: calculator ข้ามมิติ RoPE แบบ decoupled ใน MLA, output head ที่ไม่ได้ tie และ tensor เล็กๆ อีกไม่กี่ตัว

พารามิเตอร์ active ต่อ forward pass:

- Attention: 84M ต่อ layer * 61 = ~5.1B (ทุก layer ทำงาน)
- MLP active: 3 layer แรกเป็น dense (`3 * 396M = ~1.2B`) และ 58 layer MoE แต่ละ layer ทำงานด้วย routed expert 8 ตัว + shared expert 1 ตัว (`9 * 44M = ~396M` ต่อ layer รวมประมาณ 23B) รวมประมาณ 24B
- Embedding + norm: ~0.9B
- รวม active: ~30B จาก calculator เทียบกับ 37B ที่เผยแพร่ ส่วนใหญ่ของช่องว่างมาจาก attention: MLA เต็มรูปแบบ พร้อมมิติ RoPE และ query กับ key head ที่กว้างกว่า ทำให้ใหญ่กว่าการนับแบบย่อ โมดูล MTP ไม่นับรวมในค่า 37B

### อัตราส่วน 671B / 37B

อัตราส่วน sparsity 18 เท่า (พารามิเตอร์ active คิดเป็น 5.5% ของทั้งหมด) DeepSeek-V3 เป็น MoE ระดับ frontier ที่ sparse ที่สุดในบรรดาโมเดลที่เปิดน้ำหนักออกมาแล้ว Mixtral 8x7B ที่อัตราส่วน 13/47 (28%) หนาแน่นกว่ามาก Llama 4 Maverick ที่อัตราส่วน 17B/400B (4.25%) เทียบได้ การเดิมพันของ DeepSeek คือ ที่สเกล frontier การมี expert มากขึ้นและอัตราการ activate ต่ำลงให้คุณภาพต่อ active-FLOP ที่ดีกว่า

### ตำแหน่งของ DeepSeek-V3

| โมเดล | ทั้งหมด | Active | อัตราส่วน | Attention | ไอเดียใหม่ |
|-------|------|-------|-------|-----------|-------------|
| Llama 3 70B | 70B | 70B | 100% | GQA 64/8 | — |
| Llama 4 Maverick | 400B | 17B | 4.25% | GQA | — |
| Mixtral 8x22B | 141B | 39B | 27% | GQA | — |
| DeepSeek V3 | 671B | 37B | 5.5% | MLA 512 | MLA + MTP + aux-free + DualPipe |
| Qwen 2.5 72B | 72B | 72B | 100% | GQA 64/8 | YaRN extension |

### ภาคต่อ: R1, V4

DeepSeek-R1 (2025) คือการเทรนแบบ reasoning บน backbone ของ V3 R1 ใช้สถาปัตยกรรมเดียวกัน สิ่งที่เปลี่ยนคือสูตร post-training (RL ขนาดใหญ่บนงานที่ตรวจสอบได้) ไม่ใช่สถาปัตยกรรมของ pretraining

DeepSeek-V4 (หากเปิดตัว) คาดว่าจะคง MLA + MoE + MTP ไว้ และเพิ่ม DSA (DeepSeek Sparse Attention) ซึ่งเป็นตัวสืบทอดของ NSA จาก Phase 10 · 17 สายวิวัฒนาการนี้มั่นคง: นวัตกรรมระดับสถาปัตยกรรมสะสมขึ้นเรื่อยๆ และแต่ละเวอร์ชันปรับ knob เพิ่มเติม

```figure
moe-routing
```

## การใช้งาน (Use It)

`code/main.py` คือ calculator พารามิเตอร์ที่ปรับให้เข้ากับรูปร่างของ DeepSeek-V3 ให้รันมัน เปรียบเทียบผลลัพธ์กับตัวเลขในเปเปอร์ และใช้กับ variant สมมติ (expert 256 ตัวเทียบกับ 512 ตัว, top-8 เทียบกับ top-16, MLA rank 512 เทียบกับ 1024)

สิ่งที่ควรดู:

- จำนวนพารามิเตอร์ทั้งหมดเทียบกับ 671B ที่เผยแพร่
- จำนวนพารามิเตอร์ active เทียบกับ 37B ที่เผยแพร่
- KV cache ที่ context 128k เปรียบเทียบ MLA กับ GQA
- การแยกย่อยรายชั้น เพื่อดูว่างบประมาณพารามิเตอร์ถูกใช้ไปที่ใดจริงๆ

## การส่งมอบผลงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-deepseek-v3-reader.md` เมื่อได้รับโมเดลในตระกูล DeepSeek (V3, R1 หรือ variant ใดก็ได้ในอนาคต) มันจะให้การไล่อ่านสถาปัตยกรรมทีละ component ที่ระบุแต่ละ field ของ config คำนวณจำนวนพารามิเตอร์แยกตาม component และระบุว่าโมเดลใช้นวัตกรรมเฉพาะของ DeepSeek อันไหนในสี่อย่าง
## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` เปรียบเทียบค่าประมาณจำนวนพารามิเตอร์ทั้งหมดจากเครื่องคิดเลขกับตัวเลข 671B ที่เผยแพร่ไว้ แล้วระบุว่าส่วนต่างมาจากไหน รายละเอียดทั้งหมดอยู่ในส่วนที่ 2 ของเปเปอร์

2. แก้ config ให้ใช้ MLA rank 256 แทน 512 คำนวณขนาด KV cache ที่ได้ที่ context 128k ลดลงกี่เปอร์เซ็นต์ และต้องแลกกับความสามารถในการแสดงออกของแต่ละ head เท่าใด

3. เปรียบเทียบการ routing ของ DeepSeek-V3 (256 experts, top-8) กับตัวแปรสมมติที่มี 512 experts และ top-8 จำนวนพารามิเตอร์ทั้งหมดจะเพิ่มขึ้น แต่พารามิเตอร์ที่ active จะเท่าเดิม ความจุของ expert ที่เพิ่มขึ้นให้อะไรในทางทฤษฎี และต้องแลกอะไรตอนทำ inference

4. อ่านส่วนที่ 2.1 ของ DeepSeek-V3 technical report (arXiv:2412.19437) เกี่ยวกับ MLA อธิบายในสามประโยคว่าทำไมเมทริกซ์ decompression ของ K และ V จึงสามารถ "absorb" เข้ากับ matmul ที่ตามมาได้ เพื่อให้ inference มีประสิทธิภาพขึ้น

5. DeepSeek-V3 ใช้ FP8 training กับการดำเนินการส่วนใหญ่ คำนวณการประหยัดหน่วยความจำของ FP8 เทียบกับ BF16 สำหรับการเก็บน้ำหนักของโมเดล 671B งบประมาณการเทรน 14.8T tokens เกี่ยวข้องกับเรื่องนี้อย่างไร

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| MLA | "Multi-Head Latent Attention" | บีบอัด K และ V ให้เป็น latent แบบ low-rank ที่ใช้ร่วมกัน (kv_lora_rank โดยทั่วไปคือ 512) แล้วขยายกลับต่อ head ขณะทำงาน KV cache เก็บเฉพาะ latent |
| kv_lora_rank | "MLA compression dim" | ขนาดของ latent ที่ใช้ร่วมกันสำหรับ K และ V DeepSeek-V3 ใช้ 512 |
| First k dense layers | "Early layers stay dense" | ชั้นแรกๆ ของโมเดล MoE จะข้าม MoE router และรัน dense MLP เพื่อความเสถียร |
| num_experts_per_tok | "Top-k routing" | จำนวน routed experts ที่ทำงานต่อ token DeepSeek-V3 ใช้ 8 |
| Shared experts | "Always-on experts" | experts ที่ประมวลผลทุก token โดยไม่ขึ้นกับ routing DeepSeek-V3 ใช้ 1 |
| Auxiliary-loss-free routing | "Bias-adjusted load balance" | bias ของแต่ละ expert ที่ปรับระหว่างเทรนเพื่อให้โหลดของ expert สมดุลโดยไม่ต้องเพิ่ม loss term |
| MTP module | "Extra prediction head" | transformer block ที่ทำนาย $t+2$ จาก $h^{(1)}$ และ $E(t+1)$ ให้การเทรนที่หนาแน่นขึ้น และได้ draft สำหรับ speculative decoding ฟรี |
| DualPipe | "Bidirectional pipeline" | schedule การเทรนที่ซ้อนการคำนวณ forward/backward ทับกับ all-to-all ข้ามโหนด |
| Active parameter ratio | "Sparsity" | active_params / total_params DeepSeek-V3 ได้ 5.5% |
| FP8 training | "8-bit training" | การเก็บและการคำนวณส่วนใหญ่ของการเทรนใช้ FP8 ช่วยลดหน่วยความจำลงราวครึ่งหนึ่งเทียบกับ BF16 โดยเสียคุณภาพเล็กน้อย |

## อ่านเพิ่มเติม (Further Reading)

- [DeepSeek-AI — DeepSeek-V3 Technical Report (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — เอกสารที่ครอบคลุมสถาปัตยกรรม การเทรน และผลลัพธ์ทั้งหมด
- [DeepSeek-V3 model card บน Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-V3) — ไฟล์ config และหมายเหตุการ deploy
- [DeepSeek-V2 paper (arXiv:2405.04434)](https://arxiv.org/abs/2405.04434) — รุ่นก่อนหน้าที่แนะนำ MLA
- [DeepSeek-R1 paper (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948) — รุ่นต่อยอดด้านการเทรน reasoning บนสถาปัตยกรรมของ V3
- [Native Sparse Attention (arXiv:2502.11089)](https://arxiv.org/abs/2502.11089) — ทิศทางในอนาคตของ attention ในตระกูล DeepSeek
- [DualPipe repository](https://github.com/deepseek-ai/DualPipe) — เอกสารอ้างอิงของ training schedule
