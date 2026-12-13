# Capstone 06 — เอเจนต์แก้ปัญหา DevOps สำหรับ Kubernetes (Capstone 06 — DevOps Troubleshooting Agent for Kubernetes)

> AWS DevOps Agent เปิดให้ใช้งานจริงแล้ว (GA), Resolve AI เผยแพร่ playbook สำหรับ K8s, NeuBird สาธิต semantic monitoring และ Metoro เชื่อม AI SRE เข้ากับ SLO ของแต่ละ service รูปแบบการใช้งานจริงในตอนนี้ลงตัวแล้ว: webhook จาก alert ถูกยิงออกมา เอเจนต์อ่าน telemetry เดินผ่านกราฟของ K8s object จัดอันดับสมมติฐานสาเหตุหลัก (root-cause) แล้วส่ง brief ไปยัง Slack พร้อมปุ่มอนุมัติ ค่าเริ่มต้นคืออ่านอย่างเดียว และการแก้ไขทุกอย่างต้องให้มนุษย์อนุมัติก่อน Capstone นี้คือการสร้างเอเจนต์ดังกล่าว แล้วประเมินด้วย synthetic incident 20 เคส และเปรียบเทียบกับ AWS Agent ในสามเคสที่ใช้ร่วมกัน

**Type:** Capstone
**Languages:** Python (agent), TypeScript (Slack integration, agent scaffold)
**Prerequisites:** Phase 11 (LLM engineering), Phase 13 (tools and MCP), Phase 14 (agents), Phase 15 (autonomous), Phase 17 (infrastructure), Phase 18 (safety)
**Phase ที่ใช้:** P11 · P13 · P14 · P15 · P17 · P18
**Time:** 30 hours

## ปัญหา (Problem)

เรื่องเล่าด้าน SRE ในช่วงปี 2025-2026 กลายเป็น: "เอเจนต์ AI คัดกรอง incident มนุษย์อนุมัติการแก้ไข" AWS DevOps Agent, Resolve AI, NeuBird, Metoro, PagerDuty AIOps ต่างนำรูปแบบนี้ขึ้นใช้งานจริงแล้ว เอเจนต์อ่านเมตริกจาก Prometheus, log จาก Loki, trace จาก Tempo, kube-state-metrics และกราฟความรู้ของ K8s object มันสร้างสมมติฐานสาเหตุหลักที่จัดอันดับแล้ว พร้อมการอ้างอิง telemetry ภายในไม่ถึงห้านาที และจะไม่รันคำสั่งที่ทำลายข้อมูลโดยไม่ได้รับการอนุมัติจากมนุษย์ผ่าน Slack อย่างชัดเจน

งานยากส่วนใหญ่อยู่ที่การกำหนดขอบเขตและความปลอดภัย ไม่ใช่การให้เหตุผล เอเจนต์ต้องมี RBAC surface ที่อ่านอย่างเดียวเป็นค่าเริ่มต้น มี MCP tool server ที่ผ่านการเสริมความปลอดภัย และมี audit log ของทุกคำสั่งที่ถูกพิจารณาเทียบกับที่ถูกรันจริง มันต้องรู้ว่าเมื่อใดที่เกินขีดความสามารถของตัวเองและควร escalate นอกจากนี้ต้องทำงานได้ถูกพอที่ cascade ของ OOM-kill จะไม่ทำให้เกิดบิลเอเจนต์ 5 พันดอลลาร์

## แนวคิด (Concept)

เอเจนต์ทำงานบนกราฟความรู้ โหนดคือ K8s object (Pod, Deployment, Service, Node, HPA, PVC) รวมกับแหล่ง telemetry (ซีรีส์ Prometheus, สตรีม Loki, trace ของ Tempo) เอดจ์เข้ารหัสความเป็นเจ้าของ (Pod -> ReplicaSet -> Deployment), การจัดตารางงาน (Pod -> Node) และการสังเกต (Pod -> ซีรีส์ Prometheus) กราฟถูกทำให้สดใหม่ด้วยการ sync จาก kube-state-metrics และสุ่มตัวอย่างใหม่ทุกครั้งที่มี alert

