# Capstone 04 — Multimodal Document QA (Vision-First PDF, ตาราง, แผนภูมิ) (Capstone 04 — Multimodal Document QA (Vision-First PDF, Tables, Charts))

> แนวทาง document QA ในปี 2026 เปลี่ยนจาก OCR-แล้ว-ค่อยเป็นข้อความ ไปสู่ vision-first late interaction ColPali, ColQwen2.5 และ ColQwen3-omni มองแต่ละหน้า PDF เป็นภาพ, embed ด้วย multi-vector late interaction และให้ query attend ไปยัง patch ได้โดยตรง ในงานกับ 10-K ทางการเงิน, เปเปอร์วิทยาศาสตร์ และโน้ตลายมือ รูปแบบนี้ชนะแนวทาง OCR-first อย่างห่างมาก สร้าง pipeline ตั้งแต่ต้นจนจบบน 10k หน้า แล้วเผยแพร่ผลเทียบกับ OCR-then-text แบบเคียงข้างกัน

**Type:** Capstone
**Languages:** Python (pipeline), TypeScript (viewer UI, retrieval scaffold)
**Prerequisites:** Phase 4 (computer vision), Phase 5 (NLP), Phase 7 (transformers), Phase 11 (LLM engineering), Phase 12 (multimodal), Phase 17 (infrastructure)
**เฟสที่ใช้ฝึก:** P4 · P5 · P7 · P11 · P12 · P17
**Time:** 30 hours

## ปัญหา (Problem)

องค์กรจำนวนมากมี PDF ที่ pipeline ของ OCR ทำให้เพี้ยน เช่น 10-K ที่สแกนแล้วมีตารางหมุน, เปเปอร์วิทยาศาสตร์ที่มี equation หนาแน่น, แผนภูมิที่เข้าใจได้ก็ต่อเมื่อดูเป็นภาพ และโน้ตลายมือที่เขียนกำกับ ถ้าปฏิบัติกับเอกสารเหล่านี้แบบ text-first จะเสียสัญญาณไปครึ่งหนึ่ง คำตอบของปี 2026 คือ multi-vector retrieval แบบ late-interaction บนภาพหน้าดิบ ColPali (Illuin Tech) เป็นผู้เสนอแนวทางนี้ และ ColQwen2.5-v0.2 กับ ColQwen3-omni ทำให้ความแม่นยำดีขึ้นอีก บน ViDoRe v3 การ retrieval แบบ vision-first ทำคะแนนเหนือ OCR-then-text ด้วยช่องว่างที่มีนัยสำคัญ และช่องว่างนี้กว้างขึ้นเมื่อเป็นแผนภูมิ ตาราง และลายมือ

ต้นทุนคือพื้นที่จัดเก็บและ latency embedding ของ ColQwen หนึ่งหน้ามี patch vector ราว 2048 ตัว ไม่ใช่ vector 1024 มิติตัวเดียว พื้นที่เก็บข้อมูลดิบจึงพองขึ้นมาก DocPruner (2026) ทำการ prune 50% ได้โดยไม่ลดความแม่นยำที่วัดได้ คุณจะทำ index 10k หน้า วัด ViDoRe v3 nDCG@5 ให้บริการคำตอบภายใน 2 วินาที และเปรียบเทียบตรง ๆ กับ baseline แบบ OCR-then-text

## แนวคิด (Concept)

Late interaction หมายถึงทุก query token ถูกให้คะแนนกับทุก patch token แล้วนำคะแนนสูงสุดของแต่ละ query token มารวมกัน คุณได้การจับคู่ระดับละเอียดโดยไม่ต้องมี vector เดียวที่ pool มาแล้ว multi-vector index (Vespa, Qdrant multi-vector หรือ AstraDB) เก็บ embedding ราย patch และรัน MaxSim ตอน retrieval

ตัวตอบคือ vision-language model ที่รับ query พร้อมหน้าที่ retrieve ได้ top-k เป็นภาพ แล้วเขียนคำตอบพร้อม evidence region (bounding box หรืออ้างอิงหน้า) Qwen3-VL-30B, Gemini 2.5 Pro และ InternVL3 เป็นตัวเลือกระดับ frontier ในปี 2026 สำหรับสมการและสัญลักษณ์เชิงวิทยาศาสตร์ จะเสริม OCR fallback (Nougat, dots.ocr) เข้ามาเป็นช่องข้อความเสริม

การประเมินเป็นเมทริกซ์สองมิติ แกนหนึ่งคือประเภทเนื้อหา (ย่อหน้าข้อความธรรมดา, ตารางหนาแน่น, แผนภูมิแท่ง/เส้น, โน้ตลายมือ, สมการ) อีกแกนคือแนวทาง retrieval (vision-first late interaction, OCR-then-text, hybrid) แต่ละช่องได้ nDCG@5 และ answer accuracy รายงานคือผลงานที่ส่งมอบ

## สถาปัตยกรรม (Architecture)

