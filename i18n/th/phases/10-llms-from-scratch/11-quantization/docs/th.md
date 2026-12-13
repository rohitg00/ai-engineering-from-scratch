# Quantization: ทำให้โมเดลพอดีกับฮาร์ดแวร์ (Quantization: Making Models Fit)

> โมเดล 70B ใน FP16 ต้องใช้ 140GB แค่น้ำหนักก็ต้องใช้ A100 สองตัว ควอนไทซ์เป็น FP8 ใช้ GPU 80GB ตัวเดียวก็พอ ควอนไทซ์เป็น INT4 รันบน MacBook ได้

**Type:** Build
**Languages:** Python (with numpy)
**Prerequisites:** Phase 10, Lessons 01-10 (LLMs from Scratch)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน symmetric และ asymmetric quantization จาก FP16 ไปเป็น INT8 และ INT4 รวมถึง per-tensor และ per-channel scaling
- คำนวณการประหยัดหน่วยความจำจาก quantization และหาว่า precision ใดพอดีกับ VRAM ของ GPU ที่กำหนด
- อธิบายความต่างระหว่าง post-training quantization (PTQ) กับ quantization-aware training (QAT)
- นำ GPTQ หรือ AWQ ไปใช้ควอนไทซ์โมเดลจริง และวัด tradeoff ระหว่างความแม่นยำกับหน่วยความจำบน benchmark

## ปัญหา (The Problem)

Llama 3 70B มีพารามิเตอร์ 70 พันล้านตัว แต่ละพารามิเตอร์เป็นจุดทศนิยมแบบ 16 บิต นั่นคือ 140 พันล้านไบต์ หรือ 140GB GPU A100 ตัวเดียวมี VRAM 80GB คุณแม้แต่โหลดน้ำหนักก็ทำไม่ได้ ยิ่งไม่ต้องพูดถึงการรัน inference บน GPU ตัวเดียว คุณต้องใช้ A100 สองตัวราคาตัวละ $2 ต่อชั่วโมง เพียงเพื่อเสิร์ฟโมเดลเดียว

แต่ 16 บิตต่อพารามิเตอร์นั้นสิ้นเปลือง น้ำหนักส่วนใหญ่ใน neural network กระจุกอยู่ใกล้ศูนย์ ช่วงค่าเต็มของ FP16 (ตั้งแต่ 0.000000059 ถึง 65,504) แทบไม่ถูกใช้เลย หากคุณวัดการกระจายจริงของน้ำหนักใน Llama 3 70B จะพบว่า 95% ของมันอยู่ระหว่าง -0.1 ถึง +0.1 คุณกำลังใช้ 16 บิตเพื่อแทนค่าที่จริงๆ แล้วพอดีกับ 4 บิต

Quantization แทนที่ตัวเลขความแม่นยำสูงด้วยตัวเลขความแม่นยำต่ำกว่า FP16 เป็น FP8 ลดหน่วยความจำลงครึ่งหนึ่ง FP16 เป็น INT4 ลดเหลือหนึ่งในสี่ โมเดล 140GB นั้นจะเหลือ 35GB ซึ่งพอดีกับ GPU สำหรับผู้บริโภคตัวเดียว ถ้าลดลงไปถึง quantization 2 บิต (รุนแรง สูญเสียข้อมูล แต่ใช้ได้กับบางงาน) โมเดลเดียวกันก็รันบนแล็ปท็อป 16GB ได้

ต้นทุนคือความแม่นยำ ทุกบิตที่ตัดออกทำลายข้อมูลไปบางส่วน คำถามคือคุณเสียความแม่นยำมากแค่ไหนและเสียตรงจุดไหน โมเดล INT4 ที่ควอนไทซ์อย่างดีรักษาคุณภาพได้ 95-99% ของต้นฉบับใน benchmark ส่วนใหญ่ แต่การควอนไทซ์แบบไร้เทคนิคเป็น INT4 อาจทำลายโมเดลทั้งตัว ความต่างอยู่ที่เทคนิค

Community quantization ของ Llama 3 เป็น INT4 ด้วย GPTQ แสดงให้เห็นว่า perplexity บน WikiText สูญเสียราว 1-2 แต้ม Mistral ปล่อย checkpoint FP8 ของ Mixtral 8x22B โดยไม่มีการสูญเสียคุณภาพที่วัดได้บน MMLU รูปแบบ GGUF ขับเคลื่อน llama.cpp ซึ่งรันโมเดล 70B บน MacBook ที่ใช้ชิปซีรีส์ M Quantization ไม่ใช่ทางลัด แต่เป็นเส้นทางการ deploy มาตรฐานของทุกโมเดลที่ใหญ่กว่า 7B
## แนวคิดหลัก (The Concept)

### รูปแบบตัวเลข: แต่ละบิตทำหน้าที่อะไร

ทุกตัวเลขแบบ floating-point ประกอบด้วยสามส่วน ได้แก่ sign, exponent และ mantissa (หรือเรียกว่า significand) sign ใช้หนึ่งบิต exponent กำหนดช่วงของค่า (ตัวเลขจะใหญ่หรือเล็กได้แค่ไหน) ส่วน mantissa กำหนดความแม่นยำ (คุณได้ทศนิยมกี่ตำแหน่ง)

```
FP32:  [1 sign] [8 exponent] [23 mantissa]  = 32 bits
FP16:  [1 sign] [5 exponent] [10 mantissa]  = 16 bits
BF16:  [1 sign] [8 exponent] [7  mantissa]  = 16 bits
FP8:   [1 sign] [4 exponent] [3  mantissa]  = 8  bits (E4M3)
FP8:   [1 sign] [5 exponent] [2  mantissa]  = 8  bits (E5M2)
INT8:  [1 sign] [7 value]                   = 8  bits (uniform steps)
INT4:  [1 sign] [3 value]                   = 4  bits (16 levels total)
```

**FP32** คือความแม่นยำเต็มรูปแบบ mantissa 23 บิตให้ความแม่นยำประมาณ 7 หลักทศนิยม ช่วงค่าประมาณ $1.2 \times 10^{-38}$ ถึง $3.4 \times 10^{38}$ เมื่อก่อนการเทรนใช้ FP32 เพียงอย่างเดียว ปัจจุบันยังใช้ FP32 สำหรับการ accumulation (การรวมค่าระหว่างการคูณเมทริกซ์)

**FP16** ลดจำนวนบิตลงครึ่งหนึ่ง mantissa 10 บิตให้ความแม่นยำประมาณ 3.3 หลักทศนิยม exponent เหลือ 5 บิต ทำให้ช่วงค่าลดลงอย่างมาก (ค่าสูงสุดประมาณ 65,504) วิธีนี้ใช้กับ weight ได้ดี เพราะ weight มักกระจุกตัวอยู่ใกล้ศูนย์ แต่อันตรายกับ activation และ gradient ที่อาจพุ่งสูงขึ้นระหว่างการเทรน การเทรนด้วย FP16 จึงต้องใช้ loss scaling เพื่อป้องกัน underflow

**BF16** (Brain Float 16) คง exponent 8 บิตจาก FP32 ไว้ แต่ลด mantissa เหลือ 7 บิต ช่วงค่าเท่ากับ FP32 แต่ความแม่นยำน้อยกว่า FP16 Google ออกแบบมาเพื่อ deep learning โดยเฉพาะ แนวคิดคือสำหรับ neural network แล้วช่วงค่าสำคัญกว่าความแม่นยำ gradient ที่ค่า $10^{-20}$ ซึ่ง underflow เป็นศูนย์ใน FP16 จะยังอยู่รอดใน BF16 ส่วน weight 0.07342 ที่ปัดเป็น 0.0734 ใน BF16 ก็ใกล้พอ การเทรนโมเดลสมัยใหม่ทุกตัวใช้ BF16 หรือการผสม BF16/FP32

**FP8** มีสองรูปแบบ E4M3 (exponent 4 บิต, mantissa 3 บิต) ใช้กับ weight และ activation ระหว่าง inference E5M2 (exponent 5 บิต, mantissa 2 บิต) ใช้กับ gradient ระหว่างการเทรน ซึ่งช่วงค่าสำคัญกว่าความแม่นยำ การทำ inference ด้วย FP8 บน GPU H100 ให้ความเร็วเพิ่มขึ้น 30-50% เมื่อเทียบกับ FP16 โดยคุณภาพแทบไม่ลดลง

