# Cosine LR พร้อม Linear Warmup (Cosine LR with Linear Warmup)

> learning-rate schedule เป็นการตัดสินใจที่สำคัญเป็นอันดับสองรองจาก loss function AdamW ที่ใช้ cosine decay ร่วมกับ linear warmup เป็นค่าเริ่มต้นที่นิยมใช้ในการเทรน language model ปัจจุบัน เพราะช่วยให้โมเดลเห็นขนาดก้าวที่มีผลจริงเพียงเล็กน้อยในหนึ่งพัน update แรกที่เปราะบาง จากนั้นเพิ่มขึ้นจนถึงค่า peak ที่กำหนด แล้วลดลงอย่างราบรื่นเข้าใกล้ศูนย์ บทเรียนนี้จะเขียน schedule ดังกล่าว พล็อตเส้นโค้งตาม training step, log gradient norm เทียบกับ schedule และพิสูจน์ว่า schedule ทำงานถูกต้องตามขอบเขตของ warmup, peak และ decay

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน AdamW optimizer ที่เชื่อมกับ cosine learning-rate schedule พร้อม linear warmup
- คำนวณค่าที่แน่นอนของ schedule ที่ step ใดก็ได้ โดยไม่มี floating-point drift ข้ามการรัน
- log gradient L2 norm เคียงคู่กับ learning rate เพื่อให้สังเกตสุขภาพของการเทรนได้
- แสดง schedule เป็น text plot ที่อ่านด้วยตาได้ และเป็น CSV ที่เครื่องมือใดก็ใช้ได้

## ปัญหา (The Problem)

training update พันครั้งแรกคือช่วงที่ผันผวนที่สุด น้ำหนักของโมเดลยังอยู่ใกล้ค่าเริ่มต้น ค่าประมาณ second-moment แบบ running ของ optimizer ยังไม่นิ่ง gradient norm มีค่าสูงและมี noise มาก ถ้า learning rate อยู่ที่ peak ในระหว่าง update เหล่านี้ โมเดลจะ diverge ไปเลย หรือไม่ก็ติดอยู่ที่ loss plateau ที่ไม่มีวันหลุดออกมาได้ วิธีแก้ที่รู้จักกันดีมีสองอย่าง คือ gradient clipping ซึ่งเป็นหัวข้อของ Phase 19 บทที่ 45 และ learning-rate schedule ที่เริ่มต้นจากค่าน้อยแล้วค่อยๆ เพิ่มขึ้น

cosine-with-warmup schedule มีสามช่วง ตั้งแต่ step ศูนย์ถึง step `warmup_steps` learning rate จะเพิ่มขึ้นเชิงเส้นจากศูนย์ไปยัง peak ที่กำหนด `lr_max` ตั้งแต่ step `warmup_steps` ถึง step `total_steps` learning rate จะเดินตามครึ่งบนของเส้นโค้ง cosine โดยลดลงจาก `lr_max` ไปยัง `lr_min` หลังจาก `total_steps` learning rate จะถูกตรึงไว้ที่ `lr_min` เพื่อให้ trainer ที่ตั้งค่าผิดและเดินเลยจุดสิ้นสุดไม่หลุดออกจาก schedule โดยไม่รู้ตัว

ปัญหาในการสร้างคือ schedule มักผิดแบบ off-by-one ได้ง่าย ข้อผิดพลาดนี้จะโผล่ขึ้นมาหลังจากรันเทรนไปหกชั่วโมง ในรูปของ learning rate ที่สูงหรือต่ำเกินไป 1 เปอร์เซ็นต์ ณ จังหวะที่โมเดลเริ่ม overfit ซึ่งมองไม่เห็นเลย เว้นแต่จะทดสอบ schedule ที่ขอบเขตอย่างครบถ้วน

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Step[Training step] --> Branch{step state}
  Branch -- step <= warmup --> Linear[Linear ramp from 0 to lr_max]
  Branch -- warmup < step <= total --> Cosine[Cosine decay from lr_max to lr_min]
  Branch -- step > total --> Floor[Pin at lr_min]
  Linear --> Apply[AdamW.step]
  Cosine --> Apply
  Floor --> Apply
  Apply --> GradNorm[Compute gradient L2 norm]
  GradNorm --> Log[Step log row]
  Log --> Plot[Text plot + CSV]
