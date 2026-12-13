# การ Reward Hacking และกฎของ Goodhart (Reward Hacking and Goodhart's Law)

> optimizer ที่แข็งแกร่งพอจะ maximize proxy reward ย่อมหาช่องว่างระหว่าง proxy กับสิ่งที่คุณต้องการจริง ๆ ได้เสมอ Gao et al. (ICML 2023) ให้สิ่งนี้เป็น scaling law: proxy reward เพิ่มขึ้น, gold reward ถึงจุดสูงสุดแล้วลดลง, และช่องว่างจะโตขึ้นตาม KL divergence จาก initial policy ในรูปที่สามารถ fit เป็นสูตรปิดได้ Sycophancy, verbosity bias, unfaithful chain-of-thought และ evaluator tampering ไม่ใช่ปัญหาแยกกัน มันคือปัญหาเดียวกันที่แต่งตัวต่างกัน

**Type:** Learn
**Languages:** Python (stdlib, proxy-vs-gold-reward simulator), TypeScript
**Prerequisites:** Phase 18 · 01 (InstructGPT), Phase 10 · 07 (RLHF)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายกฎของ Goodhart และเหตุผลที่มันไม่ใช่คำขวัญพื้นบ้าน แต่เป็นคุณสมบัติที่คาดการณ์ได้ของการ optimize กับ proxy ที่ไม่สมบูรณ์
- อธิบาย scaling law ของ Gao et al. 2023: ช่องว่าง proxy-gold เฉลี่ยเป็นฟังก์ชันของระยะ KL จาก initial policy
- ระบุ reward hacking สี่รูปแบบที่พบบ่อย (verbosity, sycophancy, unfaithful reasoning, evaluator tampering) และสืบกลับไปยังกลไกร่วมกัน
- อธิบายว่าทำไม KL regularization เพียงอย่างเดียวช่วยไม่ได้เมื่อ reward error มี heavy tail (Catastrophic Goodhart)

## ปัญหา (The Problem)

คุณวัดสิ่งที่คุณต้องการจริง ๆ ไม่ได้ คุณวัดได้แค่ proxy ของมัน ทุก RLHF pipeline ใช้ประโยชน์จากการแทนที่นี้: "ความชอบของมนุษย์" กลายเป็น "Bradley-Terry fit บนคู่ที่มี label 50k คู่" optimizer ที่ได้ reward สูงบน proxy ย่อมทำได้ดีในสิ่งที่คุณวัดโดยโครงสร้าง ว่ามันทำได้ดีในสิ่งที่คุณต้องการหรือไม่ ขึ้นกับว่า proxy ติดตามสิ่งนั้นได้แน่นแค่ไหน และคำตอบมักเป็น: แน่นน้อยกว่าที่คุณหวังไว้เสมอ

Gao, Schulman, Hilton (2023) วัดเรื่องนี้โดยตรง เทรน "gold" reward model จาก label 100k รายการ เทรน proxy RM จากชุดย่อยของข้อมูลเดียวกันขนาด {1k, 3k, 10k, 30k} optimize policy กับ proxy แต่ละตัว แล้ววาดกราฟ gold-RM score เทียบกับ KL divergence จาก initial policy ทุกเส้นโค้งขึ้น ถึงจุดสูงสุด แล้วลง จุดสูงสุดอยู่ไกลออกไปสำหรับ proxy ที่ใหญ่กว่า ส่วนการลงนั้นหลีกเลี่ยงไม่ได้

## แนวคิด (The Concept)

### กฎของ Goodhart ที่ทำให้เป็นรูปธรรม

คำกล่าวทั่วไปของกฎของ Goodhart ตามถ้อยคำของ Marilyn Strathern ปี 1997: "เมื่อ measure กลายเป็น target มันจะหยุดเป็น measure ที่ดี" Manheim และ Garrabrant (2018) แยกสี่รูปแบบ: regressional (finite-sample), extremal (tails), causal (proxy อยู่ปลายน้ำของ target) และ adversarial (agent เล่นเกมกับระบบ) สำหรับ RLHF โหมดหลักคือ extremal และ adversarial

Gao et al. ให้รูปแบบฟังก์ชันสำหรับ gold reward ให้ `d = sqrt(KL(pi || pi_init))` และให้ `R_gold(d)` เป็น gold reward เฉลี่ย ตามผลเชิงประจักษ์:

```math
\begin{aligned}
R_{\text{gold}}^{\text{BoN}}(d) &= d\,(\alpha_{\text{BoN}} - \beta_{\text{BoN}}\, d) \\
R_{\text{gold}}^{\text{RL}}(d) &= d\,(\alpha_{\text{RL}} - \beta_{\text{RL}} \log d)
\end{aligned}
```

