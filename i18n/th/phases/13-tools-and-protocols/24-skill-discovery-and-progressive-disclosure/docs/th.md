# การค้นหา Skill และการเปิดเผยข้อมูลแบบค่อยเป็นค่อยไป (Skill Discovery and Progressive Disclosure)

> Skill จะมีประโยชน์ก่อนที่เนื้อหาหลักของมันจะถูกโหลดเสียอีก ชื่อและคำอธิบายของมันทำให้ได้ที่ใน catalog ส่วนไฟล์ที่ลึกกว่านั้นจะเข้ามาอยู่ในบริบทก็ต่อเมื่อ task ไปถึงจุดที่ต้องใช้

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 13 · 22 (Agent Skills: Portable Contract and Runtime Boundary)
**Time:** ~105 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- สร้าง pipeline การค้นหาบนระบบไฟล์ที่แยก scope, การตรวจสอบความถูกต้อง, นโยบายเมื่อชื่อชนกัน และการเผยแพร่ catalog ออกจากกัน
- อธิบายระดับการเปิดเผยข้อมูลทั้งสามระดับ ได้แก่ metadata ใน catalog, คำสั่งที่กำลังใช้งานอยู่ และทรัพยากรเฉพาะ task
- ออกแบบ reference ให้ agent เข้าถึงรายละเอียดที่ต้องใช้ได้โดยตรง โดยไม่ต้องโหลดทั้ง package
- จัดสรรงบของ catalog แยกออกจากงบบริบทของ skill ที่กำลังทำงาน
- ปฏิเสธการไต่ path (path traversal) และการหลุดออกนอกขอบเขตผ่าน symlink เมื่อ skill อ่านทรัพยากรของตัวเอง

## ปัญหา (The Problem)

Agent ของคุณมี skill ติดตั้งอยู่ 200 ตัว หากโหลด `SKILL.md`, ไฟล์ reference, script และ template ทุกตัวตั้งแต่เริ่ม session ก็จะกลบ task ปัจจุบันด้วยขั้นตอนที่ไม่เกี่ยวข้อง ส่วนถ้าไม่โหลดอะไรเลย ผู้ใช้ก็ต้องจำ path ของไฟล์ให้แม่นทุกตัว

ทางประนีประนอมที่พบบ่อยคือ catalog: แสดงให้โมเดลเห็นตัวตนและคำอธิบายสำหรับการ routing แบบกระชับของ skill แต่ละตัวที่มีสิทธิ์ใช้ แล้วค่อยโหลดเนื้อหาเต็มหลังจากเลือกแล้วเท่านั้น วิธีนี้ทำให้เกิดปัญหาเชิงวิศวกรรมสองข้อใหม่

ข้อแรก การค้นหาไม่ได้มีแค่การค้นไฟล์แบบ recursive Skill อาจอยู่ใน scope ระดับ project, user, administrator, plugin หรือ built-in ได้ สอง package อาจใช้ชื่อเดียวกัน symlink อาจชี้ออกไปนอก root ที่เชื่อถือได้ และ package ที่มีโครงสร้างผิดอาจกินพื้นที่ใน catalog หรือทำให้เรียกใช้ skill นั้นไม่ได้เลย

ข้อสอง progressive disclosure อาจกลายเป็นความสับสนแบบค่อยเป็นค่อยไปได้ ถ้า `SKILL.md` เขียนว่า "อ่านคู่มือที่เกี่ยวข้อง" แต่ package มีคู่มือสิบสองฉบับ โมเดลก็ต้องเดา และถ้าคู่มือแต่ละฉบับชี้ไปยังไฟล์อื่นอีกสามไฟล์ การโหลดก็จะกลายเป็นการไล่กราฟแบบไม่มีที่สิ้นสุด

Runtime ที่ดีต้องทำให้การค้นหาเป็นแบบ deterministic และการเปิดเผยข้อมูลเป็นไปอย่างตั้งใจ

## แนวคิด (The Concept)

### การค้นหาคือ pipeline แบบ compiler

ให้มองระบบไฟล์เป็น source input อย่าส่ง path ดิบให้โมเดลโดยตรง

```figure
skill-discovery-pipeline
```

แต่ละขั้นควรผลิตข้อมูลที่มีโครงสร้างและความล้มเหลวที่มีโครงสร้างออกมา discovery log ที่ดีควรตอบคำถามเหล่านี้ได้:

- ค้นหาใน root ไหนบ้าง?
- พบ candidate อะไรบ้าง?
- candidate ใดถูกปฏิเสธ และเพราะอะไร?
- package ใดชนะเมื่อชื่อชนกัน?
- รายการใดใน catalog ถูกย่อหรือตัดออกเพราะงบ?

หากไม่มีหลักฐานเหล่านี้ คำถามว่า "โมเดลไม่ได้ใช้ skill ของฉัน" แทบจะวินิจฉัยไม่ได้เลย

### Scope คือนโยบายของ runtime

Portable specification กำหนดว่า skill package คืออะไร แต่ไม่ได้กำหนดตำแหน่งติดตั้งหรือลำดับความสำคัญแบบเดียวกันทั้งหมด Host เป็นผู้ตัดสินใจว่าจะค้นหาที่ไหน

Runtime แบบทั่วไปอาจใช้ scope ดังนี้:

| Scope | ตัวอย่าง root | ผู้ที่ควรเป็นเจ้าของ |
|---|---|---|
| Workspace | `<repo>/.agents/skills/` | ผู้ดูแล project |
| User | `<user-data>/skills/` | นักพัฒนาหนึ่งคน |
| Administrator | `<system>/skills/` | นโยบายของเครื่องหรือองค์กร |
| Plugin | plugin bundle ที่ลงนามแล้ว | ผู้เผยแพร่และผู้ติดตั้ง plugin |
| Built-in | package ของ runtime | ผู้ให้บริการ runtime |

