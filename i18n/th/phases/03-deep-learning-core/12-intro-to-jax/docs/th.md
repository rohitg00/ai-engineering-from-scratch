# รู้จักกับ JAX (Introduction to JAX)

> PyTorch แก้ไข tensor ไปทีละค่า TensorFlow สร้างกราฟ JAX คอมไพล์ pure function และข้อสุดท้ายนี้เปลี่ยนวิธีที่คุณคิดเกี่ยวกับ deep learning

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 03 Lessons 01-10, basic NumPy
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนโค้ด neural network แบบ pure function โดยใช้ functional API ของ JAX (jax.numpy, jax.grad, jax.jit, jax.vmap)
- อธิบายความแตกต่างเชิงออกแบบหลักระหว่าง eager mutation ของ PyTorch กับโมเดลการคอมไพล์แบบ functional ของ JAX
- ใช้ jit compilation และ vmap vectorization เพื่อเร่ง training loop เมื่อเทียบกับ Python แบบธรรมดา
- เทรน neural network แบบง่ายใน JAX และเปรียบเทียบการจัดการ state แบบชัดเจนกับแนวทาง object-oriented ของ PyTorch

## ปัญหา (The Problem)

คุณรู้วิธีสร้าง neural network ใน PyTorch คุณนิยาม `nn.Module` เรียก `.backward()` แล้วสั่ง optimizer ให้ step มันใช้งานได้ดี และมีคนนับล้านใช้งานอยู่

แต่ PyTorch มีข้อจำกัดฝังอยู่ในแก่นของมัน คือมันทำ operation แบบ eager ทีละตัว ผ่าน Python ทุก `tensor + tensor` คือการเรียก kernel แยกกัน ทุก training step ต้องตีความโค้ด Python ชุดเดิมซ้ำอีกรอบ วิธีนี้ใช้ได้ดีจนกว่าคุณจะต้องเทรนโมเดล 540 พันล้านพารามิเตอร์บน TPU 2,048 ตัว ตอนนั้น overhead จะทำให้คุณแย่

Google DeepMind เทรน Gemini บน JAX ส่วน Anthropic เทรน Claude บน JAX นี่ไม่ใช่งานเล็ก ๆ แต่เป็นการเทรน neural network ที่ใหญ่ที่สุดในโลก พวกเขาเลือก JAX เพราะมันมอง training loop เป็นโปรแกรมที่คอมไพล์ได้ ไม่ใช่ลำดับของการเรียก Python

JAX คือ NumPy ที่มีพลังพิเศษสามอย่าง ได้แก่ automatic differentiation, JIT compilation ไปยัง XLA และ automatic vectorization คุณเขียนฟังก์ชันที่ประมวลผลตัวอย่างหนึ่งตัวอย่าง JAX จะให้ฟังก์ชันที่ประมวลผลทั้ง batch คำนวณ gradient คอมไพล์เป็น machine code และรันข้ามหลายอุปกรณ์ได้ โดยไม่ต้องแก้ฟังก์ชันต้นฉบับเลย

## แนวคิดหลัก (The Concept)

### ปรัชญาของ JAX

JAX เป็น functional framework ไม่มี class ไม่มี state ที่เปลี่ยนแปลงได้ และไม่มีเมธอด `.backward()` แต่ใช้แนวทางนี้แทน:

| PyTorch | JAX |
|---------|-----|
| `nn.Module` class ที่มี state | Pure function: `f(params, x) -> y` |
| `loss.backward()` | `jax.grad(loss_fn)(params, x, y)` |
| Eager execution | JIT compilation ผ่าน XLA |
| `for x in batch:` loop แบบ manual | `jax.vmap(f)` auto-vectorization |
| `DataParallel` / `FSDP` | `jax.pmap(f)` auto-parallelism |
| Mutable `model.parameters()` | Pytree ของ array ที่ไม่เปลี่ยนแปลง |

