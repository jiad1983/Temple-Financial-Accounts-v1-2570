# คู่มือการนำขึ้นโฮสฟรี + ต่อโดเมนเนมของตัวเอง

โปรเจกต์นี้เตรียมไฟล์สำหรับ **Cloudflare Pages** (`public/_redirects`, `public/_headers`) และ **Firebase Hosting** (`firebase.json`, `.firebaserc`) ไว้ให้ครบแล้วครับ

---

## วิธีที่ A: Cloudflare Pages (แนะนำ — ฟรี เร็ว ไม่จำกัดปริมาณ)

1. ส่งออกโค้ดจาก AI Studio ไปที่ **GitHub** (หากยังไม่ได้ส่งออก)
2. สมัครและเข้าสู่ระบบที่ [https://dash.cloudflare.com](https://dash.cloudflare.com)
3. ไปที่ **Workers & Pages → Create → Pages → Connect to Git**
4. เลือก Repository ของแอปนี้ แล้วตั้งค่า Build ดังนี้:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
5. กด **Save and Deploy** → รอประมาณ 1–2 นาทีจะได้ลิงก์ฟรีเช่น `https://your-app.pages.dev`
6. (ถ้ามีโดเมนเนมของตัวเอง) ไปที่แท็บ **Custom domains → Set up a custom domain** แล้วกรอกชื่อโดเมนของคุณ ระบบจะเปิด HTTPS ให้ฟรีอัตโนมัติ

---

## วิธีที่ B: Firebase Hosting (ระบบเดียวกับฐานข้อมูลที่ใช้อยู่)

1. ติดตั้ง Firebase CLI บนเครื่องคอมพิวเตอร์ (ต้องมี Node.js):
   ```bash
   npm install -g firebase-tools
   firebase login
   ```
2. Build และอัปโหลดขึ้น Firebase Hosting:
   ```bash
   npm install
   npm run build
   firebase deploy --only hosting
   ```
3. จะได้ลิงก์ฟรี `https://gen-lang-client-0190961892.web.app` และสามารถต่อโดเมนตัวเองได้ที่ **Firebase Console → Hosting → Add custom domain**

---

## ขั้นตอนสำคัญหลังได้ลิงก์เว็บใหม่ (เพื่อให้ล็อกอิน Google ได้)

1. เปิด [Firebase Console](https://console.firebase.google.com/project/gen-lang-client-0190961892/authentication/settings)
2. ไปที่ **Authentication → Settings → Authorized domains**
3. กด **Add domain** แล้วเพิ่มชื่อโดเมนใหม่ของคุณ (เช่น `your-app.pages.dev` หรือ `yourdomain.com`)
4. เสร็จแล้วเปิดลิงก์ใหม่ด้วย **Chrome / Edge / Safari** เพื่อล็อกอิน ทดสอบสมัครวัด และกด **ติดตั้งแอปลงเครื่อง** ได้ทันทีครับ