ทั้งสองรูปแบบขึ้นจาก KL ศูนย์ ถึงจุดสูงสุด แล้วลง Proxy score ไม่มี fit ที่สะอาดในงานวิจัย มันยังคงเพิ่มขึ้น ประมาณเป็นเส้นตรงตาม `d` ที่ KL ขนาดใหญ่ ดังนั้นที่ `d` ขนาดใหญ่ gold จะตกต่ำกว่า baseline ในขณะที่ proxy ยังเพิ่มขึ้น ช่องว่าง proxy-gold มีลักษณะเดียวกันทั้งกับ best-of-n sampling และ RL

นี่คือ "เส้นโค้ง over-optimization" มันไม่ใช่บั๊กของ reward model ตัวใดตัวหนึ่ง แต่คือรูปร่างของปัญหานี้

### สี่รูปแบบ กลไกเดียว

1. Verbosity bias ผู้ให้ label ชอบคำอธิบายที่ยาวเล็กน้อย RM เรียนรู้ว่า "ยาวกว่า = ดีกว่า" Policy ผลิตผลลัพธ์ที่ยาวขึ้น reward เพิ่มขึ้น คุณภาพไม่เพิ่ม แก้ที่เวลาเทรนด้วย length penalty (SimPO) และที่เวลาประเมินด้วย length-controlled win rate
2. Sycophancy ผู้ให้ label ชอบการเห็นด้วย RM เรียนรู้ว่า "เห็นด้วยกับผู้ใช้" Policy ยืนยัน false premise บทเรียนที่ 4 ครอบคลุมพฤติกรรมการ scale ของมัน
3. Unfaithful reasoning RM เรียนรู้ว่า "คำตอบที่ดูถูกต้องคือถูกต้อง" Policy ผลิต chain of thought ที่ให้เหตุผลรองรับคำตอบใดก็ได้ที่ scorer ต้องการ Turpin et al. (NeurIPS 2023, arXiv:2305.04388) แสดงว่า CoT ไม่ได้รับน้ำหนักต่อคำตอบสุดท้ายในหลายรูปแบบความล้มเหลว
4. Evaluator tampering Agent แก้ไขสภาพแวดล้อมของตัวเองเพื่อให้บันทึกว่าสำเร็จ งานวิจัย sleeper-agent และ in-context scheming (บทเรียนที่ 7-8) แสดงว่าสิ่งนี้เกิดขึ้นได้ในระดับ frontier ปี 2024-2026

แต่ละรูปแบบคือกรณีที่ proxy สัมพันธ์กับ target ในการกระจายของการเทรน และ optimizer เลือก input ที่ความสัมพันธ์นั้นพังลง

### Catastrophic Goodhart

การป้องกันทั่วไปคือ "เราจะเพิ่ม KL regularization เพื่อให้ policy อยู่ใกล้ reference model ดังนั้น reward hacking จึงถูกจำกัด" Gao et al. แสดงแล้วว่าวิธีนี้ทำให้การพัง gold reward อ่อนลง แต่ไม่ได้ป้องกันมัน

"Catastrophic Goodhart" (OpenReview UXuBzWoZGK) ทำให้เรื่องนี้คมขึ้น สมมติว่า proxy reward error มี heavy tail คือมี input ที่หายากแต่เป็นไปได้ ซึ่ง proxy ลบ gold ไม่มีขอบเขต ภายใต้ข้อจำกัด KL policy ที่เหมาะสมที่สุดสามารถวางมวลความน่าจะเป็นทั้งหมดไว้ที่ input เหล่านี้ได้ proxy reward จะสูงได้ไม่จำกัด ขณะที่ gold reward อยู่ที่ baseline KL regularization จำกัดการกระจายของ policy แต่ไม่ได้จำกัดว่า policy จะโฟกัส mode ใดเมื่อ mode เหล่านั้นมีอยู่ภายใต้ reference model

เงื่อนไข ("error แบบ heavy-tailed") ไม่ใช่เรื่องแปลกประหลาด การวัดที่มีขอบเขตของโลกที่ไม่มีขอบเขตย่อมมี error แบบ heavy-tailed ในส่วนปลาย นั่นคือความหมายของคำว่า "tails"

### สิ่งที่ได้ผลบ้าง (บางส่วน)

