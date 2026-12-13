# การมอนิเตอร์โมเดลใน Production — Data Drift และ Concept Drift (Monitoring Models in Production — Data Drift and Concept Drift)

> โมเดลที่ deploy แล้วจะล้มเหลวโดยไม่มีข้อความ error ใดๆ มันยังคงคืนค่า score ออกมาตามปกติ ขณะที่โลกค่อยๆ ห่างออกไปจากข้อมูลที่ใช้เทรน และมีเพียงการมอนิเตอร์เท่านั้นที่จะเผยช่องว่างนี้ให้เห็น

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 2, Lessons 09 (Model Evaluation), 16 (Anomaly Detection), and 19 (ML System Design)
**Time:** ~110 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เลือกสัญญาณสำหรับการมอนิเตอร์ใน 4 ระดับ ได้แก่ สุขภาพของระบบ inputs, predictions และ outcomes
- แยกความแตกต่างระหว่าง covariate drift, prior drift และ concept drift ตามส่วนของ joint distribution ที่เปลี่ยนไป
- เขียน Population Stability Index, สถิติ two-sample Kolmogorov-Smirnov และการทดสอบ chi-square ตั้งแต่ศูนย์
- เปรียบเทียบ reference window แบบคงที่กับ current window แบบเลื่อน และอธิบายว่าขนาดของ window ส่งผลต่อ noise และความล่าช้าอย่างไร
- ออกแบบนโยบายการแจ้งเตือนที่ลด false alarm ด้วย effect size, การแก้ไขการทดสอบหลายครั้ง (multiple-testing correction) และกฎการคงอยู่ของสัญญาณ (persistence rule)
- ตัดสินใจว่า drift ประเภทใดต้องเทรนใหม่, ประเภทใดต้องการ label ใหม่ และประเภทใดไม่ต้องดำเนินการใดๆ

## ปัญหา (The Problem)

โมเดลประเมินความเสี่ยงของการชำระเงินตัวหนึ่งเปิดใช้งานด้วยความแม่นยำ 95 เปอร์เซ็นต์ สองเดือนต่อมา แคมเปญการตลาดดึงดูดผู้ใช้แอปที่มียอดตะกร้าสินค้าใหญ่ขึ้น อีกสี่เดือนต่อมา มิจฉาชีพเปลี่ยนวิธีการ และการชำระเงินที่เคยปลอดภัยเริ่มกลายเป็นการคืนเงินผ่าน chargeback

บริการโมเดลยังคงตอบกลับ HTTP 200 ทุกคำขอตลอดช่วงเวลาทั้งหมดนี้ latency อยู่ในระดับปกติ และ log ก็ไม่แสดง error ใดๆ สัญญาณแรกของปัญหาคือรายงานการเงินเรื่อง chargeback ซึ่งมาถึงหลายสัปดาห์หลังจากความเสียหายเกิดขึ้นแล้ว

การมอนิเตอร์ซอฟต์แวร์ตรวจสอบว่าบริการตอบสนองได้หรือไม่ ส่วนการมอนิเตอร์โมเดลตรวจสอบว่าคำตอบยังถูกต้องอยู่หรือไม่ และข้อมูลยังดูเหมือนข้อมูลที่ใช้เทรนโมเดลอยู่หรือไม่ บทเรียนนี้จะสร้างสถิติ window และนโยบายการแจ้งเตือนสำหรับงานชิ้นที่สองนี้ คุณจะรันทั้งหมดบน synthetic stream ที่ฉีดการเปลี่ยนแปลงสองอย่างเข้าไป แล้วดูว่าตัวมอนิเตอร์ใดตอบสนองต่อการเปลี่ยนแปลงใด
## แนวคิด (The Concept)

### สิ่งที่ต้องมอนิเตอร์

มอนิเตอร์สี่ชั้น สามชั้นแรกให้สัญญาณเตือนล่วงหน้า มีเพียงชั้นที่สี่เท่านั้นที่วัดความถูกต้อง และผลมาถึงช้า

