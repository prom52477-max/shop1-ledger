# ดอยดาว คอฟฟี่ & ร้านค้า 1 — React + TypeScript WebGL Liquid Glass Admin Suite

เว็บแอปแอดมินร้านกาแฟตัวอย่าง **"ดอยดาว คอฟฟี่"** พร้อมสลับใช้งาน **ข้อมูลจริง "ร้านค้า 1"** พัฒนาด้วย **React 19 + TypeScript + Vite + Tailwind CSS v4 + WebGL1 SDF Liquid Glass Shader** ใช้งานได้**ฟรี 100%** ไม่มีค่าบริการรายเดือน

- **เว็บออนไลน์ (GitHub Pages):** https://prom52477-max.github.io/shop1-ledger/
- **Google Colab ฟรี (T4 GPU):** https://colab.research.google.com/github/prom52477-max/shop1-ledger/blob/main/colab/shop1_vision_colab.ipynb
- **เก็บข้อมูลในเครื่อง:** ใช้ `localStorage` (`shop1_pro_ledger_v1`) แยกโหมดตัวอย่าง (`ดอยดาว คอฟฟี่`) กับโหมดข้อมูลจริง (`ร้านค้า 1`) และไม่ส่งออก API Key / PIN ในไฟล์สำรอง `.JSON`

## ฟีเจอร์หน้าแอดมิน WebGL Liquid Glass & Melt Transitions

1. **ฉากหลังวาดด้วย Canvas 2D (ไม่ใช้รูปภาพ):**
   - **โหมดเช้า (ดอยหมอกยามเช้า):** ท้องฟ้าไล่สีฟ้าเป็นส้มอ่อน ดวงอาทิตย์เรืองแสงและลำแสง เมฆบาง สันเขา 5 ชั้นพร้อมแถบหมอกขาว เจดีย์คู่บนสันเขาชั้นที่ 2 ทะเลสาบสะท้อนภูเขา ริ้วน้ำ หาดทรายซ้ายล่าง ต้นสนสองข้าง
   - **โหมดกลางคืน:** ท้องฟ้ากรมท่า ดวงดาว ดวงจันทร์ แสงไฟหมู่บ้านสีส้มสะท้อนทะเลสาบ
   - สร้างภาพเบลออีกชุดเป็นเนื้อกระจกฝ้าให้ WebGL shader
2. **การ์ดกระจกเหลว (Fullscreen WebGL1 SDF Shader):**
   - ส่งตำแหน่งการ์ดแบบ rounded rectangle เข้า SDF shader หักเหแสงที่ขอบตาม normal แยกสี RGB เล็กน้อย ปรับโทนกระจกขาว/กรมท่าตามพื้นหลังเพื่อให้อ่านง่าย ขอบบนซ้ายสะท้อนแสง เงานุ่ม และแสงวาวตามเมาส์
3. **ท่าเปลี่ยนหน้า "Melt" (1.1 วินาที) & สวิตช์เช้า/ค่ำ (1.4 วินาที):**
   - 5 หน้าหลัก: **ภาพรวม (`1`)**, **ลูกค้า (`2`)**, **การเงิน (`3`)**, **สินค้า (`4`)**, **ผู้ช่วย AI (`5`)**
   - กด `1`–`5` เปลี่ยนหน้าแบบหลอมรวมด้วย `sminPoly` (`k` สูงสุด `150`) รองรับทั้งแป้นไทยและอังกฤษ
   - กด `n` หรือสวิตช์มุมขวาบนสลับเช้า/ค่ำ คำทักทายเปลี่ยนเป็น "สวัสดีตอนเช้า" / "สวัสดีตอนค่ำ"
   - เนื้อหาครบ: Sparkline KPI, กราฟรายได้ 30 วัน + จุดพีค, Donut เป้าวันนี้ + แท่งรายชั่วโมง, แผนที่ประเทศไทยแบบจุด (เชียงใหม่ กรุงเทพฯ ขอนแก่น), Heatmap 7 วัน × 06:00–21:00, กราฟกระแสเงินสด 12 เดือน, งบประมาณสีแดงเมื่อเกินงบ, ภาพสินค้า SVG 4 แบบ, AI Agent 3 ตัว (**น้องดาว**, **น้องคั่ว**, **น้องบัญชี**) และบันทึก Live
4. **ไอคอน SVG และฟอนต์ในเครื่อง:**
   - ใช้ไอคอน `lucide-react` เท่านั้น **ไม่มี emoji**
   - บันเดิลฟอนต์ **IBM Plex Sans Thai**, **Inter**, และ **Mali** (เฉพาะชุด `thai` + `latin`) ใช้งานออฟไลน์ได้

## ฟีเจอร์ร้านค้า 1 ที่เก็บไว้ครบ 100%

