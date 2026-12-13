# ทำไมต้อง Multi-Agent? (Why Multi-Agent?)

> เอเจนต์ตัวเดียวชนกำแพง ทางที่ฉลาดไม่ใช่เอเจนต์ที่ใหญ่ขึ้น แต่คือเอเจนต์ที่มากขึ้น

**Type:** Learn
**Languages:** TypeScript
**Prerequisites:** Phase 14 (Agent Engineering)
**Time:** ~60 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- ระบุข้อจำกัดของเอเจนต์เดี่ยว (context overflow, ความเชี่ยวชาญที่ปนกัน, คอขวดแบบ sequential) และอธิบายว่าเมื่อไรการแยกเป็นหลายเอเจนต์คือการตัดสินใจที่ถูกต้อง
- เปรียบเทียบรูปแบบการประสานงาน (pipeline, parallel fan-out, supervisor, hierarchical) และเลือกรูปแบบที่เหมาะกับโครงสร้างของงาน
- ออกแบบระบบ multi-agent ที่มีขอบเขตบทบาทที่ชัดเจน shared state และ communication contract
- วิเคราะห์ข้อแลกเปลี่ยนของความซับซ้อนของ multi-agent (latency, ต้นทุน, ความยากในการ debug) เทียบกับความเรียบง่ายของเอเจนต์เดี่ยว

## ปัญหา (The Problem)

คุณสร้างเอเจนต์เดี่ยวใน Phase 14 มันทำงานได้ อ่านไฟล์ รันคำสั่ง เรียก API และให้เหตุผลกับผลลัพธ์ได้ จากนั้นคุณเอามันไปใช้กับ codebase จริง: 200 ไฟล์ สามภาษา เทสต์ที่ขึ้นกับ infrastructure และข้อกำหนดให้ค้นคว้า API ภายนอกก่อนเขียนโค้ด

เอเจนต์จะติดขัด ไม่ใช่เพราะ LLM โง่ แต่เพราะงานเกินสิ่งที่ agent loop เดียวจัดการได้ context window เต็มไปด้วยเนื้อหาไฟล์ เอเจนต์ลืมสิ่งที่อ่านไปเมื่อ 40 tool call ก่อน มันพยายามเป็นทั้งนักวิจัย โปรแกรมเมอร์ และผู้รีวิวพร้อมกัน และทำทั้งสามอย่างได้ไม่ดี

นี่คือข้อจำกัดของเอเจนต์เดี่ยว คุณจะเจอมันทุกครั้งที่งานต้องการ:

- **context มากกว่าที่จะใส่ใน window เดียวได้** - อ่าน 50 ไฟล์ก็เกิน 200k tokens แล้ว
- **ความเชี่ยวชาญที่ต่างกันในแต่ละขั้นตอน** - การค้นคว้าต้องใช้ prompting ต่างจากการ generate โค้ด
- **งานที่ทำขนานกันได้** - ทำไมต้องอ่านสามไฟล์ทีละไฟล์ในเมื่ออ่านพร้อมกันได้

## แนวคิด (The Concept)

### ข้อจำกัดของเอเจนต์เดี่ยว

เอเจนต์เดี่ยวคือ loop เดียว context window เดียว system prompt เดียว ลองนึกภาพดู:

```
┌─────────────────────────────────────────┐
│            SINGLE AGENT                 │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │         Context Window            │  │
│  │                                   │  │
│  │  research notes                   │  │
│  │  + code files                     │  │
│  │  + test output                    │  │
│  │  + review feedback                │  │
│  │  + API docs                       │  │
│  │  + ...                            │  │
│  │                                   │  │
│  │  ██████████████████████ FULL ███  │  │
│  └───────────────────────────────────┘  │
│                                         │
│  One system prompt tries to cover       │
│  research + coding + review + testing   │
│                                         │
│  Result: mediocre at everything         │
└─────────────────────────────────────────┘
```

สามอย่างพังลง:

1. **Context อิ่มตัว** - ผลลัพธ์จาก tool กองสะสม ถึง turn ที่ 30 เอเจนต์ใช้ไป 150k tokens กับเนื้อหาไฟล์ ผลลัพธ์คำสั่ง และการให้เหตุผลก่อนหน้า รายละเอียดสำคัญจาก turn ที่ 5 หายไป

