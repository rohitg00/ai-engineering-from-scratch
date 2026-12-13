# สถาปัตยกรรมแบบ Hierarchical และรูปแบบความล้มเหลว (Hierarchical Architecture and Its Failure Mode)

> Hierarchical คือ supervisor ที่ซ้อนกันหลายชั้น มี manager agent อยู่เหนือ sub-manager และ sub-manager อยู่เหนือ worker CrewAI `Process.hierarchical` เป็นตัวอย่างตามตำราของแบบนี้: `manager_llm` จะมอบหมายงานแบบไดนามิกและตรวจสอบ output ส่วนใน LangGraph จะเทียบเท่ากับ `create_supervisor(create_supervisor(...))` เป็นรูปแบบที่เหมาะเมื่องานมีโครงสร้างเหมือนผังองค์กรจริง ๆ แต่ก็เป็นรูปแบบที่มีโอกาสสูงที่สุดที่จะวนลูปในระดับ manager ได้ง่าย เพราะ manager agent มอบหมายงานได้ไม่ดี ตีความ output ของชั้นล่างผิด หรือหาฉันทามติไม่ได้ แบบ Sequential มักให้ผลดีกว่า

**Type:** Learn + Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 16 · 05 (Supervisor Pattern)
**Time:** ~60 minutes

## ปัญหา (Problem)

เมื่อเข้าใจรูปแบบ supervisor แล้ว ขั้นต่อไปที่ดูเป็นธรรมชาติคือคำถามว่า "ถ้า worker เองก็เป็น supervisor ล่ะ?" ทีมมีทีมย่อย บริษัทมีแผนกที่ซ้อนอยู่ในแผนกอีกที สถาปัตยกรรมแบบ Hierarchical สะท้อนโครงสร้างแบบนั้น

ปัญหาคือ LLM manager ไม่เหมือนกับ manager ที่เป็นมนุษย์ manager ที่เป็นมนุษย์มีความเข้าใจที่คงที่ว่าลูกทีมของตนรู้อะไรบ้าง ส่วน LLM manager ต้องให้เหตุผลเกี่ยวกับโครงสร้างองค์กรใหม่ทุกเทิร์นจากสิ่งที่อยู่ใน context ในตอนนั้น ถ้า context เบี่ยงไปเพียงเล็กน้อย ทั้งต้นไม้ก็จะจัดสรรงานผิดไปด้วย

## แนวคิด (Concept)

### รูปทรง

```
                 Manager
                 ┌─────┐
                 └──┬──┘
           ┌────────┴────────┐
           ▼                 ▼
       Sub-Mgr A         Sub-Mgr B
       ┌─────┐           ┌─────┐
       └──┬──┘           └──┬──┘
         ┌┴──┬──┐          ┌┴──┐
         ▼   ▼  ▼          ▼   ▼
       W1  W2  W3         W4  W5
```

ทุก node ภายในจะวางแผน มอบหมายงาน และสังเคราะห์ผลลัพธ์ มีเพียง leaf เท่านั้นที่ลงมือทำงานจริง

### จุดที่ทำได้ดี

- **จับคู่กับโครงสร้างองค์กรได้ชัดเจน** ถ้างานจริงแบ่งตามแผนก ("ฝ่ายกฎหมายตรวจเอกสาร ฝ่ายการเงินตรวจเอกสาร ฝ่ายวิศวกรรมตรวจเอกสาร แล้วสรุปให้ผู้บริหาร") hierarchy ก็จะสะท้อนโครงสร้างนั้นอย่างตรงไปตรงมา
- **สรุปผลในระดับท้องถิ่น** sub-manager แต่ละตัวสังเคราะห์ output ของทีมตัวเองก่อนที่ top manager จะเห็น top manager จึงเห็นสรุปจาก sub-manager สามชุด แทนที่จะเห็น output ของ worker สิบห้าตัว

### จุดที่พัง

การทำ post-mortem ในปี 2026 พบความล้มเหลวสามรูปแบบซ้ำ ๆ:

1. **การมอบหมายงานผิดพลาด** manager อ่านเป้าหมาย แล้วแตกงานออกมาแบบมั่ว (hallucinate) และมอบหมายให้ sub-manager ผิดตัว เนื่องจาก sub-manager ทำตามที่ได้รับมาอย่างเชื่อฟัง ข้อผิดพลาดจึงเพิ่งปรากฏตอนสังเคราะห์ผลที่ชั้นบนสุด ซึ่งอยู่ห่างจากจุดที่มนุษย์จะจับได้ไปหนึ่งระดับ
2. **การตีความ output ผิด** sub-manager ส่งกลับว่า "ไม่สามารถยืนยันข้อกล่าวอ้าง X ได้" แต่ top manager สรุปว่า "ข้อกล่าวอ้าง X ไม่ได้รับการยืนยัน" ความหมายจึงเพี้ยนไปทุกระดับ
3. **Consensus loop** sub-manager สองตัวเห็นไม่ตรงกัน top manager สั่งให้ปรับให้ตรงกัน ทั้งสองจึงมอบหมายงานลงไปใหม่ worker รันซ้ำ sub-manager ส่งคำตอบที่ต่างออกไปเล็กน้อย แล้ววนซ้ำอีก `Process.hierarchical` ของ CrewAI ป้องกันเรื่องนี้ด้วยการจำกัดจำนวนขั้นตอน แต่ตัวขีดจำกัดเองก็กลายเป็น hyperparameter อีกตัวหนึ่ง

### คำถามที่ใช้ตัดสิน

Sequential (pipeline เชิงเส้น) กับ hierarchical: งานของคุณมีทีมย่อยที่เป็นอิสระต่อกันจริงหรือไม่ หรือเป็นแค่ flow เชิงเส้นที่แกล้งทำเป็นต้นไม้ ถ้าเป็นอย่างหลัง ให้ใช้ sequential ถ้าเป็นอย่างแรก ให้ใช้ hierarchical แต่ต้องกำหนดงบและกฎการปรับให้ตรงกัน (reconciliation) ไว้อย่างชัดเจน

### การเขียนด้วย framework แบบ role

`Process.hierarchical` ของ CrewAI เชื่อม manager LLM เข้ากับ crew ของผู้เชี่ยวชาญหลายชุด โดย manager จะ:

- รับงานระดับบนสุด
- มอบหมายงานย่อยให้ crew
- ประเมิน output ของ crew
- ตัดสินใจว่าจะยอมรับ มอบหมายใหม่ หรือวนรอบซ้ำ

เอกสาร: https://docs.crewai.com/en/introduction (ดูหัวข้อ "Hierarchical Process" ภายใต้ Core Concepts)

### การเขียนด้วย framework แบบ graph

LangGraph ใช้การเรียก `create_supervisor` ซ้อนกัน supervisor ชั้นในมี graph ของตัวเอง ส่วน supervisor ชั้นนอกมอง graph ชั้นในเป็น node ที่เปิดดูข้างในไม่ได้ วิธีนี้ debug ได้สะอาดกว่า CrewAI (คุณสามารถไล่ดูทีละ graph แยกกันได้) แต่แสดงการปรับรูปทรงของต้นไม้แบบไดนามิกได้ยากกว่า

อ้างอิง: https://reference.langchain.com/python/langgraph-supervisor.

```figure
swarm-hierarchy-token
```

## สร้างมันขึ้นมา (Build It)

`code/main.py` รัน hierarchy 3 ระดับ:

- top manager: แบ่งงานเป็นสาขา "engineering" และ "legal"
- engineering sub-manager: แบ่งเป็น worker "frontend" และ "backend"
- legal sub-manager: มี worker หนึ่งตัว

เดโมนี้เปรียบเทียบเส้นทางปกติ (ทุกตัวเห็นตรงกัน) กับ **เส้นทางที่ถูกรบกวน** ซึ่ง top manager แตกงานผิดโดยระบุ "legal" เป็น "finance" แล้วดูว่าข้อผิดพลาดลามต่อไปอย่างไร: sub-manager ทำงานด้าน finance ตามที่ได้รับมาอย่างเชื่อฟัง top synthesizer รายงานผลด้าน finance และคำถามด้าน legal ตั้งต้นก็ไม่ได้รับคำตอบ

รัน:

```
python3 code/main.py
npx tsx code/main.ts
```

Output แสดงทั้งสองเส้นทาง โดยเทียบ "สิ่งที่ถูกขอ" กับ "สิ่งที่ถูกส่งมอบ" แบบเคียงข้างกันอย่างชัดเจน

## ใช้งานมัน (Use It)

`outputs/skill-hierarchy-fitness.md` ประเมินว่างานหนึ่ง ๆ ควรใช้ hierarchical, sequential หรือ flat supervisor Input: คำอธิบายงาน โครงสร้างองค์กร และงบสำหรับ reconciliation Output: คำแนะนำเรื่องรูปแบบ พร้อมรูปแบบความล้มเหลวเฉพาะที่ต้องป้องกัน

## นำไปใช้จริง (Ship It)

ถ้าคุณจะนำ hierarchical ไปใช้งานจริง:

- **จำกัดความลึกของต้นไม้ไว้ที่ 2** แค่สามระดับก็ซ่อนข้อผิดพลาดส่วนใหญ่จาก observability แล้ว
- **กำหนดงบ reconciliation อย่างชัดเจน** ตั้งจำนวนรอบสูงสุดก่อนที่ top manager ต้องตัดสินใจ ปกติคือ 2
- **ระบุที่มา (provenance) ในทุกการสังเคราะห์** สรุปของแต่ละ node ต้องอ้างอิงว่า output ของ leaf ตัวไหนเป็นที่มา
- **แจ้งเตือนเมื่อ decomposition เบี่ยงเบน** บันทึก decomposition ของ manager ในแต่ละขั้น แล้วเทียบ diff กับ query ของผู้ใช้ ถ้า decomposition ไม่ครอบคลุม query แล้ว ให้ส่ง alert

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` แล้วเปรียบเทียบเส้นทางปกติกับเส้นทางที่ถูกรบกวน ต้องส่งต่องานระหว่าง manager กี่ระดับ output ระดับบนสุดจึงจะเบี่ยงจากคำถามของผู้ใช้อย่างสิ้นเชิง
2. เพิ่มระดับที่สาม (top → sub → sub-sub → worker) วัดว่าเส้นทางที่ถูกรบกวนแก้ตัวเองได้บ่อยแค่ไหน เทียบกับเบี่ยงออกไปอย่างสิ้นเชิง เมื่อความลึกเพิ่มขึ้น
3. เขียน worker แบบ "canary" ที่ sub-manager แต่ละตัว โดยให้ถูกถามด้วยคำถามเดิมของผู้ใช้โดยไม่ดัดแปลงเสมอ ใช้คำตอบของ canary เพื่อตรวจจับ decomposition drift manager ควรตอบสนองอย่างไรเมื่อ canary ไม่เห็นด้วยกับคำตอบที่สังเคราะห์ได้
4. อ่านเอกสาร `Process.hierarchical` ของ CrewAI ระบุ guardrail ที่ CrewAI ใช้มาหนึ่งอย่างที่เป็นรูปธรรม (การจำกัดจำนวนขั้นตอน, ข้อจำกัดของ manager_llm) และอธิบายว่ามันมุ่งแก้รูปแบบความล้มเหลวแบบใด
5. เปรียบเทียบ supervisor ของ LangGraph ที่ซ้อนกันกับ hierarchical ของ CrewAI แบบไหนตรวจจับ reconciliation loop ได้ถูกกว่า

## ศัพท์สำคัญ (Key Terms)

| ศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Hierarchical | "รูปแบบผังองค์กร" | supervisor ซ้อนอยู่เหนือ supervisor มีเพียง leaf เท่านั้นที่ทำงานจริง |
| Manager LLM | "เจ้านาย" | LLM ที่แตกงาน มอบหมาย และตรวจสอบผลที่ node ภายใน |
| Decomposition drift | "เจ้านายหลงประเด็น" | การแบ่งงานของ top manager ไม่ครอบคลุมคำถามตั้งต้นอีกต่อไป |
| Reconciliation loop | "ประชุมไม่รู้จบ" | sub-manager เห็นไม่ตรงกัน top มอบหมายใหม่ worker รันซ้ำ วนไปจนงบหมด |
| Depth-2 ceiling | "อย่าลึกเกิน 2 ระดับ" | guardrail จากประสบการณ์จริง: ตั้งแต่ 3 ระดับขึ้นไป observability จะพัง |
| Canary question | "ความจริงอ้างอิงในทุกระดับ" | worker ที่ถูกถามด้วย query ตั้งต้นโดยไม่ดัดแปลงเสมอ เพื่อตรวจจับ drift |
| Provenance chain | "ใครพูดอะไร" | การไล่ตามรอยจากแต่ละการสังเคราะห์กลับไปยัง output ของ leaf ที่เป็นที่มา |

## อ่านเพิ่มเติม (Further Reading)

- [CrewAI introduction — Process.hierarchical](https://docs.crewai.com/en/introduction) — hierarchical แบบตามตำราที่มี manager LLM
- [LangGraph supervisor reference](https://reference.langchain.com/python/langgraph-supervisor) — supervisor แบบซ้อนผ่าน `create_supervisor`
- [Anthropic engineering — Research system](https://www.anthropic.com/engineering/multi-agent-research-system) — เหตุผลที่ Anthropic จงใจเลือก flat supervisor แทน hierarchical
- [Cemri et al. — Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) — taxonomy ของ MAST ส่วนที่ว่าด้วยความล้มเหลวด้านการประสานงานบันทึกเรื่อง decomposition drift ไว้
