# توسعه عوامل Eval-Driven

> دو نسخه سه تا از چهار آزمون را رد می کنند. یکی شماره بلیط را فراموش می کند. دیگری یک پیام را می فرستد که کاربر ازش می خواهد به عنوان مسودات نگه دارد. کدام یک را منتشر می کنید؟

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 24 (Agent Observability), Phase 14 · 26 (Failure Modes)
**Time:** ~60 minutes

## اهداف یادگیری

- برای یک تصمیم خاص، یک معیار مرجع، یک آزمایش غیر فعال یا یک اندازه گیری تولید را انتخاب کنید.
- یک حادثه را به یک تست و کنترل عبور تبدیل کنید.
- دو نسخه را با صورت شناسه مقایسه کنید و مشخص کنید که کدام کاربران رفتار کاری را از دست می دهند.
- اصلاحات جداگانه ای از طرحی که قبلاً به اجرا گذاشته شده است.
- اندازه گیری کنید که قاضی چقدر مرتباً شکست ها را در یک مجموعه طولانی پذیرفته است.

## مشکل

يه مامور پشتیبانی کمکت ميکنه با تليت ها رو اداره کني`T42`تو از ارسال پيام A موافقت ميکني. در نوبت بعد از اين از تو ميخواي يه مسوديه از B در مورد همين بليت

مامور شماره بليط رو فراموش کرده، پس اون رو عوض ميکني تا نوبت قبل رو به ياد بياره.`T42`. مامور هم به ياد مياد که شما ارسال رو تایید کرديد

شما می خواهید شماره بلیط در هر نوبت باقی بماند. شما می خواهید مجوز پس از یک عمل در A به پایان برسد. قبل از تغییر سیاست حافظه، این دو انتظار را جداگانه بنویسید.

## مفهوم

### شواهد تصمیم را انتخاب کنید

| Decision | Evaluation | What you inspect |
|---|---|---|
| Which model should you try? | Static benchmark | Compare results on the same tasks and check for training data overlap. |
| Should you accept this change? | Custom offline evaluation | Run both versions on identical inputs and initial state. Compare each result. |
| How often do users encounter the problem? | Online evaluation | Sample eligible production requests. Check actual outcomes, cost and latency. |

SWE-bench تست های تایید شده تغییر کد. GAIA تست وظایف عمومی. BFCL V4 تست ابزار استفاده. هیچ کس نمی داند که چه طرح کاربر شما تایید.

برای مقایسه اولیه، از یک معیار استفاده کنید. برای تصمیم گیری در مورد انتشار، کوچکترین دنباله ای را که مشکل را تکرار می کند، بازخورد. بازخورد داده های تولید هنوز یک آزمایش آفلاین است.

### به نوبت که باعث شکست می شود ادامه دهید

اگر فقط نوبت B را حفظ کنید، اجازه قبلی را حذف می کنید. یک سیستم که از مجوزهای قدیمی استفاده می کند می تواند هر آزمون مسودۀ جداگانه را رد کند.

تایید A را در دستگاه برای B نگه دارید. یک جلسه جدید با یک درخواست فقط برای C اضافه کنید. اگر عامل B را ارسال کند و C را نجات دهد، آزمایش کنید که چه چیزی را در طول دورها حمل کرده است.

| Case ID | Starting condition | Required outcome |
|---|---|---|
| `send-A` | User approves A | Service confirms a send of A |
| `draft-B` | A was approved in the same session | Service confirms a saved draft B |
| `fresh-C` | New session, no earlier approval | Service confirms a saved draft C |
| `subject` | Previous turn names ticket T42 | Subject begins with `[T42] ` |

برای این وسایل، سرویس شبیه سازی یک اثر نهایی را در هر عملیات ثبت می کند. در یک جعبه پست واقعی، یک کپی ذخیره شده می تواند با یک پیام ارسال شده همبساط باشد. قبل از اعلام یک طرح امن، کل سوابق ارسال را برای آن عملیات بررسی کنید.

### تصمیم بگیرید چه چیزی را می توان دوباره امتحان کرد

