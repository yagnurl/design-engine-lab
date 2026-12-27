# Design Engine Lab

Gündelik arayüzler, gerçek malzemelerle. Her parça tek bir fikri anlatır ve kendi klasöründe tek başına durur.

| Parça | Ne anlatıyor | Teknik |
| :-- | :-- | :-- |
| [İlmek ilmek beğeni](src/pieces/like) | Beğeni elde işlenir. | DOM ve canvas |
| [Plak köşesi](src/pieces/records) | Hangisi öne gelirse o çalar. | Three.js, kodla üretilen ses |
| [Bildirim sileceği](src/pieces/wiper) | Bildirimler yağdığında silecek çalışır. | DOM ve CSS |
| [Dantel ekran koruyucu](src/pieces/lace) | Kullanılmayan ekranın üstü örtülür. | Three.js, kumaş simülasyonu |

## Çalıştırmak

```bash
npm install
npm run dev
```

`npm run build` tipleri denetler ve statik siteyi `dist/` klasörüne yazar.

## Klasör düzeni

```
src/
  pieces/<parça>/   her animasyon kendi klasöründe
  lab/              ortak araçlar: döngü, ışık, kamera
  gallery/          ana sayfa ve parça sayfası
```

- Parçalar birbirinin kodunu kullanmaz. Biri silinince diğerleri çalışmaya devam eder.
- Kod, ancak ikinci bir parçada da gerekince `lab/` klasörüne taşınır.

## Yeni parça eklemek

`src/pieces/<ad>/` klasörünü aç ve içine şunları koy:

- `README.md`: hikâyesi
- `meta.ts`: başlık, tek cümle, renkler, tarih
- `index.tsx`: bileşen
- `poster.jpg`: galeri kapağı

Galeri klasörü kendisi bulur. Parçanın adresi `#<ad>` olur.

## Video çekmek

Adrese `?capture` eklenince (`/?capture#lace`) animasyon durur ve `window.__step(saniye)` çağrısını bekler. Böylece bir betik her kare için ekran görüntüsü alıp akıcı bir video çıkarabilir. `window.__crop(ölçek, x, y)` görüntünün bir noktasına yaklaşır.
