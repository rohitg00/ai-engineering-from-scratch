# ผู้เขียนเปเปอร์ (Paper Writer)

> โครงร่าง LaTeX คือสัญญาระหว่างนักวิจัยกับคนจัดรูปแบบเอกสาร ถ้าสัญญานี้ถูกทำลาย เอกสารจะคอมไพล์ไม่ผ่าน และความล้มเหลวนั้นจะชัดเจนมาก สร้างโครงร่างก่อน แล้วค่อยเติมเนื้อหา

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 19 lessons 50-53
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ปฏิบัติต่อเปเปอร์งานวิจัยในฐานะ artifact ที่มีโครงสร้าง ซึ่งมีกราฟของส่วนต่าง ๆ ที่รู้จักแน่นอน ไม่ใช่เอกสารแบบอิสระ
- สร้างโครงร่าง LaTeX ที่ประกาศ abstract, sections, ช่องรูปภาพ และคีย์ bibliography ก่อนที่จะเขียนเนื้อความใด ๆ
- ใส่รูปภาพจาก output ของการทดลอง (path และ caption) เข้าไปในโครงร่างผ่านกลไกช่องที่กำหนดได้แน่นอน
- เขียน mocked prose generator ที่เติมเนื้อหาแต่ละส่วนจาก outline ที่มีโครงสร้าง เพื่อให้ harness ทดสอบได้โดยไม่ต้องใช้โมเดล
- ส่งออก `paper.tex` หนึ่งไฟล์ `references.bib` หนึ่งไฟล์ และ manifest ที่ระบุรูปภาพทุกรูปที่อ้างถึงและ citation ทุกรายการที่ใช้

```figure
ch-paper-skeleton
```

## ทำไมต้องสร้างโครงร่างก่อน (Why a skeleton first)

ร่างที่เริ่มจากเนื้อความจะสะสมหนี้ทางโครงสร้าง บทนำขยายเป็นสามย่อหน้าที่ควรอยู่ในงานวิจัยที่เกี่ยวข้อง รูปภาพถูกอ้างถึงก่อนที่จะถูกนิยาม bibliography มีคีย์สามตัวสำหรับเปเปอร์เดียวกัน กว่าผู้เขียนจะสังเกตเห็น ต้นทุนการเขียนใหม่ก็สูงกว่าต้นทุนการเขียนครั้งแรกแล้ว

การสร้างโครงร่างก่อนกลับลำดับนี้ โครงสร้างถูกประกาศไว้ล่วงหน้าเป็นข้อมูล sections คือช่องที่มีชื่อและลำดับ รูปภาพคือช่องที่มี id และ caption bibliography keys ถูกประกาศไว้ด้านบนพร้อมรายการที่มันชี้ไป เนื้อความถูกสร้างเข้าไปในช่องทีละช่อง harness สามารถตรวจสอบก่อนเขียนเนื้อความใด ๆ ได้ว่ารูปภาพทุกรูปมีช่อง citation ทุกรายการมี entry และทุก section ปรากฏใน table of contents

นี่คือวินัยเดียวกับที่บทเรียนก่อนหน้าใช้กับแผนงาน tool call และ trace โครงสร้างคือสัญญา

## รูปร่างของ Paper (The Paper shape)

```mermaid
flowchart TB
    Paper[Paper] --> Meta[metadata]
    Paper --> Sections[sections list]
    Paper --> Figures[figures list]
    Paper --> Bib[bibliography list]
    Meta --> Title[title]
    Meta --> Authors[authors]
    Meta --> Abstract[abstract]
    Sections --> Sec1[Section: id, title, body, cites]
    Figures --> Fig1[Figure: id, path, caption, label]
    Bib --> Entry1[BibEntry: key, fields]
```

ทุกฟิลด์เป็นข้อมูล Python ธรรมดา renderer เป็นฟังก์ชันบริสุทธิ์ที่แปลง `Paper` ไปเป็นสตริง LaTeX harness สามารถตรวจสอบเปเปอร์ก่อนการ render ได้ เช่น นับจำนวน sections, แสดงรายการไฟล์รูปภาพที่หายไป และตรวจว่า `\cite{key}` ทุกตัวมี `BibEntry` ที่ตรงกัน

## สัญญาการ render (The render contract)

renderer รับประกันคุณสมบัติสามข้อ ข้อแรก ทุกช่องรูปภาพในโครงร่างจะปล่อยบล็อก `\begin{figure}` ที่มี label คงที่ในรูปแบบ `fig:<id>` ข้อที่สอง ทุก section จะปล่อย `\section{}` ที่มี label คงที่ในรูปแบบ `sec:<id>` เพื่อให้การอ้างอิงข้ามส่วนทำงานได้ ข้อที่สาม bibliography จะปล่อยบล็อก `\bibliography` ที่ `references.bib` มีเฉพาะ entries ที่ประกาศไว้ในเปเปอร์ ไม่มากไม่น้อย

การละเมิดข้อใดข้อหนึ่งถือเป็น render error ไม่ใช่แค่ warning โครงร่างคือสัญญา และ render ที่ทำให้รูปภาพหายไปโดยไม่แจ้งเตือนคือการละเมิดสัญญา

## การใส่รูปภาพจากการทดลอง (Figure injection from experiments)

บทเรียนก่อนหน้าในแทร็กนี้สร้าง output ของการทดลองเป็น manifest ในรูป JSON แต่ละ manifest มีรายการ artifacts ที่ระบุ path และ caption สั้น ๆ ผู้เขียนเปเปอร์อ่าน manifest นั้นและสร้างระเบียน `Figure`

