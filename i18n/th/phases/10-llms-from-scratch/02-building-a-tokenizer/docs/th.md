# การสร้าง Tokenizer ตั้งแต่ศูนย์ (Building a Tokenizer from Scratch)

> บทเรียนที่ 01 ให้ของเล่นชิ้นแรกแก่คุณ บทเรียนนี้ให้อาวุธแก่คุณ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 10, Lesson 01 (Tokenizers: BPE, WordPiece, SentencePiece)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง BPE tokenizer ระดับ production ที่รองรับ Unicode, การ normalize whitespace และ special token
- เขียน byte-level fallback เพื่อให้ tokenizer encode ได้ทุก input (รวมถึง emoji, CJK และโค้ด) โดยไม่เกิด unknown token
- เพิ่ม pre-tokenization regex pattern ที่แบ่งข้อความตามขอบเขตคำก่อนนำกฎการรวมของ BPE มาใช้
- เทรน tokenizer แบบกำหนดเองบน corpus และประเมิน compression ratio เทียบกับ tiktoken บนข้อความหลายภาษา

## ปัญหา (The Problem)

BPE tokenizer จากบทเรียนที่ 01 ของคุณทำงานได้กับข้อความภาษาอังกฤษ ลองป้อนภาษาญี่ปุ่นเข้าไป หรือ emoji หรือโค้ด Python ที่มีทั้ง tab และ space ปนกัน

มันจะพัง

ไม่ใช่เพราะ BPE ผิด แต่เพราะการ implement ยังไม่สมบูรณ์ tokenizer ระดับ production จัดการ byte ดิบจาก encoding ใดก็ได้ normalize Unicode ก่อนแบ่งข้อความ จัดการ special token ที่ไม่ถูกรวมเด็ดขาด เชื่อม pre-tokenization เข้ากับการแบ่ง subword และทำทั้งหมดนี้ได้เร็วพอที่จะไม่เป็นคอขวดของ training pipeline ที่ประมวลผล 15 ล้านล้าน token

GPT-2 tokenizer มี 50,257 token Llama 3 มี 128,256 token GPT-4 มีประมาณ 100,000 token ตัวเลขเหล่านี้ไม่ใช่ตัวเลขของเล่น merge table ที่อยู่เบื้องหลัง vocabulary เหล่านี้ถูกเทรนจากข้อความหลายร้อยกิกะไบต์ และกลไกรอบข้าง ได้แก่ normalization, pre-tokenization, การใส่ special token และการจัดรูปแบบ chat template คือสิ่งที่ทำให้ tokenizer ที่จัดการ "hello world" ได้ ต่างจาก tokenizer ที่จัดการทั้งอินเทอร์เน็ตได้

คุณกำลังจะสร้างกลไกนั้น

## แนวคิด (The Concept)

### Pipeline ฉบับเต็ม

tokenizer ระดับ production ไม่ใช่อัลกอริทึมเดียว มันคือ pipeline ห้าขั้นตอน แต่ละขั้นแก้ปัญหาต่างกัน

```mermaid
graph LR
    A[Raw Text] --> B[Normalize]
    B --> C[Pre-Tokenize]
    C --> D[BPE Merge]
    D --> E[Special Tokens]
    E --> F[Token IDs]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#1a1a2e,stroke:#e94560,color:#fff
    style C fill:#1a1a2e,stroke:#e94560,color:#fff
    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#e94560,color:#fff
```

แต่ละขั้นตอนมีหน้าที่เฉพาะ:

| ขั้นตอน | ทำอะไร | ทำไมจึงสำคัญ |
|-------|-------------|----------------|
| Normalize | NFKC Unicode, lowercase แบบไม่บังคับ, ตัดเครื่องหมายกำกับเสียงแบบไม่บังคับ | ligature "fi" (U+FB01) จะกลายเป็น "fi" (สองตัวอักษร) หากไม่ทำขั้นนี้ คำเดียวกันจะได้ token ต่างกัน |
| Pre-Tokenize | แบ่งข้อความเป็นชิ้นก่อนทำ BPE | ป้องกันไม่ให้ BPE รวมข้ามขอบเขตคำ "the cat" ต้องไม่มีทางได้ token "e c" |
| BPE Merge | ใช้กฎการรวมที่เรียนรู้มากับลำดับไบต์ | คือการบีบอัดหลักของระบบ เปลี่ยนไบต์ดิบให้เป็น subword token |
| Special Tokens | ใส่ [BOS], [EOS], [PAD] และ marker ของ chat template | token เหล่านี้มี ID คงที่ และไม่เคยเข้าร่วมการรวมแบบ BPE โมเดลต้องใช้มันเพื่อโครงสร้าง |
| ID Mapping | แปลง token string เป็น integer ID | โมเดลเห็นเป็นจำนวนเต็ม ไม่ใช่ string |

### BPE ระดับไบต์

tokenizer ของบทเรียนที่ 01 ทำงานบน UTF-8 byte ซึ่งเป็นการตัดสินใจที่ถูกต้อง แต่เราข้ามสิ่งสำคัญไป นั่นคือจะเกิดอะไรขึ้นเมื่อไบต์เหล่านั้นไม่ใช่ UTF-8 ที่ถูกต้อง

BPE ระดับไบต์แก้ปัญหานี้ด้วยการถือว่าทุกค่าไบต์ที่เป็นไปได้ (0-255) คือ token ที่ถูกต้อง vocabulary พื้นฐานจึงมี 256 รายการพอดี ไฟล์ใดก็ตาม ไม่ว่าจะเป็นข้อความ ไบนารี หรือไฟล์เสียหาย สามารถ tokenize ได้โดยไม่เกิด unknown token

GPT-2 ใช้เทคนิคหนึ่ง คือแมปแต่ละไบต์ไปยังอักขระ Unicode ที่พิมพ์ได้ เพื่อให้ vocabulary ยังอ่านรู้เรื่องสำหรับคน ไบต์ 0x20 (space) จึงกลายเป็นอักขระ "G" ในการแมปของพวกเขา นี่เป็นเรื่องของการแสดงผลเท่านั้น อัลกอริทึมไม่สนใจมัน

พลังที่แท้จริงคือ BPE ระดับไบต์รองรับทุกภาษาบนโลก อักขระจีนแต่ละตัวใช้ 3 ไบต์ใน UTF-8 ภาษาญี่ปุ่นอาจใช้ 3-4 ไบต์ อาหรับ เทวนาครี และ emoji ก็เป็นเพียงลำดับไบต์ อัลกอริทึม BPE ค้นหารูปแบบในลำดับไบต์เหล่านี้ด้วยวิธีเดียวกับที่มันค้นหารูปแบบในไบต์ ASCII ภาษาอังกฤษ

### Pre-Tokenization

ก่อนที่ BPE จะแตะข้อความของคุณ คุณต้องแบ่งข้อความเป็นชิ้น ๆ ก่อน เพื่อป้องกันไม่ให้อัลกอริทึมการรวมสร้าง token ที่ข้ามขอบเขตคำ

GPT-2 ใช้ regex pattern ในการแบ่งข้อความ:

```
'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+
```

pattern นี้แบ่งที่ contraction ("don't" กลายเป็น "don" + "'t") คำที่มี space นำหน้าเป็นตัวเลือก ตัวเลข เครื่องหมายวรรคตอน และ whitespace space นำหน้าจะติดอยู่กับคำที่ตามมา ดังนั้น "the cat" จะกลายเป็น [" the", " cat"] ไม่ใช่ ["the", " ", "cat"]

