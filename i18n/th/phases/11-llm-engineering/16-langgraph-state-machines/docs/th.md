# เอเจนต์แบบ State Machine — กราฟ, โหนด, Checkpoint (Agent State Machines — Graphs, Nodes, Checkpoints)

> ReAct loop ที่เขียนด้วยมือคือ `while True` ส่วน loop เดียวกันที่เขียนเป็นกราฟแบบชัดเจนคือสิ่งที่คุณสามารถทำ checkpoint, interrupt, branch และ time-travel ผ่านได้ ตัวเอเจนต์ไม่ได้เปลี่ยนไป สิ่งที่เปลี่ยนคือ harness ที่อยู่รอบ ๆ มัน

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 11 · 09 (Function Calling), Phase 11 · 14 (Model Context Protocol)
**Time:** ~75 minutes

## ปัญหา (The Problem)

คุณ ship function-calling agent ออกไป มันทำงานได้ 3 turn แล้วก็มีบางอย่างพัง: โมเดลเรียก tool ที่ส่ง 500 กลับมา ผู้ใช้เปลี่ยนใจกลางคันระหว่างทำงาน หรือเอเจนต์ตัดสินใจคืนเงินให้ order โดยไม่มีมนุษย์อนุมัติ `while True:` loop นี้ไม่มี hook ใด ๆ คุณหยุดมันชั่วคราวไม่ได้ ย้อนกลับไปก่อนหน้าไม่ได้ และแตกกิ่งไปถามว่า "ถ้าโมเดลเลือก tool อีกตัวจะเป็นยังไง" ก็ทำไม่ได้ พอคุณ ship สิ่งนี้เกินระดับ demo เอเจนต์ก็กลายเป็นกล่องดำที่ก็คือทำงานได้หรือไม่ได้ และคุณไม่รู้ว่าทำไม

ขั้นต่อไปชัดเจนเมื่อคุณเห็นมัน เอเจนต์นั้นเป็น state machine อยู่แล้ว คือ system prompt บวก message history บวก tool call ที่ค้างอยู่ บวก action ถัดไป ให้ทำ state machine นี้ให้ชัดเจน: มีโหนดสำหรับ "โมเดลคิด," "tool ทำงาน," "มนุษย์อนุมัติ" และมี edge สำหรับการเปลี่ยนสถานะตามเงื่อนไขระหว่างโหนดเหล่านั้น เมื่อกราฟชัดเจนแล้ว harness จะได้สี่อย่างฟรี ๆ ได้แก่ checkpointing (บันทึก state ระหว่างขั้นตอน), interrupt (หยุดรอมนุษย์), streaming (สตรีม token และ event ระหว่างทาง) และ time-travel (ย้อนกลับไปยัง state ก่อนหน้าแล้วลอง branch อื่น)

reference implementation ของ abstraction นี้คือ LangGraph มันไม่ใช่ agent framework ในความหมายของ LangChain ("นี่คือ AgentExecutor ขอให้โชคดี") แต่เป็น graph runtime ที่มี state, persistence และ interrupt เป็นฟีเจอร์หลักตั้งแต่แรก loop ของเอเจนต์คือสิ่งที่คุณวาดขึ้นมา ไม่ใช่สิ่งที่คุณต้องเขียนด้วยมือ

## แนวคิด (The Concept)

![LangGraph StateGraph: nodes, edges, and the checkpointer](../assets/langgraph-stategraph.svg)

`StateGraph` มีสามส่วน

1. **State** คือ typed dict (TypedDict หรือ Pydantic model) ที่ไหลผ่านกราฟ ทุกโหนดได้รับ state ทั้งหมดและคืนการอัปเดตบางส่วนกลับมา ซึ่ง LangGraph จะ merge โดยใช้ *reducer* ของแต่ละ field `operator.add` ใช้กับ list ที่ควรสะสมค่า ส่วนค่าเริ่มต้นคือ overwrite
2. **Nodes** คือ Python function `state -> partial_state` แต่ละโหนดคือหนึ่งขั้นตอนแยกกัน เช่น "เรียกโมเดล," "รัน tool," "สรุป"
3. **Edges** คือการเปลี่ยนสถานะระหว่างโหนด static edge ไปยังที่เดียว ส่วน conditional edge รับ router function `state -> next_node_name` เพื่อให้กราฟแตกกิ่งตาม output ของโมเดลได้

