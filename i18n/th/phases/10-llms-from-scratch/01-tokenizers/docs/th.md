# Tokenizers: BPE, WordPiece, SentencePiece

> tokenizer แปลงข้อความให้เป็นจำนวนเต็มที่ language model อ่าน และเป็นตัวกำหนดว่าจำนวนเต็มเหล่านั้นจะพาความหมายไปด้วยหรือทิ้งความหมายไปเปล่าๆ BPE tokenizer เริ่มจากอักขระเดี่ยวหรือ byte แล้วรวมคู่ที่ปรากฏติดกันบ่อยที่สุดซ้ำไปเรื่อยๆ จนคลังคำ (vocabulary) มีขนาดตามเป้าหมาย ในบทเรียนนี้คุณจะเขียน BPE ตั้งแต่ศูนย์ เขียนกฎการรวมของ WordPiece เป็นแบบฝึกหัด และเรียนรู้ว่า Unigram tokenization ตัดคลังคำออกแทนการรวม

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 05 (NLP Foundations)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน BPE tokenization ตั้งแต่ศูนย์ เขียนกฎการรวมของ WordPiece เป็นแบบฝึกหัด และเปรียบเทียบทั้งสองกับ Unigram ซึ่งตัดคลังคำออกแทนการรวม
- อธิบายว่าขนาดของคลังคำส่งผลต่อประสิทธิภาพของโมเดลอย่างไร: เล็กเกินไปทำให้ลำดับยาว ใหญ่เกินไปทำให้พารามิเตอร์ของ embedding สูญเปล่า
- วิเคราะห์ tokenization artifacts ข้ามภาษาและโค้ด ระบุจุดที่ tokenizer แต่ละตัวพังลง
- ใช้ไลบรารี tiktoken และ sentencepiece เพื่อ tokenize ข้อความ และตรวจสอบ token ID ที่ได้

## ปัญหา (The Problem)

LLM ของคุณไม่ได้อ่านภาษาอังกฤษ มันไม่ได้อ่านภาษาใดเลย มันอ่านตัวเลข

ช่องว่างระหว่าง "Hello, world!" กับ [15496, 11, 995, 0] คือ tokenizer ทุกคำ ทุกช่องว่าง และทุกเครื่องหมายวรรคตอนต้องถูกแปลงเป็นจำนวนเต็มก่อนที่โมเดลจะประมวลผลได้ การแปลงนี้ไม่เป็นกลาง มันฝังสมมติฐานลงในโมเดลซึ่งแก้ทีหลังไม่ได้

ถ้าทำพลาด โมเดลของคุณจะเสียความสามารถไปกับการเข้ารหัสคำทั่วไปด้วยหลาย token เช่น "unfortunately" กลายเป็นสี่ token แทนที่จะเป็นหนึ่ง context window 128K ของคุณจะหดลง 75% สำหรับข้อความที่มีคำหลายพยางค์มาก แต่ถ้าทำถูก context window เดิมจะรองรับความหมายได้มากขึ้นเป็นสองเท่า ความต่างระหว่าง "โมเดลนี้เขียนโค้ดได้ดี" กับ "โมเดลนี้สะดุดกับ Python" มักขึ้นอยู่กับวิธีที่ tokenizer ถูกเทรน

ทุกครั้งที่คุณเรียก API ของ GPT-4 หรือ Claude จะคิดราคาเป็นต่อ token ทุก token ที่โมเดลสร้างขึ้นก็มีต้นทุนการคำนวณ ยิ่ง output ใช้ token น้อยเท่าไร inference แบบ end-to-end ก็ยิ่งเร็วขึ้นเท่านั้น Tokenization ไม่ใช่ขั้นตอนเตรียมข้อมูลธรรมดา แต่เป็นส่วนหนึ่งของสถาปัตยกรรม

## แนวคิด (The Concept)

### สามแนวทางที่ล้มเหลว (และหนึ่งแนวทางที่ชนะ)

มีสามวิธีที่ชัดเจนในการแปลงข้อความเป็นตัวเลข สองในนั้นใช้ไม่ได้เมื่อขยายขนาด

