# ML System Design — จากปัญหาสู่โมเดลที่ deploy แล้ว (ML System Design — From Problem to Deployed Model)

> โมเดลเป็นเพียงส่วนหนึ่งของระบบ การออกแบบระบบเป็นตัวกำหนดว่าโมเดลจะทำนายอะไร ใครเป็นคนลงมือทำตามผลนั้น มีค่าใช้จ่ายเท่าไร และจะเกิดอะไรขึ้นเมื่อโมเดลล้มเหลว

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 2, Lessons 09 (Model Evaluation) and 13 (ML Pipelines)
**Time:** ~110 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- กำหนดปัญหาทางธุรกิจให้เป็นงาน ML ที่มีการทำนาย การตัดสินใจที่ใช้ผลทำนายนั้น และเหตุผลว่าทำไมกฎแบบง่ายถึงไม่เพียงพอ
- แยกแยะ offline metric, online metric, business metric และ guardrail metric และเปรียบเทียบโมเดลทุกตัวกับ baseline แบบง่ายและ heuristic
- ประมาณค่าใช้จ่ายรายวัน latency และความเก่าของข้อมูลของ batch inference และ online inference จากตัวเลขปริมาณการใช้งาน
- เลือก rollout pattern (shadow, canary, A/B test) และค่าเริ่มต้นที่ปลอดภัยสำหรับแต่ละ failure mode
- ระบุ feedback loop ที่โมเดลเปลี่ยนแปลงข้อมูลที่ใช้เทรนเวอร์ชันถัดไปของตัวเอง
- เขียน ML design document และให้คะแนนตาม checklist ที่กำหนดไว้

## ปัญหา (The Problem)

บริษัทสมาชิกรายหนึ่งขอ "โมเดล churn" data scientist คนหนึ่งเทรน gradient-boosted classifier และรายงานค่า AUC อยู่ที่ 0.91 สามเดือนต่อมา ไม่มีใครใช้มันเลย

สาเหตุไม่เกี่ยวกับอัลกอริทึมเลย ไม่มีใครตัดสินใจว่า score จะไปเริ่มการกระทำอะไร score ถูกส่งมาให้สัปดาห์ละครั้ง แต่ทีม retention โทรหาลูกค้าทุกวัน label มาจากตาราง cancellations ที่เก็บเหตุผลการยกเลิกไว้ด้วย ทำให้มี feature หนึ่งที่มีคำตอบอยู่ในตัวแล้ว และไม่มีใครเปรียบเทียบโมเดลกับกฎที่ทีม support ใช้อยู่แล้ว คือโทรหาใครก็ตามที่ไม่ได้ใช้งานมาสองสัปดาห์

ความล้มเหลวแต่ละข้อนี้เกิดขึ้นก่อนที่การเทรนจะเริ่มต้น เป็นความล้มเหลวด้านการออกแบบ และเอกสารการออกแบบหนึ่งหน้าจะถามเกี่ยวกับแต่ละข้อนี้ บทเรียนนี้สอนการตัดสินใจที่อยู่ในเอกสารนั้น คุณจะสร้างชุดเครื่องมือที่ประเมินต้นทุนของ batch serving และ online serving เปรียบเทียบโมเดลกับ baseline ของมัน และให้คะแนน design document ตาม checklist
## แนวคิด (The Concept)

### จากเป้าหมายธุรกิจสู่งาน ML

เป้าหมายธุรกิจไม่ใช่งาน ML คุณต้องแปลงมันให้เป็นงาน ML ด้วยคำถามสี่ข้อ:

1. โมเดลทำนายอะไร และทำนายสำหรับ entity ใด (ผู้ใช้, การชำระเงิน, ร้านค้า, สินค้า)
2. การตัดสินใจใดใช้ผลทำนายนี้ และใครหรืออะไรเป็นผู้ตัดสินใจ
3. ต้องการผลทำนายเมื่อไร และมีข้อมูลอะไรอยู่ ณ ช่วงเวลานั้น
4. คุณจะรู้ได้อย่างไรว่าการตัดสินใจดีขึ้น

| เป้าหมายธุรกิจ | ผลทำนาย | การตัดสินใจที่ใช้ผลทำนาย | งาน ML |
|---|---|---|---|
| ลดการยกเลิกการใช้งาน (churn) | ความน่าจะเป็นที่ผู้ใช้จะยกเลิกภายใน 30 วันข้างหน้า | ส่งข้อเสนอรักษาลูกค้าให้ 5 เปอร์เซ็นต์แรกทุกคืน | Binary classification |
| ลดความสูญเสียจากการทุจริต | ความน่าจะเป็นที่การชำระเงินเป็นการทุจริต | อนุมัติ, ส่งตรวจสอบ, หรือบล็อกภายใน 100 ms | Binary classification |
| ให้สินค้าบนชั้นวางไม่ขาด | จำนวนหน่วยที่ขายได้ต่อร้านต่อวันในสัปดาห์หน้า | จำนวนที่สั่งสำหรับแต่ละร้าน | Forecasting |
| แสดงสินค้าที่เกี่ยวข้อง | คะแนนความเกี่ยวข้องของคู่ (ผู้ใช้, สินค้า) | ลำดับสินค้าใน feed | Ranking |

