# InternVL3: การ pretrain แบบ Native Multimodal (InternVL3: Native Multimodal Pretraining)

> VLM แบบ open ทุกตัวก่อน InternVL3 ใช้สูตรสามขั้นตอนเดียวกัน: เอา LLM แบบข้อความที่เทรนมาแล้วบนหลายล้านล้านโทเคนข้อความ เพิ่ม vision encoder เข้าไป แล้ว fine-tune รอยต่อ วิธีนี้ใช้ได้ แต่มี alignment debt — LLM ใช้งบ pretraining ทั้งหมดไปกับข้อความล้วน และไม่เข้าใจ visual token โดยธรรมชาติ เมื่อเพิ่ม vision ทีหลัง LLM ต้องเรียนรู้ใหม่ว่าจะเชื่อมโยง visual input กับการให้เหตุผลด้วยข้อความอย่างไร โดยไม่ลืมความสามารถด้านข้อความ InternVL3 (Zhu et al., เมษายน 2025) ปฏิเสธแนวทางเพิ่มทีหลัง: เทรนครั้งเดียว โดยสลับข้อความและ multimodal ตั้งแต่ขั้นแรก ผลลัพธ์เทียบเท่า Gemini 2.5 Pro บน MMMU-Pro ที่ 78B พารามิเตอร์แบบ open บทเรียนนี้อธิบายเหตุผลสนับสนุนการ pretrain แบบ native และสิ่งที่เปลี่ยนไปเมื่อทำเช่นนั้น

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, training-corpus mixer)
**Prerequisites:** Phase 12 · 05, Phase 12 · 07 (recipes)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายว่าทำไมการเทรน VLM แบบเพิ่มทีหลังจึงสะสม alignment debt โดยอ้างถึงอาการที่วัดได้สามอย่าง (catastrophic forgetting, answer drift, visual-text inconsistency)
- อธิบายส่วนผสมของคอร์ปัส pretraining แบบ native ของ InternVL3 และเหตุผลที่อัตราส่วน text : interleaved : caption มีความสำคัญ
- เปรียบเทียบ V2PE (variable visual position encoding) กับ M-RoPE ของ Qwen2-VL
- ระบุ Visual Resolution Router (ViR) และการปรับแต่งการ deploy แบบ Decoupled Vision-Language (DvD)

## ปัญหา (The Problem)

การเทรน VLM แบบเพิ่มทีหลังเป็นค่าเริ่มต้น LLaVA, BLIP-2, Qwen-VL, Idefics ล้วนเริ่มจาก LLM ที่ pretrain แล้ว (Llama, Vicuna, Qwen, Mistral) แล้วเพิ่ม vision เข้าไป ขั้นตอนการเทรนโดยทั่วไปเป็นดังนี้:

1. LLM ที่ freeze + vision encoder ที่ freeze + projector ที่เทรนได้ เทรนบนคู่ caption เพื่อ align embedding
2. ปลด freeze LLM แล้วเทรนบนข้อมูล instruction (LLaVA-Instruct, ShareGPT4V)
3. fine-tune เฉพาะงานตามต้องการ (ไม่บังคับ)

อาการของ alignment debt สามอย่างที่พบบ่อย:

- Catastrophic forgetting VLM ที่เพิ่มทีหลังลืมทักษะที่ใช้เฉพาะข้อความ คะแนน GSM8K ลดลง 5-10 คะแนน คะแนน Hellaswag ลดลง เอเจนต์ที่ใช้ข้อความล้วนถดถอย
- Answer drift คำถามเชิงภาพเดียวกันที่ใช้ถ้อยคำต่างกันเล็กน้อยได้คำตอบต่างกัน vision encoder เชื่อมกับ LLM ด้วยการผูกที่อ่อนกว่าโทเคนของ LLM เอง
- Visual-text inconsistency VLM บรรยายภาพได้ถูกต้องแล้วตอบคำถามที่ขัดแย้งกับคำบรรยายของตัวเอง visual token ไม่ได้เข้าร่วมการตรวจสอบความสอดคล้องภายในของ LLM เหมือนกับข้อความ

อาการเหล่านี้มีการบันทึกไว้ชัดเจน MM1.5 ส่วนที่ 4 วัดค่าเหล่านี้เป็นตัวเลข LLaVA-OneVision ablation ก็ส่อให้เห็นเช่นกัน คำตอบคือการ pretrain แบบ native