คุณ compile กราฟ การ compile จะผูก topology, แนบ checkpointer (ไม่บังคับ แต่จำเป็นสำหรับ production) และคืน runnable กลับมา คุณ invoke โดยส่ง initial state และ `thread_id` ทุกขั้นตอนของการทำงานจะบันทึก checkpoint โดยใช้ `(thread_id, checkpoint_id)` เป็นคีย์

### พลังพิเศษทั้งสี่

**Checkpointing** ทุกการเปลี่ยนโหนดจะเขียน state ใหม่ลง store (in-memory สำหรับ test, Postgres/Redis/SQLite สำหรับ prod) เพื่อทำงานต่อ ให้เรียกกราฟอีกครั้งด้วย `thread_id` เดิม กราฟจะเริ่มต่อจากจุดที่หยุดไว้

**Interrupts** ใส่ `interrupt_before=["human_review"]` ให้โหนด แล้วการทำงานจะหยุดก่อนโหนดนั้นรัน state จะถูกเก็บไว้ API ของคุณตอบผู้ใช้ว่า "awaiting approval" คำขอถัดไปที่ส่งไปยัง `thread_id` เดิมพร้อม `Command(resume=...)` จะทำให้การทำงานดำเนินต่อ เอกสาร LangGraph ปัจจุบันยังอธิบาย `interrupt()` แบบ dynamic ที่วางไว้ในโหนดด้วย และเรียก in-memory saver ว่า `InMemorySaver` ส่วน `MemorySaver` ที่ใช้ด้านล่างคือคลาสเดียวกันภายใต้ชื่อเดิม

**Streaming** `graph.stream(state, mode="updates")` ส่ง state delta ออกมาเมื่อเกิดขึ้น `mode="messages"` สตรีม token ของ LLM ภายในโหนดโมเดล ส่วน `mode="values"` ส่ง snapshot ทั้งหมดออกมา คุณเลือกเองว่าจะแสดงอะไรบน UI

**Time-travel** `graph.get_state_history(thread_id)` คืน checkpoint log ทั้งหมด ส่ง `checkpoint_id` ก่อนหน้าใดก็ได้ไปยัง `graph.invoke` แล้วคุณจะแตกกิ่งจากจุดนั้น เหมาะมากทั้งสำหรับ debug ("ถ้าโมเดลเลือก tool B จะเป็นยังไง") และสำหรับ regression test ที่ replay trace จาก production

### Reducer คือหัวใจ

ทุก field ของ state มี reducer ค่าเริ่มต้นส่วนใหญ่ใช้ได้ดี คือค่าใหม่จะ overwrite ค่าเก่า แต่ message list ต้องใช้ `operator.add` เพื่อให้ message ใหม่ถูกต่อท้ายแทนที่จะเขียนทับ edge แบบขนานจะ merge การอัปเดตของตัวเองผ่าน reducer ถ้าสองโหนดอัปเดต `messages` พร้อมกันและคุณลืมใส่ `Annotated[list, add_messages]` โหนดที่สองจะชนะแบบเงียบ ๆ และคุณจะเสียไปครึ่งหนึ่งของ turn reducer คือสิ่งเดียวในไลบรารีนี้ที่ละเอียดอ่อนจริง ๆ ถ้าทำให้ถูกต้อง ส่วนที่เหลือก็ประกอบกันได้เอง

### ReAct graph ใน 4 โหนด

ReAct agent ระดับ production คือสี่โหนดและสอง edge:

1. `agent` เรียก LLM ด้วย message history ปัจจุบัน แล้วคืน assistant message (ซึ่งอาจมี tool_calls)
2. `tools` รัน tool_calls ทั้งหมดใน assistant message ล่าสุด แล้วต่อผลลัพธ์ของ tool เป็น tool message
3. conditional edge จาก `agent` ที่ส่งไป `tools` ถ้า message ล่าสุดมี tool_calls มิฉะนั้นส่งไป `END`
4. static edge จาก `tools` กลับไป `agent`

แค่นี้เอง คุณได้ ReAct loop เต็มรูปแบบ (Thought → Action → Observation → Thought → …) พร้อม checkpointing, interrupt และ streaming ในโค้ดราว 40 บรรทัด