Llama ใช้ SentencePiece ซึ่งไม่ใช้ regex เลย มันถือว่าสตรีมไบต์ดิบคือลำดับยาวหนึ่งเดียว และปล่อยให้อัลกอริทึม BPE หาขอบเขตเอง วิธีนี้ง่ายกว่า แต่ทำให้ BPE มีอิสระมากขึ้นในการสร้าง token ที่ข้ามคำ

ทางเลือกนี้สำคัญ regex ของ GPT-2 ป้องกันไม่ให้ tokenizer เรียนรู้ว่า "the" ท้ายคำหนึ่งกับ "the" ต้นของคำถัดไปควรรวมกัน SentencePiece อนุญาตให้ทำเช่นนั้น ซึ่งบางครั้งให้การบีบอัดที่มีประสิทธิภาพกว่า แต่ token อ่านแปลความได้น้อยลง

### Special Token

production tokenizer ทุกตัวสงวน token ID ไว้สำหรับ marker เชิงโครงสร้าง:

| Token | วัตถุประสงค์ | ใช้โดย |
|-------|---------|----------|
| `[BOS]` / `<s>` | จุดเริ่มต้นของลำดับ | Llama 3, GPT |
| `[EOS]` / `</s>` | จุดสิ้นสุดของลำดับ | ทุกโมเดล |
| `[PAD]` | padding สำหรับจัดแนว batch | BERT, T5 |
| `[UNK]` | unknown token (BPE ระดับไบต์กำจัดตัวนี้) | BERT, WordPiece |
| `<\|im_start\|>` | จุดเริ่มต้นของขอบเขตข้อความในแชต | ChatGPT, Qwen |
| `<\|im_end\|>` | จุดสิ้นสุดของขอบเขตข้อความในแชต | ChatGPT, Qwen |
| `<\|user\|>` | marker ของ user turn | Llama 3 |
| `<\|assistant\|>` | marker ของ assistant turn | Llama 3 |

Special token จะไม่ถูก BPE แบ่งเด็ดขาด มันถูกจับคู่แบบตรงตัวก่อนที่อัลกอริทึมการรวมจะทำงาน แทนด้วย ID คงที่ และข้อความที่อยู่รอบ ๆ จะถูก tokenize ตามปกติ

### Chat Template

นี่คือจุดที่คนส่วนใหญ่สับสน และจุดที่ implementation ส่วนใหญ่พัง

เมื่อคุณส่งข้อความไปยังโมเดลแชต API จะรับเป็นลิสต์ของข้อความ:

```
[
  {"role": "system", "content": "You are helpful."},
  {"role": "user", "content": "Hello"},
  {"role": "assistant", "content": "Hi there!"}
]
```

โมเดลไม่ได้เห็น JSON มันเห็นลำดับ token แบบแบน chat template แปลงข้อความให้เป็นลำดับแบบแบนนั้นโดยใช้ special token โมเดลแต่ละตัวทำแบบนี้ต่างกัน:

```
Llama 3:
<|begin_of_text|><|start_header_id|>system<|end_header_id|>

You are helpful.<|eot_id|><|start_header_id|>user<|end_header_id|>

Hello<|eot_id|><|start_header_id|>assistant<|end_header_id|>

Hi there!<|eot_id|>

ChatGPT:
<|im_start|>system
You are helpful.<|im_end|>
<|im_start|>user
Hello<|im_end|>
<|im_start|>assistant
Hi there!<|im_end|>
```

ถ้าใช้ template ผิด โมเดลจะให้ผลลัพธ์ที่ใช้ไม่ได้ มันถูกเทรนด้วยรูปแบบที่แน่นอนรูปแบบเดียว ความคลาดเคลื่อนใดก็ตาม ไม่ว่าจะเป็น newline ที่หายไป token ที่สลับตำแหน่ง หรือ space ที่เกินมา จะทำให้ input อยู่นอก training distribution

### ความเร็ว

Python ช้าเกินไปสำหรับการ tokenize ระดับ production

