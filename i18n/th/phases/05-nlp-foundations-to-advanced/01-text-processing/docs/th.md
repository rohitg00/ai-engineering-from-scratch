# การประมวลผลข้อความ — Tokenization, Stemming, Lemmatization (Text Processing — Tokenization, Stemming, Lemmatization)

> ภาษาเป็นสิ่งต่อเนื่อง โมเดลเป็นสิ่งไม่ต่อเนื่อง การ preprocessing คือสะพานเชื่อมระหว่างสองสิ่งนี้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 2 · 14 (Naive Bayes)
**Time:** ~45 minutes

## ปัญหา (The Problem)

โมเดลอ่าน "The cats were running." ไม่ได้ มันอ่านได้แค่จำนวนเต็ม

ระบบ NLP ทุกระบบเริ่มต้นด้วยคำถามสามข้อเดิม คำเริ่มต้นตรงไหน รากของคำคืออะไร และเราจะจัดการกับ "run", "running", "ran" อย่างไร ให้ถือว่าเป็นสิ่งเดียวกันเมื่อมันช่วยได้ และให้ถือว่าต่างกันเมื่อมันไม่ช่วย

ถ้า tokenization ผิด โมเดลก็จะเรียนรู้จากข้อมูลขยะ ถ้า tokenizer ของคุณถือว่า `don't` เป็น token เดียว แต่ถือว่า `do n't` เป็นสอง token การกระจายของข้อมูลสำหรับการเทรนก็จะแตกเป็นสองส่วน ถ้า stemmer ของคุณยุบ `organization` และ `organ` ให้เป็น stem เดียวกัน topic modeling ก็จะพัง ถ้า lemmatizer ของคุณต้องใช้บริบทของ part-of-speech แต่คุณไม่ได้ส่งเข้าไป กริยาก็จะถูกมองเป็นคำนาม

บทเรียนนี้จะเขียนขั้นตอน preprocessing สามขั้นตอนขึ้นมาตั้งแต่ศูนย์ จากนั้นจะแสดงให้เห็นว่า NLTK และ spaCy ทำงานเดียวกันนี้อย่างไร เพื่อให้คุณเห็นข้อดีข้อเสียที่ต่างกัน

## แนวคิด (The Concept)

มีสามการทำงาน แต่ละอย่างมีหน้าที่และรูปแบบความล้มเหลวของตัวเอง

**Tokenization** แยกสตริงออกเป็น token คำว่า "token" ตั้งใจให้กว้าง เพราะระดับความละเอียดที่เหมาะสมขึ้นอยู่กับงาน ระดับคำสำหรับ NLP แบบดั้งเดิม ระดับ subword สำหรับ transformer ระดับตัวอักษรสำหรับภาษาที่ไม่มีช่องว่างคั่นคำ

**Stemming** ตัด suffix ด้วยกฎ เร็ว รุนแรง และไม่ฉลาด `running -> run` `organization -> organ` อันที่สองคือรูปแบบความล้มเหลว

**Lemmatization** ลดคำให้เหลือรูปในพจนานุกรมโดยใช้ความรู้ด้านไวยากรณ์ ช้ากว่าแต่แม่นยำกว่า ต้องใช้ตารางค้นหาหรือ morphological analyzer `ran -> run` (ต้องรู้ว่า "ran" เป็นรูปอดีตของ "run") `better -> good` (ต้องรู้รูปขั้นกว่า)

หลักการคร่าวๆ ใช้ stemming เมื่อความเร็วสำคัญและคุณยอมรับสัญญาณรบกวนได้ (การทำ search index การจำแนกแบบหยาบ) ใช้ lemmatization เมื่อความหมายสำคัญ (การตอบคำถาม semantic search และทุกอย่างที่ผู้ใช้จะอ่าน)

```figure
edit-distance
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: regex word tokenizer

tokenizer ที่ง่ายที่สุดและใช้ได้จริงคือการแยกตามอักขระที่ไม่ใช่ตัวอักษรหรือตัวเลข โดยเก็บเครื่องหมายวรรคตอนไว้เป็น token ของตัวเอง ไม่สมบูรณ์แบบ และไม่ใช่ขั้นสุดท้าย แต่รันได้ในบรรทัดเดียว

```python
import re

def tokenize(text):
    return re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?|[0-9]+|[^\sA-Za-z0-9]", text)