### StateGraph กับ Send (fanout)

`Send(node_name, state)` ให้โหนดสั่ง subgraph หลายตัวทำงานขนานกันได้ ตัวอย่างเช่น เอเจนต์ตัดสินใจจะ query retriever สามตัวพร้อมกัน แต่ละ `Send` จะสร้างการทำงานขนานของโหนดเป้าหมาย แล้ว output ของทั้งหมดจะ merge ผ่าน reducer ของ state นี่คือวิธีที่ LangGraph แสดง orchestrator-workers pattern โดยไม่ต้องใช้ threading primitive

### Subgraph

compiled graph สามารถเป็นโหนดหนึ่งในอีกกราฟได้ กราฟด้านนอกจะเห็นเป็นโหนดเดียว ส่วนกราฟด้านในมี state และ checkpoint ของตัวเอง นี่คือวิธีที่ทีมสร้างเอเจนต์แบบ supervisor-worker: กราฟ supervisor จะส่ง intent ของผู้ใช้ไปยัง worker subgraph ของแต่ละโดเมน

```figure
l5-state-graph-ledger
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: state และ nodes

```python
from typing import Annotated, TypedDict
from langchain_core.messages import AnyMessage, HumanMessage, AIMessage
from langgraph.graph import StateGraph, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.memory import MemorySaver

class State(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]

def agent_node(state: State) -> dict:
    response = llm.invoke(state["messages"])
    return {"messages": [response]}

def should_continue(state: State) -> str:
    last = state["messages"][-1]
    return "tools" if getattr(last, "tool_calls", None) else END

tool_node = ToolNode(tools=[search_web, read_file])

graph = StateGraph(State)
graph.add_node("agent", agent_node)
graph.add_node("tools", tool_node)
graph.set_entry_point("agent")
graph.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
graph.add_edge("tools", "agent")

app = graph.compile(checkpointer=MemorySaver())
```

`add_messages` คือ reducer ที่ทำให้ message list สะสมค่าแทนที่จะ overwrite การลืมใส่มันคือ bug ที่พบบ่อยที่สุดของ LangGraph

### ขั้นที่ 2: รันด้วย thread

```python
config = {"configurable": {"thread_id": "user-42"}}
for event in app.stream(
    {"messages": [HumanMessage("find the Anthropic headquarters address")]},
    config,
    stream_mode="updates",
):
    print(event)
```

การอัปเดตแต่ละครั้งคือ dict `{node_name: state_delta}` frontend ของคุณสามารถสตรีมสิ่งเหล่านี้ไปยัง UI เพื่อให้ผู้ใช้เห็นว่า "agent กำลังคิด… กำลังเรียก search_web… ได้ผลลัพธ์… กำลังตอบ"

### ขั้นที่ 3: เพิ่ม human-in-the-loop interrupt

ทำเครื่องหมายโหนดเพื่อให้การทำงานหยุดก่อนที่โหนดนั้นจะรัน

```python
app = graph.compile(
    checkpointer=MemorySaver(),
    interrupt_before=["tools"],  # pause before every tool call
)

state = app.invoke({"messages": [HumanMessage("delete the production database")]}, config)
# state["__interrupt__"] is set. Inspect proposed tool calls.
# If approved:
from langgraph.types import Command
app.invoke(Command(resume=True), config)
# If denied: write a rejection message and resume
app.update_state(config, {"messages": [AIMessage("Blocked by human reviewer.")]})
```

state, checkpoint และ thread จะคงอยู่ผ่าน interrupt ไม่มีอะไรอยู่ใน memory ยกเว้นระหว่างที่กำลังทำงาน

### ขั้นที่ 4: time-travel เพื่อ debug

```python
history = list(app.get_state_history(config))
for snapshot in history:
    print(snapshot.values["messages"][-1].content[:80], snapshot.config)

# Fork from a prior checkpoint
target = history[3].config  # three steps back
for event in app.stream(None, target, stream_mode="values"):
    pass  # replay from that point forward
```

การส่ง `None` เป็น input จะ replay จาก checkpoint ที่ระบุ ส่วนการส่งค่าอื่นจะต่อค่านั้นเข้าไปเป็นการอัปเดต state ของ checkpoint นั้นก่อนจะทำงานต่อ วิธีนี้ช่วยให้คุณทำซ้ำ agent run ที่ผิดพลาดได้โดยไม่ต้องรัน conversation ทั้งหมดใหม่

### ขั้นที่ 5: เปลี่ยน checkpointer สำหรับ production

```python
from langgraph.checkpoint.postgres import PostgresSaver

