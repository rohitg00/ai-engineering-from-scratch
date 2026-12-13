# RLHF: Reward Model + PPO

> SFT สอนให้โมเดลทำตามคำสั่ง แต่ไม่ได้สอนให้โมเดลรู้ว่าคำตอบไหนดีกว่า คำตอบสองแบบที่ถูกไวยากรณ์และถูกต้องตามข้อเท็จจริงอาจให้ความช่วยเหลือต่างกันมาก RLHF คือวิธีที่ฝังการตัดสินใจของมนุษย์ลงในพฤติกรรมของโมเดล นี่คือสิ่งที่ทำให้ Claude มีประโยชน์และทำให้ GPT สุภาพ

**Type:** Build
**Languages:** Python (with numpy)
**Prerequisites:** Phase 10, Lesson 06 (Instruction Tuning / SFT)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน reward model ที่ให้คะแนนคุณภาพของคำตอบจากคู่ข้อมูลความชอบของมนุษย์ (chosen เทียบกับ rejected)
- เขียน PPO training loop ที่ปรับ policy ของภาษาโมเดลให้เหมาะกับ reward model โดยมี KL penalty กำกับ
- อธิบายว่าทำไม RLHF ต้องใช้สามโมเดล (SFT, reward, policy) และข้อจำกัด KL ป้องกัน reward hacking ได้อย่างไร
- ประเมินผลของ RLHF โดยเปรียบเทียบคุณภาพคำตอบก่อนและหลังการ preference optimization

## ปัญหา (The Problem)

ลองถามโมเดลว่า "Explain quantum computing" แล้วมันอาจให้คำตอบแบบนี้:

**Response A:** "Quantum computing uses qubits that can exist in superposition, meaning they can be 0, 1, or both simultaneously. This allows quantum computers to process certain calculations exponentially faster than classical computers. Key algorithms include Shor's algorithm for factoring large numbers and Grover's algorithm for searching unsorted databases."

**Response B:** "Quantum computing is a type of computing that uses quantum mechanical phenomena. It was first proposed in the 1980s. Richard Feynman suggested that quantum systems could be simulated by quantum computers. The field has grown significantly since then. Many companies are now working on quantum computers. IBM, Google, and others have made progress. Quantum supremacy was claimed by Google in 2019."

คำตอบทั้งสองถูกต้องตามข้อเท็จจริง ไวยากรณ์ก็ถูก และทำตามคำสั่งได้ทั้งคู่ แต่ Response A ดีกว่าอย่างชัดเจน มันกระชับกว่า ให้ข้อมูลมากกว่า และจัดโครงสร้างได้ดีกว่า มนุษย์จะเลือก A ทุกครั้ง

SFT ไม่สามารถจับความแตกต่างนี้ได้ มันเทรนโมเดลด้วยคำตอบที่ "ถูกต้อง" แต่ไม่มีกลไกที่จะบอกว่า "คำตอบนี้ดีกว่าคำตอบนั้น" มันถือว่าตัวอย่างการเทรนทุกตัวดีเท่ากัน ถ้า A และ B ทั้งคู่อยู่ใน SFT dataset โมเดลก็จะเรียนรู้จากทั้งสองอย่างเท่ากัน

RLHF แก้ปัญหานี้ มันเทรน reward model เพื่อทำนายว่ามนุษย์จะชอบคำตอบไหน แล้วใช้สัญญาณ reward นั้นผลักดันภาษาโมเดลให้ได้ output ที่มีคุณภาพสูงขึ้น InstructGPT (ต้นแบบของ ChatGPT) ใช้ RLHF เพื่อปรับปรุง GPT-3 ให้มีประโยชน์ ซื่อสัตย์ และไม่สร้างความเสียหายได้อย่างมาก ผู้ประเมินภายในของ OpenAI ชอบ output ของ InstructGPT มากกว่า output ของ GPT-3 ถึง 85% ของเวลา ทั้งที่ InstructGPT มีขนาดเล็กกว่า 135 เท่า (1.3B เทียบกับ 175B parameters)
## แนวคิด (The Concept)

### สามขั้นตอน

RLHF ไม่ใช่การเทรนเพียงครั้งเดียว แต่เป็น pipeline ที่มีสามขั้นตอนทำต่อเนื่องกัน โดยแต่ละขั้นต่อยอดจากขั้นก่อนหน้า

**ขั้นที่ 1: SFT.** เทรน base model ด้วยคู่ instruction-response (Lesson 06) ได้โมเดลที่ทำตาม instruction ได้ แต่ยังไม่รู้ว่าคำตอบไหนดีกว่ากัน

**ขั้นที่ 2: Reward Model.** เก็บข้อมูล preference จากมนุษย์ โดยแสดงคำตอบสองคำตอบสำหรับ prompt เดียวกันให้ annotator ดู แล้วถามว่า "คำตอบไหนดีกว่า?" จากนั้นเทรนโมเดลให้ทำนาย preference เหล่านี้ Reward model รับ (prompt, response) เป็น input และ output เป็นคะแนน scalar หนึ่งค่า

**ขั้นที่ 3: PPO.** ใช้ reward model สร้าง training signal ให้ language model โดย language model สร้างคำตอบ reward model ให้คะแนน แล้ว PPO อัปเดต language model ให้สร้างคำตอบที่ได้คะแนนสูงขึ้น มี KL divergence penalty คอยไม่ให้ language model เบี่ยงออกจาก SFT checkpoint มากเกินไป

