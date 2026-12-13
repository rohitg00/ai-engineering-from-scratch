# Gradient Clipping และ Mixed Precision (Gradient Clipping and Mixed Precision)

> ออปติไมเซอร์และ schedule จากบทเรียนก่อนหน้าสมมติว่า gradient ปกติดี ซึ่งมักจะไม่เป็นเช่นนั้น batch ที่ผิดปกติเพียงชุดเดียวอาจทำให้ gradient norm พุ่งขึ้นถึงสามอันดับขนาด Mixed-precision training ทำให้ปัญหานี้รุนแรงขึ้นด้วยการทำให้ loss ฝั่ง FP16 เกิด overflow บทเรียนนี้เขียน safety belt สองอย่างที่ production training ขาดไม่ได้: gradient clipping ไปยัง global L2 norm ที่กำหนดค่าไว้ และ mixed-precision loop ที่ใช้ autocast กับ GradScaler เพื่อตรวจจับ NaN และ Inf ข้าม step นั้นอย่างเรียบร้อย และบันทึก scaling factor ไว้สำหรับการตรวจสอบย้อนหลัง

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 19 lessons 30-37
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณ global L2 norm ของ gradient ของพารามิเตอร์ทั้งหมด และ clip ในที่เดิมเมื่อค่าเกิน threshold ที่กำหนด
- ห่อ training step ด้วย autocast และ GradScaler เพื่อให้ forward และ backward pass ของ FP16 รอดจาก overflow ได้
- ตรวจจับ NaN และ Inf ใน loss หรือ gradient ข้าม optimizer step และบันทึกการข้ามนั้น
- รายงาน scaling factor ของ GradScaler ทุก step เพื่อให้เห็นลำดับของการข้าม step ที่ยาวได้ทันที

## ปัญหา (The Problem)

การเทรนที่รันได้ปกติเมื่อวานให้ loss curve ที่พุ่งขึ้นแนวดิ่งที่ step 8,217 ต้นเหตุคือ batch เดียวที่มี gradient norm เท่ากับ 4,200 ซึ่งมากกว่าค่าสูงสุดก่อนหน้าถึงยี่สิบเท่า หากไม่มี clipping ออปติไมเซอร์จะใช้ step ที่รีเซ็ตทุกสิ่งที่โมเดลเรียนรู้มาในชั่วโมงที่ผ่านมา แต่เมื่อใช้ global L2 clip ที่ norm 1.0 batch เดียวกันนี้จะให้ update ที่มี norm เท่ากับหนึ่ง loss ยังคงอยู่บนแนวโน้มเดิม และการเทรนก็รอด

Mixed-precision training เพิ่ม throughput ได้ 2-3 เท่า โดยคำนวณ forward pass และ backward pass ส่วนใหญ่ใน FP16 ข้อจำกัดคือ FP16 มีช่วงของ exponent ที่แคบ gradient ปกติที่ overflow ใน FP16 จะกลายเป็น Inf ซึ่งจะแพร่ต่อไปยังเลเยอร์ถัดไปในรูปของ NaN และทำให้น้ำหนักทุกตัวเป็น NaN ใน optimizer step ถัดไป PyTorch GradScaler แก้ปัญหานี้โดยคูณ loss ด้วย scaling factor ขนาดใหญ่ก่อน backward pass และหารค่า gradient ด้วย factor เดิมก่อน optimizer step หาก gradient ใดเป็น Inf หรือ NaN ณ ตอน unscale scaler จะข้าม step และลด scaling factor ลงครึ่งหนึ่ง แต่ถ้า N step ก่อนหน้าสะอาดทั้งหมด scaler จะเพิ่มเป็นสองเท่า ตลอดการเทรน factor จะค่อย ๆ ปรับไปถึงค่าสูงสุดที่ช่วง FP16 รองรับได้

ปัญหาในการสร้างคือการเชื่อมสองส่วนนี้ให้ถูกต้อง หากทำ clip ก่อน unscale threshold จะอยู่บน gradient ที่ scale แล้ว หากทำ clip หลัง unscale ลำดับการทำงานของ GradScaler ก็สำคัญ ลำดับที่ถูกต้องคือ: `scaler.scale(loss).backward()` แล้วตามด้วย `scaler.unscale_(optimizer)` แล้วตามด้วย `clip_grad_norm_` แล้วตามด้วย `scaler.step(optimizer)` แล้วตามด้วย `scaler.update()` ลำดับอื่นใดจะทำให้ loop เสียโดยไม่มีข้อผิดพลาดแจ้งให้เห็น

## แนวคิด (The Concept)

