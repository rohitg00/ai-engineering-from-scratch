# ตระกูล Direct Preference Optimization (The Direct Preference Optimization Family)

> Rafailov et al. (2023) แสดงให้เห็นว่าค่าที่ดีที่สุดของ RLHF มีรูปแบบปิด (closed form) ที่ขึ้นกับข้อมูล preference ดังนั้นคุณจึงข้าม reward model แบบ explicit ไปและ optimize policy ได้โดยตรง แนวคิดนี้ให้กำเนิดตระกูลอัลกอริทึม ได้แก่ IPO, KTO, SimPO, ORPO และ BPO โดยแต่ละตัวแก้จุดอ่อนหนึ่งของ DPO ในปี 2026 direct alignment algorithms ถูกนำไปใช้ในการ post-training ของโมเดล frontier มากกว่า PPO แต่เส้นโค้ง over-optimization จาก Lesson 2 ยังใช้ได้อยู่ DAAs ไม่ได้หลุดพ้นจาก Goodhart เพียงแต่ย้ายจุดที่มันกัดเข้าไปเท่านั้น

**Type:** Learn
**Languages:** Python (stdlib, six-variant preference-loss comparator), TypeScript
**Prerequisites:** Phase 18 · 01 (InstructGPT), Phase 18 · 02 (Reward hacking), Phase 10 · 08 (DPO basics)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- หา closed form ของ DPO จากค่าที่ดีที่สุดของ RLHF ที่มี KL
- ระบุจุดอ่อนที่แต่ละตัวใน IPO, KTO, SimPO, ORPO, BPO แก้ไขจาก DPO
- แยกความแตกต่างระหว่าง "implicit reward gap" กับ "preference strength" และอธิบายว่าทำไม identity mapping ของ IPO จึงสำคัญ
- อธิบายว่าทำไม Rafailov et al. (NeurIPS 2024) จึงพิสูจน์ว่า DAAs เกิด over-optimize ทั้งที่ไม่มี RM แบบ explicit

## ปัญหา (The Problem)

objective ของ RLHF (Lesson 1):

```math
\max_{\pi} \; \mathbb{E}_{x, y \sim \pi} \big[ r(x, y) \big] - \beta \, \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

มีค่าที่ดีที่สุดที่ทราบแล้ว:

```math
\pi^*(y \mid x) = \frac{1}{Z(x)} \, \pi_{\text{ref}}(y \mid x) \exp\!\left(\frac{r(x, y)}{\beta}\right)
```

ดังนั้น reward จึงถูกนิยามโดยปริยายผ่านอัตราส่วนระหว่าง policy ที่ดีที่สุดกับ reference:

```math
r(x, y) = \beta \log \frac{\pi^*(y \mid x)}{\pi_{\text{ref}}(y \mid x)} + \beta \log Z(x)
```

แทนค่านี้ลงในความน่าจะเป็นของ preference แบบ Bradley-Terry แล้ว partition function `Z(x)` จะหักล้างกันไป เพราะมันขึ้นกับ `x` เท่านั้น สิ่งที่เหลืออยู่คือ loss ที่ขึ้นกับ policy parameters เพียงอย่างเดียว ไม่ต้องใช้ reward model นี่คือ DPO

ปัญหาคือการหาค่าที่ดีที่สุดนั้นถือว่าเข้าถึงได้ ข้อมูล preference อยู่ใน distribution เดียวกัน และ reference policy เป็น mode ที่แท้จริงเป็นจุดยึด ซึ่งไม่มีข้อใดเป็นจริงอย่างเคร่งครัด สมาชิกแต่ละตัวในตระกูลนี้แก้สมมติฐานที่ถูกละเมิดคนละข้อ

## แนวคิด (The Concept)

### DPO (Rafailov et al., 2023)

```math
L_{\text{DPO}} = -\log \sigma\!\left(
  \beta \log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)}
  - \beta \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)}
