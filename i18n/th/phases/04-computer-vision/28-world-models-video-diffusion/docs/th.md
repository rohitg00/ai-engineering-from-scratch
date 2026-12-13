# World Models และ Video Diffusion (World Models & Video Diffusion)

> โมเดลวิดีโอที่ทำนายช่วงไม่กี่วินาทีถัดไปของฉาก คือตัวจำลองโลก (world simulator) และเมื่อคุณกำหนดเงื่อนไขการทำนายนั้นด้วย action ก็จะได้เกมเอนจินที่เรียนรู้มาเอง

**Type:** Learn + Build
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 10 (Diffusion), Phase 4 Lesson 12 (Video Understanding), Phase 4 Lesson 23 (DiT + Rectified Flow)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายความแตกต่างระหว่างโมเดลสร้างวิดีโอล้วน ๆ (Sora 2) กับ world model แบบ action-conditioned (Genie 3, DreamerV3)
- อธิบาย video DiT: spatio-temporal patches, การเข้ารหัสตำแหน่งแบบ 3D, joint attention ข้ามโทเคน (T, H, W)
- ไล่ลำดับว่า world model ถูกนำไปใช้ในหุ่นยนต์อย่างไร: VLM วางแผน → video model จำลอง → inverse dynamics ให้ action ออกมา
- เลือกระหว่าง Sora 2, Genie 3, Runway GWM-1 Worlds, Wan-Video และ HunyuanVideo ให้เหมาะกับงานหนึ่ง ๆ (วิดีโอเชิงสร้างสรรค์, การจำลองแบบโต้ตอบ, การสังเคราะห์ข้อมูลสำหรับรถขับเคลื่อนอัตโนมัติ)

## ปัญหา (The Problem)

การสร้างวิดีโอและการสร้างโมเดลโลกมาบรรจบกันในปี 2026 โมเดลที่สร้างวิดีโอที่สอดคล้องกันได้ยาวหนึ่งนาที ในแง่หนึ่งได้เรียนรู้แล้วว่าโลกเคลื่อนไหวอย่างไร ได้แก่ object permanence, แรงโน้มถ่วง, เหตุและผล และสไตล์ ถ้าคุณกำหนดเงื่อนไขการทำนายนั้นด้วย action (เดินไปทางซ้าย, เปิดประตู) โมเดลวิดีโอจะกลายเป็นตัวจำลองที่เรียนรู้ได้ ซึ่งสามารถแทนที่เกมเอนจิน ซิมูเลเตอร์การขับขี่ หรือสภาพแวดล้อมของหุ่นยนต์ได้

ผลกระทบเป็นรูปธรรม Genie 3 สร้างสภาพแวดล้อมที่เล่นได้จากภาพเพียงภาพเดียว Runway GWM-1 Worlds สังเคราะห์ฉากที่สำรวจได้ไม่มีที่สิ้นสุด Sora 2 สร้างวิดีโอยาวหนึ่งนาทีพร้อมเสียงที่ซิงโครไนซ์และฟิสิกส์ที่ถูกจำลองไว้ NVIDIA Cosmos-Drive, Wayve Gaia-2 และ Tesla DrivingWorld สร้างวิดีโอการขับขี่ที่สมจริงเพื่อใช้เป็นข้อมูลเทรนสำหรับรถขับเคลื่อนอัตโนมัติ แนวทาง world-model กำลังเข้ามาแทนที่การเรียนรู้จาก sim-to-real ในงานหุ่นยนต์อย่างเงียบ ๆ

บทเรียนนี้เป็นบทเรียนภาพรวม (big picture) ของ Phase 4 เชื่อมการสร้างภาพ การทำความเข้าใจวิดีโอ และการให้เหตุผลแบบ agentic เข้าด้วยกันเป็นรูปแบบสถาปัตยกรรมที่งานวิจัยหลักกำลังมุ่งไป

## แนวคิด (The Concept)

### สามตระกูลของการสร้างโมเดลโลก

```mermaid
flowchart LR
    subgraph GEN["Pure video generation"]
        G1["Text / image prompt"] --> G2["Video DiT"] --> G3["Video frames"]
    end
    subgraph ACTION["Action-conditioned world model"]
        A1["Past frames + action"] --> A2["Latent-action video DiT"] --> A3["Next frames"]
        A3 --> A1
    end
    subgraph RL["World models for RL (DreamerV3)"]
        R1["State + action"] --> R2["Latent transition model"] --> R3["Next latent + reward"]
        R3 --> R1
    end

    style GEN fill:#dbeafe,stroke:#2563eb
    style ACTION fill:#fef3c7,stroke:#d97706
    style RL fill:#dcfce7,stroke:#16a34a
```

