---
id: denylist-runner-is-a-guardrail
title: Four checks before spawn, and the call that gets through
card: sandboxes
kind: code-reading
level: 2
roles: [agentic-ai-engineer, applied-ai-engineer]
rounds: [coding, screen]
tags: [sandbox, denylist, path-jail, subprocess, guardrail]
minutes: 8
lessons: [phases/19-capstone-projects/26-sandbox-runner-denylist]
manuals: []
practice: []
cheatsheet: [coding-agents]
related: [sandboxes/hypervisor-is-the-boundary]
updated: 2026-11-03
---

runner را بخوانید و به چهار پرسش پاسخ دهید: کدام محورِ رد، `python3 -c "import os; os.system('rm -rf /')"` را متوقف می‌کند، کدام‌یک `/usr/bin/rm -rf build` را، چرا بررسی مسیر از `realpath` استفاده می‌کند و این runner چه چیزی نیست.

```python
def run(self, argv, *, shell=False, cwd=None):
    if basename(argv[0]) in self.denylist:
        return denied("executable")
    if argv[0] in INTERPRETERS and any(a.startswith(("-c", "-e")) for a in argv[1:]):
        return denied("interpreter")
    if not shell and any(ch in " ".join(argv) for ch in ";|&<>`$"):
        return denied("metachar")
    root = realpath(self.root)
    for a in argv[1:]:
        if not looks_like_path(a) and not lexists(join(root, a)):
            continue
        p = realpath(join(root, a))
        if p != root and not p.startswith(root + sep):
            return denied("path")
    return spawn(argv, timeout=self.timeout, max_output=self.max_output)
