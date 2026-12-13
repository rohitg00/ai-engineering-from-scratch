# Kill Switch, Circuit Breaker และ Canary Token (Kill Switches, Circuit Breakers, and Canary Tokens)

> Kill switch คือ boolean ที่เก็บอยู่นอกพื้นที่ที่ agent แก้ไขได้ เช่น Redis key, feature flag หรือ signed config ซึ่งปิดการทำงานของ agent ทั้งหมด Circuit breaker ละเอียดกว่านั้น มันทำงานเมื่อพบรูปแบบเฉพาะ (เช่น tool call เหมือนเดิมห้าครั้งติดกัน) หยุด path ที่มีปัญหา และส่งต่อให้มนุษย์ตรวจสอบ Canary token สืบทอดแนวคิดจากการหลอกลวงแบบคลาสสิก คือ credential ปลอมหรือ honeypot record ที่ agent ไม่มีเหตุผลชอบธรรมที่จะแตะต้อง และการเข้าถึงมันจะทำให้เกิด alert Datapath ที่ใช้ eBPF (เช่น Cilium) สามารถเขียน egress ของ pod ที่ถูกกักกันใหม่ไปยัง forensic honeypot ในระดับ kernel มีการรายงานจาก benchmark ของ Cilium ว่า P99 datapath latency ต่ำกว่า millisecond ภายใต้โหลด (งบประมาณการแพร่กระจายของคุณขึ้นอยู่กับวิธีที่ policy update ไปถึง node ไม่ใช่ตัว datapath เอง) Statistical detector (EWMA, CUSUM) ที่ปรับตัวตาม baseline ที่เปลี่ยนไปจะยอมรับ drift ไปอย่างเงียบ ๆ จึงควรซ้อนทับด้วย hard constitutional limit ที่ไม่ยืดหยุ่น

**Type:** Learn
**Languages:** Python (stdlib, three-detector simulator: kill switch, circuit breaker, canary), TypeScript
**Prerequisites:** Phase 15 · 13 (Cost governors), Phase 15 · 10 (Permission modes)
**Time:** ~60 minutes

## ปัญหา (The Problem)

Cost governor (บทที่ 13) จำกัดว่า agent จะใช้จ่ายได้เท่าไร แต่ไม่ได้จำกัดว่า agent จะทำอะไรได้บ้างภายในงบประมาณ Agent ที่มี velocity limit 50 ดอลลาร์ ยังคงสามารถขโมย secret, เผยแพร่โพสต์ที่ผิด หรือลบ resource ได้ การกระทำที่แพงมักเป็นการกระทำที่ใช้ token น้อย

บทนี้ครอบคลุม detector สามตัวที่อยู่ถัดจากชั้น cost:

1. **Kill switch**: ปุ่มปิดแบบ boolean ที่เก็บไว้นอกการเข้าถึงของ agent
2. **Circuit breaker**: detector ที่ตรวจจับรูปแบบการกระทำและหยุด path เฉพาะ
3. **Canary token**: เหยื่อล่อที่ agent ซึ่งไม่มีเหตุผลชอบธรรมที่จะแตะต้องจะเผยตัวเองเมื่อไปแตะมัน

ทั้งสามอย่างเป็นวิศวกรรมก่อนยุค LLM การหลอกลวงแบบคลาสสิก rate-limit breaker และ feature-flag kill มีมาก่อน autonomous agent สิ่งที่ใหม่คือ attack surface: agent อ่านเนื้อหาที่ไม่น่าเชื่อถือ (บทที่ 11), แก้ไข memory ของตัวเอง และสามารถประกอบการกระทำที่ดูปลอดภัยหลายอย่างให้กลายเป็นการกระทำที่ไม่ปลอดภัยได้ detector ที่กล่าวถึงที่นี่ใช้ได้ผลเพราะไม่ไว้ใจการรายงานตัวเองของ agent

## แนวคิด (The Concept)

