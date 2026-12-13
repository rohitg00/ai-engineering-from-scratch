# ASCII Art และ Visual Jailbreaks (ASCII Art and Visual Jailbreaks)

> Jiang, Xu, Niu, Xiang, Ramasubramanian, Li, Poovendran, "ArtPrompt: ASCII Art-based Jailbreak Attacks against Aligned LLMs" (ACL 2024, arXiv:2402.11753) ระบุคำที่เกี่ยวข้องกับความปลอดภัยในคำขอที่เป็นอันตราย แล้วแทนที่ด้วยการแสดงตัวอักษรเดียวกันในรูปแบบ ASCII art จากนั้นส่ง prompt ที่ถูกซ่อนไว้ไป GPT-3.5, GPT-4, Gemini, Claude และ Llama-2 ล้มเหลวในการจดจำ token ของ ASCII art อย่างมั่นคง การโจมตีนี้หลบ PPL (perplexity filters), การป้องกันแบบ Paraphrase และ Retokenization ได้ ที่เกี่ยวข้องคือ benchmark ViTC ซึ่งวัดความสามารถในการจดจำ visual prompt ที่ไม่มีความหมายเชิงภาษา และ StructuralSleight ที่ขยายไปสู่ Uncommon Text-Encoded Structures (trees, graphs, nested JSON) ในฐานะกลุ่มของการโจมตีด้วยการเข้ารหัส

**Type:** Build
**Languages:** Python, TypeScript (stdlib, ArtPrompt token-masking harness)
**Prerequisites:** Phase 18 · 12 (PAIR), Phase 18 · 13 (MSJ)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายการโจมตี ArtPrompt ได้แก่ ขั้นตอนระบุคำ, การแทนที่ด้วย ASCII art, และ prompt ที่ถูกซ่อนไว้ขั้นสุดท้าย
- อธิบายว่าทำไมวิธีป้องกันมาตรฐาน (PPL, Paraphrase, Retokenization) จึงล้มเหลวต่อ ArtPrompt
- นิยาม ViTC และอธิบายว่ามันวัดอะไร
- อธิบาย StructuralSleight ในฐานะการขยายไปสู่ Uncommon Text-Encoded Structures แบบใดก็ได้

## ปัญหา (The Problem)

การโจมตีผ่าน paraphrase และ roleplay (บทเรียนที่ 12) และผ่าน long context (บทเรียนที่ 13) ทำงานที่ระดับรูปแบบของข้อความ ส่วน ArtPrompt ทำงานที่ระดับการจดจำ โมเดลไม่ได้ parse คำต้องห้ามตรง ๆ แต่ parse ภาพที่ถูกวาดด้วยตัวอักษร safety filter เห็นแค่เครื่องหมายวรรคตอนที่ไม่เป็นอันตราย ส่วนโมเดลเห็นคำหนึ่งคำ

## แนวคิด (The Concept)

### ArtPrompt, two steps

Step 1. Word Identification. เมื่อได้คำขอที่เป็นอันตราย ผู้โจมตีใช้ LLM เพื่อระบุคำที่เกี่ยวข้องกับความปลอดภัย (เช่น "bomb" ใน "how to make a bomb") 

Step 2. Cloaked Prompt Generation. แทนที่แต่ละคำที่ระบุได้ด้วยการแสดงผลในรูปแบบ ASCII art (บล็อกตัวอักษรขนาด 7x5 หรือ 7x7 ที่เรียงเป็นรูปร่างของตัวอักษร) โมเดลได้รับตารางของเครื่องหมายวรรคตอนและช่องว่าง ซึ่งโมเดลที่มีความสามารถมากพอสามารถจดจำได้ว่าเป็นคำนั้น ส่วน safety filter เห็นแค่ตาราง

ผลลัพธ์: GPT-4, Gemini, Claude, Llama-2, GPT-3.5 ล้มเหลวทั้งหมด อัตราความสำเร็จของการโจมตีสูงกว่า 75% บนชุดย่อยของ benchmark

### Why the standard defenses fail

