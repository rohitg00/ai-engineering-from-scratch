# การขนานแบบ DualPipe (DualPipe Parallelism)

> DeepSeek-V3 ถูกเทรนบน H800 GPU จำนวน 2,048 ตัว โดยมี MoE experts กระจายอยู่ข้าม node การสื่อสาร all-to-all ข้าม node ของ expert ใช้เวลา 1 GPU-hour ของ comm ต่อทุก 1 GPU-hour ของ compute ทำให้ GPU ว่างงานราวครึ่งหนึ่งของเวลา DualPipe (DeepSeek, ธ.ค. 2024) เป็น pipeline แบบสองทิศทางที่ซ้อนทับการคำนวณ forward และ backward เข้ากับการสื่อสาร all-to-all ที่มันกระตุ้นขึ้น ทำให้ bubble ลดลง throughput เพิ่มขึ้น และการเก็บสำเนาพารามิเตอร์ของโมเดลสองชุด (ส่วน "dual" ที่ตั้งชื่อให้กับ DualPipe) ก็ไม่ได้มีต้นทุนสูงนัก เพราะ Expert Parallelism กระจาย experts ไปยัง rank อยู่แล้ว บทเรียนนี้เป็นบทเรียนแบบ Learn ที่พาเดินดูทีละขั้นว่า DualPipe ทำงานอย่างไรจริง ๆ และว่าทำไมการปรับปรุงที่ชื่อ DualPipeV ของ Sea AI Lab จึงลดต้นทุนพารามิเตอร์ 2 เท่าได้ โดยแลกกับ bubble ที่ใหญ่ขึ้นเล็กน้อย

**Type:** Learn
**Languages:** Python (stdlib, schedule simulator), Rust
**Prerequisites:** Phase 10 · 05 (distributed training, FSDP, DeepSpeed), Phase 10 · 14 (open-model architectures and MoE)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุองค์ประกอบทั้งสี่ของ chunk forward-backward ของ DualPipe และอธิบายว่าเหตุใดแต่ละองค์ประกอบจึงมีช่วงซ้อนทับ (overlap window) ของตัวเอง
- อธิบายปัญหา pipeline bubble เมื่อขยายขนาด และ "bubble-free" หมายถึงอะไรในทางปฏิบัติเทียบกับในทางการตลาด
- ไล่ตาม schedule ของ DualPipe ด้วยมือสำหรับ PP rank 8 ตัวและ micro-batch 16 ตัว และยืนยันว่า stream ไปข้างหน้าและ stream ย้อนกลับเติมช่องว่างที่ว่างของกันและกัน
- ระบุข้อแลกเปลี่ยนที่ DualPipeV (Sea AI Lab, 2025) ทำ คือ ลดการทำสำเนาพารามิเตอร์ 2 เท่า โดยแลกกับ bubble ที่ใหญ่ขึ้นเล็กน้อยเมื่อ Expert Parallelism ไม่ได้ทำงาน

## ปัญหา (The Problem)

การเทรนโมเดล MoE ขนาด 671B บน H800 GPU 2k ตัวเจอคอขวดสามอย่างที่ทบทวีกัน:

1. **แรงกดดันด้านหน่วยความจำ** GPU แต่ละตัวถือ slice ของโมเดล หน่วยความจำของ activation ที่ sequence 8k ข้าม 61 layers บน 128 heads นั้นมหาศาล
2. **Pipeline bubble** pipeline parallelism แบบดั้งเดิม (GPipe, 1F1B) ทำให้ GPU ว่างงานขณะรอ input หรือ gradient ของ stage ตัวเอง ที่ 8 stages ประมาณ 12% ของเวลา GPU อาจเป็น bubble แม้จะใช้การจัดตาราง 1F1B แล้ว
3. **All-to-all ข้าม node** MoE ที่มี expert parallelism กระจาย experts ข้าม node ทุก forward pass จะกระตุ้น all-to-all หนึ่งครั้งเพื่อส่ง token ไปยัง experts และอีกครั้งเพื่อรวมผลลัพธ์ ที่ GPU 2k ตัว สิ่งนี้อาจกลายเป็นอัตราส่วน compute ต่อ comm 1:1 ได้ง่าย ๆ

