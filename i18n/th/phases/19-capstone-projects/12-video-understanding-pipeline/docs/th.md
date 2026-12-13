# แคปสโตน 12 — ไปป์ไลน์ความเข้าใจวิดีโอ (ซีน, QA, ค้นหา) (Capstone 12 — Video Understanding Pipeline (Scene, QA, Search))

> Twelve Labs ทำ Marengo + Pegasus ให้เป็นผลิตภัณฑ์ VideoDB เปิดตัว API แบบ CRUD สำหรับวิดีโอ Molmo 2 ของ AI2 เผยแพร่ checkpoint VLM แบบโอเพนซอร์ส Gemini ที่รองรับบริบทยาวจัดการวิดีโอหลายชั่วโมงได้โดยตรง TimeLens-100K กำหนดนิยามของ temporal grounding ในระดับใหญ่ ไปป์ไลน์ปี 2026 เป็นรูปแบบที่ลงตัวแล้ว ได้แก่ การแบ่งซีน การสร้าง caption และ embedding ต่อซีน การจัดแนว transcript, multi-vector index และคิวรีที่ตอบกลับด้วยไทม์สแตมป์ (start, end) พร้อมภาพตัวอย่างเฟรม แคปสโตนนี้ให้คุณนำเข้าวิดีโอ 100 ชั่วโมง ทดสอบกับ benchmark สาธารณะ และวัดอาการ hallucination ในคำถามเกี่ยวกับการนับและการกระทำ

**Type:** Capstone
**Languages:** Python (pipeline), TypeScript (UI, pipeline scaffold)
**Prerequisites:** Phase 4 (CV), Phase 6 (speech), Phase 7 (transformers), Phase 11 (LLM engineering), Phase 12 (multimodal), Phase 17 (infrastructure)
**ทักษะที่ใช้:** P4 · P6 · P7 · P11 · P12 · P17
**Time:** 30 hours

## โจทย์ (Problem)

การถาม-ตอบวิดีโอยาวเป็นปัญหาหลายโหมดที่กินแบนด์วิดท์มากที่สุดในระดับที่ใช้งานจริงในปี 2026 Gemini 2.5 Pro อ่านวิดีโอยาว 2 ชั่วโมงได้โดยตรง แต่การนำวิดีโอ 100 ชั่วโมงเข้าสู่คอร์ปัสที่ค้นหาได้ยังต้องมี index ระดับซีน รูปแบบการใช้งานจริงประกอบด้วยการแบ่งซีน (TransNetV2 หรือ PySceneDetect) การ captioning ต่อซีนด้วย VLM (Gemini 2.5, Qwen3-VL-Max หรือ Molmo 2) การจัดแนว transcript (Whisper-v3-turbo พร้อม word timestamps) และ multi-vector index ที่เก็บ caption, frame embedding และ transcript ไว้คู่กัน ไปป์ไลน์คิวรีตอบกลับด้วยไทม์สแตมป์ (start, end) พร้อมภาพตัวอย่างเฟรม

Benchmark ที่ใช้เป็นสาธารณะ (ActivityNet-QA, NeXT-GQA) บวกกับชุดคิวรีแบบกำหนดเอง 100 ข้อของคุณเอง อาการ hallucination ในคำถามประเภทการนับและการกระทำเป็นความล้มเหลวที่รู้กันว่ายากที่สุด และแคปสโตนนี้วัดมันอย่างชัดเจน

## แนวคิด (Concept)

ไปป์ไลน์สามสายทำงานขนานกันตอน ingest ได้แก่ **การแบ่งซีน** ตัดวิดีโอเป็นซีน **VLM captioning** สร้าง caption ต่อซีนและ frame embedding จาก keyframe **ASR alignment** สร้างไทม์สแตมป์ระดับคำ สามสายนี้ถูกเชื่อมด้วย (scene_id, ช่วงเวลา) แต่ละซีนได้เวกเตอร์สามประเภทใน multi-vector index (Qdrant) ได้แก่ caption embedding, keyframe embedding และ transcript embedding

ตอนคิวรี คำถามภาษาธรรมชาติจะยิงไปยังเวกเตอร์ทั้งสามพร้อมกัน ผลลัพธ์รวมกันด้วย RRF จากนั้น temporal-grounding adapter (แบบ TimeLens) ปรับช่วง (start, end) ให้แคบลงภายในซีนอันดับต้น VLM synthesizer (Gemini 2.5 Pro หรือ Qwen3-VL-Max) รับ query + ซีนอันดับต้น + เฟรมที่ครอปแล้ว แล้วตอบพร้อมไทม์สแตมป์ที่อ้างอิงและภาพตัวอย่างเฟรม

