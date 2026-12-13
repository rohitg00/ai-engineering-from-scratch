# กระบวนการสุ่ม (Stochastic Processes)

> ความสุ่มที่มีโครงสร้าง คณิตศาสตร์เบื้องหลัง random walk, Markov chain และ diffusion model

**Type:** Learn
**Language:** Python
**Prerequisites:** Phase 1, Lessons 06-07 (probability, Bayes)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- จำลอง random walk ในหนึ่งมิติและสองมิติ และตรวจสอบว่าการกระจัดปรับขนาดตาม $\sqrt{n}$
- สร้างตัวจำลอง Markov chain และคำนวณ stationary distribution ด้วย eigendecomposition
- เขียน Metropolis-Hastings MCMC และ Langevin dynamics เพื่อสุ่มตัวอย่างจาก target distribution
- เชื่อมโยง forward diffusion process กับ Brownian motion และอธิบายว่า reverse process สร้างข้อมูลขึ้นมาได้อย่างไร

## ปัญหา (The Problem)

ระบบ AI จำนวนมากเกี่ยวข้องกับความสุ่มที่เปลี่ยนแปลงไปตามเวลา ไม่ใช่ความสุ่มแบบคงที่ แต่เป็นความสุ่มเชิงลำดับที่แต่ละขั้นขึ้นอยู่กับสิ่งที่เกิดขึ้นก่อนหน้า

Language model สร้าง token ทีละตัว แต่ละ token ขึ้นอยู่กับ context ก่อนหน้า โมเดลให้ผลลัพธ์เป็น probability distribution สุ่มตัวอย่างจากการแจกแจงนั้น แล้วไปต่อ นี่คือ stochastic process

Diffusion model เติม noise ลงในภาพทีละขั้นจนกลายเป็นสัญญาณรบกวนล้วน จากนั้นย้อนกระบวนการโดยลด noise ทีละขั้นจนภาพใหม่ปรากฏขึ้น forward process คือ Markov chain ส่วน reverse process คือ Markov chain ที่เรียนรู้มาและวิ่งย้อนกลับ

Reinforcement learning agent ทำการกระทำในสภาพแวดล้อม การกระทำแต่ละครั้งนำไปสู่ state ใหม่ด้วยความน่าจะเป็นบางค่า agent ทำตาม random policy ในโลกที่สุ่ม ทั้งหมดนี้คือ Markov decision process

MCMC sampling ซึ่งเป็นแกนหลักของ Bayesian inference สร้าง Markov chain ที่มี stationary distribution เป็นposterior ที่คุณต้องการสุ่มตัวอย่าง

ทั้งหมดนี้ต่อยอดจากแนวคิดพื้นฐานสี่ข้อ:
1. Random walk -- กระบวนการสุ่มที่ง่ายที่สุด
2. Markov chain -- ความสุ่มเชิงโครงสร้างที่มี transition matrix
3. Langevin dynamics -- gradient descent ที่มี noise
4. Metropolis-Hastings -- การสุ่มตัวอย่างจาก distribution ใดก็ได้
## แนวคิด (The Concept)

### การเดินสุ่ม

เริ่มที่ตำแหน่ง 0 ในแต่ละก้าว ให้โยนเหรียญที่เที่ยงตรง หัว: เคลื่อนไปทางขวา (+1) ก้อย: เคลื่อนไปทางซ้าย (-1)

หลังจาก $n$ ก้าว ตำแหน่งของคุณคือผลรวมของ $n$ ค่าสุ่ม $\pm 1$ ตำแหน่งที่คาดหวังคือ 0 (การเดินนี้ไม่มีความเอนเอียง) แต่ระยะห่างจากจุดเริ่มต้นที่คาดหวังจะเพิ่มขึ้นตาม $\sqrt{n}$

สิ่งนี้ขัดกับสามัญสำนึก การเดินนี้เป็นธรรม ไม่มีการเลื่อนไปทางใดทางหนึ่ง แต่เมื่อเวลาผ่านไป มันจะเคลื่อนห่างจากจุดเริ่มต้นมากขึ้นเรื่อยๆ ส่วนเบี่ยงเบนมาตรฐานหลังจาก $n$ ก้าวคือ $\sqrt{n}$

```
Step 0:  Position = 0
Step 1:  Position = +1 or -1
Step 2:  Position = +2, 0, or -2
...
Step 100: Expected distance from origin ~ 10 (sqrt(100))
Step 10000: Expected distance from origin ~ 100 (sqrt(10000))
```

**ในสองมิติ** การเดินจะเคลื่อนขึ้น ลง ซ้าย หรือขวาด้วยความน่าจะเป็นที่เท่ากัน การปรับขนาดแบบ $\sqrt{n}$ ใช้กับระยะห่างจากจุดกำเนิดแบบเดียวกัน เส้นทางที่ได้มีลักษณะคล้ายแฟรกทัล

