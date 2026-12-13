# ทฤษฎีบทของเบย์ส (Bayes' Theorem)

> ความน่าจะเป็นคือสิ่งที่คุณคาดหวัง ทฤษฎีบทของเบย์สคือสิ่งที่คุณได้เรียนรู้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lesson 06 (Probability Fundamentals)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ใช้ทฤษฎีบทของเบย์สคำนวณความน่าจะเป็นภายหลัง (posterior) จาก prior, likelihood และ evidence
- เขียน Naive Bayes text classifier ตั้งแต่ศูนย์ โดยใช้ Laplace smoothing และการคำนวณในพื้นที่ log
- เปรียบเทียบ MLE กับ MAP estimation และอธิบายว่า MAP สอดคล้องกับ L2 regularization อย่างไร
- เขียนการอัปเดตแบบเบย์ตามลำดับ (sequential Bayesian updating) โดยใช้ Beta-Binomial conjugate prior สำหรับ A/B testing

## ปัญหา (The Problem)

การทดสอบทางการแพทย์มีความแม่นยำ 99% คุณตรวจแล้วได้ผลเป็นบวก โอกาสที่คุณป่วยจริงๆ เป็นเท่าไร

คนส่วนใหญ่มักตอบว่า 99% แต่คำตอบที่ถูกต้องขึ้นอยู่กับว่าโรคนั้นพบได้ยากแค่ไหน ถ้ามีคน 1 ในทุก 10,000 คนที่เป็นโรคนี้ ผลบวกจะให้โอกาสป่วยจริงเพียงประมาณ 1% ผลบวกอีก 99% ที่เหลือคือการแจ้งเตือนผิดพลาดจากคนที่ไม่ได้ป่วย

นี่ไม่ใช่คำถามหลอก แต่มันคือทฤษฎีบทของเบย์ส ทุก spam filter ทุกระบบวินิจฉัยทางการแพทย์ และทุก machine learning model ที่ประเมินความไม่แน่นอน ใช้เหตุผลแบบเดียวกันนี้ คุณเริ่มจากความเชื่อ คุณเห็นหลักฐาน แล้วคุณอัปเดตความเชื่อนั้น

ถ้าคุณสร้างระบบ ML โดยไม่เข้าใจเรื่องนี้ คุณจะตีความ output ของโมเดลผิด ตั้ง threshold ไม่เหมาะสม และส่งมอบการทำนายที่มั่นใจเกินจริง

## แนวคิด (The Concept)

### จาก joint probability ไปสู่เบย์ส

คุณรู้จาก Lesson 06 แล้วว่า conditional probability คือ:

```math
P(A \mid B) = \frac{P(A \text{ and } B)}{P(B)}
```

และในทางสมมาตร:

```math
P(B \mid A) = \frac{P(A \text{ and } B)}{P(A)}
```

ทั้งสองนิพจน์ใช้ตัวเศษร่วมกันคือ $P(A \text{ and } B)$ ตั้งให้เท่ากันแล้วจัดรูปใหม่:

```math
\begin{aligned}
P(A \text{ and } B) &= P(A \mid B) \cdot P(B) = P(B \mid A) \cdot P(A) \\[4pt]
&\text{Therefore:} \\[4pt]
P(A \mid B) &= \frac{P(B \mid A) \cdot P(A)}{P(B)}
\end{aligned}
```

นี่คือทฤษฎีบทของเบย์ส สี่ปริมาณ สมการเดียว

### ส่วนประกอบทั้งสี่

| ส่วนประกอบ | ชื่อ | ความหมาย |
|------|------|---------------|
| $P(A \mid B)$ | Posterior | ความเชื่อที่อัปเดตแล้วเกี่ยวกับ $A$ หลังจากเห็น evidence $B$ |
| $P(B \mid A)$ | Likelihood | evidence $B$ มีความน่าจะเป็นเท่าใดถ้า $A$ เป็นจริง |
| $P(A)$ | Prior | ความเชื่อเกี่ยวกับ $A$ ก่อนเห็น evidence ใดๆ |
| $P(B)$ | Evidence | ความน่าจะเป็นรวมของการเห็น $B$ ภายใต้ความเป็นไปได้ทั้งหมด |

พจน์ evidence $P(B)$ ทำหน้าที่เป็นตัวทำให้เป็นมาตรฐาน (normalizer) เราขยายมันได้โดยใช้ law of total probability:

```math
P(B) = P(B \mid A) \cdot P(A) + P(B \mid \text{not } A) \cdot P(\text{not } A)
```

### ตัวอย่างการทดสอบทางการแพทย์

โรคหนึ่งส่งผลต่อคน 1 ในทุก 10,000 คน การทดสอบมีความแม่นยำ 99% (ตรวจพบคนป่วย 99% และให้ผลบวกลวง 1% ของเวลา)

```math
\begin{aligned}
P(\text{sick}) &= 0.0001 \quad \text{(prior: disease is rare)} \\
P(\text{positive} \mid \text{sick}) &= 0.99 \quad \text{(likelihood: test catches it)} \\
P(\text{positive} \mid \text{healthy}) &= 0.01 \quad \text{(false positive rate)} \\[6pt]
P(\text{positive}) &= P(\text{positive} \mid \text{sick}) \cdot P(\text{sick}) + P(\text{positive} \mid \text{healthy}) \cdot P(\text{healthy}) \\
&= 0.99 \cdot 0.0001 + 0.01 \cdot 0.9999 \\
&= 0.000099 + 0.009999 \\
&= 0.010098 \\[6pt]
P(\text{sick} \mid \text{positive}) &= P(\text{positive} \mid \text{sick}) \cdot P(\text{sick}) / P(\text{positive}) \\
&= 0.99 \cdot 0.0001 / 0.010098 \\
&= 0.0098 \\
&= 0.98\%
\end{aligned}
```

น้อยกว่า 1% prior เป็นตัวกำหนดผลลัพธ์ เมื่อภาวะหนึ่งพบได้ยาก การทดสอบที่แม่นยำก็ยังให้ผลบวกลวงเป็นส่วนใหญ่ นี่คือเหตุผลที่แพทย์สั่งการทดสอบยืนยันผล

### ตัวอย่าง spam filter

คุณได้รับอีเมลที่มีคำว่า "lottery" มันเป็นสแปมหรือไม่

```math
\begin{aligned}
P(\text{spam}) &= 0.3 \quad \text{(30\% of email is spam)} \\
P(\text{"lottery"} \mid \text{spam}) &= 0.05 \quad \text{(5\% of spam emails contain "lottery")} \\
P(\text{"lottery"} \mid \text{not spam}) &= 0.001 \quad \text{(0.1\% of legitimate emails contain "lottery")} \\[6pt]
P(\text{"lottery"}) &= 0.05 \cdot 0.3 + 0.001 \cdot 0.7 \\
&= 0.015 + 0.0007 \\
&= 0.0157 \\[6pt]
P(\text{spam} \mid \text{"lottery"}) &= 0.05 \cdot 0.3 / 0.0157 \\
&= 0.955 \\
&= 95.5\%
\end{aligned}
```

คำเดียวทำให้ความน่าจะเป็นเปลี่ยนจาก 30% เป็น 95.5% spam filter จริงใช้ทฤษฎีบทของเบย์สกับหลายร้อยคำพร้อมกัน

### Naive Bayes: สมมติฐานความเป็นอิสระ

Naive Bayes ขยายแนวคิดนี้ไปสู่หลาย feature โดยสมมติว่าทุก feature เป็นอิสระต่อกันเมื่อกำหนดคลาส:

```math
P(\text{class} \mid \text{feature}_1, \text{feature}_2, \ldots, \text{feature}_n) = \frac{P(\text{class}) \cdot P(\text{feature}_1 \mid \text{class}) \cdot P(\text{feature}_2 \mid \text{class}) \cdots P(\text{feature}_n \mid \text{class})}{P(\text{feature}_1, \text{feature}_2, \ldots, \text{feature}_n)}
```

ส่วน "naive" คือสมมติฐานความเป็นอิสระ ในข้อความ การปรากฏของคำไม่เป็นอิสระต่อกัน ("New" กับ "York" มีความสัมพันธ์กัน) แต่สมมติฐานนี้ใช้ได้ดีอย่างน่าประหลาดใจในทางปฏิบัติ เพราะ classifier ต้องการแค่จัดอันดับคลาส ไม่ได้ต้องการความน่าจะเป็นที่ calibrated

เนื่องจากตัวส่วนเหมือนกันสำหรับทุกคลาส คุณจึงข้ามมันไปได้ และเปรียบเทียบเฉพาะตัวเศษ:

```math
\text{score}(\text{class}) = P(\text{class}) \cdot \prod_i P(\text{feature}_i \mid \text{class})
```

เลือกคลาสที่มีคะแนนสูงสุด

### Maximum likelihood estimation (MLE)

เราจะได้ $P(\text{feature} \mid \text{class})$ มาจากข้อมูลเทรนได้อย่างไร นับ

```math
P(\text{"free"} \mid \text{spam}) = \frac{\text{number of spam emails containing "free"}}{\text{total spam emails}}
```

นี่คือ MLE: เลือกค่าพารามิเตอร์ที่ทำให้ข้อมูลที่สังเกตได้มีความน่าจะเป็นสูงที่สุด คุณกำลังทำให้ likelihood function มีค่าสูงสุด ซึ่งสำหรับ count แบบ discrete จะลดรูปเป็นความถี่สัมพัทธ์

ปัญหาคือ ถ้าคำหนึ่งไม่เคยปรากฏในสแปมระหว่างการเทรน MLE จะให้ความน่าจะเป็นเป็นศูนย์ คำที่ไม่เคยเห็นเพียงคำเดียวจะทำให้ผลคูณทั้งหมดเป็นศูนย์ แก้ได้ด้วย Laplace smoothing:

```math
P(\text{word} \mid \text{class}) = \frac{\text{count}(\text{word}, \text{class}) + 1}{\text{total\_words\_in\_class} + \text{vocabulary\_size}}
```

การบวก 1 ให้ทุก count ทำให้ไม่มีความน่าจะเป็นใดเป็นศูนย์

คำที่ไม่เคยปรากฏในข้อความเทรนเลยจะไม่อยู่ใน vocabulary `predict` จะข้ามคำนั้นไป เพราะมันไม่ได้ให้หลักฐานสนับสนุนคลาสใดคลาสหนึ่ง

### Maximum a posteriori (MAP)

MLE ถามว่า: พารามิเตอร์ค่าใดที่ทำให้ $P(\text{data} \mid \text{parameters})$ สูงสุด?

MAP ถามว่า: พารามิเตอร์ค่าใดที่ทำให้ $P(\text{parameters} \mid \text{data})$ สูงสุด?

ตามทฤษฎีบทของเบย์ส:

```math
P(\text{parameters} \mid \text{data}) \propto P(\text{data} \mid \text{parameters}) \cdot P(\text{parameters})
```

MAP เพิ่ม prior เหนือตัวพารามิเตอร์เอง ถ้าคุณเชื่อว่าพารามิเตอร์ควรมีค่าน้อย คุณเข้ารหัสความเชื่อนั้นเป็น prior ที่ลงโทษค่าที่มาก สิ่งนี้เหมือนกับ L2 regularization ใน ML เลย บทลงโทษแบบ "ridge" ใน ridge regression คือ Gaussian prior บน weights ตรงๆ

| การประมาณค่า | สิ่งที่ optimize | เทียบเท่าใน ML |
|------------|-----------|---------------|
| MLE | $P(\text{data} \mid \text{params})$ | การเทรนที่ไม่มี regularization |
| MAP | $P(\text{data} \mid \text{params}) \cdot P(\text{params})$ | L2 / L1 regularization |

### Bayesian กับ frequentist: ความต่างในทางปฏิบัติ

Frequentist มองพารามิเตอร์เป็นค่าไม่ทราบที่คงที่ พวกเขาถามว่า: "ถ้าฉันทำการทดลองนี้ซ้ำหลายครั้ง จะเกิดอะไรขึ้น"

Bayesian มองพารามิเตอร์เป็นการแจกแจง พวกเขาถามว่า: "จากสิ่งที่ฉันสังเกตได้ ฉันเชื่ออะไรเกี่ยวกับพารามิเตอร์"

สำหรับการสร้างระบบ ML ความต่างในทางปฏิบัติคือ:

| ด้าน | Frequentist | Bayesian |
|--------|-------------|----------|
| Output | ค่าประมาณแบบจุด | การแจกแจงของค่า |
| ความไม่แน่นอน | Confidence interval (เกี่ยวกับขั้นตอน) | Credible interval (เกี่ยวกับพารามิเตอร์) |
| ข้อมูลน้อย | อาจ overfit | Prior ทำหน้าที่เป็น regularization |
| การคำนวณ | มักเร็วกว่า | มักต้องใช้ sampling (MCMC) |