**INT8** เป็นรูปแบบจำนวนเต็ม ไม่มี exponent และไม่มี mantissa มีเพียง 256 ค่าที่เว้นระยะเท่ากันตั้งแต่ -128 ถึง 127 คุณต้องใช้ scale factor เพื่อแมป weight แบบ floating-point ให้อยู่ในช่วงนี้ ข้อดีคือการคำนวณจำนวนเต็มเร็วกว่าและใช้พลังงานน้อยกว่า floating-point การคูณเมทริกซ์ INT8 บน A100 ทำได้ 624 TOPS เทียบกับ 312 TFLOPS ของ FP16

**INT4** ลดลงไปอีก มีค่าที่เป็นไปได้เพียง 16 ค่า scale factor จึงทำหน้าที่หนักมาก คุณภาพขึ้นอยู่กับการเลือก scale และการเลือกว่าจะ quantize weight ตัวไหน วิธี INT4 ระดับแนวหน้า (GPTQ, AWQ) รักษาคุณภาพของโมเดลดั้งเดิมไว้ได้มากกว่า 95%

```mermaid
graph LR
    subgraph Formats["Number Format Landscape"]
        direction TB
        FP32["FP32\n32 bits\n4 bytes/param\nTraining gold standard"]
        BF16["BF16\n16 bits\n2 bytes/param\nTraining default"]
        FP16["FP16\n16 bits\n2 bytes/param\nInference baseline"]
        FP8["FP8\n8 bits\n1 byte/param\n30-50% faster"]
        INT8["INT8\n8 bits\n1 byte/param\n2x throughput"]
        INT4["INT4\n4 bits\n0.5 bytes/param\n4x compression"]
    end

    FP32 -->|"training"| BF16
    BF16 -->|"inference"| FP16
    FP16 -->|"H100 native"| FP8
    FP16 -->|"server deploy"| INT8
    FP16 -->|"edge/laptop"| INT4

    style FP32 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style BF16 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style FP16 fill:#1a1a2e,stroke:#ffa500,color:#fff
    style FP8 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style INT8 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style INT4 fill:#1a1a2e,stroke:#e94560,color:#fff
```

### การ quantization ทำงานอย่างไร

หลักการพื้นฐานค่อนข้างตรงไปตรงมา นำ tensor ของค่า floating-point มา หา scale factor คูณ ปัดเศษไปยังจำนวนเต็มที่ใกล้ที่สุด แล้วเก็บจำนวนเต็มพร้อม scale factor

**Quantize:**
```
scale = max(abs(tensor)) / max_int_value
quantized = round(tensor / scale)
```

**Dequantize:**
```
reconstructed = quantized * scale
```

สำหรับ INT8 แบบ symmetric (ช่วง -127 ถึง 127):
```
scale = max(abs(tensor)) / 127
quantized = clamp(round(tensor / scale), -128, 127)
```

ค่าความผิดพลาดคือ rounding error แต่ละค่าอาจคลาดเคลื่อนได้มากที่สุดเท่ากับ `scale / 2` ความคลาดเคลื่อนรวมของทั้งเลเยอร์ขึ้นอยู่กับจำนวน weight และความไวของโมเดลต่อการเปลี่ยนแปลงของ weight เหล่านั้น

**Per-tensor กับ per-channel quantization** Per-tensor ใช้ scale factor เพียงตัวเดียวสำหรับทั้ง weight matrix วิธีนี้เรียบง่ายแต่สูญเสียข้อมูลมาก ถ้าคอลัมน์หนึ่งมีค่าใหญ่และอีกคอลัมน์มีค่าเล็ก ค่าที่เล็กจะเสียความแม่นยำไปเกือบหมด Per-channel ใช้ scale factor หนึ่งตัวต่อ output channel (ต่อแถวหรือคอลัมน์ของ weight matrix) วิธีนี้มี overhead มากขึ้น เพราะต้องเก็บ scale factor N ตัวแทนที่จะเป็น 1 ตัว แต่คุณภาพดีขึ้นอย่างมาก วิธี quantization ที่ใช้งานจริงทุกวิธีใช้ per-channel หรือละเอียดกว่านั้น

**Asymmetric quantization** เพิ่ม zero-point offset เข้ามา: `quantized = round(tensor / scale) + zero_point` วิธีนี้รองรับการกระจายตัวของค่าที่ไม่ได้อยู่ตรงกลางที่ศูนย์ ตัวอย่างเช่น activation ของ ReLU ไม่เป็นลบเลย Symmetric quantization จึงเสียครึ่งหนึ่งของช่วงจำนวนเต็มไปกับค่าลบที่ไม่มีวันปรากฏ ส่วน asymmetric quantization จะแมปช่วงจริง [min, max] ไปยังช่วงจำนวนเต็มทั้งหมด

### ลำดับความไวต่อ quantization

ไม่ใช่ทุกส่วนของโมเดลทนต่อ quantization ได้เท่ากัน มีลำดับความไวที่ชัดเจน

**Weight (ทนทานที่สุด)** Weight ของโมเดลเปลี่ยนค่าช้าระหว่างการเทรน และมักมีการกระจายตัวแบบ Gaussian ที่อยู่ใกล้ศูนย์ จึง quantize ได้ดี INT8 ของ weight ที่ใช้ per-channel scale ให้ผลลัพธ์แทบไม่สูญเสียเลย INT4 ต้องใช้วิธีที่ซับซ้อนกว่า แต่ก็ใช้งานได้

**Activation (ความไวระดับปานกลาง)** Activation คือค่ากลางที่ไหลผ่านเครือข่ายระหว่าง inference มีช่วงค่าที่กว้างกว่า weight และมี outlier อยู่ด้วย attention head เพียงตัวเดียวอาจให้ค่า activation ที่ใหญ่กว่าค่าเฉลี่ยถึง 100 เท่า outlier เหล่านี้สำคัญต่อคุณภาพของโมเดลมาก หากทำ quantization แบบง่าย ๆ จะทำลายข้อมูลได้ วิธีแก้คือเก็บ outlier channel ไว้ที่ความแม่นยำสูงกว่า (LLM.int8()) หรือใช้ scale ของ activation แบบ per-token หรือ per-channel

**KV cache (ความไวสูง)** KV cache เก็บ attention state ของทุก token ก่อนหน้า เมื่อ context ยาว KV cache จะกินหน่วยความจำมากที่สุด สำหรับโมเดล 70B ที่ context 32K เพียง KV cache อย่างเดียวก็ใช้ 40GB ใน FP16 การ quantize KV cache เป็น FP8 หรือ INT8 ช่วยประหยัดหน่วยความจำได้มาก แต่ความผิดพลาดใด ๆ จะสะสมไปยังการคำนวณ attention ทุกครั้งในอนาคต ผลกระทบต่อคุณภาพจะเพิ่มขึ้นตามความยาว sequence

**Attention logit (ไวที่สุด)** Softmax ใน attention ไวต่อการเปลี่ยนแปลงเล็กน้อยของ input มาก ความผิดพลาดในการ quantize เพียง 0.01 ที่ logit ก่อน softmax สามารถเปลี่ยนการกระจายของ attention ได้อย่างมีนัยสำคัญ วิธี quantization ส่วนใหญ่จึงคง attention ไว้ที่ความแม่นยำสูงกว่า (FP16 หรือ BF16) แม้ส่วนอื่น ๆ จะถูก quantize แล้วก็ตาม

```mermaid
graph TD
    subgraph Sensitivity["Quantization Sensitivity (Low to High)"]
        direction LR
        W["Weights\nGaussian, near zero\nINT4 works well"]
        A["Activations\nWider range, outliers\nINT8 with care"]
        KV["KV Cache\nErrors compound\nFP8 or INT8"]
        ATT["Attention Logits\nSoftmax amplifies error\nKeep in FP16"]
    end

    W -->|"safe"| A
    A -->|"careful"| KV
    KV -->|"dangerous"| ATT

    style W fill:#1a1a2e,stroke:#51cf66,color:#fff
    style A fill:#1a1a2e,stroke:#ffa500,color:#fff
    style KV fill:#1a1a2e,stroke:#e94560,color:#fff
    style ATT fill:#1a1a2e,stroke:#ff0000,color:#fff
```

### PTQ กับ QAT

