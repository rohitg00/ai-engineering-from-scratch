# ความปลอดภัย — การจัดการ Secrets, การหมุนเวียน API Key, Audit Log และ Guardrails (Security — Secrets, API Key Rotation, Audit Logs, Guardrails)

> กำจัดปัญหา secret กระจัดกระจายด้วย vault ส่วนกลาง (HashiCorp Vault, AWS Secrets Manager, Azure Key Vault) ห้ามเก็บ credential ไว้ในไฟล์ config, ไฟล์ env ใน VCS หรือ spreadsheet ใช้ IAM role แทน static key และใช้ OIDC สำหรับ CI/CD แพตเทิร์น AI gateway คือคำตอบของปี 2026: แอปส่งคำขอไปยัง gateway แล้ว gateway ดึง credential จาก vault ตอน runtime เมื่อหมุนเวียนค่าใน vault แอปทั้งหมดจะได้ค่าใหม่ภายในไม่กี่นาที ไม่ต้อง redeploy และไม่ต้องมีข้อความใน Slack ถามว่า “ใครมี key ใหม่” นโยบายการหมุนเวียนไม่เกิน 90 วัน และสแกนด้วย TruffleHog / GitGuardian / Gitleaks ทุก commit Zero-trust: MFA, SSO, RBAC/ABAC, token อายุสั้น และ device posture การ scrub PII ใช้ entity recognition เพื่อ mask PHI/PII ก่อนส่งต่อ การ tokenize ที่สม่ำเสมอ (แนวทาง Mesh) จับคู่ค่าที่ละเอียดอ่อนกับ placeholder ที่คงที่ ทำให้ LLM รักษาความหมายของโค้ดและความสัมพันธ์ไว้ได้ Network egress: บริการ LLM อยู่ใน VPC/VNet subnet เฉพาะ อนุญาตเฉพาะ `api.openai.com`, `api.anthropic.com` เป็นต้น และบล็อก outbound อื่นทั้งหมด ตัวกระตุ้นเหตุการณ์ปี 2026 คือการโจมตี supply chain ของ Vercel ที่ credential ของ CI/CD ถูกเจาะ ทำให้ env var ถูกขโมยออกจากการ deploy ของลูกค้าหลายพันราย

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy PII-scrubber + audit-log writer)
**Prerequisites:** Phase 17 · 19 (AI Gateways), Phase 17 · 13 (Observability)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- ระบุ anti-pattern สี่แบบของการจัดการ secret (ไฟล์ config ใน VCS, env ที่ hardcode, spreadsheet, static key) และบอกสิ่งที่ควรใช้แทน
- อธิบายแพตเทิร์น AI gateway ที่ดึงจาก vault ในฐานะมาตรฐานการใช้งานจริงของปี 2026
- เขียน PII scrubber ที่ tokenize อย่างสม่ำเสมอ (ค่าเดิม → placeholder เดิม) เพื่อให้ความหมายยังคงอยู่
- ระบุเหตุการณ์ supply chain ของ Vercel ปี 2026 และสิ่งที่เหตุการณ์นี้สอนเรื่องความปลอดภัยของ credential ใน CI/CD

## ปัญหา (The Problem)

วันหนึ่ง intern commit `.env` ที่มี API key เข้าไป แล้วลบออกอย่างรวดเร็ว แต่ key ยังคงอยู่ในประวัติของ git การสแกนของ GitGuardian จับได้ และขั้นตอนการหมุนเวียนของทีมคือ “แจ้งทีมใน Slack, อัปเดตไฟล์ config 40 ไฟล์, แล้ว redeploy ทุกบริการ” ผ่านไป 8 ชั่วโมง บริการครึ่งหนึ่งกลับมาทำงานแล้ว อีกครึ่งหนึ่งยังต้องรอช่วง deploy

อีกเรื่องหนึ่ง ข้อความของผู้ใช้มีประโยค “My SSN is 123-45-6789.” แล้วข้อความนี้ถูกส่งไปยัง OpenAI ทั้งที่คุณมี BAA แต่นโยบายภายในกำหนดให้ mask PII ก่อนส่งต่อ และทีมไม่ได้ทำ

อีกเรื่องหนึ่ง LLM pod ใน EKS cluster ของคุณเข้าถึง host ใดก็ได้บนอินเทอร์เน็ต มีคนขโมยข้อมูลผ่านการ lookup DNS ไปยังโดเมนที่ผู้โจมตีควบคุม และไม่มีอะไรบล็อกไว้

