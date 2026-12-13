# Few-Shot, Chain-of-Thought และ Tree-of-Thought (Few-Shot, Chain-of-Thought, Tree-of-Thought)

> การบอกโมเดลว่าต้องทำอะไรคือ prompting ส่วนการแสดงให้มันเห็นว่าควรคิดอย่างไรคือการทำงานวิศวกรรม ช่องว่างระหว่างความแม่นยำ 78% กับ 91% ของโมเดลเดียวกัน งานเดียวกัน และข้อมูลเดียวกัน ไม่ได้มาจากโมเดลที่ดีกว่า แต่มาจากกลยุทธ์การให้เหตุผลที่ดีกว่า

**Type:** Build
**Languages:** Python
**Prerequisites:** Lesson 11.01 (Prompt Engineering)
**Time:** ~45 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- เขียน few-shot prompting โดยเลือกและจัดรูปแบบตัวอย่างสาธิตที่ทำให้ความแม่นยำของงานสูงสุด
- ใช้การให้เหตุผลแบบ chain-of-thought (CoT) เพื่อเพิ่มความแม่นยำในปัญหาหลายขั้นตอน เช่น โจทย์คณิตศาสตร์แบบเล่าเรื่อง
- สร้าง tree-of-thought prompt ที่สำรวจเส้นทางการให้เหตุผลหลายเส้นทางและเลือกเส้นทางที่ดีที่สุด
- วัดการเพิ่มขึ้นของความแม่นยำจากการใช้ zero-shot เทียบกับ few-shot และ CoT บน benchmark มาตรฐาน

## ปัญหา (The Problem)

คุณกำลังสร้างแอปติวคณิตศาสตร์ prompt ของคุณเขียนว่า "Solve this word problem." GPT-5 ตอบถูก 94% ของเวลาบน GSM8K ซึ่งเป็น benchmark คณิตศาสตร์ระดับประถมมาตรฐาน คุณคิดว่าตัวเองไปถึงจุดสูงสุดแล้ว แต่จริง ๆ ยังไม่ใช่ chain-of-thought ยังเพิ่มได้อีก 3-4 จุด

แค่เพิ่มห้าคำว่า "Let's think step by step" ความแม่นยำก็กระโดดไปถึง 91% เพิ่มตัวอย่างการทำที่เฉลยแล้วสักสองสามข้อ ก็ไปถึง 95% โมเดลเดิม temperature เดิม ค่า API เดิม สิ่งเดียวที่ต่างกันคือคุณให้กระดาษทดไปให้โมเดลใช้

นี่ไม่ใช่เทคนิคลัด แต่เป็นวิธีที่การให้เหตุผลทำงานจริง มนุษย์ไม่ได้แก้ปัญหาหลายขั้นตอนด้วยการกระโดดข้ามไปคำตอบในครั้งเดียว transformer ก็เช่นกัน เมื่อคุณบังคับให้โมเดลสร้าง token ระหว่างทาง token เหล่านั้นจะกลายเป็นส่วนหนึ่งของ context สำหรับ token ถัดไป แต่ละขั้นการให้เหตุผลป้อนให้ขั้นถัดไป โมเดลคำนวณไปสู่คำตอบจริง ๆ

แต่ "think step by step" เป็นแค่จุดเริ่มต้น ไม่ใช่จุดจบ ถ้าสุ่มเส้นทางการให้เหตุผลมาห้าเส้นทางแล้วเลือกคำตอบที่ได้เสียงข้างมากล่ะ ถ้าให้โมเดลสำรวจต้นไม้ของความเป็นไปได้ ประเมินและตัดกิ่งที่ไม่ดีทิ้งล่ะ ถ้าสลับการให้เหตุผลกับการใช้ tool ล่ะ สิ่งเหล่านี้ไม่ใช่สมมติฐาน เป็นเทคนิคที่มีการตีพิมพ์และวัดผลการปรับปรุงแล้ว และในบทเรียนนี้คุณจะได้สร้างทั้งหมดนั้นด้วยตัวเอง
## แนวคิดหลัก (The Concept)

### Zero-Shot vs Few-Shot: เมื่อตัวอย่างดีกว่าคำสั่ง

Zero-shot prompting ให้โมเดลแค่งาน ไม่มีอย่างอื่นเพิ่ม ส่วน Few-shot prompting ให้ตัวอย่างก่อน

Wei et al. (2022) วัดผลเรื่องนี้ข้าม 8 benchmark สำหรับงานง่ายอย่างการจัดประเภทความรู้สึก (sentiment classification) ทั้ง zero-shot และ few-shot ให้ผลต่างกันไม่เกิน 2% สำหรับงานซับซ้อนอย่างการคำนวณหลายขั้นตอนและการให้เหตุผลเชิงสัญลักษณ์ few-shot ช่วยเพิ่มความแม่นยำได้ 10-25%

ความเข้าใจพื้นฐานคือ ตัวอย่างคือคำสั่งที่ถูกย่อให้สั้นลง แทนที่จะอธิบายรูปแบบ output คุณแสดงให้ดู แทนที่จะอธิบายกระบวนการให้เหตุผล คุณสาธิตให้ดู โมเดลจับรูปแบบจากตัวอย่างได้แม่นกว่าการตีความคำสั่งเชิงนามธรรม

```mermaid
graph TD
    subgraph Comparison["Zero-Shot vs Few-Shot"]
        direction LR
        Z["Zero-Shot\n'Classify this review'\nModel guesses format\n78% on GSM8K"]
        F["Few-Shot\n'Here are 3 examples...\nNow classify this review'\nModel matches pattern\n85% on GSM8K"]
    end

    Z ~~~ F

    style Z fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#51cf66,color:#fff
```