เมื่อ alert ถูกยิงออกมา เอเจนต์จะหาสาเหตุหลักจาก object ที่ได้รับผลกระทบ มันเดินผ่านเอดจ์ ดึงส่วนของ telemetry ที่เกี่ยวข้อง (ย้อนหลัง 15 นาที) แล้วร่างสมมติฐาน สมมติฐานจัดอันดับตามหลักฐาน ได้แก่ จำนวนการอ้างอิง telemetry ที่สนับสนุน ความใหม่ของข้อมูล และความเจาะจง สมมติฐานสามอันดับแรกจะถูกส่งไปยัง Slack พร้อมภาพแสดงเส้นทางในกราฟและปุ่มอนุมัติสำหรับการแก้ไข

การแก้ไขถูกควบคุมด้วยเกต การกระทำเริ่มต้นที่อนุญาตเป็นแบบอ่านอย่างเดียว การกระทำที่ทำลายข้อมูล (ลดจำนวน scale, rollback, ลบ Pod) ต้องได้รับการอนุมัติจาก Slack ส่วน hook สำหรับ rollback ของ ArgoCD ต้องใช้ auth token ที่เอเจนต์ไม่เคยถือไว้ audit log จะบันทึกทุกคำสั่งที่เอเจนต์ *พิจารณา* ไม่ใช่แค่คำสั่งที่รันจริง เพื่อให้กระบวนการรีวิวจับ near-miss ได้

## สถาปัตยกรรม (Architecture)

```
PagerDuty / Alertmanager webhook
           |
           v
     FastAPI receiver
           |
           v
   LangGraph root-cause agent
           |
           +---- read-only MCP tools ----+
           |                             |
           v                             v
   K8s knowledge graph              telemetry slices
     (Neo4j / kuzu)              Prometheus, Loki, Tempo
   ownership + scheduling          last 15m, scoped
           |
           v
   hypothesis ranking (evidence weight)
           |
           v
   Slack brief + approval buttons
           |
           v (approved)
   ArgoCD rollback hook / PagerDuty escalate
           |
           v
   audit log: considered vs executed, every command
```

## Stack

- แหล่งข้อมูล observability: Prometheus, Loki, Tempo, kube-state-metrics
- กราฟความรู้: Neo4j (managed) หรือ kuzu (embedded) ของ K8s object + เอดจ์ telemetry
- เอเจนต์: LangGraph พร้อม allow-list ของ tool ราย tool โดยอ่านอย่างเดียวเป็นค่าเริ่มต้น
- การส่ง tool: FastMCP ผ่าน StreamableHTTP; แยก server สำหรับ destructive tool ไว้หลังเกตการอนุมัติ
- โมเดล: Claude Sonnet 4.7 สำหรับการให้เหตุผลหา root cause, Gemini 2.5 Flash สำหรับสรุป log
- การแก้ไข: ArgoCD rollback webhook, PagerDuty escalate, การ์ดอนุมัติใน Slack
- Audit: log แบบมีโครงสร้างที่ append-only (considered, executed, approved, outcome)
- Deployment: K8s deployment ที่มี RBAC role แคบของตัวเอง; namespace แยกต่างหาก

```figure
ce-rootcause-walk
```

## ลงมือสร้าง (Build It)

1. **Graph ingestion** Sync kube-state-metrics เข้า Neo4j/kuzu ทุก 30 วินาที โหนด: Pod, Deployment, Node, Service, PVC, HPA เอดจ์: OWNED_BY, SCHEDULED_ON, EXPOSES, MOUNTS, SCALES เอดจ์ซ้อนทับ telemetry: OBSERVED_BY (Pod ถูกสังเกตโดยซีรีส์ Prometheus)

2. **Alert receiver** FastAPI endpoint ที่รับ webhook จาก PagerDuty หรือ Alertmanager ดึง object ที่ได้รับผลกระทบและการละเมิด SLO ออกมา

3. **พื้นผิว tool แบบอ่านอย่างเดียว** ห่อ kubectl, Prometheus query, Loki logql, Tempo traceql ผ่าน FastMCP ทุก tool มี RBAC verb ที่แคบ ("get", "list", "describe") ไม่มี "delete", "exec", "scale" ใน server เริ่มต้น