```mermaid
flowchart TD
  Forward[Forward in autocast] --> Loss[Loss in FP32]
  Loss --> Scale[scaler.scale loss]
  Scale --> Backward[Backward pass FP16 grads]
  Backward --> Unscale[scaler.unscale optimizer]
  Unscale --> NormCheck[Compute global L2 norm]
  NormCheck --> Detect{NaN or Inf?}
  Detect -- yes --> Skip[Skip step + log + scaler.update halves]
  Detect -- no --> Clip[Clip grads to max_norm]
  Clip --> StepOpt[scaler.step optimizer]
  StepOpt --> Update[scaler.update doubles or halves]
  Update --> NextStep[Next step]
  Skip --> NextStep
```

### Global L2 norm

Global L2 norm คือ Euclidean norm ของ gradient vector ที่ต่อกันทั้งหมด ไม่ใช่ norm ต่อพารามิเตอร์ PyTorch ใช้ฟังก์ชัน `torch.nn.utils.clip_grad_norm_(parameters, max_norm)` ในการคำนวณ ฟังก์ชันนี้คืนค่า norm ก่อน clip เพื่อให้บทเรียนบันทึกได้ทั้งค่าจริงและค่าหลัง clip ซึ่งจำเป็นสำหรับการวินิจฉัยว่า "เรากำลัง clip ทุก step"

### autocast และ GradScaler

`torch.amp.autocast(device_type)` คือ context manager ที่เลือกรันการดำเนินการที่เข้าเกณฑ์ (ส่วนใหญ่เป็นการดำเนินการแบบ matmul) ใน FP16 `torch.amp.GradScaler(device_type)` คือตัวช่วยที่ scale loss ก่อน backward และ inverse-scale gradient ก่อน optimizer step ทั้งสองถูกออกแบบมาให้ทำงานคู่กัน การใช้อย่างใดอย่างหนึ่งโดยไม่อีกอย่างเป็นข้อผิดพลาดด้านการตั้งค่าที่ test ควรจับได้

บทเรียนนี้ใช้ CPU autocast เพราะนั่นคือสิ่งที่รันใน CI รูปแบบเดียวกันนี้ใช้กับ CUDA ได้ทันทีโดยเปลี่ยน `device_type="cpu"` เป็น `device_type="cuda"` GradScaler บน CPU เป็นแค่ stub (CPU autocast ทำงานใน BF16 เป็นค่าเริ่มต้นอยู่แล้ว และไม่ต้องใช้ loss scaling) แต่บทเรียนยังใส่ call site ไว้ด้วย เพื่อให้การเชื่อมต่อเหมือนกับ loop บน GPU

### การตรวจจับ NaN และ Inf

การตรวจจับเกิดขึ้นสองจุด จุดแรกคือตรวจ loss เองด้วย `torch.isfinite` ก่อน backward loss ที่เป็น Inf หรือ NaN จะไม่ให้ gradient ที่มีประโยชน์ จึงถูกข้ามโดยไม่เข้า optimizer จุดที่สองคือหลังจาก `scaler.unscale_(optimizer)` บทเรียนสแกน unscaled gradient ด้วย `has_non_finite_grad(...)` และถือว่า Inf หรือ NaN ใด ๆ เป็นการข้าม step การตรวจทั้งสองร่วมกันครอบคลุมความล้มเหลวทั้งจาก forward pass และ backward pass

### การวินิจฉัย scaling factor

Scaling factor คือ state ภายในของ GradScaler ทุก step บทเรียนจะอ่าน `scaler.get_scale()` และบันทึกไว้ข้าง learning rate และ gradient norm การเทรนที่สมบูรณ์จะแสดง scaling factor ที่เพิ่มขึ้นเป็นกำลังสองจนอิ่มตัวใกล้ `2^17` หรือ `2^18` การเทรนที่ทำงานผิดปกติจะแสดง factor ที่สลับไปมาระหว่างค่าสูงและค่าต่ำ ซึ่งเป็นสัญญาณว่า gradient ของโมเดลบางครั้งอยู่ในช่วงและบางครั้งไม่อยู่ การวินิจฉัยนี้จะมองไม่เห็นหากไม่มีการบันทึก log

