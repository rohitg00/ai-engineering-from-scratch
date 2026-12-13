# Audio-Language Models: เส้นทางจาก Whisper ถึง Audio Flamingo 3 (Audio-Language Models: the Whisper to Audio Flamingo 3 Arc)

> Whisper (Radford et al., December 2022) ทำให้การรู้จำเสียงพูดเป็นปัญหาที่ถูกแก้แล้ว ด้วยข้อมูลเสียงพูดหลายภาษา 680k ชั่วโมงที่เทรนแบบ weakly-supervised, สถาปัตยกรรม encoder-decoder transformer ที่เรียบง่าย และ benchmark ที่ทำให้ ASR รุ่นหลังทุกรุ่นต้องอ้างอิงถึง แต่การรู้จำเสียงไม่ได้เท่ากับการให้เหตุผล การถามว่า "มีเครื่องดนตรีอะไรในการบันทึกนี้" หรือ "ผู้พูดกำลังแสดงอารมณ์อะไร" หรือ "เกิดอะไรขึ้นที่นาทีที่ 3" ต้องอาศัยการเข้าใจเสียง ไม่ใช่แค่การถอดเสียงเป็นข้อความ Qwen-Audio, SALMONN, LTU และ Audio Flamingo 3 (AF3, July 2025) ของ NVIDIA ค่อย ๆ สร้างสแต็กนั้นขึ้นมา โดยใช้ encoder ระดับ Whisper, ต่อ Q-former เข้าไป, เทรนด้วยข้อมูล instruction แบบเสียง-ข้อความ และเพิ่ม chain-of-thought reasoning บทเรียนนี้จะไล่ดูเส้นทางดังกล่าว

**Type:** Build
**Languages:** Python (stdlib, log-Mel spectrogram + audio Q-former skeleton), TypeScript
**Prerequisites:** Phase 6 (Speech and Audio), Phase 12 · 03 (Q-Former)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- คำนวณ log-Mel spectrogram จาก waveform: windowing, FFT, filter banks, การแปลงด้วย log
- เปรียบเทียบตัวเลือก encoder: Whisper encoder, BEATs, AF-Whisper hybrid และช่วงที่แต่ละตัวได้เปรียบ
- เขียน audio Q-former: N learnable queries ที่ cross-attend ไปยัง spectrogram patches
- อธิบายการเทรนแบบ cascaded (Whisper แล้วตามด้วย LLM) เทียบกับ end-to-end audio-LLM: ทำไม end-to-end จึง scale ได้ดีกว่าสำหรับการให้เหตุผล

## ปัญหา (The Problem)

การรู้จำเสียงพูดถูกแก้ไขแล้วด้วย Whisper การแปลงเสียงเป็นข้อความกลายเป็นของทั่วไปไปแล้ว แต่ความเป็นของทั่วไปหยุดอยู่ที่การถอดเสียง ถ้าโมเดลให้เหตุผลเกี่ยวกับสิ่งที่ได้ยินไม่ได้ เช่น จังหวะเวลา ผู้พูด อารมณ์ โครงสร้างของดนตรี หรือเสียงแวดล้อม การถอดเสียงอย่างเดียวจะขับเคลื่อน product features ไม่ได้

มีสามเส้นทางที่ชัดเจน:

1. Cascade: Whisper ถอดเสียง แล้ว LLM ให้เหตุผลจาก transcript ใช้ได้ดีกับสถานการณ์ที่เป็นเสียงพูดล้วน แต่ใช้ไม่ได้กับดนตรี เสียงแวดล้อม เสียงพูดซ้อนของหลายคน และอารมณ์

2. End-to-end audio-LLM: audio encoder ส่ง audio tokens เข้า LLM โดยตรง ข้ามขั้นตอนการถอดเสียง วิธีนี้เก็บข้อมูลเชิงเสียง (อารมณ์ ผู้พูด สภาพแวดล้อม) ไว้ได้ แต่ต้องใช้ข้อมูลเทรนชุดใหม่

