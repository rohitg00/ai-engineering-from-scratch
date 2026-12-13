# การแคช, Rate Limiting และการปรับต้นทุนให้เหมาะสม (Caching, Rate Limiting & Cost Optimization)

> สตาร์ทอัป AI ส่วนใหญ่ไม่ได้ล้มเพราะโมเดลไม่ดี แต่ล้มเพราะ unit economics ที่แย่ การเรียก GPT-4o หนึ่งครั้งมีต้นทุนเพียงเสี้ยวของเซนต์ แต่ผู้ใช้หนึ่งหมื่นคนที่เรียกวันละสิบครั้งก็มีต้นทุนเฉพาะ input token ถึง $250 ต่อวัน ก่อนที่คุณจะเก็บเงินได้แม้แต่ดอลลาร์เดียว บริษัทที่อยู่รอดคือบริษัทที่มองการเรียก API ทุกครั้งเป็นธุรกรรมทางการเงิน ไม่ใช่แค่การเรียกฟังก์ชัน

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 Lesson 09 (Function Calling)
**Time:** ~45 minutes
**ที่เกี่ยวข้อง:** Phase 11 · 15 (Prompt Caching) — บทเรียนนี้ครอบคลุมการแคชในระดับแอปพลิเคชัน (semantic cache, exact hash cache, model routing) ส่วนบทที่ 15 ครอบคลุม prompt caching ในระดับ provider (Anthropic cache_control, OpenAI automatic, Gemini CachedContent) ใช้ทั้งสองแบบร่วมกันเพื่อลดต้นทุนได้ 50-95%

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน semantic caching ที่ตอบ query ที่ซ้ำหรือคล้ายกันจากแคช แทนการเรียก API ใหม่
- คำนวณต้นทุนต่อ request ข้าม provider และเขียน rate limiting ที่คำนึงถึง token พร้อมการแจ้งเตือนงบประมาณ
- สร้างเลเยอร์ปรับต้นทุนให้เหมาะสมที่ประกอบด้วย prompt compression, model routing (โมเดลแพงกับโมเดลถูก) และ response caching
- ออกแบบกลยุทธ์การแคชแบบหลายชั้นโดยใช้ exact match, semantic similarity และ prefix caching สำหรับ query แต่ละประเภท

## ปัญหา (The Problem)

คุณสร้าง RAG chatbot ขึ้นมา มันทำงานได้ดีมาก ผู้ใช้ชอบ

แล้วใบแจ้งหนี้ก็มาถึง

GPT-5 มีราคา $1.25 per million input tokens and $10 ต่อ output หนึ่งล้าน token Claude Opus 4.7 มีราคา $5 input / $25 สำหรับ output Gemini 3.1 Pro มีราคา $2 input / $12 สำหรับ output (prompt ยาวไม่เกิน 200K token) GPT-5-mini มีราคา $0.25/$2 ส่วน GPT-4o ซึ่งเป็นโมเดลในการคำนวณด้านล่าง มีราคา $2.50/$10 ราคาเหล่านี้เป็นเพียงตัวอย่าง โปรดตรวจสอบหน้าราคาล่าสุดของ provider เสมอ

นี่คือการคำนวณที่ทำให้สตาร์ทอัปล้ม:

- ผู้ใช้งานรายวัน 10,000 คน
- 10 query ต่อผู้ใช้ต่อวัน
- 1,000 input token ต่อ query (system prompt + context + ข้อความของผู้ใช้)
- 500 output token ต่อหนึ่งคำตอบ

**ต้นทุน input รายวัน:** 10,000 x 10 x 1,000 / 1,000,000 x $2.50 = **$250/day**
**ต้นทุน output รายวัน:** 10,000 x 10 x 500 / 1,000,000 x $10.00 = **$500/day**
**ยอดรวมรายเดือน:** **$22,500/month**

นั่นคือแค่ LLM ยังไม่รวม embedding, การโฮสต์ vector database และโครงสร้างพื้นฐาน รวมแล้วคุณจะต้องจ่าย $30,000/month สำหรับ chatbot ตัวเดียว

ส่วนที่แย่คือ query 40-60% เกือบซ้ำกัน ผู้ใช้ถามคำถามเดิมด้วยถ้อยคำต่างกันเล็กน้อย system prompt ซึ่งเหมือนกันทุก request ถูกคิดเงินทุกครั้ง เอกสาร context ที่ RAG ดึงมาก็ซ้ำกันระหว่างผู้ใช้ที่ถามหัวข้อเดียวกัน

คุณกำลังจ่ายเต็มราคาให้กับการคำนวณที่ซ้ำซ้อน

## แนวคิด (The Concept)

### โครงสร้างต้นทุนของการเรียก LLM

การเรียก API ทุกครั้งมีองค์ประกอบต้นทุนห้าส่วน

```mermaid
graph LR
    A[User Query] --> B[System Prompt<br/>500-2000 tokens]
    A --> C[Retrieved Context<br/>500-4000 tokens]
    A --> D[User Message<br/>50-500 tokens]
    B --> E[Input Cost<br/>$2.50/1M tokens]
    C --> E
    D --> E
    E --> F[Model Processing]
    F --> G[Output Cost<br/>$10.00/1M tokens]
```

system prompt คือตัวทำลายเงียบ system prompt ขนาด 1,500 token ที่ส่งไปกับทุก request มีต้นทุน $3.75 per million requests just for that prefix. At 100K requests per day, that is $375/day -- $11,250/month -- สำหรับข้อความที่ไม่เคยเปลี่ยนเลย

### Provider Caching: ส่วนลดที่มีมาให้

ในปี 2026 ผู้ให้บริการรายใหญ่ทั้งสามรายมี prompt caching ฝั่ง provider แต่กลไกต่างกัน ดู Phase 11 · 15 สำหรับรายละเอียดเชิงลึก

| Provider | กลไก | ส่วนลด | ขั้นต่ำ | ระยะเวลาแคช |
|----------|-----------|----------|---------|----------------|
| Anthropic | ตัวมาร์ก cache_control แบบระบุชัดเจน | 90% เมื่อ cache hit (จ่ายเพิ่ม 25% ตอนเขียน) | 1,024 token (Sonnet/Opus), 2,048 (Haiku) | ค่าเริ่มต้น 5 นาที; ขยายได้ถึง 1 ชั่วโมง (ค่าเขียนแพงขึ้น 2 เท่า) |
| OpenAI | จับคู่ prefix อัตโนมัติ | 50% เมื่อ cache hit | 1,024 token | เท่าที่ทำได้ นานสุด 1 ชั่วโมง |
| Google Gemini | CachedContent API แบบระบุชัดเจน | ลดลงประมาณ 75% (บวกค่าจัดเก็บ) | 4,096 (Flash) / 32,768 (Pro) | TTL ที่ผู้ใช้กำหนดได้ |

