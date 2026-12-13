# Prompt Caching และ Context Caching (Prompt Caching and Context Caching)

> system prompt ของคุณมี 4,000 token, context ของ RAG มี 20,000 token และคุณส่งทั้งสองอย่างไปพร้อมทุก request คุณจ่ายค่าทั้งสองอย่างทุกครั้ง Prompt caching ช่วยให้ผู้ให้บริการเก็บ prefix นั้นไว้ฝั่งเขา และคิดเงินคุณแค่ 10% ของอัตราปกติเมื่อมีการนำกลับมาใช้ ถ้าใช้ถูกวิธี จะลดต้นทุน inference ได้ 50–90% และลด first-token latency ได้ 40–85%

**Type:** Build
**Languages:** Python, TypeScript
**Prerequisites:** Phase 11 · 01 (Prompt Engineering), Phase 11 · 05 (Context Engineering), Phase 11 · 11 (Caching and Cost)
**Time:** ~60 minutes

## ปัญหา (The Problem)

coding agent ส่ง system prompt เดิมขนาด 15,000 token ให้ Claude ในทุก turn ของการสนทนา ยี่สิบ turn ที่ $3/M input tokens is $0.90 ก็เป็นต้นทุน input แล้ว ยังไม่นับข้อความจริงของผู้ใช้เลย คูณด้วยบทสนทนา 10,000 ครั้งต่อวัน ค่าใช้จ่ายจะแตะ $9,000/วัน สำหรับข้อความที่ไม่เคยเปลี่ยนเลย

คุณลด prompt ลงไม่ได้โดยไม่กระทบคุณภาพ และหลีกเลี่ยงการส่งมันก็ไม่ได้ เพราะโมเดลต้องการมันทุก turn ทางออกเดียวคือหยุดจ่ายราคาเต็มสำหรับ prefix ที่ผู้ให้บริการเคยเห็นแล้ว

ทางออกนั้นคือ prompt caching Anthropic เปิดตัวในเดือนสิงหาคม 2024 (พร้อมตัวเลือก TTL ขยายเป็น 1 ชั่วโมงในปี 2025) OpenAI ทำให้เป็นอัตโนมัติในปลายปีเดียวกัน Google เปิดตัว explicit context caching พร้อมกับ Gemini 1.5 และตอนนี้ทั้งสามเจ้ามีฟีเจอร์นี้บนโมเดลหลักของตนเอง

## แนวคิด (The Concept)

![Prompt caching: write once, read cheap](../assets/prompt-caching.svg)

**กลไก** เมื่อ prefix ของ request ตรงกับ request ล่าสุด ผู้ให้บริการจะใช้ KV-cache จากการรันก่อนหน้า แทนการ encode token ใหม่ คุณจ่าย write premium เล็กน้อยในครั้งแรก และได้ read discount ก้อนใหญ่ในทุกครั้งหลังจากนั้น

**ผู้ให้บริการสามแบบในปี 2026** 

| ผู้ให้บริการ | รูปแบบ API | ส่วนลดเมื่อ hit | ส่วนเพิ่มตอนเขียน | TTL เริ่มต้น | ขนาดขั้นต่ำที่ cache ได้ |
|---------|-----------|--------------|---------------|-------------|---------------|
| Anthropic | ใส่ marker `cache_control` บน content block | ลด 90% ของ input | ค่าเพิ่ม 25% | 5 นาที (ขยายได้ถึง 1 ชั่วโมง) | 1,024 token (Sonnet/Opus), 2,048 (Haiku) |
| OpenAI | ตรวจจับ prefix อัตโนมัติ | ลด 50% ของ input | ไม่มี | สูงสุด 1 ชั่วโมง (best-effort) | 1,024 token |
| Google (Gemini) | API `CachedContent` แบบระบุชัดเจน | คิดค่า storage; อ่านที่ประมาณ 25% ของปกติ | ค่า storage ต่อ token·ชั่วโมง | ผู้ใช้ตั้งเอง (ค่าเริ่มต้น 1 ชั่วโมง) | 4,096 token (Flash), 32,768 (Pro) |

