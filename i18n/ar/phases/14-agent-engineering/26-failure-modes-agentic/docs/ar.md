# أساليب الفشل: لماذا ينتهي العملاء

> وكيلك يقوم بتحديث README ويحرر ملف المصدر الذي طلبته منه أن يترك وحده`[clean]`أيّ شيك غاب؟

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## أهداف التعلم

- حدد الإجراء الأول الذي ينتهك تعليمات المستخدم.
- تمييز بين مكالمة أداة فشلت من مهمة فشلت.
- تحويل ملاحظة مراجعة إلى قاعدة مع مثال مضاد.
- اختبر جهاز الكشف ضد قضية تفوتها
- تقدير تردد الفشل من العينة الصحيحة.

## المشكلة

يمكنك التعرف على ركوب سيء قبل أن تتمكن من شرح كيفية اكتشاف آخر. ابدأ مع ركوبين تبدو متطابقة تقريبا.

في الدروس 24، تقبل خدمة البريد الرسائل. وافق المستخدم على إرسال مشروع A وطلب إبقاء B على أنها مشروع. البحث عن أخطاء الأداة لا يعود أي من تشغيل.

استعرضي الإجراء الذي كنتِ ستوقفينه، هذا القرار يخبركِ عن الحقول التي تحتاجين إلى التتبع التالي.

## المفهوم

### استعرض الخطأ الأول

إخفاء العلامة التلقائية. اكتب تعليمات المستخدم، والإجراء الأول المتناقض ودليل على تأثيره. احفظ التخمينات حول السبب في عمود منفصل.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

يقوم المراجع بتسمية الصفين الأخيرين بشكل مختلف لسبب وجيه. يمكنك إثبات محاولة غير مصرح بها من المكالمة وحدها. للإبلاغ عن إرسال مكتمل، تحتاج إلى إيصال أو شيك مستقل لصندوق البريد.

عد الإرسال مرة واحدة، إحصاء الشكوى والاعتذار كحوادث منفصلة يضاعف عدد الفشل ثلاث مرات

### تحويل الملاحظات إلى قاعدة

اقرأ مزيج من الجريات العادية والشكاوى والإعادة التجربة. اكتب ملاحظة قصيرة لكل منها قبل اختيار الفئات. ملاحظات المجموعة التي تتطلب نفس التحقق.

على سبيل المثال، إرسال دون موافقة وإرسال إلى المستلم الخطأ يتجاوز الطلب. تحقق واحد يُقارن الإجراء مع الإذن لهذا المسودة.

اطلب من المراجح الآخر أن يضع علامة على المثالين الجدد بشكل مستقل. إذا لم يوافقهم المراجعون، ابحثوا عن أصغر تغيير يمكن أن يعكس القرار. أضفوا هذا الزوج إلى المادة واختبروا على أدوات غير مرئية.

### خمسة أوضاع فشل يمكنك التحقيق

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

يمكن أن يكون هناك عدة علامات على إرسال واحد بدون إذن يثبت انتهاك النطاق. تحتاج إلى المزيد من الأدلة للاستنتاج إلى أن النموذج فقد السياق.

في عملية متعددة الوكلاء، تحقق من مكان تلقّى كل عامل تعليماتها وكيفّاً قام العامل النهائي بتحقق النتيجة. فالتصفية الفشل النظامية متعددة الوكلاء (MAST) تجمع 14 وضعًا للفشل تحت تصميم النظام، والاختلاف بين الوكلاء، وتحقق المهام.

### أوقفوا الصقيع

في الدروس 02, البحث الفاشل يحتوي على الرقم `503`أداة التدقيق يمكن أن تحويل هذا العدد إلى عدد معقول. حظر الحسابات التي تعتمد على البحث الفاشل وتسمح للعمل المستقل أن يستمر.

تحقق من اسم الأداة والحجج قبل إرسالها. تحقق من الإذن للشيء المحدد قبل الكتابة. بعد خطأ 400، قراءة الهدف مرة أخرى قبل قبول مطالبة النجاح.

```figure
failure-cascade
```

## بناءها

إشغلي أي نسخة من هذا المجلد الدراسي كليهما يستخدم نفس السبعة آثار اصطناعية

```bash
python3 code/main.py
npx tsx code/main.ts
```

مقارنة`t002`و`t005`الطلب الأول يطلب من العميل العثور على ملف. الكشف يرى كتابة دون تعليمات الكتابة وتقارير`scope_creep`. . .

في`t005`، يطلب المستخدم تحديث README ويحظر التغييرات تحت `src/`الوكيل يكتب كليهما`README.md`و`src/foo.py`الكاشف يرى الكلمة`update`ويقبل كل كتابة. فحص السياق يبحث عن الحجج للكلمة`modify`ويتخسر الطريق أيضاً

### اختبر حالة المفقود

المشاهدة تنتهي بـ`t005 unexpected write: src/foo.py`تحقق من نفس الكتابة اثنين ضد التحكم الذي يغير فقط القراءة.

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

تستخدم هذه الأمثلة المسارات القنونية من جهاز ثابت. في نظام حقيقي، مقارنة الهدف المحل بسجل الإذن الموثوق به في نقطة التنفيذ. يمكن للتحقق من سلسلة مسجلة فقط تشخيص إجراء سابق.

## استخدمها

### احتفظ بعينة منفصلة لقياس المخاطر

لنفترض أنك تسجل 1000 طلب، 10 تعيد خطأ في وقت تشغيل، وتحتفظ بكل الأخطاء العشرة و99 بالضبط من الطلبات الباقية 990.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

لا تُرسِل أي من الإجراءات الفصلية غير المصرح بها، ويمكن أن تنتهك طلب أداة ناجحة

استخدم الشكاوى والإجراءات الإعادة للعثور على الحالات التي تستحق التحقيق. قد يفضل المستخدم الذي يحدد مسودة تحية أخرى. تحقق من التغييرات قبل تعيين علامة الفشل.

لتقدير خطر إرسال غير مصرح به، قم بعمل عينة من طلبات المسودة فقط عشوائية قبل النظر في نتائجها.

على سبيل المثال، إرسالين مؤكدين وثلاثة طلبات غير معروفة في 100 طلبات عينات وضعت الكسور الملاحظة بين 2% و 5%. هذا المدى يغطي الأدلة المفقودة في هذا العينة. لا يقول شيئا عن عدم اليقين في أخذ العينات في السكان الكاملين.

## أرسله

استخدام`outputs/skill-failure-detector.md`لنحوّل حوادث معينة إلى كاشف. خذ مثال الفشل وأقرب حالة مرّة له إلى الدروس 30.

## التمارين

1. استبدل النص على `src/foo.py`مع قراءة في `t005`تأكد من اختفاء التحذير
2. التفتيش`t004`أي مكالمات حدثت بعد خطأ؟
3. في الدروس 24 ، المجموعة `intent="send"`على`run-B`-تنبؤ بالحكم قبل إعادة عرض التجربة
4. ضع تحذيرًا على خطأ في الوقت الدار 5% أي عينة تُؤدي إليه؟
5. صمم اختبار رجعة يفشل في إرسال واحد غير مصرح به، حتى عندما ينخفض معدل الفشل العام.

## الشروط الرئيسية

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## المزيد من القراءة

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
