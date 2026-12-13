# Context Engineering: หน้าต่าง งบประมาณ หน่วยความจำ และการดึงข้อมูล (Context Engineering: Windows, Budgets, Memory, and Retrieval)

> Prompt engineering เป็นเพียงส่วนหนึ่ง Context engineering คือภาพรวมทั้งหมด Prompt คือสตริงที่คุณพิมพ์ ส่วน context คือทุกสิ่งที่เข้าไปอยู่ในหน้าต่างของโมเดล ได้แก่ system instructions, เอกสารที่ดึงมา, tool definitions, ประวัติการสนทนา, few-shot examples และตัว prompt เอง AI engineer ที่เก่งที่สุดในปี 2026 คือ context engineer พวกเขาตัดสินใจว่าอะไรควรเข้าไป อะไรควรอยู่ข้างนอก และควรเรียงลำดับอย่างไร

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 10 (LLMs from Scratch), Phase 11 Lesson 01-02
**Time:** ~90 minutes
**อ่านเพิ่มเติม:** Phase 11 · 15 (Prompt Caching) — layout ที่เป็นมิตรกับ cache คือส่วนขยายของ context engineering ดู Phase 5 · 28 (Long-Context Evaluation) เพื่อเรียนรู้วิธีวัดปรากฏการณ์ lost-in-the-middle ด้วย NIAH/RULER

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณงบประมาณ token ให้ครบทุกองค์ประกอบของ context window (system prompt, tools, ประวัติ, เอกสารที่ดึงมา, พื้นที่สำรองสำหรับ generation)
- เขียนกลยุทธ์จัดการ context window ได้แก่ truncation, summarization และ sliding window สำหรับประวัติการสนทนา
- จัดลำดับความสำคัญและเรียงองค์ประกอบของ context เพื่อให้ความสนใจของโมเดลไปอยู่ที่ข้อมูลที่เกี่ยวข้องที่สุด
- เขียน context assembler ที่จัดสรร token แบบไดนามิกตามประเภทของ query และพื้นที่ว่างใน window

## ปัญหา (The Problem)

Claude Opus 4.7 มี token window 200K (1M ในเวอร์ชันเบต้า) GPT-5 มี 400K Gemini 3 Pro มี 2M Llama 4 อ้างว่ามี 10M ตัวเลขเหล่านี้ฟังดูมหาศาล จนกว่าคุณจะเติมมันจนเต็ม

นี่คือการแบ่งสัดส่วนจริงสำหรับผู้ช่วยเขียนโค้ด system prompt: 500 tokens tool definitions สำหรับ 50 tools: 8,000 tokens เอกสารที่ดึงมา: 4,000 tokens ประวัติการสนทนา (10 turns): 6,000 tokens query ของผู้ใช้ปัจจุบัน: 200 tokens งบ generation (output สูงสุด): 4,000 tokens รวม: 22,700 tokens ซึ่งคิดเป็นเพียง 18% ของ window ขนาด 128K

แต่ attention ไม่ได้ขยายตามความยาว context แบบเชิงเส้น โมเดลที่มี context 128K tokens จ่ายต้นทุน attention แบบกำลังสอง ($O(n^2)$ ใน transformer ทั่วไป แม้ว่าโมเดลระดับ production ส่วนใหญ่จะใช้ attention รูปแบบที่มีประสิทธิภาพกว่า) ที่สำคัญกว่านั้น ความแม่นยำของการดึงข้อมูลลดลง การทดสอบ "Needle in a Haystack" แสดงให้เห็นว่าโมเดลมักหาข้อมูลที่อยู่กลาง context ยาวไม่เจอ งานวิจัยของ Liu et al. (2023) พบว่า LLM ดึงข้อมูลที่อยู่ต้นและท้ายของ context ยาวได้แม่นยำเกือบสมบูรณ์ แต่ความแม่นยำลดลง 10-20% สำหรับข้อมูลที่อยู่กลาง (ตำแหน่ง 40-70% ของ context) ปรากฏการณ์ "lost-in-the-middle" นี้แตกต่างกันไปตามโมเดล แต่ส่งผลต่อสถาปัตยกรรมปัจจุบันทั้งหมด

บทเรียนเชิงปฏิบัติคือ การมี 200K tokens ให้ใช้ไม่ได้แปลว่าการใช้ 200K tokens จะมีประสิทธิภาพ context 10K tokens ที่ถูกคัดสรรอย่างดีมักทำงานได้ดีกว่า context 100K tokens ที่ยัดทุกอย่างเข้าไป Context engineering คือวินัยในการเพิ่มอัตราส่วนสัญญาณต่อสัญญาณรบกวนให้สูงสุดภายใน context window

Token ทุกตัวที่คุณใส่เข้า window จะไปแทนที่ token ที่อาจนำข้อมูลที่เกี่ยวข้องมากกว่าได้ tool definition ที่ไม่เกี่ยวข้อง turn ของการสนทนาที่ล้าสมัย และข้อความที่ดึงมาซึ่งไม่ได้ตอบคำถาม ทุกชิ้นทำให้โมเดลทำงานได้แย่ลงเล็กน้อย

