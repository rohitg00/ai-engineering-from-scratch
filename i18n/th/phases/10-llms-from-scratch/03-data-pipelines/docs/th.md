# ไปป์ไลน์ข้อมูลสำหรับการ Pre-Training (Data Pipelines for Pre-Training)

> โมเดลคือกระจกเงา มันสะท้อนทุกอย่างที่คุณป้อนให้ ป้อนขยะเข้าไป มันก็คืนขยะออกมาด้วยความลื่นไหลที่สมบูรณ์แบบ

**Type:** Build
**Languages:** Python, Rust
**Prerequisites:** Phase 10, Lessons 01-02 (Tokenizers, Building a Tokenizer)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนไปป์ไลน์ข้อมูลแบบ streaming ที่ tokenize, chunk, shuffle และ batch ข้อความระดับเทราไบต์ โดยไม่ต้องโหลดทั้งหมดเข้าหน่วยความจำ
- เขียนตัวกรองคุณภาพข้อมูล (deduplication, language detection, content filtering) ที่ใช้จริงในไปป์ไลน์ pre-training
- สร้างลำดับการเทรนที่มีความยาวคงที่ พร้อม attention mask ที่ถูกต้อง และการจัดการขอบเขตของเอกสารอย่างเหมาะสม
- วัด throughput ของไปป์ไลน์ เพื่อให้ dataloader ตามทันความเร็วการเทรนบน GPU

## ปัญหา (The Problem)

คุณมี tokenizer แล้ว ตอนนี้คุณต้องการข้อมูล

ไม่ใช่ dataset ไม่ใช่ไฟล์ CSV แต่เป็นข้อความระดับเทราไบต์ ที่ผ่านการทำความสะอาด ลบข้อมูลซ้ำ กรองคุณภาพ tokenize เป็นลำดับที่มีความยาวคงที่ และส่งมอบเป็น batch แบบสุ่มด้วยความเร็วที่เพียงพอ เพื่อให้คลัสเตอร์ 8 GPU ของคุณไม่ต้องรอ batch ถัดไป

คนส่วนใหญ่คิดว่าการเทรน LLM อยู่ที่สถาปัตยกรรมของโมเดล แต่ไม่ใช่ Llama 3 ใช้ 15.6 ล้านล้าน token GPT-3 ใช้ 300 พันล้าน token และ DeepSeek-V2 ใช้ 8.1 ล้านล้าน token สถาปัตยกรรมของทั้งสามโมเดลแทบเหมือนกัน คือ transformer block ที่ซ้อนกันพร้อม attention และ feedforward layer ความแตกต่างของคุณภาพ output ส่วนใหญ่มาจากข้อมูล

งานวิจัย Chinchilla จาก DeepMind ทำให้เรื่องนี้ชัดเจน สำหรับงบประมาณการคำนวณที่กำหนด มีอัตราส่วนที่เหมาะสมระหว่างจำนวน parameter ของโมเดลกับจำนวน token ที่ใช้เทรน Chinchilla แสดงให้เห็นว่าโมเดลส่วนใหญ่ในปี 2022 ถูกเทรนไม่เพียงพออย่างมาก คือมี parameter มากเกินไปเมื่อเทียบกับปริมาณข้อมูลที่โมเดลเห็น โมเดล 70B parameter ที่เทรนด้วย 1.4 ล้านล้าน token (เหมาะสมตาม Chinchilla) ทำงานได้ดีกว่าโมเดล 280B parameter ที่เทรนด้วย 300 พันล้าน token (Gopher)

ไปป์ไลน์ข้อมูลของคุณเป็นตัวกำหนดว่าโมเดลจะเรียนรู้ภาษา หรือเรียนรู้สัญญาณรบกวน

## แนวคิด (The Concept)

### ข้อมูลมาจากที่ไหน

LLM ขนาดใหญ่ทุกตัวถูกเทรนจากแหล่งข้อมูลหลายประเภทผสมกัน สัดส่วนที่แน่นอนเป็นความลับที่แต่ละ lab เก็บไว้อย่างเข้มงวด แต่เรารู้มากพอที่จะเข้าใจหมวดหมู่ต่าง ๆ

