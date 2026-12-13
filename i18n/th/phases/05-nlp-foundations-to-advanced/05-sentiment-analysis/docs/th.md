# การวิเคราะห์ความรู้สึก (Sentiment Analysis)

> งาน NLP ต้นแบบ สิ่งส่วนใหญ่ที่คุณต้องรู้เกี่ยวกับการจัดหมวดหมู่ข้อความแบบคลาสสิกจะปรากฏอยู่ที่นี่

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 5 · 02 (BoW + TF-IDF), Phase 2 · 14 (Naive Bayes)
**Time:** ~75 minutes

## ปัญหา (The Problem)

"The food was not great." เป็น Positive หรือ Negative?

"อาหารไม่ค่อยอร่อยเลย" เป็น Positive หรือ Negative?

การวิเคราะห์ความรู้สึกฟังดูเรียบง่าย ผู้รีวิวบอกว่าชอบหรือไม่ชอบบางอย่าง ก็แค่ติดป้ายกำกับประโยคนั้น เหตุผลที่มันกลายเป็นงาน NLP มาตรฐานก็เพราะทุกกรณีที่ดูง่ายล้วนซ่อนกรณียากไว้ การปฏิเสธพลิกความหมาย การประชดกลับความหมาย "Not bad at all" เป็น positive แม้จะมีคำที่มีความหมายเชิงลบสองคำ อีโมจิให้สัญญาณมากกว่าข้อความรอบข้าง และคำศัพท์เฉพาะโดเมนสำคัญ (`tight` ในรีวิวดนตรี เทียบกับ `tight` ในรีวิวแฟชั่น)

การวิเคราะห์ความรู้สึกคือห้องทดลองจริงสำหรับ NLP แบบคลาสสิก ถ้าคุณเข้าใจว่าทำไมโมเดล baseline แบบง่ายทุกตัวจึงมีรูปแบบความล้มเหลวเฉพาะ คุณจะเข้าใจว่าทำไมโมเดลที่ซับซ้อนกว่าถึงถูกคิดค้นขึ้น บทเรียนนี้สร้าง Naive Bayes baseline ตั้งแต่ศูนย์ เพิ่ม logistic regression และระบุกับดักที่ทำให้ sentiment ระดับโปรดักชันกลายเป็นปัญหาที่ต้องผ่านการตรวจสอบตามกฎระเบียบ

## แนวคิด (The Concept)

การวิเคราะห์ความรู้สึกแบบคลาสสิกคือสูตรสองขั้นตอน

1. **แทนค่า.** แปลงข้อความให้เป็น feature vector ด้วย BoW, TF-IDF หรือ n-gram
2. **จัดหมวดหมู่.** เทรนโมเดลเชิงเส้น (Naive Bayes, logistic regression, SVM) จากตัวอย่างที่มีป้ายกำกับ

Naive Bayes คือโมเดลที่ง่ายที่สุดที่ยังใช้งานได้ สมมติว่าทุก feature เป็นอิสระต่อกันเมื่อกำหนด label ประมาณค่า `P(word | positive)` และ `P(word | negative)` จากการนับ ตอน inference ให้คูณความน่าจะเป็นเข้าด้วยกัน สมมติฐานความเป็นอิสระแบบ "naive" นั้นผิดจนน่าขัน แต่ผลลัพธ์กลับแข็งแรงอย่างน่าทึ่ง เหตุผลคือ เมื่อ feature ของข้อความเป็นแบบ sparse และข้อมูลมีปริมาณปานกลาง ตัวจัดหมวดหมู่สนใจว่าแต่ละคำเอนไปทางด้านไหนมากกว่าว่าเอนไปมากแค่ไหน

Logistic regression แก้สมมติฐานความเป็นอิสระ มันเรียนรู้ น้ำหนัก ให้แต่ละ feature รวมถึงน้ำหนักติดลบ `not good` ในฐานะ bigram feature จะได้น้ำหนักติดลบ Naive Bayes ทำแบบนั้นไม่ได้สำหรับ bigram ที่ไม่เคยถูกติดป้ายกำกับมาก่อน

```figure
sentiment-logits
```

## สร้างจริง (Build It)

### ขั้นที่ 1: ชุดข้อมูลขนาดเล็กของจริง

```python
POSITIVE = [
    "absolutely loved this movie",
    "beautiful cinematography and a great story",
    "one of the best films of the year",
    "brilliant acting from the lead",
    "heartwarming and funny",
]

NEGATIVE = [
    "boring and far too long",
    "not worth your time",
    "the plot made no sense",
    "terrible acting, awful script",
    "i want my two hours back",
]
```

ตั้งใจให้เล็ก งานจริงใช้ตัวอย่างหลายหมื่นรายการ (IMDb, SST-2, Yelp polarity) แต่คณิตศาสตร์เหมือนกัน