- **Sora 2** เป็นการสร้างวิดีโอล้วน ๆ ที่ถูกกำหนดเงื่อนไขด้วย prompt ไม่มีอินเทอร์เฟซ action คุณไม่สามารถ "บังคับทิศทาง" มันขณะกำลังสร้างได้
- **Genie 3**, **GWM-1 Worlds**, **Mirage / Magica** เป็นโมเดลโลกแบบ action-conditioned มันอนุมาน latent action จากวิดีโอที่สังเกตได้ แล้วกำหนดเงื่อนไขการทำนายเฟรมถัดไปด้วย action แบบโต้ตอบได้ คุณกดปุ่มหรือขยับกล้อง และฉากจะตอบสนอง
- **DreamerV3** และตระกูล world-model ของ RL แบบคลาสสิกทำนายใน latent space โดยมีการกำหนดเงื่อนไข action อย่างชัดเจน และเทรนด้วยสัญญาณ reward มีองค์ประกอบด้านภาพน้อยกว่า แต่มีประโยชน์กับ RL ที่ใช้ตัวอย่างน้อย

### สถาปัตยกรรม Video DiT

```
Video latent:          (C, T, H, W)
Patchify (spatial):    grid of P_h x P_w patches per frame
Patchify (temporal):   group P_t frames into a temporal patch
Resulting tokens:      (T / P_t) * (H / P_h) * (W / P_w) tokens
```

Positional encoding เป็นแบบ 3D: rotary หรือ learned embedding สำหรับพิกัด (t, h, w) แต่ละจุด Attention อาจเป็นแบบใดแบบหนึ่งต่อไปนี้:

- **Full joint** — ทุกโทเคนเข้าไป attend ทุกโทเคน $O(N^2)$ กับ $N$ โทเคน ซึ่งแพงเกินไปสำหรับวิดีโอยาว
- **Divided** — สลับระหว่าง temporal attention (ตำแหน่งเชิงพื้นที่เดียวกัน ข้ามเวลา: `(H*W) * T^2`) กับ spatial attention (timestep เดียวกัน ข้ามพื้นที่: `T * (H*W)^2`) ใช้โดย TimeSformer และ video DiT ส่วนใหญ่
- **Window** — หน้าต่างเฉพาะที่ใน (t, h, w) ใช้โดย Video Swin

Video diffusion model ทุกตัวในปี 2026 ใช้รูปแบบใดรูปแบบหนึ่งจากสามแบบนี้ ร่วมกับการปรับเงื่อนไขด้วย AdaLN (บทเรียนที่ 23) และ rectified flow

### การกำหนดเงื่อนไขด้วย action: latent action models

Genie เรียนรู้ **latent action** ต่อเฟรม โดยทำนาย action ระหว่างคู่เฟรมที่ต่อเนื่องกันแบบ discriminative จากนั้น decoder ของโมเดลจะกำหนดเงื่อนไขด้วย latent action ที่อนุมานได้ ไม่ใช่ด้วยปุ่มคีย์บอร์ดที่ระบุไว้ชัดเจน ตอนอินเฟอเรนซ์ ผู้ใช้สามารถระบุ latent action (หรือสุ่มจาก prior ใหม่) และโมเดลจะสร้างเฟรมถัดไปที่สอดคล้องกับ action นั้น

Sora ข้ามอินเทอร์เฟซ action ไปเลย decoder ของมันทำนาย spacetime token ถัดไปจาก spacetime token ที่ผ่านมา Prompt กำหนดจุดเริ่มต้น แต่ไม่มีอะไรบังคับทิศทางมันระหว่างการสร้าง

### ความสมเหตุสมผลทางกายภาพ

การเปิดตัว Sora 2 ในปี 2026 โฆษณาอย่างชัดเจนถึง **ความสมเหตุสมผลทางกายภาพ** ได้แก่ น้ำหนัก สมดุล object permanence และเหตุกับผล ทีมวัดผลด้วยคะแนนความสมเหตุสมผลที่ให้คะแนนด้วยมือ โมเดลนี้ดีขึ้นอย่างเห็นได้ชัดในกรณีวัตถุตกลงมา ตัวละครชนกัน และความล้มเหลวที่ตั้งใจให้เกิด (เช่น กระโดดพลาด) เมื่อเทียบกับ Sora 1

