# Dantel ekran koruyucu

Türkiye'de pek çok evde televizyonun üstü, kullanılmadığında üçgen bir dantelle örtülür. Bu parça aynı alışkanlığı MacBook ekranına taşır: ekran boşta kalınca dantel iner, sen dönünce kalkar.

## Nasıl davranır

- 2,6 saniye dokunulmazsa dantel iner, menü çubuğu ve dock kaybolur.
- Fare hafifçe kıpırdarsa dantel salınır. Gerçekten oynarsa sağ köşesinden çekilip kalkar.
- "Tam ekran" ekran koruyucunun kendisini gösterir. Esc ile çıkılır.
- Sistemde hareket azaltma açıksa dantel inmez, yerinde belirir.

## Dosyalar

| Dosya | Görevi |
| :-- | :-- |
| `motifs/crochet.ts` | Dantelin deseni |
| `yarn.ts` | İlmekler: zincir, trabzan, pikot. Deseni renk ve kabartma dokusuna çevirir |
| `cloth.ts` | Kumaş fiziği |
| `laptop.ts` | Bilgisayar ve masaüstü resmi |
| `scene.ts` | Işık, kamera, iniş ve kalkış |

## Yeni dantel eklemek

`motifs/` içine `Motif` tipinde yeni bir fonksiyon yaz ve bileşene ver: `<Lace motif={yeniMotif} />`. Üst kenar (-1, 0) ile (1, 0) arasında, uç (0, 1) noktasındadır.