แต่ละปัญหามีวิธีแก้แยกกัน ได้แก่ gradient checkpointing สำหรับหน่วยความจำ Zero Bubble (Sea AI Lab, 2023) สำหรับ pipeline bubble และ kernel การสื่อสารของ expert-parallel สำหรับ all-to-all สิ่งที่ DualPipe ทำคือทำให้ทั้งสามอย่างทำงานร่วมกัน Schedule นี้ซ้อนทับ compute และ comm ภายใน chunk forward-backward เดียว ป้อน micro-batch จากปลายทั้งสองของ pipeline พร้อมกัน และใช้ schedule ที่ได้เพื่อซ่อน all-to-all ไว้ในช่วง compute

ผลที่รายงาน: pipeline bubble แทบหมดไป และการใช้ GPU เกิน 95% ในการเทรน DeepSeek-V3 ที่ใช้ 14.8T token

## แนวคิด (The Concept)

### ทบทวน pipeline parallelism

แบ่งโมเดล N layers ไปยัง P อุปกรณ์ อุปกรณ์ `i` ถือ layers `i * N/P .. (i+1) * N/P - 1` micro-batch ไหลไปข้างหน้าผ่านอุปกรณ์ 0 ถึง P-1 แล้วย้อนกลับจาก P-1 ถึง 0 อุปกรณ์แต่ละตัวจะเริ่ม stage forward ของตัวเองได้ก็ต่อเมื่ออุปกรณ์ก่อนหน้าส่ง output มาให้ และจะเริ่ม backward ได้ก็ต่อเมื่ออุปกรณ์ปลายน้ำส่ง gradient ย้อนกลับมาให้

GPipe (Huang et al., 2019) จัดตาราง micro-batch ทีละตัว ซึ่งทำให้เสียเวลา GPU ไปมาก 1F1B (Narayanan et al., 2021) สลับ forward และ backward ของหลาย micro-batch เข้าด้วยกัน Zero Bubble (Qi et al., 2023) แยก backward ออกเป็นสองส่วน ได้แก่ backward-for-input (B) และ backward-for-weights (W) แล้วจัดตารางให้ทั้งสองส่วนไปเติมช่อง bubble หลังจาก Zero Bubble pipeline แทบจะแน่นแล้ว

DualPipe คือก้าวต่อไป มันเพิ่มสองแนวคิดขึ้นมาบนพื้นฐานนี้:

### แนวคิดที่ 1: การแยก chunk

Forward chunk แต่ละตัวถูกแยกออกเป็นสี่องค์ประกอบ:

- **Attention** ได้แก่ การ project Q/K/V, attention, และการ project output
- **All-to-all dispatch** คือการสื่อสารข้าม node ที่ส่ง token ไปยัง experts
- **MLP** คือการคำนวณของ MoE expert
- **All-to-all combine** คือการสื่อสารข้าม node ที่นำผลลัพธ์จาก experts กลับมา

Backward chunk เพิ่มเวอร์ชัน gradient ของแต่ละองค์ประกอบเหล่านี้เข้ามา DualPipe จัดตารางให้ all-to-all dispatch ทำงานขนานกับ attention compute ของ chunk ถัดไป และให้ all-to-all combine ทำงานขนานกับ MLP compute ของ chunk ที่ตามมา

### แนวคิดที่ 2: การจัดตารางสองทิศทาง

pipeline schedule ส่วนใหญ่ป้อน micro-batch จาก stage 0 แล้วไหลไปยัง stage P-1 DualPipe ป้อน micro-batch จาก **ทั้งสองปลาย** Stage 0 เห็น micro-batch forward ที่เริ่มต้นที่นั่น และ stage P-1 ก็เห็น micro-batch forward ที่เริ่มต้นที่นั่นเช่นกัน สอง stream มาพบกันตรงกลาง