3. Hybrid: audio encoder ร่วมกับ text decoder ที่ทั้งถอดเสียงและให้เหตุผลได้ Qwen-Audio และ Audio Flamingo เลือกเส้นทางนี้

## แนวคิด (The Concept)

### Log-Mel spectrogram: input feature

audio encoder ทุกตัวเริ่มจาก feature เดียวกัน คือ log-Mel spectrogram

1. Resample ให้เป็น 16 kHz
2. Short-time Fourier transform ด้วย window 25ms และ hop 10ms
3. หาค่า magnitude ของผลลัพธ์ FFT
4. ใช้ Mel filter banks (โดยทั่วไปคือ 80 filters ที่กระจายแบบ log ในช่วง 0-8000 Hz) เพื่อแปลงเป็นความถี่ตามการรับรู้ของมนุษย์
5. Log compress $(\log(1 + x))$ เพื่อลด dynamic range

ผลลัพธ์คืออาร์เรย์ 2 มิติที่มี shape (T, 80) โดย T คือจำนวน time frames สำหรับคลิป 30 วินาทีที่ frame rate 100 Hz จะได้ (3000, 80)

### Whisper encoder

Whisper encoder คือ transformer แบบ ViT จำนวน 12 layers ที่ประมวลผล log-Mel spectrogram เป็นลำดับของ time frames ผลลัพธ์คือ hidden-state vector หนึ่งตัวต่อหนึ่ง time frame

สำหรับ ASR decoder ของ Whisper คือ cross-attention transformer ที่สร้าง text tokens โดยขึ้นกับ output ของ encoder เป็น encoder-decoder มาตรฐาน

สำหรับ ALMs (audio-LLMs) คุณต้องการใช้ output ของ encoder เป็น input ของ LLM อีกตัวหนึ่ง รูปแบบคือ Whisper encoder ถูก freeze, Q-former เทรนได้, และ LLM ถูก freeze หรือ tune

### BEATs และ encoder เฉพาะด้านเสียง

Whisper ถูกเทรนด้วยข้อมูลที่เน้นเสียงพูด จึงอ่อนกว่าในดนตรีและเสียงแวดล้อม

BEATs (Chen et al., 2022) คือ self-supervised transformer ที่เทรนบน AudioSet มันจับดนตรีและเสียงแวดล้อมได้ดีกว่า Whisper ที่จำนวน parameter เท่ากัน

AF-Whisper (encoder ของ Audio Flamingo 3): เริ่มจาก encoder ของ Whisper-large-v3 แล้วเทรนต่อด้วยเสียงพูด เสียงทั่วไป และดนตรีไปพร้อมกัน ทำให้ encoder ตัวเดียวถือทั้งสัญญาณทางภาษาและสัญญาณเชิงเสียง ระบบก่อนหน้าอย่าง SALMONN ได้ coverage เดียวกันด้วยการต่อ feature ของ Whisper และ BEATs เข้าด้วยกัน

### Audio Q-former

รูปแบบเดียวกับ visual Q-former ของ BLIP-2 จำนวน learnable queries ที่คงที่ (โดยทั่วไป 32 หรือ 64) จะ cross-attend ไปยัง time frames ที่ออกมาจาก audio encoder queries เหล่านี้จะกลายเป็น audio tokens ที่ LLM นำไปใช้

ขั้นตอน alignment ในการเทรน: เทรน Q-former เพียงอย่างเดียว ใช้ contrastive loss และ captioning loss บนคู่ข้อมูลเสียง-ข้อความ (AudioCaps, Clotho) ขั้นตอน instruction: เทรนแบบ end-to-end, unfreeze LLM และเทรนด้วยข้อมูล instruction

### เส้นทางการพัฒนา: SALMONN, Qwen-Audio, AF3

SALMONN (Tang et al., 2023): Whisper + BEATs + Q-former + LLaMA เป็น audio-LLM แบบเปิดตัวแรกที่มีความสามารถในการให้เหตุผลอย่างจริงจัง benchmark บน MMAU ได้ composite ประมาณ 0.55

Qwen-Audio (Chu et al., 2023): สถาปัตยกรรมคล้ายกัน เทรนด้วยชุดข้อมูลที่หลากหลายกว่า และปรับให้เหมาะกับบทสนทนาหลายรอบ ได้ MMAU ประมาณ 0.60