คอลัมน์ที่สองต้องใส่ใจมากที่สุด "ทำนาย churn" ยังไม่ระบุช่วงเวลา entity และการกระทำ แต่ "ทำนายว่าผู้ใช้คนนี้จะยกเลิกภายใน 30 วันหรือไม่ เพื่อให้งานของคืนนี้เลือกว่าใครจะได้รับข้อเสนอ" กำหนดทั้งสามอย่างนี้ครบ

### เมื่อไม่ควรใช้ ML

กฎข้อที่ 1 ใน Rules of Machine Learning ของ Google บอกว่าอย่ากลัวที่จะปล่อยผลิตภัณฑ์โดยไม่มี machine learning ML ต้องการข้อมูล ส่วน heuristic แบบง่ายมักพาคุณไปถึงเป้าหมายได้บางส่วนแล้ว ไม่ควรใช้ ML ในกรณีเหล่านี้:

- กฎสั้นๆ ไปถึงเป้าหมายได้และยังถูกต้อง กฎถูกกว่าในการรัน ทดสอบ และอธิบาย
- ไม่มี label และไม่มีวิธีเก็บที่ใช้ได้จริง
- ไม่มีใครลงมือทำตามผลทำนาย ดังนั้นการทำนายที่ดีขึ้นจึงไม่เปลี่ยนอะไรเลย
- ข้อมูลที่มีอยู่ ณ เวลาทำนายไม่มีสัญญาณที่ต้องการ
- ความผิดพลาดหนึ่งครั้งยอมรับไม่ได้ และไม่มีคนตรวจสอบ output ได้
- การสร้างและรันระบบมีต้นทุนสูงกว่าการตัดสินใจที่ดีขึ้นจะคุ้มค่า

เมื่อกฎยาวและเปราะบาง ML เริ่มคุ้มค่า กฎข้อที่ 3 ของคู่มือเดียวกันให้ความสำคัญกับ ML มากกว่า heuristic ที่ซับซ้อน เพราะโมเดลที่เรียนรู้ได้นั้นอัปเดตและดูแลรักษาได้ง่ายกว่า

### ตัวชี้วัดสามระดับ

คุณวัดระบบ ML ในสามระดับ พร้อมชุดของข้อจำกัดอีกชุดหนึ่ง:

| ระดับ | วัดได้เมื่อไร | ตัวอย่าง churn |
|---|---|---|
| Offline metric | ก่อนปล่อยใช้งาน บนข้อมูลในอดีตที่แยกไว้ | F1 ที่ threshold ของข้อเสนอ, precision ใน 5 เปอร์เซ็นต์แรก |
| Online metric | ระหว่างปล่อยใช้งาน บน traffic จริง | อัตราการยอมรับข้อเสนอ, สัดส่วนผู้ใช้ที่ได้รับการให้คะแนน, การกระจายของ score |
| Business metric | หลายสัปดาห์หลังปล่อยใช้งาน ด้วยการทดลอง | อัตรา churn ใน 30 วันของกลุ่มที่ได้รับการรักษาเทียบกับกลุ่ม holdout |
| Guardrail metric | ตลอดเวลา | ต้นทุนข้อเสนอต่อผู้ใช้ที่รักษาไว้, อัตรายกเลิกการรับข่าวสาร, p99 latency |

```mermaid
flowchart LR
    A[Offline metric<br/>held-out data] --> B[Online metric<br/>live traffic]
    B --> C[Business metric<br/>experiment result]
    G[Guardrails<br/>must not get worse] -.-> B
    G -.-> C
```

แต่ละระดับมักให้ผลไม่ตรงกัน Offline metric ให้คะแนนข้อมูลในอดีต และอดีตไม่ได้มีโมเดลของคุณอยู่ Online metric ขึ้นอยู่กับปฏิกิริยาของคนต่อการตัดสินใจ Business metric เปลี่ยนช้า และมี noise จากทุกอย่างอื่นในบริษัท

เลือก offline metric ที่ตรงกับการตัดสินใจ ถ้างานติดต่อ 5 เปอร์เซ็นต์แรกของผู้ใช้ ให้วัด precision ใน 5 เปอร์เซ็นต์แรก AUC เฉลี่ยทุก threshold รวมถึง threshold ที่คุณไม่ได้ใช้เลย กฎข้อที่ 2 ของคู่มือเดียวกันบอกให้ออกแบบและสร้าง metric ก่อน แล้วค่อยตัดสินใจว่าระบบ ML จะทำอะไร

