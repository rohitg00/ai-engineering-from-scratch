# การกำกับ POS และการแจกแจงโครงสร้างประโยค (POS Tagging and Syntactic Parsing)

> ไวยากรณ์เคยตกยุคไปพักหนึ่ง แต่พอทุก pipeline ของ LLM ต้องตรวจสอบผลการดึงข้อมูลเชิงโครงสร้าง มันก็กลับมาอีกครั้ง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 01 (Text Processing), Phase 2 · 14 (Naive Bayes)
**Time:** ~45 minutes

## ปัญหา (The Problem)

บทเรียน 01 สัญญาไว้ว่า lemmatization ต้องใช้ part-of-speech tag ถ้าไม่รู้ว่า `running` เป็นกริยา lemmatizer ก็ไม่สามารถลดรูปมันเป็น `run` ได้ และถ้าไม่รู้ว่า `better` เป็นคุณศัพท์ ก็ไม่สามารถลดรูปเป็น `good` ได้

คำสัญญานั้นซ่อนสาขาย่อยทั้งสาขาไว้ การกำกับ part-of-speech คือการกำหนดหมวดหมู่ทางไวยากรณ์ ส่วนการแจกแจงโครงสร้างประโยคคือการกู้คืนโครงสร้างต้นไม้ของประโยค ว่าคำใดขยายคำใด และกริยาใดควบคุม argument ใด วงการ NLP แบบคลาสสิกใช้เวลาเกือบยี่สิบปีในการปรับปรุงทั้งสองอย่าง จากนั้น deep learning ก็รวมทั้งสองเข้าเป็นงาน token classification บน pretrained transformer และชุมชนวิจัยก็ก้าวต่อไป

แต่ชุมชนประยุกต์ใช้ไม่ได้ก้าวตามไป pipeline การดึงข้อมูลเชิงโครงสร้างทุกตัวยังคงใช้ POS และ dependency tree อยู่เบื้องหลัง JSON ที่ LLM สร้างขึ้นถูกตรวจสอบกับข้อจำกัดทางไวยากรณ์ ระบบ question answering ใช้ dependency parse ในการแยกคำถามออกเป็นส่วนย่อย และตัวประเมินคุณภาพการแปลภาษาตรวจความสอดคล้องของ parse tree

ควรรู้ไว้ บทเรียนนี้แนะนำ tagset, baseline และจุดที่คุณควรเลิกเขียนเองตั้งแต่ศูนย์แล้วหันไปเรียก spaCy

## แนวคิด (The Concept)

**การกำกับ POS** ติดป้ายหมวดหมู่ทางไวยากรณ์ให้แต่ละ token **Penn Treebank (PTB)** tagset เป็นค่าเริ่มต้นของภาษาอังกฤษ มี 36 tag ที่แยกความต่างละเอียดจนผู้อ่านทั่วไปอาจรู้สึกว่าจุกจิก เช่น `NN` คือ noun เอกพจน์ `NNS` คือ noun พหูพจน์ `NNP` คือ proper noun เอกพจน์ `VBD` คือ verb อดีตกาล `VBZ` คือ verb บุรุษที่ 3 เอกพจน์ปัจจุบัน และอื่น ๆ **Universal Dependencies (UD)** tagset หยาบกว่า (17 tag) และไม่ผูกกับภาษาใดภาษาหนึ่ง จึงกลายเป็นค่าเริ่มต้นสำหรับงานข้ามภาษา

```
The/DET cats/NOUN were/AUX running/VERB at/ADP 3pm/NOUN ./PUNCT
```

**การแจกแจงโครงสร้างประโยค** ให้ผลลัพธ์เป็นต้นไม้ มีสองรูปแบบหลัก:

- **Constituency parsing** วลีนาม วลีกริยา และวลีบุพบทซ้อนกันอยู่ภายในกันและกัน ผลลัพธ์เป็นต้นไม้ของหมวดหมู่ non-terminal (NP, VP, PP) โดยมีคำเป็นใบ
- **Dependency parsing** แต่ละคำมี head word เพียงหนึ่งคำที่มันพึ่งพา และติดป้ายด้วยความสัมพันธ์ทางไวยากรณ์ ผลลัพธ์เป็นต้นไม้ที่ทุกเส้นเชื่อมคือสามค่า (head, dependent, relation)

Dependency parsing ได้รับความนิยมในทศวรรษ 2010 เพราะมันทั่วไปได้ดีข้ามภาษา โดยเฉพาะภาษาที่ลำดับคำอิสระ