**เมื่อ few-shot ชนะ:** งานที่ไวต่อรูปแบบ การจัดประเภท การดึงข้อมูลแบบมีโครงสร้าง ศัพท์เฉพาะทาง และงานใดก็ตามที่โมเดลต้องจับคู่กับรูปแบบที่เจาะจง

**เมื่อ zero-shot ชนะ:** คำถามข้อเท็จจริงง่ายๆ งานสร้างสรรค์ที่ตัวอย่างจะไปจำกัดความคิดสร้างสรรค์ และงานที่หาตัวอย่างดีๆ ยากกว่าการเขียนคำสั่งดีๆ

### การเลือกตัวอย่าง: ใกล้เคียงดีกว่าสุ่ม

ตัวอย่างไม่ได้เท่าเทียมกันทั้งหมด การเลือกตัวอย่างที่คล้ายกับ input เป้าหมายให้ผลดีกว่าการสุ่มเลือก 5-15% ในงานจัดประเภท (Liu et al., 2022) มีสามหลักการ:

1. **ความคล้ายเชิงความหมาย (semantic similarity)**: เลือกตัวอย่างที่อยู่ใกล้ input ที่สุดใน embedding space
2. **ความหลากหลายของ label**: ครอบคลุมทุกหมวด output ในตัวอย่างของคุณ
3. **การจับคู่ระดับความยาก**: ให้ระดับความซับซ้อนของตัวอย่างตรงกับปัญหาเป้าหมาย

จำนวนตัวอย่างที่เหมาะสมสำหรับงานส่วนใหญ่คือ 3-5 ตัวอย่าง ถ้าน้อยกว่า 3 โมเดลจะมีสัญญาณไม่พอที่จะดึงรูปแบบออกมาได้ ถ้ามากกว่า 5 ผลตอบแทนจะลดลง และคุณจะเสีย token ของ context window ไปโดยเปล่าประโยชน์ สำหรับการจัดประเภทที่มี label จำนวนมาก ให้ใช้หนึ่งตัวอย่างต่อหนึ่ง label

### Chain-of-Thought: ให้โมเดลมีกระดาษทด

Chain-of-Thought (CoT) prompting ถูกนำเสนอโดย Wei et al. (2022) ที่ Google Brain แนวคิดเรียบง่าย แทนที่จะขอแค่คำตอบ ให้ขอให้โมเดลแสดงขั้นตอนการให้เหตุผลก่อน

```mermaid
graph LR
    subgraph Standard["Standard Prompting"]
        Q1["Q: Roger has 5 balls.\nHe buys 2 cans of 3.\nHow many balls?"] --> A1["A: 11"]
    end

    subgraph CoT["Chain-of-Thought Prompting"]
        Q2["Q: Roger has 5 balls.\nHe buys 2 cans of 3.\nHow many balls?"] --> R2["Roger starts with 5.\n2 cans of 3 = 6.\n5 + 6 = 11."] --> A2["A: 11"]
    end

    style Q1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style A1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style Q2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style R2 fill:#1a1a2e,stroke:#ffa500,color:#fff
    style A2 fill:#1a1a2e,stroke:#51cf66,color:#fff
```

ทำไมวิธีนี้ถึงได้ผลในเชิงกลไก token ทุกตัวที่ transformer สร้างขึ้นจะกลายเป็น context ให้ token ถัดไป โดยไม่มี CoT โมเดลต้องบีบอัดการให้เหตุผลทั้งหมดลงใน hidden state ของ forward pass เดียว เมื่อมี CoT โมเดลจะถ่ายทอดการคำนวณระหว่างทางออกมาเป็น token แต่ละ token ของการให้เหตุผลช่วยขยายความลึกของการคำนวณที่มีประสิทธิผล

**Benchmark GSM8K (โจทย์คณิตศาสตร์ระดับประถม 8.5K ข้อ):**

| Model | Zero-Shot | Zero-Shot CoT | Few-Shot CoT |
|-------|-----------|---------------|--------------|
| GPT-4o | 78% | 91% | 95% |
| GPT-5 | 94% | 97% | 98% |
| o4-mini (reasoning) | 97% | — | — |
| Claude Opus 4.7 | 93% | 97% | 98% |
| Gemini 3 Pro | 92% | 96% | 98% |
| Llama 4 70B | 80% | 89% | 94% |
| DeepSeek-V3.1 | 89% | 94% | 96% |

**หมายเหตุเกี่ยวกับ reasoning model** โมเดลอย่าง o-series ของ OpenAI (o3, o4-mini) และ DeepSeek-R1 ทำ chain-of-thought ภายในก่อนส่ง คำตอบออกมา การเติม "Let's think step by step" ให้ reasoning model จึงซ้ำซ้อน และบางครั้งยังให้ผลแย่ลง เพราะโมเดลทำขั้นตอนนั้นไปแล้ว

CoT มีสองรูปแบบ:

**Zero-shot CoT**: ต่อท้าย prompt ด้วย "Let's think step by step" ไม่ต้องใช้ตัวอย่าง Kojima et al. (2022) แสดงให้เห็นว่าประโยคเดียวนี้ช่วยเพิ่มความแม่นยำในงานคณิตศาสตร์ สามัญสำนึก และการให้เหตุผลเชิงสัญลักษณ์

