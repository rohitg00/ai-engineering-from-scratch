# การทำความเข้าใจวิดีโอยาวด้วย context ระดับล้าน token (Long-Video Understanding at Million-Token Context)

> วิดีโอ 4K ความยาว 1 ชั่วโมงที่ 24 FPS เมื่อผ่านการแบ่ง patch และ embed จะได้ประมาณ 60 ล้าน token พอดแคสต์ความยาว 2 ชั่วโมงที่ถอดเสียงเป็นข้อความมีประมาณ 30,000 token ภาพยนตร์ Blu-ray เต็มเรื่องแม้จะบีบอัดด้วย pooling แบบเข้มข้นก็ยังมีหลายแสน token Gemini 1.5 ของ Google (มีนาคม 2024) เปิดยุคนี้ด้วย context 10 ล้าน token และทำ needle-in-a-haystack recall กับวิดีโอความยาวเป็นชั่วโมงได้อย่างเชื่อถือได้ LWM (Liu et al., กุมภาพันธ์ 2024) แสดงเส้นทางการขยายขนาดของ ring attention LongVILA และ Video-XL ขยายความสามารถในการรับข้อมูลให้มากขึ้นอีก VideoAgent แทนที่ context ดิบด้วย agentic retrieval แต่ละแนวทางคือการแลกเปลี่ยนที่ต่างกันระหว่าง compute, recall และความซับซ้อนทางวิศวกรรม บทเรียนนี้จะเปรียบเทียบทั้งหมดเคียงข้างกัน

**Type:** Build
**Languages:** Python (stdlib, needle-in-haystack simulator + agentic-retrieval router), TypeScript
**Prerequisites:** Phase 12 · 17 (video temporal tokens)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณจำนวน visual token ทั้งหมดของวิดีโอยาวที่ FPS และ pooling ต่างกัน
- อธิบายเส้นทางการขยายขนาดทั้งสี่: brute context (Gemini 1.5), ring attention (LWM), token compression (LongVILA / Video-XL), agentic retrieval (VideoAgent)
- เปรียบเทียบ VLM แบบ raw-context กับ VLM แบบ agentic-retrieval (VideoAgent) ทั้งในด้านความแม่นยำและ latency
- ออกแบบการทดสอบ needle-in-a-haystack สำหรับวิดีโอ 30 นาที และวัด recall ที่นาทีที่กำหนด

## ปัญหา (The Problem)

patch ขนาดเท่า Qwen2.5-VL ที่ความละเอียด native 384 ให้ frame เดียวประมาณ 729 token เมื่อทำ pooling 3x3 จะเหลือ 81 token ต่อ frame วิดีโอ 30 นาทีที่ 1 FPS มี 1800 frame ซึ่งเท่ากับ 145,800 token VLM แบบเปิดในปี 2025 ทำได้ แต่ค่อนข้างตึง ที่ 2 FPS จะได้ 291,600 token ซึ่งมีแค่ context ที่ใหญ่ที่สุดเท่านั้นที่รองรับได้

ภาพยนตร์ 2 ชั่วโมงที่ 1 FPS มี 583k token ซึ่งเกินความสามารถของโมเดลแบบเปิดส่วนใหญ่ในปี 2026 ต้องใช้ Gemini 2.5 Pro หรือทำ pooling ให้เข้มข้นขึ้น

มีเส้นทางการขยายขนาดสี่แบบเกิดขึ้น

## แนวคิด (The Concept)

### เส้นทางที่ 1: Brute context (Gemini 1.5, Claude Opus)

ใช้ฮาร์ดแวร์แก้ปัญหา ขยาย context ไปถึงหลายล้าน token และประมวลผลทุกอย่างในหนึ่ง forward pass

Gemini 1.5 Pro เปิดตัวด้วย 1M token, Gemini 1.5 Ultra ขยายไปถึง 10M, และ Gemini 2.5 Pro ในปี 2026 รองรับวิดีโอหลายชั่วโมงได้อย่างเชื่อถือได้ เปเปอร์ (arXiv:2403.05530) รายงาน needle-in-a-haystack recall ที่ 99.7% จนถึงประมาณ 9.5M token

ด้านวิศวกรรม: เป็นการ implement attention แบบกำหนดเองที่มี memory hierarchy (local + global + sparse) ร่วมกับการ route แบบ MoE expert เพื่อประสิทธิภาพของ long context ไม่ได้เผยแพร่รายละเอียดทั้งหมด และไม่ใช่ open-source

### เส้นทางที่ 2: Ring attention (LWM, LongVILA)

Ring attention กระจาย sequence ที่ยาวไปยังอุปกรณ์หลายตัวใน "ring" โดยแต่ละอุปกรณ์ถือ chunk ของตัวเอง การ attention ตลอดทั้ง sequence เกิดขึ้นเมื่อแต่ละอุปกรณ์ส่ง chunk ของตนไปยังอุปกรณ์ถัดไปใน ring คำนวณ partial attention แล้วรวมผลลัพธ์