tiktoken (OpenAI) เขียนด้วย Rust และมี Python binding HuggingFace tokenizers ก็เป็น Rust เช่นกัน SentencePiece เป็น C++ เหล่านี้เร็วกว่า Python บริสุทธิ์ 10-100 เท่า

ให้เห็นภาพ: การ tokenize 15 ล้านล้าน token สำหรับ pre-training ของ Llama 3 ที่ความเร็ว 1 ล้าน token ต่อวินาที (Python ที่เร็วพอใช้) จะใช้เวลา 174 วัน ที่ 100 ล้าน token ต่อวินาที (Rust) ใช้เวลา 1.7 วัน

คุณกำลังสร้างด้วย Python เพื่อทำความเข้าใจอัลกอริทึม ใน production คุณจะใช้ implementation ที่ compile แล้ว และแตะเฉพาะ Python wrapper

```figure
weight-tying
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: การเข้ารหัสระดับไบต์

รากฐาน แปลง string ใดก็ได้ให้เป็นลำดับไบต์ แมปแต่ละไบต์ไปยังอักขระที่พิมพ์ได้เพื่อแสดงผล และย้อนกระบวนการกลับ

```python
def bytes_to_tokens(text):
    return list(text.encode("utf-8"))

def tokens_to_text(token_bytes):
    return bytes(token_bytes).decode("utf-8", errors="replace")
```

ทดสอบกับข้อความหลายภาษาเพื่อดูจำนวนไบต์:

```python
texts = [
    ("English", "hello"),
    ("Chinese", "你好"),
    ("Emoji", "🔥"),
    ("Mixed", "hello你好🔥"),
]

for label, text in texts:
    b = bytes_to_tokens(text)
    print(f"{label}: {len(text)} chars -> {len(b)} bytes -> {b}")
```

"hello" มี 5 ไบต์ "你好" มี 6 ไบต์ (ตัวละคร 3 ไบต์ต่อตัว) emoji ไฟร์มี 4 ไบต์ tokenizer ระดับไบต์ไม่สนว่าเป็นภาษาอะไร ไบต์ก็คือไบต์

### ขั้นที่ 2: Pre-Tokenizer ด้วย Regex

แบ่งข้อความเป็นชิ้นโดยใช้ regex pattern ของ GPT-2 แต่ละชิ้นจะถูก tokenize ด้วย BPE แยกกันโดยอิสระ

```python
import re

try:
    import regex
    GPT2_PATTERN = regex.compile(
        r"""'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+"""
    )
except ImportError:
    GPT2_PATTERN = re.compile(
        r"""'(?:[sdmt]|ll|ve|re)| ?[^\W\d_]+| ?\d+| ?(?:[^\s\w]|_)+|\s+(?!\S)|\s+"""
    )

def pre_tokenize(text):
    return [match.group() for match in GPT2_PATTERN.finditer(text)]
```

โมดูล `regex` รองรับ Unicode property escape (`\p{L}` สำหรับตัวอักษร, `\p{N}` สำหรับตัวเลข) โมดูล `re` ของ standard library ไม่รองรับ จึงใช้ fallback ที่สร้าง class เดียวกันจาก `\w`: `[^\W\d_]` จับตัวอักษร Unicode ใดก็ได้ และ `\d` จับตัวเลข Unicode ใดก็ได้ สำหรับ multilingual tokenizer ระดับ production ให้ติดตั้ง `regex`

ลองดู:

```python
print(pre_tokenize("Hello, world! Don't stop."))
# ['Hello', ',', ' world', '!', ' Don', "'t", ' stop', '.']
```

space นำหน้าจะติดอยู่กับคำที่ตามมา คำแรกไม่มี space นำหน้า ดังนั้นชิ้นของมันคือ `Hello` contraction แบ่งที่เครื่องหมายอะพอสทรอฟี เครื่องหมายวรรคตอนกลายเป็นชิ้นของตัวเอง BPE จะไม่รวม token ข้ามขอบเขตเหล่านี้เลย

### ขั้นที่ 3: BPE บนลำดับไบต์

อัลกอริทึมหลักจากบทเรียนที่ 01 แต่ตอนนี้ทำงานบนชิ้นที่ pre-tokenize แล้วแยกกันโดยอิสระ

```python
from collections import Counter

