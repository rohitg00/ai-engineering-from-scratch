# SAM 3 และ Open-Vocabulary Segmentation (SAM 3 & Open-Vocabulary Segmentation)

> ให้โมเดลรับ text prompt กับรูปภาพ แล้วได้ mask ของทุกวัตถุที่ตรงกัน SAM 3 ทำให้สิ่งนี้เกิดขึ้นได้ในการ forward pass เดียว

**Type:** Use + Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 07 (U-Net), Phase 4 Lesson 08 (Mask R-CNN), Phase 4 Lesson 18 (CLIP)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง SAM (รับเฉพาะ visual prompt), Grounded SAM / SAM 2 (detector + SAM) และ SAM 3 (รับ text prompt โดยตรงผ่าน Promptable Concept Segmentation)
- อธิบายสถาปัตยกรรมของ SAM 3: shared backbone + image detector + video tracker แบบ memory-based + presence head + การแยก detector กับ tracker ออกจากกัน
- ใช้การรวม Hugging Face `transformers` ของ SAM 3 สำหรับการ detect, segment และ track วิดีโอด้วย text prompt
- เลือกระหว่าง SAM 3, Grounded SAM 2, YOLO-World และ SAM-MI ตาม latency, ความซับซ้อนของ concept และเป้าหมายการ deploy

## ปัญหา (The Problem)

SAM ปี 2023 รับได้เฉพาะ visual prompt คุณต้องคลิกจุดหรือวาดกรอบ แล้วมันจะคืน mask ถ้าต้องการ "หาส้มทั้งหมดในภาพนี้" คุณต้องใช้ detector (Grounding DINO) เพื่อสร้างกรอบก่อน จากนั้นจึงใช้ SAM segment ทีละกรอบ Grounded SAM ทำให้สิ่งนี้กลายเป็น pipeline ได้ แต่มันเป็นการต่อกันของสองโมเดลที่ถูก freeze ไว้ ซึ่งข้อผิดพลาดสะสมเป็นเรื่องหลีกเลี่ยงไม่ได้

SAM 3 (Meta, พ.ย. 2025, ICLR 2026) ยุบการต่อกันนี้ให้เหลือขั้นตอนเดียว มันรับ noun phrase สั้น ๆ หรือ image exemplar เป็น prompt แล้วคืน mask และ instance ID ของทุกวัตถุที่ตรงกันในการ forward pass เดียว นี่คือ **Promptable Concept Segmentation (PCS)** เมื่อรวมกับการอัปเดต Object Multiplex (SAM 3.1) เดือนมีนาคม 2026 โมเดลก็สามารถ track หลาย instance ของ concept เดียวกันในวิดีโอได้อย่างมีประสิทธิภาพ

บทเรียนนี้พูดถึงการเปลี่ยนแปลงเชิงโครงสร้างที่สิ่งนี้หมายถึง งาน 2D segmentation, detection และ text-image grounding ถูกรวมเข้าเป็นโมเดลเดียวแล้ว คำถามในการใช้งานจริงจึงไม่ใช่ "ควรต่อ pipeline อันไหน" อีกต่อไป แต่เป็น "โมเดล promptable ตัวไหนที่จัดการ use case ของฉันได้ตั้งแต่ต้นจนจบ"

## แนวคิด (The Concept)

### สามรุ่นของ segmentation

```mermaid
flowchart LR
    subgraph SAM1["SAM (2023)"]
        A1["Image + point/box prompt"] --> A2["ViT encoder"] --> A3["Mask decoder"]
        A3 --> A4["Mask for that prompt"]
    end
    subgraph GSAM2["Grounded SAM 2 (2024)"]
        B1["Text"] --> B2["Grounding DINO"] --> B3["Boxes"] --> B4["SAM 2"] --> B5["Masks + tracking"]
        B6["Image"] --> B2
        B6 --> B4
    end
    subgraph SAM3["SAM 3 (2025)"]
        C1["Text OR image exemplar"] --> C2["Shared backbone"]
        C3["Image"] --> C2
        C2 --> C4["Image detector + memory tracker<br/>+ presence head"]
        C4 --> C5["All matching masks<br/>+ instance IDs"]
    end

    style SAM1 fill:#e5e7eb,stroke:#6b7280
    style GSAM2 fill:#fef3c7,stroke:#d97706
    style SAM3 fill:#dcfce7,stroke:#16a34a
```