นี่ไม่ใช่แค่ความชอบด้านสไตล์ แต่เป็นข้อจำกัดของ compiler JIT compilation ต้องการ pure function คือ input เดิมต้องได้ output เดิมเสมอ และไม่มี side effect ข้อจำกัดนี้เองที่ทำให้การเร่งความเร็วถึง 100 เท่าเป็นไปได้

### jax.numpy: พื้นผิวที่คุ้นเคย

JAX เขียน NumPy API ขึ้นใหม่ให้รันบน accelerator:

```python
import jax.numpy as jnp

a = jnp.array([1.0, 2.0, 3.0])
b = jnp.array([4.0, 5.0, 6.0])
c = jnp.dot(a, b)
```

ชื่อฟังก์ชันเหมือนเดิม กฎ broadcasting เหมือนเดิม และ slicing ทำงานเหมือนเดิม แต่ array อยู่บน GPU/TPU และทุก operation ก็ถูกตามรอยโดย compiler ได้

ความแตกต่างสำคัญคือ array ของ JAX ไม่เปลี่ยนแปลงค่า ไม่มี `a[0] = 5` แต่ใช้ `a = a.at[0].set(5)` แทน ช่วงแรกอาจรู้สึกอึดอัดสักสัปดาห์ จากนั้นก็จะเข้าใจ เพราะความไม่เปลี่ยนแปลงนี่แหละที่ทำให้ transformation อย่าง `grad`, `jit` และ `vmap` นำมาประกอบกันได้

### jax.grad: Autodiff แบบ functional

PyTorch แนบ gradient ไว้กับ tensor (`.grad`) แต่ JAX แนบ gradient ไว้กับฟังก์ชัน

```python
import jax

def f(x):
    return x ** 2

df = jax.grad(f)
df(3.0)
```

`jax.grad` รับฟังก์ชันหนึ่งตัวแล้วคืนฟังก์ชันใหม่ที่คำนวณ gradient ไม่ต้องเรียก `.backward()` และไม่มี computation graph ที่เก็บไว้บน tensor gradient ก็เป็นเพียงฟังก์ชันอีกตัวที่คุณเรียก ประกอบ หรือ JIT-compile ได้

สิ่งนี้ประกอบกันได้ไม่จำกัด:

```python
d2f = jax.grad(jax.grad(f))
d2f(3.0)
```

อนุพันธ์อันดับสอง อนุพันธ์อันดับสาม Jacobian และ Hessian ทั้งหมดทำได้ด้วยการประกอบ `grad` PyTorch ก็ทำได้เช่นกัน (`torch.autograd.functional.hessian`) แต่เป็นส่วนเสริมที่ต่อเพิ่มเข้ามา ส่วน JAX ใช้เป็นรากฐานตั้งแต่ต้น

ข้อจำกัดคือ `grad` ใช้ได้เฉพาะกับ pure function ห้ามมี print statement ข้างใน (มันจะรันระหว่าง tracing ไม่ใช่ตอน execution) ห้ามแก้ไข state ภายนอก และห้ามสร้างเลขสุ่มโดยไม่จัดการ key อย่างชัดเจน

### jit: คอมไพล์ไปยัง XLA

```python
@jax.jit
def train_step(params, x, y):
    loss = loss_fn(params, x, y)
    return loss

fast_step = jax.jit(train_step)
```

ในการเรียกครั้งแรก JAX จะ trace ฟังก์ชัน คือบันทึกว่ามี operation อะไรเกิดขึ้นบ้างโดยยังไม่รันจริง จากนั้นส่ง trace นั้นให้ XLA (Accelerated Linear Algebra) ซึ่งเป็น compiler ของ Google สำหรับ TPU และ GPU XLA จะ fuse operation ตัดการคัดลอก memory ที่ซ้ำซ้อน และสร้าง machine code ที่ปรับแต่งแล้ว

