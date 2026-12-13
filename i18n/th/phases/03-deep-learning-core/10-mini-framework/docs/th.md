# สร้างเฟรมเวิร์กขนาดเล็กของคุณเอง (Build Your Own Mini Framework)

> คุณสร้างนิวรอน เลเยอร์ เครือข่าย backprop activation function loss function optimizer regularization initialization และ LR schedule มาแล้ว ทั้งหมดเป็นชิ้นส่วนแยกกัน ตอนนี้ให้เชื่อมทุกอย่างเข้าด้วยกันเป็นเฟรมเวิร์ก ไม่ใช่ PyTorch ไม่ใช่ TensorFlow แต่เป็นของคุณเอง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** All of Phase 03 (Lessons 01-09)
**Time:** ~120 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- สร้างเฟรมเวิร์ก deep learning ที่สมบูรณ์ (~500 บรรทัด) ที่มี Module, Linear, ReLU, Sigmoid, Dropout, BatchNorm, Sequential, loss function, optimizer และ DataLoader
- อธิบาย abstraction ของ Module (forward, backward, parameters) และเหตุผลที่ต้องมีการสลับโหมด train/eval
- เชื่อมทุกคอมโพเนนต์เข้ากับ training loop ที่ใช้งานได้ เพื่อเทรนเครือข่าย 4 เลเยอร์สำหรับการจำแนกวงกลม
- แมปแต่ละคอมโพเนนต์ของเฟรมเวิร์กไปยังสิ่งที่เทียบเท่าใน PyTorch (nn.Module, nn.Sequential, optim.Adam, DataLoader)

## ปัญหา (The Problem)

คุณมีบล็อกพื้นฐานจากบทเรียนสิบบทกระจายอยู่ในไฟล์แยกกัน คลาส `Value` อยู่ที่หนึ่ง training loop อยู่อีกที่ การกำหนดค่าเริ่มต้นของน้ำหนักอยู่อีกไฟล์ และ learning rate schedule อยู่อีกไฟล์ การจะเทรนเครือข่ายสักตัว คุณต้องคัดลอกโค้ดจากห้าบทเรียนที่ต่างกันแล้วเชื่อมเองด้วยมือ

นี่คือปัญหาที่เฟรมเวิร์กมาช่วยแก้ PyTorch ให้ `nn.Module` `nn.Sequential` `optim.Adam` `DataLoader` และรูปแบบ training loop ที่ผูกทุกอย่างเข้าด้วยกัน TensorFlow ให้ `keras.Layer` `keras.Sequential` `keras.optimizers.Adam` สิ่งเหล่านี้ไม่ใช่เวทมนตร์ แต่เป็นรูปแบบการจัดระเบียบโค้ดที่ทำให้สามารถนิยาม เทรน และประเมินเครือข่ายได้โดยไม่ต้องเขียนโครงสร้างพื้นฐานซ้ำทุกครั้ง

คุณจะสร้างสิ่งเดียวกันนี้ด้วย Python ประมาณ 500 บรรทัด ไม่ใช้ numpy ไม่มี dependency ภายนอก เฟรมเวิร์กนี้สามารถนิยามเครือข่าย feedforward ใดก็ได้ เทรนด้วย SGD หรือ Adam แบ่งข้อมูลเป็น batch ใช้ dropout และ batch normalization ใช้ activation function ใดก็ได้ และกำหนดตารางการปรับ learning rate ได้

เมื่อทำเสร็จ คุณจะเข้าใจอย่างชัดเจนว่าเกิดอะไรขึ้นเมื่อคุณเขียน `model = nn.Sequential(...)` ใน PyTorch คุณจะเข้าใจว่าทำไม `model.train()` และ `model.eval()` ถึงมีอยู่ และทำไม `optimizer.zero_grad()` ต้องเป็นการเรียกแยกต่างหาก คุณจะเข้าใจทั้งหมดนี้ เพราะคุณเป็นคนสร้างทุกอย่างเอง

## แนวคิด (The Concept)

### Abstraction ของ Module

ทุกเลเยอร์ใน PyTorch สืบทอดมาจาก `nn.Module` Module มีหน้าที่สามอย่าง

