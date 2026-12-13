# ตัวประเมินผลลัพธ์ (Result Evaluator)

> ตัวรันให้ตัวเลขออกมา ตัวประเมินเป็นตัวตัดสินว่าตัวเลขเหล่านั้นคือการปรับปรุง การถดถอย หรือแค่สัญญาณรบกวน สร้างเส้นทางการตัดสินที่แปลงเมทริกซ์ของเมตริกให้เป็นข้อสรุปหนึ่งบรรทัด

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track A lessons 20-29
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- เปรียบเทียบการรันของตัวเลือกกับ baseline โดยใช้การวัดการปรับปรุงที่รู้ทิศทาง และ threshold ที่กำหนดตายตัว
- รัน paired t test ตั้งแต่ศูนย์บนเมตริกรายแต่ละ seed และอ่านค่า p value ที่ได้
- ทำ normalise เมตริกที่เป็น log scale เพื่อให้รายงานปลายทางนำไปรวมกับเมตริกแบบเชิงเส้นได้
- ส่ง output เป็น verdict รายสมมติฐาน เพื่อให้ orchestrator นำไปแนบกับ queue จากบทที่ห้าสิบได้
- ทำให้ทุกขั้นตอนเป็น pure เพื่อให้ input เดิมให้ verdict เดิมเสมอ

## ทำไมต้องใช้ paired test (Why a paired test)

ตัวเลขเดียวจากตัวรันไม่บอกว่าการเปลี่ยนแปลงนั้นเป็นของจริงหรือไม่ การกำหนดค่าเดิมด้วย seed ที่ต่างกันจะให้ perplexity ที่ต่างกัน การเปลี่ยนแปลงนั้นอาจเป็นแค่สัญญาณรบกวน การเปรียบเทียบที่ถูกต้องคือแบบ paired คือใช้ seed เดียวกันกับข้อมูลเดียวกัน รันหนึ่งครั้งด้วยตัวเลือกและอีกครั้งด้วย baseline แต่ละ seed ให้ผลต่างหนึ่งค่า ค่าเฉลี่ยของผลต่างเหล่านั้นคือ effect ส่วนค่าความคลาดเคลื่อนมาตรฐานของผลต่างเหล่านั้นคือระดับ noise พื้นฐาน

บทเรียนนี้เขียน test ขึ้นใหม่ตั้งแต่ศูนย์ ไม่มี `scipy.stats` คณิตศาสตร์มีขนาดเล็กพอที่จะอ่านได้ในหน้าเดียว

```text
diffs    = [a_i - b_i for i in seeds]
mean     = sum(diffs) / n
variance = sum((d - mean) ** 2 for d in diffs) / (n - 1)
t_stat   = mean / sqrt(variance / n)
df       = n - 1
p_value  = two_sided_p(t_stat, df)
```

p value แบบสองด้านใช้ regularised incomplete beta function บทเรียนมาพร้อม implementation ขนาดเล็กที่ใช้ Lentz continued fraction ทั้งหมดนี้มีประมาณหกสิบบรรทัดของคณิตศาสตร์จากไลบรารีมาตรฐาน

## การปรับปรุงที่รู้ทิศทาง (Direction aware improvement)

บางเมตริกดีขึ้นเมื่อค่าเพิ่มขึ้น (accuracy, throughput) บางเมตริกดีขึ้นเมื่อค่าลดลง (loss, perplexity, wall time) ตัวประเมินมี field `direction` ติดอยู่กับแต่ละเมตริก

```text
if direction == "higher_is_better":
    improvement = (candidate - baseline) / abs(baseline)
elif direction == "lower_is_better":
    improvement = (baseline - candidate) / abs(baseline)
```

การปรับปรุงมีเครื่องหมาย ค่าการปรับปรุงที่ติดลบบนเมตริกที่ค่าสูงกว่าคือดีกว่า หมายความว่าตัวเลือกแย่กว่า เส้นทางการตัดสินอ่านทั้งเครื่องหมายและขนาดไปพร้อมกัน

threshold คงที่ (`improvement_threshold=0.02` หรือสองเปอร์เซ็นต์) เป็นตัวตัดสินว่าการเปลี่ยนแปลงใหญ่พอให้สรุปได้หรือไม่ ถ้าต่ำกว่านั้น verdict คือ "noise" ไม่ว่า p value จะเป็นเท่าไร เพราะลูปไม่สนใจการเปลี่ยนแปลงที่ผู้ใช้วัดไม่ได้

```figure
cg-paired-verdict
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
    A[ExperimentResult candidate] --> N[normalise metrics]
    B[ExperimentResult baseline] --> N
    N --> I[direction aware improvement]
    N --> T[paired t test]
    I --> V[verdict path]
    T --> V
    V --> O[Verdict record]
    O --> Q[attach to hypothesis queue]
```

ตัวประเมินรันการคำนวณอิสระสามอย่างและนำมารวมกันในเส้นทางการตัดสิน แต่ละการคำนวณเป็นฟังก์ชัน pure ที่ไม่มี state ร่วมกัน

## การ normalise แบบ log (Log normalisation)

Perplexity เป็นฟังก์ชันเอกซ์โพเนนเชียลของ loss การลด loss 0.1 ทำให้ perplexity ลดลงมากกว่ามาก การเปรียบเทียบ perplexity ตรงๆ ระหว่างสองการกำหนดค่าทำได้ แต่การนำไปรวมกับเมตริกเชิงเส้นในรายงานเดียวต้องมีการ normalise