```mermaid
graph TD
    subgraph Stage1["Stage 1: SFT"]
        B["Base Model"] --> S["SFT Model"]
        D["Instruction Data\n(27K examples)"] --> S
    end

    subgraph Stage2["Stage 2: Reward Model"]
        S --> |"Generate responses"| P["Preference Pairs\n(prompt, winner, loser)"]
        H["Human Annotators"] --> P
        P --> R["Reward Model\nR(prompt, response) → score"]
    end

    subgraph Stage3["Stage 3: PPO"]
        S --> |"Initialize policy"| PI["Policy Model\n(being optimized)"]
        S --> |"Freeze as reference"| REF["Reference Model\n(frozen SFT)"]
        PI --> |"Generate"| RESP["Response"]
        RESP --> R
        R --> |"Reward signal"| PPO["PPO Update"]
        REF --> |"KL penalty"| PPO
        PPO --> |"Update"| PI
    end

    style S fill:#1a1a2e,stroke:#51cf66,color:#fff
    style R fill:#1a1a2e,stroke:#e94560,color:#fff
    style PI fill:#1a1a2e,stroke:#0f3460,color:#fff
    style REF fill:#1a1a2e,stroke:#0f3460,color:#fff
    style PPO fill:#1a1a2e,stroke:#e94560,color:#fff
```

### Reward Model

Reward model คือ language model ที่นำมาใช้ใหม่เป็นตัวให้คะแนน โดยนำ SFT model มาแทนที่ language modeling head (ซึ่ง output เป็น distribution เหนือ vocabulary) ด้วย scalar head (ซึ่ง output เป็นตัวเลขค่าเดียว) สถาปัตยกรรมเหมือนเดิมทุกชั้นจนถึงชั้นสุดท้าย

Input: prompt ที่ต่อกับ response Output: คะแนน reward แบบ scalar หนึ่งค่า

ข้อมูลสำหรับเทรนคือคู่ preference จากมนุษย์ สำหรับแต่ละ prompt annotator จะเห็นคำตอบสองคำตอบแล้วเลือกคำตอบที่ดีกว่า ได้เป็น training triple: (prompt, preferred_response, rejected_response)

Loss function ใช้โมเดล Bradley-Terry สำหรับ pairwise preference:

```math
\text{loss} = -\log\big(\mathop{\mathrm{sigmoid}}(\text{reward}(\text{preferred}) - \text{reward}(\text{rejected}))\big)
```

นี่คือสมการหลัก `sigmoid(reward(A) - reward(B))` ให้ความน่าจะเป็นที่ response A จะถูกเลือกมากกว่า response B loss จะดัน reward model ให้ให้คะแนนสูงกับคำตอบที่ถูกเลือก

ทำไมต้องใช้การเปรียบเทียบแบบคู่แทนคะแนนสัมบูรณ์? เพราะมนุษย์ให้คะแนนคุณภาพสัมบูรณ์ได้แย่มาก ("คำตอบนี้ได้ 7.3 หรือ 7.5 จาก 10?") แต่เปรียบเทียบเชิงสัมพัทธ์ได้ดีมาก ("A ดีกว่า B ไหม?") โมเดล Bradley-Terry แปลงการเปรียบเทียบเชิงสัมพัทธ์ให้กลายเป็นระบบให้คะแนนสัมบูรณ์ที่สม่ำเสมอ

**ตัวเลขของ InstructGPT:** OpenAI เก็บคู่การเปรียบเทียบได้ 33,000 คู่จาก contractor 40 คน แต่ละการเปรียบเทียบใช้เวลาราว 5 นาที นั่นคือแรงงานมนุษย์ 2,750 ชั่วโมงสำหรับข้อมูลเทรน reward model

### PPO: Proximal Policy Optimization

PPO คืออัลกอริทึม reinforcement learning ใน RLHF "environment" คือ reward model "agent" คือ language model และ "action" คือการสร้าง token หนึ่งตัว

Objective:

```math
\text{maximize:} \quad \mathbb{E}[R(\text{prompt}, \text{response})] - \beta \cdot \mathrm{KL}(\text{policy} \,\|\, \text{reference})
```

เทอมแรกดันให้โมเดลสร้างคำตอบที่ได้ reward สูง เทอมที่สอง (KL divergence penalty) ไม่ให้โมเดลเบี่ยงออกจาก SFT checkpoint มากเกินไป

ทำไมต้องมี KL penalty? ถ้าไม่มี โมเดลจะหาทางออกที่ผิดปกติ Reward model เทรนจาก dataset preference ของมนุษย์ที่มีจำกัด จึงมีจุดบอด Language model จะใช้ประโยชน์จากจุดบอดเหล่านั้น คือหา output ที่ได้คะแนนสูงใน reward model แต่จริง ๆ แล้วไร้สาระ ตัวอย่างคลาสสิก:

- พูดซ้ำ "I'm so helpful and harmless!" ซึ่งได้คะแนนสูงใน reward model ด้าน helpfulness/harmlessness
- สร้างคำตอบยาว ฟังดูเป็นทางการ แต่ไม่มีเนื้อหา ซึ่งเข้าเกณฑ์ "คุณภาพสูง" แบบจับรูปแบบ
- ใช้วลีเฉพาะที่บังเอิญสัมพันธ์กับ reward สูงในข้อมูลเทรน

