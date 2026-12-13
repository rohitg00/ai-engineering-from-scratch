# BPE Tokenizer จากศูนย์ (BPE Tokenizer From Scratch)

> ข้อมูลเข้าเป็นไบต์ ออกมาเป็น id และแปลง id กลับเป็นไบต์เดิม สร้าง tokenizer ที่โมเดลข้อความสมัยใหม่ทุกตัวยังเริ่มต้นจากตัวนี้

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 04 lessons, Phase 07 transformer lessons
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)
- เทรน vocabulary แบบ Byte-Pair Encoding จาก corpus ข้อความดิบ โดยรวมคู่ symbol ที่อยู่ติดกันและปรากฏบ่อยที่สุดซ้ำไปเรื่อย ๆ
- เขียน merge table ที่ให้ผลลัพธ์แน่นอนเสมอ และนำไปใช้กับข้อความใหม่เพื่อให้ได้ลำดับ id ของ subword
- แปลง input UTF-8 ใด ๆ เป็น id แล้วแปลงกลับเป็นข้อความเดิมโดยไม่สูญเสียข้อมูล
- สงวนและป้องกัน special token (`<|endoftext|>`, `<|pad|>`) ไม่ให้หายไประหว่างการเทรนและการ decode
- อธิบายได้ว่าทำไม alphabet ระดับไบต์จึงเป็นพื้นฐานที่เหมาะสมสำหรับ tokenizer แบบใช้งานทั่วไป

```figure
cap-bpe-merge
```

## ภาพรวม (The frame)

โมเดลภาษาไม่เคยเห็นข้อความ มันเห็นแต่จำนวนเต็ม การแปลงจาก string เป็นลิสต์ของจำนวนเต็มและแปลงกลับคือหน้าที่ของ tokenizer ถ้าชั้นนี้ผิด loss curve ทุกเส้นในการเทรนจะกำลังวัดสิ่งที่ผิด

ตระกูล subword tokenizer ที่ครองตลาดสำหรับโมเดลข้อความทั่วไปคือ Byte-Pair Encoding แนวคิดนี้ไม่ซับซ้อน เริ่มจาก alphabet ที่รู้จักอยู่แล้ว หาคู่ symbol ที่อยู่ติดกันและปรากฏบ่อยที่สุดใน corpus สำหรับเทรน รวมคู่นั้นเป็น symbol ใหม่ แล้วทำซ้ำจนกว่า vocabulary จะถึงขนาดเป้าหมาย การ encode ข้อความใหม่ใช้ merge list ชุดเดิมตามลำดับเดิม

เราจะสร้างตัวแปรระดับไบต์ alphabet คือไบต์ดิบ 256 ตัว ไม่ใช่ Unicode code point ตัวเลือกนี้ทำให้ tokenizer รับ input UTF-8 ใดก็ได้ โดยไม่ต้องพึ่ง unknown token

## ไปป์ไลน์ (The pipeline)

```mermaid
flowchart LR
    A[raw corpus text] --> B[byte split per word]
    B --> C[count adjacent pair frequencies]
    C --> D{pair table empty?}
    D -- no --> E[merge most frequent pair]
    E --> F[append merge to merge table]
    F --> G[grow vocabulary by one id]
    G --> C
    D -- yes --> H[final vocab + merges]
    H --> I[encode new text]
    H --> J[decode ids back to bytes]
```

ฝั่งการเทรนและฝั่ง inference ใช้ merge table ร่วมกัน การใช้ร่วมกันนี้คือข้อตกลงสำคัญ ถ้าเปลี่ยนลำดับ merge ตอน inference คุณจะ decode ได้ลำดับ id ที่ต่างออกไป

## Byte alphabet (The byte alphabet)

id 256 ตัวแรกถูกสงวนไว้สำหรับไบต์ดิบตั้งแต่ 0x00 ถึง 0xFF ซึ่งรับประกันว่าทุก string ที่ป้อนเข้ามาสามารถแทนได้ด้วย vocabulary ก่อนที่จะมีการ merge ใด ๆ หลังบล็อกของไบต์ เราสงวนช่วงเล็ก ๆ ไว้สำหรับ special token ลูปการเทรนจะไม่เสนอ id เหล่านี้เป็นเป้าหมายของการ merge เพราะเรากันออกจากสตรีมที่ผ่าน pretokenize ทั้งหมดตั้งแต่แรก

