# OpenTelemetry GenAI — การ trace การเรียก tool แบบ end-to-end (OpenTelemetry GenAI — Tracing Tool Calls End-to-End)

> agent หนึ่งตัวเรียก tool ห้าตัว MCP server สามตัว และ sub-agent สองตัว คุณต้องการ trace เดียวที่ครอบคลุมทั้งหมด OpenTelemetry GenAI semantic conventions (attribute ที่เสถียรตั้งแต่ v1.37 ขึ้นไป) เป็นมาตรฐานปี 2026 ที่ Datadog, Langfuse, Arize Phoenix, OpenLLMetry และ AgentOps รองรับโดยตรง บทเรียนนี้ระบุ attribute ที่จำเป็น ไล่ดูลำดับชั้นของ span (agent → LLM → tool) และมี span emitter ที่ใช้เฉพาะ stdlib ซึ่งคุณเสียบเข้ากับ OTel exporter ตัวไหนก็ได้

**Type:** Build
**Languages:** Python (stdlib, OTel span emitter), TypeScript
**Prerequisites:** Phase 13 · 07 (MCP server), Phase 13 · 08 (MCP client)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ attribute ของ OTel GenAI ที่จำเป็นสำหรับ LLM span และ tool-execution span
- สร้างลำดับชั้นของ trace ที่ครอบคลุม agent loop, การเรียก LLM, การเรียก tool และการส่ง request ของ MCP client
- ตัดสินใจว่าจะเก็บเนื้อหา (opt-in) หรือจะ redact (ค่าเริ่มต้น)
- ส่ง span ไปยัง collector ในเครื่อง (Jaeger, Langfuse) โดยไม่ต้องเขียน tool code ใหม่

## ปัญหา (The Problem)

การ debug เมื่อเดือนกุมภาพันธ์ 2026: ผู้ใช้รายงานว่า "agent ของฉันบางครั้งใช้เวลา 30 วินาทีในการตอบ บางครั้งใช้แค่ 3 วินาที" ไม่มี trace ใดเลย log แสดงการเรียก LLM แต่ไม่แสดงการ dispatch tool, ไม่แสดงรอบการทำงานไป-กลับของ MCP server และไม่แสดง sub-agent คุณทำได้แค่เดา สุดท้ายพบว่า MCP server ตัวหนึ่งค้างเป็นครั้งคราวตอน cold-start

หากไม่มี end-to-end tracing คุณจะหาปัญหานี้ไม่เจอ OTel GenAI แก้ปัญหานี้ได้

conventions เหล่านี้ถูกกำหนดขึ้นในปี 2025-2026 ภายใต้กลุ่ม OpenTelemetry semantic-conventions โดยกำหนดชื่อ attribute ที่เสถียร เพื่อให้ Datadog, Langfuse, Phoenix, OpenLLMetry และ AgentOps อ่าน span ชุดเดียวกันได้ ติดตั้ง instrumentation ครั้งเดียว แล้วส่งไปยัง backend ตัวไหนก็ได้

## แนวคิด (The Concept)

### ลำดับชั้นของ span

```
agent.invoke_agent  (top, INTERNAL span)
 ├── llm.chat       (CLIENT span)
 ├── tool.execute   (INTERNAL)
 │    └── mcp.call  (CLIENT span)
 ├── llm.chat       (CLIENT span)
 └── subagent.invoke (INTERNAL)
```

ทั้งหมดซ้อนอยู่ใต้ trace id เดียว span id ใช้เชื่อมความสัมพันธ์ระหว่าง parent กับ child

### attribute ที่จำเป็น

ตาม semconv ปี 2025-2026:

- `gen_ai.operation.name` — `"chat"`, `"text_completion"`, `"embeddings"`, `"execute_tool"`, `"invoke_agent"`
- `gen_ai.provider.name` — `"openai"`, `"anthropic"`, `"google"`, `"azure_openai"`
- `gen_ai.request.model` — สตริงชื่อโมเดลที่ขอ (เช่น `"gpt-4o-2024-08-06"`)
- `gen_ai.response.model` — โมเดลที่ให้บริการจริง
- `gen_ai.usage.input_tokens` / `gen_ai.usage.output_tokens`
- `gen_ai.response.id` — provider response id สำหรับการเชื่อมโยง

