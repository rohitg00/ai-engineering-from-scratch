# การประเมินผลแบบมัลติโมดัล (Multimodal Evaluation)

> การเทรนเป็นแค่ครึ่งหนึ่งของลูป อีกครึ่งคือการวัดผล บทเรียนนี้สร้างพื้นผิวการประเมินสามแบบจากพื้นฐาน ได้แก่ การค้นคืนภาพ-คำบรรยาย รายงานเป็น R@1, R@5, R@10; การตอบคำถามจากภาพ (VQA) รายงานเป็นความแม่นยำแบบ exact match; และการสร้างคำบรรยายภาพ (image captioning) รายงานเป็น BLEU-4 แต่ละเมตริกคือฟังก์ชันหนึ่งที่ทำงานบน output ของโมเดล และชุดข้อมูลประเมินสังเคราะห์ที่รันเสร็จในไม่กี่วินาที

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 58-62 (Track E foundations: encoder, transformer, projection, cross-attention fusion, pretraining)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณ Recall@K จาก similarity matrix ระหว่าง embedding ของภาพและคำบรรยาย
- คำนวณความแม่นยำ exact-match ของ VQA จากโมเดลที่แมปคู่ (ภาพ, คำถาม) ไปยัง vocabulary คำตอบที่กำหนดไว้ตายตัว
- คำนวณ BLEU-4 จากลำดับ token ที่สร้างขึ้นและลำดับ token อ้างอิง โดยไม่ใช้ library ภายนอกใด ๆ
- รันเมตริกทั้งสามกับชุดข้อมูลสังเคราะห์ที่สร้างบนโมเดลที่เทรนแล้วจากบทเรียนที่ 62

## ปัญหา (The Problem)

สิ่งที่ล่อใจคือประกาศว่าโมเดลมัลติโมดัลเสร็จแล้วเมื่อ training loss คงที่ แต่ training loss วัดความพอดีกับการกระจายของข้อมูลเทรน มันไม่ได้วัดว่าโมเดลสามารถจัดอันดับคู่ในชุดข้อมูลที่ไม่เคยเห็นได้หรือไม่ ตอบคำถามได้หรือไม่ หรือเขียนคำบรรยายที่มนุษย์ยอมรับได้หรือไม่ พื้นผิวการประเมินมาตรฐานมีสามแบบ:

- **การค้นคืน (R@1, R@5, R@10)** สร้าง embedding ร่วมสำหรับคำบรรยาย query จากนั้นจัดอันดับภาพทุกภาพใน eval pool ด้วย cosine แล้วรายงานว่าภาพที่ตรงกันอยู่ใน top 1, top 5 หรือ top 10 หรือไม่ รูปแบบสมมาตร (image-to-text) ทำงานในลักษณะเดียวกัน
- **การตอบคำถามจากภาพ (exact match)** เมื่อได้คู่ (ภาพ, คำถาม) โมเดลจะ output token คำตอบหนึ่งตัว exact match เป็นค่า 1 บิตต่อหนึ่งตัวอย่าง คือทำนายคำตอบตรงกับคำตอบอ้างอิงหรือไม่ แล้วเฉลี่ยทั้งชุดประเมิน
- **การสร้างคำบรรยาย (BLEU-4)** สร้างคำบรรยายหนึ่งประโยค แล้วคำนวณค่าเฉลี่ยเชิงเรขาคณิตของความแม่นยำ 1-gram ถึง 4-gram เทียบกับคำบรรยายอ้างอิง พร้อม brevity penalty รูปแบบหลายอ้างอิง (multi-reference) เป็นมาตรฐาน คือภาพหนึ่งภาพมีคำบรรยายอ้างอิงหลายประโยค

แต่ละเมตริกเป็นฟังก์ชันที่เรียบง่าย บทเรียนนี้สร้างทั้งหมดด้วยโค้ดเพื่อให้คณิตศาสตร์จับต้องได้และพื้นผิวการประเมินอยู่ในการควบคุมของคุณ Benchmark suite จริง (MS-COCO, VQA v2, GQA, OK-VQA) เสียบเข้ากับรูปร่างฟังก์ชันเดียวกันได้