def get_byte_pairs(chunks):
    pairs = Counter()
    for chunk in chunks:
        byte_seq = list(chunk.encode("utf-8"))
        for i in range(len(byte_seq) - 1):
            pairs[(byte_seq[i], byte_seq[i + 1])] += 1
    return pairs

def apply_merge(byte_seq, pair, new_id):
    merged = []
    i = 0
    while i < len(byte_seq):
        if i < len(byte_seq) - 1 and byte_seq[i] == pair[0] and byte_seq[i + 1] == pair[1]:
            merged.append(new_id)
            i += 2
        else:
            merged.append(byte_seq[i])
            i += 1
    return merged
```

### ขั้นที่ 4: การจัดการ Special Token

special token ต้องการการจับคู่แบบตรงตัวและ ID คงที่ มันข้าม BPE ไปทั้งหมด

```python
class SpecialTokenHandler:
    def __init__(self):
        self.special_tokens = {}
        self.pattern = None

    def add_token(self, token_str, token_id):
        self.special_tokens[token_str] = token_id
        escaped = [re.escape(t) for t in sorted(self.special_tokens.keys(), key=len, reverse=True)]
        self.pattern = re.compile("|".join(escaped))

    def split_with_specials(self, text):
        if not self.pattern:
            return [(text, False)]
        parts = []
        last_end = 0
        for match in self.pattern.finditer(text):
            if match.start() > last_end:
                parts.append((text[last_end:match.start()], False))
            parts.append((match.group(), True))
            last_end = match.end()
        if last_end < len(text):
            parts.append((text[last_end:], False))
        return parts
```

### ขั้นที่ 5: คลาส Tokenizer ฉบับเต็ม

เชื่อมทุกอย่างเข้าด้วยกัน: normalize, แบ่งที่ special token, pre-tokenize, BPE merge และแมปเป็น ID

```python
import unicodedata

class ProductionTokenizer:
    def __init__(self):
        self.merges = {}
        self.vocab = {i: bytes([i]) for i in range(256)}
        self.special_handler = SpecialTokenHandler()
        self.next_id = 256

    def normalize(self, text):
        return unicodedata.normalize("NFKC", text)

    def train(self, text, num_merges):
        text = self.normalize(text)
        chunks = pre_tokenize(text)
        chunk_bytes = [list(chunk.encode("utf-8")) for chunk in chunks]

        for i in range(num_merges):
            pairs = Counter()
            for seq in chunk_bytes:
                for j in range(len(seq) - 1):
                    pairs[(seq[j], seq[j + 1])] += 1
            if not pairs:
                break
            best = max(pairs, key=pairs.get)
            new_id = self.next_id
            self.next_id += 1
            self.merges[best] = new_id
            self.vocab[new_id] = self.vocab[best[0]] + self.vocab[best[1]]
            chunk_bytes = [apply_merge(seq, best, new_id) for seq in chunk_bytes]

    def add_special_token(self, token_str):
        token_id = self.next_id
        self.next_id += 1
        self.special_handler.add_token(token_str, token_id)
        self.vocab[token_id] = token_str.encode("utf-8")
        return token_id

    def encode(self, text):
        text = self.normalize(text)
        parts = self.special_handler.split_with_specials(text)
        all_ids = []
        for part_text, is_special in parts:
            if is_special:
                all_ids.append(self.special_handler.special_tokens[part_text])
            else:
                for chunk in pre_tokenize(part_text):
                    byte_seq = list(chunk.encode("utf-8"))
                    for pair, new_id in self.merges.items():
                        byte_seq = apply_merge(byte_seq, pair, new_id)
                    all_ids.extend(byte_seq)
        return all_ids

    def decode(self, ids):
        byte_parts = []
        for token_id in ids:
            if token_id in self.vocab:
                byte_parts.append(self.vocab[token_id])
        return b"".join(byte_parts).decode("utf-8", errors="replace")

    def vocab_size(self):
        return len(self.vocab)
