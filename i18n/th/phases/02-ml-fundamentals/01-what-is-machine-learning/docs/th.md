# Machine Learning คืออะไร (What Is Machine Learning)

> Machine learning คือการสอนคอมพิวเตอร์ให้หารูปแบบจากข้อมูล แทนที่จะเขียนกฎด้วยมือ

**Type:** Learn
**Languages:** Python
**Prerequisites:** Phase 1 (Math Foundations)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายความแตกต่างระหว่าง supervised, unsupervised และ reinforcement learning และระบุได้ว่าปัญหาที่กำหนดเหมาะกับประเภทใด
- เขียน nearest centroid classifier ตั้งแต่ศูนย์ และประเมินผลเทียบกับ random baseline
- แยกความแตกต่างระหว่างงาน classification และ regression และเลือก loss function ที่เหมาะกับแต่ละงาน
- ประเมินว่าปัญหาทางธุรกิจที่กำหนดเหมาะกับ ML หรือแก้ได้ดีกว่าด้วย deterministic rules

## ปัญหา (The Problem)

คุณอยากสร้าง spam filter วิธีดั้งเดิมคือนั่งเขียนกฎหลายร้อยข้อ เช่น "ถ้าอีเมลมีคำว่า 'FREE MONEY' ให้ทำเครื่องหมายว่าเป็น spam ถ้ามีเครื่องหมายอัศเจรีย์มากกว่า 3 ตัว ให้ทำเครื่องหมายว่าเป็น spam" คุณใช้เวลาเขียนกฎเป็นสัปดาห์ จากนั้นสแปมเมอร์เปลี่ยนวิธีเขียน กฎของคุณก็ใช้ไม่ได้ คุณก็ต้องเขียนกฎเพิ่ม วงจรนี้ไม่มีวันจบ

Machine learning พลิกแนวคิดนี้ แทนที่จะเขียนกฎ คุณให้อีเมลที่มีป้ายกำกับ ("spam" หรือ "ไม่ใช่ spam") จำนวนหลายพันฉบับแก่คอมพิวเตอร์ แล้วปล่อยให้มันหากฎเอง คอมพิวเตอร์จะพบรูปแบบที่คุณไม่เคยคิดถึง เมื่อสแปมเมอร์เปลี่ยนกลยุทธ์ คุณก็แค่เทรนใหม่ด้วยข้อมูลใหม่ ไม่ต้องเขียนโค้ดใหม่

การเปลี่ยนจาก "เขียนกฎ" มาเป็น "เรียนรู้จากข้อมูล" คือหัวใจของ machine learning ระบบแนะนำสินค้า voice assistant รถยนต์ขับเคลื่อนอัตโนมัติ และ language model ทุกตัวทำงานด้วยแนวคิดนี้
## แนวคิด (The Concept)

### การเรียนรู้จากข้อมูล ไม่ใช่จากกฎ

การเขียนโปรแกรมแบบดั้งเดิมและ machine learning แก้ปัญหาไปในทิศทางตรงข้ามกัน

```mermaid
flowchart LR
    subgraph Traditional["Traditional Programming"]
        direction LR
        R[Rules] --> P1[Program]
        D1[Data] --> P1
        P1 --> O1[Output]
    end

    subgraph ML["Machine Learning"]
        direction LR
        D2[Data] --> P2[Learning Algorithm]
        O2[Expected Output] --> P2
        P2 --> M[Model / Rules]
    end
```

การเขียนโปรแกรมแบบดั้งเดิม: คุณเขียนกฎ โปรแกรมนำกฎไปใช้กับข้อมูลเพื่อให้ได้ output

Machine learning: คุณให้ข้อมูลและ output ที่คาดหวัง อัลกอริทึมจะค้นพบกฎเอง

"โมเดล" ที่ได้จากการเทรนคือกฎนั้นเอง ที่ถูกเข้ารหัสเป็นตัวเลข (น้ำหนัก, parameter) โมเดลสรุปจากตัวอย่างที่เคยเห็นเพื่อทำนายข้อมูลที่ไม่เคยเห็นมาก่อน

### ประเภทของ Machine Learning ทั้งสามแบบ

