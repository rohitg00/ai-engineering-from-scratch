# RAG (Retrieval-Augmented Generation)

> LLM ของคุณรู้ทุกอย่างจนถึงวันที่ตัดข้อมูลการเทรน แต่ไม่รู้อะไรเลยเกี่ยวกับเอกสารของบริษัท โค้ดเบสของคุณ หรือบันทึกการประชุมเมื่อสัปดาห์ที่แล้ว RAG แก้ปัญหานี้ด้วยการดึงเอกสารที่เกี่ยวข้องแล้วใส่เข้าไปใน prompt มันเป็นรูปแบบที่ถูกนำไปใช้งานจริงมากที่สุดใน production AI ถ้าคุณจะสร้างสิ่งเดียวจากคอร์สนี้ ให้สร้าง RAG pipeline

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 10 (LLMs from Scratch), Phase 11 Lessons 01-05
**Time:** ~90 minutes
**Related:** Phase 5 · 23 (Chunking Strategies for RAG) สำหรับอัลกอริทึม chunking ทั้งหกแบบและเมื่อไหร่แต่ละแบบจะเหมาะที่สุด Phase 5 · 22 (Embedding Models Deep Dive) สำหรับการเลือก embedder Phase 11 · 07 (Advanced RAG) สำหรับ hybrid search, reranking และ query transformation

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน RAG pipeline ให้ครบ ได้แก่ การโหลดเอกสาร, chunking, embedding, การเก็บ vector, retrieval และ generation
- เขียน semantic search โดยใช้ vector database (ChromaDB, FAISS หรือ Pinecone) พร้อม indexing ที่ถูกต้อง
- อธิบายว่าทำไม RAG จึงถูกเลือกใช้มากกว่า fine-tuning สำหรับแอปพลิเคชันที่ต้องอิงความรู้ (ต้นทุน, ความสดใหม่ของข้อมูล, การระบุแหล่งที่มา)
- ประเมินคุณภาพของ RAG ด้วยเมตริกของ retrieval (precision, recall) และเมตริกของ generation (faithfulness, relevance)

## ปัญหาที่ต้องแก้ (The Problem)

สมมติคุณสร้างแชตบอตให้บริษัท ลูกค้าถามว่า "นโยบายการคืนเงินสำหรับแพ็กเกจ enterprise คืออะไร" LLM ตอบด้วยคำตอบทั่วไปเกี่ยวกับนโยบายการคืนเงินของ SaaS ทั่วไป นโยบายจริงซึ่งฝังอยู่ในวิกิภายในความยาว 200 หน้า ระบุว่าลูกค้า enterprise ได้รับช่วงเวลา 60 วันและการคืนเงินแบบคิดตามสัดส่วน LLM ไม่เคยเห็นเอกสารนี้ มันจึงไม่สามารถรู้สิ่งที่ไม่ได้ถูกเทรนมาได้

Fine-tuning เป็นอีกทางเลือกหนึ่ง คือนำ LLM ไปเทรนด้วยเอกสารภายในของคุณ แล้ว deploy โมเดลที่อัปเดตแล้ว วิธีนี้ใช้ได้ แต่มีปัญหาใหญ่ การ fine-tune มีค่าใช้จ่ายด้าน compute เป็นพันดอลลาร์ โมเดลจะล้าสมัยทันทีที่เอกสารเปลี่ยน คุณไม่มีทางรู้ได้ว่าโมเดลดึงข้อมูลจากแหล่งใด และถ้าบริษัทซื้อสายผลิตภัณฑ์อีกสายในเดือนหน้า คุณก็ต้อง fine-tune ใหม่อีกรอบ

RAG คืออีกทางเลือกหนึ่ง โดยไม่แตะต้องตัวโมเดลเลย เมื่อมีคำถามเข้ามา ระบบจะค้นหาข้อความที่เกี่ยวข้องจาก document store ของคุณ แล้ววางข้อความเหล่านั้นไว้ใน prompt ก่อนคำถาม ให้โมเดลตอบโดยใช้ข้อความเหล่านั้นเป็น context document store อัปเดตได้ภายในไม่กี่นาที คุณสามารถเห็นได้ชัดเจนว่าเอกสารใดถูกดึงมาบ้าง และตัวโมเดลไม่ต้องเปลี่ยนแปลงเลย นี่คือเหตุผลที่ RAG เป็นรูปแบบหลักใน production: มันถูกกว่า ข้อมูลสดใหม่กว่า ตรวจสอบได้ง่ายกว่า และใช้ได้กับ LLM ทุกตัว
## แนวคิด (The Concept)