**Post-Training Quantization (PTQ)** คือการ quantize โมเดลที่เทรนเสร็จแล้ว ไม่ต้องเทรนใหม่ คุณนำ weight แบบ FP16 มาคำนวณ scale factor ปัดเศษ แล้ว deploy ได้เลย วิธีนี้รวดเร็ว (ใช้เวลาตั้งแต่ไม่กี่นาทีถึงหลายชั่วโมง) และประหยัด ใช้ได้ดีกับ INT8 และ FP8 สำหรับ INT4 การใช้ PTQ แบบพื้นฐานมักล้มเหลวอย่างหนัก เพราะ rounding error สะสมขึ้น วิธี PTQ ขั้นสูง (GPTQ, AWQ) จึงใช้ calibration data เพื่อลด quantization error ให้น้อยที่สุด

**Quantization-Aware Training (QAT)** แทรก fake quantization operation เข้าไปใน forward pass ระหว่างการเทรน โมเดลจะเรียนรู้ที่จะวาง weight ไว้ในตำแหน่งที่ rounding error มีค่าน้อย gradient ไหลผ่าน fake quantization ได้ด้วย straight-through estimator (STE) โดยสมมติให้การปัดเศษมี gradient เท่ากับ 1 QAT ให้โมเดล INT4 และ INT2 ที่ดีกว่า PTQ แต่ต้องใช้การเทรนเต็มรูปแบบ Google ใช้ QAT กับการให้บริการ Gemini อย่างมีประสิทธิภาพ ส่วน Meta ใช้ QAT กับเป้าหมายการ deploy บางรุ่นของ Llama

| Aspect | PTQ | QAT |
|--------|-----|-----|
| Cost | Minutes to hours | Full training run |
| Quality at INT8 | Excellent (< 0.1% loss) | Excellent |
| Quality at INT4 | Good with GPTQ/AWQ (1-3% loss) | Better (< 1% loss) |
| Quality at INT2 | Poor | Usable for some tasks |
| Calibration data | 128-1024 examples | Full training dataset |
| When to use | Deployment, iteration | Maximum quality at low bit-width |

### GPTQ, AWQ, GGUF

**GPTQ (GPT Quantization)** เป็นวิธี PTQ แบบ one-shot มันจะ quantize weight ทีละเลเยอร์ โดยใช้ชุดข้อมูล calibration ขนาดเล็ก (โดยทั่วไป 128 ตัวอย่าง) เพื่อวัด Hessian (ข้อมูลลำดับที่สองที่บอกว่า output ไวต่อ weight แต่ละตัวมากแค่ไหน) weight ที่ Hessian บอกว่าสำคัญจะถูก quantize อย่างระมัดระวังมากกว่า GPTQ เป็นวิธีแรกที่ทำให้การ quantize INT4 ใช้งานได้จริงกับ LLM TheBloke บน Hugging Face ทำให้ GPTQ เป็นที่นิยม โดยปล่อยเวอร์ชันที่ quantize แล้วของโมเดลหลายร้อยตัว

**AWQ (Activation-Aware Weight Quantization)** สังเกตว่า weight เพียงส่วนน้อย (ประมาณ 1%) มีความสำคัญเกินสัดส่วน เพราะถูกคูณกับค่า activation ที่มีขนาดใหญ่ AWQ ใช้ calibration data เพื่อระบุ weight ที่สำคัญเหล่านี้ แล้วปรับขนาดขึ้นก่อนทำ quantization (และปรับ activation ที่สอดคล้องกันให้เล็กลง) วิธีนี้ทำให้ weight ที่สำคัญอยู่ในช่วงที่ INT4 แม่นยำ AWQ มักให้คุณภาพเทียบเท่าหรือดีกว่า GPTQ เล็กน้อย และใช้เวลาในการ apply เร็วกว่า 1.5-2 เท่า

**GGUF (GPT-Generated Unified Format)** เป็นไฟล์รูปแบบที่ llama.cpp และระบบนิเวศของมันใช้ รองรับ mixed quantization คือแต่ละเลเยอร์ใช้ความกว้างบิตต่างกันได้ โดยทั่วไปเลเยอร์แรกและเลเยอร์สุดท้าย (embedding และ output head) จะคงความแม่นยำที่สูงกว่าไว้ ส่วนเลเยอร์ตรงกลางใช้ INT4 หรือ INT3 ไฟล์ GGUF เป็นไฟล์เดียวที่ครบในตัวเอง ทั้ง weight, tokenizer และ metadata รูปแบบนี้ออกแบบมาเพื่อ inference บน CPU และ Apple Silicon ซึ่งเป็นแนวทางมาตรฐานคือโหลดโมเดลทั้งหมดเข้าหน่วยความจำแล้วทำการคูณเมทริกซ์บน CPU หรือ Metal GPU Q4_K_M เป็นตัวแปร quantization ของ GGUF ที่นิยมที่สุด เพราะสร้างสมดุลระหว่างคุณภาพและขนาด

```mermaid
graph TD
    subgraph Methods["Quantization Methods"]
        direction TB
        GPTQ_["GPTQ\nHessian-guided\nPer-layer optimization\nPopular on HuggingFace"]
        AWQ_["AWQ\nActivation-aware\nSalient weight scaling\n1.5-2x faster than GPTQ"]
        GGUF_["GGUF\nMixed precision\nCPU + Metal optimized\nllama.cpp ecosystem"]
    end

    subgraph Use["Best For"]
        GPU["GPU inference\n(CUDA, ROCm)"]
        EDGE["Edge / Laptop\n(CPU, Metal)"]
    end

    GPTQ_ --> GPU
    AWQ_ --> GPU
    GGUF_ --> EDGE

    style GPTQ_ fill:#1a1a2e,stroke:#ffa500,color:#fff
    style AWQ_ fill:#1a1a2e,stroke:#51cf66,color:#fff
    style GGUF_ fill:#1a1a2e,stroke:#0f3460,color:#fff
```

### การวัดคุณภาพ

คุณจะรู้ได้อย่างไรว่าโมเดลที่ quantize แล้วยังใช้ได้ดีอยู่

**Perplexity** เป็นเมตริกที่ใช้บ่อยที่สุด ค่ายิ่งต่ำยิ่งดี คำนวณ perplexity บน held-out dataset (WikiText-2 เป็นมาตรฐาน) ทั้งโมเดลต้นฉบับและโมเดลที่ quantize ผลต่างจะบอกว่า quantization ทำลายข้อมูลไปมากแค่ไหน เกณฑ์คร่าว ๆ คือ delta < 0.5 ดีมาก 0.5-1.0 ดี 1.0-2.0 ยอมรับได้สำหรับงานส่วนใหญ่ และ > 2.0 หมายความว่ามีบางอย่างผิดพลาด

**Benchmark เฉพาะงาน** รันโมเดลที่ quantize แล้วบน MMLU, HumanEval, GSM8K หรือ eval suite ที่คุณสร้างเอง แล้วเทียบกับโมเดลต้นฉบับ quantization กระทบความสามารถแต่ละด้านไม่เท่ากัน งานคณิตศาสตร์และโค้ดไวต่อการสูญเสียความแม่นยำมากกว่าความรู้ทั่วไป

**เปรียบเทียบ output** สร้างคำตอบจากทั้งสองโมเดลด้วย prompt เดียวกันแล้วเปรียบเทียบ วิธี LLM-as-judge (บทเรียนที่ 10) ใช้ได้ดีที่นี่ คำนวณ win rate ว่าโมเดลที่ quantize แล้วเทียบเท่าหรือดีกว่าโมเดลต้นฉบับในสัดส่วน prompt เท่าไร

**Latency และ throughput** การ quantize มีไว้เพื่อให้โมเดลเร็วขึ้นและถูกลง วัด tokens ต่อวินาที เวลาถึง token แรก และการใช้หน่วยความจำ โมเดลที่ quantize แล้วแต่ช้ากว่าต้นฉบับนั้นแย่กว่าไม่มีประโยชน์เลย

| Model | Format | Size | Perplexity (WikiText-2) | MMLU | Tokens/sec (A100) |
|-------|--------|------|------------------------|------|-------------------|
| Llama 3 70B | FP16 | 140GB | 3.12 | 79.5% | 38 |
| Llama 3 70B | FP8 | 70GB | 3.14 | 79.3% | 55 |
| Llama 3 70B | GPTQ INT4 | 35GB | 4.32 | 77.8% | 72 |
| Llama 3 70B | AWQ INT4 | 35GB | 4.18 | 78.1% | 75 |
| Llama 3 70B | GGUF Q4_K_M | 40GB | 4.25 | 77.9% | 28 (CPU) |