| ชั้น | สัญญาณ | ได้เมื่อใด | คำถามที่ตอบ |
|---|---|---|---|
| System health | latency p50 และ p99, error rate, throughput, memory | ทันที | service ตอบสนองหรือไม่ |
| Input | การแจกแจงของแต่ละ feature, อัตราค่าที่หายไป, schema, category ใหม่ | ทันที | ข้อมูลจริงหน้าตาเหมือนข้อมูลสำหรับเทรนหรือไม่ |
| Prediction | การแจกแจงของ score, positive rate, สัดส่วนของคำตอบ default | ทันที | โมเดลยังทำงานเหมือนเดิมหรือไม่ |
| Outcome | accuracy, precision, calibration, business metric | หลังจากที่ label มาถึงล่าช้า | โมเดลยังถูกต้องอยู่หรือไม่ |

การมอนิเตอร์ input เป็นหัวข้อหลักของบทนี้ เพราะใช้งานได้ก่อนที่ label จะมาถึง แต่ก็มีข้อจำกัดที่เดโมจะแสดงให้เห็น คือบางการเปลี่ยนแปลงไม่ได้แตะต้อง input เลย

### Drift สามแบบ

เขียน joint distribution ของ input `x` และ label `y` ได้สองวิธี:

```math
P(x, y) = P(x) \cdot P(y \mid x) = P(y) \cdot P(x \mid y)
```

drift แต่ละแบบเปลี่ยนตัวประกอบคนละตัว:

| Drift | สิ่งที่เปลี่ยน | สิ่งที่คงเดิม | ตัวอย่างด้านการชำระเงิน | monitor ที่มองเห็น |
|---|---|---|---|---|
| Covariate drift | `P(x)` | `P(y \| x)` | ผู้ใช้แอปมากขึ้นและตะกร้าสินค้าใหญ่ขึ้น | monitor ของ input |
| Prior drift | `P(y)` | `P(x \| y)` | อัตราการทุจริตเพิ่มเป็นสองเท่าระหว่างการโจมตี และการทุจริตมีหน้าตาเหมือนเดิม | monitor ของ prediction และ outcome |
| Concept drift | `P(y \| x)` | อาจคงเดิม | ตะกร้าสินค้าแบบเดิมมีความเสี่ยงต่อการทุจริตต่างไปจากเดิม | monitor ของ outcome เท่านั้น |

Gama และคณะเรียกการเปลี่ยนแปลงของ `P(y | x)` ว่า real concept drift และเรียกการเปลี่ยนแปลงของ `P(x)` ที่ไม่กระทบ `P(y | x)` ว่า virtual drift งานสำรวจของพวกเขายังจัดประเภท drift ตามลักษณะที่เกิดขึ้นตามเวลา ได้แก่ แบบฉับพลัน แบบค่อยเป็นค่อยไปทีละน้อย แบบค่อยเป็นค่อยไป หรือแบบที่ concept กลับมาอีกครั้ง

Covariate drift ไม่ได้ส่งผลเสียเสมอไป ถ้าโมเดลเรียนรู้ `P(y | x)` ได้ดี โมเดลก็ยังถูกต้องสำหรับแต่ละ input แต่ accuracy ก็ยังลดลงได้ เมื่อทราฟฟิกย้ายไปยังบริเวณที่มีข้อมูลเทรนน้อย หรือใกล้ decision boundary

### Label ที่ล่าช้า

outcome มาถึงหลังจาก prediction ความล่าช้าขึ้นอยู่กับปัญหา:

| ปัญหา | label มาถึงเมื่อใด |
|---|---|
| การคลิกโฆษณา | ไม่กี่วินาที |
| Churn ใน 30 วันข้างหน้า | 30 วัน |
| การทุจริตบัตร | เมื่อ chargeback มาถึง ซึ่งมักใช้เวลาหลายสัปดาห์ |
| การผิดนัดชำระเงินกู้ | หลายเดือนหรือหลายปี |

ระหว่างที่ล่าช้า คุณมี input และ prediction แต่ไม่มี outcome ให้มอนิเตอร์ input และ prediction เมื่อ label มาถึงให้ join เข้ามา และคำนวณ outcome metric จากส่วนที่มี label เท่านั้น เดโมใช้ label delay 500 event ดังนั้น outcome monitor จึงมองย้อนอดีตไป 500 event เสมอ

### Reference window และ current window

การทดสอบ drift ทุกแบบเปรียบเทียบตัวอย่างสองชุด:

- **Reference window** คือข้อมูลสำหรับเทรน หรือช่วงเวลาหนึ่งของ production ที่คุณตรวจสอบด้วยมือแล้ว จะคงที่จนกว่าคุณจะเทรนใหม่
- **Current window** คือ event ล่าสุด ไม่ว่าจะเป็น `N` event ล่าสุด หรือ `T` ชั่วโมงล่าสุด

sliding window เลื่อนไปข้างหน้าทีละก้าวที่เล็กกว่าขนาดของ window ดังนั้น window ที่ต่อเนื่องกันจึงซ้อนทับกัน ส่วน tumbling window เลื่อนไปเท่ากับขนาดเต็มของมัน ขนาดของ window เป็นการแลกเปลี่ยน window เล็กตอบสนองเร็วแต่ให้คะแนน noise เป็น drift ส่วน window ใหญ่มีเสถียรภาพแต่รายงานการเปลี่ยนแปลงช้า

ฤดูกาลทำให้ window แบบตรงไปตรงมาใช้ไม่ได้ ในหลายผลิตภัณฑ์ ทราฟฟิกวันจันทร์ต่างจากวันเสาร์ ให้ reference ครอบคลุมครบหนึ่งรอบ หรือเปรียบเทียบแต่ละ window กับช่วงเวลาเดียวกันในรอบก่อนหน้า

### Population Stability Index

PSI มาจากการให้คะแนนเครดิต แบ่งค่า reference ออกเป็น bin โดยทั่วไปสิบ bin ที่ตำแหน่ง decile ของ reference เพื่อให้แต่ละ bin มี reference อยู่ 10 เปอร์เซ็นต์ จากนั้นนับสัดส่วนของค่าปัจจุบันในแต่ละ bin แล้วรวมหนึ่งพจน์ต่อ bin:

```math
\text{PSI} = \sum_{\text{bins}} (\text{current\_share} - \text{reference\_share}) \cdot \ln\left(\frac{\text{current\_share}}{\text{reference\_share}}\right)
```

bin ที่มีสัดส่วนเป็นศูนย์ทำให้ log เป็นอนันต์ ดังนั้นให้ clip ทุกสัดส่วนให้เป็นค่าเล็กๆ เช่น 0.0001 PSI มีความสมมาตร โดยเท่ากับ KL divergence จาก current ไป reference บวกกับ KL divergence จาก reference ไป current

ผู้ปฏิบัติงานอ่านค่า PSI ด้วยช่วงที่กำหนดตายตัว ต่ำกว่า 0.1 คือคงที่ 0.1 ถึง 0.25 คือการเปลี่ยนแปลงปานกลาง และสูงกว่า 0.25 คือการเปลี่ยนแปลงอย่างมีนัยสำคัญ ให้ถือช่วงเหล่านี้เป็นเพียงธรรมเนียมปฏิบัติ ไม่ใช่การทดสอบทางสถิติ PSI เพิ่มขึ้นตามจำนวน bin และลดลงตามขนาดตัวอย่าง ในเดโม window ขนาด 500 event ที่ไม่มี drift ได้คะแนนระหว่าง 0.01 ถึง 0.04

### สถิติ Kolmogorov-Smirnov

สถิติ KS สองตัวอย่าง `D` คือช่องว่างแนวตั้งที่ใหญ่ที่สุดระหว่าง empirical cumulative distribution function ทั้งสอง:

```math
D = \max_x \left\lvert F_{\text{reference}}(x) - F_{\text{current}}(x) \right\rvert
```

`D` เป็น 0 สำหรับตัวอย่างที่เหมือนกันทุกประการ และเป็น 1 สำหรับตัวอย่างที่ไม่ซ้อนทับกันเลย ไม่ต้องใช้ bin ค่า p-value มาจากการแจกแจงของ Kolmogorov โดยใช้ effective sample size `n * m / (n + m)`

เมื่อตัวอย่างมีขนาดใหญ่ p-value จะเข้าใกล้ศูนย์แม้ช่องว่างจะเล็กจนไม่มีใครสนใจ การเปลี่ยนแปลง 0.02 เท่าของส่วนเบี่ยงเบนมาตรฐานก็ "มีนัยสำคัญ" เมื่อแต่ละ window มีหนึ่งล้าน event ให้ใช้ `D` เองเป็น effect size และแจ้งเตือนเมื่อทั้ง `D` และ p-value ผ่านเกณฑ์ของตัวเองเท่านั้น

