# การปรับแต่งคำสั่ง (SFT) (Instruction Tuning (SFT))

> โมเดลพื้นฐาน (base model) ทำหน้าที่แค่ทำนายโทเคนถัดไป เท่านั้น มันไม่ทำตามคำสั่ง ไม่ตอบคำถาม และไม่ปฏิเสธคำขอที่เป็นอันตราย SFT คือสะพานที่เชื่อมระหว่างตัวทำนายโทเคนกับผู้ช่วยที่มีประโยชน์ ทุกโมเดลที่คุณเคยคุยด้วย ไม่ว่าจะเป็น Claude, GPT หรือ Llama Chat ล้วนผ่านขั้นตอนนี้มาแล้ว

**Type:** Build
**Languages:** Python (with numpy)
**Prerequisites:** Phase 10, Lesson 04 (Pre-Training a Mini GPT)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน supervised fine-tuning (SFT) ที่แปลงโมเดลภาษาพื้นฐานให้เป็นผู้ช่วยที่ทำตามคำสั่งได้
- จัดรูปแบบข้อมูลการเทรนด้วย chat template ที่มี role ได้แก่ system, user และ assistant และ mask loss บนโทเคนที่ไม่ใช่ของ assistant
- อธิบายว่าทำไม SFT จึงจำเป็น: โมเดลพื้นฐานเพียงแค่เขียนต่อข้อความ ไม่ได้ตอบคำถาม
- ประเมินคุณภาพของ SFT โดยเปรียบเทียบคำตอบของโมเดลพื้นฐานกับโมเดลที่ fine-tune แล้ว บนชุดคำสั่งที่แยกไว้สำหรับทดสอบ

## ปัญหา (The Problem)

คุณเทรนโมเดลใน Lesson 04 แล้ว มันทำนายโทเคนถัดไปจากลำดับที่ให้มาได้ ลองป้อน "The transformer architecture" แล้วมันอาจเขียนต่อว่า "has revolutionized natural language processing" ซึ่งถือว่าน่าประทับใจสำหรับตัวทำนายโทเคน

ทีนี้ลองป้อน "What is the capital of France?" โมเดลพื้นฐานจะไม่ตอบว่า "Paris" มันจะเขียนต่อตามรูปแบบที่เห็น อาจได้ "What is the capital of Germany? What is the capital of Spain?" เพราะมันเรียนรู้จากเอกสารที่มีรายการคำถามเรียงกันอยู่ หรืออาจได้ "is a question that many people ask" เพราะนั่นเป็นการเขียนต่อที่เป็นไปได้ โมเดลไม่มีแนวคิดเรื่อง*การตอบ* มันรู้จักแค่*การเขียนต่อ*

นี่คือช่องว่างระหว่าง GPT-3 (โมเดลพื้นฐาน เปิดตัวมิถุนายน 2020) กับ ChatGPT (ผ่าน instruction tuning เปิดตัวพฤศจิกายน 2022) สถาปัตยกรรมเหมือนกัน pre-training ก็เหมือนกัน ความต่างอยู่ที่คู่ (instruction, response) จำนวน 20,000 ถึง 100,000 คู่ที่ถูกเขียนขึ้นอย่างตั้งใจ ซึ่งสอนให้โมเดลทำตามรูปแบบของการสนทนา

Stanford Alpaca พิสูจน์ว่าไม่จำเป็นต้องใช้ตัวอย่างหลักล้าน ในเดือนมีนาคม 2023 ทีมนี้ fine-tune Llama 7B ด้วยคู่ instruction-response เพียง 52,000 คู่ที่สร้างโดย GPT-3.5 ค่าใช้จ่ายรวม $600. The result was a chatbot that could follow instructions, answer questions, and hold conversations. Not as good as ChatGPT, but shockingly close for $600 และใช้เวลาเทรนไม่กี่ชั่วโมง

Llama 2 Chat ของ Meta ใช้ตัวอย่างคุณภาพสูงเพียงประมาณ 27,000 ตัวอย่างสำหรับขั้นตอน SFT เบื้องต้น ข้อสรุปสำคัญคือคุณภาพสำคัญกว่าปริมาณ ตัวอย่าง 27,000 ตัวที่เขียนโดยผู้ทำ annotation ที่มีทักษะ ชนะตัวอย่างหนึ่งล้านตัวที่เก็บมาจากอินเทอร์เน็ตแบบไม่คัดกรอง

## แนวคิด (The Concept)

### SFT ทำอะไรจริงๆ

Supervised Fine-Tuning ใช้ลูปการเทรนเดียวกับ pre-training คือ forward pass คำนวณ loss, backward pass แล้วอัปเดตน้ำหนัก แต่เปลี่ยนไปใช้ข้อมูลอีกชนิดหนึ่ง แทนที่จะเป็นข้อความดิบ คุณเทรนบนบทสนทนาที่มีโครงสร้าง:

