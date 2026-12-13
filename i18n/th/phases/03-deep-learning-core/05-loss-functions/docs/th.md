# ฟังก์ชันการสูญเสีย (Loss Functions)

> โครงข่ายประสาทของคุณทำนายผลลัพธ์ แต่ค่าจริง (ground truth) บอกอีกอย่าง ทำนายผิดไปแค่ไหน ตัวเลขนั้นคือ loss เลือกฟังก์ชัน loss ผิด แล้วโมเดลของคุณจะไปเพิ่มประสิทธิภาพให้สิ่งที่ผิดทั้งหมด

**Type:** Build
**Languages:** Python
**Prerequisites:** Lesson 03.04 (Activation Functions)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน MSE, binary cross-entropy, categorical cross-entropy และ contrastive loss (InfoNCE) ตั้งแต่ศูนย์ พร้อม gradient ของแต่ละตัว
- อธิบายว่าทำไม MSE ใช้กับการจำแนกประเภทไม่ได้ โดยสาธิตกรณีล้มเหลวแบบ "ทำนาย 0.5 ทุกอย่าง"
- ใช้ label smoothing กับ cross-entropy และอธิบายว่ามันป้องกันการทำนายที่มั่นใจเกินไปได้อย่างไร
- เลือกฟังก์ชัน loss ที่เหมาะสมสำหรับงาน regression, binary classification, multi-class classification และการเรียนรู้ embedding

## ปัญหา (The Problem)

โมเดลที่ลด MSE ในปัญหาการจำแนกประเภทจะทำนาย 0.5 ให้ทุกอย่างด้วยความมั่นใจ มันกำลังลด loss อยู่ แต่มันก็ไร้ประโยชน์

ฟังก์ชัน loss คือสิ่งเดียวที่โมเดลของคุณเพิ่มประสิทธิภาพจริง ๆ ไม่ใช่ accuracy ไม่ใช่ F1 score และไม่ใช่ตัวชี้วัดที่คุณรายงานให้หัวหน้าดู ตัวปรับค่า (optimizer) จะหา gradient ของฟังก์ชัน loss แล้วปรับน้ำหนักเพื่อให้ตัวเลขนั้นเล็กลง ถ้าฟังก์ชัน loss ไม่ได้จับสิ่งที่คุณสนใจ โมเดลจะหาวิธีที่ถูกที่สุดทางคณิตศาสตร์เพื่อให้ได้ตัวเลขนั้น และวิธีนั้นแทบไม่เคยเป็นสิ่งที่คุณต้องการ

ลองดูตัวอย่างรูปธรรม คุณมีงาน binary classification สองคลาส แบ่งเท่า ๆ กัน 50/50 และใช้ MSE เป็น loss โมเดลทำนาย 0.5 ให้ทุก input ค่าเฉลี่ยของ MSE คือ 0.25 ซึ่งเป็นค่าต่ำสุดที่ทำได้โดยที่ไม่ได้เรียนรู้อะไรเลย โมเดลไม่มีความสามารถในการแยกแยะเลย แต่ทางเทคนิคแล้วมันได้ลดฟังก์ชัน loss ของคุณลงจนต่ำสุดแล้ว เปลี่ยนมาใช้ cross-entropy โมเดลเดียวกันจะถูกบังคับให้ดันค่าทำนายไปทาง 0 หรือ 1 เพราะ -log(0.5) = 0.693 เป็น loss ที่แย่มาก ขณะที่ -log(0.99) = 0.01 ให้รางวัลกับการทำนายถูกด้วยความมั่นใจ ความแตกต่างนี้คือสิ่งที่แยกโมเดลที่เรียนรู้ออกจากโมเดลที่เล่นกับตัวชี้วัด

และมันแย่ลงกว่านั้น ในการเรียนรู้แบบ self-supervised คุณไม่มี label ด้วยซ้ำ contrastive loss กำหนดสัญญาณการเรียนรู้ทั้งหมด: อะไรถือว่าคล้ายกัน อะไรถือว่าต่างกัน และโมเดลควรผลักให้แยกออกจากกันแรงแค่ไหน ถ้า contrastive loss ผิด embedding ของคุณจะยุบรวมเป็นจุดเดียว ทุก input จะถูกแมปไปยังเวกเตอร์เดียวกัน loss ทางเทคนิคเป็นศูนย์ แต่ไม่มีค่าอะไรเลย

## แนวคิด (The Concept)