```mermaid
flowchart TD
    ML[Machine Learning] --> SL[Supervised Learning]
    ML --> UL[Unsupervised Learning]
    ML --> RL[Reinforcement Learning]

    SL --> C[Classification]
    SL --> R[Regression]

    UL --> CL[Clustering]
    UL --> DR[Dimensionality Reduction]

    RL --> PO[Policy Optimization]
    RL --> VL[Value Learning]
```

**Supervised Learning**: คุณมีคู่ input-output โมเดลเรียนรู้การจับคู่ input ไปยัง output
- "นี่คือรูปแมวและหมา 10,000 รูปที่ติด label ไว้ เรียนรู้วิธีแยกความต่าง"
- "นี่คือ feature ของบ้านและราคา เรียนรู้การทำนายราคา"

**Unsupervised Learning**: คุณมีแต่ input ไม่มี label โมเดลค้นหาโครงสร้างด้วยตัวเอง
- "นี่คือประวัติการซื้อของลูกค้า 10,000 รายการ หากลุ่มตามธรรมชาติ"
- "นี่คือจุดข้อมูลหลายมิติ 1,000 มิติ ลดให้เหลือ 2 มิติโดยรักษาโครงสร้างไว้"

**Reinforcement Learning**: agent ทำ action ในสภาพแวดล้อมและได้รับ reward หรือ penalty มันเรียนรู้กลยุทธ์ (policy) เพื่อเพิ่ม reward รวมให้มากที่สุด
- "เล่นเกมนี้ +1 เมื่อชนะ -1 เมื่อแพ้ หากลยุทธ์ที่ดี"
- "ควบคุมแขนหุ่นยนต์นี้ +1 เมื่อหยิบวัตถุได้ -0.01 ทุกวินาทีที่เสียไป"

ส่วนใหญ่ที่คุณจะสร้างในทางปฏิบัติใช้ supervised learning Unsupervised learning พบบ่อยในขั้นตอน preprocessing และการสำรวจข้อมูล Reinforcement learning ขับเคลื่อน game AI, หุ่นยนต์ และ RLHF สำหรับโมเดลภาษา

### นอกเหนือจากสามประเภทหลัก

สามประเภทข้างต้นเป็นการแบ่งที่ชัดเจน แต่ machine learning ในโลกจริงมักทับซ้อนกัน

**Semi-supervised learning** ใช้ข้อมูลที่มี label จำนวนน้อยและข้อมูลที่ไม่มี label จำนวนมาก คุณอาจมีภาพทางการแพทย์ที่มี label 100 ภาพและภาพที่ไม่มี label 100,000 ภาพ เทคนิคได้แก่:

- **Label propagation:** สร้างกราฟที่เชื่อมจุดข้อมูลที่คล้ายกัน label จะกระจายจากโหนดที่มี label ไปยังโหนดเพื่อนบ้านที่ไม่มี label ผ่านกราฟ
- **Pseudo-labeling:** เทรนโมเดลบนข้อมูลที่มี label ใช้โมเดลทำนาย label ให้ข้อมูลที่ไม่มี label จากนั้นเทรนใหม่บนทุกอย่าง โมเดลสร้างชุดข้อมูลเทรนของตัวเองขึ้นมา
- **Consistency regularization:** โมเดลควรให้การทำนายเดียวกันสำหรับ input และสำหรับ input ที่ถูกเปลี่ยนแปลงเล็กน้อย วิธีนี้ใช้ได้แม้ไม่มี label

**Self-supervised learning** สร้าง supervision จากตัวข้อมูลเอง ไม่ต้องใช้ label จากมนุษย์เลย โมเดลสร้างงานทำนายของตัวเองจากโครงสร้างของข้อมูล

- **Masked language modeling (BERT):** ซ่อน 15% ของคำในประโยค เทรนโมเดลให้ทำนายคำที่หายไป "label" มาจากข้อความต้นฉบับ
- **Contrastive learning (SimCLR):** นำภาพหนึ่งภาพมาสร้างสองเวอร์ชันที่ผ่านการ augment เทรนโมเดลให้จำได้ว่าทั้งสองมาจากภาพเดียวกัน และแยกความต่างจากเวอร์ชัน augment ของภาพอื่น
- **Next-token prediction (GPT):** ทำนายคำถัดไปจากคำก่อนหน้าทั้งหมด เอกสารข้อความทุกชิ้นกลายเป็นตัวอย่างสำหรับการเทรน

