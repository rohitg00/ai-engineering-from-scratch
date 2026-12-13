# พื้นฐานของ Time Series (Time Series Fundamentals)

> ประสิทธิภาพในอดีตสามารถใช้ทำนายผลลัพธ์ในอนาคตได้จริง -- ถ้าคุณตรวจสอบ stationarity ก่อน

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 2, Lessons 01-09
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยก time series ออกเป็นองค์ประกอบ trend, seasonality และ residual และทดสอบ stationarity
- เขียน lag feature และ rolling statistics เพื่อแปลง time series ให้เป็นปัญหา supervised learning
- สร้าง walk-forward validation framework ที่ป้องกันไม่ให้ข้อมูลอนาคตรั่วไหลเข้าสู่การเทรน
- อธิบายว่าทำไมการแบ่ง train/test แบบสุ่มจึงใช้ไม่ได้กับ time series และแสดงให้เห็นช่องว่างด้านประสิทธิภาพเมื่อเทียบกับการแบ่งตามเวลาที่ถูกต้อง

## ปัญหา (The Problem)

คุณมีข้อมูลที่เรียงตามเวลา ยอดขายรายวัน อุณหภูมิรายชั่วโมง การใช้ CPU รายนาที ราคาหุ้นรายสัปดาห์ คุณอยากทำนายค่าถัดไป สัปดาห์ถัดไป หรือไตรมาสถัดไป

คุณหยิบเครื่องมือ ML มาตรฐานมาใช้: การแบ่ง train/test แบบสุ่ม cross-validation, feature matrix เป็น input แล้ว prediction เป็น output ทุกขั้นตอนผิดหมด

Time series ทำลายสมมติฐานที่ ML มาตรฐานพึ่งพา ตัวอย่างข้อมูลไม่เป็นอิสระต่อกัน อุณหภูมิวันนี้ขึ้นอยู่กับอุณหภูมิเมื่อวาน การแบ่งแบบสุ่มทำให้ข้อมูลอนาคตรั่วไหลย้อนไปยังอดีต feature ที่ดูดีมากใน backtest มักล้มเหลวเมื่อใช้งานจริง เพราะพึ่งพารูปแบบที่เปลี่ยนไปตามเวลา

โมเดลที่ได้ความแม่นยำ 95% จาก cross-validation แบบสุ่ม อาจได้เพียง 55% เมื่อประเมินด้วยการแบ่งตามเวลาที่ถูกต้อง ความต่างนี้ไม่ใช่เรื่องรายละเอียดทางเทคนิคเล็กน้อย แต่คือความต่างระหว่างโมเดลที่ใช้ได้บนกระดาษกับโมเดลที่ใช้ได้จริงในโปรดักชัน

บทเรียนนี้ครอบคลุมพื้นฐาน: ข้อมูลเชิงเวลาแตกต่างจากข้อมูลทั่วไปอย่างไร วิธีประเมินโมเดลอย่างซื่อตรง และวิธีแปลง time series ให้เป็น feature ที่โมเดล ML มาตรฐานนำไปใช้ได้
## แนวคิด (The Concept)

### What Makes Time Series Different

Standard ML assumes i.i.d. -- independent and identically distributed. Each sample is drawn from the same distribution, independently of other samples. Time series violates both:

- **Not independent.** Today's stock price depends on yesterday's. This week's sales correlate with last week's.
- **Not identically distributed.** The distribution shifts over time. Sales in December look different from sales in March.

These violations are not minor. They change how you build features, how you evaluate models, and which algorithms work.

```mermaid
flowchart LR
    subgraph IID["Standard ML (i.i.d.)"]
        direction TB
        S1[Sample 1] ~~~ S2[Sample 2]
        S2 ~~~ S3[Sample 3]
    end
    subgraph TS["Time Series (not i.i.d.)"]
        direction LR
        T1[t=1] --> T2[t=2]
        T2 --> T3[t=3]
        T3 --> T4[t=4]
    end

    style S1 fill:#dfd
    style S2 fill:#dfd
    style S3 fill:#dfd
    style T1 fill:#ffd
    style T2 fill:#ffd
    style T3 fill:#ffd
    style T4 fill:#ffd
```

In standard ML, samples are interchangeable. Shuffling them changes nothing. In time series, order is everything. Shuffling destroys the signal.

### Components of a Time Series

Every time series is a combination of:

```mermaid
flowchart TD
    A[Observed Time Series] --> B[Trend]
    A --> C[Seasonality]
    A --> D[Residual/Noise]

    B --> E[Long-term direction: up, down, flat]
    C --> F[Repeating patterns: daily, weekly, yearly]
    D --> G[Random variation after removing trend and seasonality]
```

- **Trend**: The long-term direction. Revenue growing 10% per year. Global temperature rising.
- **Seasonality**: Repeating patterns at fixed intervals. Retail sales spike in December. Air conditioning usage peaks in July.
- **Residual**: Whatever is left after removing trend and seasonality. If the residual looks like white noise, the decomposition captured the signal.

### Stationarity

A time series is stationary if its statistical properties (mean, variance, autocorrelation) do not change over time. Most forecasting methods assume stationarity.

**Why it matters:** A non-stationary series has a mean that drifts. A model trained on data from January has learned a different mean than what February will show. It will be systematically wrong.

**How to check:** Compute rolling mean and rolling standard deviation over windows. If they drift, the series is non-stationary.

**How to fix:** Differencing. Instead of modeling the raw values, model the change between consecutive values:

```math
\text{diff}[t] = \text{value}[t] - \text{value}[t-1]
```

If one round of differencing does not make the series stationary, apply it again (second-order differencing). Most real-world series need at most two rounds.

**Example:**

Original series: [100, 102, 106, 112, 120]
First difference:  [2, 4, 6, 8] (still trending upward)
Second difference:  [2, 2, 2] (constant -- stationary)

The original series had a quadratic trend. First differencing turned it into a linear trend. Second differencing made it flat. In practice, you rarely need more than two rounds.

**Formal test:** The Augmented Dickey-Fuller (ADF) test is the standard statistical test for stationarity. The null hypothesis is "the series is non-stationary." A p-value below 0.05 means you can reject the null and conclude stationarity. We do not implement ADF from scratch (it requires asymptotic distribution tables), but the rolling statistics approach in our code gives a practical visual check.

### Autocorrelation

Autocorrelation measures how much a value at time $t$ correlates with the value at time $t-k$ ($k$ steps in the past). The autocorrelation function (ACF) plots this correlation for each lag $k$.

**ACF tells you:**
- How far back the series remembers. If ACF drops to zero after lag 5, values more than 5 steps ago are irrelevant.
- Whether seasonality exists. If ACF spikes at lag 12 (monthly data), there is yearly seasonality.
- How many lag features to create. Use lags up to where ACF becomes negligible.

**PACF (Partial Autocorrelation Function)** removes indirect correlations. If today correlates with 3 days ago only because both correlate with yesterday, PACF at lag 3 will be zero while ACF at lag 3 will not.

### Lag Features: Turning Time Series into Supervised Learning

Standard ML models need a feature matrix X and a target y. Time series gives you a single column of values. The bridge is lag features.

Take the series [10, 12, 14, 13, 15] and create lag-1 and lag-2 features:

| lag_2 | lag_1 | target |
|-------|-------|--------|
| 10    | 12    | 14     |
| 12    | 14    | 13     |
| 14    | 13    | 15     |

Now you have a standard regression problem. Any ML model (linear regression, random forest, gradient boosting) can predict the target from the lags.

Additional features you can engineer:
- **Rolling statistics:** mean, std, min, max over the last k values
- **Calendar features:** day of week, month, is_holiday, is_weekend
- **Differenced values:** change from previous step
- **Expanding statistics:** cumulative mean, cumulative sum
- **Ratio features:** current value / rolling mean (how far from recent average)
- **Interaction features:** lag_1 * day_of_week (weekday effects on momentum)

**How many lags?** Use the autocorrelation function. If ACF is significant up to lag 10, use at least 10 lags. If there is weekly seasonality, include lag 7 (and possibly 14). More lags give the model more history but also more features to fit, increasing the risk of overfitting.

**The target alignment trap.** When creating lag features, the target must be the value at time $t$, and all features must use values at time $t-1$ or earlier. If you accidentally include the value at time $t$ as a feature, you have a perfect predictor -- and a completely useless model. This is the most common bug in time series feature engineering.

### Walk-Forward Validation

This is the most important concept in this lesson. Standard k-fold cross-validation randomly assigns samples to train and test. For time series, this leaks future information.

