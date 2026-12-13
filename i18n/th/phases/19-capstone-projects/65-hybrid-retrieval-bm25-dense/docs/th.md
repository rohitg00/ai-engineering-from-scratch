# การค้นคืนแบบไฮบริดด้วย BM25 และ Dense Embedding (Hybrid Retrieval with BM25 and Dense Embeddings)

> การค้นคืนแบบ lexical และ semantic ล้มเหลวในการ query คนละกลุ่มกัน การค้นคืนแบบไฮบริดด้วย reciprocal rank fusion ไม่ได้ทำการ interpolate แต่ใช้การโหวต และการโหวตนั้นชนะในทุกกลุ่ม query

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 lessons 04 (embeddings), 06 (RAG); Phase 19 Track B foundations (lessons 20-29); Phase 19 lesson 64 (chunking strategies)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- เขียน BM25 ตั้งแต่ศูนย์ตามสูตรของ Robertson และ Sparck Jones โดยมี field weighting, document length normalization และ k1 กับ b ที่ปรับค่าได้
- สร้าง dense retriever บน mock embedding ที่ให้ผลลัพธ์แน่นอน เพื่อให้ loop ทำงานได้แบบ offline
- เขียน reciprocal rank fusion ให้ตรงตามที่ Cormack, Clarke และ Buettcher เผยแพร่ในปี 2009 และอธิบายว่าทำไมมันจึงเหนือกว่า score-weighted interpolation
- ปรับค่าคงที่ k ของ RRF และน้ำหนักของแต่ละ modality และอ่าน trade-off จาก fixture corpus ขนาดเล็ก

## ปัญหา (The Problem)

Lexical search ชนะเมื่อ query มี identifier ตรงตัวที่ corpus มีอยู่จริง query ที่เป็น `AbortMultipartOnFail` จะคืน Go function ที่ถูกต้องผ่าน BM25 ได้ภายในไม่กี่ microsecond แต่ถ้า query เดียวกันถูกแปลงเป็น embedding มันจะอยู่บริเวณขอบของ similarity cluster สามกลุ่ม และ dense retriever จะจัดไฟล์ผิดขึ้นเป็นอันดับแรก

Dense search ชนะเมื่อ query ถูกเขียนด้วยถ้อยคำที่ต่างจากโทเคนตรงตัวใน corpus ผู้ใช้ที่ถามว่า "how do we handle cancelled uploads" ไม่ได้พิมพ์คำว่า abort หรือ multipart เลย BM25 จะคืน documentation chunk เรื่อง "uploading large files" เพราะหน้านั้นมีคำว่า uploads อยู่ ส่วน dense retrieval จะหา abort function ที่มี summary พูดถึงการยกเลิก

การเลือกระหว่างสองวิธีนี้ไม่ได้ตายตัว ตัวแปรที่สำคัญคือการกระจายของ query ระบบ RAG ใน production รับทั้งสองกลุ่มจาก endpoint เดียวกัน ดังนั้น retrieval ต้องรับมือทั้งสองกลุ่มพร้อมกัน นี่คือ hybrid retrieval และขั้นตอน merge คือส่วนที่ต้องทำให้ถูกต้อง

## แนวคิด (The Concept)

```mermaid
flowchart LR
  Query[Query] --> BM25[BM25 Index]
  Query --> Dense[Dense Index]
  BM25 --> RanksA[Ranked List A]
  Dense --> RanksB[Ranked List B]
  RanksA --> RRF[Reciprocal Rank Fusion]
  RanksB --> RRF
  RRF --> Top[Top-k Chunks]
```

### BM25 ในหนึ่งย่อหน้า

BM25 ให้คะแนนคู่ query-document โดยนำผลรวมของ inverse document frequency factor คูณกับ saturating term-frequency factor ที่มีการแก้ไข length normalization ไว้ด้วย มีสองตัวปรับค่า `k1` ควบคุมการอิ่มตัวของ term frequency ค่าเริ่มต้น 1.5 คือค่าที่เผยแพร่ไว้ และคุณไม่ควรเปลี่ยนโดยไม่มี benchmark รองรับ `b` ควบคุมว่าความยาวของเอกสารมีผลมากแค่ไหน ค่าเริ่มต้น 0.75 หมายความว่าเอกสารที่ยาวกว่าจะถูกลดคะแนน แต่ไม่ได้ลดแบบเป็นเส้นตรง