LTU — Listen, Think, Understand (Gong et al., 2023): ใช้ข้อมูลการให้เหตุผลที่ชัดเจน เน้น chain-of-thought บนคลิปเสียง มีขนาดเล็กกว่าแต่โฟกัสกว่า

Audio Flamingo 3 (Goel et al., July 2025): open SOTA ในปัจจุบัน ใช้ LLM backbone ขนาด 7B (Qwen2.5-7B), AF-Whisper audio encoder ที่สร้างจาก Whisper-large-v3, adaptor layers ขนาดเล็กที่เชื่อมเข้า LLM และเทรนด้วยข้อมูล instruction คู่เสียง-ข้อความมากกว่า 1 ล้านคู่ ได้ MMAU 0.72 และเทียบเท่ากับ proprietary frontier ในบาง sub-task

AF3 ยังนำเสนอ on-demand chain-of-thought สำหรับเสียง โมเดลสามารถเลือกที่จะส่ง thinking tokens ออกมาได้ (เช่น "ให้ระบุเครื่องดนตรีก่อน: ...") ก่อนคำตอบสุดท้าย ความแม่นยำในงานให้เหตุผลที่ซับซ้อนเพิ่มขึ้น 3-5 จุดเมื่อเปิด thinking

### Cascaded กับ end-to-end

Pipeline แบบ cascaded:

1. Whisper ถอดเสียง → ข้อความ
2. LLM ให้เหตุผลจากข้อความ

ใช้ได้ดีมากกับ "สรุป podcast นี้ให้หน่อย" แต่ใช้ไม่ได้กับ:
- "อารมณ์ของเพลงนี้เป็นยังไง" — อารมณ์อยู่ในเสียง ไม่ได้อยู่ในคำพูด
- "ใครกำลังพูด Alice หรือ Bob" — ต้องใช้การระบุผู้พูด
- "เหตุการณ์ระเบิดเกิดขึ้นที่วินาทีไหน" — การอ้างอิงเวลาหายไปเมื่อแปลงเป็นข้อความ
- "เสียงนี้เป็นของจริงหรือถูกสร้างขึ้น" — การตรวจจับ deepfake ต้องอาศัย acoustic features

End-to-end รักษาสัญญาณเชิงเสียงไว้ Qwen-Audio และ AF3 จัดการดนตรี สภาพแวดล้อม และอารมณ์ได้โดยตรง

### สูตรการใช้งานจริงในปี 2026

สำหรับผลิตภัณฑ์ด้านการเข้าใจเสียงที่สร้างใหม่:

- ใช้ cascaded ถ้า: เป้าหมายคือการถอดเสียง ไม่มีดนตรี และไม่ต้องอนุมานอารมณ์
- ใช้ AF3 / ตระกูล Qwen-Audio ถ้า: มีดนตรี อารมณ์ หลายผู้พูด หรือการให้เหตุผลเกี่ยวกับเสียงที่ซับซ้อน

Cascaded ถูกกว่าและเรียบง่ายกว่า End-to-end มีความสามารถมากกว่า

### MMAU — benchmark การให้เหตุผลด้านเสียง

MMAU (Massive Multimodal Audio Understanding) คือ benchmark การให้เหตุผลด้านเสียงในช่วงปี 2024-2025:

- คู่ QA เสียง-ข้อความ 10,000 คู่ ครอบคลุมเสียงพูด ดนตรี และเสียงแวดล้อม
- ครอบคลุมการจำแนก การให้เหตุผลเชิงเวลา การให้เหตุผลเชิงเหตุและผล และ QA แบบปลายเปิด
- ทดสอบสิ่งที่ pipeline แบบ cascaded พลาดอย่างเป็นระบบ

Open SOTA (AF3) ได้ 0.72; proprietary frontier ประมาณ 0.78 (Gemini 2.5 Pro, Claude Opus 4.7) ช่องว่างนี้เล็กกว่าช่องว่างระหว่าง open กับ closed ของ VideoMME ซึ่งบ่งชี้ว่า audio-LLMs กำลังเติบโตขึ้น