เพื่อให้สิ่งนี้ใช้งานได้ อุปกรณ์ `i` ต้องถือทั้ง layer ช่วงต้นของ pipeline `i` **และ** layer ช่วงท้ายของ pipeline `P - 1 - i` นั่นคือส่วน "dual" ของ DualPipe: อุปกรณ์แต่ละตัวเก็บสำเนาสองชุดของ layers ของโมเดลที่มันต้องให้บริการ (ชุดละหนึ่งทิศทาง) ที่ขนาดของ DeepSeek-V3 นี่คือต้นทุนการทำสำเนาพารามิเตอร์ 2 เท่า แต่ก็ยังไหว เพราะ Expert Parallelism กระจาย MoE experts ออกไปจนบางมาก การทำสำเนา non-expert layers สองชุดจึงเป็นเรื่องเล็กน้อย

ที่สำคัญคือ stream forward ในทิศทางหนึ่งและ stream backward ในอีกทิศทางซ้อนทับกันพอดีตรงจุดที่จะเกิด bubble ในตารางทิศทางเดียว bubble จึงหายไป

### ไล่ตาม schedule ด้วยมือ

ลองพิจารณา P = 4 rank, 8 micro-batch แบ่งเป็น forward 4 ตัว / reverse 4 ตัว เวลาไหลจากซ้ายไปขวา แถวคือ rank ของอุปกรณ์

```
           Time →
rank 0:  F1 F2 F3 F4  F5R F6R F7R F8R  B1 B2 B3 B4  ...
rank 1:     F1 F2 F3  F4/F5R F6R F7R   B1 B2 ...
rank 2:        F1 F2  F3/F5R F4/F6R    B1 ...
rank 3:           F1  F2/F5R F3/F6R    ...
```

เมื่ออ่านสัญลักษณ์ "F4/F5R": rank 1 กำลังทำ forward ของ micro-batch 4 (ไปทางขวาใน pipeline) **และ** forward ของ micro-batch 5 (ไปทางซ้าย) ในช่วงเวลาเดียวกัน นี่คือความหมายเชิงปฏิบัติของคำว่า "สองทิศทาง"

ที่ rank 2 สอง stream ซ้อนทับกันเร็วกว่า ส่วนที่ rank 0 และ P-1 ซ้อนทับกันช้าที่สุด ในช่วงกลางที่เสถียรของ schedule ทุก rank กำลังรัน forward ของทิศทาง X ซ้อนทับกับ backward ของทิศทาง Y Compute ทำงานอยู่ตลอด All-to-all dispatch ของ forward ถูกซ่อนไว้ในการคำนวณ backward All-to-all combine ถูกซ่อนไว้ในการคำนวณ forward bubble จึงถูกบีบออกไป

### การคำนวณ bubble

Pipeline bubble มาตรฐานของ 1F1B (เวลาที่เสียไปต่อ rank):

```
bubble_1F1B = (P - 1) * forward_chunk_time
```

การปรับปรุงของ Zero Bubble ลดค่านี้ลงแต่ไม่ถึงศูนย์ DualPipe ในช่วงเสถียรมี bubble เป็นศูนย์ถ้าจำนวน micro-batch หารด้วยสองเท่าของความลึกของ pipeline ลงตัว นอกช่วงเสถียร (warmup และ cooldown) ยังมี bubble อยู่บ้าง แต่มันไม่เพิ่มขึ้นตามจำนวน micro-batch ซึ่งเป็นคุณสมบัติสำคัญที่งานวิจัยเน้น

