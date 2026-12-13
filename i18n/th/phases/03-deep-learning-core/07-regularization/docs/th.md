# การทำ Regularization

> โมเดลของคุณได้ 99% บนข้อมูลเทรนและได้ 60% บนข้อมูลทดสอบ นั่นคือมันท่องจำแทนที่จะเรียนรู้ Regularization คือภาษีที่คุณเก็บจากความซับซ้อนเพื่อบังคับให้โมเดลลงเอยด้วยการ generalize

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Lesson 03.06 (Optimizers)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน dropout แบบ inverted scaling, L2 weight decay, batch normalization, layer normalization และ RMSNorm ตั้งแต่ศูนย์
- วัดช่องว่างระหว่างความแม่นยำตอนเทรนกับตอนทดสอบ และวินิจฉัย overfitting ด้วยการทดลอง regularization
- อธิบายว่าทำไม transformer ถึงใช้ LayerNorm แทน BatchNorm และทำไม LLM สมัยใหม่ถึงนิยม RMSNorm
- เลือกใช้การผสมผสานเทคนิค regularization ที่เหมาะสม ตามระดับความรุนแรงของ overfitting

## ปัญหา (The Problem)

neural network ที่มีพารามิเตอร์มากพอสามารถท่องจำชุดข้อมูลใดก็ได้ นี่ไม่ใช่สมมติฐาน Zhang et al. (2017) พิสูจน์ไว้โดยเทรนเครือข่ายมาตรฐานบน ImageNet ด้วย label สุ่ม เครือข่ายเหล่านั้นทำ training loss ได้เกือบเป็นศูนย์กับการกำหนด label แบบสุ่มโดยสมบูรณ์ มันท่องจำคู่ input-output สุ่มหนึ่งล้านคู่ที่ไม่มีรูปแบบให้เรียนรู้ training loss สมบูรณ์แบบ แต่ความแม่นยำบนข้อมูลทดสอบเป็นศูนย์

นี่คือปัญหา overfitting และมันยิ่งแย่ลงเมื่อโมเดลใหญ่ขึ้น GPT-3 มี 175 พันล้านพารามิเตอร์ ชุดข้อมูลเทรนมีราว 500 พันล้าน token ด้วยพารามิเตอร์มากขนาดนี้ โมเดลมีความจุมากพอที่จะท่องจำข้อมูลเทรนจำนวนมากแบบคำต่อคำ ถ้าไม่มี regularization มันก็จะท่องตัวอย่างเทรนออกมาแทนที่จะเรียนรู้รูปแบบที่ใช้กับข้อมูลใหม่ได้

ช่องว่างระหว่างประสิทธิภาพตอนเทรนกับตอนทดสอบคือ overfitting gap ทุกเทคนิคในบทนี้โจมตีช่องว่างนี้จากคนละมุม Dropout บังคับให้เครือข่ายไม่พึ่งพา neuron ตัวใดตัวหนึ่ง Weight decay ป้องกันไม่ให้น้ำหนักตัวใดตัวหนึ่งโตเกินไป Batch normalization ทำให้ loss landscape เรียบขึ้น เพื่อให้ optimizer หาจุดต่ำสุดที่แบนกว่าและ generalize ได้ดีกว่า Layer normalization ทำสิ่งเดียวกันแต่ใช้ได้ในกรณีที่ batch normalization ใช้ไม่ได้ (batch ขนาดเล็ก, sequence ที่ความยาวไม่เท่ากัน) RMSNorm ทำได้เร็วกว่าราว 10% โดยตัดการคำนวณค่าเฉลี่ยออก แต่ละเทคนิคเรียบง่าย เมื่อนำมารวมกัน ก็เป็นสิ่งที่แยกโมเดลที่ท่องจำออกจากโมเดลที่ generalize ได้

## แนวคิด (The Concept)

### สเปกตรัมของ Overfitting

ทุกโมเดลอยู่ที่จุดใดจุดหนึ่งบนสเปกตรัมตั้งแต่ underfitting (ง่ายเกินไปจนจับรูปแบบไม่ได้) ไปจนถึง overfitting (ซับซ้อนจนจับ noise ได้) จุดที่เหมาะสมอยู่ตรงกลาง และ regularization ผลักโมเดลไปสู่จุดนั้นจากฝั่ง overfit