| แหล่งข้อมูล | ขนาด | คุณภาพ | ใช้โดย |
|--------|------|---------|---------|
| Common Crawl | ~250 TB ดิบ | ต่ำ (ต้องกรองอย่างหนัก) | GPT-3, Llama, โมเดล open ส่วนใหญ่ |
| Wikipedia | ~20 GB | สูง | LLM หลักทุกตัว |
| GitHub code | ~1 TB+ | ปานกลาง (ข้อมูลซ้ำจำนวนมาก, โค้ดที่ไม่ได้ใช้แล้ว) | StarCoder, CodeLlama, DeepSeek-Coder |
| Books (BookCorpus, Pile) | ~100 GB | สูง | GPT-2, GPT-3, โมเดลยุคแรก |
| Academic papers (arXiv, S2ORC) | ~100 GB | สูงสำหรับ STEM | Llama, Galactica |
| StackOverflow, Reddit | ~100 GB | ปานกลาง | Llama, Falcon |
| Curated web (C4, RefinedWeb) | ~5 TB | ปานกลางถึงสูง (กรองมาแล้วล่วงหน้า) | T5, Falcon |

Llama 3 เปิดเผยสัดส่วนข้อมูลของตน คือประมาณ 50% เป็น web data, 25% เป็นโค้ด, 13% เป็นหนังสือและเอกสารวิชาการ, 8% เป็นข้อมูลคณิตศาสตร์ และ 4% เป็น web data หลายภาษา รวมทั้งหมด 15.6 ล้านล้าน token จากแหล่งที่มีข้อความดิบเกิน 5 TB

สัดส่วนสำคัญพอ ๆ กับขนาดรวม ถ้ามี web data มากเกินไป โมเดลจะกลายเป็นนกแก้วของ Reddit ถ้ามีโค้ดน้อยเกินไป มันจะเขียนโปรแกรมไม่ได้ ถ้ามีคณิตศาสตร์น้อยเกินไป มันจะให้เหตุผลไม่ได้ การหาสัดส่วนที่ถูกต้องเป็นหนึ่งในส่วนที่ยากที่สุดของการเทรน LLM และไม่มีสูตรตายตัว ต้องอาศัยการทดลองและการประเมินผล

### การทำความสะอาดข้อมูล

ข้อมูล web ดิบสกปรกมาก dump ของ Common Crawl ทั่วไปมี:

- HTML tag และ JavaScript
- header, footer และเมนูนำทางที่เป็นส่วนประกอบซ้ำ ๆ
- หน้าเว็บที่ซ้ำกัน (ทั้งเหมือนทุกตัวอักษรและเกือบเหมือน)
- สแปมที่สร้างจากเครื่อง
- ข้อมูลระบุตัวตนส่วนบุคคล (PII)
- ข้อความคุณภาพต่ำ (รายการคำค้นหาและ SEO spam)
- เนื้อหาที่ไม่ใช่ข้อความแต่ถูกเข้ารหัสเป็นข้อความ

การทำความสะอาดข้อมูลเหล่านี้ไม่ใช่ทางเลือก มันคือสิ่งที่แยกโมเดลที่สร้างย่อหน้าที่สอดคล้องกันออกจากโมเดลที่ให้ผลลัพธ์เป็น HTML tag ปนกับรายการสินค้า

```mermaid
graph TD
    A[Raw Text] --> B[HTML Strip]
    B --> C[Language Detection]
    C --> D[Quality Filter]
    D --> E[Deduplication]
    E --> F[PII Removal]
    F --> G[Clean Text]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style G fill:#1a1a2e,stroke:#e94560,color:#fff
```

แต่ละขั้นตอนกำจัดสัญญาณรบกวนหนึ่งประเภท:

**HTML stripping:** ลบ markup ทั้งหมด เก็บเฉพาะเนื้อหาข้อความที่มองเห็นได้ ไลบรารีอย่าง `trafilatura` หรือ `readability` ดึงเนื้อหาบทความออกมาและทิ้งส่วนนำทาง โฆษณา และ boilerplate

