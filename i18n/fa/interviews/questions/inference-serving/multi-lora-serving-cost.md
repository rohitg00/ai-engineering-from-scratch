---
id: multi-lora-serving-cost
title: What many LoRA adapters cost one server
card: inference-serving
kind: design
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [system-design, screen]
tags: [lora, adapters, max-loras, prefix-cache, cuda-graphs]
minutes: 8
lessons: [phases/17-infrastructure-and-production/09-production-quantization]
manuals: [vllm-101#s-serve-many-fine-tunes-with-multi-lora, sglang-101#s-prefix-friendly-prompts]
practice: []
cheatsheet: []
related: []
updated: 2026-11-03
---

بیست مدل fine-tuneشده بر پایهٔ یک مدل پایه دارید که هرکدام یک LoRA adapter هستند، و می‌خواهید آن‌ها را از یک سرور vLLM ارائه کنید. چه چیزی را تنظیم می‌کنید، هزینه به چه چیزی بستگی دارد و با فعال‌شدن LoRA چه چیز دیگری در سرور تغییر می‌کند؟

## Short answer

LoRA را هنگام راه‌اندازی با `--enable-lora` فعال کنید، adapterها را با `--lora-modules` نام‌گذاری کنید و بگذارید هر درخواست در فیلد `model` خودش یکی را انتخاب کند. سه محدودیت هزینه را تعیین می‌کنند: `--max-loras` که مقدار پیش‌فرضش 1 است و سقف تعداد adapterهای قابل‌اجرا در یک batch را مشخص می‌کند؛ `--max-lora-rank` که مقدار پیش‌فرضش 16 است و برای بزرگ‌ترین rank حافظه رزرو می‌کند؛ و `--max-cpu-loras` برای adapterهایی که در حافظهٔ CPU آمادهٔ بارگذاری نگه داشته می‌شوند. LoRA روی prefix cache هم اثر می‌گذارد، چون adapter بخشی از کلید هر block است؛ بنابراین دو adapter هیچ block کش‌شده‌ای را به اشتراک نمی‌گذارند. همچنین برای هر adapter، CUDA graphهای جداگانه اضافه می‌شود و در نتیجه راه‌اندازی طولانی‌تر و مصرف حافظه بیشتر می‌شود.

## Full answer

### راه‌اندازی

```bash
vllm serve Qwen/Qwen3-8B \
  --enable-lora \
  --lora-modules support=/adapters/support legal=/adapters/legal \
  --max-loras 4 --max-lora-rank 64
```

هر مسیر، پوشه‌ای با قالب PEFT است که بیشتر کتابخانه‌های آموزش می‌نویسند: `adapter_config.json` و وزن‌ها در `adapter_model.safetensors`، یا `adapter_model.bin`. درخواست، adapter را با نامش در فیلد `model` انتخاب می‌کند و `/v1/models` مدل پایه و هر adapter را فهرست می‌کند. درخواست‌های مربوط به adapterهای متفاوت می‌توانند در یک batch اجرا شوند. این راهنما پیکربندی را با Qwen3-0.6B و دو adapter عمومی با rankهای 8 و 64 اجرا کرد و درخواست chat به هر adapter پاسخ HTTP 200 گرفت.

### سه محدودیت را تنظیم کنید

| فلگ | پیش‌فرض | محدودیتی که اعمال می‌کند |
|---|---|---|
| `--max-loras` | 1 | تعداد adapterهایی که می‌توانند در یک batch روی GPU اجرا شوند |
| `--max-lora-rank` | 16 | بالاترین rank مربوط به adapter که سرور می‌پذیرد |
| `--max-cpu-loras` | تنظیم نشده | adapterهایی که در حافظهٔ CPU و آمادهٔ بارگذاری نگه داشته می‌شوند |

پیش‌فرضِ یک adapter در هر batch برای سروری با adapterهای زیاد کم است. درخواست‌های مربوط به adapter دوم تا پایان batch مربوط به adapter اول منتظر می‌مانند. مقدار `--max-loras` را برابر با تعداد adapterهایی بگذارید که هم‌زمان مشغول‌اند. مقدار `--max-lora-rank` را برابر با بالاترین rank بین adapterهایتان بگذارید و بیشترش نکنید: سرور برای بالاترین rank قابل‌قبول حافظه رزرو می‌کند و مستندات استفاده از مقدار پیش‌فرض بزرگی مثل 256 را توصیه نمی‌کند. adapterهای حافظهٔ CPU وقتی درخواست نامشان را می‌آورد سریع بارگذاری می‌شوند؛ پس `--max-cpu-loras` را متناسب با تعداد adapterهایی تنظیم کنید که می‌خواهید آماده باشند.

### بارگذاری adapterها هنگام اجرای سرور

با `VLLM_ALLOW_RUNTIME_LORA_UPDATING=True` می‌توانید در `/v1/load_lora_adapter` نام و مسیر را بفرستید و با `/v1/unload_lora_adapter` آن را حذف کنید. این قابلیت را فقط وقتی فعال کنید که به همهٔ فراخواننده‌های سرور اعتماد دارید، چون این route فایل‌ها را از مسیری بارگذاری می‌کند که فراخواننده تعیین می‌کند.

### چه چیزهای دیگری تغییر می‌کنند

- **Prefix cache.** در vLLM، adapter بخشی از کلید هر block است و در SGLang بخشی از کلید درخت. حتی اگر پرامپت یکسان باشد، دو adapter هیچ block کش‌شده‌ای را به اشتراک نمی‌گذارند. یک system prompt مشترک برای هر adapter یک‌بار کش می‌شود، نه فقط یک‌بار.
- **CUDA graphs.** در vLLM برای batchهای دارای adapter، graphهای جداگانه ثبت می‌شود. adapterهای بیشتر و اندازه‌های گوناگون graph، زمان راه‌اندازی و مصرف حافظه را افزایش می‌دهند.
- **نام‌ها.** از نسخهٔ 0.31 به بعد، نام یک adapter نمی‌تواند با نام مدلی که ارائه می‌شود یکی باشد.

این راهنما هزینهٔ تعداد adapterها یا rank را روی سخت‌افزارش اندازه‌گیری نکرده است.

### قالب مدل پایه را با درنظرگرفتن LoRA انتخاب کنید

راهنمای انتخاب در درس می‌گوید یک مدل پایهٔ 4-bit GPTQ از adapterهای LoRA در vLLM و kernelهای سریع Marlin پشتیبانی می‌کند، اما قالب‌های 4-bit مبتنی بر microscaling در آغاز 2026 از LoRA پشتیبانی نمی‌کردند. اگر مدل پایه‌ای با چندین نسخهٔ fine-tuneشده می‌خواهید، GPTQ مسیر 4-bit مناسب است؛ وقتی LoRA ندارید AWQ را انتخاب کنید و اگر کیفیت نباید تغییر کند، FP8 را به‌کار ببرید.

## Follow-ups

- **Level 2:** دو tenant یک system prompt طولانی و یکسان را از طریق دو adapter متفاوت می‌فرستند. آیا درخواست دوم به کش برخورد می‌کند؟ Expected: نه؛ در vLLM، adapter بخشی از کلید block است و در SGLang بخشی از کلید درخت؛ بنابراین دو adapter حتی با توکن‌های یکسان هم هیچ blockی را به اشتراک نمی‌گذارند.
- **Level 3:** درخواست‌های مربوط به adapter دوم منتظر می‌مانند، با اینکه GPU بیکار است. چرا؟ Expected: سقف adapterها به‌طور پیش‌فرض 1 است؛ پس در هر batch فقط یک adapter اجرا می‌شود و درخواست‌های adapter دیگر تا پایان آن batch منتظر می‌مانند. مقدارش را برابر با تعداد adapterهایی کنید که هم‌زمان مشغول‌اند.
- **Level 3:** چرا برای اطمینان، محدودیت rank را روی 256 نگذاریم؟ Expected: سرور برای بالاترین rank قابل‌قبول حافظه رزرو می‌کند؛ بنابراین محدودیت بالا، حافظه را از مخزن KV می‌گیرد و صرف adapterهایی می‌کند که ندارید. آن را برابر با بالاترین rank خودتان بگذارید.
- **Level 4:** برای مدل پایه وزن‌های 4-bit هم می‌خواهید. کدام قالب را انتخاب می‌کنید و چه چیزی را از گزینه‌ها کنار می‌گذارد؟ Expected: مدل پایهٔ GPTQ با دقت 4-bit، چون در vLLM با kernelهای Marlin از adapterهای LoRA پشتیبانی می‌کند؛ قالب‌های 4-bit مبتنی بر microscaling در آغاز 2026 از LoRA پشتیبانی نمی‌کردند، پس تا زمان پشتیبانی، گزینه نیستند.

## Wrong answers

- "برای هر adapter یک سرور جدا ساده‌تر است." هر سرور نسخهٔ جداگانه‌ای از مدل پایه و مخزن خودش را نگه می‌دارد؛ اما یک مدل پایه با adapterهای انتخاب‌شده برای هر درخواست، هر دو را به اشتراک می‌گذارد و درخواست‌های adapterهای متفاوت می‌توانند در یک batch اجرا شوند.
- "محدودیت‌های پیش‌فرض مناسب‌اند." یک adapter در هر batch باعث می‌شود درخواست‌های adapter دوم منتظر بمانند و محدودیت rank برابر 16، adapter با rank 64 را رد می‌کند؛ هر دو را براساس adapterهایی که ارائه می‌کنید تنظیم کنید.
- "بارگذاری adapter هنگام اجرا را فعال کنید تا اپراتورها بتوانند بدون راه‌اندازی مجدد adapter اضافه کنند." route بارگذاری، فایل‌ها را از مسیری می‌خواند که فراخواننده تعیین می‌کند؛ پس فقط وقتی فعالش کنید که به همهٔ فراخواننده‌های سرور اعتماد دارید.
- "LoRA برای prefix cache هزینه‌ای ندارد، چون مدل پایه یکی است." adapter کلیدها و مقادیر را تغییر می‌دهد؛ پس بخشی از کلید block است و دو adapter هیچ block کش‌شده‌ای را به اشتراک نمی‌گذارند.

## Taught in

[ارائهٔ چندین مدل fine-tuneشده با multi-LoRA](/manual-vllm-101/serve-many-fine-tunes-with-multi-lora) فلگ‌ها و محدودیت‌ها را توضیح می‌دهد، [پرامپت‌های سازگار با پیشوند](/manual-sglang-101/prefix-friendly-prompts) به کلید درخت اشاره می‌کند و [درس کوانتیزاسیون در محیط production](/learn/infrastructure-and-production/production-quantization) مدل پایهٔ 4-bit را با adapterها مرتبط می‌کند.
