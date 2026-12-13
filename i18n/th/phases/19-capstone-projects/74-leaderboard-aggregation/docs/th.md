> การให้คะแนนรายงานต่อ task ทำได้ง่าย แต่การจัดอันดับโมเดลรายตัวจากหลาย task ที่ต่างชนิดกันยากกว่า การตรวจ statistical significance บน leaderboard ที่มีการทำนายหนึ่งพันครั้งคือส่วนที่คนมักข้ามไป บทเรียนนี้จะไม่ข้ามส่วนนั้น

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track B foundations, lessons 70, 71, 73
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning objectives)

- รวมคะแนนรายงานต่อ task ของหลายโมเดลและหลาย task ให้เป็นแถวต่อโมเดลที่เป็นระเบียบ
- ทำ normalisation ให้คะแนนที่มีรูปแบบต่างกันเพื่อไม่ให้ pass rate และค่า BLEU มีอิทธิพลต่อค่ารวมมากเกินไป
- จัดอันดับโมเดลตามค่าเฉลี่ยและ win-rate และอธิบายว่าแต่ละแบบเหมาะกับการสรุปผลแบบใด
- คำนวณช่วงความเชื่อมั่นแบบ bootstrap ของค่าเฉลี่ยต่อโมเดล และของผลต่างแบบคู่
- ส่ง leaderboard ออกเป็นรายงาน JSON และตาราง markdown ที่ runner ในบทเรียนที่ 75 วางลงใน CI comment ได้

```figure
ci-leaderboard-ci
```

## รูปแบบของ input (The shape of input)

aggregator รับ input เป็นลิสต์ของ `EvalRun` records:

```python
@dataclass
class EvalRun:
    model_id: str
    task_id: str
    metric_name: str
    score: float          # in [0, 1]
    category: str
```

runner ในบทเรียนที่ 75 จะสร้าง record หนึ่งรายการต่อคู่ `(model, task)` aggregator ไม่สนใจว่าคะแนนถูกสร้างขึ้นมาอย่างไร แต่คาดว่าการ normalise เกิดขึ้นแล้ว คือทุกคะแนนอยู่ใน `[0, 1]`

## output (The output)

มี output เป็นตารางสามตาราง:

```mermaid
flowchart LR
    A[list of EvalRun] --> B[per-task pivot model x task]
    B --> C[per-model mean]
    B --> D[per-model win rate]
    C --> E[bootstrap CI on mean]
    D --> F[pairwise CI on diff]
    E --> G[leaderboard rows]
    F --> G
    G --> H[JSON + markdown table]
```

แถวของ leaderboard ประกอบด้วย `model_id`, `mean_score`, `mean_ci_lo`, `mean_ci_hi`, `win_rate`, `tasks_completed` และ map `categories` ที่เป็นตัวเลือกเพิ่มเติมสำหรับค่าเฉลี่ยรายหมวดหมู่

## การปรับค่าให้เป็นมาตรฐาน (Normalisation)

ถ้า task หนึ่งให้คะแนนอยู่ใน `[0, 1]` และอีก task หนึ่งให้คะแนนอยู่ใน `[0, 100]` task ที่สองจะครอบงำค่าเฉลี่ยโดยที่คุณไม่รู้ตัว aggregator จึงตรวจว่าคะแนน input ทุกค่าอยู่ใน `[0, 1]` และจะปฏิเสธการรันถ้าไม่เป็นเช่นนั้น วิธีแก้อยู่ที่ต้นทาง metric ควรคืนค่าเป็นเศษส่วนอยู่แล้ว บทเรียนที่ 71 ถึง 73 บังคับใช้สัญญานี้

## ค่าเฉลี่ยและ win-rate (Mean and win-rate)

การจัดอันดับสองแบบนี้มีเป้าหมายต่างกัน

ค่าเฉลี่ยคือค่าเฉลี่ยของคะแนนรายงานต่อ task ของโมเดลหนึ่งตัว เป็นตัวเลขหลักที่ leaderboard มักรายงาน ค่านี้ไวต่อ outlier และความไม่สมดุลของ task

win-rate นับว่าโมเดลเอาชนะโมเดลอื่นทั้งหมดในแต่ละ task บ่อยแค่ไหน ในแต่ละ task โมเดลที่ได้คะแนนสูงที่สุดชนะ (ถ้าเสมอกัน ทุกโมเดลที่เสมอกันจะได้ชัยชนะเต็มหนึ่งครั้ง) win-rate เท่ากับจำนวนครั้งที่ชนะหารด้วยจำนวน task ที่โมเดลนั้นมีคะแนน ค่านี้ไวต่อ outlier และความต่างของสเกลน้อยกว่า แต่สูญเสียข้อมูลไปบางส่วน

```python
def win_rate(model_id, runs_by_task, all_models):
    wins, total = 0, 0
    for task_id, runs in runs_by_task.items():
        scores = {r.model_id: r.score for r in runs if r.model_id in all_models}
        if model_id not in scores:
            continue
        total += 1
        best = max(scores.values())
        if scores[model_id] >= best:
            wins += 1
    return wins / total if total else 0.0
```

harness รายงานทั้งสองแบบ runner ในบทเรียนที่ 75 จัดอันดับตามค่าเฉลี่ยเป็นค่าเริ่มต้น คอลัมน์ win-rate ในรูปแบบ markdown มีอยู่ให้ใช้งานในกรณีที่ผู้ใช้ต้องการแบบนั้น

## ช่วงความเชื่อมั่นแบบ bootstrap (Bootstrap confidence intervals)