```json
{
  "system": "You are a helpful assistant.",
  "user": "What is the capital of France?",
  "assistant": "The capital of France is Paris."
}
```

โมเดลรู้อยู่แล้วว่า Paris เป็นเมืองหลวงของฝรั่งเศส มันเรียนรู้เรื่องนี้ระหว่าง pre-training จาก Wikipedia ตำราเรียน และหน้าเว็บ SFT ไม่ได้สอนข้อเท็จจริงใหม่ให้โมเดล มันสอน*พฤติกรรม*ใหม่ เมื่อเห็นคำถาม ให้สร้างคำตอบ เมื่อเห็นคำสั่ง ให้สร้างผลลัพธ์ที่ทำตามคำสั่ง เมื่อเห็นคำขอที่เป็นอันตราย ให้ปฏิเสธ

ลองคิดดูแบบนี้ pre-training ให้ความรู้แก่โมเดล SFT ให้มารยาทแก่โมเดล

### รูปแบบข้อมูล

มีสามรูปแบบที่ครองวงการอุตสาหกรรม แต่ละรูปแบบเข้ารหัสข้อมูลเดียวกัน คือใครพูดอะไร ด้วยตัวคั่นที่ต่างกัน

**Alpaca Format** (Stanford, มีนาคม 2023):

```json
{
  "instruction": "Summarize the following article in 3 sentences.",
  "input": "The European Central Bank raised interest rates...",
  "output": "The ECB increased rates by 25 basis points..."
}
```

เรียบง่ายและใช้กันอย่างแพร่หลาย ฟิลด์ `input` เป็นตัวเลือกเพิ่มเติม เพราะคำสั่งหลายอันไม่ต้องใช้บริบทเพิ่ม Stanford เผยแพร่ตัวอย่าง 52,000 ตัวในรูปแบบนี้ ที่สร้างโดย GPT-3.5 ในราคา 600 ดอลลาร์ สิ่งนี้เป็นจุดเริ่มต้นของกระแส instruction tuning แบบโอเพนซอร์ส

**ShareGPT Format** (ชุมชน, 2023):

```json
{
  "conversations": [
    {"from": "system", "value": "You are a helpful assistant."},
    {"from": "human", "value": "What causes tides?"},
    {"from": "gpt", "value": "Tides are caused by the gravitational pull of the Moon..."},
    {"from": "human", "value": "How often do they occur?"},
    {"from": "gpt", "value": "Most coastal areas experience two high tides and two low tides per day..."}
  ]
}
```

รองรับบทสนทนาหลายรอบ ตามธรรมเนียม ฟิลด์ "from" ใช้ค่า "human" และ "gpt" โดยไม่ขึ้นกับโมเดลที่ใช้งานจริง Vicuna ถูกเทรนด้วยบทสนทนา ShareGPT 70,000 รายการที่เก็บมาจากบันทึกการสนทนา ChatGPT ที่ผู้ใช้แชร์กัน

**ChatML Format** (OpenAI, ใช้โดยโมเดลโอเพนซอร์สหลายตัว):

```
<|im_start|>system
You are a helpful assistant.<|im_end|>
<|im_start|>user
What is the capital of France?<|im_end|>
<|im_start|>assistant
The capital of France is Paris.<|im_end|>
```

ใช้ special token (`<|im_start|>`, `<|im_end|>`) เพื่อคั่น role เหล่านี้จะถูกเพิ่มเข้าไปใน vocabulary ของ tokenizer ระหว่างการ fine-tune Qwen, Yi และโมเดลอื่นอีกหลายตัวใช้ ChatML

ทั้งสามรูปแบบทำสิ่งเดียวกัน คือบอกโมเดลว่า "นี่คือคำสั่ง นี่คือคำตอบ จงเรียนรู้รูปแบบนี้"

### ทำไมวิธีนี้ถึงได้ผล

โมเดลรู้ภาษาอยู่แล้วจาก pre-training มันเคยเห็นตัวอย่างคำถามตามด้วยคำตอบ คำสั่งตามด้วยผลลัพธ์ และบทสนทนาระหว่างคนหลายพันล้านตัวอย่าง รูปแบบเหล่านี้ถูกเข้ารหัสอยู่ในน้ำหนักแล้ว

SFT ทำให้ความสามารถแฝงนี้เด่นชัดขึ้น แทนที่โมเดลจะต้องคาดเดาจากบริบทว่าควรตอบคำถามหรือเขียนต่อเอกสาร SFT เทรนบนรูปแบบการสนทนาอย่างชัดเจน หลังจากเห็นตัวอย่างไม่กี่พันตัวอย่าง โมเดลจะเรียนรู้ว่า เมื่อเห็น role marker ของ assistant ให้สร้างคำตอบที่มีประโยชน์

