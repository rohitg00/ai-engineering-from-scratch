# การสร้างโมเดล 3D (3D Generation)

> 3D คือรูปแบบข้อมูลที่การนำความรู้จาก 2D ไปใช้กับ 3D ให้ผลดีที่สุด ความก้าวหน้าสำคัญในปี 2023 คือ 3D Gaussian Splatting ส่วนกระแสการสร้างเชิงกำเนิดในช่วงปี 2024-2026 นำ multi-view diffusion มาต่อยอดกับการสร้างรูป 3D ขึ้นใหม่ เพื่อสร้างวัตถุและฉากจาก prompt หรือรูปภาพเพียงรูปเดียว

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 4 (Vision), Phase 8 · 07 (Latent Diffusion)
**Time:** ~45 minutes

## ปัญหา (The Problem)

การจัดการเนื้อหา 3D ยากมาก:

- **Representation.** Mesh, point cloud, voxel grid, signed distance field (SDF), neural radiance field (NeRF) และ 3D Gaussian แต่ละแบบมีข้อแลกเปลี่ยนของตัวเอง
- **Data scarcity.** ImageNet มีรูป 14M รูป ส่วน dataset 3D ที่สะอาดและใหญ่ที่สุด (Objaverse-XL, 2023) มีวัตถุประมาณ 10M ชิ้น ซึ่งส่วนใหญ่มีคุณภาพต่ำ
- **Memory.** voxel grid ขนาด 512³ มี 128M voxel และ NeRF ของฉากที่ใช้งานได้จริงต้องการ 1M sample ต่อ ray การสร้างข้อมูลจึงยากกว่าการสร้างใหม่จากข้อมูลเดิม
- **Supervision.** สำหรับรูป 2D คุณมี pixel อยู่แล้ว แต่สำหรับ 3D คุณมักมีมุมมอง 2D เพียงไม่กี่มุมและต้องยกระดับขึ้นเป็น 3D เอง

สแตกปี 2026 แยกปัญหาทั้งสองออกจากกัน ขั้นแรกสร้าง *รูป 2D หลายมุมมอง* ด้วย diffusion model ขั้นที่สองนำ *การแทนค่า 3D* (โดยทั่วไปคือ Gaussian splatting) ไปเข้ากับรูปเหล่านั้น

## แนวคิด (The Concept)

![3D generation: multi-view diffusion + 3D reconstruction](../assets/3d-generation.svg)

### Representation: 3D Gaussian Splatting (Kerbl et al., 2023)

แทนฉากด้วยกลุ่ม 3D Gaussian ประมาณ 1M ตัว แต่ละตัวมีพารามิเตอร์ 59 ค่า ได้แก่ ตำแหน่ง (3), covariance (6 หรือ quaternion 4 + scale 3), opacity (1) และสี spherical-harmonics (48 ที่ degree 3, 3 ที่ degree 0)

การ render คือ projection กับ alpha-compositing ซึ่งเร็ว (ประมาณ 100 fps ที่ 1080p บน 4090) และ differentiable สามารถ fit ได้ด้วย gradient descent เทียบกับรูปจริง ฉากหนึ่งฉากใช้เวลา fit 5-30 นาทีบน GPU ทั่วไป

มีนวัตกรรมเพิ่มเติมสองอย่างในช่วงปี 2023-2024:
- **Generative Gaussian splats.** โมเดลอย่าง LGM, LRM และ InstantMesh ทำนาย Gaussian cloud ได้โดยตรงจากรูปหนึ่งหรือไม่กี่รูป
- **4D Gaussian Splatting.** Gaussian ที่มี offset รายเฟรม สำหรับฉากที่เคลื่อนไหว

### Multi-view diffusion