pretokenizer แบ่ง corpus ตามขอบเขตของช่องว่างและเครื่องหมายวรรคตอนก่อนที่การเทรนจะเริ่ม ถ้าไม่แบ่งแบบนี้ ขั้นตอน merge ของ BPE จะเรียนรู้ merge ที่ข้ามขอบเขตคำอย่างเพลิดเพลิน และ vocabulary จะเต็มไปด้วยวลีทั่วไปทั้งประโยค เมื่อมีการแบ่ง merge จะอยู่ภายในคำ และผลลัพธ์จะ generalize ได้ดีกว่า

## ลูปการเทรน (The training loop)

ในแต่ละขั้นตอนการเทรน ลูปทำสามอย่าง อย่างแรก มันไล่ดูทุกคำใน corpus และนับว่าคู่ของ symbol ปัจจุบันที่อยู่ติดกันแต่ละคู่ปรากฏกี่ครั้ง โดยถ่วงน้ำหนักด้วยจำนวนครั้งที่คำนั้นปรากฏเอง อย่างที่สอง มันเลือกคู่ที่มีจำนวนสูงที่สุด อย่างที่สาม มันเขียนทุกการปรากฏของคู่นั้นใหม่เป็น symbol ใหม่ตัวเดียว โดยใช้ id ของช่องว่างถัดไปใน vocabulary แล้วบันทึกการ merge นั้นไว้

```mermaid
sequenceDiagram
    participant Corpus
    participant PairCount
    participant MergeTable
    participant Vocab
    Corpus->>PairCount: count adjacent pairs
    PairCount->>MergeTable: pick top pair (a,b)
    MergeTable->>Vocab: assign new id = a+b
    MergeTable->>Corpus: rewrite every (a,b) to new id
    Corpus->>PairCount: recount for next step
```

ต้นทุนของแต่ละขั้นตอนเป็นเชิงเส้นตามขนาดของ corpus ที่แสดงเป็นลิสต์ของลำดับ symbol สำหรับ 1 ล้านคำและ vocabulary เป้าหมาย 10,000 id ลูปจะรันเสร็จในไม่กี่วินาที เพราะลำดับ symbol จะสั้นลงเรื่อย ๆ เมื่อการ merge เกิดขึ้น

## Encode ข้อความใหม่ (Encoding fresh text)

การ inference ไม่เรียกตัวนับ merge มันใช้ merge table ตามลำดับที่เรียนรู้มา สำหรับคำใหม่ encoder เริ่มจากการแบ่งเป็นไบต์ จากนั้นสแกนลำดับปัจจุบันเพื่อหา merge ที่มี rank ต่ำที่สุด (อันที่เก่าที่สุดซึ่งใช้ได้) แล้วทำ merge นั้น จากนั้นสแกนใหม่ ลูปจะจบเมื่อไม่มี merge ใดใน table ที่ใช้กับลำดับปัจจุบันได้อีก

การจัดลำดับตาม rank คือคุณสมบัติที่ทำให้การ encode ได้ผลลัพธ์แน่นอน และตรงกับพฤติกรรมตอนเทรนเมื่อป้อน input เดิม merge ที่เรียนรู้ก่อนจะอยู่ด้านบนสุดของ table และถูกนำไปใช้ก่อน ถ้ามี merge สองตัวใช้ได้ที่ตำแหน่งเดียวกัน ตัวที่ rank ต่ำกว่าจะชนะ

## Special token (Special tokens)

special token คือ id ที่สตรีมไบต์ไม่มีวันสร้างขึ้นมาได้ เราสงวนมันด้วยมือ บทเรียนนี้ใช้สองตัวก็เพียงพอ