1. **forward()** -- คำนวณ output จาก input
2. **parameters()** -- คืนค่าน้ำหนักที่เทรนได้ทั้งหมด
3. **backward()** -- คำนวณ gradient (PyTorch ใช้ autograd จัดการให้ ส่วนในเฟรมเวิร์กของเรา เขียนไว้ชัดเจน)

เลเยอร์ Linear เป็น Module activation ReLU เป็น Module dropout layer เป็น Module และ batch normalization layer ก็เป็น Module ทั้งหมดใช้ interface เดียวกัน

### Sequential Container

`nn.Sequential` เชื่อม Module เข้าด้วยกันเป็นลำดับ forward pass ป้อนข้อมูลผ่าน Module 1 แล้ว Module 2 แล้ว Module 3 ส่วน backward pass กลับลำดับของ chain ตัว container เองก็เป็น Module มี forward() parameters() และ backward() นี่คือ composite pattern ลำดับของ Module ก็เป็น Module ด้วยตัวมันเอง

### โหมดเทรนและโหมดประเมินผล

Dropout สุ่มทำให้นิวรอนเป็นศูนย์ระหว่างการเทรน แต่ส่งทุกอย่างผ่านไปเฉย ๆ ระหว่างการประเมินผล Batch normalization ใช้สถิติของ batch ระหว่างการเทรน แต่ใช้ค่าเฉลี่ยแบบ running ระหว่างการประเมินผล เมธอด `train()` และ `eval()` สลับพฤติกรรมนี้ Module ทุกตัวมี flag `training`

### Optimizer

Optimizer ใช้ gradient ของ parameter เพื่ออัปเดตค่า SGD: `param -= lr * grad` Adam: เก็บค่าประมาณของ momentum และ variance แล้วค่อยอัปเดต Optimizer ไม่รู้เรื่องสถาปัตยกรรมของเครือข่าย มันเห็นแค่ list แบนราบของ parameter และ gradient ของมัน

### DataLoader

การแบ่ง batch สำคัญด้วยสองเหตุผล ประการแรก ปัญหาขนาดใหญ่จะยัดชุดข้อมูลทั้งหมดลงในหน่วยความจำไม่ได้ ประการที่สอง mini-batch gradient descent ให้ noise ที่ช่วยให้หลุดจาก local minima ได้ DataLoader แบ่งข้อมูลเป็น batch และสับเปลี่ยนลำดับระหว่าง epoch ได้ตามต้องการ

### สถาปัตยกรรมของเฟรมเวิร์ก

```mermaid
graph TD
    subgraph "Modules"
        Linear["Linear<br/>W*x + b"]
        ReLU["ReLU<br/>max(0, x)"]
        Sigmoid["Sigmoid<br/>1/(1+e^-x)"]
        Dropout["Dropout<br/>random zero mask"]
        BatchNorm["BatchNorm<br/>normalize activations"]
    end

    subgraph "Containers"
        Sequential["Sequential<br/>chains modules"]
    end

    subgraph "Loss Functions"
        MSE["MSELoss<br/>(pred - target)^2"]
        BCE["BCELoss<br/>binary cross-entropy"]
    end

    subgraph "Optimizers"
        SGD["SGD<br/>param -= lr * grad"]
        Adam["Adam<br/>adaptive moments"]
    end

    subgraph "Data"
        DataLoader["DataLoader<br/>batching + shuffle"]
    end

    Sequential --> |"contains"| Linear
    Sequential --> |"contains"| ReLU
    Sequential --> |"forward/backward"| MSE
    SGD --> |"updates"| Sequential
    DataLoader --> |"feeds"| Sequential
```

### Training Loop

```mermaid
sequenceDiagram
    participant DL as DataLoader
    participant M as Model
    participant L as Loss
    participant O as Optimizer

    loop Each Epoch
        DL->>M: batch of inputs
        M->>M: forward pass (layer by layer)
        M->>L: predictions
        L->>L: compute loss
        L->>M: backward pass (gradients)
        M->>O: parameters + gradients
        O->>M: updated parameters
        O->>O: zero gradients
    end
```

### ลำดับชั้นของ Module