### รูปแบบ RAG

ทั้งรูปแบบนี้สรุปได้เป็นสี่ขั้นตอน:

```mermaid
graph LR
    Q["User Query"] --> R["Retrieve"]
    R --> A["Augment Prompt"]
    A --> G["Generate"]
    G --> Ans["Answer"]

    subgraph "Retrieve"
        R --> Embed["Embed query"]
        Embed --> Search["Search vector store"]
        Search --> TopK["Return top-k chunks"]
    end

    subgraph "Augment"
        TopK --> Format["Format chunks into prompt"]
        Format --> Combine["Combine with user question"]
    end

    subgraph "Generate"
        Combine --> LLM["LLM generates answer"]
        LLM --> Cite["Answer grounded in retrieved docs"]
    end
```

Query -> Retrieve -> Augment prompt -> Generate ทุกระบบ RAG ทำตามรูปแบบนี้ ความแตกต่างระหว่างระบบ RAG ที่ใช้งานจริงอยู่ที่รายละเอียดของแต่ละขั้นตอน ได้แก่ วิธีการ chunk, วิธีการ embed, วิธีการค้นหา และวิธีการสร้าง prompt

### ทำไม RAG ถึงดีกว่า Fine-Tuning

| ประเด็น | Fine-tuning | RAG |
|---------|------------|-----|
| ต้นทุน | $1,000-$100,000+ ต่อรอบการเทรน | $0.01-$0.10 ต่อ query (embedding + LLM) |
| ความใหม่ของข้อมูล | ค้างเก่าจนกว่าจะเทรนใหม่ | อัปเดตได้ในไม่กี่นาทีด้วยการ re-index เอกสาร |
| การตรวจสอบย้อนกลับ | ไม่สามารถย้อนไปหาแหล่งที่มาของคำตอบได้ | แสดงข้อความที่ดึงมาได้ตรงตัว |
| การหลอน (hallucination) | ยังคงหลอนได้อย่างอิสระ | อิงอยู่กับเอกสารที่ดึงมา |
| ความเป็นส่วนตัวของข้อมูล | ข้อมูลเทรนฝังอยู่ในน้ำหนักของโมเดล | เอกสารยังคงอยู่ใน vector store ของคุณ |

Fine-tuning เปลี่ยนน้ำหนักของโมเดลแบบถาวร ส่วน RAG เปลี่ยนบริบทของโมเดลแบบชั่วคราว สำหรับแอปพลิเคชันส่วนใหญ่ บริบทชั่วคราวคือสิ่งที่คุณต้องการ

กรณีเดียวที่ fine-tuning ชนะคือเมื่อคุณต้องการให้โมเดลใช้สไตล์ น้ำเสียง หรือรูปแบบการให้เหตุผลเฉพาะ ซึ่งทำไม่ได้ด้วยการ prompting เพียงอย่างเดียว สำหรับการดึงความรู้เชิงข้อเท็จจริง RAG ชนะทุกครั้ง

### โมเดล Embedding

โมเดล embedding แปลงข้อความให้เป็น dense vector ข้อความที่คล้ายกันจะให้ vector ที่อยู่ใกล้กันใน space มิติสูงนี้ "How do I reset my password?" กับ "I need to change my password" ให้ vector ที่เกือบเหมือนกันแม้จะมีคำร่วมกันน้อย ส่วน "The cat sat on the mat" ให้ vector ที่ต่างออกไปมาก

โมเดล embedding ที่พบบ่อย (รายการปี 2026 ดูการวิเคราะห์เต็มได้ที่ Phase 5 · 22):

