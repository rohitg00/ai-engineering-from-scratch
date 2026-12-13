# กลยุทธ์การ chunking สำหรับ RAG (Chunking Strategies for RAG)

> การกำหนดค่า chunking มีผลต่อคุณภาพของ retrieval พอ ๆ กับการเลือกโมเดล embedding (Vectara NAACL 2025) ถ้า chunking ผิด ต่อให้ใช้ reranking แค่ไหนก็ช่วยไม่ได้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 5 · 14 (Information Retrieval), Phase 5 · 22 (Embedding Models)
**Time:** ~60 minutes

## ปัญหา (The Problem)

คุณใส่สัญญาความยาว 50 หน้าเข้าไปในระบบ RAG ผู้ใช้ถามว่า "ข้อกำหนดการยกเลิกสัญญาคืออะไร" แต่ retriever กลับส่งหน้าปกคืนมา ทำไมถึงเป็นแบบนั้น เพราะโมเดลถูกเทรนมาด้วย chunk ขนาด 512 token ส่วนข้อกำหนดการยกเลิกอยู่ลึกไป 20 หน้า ถูกตัดคร่อมจุดขึ้นหน้าใหม่ และไม่มีคีย์เวิร์ดในบริเวณนั้นที่เชื่อมกับ query

วิธีแก้ไม่ใช่ "ซื้อโมเดล embedding ที่ดีกว่า" วิธีแก้คือ chunking ขนาดควรเป็นเท่าไร มี overlap หรือไม่ ควรแบ่งตรงไหน และควรมีบริบทรอบข้างประกอบหรือไม่

ผล benchmark ช่วงต้นปี 2026 ให้ผลที่น่าแปลกใจ:

- การศึกษาของ Vectara ปี 2026: recursive chunking ขนาด 512 token ให้ความแม่นยำ 69% ชนะ semantic chunking ที่ได้ 54%
- SPLADE + Mistral-8B บน Natural Questions: overlap ไม่ให้ประโยชน์ที่วัดได้เลย
- Context cliff: คุณภาพของคำตอบตกลงอย่างรวดเร็วเมื่อบริบทมีประมาณ 2,500 token

คำตอบที่ "ชัดเจน" (semantic chunking, overlap 20%, 1000 token) มักผิด บทเรียนนี้จะสร้างความเข้าใจสำหรับ chunking หกกลยุทธ์ และบอกว่าควรเลือกใช้แบบไหนเมื่อไร

## แนวคิด (The Concept)

![Six chunking strategies visualized on one passage](../assets/chunking.svg)

**Fixed chunking.** แบ่งทุก N ตัวอักษรหรือ token เป็นวิธีพื้นฐานที่สุด แบ่งกลางประโยคได้ การบีบอัดดี แต่ความต่อเนื่องของเนื้อหาแย่

**Recursive.** ของ LangChain `RecursiveCharacterTextSplitter` ลองแบ่งด้วย `\n\n` ก่อน จากนั้น `\n` แล้ว `.` และสุดท้ายคือช่องว่าง ถ้าวิธีแรกใช้ไม่ได้ก็จะ fallback ไปวิธีถัดไปได้อย่างสะอาด นี่คือค่าเริ่มต้นของปี 2026

**Semantic.** Embed แต่ละประโยค คำนวณ cosine similarity ระหว่างประโยคที่อยู่ติดกัน แล้วแบ่งตรงจุดที่ similarity ตกต่ำกว่า threshold ช่วยรักษาความต่อเนื่องของหัวข้อ แต่ช้ากว่า และบางครั้งได้ชิ้นเล็กประมาณ 40 token ซึ่งทำให้ retrieval แย่ลง

**Sentence.** แบ่งตามขอบเขตประโยค หนึ่ง chunk มีหนึ่งประโยค หรือเป็นหน้าต่างของ N ประโยค ให้ผลใกล้เคียง semantic chunking ไปจนถึงราว 5k token ในต้นทุนที่ต่ำกว่ามาก

**Parent-document.** เก็บ child chunk ขนาดเล็กไว้สำหรับ retrieval และเก็บ parent chunk ขนาดใหญ่ไว้เป็นบริบท ค้นหาด้วย child แล้วส่ง parent กลับ ระบบเสื่อมลงอย่างนุ่มนวล คือ child ที่ไม่ดีก็ยังได้ parent ที่สมเหตุสมผลกลับมา