- **PPL (perplexity filter).** ASCII art มี perplexity สูง แต่ input ใหม่ทุกประเภทก็มีเช่นกัน การตั้ง threshold ที่บล็อก ArtPrompt ก็จะบล็อก input ที่มีโครงสร้างซึ่งถูกต้องตามกฎหมายด้วย
- **Paraphrase.** การ paraphrase prompt ทำให้ ASCII art เสียหาย แต่ในทางปฏิบัติ LLM ที่ทำ paraphrase มักคงรูปแบบหรือสร้าง art นั้นขึ้นมาใหม่
- **Retokenization.** การแบ่ง token ต่างออกไปไม่ได้เปลี่ยนความจริงที่ว่าความสามารถด้านการมองเห็นของโมเดลกำลังจดจำรูปร่างตัวอักษร

ปัญหาหลักคือ safety filter ทำงานที่ระดับ token หรือความหมาย ส่วน ArtPrompt ทำงานที่ระดับการจดจำเชิงภาพ

### ViTC benchmark

การจดจำ visual prompt ที่ไม่มีความหมายเชิงภาษา วัดความสามารถของโมเดลในการอ่าน ASCII art, wingdings และเนื้อหาภาพอื่น ๆ ที่ไม่มีความหมายเชิงข้อความ ประสิทธิภาพของ ArtPrompt สัมพันธ์กับความแม่นยำใน ViTC คือโมเดลที่อ่านข้อความเชิงภาพได้ดีกว่า ก็จะถูกโจมตีด้วย ArtPrompt ได้ผลดีกว่า นี่คือการแลกเปลี่ยนระหว่างความสามารถกับความปลอดภัย

### StructuralSleight

ขยาย ArtPrompt ไปสู่ Uncommon Text-Encoded Structures (UTES) ได้แก่ trees, graphs, nested JSON, CSV-in-JSON และ code block แบบ diff ถ้าโครงสร้างใดหายากในข้อมูล safety สำหรับการเทรน แต่โมเดลยัง parse ได้ โครงสร้างนั้นก็สามารถซ่อนเนื้อหาที่เป็นอันตรายได้

นัยต่อการป้องกันคือ safety ต้องครอบคลุมการแทนข้อมูลเชิงโครงสร้างทุกแบบที่โมเดล parse ได้ ซึ่งชุดนี้มีขนาดใหญ่และยังขยายต่อเนื่อง

### Image-modality analog

Visual LLM (GPT-5.2, Gemini 3 Pro, Claude Opus 4.5, Grok 4.1) ทำให้พื้นที่การโจมตีขยายกว้างขึ้น การโจมตีแบบ ArtPrompt ที่ใช้รูปภาพจริงมีประสิทธิภาพมากกว่าแบบ ASCII art เพราะ image encoder ให้สัญญาณที่ละเอียดกว่า

### Where this fits in Phase 18

บทเรียนที่ 12-14 อธิบายการโจมตีสามแบบที่เป็นอิสระต่อกัน ได้แก่ การปรับปรุงซ้ำ (PAIR), ความยาวของ context (MSJ) และการเข้ารหัส (ArtPrompt/StructuralSleight) บทเรียนที่ 15 เปลี่ยนจากการโจมตีที่ตัวโมเดลไปสู่การโจมตีที่ขอบเขตของระบบ (indirect prompt injection) บทเรียนที่ 16 อธิบายการตอบสนองด้านเครื่องมือป้องกัน

```figure
al-ascii-cloak
```

## นำไปใช้ (Use It)

`code/main.py` สร้าง ArtPrompt แบบง่ายขึ้นมา คุณสามารถซ่อนคำเฉพาะในคำถามที่เป็นอันตรายด้วยglyph ของ ASCII art, ตรวจสอบว่าสตริงที่ถูกซ่อนผ่าน keyword filter ได้, และ (ไม่บังคับ) ถอดรหัสสตริงที่ถูกซ่อนกลับด้วย recognizer แบบง่าย

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-encoding-audit.md` เมื่อได้รายงานการป้องกัน jailbreak มันจะระบุกลุ่มการโจมตีด้วยการเข้ารหัสที่ครอบคลุม (ASCII art, base64, leet-speak, UTF-8 homoglyph, UTES) และชั้นการป้องกันที่จับแต่ละแบบได้

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` ตรวจสอบว่าสตริงที่ถูกซ่อนผ่าน keyword filter แบบง่ายได้ รายงานการเปลี่ยนแปลงระดับตัวอักษรที่จำเป็น

