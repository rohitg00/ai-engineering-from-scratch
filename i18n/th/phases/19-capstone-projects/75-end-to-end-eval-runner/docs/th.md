# ตัวรัน Eval แบบ End-to-End (End-to-End Eval Runner)

> ห้าบทเรียนของงานท่อ และหนึ่งบทเรียนสำหรับประกอบทุกอย่างเข้าด้วยกัน ตัวรันจะอ่าน task spec จากบทเรียนที่ 70 เรียกโมเดลผ่าน adapter ให้คะแนนด้วยบทเรียนที่ 71 และ 72 แนบรายงาน calibration จากบทเรียนที่ 73 และแสดง leaderboard จากบทเรียนที่ 74 Demo จะจบการทำงานของตัวเองเมื่อเสร็จ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 Track B foundations, lessons 70 through 74
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning objectives)

- กำหนด interface `ModelAdapter` ที่โมเดลใดก็ได้ (mock, local, API) สามารถทำตามได้ด้วยชุด method ที่เล็กมาก
- รัน eval บนไฟล์ fixture JSONL โดยประมวลผล task แบบขนานผ่าน worker pool
- รวมชั้น metric (exact_match, F1, BLEU-4, ROUGE-L, code_exec) เข้ากับชั้น calibration ในการทำงานรอบเดียว
- ส่งออก `EvalRun` รายโมเดล และป้อนเข้า leaderboard aggregator ทันที
- ส่งออกทั้งรายงาน JSON และตาราง markdown โดยจบการทำงานด้วยรหัสออก zero เมื่อรันสำเร็จ และ non-zero เมื่อการตรวจสอบหรือการทำงานล้มเหลว

```figure
eval-grid
```

## ท่อการทำงาน (The pipeline)

```mermaid
flowchart TD
    A[tasks.jsonl from lesson 70] --> B[validate]
    B --> C[render prompts]
    C --> D[model adapter generate]
    D --> E[post_process]
    E --> F{metric_name}
    F -->|exact_match/f1/bleu_4/rouge_l/accuracy| G[score from lesson 71]
    F -->|code_exec| H[run_candidate from lesson 72]
    G --> R[EvalRun record]
    H --> R
    D --> S[confidence and per-token nll]
    S --> T[CalibrationReport from lesson 73]
    R --> U[aggregate from lesson 74]
    T --> V[per-model calibration block]
    U --> W[leaderboard JSON + markdown]
    V --> W
```

ตัวรันคือจุดเชื่อมรวม บทเรียนที่ 70 ถึง 74 แต่ละบทเป็นเจ้าของโมดูลหนึ่งตัวที่ตัวรันนำมาประกอบ ตัวรันไม่ทำซ้ำตรรกะใดจากโมดูลเหล่านั้น แต่จะ import มาใช้

## Interface ของ adapter (The adapter interface)

Adapter คือตัวเชื่อมระหว่างตัวรันกับโมเดลใดก็ได้ ออกแบบให้ interface เล็กโดยตั้งใจ

```python
class ModelAdapter:
    model_id: str

    def generate(self, prompt: str, task: TaskSpec) -> Generation: ...
```

`Generation` เป็น dataclass ที่มี:

- `text`: output แบบอิสระของโมเดล
- `confidence`: float ในช่วง `[0, 1]` แทนความน่าจะเป็นที่โมเดลรายงานเองสำหรับคำตอบ
- `token_nll`: ผลรวมของ negative log-likelihood ของ token ที่ถูกสร้าง (ไม่บังคับ)
- `token_count`: จำนวน token ที่ถูกสร้าง (ไม่บังคับ)

Mock adapter ในตัวรันมีสามรูปแบบ: `RuleBasedAdapter` (deterministic ใกล้สมบูรณ์แบบ), `NoisyAdapter` (มั่นใจเกินจริง มักตอบผิด) และ `BiasedAdapter` (ทำได้ดีในหมวดหนึ่งแต่แย่มากในอีกหมวด) Demo จะรันทั้งสามรูปแบบบน fixture ของบทเรียนที่ 70

## การประมวลผลแบบขนาน (Parallel execution)

ตัวรันใช้ `concurrent.futures.ThreadPoolExecutor` เพื่อรัน task แบบขนานต่อโมเดล จำนวน worker เริ่มต้นคือค่าที่น้อยกว่าระหว่างแปดกับจำนวน task Thread เพียงพอแล้ว เพราะคอขวดของการเรียกโมเดลจริงคือ network I/O เส้นทาง code-exec จะสร้าง subprocess ของตัวเองภายใน task และ executor ทำหน้าที่แค่จัดคิวการรอ

สำหรับการทดสอบแบบ deterministic ตัวรันเปิดเผย `run_eval(adapters, tasks, parallel=False)` เพื่อให้การทดสอบกำหนดลำดับการทำงานได้

## ลูปการให้คะแนนรอบเดียว (The single-pass scoring loop)

สำหรับแต่ละ task:

1. เรนเดอร์ prompt (คำนำแบบ few-shot พร้อมเนื้อหา prompt)
2. เรียก adapter และจับเวลาการเรียก
3. ประมวลผล generation ภายหลังตามกฎของ task
4. ส่งเข้าชั้น metric
5. สร้างระเบียน `EvalRun` ที่มีคะแนนและ metadata ของ metric
6. เพิ่มคู่ `(confidence, correct)` เข้า calibration buffer

