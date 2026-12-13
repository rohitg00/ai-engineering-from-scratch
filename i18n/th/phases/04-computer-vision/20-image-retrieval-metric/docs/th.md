# การค้นคืนภาพและ Metric Learning (Image Retrieval & Metric Learning)

> ระบบ retrieval จัดอันดับ candidate ตาม distance ใน embedding space Metric learning คือการหล่อ space นั้นให้ distance สื่อความหมายตามที่คุณต้องการ

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 14 (ViT), Phase 4 Lesson 18 (CLIP)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย loss แบบ triplet, contrastive และ proxy-based ของ metric learning และเลือกให้เหมาะกับ dataset ที่กำหนด
- เขียน L2-normalisation และ cosine similarity ให้ถูกต้อง และตรวจสอบความต่างระหว่าง "item เดียวกัน" กับ "class เดียวกัน" ใน retrieval
- สร้าง FAISS index, query ด้วยข้อความและด้วยภาพ และรายงาน recall@K สำหรับชุด query ที่แยกไว้
- ใช้ DINOv2, CLIP และ SigLIP เป็น embedding backbone สำเร็จรูป และรู้ว่าแต่ละตัวเหมาะกับกรณีใด

## ปัญหา (The Problem)

Retrieval มีอยู่ทั่วไปใน computer vision ระดับ production ไม่ว่าจะเป็นการตรวจจับรายการซ้ำ การค้นหาภาพย้อนกลับ visual search ("หาสินค้าที่คล้ายกัน") การระบุใบหน้าซ้ำ การระบุตัวบุคคลซ้ำสำหรับงานเฝ้าระวัง หรือการจับคู่ instance-level ใน e-commerce คำถามเชิงผลิตภัณฑ์ยังเหมือนเดิมเสมอ: "เมื่อได้ภาพ query นี้ จะจัดอันดับ catalogue ของฉันอย่างไร"

การตัดสินใจในการออกแบบสองอย่างกำหนดทั้งระบบ อย่างแรกคือ embedding ว่าโมเดลใดสร้าง vector อย่างที่สองคือ index ว่าจะหา nearest neighbour ในระดับขนาดใหญ่อย่างไร ทั้งสองส่วนกลายเป็นของที่หาได้ทั่วไปในปี 2026 (DINOv2 สำหรับ embedding, FAISS สำหรับ index) ซึ่งยกระดับมาตรฐาน ส่วนที่ยากคือการนิยามว่า *อะไรถือว่าคล้ายกัน* สำหรับแอปพลิเคชันของคุณ แล้วหล่อ embedding space ให้ distance ตรงกับนิยามนั้น

การหล่อ space นี้คือ metric learning ซึ่งเป็นสาขาที่เล็กแต่ให้ผลตอบแทนสูง

## แนวคิด (The Concept)

### ภาพรวมของ retrieval

```mermaid
flowchart LR
    Q["Query image<br/>or text"] --> ENC["Encoder"]
    ENC --> EMB["Query embedding"]
    EMB --> IDX["FAISS index"]
    CAT["Catalogue images"] --> ENC2["Encoder (same)"] --> IDX_BUILD["Build index"]
    IDX_BUILD --> IDX
    IDX --> RANK["Top-k nearest<br/>by cosine / L2"]
    RANK --> OUT["Ranked results"]

    style ENC fill:#dbeafe,stroke:#2563eb
    style IDX fill:#fef3c7,stroke:#d97706
    style OUT fill:#dcfce7,stroke:#16a34a
```

### กลุ่ม loss ทั้งสี่

| Loss | ต้องการ | ข้อดี | ข้อเสีย |
|------|----------|------|------|
| **Contrastive** | (anchor, positive) + negatives | เรียบง่าย ใช้ได้กับ pair label ทุกแบบ | ลู่เข้าช้าหากไม่มี negative จำนวนมาก |
| **Triplet** | (anchor, positive, negative) | เข้าใจง่าย ควบคุม margin ได้โดยตรง | การ mine hard triplet มีค่าใช้จ่ายสูง |
| **NT-Xent / InfoNCE** | Pair + negative ที่ mine จาก batch | ขยายไปยัง batch ขนาดใหญ่ได้ | ต้องการ batch ใหญ่หรือ momentum queue |
| **Proxy-based (ProxyNCA)** | เฉพาะ class label | เร็ว เสถียร ไม่ต้อง mining | อาจ overfit กับ proxy เมื่อ dataset มีขนาดเล็ก |