**Word-level tokenization** แบ่งข้อความตามช่องว่างและเครื่องหมายวรรคตอน "The cat sat" กลายเป็น ["The", "cat", "sat"] ง่ายมาก แต่คำอย่าง "tokenization" หรือ "GPT-4o" หรือคำประสมภาษาเยอรมันอย่าง "Geschwindigkeitsbegrenzung" ล่ะ? Word-level ต้องใช้คลังคำขนาดมหาศาลเพื่อครอบคลุมทุกคำในทุกภาษา พลาดแค่คำเดียวก็จะได้ token `[UNK]` ที่น่ากลัว ซึ่งเป็นวิธีที่โมเดลบอกว่า "ฉันไม่รู้ว่านี่คืออะไร" เฉพาะภาษาอังกฤษก็มีรูปคำมากกว่าหนึ่งล้านรูป ถ้าเพิ่มโค้ด URL สัญกรณ์วิทยาศาสตร์ และอีกกว่า 100 ภาษา คุณจะต้องใช้คลังคำที่ไม่มีที่สิ้นสุด

**Character-level tokenization** ไปในทิศทางตรงข้าม "hello" กลายเป็น ["h", "e", "l", "l", "o"] คลังคำเล็กมาก (ไม่กี่ร้อยอักขระ) และไม่มี unknown token เลย แต่ลำดับจะยาวมาก ประโยคที่เป็น 10 token ระดับคำจะกลายเป็น 50 token ระดับอักขระ โมเดลต้องเรียนรู้ว่า "t", "h", "e" รวมกันหมายถึง "the" ซึ่งเป็นการใช้ความจุของ attention ไปกับสิ่งที่มนุษย์เรียนรู้ได้ตั้งแต่อายุสามขวบ

**Subword tokenization** หาจุดสมดุลได้ คำทั่วไปคงเป็นชิ้นเดียว: "the" คือหนึ่ง token คำที่พบไม่บ่อยแตกออกเป็นชิ้นส่วนที่มีความหมาย: "unhappiness" กลายเป็น ["un", "happi", "ness"] คลังคำมีขนาดที่จัดการได้ (30K ถึง 128K token) ลำดับยังสั้น และ unknown token แทบหายไป เพราะทุกคำสร้างจากชิ้นส่วน subword ได้

LLM สมัยใหม่ทุกตัวใช้ subword tokenization GPT-2, GPT-4, BERT, Llama 3, Claude ใช้ทั้งหมด คำถามคือใช้อัลกอริทึมไหน

```mermaid
graph TD
    A["Text: 'unhappiness'"] --> B{"Tokenization Strategy"}
    B -->|Word-level| C["['unhappiness']\n1 token if in vocab\n[UNK] if not"]
    B -->|Character-level| D["['u','n','h','a','p','p','i','n','e','s','s']\n11 tokens"]
    B -->|Subword BPE| E["['un','happi','ness']\n3 tokens"]

    style C fill:#ff6b6b,color:#fff
    style D fill:#ffa500,color:#fff
    style E fill:#51cf66,color:#fff
```

### BPE: Byte Pair Encoding

BPE คืออัลกอริทึมการบีบอัดแบบ greedy ที่นำมาใช้กับ tokenization แนวคิดนี้เรียบง่ายพอจะเขียนลงบัตรดัชนีได้

เริ่มจากอักขระแต่ละตัว นับทุกคู่ที่อยู่ติดกันในคอร์ปัสที่ใช้เทรน รวมคู่ที่ปรากฏบ่อยที่สุดเป็น token ใหม่ แล้วทำซ้ำจนถึงขนาดคลังคำที่ต้องการ

```figure
tokenizer-bpe
```

นี่คือ BPE ที่ทำงานบนคอร์ปัสเล็กๆ ที่มีคำว่า "lower", "lowest" และ "newest":