\right)
```

สิ่งที่อาจผิดพลาดได้:

- implicit reward gap `beta * (log(pi/pi_ref)_w - log(pi/pi_ref)_l)` ไม่มีขอบเขต preference ที่เล็กมากสามารถทำให้เกิด gap ที่ใหญ่ได้ตามใจ
- loss ดัน log-prob ของ chosen และ rejected ไปคนละทิศทาง มันสามารถดัน absolute log-prob ของ chosen ลงได้ ตราบใดที่ rejected ลดลงเร็วกว่า นี่คือปรากฏการณ์ Degraded Chosen Response
- preference ที่อยู่นอก distribution (คู่ที่ทั้งสอง response หายากภายใต้ reference policy) ทำให้ implicit reward มีค่าตามอำเภอใจ

### IPO (Azar et al., 2024)

Identity Preference Optimization แทนที่ log-sigmoid ด้วย identity mapping บนความน่าจะเป็นของ preference loss จึงกลายเป็น squared error บน target ที่มีขอบเขต:

```math
L_{\text{IPO}} = \left( \log \frac{\pi(y_w \mid x)}{\pi_{\text{ref}}(y_w \mid x)} - \log \frac{\pi(y_l \mid x)}{\pi_{\text{ref}}(y_l \mid x)} - \frac{1}{2\beta} \right)^2
```

margin ถูกจำกัดด้วย `1/(2 beta)` preference strength และ implicit-reward gap เป็นสัดส่วนต่อกัน ไม่มีการระเบิด

### KTO (Ethayarajh et al., 2024)

Kahneman-Tversky Optimization ตัดโครงสร้างแบบคู่ทิ้งทั้งหมด เมื่อได้ output เดี่ยวที่มี label และสัญญาณแบบไบนารี "desirable" หรือ "undesirable" มันจะแมปเป็น utility ตาม prospect theory:

```math
v(x, y) = \sigma\!\left(\beta \log \frac{\pi(y \mid x)}{\pi_{\text{ref}}(y \mid x)} - z_{\text{ref}}\right)
```

โดยใช้น้ำหนักต่างกันสำหรับกำไรและขาดทุน (loss aversion) ประโยชน์คือคุณสามารถใช้ข้อมูลที่ไม่เป็นคู่ได้ ซึ่งมีมากกว่ามาก

### SimPO (Meng et al., 2024)

Simple Preference Optimization ทำให้สัญญาณการเทรนสอดคล้องกับการ generate ตัด reference policy ออกทั้งหมด และ normalize log-likelihood ตามความยาว:

```math
L_{\text{SimPO}} = -\log \sigma\!\left(
  \frac{\beta}{|y_w|} \log \pi(y_w \mid x)
  - \frac{\beta}{|y_l|} \log \pi(y_l \mid x)
  - \gamma
\right)
```

โดยมี margin `gamma` เพื่อให้เสถียร การ normalize ตามความยาวจะขจัดแรงจูงใจที่จะใช้ประโยชน์จาก failure mode ของ DPO เรื่อง length bias (`y_w` ที่ยาวกว่าจะให้ log-prob gap ที่มากกว่าโดยโครงสร้าง)

### ORPO (Hong et al., 2024)

Odds-Ratio Preference Optimization เพิ่มเทอม preference เข้าไปในค่า negative log-likelihood ของ SFT แบบมาตรฐาน:

```math
\begin{aligned}
L_{\text{ORPO}} &= L_{\text{NLL}}(y_w) + \lambda L_{\text{OR}} \\
L_{\text{OR}} &= -\log \sigma\!\left(\log \frac{\text{odds}(y_w)}{\text{odds}(y_l)}\right)
\end{aligned}
```

ไม่มี reference policy เทอม SFT ทำหน้าที่เป็น regularizer เทรนในขั้นตอนเดียวจาก base model ไปยังโมเดลที่ align แล้ว ไม่ต้องมี SFT checkpoint แยก

### BPO (ICLR 2026 submission, OpenReview id=b97EwMUWu7)

ระบุปัญหา Degraded Chosen Responses: DPO รักษาการจัดอันดับ `y_w > y_l` ไว้ได้ แต่ absolute log-prob ของ `y_w` อาจลดลง BPO เพิ่มการแก้ไขเพียงหนึ่งบรรทัดที่ลงโทษการเคลื่อนที่ลงของ chosen response มีรายงานว่าได้ความแม่นยำเพิ่มขึ้น 10.1% บน Llama-3.1-8B-Instruct ในงาน math reasoning เมื่อเทียบกับ DPO

### ผลลัพธ์ที่ใช้ได้ทั่วไป: DAAs ยัง over-optimize

Rafailov et al. "Scaling Laws for Reward Model Overoptimization in Direct Alignment Algorithms" (NeurIPS 2024) เทรน policy ด้วย DPO, IPO, SLiC บนหลายชุดข้อมูลภายใต้งบ KL ที่ต่างกัน เส้นโค้ง gold reward เทียบกับ KL มีรูปร่างแบบยอดเขาแล้วพังลงแบบเดียวกับของ Gao et al. implicit reward สอบถามตัวอย่างที่อยู่นอก distribution ระหว่างการเทรน และ KL regularization ไม่ได้ช่วยให้มันเสถียร

DAAs ไม่ได้หลุดพ้นจาก Goodhart เพียงแต่เปลี่ยนพื้นผิวที่มันกัดจาก "reward model ถูก over-optimize" ไปเป็น "อัตราส่วนของ reference policy ถูก over-optimize" วิธีแก้ทั่วไป ได้แก่ ข้อมูลที่ดีขึ้น ensemble และ early stopping ใช้ได้กับทั้งสองกรณี

### การเลือกระหว่างตัวเลือก (2026)

- หากคุณมีข้อมูล preference แบบคู่จำนวนมาก: ใช้ DPO ที่ beta ระมัดระวัง หรือ SimPO หาก length bias เห็นได้ชัด
- หากคุณมีฟีดแบ็กแบบไบนารีที่ไม่เป็นคู่: ใช้ KTO
- หากคุณต้องการ pipeline ขั้นเดียวจาก base model: ใช้ ORPO
- หากคุณเห็น log-prob ของ chosen ลดลงใน log ของ DPO: ใช้ BPO
- หาก preference strength แตกต่างกันมากและ DPO กำลังอิ่มตัว: ใช้ IPO

ห้องแล็บทุกแห่งรันทั้งห้าตัวบนชุดทดสอบ และเลือกผู้ชนะต่อ task ไม่มีเหตุผลใดที่ค่าที่ดีที่สุดจะเหมือนกันสำหรับ math reasoning และ safety

```figure
dpo-margin
```

## ลงมือใช้งาน (Use It)

`code/main.py` เปรียบเทียบหกค่า loss (DPO, IPO, KTO, SimPO, ORPO, BPO) บนชุดข้อมูล preference จำลองที่ preference strength ของแต่ละคู่แตกต่างกัน แต่ละ loss ถูก optimize กับตัวอย่าง 500 คู่เดียวกันด้วย softmax policy ขนาดเล็ก พล็อต win rate สุดท้าย การลอยของ log-prob ของ chosen และการกระจายตัวของ implicit reward ของแต่ละวิธี

## นำขึ้นใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-preference-loss-selector.md` เมื่อได้สถิติของชุดข้อมูล (เป็นคู่หรือไม่เป็นคู่ preference strength แปรผันหรือสม่ำเสมอ การกระจายของความยาว) และเป้าหมาย (ขั้นเดียวหรือ SFT แล้วตามด้วย preference) ให้แนะนำ preference loss และรายงาน failure mode ที่มันป้องกัน

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` รายงานการลดลงของ log-prob ของ chosen ขั้นสุดท้ายสำหรับ DPO และ BPO BPO ควรคง absolute probability ของ chosen ไว้สูงกว่า ให้ตรวจสอบว่าเป็นจริงหรือไม่
2. แก้ข้อมูล preference ให้ทุกคู่มี strength เท่ากัน วิธีใดในหกวิธีทนทานที่สุด วิธีใดเสื่อมลง อธิบายข้อได้เปรียบของ IPO ในกรณีนี้
3. ทำให้ response ที่ rejected ยาวกว่า chosen เฉลี่ย 2 เท่า โดยไม่เปลี่ยนสิ่งอื่น แสดงเชิงตัวเลขว่า DPO ใช้ประโยชน์จากความยาวอย่างไร และการแก้ไขของ SimPO
4. Rafailov et al. (NeurIPS 2024) อ้างว่า DAAs เกิด over-optimize ทำเวอร์ชันจุดเดียวซ้ำ โดยพล็อต KL divergence ของ chosen ลบ rejected และสังเกต over-optimization ใน DPO ที่ beta ขนาดใหญ่
5. อ่าน abstract ของเปเปอร์ BPO (OpenReview b97EwMUWu7) จดการแก้ไขหนึ่งบรรทัดที่ BPO เพิ่มลงใน DPO ยืนยันกับการ implement ใน `code/main.py`

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| DPO | "RLHF without a reward model" | loss ที่หาได้จาก closed form ของค่าที่ดีที่สุดของ RLHF ขึ้นกับ policy parameters เท่านั้น |
| Implicit reward | "the log-ratio" | `beta * log(pi(y\|x) / pi_ref(y\|x))` คือ reward ที่ DPO ระบุโดยปริยาย |
| IPO | "bounded DPO" | แทนที่ log-sigmoid ด้วย identity implicit reward gap ถูกจำกัดด้วย `1/(2 beta)` |
| KTO | "unpaired DPO" | utility ตาม prospect theory บน label เดี่ยว พร้อม loss aversion |
| SimPO | "reference-free DPO" | log-likelihood ที่ normalize ตามความยาว บวก margin ไม่มี reference policy |
| ORPO | "one-stage DPO" | NLL บวกเทอม odds-ratio preference เทรนจาก base model ในรอบเดียว |
| BPO | "chosen-preserving DPO" | DPO บวกการลงโทษเมื่อ absolute log-prob ของ chosen response ลดลง |
| Degraded Chosen | "chosen goes down" | DPO ลด log-prob ของ chosen ตราบใดที่ rejected ลดลงเร็วกว่า |
| DAA | "direct alignment algorithm" | วิธี preference-loss ใดก็ตามที่ข้าม RM แบบ explicit |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [Rafailov et al. — Direct Preference Optimization (NeurIPS 2023, arXiv:2305.18290)](https://arxiv.org/abs/2305.18290)
- [Azar et al. — A General Theoretical Paradigm to Understand Learning from Human Preferences (AISTATS 2024, arXiv:2310.12036)](https://arxiv.org/abs/2310.12036) — IPO
- [Ethayarajh et al. — KTO: Model Alignment as Prospect Theoretic Optimization (arXiv:2402.01306)](https://arxiv.org/abs/2402.01306)
- [Meng, Xia, Chen — SimPO (NeurIPS 2024, arXiv:2405.14734)](https://arxiv.org/abs/2405.14734)
- [Hong, Lee, Thorne — ORPO (EMNLP 2024, arXiv:2403.07691)](https://arxiv.org/abs/2403.07691)
- [BPO — Behavior Preservation Optimization (ICLR 2026 OpenReview b97EwMUWu7)](https://openreview.net/forum?id=b97EwMUWu7)
- [Rafailov et al. — Scaling Laws for RM Overoptimization in DAAs (NeurIPS 2024, arXiv:2406.02900)](https://arxiv.org/abs/2406.02900)
