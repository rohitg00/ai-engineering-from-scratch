# โปรโตคอลการสื่อสาร (Communication Protocols)

> เอเจนต์ที่พูดภาษาเดียวกันไม่ได้ไม่ใช่ทีม พวกมันก็แค่คนแปลกหน้าที่ตะโกนใส่ความว่างเปล่า

**Type:** Build
**Languages:** TypeScript
**Prerequisites:** Phase 14 (Agent Engineering), Lesson 16.01 (Why Multi-Agent)
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียนการค้นหาและเรียกใช้เครื่องมือของ MCP เพื่อให้เอเจนต์ใช้เครื่องมือที่เซิร์ฟเวอร์ภายนอกเปิดให้ใช้งานได้
- สร้าง agent card และ task endpoint ของ A2A ที่ให้เอเจนต์หนึ่งมอบหมายงานให้อีกเอเจนต์ผ่าน HTTP ได้
- เปรียบเทียบ MCP (การเข้าถึงเครื่องมือ), A2A (การทำงานระหว่างเอเจนต์), ACP (การตรวจสอบระดับองค์กร) และ ANP (ความเชื่อถือแบบกระจายศูนย์) และอธิบายว่าโปรโตคอลไหนแก้ปัญหาอะไร
- เชื่อมหลายโปรโตคอลเข้าด้วยกันในระบบเดียว โดยเอเจนต์ค้นหาเครื่องมือผ่าน MCP และมอบหมายงานผ่าน A2A

## ปัญหา (The Problem)

คุณแยกระบบออกเป็นหลายเอเจนต์ เช่น นักวิจัย โค้ดเดอร์ และผู้รีวิว แต่ละตัวทำหน้าที่ของตัวเองได้ดีมาก แต่ตอนนี้คุณต้องการให้พวกมันคุยกันได้จริง ๆ

วิธีแรกที่คุณนึกถึงนั้นชัดเจนอยู่แล้ว คือส่งสตริงต่อ ๆ กันไป นักวิจัยคืนข้อความก้อนหนึ่ง โค้ดเดอร์ก็พยายามแยกความหมายจากมันตามที่ทำได้ วิธีนี้ใช้ได้จนกว่าโค้ดเดอร์จะตีความสรุปงานวิจัยผิด หรือสองเอเจนต์รอกันจนติดตาย หรือคุณต้องการให้เอเจนต์ที่ทีมต่าง ๆ สร้างขึ้นทำงานร่วมกัน พอถึงจุดนั้น "แค่ส่งสตริง" ก็พังลงทันที

นี่คือปัญหาของโปรโตคอลการสื่อสาร หากไม่มีข้อตกลงร่วมกันว่าเอเจนต์จะแลกเปลี่ยนข้อมูลกันอย่างไร ระบบหลายเอเจนต์ก็จะเปราะบาง ตรวจสอบไม่ได้ และขยายเกินกว่าเอเจนต์ไม่กี่ตัวที่คุณเขียนขึ้นเองได้ยาก

ระบบนิเวศของ AI ตอบสนองด้วยโปรโตคอลสี่ตัว โดยแต่ละตัวแก้ปัญหาคนละส่วน:

- **MCP** สำหรับการเข้าถึงเครื่องมือ
- **A2A** สำหรับการทำงานร่วมกันระหว่างเอเจนต์
- **ACP** สำหรับการตรวจสอบได้ระดับองค์กร
- **ANP** สำหรับตัวตนและความเชื่อถือแบบกระจายศูนย์

บทเรียนนี้จะลงลึกมาก คุณจะได้อ่านรูปแบบข้อมูลที่ใช้จริงจากสเปคของแต่ละโปรโตคอล เขียนการทำงานที่ใช้ได้จริง และเชื่อมทั้งสี่ตัวเข้าเป็นระบบเดียวกัน
## แนวคิด (The Concept)

### ภาพรวมของโปรโตคอล

ลองคิดว่าโปรโตคอลทั้งสี่นี้เป็นชั้นต่างๆ โดยแต่ละชั้นตอบคำถามคนละข้อ:

```mermaid
flowchart TD
  ANP["ANP — How do agents trust strangers?<br/>Decentralized identity (DID), E2EE, meta-protocol"]
  A2A["A2A — How do agents collaborate on goals?<br/>Agent Cards, task lifecycle, streaming, negotiation"]
  ACP["ACP — How do agents talk in auditable systems?<br/>Runs, trajectory metadata, session continuity"]
  MCP["MCP — How does an agent use a tool?<br/>Tool discovery, execution, context sharing"]

  style ANP fill:#f3e8ff,stroke:#7c3aed
  style A2A fill:#dbeafe,stroke:#2563eb
  style ACP fill:#fef3c7,stroke:#d97706
  style MCP fill:#d1fae5,stroke:#059669
```

โปรโตคอลเหล่านี้ไม่ได้แข่งขันกัน แต่แก้ปัญหาต่างกันในระดับที่ต่างกัน

### MCP (ทบทวน)

MCP ถูกอธิบายอย่างละเอียดใน Phase 13 ขอทบทวนสั้นๆ: MCP กำหนดมาตรฐานการเชื่อมต่อของ LLM กับเครื่องมือภายนอกและแหล่งข้อมูล เป็นโปรโตคอลแบบ **client-server** ที่ agent (client) ค้นหาและเรียกใช้เครื่องมือที่ server เปิดให้ใช้

```mermaid
sequenceDiagram
    participant Agent as Agent (client)
    participant MCP1 as MCP Server<br/>(database, API, files)

    Agent->>MCP1: list tools
    MCP1-->>Agent: tool definitions
    Agent->>MCP1: call tool X
    MCP1-->>Agent: result
```

MCP คือการสื่อสารแบบ **agent-to-tool** มันไม่ได้ช่วยให้ agent คุยกันเอง

### A2A (Agent2Agent Protocol)

**สร้างโดย:** Google (ปัจจุบันอยู่ภายใต้ Linux Foundation ในชื่อ `lf.a2a.v1`)
**เวอร์ชันของ spec:** 1.0.1
**ปัญหา:** autonomous agent จะร่วมมือกัน เจรจา และมอบหมายงานให้กันได้อย่างไร

A2A คือโปรโตคอลสำหรับ **การร่วมมือกันแบบ peer-to-peer ระหว่าง agent** ถ้า MCP เชื่อม agent เข้ากับเครื่องมือ A2A ก็เชื่อม agent เข้ากับ agent อื่น แต่ละ agent จะเผยแพร่ **Agent Card** ไว้ที่ URL มาตรฐาน แล้ว agent อื่นก็ค้นพบ เจรจา และมอบหมายงานให้ agent นั้นได้

#### A2A ทำงานอย่างไร

```mermaid
sequenceDiagram
    participant Client as Client Agent
    participant Remote as Remote Agent

    Client->>Remote: GET /.well-known/agent-card.json
    Remote-->>Client: Agent Card (skills, modes, security)

    Client->>Remote: POST /message:send (returnImmediately)
    Remote-->>Client: Task (TASK_STATE_SUBMITTED or TASK_STATE_WORKING)

    alt Polling
        Client->>Remote: GET /tasks/{id}
        Remote-->>Client: Task status + artifacts
    else Streaming
        Client->>Remote: POST /message:stream
        Remote-->>Client: SSE: statusUpdate
        Remote-->>Client: SSE: artifactUpdate
        Remote-->>Client: SSE: statusUpdate TASK_STATE_COMPLETED, stream closes
    end
```

#### Agent Card ของจริง

นี่คือหน้าตาของ A2A Agent Card ที่ใช้งานจริง ซึ่งให้บริการที่ `GET /.well-known/agent-card.json`:

```json
{
  "name": "Research Agent",
  "description": "Searches documentation and summarizes findings",
  "version": "1.0.0",
  "supportedInterfaces": [
    {
      "url": "https://research-agent.example.com/a2a/v1",
      "protocolBinding": "JSONRPC",
      "protocolVersion": "1.0"
    },
    {
      "url": "https://research-agent.example.com/a2a/rest",
      "protocolBinding": "HTTP+JSON",
      "protocolVersion": "1.0"
    }
  ],
  "provider": {
    "organization": "Your Company",
    "url": "https://example.com"
  },
  "capabilities": {
    "streaming": true,
    "pushNotifications": false
  },
  "defaultInputModes": ["text/plain", "application/json"],
  "defaultOutputModes": ["text/plain", "application/json"],
  "skills": [
    {
      "id": "web-research",
      "name": "Web Research",
      "description": "Searches the web and synthesizes findings",
      "tags": ["research", "search", "summarization"],
      "examples": ["Research the latest changes in React 19"]
    },
    {
      "id": "doc-analysis",
      "name": "Documentation Analysis",
      "description": "Reads and analyzes technical documentation",
      "tags": ["docs", "analysis"],
      "inputModes": ["text/plain", "application/pdf"],
      "outputModes": ["application/json"]
    }
  ],
  "securitySchemes": {
    "bearer": {
      "httpAuthSecurityScheme": {
        "scheme": "Bearer",
        "bearerFormat": "JWT"
      }
    }
  },
  "securityRequirements": [{ "schemes": { "bearer": { "list": [] } } }]
}
```

สิ่งที่ควรสังเกต:
- **Skills** คือสิ่งที่ agent ทำได้ แต่ละ skill มี ID, tags และ MIME type ของ input/output ที่รองรับ นี่คือวิธีที่ client agent ใช้ตัดสินว่า remote agent นี้จัดการคำขอของตนได้หรือไม่
- **supportedInterfaces** ระบุ protocol binding หลายแบบ agent เดียวสามารถพูดได้ทั้ง JSON-RPC, REST และ gRPC พร้อมกัน
- **Security** ถูกฝังอยู่ใน card: `securitySchemes` ระบุแต่ละ scheme และ `securityRequirements` บอกว่า scheme ไหนใช้ได้จริง client จึงรู้ว่าต้องใช้ auth แบบใดก่อนส่งคำขอแม้แต่ครั้งเดียว

#### วงจรชีวิตของ Task

Task คือหน่วยงานหลักใน A2A มันเคลื่อนผ่านสถานะที่กำหนดไว้ (ไดอะแกรมไม่แสดงคำนำหน้า `TASK_STATE_` ที่ทุกสถานะมีบน wire):

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED
    SUBMITTED --> WORKING
    WORKING --> INPUT_REQUIRED: needs more info
    INPUT_REQUIRED --> WORKING: client sends data
    WORKING --> COMPLETED: success
    WORKING --> FAILED: error
    WORKING --> CANCELED: client cancels
    SUBMITTED --> REJECTED: agent declines

    COMPLETED --> [*]
    FAILED --> [*]
    CANCELED --> [*]
    REJECTED --> [*]

    note right of COMPLETED
        Terminal states are immutable.
        Follow-ups create new tasks
        within the same contextId.
    end note
```

สถานะทั้ง 8 (spec ยังกำหนด `UNSPECIFIED` เป็น sentinel ซึ่งไม่ได้แสดงไว้ที่นี่):

| สถานะ | Terminal? | ความหมาย |
|---|---|---|
| `TASK_STATE_SUBMITTED` | ไม่ | รับทราบแล้ว แต่ยังไม่เริ่มประมวลผล |
| `TASK_STATE_WORKING` | ไม่ | กำลังประมวลผลอยู่ |
| `TASK_STATE_INPUT_REQUIRED` | ไม่ | Agent ต้องการข้อมูลเพิ่มเติมจาก client |
| `TASK_STATE_AUTH_REQUIRED` | ไม่ | ต้องยืนยันตัวตนก่อน |
| `TASK_STATE_COMPLETED` | ใช่ | เสร็จสมบูรณ์สำเร็จ |
| `TASK_STATE_FAILED` | ใช่ | เสร็จสิ้นด้วยข้อผิดพลาด |
| `TASK_STATE_CANCELED` | ใช่ | ยกเลิกก่อนเสร็จ |
| `TASK_STATE_REJECTED` | ใช่ | Agent ปฏิเสธงานนี้ |

เมื่อ task ถึงสถานะ terminal แล้ว มันจะเปลี่ยนแปลงไม่ได้ ไม่มีข้อความเพิ่มเติม การตามคำถามต่อจะสร้าง task ใหม่ภายใต้ `contextId` เดียวกัน

#### รูปแบบบน Wire

A2A ใช้ JSON-RPC 2.0 นี่คือหน้าตาของการแลกเปลี่ยนข้อความจริง:

**Client ส่งข้อความ:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "SendMessage",
  "params": {
    "message": {
      "messageId": "msg-001",
      "role": "ROLE_USER",
      "parts": [{ "text": "Research React 19 compiler features" }]
    },
    "configuration": {
      "acceptedOutputModes": ["text/plain", "application/json"],
      "historyLength": 10
    }
  }
}
```

**Agent ตอบกลับด้วย task:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "task": {
      "id": "task-abc-123",
      "contextId": "ctx-xyz-789",
      "status": {
        "state": "TASK_STATE_COMPLETED",
        "timestamp": "2026-03-27T10:30:00Z"
      },
      "artifacts": [
        {
          "artifactId": "art-001",
          "name": "research-results",
          "parts": [{
            "data": {
              "findings": [
                "React 19 compiler auto-memoizes components",
                "No more manual useMemo/useCallback needed",
                "Compiler runs at build time, not runtime"
              ]
            },
            "mediaType": "application/json"
          }]
        }
      ]
    }
  }
}
```

**Streaming ผ่าน SSE:**
```text
POST /message:stream HTTP/1.1
Content-Type: application/a2a+json
A2A-Version: 1.0