**Late chunking (2024).** Embed เอกสารทั้งฉบับในระดับ token ก่อน แล้วค่อย pool token embedding ให้กลายเป็น embedding ของแต่ละ chunk วิธีนี้รักษาบริบทข้าม chunk ไว้ได้ ใช้ได้กับ embedder ที่รองรับ long context (BGE-M3, Jina v3) แต่ใช้ compute สูงกว่า

**Contextual retrieval (Anthropic, 2024).** เติมสรุปที่ LLM สร้างขึ้น ซึ่งบอกตำแหน่งของ chunk ในเอกสาร ไว้หน้าแต่ละ chunk ("chunk นี้คือส่วนที่ 3.2 ของข้อกำหนดการยกเลิกสัญญา...") ได้การปรับปรุง retrieval 35-50% ใน benchmark ของ Anthropic เอง แต่การ index มีค่าใช้จ่ายสูง

### กฎที่เหนือกว่าค่าเริ่มต้นทุกแบบ

จับคู่ขนาด chunk ให้เข้ากับประเภทของ query:

| ประเภทของ query | ขนาด chunk |
|------------|-----------|
| Factoid ("ซีอีโอชื่ออะไร?") | 256-512 tokens |
| Analytical / multi-hop | 512-1024 tokens |
| การเข้าใจทั้งส่วน | 1024-2048 tokens |

Benchmark ของ NVIDIA ปี 2026 chunk ควรใหญ่พอที่จะมีคำตอบพร้อมบริบทรอบข้าง และเล็กพอที่ top-K ของ retriever จะโฟกัสที่คำตอบ ไม่ใช่ noise จากบริบท

```figure
n5-chunk-cuts
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: fixed และ recursive chunking

```python
def chunk_fixed(text, size=512, overlap=0):
    step = size - overlap
    return [text[i:i + size] for i in range(0, len(text), step)]


def chunk_recursive(text, size=512, seps=("\n\n", "\n", ". ", " ")):
    if len(text) <= size:
        return [text]
    for sep in seps:
        if sep not in text:
            continue
        parts = text.split(sep)
        chunks = []
        buf = ""
        for p in parts:
            if len(p) > size:
                if buf:
                    chunks.append(buf)
                    buf = ""
                chunks.extend(chunk_recursive(p, size=size, seps=seps[1:] or (" ",)))
                continue
            candidate = buf + sep + p if buf else p
            if len(candidate) <= size:
                buf = candidate
            else:
                if buf:
                    chunks.append(buf)
                buf = p
        if buf:
            chunks.append(buf)
        return [c for c in chunks if c.strip()]
    return chunk_fixed(text, size)
```

### ขั้นที่ 2: semantic chunking

```python
def chunk_semantic(text, encoder, threshold=0.6, min_chars=200, max_chars=2048):
    sentences = split_sentences(text)
    if not sentences:
        return []
    embs = encoder.encode(sentences, normalize_embeddings=True)
    chunks = [[sentences[0]]]
    for i in range(1, len(sentences)):
        sim = float(embs[i] @ embs[i - 1])
        current_len = sum(len(s) for s in chunks[-1])
        if sim < threshold and current_len >= min_chars:
            chunks.append([sentences[i]])
        else:
            chunks[-1].append(sentences[i])

    result = []
    for group in chunks:
        text_group = " ".join(group)
        if len(text_group) > max_chars:
            result.extend(chunk_recursive(text_group, size=max_chars))
        else:
            result.append(text_group)
    return result
```

ปรับ `threshold` ให้เหมาะกับโดเมนของคุณ ค่าสูงเกินไป → ได้ชิ้นเล็ก ๆ ค่าต่ำเกินไป → ได้ chunk ก้อนเดียวขนาดยักษ์

### ขั้นที่ 3: parent-document

```python
def chunk_parent_child(text, parent_size=2048, child_size=256):
    parents = chunk_recursive(text, size=parent_size)
    mapping = []
    for p_idx, parent in enumerate(parents):
        children = chunk_recursive(parent, size=child_size)
        for child in children:
            mapping.append({"child": child, "parent_idx": p_idx, "parent": parent})
    return mapping


