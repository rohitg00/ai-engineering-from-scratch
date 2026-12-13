# รูปแบบข้อกำหนดของ Task (Task Spec Format)

> เครื่องมือ eval จะดีได้ก็ต่อเมื่อ task ของมันยึดถือสัญญาที่ตั้งไว้ ตรึง JSONL shape และชุดคำศัพท์ของ metric ให้แน่นอนก่อนที่คุณจะเขียนฟังก์ชันให้คะแนนแม้แต่ตัวเดียว

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 19 Track B foundations
**Time:** ~90 min

## วัตถุประสงค์การเรียนรู้ (Learning objectives)

- กำหนด schema ของ JSONL task record ที่ครอบคลุม arithmetic, multiple-choice, code execution, classification และ free-text summarisation ในรูปแบบเดียว
- ตรึงชุดชื่อ metric ที่ปิดตาย (closed vocabulary) เพื่อให้บทเรียนถัดไป (71-73) ทำ dispatch จากฟิลด์เดียวได้
- กำหนด few-shot examples และกฎ post-processing ให้เป็นส่วนหนึ่งของ task ไม่ใช่ของ runner เพื่อให้ prompt เดียวกันได้ target เดียวกันในทุกโมเดล
- เขียน validator ที่เข้มงวด ซึ่งปฏิเสธ record ที่ผิดรูปแบบก่อนที่จะถึง runner
- ส่งมอบ fixture set ของ task 10 รายการที่ครอบคลุมทุก branch ของ spec เพื่อให้ validator มีข้อมูลจริงให้ทดสอบ

```figure
ci-task-spec-gate
```

## ทำไมต้องตรึง spec (Why a frozen spec)

codebase ของงานวิจัยจะสะสม eval script เร็วกว่าที่สะสม test หลังจากผ่านไปหกเดือน notebook ทุกตัวจะมี JSON shape ของตัวเอง metric ทุกตัวถูกเขียนซ้ำสองครั้ง และไม่มีอะไรเปรียบเทียบข้ามรอบการรันได้ วิธีแก้นั้นน่าเบื่อมาก เลือก schema เขียน validator แล้วปฏิเสธทุกอย่างที่ไม่ตรงตามนั้น นั่นคือสิ่งที่บทเรียนนี้ทำ

shape นี้ยืมแนวคิดมาจาก harness สไตล์ BIG-bench, HELM และ lm-eval แต่ชื่อฟิลด์เป็นของเราเอง ทุกฟิลด์มีเจ้าของเพียงหนึ่งเดียว runner อ่าน task metric อ่าน target และขั้น post-process ทำ normalise generation ไม่มีฟิลด์ไหนถูกแก้ไขกลางทางใน pipeline

## รูปแบบของ record (The record shape)

task คือ JSON object หนึ่งบรรทัด harness อ่าน `tasks.jsonl` และ validate แต่ละบรรทัดแยกกันเป็นอิสระ บรรทัดที่ผิดจะยกเลิกเฉพาะ record นั้น ไม่ใช่ทั้งการรัน

```json
{
  "task_id": "arith_001",
  "category": "arithmetic",
  "prompt": "Compute the result. Question: 17 + 24\nAnswer:",
  "targets": ["41"],
  "metric_name": "exact_match",
  "few_shot_examples": [
    {"prompt": "Question: 2 + 2\nAnswer:", "completion": "4"}
  ],
  "post_process": "strip_whitespace",
  "metadata": {"difficulty": "easy"}
}
```

ฟิลด์ที่จำเป็นคือ `task_id`, `category`, `prompt`, `targets`, `metric_name`, `post_process` ส่วน `few_shot_examples` และ `metadata` เป็น optional ฟิลด์ระดับบนสุดที่ไม่รู้จักจะทำให้ validation ไม่ผ่าน

## กฎของฟิลด์ (Field rules)

`task_id` เป็น string ที่ไม่มี whitespace validator บังคับให้ค่านี้ไม่ซ้ำกันทั้งไฟล์

`category` เป็นหนึ่งใน `arithmetic`, `mcq`, `code_exec`, `classification`, `summary` หมวดหมู่นี้กำหนดว่าคู่ metric กับ post-process คู่ไหนใช้ได้ task แบบ `code_exec` ต้องใช้ `metric_name = code_exec` และ task แบบ `mcq` ต้องใช้ `metric_name = exact_match` กับ target ที่เป็นตัวอักษรเดียว

`prompt` เป็น string ที่ไม่ว่าง validator ห้าม trailing whitespace และปฏิเสธ record ที่ prompt body มี few-shot block อยู่แล้ว การ render few-shot เกิดที่ runner ไม่ใช่ที่ผู้เขียน

`targets` เป็น list ของ string ที่ไม่ว่าง สำหรับ `exact_match` element ใดก็ตามที่ตรงกันจะนับ สำหรับ `f1` และ `rouge_l` target ที่ได้คะแนนสูงสุดจะชนะ สำหรับ `mcq` list ต้องมี element เดียวเท่านั้น

`metric_name` เป็นหนึ่งใน `exact_match`, `f1`, `bleu_4`, `rouge_l`, `accuracy`, `code_exec` คำศัพท์นี้ปิดตาย metric ใหม่ต้องมีบทเรียนใหม่และรายการใหม่ในที่นี้