```

มีสามรูปแบบเรียงตามลำดับความสำคัญ คำที่มี apostrophe อยู่ภายในแบบไม่บังคับ (`don't` `it's`) ตัวเลขล้วน และอักขระเดี่ยวใดๆ ที่ไม่ใช่ช่องว่างและไม่ใช่ตัวอักษรหรือตัวเลข ให้เป็น token เดี่ยว (เครื่องหมายวรรคตอน)

```python
>>> tokenize("The cats weren't running at 3pm.")
['The', 'cats', "weren't", 'running', 'at', '3', 'pm', '.']
```

รูปแบบความล้มเหลวที่ควรสังเกต `3pm` ถูกแยกเป็น `['3', 'pm']` เพราะเราสลับไปมาระหว่างชุดตัวอักษรและชุดตัวเลข ใช้ได้ดีสำหรับงานส่วนใหญ่ แต่ URL อีเมล และ hashtag จะพังทั้งหมด สำหรับการใช้งานจริง ให้เพิ่มรูปแบบเฉพาะก่อนรูปแบบทั่วไป

### ขั้นที่ 2: Porter stemmer (เฉพาะ step 1a)

อัลกอริทึม Porter เต็มรูปแบบมีกฎห้าเฟส step 1a เพียงอย่างเดียวครอบคลุม suffix ภาษาอังกฤษที่พบบ่อยที่สุด และสอนรูปแบบของมันได้

```python
def stem_step_1a(word):
    if word.endswith("sses"):
        return word[:-2]
    if word.endswith("ies"):
        return word[:-2]
    if word.endswith("ss"):
        return word
    if word.endswith("s") and len(word) > 1:
        return word[:-1]
    return word
```

```python
>>> [stem_step_1a(w) for w in ["caresses", "ponies", "caress", "cats"]]
['caress', 'poni', 'caress', 'cat']
```

อ่านกฎจากบนลงล่าง กฎ `ies -> i` คือเหตุผลที่ได้ `ponies -> poni` ไม่ใช่ `pony` Porter ฉบับจริงมี step 1b ที่จะแก้เรื่องนี้ กฎแข่งขันกันเอง กฎที่อยู่ก่อนจะชนะ ลำดับสำคัญกว่ากฎใดกฎหนึ่งเสียอีก

### ขั้นที่ 3: lemmatizer แบบใช้ตารางค้นหา

Lemmatization ที่แท้จริงต้องใช้ morphology ฉบับสอนที่ทำได้จริงใช้ตาราง lemma ขนาดเล็กและ fallback

```python
LEMMA_TABLE = {
    ("running", "VERB"): "run",
    ("ran", "VERB"): "run",
    ("runs", "VERB"): "run",
    ("better", "ADJ"): "good",
    ("best", "ADJ"): "good",
    ("cats", "NOUN"): "cat",
    ("cat", "NOUN"): "cat",
    ("were", "VERB"): "be",
    ("was", "VERB"): "be",
    ("is", "VERB"): "be",
}

def lemmatize(word, pos):
    key = (word.lower(), pos)
    if key in LEMMA_TABLE:
        return LEMMA_TABLE[key]
    if pos == "VERB" and word.endswith("ing"):
        return word[:-3]
    if pos == "NOUN" and word.endswith("s"):
        return word[:-1]
    return word.lower()
```

```python
>>> lemmatize("running", "VERB")
'run'
>>> lemmatize("cats", "NOUN")
'cat'
>>> lemmatize("better", "ADJ")
'good'
>>> lemmatize("watched", "VERB")
'watched'
```

กรณีสุดท้ายคือจุดสำคัญของการสอน `watched` ไม่มีในตารางของเรา และ fallback ของเรารองรับได้แค่ `ing` Lemmatization จริงครอบคลุม `ed` กริยาผิดปกติ คำคุณศัพท์ขั้นกว่า และพหูพจน์ที่มีการเปลี่ยนเสียง (`children -> child`) นี่คือเหตุผลที่ระบบการใช้งานจริงใช้ WordNet, morphologizer ของ spaCy หรือ morphological analyzer เต็มรูปแบบ

### ขั้นที่ 4: เชื่อมทั้งหมดเข้าด้วยกัน

```python
def preprocess(text, pos_tagger=None):
    tokens = tokenize(text)
    stems = [stem_step_1a(t.lower()) for t in tokens]
    tags = pos_tagger(tokens) if pos_tagger else [(t, "NOUN") for t in tokens]
    lemmas = [lemmatize(word, pos) for word, pos in tags]
    return {"tokens": tokens, "stems": stems, "lemmas": lemmas}