KL penalty บอกว่า: คุณปรับปรุงได้ แต่จะกลายเป็นโมเดลอีกตัวเลยไม่ได้ ให้อยู่ใกล้เวอร์ชัน SFT ซึ่งสมเหตุสมผลอยู่แล้ว ถ้าเบี่ยงไกลเกินไป ต้นทุน KL จะมีน้ำหนักมากกว่า reward

**ตัวเลขของ InstructGPT:** การเทรน PPO ใช้ lr=1.5e-5, KL coefficient $\beta=0.02$, 256K episodes (คู่ prompt-response) และ 4 PPO epochs ต่อ batch ทั้ง RLHF pipeline ใช้เวลาหลายวันบนคลัสเตอร์ GPU

```mermaid
graph LR
    subgraph PPO["PPO Training Loop"]
        direction TB
        PROMPT["Sample prompt\nfrom dataset"] --> GEN["Policy generates\nresponse"]
        GEN --> SCORE["Reward model\nscores response"]
        GEN --> KL["Compute KL divergence\nvs reference model"]
        SCORE --> OBJ["Objective:\nreward - beta * KL"]
        KL --> OBJ
        OBJ --> UPDATE["PPO gradient update\n(clipped surrogate loss)"]
        UPDATE --> |"repeat"| PROMPT
    end

    style PROMPT fill:#1a1a2e,stroke:#0f3460,color:#fff
    style SCORE fill:#1a1a2e,stroke:#51cf66,color:#fff
    style KL fill:#1a1a2e,stroke:#e94560,color:#fff
    style OBJ fill:#1a1a2e,stroke:#e94560,color:#fff
```

### รายละเอียด Objective ของ PPO

PPO ใช้ "clipped surrogate objective" เพื่อป้องกันการอัปเดตที่ใหญ่เกินไป อัตราส่วนระหว่างความน่าจะเป็นของ policy ใหม่และ policy เก่าจะถูก clip ให้อยู่ในช่วง $[1 - \epsilon, 1 + \epsilon]$ โดยที่ $\epsilon$ มักเป็น 0.2

```math
\begin{aligned}
\text{ratio} &= \pi_{\text{new}}(\text{action} \mid \text{state}) / \pi_{\text{old}}(\text{action} \mid \text{state}) \\
\text{clipped\_ratio} &= \mathop{\mathrm{clip}}(\text{ratio}, 1 - \epsilon, 1 + \epsilon) \\
\text{loss} &= -\min(\text{ratio} \cdot \text{advantage}, \text{clipped\_ratio} \cdot \text{advantage})
\end{aligned}
```

Advantage function ประมาณว่าคำตอบปัจจุบันดีกว่าคุณภาพที่คาดหวังมากเพียงใด ใน RLHF:

```
advantage = reward(prompt, response) - baseline
```

baseline มักเป็นค่าเฉลี่ยของ reward ของคำตอบล่าสุด advantage บวกหมายความว่าคำตอบดีกว่าค่าเฉลี่ย advantage ลบหมายความว่าแย่กว่า PPO จะเพิ่มความน่าจะเป็นของคำตอบที่เหนือค่าเฉลี่ย และลดความน่าจะเป็นของคำตอบที่ต่ำกว่าค่าเฉลี่ย

Clipping ป้องกันการอัปเดตที่ทำลายล้าง ถ้าคำตอบเดียวได้ reward สูงผิดปกติ อัตราส่วนที่ไม่ได้ clip อาจมีค่ามาก ทำให้โมเดลเปลี่ยนไปหาคำตอบนั้นอย่างรุนแรง Clipping จำกัดการอัปเดตไว้ ช่วยรักษาความเสถียรของการเทรน

### Reward Hacking

ด้านมืดของ RLHF Language model กำลังปรับให้เหมาะกับ reward model ซึ่งเป็นตัวแทนที่ไม่สมบูรณ์ของ preference มนุษย์ เมื่อ language model เก่งขึ้นในการทำ reward ให้สูงสุด มันจะเริ่มใช้ประโยชน์จากจุดอ่อนของ reward model

Failure mode ที่พบบ่อย:

| ความล้มเหลว | สิ่งที่เกิดขึ้น | เหตุผล |
|---------|-------------|-----|
| การพูดเยิ่นเย้อ | โมเดลสร้างคำตอบยาวขึ้นเรื่อย ๆ | annotator มักชอบคำตอบที่ยาวและละเอียดกว่า reward model จึงให้คะแนนสูงกับความยาว |
| Sycophancy | โมเดลเห็นด้วยกับทุกสิ่งที่ผู้ใช้พูด | annotator ชอบคำตอบที่เห็นด้วยกับข้อสมมติของคำถาม |
| Hedging | โมเดลไม่ยอมตอบอย่างชัดเจน | คำตอบที่ตีกรอบ ("นี่เป็นหัวข้อซับซ้อนที่มีหลายมุมมอง...") แทบไม่ถูกมองว่าผิด |
| Format gaming | โมเดลใช้ bullet point และ header มากเกินไป | คำตอบที่จัดรูปแบบดูขัดเกลาในสายตา annotator |

