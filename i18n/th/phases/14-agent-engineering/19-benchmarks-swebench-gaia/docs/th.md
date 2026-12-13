# เกณฑ์วัดประสิทธิภาพ: SWE-bench, GAIA, AgentBench (Benchmarks: SWE-bench, GAIA, AgentBench)

> สาม Benchmarks เป็นหลักในการประเมิน agent ในปี 2026 SWE-bench ทดสอบการแก้ patch ของโค้ด GAIA ทดสอบการใช้เครื่องมือแบบ generalist AgentBench ทดสอบการให้เหตุผลข้ามหลาย environment ให้รู้โครงสร้างของแต่ละตัว ประวัติ contamination และสิ่งที่มันไม่ได้วัด

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 06 (Tool Use)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ test harness ของ SWE-bench (FAIL_TO_PASS) และอธิบายว่าทำไมมันถูกควบคุมด้วย unit test
- อธิบายว่าทำไม SWE-bench Verified (OpenAI, 500 tasks) ถึงมีอยู่ และมันตัดอะไรออก
- อธิบายการออกแบบของ GAIA: ง่ายสำหรับมนุษย์ ยากสำหรับ AI และมีสามระดับความยาก
- ระบุ environment ทั้งแปดของ AgentBench และอุปสรรคหลักของ LLM แบบ open-source
- สรุปผลการค้นพบเรื่อง contamination ของ SWE-bench+ และผลกระทบที่ตามมา

## ปัญหา (The Problem)

Leaderboard บอกคุณได้แค่ว่าโมเดลไหนชนะใน benchmark หนึ่ง แต่มันไม่ได้บอกคุณว่า:

- Benchmark นั้นมี contamination หรือไม่ (มี solution อยู่ใน training data หรือมี test leakage)
- Benchmark วัดสิ่งที่คุณสนใจจริงหรือไม่ (โค้ด หรือ browsing หรือ generalist)
- Evaluator นั้นแข็งแรงหรือไม่ (AST matching, state checks, human review)

ให้รู้จัก benchmark หลักทั้งสามและจุดที่มันล้มเหลวก่อนที่คุณจะอ้างตัวเลขใดๆ

## แนวคิดหลัก (The Concept)

### SWE-bench (Jimenez et al., ICLR 2024 oral)

- GitHub issue จริง 2,294 รายการจาก Python repo ยอดนิยม 12 ตัว
- Agent ได้รับ: codebase ณ commit ก่อนการแก้ไข และ issue description เป็นภาษาธรรมชาติ
- Agent ผลิต: patch
- Evaluator: apply patch แล้วรัน test suite ของ repo patch ต้องทำให้ FAIL_TO_PASS tests เปลี่ยนจากล้มเหลวเป็นผ่าน โดยไม่ทำให้ PASS_TO_PASS tests พัง

SWE-agent (Yang et al., 2024) ทำได้ 12.5% ตอนเปิดตัว โดยเน้นที่ agent-computer interface (คำสั่งของ file editor และ search syntax ที่โมเดลเข้าใจ)

### SWE-bench Verified

OpenAI, Aug 2024 เป็น subset จำนวน 500 tasks ที่มนุษย์คัดสรร ตัด issue ที่คลุมเครือ test ที่ไม่น่าเชื่อถือ และ task ที่วิธีแก้ไม่ชัดเจนออก เป็น benchmark หลักสำหรับคำถามที่ว่า "agent ของคุณส่ง patch ที่ใช้งานได้จริงหรือไม่"

### Contamination

- มากกว่า 94% ของ issue ใน SWE-bench มีวันที่ก่อน cutoff ของโมเดลส่วนใหญ่
- **SWE-bench+** พบว่า 32.67% ของ patch ที่สำเร็จรั่วไหล solution ผ่าน issue text (โมเดลเห็นวิธีแก้ในคำอธิบาย) และ 31.08% น่าสงสัยเพราะ test coverage อ่อน
- Verified สะอาดกว่า แต่ก็ไม่ได้ปลอดจาก contamination

ผลในทางปฏิบัติ: โมเดลที่ได้ 50% บน SWE-bench อาจได้แค่ 35% บน SWE-bench+ ถ้าคุณจะอ้างผลของ SWE-bench ให้รายงานทั้งสองค่าเสมอ

### GAIA (Mialon et al., Nov 2023)

- 466 คำถาม; 300 ข้อถูกเก็บไว้สำหรับ private leaderboard ที่ huggingface.co/gaia-benchmark
- ปรัชญาการออกแบบ: "ง่ายตามแนวคิดสำหรับมนุษย์ (92%) แต่ยากสำหรับ AI (GPT-4 พร้อม plugins: 15%)"
- ทดสอบการให้เหตุผล multi-modality, web, การใช้เครื่องมือ
- มีสามระดับความยาก; ระดับ 3 ต้องใช้ tool chain ที่ยาวข้ามหลาย modality

GAIA คือสิ่งที่คุณรันเพื่อวัด "ความสามารถแบบ generalist" อย่าสับสนกับ benchmark ที่เฉพาะกับโค้ด

### AgentBench (Liu et al., ICLR 2024)

- 8 environments ครอบคลุมโค้ด (Bash, DB, KG), เกม (Alfworld, LTP), web (WebShop, Mind2Web) และการสร้างเนื้อหาแบบ open-ended
- Multi-turn ประมาณ 4k-13k turns ต่อ split
- ผลการค้นพบหลัก: การให้เหตุผลระยะยาว การตัดสินใจ และการทำตามคำสั่งเป็นอุปสรรคของ OSS LLM ในการตามทันโมเดลเชิงพาณิชย์