### การทดสอบ Chi-square สำหรับ categorical feature

สำหรับ categorical feature เช่น ช่องทางการชำระเงิน ให้สร้างตารางสองแถว (reference, current) และหนึ่งคอลัมน์ต่อหนึ่ง category จำนวนที่คาดหวังในแต่ละเซลล์มาจากผลรวมของแถวและคอลัมน์:

```math
\begin{aligned}
\text{expected}[r][c] &= \text{row\_total}[r] \cdot \text{column\_total}[c] / \text{grand\_total} \\
\text{chi2} &= \sum_{\text{cells}} (\text{observed} - \text{expected})^2 / \text{expected}
\end{aligned}
```

การทดสอบมี degrees of freedom เท่ากับ `k - 1` สำหรับ `k` category category ที่ปรากฏเฉพาะใน current window จะเพิ่มพจน์ขนาดใหญ่ การทดสอบจึงตอบสนองต่อค่าใหม่ Cramér's V คือ effect size สำหรับตารางที่มีสองแถว ค่านี้เท่ากับรากที่สองของ `chi2 / grand_total`

### เกณฑ์การแจ้งเตือนและการแจ้งเตือนผิดพลาด

การทดสอบแต่ละแบบมีอัตราการแจ้งเตือนผิดพลาด `alpha` เมื่อไม่มีอะไรเปลี่ยนไป การมอนิเตอร์รันการทดสอบจำนวนมาก เมื่อตรวจ 50 feature ทุกชั่วโมงที่ `alpha = 0.05` คุณจะคาดว่าได้การแจ้งเตือนผิดพลาดราว 60 ครั้งต่อวันเมื่อไม่มีอะไรเปลี่ยนไป ผู้คนเลิกอ่านการแจ้งเตือนไปนานก่อนจะถึงจุดนั้น

กฎสี่ข้อช่วยให้อัตราการแจ้งเตือนยังมีประโยชน์:

1. **แก้ไขสำหรับการทดสอบหลายครั้ง** การแก้ไขแบบ Bonferroni หาร `alpha` ด้วยจำนวนการทดสอบ เดโมใช้ family `alpha` เท่ากับ 0.01 กับสองการทดสอบ ดังนั้นแต่ละการทดสอบจึงใช้ 0.005
2. **กำหนดให้ต้องมี effect size** แจ้งเตือนเมื่อ PSI, `D` หรือ Cramér's V ผ่านเกณฑ์ด้วยเท่านั้น
3. **กำหนดให้ต้องคงอยู่ต่อเนื่อง** แจ้งเตือนเมื่อพบ window ที่เกิด drift ติดต่อกัน `k` ครั้งเท่านั้น เดโมใช้ `k = 2`
4. **แยกคำเตือนออกจากการแจ้งเตือน** คำเตือนไปที่ dashboard การแจ้งเตือนไปถึงคน

เดโมแสดงกฎข้อ 2 ในการทำงานจริง window ที่ปกติหนึ่งอันมี p-value ของ chi-square เท่ากับ 0.0009 ซึ่งต่ำกว่า `alpha` ต่อการทดสอบ แต่ Cramér's V ของมันต่ำกว่า 0.1 นโยบายจึงบันทึกเป็นคำเตือน ไม่ใช่การแจ้งเตือน

### ตัวกระตุ้นการเทรนใหม่

ตัวกระตุ้นให้เทรนใหม่ที่พบบ่อยมีสามแบบ:

- **ตามกำหนดเวลา** เทรนใหม่ทุกสัปดาห์หรือทุกเดือน วิธีนี้ง่าย แต่จะเทรนใหม่ทั้งที่ไม่มีอะไรเปลี่ยน และรอทั้งที่มีบางอย่างเปลี่ยนไปแล้ว
- **ตาม drift** เทรนใหม่เมื่อ input drift บน feature สำคัญอยู่เหนือเกณฑ์ต่อเนื่อง
- **ตามประสิทธิภาพ** เทรนใหม่เมื่อ outcome metric ลดลงต่ำกว่าค่า reference ลบด้วยค่าความคลาดเคลื่อนที่ยอมรับได้

ชนิดของ drift เป็นตัวกำหนดว่าการเทรนใหม่ทำอะไรได้บ้าง:

| Drift | การดำเนินการที่มีประโยชน์ |
|---|---|
| Covariate drift, accuracy คงที่ | มักไม่ต้องทำอะไร เฝ้าดู outcome metric ต่อไป |
| Covariate drift ไปยังบริเวณที่มีข้อมูลน้อย | เทรนใหม่ด้วยข้อมูลล่าสุดที่ครอบคลุมบริเวณเหล่านั้น |
| Prior drift | ทำ recalibrate ให้ score หรือย้าย decision threshold |
| Concept drift | เก็บ label ใหม่ก่อน การเทรนใหม่ด้วย label เก่าเท่ากับสอน concept เก่าซ้ำอีกครั้ง |

หลังเทรนใหม่ ให้ทดสอบโมเดลใหม่กับข้อมูลที่มี label ล่าสุด จากนั้น roll out ด้วยขั้นตอน shadow และ canary จากบทเรียนเรื่องการออกแบบระบบ แล้วจึงรีเซ็ต reference window ให้เป็นข้อมูลสำหรับเทรนชุดใหม่

```figure
mlprod-drift-psi
```
## สร้างเอง (Build It)

โค้ดใน `code/main.py` ใช้เฉพาะ standard library

### ขั้นที่ 1: Quantile bins และ PSI

ขอบของ bin คือ reference deciles `bisect_right` หา bin ของแต่ละค่า

```python
def quantile_edges(reference: list[float], bins: int = 10) -> list[float]:
    ordered = sorted(reference)
    n = len(ordered)
    edges = [ordered[min(n - 1, (n * i) // bins)] for i in range(1, bins)]
    return sorted(set(edges))


def psi_from_fractions(expected: list[float], actual: list[float], eps: float = 1e-4) -> float:
    total = 0.0
    for e, a in zip(expected, actual):
        e, a = max(e, eps), max(a, eps)
        total += (a - e) * math.log(a / e)
    return total
```

### ขั้นที่ 2: KS statistic และ p-value

ไล่ดูทั้งสอง sample ที่เรียงลำดับแล้วไปพร้อมกัน ที่แต่ละค่าที่ไม่ซ้ำ ให้ข้ามทุกตัวที่เท่ากันในทั้งสอง sample แล้วเปรียบเทียบ cumulative share ของทั้งคู่ วิธีนี้จัดการ ties ได้ถูกต้อง

```python
def ks_statistic(sample_a: list[float], sample_b: list[float]) -> float:
    a, b = sorted(sample_a), sorted(sample_b)
    n, m = len(a), len(b)
    i = j = 0
    d = 0.0
    while i < n and j < m:
        x = min(a[i], b[j])
        while i < n and a[i] <= x:
            i += 1
        while j < m and b[j] <= x:
            j += 1
        d = max(d, abs(i / n - j / m))
    return d
```

p-value ใช้ series ของ Kolmogorov distribution `2 * sum((-1)^(k-1) * exp(-2 k^2 lambda^2))` โดยมี `lambda = sqrt(n * m / (n + m)) * D`

### ขั้นที่ 3: Chi-square test

`chi2_sf` คำนวณ chi-square survival function ผ่าน regularized upper incomplete gamma function ใช้ series สำหรับ argument ที่เล็ก และ continued fraction สำหรับ argument ที่ใหญ่ `chi_square_test` สร้างตาราง two-row คำนวณ statistic และคืนค่า p-value กับ Cramér's V

```python
def chi_square_test(reference_counts: dict[str, int], current_counts: dict[str, int]) -> ChiSquareResult:
    categories = [c for c in sorted(set(reference_counts) | set(current_counts))
                  if reference_counts.get(c, 0) + current_counts.get(c, 0) > 0]
    rows = [[reference_counts.get(c, 0) for c in categories], [current_counts.get(c, 0) for c in categories]]
    row_totals = [sum(r) for r in rows]
    grand = sum(row_totals)
    if len(categories) < 2 or 0 in row_totals:
        return ChiSquareResult(0.0, 0, 1.0, 0.0)
    statistic = 0.0
    for col, _ in enumerate(categories):
        col_total = rows[0][col] + rows[1][col]
        for r in range(2):
            expected = row_totals[r] * col_total / grand
            statistic += (rows[r][col] - expected) ** 2 / expected
    dof = len(categories) - 1
    return ChiSquareResult(statistic, dof, chi2_sf(statistic, dof), math.sqrt(statistic / grand))
```

