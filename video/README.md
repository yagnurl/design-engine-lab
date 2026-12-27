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