```
Corpus (with word frequencies):
  "lower"  x5
  "lowest" x2
  "newest" x6

Step 0 -- Start with characters:
  l o w e r       (x5)
  l o w e s t     (x2)
  n e w e s t     (x6)

Step 1 -- Count adjacent pairs:
  (e,s): 8    (s,t): 8    (l,o): 7    (o,w): 7
  (w,e): 13   (e,r): 5    (n,e): 6    ...

Step 2 -- Merge most frequent pair (w,e) -> "we":
  l o we r        (x5)
  l o we s t      (x2)
  n e we s t      (x6)

Step 3 -- Recount and merge (e,s) -> "es":
  l o we r        (x5)
  l o we s t      (x2)    <- 'es' only forms from 'e'+'s', not 'we'+'s'
  n e we s t      (x6)    <- wait, the 'e' before 'we' and 's' after 'we'

Actually tracking this precisely:
  After "we" merge, remaining pairs:
  (l,o): 7   (o,we): 7   (we,r): 5   (we,s): 8
  (s,t): 8   (n,e): 6    (e,we): 6

Step 3 -- Merge (we,s) -> "wes" or (s,t) -> "st" (tied at 8, pick first):
  Merge (we,s) -> "wes":
  l o we r        (x5)
  l o wes t       (x2)
  n e wes t       (x6)

Step 4 -- Merge (wes,t) -> "west":
  l o we r        (x5)
  l o west        (x2)
  n e west        (x6)

...continue until target vocab size reached.
```

ตารางการรวมคือตัว tokenizer เมื่อต้องเข้ารหัสข้อความใหม่ ให้ใช้การรวมตามลำดับที่เรียนรู้มา คอร์ปัสที่ใช้เทรนเป็นตัวกำหนดว่าการรวมใดมีอยู่ และการเลือกนั้นจะกำหนดสิ่งที่โมเดลเห็นไปตลอด

```mermaid
graph LR
    subgraph Training["BPE Training Loop"]
        direction TB
        T1["Start: character vocabulary"] --> T2["Count all adjacent pairs"]
        T2 --> T3["Merge most frequent pair"]
        T3 --> T4["Add merged token to vocab"]
        T4 --> T5{"Reached target\nvocab size?"}
        T5 -->|No| T2
        T5 -->|Yes| T6["Done: save merge table"]
    end
```

### Byte-Level BPE (GPT-2, GPT-3, GPT-4)

BPE มาตรฐานทำงานบนอักขระ Unicode ส่วน byte-level BPE ทำงานบน byte ดิบ (0-255) ทำให้ได้คลังคำฐานขนาด 256 พอดี รองรับทุกภาษาและทุก encoding และไม่มีทางเกิด unknown token

GPT-2 นำแนวทางนี้มาใช้ คลังคำฐานครอบคลุมทุก byte ที่เป็นไปได้ และการรวมของ BPE ต่อยอดจากตรงนั้น ไลบรารี tiktoken ของ OpenAI ใช้ byte-level BPE ด้วยขนาดคลังคำดังนี้:

- GPT-2: 50,257 token
- GPT-3.5/GPT-4: ~100,256 token (encoding cl100k_base)
- GPT-4o: 200,019 token (encoding o200k_base)

### WordPiece (BERT)

WordPiece ดูคล้าย BPE แต่เลือกการรวมต่างออกไป แทนที่จะใช้ความถี่ดิบ มันจะเพิ่มความน่าจะเป็นของข้อมูลที่ใช้เทรนให้สูงสุด:

```
BPE merge criterion:      count(A, B)
WordPiece merge criterion: count(AB) / (count(A) * count(B))
```

BPE ถามว่า "คู่ไหนปรากฏบ่อยที่สุด" ส่วน WordPiece ถามว่า "คู่ไหนปรากฏด้วยกันบ่อยกว่าที่ควรจะเป็นโดยบังเอิญ" ความต่างเล็กน้อยนี้ทำให้ได้คลังคำที่ต่างกัน WordPiece ชอบการรวมที่การเกิดร่วมกันน่าแปลกใจ ไม่ใช่แค่การรวมที่พบบ่อย

WordPiece ยังใช้คำนำหน้า "##" สำหรับ subword ที่เป็นส่วนต่อเนื่อง:

```
"unhappiness" -> ["un", "##happi", "##ness"]
"embedding"   -> ["em", "##bed", "##ding"]
```

คำนำหน้า "##" บอกคุณว่าชิ้นนี้เป็นส่วนต่อของ token ก่อนหน้า BERT ใช้ WordPiece กับคลังคำขนาด 30,522 token ทุก BERT variant ได้แก่ DistilBERT และอื่นๆ ก็ใช้ WordPiece tokenizer ของ RoBERTa จริงๆ เป็น BPE แต่ตัว BERT เองเป็น WordPiece