**Language detection:** ใช้โมเดลระบุภาษาของ fastText (lid.176.bin) จัดประเภทแต่ละเอกสาร กรองให้เหลือเฉพาะภาษาเป้าหมายของคุณ เอกสารที่ถูกจัดเป็นภาษาอังกฤษด้วยความมั่นใจต่ำกว่า 0.8 มักจะไม่ใช่ภาษาอังกฤษที่สะอาด

**Quality filtering:** ส่วนนี้น่าสนใจที่สุด RefinedWeb (dataset เบื้องหลัง Falcon) ใช้ตัวกรองที่อิงกับ perplexity คือเทรน language model ขนาดเล็กบน Wikipedia แล้วให้คะแนนแต่ละเอกสาร perplexity สูงหมายความว่าเอกสารนั้นไม่เหมือน Wikipedia ซึ่งน่าจะเป็นสแปม รายการคำค้นหา หรือเนื้อหาที่สร้างจากเครื่อง เอกสารที่ perplexity สูงกว่าเกณฑ์ที่กำหนดจะถูกลบออก

**Deduplication:** ขั้นตอนการทำความสะอาดที่ส่งผลมากที่สุดเพียงขั้นตอนเดียว Common Crawl มีหน้าเว็บที่ซ้ำกันจำนวนมหาศาล เช่น ข้อความปฏิเสธความรับผิดทางกฎหมาย แจ้งเตือนคุกกี้ และข้อกำหนดการใช้งาน การเทรนด้วยข้อมูลซ้ำเป็นการเผลาทรัพยากรการคำนวณ และอาจทำให้โมเดลท่องจำและพูดซ้ำข้อความเฉพาะออกมาทุกตัวอักษร

**PII removal:** ชื่อ อีเมล เบอร์โทรศัพท์ เลขบัตรประชาชนหรือหมายเลขประกันสังคม ใช้การตรวจจับด้วย regex สำหรับ PII ที่มีโครงสร้าง และใช้โมเดล NER สำหรับชื่อในบริบท

### การ deduplication ด้วย MinHash

การ deduplication แบบตรงตัวทำได้ง่าย คือ hash แต่ละเอกสารแล้วลบตัวที่ซ้ำ แต่ near-duplicate คือปัญหาจริง บทความข่าวสองชุดเดียวกันที่มีโฆษณารอบ ๆ ต่างกันเล็กน้อยคือ near-duplicate เนื้อหาเหมือนกัน 95% แต่เมื่อเทียบทีละไบต์แล้วต่างกัน

MinHash + Locality-Sensitive Hashing (LSH) แก้ปัญหานี้ได้อย่างมีประสิทธิภาพ

```mermaid
graph LR
    A[Document] --> B[Shingling]
    B --> C[MinHash Signature]
    C --> D[LSH Buckets]
    D --> E[Candidate Pairs]
    E --> F[Jaccard Similarity]
    F --> G[Deduplicated Set]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
    style G fill:#1a1a2e,stroke:#e94560,color:#fff
```

แนวคิดมีดังนี้:

1. **Shingling:** แปลงแต่ละเอกสารให้เป็นเซตของ n-gram (เช่น 5-gram ของคำหรือตัวอักษร) "the quick brown fox" เมื่อใช้ shingle 3 คำจะกลายเป็น {"the quick brown", "quick brown fox"}

2. **MinHash:** สำหรับเซต shingle ของแต่ละเอกสาร คำนวณค่า hash k ค่า โดยแต่ละค่าคือค่า hash ต่ำสุดในบรรดา shingle ทั้งหมด ภายใต้ hash function ที่ต่างกัน ผลลัพธ์คือ "signature" ขนาดคงที่ที่ประมาณค่า Jaccard similarity ระหว่างเอกสารสองชิ้นใดก็ได้

3. **LSH:** จัดกลุ่มเอกสารเข้า bucket ตาม band ของ MinHash signature เอกสารที่อยู่ใน bucket เดียวกันคือ candidate ของ near-duplicate วิธีนี้หลีกเลี่ยงการเปรียบเทียบทุกคู่ คุณเปรียบเทียบเฉพาะ candidate

4. **Verify:** สำหรับแต่ละคู่ candidate คำนวณ Jaccard similarity แบบตรงตัว ลบสำเนาหนึ่งชุดหาก similarity เกินเกณฑ์ (โดยทั่วไป 0.8)

