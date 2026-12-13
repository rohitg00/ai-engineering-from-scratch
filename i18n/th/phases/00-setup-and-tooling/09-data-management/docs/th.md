# การจัดการข้อมูล (Data Management)

> ข้อมูลคือเชื้อเพลิง วิธีที่คุณจัดการมันเป็นตัวกำหนดว่าคุณไปได้เร็วแค่ไหน

**Type:** Build
**Language:** Python
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- โหลด stream และ cache dataset ด้วยไลบรารี `datasets` ของ Hugging Face
- แปลงไปมาระหว่างรูปแบบ CSV, JSON, Parquet และ Arrow และอธิบายข้อดีข้อเสียของแต่ละแบบ
- แบ่งข้อมูลเป็น train/validation/test แบบทำซ้ำได้ด้วย random seed ที่กำหนดตายตัว
- จัดการไฟล์โมเดลและ dataset ขนาดใหญ่ด้วย `.gitignore`, Git LFS หรือ DVC

## ปัญหา (The Problem)

ทุกโปรเจกต์ AI เริ่มจากข้อมูล คุณต้องหา dataset ดาวน์โหลด แปลงรูปแบบ แบ่งข้อมูลสำหรับเทรนและประเมินผล และทำ version ไว้เพื่อให้การทดลองทำซ้ำได้ การทำเองทุกครั้งทั้งช้าและผิดพลาดง่าย คุณต้องมีขั้นตอนที่ทำซ้ำได้

## แนวคิด (The Concept)

```mermaid
graph TD
    A["Hugging Face Hub"] --> B["datasets library"]
    B --> C["Load / Stream"]
    C --> D["Local Cache<br/>~/.cache/huggingface/"]
    B --> E["Format Conversion<br/>CSV, JSON, Parquet, Arrow"]
    E --> F["Data Splits<br/>train / val / test"]
    F --> G["Your Training Pipeline"]
```

ไลบรารี `datasets` ของ Hugging Face คือวิธีมาตรฐานในการโหลดข้อมูลสำหรับงาน AI มันจัดการการดาวน์โหลด cache การแปลงรูปแบบ และ streaming ให้ตั้งแต่แรก

```figure
s0-data-pipeline
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ติดตั้งไลบรารี datasets

```bash
pip install datasets huggingface_hub
```

### ขั้นที่ 2: โหลด dataset

```python
from datasets import load_dataset

dataset = load_dataset("stanfordnlp/imdb")
print(dataset)
print(dataset["train"][0])
```

คำสั่งนี้ดาวน์โหลด dataset รีวิวภาพยนตร์ของ IMDB หลังดาวน์โหลดครั้งแรก มันจะโหลดจาก cache ที่ `~/.cache/huggingface/datasets/`

### ขั้นที่ 3: stream dataset ขนาดใหญ่

บาง dataset ใหญ่เกินกว่าจะเก็บลงดิสก์ได้ streaming จะโหลดทีละแถวโดยไม่ต้องดาวน์โหลดทั้งหมด

```python
dataset = load_dataset("wikimedia/wikipedia", "20231101.en", split="train", streaming=True)

for i, example in enumerate(dataset):
    print(example["title"])
    if i >= 4:
        break
```

streaming ให้ `IterableDataset` กับคุณ คุณประมวลผลแต่ละแถวเมื่อมันมาถึง การใช้หน่วยความจำคงที่ไม่ว่า dataset จะใหญ่แค่ไหน

### ขั้นที่ 4: รูปแบบของ dataset

ไลบรารี `datasets` ใช้ Apache Arrow อยู่เบื้องหลัง คุณแปลงเป็นรูปแบบอื่นได้ตามที่ pipeline ต้องการ

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")

dataset.to_csv("imdb_train.csv")
dataset.to_json("imdb_train.json")
dataset.to_parquet("imdb_train.parquet")
```

เปรียบเทียบรูปแบบ:

| รูปแบบ | ขนาด | ความเร็วในการอ่าน | เหมาะกับ |
|--------|------|-----------|----------|
| CSV | ใหญ่ | ช้า | คนอ่านง่าย, spreadsheet |
| JSON | ใหญ่ | ช้า | API, ข้อมูลซ้อนกันหลายชั้น |
| Parquet | เล็ก | เร็ว | งานวิเคราะห์, query แบบคอลัมน์ |
| Arrow | เล็ก | เร็วที่สุด | ประมวลผลในหน่วยความจำ (สิ่งที่ `datasets` ใช้ภายใน) |

สำหรับงาน AI, Parquet คือรูปแบบที่ดีที่สุดสำหรับการเก็บข้อมูล Arrow คือสิ่งที่คุณทำงานด้วยในหน่วยความจำ ส่วน CSV และ JSON ใช้สำหรับแลกเปลี่ยนข้อมูล

### ขั้นที่ 5: การแบ่งข้อมูล

ทุกโปรเจกต์ ML ต้องแบ่งข้อมูลเป็นสามส่วน:

- **Train**: โมเดลเรียนรู้จากส่วนนี้ (ปกติ 80%)
- **Validation**: ใช้ตรวจความคืบหน้าระหว่างเทรน (ปกติ 10%)
- **Test**: ใช้ประเมินผลครั้งสุดท้ายหลังเทรนเสร็จ (ปกติ 10%)

บาง dataset แบ่งมาให้แล้ว ถ้าไม่ได้แบ่ง ให้แบ่งเอง:

```python
dataset = load_dataset("stanfordnlp/imdb", split="train")

split = dataset.train_test_split(test_size=0.2, seed=42)
train_val = split["train"].train_test_split(test_size=0.125, seed=42)

train_ds = train_val["train"]
val_ds = train_val["test"]
test_ds = split["test"]

print(f"Train: {len(train_ds)}, Val: {len(val_ds)}, Test: {len(test_ds)}")
```

กำหนด seed ทุกครั้งเพื่อให้ทำซ้ำได้ seed เดียวกันให้ผลการแบ่งเหมือนกันทุกครั้ง

### ขั้นที่ 6: ดาวน์โหลดและ cache โมเดล

โมเดลเป็นไฟล์ขนาดใหญ่ ไลบรารี `huggingface_hub` จัดการการดาวน์โหลดและ cache ให้

```python
from huggingface_hub import hf_hub_download, snapshot_download

model_path = hf_hub_download(
    repo_id="sentence-transformers/all-MiniLM-L6-v2",
    filename="config.json"
)
print(f"Cached at: {model_path}")

model_dir = snapshot_download("sentence-transformers/all-MiniLM-L6-v2")
print(f"Full model at: {model_dir}")
```

โมเดลจะถูก cache ไว้ที่ `~/.cache/huggingface/hub/` เมื่อดาวน์โหลดแล้ว การรันครั้งต่อไปจะโหลดได้ทันที

### ขั้นที่ 7: จัดการไฟล์ขนาดใหญ่

น้ำหนักโมเดลและ dataset ขนาดใหญ่ไม่ควรเข้าไปอยู่ใน git มีสามทางเลือก:

**ทางเลือก A: .gitignore (ง่ายที่สุด)**

```
*.bin
*.safetensors
*.pt
*.onnx
data/*.parquet
data/*.csv
models/
```

**ทางเลือก B: Git LFS (ติดตามไฟล์ขนาดใหญ่ใน git)**

```bash
git lfs install
git lfs track "*.bin"
git lfs track "*.safetensors"
git add .gitattributes
```

Git LFS เก็บ pointer ไว้ใน repo ของคุณ และเก็บไฟล์จริงไว้บน server แยก GitHub ให้ใช้ฟรี 1 GB

**ทางเลือก C: DVC (data version control)**