สำหรับกรณีใช้งานจริงส่วนใหญ่ ให้เริ่มจาก backbone ที่ pretrain แล้ว และเพิ่ม metric-learning fine-tune ก็ต่อเมื่อ embedding สำเร็จรูปทำงานได้ไม่ดีบน test set ของคุณ

### Triplet loss แบบเป็นทางการ

```math
L = \max\left(0, \lVert f(a) - f(p) \rVert^2 - \lVert f(a) - f(n) \rVert^2 + \text{margin}\right)
```

ดึง anchor `a` ให้เข้าใกล้ positive `p` ผลักให้ห่างจาก negative `n` โดยมี `margin` ที่รับประกันช่องว่างระหว่างกัน โครงสร้างสามภาพนี้ใช้ได้กับ similarity ordering ใดก็ได้

การ mining สำคัญมาก triplet ที่ง่าย (`n` อยู่ห่างจาก `a` อยู่แล้ว) ไม่ทำให้เกิด loss เลย มีเพียง hard triplet เท่านั้นที่ช่วยให้ network เรียนรู้ Semi-hard mining (`n` อยู่ไกลกว่า `p` แต่ยังอยู่ภายใน margin) คือสูตรจากเอกสาร FaceNet ปี 2016 และยังคงเป็นวิธีที่โดดเด่นที่สุด

### Cosine similarity เทียบกับ L2

สอง metric มีคอนเวนชันต่างกัน:

- **Cosine**: มุมระหว่าง vector ต้องใช้ embedding ที่ผ่าน L2-normalised
- **L2**: Euclidean distance ใช้ได้กับ embedding ดิบหรือที่ normalise แล้ว แต่มักจับคู่กับ L2-normalised + squared L2

สำหรับ network สมัยใหม่ส่วนใหญ่ สองแบบนี้เทียบเท่ากัน: `||a - b||^2 = 2 - 2 cos(a, b)` เมื่อ `||a|| = ||b|| = 1` ให้เลือกคอนเวนชันที่ตรงกับตอนเทรน embedding ของคุณ เพราะการสลับใช้โดยไม่รู้ตัวจะเปลี่ยนความหมายของ "ใกล้ที่สุด" อย่างเงียบๆ

### Recall@K

Metric มาตรฐานของ retrieval:

```
recall@K = fraction of queries where at least one correct match is in the top K results
```

รายงาน recall@1, @5, @10 เคียงข้างกัน ถ้า recall@10 สูงกว่า 0.95 แต่ recall@1 ต่ำกว่า 0.5 แปลว่า embedding space มีโครงสร้างที่ถูกต้อง แต่การจัดอันดับยังมี noise ให้ลองเทรน fine-tune ให้นานขึ้นหรือเพิ่มขั้นตอน re-ranking

สำหรับการตรวจจับรายการซ้ำ precision@K สำคัญกว่า เพราะ false positive ทุกครั้งคือความผิดพลาดที่ผู้ใช้เห็น สำหรับ visual search นั้น recall@K คือสัญญาณหลักของผลิตภัณฑ์

### FAISS ในหนึ่งย่อหน้า

Facebook AI Similarity Search เป็นไลบรารีมาตรฐานสำหรับการค้นหา nearest neighbour มีทางเลือก index สามแบบ:

- `IndexFlatIP` / `IndexFlatL2` เป็น brute force แบบ exact ไม่ต้องเทรน ใช้ได้ถึงราว 1M vector
- `IndexIVFFlat` แบ่งพื้นที่เป็น K cell และค้นหาเฉพาะ cell ที่ใกล้ที่สุดไม่กี่ cell เป็นแบบ approximate เร็ว และต้องใช้ข้อมูลสำหรับเทรน
- `IndexHNSW` เป็นแบบ graph-based เร็วที่สุดเมื่อมี query จำนวนมาก แต่ index มีขนาดใหญ่

สำหรับ 100k vector คุณน่าจะต้องการ `IndexFlatIP` บน cosine similarity สำหรับ 10M ให้ใช้ `IndexIVFFlat` และสำหรับ 100M ขึ้นไปให้รวมกับ product quantisation (`IndexIVFPQ`)

### Instance-level กับ category-level retrieval

สองปัญหาที่แตกต่างกันมากแต่เรียกชื่อเหมือนกัน:

- **Category-level** คือ "หาแมวใน catalogue ของฉัน" เป็น similarity ที่ขึ้นกับ class embedding สำเร็จรูปจาก CLIP / DINOv2 ทำงานได้ดี
- **Instance-level** คือ "หา*สินค้าชิ้นนี้*ใน catalogue ของฉัน" ต้องแยกความต่างระดับละเอียดระหว่างวัตถุที่หน้าตาคล้ายกันในคลาสเดียวกัน embedding สำเร็จรูปทำงานได้ไม่ดี การ fine-tune ด้วย metric learning จึงมีความสำคัญ

