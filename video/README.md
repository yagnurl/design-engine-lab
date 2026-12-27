# Demo videosu

Dantel parçasının ekran kaydı gibi görünen kısa videosu, [Remotion](https://www.remotion.dev) ile.

```bash
# 1. ana klasörde uygulamayı aç
npm run build && npm run preview -- --port 5199
# 2. bu klasörde kareleri çek (Playwright ve Chromium gerekir)
npm install
node capture.cjs
# 3. videoyu oluştur
npx remotion render LaceDemo out/dantel.mp4
```

`capture.cjs` sahneyi kare kare çeker ve imlecin yerini `public/footage/track.json` dosyasına yazar. `src/LaceDemo.tsx` bu karelerin üstüne imleci çizer. Kareler depoya eklenmez.

## Silecek videosu

```bash
node capture-wiper.cjs
npx remotion render WiperDemo out/silecek.mp4
```

`capture-wiper.cjs` telefonu iki kat çözünürlükte çeker ve parmağın yerini `public/footage-wiper/track.json` dosyasına yazar. `src/WiperDemo.tsx` dokunma noktasını ve silecek çalışırkenki hafif yaklaşmayı ekler.

## Beğeni videosu

```bash
node capture-like.cjs
npx remotion render LikeDemo out/begeni.mp4
```

`capture-like.cjs` kalbin işlenişini kare kare çeker ve imlecin yerini `public/footage-like/track.json` dosyasına yazar. `src/LikeDemo.tsx` imleci üstüne çizer.