```mermaid
flowchart TD
    subgraph WRONG["Random Split (WRONG)"]
        direction LR
        W1[Jan] --> W2[Mar]
        W2 --> W3[Feb]
        W3 --> W4[May]
        W4 --> W5[Apr]
        style W1 fill:#fdd
        style W3 fill:#fdd
        style W5 fill:#fdd
        style W2 fill:#dfd
        style W4 fill:#dfd
    end

    subgraph RIGHT["Walk-Forward (CORRECT)"]
        direction LR
        R1["Train: Jan-Mar"] --> R2["Test: Apr"]
        R3["Train: Jan-Apr"] --> R4["Test: May"]
        R5["Train: Jan-May"] --> R6["Test: Jun"]
        style R1 fill:#dfd
        style R2 fill:#fdd
        style R3 fill:#dfd
        style R4 fill:#fdd
        style R5 fill:#dfd
        style R6 fill:#fdd
    end
```

Walk-forward validation:
1. Train on data up to time $t$
2. Predict at time $t+1$ (or $t+1$ to $t+k$ for multi-step)
3. Slide the window forward
4. Repeat

Each test fold only contains data that comes after all training data. No future leakage. This gives you an honest estimate of how the model will perform when deployed.

**Expanding window** uses all historical data for training (window grows). **Sliding window** uses a fixed-size training window (window slides). Use expanding when you believe older data is still relevant. Use sliding when the world changes and old data hurts.

### ARIMA Intuition

ARIMA is the classical time series model. It has three components:

- **AR (Autoregressive):** Predict from past values. AR(p) uses the last $p$ values.
- **I (Integrated):** Differencing to achieve stationarity. I(d) applies $d$ rounds of differencing.
- **MA (Moving Average):** Predict from past forecast errors. MA(q) uses the last $q$ errors.

ARIMA(p, d, q) combines all three. You choose $p$, $d$, $q$ based on ACF/PACF analysis or automated search (auto-ARIMA).

We will not implement ARIMA from scratch -- it requires numerical optimization that is beyond the scope of this lesson. The key insight is understanding what each component does so you can interpret ARIMA results and know when to use it.

### When to Use What

| Approach | Best For | Handles Seasonality | Handles External Features |
|----------|---------|-------------------|------------------------|
| Lag features + ML | Tabular with many external features | With calendar features | Yes |
| ARIMA | Single univariate series, short-term | SARIMA variant | No (ARIMAX for limited) |
| Exponential smoothing | Simple trend + seasonality | Yes (Holt-Winters) | No |
| Prophet | Business forecasting, holidays | Yes (Fourier terms) | Limited |
| Neural networks (LSTM, Transformer) | Long sequences, many series | Learned | Yes |

For most practical problems, lag features + gradient boosting is the strongest starting point. It handles external features naturally, does not require stationarity, and is easy to debug.

### Forecasting Horizons and Strategies

Single-step forecasting predicts one time step ahead. Multi-step forecasting predicts multiple steps. There are three strategies:

**Recursive (iterated):** Predict one step ahead, use the prediction as input for the next step. Simple but errors accumulate -- each prediction uses the previous prediction, so mistakes compound.

**Direct:** Train a separate model for each horizon. Model-1 predicts $t+1$, Model-5 predicts $t+5$. No error accumulation, but each model has fewer training samples and they do not share information.

**Multi-output:** Train one model that outputs all horizons simultaneously. Shares information across horizons but requires a model that supports multiple outputs (or a custom loss function).

For most practical problems, start with recursive for short horizons (1-5 steps) and direct for longer horizons.

### Common Mistakes in Time Series

| Mistake | Why it happens | How to fix |
|---------|---------------|-----------|
| Random train/test split | Habit from standard ML | Use walk-forward or temporal split |
| Using future features | Feature at time $t$ included by mistake | Audit every feature for temporal alignment |
| Overfitting to seasonality | Model memorizes calendar patterns | Hold out a full seasonal cycle in the test set |
| Ignoring scale changes | Revenue doubles but patterns stay | Model percentage change instead of absolute |
| Too many lag features | "More history is better" | Use ACF to determine relevant lags |
| Not differencing | "The model will figure it out" | Tree models handle trends; linear models need stationarity |

```figure
f3-series-decompose
```
## สร้างเอง (Build It)

โค้ดใน `code/time_series.py` เขียนองค์ประกอบพื้นฐานหลักตั้งแต่ศูนย์

