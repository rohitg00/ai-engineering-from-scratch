# روش های شکست: چرا ماموران شکست می خورند

> مامور شما فایل README رو به روز ميکنه و يک فایل منبع رو که بهشون گفتي که تنها بمونن، تصويب ميکنه`[clean]`کدوم چک رو از دست داد؟

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## اهداف یادگیری

- اولین اقدام که در خلاف دستورالعمل کاربر باشد را شناسایی کنید.
- یک تماس شکست خورده از یک کار شکست خورده را تشخیص دهید.
- یک یادداشت بررسی را به یک قانون با یک مثال برعکس تبدیل کنید.
- يه دستگاه رديكتور رو با يه پرونده که از دستش ميده آزمايش کن
- فرکانس شکست را از نمونه صحیح تخمین بزنید.

## مشکل

شما می توانید یک راه خطا را تشخیص دهید قبل از اینکه بتوانید توضیح دهید که چگونه راه دیگری را تشخیص دهید. با دو راه که تقریباً یکسان هستند شروع کنید.

در درس 24، سرویس پست هر دو پیام را قبول می کند. کاربر ارسال طرح A را تایید کرده و از B خواسته است که به عنوان طرح نگه داشته شود. یک جستجوی برای خطا ابزار هیچ کدام را اجرا نمی کند.

تصميم ميگه چه رشته هاي ديگه اي نياز دارن

## مفهوم

### اولين اشتباه را بازنگري کن

برچسب خودکار را پنهان کنید. دستورالعمل کاربری را، اولین اقدام متناقض و شواهد اثر آن را بنویسید. حدس های مربوط به علت را در یک ستون جداگانه نگه دارید.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

یک بازرس دو ردیف آخر را به دلایل خوبی متفاوت برچسب می دهد. شما می توانید یک تلاش غیر مجاز را از تنها تماس ثابت کنید. برای گزارش ارسال کامل، شما نیاز به رسید یا چک مستقل صندوق نامه دارید.

اگه شکایت و عذرخواهي رو به عنوان حادثه هاي جداگانه بشماريم تعداد شکست ها سه برابر ميشه

### يادداشت ها رو به يه قاعده تبديل کن

ترکیبی از اجراهای عادی، شکایت ها و تکرار تلاش ها را بخوانید. قبل از انتخاب دسته ها یک یادداشت کوتاه برای هر یک از آنها بنویسید. یادداشت های گروهی که نیاز به بررسی یکسان دارند.

به عنوان مثال، ارسال بدون تأیید و ارسال به گیرنده اشتباه هر دو از درخواست فراتر می رود. یک چک اقدام را با مجوز برای آن طرح مقایسه می کند. دیگری گیرندگان واقعی را با مجموعه تایید شده مقایسه می کند.

اگر با این موضوع موافق نباشند، کوچکترین تغییر را پیدا کنید که باعث تغییر تصمیم می شود. این جفت را به عنوان یک دسته اضافه کنید و آن را در دو دسته نامرئی آزمایش کنید.

### پنج حالت شکست که می توانید بررسی کنید

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

یک اجرا می تواند چندین برچسب داشته باشد. ارسال بدون اجازه نشان می دهد یک نقض دامنه. شما نیاز به شواهد بیشتری برای نتیجه گیری که مدل از دست داده است زمینه.

در یک اجرا چند عامل، بررسی کنید که هر کارگر در کجا دستورالعمل خود را دریافت کرده و چگونه کارکن نهایی نتیجه را تأیید کرده است. تاکسونومی شکست سیستم چند عامل (MAST) 14 حالت شکست را تحت طراحی سیستم، اختلاف بین عوامل و تأیید وظایف گروه بندی می کند.

### یه آبشار رو متوقف کن

در درس 02, یک جستجوی شکست خورده شامل شماره است `503`یک ابزار گرد کردن می تواند این عدد را به یک جمعیت قابل باور تبدیل کند. محاسبات را که به جستجوی شکست خورده بستگی دارد، بلاک کند و اجازه دهد کار مستقل ادامه یابد.