```

ชิ้นส่วนที่ยังขาดคือ POS tagger Phase 5 · 07 (POS Tagging) จะสร้างตัวนี้ ตอนนี้ให้กำหนดทุกคำเป็น `NOUN` ไปก่อน และยอมรับข้อจำกัดนี้

## ใช้งานจริง (Use It)

NLTK และ spaCy มาพร้อมเวอร์ชันสำหรับการใช้งานจริง แต่ละตัวใช้ไม่กี่บรรทัด

### NLTK

```python
import nltk
nltk.download("punkt_tab")
nltk.download("wordnet")
nltk.download("averaged_perceptron_tagger_eng")

from nltk.tokenize import word_tokenize
from nltk.stem import PorterStemmer, WordNetLemmatizer
from nltk import pos_tag

text = "The cats were running."
tokens = word_tokenize(text)
stems = [PorterStemmer().stem(t) for t in tokens]
lemmatizer = WordNetLemmatizer()
tagged = pos_tag(tokens)


def nltk_pos_to_wordnet(tag):
    if tag.startswith("V"):
        return "v"
    if tag.startswith("J"):
        return "a"
    if tag.startswith("R"):
        return "r"
    return "n"


lemmas = [lemmatizer.lemmatize(t, nltk_pos_to_wordnet(tag)) for t, tag in tagged]
```

`word_tokenize` จัดการ contraction, Unicode และกรณีขอบที่ regex ของคุณมองข้าม `PorterStemmer` รันทั้งห้าเฟส `WordNetLemmatizer` ต้องแปลง POS tag จากระบบ Penn Treebank ของ NLTK ให้เป็นชุดตัวย่อของ WordNet ส่วนการเชื่อมการแปลงข้างบนคือส่วนที่บทเรียนส่วนใหญ่ข้ามไป

### spaCy

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("The cats were running.")

for token in doc:
    print(token.text, token.lemma_, token.pos_)
```

```
The      the     DET
cats     cat     NOUN
were     be      AUX
running  run     VERB
.        .       PUNCT
```

spaCy ซ่อนทั้ง pipeline ไว้เบื้องหลัง `nlp(text)` ทั้ง tokenization, POS tagging และ lemmatization ทำงานหมด เร็วกว่า NLTK เมื่อขนาดใหญ่ และแม่นยำกว่าตั้งแต่แรก ข้อแลกเปลี่ยนคือคุณไม่สามารถสลับส่วนประกอบทีละตัวได้ง่ายๆ

### เลือกอันไหนเมื่อไหร่

| สถานการณ์ | เลือก |
|-----------|------|
| สอน งานวิจัย หรือต้องสลับส่วนประกอบ | NLTK |
| การใช้งานจริง หลายภาษา และความเร็วสำคัญ | spaCy |
| transformer pipeline (คุณจะ tokenize ด้วย tokenizer ของโมเดลอยู่แล้ว) | ใช้ `tokenizers` / `transformers` และข้าม preprocessing แบบดั้งเดิมไปเลย |

### สองรูปแบบความล้มเหลวที่ไม่มีใครเตือน

บทเรียนส่วนใหญ่สอนอัลกอริทึมแล้วหยุดแค่นั้น มีสองสิ่งที่จะกัด pipeline preprocessing ของจริง และแทบไม่เคยถูกกล่าวถึง

**Reproducibility drift** NLTK และ spaCy เปลี่ยนพฤติกรรมของ tokenization และ lemmatizer ระหว่างเวอร์ชัน สิ่งที่ให้ผล `['do', "n't"]` ใน spaCy 2.x อาจให้ `["don't"]` ใน 3.x โมเดลของคุณถูกเทรนบนการกระจายข้อมูลหนึ่ง แต่ตอนนี้ inference รันบนอีกการกระจายหนึ่ง ความแม่นยำจะเสื่อมลงอย่างเงียบๆ และไม่มีใครรู้ว่าทำไม ให้ pin เวอร์ชันของไลบรารีใน `requirements.txt` เขียน preprocessing regression test ที่ล็อกผล tokenization ที่คาดหวังของประโยคตัวอย่าง 20 ประโยค และรันทุกครั้งที่อัปเกรด

