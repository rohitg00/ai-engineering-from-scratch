# เกณฑ์ความเป็นธรรม: กลุ่ม รายบุคคล และ Counterfactual (Fairness Criteria — Group, Individual, Counterfactual)

> สามตระกูลหลักกำหนดโครงสร้างของงานวิจัยด้านความเป็นธรรม ความเป็นธรรมแบบกลุ่ม: demographic parity, equalized odds, conditional use accuracy equality คืออัตราที่เท่ากันระหว่างกลุ่มที่ได้รับการคุ้มครองโดยเฉลี่ย ความเป็นธรรมแบบรายบุคคล (Dwork et al. 2012): บุคคลที่คล้ายกันควรได้รับการตัดสินใจที่คล้ายกัน โดยมีเงื่อนไข Lipschitz บน decision map ความเป็นธรรมแบบ counterfactual (Kusner et al. 2017): การตัดสินใจจะเป็นธรรมกับบุคคลหนึ่งก็ต่อเมื่อผลยังคงเดิมเมื่อ sensitive attributes ของบุคคลนั้นถูกเปลี่ยนแบบ counterfactual ผลเชิงทฤษฎีปี 2024 (NeurIPS 2024): มี trade-off ที่หลีกเลี่ยงไม่ได้ระหว่าง CF กับ accuracy วิธีแบบ model-agnostic สามารถแปลง predictor ที่เหมาะสมที่สุดแต่ไม่เป็นธรรมให้เป็น CF ได้ โดยมี accuracy loss ที่มีขอบเขต Backtracking counterfactuals (arXiv:2401.13935, มกราคม 2024): paradigm ใหม่ที่หลีกเลี่ยงการต้อง intervene กับ legally protected attributes Philosophical reconciliation (ICLR Blogposts 2024): เมื่อมี causal graph การทำให้ group fairness measures บางตัวเป็นจริงจะบอกนัยถึง counterfactual fairness

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, three-criteria comparison)
**Prerequisites:** Phase 18 · 20 (bias), Phase 02 (classical ML)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุเกณฑ์ความเป็นธรรมแบบกลุ่มทั้งสามข้อ (demographic parity, equalized odds, conditional use accuracy equality) และผลลัพธ์แบบ impossibility หนึ่งข้อ
- อธิบายความเป็นธรรมแบบรายบุคคลผ่านการกำหนดสูตร Lipschitz ของ Dwork et al. 2012
- อธิบายความเป็นธรรมแบบ counterfactual และการพึ่งพา causal graph
- อธิบาย backtracking counterfactuals และเหตุผลที่มันหลีกเลี่ยงปัญหาการ intervene กับ protected attribute

## ปัญหา (The Problem)

บทเรียนที่ 20 พูดถึงการวัด bias ส่วนบทเรียนที่ 21 พูดถึงการกำหนดมาตรฐานความเป็นธรรมที่การวัดนั้นควรรองรับ ทั้งสามตระกูลให้มาตรฐานที่ต่างกันเชิงโครงสร้าง โมเดลหนึ่งอาจเป็นธรรมแบบกลุ่มแต่ไม่เป็นธรรมแบบรายบุคคล หรือเป็น counterfactually fair แต่ไม่เป็นธรรมแบบกลุ่มก็ได้ การเลือกมาตรฐานคือการตัดสินใจเชิงนโยบาย ไม่มีมาตรฐานใดที่เหมาะสมที่สุดในทุกกรณี

## แนวคิด (The Concept)

### ความเป็นธรรมแบบกลุ่ม

