# ร้านค้า 1 & ดอยดาว คอฟฟี่ — React + TypeScript WebGL Liquid Glass Admin Suite

เว็บแอปบัญชีร้านค้าและแอดมิน **WebGL Liquid Glass** พัฒนาด้วย **React 19 + TypeScript + Vite + Tailwind CSS v4** ใช้งานได้**ฟรี 100% ไม่ต้องผูกบัตรเครดิต**

- **เว็บออนไลน์ (GitHub Pages — ฟรีตลอดชีพ):** https://prom52477-max.github.io/shop1-ledger/
- **Google Colab ฟรี (T4 GPU สำหรับสแกนรูป AI):** https://colab.research.google.com/github/prom52477-max/shop1-ledger/blob/main/colab/shop1_vision_colab.ipynb
- **รองรับ Cloudflare Pages ด้วย:** เชื่อมต่อรีโพนี้แล้วตั้ง Build command `npm run build`, Output directory `dist`

## จุดเด่นล่าสุด

1. **เปิดมาเป็นข้อมูลจริง 100% ทันที ("ร้านค้า 1"):**
   - เริ่มต้นสะอาดที่ `฿0` / `0 รายการ` ไม่มีข้อมูลสมมติปน พร้อมปุ่ม **`+ เพิ่มข้อมูล`** เพิ่มรายรับ รายจ่าย สมุดเซ็นของ ของรอวางขาย และคลังราคาได้ทันทีทั้ง 5 หน้า
   - ยังสลับไปดู **"โหมดตัวอย่าง (ดอยดาว คอฟฟี่)"** เพื่อชมแผนที่ประเทศไทยและกราฟตัวอย่างได้ตลอด
2. **รองรับครบ 4 ขนาดหน้าจอ & ลื่น 60fps ไม่กระตุกทุกอุปกรณ์:**
   - **มือถือ (`< 640px`):** แถบเมนูล่าง 5 แท็บ + แถบปุ่มเพิ่มด่วน + Slide-Over Drawer (ไม่ใช้ `backdrop-filter` ตอนเลื่อนเพื่อลื่น 60fps)
   - **แท็บเล็ต (`640–1023px`):** Grid 2 คอลัมน์เต็มจอ ปุ่มเพิ่มด่วนขึ้นบรรทัดใหม่อัตโนมัติ
   - **โน้ตบุ๊กจอเล็ก/เตี้ย (`1024–1099px` หรือเตี้ยกว่า `740px`):** Sidebar ซ้าย + Grid เลื่อนแนวตั้ง
   - **คอมพิวเตอร์ / Full HD / 4K (`>= 1100×740`):** **WebGL1 SDF Liquid Glass Shader** ขยายเต็มขอบจอแบบ dynamic ไม่มีขอบดำ, Demand-Driven (`0% GPU` ตอนอยู่นิ่ง/เปิดโมดัล), 2-tap normal, FPS Watchdog และ lazy-load โมดัลหนักทั้งหมด (JS เริ่มต้นแค่ ~265 KB gzip)
3. **ซิงก์ฐานข้อมูล Firebase ฟรี (Spark Plan — ไม่ต้องผูกบัตร, Optional):**
   - เชื่อมต่อ Cloud Firestore + Google Sign-In แบบ BYO Config ในหน้า **ตั้งค่า / ความปลอดภัย** (โหลด SDK แบบ lazy — `0 KB` overhead ถ้ายังไม่เปิดใช้)
   - รวมไฟล์ Security Rules แบบ owner-only ไว้ที่ [firestore.rules](firestore.rules) (ให้กดคัดลอกไปวางได้ในคลิกเดียว)
   - เก็บข้อมูลจริงใน `localStorage` (`shop1_pro_ledger_v1`) ทำงานได้แม้ออฟไลน์ ไม่ส่งออก API Key / Firebase config / PIN ในไฟล์สำรอง `.JSON`
4. **WebGL Liquid Glass "Melt" & ฉากดอยหมอกเช้า/ค่ำ:**
   - ฉากหลังวาดด้วย Canvas 2D ทั้งเช้าและกลางคืน (5 สันเขา, แถบหมอกขาว, เจดีย์คู่บนสันเขาชั้น 2, ทะเลสาบสะท้อน, ต้นสน, ดาว/ดวงจันทร์/ไฟหมู่บ้าน)
   - ท่าเปลี่ยนหน้า **Melt** (`sminPoly` `k` สูงสุด `150`, คีย์ `1`–`5`) และสวิตช์เช้า/ค่ำ (คีย์ `n`)
   - ใช้ไอคอน `lucide-react` เท่านั้น **ไม่มี emoji**
5. **ฟีเจอร์ร้านค้า 1 ครบ 100% & ระบบความปลอดภัย:**
   - บัญชีรายรับ-รายจ่าย, สมุดเซ็นของ (โน๊ตค้างจ่ายรายชิ้น + จ่ายบางส่วน), ของรอวางขาย, สแกนรูป AI 4 โหมด (Google Colab T4 ฟรี / Gemini AI Studio ฟรี), Pastel Spiral Notebook PDF/PNG/Share Studio (`jsPDF` + `Mali`), Command Palette (`Ctrl+K`)
   - CSP เข้มงวด, `no-referrer`, PBKDF2-HMAC-SHA256 PIN Lock + brute-force lockout + idle auto-lock, Anti-SSRF HTTPS-only Colab validator, CSV formula guard, prototype-pollution-safe JSON import, Audit Log, และ `ErrorBoundary`

## รันและบิลด์โปรเจกต์

```bash
npm install
npm run dev        # โหมดพัฒนา
npm run typecheck  # ตรวจ TypeScript (tsc --noEmit)
npm run build      # บิลด์เว็บมาตรฐานใน dist/
```