Fine-tune pretrained image diffusion model ให้สร้างหลายมุมมองที่สอดคล้องกันของวัตถุเดียวกันจาก text prompt หรือรูปเดียว ตัวอย่างเช่น Zero123 (Liu et al., 2023), MVDream (Shi et al., 2023), SV3D (Stability, 2024), CAT3D (Google, 2024) โดยทั่วไปจะ output 4-16 มุมมองรอบวัตถุ แล้วยกระดับเป็น 3D ด้วย Gaussian splatting หรือ NeRF

### Text-to-3D pipelines

| Model | Input | Output | Time |
|-------|-------|--------|------|
| DreamFusion (2022) | text | NeRF via SDS | ~1 hour per asset |
| Magic3D | text | mesh + texture | ~40 min |
| Shap-E (OpenAI, 2023) | text | implicit 3D | ~1 min |
| SJC / ProlificDreamer | text | NeRF / mesh | ~30 min |
| LRM (Meta, 2023) | image | triplane | ~5 s |
| InstantMesh (2024) | image | mesh | ~10 s |
| SV3D (Stability, 2024) | image | novel views | ~2 min |
| CAT3D (Google, 2024) | 1-64 images | 3D NeRF | ~1 min |
| TripoSR (2024) | image | mesh | ~1 s |
| Meshy 4 (2025) | text + image | PBR mesh | ~30 s |
| Rodin Gen-1.5 (2025) | text + image | PBR mesh | ~60 s |
| Tencent Hunyuan3D 2.0 (2025) | image | mesh | ~30 s |

ทิศทางปี 2025-2026: โมเดล text-to-mesh แบบตรงที่มี PBR material เหมาะกับ game engine ส่วนขั้นกลางแบบ multi-view diffusion ยังเป็นสูตรที่ให้ผลดีที่สุดสำหรับวัตถุทั่วไป

### NeRF (เพื่อความเข้าใจบริบท)

Neural Radiance Field (Mildenhall et al., 2020) MLP ขนาดเล็กรับ `(x, y, z, view direction)` และ output `(color, density)` การ render ทำโดยการ integrate ตาม ray ให้คุณภาพดีกว่าการสังเคราะห์มุมมองใหม่จาก mesh แต่การ render ช้ากว่า 100-1000 เท่า ปัจจุบันถูกแทนที่ด้วย Gaussian splatting สำหรับงาน real-time ส่วนใหญ่ แต่ยังเป็นที่นิยมในงานวิจัย

```figure
v4-3d-multiview
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน "Gaussian splatting" 2D แบบง่ายเพื่อ fit ภาพเป้าหมายสังเคราะห์ (gradient ที่นุ่มนวล) ให้เป็นผลรวมของ 2D Gaussian splat ปรับ position, color และ covariance ด้วย gradient descent เพื่อให้ตรงกับเป้าหมาย คุณจะเห็นสองการดำเนินการหลัก คือ forward render (splat + alpha-composite) และการ fit ด้วย gradient descent

### ขั้นที่ 1: 2D Gaussian splat

```python
def gaussian_at(x, y, gaussian):
    px, py = gaussian["pos"]
    sigma = gaussian["sigma"]
    d2 = (x - px) ** 2 + (y - py) ** 2
    return math.exp(-d2 / (2 * sigma * sigma))
```

### ขั้นที่ 2: render โดยการรวม splat

```python
def render(image_size, gaussians):
    img = [[0.0] * image_size for _ in range(image_size)]
    for g in gaussians:
        for y in range(image_size):
            for x in range(image_size):
                img[y][x] += g["color"] * gaussian_at(x, y, g)
    return img
```

Real 3D Gaussian splatting เรียง Gaussian ตามความลึกแล้ว alpha-composite ตามลำดับ ส่วน toy 2D ของเราแค่รวมค่าเข้าด้วยกัน

### ขั้นที่ 3: fit ด้วย gradient descent

```python
for step in range(steps):
    pred = render(size, gaussians)
    loss = mse(pred, target)
    gradients = compute_grads(pred, target, gaussians)
    update(gaussians, gradients, lr)