`few_shot_examples` เป็น list ของคู่ `{prompt, completion}` validator จำกัด list ไว้ไม่เกินแปดรายการ เพื่อให้ prompt มีขนาดที่คุมได้

`post_process` เป็นหนึ่งใน `none`, `strip_whitespace`, `lower`, `extract_letter`, `extract_code_block`, `extract_first_line` แต่ละกฎมีพฤติกรรมที่กำหนดแน่นอนเพียงแบบเดียว validator ห้ามรวมกฎเข้าด้วยกัน

## พฤติกรรมของ validator (Validator behaviour)

```mermaid
flowchart TD
    A[read tasks.jsonl] --> B[parse line as JSON]
    B -->|error| Z[record error, continue]
    B --> C[check required fields]
    C -->|missing| Z
    C --> D[check field types]
    D -->|bad type| Z
    D --> E[check category-metric pair]
    E -->|illegal| Z
    E --> F[check task_id uniqueness]
    F -->|dup| Z
    F --> G[append to validated set]
    Z --> H{more lines?}
    G --> H
    H -->|yes| B
    H -->|no| I[return validated, errors]
```

validator คืนค่าเป็นสอง list คือ validated records และ error records ซึ่งมี line ที่ผิด กฎที่ถูกละเมิด และฟิลด์ที่เป็นต้นเหตุ runner จะไม่เริ่มทำงานหาก error list ไม่ว่าง เว้นแต่จะตั้ง flag `--allow-bad-tasks` ไว้อย่างชัดเจน

## การ render few-shot (Few-shot rendering)

runner นำ few-shot examples มาต่อไว้หน้า prompt โดยคั่นด้วยบรรทัดว่าง code path เดียวกันทำงานกับทุกโมเดล ดังนั้นแหล่งเดียวของความแปรผันคือตัวโมเดลเอง ผู้เขียนเขียน example ครั้งเดียว ไม่ใช่ครั้งหนึ่งต่อผู้ให้บริการแต่ละราย

```python
def render(task):
    parts = []
    for ex in task.get("few_shot_examples", []):
        parts.append(ex["prompt"] + " " + ex["completion"])
    parts.append(task["prompt"])
    return "\n\n".join(parts)
```

## กฎของ post-process (Post-process rules)

ขั้น post-process ทำงานหลังการ generate และก่อนการคำนวณ metric มันเป็น deterministic และ stateless

- `none` คืน string เดิมโดยไม่เปลี่ยนแปลง
- `strip_whitespace` ตัด whitespace ที่หัวและท้ายของ string
- `lower` แปลง string เป็นตัวพิมพ์เล็ก
- `extract_letter` คืนตัวอักษรตัวแรกที่ตรงกับ `[A-E]` ใช้กับ MCQ
- `extract_code_block` คืนเนื้อหาของ fenced block ที่ใช้ triple backtick ตัวแรก ใช้กับ code-exec
- `extract_first_line` คืนบรรทัดแรกที่ไม่ว่าง ใช้กับ summary classification

task ที่ต้องการกฎนอกเหนือจากรายการนี้ ต้องไปอยู่ในบทเรียนใหม่

## สิ่งที่บทเรียนนี้ไม่ทำ (What this lesson does not do)

บทเรียนนี้ไม่ให้คะแนน ไม่เรียกโมเดล และไม่รันโค้ด สิ่งเหล่านั้นจะมาในบทเรียนที่ 71, 72 และ 75 บทเรียนนี้ตรึง contract ที่ทุกบทเรียนนั้นต้องยึดถือ

fixture 10 รายการประกอบด้วย arithmetic 2 รายการ MCQ 2 รายการ code-exec 2 รายการ classification 2 รายการ และ summarisation 2 รายการ validator ผ่านทั้ง 10 รายการ fixture แยกต่างหาก (`tasks_bad.jsonl`) ละเมิดทุกกฎ และ validator จะคืน error ออกมาเท่ากับจำนวนกฎพอดี

## วิธีอ่านโค้ด (How to read the code)

`main.py` นิยาม `TaskSpec`, `validate_task`, `validate_file` และ CLI entry point fixture loader คือ `load_fixtures` helper สำหรับ render และ post-process อยู่ข้างโค้ด validation เพื่อให้ runner ในบทเรียนที่ 75 import เพียง module เดียว

อ่าน `main.py` จากบนลงล่าง แล้วจึงอ่าน `code/tests/test_spec.py` test ตรึงทุกกฎ validation และพฤติกรรม post-process ทุกข้อ demo ที่ท้าย `main.py` จะ validate fixture ที่มาพร้อมกับระบบ และพิมพ์สรุปผลออกมา

## ศึกษาต่อ (Going further)

eval suite จริงจะเติบโตด้วยหมวดหมู่ใหม่ ในทางเดียวกับที่ schema เติบโตด้วยคอลัมน์ วิธีที่ถูกต้องคือไม่เพิ่มหมวดหมู่โดยไม่เพิ่ม metric, กฎ post-process และ fixture task อย่างน้อยหนึ่งรายการไปพร้อมกัน ให้ปฏิบัติกับ spec เหมือน database migration ทุกการเปลี่ยนแปลงต้องถูก review กำหนดเวอร์ชัน และมาพร้อม test validator ในบทเรียนนี้คือด่านตรวจที่คุมทั้งหมด