## แนวคิด (The Concept)

### การ pretrain แบบ native multimodal

InternVL3 เทรนจากศูนย์บนคอร์ปัสที่เป็น native multimodal ตั้งแต่ขั้นแรก ส่วนผสมคือ:

- ข้อความล้วน 40% (FineWeb, Proof-Pile-2 เป็นต้น)
- ข้อความและภาพสลับกัน (interleaved image-text) 35% (OBELICS, รูปแบบ MMC4)
- คู่ภาพ-caption 20%
- คู่วิดีโอ-ข้อความ 5%

visual token, text token และปฏิสัมพันธ์ข้าม modality เข้าร่วม loss เดียวกันตั้งแต่ gradient step แรก ไม่มีขั้น alignment pretraining ไม่มีขั้น freeze projector และไม่มี catastrophic forgetting ให้ต้องกู้คืน

การเทรนโมเดล base เป็นขั้นเดียว การ instruction tuning ตามมาทีหลัง แต่โมเดล base เข้าใจ visual token เป็นส่วนหนึ่งของตัวเองตั้งแต่แรก

### V2PE (variable visual position encoding)

Qwen2-VL ใช้ M-RoPE ที่แบ่งแกนแบบตายตัว InternVL3 แนะนำ V2PE: position encoding แปรผันตาม modality (ข้อความ, ภาพ, วิดีโอ) พร้อม scaling ที่เรียนรู้ได้ ในทางปฏิบัติ:

- text token ได้ position แบบ 1 มิติ (ดัชนีข้อความ)
- image patch ได้ position แบบ 2 มิติ (row, col)
- เฟรมวิดีโอได้ position แบบ 3 มิติ (time, row, col)

ทั้งสามใช้ RoPE frequency base เดียวกัน แต่การจัดสรรมิติ hidden ในแต่ละ band เป็นพารามิเตอร์ที่เรียนรู้ได้ แทนที่จะเป็นการแบ่งแบบตายตัว ทำให้สามารถปรับสมดุลระหว่างความละเอียดของความถี่เชิงเวลาและเชิงพื้นที่ระหว่างการ pretrain ได้

ข้ออ้างจาก ablation ของ V2PE คือ ดีกว่า M-RoPE 1-2 คะแนนบน benchmark วิดีโอ ที่ compute เท่ากัน ไม่ใช่การปฏิวัติ แต่สะอาดกว่า

### Visual Resolution Router (ViR)

การปรับแต่งตอน deploy ไม่ใช่ทุกภาพต้องการการ encode ที่ความละเอียดเต็ม ภาพที่มีวัตถุชิ้นเดียวในรายละเอียดต่ำจะสิ้นเปลือง token หากถูก encode ที่ 1280px เต็ม ViR คือ classifier ขนาดเล็กที่ทำนายความละเอียดขั้นต่ำที่จำเป็นในการตอบคำถาม ก่อนการ encode

การ routing มีสามระดับ: ความละเอียดต่ำ (256 token), ปานกลาง (576), สูง (2048+) สำหรับ 60% ของ query ในทราฟฟิก production ความละเอียดต่ำหรือปานกลางก็เพียงพอ ผลสุทธิคือปริมาณงานเพิ่มขึ้น 2-3 เท่าที่คุณภาพเท่าเดิม

### การ deploy แบบ Decoupled Vision-Language (DvD)

เมื่อ serve VLM ขนาดใหญ่ vision encoder ทำงานหนึ่งครั้งต่อภาพ แต่ LLM ทำงานแบบ autoregressive สำหรับทุก output token สององค์ประกอบมีคอขวดต่างกัน (vision = memory bandwidth ของ GPU สำหรับ conv + attention; LLM = KV cache) DvD แยกทั้งสองไปอยู่บน GPU แยกกันและสตรีมข้อมูลระหว่างกัน

สำหรับโมเดล 8B + encoder 400M DvD ทำให้ปริมาณงานต่อโหนดเพิ่มขึ้นประมาณสองเท่าเมื่อเทียบกับการรันร่วมกัน

### คุณภาพแบบ single-stage กับ multi-stage