### ตัวสร้าง Lag Feature

```python
def make_lag_features(series, n_lags):
    n = len(series)
    X = np.full((n, n_lags), np.nan)
    for lag in range(1, n_lags + 1):
        X[lag:, lag - 1] = series[:-lag]
    valid = ~np.isnan(X).any(axis=1)
    return X[valid], series[valid]
```

ฟังก์ชันนี้แปลงอนุกรม 1 มิติให้เป็น feature matrix โดยแต่ละแถวมีค่าย้อนหลัง `n_lags` ค่าเป็น feature และค่าปัจจุบันเป็น target

### Walk-Forward Cross-Validation

```python
def walk_forward_split(n_samples, n_splits=5, min_train=50):
    assert min_train < n_samples, "min_train must be less than n_samples"
    step = max(1, (n_samples - min_train) // n_splits)
    for i in range(n_splits):
        train_end = min_train + i * step
        test_end = min(train_end + step, n_samples)
        if train_end >= n_samples:
            break
        yield slice(0, train_end), slice(train_end, test_end)
```

แต่ละ split รับประกันว่าข้อมูลเทรนจะมาก่อนข้อมูลทดสอบเสมอ โดย training window จะขยายขึ้นในทุก fold

### โมเดล Autoregressive แบบง่าย

AR model ล้วน ๆ ก็คือ linear regression บน lag feature:

```python
class SimpleAR:
    def __init__(self, n_lags=5):
        self.n_lags = n_lags
        self.weights = None
        self.bias = None

    def fit(self, series):
        X, y = make_lag_features(series, self.n_lags)
        # Solve via normal equations
        X_b = np.column_stack([np.ones(len(X)), X])
        theta = np.linalg.lstsq(X_b, y, rcond=None)[0]
        self.bias = theta[0]
        self.weights = theta[1:]
        return self
```

แนวคิดนี้เหมือนกับ linear regression จาก Lesson 02 ทุกประการ เพียงแต่ใช้กับเวอร์ชันที่เลื่อนเวลาของตัวแปรเดียวกัน

### การตรวจสอบ Stationarity

โค้ดคำนวณ rolling statistics เพื่อประเมิน stationarity ทั้งด้วยการดูกราฟและค่าตัวเลข:

```python
def check_stationarity(series, window=50):
    rolling_mean = np.array([
        series[max(0, i - window):i].mean()
        for i in range(1, len(series) + 1)
    ])
    rolling_std = np.array([
        series[max(0, i - window):i].std()
        for i in range(1, len(series) + 1)
    ])
    return rolling_mean, rolling_std
```

ถ้า rolling mean เลื่อนไป หรือ rolling std เปลี่ยนไป แสดงว่าอนุกรมเป็น non-stationary ให้ทำ differencing แล้วตรวจสอบอีกครั้ง

โค้ดยังตรวจ stationarity โดยเทียบครึ่งแรกกับครึ่งหลังของอนุกรม ถ้าค่าเฉลี่ยต่างกันมากกว่าครึ่ง standard deviation หรืออัตราส่วน variance เกิน 2 เท่า อนุกรมนั้นจะถูกระบุว่าเป็น non-stationary

### Autocorrelation

```python
def autocorrelation(series, max_lag=20):
    n = len(series)
    mean = series.mean()
    var = series.var()
    acf = np.zeros(max_lag + 1)
    for k in range(max_lag + 1):
        cov = np.mean((series[:n-k] - mean) * (series[k:] - mean))
        acf[k] = cov / var if var > 0 else 0
    return acf
```

## นำไปใช้ (Use It)

ถ้าใช้ sklearn ก็ใส่ lag feature เข้า regressor ตัวไหนก็ได้โดยตรง:

```python
from sklearn.linear_model import Ridge
from sklearn.ensemble import GradientBoostingRegressor

X, y = make_lag_features(series, n_lags=10)

for train_idx, test_idx in walk_forward_split(len(X)):
    model = Ridge(alpha=1.0)
    model.fit(X[train_idx], y[train_idx])
    predictions = model.predict(X[test_idx])
```

สำหรับ ARIMA ให้ใช้ statsmodels:

```python
from statsmodels.tsa.arima.model import ARIMA

model = ARIMA(train_series, order=(5, 1, 2))
fitted = model.fit()
forecast = fitted.forecast(steps=30)
```