ความสมเหตุสมผลยังคงเป็นโหมดความล้มเหลวหลัก วิดีโอในปี 2024-2025 ที่คนกินสปาเก็ตตีหรือดื่มจากแก้ว เผยให้เห็นว่าโมเดลขาดการแทนค่าวัตถุที่คงอยู่ โมเดลในปี 2026 (Sora 2, Runway Gen-5, HunyuanVideo) ลดปัญหาเหล่านี้ลงได้ แต่ยังไม่สามารถกำจัดได้ทั้งหมด

### โมเดลโลกสำหรับการขับขี่อัตโนมัติ

โมเดลโลกสำหรับการขับขี่สร้างฉากถนนที่สมจริง โดยกำหนดเงื่อนไขด้วยเส้นทาง bounding box หรือแผนที่นำทาง การใช้งาน:

- **Cosmos-Drive-Dreams** (NVIDIA) — สร้างวิดีโอการขับขี่หลายนาทีสำหรับเทรน RL
- **Gaia-2** (Wayve) — การสังเคราะห์ฉากที่กำหนดเงื่อนไขด้วยเส้นทางสำหรับประเมินนโยบาย
- **DrivingWorld** (Tesla) — จำลองสภาพอากาศ ช่วงเวลาของวัน และสภาพการจราจรที่หลากหลาย
- **Vista** (ByteDance) — การสังเคราะห์ฉากการขับขี่แบบตอบสนอง

โมเดลเหล่านี้มาแทนที่การเก็บข้อมูลในโลกจริงที่มีค่าใช้จ่ายสูงสำหรับกรณีพิเศษ เช่น คนเดินข้ามถนนกลางคืน สี่แยกที่มีน้ำแข็ง หรือยานพาหนะรูปแบบแปลก ๆ ซึ่งมิฉะนั้นจะต้องขับรถเป็นล้านไมล์

### สแต็กหุ่นยนต์: VLM + video model + inverse dynamics

ลูปหุ่นยนต์สามองค์ประกอบที่กำลังเกิดขึ้น:

1. **VLM** แยกวิเคราะห์เป้าหมาย ("หยิบแก้วสีแดง") และวางแผนลำดับ action ระดับสูง
2. **โมเดลสร้างวิดีโอ** จำลองว่าการทำแต่ละ action จะออกมาหน้าตาเป็นอย่างไร โดยทำนาย observation ล่วงหน้า N เฟรม
3. **โมเดล inverse dynamics** ดึงคำสั่งมอเตอร์ที่เป็นรูปธรรมซึ่งจะให้ observation เหล่านั้น

สิ่งนี้มาแทนการ reward shaping และ RL ที่ต้องใช้ตัวอย่างจำนวนมาก โดย world model ทำหน้าที่จินตนาการ ส่วน inverse dynamics ปิดลูปการขับเคลื่อน Genie Envisioner เป็นหนึ่งในการนำไปใช้จริง และกลุ่มวิจัยจำนวนมากกำลังลู่เข้าสู่โครงสร้างนี้

### การประเมินผล

- **คุณภาพภาพ** — FVD (Fréchet Video Distance), การศึกษาจากผู้ใช้
- **ความสอดคล้องกับ prompt** — CLIPScore ต่อเฟรม การประเมินแบบ VQA
- **ความสมเหตุสมผลทางกายภาพ** — ให้คะแนนด้วยมือบนชุดเบนช์มาร์ก (เบนช์มาร์กภายในของ Sora 2, VBench)
- **ความควบคุมได้** (สำหรับโมเดลโลกแบบโต้ตอบ) — ความสอดคล้องระหว่าง action → observation คุณสามารถย้อนกลับไปยังสถานะก่อนหน้าได้หรือไม่

### ภาพรวมโมเดลในปี 2026

| Model | Use | Parameters | Output | License |
|-------|-----|------------|--------|---------|
| Sora 2 | text-to-video, audio | — | 1-min 1080p + audio | API only |
| Runway Gen-5 | text/image-to-video | — | 10s clips | API |
| Runway GWM-1 Worlds | interactive world | — | infinite 3D rollout | API |
| Genie 3 | interactive world from image | 11B+ | playable frames | research preview |
| Wan-Video 2.1 | open text-to-video | 14B | high-quality clips | non-commercial |
| HunyuanVideo | open text-to-video | 13B | 10s clips | permissive |
| Cosmos / Cosmos-Drive | autonomous driving sim | 7-14B | driving scenes | NVIDIA open |
| Magica / Mirage 2 | AI-native game engine | — | modifiable worlds | product |