- **รายรับ-รายจ่าย (`Ledger`):** ตารางค้นหา กรองหมวด/ช่วงเวลา แก้ไข/ลบ พร้อม Undo
- **สมุดเซ็นของ (`Credit Book`):** โน๊ตค้างจ่ายรายชิ้น สรุปรายลูกค้า จ่ายบางส่วน/จ่ายครบ พร้อมลงบัญชีรายรับอัตโนมัติ
- **ของรอวางขาย (`Shelf Tracker`):** ติดตามของหลังร้านที่ยังไม่เอาออกไปวาง พร้อมเปอร์เซ็นต์ความพร้อมแต่ละโซน
- **สแกนรูป AI & คิดเงิน (`Photo Scanner` 4 โหมด):**
  - `checkout` (คิดเงินหน้าร้าน), `credit_log` (ถ่ายรูปบันทึกเซ็นของ), `receipt` (อ่านบิลซื้อของ), `restock` (รับของเข้าหลังร้าน)
  - คลังราคาสินค้า CRUD + นำเข้า/ส่งออก CSV, ส่วนลด (`฿`/`%`), `VAT 7%`, คำนวณกำไร และเงินทอน
  - **Dual Free AI Provider:** ใช้ **Google Colab Free T4 GPU** (`colab/shop1_vision_colab.ipynb`) เป็นค่าเริ่มต้น หรือสลับเป็น **Gemini AI Studio** ฟรี (`@google/genai` Interactions API)
- **Pastel Spiral Notebook PDF / PNG / Share Studio:**
  - สร้างไฟล์สมุดโน้ตสันห่วงสีพาสเทล (ฟอนต์ `Mali` + `jsPDF`) หรือสลับโหมดใบเสร็จทางการ รองรับดาวน์โหลด PDF, PNG, พิมพ์ และ Web Share API
- **Command Palette (`Ctrl+K` / `⌘K`):** ค้นหาเมนูและสั่งสร้างรายการด่วน

## ระบบความปลอดภัยครบวงจร (Security Suite)

- **Content Security Policy (CSP) & `no-referrer`:** จำกัดแหล่งสคริปต์ ฟอนต์ รูปภาพ และการเชื่อมต่อเฉพาะ `self`, `https://*.trycloudflare.com`, และ `https://generativelanguage.googleapis.com`
- **Admin PIN Lock (Web Crypto PBKDF2-HMAC-SHA256):** เข้ารหัส `120,000` รอบ + random 16-byte salt, ป้องกัน brute-force (ล็อก 30 วินาทีเมื่อผิด 5 ครั้ง), ล็อกอัตโนมัติเมื่อไม่ได้ใช้งาน (Idle Auto-Lock) พร้อมตัววัดความแข็งแรงของ PIN และปุ่มแสดง/ซ่อนรหัส
- **Anti-SSRF Colab URL Validator:** อนุญาตเฉพาะ `https://` และบล็อก IP ภายใน/`http://` เช่น `http://127.0.0.1:8000` พร้อมบันทึกลง Audit Log
- **OWASP CSV Formula Injection Guard:** ป้องกันอักขระนำหน้า `=`, `+`, `-`, `@`, `\t`, `\r`
- **Safe JSON Import:** ป้องกัน prototype pollution, จำกัดขนาดไฟล์ `5 MB` และจำนวนไม่เกิน `5,000` แถว พร้อมตรวจสอบช่วงตัวเลข
- **Image Upload & Submit Guards:** ตรวจ MIME allowlist, จำกัดขนาดรูป `15 MB`, และ `useSubmitGuard` ป้องกันการกดซ้ำ
- **Security Audit Trail & `ErrorBoundary`:** บันทึกเหตุการณ์ความปลอดภัยในเครื่อง และดักจับ error เพื่อไม่ให้แอปค้าง
- **Hardened Colab Notebook (`colab/shop1_vision_colab.ipynb`):** สุ่ม PIN 6 ตัวอักษรอัตโนมัติ, ตรวจรหัสด้วย `hmac.compare_digest`, Rate Limit `20 req/min` ต่อ IP, จำกัดขนาดรูป `10 MB` base64 และ `Image.MAX_IMAGE_PIXELS = 25_000_000`

## รันและบิลด์โปรเจกต์ (React + TypeScript)

```bash
npm install
npm run dev        # โหมดพัฒนา
npm run typecheck  # ตรวจ TypeScript (tsc --noEmit)
npm run build      # บิลด์เว็บมาตรฐานใน dist/
```

หมายเหตุ: โค้ดแอปพลิเคชันทั้งหมดเขียนด้วย **React + TypeScript** ใน `src/` ส่วน [index.html](index.html) (28 บรรทัด) เป็นเพียงไฟล์เปิดหน้าเว็บมาตรฐานที่เบราว์เซอร์ต้องใช้เพื่อโหลด `<div id="root">` และ `src/main.tsx`
