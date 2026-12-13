# การ autoscale GPU บน Kubernetes — Karpenter, KAI Scheduler, Gang Scheduling (GPU Autoscaling on Kubernetes — Karpenter, KAI Scheduler, Gang Scheduling)

> มีสามชั้น ไม่ใช่ชั้นเดียว Karpenter จัดหา node แบบไดนามิก (ภายในหนึ่งนาที เร็วกว่า Cluster Autoscaler 40%) KAI Scheduler ทำ gang scheduling, topology awareness และ hierarchical queues โดยป้องกันกับดัก partial allocation แบบ 7 จาก 8 ที่ทำให้ 7 node รอและเสียเงินเปล่า เพียงเพราะขาด GPU ไปหนึ่งตัว ตัว autoscaler ระดับแอปพลิเคชัน (NVIDIA Dynamo Planner, llm-d Workload Variant Autoscaler) scale ตามสัญญาณเฉพาะ inference เช่น queue depth และ KV cache utilization ไม่ใช่ CPU หรือ DCGM duty cycle กับดักของ HPA แบบคลาสสิกคือ `DCGM_FI_DEV_GPU_UTIL` เป็นการวัดแบบ duty cycle: 100% อาจหมายถึง 10 requests หรือ 100 requests vLLM จองหน่วยความจำ KV cache ไว้ล่วงหน้า หน่วยความจำจึงไม่เคยกระตุ้นให้ scale down บทเรียนนี้จะสอนให้คุณประกอบสามชั้นเข้าด้วยกัน และหลีกเลี่ยงนโยบาย `WhenEmptyOrUnderutilized` เริ่มต้นของ Karpenter ที่ยกเลิก GPU job ที่กำลังรันอยู่ระหว่าง inference

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy queue-depth autoscaler simulator)
**Prerequisites:** Phase 17 · 02 (Inference Platform Economics), Phase 17 · 04 (Serving Engine Internals)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- วาดไดอะแกรมของชั้น autoscaling ทั้งสาม (การจัดหา node, gang scheduling, ระดับแอปพลิเคชัน) และระบุชื่อเครื่องมือที่ใช้ในแต่ละชั้น
- อธิบายว่าทำไม `DCGM_FI_DEV_GPU_UTIL` จึงเป็นสัญญาณ HPA ที่ผิดสำหรับ vLLM และระบุสัญญาณทดแทนสองตัว (queue depth, KV cache utilization)
- อธิบาย gang scheduling และโหมดความล้มเหลวจาก partial allocation ที่ KAI Scheduler ป้องกัน (GPU 7 จาก 8 ตัวว่างอยู่)
- ระบุ consolidation policy ของ Karpenter (`WhenEmptyOrUnderutilized`) ที่ยกเลิก GPU job ที่กำลังรัน และบอกทางเลือกที่ปลอดภัยในปี 2026

## ปัญหา (The Problem)

ทีมของคุณปล่อย service ที่ให้บริการ LLM บน Kubernetes คุณตั้งค่า HPA โดยใช้ `DCGM_FI_DEV_GPU_UTIL` เป็นสัญญาณ ระหว่างเวลาทำการ service ติดอยู่ที่ utilization 100% HPA ไม่ scale up เลย เพราะมันคิดว่าระบบเต็มอยู่แล้ว คุณเพิ่ม replica ด้วยมือ TTFT ลดลง แต่ HPA ก็ยังไม่ scale สัญญาณกำลังหลอกคุณอยู่

อีกเรื่องหนึ่ง คุณใช้ Cluster Autoscaler สำหรับ node prompt ขนาด 1M token เข้ามาตอนตีสอง คลัสเตอร์ใช้เวลา 3 นาทีในการจัดหา node request จึง timeout

และอีกเรื่องหนึ่ง คุณ deploy โมเดล 70B ที่ต้องใช้ GPU 8 ตัวบนสอง node คลัสเตอร์มี GPU ว่าง 7 ตัวกระจายอยู่ในสาม node และขาดอีก 1 ตัว Cluster Autoscaler จัดหา node ให้เพื่อ GPU ที่ขาดตัวเดียว GPU 7 ตัวที่ถูกจองไว้นั่งว่างอยู่ 4 นาที เผาเงินทิ้งไปขณะที่ Kubernetes กำลังเอา GPU ตัวสุดท้ายขึ้นมา