### ขั้นที่ 4: Windows และ drift monitor

`SlidingWindow` เก็บ `size` events ล่าสุดไว้ใน `deque` `DriftMonitor` คำนวณ reference bins และ counts ครั้งเดียว เมธอด `check` คืนค่า PSI, `D` และ KS p-value ของแต่ละ numeric feature และผลลัพธ์ chi-square ของแต่ละ categorical feature

### ขั้นที่ 5: นโยบายการแจ้งเตือน

นโยบายแปลงชุด metric แต่ละชุดให้เป็น level และนับจำนวน drift windows ที่ติดกันต่อแต่ละ signal:

```python
def level(self, metrics: dict[str, float]) -> str:
    if "psi" in metrics:
        if metrics["psi"] >= self.psi_drift or (metrics["ks"] >= self.ks_drift and metrics["ks_p"] < self.alpha):
            return "drift"
        return "warn" if metrics["psi"] >= self.psi_warn else "ok"
    if metrics["p"] < self.alpha and metrics["v"] >= self.min_cramers_v:
        return "drift"
    return "warn" if metrics["p"] < self.alpha else "ok"
```

`update` คืน `ALERT` ที่ window ที่ทำให้ streak ครบ และคืน `resolved` ที่ window ที่ไม่มีปัญหาแรกหลังจากมี alert

### ขั้นที่ 6: Stream ที่ฉีด drift

Stream มี payment events 9000 รายการ พร้อม `amount` `channel` และ fraud `label` โดยนิยามด้วยสี่ segment:

| Events | Amount | Channel mix (app, store, web) | Label boundary | Change |
|---|---|---|---|---|
| 0 ถึง 2999 | mean 100, sd 20 | 35, 15, 50 เปอร์เซ็นต์ | 120 | Reference period |
| 3000 ถึง 4999 | mean 118, sd 24 | 60, 10, 30 เปอร์เซ็นต์ | 120 | Covariate drift |
| 5000 ถึง 6499 | mean 100, sd 20 | 35, 15, 50 เปอร์เซ็นต์ | 120 | Back to normal |
| 6500 ถึง 8999 | mean 100, sd 20 | 35, 15, 50 เปอร์เซ็นต์ | 105 | Concept drift |

โมเดลคือ threshold บี `amount` ที่ fit จาก 2000 events แรก Windows มี 500 events และเลื่อนทีละ 250 Labels มาถึงช้ากว่า 500 events

```bash
python3 code/main.py
npx tsx code/main.ts
```

```console
  end    PSI   KS D   chi2 p    acc  levels (amount/channel/accuracy)  events
 3000  0.010  0.041  3.0e-01  0.932  ok/ok/ok
 3250  0.152  0.163  7.6e-06  0.924  drift/warn/ok
 3500  0.463  0.298  2.8e-26  0.936  drift/drift/ok                     ALERT amount
 3750  0.609  0.343  3.5e-35  0.942  drift/drift/ok                     ALERT channel
 ...
 5500  0.026  0.044  2.6e-01  0.898  ok/ok/ok                           resolved amount, resolved channel
 ...
 7250  0.040  0.048  7.1e-01  0.848  ok/ok/drift
 7500  0.022  0.039  6.1e-01  0.778  ok/ok/drift                        ALERT accuracy
```

อ่านผลลัพธ์เป็นสามส่วน:

- **Covariate drift.** Drift เริ่มที่ event 3000 และ alert ของ `amount` ตามมาที่ 3500 Accuracy อยู่ระหว่าง 0.89 ถึง 0.95 เพราะกฎของ label ไม่เปลี่ยน
- **การกลับสู่ปกติ.** Inputs กลับมาเป็นปกติที่ 5000 และ alerts ทั้งสองหายไปที่ 5500
- **Concept drift.** Drift เริ่มที่ 6500 และ input monitors เงียบ เพราะ inputs ไม่เปลี่ยน Accuracy ลดจาก 0.946 เหลืออยู่ระหว่าง 0.76 ถึง 0.79 accuracy alert มาถึงที่ 7500 ซึ่งห่างจากการเปลี่ยนแปลง 1000 events โดย label delay เป็นสาเหตุของ 500 events นั้น