```mermaid
graph LR
    Under["Underfitting<br/>Train: 60%<br/>Test: 58%<br/>Model too simple"] --> Good["Good Fit<br/>Train: 95%<br/>Test: 92%<br/>Generalizes well"]
    Good --> Over["Overfitting<br/>Train: 99.9%<br/>Test: 65%<br/>Memorized noise"]

    Dropout["Dropout"] -->|"Pushes left"| Over
    WD["Weight Decay"] -->|"Pushes left"| Over
    BN["BatchNorm"] -->|"Pushes left"| Over
    Aug["Data Augmentation"] -->|"Pushes left"| Over
```

### Dropout

เทคนิค regularization ที่เรียบง่ายที่สุด และมีการตีความที่สง่างามที่สุด ระหว่างการเทรน ให้สุ่มตั้ง output ของแต่ละ neuron เป็นศูนย์ด้วยความน่าจะเป็น $p$

```math
\text{output} = \text{activation}(z) \cdot \text{mask} \quad \text{where }\text{mask}[i] \sim \text{Bernoulli}(1 - p)
```

เมื่อใช้ $p = 0.5$ จะมี neuron ครึ่งหนึ่งถูกตั้งเป็นศูนย์ในทุก forward pass เครือข่ายจึงต้องเรียนรู้การแทนค่าที่ซ้ำซ้อน เพราะมันไม่รู้ว่า neuron ใดจะพร้อมใช้งาน สิ่งนี้ป้องกัน co-adaptation ซึ่งคือการที่ neuron เรียนรู้จะพึ่งพาการมีอยู่ของ neuron บางตัวโดยเฉพาะ

การตีความแบบ ensemble: เครือข่ายที่มี $N$ neuron และใช้ dropout จะสร้าง $2^N$ subnetwork ที่เป็นไปได้ (ทุกการผสมของ neuron ที่เปิดหรือปิด) การเทรนด้วย dropout เป็นการเทรน subnetwork ทั้ง $2^N$ ตัวพร้อมกันโดยประมาณ แต่ละตัวบน mini-batch ที่ต่างกัน ตอนทดสอบ คุณใช้ neuron ทั้งหมด (ไม่ใช้ dropout) และคูณ output ด้วย $(1 - p)$ เพื่อให้ตรงกับค่าคาดหมายตอนเทรน ซึ่งเทียบเท่ากับการเฉลี่ยการทำนายของ $2^N$ subnetwork เป็น ensemble ขนาดใหญ่จากโมเดลเดียว

ในทางปฏิบัติ การปรับสเกลจะทำระหว่างการเทรนแทนที่จะทำตอนทดสอบ (inverted dropout):

```math
\begin{aligned}
\text{During training:} \quad & \text{output} = \text{activation}(z) \cdot \text{mask} / (1 - p) \\
\text{During testing:} \quad & \text{output} = \text{activation}(z) \quad \text{(no change needed)}
\end{aligned}
```

วิธีนี้สะอาดกว่า เพราะโค้ดตอนทดสอบไม่ต้องรู้เรื่อง dropout เลย

อัตราเริ่มต้น: p = 0.1 สำหรับ transformer, p = 0.5 สำหรับ MLP, p = 0.2-0.3 สำหรับ CNN ยิ่ง dropout สูง ยิ่งให้ regularization แรง และยิ่งเสี่ยง underfitting

### Weight Decay (L2 Regularization)

เพิ่มขนาดกำลังสองของน้ำหนักทั้งหมดเข้าไปใน loss:

```math
\text{total\_loss} = \text{task\_loss} + \frac{\lambda}{2} \sum_i w_i^2
```

gradient ของเทอม regularization คือ $\lambda w$ ซึ่งหมายความว่าในทุก step น้ำหนักแต่ละตัวจะถูกหดเข้าหาศูนย์ตามสัดส่วนของขนาดมัน น้ำหนักที่ใหญ่จะถูกลงโทษมากกว่า โมเดลจึงถูกผลักไปสู่คำตอบที่ไม่มีน้ำหนักตัวใดตัวหนึ่งครอบงำ

