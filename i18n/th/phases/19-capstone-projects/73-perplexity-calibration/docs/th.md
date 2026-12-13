# Perplexity และ Calibration (Perplexity and Calibration)

> ถ้าโมเดลของคุณบอกว่ามั่นใจ 90 เปอร์เซ็นต์กับคำตอบหนึ่งพันข้อ แต่ตอบถูกหกร้อยข้อ แปลว่ามัน calibrate ได้ไม่ดี Calibration เป็นครึ่งหนึ่งของ eval ที่น่าเชื่อถือ อีกครึ่งคือ perplexity ซึ่งบอกว่าโมเดลคิดว่าข้อความที่ไม่เคยเห็นในชุดทดสอบนั้นสมเหตุสมผลหรือไม่

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track B foundations, lessons 70 and 71
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning objectives)

- คำนวณ token-level perplexity บน held-out corpus จาก log-probability เชิงลบของแต่ละ token ที่ model adapter ส่งมาให้
- คำนวณ expected calibration error (ECE) ของ classifier หรือ multiple-choice eval จาก predicted probability ที่แบ่งเป็น bin
- คำนวณ Brier score (mean squared error เทียบกับ indicator ของความถูกต้อง) และอธิบายว่ามันทำอะไรที่ ECE ทำไม่ได้ในกรณีใด
- สร้างข้อมูลของ reliability diagram ที่จำเป็นสำหรับการพล็อตเส้นโค้ง confidence เทียบกับ accuracy
- เชื่อมทั้งสามตัวเข้ากับ eval harness เพื่อให้ runner แนบค่า `perplexity`, `ece` และ `brier` ลงในรายงานของโมเดลได้

```figure
cd-reliability-diagram
```

## Perplexity บอกอะไรคุณบ้าง (What perplexity tells you)

Perplexity คือค่า exponential ของ negative log-likelihood เฉลี่ยต่อ token ยิ่งต่ำยิ่งดี Perplexity เท่ากับหนึ่งหมายความว่าโมเดลให้ความน่าจะเป็นหนึ่งกับทุก token จริง Perplexity เท่ากับขนาด vocabulary หมายความว่าโมเดลให้น้ำหนักเท่ากันทุกตัว และไม่ได้เรียนรู้อะไรเลย ตัวเลขจริงจะอยู่ระหว่างนั้น โมเดล base ปี 2026 ที่ดีบน WikiText-103 จะอยู่ราว 8 ถึง 12 ส่วนโมเดลที่แย่บนข้อความเดียวกันจะอยู่ที่ 50 ขึ้นไป

Harness ไม่ได้คำนวณ log-probability เอง ค่าเหล่านั้นมาจาก model adapter หน้าที่ของ harness คือการรวมค่า โดยรับรายการ log-probability ต่อ token รายการจำนวน token ต่อ sequence แล้วคืนค่า corpus perplexity

```python
def perplexity(neg_log_probs, token_counts):
    total_nll = sum(neg_log_probs)
    total_tokens = sum(token_counts)
    return math.exp(total_nll / total_tokens)
```

การ implement จัดการกรณี token เป็นศูนย์ และตรวจว่า negative log-probability ต่างๆ ไม่เป็นลบ ข้อผิดพลาดที่พบบ่อยคือลืมใส่เครื่องหมายลบ adapter ที่คืนค่า `log p` แทนที่จะเป็น `-log p` จะทำให้ perplexity ต่ำกว่าหนึ่ง ซึ่งเป็นไปไม่ได้ ฟังก์ชันจะจับข้อผิดพลาดนี้ว่าเป็นการละเมิดสัญญา

## ECE วัดอะไร (What ECE measures)

Expected calibration error จัดกลุ่มการทำนายตาม confidence ออกเป็นจำนวน bin ที่กำหนดไว้ตายตัว แล้ววัดค่าเฉลี่ยของช่องว่างระหว่าง confidence กับ accuracy ในแต่ละ bin โดยถ่วงน้ำหนักด้วยขนาดของ bin

```mermaid
flowchart TD
    A[N predictions with confidence p and correctness y] --> B[bin by p into M bins]
    B --> C[for each bin compute avg confidence and avg accuracy]
    C --> D[gap = abs avg conf - avg acc]
    D --> E[weighted by bin size / N]
    E --> F[ECE = sum of weighted gaps]
```

สูตรมาตรฐานใช้สิบ bin ที่กว้างเท่ากันบนช่วง `[0, 1]` การ implement รองรับจำนวน bin ที่เป็นจำนวนเต็มบวกเท่าใดก็ได้ เราเปิดพารามิเตอร์ `bins` ให้ runner เลือกได้ระหว่างค่าที่ใช้ในการตีพิมพ์ (10) และค่าที่ใช้ในการเปรียบเทียบ (15)