## ใช้งานจริง (Use It)

**scipy.** `scipy.stats` implement ทั้งสอง test ค่า statistics ตรงกับโค้ดที่สร้างเองตั้งแต่ศูนย์ ไม่จำเป็นต้องใช้ scipy เพื่อรันบทเรียนนี้

```python
from scipy import stats

result = stats.ks_2samp(reference_amounts, current_amounts)
print(result.statistic, result.pvalue)

table = [[1000, 700, 300], [140, 290, 70]]
chi2 = stats.chi2_contingency(table)
print(chi2.statistic, chi2.pvalue, chi2.dof)
```

เราตรวจ `ks_statistic` และ `chi_square_test` เทียบกับ scipy 1.18.1 บน random samples KS statistic, chi-square statistic และ chi-square p-value ตรงกันจนถึงระดับความแม่นยำของ floating-point จาก 200 คู่ของ random samples KS p-values ต่างจากของ scipy ได้สูงสุด 18 เปอร์เซ็นต์ของค่า scipy ช่องว่างที่ใหญ่ที่สุดอยู่ที่ p-value ที่เล็กมาก

ช่องว่างนี้มาจากวิธีการคำนวณ โค้ดของเราใช้ limiting Kolmogorov distribution ค่าเริ่มต้นของ `ks_2samp` ใช้วิธี exact เมื่อทั้งสอง sample มีค่าไม่เกิน 10,000 ค่า โหมด asymptotic ของมันใช้ finite-sample distribution ที่ใช้ effective sample size ที่ปัดแล้ว สำหรับสอง categories `chi2_contingency` ใช้ Yates' continuity correction เป็นค่าเริ่มต้น ดังนั้น statistics จึงต่างกันตรงนั้น

**Monitoring libraries.** มีหลาย open-source libraries ที่รวม tests เหล่านี้พร้อม reports และ dashboards:

- **Evidently** เลือก drift test ให้แต่ละ column สำหรับ reference ที่มี 1000 แถวหรือน้อยกว่า ใช้ KS test กับ numeric columns และ chi-square test กับ categorical columns สำหรับข้อมูลที่ใหญ่กว่า ใช้ Wasserstein distance และ Jensen-Shannon divergence โดยมี threshold 0.1 PSI เป็นหนึ่งในวิธีอื่นที่คุณเลือกได้
- **NannyML** ประมาณ performance ของโมเดลก่อนที่ labels จะมาถึง Confidence-based Performance Estimation (CBPE) ของมันใช้ predicted probabilities ของโมเดล ซึ่งต้อง calibrated ได้ดี เอกสารของ NannyML ระบุว่า CBPE รับมือ covariate shift ได้ แต่รับมือ concept drift ไม่ได้ Demo stream แสดงให้เห็นเหตุผล: มีเพียง labels เท่านั้นที่เผย concept drift ออกมา
- **TensorFlow Data Validation** เปรียบเทียบ spans ของข้อมูลที่ต่อเนื่องกัน ใช้ L-infinity distance สำหรับ categorical features และ approximate Jensen-Shannon divergence สำหรับ numeric features นอกจากนี้ยังเปรียบเทียบข้อมูลตอนเทรนกับข้อมูลตอน serving ซึ่งบทเรียน feature store ครอบคลุมไว้

โค้ดที่สร้างเองแสดงให้เห็นว่าแต่ละเครื่องมือเหล่านี้คำนวณอะไร เครื่องมือเหล่านั้นเพิ่ม storage, scheduling, dashboards และ tests อีกมาก

