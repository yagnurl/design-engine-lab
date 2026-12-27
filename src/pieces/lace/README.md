# Dantel ekran koruyucu

Türkiye'de pek çok evde televizyonun üstü, kullanılmadığında üçgen bir dantelle örtülür. Bu parça aynı alışkanlığı MacBook ekranına taşır: ekran boşta kalınca dantel iner, sen dönünce onu elinle kaldırırsın.

## Nasıl davranır

- Dantel elle tutulur. Biraz çekip bırakırsan yerine döner, daha çok çekersen ilmek ilmek kapaktan kayıp eline gelir.
- Elinden bırakınca bilgisayarın tabanına düşer. Kapağın üst kenarına yakın bırakırsan yerine oturur.
- 4 saniye dokunulmazsa düştüğü yerden kalkıp ekranı yeniden örter, menü çubuğu ve dock kaybolur.
- Fare üstünden geçerken dantel hafifçe kıpırdar.
- "Tam ekran" ekran koruyucunun kendisini gösterir. Esc ile çıkılır.
- Sistemde hareket azaltma açıksa dantel inmez, yerinde belirir.

## Dosyalar

| Dosya | Görevi |
| :-- | :-- |
| `motifs/televizyon.ts` | Dantelin deseni: eski televizyon örtüsü (küçük çiçekler, kare boşluklar, fistolu kenar) |
| `yarn.ts` | İlmekler: zincir, trabzan, pikot. Deseni renk ve kabartma dokusuna çevirir |
| `cloth.ts` | Kumaş fiziği |
| `laptop.ts` | Bilgisayar ve masaüstü resmi |
| `scene.ts` | Işık, kamera, örtme ve elle tutma |

## Yeni dantel eklemek

`motifs/` içine `Motif` tipinde yeni bir fonksiyon yaz ve bileşene ver: `<Lace motif={yeniMotif} />`. Üst kenar (-1, 0) ile (1, 0) arasında, uç (0, 1) noktasındadır.