### SentencePiece (Llama, T5)

SentencePiece มองอินพุตเป็นสตรีมอักขระ Unicode ดิบ รวมถึงช่องว่างด้วย ไม่มีขั้นตอน pre-tokenization และไม่มีกฎเฉพาะภาษาเรื่องขอบเขตคำ ทำให้เป็นอิสระจากภาษาอย่างแท้จริง ใช้ได้กับภาษาจีน ญี่ปุ่น ไทย และภาษาอื่นๆ ที่ไม่ได้แยกคำด้วยช่องว่าง

SentencePiece รองรับสองอัลกอริทึม:
- **BPE mode**: ตรรกะการรวมเหมือน BPE มาตรฐาน ใช้กับลำดับอักขระดิบ
- **Unigram mode**: เริ่มจากคลังคำขนาดใหญ่ แล้วค่อยๆ ตัด token ที่กระทบความน่าจะเป็นรวมน้อยที่สุดออกไป เป็นสิ่งที่ตรงข้ามกับ BPE คือตัดแทนการรวม

Llama 2 ใช้ SentencePiece BPE กับคลังคำ 32,000 token ส่วน T5 ใช้ SentencePiece Unigram กับ 32,000 token หมายเหตุ: Llama 3 เปลี่ยนไปใช้ byte-level BPE tokenizer ที่อิงกับ tiktoken โดยมี 128,256 token

### ข้อแลกเปลี่ยนของขนาดคลังคำ

นี่คือการตัดสินใจทางวิศวกรรมจริงที่มีผลลัพธ์วัดได้

```mermaid
graph LR
    subgraph Small["Small Vocab (32K)\ne.g., BERT, T5"]
        S1["More tokens per text"]
        S2["Longer sequences"]
        S3["Smaller embedding matrix"]
        S4["Better rare-word handling"]
    end
    subgraph Large["Large Vocab (128K+)\ne.g., Llama 3, GPT-4o"]
        L1["Fewer tokens per text"]
        L2["Shorter sequences"]
        L3["Larger embedding matrix"]
        L4["Faster inference"]
    end
```

ตัวเลขชัดเจน สำหรับคลังคำ 128K กับ embedding ขนาด 4,096 มิติ embedding matrix เพียงอย่างเดียวมี 128,000 x 4,096 = 524 ล้านพารามิเตอร์ ส่วนคลังคำ 32K มี 131 ล้านพารามิเตอร์ นั่นคือส่วนต่าง 400 ล้านพารามิเตอร์จากการเลือก tokenizer เพียงอย่างเดียว

แต่คลังคำที่ใหญ่กว่าบีบอัดข้อความได้แรงกว่า ย่อหน้าภาษาอังกฤษเดียวกันที่ใช้ 100 token ด้วยคลังคำ 32K อาจใช้เพียง 70 token ด้วยคลังคำ 128K ซึ่งหมายความว่ามี forward pass ระหว่าง generation น้อยลง 30% สำหรับโมเดลที่ให้บริการหลายล้านคำขอ นั่นคือการลดต้นทุนการคำนวณโดยตรง

แนวโน้มชัดเจนว่าขนาดคลังคำกำลังเพิ่มขึ้น GPT-2 ใช้ 50,257 GPT-4 ใช้ ~100K Llama 3 ใช้ 128K GPT-4o ใช้ 200K

| โมเดล | ขนาดคลังคำ | ประเภท tokenizer | จำนวน token เฉลี่ยต่อคำภาษาอังกฤษ |
|-------|-----------|----------------|---------------------------|
| BERT | 30,522 | WordPiece | ~1.4 |
| GPT-2 | 50,257 | Byte-level BPE | ~1.3 |
| Llama 2 | 32,000 | SentencePiece BPE | ~1.4 |
| GPT-4 | ~100,256 | Byte-level BPE | ~1.2 |
| Llama 3 | 128,256 | Byte-level BPE (tiktoken) | ~1.1 |
| GPT-4o | 200,019 | Byte-level BPE | ~1.0 |

### ภาษีของภาษาหลากหลาย