การวัด hallucination สำคัญมาก คำถามประเภทการนับ ("มีคนเข้าห้องกี่คน?") และการกระทำ ("เชฟเทก่อนคนหรือเปล่า?") เป็นที่รู้กันว่าไม่น่าเชื่อถือ ให้รายงานความแม่นยำแยกจากคำถามเชิงบรรยาย

## สถาปัตยกรรม (Architecture)

```
video file / URL
      |
      v
PySceneDetect / TransNetV2  (scene segmentation)
      |
      +--- per-scene keyframe --- VLM caption + frame embedding
      |                            (Gemini 2.5 Pro / Qwen3-VL-Max / Molmo 2)
      |
      +--- audio channel --- Whisper-v3-turbo ASR + word timestamps
      |
      v
multi-vector Qdrant: {caption_emb, keyframe_emb, transcript_emb}
      |
query:
  dense queries against all three -> RRF merge -> top-k scenes
      |
      v
TimeLens / VideoITG temporal grounding (refine start/end within scene)
      |
      v
VLM synth: query + top scenes + frame previews
      |
      v
answer + (start, end) timestamps + frame thumbs + citations
```

## สแต็ก (Stack)

- การแบ่งซีน: TransNetV2 (state-of-the-art ปี 2024-26) หรือ PySceneDetect
- ASR: Whisper-v3-turbo ผ่าน faster-whisper พร้อม word timestamps
- VLM สำหรับ captioner + answerer: Gemini 2.5 Pro หรือ Qwen3-VL-Max หรือ Molmo 2
- Temporal grounding: adapter ที่เทรนด้วย TimeLens-100K หรือ VideoITG
- Index: Qdrant ที่รองรับ multi-vector (caption / frame / transcript)
- UI: Next.js 15 พร้อม HTML5 video player และ scene thumbnails
- Eval: ActivityNet-QA, NeXT-GQA, ชุดคำถาม 100 ข้อที่ติด label ด้วยมือ
- Benchmark hallucination: ชุดย่อยการนับและการกระทำพร้อม label ที่ติดด้วยมือ

```figure
cf-scene-index
```

## ลงมือสร้าง (Build It)

1. **Ingest walker** รับ URL ของ YouTube หรือไฟล์ MP4 ในเครื่อง ลดความละเอียดเป็น 720p หากจำเป็น เก็บ `{video_id, file_path}` ไว้

2. **การแบ่งซีน** รัน TransNetV2 หรือ PySceneDetect เพื่อสร้าง `[{scene_id, start_ms, end_ms, keyframe_path}]` เป้าหมายคือ 100 ชั่วโมงได้ประมาณ 6k-8k ซีน

3. **ขั้น ASR** รัน Whisper-v3-turbo กับเสียง ส่งออก word-level timestamps แล้วแบ่งเป็น transcript slice ต่อซีน

4. **VLM captioning** ต่อซีน เรียก Gemini 2.5 Pro (หรือ Qwen3-VL-Max) พร้อม keyframe และ caption template สั้นๆ ได้ caption + frame embedding

5. **Multi-vector index** Qdrant collection ที่มีเวกเตอร์ที่ตั้งชื่อไว้สามตัว payload ประกอบด้วย `{video_id, scene_id, start_ms, end_ms, keyframe_url}`

6. **Query** คำถามภาษาธรรมชาติยิง dense query สามครั้ง รวมผลด้วย reciprocal rank fusion แล้วเลือก top-k=5 ซีน

7. **Temporal grounding** รัน adapter แบบ TimeLens กับซีนอันดับต้นเพื่อปรับช่วง (start, end) ให้แคบลงภายในซีน

8. **VLM synth** เรียก Gemini 2.5 Pro ด้วย query + คลิปซีนอันดับต้นสาม (เป็นภาพหรือคลิปสั้น) + transcript ต้องการ `(video_id, start_ms, end_ms)` citation

9. **Eval** รัน ActivityNet-QA และ NeXT-GQA สร้างชุดคิวรีแบบกำหนดเอง 100 ข้อ รายงานความแม่นยำโดยรวม + แยกตามประเภท (การนับ, การกระทำ, เชิงบรรยาย)

## ใช้งาน (Use It)

```
$ video-qa ask --url=https://youtube.com/watch?v=X "how many cars pass the intersection in the first minute?"
[scene]    23 scenes detected
[asr]      transcript complete, 4m12s
[index]    69 vectors written (23 scenes x 3)
[query]    top scene: scene 3 [01:32-01:54], confidence 0.84
[ground]   refined window: [00:12-00:58]
[synth]    gemini 2.5 pro, 1.4s
answer:    5 cars pass the intersection between 00:12 and 00:58.
citations: [scene 3: 00:12-00:58]
          [frame preview at 00:14, 00:27, 00:44, 00:51, 00:57]
```

