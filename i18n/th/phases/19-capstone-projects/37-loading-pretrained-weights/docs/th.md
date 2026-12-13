# การโหลดน้ำหนักที่ผ่านการเทรนมาแล้ว (Loading Pretrained Weights)

> การเทรนโมเดลขนาด 124 ล้านพารามิเตอร์ตั้งแต่ศูนย์เป็นการตัดสินใจเรื่องงบประมาณ ส่วนการโหลด checkpoint ที่เผยแพร่แล้วเป็นเรื่องง่ายๆ บทเรียนนี้โหลดน้ำหนักสไตล์ GPT-2 ที่ผ่านการเทรนมาแล้วจากไฟล์ safetensors เข้าสู่สถาปัตยกรรมเดียวกับบทเรียนที่ 35 เดินดูการแมปชื่อพารามิเตอร์ทีละส่วน และสร้างข้อความต่อเนื่องเพื่อยืนยันว่าการโหลดสำเร็จ ไม่มีการเชื่อมต่อเครือข่าย ไม่มีตัวโหลดจากบุคคลที่สาม และไม่มีความลึกลับที่มองไม่เห็น

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30 to 36
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อ่านไฟล์ safetensors ด้วยไลบรารี `safetensors` ของ Python และตรวจสอบชื่อและ shape ของ tensor
- แมปชื่อพารามิเตอร์ของ pretrained แต่ละตัวไปยังพารามิเตอร์ภายในโมเดล GPT ของบทเรียนที่ 35
- จัดการกับชื่อสองแบบที่แตกต่างกันระหว่างน้ำหนัก GPT-2 ที่เผยแพร่ และโมเดลในแทร็กนี้: `wte/wpe/h.N.attn.c_attn/c_proj` และ `mlp.c_fc/c_proj` เทียบกับชื่อในเครื่องคือ `tok_embed/pos_embed/blocks.N.attn.qkv/out_proj` และ `mlp.fc1/fc2`
- ตรวจจับและปฏิเสธ shape ที่ไม่ตรงกัน พร้อมข้อผิดพลาดที่ชัดเจน ก่อนที่จะมีการกำหนดน้ำหนักใดๆ
- สร้างข้อความต่อเนื่องสั้นๆ ด้วยน้ำหนักที่โหลดแล้ว และยืนยันว่า token มาจาก distribution ที่โหลดมา ไม่ใช่จาก distribution ที่สุ่มค่าเริ่มต้น

## ปัญหา (The Problem)

น้ำหนักที่เผยแพร่ไม่ได้ถูกแพ็กมาสำหรับสถาปัตยกรรมของคุณ น้ำหนักเหล่านั้นใช้ชื่อที่ซอร์สโค้ดดั้งเดิมใช้ ไฟล์ pretrained มี `transformer.h.0.attn.c_attn.weight` ที่มี shape `(2304, 768)` ส่วนโมเดลของคุณคาดหวัง `blocks.0.attn.qkv.weight` ที่มี shape `(2304, 768)` (ซึ่งเป็นเมทริกซ์เดียวกันในรูปแบบ layout ที่ต่างกัน) หรือโมเดลของคุณใช้ `nn.Linear` ซึ่งเก็บเมทริกซ์ในรูป transpose พารามิเตอร์ตัวเดียวกันปรากฏด้วยตัวตนสามแบบที่ต่างกันเล็กน้อย (ชื่อ shape และ byte layout) และ loader ต้องจัดการให้ครบทั้งสามอย่าง

loader ที่คัดลอกแบบไม่ตรวจสอบจะวาง tensor ที่ถูกต้องลงในตำแหน่งที่ผิด และคุณจะได้โมเดลที่สร้างข้อความไร้สาระ loader ที่ปฏิเสธการคัดลอกเมื่อ shape ไม่ตรงกันโดยไม่บันทึกอะไรเลย จะทำให้คุณต้องเดาว่า tensor ตัวไหนล้มเหลว loader ในบทเรียนนี้ชัดเจน: ทุกการกำหนดค่าจะถูกบันทึก ทุก shape จะถูกตรวจสอบ และ `LoadReport` จะสรุปผลที่ตรงกัน ที่ไม่ตรงกัน และ shape ที่ไม่ตรงกัน เพื่อให้คุณอ่านได้ว่าเกิดอะไรขึ้น

## แนวคิด (The Concept)

```mermaid
flowchart LR
  SF[safetensors file<br/>gpt2-stub.safetensors] --> R[Reader<br/>safe_open]
  R --> N[Parameter name iterator]
  N --> M[Name mapper<br/>pretrained -> local]
  M --> S[Shape check]
  S -- match --> A[Assign tensor<br/>under torch.no_grad]
  S -- mismatch --> E[Log mismatch<br/>do not assign]
  A --> RP[LoadReport]
  E --> RP
  RP --> G[generate<br/>sanity sample]
```

