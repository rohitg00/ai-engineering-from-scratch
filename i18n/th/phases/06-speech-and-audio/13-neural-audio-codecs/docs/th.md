# Neural Audio Codecs — EnCodec, SNAC, Mimi, DAC และการแยก Semantic-Acoustic (Neural Audio Codecs — EnCodec, SNAC, Mimi, DAC and the Semantic-Acoustic Split)

> การสร้างเสียงในปี 2026 เกือบทั้งหมดคือการจัดการ token แบบ EnCodec, SNAC, Mimi และ DAC แปลงสัญญาณ waveform ต่อเนื่องให้เป็นลำดับ discrete ที่ transformer ทำนายได้ การแยก token แบบ semantic กับ acoustic (codebook แรกเป็น semantic ส่วนที่เหลือเป็น acoustic) คือการเปลี่ยนแปลงทางสถาปัตยกรรมที่สำคัญที่สุดสำหรับเสียงนับตั้งแต่ Transformer

**Type:** Learn
**Languages:** Python, TypeScript
**Prerequisites:** Phase 6 · 02 (Spectrograms), Phase 10 · 11 (Quantization), Phase 5 · 19 (Subword Tokenization)
**Time:** ~60 minutes

## ปัญหา (The Problem)

Language model ทำงานกับ discrete token ส่วนเสียงเป็นแบบต่อเนื่อง ถ้าคุณต้องการโมเดลสไตล์ LLM สำหรับ speech / music เช่น MusicGen, Moshi, Sesame CSM, VibeVoice หรือ Orpheus คุณต้องมี **neural audio codec** ก่อน ซึ่งคือ encoder ที่เรียนรู้มาแล้วเพื่อแปลงเสียงให้เป็น token จาก vocabulary ขนาดเล็ก และ decoder ที่คู่กันเพื่อสร้าง waveform กลับมา

มี codec สองกลุ่มที่เกิดขึ้น:

1. **codec แบบ reconstruction-first** — EnCodec, DAC เน้นคุณภาพเสียงตามการรับรู้ของมนุษย์ token ที่ได้เป็นแบบ "acoustic" คือเก็บทุกอย่างรวมถึงเอกลักษณ์ผู้พูด timbre และเสียงรบกวนพื้นหลัง
2. **codec แบบ semantic-first** — Mimi (Kyutai), SpeechTokenizer บังคับให้ codebook แรกเข้ารหัสเนื้อหาทางภาษาและเสียงพูด (มักทำด้วยการ distill จาก WavLM) codebook ถัดไปเป็นรายละเอียดเชิงเสียง

ข้อสรุปจากปี 2024-2026: **codec แบบ reconstruction ล้วนจะให้เสียงพูดที่เบลอเมื่อคุณพยายาม generate จากข้อความ** LLM ที่ทำงานบน token ของ codec ต้องเรียนรู้ทั้งโครงสร้างภาษาและโครงสร้างเสียงใน codebook เดียวกัน ซึ่งขยายขนาดไม่ได้ การแยกสองส่วนออกจากกัน คือ semantic codebook 0 และ acoustic codebook 1 ถึง N คือสิ่งที่ทำให้ Moshi และ Sesame CSM ทำงานได้

## แนวคิด (The Concept)

![Four codec landscape: EnCodec, DAC, SNAC (multi-scale), Mimi (semantic+acoustic)](../assets/codec-comparison.svg)

### เทคนิคหลัก: Residual Vector Quantization (RVQ)

แทนที่จะใช้ codebook ก้อนเดียวใหญ่ ๆ (ซึ่งต้องมีหลายล้านโค้ดเพื่อให้ได้คุณภาพดี) audio codec สมัยใหม่ทั้งหมดใช้ **RVQ** ซึ่งเป็นการเรียงต่อกันของ codebook ขนาดเล็ก codebook แรกทำ quantize output ของ encoder codebook ที่สองทำ quantize residual และเรื่อยไปเช่นนี้ แต่ละ codebook มี 1024 โค้ด ถ้ามี 8 codebook จะได้ vocabulary ที่มีผลจริงเท่ากับ $1024^8 = 10^{24}$

