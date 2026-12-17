# Futbolcu Tahmin Oyunu

Tarayıcıda çalışan futbolcu tahmin oyunu prototipi. Kurulum veya paket indirme gerektirmez.

## Açma

`index.html` dosyasını tarayıcıda aç. Sağ üstten Türkçe veya İngilizce seçilebilir. 1–4 kişilik maç ve kural tablosu aynı sayfadadır. Her futbolcu turu 1 dakika sürer; süre oyuncular arasında geçerken ve ipucu istenirken işlemeye devam eder. Maç bitince **Yeni maç başlat** düğmesi kurulum ekranına döndürür; katılımcı sayısını yeniden seçebilirsin.

Cevap kontrolü tam adı, alternatif adları ve futbolcunun soyadı/bileşik soyadını kabul eder. Örneğin “Mohamed Salah” için “Salah”, “Robin van Persie” için “Van Persie” de doğru yanıttır.

Rating kararları admin tarafından, maç sırasında oyuncuya gösterilmeden verilir. EA FC 27 ile güvenli biçimde eşleşen OpenFootballBase profillerinde bonus grubu şu eşiklerle belirlenir: OVR 74 ve altı `1-4` (yanıp sönen yıldız, ×5), OVR 75 rating 5 (sabit yıldız, ×2), OVR 76 ve üstü `6+` (normal puan). Belirsiz veya eşleşmeyen isimlerin mevcut admin kararları korunur. Eşleşmeler `data/ea_fc_27_catalog_matches.csv` dosyasında denetlenebilir. EA rating alanları oyuncuya gösterilmez; cevap açıldığında eşleşen profillerin mevkii gösterilir.

Emekli oyuncu sınırı kariyer geçmişindeki kulüp dönemlerinden tahmin edilir: açık bitiş tarihi olan kayıtlar emekli sayılmaz; son kayıtlı kulüp dönemi 2020 veya daha eski bitenler emekli kabul edilir. Bu profiller 5 turluk maçta en fazla 1, 10 turluk maçta en fazla 2 kez seçilir. Kaynak kariyer geçmişi eksik olabileceğinden bu, kesin emeklilik doğrulaması değildir.

Tamamlanan maçlardaki oyuncu puanları tarih ve saat ile en iyi 100 skor listesine eklenir. Skor tablosu bu tarayıcının `localStorage` alanında tutulur; GitHub Pages üzerinde oyuncular arasında cihazlar arası ortak kayıt yapılmaz.

## Soru havuzunu düzenleme

Elle hazırlanan başlangıç profilleri `players.js` dosyasındadır. Wikidata kataloğu `data/wikidata_player_catalog.json`, OpenFootballBase kataloğu `data/openfootballbase_player_catalog.json` içindedir; tarayıcı sürümleri aynı adlı `.js` dosyalarıdır. `data/player_exclusions.csv`, oyunda sorulmayacak oyuncuları ve çıkarılma gerekçelerini tutar; ana katalog kayıtları geri alınabilmesi için korunur. CSV değişince tarayıcı listesini `python scripts/build_player_exclusions.py` ile yenile. Rating 6+ grubundaki 15 oyuncu ve Transfermarkt kaynaklarında kariyerinde en az €10M transfer bedeli görülen 18 ek oyuncu havuza alındı. Transfer bedeli ölçütü kanıtlanmış transfer ücretini kullanır; piyasa değeri bunun yerine geçmez. İlk toplu elemede EA FC OVR 74 ve altı, belirlenen Asya doğumlu profiller ve eldeki EA kulüp örnekleminde Avrupa kulübüyle eşleşmeyen Amerika/Afrika doğumlu profiller çıkarıldı. Son kategori yaklaşık bir filtredir; kulüp ülkeleri tüm katalog için tutulmuyor. Oyun, en az dört kulüp geçmişi olan kayıtları kullanır.

Wikidata alanları CC0'dır. OpenFootballBase kariyer ve ödül verileri Wikipedia (CC BY-SA 4.0), Wikidata (CC0) ve OpenFootball oyuncu dizininden (CC0) derlenir. EA puanları ve güncel takım bilgisi [EA FC 27 puan veritabanından](https://www.ea.com/games/ea-sports-fc/ratings) alınır; geçmiş kulüp ipuçları EA verisinden üretilmez. Katalogdaki fotoğraflar OpenFootballBase'ın non-free lisanslı olanları çıkardığı fotoğraf alanından alınır; sonuç kartındaki Wikipedia bağlantısı oyuncu maddesine gider. Atıflar sayfanın altbilgisinde de gösterilir. Veriler topluluk katkılı olduğundan eksik veya hatalı olabilir. Otomatik ipuçları kariyer yılları, doğum yeri, kulüp geçmişi ve varsa ödül gibi kayıtlı olguları harmanlar: ilk ipucunda ülke ve kariyer kulübü; ikinci ipucunda doğum yeri ve başka bir kulüp; sonraki ipuçlarında kariyer olgusu/başarısı ve tam kulüp listesi görünür. Millî takımın şampiyon kadrosunda listelenme ipucu oyuncunun maçta oynadığını iddia etmez. Kataloğu yenilemek için `python -m pip install duckdb`, `python scripts/import_openfootballbase_catalog.py --limit 2500`, `python scripts/enrich_player_countries.py` ve EA bonus eşiklerini yeniden eşleştirmek için `python scripts/enrich_ea_ratings.py` komutları kullanılır. Ülke alanı için Wikidata'da önce sporcunun temsil ettiği ülke (P1532), bu yoksa tek vatandaşlık kaydı (P27) tercih edilir; birden fazla vatandaşlık varsa ülke uydurmak yerine boş bırakılır. Ana ekrandaki açık kariyer dönemi sayısı kaynak kayıtlarına göre yaklaşık aktiflik göstergesidir, kesin aktif oyuncu sayısı değildir.

Elle hazırlanan kayıtlar şu alanları kullanır:

```js
{ id, name, aliases, country, flag, rating, clubs, clues }
```

`clues` dizisinde dört ipucu bulunmalı ve sıralama zordan kolaya gitmelidir. `rating` alanı hedef kitleye göre elle belirlenir: 1–4 rating için tur puanı ×5 ve yanıp sönen yıldız, 5 rating için ×2 ve sabit yıldız, 6–10 için normal puan uygulanır. Rating boşsa bonus yoktur. Çarpan, ek ipucu cezasından sonra hesaplanan puana uygulanır.