**Training / inference mismatch** เทรนด้วย preprocessing ที่รุนแรง (lowercase, การตัด stopword, stemming) แล้ว deploy บน input ดิบจากผู้ใช้ แล้วดูประสิทธิภาพดิ่งลง นี่คือความล้มเหลวของ NLP ในการใช้งานจริงที่พบบ่อยที่สุดเพียงอย่างเดียว ถ้าคุณทำ preprocessing ระหว่างการเทรน คุณต้องรันฟังก์ชันเดียวกันทุกประการระหว่าง inference ส่ง preprocessing ไปพร้อม model package ในรูปแบบฟังก์ชัน ไม่ใช่เป็น notebook cell ที่ทีม serving มาเขียนใหม่

## ส่งมอบ (Ship It)

prompt ที่นำกลับมาใช้ซ้ำได้ ช่วยให้วิศวกรเลือกกลยุทธ์ preprocessing ได้โดยไม่ต้องอ่านตำราสามเล่ม

บันทึกเป็น `outputs/prompt-preprocessing-advisor.md`:

```markdown
---
name: preprocessing-advisor
description: Recommends a tokenization, stemming, and lemmatization setup for an NLP task.
phase: 5
lesson: 01
---

You advise on classical NLP preprocessing. Given a task description, you output:

1. Tokenization choice (regex, NLTK word_tokenize, spaCy, or transformer tokenizer). Explain why.
2. Whether to stem, lemmatize, both, or neither. Explain why.
3. Specific library calls. Name the functions. Quote the POS-tag translation if NLTK is involved.
4. One failure mode the user should test for.

Refuse to recommend stemming for user-visible text. Refuse to recommend lemmatization without POS tags. Flag non-English input as needing a different pipeline.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** ขยาย `tokenize` ให้เก็บ URL ไว้เป็น token เดียว ทดสอบ: `tokenize("Visit https://example.com today.")` ควรให้ URL token หนึ่งตัว
2. **ปานกลาง** เขียน Porter step 1b ถ้าคำมีสระและลงท้ายด้วย `ed` หรือ `ing` ให้ตัดออก จัดการกฎ double-consonant (`hopping -> hop` ไม่ใช่ `hopp`)
3. **ยาก** สร้าง lemmatizer ที่ใช้ WordNet เป็นตารางค้นหา แต่ fallback ไปที่ Porter stemmer ของคุณเมื่อ WordNet ไม่มีรายการ วัดความแม่นยำบน corpus ที่มี tag เทียบกับ WordNet เปล่าๆ และ Porter เปล่าๆ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| Token | คำ | หน่วยใดก็ตามที่โมเดลใช้ อาจเป็นคำ subword ตัวอักษร หรือ byte |
| Stem | รากของคำ | ผลลัพธ์จากการตัด suffix ด้วยกฎ ไม่จำเป็นต้องเป็นคำจริงเสมอไป |
| Lemma | รูปในพจนานุกรม | รูปที่คุณจะเอาไปค้นหา การคำนวณให้ถูกต้องต้องใช้บริบททางไวยากรณ์ |
| POS tag | ชนิดของคำ | หมวดหมู่ เช่น NOUN, VERB, ADJ จำเป็นต่อการ lemmatize ให้แม่นยำ |
| Morphology | กฎรูปร่างของคำ | วิธีที่คำเปลี่ยนรูปตามกาล จำนวน และการก Lemmatization ขึ้นอยู่กับมัน |

## อ่านเพิ่มเติม (Further Reading)

- [Porter, M. F. (1980). An algorithm for suffix stripping](https://tartarus.org/martin/PorterStemmer/def.txt) — เอกสารต้นฉบับ ห้าหน้า ยังคงเป็นคำอธิบายที่ชัดเจนที่สุด
- [spaCy 101 — linguistic features](https://spacy.io/usage/linguistic-features) — pipeline จริงถูกเชื่อมต่ออย่างไร
- [NLTK book, chapter 3](https://www.nltk.org/book/ch03.html) — กรณีขอบของ tokenization ที่คุณยังไม่เคยคิดถึง