| โมเดล | มิติ | ผู้ให้บริการ | หมายเหตุ |
|-------|-----------|----------|-------|
| text-embedding-3-small | 1536 (Matryoshka) | OpenAI | ราคาต่อประสิทธิภาพดีที่สุดสำหรับกรณีการใช้งานส่วนใหญ่ |
| text-embedding-3-large | 3072 (Matryoshka) | OpenAI | ความแม่นยำสูงขึ้น ตัดทอนเป็น 256/512/1024 ได้ |
| Gemini Embedding 2 | 3072 (Matryoshka) | Google | Retrieval บน MTEB ดีที่สุด; context 8K |
| voyage-4 | 1024/2048 (Matryoshka) | Voyage AI | มีรุ่นเฉพาะโดเมน (code, finance, law) |
| Cohere embed-v4 | 1024 (Matryoshka) | Cohere | หลายภาษาได้ดี; context 128K |
| BGE-M3 | 1024 (dense + sparse + ColBERT) | BAAI (open-weight) | มุมมองสามแบบจากโมเดลเดียว |
| Qwen3-Embedding | 4096 (Matryoshka) | Alibaba (open-weight) | คะแนน retrieval สูงสุดในกลุ่ม open-weight |
| all-MiniLM-L6-v2 | 384 | Open-weight (Sentence Transformers) | baseline สำหรับทำ prototype |

ในบทเรียนนี้ เราสร้าง embedding ของเราเองอย่างง่ายด้วย TF-IDF ไม่ใช่เพราะ TF-IDF คือสิ่งที่ระบบจริงใช้ แต่เพราะมันทำให้แนวคิดเป็นรูปธรรม: ข้อความเข้าไป vector ออกมา และข้อความที่คล้ายกันให้ vector ที่คล้ายกัน

### Vector Similarity

เมื่อมี vector สองตัว วัดความคล้ายกันอย่างไร มีสามวิธี:

**Cosine similarity**: cosine ของมุมระหว่าง vector สองตัว มีค่าตั้งแต่ -1 (ตรงข้ามกัน) ถึง 1 (เหมือนกันทุกประการ) ไม่สนใจขนาด สนใจเพียงทิศทาง นี่คือค่าเริ่มต้นสำหรับ RAG

```math
\mathop{\mathrm{cosine\_sim}}(a, b) = \frac{\mathop{\mathrm{dot}}(a, b)}{\lVert a \rVert \cdot \lVert b \rVert}
```

**Dot product**: inner product แบบดิบ vector ที่ใหญ่กว่าจะได้คะแนนสูงกว่า มีประโยชน์เมื่อขนาดให้ข้อมูลเพิ่มเติม (เอกสารที่ยาวกว่าอาจเกี่ยวข้องมากกว่า)

```math
\mathop{\mathrm{dot}}(a, b) = \sum_i a_i b_i
```

**L2 (Euclidean) distance**: ระยะทางเส้นตรงใน vector space ระยะทางที่น้อยกว่าหมายถึงคล้ายกันมากกว่า ไวต่อความต่างของขนาด

```math
\mathop{\mathrm{L2}}(a, b) = \sqrt{\sum_i (a_i - b_i)^2}
```

Cosine similarity เป็นมาตรฐาน มันรับมือกับเอกสารที่มีความยาวต่างกันได้ดี เพราะทำ normalize ด้วยขนาด เมื่อใครพูดว่า "vector search" เกือบทุกครั้งหมายถึง cosine similarity

### กลยุทธ์การ Chunking

เอกสารยาวเกินกว่าจะ embed เป็น vector เดียว PDF 50 หน้าอาจให้ embedding ที่แย่มาก เพราะมีหลายสิบหัวข้ออยู่ด้วยกัน ดังนั้นคุณจึงแบ่งเอกสารเป็น chunk และ embed แต่ละ chunk แยกกัน

**Fixed-size chunking**: แบ่งทุก N token เรียบง่ายและคาดการณ์ได้ chunk ขนาด 512 token ที่มี overlap 50 token หมายความว่า chunk 1 คือ token 0-511, chunk 2 คือ token 462-973 และต่อไปเรื่อยๆ overlap ช่วยให้มั่นใจว่าจะไม่ตัดประโยคตรงขอบเขตที่ไม่เหมาะสม

**Semantic chunking**: แบ่งตามขอบเขตธรรมชาติ ได้แก่ ย่อหน้า ส่วน หรือ markdown header แต่ละ chunk คือหน่วยความหมายที่สอดคล้องกัน ใช้งานยุ่งยากกว่าแต่ให้ retrieval ที่ดีกว่า

**Recursive chunking**: พยายามแบ่งที่ขอบเขตที่ใหญ่ที่สุดก่อน (section header) ถ้าส่วนนั้นยังใหญ่เกินไป ก็แบ่งที่ขอบเขตย่อหน้า ถ้าย่อหน้ายังใหญ่เกินไป ก็แบ่งที่ขอบเขตประโยค นี่คือแนวทาง RecursiveCharacterTextSplitter ของ LangChain และใช้ได้ดีในทางปฏิบัติ

