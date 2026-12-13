# เครื่องสร้างสมมติฐาน (Hypothesis Generator)

> เอเจนต์วิจัยที่ถามคำถามเดิมซ้ำสองครั้งคือการเผา token เปล่า ๆ จุดสำคัญคือการบังคับให้ร่างแต่ละฉบับไปจบลงในที่ใหม่

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 19 Track A lessons 20-29
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- ขับ sampler จาก seed prompt และแปลง output ให้เป็นเรกคอร์ดสมมติฐานที่มี type
- ไล่เพิ่ม temperature ของ sampler ในแต่ละรอบ เพื่อให้ร่างถัดไปเบี่ยงห่างจากร่างก่อนหน้ามากขึ้น
- กรองตัวที่ซ้ำกันเกือบทั้งหมดออกด้วยโมเดล embedding ขนาดเล็กและ threshold ของ cosine distance
- จัดอันดับตัวที่รอดด้วยฟังก์ชันคะแนนที่รวม novelty, specificity และ testability เข้าด้วยกัน
- ทำให้ทุกขั้นตอนเป็น deterministic เพื่อให้ seed เดิมได้ queue เดิมเสมอ

## ทำไมต้องสร้างก่อนแล้วค่อยกรอง (Why generate, then filter)

planner ที่ถามโมเดลหนึ่งครั้งจะได้สมมติฐานหนึ่งข้อ ซึ่งใช้ได้สำหรับตัวอย่างประกอบ แต่สำหรับ research loop นี่เป็นรูปแบบที่ผิด loop ต้องการ queue ที่จัดอันดับแล้วและมีความลึกพอ เพื่อให้เมื่อสมมติฐานแรกใช้ไม่ได้ runner มีตัวถัดไปพร้อมใช้โดยไม่ต้องเสียเวลาทำ sampling รอบเต็มอีกครั้ง

สองแนวคิดรวมกันเป็น queue นี้ แนวคิดแรกคือการไล่ temperature: ทุกรอบที่ผ่าน sampler จะเพิ่ม temperature ขึ้นอีกขั้น ทำให้ร่างหลัง ๆ ถูกกระตุ้นให้ออกนอกเส้นทางมากขึ้น แนวคิดที่สองคือการกรอง novelty: หลังจากได้ร่างแต่ละฉบับ generator จะวัดระยะ embedding ระหว่างร่างนั้นกับ survivor ก่อนหน้าทุกตัว และปฏิเสธทุกตัวที่อยู่ภายในคลัสเตอร์เดิม

บทเรียนนี้มาพร้อมกับ mock language model ที่คืนลำดับ token ที่เขียนไว้ล่วงหน้าสำหรับ prompt ที่กำหนดไว้ตายตัว mock นี้เพียงพอสำหรับทดสอบเส้นทางทั้งหมด คือ seed prompt เข้า, ใช้การไล่ temperature, parse ผู้สมัคร, รัน novelty filter และได้ queue ที่จัดอันดับแล้วออกมา

## รูปร่างของ Hypothesis (The Hypothesis shape)

```text
Hypothesis
  id             : int           (monotonic within a run)
  text           : str           (the claim)
  variables      : list[str]     (what changes between conditions)
  metric         : str           (what the runner will measure)
  baseline_ref   : str | None    (which paper or run the comparison cites)
  draft_pass     : int           (which sampler pass produced this)
  temperature    : float         (the sampler setting at draft time)
  novelty_score  : float         (distance from prior survivors, 0..1)
  rank_score     : float         (weighted sum used for ordering)
```

`variables` และ `metric` ไม่ใช่ข้อความอิสระ parser ดึงค่าเหล่านี้จาก response ที่มี tag runner ในบทเรียนที่ห้าสิบสองอ่านฟิลด์เหล่านี้โดยตรงตอนสร้าง experiment config