```mermaid
classDiagram
    class Module {
        +forward(x)
        +backward(grad)
        +parameters()
        +train()
        +eval()
    }

    class Linear {
        -weights
        -biases
        +forward(x)
        +backward(grad)
    }

    class ReLU {
        +forward(x)
        +backward(grad)
    }

    class Sequential {
        -modules[]
        +forward(x)
        +backward(grad)
        +parameters()
    }

    Module <|-- Linear
    Module <|-- ReLU
    Module <|-- Sequential
    Sequential *-- Module
```

```figure
gradient-clipping
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: คลาสฐาน Module

interface นามธรรมที่ทุกเลเยอร์ต้องเขียนตาม

```python
class Module:
    def __init__(self):
        self.training = True

    def forward(self, x):
        raise NotImplementedError

    def backward(self, grad):
        raise NotImplementedError

    def parameters(self):
        return []

    def train(self):
        self.training = True

    def eval(self):
        self.training = False
```

### ขั้นที่ 2: เลเยอร์ Linear

บล็อกพื้นฐานที่สำคัญที่สุด เก็บ weight และ bias คำนวณ Wx + b ใน forward และคำนวณ gradient ของ weight และ input ใน backward

```python
import math
import random


class Linear(Module):
    def __init__(self, fan_in, fan_out):
        super().__init__()
        std = math.sqrt(2.0 / fan_in)
        self.weights = [[random.gauss(0, std) for _ in range(fan_in)] for _ in range(fan_out)]
        self.biases = [0.0] * fan_out
        self.weight_grads = [[0.0] * fan_in for _ in range(fan_out)]
        self.bias_grads = [0.0] * fan_out
        self.fan_in = fan_in
        self.fan_out = fan_out
        self.input = None

    def forward(self, x):
        self.input = x
        output = []
        for i in range(self.fan_out):
            val = self.biases[i]
            for j in range(self.fan_in):
                val += self.weights[i][j] * x[j]
            output.append(val)
        return output

    def backward(self, grad):
        input_grad = [0.0] * self.fan_in
        for i in range(self.fan_out):
            self.bias_grads[i] += grad[i]
            for j in range(self.fan_in):
                self.weight_grads[i][j] += grad[i] * self.input[j]
                input_grad[j] += grad[i] * self.weights[i][j]
        return input_grad

    def parameters(self):
        params = []
        for i in range(self.fan_out):
            for j in range(self.fan_in):
                params.append((self.weights, i, j, self.weight_grads))
            params.append((self.biases, i, None, self.bias_grads))
        return params
```

### ขั้นที่ 3: Activation Module

ReLU, Sigmoid และ Tanh ในรูปแบบ Module แต่ละตัวเก็บค่าที่จำเป็นไว้สำหรับ backward pass

```python
class ReLU(Module):
    def __init__(self):
        super().__init__()
        self.mask = None

    def forward(self, x):
        self.mask = [1.0 if v > 0 else 0.0 for v in x]
        return [max(0.0, v) for v in x]

    def backward(self, grad):
        return [g * m for g, m in zip(grad, self.mask)]


class Sigmoid(Module):
    def __init__(self):
        super().__init__()
        self.output = None

    def forward(self, x):
        self.output = []
        for v in x:
            v = max(-500, min(500, v))
            self.output.append(1.0 / (1.0 + math.exp(-v)))
        return self.output

    def backward(self, grad):
        return [g * o * (1 - o) for g, o in zip(grad, self.output)]


class Tanh(Module):
    def __init__(self):
        super().__init__()
        self.output = None

    def forward(self, x):
        self.output = [math.tanh(v) for v in x]
        return self.output

    def backward(self, grad):
        return [g * (1 - o * o) for g, o in zip(grad, self.output)]
```

### ขั้นที่ 4: Dropout Module

สุ่มทำให้ element เป็นศูนย์ระหว่างการเทรน และปรับ element ที่เหลือด้วยค่า 1/(1-p) เพื่อให้ค่าคาดหวังคงเดิม ระหว่างการประเมินผลจะไม่ทำอะไรเลย

```python
class Dropout(Module):
    def __init__(self, p=0.5):
        super().__init__()
        self.p = p
        self.mask = None

    def forward(self, x):
        if not self.training:
            return x
        self.mask = [0.0 if random.random() < self.p else 1.0 / (1 - self.p) for _ in x]
        return [v * m for v, m in zip(x, self.mask)]

    def backward(self, grad):
        if self.mask is None:
            return grad
        return [g * m for g, m in zip(grad, self.mask)]