## แนวคิด (The Concept)

### Context Window คือทรัพยากรที่มีจำกัด

ลองคิดว่า context window เป็น RAM ไม่ใช่ disk มันเร็วและเข้าถึงได้โดยตรง แต่มีจำกัด คุณใส่ทุกอย่างลงไปไม่ได้ คุณต้องเลือก

```mermaid
graph TD
    subgraph Window["Context Window (128K tokens)"]
        direction TB
        S["System Prompt\n~500 tokens"] --> T["Tool Definitions\n~2K-8K tokens"]
        T --> R["Retrieved Context\n~2K-10K tokens"]
        R --> H["Conversation History\n~2K-20K tokens"]
        H --> F["Few-shot Examples\n~1K-3K tokens"]
        F --> Q["User Query\n~100-500 tokens"]
        Q --> G["Generation Budget\n~2K-8K tokens"]
    end

    style S fill:#1a1a2e,stroke:#e94560,color:#fff
    style T fill:#1a1a2e,stroke:#0f3460,color:#fff
    style R fill:#1a1a2e,stroke:#ffa500,color:#fff
    style H fill:#1a1a2e,stroke:#51cf66,color:#fff
    style F fill:#1a1a2e,stroke:#9b59b6,color:#fff
    style Q fill:#1a1a2e,stroke:#e94560,color:#fff
    style G fill:#1a1a2e,stroke:#0f3460,color:#fff
```

แต่ละองค์ประกอบแย่งพื้นที่กัน การเพิ่ม tool definitions ก็หมายถึงเหลือที่ให้ประวัติการสนทนาน้อยลง การเพิ่มเอกสารที่ดึงมาก็หมายถึงเหลือที่ให้ few-shot examples น้อยลง Context engineering คือศิลปะในการจัดสรรงบประมาณนี้เพื่อให้ได้ประสิทธิภาพของงานสูงสุด

### Lost-in-the-Middle

เป็นข้อค้นพบเชิงประจักษ์ที่สำคัญที่สุดใน context engineering โมเดลให้ความสนใจกับข้อมูลที่อยู่ต้นและท้ายของ context ได้ดีกว่า ข้อมูลที่อยู่กลางได้คะแนน attention ต่ำกว่า และมีโอกาสถูกละเลยมากกว่า

Liu et al. (2023) ทดสอบเรื่องนี้อย่างเป็นระบบ พวกเขาวางเอกสารที่เกี่ยวข้องไว้ท่ามกลางเอกสารที่ไม่เกี่ยวข้อง 20 ฉบับ ที่ตำแหน่งต่างๆ แล้ววัดความแม่นยำของคำตอบ เมื่อเอกสารที่เกี่ยวข้องอยู่ตำแหน่งแรกหรือสุดท้าย ความแม่นยำอยู่ที่ 85-90% เมื่ออยู่ตรงกลาง (ตำแหน่งที่ 10 จาก 20) ความแม่นยำลดลงเหลือ 60-70%

ผลที่ตามมาทางวิศวกรรมมีดังนี้

- ใส่ข้อมูลที่สำคัญที่สุดไว้ก่อน (system prompt, คำสั่งสำคัญ)
- ใส่ query ปัจจุบันและ context ที่เกี่ยวข้องที่สุดไว้ท้ายสุด (recency bias ช่วยได้)
- ถือว่าส่วนกลางของ context เป็นโซนที่มีลำดับความสำคัญต่ำที่สุด
- หากจำเป็นต้องใส่ข้อมูลไว้ตรงกลาง ให้ทำซ้ำประเด็นสำคัญไว้ที่ท้าย

```mermaid
graph LR
    subgraph Attention["Attention Distribution Across Context"]
        direction LR
        P1["Position 0-20%\nHIGH attention\n(system prompt)"]
        P2["Position 20-40%\nMODERATE"]
        P3["Position 40-70%\nLOW attention\n(lost in middle)"]
        P4["Position 70-90%\nMODERATE"]
        P5["Position 90-100%\nHIGH attention\n(current query)"]
    end

    style P1 fill:#51cf66,color:#000
    style P2 fill:#ffa500,color:#000
    style P3 fill:#ff6b6b,color:#fff
    style P4 fill:#ffa500,color:#000
    style P5 fill:#51cf66,color:#000
```

### องค์ประกอบของ Context

**System prompt**: กำหนดบุคลิก ข้อจำกัด และกฎพฤติกรรม ส่วนนี้จะอยู่ก่อนและคงที่ตลอดทุก turn Claude Code ใช้ system prompt ราว 6,000 tokens รวม tool definitions และคำสั่งด้านพฤติกรรม ให้กระชับ ทุกคำใน system prompt จะถูกส่งซ้ำในทุก API call

**Tool definitions**: แต่ละ tool เพิ่ม 50-200 tokens (ชื่อ คำอธิบาย และ schema ของ parameter) 50 tools ที่ใช้ tool ละ 150 tokens คิดเป็น 7,500 tokens ก่อนที่การสนทนาจะเริ่มต้นด้วยซ้ำ การเลือก tool แบบไดนามิก คือการใส่เฉพาะ tool ที่เกี่ยวข้องกับ query ปัจจุบัน สามารถลดส่วนนี้ได้ 60-80%