สำหรับ tool span:

- `gen_ai.tool.name` — ตัวระบุของ tool
- `gen_ai.tool.call.id` — call id ของการเรียกแต่ละครั้ง
- `gen_ai.tool.description` — คำอธิบาย tool (ไม่บังคับ)

สำหรับ agent span:

- `gen_ai.agent.name` / `gen_ai.agent.id` / `gen_ai.agent.description`

### ประเภทของ span

- `SpanKind.CLIENT` สำหรับการเรียกที่ข้าม process boundary (LLM provider, MCP server)
- `SpanKind.INTERNAL` สำหรับขั้นตอนใน loop ของ agent เองและการ execute tool

### การเก็บเนื้อหาแบบ opt-in

โดยค่าเริ่มต้น span จะเก็บเฉพาะ metric และเวลา ไม่เก็บ prompt หรือ completion payload ขนาดใหญ่และ PII ปิดอยู่โดยค่าเริ่มต้น ตั้งค่า `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental` และ env var ที่เกี่ยวกับการเก็บเนื้อหาเฉพาะตัว เพื่อรวมเนื้อหาเข้าไป ตรวจสอบให้ดีก่อนเปิดใช้งานบน production

### event บน span

สามารถเพิ่ม token-level event เป็น span event ได้:

- `gen_ai.content.prompt` — input message
- `gen_ai.content.completion` — output message
- `gen_ai.content.tool_call` — การเรียก tool ตามที่บันทึกไว้

event จะเรียงตามเวลาภายใน span เพื่อให้ replay ได้อย่างละเอียด

### exporter

OTel span ถูกส่งออกไปยัง:

- **Jaeger / Tempo.** OSS, รันบน on-prem ได้
- **Langfuse.** เฉพาะด้าน LLM observability แสดงการใช้ token เป็นภาพ
- **Arize Phoenix.** รวม evals และ tracing เข้าด้วยกัน
- **Datadog.** เชิงพาณิชย์ อ่าน attribute `gen_ai.*` ได้โดยตรง
- **Honeycomb.** แบบ column-oriented ค้นหาสะดวก

ทั้งหมดพูด OTLP ซึ่งเป็น wire format โค้ดของคุณไม่ต้องสนใจว่าปลายทางคืออะไร

### การส่งต่อ context ข้าม MCP

เมื่อ MCP client เรียก server ให้ inject W3C traceparent header เข้าไปใน request Streamable HTTP รองรับ header มาตรฐาน ส่วน Stdio ไม่มี HTTP header มาให้โดยตรง และ roadmap ของสเปกปี 2026 กำลังพิจารณาเพิ่มฟิลด์ `_meta.traceparent` ใน JSON-RPC call

ก่อนที่ฟีเจอร์นั้นจะออก: ใส่ traceparent ลงในฟิลด์ `_meta` ของทุก request ด้วยตัวเอง แล้ว server จะ log trace id ไว้

### metric

นอกจาก span แล้ว GenAI semconv ยังกำหนด metric ด้วย:

- `gen_ai.client.token.usage` — histogram
- `gen_ai.client.operation.duration` — histogram
- `gen_ai.tool.execution.duration` — histogram

ใช้สิ่งเหล่านี้สำหรับ dashboard ที่ไม่ต้องการรายละเอียดของแต่ละการเรียก

### ชั้น AgentOps

AgentOps (ก่อตั้งในปี 2024) เชี่ยวชาญด้าน GenAI observability มันห่อ framework ยอดนิยม (LangGraph, Pydantic AI, CrewAI) เพื่อให้ปล่อย OTel span ออกมาเอง เหมาะถ้า stack ของคุณใช้ framework ที่รองรับ ถ้าไม่ใช่ให้ใช้ manual instrumentation

```figure
t3-span-waterfall
```

## ลองใช้งาน (Use It)