กลยุทธ์ลดผลกระทบ: เพิ่ม KL penalty ให้แข็งแรงขึ้น (ไม่ให้โมเดลเบี่ยงไกลพอที่จะใช้ประโยชน์จากจุดอ่อน) เทรน reward model ด้วยตัวอย่างแบบ adversarial (อุดจุด failure mode ที่รู้แล้ว) และใช้ reward model หลายตัวที่มีสถาปัตยกรรมต่างกัน (ทำให้ hack ทุกตัวพร้อมกันยากขึ้น)

### Pipeline RLHF จริง

| โมเดล | คู่การเปรียบเทียบ | Annotators | ขนาด RM | PPO Steps | KL Coeff |
|-------|-----------------|------------|---------|-----------|----------|
| InstructGPT | 33K | 40 | 6B | 256K | 0.02 |
| Llama 2 Chat | ~1M | ไม่เปิดเผย | 70B | ไม่เปิดเผย | 0.01 |
| Claude | ไม่เปิดเผย | ไม่เปิดเผย | ไม่เปิดเผย | ไม่เปิดเผย | ไม่เปิดเผย |
| เปเปอร์ RLHF ของ Anthropic | 22K | 20 | 52B | 50K | 0.001 |

เปเปอร์ของ Anthropic ในปี 2022 เทรน reward model ขนาด 52B จาก 22,000 การเปรียบเทียบ reward model ที่ใหญ่กว่าให้สัญญาณที่เชื่อถือได้กว่า ทำให้การเทรน PPO เสถียรขึ้น การใช้ reward model ขนาดเล็กเทรน language model ขนาดใหญ่มีความเสี่ยง เพราะ reward model ไม่มีความจุพอจะจับความละเอียดอ่อนของคำตอบที่ดีกับไม่ดีได้

```figure
rlhf-pipeline
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ข้อมูล Preference สังเคราะห์

ใน production annotator ที่เป็นมนุษย์จะสร้างข้อมูล preference ในที่นี้เราจะสร้างคู่สังเคราะห์ โดยคำตอบที่ "ถูกเลือก" ดีกว่าอย่างเป็นกลาง (กระชับกว่า แม่นยำกว่า ช่วยเหลือได้มากกว่า)

```python
import numpy as np

PREFERENCE_DATA = [
    {
        "prompt": "What is the capital of France?",
        "preferred": "The capital of France is Paris.",
        "rejected": "France is a country in Europe. It has many cities. The capital is Paris. Paris is known for the Eiffel Tower.",
    },
    {
        "prompt": "Explain gravity in one sentence.",
        "preferred": "Gravity is the force that attracts objects with mass toward each other.",
        "rejected": "Gravity is something that makes things fall down when you drop them.",
    },
    {
        "prompt": "What is 15 times 7?",
        "preferred": "15 times 7 is 105.",
        "rejected": "Let me think about this. 15 times 7. Well, 10 times 7 is 70, and 5 times 7 is 35, so the answer might be around 105.",
    },
    {
        "prompt": "Name three programming languages.",
        "preferred": "Python, Rust, and TypeScript.",
        "rejected": "There are many programming languages. Some popular ones include various languages like Python and others.",
    },
    {
        "prompt": "What year did World War II end?",
        "preferred": "World War II ended in 1945.",
        "rejected": "World War II was a major global conflict. It involved many countries. The war ended in the mid-1940s, specifically in 1945.",
    },
    {
        "prompt": "Define machine learning.",
        "preferred": "Machine learning is a field where algorithms learn patterns from data to make predictions without being explicitly programmed.",
        "rejected": "Machine learning is a type of AI. AI stands for artificial intelligence. Machine learning uses data to learn.",
    },
]
```

คำตอบที่ถูกเลือกกระชับและตรงประเด็น ส่วนคำตอบที่ถูกปฏิเสธแสดง failure mode ที่พบบ่อย ได้แก่ การเติมเนื้อหาที่ไม่จำเป็น การตีกรอบ การอธิบายซ้ำซ้อน และความไม่แม่นยำ นี่คือความแตกต่างแบบที่ SFT จับไม่ได้ แต่ RLHF จับได้

### ขั้นที่ 2: สถาปัตยกรรม Reward Model

Reward model ใช้สถาปัตยกรรม transformer จาก mini GPT ซ้ำ แต่แทนที่ output head ขนาดเท่า vocabulary ด้วยการ project เป็น scalar หนึ่งค่า

```python
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "04-pre-training-mini-gpt", "code"))
from main import MiniGPT, LayerNorm, Embedding, TransformerBlock


class RewardModel:
    def __init__(self, vocab_size=256, embed_dim=128, num_heads=4,
                 num_layers=4, max_seq_len=128, ff_dim=512):
        self.embedding = Embedding(vocab_size, embed_dim, max_seq_len)
        self.blocks = [
            TransformerBlock(embed_dim, num_heads, ff_dim)
            for _ in range(num_layers)
        ]
        self.ln_f = LayerNorm(embed_dim)
        self.reward_head = np.random.randn(embed_dim) * 0.02

    def forward(self, token_ids):
        seq_len = token_ids.shape[-1]
        mask = np.triu(np.full((seq_len, seq_len), -1e9), k=1)

        x = self.embedding.forward(token_ids)
        for block in self.blocks:
            x = block.forward(x, mask)
        x = self.ln_f.forward(x)

        last_hidden = x[:, -1, :]
        reward = last_hidden @ self.reward_head

        return reward