รูปแบบที่เห็นคือ FP8 แทบไม่มีต้นทุนเลย ส่วน INT4 เสีย 1-2 คะแนน MMLU แต่ throughput เพิ่มเป็นสองเท่าและใช้หน่วยความจำลดลงเหลือหนึ่งในสี่ การแลกเปลี่ยนนี้คุ้มค่าสำหรับการ deploy เกือบทุกกรณี

### ตัวเลขจริง

FP16 เป็น FP8 บน H100: inference เร็วขึ้น 30-50% คุณภาพลดลงน้อยกว่า 0.1% นี่คือการ quantize ที่ไม่ต้องคิดมาก การ deploy บน H100 ทุกครั้งควรใช้วิธีนี้

FP16 เป็น INT8 (LLM.int8()): ลดหน่วยความจำลงเหลือครึ่งหนึ่ง คุณภาพลดลงน้อยกว่า 0.5% วิธี mixed-precision นี้เก็บ outlier feature ไว้ที่ FP16 และ quantize ส่วนที่เหลือเป็น INT8

FP16 เป็น INT4 (GPTQ/AWQ): ลดหน่วยความจำลงเหลือหนึ่งในสี่ คุณภาพลดลง 1-3% ขึ้นอยู่กับโมเดลและวิธีที่ใช้ ทำให้โมเดล 70B รันบน GPU 48GB ตัวเดียวได้

FP16 เป็น INT4 (GGUF Q4_K_M): ลดหน่วยความจำลง 3.5 เท่า คุณภาพลดลง 1-2% ปรับให้เหมาะกับ inference บน CPU โมเดล 70B ที่ Q4_K_M มีขนาดประมาณ 40GB และรันได้ 10-15 tokens ต่อวินาทีบน M3 Max ที่มีหน่วยความจำ 64GB

FP16 เป็น INT2: ลดหน่วยความจำลง 8 เท่า คุณภาพลดลง 5-15% ใช้ได้เฉพาะงานแคบ ๆ ที่ยอมรับการเสื่อมคุณภาพได้ เป็นแนวหน้าของการวิจัย ยังไม่พร้อมใช้งานจริงสำหรับงานทั่วไป

```figure
quantization
```
## สร้างขึ้นมาเอง (Build It)

### ขั้นที่ 1: การแทนค่ารูปแบบตัวเลข

สร้างการแทนค่าระดับบิตของแต่ละรูปแบบ เพื่อดูให้ชัดว่า sign, exponent และ mantissa แต่ละส่วนทำหน้าที่อะไร

```python
import numpy as np


def float_to_fp32_bits(value):
    bits = np.float32(value).view(np.uint32)
    sign = (bits >> 31) & 1
    exponent = (bits >> 23) & 0xFF
    mantissa = bits & 0x7FFFFF
    return {"sign": int(sign), "exponent": int(exponent), "mantissa": int(mantissa),
            "exponent_bits": format(int(exponent), '08b'),
            "mantissa_bits": format(int(mantissa), '023b'),
            "value": float(value),
            "actual_exponent": int(exponent) - 127}


def float_to_fp16_bits(value):
    fp16 = np.float16(value)
    bits = fp16.view(np.uint16)
    sign = (bits >> 15) & 1
    exponent = (bits >> 10) & 0x1F
    mantissa = bits & 0x3FF
    return {"sign": int(sign), "exponent": int(exponent), "mantissa": int(mantissa),
            "exponent_bits": format(int(exponent), '05b'),
            "mantissa_bits": format(int(mantissa), '010b'),
            "value": float(fp16),
            "actual_exponent": int(exponent) - 15}


def float_to_bf16_bits(value):
    fp32_bits = np.float32(value).view(np.uint32)
    bf16_bits = (fp32_bits >> 16).astype(np.uint16)
    sign = (bf16_bits >> 15) & 1
    exponent = (bf16_bits >> 7) & 0xFF
    mantissa = bf16_bits & 0x7F
    reconstructed = np.uint32(bf16_bits.astype(np.uint32) << 16).view(np.float32)
    return {"sign": int(sign), "exponent": int(exponent), "mantissa": int(mantissa),
            "exponent_bits": format(int(exponent), '08b'),
            "mantissa_bits": format(int(mantissa), '07b'),
            "value": float(reconstructed),
            "actual_exponent": int(exponent) - 127}


def simulate_fp8_e4m3(value):
    sign = 1 if value < 0 else 0
    abs_val = abs(value)
    max_val = 448.0
    abs_val = min(abs_val, max_val)
    if abs_val == 0:
        return {"sign": sign, "exponent": 0, "mantissa": 0, "value": 0.0,
                "exponent_bits": "0000", "mantissa_bits": "000"}
    exp = int(np.floor(np.log2(abs_val)))
    exp = max(-6, min(8, exp))
    mantissa_val = abs_val / (2.0 ** exp) - 1.0
    mantissa_quant = round(mantissa_val * 8) / 8
    mantissa_quant = max(0, min(0.875, mantissa_quant))
    reconstructed = (1.0 + mantissa_quant) * (2.0 ** exp)
    if sign:
        reconstructed = -reconstructed
    mantissa_int = int(round(mantissa_quant * 8))
    return {"sign": sign, "exponent": exp + 7, "mantissa": mantissa_int,
            "exponent_bits": format(exp + 7, '04b'),
            "mantissa_bits": format(mantissa_int, '03b'),
            "value": float(reconstructed),
            "actual_exponent": exp}


def display_format_comparison(value):
    fp32 = float_to_fp32_bits(value)
    fp16 = float_to_fp16_bits(value)
    bf16 = float_to_bf16_bits(value)
    fp8 = simulate_fp8_e4m3(value)

    print(f"\n  Value: {value}")
    print(f"  {'Format':<8} {'Stored Value':>14} {'Error':>12} {'Sign':>5} {'Exp Bits':>10} {'Man Bits':>25}")
    print(f"  {'-'*76}")
    print(f"  {'FP32':<8} {fp32['value']:>14.6f} {abs(fp32['value'] - value):>12.8f} {fp32['sign']:>5} {fp32['exponent_bits']:>10} {fp32['mantissa_bits']:>25}")
    print(f"  {'FP16':<8} {fp16['value']:>14.6f} {abs(fp16['value'] - value):>12.8f} {fp16['sign']:>5} {fp16['exponent_bits']:>10} {fp16['mantissa_bits']:>25}")
    print(f"  {'BF16':<8} {bf16['value']:>14.6f} {abs(bf16['value'] - value):>12.8f} {bf16['sign']:>5} {bf16['exponent_bits']:>10} {bf16['mantissa_bits']:>25}")
    print(f"  {'FP8e4m3':<8} {fp8['value']:>14.6f} {abs(fp8['value'] - value):>12.8f} {fp8['sign']:>5} {fp8['exponent_bits']:>10} {fp8['mantissa_bits']:>25}")
```

### ขั้นที่ 2: การ quantization แบบ Symmetric (Per-Tensor และ Per-Channel)

การ quantization พื้นฐาน Per-tensor ใช้ scale ค่าเดียวสำหรับทั้งเมทริกซ์ ส่วน per-channel ใช้ scale หนึ่งค่าต่อแถวหรือต่อคอลัมน์