สูตร IDF ใช้นิยาม smoothed ของ Robertson และ Sparck Jones ซึ่งก็คือ `log((N - df + 0.5) / (df + 0.5) + 1)` เครื่องหมายบวกหนึ่งภายใน log ทำให้ IDF เป็นบวกเสมอ แม้โทเคนจะปรากฏในเอกสารมากกว่าครึ่งของ corpus เรื่องนี้สำคัญกับ stopword ที่ปรากฏในเอกสารส่วนใหญ่ และกับ corpus ขนาดเล็กที่โทเคนทั่วไปเพียงตัวเดียวอาจข้ามเส้นครึ่งหนึ่งของ corpus ได้

Field weighting ช่วยให้คุณบอก BM25 ว่าการจับคู่กับชื่อ symbol มีน้ำหนักมากกว่าการจับคู่ในเนื้อหา การทำงานคือการคูณ term count ด้วยตัวคูณตอน indexing ไม่ใช่ตอนให้คะแนน วิธีนี้ทำให้คณิตศาสตร์เหมือนเดิม และไม่ต้องมีคะแนนแยกต่อ field

### Dense retrieval ในหนึ่งย่อหน้า

แปลงแต่ละ chunk เป็น vector ขนาดคงที่ด้วย embedding model ตอน query ให้แปลง query เป็น embedding คำนวณ cosine similarity ของทุก chunk แล้วคืน top-k ตัวแปรที่กำหนดคุณภาพคือ model ส่วน algorithm ของ retrieval เองมีแค่สองบรรทัด คือ dot product และ sort

บทเรียนนี้ใช้ deterministic hash-based embedding เพื่อให้คุณอ่านคณิตศาสตร์ของการ fusion ได้โดยไม่ต้องเรียก network embedding จะรวม offset ที่ผูกกับโทเคนเข้าเป็น vector 96 มิติแล้ว normalize ค่า cosine ranking จึงเหมือนเดิมทุกครั้งที่รัน ซึ่งเป็นสิ่งที่ test suite ต้องการ

### Reciprocal rank fusion สูตรที่เผยแพร่

มี ranked list สองรายการ สำหรับ candidate ทุกตัวที่ปรากฏในรายการใดรายการหนึ่ง ให้รวม contribution จาก reciprocal rank ของมัน กระดาษปี 2009 ใช้ `1 / (k + rank)` โดยมี k เท่ากับ 60 เป็นค่าเริ่มต้น จากนั้นเรียงตามคะแนนรวม ทั้งหมดของ algorithm มีแค่นี้

ค่าคงที่ k = 60 ที่เผยแพร่ไว้ไม่ได้สุ่มมา เมื่อ k = 60 contribution ของ rank 1 คือ 1 / 61 และของ rank 10 คือ 1 / 70 contribution ลดลงช้า ทำให้ candidate ที่อยู่ลึกยังคงมีสิทธิ์โหวต k ที่เล็กลงทำให้ผลลัพธ์อันดับต้นครองเหนือ k ที่ใหญ่ขึ้นจะทำให้เส้นโค้ง contribution แบนลง

การ implement ของเรามีตัวปรับค่าสองตัว ได้แก่ค่าคงที่ `k` และคู่น้ำหนักของแต่ละ modality เพื่อให้คุณเพิ่มน้ำหนักให้ BM25 หรือ dense เมื่อมีหลักฐานเบื้องต้นว่าอันใดอันหนึ่งทำงานได้ดีกว่าบน corpus ของคุณ การคูณ rank contribution ด้วยน้ำหนักเป็นวิธี implement ที่ตรงไปตรงมาที่สุดและมีหลักการรองรับ มันรักษารูปร่างการลดลงของ rank ไว้และไม่ขึ้นกับสเกลของคะแนน

### ทำไม fusion จึงดีกว่า score-weighted interpolation

คะแนนของ BM25 ไม่มีขอบเขตและขึ้นกับ corpus ส่วน cosine similarity อยู่ในช่วง -1 ถึง 1 การรวมแบบเชิงเส้น `alpha * bm25 + (1 - alpha) * cosine` ต้องปรับค่า alpha ให้เข้ากับแต่ละ corpus และพังทุกครั้งที่ reindex การ fusion แบบอิง rank ไม่มีปัญหานี้ rank ของทั้งสอง modality เปรียบเทียบกันได้โดยตรง baseline ของ RRF ที่เผยแพร่ไว้เหนือกว่า score interpolation ในทุก TREC track สาธารณะตั้งแต่ปี 2010

นี่คือข้อโต้แย้งเดียวกับที่คุณจะเจอในเอกสารของ RankFusion กับ RRF ใน Vespa และ Weaviate ทั้งสองแหล่งได้ข้อสรุปเดียวกันว่า ให้คงการอิงกับ rank ไว้ เว้นแต่คุณจะมีหลักฐานที่แข็งแกร่งมากพอที่จะ interpolate คะแนน