**แนวทางของ Anthropic** ต้องระบุชัดเจน คุณมาร์กส่วนต่างๆ ของ prompt ด้วย `cache_control: {"type": "ephemeral"}` request แรกจ่ายค่าเขียนเพิ่ม 25% request ถัดไปที่มี prefix เดียวกันได้ส่วนลด 90% system prompt ขนาด 2,000 token ที่มีต้นทุน $0.005 normally costs $0.000625 เมื่อ cache hit ตลอด 100K request จะประหยัดได้ $437.50/day

**แนวทางของ OpenAI** เป็นแบบอัตโนมัติ prompt prefix ใดก็ตามที่ตรงกับ request ก่อนหน้าจะได้ส่วนลด 50% ไม่ต้องใส่ตัวมาร์ก ข้อแลกเปลี่ยนคือส่วนลดน้อยกว่าและควบคุมได้น้อยกว่า แต่ไม่ต้องเขียนอะไรเพิ่มเลย

### Semantic Caching: เลเยอร์ที่คุณสร้างเอง

Provider caching ใช้ได้เฉพาะ prefix ที่เหมือนกันทุกตัวอักษร Semantic caching จัดการกับกรณีที่ยากกว่า คือ query ที่ต่างกันแต่มีความหมายเดียวกัน

"What is the return policy?" กับ "How do I return an item?" เป็นสตริงที่ต่างกันแต่มีเจตนาเดียวกัน semantic cache จะทำ embedding ของทั้งสอง query คำนวณ cosine similarity และคืนคำตอบที่แคชไว้ หาก similarity เกิน threshold (โดยทั่วไป 0.92-0.95)

```mermaid
flowchart TD
    A[User Query] --> B[Embed Query]
    B --> C{Similar query<br/>in cache?}
    C -->|sim > 0.95| D[Return Cached Response]
    C -->|sim < 0.95| E[Call LLM API]
    E --> F[Cache Response<br/>with Embedding]
    F --> G[Return Response]
    D --> G
```

ต้นทุน embedding แทบไม่มีนัยสำคัญ text-embedding-3-small ของ OpenAI ราคา $0.02 ต่อหนึ่งล้าน token การตรวจสอบแคชมีต้นทุนแทบเป็นศูนย์เมื่อเทียบกับการเรียก LLM เต็มรูปแบบ

### Exact Caching: Hash แล้วจับคู่

สำหรับการเรียกที่ให้ผลแน่นอน (temperature=0, โมเดลเดียวกัน, prompt เดียวกัน) exact caching ง่ายและเร็วกว่า ทำ hash ของ prompt ทั้งหมด ตรวจสอบแคช และคืนค่าหากพบ

วิธีนี้ใช้ได้ดีมากกับ:
- system prompt + context คงที่ + query ของผู้ใช้ที่เหมือนกัน
- function calling ที่มี tool definition เหมือนกัน
- การประมวลผลแบบ batch ที่เอกสารเดียวกันถูกประมวลผลหลายครั้ง

### Rate Limiting: ปกป้องงบประมาณของคุณ

Rate limiting ไม่ได้มีไว้เพื่อความเป็นธรรมเท่านั้น แต่เพื่อความอยู่รอด

**อัลกอริทึม token bucket:** ผู้ใช้แต่ละคนมี bucket ที่มี token N ตัว ซึ่งเติมกลับด้วยอัตรา R ต่อวินาที request หนึ่งครั้งใช้ token จาก bucket หาก bucket ว่าง request จะถูกปฏิเสธ วิธีนี้อนุญาตให้ใช้แบบ burst (ใช้ bucket เต็มทีเดียว) ขณะที่ยังบังคับอัตราเฉลี่ยได้

**โควตาต่อผู้ใช้:** กำหนดขีดจำกัด token รายวัน/รายเดือนตามระดับของผู้ใช้

| ระดับ | ขีดจำกัด token รายวัน | Request สูงสุด/นาที | โมเดลที่เข้าถึงได้ |
|------|------------------|------------------|-------------|
| Free | 50,000 | 10 | เฉพาะ GPT-4o-mini |
| Pro | 500,000 | 60 | GPT-4o, Claude Sonnet |
| Enterprise | 5,000,000 | 300 | ทุกโมเดล |

### Model Routing: ใช้โมเดลที่เหมาะกับงาน

ไม่ใช่ทุก query ที่ต้องใช้ GPT-4o

"What time does the store close?" ไม่ต้องใช้ $10/M-output model. GPT-4o-mini at $0.60/M output ก็จัดการได้อย่างสมบูรณ์ Claude Haiku ที่ $1.25/M output ก็จัดการได้ classifier แบบง่ายจะส่ง query ง่ายไปยังโมเดลราคาถูก และส่ง query ซับซ้อนไปยังโมเดลราคาแพง

```mermaid
flowchart TD
    A[User Query] --> B[Complexity Classifier]
    B -->|Simple: lookup, FAQ| C[GPT-4o-mini<br/>$0.15/$0.60 per 1M]
    B -->|Medium: analysis, summary| D[Claude Sonnet<br/>$3.00/$15.00 per 1M]
    B -->|Complex: reasoning, code| E[GPT-4o / Claude Opus<br/>$2.50/$10.00+]
```

router ที่ปรับจูนมาอย่างดีช่วยประหยัดต้นทุนโมเดลได้ 40-70% ด้วยตัวมันเอง

### การติดตามต้นทุน: รู้ว่าเงินไปไหน

คุณปรับปรุงสิ่งที่ไม่ได้วัดไม่ได้ บันทึกการเรียก API ทุกครั้งพร้อมข้อมูลต่อไปนี้:

- Timestamp
- ชื่อโมเดล
- Input token
- Output token
- Latency (ms)
- ต้นทุนที่คำนวณได้ ($)
- User ID
- Cache hit/miss
- หมวดหมู่ของ request

ข้อมูลนี้บอกว่าฟีเจอร์ใดมีต้นทุนสูง ผู้ใช้คนใดใช้หนัก และการแคชให้ผลมากที่สุดตรงไหน

### Batching: ส่วนลดสำหรับปริมาณมาก

Batch API ของ OpenAI ประมวลผล request แบบ asynchronous โดยลดราคา 50% คุณส่ง batch ได้สูงสุด 50,000 request และผลลัพธ์จะกลับมาภายใน 24 ชั่วโมง

ใช้ batching สำหรับ:
- การประมวลผลเอกสารตอนกลางคืน
- การจัดหมวดหมู่จำนวนมาก
- การรัน evaluation
- pipeline เสริมข้อมูล

ไม่ใช้กับ: query แบบ real-time ที่ผู้ใช้รออยู่ (latency สำคัญ)

