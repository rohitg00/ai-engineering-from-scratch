---
id: sweep-trap-addq-at-0x13
title: Every byte decoded, and the jump lands inside an instruction
card: evidence-reverse-engineering
kind: debug
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer]
rounds: [debugging, coding]
tags: [reverse-engineering, disassembly, linear-sweep, recursive-descent, oracle]
minutes: 8
lessons: [phases/13-tools-and-protocols/33-disassembly-and-control-flow, phases/13-tools-and-protocols/37-the-reverse-engineering-landscape]
manuals: []
practice: []
cheatsheet: [re-from-scratch-tools]
related: [evidence-reverse-engineering/addend-0x10-table-0x14]
updated: 2026-11-03
---

یک تابع 24-byte جدولی چهار‌بایتی `31 c0 90 48` را داخل بدنهٔ خود نگه می‌دارد و با `jmp 0x14` از روی آن می‌پرد. `llvm-objdump -d`، `xorl %eax, %eax`، `nop` و `addq $0x1, %rax` را در `0x13` چاپ می‌کند؛ همهٔ بایت‌ها decode می‌شوند و یک `retq` هم وجود دارد. سه ایراد این listing را نام ببر؛ بگو کدام روش درست عمل می‌کند و چرا ابزار مرجع هم همان اشتباه را دارد؛ و توضیح بده توافق میان decoder تو و آن ابزار چه چیزی را ثابت می‌کند و چه چیزی را ثابت نمی‌کند.

## Short answer

listing سه بار اشتباه است: مقصد jump در `0xe` برابر با `0x14` است، اما هیچ instructionای در listing از آن‌جا شروع نمی‌شود؛ instructionای که در `0x14` اجرا می‌شود یک `addl $0x1, %eax` سی‌ودودوبیتی است، درحالی‌که listing آن را یک `addq` شصت‌وچهاربیتی نشان می‌دهد که یک بایت زودتر آغاز می‌شود، چون آخرین بایت جدول، `48`، به‌اشتباه به‌عنوان REX prefix بلعیده شده است؛ و چهار بایت جدول هم به‌صورت code ظاهر شده‌اند. recursive descent از symbol شروع می‌شود، jump را دنبال می‌کند، شش instruction را decode می‌کند، در مقصد `addl` را می‌خواند و نتیجه می‌گیرد که جدول یا بایت paddingای وجود ندارد. `llvm-objdump` خودش linear sweep است، پس نقطهٔ کور sweep را به ارث می‌برد: توافق با آن، decoder را در مرزبندی instructionها می‌آزماید؛ فقط descent مشخص می‌کند کدام instructionها اجرا می‌شوند.

## Full answer

### دو روش با خطاهای متضاد

linear sweep از اولین بایت code section شروع می‌کند، یک instruction را decode می‌کند، در بایت بعد از آن ادامه می‌دهد و در انتهای section متوقف می‌شود. داده‌ای که داخل code قرار داشته باشد به‌صورت instruction decode می‌شود؛ در x86، decoder معمولاً پس از چند بایت دوباره هم‌تراز می‌شود و به همین دلیل تشخیص خطا دشوار است و می‌گویند روش بی‌سروصدا شکست می‌خورد. recursive descent از یک entry شناخته‌شده شروع می‌کند، jumpهای مستقیم و هر دو مسیر یک شرط را دنبال می‌کند، پس از call ادامه می‌دهد، در return متوقف می‌شود و مجموعه‌ای از موارد بازدیدشده را نگه می‌دارد. خطای آن برعکس است: jump غیرمستقیم در بایت‌های خودش مقصدی ندارد، پس پیمایش همان‌جا متوقف می‌شود و هر blockای که فقط از طریق آن قابل‌دسترسی است، مجهول می‌ماند؛ همین اتفاق در `jmpq *%rax` در `grade` بهینه‌نشده رخ می‌دهد.

### دامی که پنج ابزار را به تله می‌اندازد

harness مقایسه، sweep را با 8 شروع instruction در محدودهٔ trap گزارش می‌کند؛ شروع‌های اضافی در `0x10`، `0x12` و `0x13` و یک شروعِ جاافتاده در `0x14` دارد. سه graph builder، 6 شروع، 2 block و 1 edge گزارش می‌کنند و `0x10` تا `0x14` را بدون ادعا باقی می‌گذارند. یکی از frameworkها هم تابعی در بایت‌های جدول جعل می‌کند: دو instruction در blockای چهار‌بایتی، پس بایت REX در `0x13` به هیچ instructionای تعلق ندارد. یافتهٔ آخر مفید است: هیچ graph builderای `0x10` تا `0x14` را decode نمی‌کند؛ بنابراین این بایت‌ها داخل یک تابع قرار دارند و داده هستند.