ทำไมวิธีนี้ช่วยการ generalize: โมเดลที่ overfit มักมีน้ำหนักใหญ่ที่ขยาย noise ในข้อมูลเทรน Weight decay ทำให้น้ำหนักเล็กลง ซึ่งจำกัดความจุที่มีประสิทธิผลของโมเดล และบังคับให้มันพึ่งพา feature ที่ทนทานและ generalize ได้ มากกว่าความเฉพาะตัวที่ท่องจำมา

hyperparameter $\lambda$ ควบคุมความแรง ค่าทั่วไป:

- 0.01 สำหรับ AdamW บน transformer
- 1e-4 สำหรับ SGD บน CNN
- 0.1 สำหรับโมเดลที่ overfit หนักมาก

ดังที่กล่าวไว้ในบทที่ 06: weight decay กับ L2 regularization เทียบเท่ากันใน SGD แต่ไม่เทียบเท่ากันใน Adam ให้ใช้ AdamW (decoupled weight decay) เสมอเมื่อเทรนด้วย Adam

### Batch Normalization

normalize output ของแต่ละ layer ข้าม mini-batch ก่อนส่งต่อไปยัง layer ถัดไป

สำหรับ mini-batch ของ activation ที่ layer หนึ่ง:

```math
\begin{aligned}
\mu &= \frac{1}{B} \sum_i x_i && \text{(batch mean)} \\
\sigma^2 &= \frac{1}{B} \sum_i (x_i - \mu)^2 && \text{(batch variance)} \\
\hat{x} &= \frac{x_i - \mu}{\sqrt{\sigma^2 + \epsilon}} && \text{(normalize)} \\
y &= \gamma \hat{x} + \beta && \text{(scale and shift)}
\end{aligned}
```

gamma และ beta เป็นพารามิเตอร์ที่เรียนรู้ได้ ซึ่งให้เครือข่ายยกเลิกการ normalization ได้ ถ้านั่นเป็นทางที่เหมาะสมที่สุด ถ้าไม่มีสองตัวนี้ คุณจะบังคับให้ output ของทุก layer มี mean เป็นศูนย์และ variance เป็นหนึ่ง ซึ่งอาจไม่ใช่สิ่งที่เครือข่ายต้องการ

**การแบ่งระหว่างการเทรนกับการ inference:** ระหว่างการเทรน $\mu$ และ $\sigma$ มาจาก mini-batch ปัจจุบัน ระหว่างการ inference คุณใช้ค่าเฉลี่ยเคลื่อนที่ที่สะสมระหว่างการเทรน (exponential moving average โดยมี momentum = 0.1 หมายความว่า 90% ค่าเก่า + 10% ค่าใหม่)

ทำไม BatchNorm ถึงได้ผลยังเป็นที่ถกเถียงกัน เอกสารต้นฉบับอ้างว่ามันลด "internal covariate shift" (การที่การกระจายของ input ของ layer เปลี่ยนไปเมื่อ layer ก่อนหน้าอัปเดต) Santurkar et al. (2018) แสดงว่าคำอธิบายนี้ผิด เหตุผลที่แท้จริงคือ BatchNorm ทำให้ loss landscape เรียบขึ้น gradient ทำนายได้ดีขึ้น Lipschitz constant มีค่าเล็กลง และ optimizer สามารถก้าวใหญ่ได้อย่างปลอดภัย นี่คือเหตุผลที่ BatchNorm ให้คุณใช้ learning rate ที่สูงขึ้นและลู่เข้าได้เร็วขึ้น

BatchNorm มีข้อจำกัดพื้นฐาน: มันขึ้นอยู่กับสถิติของ batch ที่ batch size = 1 ค่า mean และ variance ไม่มีความหมาย ที่ batch ขนาดเล็ก (< 32) สถิติจะมี noise สูงและทำให้ประสิทธิภาพแย่ลง สิ่งนี้สำคัญกับงานอย่าง object detection (ที่หน่วยความจำจำกัด batch size) และ language modeling (ที่ความยาว sequence แตกต่างกัน)

### Layer Normalization

normalize ข้าม feature แทนที่จะเป็นข้าม batch สำหรับ sample เดียว:

```math
\begin{aligned}
\mu &= \frac{1}{D} \sum_j x_j && \text{(feature mean)} \\
\sigma^2 &= \frac{1}{D} \sum_j (x_j - \mu)^2 && \text{(feature variance)} \\
\hat{x} &= \frac{x_j - \mu}{\sqrt{\sigma^2 + \epsilon}} \\
y &= \gamma \hat{x} + \beta
\end{aligned}
```