```

### ขั้นที่ 6: ทดสอบหลายภาษา

การทดสอบจริง ป้อนภาษาอังกฤษ จีน emoji และโค้ดเข้าไป

```python
corpus = (
    "The quick brown fox jumps over the lazy dog. "
    "The quick brown fox runs through the forest. "
    "Machine learning models process natural language. "
    "Deep learning transforms how we build software. "
    "def train(model, data): return model.fit(data) "
    "def predict(model, x): return model(x) "
)

tok = ProductionTokenizer()
tok.train(corpus, num_merges=50)

bos = tok.add_special_token("<|begin|>")
eos = tok.add_special_token("<|end|>")

test_texts = [
    "The quick brown fox.",
    "你好世界",
    "Hello 🌍 World",
    "def foo(x): return x + 1",
    f"<|begin|>Hello<|end|>",
]

for text in test_texts:
    ids = tok.encode(text)
    decoded = tok.decode(ids)
    print(f"Input:   {text}")
    print(f"Tokens:  {len(ids)} ids")
    print(f"Decoded: {decoded}")
    print()
```

อักขระจีนแต่ละตัวให้ 3 ไบต์ emoji ให้ 4 ไบต์ ไม่มีอันไหนทำให้ tokenizer พัง และไม่มีอันไหนให้ unknown token นั่นคือพลังของ BPE ระดับไบต์

## ลงมือใช้งาน (Use It)

### เปรียบเทียบ Tokenizer จริง

โหลด tokenizer จริงจาก Llama 3, GPT-4 และ Mistral ดูว่าแต่ละตัวจัดการย่อหน้าหลายภาษาเดียวกันอย่างไร

```python
import tiktoken

gpt4_enc = tiktoken.get_encoding("cl100k_base")

test_paragraph = "Machine learning is powerful. 机器学习很强大。 L'apprentissage automatique est puissant. 🤖💪"

tokens = gpt4_enc.encode(test_paragraph)
pieces = [gpt4_enc.decode([t]) for t in tokens]
print(f"GPT-4 ({len(tokens)} tokens): {pieces}")
```

```python
from transformers import AutoTokenizer

llama_tok = AutoTokenizer.from_pretrained("meta-llama/Meta-Llama-3-8B")
mistral_tok = AutoTokenizer.from_pretrained("mistralai/Mistral-7B-v0.1")

for name, tok in [("Llama 3", llama_tok), ("Mistral", mistral_tok)]:
    tokens = tok.encode(test_paragraph)
    pieces = tok.convert_ids_to_tokens(tokens)
    print(f"{name} ({len(tokens)} tokens): {pieces[:20]}...")