```

## ข้อควรระวัง (Pitfalls)

- **View inconsistency.** หากสร้าง 4 มุมมองแยกกันและแต่ละมุมมองมีโครงสร้างวัตถุไม่ตรงกัน การ fit 3D จะเบลอ วิธีแก้คือใช้ multi-view diffusion ที่มี shared attention
- **Back-side hallucination.** การแปลงจากรูปเดียวเป็น 3D ต้องสร้างด้านที่มองไม่เห็นขึ้นมาเอง คุณภาพจึงแตกต่างกันมาก
- **Gaussian splat explosion.** การเทรนที่ไม่มีข้อจำกัดจะทำให้จำนวน splat พุ่งถึง 10M และ overfit การใช้ densification และ pruning heuristic (จากเปเปอร์ 3D-GS ต้นฉบับ) เป็นสิ่งจำเป็น
- **Topology issues.** Mesh ที่ได้จาก implicit field (SDF) มักมีรูหรือการตัดกันของตัวเอง ควรรัน remesher (เช่น voxel remesh ของ Blender) ก่อนส่งงาน
- **License ของข้อมูลเทรน.** Objaverse มี license ปะปนกัน และการใช้เชิงพาณิชย์ขึ้นอยู่กับแต่ละโมเดล

## การนำไปใช้ (Use It)

| Task | ตัวเลือกปี 2026 |
|------|-----------|
| การสร้างฉากใหม่จากรูปถ่าย | Gaussian splatting (3DGS, Gsplat, Scaniverse) |
| Text-to-3D object สำหรับเกม | Meshy 4 หรือ Rodin Gen-1.5 (output เป็น PBR) |
| Image-to-3D | Hunyuan3D 2.0, TripoSR, InstantMesh |
| การสังเคราะห์มุมมองใหม่จากรูปไม่กี่รูป | CAT3D, SV3D |
| การสร้างฉากที่เคลื่อนไหวใหม่ | 4D Gaussian Splatting |
| Avatar / มนุษย์ที่สวมเสื้อผ้า | Gaussian Avatar, HUGS |
| งานวิจัย / SOTA | อะไรก็ตามที่เพิ่งออกมาสัปดาห์ที่แล้ว |

สำหรับการส่งมอบ 3D ระดับโปรดักชันในไปป์ไลน์เกมหรือ e-commerce: Meshy 4 หรือ Rodin Gen-1.5 ให้ output เป็น PBR mesh ที่นำเข้า Unity / Unreal ได้ทันที

## ส่งมอบ (Ship It)

บันทึก `outputs/skill-3d-pipeline.md` Skill รับ brief 3D (input: text / รูปเดียว / หลายรูป; output: mesh / splat / NeRF; การใช้งาน: render / เกม / VR) และ output ออกมาเป็น: pipeline (multi-view diffusion + fit หรือโมเดล mesh โดยตรง), base model, งบประมาณการทำซ้ำ, การประมวลผลหลัง topology และช่อง material ที่ต้องใช้

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` ด้วย Gaussian 4, 16, 64 ตัว รายงาน MSE สุดท้ายเทียบกับเป้าหมาย
2. **ปานกลาง.** ขยายไปเป็น Gaussian ที่มีสี (RGB) ยืนยันว่าการสร้างใหม่ตรงกับรูปแบบสีของเป้าหมาย
3. **ยาก.** ใช้ gsplat หรือ Nerfstudio สร้างวัตถุจริงขึ้นใหม่จากการถ่ายภาพ 50 รูป รายงานเวลาในการ fit และ SSIM สุดท้ายบน held-out view

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|-----------------------|
| 3D Gaussian Splatting | "3DGS" | ฉากที่แทนด้วยกลุ่ม 3D Gaussian พร้อม differentiable alpha-composite render |
| NeRF | "Neural radiance field" | MLP ที่ output สีและ density ณ จุด 3D หนึ่งจุด render ด้วยการ integrate ตาม ray |
| Triplane | "Three 2-D planes" | แยก 3D ออกเป็นสาม feature grid 2 มิติที่เรียงตามแกน ถูกกว่า volumetric |
| SDS | "Score distillation sampling" | เทรนโมเดล 3D โดยใช้ score ของ 2D diffusion เป็น pseudo-gradient |
| Multi-view diffusion | "Many views at once" | Diffusion model ที่ output ชุดมุมมองกล้องที่สอดคล้องกันเป็นชุด |
| PBR | "Physically-based rendering" | Material ที่มีช่อง albedo, roughness, metallic และ normal |
| Densification | "Grow splats" | Heuristic การเทรน 3DGS: แยก / โคลน splat ในบริเวณที่ gradient สูง |