### Mean Squared Error (MSE)

ค่าเริ่มต้นสำหรับ regression คำนวณผลต่างกำลังสองระหว่างค่าทำนายกับค่าเป้าหมาย แล้วหาค่าเฉลี่ยทุกตัวอย่าง

```math
\text{MSE} = \frac{1}{n} \sum (y_{\text{pred}} - y_{\text{true}})^2
```

เหตุผลที่ต้องยกกำลังสอง: มันลงโทษความผิดพลาดขนาดใหญ่แบบกำลังสอง ความผิดพลาด 2 มีต้นทุนเป็น 4 เท่าของความผิดพลาด 1 ความผิดพลาด 10 มีต้นทุนเป็น 100 เท่า ทำให้ MSE ไวต่อ outlier ทำนายผิดอย่างรุนแรงเพียงค่าเดียวก็สามารถครอบงำ loss ได้

ตัวเลขจริง: ถ้าโมเดลของคุณทำนายราคาบ้านแล้วคลาดเคลื่อนไป $10,000 on most houses but off by $200,000 สำหรับคฤหาสน์หลังเดียว MSE จะพยายามแก้คฤหาสน์หลังนั้นอย่างหนัก ซึ่งอาจทำให้ประสิทธิภาพกับบ้านอีก 99 หลังแย่ลง

gradient ของ MSE เทียบกับค่าทำนายคือ:

```math
\frac{\partial \text{MSE}}{\partial y_{\text{pred}}} = \frac{2}{n} (y_{\text{pred}} - y_{\text{true}})
```

เป็นเชิงเส้นตามความผิดพลาด ความผิดพลาดที่ใหญ่กว่าจะได้ gradient ที่ใหญ่กว่า สิ่งนี้เป็นข้อดีสำหรับ regression (ความผิดพลาดใหญ่ต้องการการแก้ไขใหญ่) และเป็นข้อเสียสำหรับ classification (คุณต้องการลงโทษคำตอบผิดที่มั่นใจแบบทวีคูณ ไม่ใช่เชิงเส้น)

### Cross-Entropy Loss

ฟังก์ชัน loss สำหรับ classification มีรากฐานจากทฤษฎีสารสนเทศ มันวัดความแตกต่างระหว่างการแจกแจงความน่าจะเป็นที่ทำนายกับการแจกแจงจริง

**Binary Cross-Entropy (BCE):**

```math
\text{BCE} = -\left(y \log(p) + (1 - y) \log(1 - p)\right)
```

โดยที่ $y$ คือ label จริง (0 หรือ 1) และ $p$ คือความน่าจะเป็นที่ทำนาย

ทำไม $-\log(p)$ ถึงใช้ได้: เมื่อ label จริงเป็น 1 และคุณทำนาย $p = 0.99$ loss คือ $-\log(0.99) = 0.01$ เมื่อคุณทำนาย $p = 0.01$ loss คือ $-\log(0.01) = 4.6$ ความต่าง 460 เท่านี้คือเหตุผลที่ cross-entropy ได้ผล มันลงโทษการทำนายผิดที่มั่นใจอย่างรุนแรง และแทบไม่ลงโทษการทำนายถูกที่มั่นใจ

gradient บอกเรื่องเดียวกัน:

```math
\frac{\partial \text{BCE}}{\partial p} = -\frac{y}{p} + \frac{1-y}{1-p}
```

เมื่อ $y = 1$ และ $p$ ใกล้ศูนย์ gradient คือ $-1/p$ ซึ่งเข้าใกล้ negative infinity โมเดลจะได้สัญญาณขนาดใหญ่ให้แก้ความผิดพลาด เมื่อ $p$ ใกล้ 1 gradient จะเล็กมาก ถูกต้องอยู่แล้ว ไม่มีอะไรต้องแก้

**Categorical Cross-Entropy:**

สำหรับ multi-class classification ที่มี target แบบ one-hot encoded

```math
\text{CCE} = -\sum_i y_i \log(p_i)
```

มีเพียงคลาสจริงเท่านั้นที่มีส่วนต่อ loss (เพราะ $y_i$ อื่น ๆ เป็นศูนย์ทั้งหมด) ถ้ามี 10 คลาสและคลาสที่ถูกได้ความน่าจะเป็น 0.1 (เดาสุ่ม) loss คือ $-\log(0.1) = 2.3$ ถ้าคลาสที่ถูกได้ความน่าจะเป็น 0.9 loss คือ $-\log(0.9) = 0.105$ โมเดลเรียนรู้ที่จะรวมมวลความน่าจะเป็นไว้ที่คำตอบที่ถูก