## แนวคิด (The Concept)

```mermaid
flowchart TB
  Model[trained multimodal model] --> Embed[joint embeddings on eval set]
  Embed --> Sim[similarity matrix]
  Sim --> R1[R at 1]
  Sim --> R5[R at 5]
  Sim --> R10[R at 10]
  Model --> VQA[predict answer token per question]
  VQA --> EM[exact match accuracy]
  Model --> Caps[generated captions]
  Caps --> BLEU[BLEU-4 vs references]
```

### Recall@K จาก similarity matrix

สร้าง cosine similarity matrix `(N, N)` ระหว่าง embedding ของภาพและคำบรรยาย สำหรับแต่ละแถว เรียงคอลัมน์ตามความคล้ายจากมากไปน้อย Recall@K คือสัดส่วนของแถวที่ index คอลัมน์บนเส้นทแยงมุมอยู่ใน top K ตำแหน่ง Recall@K แบบสมมาตร (caption-to-image) คำนวณจาก transposed matrix ทั้งสองค่าจะถูกรายงาน สำหรับการประเมิน N=100 ค่า R@1 = 0.6 หมายความว่ามี 60 จาก 100 คำบรรยายที่ค้นคืนภาพที่ถูกต้องเป็นอันดับหนึ่ง

### VQA exact match

สำหรับแต่ละ (ภาพ, คำถาม, คำตอบ) ให้เข้ารหัสภาพ embed คำถาม fuse ผ่าน decoder แล้วอ่าน token ถัดไป นำ token id ที่ทำนายไปเทียบกับ reference id ถือว่าถูกต้องถ้าเท่ากัน แล้วเฉลี่ยทั้งชุดประเมิน ชุดข้อมูล VQA จริงมาพร้อมคำตอบจากมนุษย์หลายคำตอบต่อคำถาม และใช้สูตร soft-accuracy (1.0 ถ้าผู้ annotate อย่างน้อย 3 จาก 10 คนเห็นตรงกัน และลดหลั่นลงมาต่ำกว่านั้น) บทเรียนนี้ใช้ single-answer exact match เพื่อความชัดเจน

### BLEU-4

```math
\text{BLEU-4} = \text{BP} \cdot \exp\big(\text{mean}(\log p_1, \log p_2, \log p_3, \log p_4)\big)
```

โดย `p_n` คือ modified n-gram precision (จำนวน n-gram ที่สร้างขึ้นซึ่งปรากฏในคำอ้างอิงใดก็ได้ ที่ถูก clip แล้ว หารด้วยจำนวน n-gram ที่สร้างขึ้นทั้งหมด) และ `BP` คือ brevity penalty:

```math
\text{BP} = \begin{cases} 1 & \text{if generated length} > \text{reference length} \\ \exp(1 - r/g) & \text{otherwise, where } r \text{ is reference length and } g \text{ is generated} \end{cases}
```

ต้องใช้ smoothing สำหรับตัวอย่างขนาดเล็กที่บาง `p_n` มีค่าเป็นศูนย์ การ implement ใช้ Chen and Cherry "method 1" (บวก 1 ทั้งตัวเศษและตัวส่วนเมื่อจำนวนใดเป็นศูนย์) ซึ่งเป็นค่าเริ่มต้นที่ปลอดภัยที่สุดสำหรับกรณีที่จำนวนน้อย

### ชุดข้อมูลประเมินสังเคราะห์

ชุดข้อมูลประเมิน 50 ตัวอย่างถูกสร้างในหน่วยความจำจากรูปแบบ mock corpus เดียวกับบทเรียนที่ 62 โดยใช้ seed ที่ถูกแยกไว้ ชุดข้อมูลประกอบด้วยสามลิสต์:

- `pairs`: คู่ (ภาพ, caption_ids) จำนวน 50 คู่สำหรับการค้นคืน
- `vqa`: สาม tuple (ภาพ, question_ids, answer_id) จำนวน 50 รายการ
- `caps`: รายการ (ภาพ, [reference_caption_ids, ...]) จำนวน 50 รายการ โดยแต่ละภาพมีคำอ้างอิงได้สูงสุด 3 รายการ

ชุดข้อมูลนี้กำหนดแน่นอนจาก seed และถูกแยกออกจาก corpus สำหรับเทรน ดังนั้นเมตริกถูกคำนวณบนข้อมูลที่โมเดลไม่เคยเห็น การบันทึกชุดข้อมูลเป็น JSON ถูกทิ้งไว้เป็นแบบฝึกหัด (ดูด้านล่าง)

| เมตริก | ช่วงค่า | Random baseline (N=50) |
|--------|---------|------------------------|
| R@1 | 0 ถึง 1 | 0.02 (1 / N) |
| R@5 | 0 ถึง 1 | 0.10 |
| R@10 | 0 ถึง 1 | 0.20 |
| VQA EM | 0 ถึง 1 | 1 / vocab |
| BLEU-4 | 0 ถึง 1 | น้อยแต่ไม่เป็นศูนย์ |

สำหรับการเทรน 50 step บนข้อมูลสังเคราะห์ ไม่คาดหวังว่าเมตริกจะสูง สิ่งที่คาดหวังคือเมตริกสูงกว่า random baseline ซึ่งเป็นสิ่งที่ demo ตรวจสอบ

```figure
ch-recall-window
```

## ลงมือสร้าง (Build It)

`code/main.py` ประกอบด้วย:

- `recall_at_k(sim_matrix, k)` ซึ่งคืนค่า float ในช่วง `[0, 1]` สำหรับทั้งสองทิศทาง
- `vqa_exact_match(predictions, references)` ซึ่งคืนค่าค่าเฉลี่ยของความเท่ากันของ `int`
- `bleu4(generated, references, smoothing=True)` ที่รองรับ multi-reference
- `build_eval_suite(seed, n_samples, vocab_size, max_len)` ซึ่งคืนค่าลิสต์ประเมินแบบกำหนดแน่นอนสามลิสต์
- `evaluate(model, suite)` ซึ่งรันเมตริกทั้งสามและคืนค่า `dict` ของตัวเลข
- demo ที่โหลดโมเดลมัลติโมดัลที่เพิ่ง initialize ใหม่จากบทเรียนที่ 62 ประเมิน จากนั้นเทรน 50 step แล้วประเมินอีกครั้ง พิมพ์เมตริกก่อนและหลัง

รัน:

```bash
python3 code/main.py
```

Output: ตารางเมตริกก่อนและหลังแสดงให้เห็นว่าการค้นคืนดีขึ้นจากระดับใกล้ random ไปสู่สัญญาณที่โมเดลเรียนรู้ได้ VQA ดีขึ้นเหนือ random และ BLEU-4 ดีขึ้น (โครงสร้างสังเคราะห์เพียงพอให้ความแม่นยำ 4-gram เพิ่มขึ้น)

## นำไปใช้งาน (Use It)

แต่ละเมตริกแมปตรงกับ benchmark ระดับโปรดักชัน:

- **การค้นคืน** MS-COCO 5K val และ Flickr30K เป็นปัญหา R@K บน similarity matrix เดียวกัน การจำแนก zero-shot บน ImageNet ใช้ matrix นั้นเช่นกัน โดยใช้ embedding ของ prompt หนึ่งตัวต่อหนึ่งคลาส แต่รายงานความแม่นยำการจำแนก top-1 ซึ่งคือ R@1 บน class prompts แทนที่การประเมินสังเคราะห์ด้วยไฟล์จริง โดยที่ function signature ไม่เปลี่ยน
- **VQA** VQA v2, GQA, OK-VQA ใช้รูปแบบ exact-match เดียวกัน (โดย VQA v2 ใช้ soft-acc แทน single-answer EM)
- **BLEU-4** MS-COCO captioning, NoCaps, Flickr30K captioning ใช้ BLEU-4 ร่วมกับ CIDEr และ METEOR การเพิ่ม CIDEr ต้องใช้อีกหนึ่งฟังก์ชัน