### Baseline

ค่า metric เพียงลำพังไม่มีความหมาย F1 ที่ 0.56 ดีถ้าทางเลือกที่ดีที่สุดได้แค่ 0.30 และแย่ถ้ากฎง่ายๆ ได้ 0.60 เปรียบเทียบทุกโมเดลกับ baseline สามประเภท:

- **Trivial baseline** ทำนายคลาสที่มีมากที่สุดเสมอ หรือทำนายค่าเฉลี่ยของข้อมูลเทรนเสมอ เราใช้การตรวจสอบนี้ในบทเรียนการประเมินโมเดล
- **Heuristic baseline** กฎที่มาจากความรู้เฉพาะด้าน หรือ threshold ของฟีเจอร์เดียวที่คุณ fit จากข้อมูลเทรน
- **ระบบปัจจุบัน** สิ่งที่ตัดสินใจอยู่ตอนนี้ แม้จะเป็นคนที่ใช้ spreadsheet

lift คือคะแนนของโมเดลลบด้วยคะแนนของ baseline ที่แข็งแกร่งที่สุด ตั้ง lift ขั้นต่ำก่อนที่จะดูผลลัพธ์ และให้มีค่ามากพอที่จะคุ้มกับระบบเพิ่มเติม Trivial baseline มักอ่อนแอ ส่วน heuristic baseline คือตัวที่เอาชนะยากที่สุด

### ข้อกำหนดของข้อมูลและ label

ตอบคำถามเหล่านี้ก่อนเทรน:

- **แหล่งของ label** ตารางหรือ event ใดนิยาม label และใครเป็นเจ้าของ
- **ความล่าช้าของ label** ผลจริงมาถึงหลังการทำนายนานแค่ไหน การ chargeback จากการทุจริตอาจมาถึงหลายสัปดาห์หลังการชำระเงิน label ของ churn มาถึงเมื่อสิ้นสุดช่วง 30 วัน
- **คุณภาพของ label** ใครเป็นผู้กำหนด label และผิดบ่อยแค่ไหน
- **ความพร้อมใช้งาน ณ เวลาทำนาย** ทุกฟีเจอร์มีอยู่ ณ ช่วงเวลาที่ทำนายหรือไม่ ฟีเจอร์ที่ระบบเขียนขึ้นหลังผลลัพธ์เกิดขึ้นจะทำให้ label รั่วเข้าไปในการเทรน
- **ปริมาณต่อคลาส** มี positive example กี่ตัวอย่าง ถ้ามีแค่สองร้อย positive จะจำกัดให้ใช้ได้เฉพาะโมเดลที่เรียบง่าย
- **การแบ่งตามเวลา** แยก period ที่ใหม่ที่สุดออกไปไว้ต่างหาก เราแบ่งข้อมูลตามเวลาในบทเรียน time-series ด้วยเหตุผลเดียวกัน

### งบประมาณ latency, throughput และต้นทุน

สามตัวเลขนี้กำหนดขอบเขตของการออกแบบการให้บริการทุกแบบ:

- **งบประมาณ latency** p99 latency คือเวลาที่ 99 ใน 100 คำขอทำได้ต่ำกว่า การตรวจสอบการชำระเงินอาจต้องการ 50 ms รายงานประจำคืนอาจใช้เวลาหลายชั่วโมง
- **Throughput สูงสุด** ออกแบบระบบให้รับนาทีที่ยุ่งที่สุด ไม่ใช่ค่าเฉลี่ยรายวัน Peak QPS มักมากกว่าค่าเฉลี่ยหลายเท่า
- **งบประมาณต้นทุน** แสดงเป็นดอลลาร์ต่อวัน หรือดอลลาร์ต่อ 1000 การทำนาย เพื่อให้เปรียบเทียบการออกแบบได้

กฎของ Little เชื่อมสองตัวแรกเข้าด้วยกัน จำนวนคำขอที่กำลังดำเนินการเท่ากับ throughput คูณด้วย latency ที่ 400 คำขอต่อวินาทีและ 50 ms ต่อคำขอ จะมี 20 คำขอที่กำลังดำเนินการอยู่ในทุกช่วงเวลา

### Batch inference กับ online inference

มีสองวิธีพื้นฐานในการให้บริการผลทำนาย:

- **Batch inference** งานที่ตั้งเวลาไว้ให้คะแนนทุก entity และเขียนคะแนนลงตารางหรือ key-value store แอปพลิเคชันอ่านคะแนนที่เก็บไว้ ณ เวลาที่มีคำขอ
- **Online inference** แอปพลิเคชันส่งฟีเจอร์ไปยัง model service ณ เวลาที่มีคำขอ และรอคะแนน