**Retrieved context**: เอกสารจาก vector database, ผลการค้นหา หรือเนื้อหาไฟล์ คุณภาพของการดึงข้อมูลกำหนดคุณภาพของคำตอบโดยตรง การดึงข้อมูลที่ไม่ดีแย่กว่าการไม่ดึงเลย เพราะมันยัด window ด้วยสัญญาณรบกวนและทำให้โมเดลเข้าใจผิด

**Conversation history**: ข้อความของผู้ใช้และคำตอบของ assistant ทุกข้อความก่อนหน้า ขนาดเพิ่มขึ้นเป็นเส้นตรงตามความยาวการสนทนา การสนทนา 50 turns ที่ turn ละ 200 tokens คือประวัติ 10,000 tokens ส่วนใหญ่ของมันไม่เกี่ยวข้องกับ query ปัจจุบัน

**Few-shot examples**: คู่ input/output ที่แสดงพฤติกรรมที่ต้องการ ตัวอย่างที่เลือกมาดี 2-3 ชิ้นมักช่วยให้คุณภาพ output ดีกว่าคำสั่งหลายพัน tokens แต่มันกินพื้นที่

**Generation budget**: token ที่สงวนไว้สำหรับคำตอบของโมเดล หากคุณเติม window จนเต็ม โมเดลจะไม่มีที่ให้ตอบ สำรองอย่างน้อย 2,000-4,000 tokens สำหรับ generation

### กลยุทธ์การบีบอัด Context

**History summarization**: แทนที่จะเก็บทุก turn ที่ผ่านมาแบบคำต่อคำ ให้สรุปการสนทนาเป็นระยะ ข้อความ "เราคุยเรื่อง X ตัดสินใจ Y และผู้ใช้ต้องการ Z" ที่ยาว 100 tokens สามารถแทนที่ 10 turns ที่กินไป 2,000 tokens รัน summarization เมื่อประวัติเกินเกณฑ์ที่กำหนด (เช่น 5,000 tokens)

**Relevance filtering**: ให้คะแนนเอกสารที่ดึงมาแต่ละชิ้นเทียบกับ query ปัจจุบัน แล้วทิ้งเอกสารที่ต่ำกว่าเกณฑ์ หากดึงมา 10 chunks แต่มีเพียง 3 ชิ้นที่เกี่ยวข้อง ให้ทิ้งอีก 7 ชิ้น 3 chunks ที่เกี่ยวข้องสูงดีกว่า 10 chunks ที่ปานกลาง

**Tool pruning**: จำแนกเจตนาของ query ผู้ใช้ แล้วใส่เฉพาะ tool ที่เกี่ยวข้องกับเจตนานั้น คำถามเรื่องโค้ดไม่ต้องใช้ calendar tools และคำถามเรื่องการนัดหมายไม่ต้องใช้ file system tools วิธีนี้สามารถลด tool definitions จาก 8,000 tokens เหลือ 1,000 tokens ได้

**Recursive summarization**: สำหรับเอกสารที่ยาวมาก ให้สรุปเป็นขั้นตอน สรุปแต่ละ section ก่อน จากนั้นสรุปบทสรุปเหล่านั้นอีกที เอกสาร 50 หน้าจะกลายเป็น digest ขนาด 500 tokens ที่จับประเด็นสำคัญไว้ได้

### ระบบหน่วยความจำ

Context engineering ครอบคลุมช่วงเวลาสามระดับ

**Short-term memory**: การสนทนาปัจจุบัน เก็บอยู่ใน context window โดยตรง เพิ่มขึ้นทุก turn จัดการด้วย summarization และ truncation

**Long-term memory**: ข้อเท็จจริงและความชอบที่คงอยู่ข้ามการสนทนา เช่น "ผู้ใช้ชอบ TypeScript" หรือ "โปรเจกต์ใช้ PostgreSQL" เก็บไว้ในฐานข้อมูลและดึงมาตอนเริ่ม session Claude Code เก็บส่วนนี้ไว้ในไฟล์ CLAUDE.md ส่วน ChatGPT เก็บไว้ในฟีเจอร์ memory

**Episodic memory**: การโต้ตอบในอดีตที่เฉพาะเจาะจงซึ่งอาจเกี่ยวข้อง เช่น "วันอังคารที่แล้ว เราดีบักปัญหาที่คล้ายกันในโมดูล auth" เก็บเป็น embeddings และดึงมาใช้เมื่อการสนทนาปัจจุบันตรงกับเหตุการณ์ในอดีต

```mermaid
graph TD
    subgraph Memory["Memory Architecture"]
        direction TB
        STM["Short-term Memory\n(current conversation)\nDirect in context window"]
        LTM["Long-term Memory\n(facts, preferences)\nDB -> retrieved on session start"]
        EM["Episodic Memory\n(past interactions)\nEmbeddings -> retrieved on similarity"]
    end

    Q["Current Query"] --> STM
    Q --> LTM
    Q --> EM

    STM --> CW["Context Window"]
    LTM --> CW
    EM --> CW

    style STM fill:#1a1a2e,stroke:#51cf66,color:#fff
    style LTM fill:#1a1a2e,stroke:#0f3460,color:#fff
    style EM fill:#1a1a2e,stroke:#e94560,color:#fff
    style CW fill:#1a1a2e,stroke:#ffa500,color:#fff
```