```mermaid
flowchart LR
    Exp[experiment.json] --> Reader[read_experiment_manifest]
    Reader --> Figs[Figure list]
    Figs --> Paper[Paper.figures]
    Paper --> Render[render_latex]
    Render --> Out[paper.tex]
```

การใส่รูปภาพเป็นไปอย่างแน่นอน id ของรูปภาพสร้างจากชื่อการทดลองบวกตัวนับที่เพิ่มขึ้นเรื่อย ๆ caption มาจาก manifest path ถูกทำให้เป็น relative กับไดเรกทอรี output ของเปเปอร์ เพื่อให้ LaTeX คอมไพล์ได้แม้ output ของการทดลองจะอยู่ที่อื่นบนดิสก์

## mocked prose generator (The mocked prose generator)

บทเรียนนี้ไม่เรียกโมเดล `MockProseGenerator` อ่าน outline ที่มีรูปร่างแน่นอน และสร้างเนื้อความแบบกำหนดผลได้ outline มี string สั้นหนึ่งบรรทัดต่อ section generator ขยาย string นั้นเป็นสองย่อหน้าสั้น ๆ โดยใส่ชื่อ section เข้าไปด้วย เนื้อความที่สร้างจะอ้างชื่อรูปภาพและ citation ก็ต่อเมื่อ outline ประกาศไว้เท่านั้น

สิ่งนี้เพียงพอที่จะทดสอบพฤติกรรมทุกอย่างของ writer การ implement จริงจะเปลี่ยน generator ให้เป็นการเรียกโมเดล แต่ harness รอบ ๆ จะไม่เปลี่ยน นั่นคือคุณค่าของการประกาศ prose generator เป็น callable: การทดสอบใช้ตัวที่กำหนดผลได้ ระบบจริงใช้ตัวที่เป็นโมเดล ส่วนที่เหลือของ pipeline เหมือนกันทุกประการ

## output ของ manifest (The manifest output)

writer ส่งออกไฟล์สามไฟล์ไปยังไดเรกทอรี output

```mermaid
flowchart TB
    Writer[PaperWriter.write] --> Tex[paper.tex]
    Writer --> Bib[references.bib]
    Writer --> Man[manifest.json]
    Man --> F[figures referenced]
    Man --> C[citations used]
    Man --> S[sections rendered]
```

manifest คือสิ่งที่ evaluator ปลายทางหรือ critic loop อ่าน มันไม่ได้ parse LaTeX แต่อ่าน manifest บทเรียนถัดไปคือ critic loop ซึ่งรับ manifest นี้เป็น input และสร้างรายการ feedback นั่นคือเหตุผลที่ manifest เป็นส่วนหนึ่งของสัญญา ส่วน LaTeX ไม่ใช่

## ด่านตรวจสอบ (validation gates)

writer รันด่านตรวจสี่ด่านก่อนเขียนไฟล์ใด ๆ

1. รูปภาพทุกรูปมี id ที่ไม่ซ้ำกันภายในเปเปอร์
2. ฟิลด์ `cites` ของทุก section อ้างถึง bibliography key ที่ประกาศไว้ในเปเปอร์
3. abstract ต้องไม่ว่าง
4. title ต้องไม่ว่าง

ด่านที่ไม่ผ่านจะ raise `PaperValidationError` พร้อมเหตุผลที่ชัดเจน harness จะแสดงเหตุผลนั้นเป็น failure mode ไม่มีการเขียนบางส่วน: ไฟล์ทั้งสามจะถูกส่งออกครบ หรือไม่ถูกส่งออกเลย

## วิธีอ่านโค้ด (How to read the code)

`code/main.py` นิยาม `Paper`, `Section`, `Figure`, `BibEntry`, `PaperValidationError`, `MockProseGenerator`, `PaperWriter` และฟังก์ชัน `render_latex` เมธอด `write` รับไดเรกทอรี output และส่งออก `paper.tex`, `references.bib` และ `manifest.json` ตัวช่วย `read_experiment_manifest` แปลงรายการ manifest ของการทดลองให้เป็นระเบียน `Figure`

`code/tests/test_paper_writer.py` ครอบคลุม: การ render โครงร่างที่ไม่มี section, การ render เต็มรูปแบบที่มีสอง section และสองรูปภาพ, ด่าน citation ที่หายไป, ด่าน id รูปภาพที่ซ้ำ, เนื้อหาของ manifest และสัญญา LaTeX-string (ทุก section ปล่อย `\section{}` และทุกรูปภาพปล่อย `\begin{figure}`)

## ไปต่อ (Going further)

มีสองส่วนขยายที่การ implement จริงจะต้องการ ประการแรก multi-format render: รูปร่าง `Paper` เดียวกันสามารถคอมไพล์เป็น Markdown สำหรับบล็อก และ HTML สำหรับการพรีวิว renderer จะกลายเป็น strategy บน `Paper` ประการที่สอง citation enrichment: writer ดึง BibTeX entries จาก citation key โดยใช้ cache DOI ในเครื่อง ทั้งสองอย่างเพิ่มคุณค่า และเพิ่มได้โดยไม่ต้องแตะสัญญาของโครงร่าง

โครงร่างคือเดิมพันหลัก sections, รูปภาพ และ citations ถูกประกาศเป็นข้อมูล เนื้อความถูกสร้างเข้าไปในช่อง manifest ถูกส่งออกควบคู่กับ LaTeX การปรับปรุงอื่น ๆ ทั้งหมดจะต่อยอดจากตรงนี้
