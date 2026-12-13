# พื้นฐานของภาพ — พิกเซล ช่องสัญญาณ และ color space (Image Fundamentals — Pixels, Channels, Color Spaces)

> ภาพคือ tensor ของตัวอย่างแสง และโมเดลด้านวิชันทุกตัวที่คุณจะใช้ล้วนเริ่มจากข้อเท็จจริงข้อนี้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 1 Lesson 12 (Tensor Operations), Phase 3 Lesson 11 (Intro to PyTorch)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าฉากต่อเนื่องถูกแปลงเป็นพิกเซลแบบไม่ต่อเนื่องอย่างไร และเหตุใดการตัดสินใจเรื่อง sampling/quantization จึงกำหนดเพดานของทุกโมเดลที่ตามมา
- อ่าน ตัด และตรวจสอบภาพในรูปแบบ NumPy array และสลับระหว่างเลย์เอาต์ HWC กับ CHW ได้อย่างคล่องแคล่ว
- แปลงระหว่าง RGB, grayscale, HSV และ YCbCr พร้อมอธิบายเหตุผลว่าทำไมแต่ละ color space จึงมีอยู่
- ใช้การประมวลผลก่อนหน้าระดับพิกเซล (normalize, standardize, resize, channel-first) ให้ตรงตามที่โมเดลวิชัน PyTorch ที่ pretrained ต้องการ

## ปัญหา (The Problem)

ทุกงานวิจัยที่คุณจะอ่าน ทุก pretrained weight ที่คุณจะดาวน์โหลด และทุก vision API ที่คุณจะเรียก ล้วนสมมติการเข้ารหัส input แบบเฉพาะเจาะจง ถ้าส่งภาพ `uint8` ให้กับโมเดลที่ต้องการ `float32` โมเดลก็ยังทำงานได้ แต่จะให้ผลลัพธ์ที่ผิดโดยไม่มีสัญญาณเตือน ป้อน BGR ให้เน็ตเวิร์กที่เทรนด้วย RGB แล้วความแม่นยำจะตกไปสิบจุด ส่ง input แบบ channels-last ให้โมเดลที่ต้องการ channels-first แล้ว conv layer แรกจะมองความสูงเป็น feature channel ไม่มีข้อใดข้อหนึ่งโยน error ออกมา มันแค่ทำลาย metric ของคุณ และคุณต้องใช้เวลาเป็นสัปดาห์ตามหาบั๊กที่อยู่ในวิธีที่คุณโหลดไฟล์

Convolution ไม่ซับซ้อนเมื่อคุณรู้ว่ามันเลื่อนไปบนอะไร ปัญหาที่ยากคือคำว่า "ภาพ" มีความหมายต่างกันสำหรับกล้อง, JPEG decoder, PIL, OpenCV, torchvision และ CUDA kernel แต่ละ stack มี axis order, ช่วงของ byte และ convention ของ channel เป็นของตัวเอง วิศวกรวิชันที่จำสิ่งเหล่านี้ไม่ได้จะส่ง pipeline ที่พังออกไป

บทเรียนนี้วางรากฐานเพื่อให้ส่วนที่เหลือของเฟสนี้สร้างต่อยอดได้ เมื่อจบบทคุณจะรู้ว่าพิกเซลคืออะไร ทำไมแต่ละพิกเซลจึงมีตัวเลขสามตัวแทนที่จะเป็นตัวเดียว "normalize ด้วยสถิติของ ImageNet" ทำอะไรจริง ๆ และวิธีย้ายระหว่างเลย์เอาต์สองหรือสามแบบที่บทอื่นในเฟสนี้ทุกบทจะถือว่าคุณรู้จัก

## แนวคิด (The Concept)

### ภาพรวม pipeline การประมวลผลก่อนหน้าทั้งหมด

ระบบวิชันระดับ production ทุกระบบคือลำดับของการแปลงที่ย้อนกลับได้แบบเดียวกัน ถ้าพลาดขั้นใดขั้นหนึ่ง โมเดลจะเห็น input ที่ต่างจากตอนที่ถูกเทรน