ตอน inference decoder จะรวมโค้ดที่ถูกเลือกทั้งหมดในแต่ละ frame เพื่อสร้างเสียงกลับมา

### codec สี่ตัวที่สำคัญในปี 2026

**EnCodec (Meta, 2022).** ตัวตั้งต้น เป็น encoder-decoder ที่ทำงานบน waveform และมี RVQ เป็นคอขวด ใช้ 24 kHz มี 32 codebook ได้ ค่าเริ่มต้นคือ 4 codebook ที่ 1.5 kbps ใช้สถาปัตยกรรม `1D conv + transformer + 1D conv` MusicGen ใช้ตัวนี้

**DAC (Descript, 2023).** RVQ ที่ใช้ codebook แบบ L2-normalized, periodic activation function และ loss ที่ปรับปรุงแล้ว ให้ความเที่ยงตรงของการ reconstruction สูงที่สุดในบรรดา codec แบบเปิด บางครั้งแยกไม่ออกจากเสียงพูดต้นฉบับเมื่อใช้ 12 codebook ทำงานที่ 44.1 kHz full-band

**SNAC (Hubert Siuzdak, 2024).** RVQ แบบ multi-scale codebook ที่หยาบทำงานที่ frame rate ต่ำกว่าอันที่ละเอียด ทำให้โมเดลเสียงแบบลำดับชั้นได้จริง คือ "ร่างหยาบ" ที่ประมาณ 12 Hz พร้อมรายละเอียดที่ 50 Hz Orpheus-3B ใช้ตัวนี้เพราะโครงสร้างลำดับชั้นเข้ากับการ generate ด้วย LM ได้ดี

**Mimi (Kyutai, 2024).** ตัวที่เปลี่ยนเกมในปี 2026 มี frame rate 12.5 Hz (ต่ำมาก) และ 8 codebook ที่ 4.4 kbps Codebook 0 ถูก **distill มาจาก WavLM** โดยฝึกให้ทำนายฟีเจอร์เนื้อหาเสียงพูดของ WavLM codebook 1-7 เป็น residual เชิงเสียง การแยกนี้เป็นพื้นฐานของ Moshi (บทเรียนที่ 15) และ Sesame CSM

### frame rate สำคัญต่อการทำ language modeling

frame rate ต่ำ = ลำดับสั้น = LM เร็วขึ้น

| Codec | Frame rate | 1 วินาที = N frames | เหมาะกับ |
|-------|-----------|----------------|---------|
| EnCodec-24k | 75 Hz | 75 | music, เสียงทั่วไป |
| DAC-44.1k | 86 Hz | 86 | music คุณภาพสูง |
| SNAC-24k (coarse) | ~12 Hz | 12 | AR-LM ที่มีประสิทธิภาพ |
| Mimi | 12.5 Hz | 12.5 | speech แบบ streaming |

ที่ 12.5 Hz ประโยคพูดยาว 10 วินาทีมีเพียง 125 frame ของ codec ทำให้ transformer ทำนายได้อย่างสบาย

### token แบบ semantic เทียบกับ acoustic

```
frame_t → [semantic_token_t, acoustic_token_0_t, acoustic_token_1_t, ..., acoustic_token_6_t]
```

- **Semantic token (codebook 0 ใน Mimi).** เข้ารหัสว่ามีการพูดอะไร ได้แก่ phoneme คำ และเนื้อหา ถูก distill จาก WavLM ผ่าน auxiliary prediction loss
- **Acoustic token (codebook 1-7).** เข้ารหัส timbre เอกลักษณ์ผู้พูด prosody เสียงรบกวนพื้นหลัง และรายละเอียดเล็ก ๆ

AR LM ทำนาย semantic token ก่อน (โดยมีข้อความเป็นเงื่อนไข) จากนั้นจึงทำนาย acoustic token (โดยมี semantic กับ speaker reference เป็นเงื่อนไข) การแยกส่วนแบบนี้คือเหตุผลที่ TTS สมัยใหม่โคลนเสียงแบบ zero-shot ได้ โมเดล semantic ดูแลเนื้อหา ส่วนโมเดล acoustic ดูแล timbre

### คุณภาพการ reconstruction ในปี 2026 (bits per sec, bitrate ยิ่งต่ำยิ่งดี)