### Promptable Concept Segmentation

"concept prompt" คือ noun phrase สั้น ๆ (`"yellow school bus"`, `"striped red umbrella"`, `"hand holding a mug"`) หรือ image exemplar โมเดลจะคืน segmentation mask ของทุก instance ในภาพที่ตรงกับ concept นั้น พร้อม instance ID ที่ไม่ซ้ำกันสำหรับแต่ละรายการที่ตรง

สิ่งนี้แตกต่างจาก SAM แบบ visual-prompt ดั้งเดิมในสามด้าน:

1. ไม่ต้อง prompt ทีละ instance — text prompt เดียวคืนผลลัพธ์ทั้งหมดที่ตรง
2. Open-vocabulary — concept อะไรก็ได้ที่อธิบายด้วยภาษาธรรมชาติได้
3. คืนหลาย instance พร้อมกัน แทนที่จะคืนหนึ่ง mask ต่อหนึ่ง prompt

### ส่วนประกอบหลักของสถาปัตยกรรม

- **Shared backbone** — ViT ตัวเดียวประมวลผลภาพ ทั้ง detector head และ memory-based tracker อ่านข้อมูลจากตรงนี้
- **Presence head** — ทำนายว่า concept มีอยู่ในภาพหรือไม่ แยก "มีสิ่งนี้อยู่ไหม?" ออกจาก "มันอยู่ตรงไหน?" ลด false positive กับ concept ที่ไม่มีอยู่จริง
- **Decoupled detector-tracker** — การ detect ระดับภาพและการ track ระดับวิดีโอใช้ head แยกกัน เพื่อไม่ให้รบกวนกัน
- **Memory bank** — เก็บ feature ของแต่ละ instance ข้ามเฟรมสำหรับการ track วิดีโอ (กลไกเดียวกับที่ SAM 2 ใช้)

### การเทรนในระดับใหญ่

SAM 3 ถูกเทรนด้วย **concept ที่ไม่ซ้ำกัน 4 ล้านรายการ** ที่สร้างจาก data engine ซึ่งทำ annotation และแก้ไขแบบวนซ้ำด้วย AI กับการตรวจสอบโดยมนุษย์ benchmark ใหม่ **SA-CO** มี concept ที่ไม่ซ้ำกัน 270K รายการ ใหญ่กว่า benchmark ก่อนหน้า 50 เท่า SAM 3 ทำได้ 75-80% ของประสิทธิภาพมนุษย์บน SA-CO และทำได้เป็นสองเท่าของระบบที่มีอยู่บน image + video PCS

### SAM 3.1 Object Multiplex

การอัปเดตเดือนมีนาคม 2026: **Object Multiplex** นำกลไก shared-memory มาใช้สำหรับการ track หลาย instance ของ concept เดียวกันพร้อมกัน ก่อนหน้านี้การ track N instance หมายถึง memory bank แยกกัน N ชุด Multiplex รวมทั้งหมดเป็น shared memory เดียวที่มี query ของแต่ละ instance ผลคือการ track หลายวัตถุเร็วขึ้นอย่างมาก โดยไม่เสียความแม่นยำ

### Grounded SAM ยังสำคัญตรงไหนในปี 2026

- เมื่อคุณต้องการสลับ open-vocabulary detector เฉพาะตัว (DINO-X, Florence-2)
- เมื่อ license ของ SAM 3 (ต้องขอสิทธิ์บน HF) เป็นอุปสรรค
- เมื่อคุณต้องการควบคุม detector threshold ได้มากกว่าที่ SAM 3 เปิดให้
- สำหรับงานวิจัยหรือ ablation ของ detector component

Pipeline แบบโมดูลาร์ยังมีที่ยืน แต่สำหรับงาน production ส่วนใหญ่ SAM 3 คือคำตอบที่ง่ายกว่า

### YOLO-World กับ SAM 3

- **YOLO-World** — open-vocabulary detector อย่างเดียว (ไม่มี mask) เรียลไทม์ เหมาะที่สุดเมื่อคุณต้องการกรอบที่ fps สูง
- **SAM 3** — segmentation และ tracking ครบ ช้ากว่าแต่ output ละเอียดกว่า