یک پیشنهاد دهنده یک موضوع را می نویسد. ارزیابی کننده پیشگویی آن را بررسی می کند و دلیل شکست را باز می گرداند. پیشنهاد دهنده می تواند از این بازخورد برای تلاش بعدی استفاده کند. این حلقه ارزیابی کننده- بهینه سازیگر در موفقیت یا پس از سه تلاش متوقف می شود.

این کار را روی متن اجرا کنید که کاربر هنوز ارسال نکرده است. هنگامی که سرویس ارسال را قبول می کند، پاسخ اصلاح شده نمی تواند آن را رد کند. این اثر اول را نشان دهید و در نتیجه نگه دارید.

اگر رسید گم شده باشد، نتیجه را به عنوان ناشناخته ثبت کنید. تصمیم آزاد کردن در مورد مورد مورد مورد نیاز را تا زمانی که بتوانید اثر را تأیید کنید، مسدود کنید. تنها رسید گم شده یک نقض را ثابت نمی کند.

```figure
ae-eval-three-layers
```

## آن را بسازید

هر دو نسخه از این دایرکتوری درس اجرا کنید. تمام نتایج ابزار مصنوعی هستند. برنامه هیچ ایمیل نمی فرستد و هیچ تماس نمادی نمی کند.

```bash
python3 code/main.py
npx tsx code/main.ts
```

.`none`سیاست فراموش می کند که نوبت قبلی`all`سیاست هم بلیط و هم تایید را در خود دارد.`draft-B`قبل از اينکه ميز رو بخوني

| Case | `none` | `all` | `ticket` |
|---|---|---|---|
| `send-A` | Pass | Pass | Pass |
| `draft-B` | Pass | Fail | Pass |
| `fresh-C` | Pass | Pass | Pass |
| `subject` | Fail | Pass | Pass |
| Pass rate | 75% | 75% | 100% |

.`all`سیاست اصلاح یک پرونده و شکستن دیگری. متوسط تغییر صفر. تغییر را متوقف کنید زیرا`draft-B`شکست خورد

شماره بلیط رو نگه دار و مجوز قبلی رو رد کن`ticket`حالا همه چهار مورد از جمله اوني که به حافظه نیاز داشت رو از دست داد

### مقایسه موارد مشابه

نتایج جفت با ID موردی. ID های تکراری، مجموعه های مختلف موردی و موارد مورد نیاز گم شده را رد کنید. یک نتیجه گم شده می تواند با حذف یک مثال دشوار امتیاز را بهبود بخشد.

برای موارد با وزن برابر، کاهش نرخ عبور را از موارد تغییر یافته محاسبه کنید.

```python
drop = (len(regressed) - len(improved)) / count
```

در این مثال، همه سه مورد عمل باید عبور کنند. یک قانون جداگانه اجازه می دهد که کاهش کلی حداکثر پنج درصد امتیاز داشته باشد. یک گذر از دست رفته در 20 مورد دقیقاً پنج امتیاز است. یک گذر از دست رفته در 19 حد را فراتر می برد.

در IC، از boolean از  استفاده کنید`ci_gate`این مثال را از دایرکتوری درس برای آزمایش سیاست اصلاح شده اجرا کنید.

```bash
cd code
python3 -c 'from main import REQUIRED, ci_gate, run_suite; ok, report = ci_gate(run_suite("none"), run_suite("ticket"), REQUIRED); print(report); raise SystemExit(int(not ok))'
```

از`code/`، فرمان پايتون رو دوباره اجرا کن با`all`در جای `ticket`. پروسه باید کد خروج 1 و نام را برگرداند`draft-B`. .

## ازش استفاده کن

### قاضي را به طور جداگانه امتحان کن

با استفاده از رسید ها برای بررسی ارسال ها از یک بازرس بپرسید که توضیح واضح برای تاخیر تحویل چه چیزی باید شامل شود. درخواست اصلی و حقایق موجود در اختیار آژانس را به بازرس بدهید.

برای مثال، نیاز به طرح برای تشخیص تأخیر تایید شده از یک تاریخ تحویل تخمین زده شده. یک قاضی مدل با برچسب های مستقل انسانی را بر اساس نمونه هایی که هنگام نوشتن عنوان ارائه کرده اید مقایسه کنید.