| คุณสมบัติ | Batch | Online |
|---|---|---|
| ความสดใหม่ | เก่าเท่ากับการรันครั้งล่าสุด บวกเวลาที่ใช้รัน | ใช้ข้อมูลของคำขอนั้น |
| Latency ของคำขอ | อ่าน key-value หนึ่งครั้ง ไม่กี่ ms | ดึงฟีเจอร์บวกเวลาของโมเดล |
| ตัวขับเคลื่อนต้นทุน | จำนวน entity คูณจำนวนการรันต่อวัน | Replica ที่ปรับขนาดตาม peak QPS |
| Entity ใหม่ | ไม่มีคะแนนจนกว่าจะรันรอบถัดไป | ได้คะแนนตั้งแต่คำขอแรก |
| เมื่อพัง | คะแนนเก่ายังอ่านได้ | คำขอล้มเหลวหรือหมดเวลา |

เครื่องมือในบทเรียนนี้คิดต้นทุนของทั้งสองแบบ ต้นทุนของ batch เพิ่มขึ้นตามจำนวน entity และจำนวนการรันต่อวัน ถ้าจำกัดความเก่าของข้อมูลให้สั้นลง ก็ต้องรันบ่อยขึ้น ต้นทุนของ online เพิ่มขึ้นตาม traffic สูงสุด เพราะคุณต้องจ่ายค่า replica ที่ว่างระหว่างช่วง peak งาน batch ที่ใช้เวลาหนึ่งชั่วโมงไม่สามารถทำตามข้อจำกัดความเก่าที่น้อยกว่าหนึ่งชั่วโมงได้ ไม่ว่าจะจ่ายเท่าไร

การออกแบบแบบผสมเป็นเรื่องที่พบบ่อย งาน batch ประจำคืนให้คะแนนผู้ใช้ที่รู้จัก และเส้นทาง online ให้คะแนนผู้ใช้ใหม่และคำขอที่ต้องการข้อมูลสด

### รูปแบบการ deploy

โมเดลใหม่ไปถึงผู้ใช้เป็นขั้นตอน:

1. **Shadow** โมเดลใหม่ได้รับสำเนาของ traffic จริง ระบบบันทึกผลทำนายของมันแต่ไม่เคยนำไปใช้ คุณเปรียบเทียบ latency, อัตราข้อผิดพลาด และการกระจายของผลทำนายกับโมเดลปัจจุบัน
2. **Canary** โมเดลใหม่ตัดสินใจจริงกับ traffic ส่วนเล็กๆ มักอยู่ที่ 1 ถึง 5 เปอร์เซ็นต์ คุณขยายสัดส่วนทีละขั้น และ rollback เมื่อ guardrail ใดพัง
3. **A/B test** การแบ่งผู้ใช้แบบสุ่มให้แต่ละโมเดล คุณวัด business metric ด้วยการทดสอบทางสถิติ และคุณต้องมี traffic และเวลาเพียงพอที่จะเห็นความแตกต่าง

ทุกขั้นต้องมี rollback ที่ใช้เวลาไม่กี่นาที เก็บโมเดลเวอร์ชันเก่าไว้ที่ deploy อยู่ และสลับ traffic ด้วยการตั้งค่า เฟสการให้บริการ LLM ครอบคลุมรูปแบบทั้งสามนี้สำหรับ language model ในบทเรียน [shadow และ canary](../../../17-infrastructure-and-production/20-shadow-canary-progressive/docs/en.md) และบทเรียน [A/B testing](../../../17-infrastructure-and-production/21-ab-testing-llm-features/docs/en.md)

### Feedback loop

Feedback loop เกิดขึ้นเมื่อการตัดสินใจของโมเดลเปลี่ยนข้อมูลที่ใช้เทรนเวอร์ชันถัดไป Sculley และคณะระบุว่า feedback loop แบบตรงและแบบซ่อนเร้นเป็นแหล่งหลักของ technical debt ในระบบ ML มีสามกรณีที่พบบ่อย:

- **การแทรกแซงซ่อน label** โมเดล churn ส่งข้อเสนอ และข้อเสนอรักษาผู้ใช้บางคนไว้ เดือนถัดไป ผู้ใช้ที่มีความเสี่ยงสูงดูภักดี และโมเดลที่เทรนใหม่เรียนรู้ว่าฟีเจอร์ของพวกเขาไม่ได้ทำนาย churn
- **การกระทำที่ถูกบล็อกไม่มีผลลัพธ์** โมเดลทุจริตบล็อกการชำระเงิน ดังนั้นการชำระเงินนั้นจึงไม่มี label chargeback โมเดลที่เทรนใหม่จะเห็นตัวอย่างการทุจริตน้อยลงจากภูมิภาคที่ถูกบล็อก
- **การจำกัดการมองเห็นจำกัด feedback** โมเดล ranking แสดงสินค้าอันดับต้นๆ ดังนั้นมีแค่สินค้าเหล่านั้นที่ได้รับ click