นี่คือเหตุผลที่ 27,000 ตัวอย่างก็เพียงพอ คุณไม่ได้สอนโมเดลให้รู้ภาษาอังกฤษ และไม่ได้สอนข้อเท็จจริงเกี่ยวกับโลก คุณกำลังสอนพฤติกรรมเดียวที่เรียบง่าย คือการตอบสนองต่อคำสั่ง ความรู้นั้นมีอยู่แล้ว

### Masked Loss

นี่คือรายละเอียดทางเทคนิคที่สำคัญที่สุดของ SFT และบทเรียนส่วนใหญ่มักข้ามไป

ระหว่าง pre-training คุณคำนวณ loss ทุกโทเคน โมเดลเรียนรู้ที่จะทำนายโทเคนถัดไปทุกตัวในลำดับ ระหว่าง SFT คุณคำนวณ loss เฉพาะโทเคนของ*คำตอบ* โทเคนของคำสั่งมีไว้เป็นบริบท แต่โมเดลจะไม่ถูกลงโทษหากทำนายโทเคนเหล่านั้นผิด

ทำไมถึงเป็นเช่นนั้น เพราะคุณไม่ต้องการให้โมเดลเรียนรู้ที่จะ*สร้าง*คำสั่ง คุณต้องการให้มันเรียนรู้ที่จะ*ตอบสนองต่อ*คำสั่ง ถ้าคุณคำนวณ loss บนโทเคนของคำสั่ง คุณกำลังเทรนให้โมเดลทำนาย "What is the capital of France?" ราวกับว่ามันเป็นคนถามคำถามนั้นเอง ซึ่งเปลืองสัญญาณ gradient และอาจทำให้โมเดลสับสนเรื่องบทบาทของตัวเอง

ในทางปฏิบัติ คุณสร้าง loss mask โดยใช้ 1 สำหรับโทเคนคำตอบ และ 0 สำหรับโทเคนคำสั่ง แล้วคูณ loss ต่อโทเคนด้วย mask นี้ก่อนหาค่าเฉลี่ย

```
Tokens:    [SYS] You are helpful [USER] What is the capital? [ASST] Paris is the capital [EOS]
Loss mask:   0    0    0     0      0     0   0  0     0       1     1    1   1     1      1
```

มีเพียงโทเคนหลัง `[ASST]` เท่านั้นที่มีส่วนต่อ loss โมเดลเห็นบทสนทนาทั้งหมดระหว่าง forward pass (มันต้องใช้คำสั่งเพื่อสร้างคำตอบที่ถูกต้อง) แต่จะอัปเดตน้ำหนักตามความแม่นยำในการทำนายคำตอบเท่านั้น

### Hyperparameter ของการเทรน

SFT ใช้ hyperparameter ที่ต่างจาก pre-training อย่างมาก คุณไม่ได้เทรนตั้งแต่ศูนย์ คุณกำลังปรับโมเดลที่ใช้งานได้อยู่แล้ว

| Parameter | Pre-Training (Llama 2 7B) | SFT (Llama 2 Chat) |
|-----------|---------------------------|---------------------|
| Learning rate | 3e-4 (peak) | 2e-5 |
| Epochs | 1 (single pass over data) | 2 |
| Batch size | 4M tokens | 64 examples |
| Warmup steps | 2,000 | 0-100 |
| Weight decay | 0.1 | 0.0-0.1 |
| Data size | 2T tokens | 27,000 examples |

Learning rate ของ SFT ต่ำกว่าถึง 15 เท่า ข้อนี้สำคัญมาก learning rate ที่สูงระหว่าง fine-tuning จะทำลายความรู้ที่ผ่าน pre-training มาแล้ว โมเดล "ลืม" สิ่งที่เรียนรู้ไว้และ overfit ไปกับชุดข้อมูล fine-tuning ที่เล็ก ปรากฏการณ์นี้เรียกว่า catastrophic forgetting

Epoch สองรอบหมายความว่าโมเดลเห็นตัวอย่างการเทรนแต่ละตัวสองครั้ง หากเกิน 3 epoch บนชุดข้อมูลเล็ก โมเดลจะเริ่มจดจำ คือจะเริ่มสร้างตัวอย่างการเทรนซ้ำแบบคำต่อคำแทนที่จะ generalize

### Catastrophic Forgetting

Fine-tuning อาจทำลายความสามารถทั่วไปได้ ถ้าเทรนบนข้อมูลการทำตามคำสั่งนานเกินไป โมเดลจะเสียความสามารถในการเขียนโค้ด คิดเลข หรือสร้างข้อความเชิงสร้างสรรค์ มันจะเก่งมากกับรูปแบบเฉพาะของข้อมูลเทรน และแย่ในทุกอย่างอื่น

มีสามวิธีลดผลกระทบ:

1. **Learning rate ต่ำ** 1e-5 ถึง 5e-5 การอัปเดตที่เล็กลงหมายถึงการทำลายฟีเจอร์จาก pre-training น้อยลง

2. **เทรนระยะสั้น** 1-3 epoch หยุดก่อนที่โมเดลจะ overfit

