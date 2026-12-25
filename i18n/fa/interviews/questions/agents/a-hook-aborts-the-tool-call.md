---
id: a-hook-aborts-the-tool-call
title: Read the harness, a hook aborts a tool call mid-plan
card: agents
kind: code-reading
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [coding, debugging]
tags: [harness, hooks, state-machine, event-stream, pull-point]
minutes: 12
lessons: [phases/19-capstone-projects/20-agent-harness-loop-contract]
manuals: []
practice: []
cheatsheet: [agent-harness, agent-state-graphs]
related: [agents/budget-exhausted-looks-like-an-answer]
updated: 2026-11-03
---

این بخش از حلقه harness را بخوانید. یک subscriber روی `before_tool_call`، در گام دوم از یک برنامه سه‌مرحله‌ای، `HookAbort` را ایجاد می‌کند؛ زیرا نام ابزار در فهرست deny قرار دارد. ردیابی کنید که حلقه در ادامه چه می‌کند: چه رویدادهایی منتشر می‌کند، کدام hookها اجرا می‌شوند، وارد چه وضعیتی می‌شود و فراخواننده چه چیزی دریافت می‌کند.

```python
step = self._plan[self._cursor]
self.hooks.fire("before_step", {"step": step})
self._emit("step.start", {"step_id": step.id, "desc": step.description})
if step.requires_tool:
    try:
        self.hooks.fire("before_tool_call", {"step": step})
    except HookAbort as exc:
        step.error = f"hook_abort:{exc}"
        self._emit("tool.error", {"step": step.id, "error": step.error})
        self.hooks.fire("on_error", {"step": step, "error": step.error})
        self._transition(State.REFLECTING)
        return self._step()
    self.budget.tool_calls += 1
    self._emit("tool.call", {"step": step.id, "tool": step.tool_name, "args": step.tool_args})
    self._transition(State.AWAITING_TOOL)
    self._emit("step.end", {"step_id": step.id, "outcome": "awaiting_tool"})
    self.hooks.fire("after_step", {"step": step, "outcome": "awaiting_tool"})
    return PullRequest(reason="tool_call", state=self.state, payload={...})
```

## Short answer

لغو اجرا درون حلقه مدیریت می‌شود، نه اینکه به فراخواننده پرتاب شود. حلقه خطا را در گام ثبت می‌کند، `tool.error` را منتشر می‌کند، `on_error` را اجرا می‌کند، به وضعیت reflecting می‌رود و دوباره خودش را فراخوانی می‌کند. وضعیت reflecting، مکان‌نما را جلو می‌برد و یک نوبت را می‌شمارد؛ بنابراین گام مسدودشده رد می‌شود، نه اینکه دوباره اجرا شود، و حلقه به گام سوم ادامه می‌دهد. فراخواننده هرگز لغو اجرا را به‌شکل یک استثنا نمی‌بیند؛ بلکه درخواست pull بعدی برای فراخوانی ابزار گام سوم، یا رویداد تکمیل را دریافت می‌کند. همچنین اگر محدودیت بودجه زودتر تمام شده باشد، یک توقف با دلیل budget-exceeded دریافت می‌کند و می‌تواند گام مسدودشده را در جریان رویدادها بخواند.

## Full answer

### گام‌به‌گام

1. `before_step` اجرا می‌شود و `step.start` برای گام دوم منتشر می‌شود.
2. `before_tool_call` اجرا می‌شود. subscriber، `HookAbort` را ایجاد می‌کند.
3. حلقه، `hook_abort:<reason>` را در `step.error` می‌نویسد.
4. رویداد `tool.error` را به‌همراه شناسه گام و متن خطا منتشر می‌کند.
5. `on_error` را با گام و خطا اجرا می‌کند.
6. به `REFLECTING` منتقل می‌شود. جدول انتقال، گذار از executing به reflecting را مجاز می‌داند.
7. بار دیگر `_step()` را فراخوانی می‌کند. در شاخه reflecting، مکان‌نما به گام سوم منتقل می‌شود و شمارنده نوبت یک واحد افزایش می‌یابد.
8. گام سوم به یک ابزار نیاز دارد؛ بنابراین حلقه hookهای آن را اجرا می‌کند، یک فراخوانی ابزار را می‌شمارد، `tool.call` را منتشر می‌کند، به `AWAITING_TOOL` منتقل می‌شود، `step.end` را منتشر می‌کند، `after_step` را اجرا می‌کند و یک درخواست pull با دلیل `tool_call` برمی‌گرداند.

### چه اتفاقی نیفتاد

