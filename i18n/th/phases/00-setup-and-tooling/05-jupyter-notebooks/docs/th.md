# Jupyter Notebook (Jupyter Notebooks)

> Notebook คือโต๊ะทดลองของ AI engineering คุณสร้างต้นแบบที่นี่ แล้วย้ายส่วนที่ใช้ได้ไปเป็นงาน production

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 0, Lesson 01
**Time:** ~30 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ติดตั้งและเปิดใช้ JupyterLab, Jupyter Notebook หรือ VS Code พร้อม Jupyter extension
- ใช้ magic command (`%timeit`, `%%time`, `%matplotlib inline`) เพื่อวัดความเร็วและแสดงกราฟใน notebook
- แยกได้ว่าเมื่อไรควรใช้ notebook และเมื่อไรควรใช้สคริปต์ และใช้แนวทาง "สำรวจใน notebook ส่งมอบเป็นสคริปต์"
- ระบุและหลีกเลี่ยงกับดักที่พบบ่อยของ notebook: การรันไม่เรียงลำดับ, state ที่ซ่อนอยู่ และหน่วยความจำรั่ว

## ปัญหา (The Problem)

เปเปอร์ AI, tutorial และการแข่งขัน Kaggle ทุกงานใช้ Jupyter notebook มันให้คุณรันโค้ดทีละส่วน เห็น output ทันทีใต้โค้ด ผสมโค้ดกับคำอธิบาย และทดลองซ้ำได้เร็ว ถ้าพยายามเรียน AI โดยไม่ใช้ notebook ก็เหมือนทำการบ้านคณิตศาสตร์โดยไม่มีกระดาษทด

แต่ notebook มีกับดักจริง ๆ คนใช้มันกับทุกอย่าง รวมถึงงานที่มันทำได้แย่มาก การรู้ว่าเมื่อไรควรใช้ notebook และเมื่อไรควรใช้สคริปต์ จะช่วยให้คุณไม่ต้องเจอฝันร้ายตอน debug ภายหลัง

## แนวคิด (The Concept)

notebook คือรายการของ cell แต่ละ cell เป็นได้ทั้งโค้ดหรือข้อความ

```mermaid
graph TD
    A["**Markdown Cell**\n# My Experiment\nTesting learning rate 0.01"] --> B["**Code Cell** ► Run\nmodel.fit(X, y, lr=0.01)\n---\nOutput: loss = 0.342"]
    B --> C["**Code Cell** ► Run\nplt.plot(losses)\n---\nOutput: inline plot"]
```

kernel คือโปรเซส Python ที่รันอยู่เบื้องหลัง เมื่อคุณรัน cell โค้ดจะถูกส่งไปที่ kernel ซึ่งรันแล้วส่งผลลัพธ์กลับมา ทุก cell ใช้ kernel ตัวเดียวกัน ตัวแปรจึงคงอยู่ข้าม cell

```mermaid
graph LR
    A[Notebook UI] <--> B[Kernel\nPython process]
    B --> C[Keeps variables in memory]
    B --> D[Runs cells in whatever order you click]
    B --> E[Dies when you restart it]
```

ส่วนที่ว่า "รันตามลำดับที่คุณคลิก" เป็นทั้งพลังพิเศษและกับดักที่ทำร้ายตัวเองได้