วิธีแก้ทั้งหมดมีแนวคิดเดียวกัน คือเก็บข้อมูลบางส่วนที่โมเดลไม่ได้มีอิทธิพลต่อไว้ แยกกลุ่มสุ่มเล็กๆ ไว้โดยไม่ให้การแทรกแซงใดๆ ให้ traffic สัดส่วนเล็กๆ ได้การตัดสินใจแบบสุ่ม บันทึก score และการตัดสินใจไปพร้อมกับแต่ละตัวอย่าง เพื่อให้การเทรนในภายหลังแยกข้อมูลที่ได้รับอิทธิพลออกจากข้อมูลที่สะอาดได้

### โหมดล้มเหลวและค่าเริ่มต้นที่ปลอดภัย

ทุกส่วนของระบบจะล้มเหลวไม่ช้าก็เร็ว กำหนดการกระทำเริ่มต้นสำหรับความล้มเหลวแต่ละแบบตั้งแต่ตอนออกแบบ ไม่ใช่ระหว่างเหตุการณ์:

| ความล้มเหลว | ผลลัพธ์ถ้าไม่มีแผน | ค่าเริ่มต้นที่ปลอดภัย |
|---|---|---|
| Model service หมดเวลา | คำขอล้มเหลว | ใช้ heuristic baseline |
| งาน batch ประจำคืนล้มเหลว | คะแนนหายไปหรือเก่า | ให้บริการคะแนนล่าสุดที่ใช้ได้ในช่วงเวลาที่กำหนด แล้วค่อยใช้กฎ |
| ฟีเจอร์หายไปหรืออยู่นอกช่วง | โมเดลให้คะแนนจาก input ที่ผิด | ใช้ค่าเริ่มต้นที่บันทึกไว้ และบันทึกเหตุการณ์ |
| Entity ใหม่ที่ไม่มีประวัติ | ไม่มีคะแนน | ใช้กฎหรือค่าเฉลี่ยของประชากร |
| การกระจายของ score เปลี่ยนกะทันหัน | การตัดสินใจผิดในวงกว้าง | หยุดการกระทำอัตโนมัติและแจ้งเตือนคน |

Heuristic baseline จากส่วน metric ของคุณก็คือค่าเริ่มต้นสำหรับความล้มเหลวส่วนใหญ่ด้วย ดังนั้นให้สร้างมันก่อน

### เอกสารการออกแบบ

เอกสารการออกแบบบันทึกทุกการตัดสินใจข้างต้นไว้ในที่เดียว ก่อนเริ่มเทรน เครื่องมือตรวจสอบในบทเรียนนี้ให้คะแนนเวอร์ชัน JSON ของเอกสารนี้ มีหกหัวข้อที่บล็อกการรีวิว เพราะแต่ละหัวข้อทำให้ระบบไม่ปลอดภัยหรือใช้งานไม่ได้:

| ส่วน | คำถามที่ตอบ | บล็อก |
|---|---|---|
| Problem | อะไรถูกทำนาย การตัดสินใจใดใช้ผลทำนาย และทำไมกฎถึงไม่พอ | การตัดสินใจ |
| Metrics | ใช้ offline, online, business และ guardrail metric ใดบ้าง | Business metric |
| Baselines | ใช้ trivial, heuristic และ current-system baseline ใดบ้าง | Heuristic หรือ current baseline |
| Data | Label มาจากไหน ล่าช้าแค่ไหน และทุกฟีเจอร์มีอยู่ ณ เวลาทำนายหรือไม่ | ไม่มี leakage |
| Budgets and serving | ใช้ข้อจำกัด latency, peak QPS, ต้นทุน และความเก่าของข้อมูลใดบ้าง และโหมดการให้บริการใดเหมาะ | ไม่ |
| Rollout | ใช้ขั้น shadow, canary และ A/B ใดบ้าง และ rollback อย่างไร | Shadow หรือ canary รวมถึง rollback |
| Feedback loops | โมเดลเปลี่ยนข้อมูลในอนาคตของตัวเองได้อย่างไร และอะไรรักษาข้อมูลที่สะอาดไว้ | ไม่ |
| Failure modes | การกระทำเริ่มต้นสำหรับความล้มเหลวแต่ละแบบคืออะไร | ค่าเริ่มต้นสำหรับทุกความล้มเหลว |
| Monitoring | คุณต้องติดตามอะไรหลังปล่อยใช้งาน | ไม่ |

```figure
mlprod-serving-cost
```
## สร้างเอง (Build It)

โค้ดใน `code/main.py` ใช้เฉพาะ standard library มีเครื่องมือสามตัว ได้แก่ โมเดลคำนวณต้นทุนการให้บริการ ตัวเปรียบเทียบกับ baseline และตัวตรวจเอกสารการออกแบบ

### ขั้นที่ 1: อธิบาย workload และราคา