- **Demographic parity.** P(Y=1 | A=a) = P(Y=1 | A=a') สำหรับทุกกลุ่ม คืออัตราการยอมรับที่เท่ากัน
- **Equalized odds.** P(Y=1 | Y*=y, A=a) = P(Y=1 | Y*=y, A=a') คือ TPR และ FPR ที่เท่ากันในทุกกลุ่ม
- **Conditional use accuracy equality.** P(Y*=y | Y=y, A=a) = P(Y*=y | Y=y, A=a') คือ predictive value ที่เท่ากันในทุกกลุ่ม

Impossibility (Chouldechova, Kleinberg-Mullainathan-Raghavan 2017): ทั้งสามข้อนี้ไม่สามารถเป็นจริงพร้อมกันได้เมื่อ base rate ไม่เท่ากัน

### ความเป็นธรรมแบบรายบุคคล

Dwork et al. 2012 decision map f จะเป็นธรรมแบบรายบุคคลเทียบกับ similarity metric d ที่เฉพาะกับงาน ถ้า |f(x) - f(x')| <= L * d(x, x') สำหรับค่า Lipschitz constant L ค่าหนึ่ง บุคคลที่คล้ายกันจะได้รับการตัดสินใจที่คล้ายกัน

ต้องกำหนด d ก่อน ซึ่งเป็นคำถามเชิงนโยบาย ไม่ใช่เชิงสถิติ

### ความเป็นธรรมแบบ counterfactual

Kusner et al. 2017 การตัดสินใจจะเป็น counterfactually fair กับบุคคล i ถ้าภายใต้ causal model ของประชากร การตัดสินใจไม่เปลี่ยนเมื่อ sensitive attributes ของ i ถูกเปลี่ยนแบบ counterfactual

ต้องใช้ causal DAG DAG เป็นตัวเลือกในการสร้างโมเดล ความเป็นธรรมแบบ counterfactual จะมีเหตุผลรองรับได้เพียงเท่าที่ DAG นั้นมีเหตุผลรองรับ

### trade-off ระหว่าง CF กับ accuracy

NeurIPS 2024 เชิงทฤษฎี: มี trade-off ที่หลีกเลี่ยงไม่ได้ระหว่างความเป็นธรรมแบบ counterfactual กับ predictive accuracy วิธีแบบ model-agnostic สามารถแปลง predictor ที่เหมาะสมที่สุดแต่ไม่เป็นธรรมให้เป็น CF ได้ โดยต้นทุนด้าน accuracy มีขอบเขต ต้นทุนนี้ขึ้นอยู่กับขนาดของ coefficient ของ sensitive attribute ใน predictor ที่เหมาะสมที่สุดแต่ไม่เป็นธรรม

### Backtracking counterfactuals

arXiv:2401.13935 (มกราคม 2024) counterfactual แบบดั้งเดิมต้อง intervene บน sensitive attribute เช่น "การตัดสินใจจะเปลี่ยนไหมถ้าคนนี้เป็นเพศอื่น" ในทางกฎหมาย แบบนี้มีปัญหา เพราะ protected attributes ไม่สามารถถูก intervene ได้ในกฎหมายการจัดประเภท

Backtracking counterfactuals กลับทิศทาง แทนที่จะ intervene บน attribute ให้ถามว่าการผสมกันของ features จริงของบุคคลนั้นจะทำให้เกิดผล counterfactual ได้อย่างไร วิธีนี้หลีกเลี่ยงข้อโต้แย้งทางกฎหมายนี้

### Philosophical reconciliation

ICLR Blogposts 2024 เมื่อมี causal graph การทำให้ group fairness measures บางตัวเป็นจริงจะบอกนัยถึง counterfactual fairness สามตระกูลนี้ไม่ได้ตั้งฉากกัน แต่เป็นคนละด้านของโครงสร้างเชิงเหตุผลเดียวกัน

สิ่งนี้ไม่ได้แก้ impossibility theorem (base rate ที่ไม่เท่ากันยังทำให้ group fairness ทั้งหมดเป็นจริงพร้อมกันไม่ได้) แต่แสดงว่าความขัดแย้งที่ดูเหมือนมีระหว่าง "กลุ่ม" กับ "รายบุคคล / counterfactual" เป็นผลจากการไม่ระบุ causal model อย่างชัดเจนบางส่วนเท่านั้น

### ตำแหน่งของเนื้อหานี้ใน Phase 18

บทเรียนที่ 20 คือการวัด bias บทเรียนที่ 21 คือการนิยามความเป็นธรรม บทเรียนที่ 22 คือ privacy (differential privacy) บทเรียนที่ 23 คือ watermarking บทเรียนเหล่านี้เกี่ยวข้องกับเรื่องการจัดสรร และเสริมบทเรียนที่ 7-11 ซึ่งเกี่ยวข้องกับเรื่อง deception

```figure
an-fairness-trilemma
```

## การนำไปใช้ (Use It)

`code/main.py` สร้าง dataset จำลองสำหรับ binary classification ที่มี sensitive attribute และ base rate ไม่เท่ากัน คำนวณ demographic parity, equalized odds และ conditional use accuracy equality บน classifier แบบง่าย สังเกตว่าทั้งสามเมตริกขัดแย้งกัน จากนั้นใช้การ re-weighting เพื่อให้ได้ demographic parity แล้วดูต้นทุนที่เกิดขึ้นกับอีกสองเมตริก

## ส่งมอบผลงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-fairness-criterion.md` โดยรับข้อความอ้างเรื่องความเป็นธรรมหรือนโยบายแล้วระบุว่าข้ออ้างนั้นใช้เกณฑ์ใด โมเดลสามารถตอบสนองเกณฑ์ที่เหลือได้หรือไม่ภายใต้ base rate ที่ไม่เท่ากันตามที่อ้าง และข้ออ้างนั้นพึ่งพา causal DAG ใด

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` รายงานเมตริกกลุ่มทั้งสามบนข้อมูลเริ่มต้น จากนั้นใช้การ re-weighting ที่มุ่งเป้า demographic parity แล้วรายงานผลอีกครั้ง

2. เขียน metric ความเป็นธรรมแบบรายบุคคลของ Dwork et al. 2012 โดยใช้ L2 บน features ที่ไม่ใช่ sensitive รายงานว่ามีกี่คู่ที่ละเมิด Lipschitz เมื่อ L=1

3. อ่าน Kusner et al. 2017 สร้าง causal DAG แบบง่ายที่มี features สองตัวสำหรับการให้คะแนนเรซูเม่ และระบุเงื่อนไขความเป็นธรรมแบบ counterfactual ที่ DAG นั้นบอกนัย

4. งาน backtracking counterfactuals ปี 2024 หลีกเลี่ยงการ intervene บน protected attributes อธิบายสถานการณ์ที่เรื่องนี้สำคัญต่อการปฏิบัติตามกฎหมาย

5. งาน ICLR 2024 reconciliation เสนอว่า group fairness กับ counterfactual fairness เป็นคนละด้านของโครงสร้างเดียวกัน เลือกสองในสามเกณฑ์ที่อยู่ใน `code/main.py` และระบุ causal assumption ที่ทำให้ทั้งสองเกณฑ์เทียบเท่ากัน

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Demographic parity | "อัตราเท่ากัน" | P(Y=1 | A=a) เท่ากันในทุกกลุ่ม |
| Equalized odds | "TPR/FPR เท่ากัน" | true-positive rate และ false-positive rate เท่ากันในทุกกลุ่ม |
| Conditional use accuracy | "PPV/NPV เท่ากัน" | predictive value เท่ากันในทุกกลุ่ม |
| Individual fairness | "เงื่อนไข Lipschitz" | บุคคลที่คล้ายกันได้รับการตัดสินใจที่คล้ายกัน |
| Counterfactual fairness | "การไม่เปลี่ยนแปลงเมื่อเปลี่ยน attribute แบบ causal" | การตัดสินใจไม่เปลี่ยนภายใต้การเปลี่ยน attribute แบบ counterfactual |
| Backtracking counterfactual | "อธิบายจาก actuals" | counterfactual ที่ให้เหตุผลย้อนกลับจากผลลัพธ์ ไม่ใช่เดินหน้าจาก attribute |
| Impossibility theorem | "ทั้งสามขัดแย้งกัน" | Chouldechova / KMR 2017: เกณฑ์กลุ่มไม่สามารถเป็นจริงพร้อมกันได้เมื่อ base rate ไม่เท่ากัน |

## อ่านเพิ่มเติม (Further Reading)

- [Dwork et al. — Fairness through Awareness (arXiv:1104.3913)](https://arxiv.org/abs/1104.3913) — ความเป็นธรรมแบบรายบุคคล
- [Kusner, Loftus, Russell, Silva — Counterfactual Fairness (arXiv:1703.06856)](https://arxiv.org/abs/1703.06856) — ความเป็นธรรมแบบ counterfactual
- [Chouldechova — Fair prediction with disparate impact (arXiv:1703.00056)](https://arxiv.org/abs/1703.00056) — impossibility
- [Backtracking Counterfactuals (arXiv:2401.13935)](https://arxiv.org/abs/2401.13935) — paradigm ใหม่สำหรับการ intervene บน protected attributes