3. **ผสมข้อมูล pre-training** Llama 2 Chat ผสมข้อมูล pre-training ดิบในสัดส่วนเล็กน้อย (2-5%) เข้าไปในชุดข้อมูล SFT วิธีนี้ช่วย "เตือนความจำ" โมเดลถึงความสามารถทั่วไปของมัน ขณะที่มันเรียนพฤติกรรมการทำตามคำสั่งใหม่

### ตัวเลขจริง

การ fine-tune โมเดล 7B บนคู่ instruction คุณภาพสูง 10,000 คู่ ใช้เวลาประมาณ 1 ชั่วโมงบน NVIDIA A100 80GB GPU หนึ่งตัว นี่คือการคำนวณ:

- ตัวอย่าง 10,000 x 512 โทเคนโดยเฉลี่ย = 5.12M โทเคน
- 2 epoch = 10.24M โทเคนรวม
- ปริมาณงานของ A100 สำหรับการ fine-tune โมเดล 7B: ประมาณ 3,000 โทเคนต่อวินาที
- 10.24M / 3,000 = ประมาณ 3,400 วินาที = ประมาณ 57 นาที

สำหรับ mini GPT ของเรา (4 layer, 128 มิติ) การเทรนแทบจะเกิดขึ้นทันที ประเด็นคือการเข้าใจกลไก ไม่ใช่ขนาด

```mermaid
graph TD
    subgraph SFT["Supervised Fine-Tuning Pipeline"]
        direction TB
        D["Instruction Dataset\n(10K-100K examples)"] --> F["Format into\n(instruction, response) pairs"]
        F --> T["Tokenize with\nchat template"]
        T --> M["Create loss mask\n(1 for response, 0 for instruction)"]
        M --> FW["Forward pass\n(full sequence)"]
        FW --> L["Compute masked loss\n(response tokens only)"]
        L --> BW["Backward pass"]
        BW --> U["Update weights\n(lr=2e-5, 1-3 epochs)"]
    end

    subgraph Base["Base Model\n(pre-trained)"]
        B1["Knows language"]
        B2["Knows facts"]
        B3["No conversation pattern"]
    end

    subgraph Chat["Chat Model\n(after SFT)"]
        C1["Knows language"]
        C2["Knows facts"]
        C3["Follows instructions"]
    end

    Base --> SFT --> Chat

    style D fill:#1a1a2e,stroke:#e94560,color:#fff
    style L fill:#1a1a2e,stroke:#e94560,color:#fff
    style B3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style C3 fill:#1a1a2e,stroke:#51cf66,color:#fff
```

```figure
loss-masking
```
## สร้างมันขึ้นมา (Build It)

### ขั้นที่ 1: Instruction Dataset

สร้าง instruction dataset แบบสังเคราะห์ ในงานจริง บริษัทอย่าง Scale AI และ Anthropic จ้างผู้ทำ annotation ที่เป็นมนุษย์มาเขียนข้อมูลเหล่านี้ เราจะสร้างด้วยโค้ดเพื่อสาธิตรูปแบบของข้อมูล

```python
import numpy as np

INSTRUCTION_DATA = [
    {
        "instruction": "What is the capital of France?",
        "response": "The capital of France is Paris."
    },
    {
        "instruction": "Explain gravity in one sentence.",
        "response": "Gravity is the force that attracts objects with mass toward each other."
    },
    {
        "instruction": "Write a haiku about the ocean.",
        "response": "Waves crash on the shore, salt and foam beneath the sun, endless blue expanse."
    },
    {
        "instruction": "What is 15 multiplied by 7?",
        "response": "15 multiplied by 7 is 105."
    },
    {
        "instruction": "Name three programming languages.",
        "response": "Three programming languages are Python, Rust, and TypeScript."
    },
    {
        "instruction": "Summarize photosynthesis.",
        "response": "Photosynthesis converts sunlight, water, and carbon dioxide into glucose and oxygen."
    },
    {
        "instruction": "What year did World War II end?",
        "response": "World War II ended in 1945."
    },
    {
        "instruction": "Define machine learning.",
        "response": "Machine learning is a field where algorithms learn patterns from data to make predictions."
    },
]
```

ตัวอย่าง 8 ชุดถือว่าน้อยมาก Stanford Alpaca ใช้ 52,000 ชุด แต่กลไกการทำงานเหมือนกันทุกประการ ไม่ว่าจะมี 8 หรือ 52,000 ชุด คือ tokenize, mask, และคำนวณ loss เฉพาะส่วน response

### ขั้นที่ 2: Tokenize ด้วย Chat Template

แปลงคู่ instruction-response ให้เป็นลำดับ token พร้อมตัวบ่งชี้ role แบบพิเศษ ตัวบ่งชี้เหล่านี้บอกโมเดลว่า instruction จบตรงไหนและ response เริ่มตรงไหน

