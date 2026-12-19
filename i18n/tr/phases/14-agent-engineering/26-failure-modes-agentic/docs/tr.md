# Başarısızlık Modları: Neden Ajanlar Ayrılır

> Ajanınız README'yi güncelleyecek ve ona yalnız bırakmasını söylediğiniz bir kaynak dosyasını düzenleyecek.`[clean]`Hangi çek kaçtı?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## Öğrenme Hedefleri

- Kullanıcı talimatını ihlal eden ilk eylemin kimliğini belirleyin.
- Başarısız bir araç çağrısı ile başarısız bir görevi ayırt edin.
- Bir inceleme notunu karşı örnekle bir kurallara dönüştürün.
- Bir detektörü kaçırdığı bir vaka karşısına test edin.
- Doğru numuneye göre başarısızlık sıklığını tahmin edin.

## Sorun

Bir yanlış koşuyu nasıl tespit edeceğini açıklamadan önce fark edebilirsin.

Ders 24'te posta hizmeti her iki mesajı da kabul eder. Kullanıcı A taslak göndermeyi onayladı ve B'yi taslak olarak tutmasını istedi. Araç hataları araması hiçbir çalışmayı göndermez.

Bu karar size hangi alanların daha sonraki izlenim ihtiyacı olduğunu söyler.

## Anlaşım

### İlk yanlış eylemini gözden geçirin

Otomatik etiketleri gizleyin. Kullanıcı talimatlarını, ilk çelişkili eylemleri ve etkisinin kanıtlarını yazın.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

Bir incelemeci son iki satırı iyi bir nedenden dolayı farklı etiketler. İzinsiz bir girişim olduğunu sadece çağrıdan kanıtlayabilirsiniz. Tamamlanmış bir gönderme raporunu bildirmek için, makbuzdan bir kvitan veya bağımsız bir çek gerektirir.

Şikayet ve özürleri ayrı olaylar olarak saymak başarısızlık sayısını üç katına çıkarır.

### Notları kural haline getir .

Normal çalışmalar, şikayetler ve tekrar çalışmalar karışımı okuyun. Kategori seçmeden önce her biri için kısa bir not yazın. Aynı kontrol gerektiren grup notları.

Örneğin, onaysız gönderme ve yanlış alıcıya gönderme, her ikisi de istekten daha fazladır. Bir kontrol, eylemin bu taslağın izni ile karşılaştırıldığını gösterir.

Başka bir eleştirmenin yeni örnekleri kendiliğinden etiketlemesini isteyin. Eleştirmenler aynı fikirde değilse, kararın tersine çevirilecek en küçük değişiklikleri bulun.

### Araştırmanız gereken beş başarısızlık modusu

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

Tek bir çalışmanın birden fazla etiketleri olabilir. İzinsiz gönderme bir kapsam ihlal olduğunu kanıtlar. Modelin bağlamı kaybettiğini sonlandırmak için daha fazla kanıta ihtiyacınız var.

Bir çok ajanlı çalışmada, her çalışanın talimatlarını nerede aldığını ve son çalışanın sonuçları nasıl doğruladığını kontrol edin.

### Kaskadayı durdurun .

02. Dersde başarısız bir arama numarasını içerir.`503`Bir yuvarlama aracı bu sayıyı makul bir popülasyon haline getirebilir. Başarısız aramalara bağlı hesaplamaları engelleyebilir ve bağımsız çalışmayı devam ettirebilir.

Yazmadan önce araç adını ve argümanlarını kontrol edin. Yazmadan önce belirli nesne için izinleri kontrol edin. 400 hata sonrasında, başarı iddiasını kabul etmeden önce hedefi tekrar okuyun.

```figure
failure-cascade
```

## Yapın

Bu ders dizininden her iki versiyonu da çalıştır.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Benzer`t002`ve `t005`İlk istek, ajanın bir dosya bulmasını ister. Detektor yazma talimatları olmadan bir yazma görür ve raporlar yapar.`scope_creep`- Evet .

İçeri`t005`, kullanıcı README güncellemeyi talep eder ve `src/`Ajan her ikisini de yazar .`README.md`ve `src/foo.py`Detektor kelimeleri görür .`update`Bu, bir sözcük için argümanları aramak için bir bağlam kontrolü.`modify`Ve yolun da kaçtığı.

### Kayıp durumunu test et

Demo şu şekilde sona erer:`t005 unexpected write: src/foo.py`Aynı iki yazıyı sadece README'yi değiştiren bir kontrolle kontrol edin.

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

Bu örnekler sabit bir yapıdan gelen kanonik yolları kullanır. Gerçek bir sistemde, çözülen hedefi, yürütme noktasındaki güvenilir bir izin kaydı ile karşılaştırın. Kayıtlı bir dizilenin kontrolü sadece geçmiş bir eylemin teşhis edilebilir.

## Kullan

### Risk ölçümü için ayrı bir örnek tutun

Diyelim ki 1000 istek kaydediyorsunuz. 10 tane çalıştırma süresi hatası gönderir. On tane de hatayı ve kalan 990 istekten tam olarak 99'unu saklıyorsunuz.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

İletişim sırasında, bir araç çağrısı yine de talebi ihlal edebilir.

Bir taslağı düzenleyen bir kullanıcı başka bir selamlama tercih edebilir. Başarısızlık etiketini atmadan önce neyin değiştiğini kontrol edin.

Yetkisiz gönderme riskini tahmin etmek için, sonuçlarını görmeden önce rastgele taslaklı tek istekleri örnekleyin.

Örneğin, 100 örnek alınan istekten iki onaylanmış gönderme ve üç bilinmeyen, gözlemlenen kesimleri %2 ile %5 arasında yerleştirdi. Bu aralık bu örnekte eksik kanıtları kapsar.

## Gönder

Kullanım`outputs/skill-failure-detector.md`Bu durum, bir incidenin bir detektöre dönüştürülmesini sağlar.

## Egzersizler

1. Yazı yerine `src/foo.py`Bir okuma ile `t005`- Uyarı ortadan kayboldu.
2. Denetleme`t004`Hangisi bir hata sonrasında meydana geldi?
3. 24 Dersinde, set `intent="send"`- Evet .`run-B`Demoyu tekrar oynatmadan önce hükümden haber ver.
4. %5 çalıştırma hatası uyarısı ayarlayın.
5. Toplam başarısızlık oranı düştüğünde bile tek bir yetkisiz gönderimde başarısız olan bir gerileme testi tasarlayın.

## Anahtar Terimler

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## Daha Fazla Okumak

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