| Codec | Bitrate | PESQ | ViSQOL |
|-------|---------|------|--------|
| Opus-20kbps | 20 kbps | 4.0 | 4.3 |
| EnCodec-6kbps | 6 kbps | 3.2 | 3.8 |
| DAC-6kbps | 6 kbps | 3.5 | 4.0 |
| SNAC-3kbps | 3 kbps | 3.3 | 3.8 |
| Mimi-4.4kbps | 4.4 kbps | 3.1 | 3.7 |

codec แบบดั้งเดิมอย่าง Opus ยังชนะต่อ bit ในด้านคุณภาพตามการรับรู้ ส่วน neural codec ชนะที่ **discrete token** (ซึ่ง Opus ไม่ได้ผลิต) และ **คุณภาพของ generative model** (สิ่งที่ LM ทำได้กับ token เหล่านั้น)

```figure
rvq-codec-cascade
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: encode ด้วย EnCodec

```python
from encodec import EncodecModel
import torch

model = EncodecModel.encodec_model_24khz()
model.set_target_bandwidth(6.0)  # kbps

wav = torch.randn(1, 1, 24000)
with torch.no_grad():
    encoded = model.encode(wav)
codes, scale = encoded[0]
# codes: (1, n_codebooks, n_frames), dtype=int64
```

`n_codebooks=8` ที่ 6 kbps แต่ละโค้ดมีค่าอยู่ระหว่าง 0-1023 (10 บิต)

### ขั้นที่ 2: decode และวัดการ reconstruction

```python
with torch.no_grad():
    wav_recon = model.decode([(codes, scale)])

from torchaudio.functional import compute_deltas
import torch.nn.functional as F

mse = F.mse_loss(wav_recon[:, :, :wav.shape[-1]], wav).item()
```

### ขั้นที่ 3: การแยก semantic-acoustic (แบบ Mimi)

```python
from moshi.models import loaders
mimi = loaders.get_mimi()

with torch.no_grad():
    codes = mimi.encode(wav)  # shape (1, 8, frames@12.5Hz)