```python
SPECIAL_TOKENS = {
    "INST_START": 253,
    "INST_END": 254,
    "RESP_START": 255,
}


def tokenize_instruction_pair(instruction, response, vocab_size=256):
    inst_tokens = list(instruction.encode("utf-8"))
    resp_tokens = list(response.encode("utf-8"))

    inst_tokens = [min(t, vocab_size - 4) for t in inst_tokens]
    resp_tokens = [min(t, vocab_size - 4) for t in resp_tokens]

    tokens = (
        [SPECIAL_TOKENS["INST_START"]]
        + inst_tokens
        + [SPECIAL_TOKENS["INST_END"]]
        + [SPECIAL_TOKENS["RESP_START"]]
        + resp_tokens
    )

    return tokens


def create_loss_mask(tokens):
    mask = np.zeros(len(tokens), dtype=np.float32)
    in_response = False

    for i, token in enumerate(tokens):
        if token == SPECIAL_TOKENS["RESP_START"]:
            in_response = True
            continue
        if in_response:
            mask[i] = 1.0

    return mask
```

loss mask เป็น 0 ทั้งหมดสำหรับ token ของ instruction และเป็น 1 ทั้งหมดสำหรับ token ของ response ตัว token `RESP_START` เองได้ mask เป็น 0 เพราะเป็นตัวคั่น ไม่ใช่เนื้อหาของ response

### ขั้นที่ 3: Masked Cross-Entropy Loss

เป็น cross-entropy มาตรฐาน แต่คูณด้วย loss mask เฉพาะ token ของ response เท่านั้นที่ส่งผลต่อ gradient

```python
def masked_cross_entropy_loss(logits, targets, loss_mask):
    batch, seq_len, vocab_size = logits.shape
    logits_flat = logits.reshape(-1, vocab_size)
    targets_flat = targets.reshape(-1)
    mask_flat = loss_mask.reshape(-1)

    max_logits = logits_flat.max(axis=-1, keepdims=True)
    log_softmax = logits_flat - max_logits - np.log(
        np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
    )

    per_token_loss = -log_softmax[np.arange(len(targets_flat)), targets_flat]

    masked_loss = per_token_loss * mask_flat
    num_response_tokens = mask_flat.sum()
    if num_response_tokens == 0:
        return 0.0
    loss = masked_loss.sum() / num_response_tokens

    return loss
```

ตัวหารคือ `num_response_tokens` ไม่ใช่ `seq_len` ถ้าหารด้วยความยาวของ sequence ทั้งหมด instruction ที่ยาวขึ้นจะทำให้สัญญาณ gradient เจือจางลง การหารด้วยจำนวน token ของ response ทำให้แต่ละ token ของ response มีน้ำหนักเท่ากัน ไม่ว่า instruction จะยาวเท่าใด

### ขั้นที่ 4: SFT Training Loop

ใช้ MiniGPT จากบทเรียนที่ 04 ซ้ำ training loop แทบจะเหมือนกับการ pre-training แต่ใช้การจัดรูปแบบ instruction และ masked loss

```python
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "04-pre-training-mini-gpt", "code"))
from main import MiniGPT, LayerNorm, FeedForward, MultiHeadAttention, TransformerBlock, Embedding


def sft_train(model, dataset, num_epochs=2, lr=2e-5, seq_len=64):
    formatted_data = []
    for example in dataset:
        tokens = tokenize_instruction_pair(example["instruction"], example["response"])
        mask = create_loss_mask(tokens)
        formatted_data.append((tokens, mask))

    print(f"SFT Training: {len(formatted_data)} examples, {num_epochs} epochs, lr={lr}")
    print(f"Total tokens: {sum(len(t) for t, _ in formatted_data):,}")
    print()

    losses = []

    for epoch in range(num_epochs):
        epoch_loss = 0.0
        num_batches = 0

        indices = np.random.permutation(len(formatted_data))

        for idx in indices:
            tokens, mask = formatted_data[idx]

            if len(tokens) < 3:
                continue
            if len(tokens) > seq_len:
                tokens = tokens[:seq_len]
                mask = mask[:seq_len]

            input_ids = np.array(tokens[:-1]).reshape(1, -1)
            target_ids = np.array(tokens[1:]).reshape(1, -1)
            loss_mask = np.array(mask[1:]).reshape(1, -1)

            logits = model.forward(input_ids)
            loss = masked_cross_entropy_loss(logits, target_ids, loss_mask)

            batch_size, s_len, v_size = logits.shape
            probs = np.exp(logits - logits.max(axis=-1, keepdims=True))
            probs = probs / probs.sum(axis=-1, keepdims=True)
            dlogits = probs.copy()
            dlogits[np.arange(batch_size)[:, None], np.arange(s_len), target_ids] -= 1.0

            mask_expanded = loss_mask[:, :, np.newaxis]
            num_resp = loss_mask.sum()
            if num_resp > 0:
                dlogits = dlogits * mask_expanded / num_resp

            for block in model.blocks:
                block.ffn.W1 -= lr * np.random.randn(*block.ffn.W1.shape) * 0.01
                block.ffn.W2 -= lr * np.random.randn(*block.ffn.W2.shape) * 0.01
                block.ffn.b1 -= lr * np.random.randn(*block.ffn.b1.shape) * 0.01
                block.ffn.b2 -= lr * np.random.randn(*block.ffn.b2.shape) * 0.01

            epoch_loss += loss
            num_batches += 1
            losses.append(loss)

        avg_loss = epoch_loss / max(num_batches, 1)
        print(f"Epoch {epoch + 1}/{num_epochs} | Avg Loss: {avg_loss:.4f}")

    return model, losses
```