**ทำไมถึงเป็น $\sqrt{n}$** ในแต่ละก้าวเป็น +1 หรือ -1 ด้วยความน่าจะเป็นที่เท่ากัน หลังจาก $n$ ก้าว ตำแหน่ง $S_n = X_1 + X_2 + \cdots + X_n$ เมื่อแต่ละ $X_i$ คือ $\pm 1$ ความแปรปรวนของแต่ละก้าวเท่ากับ 1 และแต่ละก้าวเป็นอิสระต่อกัน ดังนั้น $\mathop{\mathrm{Var}}(S_n) = n$ ส่วนเบี่ยงเบนมาตรฐาน = $\sqrt{n}$ ตามทฤษฎีบทขีดจำกัดกลาง $S_n / \sqrt{n}$ จะลู่เข้าสู่การแจกแจงปกติมาตรฐาน

การปรับขนาดแบบ $\sqrt{n}$ นี้พบได้ทุกที่ใน ML noise ของ SGD ปรับขนาดตาม 1/sqrt(batch_size) มิติของ embedding ปรับขนาดตาม $\sqrt{d}$ รากที่สองคือลายเซ็นเฉพาะของการบวกค่าสุ่มที่เป็นอิสระต่อกัน

**ความเชื่อมโยงกับการเคลื่อนที่แบบบราวน์** ลองพิจารณาการเดินสุ่มที่มีขนาดก้าว $1/\sqrt{n}$ และ $n$ ก้าวต่อหนึ่งหน่วยเวลา เมื่อ $n$ เข้าใกล้อนันต์ การเดินจะลู่เข้าสู่การเคลื่อนที่แบบบราวน์ $B(t)$ ซึ่งเป็นกระบวนการในเวลาต่อเนื่องที่ $B(t)$ มีการแจกแจงปกติ โดยมีค่าเฉลี่ย 0 และความแปรปรวน $t$

การเคลื่อนที่แบบบราวน์คือรากฐานทางคณิตศาสตร์ของ diffusion มันใช้จำลองการสั่นแบบสุ่มของอนุภาคในของไหล ความผันผวนของราคาหุ้น และที่สำคัญที่สุดคือกระบวนการ noise ในโมเดล diffusion

**Gambler's ruin** ผู้เดินสุ่มที่เริ่มต้นที่ตำแหน่ง $k$ โดยมีขอบดูดซับที่ 0 และ $N$ ความน่าจะเป็นที่จะไปถึง $N$ ก่อนถึง 0 คือเท่าไร สำหรับการเดินที่เป็นธรรม: $P(\text{reach } N) = k/N$ ผลลัพธ์นี้เรียบง่ายและสวยงามอย่างน่าประหลาดใจ มันเชื่อมโยงกับทฤษฎีของ martingale การเดินสุ่มที่เป็นธรรมคือ martingale (ค่าที่คาดหวังในอนาคต = ค่าปัจจุบัน)

### โซ่มาร์คอฟ

โซ่มาร์คอฟคือระบบที่เปลี่ยนระหว่างสถานะตามความน่าจะเป็นที่คงที่ คุณสมบัติสำคัญคือ สถานะถัดไปขึ้นอยู่กับสถานะปัจจุบันเท่านั้น ไม่ขึ้นกับประวัติ

```math
P(X_{t+1} = j \mid X_t = i, X_{t-1} = \ldots) = P(X_{t+1} = j \mid X_t = i)
```

นี่คือคุณสมบัติของมาร์คอฟ หมายความว่าคุณสามารถอธิบายพลวัตทั้งหมดด้วยเมทริกซ์การเปลี่ยนสถานะ $P$:

```math
P[i][j] = \text{probability of going from state } i \text{ to state } j
```

แต่ละแถวของ $P$ รวมกันได้ 1 (เพราะต้องไปที่ใดที่หนึ่ง)

**ตัวอย่าง -- สภาพอากาศ:**

```
States: Sunny (0), Rainy (1), Cloudy (2)

P = [[0.7, 0.1, 0.2],    (if sunny: 70% sunny, 10% rainy, 20% cloudy)
     [0.3, 0.4, 0.3],    (if rainy: 30% sunny, 40% rainy, 30% cloudy)
     [0.4, 0.2, 0.4]]    (if cloudy: 40% sunny, 20% rainy, 40% cloudy)
```

เริ่มจากสถานะใดก็ได้ หลังจากการเปลี่ยนสถานะหลายครั้ง การแจกแจงของสถานะจะลู่เข้าสู่การแจกแจงคงที่ $\pi$ โดยที่ $\pi P = \pi$ นี่คือ left eigenvector ของ $P$ ที่มี eigenvalue เท่ากับ 1

สำหรับโซ่สภาพอากาศนี้ การแจกแจงคงที่คือ [0.55, 0.18, 0.27] -- ในระยะยาว มีแดดอยู่ 55% ของเวลา ไม่ว่าจะเริ่มจากสถานะใด

```mermaid
graph LR
    S["Sunny"] -->|0.7| S
    S -->|0.1| R["Rainy"]
    S -->|0.2| C["Cloudy"]
    R -->|0.3| S
    R -->|0.4| R
    R -->|0.3| C
    C -->|0.4| S
    C -->|0.2| R
    C -->|0.4| C
```