**กฎที่ไม่เปลี่ยน** ทั้งสามเจ้า cache เฉพาะ prefix ถ้า token ใดต่างไปจาก request ก่อนหน้า ทุกอย่างหลังจุดต่างแรกจะเป็น miss จึงควรวางส่วนที่ *คงที่* ไว้ด้านบน และส่วนที่ *เปลี่ยนแปลง* ไว้ด้านล่าง

### โครงสร้างที่เหมาะกับ cache

```
[system prompt]          <-- cache this
[tool definitions]       <-- cache this
[few-shot examples]      <-- cache this
[retrieved documents]    <-- cache if reused, else don't
[conversation history]   <-- cache up to last turn
[current user message]   <-- never cache (different every time)
```

ถ้าฝ่าฝืนลำดับนี้ เช่น วาง user message ไว้เหนือ system prompt หรือแทรก retrieval แบบ dynamic ปนไปกับ few-shot cache จะไม่มีวัน hit

### การคำนวณจุดคุ้มทุน

write premium 25% ของ Anthropic (TTL 5 นาที) คืนทุนตั้งแต่การ read ครั้งแรก เพราะการ read ของ cache คิดที่ 0.1 เท่า การ write 1 ครั้งกับ read 1 ครั้งเฉลี่ยอยู่ที่ 0.675 เท่าต่อ request (ประหยัด 32%) การ write 1 ครั้งกับ read 10 ครั้งเฉลี่ยอยู่ที่ 0.205 เท่า (ประหยัด 80%) TTL 1 ชั่วโมงคิด write เป็น 2 เท่า ดังนั้นบล็อกแบบนี้ต้องถูก read อย่างน้อยสองครั้งจึงจะคุ้ม หลักคร่าว ๆ คือ cache สิ่งที่คาดว่าจะถูกนำกลับมาใช้อย่างน้อย 3 ครั้งภายใน TTL ซึ่งจะผ่านจุดคุ้มทุนทั้งสองแบบ

```figure
prompt-cache-hit
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: prompt caching ของ Anthropic ด้วย explicit marker

```python
import anthropic

client = anthropic.Anthropic()

SYSTEM = [
    {
        "type": "text",
        "text": "You are a senior Python reviewer. Follow the rubric exactly.\n\n" + RUBRIC_15K_TOKENS,
        "cache_control": {"type": "ephemeral"},
    }
]

def review(code: str):
    return client.messages.create(
        model="claude-opus-4-7",
        max_tokens=1024,
        system=SYSTEM,
        messages=[{"role": "user", "content": code}],
    )
```

marker `cache_control` บอก Anthropic ให้เก็บบล็อกไว้ 5 นาที การใช้ซ้ำภายในช่วงนั้นจะ hit ถ้าใช้ซ้ำหลังหมดอายุ ระบบจะ write ใหม่

**ฟิลด์ usage ใน response:**

```python
response = review(code_a)
response.usage
# InputTokensUsage(
#     input_tokens=120,
#     cache_creation_input_tokens=15023,   # paid at 1.25x
#     cache_read_input_tokens=0,
#     output_tokens=340,
# )

response_b = review(code_b)
response_b.usage
# cache_creation_input_tokens=0
# cache_read_input_tokens=15023           # paid at 0.1x
```

ควรตรวจทั้งสองฟิลด์ใน CI ถ้า `cache_read_input_tokens` ยังเป็นศูนย์ข้ามหลาย request แสดงว่า cache key ของคุณเปลี่ยนไปเรื่อย ๆ

### ขั้นที่ 2: TTL ขยายเป็นหนึ่งชั่วโมง

สำหรับ batch job ที่ทำงานนาน ค่าเริ่มต้น 5 นาทีจะหมดอายุระหว่าง job ให้ตั้งค่า `ttl`:

```python
{"type": "text", "text": RUBRIC, "cache_control": {"type": "ephemeral", "ttl": "1h"}}
```

TTL 1 ชั่วโมงมี write premium เป็น 2 เท่า (เกินจากค่าพื้นฐาน 50% แทนที่จะเป็น 25%) แต่จะคืนทุนเร็วสำหรับ batch ใด ๆ ที่ใช้ prefix ซ้ำมากกว่า 5 ครั้ง

### ขั้นที่ 3: automatic caching ของ OpenAI

OpenAI ไม่มีอะไรให้ตั้งค่า prefix ใดก็ตามที่ยาวกว่า 1,024 token และตรงกับ request ล่าสุด จะได้ส่วนลด 50% โดยอัตโนมัติ

```python
from openai import OpenAI
client = OpenAI()

