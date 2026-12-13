# ภาพรวมของ Reverse Engineering: ประวัติ กลุ่มของเครื่องมือ และการสร้าง Decompiler (The Reverse Engineering Landscape: History, Tool Families, and How a Decompiler Is Built)

> เครื่องมือห้าตัวอ่านออบเจกต์เดียวกันแล้วได้แอดเดรสสี่ค่า จำนวนบล็อกสามค่า และคำตอบสองแบบสำหรับ switch เดียว บทนี้จะสร้าง harness ที่แสดงให้เห็นว่าค่าไหนเป็นค่าอะไร

**Type:** Build
**Languages:** Python, TypeScript, C, x86-64 assembly, Java (one Ghidra script)
**Prerequisites:** Phase 13 · 32 (ELF from scratch), Phase 13 · 33 (disassembly and control flow), Phase 13 · 34 (lifting to pseudocode)
**Time:** ~150 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- วางเครื่องมือหลักของสาขานี้บน timeline ที่มีวันที่ตั้งแต่ปี 1973 ถึง 2026 และระบุว่าแต่ละตัวอยู่ในตระกูลใด
- ระบุ decompiler แปดขั้นตอน และชื่อที่ Ghidra, Binary Ninja, Hex-Rays, radare2, rizin และ angr ใช้เรียกแต่ละขั้นตอน
- แปลงหนึ่งคำสั่งให้เป็น ESIL, RzIL, P-code และ VEX และอธิบายว่าอันไหนเขียน flag ทันที และอันไหนเก็บเป็น thunk
- ลดแอดเดรสของเครื่องมือห้าตัวให้เหลือ offset `.text` เพียงค่าเดียว และพิสูจน์การลดนั้นบนหนึ่งฟังก์ชัน
- สร้าง harness สำหรับเปรียบเทียบที่อ่าน output ของเครื่องมือที่บันทึกไว้ และรายงานว่าเห็นตรงกันหรือไม่ในจุดเริ่มของคำสั่ง บล็อก edge และจุดเริ่มของฟังก์ชัน
- ระบุจากหลักฐานที่บันทึกไว้ว่าเครื่องมือแต่ละตัวสร้างโค้ดขึ้นมาเองตรงไหน พลาดโค้ดตรงไหน หรือหยุดที่ indirect jump ตรงไหน

## ปัญหา (The Problem)

สมมติคุณสั่ง agent ให้สรุปสิ่งที่เครื่องมือ reverse engineering สามตัวพูดเกี่ยวกับ `grade` ใน `ledger-x86_64-O1.o` agent รันเครื่องมือแต่ละตัว อ่านผล listing สามชุด แล้วรายงานว่าฟังก์ชันนี้อยู่ที่ `0x08000050` ในตัวหนึ่ง `0x400010` ในอีกตัว และ `0x100010` ในตัวที่สาม จากนั้นสรุปว่าเครื่องมือเหล่านี้ให้คำตอบไม่ตรงกันว่าฟังก์ชันอยู่ที่ไหน

จริง ๆ แล้วเครื่องมือเหล่านี้ให้ผลตรงกัน เพราะออบเจกต์นี้เป็น relocatable และไม่มี load address เครื่องมือแต่ละตัวจึงเลือกค่าของตัวเองขึ้นมา ถ้าลบแอดเดรสที่เครื่องมือแต่ละตัวให้มาออกด้วย `.text` ทุกคำตอบจะได้ `0x10` เหมือนกัน agent เปรียบเทียบแอดเดรสดิบโดยตรงเพราะไม่มีอะไรบอกว่าแอดเดรสแต่ละค่ามีความหมายอย่างไรในเครื่องมือแต่ละตัว

ต่อมา agent เดียวกันอ่านค่า `grade` ใน build `-O0` แล้วรายงานว่าเครื่องมือสี่ตัวนับ basic block ได้ 3, 8, 8 และ 9 ตัวตามลำดับ ตัวเลขทั้งสี่เป็นค่าจริง แต่มีเครื่องมือหนึ่งตัวหยุดที่ `jmp rax` เครื่องมือสองตัวอ่าน jump table ผ่าน relocation ส่วนอีกตัวแยกบล็อกที่คำสั่ง jump เพื่อวาง label ตัวเลขจำนวนบล็อกที่ไม่มีเหตุผลกำกับอยู่เบื้องหลังก็เป็นแค่ตัวเลข ยังไม่ใช่ข้ออ้างที่พิสูจน์ได้

บทนี้คือแผนที่ที่คุณต้องมีก่อนจะเชื่อตัวเลขเหล่านั้น บทที่ 32 ถึง 36 สร้าง decoder หนึ่งตัว lifter หนึ่งตัว evidence record หนึ่งตัว และ rebuild หนึ่งตัว ครึ่งหลังของหลักสูตรนำสิ่งเหล่านี้ไปเทียบกับเครื่องมือที่คนใช้จริง เพื่อทำอย่างนั้นได้ คุณต้องรู้ประวัติของสาขานี้ ตระกูลของเครื่องมือ pipeline ที่ decompiler ทุกตัวทำงานตาม และ harness ที่เปรียบเทียบสิ่งที่เครื่องมือพูดบนออบเจกต์ที่คุณคอมไพล์เองเท่านั้น

```figure
re-37-field-map
```

## ห้าสิบสามปีเป็นขั้นตอนตามวันที่ (Fifty-Three Years in Dated Steps)

สาขานี้เก่ากว่าเครื่องมือส่วนใหญ่ที่ใช้อยู่ทุกวันนี้ แต่ละวันที่ด้านล่างมีแหล่งข้อมูลหลักอยู่ในส่วนแหล่งอ้างอิงเพิ่มเติม

### 1973 ถึง 1991: debugger มาก่อน แล้วจึงเป็น disassembler

วิทยานิพนธ์ด้าน decompilation ฉบับแรกเขียนขึ้นในปี 1973 โดย Hollander ที่ Stanford และ Housel ที่ Purdue ทั้งสองฉบับรู้จักกันในปัจจุบันผ่านการถูกอ้างอิง เครื่องมือเชิงปฏิบัติในยุคนั้นคือ debugger Maranzano และ Bourne เขียน tutorial `adb` ที่ Bell Labs ในปี 1977 และ debugger ถูกส่งมอบมากับ UNIX V7 ในปี 1979 `DEBUG` ของ Tim Paterson ซึ่งมี disassembler สำหรับ 8086 ถูกส่งมอบมากับ PC-DOS 1.00 ในเดือนสิงหาคม 1981 GDB ของ Richard Stallman เข้าสู่การแจกจ่ายในปี 1986 SoftICE นำ kernel debugger มาใช้บน DOS ในปี 1987

ถัดมาคือ batch disassembler Sourcer จาก V Communications ในปี 1988 ทำการวิเคราะห์หลายรอบบนโปรแกรม DOS แล้วเขียนผลออกมาเป็น listing ที่มี comment GNU binutils เริ่มจาก snapshot ที่ไม่มีหมายเลขเวอร์ชันในปี 1988 และ `objdump` มีลิขสิทธิ์ตั้งแต่ปี 1990 Ilfak Guilfanov เขียนบรรทัดแรกของ IDA ในเดือนมกราคม 1991 และปล่อย IDA 0.1 ในรูปแบบ shareware เมื่อวันที่ 20 พฤษภาคม 1991

### 1991 ถึง 2009: interactive disassembler และ decompiler ตัวแรก

Cristina Cifuentes ทำวิทยานิพนธ์ "Reverse Compilation Techniques" เสร็จที่ QUT ในเดือนกรกฎาคม 1994 decompiler ของเธอ `dcc` แปลงโปรแกรม DOS บน i80286 ให้เป็น C และบทความปี 1995 ของเธอร่วมกับ Gough กำหนดเฟสที่ decompiler รุ่นหลังทุกตัวยังคงใช้ REC ตามมาในปี 1997 และ Boomerang ในปี 2002 ซึ่งเป็น decompiler โอเพนซอร์สตัวแรก ภายใต้ BSD license

IDA กลายเป็นผลิตภัณฑ์เชิงพาณิชย์ที่ DataRescue ในปี 1996 ได้ plugin SDK ในปี 1999 และย้ายมาอยู่กับ Hex-Rays ซึ่งก่อตั้งในปี 2005 Hex-Rays Decompiler 1.0 ถูกปล่อยเมื่อวันที่ 17 กันยายน 2007 ในปีเดียวกัน Mike Van Emmerik ส่งวิทยานิพนธ์ "Static Single Assignment for Decompilation" ซึ่งทำให้ SSA กลายเป็นศูนย์กลางของ data flow ใน decompiler "Structural Comparison of Executable Objects" ของ Halvar Flake (2004) เริ่มตระกูล diffing และ BinDiff ถูกวางขายในเดือนสิงหาคม 2004

radare เริ่มในเดือนกุมภาพันธ์ 2006 ในฐานะ hex editor สำหรับงาน forensic ที่รองรับ offset 64 บิต radare2 ซึ่งเป็นการเขียนใหม่แบบ modular ภายใต้ LGPL-3.0 ออกรุ่นแรกเมื่อวันที่ 7 มีนาคม 2009

### 2009 ถึง 2019: framework และ intermediate representation

LLDB ถูกประกาศเป็น subproject ของ LLVM เมื่อวันที่ 8 มิถุนายน 2010 BAP ซึ่งเป็น Binary Analysis Platform พร้อม intermediate language ชื่อ BIL ปรากฏในงาน CAV 2011 Google เข้าซื้อ zynamics ผู้สร้าง BinDiff เมื่อวันที่ 1 มีนาคม 2011 Hopper ปรากฏบน Mac App Store ราวปลายปี 2011 Matt Godbolt เริ่ม Compiler Explorer ในปี 2012 เพื่อให้โปรแกรมเมอร์ C++ เห็น assembly ที่ compiler สร้างออกมา