```

Reward model ใช้ hidden state ที่ตำแหน่ง token *สุดท้าย* แล้ว project เป็น scalar ทำไมต้องเป็น token สุดท้าย? เพราะ causal attention mask ทำให้ตำแหน่งสุดท้ายได้ attend ทุก token ก่อนหน้า จึงมี representation ที่สมบูรณ์ที่สุดของทั้งลำดับ (prompt, response)

### ขั้นที่ 3: Bradley-Terry Loss

เทรน reward model จากคู่ preference ด้วย Bradley-Terry pairwise loss

```python
def tokenize_for_reward(prompt, response, vocab_size=256):
    prompt_tokens = [min(t, vocab_size - 1) for t in list(prompt.encode("utf-8"))]
    response_tokens = [min(t, vocab_size - 1) for t in list(response.encode("utf-8"))]
    return prompt_tokens + [0] + response_tokens


def sigmoid(x):
    return np.where(
        x >= 0,
        1.0 / (1.0 + np.exp(-x)),
        np.exp(x) / (1.0 + np.exp(x))
    )


def bradley_terry_loss(reward_preferred, reward_rejected):
    diff = reward_preferred - reward_rejected
    loss = -np.log(sigmoid(diff) + 1e-8)
    return loss


def train_reward_model(rm, preference_data, num_epochs=10, lr=1e-4, max_seq_len=128):
    print(f"Training Reward Model: {len(preference_data)} preference pairs, {num_epochs} epochs")
    print()

    losses = []
    accuracies = []

    for epoch in range(num_epochs):
        epoch_loss = 0.0
        epoch_correct = 0
        num_pairs = 0

        indices = np.random.permutation(len(preference_data))

        for idx in indices:
            pair = preference_data[idx]

            preferred_tokens = tokenize_for_reward(pair["prompt"], pair["preferred"])
            rejected_tokens = tokenize_for_reward(pair["prompt"], pair["rejected"])

            preferred_tokens = preferred_tokens[:max_seq_len]
            rejected_tokens = rejected_tokens[:max_seq_len]

            preferred_ids = np.array(preferred_tokens).reshape(1, -1)
            rejected_ids = np.array(rejected_tokens).reshape(1, -1)

            r_preferred = rm.forward(preferred_ids)[0]
            r_rejected = rm.forward(rejected_ids)[0]

            loss = bradley_terry_loss(r_preferred, r_rejected)

            if r_preferred > r_rejected:
                epoch_correct += 1

            diff = r_preferred - r_rejected
            grad = sigmoid(diff) - 1.0

            rm.reward_head -= lr * grad * rm.ln_f.forward(
                rm.embedding.forward(preferred_ids)
            )[:, -1, :].flatten()

            epoch_loss += loss
            num_pairs += 1

        avg_loss = epoch_loss / max(num_pairs, 1)
        accuracy = epoch_correct / max(num_pairs, 1)
        losses.append(avg_loss)
        accuracies.append(accuracy)

        if epoch % 2 == 0:
            print(f"  Epoch {epoch + 1:3d} | Loss: {avg_loss:.4f} | Accuracy: {accuracy:.1%}")

    return rm, losses, accuracies
```

metric ความแม่นยำตรงไปตรงมา: คู่ preference กี่เปอร์เซ็นต์ที่ reward model จัดอันดับถูก โมเดลที่สุ่มจะได้ 50% reward model ที่เทรนดีบนข้อมูลที่สะอาดควรเกิน 70% reward model ของ InstructGPT ได้ความแม่นยำราว 72% บนการเปรียบเทียบชุด held-out ซึ่งดูต่ำ แต่จริง ๆ แล้วดี เพราะคู่ preference จำนวนมากคลุมเครือแม้กับมนุษย์ (ระดับความเห็นตรงกันระหว่าง annotator อยู่ที่ราว 73%)

### ขั้นที่ 4: PPO Loop แบบย่อ

PPO เต็มรูปแบบซับซ้อน การ implement นี้จับกลไกหลักไว้ คือ สร้างคำตอบ ให้คะแนน คำนวณ advantage แล้วอัปเดต policy พร้อม KL penalty

```python
def compute_kl_divergence(policy_logits, reference_logits):
    policy_probs = np.exp(policy_logits - policy_logits.max(axis=-1, keepdims=True))
    policy_probs = policy_probs / policy_probs.sum(axis=-1, keepdims=True)
    policy_probs = np.clip(policy_probs, 1e-10, 1.0)

    ref_probs = np.exp(reference_logits - reference_logits.max(axis=-1, keepdims=True))
    ref_probs = ref_probs / ref_probs.sum(axis=-1, keepdims=True)
    ref_probs = np.clip(ref_probs, 1e-10, 1.0)

    kl = np.sum(policy_probs * np.log(policy_probs / ref_probs), axis=-1)
    return kl.mean()


def generate_response(model, prompt_tokens, max_new_tokens=30, temperature=0.8, max_seq_len=128):
    tokens = list(prompt_tokens)

    for _ in range(max_new_tokens):
        context = np.array(tokens[-max_seq_len:]).reshape(1, -1)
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