LWM (Liu et al., 2024) เทรนโมเดล context 1M token ด้วยวิธีนี้ memory ต่ออุปกรณ์ขึ้นกับ chunk ที่อุปกรณ์นั้นถืออยู่ ดังนั้นการเพิ่มอุปกรณ์จะขยาย context ได้เกือบเป็นเชิงเส้น compute รวมของ attention ยังคงเป็น quadratic ตาม context ส่วน ring ทำหน้าที่แบ่งงานนั้นไปยังอุปกรณ์ต่าง ๆ และซ้อนการส่ง key/value กับการคำนวณเข้าด้วยกัน

LongVILA (arXiv:2408.10188) นำรูปแบบนี้มาใช้กับ VLM วิดีโอ 1400 frame ที่ 192 token ต่อ frame ให้ context 268k และเทรนด้วย ring attention แบบ 8-way parallelism

### เส้นทางที่ 3: Token compression (Video-XL, LongVA)

ถูกกว่า brute context: บีบอัดให้มากก่อนที่ LLM จะเห็น sequence

Video-XL (arXiv:2409.14485) ใช้ visual summary token โดยแต่ละคลิปที่มี N frame จะสร้าง summary token เพียงตัวเดียวที่ attend ไปยัง N frame นั้น ตอน inference LLM จะเห็น summary token หนึ่งตัวต่อคลิป ทำให้ context ลดลงอย่างมาก

LongVA ขยาย context ของ LLM จาก 200k เป็น 2M ด้วยเทคนิค "long context transfer" คือเทรนบนข้อความ long context แล้วถ่ายโอนไปยังวิดีโอ long context ผ่าน representation ที่ใช้ร่วมกัน

Token compression แลก recall ที่ timestamp เฉพาะกับความสามารถในการขยายขนาด โมเดลรู้ภาพรวมว่าเกิดอะไรขึ้น แต่บางครั้งพลาด frame ที่แน่นอน

### เส้นทางที่ 4: Agentic retrieval (VideoAgent)

ไม่ป้อนวิดีโอทั้งหมดให้ LLM แต่ให้มองวิดีโอเป็นฐานข้อมูลและใช้ LLM ในการ query

VideoAgent (arXiv:2403.10517):

1. LLM อ่านคำถาม
2. LLM ขอ retrieval tool หาคลิปที่เกี่ยวข้อง ("แสดง segment ที่มีแมว")
3. Tool คืน timestamp ของคลิปที่ตรงกัน
4. LLM อ่านคลิปเหล่านั้นผ่าน VLM
5. LLM เรียบเรียงคำตอบหรือถามคำถามต่อเนื่อง

นี่คือรูปแบบ LLM-as-agent ที่นำมาใช้กับวิดีโอยาว ต้นทุน inference ถูกกว่า (encode เฉพาะคลิปที่เกี่ยวข้อง) แต่วิศวกรรมยากกว่า เพราะคุณภาพของ retrieval กลายเป็นคอขวด

### Benchmark แบบ needle-in-a-haystack

การทดสอบ long-context มาตรฐาน: ใส่ marker ที่ไม่ซ้ำกันทั้งภาพหรือข้อความไว้ที่ตำแหน่งสุ่มในวิดีโอ จากนั้นถามคำถามที่ต้องจำ marker นั้นให้ได้

Metric: Recall@k ตามความยาววิดีโอและตำแหน่งของ marker

Gemini 2.5 Pro ทำ recall ได้มากกว่า 99% กับวิดีโอความยาวถึง 90 นาที โมเดลเปิดขนาด 72B (Qwen2.5-VL-72B, InternVL3-78B) ทำได้ประมาณ 85-90% ที่ 30 นาที และคุณภาพลดลงเมื่อเกิน 60 นาที

VideoAgent สามารถเทียบเท่าหรือเหนือกว่าโมเดล raw-context ที่ความยาว 2 ชั่วโมงขึ้นไป เพราะ retrieval จะเจอ needle ได้ถ้า tool ดีพอ

### เลือกเส้นทางแบบไหน

สำหรับคลิป 15 นาทีที่ต้องการความแม่นยำระดับ frontier: โมเดลเปิด 72B + native context มักใช้ได้ดี แนะนำ Qwen2.5-VL-72B

สำหรับเนื้อหา 30 นาทีถึง 1 ชั่วโมง: ใช้ LongVILA หรือ Video-XL ถ้าเป็นโมเดลเปิด และ Gemini 2.5 Pro ถ้าเป็นโมเดลปิด มาตรฐานคุณภาพสำคัญ งานที่ต้องการระดับ frontier จึงต้องใช้โมเดลปิด

สำหรับเนื้อหา 2 ชั่วโมงขึ้นไป: ใช้ VideoAgent หรือรูปแบบ retrieval ที่คล้ายกัน หรือจะสรุปเป็น chunk เล็กลงแล้วป้อน hierarchical summary ก็ได้

