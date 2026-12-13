# การลดผลกระทบ Cold Start สำหรับ LLM แบบ Serverless (Cold Start Mitigation for Serverless LLMs)

> โมเดลขนาดใหญ่ใช้เวลาหลายนาทีกว่าจะพร้อมให้บริการ จาก cold ไปจนถึง serving: โมเดล 70B บน node ที่เพิ่งเริ่มต้นต้องใช้ราว 3-8 นาทีก่อนจะได้ token แรก ในโลก serverless จริง นี่ไม่ใช่แค่การ warm-up แต่คือ outage การลดผลกระทบทำงานอยู่ห้าเลเยอร์: node image ที่ seed ไว้ล่วงหน้า (Bottlerocket บน AWS, โครงสร้าง dual-volume), model streaming (NVIDIA Run:ai Model Streamer ที่มีมาในตัวของ vLLM), GPU memory snapshot (checkpoint ของ Modal, เริ่มใหม่เร็วขึ้นได้ถึง 10 เท่า), warm pool (`min_workers=1`), tiered loading (pipeline NVMe→DRAM→HBM ของ ServerlessLLM ที่ลด latency ได้ 10-200 เท่า) และอีกหนึ่งรูปแบบเสริมคือ live migration ที่ย้าย input token (กิโลไบต์) แทนที่จะย้าย KV cache (กิกะไบต์) Modal ประกาศ cold start 2-4 วินาทีเป็นค่าต่ำสุด ส่วน Baseten ค่าเริ่มต้นอยู่ที่ 5-10 วินาที และลดลงเหลือต่ำกว่าหนึ่งวินาทีเมื่อทำ pre-warming บทเรียนนี้จะสอนให้คุณวัด จัดงบ และซ้อนห้าเลเยอร์เข้าด้วยกัน

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy cold-start path simulator)
**Prerequisites:** Phase 17 · 02 (Inference Platform Economics), Phase 17 · 03 (GPU Autoscaling)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุห้าเลเยอร์ของการลดผลกระทบ cold start และตั้งชื่อเครื่องมือหรือรูปแบบหนึ่งอย่างในแต่ละเลเยอร์
- คำนวณเวลา cold start รวมเป็นผลรวมของ (การจัดเตรียม node) + (การดาวน์โหลดน้ำหนัก) + (การโหลดน้ำหนักเข้า HBM) + (การ init engine) สำหรับโมเดล 70B
- อธิบายว่าทำไม live migration จึงย้าย input token (KB) แทนที่จะย้าย KV cache (GB) และอธิบายต้นทุนที่ต้องจ่าย (การคำนวณใหม่)
- ระบุ trade-off ของ warm pool (จ่ายค่า GPU ที่ว่างอยู่ หรือยอมรับ cold-start ที่ tail) และค่า SLA ที่ทำให้ `min_workers > 0` กลายเป็นสิ่งจำเป็น

## ปัญหา (The Problem)

endpoint LLM แบบ serverless ของคุณลดจำนวน instance เหลือศูนย์ตอนกลางคืน จากนั้นตอน 8 โมงเช้า traffic พุ่งขึ้นอย่างรวดเร็ว request แรกต้องรอระหว่างที่:

1. Karpenter จัดเตรียม GPU node: 45-60 วินาที
2. container ดึง image ขนาด 30 GB ที่มีน้ำหนักโมเดลอยู่: 120-300 วินาที
3. engine โหลดน้ำหนักเข้า HBM: 45-120 วินาที ขึ้นอยู่กับขนาดโมเดลและความเร็วของ storage
4. vLLM หรือ TRT-LLM init CUDA graph, KV cache pool และ tokenizer: 10-30 วินาที

รวมแล้ว 220-510 วินาที (ราว 3-8 นาที) กว่าจะได้ token กลับมาหนึ่งตัว SLA ของคุณคือ 2 วินาที คุณจึงใส่ warm pool (`min_workers=1`) และปัญหาดูเหมือนจะหายไป แต่ตอนนี้คุณต้องจ่ายค่า GPU หนึ่งตัวที่ว่างอยู่ 24 ชั่วโมงทุกวัน ถ้าบริการของคุณมี 5 ผลิตภัณฑ์ที่แต่ละตัวมี replica ที่อุ่นอยู่หนึ่งตัว นั่นคือ 5 × 24 × 30 = 3,600 GPU-hours ต่อเดือน ไม่ว่าจะมีผู้ใช้เรียกใช้งานจริงหรือไม่ก็ตาม