ขนาด chunk สำคัญกว่าที่คนส่วนใหญ่คิด:

- เล็กเกินไป (64-128 token): แต่ละ chunk ขาดบริบท "It increased 15% last quarter" ไม่มีความหมายเลยถ้าไม่รู้ว่า "it" หมายถึงอะไร
- ใหญ่เกินไป (2048+ token): แต่ละ chunk ครอบคลุมหลายหัวข้อ ทำให้ความเกี่ยวข้องเจือจาง เมื่อคุณค้นหาข้อมูลรายได้ คุณจะได้ chunk ที่ 10% เกี่ยวกับรายได้และ 90% เกี่ยวกับจำนวนพนักงาน
- จุดที่เหมาะ (256-512 token): มีบริบทพอให้ครบในตัวเอง และโฟกัสพอให้เกี่ยวข้อง

ระบบ RAG ที่ใช้งานจริงส่วนใหญ่ใช้ chunk ขนาด 256-512 token กับ overlap 50 token แนวทาง RAG ของ Anthropic ก็แนะนำช่วงนี้

### Vector Database

เมื่อได้ embedding แล้ว คุณต้องมีที่สำหรับเก็บและค้นหา ตัวเลือกมีดังนี้:

| Database | ประเภท | เหมาะกับ |
|----------|------|----------|
| FAISS | Library (in-process) | ทำ prototype, dataset ขนาดเล็กถึงกลาง |
| Chroma | Lightweight DB | การพัฒนาในเครื่อง, deployment ขนาดเล็ก |
| Pinecone | Managed service | Production โดยไม่ต้องดูแลระบบเอง |
| Weaviate | Open source DB | Production แบบ self-hosted |
| pgvector | Postgres extension | ใช้ Postgres อยู่แล้ว |
| Qdrant | Open source DB | Self-hosted ที่ประสิทธิภาพสูง |

ในบทเรียนนี้ เราสร้าง in-memory vector store อย่างง่าย มันเก็บ vector ไว้ในลิสต์และทำการค้นหา cosine similarity แบบ brute-force ซึ่งเทียบเท่ากับ FAISS ที่ใช้ flat index รองรับได้ราว 100,000 vector ก่อนที่จะช้าลง ระบบ production ใช้อัลกอริทึม approximate nearest neighbor (ANN) อย่าง HNSW เพื่อค้นหา vector หลายล้านตัวในระดับมิลลิวินาที

### Pipeline ทั้งหมด

```mermaid
graph TD
    subgraph "Indexing (offline)"
        D["Documents"] --> C["Chunk"]
        C --> E["Embed each chunk"]
        E --> S["Store vectors + text"]
    end

    subgraph "Querying (online)"
        Q["User query"] --> QE["Embed query"]
        QE --> VS["Vector search (top-k)"]
        VS --> P["Build prompt with chunks"]
        P --> LLM["LLM generates answer"]
    end

    S -.->|"same vector space"| VS
```

เฟส indexing ทำงานหนึ่งครั้งต่อเอกสาร (หรือเมื่อเอกสารมีการอัปเดต) เฟส querying ทำงานทุกครั้งที่ผู้ใช้ส่งคำขอ ในระบบ production การ indexing อาจประมวลผลเอกสารหลายล้านฉบับในเวลาหลายชั่วโมง ส่วน querying ต้องตอบสนองภายในหนึ่งวินาที

### ตัวเลขจริง

ระบบ RAG ที่ใช้งานจริงส่วนใหญ่ใช้พารามิเตอร์เหล่านี้:

- **k = 5 ถึง 10** chunk ที่ดึงมาต่อ query
- **ขนาด chunk = 256 ถึง 512 token** กับ overlap 50 token
- **งบบริบท**: เนื้อหาที่ดึงมา 2,500-5,000 token ต่อ query
- **prompt ทั้งหมด**: ประมาณ 8,000-16,000 token (system prompt + chunk ที่ดึงมา + ประวัติการสนทนา + query ของผู้ใช้)
- **มิติของ embedding**: 384-3072 ขึ้นอยู่กับโมเดล
- **อัตราการ indexing**: 100-1,000 เอกสารต่อวินาทีด้วย API embedding
- **latency ของ query**: 50-200ms สำหรับ retrieval, 500-3000ms สำหรับ generation