### ทำไม MSE ถึงใช้กับ Classification ไม่ได้

```mermaid
graph TD
    subgraph "MSE on Classification"
        P1["Predict 0.5 for class 1<br/>MSE = 0.25"]
        P2["Predict 0.9 for class 1<br/>MSE = 0.01"]
        P3["Predict 0.1 for class 1<br/>MSE = 0.81"]
    end
    subgraph "Cross-Entropy on Classification"
        C1["Predict 0.5 for class 1<br/>CE = 0.693"]
        C2["Predict 0.9 for class 1<br/>CE = 0.105"]
        C3["Predict 0.1 for class 1<br/>CE = 2.303"]
    end
    P3 -->|"MSE gradient<br/>flattens near<br/>saturation"| Slow["Slow correction"]
    C3 -->|"CE gradient<br/>explodes near<br/>wrong answer"| Fast["Fast correction"]
```

gradient ของ MSE แบนราบเมื่อค่าทำนายใกล้ 0 หรือ 1 (เนื่องจาก sigmoid อิ่มตัว) gradient ของ cross-entropy ชดเชยสิ่งนี้ คือ $-\log$ จะหักล้างส่วนที่แบนของ sigmoid ทำให้ได้ gradient ที่แรงตรงจุดที่ต้องการมากที่สุด

### Label Smoothing

label แบบ one-hot มาตรฐานบอกว่า "นี่คือคลาส 3 100% และ 0% สำหรับทุกอย่างอื่น" นั่นเป็นการอ้างที่แข็งกร้าว Label smoothing ทำให้มันอ่อนลง:

```math
\text{smooth\_label} = (1 - \alpha) \cdot \text{one\_hot} + \frac{\alpha}{\text{num\_classes}}
```

ด้วย $\alpha = 0.1$ และ 10 คลาส แทนที่จะเป็น [0, 0, 1, 0, ...] target จะกลายเป็น [0.01, 0.01, 0.91, 0.01, ...] โมเดลจะเล็งไปที่ 0.91 แทน 1.0

ทำไมวิธีนี้ได้ผล: โมเดลที่พยายามให้ output เป็น 1.0 เป๊ะผ่าน softmax ต้องดัน logit ไปหาอนันต์ ซึ่งทำให้มั่นใจเกินไป ลดประสิทธิภาพการ generalize และทำให้โมเดลเปราะบางต่อ distribution shift Label smoothing จำกัด target ไว้ที่ 0.9 (เมื่อ $\alpha = 0.1$) ทำให้ logit อยู่ในช่วงที่เหมาะสม GPT และโมเดลสมัยใหม่ส่วนใหญ่ใช้ label smoothing หรือวิธีที่เทียบเท่า

### Contrastive Loss

ไม่มี label ไม่มีคลาส มีแค่คู่ของ input และคำถามว่า: สองสิ่งนี้คล้ายกันหรือต่างกัน

**Contrastive loss แบบ SimCLR (NT-Xent / InfoNCE):**

เอารูปภาพหนึ่งรูป สร้างมุมมองที่ถูก augment สองแบบ (crop, หมุน, color jitter) สองมุมมองนี้คือ "positive pair" ควรมี embedding ที่คล้ายกัน ทุกรูปอื่นในบัตช์จะเป็น "negative pair" ควรมี embedding ที่ต่างกัน

```math
L = -\log \frac{\exp(\text{sim}(z_i, z_j) / \tau)}{\sum_k \exp(\text{sim}(z_i, z_k) / \tau)}
```

โดยที่ $\text{sim}()$ คือ cosine similarity $z_i$ และ $z_j$ คือ positive pair ผลรวมครอบคลุม negative ทั้งหมด และ $\tau$ (temperature) ควบคุมความคมของการแจกแจง temperature ต่ำ = negative ที่ยากขึ้น = การแยกที่เข้มข้นขึ้น

ตัวเลขจริง: บัตช์ขนาด 256 หมายถึง negative 255 ตัวต่อ positive pair 1 คู่ Temperature $\tau = 0.07$ (ค่าเริ่มต้นของ SimCLR) loss ดูเหมือน softmax บนค่าความคล้าย โดยต้องการให้ความคล้ายของ positive pair สูงที่สุดในบรรดาตัวเลือก 256 ตัว