ทีม Llama รายงานว่าลบข้อมูล web ออกประมาณ 38% ผ่านการ deduplication ตัวเลขนี้ไม่น้อยเลย Common Crawl มากกว่าหนึ่งในสามเป็นเนื้อหาที่ซ้ำหรือเกือบซ้ำ

### Sequence Packing

โมเดลของคุณคาดหวัง input ที่มีความยาวคงที่ แต่เอกสารของคุณมีความยาวไม่เท่ากัน บางเอกสารมี 50 token บางเอกสารมี 50,000 token

วิธีที่ไร้เดียงสาคือ pad ทุกเอกสารให้ถึงความยาว sequence สูงสุด วิธีนี้ทำให้เสียการคำนวณไปกับ padding token ที่ไม่ได้มีส่วนช่วยในการเรียนรู้เลย

วิธีที่ดีกว่าคือ pack หลายเอกสารลงใน sequence เดียว โดยคั่นด้วย end-of-sequence token sequence 2048 token อาจมีเอกสารสั้นสามชิ้นต่อกันโดยมี token [EOS] คั่นระหว่างกัน

```mermaid
graph TD
    subgraph Naive Packing
        A1["Doc A (200 tokens)"] --> P1["[PAD] x 1848"]
        A2["Doc B (500 tokens)"] --> P2["[PAD] x 1548"]
        A3["Doc C (100 tokens)"] --> P3["[PAD] x 1948"]
    end

    subgraph Efficient Packing
        B1["Doc A (200) | Doc B (500) | Doc C (100) | Doc D (400) | Doc E (848)"]
    end

    style A1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style A2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style A3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style P1 fill:#333,stroke:#666,color:#999
    style P2 fill:#333,stroke:#666,color:#999
    style P3 fill:#333,stroke:#666,color:#999
    style B1 fill:#1a1a2e,stroke:#16c784,color:#fff
```

ต้องตั้ง attention mask ให้ถูกต้อง token จากเอกสาร A ไม่ควร attend ไปยัง token จากเอกสาร B ใน sequence ที่ pack ไว้เดียวกัน ซึ่งต้องใช้ block-diagonal attention mask

เอกสารที่ยาวจะถูกตัดหรือแบ่งเป็น chunk ที่จุดขอบเขตของ sequence จุดที่แบ่งสำคัญ: การแบ่งกลางประโยคทำให้โมเดลเห็นความคิดที่ไม่สมบูรณ์ บางไปป์ไลน์จึงจัดจุดแบ่งให้ตรงกับขอบเขตของย่อหน้าหรือประโยคเมื่อเป็นไปได้

### กฎการปรับขนาด Chinchilla

สำหรับงบประมาณการคำนวณที่กำหนด $C$ (วัดเป็น FLOPs) ขนาดโมเดลที่เหมาะสม $N$ และขนาด dataset ที่เหมาะสม $D$ เป็นไปตาม:

```math
\begin{aligned}
N_{\text{opt}} &\sim C^{0.5} \\
D_{\text{opt}} &\sim C^{0.5}
\end{aligned}
```

ในทางปฏิบัติ หมายความว่าคุณควรปรับขนาดโมเดลและขนาด dataset ให้เพิ่มขึ้นในสัดส่วนที่ใกล้เคียงกัน โมเดลที่มี parameter มากขึ้น 10 เท่า ต้องใช้ token สำหรับการเทรนมากขึ้นประมาณ 10 เท่าเพื่อให้ได้ loss ระดับเดียวกัน

| โมเดล | Parameter | Training token | เหมาะสมตาม Chinchilla หรือไม่? |
|-------|-----------|----------------|-------------------|
| GPT-3 | 175B | 300B | ไม่ (เทรนไม่เพียงพอ 3-4 เท่า) |
| Chinchilla | 70B | 1.4T | ใช่ (ออกแบบมาเช่นนั้น) |
| Llama 2 | 70B | 2T | เทรนเกิน (โดยตั้งใจ) |
| Llama 3 | 70B | 15T | เทรนเกินอย่างมาก |