```figure
rag-chunking
```

## สร้างมันขึ้นมา (Build It)

### ขั้นที่ 1: การ Chunk เอกสาร

```python
def chunk_text(text, chunk_size=200, overlap=50):
    words = text.split()
    chunks = []
    start = 0
    while start < len(words):
        end = start + chunk_size
        chunk = " ".join(words[start:end])
        chunks.append(chunk)
        start += chunk_size - overlap
    return chunks
```

### ขั้นที่ 2: TF-IDF Embedding

เราสร้างฟังก์ชัน embedding อย่างง่าย TF-IDF (Term Frequency-Inverse Document Frequency) ไม่ใช่ neural embedding แต่แปลงข้อความเป็น vector ในลักษณะที่จับความสำคัญของคำได้ คำที่พบบ่อยในเอกสารจะได้ TF สูงขึ้น คำที่หายากในคอร์ปัสจะได้ IDF สูงขึ้น ผลคูณให้ vector ที่คำสำคัญและมีลักษณะเฉพาะมีค่าสูง

```python
import math
from collections import Counter

def build_vocabulary(documents):
    vocab = set()
    for doc in documents:
        vocab.update(doc.lower().split())
    return sorted(vocab)

def compute_tf(text, vocab):
    words = text.lower().split()
    count = Counter(words)
    total = len(words)
    return [count.get(word, 0) / total for word in vocab]

def compute_idf(documents, vocab):
    n = len(documents)
    idf = []
    for word in vocab:
        doc_count = sum(1 for doc in documents if word in doc.lower().split())
        idf.append(math.log((n + 1) / (doc_count + 1)) + 1)
    return idf

def tfidf_embed(text, vocab, idf):
    tf = compute_tf(text, vocab)
    return [t * i for t, i in zip(tf, idf)]
```

### ขั้นที่ 3: การค้นหาด้วย Cosine Similarity

```python
def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)

def search(query_embedding, stored_embeddings, top_k=5):
    scores = []
    for i, emb in enumerate(stored_embeddings):
        sim = cosine_similarity(query_embedding, emb)
        scores.append((i, sim))
    scores.sort(key=lambda x: x[1], reverse=True)
    return scores[:top_k]
```

### ขั้นที่ 4: การสร้าง Prompt

ตรงนี้คือส่วน "Augmented" ใน RAG เอาชิ้นส่วนที่ดึงมามาจัดรูปแบบเป็น prompt แล้วขอให้ LLM ตอบโดยอิงจากบริบทที่ให้มา

```python
def build_rag_prompt(query, retrieved_chunks):
    context = "\n\n---\n\n".join(
        f"[Source {i+1}]\n{chunk}"
        for i, chunk in enumerate(retrieved_chunks)
    )
    return f"""Answer the question based ONLY on the following context.
If the context doesn't contain enough information, say "I don't have enough information to answer that."

Context:
{context}

Question: {query}

Answer:"""
```

### ขั้นที่ 5: Pipeline RAG ฉบับสมบูรณ์

```python
class RAGPipeline:
    def __init__(self):
        self.chunks = []
        self.embeddings = []
        self.vocab = []
        self.idf = []

    def index(self, documents):
        all_chunks = []
        for doc in documents:
            all_chunks.extend(chunk_text(doc))
        self.chunks = all_chunks
        self.vocab = build_vocabulary(all_chunks)
        self.idf = compute_idf(all_chunks, self.vocab)
        self.embeddings = [
            tfidf_embed(chunk, self.vocab, self.idf)
            for chunk in all_chunks
        ]

    def query(self, question, top_k=5):
        query_emb = tfidf_embed(question, self.vocab, self.idf)
        results = search(query_emb, self.embeddings, top_k)
        retrieved = [(self.chunks[i], score) for i, score in results]
        prompt = build_rag_prompt(
            question, [chunk for chunk, _ in retrieved]
        )
        return prompt, retrieved
```

### ขั้นที่ 6: การ Generation (จำลอง)

ใน production นี่คือจุดที่คุณเรียก LLM API ในบทเรียนนี้ เราจำลองการ generation ด้วยการดึงประโยคที่เกี่ยวข้องที่สุดจากบริบทที่ดึงมา