### การแจ้งเตือนงบประมาณและ Circuit Breaker

circuit breaker จะหยุดการใช้จ่ายเมื่อถึงขีดจำกัด หากไม่มี บั๊กหรือการใช้งานในทางที่ผิดอาจเผางบรายเดือนของคุณหมดได้ในไม่กี่ชั่วโมง

ตั้ง threshold สามระดับ:
1. **เตือน** (70% ของงบ): ส่งการแจ้งเตือน
2. **ชะลอ** (85% ของงบ): สลับไปใช้เฉพาะโมเดลที่ถูกกว่า
3. **หยุด** (95% ของงบ): ปฏิเสธ request ใหม่ และคืนเฉพาะคำตอบจากแคช

### สแตกการปรับต้นทุนให้เหมาะสม

ใช้เทคนิคเหล่านี้ตามลำดับ แต่ละเลเยอร์ส่งผลทบกับเลเยอร์ก่อนหน้า

| เลเยอร์ | เทคนิค | การประหยัดโดยทั่วไป | ความยากในการเขียน |
|-------|-----------|----------------|----------------------|
| 1 | Provider prompt caching | 30-50% | ต่ำ (เพิ่มตัวมาร์กแคช) |
| 2 | Exact caching | 10-20% | ต่ำ (hash + dict) |
| 3 | Semantic caching | 15-30% | ปานกลาง (embedding + similarity) |
| 4 | Model routing | 40-70% | ปานกลาง (classifier) |
| 5 | Rate limiting | ปกป้องงบประมาณ | ต่ำ (token bucket) |
| 6 | Prompt compression | 10-30% | ปานกลาง (เขียน prompt ใหม่) |
| 7 | Batching | 50% สำหรับงานที่เข้าเกณฑ์ | ต่ำ (batch API) |

แอป RAG ที่ใช้เลเยอร์ 1-5 มักลดต้นทุนจาก $22,500/month to $4,000-6,000/month ได้ นั่นคือความแตกต่างระหว่างการเผา runway กับการสร้างธุรกิจ

### การประหยัดจริง: ก่อนและหลัง

นี่คือตัวเลขจริงของ RAG chatbot ที่รองรับ 10,000 DAU

| ตัวชี้วัด | ก่อนปรับปรุง | หลังปรับปรุง | ประหยัดได้ |
|--------|--------------------|--------------------|---------|
| ต้นทุน LLM รายเดือน | $22,500 | $5,200 | 77% |
| ต้นทุนเฉลี่ยต่อ query | $0.0075 | $0.0017 | 77% |
| Cache hit rate | 0% | 52% | -- |
| Query ที่ส่งไป mini | 0% | 65% | -- |
| Latency P95 | 2,800ms | 900ms (cache hit: 50ms) | 68% |
| ต้นทุน embedding รายเดือน | $0 | $180 | (ต้นทุนใหม่) |
| ต้นทุนรวมรายเดือน | $22,500 | $5,380 | 76% |

ต้นทุน embedding สำหรับ semantic caching ($180/month) คุ้มทุนภายในชั่วโมงแรกของ cache hit

```figure
semantic-cache
```
## สร้างระบบ (Build It)

### ขั้นที่ 1: เครื่องคำนวณต้นทุน

สร้างเครื่องคำนวณต้นทุน token ที่รู้ราคาปัจจุบันของโมเดลหลัก

```python
import hashlib
import time
import json
import math
from dataclasses import dataclass, field


MODEL_PRICING = {
    "gpt-4o": {"input": 2.50, "output": 10.00, "cached_input": 1.25},
    "gpt-4o-mini": {"input": 0.15, "output": 0.60, "cached_input": 0.075},
    "gpt-4.1": {"input": 2.00, "output": 8.00, "cached_input": 0.50},
    "gpt-4.1-mini": {"input": 0.40, "output": 1.60, "cached_input": 0.10},
    "gpt-4.1-nano": {"input": 0.10, "output": 0.40, "cached_input": 0.025},
    "o3": {"input": 2.00, "output": 8.00, "cached_input": 0.50},
    "o3-mini": {"input": 1.10, "output": 4.40, "cached_input": 0.55},
    "o4-mini": {"input": 1.10, "output": 4.40, "cached_input": 0.275},
    "claude-opus-4": {"input": 15.00, "output": 75.00, "cached_input": 1.50},
    "claude-sonnet-4": {"input": 3.00, "output": 15.00, "cached_input": 0.30},
    "claude-haiku-3.5": {"input": 0.80, "output": 4.00, "cached_input": 0.08},
    "gemini-2.5-pro": {"input": 1.25, "output": 10.00, "cached_input": 0.3125},
    "gemini-2.5-flash": {"input": 0.15, "output": 0.60, "cached_input": 0.0375},
}


def calculate_cost(model, input_tokens, output_tokens, cached_input_tokens=0):
    if model not in MODEL_PRICING:
        return {"error": f"Unknown model: {model}"}
    pricing = MODEL_PRICING[model]
    non_cached = input_tokens - cached_input_tokens
    input_cost = (non_cached / 1_000_000) * pricing["input"]
    cached_cost = (cached_input_tokens / 1_000_000) * pricing["cached_input"]
    output_cost = (output_tokens / 1_000_000) * pricing["output"]
    total = input_cost + cached_cost + output_cost
    return {
        "model": model,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "cached_input_tokens": cached_input_tokens,
        "input_cost": round(input_cost, 6),
        "cached_input_cost": round(cached_cost, 6),
        "output_cost": round(output_cost, 6),
        "total_cost": round(total, 6),
    }
```

### ขั้นที่ 2: Exact Cache

แฮช prompt ทั้งหมดแล้วส่งคำตอบจาก cache กลับมาสำหรับคำขอที่เหมือนกันทุกประการ

```python
class ExactCache:
    def __init__(self, max_size=1000, ttl_seconds=3600):
        self.cache = {}
        self.max_size = max_size
        self.ttl = ttl_seconds
        self.hits = 0
        self.misses = 0

    def _hash(self, model, messages, temperature):
        key_data = json.dumps({"model": model, "messages": messages, "temperature": temperature}, sort_keys=True)
        return hashlib.sha256(key_data.encode()).hexdigest()

    def get(self, model, messages, temperature=0.0):
        if temperature > 0:
            self.misses += 1
            return None
        key = self._hash(model, messages, temperature)
        if key in self.cache:
            entry = self.cache[key]
            if time.time() - entry["timestamp"] < self.ttl:
                self.hits += 1
                entry["access_count"] += 1
                return entry["response"]
            del self.cache[key]
        self.misses += 1
        return None

    def put(self, model, messages, temperature, response):
        if temperature > 0:
            return
        if len(self.cache) >= self.max_size:
            oldest_key = min(self.cache, key=lambda k: self.cache[k]["timestamp"])
            del self.cache[oldest_key]
        key = self._hash(model, messages, temperature)
        self.cache[key] = {
            "response": response,
            "timestamp": time.time(),
            "access_count": 1,
        }

    def stats(self):
        total = self.hits + self.misses
        return {
            "hits": self.hits,
            "misses": self.misses,
            "hit_rate": round(self.hits / total, 4) if total > 0 else 0,
            "cache_size": len(self.cache),
        }
```

