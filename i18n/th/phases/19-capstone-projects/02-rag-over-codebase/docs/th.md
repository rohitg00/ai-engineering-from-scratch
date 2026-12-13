# โปรเจกต์ปิดท้ายคอร์ส 02 — RAG บนโค้ดเบส (การค้นหาเชิงความหมายข้าม repo) (Capstone 02 — RAG over Codebase (Cross-Repo Semantic Search))

> ในปี 2026 ทุกองค์กรวิศวกรรมที่จริงจังมีระบบค้นหาโค้ดภายในที่เข้าใจความหมาย ไม่ใช่แค่จับคู่ตัวอักษร เช่น Sourcegraph Amp, codebase answers ของ Cursor, enterprise graph ของ Augment, repomap ของ Aider และ internal MCP ของ Pinterest ทั้งหมดมีโครงสร้างเดียวกัน คือ นำเข้า repo จำนวนมาก parse ด้วย tree-sitter, embed chunk ระดับ function และ class, ค้นหาแบบ hybrid, re-rank แล้วตอบพร้อม citation โปรเจกต์นี้ให้คุณสร้างระบบที่รองรับโค้ด 2M บรรทัดจาก 10 repo และยังทำ incremental re-indexing ได้ทุกครั้งที่มี git push

**Type:** Capstone
**Languages:** Python (ingestion), TypeScript (API + UI, retrieval scaffold)
**Prerequisites:** Phase 5 (NLP foundations), Phase 7 (transformers), Phase 11 (LLM engineering), Phase 13 (tools), Phase 17 (infrastructure)
**เฟสที่ฝึก:** P5 · P7 · P11 · P13 · P17
**Time:** 30 hours

## ปัญหา (Problem)

ภายในปี 2026 coding agent ระดับแนวหน้าทุกตัวมีชั้น codebase retrieval ติดมาด้วย เพราะ context window อย่างเดียวไม่ช่วยแก้คำถามข้าม repo Context 1M token ของ Claude ช่วยได้ แต่ก็ไม่ได้ทำให้ไม่ต้องใช้ ranked retrieval การค้นหาแบบ cosine ตรงๆ บน raw chunk ให้ผลลัพธ์ที่แย่กับโค้ดที่ถูกสร้างขึ้นอัตโนมัติ กับโค้ดที่ซ้ำกันใน monorepo และกับ symbol ที่ถูก import ไม่บ่อยนัก คำตอบในระดับ production คือการค้นหาแบบ hybrid (dense + BM25) บน chunk ที่รู้จัก AST พร้อม re-ranker และมี graph ของการอ้างอิง symbol รองรับอยู่เบื้องหลัง

คุณจะเรียนรู้เรื่องนี้จากการทำ index บน fleet ของ repo จริง ไม่ใช่ repo ตัวอย่างในบทเรียน และวัดผลด้วย MRR@10, citation faithfulness และ incremental freshness ปัญหาที่ทำให้ระบบล้มเหลวเป็นเรื่องโครงสร้างพื้นฐาน ได้แก่ monorepo ขนาด 100k ไฟล์, push ที่แก้ไฟล์ไปครึ่งหนึ่ง และ query ที่ต้องข้าม 4 repo จึงจะตอบได้ถูกต้อง

## แนวคิด (Concept)

pipeline สำหรับนำเข้าข้อมูลที่รู้จัก AST จะ parse แต่ละไฟล์ด้วย tree-sitter, ดึง node ของ function และ class ออกมา แล้วแบ่ง chunk ตามขอบเขตของ node แทนการตัดด้วยหน้าต่าง token คงที่ แต่ละ chunk มีการแทนค่าสามแบบ ได้แก่ dense embedding (Voyage-code-3 หรือ nomic-embed-code), BM25 term แบบ sparse และ summary สั้นๆ เป็นภาษาธรรมชาติ Summary เพิ่มช่องทางการค้นหาที่สามให้ ผู้ใช้ถามว่า "X ถูก authorize อย่างไร" และ summary จะมีคำว่า "authz" แม้โค้ดจริงจะมีแค่ `check_permission`