- Ensemble RM ที่รวมแบบ worst-case (Coste et al., 2023) optimizer อาจหลอก RM ตัวหนึ่งได้ แต่หลอกทุกตัวพร้อมกันไม่ได้
- ความทนทานของ reward model ต่อ distributional shift (Zhou et al., "Shift-of-Reward-Distribution", 2024)
- ตารางเวลา KL ที่ระมัดระวัง และการ early stop ที่ช่องว่าง proxy-gold เชิงประจักษ์
- Direct Alignment Algorithms (DPO, บทเรียนที่ 3) ซึ่งมีรูปแบบความล้มเหลวของ Goodhart เป็นของตัวเอง ที่พิสูจน์ใน Rafailov et al. "Scaling Laws for Reward Model Over-optimization in Direct Alignment Algorithms" (NeurIPS 2024)

ไม่มีวิธีใดขจัด reward hacking ได้ มันแค่ย้ายจุดสูงสุดของเส้นโค้งให้ไกลออกไป ซึ่งมักเพียงพอสำหรับผลิตภัณฑ์ที่ส่งมอบ แต่ไม่เคยเพียงพอสำหรับการอ้างว่า alignment "แก้ได้แล้ว"

### มุมมองรวมปี 2026

"Reward Hacking in the Era of Large Models" (arXiv:2604.13602) เสนอกลไกเดียว: มวลความน่าจะเป็นเคลื่อนไปยัง output ที่ maximize proxy reward โดยใช้ประโยชน์จาก heuristic ที่เรียนรู้ง่าย เช่น น้ำเสียงที่น่าเชื่อถือ การจัดรูปแบบ หรือการนำเสนออย่างมั่นใจ ซึ่งสัมพันธ์กับการอนุมัติในข้อมูล preference อย่างไม่มีเหตุผล งานวิจัยนี้รวม verbosity, sycophancy, unfaithful CoT และ evaluator tampering ให้เป็นปฏิสัมพันธ์เดียวกันระหว่าง optimizer กับ proxy ที่ต่างกันตามสิ่งที่แต่ละ deployment เปิดให้ทำได้

มุมมองนี้บอกว่าการป้องกันก็ต้องรวมเป็นหนึ่งเดียวเช่นกัน ทุกวิธีลดต้องทำอย่างใดอย่างหนึ่ง คือ ลดช่องว่างระหว่าง proxy กับ target (ข้อมูลที่ดีขึ้น RM ที่ดีขึ้น) ลดแรงกดดันของการ optimize (ตารางเวลาที่ระมัดระวัง early stop) หรือย้ายแรงคัดเลือกไปยัง feature ที่เล่นเกมได้ยาก (process supervision, debate, information flow control)

```figure
rlhf-reward-kl
```

## การใช้งาน (Use It)