Llama 3 ฝ่าฝืนกฎ Chinchilla อย่างจงใจ Meta พบว่าการเทรนเกินด้วยข้อมูลที่มากขึ้น ซึ่งเกินอัตราส่วนที่เหมาะสมด้านการคำนวณไปไกลมาก ให้โมเดลที่ดีกว่าสำหรับการ inference ต้นทุนการเทรนเพิ่มเติมจ่ายครั้งเดียว แต่โมเดลขนาดเล็กถูกกว่าในการให้บริการตลอดไป แนวทางนี้บางครั้งเรียกว่าการปรับขนาดแบบ "inference-optimal" และกลายเป็นมาตรฐานของอุตสาหกรรมตั้งแต่ปี 2024

```figure
l5-data-pipeline
```
## สร้างมันขึ้นมา (Build It)

### ขั้นที่ 1: การทำความสะอาดข้อความ

ลบ HTML, ทำ whitespace ให้เป็นรูปแบบเดียวกัน และลบเนื้อหาที่ไม่ใช่ข้อความออก เราจะใช้ข้อความ public domain (Project Gutenberg) เป็น corpus ขนาดเล็กของเรา

```python
import re

def clean_text(text):
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"http\S+", "", text)
    text = re.sub(r"[^\x20-\x7E\n]", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r" {2,}", " ", text)
    return text.strip()

def quality_filter(text, min_words=50, max_ratio_caps=0.3, max_ratio_special=0.1):
    words = text.split()
    if len(words) < min_words:
        return False
    caps_ratio = sum(1 for w in words if w.isupper()) / len(words)
    if caps_ratio > max_ratio_caps:
        return False
    special_chars = sum(1 for c in text if not c.isalnum() and not c.isspace())
    if special_chars / max(len(text), 1) > max_ratio_special:
        return False
    return True
```

quality filter นี้จับ SEO spam (ตัวพิมพ์ใหญ่ทั้งหมด), noise ที่เครื่องสร้างขึ้น (สัดส่วนอักขระพิเศษสูง) และหน้า stub (สั้นเกินไป) แค่การตรวจสามอย่างนี้ก็ลบขยะจากการ crawl เว็บออกไปได้มากอย่างน่าประหลาดใจ

### ขั้นที่ 2: การทำ MinHash Deduplication

เขียน MinHash ตั้งแต่ศูนย์ ไม่ต้องใช้ library ภายนอก ใช้แค่ `hashlib`

```python
import hashlib
from collections import defaultdict

def get_shingles(text, k=5):
    words = text.lower().split()
    if len(words) < k:
        return set()
    return {" ".join(words[i:i+k]) for i in range(len(words) - k + 1)}

def minhash_signature(shingles, num_hashes=128):
    signature = []
    for i in range(num_hashes):
        min_hash = float("inf")
        for shingle in shingles:
            h = int(hashlib.sha256(f"{i}:{shingle}".encode()).hexdigest(), 16)
            min_hash = min(min_hash, h)
        signature.append(min_hash)
    return signature

def lsh_buckets(signature, bands=16):
    rows_per_band = len(signature) // bands
    buckets = []
    for b in range(bands):
        start = b * rows_per_band
        band_data = tuple(signature[start:start + rows_per_band])
        bucket_hash = hashlib.md5(str(band_data).encode()).hexdigest()
        buckets.append((b, bucket_hash))
    return buckets

def deduplicate(documents, threshold=0.8, num_hashes=128, bands=16):
    signatures = []
    shingle_sets = []
    for doc in documents:
        shingles = get_shingles(doc)
        shingle_sets.append(shingles)
        signatures.append(minhash_signature(shingles, num_hashes))

    bucket_map = defaultdict(list)
    for doc_idx, sig in enumerate(signatures):
        for band_id, bucket_hash in lsh_buckets(sig, bands):
            bucket_map[(band_id, bucket_hash)].append(doc_idx)

    duplicate_pairs = set()
    for bucket_docs in bucket_map.values():
        if len(bucket_docs) < 2:
            continue
        for i in range(len(bucket_docs)):
            for j in range(i + 1, len(bucket_docs)):
                duplicate_pairs.add((bucket_docs[i], bucket_docs[j]))

    removed = set()
    for i, j in duplicate_pairs:
        if i in removed or j in removed:
            continue
        s1, s2 = shingle_sets[i], shingle_sets[j]
        if not s1 or not s2:
            continue
        jaccard = len(s1 & s2) / len(s1 | s2)
        if jaccard >= threshold:
            removed.add(j)

    return [doc for idx, doc in enumerate(documents) if idx not in removed], len(removed)
```

