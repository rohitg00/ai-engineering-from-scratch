# EAGLE-3 Speculative Decoding ในโปรดักชัน (EAGLE-3 Speculative Decoding in Production)

> Speculative decoding จับคู่ draft model ที่เร็วเข้ากับ target model โดย draft model เสนอ K tokens แล้ว target model ตรวจสอบทั้งหมดในการ forward pass เดียว tokens ที่ถูกยอมรับจะไม่มีต้นทุนเพิ่ม ในปี 2026 EAGLE-3 เป็นตัวแปรระดับโปรดักชัน โดยเทรน draft head บน hidden states ของ target model แทนที่จะเทรนบน raw tokens ทำให้ acceptance rate alpha อยู่ในช่วง 0.6-0.8 กับ general chat คำถามที่ถูกต้องไม่ใช่ "draft เร็วแค่ไหน" แต่คือ "alpha กับ traffic ของคุณเป็นเท่าไร" ถ้า alpha ต่ำกว่าประมาณ 0.55 speculative decoding จะให้ผลลบสุทธิที่ concurrency สูง เพราะทุก draft ที่ถูกปฏิเสธต้องเสีย target forward pass รอบที่สองอีกครั้ง บทเรียนนี้สอนให้คุณวัด alpha ก่อน แล้วค่อยเปิด flag

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy acceptance-rate simulator)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 10 · 18 (Multi-Token Prediction)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ speculative decoding สามรุ่น และอธิบายว่า EAGLE-3 เปลี่ยนอะไรจาก EAGLE-2 และจาก draft model แบบคลาสสิก
- นิยาม acceptance rate alpha คำนวณ speedup ที่คาดหวังจาก alpha และ K (ความยาว draft) และระบุ alpha ที่จุด break-even สำหรับ concurrency เป้าหมายของคุณ
- อธิบายว่าทำไม speculative decoding ใน vLLM 2026 ต้องเปิดเองอย่างชัดเจน (ไม่ได้เปิดเป็นค่าเริ่มต้น) และทำไมการเปิดใช้งานโดยไม่วัด alpha ถึงเป็น anti-pattern ในโปรดักชัน
- เขียนแผนการวัดผล: ใช้ benchmark ไหน, prompt distribution แบบไหน, จุด concurrency ใด และใช้เมตริกใดเป็นเกณฑ์ตัดสิน

## ปัญหา (The Problem)

Decode ถูกจำกัดด้วยหน่วยความจำ บน H100 ที่รัน Llama 3.3 70B FP8 แต่ละ decode step ต้องอ่านน้ำหนักทั้งหมดประมาณ 70 GB จาก HBM และปล่อย token ออกมาหนึ่งตัวต่อ sequence ในช่วง decode GPU แทบไม่ได้ใช้ compute เลย คอขวดคือแบนด์วิดท์ของ HBM ไม่ใช่ throughput ของ matmul

Speculative decoding ใช้ประโยชน์จากช่องว่างนี้ โดยสร้าง K tokens ที่เป็นตัวเลือกด้วย draft model ราคาถูก แล้วให้ target model ตรวจสอบทั้ง K ตัวในการ forward pass เดียว แต่ละ token ที่ผ่านการตรวจสอบแทบไม่มีต้นทุนเพิ่ม (กระจายไปใน batch-of-K forward ที่ target ต้องทำอยู่แล้ว)

แนวทาง draft-model แบบคลาสสิกใช้โมเดลขนาดเล็กกว่าในตระกูลเดียวกัน (เช่น Llama 3.2 1B ทำหน้าที่ draft ให้ Llama 3.3 70B) วิธีนี้ใช้ได้ แต่ acceptance rate ไม่ค่อยดี เพราะการกระจายตัวของโมเดลเล็กต่างจาก target EAGLE แล้วตามด้วย EAGLE-2 และ EAGLE-3 เทรน draft head ที่เบาบนสถานะภายในของ target model โดยตรง ทำให้การกระจายตัวของ draft ตามได้ใกล้กว่ามาก นั่นคือเหตุผลที่ alpha เพิ่มจาก 0.4 ในแบบ draft-model เป็น 0.6-0.8 ใน EAGLE-3

ข้อจำกัดคือ EAGLE-3 ต้องเปิดเองใน vLLM 2026 `speculative_config` ต้องถูกตั้งค่าอย่างชัดเจน ไม่มี flag ก็ไม่มีการเร่งความเร็ว ทีมที่เปิดใช้งานโดยไม่วัด alpha บน traffic จริงของตนมักพบว่า tail latency แย่ลง ไม่ใช่ดีขึ้น