angr ได้บรรทัดโค้ดแรกในเดือนสิงหาคม 2013 งานวิจัย Phoenix (Schwartz, Lee, Woo, Brumley, USENIX Security 2013) แสดงการ structure ที่รักษา semantics ได้ โดยมี statement `goto` 40 รายการจากทั้งหมด 8,676 ฟังก์ชัน DREAM (Yakdan และคณะ, NDSS 2015) กำจัด statement `goto` ด้วยการ structure ที่ไม่ขึ้นกับ pattern Vector 35 ก่อตั้งเมื่อวันที่ 14 มกราคม 2015 และ Binary Ninja วางขายเมื่อวันที่ 23 กรกฎาคม 2016 พร้อม Low Level IL และ Python API angr ถูกเผยแพร่สู่สาธารณะในปี 2015 และได้อันดับสามในการแข่งขัน DARPA Cyber Grand Challenge เมื่อเดือนสิงหาคม 2016 BinDiff กลายเป็นซอฟต์แวร์ฟรีในเดือนมีนาคม 2016 Cutter 1.0 ให้ GUI แบบ Qt แก่ radare2 ในเดือนธันวาคม 2017 ในปี 2018 Guilfanov นำเสนอ "Decompiler internals: microcode" ที่ Recon ซึ่งเป็นคำอธิบายสาธารณะฉบับแรกของ IR ของ Hex-Rays

### 2019 ถึง 2026: decompiler โอเพนซอร์สและการหันไปทางงานวิจัย

Ghidra 9.0 ถูกปล่อยโดย NSA ในงาน RSA Conference เมื่อวันที่ 5 มีนาคม 2019 ภายใต้ Apache-2.0 โดยมีซอร์สโค้ดเต็มบน GitHub ตามมาหนึ่งเดือนต่อมา angr 8.19.2.4 เพิ่ม decompiler เบื้องต้นในปีเดียวกัน Binary Ninja 2.0 ส่ง decompiler ที่ใช้ High Level IL เมื่อวันที่ 20 พฤษภาคม 2020 Rizin ถูกประกาศเป็น fork ของ radare2 เมื่อวันที่ 8 ธันวาคม 2020 และทีม Cutter ย้ายไปใช้ Rizin IDA Freeware 7.6 เพิ่ม decompiler x64 บน cloud ในเดือนพฤษภาคม 2021

BinDiff 8 ถูกเปิดซอร์สภายใต้ Apache-2.0 เมื่อวันที่ 25 กันยายน 2023 SAILR (Basque และคณะ, USENIX Security 2024) กลายเป็น structurer เริ่มต้นของ angr และโต้แย้งว่าควรกำจัดเฉพาะ statement `goto` ที่ไม่จำเป็นเท่านั้น เพราะ Linux 6.1 มี statement เหล่านี้ 3,754 รายการในซอร์สโค้ด Binary Ninja 4.0 เพิ่มรุ่น Free ในเดือนกุมภาพันธ์ 2024 และ IDA 9.0 เพิ่ม `idalib` สำหรับการใช้งานแบบ headless งานวิจัย learned decompiler มีตั้งแต่ SLaDe (2023) ผ่าน LLM4Decompile (2024) ไปจนถึง DecompileBench (2025) และงานศึกษาสองชิ้นในปี 2026 เกี่ยวกับการทำให้โค้ดอ่านง่ายด้วย agent และเกี่ยวกับ decompiler ที่คอมไพล์ใหม่มากขึ้นแต่รักษาสิ่งเดิมไว้ได้น้อยลง

เวอร์ชันที่บทนี้ใช้รันคือเวอร์ชันปัจจุบันเมื่อวันที่ 14 ตุลาคม 2026 ได้แก่ Ghidra 12.1.4 (21 กันยายน 2026), radare2 6.2.4 (5 ตุลาคม 2026), rizin 0.9.1 (29 มิถุนายน 2026) และ angr 10.0.3 (10 ตุลาคม 2026) Binary Ninja 6.0 "Krypton" (3 กันยายน 2026) และ IDA 9.4 (13 กรกฎาคม 2026) เป็นเครื่องมือปิดซอร์สในปัจจุบัน บทนี้ไม่ได้รันเครื่องมือเหล่านี้
## ตระกูลของเครื่องมือ (The Tool Families)

เครื่องมือแต่ละตัวจัดอยู่ในตระกูลตามสิ่งที่มันสร้างขึ้น ตระกูลเหล่านี้ทับซ้อนกันในโปรแกรมเดียวได้ และส่วนที่ทับซ้อนนี่แหละคือจุดที่ความสับสนส่วนใหญ่เริ่มต้น

### Disassemblers

การ linear sweep ถอดรหัสตั้งแต่ไบต์แรกของ code section ไปจนถึงไบต์สุดท้าย GNU `objdump -d` และ `llvm-objdump -d` ทำงานแบบนี้ และไม่มีตัวไหนสร้าง control-flow graph GNU `objdump` ถือว่า symbol คือขอบเขตของคำสั่ง แล้ว sweep ระหว่าง symbol เหล่านั้น binutils 2.47 (26 กรกฎาคม 2026) ใช้ GPL-3.0-or-later LLVM 23.1.3 ใช้ Apache-2.0 พร้อม LLVM exception ส่วน Apple's Command Line Tools มาพร้อม `llvm-objdump` ที่แสดงเป็น "Apple LLVM version 17.0.0" และตัวนั้นคือตัวที่บทเรียนนี้ได้จับมาใช้

interactive disassembler ทำ recursive descent จากจุดเข้าที่รู้อยู่แล้ว เพิ่ม heuristic สำหรับหาจุดเริ่มต้นของฟังก์ชัน และเก็บข้อมูลไว้ในฐานข้อมูล IDA Pro (processor module, autoanalysis queue, FLIRT signature), Ghidra (`Disassembler` พร้อม Auto Analysis analyzer), Binary Ninja (recursive descent แล้วตามด้วย linear sweep บนบริเวณที่ไม่รู้จัก), Hopper, radare2 และ rizin (`aa`, `aaa`, `af`) รวมถึง Cutter และ iaito ที่เป็น GUI ล้วนอยู่ในตระกูลนี้ Andriesse และคณะ (USENIX Security 2016) วัดผลเครื่องมือเก้าตัวนี้บน binary ที่คอมไพเลอร์สร้างขึ้น ความแม่นยำของคำสั่งอยู่ใกล้ 100 เปอร์เซ็นต์ และสิ่งที่ยากที่สุดคือการหาจุดเริ่มต้นของฟังก์ชัน โดยอัตรา false negative อยู่ที่ 20 เปอร์เซ็นต์ขึ้นไป

### Decompilers

decompiler เชิงพาณิชย์ได้แก่ Hex-Rays Decompiler (รองรับสิบสองตระกูลเป้าหมายตั้งแต่ x86 ถึง RISC-V), HLIL ของ Binary Ninja พร้อมการแสดงผลแบบ Pseudo C และ pseudo-code view ของ Hopper decompiler แบบ open source ได้แก่ Ghidra decompiler ซึ่งเป็น engine ภาษา C++ ภายใต้ Apache-2.0 ที่ r2ghidra และ rz-ghidra นำไปใช้ซ้ำเป็น plugin และ pypcode นำไปใช้ซ้ำเป็น lifter, angr decompiler ที่ทำงานบน AIL พร้อม SAILR structuring ภายใต้ BSD-2-Clause, r2dec และ jsdec ที่เขียนด้วย JavaScript, และ Boomerang กับ `dcc` ซึ่งเป็นเพียงประวัติศาสตร์ radare2 ก็มี `pdc` มาในตัว ซึ่งให้ "pseudo disassembler output in C-like syntax" ส่วน rizin ไม่มี decompiler ในตัว คำสั่ง `pdc` ไม่มีอยู่ใน rizin 0.9.1 และ `pdg` ต้องใช้ plugin rz-ghidra

### Debuggers

GDB (1986) พร้อม front-end อย่าง GEF และ pwndbg, LLDB (2010), WinDbg พร้อม Time Travel Debugging (2017), OllyDbg (หยุดพัฒนาในปี 2014), x64dbg (GPL-3.0, 2014), Ghidra Debugger พร้อม Python connector, debugger ของ Binary Ninja และ debugger ในตัวของ radare2 และ rizin บทที่ 42 ใช้สองตัวในนี้กับ build ที่คุณสร้างขึ้นเอง

### Binary analysis frameworks

angr (VEX IR, symbolic execution, `CFGFast` และ `CFGEmulated`, decompiler), BAP (BIL, OCaml), Dyninst, Jakstab และ ByteWeight คือเฟรมเวิร์กที่ Andriesse ระบุไว้ Ghidra ใช้เป็นไลบรารีได้ผ่าน PyGhidra, Binary Ninja ผ่าน `import binaryninja` และ IDA ผ่าน `idalib`

### Format และ engine libraries

LIEF 1.0.0 (12 กรกฎาคม 2026, Apache-2.0) parse ELF, PE, Mach-O, COFF และฟอร์แมตของ Android CLE ย่อมาจาก "CLE Loads Everything" เป็น loader ของ angr Capstone 5.0.9 (28 พฤษภาคม 2026, BSD-3-Clause) ใช้ decode, Keystone 0.9.2 (GPL-2.0) ใช้ assemble และ Unicorn 2.1.4 (GPL-2.0) ใช้ emulate radare2 6.2.4 bundle Capstone 5 มาด้วย ส่วน rizin 0.9.1 vendor Capstone, Zydis และ tree-sitter

### Diffing tools และ compiler-side viewers

BinDiff 8 (Apache-2.0) พร้อม plugin BinExport 12 สำหรับ IDA Pro, Binary Ninja และ Ghidra, Diaphora 3.4.3 (11 ตุลาคม 2026, AGPL-3.0) ที่เป็น plugin ของ IDA, `radiff2` และ `rz-diff` Compiler Explorer (BSD-2-Clause) แสดง assembly ที่คอมไพเลอร์สร้างจาก source fragment ซึ่งเป็นทิศทางไปข้างหน้าของทุกอย่างในรายการนี้ บทที่ 44 ใช้ตระกูล diffing

### เวอร์ชัน ไลเซนส์ และสิ่งที่บทเรียนนี้รันจริง

