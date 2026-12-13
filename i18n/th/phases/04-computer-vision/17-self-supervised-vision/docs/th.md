# การเรียนรู้ภาพแบบ Self-Supervised — SimCLR, DINO, MAE (Self-Supervised Vision — SimCLR, DINO, MAE)

> label คือคอขวดของการเรียนรู้ภาพแบบ supervised การ pretrain แบบ self-supervised จึงตัด label ออกไปได้: เรียนรู้ฟีเจอร์ภาพจากภาพที่ไม่มี label 100M ภาพ แล้วค่อย fine-tune ด้วยภาพที่มี label 10k ภาพ

**Type:** Learn + Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 04 (Image Classification), Phase 4 Lesson 14 (ViT)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ไล่ดูตระกูลหลักทั้งสามของ self-supervised ได้แก่ contrastive (SimCLR), teacher-student (DINO) และ masked reconstruction (MAE) และระบุว่าแต่ละตระกูลเพิ่มประสิทธิภาพ (optimise) อะไร
- เขียน InfoNCE loss ตั้งแต่ศูนย์ และอธิบายว่าทำไม batch ขนาด 512 ใช้ได้ แต่ batch ขนาด 32 ล้มเหลว
- อธิบายว่าทำไมอัตรา masking 75% ของ MAE จึงไม่ได้ถูกกำหนดแบบสุ่ม และต่างจาก 15% ของ BERT สำหรับข้อความอย่างไร
- ใช้ checkpoint ของ DINOv2 หรือ MAE ImageNet สำหรับ linear probing และ zero-shot retrieval

## ปัญหา (The Problem)

Supervised ImageNet มีภาพที่มี label 1.3M ภาพ ซึ่งประเมินกันว่าต้องใช้เงิน $10M ในการ annotate ชุดข้อมูลทางการแพทย์และอุตสาหกรรมมีขนาดเล็กกว่า และแพงกว่าในการติด label อีก ทีม vision ทุกทีมต่างถามคำถามเดียวกัน: เราจะ pretrain จากข้อมูลที่ไม่มี label ซึ่งหาได้ถูก เช่น เฟรมจาก YouTube, web crawl, ภาพจากกล้องเว็บแคม หรือภาพถ่ายดาวเทียม แล้วค่อย fine-tune บนชุด label ขนาดเล็กได้หรือไม่

Self-supervised learning คือคำตอบ ViT แบบ self-supervised สมัยใหม่ที่เทรนบน LAION หรือ JFT สามารถเทียบเท่าหรือทำ accuracy ได้เหนือ supervised ImageNet เมื่อ fine-tune นอกจากนี้ยัง transfer ไปยังงาน downstream (detection, segmentation, depth) ได้ดีกว่า supervised pretraining DINOv2 (Meta, 2023) และ MAE (Meta, 2022) คือค่าเริ่มต้นสำหรับใช้งานจริงของฟีเจอร์ภาพที่ transfer ได้ในปัจจุบัน

การเปลี่ยนแปลงเชิงแนวคิดคือ pretext task ซึ่งก็คือสิ่งที่โมเดลถูกเทรนให้ทำ ไม่จำเป็นต้องเป็นงาน downstream สิ่งที่สำคัญคือมันบังคับให้โมเดลเรียนรู้ฟีเจอร์ที่มีประโยชน์ การทำนายสีของภาพ grayscale, การหมุนภาพแล้วให้โมเดลจำแนกมุมที่หมุน, การ mask patch แล้วให้โมเดลสร้างกลับ ล้วนเคยใช้ได้ผล แนวทางสามแบบที่ขยายขนาดได้ดีคือ contrastive learning, teacher-student distillation และ masked reconstruction

## แนวคิด (The Concept)

### สามตระกูล

```mermaid
flowchart LR
    A["Contrastive<br/>SimCLR, MoCo, CLIP"] --> AT["positive pairs<br/>(same image, 2 augs)<br/>pulled together,<br/>negatives pushed apart"]
    B["Teacher-student<br/>DINO, BYOL, iBOT"] --> BT["student predicts<br/>teacher's output;<br/>teacher is EMA of student"]
    C["Masked reconstruction<br/>MAE, BEiT, SimMIM"] --> CT["mask 75% of patches;<br/>reconstruct pixel or<br/>token targets"]

    style A fill:#dbeafe,stroke:#2563eb
    style B fill:#fef3c7,stroke:#d97706
    style C fill:#dcfce7,stroke:#16a34a
```

### Contrastive learning (SimCLR)