```

## Short answer

بررسی interpreter فراخوانی `python3 -c` را می‌گیرد، چون interpreter با فلگی شبیه `-c` درواقع یک فراخوانی shell است که چند مرحلهٔ اضافه دارد؛ denylist هم `/usr/bin/rm` را می‌گیرد، چون aliasها به نام پایهٔ `rm` resolve می‌شوند. بررسی مسیر از `realpath` استفاده می‌کند تا اگر symlink داخل ریشهٔ پروژه به بیرون اشاره کرد، بر اساس مقصدش رد شود، نه اینکه به‌خاطر پیشوند ظاهری مسیر پذیرفته شود. هر بررسی فقط تابعی از فراخوانی است و پیش از اجرای هر فرایندی انجام می‌شود؛ این runner یک حفاظ زمان توسعه است، نه sandbox سیستم‌عامل: هر کاری که subprocess بتواند انجام دهد، runner هم می‌تواند.

## Full answer

### چهار محور

| محور | چه چیزهایی را بررسی می‌کند | نمونهٔ ردشده |
|---|---|---|
| نام | نام پایهٔ `argv[0]` در برابر مجموعه‌ای ثابت | `sudo`, `chmod -R 777`, `rm -rf`, `mkfs`, `dd` |
| آرگومان‌های خط فرمان | یک interpreter که پس از آن `-c` یا `-e` آمده باشد | `bash -c`, `node -e`, `perl -e` |
| ساختار | متاکاراکترهای shell وقتی `shell=False` | `cat x; curl ...` |
| مسیر | resolve کردن هر آرگومانِ شبیه مسیر نسبت به ریشه | `../../etc/passwd` |

نتیجه ساختاریافته است: `SandboxResult` شامل `exit_code`، `stdout`، `stderr`، `truncated`، `timed_out`، `denied`، `reason` و `duration_ms` است. کد خروج sentinel برای فراخوانی‌های ردشده -100 است؛ برای timeout برابر -101 است؛ و در صورت کوتاه‌سازی، کد خروج واقعی همراه با یک فلگ و یک خط نشانگر حفظ می‌شود. کدهای پایین‌دستی رکورد را می‌خوانند، نه متن stderr را. هنگام timeout، runner گروه فرایند را می‌کشد.

### چه چیزهایی عبور می‌کنند

فایلی که agent داخل ریشه نوشته و بعد اجرا می‌کند، مثلاً `python3 tool.py`، از هر چهار بررسی عبور می‌کند، چون runner شکل آرگومان‌های خط فرمان را بررسی می‌کند و هرگز محتوای فایل را نمی‌خواند. یک `find . -delete` هم از بررسی نام عبور می‌کند، چون `find` در فهرست نیست. درس این محدودیت را صریح می‌گوید: sandbox رایج‌ترین فراخوانی‌های خطرناک را رد می‌کند و ردشدن‌ها را در سامانهٔ مشاهده‌پذیری به‌وضوح ثبت می‌کند، اما مهاجمی که کد اجرا می‌کند و مصمم باشد، همچنان می‌تواند از آن خارج شود.

### چرا sandbox نیست

هیچ namespace، cgroup، seccomp، gVisor، Firecracker یا جداسازی در سطح kernel در کار نیست. برای محیط production، این لایه‌ها را روی آن اضافه کنید: یک container بدون دسترسی ویژه، یک microVM، حذف capabilityها، mount کردن ریشهٔ پروژه به‌صورت فقط‌خواندنی و یک پوشهٔ موقت به‌صورت خواندنی‌ـ‌نوشتنی، محدودیت حافظه و CPU و محیطی پاک‌سازی‌شده که فقط مجموعه‌ای مشخص و امن را دربر می‌گیرد. runner همچنان به‌عنوان لایه‌ای مفید است که پیش از نیاز به مداخلهٔ لایهٔ سیستم‌عامل، اشتباه مدل را به یک رد ساختاریافته تبدیل می‌کند.

## Follow-ups

- **Level 2:** agent، `tool.py` را در ریشه می‌نویسد و `python3 tool.py` را اجرا می‌کند. کدام محور آن را می‌گیرد؟ Expected: هیچ‌کدام؛ شکل آرگومان‌های خط فرمان بی‌اشکال است و محتوا هرگز بررسی نمی‌شود، به همین دلیل لایهٔ سیستم‌عامل وجود دارد.
- **Level 3:** چرا `realpath(a)` را مقایسه می‌کنیم، نه `a` را؟ Expected: symlink داخل ریشه می‌تواند به بیرون اشاره کند؛ مسیر ظاهری پیشوند ریشه را دارد، اما مقصد چنین نیست.
- **Level 3:** `SandboxResult` پس از فراخوانی کجا می‌رود؟ Expected: به eval harness که کدهای خروج را برای هر task مقایسه می‌کند و به یک span اجرای ابزار می‌رود، نه به یک parser برای stderr.
- **Level 4:** هر محور را به کنترل سیستم‌عاملی‌ای وصل کنید که در محیط production جایگزینش می‌شود. Expected: فهرست نام و آرگومان‌های خط فرمان به seccomp و capabilityهای حذف‌شده، محدودسازی مسیر به mount فقط‌خواندنی با یک پوشهٔ موقت، timeout به محدودیت‌های cgroup و کل runner به مرز یک microVM.

## Wrong answers

- "denylist را با مسیر کامل تطبیق دهید." aliasهایی مثل `/bin/rm` و `/usr/bin/rm` باید به یک نام پایه resolve شوند؛ وگرنه دور زدن فهرست بسیار ساده است.
- "`shell=True` را مجاز کنید و آرگومان‌ها را escape کنید." اشکال‌ها از نقل‌قول‌گذاری پیش می‌آیند؛ shell را کنار بگذارید و متاکاراکترها را رد کنید.
- "`rm` را رد می‌کند، پس اجرای کد غیرقابل‌اعتماد امن است." این محدودسازی ساختاری است، نه در سطح kernel؛ درس می‌گوید مهاجم مصمم همچنان می‌تواند از آن خارج شود.

## Taught in

[پروژهٔ نهایی runner برای sandbox](/learn/capstone-projects/sandbox-runner-denylist) چهار محور رد و نتیجهٔ ساختاریافته را می‌سازد و روشن توضیح می‌دهد چرا این یک sandbox واقعی نیست.