เทคนิคเหล่านี้ไม่ได้แยกออกจากสามประเภทหลักเป็นหมวดอิสระ แต่เป็นกลยุทธ์ที่ผสมแนวคิดของ supervised และ unsupervised เข้าด้วยกัน Self-supervised learning ในทางเทคนิคก็คือ supervised (โมเดลทำนายบางอย่าง) เพียงแต่ label ถูกสร้างขึ้นโดยอัตโนมัติ ไม่ได้มาจากมนุษย์

### Classification กับ Regression

นี่คืองาน supervised learning สองประเภทหลัก

| Aspect | Classification | Regression |
|--------|---------------|------------|
| Output | Discrete categories | Continuous numbers |
| Example | "Is this email spam?" | "What will the house price be?" |
| Output space | {cat, dog, bird} | Any real number |
| Loss function | Cross-entropy, accuracy | Mean squared error, MAE |
| Decision | Boundaries between classes | A curve that fits the data |

Classification ตอบคำถาม "หมวดไหน" Regression ตอบคำถาม "เท่าไร"

บางปัญหาตั้งกรอบได้ทั้งสองแบบ การทำนายว่าหุ้นจะขึ้นหรือลงคือ classification การทำนายราคาที่แน่นอนคือ regression

### ขั้นตอนของ ML Workflow

ทุกโปรเจกต์ machine learning ใช้ pipeline เดียวกัน ไม่ว่าจะใช้อัลกอริทึมใด

```mermaid
flowchart LR
    A[Collect Data] --> B[Clean & Explore]
    B --> C[Feature Engineering]
    C --> D[Split Data]
    D --> E[Train Model]
    E --> F[Evaluate]
    F -->|Not good enough| C
    F -->|Good enough| G[Deploy]
    G --> H[Monitor]
    H -->|Performance drops| A
```

**เก็บข้อมูล (Collect Data)**: รวบรวมข้อมูลดิบ ข้อมูลมากขึ้นเกือบจะดีกว่าเสมอ แต่คุณภาพสำคัญกว่าปริมาณ

**ทำความสะอาดและสำรวจ (Clean & Explore)**: จัดการค่าที่หายไป ลบข้อมูลซ้ำ แสดงการกระจายของข้อมูลเป็นภาพ ค้นหาค่าผิดปกติ ขั้นตอนนี้มักกินเวลา 60-80% ของเวลาทั้งโปรเจกต์

**Feature Engineering**: แปลงข้อมูลดิบให้เป็น feature ที่โมเดลใช้ได้ เปลี่ยนวันที่เป็นวันในสัปดาห์ normalize คอลัมน์ตัวเลข encode ตัวแปรเชิงหมวดหมู่ feature ที่ดีสำคัญกว่าอัลกอริทึมหวือหวา

**แบ่งข้อมูล (Split Data)**: แบ่งเป็นชุด training, validation และ test โมเดลเทรนบนข้อมูล training คุณปรับ hyperparameter บนข้อมูล validation และรายงานประสิทธิภาพสุดท้ายบนข้อมูล test

**เทรนโมเดล (Train Model)**: ป้อนข้อมูล training เข้าสู่อัลกอริทึม อัลกอริทึมปรับ parameter ภายในเพื่อลด loss function

**ประเมินผล (Evaluate)**: วัดประสิทธิภาพบนข้อมูล validation/test ถ้าประสิทธิภาพยังไม่เป็นที่พอใจ ให้กลับไปลอง feature, อัลกอริทึม หรือ hyperparameter อื่น

**นำไปใช้งาน (Deploy)**: นำโมเดลเข้าสู่ production เพื่อทำนายข้อมูลใหม่

**ติดตามผล (Monitor)**: ติดตามประสิทธิภาพเมื่อเวลาผ่านไป การกระจายของข้อมูลเปลี่ยนไป (data drift) และโมเดลประสิทธิภาพลดลง เมื่อประสิทธิภาพตกลง ให้เทรนใหม่

