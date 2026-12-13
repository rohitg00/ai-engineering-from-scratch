# สร้าง Vision Pipeline ที่สมบูรณ์ — โปรเจกต์ปิดท้าย (Build a Complete Vision Pipeline — Capstone)

> ระบบ vision ระดับ production คือห่วงโซ่ของโมเดลและกฎที่เชื่อมกันด้วย data contract ชิ้นส่วนทั้งหมดมีอยู่แล้วในเฟสนี้ โปรเจกต์ปิดท้ายนี้จะเชื่อมทุกอย่างเข้าด้วยกันตั้งแต่ต้นจนจบ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lessons 01-15
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ออกแบบ production vision pipeline ที่ตรวจจับ object, จำแนกประเภท และส่งผลลัพธ์เป็น JSON ที่มีโครงสร้าง โดยจัดการทุก failure path
- เชื่อม detector (Mask R-CNN หรือ YOLO), classifier (ConvNeXt-Tiny) และ data contract (Pydantic) เข้าด้วยกันใน service เดียว
- วัด benchmark ของ pipeline แบบ end-to-end และระบุ bottleneck ตัวแรก (มักเป็น preprocessing ตามด้วย detector)
- ปล่อยใช้งาน FastAPI service ขั้นต่ำที่รับการอัปโหลดรูปภาพ รัน pipeline และส่ง detection พร้อมผลการจำแนกประเภทกลับไป

## ปัญหา (The Problem)

Vision model แต่ละตัวมีประโยชน์ แต่ vision product คือห่วงโซ่ของโมเดลเหล่านั้น ตัวอย่างเช่น การตรวจสอบชั้นวางสินค้าในร้านค้าปลีกคือ detector ร่วมกับ product classifier ร่วมกับ pipeline อ่านราคาด้วย OCR ระบบขับขี่อัตโนมัติคือ 2D detector ร่วมกับ 3D detector ร่วมกับ segmenter ร่วมกับ tracker ร่วมกับ planner การคัดกรองทางการแพทย์เบื้องต้นคือ segmenter ร่วมกับ region classifier ร่วมกับ UI สำหรับแพทย์

การเชื่อมห่วงโซ่เหล่านี้คือส่วนที่แยก ML prototype ออกจาก product ทุก interface ระหว่างโมเดลคือจุดใหม่ที่อาจเกิดบั๊ก ทุกการแปลงพิกัด ทุกการ normalization ทุกการ resize mask คือจุดที่อาจล้มเหลวแบบเงียบได้ pipeline จะแข็งแรงได้เท่ากับ interface ที่อ่อนที่สุด

โปรเจกต์ปิดท้ายนี้ตั้งค่า pipeline ขั้นต่ำที่ใช้งานได้: การตรวจจับ + การจำแนกประเภท + ผลลัพธ์แบบมีโครงสร้าง + serving layer ทุกอย่างอื่นในเฟส 4 จะต่อเข้ากับโครงร่างนี้ ไม่ว่าจะเป็นการสลับ Mask R-CNN เป็น YOLOv8, การเพิ่ม OCR head, การเพิ่ม segmentation branch หรือการเพิ่ม tracker สถาปัตยกรรมยังคงที่ และส่วนประกอบเปลี่ยนได้

## แนวคิด (The Concept)

### Pipeline

```mermaid
flowchart LR
    REQ["HTTP request<br/>+ image bytes"] --> LOAD["Decode<br/>+ preprocess"]
    LOAD --> DET["Detector<br/>(YOLO / Mask R-CNN)"]
    DET --> CROP["Crop + resize<br/>each detection"]
    CROP --> CLS["Classifier<br/>(ConvNeXt-Tiny)"]
    CLS --> AGG["Aggregate<br/>detections + classes"]
    AGG --> SCHEMA["Pydantic<br/>validation"]
    SCHEMA --> RESP["JSON response"]

    REQ -.->|error| RESP

    style DET fill:#fef3c7,stroke:#d97706
    style CLS fill:#dbeafe,stroke:#2563eb
    style SCHEMA fill:#dcfce7,stroke:#16a34a
```