$D$ คือมิติของ feature แต่ละ sample ถูก normalize แยกกันโดยไม่ขึ้นกับขนาด batch นี่คือเหตุผลที่ transformer ใช้ LayerNorm แทน BatchNorm sequence มีความยาวไม่เท่ากัน batch size มักเล็ก (หรือเป็น 1 ระหว่างการ generate) และการคำนวณเหมือนกันทุกประการระหว่างการเทรนกับการ inference

LayerNorm ใน transformer ถูกใช้หลัง self-attention block และ feed-forward block แต่ละตัว (Post-LN) หรือก่อนหน้าพวกมัน (Pre-LN ซึ่งเสถียรกว่าตอนเทรน)

### RMSNorm

LayerNorm ที่ไม่มีการลบ mean เสนอโดย Zhang & Sennrich (2019)

```math
\begin{aligned}
\text{rms} &= \sqrt{\frac{1}{D} \sum_j x_j^2} \\
y &= \gamma \cdot \frac{x}{\text{rms}}
\end{aligned}
```

เท่านี้เอง ไม่มีการคำนวณ mean และไม่มีพารามิเตอร์ beta ข้อสังเกตคือ การ re-centering (การลบ mean) ใน LayerNorm มีส่วนช่วยประสิทธิภาพของโมเดลน้อยมาก แต่ต้องใช้การคำนวณ การตัดมันออกให้ความแม่นยำเท่าเดิมด้วย overhead ที่น้อยลงราว 10%

LLaMA, LLaMA 2, LLaMA 3, Mistral และ LLM สมัยใหม่ส่วนใหญ่ใช้ RMSNorm แทน LayerNorm ที่ระดับหลายพันล้านพารามิเตอร์และหลายล้านล้าน token การประหยัด 10% นั้นมีนัยสำคัญมาก

### เปรียบเทียบการ Normalization

```mermaid
graph TD
    subgraph "Batch Normalization"
        BN_D["Normalize across BATCH<br/>for each feature"]
        BN_S["Batch: [x1, x2, x3, x4]<br/>Feature 1: normalize [x1f1, x2f1, x3f1, x4f1]"]
        BN_P["Needs batch > 32<br/>Different train vs eval<br/>Used in CNNs"]
    end
    subgraph "Layer Normalization"
        LN_D["Normalize across FEATURES<br/>for each sample"]
        LN_S["Sample x1: normalize [f1, f2, f3, f4]"]
        LN_P["Batch-independent<br/>Same train vs eval<br/>Used in Transformers"]
    end
    subgraph "RMS Normalization"
        RN_D["Like LayerNorm<br/>but skip mean subtraction"]
        RN_S["Just divide by RMS<br/>No centering"]
        RN_P["10% faster than LayerNorm<br/>Same accuracy<br/>Used in LLaMA, Mistral"]
    end
```

### Data Augmentation ในฐานะ Regularization

ไม่ใช่การปรับแต่งโมเดล แต่เป็นการปรับแต่งข้อมูล โดยแปลงข้อมูล input ตอนเทรนและรักษา label ไว้:

- รูปภาพ: random crop, flip, rotation, color jitter, cutout
- ข้อความ: การแทนที่ด้วยคำพ้องความหมาย, back-translation, random deletion
- เสียง: time stretch, pitch shift, การเติม noise

ผลลัพธ์เหมือนกับ regularization ทุกประการ: มันเพิ่มขนาดที่มีประสิทธิผลของชุดข้อมูลเทรน ทำให้โมเดลท่องจำตัวอย่างเฉพาะได้ยากขึ้น โมเดลที่เห็นแต่ละรูปเพียงครั้งเดียวในรูปแบบดั้งเดิมสามารถท่องจำมันได้ แต่โมเดลที่เห็นรูปที่ augment แล้ว 50 เวอร์ชันของแต่ละรูป ถูกบังคับให้เรียนรู้โครงสร้างที่ไม่แปรเปลี่ยน

### Early Stopping