```figure
audio-text-ctc
```

## การนำไปใช้ (Use It)

`code/main.py`:

- เขียนการคำนวณ log-Mel spectrogram ด้วย stdlib: windowing, naive DFT, Mel filter-bank
- โครงร่าง audio Q-former: เมื่อได้ output frames จาก encoder ให้คำนวณ Q, K, V, attention และส่ง N tokens ออกมา
- เปรียบเทียบ cascaded กับ end-to-end บนงานทดลองขนาดเล็ก

## การส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-audio-llm-pipeline-picker.md` เมื่อได้งานด้านเสียง (การถอดเสียง การแท็กดนตรี การอนุมานอารมณ์ การแยกผู้พูด (diarization) หลายคน หรือการจำแนกสภาพแวดล้อม) มันจะเลือกระหว่าง cascaded, end-to-end AF3 หรือ hybrid

## แบบฝึกหัด (Exercises)

1. คำนวณมิติของ log-Mel spectrogram สำหรับคลิป 30 วินาทีที่ 16kHz, window 25ms, hop 10ms, Mel bins 80 ค่านี้เปลี่ยนไปอย่างไรที่ 48kHz

2. ทำไม Whisper จึงทำงานได้ไม่ดีกับดนตรี BEATs จับ audio features อะไรที่ Whisper ไม่จับ

3. Audio Q-former ที่ใช้ 64 queries เทียบกับ 32 queries: ความซับซ้อนของงานระดับไหนที่ 64 queries คุ้มค่า และ 32 queries ประหยัด compute ไปใช้กับอะไร

4. อ่าน AF3 Section 4 เกี่ยวกับ on-demand thinking เสนองานเสียงสามงานที่ chain-of-thought ช่วยได้มากที่สุด

5. เขียน pipeline การแยกผู้พูด (diarization) แบบย่อโดยใช้ output ของ AF3 คุณจะส่งสัญญาณบอกการเปลี่ยนผู้พูดอย่างไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|-----------------|------------------------|
| Log-Mel spectrogram | "Mel features" | อาร์เรย์ 2 มิติ (เวลา, ความถี่) ของค่า log-magnitude หลังผ่าน Mel filter banks |
| Audio Q-former | "Audio Perceiver" | cross-attention bottleneck ที่รับ output ของ audio encoder ไปยัง queries ความยาวคงที่ที่ป้อนเข้า LLM |
| Cascaded | "ASR-then-LLM" | pipeline ที่ Whisper ถอดเสียงและ text LLM ให้เหตุผล สูญเสียข้อมูลเชิงเสียง |
| End-to-end | "Audio-LLM" | audio features เข้า LLM โดยตรงผ่าน Q-former รักษา acoustic signal ไว้ |
| BEATs | "Audio AudioSet encoder" | SSL transformer ที่เทรนบน AudioSet แข็งแกร่งด้านดนตรีและเสียงแวดล้อม |
| MMAU | "Audio reasoning bench" | QA 10k คู่ ครอบคลุมเสียงพูด ดนตรี และสภาพแวดล้อม เป็นมาตรฐานการประเมินปี 2024 |
| On-demand thinking | "Audio CoT" | โมเดลเลือกส่ง reasoning tokens ก่อนคำตอบสุดท้ายได้ เพิ่มความแม่นยำ 3-5 จุด |

## การอ่านเพิ่มเติม (Further Reading)

- [Radford et al. — Whisper (arXiv:2212.04356)](https://arxiv.org/abs/2212.04356)
- [Chu et al. — Qwen-Audio (arXiv:2311.07919)](https://arxiv.org/abs/2311.07919)
- [Goel et al. — Audio Flamingo 3 (arXiv:2507.08128)](https://arxiv.org/abs/2507.08128)
- [Tang et al. — SALMONN (arXiv:2310.13289)](https://arxiv.org/abs/2310.13289)
- [Gong et al. — LTU (arXiv:2305.10790)](https://arxiv.org/abs/2305.10790)