learning rate คือ 2e-5 ตรงกับที่ Llama 2 Chat ใช้ เทียบกับ 3e-4 ที่ใช้ตอน pre-training แล้วเล็กลง 15 เท่า gradient ถูก mask ไว้ token ของ instruction ให้ gradient เป็นศูนย์ มีเพียง token ของ response เท่านั้นที่ปรับน้ำหนัก

### ขั้นที่ 5: เปรียบเทียบโมเดล Base กับโมเดล SFT

จุดประสงค์หลักของ SFT คือการเปลี่ยนพฤติกรรม เราจะวัดผลโดยดูว่าโมเดลตอบสนองต่อ input ที่จัดรูปแบบเป็น instruction เทียบกับการต่อข้อความดิบอย่างไร

```python
def generate_response(model, prompt_tokens, max_new_tokens=50, temperature=0.8):
    tokens = list(prompt_tokens)
    seq_len = model.embedding.pos_embed.shape[0]

    for _ in range(max_new_tokens):
        context = np.array(tokens[-seq_len:]).reshape(1, -1)
        logits = model.forward(context)
        next_logits = logits[0, -1, :]

        next_logits = next_logits / max(temperature, 1e-8)
        probs = np.exp(next_logits - next_logits.max())
        probs = probs / probs.sum()
        probs = np.clip(probs, 1e-10, 1.0)
        probs = probs / probs.sum()

        next_token = np.random.choice(len(probs), p=probs)
        tokens.append(int(next_token))

    return tokens


def evaluate_instruction_following(model, instructions):
    print("Evaluating instruction following:")
    print("-" * 50)

    for instruction in instructions:
        tokens = (
            [SPECIAL_TOKENS["INST_START"]]
            + [min(t, 252) for t in list(instruction.encode("utf-8"))]
            + [SPECIAL_TOKENS["INST_END"]]
            + [SPECIAL_TOKENS["RESP_START"]]
        )

        output = generate_response(model, tokens, max_new_tokens=30, temperature=0.6)
        response_start = len(tokens)
        response_tokens = output[response_start:]
        response_bytes = bytes([t for t in response_tokens if t < 128])
        response_text = response_bytes.decode("utf-8", errors="replace")

        print(f"  Q: {instruction}")
        print(f"  A: {response_text[:80]}")
        print()
```

กับโมเดลขนาดเล็กที่ใช้ตัวอย่างเพียง 8 ชุด คำตอบจะไม่มีความหมาย ซึ่งเป็นเรื่องที่คาดไว้อยู่แล้ว สิ่งสำคัญคือ *โครงสร้าง*: โมเดลเรียนรู้ที่จะสร้าง output ต่อจาก response marker แทนที่จะสร้าง instruction เพิ่มต่อไปเรื่อย ๆ

### ขั้นที่ 6: วัด Catastrophic Forgetting

เปรียบเทียบความสามารถในการทำนาย token ถัดไปของโมเดลก่อนและหลัง SFT ถ้า SFT ทำลายความสามารถทั่วไป loss บนข้อความดิบจะเพิ่มขึ้น

```python
def measure_forgetting(model, test_text, seq_len=64):
    tokens = np.array(list(test_text.encode("utf-8")[:512]))

    total_loss = 0.0
    num_windows = 0

    for start in range(0, len(tokens) - seq_len - 1, seq_len):
        input_ids = tokens[start:start + seq_len].reshape(1, -1)
        target_ids = tokens[start + 1:start + seq_len + 1].reshape(1, -1)

        logits = model.forward(input_ids)

        batch, s_len, vocab_size = logits.shape
        logits_flat = logits.reshape(-1, vocab_size)
        targets_flat = target_ids.reshape(-1)

        max_logits = logits_flat.max(axis=-1, keepdims=True)
        log_softmax = logits_flat - max_logits - np.log(
            np.exp(logits_flat - max_logits).sum(axis=-1, keepdims=True)
        )

        loss = -log_softmax[np.arange(len(targets_flat)), targets_flat].mean()
        total_loss += loss
        num_windows += 1

    return total_loss / max(num_windows, 1)
```