workload เก็บตัวเลขปริมาณการใช้งานและงบประมาณ ส่วน cost model เก็บราคา ราคาเหล่านี้เป็นตัวเลขกลมๆ สำหรับแบบฝึกหัดเท่านั้น ไม่ใช่ราคาจริงจากผู้ขาย

```python
@dataclass(frozen=True)
class Workload:
    name: str
    entities: int
    requests_per_day: int
    peak_qps: float
    max_staleness_hours: float
    latency_budget_ms: float


@dataclass(frozen=True)
class CostModel:
    batch_dollars_per_million: float = 0.40
    batch_job_hours: float = 1.0
    lookup_dollars_per_million: float = 0.25
    lookup_latency_ms: float = 4.0
    replica_dollars_per_hour: float = 0.50
    replica_qps: float = 200.0
    min_replicas: int = 2
    online_latency_ms: float = 35.0
```

### ขั้นที่ 2: คิดราคา batch และ online serving

งาน batch ต้องเสร็จภายในขีดจำกัด staleness ช่วงเวลาระหว่างแต่ละรอบคือขีดจำกัดลบด้วยเวลาที่งานใช้ ทุกรอบจะให้คะแนนทุก entity ไม่ว่าจะมีคนขอคะแนนนั้นหรือไม่

```python
def batch_plan(workload: Workload, costs: CostModel) -> ServingPlan:
    refresh_hours = workload.max_staleness_hours - costs.batch_job_hours
    if refresh_hours <= 0:
        return ServingPlan(
            "batch", False, math.inf, costs.lookup_latency_ms, math.inf, 0.0,
            "staleness limit is shorter than one batch job",
        )
    runs_per_day = 24.0 / refresh_hours
    predictions = workload.entities * runs_per_day
    dollars = (
        predictions / 1e6 * costs.batch_dollars_per_million
        + workload.requests_per_day / 1e6 * costs.lookup_dollars_per_million
    )
    ...
```

online serving ต้องจ่ายค่า replica ให้พอรองรับช่วง peak โดยมีขั้นต่ำสองตัวเพื่อความพร้อมใช้งาน:

```python
def online_plan(workload: Workload, costs: CostModel) -> ServingPlan:
    replicas = max(costs.min_replicas, math.ceil(workload.peak_qps / costs.replica_qps))
    dollars = replicas * costs.replica_dollars_per_hour * 24.0
    feasible = costs.online_latency_ms <= workload.latency_budget_ms
    ...
```

`choose_serving` เก็บแผนที่ผ่านขีดจำกัด latency และ staleness แล้วคืนแผนที่ถูกที่สุด ถ้าไม่มีแผนใดผ่าน จะคืน `None` ซึ่งบอกว่าคุณต้องปรับงบประมาณ

### ขั้นที่ 3: เทียบโมเดลกับ baseline

ตัวเปรียบเทียบให้คะแนนโมเดลและ baseline ทุกตัวด้วย metric เดียวกัน มันวัด lift เทียบกับ baseline ที่แข็งที่สุด ไม่ใช่ตัวที่อ่อนที่สุด

```python
def compare_to_baselines(
    y_true: list,
    model_pred: list,
    baselines: dict[str, list],
    metric,
    metric_name: str,
    higher_is_better: bool = True,
    min_lift: float = 0.02,
) -> BaselineReport:
    if not baselines:
        raise ValueError("a model needs at least one baseline")
    scores = {name: metric(y_true, pred) for name, pred in baselines.items()}
    pick = max if higher_is_better else min
    best_name = pick(scores, key=scores.get)
    model_score = metric(y_true, model_pred)
    lift = model_score - scores[best_name] if higher_is_better else scores[best_name] - model_score
    return BaselineReport(metric_name, {"model": model_score, **scores}, best_name, lift, min_lift)
```

heuristic baseline คือกฎที่ใช้ feature เดียว `fit_rule` ลองทุกค่าของ feature เป็น threshold บนข้อมูลเทรน แล้วเก็บ threshold ที่ได้ F1 สูงที่สุด ตัวอย่างเทรน logistic regression ขนาดเล็กบนข้อมูล churn สังเคราะห์ และเปรียบเทียบกับ baseline สามตัว

### ขั้นที่ 4: ให้คะแนนเอกสารการออกแบบ

แต่ละข้อใน checklist มี key, weight, ธง blocking, message และฟังก์ชันตรวจสอบ ข้อที่เป็น blocking มี weight เท่ากับ 2

```python
CheckItem("decision", 2, True, "name the action that uses each prediction", lambda d: _text(d, "problem.decision")),
CheckItem("baselines", 2, True, "add a heuristic or current-system baseline", check_baselines),
CheckItem("no_leakage", 2, True, "confirm every feature exists at prediction time",
          lambda d: get_path(d, "data.features_available_at_prediction_time") is True),
CheckItem("serving_fit", 1, False, "pick a serving mode that meets the staleness, latency, and cost budgets",
          check_serving_fit),
```

