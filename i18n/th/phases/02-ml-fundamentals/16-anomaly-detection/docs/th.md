# การตรวจจับความผิดปกติ (Anomaly Detection)

> ปกติคือสิ่งที่กำหนดได้ง่าย ผิดปกติคือทุกสิ่งที่ไม่เข้ากับกรอบนั้น

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 2, Lessons 01-09
**Time:** ~75 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียนวิธีการตรวจจับความผิดปกติ Z-score, IQR และ Isolation Forest ตั้งแต่ศูนย์
- แยกความแตกต่างระหว่างความผิดปกติแบบจุด (point), แบบตามบริบท (contextual) และแบบกลุ่ม (collective) และเลือกวิธีการตรวจจับที่เหมาะกับแต่ละแบบ
- อธิบายว่าเหตุใดการตรวจจับความผิดปกติจึงถูกกำหนดกรอบเป็นการสร้างโมเดลของข้อมูลปกติ แทนที่จะเป็นการจำแนกความผิดปกติ
- เปรียบเทียบการตรวจจับความผิดปกติแบบ unsupervised กับการจำแนกแบบ supervised และประเมินการแลกเปลี่ยนระหว่างความครอบคลุมของความผิดปกติรูปแบบใหม่กับ precision

## ปัญหา (The Problem)

บัตรเครดิตใบหนึ่งถูกใช้ที่นิวยอร์กตอนบ่ายสองโมง แล้วถูกใช้ที่โตเกียวตอนบ่ายสองโมงห้านาที เซ็นเซอร์ในโรงงานอ่านค่าได้ 150 องศา ทั้งที่ช่วงปกติคือ 80-120 เซิร์ฟเวอร์ส่ง request 50,000 ครั้งต่อวินาที ทั้งที่ค่าเฉลี่ยรายวันอยู่ที่ 200

เหล่านี้คือความผิดปกติ และการหาให้เจอมีความสำคัญ การฉ้อโกงสร้างความเสียหายหลายพันล้าน ความล้มเหลวของอุปกรณ์ทำให้เสียเวลาทำงาน การบุกรุกเครือข่ายทำให้ข้อมูลเสียหาย

ความท้าทายคือ คุณแทบไม่มีตัวอย่างความผิดปกติที่ติด label การฉ้อโกงคิดเป็นเพียง 0.1% ของธุรกรรม และความล้มเหลวของอุปกรณ์เกิดขึ้นไม่กี่ครั้งต่อปี คุณเทรน classifier มาตรฐานไม่ได้ เพราะแทบไม่มีข้อมูลในกลุ่มความผิดปกติให้โมเดลเรียนรู้ ต่อให้มี label อยู่บ้าง ความผิดปกติที่คุณเคยเห็นก็ไม่ใช่ทุกประเภทที่จะเจอ รูปแบบการฉ้อโกงของวันพรุ่งนี้จะแตกต่างจากวันนี้

การตรวจจับความผิดปกติพลิกโจทย์นี้ แทนที่จะเรียนรู้ว่าอะไรคือความผิดปกติ ให้เรียนรู้ว่าอะไรคือความปกติ สิ่งใดที่เบี่ยงเบนจากความปกติถือว่าน่าสงสัย วิธีนี้ไม่ต้องใช้ label ปรับตัวได้กับความผิดปกติรูปแบบใหม่ และขยายขนาดรองรับชุดข้อมูลมหาศาลได้
## แนวคิด (The Concept)

### ประเภทของ anomaly

anomaly ไม่ได้มีรูปแบบเดียวกันทั้งหมด:

- **Point anomaly** คือข้อมูลจุดเดียวที่ผิดปกติโดยไม่ขึ้นกับบริบท เช่น ค่าอุณหภูมิ 500 องศา หรือธุรกรรมมูลค่า $50,000 from an account that normally spends $50
- **Contextual anomaly** คือข้อมูลที่ผิดปกติเมื่อพิจารณาจากบริบท เช่น อุณหภูมิ 90 องศาเป็นเรื่องปกติในฤดูร้อน แต่ผิดปกติในฤดูหนาว ค่าเดียวกันแต่บริบทต่างกัน
- **Collective anomaly** คือลำดับของข้อมูลที่ผิดปกติเมื่อพิจารณาเป็นกลุ่ม ทั้งที่แต่ละจุดอาจดูปกติ การล็อกอินล้มเหลวห้าครั้งถือว่าปกติ แต่ล้มเหลวติดกันห้าสิบครั้งคือการโจมตีแบบ brute-force

ส่วนใหญ่ method ใช้ตรวจจับ point anomaly ได้ Contextual anomaly ต้องใช้ feature ด้านเวลาหรือตำแหน่ง ส่วน collective anomaly ต้องใช้ method ที่เข้าใจลำดับของข้อมูล

```mermaid
flowchart TD
    A[Anomaly Types] --> B[Point Anomaly]
    A --> C[Contextual Anomaly]
    A --> D[Collective Anomaly]

    B --> B1["Single unusual value<br/>Temperature: 500F"]
    C --> C1["Unusual in context<br/>90F in January"]
    D --> D1["Unusual sequence<br/>50 failed logins"]

    style B fill:#fdd,stroke:#333
    style C fill:#ffd,stroke:#333
    style D fill:#fdf,stroke:#333
```

### กรอบคิดแบบ unsupervised

