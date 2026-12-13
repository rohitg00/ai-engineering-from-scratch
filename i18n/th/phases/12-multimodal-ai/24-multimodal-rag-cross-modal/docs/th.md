# Multimodal RAG และ Cross-Modal Retrieval (Multimodal RAG and Cross-Modal Retrieval)

> Document RAG แบบ vision-native เป็นเพียงส่วนหนึ่งของภาพรวม Multimodal RAG ที่ใช้งานจริงในระบบ production ครอบคลุมกว้างกว่านั้น คือการดึงข้อมูลข้ามทั้งข้อความ รูปภาพ เสียง และวิดีโอ เพื่อรองรับงานอย่างการวางแผนทริป ("หาร้านบรันช์วีแกนเงียบๆ ที่มีแสงธรรมชาติให้หน่อย") การคัดแยกทางการแพทย์ ("อาการบาดเจ็บไหนตรงกับรูปนี้และบันทึกเหล่านี้") อีคอมเมิร์ซ ("เสื้อผ้าที่คล้ายกับรูปเซลฟี่นี้ มีไซส์ของฉัน") และงานบริการภาคสนาม ("วินิจฉัยเสียงเครื่องยนต์นี้พร้อมรูปของชิ้นส่วน") งานสำรวจปี 2025 สามชิ้น ได้แก่ Abootorabi et al., Mei et al. และ Zhao et al. ได้จัดระเบียบปัญหาย่อยไว้ ได้แก่ cross-modal retrieval, retrieval fusion, generation grounding และ multimodal evaluation บทเรียนนี้จะอ่านงานสำรวจเหล่านี้และออกแบบ pipeline สำหรับ production

**Type:** Build
**Languages:** Python (stdlib, cross-modal retriever with fusion + grounded generator), TypeScript
**Prerequisites:** Phase 12 · 23 (ColPali), Phase 11 (RAG basics)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ออกแบบ cross-modal retrieval เช่น text → image, image → text, audio → video เป็นต้น
- เปรียบเทียบกลยุทธ์ fusion สามแบบ ได้แก่ score fusion, attention-based fusion และ MoE fusion
- อธิบาย generation grounding ว่า "อ้างอิงแหล่งที่มาของคุณ" มีหน้าตาอย่างไรเมื่อแหล่งข้อมูลเป็นหลายรูปแบบปนกัน
- ระบุงานสำรวจ Multimodal RAG มาตรฐานสามชิ้นของปี 2025 และ taxonomy ของปัญหาย่อยในแต่ละชิ้น

## ปัญหา (The Problem)

Single-modality RAG เป็นรูปแบบที่แก้ปัญหาได้แล้ว: embed query, embed chunks, retrieve แล้วใส่ลงใน LLM Multimodal RAG ต้องการสิ่งต่อไปนี้:

1. retrieval head หลายตัว (แต่ละ modality ต้องมี embedding ที่อยู่ใน space ที่เข้ากันได้)
2. การ fusion ผลการ retrieve ข้ามแต่ละ modality
3. generation grounding ที่อ้างอิงแหล่งที่มาข้ามหลาย modality
4. metric การประเมินที่ครอบคลุมสัญญาณ cross-modal

งานสำรวจปี 2025 ทั้งหมดลงเอยด้วย taxonomy เดียวกัน

## แนวคิด (The Concept)

### Cross-modal retrieval

ดึงเอกสารของ modality B จาก query ของ modality A มีสามรูปแบบ:

1. Shared embedding space CLIP และ CLAP สร้าง embedding ของข้อความคู่กับรูปภาพ หรือข้อความคู่กับเสียง ใน shared space เดียวกัน การคำนวณ cosine similarity ข้าม modality ทำได้ทันที แต่จำกัดอยู่แค่คู่ที่ CLIP ถูกเทรนมาให้

2. Per-modality encoder + translation ใช้ text encoder และ image encoder แยกกัน พร้อม translator module เล็กๆ ที่แมประหว่าง space ได้แก่ Sen2Sen โดย Gupta et al. และดีไซน์ปี 2024 อื่นๆ รูปแบบนี้ยืดหยุ่นแต่เพิ่มความซับซ้อน

3. VLM as encoder ใช้ hidden states ของ VLM เป็น representation สำหรับ retrieval modality ใดก็ตามที่ VLM รองรับก็ใช้ได้ คุณภาพสูงกว่าแต่แพงกว่า

ตัวเลือก: CLIP / SigLIP 2 สำหรับ text+image, CLAP สำหรับ text+audio, และ VLM hidden states สำหรับ cross-modal ที่ต้องการคุณภาพระดับ frontier