name mapper เป็นเพียงฟังก์ชันที่รับ string แล้วคืน string การตรวจ shape คือ if เพียงหนึ่งบรรทัด การกำหนดค่าเกิดขึ้นภายใน `torch.no_grad()` เพื่อให้ autograd ไม่ติดตามการโหลด report เก็บผลลัพธ์ของทุกชื่อ

### รูปแบบการตั้งชื่อของ GPT-2

น้ำหนัก GPT-2 ที่เผยแพร่อยู่ภายใต้ชื่อลักษณะนี้:

| ชื่อที่ pretrained | Shape | ความหมาย |
|-----------------|-------|---------|
| `wte.weight` | (50257, 768) | embedding ของ token |
| `wpe.weight` | (1024, 768) | embedding ของตำแหน่ง |
| `h.N.ln_1.weight` | (768,) | scale ของ LayerNorm 1 ที่ block N |
| `h.N.ln_1.bias` | (768,) | shift ของ LayerNorm 1 ที่ block N |
| `h.N.attn.c_attn.weight` | (768, 2304) | น้ำหนักของ linear QKV แบบ fused |
| `h.N.attn.c_attn.bias` | (2304,) | bias ของ linear QKV แบบ fused |
| `h.N.attn.c_proj.weight` | (768, 768) | projection ผลลัพธ์ของ attention |
| `h.N.attn.c_proj.bias` | (768,) | bias ของ projection ผลลัพธ์ของ attention |
| `h.N.ln_2.weight` | (768,) | scale ของ LayerNorm 2 |
| `h.N.ln_2.bias` | (768,) | shift ของ LayerNorm 2 |
| `h.N.mlp.c_fc.weight` | (768, 3072) | น้ำหนักของ MLP fc1 |
| `h.N.mlp.c_fc.bias` | (3072,) | bias ของ MLP fc1 |
| `h.N.mlp.c_proj.weight` | (3072, 768) | น้ำหนักของ MLP fc2 |
| `h.N.mlp.c_proj.bias` | (768,) | bias ของ MLP fc2 |
| `ln_f.weight` | (768,) | scale ของ LayerNorm ชั้นสุดท้าย |
| `ln_f.bias` | (768,) | shift ของ LayerNorm ชั้นสุดท้าย |

มีสองเรื่องที่ควรเตรียมรับมือ `c_attn`, `c_proj`, `c_fc` linear ถูกเก็บโดยมีเมทริกซ์ที่ transpose เทียบกับสิ่งที่ `nn.Linear.weight` คาดหวัง loader จะ transpose ระหว่างการกำหนดค่า ส่วน LM head ไม่มีอยู่ในไฟล์เลย โมเดลพึ่งพา weight tying กับ `wte` ดังนั้น head จะถูกกำหนดด้วยการ alias หลังจาก `wte` โหลดเสร็จ

### รูปแบบการตั้งชื่อในเครื่อง

โมเดลในแทร็กนี้ใช้ชื่อที่สื่อความหมาย:

| ชื่อในเครื่อง | ความหมาย |
|------------|---------|
| `tok_embed.weight` | embedding ของ token |
| `pos_embed.weight` | embedding ของตำแหน่ง |
| `blocks.N.ln1.scale` | scale ของ LayerNorm 1 ที่ block N |
| `blocks.N.ln1.shift` | shift ของ LayerNorm 1 |
| `blocks.N.attn.qkv.weight` | QKV แบบ fused |
| `blocks.N.attn.qkv.bias` | bias ของ QKV แบบ fused |
| `blocks.N.attn.out_proj.weight` | projection ผลลัพธ์ของ attention |
| `blocks.N.attn.out_proj.bias` | bias ของ projection ผลลัพธ์ |
| `blocks.N.ln2.scale` | scale ของ LayerNorm 2 |
| `blocks.N.ln2.shift` | shift ของ LayerNorm 2 |
| `blocks.N.mlp.fc1.weight` | MLP fc1 |
| `blocks.N.mlp.fc1.bias` | bias ของ MLP fc1 |
| `blocks.N.mlp.fc2.weight` | MLP fc2 |
| `blocks.N.mlp.fc2.bias` | bias ของ MLP fc2 |
| `final_ln.scale` | scale ของ LayerNorm ชั้นสุดท้าย |
| `final_ln.shift` | shift ของ LayerNorm ชั้นสุดท้าย |

การแมปนี้เป็นฟังก์ชันที่คงที่ บทเรียนส่งมาเป็น dict ที่ loader วนลูปผ่าน

### fixture แบบ stub