```bash
pip install dvc
dvc init
dvc add data/training_set.parquet
git add data/training_set.parquet.dvc data/.gitignore
git commit -m "Track training data with DVC"
```

DVC สร้างไฟล์ `.dvc` ขนาดเล็กที่ชี้ไปยังข้อมูลของคุณ ตัวข้อมูลจริงอยู่ใน S3, GCS หรือที่เก็บข้อมูลระยะไกลอื่น

| แนวทาง | ความซับซ้อน | เหมาะกับ |
|----------|-----------|----------|
| .gitignore | ต่ำ | โปรเจกต์ส่วนตัว, ข้อมูลที่ดาวน์โหลดมาและดึงใหม่ได้ |
| Git LFS | ปานกลาง | ทีมที่แชร์น้ำหนักโมเดลผ่าน git |
| DVC | สูง | การทดลองที่ต้องทำซ้ำได้, dataset ขนาดใหญ่, ทีม |

สำหรับหลักสูตรนี้ `.gitignore` ก็เพียงพอ ใช้ DVC เมื่อต้องทำการทดลองซ้ำให้ได้ผลตรงกันทุกประการข้ามเครื่อง

### ขั้นที่ 8: รูปแบบการเก็บข้อมูล

**ที่เก็บในเครื่อง** ใช้ได้กับ dataset ที่เล็กกว่าประมาณ 10 GB cache ของ HF จัดการให้อัตโนมัติ

**ที่เก็บบนคลาวด์** ใช้กับข้อมูลที่ใหญ่กว่านั้น หรือที่ต้องใช้ร่วมกันหลายเครื่อง:

```python
import os

local_path = os.path.expanduser("~/.cache/huggingface/datasets/")

# s3_path = "s3://my-bucket/datasets/"
# gcs_path = "gs://my-bucket/datasets/"
```

DVC เชื่อมกับ S3 และ GCS ได้โดยตรง:

```bash
dvc remote add -d myremote s3://my-bucket/dvc-store
dvc push
```

สำหรับหลักสูตรนี้ ที่เก็บในเครื่องก็เพียงพอ ที่เก็บบนคลาวด์จะเริ่มจำเป็นเมื่อคุณ fine-tune บนเครื่อง GPU ระยะไกล

## Dataset ที่ใช้ในหลักสูตรนี้ (Datasets Used in This Course)

| Dataset | บทเรียน | ขนาด | สอนอะไร |
|---------|---------|------|----------------|
| IMDB | Tokenization, classification | 84 MB | พื้นฐานการจำแนกข้อความ |
| WikiText | Language modeling | 181 MB | การทำนาย token ถัดไป |
| SQuAD | ระบบ QA | 35 MB | การตอบคำถาม, span |
| Common Crawl (บางส่วน) | Embeddings | แตกต่างกันไป | การประมวลผลข้อความขนาดใหญ่ |
| MNIST | พื้นฐาน Vision | 21 MB | พื้นฐานการจำแนกภาพ |
| COCO (บางส่วน) | Multimodal | แตกต่างกันไป | คู่ภาพ-ข้อความ |

ตอนนี้ยังไม่ต้องดาวน์โหลดทั้งหมด แต่ละบทเรียนจะระบุว่าต้องใช้อะไร

## นำไปใช้ (Use It)

รันสคริปต์อรรถประโยชน์เพื่อยืนยันว่าทุกอย่างใช้ได้:

```bash
python code/data_utils.py
```

สคริปต์นี้ดาวน์โหลด dataset ขนาดเล็ก แปลงรูปแบบ แบ่งข้อมูล และพิมพ์สรุปออกมา

## ส่งมอบ (Ship It)

บทเรียนนี้ได้:
- `code/data_utils.py` - เครื่องมือโหลดและ cache ข้อมูลที่ใช้ซ้ำได้
- `outputs/prompt-data-helper.md` - prompt สำหรับหา dataset ที่เหมาะกับงาน

## แบบฝึกหัด (Exercises)