### รูปแบบ production ในปี 2026

ในทางปฏิบัติ pipeline วิดีโอยาวใน production มักเป็นแบบผสม:

1. รัน dynamic-FPS sampling + pooling แบบเข้มข้นกับทั้งวิดีโอ (ได้ global representation ประมาณ 100k token)
2. ส่งไปยัง VLM 72B เพื่อสร้าง global summary
3. ถ้าผู้ใช้ถามคำถามเชิงลึก ให้รัน agentic retrieval โดยใช้ summary เป็น index

วิธีนี้ผสม brute-context สำหรับความเข้าใจภาพรวม เข้ากับ retrieval สำหรับรายละเอียดเฉพาะจุด

```figure
mm-video-token-budget
```

## ลองใช้งาน (Use It)

`code/main.py`:

- คำนวณงบประมาณ token สำหรับวิดีโอตั้งแต่ 1 นาทีถึง 3 ชั่วโมง ที่ FPS และ pooling ต่างกัน
- จำลองการรัน needle-in-a-haystack: ใส่ marker ที่ timestamp สุ่ม ถามคำถาม แล้วให้คะแนน recall
- มี simulator ของ agentic-retrieval router ที่เลือกคลิปเฉพาะเพื่อป้อนให้ VLM ตัวปลายทาง

รันตารางงบประมาณแล้วลองรู้สึกถึงช่องว่างของขนาดดู

## ส่งมอบผลงาน (Ship It)

บทเรียนนี้สร้าง `outputs/skill-long-video-strategy-planner.md` เมื่อได้ระยะเวลาวิดีโอและความซับซ้อนของคำถาม มันจะเลือกระหว่าง brute-context, compression และ agentic retrieval และคำนวณความคาดหวังด้าน latency และคุณภาพ

## แบบฝึกหัด (Exercises)

1. บรรยายความยาว 45 นาทีที่ 1 FPS และ 81 token ต่อ frame รวมแล้วกี่ token และพอดีกับ context ของโมเดลไหนบ้าง

2. ออกแบบการทดสอบ needle-in-a-haystack: ใส่ marker ที่นาทีไหน และรูปแบบคำถามที่แน่นอนคืออะไร

3. เปรียบเทียบ brute-context Qwen2.5-VL-72B (context 80k) กับ VideoAgent (Claude 3.5 + retrieval) บนวิดีโอ 1 ชั่วโมง ฝ่ายใดชนะด้าน recall และฝ่ายใดชนะด้าน latency

4. memory ต่ออุปกรณ์ของ ring attention ขึ้นกับความยาว sequence หารด้วยจำนวนอุปกรณ์ ขณะที่ compute รวมของ attention ยังคงเป็น quadratic จงอธิบายเหตุผลและอธิบายว่าจะเกิดอะไรขึ้นหากตัด phase การหมุนของ ring ออก

5. อ่าน Section 5 ของ Gemini 1.5 เรื่อง needle-in-a-haystack เปเปอร์พบอะไรเกี่ยวกับ recall ที่ขอบเขต 1M กับ 10M token

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Brute context | "แค่เพิ่ม token" | ขยาย context ของ LLM ไปถึงหลายล้าน token และประมวลผลทุกอย่างในหนึ่ง pass |
| Ring attention | "แบบขนานสไตล์ LWM" | รูปแบบ attention แบบกระจาย โดยแต่ละอุปกรณ์ถือ chunk และหมุนส่งต่อกัน |
| Token compression | "summary token" | ลด token ต่อคลิปด้วย compressor ที่เรียนรู้ได้ก่อนเข้า LLM |
| Needle-in-haystack | "การทดสอบ NIH" | ใส่ marker ที่ไม่ซ้ำกันที่ตำแหน่งสุ่ม แล้วให้โมเดลจำได้ตอนทดสอบ |
| Agentic retrieval | "LLM ในฐานะ query planner" | LLM ขอ retrieval tool หาคลิปที่เกี่ยวข้อง อ่านผ่าน VLM แล้วเรียบเรียงคำตอบ |
| VideoAgent | "รูปแบบ retrieval สำหรับวิดีโอ" | การออกแบบ agentic retrieval มาตรฐาน: คำถาม -> tool -> คลิป -> คำตอบ |

## อ่านเพิ่มเติม (Further Reading)

- [Gemini Team — Gemini 1.5 (arXiv:2403.05530)](https://arxiv.org/abs/2403.05530)
- [Liu et al. — LWM / RingAttention (arXiv:2402.08268)](https://arxiv.org/abs/2402.08268)
- [Xue et al. — LongVILA (arXiv:2408.10188)](https://arxiv.org/abs/2408.10188)
- [Shu et al. — Video-XL (arXiv:2409.14485)](https://arxiv.org/abs/2409.14485)
- [Wang et al. — VideoAgent (arXiv:2403.10517)](https://arxiv.org/abs/2403.10517)