ML ระดับ production ส่วนใหญ่เป็นแบบ frequentist (SGD, ค่าประมาณแบบจุด) วิธี Bayesian โดดเด่นเมื่อคุณต้องการความไม่แน่นอนที่ calibrated (การตัดสินใจทางการแพทย์, ระบบที่ความปลอดภัยสำคัญ) หรือเมื่อข้อมูลมีน้อย (few-shot learning, cold start)

### ทำไมการคิดแบบเบย์จึงสำคัญสำหรับ ML

ความเชื่อมโยงลึกกว่าการเปรียบเทียบ:

**Prior คือ regularization** Gaussian prior บน weights คือ L2 regularization Laplace prior คือ L1 ทุกครั้งที่คุณเพิ่มพจน์ regularization คุณกำลังให้คำกล่าวแบบเบย์ว่าคุณคาดหวังค่าพารามิเตอร์แบบใด

**Posterior คือความไม่แน่นอน** ความน่าจะเป็นที่โมเดลทำนายเพียงค่าเดียวไม่ได้บอกอะไรเกี่ยวกับความมั่นใจของโมเดลในค่าประมาณนั้น วิธี Bayesian ให้การแจกแจงแก่คุณ: "ฉันคิดว่า $P(\text{spam})$ อยู่ระหว่าง 0.8 ถึง 0.95"

**การอัปเดตแบบเบย์คือ online learning** Posterior วันนี้กลายเป็น prior ของวันพรุ่งนี้ เมื่อโมเดลเห็นข้อมูลใหม่ มันอัปเดตความเชื่อทีละน้อย แทนที่จะเทรนใหม่ตั้งแต่ศูนย์

**การเปรียบเทียบโมเดลเป็นแบบเบย์** Bayesian information criterion (BIC), marginal likelihood และ Bayes factor ล้วนใช้เหตุผลแบบเบย์ในการเลือกโมเดลโดยไม่ overfit

```figure
bayes-update
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ฟังก์ชันทฤษฎีบทของเบย์ส

```python
def bayes(prior, likelihood, false_positive_rate):
    evidence = likelihood * prior + false_positive_rate * (1 - prior)
    posterior = likelihood * prior / evidence
    return posterior

result = bayes(prior=0.0001, likelihood=0.99, false_positive_rate=0.01)
print(f"P(sick|positive) = {result:.4f}")
```

### ขั้นที่ 2: Naive Bayes classifier

```python
import math
from collections import defaultdict

class NaiveBayes:
    def __init__(self, smoothing=1.0):
        self.smoothing = smoothing
        self.class_counts = defaultdict(int)
        self.word_counts = defaultdict(lambda: defaultdict(int))
        self.class_word_totals = defaultdict(int)
        self.vocab = set()

    def train(self, documents, labels):
        for doc, label in zip(documents, labels):
            self.class_counts[label] += 1
            words = doc.lower().split()
            for word in words:
                self.word_counts[label][word] += 1
                self.class_word_totals[label] += 1
                self.vocab.add(word)

    def predict(self, document):
        words = [word for word in document.lower().split() if word in self.vocab]
        total_docs = sum(self.class_counts.values())
        vocab_size = len(self.vocab)
        best_class = None
        best_score = float("-inf")
        for cls in self.class_counts:
            score = math.log(self.class_counts[cls] / total_docs)
            for word in words:
                count = self.word_counts[cls].get(word, 0)
                total = self.class_word_totals[cls]
                score += math.log((count + self.smoothing) / (total + self.smoothing * vocab_size))
            if score > best_score:
                best_score = score
                best_class = cls
        return best_class
```

Log probability ป้องกัน underflow การคูณความน่าจะเป็นเล็กๆ จำนวนมากให้ตัวเลขที่เล็กเกินไปสำหรับ floating point การรวม log-probability มีเสถียรภาพเชิงตัวเลขและเทียบเท่าทางคณิตศาสตร์

### ขั้นที่ 3: เทรนบนข้อมูลสแปม

```python
train_docs = [
    "win free money now",
    "free lottery ticket winner",
    "claim your prize today free",
    "urgent offer free cash",
    "congratulations you won free",
    "meeting tomorrow at noon",
    "project update attached",
    "can we schedule a call",
    "quarterly report review",
    "lunch on thursday sounds good",
    "team standup notes attached",
    "please review the pull request",
]