```

### ขั้นที่ 5: BatchNorm Module

ทำให้ activation มี mean เป็นศูนย์และ variance เป็นหนึ่งต่อ feature ข้าม batch เก็บสถิติแบบ running ไว้สำหรับโหมด eval

```python
class BatchNorm(Module):
    def __init__(self, size, momentum=0.1, eps=1e-5):
        super().__init__()
        self.size = size
        self.gamma = [1.0] * size
        self.beta = [0.0] * size
        self.gamma_grads = [0.0] * size
        self.beta_grads = [0.0] * size
        self.running_mean = [0.0] * size
        self.running_var = [1.0] * size
        self.momentum = momentum
        self.eps = eps
        self.x_norm = None
        self.std_inv = None
        self.batch_input = None

    def forward_batch(self, batch):
        batch_size = len(batch)
        output_batch = []

        if self.training:
            mean = [0.0] * self.size
            for sample in batch:
                for j in range(self.size):
                    mean[j] += sample[j]
            mean = [m / batch_size for m in mean]

            var = [0.0] * self.size
            for sample in batch:
                for j in range(self.size):
                    var[j] += (sample[j] - mean[j]) ** 2
            var = [v / batch_size for v in var]

            self.std_inv = [1.0 / math.sqrt(v + self.eps) for v in var]

            self.x_norm = []
            self.batch_input = batch
            for sample in batch:
                normed = [(sample[j] - mean[j]) * self.std_inv[j] for j in range(self.size)]
                self.x_norm.append(normed)
                output = [self.gamma[j] * normed[j] + self.beta[j] for j in range(self.size)]
                output_batch.append(output)

            for j in range(self.size):
                self.running_mean[j] = (1 - self.momentum) * self.running_mean[j] + self.momentum * mean[j]
                self.running_var[j] = (1 - self.momentum) * self.running_var[j] + self.momentum * var[j]
        else:
            std_inv = [1.0 / math.sqrt(v + self.eps) for v in self.running_var]
            for sample in batch:
                normed = [(sample[j] - self.running_mean[j]) * std_inv[j] for j in range(self.size)]
                output = [self.gamma[j] * normed[j] + self.beta[j] for j in range(self.size)]
                output_batch.append(output)

        return output_batch

    def forward(self, x):
        result = self.forward_batch([x])
        return result[0]

    def backward(self, grad):
        if self.x_norm is None:
            return grad
        for j in range(self.size):
            self.gamma_grads[j] += self.x_norm[0][j] * grad[j]
            self.beta_grads[j] += grad[j]
        return [grad[j] * self.gamma[j] * self.std_inv[j] for j in range(self.size)]

    def parameters(self):
        params = []
        for j in range(self.size):
            params.append((self.gamma, j, None, self.gamma_grads))
            params.append((self.beta, j, None, self.beta_grads))
        return params
```

### ขั้นที่ 6: Sequential Container

เชื่อม module เข้าด้วยกัน forward ไปทางซ้ายไปขวา backward ไปทางขวาไปซ้าย

```python
class Sequential(Module):
    def __init__(self, *modules):
        super().__init__()
        self.modules = list(modules)

    def forward(self, x):
        for module in self.modules:
            x = module.forward(x)
        return x

    def backward(self, grad):
        for module in reversed(self.modules):
            grad = module.backward(grad)
        return grad

    def parameters(self):
        params = []
        for module in self.modules:
            params.extend(module.parameters())
        return params

    def train(self):
        self.training = True
        for module in self.modules:
            module.train()

    def eval(self):
        self.training = False
        for module in self.modules:
            module.eval()