### ขั้นที่ 3: Semantic Cache

แปลง query เป็น embedding แล้วส่งคำตอบจาก cache กลับมาเมื่อความคล้ายกันเกินค่าเกณฑ์ที่กำหนด

```python
def simple_embed(text):
    words = text.lower().split()
    vocab = {}
    for w in words:
        vocab[w] = vocab.get(w, 0) + 1
    norm = math.sqrt(sum(v * v for v in vocab.values()))
    if norm == 0:
        return {}
    return {k: v / norm for k, v in vocab.items()}


def cosine_similarity(a, b):
    if not a or not b:
        return 0.0
    all_keys = set(a) | set(b)
    dot = sum(a.get(k, 0) * b.get(k, 0) for k in all_keys)
    return dot


class SemanticCache:
    def __init__(self, similarity_threshold=0.85, max_size=500, ttl_seconds=3600):
        self.entries = []
        self.threshold = similarity_threshold
        self.max_size = max_size
        self.ttl = ttl_seconds
        self.hits = 0
        self.misses = 0

    def get(self, query):
        query_embedding = simple_embed(query)
        now = time.time()
        best_match = None
        best_sim = 0.0
        for entry in self.entries:
            if now - entry["timestamp"] > self.ttl:
                continue
            sim = cosine_similarity(query_embedding, entry["embedding"])
            if sim > best_sim:
                best_sim = sim
                best_match = entry
        if best_match and best_sim >= self.threshold:
            self.hits += 1
            best_match["access_count"] += 1
            return {"response": best_match["response"], "similarity": round(best_sim, 4), "original_query": best_match["query"]}
        self.misses += 1
        return None

    def put(self, query, response):
        if len(self.entries) >= self.max_size:
            self.entries.sort(key=lambda e: e["timestamp"])
            self.entries.pop(0)
        self.entries.append({
            "query": query,
            "embedding": simple_embed(query),
            "response": response,
            "timestamp": time.time(),
            "access_count": 1,
        })

    def stats(self):
        total = self.hits + self.misses
        return {
            "hits": self.hits,
            "misses": self.misses,
            "hit_rate": round(self.hits / total, 4) if total > 0 else 0,
            "cache_size": len(self.entries),
        }
```

### ขั้นที่ 4: Rate Limiter

Rate limiter แบบ token bucket พร้อมโควตาแยกตามผู้ใช้

```python
class TokenBucketRateLimiter:
    def __init__(self):
        self.buckets = {}
        self.tiers = {
            "free": {"capacity": 50_000, "refill_rate": 500, "max_requests_per_min": 10},
            "pro": {"capacity": 500_000, "refill_rate": 5_000, "max_requests_per_min": 60},
            "enterprise": {"capacity": 5_000_000, "refill_rate": 50_000, "max_requests_per_min": 300},
        }

    def _get_bucket(self, user_id, tier="free"):
        if user_id not in self.buckets:
            tier_config = self.tiers.get(tier, self.tiers["free"])
            self.buckets[user_id] = {
                "tokens": tier_config["capacity"],
                "capacity": tier_config["capacity"],
                "refill_rate": tier_config["refill_rate"],
                "last_refill": time.time(),
                "request_timestamps": [],
                "max_rpm": tier_config["max_requests_per_min"],
                "tier": tier,
                "total_tokens_used": 0,
            }
        return self.buckets[user_id]

    def _refill(self, bucket):
        now = time.time()
        elapsed = now - bucket["last_refill"]
        refill = int(elapsed * bucket["refill_rate"])
        if refill > 0:
            bucket["tokens"] = min(bucket["capacity"], bucket["tokens"] + refill)
            bucket["last_refill"] = now

    def check(self, user_id, tokens_needed, tier="free"):
        bucket = self._get_bucket(user_id, tier)
        self._refill(bucket)
        now = time.time()
        bucket["request_timestamps"] = [t for t in bucket["request_timestamps"] if now - t < 60]
        if len(bucket["request_timestamps"]) >= bucket["max_rpm"]:
            return {"allowed": False, "reason": "rate_limit", "retry_after_seconds": 60 - (now - bucket["request_timestamps"][0])}
        if bucket["tokens"] < tokens_needed:
            deficit = tokens_needed - bucket["tokens"]
            wait = deficit / bucket["refill_rate"]
            return {"allowed": False, "reason": "token_limit", "tokens_available": bucket["tokens"], "retry_after_seconds": round(wait, 1)}
        return {"allowed": True, "tokens_available": bucket["tokens"]}

    def consume(self, user_id, tokens_used, tier="free"):
        bucket = self._get_bucket(user_id, tier)
        bucket["tokens"] -= tokens_used
        bucket["request_timestamps"].append(time.time())
        bucket["total_tokens_used"] += tokens_used

    def get_usage(self, user_id):
        if user_id not in self.buckets:
            return {"error": "User not found"}
        b = self.buckets[user_id]
        return {
            "user_id": user_id,
            "tier": b["tier"],
            "tokens_remaining": b["tokens"],
            "capacity": b["capacity"],
            "total_tokens_used": b["total_tokens_used"],
            "utilization": round(b["total_tokens_used"] / b["capacity"], 4) if b["capacity"] else 0,
        }
```

### ขั้นที่ 5: ตัวติดตามต้นทุน

บันทึกทุกการเรียกและคำนวณยอดสะสมแบบต่อเนื่อง