การรักษาความปลอดภัยของบริการ LLM ต้องครอบคลุมทั้งสามช่องทางนี้ และต้องพิสูจน์ได้ภายหลัง ได้แก่ credential ที่ backed ด้วย vault, การ scrub PII, การกรอง network egress และ audit log ที่ใช้เป็นหลักฐาน

## แนวคิด (The Concept)

### Vault กลาง + การดึงด้วย IAM role

**Vault**: HashiCorp Vault, AWS Secrets Manager, Azure Key Vault, GCP Secret Manager เป็นแหล่งข้อมูลเดียวที่เชื่อถือได้

**IAM role**: แอป/gateway ยืนยันตัวตนด้วย IAM identity ของตนเอง ไม่ใช้ static key Vault จะคืนค่า secret ให้ตลอดอายุของ token

**แพตเทิร์น AI gateway**: gateway ดึง `OPENAI_API_KEY` จาก vault ณ เวลาที่รับคำขอ เมื่อหมุนเวียนค่าใน vault คำขอถัดไปจะได้ key ใหม่ ไม่ต้อง redeploy

### นโยบายการหมุนเวียนไม่เกิน 90 วัน

ใช้กับ API key ทั้งหมด, root token ของ vault และ credential ของ CI/CD ใช้การหมุนเวียนอัตโนมัติเมื่อทำได้ การหมุนเวียนด้วยมือต้องถูกบันทึกและติดตาม

### การสแกน secret

- **TruffleHog**: ใช้ regex + entropy บน commit
- **GitGuardian**: เชิงพาณิชย์ มีความแม่นยำสูง
- **Gitleaks**: open source รันใน CI ได้

สแกนทุก commit และบล็อก PR หากตรวจพบ secret ใหม่

### นโยบาย Zero-trust

- บังคับใช้ MFA กับทุกบัญชี
- SSO ผ่าน SAML/OIDC
- RBAC (role-based) หรือ ABAC (attribute-based) สำหรับการควบคุมการเข้าถึงที่ละเอียด
- token อายุสั้น (หลายชั่วโมง ไม่ใช่หลายวัน)
- Device posture: อนุญาตเฉพาะอุปกรณ์ขององค์กรที่เข้ารหัส disk แล้ว

### การ scrub PII / PHI

ก่อนที่ prompt จะออกจาก infra ของคุณ:

1. Entity recognition (spaCy NER, Presidio หรือเชิงพาณิชย์)
2. Mask entity ที่ตรงกัน: `"My SSN is 123-45-6789"` → `"My SSN is [SSN_TOKEN_A3F]"`
3. การ tokenize ที่สม่ำเสมอ (แนวทาง Mesh): ค่าเดิมจับคู่กับ placeholder เดิม เพื่อให้ LLM รักษาความสัมพันธ์ไว้ได้
4. การ reverse mapping แบบเลือกได้สำหรับ response ของ LLM

Regex filter แบบ static จับรูปแบบพื้นฐานได้ ส่วน NER จับได้มากกว่า ใช้ทั้งสองอย่าง

### Guardrails ฝั่ง input และ output

Input: บล็อก jailbreak ที่รู้จัก และหัวข้อต้องห้าม และจำกัดอัตราคำขอต่อผู้ใช้

Output: ใช้ regex scrub หา secret ที่รั่วไหล (รูปแบบ API key, รูปแบบอีเมลในบริบทการปฏิเสธ) และใช้ classifier ตรวจการละเมิดนโยบาย

### Whitelist สำหรับ network egress

บริการ LLM อยู่ใน subnet เฉพาะ:
- อนุญาต: `api.openai.com`, `api.anthropic.com`, endpoint ของ vector DB และ endpoint ของ vault
- ที่เหลือ: ทิ้งทั้งหมด
- DNS ผ่าน resolver ที่อนุญาตเฉพาะรายการใน allowlist (เพื่อป้องกันการขโมยข้อมูลผ่าน DNS tunneling)

### Audit log

log ที่เปลี่ยนแปลงไม่ได้ของทุกการเรียก LLM ประกอบด้วย:
- Timestamp
- ผู้ใช้ / tenant
- Prompt hash (ไม่ใช่ prompt ดิบ เพื่อความเป็นส่วนตัว)
- โมเดลและเวอร์ชัน
- จำนวน token
- ค่าใช้จ่าย
- Response hash
- guardrail ที่ถูกกระตุ้น