```figure
s0-cell-order
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: เลือกหน้าจอที่จะใช้

มีสามทางเลือก แต่ใช้ไฟล์รูปแบบเดียวกัน:

| หน้าจอ | ติดตั้ง | เหมาะกับ |
|-----------|---------|----------|
| JupyterLab | `pip install jupyterlab` แล้ว `jupyter lab` | ประสบการณ์แบบ IDE เต็มรูปแบบ หลายแท็บ มีตัวเปิดไฟล์และ terminal |
| Jupyter Notebook | `pip install notebook` แล้ว `jupyter notebook` | เรียบง่าย เบา เปิดทีละ notebook |
| VS Code | ติดตั้ง extension "Jupyter" | อยู่ใน editor ที่ใช้อยู่แล้ว เชื่อมกับ git และ debug ได้ |

ทั้งสามอ่านและเขียนไฟล์ `.ipynb` แบบเดียวกัน เลือกตัวที่ชอบได้เลย ในงาน AI นิยมใช้ JupyterLab มากที่สุด

```bash
pip install jupyterlab
jupyter lab
```

### ขั้นที่ 2: คีย์ลัดที่ควรรู้

คุณทำงานในสองโหมด กด `Escape` เพื่อเข้า command mode (แถบสีน้ำเงินทางซ้าย) และ `Enter` เพื่อเข้า edit mode (แถบสีเขียว)

**Command mode (ใช้บ่อยที่สุด):**

| คีย์ | การทำงาน |
|-----|--------|
| `Shift+Enter` | รัน cell แล้วไป cell ถัดไป |
| `A` | แทรก cell ด้านบน |
| `B` | แทรก cell ด้านล่าง |
| `DD` | ลบ cell |
| `M` | เปลี่ยนเป็น markdown |
| `Y` | เปลี่ยนเป็นโค้ด |
| `Z` | ย้อนการทำงานกับ cell |
| `Ctrl+Shift+H` | แสดงคีย์ลัดทั้งหมด |

**Edit mode:**

| คีย์ | การทำงาน |
|-----|--------|
| `Tab` | เติมคำอัตโนมัติ |
| `Shift+Tab` | แสดง signature ของฟังก์ชัน |
| `Ctrl+/` | เปิด/ปิด comment |

`Shift+Enter` คือคีย์ที่คุณจะกดเป็นพันครั้งต่อวัน ให้จำอันนี้ก่อน

### ขั้นที่ 3: ประเภทของ cell

**Code cell** รัน Python และแสดง output:

```python
import numpy as np
data = np.random.randn(1000)
data.mean(), data.std()
```

Output: `(0.0032, 0.9987)`

**Markdown cell** แสดงข้อความที่จัดรูปแบบแล้ว ใช้บันทึกว่าคุณกำลังทำอะไรและทำไปเพื่ออะไร รองรับหัวข้อ ตัวหนา ตัวเอียง สมการ LaTeX (`$E = mc^2$`) ตาราง และรูปภาพ

### ขั้นที่ 4: Magic command

คำสั่งเหล่านี้ไม่ใช่ Python แต่เป็นคำสั่งเฉพาะของ Jupyter ที่ขึ้นต้นด้วย `%` (line magic) หรือ `%%` (cell magic)

**จับเวลาโค้ด:**

```python
%timeit np.random.randn(10000)
```

Output: `45.2 us +/- 1.3 us per loop`

```python
%%time
model.fit(X_train, y_train, epochs=10)
```

Output: `Wall time: 2.34 s`

`%timeit` รันโค้ดหลายครั้งแล้วหาค่าเฉลี่ย ส่วน `%%time` รันครั้งเดียว ใช้ `%timeit` กับ microbenchmark และใช้ `%%time` กับการเทรน

**เปิดการแสดงกราฟใน notebook:**

```python
%matplotlib inline
```

จากนี้ทุก `plt.plot()` หรือ `plt.show()` จะแสดงผลใน notebook โดยตรง

**ติดตั้ง package โดยไม่ต้องออกจาก notebook:**

```python
!pip install scikit-learn
```

prefix `!` ใช้รันคำสั่ง shell อะไรก็ได้

**ตรวจ environment variable:**

```python
%env CUDA_VISIBLE_DEVICES
```

### ขั้นที่ 5: แสดง output แบบ rich ใน notebook

notebook แสดงค่าของ expression สุดท้ายใน cell ให้อัตโนมัติ แต่คุณควบคุมได้:

```python
import pandas as pd