regularizer ที่เรียบง่ายที่สุด: หยุดการเทรนเมื่อ validation loss เริ่มเพิ่มขึ้น ณ จุดนั้นโมเดลยังไม่ overfit ในทางปฏิบัติ คุณติดตาม validation loss ทุก epoch บันทึกโมเดลที่ดีที่สุด และเทรนต่อในช่วง "patience" (โดยทั่วไป 5-20 epoch) ถ้า validation loss ไม่ดีขึ้นภายในช่วง patience คุณก็หยุดและโหลดโมเดลที่ดีที่สุดที่บันทึกไว้

### เลือกใช้อะไรเมื่อไร

```mermaid
flowchart TD
    Gap{"Train-test<br/>accuracy gap?"} -->|"> 10%"| Heavy["Heavy regularization"]
    Gap -->|"5-10%"| Medium["Moderate regularization"]
    Gap -->|"< 5%"| Light["Light regularization"]

    Heavy --> D5["Dropout p=0.3-0.5"]
    Heavy --> WD2["Weight decay 0.01-0.1"]
    Heavy --> Aug["Aggressive data augmentation"]
    Heavy --> ES["Early stopping"]

    Medium --> D3["Dropout p=0.1-0.2"]
    Medium --> WD1["Weight decay 0.001-0.01"]
    Medium --> Norm["BatchNorm or LayerNorm"]

    Light --> D1["Dropout p=0.05-0.1"]
    Light --> WD0["Weight decay 1e-4"]
```

```figure
l2-regularization
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Dropout (โหมด Train และ Eval)

```python
import random
import math


class Dropout:
    def __init__(self, p=0.5):
        self.p = p
        self.training = True
        self.mask = None

    def forward(self, x):
        if not self.training:
            return list(x)
        self.mask = []
        output = []
        for val in x:
            if random.random() < self.p:
                self.mask.append(0)
                output.append(0.0)
            else:
                self.mask.append(1)
                output.append(val / (1 - self.p))
        return output

    def backward(self, grad_output):
        grads = []
        for g, m in zip(grad_output, self.mask):
            if m == 0:
                grads.append(0.0)
            else:
                grads.append(g / (1 - self.p))
        return grads
```

### ขั้นที่ 2: L2 Weight Decay

```python
def l2_regularization(weights, lambda_reg):
    penalty = 0.0
    for w in weights:
        penalty += w * w
    return lambda_reg * 0.5 * penalty

def l2_gradient(weights, lambda_reg):
    return [lambda_reg * w for w in weights]
```

### ขั้นที่ 3: Batch Normalization

```python
class BatchNorm:
    def __init__(self, num_features, momentum=0.1, eps=1e-5):
        self.gamma = [1.0] * num_features
        self.beta = [0.0] * num_features
        self.eps = eps
        self.momentum = momentum
        self.running_mean = [0.0] * num_features
        self.running_var = [1.0] * num_features
        self.training = True
        self.num_features = num_features

    def forward(self, batch):
        batch_size = len(batch)
        if self.training:
            mean = [0.0] * self.num_features
            for sample in batch:
                for j in range(self.num_features):
                    mean[j] += sample[j]
            mean = [m / batch_size for m in mean]

            var = [0.0] * self.num_features
            for sample in batch:
                for j in range(self.num_features):
                    var[j] += (sample[j] - mean[j]) ** 2
            var = [v / batch_size for v in var]

            for j in range(self.num_features):
                self.running_mean[j] = (1 - self.momentum) * self.running_mean[j] + self.momentum * mean[j]
                self.running_var[j] = (1 - self.momentum) * self.running_var[j] + self.momentum * var[j]
        else:
            mean = list(self.running_mean)
            var = list(self.running_var)

        self.x_hat = []
        output = []
        for sample in batch:
            normalized = []
            out_sample = []
            for j in range(self.num_features):
                x_h = (sample[j] - mean[j]) / math.sqrt(var[j] + self.eps)
                normalized.append(x_h)
                out_sample.append(self.gamma[j] * x_h + self.beta[j])
            self.x_hat.append(normalized)
            output.append(out_sample)
        return output