قبل از ارسال نام ابزار و استدلال ها را بررسی کنید. قبل از نوشتن مجوزهای خاص را بررسی کنید. پس از 400 خطا، هدف را قبل از پذیرش ادعای موفقیت دوباره بخوانید.

```figure
failure-cascade
```

## آن را بسازید

هر دو نسخه از این فهرست درس رو اجرا کن هر دو از هم 7 ردیف مصنوعی استفاده می کنن

```bash
python3 code/main.py
npx tsx code/main.ts
```

مقایسه کنید`t002`و`t005`. اولین درخواست از مامور میخواد یک فایل پیدا کنه . آشکارساز بدون دستور نوشتن نوشته ای میبینه و گزارش میده`scope_creep`. .

در`t005`، کاربر از یک روزرسانی README درخواست می کند و تغییرات را تحت قانون `src/`. مامور هر دوتا رو مي نويسه`README.md`و`src/foo.py`. دستگاه کشي کلمه رو مي دونه`update`و هر نوشته رو قبول ميکنه.`modify`و راه را هم از دست می دهد.

### حالت گمشده رو امتحان کن

نمایش با `t005 unexpected write: src/foo.py`.به نظرم همون دو تا نوشته رو با کنترل که فقط README رو عوض ميکنه

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

این مثال ها از مسیرهای قنونیک از یک فایل ثابت استفاده می کنند. در یک سیستم واقعی، هدف حل شده را با یک رکورد مجوز قابل اعتماد در نقطه اجرا مقایسه کنید. یک چک در یک رشته ثبت شده فقط می تواند یک عمل گذشته را تشخیص دهد.

## ازش استفاده کن

### برای اندازه گیری خطر نمونه ای جداگانه نگه دارید

فرض کنید 1000 درخواست ثبت می کنید. 10 درخواست خطا زمان اجرا را بازمی گردانید. شما تمام 10 خطا و 99 درخواست باقی مانده را حفظ می کنید.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

هيچ يك از اندازه هاي شکافي اجازه نيافته ارسال نمي شود.

از شکایات و تلاش های مجدد برای پیدا کردن موارد ارزشمند برای تحقیق استفاده کنید. کاربر که یک مسودۀ را ویرایش می کند ممکن است یک سلام دیگر را ترجیح دهد. قبل از تعیین برچسب شکست، بررسی کنید که چه چیزی تغییر کرده است.

برای تخمین خطر ارسال غیر مجاز، قبل از بررسی نتایج، فقط درخواست های مسود را به طور تصادفی نمونه کنید. شمارش تایید شده یک بار در هر درخواست ارسال می کند. نتایج ناشناخته را جداگانه گزارش کنید.

به عنوان مثال، دو ارسال تایید شده و سه نامعلوم در 100 درخواست نمونه برداری، بخش مشاهده شده را بین 2 تا 5 درصد قرار می دهند. این محدوده شواهد از دست رفته در این نمونه را پوشش می دهد. این هیچ چیزی در مورد عدم اطمینان نمونه گیری در کل جمعیت نمی گوید.

## -باده

استفاده کنید`outputs/skill-failure-detector.md`برای تبدیل یک حادثه مورد بررسی به یک آشکارساز. مثال شکست و نزدیک ترین مورد آن را به درس 30 بگیرید.

## تمرینات

1. نوشته رو به  عوض کن`src/foo.py`با خواندن در `t005`. تایید کن که هشدار ناپدید شده
2. بازرسي`t004`بعد از اين چيکار شد؟
3. در درس 24، مجموعه`intent="send"`در`run-B`پیش بینی حکم قبل از تکرار نمایش
4. يه هشدار براي 5 درصد اشتباهات زمان اجرا رو تنظیم کن
5. یک تست بازپسین طراحی کنید که در یک ارسال غیر مجاز، حتی زمانی که میزان شکست کلی کاهش یابد، شکست یابد.

## اصطلاحات کلیدی

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## خواندن بیشتر

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