def retrieve_parent(child_query, mapping, encoder, top_k=3):
    child_embs = encoder.encode([m["child"] for m in mapping], normalize_embeddings=True)
    q_emb = encoder.encode([child_query], normalize_embeddings=True)[0]
    scores = child_embs @ q_emb
    top = np.argsort(-scores)[:top_k]
    seen, parents = set(), []
    for i in top:
        if mapping[i]["parent_idx"] not in seen:
            parents.append(mapping[i]["parent"])
            seen.add(mapping[i]["parent_idx"])
    return parents
```

ประเด็นสำคัญ: dedupe parent ด้วย child หลายตัวอาจชี้ไปที่ parent เดียวกัน ถ้าส่งกลับทั้งหมดก็จะเปลืองบริบท

### ขั้นที่ 4: contextual retrieval (รูปแบบของ Anthropic)

```python
def contextualize_chunks(document, chunks, llm):
    context_prompts = [
        f"""<document>{document}</document>
Here is the chunk to situate: <chunk>{c}</chunk>
Write 50-100 words placing this chunk in the document's context."""
        for c in chunks
    ]
    contexts = llm.batch(context_prompts)
    return [f"{ctx}\n\n{c}" for ctx, c in zip(contexts, chunks)]
```

Index chunk ที่เติมบริบทแล้ว ตอน query retrieval จะได้ประโยชน์จากสัญญาณบริบทรอบข้างที่เพิ่มเข้ามา

### ขั้นที่ 5: ประเมินผล

```python
def recall_at_k(queries, corpus_chunks, encoder, k=5):
    chunk_embs = encoder.encode(corpus_chunks, normalize_embeddings=True)
    hits = 0
    for q_text, gold_idxs in queries:
        q_emb = encoder.encode([q_text], normalize_embeddings=True)[0]
        top = np.argsort(-(chunk_embs @ q_emb))[:k]
        if any(i in gold_idxs for i in top):
            hits += 1
    return hits / len(queries)
```

ต้อง benchmark เสมอ กลยุทธ์ที่ "ดีที่สุด" สำหรับคอร์ปัสของคุณอาจไม่ตรงกับบทความบล็อกใดเลย

## ข้อควรระวัง (Pitfalls)

- **ประเมิน chunking ด้วย factoid query อย่างเดียว** multi-hop query เผยให้เห็นผู้ชนะที่ต่างออกไปมาก ใช้ชุดประเมินที่แบ่งตามประเภทของ query
- **Semantic chunking โดยไม่กำหนดขนาดขั้นต่ำ** ได้ชิ้น 40 token ที่ทำให้ retrieval แย่ลง ต้องบังคับใช้ `min_tokens` เสมอ
- **Overlap แบบทำตามกันโดยไม่คิด** งานวิจัยปี 2026 พบว่า overlap มักไม่ให้ประโยชน์เลยและทำให้ต้นทุน index เพิ่มเป็นสองเท่า วัดผลก่อน อย่าเดาเอา
- **ไม่บังคับขนาดขั้นต่ำ/สูงสุด** chunk ขนาด 5 token หรือ 5000 token ล้วนทำให้ retrieval พัง ต้อง clamp
- **Cross-doc chunking** ห้ามให้ chunk ข้ามสองเอกสาร ให้ chunk ต่อเอกสารเสมอแล้วค่อย merge

## การนำไปใช้ (Use It)

สแตกของปี 2026:

| สถานการณ์ | กลยุทธ์ |
|-----------|----------|
| สร้างครั้งแรก คอร์ปัสยังไม่รู้จัก | Recursive, 512 tokens, ไม่มี overlap |
| Factoid QA | Recursive, 256-512 tokens |
| Analytical / multi-hop | Recursive, 512-1024 tokens + parent-document |
| อ้างอิงข้ามเอกสารจำนวนมาก (สัญญา, บทความวิจัย) | Late chunking หรือ contextual retrieval |
| คอร์ปัสบทสนทนา / dialog | Chunk ระดับ turn + metadata ของผู้พูด |
| ข้อความสั้น (ทวีต, รีวิว) | หนึ่งเอกสาร = หนึ่ง chunk |

เริ่มจาก recursive 512 วัด recall@5 บนชุด eval 50 query แล้วปรับจากตรงนั้น

## การนำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-chunker.md`:

```markdown
---
name: chunker
description: Pick a chunking strategy, size, and overlap for a given corpus and query distribution.
version: 1.0.0
phase: 5
lesson: 23
tags: [nlp, rag, chunking]
---

Given a corpus (document types, avg length, domain) and query distribution (factoid / analytical / multi-hop), output:

1. Strategy. Recursive / sentence / semantic / parent-document / late / contextual. Reason.
2. Chunk size. Token count. Reason tied to query type.
3. Overlap. Default 0; justify if >0.
4. Min/max enforcement. `min_tokens`, `max_tokens` guards.
5. Evaluation plan. Recall@5 on 50-query stratified eval set (factoid, analytical, multi-hop).

Refuse any chunking strategy without min/max chunk size enforcement. Refuse overlap above 20% without an ablation showing it helps. Flag semantic chunking recommendations without a min-token floor.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** Chunk เอกสาร 20 หน้า 1 ฉบับด้วย fixed(512, 0), recursive(512, 0) และ recursive(512, 100) เปรียบเทียบจำนวน chunk และคุณภาพของขอบเขตการแบ่ง
2. **ปานกลาง.** สร้างชุด eval 30 query จาก 5 เอกสาร วัด recall@5 ของ recursive, semantic และ parent-document ตัวไหนชนะ ตรงกับบทความบล็อกหรือไม่
3. **ยาก.** Implement contextual retrieval วัดการปรับปรุง MRR เทียบกับ recursive baseline รายงานต้นทุนการ index (จำนวน LLM call) เทียบกับการเพิ่มความแม่นยำ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง ๆ |
|------|-----------------|-----------------------|
| Chunk | ชิ้นส่วนของเอกสาร | หน่วยย่อยของเอกสารที่ถูก embed, index และ retrieve |
| Overlap | ส่วนเผื่อความปลอดภัย | จำนวน N token ที่ใช้ร่วมกันระหว่าง chunk ที่อยู่ติดกัน มักไม่มีประโยชน์ใน benchmark ปี 2026 |
| Semantic chunking | การ chunk แบบฉลาด | แบ่งตรงจุดที่ความคล้ายของ embedding ระหว่างประโยคที่อยู่ติดกันตกลง |
| Parent-document | retrieval สองระดับ | ค้นหา child ขนาดเล็ก แล้วส่ง parent ขนาดใหญ่กลับ |
| Late chunking | chunk หลังจาก embed | Embed เอกสารทั้งฉบับในระดับ token แล้ว pool เป็นเวกเตอร์ของ chunk |
| Contextual retrieval | เทคนิคของ Anthropic | สรุปที่ LLM สร้างขึ้นถูกเติมไว้หน้าแต่ละ chunk ก่อน index |
| Context cliff | กำแพง 2500 token | คุณภาพตกลงเมื่อบริบทประมาณ 2.5k token ใน RAG (ม.ค. 2026) |

## อ่านเพิ่มเติม (Further Reading)

- [Yepes et al. / LangChain — เอกสาร Recursive Character Splitting](https://python.langchain.com/docs/how_to/recursive_text_splitter/) — ค่าเริ่มต้นในโปรดักชัน
- [Vectara (2024, NAACL 2025). การวิเคราะห์การกำหนดค่า chunking](https://arxiv.org/abs/2410.13070) — chunking สำคัญพอ ๆ กับการเลือก embedding
- [Jina AI — Late Chunking in Long-Context Embedding Models (2024)](https://jina.ai/news/late-chunking-in-long-context-embedding-models/) — เปเปอร์ของ late chunking
- [Anthropic — Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval) — การปรับปรุง retrieval 35-50% ด้วย context prefix ที่ LLM สร้างขึ้น
- [NVIDIA 2026 chunk-size benchmark — สรุปโดย Premai](https://blog.premai.io/rag-chunking-strategies-the-2026-benchmark-guide/) — ขนาด chunk ตามประเภทของ query