ให้ถามเสมอว่าคุณกำลังแก้ปัญหาแบบใดก่อนเลือกโมเดล

```figure
metric-embedding
```

## สร้างด้วยตัวเอง (Build It)

### ขั้นที่ 1: Triplet loss

```python
import torch
import torch.nn.functional as F

def triplet_loss(anchor, positive, negative, margin=0.2):
    d_ap = F.pairwise_distance(anchor, positive, p=2)
    d_an = F.pairwise_distance(anchor, negative, p=2)
    return F.relu(d_ap - d_an + margin).mean()
```

หนึ่งบรรทัด ใช้ได้ทั้งกับ embedding ที่ผ่าน L2-normalised และ embedding ดิบ

### ขั้นที่ 2: Semi-hard mining

จาก batch ของ embedding และ label ให้หา semi-hard negative ที่ยากที่สุดสำหรับแต่ละ anchor

```python
def semi_hard_negatives(emb, labels, margin=0.2):
    dist = torch.cdist(emb, emb)
    same_class = labels[:, None] == labels[None, :]
    diff_class = ~same_class
    N = emb.size(0)

    positives = dist.clone()
    positives[~same_class] = float("-inf")
    positives.fill_diagonal_(float("-inf"))
    pos_idx = positives.argmax(dim=1)

    semi_hard = dist.clone()
    semi_hard[same_class] = float("inf")
    d_ap = dist[torch.arange(N), pos_idx].unsqueeze(1)
    semi_hard[dist <= d_ap] = float("inf")
    neg_idx = semi_hard.argmin(dim=1)

    fallback_mask = semi_hard[torch.arange(N), neg_idx] == float("inf")
    if fallback_mask.any():
        hardest = dist.clone()
        hardest[same_class] = float("inf")
        neg_idx = torch.where(fallback_mask, hardest.argmin(dim=1), neg_idx)
    return pos_idx, neg_idx
```

Anchor แต่ละตัวได้ positive ในคลาสเดียวกันที่ยากที่สุด และ semi-hard negative ที่อยู่ไกลกว่า positive แต่ยังอยู่ภายใน margin

### ขั้นที่ 3: Recall@K

```python
def recall_at_k(query_emb, gallery_emb, query_labels, gallery_labels, k=1):
    sim = query_emb @ gallery_emb.T
    _, top_k = sim.topk(k, dim=-1)
    matches = (gallery_labels[top_k] == query_labels[:, None]).any(dim=-1)
    return matches.float().mean().item()
```

Top-k ด้วย inner product บน embedding ที่ผ่าน L2-normalised เท่ากับ top-k ด้วย cosine รายงานสัดส่วนเฉลี่ยของ query ที่มี neighbour ที่ถูกต้องอย่างน้อยหนึ่งตัว

### ขั้นที่ 4: รวมทุกอย่างเข้าด้วยกัน

```python
import torch
import torch.nn as nn
from torch.optim import Adam

class Encoder(nn.Module):
    def __init__(self, in_dim=128, emb_dim=64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, 128), nn.ReLU(),
            nn.Linear(128, emb_dim),
        )

    def forward(self, x):
        return F.normalize(self.net(x), dim=-1)

torch.manual_seed(0)
num_classes = 6
protos = F.normalize(torch.randn(num_classes, 128), dim=-1)

def sample_batch(bs=32):
    labels = torch.randint(0, num_classes, (bs,))
    x = protos[labels] + 0.15 * torch.randn(bs, 128)
    return x, labels

enc = Encoder()
opt = Adam(enc.parameters(), lr=3e-3)

for step in range(200):
    x, y = sample_batch(32)
    emb = enc(x)
    pos_idx, neg_idx = semi_hard_negatives(emb, y)
    loss = triplet_loss(emb, emb[pos_idx], emb[neg_idx])
    opt.zero_grad(); loss.backward(); opt.step()
```

หลังจากผ่านไปหลายร้อยสเต็ป embedding จะรวมตัวเป็นหนึ่งคลัสเตอร์ต่อหนึ่งคลาส

## การใช้งาน (Use It)

Production stack ในปี 2026:

- **DINOv2 + FAISS** สำหรับ visual retrieval ทั่วไป ใช้ได้ทันทีโดยไม่ต้องเทรนเพิ่ม
- **CLIP + FAISS** เมื่อ query เป็นข้อความ
- **DINOv2 ที่ fine-tune แล้ว + FAISS** สำหรับ instance-level retrieval, face re-ID, แฟชั่น และ e-commerce
- **Milvus / Weaviate / Qdrant** เป็น wrapper ของ vector DB แบบ managed ที่ครอบ FAISS หรือ HNSW อีกที

สำหรับ instance retrieval ระดับ SOTA สูตรคือ: ใช้ DINOv2 backbone เพิ่ม embedding head fine-tune ด้วย triplet หรือ InfoNCE loss บน pair ที่มี instance label แล้ว index ด้วย FAISS

## สิ่งที่ได้จากบทนี้ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-retrieval-loss-picker.md` คือ prompt ที่เลือก triplet / InfoNCE / ProxyNCA สำหรับปัญหา retrieval ที่กำหนด
- `outputs/skill-recall-at-k-runner.md` คือ skill ที่เขียน evaluation harness สำหรับ recall@K ที่มีการแบ่ง train/val/gallery และ data contract ที่เหมาะสม

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** รันตัวอย่างทดสอบข้างต้น พล็อต embedding ด้วย PCA ก่อนและหลังการเทรน เพื่อดูว่าคลัสเตอร์ทั้งหกก่อตัวขึ้นอย่างไร
2. **(ปานกลาง)** เพิ่มการ implement ProxyNCA loss โดยมี "proxy" ที่เรียนรู้ได้หนึ่งตัวต่อหนึ่งคลาส และใช้ cross-entropy มาตรฐานบน cosine similarity เปรียบเทียบความเร็วในการลู่เข้ากับ triplet loss บนข้อมูลทดสอบ
3. **(ยาก)** นำภาพ validation ของ ImageNet 1,000 ภาพ embed ด้วย DINOv2 ผ่าน HuggingFace สร้าง FAISS flat index และรายงาน recall@{1, 5, 10} โดยใช้ภาพชุดเดิมเป็น query (ควรได้ 1.0) และเทียบกับ held-out split ที่ใช้ label ของ ImageNet เป็น ground truth

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|----------------------|
| Metric learning | "หล่อ space" | การเทรน encoder ให้ distance ใน output space สะท้อน similarity เป้าหมาย |
| Triplet loss | "ดึงและผลัก" | $L = \max(0, d(a, p) - d(a, n) + \text{margin})$ เป็น loss มาตรฐานของ metric learning |
| Semi-hard mining | "negative ที่มีประโยชน์" | Negative ที่อยู่ไกลจาก anchor กว่า positive แต่ยังอยู่ภายใน margin จากการทดลองพบว่าให้ข้อมูลมากที่สุด |
| Proxy-based loss | "ต้นแบบของคลาส" | Proxy ที่เรียนรู้ได้หนึ่งตัวต่อหนึ่งคลาส cross-entropy บน similarity กับ proxy ไม่ต้อง mine pair |
| Recall@K | "อัตราการตอบโดนใน Top-K" | สัดส่วนของ query ที่มีผลลัพธ์ที่ถูกต้องอย่างน้อยหนึ่งรายการใน K อันดับแรก |
| Instance retrieval | "หาสิ่งนี้เฉพาะเจาะจง" | การจับคู่ระดับละเอียด feature สำเร็จรูปมักทำงานได้ไม่ดี |
| FAISS | "ไลบรารี NN" | ไลบรารี nearest-neighbour ของ Facebook รองรับทั้ง index แบบ exact และ approximate |
| HNSW | "Graph index" | Hierarchical navigable small world เป็น approximate NN ที่เร็วและใช้หน่วยความจำเพิ่มน้อย |

## อ่านเพิ่มเติม (Further Reading)

- [FaceNet: A Unified Embedding for Face Recognition (Schroff et al., 2015)](https://arxiv.org/abs/1503.03832) เป็นเอกสารต้นฉบับของ triplet loss / semi-hard mining
- [In Defense of the Triplet Loss for Person Re-Identification (Hermans et al., 2017)](https://arxiv.org/abs/1703.07737) เป็นแนวทางเชิงปฏิบัติของการ fine-tune ด้วย triplet
- [FAISS documentation](https://github.com/facebookresearch/faiss/wiki) ครอบคลุมทุก index และทุก trade-off
- [SMoT: Metric Learning Taxonomy (Kim et al., 2021)](https://arxiv.org/abs/2010.06927) เป็นบทสำรวจ loss สมัยใหม่และความเชื่อมโยงระหว่างกัน