## แนวคิด (The Concept)

### Speculative decoding ให้อะไรได้จริง ๆ

หากไม่ใช้ spec decode ต้นทุนต่อ token คือหนึ่ง target forward เมื่อใช้ spec decode ที่ draft length K และ acceptance alpha จำนวน tokens ที่คาดหวังต่อหนึ่ง target forward คือ `1 + K * alpha` speedup คือ `(1 + K * alpha) / (1 + epsilon)` โดย epsilon คือ overhead ของ draft-plus-verify สำหรับ K=5, alpha=0.7 ได้ `(1 + 5*0.7) / (1 + 0.1) = 4.5 / 1.1 = 4.1x` ตัวเลขจริงมักอยู่ที่ประมาณ 2-3 เท่า เพราะ alpha บน traffic โปรดักชันแทบไม่ถึงระดับนั้น และ epsilon จะเพิ่มขึ้นเมื่อ batch size สูง

### ทำไม alpha จึงเป็นเมตริกเดียวที่สำคัญ

Tokens ที่ถูกปฏิเสธไม่ได้หายไป แต่ทำให้ต้องมี target forward รอบที่สองสำหรับ token แรกที่ถูกปฏิเสธ ใน workload ที่ alpha ลดลงเหลือ 0.4 คุณต้องจ่ายทั้ง overhead ของ draft การตรวจสอบ และการ re-roll ที่ concurrency สูง (เช่น 256 concurrent) batch ของ decode ก็ใหญ่พอแล้ว ช่องว่างแบนด์วิดท์หน่วยความจำระหว่าง "target อย่างเดียว" กับ "target พร้อม verify" จึงแคบลง ต่ำกว่า alpha 0.55 บนฮาร์ดแวร์ปี 2026 ส่วนใหญ่ spec decode จะให้ผลลบสุทธิ

Alpha ขึ้นอยู่กับ workload บน traffic แบบ ShareGPT (general chat) EAGLE-3 ที่เทรนบน ShareGPT ได้ 0.6-0.8 แต่กับ traffic เฉพาะโดเมน (code, การแพทย์, กฎหมาย) draft head ที่เทรนบนข้อมูลทั่วไปจะตกลงเหลือ 0.4-0.6 การเทรน draft head เฉพาะโดเมนช่วยกู้ alpha กลับมาได้ และเป็นงานเทรนที่เบาและเร็วเมื่อเทียบกับการ finetune target Phase 7 · 16 และ Phase 10 · 15 อ้างค่าที่สูงกว่า (0.85 ขึ้นไป) ค่าเหล่านั้นเป็นอัตราต่อ token บน chat benchmark ที่ตรงกับข้อมูลที่ใช้เทรน draft วางแผนโดยใช้ช่วงค่าในหน้านี้ และวัด alpha บน traffic ของคุณเอง

### ภาพรวมของ EAGLE แต่ละรุ่น

- **Classic draft model**: โมเดลขนาดเล็กในตระกูลเดียวกัน Alpha 0.3-0.5 โครงสร้างพื้นฐานเรียบง่าย ต้องโหลดสองโมเดล และ draft รัน K forward ต่อหนึ่ง target forward
- **EAGLE-1 (2024)**: draft head เดี่ยวที่เทรนบน hidden states ของ target (เลเยอร์สุดท้าย) Alpha ประมาณ 0.5-0.6 มี overhead ของพารามิเตอร์เพิ่มเล็กน้อยบน target
- **EAGLE-2 (2025)**: ความยาว draft ปรับตัวได้ และ draft แบบ tree (verify หลาย branch ในหนึ่ง target pass) Alpha ประมาณ 0.6-0.7 มี draft scheduler ที่ซับซ้อนกว่า
- **EAGLE-3 (2025-2026)**: draft head ที่เทรนบนหลายเลเยอร์ของ target (ไม่ใช่แค่เลเยอร์สุดท้าย) ให้การจัดแนวที่ดีกว่า Alpha ประมาณ 0.6-0.8 บน general chat

### สูตรการใช้งานจริงในปี 2026

