# การประเมินผล — FID, CLIP Score, Human Preference (Evaluation — FID, CLIP Score, Human Preference)

> ทุกลีดเดอร์บอร์ดของโมเดล generative อ้างอิง FID, CLIP score และ win rate จาก human-preference arena แต่ละตัวเลขมีจุดอ่อนที่นักวิจัยที่ตั้งใจจะเล่นระบบสามารถใช้ประโยชน์ได้ ถ้าคุณไม่รู้จุดอ่อนเหล่านี้ คุณจะแยกไม่ออกระหว่างการพัฒนาที่แท้จริงกับการรันที่เป็นการเล่นระบบ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 8 · 01 (Taxonomy), Phase 2 · 04 (Evaluation Metrics)
**Time:** ~45 minutes

## ปัญหา (The Problem)

โมเดล generative ถูกตัดสินจาก *คุณภาพของ sample* และ *การทำตาม conditioning* ทั้งสองอย่างไม่มีการวัดแบบ closed-form โมเดลของคุณต้องสร้างรูปภาพ 10,000 รูป จากนั้นต้องมีบางอย่างให้คะแนนรูปเหล่านั้น และคุณต้องเชื่อถือคะแนนนั้นข้ามตระกูลโมเดล ข้ามความละเอียด และข้ามสถาปัตยกรรม มีสามเมตริกที่ผ่านการคัดกรองมาได้ตั้งแต่ปี 2014 ถึง 2026:

- **FID (Fréchet Inception Distance).** ระยะห่างระหว่างสองการแจกแจง ได้แก่ภาพจริงและภาพที่สร้างขึ้น ในพื้นที่ feature ของ Inception network ค่ายิ่งต่ำยิ่งดี
- **CLIP score.** cosine similarity ระหว่าง CLIP-image embedding ของภาพที่สร้างขึ้นกับ CLIP-text embedding ของ prompt ค่ายิ่งสูงยิ่งดี ใช้วัดการทำตาม prompt
- **Human preference.** นำสองโมเดลมาแข่งกันแบบตัวต่อตัวกับ prompt เดียวกัน ให้มนุษย์ (หรือโมเดลระดับ GPT-4) เลือกผลที่ดีกว่า แล้วรวมผลเป็นคะแนน Elo

คุณจะเจอเมตริกอื่นด้วย ได้แก่ IS (inception score ซึ่งแทบไม่ใช้แล้ว), KID, CMMD, ImageReward, PickScore, HPSv2 และ MJHQ-30k แต่ละตัวแก้จุดอ่อนของตัวก่อนหน้า

## แนวคิด (The Concept)

![FID, CLIP, and preference: three axes, different failure modes](../assets/evaluation.svg)

### FID — คุณภาพของ sample

Heusel et al. (2017) ขั้นตอน:

1. ดึง feature ของ Inception-v3 (2048 มิติ) จากภาพจริง N รูป และภาพที่สร้างขึ้น N รูป
2. fit Gaussian กับแต่ละกลุ่ม โดยคำนวณ mean $\mu_r, \mu_g$ และ covariance $\Sigma_r, \Sigma_g$
3. $\text{FID} = \lVert \mu_r - \mu_g \rVert^2 + \mathop{\mathrm{Tr}}\left(\Sigma_r + \Sigma_g - 2 \cdot (\Sigma_r \cdot \Sigma_g)^{0.5}\right)$

การตีความ: ระยะ Fréchet ระหว่าง multivariate Gaussian สองตัวในพื้นที่ feature ค่ายิ่งต่ำ การแจกแจงยิ่งคล้ายกัน

จุดอ่อน:
- **มีอคติเมื่อ N น้อย** FID คำนวณจากค่าเฉลี่ยของกำลังสองบนการแจกแจงของ feature เมื่อ N น้อย covariance จะถูกประมาณต่ำเกินไป ทำให้ได้ FID ต่ำแบบผิดๆ ควรใช้ $N \ge 10{,}000$ เสมอ
- **ขึ้นกับ Inception** Inception-v3 ถูกเทรนบน ImageNet โดเมนที่ห่างจาก ImageNet มาก (ใบหน้า งานศิลปะ ภาพที่มีข้อความ) จะให้ FID ที่ไม่มีความหมาย ควรใช้ feature extractor เฉพาะโดเมน
- **การเล่นระบบ** การ overfit ต่อ prior ของ Inception ให้ FID ต่ำโดยที่คุณภาพภาพไม่ได้ดีขึ้นจริง ใช้ CMMD (ด้านล่าง) เพื่อแก้ปัญหานี้

### CLIP score — การทำตาม prompt

Radford et al. (2021) สำหรับภาพที่สร้างขึ้นหนึ่งภาพและ prompt หนึ่ง prompt:

```
clip_score = cos_sim( CLIP_image(x_gen), CLIP_text(prompt) )
```

เฉลี่ยข้ามภาพที่สร้างขึ้น 30k ภาพ ได้เป็นสเกลาร์ที่เทียบกันได้ระหว่างโมเดล

จุดอ่อน:
- **จุดบอดของ CLIP เอง** CLIP มี compositional reasoning ที่อ่อน (เช่น "a red cube on a blue sphere" มักผิดพลาด) โมเดลจึงอาจได้ CLIP score สูงโดยไม่ได้ทำตาม prompt ที่ซับซ้อนจริงๆ
- **อคติต่อ prompt สั้น** prompt สั้นมีการจับคู่ CLIP-image ในโลกจริงมากกว่า prompt ยาวจึงได้ CLIP score ต่ำลงโดยกลไก
- **การเล่นระบบผ่าน prompt** การใส่คำว่า "high quality, 4k, masterpiece" ใน prompt ทำให้ CLIP score สูงขึ้นโดยไม่ได้ทำให้การผูกระหว่างภาพกับข้อความดีขึ้น

CMMD (Jayasumana et al., 2024) แก้จุดอ่อนบางส่วนได้ โดยใช้ feature ของ CLIP แทน Inception และใช้ maximum-mean discrepancy แทน Fréchet ทำให้ตรวจจับความต่างด้านคุณภาพที่ละเอียดได้ดีกว่า

### Human preference — ground truth

เลือก pool ของ prompt สร้างภาพด้วยโมเดล A และโมเดล B แสดงคู่ผลให้มนุษย์ (หรือ LLM judge ที่แข็งแรง) ดู แล้วรวมชัยชนะเป็นคะแนน Elo หรือ Bradley-Terry เบนช์มาร์กที่ใช้กันมีดังนี้:

- **PartiPrompts (Google)**: prompt หลากหลาย 1,600 รายการ แบ่งเป็น 12 หมวด
- **HPSv2**: คำอธิบายจากมนุษย์ 107k รายการ ใช้กันแพร่หลายเป็นตัวแทนอัตโนมัติ
- **ImageReward**: คู่ preference ระหว่าง prompt กับภาพ 137k คู่ ใช้ใบอนุญาต MIT
- **PickScore**: เทรนบน preference 2.6M รายการจาก Pick-a-Pic
- **image arena แบบ Chatbot-Arena**: https://imagearena.ai/ และอื่นๆ

จุดอ่อน:
- **ความแปรปรวนของ judge** ผู้ที่ไม่ใช่ผู้เชี่ยวชาญมี preference ต่างจากผู้เชี่ยวชาญ ควรใช้ทั้งสองกลุ่ม
- **การกระจายของ prompt** prompt ที่เลือกมาอย่างเจาะจงจะเอื้อต่อโมเดลตระกูลใดตระกูลหนึ่ง ต้องบันทึกไว้เสมอ
- **LLM judge ถูก reward hack** GPT-4 judge จะหลงเชื่อผลลัพธ์ที่ดูสวยแต่ผิด ควรตรวจสอบเทียบกับมนุษย์

## การใช้ร่วมกัน (Use together)

รายงานการประเมินระดับ production ควรมี:

1. FID บน sample 10-30k รูป เทียบกับการแจกแจงภาพจริงที่เก็บไว้ (คุณภาพของ sample)
2. CLIP score / CMMD บน sample เดียวกันเทียบกับ prompt ของมัน (การทำตาม)
3. win rate ใน arena แบบปกปิดเทียบกับโมเดลก่อนหน้า (preference โดยรวม)
4. การวิเคราะห์จุดอ่อน: สุ่มผลลัพธ์ 50 รายการ แล้วทำเครื่องหมายปัญหาที่รู้จัก (กายวิภาคของมือ การเรนเดอร์ข้อความ จำนวนวัตถุที่สอดคล้องกัน)

เมตริกเดี่ยวๆ ทุกตัวล้วนชวนให้เข้าใจผิด เมตริกสามตัวที่ยืนยันซึ่งกันและกัน บวกกับการตรวจสอบเชิงคุณภาพ ถึงจะเป็นข้อเรียกร้องที่น่าเชื่อถือ

```figure
gx-fid-distributions
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน FID, การคำนวณแบบ CLIP-score และการรวมคะแนน Elo บน "feature vector" สังเคราะห์ (เราใช้ vector 4 มิติแทน feature ของ Inception) คุณจะเห็น:

- การคำนวณ FID บน N เล็กและ N ใหญ่ พร้อมอคติที่เกิดขึ้น
- "CLIP score" ในรูป cosine similarity ระหว่าง pool ของ feature
- กฎการอัปเดต Elo จากสตรีมของ preference สังเคราะห์

### ขั้นที่ 1: FID ในสี่บรรทัด

```python
def fid(real_features, gen_features):
    mu_r, cov_r = mean_and_cov(real_features)
    mu_g, cov_g = mean_and_cov(gen_features)
    mean_diff = sum((a - b) ** 2 for a, b in zip(mu_r, mu_g))
    trace_term = trace(cov_r) + trace(cov_g) - 2 * sqrt_cov_product(cov_r, cov_g)
    return mean_diff + trace_term