โค้ดใน `time_series.py` สาธิตทั้งสองแนวทางและเปรียบเทียบด้วย walk-forward validation

### sklearn TimeSeriesSplit

sklearn มี `TimeSeriesSplit` ซึ่งทำ walk-forward validation:

```python
from sklearn.model_selection import TimeSeriesSplit

tscv = TimeSeriesSplit(n_splits=5)
for train_index, test_index in tscv.split(X):
    X_train, X_test = X[train_index], X[test_index]
    y_train, y_test = y[train_index], y[test_index]
    model.fit(X_train, y_train)
    score = model.score(X_test, y_test)
```

ซึ่งเทียบเท่ากับ `walk_forward_split` ที่เราเขียนตั้งแต่ศูนย์ แต่ถูกรวมเข้ากับ cross-validation framework ของ sklearn คุณใช้ร่วมกับ `cross_val_score` ได้:

```python
from sklearn.model_selection import cross_val_score

scores = cross_val_score(model, X, y, cv=TimeSeriesSplit(n_splits=5))
print(f"Mean score: {scores.mean():.4f} +/- {scores.std():.4f}")
```

### Evaluation Metrics

การพยากรณ์อนุกรมเวลาใช้ regression metrics แต่ต้องคำนึงถึงบริบทของเวลาด้วย:

- **MAE (Mean Absolute Error):** ค่าเฉลี่ยของ $\lvert y_{\text{true}} - y_{\text{pred}} \rvert$ อ่านค่าได้ง่ายในหน่วยเดิมของข้อมูล เช่น "โดยเฉลี่ยแล้ว การพยากรณ์คลาดเคลื่อนไป 3.2 องศา"
- **RMSE (Root Mean Squared Error):** รากที่สองของ mean squared error ให้น้ำหนักกับ error ขนาดใหญ่มากกว่า MAE ใช้เมื่อ error ก้อนใหญ่เลวร้ายกว่า error เล็ก ๆ จำนวนมาก
- **MAPE (Mean Absolute Percentage Error):** ค่าเฉลี่ยของ |error / true_value| * 100 ไม่ขึ้นกับสเกลของข้อมูล จึงเหมาะกับการเทียบข้ามอนุกรม แต่ไม่นิยามเมื่อค่าจริงเป็นศูนย์
- **การเทียบกับ naive baseline:** เทียบกับ baseline ที่เรียบง่ายเสมอ seasonal naive baseline พยากรณ์ค่าจากหนึ่งรอบก่อนหน้า (เมื่อวาน หรือสัปดาห์ที่แล้ว) ถ้าโมเดลของคุณเอาชนะ naive ไม่ได้ แสดงว่ามีบางอย่างผิดปกติ

### Rolling Features

โค้ดสาธิตการเพิ่ม rolling statistics (mean, std, min, max บนหน้าต่าง 7 และ 14 วัน) เข้าไปใน lag feature สิ่งเหล่านี้ให้ข้อมูลแก่โมเดลเกี่ยวกับแนวโน้มล่าสุดและความผันผวน ซึ่ง lag feature อย่างเดียวจับไม่ได้

ยกตัวอย่างเช่น ถ้า rolling mean เพิ่มขึ้น แสดงว่ามีแนวโน้มขาขึ้น ถ้า rolling std เพิ่มขึ้น แสดงว่าความผันผวนเพิ่มขึ้น รูปแบบเหล่านี้คือสิ่งที่ tree-based model เรียนรู้ได้ ส่วน linear model เรียนไม่ได้

## ส่งมอบ (Ship It)

บทเรียนนี้ได้ผลลัพธ์ดังนี้:
- `outputs/prompt-time-series-advisor.md` -- prompt สำหรับกำหนดกรอบปัญหาอนุกรมเวลา
- `code/time_series.py` -- lag feature, walk-forward validation, AR model, การตรวจ stationarity

### Baseline ที่ต้องเอาชนะ

ก่อนสร้างโมเดลใด ๆ ให้ตั้ง baseline ก่อน:

1. **ค่าล่าสุด (persistence)** พยากรณ์ว่าพรุ่งนี้จะเหมือนวันนี้ สำหรับอนุกรมหลายชุด วิธีนี้เอาชนะได้ยากอย่างน่าแปลกใจ
2. **Seasonal naive** พยากรณ์ว่าวันนี้จะเหมือนวันเดียวกันของสัปดาห์ก่อน (หรือปีก่อน) ถ้าโมเดลเอาชนะวิธีนี้ไม่ได้ แสดงว่ายังไม่ได้เรียนรู้รูปแบบที่มีประโยชน์เกินกว่าความเป็นฤดูกาล
3. **Moving average** พยากรณ์ค่าเฉลี่ยของ k ค่าล่าสุด วิธีนี้ทำให้ noise เรียบขึ้น แต่จับการเปลี่ยนแปลงกะทันหันไม่ได้

ถ้าโมเดล ML หรูหราของคุณแพ้ seasonal naive baseline แสดงว่ามี bug ซึ่งส่วนใหญ่มักเป็น future leakage ใน feature, วิธีการประเมินผลที่ไม่ถูกต้อง หรืออนุกรมนั้นสุ่มจริง ๆ และคาดการณ์ไม่ได้

### เคล็ดลับเชิงปฏิบัติ

1. **เริ่มจากการพล็อตกราฟ** ก่อนทำโมเดลใด ๆ ให้พล็อตอนุกรมดิบ มองหาแนวโน้ม ฤดูกาล outlier และ structural break (การเปลี่ยนแปลงพฤติกรรมอย่างฉับพลัน) การดูด้วยตา 30 วินาทีมักให้ข้อมูลมากกว่าการวิเคราะห์อัตโนมัติหนึ่งชั่วโมง

2. **Differencing ก่อน แล้วค่อยทำโมเดล** ถ้าอนุกรมมีแนวโน้มชัดเจน ให้ทำ differencing ก่อนสร้าง lag feature โมเดลแบบ tree จัดการแนวโน้มได้ แต่ linear model ที่ไม่มีพจน์แนวโน้มชัดเจนทำไม่ได้ หยุดเมื่ออนุกรมเป็น stationary แล้ว เพราะ differencing ทุกรอบเพิ่ม noise และทิ้งข้อมูลระดับ (level) ไป

3. **เก็บข้อมูลทดสอบอย่างน้อยหนึ่งรอบฤดูกาลเต็ม** ถ้ามีฤดูกาลรายสัปดาห์ test set ต้องมีอย่างน้อยหนึ่งสัปดาห์เต็ม ถ้าเป็นรายเดือน ก็อย่างน้อยหนึ่งเดือนเต็ม มิฉะนั้นคุณจะประเมินไม่ได้ว่าโมเดลจับรูปแบบฤดูกาลได้หรือไม่

4. **ติดตามผลเมื่อใช้งานจริง** โมเดลอนุกรมเวลาเสื่อมลงตามเวลาเมื่อโลกเปลี่ยนไป ติดตาม prediction error แบบ rolling เมื่อ error เริ่มเพิ่มขึ้น ให้เทรนโมเดลใหม่ด้วยข้อมูลล่าสุด

5. **ระวังการเปลี่ยนระบอบ (regime change)** โมเดลที่เทรนด้วยข้อมูลก่อนช่วงการระบาดจะพยากรณ์พฤติกรรมหลังการระบาดไม่ได้ ให้ใส่ตัวบ่งชี้ของ regime change ที่รู้อยู่แล้วเป็น feature หรือใช้ sliding window ที่ลืมข้อมูลเก่า

6. **ทำ log transform กับอนุกรมที่เบ้** รายได้ ราคา และจำนวนนับมักเบ้ไปทางขวา การใช้ log ทำให้ variance คงที่ และทำให้รูปแบบแบบคูณกลายเป็นแบบบวก ซึ่ง linear model จัดการได้ พยากรณ์ใน log space แล้วใช้ exponential เพื่อกลับไปยังหน่วยเดิม

## แบบฝึกหัด (Exercises)