`baseline_ref` เป็นตัวเลือกแต่แนะนำให้ใส่ evaluator ในบทเรียนที่ห้าสิบสามต้องใช้ baseline ในการเปรียบเทียบ ถ้าสมมติฐานไม่ระบุ baseline evaluator จะใช้ผลของรันก่อนหน้าบน metric เดียวกันแทน

```figure
cg-novelty-ramp
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
    A[seed prompt] --> B[temperature ramp]
    B --> C[mock language model draft]
    C --> D[parse tagged response]
    D --> E{novelty filter}
    E -- duplicate --> F[discard]
    E -- novel --> G[append to survivors]
    G --> H{pass budget hit}
    H -- no --> B
    H -- yes --> I[rank survivors]
    I --> J[hypothesis queue]
```

loop นี้ตรงไปตรงมา ส่วนที่น่าสนใจคือแต่ละกล่องมีสัญญาที่เข้มงวด

## การไล่ temperature (Temperature ramp)

เริ่มที่ `t_min` จบที่ `t_max` ก้าวทีละ `(t_max - t_min) / (n_passes - 1)` ในแต่ละรอบจะเรียก sampler ที่ temperature ปัจจุบัน และได้ค่าที่กระจายเท่า ๆ กันจำนวน `n_passes` ค่า ตั้งแต่ `GeneratorConfig.schedule()` mock model ตอบสนองต่อ temperature ด้วยการสลับไปมาระหว่าง response ที่เขียนไว้ล่วงหน้าชุดเล็ก ๆ โดยใช้ `(prompt, temp_bucket)` เป็นคีย์ การแบ่ง bucket ใช้ open interval เพื่อให้การเปลี่ยน temperature เพียงเล็กน้อยก็เลือก bucket อื่นและได้ร่างที่ต่างออกไป ในระบบจริง sampler จะเป็นโมเดลจริงที่ส่ง `temperature=t` เข้าไป

ตารางเวลาเริ่มต้นคือหกรอบ จาก `0.2` ถึง `1.2` หกรอบเพียงพอที่จะเติม queue โดยไม่ต้องเสียเวลากับตัวอย่างที่ novelty filter จะปฏิเสธอยู่แล้ว ต่ำกว่า `0.2` โมเดลจะพูดทวน seed กลับมา สูงกว่า `1.2` response มักหลุดจากหัวข้อและไม่ผ่าน parser

## ตัวกรอง Novelty (Novelty filter)

หลังจาก parse ร่างแต่ละฉบับแล้ว generator จะ embed ข้อความและเปรียบเทียบกับ hypothesis ที่รับไว้ทุกตัว embedding เป็น hashed bag of word token ขนาดเล็ก normalise ให้มีความยาวหนึ่งหน่วย cosine distance ระหว่างเวกเตอร์หนึ่งหน่วยสองตัวคือ `1 - dot(a, b)` ร่างจะผ่านได้ก็ต่อเมื่อ minimum distance ไปยัง survivor ก่อนหน้าตัวใดตัวหนึ่งมากกว่า `novelty_threshold` ค่าเริ่มต้นคือ `0.25`

hashed embedding นี้ไม่ได้หวือหวาอะไร มันเป็น deterministic ไม่มี dependency และเพียงพอที่จะจับกรณีที่เห็นชัดได้ คือสองร่างที่มีคำนามเหมือนกันเกือบทั้งหมด ระบบ production สามารถเปลี่ยนไปใช้ sentence model ขนาดเล็กได้ โดย interface ยังคงเดิม

## คะแนนจัดอันดับ (Rank score)

```text
rank_score = w_novelty * novelty_score
           + w_specificity * specificity_score
           + w_testability * testability_score
```

มี sub-score สามตัว `novelty_score` คือ minimum embedding distance จาก survivor ก่อนหน้า `specificity_score` คือจำนวนตัวแปรที่เป็นรูปธรรมใน hypothesis หารด้วยจำนวนเป้าหมาย `testability_score` คือ 1 ถ้า hypothesis ระบุทั้ง metric และ baseline, 0.5 ถ้ามีแค่ metric และ 0 ถ้าไม่มีทั้งสองอย่าง