```

### ขั้นที่ 2: cosine similarity แบบ CLIP

```python
def clip_like(image_feat, text_feat):
    dot = sum(a * b for a, b in zip(image_feat, text_feat))
    norm = math.sqrt(dot_self(image_feat) * dot_self(text_feat))
    return dot / max(norm, 1e-8)
```

### ขั้นที่ 3: การรวมคะแนนแบบ Elo

```python
def elo_update(r_a, r_b, winner, k=32):
    expected_a = 1 / (1 + 10 ** ((r_b - r_a) / 400))
    actual_a = 1.0 if winner == "a" else 0.0
    r_a_new = r_a + k * (actual_a - expected_a)
    r_b_new = r_b - k * (actual_a - expected_a)
    return r_a_new, r_b_new
```

## ข้อควรระวัง (Pitfalls)

- **FID ที่ N=1000** ฮิวริสติกนี้ไม่น่าเชื่อถือเมื่อ N ต่ำกว่า 10k งานวิจัยที่รายงาน FID ที่ N ต่ำคือการเล่นระบบ
- **การเปรียบเทียบ FID ข้ามความละเอียด** การปรับขนาดเป็น 299×299 ของ Inception เปลี่ยนการแจกแจงของ feature ให้เปรียบเทียบเฉพาะที่ความละเอียดเท่ากันเท่านั้น
- **รายงาน seed เดียว** รันอย่างน้อย 3 seed และรายงานค่าส่วนเบี่ยงเบนมาตรฐานด้วย
- **CLIP score พองขึ้นจาก negative prompt** บาง pipeline ดัน CLIP ให้สูงขึ้นด้วยการ overfit prompt ตรวจสอบความอิ่มตัวทางภาพด้วย
- **Elo มีอคติจาก prompt ที่ซ้ำกัน** ถ้าทั้งสองโมเดลเคยเห็น prompt ของเบนช์มาร์กระหว่างการเทรน Elo จะไม่มีความหมาย ใช้ชุด prompt ที่ held-out
- **human eval เอนเอียงจากกลุ่มผู้ทำงานจ้างจำนวนมาก** Prolific และ MTurk มักมีผู้ให้คำอธิบายที่อายุน้อยกว่าและคุ้นเคยเทคโนโลยี ควรผสมกับผู้เชี่ยวชาญด้านศิลปะและการออกแบบที่ถูกคัดเลือกมา

## การนำไปใช้ (Use It)

โปรโตคอลการประเมินระดับ production ในปี 2026:

| Pillar | Minimum | Recommended |
|--------|---------|-------------|
| คุณภาพของ sample | FID บน 10k เทียบกับภาพจริงที่ held-out | + CMMD บน 5k + FID บน subset ตามหมวด |
| การทำตาม prompt | CLIP score บน 30k | + HPSv2 + ImageReward + การตอบคำถามแบบ VQA |
| Preference | 200 คู่แบบปกปิดเทียบกับ baseline | + 2000 คู่จากมนุษย์ + LLM judge + Chatbot Arena |
| การวิเคราะห์จุดอ่อน | 50 รายการที่มนุษย์ทำเครื่องหมาย | 500 รายการที่มนุษย์ทำเครื่องหมาย + safety classifier อัตโนมัติ |

ทั้งสี่ pillar ในรายงานเดียวคือข้อเรียกร้องที่น่าเชื่อถือ ถ้ามีเพียงหนึ่ง pillar ก็เป็นแค่การตลาด

## การนำขึ้นใช้งานจริง (Ship It)

บันทึก `outputs/skill-eval-report.md` Skill รับ checkpoint ของโมเดลใหม่กับ baseline แล้วสร้างแผนการประเมินฉบับเต็ม ได้แก่ ขนาด sample เมตริก probe สำหรับจุดอ่อน และเกณฑ์การอนุมัติ

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` เปรียบเทียบ FID ที่ N=100 กับ N=1000 บนการแจกแจงสังเคราะห์เดียวกัน รายงานขนาดของอคติ
2. **ปานกลาง.** เขียน CMMD จาก feature สังเคราะห์แบบ CLIP (ดูสูตรใน Jayasumana et al., 2024) เปรียบเทียบความไวต่อความต่างด้านคุณภาพกับ FID
3. **ยาก.** ทำซ้ำ setup ของ HPSv2: นำ image-prompt pair 1000 คู่จาก subset ของ Pick-a-Pic มา fine-tune scorer ขนาดเล็กที่ใช้ CLIP บน preference แล้ววัดความสอดคล้องกับชุด held-out

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูดกัน | ความหมายจริงๆ |
|------|-----------------|-----------------------|
| FID | "Fréchet Inception Distance" | ระยะ Fréchet ระหว่างการ fit Gaussian ของ feature Inception ที่เป็นภาพจริงกับภาพที่สร้างขึ้น |
| CLIP score | "Text-image similarity" | cosine similarity ระหว่าง embedding ของภาพและข้อความจาก CLIP |
| CMMD | "ตัวแทนของ FID" | MMD บน feature ของ CLIP มีอคติน้อยกว่า และไม่ต้องสมมติ Gaussian |
| IS | "Inception score" | Exp KL(p(y|x) || p(y)); สัมพันธ์กับโมเดลสมัยใหม่ได้ไม่ดี ปัจจุบันเลิกใช้แล้ว |
| HPSv2 / ImageReward / PickScore | "ตัวแทน preference ที่เรียนรู้มา" | โมเดลขนาดเล็กที่เทรนบน preference ของมนุษย์ ใช้เป็น judge อัตโนมัติ |
| Elo | "คะแนนหมากรุก" | การรวมชัยชนะแบบคู่ด้วย Bradley-Terry |
| PartiPrompts | "ชุด prompt มาตรฐานของเบนช์มาร์ก" | prompt ที่ Google คัดไว้ 1,600 รายการ ใน 12 หมวด |
| FD-DINO | "ตัวแทน self-supervised" | FD ที่ใช้ feature ของ DINOv2 ดีกว่าสำหรับโดเมนที่อยู่นอก ImageNet |