```
PDFs -> page renderer (PyMuPDF, 180 DPI)
           |
           v
  ColQwen2.5-v0.2 embed (multi-vector per page, ~2048 patches)
           |
           +------> DocPruner 50% compression
           |
           v
   multi-vector index (Vespa or Qdrant multi-vector)
           |
query ----+----> retrieve top-k pages (MaxSim)
           |
           v
  VLM answerer: Qwen3-VL-30B | Gemini 2.5 Pro | InternVL3
    inputs: query + top-k page images + optional OCR text
           |
           v
  answer with cited page numbers + evidence regions
           |
           v
  Streamlit / Next.js viewer: highlighted boxes on source page
```

## สแตก (Stack)

- การเรนเดอร์หน้า: PyMuPDF (fitz) ที่ 180 DPI, normalize ให้เป็นแนวตั้ง
- โมเดล late-interaction: ColQwen2.5-v0.2 หรือ ColQwen3-omni (ทีม vidore บน Hugging Face)
- Index: Vespa ที่มี multi-vector field, หรือ Qdrant multi-vector, หรือ AstraDB ที่มี MaxSim
- Pruning: นโยบาย DocPruner 2026 (เก็บ patch ที่มี variance สูง, บีบอัด 50% โดยความแม่นยำลดลงไม่เกิน 0.5%)
- OCR fallback (สมการ / ตารางหนาแน่น): dots.ocr หรือ Nougat
- VLM สำหรับตอบ: Qwen3-VL-30B โฮสต์เอง หรือ Gemini 2.5 Pro แบบ hosted โดย InternVL3 เป็น fallback
- การประเมินผล: benchmark ViDoRe v3, M3DocVQA สำหรับการให้เหตุผลข้ามหลายหน้า
- UI สำหรับดูเอกสาร: Next.js 15 พร้อม canvas overlay สำหรับ evidence region

```figure
ce-late-interaction
```

## ลงมือสร้าง (Build It)

1. **Ingest.** เดินผ่าน corpus 10k หน้า PDF จาก 10-K, เปเปอร์วิทยาศาสตร์ และเอกสารสแกน เรนเดอร์แต่ละหน้าเป็น PNG ขนาด 1536x2048 บันทึก `{doc_id, page_num, image_path}`

2. **Embed.** รัน ColQwen2.5-v0.2 บนภาพของแต่ละหน้า output มีรูปร่างราว 2048 patch embedding มิติ 128 ใช้ DocPruner เพื่อเก็บครึ่งที่มีสัญญาณสูงสุด เขียนลง Vespa multi-vector field หรือ Qdrant multi-vector

3. **Query.** สำหรับ query ที่เข้ามาแต่ละตัว embed ด้วย query tower (embedding ระดับ token) รัน MaxSim กับ index: สำหรับทุก query token เอา dot-product สูงสุดเหนือ patch embedding ของหน้า แล้วนำมารวม คืนหน้า top-k

4. **Synthesize.** เรียก Qwen3-VL-30B ด้วย query และภาพของหน้า top-5 prompt: "Answer using only the supplied pages. Cite each claim by (doc_id, page) and name the region (figure, table, paragraph)."

5. **Evidence regions.** ประมวลผลคำตอบภายหลังเพื่อดึง region ที่ถูกอ้างอิง ถ้า VLM ส่ง bounding box กลับมา (Qwen3-VL ทำได้) ให้เรนเดอร์เป็น overlay ใน viewer

6. **OCR fallback.** สำหรับหน้าที่ระบุว่ามีสมการหนาแน่น (heuristic จาก image variance) ให้รัน Nougat หรือ dots.ocr แล้วส่งข้อความ OCR เป็นช่องเพิ่มเติมควบคู่กับภาพ

7. **Eval.** รัน ViDoRe v3 (retrieval nDCG@5) และ M3DocVQA (accuracy ของ QA หลายหน้า) และรัน pipeline OCR-then-text บน corpus เดียวกันด้วย synthesizer เดียวกัน สร้างเมทริกซ์ ประเภทเนื้อหา × แนวทาง

8. **UI.** ทำ prototype ด้วย Streamlit ก่อน แล้วค่อยทำ viewer สำหรับ production ด้วย Next.js 15 พร้อม overlay evidence region ทีละหน้า

## การใช้งาน (Use It)

```
$ doc-qa ask "what was the 2024 operating margin change for segment EMEA?"
[retrieve]   top-5 pages in 320ms (ColQwen2.5, MaxSim, Vespa)
[synth]      qwen3-vl-30b, 1.4s, cited (form-10k-2024, p. 88) + (..., p. 92)
answer:
  EMEA operating margin moved from 18.2% to 16.8%, a 140bp decline.
  cited: 10-K-2024.pdf p.88 (Table 4, Segment Operating Margin)
         10-K-2024.pdf p.92 (MD&A, Operating Performance)
[viewer]     open with highlighted bounding boxes overlaid on p.88 Table 4
```