| เครื่องมือ | เวอร์ชันที่อ่านเมื่อ 2026-10-14 | ไลเซนส์ | จุดเข้าแบบ headless | รันในบทนี้ |
|---|---|---|---|---|
| Ghidra | 12.1.4 | Apache-2.0 | `analyzeHeadless`, `pyghidra.start()` | ใช่ รันกับทั้งสี่ object |
| radare2 | 6.2.4 | LGPL-3.0 | `r2 -qc '<cmds>' file`, `rabin2` | ใช่ |
| rizin | 0.9.1 | LGPL-3.0 | `rizin -qc '<cmds>' file`, `rz-bin` | ใช่ |
| angr | 10.0.3 | BSD-2-Clause | `angr.Project` ใน Python | ใช่ |
| llvm-objdump | Apple LLVM 17.0.0 | Apache-2.0 พร้อม LLVM exception | `llvm-objdump -d -r` | ใช่ |
| Binary Ninja | 6.0 "Krypton" | เชิงพาณิชย์; Free edition สำหรับการใช้งานที่ไม่ใช่เชิงพาณิชย์ | `binaryninja.load()` กับไลเซนส์ Commercial, Ultimate หรือ headless | ไม่ใช่ มีเฉพาะเอกสาร |
| IDA Pro | 9.4 | subscription เชิงพาณิชย์; IDA Free สำหรับ x86 และ x86-64 ที่ไม่ใช่เชิงพาณิชย์ | `idat`, `ida -A -S`, `idalib` | ไม่ใช่ มีเฉพาะเอกสาร |
| Hopper | 6.6.0 | เชิงพาณิชย์ แบบ perpetual | ไม่มีเอกสารระบุ | ไม่ใช่ มีเฉพาะเอกสาร |
| Cutter | 2.5.0 | GPL-3.0 | GUI บน rizin | ไม่ใช่ |

Free edition ของ Binary Ninja decompile ได้เฉพาะ x86, x86-64, ARMv7 และ AArch64 และไม่มี API IDA Free ไม่มี IDAPython, ไม่มี SDK และไม่มี `idalib` และ decompiler ของมันทำงานบนคลาวด์ ทุกข้อความเกี่ยวกับเครื่องมือทั้งสองตัวในบทเรียนนี้มาจากเอกสารและ release notes ของพวกมัน และรูปจะระบุว่าไม่ได้รันจริง
## ขั้นตอนของ decompiler pipeline ทีละขั้น (The Decompiler Pipeline, Stage by Stage)

Cifuentes ตั้งชื่อเฟสต่าง ๆ ไว้ในปี 1994: syntax analysis, semantic analysis, intermediate code generation, control-flow graph generation, data-flow analysis, control-flow analysis และ code generation เธอแบ่งออกเป็น front end ที่ขึ้นกับเครื่อง, middle ที่ไม่ขึ้นกับทั้งเครื่องและภาษา, และ back end ที่ขึ้นกับภาษา Decompiler ทุกตัวตั้งแต่นั้นมายังคงโครงสร้างนี้ไว้ และเปลี่ยนชื่อส่วนต่าง ๆ ตารางด้านล่างแสดงแปดขั้นที่บทเรียนนี้ใช้ และชื่อที่แต่ละ tool เรียกขั้นเหล่านั้น ภาพประกอบแสดงตารางเดียวกันโดยเลือกคอลัมน์ tool ได้

| Stage | Ghidra | Binary Ninja | Hex-Rays / IDA | radare2 | rizin | angr |
|---|---|---|---|---|---|---|
| Loader | `ElfLoader`, `MachoLoader`, `PeLoader`; `.ldefs` เลือกภาษา | `BinaryView`, `BinaryViewType` | loader module (`LDSC`) | RBin (`rabin2`) | RzBin (`rz-bin`) | CLE (`cle.Loader`, `main_object`) |
| Disassembly | `Disassembler`; SLEIGH `.slaspec` คอมไพล์เป็น `.sla`; analyzer "Disassemble Entry Points", "Function Start Search" | architecture plugin; Recursive Descent แล้วตามด้วย linear sweep phases | processor module (`ana.cpp`, `emu.cpp`, `out.cpp`); autoanalysis queues; FLIRT | RArch plugin ไปยัง `RAnalOp`; `aa`, `aaa`, `af` | RzAnalysis plugin; `aa`, `aaa`, `af` | Capstone blocks; `CFGFast` function start search |
| CFG recovery | "Generate Basic Blocks and the CFG"; `BlockGraph`; "Decompiler Switch Analysis" | `Function`, `BasicBlock`; เฟส "Control Flow Graph (CFG) Analysis" | `mbl_graph_t`, พร้อมใช้งานที่ `MMAT_LOCOPT` | `afb`, `agf`, `aab` | `afb`, `agf`, `aab` (Nucleus) | `CFGFast`, `CFGEmulated`; `kb.functions`; IRSB |
| Lifting | "Generate Raw P-code"; Varnodes ใน `ram`, `register`, `const`, `unique` | Lifted IL, LLIL, Mapped MLIL, MLIL | microcode (`minsn_t`, `mop_t`); `MMAT_GENERATED` | ESIL (`asm.esil`, `ae`) | RzIL (`aoi`, `aez`) | VEX (`pyvex.lift`, IRSB) แล้วตามด้วย AIL |
| SSA | `Heritage`, `ActionHeritage`; `MULTIEQUAL`, `INDIRECT` | LLIL SSA, MLIL SSA, HLIL SSA; `HLIL_VAR_PHI` | ไม่มี SSA ที่ตั้งชื่อ; use-def data flow ใน `MMAT_GLBOPT1` ถึง `3` | ไม่มี; ESIL สร้างมาเพื่อ emulation | ไม่มี; RzIL สร้างมาเพื่อ emulation | `_stage_transform_to_ssa_level0` และ `level1`; `SeqNodeDephication` |
| Data flow and types | `ActionDeadCode`, `ActionInferTypes`, pool ของ `Rule`; prototype จาก `.cspec` | MLIL constant propagation, variables และ types; `analyzeReturns` | "Transform microcode"; `MMAT_CALLS`, `MMAT_GLBOPT`, `MMAT_LVARS`; TIL | `afv`, `afc`, `aaft`; ESIL emulation | `afv`, `afc`, `aft` | `CallingConventionAnalysis`, `VariableRecoveryFast`, `Typehoon` |
| Structuring | `CollapseStructure`; `BlockIf`, `BlockWhileDo`, `BlockSwitch`, `BlockGoto` | `HLIL_IF`, `HLIL_WHILE`, `HLIL_SWITCH`; AST ที่ `root` | "Generate ctree"; structural analysis; goto regions | `pdc`; `pdd` (r2dec); `pdg` (r2ghidra) | `pdg` (rz-ghidra); jsdec | `RegionIdentifier`; `RecursiveStructurer` กับ `SAILRStructurer` |
| Emission | "Emit Final C Tokens"; `PrintC`, `ActionNameVars`, `ActionSetCasts` | HLIL rendering; Pseudo C, Pseudo Rust, Pseudo Python | "Beautify ctree; Print ctree"; `cfunc_t` | text ของ `pdc`, `pdd`, `pdg` | `pdg` text | `CStructuredCodeGenerator`; `codegen.text` |

### Loader

Loader จะ parse container, map sections และอ่าน symbols กับ relocations ในไฟล์ relocatable ยังไม่มีอะไรมี address เลย ดังนั้น loader จึงเป็นคนเลือก address ให้ radare2 และ rizin map ไฟล์ที่ `0x08000000` ซึ่งทำให้ `.text` อยู่ที่ `0x08000040` เพราะ section เริ่มที่ file offset `0x40` CLE วาง `.text` ที่ `0x400000` ส่วน `ElfLoader` ของ Ghidra วางไว้ที่ `0x100000` `llvm-objdump` แสดง section offset และไม่แสดง base เลย

Loader แต่ละตัวยังจัดการ relocations ต่างกันด้วย Ghidra ประมวลผลตอน import ส่วน CLE เป็นคนนำไปใช้ radare2 แสดงคำแนะนำเมื่อเปิด object: relocations ยังไม่ได้ถูกใช้ และ `bin.relocs.apply=true` จะเปลี่ยนสิ่งนี้ สิ่งที่ loader ทำกับ relocations จะกำหนดว่าทุกขั้นถัดไปมองเห็นอะไรได้บ้าง และคุณจะเจอผลของมันในตาราง jump table `-O0` ด้านล่าง

### Disassembly

บทเรียนที่ 33 สร้างทั้งสองวิธีไว้แล้ว ทุก tool ในตารางยกเว้น `llvm-objdump` ใช้ recursive descent แล้วเพิ่มการค้นหาจุดเริ่มของฟังก์ชัน เอกสารของ Binary Ninja ระบุเฟสตามลำดับ: Recursive Descent, Call Target Analysis, CFG Analysis ในฐานะ "linear disassembly ของส่วนที่ไม่รู้จัก" และ Tail Call Analysis Ghidra รัน analyzer ตามลำดับความสำคัญ โดย "Disassemble Entry Points" และ "Function Start Search" จะทำงานตั้งแต่ต้น IDA เก็บ autoanalysis queues ซึ่งแต่ละคิวมี priority และมี FLIRT signatures สำหรับโค้ดของไลบรารี เอกสารของ `CFGFast` ของ angr ระบุแหล่งจุดเริ่มฟังก์ชันไว้สี่แหล่ง ได้แก่ symbols, prologue scan, call targets และการสแกน bytes ที่เหลือทั้งหมด แหล่งสุดท้ายนี้คือจุดที่ angr สร้างฟังก์ชันขึ้นมาจาก padding

### CFG recovery

แต่ละ tool ตัด block แบบเดียวกับที่บทเรียนที่ 33 ทำ ต่างกันหนึ่งจุดที่คุณจะได้วัดเอง angr จบ block ที่ `call` เพราะ IRSB ของมันเป็น block แบบ single-entry, multiple-exit และการเรียกฟังก์ชันคือ exit ส่วน Ghidra, radare2 และ rizin วิ่งผ่านการเรียกฟังก์ชันไปเลย บน `grade_label` ที่ `-O0` ซึ่งเรียก `grade` angr รายงาน 2 blocks ส่วนอีกสามตัวรายงาน 1 block คำสั่งทั้งหมดเหมือนกัน