```python
class CostTracker:
    def __init__(self, monthly_budget=1000.0):
        self.logs = []
        self.monthly_budget = monthly_budget
        self.alerts = []

    def log_call(self, model, input_tokens, output_tokens, cached_input_tokens=0, latency_ms=0, user_id="anonymous", cache_status="miss"):
        cost = calculate_cost(model, input_tokens, output_tokens, cached_input_tokens)
        entry = {
            "timestamp": time.time(),
            "model": model,
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "cached_input_tokens": cached_input_tokens,
            "latency_ms": latency_ms,
            "cost": cost["total_cost"],
            "user_id": user_id,
            "cache_status": cache_status,
        }
        self.logs.append(entry)
        self._check_budget()
        return entry

    def _check_budget(self):
        total = self.total_cost()
        pct = total / self.monthly_budget if self.monthly_budget > 0 else 0
        if pct >= 0.95 and not any(a["level"] == "stop" for a in self.alerts):
            self.alerts.append({"level": "stop", "message": f"Budget 95% consumed: ${total:.2f}/${self.monthly_budget:.2f}", "timestamp": time.time()})
        elif pct >= 0.85 and not any(a["level"] == "throttle" for a in self.alerts):
            self.alerts.append({"level": "throttle", "message": f"Budget 85% consumed: ${total:.2f}/${self.monthly_budget:.2f}", "timestamp": time.time()})
        elif pct >= 0.70 and not any(a["level"] == "warning" for a in self.alerts):
            self.alerts.append({"level": "warning", "message": f"Budget 70% consumed: ${total:.2f}/${self.monthly_budget:.2f}", "timestamp": time.time()})

    def total_cost(self):
        return round(sum(e["cost"] for e in self.logs), 6)

    def cost_by_model(self):
        by_model = {}
        for e in self.logs:
            m = e["model"]
            if m not in by_model:
                by_model[m] = {"calls": 0, "cost": 0, "input_tokens": 0, "output_tokens": 0}
            by_model[m]["calls"] += 1
            by_model[m]["cost"] = round(by_model[m]["cost"] + e["cost"], 6)
            by_model[m]["input_tokens"] += e["input_tokens"]
            by_model[m]["output_tokens"] += e["output_tokens"]
        return by_model

    def cache_savings(self):
        cache_hits = [e for e in self.logs if e["cache_status"] == "hit"]
        if not cache_hits:
            return {"saved": 0, "cache_hits": 0}
        saved = 0
        for e in cache_hits:
            full_cost = calculate_cost(e["model"], e["input_tokens"], e["output_tokens"])
            saved += full_cost["total_cost"]
        return {"saved": round(saved, 4), "cache_hits": len(cache_hits)}

    def summary(self):
        if not self.logs:
            return {"total_calls": 0, "total_cost": 0}
        total_latency = sum(e["latency_ms"] for e in self.logs)
        cache_hits = sum(1 for e in self.logs if e["cache_status"] == "hit")
        return {
            "total_calls": len(self.logs),
            "total_cost": self.total_cost(),
            "avg_cost_per_call": round(self.total_cost() / len(self.logs), 6),
            "avg_latency_ms": round(total_latency / len(self.logs), 1),
            "cache_hit_rate": round(cache_hits / len(self.logs), 4),
            "cost_by_model": self.cost_by_model(),
            "cache_savings": self.cache_savings(),
            "budget_remaining": round(self.monthly_budget - self.total_cost(), 2),
            "budget_utilization": round(self.total_cost() / self.monthly_budget, 4) if self.monthly_budget > 0 else 0,
            "alerts": self.alerts,
        }
```

### ขั้นที่ 6: Model Router

ส่ง query ไปยังโมเดลที่ถูกที่สุดซึ่งสามารถจัดการได้

```python
SIMPLE_KEYWORDS = ["what time", "hours", "address", "phone", "price", "return policy", "hello", "hi", "thanks", "yes", "no"]
COMPLEX_KEYWORDS = ["analyze", "compare", "explain why", "write code", "debug", "architect", "design", "trade-off", "evaluate"]


def classify_complexity(query):
    q = query.lower()
    if len(q.split()) <= 5 or any(kw in q for kw in SIMPLE_KEYWORDS):
        return "simple"
    if any(kw in q for kw in COMPLEX_KEYWORDS):
        return "complex"
    return "medium"


def route_model(query, tier="pro"):
    complexity = classify_complexity(query)
    routing_table = {
        "simple": {"free": "gpt-4.1-nano", "pro": "gpt-4o-mini", "enterprise": "gpt-4o-mini"},
        "medium": {"free": "gpt-4o-mini", "pro": "claude-sonnet-4", "enterprise": "claude-sonnet-4"},
        "complex": {"free": "gpt-4o-mini", "pro": "gpt-4o", "enterprise": "claude-opus-4"},
    }
    model = routing_table[complexity].get(tier, "gpt-4o-mini")
    return {"query": query, "complexity": complexity, "model": model, "tier": tier}
```

### ขั้นที่ 7: รันเดโม

