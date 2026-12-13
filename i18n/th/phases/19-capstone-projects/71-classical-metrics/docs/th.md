# เมตริกแบบคลาสสิก (Classical Metrics)

> BLEU, ROUGE-L, F1, exact-match, accuracy เมตริกทั้งห้านี้ยังคงเป็นตัวเลขส่วนใหญ่ที่ใช้รายงานผลการประเมิน LLM ในงานตีพิมพ์ ให้คุณเขียนแต่ละตัวจากหลักการเบื้องต้น เพื่อให้เข้าใจว่าตัวเลขนั้นหมายถึงอะไร

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track B foundations, lesson 70
**Time:** ~90 min

## เป้าหมายการเรียนรู้ (Learning objectives)

- เขียน exact-match, F1 และ accuracy ระดับ token โดยกำหนดกฎการทำ tokenisation อย่างชัดเจน
- เขียน BLEU-4 ตั้งแต่ศูนย์: modified n-gram precision, ค่าเฉลี่ยเรขาคณิตเมื่อ n เท่ากับ 1 ถึง 4, และ brevity penalty
- เขียน ROUGE-L โดยใช้ longest common subsequence พร้อมการรวม precision และ recall ด้วย F-beta
- ทำ dispatch ตามฟิลด์ metric_name จากบทเรียนที่ 70 เพื่อให้ runner ไม่ต้องผูกกับเมตริกใดเมตริกหนึ่ง
- ตรึงพฤติกรรมด้วย reference vector ที่มาจากตัวอย่างที่คำนวณด้วยมือ ไม่ใช่จากไลบรารีของบุคคลที่สาม

```figure
cd-bleu-overlap
```

## ทำไมต้องเขียนเมตริกใหม่เอง (Why reimplement)

คุณจะเจอเปเปอร์ที่รายงาน BLEU 28.3 และอีกเปเปอร์ที่รายงาน BLEU 0.283 คุณจะเจอคะแนน ROUGE-L ที่ต่างกันถึงสิบคะแนนระหว่างสองไลบรารี เพราะไลบรารีหนึ่งแปลงเป็นตัวพิมพ์เล็กแต่อีกไลบรารีไม่แปลง วิธีที่เร็วที่สุดที่จะหายสับสนคือเขียนเมตริกเอง แล้วชี้ได้ว่าบรรทัดไหนเป็นจุดที่เลือก tokenizer และบรรทัดไหนเป็นจุดที่ใช้ smoothing หลังจากนั้น การเทียบตัวเลขข้ามเปเปอร์ก็เหลือแค่การอ่านการตั้งค่าเมตริก ไม่ต้องมาเถียงกันเรื่องไลบรารี

แค่ stdlib กับ numpy ก็เพียงพอ BLEU คือการนับและการ clamp ROUGE-L คือ dynamic programming F1 คือการหาส่วนที่ซ้ำกันของ token ส่วนที่ยากที่สุดคือการเลือก tokenizer แล้วยึดตามนั้นให้ได้

## การแบ่งโทเคน (Tokenisation)

tokenizer คือ `re.findall(r"\w+", text.lower())` แปลงเป็นตัวพิมพ์เล็ก เก็บเฉพาะช่วงของตัวอักษรที่เป็น word character (ตัวอักษร ตัวเลข และขีดล่าง) แล้วตัดทุกอย่างที่เหลือทิ้ง ทุกเมตริกในบทเรียนนี้ใช้ tokenizer ตัวนี้เหมือนกันทั้งหมด runner เลือกเองไม่ได้ ถ้าคุณเปลี่ยน tokenizer แสดงว่าคุณกำลังรันเบนช์มาร์กคนละตัว

```python
TOKEN_RE = re.compile(r"\w+", re.UNICODE)
def tokenize(text):
    return TOKEN_RE.findall(text.lower())
```

นี่เป็นการทำให้เรียบง่ายขึ้นโดยตั้งใจ ระบบจริงต้องใส่ใจภาษา CJK, contraction และ identifier ในโค้ด ประเด็นของบทเรียนนี้คือ tokenizer เป็นข้อตกลง ไม่ใช่ตัวปรับค่า

## Exact Match

```python
def exact_match(pred, targets):
    return float(any(pred.strip() == t.strip() for t in targets))
```

ให้ค่า 1.0 หรือ 0.0 ต่อหนึ่ง task ค่ารวมทั้ง dataset คือค่าเฉลี่ย เมตริกนี้ใช้งานหนักกับ task ด้านการคำนวณ, MCQ และการจำแนกประเภทแบบสั้น