**Few-shot CoT**: ให้ตัวอย่างที่มีขั้นตอนการให้เหตุผลรวมอยู่ด้วย ได้ผลดีกว่า zero-shot CoT เพราะโมเดลเห็นรูปแบบการให้เหตุผลที่คุณคาดหวังอย่างตรงตัว

**เมื่อ CoT ให้ผลเสีย:** การจำข้อเท็จจริงง่ายๆ ("เมืองหลวงของฝรั่งเศสคืออะไร") การจัดประเภทขั้นตอนเดียว และงานที่ความเร็วสำคัญกว่าความแม่นยำ CoT เพิ่ม reasoning overhead 50-200 token ต่อ query สำหรับงานที่ปริมาณสูงและซับซ้อนต่ำ นั่นคือต้นทุนที่สูญเปล่า

### Self-Consistency: สุ่มหลายครั้ง โหวตครั้งเดียว

Wang et al. (2023) เสนอ self-consistency ข้อคิดสำคัญคือ reasoning path เดียวของ CoT อาจมีข้อผิดพลาดในการให้เหตุผลได้ แต่ถ้าคุณสุ่ม reasoning path อิสระ N เส้น (โดยใช้ temperature > 0) แล้วเลือกคำตอบสุดท้ายด้วยเสียงข้างมาก ข้อผิดพลาดจะหักล้างกันเอง

```mermaid
graph TD
    P["Problem: 'A store has 48 apples.\nThey sell 1/3 on Monday\nand 1/4 of the rest on Tuesday.\nHow many are left?'"]

    P --> Path1["Path 1: 48 - 16 = 32\n32 - 8 = 24\nAnswer: 24"]
    P --> Path2["Path 2: 1/3 of 48 = 16\nRemaining: 32\n1/4 of 32 = 8\n32 - 8 = 24\nAnswer: 24"]
    P --> Path3["Path 3: 48/3 = 16 sold\n48 - 16 = 32\n32/4 = 8 sold\n32 - 8 = 24\nAnswer: 24"]
    P --> Path4["Path 4: Sell 1/3: 48 - 12 = 36\nSell 1/4: 36 - 9 = 27\nAnswer: 27"]
    P --> Path5["Path 5: Monday: 48 * 2/3 = 32\nTuesday: 32 * 3/4 = 24\nAnswer: 24"]

    Path1 --> V["Majority Vote\n24: 4 votes\n27: 1 vote\nFinal: 24"]
    Path2 --> V
    Path3 --> V
    Path4 --> V
    Path5 --> V

    style P fill:#1a1a2e,stroke:#ffa500,color:#fff
    style Path1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style Path2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style Path3 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style Path4 fill:#1a1a2e,stroke:#e94560,color:#fff
    style Path5 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style V fill:#1a1a2e,stroke:#51cf66,color:#fff
```

Self-consistency เพิ่มความแม่นยำบน GSM8K จาก 56.5% (CoT ทางเดียว) เป็น 74.4% เมื่อใช้ N=40 ในการทดลองดั้งเดิมบน PaLM 540B บน GPT-5 การปรับปรุงมีน้อย (97% เป็น 98%) เพราะความแม่นยำพื้นฐานอิ่มตัวแล้ว เทคนิคนี้โดดเด่นที่สุดกับโมเดลที่ความแม่นยำ CoT พื้นฐานอยู่ที่ 60-85% ซึ่งเป็นจุดที่ข้อผิดพลาดของ path เดียวเกิดบ่อยแต่ไม่เป็นระบบ สำหรับ reasoning model (o-series, R1) self-consistency ถูกรวมอยู่ในการสุ่มภายในที่มีมาให้แล้ว

ข้อแลกเปลี่ยนคือ N ตัวอย่างหมายถึงค่า API และ latency เพิ่มขึ้น N เท่า ในทางปฏิบัติ N=5 ให้ประโยชน์ส่วนใหญ่ N=3 เป็นจำนวนขั้นต่ำสำหรับการโหวตที่มีความหมาย N มากกว่า 10 ให้ผลตอบแทนที่ลดลงสำหรับงานส่วนใหญ่

### Tree-of-Thought: การสำรวจแบบแตกกิ่ง

Yao et al. (2023) เสนอ Tree-of-Thought (ToT) ถ้า CoT เดินตาม reasoning path เส้นตรงเส้นเดียว ToT จะสำรวจหลายกิ่ง และประเมินว่ากิ่งไหนมีแนวโน้มดีที่สุดก่อนจะไปต่อ

```mermaid
graph TD
    Root["Problem"] --> B1["Thought 1a"]
    Root --> B2["Thought 1b"]
    Root --> B3["Thought 1c"]

    B1 --> E1["Eval: 0.8"]
    B2 --> E2["Eval: 0.3"]
    B3 --> E3["Eval: 0.9"]

    E1 -->|Continue| B1a["Thought 2a"]
    E1 -->|Continue| B1b["Thought 2b"]
    E3 -->|Continue| B3a["Thought 2a"]
    E3 -->|Continue| B3b["Thought 2b"]

    E2 -->|Prune| X["X"]

    B1a --> E4["Eval: 0.7"]
    B3a --> E5["Eval: 0.95"]

    E5 -->|Best path| Final["Solution"]

    style Root fill:#1a1a2e,stroke:#ffa500,color:#fff
    style E2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style X fill:#1a1a2e,stroke:#e94560,color:#fff
    style E5 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style Final fill:#1a1a2e,stroke:#51cf66,color:#fff
    style B1 fill:#1a1a2e,stroke:#808080,color:#fff
    style B2 fill:#1a1a2e,stroke:#808080,color:#fff
    style B3 fill:#1a1a2e,stroke:#808080,color:#fff
    style B1a fill:#1a1a2e,stroke:#808080,color:#fff
    style B1b fill:#1a1a2e,stroke:#808080,color:#fff
    style B3a fill:#1a1a2e,stroke:#808080,color:#fff
    style B3b fill:#1a1a2e,stroke:#808080,color:#fff
    style E1 fill:#1a1a2e,stroke:#808080,color:#fff
    style E3 fill:#1a1a2e,stroke:#808080,color:#fff
    style E4 fill:#1a1a2e,stroke:#808080,color:#fff
```