```

### ขั้นที่ 7: Loss Function

MSE และ Binary Cross-Entropy แต่ละตัวคืนค่า loss และมี backward() ที่คืนค่า gradient

```python
class MSELoss:
    def __call__(self, predicted, target):
        self.predicted = predicted
        self.target = target
        n = len(predicted)
        self.loss = sum((p - t) ** 2 for p, t in zip(predicted, target)) / n
        return self.loss

    def backward(self):
        n = len(self.predicted)
        return [2 * (p - t) / n for p, t in zip(self.predicted, self.target)]


class BCELoss:
    def __call__(self, predicted, target):
        self.predicted = predicted
        self.target = target
        eps = 1e-7
        n = len(predicted)
        self.loss = 0
        for p, t in zip(predicted, target):
            p = max(eps, min(1 - eps, p))
            self.loss += -(t * math.log(p) + (1 - t) * math.log(1 - p))
        self.loss /= n
        return self.loss

    def backward(self):
        eps = 1e-7
        n = len(self.predicted)
        grads = []
        for p, t in zip(self.predicted, self.target):
            p = max(eps, min(1 - eps, p))
            grads.append((-t / p + (1 - t) / (1 - p)) / n)
        return grads
```

### ขั้นที่ 8: Optimizer SGD และ Adam

ทั้งสองรับ list ของ parameter และอัปเดต weight ด้วย gradient

```python
class SGD:
    def __init__(self, parameters, lr=0.01):
        self.params = parameters
        self.lr = lr

    def step(self):
        for container, i, j, grad_container in self.params:
            if j is not None:
                container[i][j] -= self.lr * grad_container[i][j]
            else:
                container[i] -= self.lr * grad_container[i]

    def zero_grad(self):
        for container, i, j, grad_container in self.params:
            if j is not None:
                grad_container[i][j] = 0.0
            else:
                grad_container[i] = 0.0


class Adam:
    def __init__(self, parameters, lr=0.001, beta1=0.9, beta2=0.999, eps=1e-8):
        self.params = parameters
        self.lr = lr
        self.beta1 = beta1
        self.beta2 = beta2
        self.eps = eps
        self.t = 0
        self.m = [0.0] * len(parameters)
        self.v = [0.0] * len(parameters)

    def step(self):
        self.t += 1
        for idx, (container, i, j, grad_container) in enumerate(self.params):
            if j is not None:
                g = grad_container[i][j]
            else:
                g = grad_container[i]

            self.m[idx] = self.beta1 * self.m[idx] + (1 - self.beta1) * g
            self.v[idx] = self.beta2 * self.v[idx] + (1 - self.beta2) * g * g

            m_hat = self.m[idx] / (1 - self.beta1 ** self.t)
            v_hat = self.v[idx] / (1 - self.beta2 ** self.t)

            update = self.lr * m_hat / (math.sqrt(v_hat) + self.eps)

            if j is not None:
                container[i][j] -= update
            else:
                container[i] -= update

    def zero_grad(self):
        for container, i, j, grad_container in self.params:
            if j is not None:
                grad_container[i][j] = 0.0
            else:
                grad_container[i] = 0.0
```

### ขั้นที่ 9: DataLoader

แบ่งข้อมูลเป็น batch และสับเปลี่ยนลำดับในแต่ละ epoch ได้ตามต้องการ

```python
class DataLoader:
    def __init__(self, data, batch_size=32, shuffle=True):
        self.data = data
        self.batch_size = batch_size
        self.shuffle = shuffle

    def __iter__(self):
        indices = list(range(len(self.data)))
        if self.shuffle:
            random.shuffle(indices)
        for start in range(0, len(indices), self.batch_size):
            batch_indices = indices[start:start + self.batch_size]
            batch = [self.data[i] for i in batch_indices]
            inputs = [item[0] for item in batch]
            targets = [item[1] for item in batch]
            yield inputs, targets

    def __len__(self):
        return (len(self.data) + self.batch_size - 1) // self.batch_size
```

### ขั้นที่ 10: เทรนเครือข่าย 4 เลเยอร์สำหรับการจำแนกวงกลม

เชื่อมทุกอย่างเข้าด้วยกัน นิยามโมเดล เลือก loss เลือก optimizer แล้วรัน training loop

```python
def make_circle_data(n=500, seed=42):
    random.seed(seed)
    data = []
    for _ in range(n):
        x = random.uniform(-2, 2)
        y = random.uniform(-2, 2)
        label = 1.0 if x * x + y * y < 1.5 else 0.0
        data.append(([x, y], [label]))
    return data