**Triplet Loss:**

รับ input สามตัว: anchor, positive (คลาสเดียวกัน) และ negative (คลาสต่างกัน)

```math
L = \max\left(0, d(\text{anchor}, \text{positive}) - d(\text{anchor}, \text{negative}) + \text{margin}\right)
```

margin (โดยทั่วไป 0.2-1.0) บังคับให้มีช่องว่างขั้นต่ำระหว่างระยะของ positive กับ negative ถ้า negative อยู่ไกลพอแล้ว loss จะเป็นศูนย์ ไม่มี gradient ไม่มีการอัปเดต สิ่งนี้ทำให้การเทรนมีประสิทธิภาพ แต่ต้องทำ triplet mining อย่างระมัดระวัง (เลือก hard negative ที่อยู่ใกล้ anchor)

### Focal Loss

สำหรับชุดข้อมูลที่ไม่สมดุล Cross-entropy มาตรฐานให้น้ำหนักตัวอย่างที่จำแนกถูกทุกตัวเท่ากัน Focal loss ลดน้ำหนักตัวอย่างที่ง่าย:

```math
\text{FL} = -\alpha (1 - p_t)^\gamma \log(p_t)
```

โดยที่ $p_t$ คือความน่าจะเป็นที่ทำนายของคลาสจริง และ $\gamma$ ควบคุมการโฟกัส เมื่อ $\gamma = 0$ สมการนี้คือ cross-entropy มาตรฐาน เมื่อ $\gamma = 2$ (ค่าเริ่มต้น):

- ตัวอย่างที่ง่าย ($p_t = 0.9$): น้ำหนัก $= (0.1)^2 = 0.01$ แทบถูกละเลย
- ตัวอย่างที่ยาก ($p_t = 0.1$): น้ำหนัก $= (0.9)^2 = 0.81$ ได้สัญญาณ gradient เต็มที่

Focal loss ถูกนำเสนอโดย Lin et al. สำหรับ object detection ซึ่ง 99% ของ region ที่เป็นผู้สมัครคือ background (negative ที่ง่าย) โดยไม่มี focal loss โมเดลจะจมอยู่กับตัวอย่าง background ที่ง่ายและไม่เคยเรียนรู้การตรวจจับวัตถุ เมื่อมี focal loss โมเดลจะโฟกัสความสามารถไปที่กรณีที่ยากและคลุมเครือซึ่งสำคัญจริง

### แผนผังการตัดสินใจเลือกฟังก์ชัน Loss (Loss Function Decision Tree)

```mermaid
flowchart TD
    Start["What is your task?"] --> Reg{"Regression?"}
    Start --> Cls{"Classification?"}
    Start --> Emb{"Learning embeddings?"}

    Reg -->|"Yes"| Outliers{"Outlier sensitive?"}
    Outliers -->|"Yes, penalize outliers"| MSE["Use MSE"]
    Outliers -->|"No, robust to outliers"| MAE["Use MAE / Huber"]

    Cls -->|"Binary"| BCE["Use Binary CE"]
    Cls -->|"Multi-class"| CCE["Use Categorical CE"]
    Cls -->|"Imbalanced"| FL["Use Focal Loss"]
    CCE -->|"Overconfident?"| LS["Add Label Smoothing"]

    Emb -->|"Paired data"| CL["Use Contrastive Loss"]
    Emb -->|"Triplets available"| TL["Use Triplet Loss"]
    Emb -->|"Large batch self-supervised"| NCE["Use InfoNCE"]
```

### ภูมิทัศน์ของ Loss (Loss Landscape)

```mermaid
graph LR
    subgraph "Loss Surface Shape"
        MSE_S["MSE<br/>Smooth parabola<br/>Single minimum<br/>Easy to optimize"]
        CE_S["Cross-Entropy<br/>Steep near wrong answers<br/>Flat near correct answers<br/>Strong gradients where needed"]
        CL_S["Contrastive<br/>Many local minima<br/>Depends on batch composition<br/>Temperature controls sharpness"]
    end
    MSE_S -->|"Best for"| Reg2["Regression"]
    CE_S -->|"Best for"| Cls2["Classification"]
    CL_S -->|"Best for"| Emb2["Representation learning"]
```

