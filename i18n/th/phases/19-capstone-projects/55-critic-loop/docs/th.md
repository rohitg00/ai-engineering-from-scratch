# ลูปวิจารณ์ (Critic Loop)

> critic ที่ตอบว่า "ดีแล้ว" ตั้งแต่รอบแรกคือ critic ที่พัง critic ที่ตอบว่า "ต้องปรับปรุง" ทุกครั้งก็พังเช่นกัน critic ที่น่าสนใจคือตัวที่ลู่เข้าหาคำตอบได้ และคุณต้องออกแบบการลู่เข้านั้นขึ้นมาเอง

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 19 lessons 50-53
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ให้คะแนนร่างงานวิจัยตามห้ามิติที่กำหนดไว้ตายตัว ได้แก่ clarity, novelty, evidence, methodology, related-work
- นำคำวิจารณ์ของแต่ละรอบไปใช้เป็น revision diff ที่มีโครงสร้าง ไม่ใช่การเขียนใหม่แบบอิสระ
- ตรวจจับการลู่เข้าโดยเปรียบเทียบคะแนนข้ามรอบ แล้วหยุดเมื่อคะแนนนิ่ง ถึงเป้าหมาย หรือใช้งบประมาณหมด
- จำกัดจำนวนรอบด้วยงบประมาณ max-iteration เพื่อไม่ให้ critic ที่ไม่ลู่เข้าทำงานไม่รู้จบ
- ส่ง trace รายรอบออกมา เพื่อให้ dashboard หรือขั้นตอนถัดไปแสดงแนวโน้มของคะแนนได้

```figure
ch-critic-converge
```

## ทำไมต้องห้ามิติที่กำหนดไว้ตายตัว (Why five fixed dimensions)

critic แบบอิสระคือโมเดลที่คืนย่อหน้าคำแนะนำออกมาหนึ่งย่อหน้า การแก้ไขในรอบถัดไปจะมองย่อหน้านั้นเป็นบริบททั่วไป เราจึงตรวจไม่ได้ว่าการเขียนใหม่ได้แก้ตามคำวิจารณ์จริงหรือไม่ เพราะคำวิจารณ์นั้นไม่เคยมีโครงสร้างตั้งแต่แรก

การมีห้ามิติทำให้ harness มีสัญญาที่ชัดเจนให้ยึดถือ

```mermaid
flowchart LR
    Draft[Paper draft] --> Critic[Critic]
    Critic --> Scores
    Scores --> Clar[clarity 0-10]
    Scores --> Nov[novelty 0-10]
    Scores --> Ev[evidence 0-10]
    Scores --> Meth[methodology 0-10]
    Scores --> Rel[related-work 0-10]
    Scores --> Revs[revision suggestions]
```

คะแนนเป็นเวกเตอร์ harness จะติดตามแต่ละมิติข้ามรอบ หากการแก้ไขทำให้ clarity ดีขึ้นแต่ evidence ตกมาก ก็ถือเป็นการถดถอยของ evidence และการตรวจสอบการลู่เข้าจะจับได้ critic ที่ใช้โมเดลเพียงอย่างเดียวให้การรับประกันแบบนี้ไม่ได้

## รูปแบบของ Critique (The Critique shape)

```mermaid
flowchart TB
    Critique[Critique] --> Scores[scores dict]
    Critique --> Sugg[suggestions list]
    Sugg --> S1[Suggestion: dimension, target, edit]
    Critique --> Round[round int]
    Critique --> Reason[overall reason str]
```

ทุกข้อเสนอแนะต้องระบุมิติที่มันช่วยปรับปรุง ส่วนของเอกสารที่มันมุ่งเป้า และคำสั่ง `edit` ที่ reviser นำไปใช้ได้ reviser ก็เป็น callable ด้วยเช่นกัน บทเรียนนี้มาพร้อม deterministic reviser ที่ตีความคำสั่งแก้ไขเป็นการ append ลงในส่วนของเอกสาร ส่วน reviser ที่ขับเคลื่อนด้วยโมเดลจะตีความฟิลด์เดียวกันนี้เป็น prompt สัญญาไม่เปลี่ยนแปลงไม่ว่าจะเลือกแบบใด