## ส่งมอบ (Ship It)

`outputs/skill-video-qa.md` คือผลงานที่ส่งมอบ เมื่อรับ URL ของ YouTube หรือวิดีโอที่อัปโหลด ไปป์ไลน์จะ index ซีนและตอบคำถามพร้อม citation เป็นไทม์สแตมป์

| น้ำหนัก | เกณฑ์ | วัดอย่างไร |
|:-:|---|---|
| 25 | IoU ของ temporal grounding | Intersection-over-union บนชุดทดสอบ grounding ที่ไม่ได้ใช้เทรน |
| 20 | ความแม่นยำ QA | NeXT-GQA และคิวรีแบบกำหนดเอง 100 ข้อ |
| 20 | ปริมาณ ingest | ชั่วโมงวิดีโอต่อดอลลาร์ที่ใช้ไป |
| 20 | UI และ UX ของ citation | ลิงก์ไทม์สแตมป์, แถบ thumbnail, กระโดดไปยังเฟรม |
| 15 | อัตรา hallucination | ความแม่นยำการนับและการกระทำแยกกัน |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. สลับ Gemini 2.5 Pro เป็น Qwen3-VL-Max ในขั้น captioning รายงานผลต่างของคุณภาพ caption บนตัวอย่าง 50 ซีนที่มนุษย์ให้คะแนน

2. ลด frame embedding ต่อซีนให้เหลือเวกเตอร์รวมเดียวแทน multi-vector วัดการถดถอยของการค้นคืน

3. สร้างโหมด "counting strict": synthesizer ดึงแต่ละอินสแตนซ์ที่ถูกนับพร้อมไทม์สแตมป์ และผู้ใช้คลิกเพื่อยืนยัน วัดว่าการยืนยันโดยผู้ใช้ช่วยลด hallucination หรือไม่

4. วัดต้นทุน ingest: ชั่วโมงวิดีโอต่อดอลลาร์ ของ VLM สามตัว เลือกจุดที่คุ้มค่าที่สุด

5. เพิ่ม transcript แบบแยกผู้พูด: รัน speaker diarization ของ pyannote บนเสียง และ embed transcript แยกตามผู้พูด แสดงคิวรีแบบ "Alice พูดอะไรเกี่ยวกับ X?"

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|------------------------|
| Scene segmentation | "Shot detection" | การตัดวิดีโอเป็นซีนที่ขอบเขตของช็อต |
| Multi-vector index | "Caption + frame + transcript" | Qdrant collection ที่มีเวกเตอร์ที่ตั้งชื่อไว้สำหรับการแทนแต่ละรูปแบบ |
| Temporal grounding | "When exactly did it happen" | การปรับช่วง (start, end) ให้แคบลงสำหรับคำตอบของคิวรี |
| Frame embedding | "Visual representation" | เวกเตอร์ embedding ของ keyframe ใช้สำหรับความคล้ายคลึงเชิงภาพของซีน |
| RRF fusion | "Reciprocal rank fusion" | กลยุทธ์การรวมหลายลิสต์ที่จัดอันดับแล้ว เป็นเทคนิค hybrid retrieval แบบคลาสสิก |
| Counting hallucination | "Miscount" | โหมดความล้มเหลวที่รู้กันของ VLM ในคำถาม "มี X กี่..." |
| ActivityNet-QA | "Video-QA benchmark" | benchmark วัดความแม่นยำของการถาม-ตอบวิดีโอยาว |

## อ่านเพิ่มเติม (Further Reading)

- [AI2 Molmo 2](https://allenai.org/blog/molmo2) — checkpoint VLM แบบโอเพนซอร์ส
- [TimeLens (CVPR 2026)](https://github.com/TencentARC/TimeLens) — temporal grounding ในระดับใหญ่
- [Gemini Video long-context](https://deepmind.google/technologies/gemini) — เอกสารอ้างอิงแบบโฮสต์
- [VideoDB](https://videodb.io) — เอกสารอ้างอิง API แบบ CRUD สำหรับวิดีโอ
- [Twelve Labs Marengo + Pegasus](https://www.twelvelabs.io) — เอกสารอ้างอิงเชิงพาณิชย์
- [TransNetV2](https://github.com/soCzech/TransNetV2) — โมเดลการแบ่งซีน
- [PySceneDetect](https://github.com/Breakthrough/PySceneDetect) — ทางเลือกโอเพนซอร์สแบบคลาสสิก
- [ActivityNet-QA](https://arxiv.org/abs/1906.02467) — benchmark eval อ้างอิง
