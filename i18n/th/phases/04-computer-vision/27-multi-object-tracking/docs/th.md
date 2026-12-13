# การติดตามหลายวัตถุและหน่วยความจำวิดีโอ (Multi-Object Tracking & Video Memory)

> การติดตามคือการตรวจจับบวกกับการจับคู่ ตรวจจับทุกเฟรม แล้วจับคู่ detection ของเฟรมปัจจุบันกับ track ของเฟรมก่อนหน้าด้วย ID

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 06 (YOLO Detection), Phase 4 Lesson 08 (Mask R-CNN), Phase 4 Lesson 24 (SAM 3)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง tracking-by-detection กับ query-based tracking และระบุตระกูลอัลกอริทึมได้ (SORT, DeepSORT, ByteTrack, BoT-SORT, SAM 2 memory tracker, SAM 3.1 Object Multiplex)
- เขียน IoU + Hungarian assignment ตั้งแต่ศูนย์สำหรับ tracking-by-detection แบบดั้งเดิม
- อธิบาย memory bank ของ SAM 2 และเหตุผลที่มันรับมือกับ occlusion ได้ดีกว่าการจับคู่แบบอิง IoU
- อ่านค่า metric การติดตามทั้งสามตัว (MOTA, IDF1, HOTA) และเลือกตัวที่สำคัญสำหรับ use case นั้น ๆ

## ปัญหา (The Problem)

detector บอกคุณได้ว่าวัตถุอยู่ที่ไหนในเฟรมเดียว ส่วน tracker บอกคุณได้ว่า detection ในเฟรม `t` คือวัตถุชิ้นเดียวกับ detection ในเฟรม `t-1` หรือไม่ หากไม่มีสิ่งนี้ คุณจะนับจำนวนวัตถุที่ข้ามเส้นไม่ได้ ติดตามลูกบอลผ่าน occlusion ไม่ได้ หรือรู้ไม่ได้ว่า "รถคันที่ #4 อยู่ในเลนมาแล้ว 8 วินาที"

การติดตามจำเป็นสำหรับผลิตภัณฑ์ที่เกี่ยวกับวิดีโอทุกประเภท เช่น sports analytics, surveillance, autonomous driving, การวิเคราะห์วิดีโองานการแพทย์, wildlife monitoring และ wordmark counting องค์ประกอบพื้นฐานเหมือนกันทั้งหมด ได้แก่ detector ต่อเฟรม motion model (Kalman filter หรือโมเดลที่ซับซ้อนกว่า) ขั้นตอน association (Hungarian algorithm บน IoU / cosine / learned features) และ track lifecycle (birth, update, death)

ปี 2026 มีรูปแบบใหม่สองแบบ: **SAM 2 memory-based tracking** (ใช้ feature memory แทนการจับคู่แบบ motion-model) และ **SAM 3.1 Object Multiplex** (ใช้หน่วยความจำร่วมสำหรับ instance จำนวนมากของแนวคิดเดียวกัน) บทเรียนนี้จะเริ่มจาก stack แบบดั้งเดิมก่อน แล้วจึงไปสู่แนวทางที่ใช้ memory

## แนวคิด (The Concept)

### การติดตามแบบ tracking-by-detection

```mermaid
flowchart LR
    F1["Frame t"] --> DET["Detector"] --> D1["Detections at t"]
    PREV["Tracks up to t-1"] --> PREDICT["Motion predict<br/>(Kalman)"]
    PREDICT --> PRED["Predicted tracks at t"]
    D1 --> ASSOC["Hungarian assignment<br/>(IoU / cosine / motion)"]
    PRED --> ASSOC
    ASSOC --> UPDATE["Update matched tracks"]
    ASSOC --> NEW["Birth new tracks"]
    ASSOC --> DEAD["Age unmatched tracks; delete after N"]
    UPDATE --> NEXT["Tracks at t"]
    NEW --> NEXT
    DEAD --> NEXT

    style DET fill:#dbeafe,stroke:#2563eb
    style ASSOC fill:#fef3c7,stroke:#d97706
    style NEXT fill:#dcfce7,stroke:#16a34a
```

tracker ทุกตัวที่คุณจะเจอในปี 2026 ล้วนเป็นรูปแบบหนึ่งของลูปนี้ ความแตกต่างอยู่ที่:

- **SORT** (2016): Kalman filter + IoU Hungarian เรียบง่ายและเร็ว ไม่มี appearance model
- **DeepSORT** (2017): SORT + appearance feature จาก CNN ต่อ track (ReID embedding) จัดการกรณีวัตถุข้ามกันได้ดีขึ้น
- **ByteTrack** (2021): จับคู่ detection ที่มีความมั่นใจต่ำเป็นขั้นที่สอง ไม่จำเป็นต้องใช้ appearance feature แต่เป็นตัวที่ทำผลได้ดีที่สุดบน MOT17
- **BoT-SORT** (2022): Byte + การชดเชย camera motion + ReID
- **StrongSORT / OC-SORT** — เป็นรุ่นต่อยอดของ ByteTrack ที่มี motion และ appearance ดีกว่า

### Kalman filter ในย่อหน่อยเดียว

Kalman filter จะเก็บ state `(x, y, w, h, dx, dy, dw, dh)` ของแต่ละ track พร้อม covariance ในแต่ละเฟรม จะ **predict** state โดยใช้ constant-velocity model แล้ว **update** ด้วย detection ที่จับคู่ได้ ถ้าความไม่แน่นอนจากการ predict สูง การ update จะให้น้ำหนักกับ detection มากขึ้น วิธีนี้ทำให้ได้ trajectory ที่ราบเรียบ และสามารถต่อ track ผ่าน occlusion ระยะสั้น (1-5 เฟรม) ได้

tracker แบบดั้งเดิมทุกตัวใช้ Kalman filter ในขั้นตอน motion prediction

### Hungarian algorithm

เมื่อได้ cost matrix `M x N` (tracks x detections) ให้หา assignment แบบหนึ่งต่อหนึ่งที่ทำให้ cost รวมต่ำที่สุด โดยทั่วไป cost คือ `1 - IoU(track_bbox, detection_bbox)` หรือ negative cosine similarity ของ appearance features เวลาทำงานคือ $O((M+N)^3)$ และสำหรับ $M, N$ ที่ไม่เกินประมาณ 1000 จะเร็วพอที่จะใช้ใน Python ผ่าน `scipy.optimize.linear_sum_assignment`

### แนวคิดหลักของ ByteTrack

tracker ทั่วไปจะทิ้ง detection ที่มีความมั่นใจต่ำ (< 0.5) ส่วน ByteTrack จะเก็บไว้เป็น **ตัวเลือกในขั้นที่สอง** หลังจากจับคู่ track กับ detection ที่มั่นใจสูงแล้ว track ที่ยังไม่ถูกจับคู่จะลองจับคู่กับ detection ที่มั่นใจต่ำโดยใช้ IoU threshold ที่หลวมลงเล็กน้อย วิธีนี้ช่วยกู้ occlusion ระยะสั้นและลดการสลับ ID ใกล้ฝูงชนได้

### SAM 2 memory-based tracking

SAM 2 จัดการวิดีโอโดยเก็บ **memory bank** ของ spatio-temporal features ของแต่ละ instance เมื่อได้ prompt (click, box หรือ mask) ในเฟรมหนึ่ง มันจะเข้ารหัส instance นั้นลงใน memory ในเฟรมถัด ๆ ไป memory จะถูก cross-attend กับ features ของเฟรมใหม่ และ decoder จะสร้าง mask ของ instance เดิมในเฟรมใหม่

ไม่มี Kalman filter และไม่มี Hungarian assignment การจับคู่เกิดขึ้นโดยปริยายในการทำงานของ memory-attention

ข้อดี:
- ทนต่อ occlusion ขนาดใหญ่ได้ดี (memory เก็บอัตลักษณ์ของ instance ข้ามหลายเฟรม)
- รองรับ open-vocabulary เมื่อใช้ร่วมกับ text prompt ของ SAM 3
- ทำงานได้โดยไม่ต้องมี motion model แยกต่างหาก

ข้อเสีย:
- ช้ากว่า ByteTrack เมื่อติดตามวัตถุจำนวนมาก
- memory bank จะโตขึ้นเรื่อย ๆ ซึ่งจำกัด context window

### SAM 3.1 Object Multiplex

การ tracking ของ SAM 2 / SAM 3 รุ่นก่อนเก็บ memory bank แยกสำหรับแต่ละ instance เช่น วัตถุ 50 ชิ้น ก็มี memory bank 50 อัน Object Multiplex (มีนาคม 2026) รวมทั้งหมดให้เหลือ shared memory เดียวที่ใช้ **per-instance query tokens** ต้นทุนจะเพิ่มขึ้นแบบ sub-linear เมื่อจำนวน instance เพิ่มขึ้น