2. **บทบาทสับสน** - system prompt ที่บอกว่า "คุณคือนักวิจัย โปรแกรมเมอร์ ผู้รีวิว และผู้ทดสอบ" ได้เอเจนต์ที่ค้นคว้าไปครึ่งหนึ่ง เขียนโค้ดไปครึ่งหนึ่ง และไม่เคยรีวิวจนเสร็จ

3. **คอขวดแบบ sequential** - เอเจนต์อ่านไฟล์ A แล้วไฟล์ B แล้วไฟล์ C เป็น LLM call สามครั้งที่ต่อกัน tool execution สามครั้งที่ต่อกัน ไม่มี parallelism

### คำตอบแบบ Multi-Agent

แบ่งงาน ให้แต่ละเอเจนต์หนึ่งงาน หนึ่ง context window และ system prompt ที่ปรับให้เหมาะกับงานนั้น:

```
┌──────────────────────────────────────────────────────────┐
│                    ORCHESTRATOR                          │
│                                                          │
│  "Build a REST API for user management"                  │
│                                                          │
│         ┌──────────┬──────────┬──────────┐               │
│         │          │          │          │               │
│         ▼          ▼          ▼          ▼               │
│   ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│   │RESEARCHER│ │  CODER   │ │ REVIEWER │ │  TESTER  │  │
│   │          │ │          │ │          │ │          │  │
│   │ Reads    │ │ Writes   │ │ Checks   │ │ Runs     │  │
│   │ docs,    │ │ code     │ │ code     │ │ tests,   │  │
│   │ finds    │ │ based on │ │ quality, │ │ reports  │  │
│   │ patterns │ │ research │ │ finds    │ │ results  │  │
│   │          │ │ + spec   │ │ bugs     │ │          │  │
│   └─────┬────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘  │
│         │           │            │             │         │
│         └───────────┴────────────┴─────────────┘         │
│                          │                               │
│                     Merge results                        │
└──────────────────────────────────────────────────────────┘
```

แต่ละเอเจนต์มี:
- System prompt ที่โฟกัส ("คุณคือผู้รีวิวโค้ด งานเดียวของคุณคือหาบั๊ก")
- Context window ของตัวเอง (ไม่ถูกปนเปื้อนด้วยงานของเอเจนต์อื่น)
- Input/output contract ที่ชัดเจน (รับ research notes แล้ว output โค้ด)

### ระบบจริงที่ทำแบบนี้

**Claude Code subagents** - เมื่อ Claude Code สร้าง subagent ด้วย `Task` มันจะสร้างเอเจนต์ลูกที่มีขอบเขตงานจำกัด พาเรนต์รักษา context ให้สะอาด ลูกทำงานอย่างโฟกัสแล้วส่งสรุปกลับมา

**Devin** - ใช้เอเจนต์ planner เอเจนต์ coder และเอเจนต์ browser planner แตกงานเป็นขั้นตอน coder เขียนโค้ด browser ค้นคว้าเอกสาร แต่ละตัวมี context แยกกัน

**ทีมโค้ดแบบ multi-agent (SWE-bench)** - ระบบที่ทำผลได้ดีที่สุดบน SWE-bench ใช้ researcher ที่อ่าน codebase, planner ที่ออกแบบการแก้ไข และ coder ที่ลงมือทำ ระบบเอเจนต์เดี่ยวทำคะแนนได้ต่ำกว่า

**ChatGPT Deep Research** - สร้างเอเจนต์ค้นหาหลายตัวพร้อมกัน แต่ละตัวสำรวจคนละมุม แล้วสังเคราะห์ผลลัพธ์

### สเปกตรัม

Multi-agent ไม่ได้มีแค่สองแบบ แต่เป็นสเปกตรัม:

```
SIMPLE ──────────────────────────────────────────── COMPLEX

 Single        Sub-         Pipeline      Team         Swarm
 Agent         agents

 ┌───┐       ┌───┐        ┌───┐───┐    ┌───┐───┐    ┌─┐┌─┐┌─┐
 │ A │       │ A │        │ A │ B │    │ A │ B │    │ ││ ││ │
 └───┘       └─┬─┘        └───┘─┬─┘    └─┬─┘─┬─┘    └┬┘└┬┘└┬┘
               │                │        │   │       ┌┴──┴──┴┐
             ┌─┴─┐          ┌───┘───┐    │   │       │shared │
             │ a │          │ C │ D │  ┌─┴───┴─┐    │ state │
             └───┘          └───┘───┘  │  msg   │    └───────┘
                                       │  bus   │
 1 loop      Parent +      Stage by    │       │    N peers,
 1 context   child tasks   stage       └───────┘    emergent
                                       Explicit      behavior
                                       roles
```

**เอเจนต์เดี่ยว** - loop เดียว prompt เดียว เหมาะกับงานง่าย

**Subagents** - พาเรนต์สร้างลูกไปทำงานย่อยที่โฟกัส พาเรนต์เป็นคนถือแผน ลูกรายงานกลับ นี่คือสิ่งที่ Claude Code ทำ

**Pipeline** - เอเจนต์ทำงานเรียงตามลำดับ output ของเอเจนต์ A กลายเป็น input ของเอเจนต์ B เหมาะกับ workflow แบบขั้นตอน: research -> code -> review -> test

**Team** - เอเจนต์ทำงานขนานกันบน message bus ที่ใช้ร่วมกัน แต่ละตัวมีบทบาท มี orchestrator คอยประสาน เหมาะเมื่อต้องใช้หลายทักษะพร้อมกัน

**Swarm** - เอเจนต์จำนวนมากที่เหมือนหรือเกือบเหมือนกัน ใช้ shared state ไม่มี orchestrator ที่ตายตัว เอเจนต์หยิบงานจาก queue เหมาะกับงานขนาน throughput สูง

### รูปแบบ Multi-Agent ทั้งสี่

#### รูปแบบที่ 1: Pipeline

```
Input ──▶ Agent A ──▶ Agent B ──▶ Agent C ──▶ Output
          (research)  (code)      (review)
```

แต่ละเอเจนต์แปลงข้อมูลแล้วส่งต่อไปข้างหน้า เข้าใจง่าย ความล้มเหลวในขั้นตอนหนึ่งจะบล็อกขั้นตอนที่เหลือ

#### รูปแบบที่ 2: Fan-out / Fan-in

```
                ┌──▶ Agent A ──┐
                │              │
Input ──▶ Split ├──▶ Agent B ──├──▶ Merge ──▶ Output
                │              │
                └──▶ Agent C ──┘
```

กระจายงานไปยังเอเจนต์ที่ทำงานขนานกัน แล้วรวมผลลัพธ์ เหมาะกับงานที่แยกเป็นงานย่อยที่ไม่ขึ้นต่อกัน

#### รูปแบบที่ 3: Orchestrator-Worker

```
                    ┌──────────┐
                    │  Orch.   │
                    └──┬───┬───┘
                  task │   │ task
                 ┌─────┘   └─────┐
                 ▼               ▼
           ┌──────────┐   ┌──────────┐
           │ Worker A │   │ Worker B │
           └──────────┘   └──────────┘
```

Orchestrator ที่ฉลาดตัดสินใจว่าจะทำอะไร มอบหมายให้ worker และสังเคราะห์ผลลัพธ์ ตัว orchestrator เองก็เป็นเอเจนต์ที่มี tool สำหรับสร้าง worker

#### รูปแบบที่ 4: Peer Swarm

```
         ┌───┐ ◄──── msg ────▶ ┌───┐
         │ A │                  │ B │
         └─┬─┘                  └─┬─┘
           │                      │
      msg  │    ┌───────────┐     │ msg
           └───▶│  Shared   │◄────┘
                │  State    │
           ┌───▶│  / Queue  │◄────┐
           │    └───────────┘     │
      msg  │                      │ msg
         ┌─┴─┐                  ┌─┴─┐
         │ C │ ◄──── msg ────▶ │ D │
         └───┘                  └───┘
```