```figure
rrf-fusion
```

## ลงมือสร้าง (Build It)

`code/main.py` ทำสิ่งต่อไปนี้:

- `tokenize(text)` - tokenizer ด้วย regex ที่รวดเร็ว
- `BM25Index` - มี field weighting พร้อม `add` และ `search` และ k1, b ที่ปรับค่าได้
- `mock_embed`, `DenseIndex` - embedding ที่ให้ผลลัพธ์แน่นอนแบบเดียวกับบทเรียน 64 เพื่อให้ chunk เทียบกันได้
- `rrf(rankings, k, weights)` - การ fusion ตามที่เผยแพร่ พร้อมน้ำหนักหลาย modality
- `HybridRetriever` - รวม BM25 และ dense เข้าด้วยกัน
- demo `main()` ที่โหลด fixture corpus ขนาดเล็ก รัน query สามข้อที่แต่ละข้อทดสอบจุดแข็งและจุดอ่อนของ retriever แต่ละตัว แล้วพิมพ์อันดับที่แต่ละ modality ให้มาพร้อมรายการที่ fuse แล้ว

รันดังนี้:

```bash
python3 code/main.py
npx tsx code/main.ts
```

อ่าน output ของ demo เทียบกันทีละคอลัมน์ query ที่เป็น identifier ตรงตัวได้ BM25 rank 1, dense rank 4, RRF rank 1 query ที่เขียนด้วยถ้อยคำอื่นได้ BM25 rank 6, dense rank 1, RRF rank 1 query กำกวมได้ BM25 rank 3, dense rank 3, RRF rank 1 การ fusion ไม่ใช่ตัวตัดสินเสมอ แต่เป็นระบบที่ชนะในทุกกลุ่ม query

## การปรับค่าต่าง ๆ (Tuning the knobs)

| ตัวปรับ | ค่าเริ่มต้น | ปรับขึ้นเมื่อ | ปรับลงเมื่อ |
|------|---------|----------------|------------------|
| BM25 k1 | 1.5 | โทเคนซ้ำกันในเอกสารและต้องการให้ความถี่มีผลมากขึ้น | เอกสารสั้นและการซ้ำของโทเคนเป็น noise |
| BM25 b | 0.75 | เอกสารยาวจริง ๆ แล้วให้ข้อมูลต่อคำน้อยกว่า | ความยาวเอกสารไม่สัมพันธ์กับหัวข้อ |
| RRF k | 60 | ต้องการให้ candidate ที่อยู่ลึกยังคงโหวตต่อไป | ต้องการให้ top-1 มีอิทธิพลเหนือกว่า |
| BM25 weight | 1.0 | corpus มี identifier ตรงตัวและ query จับคู่กับมัน | query ของผู้ใช้เขียนด้วยถ้อยคำอื่น |
| Dense weight | 1.0 | query ถูกเขียนด้วยถ้อยคำอื่น | query เป็นตัวอักษรตรงตัว |

ปรับค่าด้วยการรัน eval harness ของบทเรียน 68 ซ้ำบนชุด query ที่เก็บไว้สำหรับทดสอบของคุณ อย่าปรับจากความรู้สึก

## โหมดความล้มเหลวที่ demo จะซ่อนไว้ (Failure modes the demo will hide)

**โทเคนนอก vocabulary** IDF ของ BM25 คำนวณจาก corpus ดังนั้นโทเคนที่มีแต่ใน query จะได้ศูนย์ ส่วน dense embedding จะสร้าง vector ขึ้นมาเองสำหรับโทเคนเดียวกัน กับ identifier ที่อยู่นอก corpus dense modality จะคืนเพื่อนบ้านที่ดูสมเหตุสมผลแต่ผิด การ fusion จะรับมือได้เพราะ BM25 ไม่คืนอะไรเลย และ contribution ของ rank จึงหายไป แต่จะทำได้ก็ต่อเมื่อคุณ de-duplicate ตามเอกสาร ไม่ใช่ตาม chunk

**โทเคนที่ไม่มีความหมายครอบงำ** BM25 กับคำว่า "the" จะให้ ranking ที่สม่ำเสมอทั่ว corpus กรองโทเคนประเภทนี้ออกตอน indexing หรือยอมรับว่าโทเคนที่มี IDF สูงจะครอบงำตามธรรมชาติ

