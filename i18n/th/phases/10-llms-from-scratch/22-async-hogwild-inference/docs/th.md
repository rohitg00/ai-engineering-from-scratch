# การอนุมานแบบ Async และ Hogwild! (Async and Hogwild! Inference)

> Speculative decoding (Phase 10 · 15) ทำให้ token ภายใน sequence เดียวทำงานแบบขนานกัน ส่วน multi-agent framework ทำงานขนานกันข้ามทั้ง sequence แต่ต้องมีการประสานงานที่ชัดเจน (การโหวต การแบ่ง sub-task) Hogwild! Inference (Rodionov et al., arXiv:2504.06261) ทำอีกแบบหนึ่ง คือรัน LLM ตัวเดียวกัน N instance แบบขนานกันบน key-value cache ที่ใช้ร่วมกัน (SHARED) worker แต่ละตัวมองเห็น token ที่ worker ตัวอื่นสร้างขึ้นได้ทันที โมเดลแบบ reasoning ในปัจจุบัน เช่น QwQ และ DeepSeek-R1 สามารถประสานงานกันเองผ่าน cache ที่ใช้ร่วมกันนี้ได้โดยไม่ต้อง fine-tune เลย แนวทางนี้ยังอยู่ในขั้นทดลอง แต่เปิดมิติใหม่ของการทำ inference แบบขนานที่ตั้งฉากกับ spec decode บทเรียนนี้จะเขียน Hogwild! simulator แบบสอง worker ด้วย Python stdlib และอธิบายว่าทำไมการทำงานร่วมกันผ่าน shared cache จึงเกิดขึ้นเองจากความสามารถด้าน reasoning ที่โมเดลมีอยู่แล้ว

**Type:** Build
**Languages:** Python (stdlib), Rust
**Prerequisites:** Phase 10 · 12 (inference optimization), Phase 10 · 15 (speculative decoding)
**Time:** ~60 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- อธิบาย topology ของ parallel-LLM ทั้งสามแบบที่พบบ่อย (voting, sub-task, Hogwild!) และระบุว่าแต่ละแบบเหมาะกับปัญหาประเภทใด
- อธิบายการตั้งค่าหลักของ Hogwild! ได้แก่ หลาย worker, KV cache ที่ใช้ร่วมกันหนึ่งตัว และการประสานงานที่เกิดขึ้นเองผ่านการ self-prompting
- คำนวณ wall-time speedup ของ Hogwild! ในรูปของจำนวน worker `N`, task-level parallelism `p` และ coordination overhead `c`
- เขียน Hogwild! simulator แบบสอง worker บนปัญหาตัวอย่างขนาดเล็ก และสังเกตการแบ่งงานที่เกิดขึ้นเอง

## ปัญหา (The Problem)

LLM ในปัจจุบันแก้ปัญหายากด้วยการสร้าง chain of reasoning ที่ยาวมาก โดยตรรกะทีละขั้น 5000 token เป็นเรื่องปกติ และอาจยาวถึงหลายหมื่น token เมื่อเจอโจทย์คณิตศาสตร์เชิงลึก ถ้า decode ที่ 35 token/วินาทีบนโมเดล 70B การสร้าง 50k token จะใช้เวลา 24 นาที ซึ่งโมเดลไม่สามารถใช้งานแบบ interactive ได้

Speculative decoding (Phase 10 · 15) ช่วยให้เร็วขึ้น 3-5 เท่าด้วยการทำงานขนานกันภายใน sequence เดียว เกินจากนั้นแล้ว ความสัมพันธ์แบบเรียงลำดับของ autoregressive decoding คือเพดานที่ทะลุไม่ได้ เพราะ token ใหม่แต่ละตัวขึ้นอยู่กับ token ก่อนหน้าทุกตัว

คำถามที่ตามมาคือ เราทำงานขนานกันข้าม sequence ได้ไหม รันโมเดลตัวเดียวกันหลายสำเนาบนปัญหาเดียวกัน ให้ร่วมมือกันและแบ่งงานกันทำ

งานก่อนหน้านี้ได้แก่ voting ensemble (รันโมเดล N ตัวแล้วเลือกคำตอบที่ได้เสียงข้างมาก), tree-of-thought (แตกเส้นทางการให้เหตุผลเป็นหลายกิ่งแล้วนำมารวมกัน) และ multi-agent framework (มอบหมาย sub-task ให้ agent แต่ละตัวและใช้ coordinator) วิธีเหล่านี้ช่วยได้ในงานบางโดเมน แต่ทั้งหมดต้องเพิ่มกลไกประสานงานที่ชัดเจน เช่น กฎการโหวต ตรรกะ branch-and-prune และโปรโตคอลส่งข้อความระหว่าง agent