## ส่งมอบ (Ship It)

`outputs/skill-doc-qa.md` อธิบายผลลัพธ์ที่ต้องส่งมอบ: ระบบ multimodal document QA แบบ vision-first ที่ปรับให้เข้ากับ corpus เฉพาะ และประเมินเทียบกับ baseline OCR-then-text บน ViDoRe v3

| น้ำหนัก | เกณฑ์ | วิธีการวัด |
|:-:|---|---|
| 25 | ความแม่นยำ ViDoRe v3 / M3DocVQA | ตัวเลข benchmark เทียบกับ baseline OCR-text และ leaderboard ที่เผยแพร่ |
| 20 | การระบุ evidence region | สัดส่วนของ region ที่ถูกอ้างอิงซึ่งมีช่วงคำตอบอยู่จริง |
| 20 | วิศวกรรม storage และ latency | อัตราส่วนการบีบอัดของ DocPruner, p95 ของ index, p95 ของคำตอบ |
| 20 | การให้เหตุผลข้ามหลายหน้า | ความแม่นยำบชุดคำถามหลายหน้า 100 ข้อที่ติด label ด้วยมือ |
| 15 | UX สำหรับการตรวจสอบแหล่งที่มา | ความชัดของ viewer, ความเที่ยงตรงของ overlay, เครื่องมือเปรียบเทียบแบบเคียงข้าง |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. วัด ColQwen2.5-v0.2 เทียบกับ ColQwen3-omni บน corpus เดียวกัน หน้าไหนที่โมเดลหนึ่งตอบถูกแต่อีกโมเดลพลาด เพิ่มแท็ก "content class" ใน index เพื่อ route ตามประเภท
2. ทำ prune embedding อย่างแรง (75%, 90%) หา compression cliff คือจุดที่ ViDoRe nDCG@5 ตกต่ำกว่า baseline ของ OCR
3. สร้าง hybrid: รัน OCR-then-text และ ColQwen แบบขนานกัน รวมผลด้วย RRF แล้ว rerank ด้วย cross-encoder hybrid ชนะทั้งสองแบบที่ใช้เดี่ยว ๆ หรือไม่ และช่วยมากที่สุดตรงไหน
4. เปลี่ยน Qwen3-VL-30B เป็น VLM ที่เล็กกว่า (Qwen2.5-VL-7B) วัดเส้นโค้ง accuracy ต่อดอลลาร์
5. เพิ่มการรองรับโน้ตลายมือ เรนเดอร์ corpus ลายมือ embed ด้วย ColQwen แล้ววัด retrieval เทียบกับ pipeline OCR ลายมือ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Late interaction | "ColPali-style retrieval" | Query token ถูกให้คะแนนกับ patch ของหน้าแยกกัน แล้ว MaxSim รวมผล |
| Multi-vector | "Per-patch embedding" | เอกสารหนึ่งมีหลาย vector ไม่ใช่ vector เดียวที่ pool แล้ว |
| MaxSim | "Late-interaction scoring" | สำหรับทุก query token เอาความคล้ายสูงสุดเหนือ vector ของเอกสาร แล้วนำมารวม |
| DocPruner | "Patch compression" | การ prune ปี 2026 ที่เก็บ patch 50% โดยความแม่นยำลดลงไม่มีนัยสำคัญ |
| ViDoRe v3 | "Document-retrieval benchmark" | มาตรฐานปี 2026 สำหรับวัด retrieval ของเอกสารแบบภาพ |
| Evidence region | "Cited bounding box" | bbox บนหน้าต้นฉบับที่ระบุตำแหน่งของช่วงคำตอบ |
| OCR fallback | "Equation channel" | pipeline ข้อความที่ใช้คู่กับ vision สำหรับหน้าที่มีสมการหรือตารางหนาแน่น |

## อ่านเพิ่มเติม (Further Reading)

- [ColPali (Illuin Tech) repository](https://github.com/illuin-tech/colpali) — เอกสารอ้างอิง late-interaction document retrieval
- [ColPali paper (arXiv:2407.01449)](https://arxiv.org/abs/2407.01449) — เปเปอร์ที่วางรากฐานของวิธีการนี้
- [ColQwen family on Hugging Face](https://huggingface.co/vidore) — checkpoint ที่พร้อมใช้งานจริง
- [M3DocRAG (Adobe)](https://arxiv.org/abs/2411.04952) — baseline ของ multi-page multimodal RAG
- [Vespa multi-vector tutorial](https://docs.vespa.ai/en/colpali.html) — stack การให้บริการอ้างอิง
- [Qdrant multi-vector support](https://qdrant.tech/documentation/concepts/vectors/#multivectors) — index ทางเลือก
- [AstraDB multi-vector](https://docs.datastax.com/en/astra-db-serverless/databases/vector-search.html) — index ที่ managed ทางเลือก
- [Nougat OCR](https://github.com/facebookresearch/nougat) — OCR fallback ที่อ่านสมการได้