```python
def simulate_llm_call(model, query):
    input_tokens = len(query.split()) * 4 + 500
    output_tokens = 150 + (len(query.split()) * 2)
    latency = 200 + (output_tokens * 2)
    return {
        "model": model,
        "response": f"[Simulated {model} response to: {query[:50]}...]",
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "latency_ms": latency,
    }


def run_demo():
    print("=" * 60)
    print("  Caching, Rate Limiting & Cost Optimization Demo")
    print("=" * 60)

    print("\n--- Model Pricing ---")
    for model, pricing in list(MODEL_PRICING.items())[:6]:
        cost_1k = calculate_cost(model, 1000, 500)
        print(f"  {model}: ${cost_1k['total_cost']:.6f} per 1K in + 500 out")

    print("\n--- Cost Comparison: 100K Requests ---")
    for model in ["gpt-4o", "gpt-4o-mini", "claude-sonnet-4", "claude-haiku-3.5"]:
        cost = calculate_cost(model, 1000 * 100_000, 500 * 100_000)
        print(f"  {model}: ${cost['total_cost']:.2f}")

    print("\n--- Anthropic Cache Savings ---")
    no_cache = calculate_cost("claude-sonnet-4", 2000, 500, 0)
    with_cache = calculate_cost("claude-sonnet-4", 2000, 500, 1500)
    saving = no_cache["total_cost"] - with_cache["total_cost"]
    print(f"  Without cache: ${no_cache['total_cost']:.6f}")
    print(f"  With 1500 cached tokens: ${with_cache['total_cost']:.6f}")
    print(f"  Savings per call: ${saving:.6f} ({saving/no_cache['total_cost']*100:.1f}%)")

    exact_cache = ExactCache(max_size=100, ttl_seconds=300)
    semantic_cache = SemanticCache(similarity_threshold=0.75, max_size=100)
    rate_limiter = TokenBucketRateLimiter()
    tracker = CostTracker(monthly_budget=100.0)

    print("\n--- Exact Cache ---")
    messages_1 = [{"role": "user", "content": "What is the return policy?"}]
    result = exact_cache.get("gpt-4o-mini", messages_1, 0.0)
    print(f"  First lookup: {'HIT' if result else 'MISS'}")
    exact_cache.put("gpt-4o-mini", messages_1, 0.0, "You can return items within 30 days.")
    result = exact_cache.get("gpt-4o-mini", messages_1, 0.0)
    print(f"  Second lookup: {'HIT' if result else 'MISS'} -> {result}")
    result = exact_cache.get("gpt-4o-mini", messages_1, 0.7)
    print(f"  With temp=0.7: {'HIT' if result else 'MISS (non-deterministic, skip cache)'}")
    print(f"  Stats: {exact_cache.stats()}")

    print("\n--- Semantic Cache ---")
    test_queries = [
        ("What is the return policy?", "Items can be returned within 30 days with receipt."),
        ("How do I return an item?", None),
        ("What are your store hours?", "We are open 9am-9pm Monday through Saturday."),
        ("When does the store open?", None),
        ("Tell me about quantum computing", "Quantum computers use qubits..."),
        ("Explain quantum mechanics", None),
    ]
    for query, response in test_queries:
        cached = semantic_cache.get(query)
        if cached:
            print(f"  '{query[:40]}' -> CACHE HIT (sim={cached['similarity']}, original='{cached['original_query'][:40]}')")
        elif response:
            semantic_cache.put(query, response)
            print(f"  '{query[:40]}' -> MISS (stored)")
        else:
            print(f"  '{query[:40]}' -> MISS (no match)")
    print(f"  Stats: {semantic_cache.stats()}")

    print("\n--- Rate Limiting ---")
    for i in range(12):
        check = rate_limiter.check("user_1", 1000, "free")
        if check["allowed"]:
            rate_limiter.consume("user_1", 1000, "free")
        status = "OK" if check["allowed"] else f"BLOCKED ({check['reason']})"
        if i < 5 or not check["allowed"]:
            print(f"  Request {i+1}: {status}")
    print(f"  Usage: {rate_limiter.get_usage('user_1')}")

    print("\n--- Model Routing ---")
    routing_queries = [
        "What time do you close?",
        "Summarize this quarterly earnings report",
        "Analyze the trade-offs between microservices and monoliths",
        "Hello",
        "Write code for a binary search tree with deletion",
    ]
    for q in routing_queries:
        route = route_model(q, "pro")
        print(f"  '{q[:50]}' -> {route['model']} ({route['complexity']})")

    print("\n--- Full Pipeline: Before vs After Optimization ---")
    queries = [
        "What is the return policy?",
        "How do I return something?",
        "What are your hours?",
        "When do you open?",
        "Explain the difference between TCP and UDP",
        "Compare TCP vs UDP protocols",
        "Hello",
        "What is your phone number?",
        "Write a Python function to sort a list",
        "Analyze the pros and cons of serverless architecture",
    ]

    print("\n  [Before: no caching, single model (gpt-4o)]")
    tracker_before = CostTracker(monthly_budget=1000.0)
    for q in queries:
        result = simulate_llm_call("gpt-4o", q)
        tracker_before.log_call("gpt-4o", result["input_tokens"], result["output_tokens"], latency_ms=result["latency_ms"], cache_status="miss")
    before = tracker_before.summary()
    print(f"  Total cost: ${before['total_cost']:.6f}")
    print(f"  Avg cost/call: ${before['avg_cost_per_call']:.6f}")
    print(f"  Avg latency: {before['avg_latency_ms']}ms")

    print("\n  [After: caching + routing + rate limiting]")
    exact_c = ExactCache()
    semantic_c = SemanticCache(similarity_threshold=0.75)
    tracker_after = CostTracker(monthly_budget=1000.0)

    for q in queries:
        messages = [{"role": "user", "content": q}]
        cached = exact_c.get("gpt-4o", messages, 0.0)
        if cached:
            tracker_after.log_call("gpt-4o-mini", 0, 0, latency_ms=5, cache_status="hit")
            continue
        sem_cached = semantic_c.get(q)
        if sem_cached:
            tracker_after.log_call("gpt-4o-mini", 0, 0, latency_ms=15, cache_status="hit")
            continue
        route = route_model(q)
        result = simulate_llm_call(route["model"], q)
        tracker_after.log_call(route["model"], result["input_tokens"], result["output_tokens"], latency_ms=result["latency_ms"], cache_status="miss")
        exact_c.put(route["model"], messages, 0.0, result["response"])
        semantic_c.put(q, result["response"])

    after = tracker_after.summary()
    print(f"  Total cost: ${after['total_cost']:.6f}")
    print(f"  Avg cost/call: ${after['avg_cost_per_call']:.6f}")
    print(f"  Avg latency: {after['avg_latency_ms']}ms")
    print(f"  Cache hit rate: {after['cache_hit_rate']:.0%}")

    if before["total_cost"] > 0:
        savings_pct = (1 - after["total_cost"] / before["total_cost"]) * 100
        print(f"\n  SAVINGS: {savings_pct:.1f}% cost reduction")
        print(f"  Latency improvement: {(1 - after['avg_latency_ms'] / before['avg_latency_ms']) * 100:.1f}% faster")

    print("\n--- Budget Alerts Demo ---")
    alert_tracker = CostTracker(monthly_budget=0.01)
    for i in range(5):
        alert_tracker.log_call("gpt-4o", 5000, 2000, latency_ms=500)
    print(f"  Total spent: ${alert_tracker.total_cost():.6f} / ${alert_tracker.monthly_budget}")
    for alert in alert_tracker.alerts:
        print(f"  ALERT [{alert['level'].upper()}]: {alert['message']}")

    print("\n--- Cost Breakdown by Model ---")
    multi_tracker = CostTracker(monthly_budget=500.0)
    for _ in range(50):
        multi_tracker.log_call("gpt-4o-mini", 800, 200, latency_ms=150)
    for _ in range(30):
        multi_tracker.log_call("claude-sonnet-4", 1500, 500, latency_ms=400)
    for _ in range(10):
        multi_tracker.log_call("gpt-4o", 2000, 800, latency_ms=600)
    for _ in range(10):
        multi_tracker.log_call("claude-opus-4", 3000, 1000, latency_ms=1200)
    breakdown = multi_tracker.cost_by_model()
    for model, data in sorted(breakdown.items(), key=lambda x: x[1]["cost"], reverse=True):
        print(f"  {model}: {data['calls']} calls, ${data['cost']:.6f}, {data['input_tokens']:,} in / {data['output_tokens']:,} out")
    print(f"  Total: ${multi_tracker.total_cost():.6f}")

    print("\n" + "=" * 60)
    print("  Demo complete.")
    print("=" * 60)


if __name__ == "__main__":
    run_demo()
```

## นำไปใช้งาน (Use It)

### Prompt Caching ของ Anthropic

```python
# import anthropic
#
# client = anthropic.Anthropic()
#
# response = client.messages.create(
#     model="claude-sonnet-5",
#     max_tokens=1024,
#     system=[
#         {
#             "type": "text",
#             "text": "You are a helpful customer support agent for Acme Corp...",
#             "cache_control": {"type": "ephemeral"},
#         }
#     ],
#     messages=[{"role": "user", "content": "What is the return policy?"}],
# )
#
# print(f"Input tokens: {response.usage.input_tokens}")
# print(f"Cache creation tokens: {response.usage.cache_creation_input_tokens}")
# print(f"Cache read tokens: {response.usage.cache_read_input_tokens}")
```