มีเจ็ดขั้นตอน สองขั้นตอนของโมเดลมีค่าใช้จ่ายสูง ส่วนอีกห้าขั้นตอนคือจุดที่บั๊กซ่อนอยู่

### Data contract ด้วย Pydantic

ทุกขอบเขตของโมเดลจะกลายเป็น object ที่มี type กำกับ ซึ่งทำให้ความล้มเหลวแบบเงียบกลายเป็นความล้มเหลวที่เห็นชัด

```
Detection(
    box: tuple[float, float, float, float],   # (x1, y1, x2, y2), absolute pixels
    score: float,                              # [0, 1]
    class_id: int,                             # from detector's label map
    mask_rle: Optional[str],                   # RLE string if present
)

PipelineResult(
    image_id: str,
    detections: list[Detection],
    classifications: list[Classification],
    inference_ms: float,
)
```

เมื่อ detector คืนค่ากล่องในรูปแบบ `(cx, cy, w, h)` แทนที่จะเป็น `(x1, y1, x2, y2)` การ validate ของ Pydantic จะล้มเหลวที่ขอบเขตทันที คุณจะรู้ปัญหาทันที แทนที่จะต้องไล่ดีบักจาก crop ด้านล่างที่คืนค่า region ว่างเปล่าโดยไม่มีการแจ้งเตือน

### เวลาหน่วงไปอยู่ที่ไหน

มีสามข้อเท็จจริงที่เป็นจริงแทบทุก vision pipeline:

1. **Preprocessing มักเป็นส่วนที่กินเวลามากที่สุดส่วนเดียว** การ decode JPEG, การแปลง color space, การ resize ทั้งหมดนี้ใช้ CPU และมักถูกลืม
2. **Detector ครองเวลา GPU** 70-90% ของเวลา GPU อยู่ที่ forward pass ของการตรวจจับ
3. **Postprocessing (NMS, การ encode/decode RLE) มีต้นทุนต่ำบน GPU แต่มีต้นทุนสูงบน CPU** ให้โปรไฟล์ด้วยเป้าหมายจริงเสมอ

การรู้การกระจายของเวลาคือสิ่งที่ทำให้การ optimization กลายเป็นรายการที่จัดลำดับความสำคัญได้

### รูปแบบความล้มเหลว

- **Detection ว่าง** — คืนลิสต์ว่าง อย่า crash และบันทึก log
- **กล่องที่ออกนอกขอบเขต** — clamp ให้อยู่ในขนาดรูปภาพก่อนทำการ crop
- **Crop ขนาดเล็กเกินไป** — ข้ามการจำแนกประเภทสำหรับกล่องที่เล็กกว่า input ขั้นต่ำของ classifier
- **การอัปโหลดที่เสียหาย** — ตอบกลับ 400 พร้อม error code ที่ระบุชัดเจน ไม่ใช่ 500
- **โหลดโมเดลล้มเหลว** — ให้ล้มเหลวตอน service เริ่มทำงาน ไม่ใช่ตอน request แรก

pipeline ระดับ production จัดการแต่ละกรณีเหล่านี้ได้โดยไม่ต้องเขียน `try/except` ทั่วไปที่ซ่อนความล้มเหลวไว้ ทุกความล้มเหลวได้รับ code ที่มีชื่อและการตอบกลับของตัวเอง

### Batching

Production service ให้บริการ client หลายราย การ batch detection และ classification ข้าม request ช่วยเพิ่ม throughput ได้หลายเท่า ข้อแลกเปลี่ยนคือเวลาหน่วงที่เพิ่มขึ้นจากการรอให้ batch เต็ม การตั้งค่าทั่วไปคือรวบรวม request ได้สูงสุด 20ms แล้วนำมาประมวลผลเป็น batch และกระจายผลตอบกลับ `torchserve` และ `triton` ทำงานนี้ได้โดยธรรมชาติ ส่วน service ขนาดเล็กที่โหลดคาดเดาได้มักเขียน micro-batcher ขึ้นเอง

```figure
v4-vision-pipeline
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Data contract

```python
from pydantic import BaseModel, Field
from typing import List, Optional, Tuple