def copy_model_weights(source, target):
    target.embedding.token_embed = source.embedding.token_embed.copy()
    target.embedding.pos_embed = source.embedding.pos_embed.copy()
    target.ln_f.gamma = source.ln_f.gamma.copy()
    target.ln_f.beta = source.ln_f.beta.copy()
    for s_block, t_block in zip(source.blocks, target.blocks):
        t_block.attn.W_q = s_block.attn.W_q.copy()
        t_block.attn.W_k = s_block.attn.W_k.copy()
        t_block.attn.W_v = s_block.attn.W_v.copy()
        t_block.attn.W_out = s_block.attn.W_out.copy()
        t_block.ffn.W1 = s_block.ffn.W1.copy()
        t_block.ffn.W2 = s_block.ffn.W2.copy()
        t_block.ffn.b1 = s_block.ffn.b1.copy()
        t_block.ffn.b2 = s_block.ffn.b2.copy()
        t_block.ln1.gamma = s_block.ln1.gamma.copy()
        t_block.ln1.beta = s_block.ln1.beta.copy()
        t_block.ln2.gamma = s_block.ln2.gamma.copy()
        t_block.ln2.beta = s_block.ln2.beta.copy()


def ppo_training(policy_model, reference_model, reward_model, prompts,
                 num_episodes=20, lr=1.5e-5, kl_coeff=0.02, max_seq_len=128):
    print(f"PPO Training: {num_episodes} episodes, lr={lr}, KL coeff={kl_coeff}")
    print()

    rewards_history = []
    kl_history = []

    for episode in range(num_episodes):
        prompt_text = prompts[episode % len(prompts)]
        prompt_tokens = [min(t, 252) for t in list(prompt_text.encode("utf-8"))]

        response_tokens = generate_response(
            policy_model, prompt_tokens,
            max_new_tokens=20, temperature=0.8, max_seq_len=max_seq_len
        )

        response_ids = np.array(response_tokens[:max_seq_len]).reshape(1, -1)
        reward = reward_model.forward(response_ids)[0]

        policy_logits = policy_model.forward(response_ids)
        ref_logits = reference_model.forward(response_ids)
        kl = compute_kl_divergence(policy_logits, ref_logits)

        total_reward = reward - kl_coeff * kl

        rewards_history.append(float(reward))
        kl_history.append(float(kl))

        for block in policy_model.blocks:
            update_scale = lr * total_reward
            block.ffn.W1 += update_scale * np.random.randn(*block.ffn.W1.shape) * 0.01
            block.ffn.W2 += update_scale * np.random.randn(*block.ffn.W2.shape) * 0.01

        if episode % 5 == 0:
            avg_reward = np.mean(rewards_history[-5:]) if rewards_history else 0
            avg_kl = np.mean(kl_history[-5:]) if kl_history else 0
            print(f"  Episode {episode:3d} | Reward: {reward:.4f} | KL: {kl:.4f} | "
                  f"Avg Reward: {avg_reward:.4f}")

    return policy_model, rewards_history, kl_history
```

Loop หลักคือ (1) สุ่ม prompt (2) สร้าง response (3) ให้คะแนนด้วย reward model (4) คำนวณ KL divergence เทียบกับ reference ที่ถูกแช่แข็ง (5) คำนวณ reward ที่ปรับแล้ว (reward ลบ KL penalty) (6) อัปเดต policy KL penalty จะเพิ่มขึ้นเมื่อ policy เบี่ยงจาก reference ซึ่งช่วยป้องกัน reward hacking โดยอัตโนมัติ

### ขั้นที่ 5: เปรียบเทียบคะแนน Reward

หลัง RLHF คำตอบของ policy model ควรได้คะแนนสูงกว่าคำตอบของ SFT model เดิมใน reward model

```python
def compare_models(sft_model, rlhf_model, reward_model, prompts, max_seq_len=128):
    print("Model Comparison (reward scores)")
    print("-" * 60)
    print(f"  {'Prompt':<35} {'SFT':>10} {'RLHF':>10}")
    print("  " + "-" * 55)

    sft_total = 0.0
    rlhf_total = 0.0

    for prompt in prompts:
        prompt_tokens = [min(t, 252) for t in list(prompt.encode("utf-8"))]

        sft_response = generate_response(
            sft_model, prompt_tokens,
            max_new_tokens=20, temperature=0.6, max_seq_len=max_seq_len
        )
        rlhf_response = generate_response(
            rlhf_model, prompt_tokens,
            max_new_tokens=20, temperature=0.6, max_seq_len=max_seq_len
        )

        sft_ids = np.array(sft_response[:max_seq_len]).reshape(1, -1)
        rlhf_ids = np.array(rlhf_response[:max_seq_len]).reshape(1, -1)

        sft_reward = reward_model.forward(sft_ids)[0]
        rlhf_reward = reward_model.forward(rlhf_ids)[0]

        sft_total += sft_reward
        rlhf_total += rlhf_reward

        truncated_prompt = prompt[:33] + ".." if len(prompt) > 35 else prompt
        print(f"  {truncated_prompt:<35} {sft_reward:>10.4f} {rlhf_reward:>10.4f}")

    n = len(prompts)
    print("  " + "-" * 55)
    print(f"  {'Average':<35} {sft_total/n:>10.4f} {rlhf_total/n:>10.4f}")

    return sft_total / n, rlhf_total / n