### کار oracle چیست؟

decoder باید در همهٔ fixtureها با `llvm-objdump -d` دربارهٔ تک‌تک instructionها توافق داشته باشد و همین‌طور هم هست: روی 86، 56، 84 و 11 instruction، در مجموع 237 مورد. این توافق ثابت می‌کند decoder prefixها، opcodeها، ModRM، SIB، displacementها و immediateها را مطابق مستندات می‌خواند. اما دربارهٔ reachability چیزی را ثابت نمی‌کند، چون oracle اصلاً چنین چیزی را بررسی نکرده است. اندازه‌گیری نه disassembler روی 981 باینری تولیدشده با compiler نشان داد دادهٔ inline از آنچه منابع علمی فرض می‌کردند نادرتر است و تشخیص function start بخش دشوار کار است؛ این trap در خروجی compiler نادر است و jump غیرمستقیم رایج.

### حساب‌وکتاب بایت‌ها

دو روش را بایت‌به‌بایت مقایسه کنید. بایت‌هایی که فقط sweep ادعا می‌کند، padding، داده، code پشت یک jump غیرمستقیم یا code تابعی بدون entry شناخته‌شده‌اند. چون sweep کل section را decode می‌کند، باید این بایت‌ها را تعیین تکلیف کنید. بایت‌هایی که descent ادعا می‌کند، بایت‌هایی هستند که از آن entry به آن‌ها می‌رسد؛ این reachability است، نه اثبات اینکه اجرا می‌شوند.

## Follow-ups

- **Level 2:** آخرین بایت جدول را از `48` به `e8` تغییر بده و دوباره build بگیر. sweep چه چیزی چاپ می‌کند؟ Expected: یک `callq` که `addl` و `retq` را می‌بلعد و مقصدی بیرون از section دارد؛ به نظر می‌رسد تابع return ندارد.
- **Level 3:** چرا descent در `jmpq *%rax` در `grade` بهینه‌نشده متوقف می‌شود و چه چیزی مشکل را حل می‌کند؟ Expected: در بایت‌ها مقصدی وجود ندارد؛ resolver پنج relocation جدول را می‌خواند و چهار مقصد متمایز را اضافه می‌کند.
- **Level 3:** «بی‌سروصدا شکست خوردن» از نظر عملیاتی یعنی چه؟ Expected: decoder پس از چند بایت دوباره هم‌تراز می‌شود و چیزی تشخیص نمی‌دهد، مگر اینکه به opcode نامعتبر برسد؛ بنابراین listing اشتباه، کامل به نظر می‌رسد.
- **Level 4:** بایت‌هایی را که descent ادعایی درباره‌شان ندارد چطور دسته‌بندی می‌کنی؟ Expected: padding، داده، code پشت یک jump غیرمستقیم یا بخشی از تابعی بدون entry شناخته‌شده؛ هر بایت را در یکی از این دسته‌ها یا در محدودهٔ بایت‌های قابل‌دسترسی از descent قرار بده.

## Wrong answers

- "ابزار مرجع درست است، چون مرجع است." این ابزار sweep انجام می‌دهد؛ مرجع decode است، نه مرجع reachability.
- "فقط از descent استفاده کن." این روش در jumpهای غیرمستقیم متوقف می‌شود و تا زمان بازیابی جدول، code قابل‌دسترسی را مجهول باقی می‌گذارد.
- "همهٔ بایت‌ها decode شدند، پس listing کامل است." listing نشان می‌دهد کدام بایت‌ها کدام instructionها را می‌سازند، نه اینکه کدام instructionها اجرا می‌شوند.

## Taught in

[درس disassembly](/learn/tools-and-protocols/disassembly-and-control-flow) هر دو روش و fixture دام را می‌سازد؛ [درس landscape](/learn/tools-and-protocols/the-reverse-engineering-landscape) هم پنج ابزار را روی آن اجرا می‌کند و تک‌تک بایت‌ها را تعیین تکلیف می‌کند.