```figure
cross-entropy-loss
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: MSE และ Gradient ของมัน

```python
def mse(predictions, targets):
    n = len(predictions)
    total = 0.0
    for p, t in zip(predictions, targets):
        total += (p - t) ** 2
    return total / n

def mse_gradient(predictions, targets):
    n = len(predictions)
    grads = []
    for p, t in zip(predictions, targets):
        grads.append(2.0 * (p - t) / n)
    return grads
```

### ขั้นที่ 2: Binary Cross-Entropy

ปัญหา log(0) เกิดขึ้นจริง ถ้าโมเดลทำนายค่าเป็น 0 เป๊ะสำหรับตัวอย่างบวก $\log(0) = -\infty$ การ clip ป้องกันปัญหานี้

```python
import math

def binary_cross_entropy(predictions, targets, eps=1e-15):
    n = len(predictions)
    total = 0.0
    for p, t in zip(predictions, targets):
        p_clipped = max(eps, min(1 - eps, p))
        total += -(t * math.log(p_clipped) + (1 - t) * math.log(1 - p_clipped))
    return total / n

def bce_gradient(predictions, targets, eps=1e-15):
    grads = []
    for p, t in zip(predictions, targets):
        p_clipped = max(eps, min(1 - eps, p))
        grads.append(-(t / p_clipped) + (1 - t) / (1 - p_clipped))
    return grads
```

### ขั้นที่ 3: Categorical Cross-Entropy พร้อม Softmax

Softmax แปลง logit ดิบให้เป็นความน่าจะเป็น จากนั้นเราคำนวณ cross-entropy เทียบกับ target แบบ one-hot

```python
def softmax(logits):
    max_val = max(logits)
    exps = [math.exp(x - max_val) for x in logits]
    total = sum(exps)
    return [e / total for e in exps]

def categorical_cross_entropy(logits, target_index, eps=1e-15):
    probs = softmax(logits)
    p = max(eps, probs[target_index])
    return -math.log(p)

def cce_gradient(logits, target_index):
    probs = softmax(logits)
    grads = list(probs)
    grads[target_index] -= 1.0
    return grads
```

gradient ของ softmax + cross-entropy ลดรูปได้อย่างสวยงาม: คือ (ความน่าจะเป็นที่ทำนาย - 1) สำหรับคลาสที่ถูก และ (ความน่าจะเป็นที่ทำนาย) สำหรับทุกคลาสอื่น การลดรูปนี้ไม่ใช่เรื่องบังเอิญ เป็นเหตุผลที่ softmax กับ cross-entropy ถูกใช้คู่กัน

### ขั้นที่ 4: Label Smoothing

```python
def label_smoothed_cce(logits, target_index, num_classes, alpha=0.1, eps=1e-15):
    probs = softmax(logits)
    loss = 0.0
    for i in range(num_classes):
        if i == target_index:
            smooth_target = 1.0 - alpha + alpha / num_classes
        else:
            smooth_target = alpha / num_classes
        p = max(eps, probs[i])
        loss += -smooth_target * math.log(p)
    return loss
```

### ขั้นที่ 5: Contrastive Loss (InfoNCE แบบย่อ)

```python
def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a < 1e-10 or norm_b < 1e-10:
        return 0.0
    return dot / (norm_a * norm_b)

def contrastive_loss(anchor, positive, negatives, temperature=0.07):
    sim_pos = cosine_similarity(anchor, positive) / temperature
    sim_negs = [cosine_similarity(anchor, neg) / temperature for neg in negatives]

    max_sim = max(sim_pos, max(sim_negs)) if sim_negs else sim_pos
    exp_pos = math.exp(sim_pos - max_sim)
    exp_negs = [math.exp(s - max_sim) for s in sim_negs]
    total_exp = exp_pos + sum(exp_negs)

    return -math.log(max(1e-15, exp_pos / total_exp))
```

### ขั้นที่ 6: MSE เทียบกับ Cross-Entropy บน Classification

เทรนโครงข่ายเดียวกันจากบทที่ 04 (ชุดข้อมูลวงกลม) ด้วยฟังก์ชัน loss ทั้งสองแบบ สังเกตว่า cross-entropy ลู่เข้าได้เร็วกว่า

```python
import random

def sigmoid(x):
    x = max(-500, min(500, x))
    return 1.0 / (1.0 + math.exp(-x))

def make_circle_data(n=200, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], label))
    return data