```
running is ROOT
cats is nsubj of running
were is aux of running
at is prep of running
3pm is pobj of at
```

```figure
pos-tagger
```

```figure
dependency-arcs
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: baseline แท็กที่พบบ่อยที่สุด

POS tagger ที่ง่ายที่สุดที่ยังใช้งานได้ สำหรับแต่ละคำ ทำนายแท็กที่มันปรากฏบ่อยที่สุดในข้อมูลเทรน

```python
from collections import Counter, defaultdict


def train_mft(train_examples):
    word_tag_counts = defaultdict(Counter)
    all_tags = Counter()
    for tokens, tags in train_examples:
        for token, tag in zip(tokens, tags):
            word_tag_counts[token.lower()][tag] += 1
            all_tags[tag] += 1
    word_best = {w: c.most_common(1)[0][0] for w, c in word_tag_counts.items()}
    default_tag = all_tags.most_common(1)[0][0]
    return word_best, default_tag


def predict_mft(tokens, word_best, default_tag):
    return [word_best.get(t.lower(), default_tag) for t in tokens]
```

บน Brown corpus baseline นี้ได้ความแม่นยำประมาณ 85% ไม่ได้ดีนัก แต่เป็นระดับต่ำสุดที่โมเดลจริงไม่ควรตกต่ำกว่า

### ขั้นที่ 2: HMM tagger แบบ bigram

สร้างโมเดลความน่าจะเป็นร่วมของลำดับ:

```math
P(\text{tags}, \text{words}) = \prod_i P(\text{tag}_i \mid \text{tag}_{i-1}) \cdot P(\text{word}_i \mid \text{tag}_i)
```

มีสองตาราง คือ transition probability (แท็กเมื่อกำหนดแท็กก่อนหน้า) และ emission probability (คำเมื่อกำหนดแท็ก) ประมาณค่าทั้งสองจากการนับด้วย Laplace smoothing แล้วถอดรหัสด้วย Viterbi (dynamic programming บน tag lattice)

```python
import math


def train_hmm(train_examples, alpha=0.01):
    transitions = defaultdict(Counter)
    emissions = defaultdict(Counter)
    tags = set()
    vocab = set()

    for tokens, ts in train_examples:
        prev = "<BOS>"
        for token, tag in zip(tokens, ts):
            transitions[prev][tag] += 1
            emissions[tag][token.lower()] += 1
            tags.add(tag)
            vocab.add(token.lower())
            prev = tag
        transitions[prev]["<EOS>"] += 1

    return transitions, emissions, tags, vocab


def log_prob(table, given, key, smooth_denom, alpha):
    return math.log((table[given].get(key, 0) + alpha) / smooth_denom)


def viterbi(tokens, transitions, emissions, tags, vocab, alpha=0.01):
    tags_list = list(tags)
    n = len(tokens)
    V = [[0.0] * len(tags_list) for _ in range(n)]
    back = [[0] * len(tags_list) for _ in range(n)]

    for j, tag in enumerate(tags_list):
        em_denom = sum(emissions[tag].values()) + alpha * (len(vocab) + 1)
        tr_denom = sum(transitions["<BOS>"].values()) + alpha * (len(tags_list) + 1)
        tr = log_prob(transitions, "<BOS>", tag, tr_denom, alpha)
        em = log_prob(emissions, tag, tokens[0].lower(), em_denom, alpha)
        V[0][j] = tr + em
        back[0][j] = 0

    for i in range(1, n):
        for j, tag in enumerate(tags_list):
            em_denom = sum(emissions[tag].values()) + alpha * (len(vocab) + 1)
            em = log_prob(emissions, tag, tokens[i].lower(), em_denom, alpha)
            best_prev = 0
            best_score = -1e30
            for k, prev_tag in enumerate(tags_list):
                tr_denom = sum(transitions[prev_tag].values()) + alpha * (len(tags_list) + 1)
                tr = log_prob(transitions, prev_tag, tag, tr_denom, alpha)
                score = V[i - 1][k] + tr + em
                if score > best_score:
                    best_score = score
                    best_prev = k
            V[i][j] = best_score
            back[i][j] = best_prev

    last_best = max(range(len(tags_list)), key=lambda j: V[n - 1][j])
    path = [last_best]
    for i in range(n - 1, 0, -1):
        path.append(back[i][path[-1]])
    return [tags_list[j] for j in reversed(path)]