ToT มีสามองค์ประกอบ:

1. **การสร้าง thought**: สร้างขั้นตอนถัดไปที่เป็นตัวเลือกหลายตัว
2. **การประเมินสถานะ (state evaluation)**: ให้คะแนนตัวเลือกแต่ละตัว (ใช้ LLM เองเป็นตัวประเมินได้)
3. **อัลกอริทึมการค้นหา**: ค้นหาผ่าน tree แบบ BFS หรือ DFS โดยตัดกิ่งที่คะแนนต่ำทิ้ง

ในงาน Game of 24 (รวมเลข 4 ตัวด้วยการคำนวณให้ได้ 24) GPT-4 ที่ใช้ standard prompting แก้โจทย์ได้ 7.3% ของทั้งหมด ใช้ CoT ได้ 4.0% (CoT ให้ผลแย่ลงในที่นี้เพราะพื้นที่การค้นหากว้างมาก) ใช้ ToT ได้ 74%

ToT มีค่าใช้จ่ายสูง แต่ละ node ใน tree ต้องเรียก LLM หนึ่งครั้ง tree ที่มี branching factor 3 และ depth 3 ต้องเรียก LLM สูงสุดถึง 39 ครั้ง ใช้เฉพาะกับปัญหาที่พื้นที่การค้นหาใหญ่แต่ประเมินได้ เช่น การวางแผน การแก้ปริศนา และการแก้ปัญหาเชิงสร้างสรรค์ที่มีข้อจำกัด

### ReAct: คิดและลงมือทำ

Yao et al. (2022) รวม reasoning trace เข้ากับ action โมเดลสลับกันระหว่างการคิด (สร้างการให้เหตุผล) และการลงมือทำ (เรียก tool ค้นหา คำนวณ)

```mermaid
graph LR
    Q["Question:\nWhat is the\npopulation of the\ncountry where\nthe Eiffel Tower\nis located?"]
    T1["Thought: I need to\nfind which country\nhas the Eiffel Tower"]
    A1["Action: search\n'Eiffel Tower location'"]
    O1["Observation:\nParis, France"]
    T2["Thought: Now I need\nFrance's population"]
    A2["Action: search\n'France population 2024'"]
    O2["Observation:\n68.4 million"]
    T3["Thought: I have\nthe answer"]
    F["Answer:\n68.4 million"]

    Q --> T1 --> A1 --> O1 --> T2 --> A2 --> O2 --> T3 --> F

    style Q fill:#1a1a2e,stroke:#ffa500,color:#fff
    style T1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style A1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style O1 fill:#1a1a2e,stroke:#808080,color:#fff
    style T2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style A2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style O2 fill:#1a1a2e,stroke:#808080,color:#fff
    style T3 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style F fill:#1a1a2e,stroke:#51cf66,color:#fff
```

ReAct ทำได้ดีกว่า CoT ล้วนในงานที่ต้องใช้ความรู้มาก เพราะมันยึด reasoning ของตัวเองกับข้อมูลจริงได้ บน HotpotQA (การตอบคำถามแบบหลายขั้น) ReAct ที่ใช้ GPT-4 ได้ exact match 35.1% เทียบกับ 29.4% ของ CoT อย่างเดียว พลังที่แท้จริงคือ ข้อผิดพลาดในการให้เหตุผลถูกแก้ไขด้วย observation ได้ โมเดลสามารถอัปเดตแผนระหว่างการทำงานได้

ReAct เป็นรากฐานของ AI agent สมัยใหม่ ทุก agent framework (LangChain, CrewAI, AutoGen) ล้วนเขียน variant ของลูป Thought-Action-Observation ไม่มากก็น้อย คุณจะได้สร้าง agent เต็มรูปแบบใน Phase 14 บทนี้ครอบคลุมเฉพาะรูปแบบของ prompting

### Structured Prompting: XML Tags, Delimiters, Headers

เมื่อ prompt ซับซ้อนขึ้น โครงสร้างจะช่วยไม่ให้โมเดลสับสนระหว่างส่วนต่างๆ มีสามแนวทาง:

**XML tags** (ใช้ได้ดีที่สุดกับ Claude และใช้ได้ดีในทุกโมเดล):
```
<context>
You are reviewing a pull request.
The codebase uses TypeScript and React.
</context>

<task>
Review the following diff for bugs, security issues, and style violations.
</task>

<diff>
{diff_content}
</diff>

<output_format>
List each issue with: file, line, severity (critical/warning/info), description.
</output_format>
```

**Markdown headers** (ใช้ได้ทั่วไป):
```
## Role
Senior security engineer at a fintech company.

## Task
Analyze this API endpoint for vulnerabilities.

## Input
{api_code}

## Rules
- Focus on OWASP Top 10
- Rate each finding: critical, high, medium, low
- Include remediation steps
```

**Delimiters** (เรียบง่ายแต่ได้ผล):
```
---INPUT---
{user_text}
---END INPUT---

---INSTRUCTIONS---
Summarize the above in 3 bullet points.
---END INSTRUCTIONS---
```