### Lifting

Binary Ninja นิยาม lifting ว่า "การแปลจากภาษาระดับต่ำไปเป็นภาษากลางที่ถือว่าอยู่ในระดับสูงกว่า" IR แต่ละตัวต่างกันที่จุดประสงค์ P-code และ VEX ถูกสร้างเพื่อ analysis และ decompilation ส่วน ESIL กับ RzIL ถูกสร้างเพื่อ emulation และทั้งสองไม่มีเฟส SSA Hex-Rays microcode เริ่มจากโค้ดแบบ RISC ที่มี 72 opcodes และผ่านระดับ maturity ตั้งแต่ `MMAT_GENERATED` ถึง `MMAT_LVARS` Binary Ninja lift ไปเป็น Lifted IL จากนั้นรวม flags เข้าเป็นเงื่อนไขใน LLIL และ MLIL "แปลง register และการเข้าถึง memory ให้เป็นตัวแปร" ส่วนถัดไปวาง IR สี่ตัวนี้ไว้เคียงกันบนคำสั่งเดียว

### SSA

วิทยานิพนธ์ของ Van Emmerik ระบุว่า SSA ให้อะไรกับ decompiler บ้าง ได้แก่ expression propagation, การระบุ parameter และ return โดยไม่ต้องสมมติ ABI, preservation analysis, type analysis ในฐานะปัญหา sparse data-flow และการวิเคราะห์ indirect jumps กับ calls Ghidra เรียกการสร้าง SSA ของมันว่า `Heritage` และเพิ่มสองการดำเนินการที่มีอยู่ในกราฟเท่านั้น คือ `MULTIEQUAL` สำหรับ phi และ `INDIRECT` สำหรับ side effects Binary Ninja เปิดเผย SSA form ในทุกระดับ IL angr มีสองเฟส SSA อยู่ภายใน `Clinic` Hex-Rays ไม่ได้ตั้งชื่อ SSA form แต่ใช้ use-def data flow ใน global optimisation passes ของมัน ESIL และ RzIL ไม่มีเลย

### Data flow and types

ลูป simplification หลักของ Ghidra รัน "Eliminate Dead Code", "Propagate Local Types" และ "Perform Term Rewriting" จนไม่มีอะไรเปลี่ยนอีก โดยการเขียนใหม่ทำโดย pool ของ objects `Rule` Hex-Rays แปลง microcode, ตรวจหา call arguments ที่ `MMAT_CALLS` และจัดสรร local variables ที่ `MMAT_LVARS` angr รัน `CallingConventionAnalysis`, `VariableRecoveryFast` และ `Typehoon` ซึ่งเป็นการ implement polymorphic type inference ของ Noonan, Loginov และ Cok บทเรียนที่ 41 พูดถึงเฟสนี้

### Structuring

`CollapseStructure` ของ Ghidra ค้นหา sub-graphs ที่ตรงกับโครงสร้างหนึ่ง ยุบให้เหลือ node เดียว และเมื่อไปต่อไม่ได้ก็ลบ edge ออกหนึ่งเส้นและทำเครื่องหมายว่า unstructured Hex-Rays ลด CFG ให้เหลือ `if`, `while`, `do` และ `switch` แล้วปล่อยส่วนที่เหลือเป็น goto regions angr ระบุ single-entry, single-exit regions และจัดโครงสร้างด้วย `SAILRStructurer` เป็นค่าเริ่มต้น โดยมี `PhoenixStructurer` และ `DreamStructurer` เป็นทางเลือก บทเรียนที่ 34 เขียน structurer ขึ้นมาเองด้วยมือหนึ่งตัว

### Emission

Ghidra ปล่อย C tokens ผ่าน `PrintC` โดยมี Oppen pretty-printer ตามหลัง `ActionNameVars` และ `ActionSetCasts` Hex-Rays จัดรูปแบบและพิมพ์ ctree Binary Ninja เรนเดอร์ HLIL เป็น Pseudo C, Pseudo Rust หรือ Pseudo Python angr ส่งคืน `codegen.text` radare2 พิมพ์ `pdc`, `pdd` หรือ `pdg`
## คำสั่งเดียวใน IR สี่แบบ (One Instruction in Four IRs)

ลองดู `48 83 ec 10`, `subq $0x10, %rsp` แล้วถอดรหัสบนกระดาษด้วยกฎจากบทที่ 33

1. `48` คือ REX ที่มี `W = 1` ตัวถูกดำเนินการมีขนาด 64 บิต
2. `83` คือ opcode คณิตศาสตร์กลุ่ม 1 ที่มี immediate ขนาด 8 บิต ฟิลด์ reg ของ ModRM เป็นตัวเลือกการดำเนินการ
3. `ec` คือ ModRM `11 101 100` `mod = 11` คือรูปแบบ register `reg = 101` คือ `/5` ซึ่งก็คือ `sub` `r/m = 100` คือ `%rsp`
4. `10` คือ immediate เท่ากับ 16

lifter ทั้งสี่ตัวได้รับไบต์ทั้งสี่นั้น fixture เก็บคำสั่งที่แน่นอนและข้อความฉบับเต็มไว้

ESIL จาก radare2 6.2.4 คือสตริงเดียวที่คั่นด้วยเครื่องหมายจุลภาค ประกอบด้วยโทเค็น 30 ตัว:

```text
16,0x8000000000000000,-,!,16,rsp,-=,63,$o,^,of,:=,63,$s,sf,:=,$z,zf,:=,$p,pf,:=,64,$b,cf,:=,4,$b,af,:=
```

เป็น stack machine `16,rsp,-=` ทำการลบแบบ in place หลังจากนั้นทุกแฟล็กจะถูกเขียนด้วย operator ภายใน ได้แก่ `$o` สำหรับ overflow, `$s` สำหรับ sign, `$z` สำหรับ zero, `$p` สำหรับ parity, `$b` สำหรับ borrow

RzIL จาก rizin 0.9.1 คือ S-expression ที่มี 14 `set` effect:

```text
(seq (set op1 (var rsp)) (set op2 (bv 64 0x10)) (set sub (- (var op1) (var op2))) (set rsp (var sub))
     (set _result (var sub)) (set pf (! (lsb (let _val (cast 8 false (var _result)) ...))))
     (set zf (is_zero (var _result))) (set sf (msb (var _result))) ... (set cf (|| ...)) (set of (|| ...)) (set af (|| ...)))
```

ทุกแฟล็กคือ boolean expression บน bitvector แฟล็ก parity เพียงตัวเดียวก็เป็น `let` ที่มีสี่ระดับ

P-code จากสเปค SLEIGH `x86:LE:64:default` ผ่าน pypcode 4.0.1 คือ operation เก้ารายการหลัง `IMARK`:

```text
CF = RSP < 0x10
OF = sborrow(RSP, 0x10)
RSP = RSP - 0x10
SF = RSP s< 0x0
ZF = RSP == 0x0
unique[58300:8] = RSP & 0xff
unique[58400:1] = popcount(unique[58300:8])
unique[58500:1] = unique[58400:1] & 0x1
PF = unique[58500:1] == 0x0
```

เป็นการถ่ายโอน register พร้อม temporary ใน space `unique` แฟล็กถูกคำนวณตรงที่คำสั่ง แบบ eager และ `CF` กับ `OF` ถูกคำนวณก่อนที่การลบจะเขียนทับ `RSP`

VEX จาก pyvex 10.0.3 คือ statement เจ็ดรายการหลัง `IMark`:

```text
t2 = GET:I64(offset=48)
t0 = Sub64(t2,0x0000000000000010)
PUT(offset=144) = 0x0000000000000008
PUT(offset=152) = t2
PUT(offset=160) = 0x0000000000000010
PUT(offset=168) = 0x0000000000000000
PUT(offset=48) = t0
```

ไม่มีแฟล็กปรากฏ VEX ตั้งชื่อ register ตามออฟเซ็ตใน guest state และออฟเซ็ต 48 คือ `rsp` ออฟเซ็ต 144 ถึง 168 คือ `cc_op`, `cc_dep1`, `cc_dep2` และ `cc_ndep` lifter เก็บรหัส operation 8 ซึ่งคือการลบ 64 บิต พร้อมตัวถูกดำเนินการทั้งสอง สาขาที่มาทีหลังและอ่านแฟล็กจะคำนวณมันจาก thunk นั่นคือเหตุผลที่ `pcode.writesFlags` เป็นจริงและ `vex.computesFlags` เป็นเท็จในรายงานของ harness และเป็นเหตุผลที่ VEX สั้นที่สุดในสี่ตัว

lifter ทั้งสี่ตัวเดิมบน `48 63 c7`, `movslq %edi, %rax` คำสั่งแรกของ `grade` ที่ `-O1` ให้ผลเป็น ESIL token 5 ตัว (`32,edi,~,rax,=`), RzIL `set` 1 รายการ, P-code operation 1 รายการ (`RAX = sext(EDI)`) และ VEX statement 4 รายการ ไม่มี lifter ตัวใดเขียนแฟล็ก เพราะคำสั่งนั้นไม่มีแฟล็ก listing ของ Ghidra สำหรับคำสั่งนั้นเองที่จับผ่าน headless script พิมพ์ operation เดียวกันเป็น `(register, 0x0, 8) INT_SEXT (register, 0x38, 4)`: ออฟเซ็ต register 0 คือ `RAX` ออฟเซ็ต `0x38` คือ `RDI` และขนาดคือ 8 และ 4 ไบต์

`83 f9 04`, `cmpl $0x4, %ecx` จากการตรวจขอบเขตใน `grade` ให้ผลเป็น ESIL token 30 ตัว, RzIL effect `set` 13 รายการ, P-code operation 10 รายการ และ VEX statement 7 รายการ โดยมี `cc_op` 7 ซึ่งคือการลบ 32 บิต ไม่มีอะไรเขียน `%ecx` ความกว้างของการลบสองแบบที่คุณจะเจอใน VEX คือ 7 สำหรับ 32 บิต และ 8 สำหรับ 64 บิต และ translator ที่คุณเขียนต้องมีตารางนั้น