พารามิเตอร์ `num_hashes=128` และ `bands=16` ควบคุม tradeoff ระหว่าง precision กับ recall ยิ่งใช้ hash มาก การประมาณค่าความคล้ายคลึงก็ยิ่งแม่นยำ ยิ่งใช้ band มาก recall ก็ยิ่งสูงขึ้น (จับเอกสารซ้ำได้มากขึ้น) แต่แลกกับ false positive ที่มากขึ้น ค่าเหล่านี้ใช้ได้ดีกับข้อความเว็บทั่วไป

### ขั้นที่ 3: Tokenize และ Pack Sequence

นำข้อความที่สะอาดและผ่านการ deduplicate แล้วมา tokenize จากนั้น pack เป็น sequence ที่มีความยาวคงที่สำหรับการเทรน

```python
def tokenize_corpus(documents, tokenizer):
    all_tokens = []
    for doc in documents:
        tokens = tokenizer.encode(doc)
        all_tokens.extend(tokens)
        all_tokens.append(tokenizer.eos_id)
    return all_tokens

def pack_sequences(token_ids, seq_length, pad_id=0):
    sequences = []
    attention_masks = []
    for i in range(0, len(token_ids), seq_length):
        seq = token_ids[i:i + seq_length]
        mask = [1] * len(seq)
        if len(seq) < seq_length:
            pad_count = seq_length - len(seq)
            seq = seq + [pad_id] * pad_count
            mask = mask + [0] * pad_count
        sequences.append(seq)
        attention_masks.append(mask)
    return sequences, attention_masks
```

### ขั้นที่ 4: DataLoader สำหรับการเทรน

ส่งคืน batch ของ sequence ที่ pack แล้วแบบสุ่ม นี่คือสิ่งที่ training loop นำไปใช้

```python
import random

class PreTrainingDataLoader:
    def __init__(self, sequences, attention_masks, batch_size, shuffle=True):
        self.sequences = sequences
        self.attention_masks = attention_masks
        self.batch_size = batch_size
        self.shuffle = shuffle

    def __len__(self):
        return (len(self.sequences) + self.batch_size - 1) // self.batch_size

    def __iter__(self):
        indices = list(range(len(self.sequences)))
        if self.shuffle:
            random.shuffle(indices)
        for start in range(0, len(indices), self.batch_size):
            batch_idx = indices[start:start + self.batch_size]
            batch_seqs = [self.sequences[i] for i in batch_idx]
            batch_masks = [self.attention_masks[i] for i in batch_idx]
            yield batch_seqs, batch_masks
```

### ขั้นที่ 5: สถิติของ Dataset

คำนวณตัวเลขที่สำคัญ ได้แก่ จำนวน token ทั้งหมด, จำนวน token ที่ไม่ซ้ำกัน, compression ratio และการกระจายของความยาวเอกสาร

```python
from collections import Counter

def compute_statistics(documents, token_ids, sequences, tokenizer_vocab_size):
    total_chars = sum(len(d) for d in documents)
    total_tokens = len(token_ids)
    unique_tokens = len(set(token_ids))
    compression_ratio = total_chars / total_tokens

    doc_lengths = [len(d.split()) for d in documents]
    avg_doc_length = sum(doc_lengths) / max(len(doc_lengths), 1)
    max_doc_length = max(doc_lengths) if doc_lengths else 0
    min_doc_length = min(doc_lengths) if doc_lengths else 0

    token_counts = Counter(token_ids)
    top_tokens = token_counts.most_common(10)

    non_pad_tokens = sum(sum(1 for t in seq if t != 0) for seq in sequences)
    total_positions = sum(len(seq) for seq in sequences)
    utilization = non_pad_tokens / max(total_positions, 1)

    stats = {
        "total_documents": len(documents),
        "total_characters": total_chars,
        "total_tokens": total_tokens,
        "unique_tokens": unique_tokens,
        "vocab_utilization": unique_tokens / tokenizer_vocab_size,
        "compression_ratio": compression_ratio,
        "avg_doc_length_words": avg_doc_length,
        "max_doc_length_words": max_doc_length,
        "min_doc_length_words": min_doc_length,
        "num_sequences": len(sequences),
        "sequence_utilization": utilization,
        "top_10_tokens": top_tokens,
    }
    return stats
```

