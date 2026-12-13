# กลไก Multi-Head Self-Attention

> การโปรเจกต์เชิงเส้นครั้งเดียว มองสามมุม H หัวขนานกัน และ mask หนึ่งตัว คือบล็อก attention ตามที่โมเดลใช้งานจริง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 04 lessons, Phase 07 transformer lessons, Lessons 30 through 32 of this phase
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- เขียนการโปรเจกต์ Query/Key/Value แบบ batch เป็น linear layer เดียวที่แบ่งออกเป็น H หัว
- คำนวณ scaled dot-product attention ด้วยการ normalize และการจัดการ dtype ที่ถูกต้อง
- ใช้ causal mask ที่ป้องกันไม่ให้แต่ละตำแหน่งไปดู position ในอนาคต
- ตรวจ attention weight ของแต่ละหัวสำหรับ input คงที่ และวิเคราะห์ว่าแต่ละหัวกำลังดูอะไร
- เทรนบล็อก attention ขนาดเล็กบนงาน toy และดู loss ลดลงขณะที่แต่ละหัวเริ่มเชี่ยวชาญเฉพาะด้าน

```figure
cap-multihead-attention
```

## ภาพรวม (The frame)

Attention คือฟังก์ชันที่ทำให้ representation ของ token หนึ่งดึงข้อมูลจาก token อื่นในลำดับเดียวกันมาใช้ Self-attention หมายความว่า query, key และ value ถูกคำนวณมาจาก input เดียวกันทั้งหมด Multi-head หมายความว่าการโปรเจกต์ถูกแบ่งออกเป็นปัญหา attention ขนาน H ชุด แล้ว output ของแต่ละชุดจะถูกต่อกันและโปรเจกต์กลับมาอีกครั้ง

รูปแบบการ implement ที่มีประสิทธิภาพคือใช้ linear layer เดียวที่โปรเจกต์จาก `D` ไปเป็น `3 * D` แล้วหั่นออกเป็นสามมุม จากนั้น reshape เป็น H หัว ขนาดหัวละ `D // H` การ matmul, softmax และการรวมแบบถ่วงน้ำหนักทำเป็น tensor operation แบบ batch เพื่อให้ทุกหัวทำงานขนานกันบน accelerator

บทเรียนนี้สร้างบล็อกดังกล่าว และเพิ่ม causal mask เพื่อให้โค้ดเดียวกันทำงานเป็น attention layer ของโมเดลภาษาแบบ decoder-only ได้ บทเรียนถัดไปจะซ้อนบล็อกนี้ให้เป็น transformer เต็มรูปแบบ และบทเรียนหลังจากนั้นจะเทรนมัน

## ข้อกำหนดของ shape (The shape contract)

input คือ `(B, T, D)` output คือ `(B, T, D)` mask คือ `(T, T)` หรือ broadcast ไปเป็นรูปนั้นได้ ภายในบล็อก tensor ระหว่างทางมี shape `(B, H, T, d_head)` โดยที่ `d_head = D // H` เงื่อนไขคือ `D % H == 0`

```mermaid
flowchart LR
    A["(B, T, D) input"] --> B[Linear D -> 3D]
    B --> C["split into Q, K, V"]
    C --> D["reshape to (B, H, T, d_head)"]
    D --> E["scores = Q @ K.T / sqrt(d_head)"]
    E --> F[apply causal mask]
    F --> G[softmax over keys]
    G --> H["context = weights @ V"]
    H --> I["reshape to (B, T, D)"]
    I --> J[output Linear D -> D]
    J --> K["(B, T, D) output"]
```

linear layer สองตัว (การโปรเจกต์ QKV และการโปรเจกต์ output) คือพารามิเตอร์เพียงอย่างเดียวในบล็อกนี้ mask, softmax, matmul และ reshape ทั้งหมดไม่มีพารามิเตอร์

## การแบ่ง QKV (The QKV split)

การ implement แบบตรงไปตรงมามี linear layer สามตัวแยกกันสำหรับ Q, K และ V ส่วนแบบที่มีประสิทธิภาพมี layer เดียวที่ให้ output เป็น `3 * D` feature แล้วแบ่งผลลัพธ์ ทั้งสองแบบเทียบเท่ากันทางคณิตศาสตร์ เพราะการคูณเมทริกซ์สามครั้งด้วยน้ำหนัก `(D, D)` เท่ากับการคูณเมทริกซ์ครั้งเดียวด้วยน้ำหนัก `(3D, D)` ที่นำมาต่อกันจากสามตัวนั้น

