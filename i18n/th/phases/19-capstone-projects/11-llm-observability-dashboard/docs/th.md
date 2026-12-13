# Capstone 11 — แพลตฟอร์ม LLM Observability และแดชบอร์ด Eval (Capstone 11 — LLM Observability & Eval Dashboard)

> Langfuse เปลี่ยนเป็นแบบ open-core แล้ว Arize Phoenix เผยแพร่การแมป GenAI semconv ปี 2026 Helicone และ Braintrust ต่างเน้นการระบุต้นทุนรายผู้ใช้มากขึ้น OpenLLMetry ของ Traceloop กลายเป็นวิธี instrumentation ของ SDK ที่ใช้กันโดยพฤตินัย รูปแบบการใช้งานจริงในระบบ production คือ ClickHouse สำหรับ traces, Postgres สำหรับ metadata, Next.js สำหรับ UI และชุดงาน eval จำนวนมาก (DeepEval, RAGAS, LLM-judge) ที่รันบน traces ที่สุ่มตัวอย่างไว้ จงสร้างระบบ self-hosted ที่รับข้อมูลจาก SDK อย่างน้อยสี่ตระกูล และแสดงให้เห็นว่าสามารถจับ regression ที่ถูกฉีดเข้าไปได้ภายในเวลาไม่ถึงห้านาที

**Type:** Capstone
**Languages:** TypeScript (UI), Python / TypeScript (ingest + evals), SQL (ClickHouse)
**Prerequisites:** Phase 11 (LLM engineering), Phase 13 (tools), Phase 17 (infrastructure), Phase 18 (safety)
**เฟสที่ใช้:** P11 · P13 · P17 · P18
**Time:** 25 hours

## ปัญหา (Problem)

ทีม AI ทุกทีมที่รันทราฟิกจริงบน production ในปี 2026 ต้องมี observability plane ควบคู่ไปกับตัวโมเดล ไม่ว่าจะเป็นการระบุต้นทุน การตรวจจับ hallucination การติดตาม drift สัญญาณ jailbreak แดชบอร์ด SLO และการแจ้งเตือนการรั่วไหลของ PII โปรเจกต์ open-source อ้างอิงอย่าง Langfuse, Phoenix และ OpenLLMetry ลงตัวที่ OpenTelemetry GenAI semantic conventions เป็น schema สำหรับการรับข้อมูล ตอนนี้คุณสามารถ instrument OpenAI, Anthropic, Google, LangChain, LlamaIndex และ vLLM ด้วย SDK เพียงตัวเดียว และส่ง span ที่เข้ากันได้

คุณจะต้องสร้างแดชบอร์ดแบบ self-hosted ที่รับข้อมูลจาก SDK อย่างน้อยสี่ตระกูล รันชุด eval ขนาดเล็กบน traces ที่สุ่มตัวอย่างไว้ ตรวจจับ drift และส่งการแจ้งเตือน เกณฑ์การวัดคือ เมื่อมี regression ที่ฉีดเข้าไปโดยตั้งใจ (prompt ที่เริ่มสร้างข้อมูล PII) แดชบอร์ดต้องจับได้และส่งการแจ้งเตือนภายในเวลาไม่ถึงห้านาที

## แนวคิด (Concept)

การรับข้อมูลใช้ OTLP HTTP SDK สร้าง span ตาม GenAI semconv ได้แก่ `gen_ai.system`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.response.id`, `llm.prompts`, `llm.completions` โดย span จะถูกเก็บลง ClickHouse เพื่อการวิเคราะห์แบบ columnar ส่วน metadata (ผู้ใช้ เซสชัน แอป) จะเก็บลง Postgres

Eval รันเป็น batch job บน traces ที่สุ่มตัวอย่างไว้ DeepEval ให้คะแนนด้าน faithfulness, toxicity และ answer relevance RAGAS ให้คะแนน retrieval metrics เมื่อ trace มี retrieval context ส่วน LLM-judge แบบกำหนดเองทำการตรวจสอบเฉพาะโดเมน (การรั่วไหลของ PII, response ที่ออกนอกนโยบาย) ผลของการรัน eval จะเขียนกลับไปยัง ClickHouse ตัวเดิมในรูปของ eval span ที่เชื่อมกับ trace หลัก

การตรวจจับ drift ติดตามการกระจายของ embedding space ตามเวลา (PSI หรือ KL divergence บน prompt embeddings) รวมถึงแนวโน้มของคะแนน eval การแจ้งเตือนจะส่งเข้า Prometheus Alertmanager แล้วต่อไปยัง Slack / PagerDuty UI ใช้ Next.js 15 ร่วมกับ Recharts

## สถาปัตยกรรม (Architecture)

```
production apps:
  OpenAI SDK  +  Anthropic SDK  +  Google GenAI SDK
  LangChain + LlamaIndex + vLLM
       |
       v
  OpenTelemetry SDK with GenAI semconv
       |
       v  OTLP HTTP
  collector (ingest, sample, fan-out)
       |
       +-------------+-----------+
       v             v           v
   ClickHouse    Postgres    S3 archive
   (spans)       (metadata)  (raw events)
       |
       +---> eval jobs (DeepEval, RAGAS, LLM-judge)
       |     sampled or all-trace
       |     write eval spans back
       |
       +---> drift detector (PSI / KL on prompt embeddings)
       |
       +---> Prometheus metrics -> Alertmanager -> Slack / PagerDuty
       |
       v
   Next.js 15 dashboard (Recharts)