การเรียกครั้งต่อ ๆ ไปจะข้าม Python ไปเลย โค้ดที่คอมไพล์แล้วรันบน accelerator ด้วยความเร็วระดับ C++

JIT ช่วยได้เมื่อ:
- Training step (การคำนวณเดิมซ้ำหลายพันครั้ง)
- Inference (โมเดลเดิม input ต่างกัน)
- ฟังก์ชันใด ๆ ที่ถูกเรียกมากกว่าหนึ่งครั้งด้วย input ที่มี shape คล้ายกัน

JIT ทำให้แย่ลงเมื่อ:
- ฟังก์ชันมี control flow ใน Python ที่ขึ้นกับค่า (`if x > 0` เมื่อ x เป็น traced array)
- การคำนวณแบบครั้งเดียว (overhead ของการคอมไพล์มากกว่าเวลารัน)
- การ debug (tracing ซ่อนการ execution จริงไว้)

ข้อจำกัดเรื่อง control flow เป็นเรื่องจริง `jax.lax.cond` ใช้แทน `if/else` และ `jax.lax.scan` ใช้แทน loop `for` สิ่งเหล่านี้ไม่ใช่ทางเลือก แต่เป็นราคาที่ต้องจ่ายเพื่อให้คอมไพล์ได้

### vmap: Automatic Vectorization

คุณเขียนฟังก์ชันที่ประมวลผลตัวอย่างหนึ่งตัวอย่าง:

```python
def predict(params, x):
    return jnp.dot(params['w'], x) + params['b']
```

`vmap` ยกระดับมันให้ประมวลผลทั้ง batch:

```python
batch_predict = jax.vmap(predict, in_axes=(None, 0))
```

`in_axes=(None, 0)` หมายความว่า ไม่ต้อง batch ตาม `params` (ใช้ร่วมกัน) แต่ให้ batch ตาม axis 0 ของ `x` ไม่ต้องเขียน loop `for` เอง ไม่ต้อง reshape และไม่ต้องส่ง batch dimension ไปมาเอง JAX จะหา batch dimension เอง และทำ vectorization ให้ทั้ง computation

นี่ไม่ใช่แค่ syntactic sugar `vmap` สร้างโค้ด vectorized ที่ fuse กันแล้ว ซึ่งรันเร็วกว่า Python loop ประมาณ 10-100 เท่า และมันประกอบกับ `jit` กับ `grad` ได้:

```python
per_example_grads = jax.vmap(jax.grad(loss_fn), in_axes=(None, 0, 0))
```

Gradient รายตัวอย่างในหนึ่งบรรทัด งานแบบนี้แทบทำไม่ได้ใน PyTorch โดยไม่ใช้ hack

### pmap: Data Parallelism ข้ามอุปกรณ์

```python
parallel_step = jax.pmap(train_step, axis_name='devices')
```

`pmap` ทำซ้ำฟังก์ชันไปยังอุปกรณ์ทุกตัวที่มี (GPU/TPU) และแบ่ง batch ออกเป็นส่วน ๆ ภายในฟังก์ชัน `jax.lax.pmean` และ `jax.lax.psum` จะ sync gradient ข้ามอุปกรณ์

Google เทรน Gemini บน TPU v5e หลายพันตัวโดยใช้ `pmap` (และตัวที่สืบทอดมาคือ `shard_map`) รูปแบบการเขียนโปรแกรมคือ เขียนเวอร์ชันสำหรับอุปกรณ์เดียว แล้วครอบด้วย `pmap` เสร็จ

### Pytree: โครงสร้างข้อมูลสากล

JAX ทำงานกับ "pytree" ซึ่งเป็นการซ้อนกันของ list, tuple, dict และ array พารามิเตอร์ของโมเดลคุณก็คือ pytree:

```python
params = {
    'layer1': {'w': jnp.zeros((784, 256)), 'b': jnp.zeros(256)},
    'layer2': {'w': jnp.zeros((256, 128)), 'b': jnp.zeros(128)},
    'layer3': {'w': jnp.zeros((128, 10)),  'b': jnp.zeros(10)},
}
```

