# Token และ Positional Embeddings (Token and Positional Embeddings)

> ID เป็นจำนวนเต็ม แต่โมเดลต้องการเวกเตอร์ มีตาราง lookup สองตารางคั่นกลางระหว่างสองอย่างนี้ และการเลือกตาราง positional จะกำหนดว่าโมเดลเรียนรู้อะไรได้บ้าง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 04 lessons, Phase 07 transformer lessons, Lessons 30 and 31 of this phase
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- เขียนตาราง lookup ของ token embedding ที่แมป vocabulary ID ไปเป็นเวกเตอร์หนาแน่น (dense vector)
- เขียนตาราง lookup ของ learned positional embedding ที่ค้นตามตำแหน่ง
- เขียน fixed sinusoidal positional embedding ที่ค้นตามตำแหน่ง โดยไม่มี parameter
- รวม token embedding และ positional embedding เข้าด้วยกันเป็น input เดียวสำหรับ transformer block
- เปรียบเทียบ learned embedding กับ sinusoidal embedding ในเรื่องการ generalize ตามความยาวและจำนวน parameter

```figure
cc-embedding-lookup
```

## กรอบของเนื้อหา (The frame)

การที่โมเดลได้พบกับ token ID เป็นครั้งแรกคือการค้นหาแถว (row lookup) ในเมทริกซ์ token embedding เมทริกซ์นี้มีหนึ่งแถวต่อ vocabulary ID และหนึ่งคอลัมน์ต่อ model dimension การค้นหาจะคืนเวกเตอร์ที่ส่วนที่เหลือของโมเดลถือว่าเป็นความหมายของ ID นั้น Backprop จะอัปเดตเฉพาะแถวที่ถูกใช้ในการ forward pass ตลอดการเทรน รูปทรงเรขาคณิตของแถวเหล่านั้นจะเรียนรู้ที่จะเข้ารหัสความคล้ายคลึงผ่านทิศทาง

Token ID เพียงอย่างเดียวไม่มีลำดับ โมเดลจึงต้องการสัญญาณอีกชนิดหนึ่งที่บอกว่าตำแหน่งที่หนึ่งต่างจากตำแหน่งที่สิบเจ็ด ตัวเลือกหลักสองแบบสำหรับสัญญาณนี้คือ learned positional embedding (ตาราง lookup ตารางที่สอง มีหนึ่งแถวต่อตำแหน่ง) และ fixed sinusoidal positional embedding (สูตรทางคณิตศาสตร์ที่ไม่มี parameter) การเลือกนี้มีผลตามมา ตาราง learned เป็น parameter และถูกจำกัดด้วยความยาว context สูงสุดที่โมเดลถูกเทรนมา ส่วนตาราง sinusoidal ในทางทฤษฎีไม่มี parameter และสูตรขยายไปถึงตำแหน่งใดก็ได้ แต่ `SinusoidalPositionalEmbedding` ในบทเรียนนี้คำนวณตารางแบบคงที่ไว้ล่วงหน้าที่ `max_context_length` และ `forward` ของมันจะเกินขอบเขตนั้น ดังนั้นทั้งสองโมดูลจึงบังคับใช้ความยาว context สูงสุดในที่นี้ โมเดลอาจยังทำงานได้ไม่ดีเมื่อเกินความยาวตอนเทรน แม้ตารางจะใหญ่พอให้ค้นหาได้ก็ตาม

บทเรียนนี้สร้างทั้งสองแบบและรวมเข้ากับ token embedding เป็น input เดียวสำหรับ attention block ของบทเรียนถัดไป

## สัญญาของรูปทรง (shape contract) (The shape contract)

Input ของขั้น embedding คือชุดของ token ID ที่มีรูปทรง `(B, T)` Output คือ tensor ที่มีรูปทรง `(B, T, D)` โดยที่ `D` คือ model dimension ทุก batch element มี context length เท่ากันคือ `T` ทุกตำแหน่งมี vector dimension เท่ากันคือ `D`

```mermaid
flowchart LR
    A["(B, T) token ids"] --> B[token embedding lookup]
    B --> C["(B, T, D) token vectors"]
    A --> D[position broadcast 0..T-1]
    D --> E[positional embedding lookup]
    E --> F["(B, T, D) position vectors"]
    C --> G[elementwise sum]
    F --> G
    G --> H["(B, T, D) input to attention"]
```