class Detection(BaseModel):
    box: Tuple[float, float, float, float]
    score: float = Field(ge=0, le=1)
    class_id: int = Field(ge=0)
    mask_rle: Optional[str] = None


class Classification(BaseModel):
    detection_index: int
    class_id: int
    class_name: str
    score: float = Field(ge=0, le=1)


class PipelineResult(BaseModel):
    image_id: str
    detections: List[Detection]
    classifications: List[Classification]
    inference_ms: float
```

โค้ดห้าวินาทีช่วยประหยัดเวลาดีบักได้หนึ่งชั่วโมงใน pipeline จริงจังทุกตัว

### ขั้นที่ 2: Pipeline class ขั้นต่ำ

```python
import time
import numpy as np
import torch
from PIL import Image

class VisionPipeline:
    def __init__(self, detector, classifier, class_names,
                 device="cpu", min_crop=32):
        self.detector = detector.to(device).eval()
        self.classifier = classifier.to(device).eval()
        self.class_names = class_names
        self.device = device
        self.min_crop = min_crop

    def preprocess(self, image):
        """
        image: PIL.Image or np.ndarray (H, W, 3) uint8
        returns: CHW float tensor on device
        """
        if isinstance(image, Image.Image):
            image = np.asarray(image.convert("RGB"))
        tensor = torch.from_numpy(image).permute(2, 0, 1).float() / 255.0
        return tensor.to(self.device)

    @torch.no_grad()
    def detect(self, image_tensor):
        return self.detector([image_tensor])[0]

    @torch.no_grad()
    def classify(self, crops):
        if len(crops) == 0:
            return []
        batch = torch.stack(crops).to(self.device)
        logits = self.classifier(batch)
        probs = logits.softmax(-1)
        scores, cls = probs.max(-1)
        return list(zip(cls.tolist(), scores.tolist()))

    def run(self, image, image_id="anonymous"):
        t0 = time.perf_counter()
        tensor = self.preprocess(image)
        det = self.detect(tensor)

        crops = []
        detections = []
        valid_indices = []
        for i, (box, score, cls) in enumerate(zip(det["boxes"], det["scores"], det["labels"])):
            x1, y1, x2, y2 = [max(0, int(b)) for b in box.tolist()]
            x2 = min(x2, tensor.shape[-1])
            y2 = min(y2, tensor.shape[-2])
            detections.append(Detection(
                box=(x1, y1, x2, y2),
                score=float(score),
                class_id=int(cls),
            ))
            if (x2 - x1) < self.min_crop or (y2 - y1) < self.min_crop:
                continue
            crop = tensor[:, y1:y2, x1:x2]
            crop = torch.nn.functional.interpolate(
                crop.unsqueeze(0),
                size=(224, 224),
                mode="bilinear",
                align_corners=False,
            )[0]
            crops.append(crop)
            valid_indices.append(i)

        class_preds = self.classify(crops)

        classifications = []
        for valid_idx, (cls_id, cls_score) in zip(valid_indices, class_preds):
            classifications.append(Classification(
                detection_index=valid_idx,
                class_id=int(cls_id),
                class_name=self.class_names[cls_id],
                score=float(cls_score),
            ))

        return PipelineResult(
            image_id=image_id,
            detections=detections,
            classifications=classifications,
            inference_ms=(time.perf_counter() - t0) * 1000,
        )
```

ทุก interface มี type กำกับ ทุก failure path มีการตัดสินใจจัดการที่ชัดเจน

### ขั้นที่ 3: เชื่อม detector และ classifier

```python
from torchvision.models.detection import maskrcnn_resnet50_fpn_v2
from torchvision.models import convnext_tiny

# Use ImageNet-pretrained weights for a realistic pipeline without training
detector = maskrcnn_resnet50_fpn_v2(weights="DEFAULT")
classifier = convnext_tiny(weights="DEFAULT")
class_names = [f"imagenet_class_{i}" for i in range(1000)]

pipe = VisionPipeline(detector, classifier, class_names)