Compression ratio บอกว่า tokenizer มีประสิทธิภาพเพียงใดกับ corpus นี้ ข้อความภาษาอังกฤษโดยทั่วไปบีบอัดได้ประมาณ 3-4 อักขระต่อ token ถ้าคุณเห็น 1.5 อักขระต่อ token แสดงว่า tokenizer ตัดคำละเอียดเกินไป ถ้าเห็น 8 ขึ้นไป แสดงว่ามันเรียนรู้การ merge ที่เฉพาะกับโดเมนมาก

Sequence utilization บอกว่า sequence ที่ pack แล้วของคุณเป็นข้อมูลจริงเท่าไรเมื่อเทียบกับ padding ถ้าต่ำกว่า 90% แสดงว่าการ pack ไม่มีประสิทธิภาพ คุณกำลังเสียการประมวลผลไปกับ padding token

## ใช้งานมัน (Use It)

### เปรียบเทียบกับ HuggingFace Datasets

โหลด corpus เดียวกันผ่าน library datasets ของ HuggingFace แล้วเปรียบเทียบความเร็วของ pipeline

```python
from datasets import load_dataset
from transformers import AutoTokenizer

ds = load_dataset("wikitext", "wikitext-2-raw-v1", split="train")
tokenizer = AutoTokenizer.from_pretrained("meta-llama/Meta-Llama-3-8B")

import time

start = time.time()
tokenized = ds.map(
    lambda x: tokenizer(x["text"], truncation=True, max_length=2048),
    batched=True,
    num_proc=4,
)
hf_time = time.time() - start
total_tokens = sum(len(t) for t in tokenized["input_ids"])
print(f"HuggingFace: {total_tokens:,} tokens in {hf_time:.2f}s ({total_tokens/hf_time:,.0f} tokens/sec)")
```

pipeline ของ HuggingFace ใช้ tokenizer ที่เขียนด้วย Rust เบื้องหลัง และประมวลผลแบบขนานบน 4 คอร์ pipeline Python ล้วนของคุณจะช้ากว่า 10-50 เท่า ช่องว่างนี้คือเหตุผลที่ทีม production ใช้ tokenizer ที่ถูกคอมไพล์ อัลกอริทึมเหมือนกัน สิ่งที่ต่างคือภาษาที่ใช้เขียน

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง prompt สำหรับตรวจสอบและ debug คุณภาพข้อมูลใน pipeline การเทรน LLM ดู `outputs/prompt-data-quality-checker.md`

## แบบฝึกหัด (Exercises)

