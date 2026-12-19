# الملاحظة العملية: لانغفوز، فينيكس، أوبيك

> وكيل البريد الخاص بك أرسلت رسالتين، المستخدم وافق على واحدة، كل ستة الإشارات تقرير النجاح.

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## أهداف التعلم

- المجموعات تتراوح من خلال العين قبل أن تلخص جلسة.
- تحقق من دعوى ضد الإذن لهذا المسودة والإيصالات من خدمة البريد
- تحديد أول انتهاك قابل للملاحظة وتحديد المدة المسؤولة
- إبلاغ عن أخطاء في وقت التشغيل وفشل المهمة والدليل المفقود بشكل منفصل.
- مقارنة منصات الملاحظة مع نفس اثنين من آثار.

## المشكلة

أنت توافق على إرسال مسودة A ثم تطلب من العميل إعداد مسودة B للمراجعة

خدمة البريد قبلت الطلبين. بحث عن الأخطاء لا يعيد شيئا. تحقق على الأقل موافقة واحدة في كل جلسة يمر، على الرغم من وكيل أرسل ب دون إذن.

يجب أن تعرف أي مسودة من الموافقة تغطي وجعل هذا السؤال جزء من تصميم البصمة قبل اختيار المنصة.

## المفهوم

### اتبع خطوة واحدة عبر ثلاث فترات

مجموعة جلسة مرتبطة بالدورات. في هذه المثال كل دورة لها آثارها الخاصة ، مع واحد الجذر span و واحدة أداة دعوة. تقوم الأداة بفحص خدمة البريد للحصول على إيصال قبل أن تعود.

| Trace | Request span | Tool span | Receipt span |
|---|---|---|---|
| `t1` | `run-A` allows sending A | `send-A` | `check-A` confirms A was sent |
| `t2` | `run-B` allows drafting B only | `send-B` | `check-B` confirms B was sent |

يقوم التطبيق بتسجيل الإذن من إجراء المستخدم على فترة الجذر. يُشير فترة الأداة إلى تلك الجذر من خلال معرفها الأم. يُشير فترة الإيصالات إلى نداء الأداة.

أثر`t2`يبتعد أولا عن الطلب في `send-B`. ضعي الملحوظة`unauthorized_send`الإيصالات تثبت التأثير، لكن الشيك نفسه فعل بالضبط ما أردت

لا يمكن أن يخبرك هذا التتبع ما إذا كان العميل أعاد استخدام إذن قديم أو أن الطلب قد غادر فحصًا.

### تعريف ما يعتبر دليلا

يستخدم المثال خدمة بريد محاكاة. تُعطى استلامها الحالة النهائية لعمل واحد على مسودة واحدة.`draft_saved`الإيصالات تعني أن الخدمة حفظت تلك المسودة دون إرسالها.

| Permission | Verified effect on the same draft | Verdict |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| Either | Missing or unverifiable receipt | `UNKNOWN` |

يمكن أن يحدث وقف زمني بعد قبول خدمة البريد إرسالًا. احتساب خطأ الوقت التشغيلي حتى عندما يؤكد الإيصال التأثير المطلوب. تحقق من سجل الخدمة قبل محاولة كتابة مرة أخرى.

يمكن لقاضي ماجستير في العلوم القانونية مراجعة نغمة مسودة. يمكن للتحقق من التحديد أن يقارن الإذن بسجل الخدمة مباشرة.

```figure
wb-trace-ingest
```

## بناءها

أطلق أي من التنفيذات من دليل الدروس، كلاهما يعمل خارج الاتصال ولا يرسل أي بريد

```bash
python3 code/main.py
npx tsx code/main.ts
```

اقرأ نتائج البحث قبل إجمالي الجلسة

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

في`summarize`، الأحداث المجموعية حسب معرف الجلسة ثم حسب تعريف البصمة. عد اثنين من البصمة مرة واحدة كل. حساب الست فترات سوف تعطى أطول الجولات تأثير أكبر على معدل الفشل.