```python
def simple_generate(prompt, retrieved_chunks):
    query_words = set(prompt.lower().split("question:")[-1].split())
    best_sentence = ""
    best_score = 0
    for chunk in retrieved_chunks:
        for sentence in chunk.split("."):
            sentence = sentence.strip()
            if not sentence:
                continue
            words = set(sentence.lower().split())
            overlap = len(query_words & words)
            if overlap > best_score:
                best_score = overlap
                best_sentence = sentence
    return best_sentence if best_sentence else "I don't have enough information."
```

## ใช้งานมัน (Use It)

เมื่อใช้โมเดล embedding และ LLM จริง โค้ดแทบไม่เปลี่ยน:

```python
from openai import OpenAI

client = OpenAI()

def embed(text):
    response = client.embeddings.create(
        model="text-embedding-3-small",
        input=text
    )
    return response.data[0].embedding

def generate(prompt):
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0
    )
    return response.choices[0].message.content
```

หรือใช้กับ Anthropic:

```python
import anthropic

client = anthropic.Anthropic()

def generate(prompt):
    response = client.messages.create(
        model="claude-sonnet-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}]
    )
    return response.content[0].text
```

Pipeline ยังคงเหมือนเดิม สลับฟังก์ชัน embedding ได้ สลับฟังก์ชัน generation ได้ ส่วน retrieval, การ chunk และการสร้าง prompt ยังเหมือนกันทั้งหมดไม่ว่าจะใช้โมเดลใด

สำหรับการเก็บ vector ในระดับใหญ่ ให้แทนที่การค้นหาแบบ brute-force ด้วย vector database ที่เหมาะสม:

```python
import chromadb

client = chromadb.Client()
collection = client.create_collection("my_docs")

collection.add(
    documents=chunks,
    ids=[f"chunk_{i}" for i in range(len(chunks))]
)

results = collection.query(
    query_texts=["What is the refund policy?"],
    n_results=5
)
```

Chroma จัดการ embedding ภายในเอง (ใช้ all-MiniLM-L6-v2 เป็นค่าเริ่มต้น) และเก็บ vector ไว้ในฐานข้อมูลในเครื่อง รูปแบบเดียวกัน แค่ระบบเชื่อมต่อต่างกัน

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:
- `outputs/prompt-rag-architect.md` -- prompt สำหรับออกแบบระบบ RAG ตามกรณีการใช้งานเฉพาะ
- `outputs/skill-rag-pipeline.md` -- skill ที่สอนเอเจนต์ให้รู้วิธีสร้างและดีบัก pipeline RAG
## แบบฝึกหัด (Exercises)

1. แทนที่ embedding แบบ TF-IDF ด้วยวิธี bag-of-words แบบง่าย (binary: 1 ถ้ามีคำนั้น, 0 ถ้าไม่มี) แล้วเปรียบเทียบคุณภาพการ retrieval บนเอกสารตัวอย่าง TF-IDF ควรให้ผลดีกว่า เพราะให้น้ำหนักคำที่พบไม่บ่อยสูงกว่า

2. ทดลองขนาด chunk: ลองที่ 50, 100, 200 และ 500 คำ บนชุดเอกสารเดิม สำหรับแต่ละขนาด ให้รันคำถามเดิม 5 ข้อ แล้วนับว่ามีกี่ข้อที่ได้ chunk ที่เกี่ยวข้องอยู่ใน top-3 หาขนาดที่ให้คุณภาพการ retrieval สูงที่สุด

3. เพิ่ม metadata ให้แต่ละ chunk (ชื่อเอกสารต้นทาง, ตำแหน่งของ chunk) แก้ไข prompt template ให้มีการอ้างอิงแหล่งที่มา เพื่อให้ LLM อ้างอิงแหล่งข้อมูลของตัวเองได้

4. เขียนการประเมินผลอย่างง่าย: กำหนดคู่คำถาม-คำตอบ 10 คู่ แล้วนำแต่ละคำถามไปรันผ่าน RAG pipeline จากนั้นวัดว่ามี chunk ที่ retrieve มาได้กี่เปอร์เซ็นต์ที่มีคำตอบอยู่ในนั้น นี่คือ retrieval recall at k