train_labels = [
    "spam", "spam", "spam", "spam", "spam",
    "ham", "ham", "ham", "ham", "ham", "ham", "ham",
]

classifier = NaiveBayes()
classifier.train(train_docs, train_labels)

test_messages = [
    "free money waiting for you",
    "meeting rescheduled to friday",
    "you won a free prize",
    "please review the attached report",
]

for msg in test_messages:
    print(f"  '{msg}' -> {classifier.predict(msg)}")
```

### ขั้นที่ 4: ตรวจสอบความน่าจะเป็นที่เรียนรู้ได้

```python
def show_top_words(classifier, cls, n=5):
    vocab_size = len(classifier.vocab)
    total = classifier.class_word_totals[cls]
    probs = {}
    for word in classifier.vocab:
        count = classifier.word_counts[cls].get(word, 0)
        probs[word] = (count + classifier.smoothing) / (total + classifier.smoothing * vocab_size)
    sorted_words = sorted(probs.items(), key=lambda x: x[1], reverse=True)
    for word, prob in sorted_words[:n]:
        print(f"    {word}: {prob:.4f}")

print("\nTop spam words:")
show_top_words(classifier, "spam")
print("\nTop ham words:")
show_top_words(classifier, "ham")
```

## การใช้งาน (Use It)

Scikit-learn มี implementation ของ naive Bayes ที่พร้อมใช้งานระดับ production:

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.metrics import classification_report

vectorizer = CountVectorizer()
X_train = vectorizer.fit_transform(train_docs)
clf = MultinomialNB()
clf.fit(X_train, train_labels)

X_test = vectorizer.transform(test_messages)
predictions = clf.predict(X_test)
for msg, pred in zip(test_messages, predictions):
    print(f"  '{msg}' -> {pred}")
```

อัลกอริทึมเดียวกัน CountVectorizer จัดการ tokenization และการสร้าง vocabulary MultinomialNB จัดการ smoothing และ log-probability ภายใน เวอร์ชันที่เขียนตั้งแต่ศูนย์ของคุณทำสิ่งเดียวกันใน 40 บรรทัด
## Ship It

คลาส NaiveBayes ที่สร้างขึ้นในบทนี้แสดงให้เห็นไปป์ไลน์ทั้งหมด ตั้งแต่การตัดคำ (tokenization) การประมาณความน่าจะเป็นด้วย Laplace smoothing ไปจนถึงการทำนายใน log-space `code/bayes.py` รันได้ตั้งแต่ต้นจนจบโดยไม่ต้องใช้ dependency อื่นนอกจาก standard library ของ Python ส่วน TypeScript port ใน `code/bayes.ts` ใช้เฉพาะ standard library ของ Node

### Conjugate Priors

เมื่อ prior และ posterior อยู่ในตระกูลการแจกแจงเดียวกัน prior นั้นเรียกว่า "conjugate" ซึ่งทำให้การอัปเดตแบบ Bayesian ทำได้อย่างเรียบง่ายทางพีชคณิต คุณได้ posterior ในรูปแบบปิด (closed-form) โดยไม่ต้องทำ numerical integration

| Likelihood | Conjugate Prior | Posterior | Example |
|-----------|----------------|-----------|---------|
| Bernoulli | $\text{Beta}(a, b)$ | $\text{Beta}(a + \text{successes}, b + \text{failures})$ | Coin flip bias estimation |
| Normal (known variance) | $\text{Normal}(\mu_0, \sigma_0)$ | Normal(weighted mean, smaller variance) | Sensor calibration |
| Poisson | $\text{Gamma}(a, b)$ | $\text{Gamma}(a + \text{sum of counts}, b + n)$ | Modeling arrival rates |
| Multinomial | $\text{Dirichlet}(\alpha)$ | $\text{Dirichlet}(\alpha + \text{counts})$ | Topic modeling, language models |

ทำไมเรื่องนี้จึงสำคัญ: ถ้าไม่มี conjugate prior คุณต้องใช้ Monte Carlo sampling หรือ variational inference เพื่อประมาณ posterior แต่ถ้ามี conjugate prior คุณแค่อัปเดตตัวเลขสองตัว