## ฐานแอดเดรสสี่แบบสำหรับฟังก์ชันเดียว (Four Address Bases for One Function)

ก่อนที่ harness จะเปรียบเทียบอะไรได้ ทุกตัวต้องตกลงกันเองก่อนว่าฟังก์ชันอยู่ที่ไหน ลองคำนวณด้วยมือหนึ่งครั้งสำหรับ `grade` ใน `ledger-x86_64-O1.o`

| เครื่องมือ | แอดเดรสของ `.text` | แอดเดรสของ `grade` | Offset |
|---|---|---|---|
| `llvm-objdump` | `0x0` | `0x10` | `0x10 - 0x0 = 0x10` |
| radare2, rizin | `0x08000040` | `0x08000050` | `0x08000050 - 0x08000040 = 0x10` |
| angr | `0x400000` | `0x400010` | `0x400010 - 0x400000 = 0x10` |
| Ghidra | `0x100000` | `0x100010` | `0x100010 - 0x100000 = 0x10` |

symbol table ระบุว่า `grade` อยู่ที่ `.text + 0x10` ขนาด 46 ทุกเครื่องมือเห็นตรงกันเมื่อตัดฐานออกแล้ว harness อ่านฐานจากแต่ละ capture: `iSj` ใน radare2 และ rizin, entry ของ section `.text` ใน capture ของ angr, memory block `.text` ใน capture ของ Ghidra และศูนย์สำหรับ sweep เทส `test_every_tool_places_grade_at_offset_0x10_from_its_own_base` ยืนยันข้อเท็จจริงนั้น

## เครื่องมือเห็นตรงกันตรงไหนและแยกกันตรงไหน (Where the Tools Agree and Where They Split)

harness ใน `code/main.py` อ่าน capture ลดทอนทุกแอดเดรส แล้วเปรียบเทียบ ต่อไปนี้คือตัวเลขที่มันรายงาน และเทสยืนยันทุกตัว

### กรณีที่เห็นตรงกัน: ledger ที่ -O1

ฟังก์ชันสี่ตัว, 56 คำสั่งใน sweep, 54 อยู่ภายใน symbol และ 2 อยู่ใน padding ทุกเครื่องมือรายงานจุดเริ่มคำสั่งเดียวกันในทุกฟังก์ชัน: 9, 14, 13 และ 18 ตัว graph builder ทั้งสี่ตัวรายงาน 3, 3, 5 และ 4 block และ 2, 3, 5 และ 4 edge และชุด edge เหมือนกันทุกคู่ข้าม radare2, rizin, angr และ Ghidra block ห้าตัวและ edge ห้าเส้นของ `total` คือชุดที่บทที่ 33 วาดด้วยมือ

ความต่างเดียวอยู่ที่ padding 3 ไบต์ระหว่างฟังก์ชัน (`66 90` หลัง `grade`, `90` หลัง `total`) ถูก decode โดย sweep ซึ่งไม่มีเหตุผลให้หยุด และโดย angr ที่สร้าง `sub_40003e` กับ `sub_40005f` โดยไม่มี symbol radare2, rizin และ Ghidra ไม่อ้างสิทธิ์ใดเลย

### กรณี vectorised: ledger ที่ -O2

`total` มี 41 คำสั่งใน 10 block กับ 13 edge ใน graph builder ทั้งสี่ตัว loop SSE2 และ loop scalar remainder จากบทที่ 33 ถูกตัดแบ่งแบบเดียวกันทุกที่ angr เพิ่มฟังก์ชันสองตัวที่ padding อีกครั้ง

### jump table: ให้คะแนนที่ -O0

ตรงนี้เครื่องมือแยกทาง และการแยกทางนั่นคือบทเรียน

| เครื่องมือ | Block | Edge | capture ระบุว่าอย่างไร |
|---|---|---|---|
| radare2 | 3 | 2 | block ที่ `0x62` ไม่มี successor; ไบต์ `0x76` ถึง `0x9a` ไม่เคยถูกเข้าถึง; ขาดจุดเริ่มคำสั่ง 8 จุด |
| rizin | 8 | 11 | block ที่ `0x62` มี `switch_op` ที่มี 5 case และ 4 เป้าหมายที่แตกต่างกัน |
| angr | 8 | 7 | case block มีอยู่ และการถ่ายโอนที่ `0x62` ไปยัง target node ที่แก้ไม่ได้ |
| Ghidra | 9 | 12 | `switchD` label ที่ `0x74` ทำให้ block ถูกแบ่ง; `COMPUTED_JUMP` สี่ตัว flow ไปยัง `0x76`, `0x7f`, `0x88`, `0x91` |

ทั้งสี่ตัว decode คำสั่ง 33 ตัวเดียวกันเมื่อไปถึงมัน radare2 หยุดที่ `jmp rax` และปล่อย 36 ไบต์ไว้โดยไม่มีใครอ้างสิทธิ์ และ harness ระบุช่วงนั้นว่าเป็นโค้ดที่พลาด rizin กับ Ghidra พบเป้าหมายที่แตกต่างกันสี่จุดที่บทที่ 33 อ่านจาก relocation ห้ารายการใน `.rela.rodata` angr แสดง case block อยู่ภายใน `grade` แต่ยังไม่มี edge จาก jump block ไปยังมัน capture ของมันบันทึกการถ่ายโอนที่ `0x62` ว่านำไปสู่ target node ที่แก้ไม่ได้ และ decompiler ของมันพิมพ์ `goto` ที่คำนวณได้ Ghidra มี block และ edge มากกว่า rizin อย่างละหนึ่งสำหรับ control flow เดียวกัน เพราะการวิเคราะห์ switch ของมันวาง label ไว้ที่ `jmp rax` และ block model เริ่ม block ใหม่ทุกครั้งที่เจอ label

กราฟของบทที่ 33 มี 8 block และ 11 edge rizin ตรงกันพอดี ประเด็นคือเห็นว่า 9 กับ 11 และ 7 กับ 2 ไม่ใช่การวัดโค้ดที่พบสี่ครั้ง แต่เป็นคำตอบสี่แบบว่าเครื่องมือแต่ละตัวตาม indirect jump หนึ่งครั้งไปไกลแค่ไหน และเลือกตัดตรงไหน

### ข้อมูลในโค้ด: sweep-trap

`lookup` มี 24 ไบต์ โดยไบต์ตาราง 4 ไบต์ `31 c0 90 48` อยู่ที่ `0x10` sweep รายงานจุดเริ่มคำสั่ง 8 จุดในช่วงนั้น harness แสดงความต่างจากเสียงส่วนใหญ่: จุดเริ่มส่วนเกินที่ `0x10`, `0x12` และ `0x13` และจุดเริ่มที่หายไปที่ `0x14` นั่นคือ `addq $0x1, %rax` จากบทที่ 33 ที่เลื่อนมาก่อนหนึ่งไบต์ radare2, rizin และ Ghidra รายงาน 6 จุดเริ่ม, 2 block, 1 edge และปล่อย `0x10` ถึง `0x14` ไว้โดยไม่มีใครอ้างสิทธิ์ angr รายงาน 2 block และ 1 edge เท่ากันสำหรับ `lookup` แล้วสร้าง `sub_400010` ขึ้นมาบนไบต์ตาราง: คำสั่งสองตัวใน block ขนาด 4 ไบต์ที่จบที่ `0x14` ซึ่ง block ที่สองของ `lookup` เริ่มต้น ทำให้ไบต์ REX ที่ `0x13` ไม่เป็นของคำสั่งใดเลย ผลการตรวจสุดท้ายของ harness สำหรับออบเจกต์นี้คือไม่มี graph builder ตัวใด decode `0x10` ถึง `0x14` ดังนั้นไบต์เหล่านั้นอยู่ภายในฟังก์ชันและเป็นข้อมูล

### สิ่งที่สร้างขึ้นเองและสิ่งที่พลาด แยกตามเครื่องมือ

ข้ามออบเจกต์ทั้งสี่ harness ระบุฟังก์ชัน 9 ตัวที่ angr สร้างขึ้นโดยไม่มี symbol ทุกตัวอยู่ที่ padding หรือที่ตาราง trap เองทั้งหมด มันระบุช่วงหนึ่งช่วงที่ radare2 พลาด คือ 36 ไบต์ของ case ใน `grade` ที่ `-O0` มันระบุ 9 ช่วงที่ linear sweep decode แต่ไม่มี graph builder ตัวใดถือว่าเป็นโค้ด ได้แก่ช่องว่าง padding แปดช่วงบวกกับตาราง trap และไม่ระบุฟังก์ชันที่พลาดในเครื่องมือใดเลย

## การให้คะแนน decompiler สามตัว (Three Decompilers on grade)

เครื่องมือที่ capture ไว้สามตัวสร้างข้อความคล้าย C สำหรับ `grade` ที่ `-O1` ซอร์สคือ `switch (score / 10)` ที่มีห้า case คอมไพล์เป็นการตรวจขอบเขตและตารางค่าที่ return

Ghidra 12.1.4:

```c
uint grade(int param_1)
{
  uint uVar1;
  uint uVar2;

  uVar2 = param_1 / 10 - 6;
  uVar1 = -(param_1 >> 0x1f) ^ (uint)((ulong)((long)param_1 * 0x66666667) >> 0x3f);
  if (uVar2 < 5) {
    uVar1 = *(uint *)(&DAT_001000b4 + (ulong)uVar2 * 4);
  }
  return uVar1;
}
```

angr 10.0.3:

```c
extern unsigned int g_4000b4[4];

unsigned int grade(int a0)
{
    unsigned int v1;  // ecx
    unsigned int v2;  // eax

    v1 = (unsigned int)((long long)(a0 * 1717986919) >> 0x22) + (unsigned int)(a0 * 1717986919 >> 63) - 6;
    v2 = 0;
    if (v1 <= 4)
        v2 = g_4000b4[v1];
    return v2;
}
```

radare2 6.2.4, `pdc`:

```c
void sym.grade (int64_t arg1) {
    rax = edi
    rax = rax * 0x66666667
    rcx = rax
    rcx >>= 0x22
    rax >>>= 0x3f
    ecx += eax
    ecx += 0xfffffffa
    eax = 0
    v = ecx - 4
    if (((unsigned) v) <= 0) {
        eax = ecx
        rcx = rip
        eax = dword [rcx + rax*4]
    }
    return
}
```

อ่านทั้งสามเทียบกับ pipeline Term rewriting ของ Ghidra รวมการคูณด้วย `0x66666667` และการ shift 34 กลับเป็น `param_1 / 10` ซึ่งเป็น idiom ของบทที่ 34 angr lift ไบต์เดียวกันแล้วปล่อยการคำนวณเป็น `a0 * 1717986919 >> 0x22` `pdc` ของ radare2 คือการ emulate ESIL บวก pseudo syntax: มีชื่อ register แต่ไม่มีตัวแปร ไม่มีชนิดข้อมูล และการตรวจขอบเขตถูกพิมพ์เป็น `<= 0` หลังการลบแบบ unsigned Ghidra กำหนดชนิดการโหลดตารางผ่าน `DAT_001000b4` angr ประกาศ `g_4000b4[4]` มีสี่องค์ประกอบ ในขณะที่ซอร์สมีห้า ทั้ง Ghidra และ angr ไม่สามารถกู้การนับ case กลับมาได้ เพราะที่ `-O1` ไม่มี switch เหลืออยู่ในไบต์ ที่ `-O0` ซึ่งมี jump table อยู่ Ghidra พิมพ์ `switch(param_1 / 10)` โดยมี case 6 ถึง 10 และ default ส่วน angr พิมพ์ `goto` ที่คำนวณได้

rizin ไม่มี decompiler ของตัวเอง และ capture บันทึกว่า `pdc` ไม่มีอยู่ที่นั่น HLIL ของ Binary Ninja และ ctree ของ Hex-Rays คือผลลัพธ์สองอย่างที่บทนี้จับไม่ได้
## สร้างมันขึ้นมา (Build It)

รันเดโม:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape
python3 code/main.py
npx tsx code/main.ts
```

ผลลัพธ์คือรายงาน JSON หนึ่งไฟล์ ขึ้นต้นด้วยเวอร์ชันของเครื่องมือที่บันทึกไว้ตอนจับข้อมูล และเครื่องมือที่มีอยู่บนเครื่องของคุณ ซึ่งอาจไม่มีเลยก็ได้ จากนั้นสำหรับแต่ละออบเจกต์ทั้งสี่ตัว รายงานจะแสดงขอบเขตของ symbol ช่องว่าง padding base ที่เครื่องมือแต่ละตัวใช้ จุดเริ่มต้นของฟังก์ชันที่เครื่องมือแต่ละตัวพบหรือสร้างขึ้น และสำหรับแต่ละฟังก์ชัน จะแสดงความตรงกันของจุดเริ่มต้นคำสั่ง จำนวน block จำนวน edge และ edge ที่เครื่องมือแต่ละตัวไม่มี ส่วนท้ายเป็นการนับไบต์ของแต่ละเครื่องมือ หมายเหตุที่เครื่องมือเขียนไว้เอง รายการ finding เป็นประโยคธรรมดา และส่วน IR ซึ่งเป็น output ของ translator สำหรับคำสั่งสามตัว เทียบกับจำนวนที่วัดได้จาก lift ที่จับไว้

รูปแบบที่คาดหวัง:

```json
{
  "captureTools": {"llvm-objdump": "Apple LLVM version 17.0.0", "radare2": "radare2 6.2.4 ...", "rizin": "rizin 0.9.1 ...", "angr": "10.0.3", "ghidra": "12.1.4"},
  "localTools": {"radare2": "absent", "...": "..."},
  "fixtures": {
    "ledger-x86_64-O0.o": {
      "bases": {"llvm-objdump": "0x0", "radare2": "0x8000040", "angr": "0x400000", "ghidra": "0x100000", "...": "..."},
      "functions": {"grade": {"blocks": {"radare2": 3, "rizin": 8, "angr": 8, "ghidra": 9}, "edges": {"radare2": 2, "rizin": 11, "angr": 7, "ghidra": 12}, "...": "..."}},
      "findings": ["radare2 never reaches bytes 0x76-0x9a inside grade that the other graph builders decode", "..."]
    }
  },
  "ir": {"translator": [{"text": "subq $0x10, %rsp", "flags": {"pcodeLike": "eager", "vexLike": "thunk"}, "...": "..."}], "observed": {"...": "..."}}
}
```

อ่าน `code/main.py`ตามลำดับนี้:

1. `read_text_symbols()` อ่าน section header และ symbol `STT_FUNC` ของ `.text` ตารางสัญลักษณ์เป็นข้อมูลจริงเพียงอย่างเดียวที่ harness มี และ `TextSection.gaps()` คำนวณ padding จากตารางนี้
2. `parse_objdump()` `parse_r2_family()` `parse_angr()` และ `parse_ghidra()` แต่ละตัวแปลงการจับข้อมูลหนึ่งครั้งให้เป็น `ToolView` หนึ่งชุด ประกอบด้วย base คำสั่งในรูป offset ถึง length และ `FunctionView` หนึ่งรายการต่อฟังก์ชัน ซึ่งมี block, edge และข้อความที่ decompile แล้ว (ถ้ามี) parser แต่ละตัวรู้จักคำศัพท์ของเครื่องมือเพียงตัวเดียว และไม่รู้อะไรอื่นเลย
3. `majority()` และ `ranges()` เป็นตัวช่วยสองตัวที่ทุกการเปรียบเทียบใช้
4. `function_report()` เทียบจุดเริ่มต้นคำสั่งกับเสียงส่วนใหญ่ของ graph builder จากนั้นเทียบจำนวน block แล้วเทียบชุด edge และแสดงรายการว่าเครื่องมือแต่ละตัวขาดอะไร
5. `byte_report()` นับทุกไบต์ว่าเป็นโค้ดภายใน symbol, padding, ไม่ถูกอ้างสิทธิ์, ถูกสร้างขึ้นเกินมา หรือถูกพลาด และระบุไบต์ภายใน symbol ที่ไม่มี graph builder ตัวใดถอดรหัส
6. `findings()` แปลงสิ่งเหล่านั้นเป็นประโยค และ `compare()` รวมเป็นรายงานหนึ่งฉบับต่อออบเจกต์
7. `decode_small()` `to_pcode_like()` และ `to_vex_like()` คือ translator: สามการเข้ารหัสในรูปแบบ register หนึ่งแบบ eager และหนึ่งแบบ thunk
8. `observed_ir()` วัด lift ที่จับไว้ และ `figure_data()` รวม timeline, ตารางขั้นตอน และหลักฐานที่ figure แสดง

มีคำสั่งอีกสามคำสั่ง `python3 code/main.py compare FIXTURE.o` พิมพ์รายงานของออบเจกต์หนึ่ง `python3 code/main.py ir 4883ec10` พิมพ์รูปแบบทั้งสองของ translator สำหรับคำสั่งหนึ่ง `python3 code/main.py figure-data` พิมพ์ข้อมูลที่ฝังอยู่ใน figure

การจับข้อมูลทำครั้งเดียวโดย `code/fixtures/capture_tools.py` ซึ่งบันทึกทุกคำสั่งและเวอร์ชันไว้ใน `captures.json` harness และ tests ไม่เคยเปิดเครื่องมือใดเลย ถ้าคุณมีเครื่องมือ ให้รัน capture script เพื่อรีเฟรชไฟล์ และอ่าน README ของ fixtures เพื่อดูสภาพแวดล้อมที่ต้องใช้

## ใช้งานมัน (Use It)

ใช้ harness กับออบเจกต์ใหม่ตามลำดับนี้

1. สร้างออบเจกต์ด้วยตัวคุณเองและเก็บคำสั่ง compiler ไว้ อ่านตารางสัญลักษณ์ก่อนเปิดเครื่องมือใดๆ เพื่อให้รู้ว่ามีกี่ฟังก์ชันและ padding อยู่ตรงไหน
2. จับข้อมูลจากแต่ละเครื่องมือหนึ่งครั้งในโหมด headless เก็บ output ดิบและคำสั่งที่ใช้ไว้ข้างๆ ออบเจกต์ ความไม่ตรงกันที่คุณอ่านซ้ำไม่ได้ไม่ใช่ finding
3. ตรวจ base เลือกฟังก์ชันหนึ่งและยืนยันว่าทุกเครื่องมือวางมันไว้ที่ offset เดียวกัน หลังจากลบ address `.text` ของแต่ละตัวออกแล้ว ถ้ามีตัวใดไม่ตรง ให้หยุดและหาให้ได้ว่าเครื่องมือนั้นโหลดอะไรมา
4. เทียบจุดเริ่มต้นคำสั่งก่อน ถ้า graph builder ไม่ตรงกันตรงนี้ ส่วนที่เหลือของการเปรียบเทียบจะเป็นเรื่องการถอดรหัส ไม่ใช่การวิเคราะห์
5. เทียบ block และ edge และอ่านหมายเหตุของแต่ละเครื่องมือก่อนตัดสินตัวเลข `switch_op` `COMPUTED_JUMP` หรือ target node ที่แก้ไม่ได้ อธิบายความต่างส่วนใหญ่ได้
6. นับไบต์ padding ที่เครื่องมือยืนยันว่าเป็นของตนคือการทำงานของ heuristic ไบต์ใน symbol ที่เครื่องมือปล่อยทิ้งคือการเดินที่หยุดกลางทาง ไบต์ใน symbol ที่ไม่มี graph builder ตัวใดอ้างสิทธิ์คือข้อมูล
7. จดไว้ว่าคุณไม่ได้รันเครื่องมือตัวไหนบ้าง คำอธิบายจากเอกสารมีประโยชน์ แต่เป็นหลักฐานอีกประเภทหนึ่งเมื่อเทียบกับการจับข้อมูลจริง

## แล็บโต้ตอบ (Interactive Lab)

### Lab A: ฟังก์ชันเดียว สี่ base

จากไดเรกทอรี `code` เปิด Python:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape/code
python3 -q
```

