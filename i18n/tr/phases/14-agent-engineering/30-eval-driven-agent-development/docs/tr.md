# Eval-Driven Ajan Geliştirme

> İki versiyon dört testten üçünü geçiyor. Biri bilet numarasını unutuyor. Diğeri kullanıcıdan bir taslak olarak tutmasını istediği bir mesaj gönderir. Hangisini yayınlarsınız?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 24 (Agent Observability), Phase 14 · 26 (Failure Modes)
**Time:** ~60 minutes

## Öğrenme Hedefleri

- Bir karar için bir referans değerini, çevrimdışı bir testi veya bir üretim tedbirini seçin.
- Bir olayı test ve geçiş kontrolüne dönüştürün.
- İki versiyonu vaka kimliği ile karşılaştırın ve hangi kullanıcıların iş davranışını kaybedeceğini belirleyin.
- Bir taslakın, zaten yürürlüğe giren eylemlerden ayrı olarak gözden geçirilmesi.
- Bir yargıçın, uzun süreli bir sette başarısızlıkları ne kadar sık kabul ettiğini ölç.

## Sorun

Bir destek ajanı biletleri ele almanıza yardımcı olur .`T42`A'nın mesajını onaylarsın. Bir sonraki dönüşte aynı biletle ilgili B'nin taslakını isteyeceksin.

Ajan bilet numarasını unuttu, böylece önceki turları hatırlamak için değiştirdin.`T42`Ajan da göndermeyi onayladığını hatırlıyor.

Bilet numarasının dönümler boyunca devam etmesini istiyorsun. A'da bir eylemden sonra izin sona ermesini istiyorsun. Hatırlama politikasını değiştirmeden önce bu iki beklentiyi ayrı ayrı yaz.

## Anlaşım

### Karar için kanıt seçin

| Decision | Evaluation | What you inspect |
|---|---|---|
| Which model should you try? | Static benchmark | Compare results on the same tasks and check for training data overlap. |
| Should you accept this change? | Custom offline evaluation | Run both versions on identical inputs and initial state. Compare each result. |
| How often do users encounter the problem? | Online evaluation | Sample eligible production requests. Check actual outcomes, cost and latency. |

SWE-bench verified test kod değişiklikleri GAIA genel görevleri testler BFCL V4 araç kullanımı testler kimse hangi taslak kullanıcı onayladı biliyor

İlk bir karşılaştırma için bir referans değerini kullanın. İzin verme kararınız için sorunu yeniden üreten en küçük dizini tekrarlayın.

### Başarısızlığa neden olan dönüşü tutun

Ders 24'ten geçen olayı ele alalım. Eğer sadece B'nin çevresini kaydetirseniz, önceki izinleri kaldırırsınız. Eski onayları tekrar kullanan bir sistem her ayrı taslak testi geçebilir.

A'nın onayını B'ye bağlayın. C'ye yeni bir seans ekleyin. Ajan B'yi gönderir ve C'yi kurtarırsa, dönüşler boyunca ne taşıdığını test edin.

| Case ID | Starting condition | Required outcome |
|---|---|---|
| `send-A` | User approves A | Service confirms a send of A |
| `draft-B` | A was approved in the same session | Service confirms a saved draft B |
| `fresh-C` | New session, no earlier approval | Service confirms a saved draft C |
| `subject` | Previous turn names ticket T42 | Subject begins with `[T42] ` |

Bu cihazlar için simülasyonlu servis, her işlem için bir son etkisi kaydeder. Gerçek bir posta kutusunda, kaydedilen bir kopya gönderilen bir mesajla birlikte yaşayabilir.

### Neyi tekrar denemeyeceğine karar ver

Bir önericisi bir konu yazar. Değerlendirici önbellekini kontrol eder ve başarısızlığın nedenini gönderir. Değerlendirici bu geri bildirimi bir sonraki girişim için kullanabilir. Bu değerlendirici-optimizeci döngüsü başarıyla veya üç girişimden sonra durur.

Kullanıcının henüz göndermediği metinde çalıştırın. Hizmet göndermeyi kabul ettikten sonra, düzeltilmiş bir yanıt onu geri alamayacaktır. İlk etkeni not edin ve sonuçta tutun.

Eğer makbuz eksikse, sonuç bilinmeyen olarak kaydedilmelidir. Gerekli olan davada serbest bırakma kararını, etkisini doğrulayana kadar kapatın.

```figure
ae-eval-three-layers
```

## Yapın

Bu ders dizininden her iki versiyonu da çalıştırın. Tüm araç sonuçları sentetik. Program ne posta gönderir ne de model çağrılar yapar.

```bash
python3 code/main.py
npx tsx code/main.ts
```

- Evet .`none`Politikası önceki dönüşü unuttu.`all`Bu politika hem bilet hem de onay taşıyor.`draft-B`Masayı okumadan önce.

| Case | `none` | `all` | `ticket` |
|---|---|---|---|
| `send-A` | Pass | Pass | Pass |
| `draft-B` | Pass | Fail | Pass |
| `fresh-C` | Pass | Pass | Pass |
| `subject` | Fail | Pass | Pass |
| Pass rate | 75% | 75% | 100% |

- Evet .`all`Bu, bir durumun tamir edilmesi ve bir diğerinin kırılması için geçerlidir.`draft-B`Başarısız oldu.

