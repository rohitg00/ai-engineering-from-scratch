# การ Harness สำหรับประเมินโมเดลภาษา (Language Model Evaluation Harness)

> Harness สำหรับประเมินโมเดลภาษาคือโค้ดที่รันโมเดลกับชุดงานที่กำหนดไว้ตายตัว และรายงานคะแนนที่เปรียบเทียบกันได้ ประกอบด้วยนิยามงาน metric ตัวรัน และ leaderboard รวมอยู่ในรูปแบบสั้น ๆ ที่สลับส่วนประกอบได้ ในบทเรียนนี้คุณจะสร้าง LM evaluation harness ขนาดเล็กตั้งแต่ศูนย์ ซึ่งมีรูปร่างเดียวกับ lm-evaluation-harness ของ EleutherAI โมเดลที่ทำคะแนนดีในงานที่คุณนิยามเองไม่ได้ ก็คือโมเดลที่ทำคะแนนดีโดยบังเอิญ

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 19 lessons 42 to 45
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- นิยามงานเป็นไฟล์ JSONL โดยแต่ละตัวอย่างมี `prompt`, `targets`, `metric` และ `extras` แบบไม่บังคับ
- เขียน metric ห้าแบบ ได้แก่ exact match, rouge-l F1, executable check, multiple choice และ substring contains
- สร้างตัวรันที่แบ่ง batch ตัวอย่างตามงาน และส่งต่อไปยัง model adapter ที่สลับได้
- ส่งออก leaderboard เป็น JSON ที่มีคะแนนรายงาน latency และค่าเฉลี่ยรวมที่ทำซ้ำได้

## ปัญหา (The Problem)

โมเดลภาษาใหม่ ๆ ออกมาทุกสัปดาห์ การตลาดบอกว่าโมเดลทำได้ดี คำถามที่ตรงไปตรงมาคือ ดีในเรื่องอะไร คำตอบที่ตรงไปตรงมาคือ leaderboard ที่คุณเขียนขึ้นเอง เพราะ leaderboard ของผู้ขายคือตัวที่พวกเขาปรับจูนให้ชนะ

ถ้าไม่มี harness ในรีโพของคุณ คุณจะเปรียบเทียบสองโมเดลด้วยความรู้สึก แต่ถ้ามี harness คุณจะเปรียบเทียบด้วยคะแนนบนชุดงานคงที่ ด้วย metric คงที่ และผลลัพธ์เป็น JSON ที่ diff ได้ Harness คือสัญญาระหว่างการรันของเมื่อวานกับการรันของวันนี้ ถ้าไม่มีมัน การถดถอยก็จะหลุดไปถึงผู้ใช้

กับดักคือการปรับ harness ให้เข้ากับโมเดลเดียวมากเกินไป วิธีแก้คือเก็บทุกการตัดสินใจที่เฉพาะกับโมเดลไว้นอก harness: harness ต้องเล็กพอให้อ่านจบได้ในสิบห้านาที งานต้องเล็กพอให้ใส่ในรีโพได้ metric ต้องเขียนขึ้นตั้งแต่ศูนย์เพื่อให้เพื่อนร่วมทีมตรวจสอบได้ และ adapter คือที่เดียวที่มีโค้ดเฉพาะโมเดล เปลี่ยน adapter แล้ว leaderboard ต้องขยับ เปลี่ยนงานแล้ว leaderboard ต้องขยับ นอกจากนั้นไม่ควรมีอะไรขยับ

## แนวคิด (The Concept)

```mermaid
flowchart TD
  tasks[task JSONLs: prompt, targets, metric, extras] --> loader[load_all_tasks]
  loader --> runner[run_leaderboard]
  runner --> adapter[ModelAdapter.generate batch]
  adapter --> metrics[METRIC_FNS dispatch by name]
  metrics --> scores[per example score]
  scores --> board[Leaderboard: per task + overall]
  board --> out[leaderboard.json]
```

### นิยามงาน

ตัวอย่างแต่ละตัวคือหนึ่งบรรทัดของ JSONL:

```json
{"id": "arith-00", "prompt": "compute: 2 + 2", "targets": ["4"], "metric": "exact_match"}
```

สำหรับ metric ที่ต้องใช้ตัวช่วยในการให้คะแนน `extras` จะบรรจุข้อมูลเสริม:

```json
{
  "id": "code-00",
  "prompt": "python: write a function f that doubles its input",
  "targets": ["ok"],
  "metric": "code_exec",
  "extras": {"io_pairs": [[1, 2], [3, 6]]}
}
```

งานหนึ่งงานคือไฟล์ `.jsonl` ภายใต้ `outputs/tasks/` ชื่อไฟล์คือชื่องาน ตัวอย่างทั้งหมดในไฟล์หนึ่งใช้ metric เดียวกัน

### งานตัวอย่างห้างาน

| งาน | Metric | สิ่งที่ทดสอบ |
|------|--------|---------------|
| arithmetic | exact_match | ความถูกต้องระดับ token ของคำตอบที่แน่นอน |
| summary | rouge_l | F1 ของ longest common subsequence เทียบกับสรุปอ้างอิงหนึ่งบรรทัด |
| code-exec | code_exec | การทดสอบด้วยการรันโค้ด: ฟังก์ชันที่ทำนายต้องผ่านรายการคู่ input-output |
| multiple-choice | multiple_choice | อักษรตัวแรกของคำทำนายต้องตรงกับตัวอักษรที่อนุญาต |
| generation | substring_contains | ข้อความอิสระต้องมีอย่างน้อยหนึ่ง substring เป้าหมาย |

### สัญญาของ metric

Metric ทุกตัวคือฟังก์ชันจาก `(prediction, targets, extras) -> float in [0.0, 1.0]` Harness จะเฉลี่ยคะแนนรายตัวอย่างเพื่อได้คะแนนของงาน แล้วเฉลี่ยคะแนนของงานเพื่อได้คะแนนรวม ฟังก์ชัน metric นั้นเล็กมาก:

- `exact_match`: แปลงเป็นตัวพิมพ์เล็ก ยุบช่องว่าง แล้วเทียบว่าเท่ากัน
- `substring_contains`: ทำ normalization แบบเดียวกัน แล้วทดสอบว่าเป็น substring
- `multiple_choice`: ทำอักษรตัวแรกให้เป็นตัวพิมพ์ใหญ่
- `rouge_l`: ความยาว LCS หารด้วยความยาวของคำทำนายและของคำอ้างอิง แล้วได้ F1 ของ precision และ recall
- `code_exec`: รันคำทำนายใน namespace ที่จำกัด เรียก `f(x)` กับทุกคู่ input-output แล้วนับจำนวนที่ตรงกัน

Metric code_exec รันคำทำนายใน namespace builtins ที่ถูกตัดออก การทดสอบของบทเรียนยืนยันว่า `import os` จะล้มเหลวเพราะ `os` ไม่อยู่ใน namespace นั่นหมายความว่าโค้ดที่ทำนายไม่สามารถเข้าถึงระบบไฟล์ได้

### Model adapter

```python
class ModelAdapter(Protocol):
    def generate(self, prompts: Sequence[str]) -> List[str]: ...
    @property
    def name(self) -> str: ...
```

Adapter คือจุดเชื่อมต่อ บทเรียนมาพร้อม `ToyAdapter` ซึ่งเป็นตัวจับคู่รูปแบบที่กำหนดผลแน่นอน และคืนคำตอบที่ถูกต้องสำหรับทุก prompt ในงานตัวอย่างห้างาน adapter จริงจะเรียกโมเดลแล้วคืน output ของมัน Harness ไม่สนใจว่าเป็นโมเดลไหน

### ตัวรัน

`run_task` แบ่ง prompt เป็น batch ละ `batch_size` prompt แล้วส่งต่อไปยังฟังก์ชัน metric `run_leaderboard` วนผ่านทุกงานและหาค่าเฉลี่ย `write_leaderboard` ส่งออก JSON พร้อม schema string เพื่อให้การเปลี่ยนรูปแบบในอนาคตไม่ทำให้ dashboard พังโดยไม่รู้ตัว