รัน:

```python
from main import *
views = load_views("ledger-x86_64-O1.o")
{tool: hex(view.base) for tool, view in views.items()}
{tool: hex(view.functions["grade"].start + view.base) for tool, view in views.items()}
```

จดสี่ raw address ไว้ก่อนรันบรรทัดที่สอง แล้วเทียบกับตารางในบทเรียนนี้ จากนั้นแทนที่ `grade` ด้วย `grade_label` และคำนวณด้วยมือว่ามันอยู่ตรงไหนใน Ghidra

### Lab B: jump table จากสี่มุม

```python
report = compare("ledger-x86_64-O0.o")
report["functions"]["grade"]["blocks"]
report["functions"]["grade"]["edgesMissingPerTool"]["radare2"]
report["notes"]["rizin"]
report["notes"]["ghidra"]
report["bytes"]["radare2"]["misses"]
```

นับ edge ที่ radare2 ไม่มี และจับคู่แต่ละ edge กับบรรทัดของ listing `-O0` จากบทเรียนที่ 33 จากนั้นอ่านหมายเหตุของ Ghidra และหา label `switchD` ใน capture ของ Ghidra

### Lab C: eager flags กับ thunk

```python
translate("48 83 ec 10")["pcodeLike"]
translate("48 83 ec 10")["vexLike"]
translate("83 f9 04")["vexLike"]
{row["name"]: (row["pcode"]["ops"], row["vex"]["statements"]) for row in observed_ir()["instructions"]}
```

หาค่าคงที่ `cc_op` ใน output ทั้งสองและอธิบายว่าทำไมค่าหนึ่งเป็น 8 และอีกค่าเป็น 7 จากนั้นลองใช้ `translate("48 01 c8")` และอ่าน `TranslateError`

### Lab D: กับดักภายใต้เครื่องมือห้าตัว

```python
report = compare("sweep-trap.o")
report["functions"]["lookup"]["instructionStarts"]
report["bytes"]["dataInsideSymbols"]
report["functionStarts"]["angr"]
```

ถอดรหัสไบต์ `31 c0 90 48 83 c0 01` บนกระดาษเหมือนที่ sweep ทำ แล้วทำอีกครั้งเหมือนที่ descent จะทำหลังจาก `jmp` จับคู่สอง listing ของคุณกับจุดเริ่มต้นที่เกินมาและที่ขาดไปซึ่ง harness รายงาน

## แล็บฝึกปฏิบัติ (Practice Lab)

เพิ่มการจับข้อมูลที่ห้าและขยาย harness

ข้อกำหนด:

- เลือกเครื่องมือหนึ่งตัวที่บทเรียนนี้ไม่ได้จับข้อมูล และคุณรันบนเครื่องของตัวเองได้: GNU `objdump`, LIEF กับ Capstone, เซสชัน Binary Ninja Free ที่ export ด้วยมือ หรือ Ghidra กับชุด analyzer ที่ต่างออกไป จับ output ของมันจากทั้งสี่ออบเจกต์ พร้อมคำสั่งและเวอร์ชันที่แน่นอนตาม `captures.json`
- เขียน parser หนึ่งตัวที่แปลงการจับข้อมูลเป็น `ToolView` ที่มี base ของเครื่องมือ คำสั่ง ฟังก์ชัน block ในกรณีที่เครื่องมือมี และ edge ในกรณีที่เครื่องมือมี
- เพิ่มเครื่องมือลงใน `TOOLS` และถ้ามันสร้างกราฟ ให้เพิ่มลงใน `DESCENT_TOOLS` รันเดโมและอ่านว่ามีอะไรเปลี่ยนในชุดเสียงส่วนใหญ่
- เขียน test หนึ่งตัวที่ยืนยันจำนวน block ของเครื่องมือบน `ledger-x86_64-O1.o` และ test อีกตัวที่ยืนยันว่ามันทำอะไรกับตาราง trap
- เขียนย่อหน้าหนึ่งย่อหน้าสำหรับบทเรียนที่บอกว่า ด้วยคำพูดของเครื่องมือเอง มันเรียก loader, disassembler และ CFG ว่าอะไร

ความสำเร็จคือ `python3 code/main.py` รายงานเครื่องมือใหม่ใน `captureTools` ทุกฟังก์ชันใน `ledger-x86_64-O1.o` ยังคงทำให้ `allDescentToolsAgree` เป็นจริง และ finding สำหรับ `sweep-trap.o` บอกว่าเครื่องมือใหม่ทำอะไรกับไบต์ `0x10` ถึง `0x14`

## ผลงานจากบทเรียน (Lesson Artifact)

บทเรียนนี้มี `outputs/skill-the-reverse-engineering-landscape.md` ใช้มันเพื่อรันเครื่องมือหลายตัวบนออบเจกต์ที่คุณสร้างขึ้น ลด address ของพวกมันให้เหลือ base เดียว และรายงานต่อฟังก์ชันว่าพวกมันเห็นตรงกันที่ไหนในเรื่องจุดเริ่มต้นคำสั่ง block และ edge รวมถึงไบต์ใดที่แต่ละเครื่องมือสร้างเกินมาหรือพลาด ต้องมีการจับข้อมูลที่บันทึกคำสั่งและเวอร์ชันไว้ ตารางสัญลักษณ์ที่อ่านจากไฟล์ และคำแถลงว่าเครื่องมือตัวใดอธิบายจากเอกสารเพียงอย่างเดียว

## ตรวจสอบผลลัพธ์ (Verify It)

รันเดโมและชุด test ที่กำหนดผลแน่นอน:

```bash
cd phases/13-tools-and-protocols/37-the-reverse-engineering-landscape
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

การตรวจสอบควรพิสูจน์ได้ว่า:

- ตัวอ่าน ELF พบฟังก์ชัน symbol สี่ตัวใน `ledger-x86_64-O1.o` ขนาด 16, 46, 31 และ 63 และพบช่องว่าง padding สองช่อง
- capture ของ sweep มี 86, 56, 84 และ 11 คำสั่งสำหรับออบเจกต์ทั้งสี่
- radare2 และ rizin รายงานคำสั่ง block และ edge เดียวกันบน `ledger-x86_64-O1.o` และมีเพียง radare2 ที่มีข้อความ `pdc`
- angr ทำเครื่องหมาย `sub_40003e` และ `sub_40005f` เป็นฟังก์ชันที่ไม่มี symbol
- block ของ Ghidra สำหรับ `total` คือห้า block จากบทเรียนที่ 33 และ call flow ของมันไม่ใช่ edge ของกราฟ
- ทุกเครื่องมือวาง `grade` ไว้ที่ offset `0x10` หลังจากลบ base ของมันออกแล้ว
- ทุกเครื่องมือเห็นตรงกันในทุกจุดเริ่มต้นคำสั่งในทุกฟังก์ชันของ `ledger-x86_64-O1.o`
- graph builder ทั้งสี่รายงาน 3, 3, 5, 4 block และ 2, 3, 5, 4 edge ที่นั่น โดยชุด edge เหมือนกัน
- `total` ที่ `-O2` มี 10 block และ 13 edge ในทุก graph builder
- `grade` ที่ `-O0` มี 3, 8, 8 และ 9 block และ 2, 11, 7 และ 12 edge ใน radare2, rizin, angr และ Ghidra ตามลำดับ พร้อมเหตุผลในหมายเหตุของแต่ละเครื่องมือ
- `grade_label` ที่ `-O0` เป็น block เดียวทุกที่ ยกเว้น angr ซึ่งตัด block ที่การเรียก
- angr สร้างฟังก์ชันเกินมาหนึ่งฟังก์ชันต่อช่อง padding หนึ่งช่อง บวกหนึ่งฟังก์ชันบนตาราง trap และไม่มีเครื่องมืออื่นที่สร้างเกินหรือพลาดฟังก์ชันใด
- sweep ได้จุดเริ่มต้น `0x10` `0x12` `0x13` และเสีย `0x14` บน trap และไม่มี graph builder ตัวใดถอดรหัส `0x10` ถึง `0x14`
- finding ระบุช่วงที่ radare2 พลาดไป และทุกฟังก์ชันที่ angr สร้างเกินมา
- manifest บันทึกเวอร์ชันและคำสั่งสำหรับไฟล์ capture ทั้ง 21 ไฟล์
- เครื่องมือสามตัว decompile `grade` และมีเพียง Ghidra ที่รวม division idiom
- translator เขียน CF, OF, SF, ZF, PF แบบ eager ในรูปแบบหนึ่ง และเขียน `cc_op` thunk ในอีกรูปแบบ โดยไม่เขียน register สำหรับ `cmp` และไม่เขียน flag สำหรับ `movslq`
- translator ปฏิเสธรูปแบบ memory, opcode อื่น, REX bit ที่เกินมา และความยาวที่ผิด
- ตัวเลข `cc_op` ของ translator คือ 8 และ 7 ซึ่งเท่ากับค่าในกลุ่ม VEX ที่จับไว้
- lift ที่จับไว้ให้จำนวน P-code operation 9, 1, 10 และ VEX statement 7, 4, 7 สำหรับคำสั่งสามตัว
- timeline เรียงลำดับจากปี 1973 ถึง 2026, pipeline มีแปดขั้นตอนและหกเครื่องมือโดยมีคำศัพท์ในทุกช่อง และเครื่องมือปิดสองตัวถูกทำเครื่องหมายว่าไม่ได้รัน
- interactive figure ฝังข้อมูลชุดเดียวกับที่ harness สร้างขึ้น
## รูปแบบความล้มเหลวในการใช้งานจริง (Production Failure Modes)

| ความล้มเหลว | สิ่งที่รายงานแบบอ่อนพูด | สิ่งที่ harness ต้องพิสูจน์ |
|---|---|---|
| ที่อยู่ดิบจากเครื่องมือต่างกัน | "เครื่องมือไม่ตรงกันว่า grade อยู่ที่ไหน" | offset เดียวหลังตัด base ออกแต่ละตัว ตรวจบนฟังก์ชันเดียว |
| จำนวน block เป็นตัวชี้วัดโค้ดที่พบ | "Ghidra พบโค้ดมากที่สุด" | จุดเริ่มคำสั่งชุดเดียวกัน โดย block ส่วนเกินอธิบายได้ด้วย label |
| ใช้เครื่องมือเดียวเป็นตัวตัดสิน | "objdump แสดงว่าไบต์ของตารางเป็นคำสั่ง" | การ sweep คือ linear sweep; ตัวสร้างกราฟสามตัวไม่ได้อ้างไบต์เหล่านั้น |
| นับฟังก์ชันจาก padding ว่าเป็นการค้นพบ | "angr พบฟังก์ชันเพิ่มอีกเจ็ด" | ทุกตัวอยู่ในช่องว่าง padding หรือทับบนข้อมูล และไม่มี symbol เลย |
| การเดินที่หยุดกลางคันถูกรายงานเป็นโค้มที่ตายแล้ว | "สี่ case block เข้าถึงไม่ได้" | 36 ไบต์ที่เครื่องมือหนึ่งพลาด และอีกสามตัวเข้าถึงได้ |
| เทียบจำนวน edge โดยไม่ดูหมายเหตุ | "rizin กับ Ghidra ไม่ตรงกันเรื่อง grade" | เป้าหมายที่คำนวณได้สี่ตัวเดียวกัน โดยมีการแยกเพิ่มหนึ่งจุดที่ label |
| อ่านการคำนวณของ decompiler เป็นโปรแกรมจริง | "ฟังก์ชันนี้คูณด้วย 1717986919" | idiom จากบทเรียนที่ 34 ที่เครื่องมือหนึ่งยุบรวมและอีกตัวปล่อยไว้ |
| อธิบายเครื่องมือปิดซอร์สเหมือนว่ารันแล้ว | "Binary Ninja รายงานห้า block" | รูปและตารางระบุว่าเป็นเพียงเอกสารเท่านั้น |
| ผลบันทึกที่ไม่มีคำสั่งกำกับ | "เรารัน radare2 แล้ว" | manifest ที่มี version, command และวันที่ของทุกไฟล์ |
| อ่าน IR ที่ไม่มี flag เป็นการ lift แบบสูญเสียข้อมูล | "VEX ทิ้ง flag ไป" | thunk ใน `cc_op`, `cc_dep1`, `cc_dep2` ที่ประเมินที่ branch |

## กฎการปฏิบัติงาน (Operational Rule)

บันทึกผลของทุกเครื่องมือหนึ่งครั้งพร้อมคำสั่งและเวอร์ชัน ลดที่อยู่ทุกตัวให้เหลือ base เดียว และเปรียบเทียบจุดเริ่มคำสั่งก่อน block และเปรียบเทียบ block ก่อน edge ระบุทุกไบต์ว่าเป็นส่วนที่ถูกอ้างสิทธิ์ padding ข้อมูล หรือพลาดไป อ่านหมายเหตุของเครื่องมือก่อนตัดสินจากจำนวนของมัน และบอกด้วยว่าเครื่องมือใดที่คุณเพียงอ่านเกี่ยวกับมันเท่านั้น

## การอ่านเพิ่มเติม (Further Reading)

- [Cifuentes, "Reverse Compilation Techniques", วิทยานิพนธ์ปริญญาเอก, QUT (1994)](https://eprints.qut.edu.au/36820/)
- [Cifuentes and Gough, "Decompilation of Binary Programs", Software: Practice and Experience (1995)](https://doi.org/10.1002/spe.4380250706)
- [Van Emmerik, "Static Single Assignment for Decompilation", วิทยานิพนธ์ปริญญาเอก, University of Queensland (2007)](https://espace.library.uq.edu.au/view/UQ:158682)
- [Schwartz, Lee, Woo, Brumley, "Native x86 Decompilation Using Semantics-Preserving Structural Analysis and Iterative Control-Flow Structuring" (USENIX Security 2013)](https://www.usenix.org/conference/usenixsecurity13/technical-sessions/presentation/schwartz)
- [Yakdan et al., "No More Gotos" (NDSS 2015)](https://www.ndss-symposium.org/ndss2015/ndss-2015-programme/no-more-gotos-decompilation-using-pattern-independent-control-flow-structuring-and-semantics/)
- [Basque et al., "Ahoy SAILR! There is No Need to DREAM of C" (USENIX Security 2024)](https://www.usenix.org/conference/usenixsecurity24/presentation/basque)
- [Andriesse et al., "An In-Depth Analysis of Disassembly on Full-Scale x86/x64 Binaries" (USENIX Security 2016)](https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/andriesse)
- [Flake, "Structural Comparison of Executable Objects" (DIMVA 2004)](https://dl.gi.de/items/7f573931-cb51-49ef-a12c-0452a9fb0ea4)
- [Maranzano and Bourne, "A Tutorial Introduction to ADB", Bell Labs (1977)](http://squoze.net/UNIX/v7/files/doc/18_adb.pdf)
- [Stallman, การบรรยายที่ KTH เรื่อง GDB เข้าสู่การเผยแพร่ (30 ตุลาคม 1986)](https://www.gnu.org/philosophy/stallman-kth.html)
- [Hex-Rays, "IDA: ฉลองนวัตกรรมการวิเคราะห์ไบนารีครบ 30 ปี"](https://hex-rays.com/blog/ida-celebrating-30-years-of-binary-analysis-innovation)
- [Guilfanov, "Decompiler internals: microcode", Recon Brussels 2018 (สไลด์)](https://www.recon.cx/2018/brussels/resources/slides/RECON-BRX-2018-Decompiler-internals-microcode.pdf)
- [Hex-Rays, มุมมอง microcode และระดับความสมบูรณ์](https://docs.hex-rays.com/core/decompiler/how-tos/microcode-view)
- [Hex-Rays, บันทึกการปล่อยเวอร์ชัน IDA 9.4](https://docs.hex-rays.com/release-notes/9_4)
- [Hex-Rays, IDA Free](https://hex-rays.com/ida-free)
- [รุ่นที่ปล่อยของ Ghidra (12.1.4)](https://github.com/NationalSecurityAgency/ghidra/releases)
- [คู่มืออ้างอิง P-code ของ Ghidra](https://github.com/NationalSecurityAgency/ghidra/blob/master/GhidraDocs/languages/html/pcoderef.html)
- [ซอร์สของ decompiler ของ Ghidra, เวิร์กโฟลว์หลักและคลาส Action](https://github.com/NationalSecurityAgency/ghidra/tree/master/Ghidra/Features/Decompiler/src/decompile/cpp)
- [README ของ Ghidra analyzeHeadless](https://github.com/NationalSecurityAgency/ghidra/blob/master/Ghidra/RuntimeScripts/support/analyzeHeadlessREADME.md)
- [Binary Ninja, ภาพรวม BNIL](https://docs.binary.ninja/dev/bnil-overview.html)
- [Binary Ninja, "Architecture Agnostic Function Detection in Binaries" (2017)](https://binary.ninja/2017/11/06/architecture-agnostic-function-detection-in-binaries.html)
- [Binary Ninja, การประมวลผลแบบแบตช์และไลเซนส์แบบ headless](https://docs.binary.ninja/dev/batch.html)
- [โพสต์การปล่อยเวอร์ชัน Binary Ninja 6.0 "Krypton"](https://binary.ninja/2026/09/03/binary-ninja-6.0-krypton.html)
- [Binary Ninja Free](https://binary.ninja/free/)
- [คู่มือ radare2, ESIL](https://book.rada.re/emulation/esil.html)
- [คู่มือ radare2, decompilers](https://book.rada.re/arch/decompile.html)
- [รุ่นที่ปล่อยของ radare2 (6.2.4)](https://github.com/radareorg/radare2/releases)
- [rizin, บันทึกการออกแบบ RzIL](https://github.com/rizinorg/rizin/blob/dev/doc/rzil.md)
- [รุ่นที่ปล่อยของ rizin (0.9.1)](https://github.com/rizinorg/rizin/releases)
- [ประกาศ Rizin (8 ธันวาคม 2020)](https://rizin.re/posts/announcing-rizin/)
- [รุ่นที่ปล่อยของ Cutter (2.5.0)](https://github.com/rizinorg/cutter/releases)
- [เอกสาร angr, CFG recovery](https://docs.angr.io/en/latest/analyses/cfg.html)
- [เอกสาร angr, decompiler และ analysis passes ของมัน](https://docs.angr.io/en/latest/analyses/decompiler.html)
- [เอกสาร angr, intermediate representation (VEX)](https://docs.angr.io/en/latest/advanced-topics/ir.html)
- [angr บน PyPI (10.0.3)](https://pypi.org/project/angr/)
- [pypcode บน PyPI](https://pypi.org/project/pypcode/)
- [คู่มือคำสั่ง llvm-objdump](https://llvm.org/docs/CommandGuide/llvm-objdump.html)
- [คู่มืออ้างอิง GNU objdump](https://sourceware.org/binutils/docs/binutils/objdump.html)
- [เอกสาร LIEF](https://lief.re/doc/stable/index.html)
- [รุ่นที่ปล่อยของ Capstone](https://github.com/capstone-engine/capstone/releases)
- [รุ่นที่ปล่อยของ BinDiff (v8, open source)](https://github.com/google/bindiff/releases/tag/v8)
- [Diaphora](https://github.com/joxeankoret/diaphora)
- [ดาวน์โหลด Hopper Disassembler](https://www.hopperapp.com/download.html)
- [Compiler Explorer](https://github.com/compiler-explorer/compiler-explorer)
- [LLDB ประกาศเป็นโปรเจกต์ย่อยของ LLVM (2010)](https://blog.llvm.org/2010/06/new-lldb-debugger.html)
- [Boomerang decompiler](https://boomerang.sourceforge.net/)
- [Tan et al., "LLM4Decompile" (EMNLP 2024)](https://aclanthology.org/2024.emnlp-main.203/)
- [Gao et al., "DecompileBench" (Findings of ACL 2025)](https://aclanthology.org/2025.findings-acl.1194/)
- [Liu, Raff, Micinski, "When LLM Decompilers Recompile More and Preserve Less" (2026)](https://arxiv.org/abs/2609.05370)