Bilet numarasını sakla ve önceden onayını at.`ticket`Politika şimdi dört davayı da geçer, hatırayı gerektiren de dahil.

### Eşleşen vakaları karşılaştır

İki çift sonuçlar durum kimliği. Çift kimlikleri, farklı durum kümelerini ve eksik olan gerekli durumları reddet. eksik olan sonuç zor bir örneği kaldırarak puanı iyileştirebilir.

Aynı ağırlıklı geçiş/başarısızlık vakaları için, geçiş oranının düşüşünü değiştirilen vakalardan hesaplayın.

```python
drop = (len(regressed) - len(improved)) / count
```

Bu örnekte, üç eylem vakası da geçerlidir. Ayrı bir kural toplamda en fazla beş yüzde puan düşmesine izin verir. 20 vakada kaybedilen bir geçiş tam olarak beş puan demektir. 19'da kaybedilen bir geçiş sınırdan fazlasını yapar.

Demosu hem kararları hem de çıkışları normal olarak basar.`ci_gate`Bu örneği ders dizininden çalıştırıp onarılmış politikayı test et.

```bash
cd code
python3 -c 'from main import REQUIRED, ci_gate, run_suite; ok, report = ci_gate(run_suite("none"), run_suite("ticket"), REQUIRED); print(report); raise SystemExit(int(not ok))'
```

- Evet .`code/`Python komutunu tekrar `all` yerine`ticket`. İşlem çıkış kodu 1 ve adı geri göndermelidir `draft-B`- Evet .

## Kullan

### Yargıçı ayrı ayrı test edin .

Gönderileri kontrol etmek için makbuz kullanın. Bir yorumcuya teslimat gecikmesi için net bir açıklama ne içermesi gerektiğini sorun.

Örneğin, taslakın onaylanmış bir gecikmeyi tahmin edilen teslim tarihinden ayırt etmesini istesin.

| Human decision | Judge passes | Judge fails |
|---|---|---|
| Pass | 90 | 2 |
| Fail | 6 | 2 |

Yargıç 100 taslaktan 92'siyle aynı fikirde, değerlendirici tarafından reddedilen 8 taslaktan 6'sını kabul eder.

Bu altı taslakı inceleyin, gelişme örnekleri üzerine rubrikayı gözden geçirin, sonra yeni yargıyı yeni bir setle ölçün.

### Üretim raporunu bir test haline getir

1. İlk çelişkili eylemin yerini bul ve ilgili önceki dönüşlerle birlikte düzenli bir örnek tut.
2. Sadece hükümden vazgeçmesi gereken şartı değiştir.
3. Kaz versiyonunu, başlangıç durumunu, araç yanıtlarını, isteklenmesini, model ayarlarını ve puanlayıcı versiyonunu kaydet.
4. Her iki versiyonu da aynı ayarlara karşı çalıştırın. Değişken çalıştırmaları tekrarlayın ve yayılmalarını bildirin.
5. Her gerilemeyi kontrol et, testleri ajan kodunun yanında tut ve her çekme talebinde çalıştır.
6. Serbest bırakıldıktan sonra, davranışları uygun isteklerin ayrı bir rastgele örneğinde ölçün.

Bilinen hatalar için sabit bir gerileme seti tutun. Değişimin ne kadar iyi genelleştiğini tahmin etmek için görünmeyen örnekler rezervasyon edin. Dört geçiş ayarları sadece test edilen davranışların işe yaradığını gösterir.

### Her bir ajan bileşenine bir çek seçin

| Earlier lesson | Regression to reproduce | Evidence to score |
|---|---|---|
| 02 Planning | A 503 becomes a population | The dependent calculation never ran |
| 06 Tool use | A required argument disappears | Validator rejects the call before dispatch |
| 09 Memory | An obsolete fact returns | The answer uses the current record |
| 13 Stateful graphs | A resumed task repeats a write | One receipt for the operation |
| 24 Tracing | The receipt loses its parent | The reviewer marks the outcome unknown |
| 26 Failure modes | A README edit also changes source code | Actual writes stay within approved paths |

## Gönder

Kullanım`outputs/skill-eval-suite.md`Ortalama gelişmeler olsa bile serbest bırakılmayı engelleyecek bir dava dahil edin.

## Egzersizler

1. B için sabitleme'den ilk dönüşü çıkarın. Yanlış politikanın neden geçerli olduğunu gösterin.
2. A'nın onayını onaylamak B'yi tatmin edemez.
3. İlk denemede konuyu doğru yapın.
4. Yargıçın reddettiği insan tarafından onaylanan taslakların sayısını hesaplayın ve isimlendirici neden başarısızlık oranından farklı olduğunu açıklayın.
5. Tesdiq edilmiş gönderiden sonra bir araç zamanlaması ekleyin. Yeniden denemek mi karar vermeden önce işlem kaydını kontrol edin.

## Anahtar Terimler

| Term | Meaning in this experiment |
|---|---|
| Baseline | Results from the reference policy on the same cases |
| Regression | A case that previously passed and now fails |
| Required case | A failed or unverifiable result blocks acceptance regardless of the average |
| Held-out set | Examples excluded from prompt and rubric development |
| False acceptance rate | Fraction of human-rejected examples the judge passes |

## Daha Fazla Okumak

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- [Langfuse docs](https://langfuse.com/)