1. **การทดลอง stationarity** สร้างอนุกรมที่มีแนวโน้มเชิงเส้น ตรวจ stationarity ด้วย rolling statistics ทำ first differencing แล้วตรวจอีกครั้ง สำหรับแนวโน้มกำลังสองต้องทำ differencing กี่รอบ
2. **การเลือก lag** คำนวณ ACF บนอนุกรมที่มีฤดูกาล (period=7) lag ไหนมี autocorrelation สูงที่สุด สร้าง lag feature โดยใช้เฉพาะ lag เหล่านั้น (ไม่ใช่ lag ที่ต่อเนื่องกัน) ความแม่นยำดีขึ้นเมื่อเทียบกับการใช้ lag 1 ถึง 7 หรือไม่
3. **Walk-forward กับ random split** เทรน Ridge regression บน lag feature ประเมินด้วย random split 80/20 และด้วย walk-forward validation random split ประเมินประสิทธิภาพสูงเกินจริงไปเท่าไร
4. **Feature engineering** เพิ่ม rolling mean (window=7), rolling std (window=7) และ feature วันในสัปดาห์เข้าไปใน lag feature เปรียบเทียบความแม่นยำที่มีและไม่มีส่วนเพิ่มเหล่านี้ โดยใช้ walk-forward validation
5. **การพยากรณ์หลายขั้น** ปรับ AR model ให้พยากรณ์ล่วงหน้า 5 ขั้นแทนที่จะเป็น 1 ขั้น เปรียบเทียบสองกลยุทธ์ (ก) พยากรณ์ทีละขั้น แล้วใช้ค่าพยากรณ์เป็น input ของขั้นถัดไป (recursive) และ (ข) เทรนโมเดลแยกแต่ละ horizon (direct) แบบไหนแม่นกว่ากัน

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Stationarity | "สถิติไม่เปลี่ยนตามเวลา" | อนุกรมที่ค่าเฉลี่ย variance และโครงสร้าง autocorrelation คงที่ตลอดเวลา |
| Differencing | "ลบค่าที่อยู่ติดกัน" | การคำนวณ $y[t] - y[t-1]$ เพื่อขจัดแนวโน้มและทำให้เป็น stationary |
| Autocorrelation (ACF) | "อนุกรมมีความสัมพันธ์กับตัวเองอย่างไร" | ความสัมพันธ์ระหว่างอนุกรมเวลากับสำเนาที่เลื่อนของตัวเอง เป็นฟังก์ชันของ lag |
| Partial autocorrelation (PACF) | "มีแค่ความสัมพันธ์โดยตรง" | autocorrelation ที่ lag $k$ หลังจากตัดผลของทุก lag ที่สั้นกว่าออกไปแล้ว |
| Lag features | "ค่าในอดีตเป็น input" | การใช้ $y[t-1], y[t-2], \ldots, y[t-k]$ เป็น feature เพื่อพยากรณ์ $y[t]$ |
| Walk-forward validation | "cross-validation ที่เคารพลำดับเวลา" | การประเมินที่ข้อมูลเทรนมาก่อนข้อมูลทดสอบตามลำดับเวลาเสมอ |
| ARIMA | "โมเดลอนุกรมเวลาคลาสสิก" | AutoRegressive Integrated Moving Average: รวมค่าในอดีต (AR) differencing (I) และ error ในอดีต (MA) |
| Seasonality | "รูปแบบปฏิทินที่วนซ้ำ" | วงจรที่สม่ำเสมอและคาดการณ์ได้ในอนุกรมเวลา ซึ่งผูกกับช่วงเวลาตามปฏิทิน (รายวัน รายสัปดาห์ รายปี) |
| Trend | "ทิศทางระยะยาว" | การเพิ่มขึ้นหรือลดลงอย่างต่อเนื่องของระดับอนุกรมตามเวลา |
| Expanding window | "ใช้ประวัติทั้งหมด" | walk-forward validation ที่ข้อมูลเทรนเพิ่มขึ้นในทุก fold |
| Sliding window | "ประวัติขนาดคงที่" | walk-forward validation ที่ข้อมูลเทรนเป็นหน้าต่างความยาวคงที่ที่เลื่อนไปข้างหน้า |

## อ่านเพิ่มเติม (Further Reading)

- [Hyndman and Athanasopoulos, Forecasting: Principles and Practice (3rd ed.)](https://otexts.com/fpp3/) -- ตำราอนุกรมเวลาฟรีที่ดีที่สุด
- [scikit-learn Time Series Split](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html) -- walk-forward splitter ของ sklearn
- [statsmodels ARIMA docs](https://www.statsmodels.org/stable/generated/statsmodels.tsa.arima.model.ARIMA.html) -- การ implement ARIMA พร้อม diagnostics
- [Makridakis et al., The M5 Competition (2022)](https://www.sciencedirect.com/science/article/pii/S0169207021001874) -- การแข่งขันพยากรณ์ขนาดใหญ่ที่แสดงให้เห็นว่าวิธี ML เทียบกับวิธีทางสถิติเป็นอย่างไร