### Fusion strategies

คุณ retrieve ได้ 10 ผลลัพธ์: รูปภาพ 5 รูป ข้อความ 3 ท่อน และคลิปเสียง 2 คลิป คุณจะรวมมันอย่างไร

Score fusion (ถูกที่สุด) แต่ละ modality มี retriever ของตัวเองและคืนค่า score ออกมา normalize score ภายในแต่ละ modality แล้วนำมาบวกกัน ง่ายและมักใช้ได้ดี

Attention-based fusion นำ item ที่ retrieve มาทั้งหมดมาต่อกัน แล้วให้ attention network ขนาดเล็กให้น้ำหนักแต่ละ item ต้องมีการเทรน

MoE fusion gating network ส่ง query ไปยัง expert เฉพาะ modality query แต่ละประเภทถูกส่งไปคนละทาง เช่น คำถามเชิงภาพจะให้น้ำหนักกับรูปภาพมากขึ้น

ค่าเริ่มต้นสำหรับ production คือ score fusion โดยเอนน้ำหนักเล็กน้อยไปทาง modality หลักของ query อัปเกรดเป็น MoE เมื่อ A/B test แสดงให้เห็นว่าได้ผลดีอย่างชัดเจนในโดเมนของคุณ

### Generation grounding

LLM ควรระบุว่า retrieved item ชิ้นไหนเป็นที่มาของแต่ละข้อความ สำหรับ multi-modal:

- แหล่งข้อความ: การอ้างอิงมาตรฐาน `[1]`
- แหล่งรูปภาพ: `[img 3]` พร้อม caption สั้นๆ
- เสียง: `[audio 2 at 0:34]`

เทรน generator ด้วยข้อมูลที่รับรู้ grounding: แต่ละข้อความใน target ของการเทรนถูกติด tag ด้วย source index เมื่อ inference โมเดลจะสร้างการอ้างอิงออกมาเองตามธรรมชาติ

### The 2025 surveys

Abootorabi et al. (arXiv:2502.08826, "Ask in Any Modality"): taxonomy สำหรับ multimodal RAG ครอบคลุม retrieval, fusion และ generation กว้างที่สุด

Mei et al. (arXiv:2504.08748, "A Survey of Multimodal RAG"): เน้นการ benchmark ของแต่ละ sub-task และ failure mode มีประโยชน์สำหรับการออกแบบการประเมิน

Zhao et al. (arXiv:2503.18016): งานสำรวจที่เน้น vision แข็งแกร่งในงานกลุ่ม ColPali

การอ่านทั้งสามชิ้นจะทำให้คุณเห็นภาพ state of the art ณ ฤดูใบไม้ผลิปี 2025 ปัญหาย่อยส่วนใหญ่ยังเป็นโจทย์ที่ยังไม่มีคำตอบ

### MuRAG — the foundational paper

MuRAG (Chen et al., 2022) เป็น multimodal RAG ตัวแรก ดึงรูปภาพและข้อความจาก knowledge base แบบ multimodal แล้วสร้างคำตอบ เป็นการพิสูจน์ว่าแนวทางนี้เป็นไปได้ก่อนยุคของ VLM ระบบสมัยใหม่ (REACT, VisRAG, M3DocRAG) ต่อยอดมาจากงานชิ้นนี้

### A production trip-planner example

Query: "หาร้านบรันช์วีแกนเงียบๆ ที่มีแสงธรรมชาติให้หน่อย"

Pipeline:

1. แยก query ย่อย "เงียบ" → คีย์เวิร์ดของเสียง/รีวิว, "บรันช์วีแกน" → รายการในเมนู, "แสงธรรมชาติ" → feature ของรูปภาพ
2. Retrieve แยกตาม modality:
   - Text retrieval จากรีวิว: "vegan brunch, quiet ambiance"
   - Image retrieval จากรูปถ่ายของร้าน: "natural light, airy"
   - Audio retrieval จากคลิปเสียงบรรยากาศ: "low decibel, no music"
3. Fuse score แต่ละร้านมี composite score
4. ร้าน top-k → VLM generator พร้อมหลักฐานทั้งหมด → คำตอบพร้อมการอ้างอิง

นี่ไปไกลกว่า text-RAG มาก แต่ละ modality เพิ่มสัญญาณที่ text อย่างเดียวพลาดไป

### Agentic multimodal RAG

Multi-hop: หากการ retrieve รอบแรกไม่ได้คำตอบที่มีความมั่นใจสูง LLM จะ reformulate แล้ว retrieve ใหม่ รูปแบบ agentic RAG จากเฟส 14 ใช้ได้ที่นี่ ตัวอย่าง:

- Retrieve top-10 เบื้องต้น → LLM บอกว่า "เสียงดังเกินไป กรองให้ต่ำกว่า 40 dB" → re-retrieve
- Retrieve รูปภาพ → LLM เห็นว่ารูปหนึ่งมีเมนูอยู่ → retrieve ข้อความของเมนู → ตอบ

วิธีนี้เพิ่มความซับซ้อน แต่จัดการกับ query ที่การ retrieve แบบ single-shot ทำไม่ได้

### Evaluation

การประเมิน cross-modal ยังไม่เป็นที่ยอมรับ proxy ที่ใช้กันทั่วไปได้แก่:

- Recall@k แยกตาม modality
- ความแม่นยำ top-k หลัง fusion
- ความพึงพอใจ end-to-end ที่มนุษย์ประเมิน
- ผลลัพธ์เฉพาะงาน (การจองที่สำเร็จ การซื้อที่เกิดขึ้น)

ยังไม่มี benchmark มาตรฐานที่ครอบคลุมทุก modality งานวิจัยส่วนใหญ่ประเมินบนงานเฉพาะโดเมน

```figure
contrastive-matrix
```

## ลงมือใช้งาน (Use It)

`code/main.py`:

- Retriever จำลองสามตัว (text, image, audio) ทำงานบนคลังข้อมูลร้านอาหารชุดเดียวกัน
- Score fusion ที่รวม score ของแต่ละ modality ด้วยน้ำหนักที่ปรับได้
- Generator stub ที่สร้างคำตอบสุดท้ายพร้อมการอ้างอิง
- Agentic loop แบบง่ายที่ reformulate query เมื่อความมั่นใจต่ำ

## นำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-multimodal-rag-designer.md` เมื่อได้ product spec ที่มี flow ของ multimodal query ให้ออกแบบ retriever, fusion, generator และการประเมิน

## แบบฝึกหัด (Exercises)

1. เสนอ medical-triage multimodal RAG: query = รูปอาการบาดเจ็บ + อาการเป็นข้อความ จะ retrieve modality อะไรจาก KB อะไรบ้าง

2. Score fusion เป็นผลรวมถ่วงน้ำหนักแบบง่าย มี failure mode อะไรที่ MoE fusion หลีกเลี่ยงได้

3. อ่าน taxonomy ของ Abootorabi et al. (Section 3) ปัญหาย่อยมาตรฐานสามข้อคืออะไร และแมปกับ product ที่คุณเลือกอย่างไร

4. ออกแบบ eval spec สำหรับ trip-planner multimodal RAG metric ใดบ้างที่ครอบคลุม image recall, audio recall และความถูกต้องของ composite

5. Agentic multi-hop RAG มีต้นทุน latency ในแต่ละ round-trip ที่ความยากของ query ระดับใด ความแม่นยำที่เพิ่มขึ้นจึงคุ้มกับ latency

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Cross-modal retrieval | "Query one modality, retrieve another" | Text query ดึงรูปภาพ; image query ดึงข้อความ; ต้องใช้ shared space หรือ translator |
| Score fusion | "Combine scores" | ผลรวมถ่วงน้ำหนักของ retrieval score แต่ละ modality; fusion ที่ง่ายที่สุด |
| MoE fusion | "Modality-routed experts" | Gating network เลือกว่าจะเชื่อ score ของ modality ไหนสำหรับแต่ละ query |
| Grounded generation | "Cite your sources" | แต่ละข้อความในคำตอบถูกติด tag ด้วย source index |
| MuRAG | "First multimodal RAG" | งานวิจัยปี 2022 ที่วางรูปแบบ multimodal RAG |
| Agentic multi-hop | "Reformulate and retry" | LLM query retriever ใหม่เมื่อความมั่นใจของผลรอบแรกต่ำ |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [Abootorabi et al. — Ask in Any Modality (arXiv:2502.08826)](https://arxiv.org/abs/2502.08826)
- [Mei et al. — A Survey of Multimodal RAG (arXiv:2504.08748)](https://arxiv.org/abs/2504.08748)
- [Zhao et al. — Vision RAG Survey (arXiv:2503.18016)](https://arxiv.org/abs/2503.18016)
- [Chen et al. — MuRAG (arXiv:2210.02928)](https://arxiv.org/abs/2210.02928)
- [Liu et al. — REACT (arXiv:2301.10382)](https://arxiv.org/abs/2301.10382)