Hogwild! Inference ใช้แนวทางที่ต่างออกไป worker N ตัวใช้ KV cache ร่วมกันเพียงตัวเดียว worker แต่ละตัวเห็น token ที่ worker ตัวอื่นสร้างขึ้นทันที เสมือนเป็น context ของตัวเอง และ worker เหล่านี้ก็หาวิธีแบ่งงานกันเองได้ โดยไม่ต้องเทรนหรือ fine-tune โมเดลแบบ reasoning ในปัจจุบัน (QwQ, DeepSeek-R1, reasoning mode ของตระกูล Claude) อ่าน shared cache ได้และพูดประโยคทำนองว่า "ฉันเห็นว่า worker 2 จัดการ base case ไปแล้ว ฉันจะไปทำ inductive step"

Speedup ขึ้นอยู่กับ workload และยังอยู่ในขั้นทดลองเมื่อถึงเดือนเมษายน 2026 แต่ไอเดียนี้ควรรู้ไว้ เพราะเปิดมิติใหม่ของการทำ inference แบบขนาน

## แนวคิด (The Concept)

### การตั้งค่า

เริ่มต้น worker process N ตัว ทุกตัวรัน LLM ตัวเดียวกัน แทนที่จะให้ KV cache แยกตาม worker ให้ใช้ cache ร่วมกันเพียงตัวเดียว (ONE) เมื่อ worker `i` สร้าง token `t_j` token นั้นจะถูกเขียนลงใน shared cache ที่ตำแหน่งถัดไป เมื่อ worker `k` ทำขั้นถัดไป มันจะอ่านสถานะปัจจุบันของ cache (ซึ่งรวมทุกอย่างที่ worker ทั้ง N ตัวสร้างไว้จนถึงขณะนั้น)

ในแต่ละ step worker จะแข่งกันเขียน token ไม่มี position index แยกตาม worker เพราะ cache เป็น sequence เดียวที่ยาวขึ้นเรื่อย ๆ ลำดับถูกกำหนดจากเวลาที่การเขียนมาถึง

### ทำไมการประสานงานจึงเกิดขึ้นเอง

worker ใช้ prompt ร่วมกัน โดยทั่วไปจะเป็นทำนองว่า "คุณเป็นหนึ่งใน N instance ที่ทำงานร่วมกันบนปัญหานี้ แต่ละ instance อ่าน shared memory และมองเห็นสิ่งที่ instance อื่นเขียนไว้ หลีกเลี่ยงการทำงานซ้ำซ้อน" prompt นี้ร่วมกับ shared cache ก็เพียงพอแล้ว โมเดลแบบ reasoning จะอ่าน cache สังเกตว่าส่วนใดของปัญหาถูกลองทำไปแล้ว และ (บ่อยครั้งแต่ไม่เสมอไป) หันไปทำส่วนที่ยังไม่มีใครสำรวจ

paper ของ Hogwild! (Rodionov et al., 2025) รายงานข้อสังเกตต่อไปนี้

- worker วางแผนและสื่อสารแผนนั้นให้ worker ตัวอื่นผ่าน cache
- worker สังเกตเห็นข้อผิดพลาดในการให้เหตุผลของ worker ตัวอื่นและชี้ออกมา
- worker ปรับตัวเมื่อแผนล้มเหลวและเสนอทางเลือกใหม่
- เมื่อถูก prompt ให้ตรวจสอบความซ้ำซ้อน worker จะตรวจพบและเปลี่ยนไปทำอย่างอื่น

ทั้งหมดนี้ไม่ต้อง fine-tune พฤติกรรมที่เกิดขึ้นเองมาจากความสามารถด้าน reasoning ที่โมเดลมีอยู่แล้ว

### ที่มาของชื่อ

ชื่อของ paper ล้อมาจาก Hogwild! SGD (Recht et al., 2011) ซึ่งเป็น optimizer ที่อัปเดตแบบ asynchronous การเปรียบเทียบคือ worker แบบ asynchronous ของ SGD ทุกตัวเขียนลงใน parameter vector ที่ใช้ร่วมกัน ส่วน worker ของ Hogwild! Inference ทุกตัวเขียนลงใน shared KV cache ทั้งสองแบบพึ่งพาการ converge ที่พิสูจน์ได้จากการทดลอง แทนที่จะมีการรับประกันด้าน synchronization