**เนื้อหาเหมือนกันในทุก modality** ถ้า corpus ของคุณเล็กพอที่ top-1 ของ BM25 ก็เป็น top-1 ของ dense ด้วย RRF จะให้ top-1 เดียวกันพร้อมเพื่อนบ้านเดียวกัน นี่คือพฤติกรรมที่ถูกต้อง ไม่ใช่ความล้มเหลว แต่มันทำให้การ fusion ดูเหมือนไม่ทำงาน ให้เพิ่มคู่ query แบบ adversarial ใน eval เพื่อยืนยันว่า fusion ทำงานจริง

## การใช้งาน (Use It)

แพตเทิร์นสำหรับ production:

- Index BM25 ใน process เดียวกัน คอขวดคือ dictionary ของ term frequency ไม่ใช่ vector
- Index dense vector ใน store แยก (ในบทเรียนนี้เราใช้ flat list แต่ใน production คุณควรใช้ HNSW)
- รัน query ทั้งสองแบบขนานกัน การ fusion คือการ merge ที่ใช้เวลาคงที่บน union
- บันทึก modality ของแต่ละ hit ที่ค้นคืนมา เพื่อให้ reranker ปลายทางเห็นว่า modality ใดโหวตให้ hit นั้น

## ส่งมอบ (Ship It)

บทเรียน 66 นำ fused top-k จากบทเรียนนี้มา rerank ด้วย cross-encoder บทเรียน 68 ประเมินทั้ง pipeline ด้วย precision, recall, MRR และ nDCG retriever ไฮบริดในบทเรียนนี้เป็นขั้นแรกของระบบ end-to-end ในบทเรียน 69

## แบบฝึกหัด (Exercises)

1. แทนที่ `mock_embed` ด้วย model จริงจาก provider ของคุณ รัน demo ใหม่ และรายงานว่าการจัดอันดับแบบ dense-only เปลี่ยนไปอย่างไรกับ query ที่เขียนด้วยถ้อยคำอื่น
2. เพิ่ม modality ที่สาม: ทำ index สำหรับ chunk summary แยกต่างหาก แล้ว fuse เป็น ranked list ที่สาม วัดว่าได้ประโยชน์เพิ่มเท่าไร
3. ไล่ค่า RRF k ที่ 10, 30, 60, 100, 200 วาดเส้นโค้ง recall@k จากบทเรียน 68 และรายงานค่า k ที่เส้นโค้งสูงสุดบน corpus ของคุณ
4. implement BM25F อย่างถูกต้อง (การ normalize ความยาวแยกตาม field แทนเทคนิคการคูณ) แล้วเปรียบเทียบบน corpus ที่การจับคู่ symbol สำคัญที่สุด
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่าอะไร | ความหมายจริงคืออะไร |
|------|-----------------|------------------------|
| BM25 | "Lexical search" | การจัดอันดับแบบความน่าจะเป็นด้วย idf x saturating tf x length normalization |
| RRF | "Rank fusion" | ผลรวมของ 1 / (k + rank) ข้ามรายการที่จัดอันดับแล้ว; k = 60 เป็นค่าเริ่มต้น |
| k1 | "TF saturation" | ควบคุมความเร็วที่คำซ้ำหยุดเพิ่มคะแนน |
| b | "Length penalty" | 0 หมายถึงไม่สนใจความยาวเอกสาร, 1 หมายถึงการ normalization เต็มรูปแบบ |
| Field weighting | "Symbol boost" | ทำซ้ำ token ระหว่าง indexing เพื่อเพิ่มการจับคู่ในฟิลด์นั้น |
| Rank-based vs score-based fusion | "Why RRF beats linear" | อันดับเปรียบเทียบข้ามโมดาลิตีได้ ส่วนคะแนนเปรียบเทียบไม่ได้ |

## อ่านเพิ่มเติม (Further Reading)

- Cormack, Clarke, Buettcher, "Reciprocal Rank Fusion outperforms Condorcet and individual rank learning methods", SIGIR 2009
- Robertson, Walker, Beaulieu, Gatford, Payne, "Okapi at TREC-3" (เปเปอร์ต้นฉบับของ BM25)
- [Vespa: Hybrid Retrieval with BM25 and Embeddings](https://docs.vespa.ai/en/tutorials/hybrid-search.html)
- [Weaviate: Hybrid Search](https://weaviate.io/developers/weaviate/search/hybrid)
- Phase 11 lesson 06 - RAG fundamentals
- Phase 19 lesson 64 - chunkers whose output is indexed here
- Phase 19 lesson 66 - cross-encoder reranker that consumes the fused top-k