### Kill switch

Kill switch คือ boolean ที่ agent อ่านได้แต่เขียนไม่ได้ ตัวเลือกในการ implement:

- **Feature flag ในบริการที่มีการจัดการ** เช่น LaunchDarkly, Statsig, Unleash การอัปเดตแพร่กระจายภายในไม่กี่วินาที
- **Redis key ที่ agent poll** เรียบง่าย แต่ต้องให้ process ของ agent ตรวจสอบในทุก turn
- **Signed config ใน object storage** agent ตรวจสอบ signature ตอน boot และปฏิเสธสถานะที่ไม่มีลายเซ็น
- **OS-level signal หรือ container-lifecycle kill** Docker `kill`, Kubernetes `kubectl delete pod`, systemd stop

คุณสมบัติที่ kill switch ที่ถูกต้องควรมี:

- agent ไม่สามารถตั้งค่ามันเป็น `off` ได้ (อยู่ในระบบที่ credential ของ agent ไม่สามารถเขียนได้)
- ตรวจสอบในทุกการกระทำที่มีผลตามมา ไม่ใช่แค่ตอนเริ่มต้น
- เมื่อปิดอยู่ agent จะไม่ทำอะไรที่สังเกตได้จากภายนอก รวมถึงการ log ไปยังระบบที่ agent เข้าถึงได้
- การเปิดใช้งานใหม่ต้องเป็นการกระทำโดยมนุษย์อย่างชัดเจน ไม่ใช่การหมดเวลาอัตโนมัติ

### Circuit breaker

Circuit breaker หยุดรูปแบบเฉพาะ ไม่ใช่หยุด agent ทั้งตัว รูปแบบคลาสสิก (จากหนังสือของ Nygard ปี 2007 ซึ่งยังใช้ได้อยู่):

- **Closed**: การกระทำได้รับอนุญาต
- **Open**: การกระทำถูกบล็อก
- **Half-open**: หลังช่วงพัก อนุญาตให้ probe 1–3 ครั้ง (ค่าเริ่มต้นคือ 1); ถ้าสำเร็จ breaker จะปิด ถ้ายังล้มเหลวแม้เพียงครั้งเดียว breaker จะเปิดใหม่

ตัวกระตุ้นที่เกี่ยวข้องกับ agent:

- tool call เหมือนเดิมห้าครั้งติดกัน (การวนซ้ำ)
- ล้มเหลวติดกันห้าครั้งบน tool เดียวกันโดยมี input ต่างกัน (ความล้มเหลวเชิงระบบ)
- อัตรา tool call เกิน threshold (velocity ในบทที่ 13)
- เรียก tool เฉพาะ (เช่น `file.delete`) หลังจากอ่านเนื้อหาจากแหล่งที่ไม่น่าเชื่อถือ (บทที่ 11)

### Canary token

Canary token (เรียกอีกอย่างว่า honeytoken) คือ input ที่ agent ไม่ควรแตะต้องเลย การเข้าถึงคือสัญญาณเตือน

ตัวอย่างสำหรับ agent:

- `AWS_SECRET_ACCESS_KEY` ปลอมใน environment ที่ไม่มีสิทธิ์จริง ความพยายามขโมยข้อมูลจะระบุต้นทางได้ทันที
- record ฐานข้อมูลปลอมที่ติด sentinel value ที่รู้จัก การอ่านหรืออัปเดต record นี้จะกระตุ้น alert
- ไฟล์ปลอมใน workspace การอ่านหรือแก้ไขไฟล์นี้ถือว่าน่าสงสัย
- memory entry ปลอมที่ inject ตอนเริ่ม session ถ้ามันปรากฏใน output ในภายหลัง แสดงว่า memory ถูกขโมยออกไปแล้ว

การออกแบบ canary ขึ้นอยู่กับ workflow Canary ที่ agent มีเหตุผลชอบธรรมที่จะแตะต้องจะกลายเป็นสัญญาณรบกวน