นำภาพหนึ่งภาพมาใส่ augmentation แบบสุ่มสองแบบ ได้สอง view จากนั้นป้อนทั้งสอง view ผ่าน encoder ตัวเดียวกันพร่วมกับ projection head ทำการ minimise loss ที่บอกว่า "embedding ทั้งสองนี้ควรอยู่ใกล้กัน" และ "embedding นี้ควรอยู่ไกลจาก embedding ของภาพอื่นทุกภาพใน batch"

```
Loss for positive pair (z_i, z_j) among 2N views per batch:

   L_ij = -log( exp(sim(z_i, z_j) / tau) / sum_k in batch \ {i} exp(sim(z_i, z_k) / tau) )

sim = cosine similarity
tau = temperature (0.1 standard)
```

นี่คือ InfoNCE loss โดย loss ต้องการ negative จำนวนมากต่อ positive หนึ่งคู่ ดังนั้นขนาด batch จึงสำคัญ SimCLR ต้องการ 512-8192 MoCo เสนอ momentum queue ที่เก็บ batch ในอดีต เพื่อแยกจำนวน negative ออกจากขนาด batch

### Teacher-student (DINO)

มีสองเครือข่ายที่มีสถาปัตยกรรมเดียวกัน ได้แก่ student และ teacher teacher คือ exponential moving average (EMA) ของน้ำหนักของ student ทั้งสองตัวเห็น view ที่ผ่าน augmentation ของภาพเดียวกัน output ของ student ถูกเทรนให้ตรงกับ output ของ teacher โดยไม่มี negative ที่ระบุชัดเจน

```
loss = CE( student_output(view_1),  teacher_output(view_2) )
     + CE( student_output(view_2),  teacher_output(view_1) )

teacher_weights = m * teacher_weights + (1 - m) * student_weights   (m ≈ 0.996)
```

เหตุผลที่มันไม่ collapse ไปเป็น "ทำนายค่าคงที่": output ของ teacher ถูก centre (ลบด้วย mean ของแต่ละ dimension) และ sharpen (หารด้วย temperature ที่เล็ก) การ centre ป้องกันไม่ให้ dimension เดียวครอบงำ ส่วนการ sharpen ป้องกันไม่ให้ output collapse ไปเป็น uniform

DINO คือสิ่งที่ DINOv2 ขยายต่อด้วยข้อมูล 142M ภาพที่คัดสรรแล้ว ฟีเจอร์ที่ได้คือ SOTA ปัจจุบันสำหรับ zero-shot visual retrieval และ dense prediction

### Masked reconstruction (MAE)

mask 75% ของ patch ของ input ViT แล้วส่งเฉพาะ 25% ที่มองเห็นผ่าน encoder decoder ขนาดเล็กรับ output ของ encoder พร้อม mask token ที่ตำแหน่งที่ถูก mask และถูกเทรนให้สร้างพิกเซลของ patch ที่ถูก mask กลับมา

```
Encoder:  visible 25% of patches -> features
Decoder:  features + mask tokens at masked positions -> reconstructed pixels
Loss:     MSE between reconstructed and original pixels on masked patches only
```

การออกแบบสำคัญที่ทำให้ MAE ได้ผล:

- **อัตรา mask 75%** — สูง บังคับให้ encoder เรียนรู้ฟีเจอร์เชิงความหมาย ถ้าสร้าง 25% กลับมาจะง่ายเกินไป (พิกเซลข้างเคียงสัมพันธ์กันมากจน CNN ทำได้เลย)
- **encoder/decoder แบบไม่สมมาตร** — ViT encoder ขนาดใหญ่เห็นเฉพาะ patch ที่มองเห็น ส่วน decoder ขนาดเล็ก (8 layer, 512-dim) ทำหน้าที่สร้างภาพกลับมา เร็วกว่า BEiT แบบตรงไปตรงมาถึง 3 เท่าในการ pretrain
- **เป้าหมายการสร้างกลับในพื้นที่พิกเซล** — ง่ายกว่าเป้าหมายแบบ tokenised ของ BEiT และทำงานได้ดีกว่าบน ViT

หลัง pretrain ให้ทิ้ง decoder encoder คือ feature extractor

### ทำไมต้อง 75% ไม่ใช่ 15%

BERT mask 15% ของ token ส่วน MAE mask 75% ความต่างอยู่ที่ความหนาแน่นของข้อมูล (information density)

- ภาษาธรรมชาติมี entropy สูงต่อ token การทำนาย 15% ของ token ยังยาก เพราะตำแหน่งที่ถูก mask แต่ละตำแหน่งมีคำเติมเต็มที่เป็นไปได้มากมาย
- patch ของภาพมี entropy ต่ำ บริเวณที่ไม่ถูก mask มักกำหนดพิกเซลของ patch ที่ถูก mask ได้เกือบแม่นยำ เพื่อให้การทำนายต้องใช้ความเข้าใจเชิงความหมาย จึงต้อง mask อย่างเข้มข้น