# Smoke test with a synthetic image
test_image = (np.random.rand(400, 600, 3) * 255).astype(np.uint8)
result = pipe.run(test_image, image_id="demo")
print(result.model_dump_json(indent=2)[:500])
```

### ขั้นที่ 4: FastAPI service

```python
from fastapi import FastAPI, UploadFile, HTTPException
from io import BytesIO

app = FastAPI()
pipe = None  # initialised on startup

@app.on_event("startup")
def load():
    global pipe
    detector = maskrcnn_resnet50_fpn_v2(weights="DEFAULT").eval()
    classifier = convnext_tiny(weights="DEFAULT").eval()
    pipe = VisionPipeline(detector, classifier, class_names=[f"c{i}" for i in range(1000)])

@app.post("/detect")
async def detect_endpoint(file: UploadFile):
    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=400, detail="unsupported image type")
    data = await file.read()
    try:
        img = Image.open(BytesIO(data)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="cannot decode image")
    result = pipe.run(img, image_id=file.filename or "upload")
    return result.model_dump()
```

รันด้วย `uvicorn main:app --host 0.0.0.0 --port 8000` ทดสอบด้วย `curl -F 'file=@dog.jpg' http://localhost:8000/detect`

### ขั้นที่ 5: Benchmark pipeline

```python
import time

def benchmark(pipe, num_runs=20, image_size=(400, 600)):
    img = (np.random.rand(*image_size, 3) * 255).astype(np.uint8)
    pipe.run(img)  # warm up

    stages = {"preprocess": [], "detect": [], "classify": [], "total": []}
    for _ in range(num_runs):
        t0 = time.perf_counter()
        tensor = pipe.preprocess(img)
        t1 = time.perf_counter()
        det = pipe.detect(tensor)
        t2 = time.perf_counter()
        crops = []
        for box in det["boxes"]:
            x1, y1, x2, y2 = [max(0, int(b)) for b in box.tolist()]
            x2 = min(x2, tensor.shape[-1])
            y2 = min(y2, tensor.shape[-2])
            if (x2 - x1) >= pipe.min_crop and (y2 - y1) >= pipe.min_crop:
                crop = tensor[:, y1:y2, x1:x2]
                crop = torch.nn.functional.interpolate(
                    crop.unsqueeze(0), size=(224, 224), mode="bilinear", align_corners=False
                )[0]
                crops.append(crop)
        pipe.classify(crops)
        t3 = time.perf_counter()
        stages["preprocess"].append((t1 - t0) * 1000)
        stages["detect"].append((t2 - t1) * 1000)
        stages["classify"].append((t3 - t2) * 1000)
        stages["total"].append((t3 - t0) * 1000)

    for stage, times in stages.items():
        times.sort()
        print(f"{stage:12s}  p50={times[len(times)//2]:7.1f} ms  p95={times[int(len(times)*0.95)]:7.1f} ms")
```

ผลลัพธ์ทั่วไปบน CPU: preprocess ประมาณ 3 ms, detect 300-500 ms, classify 20-40 ms, รวม 350-550 ms บน GPU การ detect ใช้เวลา 20-40 ms และ preprocess กับ classify จะมีความสำคัญมากขึ้นเมื่อเทียบตามสัดส่วน

## การใช้งาน (Use It)

Production template มักลงเอยด้วยโครงสร้างเดียวกัน พร้อมกับ:

- **Model versioning** — บันทึกชื่อโมเดลและ hash ของน้ำหนักในการตอบกลับทุกครั้ง
- **Trace ID ต่อ request** — บันทึกเวลาของทุกขั้นตอนสำหรับทุก request เพื่อเชื่อมโยง response ที่ช้ากับขั้นตอนที่เป็นสาเหตุ
- **Fallback path** — หาก classifier timeout ให้ตอบกลับ detection โดยไม่มีการจำแนกประเภท แทนที่จะล้มเหลวทั้ง request
- **Safety filter** — ตัวกรอง NSFW / PII ทำงานหลังการจำแนกประเภทและก่อนที่ response จะออกจาก service
- **Batch endpoint** — `/detect_batch` ที่รับลิสต์ของ image URL สำหรับการประมวลผลแบบกลุ่ม