ใน classification ทั่วไป คุณมี label ของทั้งสองคลาส ส่วนใน anomaly detection โดยทั่วไปจะเจอหนึ่งในสามสถานการณ์:

1. **Unsupervised เต็มรูปแบบ** ไม่มี label เลย คุณ fit detector กับข้อมูลทั้งหมดและหวังว่า anomaly มีน้อยพอที่จะไม่ทำให้โมเดล "ปกติ" เสียหาย
2. **Semi-supervised** คุณมีชุดข้อมูลปกติที่สะอาดเท่านั้น คุณ fit กับชุดสะอาดนี้แล้วให้คะแนนข้อมูลอื่นทั้งหมด นี่คือการตั้งค่าที่แข็งแกร่งที่สุดเมื่อทำได้
3. **Weakly supervised** คุณมี anomaly ที่ติด label ไว้จำนวนหนึ่ง ใช้ข้อมูลนี้สำหรับประเมินผล ไม่ใช่สำหรับเทรน เทรนแบบ unsupervised แล้ววัด precision/recall บนชุดที่มี label

ข้อสรุปสำคัญคือ anomaly detection แตกต่างจาก classification โดยพื้นฐาน คุณกำลังสร้างโมเดลการกระจายของข้อมูลปกติ ไม่ใช่เส้นแบ่งการตัดสินใจระหว่างสองคลาส

### Supervised กับ unsupervised: การแลกเปลี่ยนที่ต้องพิจารณา

ถ้าคุณมี anomaly ที่ติด label ไว้ ควรใช้มันสำหรับเทรน (supervised classification) หรือใช้เพื่อประเมินผลเท่านั้น (unsupervised detection)?

**Supervised (มองเป็น classification):**
- ตรวจจับ anomaly ประเภทที่เคยเห็นมาแล้วได้ตรงๆ
- precision สูงกว่าสำหรับ anomaly ประเภทที่รู้จัก
- พลาด anomaly ประเภทใหม่ไปเลย
- ต้องเทรนใหม่ทุกครั้งที่มี anomaly ประเภทใหม่เกิดขึ้น
- ต้องการตัวอย่าง anomaly จำนวนมากพอ (ซึ่งมักจะน้อยเกินไป)

**Unsupervised (สร้างโมเดลของข้อมูลปกติ แล้ว flag ความเบี่ยงเบน):**
- ตรวจจับความเบี่ยงเบนจากปกติได้ทุกรูปแบบ รวมถึงประเภทใหม่
- ไม่ต้องการ anomaly ที่ติด label
- false positive rate สูงกว่า (ไม่ใช่ทุกอย่างที่ผิดปกติจะเป็นปัญหา)
- ทนทานต่อ distribution shift มากกว่า

ในทางปฏิบัติ ระบบที่ดีที่สุดมักผสมทั้งสองแบบเข้าด้วยกัน: ใช้ unsupervised detection เพื่อครอบคลุมในวงกว้าง ใช้โมเดลแบบ supervised สำหรับ anomaly ประเภทที่รู้จักและมีความสำคัญสูง และให้มนุษย์ตรวจสอบกรณีที่คลุมเครือ

### วิธี Z-score

วิธีที่ง่ายที่สุด คำนวณค่าเฉลี่ยและ standard deviation ของแต่ละ feature แล้ว flag จุดใดก็ตามที่ห่างจากค่าเฉลี่ยเกิน $k$ standard deviation

```text
z_score = (x - mean) / std
anomaly if |z_score| > threshold
```

threshold ค่าเริ่มต้นคือ 3.0 (ข้อมูลปกติ 99.7% ของการแจกแจงแบบ Gaussian จะอยู่ภายใน 3 standard deviation)

**ข้อดี:** เข้าใจง่าย เร็ว และตีความได้ (เช่น "ค่านี้ห่างจากปกติ 4.5 standard deviation")

**ข้อจำกัด:** สมมติว่าข้อมูลมีการแจกแจงแบบปกติ ไวต่อ outlier ในข้อมูลเทรน (outlier จะดึงค่าเฉลี่ยและทำให้ std สูงขึ้น ทำให้ตรวจจับได้ยากขึ้น) และใช้ไม่ได้กับการแจกแจงแบบ multimodal

**เหมาะกับงานแบบไหน:** การมอนิเตอร์ feature เดียวที่ข้อมูลมีรูปร่างคล้ายระฆังคว่ำ เช่น เวลาตอบสนองของเซิร์ฟเวอร์ ค่าความคลาดเคลื่อนในการผลิต หรือค่าเซ็นเซอร์ที่มี baseline คงที่

**เมื่อไหร่ที่ใช้ไม่ได้:** ข้อมูลที่มีหลาย cluster (เช่น สองสาขาออฟฟิศที่มี baseline อุณหภูมิต่างกัน) ข้อมูลที่เบ้ (skewed) (เช่น มูลค่าธุรกรรมที่ $1000 เกิดขึ้นน้อยแต่ไม่ได้ผิดปกติ) และข้อมูลที่มี outlier อยู่ในชุดเทรน

### วิธี IQR

ทนทานกว่า Z-score ใช้ interquartile range แทนค่าเฉลี่ยและ standard deviation

```
Q1 = 25th percentile
Q3 = 75th percentile
IQR = Q3 - Q1
lower_bound = Q1 - factor * IQR
upper_bound = Q3 + factor * IQR
anomaly if x < lower_bound or x > upper_bound
```