### RoPE ทำให้เรื่องนี้ทำได้จริง

Rotary Position Embeddings (RoPE, Su et al. 2021) เข้ารหัสข้อมูลตำแหน่งด้วยการหมุนใน vector Q และ K เนื่องจาก attention score ระหว่าง query ที่ถูกหมุนและ key ที่ถูกหมุนขึ้นอยู่กับระยะห่างสัมพัทธ์ของทั้งสองเท่านั้น ทั้งบล็อกของ entry ใน cache จึงย้ายไปยัง offset ใหม่ได้โดยไม่ต้องคำนวณใหม่ คือหมุน query แทนการหมุน key ที่ cache ไว้ทุกตัวใหม่ Hogwild! Inference ทำเช่นนี้หนึ่งครั้งต่อ cache block สำหรับ query ที่ตำแหน่ง `i_q` และบล็อกที่เริ่มที่ `i_k` ใน view ของ worker ตัวนั้น query จะถูกหมุนตามระยะห่างสัมพัทธ์ `i_q - i_k` นี่คือวิธีที่ worker แต่ละตัวมองเห็น shared cache block ตามลำดับของตัวเอง เทคนิคนี้ใช้ได้กับการเลื่อนบล็อกที่ต่อเนื่องกันแบบสม่ำเสมอ ส่วนการย้าย token ทีละตัวไปยังตำแหน่งที่ต่างกันจะเปลี่ยนการหมุนของ token เหล่านั้น และยังต้องคำนวณใหม่อยู่

ในโมเดลที่ใช้ learned position หรือ absolute position Hogwild! จะต้อง invalidate cache ทุกครั้งที่มีการเขียนพร้อมกัน RoPE ทำให้ cache คงเสถียรได้

### การคำนวณ wall-time

ให้ `T_serial` เป็นเวลาที่ worker ตัวเดียวใช้แก้ปัญหาเพียงลำพัง ให้ `p` เป็นสัดส่วนของงานที่ทำแบบขนานได้ในระดับ task และให้ `c` เป็น coordination overhead ต่อ step (การอ่าน cache ที่ขยายใหญ่ขึ้น และการตัดสินใจว่าจะเขียนอะไร)

เวลาของ worker เดียว: `T_serial`
เวลาของ Hogwild! แบบ N worker ถ้าการประสานงานไม่มีต้นทุน: `T_serial * ((1 - p) + p / N)` ซึ่งเป็น Amdahl แบบคลาสสิก
เมื่อมี coordination overhead: `T_serial * ((1 - p) + p / N) + c * steps_per_worker`

เพื่อให้ worker ทำงานได้ผลดี `c` ต้องเล็กเมื่อเทียบกับเวลา decode ต่อ step บนโมเดลแบบ reasoning ที่สร้าง token มากกว่า 5k worker รับ coordination overhead ได้หลายร้อย token และยังคงได้เปรียบ ส่วนในงานแชตสั้น ๆ coordination จะกลายเป็นต้นทุนหลัก และ Hogwild! จะแย่กว่าการทำแบบเรียงลำดับ

### ตัวอย่างที่เป็นรูปธรรม

ปัญหา reasoning: chain-of-thought ยาว 10k token สมมติว่าปัญหานี้มีเนื้อหาที่ทำแบบขนานได้ `p = 0.7` (กลยุทธ์การพิสูจน์ที่ต่างกัน การวิเคราะห์กรณีที่ต่างกัน) และมี coordination overhead `c = 200` token ต่อ worker เมื่อใช้ worker `N = 4` ตัว:

- เวลาแบบเรียงลำดับ: 10000 decode step
- เวลาของ Hogwild!: 10000 * (0.3 + 0.7 / 4) + 200 * 4 = 10000 * 0.475 + 800 = 5550 decode step
- Speedup: 10000 / 5550 = 1.8x

ถือว่าไม่มากนัก แต่ในปัญหา reasoning ที่ยาวกว่านี้ (50k token) coordination overhead จะถูกเฉลี่ยลง และ speedup ขยับขึ้นไปถึง 2.5-3x Hogwild! เทียบได้กับ thread-level parallelism ในภาษาที่ให้คุณเขียนโค้ดแบบ multi-thread ได้อย่างเป็นธรรมชาติ แต่ในระดับ inference

### เมื่อไรควรใช้ Hogwild!