```mermaid
flowchart LR
    A["Image file<br/>(JPEG/PNG)"] --> B["Decode<br/>uint8 HWC"]
    B --> C["Convert<br/>colorspace<br/>(RGB/BGR/YCbCr)"]
    C --> D["Resize<br/>shorter side"]
    D --> E["Center crop<br/>model size"]
    E --> F["Divide by 255<br/>float32 [0,1]"]
    F --> G["Subtract mean<br/>Divide by std"]
    G --> H["Transpose<br/>HWC → CHW"]
    H --> I["Batch<br/>CHW → NCHW"]
    I --> J["Model"]

    style A fill:#fef3c7,stroke:#d97706
    style J fill:#ddd6fe,stroke:#7c3aed
    style G fill:#fecaca,stroke:#dc2626
    style H fill:#bfdbfe,stroke:#2563eb
```

กล่องสีแดงและสีน้ำเงินสองกล่องคือจุดที่ความล้มเหลวแบบเงียบ ๆ ราว 80% อาศัยอยู่: การขาด standardization และเลย์เอาต์ที่ผิด

### พิกเซลคือตัวอย่าง ไม่ใช่สี่เหลี่ยม

เซนเซอร์ของกล้องนับโฟตอนที่ตกลงบนตารางของตัวตรวจจับขนาดเล็ก แต่ละตัวตรวจจับแสงในช่วงเวลาสั้น ๆ แล้วปล่อยแรงดันไฟฟ้าที่แปรผันตามจำนวนโฟตอนที่กระทบ จากนั้นเซนเซอร์จะแปลงแรงดันนั้นเป็นจำนวนเต็ม ตัวตรวจจับหนึ่งตัวคือหนึ่งพิกเซล

```
Continuous scene                 Sensor grid                     Digital image
(infinite detail)                (H x W detectors)               (H x W integers)

    ~~~~~                        +--+--+--+--+--+                 210 198 180 155 120
   ~   ~   ~                     |  |  |  |  |  |                 205 195 178 152 118
  ~ light ~      ---->           +--+--+--+--+--+     ---->       200 190 175 150 115
   ~~~~~                         |  |  |  |  |  |                 195 185 170 148 112
                                 +--+--+--+--+--+                 188 180 165 145 108
```

ในขั้นตอนนี้มีการเลือกสองอย่างที่กำหนดเพดานของทุกอย่างที่ตามมา:

- **Spatial sampling** กำหนดจำนวนตัวตรวจจับต่อองศาของฉาก ถ้าน้อยเกินไป ขอบจะหยักเป็นฟันเลื่อย (aliasing) ถ้ามากเกินไป storage และ compute จะพุ่งขึ้น
- **Intensity quantization** กำหนดความละเอียดในการแบ่งระดับของแรงดัน 8 บิตให้ 256 ระดับและเป็นมาตรฐานสำหรับการแสดงผล 10, 12, 16 บิตให้การไล่เฉดที่นุ่มนวลกว่า และสำคัญสำหรับภาพทางการแพทย์, HDR และ pipeline ของ raw sensor

พิกเซลไม่ใช่สี่เหลี่ยมสีที่มีพื้นที่ มันคือการวัดหนึ่งครั้ง เมื่อคุณ resize หรือ rotate คุณกำลัง resample ตารางของการวัดนั้น

### ทำไมต้องสามช่องสัญญาณ

ตัวตรวจจับหนึ่งตัวนับโฟตอนตลอดช่วงแสงที่มองเห็นได้ทั้งหมด นั่นคือ grayscale เพื่อให้ได้สี เซนเซอร์จะปิดตารางด้วยแผ่นกรอง mosaic ของสีแดง เขียว และน้ำเงิน หลัง demosaicing ทุกตำแหน่งเชิงพื้นที่จะมีจำนวนเต็มสามจำนวน ได้แก่ การตอบสนองของตัวตรวจจับที่มีฟิลเตอร์แดง เขียว และน้ำเงินในบริเวณใกล้เคียง จำนวนเต็มสามตัวนี้คือ RGB triplet ของพิกเซลหนึ่ง