`code/main.py` ปล่อย OTel span ในรูปแบบคล้าย OTLP-JSON ออกทาง stdout สำหรับ agent ที่เรียก LLM, dispatch tool สองตัว และทำ MCP round-trip หนึ่งครั้ง ไม่มี exporter จริงในนี้ บทเรียนเน้นที่รูปร่างของ span และชุด attribute คัดลอก output ไปวางใน OTLP-compatible viewer หรืออ่านดูเฉยๆ ก็ได้

สิ่งที่ควรสังเกต:

- trace id ใช้ร่วมกันในทุก span
- ความสัมพันธ์ parent-child ถูกเข้ารหัสผ่าน `parentSpanId`
- attribute `gen_ai.*` ที่จำเป็นถูกใส่ค่าครบ
- การเก็บเนื้อหาปิดอยู่โดยค่าเริ่มต้น มีหนึ่งสถานการณ์ที่เปิดมันด้วย env var

## นำไปใช้จริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-otel-genai-instrumentation.md` จาก agent codebase ที่กำหนดให้ skill นี้จะสร้างแผน instrumentation ออกมา ซึ่งระบุว่าจะเพิ่ม span ตรงไหน จะใส่ attribute อะไร และจะส่งไปยัง exporter ตัวไหน

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` นับจำนวน span และระบุว่า span ไหนเป็น CLIENT และ span ไหนเป็น INTERNAL

2. เปิดการเก็บเนื้อหา (env var) แล้วยืนยันว่า event `gen_ai.content.prompt` และ `gen_ai.content.completion` ปรากฏขึ้น จดบันทึกผลกระทบต่อ PII

3. เพิ่ม tool-execution metric `gen_ai.tool.execution.duration` และปล่อยมันออกมาเป็นตัวอย่าง histogram ในทุกการเรียก

4. ส่งต่อ traceparent จาก parent agent span ไปยังฟิลด์ `_meta.traceparent` ของ MCP request แล้วตรวจสอบว่า MCP server จะเห็น trace id เดียวกัน

5. อ่านสเปก OTel GenAI semconv ระบุ attribute หนึ่งตัวที่อยู่ใน semconv แต่โค้ดของบทเรียนนี้ไม่ได้ปล่อยออกมา แล้วเพิ่มมันเข้าไป

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| OTel | "OpenTelemetry" | มาตรฐานเปิดสำหรับ trace, metric, log |
| GenAI semconv | "GenAI semantic conventions" | ชื่อ attribute ที่เสถียรสำหรับ span ของ LLM / tool / agent |
| `gen_ai.*` | "The attribute namespace" | attribute ของ GenAI ทั้งหมดใช้ prefix นี้ร่วมกัน |
| Span | "Timed operation" | หน่วยของงานที่มีเวลาเริ่ม เวลาจบ และ attribute |
| Trace | "Cross-span ancestry" | โครงสร้างต้นไม้ของ span ที่ใช้ trace id เดียวกัน |
| SpanKind | "CLIENT / SERVER / INTERNAL" | ข้อบ่งชี้ทิศทางของ span |
| OTLP | "OpenTelemetry Protocol" | wire format สำหรับ exporter |
| Opt-in content | "Prompt / completion capture" | ปิดอยู่โดยค่าเริ่มต้น ใช้ env var เพื่อเปิด |
| traceparent | "W3C header" | ส่งต่อ trace context ข้ามบริการ |
| Exporter | "Backend-specific shipper" | คอมโพเนนต์ที่ส่ง span ไปยัง Jaeger / Datadog ฯลฯ |

## อ่านเพิ่มเติม (Further Reading)

- [OpenTelemetry — GenAI semconv](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — conventions มาตรฐานสำหรับ span, metric และ event ของ GenAI
- [OpenTelemetry — GenAI spans](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/) — รายการ attribute ของ span สำหรับ LLM และการ execute tool
- [OpenTelemetry — GenAI agent spans](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-agent-spans/) — span ระดับ agent `invoke_agent`
- [open-telemetry/semantic-conventions — GenAI spans](https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-spans.md) — source of truth ที่โฮสต์บน GitHub
- [Datadog — LLM OTel semantic convention](https://www.datadoghq.com/blog/llm-otel-semantic-convention/) — คำแนะนำการ integrate สำหรับ production