```figure
v4-world-rollout
```

## สร้างเอง (Build It)

### ขั้นที่ 1: 3D patchify สำหรับวิดีโอ

```python
import torch
import torch.nn as nn


class VideoPatch3D(nn.Module):
    def __init__(self, in_channels=4, dim=64, patch_t=2, patch_h=2, patch_w=2):
        super().__init__()
        self.proj = nn.Conv3d(
            in_channels, dim,
            kernel_size=(patch_t, patch_h, patch_w),
            stride=(patch_t, patch_h, patch_w),
        )
        self.patch_t = patch_t
        self.patch_h = patch_h
        self.patch_w = patch_w

    def forward(self, x):
        # x: (N, C, T, H, W)
        x = self.proj(x)
        n, c, t, h, w = x.shape
        tokens = x.reshape(n, c, t * h * w).transpose(1, 2)
        return tokens, (t, h, w)
```

3D conv ที่มี stride เท่ากับ kernel ทำหน้าที่เป็น spatio-temporal patchifier `(T, H, W) -> (T/2, H/2, W/2)` กริดของโทเคน

### ขั้นที่ 2: การเข้ารหัสตำแหน่งแบบ rotary 3 มิติ

Rotary Position Embeddings (RoPE) ถูกนำไปใช้แยกกันตามแกน `t`, `h`, `w`:

```python
def rope_3d(tokens, t_dim, h_dim, w_dim, grid):
    """
    tokens: (N, T*H*W, D)
    grid: (T, H, W) sizes
    t_dim + h_dim + w_dim == D
    """
    T, H, W = grid
    n, seq, d = tokens.shape
    if t_dim + h_dim + w_dim != d:
        raise ValueError(f"t_dim+h_dim+w_dim ({t_dim}+{h_dim}+{w_dim}) must equal D={d}")
    assert seq == T * H * W
    t_idx = torch.arange(T, device=tokens.device).repeat_interleave(H * W)
    h_idx = torch.arange(H, device=tokens.device).repeat_interleave(W).repeat(T)
    w_idx = torch.arange(W, device=tokens.device).repeat(T * H)
    # Simplified: just scale channels by frequencies. Real RoPE rotates pairs.
    freqs_t = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(t_dim // 2, device=tokens.device) / (t_dim // 2))
    freqs_h = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(h_dim // 2, device=tokens.device) / (h_dim // 2))
    freqs_w = torch.exp(-torch.log(torch.tensor(10000.0)) * torch.arange(w_dim // 2, device=tokens.device) / (w_dim // 2))
    emb_t = torch.cat([torch.sin(t_idx[:, None] * freqs_t), torch.cos(t_idx[:, None] * freqs_t)], dim=-1)
    emb_h = torch.cat([torch.sin(h_idx[:, None] * freqs_h), torch.cos(h_idx[:, None] * freqs_h)], dim=-1)
    emb_w = torch.cat([torch.sin(w_idx[:, None] * freqs_w), torch.cos(w_idx[:, None] * freqs_w)], dim=-1)
    return tokens + torch.cat([emb_t, emb_h, emb_w], dim=-1)
```

เป็นรูปแบบบวกที่ลดรูปแล้ว RoPE จริงจะหมุนช่องสัญญาณที่จับคู่กันด้วยความถี่ต่าง ๆ แต่ข้อมูลตำแหน่งเหมือนกัน

### ขั้นที่ 3: บล็อก divided attention

```python
class DividedAttentionBlock(nn.Module):
    def __init__(self, dim=64, heads=2):
        super().__init__()
        self.time_attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.space_attn = nn.MultiheadAttention(dim, heads, batch_first=True)
        self.ln1 = nn.LayerNorm(dim)
        self.ln2 = nn.LayerNorm(dim)
        self.ln3 = nn.LayerNorm(dim)
        self.mlp = nn.Sequential(nn.Linear(dim, 4 * dim), nn.GELU(), nn.Linear(4 * dim, dim))

    def forward(self, x, grid):
        T, H, W = grid
        n, seq, d = x.shape
        # time attention: same (h, w), across t
        xt = x.view(n, T, H * W, d).permute(0, 2, 1, 3).reshape(n * H * W, T, d)
        a, _ = self.time_attn(self.ln1(xt), self.ln1(xt), self.ln1(xt), need_weights=False)
        xt = (xt + a).reshape(n, H * W, T, d).permute(0, 2, 1, 3).reshape(n, seq, d)
        # space attention: same t, across (h, w)
        xs = xt.view(n, T, H * W, d).reshape(n * T, H * W, d)
        a, _ = self.space_attn(self.ln2(xs), self.ln2(xs), self.ln2(xs), need_weights=False)
        xs = (xs + a).reshape(n, T, H * W, d).reshape(n, seq, d)
        xs = xs + self.mlp(self.ln3(xs))
        return xs
```