สามชั้น มีโหมดความล้มเหลวสามแบบที่ต่างกัน การ autoscale ที่รับรู้ GPU ในปี 2026 ไม่ใช่แค่ "เปิด HPA" แต่คือการประกอบการจัดหา node, gang scheduling และ autoscaling ที่ใช้สัญญาณระดับแอปพลิเคชันเข้าด้วยกัน

## แนวคิด (The Concept)

### ชั้นที่ 1 — การจัดหา node (Karpenter)

Karpenter ตรวจดู pod ที่รออยู่และจัดหา node ภายในราว 45-60 วินาที (Cluster Autoscaler ปกติใช้ 90-120 วินาทีสำหรับ GPU node) มันเลือก instance type แบบไดนามิกตามข้อจำกัด `NodePool` ถ้า pod ของคุณต้องการ H100 แปดตัวและคลัสเตอร์ไม่มี node ที่ตรงกัน Karpenter จะจัดหา node ให้โดยตรง แทนที่จะ scale group ที่มีอยู่

**กับดัก consolidation**: `consolidationPolicy: WhenEmptyOrUnderutilized` ค่าเริ่มต้นของ Karpenter อันตรายสำหรับ GPU pool มันจะยกเลิก GPU node ที่กำลังทำงานเพื่อย้าย pod ไปยัง instance ที่ถูกกว่าและมีขนาดพอดีกว่า สำหรับ inference นั่นหมายถึงการไล่ request ที่กำลังรันออกและต้องโหลดโมเดล 70B ใหม่บน node ใหม่ ความเสียหายคือความจุที่หายไปหลายนาทีและ request ที่ล้มเหลว

การตั้งค่าที่ปลอดภัยสำหรับ GPU pool:

```yaml
disruption:
  consolidationPolicy: WhenEmpty
  consolidateAfter: 1h
```

การตั้งค่านี้ให้ Karpenter consolidate เฉพาะ node ที่ว่างจริงหลังผ่านไปหนึ่งชั่วโมง และไม่เคยไล่ job ที่กำลังรันออก

### ชั้นที่ 2 — gang scheduling (KAI Scheduler)

KAI Scheduler (เดิมชื่อโปรเจกต์ "Karp" ก่อนเปลี่ยนชื่อ) ทำสิ่งที่ kube-scheduler ค่าเริ่มต้นทำไม่ได้:

**Gang scheduling** — schedule แบบทั้งหมดหรือไม่มีเลย pod สำหรับ distributed inference ที่ต้องการ GPU 8 ตัว จะเริ่มทำงานพร้อมกันทั้ง 8 ตัว หรือไม่เริ่มเลยสักตัว ถ้าไม่มีสิ่งนี้ คุณจะเจอกับดัก partial allocation: pod 7 จาก 8 ตัวเริ่มทำงาน รอไปเรื่อย ๆ และเผาเงิน

**Topology awareness** — รู้ว่า GPU ตัวไหนใช้ NVLink ร่วมกัน ตัวไหนอยู่ rack เดียวกัน ตัวไหนมี InfiniBand เชื่อมถึงกัน แล้ววาง pod ให้สอดคล้อง workload tensor-parallel ของ DeepSeek-V3 67B ต้องอยู่ใน NVLink domain เดียว และ KAI Scheduler ก็รักษาเงื่อนไขนี้

**Hierarchical queues** — หลายทีมแข่งกันใช้ GPU pool เดียวกันด้วยระดับความสำคัญและ quota production ของทีม A จะถูก preempt โดย training job ของทีม B ได้ก็ต่อเมื่อกฎ priority อนุญาตเท่านั้น

KAI ถูก deploy คู่กับ kube-scheduler ในฐานะ secondary scheduler และคุณต้อง annotate workload เพื่อให้ใช้มัน Ray และ vLLM production-stack ต่างก็ทำงานร่วมกับมันได้

### ชั้นที่ 3 — สัญญาณระดับแอปพลิเคชัน

**กับดักของ HPA**: `DCGM_FI_DEV_GPU_UTIL` เป็นเมตริกแบบ duty cycle คือวัดว่า GPU กำลังทำงานอยู่หรือไม่ในแต่ละช่วงการสุ่มตัวอย่าง utilization 100% อาจหมายถึง 10 concurrent requests หรือ 100 requests GPU ก็ยุ่งทั้งสองกรณี การ scale ตาม duty cycle คือการ scale โดยไม่รู้ว่ากำลังทำอะไร