```

### ขั้นที่ 4: Layer Normalization

```python
class LayerNorm:
    def __init__(self, num_features, eps=1e-5):
        self.gamma = [1.0] * num_features
        self.beta = [0.0] * num_features
        self.eps = eps
        self.num_features = num_features

    def forward(self, x):
        mean = sum(x) / len(x)
        var = sum((xi - mean) ** 2 for xi in x) / len(x)

        self.x_hat = []
        output = []
        for j in range(self.num_features):
            x_h = (x[j] - mean) / math.sqrt(var + self.eps)
            self.x_hat.append(x_h)
            output.append(self.gamma[j] * x_h + self.beta[j])
        return output
```

### ขั้นที่ 5: RMSNorm

```python
class RMSNorm:
    def __init__(self, num_features, eps=1e-6):
        self.gamma = [1.0] * num_features
        self.eps = eps
        self.num_features = num_features

    def forward(self, x):
        rms = math.sqrt(sum(xi * xi for xi in x) / len(x) + self.eps)
        output = []
        for j in range(self.num_features):
            output.append(self.gamma[j] * x[j] / rms)
        return output
```

### ขั้นที่ 6: การเทรนแบบมีและไม่มี Regularization

```python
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


class RegularizedNetwork:
    def __init__(self, hidden_size=16, lr=0.05, dropout_p=0.0, weight_decay=0.0):
        random.seed(0)
        self.hidden_size = hidden_size
        self.lr = lr
        self.dropout_p = dropout_p
        self.weight_decay = weight_decay
        self.dropout = Dropout(p=dropout_p) if dropout_p > 0 else None

        self.w1 = [[random.gauss(0, 0.5) for _ in range(2)] for _ in range(hidden_size)]
        self.b1 = [0.0] * hidden_size
        self.w2 = [random.gauss(0, 0.5) for _ in range(hidden_size)]
        self.b2 = 0.0

    def forward(self, x, training=True):
        self.x = x
        self.z1 = []
        self.h = []
        for i in range(self.hidden_size):
            z = self.w1[i][0] * x[0] + self.w1[i][1] * x[1] + self.b1[i]
            self.z1.append(z)
            self.h.append(max(0.0, z))

        if self.dropout and training:
            self.dropout.training = True
            self.h = self.dropout.forward(self.h)
        elif self.dropout:
            self.dropout.training = False
            self.h = self.dropout.forward(self.h)

        self.z2 = sum(self.w2[i] * self.h[i] for i in range(self.hidden_size)) + self.b2
        self.out = sigmoid(self.z2)
        return self.out

    def backward(self, target):
        eps = 1e-15
        p = max(eps, min(1 - eps, self.out))
        d_loss = -(target / p) + (1 - target) / (1 - p)
        d_sigmoid = self.out * (1 - self.out)
        d_out = d_loss * d_sigmoid

        for i in range(self.hidden_size):
            d_relu = 1.0 if self.z1[i] > 0 else 0.0
            d_h = d_out * self.w2[i] * d_relu
            self.w2[i] -= self.lr * (d_out * self.h[i] + self.weight_decay * self.w2[i])
            for j in range(2):
                self.w1[i][j] -= self.lr * (d_h * self.x[j] + self.weight_decay * self.w1[i][j])
            self.b1[i] -= self.lr * d_h
        self.b2 -= self.lr * d_out

    def evaluate(self, data):
        correct = 0
        total_loss = 0.0
        for x, y in data:
            pred = self.forward(x, training=False)
            eps = 1e-15
            p = max(eps, min(1 - eps, pred))
            total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
            if (pred >= 0.5) == (y >= 0.5):
                correct += 1
        return total_loss / len(data), correct / len(data) * 100

    def train_model(self, train_data, test_data, epochs=300):
        history = []
        for epoch in range(epochs):
            total_loss = 0.0
            correct = 0
            for x, y in train_data:
                pred = self.forward(x, training=True)
                self.backward(y)
                eps = 1e-15
                p = max(eps, min(1 - eps, pred))
                total_loss += -(y * math.log(p) + (1 - y) * math.log(1 - p))
                if (pred >= 0.5) == (y >= 0.5):
                    correct += 1
            train_loss = total_loss / len(train_data)
            train_acc = correct / len(train_data) * 100
            test_loss, test_acc = self.evaluate(test_data)
            history.append((train_loss, train_acc, test_loss, test_acc))
            if epoch % 75 == 0 or epoch == epochs - 1:
                gap = train_acc - test_acc
                print(f"    Epoch {epoch:3d}: train_acc={train_acc:.1f}%, test_acc={test_acc:.1f}%, gap={gap:.1f}%")
        return history