- ปัญหา reasoning ที่ยาว (หลายพัน token) และงานแบ่งขนานได้ตาม sub-goal ที่เป็นอิสระต่อกัน
- โมเดลแบบ reasoning ที่ถูกเทรนให้คิดทีละขั้น โมเดลที่ไม่ใช่ reasoning ประสานงานกันเองได้ไม่ดี
- การ deploy บน node เดียวที่มี VRAM พอสำหรับเก็บ shared cache พร้อมกับ worker process N ตัว cache ถูกใช้ร่วมกัน แต่ worker แต่ละตัวมี activation memory เป็นของตัวเอง

### เมื่อไรไม่ควรใช้

- แชตแบบ interactive สั้น ๆ เพราะ coordination overhead จะกลายเป็นต้นทุนหลัก
- งานที่ทำขนานไม่ได้ (การพิสูจน์เชิงเส้นตรงเส้นเดียว การ compile เพียงครั้งเดียว) ค่าสูงสุดคือ N=1
- โมเดลที่ไม่ใช่ reasoning เพราะการประสานงานจะไม่เกิดขึ้นเอง
- การ deploy แบบหลาย node เพราะ shared cache ต้องการการ synchronize ข้าม worker ที่เร็วมาก ภายใน node เดียวไม่มีปัญหา แต่ข้าม node จะเกิดปัญหา latency อย่างรุนแรง

### สถานะการทดลอง

ณ เดือนเมษายน 2026 Hogwild! เป็นวิธีวิจัยที่มี implementation แบบ open-source บน PyTorch ยังไม่มีการนำไปใช้ใน production มีอุปสรรคสามข้อ

1. การจัดการ shared KV cache ข้าม process ที่ทำงานพร้อมกันเป็นงานวิศวกรรมที่ไม่ง่าย
2. การประสานงานที่เกิดขึ้นเองขึ้นอยู่กับ task และ benchmark ยังอยู่ระหว่างการสร้าง
3. speedup ที่ได้ค่อนข้างน้อยเมื่อเทียบกับที่ speculative decoding ทำได้อยู่แล้ว และแม้ทั้งสองอย่างจะใช้ร่วมกันได้ แต่งานวิศวกรรมเมื่อรวมกันก็เพิ่มขึ้นอีกชั้น

เป็นเรื่องที่ควรรู้ ควรลองทดลอง แต่ยังไม่คุ้มที่จะเอาผลิตภัณฑ์ไปเดิมพัน

```figure
continuous-batching
```
## สร้างมันขึ้นมา (Build It)

`code/main.py` เขียนตัวจำลอง Hogwild! แบบง่ายๆ:

- Worker สองตัว แต่ละตัวเป็น "LLM" แบบ deterministic ที่สร้าง token ได้หนึ่งในหลายหมวด (work-token, observe-token, coordinate-token) ตามความน่าจะเป็นที่กำหนดไว้
- Shared cache (เป็นแค่ list ของ token) ที่ worker ทั้งสองตัวอ่านและเขียน
- ตรรกะการประสานงานแบบง่าย: เมื่อ worker เห็นว่าอีกตัวสร้าง work-token ในหมวดหนึ่งได้มากพอแล้ว มันจะเลือกหมวดอื่น

ตัวจำลองจะรันตาม step budget ที่กำหนดไว้ตายตัว และรายงาน:

- จำนวน work-token ทั้งหมดที่สร้างได้
- เวลาจริงทั้งหมด (จำนวน step ของ worker)
- speedup ที่ได้จริงเมื่อเทียบกับ worker เดียว
- trace ว่า worker ตัวไหนเขียน token อะไร

### ขั้นที่ 1: shared cache

list ที่ worker ทั้งสองตัว append เข้าไป ในการใช้งานจริงควรใช้ Python `threading.Lock` locking แบบง่ายๆ แต่ในที่นี้เราจำลองด้วย counter

### ขั้นที่ 2: loop ของ worker

worker แต่ละตัวทำสิ่งต่อไปนี้ในทุก step:

- อ่าน shared cache ปัจจุบัน
- ตัดสินใจว่าจะเขียน token หมวดไหน โดยดูจากสิ่งที่มีอยู่แล้วใน cache
- เขียน token หนึ่งตัว

### ขั้นที่ 3: heuristic การประสานงาน