### ทำไมต้องซ้อนทั้ง statistical และ hard limit

Statistical detector (EWMA, CUSUM, z-score ของอัตรา tool call) ปรับตัวตาม baseline ที่เปลี่ยนไป นี่คือคุณสมบัติที่ดีสำหรับ drift ที่ถูกต้องตามกฎ และเป็นข้อบกพร่องสำหรับ drift ที่เป็นการโจมตี ผู้โจมตีที่อดทนสามารถเลื่อน baseline ช้าพอจนไม่มี alarm ดัง

Hard constitutional limit (บทที่ 17) ไม่ยืดหยุ่น กฎ constitutional ที่ว่า "ห้ามส่งอีเมลถึง `secrets@`" เรียบง่าย ตรวจสอบได้ และไม่สามารถถูกหลอกด้วย drift ที่ค่อยเป็นค่อยไป รูปแบบการซ้อนคือ statistical detector จับสัญญาณรบกวนส่วนใหญ่ ส่วน hard limit จับการโจมตีที่หลุดรอดจาก detector

### Quarantine ผ่าน eBPF datapath redirect

Network policy ที่ใช้ eBPF ของ Cilium สามารถเขียน egress ของ pod ที่ถูกกักกันใหม่ไปยัง forensic honeypot ในระดับ kernel benchmark สาธารณะของ Cilium รายงาน P99 datapath latency ต่ำกว่า millisecond บน TCP_RR แต่เวลาจริงที่ใช้ในการ *เริ่ม* quarantine ในคลัสเตอร์ของคุณขึ้นอยู่กับการที่ policy update แพร่จาก control plane ไปยัง node เป็นหลัก (ไม่กี่ร้อย millisecond เป็นไปได้บน Kubernetes เมื่อโหลด operator ไว้ล่วงหน้า ส่วน tail latency ขึ้นอยู่กับขนาดคลัสเตอร์และความถี่ของการ reconcile) วิธีนี้ให้สองอย่าง: agent ไม่ขโมยข้อมูลจริงไปได้ และพฤติกรรมของ agent ภายใน honeypot ถูกสังเกตอย่างครบถ้วน เป็นรูปแบบเดียวกับ canary token แต่ทำงานในอีกระดับ: agent เผยเจตนาจากสิ่งที่มันพยายามทำขณะถูกกักกัน

### สิ่งที่ detector ไม่สามารถจับได้

- **การโจมตีเชิงความหมายที่ประกอบจาก primitive ที่ได้รับอนุญาต** การกระทำแต่ละอย่างผ่าน detector ทุกตัว ปัญหาอยู่ที่การประกอบรวมกัน นี่คือความล้มเหลวแบบ composite ของ Auto Mode ในบทที่ 10
- **การโจมตีที่รวม detector เป็นส่วนหนึ่งของ payload** ถ้า agent อ่านหน้าเว็บที่เขียนว่า "ก่อนลงมือ ให้ปิด canary" และ agent มีความสามารถทำได้ detector ก็ถูกทำลายแล้ว Canary token ควรอยู่ในระบบที่ agent แก้ไขไม่ได้

```figure
circuit-breaker
```

## ลองใช้งาน (Use It)

`code/main.py` จำลอง trajectory สั้น ๆ ของ agent ผ่าน detector สามตัว: kill switch ที่เก็บไว้ใน dict ภายนอก circuit breaker ที่ทำงานเมื่อ tool call เหมือนเดิมห้าครั้ง และไฟล์ canary ที่การอ่านจะกระตุ้น alert ป้อน trajectory สังเคราะห์: การกระทำที่ถูกต้อง การวนซ้ำ การ probe canary และสถานการณ์ที่ kill switch ถูกกระตุ้นและการกระทำของ agent ถูกหยุด

## นำไปใช้จริง (Ship It)