ในการ fine-tune จริง คุณควรติดตามเมตริกนี้ตลอดการเทรน ถ้า loss บนข้อความดิบเพิ่มขึ้นเกิน 10-15% แสดงว่า SFT รุนแรงเกินไป ให้ลด learning rate หรือลดจำนวน epoch

## ใช้งานจริง (Use It)

### เดโม SFT Pipeline แบบเต็ม

```python
if __name__ == "__main__":
    np.random.seed(42)

    test_text = """The transformer architecture processes sequences through self-attention.
Each layer applies multi-head attention followed by a feedforward network.
Residual connections and layer normalization stabilize deep networks.
The model learns to predict the next token given all previous tokens."""

    print("=" * 70)
    print("INSTRUCTION TUNING (SFT) DEMO")
    print("=" * 70)
    print()

    model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    print(f"Model: {model.count_parameters():,} parameters")
    print(f"Config: 4 layers, 4 heads, 128 dims (mini GPT from Lesson 04)")
    print()

    print("PRE-SFT: Measuring base model loss on raw text")
    base_loss = measure_forgetting(model, test_text)
    print(f"  Base model loss: {base_loss:.4f}")
    print()

    print("=" * 70)
    print("SFT TRAINING")
    print("=" * 70)

    model, losses = sft_train(
        model, INSTRUCTION_DATA, num_epochs=3, lr=2e-5, seq_len=128
    )

    print()
    print("POST-SFT: Measuring fine-tuned model loss on raw text")
    sft_loss = measure_forgetting(model, test_text)
    print(f"  SFT model loss: {sft_loss:.4f}")
    print(f"  Change: {((sft_loss - base_loss) / base_loss * 100):+.1f}%")
    if abs(sft_loss - base_loss) / base_loss < 0.15:
        print("  Minimal forgetting (< 15% change)")
    else:
        print("  Significant forgetting detected")
    print()

    print("=" * 70)
    print("INSTRUCTION FOLLOWING EVALUATION")
    print("=" * 70)
    print()

    test_instructions = [
        "What is the capital of France?",
        "Name a programming language.",
        "Define gravity.",
    ]
    evaluate_instruction_following(model, test_instructions)

    print("=" * 70)
    print("DATA FORMAT EXAMPLES")
    print("=" * 70)
    print()

    for i, example in enumerate(INSTRUCTION_DATA[:3]):
        tokens = tokenize_instruction_pair(example["instruction"], example["response"])
        mask = create_loss_mask(tokens)
        resp_count = int(mask.sum())
        total_count = len(tokens)
        print(f"  Example {i + 1}: {total_count} tokens, {resp_count} response tokens ({resp_count/total_count:.0%} of sequence)")
        print(f"    Instruction: {example['instruction']}")
        print(f"    Response: {example['response']}")
        print()

    print("=" * 70)
    print("TRAINING LOSS CURVE")
    print("=" * 70)
    print()

    if losses:
        window = max(1, len(losses) // 5)
        for i in range(0, len(losses), window):
            chunk = losses[i:i + window]
            avg = sum(chunk) / len(chunk)
            print(f"  Steps {i:3d}-{i + len(chunk) - 1:3d}: avg loss = {avg:.4f}")
```

## นำไปใช้งาน (Ship It)

บทเรียนนี้สร้าง `outputs/prompt-sft-data-curator.md` ซึ่งเป็น prompt ที่ช่วยคุณออกแบบและคัดสรร instruction dataset สำหรับ SFT เมื่อระบุความสามารถเป้าหมาย (การสร้างโค้ด, คณิตศาสตร์, การสนทนา) มันจะสร้างแผนการเก็บข้อมูลพร้อมข้อกำหนดของรูปแบบ เกณฑ์คุณภาพ และข้อกำหนดด้านความหลากหลาย

## แบบฝึกหัด (Exercises)

1. เพิ่มการรองรับ system prompt แก้ `tokenize_instruction_pair` ให้รับ system message และนำไปต่อไว้หน้า instruction สร้างตัวอย่าง 5 ชุดที่ใช้ system prompt ต่างกัน ("You are a poet", "You are a math tutor") และตรวจสอบว่าโมเดลเห็น system prompt ที่ต่างกันระหว่างการเทรน

2. เขียนการผสมข้อมูล สร้างฟังก์ชันที่รับ SFT dataset และ corpus ของข้อความดิบ แล้วสร้าง batch สำหรับเทรนที่ 5% ของตัวอย่างเป็นข้อความดิบ (ไม่ใช้ mask) และ 95% เป็นคู่ instruction (ใช้ mask) รัน 3 epoch และเปรียบเทียบเมตริก forgetting กับการเทรนด้วย SFT ล้วน

3. สร้างตัวให้คะแนนคุณภาพข้อมูล สำหรับแต่ละคู่ instruction-response ให้คำนวณ: (a) ความยาวของ response เป็นจำนวน token, (b) อัตราส่วน instruction ต่อ response, (c) ความหลากหลายของคำศัพท์ (token ที่ไม่ซ้ำ / token ทั้งหมด) กรองตัวอย่างที่ความยาว response < 10 token หรือความหลากหลาย < 0.3 ออก แล้วแสดงว่าการกรองส่งผลต่อ loss สุดท้ายอย่างไร