Multiplex เป็นค่าเริ่มต้นใหม่สำหรับการติดตามฝูงชนในปี 2026: ฝูงชนในคอนเสิร์ต พนักงานในคลังสินค้า และทางแยกจราจร

### metric 3 ตัวที่ควรรู้

- **MOTA (Multi-Object Tracking Accuracy)** — 1 - (FN + FP + ID switches) / GT ถ่วงน้ำหนักตามประเภทของข้อผิดพลาด เป็น metric ตัวเดียวที่รวมความล้มเหลวของ detection และ association เข้าด้วยกัน
- **IDF1 (ID F1)** — harmonic mean ของ ID precision และ recall มุ่งดูโดยเฉพาะว่าแต่ละ ground-truth track รักษา ID ของตัวเองได้ดีเพียงใดตลอดเวลา เหมาะกว่า MOTA สำหรับงานที่ไวต่อการสลับ ID
- **HOTA (Higher Order Tracking Accuracy)** — แยกออกเป็น detection accuracy (DetA) และ association accuracy (AssA) เป็นมาตรฐานที่ชุมชนใช้กันตั้งแต่ปี 2020 และครอบคลุมที่สุด

สำหรับ surveillance (ใครคือใคร) ให้รายงาน IDF1 สำหรับ sports analytics (นับการส่งบอล) ใช้ HOTA สำหรับการเปรียบเทียบทางวิชาการทั่วไปใช้ HOTA

```figure
cv3-track-assoc
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: cost matrix ที่อิงจาก IoU

```python
import numpy as np


def bbox_iou(a, b):
    """
    a, b: (N, 4) arrays of [x1, y1, x2, y2].
    Returns (N_a, N_b) IoU matrix.
    """
    ax1, ay1, ax2, ay2 = a[:, 0], a[:, 1], a[:, 2], a[:, 3]
    bx1, by1, bx2, by2 = b[:, 0], b[:, 1], b[:, 2], b[:, 3]
    inter_x1 = np.maximum(ax1[:, None], bx1[None, :])
    inter_y1 = np.maximum(ay1[:, None], by1[None, :])
    inter_x2 = np.minimum(ax2[:, None], bx2[None, :])
    inter_y2 = np.minimum(ay2[:, None], by2[None, :])
    inter = np.clip(inter_x2 - inter_x1, 0, None) * np.clip(inter_y2 - inter_y1, 0, None)
    area_a = (ax2 - ax1) * (ay2 - ay1)
    area_b = (bx2 - bx1) * (by2 - by1)
    union = area_a[:, None] + area_b[None, :] - inter
    return inter / np.clip(union, 1e-8, None)
```

### ขั้นที่ 2: tracker แบบ SORT ขั้นต่ำ

ละ Kalman แบบ constant-velocity ที่ตายตัวไว้เพื่อความกระชับ ที่นี่เราใช้การจับคู่แบบ IoU อย่างง่าย แต่ในระบบจริง ขั้น Kalman predict จำเป็นมาก แพ็กเกจ Python `sort` มีเวอร์ชันเต็มให้ใช้

```python
from scipy.optimize import linear_sum_assignment


class Track:
    def __init__(self, tid, bbox, frame):
        self.id = tid
        self.bbox = bbox
        self.last_frame = frame
        self.hits = 1

    def update(self, bbox, frame):
        self.bbox = bbox
        self.last_frame = frame
        self.hits += 1


class SimpleTracker:
    def __init__(self, iou_threshold=0.3, max_age=5):
        self.tracks = []
        self.next_id = 1
        self.iou_threshold = iou_threshold
        self.max_age = max_age

    def step(self, detections, frame):
        if not self.tracks:
            for d in detections:
                self.tracks.append(Track(self.next_id, d, frame))
                self.next_id += 1
            return [(t.id, t.bbox) for t in self.tracks]

        track_boxes = np.array([t.bbox for t in self.tracks])
        det_boxes = np.array(detections) if len(detections) else np.empty((0, 4))

        iou = bbox_iou(track_boxes, det_boxes) if len(det_boxes) else np.zeros((len(track_boxes), 0))
        cost = 1 - iou
        cost[iou < self.iou_threshold] = 1e6

        matched_track = set()
        matched_det = set()
        if cost.size > 0:
            row, col = linear_sum_assignment(cost)
            for r, c in zip(row, col):
                if cost[r, c] < 1.0:
                    self.tracks[r].update(det_boxes[c], frame)
                    matched_track.add(r); matched_det.add(c)

        for i, d in enumerate(det_boxes):
            if i not in matched_det:
                self.tracks.append(Track(self.next_id, d, frame))
                self.next_id += 1

        self.tracks = [t for t in self.tracks if frame - t.last_frame <= self.max_age]
        return [(t.id, t.bbox) for t in self.tracks]