```
One pixel in memory:

    (R, G, B) = (210, 140, 30)   <- reddish-orange

An H x W RGB image:

    shape (H, W, 3)     stored as   H rows of W pixels of 3 values
                                    each in [0, 255] for uint8
```

การมีสามช่องไม่ได้มีอะไรลึกลับ กล้อง depth เพิ่ม Z channel ดาวเทียมเพิ่มแถบ infrared และ ultraviolet ภาพสแกนทางการแพทย์มักมีช่องเดียว (X-ray, CT) หรือหลายช่อง (hyperspectral) จำนวนช่องคือแกนสุดท้าย และ conv layer เรียนรู้ที่จะผสมข้ามแกนนี้

### เลย์เอาต์สองแบบ: HWC และ CHW

Tensor เดียวกัน แต่เรียงลำดับต่างกัน ทุก library เลือกแบบใดแบบหนึ่ง

```
HWC (height, width, channels)           CHW (channels, height, width)

   W ->                                    H ->
  +-----+-----+-----+                     +-----+-----+
H |R G B|R G B|R G B|                   C |R R R R R R|
| +-----+-----+-----+                   | +-----+-----+
v |R G B|R G B|R G B|                   v |G G G G G G|
  +-----+-----+-----+                     +-----+-----+
                                          |B B B B B B|
                                          +-----+-----+

   PIL, OpenCV, matplotlib,              PyTorch, most deep learning
   almost every image file on disk       frameworks, cuDNN kernels
```

CHW มีอยู่เพราะ convolution kernel เลื่อนไปตามแกน H และ W การเก็บแกนช่องสัญญาณไว้ข้างหน้าทำให้ kernel แต่ละตัวเห็นระนาบ 2D ที่ต่อเนื่องกันต่อหนึ่งช่อง ซึ่งทำ vectorization ได้สะอาด ส่วนไฟล์บนดิสก์ยังคงใช้ HWC เพราะตรงกับลำดับ scanline ที่ออกมาจากเซนเซอร์

การแปลงหนึ่งบรรทัดที่คุณจะพิมพ์เป็นพัน ๆ ครั้ง:

```
img_chw = img_hwc.transpose(2, 0, 1)      # NumPy
img_chw = img_hwc.permute(2, 0, 1)        # PyTorch tensor
```

เลย์เอาต์ของหน่วยความจำที่แสดงเป็นภาพ:

```mermaid
flowchart TB
    subgraph HWC["HWC — pixels stored interleaved (PIL, OpenCV, JPEG)"]
        H1["row 0: R G B | R G B | R G B ..."]
        H2["row 1: R G B | R G B | R G B ..."]
        H3["row 2: R G B | R G B | R G B ..."]
    end
    subgraph CHW["CHW — channels stored as stacked planes (PyTorch, cuDNN)"]
        C1["plane R: entire H x W of red values"]
        C2["plane G: entire H x W of green values"]
        C3["plane B: entire H x W of blue values"]
    end
    HWC -->|"transpose(2, 0, 1)"| CHW
    CHW -->|"transpose(1, 2, 0)"| HWC
```

### ช่วงของ byte และ dtype

มี convention สามแบบที่โดดเด่น:

| Convention | dtype | Range | ที่คุณจะเจอ |
|------------|-------|-------|------------------|
| Raw | `uint8` | [0, 255] | ไฟล์บนดิสก์, PIL, ผลลัพธ์จาก OpenCV |
| Normalized | `float32` | [0.0, 1.0] | หลังจาก `img.astype('float32') / 255` |
| Standardized | `float32` | ประมาณ [-2, +2] | หลังจากลบค่าเฉลี่ยและหารด้วยค่าเบี่ยงเบนมาตรฐาน |

Convolutional network ถูกเทรนด้วย input ที่ผ่าน standardization แล้ว ImageNet stats `mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]` คือค่าเฉลี่ยเลขคณิตและค่าเบี่ยงเบนมาตรฐานของทั้งสามช่องตลอด training set ของ ImageNet ทั้งชุด คำนวณจากพิกเซลที่ normalize เป็น [0, 1] การป้อน raw `uint8` ให้โมเดลที่คาดหวัง float ที่ผ่าน standardization คือความล้มเหลวแบบเงียบที่พบบ่อยที่สุดในงานวิชันประยุกต์