tokenizer ที่เทรนส่วนใหญ่ด้วยภาษาอังกฤษจะทำงานกับภาษาอื่นได้แย่มาก ข้อความภาษาเกาหลีใน tokenizer ของ GPT-2 เฉลี่ย 2-3 token ต่อคำ ภาษาจีนอาจแย่กว่านั้น ซึ่งหมายความว่าผู้ใช้ที่พูดภาษาเกาหลีมี context window ที่จริงๆ แล้วเล็กกว่าผู้ใช้ภาษาอังกฤษครึ่งหนึ่ง ทั้งที่จ่ายราคาเท่ากันแต่ได้ข้อมูลน้อยกว่าต่อความหนาแน่น

นี่คือเหตุผลที่ Llama 3 เพิ่มคลังคำจาก 32K เป็น 128K ยิ่งมี token ที่สงวนไว้สำหรับอักษรที่ไม่ใช่ภาษาอังกฤษมากเท่าไร การบีบอัดข้ามภาษาก็ยิ่งเป็นธรรมมากขึ้น

```figure
tokenizer-tradeoff
```
## สร้างเอง (Build It)

### Step 1: Character-Level Tokenizer

เริ่มจากพื้นฐาน tokenizer ระดับตัวอักษรจะจับคู่แต่ละตัวอักษรกับ Unicode code point ของมัน ไม่ต้องเทรนอะไร ไม่มี unknown token มีแค่การ mapping ตรงๆ

```python
class CharTokenizer:
    def encode(self, text):
        return [ord(c) for c in text]

    def decode(self, tokens):
        return "".join(chr(t) for t in tokens)
```

"hello" กลายเป็น [104, 101, 108, 108, 111] ทุกตัวอักษรคือ token ของตัวเอง นี่คือ baseline ที่เราจะพัฒนาต่อจากนี้

### Step 2: BPE Tokenizer from Scratch

การ implement จริง เราจะเทรนบน raw bytes (เหมือน GPT-2) นับคู่ที่ปรากฏบ่อย merge คู่ที่ถี่ที่สุด และบันทึกทุก merge ตามลำดับ merge table นี่แหละคือ tokenizer

```python
from collections import Counter

class BPETokenizer:
    def __init__(self):
        self.merges = {}
        self.vocab = {}

    def _get_pairs(self, tokens):
        pairs = Counter()
        for i in range(len(tokens) - 1):
            pairs[(tokens[i], tokens[i + 1])] += 1
        return pairs

    def _merge_pair(self, tokens, pair, new_token):
        merged = []
        i = 0
        while i < len(tokens):
            if i < len(tokens) - 1 and tokens[i] == pair[0] and tokens[i + 1] == pair[1]:
                merged.append(new_token)
                i += 2
            else:
                merged.append(tokens[i])
                i += 1
        return merged

    def train(self, text, num_merges):
        tokens = list(text.encode("utf-8"))
        self.vocab = {i: bytes([i]) for i in range(256)}

        for i in range(num_merges):
            pairs = self._get_pairs(tokens)
            if not pairs:
                break
            best_pair = max(pairs, key=pairs.get)
            new_token = 256 + i
            tokens = self._merge_pair(tokens, best_pair, new_token)
            self.merges[best_pair] = new_token
            self.vocab[new_token] = self.vocab[best_pair[0]] + self.vocab[best_pair[1]]

        return self

    def encode(self, text):
        tokens = list(text.encode("utf-8"))
        for pair, new_token in self.merges.items():
            tokens = self._merge_pair(tokens, pair, new_token)
        return tokens

    def decode(self, tokens):
        byte_sequence = b"".join(self.vocab[t] for t in tokens)
        return byte_sequence.decode("utf-8", errors="replace")
```

แกนหลักของการเทรน BPE คือ นับคู่ merge ผู้ชนะ แล้วทำซ้ำ ทุกการ merge ช่วยลดจำนวน token ทั้งหมด หลังจาก `num_merges` รอบ vocabulary จะขยายจาก 256 (base bytes) เป็น 256 + num_merges