การเรียกครั้งแรกจะเขียนลง cache (คิดค่าใช้จ่ายเพิ่ม 25%) ทุกการเรียกถัดมาที่ใช้ system prompt prefix เดิมจะอ่านจาก cache (ได้ส่วนลด 90%) cache มีอายุ 5 นาที และจะรีเซ็ตเวลาใหม่ทุกครั้งที่มีการใช้งาน

### Automatic Caching ของ OpenAI

```python
# from openai import OpenAI
#
# client = OpenAI()
#
# response = client.chat.completions.create(
#     model="gpt-4o",
#     messages=[
#         {"role": "system", "content": "You are a helpful customer support agent..."},
#         {"role": "user", "content": "What is the return policy?"},
#     ],
# )
#
# print(f"Prompt tokens: {response.usage.prompt_tokens}")
# print(f"Cached tokens: {response.usage.prompt_tokens_details.cached_tokens}")
# print(f"Completion tokens: {response.usage.completion_tokens}")
```

OpenAI ทำ caching ให้อัตโนมัติ prompt prefix ใดก็ตามที่มีความยาว 1,024 token ขึ้นไปและตรงกับคำขอล่าสุดจะได้ส่วนลด 50% ไม่ต้องแก้โค้ด เพียงตรวจสอบ `prompt_tokens_details.cached_tokens` ในการตอบกลับเพื่อยืนยันว่าทำงานอยู่

### Batch API ของ OpenAI

```python
# import json
# from openai import OpenAI
#
# client = OpenAI()
#
# requests = []
# for i, query in enumerate(queries):
#     requests.append({
#         "custom_id": f"request-{i}",
#         "method": "POST",
#         "url": "/v1/chat/completions",
#         "body": {
#             "model": "gpt-4o-mini",
#             "messages": [{"role": "user", "content": query}],
#         },
#     })
#
# with open("batch_input.jsonl", "w") as f:
#     for r in requests:
#         f.write(json.dumps(r) + "\n")
#
# batch_file = client.files.create(file=open("batch_input.jsonl", "rb"), purpose="batch")
# batch = client.batches.create(input_file_id=batch_file.id, endpoint="/v1/chat/completions", completion_window="24h")
# print(f"Batch ID: {batch.id}, Status: {batch.status}")
```

Batch API ให้ส่วนลด 50% คงที่สำหรับ token ทั้งหมด ผลลัพธ์จะได้รับภายใน 24 ชั่วโมง เหมาะมากสำหรับงานที่ไม่ต้องการผลทันที เช่น การประเมินผล การติดป้ายข้อมูล และการสรุปข้อมูลจำนวนมาก

### Semantic Cache ระดับ Production ด้วย Redis

```python
# import redis
# import numpy as np
# from openai import OpenAI
#
# r = redis.Redis()
# client = OpenAI()
#
# def get_embedding(text):
#     response = client.embeddings.create(model="text-embedding-3-small", input=text)
#     return response.data[0].embedding
#
# def semantic_cache_lookup(query, threshold=0.95):
#     query_emb = np.array(get_embedding(query))
#     keys = r.keys("cache:emb:*")
#     best_sim, best_key = 0, None
#     for key in keys:
#         stored_emb = np.frombuffer(r.get(key), dtype=np.float32)
#         sim = np.dot(query_emb, stored_emb) / (np.linalg.norm(query_emb) * np.linalg.norm(stored_emb))
#         if sim > best_sim:
#             best_sim, best_key = sim, key
#     if best_sim >= threshold and best_key:
#         response_key = best_key.decode().replace("cache:emb:", "cache:resp:")
#         return r.get(response_key).decode()
#     return None
```

ใน production ให้แทนที่การสแกนแบบเชิงเส้นด้วย vector index (Redis Vector Search, Pinecone หรือ pgvector) การสแกนแบบเชิงเส้นใช้ได้กับข้อมูลน้อยกว่า 1,000 รายการ เกินจากนั้นให้ใช้ ANN (approximate nearest neighbor) สำหรับการค้นหา $O(\log n)$

## ส่งมอบ (Ship It)

บทเรียนนี้จะได้ `outputs/prompt-cost-optimizer.md` ซึ่งเป็น prompt ที่นำกลับมาใช้ซ้ำได้ เพื่อวิเคราะห์แอปพลิเคชัน LLM ของคุณและแนะนำการปรับต้นทุนเฉพาะเจาะจงพร้อมการประมาณการประหยัด

นอกจากนี้ยังได้ `outputs/skill-cost-patterns.md` ซึ่งเป็นกรอบการตัดสินใจสำหรับเลือกกลยุทธ์ caching การตั้งค่า rate limiting และกฎ model routing ที่เหมาะกับ use case ของคุณ

## แบบฝึกหัด (Exercises)

1. **เขียนการลบออกแบบ LRU สำหรับ semantic cache** แทนที่การลบรายการเก่าสุดก่อนด้วยแบบ least-recently-used บันทึกเวลาเข้าถึงล่าสุดของแต่ละรายการ และลบรายการที่มีเวลาเข้าถึงเก่าที่สุดเมื่อ cache เต็ม เปรียบเทียบ hit rate ของทั้งสองกลยุทธ์จาก 100 query

2. **เขียนเครื่องมือคาดการณ์ต้นทุน** จากล็อกของการเรียก API (ล็อกจาก CostTracker) ให้คาดการณ์ต้นทุนรายเดือนจากค่าเฉลี่ย 7 วันย้อนหลัง พิจารณารูปแบบวันทำงานและวันหยุดสุดสัปดาห์ด้วย และส่งการแจ้งเตือนเมื่อต้นทุนรายเดือนที่คาดการณ์เกินงบประมาณมากกว่า 20%

3. **เขียน semantic caching แบบหลายระดับ** ใช้ค่าเกณฑ์ความคล้ายสองค่า คือ 0.98 สำหรับ hit ที่มั่นใจสูง (ส่งคำตอบทันที) และ 0.90 สำหรับ hit ที่มั่นใจปานกลาง (ส่งคำตอบพร้อมคำเตือนว่า "อ้างอิงจากคำถามที่คล้ายกันก่อนหน้านี้...") บันทึกว่าแต่ละ hit มาจากระดับใด และวัดความแตกต่างของความพึงพอใจของผู้ใช้

4. **เขียน classifier สำหรับ model routing** แทนที่ classifier ที่ใช้คีย์เวิร์ดด้วยแบบที่ใช้ embedding แปลง query ที่มีป้ายกำกับ 50 รายการ (simple/medium/complex) ให้เป็น embedding แล้วจัดประเภท query ใหม่โดยหาตัวอย่างที่มีป้ายกำกับซึ่งใกล้ที่สุด วัดความแม่นยำของการจัดประเภทกับชุดทดสอบ 20 query