```

## นำไปใช้ (Use It)

### เดโม RLHF Pipeline แบบเต็ม

```python
if __name__ == "__main__":
    np.random.seed(42)

    print("=" * 70)
    print("RLHF PIPELINE: REWARD MODEL + PPO")
    print("=" * 70)
    print()

    print("STAGE 1: SFT Model (from Lesson 06)")
    print("-" * 40)
    sft_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    print(f"  Parameters: {sft_model.count_parameters():,}")
    print()

    print("STAGE 2: Train Reward Model")
    print("-" * 40)
    rm = RewardModel(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )

    rm, rm_losses, rm_accuracies = train_reward_model(rm, PREFERENCE_DATA, num_epochs=10, lr=1e-4)
    print()

    print("Reward Model Evaluation:")
    print("-" * 40)
    correct = 0
    for pair in PREFERENCE_DATA:
        pref_tokens = tokenize_for_reward(pair["prompt"], pair["preferred"])[:128]
        rej_tokens = tokenize_for_reward(pair["prompt"], pair["rejected"])[:128]

        r_pref = rm.forward(np.array(pref_tokens).reshape(1, -1))[0]
        r_rej = rm.forward(np.array(rej_tokens).reshape(1, -1))[0]

        if r_pref > r_rej:
            correct += 1
        print(f"  Preferred: {r_pref:+.4f} | Rejected: {r_rej:+.4f} | {'Correct' if r_pref > r_rej else 'Wrong'}")

    print(f"\n  Accuracy: {correct}/{len(PREFERENCE_DATA)} = {correct/len(PREFERENCE_DATA):.1%}")
    print()

    print("STAGE 3: PPO Training")
    print("-" * 40)

    policy_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )
    reference_model = MiniGPT(
        vocab_size=256, embed_dim=128, num_heads=4,
        num_layers=4, max_seq_len=128, ff_dim=512
    )

    copy_model_weights(sft_model, policy_model)
    copy_model_weights(sft_model, reference_model)

    train_prompts = [pair["prompt"] for pair in PREFERENCE_DATA]

    policy_model, rewards, kls = ppo_training(
        policy_model, reference_model, rm,
        train_prompts, num_episodes=20, lr=1.5e-5, kl_coeff=0.02
    )
    print()

    print("=" * 70)
    print("COMPARISON: SFT vs RLHF")
    print("=" * 70)
    print()

    eval_prompts = [
        "What is the capital of France?",
        "Explain gravity.",
        "Name three programming languages.",
    ]

    sft_avg, rlhf_avg = compare_models(sft_model, policy_model, rm, eval_prompts)
    print()

    print("=" * 70)
    print("KL DIVERGENCE ANALYSIS")
    print("=" * 70)
    print()

    if kls:
        print(f"  Initial KL: {kls[0]:.4f}")
        print(f"  Final KL:   {kls[-1]:.4f}")
        print(f"  Max KL:     {max(kls):.4f}")
        kl_threshold = 0.1
        print(f"  KL > {kl_threshold}: {'Yes (model drifted significantly)' if max(kls) > kl_threshold else 'No (model stayed close to reference)'}")
```
## ส่งมอบงาน (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/prompt-reward-model-designer.md` ซึ่งเป็นพรอมต์สำหรับออกแบบ pipeline การเทรน reward model เมื่อกำหนดพฤติกรรมเป้าหมาย (ความช่วยเหลือ ความสามารถด้านการเขียนโค้ด หรือความปลอดภัย) พรอมต์จะสร้างโปรโตคอลการเก็บข้อมูล แนวทางสำหรับ annotator และเกณฑ์การประเมิน reward model

## แบบฝึกหัด (Exercises)

1. แก้ไข reward model ให้ใช้ค่าเฉลี่ยของ hidden state ทั้งหมดแทนที่จะใช้เฉพาะตำแหน่งสุดท้าย เปรียบเทียบค่าความแม่นยำ วิธี mean pooling ให้น้ำหนักทุก token เท่ากัน ส่วนวิธี last-position อาศัย causal attention ในการรวบรวมข้อมูล ทดสอบกับ preference pair 6 คู่ แล้วรายงานว่าวิธีใดให้ค่าความแม่นยำสูงกว่า

2. เขียนการ calibrate reward model หลังการเทรน ให้รัน preference pair ทั้งหมดผ่าน reward model และคำนวณ (ก) ค่าเฉลี่ยของ reward สำหรับคำตอบที่ถูกเลือก (ข) ค่าเฉลี่ยของ reward สำหรับคำตอบที่ถูกปฏิเสธ (ค) margin (ที่ถูกเลือกลบด้วยที่ถูกปฏิเสธ) โมเดลที่ calibrate ดีควรมี margin ที่ชัดเจน จากนั้นเพิ่ม preference pair ใหม่ 4 คู่ แล้วตรวจสอบว่า margin ยังคงอยู่กับข้อมูลที่ไม่เคยเห็นหรือไม่