data: {"task":{"id":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_WORKING"}}}

data: {"statusUpdate":{"taskId":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_WORKING","message":{"messageId":"msg-002","role":"ROLE_AGENT","parts":[{"text":"Searching documentation..."}]}}}}

data: {"artifactUpdate":{"taskId":"task-123","contextId":"ctx-123","artifact":{"artifactId":"art-1","parts":[{"text":"partial findings..."}]},"append":true,"lastChunk":false}}

data: {"statusUpdate":{"taskId":"task-123","contextId":"ctx-123","status":{"state":"TASK_STATE_COMPLETED"}}}
```

### ACP (Agent Communication Protocol)

**สร้างโดย:** IBM / BeeAI
**เวอร์ชันของ spec:** 0.2.0 (OpenAPI 3.1.1)
**สถานะ:** กำลังรวมเข้ากับ A2A ภายใต้ Linux Foundation
**ปัญหา:** agent จะสื่อสารกันอย่างไรให้ตรวจสอบได้ครบถ้วน ต่อเนื่องข้ามเซสชัน และติดตาม trajectory ได้

ACP คือ **โปรโตคอลระดับองค์กร** ต่างจากที่สรุปกันหลายแห่ง ACP **ไม่ได้** ใช้ JSON-LD มันคือ REST/JSON API ที่ตรงไปตรงมา นิยามผ่าน OpenAPI สิ่งที่ทำให้ ACP โดดเด่นคือ **TrajectoryMetadata**: ทุกคำตอบของ agent สามารถมี log ละเอียดของขั้นตอนการให้เหตุผลและการเรียกเครื่องมือที่สร้างคำตอบนั้นได้

```mermaid
sequenceDiagram
    participant Client
    participant ACP as ACP Agent
    participant Audit as Audit Log

    Client->>ACP: POST /runs (mode: sync)
    ACP->>ACP: Process request...
    ACP->>Audit: Log trajectory:<br/>reasoning + tool calls
    ACP-->>Client: Response + TrajectoryMetadata
    Note over Audit: Every step recorded:<br/>tool_name, tool_input,<br/>tool_output, reasoning
```

#### การค้นหา Agent ใน ACP

ACP นิยามวิธีการค้นหาไว้ 4 แบบ:

```mermaid
graph LR
    A[Agent Discovery] --> B["Runtime<br/>GET /agents"]
    A --> C["Open<br/>.well-known/agent.yml"]
    A --> D["Registry<br/>Centralized catalog"]
    A --> E["Embedded<br/>Container labels"]

    style B fill:#dbeafe,stroke:#2563eb
    style C fill:#d1fae5,stroke:#059669
    style D fill:#fef3c7,stroke:#d97706
    style E fill:#f3e8ff,stroke:#7c3aed
```

**AgentManifest** ง่ายกว่า Agent Card ของ A2A:

```json
{
  "name": "summarizer",
  "description": "Summarizes documents with source citations",
  "input_content_types": ["text/plain", "application/pdf"],
  "output_content_types": ["text/plain", "application/json"],
  "metadata": {
    "tags": ["summarization", "RAG"],
    "framework": "BeeAI",
    "capabilities": [
      {
        "name": "Document Summarization",
        "description": "Condenses long documents into key points"
      }
    ],
    "recommended_models": ["llama3.3:70b-instruct-fp16"],
    "license": "Apache-2.0",
    "programming_language": "Python"
  }
}
```

#### วงจรชีวิตของ Run

ACP ใช้คำว่า "Run" แทน "Task" Run คือการทำงานของ agent มี 3 โหมด:

| โหมด | พฤติกรรม |
|---|---|
| `sync` | Blocking คำตอบมีผลลัพธ์สมบูรณ์ |
| `async` | ตอบกลับ 202 ทันที แล้ว poll `GET /runs/{id}` เพื่อดูสถานะ |
| `stream` | SSE stream เหตุการณ์จะถูกส่งออกมาขณะ agent ทำงาน |

```mermaid
stateDiagram-v2
    [*] --> created
    created --> in_progress
    in_progress --> completed: success
    in_progress --> failed: error
    in_progress --> awaiting: needs input
    awaiting --> in_progress: client resumes
    in_progress --> cancelling: cancel request
    cancelling --> cancelled

    completed --> [*]
    failed --> [*]
    cancelled --> [*]
```

#### TrajectoryMetadata (ร่องรอยการตรวจสอบ)

นี่คือจุดเด่นหลักของ ACP ทุก message part สามารถมี metadata ที่แสดงอย่างชัดเจนว่า agent ทำอะไรไปบ้าง:

```json
{
  "role": "agent/researcher",
  "parts": [
    {
      "content_type": "text/plain",
      "content": "The weather in San Francisco is 72F and sunny.",
      "metadata": {
        "kind": "trajectory",
        "message": "I need to check the weather for this location",
        "tool_name": "weather_api",
        "tool_input": { "location": "San Francisco, CA" },
        "tool_output": { "temperature": 72, "condition": "sunny" }
      }
    }
  ]
}
```

สำหรับอุตสาหกรรมที่มีกฎระเบียบ สิ่งนี้มีค่ามาก ทุกคำตอบมาพร้อมห่วงโซ่การให้เหตุผลที่พิสูจน์ได้ว่าเครื่องมือใดถูกเรียก ใช้ input อะไร และได้ output อะไรกลับมา ไม่มี black box

ACP ยังรองรับ **CitationMetadata** สำหรับการระบุแหล่งที่มาของข้อมูล:

```json
{
  "kind": "citation",
  "start_index": 0,
  "end_index": 47,
  "url": "https://weather.gov/sf",
  "title": "NWS San Francisco Forecast"
}
```

### ANP (Agent Network Protocol)

**สร้างโดย:** ชุมชน open-source (ก่อตั้งโดย GaoWei Chang)
**Repo:** [github.com/agent-network-protocol/AgentNetworkProtocol](https://github.com/agent-network-protocol/AgentNetworkProtocol)
**ปัญหา:** agent จากต่างองค์กรจะเชื่อใจกันได้อย่างไรโดยไม่มี authority กลาง

ANP คือ **โปรโตคอลตัวตนแบบกระจายศูนย์** มันสร้างความเชื่อใจด้วย W3C Decentralized Identifiers (DIDs) และการเข้ารหัสแบบ end-to-end ต่างจาก A2A ที่ค้นพบ agent ผ่าน endpoint ที่รู้จัก ANP ให้ agent พิสูจน์ตัวตนด้วยการเข้ารหัสได้

ANP มีสามชั้น:

```mermaid
graph TB
    subgraph Layer3["Layer 3: Application Protocol"]
        AD[Agent Description Documents]
        DISC[Discovery endpoints]
    end
    subgraph Layer2["Layer 2: Meta-Protocol"]
        NEG[AI-powered protocol negotiation]
        CODE[Dynamic code generation]
    end
    subgraph Layer1["Layer 1: Identity & Secure Communication"]
        DID["did:wba (W3C DID)"]
        HPKE[HPKE E2EE - RFC 9180]
        SIG[Signature verification]
    end

    Layer3 --> Layer2
    Layer2 --> Layer1

    style Layer1 fill:#d1fae5,stroke:#059669
    style Layer2 fill:#dbeafe,stroke:#2563eb
    style Layer3 fill:#f3e8ff,stroke:#7c3aed
```

#### DID Documents (โครงสร้างจริง)

ANP ใช้ DID method แบบกำหนดเองชื่อ `did:wba` (Web-Based Agent) DID `did:wba:example.com:user:alice` resolve ไปเป็น `https://example.com/user/alice/did.json`:

```json
{
  "@context": [
    "https://www.w3.org/ns/did/v1",
    "https://w3id.org/security/suites/jws-2020/v1",
    "https://w3id.org/security/suites/secp256k1-2019/v1"
  ],
  "id": "did:wba:example.com:user:alice",
  "verificationMethod": [
    {
      "id": "did:wba:example.com:user:alice#key-1",
      "type": "EcdsaSecp256k1VerificationKey2019",
      "controller": "did:wba:example.com:user:alice",
      "publicKeyJwk": {
        "crv": "secp256k1",
        "x": "NtngWpJUr-rlNNbs0u-Aa8e16OwSJu6UiFf0Rdo1oJ4",
        "y": "qN1jKupJlFsPFc1UkWinqljv4YE0mq_Ickwnjgasvmo",
        "kty": "EC"
      }
    },
    {
      "id": "did:wba:example.com:user:alice#key-x25519-1",
      "type": "X25519KeyAgreementKey2019",
      "controller": "did:wba:example.com:user:alice",
      "publicKeyMultibase": "z9hFgmPVfmBZwRvFEyniQDBkz9LmV7gDEqytWyGZLmDXE"
    }
  ],
  "authentication": [
    "did:wba:example.com:user:alice#key-1"
  ],
  "keyAgreement": [
    "did:wba:example.com:user:alice#key-x25519-1"
  ],
  "humanAuthorization": [
    "did:wba:example.com:user:alice#key-1"
  ],
  "service": [
    {
      "id": "did:wba:example.com:user:alice#agent-description",
      "type": "AgentDescription",
      "serviceEndpoint": "https://example.com/agents/alice/ad.json"
    }
  ]
}
```

สิ่งที่ควรสังเกต:
- **การแยกคีย์** ถูกบังคับใช้ คีย์สำหรับการลงลายมือชื่อ (secp256k1) แยกจากคีย์สำหรับการเข้ารหัส (X25519)
- **`humanAuthorization`** เป็นของเฉพาะ ANP คีย์เหล่านี้ต้องได้รับการอนุมัติจากมนุษย์อย่างชัดเจน (biometric, password, HSM) ก่อนใช้งาน การดำเนินการที่มีความเสี่ยงสูง เช่น การโอนเงิน ต้องผ่านเส้นทางนี้
- คีย์ **`keyAgreement`** ใช้สำหรับการเข้ารหัสแบบ end-to-end ด้วย HPKE (RFC 9180)
- ส่วน **service** เชื่อมไปยังเอกสาร Agent Description

#### การทำงานของความเชื่อใจใน ANP

ANP **ไม่ได้** ใช้ web-of-trust หรือกราฟการรับรอง ความเชื่อใจเป็นแบบทวิภาคีและถูกตรวจสอบในทุกการโต้ตอบ:

```mermaid
sequenceDiagram
    participant A as Agent A
    participant Domain as Agent A's Domain
    participant B as Agent B

    A->>B: HTTP request + DID + signature
    B->>Domain: Fetch DID document (HTTPS)
    Domain-->>B: DID document + public key
    B->>B: Verify signature with public key
    B-->>A: Issue access token
    A->>B: Subsequent requests use token
    Note over A,B: Trust = TLS domain verification<br/>+ DID signature verification<br/>+ Principle of least trust
```

ความเชื่อใจมาจากสามแหล่ง:
1. **Domain-level TLS** ตรวจสอบโฮสต์ของ DID document
2. **ลายมือชื่อเชิงรหัสของ DID** ตรวจสอบตัวตนของ agent
3. **Principle of least trust** ให้สิทธิ์ขั้นต่ำเท่าที่จำเป็นเท่านั้น

ไม่มีการกระจายความเชื่อใจแบบ gossip หรือการให้คะแนนแบบ PageRank คุณตรวจสอบแต่ละ agent ได้โดยตรงผ่าน DID ของมัน

#### การเจรจาระดับ Meta-Protocol

นี่คือฟีเจอร์ที่แปลกใหม่ที่สุดของ ANP เมื่อ agent สองตัวจากต่าง ecosystem พบกัน มันไม่จำเป็นต้องมีรูปแบบข้อมูลที่ตกลงกันไว้ล่วงหน้า พวกมันเจรจากันด้วยภาษาธรรมชาติ:

```json
{
  "action": "protocolNegotiation",
  "sequenceId": 0,
  "candidateProtocols": "I can communicate using:\n1. JSON-RPC with hotel booking schema\n2. REST with OpenAPI 3.1 spec\n3. Natural language over HTTP",
  "modificationSummary": "Initial proposal",
  "status": "negotiating"
}
```

```mermaid
sequenceDiagram
    participant A as Agent A
    participant B as Agent B

    A->>B: protocolNegotiation (candidateProtocols)
    B->>A: protocolNegotiation (counter-proposal)
    A->>B: protocolNegotiation (accepted)
    Note over A,B: Agents dynamically generate code<br/>to handle the agreed format.<br/>Max 10 rounds, then timeout.
```

Agent จะโต้ตอบกันไปมา (สูงสุด 10 รอบ) จนตกลงรูปแบบข้อมูลได้ จากนั้นจึงสร้างโค้ดขึ้นมาแบบไดนามิกเพื่อจัดการรูปแบบนั้น สถานะที่เป็นไปได้: `negotiating`, `rejected`, `accepted`, `timeout`

นั่นหมายความว่า agent สองตัวที่ไม่เคยเห็นกันมาก่อนสามารถหาวิธีสื่อสารกันได้ โดยไม่มีใครต้องกำหนด schema ร่วมไว้ล่วงหน้า

### การเปรียบเทียบ (ฉบับแก้ไข)

| | MCP | A2A | ACP | ANP |
|---|---|---|---|---|
| **สร้างโดย** | Anthropic | Google / Linux Foundation | IBM / BeeAI | ชุมชน |
| **รูปแบบ spec** | JSON-RPC | JSON-RPC / REST / gRPC | OpenAPI 3.1 (REST) | JSON-RPC |
| **การใช้งานหลัก** | Agent สู่ Tool | Agent สู่ Agent | Agent สู่ Agent | Agent สู่ Agent |
| **Discovery** | การแสดงรายการ tool | `/.well-known/agent-card.json` | `GET /agents`, `/.well-known/agent.yml` | `/.well-known/agent-descriptions`, DID service endpoints |
| **Identity** | โดยนัย (local) | Security schemes (OAuth, mTLS) | ระดับ server | W3C DID (`did:wba`) พร้อม E2EE |
| **Audit trail** | ไม่มี | พื้นฐาน (ประวัติ task) | TrajectoryMetadata (tool calls, reasoning) | ไม่ได้ระบุอย่างเป็นทางการ |
| **State machine** | ไม่มี | 9 สถานะของ task | 7 สถานะของ run | ไม่มี |
| **Streaming** | ไม่มี | SSE | SSE | ไม่ขึ้นกับ transport |
| **ฟีเจอร์เด่น** | Tool schemas | Agent Cards + Skills | Trajectory audit trail | การเจรจาระดับ meta-protocol |
| **เหมาะที่สุดสำหรับ** | Tools และข้อมูล | การร่วมมือแบบไดนามิก | อุตสาหกรรมที่มีกฎระเบียบ | ความเชื่อใจข้ามองค์กร |
| **สถานะ** | Stable | Stable (v1.0) | กำลังรวมเข้ากับ A2A | อยู่ระหว่างการพัฒนาอย่างต่อเนื่อง |

### การทำงานร่วมกัน

โปรโตคอลเหล่านี้ไม่ได้แยกขาดจากกัน ระบบองค์กรจริงมักใช้หลายตัวพร้อมกัน:

```mermaid
graph TB
    subgraph org["Your Organization"]
        RA[Research Agent] <-->|A2A| CA[Coding Agent]
        RA -->|MCP| SS[Search Server]
        CA -->|MCP| GS[GitHub Server]
        AUDIT["All agent responses carry<br/>ACP TrajectoryMetadata"]
    end

    subgraph ext["External (DID verified via ANP)"]
        EA[External Agent]
        PA[Partner Agent]
    end

    RA <-->|ANP + A2A| EA
    CA <-->|ANP + A2A| PA

    style org fill:#f8fafc,stroke:#334155
    style ext fill:#fef2f2,stroke:#991b1b
    style AUDIT fill:#fef3c7,stroke:#d97706
```

- **MCP** เชื่อมแต่ละ agent เข้ากับเครื่องมือของมัน
- **A2A** จัดการการร่วมมือระหว่าง agent (ทั้งภายในและภายนอก)
- **ACP** ห่อคำตอบด้วย trajectory metadata เพื่อให้ตรวจสอบได้
- **ANP** ให้การยืนยันตัวตนสำหรับ agent ที่คุณไม่ได้ควบคุม

```figure
swarm-message-bus
```
## ลงมือสร้าง (Build It)

### ขั้นที่ 1: ประเภท Message หลัก

ระบบ multi-agent ทุกระบบเริ่มจากรูปแบบ message เรากำหนด type ที่ตรงกับสิ่งที่โปรโตคอลจริงใช้:

```typescript
import crypto from "node:crypto";

type MessageRole = "ROLE_USER" | "ROLE_AGENT";

type MessagePart =
  | { text: string }
  | { data: unknown; mediaType: string }
  | { url: string; filename: string; mediaType: string };

type TrajectoryEntry = {
  reasoning: string;
  toolName?: string;
  toolInput?: unknown;
  toolOutput?: unknown;
  timestamp: number;
};

type AgentMessage = {
  id: string;
  role: MessageRole;
  parts: MessagePart[];
  trajectory?: TrajectoryEntry[];
  replyTo?: string;
  timestamp: number;
};

function createMessage(
  role: MessageRole,
  parts: MessagePart[],
  replyTo?: string
): AgentMessage {
  return {
    id: crypto.randomUUID(),
    role,
    parts,
    replyTo,
    timestamp: Date.now(),
  };
}

function textMessage(role: MessageRole, text: string): AgentMessage {
  return createMessage(role, [{ text }]);
}
```

สังเกตว่า `MessagePart` เป็น multimodal (ข้อความ, structured data, ไฟล์) เหมือนกับสเปก A2A และ ACP จริง เช่นเดียวกับ A2A 1.0 field ที่ปรากฏอยู่ (`text`, `data` หรือ `url`) เป็นตัวบอกว่า part นั้นคืออะไร และไม่มี tag `kind` `TrajectoryEntry` เก็บ reasoning chain ซึ่งตรงกับ TrajectoryMetadata ของ ACP

### ขั้นที่ 2: A2A Agent Card และ Registry

เขียนระบบ agent discovery ที่ตรงกับสเปก A2A จริง:

```typescript
type Skill = {
  id: string;
  name: string;
  description: string;
  tags: string[];
  inputModes: string[];
  outputModes: string[];
};

type AgentInterface = {
  url: string;
  protocolBinding: string;
  protocolVersion: string;
};

type AgentCard = {
  name: string;
  description: string;
  version: string;
  supportedInterfaces: AgentInterface[];
  capabilities: {
    streaming: boolean;
    pushNotifications: boolean;
  };
  defaultInputModes: string[];
  defaultOutputModes: string[];
  skills: Skill[];
};

class AgentRegistry {
  private cards: Map<string, AgentCard> = new Map();

  register(card: AgentCard) {
    this.cards.set(card.name, card);
  }

  discoverBySkillTag(tag: string): AgentCard[] {
    return [...this.cards.values()].filter((card) =>
      card.skills.some((skill) => skill.tags.includes(tag))
    );
  }

  discoverByInputMode(mimeType: string): AgentCard[] {
    return [...this.cards.values()].filter(
      (card) =>
        card.defaultInputModes.includes(mimeType) ||
        card.skills.some((skill) => skill.inputModes.includes(mimeType))
    );
  }

  resolve(name: string): AgentCard | undefined {
    return this.cards.get(name);
  }

  listAll(): AgentCard[] {
    return [...this.cards.values()];
  }
}
```

ระบบนี้ละเอียดกว่าการแมปชื่อไปยัง capability แบบง่าย ๆ มาก คุณสามารถค้นหา agent ได้จาก skill tag, จาก input MIME type หรือจากชื่อ เหมือนกับที่สเปก A2A จริงรองรับ

### ขั้นที่ 3: A2A Task Lifecycle

เขียน state machine ของ task แบบสมบูรณ์:

```typescript
type TaskState =
  | "TASK_STATE_SUBMITTED"
  | "TASK_STATE_WORKING"
  | "TASK_STATE_INPUT_REQUIRED"
  | "TASK_STATE_AUTH_REQUIRED"
  | "TASK_STATE_COMPLETED"
  | "TASK_STATE_FAILED"
  | "TASK_STATE_CANCELED"
  | "TASK_STATE_REJECTED";

const TERMINAL_STATES: TaskState[] = [
  "TASK_STATE_COMPLETED",
  "TASK_STATE_FAILED",
  "TASK_STATE_CANCELED",
  "TASK_STATE_REJECTED",
];

type TaskStatus = {
  state: TaskState;
  message?: AgentMessage;
  timestamp: number;
};

type Artifact = {
  id: string;
  name: string;
  parts: MessagePart[];
};

type Task = {
  id: string;
  contextId: string;
  status: TaskStatus;
  artifacts: Artifact[];
  history: AgentMessage[];
};

type TaskEvent =
  | { statusUpdate: { taskId: string; status: TaskStatus } }
  | {
      artifactUpdate: {
        taskId: string;
        artifact: Artifact;
        append: boolean;
        lastChunk: boolean;
      };
    };

type TaskHandler = (
  task: Task,
  message: AgentMessage
) => AsyncGenerator<TaskEvent>;

class TaskManager {
  private tasks: Map<string, Task> = new Map();
  private handlers: Map<string, TaskHandler> = new Map();
  private listeners: Map<string, ((event: TaskEvent) => void)[]> = new Map();

  registerHandler(agentName: string, handler: TaskHandler) {
    this.handlers.set(agentName, handler);
  }

  subscribe(taskId: string, listener: (event: TaskEvent) => void) {
    const existing = this.listeners.get(taskId) ?? [];
    existing.push(listener);
    this.listeners.set(taskId, existing);
  }

  async sendMessage(
    agentName: string,
    message: AgentMessage,
    contextId?: string
  ): Promise<Task> {
    const handler = this.handlers.get(agentName);
    if (!handler) {
      const task = this.createTask(contextId);
      task.status = {
        state: "TASK_STATE_REJECTED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", `No handler for ${agentName}`),
      };
      return task;
    }

    const task = this.createTask(contextId);
    task.history.push(message);
    task.status = { state: "TASK_STATE_SUBMITTED", timestamp: Date.now() };

    this.processTask(task, handler, message).catch((err) => {
      task.status = {
        state: "TASK_STATE_FAILED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", String(err)),
      };
    });
    return task;
  }

  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  cancelTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || TERMINAL_STATES.includes(task.status.state)) return false;
    task.status = { state: "TASK_STATE_CANCELED", timestamp: Date.now() };
    this.emit(taskId, {
      statusUpdate: { taskId, status: task.status },
    });
    return true;
  }

  private createTask(contextId?: string): Task {
    const task: Task = {
      id: crypto.randomUUID(),
      contextId: contextId ?? crypto.randomUUID(),
      status: { state: "TASK_STATE_SUBMITTED", timestamp: Date.now() },
      artifacts: [],
      history: [],
    };
    this.tasks.set(task.id, task);
    return task;
  }

  private async processTask(
    task: Task,
    handler: TaskHandler,
    message: AgentMessage
  ) {
    task.status = { state: "TASK_STATE_WORKING", timestamp: Date.now() };
    this.emit(task.id, {
      statusUpdate: { taskId: task.id, status: task.status },
    });

    try {
      for await (const event of handler(task, message)) {
        if (TERMINAL_STATES.includes(task.status.state)) break;

        if ("statusUpdate" in event) {
          task.status = event.statusUpdate.status;
        }
        if ("artifactUpdate" in event) {
          const update = event.artifactUpdate;
          const existing = task.artifacts.find(
            (a) => a.id === update.artifact.id
          );
          if (existing && update.append) {
            existing.parts.push(...update.artifact.parts);
          } else {
            task.artifacts.push(update.artifact);
          }
        }
        this.emit(task.id, event);
      }
    } catch (err) {
      task.status = {
        state: "TASK_STATE_FAILED",
        timestamp: Date.now(),
        message: textMessage("ROLE_AGENT", String(err)),
      };
      this.emit(task.id, {
        statusUpdate: { taskId: task.id, status: task.status },
      });
    }
  }

  private emit(taskId: string, event: TaskEvent) {
    for (const listener of this.listeners.get(taskId) ?? []) {
      listener(event);
    }
  }
}
```

โค้ดนี้เขียน task lifecycle ของ A2A จริง: `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING`, `TASK_STATE_INPUT_REQUIRED` แล้วจึงเข้าสู่ terminal state โดย handler เป็น async generator ที่ yield event `statusUpdate` และ `artifactUpdate` ซึ่งเป็น wrapper เดียวกับที่ SSE stream ส่งมา

### ขั้นที่ 4: Audit Trail แบบ ACP

ครอบการสื่อสารด้วยการติดตาม trajectory:

```typescript
type AuditEntry = {
  runId: string;
  agentName: string;
  input: AgentMessage[];
  output: AgentMessage[];
  trajectory: TrajectoryEntry[];
  status: "created" | "in-progress" | "completed" | "failed" | "awaiting";
  startedAt: number;
  completedAt?: number;
  sessionId?: string;
};

class AuditableRunner {
  private log: AuditEntry[] = [];
  private handlers: Map<
    string,
    (input: AgentMessage[]) => Promise<{
      output: AgentMessage[];
      trajectory: TrajectoryEntry[];
    }>
  > = new Map();

  registerAgent(
    name: string,
    handler: (input: AgentMessage[]) => Promise<{
      output: AgentMessage[];
      trajectory: TrajectoryEntry[];
    }>
  ) {
    this.handlers.set(name, handler);
  }

  async run(
    agentName: string,
    input: AgentMessage[],
    sessionId?: string
  ): Promise<AuditEntry> {
    const entry: AuditEntry = {
      runId: crypto.randomUUID(),
      agentName,
      input: structuredClone(input),
      output: [],
      trajectory: [],
      status: "created",
      startedAt: Date.now(),
      sessionId,
    };
    this.log.push(entry);

    const handler = this.handlers.get(agentName);
    if (!handler) {
      entry.status = "failed";
      return entry;
    }

    entry.status = "in-progress";
    try {
      const result = await handler(input);
      entry.output = structuredClone(result.output);
      entry.trajectory = structuredClone(result.trajectory);
      entry.status = "completed";
      entry.completedAt = Date.now();
    } catch (err) {
      entry.status = "failed";
      entry.trajectory.push({
        reasoning: `Error: ${String(err)}`,
        timestamp: Date.now(),
      });
      entry.completedAt = Date.now();
    }
    return entry;
  }

  getFullAuditLog(): AuditEntry[] {
    return structuredClone(this.log);
  }

  getAuditLogForAgent(agentName: string): AuditEntry[] {
    return structuredClone(
      this.log.filter((e) => e.agentName === agentName)
    );
  }

  getAuditLogForSession(sessionId: string): AuditEntry[] {
    return structuredClone(
      this.log.filter((e) => e.sessionId === sessionId)
    );
  }

  getTrajectoryForRun(runId: string): TrajectoryEntry[] {
    const entry = this.log.find((e) => e.runId === runId);
    return entry ? structuredClone(entry.trajectory) : [];
  }
}
```

การรัน agent ทุกครั้งสร้าง audit entry แบบเต็ม: อะไรเข้ามา อะไรออกไป และ trajectory ทั้งหมดของการเรียก tool และขั้นตอนการให้เหตุผลที่อยู่ระหว่างนั้น คุณสามารถ query ได้ตาม agent, ตาม session หรือตามการรันแต่ละครั้ง

### ขั้นที่ 5: การตรวจสอบ Identity แบบ ANP

เขียนระบบ identity และการตรวจสอบที่ใช้ DID:

```typescript
type VerificationMethod = {
  id: string;
  type: string;
  controller: string;
  publicKeyDer: string;
};

type DIDDocument = {
  id: string;
  verificationMethod: VerificationMethod[];
  authentication: string[];
  keyAgreement: string[];
  humanAuthorization: string[];
  service: { id: string; type: string; serviceEndpoint: string }[];
};

type AgentIdentity = {
  did: string;
  document: DIDDocument;
  privateKey: crypto.KeyObject;
  publicKey: crypto.KeyObject;
};

class IdentityRegistry {
  private documents: Map<string, DIDDocument> = new Map();

  publish(doc: DIDDocument) {
    this.documents.set(doc.id, doc);
  }

  resolve(did: string): DIDDocument | undefined {
    return this.documents.get(did);
  }

  verify(did: string, signature: string, payload: string): boolean {
    const doc = this.documents.get(did);
    if (!doc) return false;

    const authKeyIds = doc.authentication;
    const authKeys = doc.verificationMethod.filter((vm) =>
      authKeyIds.includes(vm.id)
    );

    for (const key of authKeys) {
      const publicKey = crypto.createPublicKey({
        key: Buffer.from(key.publicKeyDer, "base64"),
        format: "der",
        type: "spki",
      });
      const isValid = crypto.verify(
        null,
        Buffer.from(payload),
        publicKey,
        Buffer.from(signature, "hex")
      );
      if (isValid) return true;
    }
    return false;
  }

  requiresHumanAuth(did: string, operationKeyId: string): boolean {
    const doc = this.documents.get(did);
    if (!doc) return false;
    return doc.humanAuthorization.includes(operationKeyId);
  }
}

function createIdentity(domain: string, agentName: string): AgentIdentity {
  const did = `did:wba:${domain}:agent:${agentName}`;
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");

  const publicKeyDer = publicKey
    .export({ format: "der", type: "spki" })
    .toString("base64");

  const keyId = `${did}#key-1`;
  const encKeyId = `${did}#key-x25519-1`;

  const document: DIDDocument = {
    id: did,
    verificationMethod: [
      {
        id: keyId,
        type: "Ed25519VerificationKey2020",
        controller: did,
        publicKeyDer,
      },
      {
        id: encKeyId,
        type: "X25519KeyAgreementKey2019",
        controller: did,
        publicKeyDer,
      },
    ],
    authentication: [keyId],
    keyAgreement: [encKeyId],
    humanAuthorization: [],
    service: [
      {
        id: `${did}#agent-description`,
        type: "AgentDescription",
        serviceEndpoint: `https://${domain}/agents/${agentName}/ad.json`,
      },
    ],
  };

  return { did, document, privateKey, publicKey };
}

function signPayload(identity: AgentIdentity, payload: string): string {
  return crypto
    .sign(null, Buffer.from(payload), identity.privateKey)
    .toString("hex");
}
```

โค้ดนี้จำลองโมเดล identity ของ ANP จริง: agent มี DID document ที่แยก key สำหรับ authentication, key agreement และการอนุญาตโดยมนุษย์ออกจากกัน `IdentityRegistry` จำลองการ resolve DID (ใน production จะเป็นการ fetch ผ่าน HTTP ไปยังโดเมนของ agent)

### ขั้นที่ 6: Protocol Gateway

เชื่อมทั้งสี่โปรโตคอลเข้าด้วยกันเป็นระบบเดียว:

```mermaid
graph LR
    REQ[Incoming Request] --> ANP_V{ANP: Verify DID}
    ANP_V -->|Valid| A2A_D{A2A: Discover Agent}
    ANP_V -->|Invalid| REJECT[Reject]
    A2A_D -->|Found| ACP_A[ACP: Audit Run]
    A2A_D -->|Not Found| REJECT
    ACP_A --> A2A_T[A2A: Create Task]
    A2A_T --> RESULT[Task + Audit Entry]

    style ANP_V fill:#d1fae5,stroke:#059669
    style A2A_D fill:#dbeafe,stroke:#2563eb
    style ACP_A fill:#fef3c7,stroke:#d97706
    style A2A_T fill:#dbeafe,stroke:#2563eb
```

```typescript
class ProtocolGateway {
  private registry: AgentRegistry;
  private taskManager: TaskManager;
  private auditRunner: AuditableRunner;
  private identityRegistry: IdentityRegistry;

  constructor(
    registry: AgentRegistry,
    taskManager: TaskManager,
    auditRunner: AuditableRunner,
    identityRegistry: IdentityRegistry
  ) {
    this.registry = registry;
    this.taskManager = taskManager;
    this.auditRunner = auditRunner;
    this.identityRegistry = identityRegistry;
  }

  async delegateTask(
    fromDid: string,
    signature: string,
    targetAgent: string,
    message: AgentMessage,
    sessionId?: string
  ): Promise<{ task: Task; audit: AuditEntry } | { error: string }> {
    if (!this.identityRegistry.verify(fromDid, signature, message.id)) {
      return { error: "Identity verification failed" };
    }

    const card = this.registry.resolve(targetAgent);
    if (!card) {
      return { error: `Agent ${targetAgent} not found in registry` };
    }

    const audit = await this.auditRunner.run(
      targetAgent,
      [message],
      sessionId
    );
    const task = await this.taskManager.sendMessage(targetAgent, message);

    return { task, audit };
  }

  discoverAndDelegate(
    fromDid: string,
    signature: string,
    skillTag: string,
    message: AgentMessage
  ): Promise<{ task: Task; audit: AuditEntry } | { error: string }> {
    const candidates = this.registry.discoverBySkillTag(skillTag);
    if (candidates.length === 0) {
      return Promise.resolve({
        error: `No agents found with skill tag: ${skillTag}`,
      });
    }
    return this.delegateTask(
      fromDid,
      signature,
      candidates[0].name,
      message
    );
  }
}
```

gateway ทำสี่อย่างในการเรียกครั้งเดียว:
1. **ANP**: ตรวจสอบ identity ของผู้เรียกผ่านลายเซ็น DID
2. **A2A**: ค้นหา agent เป้าหมายและตรวจสอบ capability
3. **ACP**: ครอบการรันด้วย audit trail พร้อม trajectory
4. **A2A**: สร้าง task พร้อมติดตาม lifecycle แบบครบถ้วน

### ขั้นที่ 7: เชื่อมทุกอย่างเข้าด้วยกัน

```typescript
async function protocolDemo() {
  const registry = new AgentRegistry();
  registry.register({
    name: "researcher",
    description: "Searches and summarizes findings",
    version: "1.0.0",
    supportedInterfaces: [
      {
        url: "https://researcher.local/a2a/v1",
        protocolBinding: "JSONRPC",
        protocolVersion: "1.0",
      },
    ],
    capabilities: { streaming: true, pushNotifications: false },
    defaultInputModes: ["text/plain"],
    defaultOutputModes: ["text/plain", "application/json"],
    skills: [
      {
        id: "web-research",
        name: "Web Research",
        description: "Searches the web",
        tags: ["research", "search", "summarization"],
        inputModes: ["text/plain"],
        outputModes: ["application/json"],
      },
    ],
  });
  registry.register({
    name: "coder",
    description: "Writes code from specs",
    version: "1.0.0",
    supportedInterfaces: [
      {
        url: "https://coder.local/a2a/v1",
        protocolBinding: "JSONRPC",
        protocolVersion: "1.0",
      },
    ],
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ["text/plain", "application/json"],
    defaultOutputModes: ["text/plain"],
    skills: [
      {
        id: "code-gen",
        name: "Code Generation",
        description: "Generates code",
        tags: ["coding", "generation"],
        inputModes: ["text/plain", "application/json"],
        outputModes: ["text/plain"],
      },
    ],
  });

  const taskManager = new TaskManager();
  const auditRunner = new AuditableRunner();

  const researchTrajectory: TrajectoryEntry[] = [];

  taskManager.registerHandler(
    "researcher",
    async function* (task, message) {
      yield {
        statusUpdate: {
          taskId: task.id,
          status: {
            state: "TASK_STATE_WORKING" as const,
            timestamp: Date.now(),
          },
        },
      };

      researchTrajectory.push({
        reasoning: "Searching for React 19 documentation",
        toolName: "web_search",
        toolInput: { query: "React 19 compiler features" },
        toolOutput: {
          results: ["react.dev/blog/react-19", "github.com/react/react"],
        },
        timestamp: Date.now(),
      });

      researchTrajectory.push({
        reasoning: "Extracting key findings from search results",
        toolName: "doc_analysis",
        toolInput: { url: "react.dev/blog/react-19" },
        toolOutput: {
          summary:
            "React 19 compiler auto-memoizes, no manual useMemo needed",
        },
        timestamp: Date.now(),
      });

      yield {
        artifactUpdate: {
          taskId: task.id,
          artifact: {
            id: crypto.randomUUID(),
            name: "research-results",
            parts: [
              {
                data: {
                  findings: [
                    "React 19 compiler auto-memoizes components",
                    "No more manual useMemo/useCallback needed",
                    "Compiler runs at build time, not runtime",
                  ],
                  sources: ["react.dev/blog/react-19"],
                },
                mediaType: "application/json",
              },
            ],
          },
          append: false,
          lastChunk: true,
        },
      };

      yield {
        statusUpdate: {
          taskId: task.id,
          status: {
            state: "TASK_STATE_COMPLETED" as const,
            timestamp: Date.now(),
          },
        },
      };
    }
  );

  auditRunner.registerAgent("researcher", async () => ({
    output: [
      textMessage("ROLE_AGENT", "React 19 compiler auto-memoizes components"),
    ],
    trajectory: researchTrajectory,
  }));

  const identityRegistry = new IdentityRegistry();

  const coderIdentity = createIdentity("coder.local", "coder");
  const researcherIdentity = createIdentity("researcher.local", "researcher");

  identityRegistry.publish(coderIdentity.document);
  identityRegistry.publish(researcherIdentity.document);

  const gateway = new ProtocolGateway(
    registry,
    taskManager,
    auditRunner,
    identityRegistry
  );

  console.log("=== Protocol Demo ===\n");

  console.log("1. Agent Discovery (A2A)");
  const researchAgents = registry.discoverBySkillTag("research");
  console.log(
    `   Found ${researchAgents.length} agent(s):`,
    researchAgents.map((a) => a.name)
  );

  console.log("\n2. Identity Verification (ANP)");
  const message = textMessage("ROLE_USER", "Research React 19 compiler features");
  const signature = signPayload(coderIdentity, message.id);
  const verified = identityRegistry.verify(
    coderIdentity.did,
    signature,
    message.id
  );
  console.log(`   Coder DID: ${coderIdentity.did}`);
  console.log(`   Signature verified: ${verified}`);

  console.log("\n3. Task Delegation (A2A + ACP + ANP)");
  const result = await gateway.delegateTask(
    coderIdentity.did,
    signature,
    "researcher",
    message,
    "session-001"
  );

  if ("error" in result) {
    console.log(`   Error: ${result.error}`);
    return;
  }

  console.log(`   Task ID: ${result.task.id}`);
  console.log(`   Task state: ${result.task.status.state}`);
  console.log(`   Artifacts: ${result.task.artifacts.length}`);

  console.log("\n4. Audit Trail (ACP)");
  console.log(`   Run ID: ${result.audit.runId}`);
  console.log(`   Status: ${result.audit.status}`);
  console.log(`   Trajectory steps: ${result.audit.trajectory.length}`);
  for (const step of result.audit.trajectory) {
    console.log(`     - ${step.reasoning}`);
    if (step.toolName) {
      console.log(`       Tool: ${step.toolName}`);
    }
  }

  console.log("\n5. Full Audit Log");
  const fullLog = auditRunner.getFullAuditLog();
  console.log(`   Total runs: ${fullLog.length}`);
  for (const entry of fullLog) {
    const duration = entry.completedAt
      ? `${entry.completedAt - entry.startedAt}ms`
      : "in-progress";
    console.log(`   ${entry.agentName}: ${entry.status} (${duration})`);
  }
}

protocolDemo().catch((err) => {
  console.error("Protocol demo failed:", err);
  process.exitCode = 1;
});
```

## สิ่งที่ผิดพลาดได้ (What Goes Wrong)

โปรโตคอลแก้ปัญหาได้เฉพาะกรณีที่ทุกอย่างราบรื่น นี่คือสิ่งที่พังใน production:

**Schema drift** Agent A เผยแพร่ Agent Card ที่ประกาศ output แบบ `application/json` แต่ JSON schema เปลี่ยนไประหว่างเวอร์ชัน Agent B parse รูปแบบเก่าแล้วได้ข้อมูลที่ใช้ไม่ได้ วิธีแก้: ใส่เวอร์ชันให้ skill และ output schema สเปก A2A รองรับ `version` บน Agent Card ด้วยเหตุผลนี้

**การละเมิด state machine** handler ของ agent yield status update `TASK_STATE_COMPLETED` แล้วพยายาม yield artifact เพิ่ม ทั้งที่ task เปลี่ยนแปลงไม่ได้แล้ว โค้ดของคุณจะทิ้ง update เงียบ ๆ หรือไม่ก็ throw วิธีแก้: ตรวจสอบ terminal state ก่อน yield `TaskManager` ข้างต้นบังคับเรื่องนี้ด้วย `break` หลัง terminal state

**Trust resolution ล้มเหลว** Agent A พยายามตรวจสอบ DID ของ Agent B แต่โดเมนของ Agent B ล่ม จึง fetch DID document ไม่ได้ คุณจะ fail open (ยอมรับ agent ที่ยังไม่ผ่านการตรวจสอบ) หรือ fail closed (ปฏิเสธทั้งหมด) ANP แนะนำให้ fail closed ตามหลักการ least trust

**Trajectory บวม** การบันทึก trajectory ของ ACP ทรงพลังแต่มีต้นทุนสูง agent ที่ซับซ้อนและเรียก tool 200 ครั้งต่อการรันหนึ่งครั้งจะสร้าง audit entry ขนาดมหึมา วิธีแก้: บันทึก trajectory ตามระดับความละเอียดที่ปรับได้ เก็บชื่อ tool และ IO ไว้เพื่อ compliance และข้ามขั้นตอน reasoning สำหรับ workload ที่ไม่ถูกกำกับดูแล

**Discovery thundering herd** agent 50 ตัวพร้อมกัน query `GET /agents` ตอนเริ่มระบบ วิธีแก้: cache Agent Card พร้อม TTL, เหลื่อมช่วงเวลาการ discover หรือใช้การลงทะเบียนแบบ push แทนการ polling

## นำไปใช้ (Use It)

### Implementation จริง

**A2A** เป็นโปรโตคอลที่สมบูรณ์ที่สุด [official spec](https://github.com/google/A2A) ของ Google เป็นโอเพนซอร์สภายใต้ Linux Foundation มี SDK สำหรับ Python และ TypeScript ถ้า agent ของคุณต้องการ dynamic discovery และการทำงานร่วมกัน ให้เริ่มที่นี่

**ACP** กำลังรวมเข้ากับ A2A [BeeAI project](https://github.com/i-am-bee/acp) ของ IBM สร้าง ACP เป็นทางเลือกแบบ REST-first แต่แนวคิด trajectory metadata กำลังถูกรวมเข้าไปใน ecosystem ของ A2A ใช้รูปแบบของ ACP (การบันทึก trajectory, run lifecycle) ได้ แม้คุณจะใช้ A2A เป็น transport

**ANP** เป็นโปรโตคอลที่ยังทดลองมากที่สุด [community repo](https://github.com/agent-network-protocol/AgentNetworkProtocol) มี Python SDK (AgentConnect) แนวคิดการเจรจา meta-protocol ถือว่าใหม่จริง ๆ น่าจับตาสำหรับการ deploy agent ข้ามองค์กร

**MCP** ครอบคลุมไปแล้วใน Phase 13 ถ้าคุณต้องการให้ agent ใช้ tool MCP คือมาตรฐาน

### การเลือกโปรโตคอลที่เหมาะสม

```mermaid
graph TD
    START{Do agents need<br/>to use tools?}
    START -->|Yes| MCP_R[Use MCP]
    START -->|No| TALK{Do agents need to<br/>talk to each other?}
    TALK -->|No| NONE[You don't need<br/>a protocol]
    TALK -->|Yes| AUDIT{Need audit trails<br/>for compliance?}
    AUDIT -->|Yes| ACP_R[A2A + ACP<br/>trajectory patterns]
    AUDIT -->|No| ORG{All agents<br/>within your org?}
    ORG -->|Yes| A2A_R[A2A<br/>Agent Cards + Tasks]
    ORG -->|No| INFRA{Shared<br/>infrastructure?}
    INFRA -->|Yes| BROKER[A2A + message broker]
    INFRA -->|No| ANP_R[ANP + A2A<br/>DID verification]

    style MCP_R fill:#d1fae5,stroke:#059669
    style A2A_R fill:#dbeafe,stroke:#2563eb
    style ACP_R fill:#fef3c7,stroke:#d97706
    style ANP_R fill:#f3e8ff,stroke:#7c3aed
    style BROKER fill:#e0e7ff,stroke:#4338ca
```

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง:
- `code/main.ts` -- implementation ที่สมบูรณ์ของรูปแบบโปรโตคอลทั้งสี่
- `outputs/prompt-protocol-selector.md` -- prompt ที่ช่วยให้คุณเลือกโปรโตคอลสำหรับระบบของคุณ

## แบบฝึกหัด (Exercises)

1. **การมอบหมาย task หลายขั้น** ขยาย `TaskManager` เพื่อให้ handler ของ agent มอบหมาย subtask ให้ agent อื่นได้ researcher รับ task แล้วมอบหมาย subtask "search" และ "summarize" ให้ agent เฉพาะทางสองตัว รอให้ทั้งสองเสร็จ แล้วรวมผลลัพธ์เข้ากับ artifact ของตัวเอง

2. **Audit trail แบบ streaming** แก้ไข `AuditableRunner` ให้รองรับโหมด streaming แทนที่จะรอผลลัพธ์ทั้งหมด ให้ yield update `AuditEntry` แบบ real-time เมื่อมี trajectory entry เพิ่มเข้ามา ใช้ async generator ที่สร้าง snapshot ของ audit

3. **การหมุนเวียน DID** เพิ่มการหมุนเวียน key (key rotation) ให้ `IdentityRegistry` agent ควรเผยแพร่ DID document ใหม่ที่มี key ที่อัปเดตได้ โดยยังคงมีการอ้างอิง `previousDid` ผู้ตรวจสอบควรยอมรับลายเซ็นจากทั้ง key ปัจจุบันและ key ก่อนหน้าในช่วง grace period

4. **การเจรจาโปรโตคอล** เขียนแนวคิด meta-protocol ของ ANP agent สองตัวแลกเปลี่ยน message `protocolNegotiation` ที่มีรูปแบบที่เสนอ (เช่น "ฉันใช้ JSON-RPC ได้" กับ "ฉันชอบ REST มากกว่า") หลังจากสูงสุด 3 รอบ ทั้งสองต้องตกลงรูปแบบกันได้หรือ timeout รูปแบบที่ตกลงกันจะกำหนดว่าพวกเขาใช้ `TaskManager` หรือ `AuditableRunner`

5. **Discovery แบบจำกัดอัตรา** เพิ่ม wrapper `RateLimitedRegistry` ที่ cache การค้นหา Agent Card ด้วย TTL ที่ปรับได้ และจำกัด discovery query ต่อ agent ต่อวินาที จำลอง thundering herd ที่ agent 100 ตัวค้นหากันเองตอนเริ่มระบบ แล้ววัดความแตกต่าง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| MCP | "โปรโตคอลสำหรับ AI tool" | โปรโตคอลแบบ client-server ที่ให้ agent ค้นหาและใช้ tool เป็นแบบ agent-to-tool ไม่ใช่ agent-to-agent |
| A2A | "โปรโตคอล agent ของ Google" | โปรโตคอลแบบ peer-to-peer สำหรับการทำงานร่วมกันของ agent ภายใต้ Linux Foundation ค้นหา agent ผ่าน Agent Card, task lifecycle 9 state, streaming ผ่าน SSE รองรับ binding แบบ JSON-RPC, REST และ gRPC |
| ACP | "การส่ง message ของ agent ระดับองค์กร" | REST API ของ IBM/BeeAI สำหรับการรัน agent พร้อม TrajectoryMetadata: ทุก response แนบสายของการให้เหตุผลและการเรียก tool ทั้งหมดมาด้วย กำลังรวมเข้ากับ A2A |
| ANP | "Identity ของ agent แบบกระจายศูนย์" | โปรโตคอลจากชุมชนที่ใช้ `did:wba` (DID) เป็น identity เชิงการเข้ารหัส, HPKE สำหรับ E2EE และการเจรจา meta-protocol ด้วย AI สำหรับ agent ที่ไม่เคยรู้จักกันมาก่อน |
| Agent Card | "นามบัตรของ agent" | เอกสาร JSON ที่ `/.well-known/agent-card.json` อธิบาย skill, MIME type ที่รองรับ, security scheme และ protocol binding |
| DID | "ID แบบกระจายศูนย์" | มาตรฐานของ W3C สำหรับ identity ที่ตรวจสอบได้ด้วยการเข้ารหัสและโฮสต์บนโดเมนของ agent เอง ANP ใช้วิธี `did:wba` |
| TrajectoryMetadata | "ใบเสร็จสำหรับ audit" | กลไกของ ACP ที่แนบขั้นตอนการให้เหตุผล การเรียก tool และ input/output ของสิ่งเหล่านั้นไว้กับทุก response ของ agent |
| Meta-protocol | "agent เจรจากันว่าจะคุยกันอย่างไร" | แนวทางของ ANP ที่ agent ใช้ภาษาธรรมชาติตกลงรูปแบบข้อมูลกันแบบไดนามิก แล้วสร้างโค้ดเพื่อจัดการรูปแบบนั้น |
| Task | "หน่วยของงาน" | object แบบมี state ของ A2A ที่ติดตามงานตั้งแต่ส่งมอบจนเสร็จสิ้น เปลี่ยนแปลงไม่ได้เมื่ออยู่ใน terminal state |

## อ่านเพิ่มเติม (Further Reading)

- [Google A2A specification](https://github.com/google/A2A) -- สเปกอย่างเป็นทางการและ SDK (v1.0.1, Linux Foundation)
- [IBM/BeeAI ACP specification](https://github.com/i-am-bee/acp) -- สเปก OpenAPI 3.1 สำหรับการรัน agent และ trajectory metadata
- [Agent Network Protocol](https://github.com/agent-network-protocol/AgentNetworkProtocol) -- identity ที่ใช้ DID, E2EE, การเจรจา meta-protocol
- [Model Context Protocol docs](https://modelcontextprotocol.io/) -- สเปก MCP ของ Anthropic (ครอบคลุมใน Phase 13)
- [W3C Decentralized Identifiers](https://www.w3.org/TR/did-core/) -- มาตรฐาน identity ที่เป็นรากฐานของ ANP
- [RFC 9180 (HPKE)](https://www.rfc-editor.org/rfc/rfc9180) -- รูปแบบการเข้ารหัสที่ ANP ใช้สำหรับ E2EE
- [FIPA Agent Communication Language](http://www.fipa.org/specs/fipa00061/SC00061G.html) -- ต้นแบบทางวิชาการของโปรโตคอล agent สมัยใหม่