- برای گام دوم هیچ رویداد `tool.call`ای رخ نداد و شمارنده فراخوانی ابزار نیز افزایش نیافت؛ زیرا لغو اجرا پیش از هر دوی این موارد اتفاق افتاد.
- برای گام دوم نه رویداد `step.end` منتشر شد و نه hook مربوط به `after_step` اجرا شد. مسیر لغو، گام را بدون رویداد پایانی باقی می‌گذارد. این یک خلأ است که خواننده باید آن را تشخیص دهد: subscriberای که `step.start` را با `step.end` جفت می‌کند، با یک گام باز روبه‌رو می‌شود.
- هیچ تلاش مجددی انجام نمی‌شود. قرارداد، گام را رد می‌کند و وارد وضعیت reflecting می‌شود. سیاست تلاش مجدد در planner قرار می‌گیرد؛ planner می‌تواند از وضعیت reflecting یک برنامه جدید برگرداند.

### چرا این ساختار؟

Hookها دستوری‌اند و می‌توانند وضعیت را تغییر دهند، اجرا را لغو کنند یا گامی را رد کنند. رویدادها مشاهده‌ای هستند و فقط اتفاقات را ثبت می‌کنند. لغو اجرا تصمیم یک hook است و ثبت آن به‌صورت یک رویداد انجام می‌شود؛ بنابراین یک tracer که به جریان رویدادها subscribe شده باشد، بدون بررسی حلقه نیز این رد شدن را مشاهده می‌کند. ماشین حالت قطعی است؛ بنابراین بازپخش همان گزارش رویدادها، بدون فراخوانی مدل، دوباره وارد همان وضعیت می‌شود.

### فراخواننده چگونه از رد شدن مطلع می‌شود؟

درخواست pull دریافتی مربوط به گام سوم است. برای مشاهده رد شدن، جریان رویدادها را برای `tool.error` با پیشوند `hook_abort` می‌خواند یا یک subscriber از نوع `on_error` ثبت می‌کند. یک harness عملیاتی همچنین گام ردشده را در بخش تلاش‌های ناموفق بسته تحویل قرار می‌دهد.

## Follow-ups

- **Level 3:** لغو اجرا در آخرین گام برنامه اتفاق می‌افتد. فراخواننده چه چیزی دریافت می‌کند؟ Expected: نتیجه نشست با دلیل `goal_met`؛ زیرا وضعیت reflecting مکان‌نما را از انتهای برنامه عبور می‌دهد، حتی اگر آخرین گام هرگز اجرا نشده باشد. بنابراین فراخواننده برای مشاهده گام ردشده باید رویدادها را بخواند.
- **Level 3:** چرا حلقه نوبت را در وضعیت reflecting می‌شمارد، نه در executing؟ Expected: یک نوبت برابر است با یک گام تکمیل‌شده و وضعیت reflecting جایی است که حلقه تصمیم می‌گیرد جلو برود، برنامه‌ریزی مجدد کند یا پایان یابد.
- **Level 4:** `_transition` از کدام ناوردا محافظت می‌کند و بدون آن چه چیزی خراب می‌شود؟ Expected: فقط جفت‌وضعیت‌های فهرست‌شده مجاز هستند؛ بنابراین اگر باگی باعث شود وضعیت از awaiting tool مستقیماً به executing برود، به‌جای خراب کردن بازپخش، خطا ایجاد می‌شود.
- **Level 4:** چگونه مسیر لغو اجرا را طوری تغییر می‌دهید که یک `step.end` متناظر منتشر کند؟ Expected: پیش از انتقال وضعیت، `step.end` را با نتیجه `aborted` منتشر کنید تا هر رویداد شروع، یک رویداد پایان داشته باشد و tracer بتواند آن‌ها را جفت کند.

## Wrong answers

- "HookAbort به‌صورت یک استثنا به فراخواننده منتقل می‌شود." حلقه آن را می‌گیرد، ثبت می‌کند و ادامه می‌دهد؛ بنابراین فراخواننده درخواست pull بعدی یا نتیجه را می‌بیند.
- "گام ردشده با ابزار دیگری دوباره اجرا می‌شود." قرارداد به وضعیت reflecting می‌رود و مکان‌نما را جلو می‌برد؛ برای تلاش مجدد لازم است planner برنامه جدیدی برگرداند.
- "شمارنده فراخوانی ابزار افزایش می‌یابد، زیرا تلاش برای فراخوانی ابزار انجام شده است." شمارنده فقط پس از عبور موفق از hook افزایش می‌یابد؛ بنابراین فراخوانی ردشده بودجه‌ای مصرف نمی‌کند.

## Taught in

[قرارداد حلقه harness](/learn/capstone-projects/agent-harness-loop-contract) وضعیت‌ها، موضوعات hook، جریان رویدادها و این مسیر لغو اجرا را تعریف می‌کند.
