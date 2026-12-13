# Cross-Attention Fusion

> เลเยอร์ projection จับคู่ image vector หนึ่งตัวเข้ากับ caption vector หนึ่งตัว แต่ vision-language decoder จริงต้องให้ทุก text token attend ไปยังทุก patch token เพื่อให้โมเดลผูกแต่ละคำกับบริเวณในภาพได้ Cross-attention คือกลไกที่ทำให้การ grounding นี้เกิดขึ้น text เป็น query ส่วน vision เป็น key และ value คอยตอบ บทเรียนนี้สร้าง cross-attention block, causal text self-attention และ mask shape ที่ทำให้ทั้งสองส่วนถูกต้อง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37 (Track B foundations)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน multi-head cross-attention โดยที่ query stream เป็น text และ key/value stream เป็น vision
- ประกอบ decoder block ด้วย causal self-attention + cross-attention + feed-forward
- ทำ mask shape ให้ถูกต้อง: causal mask สำหรับ self-attention, ไม่ใช้ mask สำหรับ cross-attention
- รัน forward pass ด้วย text token เป็น batch และ image token จำนวนคงที่

## ปัญหา (The Problem)

การเอา image token และ text token มาต่อเป็นลำดับเดียวเป็นทางเลือกการ fusion หนึ่ง (early fusion ซึ่งเป็นแนวทางที่ Chameleon และ Emu3 ใช้) Cross-attention เป็นอีกทางหนึ่ง (late fusion ซึ่ง Flamingo เป็นผู้นำมาใช้ และ decoder แบบ Flamingo ทุกตัวหลังจากนั้นก็ทำตาม) ใน late fusion text decoder ทำงานกับ text token เท่านั้น และเอื้อมไปยัง image stream ผ่าน cross-attention ในทุกเลเยอร์

Late fusion มีข้อดีสองข้อ ข้อแรก text stream ยังสะอาดอยู่ และโมเดลยังคงความสามารถแบบ text-only ไว้ได้ ข้อสอง image stream คำนวณหนึ่งครั้งต่อภาพและนำไปใช้ซ้ำในทุก decode step ทำให้การ generate ถูกแม้กับ caption ที่ยาว ต้นทุนคือมี attention sub-layer เพิ่มขึ้นหนึ่งชั้นในแต่ละ block

## แนวคิด (The Concept)

```mermaid
flowchart TB
  Image[image tokens B x Nv x D] --> Vis[frozen vision encoder]
  Vis --> Mem[memory tokens B x Nv x D]
  Text[text token ids] --> Emb[text embedding]
  Emb --> Self[masked self-attention]
  Self --> Cross[cross-attention queries=text keys/values=memory]
  Cross --> FFN[feed-forward]
  FFN --> Out[next-token logits]
  Mem --> Cross
```

```mermaid
flowchart LR
  Q[text Q B x H x Nt x d] --> Scores[Q K^T / sqrt d]
  K[image K B x H x Nv x d] --> Scores
  Scores --> Soft[softmax over Nv]
  V[image V B x H x Nv x d] --> Out
  Soft --> Out[output B x H x Nt x d]
```

### Mask shapes

Attention สองแบบภายใน decoder block ต้องใช้ mask ที่ต่างกัน:

| Attention | Query length | Key length | Mask | Why |
|-----------|--------------|------------|------|-----|
| Self-attention | `Nt` (text) | `Nt` (text) | Causal: lower-triangular `(Nt, Nt)` | Text token ห้ามมองไปข้างหน้าระหว่าง autoregression |
| Cross-attention | `Nt` (text) | `Nv` (vision) | No mask | ทุก text position มองเห็นภาพทั้งภาพ |

บทเรียนมีฟังก์ชันตรวจสอบ shape หนึ่งตัว เพื่อให้ความผิดพลาดจากการสลับสอง mask นี้แสดงออกมาเป็น `ValueError` แทนที่จะเป็น loss curve ที่พังโดยไม่มีใครสังเกต