## F1 ระดับ token (Token-level F1)

สร้าง multiset ของ token สำหรับ prediction และ target ค่า precision คือส่วนที่ multiset ซ้ำกันหารด้วย multiset ของ prediction ค่า recall คือส่วนที่ซ้ำกันเดียวกันหารด้วย multiset ของ target ค่า F1 คือค่าเฉลี่ยฮาร์มอนิก โค้ดจัดการกรณีขอบเมื่อ prediction ว่างและเมื่อ target ว่างไว้แล้ว

```mermaid
flowchart LR
    A[pred text] -->|tokenize| P[pred tokens]
    B[target text] -->|tokenize| T[target tokens]
    P --> X[multiset intersection]
    T --> X
    X --> PR[precision = inter / pred]
    X --> RE[recall = inter / target]
    PR --> F[F1 = 2 P R / P + R]
    RE --> F
```

สำหรับ task ที่มีหลาย target เราใช้ค่า F1 ที่ดีที่สุดจากรายการ target ซึ่งตรงกับพฤติกรรมแบบ SQuAD ที่รายงานกันอย่างแพร่หลายในงานวิจัย

## BLEU-4

BLEU เป็นเมตริกมาตรฐานของการแปลภาษาด้วยเครื่อง และยังปรากฏในงานสรุปความอยู่ สูตรที่เราใช้คือ BLEU-4 ระดับประโยค ให้คะแนนต่อคู่ prediction กับ reference โดยใช้ brevity penalty มาตรฐาน และ additive-one smoothing กับจำนวน modified n-gram เพื่อไม่ให้ 4-gram ที่ขาดหายไปเพียงตัวเดียวดึงคะแนนลงเป็นศูนย์

สำหรับแต่ละคู่ candidate-reference เรานับ modified n-gram precision เมื่อ n เท่ากับ 1, 2, 3, 4 Modified precision จะตัดจำนวน n-gram ของ candidate ให้ไม่เกินจำนวนสูงสุดของ n-gram นั้นใน reference ใดๆ ดังนั้น candidate จะเพิ่มคะแนนด้วยการพูดซ้ำวลีเดียวไม่ได้ ค่าเฉลี่ยเรขาคณิตของ precision ทั้งสี่ค่าจะถูกคูณด้วย brevity penalty

```mermaid
flowchart TD
    A[candidate tokens] --> B[count n-grams n=1..4]
    R[reference tokens] --> C[max count per n-gram]
    B --> D[clipped n-gram count]
    C --> D
    D --> E[modified precision p_n]
    A --> F[candidate length c]
    R --> G[reference length r]
    F --> BP[BP = 1 if c>=r else exp 1 - r/c]
    G --> BP
    E --> M[geometric mean of p_n]
    M --> S[BLEU = BP * geo mean]
    BP --> S
```

กฎ smoothing คือสิ่งที่ Lin และ Och เรียกว่า method 1: บวกหนึ่งทั้งตัวเศษและตัวส่วนของ n-gram precision ทุกตัวก่อนหาค่าล็อก วิธีนี้ป้องกัน `log 0` เมื่อ reference ไม่มี 4-gram ที่ตรงกัน และให้ค่าใกล้เคียงกับค่าที่ไม่ทำ smoothing เมื่อ candidate ยาว

## ROUGE-L

ROUGE-L เปรียบเทียบ longest common subsequence ของลำดับ token ระหว่าง candidate กับ reference LCS จับลำดับของคำได้โดยไม่บังคับให้คำต้องอยู่ติดกัน จึงเป็นเมตริกสรุปความที่ใช้เป็นค่าเริ่มต้น เราคำนวณความยาว LCS ด้วยตาราง dynamic programming มาตรฐาน จากนั้นหา recall เป็น `lcs / reference length` และ precision เป็น `lcs / candidate length` แล้วรวมด้วย F-beta โดยให้ beta เท่ากับหนึ่งเพื่อได้รูปแบบ F1 ที่สมมาตร

```python
def lcs_length(a, b):
    n, m = len(a), len(b)
    dp = numpy.zeros((n + 1, m + 1), dtype=int)
    for i in range(n):
        for j in range(m):
            if a[i] == b[j]:
                dp[i+1, j+1] = dp[i, j] + 1
            else:
                dp[i+1, j+1] = max(dp[i+1, j], dp[i, j+1])
    return int(dp[n, m])
```