time attention จะ attend ภายในแต่ละตำแหน่งเชิงพื้นที่ข้ามเวลา ส่วน space attention จะ attend ภายในแต่ละเฟรมข้ามตำแหน่ง เป็นการดำเนินการ $O(T^2 + (HW)^2)$ สองครั้งแทนที่จะเป็น $O((THW)^2)$ ครั้งเดียว นี่คือแกนหลักของ TimeSformer และ video DiT สมัยใหม่ทุกตัว

### ขั้นที่ 4: ประกอบ video DiT ขนาดเล็ก

```python
class TinyVideoDiT(nn.Module):
    def __init__(self, in_channels=4, dim=64, depth=2, heads=2):
        super().__init__()
        self.patch = VideoPatch3D(in_channels=in_channels, dim=dim, patch_t=2, patch_h=2, patch_w=2)
        self.blocks = nn.ModuleList([DividedAttentionBlock(dim, heads) for _ in range(depth)])
        self.out = nn.Linear(dim, in_channels * 2 * 2 * 2)

    def forward(self, x):
        tokens, grid = self.patch(x)
        for blk in self.blocks:
            tokens = blk(tokens, grid)
        return self.out(tokens), grid
```

นี่ไม่ใช่ตัวสร้างวิดีโอที่ใช้งานได้จริง แต่เป็นเดโมเชิงโครงสร้างที่แสดงให้เห็นว่าทุกส่วนมีรูปร่างถูกต้อง

### ขั้นที่ 5: ตรวจสอบรูปร่าง

```python
vid = torch.randn(1, 4, 8, 16, 16)  # (N, C, T, H, W)
model = TinyVideoDiT()
out, grid = model(vid)
print(f"input  {tuple(vid.shape)}")
print(f"tokens grid {grid}")
print(f"output {tuple(out.shape)}")
```

คาดว่าจะได้ `grid = (4, 8, 8)` และ `out = (1, 256, 32)` หลังการ patch จากนั้น head จะ project ไปเป็น spatio-temporal patch ต่อโทเคน พร้อมที่จะถูก un-patchify กลับเป็นวิดีโอ

## นำไปใช้งาน (Use It)

รูปแบบการเข้าถึงสำหรับโปรดักชันในปี 2026:

- **Sora 2 API** (OpenAI) — text-to-video พร้อมเสียงที่ซิงโครไนซ์ ราคาสูง
- **Runway Gen-5 / GWM-1** (Runway) — image-to-video, โลกแบบโต้ตอบ
- **Wan-Video 2.1 / HunyuanVideo** — โอเพนซอร์ส โฮสต์เองได้
- **Cosmos / Cosmos-Drive** (NVIDIA) — น้ำหนักโมเดลการจำลองการขับขี่แบบเปิด
- **Genie 3** — อยู่ในช่วง research preview ต้องขอสิทธิ์เข้าถึง

สำหรับการสร้างเดโม world-model แบบโต้ตอบ ให้เริ่มด้วย Wan-Video เพื่อคุณภาพ แล้วเพิ่ม latent-action adapter เพื่อให้โต้ตอบได้ สำหรับการจำลองการขับขี่อัตโนมัติ Cosmos-Drive คือจุดอ้างอิงแบบเปิดของปี 2026

สำหรับหุ่นยนต์ สแต็กที่ใช้งานจริงเป็นดังนี้:

1. เป้าหมายภาษา -> VLM (Qwen3-VL) -> แผนระดับสูง
2. แผน -> video model แบบ latent-action -> rollout ที่จินตนาการขึ้น
3. Rollout -> โมเดล inverse dynamics -> action ระดับต่ำ
4. Action ที่ถูกทำ -> observation ป้อนกลับไปยังขั้นที่ 1