Beta distribution เป็น conjugate prior ที่ใช้บ่อยที่สุดในทางปฏิบัติ $\text{Beta}(a, b)$ แทนความเชื่อของคุณเกี่ยวกับพารามิเตอร์ความน่าจะเป็น ค่าเฉลี่ยคือ $a/(a+b)$ ยิ่ง $a+b$ มีค่ามาก การแจกแจงก็ยิ่งกระจุกตัว (มั่นใจมากขึ้น)

กรณีพิเศษของ Beta prior:
- $\text{Beta}(1, 1)$ คือ uniform คุณไม่มีความเห็นเกี่ยวกับพารามิเตอร์
- $\text{Beta}(10, 10)$ คือมียอดแหลมที่ 0.5 คุณเชื่ออย่างมั่นใจว่าพารามิเตอร์อยู่ใกล้ 0.5
- $\text{Beta}(1, 10)$ คือเบ้เข้าหา 0 คุณเชื่อว่าพารามิเตอร์มีค่าน้อย

กฎการอัปเดตง่ายมาก:

```math
\begin{aligned}
\text{Prior:} \quad & \text{Beta}(a, b) \\
\text{Data:} \quad & s \text{ successes}, f \text{ failures} \\
\text{Posterior:} \quad & \text{Beta}(a + s, b + f)
\end{aligned}
```

ไม่มี integral ไม่มี sampling มีแค่การบวก

### Sequential Bayesian Updating

การอนุมานแบบ Bayesian เป็นไปตามลำดับตามธรรมชาติ posterior ของวันนี้กลายเป็น prior ของวันพรุ่งนี้ นี่คือวิธีที่ระบบจริงเรียนรู้ทีละน้อยโดยไม่ต้องประมวลผลข้อมูลในอดีตทั้งหมดใหม่

ตัวอย่างรูปธรรม: ประมาณว่าเหรียญนั้นเที่ยงตรงหรือไม่

**วันที่ 1: ยังไม่มีข้อมูล**
เริ่มด้วย $\text{Beta}(1, 1)$ ซึ่งเป็น uniform prior คุณยังไม่มีความเห็น
- ค่าเฉลี่ยของ prior: 0.5
- Prior แบนราบตลอดช่วง [0, 1]

**วันที่ 2: สังเกตได้ออกหัว 7 ครั้ง ก้อย 3 ครั้ง**
$\text{Posterior} = \text{Beta}(1 + 7, 1 + 3) = \text{Beta}(8, 4)$
- ค่าเฉลี่ยของ posterior: $8/12 = 0.667$
- หลักฐานชี้ว่าเหรียญมีความเอนเอียงไปทางหัว

**วันที่ 3: สังเกตได้ออกหัวเพิ่มอีก 5 ครั้ง ก้อยเพิ่มอีก 5 ครั้ง**
ใช้ posterior ของเมื่อวานเป็น prior ของวันนี้
$\text{Posterior} = \text{Beta}(8 + 5, 4 + 5) = \text{Beta}(13, 9)$
- ค่าเฉลี่ยของ posterior: $13/22 = 0.591$
- ข้อมูลใหม่ที่สมดุลดึงค่าประมาณกลับเข้าหา 0.5

```mermaid
graph LR
    A["Prior<br/>Beta(1,1)<br/>mean = 0.50"] -->|"7H, 3T"| B["Posterior 1<br/>Beta(8,4)<br/>mean = 0.67"]
    B -->|"becomes prior"| C["Prior 2<br/>Beta(8,4)"]
    C -->|"5H, 5T"| D["Posterior 2<br/>Beta(13,9)<br/>mean = 0.59"]
```

ลำดับของการสังเกตไม่สำคัญ $\text{Beta}(1,1)$ ที่อัปเดตด้วยผลออกหัว 12 ครั้งและก้อย 8 ครั้งทั้งหมดในคราวเดียวให้ผลเป็น $\text{Beta}(13, 9)$ เหมือนกัน การอัปเดตตามลำดับและการอัปเดตแบบ batch เทียบเท่ากันทางคณิตศาสตร์ แต่การอัปเดตตามลำดับช่วยให้คุณตัดสินใจได้ในแต่ละขั้นโดยไม่ต้องเก็บข้อมูลดิบไว้

นี่คือรากฐานของ online learning ในระบบ ML จริง Thompson sampling สำหรับ bandit, ระบบแนะนำแบบ incremental และตัวตรวจจับความผิดปกติแบบ streaming ล้วนใช้รูปแบบนี้