### การประกอบ Context แบบไดนามิก

ข้อคิดสำคัญคือ query ที่ต่างกันต้องการ context ที่ต่างกัน การใช้ system prompt คงที่ + tools คงที่ + ประวัติคงที่ เป็นการสิ้นเปลือง ระบบที่ดีที่สุดจะประกอบ context แบบไดนามิกสำหรับแต่ละ query

1. จำแนกเจตนาของ query
2. เลือก tools ที่เกี่ยวข้อง (ไม่ใช่ทุก tool)
3. ดึงเอกสารที่เกี่ยวข้อง (ไม่ใช่ชุดคงที่)
4. ใส่เฉพาะ turns ของประวัติที่เกี่ยวข้อง (ไม่ใช่ทั้งหมด)
5. เพิ่ม few-shot examples ที่ตรงกับประเภทงาน
6. เรียงทุกอย่างตามความสำคัญ: สำคัญที่สุดอยู่ก่อน สำคัญรองลงมาอยู่ท้าย และส่วนที่เป็นทางเลือกอยู่ตรงกลาง

นี่คือสิ่งที่แยกแอปพลิเคชัน AI ที่ดีออกจากแอปพลิเคชันที่ยอดเยี่ยม โมเดลเหมือนกัน ส่วนที่สร้างความแตกต่างคือ context

```figure
lost-in-the-middle
```
## สร้างมันขึ้นมา (Build It)

### ขั้นที่ 1: Token Counter

สิ่งที่วัดไม่ได้ ก็จัดงบประมาณไม่ได้ สร้าง token counter แบบง่ายๆ (ค่าประมาณจากการแยกข้อความด้วยช่องว่าง เพราะจำนวน token ที่แท้จริงขึ้นอยู่กับ tokenizer)

```python
import json
import numpy as np
from collections import OrderedDict

def count_tokens(text):
    if not text:
        return 0
    return int(len(text.split()) * 1.3)

def count_tokens_json(obj):
    return count_tokens(json.dumps(obj))
```

### ขั้นที่ 2: Context Budget Manager

แนวคิดหลักของระบบ budget manager ติดตามว่าแต่ละส่วนประกอบใช้ token ไปเท่าไร และบังคับใช้ขีดจำกัด

```python
class ContextBudget:
    def __init__(self, max_tokens=128000, generation_reserve=4000):
        self.max_tokens = max_tokens
        self.generation_reserve = generation_reserve
        self.available = max_tokens - generation_reserve
        self.allocations = OrderedDict()

    def allocate(self, component, content, max_tokens=None):
        tokens = count_tokens(content)
        if max_tokens and tokens > max_tokens:
            words = content.split()
            target_words = int(max_tokens / 1.3)
            content = " ".join(words[:target_words])
            tokens = count_tokens(content)

        used = sum(self.allocations.values())
        if used + tokens > self.available:
            allowed = self.available - used
            if allowed <= 0:
                return None, 0
            words = content.split()
            target_words = int(allowed / 1.3)
            content = " ".join(words[:target_words])
            tokens = count_tokens(content)

        self.allocations[component] = tokens
        return content, tokens

    def remaining(self):
        used = sum(self.allocations.values())
        return self.available - used

    def utilization(self):
        used = sum(self.allocations.values())
        return used / self.max_tokens

    def report(self):
        total_used = sum(self.allocations.values())
        lines = []
        lines.append(f"Context Budget Report ({self.max_tokens:,} token window)")
        lines.append("-" * 50)
        for component, tokens in self.allocations.items():
            pct = tokens / self.max_tokens * 100
            bar = "#" * int(pct / 2)
            lines.append(f"  {component:<25} {tokens:>6} tokens ({pct:>5.1f}%) {bar}")
        lines.append("-" * 50)
        lines.append(f"  {'Used':<25} {total_used:>6} tokens ({total_used/self.max_tokens*100:.1f}%)")
        lines.append(f"  {'Generation reserve':<25} {self.generation_reserve:>6} tokens")
        lines.append(f"  {'Remaining':<25} {self.remaining():>6} tokens")
        return "\n".join(lines)
```

### ขั้นที่ 3: Lost-in-the-Middle Reordering

เขียนกลยุทธ์การจัดเรียงใหม่ โดยรายการที่สำคัญที่สุดจะอยู่ต้นและท้าย ส่วนรายการที่สำคัญน้อยที่สุดจะอยู่ตรงกลาง

