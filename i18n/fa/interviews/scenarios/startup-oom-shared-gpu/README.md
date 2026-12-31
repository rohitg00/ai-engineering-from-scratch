---
id: startup-oom-shared-gpu
title: Startup out of memory on a shared GPU
card: scenarios
kind: incident
level: 2
roles: [inference-engineer, applied-ai-engineer, forward-deployed-ai-engineer]
rounds: [debugging, screen]
tags: [oom, startup, gpu-memory-utilization, max-model-len, shared-gpu, kv-pool]
minutes: 15
lessons: []
manuals: [vllm-101#s-fix-out-of-memory-at-startup, vllm-101#s-count-the-memory-before-you-pick-a-gpu, vllm-101#s-check-that-the-server-is-healthy, sglang-101#s-mem-fraction-static-and-startup-sizing]
practice: []
cheatsheet: [serving-engines-compared]
related: [inference-serving/kv-pool-users-fit]
updated: 2026-11-03
system:
  version: vLLM 0.31.0
  model: Qwen/Qwen3-8B
  hardware: the shared second L4 of a two-GPU node, with another team's processes on it
source:
  - manuals/vllm-101/capture/gpu/out-l4/livecheck-2026-10-22.txt
  - manuals/vllm-101/capture/gpu/incidents/l4-gpu1-vllm-maxlen-oom.txt
  - manuals/vllm-101/sections/2-2-fix-out-of-memory-at-startup.md
---

## Situation

یک مهندس on-call، `Qwen/Qwen3-8B` را با vLLM روی L4 دومِ یک node مستقر می‌کند. تیم دیگری podهایش را روی همان GPU اجرا می‌کند و بخشی از حافظه‌اش را نگه می‌دارد. سرور پیش از چاپ خط اندازهٔ KV cache متوقف می‌شود و log با یک `ValueError` تمام می‌شود که حداکثر 40,960 توکن را نشان می‌دهد.

یکی از همکاران قبلاً این خطا را دیده و دو flag تنظیم می‌کند: `--gpu-memory-utilization 0.83` تا از حافظه‌ای که تیم دیگر استفاده می‌کند بیشتر مصرف نشود، و `--max-model-len 2928` که با pool موردنظرشان برای تست، یعنی 2,928 توکن، جور است. سرور دوباره با تقریباً همان پیام از کار می‌افتد. حالا مهندس می‌خواهد memory fraction را به 0.95 افزایش دهد و یک بار دیگر امتحان کند.

## Evidence

- [شروع اول، با حداکثر طول پیش‌فرض مدل](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/startup-oom-shared-gpu/evidence/default-length-fails.txt)
- [شروع دوم، با تنظیم حداکثر طول روی اندازهٔ pool](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/startup-oom-shared-gpu/evidence/tight-length-fails.txt)
- [شروع روی همان GPU مشترک که به خط pool رسید](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/startup-oom-shared-gpu/evidence/a-start-that-works.txt)
- [سه خطای شروع و flag مربوط به هرکدام](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/startup-oom-shared-gpu/evidence/three-cases.txt)

## Questions

1. خطا 40,960 توکن را نشان می‌دهد. این عدد از کجا می‌آید و چرا وجود یک درخواست با همین طول تعیین می‌کند که سرور بالا بیاید یا نه؟
2. تلاش دوم حداکثر طول را روی اندازهٔ pool گذاشت و 16 توکن کم آورد. محاسبه‌ای را که خطا نشان می‌دهد توضیح دهید.
3. روی GPU مشترک، memory fraction چه چیزی را توصیف می‌کند و چرا افزایش آن اولین اقدام اشتباه است؟
4. کدام خط شروع به‌کار ثابت می‌کند که راه‌حل جواب داده و آن را با چه چیزی مقایسه می‌کنید؟
5. سه flag را به ترتیبی که تغییرشان می‌دهید نام ببرید و متن log مربوط به هرکدام را مشخص کنید.

## Walkthrough

اولین خطا را از انتها بخوانید. vLLM باید بتواند دست‌کم یک درخواست را با حداکثر طول دنبالهٔ مدل سرویس دهد. در این مدل، این طول 40,960 توکن است و وقتی کسی `--max-model-len` را تعیین نمی‌کند، از پیکربندی مدل گرفته می‌شود. یک درخواست با این طول به 5.62 GiB از KV cache نیاز دارد، اما بعد از بارگذاری وزن‌ها و پروفایل شروع به‌کار، فقط 1.01 GiB روی این کارت مشترک آزاد بود. خود پیام هم نتیجه را حساب می‌کند: حداکثر طول برآوردشدهٔ مدل 7,360 توکن است. سرور به این دلیل از کار نیفتاد که GPU برای مدل کوچک است؛ مشکل این بود که طول پیش‌فرض خیلی بیشتر از طول هر درخواستی است که سرویس می‌فرستد.

خطای دوم همان بررسی را با حاشیه‌ای متفاوت نشان می‌دهد. خط تنظیمات، `max_model_len` را روی 2,928، fraction را روی 0.83 و بازنویسی block را روی 183 بلوکِ 16 توکنی نشان می‌دهد که جمعاً 2,928 توکن می‌شود. بررسی، یک درخواست با حداکثر طول را با حافظهٔ KV cache باقی‌مانده از پروفایل مقایسه می‌کند؛ این حافظه فقط 2,912 توکن را جا می‌دهد. هر دو طرف 0.4 GiB چاپ می‌شوند، پس بررسی با اختلافی اندک شکست خورد. برابرکردن طول با اندازهٔ pool موردنظرتان کمکی نمی‌کند، وقتی پروفایل حافظه‌ای کمتر از آن pool باقی گذاشته است.

فهرست سوم همان چیزی را نشان می‌دهد که موفقیت روی همان کارت باید به آن شبیه باشد. یک مدل کوچک‌تر با fraction برابر 0.5 شروع شد، 1.12 GiB وزن بارگذاری کرد و دو خط مهم را چاپ کرد: `Available KV cache memory: 9.02 GiB` و `GPU KV cache size: 84,480 tokens`؛ حداکثر هم‌زمانی برای طول پیش‌فرض هم 2.06 برابر بود. این دو خط ثابت می‌کنند که سرور با موفقیت وارد pool شده است. فهرست آخر سه خطا را به سه flag مربوط می‌کند. خطای مربوط به حداکثر طول دنباله به `--max-model-len` اشاره دارد. خطایی که می‌گوید حافظهٔ آزاد کمتر از میزان استفادهٔ مطلوب است، به `--gpu-memory-utilization` یا به پردازش دیگر اشاره می‌کند. خطای تمام‌شدن حافظهٔ CUDA هنگام profile یا ثبت گراف، به محدودیت‌های batch یا اندازهٔ ثبت گراف اشاره دارد.

## Resolution

راه‌حل یک flag بود که از متن خطا مشخص شد. `--max-model-len 2048` را تنظیم کردیم؛ این مقدار درخواست‌های 640-token ما را پوشش می‌دهد و سرور شروع به کار کرد. بعداً آن را به 2,304 tokens افزایش دادیم تا آزمون‌هایی با پیشوندهای 2,048-token جا شوند. در یک GPU اشتراکی، fraction و حداکثر طول با هم اثر می‌گذارند؛ اول باید حداکثر طول را کم کرد، تا بلندترین درخواستی که سرویس واقعاً می‌فرستد.

بالا بردن fraction به 0.95 از دو جهت اشتباه بود. fraction سقف یک نمونهٔ vLLM از کل حافظهٔ GPU است، نه سهمی از حافظهٔ آزادی که هنگام شروع سرور موجود است؛ بنابراین fraction بالاتر روی یک کارت اشتراکی، حافظه‌ای را مطالبه می‌کند که tenant دیگری از قبل در اختیار دارد. علاوه بر این، خطای اول برای طولی که هیچ درخواستی به آن نیاز ندارد، 5.62 GiB حافظه می‌خواست. وقتی دو نمونه باید یک GPU را به اشتراک بگذارند و سهم هرکدام از pool مشخص است، به‌جایش cache را برحسب بایت و با `--kv-cache-memory-bytes` تنظیم کنید. بعد از هر تغییر، سرور را با `tee` در log اجرا کنید و برای `GPU KV cache size` جست‌وجو کنید؛ سپس pool را با عدد صفحهٔ حافظه مقایسه کنید.

## Wrong turns

- "fraction را آن‌قدر بالا ببرید تا سرور شروع به کار کند." fraction سهمی از کل GPU است، نه از حافظهٔ آزاد. روی کارت اشتراکی، fraction بالاتر حافظه‌ای را مطالبه می‌کند که پردازش دیگری در اختیار دارد؛ در نتیجه، ممکن است شروع سرور بعداً هنگام profile شکست بخورد یا کار تیم دیگر از کار بیفتد.
- "GPU برای مدل 8B بیش از حد کوچک است." وزن‌ها بارگذاری شدند. بررسیِ ناموفق مربوط به یک درخواست 40,960-token بود و پیام می‌گفت که 7,360 token جا می‌شود.
- "حداکثر طول را برابر با pool تنظیم کنید." شروع دوم همین کار را کرد، اما 16 token کم آورد. pool در بلوک‌های 16تایی شمرده می‌شود و بررسی طول به کمی حاشیهٔ اطمینان نیاز دارد.
- "در محیط production از override بلوک‌ها استفاده کنید تا pool را به‌زور تنظیم کنید." این override بررسی نمی‌کند که حافظه واقعاً وجود دارد یا نه. این یک flag آزمایشی است و روی کارت اشتراکی، اولین درخواستی که به آن حافظه نیاز داشته باشد شکست می‌خورد.

## Generalize

وقتی بررسی شروع به کار به‌خاطر یک محدودیت شکست می‌خورد، مسئله دربارهٔ ترافیک شماست، نه سخت‌افزارتان. عدد داخل خطا را بخوانید، ببینید کدام تنظیم آن را تعیین کرده و درخواست‌های واقعی به چه چیزی نیاز دارند؛ بعد اول همان تنظیم را تغییر دهید. روی هر ماشین اشتراکی، fractionای از کل حافظه وعده‌ای است که tenantهای دیگر نداده‌اند؛ پس محدودیت‌هایی را ترجیح دهید که دقیقاً بایت‌های موردنیازتان را مشخص می‌کنند.

## Taught in

راهنمای vLLM هر خطای شروع به کار را به یک flag در [صفحهٔ خطای تمام‌شدن حافظه هنگام راه‌اندازی](/manual-vllm-101/fix-out-of-memory-at-startup) مرتبط می‌کند، pool را در [صفحهٔ حافظه](/manual-vllm-101/count-the-memory-before-you-pick-a-gpu) می‌شمارد و خط‌های شروع به کار را در [صفحهٔ سلامت](/manual-vllm-101/check-that-the-server-is-healthy) بررسی می‌کند؛ راهنمای SGLang هم همین تنظیم اندازه هنگام راه‌اندازی را در [صفحهٔ memory fraction](/manual-sglang-101/mem-fraction-static-and-startup-sizing) نشان می‌دهد.