```python
def quantize_symmetric(tensor, num_bits=8):
    qmin = -(2 ** (num_bits - 1))
    qmax = 2 ** (num_bits - 1) - 1
    abs_max = np.max(np.abs(tensor))
    if abs_max == 0:
        return np.zeros_like(tensor, dtype=np.int32), 1.0
    scale = abs_max / qmax
    quantized = np.clip(np.round(tensor / scale), qmin, qmax).astype(np.int32)
    return quantized, float(scale)


def dequantize_symmetric(quantized, scale):
    return quantized.astype(np.float64) * scale


def quantize_per_channel(tensor, num_bits=8, axis=0):
    qmin = -(2 ** (num_bits - 1))
    qmax = 2 ** (num_bits - 1) - 1

    if axis == 0:
        abs_max = np.max(np.abs(tensor), axis=1, keepdims=True)
    else:
        abs_max = np.max(np.abs(tensor), axis=0, keepdims=True)

    abs_max = np.where(abs_max == 0, 1.0, abs_max)
    scales = abs_max / qmax
    quantized = np.clip(np.round(tensor / scales), qmin, qmax).astype(np.int32)
    return quantized, scales.squeeze()


def dequantize_per_channel(quantized, scales, axis=0):
    if axis == 0:
        return quantized.astype(np.float64) * scales.reshape(-1, 1)
    else:
        return quantized.astype(np.float64) * scales.reshape(1, -1)


def quantize_asymmetric(tensor, num_bits=8):
    qmin = 0
    qmax = 2 ** num_bits - 1
    t_min = np.min(tensor)
    t_max = np.max(tensor)
    if t_max == t_min:
        return np.zeros_like(tensor, dtype=np.int32), 1.0, 0
    scale = (t_max - t_min) / (qmax - qmin)
    zero_point = int(np.round(qmin - t_min / scale))
    zero_point = max(qmin, min(qmax, zero_point))
    quantized = np.clip(np.round(tensor / scale + zero_point), qmin, qmax).astype(np.int32)
    return quantized, float(scale), int(zero_point)


def dequantize_asymmetric(quantized, scale, zero_point):
    return (quantized.astype(np.float64) - zero_point) * scale
```

### ขั้นที่ 3: การวัดคุณภาพ

วัดว่า quantization ทำลายข้อมูลไปมากแค่ไหน ใช้ mean squared error, signal-to-noise ratio และ cosine similarity ระหว่าง tensor ต้นฉบับกับ tensor ที่สร้างขึ้นใหม่

```python
def quantization_error(original, reconstructed):
    diff = original - reconstructed
    mse = float(np.mean(diff ** 2))
    rmse = float(np.sqrt(mse))
    max_error = float(np.max(np.abs(diff)))
    signal_power = float(np.mean(original ** 2))
    snr_db = 10 * np.log10(signal_power / max(mse, 1e-20))

    orig_flat = original.flatten()
    recon_flat = reconstructed.flatten()
    norm_orig = np.linalg.norm(orig_flat)
    norm_recon = np.linalg.norm(recon_flat)
    if norm_orig == 0 or norm_recon == 0:
        cosine_sim = 0.0
    else:
        cosine_sim = float(np.dot(orig_flat, recon_flat) / (norm_orig * norm_recon))

    return {"mse": mse, "rmse": rmse, "max_error": max_error,
            "snr_db": float(snr_db), "cosine_similarity": cosine_sim}


def compare_quantization_methods(tensor, num_bits=8):
    q_pt, s_pt = quantize_symmetric(tensor, num_bits)
    recon_pt = dequantize_symmetric(q_pt, s_pt)
    err_pt = quantization_error(tensor, recon_pt)

    q_pc, s_pc = quantize_per_channel(tensor, num_bits, axis=0)
    recon_pc = dequantize_per_channel(q_pc, s_pc, axis=0)
    err_pc = quantization_error(tensor, recon_pc)

    q_asym, s_asym, zp = quantize_asymmetric(tensor, num_bits)
    recon_asym = dequantize_asymmetric(q_asym, s_asym, zp)
    err_asym = quantization_error(tensor, recon_asym)

    print(f"\n  Quantization Comparison ({num_bits}-bit, tensor shape {tensor.shape}):")
    print(f"  {'Method':<20} {'MSE':>12} {'SNR (dB)':>10} {'Cosine Sim':>12} {'Max Error':>12}")
    print(f"  {'-'*68}")
    print(f"  {'Per-tensor sym':<20} {err_pt['mse']:>12.8f} {err_pt['snr_db']:>10.2f} {err_pt['cosine_similarity']:>12.8f} {err_pt['max_error']:>12.8f}")
    print(f"  {'Per-channel sym':<20} {err_pc['mse']:>12.8f} {err_pc['snr_db']:>10.2f} {err_pc['cosine_similarity']:>12.8f} {err_pc['max_error']:>12.8f}")
    print(f"  {'Asymmetric':<20} {err_asym['mse']:>12.8f} {err_asym['snr_db']:>10.2f} {err_asym['cosine_similarity']:>12.8f} {err_asym['max_error']:>12.8f}")

    return {"per_tensor": err_pt, "per_channel": err_pc, "asymmetric": err_asym}
```

### ขั้นที่ 4: การกวาด Bit-Width

Quantize tensor เดียวกันที่ bit width ต่างกัน (2, 3, 4, 8, 16) แล้ววัดคุณภาพในแต่ละระดับ วิธีนี้ทำให้เห็นชัดว่าคุณภาพดิ่งลงอย่างฉับพลันตรงจุดไหน

```python
def bit_width_sweep(tensor):
    print(f"\n  Bit-Width Sweep (tensor shape {tensor.shape}):")
    print(f"  {'Bits':>6} {'Levels':>8} {'MSE':>14} {'SNR (dB)':>10} {'Cosine Sim':>12} {'Compression':>12}")
    print(f"  {'-'*64}")

    results = []
    for bits in [2, 3, 4, 8, 16]:
        q, s = quantize_per_channel(tensor, bits, axis=0)
        recon = dequantize_per_channel(q, s, axis=0)
        err = quantization_error(tensor, recon)
        levels = 2 ** bits
        compression = 32.0 / bits

        print(f"  {bits:>6} {levels:>8} {err['mse']:>14.8f} {err['snr_db']:>10.2f} {err['cosine_similarity']:>12.8f} {compression:>11.1f}x")
        results.append({"bits": bits, "levels": levels, "error": err, "compression": compression})

    return results
```

### ขั้นที่ 5: การทดลองความไว (Sensitivity Experiment)

จำลองการ quantize ส่วนต่างๆ ของ transformer แล้ววัดว่าส่วนประกอบไหนไวต่อการ quantize มากที่สุด การทดลองนี้แสดงลำดับความไว: weights < activations < KV cache < attention

```python
def simulate_transformer_layer(input_data, weights, kv_scale=1.0):
    hidden = input_data @ weights["qkv"]
    seq_len = hidden.shape[1]
    d_model = weights["qkv"].shape[1] // 3
    q, k, v = hidden[:, :, :d_model], hidden[:, :, d_model:2*d_model], hidden[:, :, 2*d_model:]

    attn_scores = (q @ k.transpose(0, 2, 1)) / np.sqrt(d_model) * kv_scale
    attn_max = np.max(attn_scores, axis=-1, keepdims=True)
    attn_exp = np.exp(attn_scores - attn_max)
    attn_weights = attn_exp / np.sum(attn_exp, axis=-1, keepdims=True)

    attn_output = attn_weights @ v
    output = attn_output @ weights["out"]
    return output, {"q": q, "k": k, "v": v, "attn_scores": attn_scores,
                    "attn_weights": attn_weights, "attn_output": attn_output}


def sensitivity_experiment(batch_size=2, seq_len=16, d_model=64, num_bits=8):
    np.random.seed(42)
    input_data = np.random.randn(batch_size, seq_len, d_model) * 0.1

    weights = {
        "qkv": np.random.randn(d_model, 3 * d_model) * (2.0 / d_model) ** 0.5,
        "out": np.random.randn(d_model, d_model) * (2.0 / d_model) ** 0.5,
    }

    baseline_output, baseline_internals = simulate_transformer_layer(input_data, weights)

    experiments = {}

    q_qkv, s_qkv = quantize_per_channel(weights["qkv"], num_bits, axis=0)
    q_out, s_out = quantize_per_channel(weights["out"], num_bits, axis=0)
    quantized_weights = {
        "qkv": dequantize_per_channel(q_qkv, s_qkv, axis=0),
        "out": dequantize_per_channel(q_out, s_out, axis=0),
    }
    weight_quant_output, _ = simulate_transformer_layer(input_data, quantized_weights)
    experiments["Weights only"] = quantization_error(baseline_output, weight_quant_output)

    _, fresh_internals = simulate_transformer_layer(input_data, weights)
    q_act, s_act = quantize_per_channel(
        fresh_internals["attn_output"].reshape(-1, d_model), num_bits, axis=0
    )
    quant_attn_out = dequantize_per_channel(q_act, s_act, axis=0).reshape(batch_size, seq_len, d_model)
    act_quant_output = quant_attn_out @ weights["out"]
    experiments["Activations only"] = quantization_error(baseline_output, act_quant_output)

    q_k, s_k = quantize_per_channel(fresh_internals["k"].reshape(-1, d_model), num_bits, axis=0)
    q_v, s_v = quantize_per_channel(fresh_internals["v"].reshape(-1, d_model), num_bits, axis=0)
    quant_k = dequantize_per_channel(q_k, s_k, axis=0).reshape(batch_size, seq_len, d_model)
    quant_v = dequantize_per_channel(q_v, s_v, axis=0).reshape(batch_size, seq_len, d_model)
    attn_scores_kv = (fresh_internals["q"] @ quant_k.transpose(0, 2, 1)) / np.sqrt(d_model)
    attn_max_kv = np.max(attn_scores_kv, axis=-1, keepdims=True)
    attn_exp_kv = np.exp(attn_scores_kv - attn_max_kv)
    attn_weights_kv = attn_exp_kv / np.sum(attn_exp_kv, axis=-1, keepdims=True)
    kv_quant_output = (attn_weights_kv @ quant_v) @ weights["out"]
    experiments["KV cache only"] = quantization_error(baseline_output, kv_quant_output)

    noise_scale = np.std(fresh_internals["attn_scores"]) * 0.05
    noisy_scores = fresh_internals["attn_scores"] + np.random.randn(*fresh_internals["attn_scores"].shape) * noise_scale
    noisy_max = np.max(noisy_scores, axis=-1, keepdims=True)
    noisy_exp = np.exp(noisy_scores - noisy_max)
    noisy_weights = noisy_exp / np.sum(noisy_exp, axis=-1, keepdims=True)
    attn_quant_output = (noisy_weights @ fresh_internals["v"]) @ weights["out"]
    experiments["Attention logits (5% noise)"] = quantization_error(baseline_output, attn_quant_output)

    print(f"\n  Sensitivity Experiment ({num_bits}-bit quantization):")
    print(f"  {'Component':<30} {'MSE':>14} {'SNR (dB)':>10} {'Cosine Sim':>12}")
    print(f"  {'-'*68}")
    for name, err in sorted(experiments.items(), key=lambda x: x[1]["mse"]):
        print(f"  {name:<30} {err['mse']:>14.8f} {err['snr_db']:>10.2f} {err['cosine_similarity']:>12.8f}")

    return experiments
```