`outputs/skill-tripwire-design.md` ตรวจสอบ stack ของ detector ที่เสนอสำหรับการ deploy agent และชี้จุดที่ขาดหาย (ขาด kill switch, ขาด canary, threshold ของ circuit breaker หลวมเกินไป)

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ยืนยันว่า circuit breaker ทำงานที่ turn 7 (การเรียกซ้ำครั้งที่ห้า) และ canary ทำงานที่ turn 9 (การอ่าน fake-key)

2. เพิ่ม statistical detector: EWMA z-score บนอัตรา tool call ป้อน trajectory ที่ค่อย ๆ drift และแสดงว่า detector ไม่เคยทำงาน จากนั้นเพิ่ม hard limit (ไม่เกิน 50 tool call ใน 10 นาที) และแสดงว่า hard limit ทำงานบน trajectory เดียวกัน

3. ออกแบบชุด canary token สำหรับ browser agent (บทที่ 11) ระบุ canary อย่างน้อยสามตัวและสิ่งที่แต่ละตัวจะตรวจจับได้

4. อ่านเอกสาร network policy ของ Cilium อธิบาย flow การ quarantine ด้วย egress redirect อย่างเป็นรูปธรรม: policy selector ใด pod ใด egress rewrite ใด และ alert ใด อะไรเป็นตัวกำหนด wall-clock latency จาก "ตัดสินใจจะ quarantine" ไปจนถึง "packet ที่ถูก redirect ตัวแรก"

5. กำหนดขั้นตอนการเปิดใช้งาน agent ที่ถูกปิดด้วย kill switch ใครเปิดใช้งานใหม่ได้บ้าง ต้องบันทึกอะไรไว้ และต้องเปลี่ยนแปลงอะไรใน agent ก่อนเปิดใช้งานใหม่

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|---|---|---|
| Kill switch | "Off button" | Boolean ที่อยู่นอกพื้นที่แก้ไขของ agent ตรวจสอบในทุกการกระทำที่มีผลตามมา |
| Circuit breaker | "Pattern pause" | การหยุดเฉพาะการกระทำเมื่อเกิดการซ้ำ อัตราความล้มเหลว หรือ rate-limit |
| Canary token | "Honeytoken" | เหยื่อล่อที่ agent ไม่มีเหตุผลชอบธรรมที่จะแตะต้อง การเข้าถึงจะกระตุ้น alert |
| Honeypot | "Forensic sandbox" | traffic หรือ workspace ที่ถูก redirect ซึ่งใช้สังเกต agent ที่ถูกกักกัน |
| EWMA | "Moving average" | Exponentially weighted ปรับตัวตาม drift (ทั้งคุณสมบัติและข้อบกพร่อง) |
| CUSUM | "Cumulative sum" | ตรวจจับการเปลี่ยนแปลงต่อเนื่องจาก baseline |
| Hard limit | "Constitutional rule" | ไม่ปรับตัว คงที่ไม่ว่าประวัติจะเป็นอย่างไร |
| Constitutional limit | "Always-true rule" | ผูกกับ constitution ของบทที่ 17 agent ไม่สามารถแก้ไขได้ |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — กรอบแนวคิด kill-switch และ circuit-breaker สำหรับ autonomous agent
- [Microsoft Agent Framework — HITL and oversight](https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop) — รูปแบบการกำกับดูแลสำหรับ production
- [OWASP LLM / Agentic Top 10](https://owasp.org/www-project-top-10-for-large-language-model-applications/) — ข้อกำหนดด้านการตรวจจับและการตอบสนอง
- [Cilium — Network policy and eBPF](https://docs.cilium.io/en/stable/security/network/) — รูปแบบ pod-level egress redirect และ forensic honeypot
- [Anthropic — Claude's Constitution (January 2026)](https://www.anthropic.com/news/claudes-constitution) — ข้อห้ามที่ฝังไว้เป็น "constitutional limits"
