# ⚙️ توثيق الـ CI/CD Pipeline

يعتمد مشروع **مونة الجدّات** على تكامل مستمر (CI) عبر **GitHub Actions** ونشر مستمر (CD) عبر **Railway** لضمان جودة الكود واستقرار النسخة المنشورة.

---

## 1. مرحلة التكامل المستمر (CI — GitHub Actions)
الملف: `.github/workflows/ci.yml`

يُشغَّل الـ Pipeline تلقائياً عند كل `push` على فرعي `main` و `develop` أو عند فتح `Pull Request` نحو `main`، ويمر بالمراحل التالية:

1. **تجهيز البيئة (Setup):** سحب الكود وتثبيت بيئة Node.js مع تفعيل الكاش لـ `npm` لتسريع التنفيذ.
2. **تثبيت الاعتماديات (Install):** تنفيذ `npm ci` لضمان تطابق الحزم مع `package-lock.json`.
3. **توليد عميل قاعدة البيانات (Prisma Generate):** تنفيذ `npx prisma generate` للتحقق من سلامة `prisma/schema.prisma` وتوليد الأنواع (Types).
4. **البناء (Build):** تنفيذ `npm run build` للتحقق من عدم وجود أخطاء TypeScript وتجهيز مجلد `dist/`.
5. **الاختبار (Testing):** تشغيل الاختبارات الآلية (`npm run test`) للتحقق من سلامة الوحدات قبل السماح بالدمج.

---

## 2. مرحلة النشر المستمر (CD — Railway)
يرتبط المستودع مباشرةً بمنصة **Railway** على فرع `main`:

1. عند نجاح الـ CI ودمج التغييرات في `main`، تبدأ Railway عملية البناء تلقائياً.
2. يتم تثبيت الحزم وتوليد عميل Prisma وتطبيق الترحيلات (`npx prisma migrate deploy`) على قاعدة بيانات **PostgreSQL (Neon)**.
3. يتم بناء وتشغيل التطبيق (`npm run start:prod`) مع حقن المتغيرات البيئية الآمنة (`DATABASE_URL`, `REDIS_URL`, `JWT_*`, `CLOUDINARY_*`) من إعدادات البيئة في Railway.
4. يتوفر التوثيق التفاعلي مباشرةً بعد النشر على المسار `/api/docs`.