การ encode ใช้ merge ตามลำดับที่เรียนรู้มาเป๊ะๆ ลำดับนี้สำคัญ ถ้า merge 1 สร้าง "th" และ merge 5 สร้าง "the" การ encode ต้องใช้ merge 1 ก่อน เพื่อให้ "the" ประกอบจาก "th" + "e" ใน merge 5 ได้

การ decode เป็นกระบวนการย้อนกลับ คือ ค้นหาแต่ละ token ID ใน vocabulary นำ bytes มาต่อกัน แล้ว decode เป็น UTF-8

### Step 3: Encode and Decode Roundtrip

```python
corpus = (
    "The cat sat on the mat. The cat ate the rat. "
    "The dog sat on the log. The dog ate the frog. "
    "Natural language processing is the study of how computers "
    "understand and generate human language. "
    "Tokenization is the first step in any NLP pipeline."
)

tokenizer = BPETokenizer()
tokenizer.train(corpus, num_merges=40)

test_sentences = [
    "The cat sat on the mat.",
    "Natural language processing",
    "tokenization pipeline",
    "unhappiness",
]

for sentence in test_sentences:
    encoded = tokenizer.encode(sentence)
    decoded = tokenizer.decode(encoded)
    raw_bytes = len(sentence.encode("utf-8"))
    ratio = len(encoded) / raw_bytes
    print(f"'{sentence}'")
    print(f"  Tokens: {len(encoded)} (from {raw_bytes} bytes) -- ratio: {ratio:.2f}")
    print(f"  Roundtrip: {'PASS' if decoded == sentence else 'FAIL'}")
```

compression ratio บอกว่า tokenizer มีประสิทธิภาพแค่ไหน ค่า ratio 0.50 หมายความว่า tokenizer บีบข้อความให้เหลือจำนวน token เท่ากับครึ่งหนึ่งของจำนวน raw bytes ค่ายิ่งต่ำยิ่งดี บนcorpus ที่ใช้เทรน ratio จะดี แต่กับข้อความนอกการกระจาย อย่างคำว่า "unhappiness" (ซึ่งไม่มีใน corpus) ratio จะแย่กว่า เพราะ tokenizer ต้อง fallback ไปใช้การ encode ระดับตัวอักษรสำหรับรูปแบบที่ไม่เคยเห็น

### Step 4: Compare with tiktoken

```python
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")

texts = [
    "The cat sat on the mat.",
    "unhappiness",
    "Hello, world!",
    "def fibonacci(n): return n if n < 2 else fibonacci(n-1) + fibonacci(n-2)",
    "Geschwindigkeitsbegrenzung",
]

for text in texts:
    our_tokens = tokenizer.encode(text)
    tiktoken_tokens = enc.encode(text)
    tiktoken_pieces = [enc.decode([t]) for t in tiktoken_tokens]
    print(f"'{text}'")
    print(f"  Our BPE:   {len(our_tokens)} tokens")
    print(f"  tiktoken:  {len(tiktoken_tokens)} tokens -> {tiktoken_pieces}")
```

tiktoken ใช้อัลกอริทึมเดียวกันทุกประการ แต่เทรนด้วยข้อความหลายร้อยกิกะไบต์และ 100,000 merges อัลกอริทึมเหมือนกัน ความต่างอยู่ที่ข้อมูลเทรนและจำนวน merge tokenizer ของคุณที่เทรนบนหนึ่งย่อหน้าด้วย 40 merges สู้ 100K merges ของ tiktoken บน corpus ขนาดใหญ่ไม่ได้ แต่กลไกเหมือนกัน

### Step 5: Vocabulary Analysis

```python
def analyze_vocabulary(tokenizer, test_texts):
    total_tokens = 0
    total_chars = 0
    token_usage = Counter()

    for text in test_texts:
        encoded = tokenizer.encode(text)
        total_tokens += len(encoded)
        total_chars += len(text)
        for t in encoded:
            token_usage[t] += 1

    print(f"Vocabulary size: {len(tokenizer.vocab)}")
    print(f"Total tokens across all texts: {total_tokens}")
    print(f"Total characters: {total_chars}")
    print(f"Avg tokens per character: {total_tokens / total_chars:.2f}")

    print(f"\nMost used tokens:")
    for token_id, count in token_usage.most_common(10):
        token_bytes = tokenizer.vocab[token_id]
        display = token_bytes.decode("utf-8", errors="replace")
        print(f"  Token {token_id:4d}: '{display}' (used {count} times)")

    unused = [t for t in tokenizer.vocab if t not in token_usage]
    print(f"\nUnused tokens: {len(unused)} out of {len(tokenizer.vocab)}")
```