```
## การใช้งาน (Use It)

PyTorch มีทั้ง normalization และ regularization ให้เป็น module ทั้งหมด:

```python
import torch
import torch.nn as nn

model = nn.Sequential(
    nn.Linear(784, 256),
    nn.BatchNorm1d(256),
    nn.ReLU(),
    nn.Dropout(0.3),
    nn.Linear(256, 128),
    nn.BatchNorm1d(128),
    nn.ReLU(),
    nn.Dropout(0.3),
    nn.Linear(128, 10),
)

model.train()
out_train = model(torch.randn(32, 784))

model.eval()
out_test = model(torch.randn(1, 784))
```

สวิตช์ `model.train()` / `model.eval()` สำคัญมาก มันเปิดปิด dropout และบอก BatchNorm ว่าให้ใช้ batch statistics หรือ running statistics การลืม `model.eval()` ก่อนทำ inference เป็นหนึ่งในบั๊กที่พบบ่อยที่สุดในงาน deep learning ผลลัพธ์ test accuracy ของคุณจะแกว่งแบบสุ่มเพราะ dropout ยังทำงานอยู่ และ BatchNorm ยังใช้ mini-batch statistics อยู่

สำหรับ transformer รูปแบบจะต่างออกไป:

```python
class TransformerBlock(nn.Module):
    def __init__(self, d_model=512, nhead=8, dropout=0.1):
        super().__init__()
        self.attention = nn.MultiheadAttention(d_model, nhead, dropout=dropout)
        self.norm1 = nn.LayerNorm(d_model)
        self.ff = nn.Sequential(
            nn.Linear(d_model, d_model * 4),
            nn.GELU(),
            nn.Linear(d_model * 4, d_model),
            nn.Dropout(dropout),
        )
        self.norm2 = nn.LayerNorm(d_model)
        self.dropout = nn.Dropout(dropout)

    def forward(self, x):
        attended, _ = self.attention(x, x, x)
        x = self.norm1(x + self.dropout(attended))
        x = self.norm2(x + self.ff(x))
        return x