สำหรับ LLM applications ](../../../17-infrastructure-and-production/13-llm-observability/docs/en.md) บทเรียน LLM observability ในเฟส infrastructure ครอบคลุม tracing และ evaluation tools แนวคิดในบทเรียนนี้ยังใช้ได้กับ inputs และ outputs ของระบบเหล่านั้น

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-drift-monitoring.md` skill นี้วางแผน monitors สำหรับโมเดลใหม่และคัดแยก drift alert มันจะถามว่า layer ไหนถูกกระตุ้น drift แบบไหนตรงกับหลักฐาน และการกระทำที่เหมาะสมคือรอ, recalibrate, เก็บ labels หรือเทรนใหม่

## แบบฝึกหัด (Exercises)

1. รัน stream ด้วย windows ขนาด 200 และ 2000 events บันทึก false warnings ก่อน event 3000 และ alert delay
2. ตั้งค่า `n_tests=1` `patience=1` และ `min_cramers_v=0` นับจำนวน alerts ในช่วงปกติตั้งแต่ 5000 ถึง 6500
3. เพิ่ม feature ที่มี mean เพิ่มขึ้น 0.01 ทุก 100 events หาว่า signal ไหน PSI หรือ KS ตอบสนองก่อน
4. Implement Jensen-Shannon distance บน decile bins เดียวกัน เปรียบเทียบกับ PSI ในทุก window
5. เพิ่ม monitor สำหรับอัตรา positive-prediction ของโมเดล อธิบายว่าทำไมมันเงียบระหว่าง concept drift

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูด | ความหมาย |
|------|----------------|----------------------|
| Data drift | "ข้อมูลเปลี่ยนไปแล้ว" | การเปลี่ยนแปลงของการกระจายตัวของ inputs, predictions หรือ labels เมื่อเทียบกับ reference window |
| Covariate drift | "ผู้ใช้แบบใหม่" | `P(x)` เปลี่ยนไปขณะที่ `P(y \| x)` ยังคงเดิม |
| Prior drift | "มี positives มากกว่าเดิม" | `P(y)` เปลี่ยนไปขณะที่ `P(x \| y)` ยังคงเดิม เรียกอีกอย่างว่า label shift |
| Concept drift | "กติกาของเกมเปลี่ยนไปแล้ว" | `P(y \| x)` เปลี่ยนไป ทำให้ input เดิมมีคำตอบที่ถูกต้องใหม่ |
| Reference window | "ข้อมูลพื้นฐาน" | sample ที่คงที่ มักเป็นข้อมูลที่ใช้เทรน ซึ่งทุก current window จะถูกเปรียบเทียบด้วย |
| PSI | "คะแนนความเสถียร" | ผลรวมแบบสมมาตรของทุก bin ของ (current share ลบ reference share) คูณด้วย log ของอัตราส่วนของทั้งคู่ |
| KS statistic | "KS test" | ช่องว่างที่มากที่สุดระหว่าง empirical cumulative distribution functions สองตัว |
| Cramér's V | "ขนาดของผลสำหรับ categories" | chi-square statistic ที่ปรับให้อยู่ในช่วง 0 ถึง 1 |
| Label delay | "ground truth มาทีหลัง" | เวลาระหว่างการทำนายกับการมาถึงของผลลัพธ์จริง |
| Alert fatigue | "แจ้งเตือนมากเกินไป" | คนเพิกเฉยต่อ alerts เพราะส่วนใหญ่เป็นการเตือนผิดพลาด |

## อ่านเพิ่มเติม (Further Reading)

- [Gama et al., A Survey on Concept Drift Adaptation (ACM Computing Surveys, 2014)](https://research.tue.nl/en/publications/a-survey-on-concept-drift-adaptation): real และ virtual drift, รูปแบบของ drift และวิธี adaptation
- [Rabanser, Günnemann, and Lipton, Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift (NeurIPS 2019)](https://arxiv.org/abs/1810.11953): two-sample tests สำหรับการตรวจจับ shift
- [Lu et al., Learning under Concept Drift: A Review (2020)](https://arxiv.org/abs/2004.05785): วิธีการตรวจจับ drift, การทำความเข้าใจ และ adaptation
- [Yurdakul, Statistical Properties of Population Stability Index (Western Michigan University, 2018)](https://scholarworks.wmich.edu/dissertations/3208/): PSI ทำงานอย่างไรเมื่อขนาด sample และจำนวน bin เปลี่ยนไป
- [scipy.stats.ks_2samp documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.ks_2samp.html): วิธี p-value แบบ exact และ asymptotic สำหรับ two-sample KS test
- [Evidently, How data drift detection works](https://docs.evidentlyai.com/metrics/explainer_drift): การเลือก test เริ่มต้นตามชนิด column และขนาดข้อมูล
- [NannyML, Performance estimation](https://nannyml.readthedocs.io/en/stable/how_it_works/performance_estimation.html): CBPE และสมมติฐานของมัน