ECE ได้รับผลกระทบจากจำนวน bin และขนาดของตัวอย่าง ถ้ามีสิบ bin และการทำนายหนึ่งร้อยข้อ คุณจะแยกไม่ออกระหว่าง ECE 0.02 กับสัญญาณรบกวนแบบสุ่ม การ implement จึงคืนจำนวน bin ที่มีข้อมูลควบคู่กับค่า ECE เพื่อให้ runner ปฏิเสธที่จะรายงานค่าเดียวเมื่อตัวอย่างมีน้อยเกินไป

## Brier score ทำอะไรที่ ECE ทำไม่ได้ (What Brier score does that ECE does not)

ECE สนใจเพียงค่าเฉลี่ยของช่องว่างในแต่ละ bin โดยใช้ค่าสัมบูรณ์ของช่องว่างต่อ bin ดังนั้นช่องว่างในแต่ละ bin จึงไม่หักล้างกัน แต่ภายใน bin เดียวอาจหักล้างกันได้ ถ้าการทำนายบางข้อใน bin มั่นใจเกินไปและบางข้อไม่มั่นใจพอ ค่าเฉลี่ยของ bin อาจตรงกัน ทำให้ bin นั้นแทบไม่เพิ่มค่าให้ ECE ทั้งที่การทำนายแต่ละข้อ calibrate ได้ไม่ดี Brier score วัดความคลาดเคลื่อนยกกำลังสองเทียบกับผลลัพธ์จริงของแต่ละการทำนาย จึงลงโทษความกระจัดกระจายโดยตรง

สำหรับผลลัพธ์แบบ binary Brier เท่ากับ `mean((p_i - y_i)^2)` ซึ่งสามารถแยกออกเป็น reliability, resolution และ uncertainty เราคำนวณทั้งค่าคะแนนและการแยกส่วนนี้ runner รายงานค่า scalar แต่บันทึกการแยกส่วนไว้สำหรับ dashboard

```python
def brier(p, y):
    return float(np.mean((p - y) ** 2))
```

## ข้อมูลของ reliability diagram (Reliability diagram data)

Reliability diagram พล็อต confidence ที่ทำนายไว้เทียบกับ accuracy เชิงประจักษ์ในแต่ละ bin เส้นทแยงมุมคือ calibration ที่สมบูรณ์แบบ ฟังก์ชันคืนค่าสามอาร์เรย์ ได้แก่ confidence เฉลี่ยต่อ bin, accuracy เฉลี่ยต่อ bin และจำนวนต่อ bin โค้ดสำหรับการพล็อตอยู่ในขั้นตอนถัดไป บทเรียนนี้หยุดที่รูปแบบของข้อมูล

```mermaid
flowchart LR
    A[predictions, confidences] --> B[bin edges 0 to 1]
    B --> C[per-bin mean confidence]
    B --> D[per-bin mean accuracy]
    B --> E[per-bin count]
    C --> R[reliability data triple]
    D --> R
    E --> R
```

tuple ที่คืนค่ากลับมาคือสิ่งที่ชั้นที่เรียกใช้งานต้องการเพื่อวาดกราฟ หรือคำนวณ ECE รูปแบบอื่นที่กำหนดเอง (adaptive ECE, sweep ECE ฯลฯ) เรา return เป็น numpy array เพื่อให้โค้ดส่วนล่างไม่ต้องแปลงค่าเอง

## แหล่งที่มาของ confidence (Confidence sources)

Harness ไม่ได้สมมติว่า confidence มาจาก softmax มันรับตัวเลขใดก็ได้ในช่วง `[0, 1]` สำหรับแต่ละการทำนาย สำหรับงาน multiple-choice confidence ตามธรรมชาติคือ `softmax over option log-likelihoods` สำหรับ free-text confidence ตามธรรมชาติคือความน่าจะเป็นที่โมเดลรายงานเอง หรือค่า exponential ของ log-likelihood เฉลี่ย eval เพียงแค่รับตัวเลขนั้นไปใช้ ส่วนว่ามันมาจากไหนเป็นหน้าที่ของ adapter

## กรณีขอบ (Edge cases)