ข้ออ้างหลักด้าน benchmark ของ InternVL3: ที่ 78B พารามิเตอร์ เทียบเท่า MMMU-Pro ของ Gemini 2.5 Pro ที่ 38B เทียบเท่า GPT-4o ที่ 8B นำ leaderboard open-8B ทั้งหมดนี้ใช้สูตร single-stage pretrain + instruction-tune

สมมติฐาน alignment debt วัดได้: InternVL3-8B สูญเสียคะแนน benchmark ข้อความ (MMLU, GSM8K) น้อยกว่า Qwen2.5-VL-7B ต่อหน่วยที่ benchmark วิชันเพิ่มขึ้น โมเดลจึงเป็นตัวแทนทั่วไปมากกว่า เพราะการเทรนเป็นชิ้นเดียว ไม่ใช่สองชิ้น

### InternVL3.5 และ InternVL-U

InternVL3.5 (สิงหาคม 2025) ขยายสูตรนี้ แนวทาง native-pretrain เดิม ข้อมูลและพารามิเตอร์มากขึ้น การพัฒนาของ MMMU เป็นไปทีละน้อย

InternVL-U (2026) เพิ่ม unified generation — การสร้างภาพเป็น output ผ่าน MMDiT head บน backbone เดียวกัน ตัว "U" ย่อมาจาก "Understanding + generation" ตามแนวทางโมเดลแบบ unified สไตล์ Transfusion (บทเรียน 12.13) backbone แบบ native-pretrain เดียวกันรองรับทั้ง head สำหรับการเข้าใจและการสร้าง

### ข้อแลกเปลี่ยนของการ pretrain แบบ native

การ pretrain แบบ native ไม่ได้ฟรี:

- Compute การเทรน VLM ใหม่จากศูนย์มีค่าใช้จ่ายเท่ากับการเทรน LLM แบบข้อความ — หลายล้าน GPU-hour การปรับแต่งแบบเพิ่มทีหลังใช้น้ำหนัก LLM ที่มีอยู่ ประหยัดค่าใช้จ่ายส่วนใหญ่ได้
- Data คอร์ปัส interleaved image-text ขนาดใหญ่หายาก OBELICS มี 141M เอกสาร MMC4 มี 571M ข้อความล้วนมี 15T โทเคน การขาดแคลนข้อมูล pretraining แบบ multimodal เป็นข้อจำกัดที่แก้ไม่ได้
- การใช้ LLM base ซ้ำ การ pretrain แบบ native ทำให้เสียโอกาสในการเปลี่ยน LLM ใหม่ในภายหลัง การเพิ่มทีหลังทำให้สลับ Llama-3.1 เป็น Llama-4 ได้โดยเทรนเฉพาะ adapter

เดิมพันที่ InternVL3 ทำคือ alignment debt แย่กว่าการสูญเสียจากการใช้ซ้ำ benchmark สนับสนุนข้ออ้างนี้ ต้นทุนในการผลิตทำให้ห้องแล็บในอนาคตจำลองสิ่งนี้ได้ยากขึ้น VLM แบบเพิ่มทีหลังจะยังคงมีอยู่ต่อไป เพราะยังถูกกว่าสำหรับโปรเจกต์ส่วนใหญ่

```figure
l5-native-pretrain
```

## การใช้งาน (Use It)

`code/main.py` คือตัวจำลองการผสมคอร์ปัสสำหรับเทรนและ ViR router มันทำสิ่งต่อไปนี้:

- รับอัตราส่วนคอร์ปัสเป้าหมาย (%text, %interleaved, %caption, %video) และคำนวณจำนวนสเตปที่คาดหวังต่อ modality
- จำลองการ route ของ ViR บน batch ของ query (การกระจาย: 50% รายละเอียดต่ำ, 30% ปานกลาง, 20% รายละเอียดสูง) และรายงานจำนวน token เฉลี่ย
- รายงานการประมาณปริมาณงานของ DvD จาก FLOPs ของ encoder เทียบกับ LLM
- แสดงผลเปรียบเทียบ post-hoc กับ native pretraining ในด้านพารามิเตอร์ compute ข้อมูล และอาการ alignment debt ที่คาดว่าจะเกิด