def train():
    random.seed(42)

    model = Sequential(
        Linear(2, 16),
        ReLU(),
        Linear(16, 16),
        ReLU(),
        Linear(16, 8),
        ReLU(),
        Linear(8, 1),
        Sigmoid(),
    )

    criterion = BCELoss()
    optimizer = Adam(model.parameters(), lr=0.01)

    data = make_circle_data(500)
    split = int(len(data) * 0.8)
    train_data = data[:split]
    test_data = data[split:]

    loader = DataLoader(train_data, batch_size=16, shuffle=True)

    model.train()

    for epoch in range(100):
        total_loss = 0
        total_correct = 0
        total_samples = 0

        for batch_inputs, batch_targets in loader:
            batch_loss = 0
            for x, t in zip(batch_inputs, batch_targets):
                pred = model.forward(x)
                loss = criterion(pred, t)
                batch_loss += loss

                optimizer.zero_grad()
                grad = criterion.backward()
                model.backward(grad)
                optimizer.step()

                predicted_class = 1.0 if pred[0] >= 0.5 else 0.0
                if predicted_class == t[0]:
                    total_correct += 1
                total_samples += 1

            total_loss += batch_loss

        avg_loss = total_loss / total_samples
        accuracy = total_correct / total_samples * 100

        if epoch % 10 == 0 or epoch == 99:
            print(f"Epoch {epoch:3d} | Loss: {avg_loss:.6f} | Train Accuracy: {accuracy:.1f}%")

    model.eval()
    correct = 0
    for x, t in test_data:
        pred = model.forward(x)
        predicted_class = 1.0 if pred[0] >= 0.5 else 0.0
        if predicted_class == t[0]:
            correct += 1
    test_accuracy = correct / len(test_data) * 100
    print(f"\nTest Accuracy: {test_accuracy:.1f}% ({correct}/{len(test_data)})")

    return model, test_accuracy
```

## ใช้งานจริง (Use It)

นี่คือสิ่งที่เทียบเท่าใน PyTorch กับสิ่งที่คุณเพิ่งสร้าง

```python
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

model = nn.Sequential(
    nn.Linear(2, 16),
    nn.ReLU(),
    nn.Linear(16, 16),
    nn.ReLU(),
    nn.Linear(16, 8),
    nn.ReLU(),
    nn.Linear(8, 1),
    nn.Sigmoid(),
)

criterion = nn.BCELoss()
optimizer = torch.optim.Adam(model.parameters(), lr=0.01)

for epoch in range(100):
    model.train()
    for inputs, targets in dataloader:
        optimizer.zero_grad()
        predictions = model(inputs)
        loss = criterion(predictions, targets)
        loss.backward()
        optimizer.step()

    model.eval()
    with torch.no_grad():
        test_predictions = model(test_inputs)
