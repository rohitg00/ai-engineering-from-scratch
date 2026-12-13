# การค้นคืนงานวิจัย (Literature Retrieval)

> สมมติฐานนั้นมีต้นทุนต่ำ สิ่งที่แพงคือการรู้ว่ามีใครพิสูจน์ไปแล้วหรือยัง สร้างชั้นการค้นคืนที่ตอบคำถามนี้ให้ได้ก่อนที่ runner จะเปิด sandbox

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 19 Track A lessons 20-29
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- จำลองโครงสร้างข้อมูลของงานวิจัยขนาดเล็ก พร้อมฟิลด์ที่ loop จะอ่านในขั้นตอนถัดไป
- เขียน BM25 index บน abstract ด้วยโครงสร้างข้อมูลจาก stdlib เท่านั้น
- เดินผ่าน citation graph เพื่อหยิบงานวิจัยที่การค้นหาแบบ lexical พลาดไป
- ตัดรายการซ้ำระหว่าง pass ของ lexical และ graph โดยใช้ paper id ที่คงที่
- ห่อ mock external API สองตัวไว้ใน client เดียว เพื่อให้จุดเรียกใช้ upstream ไม่ต้องเปลี่ยนเมื่อ endpoint จริงพร้อมใช้งาน

## ทำไมต้องมีการค้นคืนสองรอบ (Why two retrieval passes)

การค้นหาด้วยคีย์เวิร์ดบน abstract จะคืนงานวิจัยที่มีคำศัพท์ตรงกับ query ซึ่งครอบคลุมส่วนใหญ่ของสิ่งที่เห็นได้ แต่ยังพลาดอยู่สองกรณี กรณีแรกคือเมื่องานวิจัยพื้นฐานใช้คำศัพท์ต่างออกไป เช่น query ว่า "sparse attention" จะพลาดงานวิจัยที่มีชื่อว่า "block selection in transformer routing" กรณีที่สองคือเมื่องานวิจัยที่เกี่ยวข้องเป็นงานต่อยอดที่อ้างอิงงานหลักที่รู้จักอยู่แล้ว การหางานหลักแล้วเดินต่อไปข้างหน้าจะมีประสิทธิภาพกว่าการค้นแบบ brute force ทั้ง abstract pool

บทเรียนนี้สร้างทั้งสองรอบ BM25 บน abstract จับผลแบบ lexical ส่วน citation graph traversal ขยายชุด seed ไปข้างหน้าและข้างหลังทีละหนึ่งหรือสองฮอป ผลรวมจะถูกตัดซ้ำตาม paper id และจัดอันดับด้วยคะแนนรวมแบบง่าย

## โครงสร้าง Paper (The Paper shape)

```text
Paper
  id          : str           (stable identifier, "p001" for the mock corpus)
  title       : str
  abstract    : str
  year        : int
  authors     : list[str]
  references  : list[str]     (paper ids this paper cites)
  citations   : list[str]     (paper ids that cite this paper)
  source      : str           (which mock api supplied it, "arxiv" or "s2")
```

ฟิลด์ references และ citations ประกอบกันเป็น citation graph แบบมีทิศทาง mock API ทั้งสองตัวคืนฟิลด์ที่ทับซ้อนกันแต่ไม่เหมือนกันทุกประการ ดังนั้น corpus loader จึงรวมข้อมูลจากทั้งสองโดยใช้ `id` เป็นตัวเชื่อม

```figure
cg-citation-hops
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
    Q[query string] --> A[arxiv mock client]
    Q --> S[semantic scholar mock client]
    A --> L[load corpus]
    S --> L
    L --> B[bm25 index]
    L --> G[citation graph]
    Q --> B
    B --> R1[lexical hits]
    R1 --> H[expand hops 1 to 2]
    G --> H
    H --> R2[graph hits]
    R1 --> M[merge and dedup]
    R2 --> M
    M --> O[ranked paper list]
```