เก็บรักษาตามข้อกำหนดด้านกฎระเบียบ (SOC 2 เก็บ 1 ปี, HIPAA เก็บ 6 ปี)

### เหตุการณ์ Vercel ปี 2026

การโจมตี supply chain: credential ของ CI/CD ที่ถูกเจาะทำให้ env var ถูกขโมยออกจาก deployment ของลูกค้าหลายพันราย บทเรียนคือ credential ของ CI/CD มีค่าเท่ากับ credential ของ production เก็บไว้ใน vault จำกัดขอบเขตให้แคบ และหมุนเวียนบ่อย

### ตัวเลขที่ควรจำ

- นโยบายการหมุนเวียน: ไม่เกิน 90 วัน
- สแกนทุก commit: TruffleHog / GitGuardian / Gitleaks
- Vercel 2026: credential ของ CI/CD ถูกเจาะ → env var ของลูกค้าหลายพันรายรั่วไหล
- การเก็บ audit log: SOC 2 = 1 ปี, HIPAA = 6 ปี

```figure
i4-vault-rotation
```

## ลงมือใช้ (Use It)

`code/main.py` เขียน PII scrubber แบบง่ายที่ tokenize อย่างสม่ำเสมอ และ audit log แบบ append-only

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-llm-security-plan.md` โดยพิจารณาขอบเขตด้านกฎระเบียบและสถานะปัจจุบัน แล้ววางแผนการย้ายไป vault, scrubber, egress และ audit log

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ส่งสอง prompt ที่อ้างถึง SSN เดียวกัน แล้วตรวจว่าทั้งสองได้ placeholder เดียวกัน
2. ออกแบบนโยบาย network egress สำหรับการ deploy vLLM บน EKS ที่เรียก OpenAI, Anthropic และ Weaviate
3. คุณพบ key ในประวัติ git ที่มีอายุสองปี การตอบสนองที่ถูกต้องคืออะไร หมุนเวียน key, ล้างประวัติ หรือทำทั้งสองอย่าง จงให้เหตุผล
4. audit log ของคุณโตขึ้น 10 GB ต่อวัน ออกแบบชั้นการเก็บรักษา (hot 30 วัน, warm 12 เดือน, cold 6 ปี)
5. โต้แย้งว่า reverse-tokenization (แทนค่าจริงกลับเข้าไปใน response ของ LLM) คุ้มกับความซับซ้อนที่เพิ่มขึ้นหรือไม่ เทียบกับการคงให้ placeholder มองเห็นได้

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักเรียกว่า | ความหมายจริง |
|------|----------------|------------------------|
| Vault | "secrets store" | บริการจัดการ credential แบบรวมศูนย์ |
| IAM role | "identity-based auth" | role ที่แอปรับมาใช้ และคืน credential อายุสั้น |
| OIDC for CI/CD | "cloud-issued tokens" | ไม่มี static key ใน CI การยืนยันตัวตนผ่าน OIDC |
| TruffleHog / GitGuardian / Gitleaks | "secret scanners" | การตรวจจับ secret ตอน commit |
| RBAC / ABAC | "access control" | role-based เทียบกับ attribute-based |
| PII scrubbing | "data masking" | ลบหรือ tokenize entity ที่ละเอียดอ่อน |
| Consistent tokenization | "stable placeholders" | ค่าเดิม → token เดิมทุกครั้ง |
| Mesh approach | "Mesh tokenization" | แพตเทิร์น tokenization ที่รักษาความหมาย |
| Egress whitelist | "outbound allowlist" | อนุญาตให้เข้าถึงเฉพาะโดเมนที่ได้รับอนุญาต |
| Audit log | "immutable history" | บันทึกแบบ append-only เพื่อการตรวจสอบ |

## อ่านเพิ่มเติม (Further Reading)

- [Doppler — Advanced LLM Security](https://www.doppler.com/blog/advanced-llm-security)
- [Portkey — Manage LLM API keys with secret references](https://portkey.ai/blog/secret-references-ai-api-key-management/)
- [Datadog — LLM Guardrails Best Practices](https://www.datadoghq.com/blog/llm-guardrails-best-practices/)
- [JumpServer — Secrets Management Best Practices 2026](https://www.jumpserver.com/blog/secret-management-best-practices-2026)
- [Microsoft Presidio](https://github.com/microsoft/presidio) — การตรวจจับและ anonymize PII
- [HashiCorp Vault docs](https://developer.hashicorp.com/vault/docs)
