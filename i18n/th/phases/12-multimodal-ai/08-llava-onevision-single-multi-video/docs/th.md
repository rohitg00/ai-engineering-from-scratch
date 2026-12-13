# LLaVA-OneVision: Single-Image, Multi-Image, Video ในโมเดลเดียว (LLaVA-OneVision: Single-Image, Multi-Image, Video in One Model)

> LLaVA-OneVision เป็น vision-language model แบบโอเพนซอร์สที่รองรับ single image, multiple images และ video ในโมเดลเดียว ในบทเรียนนี้คุณจะศึกษา visual-token budget และ training curriculum ของมัน แล้วเขียน token budget solver กับ curriculum planner เพื่อดูว่าทำไมทักษะจาก single-image ถึงถ่ายโอนไปยัง video ได้ ก่อนหน้า LLaVA-OneVision (Li et al., สิงหาคม 2024) โลก open VLM มีสายพัฒนาแยกกัน ได้แก่ LLaVA-1.5 สำหรับ single image, โมเดล multi-image อย่าง Mantis และ VILA, และโมเดล video อย่าง Video-LLaVA และ Video-LLaMA แต่ละตัวชนะใน benchmark ของตัวเอง และล้มเหลวในสถานการณ์อื่น LLaVA-OneVision เสนอว่า curriculum เดียวสามารถเทรนโมเดลหนึ่งตัวให้ครองทั้งสามสถานการณ์ได้ และ task-transfer effects ที่เกิดขึ้นเอง (ทักษะ single-image ถ่ายโอนไปยัง video, การให้เหตุผลข้ามหลายภาพถ่ายโอนไปยัง single-image) ดีกว่าผลรวมของโมเดลเฉพาะทาง สูตรนี้ดูเรียบง่ายแต่ได้ผลจริง: visual-token budget ที่สมดุลข้ามสถานการณ์ บวกกับ curriculum ที่ชัดเจนซึ่งไล่จาก single-image ไปยัง OneVision (multi-image) แล้วไป video บทเรียนนี้จะอ่าน budget, curriculum และพฤติกรรม emergent ต่าง ๆ

**Type:** Build
**Languages:** Python, TypeScript (stdlib, token budget solver + curriculum planner)
**Prerequisites:** Phase 12 · 05 (LLaVA), Phase 12 · 06 (any-resolution)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ออกแบบ visual-token budget ที่สมดุลระหว่าง input แบบ single-image, multi-image และ video
- จัดลำดับ training curriculum ให้ทักษะถ่ายโอนจาก single-image ไปยัง video โดยไม่เกิด catastrophic forgetting
- อธิบายว่าทำไมโมเดลเดียวจึงเอาชนะโมเดลเฉพาะทางที่มีจำนวนพารามิเตอร์เท่ากัน เมื่อ curriculum ถูกออกแบบอย่างถูกต้อง
- ระบุ emergent capabilities สามอย่างที่ LLaVA-OneVision รายงาน: multi-camera reasoning, set-of-mark prompting, iPhone-screenshot agent

## ปัญหา (The Problem)

Image, multi-image และ video ต่างก็ทำให้โมเดลต้องรับมือไม่เหมือนกัน

Single-image ต้องการ token ความละเอียดสูง (AnyRes, ประมาณ 2880 visual token) เพื่อจับ OCR และรายละเอียดเล็ก ๆ งบต่อตัวอย่าง: หนึ่งภาพ 2880 token

Multi-image ต้องการหลายภาพที่ความละเอียดปานกลาง (ประมาณ 576 token ต่อภาพ) เพื่อให้การให้เหตุผลข้ามภาพพอดีกับ context งบต่อตัวอย่าง: 4-8 ภาพ ภาพละ 576 token รวม 2300-4600 token

Video ต้องการหลายเฟรมที่ความละเอียดต่ำ (ประมาณ 196 token ต่อเฟรมหลัง pooling) เพื่อจับ temporal dynamics งบต่อตัวอย่าง: 8-32 เฟรม เฟรมละ 196 token รวม 1600-6200 token

ถ้าคุณเทรนโมเดลแยกกัน คุณเลือกงบได้เพียงชุดเดียว แต่ถ้าเทรนโมเดลเดียว งบต้องปรับขนาดได้อย่างเหมาะสมข้ามสถานการณ์ โดยไม่ทำให้ context เกินขีดจำกัด

