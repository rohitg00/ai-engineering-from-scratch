# บทเรียนแคปสโตนที่ 40: Direct Preference Optimization ตั้งแต่ศูนย์ (Capstone Lesson 40: Direct Preference Optimization from Scratch)

> Reward model และ PPO คือสแต็ก RLHF แบบคลาสสิก DPO ยุบสแต็กนี้ให้เหลือ supervised loss เพียงตัวเดียวที่ fit policy ลงกับคู่ preference โดยตรง บทเรียนนี้หา DPO loss จากเอกลักษณ์ของผลต่าง reward แล้วสร้าง reference model และ policy model ที่ใช้งานได้จริง คำนวณ log-probability ระดับ token ราย token และเทรน transformer ขนาดเล็กบน fixture ของ preference ที่เป็น completion แบบ chosen และ rejected การทดสอบจะล็อกคณิตศาสตร์ของ loss และทิศทางของ gradient เพื่อให้คุณรู้ว่าการ implement ตรงกับ paper

**Type:** Build
**Languages:** Python (torch, numpy)
**Prerequisites:** Phase 19 lessons 30-37 (NLP LLM track: tokenizer, embedding table, attention block, transformer body, pre-training loop, checkpointing, generation, perplexity)
**Time:** ~90 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- หา DPO loss ในรูป sigmoid ของผลต่าง log-ratio ที่ถูก scale แล้ว และเชื่อมโยงกับ implicit reward
- สร้างคู่ reference model + policy model โดย reference ถูก freeze ส่วน policy เทรนได้
- คำนวณ log-probability ระดับ sequence ภายใต้โมเดลทั้งสอง โดย mask token ของ prompt
- เทรน policy บนสาม tuple ของ `(prompt, chosen, rejected)` และดูว่า log-prob ของ chosen เพิ่มขึ้นเทียบกับ rejected อย่างไร
- ล็อกพฤติกรรมด้วยการทดสอบเรื่องคณิตศาสตร์ของ loss, ทิศทางของ gradient และ reference invariance

## ปัญหา (The Problem)

คุณมี SFT model โมเดลนี้ทำตามคำสั่งได้ แต่ output ไม่สม่ำเสมอ บาง completion ชัดเจน บางอันยืดยาวหรือผิด คุณยังมี dataset ขนาดเล็กของคู่ preference: สำหรับ prompt เดียวกัน มนุษย์เลือก completion หนึ่งเป็น chosen และอีกอันเป็น rejected

คำตอบแบบคลาสสิกของ RLHF คือ pipeline สองขั้น เทรน reward model จาก preference แล้ว optimise policy กับ reward ด้วย PPO วิธีนี้ใช้ได้แต่แพง: ต้องมีสองโมเดลในหน่วยความจำระหว่าง PPO, ต้องควบคุม KL เพื่อให้ policy อยู่ใกล้ reference และเกิด reward hacking เมื่อ reward model เปราะบาง

DPO แทนที่ทั้งสองขั้นด้วย supervised loss เพียงตัวเดียว reward model ไม่ได้มีอยู่ชัดเจน policy ถูกเทรนโดยตรงบนคู่ preference พร้อมบทลงโทษ KL แบบชัดเจนที่ดึงกลับไปหา SFT reference คำตอบที่เหมาะที่สุดเหมือนกันภายใต้โมเดล preference แบบ Bradley-Terry และโค้ดน้อยกว่ามาก

## แนวคิด (The Concept)

เริ่มจากโมเดล Bradley-Terry เมื่อกำหนด prompt `x` และสอง completion `y_w` (chosen) และ `y_l` (rejected) ความน่าจะเป็นที่มนุษย์จะชอบ `y_w` คือ

```math
P(y_w > y_l \mid x) = \sigma\big( r(x, y_w) - r(x, y_l) \big)
```

โดยที่ `r` คือ latent reward function บางตัว RLHF จะ fit `r` จาก preference ก่อน แล้วเทรน policy `pi` ให้ maximise `r` พร้อม KL anchor:

```math
\max_{\pi} \; \mathbb{E}_{x, y \sim \pi} \big[ r(x, y) \big] - \beta \, \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

การหา DPO สังเกตว่า policy ที่ดีที่สุด `pi*` ภายใต้ objective นี้มีรูปแบบปิดในรูปของ `r`:

```math
\pi^*(y \mid x) = \frac{1}{Z(x)} \, \pi_{\text{ref}}(y \mid x) \exp\!\left( \frac{r(x, y)}{\beta} \right)
```

จัดรูปใหม่เพื่อหา `r`:

```math
r(x, y) = \beta \big( \log \pi^*(y \mid x) - \log \pi_{\text{ref}}(y \mid x) \big) + \beta \log Z(x)
```

เทอม `log Z(x)` เหมือนกันทั้ง `y_w` และ `y_l` (มันขึ้นกับ `x` ไม่ใช่ `y`) ดังนั้นมันหักล้างกันเมื่อคำนวณผลต่างของ preference:

```math
\begin{aligned}
r(x, y_w) - r(x, y_l) = \beta \big( &\log \pi_\theta(y_w \mid x) - \log \pi_{\text{ref}}(y_w \mid x) \\
&- \log \pi_\theta(y_l \mid x) + \log \pi_{\text{ref}}(y_l \mid x) \big)
\end{aligned}
```

แทนค่าลงใน sigmoid ของ Bradley-Terry และหา negative log likelihood บนคู่ preference:

```math
\begin{aligned}
L_{\text{DPO}}(\theta) = -\mathbb{E}_{(x, y_w, y_l)} \Big[
  \log \sigma\big( \beta \big( &\log \pi_\theta(y_w \mid x) - \log \pi_{\text{ref}}(y_w \mid x) \\
  &- \log \pi_\theta(y_l \mid x) + \log \pi_{\text{ref}}(y_l \mid x) \big) \big)
\Big]
\end{aligned}
```

นี่คือ loss มันคือ sigmoid บนสเกลาร์หนึ่งค่าต่อหนึ่งตัวอย่าง คำนวณจาก log-probability สี่ค่า ไม่มี reward model แยก ไม่มี PPO ไม่มีเทอม KL ใน loss เพราะข้อจำกัด KL ถูกฝังไว้แล้วในการหาแบบปิดรูป

```mermaid
flowchart LR
  Triple[(x, y_w, y_l)] --> Pol[policy<br/>pi_theta]
  Triple --> Ref[reference<br/>pi_ref, frozen]
  Pol --> LWP[log pi_theta y_w]
  Pol --> LLP[log pi_theta y_l]
  Ref --> LWR[log pi_ref y_w]
  Ref --> LLR[log pi_ref y_l]
  LWP --> Diff[beta * log-ratio diff]
  LLP --> Diff
  LWR --> Diff
  LLR --> Diff
  Diff --> Sig[sigmoid]
  Sig --> NLL[- log sigmoid]
```

## เครื่องหมายของ Gradient (The Sign of the Gradient)

การตรวจสอบความสมเหตุสมผลที่มีประโยชน์ก่อนการเทรนใดๆ ให้หา gradient เทียบกับ `log pi_theta(y_w | x)`:

```math
\frac{\partial L_{\text{DPO}}}{\partial \log \pi_\theta(y_w \mid x)} = -\beta \big(1 - \sigma(z)\big)
```

โดยที่ `z` คืออาร์กิวเมนต์ของ sigmoid ค่านี้เป็นลบสำหรับทุก `z` ซึ่งหมายความว่า การเพิ่ม log-probability ของ completion ที่ chosen ภายใต้ policy จะลด loss ในทางสมมาตร gradient เทียบกับ `log pi_theta(y_l | x)` เป็นบวก: การเพิ่ม log-probability ของ rejected จะเพิ่ม loss การเทรนจึงดัน chosen ขึ้นและดัน rejected ลง reference ถูก freeze มันไม่ขยับ

## ข้อมูล (The Data)

มีสิบสอง preference triple มาพร้อมกับบทเรียนนี้ แต่ละอันคือ `(prompt, chosen, rejected)` completion ที่ chosen สั้นและแม่นยำ ส่วน rejected ยืดยาว ออกนอกเรื่อง หรือผิด คู่เหล่านี้ครอบคลุมตระกูลงานเดียวกับบทเรียนที่ 39 (เมืองหลวง เลขคณิต รายการ) เพื่อให้ policy ที่เริ่มจาก SFT base มีจุดเริ่มต้นที่สมเหตุสมผล

fixture นี้เล็กโดยตั้งใจ DPO ทำงานกับหลักหมื่นคู่ในงานจริง แต่ที่นี่ประเด็นคือคณิตศาสตร์ของ loss และ loop ทำงานได้ตั้งแต่ต้นจนจบบน dataset เล็กๆ และช่องว่าง log-prob ระหว่าง chosen กับ rejected เพิ่มขึ้นให้เห็นชัด

## ความคงที่ของการอ้างอิง (Reference Invariance)

การ implement DPO ต้องจัดการ reference model อย่างระมัดระวัง reference คือ SFT model ที่ถูก freeze ไว้ที่เดิม มีสามคุณสมบัติที่ต้องเป็นจริง:

- พารามิเตอร์ของ reference ไม่ได้รับ gradient เลย
- log-probability ของ reference ไม่เปลี่ยนระหว่าง epoch
- policy เริ่มจากน้ำหนักชุดเดียวกับ reference (คำตอบที่เหมาะที่สุด `theta` คือ reference บวกกับการอัปเดตที่เรียนรู้มา การกำหนดให้ policy เริ่มเป็นสำเนาของ reference คือจุดเริ่มต้นที่นิยามไว้ชัดเจน)

การ implement บังคับใช้คุณสมบัติเหล่านี้โดย:

- ห่อ reference ด้วย `torch.no_grad()` ระหว่าง forward pass
- ตั้งค่า `requires_grad=False` ให้ทุกพารามิเตอร์ของ reference
- สร้าง policy ผ่าน `policy.load_state_dict(reference.state_dict())` หลังจากสร้าง reference แล้ว

```figure
cap-dpo-preference
```

## สถาปัตยกรรม (Architecture)

```mermaid
flowchart TD
  P[(preference triples)] --> Tok[InstructionTokenizer]
  Tok --> DS[PreferenceDataset]
  DS --> DL[DataLoader<br/>per-row decode]
  DL --> Pol[Policy TinyGPT]
  DL --> Ref[Reference TinyGPT<br/>frozen]
  Pol --> LP[log pi for chosen and rejected]
  Ref --> LR[log pi_ref for chosen and rejected]
  LP --> Loss[DPO loss<br/>sigmoid * log-ratio diff]
  LR --> Loss
  Loss --> Bwd[backward]
  Bwd --> Opt[Adam optimiser]