```python
def reorder_lost_in_middle(items, scores):
    paired = sorted(zip(scores, items), reverse=True)
    sorted_items = [item for _, item in paired]

    if len(sorted_items) <= 2:
        return sorted_items

    first_half = sorted_items[::2]
    second_half = sorted_items[1::2]
    second_half.reverse()

    return first_half + second_half

def score_relevance(query, documents):
    query_words = set(query.lower().split())
    scores = []
    for doc in documents:
        doc_words = set(doc.lower().split())
        if not query_words:
            scores.append(0.0)
            continue
        overlap = len(query_words & doc_words) / len(query_words)
        scores.append(round(overlap, 3))
    return scores
```

### ขั้นที่ 4: Conversation History Compressor

สรุปการสนทนาเก่าๆ เพื่อคืน token budget

```python
class ConversationManager:
    def __init__(self, max_history_tokens=5000):
        self.turns = []
        self.summaries = []
        self.max_history_tokens = max_history_tokens

    def add_turn(self, role, content):
        self.turns.append({"role": role, "content": content})
        self._compress_if_needed()

    def _compress_if_needed(self):
        total = sum(count_tokens(t["content"]) for t in self.turns)
        if total <= self.max_history_tokens:
            return

        while total > self.max_history_tokens and len(self.turns) > 4:
            old_turns = self.turns[:2]
            summary = self._summarize_turns(old_turns)
            self.summaries.append(summary)
            self.turns = self.turns[2:]
            total = sum(count_tokens(t["content"]) for t in self.turns)

    def _summarize_turns(self, turns):
        parts = []
        for t in turns:
            content = t["content"]
            if len(content) > 100:
                content = content[:100] + "..."
            parts.append(f"{t['role']}: {content}")
        return "Previous: " + " | ".join(parts)

    def get_context(self):
        parts = []
        if self.summaries:
            parts.append("[Conversation Summary]")
            for s in self.summaries:
                parts.append(s)
        parts.append("[Recent Conversation]")
        for t in self.turns:
            parts.append(f"{t['role']}: {t['content']}")
        return "\n".join(parts)

    def token_count(self):
        return count_tokens(self.get_context())
```

### ขั้นที่ 5: Dynamic Tool Selector

รวมเฉพาะ tool ที่เกี่ยวข้องกับคำถามปัจจุบัน ให้จัดประเภท intent ก่อน แล้วค่อยกรอง

```python
TOOL_REGISTRY = {
    "read_file": {
        "description": "Read contents of a file",
        "tokens": 120,
        "categories": ["code", "files"],
    },
    "write_file": {
        "description": "Write content to a file",
        "tokens": 150,
        "categories": ["code", "files"],
    },
    "search_code": {
        "description": "Search for patterns in codebase",
        "tokens": 130,
        "categories": ["code"],
    },
    "run_command": {
        "description": "Execute a shell command",
        "tokens": 140,
        "categories": ["code", "system"],
    },
    "create_calendar_event": {
        "description": "Create a new calendar event",
        "tokens": 180,
        "categories": ["calendar"],
    },
    "list_emails": {
        "description": "List recent emails",
        "tokens": 160,
        "categories": ["email"],
    },
    "send_email": {
        "description": "Send an email message",
        "tokens": 200,
        "categories": ["email"],
    },
    "web_search": {
        "description": "Search the web for information",
        "tokens": 140,
        "categories": ["research"],
    },
    "query_database": {
        "description": "Run a SQL query on the database",
        "tokens": 170,
        "categories": ["code", "data"],
    },
    "generate_chart": {
        "description": "Generate a chart from data",
        "tokens": 190,
        "categories": ["data", "visualization"],
    },
}

def classify_intent(query):
    query_lower = query.lower()

    intent_keywords = {
        "code": ["code", "function", "bug", "error", "file", "implement", "refactor", "debug", "test"],
        "calendar": ["meeting", "schedule", "calendar", "appointment", "event"],
        "email": ["email", "mail", "send", "inbox", "message"],
        "research": ["search", "find", "what is", "how does", "explain", "look up"],
        "data": ["data", "query", "database", "chart", "graph", "analytics", "sql"],
    }

    scores = {}
    for intent, keywords in intent_keywords.items():
        score = sum(1 for kw in keywords if kw in query_lower)
        if score > 0:
            scores[intent] = score

    if not scores:
        return ["code"]

    max_score = max(scores.values())
    return [intent for intent, score in scores.items() if score >= max_score * 0.5]

def select_tools(query, token_budget=2000):
    intents = classify_intent(query)
    relevant = {}
    total_tokens = 0

    for name, tool in TOOL_REGISTRY.items():
        if any(cat in intents for cat in tool["categories"]):
            if total_tokens + tool["tokens"] <= token_budget:
                relevant[name] = tool
                total_tokens += tool["tokens"]

    return relevant, total_tokens
```

### ขั้นที่ 6: Full Context Assembly Pipeline

เชื่อมทุกอย่างเข้าด้วยกัน เมื่อได้รับคำถาม ให้ประกอบ context ที่เหมาะที่สุดแบบไดนามิก