df = pd.DataFrame({
    "model": ["Linear", "Random Forest", "Neural Net"],
    "accuracy": [0.72, 0.89, 0.94],
    "training_time": [0.1, 2.3, 45.6]
})
df
```

ผลที่ได้คือตาราง HTML ที่จัดรูปแบบแล้ว ไม่ใช่ข้อความดิบ กราฟก็เช่นกัน:

```python
import matplotlib.pyplot as plt

plt.figure(figsize=(8, 4))
plt.plot([1, 2, 3, 4], [1, 4, 2, 3])
plt.title("Inline Plot")
plt.show()
```

กราฟจะขึ้นอยู่ใต้ cell ทันที นี่คือเหตุผลที่ notebook ครองงาน AI คุณเห็นข้อมูล กราฟ และโค้ดไปพร้อมกัน

สำหรับรูปภาพ:

```python
from IPython.display import Image, display
display(Image(filename="architecture.png"))
```

### ขั้นที่ 6: Google Colab

Colab คือ Jupyter notebook ฟรีบนคลาวด์ มี GPU มีไลบรารีติดตั้งไว้แล้ว และเชื่อมกับ Google Drive ได้ ไม่ต้องตั้งค่าอะไร

1. ไปที่ [colab.research.google.com](https://colab.research.google.com)
2. อัปโหลดไฟล์ `.ipynb` ใดก็ได้จากหลักสูตรนี้
3. Runtime > Change runtime type > T4 GPU (ฟรี)

ความต่างของ Colab กับ Jupyter ในเครื่อง:
- ไฟล์ไม่คงอยู่ข้าม session (ให้บันทึกลง Drive หรือดาวน์โหลดไว้)
- ติดตั้งไว้แล้ว: numpy, pandas, matplotlib, torch, tensorflow, sklearn
- ใช้ `from google.colab import files` เพื่ออัปโหลด/ดาวน์โหลดไฟล์
- ใช้ `from google.colab import drive; drive.mount('/content/drive')` เพื่อเก็บข้อมูลถาวร
- session จะหมดเวลาหลังไม่มีการใช้งาน 90 นาที (แบบฟรี)

## นำไปใช้ (Use It)

### Notebook กับสคริปต์: ใช้อันไหนเมื่อไร

| ใช้ notebook สำหรับ | ใช้สคริปต์สำหรับ |
|-------------------|-----------------|
| สำรวจ dataset | pipeline การเทรน |
| สร้างต้นแบบโมเดล | ฟังก์ชันอรรถประโยชน์ที่ใช้ซ้ำได้ |
| แสดงผลลัพธ์เป็นภาพ | อะไรก็ตามที่มี `if __name__` |
| อธิบายงานของคุณ | โค้ดที่รันตามกำหนดเวลา |
| การทดลองแบบเร็ว ๆ | โค้ด production |
| แบบฝึกหัดในหลักสูตร | package และไลบรารี |

หลักคือ **สำรวจใน notebook ส่งมอบเป็นสคริปต์**

ขั้นตอนที่พบบ่อยในงาน AI:
1. สำรวจข้อมูลใน notebook
2. สร้างต้นแบบโมเดลใน notebook
3. เมื่อใช้ได้แล้ว ย้ายโค้ดไปไว้ในไฟล์ `.py`
4. import ไฟล์ `.py` เหล่านั้นกลับเข้า notebook เพื่อทดลองต่อ

### กับดักที่พบบ่อย

**การรันไม่เรียงลำดับ** คุณรัน cell 5 แล้ว cell 2 แล้ว cell 7 notebook ใช้ได้ในเครื่องคุณ แต่พังเมื่อคนอื่นรันจากบนลงล่าง วิธีแก้: ใช้ Kernel > Restart & Run All ก่อนแชร์

**State ที่ซ่อนอยู่** คุณลบ cell ไปแล้ว แต่ตัวแปรที่ cell นั้นสร้างยังอยู่ในหน่วยความจำ notebook ดูสะอาด แต่ยังพึ่ง cell ผีอยู่ วิธีแก้: restart kernel เป็นประจำ

**หน่วยความจำรั่ว** โหลด dataset ขนาด 4GB เทรนโมเดล แล้วโหลด dataset อีกชุด ไม่มีอะไรถูกคืนหน่วยความจำเลย วิธีแก้: `del variable_name` และ `gc.collect()` หรือ restart kernel

## ส่งมอบ (Ship It)

บทเรียนนี้ได้:
- `outputs/prompt-notebook-helper.md` สำหรับ debug ปัญหาของ notebook

## แบบฝึกหัด (Exercises)

1. เปิด JupyterLab สร้าง notebook แล้วใช้ `%timeit` เปรียบเทียบ list comprehension กับ numpy ในการสร้างอาร์เรย์ตัวเลขสุ่ม 100,000 ตัว
2. สร้าง notebook ที่มีทั้ง markdown cell และ code cell ซึ่งโหลด CSV แสดง dataframe และพล็อตกราฟ จากนั้นใช้ Kernel > Restart & Run All เพื่อยืนยันว่ารันจากบนลงล่างได้
3. นำโค้ดจาก `code/notebook_tips.py` ไปวางใน notebook บน Colab แล้วรันด้วย GPU ฟรี

### คำใบ้ (Hints)

**แบบฝึกหัดที่ 1.** เปิด JupyterLab ด้วย `jupyter lab` แล้วใส่แต่ละแบบไว้ใน cell ของตัวเองที่ขึ้นต้นด้วย `%timeit` ใช้ขนาด 100,000 เท่ากันทั้งสอง cell เพื่อให้เวลาทั้งสองวัดงานเดียวกัน

**แบบฝึกหัดที่ 2.** ใช้ `pd.read_csv` โหลดข้อมูล แสดง dataframe เป็นบรรทัดสุดท้ายของ cell และพล็อตด้วย `df.plot()` หรือ matplotlib หลัง Kernel > Restart & Run All ทุก cell ต้องมีตัวเลขในตัวนับการรัน และต้องไม่มี cell ใดแสดง error

**แบบฝึกหัดที่ 3.** ใน Colab ให้เลือก Runtime > Change runtime type > GPU ก่อนวางโค้ด ถือว่ารันถูกต้องเมื่อทุกฟังก์ชันใน `code/notebook_tips.py` พิมพ์ส่วนของตัวเองออกมา และ `torch.cuda.is_available()` คืนค่า `True` ใน cell

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนทั่วไปเรียกว่า | ความหมายจริง |
|------|----------------|----------------------|
| Kernel | "ตัวที่รันโค้ดของฉัน" | โปรเซส Python แยกต่างหากที่รัน cell และเก็บตัวแปรไว้ในหน่วยความจำ |
| Cell | "บล็อกโค้ด" | หน่วยใน notebook ที่รันได้อิสระ เป็นได้ทั้งโค้ดหรือ markdown |
| Magic command | "ทริกของ Jupyter" | คำสั่งพิเศษที่ขึ้นต้นด้วย `%` หรือ `%%` ใช้ควบคุมสภาพแวดล้อมของ notebook |
| `.ipynb` | "ไฟล์ notebook" | ไฟล์ JSON ที่เก็บ cell, output และ metadata ย่อมาจาก IPython Notebook |

## อ่านเพิ่มเติม (Further Reading)

- [JupyterLab Docs](https://jupyterlab.readthedocs.io/) สำหรับความสามารถทั้งหมด
- [Google Colab FAQ](https://research.google.com/colaboratory/faq.html) สำหรับข้อจำกัดและความสามารถเฉพาะของ Colab
- [28 Jupyter Notebook Tips](https://www.dataquest.io/blog/jupyter-notebook-tips-tricks-shortcuts/) สำหรับคีย์ลัดของผู้ใช้ระดับสูง