### Prompt Chaining: การแยกเป็นลำดับขั้น

งานบางอย่างซับซ้อนเกินกว่าจะใช้ prompt เดียว Prompt chaining แยกงานออกเป็นขั้นตอน โดย output ของ prompt หนึ่งจะกลายเป็น input ของ prompt ถัดไป

```mermaid
graph LR
    I["Raw Input"] --> P1["Prompt 1:\nExtract\nkey facts"]
    P1 --> O1["Facts"]
    O1 --> P2["Prompt 2:\nAnalyze\nfacts"]
    P2 --> O2["Analysis"]
    O2 --> P3["Prompt 3:\nGenerate\nrecommendation"]
    P3 --> F["Final Output"]

    style I fill:#1a1a2e,stroke:#808080,color:#fff
    style P1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style O1 fill:#1a1a2e,stroke:#ffa500,color:#fff
    style P2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style O2 fill:#1a1a2e,stroke:#ffa500,color:#fff
    style P3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#51cf66,color:#fff
```

Chaining ดีกว่า prompt เดียวด้วยเหตุผลสามข้อ:

1. **แต่ละขั้นตอนง่ายขึ้น**: โมเดลจัดการงานเดียวที่โฟกัสได้ แทนที่จะต้องรับมือทุกอย่างพร้อมกัน
2. **Output ระหว่างขั้นตรวจสอบได้**: คุณตรวจและแก้ไขระหว่างขั้นตอนได้
3. **แต่ละขั้นตอนใช้โมเดลต่างกันได้**: ใช้โมเดลราคาถูกสำหรับการดึงข้อมูล และโมเดลราคาแพงสำหรับการให้เหตุผล

### การเปรียบเทียบประสิทธิภาพ

| เทคนิค | เหมาะที่สุดสำหรับ | ความแม่นยำ GSM8K (GPT-5) | จำนวน API Call | Token Overhead | ความซับซ้อน |
|-----------|----------|------------------------|-----------|----------------|------------|
| Zero-Shot | งานง่าย | 94% | 1 | ไม่มี | น้อยมาก |
| Few-Shot | การจับคู่รูปแบบ | 96% | 1 | 200-500 token | ต่ำ |
| Zero-Shot CoT | เพิ่มการให้เหตุผลอย่างรวดเร็ว | 97% | 1 | 50-200 token | น้อยมาก |
| Few-Shot CoT | ความแม่นยำสูงสุดในการเรียกครั้งเดียว | 98% | 1 | 300-600 token | ต่ำ |
| Self-Consistency (N=5) | การให้เหตุผลที่มีความเสี่ยงสูง | 98.5% | 5 | 5 เท่าของต้นทุน token | ปานกลาง |
| Reasoning model (o4-mini) | ใช้แทน CoT ได้ทันที | 97% | 1 | ซ่อนอยู่ (2-10 เท่าภายใน) | น้อยมาก |
| Tree-of-Thought | ปัญหาการค้นหา/วางแผน | ไม่มี (74% บน Game of 24) | 10-40+ | 10-40 เท่าของต้นทุน token | สูง |
| ReAct | การให้เหตุผลที่ยึดกับความรู้ | ไม่มี (35.1% บน HotpotQA) | 3-10+ | แปรผัน | สูง |
| Prompt Chaining | งานหลายขั้นตอนที่ซับซ้อน | 96% (pipeline) | 2-5 | 2-5 เท่าของต้นทุน token | ปานกลาง |

ทางเลือกของเทคนิคขึ้นอยู่กับปัจจัยสามข้อ: ความต้องการความแม่นยำ งบประมาณ latency และระดับที่ยอมรับค่าใช้จ่ายได้ สำหรับระบบ production ส่วนใหญ่ few-shot CoT ร่วมกับ self-consistency แบบ 3 ตัวอย่างเป็นทางสำรอง ครอบคลุมได้ 90% ของกรณีการใช้งาน

```figure
few-shot-curve
```
## สร้างระบบ (Build It)

เราจะสร้างตัวแก้โจทย์คณิตศาสตร์ที่รวม few-shot prompting, chain-of-thought reasoning และ self-consistency voting เข้าเป็นไปป์ไลน์เดียว จากนั้นเราจะเพิ่ม tree-of-thought สำหรับโจทย์ที่ยาก

โค้ดฉบับเต็มอยู่ใน `code/advanced_prompting.py` ต่อไปนี้คือองค์ประกอบหลัก

### ขั้นที่ 1: ที่เก็บตัวอย่าง Few-Shot

องค์ประกอบแรกจัดการตัวอย่าง few-shot และเลือกตัวอย่างที่เกี่ยวข้องที่สุดกับโจทย์ที่กำหนด

```python
GSM8K_EXAMPLES = [
    {
        "question": "Janet's ducks lay 16 eggs per day. She eats three for breakfast every morning and bakes muffins for her friends every day with four. She sells every egg at the farmers' market for $2. How much does she make every day at the farmers' market?",
        "reasoning": "Janet's ducks lay 16 eggs per day. She eats 3 and bakes 4, using 3 + 4 = 7 eggs. So she has 16 - 7 = 9 eggs left. She sells each for $2, so she makes 9 * 2 = $18 per day.",
        "answer": "18"
    },
    ...
]
```

ตัวอย่างแต่ละตัวมีสามส่วน ได้แก่ คำถาม ห่วงโซ่การให้เหตุผล และคำตอบสุดท้าย ห่วงโซ่การให้เหตุผลคือสิ่งที่เปลี่ยนตัวอย่าง few-shot ธรรมดาให้เป็นตัวอย่าง CoT few-shot