ค่า factor เริ่มต้นคือ 1.5

**ข้อดี:** ทนทานต่อ outlier (percentile ไม่ได้รับผลกระทบจากค่าที่สุดขั้ว) ใช้กับการแจกแจงแบบเบ้ได้ และไม่ต้องสมมติความเป็นปกติ

**ข้อจำกัด:** ใช้ได้แบบ univariate เท่านั้น (ทำงานกับแต่ละ feature แยกกัน) ตรวจจับ anomaly ที่ผิดปกติเฉพาะเมื่อพิจารณาหลาย feature รวมกันไม่ได้ (จุดหนึ่งอาจปกติในแต่ละ feature แต่ผิดปกติในพื้นที่ร่วม)

**หมายเหตุเชิงปฏิบัติ:** ค่า factor 1.5 ใน IQR สอดคล้องกับหนวดของ box plot จุดที่อยู่นอกหนวดถือเป็น outlier ที่เป็นไปได้ การใช้ 3.0 แทน 1.5 จะทำให้ detector ระมัดระวังมากขึ้น (flag น้อยลง false positive ก็น้อยลง) ค่า factor ที่เหมาะสมขึ้นอยู่กับว่าคุณยอมรับ false alarm ได้มากแค่ไหน

### Isolation Forest

ข้อสรุปสำคัญคือ anomaly มีจำนวนน้อยและแตกต่างจากข้อมูลอื่น เมื่อแบ่งข้อมูลแบบสุ่ม anomaly จะถูกแยกออกมาได้ง่ายกว่า เพราะต้องใช้การแบ่งแบบสุ่มจำนวนน้อยกว่าในการแยกออกจากส่วนที่เหลือ

```mermaid
flowchart TD
    A[All Data Points] --> B{Random Feature + Random Split}
    B --> C[Left Partition]
    B --> D[Right Partition]
    C --> E{Random Feature + Random Split}
    E --> F[Normal Point - deep in tree]
    E --> G[More splits needed...]
    D --> H["Anomaly - isolated quickly (short path)"]

    style H fill:#fdd,stroke:#333
    style F fill:#dfd,stroke:#333
```

**หลักการทำงาน:**
1. สร้าง random tree จำนวนมาก (เรียกว่า isolation forest)
2. ที่แต่ละ node สุ่มเลือก feature และค่าที่ใช้แบ่งระหว่างค่าต่ำสุดและค่าสูงสุดของ feature นั้น
3. แบ่งต่อไปจนทุกจุดถูกแยกออกมาอยู่ใน leaf ของตัวเอง
4. anomaly จะมี path length เฉลี่ยในทุก tree สั้นกว่า

**ทำไมวิธีนี้ใช้ได้:** จุดปกติอยู่ในบริเวณที่หนาแน่น ต้องแบ่งแบบสุ่มหลายครั้งเพื่อแยกจุดหนึ่งออกจากเพื่อนบ้าน ส่วน anomaly อยู่ในบริเวณที่เบาบาง แบ่งเพียงหนึ่งหรือสองครั้งก็แยกได้แล้ว

anomaly score คำนวณจาก path length เฉลี่ยในทุก tree แล้วนอร์มัลไลซ์ด้วย path length ที่คาดหวังของ random binary search tree:

```math
\text{score}(x) = 2^{-\text{average\_path\_length}(x) / c(n)}
```

โดยที่ `c(n)` คือ path length ที่คาดหวังสำหรับ $n$ ตัวอย่าง score ใกล้ 1 หมายถึง anomaly score ใกล้ 0.5 หมายถึงปกติ score ใกล้ 0 หมายถึงปกติมาก (อยู่ลึกในคลัสเตอร์ที่หนาแน่น)

**ข้อดี:** ไม่ต้องสมมติการแจกแจง ใช้ได้ในมิติสูง สเกลได้ดี (ความซับซ้อนเป็น sublinear เทียบกับจำนวนตัวอย่าง เพราะแต่ละ tree ใช้ subsample) และรองรับ feature ที่มีหลายประเภทได้

**ข้อจำกัด:** ตรวจจับ anomaly ในบริเวณที่หนาแน่นได้ยาก (masking effect) และการแบ่งแบบสุ่มจะได้ผลน้อยลงเมื่อมี feature ที่ไม่เกี่ยวข้องจำนวนมาก

**hyperparameter ที่สำคัญ:**
- `n_estimators`: จำนวน tree โดยทั่วไป 100 ก็เพียงพอ tree มากขึ้นจะได้ score ที่เสถียรขึ้น แต่การคำนวณช้าลง
- `max_samples`: จำนวนตัวอย่างต่อ tree ค่าเริ่มต้นในเปเปอร์ต้นฉบับคือ 256 ค่าที่น้อยลงทำให้แต่ละ tree แม่นยำน้อยลง แต่เพิ่มความหลากหลาย การ subsample คือสิ่งที่ทำให้ Isolation Forest เร็ว เพราะแต่ละ tree เห็นข้อมูลเพียงส่วนเล็กๆ
- `contamination`: สัดส่วน anomaly ที่คาดไว้ ใช้เพื่อกำหนด threshold เท่านั้น ไม่มีผลต่อตัว score

### Local Outlier Factor (LOF)