```

## Stack

- Ingest: OpenTelemetry SDKs + GenAI semantic conventions; การขนส่งแบบ OTLP HTTP
- Collector: OpenTelemetry Collector พร้อม tail-sampling processor (เพื่อควบคุมต้นทุน)
- Storage: ClickHouse สำหรับ spans, Postgres สำหรับ metadata, S3 สำหรับเก็บ raw event archive
- Evals: DeepEval, RAGAS 0.2, ชุด evaluator ของ Arize Phoenix, custom LLM-judge
- Drift: PSI / KL บน pooled prompt embeddings (sentence-transformers) ทุกสัปดาห์
- Alerting: Prometheus Alertmanager -> Slack / PagerDuty
- UI: Next.js 15 App Router + Recharts + server actions
- SDK ที่รองรับทันที: OpenAI, Anthropic, Google GenAI, LangChain, LlamaIndex, vLLM

```figure
ce-otel-drift
```

## ลงมือสร้าง (Build It)

1. **Collector config** ตั้งค่า OpenTelemetry Collector ด้วย OTLP HTTP receiver, tail-sampler ที่เก็บ traces ที่มี error 100% และ traces ที่สำเร็จ 10%, และ exporter ไปยัง ClickHouse และ S3

2. **ClickHouse schema** สร้างตาราง `spans` โดยมีคอลัมน์ที่สะท้อน GenAI semconv ได้แก่ `gen_ai_system`, `gen_ai_request_model`, `input_tokens`, `output_tokens`, `latency_ms`, `prompt_hash`, `trace_id`, `parent_span_id` พร้อม JSON bag สำหรับ payload ขนาดใหญ่ เพิ่ม secondary index ตาม user_id และ app_id

3. **การทดสอบความครอบคลุมของ SDK** เขียนแอปไคลเอนต์ขนาดเล็กที่ใช้แต่ละ SDK (OpenAI, Anthropic, Google, LangChain, LlamaIndex, vLLM) พร้อม auto-instrument ของ OpenLLMetry ตรวจสอบว่าแต่ละตัวสร้าง GenAI spans มาตรฐานและ span เหล่านั้นไปถึง ClickHouse

4. **Eval jobs** job ที่ตั้งเวลาไว้จะอ่าน traces ที่สุ่มตัวอย่างไว้ใน 15 นาทีล่าสุด แล้วรัน DeepEval faithfulness, toxicity และ answer relevance ผลลัพธ์คือ eval spans ที่เชื่อมกับ trace หลัก

5. **Custom LLM-judge** PII-leak judge: เมื่อได้ response มา ให้เรียก guard LLM เพื่อประเมินความน่าจะเป็นที่จะมีการรั่วไหลของ PII responses ที่ได้คะแนนสูงจะเข้าไปอยู่ในคิว triage

6. **Drift detection** job รายสัปดาห์คำนวณ PSI ระหว่าง pooled prompt embeddings ของสัปดาห์นี้กับ baseline ย้อนหลัง 4 สัปดาห์ หาก PSI เกินค่า threshold ให้ส่งการแจ้งเตือน

7. **Dashboard** Next.js 15 พร้อมหน้า overview (spans ต่อวินาที, ต้นทุนต่อผู้ใช้, p95 latency), traces (ค้นหา + waterfall), evals (แนวโน้ม faithfulness, toxicity), drift (PSI ตามเวลา), alerts

8. **Alerting chain** Prometheus exporter อ่านค่ารวมของคะแนน eval และ percentile ของ latency แล้ว Alertmanager ส่งคำเตือนไปยัง Slack และ breach ระดับ critical ไปยัง PagerDuty

9. **Regression probe** ฉีดบั๊กเข้าไป: ให้ chatbot ที่ถูกประเมินเริ่มรั่วไหล SSN ปลอมในอัตรา 1% วัดเวลาในการตรวจจับ (MTTD) ตั้งแต่บั๊กถูก deploy จนถึงการแจ้งเตือนใน Slack การตรวจจับเป็นส่วนของ MTTR ที่แดชบอร์ดรับผิดชอบ ส่วนการแก้ไขและ redeploy จะเกิดขึ้นหลังจากนั้น

## ใช้งานจริง (Use It)

```
$ curl -X POST https://my-otel-collector/v1/traces -d @trace.json
[collector]  accepted 1 trace, 3 spans
[clickhouse] inserted 3 spans (app=chat, user=u_42)
[eval]       DeepEval faithfulness 0.82, toxicity 0.03
[drift]      weekly PSI 0.08 (below 0.2 threshold)
[ui]         live at https://obs.example.com
```

## ส่งมอบ (Ship It)

`outputs/skill-llm-observability.md` คือผลงานที่ต้องส่ง เมื่อได้แอปพลิเคชัน LLM มา แดชบอร์ดต้องรับ traces ของแอปนั้น รัน eval แจ้งเตือนเมื่อเกิด drift และแสดงการแยกต้นทุนต่อผู้ใช้ใน Next.js

| น้ำหนัก | เกณฑ์ | วิธีการวัด |
|:-:|---|---|
| 25 | ความครอบคลุมของ trace schema | จำนวนตระกูล SDK ที่สร้าง GenAI spans มาตรฐาน (เป้าหมาย: 6 ขึ้นไป) |
| 20 | ความถูกต้องของ eval | คะแนนของ DeepEval / RAGAS เทียบกับชุดข้อมูลที่ติดป้ายด้วยมือ |
| 20 | UX ของแดชบอร์ด | MTTD ของ regression ที่ฉีดเข้าไป (เป้าหมายต่ำกว่า 5 นาที) |
| 20 | ต้นทุน / การขยายระบบ | ปริมาณการรับข้อมูลต่อเนื่องที่ 1k spans/sec โดยไม่มี backlog |
| 15 | Alerting + drift detection | ทดสอบ Prometheus/Alertmanager chain แบบ end to end |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. เพิ่ม custom instrumentation สำหรับเฟรมเวิร์ก Haystack ตรวจสอบว่า canonical spans ไปถึง ClickHouse พร้อม attributes `gen_ai.*` ที่ถูกต้องตามจริง

2. สลับ DeepEval เป็น evaluator ของ Phoenix บน traces ชุดเดียวกัน วัดความต่างของคะแนนระหว่างเอนจินประเมินทั้งสองตัว

3. ปรับปรุง drift detector ให้คำนวณ PSI ตาม app-id แทนที่จะคำนวณภาพรวม แสดงเส้นแนวโน้ม drift ของแต่ละแอป

4. เพิ่มหน้า "user impact" แสดงต้นทุนต่อผู้ใช้และอัตราความล้มเหลวต่อผู้ใช้พร้อม sparklines

5. สร้าง tail-sampling policy ที่เก็บ traces 100% ที่มี toxicity > 0.5 และสุ่มตัวอย่างแบบ stratified 10% จากส่วนที่เหลือ วัด sampling bias ที่เกิดขึ้น

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| GenAI semconv | "OTel LLM attributes" | สเปก OpenTelemetry ปี 2025 สำหรับ attributes ของ LLM span (system, model, tokens) |
| Tail sampling | "Post-trace sample" | Collector ตัดสินใจเก็บหรือทิ้ง trace หลังจาก trace นั้นทำงานเสร็จ (สามารถดูข้อผิดพลาดได้) |
| PSI | "Population stability index" | metric สำหรับวัดความต่างของการกระจายสองชุด ค่าที่มากกว่า 0.2 มักบ่งชี้ drift ที่มีนัยสำคัญ |
| LLM-judge | "Eval as model" | LLM ที่ให้คะแนนผลลัพธ์ของ LLM อีกตัวตามเกณฑ์ (faithfulness, toxicity, PII) |
| Tail-sampling policy | "Keep-rule" | กฎที่ตัดสินว่า trace ใดจะถูกเก็บหรือทิ้ง เช่น เก็บ traces ที่มี error + อัตราการสุ่มตัวอย่าง |
| Eval span | "Linked eval trace" | child span ที่ถือคะแนน eval และเชื่อมกับ span ของการเรียก LLM ต้นทาง |
| Cost per user | "Unit economics" | ต้นทุนเป็นดอลลาร์ที่ระบุให้ user_id ในช่วงเวลาหนึ่ง เป็น metric ผลิตภัณฑ์ที่สำคัญ |

## อ่านเพิ่มเติม (Further Reading)

- [Langfuse](https://github.com/langfuse/langfuse) — แพลตฟอร์ม observability แบบ open-core ที่เป็นมาตรฐานอ้างอิง
- [Arize Phoenix](https://github.com/Arize-ai/phoenix) — อีกทางเลือกอ้างอิงที่รองรับ drift ได้ดี
- [OpenLLMetry (Traceloop)](https://github.com/traceloop/openllmetry) — ตระกูล SDK สำหรับ auto-instrumentation
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — schema สำหรับการรับข้อมูล
- [Helicone](https://www.helicone.ai) — แพลตฟอร์ม observability แบบ hosted อีกทางเลือกหนึ่ง
- [Braintrust](https://www.braintrust.dev) — แพลตฟอร์มทางเลือกที่เน้น eval เป็นหลัก
- [ClickHouse documentation](https://clickhouse.com/docs) — span store แบบ columnar
- [DeepEval](https://github.com/confident-ai/deepeval) — ไลบรารี evaluator