บทเรียนนี้ normalise เมตริกใดก็ตามที่ field `scale` เป็น `"log"` โดยใช้ natural log ก่อนคำนวณการปรับปรุง threshold จะถูกนำไปใช้ใน log space การลด perplexity จาก 32 เป็น 28 กลายเป็น `log(32) = 3.466` เทียบกับ `log(28) = 3.332` การปรับปรุงสัมพัทธ์บนเมตริกที่ค่าต่ำกว่าคือดีกว่าคือ `(3.466 - 3.332) / 3.466 = 0.039` ซึ่งผ่าน threshold สองเปอร์เซ็นต์

```text
if scale == "log":
    a = log(candidate)
    b = log(baseline)
else:
    a = candidate
    b = baseline
```

เมตริกที่มี `scale="linear"` (ค่าเริ่มต้น) ข้ามการแปลงนี้ โค้ดเส้นทางเดียวกันจัดการได้ทั้งสองกรณี

## paired test รายseed (Per seed paired test)

ตัวรันจากบทเรียนที่ห้าสิบสองให้ blob ของเมตริกสุดท้ายหนึ่งชุดต่อการรันหนึ่งครั้ง สำหรับ paired test ตัวประเมินต้องการ blob หนึ่งชุดต่อ seed สำหรับตัวเลือก และหนึ่งชุดต่อ seed สำหรับ baseline orchestrator รันการทดลองเดียวกันภายใต้สองการกำหนดค่าบนรายการ seed และส่ง list ของ record `ExperimentResult` สองชุดให้ตัวประเมิน

ตัวประเมินจับคู่ record ตาม seed (seed อยู่ใน `result.metrics["seed"]`) แล้วไล่อ่านเมตริกที่ระบุ ถ้า seed ของสอง list ไม่ตรงกัน ตัวประเมินจะ raise `PairingError` orchestrator ควรรันใหม่

## รูปร่างของ Verdict (The Verdict shape)

```text
Verdict
  hypothesis_id          : int
  metric                 : str
  direction              : "higher_is_better" | "lower_is_better"
  scale                  : "linear" | "log"
  candidate_mean         : float
  baseline_mean          : float
  improvement            : float       (signed, fraction; see direction rules)
  p_value                : float | None  (None if n < 2)
  significance_threshold : float
  improvement_threshold  : float
  verdict                : "improved" | "regressed" | "noise" | "failed"
  rationale              : str
```

เส้นทางการตัดสินคือตารางการตัดสินใจขนาดเล็ก:

```text
1. If any candidate result has terminal != "ok": verdict = "failed"
2. else if |improvement| < improvement_threshold:  verdict = "noise"
3. else if p_value is None or p_value > significance: verdict = "noise"
4. else if improvement > 0:                          verdict = "improved"
5. else:                                             verdict = "regressed"
```

Rationale คือประโยคหนึ่งบรรทัดที่มนุษย์อ่านได้ ซึ่ง orchestrator นำไปบันทึกคู่กับ id ของสมมติฐานได้

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` นิยาม `MetricSpec`, `Verdict`, `Evaluator`, ฟังก์ชันช่วยคำนวณ t statistic และ incomplete beta รวมถึงตัวอย่างที่กำหนดผลลัพธ์ได้แน่นอน การทดสอบ t ถูกเขียนด้วยคณิตศาสตร์จากไลบรารีมาตรฐานล้วน ส่วน numpy ใช้เพียงอ่าน list ของเมตริกและคำนวณค่าเฉลี่ยกับความแปรปรวน

`code/tests/test_evaluator.py` ครอบคลุมเส้นทางการปรับปรุง เส้นทางการถดถอย เส้นทาง noise (การปรับปรุงเล็กน้อย) เส้นทาง noise (n ต่ำ) เส้นทาง terminal ที่ล้มเหลว เส้นทาง normalise แบบ log การทดสอบ t เทียบกับค่าอ้างอิงที่รู้อยู่แล้ว และข้อผิดพลาดของการจับคู่

## บทเรียนนี้เข้าอยู่ตรงไหน (Where this slots in)

บทที่ห้าสิบสร้าง queue ของสมมติฐาน บทที่ห้าสิบเอ็ดกรองสิ่งที่งานวิจัยตัดสินไปแล้วออก บทที่ห้าสิบสองรันการทดลองภายใต้การกำหนดค่าตัวเลือกและ baseline ข้ามหลาย seed บทที่ห้าสิบสามอ่านผลการรันเหล่านั้นและเขียน verdict orchestrator เชื่อมทั้งสี่บทเข้าด้วยกัน:

```text
for hypothesis in queue:
    literature = retrieval.search(hypothesis.text)
    if literature_settles(hypothesis, literature):
        attach(hypothesis, verdict="settled")
        continue
    candidates = runner.run_all(specs_for(hypothesis))
    baselines  = runner.run_all(baseline_specs_for(hypothesis))
    metric_spec = MetricSpec("perplexity", direction=LOWER, scale=LOG)
    verdict = evaluator.evaluate(hypothesis.id, metric_spec, candidates, baselines)
    attach(hypothesis, verdict)
```

orchestrator นั้นไม่ได้อยู่ในบทเรียนนี้ สี่บทเรียนประกอบรวมกันเป็นมันได้โดยไม่ต้องมีกาวเพิ่มเติม นอกจาก dataclass ที่แต่ละบทนิยามไว้