ค่าเฉลี่ยรายโมเดลมาพร้อมช่วงความเชื่อมั่นที่ประมาณด้วย bootstrap resampling ของ task เราสุ่ม task id แบบใส่คืน คำนวณค่าเฉลี่ยของชุดที่สุ่มได้ ทำซ้ำ `B` ครั้ง แล้วเอาช่วง percentile ที่ระดับ `alpha`

```mermaid
flowchart TD
    A[per-task scores for model M] --> B[loop B times]
    B --> C[sample N tasks with replacement]
    C --> D[mean of sampled scores]
    D --> E[record bootstrap mean]
    E --> B
    E --> F[sort B means]
    F --> G[take alpha/2 and 1 - alpha/2 percentiles]
    G --> H[CI lo, CI hi]
```

สำหรับการเปรียบเทียบแบบคู่ เรา bootstrap ผลต่างของคะแนนรายต่อ task `score_A - score_B` จากนั้นเอาช่วง percentile มารายงาน ผู้ใช้ดูว่าช่วงนั้นครอบคลุมศูนย์หรือไม่ ถ้าไม่ครอบคลุม ผลต่างมีนัยสำคัญที่ระดับ alpha ถ้าครอบคลุม leaderboard จะถือว่าโมเดลทั้งสองเสมอกัน

ฟังก์ชันช่วยระดับต่ำ (`bootstrap_mean_ci`, `bootstrap_pairwise_diff`) ใช้ `B=1000` เป็นค่าเริ่มต้น ส่วน aggregator สาธารณะ (`aggregate`, `pairwise_diffs`) ใช้ `b=500` เป็นค่าเริ่มต้น เพื่อให้ demo และ test รันเร็ว ค่า alpha เริ่มต้นคือ 0.05 บทเรียนนี้ใช้ bootstrap ด้วย numpy ล้วน ไม่ใช้ scipy

## หมวดหมู่ (Categories)

ถ้าตั้งค่า `EvalRun.category` aggregator จะรายงานค่าเฉลี่ยรายหมวดหมู่ด้วย นี่คือคอลัมน์ที่ leaderboard ทั่วไปมีและระบุว่า `math`, `reasoning`, `code`, `safety` มันช่วยให้ runner เห็นว่าโมเดลเก่งโดยรวมแต่อ่อนด้านโค้ดหรือไม่ ซึ่งเป็นข้อมูลที่ค่าเฉลี่ยหลักซ่อนไว้

## การแสดงผลเป็น markdown (Markdown rendering)

leaderboard ถูกแสดงผลเป็นตาราง markdown:

```text
| Rank | Model | Mean | 95% CI | Win rate | Tasks |
|------|-------|------|--------|----------|-------|
| 1    | gpt   | 0.78 | 0.74-0.82 | 0.62 | 50 |
| 2    | claude| 0.75 | 0.71-0.79 | 0.34 | 50 |
| 3    | random| 0.10 | 0.07-0.13 | 0.04 | 50 |
```

ตารางเรียงตามค่าเฉลี่ยของคะแนน CI แสดงทศนิยมสองตำแหน่ง model id ที่ยาวจะถูกตัดให้เหลือยี่สิบตัวอักษร

## สิ่งที่บทเรียนนี้ไม่ได้ทำ (What this lesson does not do)

บทเรียนนี้ไม่ได้รันโมเดล ไม่ได้เรียก metric layer ไม่ได้เขียน adaptive ECE หรือ calibration variant อื่น ซึ่งอยู่ในบทเรียนที่ 73 และไม่ได้ทำ task weighting ทุก task นับเท่ากันในที่นี้ leaderboard ใน production มักถ่วงน้ำหนัก task เราเปิดจุดเชื่อมไว้ผ่านฟิลด์ `weight` แต่ aggregator จะไม่ใช้ค่านี้ ถ้าต้องการ weighting ให้เพิ่มในบทเรียนต่อไป

## วิธีอ่านโค้ด (How to read the code)

`main.py` นิยาม `EvalRun`, `LeaderboardRow`, `aggregate`, `bootstrap_mean_ci`, `bootstrap_pairwise_diff` และ `render_markdown` demo สร้าง suite สังเคราะห์ที่มีสามโมเดลและสิบสอง task แล้ว aggregate และพิมพ์ leaderboard พร้อมตารางผลต่างแบบคู่ test ใน `code/tests/test_leaderboard.py` ยืนยันพฤติกรรมของ bootstrap การแสดงผล markdown กรณีขอบของ win-rate และพฤติกรรมเมื่อ input ว่าง

อ่าน `main.py` จากบนลงล่าง เริ่มจากรูปแบบข้อมูล (EvalRun, LeaderboardRow) ต่อด้วย aggregator แล้ว bootstrap และสุดท้ายคือการแสดงผล แต่ละฟังก์ชันมีสัญญาที่ชัดเจนของตัวเอง

## ไปต่อ (Going further)

ช่วงความเชื่อมั่นรายโมเดลเป็นแบบ unpaired แต่การเปรียบเทียบโมเดลควรเป็นแบบ paired ถ้าโมเดล A และ B รันชุด task เดียวกันหนึ่งร้อย task การทดสอบที่เหมาะสมคือ paired bootstrap บนผลต่างรายต่อ task ซึ่ง `bootstrap_pairwise_diff` implement ไว้แล้ว นอกจากนั้น คุณควรใช้ hierarchical bootstrap ที่คำนึงถึงกลุ่ม task เพราะโจทย์คณิตศาสตร์ไม่เป็นอิสระต่อกัน รูปแบบความผิดพลาดทางคณิตศาสตร์แบบเดียวกันอาจกระทบสิบข้อ ซึ่งเป็นงานของบทเรียนต่อไป เป้าหมายของบทเรียนนี้คือทำพื้นฐานให้ถูกต้อง เพื่อให้ eval รายงานตัวเลขที่คุณปกป้องได้
