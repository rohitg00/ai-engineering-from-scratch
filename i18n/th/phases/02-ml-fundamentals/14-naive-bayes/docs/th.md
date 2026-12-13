# Naive Bayes

> สมมติฐาน "naive" นั้นผิด แต่ก็ใช้งานได้ นี่แหละคือความสวยงามของมัน

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 2, Lessons 01-07 (classification, Bayes' theorem)
**Time:** ~75 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน Multinomial Naive Bayes ตั้งแต่ศูนย์ พร้อม Laplace smoothing สำหรับการจำแนกประเภทข้อความ
- อธิบายว่าทำไมสมมติฐานความเป็นอิสระแบบ naive จึงผิดในเชิงคณิตศาสตร์ แต่ยังให้การจัดอันดับคลาสที่ถูกต้องในทางปฏิบัติ
- เปรียบเทียบ variant ของ Multinomial, Bernoulli และ Gaussian Naive Bayes และเลือกตัวที่เหมาะกับประเภทของ feature
- ประเมิน Naive Bayes เทียบกับ logistic regression บนข้อมูล high-dimensional sparse และอธิบาย bias-variance tradeoff ที่เกิดขึ้น

## ปัญหา (The Problem)

คุณต้องจำแนกประเภทของข้อความ เช่น อีเมลเป็นสแปมหรือไม่ใช่สแปม รีวิวลูกค้าเป็นเชิงบวกหรือเชิงลบ ticket ของฝ่ายซัพพอร์ตอยู่ในหมวดหมู่ไหน คุณมี feature หลายพันตัว (หนึ่งตัวต่อหนึ่งคำ) และมีข้อมูลสำหรับเทรนจำกัด

classifier ส่วนใหญ่มักทำงานได้ไม่ดีในสถานการณ์นี้ Logistic regression ต้องการตัวอย่างจำนวนมากพอที่จะประมาณค่าน้ำหนักหลายพันตัวได้อย่างน่าเชื่อถือ Decision tree แบ่งข้อมูลทีละคำ และ overfit อย่างรุนแรง ส่วน KNN ใน 10,000 มิติไม่มีความหมาย เพราะทุกจุดอยู่ห่างจากจุดอื่นๆ เท่ากันหมด

Naive Bayes รับมือกับปัญหานี้ได้ดี แม้มันจะตั้งสมมติฐานที่ผิดในเชิงคณิตศาสตร์ (ว่าทุก feature เป็นอิสระต่อกันเมื่อกำหนดคลาสแล้ว) แต่ก็ยังทำงานได้ดีกว่าโมเดลที่ "ฉลาดกว่า" ในงานจำแนกข้อความ โดยเฉพาะเมื่อชุดข้อมูลเทรนมีขนาดเล็ก มันเทรนด้วยการอ่านข้อมูลเพียงรอบเดียว ขยายไปถึงหลายล้าน feature ได้ และให้ค่าความน่าจะเป็นออกมา (แม้ว่าค่าเหล่านี้มักไม่ค่อย calibrate เนื่องจากสมมติฐานความเป็นอิสระ)

การทำความเข้าใจว่าทำไมสมมติฐานที่ผิดจึงนำไปสู่การพยากรณ์ที่ดีได้ จะสอนให้คุณรู้จักแก่นสำคัญของ machine learning: โมเดลที่ดีที่สุดไม่ใช่โมเดลที่ถูกต้องที่สุด แต่คือโมเดลที่มี bias-variance tradeoff ดีที่สุดสำหรับข้อมูลของคุณ
## แนวคิด (The Concept)

### ทฤษฎีบทของเบย์ (ทบทวนอย่างรวดเร็ว)

ทฤษฎีบทของเบย์กลับทิศทางของความน่าจะเป็นแบบมีเงื่อนไข:

```math
P(\text{class} \mid \text{features}) = \frac{P(\text{features} \mid \text{class}) \cdot P(\text{class})}{P(\text{features})}
```

เราต้องการ `P(class | features)` ซึ่งคือความน่าจะเป็นที่เอกสารหนึ่งจะอยู่ในคลาสหนึ่ง เมื่อรู้คำที่อยู่ในเอกสารนั้น เราคำนวณค่านี้ได้จาก:

- `P(features | class)` คือ likelihood ของการพบคำเหล่านี้ในเอกสารของคลาสนี้
- `P(class)` คือ prior ของคลาส (สแปมพบบ่อยแค่ไหนโดยทั่วไป?)
- `P(features)` คือ evidence ซึ่งเหมือนกันทุกคลาส จึงตัดทิ้งได้เมื่อเปรียบเทียบ

คลาสที่มี `P(class | features)` สูงที่สุดจะชนะ

### สมมติฐานความเป็นอิสระแบบไร้เดียงสา

การคำนวณ `P(features | class)` แบบแม่นยำต้องประมาณความน่าจะเป็นร่วมของ feature ทั้งหมดพร้อมกัน ถ้ามี vocabulary 10,000 คำ คุณต้องประมาณการแจกแจงสำหรับ $2^{10{,}000}$ รูปแบบที่เป็นไปได้ ซึ่งเป็นไปไม่ได้

สมมติฐานแบบไร้เดียงสาคือ feature ทุกตัวเป็นอิสระต่อกันเมื่อกำหนดคลาส

```math
P(w_1, w_2, \ldots, w_n \mid \text{class}) = P(w_1 \mid \text{class}) \cdot P(w_2 \mid \text{class}) \cdots P(w_n \mid \text{class})
```

แทนที่จะประมาณการแจกแจงร่วมที่เป็นไปไม่ได้เพียงตัวเดียว คุณประมาณการแจกแจงแบบ feature ทีละตัวจำนวน $n$ ตัวที่ง่ายกว่ามาก แต่ละตัวต้องการแค่การนับ

สมมติฐานนี้ผิดชัดเจน คำว่า "machine" กับ "learning" ไม่ได้เป็นอิสระต่อกันในเอกสารใดเลย แต่ classifier ไม่ต้องการค่าความน่าจะเป็นที่ถูกต้อง สิ่งที่ต้องการคือการจัดอันดับที่ถูกต้อง คือคลาสไหนมีความน่าจะเป็นสูงสุด สมมติฐานความเป็นอิสระทำให้เกิดความคลาดเคลื่อนเชิงระบบ แต่ความคลาดเคลื่อนเหล่านั้นส่งผลต่อทุกคลาสในทิศทางใกล้เคียงกัน ลำดับการจัดอันดับจึงยังถูกต้อง

### ทำไมมันยังใช้ได้ผล

มีเหตุผลสามข้อ:

1. **การจัดอันดับสำคัญกว่าการปรับเทียบ** การแบ่งประเภทต้องการแค่ให้คลาสอันดับหนึ่งถูกต้องเท่านั้น ต่อให้ $P(\text{spam}) = 0.99999$ ทั้งที่ความน่าจะเป็นจริงคือ 0.7 classifier ก็ยังเลือกสแปมได้ถูกต้อง เราไม่จำเป็นต้องได้ความน่าจะเป็นที่ถูกต้อง เราต้องการผู้ชนะที่ถูกต้อง

2. **bias สูง variance ต่ำ** สมมติฐานความเป็นอิสระคือ prior ที่แข็งแรง มันจำกัดโมเดลอย่างมาก ซึ่งช่วยป้องกัน overfitting เมื่อข้อมูลเทรนมีจำกัด โมเดลที่ผิดเล็กน้อยแต่เสถียรดีกว่าโมเดลที่ถูกในทางทฤษฎีแต่แกว่งมาก นี่คือ bias-variance tradeoff ที่เกิดขึ้นจริง

3. **feature ที่ซ้ำซ้อนไม่ทำให้ผลเอียงไปทางผิด** feature ที่มีความสัมพันธ์กันให้หลักฐานที่ซ้ำซ้อน classifier นับหลักฐานนี้ซ้ำ แต่มันนับซ้ำให้คลาสที่ถูกต้องด้วยเช่นกัน ถ้า "machine" กับ "learning" ปรากฏด้วยกันเสมอ ทั้งสองคำจะเป็นหลักฐานสนับสนุนคลาส "tech" NB นับทั้งสองคำแยกกัน จึงนับซ้ำ แต่นับซ้ำให้คลาสที่ถูกต้อง

เหตุผลข้อที่สี่ซึ่งเป็นเรื่องเชิงปฏิบัติ: Naive Bayes เร็วมาก การเทรนคือการไล่ข้อมูลผ่านเพียงรอบเดียวเพื่อนับความถี่ ส่วนการทำนายคือการคูณเมทริกซ์ คุณเทรนบนเอกสารหนึ่งล้านฉบับได้ในไม่กี่วินาที ความเร็วนี้ทำให้คุณทดลองได้เร็วขึ้น ลอง feature set ได้มากขึ้น และรันการทดลองได้มากกว่าโมเดลที่ช้ากว่า

### คณิตศาสตร์ทีละขั้น

มาไล่ดูตัวอย่างรูปธรรมกัน สมมติว่ามีสองคลาสคือ spam กับ not-spam และ vocabulary มีสามคำคือ "free", "money", "meeting"

ข้อมูลเทรน:
- อีเมลสแปมมีคำว่า "free" 80 ครั้ง "money" 60 ครั้ง "meeting" 10 ครั้ง (รวม 150 คำ)
- อีเมลที่ไม่ใช่สแปมมีคำว่า "free" 5 ครั้ง "money" 10 ครั้ง "meeting" 100 ครั้ง (รวม 115 คำ)
- อีเมล 40% เป็นสแปม และ 60% ไม่ใช่สแปม

เมื่อใช้ Laplace smoothing ($\alpha=1$):

```math
\begin{aligned}
P(\text{free} \mid \text{spam}) &= (80 + 1) / (150 + 3) = 81/153 = 0.529 \\
P(\text{money} \mid \text{spam}) &= (60 + 1) / (150 + 3) = 61/153 = 0.399 \\
P(\text{meeting} \mid \text{spam}) &= (10 + 1) / (150 + 3) = 11/153 = 0.072 \\[6pt]
P(\text{free} \mid \text{not-spam}) &= (5 + 1) / (115 + 3) = 6/118 = 0.051 \\
P(\text{money} \mid \text{not-spam}) &= (10 + 1) / (115 + 3) = 11/118 = 0.093 \\
P(\text{meeting} \mid \text{not-spam}) &= (100 + 1) / (115 + 3) = 101/118 = 0.856
\end{aligned}
```

อีเมลใหม่มีคำว่า: "free" (2 ครั้ง), "money" (1 ครั้ง), "meeting" (0 ครั้ง)

```math
\begin{aligned}
\log P(\text{spam} \mid \text{email}) &= \log(0.4) + 2 \log(0.529) + 1 \log(0.399) + 0 \log(0.072) \\
&= -0.916 + 2(-0.637) + (-0.919) + 0 \\
&= -3.109 \\[6pt]
\log P(\text{not-spam} \mid \text{email}) &= \log(0.6) + 2 \log(0.051) + 1 \log(0.093) + 0 \log(0.856) \\
&= -0.511 + 2(-2.976) + (-2.375) + 0 \\
&= -8.838
\end{aligned}
```

สแปมชนะด้วยคะแนนที่ห่างมาก คำว่า "free" ที่ปรากฏสองครั้งเป็นหลักฐานที่แข็งแรงสำหรับสแปม ให้สังเกตว่าการที่ "meeting" ไม่ปรากฏไม่ได้มีผลต่อผลรวม log ทั้งสองฝั่ง ($0 \cdot \log P$) ใน Multinomial NB คำที่ไม่ปรากฏไม่มีผลใดๆ ส่วน Bernoulli NB เป็นตัวที่สร้างแบบจำลองการไม่ปรากฏของคำไว้อย่างชัดเจน

### สามรูปแบบ

Naive Bayes มีสามรูปแบบ แต่ละแบบจำลอง `P(feature | class)` ต่างกัน

#### Multinomial Naive Bayes

จำลองแต่ละ feature เป็นจำนวนนับ เหมาะกับข้อมูลข้อความที่ feature เป็นความถี่ของคำหรือค่า TF-IDF

```math
P(\text{word}_i \mid \text{class}) = \frac{\text{count of } \text{word}_i \text{ in class} + \alpha}{\text{total words in class} + \alpha \cdot \text{vocab\_size}}
```

`alpha` คือ Laplace smoothing (อธิบายด้านล่าง) รูปแบบนี้เป็นตัวหลักสำหรับการแบ่งประเภทข้อความ

#### Gaussian Naive Bayes

จำลองแต่ละ feature เป็นการแจกแจงแบบปกติ เหมาะกับ feature ที่เป็นค่าต่อเนื่อง

```math
P(x_i \mid \text{class}) = \frac{1}{\sqrt{2 \pi \cdot \text{var}}} \cdot \exp\left(-\frac{(x_i - \text{mean})^2}{2 \cdot \text{var}}\right)
```

แต่ละคลาสมี mean และ variance ของตัวเองสำหรับแต่ละ feature วิธีนี้ใช้ได้ดีเมื่อ feature ในแต่ละคลาสมีการแจกแจงรูประฆังจริงๆ

#### Bernoulli Naive Bayes

จำลองแต่ละ feature เป็นค่าไบนารี (มีหรือไม่มี) เหมาะกับข้อความสั้นหรือเวกเตอร์ feature แบบไบนารี

```math
P(\text{word}_i \mid \text{class}) = \frac{\text{docs in class containing } \text{word}_i + \alpha}{\text{total docs in class} + 2 \alpha}
```

ต่างจาก Multinomial ตรงที่ Bernoulli หักคะแนนการไม่มีคำอย่างชัดเจน ถ้า "free" มักปรากฏในสแปมแต่ไม่มีในอีเมลฉบับนี้ Bernoulli จะนับสิ่งนั้นเป็นหลักฐานต่อต้านสแปม

### เลือกใช้แต่ละรูปแบบเมื่อไร

| รูปแบบ | ประเภท feature | เหมาะกับ | ตัวอย่าง |
|---------|-------------|----------|---------|
| Multinomial | จำนวนนับหรือความถี่ | การแบ่งประเภทข้อความ, bag-of-words | สแปมอีเมล, การจำแนกหัวข้อ |
| Gaussian | ค่าต่อเนื่อง | ข้อมูลตารางที่ feature ค่อนข้างเป็นการแจกแจงปกติ | การจำแนก Iris, ข้อมูลเซนเซอร์ |
| Bernoulli | ไบนารี (0/1) | ข้อความสั้น, เวกเตอร์ feature แบบไบนารี | สแปม SMS, feature แบบมี/ไม่มี |

### Laplace Smoothing

จะเกิดอะไรขึ้นเมื่อคำหนึ่งปรากฏในข้อมูลทดสอบ แต่ไม่เคยปรากฏในข้อมูลเทรนของคลาสนั้นเลย

ถ้าไม่ใช้ smoothing: `P(word | class) = 0/N = 0` ศูนย์เพียงตัวเดียวที่คูณเข้าไปในผลคูณทั้งหมดจะทำให้ `P(class | features) = 0` โดยไม่สนหลักฐานอื่นทั้งหมด คำที่ไม่เคยเห็นเพียงคำเดียวทำลายการทำนายทั้งหมดได้ ไม่ว่าหลักฐานอื่นจะสนับสนุนมากแค่ไหนก็ตาม

Laplace smoothing จะบวกจำนวนนับเล็กๆ `alpha` (โดยปกติคือ 1) เข้ากับจำนวนนับของทุก feature

```math
P(\text{word}_i \mid \text{class}) = \frac{\text{count}(\text{word}_i, \text{class}) + \alpha}{\text{total\_words\_in\_class} + \alpha \cdot \text{vocab\_size}}
```

เมื่อมี $\alpha=1$ ทุกคำจะได้ความน่าจะเป็นอย่างน้อยเล็กน้อยหนึ่งค่า คำว่า "discombobulate" ที่ปรากฏในอีเมลทดสอบจะไม่ทำให้ความน่าจะเป็นของสแปมตกลงไปเป็นศูนย์อีกต่อไป smoothing นี้มีการตีความแบบเบย์เซียน คือเทียบเท่ากับการใส่ uniform Dirichlet prior ให้กับการแจกแจงของคำ

alpha ที่สูงขึ้นหมายถึง smoothing ที่แรงขึ้น (การแจกแจงสม่ำเสมอมากขึ้น) alpha ที่ต่ำลงหมายถึงโมเดลเชื่อข้อมูลมากขึ้น alpha เป็น hyperparameter ที่คุณต้องปรับเอง

ผลของ alpha:

| Alpha | ผลที่เกิดขึ้น | เมื่อไรควรใช้ |
|-------|--------|-------------|
| 0.001 | แทบไม่มี smoothing เชื่อข้อมูล | ชุดข้อมูลเทรนใหญ่มาก และไม่คาดว่าจะมี feature ที่ไม่เคยเห็น |
| 0.1 | smoothing เบา | ชุดข้อมูลเทรนใหญ่ |
| 1.0 | Laplace smoothing มาตรฐาน | จุดเริ่มต้นตามค่าปกติ |
| 10.0 | smoothing หนัก ทำให้การแจกแจงแบนราบ | ชุดข้อมูลเทรนเล็กมาก และคาดว่าจะมี feature ที่ไม่เคยเห็นจำนวนมาก |

### การคำนวณในพื้นที่ log

การคูณความน่าจะเป็นหลักร้อยตัว (แต่ละค่าน้อยกว่า 1) ทำให้เกิด floating-point underflow ผลคูณจะกลายเป็นศูนย์ในระบบ floating point ทั้งที่ค่าจริงเป็นจำนวนบวกที่น้อยมาก

วิธีแก้คือทำงานในพื้นที่ log แทนการคูณความน่าจะเป็น ให้บวก logarithm ของค่าเหล่านั้นแทน:

```math
\log P(\text{class} \mid x_1, x_2, \ldots, x_n) = \log P(\text{class}) + \sum_i \log P(x_i \mid \text{class})
```

วิธีนี้ทำให้การทำนายกลายเป็น dot product:

```
log_scores = X @ log_feature_probs.T + log_class_priors
prediction = argmax(log_scores)
```

การคูณเมทริกซ์ นี่คือเหตุผลที่การทำนายของ Naive Bayes เร็วมาก เพราะเป็นการดำเนินการแบบเดียวกับโมเดลเชิงเส้นชั้นเดียว

### Naive Bayes เทียบกับ Logistic Regression

ทั้งสองเป็น linear classifier สำหรับข้อความ ความต่างอยู่ที่สิ่งที่แต่ละตัวจำลอง

| ประเด็น | Naive Bayes | Logistic Regression |
|--------|------------|-------------------|
| ประเภท | Generative (จำลอง $P(X \mid Y){}$) | Discriminative (จำลอง $P(Y \mid X){}$) |
| การเทรน | นับความถี่ | ปรับ loss function ให้เหมาะสม |
| ข้อมูลน้อย | ดีกว่า (prior ที่แข็งแรงช่วยได้) | แย่กว่า (ข้อมูลไม่พอประมาณน้ำหนัก) |
| ข้อมูลมาก | แย่กว่า (สมมติฐานที่ผิดสร้างผลเสีย) | ดีกว่า (เส้นแบ่งยืดหยุ่นกว่า) |
| feature | สมมติว่าเป็นอิสระ | จัดการความสัมพันธ์ได้ |
| ความเร็ว | ไล่ผ่านรอบเดียว เร็วมาก | การหาค่าเหมาะสมแบบวนซ้ำ |
| การปรับเทียบ | ความน่าจะเป็นไม่แม่น | ความน่าจะเป็นแม่นกว่า |

กฎง่ายๆ: เริ่มจาก Naive Bayes ถ้ามีข้อมูลเพียงพอและประสิทธิภาพของ NB คงที่แล้ว ให้เปลี่ยนไปใช้ logistic regression

### pipeline การแบ่งประเภท

```mermaid
flowchart LR
    A[Raw Text] --> B[Tokenize]
    B --> C[Build Vocabulary]
    C --> D[Count Word Frequencies]
    D --> E[Apply Smoothing]
    E --> F[Compute Log Probabilities]
    F --> G[Predict: argmax P class given words]

    style A fill:#f9f,stroke:#333
    style G fill:#9f9,stroke:#333
```

ในทางปฏิบัติ เราทำงานในพื้นที่ log เพื่อหลีกเลี่ยง floating-point underflow แทนการคูณความน่าจะเป็นเล็กๆ จำนวนมาก เราบวก logarithm ของมันแทน:

```math
\log P(\text{class} \mid \text{features}) = \log P(\text{class}) + \sum_i \log P(\text{feature}_i \mid \text{class})
```

```figure
naive-bayes
```
## สร้างเอง (Build It)

โค้ดใน `code/naive_bayes.py` เขียน MultinomialNB และ GaussianNB ตั้งแต่ศูนย์ทั้งสองตัว

### MultinomialNB

การเขียนจากศูนย์:

1. **fit(X, y)**: สำหรับแต่ละคลาส นับความถี่ของแต่ละ feature เพิ่ม Laplace smoothing คำนวณ log probability และเก็บ class priors (log ของความถี่แต่ละคลาส)

2. **predict_log_proba(X)**: สำหรับแต่ละตัวอย่าง คำนวณ $\log P(\text{class})$ บวกกับผลรวมของ $\log P(\text{feature}_i \mid \text{class})$ ของทุกคลาส ซึ่งเป็นการคูณเมทริกซ์: X @ log_probs.T + log_priors

3. **predict(X)**: คืนค่าคลาสที่มี log probability สูงที่สุด

```python
class MultinomialNB:
    def __init__(self, alpha=1.0):
        self.alpha = alpha

    def fit(self, X, y):
        classes = np.unique(y)
        n_classes = len(classes)
        n_features = X.shape[1]

        self.classes_ = classes
        self.class_log_prior_ = np.zeros(n_classes)
        self.feature_log_prob_ = np.zeros((n_classes, n_features))

        for i, c in enumerate(classes):
            X_c = X[y == c]
            self.class_log_prior_[i] = np.log(X_c.shape[0] / X.shape[0])
            counts = X_c.sum(axis=0) + self.alpha
            self.feature_log_prob_[i] = np.log(counts / counts.sum())

        return self
```

ประเด็นสำคัญคือ หลังจาก fit แล้ว การ predict ก็แค่คูณเมทริกซ์และบวก bias นี่คือเหตุผลที่ Naive Bayes เร็วมาก

### GaussianNB

สำหรับ feature ที่เป็นค่าต่อเนื่อง เราประมาณค่า mean และ variance ของแต่ละ feature ในแต่ละคลาส

```python
class GaussianNB:
    def __init__(self):
        pass

    def fit(self, X, y):
        classes = np.unique(y)
        self.classes_ = classes
        self.means_ = np.zeros((len(classes), X.shape[1]))
        self.vars_ = np.zeros((len(classes), X.shape[1]))
        self.priors_ = np.zeros(len(classes))

        for i, c in enumerate(classes):
            X_c = X[y == c]
            self.means_[i] = X_c.mean(axis=0)
            self.vars_[i] = X_c.var(axis=0) + 1e-9
            self.priors_[i] = X_c.shape[0] / X.shape[0]

        return self
```

การ predict ใช้ Gaussian PDF ของแต่ละ feature แล้วคูณรวมกันข้าม feature (ในพื้นที่ log จะกลายเป็นการบวก)

### ตัวอย่าง: การจำแนกข้อความ

โค้ดสร้างข้อมูล bag-of-words สังเคราะห์ที่จำลองสองคลาส (บทความเทคโนโลยีกับบทความกีฬา) แต่ละคลาสมีการกระจายความถี่ของคำที่ต่างกัน MultinomialNB จำแนกข้อมูลเหล่านี้โดยใช้จำนวนคำ

ข้อมูลสังเคราะห์ถูกสร้างดังนี้ เราสร้าง "คำ" 200 คำ (คอลัมน์ feature) คำที่ 0-39 มีความถี่สูงในบทความเทคโนโลยีและต่ำในบทความกีฬา คำที่ 80-119 มีความถี่สูงในบทความกีฬาและต่ำในบทความเทคโนโลยี คำที่ 40-79 มีความถี่ปานกลางในทั้งสองคลาส ผลคือสถานการณ์ที่สมจริง โดยบางคำเป็นตัวบ่งชี้คลาสที่ชัดเจน ส่วนคำอื่นเป็น noise

### ตัวอย่าง: Feature ที่เป็นค่าต่อเนื่อง

โค้ดสร้างข้อมูลคล้าย Iris (3 คลาส 4 feature เป็นกลุ่ม Gaussian) GaussianNB จำแนกโดยใช้ mean และ variance ของแต่ละคลาส แต่ละคลาสมีจุดศูนย์กลาง (mean vector) และการกระจาย (variance) ที่ต่างกัน จำลองข้อมูลในโลกจริงที่ค่าที่วัดได้แตกต่างกันอย่างเป็นระบบระหว่างหมวดหมู่

โค้ดยังแสดง:
- **การเปรียบเทียบ smoothing:** เทรน MultinomialNB ด้วยค่า alpha ต่างกันเพื่อดูผลของความแรง smoothing ต่อ accuracy
- **การทดลองขนาดข้อมูลเทรน:** accuracy ของ NB เพิ่มขึ้นอย่างไรเมื่อข้อมูลเทรนเพิ่มจาก 20 เป็น 1600 ตัวอย่าง NB ได้ accuracy ที่ใช้ได้แม้มีตัวอย่างน้อยมาก ซึ่งเป็นข้อได้เปรียบหลักของมัน
- **Confusion matrix:** precision, recall และ F1 score ของแต่ละคลาส เพื่อดูว่า NB ผิดพลาดตรงไหน

### ความเร็วในการ Predict

การ predict ของ Naive Bayes คือการคูณเมทริกซ์ สำหรับ $n$ ตัวอย่าง $d$ feature และ $k$ คลาส:
- MultinomialNB: การคูณเมทริกซ์หนึ่งครั้ง $(n \times d) \mathbin{@} (d \times k) = O(n \cdot d \cdot k)$
- GaussianNB: การประเมิน Gaussian PDF $n \cdot k$ ครั้ง แต่ละครั้งครอบคลุม $d$ feature = $O(n \cdot d \cdot k)$

ทั้งสองแบบเป็นเชิงเส้นในทุกมิติ เทียบกับ KNN (ที่ต้องคำนวณระยะห่างไปยังทุกจุดในข้อมูลเทรน) หรือ SVM ที่ใช้ RBF kernel (ที่ต้องประเมิน kernel เทียบกับทุก support vector) NB เร็วกว่าอย่างมากในตอนทำ prediction

## ใช้งานจริง (Use It)

ด้วย sklearn ทั้งสองตัวใช้เพียงบรรทัดเดียว:

```python
from sklearn.naive_bayes import GaussianNB, MultinomialNB

gnb = GaussianNB()
gnb.fit(X_train, y_train)
print(f"GaussianNB accuracy: {gnb.score(X_test, y_test):.3f}")

mnb = MultinomialNB(alpha=1.0)
mnb.fit(X_train_counts, y_train)
print(f"MultinomialNB accuracy: {mnb.score(X_test_counts, y_test):.3f}")
```

สำหรับการจำแนกข้อความด้วย sklearn:

```python
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

text_clf = Pipeline([
    ("vectorizer", CountVectorizer()),
    ("classifier", MultinomialNB(alpha=1.0)),
])

text_clf.fit(train_texts, train_labels)
accuracy = text_clf.score(test_texts, test_labels)
```

โค้ดใน `naive_bayes.py` เปรียบเทียบการเขียนจากศูนย์กับ sklearn บนข้อมูลชุดเดียวกันเพื่อตรวจสอบความถูกต้อง

### TF-IDF กับ Naive Bayes

การนับคำแบบดิบทำให้ทุกคำมีน้ำหนักเท่ากันต่อการปรากฏหนึ่งครั้ง แต่คำที่พบบ่อยอย่าง "the" และ "is" ปรากฏในทุกคลาสบ่อยๆ ซึ่งไม่ได้ให้ข้อมูลอะไรเลย TF-IDF (Term Frequency - Inverse Document Frequency) ลดน้ำหนักของคำที่พบบ่อยและเพิ่มน้ำหนักของคำที่หายากและจำแนกได้ดีกว่า

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

text_clf = Pipeline([
    ("tfidf", TfidfVectorizer()),
    ("classifier", MultinomialNB(alpha=0.1)),
])
```

ค่า TF-IDF ไม่เป็นลบ จึงใช้กับ MultinomialNB ได้ การรวม TF-IDF + MultinomialNB เป็นหนึ่งใน baseline ที่แข็งแกร่งที่สุดสำหรับการจำแนกข้อความ และมักเอาชนะโมเดลที่ซับซ้อนกว่าในชุดข้อมูลที่มีตัวอย่างเทรนน้อยกว่า 10,000 ตัวอย่าง

### BernoulliNB สำหรับข้อความสั้น

สำหรับข้อความสั้น (ทวีต SMS หรือข้อความแชท) BernoulliNB อาจทำได้ดีกว่า MultinomialNB ข้อความสั้นมีจำนวนคำน้อย ข้อมูลความถี่ที่ MultinomialNB อาศัยจึงมี noise BernoulliNB สนใจแค่การมีหรือไม่มีของคำเท่านั้น ซึ่งเชื่อถือได้มากกว่าในข้อความสั้น

```python
from sklearn.naive_bayes import BernoulliNB
from sklearn.feature_extraction.text import CountVectorizer

text_clf = Pipeline([
    ("vectorizer", CountVectorizer(binary=True)),
    ("classifier", BernoulliNB(alpha=1.0)),
])
```

flag `binary=True` ใน CountVectorizer แปลงจำนวนทั้งหมดเป็น 0/1 หากไม่ตั้งค่านี้ BernoulliNB ยังทำงานได้ แต่กำลังรับค่าจำนวนที่ไม่ได้ออกแบบมาให้รับ

### การปรับความน่าจะเป็นของ NB (Calibration)

ความน่าจะเป็นที่ NB ให้มาไม่ค่อยแม่นยำ เมื่อ NB บอกว่า $P(\text{spam}) = 0.95$ ความน่าจะเป็นจริงอาจเป็น 0.7 ถ้าคุณต้องการค่าความน่าจะเป็นที่เชื่อถือได้ (เช่น เพื่อตั้ง threshold หรือเพื่อรวมกับโมเดลอื่น) ให้ใช้ CalibratedClassifierCV ของ sklearn:

```python
from sklearn.calibration import CalibratedClassifierCV

calibrated_nb = CalibratedClassifierCV(MultinomialNB(), cv=5, method="sigmoid")
calibrated_nb.fit(X_train, y_train)
proba = calibrated_nb.predict_proba(X_test)
```

วิธีนี้ fit logistic regression ทับบน raw score ของ NB โดยใช้ cross-validation ความน่าจะเป็นที่ได้จะใกล้เคียงกับความถี่ของคลาสจริงมากขึ้น

### ข้อควรระวังที่พบบ่อย

1. **ค่า feature ที่เป็นลบ** MultinomialNB ต้องการ feature ที่ไม่เป็นลบ ถ้ามีค่าลบ (เช่น TF-IDF ที่ตั้งค่าบางแบบ หรือ feature ที่ standardize แล้ว) ให้ใช้ GaussianNB แทน หรือเลื่อน feature ให้เป็นบวก

2. **feature ที่มี variance เป็นศูนย์** GaussianNB หารด้วย variance ถ้า feature มี variance เป็นศูนย์ในคลาสใดคลาสหนึ่ง (ค่าทุกตัวเท่ากัน) การคำนวณความน่าจะเป็นจะพัง โค้ดจึงเพิ่มค่า smoothing เล็กๆ (1e-9) ให้ทุก variance เพื่อป้องกันปัญหานี้

3. **ความไม่สมดุลของคลาส** ถ้าอีเมล 99% ไม่ใช่สแปม prior ของคลาส $P(\text{not-spam}) = 0.99$ จะแรงมากจนกลบหลักฐานจาก likelihood คุณสามารถกำหนด class priors เองได้ หรือใช้พารามิเตอร์ class_prior ใน sklearn

4. **การ scale feature** MultinomialNB ไม่ต้อง scale (ทำงานบนจำนวนนับ) GaussianNB ก็ไม่ต้อง scale เช่นกัน (เพราะประมาณสถิติของแต่ละ feature) ข้อนี้เป็นข้อได้เปรียบเหนือ logistic regression และ SVM ที่ไวต่อขนาดของ feature

## นำไปใช้ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:
- `outputs/skill-naive-bayes-chooser.md` -- decision skill สำหรับเลือก variant ของ NB ที่เหมาะสม
- `code/naive_bayes.py` -- MultinomialNB และ GaussianNB เขียนจากศูนย์ พร้อมการเปรียบเทียบกับ sklearn

### เมื่อ Naive Bayes ล้มเหลว

NB ล้มเหลวเมื่อสมมติฐานความเป็นอิสระทำให้การจัดอันดับผิด (ไม่ใช่แค่ความน่าจะเป็นที่ผิด) ซึ่งเกิดขึ้นเมื่อ:

1. **การโต้ตอบระหว่าง feature ที่รุนแรง** ถ้าคลาสขึ้นอยู่กับการรวมกันของสอง feature แต่ไม่ขึ้นกับ feature ใดเพียงตัวเดียว (รูปแบบคล้าย XOR) NB จะพลาดไปทั้งหมด แต่ละ feature เมื่ออยู่ลำพังไม่ให้หลักฐานใดๆ และ NB ไม่สามารถรวมกันแบบไม่เป็นเชิงเส้นได้

2. **feature ที่สัมพันธ์กันสูงแต่ให้หลักฐานขัดแย้งกัน** ถ้า feature A บอกว่า "สแปม" และ feature B บอกว่า "ไม่ใช่สแปม" แต่ A และ B สัมพันธ์กันอย่างสมบูรณ์ (ในความเป็นจริงมักเห็นตรงกันเสมอ) NB จะเห็นหลักฐานที่ขัดแย้งทั้งที่จริงไม่มี

3. **ชุดข้อมูลเทรนขนาดใหญ่มาก** เมื่อมีข้อมูลมากพอ โมเดลแบบ discriminative อย่าง logistic regression จะเรียนรู้เส้นแบ่งการตัดสินใจที่แท้จริงและทำได้ดีกว่า NB สมมติฐานความเป็นอิสระที่ช่วยในข้อมูลน้อยกลับกลายเป็นข้อจำกัดของโมเดล

ในทางปฏิบัติ ความล้มเหลวเหล่านี้พบได้ยากในการจำแนกข้อความ feature ของข้อความมีจำนวนมาก แต่ละตัวอ่อนแอ และความผิดพลาดจากสมมติฐานความเป็นอิสระมักหักล้างกันเอง สำหรับข้อมูลแบบตารางที่มี feature ที่สัมพันธ์กันอย่างแรงไม่กี่ตัว ควรพิจารณา logistic regression หรือโมเดลแบบ tree ก่อน

## แบบฝึกหัด (Exercises)

1. **การทดลอง smoothing** เทรน MultinomialNB บนข้อมูลข้อความด้วยค่า alpha 0.01, 0.1, 1.0, 10.0 และ 100.0 วาดกราฟ accuracy เทียบกับ alpha ประสิทธิภาพสูงสุดอยู่ที่ไหน ทำไม alpha ที่สูงมากจึงทำให้แย่ลง

2. **ทดสอบความเป็นอิสระของ feature** เลือกชุดข้อมูลข้อความจริง เลือกสองคำที่สัมพันธ์กันชัดเจน ("machine" และ "learning") คำนวณ $P(\text{word}_1 \mid \text{class}) \cdot P(\text{word}_2 \mid \text{class})$ และเปรียบเทียบกับ $P(\text{word}_1 \text{ AND } \text{word}_2 \mid \text{class})$ สมมติฐานความเป็นอิสระผิดแค่ไหน มันกระทบ accuracy ในการจำแนกหรือไม่

3. **เขียน Bernoulli** ขยายโค้ดด้วยคลาส BernoulliNB แปลง bag-of-words เป็นไบนารี (มีอยู่/ไม่มี) และเปรียบเทียบ accuracy กับ MultinomialNB บนข้อมูลข้อความ BernoulliNB ชนะเมื่อไร

4. **NB กับ Logistic Regression** เทรนทั้งสองตัวบนข้อมูลข้อความ เริ่มที่ 100 ตัวอย่างเทรนและเพิ่มเป็น 10,000 วาดกราฟ accuracy เทียบกับขนาดข้อมูลเทรนของทั้งสองตัว Logistic Regression แซง Naive Bayes ที่จุดไหน

5. **ตัวกรองสแปม** สร้างตัวจำแนกสแปมที่สมบูรณ์: tokenize ข้อความอีเมลดิบ สร้าง vocabulary สร้าง feature แบบ bag-of-words เทรน MultinomialNB และประเมินด้วย precision และ recall (ไม่ใช่แค่ accuracy เพราะเหตุใด)
## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Naive Bayes | "Simple probabilistic classifier" | A classifier that applies Bayes' theorem with the assumption that features are conditionally independent given the class |
| Conditional independence | "Features don't affect each other" | $P(A, B \mid C) = P(A \mid C) \cdot P(B \mid C)$ -- knowing $B$ tells you nothing new about $A$ once you know $C$ |
| Laplace smoothing | "Add-one smoothing" | Adding a small count to every feature to prevent zero probabilities from dominating the prediction |
| Prior | "What you believed before seeing data" | $P(\text{class})$ -- the probability of each class before observing any features |
| Likelihood | "How well the data fits" | $P(\text{features} \mid \text{class})$ -- the probability of observing these features if the class is known |
| Posterior | "What you believe after seeing data" | $P(\text{class} \mid \text{features})$ -- the updated probability of the class after observing the features |
| Generative model | "Models how data is generated" | A model that learns $P(X \mid Y)$ and $P(Y)$, then uses Bayes' theorem to get $P(Y \mid X)$ |
| Discriminative model | "Models the decision boundary" | A model that directly learns $P(Y \mid X)$ without modeling how $X$ is generated |
| Log probability | "Avoid underflow" | Working with $\log P$ instead of $P$ to prevent the product of many small numbers from becoming zero in floating point |

## อ่านเพิ่มเติม (Further Reading)

- [scikit-learn Naive Bayes docs](https://scikit-learn.org/stable/modules/naive_bayes.html) -- all three variants with mathematical details
- [McCallum and Nigam, A Comparison of Event Models for Naive Bayes Text Classification (1998)](https://www.cs.cmu.edu/~knigam/papers/multinomial-aaaiws98.pdf) -- the classic comparison of Multinomial vs Bernoulli for text
- [Rennie et al., Tackling the Poor Assumptions of Naive Bayes Text Classifiers (2003)](https://people.csail.mit.edu/jrennie/papers/icml03-nb.pdf) -- improvements to NB for text
- [Ng and Jordan, On Discriminative vs. Generative Classifiers (2001)](https://ai.stanford.edu/~ang/papers/nips01-discriminativegenerative.pdf) -- proves NB converges faster than LR with less data