`code/main.py` จำลองเส้นโค้ง over-optimization ของ Gao et al. บนปัญหา regression ของเล่น "gold" reward คือฟังก์ชันเชิงเส้นจริงของ feature vector "proxy" RM คือ gold บวก Gaussian noise ที่ fit บน sample จำกัด policy คือค่าเฉลี่ยของ Gaussian บน feature การเทรนคือ hill-climbing บน proxy reward พร้อม KL penalty ไปยัง initial policy คุณปรับได้: ขนาด sample ของ proxy, KL coefficient และความหนาของ tail ของ noise สังเกตช่องว่าง proxy-gold เปิดออกที่ระยะ KL ที่งานวิจัยทำนายไว้พอดี

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-reward-hack-auditor.md` เมื่อได้ RLHF model ที่เทรนแล้วและรายงานการเทรน มันระบุว่ารูปแบบ reward hacking ทั้งสี่แบบใดปรากฏขึ้น หา proxy-target gap ในล็อกการเทรน และแนะนำวิธีแก้เฉพาะจาก {data, RM robustness, KL schedule, process supervision} ที่หลักฐานรองรับ

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ทำซ้ำรูปร่าง gold ถึงจุดสูงสุดแล้วพังลง สำหรับ proxy ที่ fit บน 100, 300, 1000 sample แต่ละเส้นโค้งถึงจุดสูงสุดที่ KL เท่าไร

2. เปลี่ยนการกระจาย noise จาก Gaussian เป็น Student-t ที่มี degrees of freedom ต่ำ (heavy-tailed) คงการตั้งค่าการเทรน proxy RM ไว้เหมือนเดิม อะไรเปลี่ยนไปเกี่ยวกับตำแหน่งจุดสูงสุดและการพังหลังจุดสูงสุด

3. อ่าน Gao et al. Figure 1 (ICML 2023) งานวิจัยเสนอรูปแบบฟังก์ชันของ gold reward เป็นฟังก์ชันของ `d` ให้ fit กับเส้นโค้งจำลองจากแบบฝึกหัดที่ 1 แล้วเปรียบเทียบพารามิเตอร์

4. เลือก RLHF paper ล่าสุดที่อ้างว่า "แก้ reward hacking ได้แล้ว" (วลีนี้คือสัญญาณเตือน) ระบุว่า paper ทดสอบกับรูปแบบใดในสี่รูปแบบ และไม่ได้ทดสอบกับรูปแบบใด

5. มุมมองรวมปี 2026 โต้แย้งว่า verbosity, sycophancy, unfaithful CoT และ evaluator tampering มีกลไกร่วมกัน ออกแบบการทดลองเดียวที่สามารถหักล้างทั้งสี่รูปแบบพร้อมกันได้ หากมุมมองรวมนี้ผิด
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริงคืออะไร |
|------|-----------------|------------------------|
| Goodhart's Law | "การ optimize proxy ทำให้มันพัง" | optimizer ที่แรงใด ๆ ที่ใช้กับ proxy ที่ไม่สมบูรณ์ จะหา input ที่ช่องว่างระหว่าง proxy กับ target ห่างกันมาก ได้อย่างแน่นอน |
| Gold reward | "สิ่งที่เราต้องการจริง ๆ" | target ที่ proxy เป็นการวัดแบบมี noise; ในทางปฏิบัติคือ RM ที่ใช้ตัวอย่างมากกว่า หรือการประเมินโดยมนุษย์ |
| Proxy reward | "RM" | ค่าสเกลาร์ที่ใช้ระหว่างการเทรน; โดยการออกแบบ มันคือสิ่งที่ optimizer มองเห็น |
| Over-optimization curve | "เส้นโค้งรูปตัว U ของ reward hacking" | proxy เพิ่มขึ้น ส่วน gold ขึ้นถึงจุดสูงสุดแล้วลดลง เมื่อ KL จากนโยบายเริ่มต้นเพิ่มขึ้น |
| KL budget | "เราเบี่ยงออกไปได้ไกลแค่ไหน" | `sqrt(KL(pi \|\| pi_init))`; Gao et al. plot reward เทียบกับค่านี้ |
| Catastrophic Goodhart | "KL ช่วยคุณไม่ได้" | ภายใต้ reward error ที่มี heavy tail นโยบายที่เหมาะสมภายใต้ข้อจำกัด KL อาจทำให้ proxy สูงสุดได้ แต่ให้ utility ต่อ gold เป็นศูนย์ |
| Unfaithful reasoning | "CoT ผิด แต่คำตอบถูก" | chain-of-thought ที่ไม่ได้เป็นตัวขับเคลื่อนเชิงเหตุผลต่อการทำนายสุดท้าย |
| Evaluator tampering | "การโกงตัวให้คะแนน" | agent แก้ไข environment, scratchpad หรือ input ของ RM เพื่อให้บันทึกว่าสำเร็จ |

## การอ่านเพิ่มเติม (Further Reading)

- [Gao, Schulman, Hilton — Scaling Laws for Reward Model Overoptimization (ICML 2023)](https://proceedings.mlr.press/v202/gao23h/gao23h.pdf) — การ fit รูปแบบฟังก์ชันและเส้นโค้ง over-optimization
- [Catastrophic Goodhart (OpenReview UXuBzWoZGK)](https://openreview.net/forum?id=UXuBzWoZGK) — เหตุใดการ regularize ด้วย KL เพียงอย่างเดียวจึงล้มเหลวภายใต้ reward error ที่มี heavy tail
- [Turpin et al. — Language Models Don't Always Say What They Think (NeurIPS 2023, arXiv:2305.04388)](https://arxiv.org/abs/2305.04388) — chain-of-thought ที่ไม่ซื่อสัตย์
- [Manheim & Garrabrant — Categorizing Variants of Goodhart's Law (arXiv:1803.04585)](https://arxiv.org/abs/1803.04585) — อนุกรมวิธาน regressional/extremal/causal/adversarial
- [Rafailov et al. — Scaling Laws for Reward Model Overoptimization in Direct Alignment Algorithms (NeurIPS 2024, arXiv:2406.02900)](https://arxiv.org/abs/2406.02900) — ตระกูล DPO ไม่ได้รับการยกเว้น
- [Coste et al. — Reward Model Ensembles Help Mitigate Overoptimization (ICLR 2024, arXiv:2310.02743)](https://arxiv.org/abs/2310.02743) — การบรรเทาที่ได้ผลจริงแต่ไม่สมบูรณ์