### การแบ่ง Training, Validation และ Test

นี่คือแนวคิดที่ผู้เริ่มต้นมักทำผิดมากที่สุด คุณต้องประเมินโมเดลบนข้อมูลที่โมเดลไม่เคยเห็นระหว่างการเทรน มิฉะนั้นคุณกำลังวัดการท่องจำ ไม่ใช่การเรียนรู้

```mermaid
flowchart LR
    subgraph Dataset["Full Dataset (100%)"]
        direction LR
        TR["Training Set (70%)"]
        VA["Validation Set (15%)"]
        TE["Test Set (15%)"]
    end

    TR -->|Train model| M[Model]
    M -->|Tune hyperparameters| VA
    VA -->|Final evaluation| TE
```

| Split | Purpose | When used | Typical size |
|-------|---------|-----------|-------------|
| Training | Model learns from this data | During training | 60-80% |
| Validation | Tune hyperparameters, compare models | After each training run | 10-20% |
| Test | Final unbiased performance estimate | Once, at the very end | 10-20% |

ชุด test เป็นสิ่งศักดิ์สิทธิ์ คุณดูมันเพียงครั้งเดียว ถ้าคุณปรับโมเดลตามประสิทธิภาพบน test เรื่อยๆ คุณก็กำลังเทรนบนชุด test โดยพฤตินัย และตัวเลขที่รายงานจะไม่มีความหมาย

สำหรับชุดข้อมูลขนาดเล็ก ใช้ k-fold cross-validation: แบ่งข้อมูลเป็น $k$ ส่วน เทรนบน $k-1$ ส่วน validate บนส่วนที่เหลือ สลับหมุนเวียน แล้วหาค่าเฉลี่ยของผลลัพธ์

### Overfitting กับ Underfitting

```mermaid
flowchart LR
    subgraph UF["Underfitting"]
        U1["Model too simple"]
        U2["High bias"]
        U3["Misses patterns"]
    end

    subgraph GF["Good Fit"]
        G1["Right complexity"]
        G2["Balanced"]
        G3["Generalizes well"]
    end

    subgraph OF["Overfitting"]
        O1["Model too complex"]
        O2["High variance"]
        O3["Memorizes noise"]
    end

    UF -->|Increase complexity| GF
    GF -->|Too much complexity| OF
```

**Underfitting**: โมเดลเรียบง่ายเกินไปที่จะจับรูปแบบในข้อมูล เช่นเส้นตรงที่พยายามจะ fit ความสัมพันธ์แบบโค้ง Training error สูง Test error สูง

**Overfitting**: โมเดลซับซ้อนเกินไปและท่องจำข้อมูล training รวมถึง noise ของมัน เช่นเส้นโค้งคดไปมาที่ผ่านทุกจุดใน training แต่ล้มเหลวกับข้อมูลใหม่ Training error ต่ำ Test error สูง

**Good fit**: โมเดลจับรูปแบบที่แท้จริงโดยไม่ท่องจำ noise Training error และ test error ต่ำทั้งคู่ในระดับที่ยอมรับได้

สัญญาณของ overfitting:
- ความแม่นยำบน training สูงกว่าบน validation มาก
- โมเดลทำงานได้ดีกับข้อมูล training แต่แย่กับข้อมูลใหม่
- การเพิ่มข้อมูล training ช่วยให้ประสิทธิภาพดีขึ้น (โมเดลกำลังท่องจำ ไม่ได้เรียนรู้)

วิธีแก้ overfitting:
- เพิ่มข้อมูล training
- ลดความซับซ้อนของโมเดล (parameter น้อยลง สถาปัตยกรรมเรียบง่ายขึ้น)
- Regularization (เพิ่ม penalty ให้น้ำหนักที่มีค่ามาก)
- Dropout (สุ่มปิด neuron ชั่วคราวระหว่างการเทรน)
- Early stopping (หยุดเทรนเมื่อ validation error เริ่มเพิ่มขึ้น)