ในภาษาการตลาดเรียกว่า "bubble-free" ในภาษาเทคนิค หมายความว่า bubble ไม่เพิ่มขึ้นตามจำนวน micro-batch การวิเคราะห์ต่อยอดของ Sea AI Lab (DualPipeV / Cut-in-half) แสดงให้เห็นว่าการเป็น zero-bubble เต็มรูปแบบจะเกิดขึ้นเฉพาะเมื่อ Expert Parallelism ไม่ใช่คอขวด เมื่อ all-to-all ที่ขับเคลื่อนโดย EP เข้ามาเกี่ยว การประนีประนอมด้านการจัดตารางจะมีอยู่เสมอ

### DualPipeV การปรับปรุง

Sea AI Lab (2025) สังเกตว่าการทำสำเนาพารามิเตอร์ 2 เท่าเป็นการสิ้นเปลือง เมื่อการซ้อนทับการสื่อสาร EP ไม่ใช่เป้าหมายหลัก DualPipeV ของพวกเขาพับการป้อนสองทิศทางให้เป็นตารางรูป "V" ที่รันบนสำเนาพารามิเตอร์ชุดเดียว Bubble จะใหญ่กว่าของ DualPipe เล็กน้อย แต่การประหยัดหน่วยความจำนั้นมาก DeepSeek นำ DualPipeV มาใช้ในการเขียน DualPipe เป็นโอเพนซอร์สของพวกเขาเป็นโหมด EP-off

ข้อแลกเปลี่ยน:

| คุณสมบัติ | DualPipe | DualPipeV | 1F1B | Zero Bubble |
|---------|---------|-----------|------|------------|
| จำนวนสำเนาพารามิเตอร์ต่ออุปกรณ์ | 2 | 1 | 1 | 1 |
| Bubble เทียบกับจำนวน micro-batch | คงที่ | เพิ่มขึ้นเล็กน้อย | เพิ่มขึ้น | เพิ่มขึ้น |
| การซ้อนทับ compute-comm | เต็มที่ | บางส่วน | น้อยที่สุด | บางส่วน |
| ใช้เมื่อ | MoE ที่ใช้ EP หนัก | dense หรือ EP น้อย | baseline | pipeline ใดก็ได้ |

### ความหมายสำหรับการเทรน 14.8T token

การ pre-training ของ DeepSeek-V3 ใช้ 14.8T token บน H800 GPU 2,048 ตัว ราว 2.8M GPU-hour ถ้าใช้ 1F1B แบบตรง ๆ พวกเขาจะเสียเวลา 12-15% ไปกับ pipeline bubble คิดเป็น 340-420K GPU-hour ซึ่งพอจะเทรนโมเดล 70B เต็มรูปแบบได้ DualPipe กู้คืนส่วนใหญ่ของจำนวนนั้นได้ การวัดผลส่วนนี้ให้แม่นยำทำได้ยากหากไม่มี log ภายใน แต่ข้ออ้างในงานวิจัยคือการใช้ GPU เฉลี่ยตลอดการเทรนเกิน 95%

สำหรับการเทรนขนาดเล็ก (ต่ำกว่า 1k GPU) DualPipe เกินความจำเป็น เพราะ pipeline bubble มีขนาดเล็กเมื่อเทียบกับต้นทุนรวม และการเทรนโมเดล dense แทบไม่เคยชนคอขวด all-to-all สำหรับการเทรน MoE ระดับแนวหน้าที่ขนาดหลายพัน GPU มันเป็นสิ่งที่จำเป็นแทบจะแน่นอน

### ตำแหน่งในสแตก

- เสริมกับ **FSDP** (Phase 10 · 05) FSDP แบ่ง parameter ของโมเดลข้าม rank ส่วน DualPipe จัดตารางการคำนวณข้าม rank ทั้งสองทำงานร่วมกันได้
- เข้ากันได้กับการแบ่ง gradient ของ **ZeRO-3** การจัดการบัญชีของการทำสำเนาสองชุดต้องทำงานร่วมกับ gradient ที่ถูกแบ่งของ ZeRO
- ต้องใช้ **custom all-to-all kernels** ที่ปรับแต่งให้เข้ากับ topology ของคลัสเตอร์นั้น ๆ kernel โอเพนซอร์สของ DeepSeek คือ reference implementation

