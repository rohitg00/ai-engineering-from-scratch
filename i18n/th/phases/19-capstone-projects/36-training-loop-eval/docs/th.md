# การเทรนลูปและการประเมินผล (Training Loop and Evaluation)

> ลูปที่ไม่วัดผลก็คือลูปที่โกหก บทเรียนนี้สร้างลูปการเทรนที่ขับเคลื่อนโมเดล GPT: AdamW พร้อมการแบ่งกลุ่ม weight decay, learning rate schedule แบบ warmup ตามด้วย cosine, ตัวช่วย `calc_loss_batch`, การรันรอบ `evaluate_model` บนข้อมูล held out, การตรวจสอบเชิงคุณภาพ `generate_and_print_sample` ทุก K steps และ JSONL log ของ loss ที่คุณนำไปพล็อตกราฟภายหลังได้ โครงสร้างเดียวกันนี้ใช้เทรน decoder LLM ทุกตัวที่คุณจะสร้างในอนาคต

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30 to 35
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้างลูปการเทรนที่คำนวณ cross entropy loss โดยจัดการ input และ target ให้ตรงกันสำหรับการทำนาย next token
- ตั้งค่า AdamW โดยใช้ weight decay กับ weight tensor เท่านั้น ไม่ใช้กับ LayerNorm หรือ bias tensor
- เขียน learning rate schedule ที่มี linear warmup และ cosine decay แล้วอ่านค่า LR ที่เปลี่ยนไปตามเวลา
- ประเมินผลบน held out split ด้วย `evaluate_model` เพื่อให้ eval loss เทียบกันได้ข้ามการรันแต่ละครั้ง
- สร้างตัวอย่างเชิงคุณภาพทุก K steps ด้วย `generate_and_print_sample` เพื่อจับ divergence ก่อนที่ loss curve จะแสดงออกมา
- บันทึก loss ราย step ลง JSONL เพื่อให้คุณโหลด พล็อต และส่งมอบ training log ได้

## ปัญหา (The Problem)

สคริปต์เทรนที่แค่ print loss แล้วไม่ทำอะไรอีกเลย จะล้มเหลวได้สามแบบ มันบอกคุณไม่ได้ว่า loss ลดลงด้วยเหตุผลที่ถูกต้องหรือไม่ (โมเดลอาจ overfit กับ training set โดยไม่เคยเรียนรู้อะไรเลย) มันบอกคุณไม่ได้ว่า divergence กำลังเริ่มเกิดขึ้นหรือไม่ (loss อาจพุ่งขึ้นใน step เดียวแล้วกลับมาปกติ หรือพุ่งใน step เดียวแล้วระบบล่มไปเลย) และมันบอกคุณไม่ได้ว่าโมเดลเรียนรู้อะไรไปบ้าง (loss เป็นค่าเดียว ส่วนตัวอย่างที่สร้างขึ้นคือทั้งย่อหน้า) ความล้มเหลวทั้งสามแบบนี้จะซ่อนตัวอยู่ จนกว่าลูปจะวัดผล

ลูปในบทเรียนนี้วัดผลสามทาง ได้แก่ loss บน training batch ทุก step, loss บน held out batch ทุก K steps และข้อความต่อเนื่องที่สร้างจาก prompt คงที่ทุก K steps training log จะถูกเก็บเป็น JSONL เพื่อให้ artifact นั้นเป็นหลักฐานยืนยันการทำงานของลูป

## แนวคิด (The Concept)

```mermaid
flowchart TB
  D[(Token tensor<br/>train + val)] --> B[Make batches<br/>input + target shift by one]
  B --> F[Forward<br/>logits]
  F --> L[Cross entropy<br/>flatten over batch and time]
  L --> Bw[Backward]
  Bw --> Cg[Clip grad norm]
  Cg --> Step[AdamW step]
  Step --> Sched[Cosine LR schedule]
  Sched --> JL[Append step record<br/>to losses.jsonl]
  JL --> Probe{Step is a probe step?}
  Probe -- yes --> Eval[evaluate_model on val]
  Probe -- yes --> Sample[generate_and_print_sample]
  Probe -- no --> Next[Next step]
  Eval --> Next
  Sample --> Next
```