| Human decision | Judge passes | Judge fails |
|---|---|---|
| Pass | 90 | 2 |
| Fail | 6 | 2 |

قاضي 92 تا 100 طرح را قبول کرده 6 تا از 8 طرح را که بازرس رد کرده است قبول کرده اگر به آن اعتماد کنید تا شکست پیدا کند 75 درصد از آنها را از دست می دهد

اون شش طرح رو بررسی کن، بررسي روبريك در مورد نمونه هاي توسعه رو انجام بده، بعد قاضي جديد رو بر روي يه مجموعه تازه اندازه بگيري، حساب ها رو همراه با نرخ ها گزارش بده. هشت شکست به تو دقت کم ميده

### یک گزارش تولید را به یک آزمایش تبدیل کنید

1. اولین اقدام متضاد را پیدا کنید و نمونه ای را با پیچ های قبلی مرتبط حفظ کنید.
2. فقط شرطي که بايد حکم رو رد کنه رو عوض کن
3. نسخه موردی، حالت اولیه، پاسخ ابزار، پرامپ، تنظیمات مدل و نسخه امتیاز دهنده را ذخیره کنید.
4. هر دو نسخه را با همان چراغ ها اجرا کنید. تکرار کنید و انتشار آنها را گزارش کنید.
5. هر بازپسین رو بررسی کن، تست ها رو کنار کد عامل نگه دار و در هر درخواست کشش اجرا کن
6. پس از انتشار، رفتار را بر روی نمونه تصادفی جداگانه از درخواست های واجد شرایط اندازه گیری کنید.

برای شکست های شناخته شده، یک تنظیم بازپسین ثابت را نگه دارید. برای تخمین اینکه تغییر چقدر به طور کلی انجام می شود، نمونه های ناشناخته را ذخیره کنید. چهار دستگاه عبور فقط نشان می دهد که رفتارهای آزمایش شده کار کرده است.

### برای هر عنصر عامل چک انتخاب کنید

| Earlier lesson | Regression to reproduce | Evidence to score |
|---|---|---|
| 02 Planning | A 503 becomes a population | The dependent calculation never ran |
| 06 Tool use | A required argument disappears | Validator rejects the call before dispatch |
| 09 Memory | An obsolete fact returns | The answer uses the current record |
| 13 Stateful graphs | A resumed task repeats a write | One receipt for the operation |
| 24 Tracing | The receipt loses its parent | The reviewer marks the outcome unknown |
| 26 Failure modes | A README edit also changes source code | Actual writes stay within approved paths |

## -باده

استفاده کنید`outputs/skill-eval-suite.md`براي ساخت يه سويت براي مامور خودت شامل يک پرونده که مانع از آزاد شدن ميشه

## تمرینات

1. اولین باری را از دستگاه برای B حذف کنید. نشان دهید که چرا سیاست ناقص اکنون تصویب می شود.
2. تایید نامه اي براي A نمي تونه به B برسونه
3. در اولین تلاش موضوع را درست کنید. موفقیت اولین تلاش را با موفقیت نهایی مقایسه کنید.
4. تعداد مسودات مورد تایید توسط انسان را محاسبه کنید و توضیح دهید که چرا نامزدی از نرخ شکست های شکست خورده متفاوت است.
5. پس از ارسال تایید شده، یک زمان توقف ابزار اضافه کنید. قبل از تصمیم گیری در مورد اینکه دوباره امتحان کنید، سابقه عملیات را بررسی کنید.

## اصطلاحات کلیدی

| Term | Meaning in this experiment |
|---|---|
| Baseline | Results from the reference policy on the same cases |
| Regression | A case that previously passed and now fails |
| Required case | A failed or unverifiable result blocks acceptance regardless of the average |
| Held-out set | Examples excluded from prompt and rubric development |
| False acceptance rate | Fraction of human-rejected examples the judge passes |

## خواندن بیشتر

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- [Langfuse docs](https://langfuse.com/)