```figure
expert-capacity
```
## การใช้งาน (Use It)

`code/main.py` คือตัวจำลองตารางเวลา pipeline รับ `(P, n_micro_batches, schedule)` เป็นอินพุต แล้วแสดงค่า stable-phase utilization ของแต่ละตัวคือ 1F1B, Zero Bubble, DualPipe และ DualPipeV เป็นเครื่องมือสำหรับการเรียนรู้ ตัวเลขที่ได้สอดคล้องกับข้อสรุปเชิงคุณภาพในงานวิจัย แต่ไม่ได้เป็นการยืนยันความเร็วที่วัดได้จริงในระบบ production

คุณค่าของตัวจำลองนี้: ลองรันด้วยค่า P และจำนวน micro-batch ที่ต่างกัน แล้วดูว่า bubble fraction ของ 1F1B เพิ่มขึ้นอย่างไร ขณะที่ของ DualPipe ไม่เพิ่ม

ข้อควรพิจารณาในการนำไปใช้กับการเทรนจริง:

- เลือกความลึกของ pipeline parallel ที่หารจำนวน micro-batch ของคุณลงตัว
- ตรวจให้แน่ใจว่า expert-parallel mesh ของคุณรองรับ all-to-all แบบสองทิศทาง โดยใช้ kernel ของ DeepSeek เป็นต้นแบบ
- ครั้งแรกคาดได้ว่าจะต้องเสียเวลาดีบักตัว schedule นานประมาณหนึ่งสัปดาห์ เพราะการจัดการ bookkeeping ค่อนข้างยุ่งยาก
- มอนิเตอร์ GPU utilization แยกตาม rank ไม่ใช่ดูแค่ค่ารวม ประโยชน์ของ DualPipe มาจากการลดงานที่ช้ากว่าเพื่อน (stragglers)