ผลนี้เผยให้เห็นการกระจายแบบ Zipf ใน vocabulary ของคุณ มี token จำนวนน้อยที่ครองการใช้งาน (ช่องว่าง, "the", "e") ส่วน token ส่วนใหญ่แทบไม่ถูกใช้เลย tokenizer ระดับ production จึงปรับให้เหมาะกับการกระจายนี้ รูปแบบที่พบบ่อยได้ token ID ที่สั้น ส่วนรูปแบบที่พบน้อยใช้การแทนที่ยาวกว่า

## ใช้งาน (Use It)

scratch BPE ของคุณใช้งานได้แล้ว ทีนี้มาดูหน้าตาของเครื่องมือระดับ production กัน

### tiktoken (OpenAI)

```python
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")

text = "Tokenizers convert text to integers"
tokens = enc.encode(text)
print(f"Tokens: {tokens}")
print(f"Pieces: {[enc.decode([t]) for t in tokens]}")
print(f"Roundtrip: {enc.decode(tokens)}")
```

tiktoken เขียนด้วย Rust พร้อม Python bindings มันสามารถ encode ได้หลายล้าน token ต่อวินาที เป็นอัลกอริทึม BPE เดียวกัน แต่เป็นการ implement ระดับอุตสาหกรรม

### Hugging Face tokenizers

```python
from tokenizers import Tokenizer
from tokenizers.models import BPE
from tokenizers.trainers import BpeTrainer
from tokenizers.pre_tokenizers import ByteLevel

tokenizer = Tokenizer(BPE())
tokenizer.pre_tokenizer = ByteLevel()

trainer = BpeTrainer(vocab_size=1000, special_tokens=["<pad>", "<eos>", "<unk>"])
tokenizer.train(["corpus.txt"], trainer)

output = tokenizer.encode("The cat sat on the mat.")
print(f"Tokens: {output.tokens}")
print(f"IDs: {output.ids}")
```

library tokenizers ของ Hugging Face ก็เขียนด้วย Rust เบื้องหลังเช่นกัน มันเทรน BPE บน corpus ระดับกิกะไบต์ได้ในไม่กี่วินาที นี่คือสิ่งที่คุณใช้เมื่อต้องเทรน โมเดลของตัวเอง

### Loading Llama's Tokenizer

```python
from transformers import AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B")

text = "Tokenizers are the unsung heroes of LLMs"
tokens = tokenizer.encode(text)
print(f"Token IDs: {tokens}")
print(f"Tokens: {tokenizer.convert_ids_to_tokens(tokens)}")
print(f"Vocab size: {tokenizer.vocab_size}")

multilingual = ["Hello world", "Hola mundo", "Bonjour le monde"]
for text in multilingual:
    ids = tokenizer.encode(text)
    print(f"'{text}' -> {len(ids)} tokens")
```