```python
class ContextEngine:
    def __init__(self, max_tokens=128000, generation_reserve=4000):
        self.budget = ContextBudget(max_tokens, generation_reserve)
        self.conversation = ConversationManager(max_history_tokens=5000)
        self.system_prompt = (
            "You are a helpful AI assistant. You have access to tools for "
            "code editing, file management, web search, and data analysis. "
            "Use the appropriate tools for each task. Be concise and accurate."
        )
        self.knowledge_base = [
            "Python 3.12 introduced type parameter syntax for generic classes using bracket notation.",
            "The project uses PostgreSQL 16 with pgvector for embedding storage.",
            "Authentication is handled by Supabase Auth with JWT tokens.",
            "The frontend is built with Next.js 15 using the App Router.",
            "API rate limits are set to 100 requests per minute per user.",
            "The deployment pipeline uses GitHub Actions with Docker multi-stage builds.",
            "Test coverage must be above 80% for all new modules.",
            "The codebase follows the repository pattern for data access.",
        ]

    def assemble(self, query):
        self.budget = ContextBudget(self.budget.max_tokens, self.budget.generation_reserve)

        system_content, _ = self.budget.allocate("system_prompt", self.system_prompt, max_tokens=1000)

        tools, tool_tokens = select_tools(query, token_budget=2000)
        tool_text = json.dumps(list(tools.keys()))
        tool_content, _ = self.budget.allocate("tools", tool_text, max_tokens=2000)

        relevance = score_relevance(query, self.knowledge_base)
        threshold = 0.1
        relevant_docs = [
            doc for doc, score in zip(self.knowledge_base, relevance)
            if score >= threshold
        ]

        if relevant_docs:
            doc_scores = [s for s in relevance if s >= threshold]
            reordered = reorder_lost_in_middle(relevant_docs, doc_scores)
            doc_text = "\n".join(reordered)
            doc_content, _ = self.budget.allocate("retrieved_context", doc_text, max_tokens=3000)

        history_text = self.conversation.get_context()
        if history_text.strip():
            history_content, _ = self.budget.allocate("conversation_history", history_text, max_tokens=5000)

        query_content, _ = self.budget.allocate("user_query", query, max_tokens=500)

        return self.budget

    def chat(self, query):
        self.conversation.add_turn("user", query)
        budget = self.assemble(query)
        response = f"[Response to: {query[:50]}...]"
        self.conversation.add_turn("assistant", response)
        return budget


def run_demo():
    print("=" * 60)
    print("  Context Engineering Pipeline Demo")
    print("=" * 60)

    engine = ContextEngine(max_tokens=128000, generation_reserve=4000)

    print("\n--- Query 1: Code task ---")
    budget = engine.chat("Fix the bug in the authentication module where JWT tokens expire too early")
    print(budget.report())

    print("\n--- Query 2: Research task ---")
    budget = engine.chat("What is the best approach for implementing vector search in PostgreSQL?")
    print(budget.report())

    print("\n--- Query 3: After conversation history builds up ---")
    for i in range(8):
        engine.conversation.add_turn("user", f"Follow-up question number {i+1} about the implementation details of the system")
        engine.conversation.add_turn("assistant", f"Here is the response to follow-up {i+1} with technical details about the architecture")

    budget = engine.chat("Now implement the changes we discussed")
    print(budget.report())

    print("\n--- Tool Selection Examples ---")
    test_queries = [
        "Fix the bug in auth.py",
        "Schedule a meeting with the team for Tuesday",
        "Show me the database query performance stats",
        "Search for best practices on error handling",
    ]

    for q in test_queries:
        tools, tokens = select_tools(q)
        intents = classify_intent(q)
        print(f"\n  Query: {q}")
        print(f"  Intents: {intents}")
        print(f"  Tools: {list(tools.keys())} ({tokens} tokens)")

    print("\n--- Lost-in-the-Middle Reordering ---")
    docs = ["Doc A (most relevant)", "Doc B (somewhat relevant)", "Doc C (least relevant)",
            "Doc D (relevant)", "Doc E (moderately relevant)"]
    scores = [0.95, 0.60, 0.20, 0.80, 0.50]
    reordered = reorder_lost_in_middle(docs, scores)
    print(f"  Original order: {docs}")
    print(f"  Scores:         {scores}")
    print(f"  Reordered:      {reordered}")
    print(f"  (Most relevant at start and end, least relevant in middle)")
```

## ใช้งานมัน (Use It)

### Context ที่ Harness จัดการ

Claude Code จัดการ context ด้วยแนวทางแบบหลายชั้น system prompt ประกอบด้วยกฎพฤติกรรมและนิยาม tool (~6K token) เมื่อคุณเปิดไฟล์ เนื้อหาของไฟล์จะถูกฉีดเข้าไปเป็น context เมื่อค้นหา ผลลัพธ์จะถูกเพิ่มเข้ามา การสนทนาเก่าๆ จะถูกสรุป ส่วน CLAUDE.md ทำหน้าที่เป็นหน่วยความจำระยะยาวที่คงอยู่ข้ามแต่ละ session

การตัดสินใจทางวิศวกรรมที่สำคัญคือ Claude Code จะไม่ยัด codebase ทั้งหมดของคุณเข้าไปใน context มันจะดึงไฟล์ที่เกี่ยวข้องมาเมื่อต้องการ นี่คือ context engineering ในการใช้งานจริง