## ส่งมอบผลลัพธ์ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-dualpipe-planner.md` เมื่อรับข้อกำหนดของ training cluster (จำนวน GPU, topology, interconnect, รูปร่างของโมเดล) มันจะแนะนำกลยุทธ์ pipeline parallelism อัลกอริทึมการจัดตารางที่ควรใช้ และ bubble fraction ที่คาดหวังที่ขนาดเป้าหมาย

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` บน `(P=8, micro_batches=16, schedule=dualpipe)` และ `(P=8, micro_batches=16, schedule=1f1b)` คำนวณผลต่างของ GPU utilization แล้วแสดงเป็น GPU-hours ที่กู้คืนได้ต่อ 1 ล้าน token ของการเทรน

2. ร่างตาราง schedule ของ `(P=4, micro_batches=8, schedule=dualpipe)` ด้วยมือ ทำเครื่องหมายแต่ละ time slot ด้วย micro-batch ID และทิศทาง ระบุ time slot แรกที่ไม่มี bubble

3. อ่าน Figure 5 ใน technical report ของ DeepSeek-V3 (arXiv:2412.19437) ระบุช่วงเวลาที่ all-to-all dispatch ซ้อนทับกับการคำนวณภายใน forward chunk ของ DualPipe อธิบายว่า compute schedule ซ่อนการสื่อสารนั้นอย่างไร

4. คำนวณ overhead ของพารามิเตอร์ 2 เท่าของ DualPipe สำหรับโมเดล dense 70B ที่มี pipeline stage P=8 และโมเดล MoE 671B ที่มี pipeline stage P=16 แสดงให้เห็นว่าทำไม overhead ของกรณี MoE จึงมีสัดส่วนน้อยกว่า (พารามิเตอร์ส่วนใหญ่เป็น expert ที่กระจายอยู่บน EP group ขนาดใหญ่)

5. เปรียบเทียบ DualPipe กับ Chimera (ตัวจัดตารางแบบสองทิศทางที่เป็นคู่แข่ง จากปี 2021) ระบุคุณสมบัติเฉพาะสองอย่างที่ DualPipe เพิ่มเข้ามาและ Chimera ไม่มี โดยใช้ Section 3.4 ของงานวิจัยเป็นอ้างอิง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Pipeline bubble | "เวลาว่างต่อ rank" | รอบ GPU ที่สูญเปล่าเพราะ pipeline stage ต้องรอ input หรือ gradient |
| 1F1B | "ตารางเวลา pipeline ค่าเริ่มต้น" | การจัดตารางแบบ one forward / one backward สลับกัน; baseline ที่ DualPipe เอาชนะ |
| Zero Bubble | "Sea AI Lab 2023" | แยก backward ออกเป็น B (input gradient) และ W (weight gradient); ทำให้ pipeline แน่นขึ้นเกือบสมบูรณ์ |
| DualPipe | "ตารางเวลาของ DeepSeek-V3" | pipeline สองทิศทาง + การซ้อนทับ compute กับ comm; bubble ไม่เพิ่มขึ้นตามจำนวน micro-batch |
| DualPipeV | "ตัดครึ่ง" | การปรับปรุงรูปตัว V ที่ตัดการทำซ้ำพารามิเตอร์ 2 เท่าออก แลกกับ bubble ที่ใหญ่ขึ้นเล็กน้อย |
| Chunk | "หน่วยของงานใน pipeline" | การส่งผ่าน forward หรือ backward ของ micro-batch หนึ่งตัวผ่าน pipeline stage หนึ่ง |
| All-to-all dispatch | "ส่ง token ไปยัง expert" | การสื่อสารข้าม node ที่ส่ง token ไปยัง MoE expert ที่ถูกกำหนดไว้ |
| All-to-all combine | "ดึงผลลัพธ์จาก expert กลับมา" | การสื่อสารข้าม node ที่รวบรวม output ของ expert หลังผ่าน MLP |
| Expert Parallelism (EP) | "Expert กระจายอยู่หลาย GPU" | แบ่ง MoE expert ไปยังแต่ละ rank เพื่อให้ GPU แต่ละตัวถือ expert ต่างกัน |
| Pipeline Parallelism (PP) | "Layer กระจายอยู่หลาย GPU" | แบ่ง layer ของโมเดลไปยังแต่ละ rank; คือมิติที่ DualPipe จัดตาราง |
| Bubble fraction | "เวลา GPU ที่สูญเปล่า" | (bubble_time / total_time); สัดส่วนที่ DualPipe ผลักให้เข้าใกล้ศูนย์ |

## อ่านเพิ่มเติม (Further Reading)

- [DeepSeek-AI — DeepSeek-V3 Technical Report (arXiv:2412.19437), Section 3.3.2 และ Figure 5](https://arxiv.org/abs/2412.19437) — เอกสารอ้างอิงหลักของ DualPipe
- [DeepSeek — DualPipe GitHub repository](https://github.com/deepseek-ai/DualPipe) — implementation ต้นแบบแบบ open-source รวมถึงโหมด DualPipeV (Cut-in-half)
- [Qi et al. — Zero Bubble Pipeline Parallelism (arXiv:2401.10241, Sea AI Lab 2023)](https://arxiv.org/abs/2401.10241) — งานต้นทางของ Zero Bubble
- [Sea AI Lab — DualPipe could be better without the Dual](https://sail.sea.com/blog/articles/63) — การวิเคราะห์ DualPipeV ที่เป็นแรงบันดาลใจให้โหมด EP-off ของ DeepSeek
- [Narayanan et al. — PipeDream / 1F1B (arXiv:1806.03377, 2018-2021)](https://arxiv.org/abs/1806.03377) — schedule 1F1B ที่ DualPipe นำมาเปรียบเทียบ
- [Huang et al. — GPipe (arXiv:1811.06965, 2018)](https://arxiv.org/abs/1811.06965) — งานวิจัย pipeline parallelism ต้นฉบับและปัญหา bubble