```

### สูตร Warmup

สำหรับ `step` ใน `[0, warmup_steps]` โดยที่ `warmup_steps > 0` learning rate คือ `lr_max * step / warmup_steps` กรณีเสื่อมสภาพ `warmup_steps = 0` ถือว่า "ไม่มี warmup" คือ schedule เริ่มที่ `lr_max` ตั้งแต่ step ศูนย์ และเข้าสู่ cosine decay ทันที test harness บางตัวส่ง `warmup_steps = 0` เพื่อตรวจว่า schedule ยังสร้างเส้นโค้งที่ใช้งานได้

### สูตร Cosine

สำหรับ `step` ใน `(warmup_steps, total_steps]` learning rate คือ `lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))` โดยที่ `progress = (step - warmup_steps) / max(1, total_steps - warmup_steps)` ที่ `step = warmup_steps` ค่า cosine เท่ากับ `cos(0) = 1` ซึ่งให้ `lr_max` ตรงกับจุดสิ้นสุดของ warmup พอดี ที่ `step = total_steps` ค่า cosine เท่ากับ `cos(pi) = -1` ซึ่งให้ `lr_min` ตรงกับจุดสิ้นสุดของ decay พอดี

ความต่อเนื่องที่จุดปลายทั้งสองไม่ได้เกิดขึ้นโดยบังเอิญ นี่คือเหตุผลที่ schedule ถูกเขียนเป็นฟังก์ชันเดียวบน `step` ไม่ใช่ฟังก์ชันสามตัวที่นำมาต่อกัน schedule ที่ต่อกันจะเสียขอบเขตหนึ่งไปทันทีที่มีการเปลี่ยน `lr_max`

### Floor หลังจบ total steps

สำหรับ `step > total_steps` learning rate จะคงอยู่ที่ `lr_min` สัญญานี้ชัดเจน: schedule ไม่ throw error และไม่ extrapolate แต่จะตรึงที่ floor แล้วให้ trainer log คำเตือน trainer ที่ต้องการขยายการเทรนให้เปลี่ยน `total_steps` ของ schedule ไม่ใช่เปลี่ยน loop

### การ log gradient norm เคียงคู่กับ rate

schedule เป็นเพียงครึ่งหนึ่งของสุขภาพการเทรน อีกครึ่งหนึ่งคือ gradient norm training loop จะ log ทั้งสองค่าในทุก step การเทรนที่ diverge จะเห็น gradient norm พุ่งขึ้นก่อน loss warmup ที่จูนมาดีจะทำให้ norm เพิ่มขึ้นเชิงเส้นตาม rate ส่วน peak ที่แรงเกินไปจะแสดงออกมาเป็น norm ที่ยังสูงอยู่หลังจบ warmup dataset บนดิสก์คือ `step, lr, grad_l2_norm, loss` CSV เป็นบันทึกถาวรเพียงอย่างเดียว

```figure
cap-cosine-warmup
```

## เขียนโค้ด (Build It)

`code/main.py` เขียนส่วนต่อไปนี้:

- `CosineWithWarmup` - ฟังก์ชันแบบ stateless `lr(step) -> float` บน schedule ที่กำหนดไว้
- `TrainState` - ห่อโมเดล, `AdamW` optimizer และ schedule เข้าด้วยกันเป็นฟังก์ชัน step เดียว
- `TrainState.step` - รัน forward pass หนึ่งครั้ง, backward pass หนึ่งครั้ง, log gradient L2 norm และใช้ `lr(step)` กับ optimizer
- `plot_schedule_ascii` - แสดง schedule เป็น text plot ที่อ่านด้วยตาได้
- `write_schedule_csv` - ส่งออกหนึ่งแถวต่อหนึ่ง step พร้อม learning rate

demo ท้ายไฟล์จะสร้างโมเดล `nn.Linear` ขนาดเล็ก เทรน 20 step บน input batch ที่ตรึงไว้ แล้วพิมพ์ learning rate, gradient norm และ loss ของแต่ละ step นอกจากนี้ยังแสดง schedule เป็น text plot เพื่อตรวจสอบด้วยสายตา

รัน:

```bash
python3 code/main.py
```

สคริปต์จะจบด้วย exit code ศูนย์ และพิมพ์ training log ของแต่ละ step พร้อม plot ของ schedule

## รูปแบบสำหรับ Production (Production Patterns)

มีสี่รูปแบบที่ยกระดับ schedule ให้เป็น artifact ระดับ production

**schedule อยู่ใน config ไม่ใช่ในโค้ด** trainer อ่าน `warmup_steps`, `total_steps`, `lr_max`, `lr_min` จาก config แบบ YAML หรือ JSON ที่ commit ไว้ใน git schedule จึงทำซ้ำได้เพราะ config เป็นแบบ content-addressed และตรวจสอบย้อนหลังได้เพราะ config เป็นส่วนหนึ่งของ PR diff

**step counter เป็นแบบเพิ่มทางเดียวและแยกจาก epoch** framework บางตัวสับสนระหว่าง step กับ epoch เมื่อ dataset ถูกแบ่ง shard หรือ dataloader เริ่มใหม่ schedule จึงอ่าน `global_step` จาก checkpoint ของ trainer ไม่ใช่จาก counter ในเครื่อง การรันที่ resume จะเดินต่อที่ตำแหน่งของ schedule ได้ถูกต้อง เพราะ step counter คือแกนที่คงอยู่ถาวร

**plot ของ schedule อยู่ใน run directory** ทุกการรันเทรนจะเขียน `outputs/lr_schedule.png` (หรือใน lesson นี้คือ text plot) ลงใน run directory ของตัวเอง ผู้รีวิวที่เปิดดู directory ก็ตรวจสอบ schedule ได้เลยโดยไม่ต้องรันซ้ำ วิธีนี้จับบั๊กประเภท schedule ตั้งค่าผิดได้ตั้งแต่ตอน PR

**schema ของแถว log ตายตัว** `step, lr, grad_l2_norm, loss` เรียงตามลำดับนี้ notebook หรือ dashboard ปลายทางอ่านตาม schema นี้ การเปลี่ยนชื่อคอลัมน์โดยไม่เพิ่มเลข version จะทำให้ dashboard ที่มีอยู่ทั้งหมดใช้งานไม่ได้

## การนำไปใช้ (Use It)

รูปแบบสำหรับ production:

- **sweep ค่า peak ก่อนอย่างอื่น** `lr_max` เป็นปุ่มปรับที่อ่อนไหวที่สุด ให้ sweep บนโมเดลเล็กก่อน ค่า `lr_max` ที่เหมาะสมเปลี่ยนตามขนาดโมเดลเพียงเล็กน้อย ผล sweep จากโมเดลเล็กจึงเป็น prior ที่น่าเชื่อถือ
- **warmup เป็นสัดส่วนของ total steps ไม่ใช่จำนวนสัมบูรณ์** การรัน 200 ล้าน step ที่มี warmup 2,000 step จะเริ่มที่ peak เกือบทันที ส่วนการรัน 20,000 step ที่ใช้จำนวนเท่ากันจะ warmup ถึง 10 เปอร์เซ็นต์ ให้กำหนด warmup เป็นสัดส่วน (โดยทั่วไป 1-3 เปอร์เซ็นต์) เพื่อให้ schedule ปรับตามความยาวของการเทรน
- **`lr_min` ไม่เป็นศูนย์โดยตั้งใจ** floor ที่เท่ากับ 10 เปอร์เซ็นต์ของ `lr_max` ช่วยให้ optimizer ยังเรียนรู้ต่อในช่วงหางยาว schedule แบบ `lr_min = 0` จะให้เส้นโค้งการเทรนที่ดูดีมากบน plot แต่ได้โมเดลที่ยังเทรนไม่เสร็จจริง

## ส่งมอบเลย (Ship It)

`outputs/skill-cosine-warmup.md` ในโปรเจกต์จริงจะอธิบายว่า config ใดเก็บ schedule, global counter อ่านมาจาก trainer step ใด และ sweep ของ `lr_max` ใดที่ให้ค่าที่นำไป deploy lesson นี้ส่งมอบตัว engine

## แบบฝึกหัด (Exercises)

1. เพิ่ม schedule แบบ inverse-square-root แล้วเปรียบเทียบบนการเทรนจำลอง 200 step เส้นโค้งใดให้ loss สุดท้ายต่ำกว่า
2. เพิ่ม flag `--restart` ที่เพิ่ม warmup รอบที่สองที่ `total_steps / 2` จงอธิบายพร้อมเหตุผลว่า warm restart ช่วยหรือทำให้แย่ลงในการรันจำลองนี้
3. เพิ่ม unit test ว่า schedule ต่อเนื่อง: เมื่อ `warmup_steps > 0` ในทุก step ของ `[0, total_steps]` ผลต่าง `|lr(step+1) - lr(step)|` ต้องถูกจำกัดด้วยค่าที่มากกว่าระหว่างความชันของ warmup `lr_max / warmup_steps` กับความชันสูงสุดของ cosine `pi * (lr_max - lr_min) / (2 * (total_steps - warmup_steps))` ช่วง cosine ที่สั้นอาจชันกว่าช่วง warmup ดังนั้นการใช้ความชันของ warmup อย่างเดียวจึงไม่ใช่ขอบเขตที่ปลอดภัย
4. เชื่อม schedule เข้ากับ `torch.optim.lr_scheduler.LambdaLR` เพื่อให้ใช้ร่วมกับโค้ดของ framework ได้ lesson นี้ใช้ฟังก์ชัน step ธรรมดา แล้ว wrapper เปลี่ยนอะไรไปบ้าง
5. เพิ่ม flag `--plot-png` ที่เขียน plot จริงผ่าน `matplotlib` จงอธิบายพร้อมเหตุผลว่า text plot ของ lesson หรือ PNG เหมาะเป็นค่าเริ่มต้นสำหรับการรันใน CI มากกว่า

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Warmup | "เริ่มช้าๆ" | การเพิ่มเชิงเส้นจากศูนย์ไปยัง `lr_max` ตลอด `warmup_steps` update แรก |
| Cosine decay | "ลดลงอย่างราบรื่น" | เส้นโค้ง cosine ครึ่งบนจาก `lr_max` ไปยัง `lr_min` ตลอดจำนวน step ที่เหลือ |
| Floor | "หลังเทรนจบ" | ค่า `lr_min` คงที่ที่ schedule ตรึงไว้หลังจาก `total_steps` |
| Gradient norm | "L2 ของ grads" | Euclidean norm ของ gradient vector ที่ต่อกันทั้งหมด โดย log ทุก step |
| Global step | "แกนของ schedule" | step counter แบบเพิ่มทางเดียวที่คงอยู่ข้ามการ restart และขับเคลื่อน schedule |

## อ่านเพิ่มเติม (Further Reading)

- [Loshchilov and Hutter, SGDR: Stochastic Gradient Descent with Warm Restarts (arXiv 1608.03983)](https://arxiv.org/abs/1608.03983) - paper อ้างอิงของ cosine schedule
- [Loshchilov and Hutter, Decoupled Weight Decay Regularization (arXiv 1711.05101)](https://arxiv.org/abs/1711.05101) - paper อ้างอิงของ AdamW
- [PyTorch torch.optim.lr_scheduler](https://docs.pytorch.org/docs/stable/optim.html#how-to-adjust-learning-rate) - ฟังก์ชัน step ทำงานร่วมกับ scheduler ของ framework ได้อย่างไร
- Phase 19 · 42 - downloader ที่ corpus ของมันถูก schedule นี้ใช้
- Phase 19 · 43 - dataloader ที่ schedule พัฒนาร่วมกัน
- Phase 19 · 45 - gradient clipping และ AMP ซึ่งเป็นชั้นถัดไปใน loop