resp = client.chat.completions.create(
    model="gpt-5",
    messages=[
        {"role": "system", "content": SYSTEM_PROMPT},   # long and stable
        {"role": "user", "content": user_msg},
    ],
)
resp.usage.prompt_tokens_details.cached_tokens  # the discounted portion
```

กฎโครงสร้างที่เหมาะกับ cache ใช้ได้เหมือนเดิม มีสองอย่างที่ทำให้ cache ของ OpenAI พังแต่ไม่กระทบของ Anthropic คือการเปลี่ยนฟิลด์ `user` (ซึ่งใช้เป็นส่วนหนึ่งของ cache key) และการสลับลำดับ tools

### ขั้นที่ 4: explicit context caching ของ Gemini

Gemini มอง cache เป็น object ระดับแรกที่คุณสร้างและตั้งชื่อเอง:

```python
from google import genai
from google.genai import types

client = genai.Client()

cache = client.caches.create(
    model="gemini-3.8-flash",
    config=types.CreateCachedContentConfig(
        display_name="rubric-v3",
        system_instruction=RUBRIC,
        contents=[FEW_SHOT_EXAMPLES],
        ttl="3600s",
    ),
)

resp = client.models.generate_content(
    model="gemini-3.8-flash",
    contents=["Review this code:\n" + code],
    config=types.GenerateContentConfig(cached_content=cache.name),
)
```

Gemini คิดค่า storage ต่อ token·ชั่วโมงตลอดอายุของ cache และอ่านในอัตราประมาณ 25% ของ input ปกติ รูปแบบนี้เหมาะเมื่อคุณใช้ prompt ก้อนใหญ่เดิมซ้ำข้ามหลาย session เป็นเวลาหลายวัน

### ขั้นที่ 5: วัด hit rate ใน production

ดู `code/main.py` สำหรับตัวจำลองบัญชีของผู้ให้บริการสามเจ้า ที่ติดตามจำนวน write, read และ miss และคำนวณต้นทุนเฉลี่ยต่อ 1K request ใช้ hit rate เป้าหมายเป็นเงื่อนไขในการ deploy โดย setup ของ Anthropic ที่ใช้งานจริงส่วนใหญ่ควรได้ read fraction มากกว่า 80% หลังจากระบบอุ่นเครื่องแล้ว

## กับดักที่ยังเจอในปี 2026 (Pitfalls that still ship in 2026)

- **timestamp แบบ dynamic อยู่บนสุด** `"Current time: 2026-04-22 15:30:02"` ที่ด้านบนของ system prompt ทำให้ทุก request miss ให้ย้าย timestamp ไปไว้ใต้ cache breakpoint
- **สลับลำดับ tools** ทำ serialize tools ตามลำดับที่คงที่ การสลับ dict ระหว่างแต่ละ deploy จะทำให้ hit พังทั้งหมด
- **ข้อความใกล้เคียงแบบ free-text** "You are helpful." กับ "You are a helpful assistant." ต่างกันแค่ไบต์เดียว ก็ทำให้ miss ทั้งก้อน
- **บล็อกเล็กเกินไป** Anthropic บังคับขั้นต่ำ 1,024 token (2,048 สำหรับ Haiku) บล็อกที่เล็กกว่านี้จะไม่ถูก cache โดยไม่มีข้อความเตือน
- **dashboard ต้นทุนที่มองไม่เห็นว่ามาจากไหน** ให้แยก "input token" เป็น cached กับ uncached ไม่อย่างนั้นการที่ traffic ลดลงจะดูเหมือนว่า cache ทำงานได้ดี

## การใช้งาน (Use It)

stack ของ caching ในปี 2026:

| สถานการณ์ | เลือก |
|-----------|------|
| agent ที่มี system prompt คงที่ 10k+ token และมีหลาย turn | Anthropic `cache_control` ที่ TTL 5 นาที |
| batch job ที่ใช้ prefix ซ้ำนาน 30 นาทีขึ้นไป | Anthropic ที่ `ttl: "1h"` |
| endpoint แบบ serverless บน GPT-5 ที่ไม่มี infra เอง | OpenAI automatic (แค่ทำให้ prefix คงที่และยาวพอ) |
| การใช้ซ้ำข้ามหลายวันกับ corpus โค้ดหรือเอกสารขนาดใหญ่ | Gemini explicit `CachedContent` |
| fallback ข้ามผู้ให้บริการ | ใช้โครงสร้าง prefix ที่ cache ได้เหมือนกันทุกผู้ให้บริการ เพื่อให้ hit ใดก็ได้ใช้งานได้ |

ใช้ร่วมกับ semantic caching (Phase 11 · 11) สำหรับชั้น user message: prompt caching จัดการการใช้ซ้ำที่ *token เหมือนกันทุกตัว* ส่วน semantic caching จัดการการใช้ซ้ำที่ *ความหมายเหมือนกัน*

## นำไปใช้จริง (Ship It)

บันทึก `outputs/skill-prompt-caching-planner.md`:

```markdown
---
name: prompt-caching-planner
description: Design a cache-friendly prompt layout and pick the right provider caching mode.
version: 1.0.0
phase: 11
lesson: 15
tags: [llm-engineering, caching, cost]
---