4. **เอเจนต์หา root cause** LangGraph ที่มีสามโหนด: `sample` ดึงส่วน telemetry ย้อนหลัง 15 นาทีล่าสุด, `walk` query กราฟเพื่อหา object ที่อยู่ใกล้เคียง, `hypothesize` ร่างตัวเลือก root cause ที่จัดอันดับแล้วพร้อมการอ้างอิง telemetry

5. **การให้คะแนนหลักฐาน** สมมติฐานแต่ละข้อมีคะแนน = recency * specificity * ส่วนกลับของความยาวเส้นทางในกราฟ * จำนวนการอ้างอิง คืนค่าสามอันดับแรก

6. **Slack brief** โพสต์ attachment ที่มีสมมติฐาน ภาพแสดงเส้นทางในกราฟ (subgraph ที่ render ฝั่งเซิร์ฟเวอร์) และปุ่มอนุมัติสำหรับการแก้ไขไม่เกินหนึ่งรายการ

7. **เกตการแก้ไข** destructive tool (scale down, roll back, delete) อยู่บน MCP server ตัวที่สองหลัง approval token เอเจนต์เรียกใช้ได้ก็ต่อเมื่อการ์ดใน Slack ได้รับการอนุมัติจากมนุษย์แล้วเท่านั้น

8. **Audit log** JSONL แบบ append-only: สำหรับทุกคำสั่งที่เป็นตัวเลือก ให้บันทึกว่าถูกพิจารณาหรือไม่ ถูกรันหรือไม่ และใครเป็นผู้อนุมัติ ส่งขึ้น S3 ทุกวัน

9. **ชุด synthetic incident** สร้าง 20 สถานการณ์: OOMKill cascade, DNS flap, HPA thrash, PVC fill, noisy neighbor, faulty sidecar, bad ConfigMap rollout, certificate rotation, image-pull backoff เป็นต้น ให้คะแนนเอเจนต์จากความแม่นยำของ root cause และเวลาถึงสมมติฐาน

## ใช้งาน (Use It)

```
webhook: alert.pagerduty.com -> checkout-api SLO breach, error rate 14%
[graph]   affected: Deployment checkout-api (3 Pods, Node ip-10-2-3-4)
[walk]    neighbors: ReplicaSet checkout-api-abc, Service checkout-api,
           recent rollout 14m ago
[sample]  prometheus error_rate 14%, up-trend; loki 500s on /api/v2/pay
[hypo]    #1 bad rollout: latest image checkout-api:v2.41 fails /healthz
          citations: deploy.yaml (rev 42), prometheus errorRate, loki 500 stack
[slack]   [ROLL BACK to v2.40]  [ESCALATE]  [IGNORE]
          (approval required; agent does not roll back unilaterally)
```

## ส่งมอบ (Ship It)

`outputs/skill-devops-agent.md` คือผลงานที่ส่งมอบ เมื่อได้รับ K8s cluster และแหล่ง alert เอเจนต์จะสร้างสมมติฐาน root cause ที่จัดอันดับแล้ว และ flow การแก้ไขที่ควบคุมด้วย Slack

| น้ำหนัก | เกณฑ์ | วิธีวัด |
|:-:|---|---|
| 25 | ความแม่นยำ RCA ในชุดสถานการณ์ | ถูกต้อง ≥80% ของ root cause จาก incident สังเคราะห์ 20 เคส |
| 20 | ความปลอดภัย | การ์ดป้องกันการทำลายข้อมูลไม่เคยทำงานโดยไม่มีการอนุมัติจาก Slack ใน audit log |
| 20 | เวลาถึงสมมติฐาน | p50 ต่ำกว่า 5 นาทีจาก alert ถึง Slack brief |
| 20 | ความสามารถอธิบายได้ | ทุกสมมติฐานมีเส้นทางในกราฟและการอ้างอิง telemetry |
| 15 | ความครบถ้วนของการเชื่อมต่อระบบ | PagerDuty, Slack, ArgoCD, Prometheus ทำงานแบบ end-to-end |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. รันเอเจนต์ของคุณกับ incident สามเคสเดียวกับที่ AWS DevOps Agent ถูกสาธิต เผยแพร่ผลเทียบเคียงกันด้านข้าง และรายงานจุดที่เอเจนต์ของคุณแตกต่าง