### ขั้นที่ 2: multinomial Naive Bayes ตั้งแต่ศูนย์

```python
import math
from collections import Counter


def train_nb(docs_by_class, vocab, alpha=1.0):
    class_priors = {}
    class_word_probs = {}
    total_docs = sum(len(d) for d in docs_by_class.values())

    for cls, docs in docs_by_class.items():
        class_priors[cls] = len(docs) / total_docs
        counts = Counter()
        for doc in docs:
            for token in doc:
                counts[token] += 1
        total = sum(counts.values()) + alpha * len(vocab)
        class_word_probs[cls] = {
            w: (counts[w] + alpha) / total for w in vocab
        }
    return class_priors, class_word_probs


def predict_nb(doc, class_priors, class_word_probs):
    scores = {}
    for cls in class_priors:
        s = math.log(class_priors[cls])
        for token in doc:
            if token in class_word_probs[cls]:
                s += math.log(class_word_probs[cls][token])
        scores[cls] = s
    return max(scores, key=scores.get)
```

Additive smoothing (alpha=1.0) คือ Laplace smoothing ถ้าไม่มีมัน คำที่ไม่เคยปรากฏในคลาสจะมีความน่าจะเป็นเป็นศูนย์ และ log จะระเบิด `alpha=0.01` เป็นที่นิยมในทางปฏิบัติ `alpha=1.0` เป็นค่าเริ่มต้นที่ใช้สอน

### ขั้นที่ 3: logistic regression ตั้งแต่ศูนย์

```python
import numpy as np


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20, 20)))


def train_lr(X, y, epochs=500, lr=0.05, l2=0.01):
    n_features = X.shape[1]
    w = np.zeros(n_features)
    b = 0.0
    for _ in range(epochs):
        logits = X @ w + b
        preds = sigmoid(logits)
        err = preds - y
        grad_w = X.T @ err / len(y) + l2 * w
        grad_b = err.mean()
        w -= lr * grad_w
        b -= lr * grad_b
    return w, b


def predict_lr(X, w, b):
    return (sigmoid(X @ w + b) >= 0.5).astype(int)
```

L2 regularization สำคัญตรงนี้ feature ของข้อความเป็นแบบ sparse ถ้าไม่มี L2 โมเดลจะท่องจำตัวอย่างที่ใช้เทรน เริ่มที่ `0.01` แล้วปรับจูน

### ขั้นที่ 4: การจัดการการปฏิเสธ (รูปแบบความล้มเหลว)

ลองพิจารณา "not good" และ "not bad" ตัวจัดหมวดหมู่แบบ BoW จะเห็น `{not, good}` และ `{not, bad}` และเรียนรู้จากคำที่ปรากฏบ่อยกว่าในข้อมูลเทรน ตัวจัดหมวดหมู่แบบ bigram จะเห็น `not_good` และ `not_bad` และเรียนรู้ว่าเป็น feature ที่แยกกัน ซึ่งมักจะเพียงพอ

วิธีแก้ที่หยาบกว่าซึ่งใช้ได้เมื่อไม่มี bigram: **negation scoping** เติมคำนำหน้า `NOT_` ให้ token ที่ตามหลังคำปฏิเสธ จนถึงเครื่องหมายวรรคตอนถัดไป

```python
NEGATION_WORDS = {"not", "no", "never", "nor", "none", "nothing", "neither"}
NEGATION_TERMINATORS = {".", "!", "?", ",", ";"}


def apply_negation(tokens):
    out = []
    negate = False
    for token in tokens:
        if token in NEGATION_TERMINATORS:
            negate = False
            out.append(token)
            continue
        if token in NEGATION_WORDS:
            negate = True
            out.append(token)
            continue
        out.append(f"NOT_{token}" if negate else token)
    return out
```

```python
>>> apply_negation(["not", "good", "at", "all", ".", "but", "funny"])
['not', 'NOT_good', 'NOT_at', 'NOT_all', '.', 'but', 'funny']
```

ตอนนี้ `good` และ `NOT_good` เป็น feature ที่ต่างกันแล้ว ตัวจัดหมวดหมู่สามารถให้น้ำหนักพวกมันในทิศตรงข้ามกันได้ การ preprocessing แค่สามบรรทัด ความแม่นยำก็เพิ่มขึ้นอย่างวัดได้บน benchmark ด้าน sentiment

### ขั้นที่ 5: เมตริกการประเมินที่สำคัญ

Accuracy อย่างเดียวทำให้เข้าใจผิดได้ถ้าคลาสไม่สมดุล คลังข้อมูล sentiment จริงมักมี positive 70-80% หรือ negative 70-80% ตัวจัดหมวดหมู่ที่ทายคลาสส่วนใหญ่เสมอจะได้ accuracy 80% และไร้ค่า รายงานทุกรายการต่อไปนี้:

- **Precision และ recall ต่อคลาส** หนึ่งคู่ต่อคลาส นำมาหาค่าเฉลี่ยแบบ macro เพื่อให้ได้ตัวเลขเดียวที่คำนึงถึงความสมดุลของคลาส
- **Macro-F1 (เมตริกหลักสำหรับข้อมูลที่ไม่สมดุล)** ค่าเฉลี่ยของ F1 ต่อคลาส ถ่วงน้ำหนักเท่ากัน ใช้ตัวนี้แทน accuracy เมื่อคลาสไม่สมดุล
- **Weighted-F1 (ทางเลือก)** เหมือน macro แต่ถ่วงน้ำหนักตามความถี่ของคลาส รายงานควบคู่กับ macro-F1 เมื่อความไม่สมดุลนั้นมีความหมายทางธุรกิจ
- **Confusion matrix** ค่าการนับดิบ ตรวจดูเสมอก่อนเชื่อเมตริกค่าเดียว เพราะมันเผยให้เห็นว่าโมเดลสับสนระหว่างคลาสคู่ใด
- **ตัวอย่างข้อผิดพลาดต่อคลาส** ดึงการทำนายผิด 5 รายการต่อคลาสมาอ่าน ไม่มีอะไรมาแทนการอ่านข้อผิดพลาดจริงได้

สำหรับข้อมูลที่ไม่สมดุลอย่างรุนแรง (อัตราส่วนมากกว่า 95-5) ให้รายงาน **AUROC** และ **AUPRC** แทน accuracy AUPRC ไวต่อคลาสส่วนน้อยมากกว่า ซึ่งเป็นสิ่งที่คุณมักให้ความสำคัญ (spam, fraud, sentiment ที่พบไม่บ่อย)

**บั๊กที่พบบ่อยที่ควรหลีกเลี่ยง** การรายงาน micro-F1 แทน macro-F1 บนข้อมูลที่ไม่สมดุลจะได้ตัวเลขที่ดูสูง เพราะถูกครอบงำด้วยคลาสส่วนใหญ่ Macro-F1 บังคับให้คุณเห็นประสิทธิภาพของคลาสส่วนน้อย

```python
def evaluate(y_true, y_pred):
    tp = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 1)
    fp = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 1)
    fn = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 0)
    tn = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 0)
    precision = tp / (tp + fp) if tp + fp else 0
    recall = tp / (tp + fn) if tp + fn else 0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0
    return {"tp": tp, "fp": fp, "tn": tn, "fn": fn, "precision": precision, "recall": recall, "f1": f1}
```

## นำไปใช้ (Use It)

scikit-learn ทำได้ในหกบรรทัด และถูกต้อง

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

pipe = Pipeline([
    ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words=None)),
    ("clf", LogisticRegression(C=1.0, max_iter=1000)),
])
pipe.fit(X_train, y_train)
print(pipe.score(X_test, y_test))
```

สามสิ่งที่ควรสังเกต `stop_words=None` เก็บการปฏิเสธไว้ `ngram_range=(1, 2)` เพิ่ม bigram เพื่อให้ `not good` กลายเป็น feature (scikit-learn เชื่อมสองคำด้วยช่องว่าง) `sublinear_tf=True` ลดน้ำหนักของคำที่ซ้ำ สามแฟล็กนี้คือความต่างระหว่าง baseline ที่มี accuracy 75% กับ baseline ที่มี accuracy 85% บน SST-2

### เมื่อใดควรใช้ transformer

- การตรวจจับการประชด โมเดลแบบคลาสสิกล้มเหลวตรงนี้ ไม่มีข้อแม้
- รีวิวยาวที่ sentiment เปลี่ยนไปกลางเอกสาร
- Aspect-based sentiment "Camera was great but battery was terrible." คุณต้องระบุ sentiment ให้แต่ละ aspect ใช้ได้เฉพาะ transformer หรือโมเดลที่ให้ structured output เท่านั้น
- ภาษาที่ไม่ใช่อังกฤษและภาษาที่มีทรัพยากรน้อย Multilingual BERT ให้ zero-shot baseline ให้คุณโดยไม่ต้องเสียค่าใช้จ่าย

ถ้าคุณต้องการอย่างใดอย่างหนึ่งข้างต้น ให้ข้ามไปยังเฟส 7 (transformers เชิงลึก) มิฉะนั้น Naive Bayes หรือ logistic regression บน TF-IDF บวก bigram บวกการจัดการการปฏิเสธ คือ baseline สำหรับโปรดักชันในปี 2026 ของคุณ

### กับดักการทำซ้ำผลลัพธ์ (อีกครั้ง)

การเทรนโมเดล sentiment ใหม่เป็นเรื่องปกติ แต่การประเมินซ้ำไม่ใช่ ตัวเลข accuracy ที่รายงานในงานวิจัยใช้การแบ่ง split, preprocessing และ tokenizer ที่เฉพาะเจาะจง ถ้าคุณเทียบโมเดลใหม่กับ baseline โดยไม่ได้ใช้ pipeline ที่เหมือนกันทุกประการ คุณจะได้ส่วนต่างที่ทำให้เข้าใจผิด ให้สร้าง baseline ใหม่บน pipeline ของคุณเสมอ ไม่ใช่ใช้ตัวเลขจากงานวิจัย

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/prompt-sentiment-baseline.md`:

```markdown
---
name: sentiment-baseline
description: Design a sentiment analysis baseline for a new dataset.
phase: 5
lesson: 05
---

Given a dataset description (domain, language, size, label granularity, latency budget), you output:

1. Feature extraction recipe. Specify tokenizer, n-gram range, stopword policy (usually keep), negation handling (scoped prefix or bigrams).
2. Classifier. Naive Bayes for baseline, logistic regression for production, transformer only if the domain needs sarcasm / aspects / cross-lingual.
3. Evaluation plan. Report precision, recall, F1, confusion matrix, and per-class error samples (not just scalars).
4. One failure mode to monitor post-deployment. Domain drift and sarcasm are the top two.

Refuse to recommend dropping stopwords for sentiment tasks. Refuse to report accuracy as the sole metric when classes are imbalanced (e.g., 90% positive). Flag subword-rich languages as needing FastText or transformer embeddings over word-level TF-IDF.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย.** เพิ่ม `apply_negation` เป็นขั้นตอน preprocessing ใน pipeline ของ scikit-learn แล้ววัดส่วนต่างของ F1 บนชุดข้อมูล sentiment ขนาดเล็ก
2. **ปานกลาง.** เขียน logistic regression แบบถ่วงน้ำหนักตามคลาส (ส่ง `class_weight="balanced"` ให้ scikit-learn หรือคำนวณ gradient เองก็ได้) วัดผลกระทบบนความไม่สมดุลของคลาสแบบ 90-10 ที่สร้างขึ้นเอง
3. **ยาก.** สร้างตัวตรวจจับการประชดโดยเทรนตัวจัดหมวดหมู่ที่สองบนค่า residual ของโมเดล sentiment บันทึก setup การทดลองของคุณ เตือนผู้อ่านเมื่อ accuracy ของคุณต่ำกว่าระดับสุ่ม (ระดับสุ่มของการประชดแบบ 2 คลาสอยู่ที่ประมาณ 50% และความพยายามครั้งแรกส่วนใหญ่มักจบอยู่ตรงนั้น)

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| Polarity | Positive หรือ negative | ป้ายกำกับแบบไบนารี บางครั้งขยายเป็น neutral หรือแบบละเอียด (5 ดาว) |
| Aspect-based sentiment | Polarity ต่อ aspect | ระบุ sentiment ให้กับเอนทิตีหรือคุณลักษณะเฉพาะที่กล่าวถึงในข้อความ |
| Negation scoping | การกลับค่า token ที่อยู่ใกล้เคียง | เติมคำนำหน้า `NOT_` ให้ token ที่ตามหลัง "not" จนถึงเครื่องหมายวรรคตอน |
| Laplace smoothing | การบวก 1 ให้ค่าที่นับ | ป้องกัน feature ที่มีความน่าจะเป็นเป็นศูนย์ใน Naive Bayes |
| L2 regularization | การลดขนาดน้ำหนัก | เพิ่ม `lambda * sum(w^2)` ลงใน loss จำเป็นมากสำหรับ feature ของข้อความแบบ sparse |

## การอ่านเพิ่มเติม (Further Reading)

- [Pang and Lee (2008). Opinion Mining and Sentiment Analysis](https://www.cs.cornell.edu/home/llee/opinion-mining-sentiment-analysis-survey.html) — งานสำรวจพื้นฐาน ยาวไปหน่อย แต่สี่หัวข้อแรกครอบคลุมทุกอย่างของแนวทางแบบคลาสสิก
- [Wang and Manning (2012). Baselines and Bigrams: Simple, Good Sentiment and Topic Classification](https://aclanthology.org/P12-2018/) — งานวิจัยที่แสดงให้เห็นว่า bigram + Naive Bayes ยากที่จะเอาชนะบนข้อความสั้น
- [เอกสาร scikit-learn text feature extraction](https://scikit-learn.org/stable/modules/feature_extraction.html#text-feature-extraction) — อ้างอิงสำหรับ `CountVectorizer`, `TfidfVectorizer` และทุกตัวปรับค่าที่คุณจะต้องจูน