น้ำหนัก GPT-2 จริงมีขนาด 0.5 GB เดโมไม่ดาวน์โหลดไฟล์เหล่านั้น แต่จะสร้างไฟล์ safetensors fixture ขนาดเล็กตอนรันครั้งแรก โดยใช้รูปแบบการตั้งชื่อ GPT-2 แบบเดียวกันและ shape ที่เหมาะกับโมเดล 12 block ที่ d_model 192 แทน 768 fixture นี้มีโครงสร้างที่เหมาะสมสำหรับทดสอบทุก code path ของ loader เปลี่ยน fixture เป็นไฟล์จริงได้เลย และ loader ทำงานได้โดยไม่ต้องแก้ไข

```figure
cc-weight-remap
```

## ลงมือสร้าง (Build It)

`code/main.py` จะเขียน:

- replica ขนาดเล็กของ `GPTModel` จากบทเรียนที่ 35 เพื่อให้บทเรียนนี้ทำงานได้ด้วยตัวเอง
- `make_pretrained_to_local(num_layers)` ซึ่งขยายรายการต่อ layer
- `load_safetensors(model, path)` ซึ่งวนลูปชื่อ แมปชื่อ ตรวจ shape transpose น้ำหนักแบบ conv1d และกำหนดค่าภายใต้ `torch.no_grad()` คืนค่า `LoadReport`
- `make_stub_safetensors(path, cfg)` ซึ่งสร้างไฟล์ fixture ที่ใช้รูปแบบการตั้งชื่อ pretrained แบบเดียวกันทุกประการ
- เดโมที่สร้าง `outputs/gpt2-stub.safetensors` ตอนรันครั้งแรก สร้างโมเดลใหม่ บันทึกข้อความต่อเนื่องหนึ่งข้อความจากการสุ่มค่าเริ่มต้น โหลด stub บันทึกข้อความต่อเนื่องอีกข้อความ พิมพ์ทั้งสองข้อความ และตรวจสอบว่าทั้งสองต่างกัน (การโหลดเปลี่ยนโมเดลจริงๆ)

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

ผลลัพธ์: path ของ fixture, log การโหลดรายชื่อ, สรุป `LoadReport`, ข้อความต่อเนื่องก่อนการโหลด, ข้อความต่อเนื่องหลังการโหลด และ shape mismatch จาก tensor ที่เสียโดยตั้งใจหนึ่งตัวซึ่งฉีดเข้าไปใน fixture เพื่อทดสอบเส้นทางความล้มเหลว

## สแตก (Stack)

- `safetensors` สำหรับรูปแบบไฟล์บนดิสก์และ streaming reader
- `torch` สำหรับโมเดลและการคำนวณการกำหนดค่า
- ไม่ใช้ `transformers` ไม่ใช้ `huggingface_hub` ไม่มีการเรียกเครือข่าย

## รูปแบบการใช้งานจริงในระบบโปรดักชัน (Production patterns in the wild)

มีสามรูปแบบที่ทำให้ loader ทำงานได้กับน้ำหนักที่คุณไม่ได้สร้างเอง

**ตรวจสอบไฟล์ให้เรียบร้อยก่อนการกำหนดค่าทุกครั้ง** เปิดไฟล์ แสดงชื่อ tensor ทุกตัวพร้อม dtype และ shape รันการแมปทั้งหมดพร้อมการตรวจ shape และเริ่มกำหนดค่าก็ต่อเมื่อผ่านทั้งหมดแล้วเท่านั้น โมเดลที่โหลดได้ครึ่งเดียวคือเครื่องมือสร้างความล้มเหลวแบบเงียบๆ

**บันทึกทุกการกำหนดค่าพร้อมชื่อต้นทางและชื่อปลายทาง** เมื่อมีอะไรผิดปกติ log จะบอกว่า tensor ไหนไปลงที่ใด ทางเลือกอื่นคือต้องอ่าน hexdump dataclass `LoadReport` ในบทเรียนนี้ติดตาม list ของ `loaded`, `missing`, `unexpected` และ `shape_mismatch` และพิมพ์สรุปเมื่อจบ

**LM head เป็น alias ของ weight tying ไม่ใช่สำเนาแยก** การตั้งค่า `model.lm_head.weight = model.tok_embed.weight` หลังจากโหลด `tok_embed` เป็นรูปแบบมาตรฐาน การคัดลอกเมทริกซ์ embedding ไปยังพารามิเตอร์ `lm_head.weight` ใหม่จะทำให้ tying ขาด และจำนวนพารามิเตอร์ของคุณจะเพิ่มเป็นสองเท่าโดยไม่รู้ตัว

## การนำไปใช้ (Use It)

