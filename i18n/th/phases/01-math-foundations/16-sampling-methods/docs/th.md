# การสุ่มตัวอย่าง (Sampling Methods)

> การสุ่มตัวอย่างคือวิธีที่ AI สำรวจพื้นที่ของความเป็นไปได้ทั้งหมด

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 06-07 (Probability, Bayes' Theorem)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน inverse CDF, rejection และ importance sampling ตั้งแต่ศูนย์ โดยใช้เพียงตัวเลขสุ่มแบบ uniform
- สร้าง temperature, top-k และ top-p (nucleus) sampling สำหรับการสร้าง token ของโมเดลภาษา
- อธิบาย reparameterization trick และเหตุผลที่มันทำให้ backpropagation ผ่านการสุ่มตัวอย่างใน VAE ได้
- รัน Metropolis-Hastings MCMC เพื่อสุ่มตัวอย่างจาก target distribution ที่ยังไม่ได้ normalize

## ปัญหา (The Problem)

โมเดลภาษาประมวลผล prompt ของคุณเสร็จแล้วและได้ vector ของ logit จำนวน 50,000 ค่า หนึ่งค่าต่อหนึ่ง token ในคลังคำศัพท์ ตอนนี้มันต้องเลือกหนึ่ง token วิธีไหน?

ถ้ามันเลือกเสมอ token ที่มีความน่าจะเป็นสูงที่สุด ทุกคำตอบจะเหมือนกันหมด แน่นอนและน่าเบื่อ ถ้ามันสุ่มเลือกแบบ uniform ผลลัพธ์ก็จะเป็นข้อความที่อ่านไม่รู้เรื่อง คำตอบที่ดีอยู่ตรงกลางระหว่างสองขั้วนี้ และตำแหน่งตรงกลางนั้นถูกควบคุมด้วย sampling

Sampling ไม่ได้จำกัดอยู่แค่การสร้างข้อความ Reinforcement learning ประมาณค่า policy gradient ด้วยการสุ่มตัวอย่าง trajectory VAE เรียนรู้ latent representation ด้วยการสุ่มตัวอย่างจาก distribution ที่เรียนรู้มา แล้ว backpropagate ผ่านส่วนที่เป็นการสุ่ม Diffusion model สร้างภาพด้วยการสุ่ม noise แล้วค่อย ๆ ลด noise ทีละขั้น Monte Carlo method ประมาณค่า integral ที่ไม่มีคำตอบในรูปปิด และ MCMC สำรวจ posterior distribution ที่มีมิติสูงจนไม่สามารถนับแจกแจงได้ทั้งหมด

ระบบ generative AI ทุกระบบคือระบบ sampling กลยุทธ์ sampling เป็นตัวกำหนดคุณภาพ ความหลากหลาย และความสามารถในการควบคุม output บทเรียนนี้จะสร้าง sampling method หลักทุกตัวตั้งแต่ศูนย์ เริ่มจากตัวเลขสุ่มแบบ uniform และไปจบที่เทคนิคที่ขับเคลื่อน LLM และโมเดล generative สมัยใหม่
## แนวคิด (The Concept)

### ทำไมการ Sampling จึงสำคัญ

การ sampling ปรากฏในสี่บทบาทพื้นฐานทั่วทั้ง AI และ machine learning:

**Generation.** โมเดลภาษา, diffusion models และ GANs ล้วนสร้าง output ผ่านการ sampling อัลกอริทึม sampling ควบคุมความคิดสร้างสรรค์ ความสอดคล้อง และความหลากหลายโดยตรง Temperature, top-k และ nucleus sampling คือปุ่มปรับที่วิศวกรใช้ปรับทุกวัน

**Training.** Stochastic gradient descent สุ่ม sample เป็น mini-batch, dropout สุ่ม neuron ที่จะปิดการทำงาน, data augmentation สุ่ม transformation แบบสุ่ม Importance sampling ปรับน้ำหนักของ sample ใหม่เพื่อลด variance ของ gradient ใน reinforcement learning (PPO, TRPO)

**Estimation.** ปริมาณจำนวนมากใน ML ไม่มีคำตอบแบบ closed-form ได้แก่ expected loss บน data distribution, partition function ของ energy-based model และ evidence ใน Bayesian inference Monte Carlo estimation ประมาณค่าทั้งหมดนี้ด้วยการหาค่าเฉลี่ยจาก sample

**Exploration.** อัลกอริทึม MCMC สำรวจ posterior distribution ใน Bayesian inference Evolutionary strategies สุ่ม sample การรบกวนของ parameter Thompson sampling ปรับสมดุลระหว่าง exploration กับ exploitation ใน bandits

ความท้าทายหลักคือ คุณสามารถ sample ได้โดยตรงจาก distribution ที่เรียบง่ายเท่านั้น (uniform, normal) สำหรับกรณีอื่นทั้งหมด คุณต้องมีวิธีแปลง sample ง่ายๆ ให้กลายเป็น sample จาก target distribution

### การสุ่มตัวอย่างแบบ Uniform

ทุกวิธี sampling เริ่มต้นที่นี่ uniform random number generator สร้างค่าใน $[0, 1)$ โดยทุก sub-interval ที่มีความยาวเท่ากันมีความน่าจะเป็นเท่ากัน

```
U ~ Uniform(0, 1)

P(a <= U <= b) = b - a    for 0 <= a <= b <= 1

Properties:
  E[U] = 0.5
  Var(U) = 1/12
```

หากต้องการ sample แบบ uniform จากเซตแบบ discrete ที่มี $n$ รายการ ให้สร้าง $U$ แล้วคืนค่า $\lfloor n U \rfloor$ หากต้องการ sample จากช่วงแบบ continuous $[a, b]$ ให้คำนวณ $a + (b - a) U$

ข้อสังเกตสำคัญ: uniform random number เพียงตัวเดียวมีปริมาณความสุ่มพอดีที่จะสร้าง sample หนึ่งตัวจาก distribution ใดก็ได้ เคล็ดลับอยู่ที่การหา transformation ที่ถูกต้อง

### วิธี Inverse CDF

ฟังก์ชันการแจกแจงสะสม (CDF) แมปค่าไปยังความน่าจะเป็น:

```
F(x) = P(X <= x)

Properties:
  F is non-decreasing
  F(-inf) = 0
  F(+inf) = 1
  F maps the real line to [0, 1]
```

Inverse CDF แมปความน่าจะเป็นกลับไปเป็นค่า ถ้า $U \sim \text{Uniform}(0, 1)$ แล้ว $X = F^{-1}(U)$ จะเป็นไปตาม target distribution

```
Algorithm:
  1. Generate u ~ Uniform(0, 1)
  2. Return F_inverse(u)

Why it works:
  P(X <= x) = P(F_inverse(U) <= x) = P(U <= F(x)) = F(x)
```

**ตัวอย่าง exponential distribution:**

```
PDF: f(x) = lambda * exp(-lambda * x),   x >= 0
CDF: F(x) = 1 - exp(-lambda * x)

Solve F(x) = u for x:
  u = 1 - exp(-lambda * x)
  exp(-lambda * x) = 1 - u
  x = -ln(1 - u) / lambda

Since (1 - U) and U have the same distribution:
  x = -ln(u) / lambda
```

วิธีนี้ใช้ได้ดีเมื่อคุณเขียน $F^{-1}$ ในรูป closed form ได้ สำหรับ normal distribution ไม่มี inverse CDF แบบ closed form ดังนั้นเราจึงใช้วิธีอื่น (Box-Muller หรือการประมาณเชิงตัวเลข)

**Discrete version:** สำหรับ discrete distribution ให้สร้าง CDF เป็น cumulative sum สร้าง $U$ แล้วหา index แรกที่ cumulative sum มากกว่า $U$ นี่คือวิธีที่ `sample_categorical` ทำงานใน บทเรียนที่ 06

### Rejection Sampling

เมื่อคุณไม่สามารถ invert CDF ได้ แต่สามารถประเมิน target PDF ได้จนถึงค่าคงที่ rejection sampling ใช้ได้

```
Target distribution: p(x)  (can evaluate, possibly unnormalized)
Proposal distribution: q(x)  (can sample from)
Bound: M such that p(x) <= M * q(x) for all x

Algorithm:
  1. Sample x ~ q(x)
  2. Sample u ~ Uniform(0, 1)
  3. If u < p(x) / (M * q(x)), accept x
  4. Otherwise, reject and go to step 1

Acceptance rate = Z/M, where Z is the integral of p(x)
                (Z = 1, so the rate is 1/M, when p is normalized)
```

ยิ่ง bound $M$ แน่นมากเท่าไร acceptance rate ก็ยิ่งสูงขึ้นเท่านั้น ในมิติต่ำ (1-3) rejection sampling ทำงานได้ดี ในมิติสูง acceptance rate จะลดลงแบบ exponential เพราะปริมาตรของ proposal ส่วนใหญ่ถูกปฏิเสธ นี่คือ curse of dimensionality สำหรับ rejection sampling

**ตัวอย่าง: การ sample จาก truncated normal** ใช้ uniform proposal บนช่วงที่ถูก truncate envelope $M$ คือค่าสูงสุดของ normal PDF ในช่วงนั้น

**ตัวอย่าง: การ sample จากครึ่งวงกลม** เสนอจุดแบบ uniform ใน bounding rectangle ยอมรับถ้าจุดตกอยู่ภายในครึ่งวงกลม นี่คือวิธีที่ Monte Carlo คำนวณ $\pi$: acceptance rate เท่ากับอัตราส่วนพื้นที่ $\pi/4$

### Importance Sampling

บางครั้งคุณไม่จำเป็นต้องมี sample จาก target distribution $p(x)$ คุณต้องประมาณค่า expectation ภายใต้ $p(x)$ และคุณมี sample จาก distribution อีกตัวหนึ่ง $q(x)$

```
Goal: estimate E_p[f(x)] = integral of f(x) * p(x) dx

Rewrite:
  E_p[f(x)] = integral of f(x) * (p(x)/q(x)) * q(x) dx
            = E_q[f(x) * w(x)]

where w(x) = p(x) / q(x)  are the importance weights.

Estimator:
  E_p[f(x)] ~ (1/N) * sum(f(x_i) * w(x_i))    where x_i ~ q(x)
```

เรื่องนี้สำคัญมากใน reinforcement learning ใน PPO (Proximal Policy Optimization) คุณเก็บ trajectory ภายใต้ policy เก่า $\pi_{\text{old}}$ แต่ต้องการ optimize policy ใหม่ $\pi_{\text{new}}$ importance weight คือ $\pi_{\text{new}}(a \mid s) / \pi_{\text{old}}(a \mid s)$ PPO ตัด (clip) น้ำหนักเหล่านี้เพื่อไม่ให้ policy ใหม่เบี่ยงเบนจากของเก่ามากเกินไป

variance ของ estimator ของ importance sampling ขึ้นอยู่กับว่า $q$ คล้ายกับ $p$ มากแค่ไหน ถ้า $q$ ต่างจาก $p$ มาก sample บางตัวจะได้น้ำหนักมหาศาลและครอบงำค่าประมาณ Self-normalized importance sampling หารด้วยผลรวมของน้ำหนักเพื่อลดปัญหานี้:

```math
\mathbb{E}_p[f(x)] \approx \frac{\sum_i w_i \, f(x_i)}{\sum_i w_i}
```

### Monte Carlo Estimation

Monte Carlo estimation ประมาณค่า integral ด้วยการเฉลี่ย random sample กฎของจำนวนมาก (law of large numbers) รับประกันการ converge

```
Goal: estimate I = integral of g(x) dx over domain D

Method:
  1. Sample x_1, ..., x_N uniformly from D
  2. I ~ (Volume of D / N) * sum(g(x_i))

Error: O(1 / sqrt(N))   regardless of dimension
```

อัตราความผิดพลาดไม่ขึ้นกับมิติ นี่คือเหตุผลที่วิธี Monte Carlo โดดเด่นในมิติสูง ซึ่งการ integrate แบบ grid เป็นไปไม่ได้

**การประมาณค่า pi:**

```
Sample (x, y) uniformly from [-1, 1] x [-1, 1]
Count how many fall inside the unit circle: x^2 + y^2 <= 1
pi ~ 4 * (count inside) / (total count)
```

**การประมาณค่า expectation:**

```
E[f(X)] ~ (1/N) * sum(f(x_i))    where x_i ~ p(x)

The sample mean converges to the true expectation.
Variance of the estimator = Var(f(X)) / N
```

### Markov Chain Monte Carlo (MCMC): Metropolis-Hastings

MCMC สร้าง Markov chain ที่มี stationary distribution เป็น target distribution $p(x)$ หลังจากผ่านขั้นตอนมากพอ sample จาก chain จะเป็น sample จาก $p(x)$ (โดยประมาณ)

```
Target: p(x)  (known up to a normalizing constant)
Proposal: q(x'|x)  (how to propose the next state given the current state)

Metropolis-Hastings algorithm:
  1. Start at some x_0
  2. For t = 1, 2, ..., T:
     a. Propose x' ~ q(x'|x_t)
     b. Compute acceptance ratio:
        alpha = [p(x') * q(x_t|x')] / [p(x_t) * q(x'|x_t)]
     c. Accept with probability min(1, alpha):
        - If u < alpha (u ~ Uniform(0,1)): x_{t+1} = x'
        - Otherwise: x_{t+1} = x_t
  3. Discard first B samples (burn-in)
  4. Return remaining samples
```

สำหรับ proposal แบบสมมาตร $(q(x' \mid x) = q(x \mid x'))$ อัตราส่วนจะลดรูปเป็น $p(x')/p(x)$ นี่คืออัลกอริทึม Metropolis ดั้งเดิม

**ทำไมมันถึงใช้ได้** กฎการยอมรับทำให้เกิด detailed balance: ความน่าจะเป็นที่จะอยู่ที่ $x$ แล้วย้ายไปที่ $x'$ เท่ากับความน่าจะเป็นที่จะอยู่ที่ $x'$ แล้วย้ายไปที่ $x$ Detailed balance บอกเป็นนัยว่า $p(x)$ คือ stationary distribution ของ chain

**ข้อควรพิจารณาในทางปฏิบัติ:**
- Burn-in: ทิ้ง sample ช่วงต้นก่อนที่ chain จะถึงสมดุล
- Thinning: เก็บ sample ทุกตัวที่ $k$ เพื่อลด autocorrelation
- Proposal scale: ถ้าเล็กเกินไป chain จะขยับช้า (acceptance สูง, exploration ช้า) ถ้าใหญ่เกินไป proposal ส่วนใหญ่จะถูกปฏิเสธ (acceptance ต่ำ, ติดอยู่กับที่)
- acceptance rate ที่เหมาะสมสำหรับ Gaussian proposal ในมิติสูงอยู่ที่ประมาณ 0.234

### Gibbs Sampling

Gibbs sampling เป็นกรณีพิเศษของ MCMC สำหรับ multivariate distribution แทนที่จะเสนอการย้ายในทุกมิติพร้อมกัน มันอัปเดตตัวแปรทีละตัวจาก conditional distribution ของตัวแปรนั้น

```
Target: p(x_1, x_2, ..., x_d)

Algorithm:
  For each iteration t:
    Sample x_1^{t+1} ~ p(x_1 | x_2^t, x_3^t, ..., x_d^t)
    Sample x_2^{t+1} ~ p(x_2 | x_1^{t+1}, x_3^t, ..., x_d^t)
    ...
    Sample x_d^{t+1} ~ p(x_d | x_1^{t+1}, x_2^{t+1}, ..., x_{d-1}^{t+1})
```

Gibbs sampling ต้องการให้คุณ sample จาก conditional distribution แต่ละตัว $p(x_i \mid x_{-i})$ ซึ่งทำได้ตรงไปตรงมาสำหรับโมเดลหลายแบบ:
- Bayesian network: conditional distribution ได้มาจากโครงสร้างกราฟ
- Gaussian mixture: conditional distribution เป็น Gaussian
- Ising model: conditional ของแต่ละ spin ขึ้นอยู่กับเพื่อนบ้านเท่านั้น

acceptance rate เป็น 1 เสมอ (ทุก proposal ถูกยอมรับ) เพราะการ sample จาก conditional ที่แน่นอนจะเป็นไปตาม detailed balance โดยอัตโนมัติ

**ข้อจำกัด** เมื่อตัวแปรมีความสัมพันธ์กันสูง Gibbs sampling จะ mix ช้า เพราะการอัปเดตทีละตัวแปรไม่สามารถทำการเคลื่อนที่แนวทแยงขนาดใหญ่ผ่าน distribution ได้

### Temperature Sampling ที่ใช้ใน LLM

โมเดลภาษาให้ logits $z_1, \ldots, z_V$ สำหรับแต่ละ token ใน vocabulary Softmax แปลงค่าเหล่านี้เป็นความน่าจะเป็น Temperature ปรับสเกล logits ก่อนเข้า softmax:

```
p_i = exp(z_i / T) / sum(exp(z_j / T))

T = 1.0: standard softmax (original distribution)
T -> 0:  argmax (deterministic, always picks highest logit)
T -> inf: uniform (all tokens equally likely)
T < 1.0: sharpens the distribution (more confident, less diverse)
T > 1.0: flattens the distribution (less confident, more diverse)
```

**ทำไมมันถึงใช้ได้** การหาร logits ด้วย $T < 1$ จะขยายความแตกต่างระหว่าง logits ถ้า $z_1 = 2$ และ $z_2 = 1$ การหารด้วย $T = 0.5$ จะได้ $z_1/T = 4$ และ $z_2/T = 2$ ทำให้ช่องว่างกว้างขึ้น หลังจาก softmax token ที่มี logit สูงสุดจะได้สัดส่วนมากขึ้นอย่างมาก

**ในทางปฏิบัติ:**
- $T = 0.0$: greedy decoding เหมาะกับ factual Q&A ที่สุด
- $T = 0.3\text{-}0.7$: สร้างสรรค์เล็กน้อย เหมาะกับการ generate โค้ด
- $T = 0.7\text{-}1.0$: สมดุล เหมาะกับบทสนทนาทั่วไป
- $T = 1.0\text{-}1.5$: การเขียนเชิงสร้างสรรค์, brainstorming
- $T > 1.5$: สุ่มมากขึ้นเรื่อยๆ แทบไม่ค่อยมีประโยชน์

Temperature ไม่ได้เปลี่ยนว่า token ใดเป็นไปได้บ้าง มันเปลี่ยนสัดส่วนความน่าจะเป็นที่กระจายให้แต่ละ token

### Top-k Sampling

Top-k sampling จำกัดชุดตัวเลือกให้เหลือเพียง $k$ token ที่มีความน่าจะเป็นสูงสุด จากนั้น renormalize แล้ว sample จากชุดที่จำกัดนั้น

```
Algorithm:
  1. Compute softmax probabilities for all V tokens
  2. Sort tokens by probability (descending)
  3. Keep only the top k tokens
  4. Renormalize: p_i' = p_i / sum(p_j for j in top-k)
  5. Sample from the renormalized distribution

k = 1:  greedy decoding
k = V:  no filtering (standard sampling)
k = 40: typical setting, removes long tail of unlikely tokens
```

Top-k ป้องกันไม่ให้โมเดลเลือก token ที่มีโอกาสน้อยมาก (คำพิมพ์ผิด, คำไร้สาระ) ซึ่งอยู่ในส่วนหางยาว (long tail) ของ distribution ของ vocabulary ปัญหาคือ $k$ ถูกกำหนดตายตัวโดยไม่ขึ้นกับบริบท เมื่อโมเดลมั่นใจ (token หนึ่งมีความน่าจะเป็น 95%) $k = 40$ ก็ยังอนุญาตให้มีทางเลือกอื่นอีก 39 ตัว เมื่อโมเดลไม่แน่ใจ (ความน่าจะเป็นกระจายอยู่บน 1000 token) $k = 40$ จะตัดตัวเลือกที่สมเหตุสมผลออกไป

### Top-p (Nucleus) Sampling

Top-p sampling ปรับขนาดชุดตัวเลือกแบบ dynamic แทนที่จะเก็บจำนวน token ที่ตายตัว มันเก็บชุด token ที่เล็กที่สุดซึ่งความน่าจะเป็นสะสมเกิน $p$

```
Algorithm:
  1. Compute softmax probabilities for all V tokens
  2. Sort tokens by probability (descending)
  3. Find smallest k such that sum of top-k probabilities >= p
  4. Keep only those k tokens
  5. Renormalize and sample

p = 0.9:  keeps tokens covering 90% of probability mass
p = 1.0:  no filtering
p = 0.1:  very restrictive, nearly greedy
```

เมื่อโมเดลมั่นใจ nucleus sampling จะเก็บ token ไว้น้อย (อาจ 2-3 ตัว) เมื่อโมเดลไม่แน่ใจ มันจะเก็บไว้มาก (อาจ 200 ตัว) พฤติกรรมที่ปรับตามสถานการณ์นี้คือเหตุผลที่ nucleus sampling มักให้ข้อความที่ดีกว่า top-k

**การผสมที่พบบ่อย:**
- Temperature 0.7 + top-p 0.9: ค่าที่ใช้ได้ดีสำหรับงานทั่วไป
- Temperature 0.0 (greedy): เหมาะกับงานที่ต้องการผลลัพธ์แน่นอนที่สุด
- Temperature 1.0 + top-k 50: ค่าตามเปเปอร์ต้นฉบับของ Fan et al. (2018)

Top-k และ top-p สามารถใช้ร่วมกันได้ ให้ใช้ top-k ก่อน จากนั้นจึงใช้ top-p กับชุดที่เหลือ

### Reparameterization Trick ที่ใช้ใน VAE

Variational autoencoders (VAE) เรียนรู้โดยเข้ารหัส input ให้เป็น distribution ใน latent space สุ่ม sample จาก distribution นั้น แล้วถอดรหัส sample กลับมา ปัญหาคือ คุณไม่สามารถ backpropagate ผ่านขั้นตอน sampling ได้

```
Standard sampling (not differentiable):
  z ~ N(mu, sigma^2)

  The randomness blocks gradient flow.
  d/d_mu [sample from N(mu, sigma^2)] = ???
```

Reparameterization trick แยกความสุ่มออกจากพารามิเตอร์:

```
Reparameterized sampling:
  epsilon ~ N(0, 1)          (fixed random noise, no parameters)
  z = mu + sigma * epsilon   (deterministic function of parameters)

  Now z is a deterministic, differentiable function of mu and sigma.
  d(z)/d(mu) = 1
  d(z)/d(sigma) = epsilon

  Gradients flow through mu and sigma.
```

วิธีนี้ใช้ได้เพราะ $\mathcal{N}(\mu, \sigma^2)$ มี distribution เหมือนกับ $\mu + \sigma \cdot \mathcal{N}(0, 1)$ ข้อสังเกตสำคัญคือ ย้ายความสุ่มไปยังแหล่งที่ไม่มีพารามิเตอร์ ($\epsilon$) แล้วแสดง sample เป็น transformation ที่ differentiable ของพารามิเตอร์

**ในลูปการเทรน VAE:**
1. Encoder ให้ output เป็น $\mu$ และ $\log(\sigma^2)$ สำหรับแต่ละ input
2. Sample $\epsilon \sim \mathcal{N}(0, 1)$
3. คำนวณ $z = \mu + \sigma \epsilon$
4. Decode $z$ เพื่อสร้าง input ขึ้นมาใหม่
5. Backpropagate ผ่านขั้นตอนที่ 4, 3, 2, 1 (ทำได้เพราะขั้นตอนที่ 3 เป็น differentiable)

หากไม่มี reparameterization trick VAE จะไม่สามารถเทรนด้วย backpropagation มาตรฐานได้ ข้อสังเกตเพียงข้อเดียวนี้ทำให้ VAE นำไปใช้งานได้จริง

### Gumbel-Softmax

Reparameterization trick ใช้ได้กับ continuous distribution (Gaussian) สำหรับ discrete categorical distribution เราต้องใช้วิธีอื่น Gumbel-Softmax ให้การประมาณแบบ differentiable ของการ sample แบบ categorical

**Gumbel-Max trick (ไม่ differentiable):**

```
To sample from a categorical distribution with log-probabilities log(p_1), ..., log(p_k):
  1. Sample g_i ~ Gumbel(0, 1) for each category
     (g = -log(-log(u)), where u ~ Uniform(0, 1))
  2. Return argmax(log(p_i) + g_i)

This produces exact categorical samples.
```

**Gumbel-Softmax (การประมาณแบบ differentiable):**

```
Replace the hard argmax with a soft softmax:
  y_i = exp((log(p_i) + g_i) / tau) / sum(exp((log(p_j) + g_j) / tau))

tau (temperature) controls the approximation:
  tau -> 0:  approaches a one-hot vector (hard categorical)
  tau -> inf: approaches uniform (1/k, 1/k, ..., 1/k)
  tau = 1.0: soft approximation
```

Gumbel-Softmax สร้าง continuous relaxation ของ discrete sample output เป็น probability vector (soft one-hot) แทนที่จะเป็น hard one-hot gradient ไหลผ่าน softmax ระหว่าง forward pass ตอนเทรน คุณสามารถใช้ straight-through estimator ได้: ใช้ hard argmax ใน forward pass แต่ใช้ gradient ของ Gumbel-Softmax แบบ soft ใน backward pass

**การประยุกต์ใช้:**
- discrete latent variable ใน VAE
- Neural architecture search (การเลือก operation แบบ discrete)
- กลไก hard attention
- reinforcement learning ที่มี discrete action

### Stratified Sampling

Monte Carlo sampling แบบมาตรฐานอาจทิ้งช่องว่างใน sample space โดยบังเอิญ Stratified sampling บังคับให้ครอบคลุมอย่างเท่าเทียมโดยแบ่ง space ออกเป็น strata แล้ว sample จากแต่ละ strata

```
Standard Monte Carlo:
  Sample N points uniformly from [0, 1]
  Some regions may have clusters, others gaps

Stratified sampling:
  Divide [0, 1] into N equal strata: [0, 1/N), [1/N, 2/N), ..., [(N-1)/N, 1)
  Sample one point uniformly within each stratum
  x_i = (i + u_i) / N   where u_i ~ Uniform(0, 1),  i = 0, ..., N-1
```

Stratified sampling มี variance ต่ำกว่าหรือเท่ากับ Monte Carlo แบบมาตรฐานเสมอ:

```
Var(stratified) <= Var(standard Monte Carlo)

The improvement is largest when f(x) varies smoothly.
For piecewise-constant functions, stratified sampling is exact.
```

**การประยุกต์ใช้:**
- การ integrate เชิงตัวเลข (quasi-Monte Carlo)
- การแบ่ง training data (ทำให้สัดส่วนคลาสในแต่ละ fold สมดุล)
- Importance sampling แบบ stratified (รวมทั้งสองเทคนิคเข้าด้วยกัน)
- NeRF (Neural Radiance Fields) ใช้ stratified sampling ตามแนวลำแสงของกล้อง

### ความเชื่อมโยงกับ Diffusion Models

Diffusion models สร้างภาพผ่านกระบวนการ sampling กระบวนการ forward เพิ่ม Gaussian noise ลงในภาพตลอด $T$ ขั้นตอนจนกลายเป็น noise บริสุทธิ์ กระบวนการ reverse เรียนรู้ที่จะกำจัด noise โดยกู้คืนภาพต้นฉบับทีละขั้น

```
Forward process (known):
  x_t = sqrt(alpha_t) * x_{t-1} + sqrt(1 - alpha_t) * epsilon
  where epsilon ~ N(0, I)

  After T steps: x_T ~ N(0, I)  (pure noise)

Reverse process (learned):
  x_{t-1} = (1/sqrt(alpha_t)) * (x_t - (1 - alpha_t)/sqrt(1 - alpha_bar_t) * epsilon_theta(x_t, t)) + sigma_t * z
  where z ~ N(0, I)

  Each denoising step is a sampling step.
```

ความเชื่อมโยงกับวิธีในบทเรียนนี้:
- แต่ละขั้นของ denoising ใช้ reparameterization trick (สุ่ม noise แล้วใช้ deterministic transform)
- noise schedule $\lbrace \alpha_t \rbrace$ ควบคุมรูปแบบหนึ่งของ temperature annealing
- การเทรนใช้ Monte Carlo estimation เพื่อประมาณ ELBO (evidence lower bound)
- Ancestral sampling ใน diffusion models เป็น Markov chain (แต่ละขั้นขึ้นอยู่กับสถานะปัจจุบันเท่านั้น)

กระบวนการสร้างภาพทั้งหมดคือการ iterative sampling: เริ่มจาก noise แล้วในแต่ละขั้น sample เวอร์ชันที่มี noise น้อยลงเล็กน้อย โดยขึ้นกับ denoising model ที่เรียนรู้มา

```figure
monte-carlo-pi
```
## สร้างเอง (Build It)

### ขั้นที่ 1: Uniform และ inverse CDF sampling

```python
import math
import random

def sample_uniform(a, b):
    return a + (b - a) * random.random()

def sample_exponential_inverse_cdf(lam):
    u = random.random()
    return -math.log(u) / lam
```

สร้างตัวอย่าง exponential 10,000 ตัวอย่าง และตรวจสอบว่าค่าเฉลี่ยเท่ากับ $1/\lambda$

### ขั้นที่ 2: Rejection sampling

```python
def rejection_sample(target_pdf, proposal_sample, proposal_pdf, M):
    while True:
        x = proposal_sample()
        u = random.random()
        if u < target_pdf(x) / (M * proposal_pdf(x)):
            return x
```

ใช้ rejection sampling สุ่มตัวอย่างจาก truncated normal distribution และตรวจสอบรูปร่างโดยการทำ histogram ของตัวอย่าง

### ขั้นที่ 3: Importance sampling

```python
def importance_sampling_estimate(f, target_pdf, proposal_pdf, proposal_sample, n):
    total = 0
    for _ in range(n):
        x = proposal_sample()
        w = target_pdf(x) / proposal_pdf(x)
        total += f(x) * w
    return total / n
```

ประมาณค่า $\mathbb{E}[X^2]$ ภายใต้ normal distribution โดยใช้ uniform proposal แล้วเปรียบเทียบกับคำตอบที่ทราบค่า ($\mu^2 + \sigma^2$)

### ขั้นที่ 4: การประมาณค่า pi ด้วย Monte Carlo

```python
def monte_carlo_pi(n):
    inside = 0
    for _ in range(n):
        x = random.uniform(-1, 1)
        y = random.uniform(-1, 1)
        if x*x + y*y <= 1:
            inside += 1
    return 4 * inside / n
```

### ขั้นที่ 5: Metropolis-Hastings MCMC

```python
def metropolis_hastings(target_log_pdf, proposal_sample, proposal_log_pdf, x0, n_samples, burn_in):
    samples = []
    x = x0
    for i in range(n_samples + burn_in):
        x_new = proposal_sample(x)
        log_alpha = (target_log_pdf(x_new) + proposal_log_pdf(x, x_new)
                     - target_log_pdf(x) - proposal_log_pdf(x_new, x))
        if math.log(random.random()) < log_alpha:
            x = x_new
        if i >= burn_in:
            samples.append(x)
    return samples
```

สุ่มตัวอย่างจาก bimodal distribution (mixture ของ Gaussian สองตัว) และแสดงภาพเส้นทางของ chain

### ขั้นที่ 6: Gibbs sampling

```python
def gibbs_sampling_2d(conditional_x_given_y, conditional_y_given_x, x0, y0, n_samples, burn_in):
    x, y = x0, y0
    samples = []
    for i in range(n_samples + burn_in):
        x = conditional_x_given_y(y)
        y = conditional_y_given_x(x)
        if i >= burn_in:
            samples.append((x, y))
    return samples
```

### ขั้นที่ 7: Temperature sampling

```python
def softmax(logits):
    max_l = max(logits)
    exps = [math.exp(z - max_l) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

def temperature_sample(logits, temperature):
    scaled = [z / temperature for z in logits]
    probs = softmax(scaled)
    return sample_from_probs(probs)
```

แสดงให้เห็นว่า temperature เปลี่ยน output distribution ของชุด token logits อย่างไร

### ขั้นที่ 8: Top-k และ top-p sampling

```python
def top_k_sample(logits, k):
    indexed = sorted(enumerate(logits), key=lambda x: -x[1])
    top = indexed[:k]
    top_logits = [l for _, l in top]
    probs = softmax(top_logits)
    idx = sample_from_probs(probs)
    return top[idx][0]

def top_p_sample(logits, p):
    probs = softmax(logits)
    indexed = sorted(enumerate(probs), key=lambda x: -x[1])
    cumsum = 0
    selected = []
    for token_idx, prob in indexed:
        cumsum += prob
        selected.append((token_idx, prob))
        if cumsum >= p:
            break
    sel_probs = [pr for _, pr in selected]
    total = sum(sel_probs)
    sel_probs = [pr / total for pr in sel_probs]
    idx = sample_from_probs(sel_probs)
    return selected[idx][0]
```

### ขั้นที่ 9: Reparameterization trick

```python
def reparam_sample(mu, sigma):
    epsilon = random.gauss(0, 1)
    return mu + sigma * epsilon

def reparam_gradient(mu, sigma, epsilon):
    dz_dmu = 1.0
    dz_dsigma = epsilon
    return dz_dmu, dz_dsigma
```

แสดงให้เห็นว่า gradient ไหลผ่าน reparameterized sample ได้ แต่ไม่ไหลผ่านการสุ่มโดยตรง

### ขั้นที่ 10: Gumbel-Softmax

```python
def gumbel_sample():
    u = random.random()
    return -math.log(-math.log(u))

def gumbel_softmax(logits, temperature):
    gumbels = [math.log(p) + gumbel_sample() for p in logits]
    return softmax([g / temperature for g in gumbels])
```

แสดงให้เห็นว่าเมื่อ temperature ลดลง output จะเข้าใกล้ one-hot vector

การ implement เต็มรูปแบบพร้อมการแสดงภาพทั้งหมดอยู่ใน `code/sampling.py`

พอร์ต TypeScript อยู่ใน `code/sampling.ts` ซึ่งใช้ตัวสร้างเลขสุ่มแบบ seeded ของตัวเอง ดังนั้นเลขสุ่มจึงต่างจาก output ของ Python

## ใช้งานจริง (Use It)

ด้วย NumPy และ SciPy คือเวอร์ชันสำหรับ production:

```python
import numpy as np

rng = np.random.default_rng(42)

exponential_samples = rng.exponential(scale=2.0, size=10000)
print(f"Exponential mean: {exponential_samples.mean():.4f} (expected 2.0)")

from scipy import stats
normal = stats.norm(loc=0, scale=1)
print(f"CDF at 1.96: {normal.cdf(1.96):.4f}")
print(f"Inverse CDF at 0.975: {normal.ppf(0.975):.4f}")

logits = np.array([2.0, 1.0, 0.5, 0.1, -1.0])
temperature = 0.7
scaled = logits / temperature
probs = np.exp(scaled - scaled.max()) / np.exp(scaled - scaled.max()).sum()
token = rng.choice(len(logits), p=probs)
print(f"Sampled token index: {token}")
```

สำหรับ MCMC ขนาดใหญ่ ให้ใช้ library เฉพาะทาง:
- PyMC: การสร้างโมเดล Bayesian ครบวงจรด้วย NUTS (adaptive HMC)
- emcee: ensemble MCMC sampler
- NumPyro/JAX: MCMC ที่เร่งความเร็วด้วย GPU

คุณเขียนสิ่งเหล่านี้ขึ้นมาเองตั้งแต่ศูนย์ ตอนนี้คุณรู้แล้วว่าการเรียก library แต่ละครั้งทำงานอะไรเบื้องหลัง

## แบบฝึกหัด (Exercises)

1. Implement inverse CDF sampling สำหรับ Cauchy distribution โดย CDF คือ $F(x) = 0.5 + \arctan(x)/\pi$ สร้างตัวอย่าง 10,000 ตัวอย่าง และ plot histogram เทียบกับ PDF จริง สังเกต heavy tail (ค่าสุดขั้วที่อยู่ไกลจากจุดกึ่งกลาง)

2. ใช้ rejection sampling สร้างตัวอย่างจาก Beta(2, 5) distribution โดยใช้ Uniform(0, 1) เป็น proposal plot ตัวอย่างที่ถูกยอมรับเทียบกับ PDF ของ Beta จริง อัตราการยอมรับเชิงทฤษฎีคือเท่าไร

3. ประมาณค่า integral ของ $\sin(x)$ ตั้งแต่ 0 ถึง $\pi$ ด้วย Monte Carlo โดยใช้ 1,000, 10,000 และ 100,000 ตัวอย่าง เปรียบเทียบ error ในแต่ละระดับ และตรวจสอบว่า error ปรับขนาดตาม $O(1/\sqrt{N})$

4. Implement Metropolis-Hastings เพื่อสุ่มตัวอย่างจาก distribution 2 มิติ $p(x, y)$ ตามสัดส่วนของ $\exp(-(x^2 y^2 + x^2 + y^2 - 8x - 8y) / 2)$ plot ตัวอย่างและเส้นทางของ chain ลองทดลองกับค่า standard deviation ของ proposal ที่ต่างกัน

5. สร้าง demo การสร้างข้อความแบบครบวงจร: กำหนด vocabulary 10 คำพร้อม logits แล้วสร้างลำดับ 20 token ด้วยวิธี (a) greedy (b) temperature=0.7 (c) top-k=3 (d) top-p=0.9 เปรียบเทียบความหลากหลายของ output ข้ามการรัน 5 ครั้ง

### คำใบ้

**แบบฝึกหัดที่ 1.** แก้สมการ $u = F(x)$ เพื่อหา $x$ ซึ่งจะได้ $x = \tan(\pi(u - 0.5))$ ตรวจสอบว่า median ของตัวอย่างใกล้ 0 และประมาณ 6% ของตัวอย่างมีค่า $\lvert x \rvert > 10$ ซึ่งเท่ากับ $1 - (2/\pi)\arctan(10)$

**แบบฝึกหัดที่ 2.** Density ของ Beta(2, 5) คือ $30x(1-x)^4$ หาค่าสูงสุดที่ mode $x = 1/5$ แล้วใช้ค่านั้นเป็น $M$ ใน `rejection_sample` อัตราการยอมรับเชิงทฤษฎีคือ $1/M$ ดังนั้นให้เปรียบเทียบกับสัดส่วนของ proposal ที่คุณยอมรับจริง

**แบบฝึกหัดที่ 3.** ค่าที่แท้จริงคือ 2 เรียก `monte_carlo_integral(math.sin, 0, math.pi, n)` สำหรับแต่ละ $n$ และทำซ้ำแต่ละการรันด้วยหลาย seed เมื่อ $n$ เพิ่มขึ้น 10 เท่า error เฉลี่ยควรลดลงประมาณ $\sqrt{10} \approx 3.2$

**แบบฝึกหัดที่ 4.** เขียน log ของ target ซึ่งคือ $-(x^2 y^2 + x^2 + y^2 - 8x - 8y)/2$ แล้วส่งให้ `metropolis_hastings_2d` บันทึกอัตราการยอมรับสำหรับค่า standard deviation ของ proposal แต่ละค่า: ค่าที่น้อยมากจะยอมรับเกือบทุกก้าวแต่เคลื่อนที่ช้า ส่วนค่าที่มากมากจะปฏิเสธเกือบทุกก้าว

**แบบฝึกหัดที่ 5.** Greedy decoding เลือก index ของ logit ที่มากที่สุดในแต่ละขั้น ใช้ `temperature_sample`, `top_k_sample` และ `top_p_sample` สำหรับวิธีอื่นอีกสามวิธี Greedy ต้องให้ลำดับเดียวกันในทั้ง 5 ครั้ง ดังนั้นให้นับจำนวนลำดับที่แตกต่างกันของแต่ละวิธีเพื่อวัดความหลากหลาย

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | หมายถึงจริงๆ ว่า |
|------|----------------|----------------------|
| Sampling | "การสุ่มค่า" | การสร้างค่าตามความน่าจะเป็นของ distribution กลไกเบื้องหลัง generative AI ทั้งหมด |
| Uniform distribution | "ทุกค่ามีโอกาสเท่ากัน" | ทุกค่าใน $[a, b]$ มี probability density เท่ากันที่ $1/(b-a)$ จุดเริ่มต้นของวิธี sampling ทั้งหมด |
| Inverse CDF | "การแปลงความน่าจะเป็น" | $F^{-1}(U)$ แปลง uniform sample ให้เป็น sample จาก distribution ใดก็ได้ที่ทราบ CDF แบบแม่นยำและมีประสิทธิภาพ |
| Rejection sampling | "เสนอแล้วยอมรับ/ปฏิเสธ" | สร้างจาก proposal ที่เรียบง่าย แล้วยอมรับด้วยความน่าจะเป็นที่เป็นสัดส่วนกับอัตราส่วน target/proposal แม่นยำแต่สิ้นเปลือง sample |
| Importance sampling | "ถ่วงน้ำหนัก sample ใหม่" | ประมาณค่าคาดหมายภายใต้ $p(x)$ โดยใช้ sample จาก $q(x)$ แล้วถ่วงน้ำหนักแต่ละ sample ด้วย $p(x)/q(x)$ เป็นหัวใจของ PPO ใน RL |
| Monte Carlo | "หาค่าเฉลี่ยของการสุ่ม" | ประมาณ integral เป็นค่าเฉลี่ยของ sample error เป็น $O(1/\sqrt{N})$ ไม่ขึ้นกับจำนวนมิติ |
| MCMC | "random walk ที่ลู่เข้า" | สร้าง Markov chain ที่มี stationary distribution เป็น target Metropolis-Hastings คืออัลกอริทึมพื้นฐาน |
| Metropolis-Hastings | "ขึ้นเขาได้เสมอ ลงเขาได้บางครั้ง" | เสนอการเคลื่อนที่ แล้วยอมรับตามอัตราส่วน density detailed balance รับประกันการลู่เข้าสู่ target distribution |
| Gibbs sampling | "ทีละตัวแปร" | อัปเดตแต่ละตัวแปรจาก conditional distribution โดยคงตัวแปรอื่นไว้ อัตราการยอมรับ 100% |
| Temperature | "ปุ่มปรับความมั่นใจ" | หาร logits ด้วย $T$ ก่อนส่งเข้า softmax $T<1$ ทำให้คมขึ้น (มั่นใจมากขึ้น) ส่วน $T>1$ ทำให้แบนลง (หลากหลายขึ้น) |
| Top-k sampling | "เก็บ k อันดับแรก" | ตั้งค่า token ทุกตัวนอกจาก $k$ ตัวที่มีความน่าจะเป็นสูงสุดให้เป็นศูนย์ normalize ใหม่ แล้วสุ่ม ขนาดของชุดตัวเลือกคงที่ |
| Nucleus sampling (top-p) | "เก็บตัวที่น่าจะเป็นไปได้" | เก็บชุด token ที่เล็กที่สุดซึ่งความน่าจะเป็นสะสมเกิน $p$ ขนาดของชุดตัวเลือกปรับตามสถานการณ์ |
| Reparameterization trick | "ย้ายการสุ่มออกไปข้างนอก" | เขียน $z = \mu + \sigma \epsilon$ โดยที่ $\epsilon \sim \mathcal{N}(0,1)$ ทำให้การสุ่มสามารถ differentiate ได้ จำเป็นอย่างยิ่งสำหรับการเทรน VAE |
| Gumbel-Softmax | "การสุ่ม categorical แบบนุ่ม" | การประมาณแบบ differentiable ของการสุ่ม categorical โดยใช้ Gumbel noise + softmax กับ temperature |
| Stratified sampling | "บังคับให้ครอบคลุม" | แบ่ง sample space เป็นชั้น (strata) แล้วสุ่มจากแต่ละชั้น ให้ variance ต่ำกว่า Monte Carlo แบบธรรมดาเสมอ |
| Burn-in | "ช่วงวอร์มอัพ" | sample ของ MCMC ช่วงแรกที่ถูกทิ้งก่อน chain จะถึง stationary distribution |
| Detailed balance | "เงื่อนไข reversibility" | $p(x) T(x \to y) = p(y) T(y \to x)$ เป็นเงื่อนไขเพียงพอให้ $p$ เป็น stationary distribution ของ Markov chain |
| Diffusion sampling | "การลดสัญญาณรบกวนทีละขั้น" | สร้างข้อมูลโดยเริ่มจาก noise แล้วใช้ขั้นตอนการลด noise ที่เรียนรู้มา แต่ละขั้นคือการสุ่มแบบมีเงื่อนไขหนึ่งครั้ง |

## อ่านเพิ่มเติม (Further Reading)

- [Holbrook (2023): The Metropolis-Hastings Algorithm](https://arxiv.org/abs/2304.07010) - บทแนะนำเชิงลึกเกี่ยวกับรากฐานของ MCMC
- [Jang, Gu, Poole (2017): Categorical Reparameterization with Gumbel-Softmax](https://arxiv.org/abs/1611.01144) - บทความต้นฉบับของ Gumbel-Softmax
- [Holtzman et al. (2020): The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751) - บทความเรื่อง nucleus (top-p) sampling
- [Kingma & Welling (2014): Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114) - บทความ VAE ที่แนะนำ reparameterization trick
- [Ho, Jain, Abbeel (2020): Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) - DDPM เชื่อมโยง sampling กับการสร้างภาพ