ไม่มี orchestrator กลาง เอเจนต์สื่อสารกันแบบ peer-to-peer การตัดสินใจเกิดขึ้นจากการโต้ตอบ debug ยากกว่า แต่ขยายไปได้หลายเอเจนต์

### เมื่อไม่ควรใช้ Multi-Agent

Multi-agent เพิ่มความซับซ้อน ทุกข้อความระหว่างเอเจนต์คือจุดที่อาจล้มเหลวได้ การ debug เปลี่ยนจาก "อ่านบทสนทนาเดียว" เป็น "ไล่ตามข้อความข้ามห้าเอเจนต์"

**ให้ใช้เอเจนต์เดี่ยวเมื่อ:**
- งานพอดีกับ context window เดียว (ข้อมูลการทำงานต่ำกว่า ~100k tokens)
- คุณไม่ต้องการ system prompt ที่ต่างกันในแต่ละขั้นตอน
- การทำงานแบบ sequential เร็วพอแล้ว
- งานง่ายพอที่การแยกจะเพิ่มภาระมากกว่าคุณค่า

**ต้นทุนของความซับซ้อน:**
- ทุกขอบเขตระหว่างเอเจนต์คือขั้นตอนการบีบอัดที่ทำให้สูญเสียข้อมูล context ทั้งหมดของเอเจนต์ A ถูกสรุปเป็นข้อความให้เอเจนต์ B
- ตรรกะการประสานงาน (ใครทำอะไร เมื่อไร ตามลำดับใด) เป็นแหล่งของบั๊กอีกชั้นหนึ่ง
- Latency เพิ่มขึ้น: N เอเจนต์หมายถึง LLM call แบบ sequential อย่างน้อย N ครั้ง และมากกว่านั้นถ้าต้องโต้ตอบไปมา
- ต้นทุนทวีคูณ: แต่ละเอเจนต์เผาผลาญ tokens ของตัวเอง

กฎคร่าวๆ: ถ้างานใช้ tool call น้อยกว่า 20 ครั้งและพอดีกับ 100k tokens ให้ใช้เอเจนต์เดี่ยว

```figure
swarm-messages
```

## สร้างเลย (Build It)

### ขั้นที่ 1: เอเจนต์เดี่ยวที่รับงานหนักเกินไป

นี่คือเอเจนต์เดี่ยวที่พยายามทำทุกอย่าง มี system prompt ขนาดใหญ่หนึ่งชุดและ context window หนึ่งอันที่เก็บทั้งการค้นคว้า โค้ด และการรีวิว:

```typescript
type AgentResult = {
  content: string;
  tokensUsed: number;
  toolCalls: number;
};

async function singleAgentApproach(task: string): Promise<AgentResult> {
  const systemPrompt = `You are a full-stack developer. You must:
1. Research the requirements
2. Write the code
3. Review the code for bugs
4. Write tests
Do ALL of these in a single conversation.`;

  const contextWindow: string[] = [];
  let totalTokens = 0;
  let totalToolCalls = 0;

  const research = await fakeLLMCall(systemPrompt, `Research: ${task}`);
  contextWindow.push(research.output);
  totalTokens += research.tokens;
  totalToolCalls += research.calls;

  const code = await fakeLLMCall(
    systemPrompt,
    `Given this research:\n${contextWindow.join("\n")}\n\nNow write code for: ${task}`
  );
  contextWindow.push(code.output);
  totalTokens += code.tokens;
  totalToolCalls += code.calls;

  const review = await fakeLLMCall(
    systemPrompt,
    `Given all previous context:\n${contextWindow.join("\n")}\n\nReview the code.`
  );
  contextWindow.push(review.output);
  totalTokens += review.tokens;
  totalToolCalls += review.calls;

  return {
    content: contextWindow.join("\n---\n"),
    tokensUsed: totalTokens,
    toolCalls: totalToolCalls,
  };
}
```

ปัญหาของวิธีนี้:
- Context window โตขึ้นทุกขั้นตอน ถึงขั้นรีวิว มันมีทั้ง research notes โค้ด และการให้เหตุผลก่อนหน้า
- System prompt เป็นแบบทั่วไป ปรับให้เหมาะกับแต่ละขั้นตอนไม่ได้
- ไม่มีอะไรทำงานขนานกัน

