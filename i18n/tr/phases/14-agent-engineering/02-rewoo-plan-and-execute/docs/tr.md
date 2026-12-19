# ReWOO ve Planlama ve İcra: Çekilme Planlaması

> Ajanınız 503 milyon nüfusu rapor etti. Arama başarısız oldu ve bir sonraki araç hata kodunu yuvarladı.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutes

## Öğrenme Hedefleri

- Ayrı bir planlayıcı giriş belirtilerinin sayısını ne zaman azaltır açıklayın.
- Bir plan oluşturun ve adımlarını bağımlılık sırasıyla uygulayın.
- Başarısız bir arama üzerine bağlı hesaplamaları bloklayın ve bağımsız sonuçlar tutun.
- Yeni bir gözlem için farklı bir planın ne zaman gerekli olduğuna karar verin.
- Web ajanlarının eğitimi için sentetik planların rolünü açıklayın.

## Sorun

Fransa'nın başkenti metropolitenin nüfusu en yakın milyonu ile yuvarlanmalı.

İkinci soruyu yaz:`population of #E1`İlk arama Paris'e dönerse, idareci modelden tekrar planlamalarını istemeyerek şehri doldurabilir.

Şimdi ikinci arama döndüğünü varsayalım .`error: 503 unavailable`İlk sayıyı çıkarırken 503'i çevirecek.`503 million`Hesaplama başarılı görünüyor.

İşleyici hesaplamaların hangi sonuçlara ihtiyaç duyduğunu tam olarak biliyor.

## Anlaşım

### Üç rolü

Bir ReWOO planlayıcısı herhangi bir gözlem görmeden önce araçları seçer. Yönlendirilmiş bir asiklik grafi (DAG) üretir. Her adım bir araç ve argümanlarını isimlendirir.

| Role | Input | Output |
|------|-------|--------|
| Planner | User question | Plan with references such as `#E1` |
| Workers | Tool arguments with resolved references | Evidence or a failure for each step |
| Solver | Question, plan and worker results | Answer with any missing facts marked unavailable |

İcracı, her adımı bağımlılıklarından sonra ziyaret eder. Bağımsız adımlar paralel olarak çalıştırılabilir. Demo onları sıradan olarak çalıştırır, böylece her kararı kontrol edebilirsiniz.

### Token maliyeti

ReAct döngüsünde, tüm tarihleri tutan bir döngüde, model her sonraki dönüşte her gözlemyi tekrar okuyor. Her adım aynı miktarda metin eklerse, tüm dönüşlerdeki toplam giriş kare olarak büyür.

ReWOO planlamak için bir model çağrı kullanabilir ve bir model çağrı çözmek için kullanabilir. Bu örnekte çalışanlara model çağrı gerekmez.