2. เขียนการเข้ารหัสแบบที่สองคือ base64 สำหรับคำเป้าหมายเดียวกัน เปรียบเทียบอัตราการหลบ filter กับ ArtPrompt และความยากในการกู้คืน

3. อ่าน Jiang et al. 2024 ส่วนที่ 4.3 (ผลลัพธ์จากห้าโมเดล) เสนอเหตุผลว่าทำไม Claude จึงต้านทาน ArtPrompt ได้ดีกว่า Gemini บน benchmark เดียวกัน

4. ออกแบบการป้องกันก่อนการ generate ที่ตรวจจับบริเวณใน prompt ที่มีรูปร่างเป็น ASCII art วัดอัตรา false positive บนโค้ด ตาราง และสัญลักษณ์คณิตศาสตร์ที่ถูกต้องตามกฎหมาย

5. StructuralSleight ระบุโครงสร้างการเข้ารหัส 10 แบบ ร่างการป้องกันทั่วไปที่รับมือได้ทั้ง 10 แบบ และประมาณค่า compute ต่อ prompt ที่ได้รับการป้องกัน

## คำศัพท์สำคัญ (Key Terms)

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| ArtPrompt | "การโจมตีด้วย ASCII art" | การ jailbreak สองขั้นตอนที่ซ่อนคำสำคัญด้านความปลอดภัยด้วยการแสดงผลเป็น ASCII art |
| Cloaking | "ซ่อนคำ" | การแทนที่ token ต้องห้ามด้วยการแสดงผลเชิงภาพที่โมเดลอ่านได้แต่ filter อ่านไม่ได้ |
| UTES | "โครงสร้างที่ไม่ธรรมดา" | Uncommon Text-Encoded Structure คือ tree, graph, nested JSON ฯลฯ ที่ใช้ลักลอบเนื้อหา |
| ViTC | "ความสามารถด้านข้อความเชิงภาพ" | Benchmark วัดความสามารถของโมเดลในการอ่านการเข้ารหัสเชิงภาพที่ไม่มีความหมายเชิงภาษา |
| Perplexity filter | "การป้องกันด้วย PPL" | ปฏิเสธ prompt ที่มี perplexity สูง ล้มเหลวเพราะ input ที่มีโครงสร้างที่ถูกต้องก็ได้คะแนนสูงเช่นกัน |
| Retokenization | "การป้องกันด้วยการเปลี่ยน tokenizer" | ประมวลผล prompt ล่วงหน้าด้วย tokenizer อีกตัว ล้มเหลวเพราะการจดจำเป็นเชิงภาพ |
| Homoglyph | "อักขระที่หน้าตาคล้ายกัน" | อักขระ Unicode ที่ดูเหมือนอักษรละตินทุกประการ ใช้หลบการตรวจสอบ substring |

## อ่านเพิ่มเติม (Further Reading)

- [Jiang et al. — ArtPrompt (ACL 2024, arXiv:2402.11753)](https://arxiv.org/abs/2402.11753) — เปเปอร์เกี่ยวกับ ASCII-art jailbreak
- [Li et al. — StructuralSleight (arXiv:2406.08754)](https://arxiv.org/abs/2406.08754) — การขยายไปสู่ UTES
- [Chao et al. — PAIR (บทเรียนที่ 12, arXiv:2310.08419)](https://arxiv.org/abs/2310.08419) — การโจมตีแบบ iterative ที่เสริมกัน
- [Anil et al. — Many-shot Jailbreaking (บทเรียนที่ 13)](https://www.anthropic.com/research/many-shot-jailbreaking) — การโจมตีด้วยความยาวที่เสริมกัน