```

โครงสร้างเหมือนกันทุกประการ `Sequential` `Linear` `ReLU` `Sigmoid` `BCELoss` `Adam` `zero_grad` `backward` `step` `train` `eval` แต่ละแนวคิดแมปกันแบบหนึ่งต่อหนึ่ง ความต่างคือ PyTorch จัดการ autograd ให้อัตโนมัติ (ไม่ต้องเขียน backward() ในแต่ละ module) รันบน GPU ได้ และถูกปรับแต่งมาหลายปีแล้ว แต่โครงกระดูกยังเหมือนเดิม

ตอนนี้เมื่อคุณเห็นโค้ด PyTorch คุณจะรู้ว่าแต่ละบรรทัดกำลังทำอะไรอยู่ ความเข้าใจนั้นคือเป้าหมายทั้งหมดของบทนี้

## ส่งมอบ (Ship It)

บทเรียนนี้สร้างสิ่งต่อไปนี้
- `outputs/prompt-framework-architect.md` -- prompt สำหรับออกแบบสถาปัตยกรรมของ neural network โดยใช้ abstraction ของเฟรมเวิร์ก

## แบบฝึกหัด (Exercises)

1. เพิ่มคลาส `SoftmaxCrossEntropyLoss` สำหรับการจำแนกหลายคลาส ใช้ softmax กับ prediction คำนวณ cross-entropy loss และจัดการ backward pass ที่รวมกันแล้ว ทดสอบกับชุดข้อมูล spiral 3 คลาส

2. เขียน learning rate scheduling ใน optimizer โดยเพิ่มเมธอด `set_lr()` และนำ cosine schedule จากบทเรียนที่ 09 มาใช้ เทรนตัวจำแนกวงกลมด้วย warmup + cosine แล้วเปรียบเทียบกับ LR คงที่

3. เพิ่มเมธอด `save()` และ `load()` ให้ Sequential เพื่อบันทึก weight ทั้งหมดเป็นไฟล์ JSON และโหลดกลับมาได้ ตรวจสอบว่าโมเดลที่โหลดกลับมาให้ prediction เหมือนกับโมเดลต้นฉบับ

4. เขียน weight decay (L2 regularization) ใน optimizer Adam เพิ่มพารามิเตอร์ `weight_decay` ที่ดึง weight เข้าหาศูนย์ในทุก step เปรียบเทียบการเทรนระหว่าง decay=0 กับ decay=0.01

5. แทนที่ training loop แบบทีละ sample ด้วย gradient accumulation แบบ mini-batch อย่างเหมาะสม คือสะสม gradient ข้ามทุก sample ใน batch แล้วหารด้วยขนาด batch และทำ optimizer step หนึ่งครั้ง วัดว่าสิ่งนี้เปลี่ยนความเร็วในการ converge หรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Module | "เลเยอร์" | abstraction พื้นฐานในเฟรมเวิร์ก -- อะไรก็ตามที่มี forward(), backward() และ parameters() |
| Sequential | "เรียงเลเยอร์ตามลำดับ" | container ที่เชื่อม module โดยใช้ตามลำดับในการ forward และกลับลำดับในการ backward |
| Forward pass | "รันเครือข่าย" | การคำนวณ output โดยส่ง input ผ่านแต่ละ module ตามลำดับ |
| Backward pass | "คำนวณ gradient" | การส่ง gradient ของ loss ย้อนผ่านแต่ละ module ตามลำดับกลับ เพื่อคำนวณ gradient ของ parameter |
| Parameters | "น้ำหนักที่เทรนได้" | ค่าทั้งหมดในเครือข่ายที่ optimizer อัปเดตได้ -- weight และ bias |
| Optimizer | "ตัวที่อัปเดต weight" | อัลกอริทึมที่ใช้ gradient อัปเดต parameter ซึ่งทำ SGD, Adam หรือกฎอื่น ๆ |
| DataLoader | "ตัวที่ป้อนข้อมูล" | iterator ที่แบ่งชุดข้อมูลเป็น batch และสับเปลี่ยนลำดับระหว่าง epoch ได้ตามต้องการ |
| Training mode | "model.train()" | flag ที่เปิดพฤติกรรมแบบสุ่ม เช่น dropout และ batch normalization ที่ใช้สถิติของ batch |
| Evaluation mode | "model.eval()" | flag ที่ปิด dropout และใช้สถิติแบบ running สำหรับ batch normalization |
| Zero grad | "ล้าง gradient" | รีเซ็ต gradient ของ parameter ทั้งหมดเป็นศูนย์ก่อนคำนวณ gradient ของ batch ถัดไป |

## อ่านเพิ่มเติม (Further Reading)

- Paszke et al., "PyTorch: An Imperative Style, High-Performance Deep Learning Library" (2019) -- บทความที่อธิบายการตัดสินใจด้านการออกแบบของ PyTorch
- Chollet, "Deep Learning with Python, Second Edition" (2021) -- บทที่ 3 อธิบายโครงสร้างภายในของ Keras ด้วย abstraction ของ module/layer แบบเดียวกัน
- Johnson, "Tiny-DNN" (https://github.com/tiny-dnn/tiny-dnn) -- เฟรมเวิร์ก deep learning แบบ header-only ใน C++ สำหรับทำความเข้าใจโครงสร้างภายในของเฟรมเวิร์ก