การค้นหาเป็นแบบ hybrid เมื่อมี query ระบบจะยิงทั้ง dense search และ BM25 search พร้อมกัน รวม top-k เข้าด้วยกัน แล้วส่งผลรวมให้ cross-encoder re-ranker (Cohere rerank-3 หรือ bge-reranker-v2-gemma-2b) ผลลัพธ์ที่ re-rank แล้วจะส่งต่อให้ long-context synthesizer (Claude Sonnet 4.7 พร้อม prompt caching หรือ Llama 3.3 70B ที่ self-host) พร้อมคำสั่งให้อ้างอิงทุก claim ด้วยชื่อไฟล์และช่วงบรรทัด คำตอบที่ไม่มี citation จะถูก post-filter ปฏิเสธ

การทำให้ข้อมูล freshness อยู่เสมอเป็นปัญหาโครงสร้างพื้นฐาน git push จะ trigger การ diff ว่าไฟล์ไหนเปลี่ยน และ symbol ไหนเปลี่ยน มีเพียง chunk ที่ได้รับผลกระทบเท่านั้นที่ต้อง re-embed ขอบ symbol ข้ามไฟล์ที่ได้รับผลกระทบ (import, การเรียก method) ก็ต้องคำนวณใหม่ ทำให้ index คงความสอดคล้องได้โดยไม่ต้องประมวลผล 2M บรรทัดใหม่ทุก commit

## สถาปัตยกรรม (Architecture)

```
git push --> webhook --> ingest worker (LlamaIndex Workflow)
                           |
                           v
             tree-sitter parse + AST chunk
                           |
            +--------------+----------------+
            v              v                v
          dense        BM25 index       summary (LLM)
        (Voyage / bge)  (Tantivy)        (Haiku 4.5)
            |              |                |
            +------> Qdrant / pgvector <----+
                            |
                            v
                      symbol graph (Neo4j / kuzu)
                            |
  query --> LangGraph agent (retrieve -> rerank -> synth)
                            |
                            v
                 Claude Sonnet 4.7 1M context
                            |
                            v
                 answer + file:line citations
```

## สแตก (Stack)

- Parsing: tree-sitter พร้อม grammar ของ 17 ภาษา (Python, TS, Rust, Go, Java, C++ เป็นต้น)
- Dense embeddings: Voyage-code-3 (hosted) หรือ nomic-embed-code-v1.5 (self-host), bge-code-v1 เป็น fallback
- Sparse index: Tantivy (Rust) พร้อม BM25F ที่ให้น้ำหนักตาม field โดยแยกชื่อ symbol กับ body
- Vector DB: Qdrant 1.12 พร้อม hybrid search หรือ pgvector + pgvectorscale สำหรับทีมที่มีไม่เกิน 50M vector
- Chunk summary model: Claude Haiku 4.5 หรือ Gemini 2.5 Flash พร้อม prompt caching
- Re-ranker: Cohere rerank-3 หรือ bge-reranker-v2-gemma-2b self-host
- Orchestration: LlamaIndex Workflows สำหรับ ingestion, LangGraph สำหรับ query agent
- Synthesizer: Claude Sonnet 4.7 (context 1M) พร้อม prompt caching
- Symbol graph: Neo4j (managed) หรือ kuzu (embedded) สำหรับ edge ของ import และการเรียก
- Observability: Langfuse span สำหรับแต่ละขั้นของ retrieval และ synthesis

```figure
ce-hybrid-retrieval
```

## ลงมือสร้าง (Build It)

1. **Ingestion walker** วนดู git history ทุกครั้งที่ push hook ทำงาน เก็บไฟล์ที่เปลี่ยน แล้ว parse แต่ละไฟล์ด้วย tree-sitter ดึง node ของ function และ class พร้อม source span เต็ม ส่งออก chunk record `{repo, path, start_line, end_line, symbol, body}`

2. **Chunk summarizer** จัด chunk เป็น batch เรียก Haiku 4.5 พร้อม prompt caching บน system preamble prompt คือ "Summarize this function in one sentence, naming its public contract and side effects." แล้วเก็บ summary ไว้คู่กับ chunk