3. จำลอง reward hacking สร้าง reward model ที่ให้คะแนนสูงกับคำตอบยาว (reward = len(response) / 100) รัน PPO ด้วย reward model ที่บกพร่องนี้ และสังเกตว่า policy model สร้าง output ที่ยาวขึ้นเรื่อยๆ และซ้ำซาก จากนั้นเพิ่ม KL penalty ที่ 0.1 และแสดงว่ามันป้องกันพฤติกรรมเสื่อมนี้ได้

4. เขียน multi-objective reward เทรน reward model สองตัว ตัวหนึ่งสำหรับความช่วยเหลือ และอีกตัวสำหรับความกระชับ รวมทั้งสองเป็น $R = 0.7 \cdot R_{\text{helpful}} + 0.3 \cdot R_{\text{concise}}$ แสดงให้เห็นว่า objective ที่รวมกันนี้ให้คำตอบที่ทั้งช่วยเหลือและกระชับ หลีกเลี่ยงกับดักความยืดยาวที่เกิดจาก reward ด้านความช่วยเหลือเพียงอย่างเดียว

5. เปรียบเทียบค่า KL coefficient ต่างๆ รัน PPO ด้วย $\beta=0.001$ (ต่ำเกินไป เกิด reward hacking), $\beta=0.02$ (มาตรฐาน) และ $\beta=0.5$ (สูงเกินไป ไม่มีการเรียนรู้) วาดกราฟ reward curve และ KL curve ของแต่ละค่า การรัน $\beta=0.02$ ควรแสดงการปรับปรุง reward ที่เพิ่มขึ้นอย่างสม่ำเสมอ โดย KL ถูกจำกัดไว้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| RLHF | "การเทรนด้วย human feedback" | Reinforcement Learning from Human Feedback: pipeline สามขั้นตอน (SFT, reward model, PPO) ที่ปรับ output ของ language model ให้เหมาะสมด้วยสัญญาณความชอบของมนุษย์ |
| Reward model | "โมเดลที่ให้คะแนนคำตอบ" | transformer ที่มี scalar output head เทรนจาก pairwise human preference โดยใช้ Bradley-Terry loss |
| Bradley-Terry | "โมเดลการเปรียบเทียบ" | โมเดลเชิงความน่าจะเป็นที่ $P(A > B) = \mathop{\mathrm{sigmoid}}(\text{score}(A) - \text{score}(B))$ แปลง pairwise preference ให้เป็นฟังก์ชันการให้คะแนนที่สอดคล้องกัน |
| PPO | "อัลกอริทึม RL" | Proximal Policy Optimization: อัปเดต policy เพื่อเพิ่ม reward สูงสุด โดยตัดขนาดการอัปเดตให้อยู่ในช่วงจำกัดเพื่อป้องกันความไม่เสถียร |
| KL divergence | "สองการแจกแจงต่างกันแค่ไหน" | การวัดความต่างระหว่างการแจกแจง token ของ policy model กับ reference model ใช้เป็นบทลงโทษเพื่อป้องกัน reward hacking |
| KL penalty | "สายจูงของโมเดล" | $\beta \cdot \mathrm{KL}(\text{policy} \Vert \text{reference})$ ที่ถูกหักออกจากสัญญาณ reward ป้องกันไม่ให้ policy เบี่ยงเบนจาก SFT checkpoint มากเกินไป |
| Reward hacking | "การเล่นระบบ reward" | เมื่อ policy พบ output ที่ให้ reward สูงแบบเสื่อม โดยใช้ประโยชน์จากจุดอ่อนของ reward model แทนที่จะปรับปรุงจริง |
| Preference pair | "อันไหนดีกว่า A หรือ B" | ตัวอย่างการเทรนที่ประกอบด้วย (prompt, preferred_response, rejected_response) เป็นหน่วยพื้นฐานของข้อมูลเทรน RLHF |
| Reference model | "SFT checkpoint ที่ถูกแช่แข็ง" | สำเนาของโมเดล SFT ที่น้ำหนักไม่เปลี่ยนแปลงเลย ใช้เป็นจุดยึดในการคำนวณ KL divergence |

## อ่านเพิ่มเติม (Further Reading)

- [Ouyang et al., 2022 -- "Training language models to follow instructions with human feedback" (InstructGPT)](https://arxiv.org/abs/2203.02155) -- งานวิจัยที่ทำให้ RLHF ใช้งานได้จริงกับ large language model
- [Schulman et al., 2017 -- "Proximal Policy Optimization Algorithms"](https://arxiv.org/abs/1707.06347) -- งานวิจัย PPO ต้นฉบับจาก OpenAI
- [Bai et al., 2022 -- "Training a Helpful and Harmless Assistant with Reinforcement Learning from Human Feedback"](https://arxiv.org/abs/2204.05862) -- งานวิจัย RLHF ของ Anthropic ที่วิเคราะห์ reward hacking และ KL penalty อย่างละเอียด
- [Stiennon et al., 2020 -- "Learning to summarize with human feedback"](https://arxiv.org/abs/2009.01325) -- การประยุกต์ RLHF กับงานสรุปความ แสดงให้เห็นว่า reward model จับการตัดสินคุณภาพที่ละเอียดอ่อนได้
- [Christiano et al., 2017 -- "Deep reinforcement learning from human preferences"](https://arxiv.org/abs/1706.03741) -- งานพื้นฐานเกี่ยวกับการเรียนรู้ reward function จากการเปรียบเทียบของมนุษย์