ทุก transformation ของ JAX ไม่ว่าจะเป็น `grad`, `jit` หรือ `vmap` รู้วิธีไล่ผ่าน pytree `jax.tree.map(f, tree)` ใช้ `f` กับทุก leaf นี่คือวิธีที่ optimizer อัปเดตพารามิเตอร์ทั้งหมดพร้อมกัน:

```python
params = jax.tree.map(lambda p, g: p - lr * g, params, grads)
```

ไม่มีเมธอด `.parameters()` ไม่มีการลงทะเบียนพารามิเตอร์ โครงสร้างของ tree ก็คือโมเดลนั่นเอง

### Functional กับ Object-Oriented

PyTorch เก็บ state ไว้ข้างในออบเจกต์:

```python
class Model(nn.Module):
    def __init__(self):
        self.linear = nn.Linear(784, 10)

    def forward(self, x):
        return self.linear(x)
```

JAX ใช้ pure function ที่มี state ชัดเจน:

```python
def predict(params, x):
    return jnp.dot(x, params['w']) + params['b']
```

พารามิเตอร์ถูกส่งเข้ามาเป็น input ไม่มีอะไรถูกเก็บไว้ และไม่มีอะไรถูกเปลี่ยนแปลง สิ่งนี้ทำให้ทุกฟังก์ชันทดสอบได้ ประกอบได้ และคอมไพล์ได้ แต่ก็หมายความว่าคุณต้องจัดการพารามิเตอร์เอง หรือใช้ไลบรารีอย่าง Flax หรือ Equinox

### ระบบนิเวศของ JAX

JAX ให้ primitive ส่วนไลบรารีให้ความสะดวกในการใช้งาน:

| ไลบรารี | บทบาท | สไตล์ |
|---------|-------|-------|
| **Flax** (Google) | Layer ของ neural network | `nn.Module` ที่มี state ชัดเจน |
| **Equinox** (Patrick Kidger) | Layer ของ neural network | อิงจาก pytree, Pythonic |
| **Optax** (DeepMind) | Optimizer + LR schedule | Gradient transform ที่ประกอบได้ |
| **Orbax** (Google) | Checkpointing | บันทึกและโหลด pytree |
| **CLU** (Google) | Metric + logging | เครื่องมือสำหรับ training loop |

Optax เป็นไลบรารี optimizer มาตรฐาน มันแยก gradient transformation (Adam, SGD, clipping) ออกจากการอัปเดตพารามิเตอร์ ทำให้ประกอบเข้าด้วยกันได้ง่ายมาก:

```python
optimizer = optax.chain(
    optax.clip_by_global_norm(1.0),
    optax.adam(learning_rate=1e-3),
)
```

### เมื่อไหร่ควรใช้ JAX กับ PyTorch

| ปัจจัย | JAX | PyTorch |
|--------|-----|---------|
| การรองรับ TPU | ระดับแรก (Google สร้างทั้งสองอย่าง) | ดูแลโดยชุมชน (torch_xla) |
| การรองรับ GPU | ดี (CUDA ผ่าน XLA) | ดีที่สุดในกลุ่ม (CUDA โดยตรง) |
| การ debug | ยาก (tracing + compilation) | ง่าย (eager, ทีละบรรทัด) |
| ระบบนิเวศ | เน้นงานวิจัย (Flax, Equinox) | ใหญ่มาก (HuggingFace, torchvision ฯลฯ) |
| การจ้างงาน | เฉพาะกลุ่ม (Google/DeepMind/Anthropic) | ทั่วไป (ทุกที่) |
| การเทรนขนาดใหญ่ | เหนือกว่า (XLA, pmap, mesh) | ดี (FSDP, DeepSpeed) |
| ความเร็วในการทำต้นแบบ | ช้ากว่า (ภาระจาก functional) | เร็วกว่า (แก้ไขแล้วรันได้เลย) |
| Production inference | TensorFlow Serving, Vertex AI | TorchServe, Triton, ONNX |
| ใครใช้ | DeepMind (Gemini), Anthropic (Claude) | Meta (Llama), OpenAI (GPT), Stability AI |