### Color space และเหตุผลที่มีอยู่

RGB เป็นรูปแบบที่ใช้จับภาพ แต่ไม่ได้เป็นการแทนค่าที่มีประโยชน์ที่สุดสำหรับโมเดลเสมอไป

```
 RGB               HSV                       YCbCr / YUV

 R red             H hue (angle 0-360)       Y luminance (brightness)
 G green           S saturation (0-1)        Cb chroma blue-yellow
 B blue            V value/brightness (0-1)  Cr chroma red-green

 Linear to         Separates color from      Separates brightness from
 sensor output     brightness. Useful for    color. JPEG and most video
                   color thresholding, UI    codecs compress the chroma
                   sliders, simple filters   channels harder because the
                                             human eye is less sensitive
                                             to chroma detail than to Y.
```

สำหรับ CNN สมัยใหม่ส่วนใหญ่ คุณป้อน RGB เราจะพบ space อื่นเมื่อ:

- **HSV** — โค้ด CV แบบคลาสสิก, การแบ่งส่วนตามสี และการปรับ white balance
- **YCbCr** — การอ่านโครงสร้างภายในของ JPEG, pipeline ของวิดีโอ และโมเดล super-resolution ที่ทำงานบน Y เพียงช่องเดียว
- **Grayscale** — OCR, โมเดลเอกสาร และทุกกรณีที่สีเป็นตัวแปรรบกวนแทนที่จะเป็นสัญญาณ

การแปลง grayscale จาก RGB ใช้ผลรวมถ่วงน้ำหนัก ไม่ใช่ค่าเฉลี่ย เพราะดวงตามนุษย์ไวต่อสีเขียวมากกว่าสีแดงหรือน้ำเงิน:

```math
Y = 0.299 R + 0.587 G + 0.114 B \qquad \text{(ITU-R BT.601, the classic weights)}
```

### อัตราส่วนภาพ การ resize และ interpolation

โมเดลทุกตัวมีขนาด input คงที่ (224x224 สำหรับ ImageNet classifier ส่วนใหญ่, 384x384 หรือ 512x512 สำหรับ detector สมัยใหม่) ภาพของคุณแทบจะไม่ตรงกับขนาดนั้น ตัวเลือกการ resize สามแบบที่สำคัญ:

- **Resize ด้านที่สั้นกว่า แล้ว center crop** — เป็นสูตรมาตรฐานของ ImageNet รักษาอัตราส่วนภาพไว้ แต่ทิ้งแถบพิกเซลริมขอบบางส่วน
- **Resize แล้ว pad** — รักษาอัตราส่วนภาพและทุกพิกเซลไว้ และเพิ่มแถบดำ เป็นมาตรฐานสำหรับ detection และ OCR
- **Resize ตรงไปยังเป้าหมาย** — ยืดภาพ ทำได้เร็ว แต่บิดเบือนรูปทรง ใช้ได้ดีกับงาน classification หลายประเภท

วิธี interpolation กำหนดวิธีคำนวณพิกเซลระหว่างทางเมื่อ grid ใหม่ไม่ตรงกับ grid เดิม:

```
Nearest neighbour     fastest, blocky, only choice for masks/labels
Bilinear              fast, smooth, default for most image resizing
Bicubic               slower, sharper on upscaling
Lanczos               slowest, best quality, used for final display
```

กฎทั่วไป: bilinear สำหรับการเทรน, bicubic หรือ lanczos สำหรับ asset ที่คุณจะดูด้วยตา และ nearest สำหรับสิ่งใดก็ตามที่มี class ID เป็นจำนวนเต็ม

```figure
conv-output-size
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: สร้าง image tensor และตรวจสอบ shape

เริ่มจากภาพสังเคราะห์ที่กำหนดผลได้แน่นอน เพื่อให้ lab แรกรันแบบ offline ได้ด้วย NumPy เพียงอย่างเดียว การถอดรหัสไฟล์เป็นขอบเขตแยกต่างหาก เมื่อ decoder ของ JPEG หรือ PNG คืนค่า byte แบบ RGB แล้ว การดำเนินการ tensor ทุกอย่างด้านล่างจะเหมือนกันหมด

```python
import numpy as np