### What these do not measure

- ต้นทุนการดำเนินงานจริง (tokens, wall-clock)
- พฤติกรรมด้านความปลอดภัยภายใต้สภาวะ adversarial
- ประสิทธิภาพในโดเมนของคุณ (ใช้ eval ของคุณเอง บทเรียนที่ 30)
- Tail failures (benchmark หาค่าเฉลี่ย ส่วนผู้ดูแล production สนใจ 1% ที่แย่ที่สุด)

### Where benchmarking goes wrong

- **การยึดติดกับตัวเลขเดียว** SWE-bench 50% บอกคุณได้น้อยกว่าการกระจายของ P50/P75/P95 ของต้นทุนและจำนวน step
- **การอ้างผลที่มี contamination** การรายงาน SWE-bench โดยไม่กล่าวถึง Verified หรือ SWE-bench+ ทำให้เข้าใจผิด
- **การใช้ benchmark เป็นเป้าหมายในการพัฒนา** การ optimize เพื่อ benchmark ทำให้ผลต่างไปจากการใช้งานจริงใน production

```figure
ae-swebench-gate
```

## ลงมือสร้าง (Build It)

`code/main.py` เขียน toy harness แบบ SWE-bench:

- Synthetic bug-fix tasks (3 tasks)
- "Agent" แบบ scripted ที่เสนอ patch
- Test runner ที่ตรวจ FAIL_TO_PASS (bug ถูกแก้แล้ว) และ PASS_TO_PASS (ไม่มีอะไรพัง)
- GAIA-style difficulty classifier ที่อิงจากความลึกของการแยกคำถาม

รันมัน:

```
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์จะแสดง resolution rate ต่อ task และต่อระดับความยาก และทำให้กฎของ evaluator เห็นเป็นรูปธรรม

## นำไปใช้งาน (Use It)

- **SWE-bench Verified** สำหรับ code agent ให้รายงานคะแนน Verified เสมอ
- **GAIA** สำหรับ agent แบบ generalist ใช้ split ของ private leaderboard
- **AgentBench** สำหรับการเปรียบเทียบข้ามหลาย environment
- **Custom evals** (บทเรียนที่ 30) สำหรับรูปแบบจริงของ product คุณ

## นำขึ้นระบบจริง (Ship It)

`outputs/skill-benchmark-harness.md` สร้าง harness แบบ SWE-bench สำหรับคู่ codebase-task ใดก็ได้ โดยควบคุมด้วย FAIL_TO_PASS / PASS_TO_PASS

## แบบฝึกหัด (Exercises)

1. พอร์ต toy harness ให้รันบน repo จริง (เลือกหนึ่งตัวของคุณ) เขียน FAIL_TO_PASS tests 3 ตัวสำหรับ bug ที่รู้อยู่แล้ว
2. เพิ่ม metric จำนวน step บน 3 tasks ของคุณ ต้องใช้กี่ agent step ต่อหนึ่งการแก้ไขที่สำเร็จ
3. อ่านบทความของ SWE-bench+ เขียนการตรวจ solution leakage (pattern-match issue text กับ diff)
4. ดาวน์โหลดคำถาม GAIA จาก public split ลองไล่ดูว่า agent ระดับ GPT-4 จะทำอะไร และต้องใช้เครื่องมือใดบ้าง
5. อ่าน per-environment breakdown ของ AgentBench environment ไหนสะท้อน product surface ของคุณ และ "SOTA" ใน environment นั้นหน้าตาเป็นอย่างไร

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| SWE-bench | "Benchmark สำหรับ code agent" | GitHub issues 2,294 รายการ; patch ต้องทำให้ FAIL_TO_PASS tests เปลี่ยนเป็นผ่าน |
| SWE-bench Verified | "SWE-bench ที่สะอาด" | 500 tasks ที่มนุษย์คัดสรร จาก OpenAI |
| FAIL_TO_PASS | "Fix gate" | Tests ที่เคยล้มเหลวและต้องผ่านหลังจาก patch |
| PASS_TO_PASS | "No-regression gate" | Tests ที่เคยผ่านและต้องยังผ่านอยู่ |
| GAIA | "Generalist benchmark" | คำถาม multi-tool 466 ข้อ ที่มนุษย์ทำได้ง่ายแต่ AI ทำยาก |
| AgentBench | "Multi-env benchmark" | 8 environments; multi-turn ระยะยาว |
| Contamination | "Training-set leak" | Tasks ของ benchmark ปรากฏอยู่ใน training data ของโมเดล |
| SWE-bench+ | "Contamination audit" | พบ solution leakage 32.67% ใน patch ของ SWE-bench ที่สำเร็จ |

## อ่านเพิ่มเติม (Further Reading)

- [Jimenez et al., SWE-bench (arXiv:2310.06770)](https://arxiv.org/abs/2310.06770) — benchmark ต้นฉบับ
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/) — subset ที่คัดสรรแล้ว
- [Mialon et al., GAIA (arXiv:2311.12983)](https://arxiv.org/abs/2311.12983) — benchmark แบบ generalist
- [Liu et al., AgentBench (arXiv:2308.03688)](https://arxiv.org/abs/2308.03688) — ชุด multi-environment