### ขั้นที่ 6: Simulated GPTQ

GPTQ quantize ทีละคอลัมน์ โดยใช้ Hessian ตัดสินใจว่าจะกระจาย rounding error อย่างไร นี่คือเวอร์ชันที่ลดรูปลง ซึ่งจับแนวคิดหลักได้: ใช้ calibration data วัดความสำคัญของ weight แล้ว quantize weight ที่สำคัญน้อยกว่าให้รุนแรงกว่า

```python
def simulated_gptq(weight_matrix, calibration_inputs, num_bits=4):
    n_in, n_out = weight_matrix.shape
    qmin = -(2 ** (num_bits - 1))
    qmax = 2 ** (num_bits - 1) - 1

    H = np.zeros((n_in, n_in))
    for x in calibration_inputs:
        x = x.reshape(-1, 1) if x.ndim == 1 else x
        for row in range(x.shape[0]):
            xi = x[row].reshape(-1, 1)
            H += xi @ xi.T
    H /= len(calibration_inputs)
    H += np.eye(n_in) * 1e-4

    weight_importance = np.diag(H)

    quantized = np.zeros_like(weight_matrix, dtype=np.int32)
    scales = np.zeros(n_out)
    errors = np.zeros(n_out)

    W = weight_matrix.copy()

    for col in range(n_out):
        w_col = W[:, col]
        abs_max = np.max(np.abs(w_col))
        if abs_max == 0:
            scales[col] = 1.0
            continue
        scale = abs_max / qmax
        scales[col] = scale

        q_col = np.clip(np.round(w_col / scale), qmin, qmax).astype(np.int32)
        quantized[:, col] = q_col

        quant_error = w_col - q_col * scale
        errors[col] = np.sqrt(np.mean(quant_error ** 2))

        if col < n_out - 1:
            importance_weights = weight_importance / (np.max(weight_importance) + 1e-10)
            for next_col in range(col + 1, min(col + 4, n_out)):
                compensation = quant_error * importance_weights * 0.1
                W[:, next_col] += compensation

    return quantized, scales, {"column_errors": errors,
                               "mean_error": float(np.mean(errors)),
                               "max_error": float(np.max(errors))}


def dequantize_gptq(quantized, scales):
    result = np.zeros_like(quantized, dtype=np.float64)
    for col in range(quantized.shape[1]):
        result[:, col] = quantized[:, col] * scales[col]
    return result
```

### ขั้นที่ 7: AWQ Simulation

AWQ ระบุ salient weight (ตัวที่คูณกับ activation ขนาดใหญ่) แล้วปกป้องมันด้วยการ scale ก่อนทำ quantization

```python
def simulated_awq(weight_matrix, calibration_inputs, num_bits=4, salient_fraction=0.01):
    n_in, n_out = weight_matrix.shape
    qmin = -(2 ** (num_bits - 1))
    qmax = 2 ** (num_bits - 1) - 1

    activation_magnitudes = np.zeros(n_in)
    for x in calibration_inputs:
        if x.ndim == 1:
            activation_magnitudes += np.abs(x)
        else:
            activation_magnitudes += np.mean(np.abs(x), axis=0)
    activation_magnitudes /= len(calibration_inputs)

    n_salient = max(1, int(n_in * salient_fraction))
    salient_indices = np.argsort(activation_magnitudes)[-n_salient:]

    scale_factors = np.ones(n_in)
    for idx in salient_indices:
        col_max = np.max(np.abs(weight_matrix[idx, :]))
        if col_max > 0:
            scale_factors[idx] = min(4.0, 1.0 / (col_max + 1e-8) * np.mean(np.abs(weight_matrix)))

    scaled_weights = weight_matrix * scale_factors.reshape(-1, 1)

    quantized, scales = quantize_per_channel(scaled_weights, num_bits, axis=0)
    dequantized = dequantize_per_channel(quantized, scales, axis=0)

    result = dequantized / scale_factors.reshape(-1, 1)

    err = quantization_error(weight_matrix, result)

    return result, {"salient_indices": salient_indices,
                    "scale_factors": scale_factors[salient_indices],
                    "error": err,
                    "n_salient": n_salient}
```

### ขั้นที่ 8: Full Pipeline

รวมทุกอย่างเข้าด้วยกัน เปรียบเทียบ naive quantization, per-channel, GPTQ และ AWQ บนเมทริกซ์ weight เดียวกัน