5. **เขียน circuit breaker พร้อมระดับการลดคุณภาพบริการ** เมื่องบประมาณถึง 70% ให้บันทึก warning เมื่อถึง 85% ให้สลับ routing ทั้งหมดไปยังโมเดลที่ถูกที่สุด (gpt-4o-mini) โดยอัตโนมัติ เมื่อถึง 95% ให้ส่งคืนเฉพาะคำตอบจาก cache และปฏิเสธ query ใหม่ ทดสอบโดยจำลองคำขอ 1,000 รายการกับงบประมาณ $1.00 และตรวจสอบว่าแต่ละค่าเกณฑ์ทำงานถูกต้อง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Prompt caching | "แคช system prompt" | การ caching ระดับ provider ที่ prompt prefix ซ้ำจะได้ส่วนลด (90% Anthropic, 50% OpenAI) -- ไม่ต้องแก้โค้ดสำหรับ OpenAI และต้องใส่ marker แบบชัดเจนสำหรับ Anthropic |
| Semantic caching | "Caching อัจฉริยะ" | การแปลง query เป็น embedding คำนวณความคล้ายกับ query ในอดีต และส่งคำตอบจาก cache กลับมาเมื่อความคล้ายเกินค่าเกณฑ์ -- จับ paraphrase ที่การจับคู่แบบตรงตัวพลาดไป |
| Exact caching | "Hash caching" | การแฮช prompt ทั้งหมด (model + messages + temperature) แล้วส่งคำตอบจาก cache สำหรับ input ที่เหมือนกัน -- ใช้ได้เฉพาะการเรียกแบบ deterministic ที่ temperature=0 เท่านั้น |
| Token bucket | "Rate limiter" | อัลกอริทึมที่แต่ละผู้ใช้มี bucket ของ N token ที่เติมเพิ่มด้วยอัตรา R ต่อวินาที -- อนุญาตให้ระเบิดการเรียกได้สูงสุด N ขณะบังคับอัตราเฉลี่ยที่ R |
| Model routing | "Routing แบบประหยัดสุดขีด" | การใช้ classifier ส่ง query ง่ายไปยังโมเดลราคาถูก (GPT-4o-mini, Haiku) และ query ซับซ้อนไปยังโมเดลราคาแพง (GPT-4o, Opus) -- ประหยัดค่าโมเดลได้ 40-70% |
| Cost tracking | "Metering" | การบันทึกทุกการเรียก API พร้อมโมเดล token latency ต้นทุน และ user ID เพื่อให้รู้ชัดเจนว่าเงินไปอยู่ที่ไหน และฟีเจอร์ใดมีค่าใช้จ่ายสูง |
| Circuit breaker | "Kill switch" | การลดระดับบริการโดยอัตโนมัติ (โมเดลที่ถูกกว่า หรือใช้เฉพาะ cache) หรือการหยุดคำขอทั้งหมดเมื่อการใช้จ่ายเข้าใกล้วงเงินงบประมาณ |
| Batch API | "ส่วนลดจำนวนมาก" | การประมวลผลแบบ asynchronous ของ OpenAI ที่ได้ส่วนลด 50% -- ส่งคำขอได้สูงสุด 50,000 รายการ และได้ผลลัพธ์ภายใน 24 ชั่วโมง |
| Prompt compression | "ลดน้ำหนัก token" | การเขียน system prompt และ context ใหม่ให้ใช้ token น้อยลงโดยคงความหมายไว้ -- prompt ที่สั้นกว่ามีต้นทุนต่ำกว่า และมักทำงานได้ดีกว่าด้วย |
| Cache hit rate | "ประสิทธิภาพ cache" | เปอร์เซ็นต์ของคำขอที่ตอบจาก cache แทนการเรียก LLM -- 40-60% เป็นค่าทั่วไปสำหรับ chatbot ใน production และช่วยประหยัดต้นทุนตามสัดส่วน |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic Prompt Caching Guide](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) -- เอกสารทางการของ explicit cache_control marker ของ Anthropic ราคา และพฤติกรรมอายุของ cache
- [OpenAI Prompt Caching](https://platform.openai.com/docs/guides/prompt-caching) -- automatic caching ของ OpenAI วิธีตรวจสอบ cache hit ผ่าน usage field และความยาว prefix ขั้นต่ำ
- [OpenAI Batch API](https://platform.openai.com/docs/guides/batch) -- ส่วนลด 50% สำหรับการประมวลผลแบบ asynchronous รูปแบบ JSONL หน้าต่างเวลาเสร็จสิ้น 24 ชั่วโมง และขีดจำกัด 50K คำขอ
- [GPTCache](https://github.com/zilliztech/GPTCache) -- ไลบรารี semantic caching แบบ open-source รองรับ embedding backend, vector store และนโยบายการลบหลายแบบ
- [Martian Model Router](https://docs.withmartian.com) -- model routing ระดับ production ที่เลือกโมเดลที่ถูกที่สุดซึ่งสามารถจัดการแต่ละ query ได้โดยอัตโนมัติ
- [Not Diamond](https://www.notdiamond.ai) -- model router ที่ใช้ ML เรียนรู้จากรูปแบบ traffic ของคุณเพื่อปรับสมดุลระหว่างต้นทุนกับคุณภาพข้าม provider
- [Helicone](https://www.helicone.ai) -- แพลตฟอร์ม observability สำหรับ LLM ที่มี cost tracking, caching, rate limiting และการแจ้งเตือนงบประมาณเป็น proxy layer
- [Dean & Barroso, "The Tail at Scale" (CACM 2013)](https://research.google/pubs/the-tail-at-scale/) -- latency, throughput, เปอร์เซ็นไทล์ TTFT/TPOT และ hedged request; เป็นโมเดลต้นทุนเบื้องหลังแนวคิด "เลือกโมเดลที่ถูกที่สุดที่ยังตอบโจทย์ P95"
- [Kwon et al., "Efficient Memory Management for Large Language Model Serving with PagedAttention" (SOSP 2023)](https://arxiv.org/abs/2309.06180) -- บทความของ vLLM; เหตุใด paged KV-cache + continuous batching จึงชนะ naive server ถึง 24 เท่าด้านปริมาณงาน เป็นชั้นโครงสร้างพื้นฐานใต้หัวข้อ "caching และต้นทุน"
- [Dao et al., "FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning" (ICLR 2024)](https://arxiv.org/abs/2307.08691) -- การลดต้นทุนระดับ kernel ที่ไม่เกี่ยวกับ prompt caching; อ่านควบคู่กับ speculative decoding และ GQA เพื่อให้เห็นภาพต้นทุนแบบครบถ้วน