## กฎการลู่เข้า เรียงตามลำดับ (Convergence rules, in order)

วงจร critic จะสิ้นสุดเมื่อเงื่อนไขใดเงื่อนไขหนึ่งจากสามข้อเกิดขึ้น

```mermaid
flowchart TB
    Start[Round n complete] --> A{All five dimensions ge target?}
    A -- yes --> Stop1[converged: target]
    A -- no --> B{Plateau detected?}
    B -- yes --> Stop2[converged: plateau]
    B -- no --> C{Round ge max?}
    C -- yes --> Stop3[stopped: budget]
    C -- no --> Next[Run round n plus 1]
```

เป้าหมายคือกรณีที่เข้มงวดที่สุด มิติทั้งห้า (clarity, novelty, evidence, methodology, related_work) ต้องถึง `>= target_score` (ค่าเริ่มต้น `8.0`) จึงจะคืนผลสำเร็จได้ ค่าเฉลี่ยที่สูงแต่มีมิติหนึ่งอ่อนแอยังไม่พอ การตรวจจับการนิ่ง (plateau) จะเปรียบเทียบค่าเฉลี่ยของรอบปัจจุบันกับค่าเฉลี่ยของรอบก่อนหน้า หากการปรับปรุงน้อยกว่า `plateau_epsilon` (ค่าเริ่มต้น `0.1`) ติดต่อกันสองรอบ วงจรจะออกด้วย `plateau` งบประมาณคือเพดานจำนวนรอบที่เข้มงวด (ค่าเริ่มต้น `5`) และเมื่อถึงจะออกด้วย `budget`

ลำดับสำคัญ เป้าหมายชนะการนิ่ง และการนิ่งชนะงบประมาณ หากรอบที่สามถึงเป้าหมายในรอบเดียวกับที่จะทำให้เกิดการนิ่งพอดี ผลลัพธ์จะเป็น `target` ไม่ใช่ `plateau`

## ทำไมการตรวจจับการนิ่งต้องดูสองรอบ (Why plateau detection runs over two rounds)

การนิ่งในรอบเดียวคือสัญญาณรบกวน critic ที่ใช้งานจริงจะให้คะแนนต่างกันเล็กน้อยในแต่ละรอบ แม้ร่างเดียวกันก็ตาม เพราะการให้คะแนนแบบ deterministic ยังขึ้นกับว่าคำแนะนำใดถูกนำไปใช้และตามลำดับใด การกำหนดให้ต้องนิ่งติดต่อกันสองรอบจึงช่วยกรองสัญญาณรบกวนนี้ออก เมื่อ harness รายงานการนิ่ง ก็หมายความว่าร่างหยุดพัฒนาขึ้นจริงแล้ว

## deterministic critic ในบทเรียนนี้ (The deterministic critic in this lesson)

บทเรียนนี้ไม่เรียกโมเดล critic ที่ส่งมาพร้อมกันเป็น callable ที่ให้คะแนนร่างจากสามสัญญาณ ได้แก่ ความยาวเฉลี่ยของเนื้อหาในแต่ละส่วน (clarity) จำนวนรูปและจำนวนการอ้างอิง (evidence) และฟิลด์ `originality_tag` ใน metadata ของงาน (novelty) reviser รู้วิธีดันคะแนนแต่ละตัวให้สูงขึ้น

```text
clarity      grows when the average section body length increases
novelty      grows when originality_tag is set to "high"
evidence     grows when a section's figure_refs is non-empty
methodology  grows when a section titled "Method" exists with body
related-work grows when a section titled "Related Work" exists with body
```

reviser ตีความแต่ละข้อเสนอแนะเป็นการ append ที่มุ่งเป้า หลังรอบแรก harness จะเห็นคะแนนเพิ่มขึ้นได้ เทสต์ใช้คุณสมบัตินี้เพื่อยืนยันว่าวงจรลดช่องว่างลงจริง

## สัญญาของวงจรทั้งหมด (The full loop contract)