def synthetic_rgb(h=128, w=192, seed=0):
    rng = np.random.default_rng(seed)
    yy, xx = np.meshgrid(np.linspace(0, 1, h), np.linspace(0, 1, w), indexing="ij")
    r = (np.sin(xx * 6) * 0.5 + 0.5) * 255
    g = yy * 255
    b = (1 - yy) * xx * 255
    rgb = np.stack([r, g, b], axis=-1) + rng.normal(0, 6, (h, w, 3))
    return np.clip(rgb, 0, 255).astype(np.uint8)

arr = synthetic_rgb()

print(f"type:   {type(arr).__name__}")
print(f"dtype:  {arr.dtype}")
print(f"shape:  {arr.shape}     # (H, W, C)")
print(f"min:    {arr.min()}")
print(f"max:    {arr.max()}")
print(f"pixel at (0, 0): {arr[0, 0]}")
```

Output ที่คาดหวัง: `shape: (H, W, 3)`, `dtype: uint8`, ช่วง `[0, 255]` นี่คือการแทนค่าที่ถอดรหัสแล้วมาตรฐาน ไม่ว่า byte จะมาจากกล้อง, image decoder หรือตัวสร้างสังเคราะห์นี้

### ขั้นที่ 2: แยกช่องสัญญาณและจัดเรียงเลย์เอาต์ใหม่

แยก R, G, B ออกมาต่างหาก แล้วแปลงจาก HWC เป็น CHW สำหรับ PyTorch

```python
R = arr[:, :, 0]
G = arr[:, :, 1]
B = arr[:, :, 2]
print(f"R shape: {R.shape}, mean: {R.mean():.1f}")
print(f"G shape: {G.shape}, mean: {G.mean():.1f}")
print(f"B shape: {B.shape}, mean: {B.mean():.1f}")

arr_chw = arr.transpose(2, 0, 1)
print(f"\nHWC shape: {arr.shape}")
print(f"CHW shape: {arr_chw.shape}")
```

ได้ grayscale สามระนาบ หนึ่งระนาบต่อหนึ่งช่องสัญญาณ CHW เพียงจัดเรียงแกนใหม่ ไม่จำเป็นต้องคัดลอกข้อมูลตามตัวอักษรหากเลย์เอาต์ของหน่วยความจำอนุญาต

### ขั้นที่ 3: การแปลง grayscale และ HSV

grayscale แบบผลรวมถ่วงน้ำหนัก จากนั้นเป็น RGB-to-HSV แบบเขียนเอง

```python
def rgb_to_grayscale(rgb):
    weights = np.array([0.299, 0.587, 0.114], dtype=np.float32)
    return (rgb.astype(np.float32) @ weights).astype(np.uint8)

def rgb_to_hsv(rgb):
    rgb_f = rgb.astype(np.float32) / 255.0
    r, g, b = rgb_f[..., 0], rgb_f[..., 1], rgb_f[..., 2]
    cmax = np.max(rgb_f, axis=-1)
    cmin = np.min(rgb_f, axis=-1)
    delta = cmax - cmin

    h = np.zeros_like(cmax)
    mask = delta > 0
    argmax = np.argmax(rgb_f, axis=-1)
    rmax = mask & (argmax == 0)
    gmax = mask & (argmax == 1)
    bmax = mask & (argmax == 2)
    h[rmax] = ((g[rmax] - b[rmax]) / delta[rmax]) % 6
    h[gmax] = ((b[gmax] - r[gmax]) / delta[gmax]) + 2
    h[bmax] = ((r[bmax] - g[bmax]) / delta[bmax]) + 4
    h = h * 60.0

    s = np.divide(delta, cmax, out=np.zeros_like(delta), where=cmax > 0)
    v = cmax
    return np.stack([h, s, v], axis=-1)