คำตอบตรงไปตรงมาคือ ใช้ PyTorch ไว้ก่อน จนกว่าคุณจะมีเหตุผลเฉพาะให้ใช้ JAX เหตุผลเหล่านั้นได้แก่ การเข้าถึง TPU, ความจำเป็นต้องได้ gradient รายตัวอย่าง, การเทรนข้ามหลายอุปกรณ์ในขนาดมหาศาล หรือการทำงานที่ Google/DeepMind/Anthropic

### เลขสุ่มใน JAX

JAX ไม่มี state ของเลขสุ่มแบบ global ทุก operation ที่เกี่ยวกับการสุ่มต้องใช้ PRNG key ที่ระบุชัดเจน:

```python
key = jax.random.PRNGKey(42)
key1, key2 = jax.random.split(key)
w = jax.random.normal(key1, shape=(784, 256))
```

ช่วงแรกอาจรู้สึกยุ่งยาก แต่มันรับประกันว่าผลลัพธ์จะทำซ้ำได้ข้ามอุปกรณ์และการคอมไพล์ ซึ่งเป็นคุณสมบัติที่ `torch.manual_seed` ของ PyTorch ไม่สามารถรับประกันได้ในการตั้งค่า multi-GPU

```figure
batchnorm-effect
```
## สร้างมัน (Build It)

### ขั้นที่ 1: การเตรียมตัวและข้อมูล

เราจะเทรน MLP แบบ 3 ชั้นบน MNIST ด้วย JAX และ Optax โดยมี 784 input, hidden layer สองชั้นขนาด 256 และ 128 neuron, และ 10 output class

```python
import jax
import jax.numpy as jnp
from jax import random
import optax

def get_mnist_data():
    from sklearn.datasets import fetch_openml
    mnist = fetch_openml('mnist_784', version=1, as_frame=False, parser='auto')
    X = mnist.data.astype('float32') / 255.0
    y = mnist.target.astype('int')
    X_train, X_test = X[:60000], X[60000:]
    y_train, y_test = y[:60000], y[60000:]
    return X_train, y_train, X_test, y_test
```

### ขั้นที่ 2: กำหนดค่าเริ่มต้นของพารามิเตอร์

ไม่มี class มีแค่ฟังก์ชันที่คืนค่าเป็น pytree:

```python
def init_params(key):
    k1, k2, k3 = random.split(key, 3)
    scale1 = jnp.sqrt(2.0 / 784)
    scale2 = jnp.sqrt(2.0 / 256)
    scale3 = jnp.sqrt(2.0 / 128)
    params = {
        'layer1': {
            'w': scale1 * random.normal(k1, (784, 256)),
            'b': jnp.zeros(256),
        },
        'layer2': {
            'w': scale2 * random.normal(k2, (256, 128)),
            'b': jnp.zeros(128),
        },
        'layer3': {
            'w': scale3 * random.normal(k3, (128, 10)),
            'b': jnp.zeros(10),
        },
    }
    return params
```

ใช้ He-initialization เขียนด้วยมือ แยก PRNG key สามตัวจาก seed เดียว น้ำหนักทุกตัวเป็น array ที่เปลี่ยนแปลงไม่ได้ ซ้อนกันอยู่ใน dict

### ขั้นที่ 3: Forward Pass

```python
def forward(params, x):
    x = jnp.dot(x, params['layer1']['w']) + params['layer1']['b']
    x = jax.nn.relu(x)
    x = jnp.dot(x, params['layer2']['w']) + params['layer2']['b']
    x = jax.nn.relu(x)
    x = jnp.dot(x, params['layer3']['w']) + params['layer3']['b']
    return x

def loss_fn(params, x, y):
    logits = forward(params, x)
    one_hot = jax.nn.one_hot(y, 10)
    return -jnp.mean(jnp.sum(jax.nn.log_softmax(logits) * one_hot, axis=-1))
```