```mermaid
sequenceDiagram
    autonumber
    participant H as Harness
    participant C as Critic
    participant R as Reviser
    H->>C: critique(draft, round=1)
    C-->>H: Critique{scores, suggestions}
    H->>R: revise(draft, suggestions)
    R-->>H: revised draft
    H->>H: convergence check
    alt converged
        H-->>H: stop with reason
    else continue
        H->>C: critique(draft, round=2)
    end
```

harness เป็นเจ้าของตัวนับรอบ trace และการตรวจสอบการลู่เข้า critic เป็นเจ้าของคะแนน reviser เป็นเจ้าของ diff ทั้งสามไม่แตะต้องสถานะของกันและกัน

## Trace output (The Trace output)

ทุกรอบจะส่ง trace event หนึ่งรายการ ประกอบด้วยหมายเลขรอบ เวกเตอร์คะแนน จำนวนข้อเสนอแนะ และผลการตรวจสอบการลู่เข้า trace ทั้งหมดจะถูกส่งคืนพร้อมกับร่างสุดท้าย dashboard ปลายทางสามารถนำไปวาดแผนภูมิคะแนนรายรอบได้ บทเรียนถัดไป คือ iteration scheduler จะอ่าน trace เพื่อตัดสินว่าสาขานี้คุ้มค่าที่จะเก็บไว้หรือไม่

## งบประมาณที่ปกป้องจาก critic ที่ไม่ดี (Budgets that protect against bad critics)

critic ที่สร้างข้อเสนอแนะซึ่งไม่เคยทำให้คะแนนดีขึ้นจะล็อกวงจรให้ไปจบที่เพดาน max-iteration trace ทำให้เรื่องนี้มองเห็นได้ เช่น ห้ารอบ คะแนนแบนราบ และผลลัพธ์เป็น `budget` ผู้ใช้จะอ่านสิ่งนี้ว่าเป็นบั๊กของ critic ไม่ใช่บั๊กของร่าง ทางเลือกอื่นคือแสดงเฉพาะร่างสุดท้าย ซึ่งจะซ่อนการวินิจฉัยนี้ไว้ การออกแบบแบบ trace-first จึงทำให้มันปรากฏออกมา

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` นิยาม `Critique`, `Suggestion`, `Critic` protocol, `Reviser` protocol, `CriticLoop` และ factory `make_deterministic_critic_pair` ที่คืนค่า deterministic critic และ reviser ที่ตรงกัน มีโครงสร้าง `Paper` ขั้นต่ำแนบมาด้วย เพื่อให้บทเรียนนี้ใช้ได้โดยลำพัง

`code/tests/test_critic_loop.py` ครอบคลุม: การปรับปรุงที่เพิ่มขึ้นอย่างต่อเนื่องหลังรอบแรก การลู่เข้าสู่เป้าหมายกับร่างที่ปรับจูนแล้ว การตรวจจับการนิ่งหลังสองรอบที่แบน การใช้งบประมาณจนหมดเมื่อไม่มีข้อเสนอแนะใดปรับปรุงได้ การนำข้อเสนอแนะไปใช้โดย reviser และรูปร่างของ trace

## การต่อยอด (Going further)

มีสองส่วนขยายที่การนำไปใช้จริงมักต้องการ ประการแรก น้ำหนักของแต่ละมิติ งานวิจัยสำหรับ workshop ให้น้ำหนัก novelty มากกว่า methodology ส่วนวารสารให้น้ำหนักตรงข้าม การตรวจสอบการลู่เข้าก็จะกลายเป็นค่าเฉลี่ยแบบถ่วงน้ำหนัก ประการที่สอง critic คู่ คือ critic ตัวหนึ่งให้คะแนน อีกตัวหนึ่งพิจารณาข้อเสนอแนะก่อนที่ reviser จะเห็น ทั้งสองอย่างเพิ่มคุณค่าได้ และทั้งสองประกอบเข้ากับรูปร่าง `Critique` เดิมได้

เดิมพันอยู่ที่เวกเตอร์คะแนน เมื่อคำวิจารณ์มีโครงสร้างแล้ว การปรับปรุงอื่นทุกอย่าง กฎการลู่เข้า dashboard หรือ critic คู่ จะเสียบเข้ามาได้โดยไม่ต้องเปลี่ยนวงจร