- loader ทำงานได้กับไฟล์ safetensors ใดก็ได้ที่ใช้รูปแบบการตั้งชื่อ pretrained ไฟล์ GPT-2 จริง (small / medium / large / xl) ใช้งานได้โดยไม่ต้องแก้โค้ด ต่างกันแค่ config ของโมเดลเท่านั้น
- รูปแบบเดียวกันขยายไปยังน้ำหนักของ LLaMA, Mistral, Qwen ได้เมื่อคุณอัปเดต name map การตรวจ shape และ report ยังคงเหมือนเดิม
- การสร้างข้อความทดสอบความถูกต้องหลังการโหลดเป็นด่านตรวจที่รวดเร็ว: ถ้าตัวอย่างหลังโหลดดูเหมือนตัวอย่างก่อนโหลด แปลว่าการโหลดไม่ได้เปลี่ยนโมเดล ซึ่งหมายความว่าการแมปพลาด tensor ทุกตัวไปโดยไม่มีใครรู้

## แบบฝึกหัด (Exercises)

1. เพิ่ม argument `dtype` ให้ loader ที่แปลง dtype ของแต่ละ tensor เป็น dtype เป้าหมาย (`bfloat16`, `float16`, `float32`) ระหว่างการกำหนดค่า ยืนยันว่าโมเดล `float32` สามารถลด dtype เป็น `bfloat16` ได้และยังสร้างข้อความได้
2. เพิ่ม argument `expected_layers` ที่ปฏิเสธการโหลด checkpoint ถ้า index ของ `h.N` ไม่ตรงกับ `num_layers` ของโมเดล
3. เสียบ loader เข้ากับฟังก์ชันสร้างข้อความของบทเรียนที่ 35 และสร้างตัวอย่างสองชุดเคียงข้างกัน: ชุดหนึ่งจากการสุ่มค่าเริ่มต้น อีกชุดจาก fixture ที่โหลดแล้ว
4. เพิ่มเส้นทาง export: เขียนสถานะปัจจุบันของโมเดลลงในไฟล์ safetensors ใหม่โดยใช้รูปแบบการตั้งชื่อ pretrained ทดสอบ round trip ของ loader และยืนยันว่า report ไม่มี shape mismatch เลย
5. ขยาย `NAME_MAP` ให้รองรับรูปแบบการตั้งชื่อ LLaMA (ไม่มี bias, RMSNorm, layout qkv แบบ fused) แล้วรัน loader ซ้ำบน fixture stub ของ LLaMA ที่คุณสร้างขึ้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริงๆ |
|------|-----------------|------------------------|
| Name map | "การ remap key" | ฟังก์ชันที่แมปชื่อ tensor ของ pretrained ไปยังชื่อพารามิเตอร์ภายในเครื่อง โดยปกติเป็น dict ตรงตัวที่มีหนึ่งรายการต่อ layer index ซึ่งขยายด้วย loop |
| Shape mismatch | "shape ผิด" | tensor ของ pretrained มีอยู่ภายใต้ชื่อที่แมปแล้ว แต่มิติของมันไม่ตรงกับพารามิเตอร์ภายในเครื่อง loader จะปฏิเสธการกำหนดค่าและบันทึกคู่นั้นไว้ |
| Transpose-on-load | "layout ของ Conv1d" | GPT-2 ที่เผยแพร่เก็บ projection ของ attention และ MLP ในรูป transpose ของสิ่งที่ nn.Linear คาดหวัง loader จะ transpose ระหว่างการกำหนดค่า |
| Weight tying alias | "LM head ที่ใช้ร่วมกัน" | การตั้งค่า model.lm_head.weight = model.tok_embed.weight เพื่อให้ head และ embedding ใช้ storage ร่วมกัน head จึงไม่อยู่ในไฟล์เพราะเหตุนี้ |
| Load report | "สรุปความครอบคลุม" | dataclass ขนาดเล็กที่ติดตาม list ของ loaded, missing, unexpected และ shape_mismatch การพิมพ์ออกมาคือวิธีที่คุณบอกได้ว่าการโหลดสำเร็จหรือไม่ |
## การอ่านเพิ่มเติม (Further Reading)

- Phase 19 บทเรียนที่ 35 สำหรับสถาปัตยกรรมที่รับค่าน้ำหนักเข้ามา
- Phase 19 บทเรียนที่ 36 สำหรับลูปการเทรนที่สร้าง checkpoint ที่มีรูปร่างเดียวกัน
- Phase 10 บทเรียนที่ 11 (quantization) สำหรับวิธีจัดการน้ำหนักที่โหลดมาแล้วเมื่อหน่วยความจำมีจำกัด
- Phase 10 บทเรียนที่ 13 (การสร้าง LLM pipeline ที่สมบูรณ์) สำหรับวงจรชีวิตทั้งหมดรอบการโหลดและ inference