ที่แย่กว่านั้นคือ vLLM และ engine อื่นที่คล้ายกันจองหน่วยความจำ KV cache ไว้ล่วงหน้า (สูงสุดถึง `--gpu-memory-utilization`) การใช้หน่วยความจำจะอยู่ใกล้ 90% แม้จะมีแค่หนึ่ง request HPA ที่อิงหน่วยความจำจึงไม่เคย scale down

**สัญญาณทดแทนในปี 2026**:

- Queue depth (จำนวน request ที่รอ prefill)
- KV cache utilization (สัดส่วนของ block ที่จัดสรรให้ sequence ที่กำลังทำงาน)
- P99 TTFT ต่อ replica (สัญญาณ SLA ของคุณ)
- Goodput (จำนวน request ต่อวินาทีที่ผ่าน SLO ทั้งหมด)

NVIDIA Dynamo Planner และ llm-d Workload Variant Autoscaler รับสัญญาณเหล่านี้และ scale จำนวน replica พวกมันแทนที่ HPA ทั้งหมดสำหรับการให้บริการ LLM

### เลือกใช้อะไรเมื่อไร

| การตัดสินใจ scale | เครื่องมือ |
|----------------|------|
| เพิ่ม/ลด node | Karpenter |
| จัดตารางงาน multi-GPU | KAI Scheduler |
| เพิ่ม/ลด replica | Dynamo Planner / llm-d WVA (หรือ HPA แบบกำหนดเองที่อิง queue depth) |
| เลือกชนิด GPU | Karpenter NodePool |
| preempt งานความสำคัญต่ำ | KAI Scheduler queues |

### Disaggregated prefill/decode ทำให้ทุกอย่างซับซ้อนขึ้น

ถ้าคุณรัน disaggregated prefill/decode (Phase 17 · 17) คุณจะมี pod สองประเภทที่มีตัวกระตุ้นการ scale ต่างกัน: prefill pod scale ตาม queue depth ส่วน decode pod scale ตาม KV cache pressure llm-d เปิดเผยสิ่งเหล่านี้เป็น `Services` แยกกัน พร้อม HPA ต่อบทบาท อย่าพยายามใส่ HPA ตัวเดียวไว้หน้าทั้งสองประเภท

### Cold start ก็สำคัญที่นี่เช่นกัน

การลด cold start (Phase 17 · 10) คือจุดที่เวลาการจัดหา node กลายเป็นสิ่งที่ผู้ใช้มองเห็น การ warm-up 45-60 วินาทีของ Karpenter บวกการโหลดโมเดล 20GB และการ init engine ทำให้ request ที่เริ่มจากศูนย์ใช้เวลา 2-5 นาที ให้เก็บ warm pool (`min_workers=1`) ไว้สำหรับเส้นทางที่ SLO สำคัญ หรือใช้ checkpointing แบบ Modal ที่ชั้นแอปพลิเคชัน

### ตัวเลขที่ควรจำ

- การจัดหา node ของ Karpenter: ~45-60 วินาที เทียบกับ Cluster Autoscaler ~90-120 วินาที (GPU node)
- KAI Scheduler ป้องกันการสูญเสียจาก partial allocation — กับดัก 7 จาก 8
- `DCGM_FI_DEV_GPU_UTIL` เป็นสัญญาณ HPA: ใช้ไม่ได้ ให้ใช้ queue depth หรือ KV utilization แทน
- `WhenEmptyOrUnderutilized` ของ Karpenter: ยกเลิก GPU job ที่กำลังรัน ใช้ `WhenEmpty + consolidateAfter: 1h` สำหรับ inference

```figure
autoscaling
```

## ลงมือใช้ (Use It)