แบบที่มีประสิทธิภาพเร็วกว่าเพราะ accelerator เรียก matmul เพียงครั้งเดียวแทนที่จะเป็นสามครั้ง นอกจากนี้ยัง initialize ได้ง่ายกว่า เพราะเมทริกซ์ย่อยทั้งสามอยู่ใน parameter tensor เดียวกัน และสามารถ initialize พร้อมกันได้

## การ reshape เป็นหัว (The head reshape)

หลังการแบ่ง Q, K, V แต่ละตัวมี shape เป็น `(B, T, D)` เพื่อเปลี่ยนสิ่งนี้ให้เป็นปัญหา attention H ชุดขนานกัน เราจะ reshape เป็น `(B, T, H, d_head)` แล้ว transpose เป็น `(B, H, T, d_head)` มิตินของหัวจะอยู่ติดกับมิติ batch ทำให้ PyTorch มองการคำนวณ attention ของแต่ละหัวเป็น operation แบบ batch ข้าม `B * H` instance ที่เป็นอิสระต่อกัน

มิติ d_head ยังคงอยู่ท้ายสุด เพื่อให้ score matmul `Q @ K.transpose(-2, -1)` ทำ contraction บนมิตินั้น ผลลัพธ์คือ attention score ของแต่ละหัว `(B, H, T, T)`

## การ scale (Scaling)

score จะถูกหารด้วย `sqrt(d_head)` ก่อนเข้า softmax ถ้าไม่ scale ผลคูณภายในจะโตขึ้นเมื่อ `d_head` โตขึ้น และดัน softmax ไปสู่สภาวะที่ entry เดียวได้น้ำหนักเกือบทั้งหมด ส่วนที่เหลือมีค่าน้อยจนแทบเป็นศูนย์ ในสภาวะนั้น gradient เล็กมากและการเรียนรู้จะหยุดชะงัก การหารด้วย `sqrt(d_head)` ช่วยให้ variance ของ score คงที่โดยประมาณไม่ว่าขนาดหัวจะเท่าไร

## causal mask (The causal mask)

โมเดลภาษาแบบ decoder-only จะพิจารณาได้เฉพาะอดีตเมื่อทำนาย token ถัดไป mask ทำหน้าที่บังคับเรื่องนี้ กล่าวคือก่อน softmax ทุก entry เหนือ diagonal ของ score matrix `(T, T)` จะถูกแทนที่ด้วยค่าลบอนันต์ หลัง softmax ตำแหน่งเหล่านั้นจะได้น้ำหนักเป็นศูนย์

```mermaid
sequenceDiagram
    participant Q
    participant K
    participant Scores
    participant Mask
    participant Softmax
    participant V
    Q->>Scores: Q @ K.T (B, H, T, T)
    Scores->>Scores: divide by sqrt(d_head)
    Mask->>Scores: set upper triangle to -inf
    Scores->>Softmax: row-wise softmax over keys
    Softmax->>V: weights @ V -> (B, H, T, d_head)
```

เราลงทะเบียน mask เป็น buffer ตอนสร้าง object เพื่อให้อยู่บน device เดียวกับโมเดล และไม่เป็นส่วนหนึ่งของ gradient graph mask ครอบคลุมความยาว context สูงสุดที่บล็อกจะเจอ ตอน forward เราจะหั่นมุมบนซ้ายขนาด `(T, T)` ออกมาใช้

## การโปรเจกต์ output (The output projection)

หลังจากได้ context vector ของแต่ละหัว `(B, H, T, d_head)` เราจะ transpose กลับเป็น `(B, T, H, d_head)` reshape เป็น `(B, T, D)` แล้วใช้ linear projection `(D, D)` ตัวสุดท้าย การโปรเจกต์ output ทำให้โมเดลผสมข้อมูลระหว่างหัวได้ ถ้าไม่มีขั้นนี้ หัวทั้ง H จะรวมกันได้ก็ต่อเมื่อผ่าน layer ถัดไป ซึ่งทำให้บล็อกถูกจำกัดโดยไม่จำเป็น

## การตรวจ attention weight (Attention weight inspection)