การแบ่งงานใน production: ใช้ YOLO-World สำหรับ pipeline detection อย่างเดียวที่ต้องการความเร็ว (เช่น robotics navigation, dashboard ที่ต้องอัปเดตเร็ว) และใช้ SAM 3 สำหรับทุกอย่างที่ต้องการ mask หรือ tracking

### ประสิทธิภาพของ SAM-MI

SAM-MI (2025-2026) แก้ปัญหาคอขวดของ decoder ใน SAM แนวคิดหลักคือ:

- **Sparse point prompting** — ใช้จุดที่เลือกมาอย่างดีไม่กี่จุดแทน prompt แบบหนาแน่น ลดการเรียก decoder ได้ 96%
- **Shallow mask aggregation** — รวมการทำนาย mask ที่หยาบเข้าเป็น mask เดียวที่คมชัดขึ้น
- **Decoupled mask injection** — decoder รับ feature ของ mask ที่คำนวณไว้แล้ว แทนที่จะรันใหม่

ผลลัพธ์คือเร็วขึ้นประมาณ 1.6 เท่าเมื่อเทียบกับ Grounded-SAM บน open-vocabulary benchmark

### รูปแบบ output ของโมเดลทั้งสาม

ทั้งสามคืนโครงสร้างโดยรวมแบบเดียวกัน (boxes + labels + scores + masks + IDs) ซึ่งมีประโยชน์ เพราะ pipeline ปลายทางของคุณไม่ต้องแยกการทำงานตามโมเดลที่รัน

```figure
cv3-open-vocab
```

## เขียนเอง (Build It)

### ขั้นที่ 1: การสร้าง prompt

เขียน helper ที่แปลงประโยคของผู้ใช้เป็นรายการ concept prompt ของ SAM 3 นี่คือจุดเชื่อมระหว่าง "สิ่งที่ผู้ใช้พิมพ์" กับ "สิ่งที่โมเดลรับเข้าไป"

```python
def split_concepts(sentence):
    """
    Heuristic splitter for multi-concept prompts.
    Returns list of short noun phrases.
    """
    for sep in [",", ";", "and", "or", "&"]:
        if sep in sentence:
            parts = [p.strip() for p in sentence.replace("and ", ",").split(",")]
            return [p for p in parts if p]
    return [sentence.strip()]

print(split_concepts("cats, dogs and balloons"))
```

SAM 3 รับหนึ่ง concept ต่อ forward pass หากเป็นคำถามหลาย concept ให้วนลูปหรือ batch ไปทีละตัว

### ขั้นที่ 2: helper สำหรับ post-processing

แปลง output ดิบของ SAM 3 ให้เป็นรายการ detection ที่สะอาดซึ่งตรงกับ contract ของ pipeline ใน Phase 4 Lesson 16 ของเรา

```python
from dataclasses import dataclass
from typing import List

@dataclass
class ConceptDetection:
    concept: str
    instance_id: int
    box: tuple          # (x1, y1, x2, y2)
    score: float
    mask_rle: str       # run-length encoded


def rle_encode(binary_mask):
    flat = binary_mask.flatten().astype("uint8")
    runs = []
    prev, count = flat[0], 0
    for v in flat:
        if v == prev:
            count += 1
        else:
            runs.append((int(prev), count))
            prev, count = v, 1
    runs.append((int(prev), count))
    return ";".join(f"{v}x{c}" for v, c in runs)
```

RLE ทำให้ payload ของ response มีขนาดเล็ก แม้จะมี mask ความละเอียดสูงจำนวนมาก รูปแบบเดียวกันนี้ใช้ได้กับ SAM 2, SAM 3 และ Grounded SAM 2

### ขั้นที่ 3: อินเทอร์เฟซ segmentation แบบ open-vocab ที่รวมเป็นหนึ่ง

ห่อ backend ที่คุณมี (SAM 3, Grounded SAM 2, YOLO-World + SAM 2) ไว้หลัง method เดียว โค้ดปลายทางของคุณจะไม่ต้องเปลี่ยนเมื่อ backend เปลี่ยน