gray = rgb_to_grayscale(arr)
hsv = rgb_to_hsv(arr)
print(f"gray shape: {gray.shape}, range: [{gray.min()}, {gray.max()}]")
print(f"hsv   shape: {hsv.shape}")
print(f"hue range: [{hsv[..., 0].min():.1f}, {hsv[..., 0].max():.1f}] degrees")
print(f"sat range: [{hsv[..., 1].min():.2f}, {hsv[..., 1].max():.2f}]")
print(f"val range: [{hsv[..., 2].min():.2f}, {hsv[..., 2].max():.2f}]")
```

Hue ออกมาเป็นองศา ส่วน saturation และ value อยู่ใน [0, 1] ซึ่งตรงกับ convention ของ OpenCV `hsv_full`

### ขั้นที่ 4: normalize, standardize และย้อนกลับ

แปลงจาก byte แบบ raw ไปเป็น tensor ที่โมเดล ImageNet ที่ pretrained ต้องการพอดี แล้วย้อนกลับ

```python
mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
std = np.array([0.229, 0.224, 0.225], dtype=np.float32)

def preprocess_imagenet(rgb_uint8):
    x = rgb_uint8.astype(np.float32) / 255.0
    x = (x - mean) / std
    x = x.transpose(2, 0, 1)
    return x

def deprocess_imagenet(chw_float32):
    x = chw_float32.transpose(1, 2, 0)
    x = x * std + mean
    x = np.clip(x * 255.0, 0, 255).astype(np.uint8)
    return x

x = preprocess_imagenet(arr)
print(f"preprocessed shape: {x.shape}     # (C, H, W)")
print(f"preprocessed dtype: {x.dtype}")
print(f"preprocessed mean per channel:  {x.mean(axis=(1, 2)).round(3)}")
print(f"preprocessed std  per channel:  {x.std(axis=(1, 2)).round(3)}")

roundtrip = deprocess_imagenet(x)
max_diff = np.abs(roundtrip.astype(int) - arr.astype(int)).max()
print(f"roundtrip max pixel diff: {max_diff}    # should be 0 or 1")
```

ค่าเฉลี่ยของแต่ละช่องควรใกล้ศูนย์ และค่าเบี่ยงเบนมาตรฐานควรใกล้หนึ่ง คู่ preprocess/deprocess นี้คือสิ่งที่การเรียก torchvision `transforms.Normalize` ทุกครั้งทำอยู่เบื้องหลังนั่นเอง

### ขั้นที่ 5: resize ตั้งแต่ศูนย์

Nearest neighbor ปัดแต่ละพิกัด output ไปยังพิกเซล source เพียงหนึ่งจุด Bilinear interpolation หาพิกเซลรอบข้างสี่จุดแล้วผสมตามระยะห่าง ทั้งสอง implementation ด้านล่างใช้พิกัดที่จัดให้ตรงกับจุดปลาย เพื่อให้พิกเซล source แรกและสุดท้ายคงที่

```python
def resize_coordinates(source_length, target_length):
    if target_length == 1:
        return np.zeros(1, dtype=np.float32)
    return np.linspace(0, source_length - 1, target_length, dtype=np.float32)

def nearest_resize(image, target_height, target_width):
    y = np.rint(resize_coordinates(image.shape[0], target_height)).astype(int)
    x = np.rint(resize_coordinates(image.shape[1], target_width)).astype(int)
    return image[y[:, None], x[None, :]]

def bilinear_resize(image, target_height, target_width):
    y = resize_coordinates(image.shape[0], target_height)
    x = resize_coordinates(image.shape[1], target_width)
    y0 = np.floor(y).astype(int)
    x0 = np.floor(x).astype(int)
    y1 = np.minimum(y0 + 1, image.shape[0] - 1)
    x1 = np.minimum(x0 + 1, image.shape[1] - 1)
    wy = (y - y0)[:, None, None]
    wx = (x - x0)[None, :, None]

    source = image.astype(np.float32)
    top = source[y0[:, None], x0[None, :]] * (1 - wx)
    top += source[y0[:, None], x1[None, :]] * wx
    bottom = source[y1[:, None], x0[None, :]] * (1 - wx)
    bottom += source[y1[:, None], x1[None, :]] * wx
    result = top * (1 - wy) + bottom * wy
    return np.clip(np.rint(result), 0, 255).astype(image.dtype)