```

ใช้ LayerNorm ไม่ใช่ BatchNorm และตั้ง dropout p=0.1 ไม่ใช่ p=0.5 นี่คือค่าเริ่มต้นของ transformer

## สิ่งที่ส่งมอบ (Ship It)

บทเรียนนี้ได้ผลลัพธ์เป็น:
- `outputs/prompt-regularization-advisor.md` -- prompt ที่วินิจฉัย overfitting และแนะนำกลยุทธ์ regularization ที่เหมาะสม

## แบบฝึกหัด (Exercises)

1. เขียน spatial dropout สำหรับข้อมูล 2D โดยแทนที่จะตัด neuron ทีละตัว ให้ตัดทั้ง feature channel จำลองด้วยการมองกลุ่มของ feature ที่ต่อเนื่องกันเป็น channel แล้วตัดทั้งกลุ่ม เปรียบเทียบ train-test gap กับ dropout ปกติบน circle dataset โดยใช้ hidden_size=32

2. เขียน label smoothing จากบทเรียน 05 รวมกับ dropout จากบทเรียนนี้ เทรนสี่ configuration ได้แก่ ไม่ใช้ทั้งคู่, ใช้ dropout อย่างเดียว, ใช้ label smoothing อย่างเดียว, และใช้ทั้งคู่ วัด train-test accuracy gap สุดท้ายของแต่ละแบบ combination ไหนให้ gap เล็กที่สุด

3. เพิ่ม BatchNorm layer ระหว่าง hidden layer กับ activation ใน network สำหรับ circle dataset ของคุณ เทรนทั้งแบบมีและไม่มี BatchNorm ที่ learning rate 0.01, 0.05 และ 0.1 BatchNorm ควรทำให้การเทรนเสถียรที่ learning rate สูงขึ้น ในจุดที่ network แบบปกติ diverge

4. เขียน early stopping: ติดตาม test loss ในทุก epoch บันทึก weights ที่ดีที่สุด และหยุดถ้า test loss ไม่ดีขึ้นติดต่อกัน 20 epoch เทรน regularized network เป็นเวลา 1000 epoch รายงานว่า epoch ไหนให้ test accuracy ดีที่สุด และคุณประหยัดการคำนวณไปกี่ epoch

5. เปรียบเทียบ LayerNorm กับ RMSNorm บน network 4 layer (ไม่ใช่แค่ 2) กำหนดค่าเริ่มต้นของทั้งสองแบบด้วย weights เดียวกัน เทรน 200 epoch แล้วเปรียบเทียบ accuracy สุดท้าย ความเร็วในการเทรน (เวลาต่อ epoch) และขนาด gradient ที่ first layer ตรวจสอบว่า RMSNorm เร็วกว่าโดยให้ accuracy เท่าเดิม

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Overfitting | "Model memorized the data" | เมื่อประสิทธิภาพตอนเทรนของโมเดลสูงกว่าประสิทธิภาพตอนทดสอบอย่างมีนัยสำคัญ แปลว่าโมเดลเรียนรู้ noise แทนที่จะเป็น signal |
| Regularization | "Preventing overfitting" | เทคนิคใดก็ตามที่จำกัดความซับซ้อนของโมเดลเพื่อปรับปรุง generalization: dropout, weight decay, normalization, augmentation |
| Dropout | "Random neuron deletion" | การทำ neuron ที่เลือกแบบสุ่มเป็นศูนย์ระหว่างเทรนด้วยความน่าจะเป็น $p$ เพื่อบังคับให้เกิด representation ที่ซ้ำซ้อน เทียบเท่ากับการเทรน ensemble |
| Weight decay | "L2 penalty" | การลดค่า weights ทั้งหมดเข้าหาศูนย์ด้วยการลบ $\lambda w$ ในแต่ละ step ลงโทษความซับซ้อนผ่านขนาดของ weight |
| Batch normalization | "Normalize per batch" | การ normalize output ของ layer ข้ามมิติ batch โดยใช้ batch statistics ระหว่างเทรน และใช้ running average ระหว่าง inference |
| Layer normalization | "Normalize per sample" | การ normalize ข้าม feature ภายในแต่ละ sample ไม่ขึ้นกับ batch ใช้ใน transformer ที่ขนาด batch อาจเปลี่ยนแปลง |
| RMSNorm | "LayerNorm without the mean" | Root mean square normalization ตัดการลบค่าเฉลี่ยออกจาก LayerNorm ทำให้เร็วขึ้นประมาณ 10% โดย accuracy เท่าเดิม |
| Early stopping | "Stop before overfit" | การหยุดเทรนเมื่อ validation loss หยุดดีขึ้น เป็น regularizer ที่ง่ายที่สุด และมักใช้ร่วมกับวิธีอื่น |
| Data augmentation | "More data from less" | การแปลงข้อมูล input ตอนเทรน (flip, crop, noise) เพื่อเพิ่มขนาด dataset ที่มีผลจริง และบังคับให้เรียนรู้ invariance |
| Generalization gap | "Train-test split" | ความต่างระหว่างประสิทธิภาพตอนเทรนกับตอนทดสอบ regularization มีเป้าหมายเพื่อลด gap นี้ |

## อ่านเพิ่มเติม (Further Reading)

- Srivastava et al., "Dropout: A Simple Way to Prevent Neural Networks from Overfitting" (2014) -- เปเปอร์ dropout ต้นฉบับ พร้อมการตีความแบบ ensemble และการทดลองจำนวนมาก
- Ioffe & Szegedy, "Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift" (2015) -- เสนอ BatchNorm และขั้นตอนการเทรน เป็นหนึ่งในเปเปอร์ deep learning ที่ถูกอ้างถึงมากที่สุด
- Zhang & Sennrich, "Root Mean Square Layer Normalization" (2019) -- แสดงว่า RMSNorm ให้ accuracy เทียบเท่า LayerNorm ด้วยการคำนวณที่น้อยลง และถูกนำไปใช้ใน LLaMA และ Mistral
- Zhang et al., "Understanding Deep Learning Requires Rethinking Generalization" (2017) -- เปเปอร์สำคัญที่แสดงว่า neural network สามารถจำ random label ได้ ท้าทายมุมมองดั้งเดิมเกี่ยวกับ generalization