```python
from abc import ABC, abstractmethod
import numpy as np

class OpenVocabSeg(ABC):
    @abstractmethod
    def detect(self, image: np.ndarray, concept: str) -> List[ConceptDetection]:
        ...


class StubOpenVocabSeg(OpenVocabSeg):
    """
    Deterministic stub used for pipeline testing when real models are not loaded.
    """
    def detect(self, image, concept):
        h, w = image.shape[:2]
        return [
            ConceptDetection(
                concept=concept,
                instance_id=0,
                box=(w * 0.2, h * 0.3, w * 0.5, h * 0.8),
                score=0.89,
                mask_rle="0x100;1x50;0x200",
            ),
            ConceptDetection(
                concept=concept,
                instance_id=1,
                box=(w * 0.55, h * 0.25, w * 0.85, h * 0.75),
                score=0.74,
                mask_rle="0x80;1x40;0x220",
            ),
        ]
```

subclass `SAM3OpenVocabSeg` จริงจะห่อ `transformers.Sam3Model` และ `Sam3Processor`

### ขั้นที่ 4: การใช้ Hugging Face SAM 3 (อ้างอิง)

สำหรับโมเดลจริง ให้ใช้การรวม `transformers` ของ Hugging Face:

```python
from transformers import Sam3Processor, Sam3Model
import torch

processor = Sam3Processor.from_pretrained("facebook/sam3")
model = Sam3Model.from_pretrained("facebook/sam3").eval()

inputs = processor(images=pil_image, return_tensors="pt")
inputs = processor.set_text_prompt(inputs, "yellow school bus")

with torch.no_grad():
    outputs = model(**inputs)

masks = processor.post_process_masks(
    outputs.masks, inputs.original_sizes, inputs.reshaped_input_sizes
)
boxes = outputs.boxes
scores = outputs.scores
```

prompt เดียว ได้ผลลัพธ์ทั้งหมดในการเรียกครั้งเดียว

### ขั้นที่ 5: วัดว่า Grounded SAM 2 ให้อะไรฟรี ๆ บ้าง

การ benchmark ตามความเป็นจริง: เกิดอะไรขึ้นเมื่อแทนที่ Grounded SAM 2 ด้วย SAM 3 ใน pipeline จริง?

- Latency: SAM 3 ประหยัดได้หนึ่ง forward pass (ไม่มี detector แยก) แต่ตัวโมเดลหนักกว่า โดยทั่วไปแทบไม่ต่างหรือเร็วขึ้นเล็กน้อย
- ความแม่นยำ: SAM 3 ดีกว่ามากกับ concept ที่หายากหรือซับซ้อน ("striped red umbrella") ใกล้เคียงกันกับ concept คำเดียวที่พบบ่อย
- ความยืดหยุ่น: Grounded SAM 2 ให้สลับ detector ได้ (DINO-X, Florence-2, Grounding DINO 1.5) ส่วน SAM 3 เป็นก้อนเดียว

สรุป: SAM 3 คือค่าเริ่มต้นสำหรับ open-vocab segmentation ในปี 2026 ส่วน Grounded SAM 2 ยังเป็นคำตอบที่ถูกต้องเมื่อคุณต้องการความยืดหยุ่นของ detector หรือเงื่อนไข license ที่ต่างออกไป

## นำไปใช้ (Use It)

รูปแบบการ deploy ใน production:

- **Real-time annotation** — SAM 3 + ฟีเจอร์ label-as-text-prompt ของ CVAT ผู้ทำ annotation เลือกชื่อ label แล้ว SAM 3 จะ pre-label ทุก instance ที่ตรง จากนั้นตรวจและแก้ไข
- **Video analytics** — SAM 3.1 Object Multiplex สำหรับ multi-object tracking ป้อนเฟรมให้ memory-based tracker
- **Robotics** — SAM 3 สำหรับ open-vocab manipulation ("pick up the red cup") ทำงานเป็น planning primitive
- **Medical imaging** — SAM 3 ที่ fine-tune กับ concept ทางการแพทย์ ต้องขอสิทธิ์เข้าถึงบน HF ก่อน

Ultralytics ห่อ SAM 3 ไว้ใน Python package ของตน:

```python
from ultralytics import SAM

model = SAM("sam3.pt")
results = model(image_path, prompts="yellow school bus")
```

interface เดียวกับ YOLO และ SAM 2

## ส่งมอบ (Ship It)

บทเรียนนี้สร้างสิ่งต่อไปนี้:

- `outputs/prompt-open-vocab-stack-picker.md` — prompt ที่เลือก SAM 3 / Grounded SAM 2 / YOLO-World / SAM-MI ตาม latency, ความซับซ้อนของ concept และ license
- `outputs/skill-concept-prompt-designer.md` — skill ที่แปลงประโยคของผู้ใช้เป็น concept prompt ของ SAM 3 ที่ถูกต้อง (การแยกประโยค, การแก้ความกำกวม, fallback)

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** รัน SAM 3 กับ 10 ภาพ โดยใช้ concept prompt ที่คุณเลือกเอง เปรียบเทียบกับ SAM 2 + Grounding DINO 1.5 บนภาพชุดเดียวกัน รายงานว่าแต่ละโมเดลพลาด concept ใดบ้าง
2. **(ปานกลาง)** สร้าง UI แบบ "click-to-include / click-to-exclude" บน SAM 3: text prompt คืน instance ที่เป็นตัวเลือก ผู้ใช้คลิกเลือกว่าตัวไหนนับเป็น positive ส่งออก concept set สุดท้ายเป็น JSON
3. **(ยาก)** Fine-tune SAM 3 กับ concept set ที่กำหนดเอง (เช่น อุปกรณ์อิเล็กทรอนิกส์ 5 ประเภท ประเภทละ 20 ภาพที่มี label) เปรียบเทียบกับ zero-shot SAM 3 บน test set เดียวกัน และวัดการปรับปรุง mask IoU
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Open-vocabulary segmentation | "Segment by text" | สร้าง mask สำหรับวัตถุที่อธิบายด้วยภาษาธรรมชาติ ไม่จำกัดอยู่กับชุด label ที่กำหนดไว้ตายตัว |
| PCS | "Promptable Concept Segmentation" | งานหลักของ SAM 3 เมื่อได้รับ noun phrase หรือ image exemplar จะ segment ทุก instance ที่ตรงกัน |
| Concept prompt | "The text input" | noun phrase สั้น ๆ หรือ image exemplar ไม่ใช่ประโยคเต็ม |
| Presence head | "Is it here?" | โมดูลของ SAM 3 ที่ตัดสินว่า concept นั้นมีอยู่ในภาพหรือไม่ ก่อนจะระบุตำแหน่ง |
| SA-CO | "SAM 3 benchmark" | benchmark สำหรับ open-vocabulary segmentation 270K concept ใหญ่กว่า benchmark open-vocab ก่อนหน้า 50 เท่า |
| Object Multiplex | "SAM 3.1 update" | การ tracking หลายวัตถุด้วย shared memory ติดตาม instance จำนวนมากพร้อมกันได้อย่างรวดเร็ว |
| Grounded SAM 2 | "Modular pipeline" | detector ต่อกับ SAM 2 แบบ cascade ยังมีประโยชน์เมื่อการเปลี่ยน detector สำคัญ |
| SAM-MI | "Efficient SAM variant" | Mask Injection ที่เร็วกว่า Grounded-SAM 1.6 เท่า |

## อ่านเพิ่มเติม (Further Reading)

- [SAM 3: Segment Anything with Concepts (arXiv 2511.16719)](https://arxiv.org/abs/2511.16719)
- [SAM 3.1 Object Multiplex (Meta AI, March 2026)](https://ai.meta.com/blog/segment-anything-model-3/)
- [หน้าโมเดล SAM 3 บน Hugging Face](https://huggingface.co/facebook/sam3)
- [บทเรียน Grounded SAM 2 (PyImageSearch)](https://pyimagesearch.com/2026/01/19/grounded-sam-2-from-open-set-detection-to-segmentation-and-tracking/)
- [เอกสาร Ultralytics SAM 3](https://docs.ultralytics.com/models/sam-3/)
- [SAM3-I: Instruction-aware SAM (arXiv 2512.04585)](https://arxiv.org/abs/2512.04585)