target_height = arr.shape[0] * 3
target_width = arr.shape[1] * 3
nearest = nearest_resize(arr, target_height, target_width)
bilinear = bilinear_resize(arr, target_height, target_width)

def local_roughness(x):
    gy = np.diff(x.astype(float), axis=0)
    gx = np.diff(x.astype(float), axis=1)
    return float(np.abs(gy).mean() + np.abs(gx).mean())

for name, out in [("nearest", nearest), ("bilinear", bilinear)]:
    print(f"{name:>8}  shape={out.shape}  roughness={local_roughness(out):6.2f}")
```

Nearest ได้คะแนนความหยาบสูงที่สุดเพราะมันรักษาขอบที่คมไว้ Bilinear นุ่มกว่าเพราะพิกเซลใหม่ทุกจุดผสมตำแหน่งสองจุดในแต่ละแกน companion ที่รันได้จะขยายแนวคิด separable เดียวกันไปเป็นเพื่อนบ้านสี่จุดต่อแกน ด้วย cubic kernel แบบ Catmull-Rom แล้วแสดงผลทั้งสามแบบโดยไม่ใช้ image library

## ใช้งานจริง (Use It)

PyTorch ทำการดำเนินการเดียวกันกับ tensor แบบ batch ที่รู้จัก device โค้ดด้านล่าง resize ด้านที่สั้นกว่า ตัด center crop standardize ในแต่ละช่อง และสร้าง tensor แบบ NCHW ที่ pretrained model ต้องการ

```python
import torch
import torch.nn.functional as F

image_hwc = torch.from_numpy(synthetic_rgb(256, 320))
batch = image_hwc.permute(2, 0, 1).unsqueeze(0).float() / 255.0

height, width = batch.shape[-2:]
scale = 256 / min(height, width)
resized_height = round(height * scale)
resized_width = round(width * scale)
batch = F.interpolate(
    batch,
    size=(resized_height, resized_width),
    mode="bilinear",
    align_corners=False,
    antialias=True,
)

top = (resized_height - 224) // 2
left = (resized_width - 224) // 2
batch = batch[:, :, top:top + 224, left:left + 224]

mean = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
std = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)
batch = (batch - mean) / std