LOF เปรียบเทียบความหนาแน่นรอบๆ จุดหนึ่งกับความหนาแน่นรอบๆ เพื่อนบ้านของจุดนั้น จุดที่อยู่ในบริเวณเบาบางแต่ล้อมรอบด้วยบริเวณหนาแน่นถือว่าผิดปกติ

**หลักการทำงาน:**
1. สำหรับแต่ละจุด หา $k$ เพื่อนบ้านที่ใกล้ที่สุด
2. คำนวณ local reachability density (บริเวณใกล้เคียงหนาแน่นแค่ไหน)
3. เปรียบเทียบความหนาแน่นของแต่ละจุดกับความหนาแน่นของเพื่อนบ้าน
4. ถ้าจุดหนึ่งมีความหนาแน่นต่ำกว่าเพื่อนบ้านมาก ถือว่าเป็น outlier

**LOF score:**
- LOF ใกล้ 1.0 หมายถึงความหนาแน่นใกล้เคียงกับเพื่อนบ้าน (ปกติ)
- LOF มากกว่า 1.0 หมายถึงความหนาแน่นต่ำกว่าเพื่อนบ้าน (อาจเป็น anomaly)
- LOF มากกว่า 1.0 มาก (เช่น 2.0 ขึ้นไป) หมายถึงความหนาแน่นต่ำกว่าอย่างมีนัยสำคัญ (น่าจะเป็น anomaly)

ส่วน "local" สำคัญมาก ลองพิจารณาชุดข้อมูลที่มีสองคลัสเตอร์: คลัสเตอร์หนาแน่นที่มี 1000 จุด และคลัสเตอร์เบาบางที่มี 50 จุด จุดที่อยู่ริมของคลัสเตอร์เบาบางไม่ได้ผิดปกติในภาพรวม เพราะมีเพื่อนบ้าน 50 จุด แต่มันผิดปกติในระดับ local หากเพื่อนบ้านที่อยู่ใกล้ที่สุดมีความหนาแน่นมากกว่าตัวมันเอง LOF จับความละเอียดอ่อนนี้ที่วิธีแบบ global มองไม่เห็น

**ข้อดี:** ตรวจจับ local anomaly ได้ (จุดที่ผิดปกติในบริเวณใกล้เคียง แม้จะไม่ผิดปกติในภาพรวม) และใช้กับคลัสเตอร์ที่มีความหนาแน่นต่างกันได้

**ข้อจำกัด:** ช้าเมื่อข้อมูลมีขนาดใหญ่ ($O(n^2)$ สำหรับการ implement แบบตรงไปตรงมา) ไวต่อการเลือก $k$ และทำงานได้ไม่ดีในมิติที่สูงมาก (curse of dimensionality ส่งผลต่อการคำนวณระยะทาง)

### เปรียบเทียบ

| วิธี | สมมติฐาน | ความเร็ว | รองรับมิติสูง | ตรวจจับ local anomaly ได้ |
|--------|------------|-------|-------------------|------------------------|
| Z-score | การแจกแจงแบบปกติ | เร็วมาก | ได้ (ทีละ feature) | ไม่ได้ |
| IQR | ไม่มี (ทีละ feature) | เร็วมาก | ได้ (ทีละ feature) | ไม่ได้ |
| Isolation Forest | ไม่มี | เร็ว | ได้ | ได้บางส่วน |
| LOF | ระยะทางมีความหมาย | ช้า | ได้ไม่ดี | ได้ |

### ความท้าทายในการประเมินผล

การประเมิน anomaly detector ยากกว่าการประเมิน classifier:

- **class imbalance รุนแรง** ถ้ามี anomaly 0.1% การทำนายว่า "ปกติ" ทั้งหมดจะได้ accuracy 99.9% ซึ่ง accuracy ไม่มีประโยชน์เลย
- **AUROC อาจให้ภาพที่หลอกตา** เมื่อ imbalance สูง AUROC อาจดูดีได้ แม้โมเดลจะพลาด anomaly ส่วนใหญ่ที่ threshold ที่ใช้งานจริง
- **metric ที่ดีกว่า:** Precision@k (ในรายการ $k$ อันดับแรกที่ถูก flag มีกี่รายการที่เป็น anomaly จริง), AUPRC (พื้นที่ใต้กราฟ precision-recall) และ recall ที่ false positive rate คงที่

```mermaid
flowchart LR
    A[Raw Data] --> B[Train on Normal Data Only]
    B --> C[Score All Test Data]
    C --> D[Rank by Anomaly Score]
    D --> E[Evaluate Top-K Flagged Items]
    E --> F[Precision at K / AUPRC]

    style A fill:#f9f,stroke:#333
    style F fill:#9f9,stroke:#333
```

### Pipeline ของ anomaly detection

ในทางปฏิบัติ anomaly detection มีขั้นตอนการทำงานดังนี้:

1. **เก็บข้อมูล baseline** ในอุดมคติควรเป็นช่วงเวลาที่คุณรู้ว่าไม่มี anomaly (หรือมีน้อยมาก)
2. **Feature engineering** ใช้ feature ดิบร่วมกับ feature ที่คำนวณขึ้น (rolling statistics, time feature, ratio)
3. **เทรน detector** fit กับข้อมูล baseline โมเดลจะเรียนรู้ว่า "ปกติ" หน้าตาเป็นอย่างไร
4. **ให้คะแนนข้อมูลใหม่** ทุกการสังเกตใหม่จะได้ anomaly score
5. **เลือก threshold** กำหนดค่าตัดของ score นี่เป็นการตัดสินใจเชิงธุรกิจ threshold ที่สูงขึ้นหมายถึง false alarm น้อยลง แต่พลาด anomaly มากขึ้น
6. **แจ้งเตือนและตรวจสอบ** จุดที่ถูก flag จะถูกส่งให้มนุษย์ตรวจสอบหรือให้ระบบตอบสนองอัตโนมัติ
7. **เก็บ feedback** บันทึกว่าสิ่งที่ถูก flag เป็น anomaly จริงหรือเป็น false alarm ใช้ข้อมูลนี้ประเมิน detector และปรับ threshold ไปตามเวลา

Pipeline ไม่มีวันเสร็จสมบูรณ์ การแจกแจงของข้อมูลเปลี่ยนไป anomaly ประเภทใหม่เกิดขึ้น และ threshold ต้องได้รับการปรับ ควรมองระบบ anomaly detection เป็นระบบที่มีชีวิต ไม่ใช่โมเดลที่ทำครั้งเดียวจบ

```figure
f3-anomaly-fence
```
## สร้างเอง (Build It)
 
โค้ดใน `code/anomaly_detection.py` implement Z-score, IQR และ Isolation Forest ตั้งแต่ศูนย์

### Z-Score Detector

```python
def zscore_detect(X, threshold=3.0):
    mean = X.mean(axis=0)
    std = X.std(axis=0)
    std[std == 0] = 1.0
    z = np.abs((X - mean) / std)
    return z.max(axis=1) > threshold
```

เรียบง่ายและเป็น vectorized ระบบจะ flag จุดข้อมูลหากมี feature ใดเกิน threshold

### IQR Detector

```python
def iqr_detect(X, factor=1.5):
    q1 = np.percentile(X, 25, axis=0)
    q3 = np.percentile(X, 75, axis=0)
    iqr = q3 - q1
    iqr[iqr == 0] = 1.0
    lower = q1 - factor * iqr
    upper = q3 + factor * iqr
    outside = (X < lower) | (X > upper)
    return outside.any(axis=1)
```

### Isolation Forest ตั้งแต่ศูนย์

การ implement ตั้งแต่ศูนย์จะสร้าง isolation tree ที่แบ่ง feature space ออกเป็นส่วนๆ แบบสุ่ม:

```python
def _c_factor(n):
    if n <= 1:
        return 0.0
    if n == 2:
        return 1.0
    return 2.0 * (np.log(n - 1) + 0.5772156649) - 2.0 * (n - 1.0) / n


class IsolationTree:
    def __init__(self, max_depth):
        self.max_depth = max_depth

    def fit(self, X, depth=0):
        n, p = X.shape
        if depth >= self.max_depth or n <= 1:
            self.is_leaf = True
            self.size = n
            return self
        self.is_leaf = False
        self.feature = np.random.randint(p)
        x_min = X[:, self.feature].min()
        x_max = X[:, self.feature].max()
        if x_min == x_max:
            self.is_leaf = True
            self.size = n
            return self
        self.threshold = np.random.uniform(x_min, x_max)
        left_mask = X[:, self.feature] < self.threshold
        self.left = IsolationTree(self.max_depth).fit(X[left_mask], depth + 1)
        self.right = IsolationTree(self.max_depth).fit(X[~left_mask], depth + 1)
        return self

    def path_length(self, x, depth=0):
        if self.is_leaf:
            return depth + _c_factor(self.size)
        if x[self.feature] < self.threshold:
            return self.left.path_length(x, depth + 1)
        return self.right.path_length(x, depth + 1)
```

ความยาวของ path ที่ใช้แยกจุดข้อมูลหนึ่งจุดเป็นตัวกำหนด anomaly score ของจุดนั้น path ที่สั้นกว่าหมายถึงจุดนั้นผิดปกติมากกว่า

คลาส `IsolationForest` ห่อหุ้ม tree หลายตัวไว้:

```python
class IsolationForest:
    def __init__(self, n_estimators=100, max_samples=256, seed=42):
        self.n_estimators = n_estimators
        self.max_samples = max_samples
        self.seed = seed
        self.trees = []
        self.n_train = 0

    def fit(self, X):
        self.n_train = X.shape[0]
        rng = np.random.RandomState(self.seed)
        self.trees = []
        sample_size = min(self.max_samples, X.shape[0])
        max_depth = int(np.ceil(np.log2(sample_size)))
        for _ in range(self.n_estimators):
            idx = rng.choice(X.shape[0], size=sample_size, replace=False)
            tree = IsolationTree(max_depth=max_depth)
            tree.fit(X[idx])
            self.trees.append(tree)
        return self

    def anomaly_score(self, X):
        avg_path = np.zeros(X.shape[0])
        for tree in self.trees:
            for i in range(X.shape[0]):
                avg_path[i] += tree.path_length(X[i])
        avg_path /= self.n_estimators
        c = _c_factor(min(self.max_samples, self.n_train))
        return 2.0 ** (-avg_path / c) if c > 0 else np.zeros(X.shape[0])
```