`check_serving_fit` ใช้ cost model ซ้ำ โดยอ่านตัวเลข workload จากเอกสารแล้วคิดราคาของโหมดที่เลือก การตรวจสอบจะไม่ผ่านเมื่อโหมดนั้นพลาดขีดจำกัด staleness, งบ latency หรืองบต้นทุนรายวัน เอกสารที่เขียนว่า "batch" พร้อม staleness limit สามนาทีจะไม่ผ่านการตรวจสอบนี้ cost model ไม่มีแผนแบบ hybrid ดังนั้นเอกสารที่เขียนว่า "hybrid" จะไม่ผ่านการตรวจสอบนี้ จนกว่าคุณจะเพิ่มแผนนั้นในแบบฝึกหัดที่ 1

`review_design_doc` รวม weight ของข้อที่ผ่านแล้วหารด้วยผลรวมทั้งหมด คำตัดสินจะเป็น "ready for review" ก็ต่อเมื่อคะแนนถึง 0.85 และไม่มีข้อ blocking ใดไม่ผ่าน

### ขั้นที่ 5: รันโค้ด

```bash
python3 code/main.py
npx tsx code/main.ts
```

```console
nightly churn scores
  ok batch        $0.91/day      4 ms  1.0 runs per day over 2,000,000 entities
  ok online      $24.00/day     35 ms  2 replicas sized for 40 peak QPS
  choose: batch

feed ranking, 2-hour freshness
  ok batch       $48.50/day      4 ms  24.0 runs per day over 5,000,000 entities
  ok online      $24.00/day     35 ms  2 replicas sized for 120 peak QPS
  choose: online

=== Model versus baselines (churn, metric F1) ===
  model                    0.564
  days_idle > 12.8688      0.500
  random at base rate      0.232
  majority class           0.000
  model beats the strongest baseline (days_idle > 12.8688) by +0.064
```

baseline แบบ majority ได้ F1 เป็น 0 เพราะมันไม่เคยทำนาย churn เลย กฎที่ fit แล้วคือคู่แข่งตัวจริง โมเดลชนะกฎนี้ 0.064 ซึ่งหมายความว่าโมเดลคุ้มค่าที่จะมีอยู่ หากใช้ feature ที่อ่อนกว่านี้ กฎอาจชนะได้ และในกรณีนั้นกฎคือระบบที่ควรนำไปใช้จริง

การรีวิวเอกสารการออกแบบจะพิมพ์เอกสารที่อ่อนซึ่งมีข้อ blocking หกข้อ และเอกสารที่สมบูรณ์ซึ่งได้คะแนน 1.00 หากต้องการรีวิวเอกสารของคุณเอง ให้ส่ง path ไปด้วย:

```bash
python3 code/main.py my_design_doc.json
npx tsx code/main.ts my_design_doc.json
```

## นำไปใช้จริง (Use It)

แต่ละส่วนของชุดเครื่องมือนี้เทียบได้กับเครื่องมือที่ทีมใช้จริงใน production

**Baselines** scikit-learn มี trivial baseline เป็น estimator จึงใส่ใน pipeline เดียวกับโมเดลได้:

```python
from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.metrics import f1_score

majority = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
base_rate = DummyClassifier(strategy="stratified", random_state=0).fit(X_train, y_train)
mean_value = DummyRegressor(strategy="mean").fit(X_train, y_reg_train)

print(f1_score(y_test, majority.predict(X_test)))
```

`most_frequent` ตรงกับ `majority_baseline` และ `stratified` ตรงกับ `base_rate_baseline` scikit-learn ไม่มี heuristic baseline เพราะ heuristic มาจากโดเมนของคุณเอง

**Batch serving** workflow scheduler เช่น Apache Airflow หรือ Dagster รันงานให้คะแนน งานจะเขียนคะแนนลงตาราง warehouse หรือ key-value store เช่น Redis หรือ DynamoDB

**Online serving** model server เช่น KServe, BentoML, NVIDIA Triton และ TorchServe ห่อโมเดลไว้หลัง endpoint HTTP หรือ gRPC เว็บเซอร์วิสธรรมดาที่โหลดโมเดลไว้ก็ใช้ได้กับโมเดลขนาดเล็ก

**Rollouts** เครื่องมือบน Kubernetes เช่น Argo Rollouts แบ่ง traffic สำหรับ canary release แพลตฟอร์มทดลองเช่น GrowthBook และ Statsig กำหนดผู้ใช้เข้ากลุ่ม A/B และคำนวณสถิติให้