เป็นฟังก์ชันแบบ pure รับ params เข้ามาและคืน prediction ออกไป ไม่มี `self` และไม่มี state ที่เก็บไว้ `loss_fn` คำนวณ cross-entropy จากพื้นฐาน ได้แก่ softmax, log และค่าเฉลี่ยลบ

### ขั้นที่ 4: Training Step ที่ผ่าน JIT Compile แล้ว

```python
@jax.jit
def train_step(params, opt_state, x, y):
    loss, grads = jax.value_and_grad(loss_fn)(params, x, y)
    updates, opt_state = optimizer.update(grads, opt_state, params)
    params = optax.apply_updates(params, updates)
    return params, opt_state, loss

@jax.jit
def accuracy(params, x, y):
    logits = forward(params, x)
    preds = jnp.argmax(logits, axis=-1)
    return jnp.mean(preds == y)
```

`jax.value_and_grad` คืนทั้งค่า loss และ gradient ในการเรียกครั้งเดียว ตัวตกแต่ง `@jax.jit` compile ทั้งสองฟังก์ชันเป็น XLA หลังจากการเรียกครั้งแรก แต่ละ training step จะรันโดยไม่เรียก Python อีก

### ขั้นที่ 5: Training Loop

```python
optimizer = optax.adam(learning_rate=1e-3)

X_train, y_train, X_test, y_test = get_mnist_data()
X_train, X_test = jnp.array(X_train), jnp.array(X_test)
y_train, y_test = jnp.array(y_train), jnp.array(y_test)

key = random.PRNGKey(0)
params = init_params(key)
opt_state = optimizer.init(params)

batch_size = 128
n_epochs = 10

for epoch in range(n_epochs):
    key, subkey = random.split(key)
    perm = random.permutation(subkey, len(X_train))
    X_shuffled = X_train[perm]
    y_shuffled = y_train[perm]

    epoch_loss = 0.0
    n_batches = len(X_train) // batch_size
    for i in range(n_batches):
        start = i * batch_size
        xb = X_shuffled[start:start + batch_size]
        yb = y_shuffled[start:start + batch_size]
        params, opt_state, loss = train_step(params, opt_state, xb, yb)
        epoch_loss += loss

    train_acc = accuracy(params, X_train[:5000], y_train[:5000])
    test_acc = accuracy(params, X_test, y_test)
    print(f"Epoch {epoch + 1:2d} | Loss: {epoch_loss / n_batches:.4f} | "
          f"Train Acc: {train_acc:.4f} | Test Acc: {test_acc:.4f}")
```

เทรน 10 epoch ได้ test accuracy ประมาณ 97% epoch แรกช้าเพราะต้องทำ JIT compilation ส่วน epoch ที่ 2 ถึง 10 เร็วมาก

ลองสังเกตว่าไม่มีอะไรที่ต้องเขียนเพิ่มเอง ไม่มี `.zero_grad()` ไม่มี `.backward()` และไม่มี `.step()` การอัปเดตทั้งหมดคือการเรียกฟังก์ชันที่ประกอบกันเพียงครั้งเดียว gradient ถูกคำนวณ ถูกแปลงด้วย Adam และนำไปใช้กับ parameter ทั้งหมดอยู่ภายใน `train_step`

## ใช้งานมัน (Use It)

### Flax: มาตรฐานของ Google

Flax เป็นไลบรารี neural network สำหรับ JAX ที่ใช้กันมากที่สุด มันนำ `nn.Module` กลับมา แต่จัดการ state อย่างชัดเจน:

```python
import flax.linen as nn

class MLP(nn.Module):
    @nn.compact
    def __call__(self, x):
        x = nn.Dense(256)(x)
        x = nn.relu(x)
        x = nn.Dense(128)(x)
        x = nn.relu(x)
        x = nn.Dense(10)(x)
        return x

model = MLP()
params = model.init(jax.random.PRNGKey(0), jnp.ones((1, 784)))
logits = model.apply(params, x_batch)
```

โครงสร้างเหมือนกับ PyTorch แต่ `params` แยกออกจากโมเดล `model.init()` สร้าง params ส่วน `model.apply(params, x)` รัน forward pass ตัว object ของโมเดลไม่มี state

### Equinox: ทางเลือกแบบ Pythonic

Equinox (โดย Patrick Kidger) แทนโมเดลเป็น pytree:

```python
import equinox as eqx

model = eqx.nn.MLP(
    in_size=784, out_size=10, width_size=256, depth=2,
    activation=jax.nn.relu, key=jax.random.PRNGKey(0)
)
logits = model(x)
```

ตัวโมเดลเองคือ pytree ไม่ต้องใช้ `.apply()` Parameter ก็คือ leaf ของโมเดล แนวคิดนี้ใกล้เคียงกับวิธีคิดของ JAX มากกว่า

### Optax: Optimizer ที่ประกอบกันได้

Optax แยก gradient transformation ออกจากการอัปเดต:

```python
schedule = optax.warmup_cosine_decay_schedule(
    init_value=0.0, peak_value=1e-3,
    warmup_steps=1000, decay_steps=50000
)

optimizer = optax.chain(
    optax.clip_by_global_norm(1.0),
    optax.adamw(learning_rate=schedule, weight_decay=0.01),
)
```

gradient clipping, learning rate warmup และ weight decay ถูกประกอบเป็น chain ของ transform แต่ละ transform รับ gradient, ปรับค่า แล้วส่งต่อให้ตัวถัดไป ไม่มี optimizer class ก้อนเดียวที่ใหญ่

## ส่งมอบมัน (Ship It)

**การติดตั้ง:**

```bash
pip install jax jaxlib optax flax
```

สำหรับการรองรับ GPU:

```bash
pip install jax[cuda12]
```

สำหรับ TPU (Google Cloud):

```bash
pip install jax[tpu] -f https://storage.googleapis.com/jax-releases/libtpu_releases.html
```

**ข้อควรระวังเรื่องประสิทธิภาพ:**

- การเรียก JIT ครั้งแรกจะช้า (เพราะต้อง compile) ควร warm up ก่อนทำ benchmark
- หลีกเลี่ยงการใช้ Python loop กับ JAX array ภายใน JIT ให้ใช้ `jax.lax.scan` หรือ `jax.lax.fori_loop` แทน
- `jax.debug.print()` ใช้งานได้ภายใน JIT ส่วน `print()` ปกติใช้ไม่ได้
- ทำ profile ด้วย `jax.profiler` หรือ TensorBoard เพราะการ compile ของ XLA อาจซ่อนคอขวดไว้
- JAX จะจอง GPU memory ไว้ล่วงหน้า 75% เป็นค่าเริ่มต้น ตั้งค่า `XLA_PYTHON_CLIENT_PREALLOCATE=false` เพื่อปิดการทำงานนี้

**การ checkpoint:**

```python
import orbax.checkpoint as ocp
checkpointer = ocp.PyTreeCheckpointer()
checkpointer.save('/tmp/model', params)
restored = checkpointer.restore('/tmp/model')
```

**บทเรียนนี้จะได้:**
- `outputs/prompt-jax-optimizer.md` -- prompt สำหรับเลือกการตั้งค่า optimizer ของ JAX ที่เหมาะสม
- `outputs/skill-jax-patterns.md` -- skill ที่ครอบคลุมรูปแบบการเขียนแบบ functional ใน JAX

## แบบฝึกหัด (Exercises)