วิธีแก้ underfitting:
- ใช้โมเดลที่ซับซ้อนขึ้น
- เพิ่ม feature
- ลด regularization
- เทรนนานขึ้น

### Bias-Variance Tradeoff

นี่คือกรอบทางคณิตศาสตร์เบื้องหลัง overfitting และ underfitting

**Bias**: ความคลาดเคลื่อนที่เกิดจากสมมติฐานที่ผิดในโมเดล โมเดลเชิงเส้นมี bias สูงเมื่อความสัมพันธ์จริงไม่เป็นเชิงเส้น Bias สูงนำไปสู่ underfitting

**Variance**: ความคลาดเคลื่อนที่เกิดจากความไวต่อการเปลี่ยนแปลงเล็กน้อยในข้อมูล training โมเดลที่มี variance สูงให้การทำนายที่แตกต่างกันมากเมื่อเทรนบนชุดข้อมูลย่อยต่างกัน Variance สูงนำไปสู่ overfitting

| Model complexity | Bias | Variance | Result |
|-----------------|------|----------|--------|
| Too low (linear model for curved data) | High | Low | Underfitting |
| Just right | Medium | Medium | Good generalization |
| Too high (degree-20 polynomial for 10 points) | Low | High | Overfitting |

$\text{Total error} = \text{Bias}^2 + \text{Variance} + \text{Irreducible noise}$

คุณไม่สามารถลด irreducible noise ได้ (มันคือความสุ่มในตัวข้อมูลเอง) สิ่งที่คุณต้องการคือหาจุดที่สมดุลซึ่ง $\text{bias}^2 + \text{variance}$ ต่ำที่สุด

### No Free Lunch Theorem

ไม่มีอัลกอริทึมเดียวที่ดีที่สุดสำหรับทุกปัญหา อัลกอริทึมที่ทำงานได้ดีกับปัญหาประเภทหนึ่งจะทำงานได้ไม่ดีกับอีกประเภทหนึ่ง นี่คือเหตุผลที่ data scientist ลองใช้อัลกอริทึมหลายตัวแล้วเปรียบเทียบผลลัพธ์

ในทางปฏิบัติ การเลือกขึ้นอยู่กับ:
- คุณมีข้อมูลมากแค่ไหน
- มี feature กี่ตัว
- ความสัมพันธ์เป็นเชิงเส้นหรือไม่เป็นเชิงเส้น
- คุณต้องการความสามารถในการอธิบายผลหรือไม่
- คุณมี compute งบประมาณเท่าไร

### เมื่อไม่ควรใช้ Machine Learning

ML มีพลังแต่ไม่ใช่เครื่องมือที่เหมาะสมเสมอไป ก่อนจะหยิบโมเดลมาใช้ ให้ถามตัวเองว่าคุณต้องการมันจริงหรือไม่

**ไม่ควรใช้ ML เมื่อ:**

- **กฎเรียบง่ายและนิยามชัดเจน** การคำนวณภาษี อัลกอริทึมการเรียงลำดับ การแปลงหน่วย ถ้าคุณเขียนตรรกะได้ด้วย if-statement ไม่กี่บรรทัด โมเดลจะเพิ่มความซับซ้อนโดยไม่ได้ประโยชน์อะไร
- **คุณไม่มีข้อมูลหรือมีข้อมูลน้อยมาก** ML ต้องการตัวอย่างเพื่อเรียนรู้ ถ้ามีข้อมูลแค่ 10 จุด คุณเทรนอะไรที่มีความหมายไม่ได้ ให้เก็บข้อมูลก่อน
- **ต้นทุนของการผิดพลาดร้ายแรงและคุณต้องการความถูกต้องที่รับประกันได้** การคำนวณขนาดยาทางการแพทย์ การควบคุมเครื่องปฏิกรณ์นิวเคลียร์ การตรวจสอบทางการเข้ารหัส โมเดล ML มีความน่าจะเป็น มันจะผิดบ้างเป็นครั้งคราว ถ้า "ผิดบ้างเป็นครั้งคราว" รับไม่ได้ ให้ใช้วิธีที่ให้ผลแน่นอน
- **ตารางค้นหา (lookup table) หรือ heuristic แก้ปัญหาได้แล้ว** ถ้า threshold หรือตารางง่ายๆ ครอบคลุม 99% ของกรณี การเพิ่ม ML จะเพิ่มต้นทุนการดูแลรักษาโดยไม่ได้การปรับปรุงที่มีนัยสำคัญ
- **คุณอธิบายการตัดสินใจไม่ได้และต้องการความสามารถในการอธิบาย** อุตสาหกรรมที่มีกฎระเบียบ (การให้สินเชื่อ ประกันภัย กระบวนการยุติธรรมทางอาญา) บางครั้งกำหนดให้ทุกการตัดสินใจต้องอธิบายได้อย่างครบถ้วน โมเดล ML บางประเภทอธิบายได้ (linear regression, decision tree ขนาดเล็ก) แต่ส่วนใหญ่ไม่ได้
- **ปัญหาเปลี่ยนเร็วกว่าที่คุณจะเทรนใหม่ได้** ถ้ากฎเปลี่ยนทุกวันและการเทรนใหม่ใช้เวลาหนึ่งสัปดาห์ โมเดลจะล้าสมัยตลอดเวลา