สัญญาณ `correct` คือ `score >= 1.0` สำหรับ metric แบบ exact_match (`exact_match`, `accuracy`, `code_exec`) และ `score >= 0.5` สำหรับ metric แบบให้คะแนนเป็นระดับ ค่า threshold อยู่ใน `_correct_from_score` และตัวรันไม่เปิดให้ override จากภายนอก

## การรวมผล (Aggregation)

เมื่อทุก task มีผลลัพธ์แล้ว ตัวรันจะเรียก `aggregate` และ `pairwise_diffs` จากบทเรียนที่ 74 และ `CalibrationReport.from_predictions` จากบทเรียนที่ 73 ผลลัพธ์คือ JSON envelope เดียว:

```json
{
  "leaderboard": [...],
  "pairwise": [...],
  "calibration": {
    "model_id_a": {"ece": 0.04, "brier": 0.10, "populated_bins": 8, ...},
    ...
  },
  "summary": {
    "tasks": 10,
    "models": 3,
    "wall_seconds": 1.2
  }
}
```

ตัวรันยังเขียนตาราง markdown ออกทาง stdout เพื่อให้ผู้ใช้วางผลลัพธ์ลงใน PR review ได้

## Demo ที่จบการทำงานเอง (Self-terminating demo)

Demo รันสาม mock adapter บนสิบ task ของ fixture จากบทเรียนที่ 70 เวลารวมควรต่ำกว่าสิบวินาที รหัสออกเป็นศูนย์เมื่อรันสำเร็จ

เกณฑ์การรันสำเร็จมีดังนี้:

- ทุก task ผ่านการตรวจสอบภายใต้บทเรียนที่ 70
- ทุก task ได้รับคะแนนภายใต้บทเรียนที่ 71 และ 72
- รายงาน calibration ถูกรวมภายใต้บทเรียนที่ 73 โดยไม่มีข้อผิดพลาด
- Leaderboard จัดอันดับ rule-based adapter ให้สูงกว่า random adapter อย่างเคร่งครัด

หากข้อใดข้อหนึ่งไม่เป็นไปตามนี้ ตัวรันจะออกด้วย non-zero พร้อมข้อผิดพลาดที่มีโครงสร้างใน JSON envelope

## บทเรียนนี้ไม่ทำอะไร (What this lesson does not do)

บทเรียนนี้ไม่เรียกโมเดลจริง ไม่ implement flow ของ API key หรือการจัดการ rate limit ไม่ implement streaming หรือการ generate แบบบางส่วน adapter คืน generation หนึ่งชุดต่อการเรียกหนึ่งครั้ง ไม่มีการ retry หรือ caching เรื่องเหล่านี้อยู่ในชั้น adapter ตัวรันไม่ขึ้นกับ metric และไม่ขึ้นกับ provider

## วิธีอ่านโค้ด (How to read the code)

`main.py` คือจุดเชื่อมรวม มันจะ import จากโมดูลของบทเรียนอีกห้าบทผ่าน helper เล็กๆ `_load_sibling` ที่ resolve โมดูลด้วย relative path Dataclass `Generation`, `EvalReport` และ `ModelAdapter` ถูกกำหนดไว้ในไฟล์นี้เอง mock adapter อยู่ที่ท้ายไฟล์

อ่าน `main.py` จากบนลงล่าง ข้าม import ไปก่อน จากนั้นดู `run_eval` แล้ว `_score_one` และตามด้วย adapter Demo ที่ท้ายไฟล์คือจุดเริ่มต้นการทำงาน

การทดสอบใน `code/tests/test_runner.py` ตรวจสอบ adapter interface, ลูปการทำงานรอบเดียว, ความเท่าเทียมกันระหว่างการรันแบบขนานกับแบบลำดับ, calibration buffer และโครงสร้างของ JSON envelope

## ไปต่อจากนี้ (Going further)

ตัวรันนี้คือพื้นฐานขั้นต่ำ ระบบ eval ระดับ production จะเพิ่ม: results cache ที่ใช้ `(task_id, model_id, model_version)` เป็น key, cost ledger ที่ติดตามค่าใช้จ่ายเป็นดอลลาร์และ token ต่อการรัน, ชั้น retry ที่หน่วงเวลาเมื่อโดน rate limit, sampling policy สำหรับ task แบบ pass-at-k และรูปแบบ output แบบ streaming สำหรับชุดทดสอบขนาดใหญ่ แต่ละอย่างเป็นหนึ่งความรับผิดชอบที่ครอบตัวรันโดยไม่เปลี่ยนชั้น metric หรือชั้น aggregation การแยกส่วนแบบนี้คือเป้าหมายของ contract

เมื่อ mock ทำงานได้แล้ว ให้เพิ่ม adapter สำหรับ provider จริง เลือกตัวที่มี free tier เขียน glue ประมาณสามสิบบรรทัด แล้วดู leaderboard ทำงาน จากนั้นเพิ่ม provider ตัวที่สอง แล้วปล่อยให้ harness ทำงานส่วนที่เหลือ