การประกอบเข้าด้วยกันเป็นการบวก ไม่ใช่การต่อกัน (concatenation) การบวกทำให้ `D` คงที่ตลอดทั้งเครือข่าย และให้โมเดลตัดสินใจเป็นรายฟีเจอร์ได้ว่าในแต่ละ layer ความหมายของ token หรือตำแหน่งจะมีอิทธิพลมากกว่ากัน

## เมทริกซ์ token embedding (The token embedding matrix)

Token embedding คือ parameter tensor ที่มีรูปทรง `(V, D)` โดยที่ `V` คือขนาด vocabulary PyTorch เปิดเผยมันเป็น `nn.Embedding(V, D)` ตอนเริ่มต้น ค่าในเมทริกซ์จะถูกสุ่มจาก Gaussian ขนาดเล็ก โดยทั่วไปมี mean เป็นศูนย์และ standard deviation ประมาณ `0.02` สำหรับโมเดลขนาด transformer ค่า init ที่แน่นอนสำคัญน้อยกว่าการที่มันคงเส้นคงวาข้ามการรันแต่ละครั้ง

Forward pass คือการ indexing เพียงครั้งเดียว PyTorch แมป ID ชนิด int64 จำนวน `(B, T)` ตัวไปเป็น float จำนวน `(B, T, D)` ตัวด้วยการดึงแถวออกมา ส่วน backward pass จะสะสม gradient เฉพาะในแถวที่ถูกแตะต้องใน forward pass แถวสองแถวที่ไม่เคยปรากฏใน batch จะได้รับ gradient เป็นศูนย์ในขั้นนั้น

รายละเอียดที่ละเอียดอ่อนคือ token embedding กับ output projection ที่อยู่ท้ายโมเดลมักใช้น้ำหนักร่วมกัน (weight tying) เมื่อเป็นเช่นนั้น ทุก backward pass จะแตะทุกแถวของ embedding ผ่านฝั่ง output บทเรียนนี้แยกทั้งสองเป็นโมดูลแยกกัน แต่ในโมเดลเต็มรูปแบบ เมทริกซ์เดียวกันสามารถทำหน้าที่ทั้งสองบทบาทได้

## learned positional embedding (The learned positional embedding)

Learned positional embedding คือ `nn.Embedding` ตัวที่สองที่มีรูปทรง `(max_context_length, D)` การค้นหาจะใช้ position ID `0, 1, 2, ..., T-1` เป็นคีย์ Forward pass จะกระจาย position vector นั้นไปตามมิติ batch

ข้อเสียของตาราง learned คือไม่สามารถค้นที่ตำแหน่ง `T` ได้ หากโมเดลถูกเทรนมาถึงตำแหน่ง `T-1` เท่านั้น เพราะแถวนั้นไม่มีอยู่จริง โมเดล decoder-only ระดับ production ที่ใช้แนวทางนี้จะฝังความยาว context สูงสุดลงในสถาปัตยกรรม และปฏิเสธที่จะประมวลผล input ที่ยาวกว่านั้น

## sinusoidal positional embedding (The sinusoidal positional embedding)

Sinusoidal positional embedding คือฟังก์ชันที่แปลงตำแหน่งไปเป็นเวกเตอร์ ตำแหน่ง `p` และฟีเจอร์ `i` ให้ค่าออกมาเป็น

```python
angle = p / (10000 ** (2 * (i // 2) / D))
emb[p, 2k]     = sin(angle)
emb[p, 2k + 1] = cos(angle)
```

ฟังก์ชันนี้ไม่มี parameter ทุกตำแหน่งมีเวกเตอร์ที่ไม่ซ้ำกัน ความยาวคลื่น (wavelength) เปลี่ยนแปลงแบบเรขาคณิตข้ามมิติของฟีเจอร์ มิติต่ำมีความยาวคลื่นสั้นที่สุดและเข้ารหัสตำแหน่งละเอียด มิติสูงมีความยาวคลื่นยาวที่สุดและเข้ารหัสตำแหน่งหยาบ

คุณสมบัติที่ตามมาจากการเลือก `sin` และ `cos` ร่วมกันคือ เวกเตอร์ที่ตำแหน่ง `p + k` เป็นฟังก์ชันเชิงเส้นของเวกเตอร์ที่ตำแหน่ง `p` ซึ่งทำให้ attention layer เรียนรู้ออฟเซ็ตของตำแหน่งสัมพัทธ์ได้ง่าย โมเดลไม่จำเป็นต้องมี parameter แยกเพื่อแสดงความหมายของ "มองย้อนหลังห้า token"