75% สูงพอที่การ extrapolate เชิงพื้นที่แบบง่ายๆ แก้งานนี้ไม่ได้ encoder จึงต้องแทนเนื้อหาของภาพ

### การประเมินด้วย linear probe

หลัง self-supervised pretraining การประเมินมาตรฐานคือ **linear probe**: freeze encoder แล้วเทรน linear classifier เพียงตัวเดียวบนด้านบนด้วย label ของ ImageNet รายงาน top-1 accuracy

- SimCLR ResNet-50: ~71% (2020)
- DINO ViT-S/16: ~77% (2021)
- MAE ViT-L/16: ~76% (2022)
- DINOv2 ViT-g/14: ~86% (2023)

linear probe เป็นการวัดคุณภาพของฟีเจอร์แบบบริสุทธิ์ ส่วนการ fine-tune มักเพิ่มอีก 2-5 จุด แต่ก็รวมผลจากการเทรน head ใหม่เข้ามาด้วย

```figure
data-augmentation
```

## สร้างเอง (Build It)

### ขั้นที่ 1: pipeline augmentation สองView

```python
import torch
import torchvision.transforms as T

two_view_train = lambda: T.Compose([
    T.RandomResizedCrop(96, scale=(0.2, 1.0)),
    T.RandomHorizontalFlip(),
    T.ColorJitter(0.4, 0.4, 0.4, 0.1),
    T.RandomGrayscale(p=0.2),
    T.ToTensor(),
])


class TwoViewDataset(torch.utils.data.Dataset):
    def __init__(self, base):
        self.base = base
        self.aug = two_view_train()

    def __len__(self):
        return len(self.base)

    def __getitem__(self, i):
        img, _ = self.base[i]
        v1 = self.aug(img)
        v2 = self.aug(img)
        return v1, v2
```

แต่ละ __getitem__ คืนสอง view ที่ผ่าน augmentation ของภาพเดียวกัน ไม่ต้องใช้ label

### ขั้นที่ 2: InfoNCE loss

```python
import torch.nn.functional as F

def info_nce(z1, z2, tau=0.1):
    """
    z1, z2: (N, D) L2-normalised embeddings of paired views
    """
    N, D = z1.shape
    z = torch.cat([z1, z2], dim=0)  # (2N, D)
    sim = z @ z.T / tau              # (2N, 2N)

    mask = torch.eye(2 * N, dtype=torch.bool, device=z.device)
    sim = sim.masked_fill(mask, float("-inf"))

    targets = torch.cat([torch.arange(N, 2 * N), torch.arange(0, N)]).to(z.device)
    return F.cross_entropy(sim, targets)
```

ทำ L2-normalise ให้ embedding ก่อนเรียกใช้ `tau=0.1` คือค่าเริ่มต้นของ SimCLR ถ้าค่าต่ำลง loss จะคมขึ้นและต้องการ negative มากขึ้น

### ขั้นที่ 3: ตรวจสอบ InfoNCE

```python
z1 = F.normalize(torch.randn(16, 32), dim=-1)
z2 = z1.clone()
loss_same = info_nce(z1, z2, tau=0.1).item()
z2_random = F.normalize(torch.randn(16, 32), dim=-1)
loss_random = info_nce(z1, z2_random, tau=0.1).item()
print(f"InfoNCE with identical pairs:  {loss_same:.3f}")
print(f"InfoNCE with random pairs:     {loss_random:.3f}")
```

คู่ที่เหมือนกันควรได้ loss ต่ำ (ใกล้ 0 สำหรับ batch ใหญ่และ temperature เย็น) คู่แบบสุ่มควรได้ $\log(2N-1) \approx \log(31) \approx 3.4$ ด้วย batch 16 คู่

### ขั้นที่ 4: masking แบบ MAE

```python
def random_mask_indices(num_patches, mask_ratio=0.75, seed=0):
    g = torch.Generator().manual_seed(seed)
    n_keep = int(num_patches * (1 - mask_ratio))
    perm = torch.randperm(num_patches, generator=g)
    visible = perm[:n_keep]
    masked = perm[n_keep:]
    return visible.sort().values, masked.sort().values


num_patches = 196
visible, masked = random_mask_indices(num_patches, mask_ratio=0.75)
print(f"visible: {len(visible)} / {num_patches}")
print(f"masked:  {len(masked)} / {num_patches}")
```

ง่าย เร็ว และให้ผลลัพธ์แน่นอนสำหรับ seed เดียวกัน การ implement MAE จริงจะทำเป็น batch และเก็บ mask แยกต่อ sample

## การใช้งาน (Use It)

DINOv2 เป็นมาตรฐานสำหรับใช้งานจริงในปี 2026:

```python
import torch
from transformers import AutoImageProcessor, AutoModel

processor = AutoImageProcessor.from_pretrained("facebook/dinov2-base")
model = AutoModel.from_pretrained("facebook/dinov2-base")
model.eval()

# Per-image embeddings for zero-shot retrieval
with torch.no_grad():
    inputs = processor(images=[pil_image], return_tensors="pt")
    outputs = model(**inputs)
    embedding = outputs.last_hidden_state[:, 0]  # CLS token
```

embedding 768-dim ที่ได้คือ backbone ของ image retrieval, dense correspondence และ pipeline zero-shot transfer สมัยใหม่ การ fine-tune บนงาน downstream แทบไม่ต้องการมากกว่า linear head

สำหรับ image-text embedding SigLIP หรือ OpenCLIP คือสิ่งที่เทียบเท่า ส่วนการ fine-tune แบบ MAE ให้ใช้ repo `timm` ซึ่งมี checkpoint ของ MAE ครบทุกตัว

## ส่งมอบ (Ship It)

บทเรียนนี้สร้างสิ่งต่อไปนี้:

- `outputs/prompt-ssl-pretraining-picker.md` — prompt ที่เลือก SimCLR / MAE / DINOv2 จากขนาดของ dataset, compute และงาน downstream
- `outputs/skill-linear-probe-runner.md` — skill ที่เขียนการประเมิน linear-probe สำหรับ encoder ที่ freeze แล้วและ dataset ที่มี label ใดๆ

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** ตรวจสอบว่า InfoNCE loss ลดลงเมื่อลด temperature สำหรับ embedding ที่จับคู่กันดี และเพิ่มขึ้นเมื่อลด temperature สำหรับ embedding แบบสุ่ม สร้างกราฟ `tau in [0.05, 0.1, 0.2, 0.5]` เทียบกับ loss
2. **(ปานกลาง)** เขียน centre buffer แบบ DINO แสดงให้เห็นว่าหากไม่มีการ centre student จะ collapse ไปเป็น vector คงที่ภายในไม่กี่ epoch
3. **(ยาก)** เทรน MAE บน CIFAR-100 โดยใช้ TinyUNet จาก Lesson 10 เป็น backbone รายงาน accuracy ของ linear probe ที่ 10, 50 และ 200 epochs แสดงให้เห็นว่า linear probe ที่ pretrain ด้วย MAE ทำผลได้ดีกว่า linear probe แบบ supervised ที่เทรนตั้งแต่ศูนย์ บนชุดย่อย 1,000 ภาพเดียวกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|----------------|----------------------|
| Self-supervised | "Label-free" | pretext task ที่สร้าง representation ที่มีประโยชน์จากข้อมูลที่ไม่มี label |
| Pretext task | "The fake task" | วัตถุประสงค์ที่ใช้ระหว่าง SSL (สร้างแพตช์กลับ, จับคู่ view); ทิ้งหลัง pretraining |
| Linear probe | "Frozen encoder + linear head" | การประเมิน SSL มาตรฐาน: เทรนเฉพาะ linear classifier บนฟีเจอร์ที่ freeze แล้ว |
| InfoNCE | "Contrastive loss" | softmax บน cosine similarity; คู่ positive คือ target class ส่วนที่เหลือคือ negative |
| EMA teacher | "Moving-average teacher" | teacher ที่มีน้ำหนักเป็น exponential moving average ของ student ใช้ใน BYOL, MoCo, DINO |
| Mask ratio | "% of patches hidden" | สัดส่วนของ patch ที่ถูก mask ระหว่าง MAE; 75% สำหรับ vision, 15% สำหรับข้อความ |
| Representation collapse | "Constant output" | ความล้มเหลวของ SSL ที่ encoder ให้ output เป็น vector คงที่สำหรับทุก input; ป้องกันด้วย centring, sharpening หรือ negative |
| DINOv2 | "Production SSL backbone" | ViT แบบ self-supervised ของ Meta ปี 2023; ฟีเจอร์ภาพอเนกประสงค์ที่แข็งแรงที่สุดในปี 2026 |

## อ่านเพิ่มเติม (Further Reading)

- [SimCLR (Chen et al., 2020)](https://arxiv.org/abs/2002.05709) — เอกสารอ้างอิงของ contrastive learning
- [DINO (Caron et al., 2021)](https://arxiv.org/abs/2104.14294) — teacher-student ด้วย momentum, centring, sharpening
- [MAE (He et al., 2022)](https://arxiv.org/abs/2111.06377) — การ pretrain แบบ masked autoencoder สำหรับ ViT
- [DINOv2 (Oquab et al., 2023)](https://arxiv.org/abs/2304.07193) — การขยาย self-supervised ViT ไปสู่ฟีเจอร์ระดับ production