1. โหลด dataset `glue` ด้วย config `mrpc` แล้วตรวจดูตัวอย่าง 5 ตัวแรก
2. stream dataset `c4` แล้วนับว่าประมวลผลตัวอย่างได้กี่ตัวใน 10 วินาที
3. แปลง dataset เป็น Parquet แล้วเปรียบเทียบขนาดไฟล์กับ CSV
4. แบ่งข้อมูล train/val/test เป็น 70/15/15 ด้วย seed ที่กำหนดตายตัว แล้วตรวจสอบขนาด

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** เรียก `load_and_inspect("glue", "mrpc")` จาก `code/data_utils.py` หรือเรียก `load_dataset("glue", "mrpc")` โดยตรง แล้วพิมพ์ `ds["train"][:5]` แต่ละตัวอย่างต้องมี field `sentence1`, `sentence2` และ `label`

**แบบฝึกหัดที่ 2.** โหลด dataset ด้วย `streaming=True` แบบเดียวกับที่ `stream_dataset` ทำ แล้วอ่านตัวอย่างในลูปที่หยุดเมื่อ `time.time()` เกินเวลาเริ่มต้นบวก 10 วินาที พิมพ์จำนวนที่นับได้ และรันสองครั้ง เพราะครั้งแรกรวมเวลาเริ่มเชื่อมต่อไว้ด้วย

**แบบฝึกหัดที่ 3.** บันทึก dataset ชุดเดียวกันด้วย `to_csv` และ `to_parquet` แบบเดียวกับที่ `convert_format` ทำ แล้วเปรียบเทียบขนาดด้วย `ls -lh` หรือ `os.path.getsize` โหลดไฟล์ Parquet กลับมาด้วย `load_from_parquet` แล้วตรวจว่าจำนวนแถวไม่เปลี่ยน

**แบบฝึกหัดที่ 4.** ใช้ `train_test_split` สองครั้งด้วย `seed` ที่กำหนดตายตัว: ครั้งแรกแบ่งออกมา 30 เปอร์เซ็นต์ แล้วแบ่ง 30 เปอร์เซ็นต์นั้นครึ่งหนึ่ง ความยาวทั้งสามส่วนต้องรวมกันได้เท่าความยาวเดิม และการรันครั้งที่สองด้วย seed เดิมต้องได้แถวแรกของแต่ละส่วนเหมือนเดิม

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| Dataset split | "ข้อมูลเทรน" | ชุดย่อยที่มีชื่อ (train/val/test) ใช้ในแต่ละขั้นของวงจรชีวิต ML |
| Streaming | "โหลดแบบ lazy" | การประมวลผลข้อมูลทีละแถวจากแหล่งระยะไกลโดยไม่ดาวน์โหลด dataset ทั้งหมด |
| Parquet | "CSV ที่บีบอัดแล้ว" | รูปแบบไฟล์แบบคอลัมน์ที่ปรับให้เหมาะกับ query เชิงวิเคราะห์และการเก็บข้อมูลอย่างมีประสิทธิภาพ |
| Arrow | "dataframe ที่เร็ว" | รูปแบบคอลัมน์ในหน่วยความจำที่ไลบรารี datasets ใช้ภายใน เพื่ออ่านข้อมูลได้โดยไม่ต้องคัดลอก |
| Git LFS | "git สำหรับไฟล์ใหญ่" | extension ที่เก็บไฟล์ขนาดใหญ่ไว้นอก repo ของ git แต่เก็บ pointer ไว้ใน version control |
| DVC | "git สำหรับข้อมูล" | ระบบ version control สำหรับ dataset และโมเดลที่เชื่อมกับที่เก็บข้อมูลบนคลาวด์ |
| Cache | "ดาวน์โหลดไว้แล้ว" | สำเนาในเครื่องของข้อมูลที่ดึงมาก่อนหน้า ค่าเริ่มต้นเก็บไว้ที่ ~/.cache/huggingface/ |