**Design review** Breck et al. เผยแพร่ ML Test Score ซึ่งเป็นเกณฑ์ 28 การทดสอบและความต้องการ monitoring สำหรับระบบ ML ใน production เครื่องมือตรวจสอบของเราเล็กกว่า โดยถามคำถามด้านการออกแบบที่มาก่อนการทดสอบเหล่านั้น

## นำไปใช้งาน (Ship It)

บทเรียนนี้สร้าง `outputs/skill-ml-design-review.md` ขึ้นมา skill นี้รีวิวเอกสารการออกแบบ ML ทีละส่วน และระบุช่องว่างที่เป็น blocking ก่อน นอกจากนี้ยังตรวจสอบการเลือก serving ด้วยการคำนวณต้นทุน batch และ online จากบทเรียนนี้

## แบบฝึกหัด (Exercises)

1. เพิ่มแผน hybrid ลงใน `choose_serving` ให้คะแนนผู้ใช้ที่รู้จักแล้วแบบ batch และผู้ใช้ใหม่แบบ online เปรียบเทียบต้นทุนรายวันของแผนนี้
2. เปลี่ยนข้อมูล churn จนโมเดลไม่ชนะกฎอีกต่อไป รายงานการเปลี่ยนแปลงค่า coefficient ที่น้อยที่สุดซึ่งทำให้ lift หายไป
3. เพิ่มข้อ `budgets.max_dollars_per_1k_predictions` ลงใน checklist เขียน test ที่จะ fail เมื่อไม่มีข้อนี้
4. เขียนเอกสารการออกแบบแบบ JSON สำหรับการตรวจจับการฉ้อโกงการชำระเงิน รัน checker และแก้ทุกข้อ blocking
5. จำลอง feedback loop ของ churn ลบ label ของผู้ใช้ที่ได้รับข้อเสนอ เทรนใหม่ และวัดการเปลี่ยนแปลงของ F1

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it means |
|------|----------------|----------------------|
| ML task | "Build a churn model" | เป้าหมายการทำนาย entity ช่วงเวลาที่ทำนาย และการตัดสินใจที่ใช้คำทำนาย |
| Offline metric | "The model score" | metric ที่คำนวณจากข้อมูลย้อนหลังที่แยกไว้ก่อนการเปิดใช้งาน |
| Online metric | "Live numbers" | metric ที่วัดจาก traffic จริงขณะโมเดลทำงาน |
| Business metric | "The goal" | ผลลัพธ์ทางธุรกิจที่การตัดสินใจต้องเปลี่ยน วัดด้วยการทดลอง |
| Guardrail metric | "Do no harm" | metric ที่ต้องไม่แย่ลงเมื่อโมเดลใหม่เปิดใช้งาน |
| Baseline | "The dumb model" | ตัวทำนายแบบง่าย แบบ heuristic หรือระบบปัจจุบัน ที่โมเดลต้องชนะด้วยส่วนต่างที่กำหนด |
| Batch inference | "Precomputed scores" | งานตามกำหนดเวลาที่ให้คะแนนทุก entity และเก็บผลไว้ให้ค้นหา |
| Online inference | "Real-time model" | โมเดลให้คะแนนแต่ละ request เมื่อ request เข้ามา |
| Shadow deployment | "Dark launch" | โมเดลใหม่ให้คะแนน traffic จริง แต่ไม่มีใครใช้ output ของมัน |
| Canary release | "Slow rollout" | โมเดลใหม่ตัดสินใจแทนส่วนเล็กๆ ของ traffic ที่เพิ่มขึ้นเรื่อยๆ พร้อม rollback ที่เตรียมไว้ |
| Feedback loop | "The model trains itself" | การตัดสินใจของโมเดลเปลี่ยนข้อมูลที่ใช้เทรนเวอร์ชันถัดไป |

## อ่านเพิ่มเติม (Further Reading)

- [Sculley et al., Hidden Technical Debt in Machine Learning Systems (NeurIPS 2015)](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html): feedback loops, entanglement และต้นทุนของระบบรอบโมเดล
- [Google, Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml): กฎเชิงปฏิบัติสำหรับโมเดลแรก metric และความสอดคล้องระหว่าง training กับ serving
- [Breck et al., The ML Test Score (IEEE Big Data 2017)](https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/): 28 การทดสอบที่วัดความพร้อมของ production
- [Kohavi, Tang, and Xu, Trustworthy Online Controlled Experiments (Cambridge University Press, 2020)](https://experimentguide.com/): วิธีเขียน A/B test ที่ให้คำตอบถูกต้อง
- [Sato, Wider, and Windheuser, Continuous Delivery for Machine Learning (2019)](https://martinfowler.com/articles/cd4ml.html): data, โมเดล และ deployment pipeline ที่มีเวอร์ชัน
- [Google Cloud, MLOps: Continuous delivery and automation pipelines in machine learning](https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning): ระดับความเป็นผู้ใหญ่สามระดับของการทำ automation ทั้งการเทรนและ serving