ตัวประกอบการ normalization `c(n)` (`_c_factor` ในโค้ด) คือความยาว path ที่คาดหวังของการค้นหาที่ไม่สำเร็จใน binary search tree ที่มี $n$ elements มีค่าเท่ากับ `2 * H(n-1) - 2*(n-1)/n` โดยที่ `H` คือ harmonic number โค้ดใช้ค่าประมาณมาตรฐาน `H(i) ≈ ln(i) + 0.5772` (ค่าคงที่ของออยเลอร์) เหมือนที่ paper ต้นฉบับของ Isolation Forest ใช้ การ normalization นี้ทำให้ score เปรียบเทียบกันได้ข้าม dataset ที่มีขนาดต่างกัน

### สถานการณ์ทดสอบ

โค้ดสร้างสถานการณ์ทดสอบหลายแบบ:

1. **cluster เดียวที่มี outlier** cluster Gaussian 2 มิติที่มี anomaly ถูกใส่ไว้ไกลจากจุดศูนย์กลาง ทุก method ควรทำงานได้ในกรณีนี้
2. **ข้อมูล multimodal** มี cluster สามกลุ่มที่มีขนาดและความหนาแน่นต่างกัน จุดที่อยู่ระหว่าง cluster ถือเป็น anomaly Z-score ทำงานได้ไม่ดีเพราะช่วงค่าของแต่ละ feature กว้างมาก
3. **ข้อมูลมิติสูง** มี 50 feature แต่ anomaly ต่างจากปกติเพียง 5 feature เท่านั้น ใช้ทดสอบว่า method สามารถหา anomaly ใน feature บางส่วนได้หรือไม่

แต่ละ demo เปรียบเทียบทุก method โดยใช้ precision, recall, F1 และ Precision@k

## ใช้งาน (Use It)

ด้วย sklearn (ใช้ implementation ของไลบรารี ไม่ใช่การเขียนตั้งแต่ศูนย์):

```python
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor

iso = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
iso.fit(X_train)
predictions = iso.predict(X_test)

lof = LocalOutlierFactor(n_neighbors=20, contamination=0.05, novelty=True)
lof.fit(X_train)
predictions = lof.predict(X_test)
```

ให้สังเกต `contamination` ใช้กำหนดสัดส่วนของ anomaly ที่คาดไว้ การตั้งค่านี้ให้ถูกต้องสำคัญมาก -- ต่ำเกินไปจะพลาด anomaly สูงเกินไปจะเกิด false alarm

โค้ดใน `anomaly_detection.py` เปรียบเทียบ implementation ที่เขียนตั้งแต่ศูนย์กับ sklearn บนข้อมูลชุดเดียวกัน

### พารามิเตอร์ contamination ของ sklearn

พารามิเตอร์ `contamination` ใน sklearn กำหนด threshold สำหรับแปลง anomaly score แบบต่อเนื่องให้เป็นผลทำนายแบบไบนารี ไม่ได้เปลี่ยนค่า score พื้นฐาน

```python
iso_5 = IsolationForest(contamination=0.05)
iso_10 = IsolationForest(contamination=0.10)
```

ทั้งสองให้ anomaly score เหมือนกัน แต่ `iso_5` flag 5% บนสุด ขณะที่ `iso_10` flag 10% บนสุด ถ้าคุณไม่รู้อัตรา anomaly ที่แท้จริง (ซึ่งส่วนใหญ่ไม่รู้) ให้ตั้ง contamination เป็น "auto" แล้วทำงานกับ score ดิบโดยตรง จากนั้นกำหนด threshold ของคุณเองตาม cost tradeoff ระหว่าง false positive กับ false negative

### One-Class SVM

อีกหนึ่ง unsupervised anomaly detector ที่ควรรู้จัก One-Class SVM จะ fit ขอบเขตรอบข้อมูลปกติใน feature space มิติสูง (โดยใช้ kernel trick)

```python
from sklearn.svm import OneClassSVM

oc_svm = OneClassSVM(kernel="rbf", gamma="auto", nu=0.05)
oc_svm.fit(X_train)
predictions = oc_svm.predict(X_test)
```

พารามิเตอร์ `nu` ใช้ประมาณสัดส่วนของ anomaly One-Class SVM ทำงานได้ดีกับ dataset ขนาดเล็กถึงกลาง แต่ไม่ scale กับข้อมูลขนาดใหญ่มาก (kernel matrix มีขนาดเพิ่มขึ้นแบบกำลังสอง)

### แนวทาง Autoencoder (ตัวอย่างเบื้องต้น)

Autoencoder คือ neural network ที่เรียนรู้การบีบอัดและสร้างข้อมูลขึ้นมาใหม่ เทรนด้วยข้อมูลปกติ ตอนทดสอบ anomaly จะมี reconstruction error สูง เพราะ network เรียนรู้ที่จะสร้างรูปแบบปกติกลับมาเท่านั้น

หัวข้อนี้ครอบคลุมใน Phase 3 (Deep Learning) แต่หลักการยังเหมือนเดิม: สร้างโมเดลของสิ่งที่ปกติ แล้ว flag สิ่งที่เบี่ยงเบนไป

### การตรวจจับ anomaly แบบ ensemble

เช่นเดียวกับที่ ensemble method ช่วยปรับปรุง classification (บทที่ 11) การรวม anomaly detector หลายตัวก็ช่วยปรับปรุงการตรวจจับได้ วิธีที่ง่ายที่สุดคือ:

1. รัน detector หลายตัว (Z-score, IQR, Isolation Forest, LOF)
2. normalize score ของแต่ละ detector ให้อยู่ในช่วง [0, 1]
3. หาค่าเฉลี่ยของ score ที่ normalize แล้ว
4. flag จุดข้อมูลที่มี score เฉลี่ยเกิน threshold