ณ เดือนสิงหาคม 2026 Codex ระบุว่ามีการค้นหา project ตั้งแต่ `$CWD/.agents/skills` ผ่าน ancestor directory ขึ้นไปจนถึง repository root รวมถึงตำแหน่งระดับ user, administrator และ built-in นอกจากนี้ยังรองรับ directory ของ skill ที่เป็น symlink และชื่อซ้ำอาจปรากฏทั้งคู่แทนที่จะถูกรวมเข้าด้วยกัน สิ่งเหล่านี้คือพฤติกรรมของ Codex ไม่ใช่ข้อกำหนดของ `SKILL.md` เมื่อเขียน adapter ให้ตรวจสอบ [Codex skill documentation](https://learn.chatgpt.com/docs/build-skills) ฉบับปัจจุบัน

อย่าสร้างลำดับความสำคัญจากชื่อ directory ให้ประกาศเป็นนโยบายและทดสอบมัน lab ของบทเรียนใช้ integer rank ที่ระบุชัดเจนสำหรับแต่ละ `Scope` เพื่อให้ชุด candidate เดิมได้ผลลัพธ์เดิมเสมอ

### การชนกันของชื่อต้องใช้ตัวระบุที่เกินกว่า `name`

สอง package ที่ชื่อ `release-readiness` อาจถูกต้องตามกฎทั้งคู่ อันหนึ่งอาจเป็น override ของ workspace อีกอันเป็นค่าเริ่มต้นของ user ดังนั้นรายการใน catalog ต้องมีอย่างน้อย:

```json
{
  "name": "release-readiness",
  "description": "Inspect a release candidate for this repository.",
  "scope": "workspace",
  "source": "/repo/.agents/skills/release-readiness",
  "selected": true
}
```

นโยบายการชนกันที่พบบ่อยมีดังนี้:

| นโยบาย | ข้อดี | ความเสี่ยง |
|---|---|---|
| เก็บ candidate ทุกตัว | ไม่มีอะไรถูกซ่อน | โมเดลเห็นชื่อที่กำกวม |
| scope ที่มีลำดับความสำคัญสูงสุดชนะ | เรียกใช้ง่าย | package ในเครื่องอาจบดบังตัวที่เชื่อถือได้ |
| ปฏิเสธชื่อซ้ำ | ไม่มีการบดบังแบบเงียบ ๆ | การ override ที่ถูกต้องใช้งานไม่ได้ |
| ระบุชื่อให้ชัดด้วยแหล่งที่มา | ตัวตนชัดเจน | ชื่อที่ผู้ใช้เห็นจะยาวขึ้น |

เลือกนโยบายหนึ่งให้ host ปฏิบัติตามสม่ำเสมอ และเก็บ candidate ที่ถูกปฏิเสธหรือถูกบดบังไว้ใน diagnostics แม้ว่าจะไม่อยู่ใน catalog ที่โมเดลเห็นก็ตาม

### ระดับการเปิดเผยข้อมูลสามระดับ

Agent Skills specification อธิบายการโหลดแบบเป็นขั้น ๆ ประเด็นสำคัญคือแต่ละระดับมีวัตถุประสงค์ต่างกัน

```figure
skill-disclosure-levels
```

#### ระดับที่ 1: metadata ของ catalog

โมเดลต้องมีข้อมูลเพียงพอที่จะแยก skill นี้ออกจากตัวที่อยู่ใกล้เคียง specification ประมาณว่ารายการใน catalog หนึ่งรายการใช้ราว 100 token แต่การ serialize และ tokenize จริงขึ้นอยู่กับ host

คำอธิบายที่ใช้ได้ดีมีสองส่วน:

```yaml
description: Validate a release candidate and produce a readiness report. Use when the user asks whether a version, tag, or package is ready to publish.
```

ส่วนแรกระบุความสามารถ ส่วนที่สองระบุขอบเขตของการเรียกใช้ Lesson 25 จะประเมินขอบเขตนี้ด้วย prompt ทั้งแบบที่ควรเรียกใช้และแบบที่อยู่ใกล้เคียงแต่ไม่ควรเรียกใช้

#### ระดับที่ 2: คำสั่งที่ใช้งานอยู่

เมื่อถูกเรียกใช้แล้ว ตัวเนื้อหาควรทำหน้าที่เป็นทั้งแผนที่และขั้นตอนการทำงาน specification แนะนำให้ `SKILL.md` ยาวไม่เกิน 500 บรรทัด ซึ่งเป็นสัญญาณของการออกแบบ ไม่ใช่เป้าหมายที่ต้องเติมให้เต็ม

เนื้อหาควรประกอบด้วย:

- ขอบเขตของ task;
- workflow เริ่มต้น;
- เงื่อนไขการแตกสาขา;
- การอ้างอิงตรงไปยังไฟล์ที่ลึกกว่า;
- สัญญาของ tool และ script;
- พฤติกรรมเมื่อล้มเหลวและเมื่อต้องหยุด;
- output ที่คาดหวังและวิธีตรวจสอบ

อย่าย้าย workflow หลักไปไว้ใน reference เพียงเพื่อให้ไฟล์ entry สั้นลง การเรียกใช้ต้องให้บริบทมากพอที่โมเดลจะเริ่มทำงานได้ถูกต้อง

#### ระดับที่ 3: ทรัพยากรสนับสนุน

Reference ให้ข้อความหรือข้อมูล Script ให้การคำนวณที่ได้ผลลัพธ์แน่นอน Asset ถูกคัดลอก เติมค่า หรือแปลงเป็น deliverable แทนที่จะถูกใช้เป็นคำสั่ง

| Directory | โมเดลอ่านได้ไหม? | โมเดลรันได้ไหม? | เนื้อหาที่พบบ่อย |
|---|:---:|:---:|---|
| `references/` | ใช่ เมื่อจำเป็น | ไม่ | schema, นโยบาย, คู่มือเฉพาะโดเมน |
| `scripts/` | อาจตรวจดูได้ | ผ่าน tool ที่ได้รับอนุญาต | validator, converter, collector |
| `assets/` | เฉพาะเมื่อมีประโยชน์ | ไม่ | template, fixture, รูปภาพ, ไฟล์เริ่มต้น |

ชื่อโฟลเดอร์เหล่านี้เป็นเพียงแบบแผนที่ตกลงกัน ไม่ได้เป็นความสามารถพิเศษ host ยังต้องมีการเข้าถึงไฟล์และ tool สำหรับรันอยู่ดี

### reference ที่แยกตามสาขาดีกว่าการทิ้งหัวข้อรวมไว้

เขียนไฟล์ entry เป็นแผนที่การตัดสินใจ:

```markdown
## Choose the path

- For a Python package, read `references/python-release.md`.
- For a container image, read `references/container-release.md`.
- For a documentation-only release, read `references/docs-release.md`.
- If the release combines artifact types, read only the guides for those artifacts.
```

วิธีนี้ทำให้ reference ทุกตัวมีเงื่อนไขการโหลดที่สังเกตได้ ส่วนประโยค "อ่าน `references/` สำหรับข้อมูลเพิ่มเติม" ไม่มีเงื่อนไขแบบนี้

รักษากราฟของ reference ให้ตื้น แนวทางอย่างเป็นทางการแนะนำให้ลิงก์ตรงจาก `SKILL.md` และหลีกเลี่ยงห่วงโซ่ที่ลึก การเดินเพียงหนึ่งขั้นทำให้ทดสอบการเข้าถึงได้ และลดโอกาสที่ข้อจำกัดที่จำเป็นจะไม่เคยเข้ามาอยู่ในบริบท

```figure
skill-reference-map
```

### งบของ catalog กับบริบทที่ใช้งานอยู่เป็นคนละงบ

ให้ `c_i` เป็นต้นทุนของ catalog ที่ถูก serialize ของ skill `i`, `B_c` เป็นงบของ catalog, `b_j` เป็นต้นทุนของ body ที่ใช้งานอยู่ และ `r_k` เป็นทรัพยากรที่โหลดจริง

```text
catalog_cost = sum(c_i for every published skill)
active_cost = sum(b_j for every activated skill) + sum(r_k for every disclosed resource)
```

การลดงบหนึ่งไม่ได้ทำให้อีกงบลดลงโดยอัตโนมัติ คำอธิบายที่สั้นช่วยประหยัดพื้นที่ใน catalog ได้ แต่ถ้า body ที่ถูกเรียกใช้ยาว 900 บรรทัด ก็ยังทำให้ task ล้นได้ การแบ่ง body ออกเป็น reference จะช่วยลดต้นทุนของส่วนที่ใช้งานอยู่ได้ก็ต่อเมื่อ runtime และคำสั่งต่าง ๆ หลีกเลี่ยงการโหลดสาขาที่ไม่เกี่ยวข้องจริง ๆ

Codex ปัจจุบันกำหนดงบของรายการ skill เริ่มต้นไว้ที่ 2 เปอร์เซ็นต์ของ context
window เมื่อทราบขนาดของ context window ค่า 8,000 ตัวอักษรเป็นเพียงค่าสำรองที่ใช้
เมื่อไม่ทราบขนาดนั้น และไม่ได้เป็นเพดานอีกชั้นที่นำมารวมกับกฎ 2 เปอร์เซ็นต์
เมื่อ catalog เกินงบที่ใช้ได้ คำอธิบายอาจถูกย่อหรือตัดออก ให้ถือว่าตัวเลขเหล่านี้เป็นนโยบายปัจจุบันของ Codex
ไม่ใช่คุณสมบัติของมาตรฐาน Agent Skills

### เส้นทางของทรัพยากรคือขอบเขตความเชื่อถือ

Skill ควรอ่านเฉพาะไฟล์ที่อยู่ภายใน package ของตัวเอง การเทียบ prefix ของ string แบบตรงตัวไม่เพียงพอ:

```text
references/../../../../.ssh/config
references/external-link -> /private/company-secrets
```

หา path จริง (resolve) ของ package root และ candidate ด้วยความหมายของระบบไฟล์ ปฏิเสธ input ที่เป็น absolute path และตรวจว่า candidate ที่ resolve แล้วยังอยู่ภายใต้ root ที่ resolve แล้ว ตัดสินใจว่าจะอนุญาต symlink หรือไม่ก่อนการค้นหา หากอนุญาต ให้ตรวจ target ที่ resolve แล้วทุกครั้ง

```figure
skill-resource-containment
```

การตรวจว่า path อยู่ภายในขอบเขตไม่ได้พิสูจน์ความน่าเชื่อถือของเนื้อหา reference ที่อยู่ภายใน package และถูกต้องตามโครงสร้างก็ยังอาจมีคำสั่งอันตรายอยู่ได้ Lesson 26 จะกล่าวถึงภัยคุกคามนี้

### การโหลดต้องสังเกตได้

บันทึกเหตุการณ์การเปิดเผยข้อมูลโดยไม่ให้ความลับหลุดไปอยู่ในบันทึก:

```json
{
  "event": "skill.resource.loaded",
  "skill": "release-readiness",
  "resource": "references/python-release.md",
  "reason": "candidate contains pyproject.toml",
  "bytes": 2840
}
```

เหตุผลทำให้การเลือกโหลดบริบทกลายเป็นหลักฐานที่ตรวจทานได้ และยังช่วยระบุคำสั่งที่ทำให้ agent โหลดทุกไฟล์ "ไว้ก่อน" ได้อีกด้วย
## สร้างระบบ (Build It)

`code/main.py` เขียนเอนจินการค้นหาและการเปิดเผยข้อมูลแบบ deterministic

พื้นผิวของการค้นหาประกอบด้วย:

- `Scope` สำหรับเมทาดาทาของแหล่งที่มาและลำดับความสำคัญ;
- `SkillCandidate` สำหรับตัวเลือก filesystem ที่ยังไม่ผ่านการตรวจสอบ;
- `discover_scope(scope)` เพื่อไล่รายการไดเรกทอรี skill ชั้นแรก;
- `resolve_collisions(candidates, precedence)` เพื่อใช้นโยบายที่ประกาศไว้เพียงหนึ่งเดียว;
- `CatalogEntry` และ `build_catalog(...)` เพื่อเผยแพร่เมทาดาทาที่มีขอบเขตจำกัด;
- `CatalogBudget` เพื่อนับรายการที่ serialize แล้ว โดยไม่ตีความว่าอักขระคือ token สากล

พื้นผิวของการเปิดเผยข้อมูลประกอบด้วย:

- `load_skill_body(entry, ...)` สำหรับการเปิดใช้งาน Level 2;
- `validate_reference(skill_dir, reference)` สำหรับการจำกัดพาธให้อยู่ภายในขอบเขต;
- `load_reference(...)` สำหรับการอ่าน Level 3 แบบมีขอบเขตจำกัด

รันแล็บ:

```bash
cd "$(git rev-parse --show-toplevel)"
cd phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

บล็อกนี้ต้องการ local clone และจะหา repository root จาก
working directory ใดก็ได้ภายใน clone นั้น

เดโมจะสร้าง scope ชั่วคราวสำหรับ project และ user, แทรก collision, สร้าง catalog ภายใต้งบประมาณที่ตั้งให้เล็กโดยตั้งใจ, เปิดใช้งาน skill หนึ่งตัว, และพยายามทั้งการอ่าน reference ที่ถูกต้องและการ traversal ออกนอกขอบเขต ไม่มีไฟล์ถาวรใดถูกติดตั้ง

### เหตุผลที่การค้นหาทำแบบตื้น

`discover_scope` ตรวจสอบไดเรกทอรีลูกชั้นแรกเพื่อหา `SKILL.md` มันไม่ได้ถือว่า `SKILL.md` ที่ซ้อนอยู่ทุกตัวเป็น package แยกต่างหากแบบเรียกซ้ำ วิธีนี้รักษาขอบเขตของ package และป้องกันไม่ให้ตัวอย่างหรือ fixture ถูกเผยแพร่โดยไม่ตั้งใจภายใน skill ที่ติดตั้งแล้ว

### เหตุผลที่แล็บไม่แยกวิเคราะห์ YAML แบบอิสระ

แล็บรองรับ scalar frontmatter เฉพาะที่จำเป็นสำหรับ catalog ของมัน runtime ระดับ production ควรใช้ YAML parser ที่ปลอดภัย พร้อม schema ที่ระบุชัดเจน, จำกัดขนาด, และปิดการสร้าง object แบบกำหนดเองไว้ "Stdlib-only" เป็นข้อจำกัดเพื่อการสอน ไม่ใช่การอนุญาตให้สร้าง YAML dialect ที่ไม่สมบูรณ์ขึ้นมาโดยเงียบ ๆ

## นำไปใช้ (Use It)

ใช้เช็กลิสต์นี้กับ discovery adapter ใดก็ได้:

1. ไล่รายการทุก root ที่ตั้งค่าไว้ และระบุว่าใครเขียนลงไปได้บ้าง
2. ระบุว่าอนุญาต package ที่เป็น symlink หรือไม่
3. ตรวจสอบชื่อ package, ชื่อไดเรกทอรี, เมทาดาทาที่จำเป็น และขนาดของเนื้อหาไฟล์ entry
4. เก็บแหล่งที่มาและ scope ไว้ในตัวระบุภายใน
5. ประกาศและทดสอบพฤติกรรมเมื่อชื่อซ้ำกัน
6. วัดขนาดของ catalog ที่ serialize แล้วซึ่งถูกส่งให้โมเดลจริง ๆ
7. บันทึกเหตุผลที่โหลดเนื้อหาหรือ resource นั้น
8. จำกัดการอ่าน resource ให้อยู่ภายใน package root ที่ resolve แล้ว
9. ให้ระบบแจ้งความล้มเหลวอย่างชัดเจนเมื่อไฟล์ที่อ้างอิงหายไป
10. สร้าง catalog ใหม่เมื่อการติดตั้งหรือนโยบายเปลี่ยนแปลง

## ส่งมอบ (Ship It)

บทเรียนนี้ผลิต bundle `skill-catalog-builder` มันสแกน root ที่เรียงลำดับไว้อย่างชัดเจน, ปฏิเสธไฟล์ entry ที่เป็น symlink และกรณีที่ชื่อไม่ตรงกับชื่อไดเรกทอรี, แก้ collision ข้าม scope, ปฏิเสธรายการซ้ำที่มีลำดับความสำคัญเท่ากัน, และจัดเมทาดาทาที่เลือกไว้ให้อยู่ในงบประมาณที่ประกาศไว้ของ entry, description และจำนวนอักขระที่ serialize แล้ว

รายงาน JSON ของมันประกอบด้วยรายการที่ถูกเลือก, ตัวเลือกที่ถูกบดบัง, รายการที่ถูกละ, ข้อผิดพลาดจากการตรวจสอบ, ลำดับความสำคัญ และการใช้งบประมาณ การโหลดเนื้อหาและ reference ยังคงเป็นการดำเนินการ runtime แยกต่างหาก ดังนั้น catalog builder จึงไม่รันสคริปต์และไม่นำ package ทั้งหมดเข้าสู่ context

## แบบฝึกหัด (Exercises)

1. เพิ่ม plugin scope และวางไว้ระหว่างลำดับความสำคัญของ user กับ built-in พิสูจน์ผลของ collision ด้วย test
2. เปลี่ยนนโยบาย collision จากการเลือกลำดับความสำคัญสูงสุดเป็นการใช้ qualified names เก็บรายการทั้งสองไว้ใน catalog
3. เพิ่มขีดจำกัดขนาดเป็นไบต์ให้กับ `load_reference` ทดสอบไฟล์ที่มีขนาดเท่ากับขีดจำกัดพอดี และไฟล์ที่เกินขีดจำกัดอีกหนึ่งไบต์
4. สร้าง description สองตัวที่ฟังดูคล้ายกันมาก แล้วเขียนใหม่เพื่อให้ขอบเขตของ trigger ไม่ทับซ้อนกัน
5. เพิ่ม manifest ที่มี hash ของทุก reference และสคริปต์ ตรวจจับ resource ที่ถูกแก้ไขก่อนโหลด
6. เพิ่ม instrumentation ให้เดโมเพื่อรายงานจำนวนไบต์ของ Level 1, Level 2 และ Level 3 แยกกัน

## คำศัพท์สำคัญ (Key Terms)

| ศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|---|---|---|
| การค้นหา skill | "หา SKILL.md ทุกไฟล์" | ค้นหาใน scope ที่ตั้งค่าไว้ ตรวจสอบ package แนบข้อมูลแหล่งที่มา และใช้นโยบาย |
| catalog ของ skill | "รายการ skill ที่ติดตั้งแล้ว" | เมทาดาทาสำหรับการ routing ที่กระชับและโมเดลมองเห็น สำหรับ package ที่มีสิทธิ์ |
| นโยบาย collision | "ตัวซ้ำตัวไหนจะชนะ" | กฎที่ประกาศไว้สำหรับตัวเลือกที่ชื่อเดียวกันแต่มาจากแหล่งต่างกัน |
| การเปิดเผยข้อมูลแบบค่อยเป็นค่อยไป | "lazy loading" | การนำ context เข้ามาเป็นขั้น ๆ จาก catalog ไปยังเนื้อหา แล้วถึง resource เฉพาะสาขา |
| reference graph | "ไฟล์ที่ skill เชื่อมโยงถึง" | โครงสร้าง resource ที่เข้าถึงได้ และเงื่อนไขในการโหลด |
| การจำกัดพาธให้อยู่ภายในขอบเขต | "อยู่ในโฟลเดอร์" | ตรวจสอบว่าเป้าหมาย resource ที่ resolve แล้วยังอยู่ภายใน package root ที่ resolve แล้ว |

## อ่านเพิ่มเติม (Further Reading)

- [Agent Skills specification](https://agentskills.io/specification) สำหรับรูปแบบ package และระดับของการเปิดเผยข้อมูลแบบค่อยเป็นค่อยไป
- [Optimizing skill descriptions](https://agentskills.io/skill-creation/optimizing-descriptions) สำหรับเมทาดาทาการ routing ของ catalog
- [Agent Skills best practices](https://agentskills.io/skill-creation/best-practices) สำหรับการอ้างอิงโดยตรงและขนาดของไฟล์ entry
- [OpenAI: Build skills](https://learn.chatgpt.com/docs/build-skills) สำหรับ scope การค้นหาของ Codex ปัจจุบันและขีดจำกัดของ catalog