```

มี 60 บรรทัด รับ detection ของแต่ละเฟรมและคืน track ID ของแต่ละเฟรม ระบบจริงจะเพิ่ม Kalman predict การจับคู่รอบที่สองของ ByteTrack และ appearance features

### ขั้นที่ 3: ทดสอบ trajectory สังเคราะห์

```python
def synthetic_frames(num_frames=20, num_objects=3, H=240, W=320, seed=0):
    rng = np.random.default_rng(seed)
    starts = rng.uniform(20, 200, size=(num_objects, 2))
    velocities = rng.uniform(-5, 5, size=(num_objects, 2))
    frames = []
    for f in range(num_frames):
        dets = []
        for i in range(num_objects):
            cx, cy = starts[i] + f * velocities[i]
            dets.append([cx - 10, cy - 10, cx + 10, cy + 10])
        frames.append(dets)
    return frames


tracker = SimpleTracker()
for f, dets in enumerate(synthetic_frames()):
    tracks = tracker.step(dets, f)
```

วัตถุสามชิ้นที่เคลื่อนที่เป็นเส้นตรงควรคง ID ไว้ได้ตลอดทั้ง 20 เฟรม

### ขั้นที่ 4: metric การสลับ ID

```python
def count_id_switches(tracks_per_frame, gt_per_frame):
    """
    tracks_per_frame:  list of list of (track_id, bbox)
    gt_per_frame:      list of list of (gt_id, bbox)
    Returns number of ID switches.
    """
    prev_assignment = {}
    switches = 0
    for tracks, gts in zip(tracks_per_frame, gt_per_frame):
        if not tracks or not gts:
            continue
        t_boxes = np.array([b for _, b in tracks])
        g_boxes = np.array([b for _, b in gts])
        iou = bbox_iou(g_boxes, t_boxes)
        for g_idx, (gt_id, _) in enumerate(gts):
            j = iou[g_idx].argmax()
            if iou[g_idx, j] > 0.5:
                t_id = tracks[j][0]
                if gt_id in prev_assignment and prev_assignment[gt_id] != t_id:
                    switches += 1
                prev_assignment[gt_id] = t_id
    return switches