print(f"tensor dtype: {batch.dtype}")
print(f"batched shape: {tuple(batch.shape)}")
print(f"per-channel mean: {batch.mean(dim=(0, 2, 3)).tolist()}")
print(f"per-channel std:  {batch.std(dim=(0, 2, 3)).tolist()}")
```

สี่ขั้นตามลำดับนี้เท่านั้น: แปลง byte เป็น float และสลับ HWC เป็น NCHW, resize ด้านที่สั้นกว่าเป็น 256, ตัด center crop ขนาด 224x224, แล้วลบค่าเฉลี่ยของ ImageNet และหารด้วยค่าเบี่ยงเบนมาตรฐาน การสลับลำดับนี้จะเปลี่ยนสิ่งที่ไปถึงโมเดลโดยไม่มีสัญญาณเตือน
## ส่งมอบงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-vision-preprocessing-audit.md` — prompt ที่รับ model card หรือ dataset card แล้วแปลงเป็น checklist ของ preprocessing invariant ที่ทีมต้องยึดถือไว้อย่างตรงตัว
- `outputs/skill-image-tensor-inspector.md` — skill ที่รับ tensor หรือ array ที่มีรูปร่างเป็นภาพ แล้วรายงาน dtype, layout, range และบอกว่าดูเหมือนเป็นข้อมูลดิบ normalized หรือ standardized

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** สร้างอาร์เรย์ `uint8` RGB ขนาด 2x2 ที่มีสีต่างกันสี่สี แปลง HWC เป็น CHW แล้วแปลงกลับ พิมพ์ shape ทั้งสองแบบ และพิสูจน์ว่าการแปลงไปกลับรักษาทุกค่าไว้ได้ครบ
2. **(ปานกลาง)** เขียน `standardize(img, mean, std)` และฟังก์ชันผกผันของมัน ที่ผ่านการทดสอบ `roundtrip_max_diff <= 1` ร่วมกันกับภาพ uint8 ใดก็ได้ ฟังก์ชันของคุณต้องทำงานกับภาพเดี่ยวในรูปแบบ HWC และกับ batch ในรูปแบบ NCHW ได้ด้วยการเรียกแบบเดียวกัน
3. **(ยาก)** เอา tensor ที่ standardize ตาม ImageNet 3 ช่องสัญญาณ ไปผ่าน 1x1 conv ที่เรียนรู้การผสม RGB แบบถ่วงน้ำหนัก ให้กลายเป็นช่องสัญญาณ grayscale เดียว ตั้งค่าเริ่มต้นของน้ำหนักเป็น `[0.299, 0.587, 0.114]` แล้ว freeze ไว้ และตรวจสอบว่า output ตรงกับ `rgb_to_grayscale` ที่คุณคำนวณด้วยมือ ภายในค่าความคลาดเคลื่อนของ floating-point มีการแปลง color space แบบคลาสสิกอื่นอีกไหมที่เขียนเป็น 1x1 convolution ได้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Pixel | "สี่เหลี่ยมที่มีสี" | ตัวอย่างความเข้มของแสงหนึ่งค่าที่ตำแหน่งกริดหนึ่งตำแหน่ง — สามตัวเลขสำหรับสี หนึ่งตัวสำหรับ grayscale |
| Channel | "สี" | กริดเชิงพื้นที่แต่ละชั้นที่ซ้อนกันอยู่ในภาพ tensor; อยู่แกนสุดท้ายใน HWC และแกนแรกใน CHW |
| HWC / CHW | "รูปร่าง" | ลำดับแกนของ image tensor; disk และ PIL ใช้ HWC ส่วน PyTorch และ cuDNN ใช้ CHW |
| Normalize | "ปรับขนาดภาพ" | หารด้วย 255 เพื่อให้ pixel อยู่ในช่วง [0, 1] — จำเป็นแต่ไม่พอ |
| Standardize | "ทำให้ค่ากลางเป็นศูนย์" | ลบด้วย mean แล้วหารด้วย std ของแต่ละ channel เพื่อให้การกระจายของ input ตรงกับที่โมเดลถูกเทรนมา |
| Grayscale conversion | "หาค่าเฉลี่ยของ channel" | ผลรวมถ่วงน้ำหนักด้วยสัมประสิทธิ์ 0.299/0.587/0.114 ซึ่งสอดคล้องกับการรับรู้ความสว่างของมนุษย์ |
| Interpolation | "resize เลือก pixel อย่างไร" | กฎที่กำหนดค่า output เมื่อกริดใหม่ไม่ตรงแนวกับกริดเดิม — nearest สำหรับ label, bilinear สำหรับการเทรน, bicubic สำหรับการแสดงผล |
| Aspect ratio | "กว้างหารด้วยสูง" | อัตราส่วนที่แยกความต่างระหว่าง "resize แล้ว pad" กับ "resize แล้วยืด" |

## อ่านเพิ่มเติม (Further Reading)

- [Charles Poynton — A Guided Tour of Color Space](https://web.archive.org/web/20251220000525/https://poynton.ca/PDFs/Guided_tour.pdf) — การอธิบายเชิงเทคนิคที่ชัดเจนที่สุดว่าทำไมจึงมี color space มากมาย และแต่ละแบบสำคัญเมื่อใด
- [PyTorch Vision Transforms Docs](https://pytorch.org/vision/stable/transforms.html) — pipeline ของ transform ทั้งหมดที่คุณจะใช้ประกอบกันจริงใน production
- [How JPEG Works (Colt McAnlis)](https://www.youtube.com/watch?v=F1kYBnY6mwg) — ภาพรวมเชิงภาพที่เฉียบคมเกี่ยวกับ chroma subsampling, DCT และเหตุผลที่ JPEG เข้ารหัสเป็น YCbCr แทนที่จะเป็น RGB
- [ImageNet Preprocessing Conventions (torchvision models)](https://pytorch.org/vision/stable/models.html) — แหล่งอ้างอิงที่เชื่อถือได้สำหรับ `mean=[0.485, 0.456, 0.406]` และเหตุผลที่ทุกโมเดลใน model zoo คาดหวังค่านี้