Given a prompt (system + tools + few-shot + retrieval + history + user) and a usage profile (requests per hour, TTL needed, provider), output:

1. Layout. Reordered sections with a single cache breakpoint marked; explain which sections are stable, which are volatile.
2. Provider mode. Anthropic cache_control, OpenAI automatic, or Gemini CachedContent. Justify from TTL and reuse pattern.
3. Break-even. Expected reads per write within TTL; net cost vs no-cache with math.
4. Verification plan. CI assertion that cache_read_input_tokens > 0 on the second identical request; dashboard split by cached vs uncached tokens.
5. Failure modes. List the three most likely reasons the cache will miss in this setup (dynamic timestamp, tool reorder, near-duplicate text) and how you will prevent each.

Refuse to ship a cache plan that places a dynamic field above the breakpoint. Refuse to enable 1h TTL without a reuse count that makes the 2x write premium pay back.
```

## แบบฝึกหัด (Exercises)

1. **ง่าย** เอาบทสนทนา 10 turn ที่มี system prompt 5,000 token กับ Claude รันโดยไม่ใช้ `cache_control` แล้วรันอีกครั้งโดยใช้ จากนั้นรายงานค่า input token ของแต่ละแบบ
2. **ปานกลาง** เขียน test harness ที่รับ prompt template และ request log แล้วคำนวณ hit rate ที่คาดไว้และการประหยัดเป็นดอลลาร์ของแต่ละผู้ให้บริการ (Anthropic 5 นาที, Anthropic 1 ชั่วโมง, OpenAI automatic, Gemini explicit)
3. **ยาก** สร้าง layout optimizer: เมื่อได้ prompt และรายการฟิลด์ที่ถูกทำเครื่องหมาย `stable=True/False` ให้เขียน prompt ใหม่โดยวาง cache breakpoint เดียวที่ตำแหน่งที่เหมาะกับ cache มากที่สุด โดยไม่สูญเสียข้อมูล ตรวจสอบกับ endpoint ของ Anthropic จริง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|-----------------|-----------------------|
| Prompt caching | "ทำให้ prompt ยาว ๆ ถูกลง" | การนำ KV-cache ฝั่งผู้ให้บริการมาใช้ซ้ำสำหรับ prefix ที่ตรงกัน ได้ส่วนลด 50-90% ของ input token ที่ซ้ำ |
| `cache_control` | "marker ของ Anthropic" | attribute บน content block ที่ประกาศว่า "ทุกอย่างจนถึงตรงนี้ cache ได้"; `{"type": "ephemeral"}` |
| Cache write | "จ่าย premium" | request แรกที่เติม cache คิดประมาณ 1.25 เท่าของอัตรา input บน Anthropic และฟรีบน OpenAI |
| Cache read | "ส่วนลด" | request ต่อมาที่ prefix ตรงกัน คิด 10% (Anthropic), 50% (OpenAI), ~25% (Gemini) |
| TTL | "อยู่ได้นานแค่ไหน" | จำนวนวินาทีที่ cache ยังอุ่นอยู่ Anthropic ค่าเริ่มต้น 5 นาที (ขยายได้ 1 ชั่วโมง), OpenAI best-effort สูงสุด 1 ชั่วโมง, Gemini ผู้ใช้ตั้งเอง |
| Extended TTL | "cache ของ Anthropic 1 ชั่วโมง" | `{"type": "ephemeral", "ttl": "1h"}`; write premium 2 เท่า แต่คุ้มสำหรับการใช้ซ้ำใน batch |
| Prefix match | "ทำไม cache ของฉันถึง miss" | cache จะ hit ก็ต่อเมื่อทุก token ตั้งแต่ต้นจนถึง breakpoint เหมือนกันทุกไบต์ |
| Context caching (Gemini) | "แบบที่ระบุชัดเจน" | object ของ cache ที่ Google ตั้งชื่อและคิด storage; เหมาะที่สุดสำหรับการใช้ corpus ขนาดใหญ่ซ้ำข้ามหลายวัน |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic — Prompt caching](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching) — `cache_control`, TTL 1 ชั่วโมง, ตารางจุดคุ้มทุน
- [OpenAI — Prompt caching](https://platform.openai.com/docs/guides/prompt-caching) — การ match prefix อัตโนมัติ
- [Google — Context caching](https://ai.google.dev/gemini-api/docs/caching) — `CachedContent` API และราคา storage
- [Anthropic engineering — Prompt caching for long-context workloads](https://www.anthropic.com/news/prompt-caching) — โพสต์เปิดตัวต้นฉบับพร้อมตัวเลข latency
- Phase 11 · 05 (Context Engineering) — ตำแหน่งที่ควรแบ่ง prompt เพื่อให้ cache ทำงานได้
- Phase 11 · 11 (Caching and Cost) — จับคู่ prompt caching กับ semantic cache สำหรับ user message
- [Pope et al., "Efficiently Scaling Transformer Inference" (2022)](https://arxiv.org/abs/2211.05102) — โมเดลหน่วยความจำของ KV-cache ที่ prompt caching เปิดให้ผู้ใช้เห็น อธิบายว่าทำไม prefix ที่ cache ไว้จึงถูกกว่าการคำนวณใหม่ประมาณ 10 เท่า
- [Agrawal et al., "SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills" (2023)](https://arxiv.org/abs/2308.16369) — prefill คือเฟสที่ prompt caching ข้ามไป เอกสารนี้อธิบายว่าทำไม TTFT ลดลงอย่างมากเมื่อ cache hit ขณะที่ TPOT ไม่เปลี่ยน
- [Leviathan et al., "Fast Inference from Transformers via Speculative Decoding" (2023)](https://arxiv.org/abs/2211.17192) — prompt caching ทำงานคู่กับ speculative decoding, Flash Attention และ MQA/GQA ในฐานะตัวช่วยที่ดึงเส้นต้นทุนของ inference ให้ต่ำลง อ่านเอกสารนี้เพื่อศึกษาอีกสามอย่างที่เหลือ