## ส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-video-model-picker.md` — เลือกระหว่าง Sora 2 / Runway / Wan / HunyuanVideo / Cosmos ตามงาน ใบอนุญาต และ latency
- `outputs/skill-physical-plausibility-checks.md` — skill ที่กำหนดการตรวจสอบอัตโนมัติ (object permanence, แรงโน้มถ่วง, ความต่อเนื่อง) ที่จะรันกับวิดีโอที่สร้างขึ้นทุกชิ้นก่อนส่งมอบ
## แบบฝึกหัด (Exercises)

1. **(ง่าย)** คำนวณจำนวน token ของวิดีโอ 360p ความยาว 5 วินาที ที่ patch-t=2, patch-h=8, patch-w=8 และให้เหตุผลเรื่องหน่วยความจำของ attention ที่ขนาดนี้
2. **(ปานกลาง)** แทนที่ divided attention block ด้านบนด้วย joint attention block เต็มรูปแบบ แล้ววัด shape และจำนวนพารามิเตอร์ อธิบายว่าทำไม divided attention จึงจำเป็นสำหรับโมเดลวิดีโอจริง
3. **(ยาก)** สร้าง latent-action video model ขั้นต่ำ: ใช้ dataset ของ triple (frame_t, action_t, frame_{t+1}) จากเกม 2D แบบง่ายเกมใดก็ได้ เทรน video DiT ขนาดเล็กที่มีเงื่อนไขจาก action embedding และแสดงให้เห็นว่า action ต่างกันให้เฟรมถัดไปที่ต่างกัน

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| World model | "ตัวจำลองที่เรียนรู้มา" | โมเดลที่ทำนายสิ่งที่จะสังเกตได้ในอนาคต เมื่อกำหนด state และ action |
| Video DiT | "ทรานส์ฟอร์เมอร์เชิงกาลอวกาศ" | Diffusion transformer ที่ใช้ 3D patchification และ divided attention |
| Latent action | "การควบคุมที่อนุมานได้" | latent action แบบ discrete หรือ continuous ที่อนุมานจากคู่เฟรม ใช้กำหนดเงื่อนไขการสร้างเฟรมถัดไป |
| Divided attention | "เวลาก่อน แล้วค่อยเป็นพื้นที่" | attention สองขั้นต่อหนึ่ง block คือข้ามเวลาก่อน แล้วข้ามพื้นที่ เพื่อให้ $O(N^2)$ จัดการได้ |
| Object permanence | "สิ่งต่างๆ ยังคงอยู่จริง" | คุณสมบัติของฉากที่โมเดลวิดีโอต้องเรียนรู้ จุดล้มเหลวคลาสสิกคืออาหารและแก้ว |
| FVD | "Fréchet Video Distance" | เทียบเท่า FID สำหรับวิดีโอ เป็นเมตริกหลักด้านคุณภาพภาพ |
| Inverse dynamics model | "จากการสังเกตไปสู่ action" | เมื่อกำหนด (state, next state) ให้ผลลัพธ์เป็น action ที่เชื่อมสองสถานะนั้น ทำให้ลูปของงานหุ่นยนต์สมบูรณ์ |
| Cosmos-Drive | "ตัวจำลองการขับขี่ของ NVIDIA" | world model ด้านการขับขี่อัตโนมัติแบบ open-weights สำหรับ RL และการประเมินผล |

## อ่านเพิ่มเติม (Further Reading)

- [รายงานทางเทคนิคของ Sora (OpenAI)](https://openai.com/index/video-generation-models-as-world-simulators/)
- [Genie: Generative Interactive Environments (Bruce et al., 2024)](https://arxiv.org/abs/2402.15391) — world model แบบ latent action
- [TimeSformer (Bertasius et al., 2021)](https://arxiv.org/abs/2102.05095) — divided attention สำหรับ video transformer
- [DreamerV3 (Hafner et al., 2023)](https://arxiv.org/abs/2301.04104) — world model สำหรับ RL
- [Cosmos-Drive-Dreams (NVIDIA, 2025)](https://research.nvidia.com/labs/toronto-ai/cosmos-drive-dreams/) — world model ด้านการขับขี่
- [10 อันดับโมเดลสร้างวิดีโอยอดนิยมปี 2026 (DataCamp)](https://www.datacamp.com/blog/top-video-generation-models)
- [From Video Generation to World Model — repo รวบรวมงานสำรวจ](https://github.com/ziqihuangg/Awesome-From-Video-Generation-to-World-Model/)