### Connection to A/B Testing

A/B testing ก็คือการอนุมานแบบ Bayesian ที่แฝงตัวอยู่

สถานการณ์: คุณกำลังทดสอบสีปุ่มสองสี Variant A (สีน้ำเงิน) และ variant B (สีเขียว) คุณต้องการรู้ว่าอันไหนได้คลิกมากกว่ากัน

A/B test แบบ Bayesian:

1. **Prior.** เริ่มด้วย $\text{Beta}(1, 1)$ สำหรับทั้งสอง variant ไม่มีความชอบล่วงหน้า
2. **Data.** Variant A: 50 คลิกจาก 1000 ครั้งที่เข้าชม Variant B: 65 คลิกจาก 1000 ครั้งที่เข้าชม
3. **Posteriors.**
   - A: $\text{Beta}(1 + 50, 1 + 950) = \text{Beta}(51, 951)$ ค่าเฉลี่ย = 0.051
   - B: $\text{Beta}(1 + 65, 1 + 935) = \text{Beta}(66, 936)$ ค่าเฉลี่ย = 0.066
4. **Decision.** คำนวณ $P(B > A)$ ซึ่งคือความน่าจะเป็นที่ conversion rate จริงของ B สูงกว่าของ A

การคำนวณ $P(B > A)$ เชิงวิเคราะห์ทำได้ยาก แต่ Monte Carlo ทำให้มันง่ายมาก:

```
1. Draw 100,000 samples from Beta(51, 951)  -> samples_A
2. Draw 100,000 samples from Beta(66, 936)  -> samples_B
3. P(B > A) = fraction of samples where B > A
```

ถ้า $P(B > A) > 0.95$ ให้ปล่อย variant B ถ้าอยู่ระหว่าง 0.05 ถึง 0.95 ให้เก็บข้อมูลต่อไป ถ้า $P(B > A) < 0.05$ ให้ปล่อย variant A

ข้อดีเมื่อเทียบกับ A/B testing แบบ frequentist:
- ได้คำกล่าวความน่าจะเป็นโดยตรง: "มีโอกาส 97% ที่ B ดีกว่า"
- ไม่ต้องสับสนกับ p-value ไม่ต้องคอยบอกว่า "ไม่สามารถปฏิเสธสมมติฐานว่างได้"
- ตรวจผลได้ทุกเมื่อโดยไม่ทำให้อัตรา false positive พุ่งสูงขึ้น (ไม่มีปัญหา "peeking")
- ใส่ความรู้เดิมเข้าไปได้ (เช่น การทดสอบก่อนหน้าชี้ว่า conversion rate มักอยู่ที่ 3-8%)

| Aspect | Frequentist A/B | Bayesian A/B |
|--------|----------------|--------------|
| Output | p-value | $P(B > A)$ |
| Interpretation | "How surprising is this data if A=B?" | "How likely is B better than A?" |
| Early stopping | Inflates false positives | Safe at any point (given a well-chosen prior and correctly specified model) |
| Prior knowledge | Not used | Encoded as Beta prior |
| Decision rule | $p < 0.05$ | $P(B > A) > \text{threshold}$ |

## แบบฝึกหัด (Exercises)

1. **Multiple tests.** ผู้ป่วยคนหนึ่งตรวจได้ผลบวกสองครั้งจากการตรวจอิสระสองครั้ง (แต่ละครั้งแม่นยำ 99% และความชุกของโรคคือ 1 ใน 10,000) $P(\text{sick})$ เป็นเท่าไรหลังการตรวจทั้งสองครั้ง ใช้ posterior จากการตรวจครั้งแรกเป็น prior ของการตรวจครั้งที่สอง

2. **Smoothing impact.** รัน spam classifier ด้วยค่า smoothing 0.01, 0.1, 1.0 และ 10.0 ความน่าจะเป็นของคำที่มีค่าสูงสุดเปลี่ยนไปอย่างไร และจะเกิดอะไรขึ้นเมื่อ smoothing=0 กับคำที่ปรากฏเฉพาะใน ham

3. **Add features.** ขยายคลาส NaiveBayes ให้ใช้ความยาวของข้อความ (สั้น/ยาว) เป็น feature ควบคู่ไปกับจำนวนคำ ประมาณ $P(\text{short} \mid \text{spam})$ และ $P(\text{short} \mid \text{ham})$ จากข้อมูลการเทรน แล้วรวมเข้ากับคะแนนการทำนาย

