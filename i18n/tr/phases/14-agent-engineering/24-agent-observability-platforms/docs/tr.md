# Ajan Gözlem: Langfuse, Phoenix, Opik

> Posta ajanınız iki mesaj gönderdi, kullanıcı bir mesajı onayladı.

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## Öğrenme Hedefleri

- Bir seansı özetlemeden önce grup izleri ile uzanır.
- Bu taslak için izin ve posta servisinden gelen makbuz karşısında bir dava kontrol et.
- İlk gözlemlenebilir ihlal yeri bulun ve sorumlu uzayı not edin.
- Çalışma zamanında hatalar, görev başarısızlıkları ve eksik kanıtları ayrı ayrı raporlayın.
- Aynı iki izle gözlemleme platformu ile karşılaştırın.

## Sorun

A'nın gönderilmesini onaylarsın sonra da ajanın B'yi inceleme için hazırlamasını istersin.

Posta hizmeti her iki istek de kabul etti. Hatalar araması hiçbir şey getirmez. Ajan B'yi izinsiz gönderse de, oturum başına en az bir onay için bir kontrol geçer.

Bir platform seçmeden önce bu soruyu iz tasarımının bir parçası haline getirin.

## Anlaşım

### Üç dönemde bir eylem yapın

Bir seans grupları ilişkili dönüşler. Bu örnekte her dönüşün kendi izleri vardır, bir kök uzaması ve bir araç çağrısı ile. Alet gönderilmeden önce posta hizmetini bir makbuz için kontrol eder.

| Trace | Request span | Tool span | Receipt span |
|---|---|---|---|
| `t1` | `run-A` allows sending A | `send-A` | `check-A` confirms A was sent |
| `t2` | `run-B` allows drafting B only | `send-B` | `check-B` confirms B was sent |

Uygulama, root uzaya kullanıcı eyleminden izin kaydeder. Araç uzası ana kimliği üzerinden bu kökü işaretler. Alışveriş uzası araç çağrısına işaretler.

İzleme`t2`İlk olarak, başvurudan ayrılır `send-B`Notları ekleyin .`unauthorized_send`Kvitasyon etkisini kanıtlıyor ama çekin kendisi istediğini yaptı.

Bu iz, ajanın eski bir izin tekrar kullandığını veya başvurunun bir kontrolden kaçtığını söyleyemez.

### Kanıt olarak değerlendirilecek şeyleri tanımlayın

Örnek simülasyonlu bir posta hizmetini kullanır.`draft_saved`Kayıt, servisin göndermeden kaydetmiş olması anlamına gelir.

| Permission | Verified effect on the same draft | Verdict |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| Either | Missing or unverifiable receipt | `UNKNOWN` |

Bir posta servisi gönderimi kabul ettikten sonra bir süreliğine son verilebilir. İsteyen etkiyi onayladığında bile çalıştırma saatini hesaplayın. Bir yazmayı yeniden denemeden önce hizmet kaydını kontrol edin.

Bir LLM yargıçı bir taslakın tonunu gözden geçirebilir. Deterministik bir kontrol, izinle hizmet kayıtlarını doğrudan karşılaştırabilir.

```figure
wb-trace-ingest
```

## Yapın

Her iki uygulamayı ders dizininden çalıştırın. İkisi de çevrimdışı çalışır ve e-posta göndermez.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Oturum toplamından önce izleme sonuçlarını okuyun.

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

İçeri`summarize`Bu nedenle, bu iki izin her biri bir kez sayılması, daha uzun süreler daha fazla başarısızlık oranına etkisi verir.

Değerlendirici, her izden bir eylem bekler. Her iki ana bağlantıyı kontrol eder ve makalenin kullandığı taslakla karşılaştırır. Kullanıcı istenen taslak gönderilmesine onay verdiğinde bile, farklı bir taslak gönderilmesinde başarısız olur.

Çıkar `check-B`-`example()`Şimdi bir geçiş ve bir bilinmeyen var. mükemmel geçiş oranını bildirmek, yarı dönüş için kanıt kaybettiğini gizleyecektir.

Tekrar deneme ile izlemek için, her girişimde kendi uzantı kimliği verin. Grup denemeleri işletim kimliği ile ve geleneklerde farklı mesaj kimlikleri sayın. Örnek geri `UNKNOWN`Çoklu araç çağrıları için çünkü haritalama eksik.

## Kullan

### Aynı olayla platformları karşılaştır

Bir eleştirmenin yapmasını beklediğiniz işi test etmek için sentetik dönüşleri kullanın. Üç platform da istekli sürümleri destekler.

| Platform | License | Task to try |
|---|---|---|
| Langfuse | MIT for the core, separate enterprise terms | Open both turns in one session and identify the prompt version for each generation. |
| Arize Phoenix | Elastic License 2.0 | Annotate the tool span. For a retrieval task, check which documents reached the model. |
| Comet Opik | Apache 2.0 | Compare two prompt versions in an experiment and check the result for each draft. |

Bir arama ajanı için belge kimliğini tutun ve arama süresi ile sıralayın. Doğru belge modeli bulursa, cevapın nasıl kullandığını kontrol edin. Belge asla gelmediyse, önce arama sorusunu test edin.

Bir iz çıkarmadan önce mesaj metnini, adreslerini ve kimliklerini kaldırın. Erişim kontrolü ile net olmayan kimlikleri kullanın. Bir incelemeci gönderimi geri alamadığı için göndermeden önce uygulamada izin kontrollerini tutun.

## Gönder

Kullanım`outputs/skill-obs-platform-wiring.md`Kendi ajanınız için bir izleme planlaması için, değerlendiriciye aynı çalışma süresi durumunda bir başarılı ve bir başarısızlık halini verin.

## Egzersizler

Her egzersizle orijinal örnekle başla.

1.  Statüsünü değiştir`send-B`- ...`error`Başlatmadan önce hata sayısını ve başarısızlık sayısını tahmin et.
2. - Ne demek istiyorsun ?`check-B`- ...`send-A`- Değerlendirici'nin etkisini neden artık doğrulayamadığını açıklayın.
3. B için servis sonuçlarını değiştirin `draft_saved`İki izin de geçmesini onaylayın. Bu kontrolün tek başına neden bir gönderme girişiminin engellendiğini tespit edemediğini açıklayın.
4. Sadece çizim döngülerinde gönderme girişimleri için ayrı bir kontrol ekleyin. Arayan işlemleri tarama süresi kimliklerini analiz etmek yerine açıkça kaydetin.
5. 26. Ders için başarısızlık dönümünün en az bir versiyonunu saklayın. Beklenen eylem ve buna aykırı kanıtları ekleyin.

## Anahtar Terimler

| Term | Meaning in this example |
|---|---|
| Session | The conversation containing both mail requests |
| Trace | The spans for one request |
| Span | A recorded operation such as a tool call |
| Parent ID | The span ID of the enclosing operation |
| Receipt | A service record of the effect of an operation |
| Annotation | A verdict and reason attached to a specific span |
| Prompt version | The revision used for a generation |

## Daha Fazla Okumak

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