```mermaid
flowchart LR
  examples[N examples] --> batches[B-sized batches]
  batches --> adapter[adapter.generate]
  adapter --> per[per example score 0..1]
  per --> avg[task score]
  avg --> over[overall = mean of task scores]
```

```figure
eval-harness-matrix
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` คือ artifact ที่รันได้

### ขั้นที่ 1: seed งานตัวอย่าง

`seed_fixture_tasks(target_dir)` เขียนไฟล์ `.jsonl` ทั้งห้า การรันครั้งแรกของ `main.py` จะ seed ไฟล์เหล่านี้เมื่อไดเรกทอรีว่าง

### ขั้นที่ 2: โหลดงาน

`load_all_tasks(task_dir)` อ่านทุก `.jsonl` และคืน dict ที่แมปชื่องานไปยังลิสต์ของระเบียน `Example` บรรทัดคอมเมนต์ที่ขึ้นต้นด้วย `#` และบรรทัดว่างจะถูกข้าม เพื่อให้ผู้มีส่วนร่วมใส่คำอธิบายในไฟล์ได้

### ขั้นที่ 3: เขียน metric

Metric แต่ละตัวคือฟังก์ชันเล็ก ๆ ที่มี unit test ของตัวเอง ชุดทดสอบของบทเรียนมี 13 กรณี ครอบคลุม normalization, การซ้อนทับบางส่วน, การรันโค้ด และการปฏิเสธโค้ดที่ไม่ปลอดภัย

### ขั้นที่ 4: เขียนตัวรัน

`run_task` วนผ่านแต่ละ batch และสร้าง `TaskResult` ที่มีคะแนน จำนวนที่ถูก จำนวนทั้งหมด และ latency `run_leaderboard` วนผ่านทุกงานและสร้าง `Leaderboard` ที่มีค่าเฉลี่ยรวม

### ขั้นที่ 5: ส่งออก JSON

`write_leaderboard` serialize บอร์ด ตัวเลือก `--include-per-example` จะ dump ระเบียนรายตัวอย่าง เพื่อให้คุณ diff คำทำนายกับการรันก่อนหน้าได้เมื่อคะแนนเปลี่ยน

รันดังนี้:

```bash
python3 code/main.py
npx tsx code/main.ts
```

สคริปต์จะ seed fixture ในการรันครั้งแรก ให้คะแนนด้วย toy adapter (ซึ่งตอบถูกทุก fixture) และเขียน `outputs/leaderboard.json` คะแนนรวมจะเป็น 1.0 กับ toy adapter ส่วน stub adapter test ใน `test_main.py` แสดงว่า harness เดียวกันจะให้ 0.0 เมื่อ adapter ตอบไม่ได้

## นำไปใช้งาน (Use It)

เพื่อเสียบโมเดลจริง ให้เขียน adapter รูปร่างเป็นดังนี้:

```python
class HttpAdapter:
    name = "vendor.v1"

    def __init__(self, endpoint, api_key):
        self.endpoint = endpoint
        self.api_key = api_key

    def generate(self, prompts):
        out = []
        for prompt in prompts:
            response = http_post(self.endpoint, prompt, self.api_key)
            out.append(response["text"])
        return out
```

สลับ `ToyAdapter` เป็น `HttpAdapter` ที่ด้านบนของ `main()` ส่วน harness, งาน, metric และ leaderboard จะคงเดิม

มีสามแนวทางที่ควรบังคับใช้เมื่อนำ harness ไปใช้ในโปรเจกต์จริง:

- **ปักหมุดไฟล์งาน** leaderboard.json ควรเก็บเนื้อหางานที่ปักด้วย hash หรือเก็บไฟล์ JSONL ไว้ข้าง ๆ มิฉะนั้นคะแนนจะขยับเมื่อไฟล์งานเปลี่ยน และคุณจะบอกไม่ได้ว่าเพราะอะไร
- **diff คำทำนาย ไม่ใช่แค่คะแนน** ตัวเลือก `--include-per-example` ช่วยให้คุณเห็นว่าโมเดลพูดอะไรในวันที่คะแนนตก
- **จำกัดขนาด batch** adapter จริงมี rate limit การใช้ batch ขนาดเล็กทำให้ harness ใช้งานร่วมกับผู้ให้บริการหลายเจ้าได้

## ส่งมอบ (Ship It)

`outputs/skill-lm-eval-harness.md` บรรจุสูตรทั้งหมด: นิยามงานเป็น JSONL, metric ห้าแบบ, adapter ที่สลับได้, ตัวรันแบบ batch และ leaderboard JSON พร้อม schema string ไฟล์งานใน `outputs/tasks/` คือ fixture ให้คัดลอกไปยังโปรเจกต์จริงเป็นจุดเริ่มต้น

## แบบฝึกหัด (Exercises)

1. เพิ่มงานที่หกพร้อม metric ที่คุณเขียนขึ้นเองตั้งแต่ศูนย์ (คล้าย BLEU ที่วัดความซ้อนทับ, คล้าย BLEURT ที่ให้คะแนนเทียบกับข้อความอ้างอิง หรือแบบอื่นที่มีสัญญาชัดเจน)
2. ขยาย `code_exec` ให้จับ stdout และรับรายการ stdout ที่คาดหวังเป็นเป้าหมาย
3. เพิ่มคำสั่ง diff ของ leaderboard: เมื่อให้ไฟล์ `leaderboard.json` สองไฟล์ ให้แสดงว่างานใดขยับและขยับเท่าไร
4. จำกัด latency ต่อตัวอย่าง ห่อการเรียก adapter ด้วย timeout และแสดงคอลัมน์ `timeouts` แยกต่างหากใน leaderboard
5. ปักหมุดเนื้อหางานด้วย sha256 ใน leaderboard เพื่อให้ผู้อ่านในอนาคตตรวจสอบได้ว่าให้คะแนนงานเดียวกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Task spec | "รูปแบบของ eval" | ไฟล์ JSONL ที่มี prompt, targets, metric และข้อมูลเสริมแบบไม่บังคับในแต่ละตัวอย่าง |
| Metric | "วิธีให้คะแนน" | ฟังก์ชันจาก (prediction, targets, extras) ไปเป็น float ในช่วง [0, 1] |
| Adapter | "ตัวเชื่อมต่อโมเดล" | ออบเจกต์ที่มีเมธอด generate(prompts) -> list[str]; เป็นโค้ดเฉพาะโมเดลเพียงส่วนเดียว |
| Leaderboard | "กระดานคะแนน" | JSON ที่มีคะแนนรายงาน จำนวนรวม latency และค่าเฉลี่ยรวม |
| Code exec metric | "รันแล้วตรวจ" | รันคำทำนายใน namespace ที่จำกัด แล้วเทียบกับคู่ input-output |

## อ่านเพิ่มเติม (Further Reading)

- lm-evaluation-harness ต้นฉบับ เป็นอ้างอิงระดับโปรดักชัน ใหญ่กว่ามาก แต่มีรูปร่างเดียวกัน
- lighteval ของ HuggingFace เป็นการ implement สัญญาเดียวกันอีกแบบ
- บทเรียนที่ 46 ของ Phase 19 ครอบคลุมรูปแบบ gradient accumulation ที่ใช้ในสแตกการเทรนที่ harness ให้คะแนน
- บทเรียนที่ 47 ของ Phase 19 ครอบคลุมรูปแบบ checkpoint ที่คุณใช้เทียบคะแนน ให้ปักหมุด hash ของ checkpoint ใน leaderboard
- บทเรียนที่ 48 ของ Phase 19 ครอบคลุมสแตกการเทรนแบบกระจายที่สร้างโมเดลที่กำลังทดสอบ