```

คุณจะเห็นจำนวน token ที่ต่างกันสำหรับข้อความเดียวกัน Llama 3 ที่มี vocabulary 128K รวมรูปแบบที่พบบ่อยได้รุกกว่า GPT-4 ที่มี 100K อยู่ระหว่างกลาง Mistral ที่มี 32K ให้ token มากกว่า แต่มี embedding layer ที่เล็กกว่า

การแลกเปลี่ยนนี้เป็นอย่างเดิมเสมอ vocabulary ที่ใหญ่กว่าหมายถึงลำดับที่สั้นกว่า แต่มีพารามิเตอร์มากกว่า

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง prompt สำหรับการสร้างและดีบัก production tokenizer ดู `outputs/prompt-tokenizer-builder.md`
## แบบฝึกหัด (Exercises)

1. **ง่าย:** เพิ่มเมธอด `get_token_bytes(id)` ที่แสดงไบต์ดิบของ token ID ใดก็ได้ แล้วใช้เมธอดนี้ตรวจดูว่าโทเคนที่ถูกรวมบ่อยที่สุดของคุณจริง ๆ แทนอะไร
2. **ปานกลาง:** เขียน pre-tokenizer แบบ Llama ที่แยกตามช่องว่างและตัวเลข แต่คงช่องว่างนำหน้าไว้ จากนั้นเปรียบเทียบคำศัพท์ของมันกับวิธี regex ของ GPT-2 บนคอร์ปัสชุดเดียวกัน
3. **ยาก:** เพิ่มเมธอด chat template ที่รับลิสต์ของ `{"role": ..., "content": ...}` messages แล้วสร้างลำดับ token ที่ถูกต้องสำหรับรูปแบบแชตของ Llama 3 จากนั้นทดสอบกับการเขียนของ HuggingFace

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|----------------------|
| Byte-level BPE | "tokenizer ที่ทำงานบนไบต์" | BPE ที่ใช้คำศัพท์พื้นฐาน 256 ค่าไบต์ รองรับอินพุตใดก็ได้โดยไม่มี token ที่ไม่รู้จัก |
| Pre-tokenization | "การแยกก่อน BPE" | การแยกด้วย regex หรือกฎที่ป้องกันไม่ให้ BPE รวมข้ามขอบเขตคำ |
| NFKC normalization | "การทำความสะอาด Unicode" | Canonical decomposition ตามด้วย compatibility composition -- ligature "fi" กลายเป็น "fi" และ "A" แบบ fullwidth กลายเป็น "A" |
| Chat template | "วิธีที่ messages กลายเป็น token" | รูปแบบที่แน่นอนสำหรับแปลงลิสต์ของ role/content messages ให้เป็นลำดับ token แบบแบน -- เฉพาะโมเดล และต้องตรงกับรูปแบบตอนเทรน |
| Special tokens | "control tokens" | token ID ที่สงวนไว้และข้าม BPE -- [BOS], [EOS], [PAD], เครื่องหมายแชต -- ถูกจับคู่ตรงตัวก่อนการรวม |
| Fertility | "จำนวน token ต่อคำ" | อัตราส่วนของ output token ต่อคำใน input -- 1.3 สำหรับภาษาอังกฤษใน GPT-4, 2-3 สำหรับภาษาเกาหลี ยิ่งสูงยิ่งหมายถึงบริบทที่เสียไปโดยเปล่าประโยชน์ |
| tiktoken | "tokenizer ของ OpenAI" | การเขียน BPE ด้วย Rust พร้อม Python bindings -- เร็วกว่า Python ล้วน 10-100 เท่า |
| Merge table | "คำศัพท์" | ลิสต์เรียงลำดับของการรวม byte-pair ที่เรียนรู้ระหว่างการเทรน -- นี่คือความรู้ที่ tokenizer เรียนรู้มาจริง ๆ |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [ซอร์สโค้ด OpenAI tiktoken](https://github.com/openai/tiktoken) -- การเขียน BPE ด้วย Rust ที่ GPT-3.5/4 ใช้
- ไลบรารี tokenizer ของ HuggingFace](https://github.com/huggingface/tokenizers) -- ไลบรารี tokenizer ที่เขียนด้วย Rust รองรับ BPE, WordPiece, Unigram
- เปเปอร์ Llama 3 (Meta, 2024)](https://arxiv.org/abs/2407.21783) -- รายละเอียดเกี่ยวกับคำศัพท์ 128K และการเทรน tokenizer
- SentencePiece (Kudo & Richardson, 2018)](https://arxiv.org/abs/1808.06226) -- การตัดโทเคนที่ไม่ขึ้นกับภาษา
- ซอร์สโค้ด tokenizer ของ GPT-2](https://github.com/openai/gpt-2/blob/master/src/encoder.py) -- การแมปจากไบต์ไปยัง Unicode ดั้งเดิม