### ขั้นที่ 2: ตัวสร้าง Prompt แบบ Chain-of-Thought

ตัวสร้าง prompt รวม system message, ตัวอย่าง few-shot ที่มีห่วงโซ่การให้เหตุผล และคำถามเป้าหมาย ให้เป็น prompt เดียว

```python
def build_cot_prompt(question, examples, num_examples=3):
    system = (
        "You are a math problem solver. "
        "For each problem, show your step-by-step reasoning, "
        "then give the final numerical answer on the last line "
        "in the format: 'The answer is [number]'."
    )

    example_text = ""
    for ex in examples[:num_examples]:
        example_text += f"Q: {ex['question']}\n"
        example_text += f"A: {ex['reasoning']} The answer is {ex['answer']}.\n\n"

    user = f"{example_text}Q: {question}\nA:"
    return system, user
```

เงื่อนไขรูปแบบ ("The answer is [number]") สำคัญมาก หากไม่มีเงื่อนไขนี้ self-consistency จะดึงและเปรียบเทียบคำตอบจากหลาย sample ไม่ได้

### ขั้นที่ 3: การโหวตแบบ Self-Consistency

สุ่ม sample เส้นทางการให้เหตุผล N เส้นทาง แล้วเลือกคำตอบที่ได้เสียงข้างมาก

```python
def self_consistency_solve(question, examples, client, model, n_samples=5):
    system, user = build_cot_prompt(question, examples)

    answers = []
    reasonings = []
    for _ in range(n_samples):
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user}
            ],
            temperature=0.7
        )
        text = response.choices[0].message.content
        reasonings.append(text)
        answer = extract_answer(text)
        if answer is not None:
            answers.append(answer)

    vote_counts = Counter(answers)
    best_answer = vote_counts.most_common(1)[0][0] if vote_counts else None
    confidence = vote_counts[best_answer] / len(answers) if best_answer else 0

    return best_answer, confidence, reasonings, vote_counts
```

Temperature 0.7 สำคัญมาก ที่ temperature 0.0 ทั้ง N sample จะเหมือนกันหมด ซึ่งทำให้วิธีนี้ไร้ประโยชน์ คุณต้องมีความสุ่มมากพอให้เกิดเส้นทางการให้เหตุผลที่หลากหลาย แต่ไม่มากจนโมเดลสร้างสิ่งที่อ่านไม่รู้เรื่อง

### ขั้นที่ 4: ตัวแก้ Tree-of-Thought

สำหรับโจทย์ที่การให้เหตุผลแบบเส้นตรงใช้ไม่ได้ ToT จะสำรวจหลายแนวทางและประเมินว่าทิศทางไหนมีแนวโน้มดีที่สุด

```python
def tree_of_thought_solve(question, client, model, breadth=3, depth=3):
    thoughts = generate_initial_thoughts(question, client, model, breadth)
    scored = [(t, evaluate_thought(t, question, client, model)) for t in thoughts]
    scored.sort(key=lambda x: x[1], reverse=True)

    for current_depth in range(1, depth):
        next_thoughts = []
        for thought, score in scored[:2]:
            extensions = extend_thought(thought, question, client, model, breadth)
            for ext in extensions:
                ext_score = evaluate_thought(ext, question, client, model)
                next_thoughts.append((ext, ext_score))
        scored = sorted(next_thoughts, key=lambda x: x[1], reverse=True)

    best_thought = scored[0][0] if scored else ""
    return extract_answer(best_thought), best_thought
```

ตัวประเมินเองก็เป็นการเรียก LLM คุณถามโมเดลว่า "ในสเกล 0.0 ถึง 1.0 เส้นทางการให้เหตุผลนี้มีแนวโน้มดีแค่ไหนสำหรับการแก้โจทย์นี้" นี่คือแนวคิดสำคัญของ ToT -- โมเดลประเมินคำตอบบางส่วนของตัวเอง

### ขั้นที่ 5: ไปป์ไลน์เต็มรูปแบบ

ไปป์ไลน์รวมทุกเทคนิคเข้าด้วยกันโดยใช้กลยุทธ์การยกระดับ

```python
def solve_with_escalation(question, examples, client, model):
    single_answer, _ = few_shot_cot_solve(question, examples, client, model)

    sc_answer, confidence, _, _ = self_consistency_solve(
        question, examples, client, model, n_samples=5
    )

    if confidence >= 0.8 and single_answer == sc_answer:
        return sc_answer, "self_consistency", confidence

    tot_answer, _ = tree_of_thought_solve(question, client, model)
    return tot_answer, "tree_of_thought", None
```

ตรรกะการยกระดับ: ลองวิธีที่ถูกที่สุดก่อน (CoT เส้นทางเดียว) เส้นทางเดียวที่เป็น deterministic ไม่มีส่วนแบ่งคะแนนโหวต ดังนั้นการตรวจคุณภาพจึงใช้ความเห็นตรงกัน: คำตอบที่ temperature 0 ต้องตรงกับคำตอบเสียงข้างมากจากเส้นทางที่ sample มา หากไม่ตรงกัน หรือหาก ความมั่นใจของ self-consistency ต่ำกว่า 0.8 (น้อยกว่า 4 ใน 5 sample ที่เห็นตรงกัน) ให้ยกระดับไปใช้ ToT วิธีนี้ช่วยสร้างสมดุลระหว่างต้นทุนและความแม่นยำ -- โจทย์ส่วนใหญ่ถูกแก้ด้วยต้นทุนต่ำ ส่วนโจทย์ยากจะได้ทรัพยากรการคำนวณมากขึ้น