1. ปล่อย target model แบบปกติ วัด TTFT, ITL และ throughput พื้นฐานที่ concurrency เป้าหมาย
2. เปิดใช้ EAGLE-3 draft ผ่าน vLLM `speculative_config` แล้วรัน benchmark ใหม่
3. บันทึก acceptance rate alpha vLLM V1 รายงานค่านี้เป็น `spec_decode_metrics.accepted_tokens_per_request` หารด้วยความยาว draft ที่ร้องขอเพื่อให้ได้ alpha
4. ถ้า alpha < 0.55 บน distribution ของ traffic โปรดักชัน ให้ปิด spec decode หรือเทรน EAGLE-3 draft เฉพาะโดเมน
5. ที่ concurrency ของโปรดักชัน รันใหม่อีกครั้ง ยืนยันว่า P99 ITL ไม่แย่ลง

### ข้อควรระวังในโปรดักชัน: P99 tail

Mean ITL ลดลงเมื่อใช้ spec decode แต่ P99 อาจแย่ลงหากไม่ได้ปรับแต่ง draft ที่ถูกปฏิเสธจะทริกเกอร์ลำดับสองรอบ (draft + verify-fail + reroll) ภายใต้ batch เต็ม สองรอบนั้นจะถูกทำแบบ serial ให้ดู P99 ITL ไม่ใช่ P50

### EAGLE-3 ถูกนำไปใช้งานแล้วที่ไหนบ้าง

Google นำ speculative decoding ไปใช้ใน AI Overviews ในปี 2025 (คุณภาพเท่าเดิม ตอบสนองเร็วขึ้น) vLLM V1 มี `speculative_config` เป็นอินเทอร์เฟซที่มีเอกสารรองรับ และ feature matrix ระบุว่า speculative decoding ใช้ร่วมกับ chunked prefill ได้ SGLang รองรับ EAGLE-3 โดยแนะนำเป็นเส้นทาง draft สำหรับ workload ที่มี prefix ซ้ำ ๆ มาก

### สูตร break-even ในบรรทัดเดียว

Speedup ที่คาดหวัง: `S(alpha, K) = (1 + K*alpha) / (1 + verify_overhead)` เมื่อกำหนด `S = 1` จะได้ค่า alpha: `alpha_breakeven = verify_overhead / K` สำหรับ verify_overhead ประมาณ 0.15 และ K=5 ได้ `alpha_breakeven = 0.03` แต่นี่เป็นแค่คณิตศาสตร์ของ decode แบบดิบ ที่ concurrency สูง verify overhead จะเพิ่มขึ้น และ decode batch ก็กระจายการอ่านหน่วยความจำไปยังหลาย sequence อยู่แล้ว ดังนั้น alpha_breakeven ที่มีผลจริงจะขยับขึ้นไปอยู่ที่ประมาณ 0.45-0.55

### เมื่อไม่ควรใช้ speculative decoding

- การสร้างแบบ offline ที่ batch-1 ซึ่ง latency ไม่สำคัญ ให้ใช้ target ปกติ
- output ที่สั้นมาก (ต่ำกว่า 50 tokens) เพราะ overhead ของ draft และต้นทุนการ verify จะครอบงำ
- โดเมนเฉพาะทางที่ไม่มี draft head ที่เทรนมาเพื่อโดเมนนั้น เพราะ alpha ต่ำเกินไป
- การสมมติว่าทุกคู่ feature ใช้ร่วมกันได้ ให้ตรวจสอบ compatibility matrix ของ vLLM สำหรับเวอร์ชันที่คุณใช้ เช่น v0.18.0 ระบุว่า speculative decoding ใช้ร่วมกับ chunked prefill ได้

```figure
mx-speculative-tree
```

## ลองใช้งาน (Use It)