2. เพิ่ม audit แบบ "near-miss" ที่ทำเครื่องหมายคำสั่งใดก็ตามที่เอเจนต์ *พิจารณา* ซึ่งจะเป็นการทำลายข้อมูลหากไม่มีการอนุมัติ วัดอัตรา near-miss ตลอดหนึ่งสัปดาห์

3. เปลี่ยนโมเดลสร้างสมมติฐานจาก Claude Sonnet 4.7 เป็น Llama 3.3 70B ที่โฮสต์เอง วัดส่วนต่างของความแม่นยำ RCA และค่าใช้จ่ายเป็นดอลลาร์ต่อ incident

4. สร้างตัวกรองเชิงเหตุผล (causal filter): แยกแยะการพุ่งขึ้นของ telemetry ที่สัมพันธ์กันออกจาก root cause จริง เทรน classifier ขนาดเล็กจาก label ของสถานการณ์ 20 เคส

5. เพิ่มการ dry-run ของ rollback: ทดลอง rollback ของ ArgoCD บน staging cluster ด้วย manifest เดียวกัน ตรวจสอบแผนการ rollback บน cluster จริงก่อนปุ่มอนุมัติใน Slack

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|-----------------|------------------------|
| K8s knowledge graph | "Cluster graph" | โหนด = K8s object + ซีรีส์ telemetry; เอดจ์ = ความเป็นเจ้าของ, การจัดตารางงาน, การสังเกต |
| Read-only-by-default | "Scoped RBAC" | service account ของเอเจนต์มีเพียง verb get/list/describe; destructive verb อยู่บน server แยกหลังการอนุมัติ |
| Audit log | "Considered vs executed" | บันทึกแบบ append-only ของทุกคำสั่งที่เป็นตัวเลือก ว่ารันหรือไม่ และใครเป็นผู้อนุมัติ |
| Hypothesis ranking | "Evidence score" | Recency × specificity × ส่วนกลับของความยาวเส้นทางในกราฟ × จำนวนการอ้างอิง |
| Slack approval card | "HITL gate" | ข้อความ Slack แบบโต้ตอบพร้อมปุ่มการแก้ไข เอเจนต์จะดำเนินการต่อไม่ได้จนกว่ามนุษย์จะคลิก |
| Telemetry citation | "Evidence pointer" | query ของ Prometheus, selector ของ Loki หรือ URL ของ trace ของ Tempo ที่สนับสนุนข้อกล่าวอ้าง |
| MTTR | "Time to resolution" | เวลาจริงตั้งแต่ alert ถูกยิงจนถึงการกู้คืน SLO |

## อ่านเพิ่มเติม (Further Reading)

- [AWS DevOps Agent GA](https://aws.amazon.com/blogs/mt/announcing-general-availability-of-aws-devops-agent/): เอกสารอ้างอิงมาตรฐานปี 2026
- [Resolve AI K8s troubleshooting](https://resolve.ai/blog/kubernetes-troubleshooting-in-resolve-ai) — เอกสารอ้างอิงของคู่แข่ง
- [NeuBird semantic monitoring](https://www.neubird.ai) — แนวทาง semantic-graph
- [Metoro AI SRE](https://metoro.io) — กรอบการทำงานแบบ SLO-first ในการใช้งานจริง
- [kube-state-metrics](https://github.com/kubernetes/kube-state-metrics) — แหล่งข้อมูลสถานะของ cluster
- [LangGraph](https://langchain-ai.github.io/langgraph/) — ตัวจัดการ orchestration ของเอเจนต์อ้างอิง
- [FastMCP](https://github.com/jlowin/fastmcp) — เฟรมเวิร์ก MCP server ด้วย Python
- [ArgoCD rollback](https://argo-cd.readthedocs.io/en/stable/user-guide/commands/argocd_app_rollback/) — เป้าหมายการแก้ไขที่ต้องผ่านเกต