น้ำหนักเริ่มต้นคือ `0.4`, `0.3`, `0.3` น้ำหนักเหล่านี้อยู่ใน generator config เพื่อให้บทเรียนถัดไปปรับได้โดยไม่ต้อง fork โค้ด

## แบบจำลองภาษาจำลอง (Mock language model)

```python
class MockLLM:
    def sample(self, prompt: str, temperature: float, seed: int) -> str:
        ...
```

sampler เป็น deterministic เมื่อกำหนด triple `(prompt, temperature, seed)` mock เก็บตาราง response ที่เขียนไว้ล่วงหน้า โดยใช้ `(prompt_signature, temperature_bucket)` เป็นคีย์ ถ้าตารางไม่มี entry สำหรับคีย์ใด sampler จะคืน fallback ที่ไม่ผ่าน parser เส้นทาง fallback นี้ถูกทดสอบด้วยหนึ่งใน test

seed จะถูกผสมเข้าไปใน response เพื่อให้คู่ `(prompt, temperature)` เดิมที่มี seed ต่างกันได้ร่างที่ต่างกัน ใน test เราตรึง seed เพื่อให้ผลทำซ้ำได้ ส่วนระบบจริง seed จะมาจาก system clock หรือ counter

## คิวเอาต์พุต (Output queue)

output คือรายการเรกคอร์ด `Hypothesis` ที่เรียงตาม `rank_score` จากมากไปน้อย runner ในบทเรียนที่ห้าสิบสองจะดึงตัวหัวของ queue ออก รันการทดลอง แล้ว evaluator ในบทเรียนที่ห้าสิบสามจะเขียน verdict กลับมา ถ้า verdict ระบุว่าสมมติฐานผิด runner จะดึงตัวถัดไป

queue มีจำกัด เมื่อว่างแล้ว orchestrator สามารถขยาย seed prompt แล้วรัน generator ใหม่ หรือหยุดและรายงานว่างบประมาณหมด

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` กำหนด `Hypothesis`, `MockLLM`, `HypothesisGenerator` และ demo ที่ deterministic generator เปิดเมธอด `run(seed_prompt)` เพียงตัวเดียวที่คืน queue ที่เรียงแล้ว จำนวนรอบอ่านจาก `GeneratorConfig.n_passes` แทนที่จะรับเป็น argument embedding คือ hashed bag of token novelty filter เป็นฟังก์ชันเดียว rank score ก็เป็นฟังก์ชันเดียว ไม่มีส่วนใดพึ่งพา `numpy` การคำนวณ embedding ใช้ stdlib ล้วน ทำให้บทเรียนพกพาไปใช้ได้

`code/tests/test_generator.py` ครอบคลุมเส้นทางตรง เส้นทางการปฏิเสธตัวซ้ำ เส้นทาง parser ล้มเหลว ขอบเขตของการไล่ temperature และลำดับการจัดอันดับ

## บทเรียนนี้อยู่ตรงไหน (Where this slots in)

บทเรียนที่ห้าสิบสร้าง queue บทเรียนที่ห้าสิบเอ็ดหยิบตัวหัวของ queue มารันการค้นหาวรรณกรรมเพื่อยืนยันหรือหักล้าง บทเรียนที่ห้าสิบสองหยิบตัวหัวเดียวกันมารันการทดลองจริง บทเรียนที่ห้าสิบสามอ่าน output ของทั้งสองและเขียน verdict สี่บทเรียนนี้ประกอบกันเป็น research loop ที่ไม่มีมนุษย์อยู่ในลูป แต่มนุษย์สามารถเข้ามาแทรกได้ที่ขอบเขตใดก็ได้