วิธีนี้ช่วยลด false positive เพราะแต่ละ method มีจุดอ่อนต่างกัน จุดที่ถูก flag โดยทั้งสี่ method เกือบจะแน่นอนว่าเป็น anomaly ส่วนจุดที่ถูก flag โดย method เดียวอาจเป็นแค่ลักษณะเฉพาะของ method นั้น

ensemble ที่ซับซ้อนกว่าจะให้น้ำหนักแต่ละ detector ตามความน่าเชื่อถือที่ประมาณได้ (วัดจาก validation set ที่มี anomaly ที่ทราบแล้ว ถ้ามี)

### ข้อพิจารณาเมื่อใช้งานจริง

1. **Threshold drift** เมื่อการกระจายของข้อมูลเปลี่ยนไป threshold ที่ตั้งตายตัวจะล้าสมัย ให้ monitor การกระจายของ anomaly score และปรับเป็นระยะ
2. **Alert fatigue** หาก false alarm มากเกินไป operator จะเลิกให้ความสนใจ ให้เริ่มด้วย threshold ที่สูง (alert น้อยลงแต่เชื่อถือได้มากขึ้น) แล้วค่อยลดลงเมื่อความเชื่อมั่นเพิ่มขึ้น
3. **แนวทาง ensemble** ใน production ให้รวม detector หลายตัวเข้าด้วยกัน flag จุดข้อมูลก็ต่อเมื่อหลาย method เห็นตรงกันว่าเป็น anomaly วิธีนี้ช่วยลด false positive ได้มาก
4. **Feature engineering** feature ดิบมักไม่เพียงพอ ให้เพิ่ม rolling statistics, ratio, time-since-last-event และ feature เฉพาะโดเมน feature set ที่ดีสำคัญกว่าการเลือก detector
5. **Feedback loop** เมื่อ operator ตรวจสอบรายการที่ถูก flag แล้วยืนยันหรือปฏิเสธ ให้ป้อนผลนั้นกลับเข้าสู่ระบบ สะสมข้อมูลที่มี label ไว้เรื่อยๆ เพื่อประเมินและปรับปรุง detector

## ส่งมอบ (Ship It)

บทเรียนนี้สร้างสิ่งต่อไปนี้:
- `outputs/skill-anomaly-detector.md` -- skill สำหรับตัดสินใจเลือก detector ที่เหมาะสม
- `code/anomaly_detection.py` -- Z-score, IQR และ Isolation Forest ตั้งแต่ศูนย์ พร้อมการเปรียบเทียบกับ sklearn

### การเลือก threshold

anomaly score เป็นค่าต่อเนื่อง คุณต้องใช้ threshold เพื่อตัดสินใจแบบไบนารี นี่คือการตัดสินใจเชิงธุรกิจ ไม่ใช่เชิงเทคนิค

ลองพิจารณาสองสถานการณ์นี้:
- **Fraud detection** การพลาด fraud มีค่าใช้จ่ายสูง (chargeback, ความเชื่อมั่นของลูกค้า) ส่วน false alarm ทำให้นักวิเคราะห์ต้องใช้เวลา 5 นาทีในการตรวจสอบ ให้ตั้ง threshold ต่ำเพื่อจับ fraud ให้ได้มากขึ้น และยอมรับ false alarm ที่เพิ่มขึ้น
- **Equipment maintenance** false alarm หมายถึงการปิดเครื่องโดยไม่จำเป็น ซึ่งมีค่าซ่อม $50,000. A missed failure means a $500,000 ให้ตั้ง threshold เพื่อสร้างสมดุลระหว่างต้นทุนเหล่านี้

ทั้งสองกรณี threshold ที่เหมาะสมขึ้นอยู่กับอัตราส่วนต้นทุนระหว่าง false positive กับ false negative ให้พล็อต precision และ recall ที่ threshold ต่างๆ ซ้อนฟังก์ชันต้นทุนลงไป แล้วเลือกจุดที่ต้นทุนต่ำที่สุด

### การขยายสู่ production

สำหรับการตรวจจับ anomaly แบบเรียลไทม์ใน production:

1. **Batch training, online scoring** เทรนโมเดลเป็นระยะ (รายวัน รายสัปดาห์) ด้วยข้อมูลปกติล่าสุด แล้วให้ score กับ observation ใหม่ทุกครั้งที่เข้ามา
2. **การคำนวณ feature ต้องตรงกัน** ถ้าคุณเทรนด้วย rolling statistics ย้อนหลัง 30 วัน คุณต้องมีประวัติ 30 วันเพื่อคำนวณ feature ของ observation ใหม่ ให้พักประวัติที่จำเป็นไว้ล่วงหน้า
3. **Score distribution monitoring** ติดตามการกระจายของ anomaly score ตามเวลา ถ้า median ของ score ขยับขึ้น แสดงว่าข้อมูลกำลังเปลี่ยนไป หรือไม่โมเดลก็เก่าแล้ว
4. **Explainability** เมื่อ flag anomaly ให้บอกเหตุผลด้วย Z-score: "Feature X สูงกว่าค่าปกติ 4.2 standard deviation" Isolation Forest: "จุดนี้ถูกแยกออกด้วยการแบ่งเฉลี่ย 3.1 ครั้ง (จุดปกติใช้ 8.5 ครั้ง)"