บทเรียนนี้เปิดเผย flag `return_weights=True` ใน forward pass เมื่อเปิดใช้ บล็อกจะคืน attention weight ของแต่ละหัวที่มี shape `(B, H, T, T)` พร้อม output ตัว demo จะพิมพ์ heatmap ของ weight ของหัวหนึ่งบน input ที่สั้น เพื่อให้คุณเห็นโครงสร้างสามเหลี่ยมของ causal และการให้ความสนใจของแต่ละตำแหน่ง

ในโมเดลที่เทรนแล้ว หัวต่างกันจะเรียนรู้รูปแบบที่ต่างกัน บางหัวดู token ก่อนหน้าโดยตรง บางหัวดูจุดเริ่มต้นของลำดับ บางหัวกระจาย attention เกือบเท่ากันทุกตำแหน่ง hook สำหรับการตรวจนี้คือจุดเริ่มต้นของงาน interpretability

## demo การเทรน (The training demo)

demo ที่ท้ายของ `main.py` เชื่อมบล็อก attention เข้ากับ LM head ขนาดเล็ก แล้วเทรนทั้งหมดบนงาน repeat แต่ละแถวของ input คือ id แบบสุ่มหนึ่งตัวที่ถูกทำซ้ำตลอด context เป้าหมายคือ input ที่เลื่อนไปหนึ่งตำแหน่ง ดังนั้นโมเดลต้องเรียนรู้ว่า token ถัดไปคือ token เดียวกับ token ก่อนหน้า loss คือ cross-entropy เมื่อกำหนด H=4, D=32, T=12 และ vocabulary ขนาด 64 loss จะลดจากค่าสุ่ม (ประมาณ `log(64) ~ 4.16`) เหลือต่ำกว่า `1.0` อย่างมากภายในสาม epoch บน CPU

เป้าหมายของ demo ไม่ใช่การเทรนโมเดลที่มีประโยชน์ แต่เพื่อยืนยันว่า gradient ไหลผ่านทุกส่วนของบล็อก และหัวต่างๆ เรียนรู้บางอย่างได้จริงในปัญหาที่คำตอบชัดเจน

## บทเรียนนี้ไม่ทำอะไรบ้าง (What this lesson does not do)

บทเรียนนี้ไม่เพิ่มบล็อก feed-forward โดย transformer layer ในโมเดลจริงประกอบด้วย attention ตามด้วย MLP สองชั้นที่มี residual connection และ layer norm ครอบแต่ละส่วน บทเรียนถัดไปจะเพิ่มส่วนเหล่านั้น

บทเรียนนี้ไม่ implement rotary หรือ ALiBi positional encoding ทั้งสองแบบถูกใช้ที่ขั้นตอนการโปรเจกต์ QKV ในบล็อกเดียวกัน แต่เป็นหน่วยการสอนแยกต่างหาก บล็อกที่สร้างที่นี่เข้ากันได้กับทั้งสองแบบ โดยแปลง Q และ K ก่อนการ matmul

บทเรียนนี้ไม่ implement KV cache สำหรับ inference การ cache key และ value ข้าม forward pass คือ optimization ที่ทำให้การ decode แบบ autoregressive เร็วขึ้น มันเปลี่ยน shape contract ของ tensor K และ V แต่ไม่เปลี่ยนของ Q และควรอยู่ในบทเรียนเรื่อง inference

## วิธีอ่านโค้ด (How to read the code)

`main.py` กำหนด `MultiHeadSelfAttention` class นี้เก็บ linear layer สองตัวและ registered mask buffer ตัว forward pass ทำการโปรเจกต์, reshape, คำนวณ score, mask, softmax, ถ่วงน้ำหนัก, reshape และโปรเจกต์อีกครั้ง demo ท้ายไฟล์สร้างโมเดลขนาดเล็กที่ครอบ attention ด้วย token embedding, positional embedding และ LM head แล้วเทรนบนงาน copy สามรอบ จากนั้นพิมพ์กราฟ loss และ heatmap attention ของแต่ละหัว เทสต์ใน `code/tests/test_attention.py` ตรวจสอบ shape contract, คุณสมบัติ causality, คุณสมบัติ softmax, คุณสมบัติการแบ่งหัว และการไหลของ gradient

รัน demo จากนั้นเพิ่ม `n_heads` จาก 4 เป็น 8 (โดยคง `d_model=32` ไว้ ดังนั้น `d_head=4`) แล้วดูว่า heatmap เปลี่ยนไปอย่างไร