ใช้ flowchart การตัดสินใจนี้:

```mermaid
flowchart TD
    A["Do you have data?"] -->|No| B["Collect data first or use rules"]
    A -->|Yes| C["Can you write the rules explicitly?"]
    C -->|"Yes, and they are simple"| D["Use rules. Skip ML."]
    C -->|"No, or they are too complex"| E["Is the cost of errors acceptable?"]
    E -->|"No, need guaranteed correctness"| F["Use deterministic methods"]
    E -->|Yes| G["Do you need explainability?"]
    G -->|"Yes, strictly"| H["Use interpretable models only"]
    G -->|"No, or partially"| I["Use ML"]
    I --> J["Do you have enough labeled data?"]
    J -->|Yes| K["Supervised learning"]
    J -->|"Some labels"| L["Semi-supervised learning"]
    J -->|"No labels"| M["Unsupervised or self-supervised"]
```

```figure
f3-learning-boundary
```
## สร้างเอง (Build It)

โค้ดใน `code/ml_intro.py` เขียน nearest centroid classifier ตั้งแต่ศูนย์ ซึ่งเป็นอัลกอริทึม ML ที่ง่ายที่สุด โค้ดนี้แสดงแนวคิดหลัก คือเรียนรู้จากข้อมูล แล้วทำนายข้อมูลใหม่

### ขั้นที่ 1: Nearest Centroid Classifier จากศูนย์

nearest centroid classifier คำนวณจุดศูนย์กลาง (ค่าเฉลี่ย) ของแต่ละคลาสในข้อมูลเทรน เมื่อต้องทำนาย จะกำหนดจุดใหม่ให้อยู่ในคลาสที่จุดศูนย์กลางของมันอยู่ใกล้ที่สุด

```python
class NearestCentroid:
    def fit(self, X, y):
        self.classes = np.unique(y)
        self.centroids = np.array([
            X[y == c].mean(axis=0) for c in self.classes
        ])

    def predict(self, X):
        distances = np.array([
            np.sqrt(((X - c) ** 2).sum(axis=1))
            for c in self.centroids
        ])
        return self.classes[distances.argmin(axis=0)]
```

นี่คืออัลกอริทึมทั้งหมด fit คำนวณค่าเฉลี่ยสองค่า predict คำนวณระยะห่าง ไม่มี gradient descent ไม่มีการวนซ้ำ ไม่มี hyperparameter

### ขั้นที่ 2: เทรนบนข้อมูลสังเคราะห์

เราสร้างชุดข้อมูลการจำแนกสองมิติ ที่มีสองคลาสซ้อนทับกันเล็กน้อย centroid classifier จะวาด decision boundary แบบเส้นตรงระหว่างจุดศูนย์กลางของคลาส

```python
rng = np.random.RandomState(42)
X_class0 = rng.randn(100, 2) + np.array([1.0, 1.0])
X_class1 = rng.randn(100, 2) + np.array([-1.0, -1.0])
X = np.vstack([X_class0, X_class1])
y = np.array([0] * 100 + [1] * 100)
```