สำหรับ production serving, `torchserve`, `Triton Inference Server` และ `BentoML` จัดการ batching, versioning, metrics และ health check ให้ได้ทันทีโดยไม่ต้องตั้งค่าเพิ่ม การรัน `FastAPI` โดยตรงใช้ได้ดีสำหรับ prototype และผลิตภัณฑ์ขนาดเล็ก

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์:

- `outputs/prompt-vision-service-shape-reviewer.md` — prompt ที่ตรวจโค้ดของ vision service เพื่อหาการละเมิด contract หรือรูปแบบ response และระบุบั๊กที่ทำให้ระบบพังเป็นตัวแรก
- `outputs/skill-pipeline-budget-planner.md` — skill ที่รับ latency เป้าหมายและ throughput เป้าหมาย แล้วกำหนดงบเวลาให้ทุกขั้นตอนของ pipeline และระบุว่าขั้นตอนไหนจะเกินงบก่อนเป็นอันดับแรก

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** รัน pipeline กับรูปภาพ 10 รูปจากชุดข้อมูลแบบเปิดใดก็ได้ รายงานเวลาเฉลี่ยของแต่ละขั้นตอนและการกระจายของจำนวน detection ต่อรูป
2. **(ปานกลาง)** เพิ่มฟิลด์ mask output ให้ `Detection` และ encode เป็น RLE ตรวจสอบว่า JSON มีขนาดไม่เกิน 1MB แม้สำหรับรูปที่มี 10 object
3. **(ยาก)** เพิ่ม micro-batcher หน้า classifier: รวบรวม crop ได้สูงสุด 10 ms แล้ว classify ทั้งหมดใน GPU call เดียว คืนผลลัพธ์ต่อ request วัดการเพิ่มขึ้นของ throughput ที่ 5 request ต่อวินาทีพร้อมกัน และเวลาหน่วงที่เพิ่มขึ้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Pipeline | "The system" | ลำดับของขั้นตอน preprocessing, inference และ postprocessing ที่เรียงต่อกัน โดยมี interface ที่มี type กำกับระหว่างแต่ละคู่ |
| Data contract | "The schema" | นิยาม Pydantic / dataclass ที่ input และ output ของทุกขั้นตอนต้องเป็นไปตาม ใช้จับบั๊กการเชื่อมต่อที่ขอบเขต |
| Preprocessing | "Before the model" | การ decode, การแปลงสี, การ resize, การ normalization; มักเป็นส่วนที่กินเวลา CPU มากที่สุด |
| Postprocessing | "After the model" | NMS, การ resize mask, threshold, การ encode RLE; มีต้นทุนต่ำบน GPU แต่มีต้นทุนสูงบน CPU |
| Microbatcher | "Collect then forward" | ตัวรวบรวมที่รอช่วงเวลาคงที่เพื่อให้มีหลาย request แล้วรัน forward pass ครั้งเดียวแบบ batch |
| Trace ID | "Request id" | ตัวระบุประจำ request ที่บันทึกในทุกขั้นตอน เพื่อให้ตามรอย request ที่ช้าได้ตั้งแต่ต้นจนจบ |
| Failure code | "Named error" | error code เฉพาะสำหรับความล้มเหลวแต่ละประเภท แทนที่ 500 ทั่วไป ช่วยให้ client ทำ retry logic ได้ |
| Health check | "Readiness probe" | endpoint ที่เบาซึ่งบอกว่า service พร้อมตอบหรือไม่ load balancer พึ่งพาสิ่งนี้ |

## อ่านเพิ่มเติม (Further Reading)

- [Full Stack Deep Learning — Deploying Models](https://fullstackdeeplearning.com/course/2022/lecture-5-deployment/) — ภาพรวมมาตรฐานของการ deploy โมเดล ML ระดับ production
- [BentoML docs](https://docs.bentoml.com) — serving framework ที่มี batching, versioning และ metrics
- [torchserve docs](https://pytorch.org/serve/) — serving library อย่างเป็นทางการของ PyTorch
- [NVIDIA Triton Inference Server](https://developer.nvidia.com/triton-inference-server) — serving ประสิทธิภาพสูงที่รองรับ batching และหลายโมเดล