## การใช้งาน (Use It)

### เทมเพลต Few-Shot Prompt

LangChain มีการรองรับ prompt template และ output parsing ในตัว ซึ่งช่วยลดความซับซ้อนของรูปแบบ few-shot และ CoT:

```python
from langchain_core.prompts import FewShotPromptTemplate, PromptTemplate
from langchain_openai import ChatOpenAI

example_prompt = PromptTemplate(
    input_variables=["question", "reasoning", "answer"],
    template="Q: {question}\nA: {reasoning} The answer is {answer}."
)

few_shot_prompt = FewShotPromptTemplate(
    examples=examples,
    example_prompt=example_prompt,
    suffix="Q: {input}\nA: Let's think step by step.",
    input_variables=["input"]
)

llm = ChatOpenAI(model="gpt-4o", temperature=0.7)
chain = few_shot_prompt | llm
result = chain.invoke({"input": "If a train travels 120 km in 2 hours..."})
```

LangChain ยังมีคลาส `ExampleSelector` สำหรับการเลือกตัวอย่างตามความคล้ายเชิงความหมาย:

```python
from langchain_core.example_selectors import SemanticSimilarityExampleSelector
from langchain_openai import OpenAIEmbeddings

selector = SemanticSimilarityExampleSelector.from_examples(
    examples,
    OpenAIEmbeddings(),
    k=3
)
```

### Prompt ที่ถูกคอมไพล์แล้ว

DSPy มองกลยุทธ์การสร้าง prompt เป็นโมดูลที่ปรับให้เหมาะสมได้ แทนที่จะเขียน CoT prompt ด้วยมือ คุณกำหนด signature แล้วให้ DSPy ปรับ prompt ให้เหมาะสมเอง:

```python
import dspy

dspy.configure(lm=dspy.LM("openai/gpt-4o", temperature=0.7))

class MathSolver(dspy.Module):
    def __init__(self):
        self.solve = dspy.ChainOfThought("question -> answer")

    def forward(self, question):
        return self.solve(question=question)

solver = MathSolver()
result = solver(question="Janet's ducks lay 16 eggs per day...")
```

`ChainOfThought` ของ DSPy เพิ่ม reasoning trace ให้โดยอัตโนมัติ `dspy.majority` ใช้เขียน self-consistency:

```python
result = dspy.majority(
    [solver(question=q) for _ in range(5)],
    field="answer"
)
```

### การเปรียบเทียบ: From-Scratch กับ Framework

| คุณสมบัติ | From-Scratch (บทเรียนนี้) | LangChain | DSPy |
|---------|--------------------------|-----------|------|
| การควบคุมรูปแบบ prompt | เต็มที่ | ใช้ template | อัตโนมัติ |
| Self-consistency | การโหวตแบบแมนนวล | แมนนวล | มีในตัว (`dspy.majority`) |
| การเลือกตัวอย่าง | ตรรกะที่เขียนเอง | `ExampleSelector` | `dspy.BootstrapFewShot` |
| Tree-of-Thought | การค้นหาแบบต้นไม้ที่เขียนเอง | chain จากชุมชน | ไม่มีในตัว |
| การปรับ prompt ให้เหมาะสม | ปรับด้วยมือซ้ำๆ | แมนนวล | การคอมไพล์อัตโนมัติ |
| เหมาะกับ | การเรียนรู้, ไปป์ไลน์แบบกำหนดเอง | เวิร์กโฟลว์มาตรฐาน | งานวิจัย, การปรับให้เหมาะสม |

## การนำไปใช้จริง (Ship It)

บทเรียนนี้สร้างผลลัพธ์สองชิ้น

**1. Reasoning Chain Prompt** (`outputs/prompt-reasoning-chain.md`): prompt template สำหรับ few-shot CoT ร่วมกับ self-consistency ที่พร้อมใช้งานจริง ใส่ตัวอย่างและโดเมนปัญหาของคุณลงไปได้เลย

**2. CoT Pattern Selection Skill** (`outputs/skill-cot-patterns.md`): กรอบการตัดสินใจสำหรับเลือกเทคนิคการให้เหตุผลที่เหมาะสม โดยพิจารณาจากประเภทของงาน ข้อกำหนดด้านความแม่นยำ และข้อจำกัดด้านต้นทุน

## แบบฝึกหัด (Exercises)

1. **วัดช่องว่าง**: หยิบโจทย์ GSM8K มา 10 ข้อ แก้แต่ละข้อด้วย zero-shot, few-shot, zero-shot CoT และ few-shot CoT บันทึกความแม่นยำของแต่ละวิธี เทคนิคไหนช่วยเพิ่มประสิทธิภาพให้โมเดลของคุณมากที่สุด

2. **การทดลองการเลือกตัวอย่าง**: ใช้โจทย์ 10 ข้อเดิม เปรียบเทียบการเลือกตัวอย่างแบบสุ่มกับตัวอย่างที่คัดเลือกด้วยมือและคล้ายกัน วัดผลต่างของความแม่นยำ คุณภาพของตัวอย่างจะสำคัญกว่าจำนวนตัวอย่างตั้งแต่จุดไหน

3. **เส้นโค้งต้นทุนของ self-consistency**: รัน self-consistency ด้วย N=1, 3, 5, 7, 10 กับโจทย์ GSM8K 20 ข้อ พล็อตความแม่นยำเทียบกับต้นทุน (จำนวน token ทั้งหมด) จุดหักของเส้นโค้งอยู่ที่ไหนสำหรับโมเดลของคุณ