ถ้าหมวด X มี token อยู่ใน cache แล้ว K ตัว และ worker ตั้งใจจะเขียนหมวด X worker จะสลับไปเขียนหมวด Y นี่เป็น stand-in แบบ toy ของพฤติกรรม "เห็นว่าเรื่องนี้ถูกครอบคลุมแล้ว ก็ไปทำอย่างอื่นแทน" ของ reasoning model

### ขั้นที่ 4: วัด speedup

รันตัวจำลองด้วย N=1 worker และ N=2 workers โดยใช้ step budget รวมเท่ากัน นับจำนวน work-token ที่สร้างได้ N=2 ควรให้ work-token มากกว่าประมาณ 1.5-1.8 เท่า เพราะการแบ่งงานที่ขับเคลื่อนด้วยการประสานงาน

### ขั้นที่ 5: ทดสอบการประสานงานด้วยความเครียด

ลดความไวของ heuristic การประสานงานลง แล้วรันใหม่ สังเกตว่าถ้าการประสานงานไม่ดี N=2 จะสร้าง token เดิมซ้ำซ้อน และ speedup ตกลงต่ำกว่า 1 ผลนี้ตรงกับข้อสังเกตในงานวิจัย: เทคนิคนี้ใช้ได้ก็ต่อเมื่อ worker มีความสามารถในการให้เหตุผลพอที่จะประสานงานกันเองได้

## นำไปใช้งาน (Use It)

การนำ Hogwild! ไปใช้งานจริงในระบบ production ณ เดือนเมษายน 2026 ยังอยู่ในระดับงานวิจัย implementation อ้างอิงจาก Yandex/HSE/IST ใช้ PyTorch และมุ่งเป้าไปที่การตั้งค่าแบบ multi-process บน node เดียว กับโมเดล DeepSeek-R1 และ QwQ

แนวทางการนำไปใช้อย่างใช้งานได้จริง:

1. Profile workload ของงาน reasoning ของคุณ วัดสัดส่วนของ token ที่เป็นการสำรวจ (หลายกลยุทธ์, การวิเคราะห์เป็นกรณี, การค้นหา) เทียบกับ token แบบเส้นตรง
2. ถ้าการสำรวจมีสัดส่วนสูงสุด ให้ทดลอง Hogwild! แบบ worker สองตัว แล้ววัดการปรับปรุงของ wall time
3. ถ้าการปรับปรุงต่ำกว่า 1.3 เท่า แสดงว่าคุณอยู่ในระบอบที่การประสานงานเป็นตัวกำหนด ให้กลับไปใช้ worker เดียว
4. ถ้าการปรับปรุงเกิน 1.5 เท่า ให้เพิ่มเป็น N=4 แล้ววัดอีกครั้ง โดยทั่วไปผลตอบแทนที่ลดลงจะเริ่มชัดเจนที่ประมาณ N=4-8

ผสมกับ speculative decoding ได้: worker แต่ละตัวของ Hogwild! สามารถใช้ spec decode ได้เองอย่างอิสระ speedup ทั้งสองจะคูณกัน (โดยประมาณ) ทำให้ spec decode 3 เท่ากับ Hogwild! 1.8 เท่า ได้ผลรวม 5.4 เท่าเมื่อเทียบกับการ decode แบบ worker เดียวตามปกติ

## นำไปใช้จริง (Ship It)

บทเรียนนี้ผลิต `outputs/skill-parallel-inference-router.md` เมื่อได้ reasoning workload profile (token budget, task parallelism profile, model family, deployment target) มันจะเลือกกลยุทธ์ระหว่าง voting, tree-of-thought, multi-agent, Hogwild! และ speculative decoding

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ด้วยการตั้งค่าเริ่มต้น ยืนยันว่าการตั้งค่า Hogwild! N=2 ให้ work-token มากกว่า baseline N=1 ในเวลา wall time เท่ากัน

2. ลดความแรงของ heuristic การประสานงาน (ตั้งค่า `coordination_weight=0.1`) รันใหม่ แสดงให้เห็นว่า speedup ตกลงอย่างรวดเร็ว อธิบายเหตุผล: worker จะทำงานซ้ำซ้อนกันเมื่อประสานงานกันไม่ได้

3. คำนวณ speedup ที่คาดหวังของ Hogwild! สำหรับงาน reasoning 50k token ด้วย `p=0.8, c=500` และ N=4 workers ทำเช่นเดียวกันสำหรับงาน chat 1k token ด้วย `p=0.3, c=200` และ N=4 ทำไมอันหนึ่งถึงได้ผลดี ส่วนอีกอันขาดทุน