- การทำนายผิดทั้งหมด: ECE คือค่า confidence เฉลี่ย Brier สูง และ perplexity คือสิ่งที่โมเดลคิดเกี่ยวกับข้อความนั้น
- การทำนายถูกทั้งหมดด้วย confidence สูง: ECE ใกล้ศูนย์ และ Brier ใกล้ศูนย์
- ตัวทำนายที่ไม่แน่นอนอย่างสมบูรณ์ที่ p=0.5: ทุกการทำนายตกอยู่ใน bin เดียว ดังนั้น ECE เป็น `|0.5 - accuracy|` Brier เท่ากับ 0.25 พอดี เพราะ `(0.5 - y)^2 = 0.25` ไม่ว่า `y` จะเป็น 0 หรือ 1
- input ว่าง: ECE, Brier และ reliability คืนค่า `0.0` (หรือ array ที่เติมศูนย์) ส่วน perplexity คืนค่า `NaN` สำหรับกรณีที่ไม่มี token ไม่มีเส้นทางใดในนี้ที่ส่งคำเตือน runner จะตรวจค่าและตัดสินใจเองว่าจะรายงานหรือข้าม

กรณีเหล่านี้ถูกเขียนไว้ในเทสต์ โมเดลจริงบน benchmark จริงจะไม่เจอกรณีเหล่านี้ แต่ adapter ที่มีบั๊กหรือตัวอย่างขนาดเล็กจะเจอ และ runner ไม่ควร crash

## Dispatch

Calibration ไม่ใช่ metric ระดับงานเดียวอย่าง F1 แต่เป็นรายงานระดับโมเดล runner สะสมคู่ `(confidence, correct)` ตลอด eval ทั้งหมด แล้วคำนวณ ECE, Brier และข้อมูล reliability เพียงครั้งเดียว ส่วน perplexity คำนวณบน held-out text corpus แยกจากการให้คะแนนรายงานทีละงาน

interface เป็นดังนี้:

```python
report = CalibrationReport.from_predictions(confidences, correct)
report.ece          # float
report.brier        # float
report.reliability  # tuple of three numpy arrays
report.populated_bins  # int
```

`PerplexityResult.from_token_nll(neg_log_probs, token_counts)` คืนค่า perplexity และค่า negative log-likelihood เฉลี่ยต่อ token

## บทเรียนนี้ไม่ได้ทำอะไร (What this lesson does not do)

บทเรียนนี้ไม่เรียกโมเดล ไม่ implement softmax และไม่ประมาณค่า confidence จาก output token นั่นเป็นหน้าที่ของ adapter นอกจากนี้ยังไม่ทำ temperature scaling หรือ Platt scaling ซึ่งเป็นวิธีแก้หลังการทำนายที่อยู่ในบทเรียนอื่น จุดประสงค์ของบทเรียนนี้คือทำให้ตัวเลขทั้งสาม (perplexity, ECE, Brier) น่าเชื่อถือและทำซ้ำได้

## วิธีอ่านโค้ด (How to read the code)

`main.py` กำหนด `perplexity`, `expected_calibration_error`, `brier_score`, `reliability_diagram` และ dataclass `CalibrationReport` / `PerplexityResult` เดโมรันบนการทำนายสังเคราะห์ที่รู้ค่าความจริง ได้แก่โมเดลที่ calibrate ดี โมเดลที่มั่นใจเกินไป และโมเดลที่มั่นใจไม่พอ เทสต์ใน `code/tests/test_calibration.py` ตรึงทุกกรณีขอบพร้อมค่าอ้างอิงสำหรับตัวทำนายสังเคราะห์เหล่านั้น

อ่าน `main.py` จากบนลงล่าง ลำดับของฟังก์ชันไล่จาก scalar ไปยัง vector และไปถึง report แต่ละฟังก์ชันมี docstring สั้นๆ ที่บอกสูตรและสัญญาของมัน

## ศึกษาต่อ (Going further)

Calibration คือแกนที่ถูกมองข้ามมากที่สุดใน eval ที่ตีพิมพ์ leaderboard ส่วนใหญ่รายงานตัวเลข accuracy เพียงตัวเดียวแล้วจบ โมเดลที่ชนะด้าน accuracy แต่แพ้ด้าน Brier จะเป็นการ deploy ใน production ที่แย่กว่าโมเดลที่คะแนน accuracy ต่ำกว่าไม่กี่จุด แต่รายงานความไม่แน่นอนของตัวเองได้อย่างน่าเชื่อถือ เมื่อคุณมีระบบ calibration พร้อมแล้ว ลองเพิ่ม temperature scaling บน validation slice ที่ held-out ไว้ คำนวณ ECE ใหม่ แล้วดูว่าช่องว่างแคบลง นั่นเป็นบทเรียนแยกต่างหาก แต่รากฐานอยู่ที่นี่