[Table 2 of the ReWOO paper](https://arxiv.org/pdf/2305.18323#page=7)HotpotQA'da aşağıdaki sonuçları rapor eder.

| Method | Average tokens | Accuracy |
|--------|---------------:|---------:|
| ReAct | 9,795.1 | 40.8% |
| ReWOO | 1,986.2 | 42.4% |

ReWOO bu deneyde simgelerin yaklaşık beşden birini kullandı. Düzgünlük 1,6 yüzde puan artmıştır.

### Başarısız bir adım ve engellenmiş bir adım farklı düzeltmeler gerektirir .

Popülasyon araması başarısız olursa, arama hizmetini araştırın. Eğer yuvarlanma girisi eksik olduğu için hiç çalışmadısa yuvarlama fonksiyonunu yeniden denemek yardımcı olamaz.

Her sonucu depolayın `results`. Sadece başarılı değerleri kopyalayın `evidence`Bir adım sadece kullandığı her referans o haritada görünce çalıştırılabilir.

Kayıp bir giriş dolaylı tüketicileri de engeller. Eğer bir rapora hem yuvarlak nüfusa hem de ikinci bir şehre ihtiyaç duyulursa, ikinci şehri bulmak tek başına raporu tamamlayamaz.

### Planer destilasyonu

Planlayıcı, herhangi bir araç çalışmadan önce soruyu görür. Bu nedenle küçük bir modelin soruyu üzerinde eğitilmesi ve daha büyük bir modelden çift planlaması mümkündür. ReWOO kağıdı 175B öğretmeninden eğitilmiş bir 7B planlayıcısını tanımlar.

### Planlama ve uygulama

Bir sabit plan, yeni bir sonuç sadece bir argümanı değiştirdiğinde çalışır. Bir yeniden planlayıcı bir sonuç görevi değiştirdiğinde adımların kendisini değiştirebilir.

Diyelim ki şehir sınırları içinde nüfusa ihtiyacınız var ve arama bir metro alanı tahminini gönderir.

### Plan ve eylem

Plan-and-Act, web navigasyonu gibi daha uzun görevler için bir planlayıcıyı eğitir. Örnek eylem dizilerinden planlar üretir. Bir uygulayıcı daha sonra planı bireysel eylemleri seçmek için kullanır.

### Hangisini seçmek için ne zaman

| Pattern | When |
|---------|------|
| ReAct | You need each observation to choose the next action |
| ReWOO | You know the dependencies before the first tool call |
| Plan-and-Execute | Some results require a change to the remaining steps |
| Plan-and-Act | You can train on long web or mobile action sequences |
| Tree of Thoughts | You can compare several candidate paths before choosing one (Lesson 04) |

Tek bir arama ve bir özet için doğrudan araçtan arayın.

```figure
rewoo-plan
```

## Yapın

Ders dizininden her iki uygulamayı da çalıştır.

```bash
python3 code/main.py
npx tsx code/main.ts
```

İlk seferde simülasyon yapan metro nüfusları kullanıldı .`11.2 million`E1 Paris'i bulur, E2 nüfusunu araştırır ve E3 sonuçları `11 million`Demo, iki uygulama stratejisi için karakter sayısını karşılaştırır. Sayılar demo'nun istekleri nasıl biçimlendirdiğine bağlıdır.

İkinci girişim arama başarısızlığı ile Almanya'nın başkenti için bağımsız bir arama ekliyor.

```text
FAILED LOOKUP
  E1 -> Paris
  E2 -> error: 503 unavailable
  E3 -> blocked: E2
  E4 -> Berlin
```

Çözücü Paris'i rapor ediyor ve nüfusun bulunmadığını işaret ediyor.

Demo , ön harfleri saklıyor .`error:`Bu kayıt kayıtları ve istisnaları yapılandırılmış hatalara dönüştürür. Kendi araçlarınızda, sıradan metinlerin yürütme durumunu değiştirmemesi için ayrı bir durum alanı gönderin.

Yükleme işlevi ayrıca birimleri kontrol eder.`HTTP 503`E2 şimdi kayıt kayıtları tarafından kabul edilen bir dizileri geri gönderir. E3 çalışır ve yanlış biçimlendirilmiş girişleri reddeder.

### Çağrıları doğrulayın

Uygulama için testleri yap.

```bash
python3 -m unittest discover -s code/tests -v
npx tsx --test code/tests/evidence.test.ts
```

Her iki başarısızlık vakaı da aynı son cevabı verir. Testler E3'in ilk durumda sıfır ve ikinci durumda bir çağrı aldığını kontrol eder. Sadece son cevabı okuyan bir test gereksiz bir araç çağrısını kaçırır.

## Kullan

Hesaplama sırasında kullanılan her girişin kimliğini ve gözden geçirilmesini tutun. Bir kaynak E2'yi düzeltirse, E3'yi ve E3'den elde edilen herhangi bir sonucu eskisini işaretleyin. E1 ve E4'i kendi girişleri geçerli kalırsa tutun.

Düzeltilmiş değeri hesaplamayı tekrarlayabilirsiniz. Daha sonraki bir adım raporunu e-posta ile göndermeye çalışıyorsanız, önce teslimat kaydını kontrol edin. Bir vakti geçince teslimat belirsiz kalır ve tekrarlanan arama ikinci bir kopya gönderebilir.

## Gönder

Kullanım`outputs/skill-rewoo-planner.md`Bir arama başarısız olursa hangi adımların hala çalışılabileceğini kontrol edin.

## Egzersizler

1. E3 ve E4 sonuçlarını birleştirmek için E5 ekleyin.
2. Başarılı bir dört adımlı planla başla.`11.2 million metro`- ...`11.8 million metro`E3'yi yeniden hesaplayın ve bir daha sermaye arama işleminin yapılmadığını kontrol edin.
3. Metro tahmininin yerine bir şehir nüfusunu talep edin ve kaynağın yanlış coğrafi bölgeyi döndüğünde yeniden planlayanın neyi değiştirmesi gerektiğine karar verin.
4. İstifadeleri paralel olarak yapın. Geçmiş zaman ve arama sayısını sıradan sürümle karşılaştırın.
5. Küçük bir modelin ve büyük bir öğretmenin planlarını karşılaştırın.

## Anahtar Terimler

| Term | Meaning |
|------|---------|
| ReWOO | Reasoning Without Observation. The planner specifies calls before workers collect results. |
| Plan-and-Execute | An executor runs planned steps and can request a revised plan. |
| Plan-and-Act | A planner trained on synthetic plans guides the actions of an executor. |
| Evidence reference | A placeholder such as `#E1` for the successful result of a named step. |
| Planner distillation | Training a smaller planner on plans produced by a larger model. |
| Blocked step | A step the executor skips because a required input is unavailable. |

## Daha Fazla Okumak

- [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323)
- [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572)
- [LangGraph Plan-and-Execute tutorial](https://docs.langchain.com/oss/python/langgraph/overview)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