4. **สร้าง ReAct loop**: ขยายไปป์ไลน์ด้วยเครื่องมือเครื่องคิดเลข เมื่อโมเดลสร้างนิพจน์คณิตศาสตร์ ให้รันด้วย `eval()` ของ Python (ใน sandbox) แล้วป้อนผลลัพธ์กลับไปให้โมเดล วัดว่าการให้เหตุผลที่อิงเครื่องมือดีกว่า CoT ล้วนหรือไม่

5. **ToT สำหรับงานสร้างสรรค์**: ปรับตัวแก้ Tree-of-Thought ให้ใช้กับงานเขียนเชิงสร้างสรรค์: "เขียนเรื่องสั้น 6 คำที่ทั้งตลกและเศร้า" ใช้ LLM เป็นตัวประเมิน การสำรวจแบบแตกกิ่งให้ผลงานสร้างสรรค์ที่ดีกว่าการสร้างครั้งเดียวหรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|----------------------|
| Few-shot prompting | "ให้ตัวอย่างสักหน่อย" | การใส่ตัวอย่าง input-output ลงใน prompt เพื่อกำหนดรูปแบบและพฤติกรรมของ output ของโมเดล |
| Chain-of-Thought | "ให้มันคิดทีละขั้นตอน" | การกระตุ้นให้เกิด reasoning token ระหว่างทาง ซึ่งขยายการคำนวณที่มีประสิทธิผลของโมเดลก่อนให้คำตอบสุดท้าย |
| Self-Consistency | "รันหลายรอบ" | การ sample เส้นทางการให้เหตุผลที่หลากหลาย N เส้นทางที่ temperature > 0 แล้วเลือกคำตอบสุดท้ายที่พบบ่อยที่สุดด้วยการโหวตเสียงข้างมาก |
| Tree-of-Thought | "ให้มันสำรวจตัวเลือก" | การค้นหาอย่างมีโครงสร้างบนกิ่งการให้เหตุผล โดยประเมินคำตอบบางส่วนแต่ละส่วน และขยายเฉพาะเส้นทางที่มีแนวโน้มดี |
| ReAct | "คิด + ใช้เครื่องมือ" | การสลับ reasoning trace กับการกระทำภายนอก (ค้นหา คำนวณ เรียก API) ใน loop แบบ Thought-Action-Observation |
| Prompt chaining | "แบ่งเป็นขั้นตอน" | การแยกงานซับซ้อนออกเป็น prompt ที่เรียงลำดับกัน โดย output ของแต่ละขั้นจะเป็น input ของขั้นถัดไป |
| Zero-shot CoT | "แค่เติม 'think step by step'" | การเพิ่มวลีกระตุ้นการให้เหตุผลลงใน prompt โดยไม่มีตัวอย่างใดๆ อาศัยความสามารถในการให้เหตุผลแฝงของโมเดล |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [Chain-of-Thought Prompting Elicits Reasoning in Large Language Models](https://arxiv.org/abs/2201.11903) -- Wei et al. 2022 บทความ CoT ต้นฉบับจาก Google Brain อ่านหัวข้อ 2-3 เพื่อดูผลลัพธ์หลัก
- [Self-Consistency Improves Chain of Thought Reasoning in Language Models](https://arxiv.org/abs/2203.11171) -- Wang et al. 2023 บทความเรื่อง self-consistency ดูตาราง 1 มีตัวเลขทั้งหมดที่คุณต้องใช้
- [Tree of Thoughts: Deliberate Problem Solving with Large Language Models](https://arxiv.org/abs/2305.10601) -- Yao et al. 2023 บทความ ToT ผลการทดลอง Game of 24 ในหัวข้อ 4 เป็นไฮไลต์
- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629) -- Yao et al. 2022 รากฐานของ AI agent ยุคใหม่ หัวข้อ 3 อธิบาย loop แบบ Thought-Action-Observation
- [Large Language Models are Zero-Shot Reasoners](https://arxiv.org/abs/2205.11916) -- Kojima et al. 2022 บทความ "Let's think step by step" แม้จะเรียบง่ายแต่ได้ผลดีอย่างน่าประหลาดใจ
- [DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines](https://arxiv.org/abs/2310.03714) -- Khattab et al. 2023 มองการสร้าง prompt เป็นปัญหาการคอมไพล์ อ่านเมื่อคุณอยากก้าวข้ามการทำ prompt engineering แบบแมนนวล
- [OpenAI — Reasoning models guide](https://platform.openai.com/docs/guides/reasoning) -- แนวทางจากผู้ให้บริการเกี่ยวกับเวลาที่ chain-of-thought กลายเป็นโหมด "reasoning" ภายในที่คิดราคาตาม token แทนที่จะเป็นเทคนิค prompt ธรรมดา
- [Lightman et al., "Let's Verify Step by Step" (2023)](https://arxiv.org/abs/2305.20050) -- process reward model (PRM) ที่ให้คะแนนแต่ละขั้นของ chain ซึ่งเป็นสัญญาณการกำกับการให้เหตุผลที่ดีกว่ารางวัลที่ดูเฉพาะผลลัพธ์สุดท้าย
- [Snell et al., "Scaling LLM Test-Time Compute Optimally" (2024)](https://arxiv.org/abs/2408.03314) -- การศึกษาเชิงระบบเรื่องความยาวของ CoT การ sample แบบ self-consistency และ MCTS ซึ่งเป็นจุดที่ "think step by step" ถูกนำไปใช้เมื่อความแม่นยำสำคัญกว่าความหน่วง