สำหรับ benchmark จริง ให้เปลี่ยน `build_eval_suite` เป็น loader จริงและคงเนื้อหาของฟังก์ชันไว้ คณิตศาสตร์ไม่ขึ้นกับ benchmark ใด

## การทดสอบ (Tests)

`code/test_main.py` ครอบคลุม:

- recall@k คืนค่า 1.0 บน identity similarity matrix ที่สมบูรณ์ และ 0.0 บนเมทริกซ์ที่กลับด้าน เมื่อ k < N
- recall@k เคารพขอบเขตบน `k <= N`
- bleu4 คืนค่า 1.0 เมื่อ generated เท่ากับหนึ่งในคำอ้างอิงทุกประการ
- bleu4 คืนค่า 0.0 เมื่อคำศัพท์ไม่ทับซ้อนกันเลย
- vqa exact match เท่ากับสัดส่วนของคู่ที่เท่ากัน
- build_eval_suite คืนจำนวนคู่, รายการ vqa และรายการคำบรรยายตามที่คาดไว้

รันการทดสอบ:

```bash
python3 -m unittest code/test_main.py
```

## แบบฝึกหัด (Exercises)

1. เพิ่ม CIDEr เข้าไปในเมตริกการสร้างคำบรรยาย CIDEr ใช้การถ่วงน้ำหนัก TF-IDF บน n-gram ซึ่งให้รางวัลแก่ token ที่มีข้อมูลสำคัญ

2. Implement soft-accuracy VQA: มีคำตอบจากมนุษย์หลายคำตอบต่อคำถาม ความแม่นยำคือ `min(human_count / 3, 1)` ถ้ามีคำตอบใดตรงกัน ทำซ้ำ VQA v2

3. เพิ่มตัวแปรของ `bleu4` ที่ปลอดภัยต่อ NaN ซึ่งจัดการลำดับที่สร้างขึ้นที่ว่างเปล่าได้โดยไม่ crash

4. คำนวณ mean reciprocal rank (MRR) ควบคู่กับ R@K MRR ไวต่อตำแหน่งที่ item ที่ถูกต้องอยู่เลย top K ไปแล้ว ส่วน R@K ไวต่อการที่มันอยู่ใน top K หรือไม่

5. รันการประเมินกับโมเดลที่ checkpoint หกจุดระหว่างการเทรน (step 0, 10, 20, 30, 40, 50) และพล็อต learning curve ยืนยันว่าแนวโน้มของเมตริกสอดคล้องกับแนวโน้มของ loss

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | ความหมาย |
|---------|----------|
| R@K | สัดส่วนของ query ที่ผลที่ตรงกันอยู่ใน top K ผลลัพธ์ |
| Exact match | วิธีการให้คะแนน VQA ที่ง่ายที่สุด: คำตอบที่ทำนายเท่ากับคำตอบอ้างอิง |
| BLEU-4 | ค่าเฉลี่ยเชิงเรขาคณิตของความแม่นยำ 1 ถึง 4-gram พร้อม brevity penalty |
| Multi-reference | เมตริกการสร้างคำบรรยายที่รับคำบรรยายอ้างอิงหลายรายการต่อภาพ |
| Held-out | ชุดข้อมูลประเมินถูกสุ่มจาก seed ที่แยกจาก corpus สำหรับเทรน |

## อ่านเพิ่มเติม (Further Reading)

- เปเปอร์ VQA v2 สำหรับสูตร soft-accuracy และสถิติของชุดข้อมูล
- เปเปอร์ CIDEr สำหรับการสร้างคำบรรยายด้วย n-gram ที่ถ่วงน้ำหนักด้วย TF-IDF
- BLEU ต้นฉบับ (Papineni et al., 2002) สำหรับรูปแบบ smoothing
- สคริปต์ประเมิน MS-COCO captioning สำหรับ reference implementation มาตรฐาน