**การคำนวณการแจกแจงคงที่** มีสองวิธี:

1. **Power method**: คูณการแจกแจงเริ่มต้นใดก็ได้ด้วย $P$ ซ้ำๆ เมื่อทำซ้ำเพียงพอ ค่าจะลู่เข้า
2. **Eigenvalue method**: หา left eigenvector ของ $P$ ที่มี eigenvalue เท่ากับ 1 ซึ่งก็คือ eigenvector ของ $P^T$ ที่มี eigenvalue เท่ากับ 1

ทั้งสองวิธีต้องให้โซ่สอดคล้องกับเงื่อนไขการลู่เข้า

**เงื่อนไขการลู่เข้า** โซ่มาร์คอฟจะลู่เข้าสู่การแจกแจงคงที่เพียงหนึ่งเดียว หากโซ่นั้นเป็น:
- **Irreducible**: ทุกสถานะสามารถเข้าถึงได้จากทุกสถานะอื่น
- **Aperiodic**: โซ่ไม่วนซ้ำตามคาบที่คงที่

โซ่ส่วนใหญ่ที่คุณพบใน ML เป็นไปตามเงื่อนไขทั้งสองข้อ

**สถานะดูดซับ** สถานะหนึ่งจะเป็นสถานะดูดซับหากเมื่อเข้าไปแล้วจะไม่มีทางออก ($P[i][i] = 1$) โซ่มาร์คอฟแบบดูดซับใช้จำลองกระบวนการที่มีสถานะสิ้นสุด เช่น เกมที่จบลง ลูกค้าที่เลิกใช้บริการ หรือลำดับ token ที่ไปถึง end-of-text token

**Mixing time** ต้องใช้กี่ก้าวโซ่ถึงจะ "ใกล้เคียง" กับการแจกแจงคงที่ ในเชิงรูปนัย คือจำนวนก้าวที่ระยะห่างของ total variation จากสภาวะคงที่ลดลงต่ำกว่าค่าเกณฑ์ที่กำหนด Mixing เร็ว = ต้องใช้ก้าวน้อย สำหรับโซ่ที่ reversible spectral gap ของ $P$ (1 ลบด้วยค่าขนาดของ eigenvalue ที่มากที่สุดซึ่งไม่ใช่ eigenvalue 1) เป็นตัวควบคุม mixing time ยิ่ง gap มาก mixing ยิ่งเร็ว

### ความเชื่อมโยงกับโมเดลภาษา

การสร้าง token ในโมเดลภาษาเป็นกระบวนการมาร์คอฟโดยประมาณ เมื่อกำหนด context ปัจจุบัน โมเดลจะ output การแจกแจงของ token ถัดไป temperature ควบคุมความคมของการแจกแจง:

```math
P(\text{token}_i) = \frac{\exp(\text{logit}_i / \text{temperature})}{\sum_j \exp(\text{logit}_j / \text{temperature})}
```

- Temperature = 1.0: การแจกแจงมาตรฐาน
- Temperature < 1.0: คมชัดขึ้น (กำหนดได้แน่นอนมากขึ้น)
- Temperature > 1.0: แบนราบลง (สุ่มมากขึ้น)
- Temperature $\to 0$: argmax (แบบ greedy)

Top-k sampling จะตัดให้เหลือเฉพาะ $k$ token ที่มีความน่าจะเป็นสูงที่สุด ส่วน Top-p (nucleus) sampling จะตัดให้เหลือชุด token ที่เล็กที่สุดซึ่งความน่าจะเป็นสะสมเกิน $p$ ทั้งสองวิธีนี้ปรับความน่าจะเป็นการเปลี่ยนสถานะของมาร์คอฟ

### การเคลื่อนที่แบบบราวน์

ลิมิตในเวลาต่อเนื่องของการเดินสุ่ม ตำแหน่ง $B(t)$ มีคุณสมบัติสามข้อ:
1. $B(0) = 0$
2. $B(t) - B(s)$ มีการแจกแจงปกติ โดยมีค่าเฉลี่ย 0 และความแปรปรวน $t - s$ (สำหรับ $t > s$)
3. ส่วนเพิ่มในช่วงที่ไม่ทับซ้อนกันเป็นอิสระต่อกัน

การเคลื่อนที่แบบบราวน์เป็นฟังก์ชันต่อเนื่องแต่ไม่สามารถหาอนุพันธ์ได้ที่ทุกจุด มันสั่นในทุกระดับ เส้นทางมี fractal dimension เท่ากับ 2 บนระนาบ

ในการจำลองแบบไม่ต่อเนื่อง คุณสามารถประมาณการเคลื่อนที่แบบบราวน์ได้โดย:

```math
B(t + dt) = B(t) + \sqrt{dt} \, z, \quad \text{where } z \sim \mathcal{N}(0, 1)
```

การปรับขนาดแบบ $\sqrt{dt}$ มีความสำคัญ มันมาจากทฤษฎีบทขีดจำกัดกลางที่ประยุกต์ใช้กับการเดินสุ่ม

### พลวัตแบบ Langevin