สองส่วนที่ไม่ชัดเจนนักคือการจัดแนว loss และการแบ่งกลุ่ม decay ของ AdamW

### การจัดแนว loss

โมเดลทำนาย next token ในทุกตำแหน่ง หาก input batch เป็น tokens `[t0, t1, t2, t3]` target batch ต้องเป็น `[t1, t2, t3, t4]` Cross entropy จะถูกคำนวณบน shape แบบ flat `(batch * seq, vocab)` เทียบกับ target แบบ flat `(batch * seq,)` ถ้าลืม shift ไป คุณจะเทรนโมเดลให้ทำนายตัวเอง ซึ่งจะลู่เข้าสู่ loss ศูนย์ทั้งที่ไม่ได้เรียนรู้อะไรที่มีประโยชน์เลย

### การแบ่งกลุ่ม decay ของ AdamW

Weight decay ทำหน้าที่ regularize weight tensor แต่ไม่ใช้กับ normalization scale หรือ bias ถ้าใส่ decay ให้ LayerNorm scale มันจะค่อย ๆ ดัน scale ไปหาศูนย์และทำให้ normalization พัง การใส่ decay ให้ bias ไม่ได้ก่อความเสียหายในเชิงคณิตศาสตร์ แต่เป็นการสิ้นเปลืองรอบการคำนวณเปล่า ๆ การแบ่งกลุ่มมาตรฐานคือ tensor ที่มีรูปร่างเป็นเมทริกซ์ (linear weights, embedding tables) ได้รับ decay ส่วนอะไรก็ตามที่ดูเหมือน scale หรือ shift จะไม่ได้รับ

### ตาราง warmup ร่วมกับ cosine

Warmup จะเพิ่ม learning rate จากศูนย์ไปยังค่าเป้าหมายในช่วงไม่กี่ร้อย steps เพื่อให้ optimizer state มีเวลาสะสมค่า Cosine decay จะลด learning rate กลับเข้าใกล้ศูนย์ในช่วง steps ที่เหลือ เพื่อให้ช่วงท้ายของการเทรน fine tune weight ด้วย step size ที่เล็ก การผสมสองแบบนี้เป็น schedule ที่พบบ่อยที่สุดในการเทรน LLM แบบ open weights เพราะช่วยตัดจุดที่เปราะบางส่วนใหญ่ออกไปได้ในพันสเต็ปแรกและพันสเต็ปสุดท้าย

### การประเมินบนข้อมูล held out

`evaluate_model` รันจำนวน batch คงที่จาก validation split สะสม loss หารด้วยจำนวน batch แล้วคืนค่า ไม่มี gradient ไม่มี dropout ตัวเลขนี้จะทำซ้ำได้ข้ามการรันแต่ละครั้งหากใช้ seed และ split เดิม การรายงาน held out loss ควบคู่กับ training loss คือวิธีที่คุณใช้สังเกต overfitting

### การสุ่มตัวอย่างเชิงคุณภาพในฐานะสัญญาณเตือนล่วงหน้า

โมเดลที่ training loss ลดลงสวยงามแต่ตัวอย่างที่สร้างออกมาเป็น token เดียวกันทั้งหมด ถือว่าพังแล้ว โมเดลที่ loss curve ดูแบนราบแต่ตัวอย่างที่สร้างค่อย ๆ คมชัดเป็นคำที่สอดคล้องกันกำลังเรียนรู้อยู่ การตรวจสอบเชิงคุณภาพทำงานได้เร็วกว่าการอ่าน curve ทั้งหมด และจับ mode ที่ scalar มองไม่เห็นได้