### การโหลด Context แบบไดนามิก

Cursor ทำ index codebase ทั้งหมดของคุณให้เป็น embedding เมื่อคุณพิมพ์คำถาม มันจะดึงไฟล์และบล็อกโค้ดที่เกี่ยวข้องที่สุดด้วย vector similarity มีเพียงส่วนเหล่านั้นเท่านั้นที่เข้าไปอยู่ใน context window codebase ขนาด 500K บรรทัดจะถูกย่อเหลือเพียง 5-10 บล็อกโค้ดที่เกี่ยวข้องที่สุด

นี่คือรูปแบบ คือ embed ทุกอย่าง ดึงมาตามที่ต้องการ และใส่เฉพาะสิ่งที่สำคัญ

### หน่วยความจำระยะยาวของ Assistant

ChatGPT เก็บ preference และข้อเท็จจริงของผู้ใช้ไว้เป็นหน่วยความจำระยะยาว เมื่อเริ่มการสนทนาแต่ละครั้ง ความจำที่เกี่ยวข้องจะถูกดึงออกมาและใส่เข้าไปใน system prompt ประโยค "ผู้ใช้ชอบ Python" ใช้ 5 token แต่ช่วยประหยัดได้หลายร้อย token ที่ต้องเขียนคำสั่งซ้ำข้ามการสนทนา

### RAG ในฐานะ Context Engineering