### ขั้นที่ 3: เปรียบเทียบกับ baseline

โมเดล ML ทุกตัวควรถูกเปรียบเทียบกับ baseline ที่ง่ายมาก ในที่นี้ baseline ทำนายคลาสแบบสุ่ม ถ้าโมเดล ML ของคุณทำได้ไม่ดีกว่าการเดาแบบสุ่ม แสดงว่ามีบางอย่างผิดปกติ

```python
baseline_preds = rng.choice([0, 1], size=len(y_test))
baseline_acc = np.mean(baseline_preds == y_test)
```

centroid classifier ควรได้ความแม่นยำประมาณ 90% ขึ้นไปกับชุดข้อมูลที่สะอาดนี้ ส่วน baseline แบบสุ่มได้ประมาณ 50%

### ทำไมเรื่องนี้จึงสำคัญ

nearest centroid classifier เรียบง่ายมาก ไม่มี hyperparameter ไม่มีการวนซ้ำ ไม่มี gradient descent แต่มันก็แสดงรูปแบบพื้นฐานของ ML ได้ครบ:

1. **เรียนรู้** การแทนข้อมูลจากข้อมูลเทรน (centroid)
2. **ทำนาย** ข้อมูลใหม่โดยใช้การแทนข้อมูลนั้น (ระยะที่ใกล้ที่สุด)
3. **ประเมินผล** เทียบกับ baseline (การเดาแบบสุ่ม)

อัลกอริทึม ML ทุกตัว ตั้งแต่ logistic regression ไปจนถึง transformer ล้วนทำตามขั้นตอนสามข้อนี้ การแทนข้อมูลจะซับซ้อนขึ้น แต่ขั้นตอนการทำงานยังคงเหมือนเดิม

### ขั้นที่ 4: สิ่งที่ centroid classifier ทำไม่ได้

nearest centroid classifier สมมติว่าแต่ละคลาสก่อตัวเป็นกลุ่มก้อนเดียว และวาด decision boundary แบบเส้นตรง มันจะล้มเหลวเมื่อ:

- คลาสมีหลายคลัสเตอร์ (เช่น เลข "1" อาจถูกเขียนได้หลายแบบต่างกัน)
- decision boundary ไม่เป็นเส้นตรง (เช่น คลาสหนึ่งโอบล้อมอีกคลาสหนึ่ง)
- feature มีสเกลต่างกันมาก (ระยะทางจะถูกครอบงำโดย feature ที่มีสเกลใหญ่ที่สุด)

ข้อจำกัดเหล่านี้คือเหตุผลที่เราต้องเรียนอัลกอริทึมอื่นๆ ทั้งหมด K-nearest neighbors รองรับหลายคลัสเตอร์ decision tree รองรับ boundary ที่ไม่เป็นเส้นตรง การ scale feature แก้ปัญหาเรื่องสเกล แต่ละบทเรียนต่อยอดจากข้อจำกัดของบทก่อนหน้า

## ใช้งานจริง (Use It)

sklearn มี `NearestCentroid` และตัวสร้างข้อมูลสังเคราะห์:

```python
from sklearn.neighbors import NearestCentroid
from sklearn.datasets import make_classification
from sklearn.model_selection import train_test_split

X, y = make_classification(
    n_samples=500, n_features=2, n_redundant=0,
    n_clusters_per_class=1, random_state=42
)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3)

clf = NearestCentroid()
clf.fit(X_train, y_train)
print(f"Accuracy: {clf.score(X_test, y_test):.3f}")
```