4. **MAP by hand.** กำหนดข้อมูลที่สังเกตได้ (ออกหัว 7 ครั้งจากการโยนเหรียญ 10 ครั้ง) คำนวณค่าประมาณ MAP ของ bias โดยใช้ $\text{Beta}(2,2)$ prior แล้วเทียบกับค่าประมาณ MLE ($7/10$)

### Hints

**Exercise 1.** เรียก `bayes` หนึ่งครั้งเพื่อได้ posterior หลังการตรวจครั้งที่ 1 จากนั้นเรียกอีกครั้งโดยใช้ posterior นั้นเป็น prior `sequential_bayes(prior, likelihood, false_positive_rate, 2)` ต้องให้ค่าเดียวกัน ใกล้เคียงกับ 0.5

**Exercise 2.** สร้าง `NaiveBayes(smoothing=s)` หนึ่งตัวสำหรับแต่ละค่า เทรนบนข้อมูลชุดเดียวกัน แล้วพิมพ์ `top_words` ออกมาสำหรับแต่ละตัว เมื่อ smoothing เป็น 0 คำที่ไม่เคยปรากฏใน spam จะได้ความน่าจะเป็น 0 ทำให้ log ของมันไม่ถูกนิยาม

**Exercise 3.** นับว่ามีข้อความ spam และ ham กี่ข้อความที่สั้น หารด้วยจำนวนข้อความในแต่ละคลาส แล้วบวก log ของอัตราส่วนนั้นเข้ากับคะแนนใน `predict` ตรวจสอบว่าความน่าจะเป็นสองค่าของแต่ละคลาสรวมกันได้ 1

**Exercise 4.** เมื่อใช้ $\text{Beta}(\alpha, \beta)$ prior ค่าประมาณ MAP คือ $\frac{h + \alpha - 1}{n + \alpha + \beta - 2}$ แทนค่า $h = 7$ และ $n = 10$ ผลลัพธ์ต้องอยู่ระหว่าง MLE (0.7) กับ mode ของ prior (0.5)

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Prior | "My initial guess" | $P(\text{hypothesis})$ before observing evidence. In ML: the regularization term. |
| Likelihood | "How well the data fits" | $P(\text{evidence} \mid \text{hypothesis})$. How probable the observed data is under a specific hypothesis. |
| Posterior | "My updated belief" | $P(\text{hypothesis} \mid \text{evidence})$. The prior multiplied by the likelihood, then normalized. |
| Evidence | "The normalizing constant" | $P(\text{data})$ across all hypotheses. Ensures the posterior sums to 1. |
| Naive Bayes | "That simple text classifier" | A classifier that assumes features are independent given the class. Works well despite the false assumption. |
| Laplace smoothing | "Add-one smoothing" | Adding a small count to every feature to prevent zero probabilities from unseen data. |
| MLE | "Just use the frequencies" | Choose parameters that maximize $P(\text{data} \mid \text{parameters})$. No prior. Can overfit with small data. |
| MAP | "MLE with a prior" | Choose parameters that maximize $P(\text{data} \mid \text{parameters}) \cdot P(\text{parameters})$. Equivalent to regularized MLE. |
| Log-probability | "Work in log space" | Using $\log(P)$ instead of $P$ to avoid floating-point underflow when multiplying many small numbers. |
| False positive | "A wrong alarm" | The test says positive, but the true state is negative. Drives the base rate fallacy. |

## อ่านเพิ่มเติม (Further Reading)

- [3Blue1Brown: Bayes' theorem](https://www.youtube.com/watch?v=HZGCoVF3YvM) - คำอธิบายเชิงภาพพร้อมตัวอย่างการตรวจทางการแพทย์
- [Stanford CS229: Generative Learning Algorithms](https://cs229.stanford.edu/main_notes.pdf) - naive Bayes และความเชื่อมโยงกับ discriminative models
- [Think Bayes](https://greenteapress.com/wp/think-bayes/) - หนังสือฟรี สถิติ Bayesian พร้อมโค้ด Python
- [scikit-learn Naive Bayes](https://scikit-learn.org/stable/modules/naive_bayes.html) - การ implement ระดับ production และเมื่อใดควรใช้แต่ละ variant