บทเรียนคำนวณตารางทั้งหมดของ sinusoidal ครั้งเดียวตอนสร้างออบเจกต์ และค้นจากตารางนั้นตอนเวลา forward

## การประกอบเข้าด้วยกัน (The composition)

Input pipeline ทำสามอย่างตามลำดับ อ่าน token ID ค้นหา token vector แล้วบวกด้วย positional vector จากนั้นคืนผลรวม

```mermaid
sequenceDiagram
    participant Caller
    participant Layer
    participant TokEmb
    participant PosEmb
    Caller->>Layer: forward(ids of shape (B, T))
    Layer->>TokEmb: ids -> (B, T, D)
    Layer->>PosEmb: 0..T-1 -> (T, D)
    Layer->>Layer: tok + pos (broadcast across B)
    Layer->>Caller: (B, T, D)
```

การ broadcast ในขั้นการบวกจะทำซ้ำ tensor ของ positional `(T, D)` ไปตามมิติ batch PyTorch จัดการให้อัตโนมัติ เพราะ positional tensor มีรูปทรง `(1, T, D)` หลังจาก unsqueeze

## การวิเคราะห์เชิงเปรียบเทียบ (Contrastive analysis)

บทเรียนรันทั้งสองแบบบน input เดียวกันและพิมพ์การวินิจฉัยสองอย่าง

อย่างแรกคือจำนวน parameter Variant แบบ learned เพิ่ม parameter จำนวน `max_context_length * D` ไว้บน token embedding ส่วน variant แบบ sinusoidal เพิ่มเป็นศูนย์

อย่างที่สองคือ cosine similarity ระหว่าง embedding ของตำแหน่งที่อยู่ติดกัน Variant แบบ sinusoidal มีการลดลงที่เรียบและคาดเดาได้ เพราะฟังก์ชันต่อเนื่อง ส่วน variant แบบ learned ตอนเริ่มต้นมี similarity ที่เกือบเป็นการสุ่ม เพราะแถวถูกสุ่มแยกจากกัน หลังการเทรน variant แบบ learned มักพัฒนาโครงสร้างที่เรียบคล้ายกัน แต่ต้องค้นพบโครงสร้างนั้นจากข้อมูลเอง

## สิ่งที่บทเรียนนี้ไม่ได้ทำ (What this lesson does not do)

บทเรียนนี้ไม่ได้สร้าง rotary positional encoding (RoPE) หรือ ALiBi ซึ่งเป็นทางเลือกสมัยใหม่ใน transformer ระดับ production ทั้งสองแบบใช้สัญญาสถาปัตยกรรม (shape contract) เดียวกันกับ embedding ที่นี่ (ใช้การแปลงที่ขึ้นกับตำแหน่งกับเวกเตอร์ที่มีรูปทรง `(B, T, D)`) แต่ใช้ในขั้น attention projection แทนที่จะใช้ที่ input บทเรียนถัดไปสร้าง attention block และหนึ่งในส่วนเสริมคือการรวม rotary เข้ากับ query-key projection ตรงนั้น

บทเรียนนี้ไม่ได้เทรน embedding การเทรนต้องมี loss ซึ่งต้องมี output ของโมเดล ซึ่งต้องมี attention และ LM head นั่นคือบทเรียนถัดไปและบทเรียนที่ตามมา

## วิธีอ่านโค้ด (How to read the code)

`main.py` กำหนดโมดูลสามตัว `TokenEmbedding` ห่อหุ้ม `nn.Embedding(V, D)` `LearnedPositionalEmbedding` ห่อหุ้ม `nn.Embedding(L, D)` `SinusoidalPositionalEmbedding` คำนวณตารางไว้ล่วงหน้าและเปิดเผยเป็น buffer ส่วน `EmbeddingComposer` เชื่อม token embedding และ positional embedding เข้าด้วยกัน เดโมที่ท้ายไฟล์จะพิมพ์รูปทรง จำนวน parameter และการวินิจฉัย similarity ของตำแหน่งข้างเคียง ส่วน tests ใน `code/tests/test_embeddings.py` ตรวจสอบรูปทรง พฤติกรรม broadcast จำนวน parameter และสูตร sinusoidal

รันเดโมก่อน จากนั้นเปลี่ยน model dimension `D` จาก 64 เป็น 32 แล้วสังเกตว่าแถบความยาวคลื่นของ sinusoidal เปลี่ยนไปอย่างไร