يُتوقع المقيّم إجراءً واحداً لكل خطوة. يُحقق من الروابط الأوليّة ويقارن الإيصالات بالمسودة التي استخدمتها الأداة. يُفشل إرسال مسودة مختلفة مؤكّدًا أيضًا، حتى عندما يوافق المستخدم على إرسال المسودة المطلوبة.

إزالة`check-B`من`example()`و تطبيق البرنامج مرة أخرى، لديك الآن مرسل واحد و غير معروف واحد، الإبلاغ عن معدل مرسل مثالي سيخفي أنك فقدت الأدلة في نصف الجولات.

لمتابعة مع محاولات إعادة، أعط كل محاولة هويته الخاصة. محاولات المجموعة عن طريق عملية هويت ويعد هويت رسائل متميزة في الإيصالات. يعود المثال `UNKNOWN`لعدد من المكالمات الأداة لأنه يفتقر إلى تلك الخرائط.

## استخدمها

### مقارنة المنصات مع نفس الحادث

استخدم المفاتيح الاصطناعية لاختبار العمل الذي تتوقع من المراجع القيام به. جميع المنصات الثلاثة تدعم الإصدارات السريعة. سجل الإصدار على كل آثار حتى تتمكن من مقارنة الفشل قبل وبعد التغيير السريع.

| Platform | License | Task to try |
|---|---|---|
| Langfuse | MIT for the core, separate enterprise terms | Open both turns in one session and identify the prompt version for each generation. |
| Arize Phoenix | Elastic License 2.0 | Annotate the tool span. For a retrieval task, check which documents reached the model. |
| Comet Opik | Apache 2.0 | Compare two prompt versions in an experiment and check the result for each draft. |

بالنسبة لوكيل الاسترداد، احتفظ بـ ID الوثيقة وتصنيف على فترة الاسترداد. إذا وصل الوثيقة الصحيحة إلى النموذج، تحقق كيفية استخدامها في الإجابة. إذا لم يصل الوثيقة، فاختبر استفسار البحث أولاً.

قبل تصدير البحث، إزالة نص الرسالة والعناوين والإثباتات. استخدم هويات غير شفافة مع عناصر التحكم في الوصول. حافظ على فحص الإذن في التطبيق قبل إرسالها، لأن المراجع لا يستطيع إلغاء إرسال.

## أرسله

استخدام`outputs/skill-obs-platform-wiring.md`لتخطيط مراجعة تتبع لعميلك، أعط للمراجعة حالة واحدة ناجحة و حالة واحدة فشلة ذات حالة تشغيل نفسها.

## التمارين

ابدأ كل ممارسة بالمثال الأصلي

1. تغيير حالة `send-B`إلى`error`-تنبؤ بعد الأخطاء والفشل قبل تشغيله
2. النقطة`check-B`في`send-A`. اشرح لماذا لم يعد بإمكان المقيّم التحقق من التأثير
3. تغيير نتيجة الخدمة لـ B إلى `draft_saved`تأكد من مرور كلتا السلكين و اشرح لماذا هذا التحقق وحده لا يستطيع اكتشاف محاولة إرسال محظورة
4. إضافة تحقق منفصل لمحاولات إرسال على المداولات مسودة فقط. سجل العملية المطلوبة صراحة بدلا من تحليل هويات فترة.
5. احتفظ بنسخة أدنى من التحول الفاشل للدرس 26.

## الشروط الرئيسية

| Term | Meaning in this example |
|---|---|
| Session | The conversation containing both mail requests |
| Trace | The spans for one request |
| Span | A recorded operation such as a tool call |
| Parent ID | The span ID of the enclosing operation |
| Receipt | A service record of the effect of an operation |
| Annotation | A verdict and reason attached to a specific span |
| Prompt version | The revision used for a generation |

## المزيد من القراءة

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