การลดผลกระทบจาก cold start คือวิธีที่ทำให้คุณยังได้เศรษฐศาสตร์แบบ serverless ไว้ได้ ขณะที่ latency ใกล้เคียงกับระบบที่เปิดตลอดเวลา

## แนวคิด (The Concept)

### เลเยอร์ 1 — node image ที่ seed ไว้ล่วงหน้า (Bottlerocket)

บน AWS โครงสร้าง dual-volume ของ Bottlerocket แยก OS ออกจากข้อมูล ให้ snapshot volume ข้อมูลที่มี container image ที่ดึงไว้ล่วงหน้า แล้วอ้างอิง snapshot ID ใน `EC2NodeClass` ของคุณ node ใหม่จะบูตขึ้นมาพร้อมน้ำหนักโมเดลที่อยู่บน NVMe ภายในเครื่องแล้ว ขั้นตอนที่ 2 และบางส่วนของขั้นตอนที่ 3 จึงหายไป ทำงานกับ Karpenter ได้โดยตรง ประหยัดเวลาโดยทั่วไปได้ 2-4 นาทีต่อ cold start สำหรับโมเดลขนาดใหญ่

ทางเลือกเทียบเท่าบน GCP คือ custom VM image ที่มี container layer ถูกเตรียมไว้แล้ว ส่วนบน Azure ใช้ managed disk snapshot ด้วยรูปแบบเดียวกัน

### เลเยอร์ 2 — model streaming (Run:ai Model Streamer)

แทนที่จะโหลดไฟล์ทั้งหมดก่อนจะตอบ request แรก ให้ stream น้ำหนักเข้า GPU memory ทีละเลเยอร์ และเริ่มประมวลผลทันทีที่ transformer block แรกอยู่ใน memory แล้ว NVIDIA Run:ai Model Streamer มาพร้อมกับ vLLM ตั้งแต่ปี 2026 ทำงานกับ S3, GCS และ NVMe ภายในเครื่องได้ ช่วยลดเวลาโหลดน้ำหนักของโมเดลขนาดใหญ่ลงได้ราวครึ่งหนึ่ง โดยซ้อน I/O ไว้กับการเตรียม compute

### เลเยอร์ 3 — GPU memory snapshot (Modal)

Modal เก็บ checkpoint ของสถานะ GPU (น้ำหนัก, CUDA graph, พื้นที่ KV cache) หลังจากโหลดครั้งแรกเสร็จ การรีสตาร์ตครั้งต่อ ๆ ไปจะ deserialize เข้า HBM ได้โดยตรง เร็วกว่าการ init ใหม่ 10 เท่า นี่คือสิ่งที่ใกล้เคียงที่สุดกับ "บูต GPU ที่อุ่นอยู่ในสองวินาที" Trade-off คือ snapshot ผูกกับ GPU topology แต่ละแบบ ดังนั้นถ้า Karpenter ย้ายคุณไปใช้ SKU อื่น คุณต้อง checkpoint ใหม่

### เลเยอร์ 4 — warm pool (min_workers=1)

วิธีที่ง่ายที่สุดคือคงไว้ให้ replica หนึ่งตัวพร้อมตลอดเวลา ต้นทุนคืออัตรารายชั่วโมงของ GPU หนึ่งตัว 24 ชั่วโมงทุกวัน การคำนวณนี้โหดกับโมเดลขนาดเล็ก (คุณจ่าย $0.85-$1.50/ชม. เพื่อหลีกเลี่ยง cold start 30 วินาที) แต่ใจดีกับโมเดลขนาดใหญ่ (จ่าย $4/ชม. เพื่อหลีกเลี่ยง cold start 5 นาที) ค่า SLA ที่ทำให้ warm pool จำเป็น โดยทั่วไปคือ TTFT P99 < 60 วินาที บนโมเดล 70B ขึ้นไป

### เลเยอร์ 5 — tiered loading (ServerlessLLM)