ก่อน OneVision คำตอบมาตรฐานคือ "เทรนสถานการณ์เดียว แล้วละเลยที่เหลือ" Video-LLaVA เพิ่มความสามารถด้าน video ให้โมเดลภาพด้วยขั้นตอนการเทรนเพิ่มเติม ส่วน LLaVA-NeXT เพิ่ม multi-image ด้วยการ tiling ไม่มีตัวไหนจัดการทั้งสามแบบได้อย่างสะอาด

## แนวคิด (The Concept)

### งบ token ของ OneVision

LLaVA-OneVision ไม่ได้กำหนดจำนวน token ที่แน่นอนตายตัว แต่มันปรับสมดุลจำนวน visual token สูงสุดต่อตัวอย่าง เพื่อให้ทั้งสามสถานการณ์อยู่ในช่วงเดียวกัน ประมาณ 6,000 ถึง 9,000 token และจัดสรรแตกต่างกันตามสถานการณ์:

- Single image: AnyRes-Max-9 (สูงสุด 9 tile กับ base view หนึ่งภาพ) โดย view ขนาด 384x384 แต่ละ view ให้ 729 token จาก SigLIP SO400M สูงสุด: 729 * (1 + 9) = 7290 token
- Multi-image: แต่ละภาพขนาด 384 โดยไม่ tiling ได้ 729 token โดยไม่ pooling สูงสุด 12 ภาพ → 8748 token
- Video: สูงสุด 32 เฟรมขนาด 384 พร้อม 2x2 bilinear pooling → 196 token ต่อเฟรม รวม: 32 * 196 = 6272 token

การจัดสรรนี้ทำให้ยอดรวมสูงสุดอยู่ในช่วงเดียวกัน จึงไม่มีสถานการณ์ใดครอบงำ context หรือ gradient ตัว encoder ให้ geometry ที่ต่างกันในแต่ละสถานการณ์ แต่ LLM รับงบที่ใกล้เคียงกัน `code/main.py` planner ด้านล่างใช้งบ toy ที่เล็กกว่าคือ 4096 เพื่อแสดงตรรกะการปรับสมดุลแบบเดียวกัน

### Curriculum สามขั้น

LLaVA-OneVision เทรนเป็นสามขั้น:

1. Single-image SFT (ขั้น SI) ข้อมูลทั้งหมดเป็น single-image พร้อม text เทรนด้วย input AnyRes ความละเอียดสูง ขั้นนี้สอนการรับรู้ภาพ OCR และความเข้าใจเชิงละเอียด ใช้ข้อมูลของ LLaVA-NeXT บวกกับข้อมูล single-image เฉพาะของ OneVision
2. OneVision SFT (ขั้น OV) ผสม single-image + multi-image + video (เฟรมที่สุ่มแบบสม่ำเสมอ) เทรนด้วย token budget รวม ขั้นนี้สอนให้โมเดลรับมือ batch ที่มี shape ต่างกัน ไม่มีการรีเซ็ตน้ำหนัก เริ่มต่อจากขั้น SI
3. Task transfer (ขั้น TT) เทรนต่อด้วยการผสม task เป้าหมาย โดยปกติเน้น multi-image หรือ video มากขึ้น ขึ้นอยู่กับผลิตภัณฑ์ เป็น fine-tune เพิ่มเติมแบบไม่บังคับสำหรับการนำไปใช้งาน

สำคัญ: ลำดับของ curriculum มีผล การเทรน video ก่อนหรือ multi-image ก่อนให้ผลด้าน image แย่กว่าการเทรน single-image ก่อน แม้จะใช้ข้อมูลเดียวกัน งานวิจัยทดลองเรื่องนี้อย่างชัดเจน

### ทำไม curriculum ถึงได้ผล

การเทรนด้วย single-image สร้างฐานการรับรู้ภาพ patch token เก็บ feature ภาพเชิงละเอียด และ LLM เรียนรู้ที่จะผสานกับ text โครงสร้างแบบ multi-image และ video (ภาพไหนคือภาพไหน อะไรเกิดขึ้นก่อน) เป็นเรื่องยากที่จะเรียนรู้หากไม่มีฐานการรับรู้ภาพที่แข็งแรง

ถ้าคุณเทรนทุกสถานการณ์ด้วยกันตั้งแต่ต้นโดยไม่มีลำดับ โมเดลจะ underfit ด้านการรับรู้ (ข้อมูล single-image ต่อ batch น้อย) และ overfit ด้านโครงสร้าง (ข้อมูล multi-image / video มาก) ผลคือโมเดลที่ทำตาม pattern การให้เหตุผลข้ามภาพได้ แต่การรับรู้ภาพตื้น