```

โมเดลคือ TinyGPT ตัวเดียวกับที่ใช้ในบทเรียนที่ 39 (decoder-only, causal, byte tokeniser) reference และ policy ใช้สถาปัตยกรรมเดียวกัน น้ำหนักของ policy จะเคลื่อนห่างจาก reference ระหว่างการเทรน ขณะที่ reference ยังคงอยู่กับที่

## สิ่งที่คุณจะสร้าง (What you will build)

การ implement คือ `main.py` ไฟล์เดียวบวกการทดสอบ

1. `InstructionTokenizer`: byte tokeniser พร้อม special token `INST` และ `RESP` รูปแบบเดียวกับบทเรียนที่ 39
2. `TinyGPT`: decoder-only transformer รูปแบบเดียวกับบทเรียนที่ 39 เพื่อให้บทเรียนนี้ครบในตัวเองแม้คุณข้ามบทที่ 39 ไป
3. `make_preferences`: คืนค่าสิบสอง `(prompt, chosen, rejected)` triple
4. `sequence_log_prob`: รับโมเดล prompt prefix และ completion แล้วคืนผลรวมของ log-probability ของ token ถัดไปบน completion (ไม่รวมส่วนของตำแหน่ง prompt)
5. `dpo_loss`: รับ log-probability ทั้งสี่ค่าและ `beta` แล้วคืน loss tensor ระดับตัวอย่าง และค่าผลต่าง implicit reward สำหรับ logging
6. `train_dpo`: loop ระดับ epoch ที่คำนวณ log-prob ของ chosen และ rejected ภายใต้ policy และ reference ใช้ loss แล้วก้าวหนึ่ง step ของ Adam
7. `evaluate_margins`: คืนค่าเฉลี่ยของ margin ของ log-probability ระหว่าง chosen กับ rejected ภายใต้ policy ณ จุดใดก็ได้
8. `run_demo`: สร้าง reference และ policy จาก pretrain แบบ warm-up ขนาดเล็ก คัดลอกน้ำหนัก เทรนเป็นเวลาสามสิบ step พิมพ์ loss และ margin ของแต่ละ step แล้วจบด้วยค่า exit code ศูนย์เมื่อสำเร็จ

## ทำไม DPO ถึงใช้ได้ (Why DPO works)

DPO เทียบเท่าทางคณิตศาสตร์กับ RLHF ภายใต้โมเดล preference แบบ Bradley-Terry โดยต่างกันที่การ parameterise ของ reward implicit reward `r(x, y) = beta * (log pi(y|x) - log pi_ref(y|x))` สามารถระบุได้จาก preference จนถึงฟังก์ชันของ `x` ซึ่งหักล้างกันในผลต่าง policy แบบปิดรูปทำให้ข้าม reward model แยกได้ ข้อจำกัด KL ถูกบังคับใช้เชิงโครงสร้าง: การที่ `pi` เบี่ยงออกจาก `pi_ref` ทำให้ log-ratio ใหญ่ขึ้น และ sigmoid จะอิ่มตัว ซึ่งลด gradient เมื่อ policy ขยับไกลเกินไป reference คือตาข่ายความปลอดภัยของคุณ

## เป้าหมายเสริม (Stretch goals)

- เพิ่ม length normalisation ให้ผลรวมของ log-probability: หารด้วยความยาวของ completion การเอนเอียงตามความยาวเป็น failure mode ที่รู้จักของ DPO ซึ่งโมเดลจะเลือก completion ที่สั้นกว่าอย่างมีลำดับ เพราะค่า log-probability ของมันมีขนาดสัมบูรณ์ที่ใหญ่กว่า
- เพิ่ม IPO variant ของ loss: แทน sigmoid + log ด้วย `(z - 1)^2` เปรียบเทียบการลู่เข้าบน fixture
- เพิ่มพารามิเตอร์ label smoothing ที่ประมาณค่าแทรกระหว่าง label chosen-rejected แบบ hard กับค่า 0.5 แบบสม่ำเสมอ
- แทน reference ด้วยโมเดลที่เล็กกว่าและถูกกว่า (แนวทาง knowledge distillation)

การ implement ให้ loss, reference invariance และ training loop คณิตศาสตร์คือบทเรียนนี้ โค้ดทำให้คณิตศาสตร์เป็นรูปธรรม