`code/main.py` จำลอง autoscaler สามชั้นบน workload GPU ที่มีการพุ่งขึ้นเป็นช่วง ๆ เปรียบเทียบ HPA แบบ naive (duty cycle), HPA ที่อิง queue-depth และการ scale แบบ KAI gang-scheduled รายงาน request ที่รับไม่ได้, นาทีของ GPU ที่ว่าง และคะแนนรวม

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-gpu-autoscaler-plan.md` จากโครงสร้างคลัสเตอร์, รูปแบบ workload และ SLO ที่กำหนด มันออกแบบแผน autoscaling สามชั้น

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ภายใต้ workload ที่พุ่งขึ้นเป็นช่วง ๆ HPA แบบ duty-cycle ที่ naive ทำ request หล่นไปกี่รายการที่ queue-depth HPA จับได้ ความต่างนี้มาจากไหน
2. ออกแบบ Karpenter NodePool สำหรับคลัสเตอร์ที่ให้บริการ Llama 3.3 70B FP8 บน H100 SXM5 ระบุ `capacity-type`, `disruption.consolidationPolicy`, `consolidateAfter` และ taint ที่จะกันไม่ให้ workload ที่ไม่ใช่ GPU เข้ามาบน node เหล่านี้
3. ทีมของคุณรายงานว่า deployment ค้างอยู่ใน Pending เพราะ "มี GPU ว่างแต่ pod ไม่ถูก schedule" จงวินิจฉัยว่าเป็นปัญหาของ Karpenter, kube-scheduler หรือ KAI Scheduler และ metric ใดจะยืนยันได้
4. เลือกสัญญาณหนึ่งสำหรับ autoscale prefill pod ที่แยกออกมา และสัญญาณอีกตัวสำหรับ decode pod พร้อมให้เหตุผลทั้งสองอย่าง
5. คำนวณต้นทุนของ `WhenEmptyOrUnderutilized` consolidation trap บน production service ที่ทำงาน 24x7 ซึ่งโดยเฉลี่ยมีเหตุการณ์ทำให้ request หล่น 60 ครั้งต่อวัน ที่ P99 TTFT > 10 วินาที

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายที่แท้จริง |
|------|----------------|------------------------|
| Karpenter | "ตัวจัดหา node" | Kubernetes node autoscaler ที่จัดหาได้ภายในไม่ถึงหนึ่งนาที |
| Cluster Autoscaler | "ตัว scale แบบเก่า" | รุ่นก่อนหน้าของ Kubernetes node autoscaler ช้ากว่าและทำงานแบบ group |
| KAI Scheduler | "ตัว schedule GPU" | secondary scheduler สำหรับ gang + topology + queues |
| Gang scheduling | "ทั้งหมดหรือไม่มีเลย" | schedule pod N ตัวแบบ atomic หรือเลื่อนทั้งหมดออกไป |
| Topology awareness | "รู้ rack" | วาง pod ตามการจัดวาง NVLink/IB/rack |
| `DCGM_FI_DEV_GPU_UTIL` | "utilization ของ GPU" | เมตริก duty-cycle ไม่ใช่สัญญาณ scale สำหรับ LLM |
| Queue depth | "request ที่รออยู่" | สัญญาณ HPA ที่ถูกต้องสำหรับการ scale แบบ prefill-bound |
| KV cache utilization | "แรงกดดันหน่วยความจำ" | สัญญาณ HPA ที่ถูกต้องสำหรับการ scale แบบ decode-bound |
| Consolidation | "การ consolidate ของ Karpenter" | การยกเลิก node เพื่อย้ายไปยัง instance type ที่ถูกกว่า |
| `WhenEmpty + 1h` | "consolidation ที่ปลอดภัย" | นโยบายที่ไม่ไล่ GPU job ที่กำลังรันออก |
## อ่านเพิ่มเติม (Further Reading)

- [KAI Scheduler GitHub](https://github.com/kai-scheduler/KAI-Scheduler) — เอกสารการออกแบบและตัวอย่างการตั้งค่า
- [Karpenter Disruption Controls](https://karpenter.sh/docs/concepts/disruption/) — ความหมายของนโยบาย consolidation และค่าเริ่มต้นที่ปลอดภัยสำหรับ GPU
- [NVIDIA — Disaggregated LLM Inference on Kubernetes](https://developer.nvidia.com/blog/deploying-disaggregated-llm-inference-workloads-on-kubernetes/) — สัญญาณการสเกลของ Dynamo Planner
- [Ray docs — KAI Scheduler for RayClusters](https://docs.ray.io/en/latest/cluster/kubernetes/k8s-ecosystem/kai-scheduler.html) — รูปแบบการทำงานร่วมกับ Ray
- [AWS EKS Compute and Autoscaling Best Practices](https://docs.aws.amazon.com/eks/latest/best-practices/aiml-compute.html) — แนวทางปฏิบัติเฉพาะสำหรับ Kubernetes แบบ managed
- [llm-d GitHub](https://github.com/llm-d/llm-d) — การออกแบบ Workload Variant Autoscaler