## หมายเหตุการใช้งานจริง: 3D ยังไม่มี substrate ร่วมกัน (Production note: 3D has no shared substrate yet)

ต่างจาก image (latent diffusion + DiT) และ video (spatiotemporal DiT) 3D ยังไม่มี runtime หลักเพียงตัวเดียวในปี 2026 แผนผังการตัดสินใจเรื่อง production แยกตาม representation:

- **NeRF / triplane.** Inference คือ ray-marching บวกกับการ forward MLP ต่อหนึ่ง sample การ render 512² ต้องใช้การ forward MLP หลายล้านครั้ง ควร batch ray sample ให้มากที่สุด และใช้ SDPA/xformers ได้
- **Multi-view diffusion + LRM reconstruction.** Pipeline สองขั้น ขั้นที่ 1 (multi-view DiT) เป็น diffusion server เหมือนใน Lesson 07 ขั้นที่ 2 (LRM transformer) เป็นการ forward pass เดียวทั้ง view โปรไฟล์ latency โดยรวมคือ "diffusion + one-shot" จึงควรเลือก serving primitive ของแต่ละขั้นให้เหมาะสม
- **SDS / DreamFusion.** เป็นการ optimize รายชิ้น ไม่ใช่ inference จึงควรสร้างเป็น job ไม่ใช่ request handler

สำหรับผลิตภัณฑ์ส่วนใหญ่ในปี 2026 คำตอบที่เหมาะสมคือ "รันโมเดล multi-view diffusion เมื่อมี request, reconstruct เป็น 3DGS แบบ asynchronous และเสิร์ฟ 3DGS สำหรับการดูแบบ real-time" วิธีนี้แบ่งงานได้ชัดเจนระหว่าง GPU-inference server (เร็ว) และ offline optimizer (ช้า)

## อ่านเพิ่มเติม (Further Reading)

- [Mildenhall et al. (2020). NeRF: Representing Scenes as Neural Radiance Fields](https://arxiv.org/abs/2003.08934) — NeRF.
- [Kerbl et al. (2023). 3D Gaussian Splatting for Real-Time Radiance Field Rendering](https://arxiv.org/abs/2308.04079) — 3DGS.
- [Poole et al. (2022). DreamFusion: Text-to-3D using 2D Diffusion](https://arxiv.org/abs/2209.14988) — SDS.
- [Liu et al. (2023). Zero-1-to-3: Zero-shot One Image to 3D Object](https://arxiv.org/abs/2303.11328) — Zero123.
- [Shi et al. (2023). MVDream](https://arxiv.org/abs/2308.16512) — multi-view diffusion.
- [Hong et al. (2023). LRM: Large Reconstruction Model for Single Image to 3D](https://arxiv.org/abs/2311.04400) — LRM.
- [Gao et al. (2024). CAT3D: Create Anything in 3D with Multi-View Diffusion Models](https://arxiv.org/abs/2405.10314) — CAT3D.
- [Stability AI (2024). Stable Video 3D (SV3D)](https://stability.ai/research/sv3d-novel-multi-view-synthesis-and-3d-generation-from-a-single-image-using-latent-video-diffusion) — SV3D.