```

HMM แบบ bigram บน Brown ได้ความแม่นยำประมาณ 93% การกระโดดจาก 85% เป็น 93% ส่วนใหญ่มาจาก transition probability โมเดลเรียนรู้ว่า `DET NOUN` พบบ่อย และ `NOUN DET` พบน้อย

### ขั้นที่ 3: ทำไม tagger สมัยใหม่จึงเหนือกว่าวิธีนี้

Transition และ emission probability เป็นแบบท้องถิ่น มันจับไม่ได้ว่า `saw` เป็นnoun ในประโยค "I bought a saw" แต่เป็นverb ในประโยค "I saw the movie" CRF ที่ใช้ feature ตามใจ (suffix, word shape, คำก่อนและหลัง, ตัวคำเอง) ได้ประมาณ 97% BiLSTM-CRF หรือ transformer ได้ประมาณ 98% ขึ้นไป

เพดานของงานนี้ถูกกำหนดโดยความไม่เห็นตรงกันของผู้ทำ annotation มนุษย์ที่ทำ annotation บน Penn Treebank เห็นตรงกันประมาณ 97% โมเดลที่เกิน 98% น่าจะกำลัง overfit กับชุดทดสอบ

### ขั้นที่ 4: ภาพร่างของ dependency parsing

การเขียน dependency parsing ทั้งระบบตั้งแต่ศูนย์อยู่นอกขอบเขตของบทเรียนนี้ การอธิบายแบบมาตรฐานอยู่ในหนังสือของ Jurafsky และ Martin มีสองตระกูลคลาสสิกที่ควรรู้:

- **Transition-based parser** (arc-eager, arc-standard) ทำงานคล้าย shift-reduce parser คืออ่าน token แล้ว shift เข้า stack และใช้ reduce action ที่สร้าง arc การถอดรหัสแบบ greedy รวดเร็ว การ implement คลาสสิกคือ MaltParser ส่วนเวอร์ชัน neural สมัยใหม่คือ transition-based parser ของ Chen และ Manning
- **Graph-based parser** (อัลกอริทึมของ Eisner, Dozat-Manning biaffine) ให้คะแนนทุกเส้นเชื่อม head-dependent ที่เป็นไปได้ แล้วเลือก maximum spanning tree ช้ากว่าแต่แม่นยำกว่า

สำหรับงานประยุกต์ส่วนใหญ่ ให้เรียก spaCy:

```python
import spacy

nlp = spacy.load("en_core_web_sm")
doc = nlp("The cats were running at 3pm.")
for token in doc:
    print(f"{token.text:10s} tag={token.tag_:5s} pos={token.pos_:6s} dep={token.dep_:10s} head={token.head.text}")
```

```
The        tag=DT    pos=DET    dep=det        head=cats
cats       tag=NNS   pos=NOUN   dep=nsubj      head=running
were       tag=VBD   pos=AUX    dep=aux        head=running
running    tag=VBG   pos=VERB   dep=ROOT       head=running
at         tag=IN    pos=ADP    dep=prep       head=running
3pm        tag=NN    pos=NOUN   dep=pobj       head=at
.          tag=.     pos=PUNCT  dep=punct      head=running
```

อ่านคอลัมน์ `dep` จากล่างขึ้นบน แล้วโครงสร้างไวยากรณ์ของประโยคจะปรากฏออกมาเอง

## ใช้งาน (Use It)

NLP library สำหรับโปรดักชันทุกตัวมาพร้อม POS และ dependency parser เป็นส่วนหนึ่งของ pipeline มาตรฐาน

- **spaCy** (`en_core_web_sm` / `md` / `lg` / `trf`) เร็ว แม่นยำ และรวมอยู่กับ tokenization + NER + lemmatization `token.tag_` (Penn), `token.pos_` (UD), `token.dep_` (ความสัมพันธ์ dependency)
- **Stanford NLP (stanza)** ผู้สืบทอด CoreNLP ของ Stanford ให้ผลลัพธ์ระดับ state-of-the-art ใน 60+ ภาษา
- **trankit** ใช้ transformer ให้ความแม่นยำ UD ที่ดี
- **NLTK** `pos_tag` ใช้งานได้ แต่ช้าและเก่า เหมาะกับการสอน

### ยังสำคัญในปี 2026 ตรงไหนบ้าง

- **Lemmatization** บทเรียน 01 ต้องใช้ POS เพื่อ lemmatize ให้ถูกต้อง เสมอ
- **การดึงข้อมูลเชิงโครงสร้างจากผลลัพธ์ของ LLM** ตรวจว่าประโยคที่สร้างขึ้นเคารพข้อจำกัดทางไวยากรณ์ (เช่น subject-verb agreement, modifier ที่จำเป็น)
- **Aspect-based sentiment** dependency parse บอกได้ว่าคุณศัพท์ตัวไหนขยาย noun ตัวไหน
- **Query understanding** "movies directed by Wes Anderson starring Bill Murray" แยกออกเป็นข้อจำกัดเชิงโครงสร้างได้ผ่าน parse
- **Cross-lingual transfer** UD tag และ dependency relation ไม่ผูกกับภาษาใด ทำให้วิเคราะห์เชิงโครงสร้างของภาษาใหม่แบบ zero-shot ได้
- **Pipeline ที่ใช้ compute ต่ำ** ถ้าคุณไม่สามารถนำ transformer ไปใช้งานได้ POS + dependency parse + gazetteer ก็ไปได้ไกลอย่างน่าประหลาดใจ

## นำไปใช้จริง (Ship It)

บันทึกเป็น `outputs/skill-grammar-pipeline.md`:

```markdown
---
name: grammar-pipeline
description: Design a classical POS + dependency pipeline for a downstream NLP task.
version: 1.0.0
phase: 5
lesson: 07
tags: [nlp, pos, parsing]
---