```figure
grad-clip-monitor
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียนสิ่งต่อไปนี้:

- `clip_global_l2_norm` - wrapper รอบ `torch.nn.utils.clip_grad_norm_` ที่คืนทั้ง norm ก่อน clip และหลัง clip
- `has_non_finite_grad` - ตัวช่วยที่สแกน gradient หา NaN และ Inf
- `AmpTrainState` - ห่อโมเดล `AdamW` ออปติไมเซอร์ GradScaler และ autocast device ให้ method `step(inputs, targets)` ที่รัน pipeline ทั้งหมดของการ clip, scale และข้ามเมื่อพบ NaN
- `StepLog` และ `SkipLog` - บันทึกรายละเอียดของแต่ละ step ในรูปแบบที่มีโครงสร้าง
- เดโมที่เทรนโมเดล `nn.Linear` ขนาดเล็กเป็นเวลา 20 step ฉีด Inf เข้าไปใน gradient ที่ step 5 เพื่อทดสอบเส้นทางการข้าม step แล้วพิมพ์ log ที่ได้ออกมา

รันด้วยคำสั่ง:

```bash
python3 code/main.py
```

สคริปต์ต้องจบด้วยโค้ด 0 และพิมพ์ log รายละเอียดต่อ step โดยแต่ละแถวจะมี tag เป็น `STEP` หรือ `SKIP` และอย่างน้อยหนึ่งแถวต้องเป็น `SKIP`

## รูปแบบสำหรับ Production (Production Patterns)

มีสี่รูปแบบที่ยกระดับ loop นี้ให้เป็น training step ระดับ production

**ตัวนับการข้ามเป็นการแจ้งเตือน ไม่ใช่แค่บรรทัดใน log** การข้าม step จำนวนหยิบมือต่อหนึ่งการเทรนถือว่าปกติ แต่หากข้ามหลายร้อยครั้งต่อ epoch ถือเป็นการแจ้งเตือนระดับสูง หมายความว่าโมเดลอยู่ในสภาวะที่ FP16 รองรับไม่ได้ และ loop กำลังล้มเหลวโดยไม่มีสัญญาณ บทเรียนติดตาม skip rate แบบ rolling window ขนาด 1,000 step และใน production จะแจ้งเตือนทันทีเมื่ออัตราสูงกว่า 5 เปอร์เซ็นต์

**Clip threshold อยู่ในไฟล์ config** `max_norm = 1.0` เป็นค่าเริ่มต้นสมัยใหม่สำหรับการเทรนโมเดลภาษา ให้ sweep ค่านี้กับโมเดลขนาดเล็กก่อน threshold ที่สูงขึ้นทำให้โมเดลฟื้นตัวจาก batch ที่ยากจริง ๆ ได้ ส่วน threshold ที่ต่ำลงจำกัดกรณีที่เลวร้ายที่สุด แต่แลกมาด้วย loss curve ที่สั่นมากขึ้น threshold ควรอยู่ในไฟล์ YAML หรือ JSON เดียวกับ schedule จากบทเรียนที่ 44

**Norm log ไปอยู่ใน CSV เดียวกับ schedule** คอลัมน์ของ CSV คือ `step, lr, grad_l2_pre_clip, grad_l2_post_clip, loss, skipped, skip_reason, scaler_scale` ผู้ตรวจสอบที่เปิดไฟล์จะเห็น schedule, ประวัติของ gradient, scaling factor และผลการข้าม step (พร้อมเหตุผล) ในแถวเดียว การแยกคอลัมน์ไปไว้คนละไฟล์เป็นสูตรสำเร็จของการวิเคราะห์ที่ไม่ตรงกัน

**`scaler.update()` ทำงานทุก step แม้เมื่อข้าม** ใน step ที่สะอาด scaler จะอ่านตัวนับ no-inf ของมัน เพิ่มค่า และอาจเพิ่ม factor เป็นสองเท่า ใน step ที่ข้ามไป scaler จะลด factor ลงครึ่งหนึ่งและรีเซ็ตตัวนับ การลืม `update()` บนเส้นทางการข้าม step คือบั๊กที่ทำให้เกิดอาการ "scaling factor ไม่เคยเปลี่ยนเลย"

## การใช้งาน (Use It)

รูปแบบสำหรับ production:

- **autocast device ต้องตรงกับ device ของออปติไมเซอร์** ใช้ `torch.amp.autocast(device_type="cuda")` สำหรับการเทรนบน GPU และ `torch.amp.autocast(device_type="cpu")` สำหรับ CPU การผสม device จะทำให้เกิด type error แบบเงียบ ซึ่งแสดงออกมาเป็น loss curve ที่ดูปกติแต่โมเดลไม่ได้เรียนรู้
- **ตรวจ loss ก่อน backward** `torch.isfinite(loss).all()` เป็นการ reduce tensor เพียงครั้งเดียว ค่าใช้จ่ายแทบไม่มี แต่ประโยชน์เมื่อ loss เป็น NaN คือทั้ง training step ที่ไม่ต้องเสียไป ควรทำเสมอ
- **`set_to_none=True` ใน `zero_grad`** ตั้ง gradient เป็น `None` แทนที่จะเป็นศูนย์ ซึ่งทำให้ออปติไมเซอร์ข้ามการคำนวณสำหรับกลุ่มพารามิเตอร์ที่ไม่ได้รับผลกระทบ การตั้งค่านี้ช่วยเพิ่ม throughput โดยไม่เสียค่าใช้จ่าย และลดพื้นที่ที่อาจเกิดบั๊กลงเล็กน้อย

## ส่งมอบ (Ship It)

`outputs/skill-clip-amp.md` ในโปรเจกต์จริงจะอธิบายว่า training step ใช้ clip threshold และ autocast device ใด ไฟล์ CSV รายต่อ step อยู่ที่ไหนใน version control และค่า threshold ของการแจ้งเตือน skip rate ใน production คือเท่าใด บทเรียนนี้ส่งมอบเพียงเอนจินเท่านั้น

## แบบฝึกหัด (Exercises)

1. แทนที่การฉีด Inf แบบสังเคราะห์ด้วย loss spike จริง (คูณ target ของ batch หนึ่งด้วย 1e8) และตรวจสอบว่าเส้นทางการข้าม step ทำงาน
2. เพิ่มโหมด `--bf16` ที่สลับ autocast ไปใช้ BF16 แทน FP16 BF16 มีช่วง exponent กว้างกว่า FP16 และแทบไม่ต้องใช้ loss scaling ตรวจสอบว่า skip rate ลดลงเหลือศูนย์ในเดโมเดิม
3. เพิ่ม unit test ที่ยืนยันว่า gradient-clip wrapper คืนค่า norm ก่อน clip และหลัง clip ถูกต้องเมื่อไม่มีการ clip เกิดขึ้น
4. เพิ่มการคำนวณ skip rate แบบ rolling window และ CLI flag ที่ทำให้การรันล้มเหลวหาก rate เกิน threshold ที่กำหนดติดต่อกัน 100 step
5. เชื่อม loop ให้เขียน CSV มาตรฐาน (`step, lr, grad_l2_pre_clip, grad_l2_post_clip, loss, skipped, skip_reason, scaler_scale`) และยืนยันว่าไฟล์ยังอยู่รอดเมื่อกด Ctrl-C โดย flush หลังทุกแถว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Global L2 norm | "เป้าหมายของ clip" | Euclidean norm ของ gradient vector ที่ต่อกันจากพารามิเตอร์ที่เทรนได้ทั้งหมด |
| autocast | "Mixed precision" | การรันการดำเนินการที่เข้าเกณฑ์แบบเลือกส่วนใน FP16 (หรือ BF16) ภายในบล็อก `with` |
| GradScaler | "Loss scaler" | ตัวช่วยที่คูณ loss ก่อน backward และ inverse-scale gradient ก่อน optimizer step |
| Skip | "Bad step" | optimizer step ที่ถูกปฏิเสธเพราะ gradient หรือ loss ไม่ใช่ค่าจำกัด scaler จะลด factor ลงครึ่งหนึ่ง |
| Scaling factor | "Scaler state" | ตัวคูณปัจจุบันของ GradScaler จะเพิ่มเป็นสองเท่าหลังช่วงที่สะอาด และลดลงครึ่งหนึ่งทุกครั้งที่ข้าม |
## อ่านเพิ่มเติม (Further Reading)

- [Micikevicius et al., Mixed Precision Training (arXiv 1710.03740)](https://arxiv.org/abs/1710.03740) - ข้อเสนอ loss scaling ดั้งเดิม
- [Pascanu, Mikolov, Bengio, On the difficulty of training recurrent neural networks (arXiv 1211.5063)](https://arxiv.org/abs/1211.5063) - งานวิจัยอ้างอิงเรื่อง gradient clipping
- [PyTorch torch.amp.GradScaler](https://docs.pytorch.org/docs/stable/amp.html) - API ของ scaler ที่บทเรียนนี้ห่อหุ้มอยู่
- [PyTorch torch.nn.utils.clip_grad_norm_](https://docs.pytorch.org/docs/stable/generated/torch.nn.utils.clip_grad_norm_.html) - ฟังก์ชันพื้นฐานสำหรับ clipping ที่บทเรียนนี้ใช้
- Phase 19 · 42 - ตัวดาวน์โหลดที่ให้คอร์ปัสป้อนเข้าลูป
- Phase 19 · 43 - dataloader ที่ลูปนำไปใช้
- Phase 19 · 44 - ตารางเวลาที่ลูปนี้ทำงานร่วมด้วย