4. อ่าน Section 4 ของ paper Hogwild! (การประเมินเบื้องต้น) ระบุ failure mode สองแบบที่ผู้เขียนรายงาน อธิบายว่า coordination prompt ที่ดีขึ้นจะช่วยลดแต่ละแบบได้อย่างไร

5. รวม Hogwild! กับ speculative decoding ใน toy: ให้แต่ละ worker ใช้ spec-decode 2-token ภายในตัวเอง รายงาน speedup แบบคูณ ปัญหาเรื่อง bookkeeping อะไรเกิดขึ้นเมื่อ worker สองตัวต้องการต่อ prefix เดียวกันใน shared cache

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| Hogwild! | "Parallel workers, shared cache" | N instances ของ LLM ตัวเดียวกันที่รันพร้อมกันโดยใช้ shared KV cache ตัวเดียว การประสานงานเกิดขึ้นเองผ่านการ self-prompting |
| Shared KV cache | "The coordination medium" | KV buffer ตัวเดียวที่โตขึ้นเรื่อยๆ ซึ่ง worker ทุกตัวอ่านและเขียน ทำให้ token มองเห็นกันได้ทันทีระหว่าง worker |
| Emergent coordination | "No training needed" | LLM ที่มีความสามารถด้าน reasoning สามารถอ่าน shared cache และแบ่งงานกันได้โดยไม่ต้อง fine-tune หรือมี protocol ที่ระบุไว้ชัดเจน |
| Coordination overhead (c) | "Tokens spent orienting" | ต้นทุนต่อ worker ของการอ่าน cache ที่ยาวขึ้นและตัดสินใจว่าจะทำอะไร ต้องให้น้อยเมื่อเทียบกับเวลา decode ทั้งหมด |
| Parallelizable fraction (p) | "What can run in parallel" | ความขนานในระดับ task: สัดส่วนของงานทั้งหมดที่ไม่ได้เป็นลำดับตามธรรมชาติ |
| RoPE enables Hogwild! | "Rotary positions are shift-invariant" | เพราะ position เป็นการหมุน การเขียนลง shared cache จึงไม่ต้องคำนวณ token ก่อนหน้าใหม่ |
| Voting ensemble | "Run N, pick the majority" | topology ของ parallel inference ที่ง่ายที่สุด ใช้ได้ดีกับ classification แต่ใช้กับการให้เหตุผลยาวๆ ได้น้อยกว่า |
| Tree of thought | "Branch and prune" | กลยุทธ์การให้เหตุผลที่สำรวจหลาย branch แล้วตัดทิ้ง มีตรรกะการประสานงานที่ชัดเจน |
| Multi-agent framework | "Assign sub-tasks" | แต่ละ agent ได้บทบาทของตัวเอง มี coordinator จัดการ และมี protocol overhead สูง |

## อ่านเพิ่มเติม (Further Reading)

- [Rodionov et al. — Hogwild! Inference: Parallel LLM Generation via Concurrent Attention (arXiv:2504.06261)](https://arxiv.org/abs/2504.06261) — paper Hogwild! การประเมินเบื้องต้นบน QwQ และ DeepSeek-R1
- [Recht, Re, Wright, Niu — Hogwild!: A Lock-Free Approach to Parallelizing Stochastic Gradient Descent (arXiv:1106.5730, NeurIPS 2011)](https://arxiv.org/abs/1106.5730) — Hogwild! ต้นฉบับ ที่มาของชื่อ
- [Su et al. — RoFormer: Enhanced Transformer with Rotary Position Embedding (arXiv:2104.09864)](https://arxiv.org/abs/2104.09864) — RoPE คุณสมบัติที่ทำให้การ inference แบบ shared-cache เป็นไปได้
- [Yao et al. — Tree of Thoughts: Deliberate Problem Solving with Large Language Models (arXiv:2305.10601)](https://arxiv.org/abs/2305.10601) — กลยุทธ์การให้เหตุผลแบบ tree-of-thought ที่ Hogwild! ตั้งอยู่ในแกนที่ตั้งฉากกัน
- [Leviathan et al. — Fast Inference from Transformers via Speculative Decoding (arXiv:2211.17192)](https://arxiv.org/abs/2211.17192) — speculative decoding ความขนานภายในลำดับเดียวที่ Hogwild! ผสานเข้าด้วยกันได้
- [Hogwild! reference PyTorch implementation](https://github.com/eqimp/hogwild_llm) — แหล่งอ้างอิงหลักของการทดลองใน paper