```

นี่คือ metric ที่ใกล้เคียง IDF1 แบบย่อ โดยนับจำนวนครั้งที่วัตถุ ground-truth เปลี่ยน predicted track ID ที่ถูกกำหนดให้ เครื่องมือ MOTA / IDF1 / HOTA ของจริงอยู่ใน `py-motmetrics` และ `TrackEval`

## การนำไปใช้ (Use It)

tracker สำหรับ production ในปี 2026:

- `ultralytics` — YOLOv8 + ByteTrack / BoT-SORT มาในตัว `results = model.track(source, tracker="bytetrack.yaml")` เป็นค่าเริ่มต้น
- `supervision` (Roboflow) — wrapper ของ ByteTrack พร้อมเครื่องมือ annotation
- SAM 2 / SAM 3.1 — memory-based tracking ผ่าน `processor.track()`
- Custom stack: detector (YOLOv8 / RT-DETR) + `sort-tracker` / `OC-SORT` / `StrongSORT`

วิธีเลือก:

- คนเดินถนน / รถยนต์ / กล่องที่ 30+ fps: **ByteTrack กับ ultralytics**
- วัตถุคลาสเดียวกันจำนวนมากในฝูงชน: **SAM 3.1 Object Multiplex**
- occlusion หนักแต่วัตถุมี appearance ที่จำแนกได้: **DeepSORT / StrongSORT** (ReID features)
- กีฬา / การมีปฏิสัมพันธ์ที่ซับซ้อน: **BoT-SORT** หรือ learned tracker (MOTRv3)

## นำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้จะได้ผลลัพธ์ดังนี้:

- `outputs/prompt-tracker-picker.md` — เลือก SORT / ByteTrack / BoT-SORT / SAM 2 / SAM 3.1 จากประเภทของ scene รูปแบบ occlusion และงบ latency
- `outputs/skill-mot-evaluator.md` — เขียน evaluation harness ที่สมบูรณ์สำหรับ MOTA / IDF1 / HOTA เทียบกับ ground-truth track

## แบบฝึกหัด (Exercises)

1. **(Easy)** รัน synthetic tracker ข้างต้นด้วยวัตถุ 3, 10 และ 30 ชิ้น รายงานจำนวนการสลับ ID ในแต่ละกรณี และระบุว่าการจับคู่แบบ IoU อย่างเดียวเริ่มล้มเหลวที่จุดใด
2. **(Medium)** เพิ่มขั้นตอน Kalman predict แบบ constant-velocity ก่อนการจับคู่ แล้วแสดงให้เห็นว่า occlusion ระยะสั้น (2-3 เฟรม) ไม่ทำให้เกิดการสลับ ID อีกต่อไป
3. **(Hard)** เชื่อม memory-based tracker ของ SAM 2 (ผ่าน `transformers`) เป็น tracker backend ทางเลือก รัน SimpleTracker และ SAM 2 บนคลิปฝูงชนความยาว 30 วินาที แล้วเปรียบเทียบจำนวนการสลับ ID โดยติดป้าย ground-truth ID ด้วยมือให้คนเด่น 5 คน

## คำศัพท์สำคัญ (Key Terms)

| Term | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Tracking-by-detection | "ตรวจจับแล้วจับคู่" | detector ต่อเฟรม + Hungarian assignment บน IoU / appearance |
| Kalman filter | "ทำนายการเคลื่อนที่" | linear dynamics + covariance สำหรับการทำนาย track ให้ราบเรียบและการจัดการ occlusion |
| Hungarian algorithm | "การ assign ที่ดีที่สุด" | แก้ปัญหา minimum-cost bipartite matching; `scipy.optimize.linear_sum_assignment` |
| ByteTrack | "รอบที่สองสำหรับความมั่นใจต่ำ" | จับคู่ track ที่ยังไม่ถูกจับคู่กับ detection ที่มีความมั่นใจต่ำ เพื่อกู้ occlusion ระยะสั้น |
| DeepSORT | "SORT + appearance" | เพิ่ม ReID feature สำหรับการจับคู่ข้ามเฟรม ช่วยรักษา ID ได้ดีขึ้น |
| Memory bank | "เทคนิคของ SAM 2" | spatio-temporal features ของแต่ละ instance ที่เก็บข้ามเฟรม; cross-attention มาแทนการจับคู่แบบชัดเจน |
| Object Multiplex | "shared memory ของ SAM 3.1" | shared memory เดียวที่มี per-instance queries สำหรับการติดตามวัตถุจำนวนมากอย่างรวดเร็ว |
| HOTA | "metric การติดตามรุ่นใหม่" | แยกเป็น detection และ association accuracy; เป็นมาตรฐานของชุมชน |
## แหล่งอ่านเพิ่มเติม (Further Reading)

- [SORT (Bewley et al., 2016)](https://arxiv.org/abs/1602.00763) — เปเปอร์พื้นฐานของการ tracking-by-detection ในรูปแบบที่เรียบง่ายที่สุด
- [DeepSORT (Wojke et al., 2017)](https://arxiv.org/abs/1703.07402) — เพิ่ม appearance feature เข้าไป
- [ByteTrack (Zhang et al., 2022)](https://arxiv.org/abs/2110.06864) — รอบที่สองสำหรับ detection ที่ confidence ต่ำ
- [BoT-SORT (Aharon et al., 2022)](https://arxiv.org/abs/2206.14651) — ชดเชยการเคลื่อนที่ของกล้อง
- [HOTA (Luiten et al., 2020)](https://arxiv.org/abs/2009.07736) — metric สำหรับการ tracking ที่แยกองค์ประกอบออกเป็นส่วนย่อย
- [SAM 2 video segmentation (Meta, 2024)](https://ai.meta.com/sam2/) — tracker ที่ใช้ memory
- [SAM 3.1 Object Multiplex (Meta, March 2026)](https://ai.meta.com/blog/segment-anything-model-3/)