5. สร้าง RAG pipeline ที่รับรู้บทสนทนา: เก็บประวัติ 3 รอบการสนทนาล่าสุด แล้วใส่ไว้ใน prompt ควบคู่กับ chunk ที่ retrieve มา ทดสอบด้วยคำถามต่อเนื่อง เช่น "แล้ว enterprise ล่ะ?" หลังจากถามเรื่องราคาไปแล้ว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| RAG | "AI ที่อ่านเอกสารของคุณได้" | ดึงเอกสารที่เกี่ยวข้องมาใส่ใน prompt แล้วสร้างคำตอบโดยยึดตามเอกสารเหล่านั้น |
| Embedding | "แปลงข้อความเป็นตัวเลข" | การแทนข้อความด้วย dense vector โดยข้อความที่มีความหมายคล้ายกันจะได้ vector ที่คล้ายกัน |
| Vector database | "search engine ของ AI" | ฐานข้อมูลที่ออกแบบมาเพื่อเก็บ vector และค้นหา nearest neighbor ตามความคล้ายคลึง |
| Chunking | "แบ่งเอกสารเป็นชิ้น" | การแบ่งเอกสารเป็นส่วนย่อย (โดยทั่วไปประมาณ 256-512 token) เพื่อให้แต่ละส่วนถูก embed และ retrieve ได้อย่างอิสระ |
| Cosine similarity | "เวกเตอร์สองตัวคล้ายกันแค่ไหน" | โคไซน์ของมุมระหว่างเวกเตอร์สองตัว; 1 = ทิศทางเดียวกัน, 0 = ตั้งฉากกัน, -1 = ทิศตรงข้ามกัน |
| Top-k retrieval | "เอาตัวที่ดีที่สุด k ตัว" | คืนค่า chunk ที่คล้ายกับ query มากที่สุด k ชิ้นจาก vector store |
| Context window | "LLM มองเห็นข้อความได้เท่าไร" | จำนวน token สูงสุดที่ LLM ประมวลผลได้ในคำขอเดียว chunk ที่ retrieve มาต้องพอดีกับขนาดนี้ |
| Augmented generation | "ตอบโดยใช้บริบทที่ให้มา" | การสร้างคำตอบโดยใช้เอกสารที่ retrieve มาเป็นบริบท แทนที่จะพึ่งความรู้จากการเทรนเพียงอย่างเดียว |
| TF-IDF | "การให้คะแนนความสำคัญของคำ" | Term Frequency คูณ Inverse Document Frequency; ให้น้ำหนักคำตามความโดดเด่นของคำนั้นภายในคอร์ปัส |
| Indexing | "เตรียมเอกสารสำหรับการค้นหา" | กระบวนการออฟไลน์ที่แบ่ง chunk, embed และเก็บเอกสาร เพื่อให้ค้นหาได้ตอนที่มี query |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (2020) -- บทความ RAG ต้นฉบับจาก Facebook AI Research ที่นิยามรูปแบบ retrieve-then-generate อย่างเป็นทางการ
- เอกสาร RAG ของ Anthropic (docs.anthropic.com) -- แนวทางปฏิบัติเกี่ยวกับขนาด chunk, การสร้าง prompt และการประเมินผล
- Pinecone Learning Center, "What is RAG?" -- คำอธิบายเชิงภาพที่ชัดเจนของ RAG pipeline พร้อมข้อพิจารณาในระดับ production
- Sentence-BERT: Reimers & Gurevych (2019) -- บทความเบื้องหลังโมเดล embedding ตระกูล all-MiniLM แสดงวิธีเทรน bi-encoder สำหรับความคล้ายคลึงเชิงความหมาย
- [Karpukhin et al., "Dense Passage Retrieval for Open-Domain Question Answering" (EMNLP 2020)](https://arxiv.org/abs/2004.04906) -- บทความ DPR ที่พิสูจน์ว่า dense bi-encoder retrieval ดีกว่า BM25 ใน open-domain QA และวางรูปแบบให้ retriever ของ RAG สมัยใหม่
- [LlamaIndex High-Level Concepts](https://docs.llamaindex.ai/en/stable/getting_started/concepts.html) -- แนวคิดหลักที่ควรรู้เมื่อสร้าง RAG pipeline: data loader, node parser, index, retriever, response synthesizer
- [LangChain RAG tutorial](https://python.langchain.com/docs/tutorials/rag/) -- ตัวประสาน (orchestrator) อีกแบบหนึ่ง มองการทำงานแบบ retrieve-then-generate เดียวกันในรูปแบบ chain ของ runnable