vocabulary 128K ของ Llama 3 บีบข้อความที่ไม่ใช่ภาษาอังกฤษได้ดีกว่า vocabulary 50K ของ GPT-2 อย่างมีนัยสำคัญ คุณตรวจสอบได้เองโดย encode ประโยคเดียวกันในหลายภาษาแล้วนับจำนวน token

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/prompt-tokenizer-analyzer.md` ซึ่งเป็น prompt ที่นำกลับมาใช้ซ้ำได้ เพื่อวิเคราะห์ประสิทธิภาพการทำ tokenization ของข้อความและโมเดลคู่ใดก็ได้ ป้อนตัวอย่างข้อความเข้าไป แล้วมันจะบอกว่า tokenizer ของโมเดลใดจัดการข้อความนั้นได้ดีที่สุด

## แบบฝึกหัด (Exercises)

1. แก้ไข BPE tokenizer ให้พิมพ์ vocabulary ออกมาในแต่ละขั้นตอนของการ merge ดูว่า "t" + "h" กลายเป็น "th" แล้ว "th" + "e" กลายเป็น "the" ได้อย่างไร ติดตามว่าคำภาษาอังกฤษที่พบบ่อยถูกประกอบขึ้นทีละชิ้นอย่างไร

2. เพิ่ม special tokens (`<pad>`, `<eos>`, `<unk>`) ให้กับ BPE tokenizer กำหนด ID เป็น 0, 1, 2 และเลื่อน token อื่นทั้งหมดให้สอดคล้อง implement ขั้นตอน pre-tokenization ที่แบ่งตาม whitespace ก่อนรัน BPE

3. implement เกณฑ์การ merge ของ WordPiece (ใช้ likelihood ratio แทนความถี่) เทรนทั้ง BPE และ WordPiece บน corpus เดียวกันด้วยจำนวน merge เท่ากัน เปรียบเทียบ vocabulary ที่ได้ อันไหนให้ subword ที่มีความหมางทางภาษาศาสตร์มากกว่ากัน

4. สร้าง benchmark ประสิทธิภาพของ tokenizer หลายภาษา เลือกประโยค 10 ประโยคในภาษาอังกฤษ สเปน จีน เกาหลี และอาหรับ ทำ tokenization แต่ละประโยคด้วย tiktoken (cl100k_base) แล้ววัดค่าเฉลี่ย token ต่อตัวอักษร ระบุ "multilingual tax" ของแต่ละภาษาเป็นตัวเลข

5. เทรน BPE tokenizer ของคุณบน corpus ที่ใหญ่ขึ้น (ดาวน์โหลดบทความจาก Wikipedia มาหนึ่งบทความ) ปรับจำนวน merge ให้ได้ compression ratio ที่ต่างจาก tiktoken บนข้อความเดียวกันไม่เกิน 10% ขั้นตอนนี้บังคับให้คุณเข้าใจความสัมพันธ์ระหว่างขนาด corpus จำนวน merge และคุณภาพของการบีบอัด

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Token | "A word" | A unit in the model's vocabulary -- could be a character, subword, word, or multi-word chunk |
| BPE | "Some compression thing" | Byte Pair Encoding -- iteratively merge the most frequent adjacent pair of tokens until the target vocabulary size is reached |
| WordPiece | "BERT's tokenizer" | Like BPE but merges maximize the likelihood ratio count(AB)/(count(A)*count(B)) instead of raw frequency |
| SentencePiece | "A tokenizer library" | A language-agnostic tokenizer that operates on raw Unicode without pre-tokenization, supporting BPE and Unigram algorithms |
| Vocabulary size | "How many words it knows" | The total number of unique tokens: GPT-2 has 50,257, BERT has 30,522, Llama 3 has 128,256 |
| Fertility | "Not a tokenizer term" | Average number of tokens per word -- measures tokenizer efficiency across languages (1.0 is perfect, 3.0 means the model works three times harder) |
| Byte-level BPE | "GPT's tokenizer" | BPE operating on raw bytes (0-255) instead of Unicode characters, guaranteeing no unknown tokens for any input |
| Merge table | "The tokenizer file" | Ordered list of pair merges learned during training -- this IS the tokenizer, and order matters |
| Pre-tokenization | "Splitting on spaces" | Rules applied before subword tokenization: whitespace splitting, digit separation, punctuation handling |
| Compression ratio | "How efficient the tokenizer is" | Tokens produced divided by input bytes -- lower means better compression and faster inference |

## อ่านเพิ่มเติม (Further Reading)

- [Sennrich et al., 2016 -- "Neural Machine Translation of Rare Words with Subword Units"](https://arxiv.org/abs/1508.07909) -- the paper that introduced BPE for NLP, turning a 1994 compression algorithm into the foundation of modern tokenization
- [Kudo & Richardson, 2018 -- "SentencePiece: A simple and language independent subword tokenizer"](https://arxiv.org/abs/1808.06226) -- language-agnostic tokenization that made multilingual models practical
- [OpenAI tiktoken repository](https://github.com/openai/tiktoken) -- production BPE implementation in Rust with Python bindings, used by GPT-3.5/4/4o
- [Hugging Face Tokenizers documentation](https://huggingface.co/docs/tokenizers) -- production-grade tokenizer training with Rust performance