1. **ง่าย:** เพิ่มการตรวจจับภาษาใน pipeline การทำความสะอาดโดยใช้ heuristic ง่าย ๆ (วิเคราะห์ชุดอักขระ) กรองให้เหลือเฉพาะเอกสารภาษาอังกฤษ และวัดว่ามีเอกสารถูกลบออกกี่ฉบับ
2. **ปานกลาง:** เขียน exact deduplication โดยใช้ SHA-256 hash ควบคู่กับ MinHash near-deduplication เปรียบเทียบจำนวนเอกสารซ้ำที่แต่ละวิธีจับได้บน corpus ที่ scrape มาจากเว็บ
3. **ยาก:** สร้าง quality filter ที่อิงกับ perplexity เทรน bigram language model ขนาดเล็กบนข้อความ Wikipedia ให้คะแนนแต่ละเอกสารด้วย perplexity และลบ 20% ล่างสุดออก เปรียบเทียบคุณภาพ output ของโมเดลเมื่อเทรนด้วยข้อมูลที่กรองแล้วกับข้อมูลที่ไม่ได้กรอง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Common Crawl | "อินเทอร์เน็ต" | องค์กรไม่แสวงหากำไรที่ crawl เว็บทุกเดือน ประมาณ 250TB แบบดิบ เป็นจุดเริ่มต้นของข้อมูลเทรน LLM ส่วนใหญ่ |
| MinHash | "เทคนิค hash บางอย่าง" | เทคนิคประมาณค่า Jaccard similarity ระหว่างเซตโดยใช้ signature ขนาดคงที่ ช่วยให้ตรวจจับเอกสารที่เกือบซ้ำกันได้ในระดับใหญ่ |
| LSH | "Locality-Sensitive Hashing" | วิธีจัดกลุ่มรายการที่คล้ายกันไว้ใน bucket เดียวกัน ลดการเปรียบเทียบเป็นคู่จาก $O(n^2)$ ให้เกือบเป็นเชิงเส้น |
| Sequence packing | "การต่อเอกสารเข้าด้วยกัน" | การใส่เอกสารหลายฉบับลงใน sequence ที่มีความยาวคงที่พร้อม attention mask ที่ถูกต้อง ช่วยกำจัดการสูญเปล่าจาก padding |
| Chinchilla scaling | "เทรนด้วยข้อมูลให้มากขึ้น" | สำหรับงบประมาณการประมวลผลที่คงที่ ประสิทธิภาพที่ดีที่สุดต้องเพิ่มขนาดโมเดลและจำนวน token ที่ใช้เทรนในสัดส่วนที่ใกล้เคียงกัน |
| Fertility | "token ต่อคำ" | จำนวน token เฉลี่ยต่อคำ ภาษาอังกฤษใน GPT-4 อยู่ที่ 1.3 และสูงกว่านั้นสำหรับอักษรที่ไม่ใช่ละติน |
| Data mixing | "การเลือกข้อมูลเทรน" | สัดส่วนของโค้ด ข้อความ คณิตศาสตร์ และข้อมูลหลายภาษา ไม่มีสูตรตายตัว ต้องทดลองเอา |
| Perplexity filter | "การให้คะแนนคุณภาพ" | ใช้ language model ขนาดเล็กให้คะแนนเอกสาร perplexity สูงหมายความว่าข้อความไม่เหมือนข้อมูลอ้างอิงที่สะอาด |
| Deduplication | "การลบสำเนา" | การกำจัดเอกสารที่ซ้ำกันทั้งแบบตรงตัวและแบบเกือบซ้ำ โดยทั่วไปลบข้อมูลเว็บดิบออกได้ 30-40% |
| Attention mask | "token ไหนที่ต้องมอง" | binary mask ที่ป้องกันไม่ให้ attention ข้ามขอบเขตของเอกสารใน sequence ที่ pack แล้ว |

## อ่านเพิ่มเติม (Further Reading)

- [Hoffmann et al., 2022 -- Training Compute-Optimal Large Language Models (Chinchilla)](https://arxiv.org/abs/2203.15556) -- paper ที่เปลี่ยนวิธีคิดของเราเกี่ยวกับขนาดของข้อมูล
- [Penedo et al., 2023 -- The RefinedWeb Dataset for Falcon LLM](https://arxiv.org/abs/2306.01116) -- วิธีกรอง Common Crawl ให้ได้ข้อมูลคุณภาพสูง
- [Touvron et al., 2023 -- Llama 2: Open Foundation and Fine-Tuned Chat Models](https://arxiv.org/abs/2307.09288) -- รายละเอียดของ data pipeline ของ Llama 2
- [Lee et al., 2022 -- Deduplicating Training Data Makes Language Models Better](https://arxiv.org/abs/2107.06499) -- ทำไม deduplication จึงสำคัญกว่าที่คุณคิด
- [Broder, 1997 -- On the Resemblance and Containment of Documents](https://ieeexplore.ieee.org/document/666900) -- paper MinHash ต้นฉบับ
- [Meta, 2024 -- Llama 3 Technical Report](https://arxiv.org/abs/2407.21783) -- 15.6T token, สัดส่วนการ mix ข้อมูล, pipeline การกรอง