## การส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-native-vs-posthoc-auditor.md` จากแผนการเทรน VLM ที่เสนอ มันตรวจสอบว่าควรไปทาง native หรือ post-hoc ระบุความเสี่ยงของ alignment debt และแนะนำอัตราส่วนคอร์ปัส ใช้เมื่อคุณกำลังประเมินขนาดโปรเจกต์ VLM แบบ open ใหม่และต้องเลือกกลยุทธ์การเทรน

## แบบฝึกหัด (Exercises)

1. ประมาณความต่างของ compute ระหว่าง InternVL3-8B (native pretrain) กับ LLaVA-OneVision-7B (post-hoc) อัตราส่วน GPU-hour โดยประมาณเป็นเท่าไร อะไรอธิบายช่องว่างนี้
2. InternVL3 รายงาน 40% ข้อความ / 35% interleaved / 20% caption / 5% วิดีโอ หากงานเป้าหมายของคุณเน้นวิดีโอ ให้เสนออัตราส่วนใหม่และอธิบายว่าทำไมโมเดล base ยังต้องการข้อมูลข้อความและ caption จำนวนมาก
3. อ่าน MM1.5 ส่วนที่ 4 เรื่อง forgetting ระบุ benchmark ที่แน่นอนซึ่งการเทรนแบบ post-hoc แสดงการถดถอยมากที่สุด การถดถอยนั้นทำให้เสียไปเท่าไร
4. ViR route ทราฟฟิก 60% ไปยังการ encode ความละเอียดต่ำ query ประเภทใดบ้างที่ถูก route ผิด (ส่งไปความละเอียดต่ำทั้งที่ต้องการความละเอียดสูง) เสนอรูปแบบความล้มเหลวของ router สามแบบ
5. DvD แยก vision และ LLM ไปยัง GPU แยกกัน ภายใต้รูปแบบทราฟฟิกใด DvD จะทำให้ปริมาณงานลดลงแทนที่จะเพิ่มขึ้น
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Native multimodal pretraining | "เทรนรวมกันตั้งแต่ศูนย์" | token ของข้อความ ภาพ และวิดีโอมีส่วนในการคำนวณ loss ตั้งแต่ step 1 ไม่ได้ต่อเติมภายหลัง |
| Alignment debt | "บทลงโทษที่มาทีหลัง" | การถดถอยที่วัดได้ในทักษะด้านข้อความและความสอดคล้องของคำตอบ ซึ่งเกิดจากการเอาความสามารถด้านภาพไปติดกับ LLM ที่ freeze ไว้ |
| V2PE | "Variable visual pos encoding" | การจัดสรร position encoding ที่เรียนรู้ได้ต่อ modality เป็นตัวต่อยอดจาก M-RoPE ของ InternVL3 |
| ViR | "Resolution router" | classifier ขนาดเล็กที่เลือกความละเอียดขั้นต่ำที่ query แต่ละอันต้องใช้ก่อนการ encode ช่วยลดจำนวน token ตอน inference |
| DvD | "Decoupled deployment" | vision encoder รันบน GPU ตัวหนึ่ง LLM รันบนอีกตัวหนึ่ง และส่งต่อกันผ่าน stream ทำให้ throughput ของ VLM ขนาดใหญ่เพิ่มขึ้นเป็นสองเท่า |
| InternVL-U | "Unified understanding + generation" | งานต่อยอดในปี 2026 ที่เพิ่ม image-generation head เข้าไปใน backbone ที่ผ่าน native pretraining แล้ว |
| Interleaved corpus | "OBELICS / MMC4" | เอกสารที่มีข้อความและภาพสลับกันตามลำดับการอ่านตามธรรมชาติ เป็นวัตถุดิบหลักของ native pretraining |

## อ่านเพิ่มเติม (Further Reading)

- [Chen et al. — InternVL 1 (arXiv:2312.14238)](https://arxiv.org/abs/2312.14238)
- [Zhu et al. — InternVL3 (arXiv:2504.10479)](https://arxiv.org/abs/2504.10479)
- [InternVL3.5 (arXiv:2508.18265)](https://arxiv.org/abs/2508.18265)
- [InternVL-U (arXiv:2603.09877)](https://arxiv.org/abs/2603.09877)
- [Zhang et al. — MM1.5 (arXiv:2409.20566)](https://arxiv.org/abs/2409.20566)