ServerlessLLM มอง storage เป็นลำดับชั้น: NVMe (เร็วแต่ใหญ่), DRAM (ขนาดปานกลางและแบ่งชั้น), HBM (เล็กแต่เข้าถึงได้ทันที) น้ำหนักจะถูกโหลดไว้ล่วงหน้าที่ DRAM และโหลดเข้า HBM ตามความต้องการ ในเปเปอร์รายงานว่าลด latency ของ cold load ได้ 10-200 เท่าเมื่อเทียบกับการโหลดจาก disk ไป HBM แบบตรง ๆ การนำไปใช้จริงยังอยู่ในช่วงเริ่มต้น แต่มีการเชื่อมต่อกับ vLLM แล้ว

### เลเยอร์ 6 — live migration (รูปแบบเสริม)

เมื่อ node ใช้งานไม่ได้ (spot eviction, node drain) รูปแบบดั้งเดิมคือ cold-start replica อีกตัวแล้วระบาย request queue ออก live migration จะย้าย input token (ระดับกิโลไบต์) ไปยังปลายทางที่โหลดโมเดลไว้แล้ว และคำนวณ KV cache ใหม่ที่ปลายทาง การคำนวณใหม่ถูกกว่าการส่ง KV cache ขนาดกิกะไบต์ผ่านเครือข่าย ใช้ได้กับ disaggregated deployment

### คณิตศาสตร์ของ warm pool

สำหรับบริการที่มี SLA P99 TTFT 2 วินาที คำถามไม่ใช่ "warm pool ใช่หรือไม่" แต่คือ "ต้องมี warm replica กี่ตัว และเส้นทางไหนบ้างที่ควรได้รับ"

- เส้นทางแบบ interactive ที่มีมูลค่าสูง (live chat, voice agent): `min_workers=1-2`
- เส้นทาง batch เบื้องหลัง (การจำแนกประเภทรายคืน): ยอมรับการ scale-to-zero ได้ และยอมรับ cold start 5-10 นาทีได้
- tier พรีเมียม: `min_workers` ต่อ tenant พร้อม capacity เฉพาะ

### วัดก่อนปรับแต่ง

กายวิภาคของ cold start สำหรับโมเดล 70B บน node ที่เพิ่งเริ่มต้น (ตัวอย่างประกอบ):

| ช่วง | เวลา | การลดผลกระทบ |
|-------|------|-----------|
| จัดเตรียม node | 50 วินาที | Bottlerocket + image ที่ seed ไว้ล่วงหน้า, warm pool |
| ดึง image | 180 วินาที | data volume ที่ seed ไว้ล่วงหน้า (กำจัดออก) |
| น้ำหนักเข้า HBM | 75 วินาที | model streamer (ลดครึ่ง); GPU snapshot (กำจัดออก) |
| init engine | 20 วินาที | แคช CUDA graph แบบคงอยู่ |
| forward แรก | 3 วินาที | latency ขั้นต่ำที่หลีกเลี่ยงไม่ได้ |
| **รวมตอน cold** | **328 วินาที** | |
| **รวมเมื่อใช้การลดผลกระทบ** | **ราว 15 วินาที** | ลดลง 22 เท่า |

### ตัวเลขที่ควรจำ

- Modal cold start: 2-4 วินาที (พร้อม GPU snapshot)
- Baseten cold start ค่าเริ่มต้น: 5-10 วินาที; ต่ำกว่าหนึ่งวินาทีเมื่อทำ pre-warming
- cold start ของโมเดล 70B แบบดิบ ๆ: 3-8 นาที
- Run:ai Model Streamer: ทำให้การโหลดน้ำหนักเร็วขึ้นราว 2 เท่า
- ServerlessLLM tiered loading: ลด latency ได้ 10-200 เท่า (ตัวเลขจากเปเปอร์)

```figure
cold-start-pipeline
```

## ลองใช้งาน (Use It)