ตารางแบบ numpy ทำให้โค้ดอ่านง่าย ใช้ list ของ Python ล้วนก็ทำได้เช่นกัน task ที่เลือกใช้ ROUGE-L ต้องจ่ายต้นทุน $O(n m)$ ต่อ task สำหรับความยาวสรุปทั่วไป ต้นทุนนี้ยังต่ำกว่าหนึ่งมิลลิวินาที

## ความแม่นยำ (Accuracy)

สำหรับ task การจำแนกประเภท accuracy ลดรูปเป็น exact-match: prediction ได้ 1 คะแนนถ้าตรงกับ target ที่ normalise แล้วตัวใดตัวหนึ่งในรายการ เราเปิดเผยเป็นฟังก์ชันแยกต่างหาก เพื่อให้ dispatcher ทำ dispatch ตาม `metric_name` ได้โดยไม่ต้องเทียบสตริงภายใน runner

## สัญญาของ dispatch (Dispatch contract)

จุดเข้าใช้งานเดียวคือ `score(metric_name, prediction, targets)` ซึ่งคืนค่า float ในช่วง `[0, 1]` runner ไม่แตกสาขาตามชื่อเมตริก แต่ส่งต่อการเรียกแล้วเขียนผลลัพธ์ นี่คือส่วนที่บทเรียนที่ 75 จะนำไปเชื่อมกับ task spec จากบทเรียนที่ 70

```python
def score(metric_name, pred, targets):
    if metric_name == "exact_match":
        return exact_match(pred, targets)
    if metric_name == "f1":
        return max(f1_score(pred, t) for t in targets)
    if metric_name == "bleu_4":
        return max(bleu4(pred, t) for t in targets)
    if metric_name == "rouge_l":
        return max(rouge_l(pred, t) for t in targets)
    if metric_name == "accuracy":
        return accuracy(pred, targets)
    raise ValueError(f"unknown metric_name: {metric_name}")
```

`code_exec` จะจัดการในบทเรียนที่ 72 และใส่เข้าไปใน dispatcher ที่นั่น

## สิ่งที่บทเรียนนี้ไม่ได้ทำ (What this lesson does not do)

บทเรียนนี้ไม่เรียกโมเดล ไม่ normalise generation เกินกว่าที่กฎ post-process จากบทเรียนที่ 70 ทำไปแล้ว ไม่คำนวณ confidence interval และไม่ทำ BLEURT หรือ BERTScore (ซึ่งต้องใช้โมเดลและอยู่ในอีกบทเรียนหนึ่ง) ประเด็นคือพื้นฐาน: ห้าเมตริก หนึ่ง tokenizer และหนึ่ง dispatch table

## วิธีอ่านโค้ด (How to read the code)

`main.py` กำหนดแต่ละเมตริกเป็นฟังก์ชันอิสระ พร้อม dispatcher ส่วน reference vector อยู่ในบล็อก `_reference_examples` ท้ายไฟล์ เดโมรัน dispatcher กับแปดตัวอย่างและพิมพ์คะแนนของแต่ละเมตริก เทสต์ใน `code/tests/test_metrics.py` ตรึง reference vector และทดสอบทุกกรณีขอบอย่างหนัก (prediction ว่าง, reference ว่าง, ไม่มี token ที่ตรงกัน, exact match, การตัดวลีที่ซ้ำ)

อ่าน `main.py` จากบนลงล่าง ฟังก์ชันเรียงตามความซับซ้อน exact_match และ accuracy มีบรรทัดเดียวต่อฟังก์ชัน F1 มีหกบรรทัด BLEU และ ROUGE-L เป็นส่วนหนักและมีคอมเมนต์อธิบายละเอียดเรื่องกฎ smoothing และความสัมพันธ์เวียนเกิดของ LCS

## ต่อยอดต่อไป (Going further)

เมตริกแบบคลาสสิกจำเป็นแต่ไม่เพียงพอ เมตริกเหล่านี้ให้รางวัลกับการซ้อนทับของพื้นผิวและมองข้ามความหมาย วิธีแก้คือซ้อนเมตริกที่ใช้โมเดลไว้ด้านบน (BLEURT, BERTScore, GEval) เมื่อคุณไว้ใจพื้นฐานแบบคลาสสิกแล้ว ซึ่งเป็นเรื่องของบทเรียนถัดไป ตอนนี้ให้ทำทั้งห้าตัวนี้ให้ใช้งานได้ ตรึงด้วยเทสต์ แล้วคุณจะได้ชุดเมตริกที่ตรวจสอบได้ เร็ว และทำซ้ำได้