Retrieval-Augmented Generation คือ context engineering ที่ถูกทำให้เป็นทางการ แทนที่จะยัดความรู้เข้าไปใน weights ของโมเดล (การเทรน) หรือใน system prompt (static context) คุณดึงเอกสารที่เกี่ยวข้องตอนเวลา query แล้วฉีดเข้าไปใน context window pipeline ของ RAG ทั้งหมด ทั้ง chunking, embedding, retrieval และ reranking มีอยู่เพื่อแก้ปัญหาเดียว คือการใส่ข้อมูลที่ถูกต้องลงใน context window

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/prompt-context-optimizer.md` -- prompt ที่นำกลับมาใช้ซ้ำได้ ซึ่งตรวจสอบกลยุทธ์การประกอบ context และแนะนำการปรับปรุง ป้อน system prompt, จำนวน tool, ความยาวประวัติเฉลี่ย และกลยุทธ์ retrieval ของคุณ แล้วมันจะระบุส่วนที่สิ้นเปลือง token และเสนอวิธีปรับปรุง

นอกจากนี้ยังได้ `outputs/skill-context-engineering.md` -- กรอบการตัดสินใจสำหรับออกแบบ pipeline การประกอบ context ตามประเภทงาน ขนาด context window และงบ latency

## แบบฝึกหัด (Exercises)

1. เพิ่ม "token waste detector" ไปในคลาส ContextBudget ให้มันติดธงส่วนประกอบที่ใช้งบเกิน 30% และแนะนำกลยุทธ์การบีบอัดที่เหมาะกับประเภทของแต่ละส่วนประกอบ (สรุปประวัติ, ตัด tool ออก, จัดอันดับเอกสารใหม่)

2. ใช้ semantic deduplication กับ context ที่ดึงมา ถ้าเอกสารสองชิ้นคล้ายกันเกิน 80% (ด้วย word overlap หรือ cosine similarity ของ embedding) ให้เก็บไว้เฉพาะชิ้นที่ได้คะแนนสูงกว่า แล้ววัดว่าวิธีนี้คืน token budget ได้เท่าไร

3. สร้างเครื่องมือ "context replay" จาก transcript ของการสนทนา ป้อนเข้า ContextEngine แล้วแสดงภาพว่าการจัดสรรงบประมาณเปลี่ยนไปอย่างไรในแต่ละ turn พล็อตการใช้ token ของแต่ละส่วนประกอบตามเวลา และระบุ turn ที่ context เริ่มถูกบีบอัด

4. ใช้ priority-based tool selector แทนการ include/exclude แบบไบนารี ให้กำหนดคะแนนความเกี่ยวข้องของแต่ละ tool กับคำถามปัจจุบัน รวม tool ตามลำดับคะแนนจากมากไปน้อยจนกว่างบ tool จะหมด แล้วเปรียบเทียบประสิทธิภาพของงานเมื่อรวม 5, 10, 20 และ 50 tools

5. สร้าง multi-strategy context compressor ให้มีกลยุทธ์การบีบอัดสามแบบ (truncation, summarization, การดึงประโยคสำคัญ) และ benchmark บนเอกสาร 20 ชิ้น วัด trade-off ระหว่าง compression ratio กับการคงข้อมูล (เวอร์ชันที่บีบอัดแล้วยังมีคำตอบของคำถามอยู่หรือไม่)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริงคืออะไร |
|------|----------------|----------------------|
| Context window | "โมเดลอ่านได้มากแค่ไหน" | จำนวน token สูงสุด (input + output) ที่โมเดลประมวลผลในการ forward pass เดียว -- 400K สำหรับ GPT-5, 200K (1M beta) สำหรับ Claude Opus 4.7, 2M สำหรับ Gemini 3 Pro |
| Context engineering | "Prompt engineering ขั้นสูง" | แนวปฏิบัติในการตัดสินใจว่าอะไรจะเข้าไปอยู่ใน context window, เรียงลำดับอย่างไร และให้ความสำคัญระดับใด ครอบคลุม retrieval, การบีบอัด, การเลือก tool และการจัดการหน่วยความจำ |
| Lost-in-the-middle | "โมเดลลืมสิ่งที่อยู่ตรงกลาง" | ผลการทดลองเชิงประจักษ์ที่พบว่า LLM ให้ความสนใจกับจุดเริ่มต้นและจุดสุดท้ายของ context ได้ดีกว่า โดยข้อมูลที่อยู่ตรงกลางมีความแม่นยำลดลง 10-20% |
| Token budget | "เหลือ token อีกเท่าไร" | การจัดสรรความจุของ context window อย่างชัดเจนให้แต่ละส่วนประกอบ (system prompt, tools, history, retrieval, generation) พร้อมขีดจำกัดของแต่ละส่วน |
| Dynamic context | "โหลดของตามสถานการณ์" | การประกอบ context window ต่างกันสำหรับแต่ละ query โดยอิงจากการจัดประเภท intent, การเลือก tool ที่เกี่ยวข้อง และผลลัพธ์จาก retrieval |
| History summarization | "บีบอัดการสนทนา" | การแทนที่การสนทนาเก่าที่เป็นคำต่อคำด้วยบทสรุปที่กระชับ ช่วยลดต้นทุน token โดยยังคงข้อมูลสำคัญไว้ |
| Tool pruning | "ใส่เฉพาะ tool ที่เกี่ยวข้อง" | การจัดประเภท intent ของ query แล้วใส่เฉพาะนิยาม tool ที่ตรงกัน ช่วยลดต้นทุน token ของ tool ได้ 60-80% |
| Long-term memory | "จำข้ามการใช้งานแต่ละ session" | ข้อเท็จจริงและ preference ที่เก็บในฐานข้อมูลและดึงมาตอนเริ่ม session -- CLAUDE.md, ChatGPT Memory และระบบที่คล้ายกัน |
| Episodic memory | "จำเหตุการณ์เฉพาะในอดีต" | การโต้ตอบในอดีตที่เก็บเป็น embedding และถูกดึงมาเมื่อ query ปัจจุบันคล้ายกับการสนทนาในอดีต |
| Generation budget | "พื้นที่สำหรับคำตอบ" | token ที่สงวนไว้สำหรับ output ของโมเดล หาก context เต็ม window ทั้งหมด โมเดลจะไม่มีที่เหลือสำหรับตอบ |

## อ่านเพิ่มเติม (Further Reading)

- [Liu et al., 2023 -- "Lost in the Middle: How Language Models Use Long Contexts"](https://arxiv.org/abs/2307.03172) -- งานศึกษาที่เป็นแหล่งอ้างอิงหลักเรื่อง attention ที่ขึ้นกับตำแหน่ง แสดงว่าโมเดลมีปัญหากับข้อมูลที่อยู่ตรงกลางของ context ที่ยาว
- [Anthropic's Contextual Retrieval blog post](https://www.anthropic.com/news/contextual-retrieval) -- แนวทางของ Anthropic ในการดึง chunk ที่รับรู้บริบท ซึ่งลดความล้มเหลวของ retrieval ได้ 49%
- [Simon Willison's "Context Engineering"](https://simonwillison.net/2025/Jun/27/context-engineering/) -- บล็อกโพสต์ที่ตั้งชื่อให้แนวปฏิบัตินี้และแยกมันออกจาก prompt engineering
- [LangChain documentation on RAG](https://python.langchain.com/docs/tutorials/rag/) -- การนำ retrieval-augmented generation ไปใช้จริงในฐานะรูปแบบของ context engineering
- [Greg Kamradt's Needle in a Haystack test](https://github.com/gkamradt/LLMTest_NeedleInAHaystack) -- benchmark ที่เปิดเผยความล้มเหลวของ retrieval ที่ขึ้นกับตำแหน่งในโมเดลหลักทั้งหมด
- [Pope et al., "Efficiently Scaling Transformer Inference" (2022)](https://arxiv.org/abs/2211.05102) -- เหตุผลที่ความยาว context ขับเคลื่อนหน่วยความจำและ latency และ KV cache, MQA กับ GQA เปลี่ยนการคำนวณงบประมาณอย่างไร
- [Agrawal et al., "SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills" (2023)](https://arxiv.org/abs/2308.16369) -- สองเฟสของ inference ที่ทำให้ prompt ยาวมีต้นทุน TTFT สูงแต่ TPOT ต่ำ เป็นพื้นฐานของ trade-off ในการบรรจุ context
- [Ainslie et al., "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints" (EMNLP 2023)](https://arxiv.org/abs/2305.13245) -- เปเปอร์ของ grouped-query attention ที่ลดหน่วยความจำ KV ลง 8 เท่าใน decoder ระดับ production โดยไม่ทำให้คุณภาพลดลง