### Why no mask on cross-attention

ภาพถูกสังเกตครบทั้งหมดก่อนที่จะเริ่ม generate text `t` ของ caption สามารถ attend ไปยัง patch ใดก็ได้ของภาพ เพราะ patch ของภาพไม่มีลำดับเวลา บาง variant ของ Flamingo เพิ่ม masking pattern ต่อ sample เมื่อมีการสลับหลายภาพกับช่วงของ text แต่สำหรับภาพเดียวกับ caption หนึ่งชุด cross-attention มองเห็นทุกอย่าง

### Key/value caching

Key และ value ของภาพถูกคำนวณครั้งเดียวตอนเริ่ม decode และเก็บไว้ใน cache แต่ละ text token ใหม่ใช้ cache นี้โดยไม่ต้องคำนวณซ้ำ นี่คือเหตุผลที่การ captioning เร็วตอน inference: ViT ที่หนักทำงานครั้งเดียว cross-attention นำ key และ value กลับมาใช้ในทุก step บทเรียนเปิดเผย cache และทดสอบเส้นทางที่ cache ถูกใช้งาน

### Block composition

Decoder block ทำงานตามลำดับ: pre-LN -> self-attention -> residual -> pre-LN -> cross-attention -> residual -> pre-LN -> feed-forward -> residual มีสาม sub-layer และแต่ละตัวมี LayerNorm ของตัวเอง เปเปอร์ของ Flamingo เพิ่ม tanh gate ที่เรียนรู้ได้บน cross-attention โดยตั้งค่าเริ่มต้นเป็นศูนย์ เพื่อให้ language model ที่ถูก freeze เริ่มต้นโดยไม่เปลี่ยนแปลง และการเทรนมีเสถียรภาพ baseline มาตรฐาน (ที่ใช้ในบทนี้) ไม่มี gate

```python
class DecoderBlock:
  def forward(self, text_tokens, image_tokens, text_mask, cross_mask):
      text_tokens = text_tokens + self.self_attn(self.ln1(text_tokens),
                                                 mask=text_mask)
      text_tokens = text_tokens + self.cross_attn(self.ln2(text_tokens),
                                                  image_tokens,
                                                  mask=cross_mask)
      text_tokens = text_tokens + self.ffn(self.ln3(text_tokens))
      return text_tokens
```

```figure
ch-crossattn-fan
```

## สร้างเอง (Build It)

`code/main.py` ทำสิ่งต่อไปนี้:

- `CrossAttention(hidden, heads)` multi-head cross-attention ที่มีเลเยอร์ projection `q` และ `kv` แยกกัน
- `CausalSelfAttention(hidden, heads)` masked self-attention จาก standard decoder
- `DecoderBlock` ประกอบสาม sub-layer ด้วย pre-LN residual
- `VisionLanguageDecoder` decoder สี่เลเยอร์ที่รับ output จาก mock vision encoder และ text embedding table ขนาดเล็ก
- `causal_mask(length)` คืนค่า `(length, length)` lower-triangular boolean tensor
- demo ที่ป้อน batch ของ text sequence สองชุดที่มีความยาว 10 พร้อม image memory ที่มีความยาว 197 แล้วพิมพ์ output shape, self-attention mask shape และ norm ของ cross-attention output ในแต่ละ position

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

Output: decoder ให้ `(2, 10, text_vocab)` logits tensor Mask shape คือ `(10, 10)` การตรวจสอบการใช้ KV-cache ยืนยันว่า logits ที่ได้จาก path ที่ใช้ cache และ path ที่ไม่ใช้ cache เหมือนกันทุกประการ

## นำไปใช้ (Use It)

Cross-attention ปรากฏใน production สองตระกูล:

- **Flamingo และ IDEFICS** แทรก cross-attention sub-layer ทุก K บล็อกของ language model โดยใช้ LM ที่ถูก freeze adapter ของ vision-language คือ cross-attention block พร้อม gate ของมัน
- **BLIP-2** Q-Former ใช้ cross-attention จากชุด query token คงที่ 32 ตัวไปยัง image feature แล้วนำ query ไป project เข้าสู่ embedding space ของ LM

โครงสร้าง block ในบทเรียนนี้แมปตรงกับทั้งสองระบบ และวินัยด้านการใช้ mask (causal บน self, ไม่มีบน cross) ก็เหมือนกัน

## การทดสอบ (Tests)

`code/test_main.py` ครอบคลุม:

- causal mask เป็น lower-triangular และมี boolean shape ตามที่คาดไว้
- cross-attention output shape เป็น `(B, Nt, hidden)` โดยไม่ขึ้นกับความยาวของ key
- KV-cache path ให้ผลตรงกับ uncached path ภายใน float tolerance
- shape ไม่ตรงกันระหว่าง text stream และ image stream ต้อง raise `ValueError` ที่ชัดเจน
- forward pass ของ decoder เต็มรูปแบบให้ batch และ sequence shape ที่ถูกต้อง

รันการทดสอบ:

```bash
python3 -m unittest code/test_main.py
```

## แบบฝึกหัด (Exercises)

แบบฝึกหัดที่ 1. เพิ่ม tanh gate ที่เรียนรู้ได้เข้าไปใน cross-attention residual (เทคนิคของ Flamingo) และตรวจสอบว่าการเทรนลู่เข้าได้จาก gate ที่เริ่มต้นใกล้ศูนย์ gate เริ่มที่ 0 โมเดลจะกลับไปทำงานแบบ text-only ก่อนที่จะผสม image stream เข้ามา

แบบฝึกหัดที่ 2. เขียน interleaved attention ที่ decoder เดียวกันรับหลายภาพและหลาย text segment สร้าง cross-attention mask ต่อ sample ที่ป้องกันไม่ให้ text segment 2 attend ไปยังภาพที่ 1

แบบฝึกหัดที่ 3. ทำ profiling ของ cross-attention เทียบกับ self-attention layer ที่ `Nt=64, Nv=576` (กริด 24x24 ที่ความละเอียดสูงขึ้น) ต้นทุนของ cross-attention คือ `Nt * Nv` และจะครองสัดส่วนเมื่อความละเอียดภาพสูง

แบบฝึกหัดที่ 4. เพิ่ม query-side dropout บน cross-attention map และวัดความหลากหลายของ caption บน demo (ความแปรปรวนของ caption sample จะเพิ่มขึ้นเมื่อใช้ dropout บน cross map)

แบบฝึกหัดที่ 5. แทนที่ cross-attention layer ด้วย attention block แบบ Q-Former ที่ query pool คงที่ 32 token attend ไปยัง image feature หนึ่งครั้งในแต่ละเลเยอร์

## คำศัพท์สำคัญ (Key Terms)

| Term | What it means |
|------|---------------|
| Late fusion | Text และ vision อยู่ในสอง stream แยกกัน cross-attention เชื่อมทั้งสองเข้าด้วยกันในทุก block |
| Cross-attention | Q มาจาก stream หนึ่ง ส่วน K และ V มาจากอีก stream |
| Causal mask | boolean mask แบบ lower-triangular ที่ป้องกันการมองไปข้างหน้าระหว่าง autoregression |
| KV cache | Key และ value ของภาพถูกเก็บไว้ครั้งเดียวและนำกลับมาใช้ในทุก decode step |
| Memory tokens | image token ที่ถูก freeze ซึ่ง decoder เอื้อมไปถึง |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- Flamingo (2022) สำหรับดีไซน์ late fusion มาตรฐานที่มี gated cross-attention
- BLIP-2 (2023) สำหรับ Q-Former ซึ่งก็คือ cross-attention block ที่แต่งตัวเป็น learned query pool
- IDEFICS (2023) สำหรับการทำซ้ำสูตรของ Flamingo ในรูปแบบ open-weight