- `<|endoftext|>` แบ่งเอกสารระหว่างการ pretrain มันบอกโมเดลว่า "เอกสารใหม่เริ่มตรงนี้ อย่าให้บริบทของเอกสารก่อนหน้ารั่วเข้ามา"
- `<|pad|>` เติมเต็มลำดับที่สั้นกว่า เพื่อให้ batch เป็น tensor สี่เหลี่ยมผืนผ้าได้ loss mask จะซ่อนมันระหว่างการเทรน

encoder รับ flag เพื่ออนุญาตให้ special token ปรากฏใน input เมื่อปิด flag สตริง `<|endoftext|>` และ `<|pad|>` จะถูก tokenize เป็นไบต์ที่สะกดออกมาเป็นตัวอักษรเหล่านั้น เมื่อเปิด flag สตริงตามตัวอักษรจะถูกแมปเป็น id ที่สงวนไว้ และจะไม่ถูก merge ใด ๆ

## การรับประกัน round-trip (Round-trip guarantee)

การ encode แล้ว decode ต้องคืนไบต์ของ input กลับมาตรงทุกประการ decoder จะเชื่อมการขยายไบต์ของทุก id ตามลำดับ เนื่องจาก id แต่ละตัวเป็นไบต์ดิบหรือการต่อกันของ id สองตัวที่รู้จักมาก่อนแล้ว การขยายแบบเรียกซ้ำจะจบลงที่ไบต์ดิบเสมอ จากนั้น decode จะคืน string UTF-8 ที่ไบต์เหล่านั้นสะกดออกมา

ชุดเทสต์ในบทเรียนนี้ตรวจคุณสมบัติข้อนี้กับประโยคที่ไม่เคยเห็น กับประโยคที่มี emoji Unicode และกับประโยคที่มี token `<|endoftext|>` ตามตัวอักษร

## สิ่งที่บทเรียนนี้ไม่ได้ทำ (What this lesson does not do)

บทเรียนนี้ไม่ได้สร้าง pretokenizer ที่ขับเคลื่อนด้วย regex แบบเดียวกับ tokenizer ระดับ production ที่ใหญ่ที่สุด pretokenizer ที่นี่คือการแบ่งด้วยช่องว่างและเครื่องหมายวรรคตอนแบบง่าย ซึ่งเพียงพอให้ได้ merge ที่สมเหตุสมผลบน corpus สำหรับเทรนขนาดเล็ก และสัญญากับส่วนอื่นของบทเรียนยังคงเหมือนเดิม บทเรียนถัดไปจะปฏิบัติต่อ tokenizer เป็นกล่องดำ และสร้าง sliding-window dataset บนมัน

บทเรียนนี้ไม่ได้ทำให้ pair counter ทำงานขนานกัน ลูป Python บน corpus ที่มีไม่กี่พันคำจบภายในไม่ถึงหนึ่งวินาที สำหรับ corpus ที่ใหญ่กว่า วิธีที่ชัดเจนที่สุดคือนับคู่ต่อคำแบบขนานแล้วรวมผลลัพธ์

## วิธีอ่านโค้ด (How to read the code)

`main.py` กำหนดอ็อบเจกต์สี่ตัว `BPETokenizer` เก็บ vocabulary, merge table และ special-token table `train` คือลูปการเทรน `encode` คือเส้นทาง inference `decode` คือการต่อไบต์ เดโมที่ท้ายไฟล์เทรน tokenizer ขนาดเล็กบน corpus ที่มีมาให้ จากนั้น encode ประโยคที่ไม่ได้ใช้เทรน decode id กลับ และพิมพ์ผลลัพธ์ทั้งสองออกมา เทสต์ใน `code/tests/test_bpe.py` ยืนยันคุณสมบัติ round-trip การสงวน special token และลำดับการ merge

ให้รันเดโม แล้วเปลี่ยนขนาด vocabulary เป้าหมายในเดโมจาก 300 เป็น 600 แล้วสังเกตว่าความยาวของประโยคที่ encode แล้วลดลงอย่างไร เส้นโค้งนั้นคือเส้นโค้งการบีบอัดของ BPE