class LossComparisonNetwork:
    def __init__(self, loss_type="bce", hidden_size=8, lr=0.1):
        random.seed(0)
        self.loss_type = loss_type
        self.lr = lr
        self.hidden_size = hidden_size

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def forward(self, x):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(max(0.0, z))

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def backward(self, target):
        if self.loss_type == "mse":
            d_loss = 2.0 * (self.out - target)
        else:
            eps = 1e-15
            p = max(eps, min(1 - eps, self.out))
            d_loss = -(target / p) + (1 - target) / (1 - p)

        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            self.w2[i] -= self.lr * d_out * self.h[i]
            for j in range(2):
                self.w1[i][j] -= self.lr * d_h * self.x[j]
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def compute_loss(self, pred, target):
        if self.loss_type == "mse":
            return (pred - target) ** 2
        else:
            eps = 1e-15
            p = max(eps, min(1 - eps, pred))
            return -(target * math.log(p) + (1 - target) * math.log(1 - p))

    def train(self, data, epochs=200):
        losses = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in data:
                pred = self.forward(x)
                self.backward(y)
                total_loss += self.compute_loss(pred, y)
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            avg_loss = total_loss / len(data)
            accuracy = correct / len(data) * 100
            losses.append((avg_loss, accuracy))
            if epoch % 50 == 0 or epoch == epochs - 1:
                print(f"    Epoch {epoch:3d}: loss={avg_loss:.4f}, accuracy={accuracy:.1f}%")
        return losses
```
## ใช้งานจริง (Use It)

PyTorch มีฟังก์ชัน loss มาตรฐานครบทุกตัว พร้อมความเสถียรเชิงตัวเลขที่ฝังมาให้แล้ว:

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

predictions = torch.tensor([0.9, 0.1, 0.7], requires_grad=True)
targets = torch.tensor([1.0, 0.0, 1.0])

mse_loss = F.mse_loss(predictions, targets)
bce_loss = F.binary_cross_entropy(predictions, targets)

logits = torch.randn(4, 10)
labels = torch.tensor([3, 7, 1, 9])
ce_loss = F.cross_entropy(logits, labels)
ce_smooth = F.cross_entropy(logits, labels, label_smoothing=0.1)
```

ใช้ `F.cross_entropy` (ไม่ใช่ `F.nll_loss` ตามด้วย softmax ด้วยตัวเอง) เพราะมันรวม log-softmax กับ negative log-likelihood ไว้ในการคำนวณเดียวที่เสถียรเชิงตัวเลข การใช้ softmax แยกแล้วค่อยหา log จะเสถียรน้อยกว่า เพราะคุณจะเสียความแม่นยำตอนลบค่า exponential ที่มีขนาดใหญ่

สำหรับ contrastive learning ทีมส่วนใหญ่มักใช้การเขียนเองหรือไลบรารีอย่าง `lightly` หรือ `pytorch-metric-learning` ลูปหลักยังเหมือนเดิมเสมอ คือคำนวณความคล้ายคลึงแบบคู่ สร้าง softmax เหนือ positive และ negative แล้ว backpropagate

## นำไปใช้ (Ship It)

บทเรียนนี้จะได้ผลลัพธ์ดังนี้:
- `outputs/prompt-loss-function-selector.md` -- prompt ที่นำกลับมาใช้ซ้ำได้สำหรับเลือก loss function ที่เหมาะสม
- `outputs/prompt-loss-debugger.md` -- prompt สำหรับวินิจฉัยเมื่อกราฟ loss ของคุณดูผิดปกติ

## แบบฝึกหัด (Exercises)

1. เขียน Huber loss (smooth L1 loss) ซึ่งทำงานเหมือน MSE เมื่อ error มีค่าน้อย และเหมือน MAE เมื่อ error มีค่ามาก เทรน neural network สำหรับทำนาย $y = \sin(x)$ โดยเปรียบเทียบ MSE กับ Huber เมื่อเพิ่ม noise แบบสุ่มเข้าไปใน target ของข้อมูลเทรน 5% (outlier) แล้วเปรียบเทียบ test error ตอนสุดท้าย

2. เพิ่ม focal loss ลงในลูปเทรนของ binary classification สร้างชุดข้อมูลที่ไม่สมดุล (class 0 90%, class 1 10%) แล้วเปรียบเทียบ BCE มาตรฐานกับ focal loss ($\gamma = 2$) จาก recall ของ minority class หลังเทรนไป 200 epoch