```figure
cap-training-loop
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `make_batches(token_ids, batch_size, context_length)` ซึ่งหั่น token tensor ที่ยาวให้เป็นคู่ input และ target
- `calc_loss_batch(model, inputs, targets)` ซึ่ง forward, flatten และคืนค่า cross entropy แบบ scalar
- `evaluate_model(model, val_loader, max_batches)` ซึ่งวนรอบ validation batch จำนวนคงที่โดยไม่ใช้ grad และคืนค่า mean loss
- `generate_and_print_sample(model, prompt, max_new_tokens)` ซึ่งรันฟังก์ชัน generation จากบทเรียนที่ 35 กับ prompt คงที่ และ print ผลลัพธ์
- `build_param_groups(model, weight_decay)` ซึ่งสร้าง parameter list ของ AdamW สองกลุ่ม
- `cosine_with_warmup(step, warmup_steps, total_steps, max_lr, min_lr)` ซึ่งคืนค่า LR ณ step ที่กำหนด
- `train(...)` ซึ่งรันลูป บันทึก `outputs/losses.jsonl` และ print eval loss กับตัวอย่างทุก `eval_every` steps
- เดโมที่เทรนโมเดลขนาดเล็กบนข้อมูลสังเคราะห์เป็นจำนวน step น้อย ๆ เขียน JSONL log และ print eval loss กับตัวอย่าง ณ จุดตรวจสอบ เดโมนี้รันเสร็จภายในไม่ถึงหนึ่งนาทีบน CPU

รันมัน:

```bash
python3 code/main.py
```

ผลลัพธ์: บรรทัด loss ราย step, eval loss ทุกจุดตรวจสอบ, ตัวอย่างที่สร้างทุกจุดตรวจสอบ และ `outputs/losses.jsonl` สุดท้ายที่คุณโหลดด้วย `json.loads` ทีละบรรทัดได้

## สแต็ก (Stack)

- `torch` สำหรับ autograd, optimizer และ modules
- `main.py` เขียนใหม่ในเครื่องสำหรับ `GPTModel` จากบทเรียนที่ 35 และโมดูลสนับสนุน

## รูปแบบที่ใช้จริงในงานโปรดักชัน (Production patterns in the wild)

รูปแบบสามอย่างนี้จะเปลี่ยนลูปในตำราให้เป็นสิ่งที่คุณปล่อยให้รันข้ามคืนได้

**Gradient norm clipping เป็นสิ่งที่ขาดไม่ได้** batch ที่ไม่ดี (ข้อมูลผิดปกติ, LR พุ่งขึ้น, หรือกรณีขอบเชิงตัวเลข) จะสร้าง gradient ขนาดใหญ่ที่ลบการเทรนหลายชั่วโมงทิ้งได้ `torch.nn.utils.clip_grad_norm_(params, max_norm=1.0)` หลัง `backward` และก่อน `step` จะทำให้ optimizer อยู่ในช่วงที่ปลอดภัย ค่า clipping เป็น free parameter โดยค่า 1 คือค่าเริ่มต้นที่ใช้ได้กับการตั้งค่าส่วนใหญ่

**JSONL logging ที่กลับมาเทรนต่อได้ ไม่ใช่ pickled state** ค่า loss ราย step ที่บันทึกเป็น `{"step": int, "train_loss": float, "lr": float}` บรรทัดใน JSONL ทนทาน: หากระบบล่มก็ยังเหลือ artifact ที่อ่านได้ คุณใช้ grep ได้ พล็อตด้วย Python สามสิบบรรทัดได้ และกลับมาเทรนต่อได้โดยอ่าน step สุดท้าย Pickled state ผูกคุณไว้กับ module layout ที่สร้างไฟล์นั้นพอดี ซึ่งเปราะบางเมื่อมีการ refactor

**Eval batch ดึงมาจากช่วงคงที่** validation tokens จะถูกหั่นเป็น batch ตอนเริ่มสคริปต์ ไม่ใช่หั่นระหว่างทาง ความสามารถในการทำซ้ำได้ขึ้นอยู่กับการที่ eval batch เหมือนกันทุกการรัน ไม่เช่นนั้นการเทียบ eval loss ระหว่างสองการรันจะวัดการสุ่มลำดับ batch พอ ๆ กับวัดตัวโมเดล

## นำไปใช้ (Use It)

- ลูปในบทเรียนนี้เป็นโครงสร้างเดียวกับที่ใช้เทรนโมเดลขนาด 124M บนข้อมูลจริง เพียงสลับ token tensor สังเคราะห์ด้วย loader แบบ `datasets` ลูปก็จะทำงานได้โดยไม่ต้องแก้
- JSONL log คือ deliverable ที่เปลี่ยนการเทรนหนึ่งครั้งให้กลายเป็นหลักฐาน บทเรียนถัดไปจะใช้มันเปรียบเทียบ checkpoint ที่เพิ่งเทรนใหม่กับตัวที่ pretrained มาแล้ว
- การตรวจสอบตัวอย่างเชิงคุณภาพคือตัวดักจับที่ scalar loss ไม่สามารถแทนที่ได้

## แบบฝึกหัด (Exercises)

1. เพิ่ม unit test `weight_decay_groups()` เพื่อยืนยันว่า parameter ของ scale และ bias ไปอยู่ในกลุ่ม no decay ส่วน linear และ embedding weights ไปอยู่ในกลุ่ม decay
2. แทนที่ token สุ่มสังเคราะห์ด้วย byte จากไฟล์ข้อความขนาดเล็ก เพื่อให้เดโมเทรนบนข้อมูลที่อ่านออก ตรวจสอบว่าตัวอย่างที่สร้างใช้ตัวอักษรที่มีอยู่ในไฟล์
3. เพิ่ม `min_lr` floor ที่ 10 เปอร์เซ็นต์ของ `max_lr` ลงใน cosine schedule แล้วพล็อตใหม่
4. บันทึก checkpoint ทุก `eval_every` steps นอกเหนือจาก JSONL log เพิ่ม flag `resume_from` ที่โหลด model state และ optimizer state กลับมา
5. บันทึก throughput ราย step (tokens ต่อวินาที) ควบคู่กับ loss และยืนยันว่ามันคงอยู่ในช่วงที่เสถียร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Loss alignment | "เลื่อนทีละหนึ่ง" | input tokens ที่ตำแหน่ง 0..T-1 และ target tokens ที่ตำแหน่ง 1..T; cross entropy คำนวณบน shape แบบ flatten |
| Decay split | "สองกลุ่ม" | AdamW รับ tensor รูปเมทริกซ์พร้อม weight decay และ tensor ของ scale หรือ bias โดยไม่มี decay |
| Warmup | "ไต่ขึ้น" | learning rate ไต่ขึ้นจากศูนย์ไปยังค่าเป้าหมายในจำนวน step คงที่ เพื่อให้ optimizer state มีเวลาสะสมค่า |
| Eval batches | "Held out batches" | ช่วงคงที่ของ validation token tensor ที่หั่นครั้งเดียวตอนเริ่มสคริปต์ และใช้เหมือนกันทุกครั้งที่ probe |
| Qualitative probe | "Sample print" | การสร้างข้อความสั้น ๆ จาก prompt คงที่ที่ print ทุก K steps เพื่อจับความล้มเหลวที่ loss เพียงอย่างเดียวซ่อนไว้ |

## อ่านเพิ่มเติม (Further Reading)

- Phase 19 บทเรียนที่ 35 สำหรับโมเดลที่ลูปนี้ขับเคลื่อน
- Phase 19 บทเรียนที่ 37 สำหรับการโหลด pretrained weights เข้าสู่โมเดลเดียวกัน
- Phase 10 บทเรียนที่ 04 (การ pre-train mini GPT) สำหรับขั้นตอนกับข้อมูลจริง
- Phase 10 บทเรียนที่ 10 (การประเมินผล) สำหรับพื้นที่การประเมินผลที่กว้างกว่า cross entropy loss