## แบบฝึกหัด (Exercises)

1. **การปรับ threshold** รัน Z-score detector โดยใช้ threshold ตั้งแต่ 1.0 ถึง 5.0 ทีละ 0.5 พล็อต precision และ recall ที่แต่ละ threshold จุดที่เหมาะสมที่สุดสำหรับข้อมูลของคุณอยู่ตรงไหน
2. **Multivariate anomalies** สร้างข้อมูล 2 มิติที่แต่ละ feature ดูปกติเมื่อพิจารณาแยกกัน แต่การรวมกันผิดปกติ (เช่น จุดที่อยู่ไกลจากแนวทแยงของ cluster หลัก) แสดงให้เห็นว่า Z-score ต่อ feature พลาดจุดเหล่านี้ แต่ Isolation Forest จับได้
3. **LOF ตั้งแต่ศูนย์** implement Local Outlier Factor โดยใช้ k-nearest neighbors เปรียบเทียบกับ LocalOutlierFactor ของ sklearn บนข้อมูลชุดเดียวกัน ใช้ $k=10$ และ $k=50$ -- การเลือก $k$ ส่งผลต่อผลลัพธ์อย่างไร
4. **Streaming anomaly detection** ปรับ Z-score detector ให้ทำงานในรูปแบบ streaming อัปเดต running mean และ variance เมื่อจุดข้อมูลใหม่เข้ามา (ใช้ Welford's online algorithm) เปรียบเทียบกับ Z-score แบบ batch บนข้อมูลชุดเดียวกัน
5. **Real-world evaluation** เลือก dataset ที่มี anomaly ที่ทราบแล้ว (เช่น credit card fraud จาก Kaggle) ประเมินทั้งสี่ method โดยใช้ precision@100, precision@500 และ AUPRC method ใดทำงานได้ดีที่สุด เพราะเหตุใด
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| Anomaly | "ค่าผิดปกติ จุดที่ผิดแปลก" | ข้อมูลที่เบี่ยงเบนจากรูปแบบปกติของข้อมูลอย่างมีนัยสำคัญ |
| Point anomaly | "ค่าเดียวที่แปลก" | observation รายตัวที่ผิดปกติโดยไม่ขึ้นกับบริบท |
| Contextual anomaly | "ค่าปกติ แต่บริบทไม่ถูก" | observation ที่ผิดปกติเมื่อพิจารณาจากบริบท (เวลา สถานที่ ฯลฯ) แต่อาจเป็นเรื่องปกติในบริบทอื่น |
| Isolation Forest | "สุ่มแบ่งเพื่อหาค่าผิดปกติ" | ensemble ของ random tree ที่แยกค่า anomaly ออกมาได้ด้วยจำนวน split ที่น้อยกว่าจุดข้อมูลปกติ |
| Local Outlier Factor | "เทียบความหนาแน่นกับเพื่อนบ้าน" | วิธีที่ flag จุดที่มีความหนาแน่นในพื้นที่ต่ำกว่าความหนาแน่นของเพื่อนบ้านมาก |
| Z-score | "จำนวน standard deviation จากค่าเฉลี่ย" | $(x - \text{mean}) / \text{std}$ ใช้วัดระยะห่างของจุดจากจุดศูนย์กลางในหน่วย standard deviation |
| IQR | "Interquartile range" | $Q3 - Q1$ ใช้วัดการกระจายของข้อมูล 50% ตรงกลาง และใช้ตรวจจับ outlier แบบ robust |
| Contamination | "สัดส่วน anomaly ที่คาดไว้" | hyperparameter ที่บอก detector ว่าควร flag ข้อมูลกี่สัดส่วนว่าเป็น anomaly |
| Precision@k | "ใน k จุดที่ flag มาก่อน มีกี่จุดที่เป็นของจริง" | precision ที่คำนวณจากเฉพาะ $k$ จุดที่น่าสงสัยที่สุด เหมาะกับการตรวจจับ anomaly ที่ข้อมูลไม่สมดุล |
| AUPRC | "พื้นที่ใต้เส้นโค้ง precision-recall" | metric ที่สรุปประสิทธิภาพ precision-recall ข้ามทุก threshold ดีกว่า AUROC เมื่อข้อมูลไม่สมดุล |

## อ่านเพิ่มเติม (Further Reading)

- [Liu et al., Isolation Forest (2008)](https://cs.nju.edu.cn/zhouzh/zhouzh.files/publication/icdm08b.pdf) -- paper ต้นฉบับของ Isolation Forest
- [Breunig et al., LOF: Identifying Density-Based Local Outliers (2000)](https://dl.acm.org/doi/10.1145/342009.335388) -- paper ต้นฉบับของ LOF
- [scikit-learn Outlier Detection docs](https://scikit-learn.org/stable/modules/outlier_detection.html) -- ภาพรวมของ anomaly detector ทั้งหมดใน sklearn
- [Chandola et al., Anomaly Detection: A Survey (2009)](https://dl.acm.org/doi/10.1145/1541880.1541882) -- survey ที่ครอบคลุมของวิธี anomaly detection
- [Goldstein and Uchida, A Comparative Evaluation of Unsupervised Anomaly Detection Algorithms (2016)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0152173) -- การเปรียบเทียบเชิงประจักษ์ของ 10 วิธีบนชุดข้อมูลจริง