### ขั้นที่ 2: เอเจนต์เฉพาะทาง

ทีนี้แยกมัน แต่ละเอเจนต์ได้หนึ่งงาน:

```typescript
type SpecialistAgent = {
  name: string;
  systemPrompt: string;
  run: (input: string) => Promise<AgentResult>;
};

function createSpecialist(name: string, systemPrompt: string): SpecialistAgent {
  return {
    name,
    systemPrompt,
    run: async (input: string) => {
      const result = await fakeLLMCall(systemPrompt, input);
      return {
        content: result.output,
        tokensUsed: result.tokens,
        toolCalls: result.calls,
      };
    },
  };
}

const researcher = createSpecialist(
  "researcher",
  "You are a technical researcher. Read documentation, find patterns, and summarize findings. Output only the facts needed for implementation."
);

const coder = createSpecialist(
  "coder",
  "You are a senior TypeScript developer. Given requirements and research notes, write clean, tested code. Nothing else."
);

const reviewer = createSpecialist(
  "reviewer",
  "You are a code reviewer. Find bugs, security issues, and logic errors. Be specific. Cite line numbers."
);
```

ผู้เชี่ยวชาญแต่ละคนมี prompt ที่โฟกัส และได้ context window ที่สะอาด มีเฉพาะ input ที่ต้องใช้

### ขั้นที่ 3: ประสานงานผ่านข้อความ

เชื่อมผู้เชี่ยวชาญเข้าด้วยกันด้วยการส่งข้อความที่ชัดเจน:

```typescript
type AgentMessage = {
  from: string;
  to: string;
  content: string;
  timestamp: number;
};

async function multiAgentApproach(task: string): Promise<AgentResult> {
  const messages: AgentMessage[] = [];
  let totalTokens = 0;
  let totalToolCalls = 0;

  const researchResult = await researcher.run(task);
  messages.push({
    from: "researcher",
    to: "coder",
    content: researchResult.content,
    timestamp: Date.now(),
  });
  totalTokens += researchResult.tokensUsed;
  totalToolCalls += researchResult.toolCalls;

  const coderInput = messages
    .filter((m) => m.to === "coder")
    .map((m) => `[From ${m.from}]: ${m.content}`)
    .join("\n");

  const codeResult = await coder.run(coderInput);
  messages.push({
    from: "coder",
    to: "reviewer",
    content: codeResult.content,
    timestamp: Date.now(),
  });
  totalTokens += codeResult.tokensUsed;
  totalToolCalls += codeResult.toolCalls;

  const reviewerInput = messages
    .filter((m) => m.to === "reviewer")
    .map((m) => `[From ${m.from}]: ${m.content}`)
    .join("\n");

  const reviewResult = await reviewer.run(reviewerInput);
  messages.push({
    from: "reviewer",
    to: "orchestrator",
    content: reviewResult.content,
    timestamp: Date.now(),
  });
  totalTokens += reviewResult.tokensUsed;
  totalToolCalls += reviewResult.toolCalls;

  return {
    content: messages.map((m) => `[${m.from} -> ${m.to}]: ${m.content}`).join("\n\n"),
    tokensUsed: totalTokens,
    toolCalls: totalToolCalls,
  };
}
```

แต่ละเอเจนต์รับเฉพาะข้อความที่ส่งถึงมัน ไม่มีการปนเปื้อนของ context การอ่านเอกสาร 50k tokens ของ researcher จะไม่ไปอยู่ใน context ของ reviewer

### ขั้นที่ 4: เปรียบเทียบ

```typescript
async function compare() {
  const task = "Build a rate limiter middleware for an Express.js API";

  console.log("=== Single Agent ===");
  const single = await singleAgentApproach(task);
  console.log(`Tokens: ${single.tokensUsed}`);
  console.log(`Tool calls: ${single.toolCalls}`);

  console.log("\n=== Multi-Agent ===");
  const multi = await multiAgentApproach(task);
  console.log(`Tokens: ${multi.tokensUsed}`);
  console.log(`Tool calls: ${multi.toolCalls}`);
}
```

