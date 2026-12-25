---
id: two-clients-two-numbers
title: Two clients, two numbers, one server
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [benchmark, client, temperature, methodology, ttft, throughput]
minutes: 25
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [vllm-101#s-benchmark-your-server-in-15-minutes, sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: [inference-load-testing]
related: [scenarios/prefix-cache-inflated-benchmark, scenarios/thermal-throttle-voided-ab-test]
updated: 2026-11-03
system:
  version: vLLM 0.31.0, measured by the SGLang 0.5.22 client and by vllm bench serve
  model: Qwen/Qwen3-0.6B
  hardware: the shared second L4 of a two-GPU node, throttled but steady at 420 to 495 MHz
source:
  - manuals/vllm-101/capture/gpu/out-l4/bench-client-bias.txt
  - manuals/vllm-101/sections/5-1-benchmark-your-server-in-15-minutes.md
  - manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md
---

## Situation

دو مهندس یک سرور vLLM را که `Qwen/Qwen3-0.6B` را روی یک L4 مشترک ارائه می‌دهد، ارزیابی می‌کنند تا گزارشی تهیه کنند که مشخص کند تیم موتور را نگه می‌دارد یا نه. نفر اول از benchmark client مربوط به SGLang با temperature برابر 0.7، یعنی دمای محصول، استفاده می‌کند و میانهٔ زمان انتظار برای اولین توکن را در 16 کاربر 1,212 ms و خروجی را در 64 کاربر 331 توکن در هر ثانیه ثبت می‌کند. نفر دوم از `vllm bench serve` با temperature برابر 0 استفاده می‌کند و روی همان سرور 1,027 ms و 379 توکن خروجی در هر ثانیه ثبت می‌کند.

مهندس اول نتیجه می‌گیرد که کارایی سرور بین دو نشست پسرفت کرده و خواستار بازگردانی آخرین image می‌شود. دومی می‌گوید client اول خراب است. هم‌تیمی سومی هر سه client، یعنی client مربوط به SGLang و دو نسخهٔ client مربوط به vLLM را در دورهای درهم‌آمیخته روی یک سرور اجرا کرده و خروجی را به شما می‌دهد.

## Evidence

- [یک سرور، سه client و قواعد اجرا](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/two-clients-two-numbers/evidence/one-server-three-clients.txt)
- [میانهٔ TTFT بر حسب ms برای سه client در دو دما](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/two-clients-two-numbers/evidence/first-token-by-client.txt)
- [توکن خروجی در هر ثانیه برای سه client](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/two-clients-two-numbers/evidence/throughput-by-client.txt)
- [چهار یافته‌ای که زیر جدول‌ها نوشته شده‌اند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/two-clients-two-numbers/evidence/what-the-run-showed.txt)
- [نحوهٔ خواندن همین جدول در راهنمای SGLang](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/two-clients-two-numbers/evidence/report-the-client.txt)
- [چهار اشتباهی که باعث اختلاف دو اجرا می‌شوند](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/interviews/scenarios/two-clients-two-numbers/evidence/the-four-mistakes.txt)

## Questions

1. پیش از خواندن هر جدولی، فهرست کنید در دو گزارش، به‌جز سرور، چه چیزهایی فرق داشت.
2. کدام خانه‌های جدول TTFT اثر client را جدا می‌کنند و اندازهٔ این اثر چقدر است؟
3. کدام خانه‌ها اثر temperature را جدا می‌کنند و temperature بیشترین جابه‌جایی را در کدام معیار ایجاد می‌کند؟
4. چرا یک دور با یک کاربر، یافتهٔ مربوط به throughput را زیر سؤال نمی‌برد؟
5. دو client پرامپت‌های متفاوتی می‌فرستند. چرا اینجا عامل مخدوش‌کننده است، نه علت؟
6. قاعدهٔ benchmarkای را که می‌توانست جلوی این اختلاف را بگیرد، در چهار خط بنویسید.

## Walkthrough

1. **اول متغیرها را فهرست کنید.** دو گزارش در client، مجموعه‌داده‌ای که client از آن نمونه می‌گیرد، temperature و نشست با هم فرق دارند؛ بنابراین ساعت و وضعیت cache هم متفاوت است. سرور تنها چیزی است که در هر دو مشترک است. اختلافی به این بزرگی چهار علت احتمالی دارد، پیش از آن‌که اصلاً سرور یکی از آن‌ها باشد.
2. **تنظیمات اجرا را بخوانید.** اجرای هم‌تیمی سوم چهار متغیر از این موارد را ثابت نگه می‌دارد. یک سرور. فرکانس ساعت در همهٔ اجراها بین 420 و 495 MHz بود؛ پایین‌تر از حالت عادی، اما پایدار، بنابراین ساعت نمی‌تواند تفاوت میان clientها را توضیح دهد. پیش از هر اجرا، prefix cache پاک شد. دو دور اجرا به‌صورت درهم‌آمیخته بین clientها انجام شد؛ بنابراین تغییرات در طول نشست به‌طور یکسان بر همهٔ clientها اثر گذاشت. هر اجرا 512 توکن ورودی و 128 توکن خروجی با seed برابر 1 فرستاد و end token را نادیده گرفت.
3. **اثر client را در جدول TTFT جدا کنید.** خانه‌ها را در ستون‌های مختلف و در temperature یکسان مقایسه کنید. برای یک کاربر و temperature برابر 0، client مربوط به SGLang مقادیر 154 و 164 ms، `vllm bench` مقادیر 149 و 150 و نسخهٔ Rust آن 144 و 144 را ثبت کرد. در 16 کاربر: 1,077 و 1,045 در برابر 1,033 و 1,027. در 64 کاربر: 1,688 و 1,838 در برابر 1,624 و 1,667. client مربوط به SGLang در همهٔ خانه‌ها مقدار اولین توکن را بالاتر نشان می‌دهد. دو client مربوط به vLLM در محدودهٔ نویز با هم توافق دارند؛ یعنی کف نویز در یک کاربر چند میلی‌ثانیه و در 64 کاربر چند ده میلی‌ثانیه است.
4. **اثر temperature را جدا کنید.** ردیف‌ها را برای یک client یکسان مقایسه کنید. برای client مربوط به SGLang در 16 کاربر، temperature برابر 0.7 مقادیر 1,212 و 1,089 ms را ثبت کرد، در برابر 1,077 و 1,045 در temperature برابر 0. یادداشت‌های زیر جدول‌ها معیاری را مشخص می‌کنند که temperature بیشترین اثر را روی آن دارد: میانهٔ TPOT در یک کاربر حدود 10 تا 13 درصد بالاتر بود؛ 34 ms در برابر 30، و در 16 و 64 کاربر 3 تا 6 درصد بالاتر بود. throughput هم 3 تا 10 درصد پایین‌تر بود. نمونه‌گیری به‌ازای هر توکن یک kernel به کار سرور اضافه می‌کند و برای client هزینه‌ای ندارد؛ پس روی این کارت، سرور در 0.7 به همین میزان کندتر است.
5. **جدول throughput را همراه با دادهٔ پرت بخوانید.** در 16 کاربر، client مربوط به SGLang مقادیر 218 و 216 توکن در هر ثانیه را ثبت کرد، در برابر 222 و 222. در 64 کاربر: 359 و 348 در برابر 379 و 377. در یک کاربر، یکی از دورهای SGLang مقدار 39.9 را ثبت کرد، در حالی که همهٔ دورهای دیگر حدود 32 بودند. یک دور از دو دور نمی‌تواند مبنای یک یافته باشد؛ بنابراین یادداشت‌ها در یک کاربر اختلاف throughput گزارش نمی‌کنند. اختلاف در 16 و 64 کاربر 2 تا 8 درصد و اختلاف TTFT برابر 3 تا 10 درصد است.
6. **عامل مخدوش‌کننده را مشخص کنید.** client مربوط به SGLang پرامپت‌هایش را از `random-ids` برداشت و `vllm bench` را از `random`. بنابراین دو client مجموعه‌توکن‌های متفاوتی فرستادند و بخشی از اختلاف چنددرصدی ممکن است به پرامپت‌ها مربوط باشد، نه کد client. این اجرا نمی‌تواند این دو عامل را از هم تفکیک کند؛ پس اثر ترکیبی client را گزارش می‌کند و عامل مخدوش‌کننده را هم مشخص می‌کند. برای نشان‌دادن علت، باید هر دو client همان پرامپت‌ها را بفرستند.
7. **دو گزارش را کنار هم بگذارید.** گزارش اول مربوط به client مربوط به SGLang در 0.7 است. گزارش دوم مربوط به `vllm bench` در 0 است. اختلاف بین آن‌ها حاصل اثر client به‌علاوهٔ اثر temperature است و در روزهای متفاوت و بدون ثبت ساعت مشترک اندازه‌گیری شده. هیچ‌چیز در این اختلاف به image اشاره نمی‌کند.

## Resolution

نه پسرفتی رخ داده و نه client خراب است. دو گزارش، دو روش متفاوت را سنجیده‌اند. روی این سرور، client مربوط به SGLang میانهٔ TTFT را در 16 و 64 کاربر 3 تا 10 درصد بالاتر و خروجی را 2 تا 8 درصد پایین‌تر از `vllm bench serve` ثبت می‌کند؛ در این اختلاف، عامل مخدوش‌کنندهٔ پرامپت هم وجود دارد. همچنین temperature برابر 0.7 در مقایسه با temperature برابر 0، زمان هر توکن را در یک کاربر 10 تا 13 درصد افزایش می‌دهد. دو client مربوط به vLLM در محدودهٔ نویز با هم توافق داشتند؛ یعنی اختلاف واقعی روی این کارت همین‌قدر است.

بازگردانی لغو می‌شود. قاعدهٔ تیم چهار خط است: برای هر عدد، یک client، یک مجموعه‌داده و یک temperature ذکر شود؛ دست‌کم دو دور اجرا به‌صورت درهم‌آمیخته انجام شود؛ پیش از هر اجرا cache پاک شود؛ و فرکانس ساعت SM ثبت شود، چون تنها دلیل قابل‌اتکا بودن این مقایسه پایداری ساعت در بازهٔ 420 تا 495 MHz در تمام مدت بود. گزارشی که در آینده از client یا temperature متفاوتی استفاده کند، یک baseline جدید است، نه یک مقایسه.

## Wrong turns

- "سرور پسرفت کرده؛ image را به نسخهٔ قبلی برگردانید." دو گزارش هم‌زمان هم client و هم temperature را تغییر داده‌اند و در نشست‌های متفاوت اجرا شده‌اند. اجرای کنترل‌شده نشان می‌دهد همین دو عامل به‌تنهایی اختلافی به این اندازه ایجاد می‌کنند.
- "client مربوط به SGLang خراب است، چون سرور را کندتر نشان می‌دهد." هر دو client مربوط به vLLM هم در 0.7 سرور را کندتر از 0 نشان می‌دهند و اختلاف client مربوط به SGLang بین 3 تا 10 درصد است که عامل مخدوش‌کنندهٔ پرامپت هم در آن دخیل است. clientی که مقداری را چند درصد بالاتر نشان می‌دهد، خط‌کش متفاوتی دارد، نه خط‌کش اشتباه.
- "میانگین دو گزارش را بگیرید." آن‌ها چیزهای متفاوتی را می‌سنجند. میانگین یک اجرا با مقدار 0.7 و یک اجرا با مقدار 0، عددی برای temperatureای است که هیچ‌کس با آن سرویس ارائه نمی‌دهد.
- "با یک کاربر اجرا کنید؛ چون اعداد در آن حالت به هم نزدیک‌ترند." در یک کاربر، یکی از دورهای SGLang مقدار 39.9 توکن در هر ثانیه را ثبت کرد، در برابر حدود 32 برای همهٔ دورهای دیگر. بار کم هم از داده‌های پرت مصون نیست و یک دادهٔ پرت می‌تواند نتیجهٔ خانه‌ای با دو دور را وارونه کند.

## Generalize

عدد benchmark ویژگی کل روش اجراست، نه فقط سرور. دو عدد فقط وقتی قابل‌مقایسه‌اند که همهٔ بخش‌های روش، به‌جز چیزی که قرار است آزموده شود، ثابت بمانند: client، مجموعه‌داده، تنظیمات نمونه‌گیری، وضعیت cache، ساعت و ترتیب اجراها. وقتی دو گزارش با هم اختلاف دارند، پیش از سرزنش سیستم، موارد متفاوت را فهرست کنید و اندازهٔ اثر هر تفاوت را با اجرایی بسنجید که هر بار فقط یک چیز را تغییر می‌دهد.

## Taught in

راهنمای vLLM سه client را در [صفحهٔ benchmark](/manual-vllm-101/benchmark-your-server-in-15-minutes#s-benchmark-your-server-in-15-minutes-use-the-vllm-client) مقایسه می‌کند؛ راهنمای SGLang همین جدول را در [صفحهٔ benchmark خود](/manual-sglang-101/sglang-benchmark-serving#s-sglang-benchmark-serving-compare-two-clients-on-one-server) می‌خواند و [درس آزمون بار](/learn/infrastructure-and-production/load-testing-llm-apis) توضیح می‌دهد چرا harness عدد را تغییر می‌دهد.