```python
def full_quantization_comparison(d_in=256, d_out=512, num_bits=4, n_calibration=32):
    np.random.seed(42)

    weight = np.random.randn(d_in, d_out) * 0.02
    outlier_rows = np.random.choice(d_in, size=5, replace=False)
    weight[outlier_rows] *= 10

    calibration = [np.random.randn(8, d_in) * 0.1 for _ in range(n_calibration)]

    q_naive, s_naive = quantize_symmetric(weight, num_bits)
    recon_naive = dequantize_symmetric(q_naive, s_naive)
    err_naive = quantization_error(weight, recon_naive)

    q_pc, s_pc = quantize_per_channel(weight, num_bits, axis=0)
    recon_pc = dequantize_per_channel(q_pc, s_pc, axis=0)
    err_pc = quantization_error(weight, recon_pc)

    q_gptq, s_gptq, gptq_info = simulated_gptq(weight, calibration, num_bits)
    recon_gptq = dequantize_gptq(q_gptq, s_gptq)
    err_gptq = quantization_error(weight, recon_gptq)

    recon_awq, awq_info = simulated_awq(weight, calibration, num_bits)
    err_awq = awq_info["error"]

    print(f"\n  Full Quantization Comparison ({num_bits}-bit, {d_in}x{d_out} matrix)")
    print(f"  Matrix has {len(outlier_rows)} outlier rows (10x scale)")
    print()
    print(f"  {'Method':<20} {'MSE':>14} {'SNR (dB)':>10} {'Cosine Sim':>12}")
    print(f"  {'-'*58}")
    print(f"  {'Naive per-tensor':<20} {err_naive['mse']:>14.8f} {err_naive['snr_db']:>10.2f} {err_naive['cosine_similarity']:>12.8f}")
    print(f"  {'Per-channel':<20} {err_pc['mse']:>14.8f} {err_pc['snr_db']:>10.2f} {err_pc['cosine_similarity']:>12.8f}")
    print(f"  {'Simulated GPTQ':<20} {err_gptq['mse']:>14.8f} {err_gptq['snr_db']:>10.2f} {err_gptq['cosine_similarity']:>12.8f}")
    print(f"  {'Simulated AWQ':<20} {err_awq['mse']:>14.8f} {err_awq['snr_db']:>10.2f} {err_awq['cosine_similarity']:>12.8f}")

    test_input = np.random.randn(4, d_in) * 0.1
    baseline = test_input @ weight
    output_naive = test_input @ recon_naive
    output_pc = test_input @ recon_pc
    output_gptq = test_input @ recon_gptq
    output_awq = test_input @ recon_awq

    print(f"\n  End-to-End Output Error (matmul with test input):")
    print(f"  {'Method':<20} {'Output MSE':>14} {'Output Cosine':>14}")
    print(f"  {'-'*50}")
    for name, output in [("Naive", output_naive), ("Per-channel", output_pc),
                          ("GPTQ", output_gptq), ("AWQ", output_awq)]:
        out_err = quantization_error(baseline, output)
        print(f"  {name:<20} {out_err['mse']:>14.8f} {out_err['cosine_similarity']:>14.8f}")

    return {"naive": err_naive, "per_channel": err_pc, "gptq": err_gptq, "awq": err_awq}


def memory_calculator(num_params_billions, bits_per_param):
    bytes_per_param = bits_per_param / 8
    total_bytes = num_params_billions * 1e9 * bytes_per_param
    total_gb = total_bytes / (1024 ** 3)
    return total_gb


def print_memory_table():
    print("\n  Memory Requirements by Model and Precision:")
    print(f"  {'Model':<15} {'FP32':>8} {'FP16':>8} {'FP8':>8} {'INT8':>8} {'INT4':>8} {'INT2':>8}")
    print(f"  {'-'*64}")
    for name, params in [("7B", 7), ("13B", 13), ("34B", 34), ("70B", 70), ("405B", 405)]:
        fp32 = memory_calculator(params, 32)
        fp16 = memory_calculator(params, 16)
        fp8 = memory_calculator(params, 8)
        int8 = memory_calculator(params, 8)
        int4 = memory_calculator(params, 4)
        int2 = memory_calculator(params, 2)
        print(f"  {name:<15} {fp32:>7.1f}G {fp16:>7.1f}G {fp8:>7.1f}G {int8:>7.1f}G {int4:>7.1f}G {int2:>7.1f}G")


if __name__ == "__main__":
    np.random.seed(42)

    print("=" * 70)
    print("QUANTIZATION: MAKING MODELS FIT")
    print("=" * 70)

    print("\nSTEP 1: Number Format Comparison")
    print("-" * 50)
    for val in [0.1, 3.14159, -0.00073, 42.5, 0.0000012]:
        display_format_comparison(val)

    print("\n\nSTEP 2: Memory Requirements")
    print("-" * 50)
    print_memory_table()

    print("\n\nSTEP 3: Quantization Methods Comparison")
    print("-" * 50)
    weight_matrix = np.random.randn(128, 256) * 0.02
    weight_matrix[0] *= 15
    weight_matrix[42] *= 8
    compare_quantization_methods(weight_matrix, num_bits=8)
    compare_quantization_methods(weight_matrix, num_bits=4)

    print("\n\nSTEP 4: Bit-Width Sweep")
    print("-" * 50)
    sweep_tensor = np.random.randn(64, 128) * 0.05
    bit_width_sweep(sweep_tensor)

    print("\n\nSTEP 5: Sensitivity Experiment")
    print("-" * 50)
    print("\n  INT8:")
    sensitivity_experiment(num_bits=8)
    print("\n  INT4:")
    sensitivity_experiment(num_bits=4)

    print("\n\nSTEP 6: GPTQ vs AWQ vs Naive (INT4)")
    print("-" * 50)
    full_quantization_comparison(d_in=256, d_out=512, num_bits=4)

    print("\n\nSTEP 7: Distribution Analysis")
    print("-" * 50)
    np.random.seed(0)
    simulated_weights = np.random.randn(1000) * 0.02
    abs_vals = np.abs(simulated_weights)
    pct_in_range = np.mean(abs_vals < 0.1) * 100
    print(f"\n  Simulated weight distribution (1000 params, std=0.02):")
    print(f"  Weights in [-0.1, 0.1]: {pct_in_range:.1f}%")
    print(f"  Weights in [-0.05, 0.05]: {np.mean(abs_vals < 0.05) * 100:.1f}%")
    print(f"  Weights in [-0.01, 0.01]: {np.mean(abs_vals < 0.01) * 100:.1f}%")
    print(f"  Max absolute value: {np.max(abs_vals):.6f}")
    print(f"  Mean absolute value: {np.mean(abs_vals):.6f}")

    histogram = np.histogram(simulated_weights, bins=20)
    print(f"\n  Weight histogram:")
    max_count = max(histogram[0])
    for i in range(len(histogram[0])):
        bar_len = int(histogram[0][i] / max_count * 40)
        lo = histogram[1][i]
        hi = histogram[1][i + 1]
        print(f"  [{lo:>7.4f}, {hi:>7.4f}] {'#' * bar_len} ({histogram[0][i]})")

    print("\n\n" + "=" * 70)
    print("DONE")
    print("=" * 70)
```

## ใช้งาน (Use It)

### การ quantize ด้วย GPTQModel

```python
# pip install gptqmodel
# from gptqmodel import GPTQConfig, GPTQModel
#
# model_id = "meta-llama/Llama-3.1-8B"
# quant_config = GPTQConfig(bits=4, group_size=128)
#
# model = GPTQModel.load(model_id, quant_config)
# model.quantize(calibration_texts[:128], batch_size=1)
# model.save("llama-8b-gptq-int4")
```

### การ quantize เป็น AWQ ด้วย LLM Compressor

```python
# pip install llmcompressor
# from transformers import AutoModelForCausalLM, AutoTokenizer
# from llmcompressor import oneshot
# from llmcompressor.modifiers.quantization import QuantizationModifier
# from llmcompressor.modifiers.transform.awq import AWQModifier
#
# model_id = "meta-llama/Llama-3.1-8B"
# model = AutoModelForCausalLM.from_pretrained(model_id)
# tokenizer = AutoTokenizer.from_pretrained(model_id)
#
# recipe = [
#     AWQModifier(duo_scaling="both"),
#     QuantizationModifier(ignore=["lm_head"], scheme="W4A16_ASYM", targets=["Linear"]),
# ]
# oneshot(
#     model=model,
#     dataset="perfectblend",
#     splits="train[:512]",
#     recipe=recipe,
#     max_seq_length=512,
#     num_calibration_samples=256,
# )
# model.save_pretrained("llama-8b-awq-int4", save_compressed=True)
# tokenizer.save_pretrained("llama-8b-awq-int4")
```

AutoGPTQ และ AutoAWQ ซึ่งเป็นเครื่องมือดั้งเดิมสำหรับสองวิธีนี้ ถูก archive แล้ว GPTQModel และ LLM Compressor เป็นตัวที่ได้รับการดูแลต่อจากเครื่องมือเหล่านั้น

### การแปลงเป็น GGUF

```bash
# git clone https://github.com/ggml-org/llama.cpp
# cmake -S llama.cpp -B llama.cpp/build && cmake --build llama.cpp/build --config Release
# pip install -r llama.cpp/requirements.txt
# hf download meta-llama/Llama-3.1-8B --local-dir Llama-3.1-8B
# python llama.cpp/convert_hf_to_gguf.py Llama-3.1-8B --outtype f16 --outfile llama-8b-f16.gguf
# llama.cpp/build/bin/llama-quantize llama-8b-f16.gguf llama-8b-q4km.gguf Q4_K_M
# llama.cpp/build/bin/llama-server -m llama-8b-q4km.gguf -c 4096 -ngl 99
```

ตัวแปลงไม่มี output แบบ K-quant (`--outtype` รับ `f32`, `f16`, `bf16`, `q8_0`, `tq1_0`, `tq2_0` หรือ `auto`) ดังนั้น `llama-quantize` จึงสร้างไฟล์ Q4_K_M ออกมา

### การให้บริการโมเดลที่ quantize แล้ว

```python
# pip install vllm
# vllm serve llama-8b-awq-int4 --max-model-len 8192
```