3. เขียน triplet loss พร้อม semi-hard negative mining สร้างข้อมูล embedding 2 มิติสำหรับ 5 class สำหรับแต่ละ anchor ให้หา hardest negative ที่ยังอยู่ไกลกว่า positive (semi-hard) แล้วเปรียบเทียบการลู่เข้ากับการเลือก triplet แบบสุ่ม

4. รันการเปรียบเทียบ MSE กับ cross-entropy อีกครั้ง แต่ติดตามขนาดของ gradient ในแต่ละ layer ระหว่างเทรน plot ค่าเฉลี่ยของ gradient norm ต่อ epoch ตรวจสอบว่า cross-entropy ให้ gradient ที่ใหญ่กว่าในช่วง epoch แรก ๆ ซึ่งโมเดลยังไม่มั่นใจมากที่สุด

5. เขียน KL divergence loss และตรวจสอบว่าการ minimize $\mathrm{KL}(\text{true} \Vert \text{predicted})$ ให้ gradient เท่ากับ cross-entropy เมื่อ true distribution เป็น one-hot จากนั้นลองใช้ soft target (เช่นใน knowledge distillation) ที่ "true" distribution มาจาก output ของ softmax ของโมเดล teacher

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Loss function | "How wrong the model is" | ฟังก์ชันที่หาอนุพันธ์ได้ ซึ่งแมป prediction และ target ให้เป็นสเกลาร์ที่ optimizer พยายาม minimize |
| MSE | "Average squared error" | ค่าเฉลี่ยของผลต่างกำลังสองระหว่าง prediction กับ target ซึ่งลงโทษ error ที่มีค่ามากแบบกำลังสอง |
| Cross-entropy | "The classification loss" | วัดความแตกต่างระหว่าง distribution ความน่าจะเป็นที่โมเดลทำนายกับ true distribution โดยใช้ $-\log(p)$ |
| Binary cross-entropy | "BCE" | Cross-entropy สำหรับสอง class: $-(y \log(p) + (1-y) \log(1-p))$ |
| Label smoothing | "Softening the targets" | การแทนค่า target แบบ hard 0/1 ด้วยค่า soft (เช่น 0.1/0.9) เพื่อป้องกันความมั่นใจเกินเหตุและช่วยให้ generalize ได้ดีขึ้น |
| Contrastive loss | "Pull together, push apart" | loss ที่เรียนรู้ representation โดยทำให้คู่ที่คล้ายกันอยู่ใกล้กันและคู่ที่ต่างกันอยู่ห่างกันใน embedding space |
| InfoNCE | "The CLIP/SimCLR loss" | cross-entropy แบบ normalized และมี temperature กำกับ เหนือคะแนนความคล้ายคลึง ซึ่งมองการเรียนรู้แบบ contrastive เป็นปัญหา classification |
| Focal loss | "The imbalanced data fix" | cross-entropy ที่ถ่วงน้ำหนักด้วย $(1-p_t)^\gamma$ เพื่อลดน้ำหนักของตัวอย่างที่ง่าย และให้ความสำคัญกับตัวอย่างที่ยาก |
| Triplet loss | "Anchor-positive-negative" | ดัน anchor ให้เข้าใกล้ positive มากกว่า negative อย่างน้อยเท่ากับ margin ใน embedding space |
| Temperature | "Sharpness knob" | ตัวหารสเกลาร์ที่ใช้กับ logits/similarities เพื่อควบคุมว่า distribution ที่ได้แหลมแค่ไหน ค่ายิ่งต่ำยิ่งแหลม |

## อ่านเพิ่มเติม (Further Reading)

- Lin et al., "Focal Loss for Dense Object Detection" (2017) -- นำเสนอ focal loss สำหรับจัดการปัญหา class imbalance รุนแรงใน object detection (RetinaNet)
- Chen et al., "A Simple Framework for Contrastive Learning of Visual Representations" (SimCLR, 2020) -- กำหนด pipeline contrastive learning สมัยใหม่ด้วย NT-Xent loss
- Szegedy et al., "Rethinking the Inception Architecture" (2016) -- นำเสนอ label smoothing เป็นเทคนิค regularization ซึ่งปัจจุบันเป็นมาตรฐานในโมเดลขนาดใหญ่ส่วนใหญ่
- Hinton et al., "Distilling the Knowledge in a Neural Network" (2015) -- knowledge distillation โดยใช้ soft target และ KL divergence เป็นรากฐานของการบีบอัดโมเดล