`code/main.py` จำลองเส้นทาง cold start ทั้งแบบที่มีและไม่มีการลดผลกระทบแต่ละอย่าง รายงานเวลา cold start รวม ต้นทุนของ warm pool และอัตรา request ที่จุดคุ้มทุน ซึ่งเหนือจุดนั้น warm pool จะคุ้มค่าด้วยตัวของมันเอง

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-cold-start-planner.md` โดยรับ SLA, ขนาดโมเดล และรูปแบบ traffic แล้วเลือกว่าควรซ้อนการลดผลกระทบอันไหนบ้าง

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` คำนวณอัตรา request ที่จุดคุ้มทุน ซึ่งเหนือจุดนี้ warm replica จะถูกกว่าการยอมจ่ายต้นทุน cold start ผ่าน request ที่ถูก drop เพิ่มตาม SLO
2. คุณ deploy โมเดล 13B ที่มี SLA P99 TTFT 3 วินาที เลือก stack การลดผลกระทบขั้นต่ำ (จำนวนเลเยอร์น้อยที่สุด) ที่ทำให้ได้ตามเป้า
3. การ seed Bottlerocket ช่วยกำจัดการดึง image แต่น้ำหนักยังต้องโหลดจาก snapshot เข้า HBM อยู่ จงคำนวณเวลารวมของโมเดล 70B ถ้า NVMe ที่อ่านจาก snapshot ทำงานที่ 7 GB/s
4. ผู้ให้บริการ serverless ของคุณเสนอ GPU snapshot (Modal) แต่ทีมปฏิเสธเพราะเชื่อว่า "snapshot รั่วไหล PII" จงโต้แย้งทั้งสองฝั่ง ความเสี่ยงที่เป็นจริงคืออะไร และการลดความเสี่ยงคืออะไร (ephemeral snapshot, การเข้ารหัส, การแยก namespace)
5. ออกแบบนโยบาย warm pool แบบแบ่งชั้น: ควรมี warm replica กี่ตัวสำหรับผู้ใช้แบบจ่ายเงิน ผู้ใช้ทดลอง และงาน batch แสดงการคำนวณ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Cold start | "ช่วงหยุดนิ่งใหญ่" | เวลาตั้งแต่ request มาถึงจนได้ token แรกบน replica ที่เพิ่งเริ่ม |
| Warm pool | "ขั้นต่ำที่เปิดตลอด" | `min_workers >= 1` เพื่อให้มี replica อย่างน้อยหนึ่งตัวพร้อมอยู่เสมอ |
| Pre-seeded image | "AMI ที่อบไว้แล้ว" | node image ที่มีน้ำหนักของ container อยู่ในเครื่องแล้ว |
| Bottlerocket | "OS ของ node บน AWS" | OS ของ AWS ที่ออกแบบมาสำหรับ container และรองรับ dual-volume snapshot |
| Model streamer | "การโหลดแบบ streaming" | ซ้อน I/O ของน้ำหนักไว้กับการเตรียม compute |
| GPU snapshot | "checkpoint ลง HBM" | serialize สถานะ GPU หลังโหลดเสร็จ แล้ว deserialize ตอนรีสตาร์ต |
| Tiered loading | "NVMe + DRAM + HBM" | ลำดับชั้นของ storage ที่โหลดตามความต้องการ |
| Live migration | "ย้าย token" | ส่ง input (KB) และคำนวณ KV ใหม่ที่ปลายทาง |
| `min_workers` | "warm replica" | จำนวน keep-alive ขั้นต่ำของ serverless |
| Scale-to-zero | "serverless เต็มรูปแบบ" | ไม่มีค่าใช้จ่ายตอนว่าง และยอมรับต้นทุน cold start เต็มจำนวน |

## อ่านเพิ่มเติม (Further Reading)

- [Modal — Cold start performance](https://modal.com/docs/guide/cold-start) — benchmark ที่ Modal เผยแพร่และสถาปัตยกรรม checkpoint
- [AWS Bottlerocket](https://github.com/bottlerocket-os/bottlerocket) — รูปแบบ snapshot ของ data volume ที่ seed ไว้ล่วงหน้า
- [NVIDIA Run:ai Model Streamer](https://github.com/run-ai/runai-model-streamer) — ซ้อนการโหลดน้ำหนักไว้กับการเตรียม compute
- [Baseten — Cold starts](https://docs.baseten.co/deployment/autoscaling/cold-starts) — คู่มือ pre-warming
- [ServerlessLLM paper (USENIX OSDI'24)](https://www.usenix.org/conference/osdi24/presentation/fu) — การออกแบบ tiered loading
- [NVIDIA — Disaggregated LLM Inference on Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/) — live migration สำหรับ disaggregated deployment
