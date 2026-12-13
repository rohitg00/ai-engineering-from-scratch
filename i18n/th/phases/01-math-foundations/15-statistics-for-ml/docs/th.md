# สถิติสำหรับ Machine Learning (Statistics for Machine Learning)

> สถิติคือสิ่งที่บอกคุณว่าโมเดลของคุณใช้ได้จริงหรือแค่โชคดี

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 1, Lessons 06 (Probability and Distributions), 07 (Bayes' Theorem)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณสถิติเชิงพรรณนา, correlation แบบ Pearson/Spearman และ covariance matrix ตั้งแต่ศูนย์
- ทำ hypothesis test (t-test, chi-squared) และตีความ p-value กับ confidence interval ให้ถูกต้อง
- ใช้ bootstrap resampling สร้าง confidence interval ให้ metric ใดก็ได้โดยไม่ต้องตั้งสมมติฐานเรื่องการแจกแจง
- แยกความแตกต่างระหว่าง statistical significance กับ practical significance ด้วย effect size

## ปัญหา (The Problem)

คุณเทรนโมเดลสองตัว โมเดล A ได้ 0.87 บน test set ส่วนโมเดล B ได้ 0.89 คุณจึง deploy โมเดล B แล้วสามสัปดาห์ต่อมา metric ใน production แย่กว่าเดิม เกิดอะไรขึ้น

โมเดล B ไม่ได้ดีกว่าโมเดล A จริง ส่วนต่าง 0.02 นั้นเป็นแค่ noise อาจเป็นเพราะ test set เล็กเกินไป variance สูงเกินไป หรือทั้งสองอย่าง สุดท้ายคุณก็ deploy ความบังเอิญที่ปลอมตัวเป็นการพัฒนา

เรื่องแบบนี้เกิดขึ้นบ่อยมาก เช่น leaderboard ของ Kaggle พลิกกลับ, งานวิจัยที่ทำซ้ำแล้วได้ผลไม่เหมือนเดิม, หรือ A/B test ที่ประกาศผู้ชนะจากตัวอย่างแค่ไม่กี่ร้อยชิ้น สาเหตุหลักเหมือนกันทุกครั้ง คือมีคนข้ามขั้นตอนสถิติไป

สถิติให้เครื่องมือที่ใช้แยกสัญญาณออกจาก noise มันบอกคุณว่าความต่างนั้นเป็นของจริงหรือไม่ คุณควรมั่นใจแค่ไหน และต้องมีข้อมูลเท่าไรก่อนที่จะเชื่อผลลัพธ์ได้ทุก ML pipeline ทุกการเปรียบเทียบโมเดล และทุกการทดลองต้องใช้สถิติ ถ้าไม่มีสถิติ ก็เท่ากับกำลังเดาอยู่
## แนวคิด (The Concept)

### สถิติเชิงพรรณนา: การสรุปข้อมูลของคุณ

ก่อนจะสร้างโมเดลใด คุณต้องรู้ก่อนว่าข้อมูลหน้าตาเป็นอย่างไร สถิติเชิงพรรณนาจะบีบอัดชุดข้อมูลให้เหลือตัวเลขไม่กี่ตัวที่บอกรูปร่างของข้อมูลได้

**ค่าวัดแนวโน้มเข้าสู่ส่วนกลาง** ตอบคำถามว่า "ตรงกลางอยู่ที่ไหน?"

```
Mean:   sum of all values / count
        mu = (1/n) * sum(x_i)

Median: middle value when sorted
        Robust to outliers. If you have [1, 2, 3, 4, 1000], the mean is 202
        but the median is 3.

Mode:   most frequent value
        Useful for categorical data. For continuous data, rarely informative.
```

ค่าเฉลี่ย (mean) คือจุดสมดุล ส่วนค่ามัธยฐาน (median) คือจุดที่แบ่งข้อมูลครึ่งหนึ่ง เมื่อสองค่านี้ห่างกัน แสดงว่าการกระจายของข้อมูลเบ้ ข้อมูลรายได้มักมี $\text{mean} \gg \text{median}$ (เบ้ขวาจากมหาเศรษฐี) ส่วนการกระจายของ loss ระหว่างการเทรนมักมี $\text{mean} \ll \text{median}$ (เบ้ซ้ายจากตัวอย่างที่ง่ายเกินไป)

**ค่าวัดการกระจาย** ตอบคำถามว่า "ข้อมูลกระจายตัวมากน้อยแค่ไหน?"

```
Variance:   average squared deviation from the mean
            sigma^2 = (1/n) * sum((x_i - mu)^2)

Standard deviation:  square root of variance
                     sigma = sqrt(sigma^2)
                     Same units as the data, so more interpretable.

Range:      max - min
            Sensitive to outliers. Almost never useful alone.

IQR:        Q3 - Q1 (interquartile range)
            The range of the middle 50% of the data.
            Robust to outliers. Used for box plots and outlier detection.
```

**เปอร์เซ็นไทล์ (percentile)** แบ่งข้อมูลที่เรียงลำดับแล้วออกเป็น 100 ส่วนเท่าๆ กัน เปอร์เซ็นไทล์ที่ 25 (Q1) หมายความว่ามีค่าข้อมูล 25% อยู่ต่ำกว่าจุดนี้ เปอร์เซ็นไทล์ที่ 50 คือค่ามัธยฐาน เปอร์เซ็นไทล์ที่ 75 คือ Q3

```
For latency monitoring:
  P50 = median latency        (typical user experience)
  P95 = 95th percentile       (bad but not worst case)
  P99 = 99th percentile       (tail latency, often 10x the median)
```

ใน ML คุณต้องสนใจเปอร์เซ็นไทล์กับ latency ของ inference การกระจายของค่าความมั่นใจในการทำนาย และการทำความเข้าใจการกระจายของ error โมเดลที่มี error เฉลี่ยต่ำแต่ P99 error แย่มาก อาจใช้ไม่ได้เลยกับแอปพลิเคชันที่เกี่ยวข้องกับความปลอดภัย

**สถิติของตัวอย่างเทียบกับประชากร** เมื่อคำนวณ variance จากตัวอย่าง ให้หารด้วย $(n-1)$ แทนที่จะหารด้วย $n$ นี่คือ Bessel's correction ซึ่งชดเชยข้อเท็จจริงที่ว่า sample mean ไม่ใช่ค่าเฉลี่ยจริงของประชากร ถ้าใช้ $n$ เป็นตัวหาร คุณจะประมาณ variance จริงต่ำกว่าความเป็นจริงอย่างเป็นระบบ แต่ถ้าใช้ $(n-1)$ ค่าประมาณที่ได้จะไม่มีความเอนเอียง

```math
\begin{aligned}
\text{Population variance:} \quad \sigma^2 &= \frac{1}{N} \sum (x_i - \mu)^2 \\
\text{Sample variance:} \quad s^2 &= \frac{1}{n-1} \sum (x_i - \bar{x})^2
\end{aligned}
```

ในทางปฏิบัติ: ถ้า $n$ มีค่ามาก (หลักพันตัวอย่าง) ความต่างนี้แทบไม่มีนัยสำคัญ แต่ถ้า $n$ มีค่าน้อย (หลักสิบตัวอย่าง) ความต่างนี้จะมีผล

### Correlation: ตัวแปรเคลื่อนที่ไปด้วยกันอย่างไร

Correlation วัดความแรงและทิศทางของความสัมพันธ์เชิงเส้นระหว่างตัวแปรสองตัว

**ค่าสัมประสิทธิ์สหสัมพันธ์ของ Pearson** วัดความสัมพันธ์เชิงเส้น:

```
r = sum((x_i - x_bar)(y_i - y_bar)) / (n * s_x * s_y)

r = +1:  perfect positive linear relationship
r = -1:  perfect negative linear relationship
r =  0:  no linear relationship (but there might be a nonlinear one!)

Range: [-1, 1]
```

Pearson สมมติว่าความสัมพันธ์เป็นเชิงเส้น และตัวแปรทั้งสองมีการแจกแจงใกล้เคียงปกติ มันไวต่อ outlier จุดสุดโต่งเพียงจุดเดียวสามารถดึง $r$ จาก 0.1 ไปเป็น 0.9 ได้

**Spearman rank correlation** วัดความสัมพันธ์แบบ monotonic:

```
1. Replace each value with its rank (1, 2, 3, ...)
2. Compute Pearson correlation on the ranks

Spearman catches any monotonic relationship, not just linear.
If y = x^3, Pearson gives r < 1 but Spearman gives rho = 1.
```

**ควรใช้แต่ละแบบเมื่อไหร่:**

```
Pearson:    Both variables are continuous and roughly normal.
            You care about the linear relationship specifically.
            No extreme outliers.

Spearman:   Ordinal data (rankings, ratings).
            Data is not normally distributed.
            You suspect a monotonic but not linear relationship.
            Outliers are present.
```

**กฎเหล็ก:** correlation ไม่ได้หมายความว่าเป็นเหตุเป็นผลกัน ยอดขายไอศกรีมกับจำนวนผู้เสียชีวิตจากการจมน้ำมี correlation กันเพราะทั้งสองค่าเพิ่มขึ้นในฤดูร้อน accuracy ของโมเดลและจำนวน parameters ก็มี correlation กันเช่นกัน แต่การเพิ่ม parameters ไม่ได้ทำให้ accuracy ดีขึ้นโดยอัตโนมัติ (ดู: overfitting)

### เมทริกซ์ Covariance

Covariance ระหว่างตัวแปรสองตัววัดว่าทั้งสองแปรผันไปด้วยกันอย่างไร:

```
Cov(X, Y) = (1/n) * sum((x_i - x_bar)(y_i - y_bar))

Cov(X, Y) > 0:  X and Y tend to increase together
Cov(X, Y) < 0:  when X increases, Y tends to decrease
Cov(X, Y) = 0:  no linear co-movement
```

สำหรับ features จำนวน $d$ ตัว เมทริกซ์ covariance $C$ จะเป็นเมทริกซ์ขนาด $d \times d$ โดยที่ $C[i][j] = \mathop{\mathrm{Cov}}(\text{feature}_i, \text{feature}_j)$ ส่วนสมาชิกบนแนวทแยง $C[i][i]$ คือ variance ของแต่ละ feature

```
C = | Var(x1)      Cov(x1,x2)  Cov(x1,x3) |
    | Cov(x2,x1)  Var(x2)      Cov(x2,x3) |
    | Cov(x3,x1)  Cov(x3,x2)  Var(x3)     |

Properties:
  - Symmetric: C[i][j] = C[j][i]
  - Positive semi-definite: all eigenvalues >= 0
  - Diagonal = variances
  - Off-diagonal = covariances
```

**ความเชื่อมโยงกับ PCA** PCA ทำ eigendecomposition กับเมทริกซ์ covariance eigenvectors คือ principal components (ทิศทางที่มี variance มากที่สุด) ส่วน eigenvalues บอกว่าแต่ละ component จับ variance ได้มากแค่ไหน สิ่งนี้คือสิ่งที่บทเรียนที่ 10 ครอบคลุมไปแล้ว แต่ตอนนี้คุณจะเห็นว่าทำไมเมทริกซ์ covariance จึงเป็นสิ่งที่เหมาะจะ decompose: มันเข้ารหัสความสัมพันธ์เชิงเส้นแบบคู่ทั้งหมดในข้อมูลของคุณ

**ความเชื่อมโยงกับ correlation** เมทริกซ์ correlation คือเมทริกซ์ covariance ของตัวแปรที่ถูก standardize แล้ว (แต่ละตัวหารด้วยส่วนเบี่ยงเบนมาตรฐานของมันเอง) Correlation ทำให้ covariance อยู่ในรูปมาตรฐาน จึงทำให้ทุกค่าอยู่ในช่วง $[-1, 1]$

### การทดสอบสมมติฐาน

การทดสอบสมมติฐานคือกรอบแนวคิดสำหรับการตัดสินใจภายใต้ความไม่แน่นอน คุณเริ่มจากข้อความที่ต้องการทดสอบ เก็บข้อมูล แล้วตรวจสอบว่าข้อมูลสอดคล้องกับข้อความนั้นหรือไม่

**การตั้งค่า:**

```
Null hypothesis (H0):        the default assumption, usually "no effect"
Alternative hypothesis (H1): what you are trying to show

Example:
  H0: Model A and Model B have the same accuracy
  H1: Model B has higher accuracy than Model A
```

**p-value** คือความน่าจะเป็นที่จะเจอข้อมูลที่สุดโต่งเท่ากับหรือมากกว่าที่สังเกตได้ เมื่อสมมติว่า H0 เป็นจริง มันไม่ใช่ความน่าจะเป็นที่ H0 จะเป็นจริง นี่คือความเข้าใจผิดที่พบบ่อยที่สุดในสถิติ

```
p-value = P(data this extreme | H0 is true)

If p-value < alpha (typically 0.05):
    Reject H0. The result is "statistically significant."
If p-value >= alpha:
    Fail to reject H0. You do not have enough evidence.
    This does NOT mean H0 is true.
```

**Confidence interval** ให้ช่วงของค่าที่เป็นไปได้สำหรับพารามิเตอร์:

```
95% confidence interval for the mean:
    x_bar +/- z * (s / sqrt(n))

where z = 1.96 for 95% confidence

Interpretation: if you repeated this experiment many times, 95% of the
computed intervals would contain the true mean. It does NOT mean there
is a 95% probability the true mean is in this specific interval.
```

ความกว้างของ confidence interval บอกถึงความแม่นยำ ช่วงที่กว้างหมายถึงความไม่แน่นอนสูง ช่วงที่แคบหมายถึงค่าประมาณของคุณแม่นยำ (แต่ไม่จำเป็นต้องถูกต้อง ถ้าข้อมูลมีความเอนเอียง)

### t-test

t-test เปรียบเทียบค่าเฉลี่ย ซึ่งมีหลายแบบ

**One-sample t-test:** ค่าเฉลี่ยของประชากรต่างจากค่าที่ตั้งสมมติฐานไว้หรือไม่?

```math
\begin{aligned}
t &= \frac{\bar{x} - \mu_0}{s / \sqrt{n}} \\[4pt]
\text{degrees of freedom} &= n - 1
\end{aligned}
```

**Two-sample t-test (independent):** ค่าเฉลี่ยของสองกลุ่มต่างกันหรือไม่?

```
t = (x_bar_1 - x_bar_2) / sqrt(s1^2/n1 + s2^2/n2)

This is Welch's t-test, which does not assume equal variances.
Always use Welch's unless you have a specific reason for equal variances.
```

**Paired t-test:** ใช้เมื่อการวัดผลมาเป็นคู่ (โมเดลเดียวกันถูกประเมินบน data split เดียวกัน):

```
Compute d_i = x_i - y_i for each pair
Then run a one-sample t-test on the d_i values against mu_0 = 0
```

ใน ML paired t-test เป็นที่นิยม คุณรันทั้งสองโมเดลบน cross-validation fold เดิม 10 fold แล้วเปรียบเทียบคะแนนเป็นคู่ๆ

### การทดสอบ Chi-squared

การทดสอบ chi-squared ตรวจว่าความถี่ที่สังเกตได้สอดคล้องกับความถี่ที่คาดหวังหรือไม่ มีประโยชน์กับข้อมูลเชิงหมวดหมู่

```
chi^2 = sum((observed - expected)^2 / expected)

Example: does a language model's output distribution match the
training distribution across categories?

Category    Observed   Expected
Positive       120        100
Negative        80        100
chi^2 = (120-100)^2/100 + (80-100)^2/100 = 4 + 4 = 8

With 1 degree of freedom, chi^2 = 8 gives p < 0.005.
The difference is significant.
```

### A/B Testing สำหรับโมเดล ML

A/B testing ใน ML ไม่เหมือนกับ A/B testing บนเว็บ การเปรียบเทียบโมเดลมีความท้าทายเฉพาะตัว:

```
1. Same test set:    Both models must be evaluated on identical data.
                     Different test sets make comparison meaningless.

2. Multiple metrics: Accuracy alone is not enough. You need precision,
                     recall, F1, latency, and fairness metrics.

3. Variance:         Use cross-validation or bootstrap to estimate
                     the variance of each metric, not just point estimates.

4. Data leakage:     If the test set was used during model selection,
                     your comparison is biased. Hold out a final test set.
```

**ขั้นตอน:**

```
1. Define your metric and significance level (alpha = 0.05)
2. Run both models on the same k-fold cross-validation splits
3. Collect paired scores: [(a1, b1), (a2, b2), ..., (ak, bk)]
4. Compute differences: d_i = b_i - a_i
5. Run a paired t-test on the differences
6. Check: is the mean difference significantly different from 0?
7. Compute a confidence interval for the mean difference
8. Compute effect size (Cohen's d) to judge practical significance
```

### Statistical Significance เทียบกับ Practical Significance

ผลลัพธ์อาจมีนัยสำคัญทางสถิติแต่ไร้ความหมายในทางปฏิบัติ เมื่อมีข้อมูลมากพอ ความต่างเล็กน้อยก็จะกลายเป็นมีนัยสำคัญทางสถิติได้

```
Example:
  Model A accuracy: 0.9234
  Model B accuracy: 0.9237
  n = 1,000,000 test samples
  p-value = 0.001

Statistically significant? Yes.
Practically significant? A 0.03% improvement is not worth the
engineering cost of deploying a new model.
```

**Effect size** วัดขนาดของความต่างโดยไม่ขึ้นกับขนาดตัวอย่าง:

```math
\begin{aligned}
\text{Cohen's } d &= \frac{\text{mean}_1 - \text{mean}_2}{\text{pooled\_std}} \\[4pt]
d &= 0.2: \quad \text{small effect} \\
d &= 0.5: \quad \text{medium effect} \\
d &= 0.8: \quad \text{large effect}
\end{aligned}
```

ควรรายงานทั้ง p-value และ effect size เสมอ p-value บอกว่าความต่างนั้นเป็นของจริงหรือไม่ ส่วน effect size บอกว่าความต่างนั้นสำคัญหรือไม่

### ปัญหาการเปรียบเทียบหลายครั้ง (Multiple Comparison Problem)

เมื่อคุณทดสอบหลายสมมติฐาน บางอันจะ "มีนัยสำคัญ" โดยบังเอิญ ถ้าคุณทดสอบ 20 อย่างที่ระดับ $\alpha = 0.05$ คุณจะคาดว่าจะได้ false positive 1 ครั้ง แม้ไม่มีอะไรเป็นจริงเลยก็ตาม

```
P(at least one false positive) = 1 - (1 - alpha)^m

m = 20 tests, alpha = 0.05:
P(false positive) = 1 - 0.95^20 = 0.64

You have a 64% chance of at least one false positive.
```

**Bonferroni correction:** หาร $\alpha$ ด้วยจำนวนการทดสอบ

```
Adjusted alpha = alpha / m = 0.05 / 20 = 0.0025

Only reject H0 if p-value < 0.0025.
Conservative but simple. Works when tests are independent.
```

ใน ML ประเด็นนี้สำคัญเมื่อคุณเปรียบเทียบโมเดลข้ามหลาย metric ทดสอบ hyperparameter configuration จำนวนมาก หรือประเมินบนหลาย dataset

### วิธี Bootstrap

Bootstrapping ประมาณการแจกแจงของการสุ่มของสถิติหนึ่งๆ โดยการสุ่มข้อมูลของคุณซ้ำแบบใส่คืน ไม่ต้องตั้งสมมติฐานใดๆ เกี่ยวกับการแจกแจงพื้นฐาน

**อัลกอริทึม:**

```
1. You have n data points
2. Draw n samples WITH replacement (some points appear multiple times,
   some not at all)
3. Compute your statistic on this bootstrap sample
4. Repeat B times (typically B = 1000 to 10000)
5. The distribution of bootstrap statistics approximates the
   sampling distribution
```

**Bootstrap confidence interval (วิธี percentile):**

```
Sort the B bootstrap statistics
95% CI = [2.5th percentile, 97.5th percentile]
```

**ทำไม bootstrap จึงสำคัญสำหรับ ML:**

```
- Test set accuracy is a point estimate. Bootstrap gives you
  confidence intervals.
- You cannot assume metric distributions are normal (especially
  for AUC, F1, precision at k).
- Bootstrap works for ANY statistic: median, ratio of two means,
  difference in AUC between two models.
- No closed-form formula needed.
```

**Bootstrap สำหรับการเปรียบเทียบโมเดล:**

```
1. You have predictions from Model A and Model B on the same test set
2. For each bootstrap iteration:
   a. Resample test indices with replacement
   b. Compute metric_A and metric_B on the resampled set
   c. Store diff = metric_B - metric_A
3. 95% CI for the difference:
   [2.5th percentile of diffs, 97.5th percentile of diffs]
4. If the CI does not contain 0, the difference is significant
```

วิธีนี้ทนทานกว่า paired t-test เพราะไม่ต้องตั้งสมมติฐานเกี่ยวกับการแจกแจง

### Parametric เทียบกับ Non-parametric Tests

**Parametric tests** สมมติการแจกแจงแบบเฉพาะเจาะจง (มักเป็นการแจกแจงปกติ):

```
t-test:         assumes normally distributed data (or large n by CLT)
ANOVA:          assumes normality and equal variances
Pearson r:      assumes bivariate normality
```

**Non-parametric tests** ไม่ตั้งสมมติฐานเกี่ยวกับการแจกแจง:

```
Mann-Whitney U:     compares two groups (replaces independent t-test)
Wilcoxon signed-rank: compares paired data (replaces paired t-test)
Spearman rho:       correlation on ranks (replaces Pearson)
Kruskal-Wallis:     compares multiple groups (replaces ANOVA)
```

**ควรใช้ non-parametric เมื่อไหร่:**

```
- Small sample size (n < 30) and data is clearly non-normal
- Ordinal data (ratings, rankings)
- Heavy outliers you cannot remove
- Skewed distributions
```

**ควรใช้ parametric เมื่อไหร่:**

```
- Large sample size (CLT makes the test statistic approximately normal)
- Data is roughly symmetric without extreme outliers
- More statistical power (better at detecting real differences)
```

ในการทดลอง ML คุณมักมี $n$ จำนวนน้อย (5 หรือ 10 cross-validation fold) ดังนั้น non-parametric test อย่าง Wilcoxon signed-rank มักเหมาะกว่า t-test

### Central Limit Theorem: ผลกระทบในทางปฏิบัติ

CLT กล่าวว่าการแจกแจงของค่าเฉลี่ยตัวอย่างจะเข้าใกล้การแจกแจงปกติเมื่อ $n$ เพิ่มขึ้น ไม่ว่าการแจกแจงของประชากรเดิมจะเป็นแบบใดก็ตาม

```
If X_1, X_2, ..., X_n are iid with mean mu and variance sigma^2:

    X_bar ~ Normal(mu, sigma^2 / n)    as n -> infinity

Works for n >= 30 in most cases.
For highly skewed distributions, you might need n >= 100.
```

**ทำไมเรื่องนี้จึงสำคัญสำหรับ ML:**

```
1. Justifies confidence intervals and t-tests on aggregated metrics
2. Explains why averaging over cross-validation folds gives stable
   estimates even when individual folds vary wildly
3. Mini-batch gradient descent works because the average gradient
   over a batch approximates the true gradient (CLT in action)
4. Ensemble methods: averaging predictions from many models gives
   more stable output than any single model
```

**สิ่งที่ CLT ไม่ได้ทำ:**

```
- Does NOT make your data normal. It makes the MEAN of samples normal.
- Does NOT work for heavy-tailed distributions with infinite variance
  (Cauchy distribution).
- Does NOT apply to dependent data (time series without correction).
```

### ข้อผิดพลาดทางสถิติที่พบบ่อยในงานวิจัย ML

1. **ทดสอบบน training set** รับประกันว่าจะเกิด overfitting ให้แยกข้อมูลที่โมเดลไม่เคยเห็นระหว่างการเทรนไว้เสมอ

2. **ไม่มี confidence interval** การรายงานตัวเลข accuracy เพียงตัวเดียวโดยไม่บอกความไม่แน่นอนทำให้ผลลัพธ์ทำซ้ำไม่ได้และตรวจสอบไม่ได้

3. **ละเลย multiple comparisons** การทดสอบ 50 configuration แล้วรายงานอันที่ดีที่สุดโดยไม่มีการแก้ไข ทำให้อัตรา false positive สูงเกินจริง

4. **สับสนระหว่างนัยสำคัญทางสถิติกับนัยสำคัญเชิงปฏิบัติ** p-value 0.001 บนการปรับปรุง accuracy 0.01% ไม่มีความหมายอะไร

5. **ใช้ accuracy กับข้อมูลที่ไม่สมดุล** accuracy 99% บน dataset ที่มี negative class 99% แปลว่าโมเดลไม่ได้เรียนรู้อะไรเลย ให้ใช้ precision, recall, F1 หรือ AUC แทน

6. **เลือกรายงานเฉพาะ metric ที่ได้ผลดี** การรายงานเฉพาะ metric ที่โมเดลของคุณชนะ การประเมินอย่างซื่อตรงต้องรายงาน metric ที่เกี่ยวข้องทั้งหมด

7. **ข้อมูลรั่วข้าม train/test split** เช่น normalize ก่อนแบ่งข้อมูล หรือใช้ข้อมูลในอนาคตเพื่อทำนายอดีต

8. **test set เล็กโดยไม่มีการประเมิน variance** การประเมินบน 100 ตัวอย่างแล้วอ้างว่าปรับปรุงได้ 2% เป็นแค่ noise ไม่ใช่สัญญาณที่มีความหมาย

9. **สมมติว่าข้อมูลเป็นอิสระต่อกันทั้งที่จริงไม่ใช่** เช่น ภาพทางการแพทย์จากผู้ป่วยคนเดียวกัน หรือหลายประโยคจากเอกสารเดียวกัน การสังเกตภายในกลุ่มเดียวกันมี correlation กัน

10. **P-hacking** ลองการทดสอบ subset หรือเกณฑ์การตัดข้อมูลออกต่างๆ ไปเรื่อยๆ จนกว่าจะได้ $p < 0.05$ ผลลัพธ์นั้นเป็นเพียงสิ่งประดิษฐ์จากการค้นหา

## ลงมือสร้าง (Building It)

คุณจะเขียนสิ่งต่อไปนี้:

1. **สถิติเชิงพรรณนาตั้งแต่ศูนย์** (mean, median, mode, standard deviation, percentile, IQR)
2. **ฟังก์ชัน correlation** (Pearson และ Spearman รวมถึงเมทริกซ์ covariance)
3. **การทดสอบสมมติฐาน** (one-sample t-test, two-sample t-test, chi-squared test)
4. **Bootstrap confidence interval** (ใช้ได้กับสถิติใดก็ได้ ไม่ต้องตั้งสมมติฐานใดๆ)
5. **ตัวจำลอง A/B test** (สร้างข้อมูล ทดสอบ แล้วตรวจสอบ Type I และ Type II error)
6. **ตัวอย่างสาธิต statistical เทียบกับ practical significance** (แสดงให้เห็นว่า $n$ ที่ใหญ่ทำให้ทุกอย่างกลายเป็น "มีนัยสำคัญ")

ทั้งหมดตั้งแต่ศูนย์ โดยใช้เฉพาะ `math` และ `random` ไม่ใช้ numpy ไม่ใช้ scipy

```figure
f3-bootstrap-resample
```
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คำนิยาม |
|---|---|
| Mean | ผลรวมของค่าหารด้วยจำนวนค่า ไวต่อ outliers |
| Median | ค่ากลางของข้อมูลที่เรียงลำดับแล้ว ไม่ไวต่อ outliers |
| Standard deviation | รากที่สองของ variance วัดการกระจายในหน่วยเดิมของข้อมูล |
| Percentile | ค่าที่ข้อมูลต่ำกว่านั้นเป็นจำนวนร้อยละที่กำหนด |
| IQR | Interquartile range คือ Q3 ลบ Q1 วัดการกระจายของ 50% ตรงกลาง |
| Pearson correlation | วัดความสัมพันธ์เชิงเส้นระหว่างตัวแปรสองตัว มีค่าอยู่ในช่วง $[-1, 1]$ |
| Spearman correlation | วัดความสัมพันธ์เชิงโมโนโทนิกโดยใช้ rank |
| Covariance matrix | เมทริกซ์ของ covariance คู่ระหว่าง feature ทั้งหมด |
| Null hypothesis | สมมติฐานเริ่มต้นว่าไม่มีผลหรือไม่มีความแตกต่าง |
| p-value | ความน่าจะเป็นที่จะได้ข้อมูลที่สุดโต่งขนาดนี้ เมื่อ null hypothesis เป็นจริง |
| Confidence interval | ช่วงของค่าที่เป็นไปได้สำหรับ parameter ที่ระดับความเชื่อมั่นที่กำหนด |
| t-test | ทดสอบว่าค่าเฉลี่ยต่างกันอย่างมีนัยสำคัญหรือไม่ ใช้ t-distribution |
| Chi-squared test | ทดสอบว่าความถี่ที่สังเกตได้ต่างจากความถี่ที่คาดหวังหรือไม่ |
| Effect size | ขนาดของความแตกต่าง ไม่ขึ้นกับขนาดตัวอย่าง Cohen's d เป็นที่นิยม |
| Bonferroni correction | หารเกณฑ์นัยสำคัญด้วยจำนวน test เพื่อควบคุม false positive |
| Bootstrap | การ resample แบบมีการใส่คืนเพื่อประมาณ sampling distribution |
| Type I error | False positive คือการปฏิเสธ H0 ทั้งที่ H0 เป็นจริง |
| Type II error | False negative คือการไม่ปฏิเสธ H0 ทั้งที่ H0 เป็นเท็จ |
| Statistical power | ความน่าจะเป็นที่จะปฏิเสธ H0 ที่เป็นเท็จได้อย่างถูกต้อง Power = 1 ลบอัตรา Type II error |
| Central limit theorem | ค่าเฉลี่ยของ sample จะลู่เข้าสู่การแจกแจงปกติเมื่อขนาดตัวอย่างเพิ่มขึ้น |
| Parametric test | สมมติการแจกแจงเฉพาะของข้อมูล (มักเป็นการแจกแจงปกติ) |
| Non-parametric test | ไม่มีข้อสมมติเกี่ยวกับการแจกแจง ทำงานกับ rank หรือ sign |