1. เพิ่ม dropout ให้กับ MLP ใน JAX dropout ต้องใช้ PRNG key ให้ส่ง key ผ่าน forward pass และแยก key สำหรับ dropout layer แต่ละชั้น จากนั้นเปรียบเทียบ test accuracy ระหว่างมีและไม่มี dropout

2. ใช้ `jax.vmap` คำนวณ gradient รายตัวอย่างสำหรับ batch ของรูป MNIST 32 รูป คำนวณ gradient norm ของแต่ละตัวอย่าง ตัวอย่างไหนมี gradient ใหญ่ที่สุด และเพราะเหตุใด

3. แทนที่ฟังก์ชัน forward แบบ manual ด้วย `mlp_forward(params, x)` ทั่วไปที่ใช้ได้กับจำนวนชั้นเท่าใดก็ได้ ใช้ `jax.tree.leaves` เพื่อหาความลึกของโมเดลโดยอัตโนมัติ

4. ทำ benchmark ของ training step ทั้งแบบมีและไม่มี `@jax.jit` จับเวลา 100 step ของแต่ละแบบ ความเร็วที่เพิ่มขึ้นบนฮาร์ดแวร์ของคุณเป็นเท่าไร และ overhead ของการ compile ในการเรียกครั้งแรกเป็นเท่าไร

5. เขียน gradient clipping โดยประกอบ `optax.chain(optax.clip_by_global_norm(1.0), optax.adam(1e-3))` เทรนทั้งแบบมีและไม่มี clipping พล็อต gradient norm ระหว่างการเทรนเพื่อดูผลลัพธ์

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| XLA | "The thing that makes JAX fast" | Accelerated Linear Algebra -- a compiler that fuses operations and generates optimized GPU/TPU kernels from a computation graph |
| JIT | "Just-in-time compilation" | JAX traces the function on first call, compiles to XLA, then runs the compiled version on subsequent calls |
| Pure function | "No side effects" | A function where the output depends only on inputs -- no global state, no mutation, no randomness without explicit keys |
| vmap | "Auto-batching" | Transforms a function that processes one example into one that processes a batch, without rewriting |
| pmap | "Auto-parallelism" | Replicates a function across multiple devices and splits the input batch |
| Pytree | "Nested dict of arrays" | Any nested structure of lists, tuples, dicts, and arrays that JAX can traverse and transform |
| Tracing | "Recording the computation" | JAX executes the function with abstract values to build a computation graph, without computing real results |
| Functional autodiff | "grad of a function" | Computing derivatives by transforming functions, not by attaching gradient storage to tensors |
| Optax | "JAX's optimizer library" | A composable library of gradient transformations -- Adam, SGD, clipping, scheduling -- that chain together |
| Flax | "JAX's nn.Module" | Google's neural network library for JAX, adding layer abstractions while keeping state explicit |

## อ่านเพิ่มเติม (Further Reading)

- เอกสาร JAX: https://jax.readthedocs.io/ -- เอกสารทางการ พร้อมบทแนะนำดีๆ เกี่ยวกับ grad, jit และ vmap
- "JAX: composable transformations of Python+NumPy programs" (Bradbury et al., 2018) -- บทความต้นฉบับที่อธิบายปรัชญาการออกแบบ
- เอกสาร Flax: https://flax.readthedocs.io/ -- ไลบรารี neural network ของ Google สำหรับ JAX
- Patrick Kidger, "Equinox: neural networks in JAX via callable PyTrees and filtered transformations" (2021) -- ทางเลือกแบบ Pythonic เมื่อเทียบกับ Flax
- DeepMind, "Optax: composable gradient transformation and optimisation" -- ไลบรารี optimizer มาตรฐาน
- "You Don't Know JAX" (Colin Raffel, 2020) -- คู่มือปฏิบัติเกี่ยวกับข้อควรระวังและรูปแบบการใช้งานใน JAX จากหนึ่งในผู้เขียน T5