retrieval client เป็นเจ้าของทั้งสอง pass และขั้นตอนการรวมผล ผู้เรียกส่ง query เข้าไปและได้รายการที่จัดอันดับแล้วกลับมา โดยแต่ละรายการมีฟิลด์คะแนนรายงานวิจัยที่อธิบายการจัดอันดับ (`bm25_score`, `graph_distance`, `recency_score`, `final_score`)

## BM25 ตั้งแต่ศูนย์ (BM25 from scratch)

การ implement เป็น Okapi BM25 มาตรฐานพร้อมพารามิเตอร์ค่าเริ่มต้น `k1=1.5`, `b=0.75` index ประกอบด้วยพจนานุกรมสองตัว คือ `term -> doc_frequency` และ `term -> list of (doc_id, term_count)` ความยาวเอกสารคือจำนวน token ของ abstract ค่าเฉลี่ยความยาวเอกสารคำนวณครั้งเดียวตอนสร้าง index การให้คะแนน query คือผลรวมของ `idf * tf_norm` ตลอด query term โดยที่ `tf_norm` คือ term frequency ที่ผ่านการ normalise ตามความยาวแบบมาตรฐานของ BM25

tokeniser คือ `lower` แล้วแยกด้วยตัวอักษรที่ไม่ใช่ alphanumeric ไม่มีการ stem ระบบ production จริงควรเปลี่ยนไปใช้ stemmer ขนาดเล็ก โดยที่ interface ยังคงเดิม

```math
\begin{aligned}
\text{idf}(t) &= \log\!\left(\frac{N - \text{df} + 0.5}{\text{df} + 0.5} + 1.0\right) \\
\text{tf\_norm}(t) &= \frac{f \cdot (k_1 + 1)}{f + k_1 \cdot \left(1 - b + b \cdot \text{dl} / \text{avgdl}\right)} \\
\text{score}(d, q) &= \sum_{t \in q} \text{idf}(t) \cdot \text{tf\_norm}(t)
\end{aligned}
```

## การเดินผ่าน Citation Graph (Citation graph traversal)

graph ถูกสร้างจาก corpus เพียงครั้งเดียว edge ไปข้างหน้าชี้จากงานวิจัยไปยัง references ของมัน edge ไปข้างหลังชี้จากงานวิจัยไปยัง citations ของมัน traversal เป็น breadth first search ที่เริ่มจาก BM25 hits อันดับต้น และจำกัดไว้ที่สองฮอป

การกำหนดให้สองฮอปเป็นเพดานนั้นตั้งใจทำ หนึ่งฮอปตื้นเกินไป เพราะ agent มักต้องการทั้งบรรพบุรุษหรือผู้สืบทอดโดยตรง ส่วนสามฮอปทำให้ขนาดผลลัพธ์พุ่งบน graph ที่เชื่อมต่อกัน และมักหลุดออกจากหัวข้อ บทเรียนเปิดค่าจำกัดฮอปเป็น config เพื่อให้ loop ปลายทางปรับให้แคบลงได้

## การตัดซ้ำและการจัดอันดับ (Dedup and ranking)

สองรอบให้ชุดผลลัพธ์ที่ทับซ้อนกัน การรวมผลใช้ paper id เป็นคีย์ สำหรับแต่ละงานวิจัย คะแนนสุดท้ายคือการผสมแบบมีน้ำหนัก

```text
final_score = w_bm25 * bm25_score_norm
            + w_graph * graph_score
            + w_recency * recency_score
```

`bm25_score_norm` คือคะแนน BM25 หารด้วยคะแนน BM25 สูงสุดในชุดที่รวมแล้ว (ดังนั้นค่าของฟิลด์นี้อยู่ระหว่างศูนย์ถึงหนึ่ง) `graph_score` เป็นหนึ่งสำหรับ lexical hit โดยตรง จากนั้นเป็น `0.6` สำหรับหนึ่งฮอป `0.3` สำหรับสองฮอป และศูนย์ในกรณีอื่น `recency_score` เป็นความชันเชิงเส้นจากศูนย์ที่ปีต่ำสุดของ corpus ไปเป็นหนึ่งที่ปีสูงสุด