การเรียงลำดับ curriculum ให้คุณได้ความแข็งแกร่งด้านการรับรู้จากขั้น SI แล้วจึงได้การให้เหตุผลเชิงองค์ประกอบ/เชิงเวลาจากขั้น OV โดยไม่สูญเสียทั้งสองอย่าง

### ทักษะ emergent ข้ามสถานการณ์

งานวิจัย LLaVA-OneVision รายงาน emergent capabilities สามอย่าง:

1. Multi-camera reasoning เทรนแยกด้วย multi-image และ video เมื่อถึงตอน inference ให้โมเดลให้เหตุผลเกี่ยวกับฉากการขับขี่แบบ multi-camera โมเดลรวม view ต่าง ๆ ได้อย่างถูกต้อง ทั้งที่ไม่เคยเห็นรูปแบบเฉพาะนี้ในการเทรนมาก่อน
2. Set-of-mark prompting ผู้ใช้ใส่หมายเลขกำกับวัตถุในภาพ และโมเดลให้เหตุผลว่า "mark 3 กำลังทำอะไรเมื่อเทียบกับ mark 7" โมเดลไม่ได้เทรนด้วย mark หรือ annotation เลย แต่เรียนรู้จากการผสมระหว่าง spatial grounding กับการอ้างอิงแบบ multi-image
3. iPhone-screenshot agent ผู้ใช้ให้ screenshot ของหน้าจอ iPhone แล้วขอให้วางแผนการคลิกครั้งถัดไป เทรนด้วย UI screenshot, วิดีโอของ workflow ผู้ใช้ และคู่ภาพก่อน-หลังแบบ multi-image ผลลัพธ์ถ่ายโอนไปยัง use case ของ agent ได้

สิ่งเหล่านี้ไม่ใช่ task ที่เทรนโดยตรง แต่เกิดขึ้นจากโครงสร้างเชิงองค์ประกอบของ curriculum

### Visual-token pooling

งบ token ต้องใช้ pooling OneVision ใช้ bilinear interpolation บน patch grid สองมิติ: 24x24 = 576 patch กลายเป็น 12x12 = 144 (ตัวคูณ 2) หรือ 8x8 = 64 (ตัวคูณ 3) การ pooling ทำในพื้นที่ patch grid ไม่ใช่พื้นที่ token เพื่อรักษา locality

การเลือก pooling factor ของแต่ละสถานการณ์เป็น hyperparameter ในตัวเอง pooling น้อยลง = token มากขึ้น = representation ที่สมบูรณ์ขึ้น pooling มากขึ้น = token น้อยลง = ใส่เฟรมหรือภาพได้มากขึ้น

### LLaVA-OneVision-1.5

งานต่อยอดในปี 2025 (LLaVA-OneVision-1.5, arXiv 2509.23661) เปิดกว้างเต็มที่ทั้งข้อมูลเทรน น้ำหนักโมเดล และโค้ด มันเทียบเท่าช่องว่างกับโมเดลเชิงพาณิชย์ในบาง benchmark และทำให้สูตรนี้เข้าถึงได้มากขึ้น ใช้ curriculum เดิม ข้อมูลมากขึ้น และ LLM พื้นฐานที่ดีกว่า ไม่มีการเปลี่ยนสถาปัตยกรรม

### เปรียบเทียบกับ Qwen2.5-VL

Qwen2.5-VL (บทเรียน 12.09) เลือกทางที่ต่างออกไป ใช้ M-RoPE และ dynamic FPS แทน pooling แบบกำหนดค่าตายตัว งบของมันปรับตาม input วิดีโอ 1 นาทีใช้ token มากกว่าวิดีโอ 5 วินาที LLaVA-OneVision ตรึงงบและปรับ pooling แทน ทั้งสองแบบใช้งานได้ โดยแลกความยืดหยุ่นในการตั้งค่ากับความคาดเดาได้

```figure
l5-onevision-budget
```

## ลองใช้ (Use It)

`code/main.py` เป็น curriculum และ budget planner สำหรับ VLM แบบ OneVision เมื่อกำหนด token budget ต่อตัวอย่าง และสัดส่วนสถานการณ์เป้าหมาย (เช่น single-image 40%, multi-image 30%, video 30%) มันจะ:

- จัดสรร resolution, pooling factor และจำนวนเฟรมให้แต่ละสถานการณ์
- ตรวจว่าทุกสถานการณ์พอดีกับงบร่วมหรือไม่
- รายงานจำนวน token ที่คาดหวัง, LLM FLOPs และสถานการณ์ที่มี token น้อยเกินไป
- พิมพ์ตารางการเทรนแยกตามขั้น

ใช้มันเพื่อวางแผน fine-tune OneVision หรือเพื่อตรวจความสมเหตุสมผลของต้นทุนต่อ request ของการนำ VLM ไปใช้งาน

## นำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-onevision-budget-planner.md` เมื่อได้การกระจาย task เป้าหมายและงบต่อตัวอย่าง มันจะให้ AnyRes factor, pooling ต่อเฟรม, จำนวนเฟรม video และน้ำหนักของแต่ละขั้น curriculum ใช้เครื่องมือนี้ทุกครั้งที่คุณเทรนหรือ fine-tune VLM แบบรวมหลายสถานการณ์

## แบบฝึกหัด (Exercises)

1. ผลิตภัณฑ์ของคุณรองรับ single-image 80%, multi-image 10% (2-4 ภาพ), video 10% (8-16 เฟรม) ออกแบบ token budget เมื่อไม่ต้องทำ multi-image หนัก คุณจะเอางบส่วนเกินที่ประหยัดได้ไปใส่ตรงไหน
2. อ่าน LLaVA-OneVision Section 4.3 (emergent capabilities) เสนอ emergent skill ที่ 4 ที่ curriculum น่าจะปลดล็อกได้ แต่งานวิจัยไม่ได้รายงาน
3. สลับลำดับ curriculum เทรน multi-image ก่อน แล้ว single-image แล้ว video ทำนายว่า benchmark ไหนจะแย่ลง และเพราะเหตุใด
4. งานวิจัยรายงาน benchmark ของ video ที่เทรนด้วยเพียง 8 เฟรมต่อตัวอย่าง สิ่งนี้จะใช้ได้กับ video ยาว 30 วินาทีตอน inference หรือไม่ อะไรจะพังก่อน งบ token หรือการให้เหตุผลเชิงเวลา
5. bilinear pooling จาก patch 24x24 เป็น 12x12 คือการลดลง 2 เท่าในแต่ละมิติ จึงได้ token น้อยลง 4 เท่า เขียน pooling ด้วย stdlib Python และตรวจสอบว่าค่าเฉลี่ยของแต่ละบล็อก 2x2 ตรงกับผลลัพธ์ของ bilinear
## ศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| OneVision scenario | "รูปเดียว หลายรูป หรือวิดีโอ" | หนึ่งในสามรูปแบบ input ที่ VLM แบบรวมศูนย์รองรับ โดยงบประมาณจะถูกกระจายให้สมดุลทั้งสามแบบ |
| Token budget | "กี่ token ต่อ sample" | จำนวน visual token ทั้งหมดที่ LLM เห็นต่อหนึ่ง sample ในการเทรน / inference โดยใน LLaVA-OneVision อยู่ที่ราว 6k ถึง 9k เป็นอย่างมาก |
| Curriculum | "ลำดับการเทรน" | ลำดับของแต่ละ stage (single-image → multi-image → video) ที่เลือกเพื่อให้เกิดการถ่ายทอดความสามารถแบบ emergent |
| Bilinear pooling | "การย่อ token" | การใช้ bilinear interpolation กับ patch grid (2D) เพื่อลดจำนวน token โดยยังคงความสัมพันธ์เชิงตำแหน่งไว้ |
| Emergent skill | "ไม่ได้เทรน แต่ใช้ได้" | ความสามารถที่ปรากฏขึ้นตอน inference โดยไม่มีข้อมูลเทรนที่ตรงกัน เนื่องจากองค์ประกอบของ curriculum |
| AnyRes-k | "การตั้งค่าแบบ k-tile" | sub-tile ความละเอียดคงที่ k ชิ้น รวมกับ thumbnail อีกหนึ่งชิ้น โดยทั่วไปคือ $k \in \lbrace 4, 9 \rbrace$ |
| Task transfer | "การ generalize ข้ามสถานการณ์" | ทักษะที่เรียนรู้จาก single-image แล้วนำไปใช้กับวิดีโอได้ (และกลับกัน) ผ่าน backbone ที่ใช้ร่วมกัน |

## อ่านเพิ่มเติม (Further Reading)

- [Li et al. — LLaVA-OneVision (arXiv:2408.03326)](https://arxiv.org/abs/2408.03326)
- [LLaVA-OneVision-1.5: Fully Open Framework (arXiv:2509.23661)](https://arxiv.org/abs/2509.23661)
- [Lin et al. — Video-LLaVA (arXiv:2311.10122)](https://arxiv.org/abs/2311.10122)
- [Lin et al. — VILA (arXiv:2312.07533)](https://arxiv.org/abs/2312.07533)
- [Wang et al. — Qwen2-VL (arXiv:2409.12191)](https://arxiv.org/abs/2409.12191)