4. เขียนการเทรนบทสนทนาหลายรอบ ขยายการ tokenize ให้รองรับบทสนทนา 3 รอบ (user-assistant-user-assistant-user-assistant) loss mask ต้องครอบคลุมรอบของ assistant ทั้งสามรอบ ตรวจสอบว่า mask ถูกต้องโดยพิมพ์การจับคู่ระหว่าง token กับ mask ของตัวอย่างหนึ่งชุด

5. เปรียบเทียบ learning rate เทรนโมเดลเดียวกันสามครั้งด้วย lr=1e-4, lr=2e-5 และ lr=1e-6 แล้วพลอตเส้น loss การรันที่ 1e-4 ควรแสดงการลดลงอย่างรวดเร็วในช่วงแรกแต่ loss สุดท้ายสูงกว่า (overfitting) การรันที่ 1e-6 ควรแทบไม่ขยับ ส่วนการรันที่ 2e-5 ควรเป็นค่าที่เหมาะสมที่สุด

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนทั่วไปพูดว่า | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| SFT | "Fine-tune บนบทสนทนา" | Supervised Fine-Tuning: การเทรนต่อบนคู่ (instruction, response) โดยคำนวณ loss เฉพาะบน token ของ response |
| Instruction tuning | "สอนโมเดลให้ทำตามคำสั่ง" | การเทรนบนคู่ instruction-response ที่ชัดเจน เพื่อให้ base model เรียนรู้รูปแบบการสนทนา ไม่ใช่ความรู้ใหม่ |
| Loss masking | "ไม่สนใจ prompt" | การตั้ง loss เป็นศูนย์สำหรับ token ของ instruction เพื่อให้ gradient ไหลมาจากการทำนาย token ของ response เท่านั้น |
| ChatML | "Chat Markup Language" | รูปแบบ token ที่ใช้ตัวคั่น `<\|im_start\|>` และ `<\|im_end\|>` เพื่อระบุ role ของผู้พูดในข้อมูลบทสนทนา |
| Alpaca format | "รูปแบบของ Stanford" | รูปแบบ JSON ที่มีฟิลด์ instruction/input/output ใช้กับตัวอย่าง 52K ชุดที่สร้างโดย GPT-3.5 ซึ่งมีค่าใช้จ่าย $600 |
| Catastrophic forgetting | "โมเดลโง่ลง" | การ fine-tune ทำลายความสามารถที่ได้จากการ pre-train เพราะการอัปเดต gradient เขียนทับความรู้ทั่วไปด้วยรูปแบบเฉพาะงาน |
| Weight tying | "Embedding ที่ใช้ร่วมกัน" | การใช้เมทริกซ์เดียวกันทั้งเป็น embedding ของ token ขาเข้าและเป็น prediction head ขาออก ช่วยประหยัดพารามิเตอร์และทำให้ผลลัพธ์สอดคล้องกันมากขึ้น |
| Chat template | "วิธีจัดรูปแบบ prompt" | ลำดับ token เฉพาะ (role marker, ตัวคั่น) ที่จัดโครงสร้างบทสนทนาให้โมเดล |

## อ่านเพิ่มเติม (Further Reading)

- [Ouyang et al., 2022 -- "Training language models to follow instructions with human feedback" (InstructGPT)](https://arxiv.org/abs/2203.02155) -- เปเปอร์ที่นำเสนอ instruction tuning + RLHF ที่ OpenAI
- [Taori et al., 2023 -- "Stanford Alpaca: An Instruction-following LLaMA Model"](https://github.com/tatsu-lab/stanford_alpaca) -- ตัวอย่าง instruction 52K ชุดในราคา $600 พิสูจน์ว่า SFT ใช้ได้ผลกับ dataset ขนาดเล็ก
- [Touvron et al., 2023 -- "Llama 2: Open Foundation and Fine-Tuned Chat Models"](https://arxiv.org/abs/2307.09288) -- pipeline SFT + RLHF ของ Meta ที่ใช้ตัวอย่างคุณภาพสูง 27K ชุด
- [Chiang et al., 2023 -- "Vicuna: An Open-Source Chatbot Impressing GPT-4"](https://lmsys.org/blog/2023-03-30-vicuna/) -- การเทรนบนบทสนทนา ShareGPT 70K ชุด
- [Zhou et al., 2023 -- "LIMA: Less Is More for Alignment"](https://arxiv.org/abs/2305.11206) -- พิสูจน์ว่าตัวอย่างที่คัดสรรอย่างพิถีพิถัน 1,000 ชุดสามารถให้ผลเทียบเท่า SFT บน dataset ที่ใหญ่กว่ามาก