3. **Embedding pool** มีสอง queue ทำงานขนานกัน คือ dense (Voyage-code-3 batch 128) และ summary (โมเดลเดียวกัน แต่ใช้กับ string ของ summary) เขียน vector ลง Qdrant พร้อม payload `{repo, path, start_line, end_line, symbol, kind}`

4. **BM25 index** เป็น Tantivy index ที่ให้น้ำหนักตาม field: ชื่อ symbol น้ำหนัก 4, body ของ symbol น้ำหนัก 1, summary น้ำหนัก 2 ทำให้ query แบบ "หา function ชื่อ X" และ "หา function ที่ทำ X" ทำงานได้ทั้งคู่

5. **Symbol graph** สำหรับแต่ละ chunk บันทึก edge ได้แก่ import (ไฟล์นี้ใช้ symbol Y จาก repo Z), call (function นี้เรียก method M ของ class C) และ inheritance เก็บใน kuzu และใช้ตอน query เพื่อขยาย retrieval ข้ามขอบเขตของ repo

6. **Query agent** เป็น LangGraph ที่มีสาม node `retrieve` ยิง dense กับ BM25 พร้อมกัน แล้วตัดรายการซ้ำด้วย (repo, path, symbol) `rerank` รัน cross-encoder บน top-50 และเก็บ top-10 `synth` เรียก Claude Sonnet 4.7 โดยใส่ reranked chunk ไว้ใน context, cache system prompt และบังคับให้มี citation รูปแบบ file:line

7. **Citation enforcement** parse output ของโมเดล claim ใดที่ไม่มี `(repo/path:start-end)` anchor จะถูก flag ให้ถามใหม่หรือถูกตัดทิ้ง แล้วส่งคืนเฉพาะคำตอบที่มี citation ให้ผู้ใช้

8. **Incremental re-index** เมื่อ webhook แต่ละครั้งทำงาน ให้คำนวณ diff ระดับ symbol จะ re-embed เฉพาะ chunk ที่ข้อความเปลี่ยน และคำนวณ symbol edge ใหม่สำหรับ chunk ที่ import เปลี่ยน วัดผล: การ push 50 ไฟล์ต้องถูก re-index ให้เสร็จภายใน 60 วินาทีสำหรับ fleet ขนาด 2M LOC

9. **Eval** ติด label คำถามข้าม repo 100 ข้อพร้อมคำตอบ file:line ที่ถูกต้อง แล้ววัด MRR@10, nDCG@10, citation faithfulness (สัดส่วนของ claim ที่มี anchor ตรวจสอบได้) และ latency แบบ p50/p99

## ลงมือใช้งาน (Use It)

```
$ code-rag ask "how is S3 multipart abort wired into our retry budget?"
[retrieve]  12 chunks dense + 7 chunks bm25, 16 unique after dedup
[rerank]    top-5 kept (cohere rerank-3)
[synth]     claude-sonnet-4.7, cache hit rate 68%, 2.1s
answer:
  Multipart aborts are triggered by `AbortMultipartOnFail` in
  services/uploader/retry.go:122-148, which decrements the per-bucket
  retry budget defined in config/budgets.yaml:34-51 ...
  citations: [services/uploader/retry.go:122-148, config/budgets.yaml:34-51,
              libs/s3client/multipart.ts:44-61]
```

## ส่งมอบ (Ship It)

Deliverable คือ skill `outputs/skill-codebase-rag.md` เมื่อกำหนด corpus ของ repo มา skill นี้ต้องตั้งค่า ingestion pipeline, hybrid index และ query agent ให้พร้อม แล้วคืนคำตอบพร้อม citation สำหรับคำถามข้าม repo ใดๆ เกณฑ์การให้คะแนน:

| น้ำหนัก | เกณฑ์ | วิธีวัด |
|:-:|---|---|
| 25 | คุณภาพของการค้นหา | MRR@10 และ nDCG@10 บนชุดคำถาม held-out 100 ข้อ |
| 20 | Citation faithfulness | สัดส่วน claim ในคำตอบที่มี anchor file:line ตรวจสอบได้ |
| 20 | Latency และ scale | p95 latency ของ query ที่ 10k QPS บนขนาด corpus ที่ index แล้ว |
| 20 | ความถูกต้องของ incremental indexing | เวลาตั้งแต่ git push จนค้นหาได้ สำหรับ commit 50 ไฟล์ |
| 15 | UX และการจัดรูปแบบคำตอบ | citation คลิกได้, snippet preview, ช่องทางถามต่อ |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. เปลี่ยนจาก Voyage-code-3 เป็น nomic-embed-code ที่ self-host วัดส่วนต่างของ MRR@10 รายงานว่าช่องว่างนี้หายไปเมื่อเปิด re-ranking หรือไม่

2. ใส่โค้ดที่สร้างโดย LLM (boilerplate) 20% เข้าไปใน corpus แล้วประเมินใหม่ สังเกตการทำให้ผลค้นหาปนเปื้อน (retrieval poisoning) เพิ่มflag "generated" ใน payload แล้วลดน้ำหนักผลลัพธ์เหล่านั้น

3. เปรียบเทียบประสิทธิภาพของ Qdrant hybrid search กับ pgvector + pgvectorscale ที่ขนาด corpus ของคุณ รายงาน p99 ที่ batch size 1

4. เพิ่มการตรวจ drift แบบ sampling: ทุกสัปดาห์ให้รัน eval 100 ข้อซ้ำ แจ้งเตือนเมื่อ MRR@10 ลดลงเกิน 5%

5. ขยายไปสู่การ resolve symbol ข้ามภาษา: ฟังก์ชัน Python ที่เรียก Go service ผ่าน gRPC ใช้ symbol graph เพื่อเชื่อมสองส่วนนี้เข้าด้วยกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| AST-aware chunking | "Function-level splits" | การตัดโค้ดตามขอบเขตของ node ใน tree-sitter แทนการตัดด้วยหน้าต่าง token คงที่ |
| Hybrid search | "Dense + sparse" | รัน BM25 และ vector search พร้อมกัน รวม top-k แล้ว rerank |
| Cross-encoder rerank | "Second-stage rank" | โมเดลที่ให้คะแนนคู่ (query, candidate) พร้อมกัน แม่นยำกว่า cosine |
| Prompt caching | "Cached system prompt" | ฟีเจอร์ของ Claude / OpenAI ในปี 2026 ที่ลดราคา prefix token ที่ซ้ำกันได้สูงสุด 90% |
| Symbol graph | "Code graph" | edge ของ import, การเรียก และ inheritance ข้ามไฟล์และข้าม repo |
| Citation faithfulness | "Grounded answer rate" | สัดส่วนของ claim ที่ผู้ใช้ตรวจสอบได้ด้วยการคลิก anchor แล้วอ่านช่วงที่อ้างถึง |
| Incremental re-index | "Push-to-search time" | เวลาจริงตั้งแต่ git push จนถึงตอนที่ symbol ที่เปลี่ยนค้นหาได้ |

## อ่านเพิ่มเติม (Further Reading)

- [Sourcegraph Amp](https://ampcode.com) — ระบบ code intelligence ข้าม repo ระดับ production
- [Sourcegraph Cody RAG architecture](https://sourcegraph.com/blog/how-cody-understands-your-codebase) — เอกสารอ้างอิงเชิงลึกสำหรับโปรเจกต์นี้
- [Aider repo-map](https://aider.chat/docs/repomap.html) — มุมมอง repo แบบจัดอันดับด้วย tree-sitter
- [Augment Code enterprise graph](https://www.augmentcode.com) — RAG บน symbol graph เชิงพาณิชย์
- [Qdrant hybrid search docs](https://qdrant.tech/documentation/concepts/hybrid-queries/) — implementation อ้างอิง
- [Voyage AI code embeddings](https://docs.voyageai.com/docs/embeddings) — รายละเอียดของ Voyage-code-3
- [Cohere rerank-3](https://docs.cohere.com/reference/rerank) — อ้างอิง cross-encoder
- [Pinterest MCP internal search](https://medium.com/pinterest-engineering) — อ้างอิงแพลตฟอร์มภายใน
