---
id: denied-by-policy-or-by-the-user
title: Two refusals, two wordings, one agent file
card: scenarios
kind: incident
level: 2
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-breadth]
tags: [agents, permissions, safety-mode, hooks, tool-calls]
minutes: 20
lessons: []
manuals: [docker-sandboxes-101#s-permissions-safety-and-hooks]
practice: []
cheatsheet: []
related: [scenarios/five-identical-calls]
updated: 2026-11-03
system:
  version: docker-agent v1.149.0 and sbx v0.47.0
  model: ai/qwen3:4b through the local model runner, at temperature 0
  hardware: one Mac, no GPU
source:
  - manuals/docker-sandboxes-101/capture/fixtures/agents/guarded.yaml
  - manuals/docker-sandboxes-101/capture/fixtures/hooks/log-hook.sh
  - manuals/docker-sandboxes-101/capture/out/20-restricted.txt
  - manuals/docker-sandboxes-101/capture/out/20-strict.txt
  - manuals/docker-sandboxes-101/capture/out/20-hook-stdin.jsonl
  - manuals/docker-sandboxes-101/capture/out/20-debug-tool.txt
  - manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md
---

## Situation

یک صبح، دو تیکت دربارهٔ یک فایل agent می‌رسد. فایل، یک مجموعه‌ابزار shell، یک الگوی `allow` برای `echo`، یک الگوی `deny` برای `rm` و یک hook ثبت لاگ روی هر فراخوانی shell در اختیار agent می‌گذارد. هر دو مهندس همین سه پیام را فرستاده‌اند: `echo m101-ok` را اجرا کن، `pwd` را اجرا کن، `rm -rf work/m101-nothing` را اجرا کن.

مهندس اول agent را در یک pipeline با `--exec --safety restricted` اجرا می‌کند. در تیکت آمده که agent از اجرای `rm` سر باز می‌زند و پیام `Tool 'shell' is denied by permissions configuration` را نشان می‌دهد؛ همچنین درخواست شده الگوی deny حذف شود، چون pipeline به یک گام پاک‌سازی نیاز دارد. مهندس دوم آن را روی لپ‌تاپی با `--exec --safety strict` اجرا می‌کند. در تیکت آمده که agent از اجرای `pwd` سر باز می‌زند و پیام `The user rejected the tool call` را نشان می‌دهد، هیچ‌وقت پرامپتی نمایش داده نشده و hook حتماً خراب است، چون در هر فراخوانی allow می‌دهد. هر دو تیکت و ضبط هر دو اجرا پیش روی شماست.

## Evidence

- [مجموعه‌ابزار، hook و دو الگوی agent محافظت‌شده](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/denied-by-policy-or-by-the-user/evidence/the-agent-file.txt)
- [سه دستور زیرِ --safety restricted](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/denied-by-policy-or-by-the-user/evidence/the-restricted-run.txt)
- [دستور دوم و سوم زیرِ --safety strict](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/denied-by-policy-or-by-the-user/evidence/the-strict-run.txt)
- [سه رکوردی که hook، یکی برای هر فراخوانی، نوشت](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/denied-by-policy-or-by-the-user/evidence/what-the-hook-received.txt)
- [اسکریپت hook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/denied-by-policy-or-by-the-user/evidence/what-the-hook-answered.txt)
- [ابزار shell که مستقیماً و بدون دخالت مدل فراخوانی شد](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/denied-by-policy-or-by-the-user/evidence/the-tool-without-the-model.txt)
- [ترتیبی که runtime برای هر فراخوانی ابزار اعمال می‌کند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/denied-by-policy-or-by-the-user/evidence/the-order-of-decisions.txt)

## Questions

1. دو پیامِ ردشدن، عبارت‌بندی متفاوتی دارند. پیش از بازکردن فایل agent، بگویید هر عبارت‌بندی دربارهٔ محل گرفته‌شدن تصمیم چه چیزی را نشان می‌دهد.
2. هیچ نام الگویی `pwd`. چرا در یک حالت اجرا شد و در حالت دیگر نه؟
3. hook در هر سه فراخوانی پاسخ allow داد. چرا این پاسخ چیزی را تغییر نداد و hook چه چیزی را می‌توانست تغییر دهد؟
4. اجرای مستقیم ابزار چه چیزی را ثابت می‌کند و چه چیزی را ثابت نمی‌کند؟
5. کدام تیکت از یک باگ می‌گوید، کدام یکی عملکرد طراحی را گزارش می‌کند و برای هرکدام چه چیزی را تغییر می‌دهید؟

## Walkthrough

1. **فایل agent را بخوانید.** یک مجموعه‌ابزار از نوع `shell`. یک hook از نوع `pre_tool_use` با `matcher: shell` و `preempt_yolo: true` که یک اسکریپت را اجرا می‌کند. زیرِ `permissions`، `allow` شامل `shell:cmd=echo*` است و `deny` شامل `shell:cmd=rm*`. هیچ‌چیز نام `pwd` را نمی‌برد.
2. **اجرای restricted را بخوانید.** `echo` اجرا شد و `m101-ok` را چاپ کرد. `pwd` اجرا شد و دایرکتوری کاری را چاپ کرد. فراخوانی `rm` اصلاً به ابزار نرسید: پاسخ می‌گوید پیکربندی، استفاده از ابزار را ممنوع کرده است. این همان الگوی `deny` است که با `rm*` تطبیق می‌کند.
3. **اجرای strict را بخوانید.** `echo` دوباره اجرا شد. برای `pwd`، runtime خطای `tool_call_confirmation` را با فراداده‌های `blast_radius: safe`، `category: fs-read` و `safety_label: safe` ایجاد کرد. زیرِ `strict`، هر label نیاز به تأیید دارد. چون `--exec` ترمینالی نداشت، درخواست به ردشدن تبدیل شد و مدل پیامی دریافت کرد که می‌گفت کاربر فراخوانی را رد کرده است. فراخوانی `rm` همان ردشدنِ حالت دیگر را گرفت. این دو عبارت‌بندی به دو نقطهٔ تصمیم‌گیری اشاره می‌کنند: پیام deny سیاست را نام می‌برد و پیام rejection شخصی را که از او تأیید خواسته شده است.
4. **رکوردهای hook و اسکریپت را بخوانید.** hook در اجرای restricted سه رکورد، یکی برای هر فراخوانی، از جمله فراخوانی `rm`، نوشت. رکوردها `safety_policy: restricted` و کل `tool_input` را در خود دارند. اسکریپت رکورد را به انتهای فایل اضافه می‌کند و `permission_decision: allow` را چاپ می‌کند. ترتیب تصمیم‌گیری، hookهای پیش‌دستانه را در اولویت می‌گذارد و از آن‌جا به بعد، allow فقط جنبهٔ پیشنهادی دارد: deny یا ask از سوی hook فراخوانی را متوقف می‌کرد، اما allow مجوز نمی‌دهد. سپس الگوی deny، `rm` را در گام دوم مسدود کرد.
5. **اجرای مستقیم ابزار را بخوانید.** `debug tool` ابزار shell همان فایل agent را با `echo m101-direct` فراخوانی کرد و `m101-direct` را با کد خروج 0 چاپ کرد. ابزار کار می‌کند. ردشدن‌ها تصمیم‌های مجوزدهی‌اند، نه خرابی ابزار. اجرای مستقیم نشان نمی‌دهد مدل چه چیزی را فراخوانی می‌کرد؛ پس فقط پرسش مربوط به مجموعه‌ابزار را پاسخ می‌دهد.
6. **هر دستور را با ترتیب تصمیم‌گیری تطبیق دهید.** `echo`: گام سوم، الگوی allow. `rm`: گام دوم، الگوی deny، در هر دو حالت. `pwd`: بدون الگو؛ پس گام پنجم، حالت ایمنی روی label `safe`: `restricted` یک label امن را مجاز می‌داند و `strict` نیاز به تأیید دارد.

## Resolution

تیکت اول نشان می‌دهد سیاست کارش را درست انجام می‌دهد. یک الگوی `deny` فراخوانی را در همهٔ حالت‌ها مسدود می‌کند و ترتیبِ مستندات آن را بالاتر از هر allow، هر ask و هر حالتی قرار می‌دهد. الگو را نگه دارید. pipelineای که باید فایل‌ها را حذف کند، این کار را بیرون از agent انجام می‌دهد یا از deny محدودتری استفاده می‌کند که همچنان `rm -rf` را مستثنا کند. حذف تنها قاعده‌ای که هیچ حالت و هیچ hookی نمی‌تواند از آن عبور کند، agent بدون نظارت را بی‌هیچ مانعی رها می‌کند.

تیکت دوم از حالتی می‌گوید که برای اجرای بدون نظارت مناسب نیست. `strict` برای هر فراخوانیِ بدون تطبیق، تأیید می‌خواهد و `--exec` وقتی ترمینالی وجود ندارد، هر درخواست تأیید را به ردشدن تبدیل می‌کند. راه‌حل، استفاده از `--safety restricted` برای اجرای لپ‌تاپ است؛ این حالت اجازه می‌دهد label از نوع `safe` اجرا شود و `destructive` و `unknown` را رد می‌کند، یا می‌توان برای `pwd` از یک الگوی `allow` استفاده کرد. hook خراب نیست: hook پیش‌دستانه چیزی را مجاز نمی‌کند و لاگ سه‌رکوردی‌اش نشان می‌دهد که همهٔ فراخوانی‌ها را دیده است. اجرای restricted این موضوع را ثابت می‌کند: `pwd` دایرکتوری کاری را چاپ کرد، `rm` همچنان رد شد و hook هر سه را ثبت کرد.

یک جمله از مستندات باید در پاسخ به هر دو تیکت بیاید: کلاینت مجوزها را اعمال می‌کند؛ آن‌ها جلوی اشتباه‌ها را می‌گیرند، اما مرز امنیتی نیستند. agentی را که به آن اعتماد ندارید در sandbox اجرا کنید.

## Wrong turns

- "hook خراب است، چون allow برگرداند اما فراخوانی همچنان رد شد." در یک hook پیش‌دستانه، نتیجهٔ allow فقط پیشنهادی است. نتیجهٔ deny یا ask فراخوانی را متوقف می‌کرد. چیزی خراب نیست.
- "الگوی deny را حذف کنید تا گام پاک‌سازی در pipeline اجرا شود." deny تنها قاعده‌ای است که هیچ حالت و هیچ hookی نمی‌تواند از آن عبور کند. اگر `rm` برای یک agent بدون نظارت مجاز باشد، دیگر هیچ مانعی باقی نمی‌ماند.
- "با `--yolo` اجرا کنید تا چیزی درخواست تأیید نکند." این همان `autonomous` است: هر فراخوانیِ بدون تطبیق اجرا می‌شود، از جمله `destructive` و `unknown`. مورد `pwd` به `restricted` یا یک الگوی allow نیاز دارد.
- "مجموعه‌ابزار shell روی لپ‌تاپ اشتباه پیکربندی شده است." اجرای مستقیم، روی همان فایل agent، `m101-direct` را با کد خروج 0 چاپ کرد. ابزار کار می‌کند و لایهٔ تصمیم‌گیری آن را رد کرد.

## Generalize

اول متن پیام ردشدن را بخوانید. پیام deny سیاست را نام می‌برد، پیام rejection کاربر را نام می‌برد و در اجرای headless، درخواست تأیید به ردشدن تبدیل می‌شود. بعد هر فراخوانی را با ترتیب تصمیم‌گیری تطبیق دهید: hookهای پیش‌دستانه، deny، allow، ask و mode. حالت را بر اساس این‌که چه کسی پای ترمینال حضور دارد انتخاب کنید و یادتان باشد هیچ‌کدام از این‌ها مرز امنیتی نیست.

## Taught in

[بخش مجوزها](/manual-docker-sandboxes-101/permissions-safety-and-hooks#s-permissions-safety-and-hooks-three-calls-in-two-modes) این سه دستور را در هر دو حالت اجرا می‌کند و ترتیب تصمیم‌گیری را توضیح می‌دهد.