`code/main.py` จำลอง decode loop ทั้งแบบมีและไม่มี speculative decoding ผ่านช่วงค่า alpha และความยาว draft K ที่หลากหลาย แล้วแสดง break-even alpha, speedup ที่วัดได้ และพฤติกรรมของ tail รันบนหลายคู่ (alpha, K) เพื่อดูให้ชัดว่า speculative decoding หยุดให้ผลดีตรงไหน

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-eagle3-rollout.md` เมื่อได้รับ target model, คำอธิบาย traffic distribution และเป้าหมาย concurrency มันจะสร้างแผนการ rollout EAGLE-3 แบบเป็นขั้นตอน ได้แก่ benchmark พื้นฐาน, ตั้งค่าการเปิดใช้งาน, วัด alpha, ตัดสินด้วยเกณฑ์ alpha >= 0.55 และเฝ้าดู P99 ITL

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ที่ K=5 คุณต้องการ alpha เท่าไรเพื่อให้ได้ speedup 2 เท่า และ 3 เท่า ค่านี้ไวต่อ verify_overhead มากแค่ไหน
2. สมมติ traffic โปรดักชันแบ่งเป็น general chat 70% และ code 30% General chat ได้ alpha 0.7 ด้วย EAGLE-3 ที่เทรนบน ShareGPT ส่วน code ได้ alpha 0.4 alpha รวมเป็นเท่าไร และ spec decode ให้ผลบวกสุทธิหรือไม่
3. อ่านเอกสารของ vLLM `speculative_config` ระบุโหมดทั้งสามแบบ (draft model, EAGLE, N-gram) และตรวจว่าแต่ละโหมดใช้ร่วมกับ feature ใดได้บ้างใน vLLM เวอร์ชันที่คุณใช้
4. คุณเห็น mean ITL ลดลง 25% หลังเปิด EAGLE-3 แต่ P99 ITL เพิ่มขึ้น 15% จงวินิจฉัยและเสนอวิธีแก้ไข
5. คำนวณต้นทุนหน่วยความจำของ EAGLE-3 draft head สำหรับ Llama 3.3 70B เปรียบเทียบกับการรัน Llama 3.2 1B เป็น classic draft

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Speculative decoding | "draft plus verify" | เสนอ K tokens ด้วยโมเดลราคาถูก แล้วตรวจทั้ง K ตัวในการ forward ของ target เพียงครั้งเดียว |
| Acceptance rate alpha | "spec accept rate" | สัดส่วนของ draft tokens ที่ target ยอมรับ เป็นเมตริกเดียวที่สำคัญ |
| Draft length K | "spec k" | จำนวน tokens ที่ draft เสนอต่อหนึ่ง target forward โดยทั่วไปอยู่ที่ 4-8 |
| Verify overhead epsilon | "spec overhead" | ต้นทุนเพิ่มในการ verify และ reroll เทียบกับ target forward ปกติ จะเพิ่มขึ้นตาม batch |
| EAGLE-3 | "latest EAGLE" | ตัวแปรปี 2025-2026 เทรน draft head บนหลายเลเยอร์ของ target alpha 0.6-0.8 บน general chat |
| `speculative_config` | "vLLM spec config" | การเลือกเปิดใช้งานอย่างชัดเจนใน vLLM V1 ไม่มีค่าเริ่มต้นหมายความว่าไม่มีการเร่งความเร็ว |
| N-gram spec decode | "N-gram draft" | draft ฝั่ง GPU ที่ใช้การค้นหา N-gram ใน prompt ใช้ร่วมกับ chunked prefill ได้ |
| Break-even alpha | "no-op alpha" | alpha ที่ spec decode ให้ speedup เป็นศูนย์ ควรเฝ้าดูค่านี้ที่ concurrency ของโปรดักชัน |
| Rejected-draft two-pass | "reroll cost" | target forward สองรอบเมื่อ draft ถูกปฏิเสธ เป็นสาเหตุของ P99 tail |
## แหล่งข้อมูลเพิ่มเติม (Further Reading)

- [vLLM — เอกสาร Speculative Decoding](https://docs.vllm.ai/en/latest/features/spec_decode/) — แหล่งอ้างอิงหลักเกี่ยวกับ `speculative_config` และความเข้ากันได้กับ chunked-prefill ใน V1
- [vLLM Speculative Config API](https://docs.vllm.ai/en/latest/api/vllm/config/speculative/) — ชุดของฟิลด์ที่ระบุไว้อย่างละเอียด
- [EAGLE paper (arXiv:2401.15077)](https://arxiv.org/abs/2401.15077) — การนิยาม draft head ของ EAGLE ในงานต้นฉบับ
- [EAGLE-2 paper (arXiv:2406.16858)](https://arxiv.org/abs/2406.16858) — adaptive drafts และ tree
- [UC Berkeley EECS-2025-224](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2025/EECS-2025-224.html) — ระบบ LLM ที่มีประสิทธิภาพด้วย speculative decoding
- [BentoML — Speculative Decoding](https://bentoml.com/llm/inference-optimization/speculative-decoding) — เช็กลิสต์สำหรับการ rollout ขึ้น production