## หมายเหตุด้านการผลิต: การประเมินผลก็เป็นงาน inference เช่นกัน (Production note: evaluation is an inference workload too)

การรัน FID บน sample 10k หมายถึงการสร้างภาพ 10k รูป สำหรับ SDXL base ขั้นตอน 50 ที่ความละเอียด 1024² บน L4 ตัวเดียว ใช้เวลาประมาณ 11 ชั่วโมงสำหรับ inference แบบ single-request งบประมาณการประเมินผลเป็นของจริง และกรอบความคิดนี้ตรงกับสถานการณ์ offline inference เลย (เพิ่ม throughput ให้สูงสุด ไม่สนใจ TTFT):

- **batch ให้หนัก ไม่ต้องสนใจ latency** การประเมินแบบ offline ใช้ static batching ที่ใหญ่ที่สุดเท่าที่หน่วยความจำจะรับได้ `pipe(...).images` ร่วมกับ `num_images_per_prompt=8` บน H100 80GB ทำงานได้เร็วกว่าแบบ single-request ในเวลาจริงประมาณ 4-6 เท่า
- **แคช feature ของภาพจริง** การดึง feature ของ Inception (FID) หรือ CLIP (CLIP-score, CMMD) จากชุดอ้างอิงภาพจริงทำเพียง *ครั้งเดียว* แล้วเก็บเป็น `.npz` อย่าคำนวณใหม่ทุกครั้งที่ประเมิน

สำหรับ CI / regression gate: รัน FID + CLIP score บน subset 500 sample ต่อ PR (ประมาณ 30 นาที) และรัน FID เต็ม 10k + HPSv2 + Elo ทุกคืน
## อ่านเพิ่มเติม (Further Reading)

- [Heusel et al. (2017). GANs Trained by a Two Time-Scale Update Rule Converge to a Local Nash Equilibrium (FID)](https://arxiv.org/abs/1706.08500) — เปเปอร์ FID
- [Jayasumana et al. (2024). Rethinking FID: Towards a Better Evaluation Metric for Image Generation (CMMD)](https://arxiv.org/abs/2401.09603) — CMMD
- [Radford et al. (2021). Learning Transferable Visual Models from Natural Language Supervision (CLIP)](https://arxiv.org/abs/2103.00020) — CLIP
- [Wu et al. (2023). HPSv2: A Comprehensive Human Preference Score](https://arxiv.org/abs/2306.09341) — HPSv2
- [Xu et al. (2023). ImageReward: Learning and Evaluating Human Preferences for Text-to-Image Generation](https://arxiv.org/abs/2304.05977) — ImageReward
- [Yu et al. (2023). Scaling Autoregressive Models for Content-Rich Text-to-Image Generation (Parti + PartiPrompts)](https://arxiv.org/abs/2206.10789) — PartiPrompts
- [Stein et al. (2023). Exposing flaws of generative model evaluation metrics](https://arxiv.org/abs/2306.04675) — สำรวจรูปแบบความล้มเหลวของเมตริกการประเมินโมเดลเจนเนอเรทีฟ