น้ำหนักค่าเริ่มต้นคือ `0.5`, `0.3`, `0.2` น้ำหนักเป็น config หัวข้อที่นิ่งแล้วอาจลดน้ำหนักความใหม่ลง ขณะที่หัวข้อที่เคลื่อนไหวเร็วอาจเพิ่มน้ำหนักนี้ขึ้น

## Mock Corpus

corpus มีงานวิจัยหนึ่งร้อยฉบับ สร้างโดย `build_corpus()` แต่ละฉบับมี title และ abstract ที่เขียนด้วยมือ อยู่ในหนึ่งในห้าหัวข้อ คือ attention sparsity, retrieval augmentation, low rank adapters, dataset distillation และ evaluation harnesses references และ citations ถูกเชื่อมให้แต่ละหัวข้อสร้างเป็น sub graph ที่เชื่อมต่อกัน พร้อม edge ข้ามหัวข้อจำนวนหนึ่ง

mock API client ทั้งสองตัว (`ArxivMockClient`, `SemanticScholarMockClient`) อ่านจาก corpus เดียวกันแต่เปิดเผยฟิลด์ต่างกัน Arxiv คืน title, abstract, year, authors ส่วน Semantic Scholar เพิ่ม references และ citations retrieval client รวมข้อมูลโดยใช้ id การจัดการกรณีที่ฟิลด์ของสอง client ไม่ตรงกันถูกเลื่อนไปไว้ในบทเรียนถัดไป

## บทเรียน 52 และ 53 อ่านอะไรบ้าง (What lessons 52 and 53 read)

runner ในบทเรียนที่ห้าสิบสองอ่าน `paper.id`, `paper.title` และสามประโยคแรกของ abstract เป็นบริบทสำหรับการทดลอง ส่วน evaluator ในบทเรียนที่ห้าสิบสามอ่าน `paper.year` และ `paper.references` เพื่อระบุว่า baseline มาจากงานวิจัยใดโดยเฉพาะ

retrieval client คืน `RetrievalResult` ที่มีทั้งรายการที่จัดอันดับแล้วและ metric ต่อ query ได้แก่ จำนวน hit คะแนนเฉลี่ย คะแนนสูงสุด และเวลารวมของการทำงาน runner จะ log ค่าเหล่านี้ เพื่อให้ขั้นตอน observability ปลายทางพล็อตคุณภาพตามเวลาได้

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` กำหนด `Paper`, `ArxivMockClient`, `SemanticScholarMockClient`, `BM25Index`, `CitationGraph`, `RetrievalClient` และ demo ที่ให้ผลแน่นอน mock client และ corpus อยู่ในไฟล์เดียวกัน เพื่อให้บทเรียนพกพาได้ BM25 implementation เป็นคลาสเดียวยาวหกสิบบรรทัด graph traversal เป็นเมธอดเดียว

`code/tests/test_retrieval.py` ครอบคลุม lexical path, graph path, การรวมผล, การตัดซ้ำ และ query ว่าง

## ส่วนนี้เข้ากับภาพรวมอย่างไร (Where this slots in)

บทเรียนที่ห้าสิบสร้างสมมติฐาน บทเรียนที่ห้าสิบเอ็ดค้นวรรณกรรมเพื่อดูว่าสมมติฐานนั้นถูกพิสูจน์แล้วหรือยัง บทเรียนที่ห้าสิบสองรันการทดลองถ้ายังไม่มีการพิสูจน์ บทเรียนที่ห้าสิบสามอ่านทั้งผลการค้นคืนและ metric ของการทดลองเพื่อเขียนข้อสรุป retrieval client เป็นขั้นตอนที่มีต้นทุนต่ำที่สุดในสี่ขั้นตอน และรันเป็นลำดับแรกใน orchestrator