with PostgresSaver.from_conn_string("postgresql://...") as checkpointer:
    checkpointer.setup()
    app = graph.compile(checkpointer=checkpointer)
```

มี SQLite, Redis และ Postgres มาให้แล้ว `MemorySaver` ใช้สำหรับ test เท่านั้น สิ่งที่ต้องคงอยู่ข้ามการรีสตาร์ตต้องใช้ store จริง

## ทักษะ (The Skill)

> คุณสร้างเอเจนต์เป็นกราฟ ไม่ใช่เป็น `while True` loop

ก่อนจะหยิบ LangGraph ขึ้นมา ให้ออกแบบภายใน 60 วินาทีก่อน:

1. **ตั้งชื่อโหนด** ทุกการตัดสินใจหรือ action ที่มี side effect แยกกันคือหนึ่งโหนด เช่น "agent คิด," "tool ทำงาน," "reviewer อนุมัติ," "response สตรีม" ถ้าคุณไม่สามารถไล่รายการโหนดได้ แปลว่างานยังไม่มีรูปแบบของเอเจนต์
2. **ประกาศ state** ใช้ TypedDict ขั้นต่ำ และมี reducer สำหรับทุก list field อย่ายัดทุกอย่างลงใน `messages` ให้ยก field เฉพาะงาน (เช่น `plan` ที่กำลังทำ, ตัวนับ `budget` หรือ list ของ `retrieved_docs`) ขึ้นมาไว้ระดับบนสุด
3. **วาด edge** ใช้ static edge เว้นแต่ขั้นถัดไปจะขึ้นกับ output ของโมเดล ทุก conditional edge ต้องมี router function ที่มีชื่อ branch กำกับ
4. **เลือก checkpointer ตั้งแต่ต้น** ใช้ `MemorySaver` สำหรับ test และ Postgres/Redis/SQLite สำหรับทุกอย่างอื่น อย่า ship โดยไม่มี เพราะถ้าไม่มี checkpointer ก็จะไม่มีการทำงานต่อ ไม่มี interrupt และไม่มี time-travel
5. **ตัดสินใจเรื่อง interrupt ก่อน tool ทำงาน ไม่ใช่หลังจากนั้น** การอนุมัติให้วางบน edge ที่เข้าไปยังโหนดที่มี side effect เพื่อให้ยกเลิกได้ก่อนเกิดความเสียหาย ส่วนการตรวจสอบให้วางบน edge ที่ออกจากโมเดล เพื่อปฏิเสธ call ที่ไม่ดีได้ในต้นทุนต่ำ
6. **สตรีมเป็นค่าเริ่มต้น** ใช้ `mode="updates"` สำหรับ UI, `mode="messages"` สำหรับ token-level streaming ภายในโหนดโมเดล และ `mode="values"` สำหรับ full snapshot ระหว่าง eval

ปฏิเสธที่จะ ship LangGraph agent ที่ไม่มี checkpointer ปฏิเสธที่จะ ship agent ที่ interrupt *หลัง* side effect เกิดขึ้นแล้ว และปฏิเสธที่จะ ship field `messages` โดยไม่มี `add_messages` เป็น reducer

## แบบฝึกหัด (Exercises)

1. **ง่าย** เขียน ReAct graph สี่โหนดข้างต้นพร้อม calculator tool และ web-search tool ตรวจสอบว่า `list(app.get_state_history(config))` คืน checkpoint อย่างน้อยสี่รายการสำหรับ conversation สองturn
2. **ปานกลาง** เพิ่มโหนด `planner` ที่รันก่อน `agent` และเขียน `plan: list[str]` แบบมีโครงสร้างลงใน state ให้ `agent` ทำเครื่องหมายขั้นตอนของแผนว่าเสร็จแล้ว ให้ test ล้มเหลวถ้า `plan` หายไปหลังการ resume จาก checkpoint (reducer ผิด)
3. **ยาก** สร้าง supervisor graph ที่ route ระหว่าง subgraph สามตัว (`researcher`, `writer`, `reviewer`) โดยใช้ `Send` แต่ละ subgraph มี state และ checkpointer ของตัวเอง เพิ่ม `interrupt_before=["writer"]` บนกราฟด้านนอก เพื่อให้มนุษย์อนุมัติ research brief ได้ ยืนยันว่า time-travel จาก checkpoint ก่อนหน้าจะรันซ้ำเฉพาะ branch ที่ถูกแตกกิ่งเท่านั้น
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|-----------------|-----------------------|
| StateGraph | "กราฟของ LangGraph" | ออบเจกต์ตัวสร้างที่คุณใช้เพิ่ม node และ edge ก่อนการ compile |
| Reducer | "วิธีที่ field รวมค่า" | ฟังก์ชัน `(old, new) -> merged` ที่ถูกนำไปใช้เมื่อ node คืนค่า update ให้ field นั้น ค่าเริ่มต้นคือ overwrite ส่วน `add_messages` จะ append แทน |
| Thread | "ID ของบทสนทนา" | สตริง `thread_id` ที่กำหนดขอบเขตของ checkpoint ทั้งหมดสำหรับหนึ่งเซสชัน |
| Checkpoint | "สถานะที่หยุดชั่วคราว" | snapshot ของ state ทั้งกราฟที่ถูกบันทึกถาวรหลังการเปลี่ยน node โดยใช้ `(thread_id, checkpoint_id)` เป็นคีย์ |
| Interrupt | "หยุดรอมนุษย์" | `interrupt_before` / `interrupt_after` หยุดการทำงานที่ขอบของ node; resume ด้วย `Command(resume=...)` |
| Time-travel | "แยกสาขาจากขั้นตอนก่อนหน้า" | `graph.invoke(None, config_with_old_checkpoint_id)` เล่นซ้ำจาก checkpoint นั้นไปข้างหน้า |
| Send | "กระจายงานไปยัง subgraph แบบขนาน" | constructor ที่ node สามารถคืนค่าเพื่อสร้าง execution แบบขนาน N ตัวของ node เป้าหมาย |
| Subgraph | "กราฟที่ compile แล้วเป็น node" | StateGraph ที่ compile แล้วซึ่งถูกใช้เป็น node ในกราฟอื่น โดยยังคงขอบเขต state ของตัวเองไว้ |

## อ่านเพิ่มเติม (Further Reading)

- [LangGraph documentation](https://langchain-ai.github.io/langgraph/) — เอกสารอ้างอิงหลักสำหรับ StateGraph, reducer, checkpointer และ interrupt
- [LangGraph concepts: state, reducers, checkpointers](https://langchain-ai.github.io/langgraph/concepts/low_level/) — โมเดลความเข้าใจที่บทเรียนนี้ใช้ อ้างอิงจากแหล่งต้นฉบับโดยตรง
- [LangGraph Persistence and Checkpoints](https://langchain-ai.github.io/langgraph/concepts/persistence/) — รายละเอียดเกี่ยวกับ store อย่าง Postgres/SQLite/Redis, checkpoint namespace และ thread ID
- [LangGraph Human-in-the-loop](https://langchain-ai.github.io/langgraph/concepts/human_in_the_loop/) — `interrupt_before`, `interrupt_after`, `Command(resume=...)` และ pattern การแก้ไข state
- [Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models" (ICLR 2023)](https://arxiv.org/abs/2210.03629) — pattern ที่ agent ของ LangGraph ทุกตัวใช้ อ่านเพื่อทำความเข้าใจเหตุผลของ reasoning trace
- [Anthropic — Building effective agents (Dec 2024)](https://www.anthropic.com/research/building-effective-agents) — รูปแบบกราฟ (chain, router, orchestrator-workers, evaluator-optimizer) ที่ควรเลือกและเหมาะกับเมื่อใด
- Phase 11 · 09 (Function Calling) — primitive การเรียก tool ที่ node ของ agent ใน LangGraph ทุกตัวนำมาใช้ซ้ำ
- Phase 11 · 14 (Model Context Protocol) — การค้นหา external tool ที่เสียบเข้ากับ LangGraph `ToolNode` ผ่าน MCP adapter
- Phase 11 · 17 (Agent framework tradeoffs) — เมื่อใดควรเลือก LangGraph แทน CrewAI, AutoGen หรือ Agno