vLLM รองรับโมเดล AWQ และ GPTQ โดยตรง และอ่านวิธี quantization จาก config ของ checkpoint จึงไม่ต้องใช้แฟลก `--quantization` มันจัดการ dequantization ระหว่างการคูณเมทริกซ์ และใช้ paged attention สำหรับ KV cache สำหรับ FP8 บน H100 ให้เพิ่ม `--quantization fp8_per_tensor` เพื่อ quantize weight ของ checkpoint แบบ 16-bit ตอนโหลด

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-quantization.md` ซึ่งเป็น decision framework สำหรับเลือกกลยุทธ์ quantization ที่เหมาะสม เมื่อกำหนดขนาดโมเดล hardware เป้าหมาย และข้อกำหนดด้านคุณภาพ มันบอกว่าควรใช้รูปแบบ วิธี และขั้นตอน validation อะไร ประกอบด้วยการคำนวณงบประมาณหน่วยความจำ คำแนะนำความแม่นยำรายส่วนประกอบ และ deployment recipe สำหรับ vLLM, llama.cpp และ TensorRT-LLM

## แบบฝึกหัด (Exercises)

1. เขียน group quantization แทนที่จะใช้ scale หนึ่งค่าต่อ channel ให้ใช้ scale หนึ่งค่าต่อกลุ่ม 128 weight ภายใน channel หนึ่ง ซึ่งเป็นสิ่งที่ GPTQ และ AWQ ใช้จริง เปรียบเทียบขนาดกลุ่ม 32, 64, 128 และ 256 บนเมทริกซ์ weight เดียวกัน กลุ่มที่เล็กกว่าให้คุณภาพที่ดีกว่า แต่ใช้พื้นที่จัดเก็บสำหรับ scale factor มากกว่า

2. สร้าง mixed-precision quantizer ทำ quantize เลเยอร์แรกและเลเยอร์สุดท้ายของ neural network หลายเลเยอร์ที่ INT8 ขณะที่ quantize เลเยอร์กลางที่ INT4 เปรียบเทียบคุณภาพ output แบบ end-to-end กับ INT4 ล้วนและ INT8 ล้วน วัด memory savings เทียบกับการใช้ INT8 ทั้งหมด

3. เขียน straight-through estimator (STE) สำหรับ quantization-aware training ใส่ fake quantize/dequantize operation ใน forward pass ของ neural network สองเลเยอร์ง่ายๆ ที่เทรนบนงาน regression เปรียบเทียบ loss สุดท้ายระหว่างโมเดลที่เทรนตามปกติ (แล้วทำ PTQ เป็น INT4) กับโมเดลที่เทรนด้วย QAT ตั้งแต่ต้น

4. สร้าง outlier-aware quantizer ที่ได้แรงบันดาลใจจาก LLM.int8() ตรวจหา channel ที่ขนาดของ activation เกิน 6 เท่าของค่าเฉลี่ย เก็บ channel เหล่านั้นไว้ที่ FP16 และ quantize ส่วนที่เหลือเป็น INT8 วัดคุณภาพ end-to-end บน transformer layer จาก Step 5 ด้วย outlier threshold ที่ต่างกัน (3 เท่า, 6 เท่า, 10 เท่า)

5. สร้าง dashboard สำหรับดูคุณภาพของ quantization จากเมทริกซ์ weight ที่กำหนด คำนวณและแสดงผล: histogram การกระจายของ weight, การกระจายของ quantization error, scale factor ราย channel, channel ที่ quantize แย่ที่สุด (reconstruction error สูงสุด) และ cosine similarity ระหว่าง output ต้นฉบับกับ output ที่ quantize แล้ว จาก input สุ่ม 100 ตัว ระบุว่า channel ใดควรเก็บไว้ที่ความแม่นยำสูงกว่า

## คำศัพท์สำคัญ (Key Terms)

| Term | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| FP16 | "Half precision" | float 16 บิต มี 5 exponent bit และ 10 mantissa bit ค่าสูงสุด 65,504 เป็นรูปแบบมาตรฐานสำหรับ inference |
| BF16 | "Brain float" | float 16 บิต มี 8 exponent bit (ช่วงค่าเท่ากับ FP32) และ 7 mantissa bit ออกแบบโดย Google สำหรับการเทรน |
| FP8 | "Eight-bit float" | float 8 บิต มีสองแบบ: E4M3 (สำหรับ inference มี precision มากกว่า) และ E5M2 (สำหรับการเทรน มี range มากกว่า) รองรับโดยตรงบน H100 |
| INT8 | "Eight-bit integer" | จำนวนเต็ม 8 บิต 256 ค่าที่กระจายเท่ากันตั้งแต่ -128 ถึง 127 ต้องใช้ scale factor เพื่อแมปจาก float |
| INT4 | "Four-bit integer" | มี 16 ระดับทั้งหมด ต้องใช้วิธีที่ซับซ้อน (GPTQ, AWQ) เพื่อรักษาคุณภาพ |
| Per-channel quantization | "One scale per row" | ใช้ scale factor แยกสำหรับแต่ละ output channel แทนที่จะใช้ค่าเดียวสำหรับทั้ง tensor ช่วยลด error ได้อย่างมาก |
| GPTQ | "The Hessian method" | Post-training quantization ที่ใช้ข้อมูลอันดับสอง (second-order) เพื่อลด output error ทำทีละเลเยอร์ |
| AWQ | "Activation-aware" | scale salient weight (ตัวที่คูณกับ activation ขนาดใหญ่) ก่อนทำ quantization เพื่อปกป้องมัน |
| GGUF | "The llama.cpp format" | ไฟล์โมเดลแบบ self-contained ที่มีเลเยอร์แบบ mixed-precision ปรับให้เหมาะกับ inference บน CPU และ Apple Silicon |
| PTQ | "Quantize after training" | แปลง weight ของโมเดลที่เทรนแล้วเป็นความแม่นยำที่ต่ำลงโดยไม่ต้องเทรนใหม่ เร็ว แต่มีข้อจำกัดเมื่อบีบอัดมาก |
| QAT | "Quantize during training" | ใส่ fake quantization ใน forward pass เพื่อให้โมเดลเรียนรู้ที่จะทนต่อ rounding ได้ดีกว่าที่ INT4/INT2 |
| Calibration data | "The 128 examples" | ชุดข้อมูลขนาดเล็กที่ป้อนเข้าโมเดลเพื่อคำนวณสถิติของ activation สำหรับตั้งค่า scale factor |
| Scale factor | "The multiplier" | แปลงระหว่างช่วงของ floating-point กับช่วงของจำนวนเต็ม: `float_val = int_val * scale` |
| Perplexity delta | "How much worse" | ผลต่างของ perplexity ระหว่างโมเดลต้นฉบับกับโมเดลที่ quantize แล้ว < 0.5 ถือว่าดีมาก, > 2.0 ถือว่ามีปัญหา |

## อ่านเพิ่มเติม (Further Reading)

- [Frantar et al., 2022 -- "GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers"](https://arxiv.org/abs/2210.17323) -- บทความที่ทำให้ INT4 quantization ใช้งานได้จริงสำหรับ LLM ด้วยการปัดเศษ weight โดยอาศัย Hessian เป็นแนวทาง
- [Lin et al., 2023 -- "AWQ: Activation-aware Weight Quantization for LLM Compression and Acceleration"](https://arxiv.org/abs/2306.00978) -- ปกป้อง salient weight ด้วยการ scale ก่อนทำ quantization ให้ผลเทียบเท่าหรือดีกว่า GPTQ
- [Dettmers et al., 2022 -- "LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale"](https://arxiv.org/abs/2208.07339) -- INT8 แบบ mixed-precision ที่เก็บ outlier feature ไว้ที่ FP16 ทำให้ inference แบบ INT8 ได้โดยไม่สูญเสียคุณภาพ
- [Xiao et al., 2023 -- "SmoothQuant: Accurate and Efficient Post-Training Quantization for Large Language Models"](https://arxiv.org/abs/2211.10438) -- ย้ายความยากของ quantization จาก activation ไปยัง weight เพื่อการ deploy แบบ W8A8
- [Micikevicius et al., 2022 -- "FP8 Formats for Deep Learning"](https://arxiv.org/abs/2209.05433) -- บทความของ NVIDIA/ARM/Intel ที่กำหนดรูปแบบ E4M3 และ E5M2 ซึ่งปัจจุบันรองรับโดยตรงบน H100