## นำไปใช้ (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/prompt-ml-problem-framer.md` คือ prompt ที่เปลี่ยนปัญหาทางธุรกิจที่คลุมเครือให้เป็นงาน ML ที่ชัดเจน คุณใส่คำอธิบายปัญหา ("เราอยากลดอัตราการเลิกใช้บริการ" หรือ "ทำนายความต้องการสินค้าในไตรมาสหน้า") แล้วมันจะระบุประเภทของการเรียนรู้ กำหนด prediction target แสดงรายการ feature ที่เป็นไปได้ เลือก success metric กำหนด baseline และชี้ข้อผิดพลาดที่ควรระวัง เช่น data leakage หรือ class imbalance ใช้ตอนเริ่มต้นโปรเจกต์ ML ทุกครั้ง เพื่อไม่ให้เสียเวลาสร้างสิ่งที่ผิด

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|----------------------|
| Model | "The AI" | ฟังก์ชันทางคณิตศาสตร์ที่มี parameter ที่เรียนรู้ได้ ทำหน้าที่แมป input เป็น output |
| Training | "Teaching the AI" | การรัน optimization algorithm เพื่อปรับ parameter ของโมเดลให้การทำนายตรงกับ output ที่รู้อยู่แล้ว |
| Feature | "An input column" | คุณสมบัติที่วัดได้ของข้อมูล ซึ่งโมเดลใช้ในการทำนาย |
| Label | "The answer" | output ที่รู้ค่าแล้วของตัวอย่างเทรนแต่ละตัว ใช้คำนวณสัญญาณความผิดพลาด |
| Hyperparameter | "A setting you tweak" | parameter ที่กำหนดก่อนการเทรน ใช้ควบคุมกระบวนการเรียนรู้ (learning rate, จำนวน layer) |
| Loss function | "How wrong the model is" | ฟังก์ชันที่วัดช่องว่างระหว่าง output ที่ทำนายกับ output จริง ซึ่งการเทรนพยายามทำให้ต่ำที่สุด |
| Overfitting | "It memorized the test" | โมเดลเรียนรู้ noise เฉพาะของข้อมูลเทรนแทนที่จะเป็นรูปแบบทั่วไป จึงล้มเหลวกับข้อมูลใหม่ |
| Underfitting | "It didn't learn anything" | โมเดลเรียบง่ายเกินไปจนจับรูปแบบจริงของข้อมูลไม่ได้ |
| Generalization | "It works on new data" | ความสามารถของโมเดลในการทำนายได้แม่นยำกับข้อมูลที่ไม่เคยใช้เทรน |
| Cross-validation | "Testing on different chunks" | การแบ่งข้อมูลเป็น train/test fold ซ้ำๆ แล้วหาค่าเฉลี่ยของผลลัพธ์ ให้การประเมินประสิทธิภาพที่น่าเชื่อถือกว่า |
| Regularization | "Keeping weights small" | การเพิ่มเทอมลงโทษเข้าไปใน loss function เพื่อไม่ให้โมเดลซับซ้อนเกินไป |
| Data drift | "The world changed" | การกระจายทางสถิติของข้อมูลที่เข้ามาเปลี่ยนไปตามเวลา ทำให้ประสิทธิภาพของโมเดลลดลง |

## แบบฝึกหัด (Exercises)

1. เลือกชุดข้อมูลใดก็ได้ (เช่น Iris, Titanic) แบ่งเป็น 70/15/15 สำหรับ train/validation/test อธิบายว่าเหตุใดจึงไม่ควร tune hyperparameter บนชุด test
2. ยกตัวอย่างปัญหาในโลกจริงมาสามปัญหา สำหรับแต่ละปัญหา ระบุว่าเป็น classification, regression หรือ clustering และเป็น supervised หรือ unsupervised
3. โมเดลได้ความแม่นยำ 99% บนข้อมูลเทรน แต่ได้ 60% บนข้อมูล test วินิจฉัยปัญหาและระบุสามสิ่งที่คุณจะลองทำเพื่อแก้ไข

## อ่านเพิ่มเติม (Further Reading)

- [An Introduction to Statistical Learning](https://www.statlearning.com/) - หนังสือเรียนฟรีที่ครอบคลุมวิธี ML แบบคลาสสิกทั้งหมด พร้อมตัวอย่างการใช้งานจริง
- [Google's Machine Learning Crash Course](https://developers.google.com/machine-learning/crash-course) - บทนำ ML แบบกระชับและเห็นภาพชัดเจน
- [Scikit-learn User Guide](https://scikit-learn.org/stable/user_guide.html) - เอกสารอ้างอิงเชิงปฏิบัติสำหรับการใช้ ML ใน Python