เวอร์ชัน multi-agent ใช้ tokens รวมมากกว่า (สามเอเจนต์ LLM call สามครั้งแยกกัน) แต่ context ของแต่ละเอเจนต์สะอาด คุณภาพของแต่ละขั้นตอนดีขึ้นเพราะ system prompt ถูกทำให้เฉพาะทาง

## นำไปใช้ (Use It)

บทเรียนนี้สร้าง prompt ที่นำกลับมาใช้ซ้ำได้สำหรับตัดสินใจว่าเมื่อไรควรไปทาง multi-agent ดูได้ที่ `outputs/prompt-multi-agent-decision.md`

## แบบฝึกหัด (Exercises)

1. เพิ่มผู้เชี่ยวชาญคนที่สี่: เอเจนต์ "tester" ที่รับโค้ดจาก coder และ feedback การรีวิวจาก reviewer แล้วเขียนเทสต์
2. ปรับ pipeline ให้ reviewer ส่ง feedback กลับไปยัง coder เพื่อทำ revision loop (สูงสุด 2 รอบ)
3. เปลี่ยน pipeline แบบ sequential ให้เป็น fan-out: รัน researcher และเอเจนต์ "requirements analyzer" พร้อมกัน แล้วรวม output ของทั้งสองก่อนส่งให้ coder

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายที่แท้จริง |
|------|----------------|----------------------|
| Swarm | "จิตใจรวมหมู่ของเอเจนต์ AI" | ชุดของเอเจนต์ระดับเดียวกันที่ใช้ shared state และไม่มีผู้นำที่ตายตัว พฤติกรรมเกิดขึ้นจากการโต้ตอบในระดับท้องถิ่น |
| Orchestrator | "เอเจนต์หัวหน้า" | เอเจนต์ที่มี tool สำหรับสร้างและจัดการเอเจนต์อื่น มันวางแผนและมอบหมายงาน แต่อาจไม่ได้ลงมือทำงานจริง |
| Coordinator | "ตำรวจจราจร" | ส่วนประกอบที่ไม่ใช่เอเจนต์ (มักเป็นแค่โค้ด ไม่ใช่ LLM) ที่ส่งข้อความระหว่างเอเจนต์ตามกฎ |
| Consensus | "เอเจนต์เห็นพ้องกัน" | โปรโตคอลที่เอเจนต์หลายตัวต้องบรรลุข้อตกลงก่อนดำเนินการต่อ ใช้เมื่อผลลัพธ์ที่ขัดแย้งกันต้องได้รับการแก้ไข |
| Emergent behavior | "เอเจนต์คิดหาทางได้เอง" | รูปแบบในระดับระบบที่เกิดจากการโต้ตอบของเอเจนต์ แต่ไม่ได้ถูกเขียนไว้อย่างชัดเจน อาจเป็นประโยชน์หรือเป็นโทษก็ได้ |
| Fan-out / fan-in | "Map-reduce สำหรับเอเจนต์" | การกระจายงานไปยังเอเจนต์ที่ทำงานขนานกัน (fan-out) แล้วรวมผลลัพธ์ (fan-in) |
| Message passing | "เอเจนต์คุยกัน" | กลไกการสื่อสารระหว่างเอเจนต์: ข้อมูลที่มีโครงสร้างซึ่งส่งจากเอเจนต์หนึ่งไปอีกตัว ทำหน้าที่แทนการใช้ context window ร่วมกัน |
## อ่านเพิ่มเติม (Further Reading)

- [ภาพรวมของสถาปัตยกรรม AI agent รูปแบบใหม่](https://arxiv.org/abs/2409.02977) - สำรวจรูปแบบ multi-agent
- [AutoGen: การเปิดใช้งานแอปพลิเคชัน LLM รุ่นถัดไป](https://arxiv.org/abs/2308.08155) - framework การสนทนาแบบ multi-agent ของ Microsoft
- [เอกสารประกอบ Claude Code subagents](https://docs.anthropic.com/en/docs/claude-code) - วิธีที่ Claude Code มอบหมายงานด้วย Task
- [เอกสารประกอบ CrewAI](https://docs.crewai.com/) - framework แบบ multi-agent ที่แบ่งตามบทบาท