Gradient descent หาค่าต่ำสุดของฟังก์ชัน ส่วน Langevin dynamics หาการแจกแจงความน่าจะเป็นที่แปรผันตาม $\exp(-U(x)/T)$ โดยที่ $U$ คือฟังก์ชันพลังงาน และ $T$ คืออุณหภูมิ

```math
x_{t+1} = x_t - dt \, \nabla U(x_t) + \sqrt{2 T \, dt} \, z_t
```

มีแรงสองแรงกระทำต่ออนุภาค:
1. **Gradient force** ($-dt \cdot \nabla U$): ดันไปทางพลังงานต่ำ (เหมือน gradient descent)
2. **Random force** ($\sqrt{2T dt} \cdot z$): ดันไปในทิศทางสุ่ม (เพื่อสำรวจ)

ที่อุณหภูมิ $T = 0$ นี่คือ gradient descent ล้วนๆ ที่อุณหภูมิสูง มันเกือบจะเป็นการเดินสุ่ม ที่อุณหภูมิที่เหมาะสม อนุภาคจะสำรวจภูมิทัศน์พลังงานและใช้เวลาในบริเวณพลังงานต่ำมากขึ้น

**ความเชื่อมโยงกับโมเดล diffusion** กระบวนการ forward ของโมเดล diffusion คือ:

```math
x_t = \sqrt{\alpha_t} \, x_{t-1} + \sqrt{1 - \alpha_t} \cdot \text{noise}
```

นี่คือโซ่มาร์คอฟที่ค่อยๆ ผสมข้อมูลเข้ากับ noise เมื่อผ่านจำนวนก้าวเพียงพอ $x_T$ จะเป็น Gaussian noise ล้วนๆ

กระบวนการ reverse -- การไปจาก noise กลับเป็นข้อมูล -- ก็เป็นโซ่มาร์คอฟเช่นกัน แต่ความน่าจะเป็นการเปลี่ยนสถานะของมันถูกเรียนรู้โดย neural network เครือข่ายเรียนรู้ที่จะทำนาย noise ที่ถูกเติมเข้าไปในแต่ละก้าว แล้วจึงลบมันออก

```mermaid
graph LR
    subgraph "Forward Process (add noise)"
        X0["x_0 (data)"] -->|"+ noise"| X1["x_1"]
        X1 -->|"+ noise"| X2["x_2"]
        X2 -->|"..."| XT["x_T (pure noise)"]
    end
    subgraph "Reverse Process (denoise)"
        XT2["x_T (noise)"] -->|"neural net"| XR2["x_{T-1}"]
        XR2 -->|"neural net"| XR1["x_{T-2}"]
        XR1 -->|"..."| XR0["x_0 (generated data)"]
    end
```

### MCMC: การสุ่มตัวอย่างมอนติคาร์โลด้วยโซ่มาร์คอฟ

บางครั้งคุณต้องสุ่มตัวอย่างจากการแจกแจง $p(x)$ ที่คุณคำนวณค่าได้ (จนถึงค่าคงที่) แต่สุ่มตัวอย่างจากมันโดยตรงไม่ได้ posterior แบบ Bayesian เป็นตัวอย่างคลาสสิก -- คุณรู้ผลคูณของ likelihood กับ prior แต่ค่าคงที่ normalizing นั้นคำนวณไม่ได้ในทางปฏิบัติ

**Metropolis-Hastings** สร้างโซ่มาร์คอฟที่มีการแจกแจงคงที่คือ $p(x)$:

1. เริ่มที่ตำแหน่ง $x$
2. เสนอตำแหน่งใหม่ $x'$ จาก proposal distribution $Q(x' \mid x)$
3. คำนวณ acceptance ratio: $a = p(x') Q(x \mid x') / (p(x) Q(x' \mid x))$
4. ยอมรับ $x'$ ด้วยความน่าจะเป็น $\min(1, a)$ มิฉะนั้นให้คงอยู่ที่ $x$
5. ทำซ้ำ

หาก $Q$ เป็นแบบสมมาตร (เช่น $Q(x' \mid x) = Q(x \mid x') = \mathcal{N}(x, \sigma^2){}$) ratio จะลดรูปเหลือ $a = p(x') / p(x)$ คุณต้องการแค่อัตราส่วนของความน่าจะเป็น ค่าคงที่ normalizing จะหักล้างกันไป

โซ่นี้รับประกันว่าจะลู่เข้าสู่ $p(x)$ ภายใต้เงื่อนไขที่ไม่เข้มงวด แต่การลู่เข้าอาจช้าได้หาก proposal เล็กเกินไป (กลายเป็นการเดินสุ่ม) หรือใหญ่เกินไป (การปฏิเสธสูง) การปรับ proposal คือศิลปะของ MCMC

**ทำไมวิธีนี้ถึงใช้ได้** acceptance ratio ทำให้เกิด detailed balance: ความน่าจะเป็นที่จะอยู่ที่ $x$ แล้วเคลื่อนไปยัง $x'$ เท่ากับความน่าจะเป็นที่จะอยู่ที่ $x'$ แล้วเคลื่อนไปยัง $x$ Detailed balance บอกเป็นนัยว่า $p(x)$ คือการแจกแจงคงที่ของโซ่ ดังนั้นเมื่อผ่านจำนวนก้าวเพียงพอ ตัวอย่างที่ได้จะมาจาก $p(x)$

**ข้อควรพิจารณาในทางปฏิบัติ:**
- **Burn-in**: ทิ้งตัวอย่าง $N$ ตัวแรก โซ่ต้องใช้เวลาในการไปถึงการแจกแจงคงที่จากจุดเริ่มต้น
- **Thinning**: เก็บตัวอย่างทุกตัวที่ $k$ เพื่อลด autocorrelation
- **Multiple chains**: รันหลายโซ่จากจุดเริ่มต้นที่ต่างกัน หากทั้งหมดลู่เข้าสู่การแจกแจงเดียวกัน ก็เป็นหลักฐานว่าการลู่เข้าเกิดขึ้นจริง
- **Acceptance rate**: สำหรับ Gaussian proposal ในมิติ $d$ อัตราการยอมรับที่เหมาะสมประมาณ 23% (Roberts & Rosenthal, 2001) ถ้าสูงเกินไป โซ่แทบไม่ขยับ ถ้าต่ำเกินไป โซ่จะปฏิเสธทุกอย่าง

### กระบวนการสุ่มใน AI

| กระบวนการ | การประยุกต์ใช้ใน AI |
|---------|---------------|
| Random walk | การสำรวจใน RL, embedding แบบ Node2Vec |
| Markov chain | การสร้างข้อความ, การสุ่มตัวอย่างแบบ MCMC |
| Brownian motion | โมเดล diffusion (กระบวนการ forward) |
| Langevin dynamics | generative model แบบ score-based, SGLD |
| Markov decision process | Reinforcement learning |
| Metropolis-Hastings | การอนุมานแบบ Bayesian, การสุ่มตัวอย่าง posterior |

```figure
random-walk-diffusion
```
## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ตัวจำลอง random walk

```python
import numpy as np

def random_walk_1d(n_steps, seed=None):
    rng = np.random.RandomState(seed)
    steps = rng.choice([-1, 1], size=n_steps)
    positions = np.concatenate([[0], np.cumsum(steps)])
    return positions


def random_walk_2d(n_steps, seed=None):
    rng = np.random.RandomState(seed)
    directions = rng.choice(4, size=n_steps)
    dx = np.zeros(n_steps)
    dy = np.zeros(n_steps)
    dx[directions == 0] = 1   # right
    dx[directions == 1] = -1  # left
    dy[directions == 2] = 1   # up
    dy[directions == 3] = -1  # down
    x = np.concatenate([[0], np.cumsum(dx)])
    y = np.concatenate([[0], np.cumsum(dy)])
    return x, y
```

random walk แบบ 1 มิติเก็บผลรวมสะสม แต่ละก้าวเป็น +1 หรือ -1 หลังจาก $n$ ก้าว ตำแหน่งคือผลรวมนั้น variance เพิ่มขึ้นเป็นเชิงเส้นตาม $n$ ดังนั้น standard deviation เพิ่มขึ้นตาม $\sqrt{n}$

### ขั้นที่ 2: Markov chain

```python
class MarkovChain:
    def __init__(self, transition_matrix, state_names=None):
        self.P = np.array(transition_matrix, dtype=float)
        self.n_states = len(self.P)
        self.state_names = state_names or [str(i) for i in range(self.n_states)]

    def step(self, current_state, rng=None):
        if rng is None:
            rng = np.random.RandomState()
        probs = self.P[current_state]
        return rng.choice(self.n_states, p=probs)

    def simulate(self, start_state, n_steps, seed=None):
        rng = np.random.RandomState(seed)
        states = [start_state]
        current = start_state
        for _ in range(n_steps):
            current = self.step(current, rng)
            states.append(current)
        return states

    def stationary_distribution(self):
        eigenvalues, eigenvectors = np.linalg.eig(self.P.T)
        idx = np.argmin(np.abs(eigenvalues - 1.0))
        stationary = np.real(eigenvectors[:, idx])
        stationary = stationary / stationary.sum()
        return np.abs(stationary)
```

stationary distribution คือ left eigenvector ของ $P$ ที่มี eigenvalue เท่ากับ 1 เราหามันได้โดยคำนวณ eigenvector ของ $P^T$ (การ transpose ทำให้ left eigenvector กลายเป็น right eigenvector)

### ขั้นที่ 3: Langevin dynamics

```python
def langevin_dynamics(grad_U, x0, dt, temperature, n_steps, seed=None):
    rng = np.random.RandomState(seed)
    x = np.array(x0, dtype=float)
    trajectory = [x.copy()]
    for _ in range(n_steps):
        noise = rng.randn(*x.shape)
        x = x - dt * grad_U(x) + np.sqrt(2 * temperature * dt) * noise
        trajectory.append(x.copy())
    return np.array(trajectory)
```

gradient ผลัก $x$ ไปหาพลังงานต่ำ ส่วน noise ป้องกันไม่ให้มันติดอยู่ ที่ equilibrium การกระจายของ sample จะแปรผันตาม $\exp(-U(x)/\text{temperature})$

### ขั้นที่ 4: Metropolis-Hastings

```python
def metropolis_hastings(target_log_prob, proposal_std, x0, n_samples, seed=None):
    rng = np.random.RandomState(seed)
    x = np.array(x0, dtype=float)
    samples = [x.copy()]
    accepted = 0
    for _ in range(n_samples - 1):
        x_proposed = x + rng.randn(*x.shape) * proposal_std
        log_ratio = target_log_prob(x_proposed) - target_log_prob(x)
        if np.log(rng.rand()) < log_ratio:
            x = x_proposed
            accepted += 1
        samples.append(x.copy())
    acceptance_rate = accepted / (n_samples - 1)
    return np.array(samples), acceptance_rate
```

อัลกอริทึมจะเสนอจุดใหม่ ตรวจว่ามีความน่าจะเป็นสูงกว่าหรือไม่ (หรือยอมรับด้วยความน่าจะเป็นที่แปรผันตามอัตราส่วน) แล้วทำซ้ำ acceptance rate ที่ดีควรอยู่ราว 23-50% เพื่อการ mixing ที่ดี

## ใช้งานจริง (Use It)

ในทางปฏิบัติ คุณจะใช้ไลบรารีที่มีอยู่แล้วสำหรับอัลกอริทึมเหล่านี้ แต่การเข้าใจกลไกนั้นสำคัญต่อการ debug และการ tune

```python
import numpy as np

rng = np.random.RandomState(42)
walk = np.cumsum(rng.choice([-1, 1], size=10000))
print(f"Final position: {walk[-1]}")
print(f"Expected distance: {np.sqrt(10000):.1f}")
print(f"Actual distance: {abs(walk[-1])}")
```

### numpy สำหรับ transition matrix

```python
import numpy as np

P = np.array([[0.7, 0.1, 0.2],
              [0.3, 0.4, 0.3],
              [0.4, 0.2, 0.4]])

distribution = np.array([1.0, 0.0, 0.0])
for _ in range(100):
    distribution = distribution @ P

print(f"Stationary distribution: {np.round(distribution, 4)}")
```

คูณ initial distribution ด้วย $P$ ซ้ำ ๆ เมื่อทำซ้ำมากพอ ผลจะลู่เข้าสู่ stationary distribution ไม่ว่าคุณจะเริ่มจากจุดใดก็ตาม นี่คือ power method สำหรับหา dominant left eigenvector

### การเชื่อมโยงกับเฟรมเวิร์กจริง

- **PyTorch diffusion:** `DDPMScheduler` ใน Hugging Face `diffusers` เขียน forward และ reverse Markov chain
- **NumPyro / PyMC:** ใช้ MCMC (NUTS sampler ซึ่งปรับปรุงจาก Metropolis-Hastings) สำหรับ Bayesian inference
- **Gymnasium (RL):** ฟังก์ชัน step ของ environment นิยาม Markov decision process

### การตรวจสอบการลู่เข้าของ Markov chain

```python
import numpy as np

P = np.array([[0.9, 0.1], [0.3, 0.7]])

eigenvalues = np.linalg.eigvals(P)
spectral_gap = 1 - sorted(np.abs(eigenvalues))[-2]
print(f"Eigenvalues: {eigenvalues}")
print(f"Spectral gap: {spectral_gap:.4f}")
print(f"Approximate mixing time: {1/spectral_gap:.1f} steps")
```

spectral gap บอกคุณว่า chain ลืมสถานะเริ่มต้นเร็วแค่ไหน gap 0.2 หมายความว่าราว 5 ก้าวก็ mix ได้ gap 0.01 หมายความว่าราว 100 ก้าว ตรวจสิ่งนี้เสมอก่อนรัน simulation ยาว ๆ เพราะ chain ที่ mix ช้าจะเสีย compute ไปเปล่า ๆ

## ส่งมอบผลงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์:
- `outputs/prompt-stochastic-process-advisor.md` -- prompt ที่ช่วยระบุว่า framework ของ stochastic process ใดเหมาะกับปัญหาที่กำหนด

## ความเชื่อมโยง (Connections)

| แนวคิด | ปรากฏที่ไหน |
|---------|------------------|
| Random walk | Node2Vec graph embeddings, การสำรวจใน RL |
| Markov chain | การ generate token ใน LLM, MCMC sampling |
| Brownian motion | forward diffusion process ใน DDPM, โมเดลที่ใช้ SDE |
| Langevin dynamics | score-based generative model, stochastic gradient Langevin dynamics (SGLD) |
| Stationary distribution | เป้าหมายการลู่เข้าของ MCMC, PageRank |
| Metropolis-Hastings | Bayesian posterior sampling, simulated annealing |
| Temperature | LLM sampling, Boltzmann exploration ใน RL, simulated annealing |
| Mixing time | ความเร็วในการลู่เข้าของ MCMC, การวิเคราะห์ spectral gap |
| Absorbing state | end-of-sequence token, terminal state ใน RL |
| Detailed balance | การรับประกันความถูกต้องของ MCMC sampler |

Diffusion model สมควรได้รับความสนใจเป็นพิเศษ DDPM (Ho et al., 2020) นิยาม forward Markov chain:

```math
q(x_t \mid x_{t-1}) = \mathcal{N}\left(x_t; \sqrt{1-\beta_t} \, x_{t-1}, \beta_t I\right)
```

โดยที่ $\beta_t$ คือ noise schedule หลังจาก $T$ ก้าว $x_T$ จะประมาณเท่ากับ $\mathcal{N}(0, I)$ reverse process ถูกพารามิเตอร์ด้วย neural network ที่ทำนาย noise:

```math
p_\theta(x_{t-1} \mid x_t) = \mathcal{N}\left(x_{t-1}; \mu_\theta(x_t, t), \sigma_t^2 I\right)
```

ทุกก้าวของการ generate คือหนึ่งก้าวของ Markov chain ที่เรียนรู้ได้ การเข้าใจ Markov chain จึงหมายถึงการเข้าใจว่า diffusion model สร้างข้อมูลได้อย่างไรและเพราะเหตุใด

SGLD (Stochastic Gradient Langevin Dynamics) รวม mini-batch gradient descent เข้ากับ Langevin noise แทนที่จะคำนวณ gradient เต็ม คุณใช้ค่าประมาณแบบ stochastic และเติม noise ที่ปรับเทียบแล้ว เมื่อ learning rate ลดลง SGLD จะเปลี่ยนจาก optimization ไปเป็น sampling -- คุณจะได้ตัวอย่างจาก Bayesian posterior โดยประมาณโดยไม่ต้องลงแรงเพิ่ม นี่เป็นหนึ่งในวิธีที่ง่ายที่สุดในการได้ uncertainty estimate จาก neural network

ข้อคิดหลักที่เชื่อมโยงทั้งหมดนี้: stochastic process ไม่ใช่แค่เครื่องมือทางทฤษฎี แต่เป็นกลไกเชิงคำนวณที่อยู่เบื้องหลังระบบ AI สมัยใหม่ เมื่อคุณปรับ temperature ของ LLM คุณกำลังปรับ Markov chain เมื่อคุณเทรน diffusion model คุณกำลังเรียนรู้ที่จะย้อนกระบวนการคล้าย Brownian motion เมื่อคุณรัน Bayesian inference คุณกำลังสร้าง chain ที่ลู่เข้าสู่ posterior

## แบบฝึกหัด (Exercises)

1. **จำลอง random walk 1000 ครั้ง ครั้งละ 10000 ก้าว** plot การกระจายของตำแหน่งสุดท้าย ตรวจว่ามันใกล้เคียง Gaussian ที่มี mean 0 และ standard deviation $\sqrt{10000} = 100$

2. **สร้างตัวสร้างข้อความด้วย Markov chain** เทรนบน corpus ขนาดเล็ก: สำหรับแต่ละคำ นับการเปลี่ยนไปยังคำถัดไป สร้าง transition matrix แล้ว generate ประโยคใหม่โดย sample จาก chain

3. **เขียน simulated annealing** ด้วย Metropolis-Hastings เริ่มที่ temperature สูง (ยอมรับเกือบทุกอย่าง) แล้วค่อย ๆ เย็นลง (ยอมรับเฉพาะการปรับปรุง) ใช้มันหาค่าต่ำสุดของฟังก์ชันที่มี local minimum จำนวนมาก

4. **เปรียบเทียบ Langevin dynamics ที่ temperature ต่างกัน** sample จาก double-well potential $U(x) = (x^2 - 1)^2$ ที่ temperature ต่ำ sample จะรวมกลุ่มอยู่ในหลุมเดียว ที่ temperature สูง sample จะกระจายไปทั้งสองหลุม หา critical temperature ที่ chain เริ่ม mix ระหว่างหลุม

5. **เขียน forward diffusion process** เริ่มจากสัญญาณ 1 มิติ (เช่น sine wave) เติม noise ทีละน้อยตลอด 100 ก้าวด้วย linear noise schedule แสดงว่าสัญญาณเสื่อมลงเป็น noise บริสุทธิ์อย่างไร จากนั้นเขียน denoiser แบบง่ายที่ย้อนกระบวนการ (แม้แต่แบบ naive ที่แค่ลบ noise ที่ประมาณได้)

### คำใบ้

**แบบฝึกหัดที่ 1.** เรียก `random_walk_1d(10000, seed=i)` สำหรับ seed 1000 ค่า แล้วเก็บตำแหน่งสุดท้ายของแต่ละค่า ตรวจว่า mean ใกล้ 0, standard deviation ใกล้ 100 และประมาณ 68% ของตำแหน่งสุดท้ายอยู่ระหว่าง -100 ถึง 100

**แบบฝึกหัดที่ 2.** นับแต่ละคู่คำ แล้วหารแต่ละแถวด้วยผลรวมของแถวนั้น เพื่อให้ทุกแถวรวมกันได้ 1 ส่ง matrix ให้ `MarkovChain(transition_matrix, state_names)` แล้วเรียก `simulate` ตรวจว่าทุกคู่คำในผลลัพธ์ก็ปรากฏอยู่ใน corpus ด้วย

**แบบฝึกหัดที่ 3.** ยอมรับจุดที่แย่กว่าด้วยความน่าจะเป็น $\exp(-\Delta / T)$ และคูณ $T$ ด้วยค่าเช่น 0.99 หลังแต่ละก้าว ทดสอบกับฟังก์ชันที่รู้ค่าต่ำสุด แล้วเทียบคำตอบกับ grid search ที่ละเอียด

**แบบฝึกหัดที่ 4.** gradient คือ $4x(x^2 - 1)$ ส่งค่านั้นให้ `langevin_dynamics(grad_U, x0, dt, temperature, n_steps)` กำแพงที่ $x = 0$ มีความสูง 1 ดังนั้นให้นับว่าเครื่องหมายของ $x$ เปลี่ยนกี่ครั้งสำหรับ temperature ตั้งแต่ 0.05 ถึง 1 แล้วมองหา temperature ที่จำนวนครั้งเริ่มเพิ่มขึ้นอย่างรวดเร็ว

**แบบฝึกหัดที่ 5.** เรียก `diffusion_forward(signal, 100)` และคำนวณ $\bar{\alpha}$ ที่ก้าวสุดท้ายเป็นผลคูณของ $(1 - \beta_t)$ ถ้า $\bar{\alpha}$ ห่างจาก 0 มาก แปลว่าสัญญาณยังไม่ใช่ noise บริสุทธิ์ ให้เพิ่ม `beta_end` ทดสอบ denoiser ด้วย noise จริงก่อน: แล้ว $(x_t - \sqrt{1 - \bar{\alpha}_t} \epsilon)/\sqrt{\bar{\alpha}_t}$ ต้องให้สัญญาณเดิมกลับมาอย่างแม่นยำ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Random walk | "การเคลื่อนที่แบบโยนเหรียญ" | กระบวนการที่ตำแหน่งเปลี่ยนไปด้วยค่าเพิ่มแบบสุ่มในแต่ละก้าว |
| Markov property | "ไม่มีความจำ" | อนาคตขึ้นอยู่กับสถานะปัจจุบันเท่านั้น ไม่ขึ้นกับประวัติ |
| Transition matrix | "ตารางความน่าจะเป็น" | $P[i][j]$ คือความน่าจะเป็นที่จะย้ายจากสถานะ $i$ ไปยังสถานะ $j$ |
| Stationary distribution | "ค่าเฉลี่ยในระยะยาว" | การกระจาย $\pi$ ที่ $\pi P = \pi$ -- สภาวะสมดุลของ chain |
| Brownian motion | "การสั่นแบบสุ่ม" | ขีดจำกัดเชิงเวลาต่อเนื่องของ random walk, $B(t) \sim \mathcal{N}(0, t)$ |
| Langevin dynamics | "gradient descent ที่มี noise" | กฎการอัปเดตที่รวม gradient แบบ deterministic เข้ากับการรบกวนแบบสุ่ม |
| MCMC | "การเดินไปหาเป้าหมาย" | การสร้าง Markov chain ที่มี stationary distribution เป็นการกระจายที่คุณต้องการ |
| Metropolis-Hastings | "เสนอแล้วยอมรับ/ปฏิเสธ" | อัลกอริทึม MCMC ที่ใช้อัตราส่วนการยอมรับเพื่อรับประกันการลู่เข้า |
| Temperature | "ปุ่มควบคุมความสุ่ม" | พารามิเตอร์ที่ควบคุมการแลกเปลี่ยนระหว่างการสำรวจและการใช้ประโยชน์ |
| Diffusion process | "ใส่ noise เข้าไป ได้ noise ออกมา" | Forward: ค่อย ๆ เติม noise Reverse: ค่อย ๆ เอาออก ใช้สร้างข้อมูล |

## อ่านเพิ่มเติม (Further Reading)

- **Ho, Jain, Abbeel (2020)** -- "Denoising Diffusion Probabilistic Models." เปเปอร์ DDPM ที่จุดประกายการปฏิวัติของ diffusion model คำอธิบายที่ชัดเจนของ forward และ reverse Markov chain
- **Song & Ermon (2019)** -- "Generative Modeling by Estimating Gradients of the Data Distribution." แนวทาง score-based ที่ใช้ Langevin dynamics สำหรับ sampling
- **Roberts & Rosenthal (2004)** -- "General state space Markov chains and MCMC algorithms." ทฤษฎีเบื้องหลังว่า MCMC ใช้ได้เมื่อใดและเพราะเหตุใด
- **Norris (1997)** -- "Markov Chains." ตำรามาตรฐาน ครอบคลุม convergence, stationary distribution และ hitting time
- **Welling & Teh (2011)** -- "Bayesian Learning via Stochastic Gradient Langevin Dynamics." รวม SGD เข้ากับ Langevin dynamics เพื่อ Bayesian inference ที่ขยายขนาดได้