semantic = codes[:, 0]
acoustic = codes[:, 1:]
```

Semantic codebook 0 ถูกจัดแนวกับ WavLM คุณสามารถเทรน transformer แบบ text-to-semantic ได้ ซึ่ง vocabulary เล็กกว่ามากเมื่อเทียบกับการไปถึงเสียงโดยตรง จากนั้น decoder แบบ acoustic-to-waveform แยกต่างหากจะกำหนดเงื่อนไขด้วย speaker reference

### ขั้นที่ 4: ทำไม AR LM บน token ของ codec ถึงใช้ได้

สำหรับคลิปเสียงพูด 10 วินาที ที่ 12.5 Hz × 8 codebook ของ Mimi:

```math
N_{\text{tokens}} = 10 \times 12.5 \times 8 = 1000 \text{ tokens}
```

1000 token เป็น context ที่เล็กมากสำหรับ transformer transformer ขนาด 256M พารามิเตอร์สามารถ generate เสียงพูด 10 วินาทีได้ในเวลาเพียงมิลลิวินาทีบน GPU สมัยใหม่

## นำไปใช้ (Use It)

จับคู่ปัญหากับ codec:

| งาน | Codec |
|------|-------|
| การสร้าง music ทั่วไป | EnCodec-24k |
| การ reconstruction ที่เที่ยงตรงสูงสุด | DAC-44.1k |
| AR LM สำหรับ speech (TTS) | SNAC หรือ Mimi |
| speech แบบ full-duplex ที่ streaming | Mimi (12.5 Hz) |
| คลังเอฟเฟกต์เสียงที่ใช้ข้อความ | EnCodec + T5 condition |
| การตัดต่อเสียงแบบละเอียด | DAC + inpainting |

กฎคร่าว ๆ: **ถ้าคุณกำลังสร้าง generative model ให้เริ่มด้วย Mimi หรือ SNAC ถ้าคุณกำลังสร้าง compression pipeline ให้ใช้ Opus**

## ข้อควรระวัง (Pitfalls)

- **codebook มากเกินไป** การเพิ่ม codebook ทำให้คุณภาพเพิ่มขึ้นแบบเชิงเส้น แต่ความยาวลำดับของ LM ก็เพิ่มขึ้นแบบเชิงเส้นเช่นกัน ควรหยุดที่ 8-12
- **frame rate ไม่ตรงกัน** การเทรน LM บน Mimi ที่ 12.5 Hz แล้ว fine-tune บน EnCodec ที่ 50 Hz จะล้มเหลวโดยไม่แจ้งเตือน
- **คิดว่า codebook ทุกตัวมีความสำคัญเท่ากัน** ใน Mimi codebook 0 บรรจุเนื้อหา การสูญเสียมันจะทำลายความเข้าใจได้ ส่วนการสูญเสีย codebook 7 แทบไม่สังเกตเห็น
- **ใช้คุณภาพการ reconstruction เป็นเมตริกเดียว** codec ที่ reconstruction ดีเยี่ยมก็ใช้ไม่ได้สำหรับการ generate ด้วย LM ถ้าโครงสร้าง semantic ไม่ดี

## นำขึ้นใช้งานจริง (Ship It)

บันทึกเป็น `outputs/skill-codec-picker.md` เลือก codec สำหรับงาน generative หรืองาน compression ที่กำหนด

## แบบฝึกหัด (Exercises)

1. **ง่าย.** รัน `code/main.py` มันเขียน scalar + residual quantizer แบบง่ายและวัด reconstruction error เมื่อคุณเพิ่ม codebook
2. **ปานกลาง.** ติดตั้ง `encodec` และเปรียบเทียบ 1, 4, 8, 32 codebook บนคลิปเสียงพูดที่แยกไว้สำหรับทดสอบ พล็อต PESQ หรือ MSE เทียบกับ bitrate
3. **ยาก.** โหลด Mimi encode คลิปหนึ่ง แทนที่ codebook 0 ด้วยจำนวนเต็มสุ่ม แล้ว decode จากนั้นแทนที่ codebook 7 ในลักษณะเดียวกัน เปรียบเทียบการเสียหายทั้งสองแบบ codebook 0 ที่เสียหายควรทำลายความเข้าใจได้ ส่วน codebook 7 ที่เสียหายควรแทบไม่เปลี่ยนแปลงอะไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|-----------------------|
| RVQ | Residual quantization | การเรียงต่อกันของ codebook ขนาดเล็ก แต่ละตัว quantize residual ของตัวก่อนหน้า |
| Frame rate | ความเร็วของ codec | จำนวน token-frame ต่อวินาที ยิ่งต่ำ LM ยิ่งเร็ว |
| Semantic codebook | Codebook 0 (Mimi) | codebook ที่ distill จากฟีเจอร์ SSL เข้ารหัสเนื้อหา |
| Acoustic codebooks | ทุกอย่างที่เหลือ | timbre, prosody, เสียงรบกวน และรายละเอียดเล็ก ๆ |
| PESQ / ViSQOL | คุณภาพการรับรู้ | เมตริกเชิงวัตถุที่มีความสัมพันธ์กับ MOS |
| EnCodec | codec ของ Meta | baseline ของ RVQ ใช้โดย MusicGen |
| Mimi | codec ของ Kyutai | frame rate 12.5 Hz, การแยก semantic-acoustic, ขับเคลื่อน Moshi |

## อ่านเพิ่มเติม (Further Reading)

- [Défossez et al. (2023). EnCodec](https://arxiv.org/abs/2210.13438) — baseline ของ RVQ
- [Kumar et al. (2023). Descript Audio Codec (DAC)](https://arxiv.org/abs/2306.06546) — codec แบบเปิดที่มีความเที่ยงตรงสูงสุด
- [Siuzdak (2024). SNAC](https://arxiv.org/abs/2410.14411) — RVQ แบบ multi-scale
- [Kyutai (2024). Mimi codec](https://kyutai.org/codec-explainer) — การแยก semantic-acoustic และการ distill จาก WavLM
- [Borsos et al. (2023). AudioLM](https://arxiv.org/abs/2209.03143) — พาราไดม์สองขั้นตอนแบบ semantic/acoustic
- [Zeghidour et al. (2021). SoundStream](https://arxiv.org/abs/2107.03312) — codec RVQ แบบ streamable ตัวแรก