Given a downstream task (information extraction, rewrite validation, query decomposition, lemmatization), you output:

1. Tagset to use. Penn Treebank for English-only legacy pipelines, Universal Dependencies for multilingual or cross-lingual.
2. Library. spaCy for most production, stanza for academic-grade multilingual, trankit for highest UD accuracy. Name the specific model ID.
3. Integration pattern. Show the 3-5 lines that call the library and consume the needed attributes (`.pos_`, `.dep_`, `.head`).
4. Failure mode to test. Noun-verb ambiguity (`saw`, `book`, `can`) and PP-attachment ambiguity are the classical traps. Sample 20 outputs and eyeball.

Refuse to recommend rolling your own parser. Building parsers from scratch is a research project, not an application task. Flag any pipeline that consumes POS tags without handling lowercase/uppercase variants as fragile.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** ใช้ baseline แท็กที่พบบ่อยที่สุดบน tagged corpus ขนาดเล็ก (เช่น ชุดย่อย Brown ของ NLTK) วัดความแม่นยำบนประโยค held-out ตรวจสอบว่าได้ผลประมาณ 85%
2. **ปานกลาง** เทรน HMM แบบ bigram ข้างต้นและรายงาน precision/recall ต่อ tag tag ไหนที่ HMM สับสนมากที่สุด
3. **ยาก** ใช้ dependency parse ของ spaCy ดึง subject-verb-object triple จากตัวอย่าง 1000 ประโยค ประเมินผลกับ triple ที่ติดป้ายด้วยมือ 50 รายการ บันทึกว่าการดึงข้อมูลล้มเหลวตรงไหนบ้าง (มักเกิดกับ passive, coordination และ subject ที่ถูกละ)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| POS tag | ชนิดของคำ | หมวดหมู่ทางไวยากรณ์ PTB มี 36; UD มี 17 |
| Penn Treebank | tagset มาตรฐาน | เฉพาะภาษาอังกฤษ แยกกาลของกริยาและจำนวนของ noun อย่างละเอียด |
| Universal Dependencies | tagset หลายภาษา | หยาบกว่า PTB ไม่ผูกกับภาษาใด เป็นค่าเริ่มต้นของงานข้ามภาษา |
| Dependency parse | ต้นไม้ของประโยค | แต่ละคำมี head หนึ่งตัว และแต่ละเส้นเชื่อมมี dependency relation |
| Viterbi | dynamic programming | หาลำดับ tag ที่มีความน่าจะเป็นสูงที่สุดจาก emission และ transition |

## อ่านเพิ่มเติม (Further Reading)

- [Jurafsky and Martin — Speech and Language Processing, บทที่ 8 และ 18](https://web.stanford.edu/~jurafsky/slp3/) การอธิบายแบบมาตรฐานของ POS และการแจกแจงโครงสร้างประโยค
- [โครงการ Universal Dependencies](https://universaldependencies.org/) คลังของ tagset และ treebank ข้ามภาษาที่ parser หลายภาษาทุกตัวใช้
- [คู่มือ linguistic features ของ spaCy](https://spacy.io/usage/linguistic-features) เอกสารอ้างอิงเชิงปฏิบัติสำหรับทุก attribute ที่เปิดเผยบน `Token`
- [Chen and Manning (2014). A Fast and Accurate Dependency Parser using Neural Networks](https://nlp.stanford.edu/pubs/emnlp2014-depparser.pdf) งานวิจัยที่นำ neural parser เข้าสู่กระแสหลัก
