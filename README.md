<div align="center">

# 🍯 مونة الجدّات — Grandmas Mouneh

### منصة تربط الجدّات اللواتي يطبخن بمن يشتاق لأكل البيت
**صندوق أنيق من مونة وجبات بيتية، ومعه رسالة صوتية بصوت الجدّة نفسها عبر رمز QR**

![NestJS](https://img.shields.io/badge/NestJS-TypeScript-E0234E?logo=nestjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-DB-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-Cache-DC382D?logo=redis&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime-010101?logo=socketdotio&logoColor=white)
![E2E](https://img.shields.io/badge/E2E_tests-188_requests-2EA44F)

</div>

---

## 👀 لمحة سريعة

**الفكرة:** ناس كثيرون (طلاب، مغتربون، أسر عاملة) يشتاقون لأكل البيت وطعم المونة وليس لديهم وقت لتحضيرها، وجدّات كثيرات لديهن المهارة والوقت وليس لديهن قناة بيع ودخل. **مونة الجدّات** تربط الطرفين: الزبون يختار صندوقاً (أو منتجات) من جدّة محددة حسب الموسم، بشراء مباشر أو **اشتراك دوري**، مع هدية وتغليف وشحن محلي ودولي، ويصله مع الصندوق **صوت الجدّة** عبر QR.

**نموذج الربح:** عمولة المنصة **10%** من كل طلب، و**90%** تذهب للجدّات.

**هذا المستودع** هو الجانب الخلفي (Back-End API) كاملاً: مصادقة وجلسات، كتالوج، محفظة مالية، طلبات ودفع وتوصيل، اشتراكات تُفوتَر تلقائياً، طلبات خاصة للأعراس، إشعارات لحظية، ولوحة إحصائيات للمدير.

> المشروع مبني على فكرة «مونة الجدّات» من بنك أفكار الشركات (Freelancers Hub — GlocalShift / صندوق عبد العزيز الغرير لتعليم اللاجئين).

### المشروع بالأرقام

| 🔌 | 🗄 | 🧩 | 🧪 |
|:---:|:---:|:---:|:---:|
| **69** نقطة نهاية REST | **22** جدولاً و **14** enum | **14** وحدة NestJS | **188** اختبار E2E آلي |

---

## 📑 الفهرس

1. [ما الذي يميّز المشروع تقنياً](#-ما-الذي-يميّز-المشروع-تقنياً)
2. [الأدوار والخدمات](#-الأدوار-والخدمات)
3. [المعمارية](#-المعمارية)
4. [التشغيل السريع](#-التشغيل-السريع)
5. [نموذج البيانات (ERD)](#-نموذج-البيانات-erd)
6. [رحلة الطلب والمنطق المالي](#-رحلة-الطلب-والمنطق-المالي)
7. [سلامة البيانات تحت التزامن](#-سلامة-البيانات-تحت-التزامن)
8. [الأمان](#-الأمان)
9. [الأتمتة والأداء](#-الأتمتة-والأداء)
10. [قائمة الـ API](#-قائمة-الـ-api)
11. [الاختبار](#-الاختبار)
12. [جرّبه بنفسك في 5 دقائق](#-جرّبه-بنفسك-في-5-دقائق)
13. [أسئلة متوقعة وأجوبتها](#-أسئلة-متوقعة-وأجوبتها)
14. [حدود الإصدار الحالي](#-حدود-الإصدار-الحالي)

---

## ⭐ ما الذي يميّز المشروع تقنياً

| | الميزة | كيف |
|---|---|---|
| 💰 | **محاسبة مالية صحيحة** | حجز المبلغ عند الطلب وتسوية عند التسليم، `Decimal` لكل المبالغ، وتحقق أن مجموع الدفعات + العمولة + الشحن = إجمالي الطلب تماماً |
| 🔒 | **سلامة تحت التزامن** | معاملات `Serializable` مع إعادة محاولة، وخصم المخزون والرصيد بتحديثات شرطية ذرّية: لا بيع زائد ولا رصيد سالب |
| ♻️ | **Idempotency** | إعادة إرسال نفس الطلب لا تخصم مرتين (مفتاح UUID + بصمة SHA-256 للطلب) |
| 🔐 | **جلسات JWT حقيقية** | Refresh Token Rotation مع **كشف إعادة الاستخدام**، وحظر فوري لأن الدور يُقرأ من قاعدة البيانات لا من التوكن |
| 🛡 | **آمن افتراضياً** | كل المسارات محمية ما لم تُوسَم `@Public()` صراحة؛ رفض أي حقل زائد؛ فحص بصمة الملفات المرفوعة |
| ⚡ | **كاش ذكي** | Redis بإبطال «بالأجيال»، وإن تعطّل Redis يستمر النظام من قاعدة البيانات |
| 🤖 | **أتمتة** | فوترة الاشتراكات كل ساعة بآلية تمنع الفوترة المزدوجة، وإلغاء طلبات البطاقة المنتهية تلقائياً |
| 📡 | **إشعارات لحظية** | Socket.IO بتحقق من الأصل والتوكن |
| 🧪 | **اختبار شامل** | 188 طلباً في 12 مجموعة تغطي كل دور وكل مسار خطأ، وتعمل بـ Newman |

---

## 👥 الأدوار والخدمات

### الأدوار

يُقرأ الدور من قاعدة البيانات عند **كل طلب** (ليس داخل التوكن)، فأي تغيير أو حظر يسري فوراً.

| الدور | كيف يُنشأ | ماذا يستطيع |
|---|---|---|
| **الزبون** `CUSTOMER` | تسجيل عادي | يتصفح، يشتري، يشترك، يشحن محفظته، يدير عناوينه، يطلب طلبيات خاصة، يتتبع طلبه |
| **الجدّة** `GRANDMA` | تسجيل عادي | تدير منتجاتها وملفها وصورها، تسجّل رسائل صوتية، ترى طلباتها وأرباحها (90%)، **محفظة للعرض فقط** |
| **المدير** `ADMIN` | **Seed فقط** — لا يُنشأ من التسجيل | التصنيفات، الصناديق، جدّة الشهر، حظر المستخدمين، حالة الطلبات والشحن، تسعير الطلبات الخاصة، الإحصائيات |

### الخدمات الثماني في وثيقة الفكرة، وكيف تحققت

| # | الخدمة | التنفيذ |
|---|---|---|
| 1 | اختيار الجدّة والأكلة حسب الموسم | كتالوج عام (`items` / `boxes` / `categories` / `grandmas`) مع بحث وفلترة بالموسم والتصنيف والجدّة وترتيب وترقيم |
| 2 | اشتراك أسبوعي أو شهري | `Subscription` بخطط `WEEKLY` / `MONTHLY` / `QUARTERLY` مع إيقاف واستئناف وإلغاء |
| 3 | صندوق الموسم كل ثلاثة أشهر | خطة `QUARTERLY` وصندوق لكل موسم (`SPRING` · `SUMMER` · `AUTUMN` · `WINTER` · `EID` · `ALL_YEAR`) |
| 4 | رسالة صوتية عبر QR | رفع صوت، `qrToken` فريد، مسار عام لمسح الرمز مع عدّاد؛ رسالة واحدة لكل صندوق وتخدم عدة صناديق |
| 5 | ملف «جدّة الشهر» | جدّة واحدة لكل شهر/سنة بقيد فريد، مع القصة وأفضل صندوق |
| 6 | صناديق هدايا | `GiftOption`: المستلم، نص البطاقة، التغليف (`STANDARD` / `GIFT_BOX` / `EMBROIDERED`)، تاريخ التسليم |
| 7 | طلبيات خاصة للأعراس والفعاليات | `REQUESTED → QUOTED → ACCEPTED → IN_PROGRESS → COMPLETED` مع تسعير المدير بنداً بنداً |
| 8 | شحن للخارج مع وصفة مكتوبة | تمييز محلي/دولي تلقائي، وصفة مكتوبة تلقائياً للدولي، سلسلة تبريد، شركة شحن ورقم تتبع |

---

## 🏗 المعمارية

```mermaid
flowchart LR
    Client([العميل / Postman]) --> G1
    subgraph Guards["حراس عامة بهذا الترتيب"]
        direction LR
        G1[Throttler] --> G2[JwtAuthGuard] --> G3[RolesGuard] --> G4[ValidationPipe]
    end
    G4 --> C[Controllers]
    C --> S[Services]
    S --> P[(PostgreSQL عبر Prisma 7)]
    S -.-> R[(Redis: كاش الكتالوج)]
    S -.-> WS[Socket.IO: إشعارات]
    S -.-> U[uploads/]
    J[مهام خلفية: الفوترة + انتهاء مهلة البطاقة] --> S
```

- **Controllers رقيقة:** مسار + صلاحية فقط. **كل المنطق في Services** داخل معاملات Prisma.
- **حراس عامة:** `ThrottlerGuard` ثم `JwtAuthGuard` ثم `RolesGuard` مسجّلة على مستوى التطبيق، فلا يمكن نسيان حماية مسار.
- **فلتر أخطاء Prisma** يحوّل الأخطاء إلى رموز HTTP مفهومة دون كشف تفاصيل داخلية.

### التقنيات

| الطبقة | التقنية |
|---|---|
| Framework | **NestJS** (TypeScript) |
| ORM / DB | **Prisma 7** (`prisma-client` + `@prisma/adapter-pg`) + **PostgreSQL** |
| المصادقة | JWT (Access 15 دقيقة + Refresh 7 أيام) + جدول `Session` + `bcrypt` |
| الكاش | **Redis** عبر `cache-manager` + `@keyv/redis` |
| الحماية | `helmet`, `@nestjs/throttler`, `class-validator`, `Joi` |
| الرفع | `multer` مع تحقق من المحتوى |
| الزمن الحقيقي | Socket.IO |
| الاختبار | Postman + Newman |

### هيكل المشروع

```text
prisma/
├── schema.prisma            # 22 جدولاً، 14 enum
└── seed.ts                  # حساب المدير + محفظته (آمن عند إعادة التشغيل)
src/
├── main.ts                  # helmet, CORS, ValidationPipe, prefix=/api, الملفات الساكنة
├── app.module.ts            # الحراس العامة + فلتر أخطاء Prisma
├── config.ts                # التحقق من المتغيرات البيئية (Joi)
├── auth/ users/ wallet/ categories/ items/ boxes/ grandmas/
├── grandma-of-month/ voice-messages/
├── orders/                  # الطلبات + المحاسبة + انتهاء مهلة البطاقة
├── subscriptions/           # الاشتراكات + الفوترة الدورية
├── special-orders/ notifications/ admin-stats/ prisma/
└── common/                  # guards, decorators, filters, pipes, uploads, catalog cache
```

---

## 🚀 التشغيل السريع

**المتطلبات:** Node.js **20.19+** · PostgreSQL · Redis

```bash
# (اختياري) تشغيل الخدمتين بـ Docker
docker run -d --name mouneh-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=mouneh -p 5432:5432 postgres:16
docker run -d --name mouneh-redis -p 6379:6379 redis:7

npm install                  # 1) الاعتمادات
# 2) أنشئ ملف .env (انظر أدناه)
npx prisma generate          # 3) عميل Prisma
npx prisma migrate dev       #    والجداول
npx prisma db seed           # 4) حساب المدير
npm run start:dev            # 5) التشغيل
```

الخادم: `http://localhost:3000` — كل المسارات تحت **`/api`** (الملفات المرفوعة `/uploads` وSocket.IO على `/notifications`، وكلاهما بدون `/api`).

<details>
<summary><b>المتغيرات البيئية (.env)</b></summary>

```env
NODE_ENV=development
PORT=3000

DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mouneh?schema=public"
REDIS_URL="redis://localhost:6379"

# 32 حرفاً على الأقل لكل منهما — قيم عشوائية طويلة
JWT_ACCESS_SECRET="<random-string-at-least-32-chars>"
JWT_REFRESH_SECRET="<another-random-string-at-least-32-chars>"

CORS_ORIGINS="http://localhost:3000,http://localhost:5173"

LOCAL_COUNTRY_CODE="SY"
LOCAL_SHIPPING_COST="0.00"
INTERNATIONAL_SHIPPING_COST="0.00"

ADMIN_EMAIL=admin@mouneh.local
ADMIN_PASSWORD=Admin@12345
ADMIN_NAME="Platform Admin"
```

| المتغير | ملاحظات |
|---|---|
| `JWT_*_SECRET` | **≥ 32 حرفاً** وإلا يرفض التطبيق الإقلاع |
| `CORS_ORIGINS` | بدون `/` في النهاية؛ تُطبَّق أيضاً على WebSocket |
| `ADMIN_EMAIL` | **محفظة هذا الحساب هي محفظة المنصة** التي تستلم العمولة |
| `ADMIN_PASSWORD` | في `production` يُشترط 12 حرفاً فأكثر وغير الافتراضية |
| `LOCAL_COUNTRY_CODE` | أي دولة غيرها تُعدّ شحناً دولياً |
| `*_SHIPPING_COST` | تذهب لمحفظة المنصة عند التسليم |

> ⚠️ بيانات المدير الافتراضية **للتجربة المحلية فقط**.

</details>

---

## 🧩 نموذج البيانات (ERD)

المخطط الكامل في `mouneh-erd.drawio`. الملخص:

```mermaid
erDiagram
    User ||--o{ Session : "جلسات"
    User ||--o| Profile : "ملف (للجدّة)"
    Profile ||--o{ GrandmaPhoto : "صور"
    User ||--o{ Address : "عناوين"
    User ||--o| Wallet : "محفظة"
    Wallet ||--o{ WalletTransaction : "حركات"
    User ||--o{ Item : "تصنعها الجدّة"
    Category ||--o{ Item : "تصنيف"
    VoiceMessage ||--o{ Box : "رسالة صوتية"
    Box ||--o{ BoxItem : "محتوى"
    Item ||--o{ BoxItem : "ضمن"
    User ||--o{ GrandmaOfMonth : "جدّة الشهر"
    User ||--o{ Subscription : "اشتراكات"
    Subscription ||--o{ SubscriptionItem : "بنود"
    User ||--o{ SpecialOrderRequest : "طلبات خاصة"
    SpecialOrderRequest ||--o{ SpecialOrderItem : "بنود"
    User ||--o{ Order : "طلبات"
    Order ||--o{ OrderItem : "بنود"
    Order ||--o| GiftOption : "هدية"
    Order ||--o| Payment : "دفع"
    Order ||--o| Delivery : "توصيل"
    Order }o--o| Subscription : "ناتج عن"
    Order |o--o| SpecialOrderRequest : "ناتج عن"
```

**قرارات في النموذج**

- **`Session`:** `userId, refreshTokenHash, userAgent, expiresAt, revokedAt, createdAt` — يُخزَّن **هاش** التوكن (SHA-256) لا التوكن.
- **`VoiceMessage` ↔ `Box`:** لكل صندوق رسالة واحدة، والرسالة الواحدة تخدم عدة صناديق.
- **`GrandmaOfMonth`:** `@@unique([month, year])` يضمن جدّة واحدة لكل شهر.
- **`OrderItem` / `SpecialOrderItem`:** يحفظان **لقطة** (اسم المنتج والسعر وقت الشراء) فلا يتأثر الطلب بتغيّر السعر.
- **المبالغ:** `Decimal(10,2)` للطلبات و`Decimal(12,2)` للمحافظ، لا `Float` أبداً.
- **`Order`:** `@@unique([userId, idempotencyKey])` لمنع التكرار.
- **الحذف:** `Restrict` لما لا يجوز حذفه بصمت، و`Cascade` / `SetNull` للتابع حسب المعنى.
- **`Subscription.addressId` اختياري**؛ والاشتراك بلا عنوان لا يُفوتَر تلقائياً.

---

## 💰 رحلة الطلب والمنطق المالي

### تسلسل طلب كامل بالمحفظة

```mermaid
sequenceDiagram
    autonumber
    actor C as الزبون
    participant API as الخادم
    participant DB as PostgreSQL
    actor A as المدير
    actor G as الجدّة
    C->>API: POST /orders (WALLET + idempotencyKey)
    API->>DB: معاملة Serializable: حجز المخزون + حجز المبلغ HOLD
    API-->>C: الطلب PENDING (الدفع PAID)
    A->>API: PATCH /orders/:id/status (PAID ثم PREPARING ثم SHIPPED)
    API-->>C: إشعار لحظي بكل تغيير
    A->>API: PATCH /orders/:id/deliver
    API->>DB: PAYMENT: فك الحجز من الزبون
    API->>DB: RELEASE: 90% للجدّة
    API->>DB: DEPOSIT: 10% عمولة + الشحن للمنصة
    G->>API: GET /orders/incoming
    API-->>G: الطلبات الواردة وأرباحها
```

### حالات الطلب

```mermaid
stateDiagram-v2
    [*] --> PENDING: إنشاء الطلب
    PENDING --> PAID: المدير (/status)
    PAID --> PREPARING: المدير (/status)
    PREPARING --> SHIPPED: المدير (/status + شركة الشحن والتتبع)
    SHIPPED --> DELIVERED: المدير (/deliver) — تسوية العمولة
    PENDING --> CANCELLED: الزبون أو المدير
    PAID --> CANCELLED: المدير
    PREPARING --> CANCELLED: المدير
    DELIVERED --> [*]
    CANCELLED --> [*]
```

كل انتقال يجري بتحديث مشروط (`UPDATE … WHERE status = الحالية`) فلا يتجاوز مديران بعضهما، وأي انتقال خارج المسار يُرفض بـ `409`.

### المحفظة: حجز ثم تسوية

| الحدث | الأثر | سجل الحركة |
|---|---|---|
| إنشاء الطلب | `balance` ↓ و `heldBalance` ↑ | `HOLD` |
| التسليم | يُفكّ الحجز من الزبون | `PAYMENT` |
| | **90%** للجدّة / الجدّات | `RELEASE` (لكل جدّة) |
| | **10% عمولة** + كلفة الشحن لمحفظة المدير | `DEPOSIT` |
| الإلغاء | يعود المحجوز للزبون | `REFUND` |

> **مثال:** صندوق بـ `100.00` ← عمولة `10.00` ← تصل الجدّة `90.00`.
> إن اجتمعت منتجات **عدة جدّات** في صندوق، يُوزَّع الـ 90% بنسبة قيمة منتجات كل جدّة بتقريب تراكمي، ويُتحقَّق قبل التسوية أن **مجموع الدفعات + العمولة + الشحن = إجمالي الطلب تماماً**، وإلا تُرفض العملية.

### طرق الدفع والتوصيل

- **`WALLET`:** يُحجز المبلغ فوراً. **`CARD`:** يسجّل المدير الدفع بمرجع العملية ولا شحن قبل التحقق، والطلب غير المدفوع يُلغى بعد **30 دقيقة**. **`CASH_ON_DELIVERY`:** المدير يؤكد استلام النقد عند التسليم.
- **التوصيل:** محلي/دولي تلقائياً من دولة العنوان؛ الدولي يضيف **وصفة مكتوبة**؛ خيارات: استلام من المكان، سلسلة تبريد، شركة شحن ورقم تتبع.

### الاشتراكات والطلبات الخاصة

- **الاشتراك:** يولّد النظام طلباً تلقائياً عند موعد الفوترة ويُدفع من المحفظة؛ عند الفشل يُعاد الموعد لليوم التالي ويصل إشعار `subscription.billing-failed`. إنشاء طلب `SUBSCRIPTION` يدوياً ممنوع (`403`).
- **الطلب الخاص:** الزبون يطلب ← المدير يسعّر (`QUOTED`) أو يرفض ← الزبون يقبل (`ACCEPTED`) ← يحوّله إلى طلب `SPECIAL` ← `IN_PROGRESS` ← عند التسليم `COMPLETED` وتسوية 90% / 10%.

---

## 🧱 سلامة البيانات تحت التزامن

السؤال الكلاسيكي: **ماذا لو ضغط زبونان على آخر قطعة، أو أنفق زبون رصيده مرتين في اللحظة نفسها؟**

```ts
// مختصر من holdWallet() في orders.service.ts
const held = await tx.wallet.updateMany({
  where: { userId, balance: { gte: amount } },   // الشرط داخل الاستعلام نفسه
  data: {
    balance:     { decrement: amount },
    heldBalance: { increment: amount },
  },
});
if (!held.count) throw new ConflictException('Insufficient wallet funds');
```

| الآلية | الأثر |
|---|---|
| **تحديث شرطي ذرّي** | الفحص والخصم عملية واحدة، فلا بيع زائد ولا رصيد سالب |
| **معاملة `Serializable`** | أعلى مستوى عزل، مع إعادة محاولة تلقائية (حتى 3 مرات) عند التعارض |
| **تراجع كامل** | أي فشل في المنتصف يُرجع المخزون والمحفظة معاً |
| **Idempotency** | نفس `idempotencyKey` + نفس الجسم = **نفس الطلب** دون خصم ثانٍ؛ جسم مختلف = `409` (بصمة SHA-256)؛ والسباق المتزامن يلتقطه القيد الفريد `(userId, idempotencyKey)` |
| **حد التراكم** | 10 طلبات غير مدفوعة كحد أقصى لكل زبون |

---

## 🔐 الأمان

| الجانب | التطبيق |
|---|---|
| **آمن افتراضياً** | `JwtAuthGuard` عام؛ المسار المفتوح يحتاج `@Public()` صريحاً؛ ثم `RolesGuard` |
| **كلمات المرور** | `bcrypt` (10 جولات)، حد 72 بايت (مع الحروف العربية)، وهاش وهمي عند غياب الحساب لتفادي تسريب التوقيت |
| **التوكنات** | Access 15د + Refresh 7 أيام بأسرار منفصلة، `HS256` فقط مع `iss`/`aud`؛ كل توكن مرتبط بجلسة |
| **Refresh Rotation** | هاش جديد عند كل تجديد؛ إعادة استخدام توكن قديم **تُلغي الجلسة**؛ تحديث ذرّي يمنع تجديدين متوازيين |
| **الحظر الفوري** | الدور وحالة الحساب تُقرأ من قاعدة البيانات في كل طلب؛ الحظر يلغي كل الجلسات |
| **منع تصعيد الصلاحيات** | التسجيل يقبل `CUSTOMER` / `GRANDMA` فقط؛ المدير بالـ Seed ولا يُحظر |
| **المدخلات** | `whitelist` + `forbidNonWhitelisted`: أي حقل زائد يُرفض |
| **الملكية** | المنتج لصاحبته، والطلب والعنوان والاشتراك لأصحابها |
| **الرفع** | امتداد + MIME + **فحص بصمة الملف الفعلية (magic bytes)** — نص مُعاد تسميته `.png` يُرفض؛ 2MB صور و10MB صوت؛ أسماء عشوائية |
| **معدل الطلبات** | 100/دقيقة عاماً، و`login` 5/د، `register` 10/س، `refresh` 20/د |
| **الرؤوس والأصول** | `helmet`، قائمة CORS بيضاء (تشمل WebSocket)، منع `dotfiles` |
| **الإعدادات** | `Joi` يرفض الإقلاع بأسرار ضعيفة أو بكلمة مرور مدير ضعيفة في الإنتاج |

---

## ⚙️ الأتمتة والأداء

- **فوترة الاشتراكات** (كل ساعة + `POST /subscriptions/billing/run` للمدير): قبل الفوترة «يحجز» النظام الاشتراك بتحديث مشروط على موعد الفوترة، فلا تتكرر الفاتورة حتى لو تزامن تشغيلان.
- **انتهاء طلبات البطاقة** (كل 5 دقائق): يلغي غير المدفوع بعد 30 دقيقة ويعيد المخزون.
- **كاش Redis** للتصنيفات والصناديق وجدّة الشهر (60 ث) بإبطال **بالأجيال** عند أي تعديل، بمهلة 300ms لكل عملية، وعند تعطّل Redis يعمل النظام من قاعدة البيانات.
- **قراءات متسقة** لقوائم الكتالوج (`RepeatableRead`) فيتطابق المحتوى مع العدّاد الكلي.
- **حماية التاريخ:** لا يُحذف منتج أو صندوق مرتبط بطلبات (`409`)، يُعطَّل بدلاً من الحذف.
- **إشعارات لحظية** (`/notifications`، `auth: { token }`): `order.created` · `order.status-changed` · `order.payment-verified` · `special-order.status` · `subscription.billing-failed`.

---

## 📡 قائمة الـ API

> كل المسارات تحت `/api`. «عام» = بدون توكن. الترقيم `?page=1&limit=10` (حتى 100). التفاصيل بأمثلة الطلبات والاستجابات في `Mouneh_E2E_Scenario_Guide.md`.

<details>
<summary><b>المصادقة والمستخدمون</b></summary>

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/auth/register` | عام (10/س) | حساب زبون أو جدّة (المدير مرفوض) |
| POST | `/auth/login` | عام (5/د) | دخول وإنشاء جلسة |
| POST | `/auth/refresh` | عام (20/د) | تجديد التوكن (Rotation + كشف إعادة الاستخدام) |
| POST | `/auth/logout` · `/logout-others` · `/logout-all` | مسجَّل | إنهاء جلسة / بقية الجلسات / الكل |
| GET | `/auth/sessions` | مسجَّل | الجلسات النشطة |
| GET · PATCH | `/users/me` · `/users/me/profile` | مسجَّل | بياناتي وتعديل الملف |
| POST | `/users/me/profile/avatar` | مسجَّل | الصورة الشخصية |
| GET · POST · DELETE | `/users/me/profile/photos` | جدّة | صور الجدّة |
| GET · POST · PATCH · DELETE | `/users/me/addresses` | مسجَّل | عناوين التوصيل |
| GET | `/users` | مدير | المستخدمون (بحث + فلترة) |
| PATCH | `/users/:id/ban` · `/unban` | مدير | حظر / فك حظر |

</details>

<details>
<summary><b>الكتالوج</b></summary>

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/categories` | عام | التصنيفات |
| POST · PATCH · DELETE | `/categories` | مدير | إدارة التصنيفات |
| GET | `/items` · `/items/:id` | عام | المنتجات (بحث/موسم/تصنيف/جدّة/ترتيب) |
| POST · PATCH · DELETE | `/items` · `/items/image` | جدّة (لمنتجاتها) | إدارة المنتجات ورفع الصورة |
| GET | `/boxes` · `/boxes/:id` | عام | الصناديق |
| POST · PATCH · DELETE | `/boxes` · `/boxes/image` | مدير | الصناديق (ربط المنتجات والرسالة الصوتية) |
| GET | `/grandmas` · `/grandmas/:id` | عام | الجدّات وملف كل واحدة |
| GET | `/grandma-of-month` | عام | جدّة الشهر |
| POST · PATCH · DELETE | `/grandma-of-month` | مدير | اختيار جدّة الشهر |
| GET | `/voice-messages/qr/:token` | عام | مسح QR والاستماع (يزيد العدّاد) |
| GET · POST | `/voice-messages` | جدّة / مدير | رسائلي / رفع رسالة (`multipart`) |

</details>

<details>
<summary><b>المحفظة والطلبات والاشتراكات</b></summary>

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/wallet` · `/wallet/transactions` | مسجَّل | الرصيد والحركات |
| POST | `/wallet/deposit` | **زبون فقط** | شحن الرصيد |
| POST | `/orders` | زبون | طلب (عادي / خاص) + هدية + توصيل + `idempotencyKey` |
| GET | `/orders` · `/orders/:id` | زبون (طلباته) / مدير (الكل) | القائمة والتتبّع |
| GET | `/orders/incoming` | جدّة | الطلبات الواردة وأرباحها |
| PATCH | `/orders/:id/status` | مدير | `PAID` ← `PREPARING` ← `SHIPPED` |
| PATCH | `/orders/:id/payment` | مدير | تأكيد دفع البطاقة |
| PATCH | `/orders/:id/deliver` | مدير | التسليم + التسوية |
| PATCH | `/orders/:id/cancel` | صاحب الطلب / مدير | إلغاء (الزبون وهو `PENDING`) |
| POST · GET | `/subscriptions` · `/:id` | زبون | إنشاء / عرض |
| PATCH | `/subscriptions/:id/pause` · `/resume` · `/cancel` | زبون | إدارة الاشتراك |
| POST | `/subscriptions/billing/run` | مدير | تشغيل الفوترة الآن |
| POST · GET | `/special-orders` | زبون / (زبون ومدير) | طلب خاص / عرض |
| PATCH | `/special-orders/:id/status` | مدير | تسعير أو رفض |
| PATCH | `/special-orders/:id/reply` | زبون | قبول أو إلغاء |
| GET | `/admin/stats` | مدير | إحصائيات المنصة |

</details>

---

## 🧪 الاختبار

مجموعة E2E كاملة: **188 طلباً في 12 مجموعة**، كل طلب فيه اختبارات تحقق آلية.

| # | المجموعة | | # | المجموعة |
|---|---|---|---|---|
| 01 | المصادقة والجلسات | | 07 | المحفظة |
| 02 | الملفات الشخصية والعناوين | | 08 | الطلبات والدفع والعمولات والتوصيل |
| 03 | التصنيفات | | 09 | الاشتراكات الدورية |
| 04 | منتجات الجدّة والرسائل الصوتية | | 10 | الطلبات الخاصة |
| 05 | الصناديق وجدّة الشهر | | 11 | إدارة المستخدمين والإحصائيات |
| 06 | التصفح العام ومسح QR | | 12 | اختبارات الأخطاء والأمان |

```bash
newman run Mouneh.postman_collection.json \
  -e Mouneh.postman_environment.json \
  --working-dir . --delay-request 1000
```

> قاعدة بيانات فيها حساب المدير فقط (بعد الـ Seed). ضع مجلد `sample-assets/` بجانب الـ Collection. التأخير 1000ms بسبب تحديد معدل `login`. إعادة التشغيل آمنة (`runId` جديد لكل جولة).

**ما يثبته السيناريو:** التدفق الكامل (تسجيل ← شحن ← طلب هدية ← شحن ← تسليم)، وتسوية **90% / 10%** بأرقام مطابقة، وكشف إعادة استخدام Refresh Token، والحظر وفك الحظر، وعدم تكرار الطلب مع نفس المفتاح، والتراجع الكامل عند الفشل، ورفض الملفات المزيّفة، وصلاحيات كل دور.

---

## ⏱ جرّبه بنفسك في 5 دقائق

بعد التشغيل (الخطوات أعلاه) افتح طرفية جديدة:

```bash
BASE=http://localhost:3000/api

# 1) تسجيل زبون
curl -s -X POST $BASE/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"sara@example.com","password":"Mouneh@12345","fullName":"Sara","role":"CUSTOMER"}'

# 2) تسجيل الدخول وحفظ التوكن
TOKEN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"sara@example.com","password":"Mouneh@12345"}' | jq -r .accessToken)

# 3) شحن المحفظة ثم عرض الرصيد
curl -s -X POST $BASE/wallet/deposit -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"amount":500}'
curl -s $BASE/wallet -H "Authorization: Bearer $TOKEN"
```

**جرّب هذه المحاولات وانظر كيف يرفضها النظام:**

```bash
# محاولة إنشاء مدير من التسجيل  ← 400
curl -i -X POST $BASE/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"evil@example.com","password":"Mouneh@12345","fullName":"Evil","role":"ADMIN"}'

# حقل زائد في الطلب  ← 400 (forbidNonWhitelisted)
curl -i -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"sara@example.com","password":"Mouneh@12345","isAdmin":true}'

# مسار محمي بدون توكن  ← 401
curl -i $BASE/wallet

# زبون يحاول فتح إحصائيات المدير  ← 403
curl -i $BASE/admin/stats -H "Authorization: Bearer $TOKEN"
```

للسيناريو الكامل بالبيانات (جدّات، منتجات، صناديق، طلب وتسليم وتسوية) شغّل مجموعة Postman فهي تبني كل شيء بالترتيب.

---

## 🎤 أسئلة متوقعة وأجوبتها

<details>
<summary><b>لماذا الدور غير مخزَّن داخل التوكن؟</b></summary>

لأن التوكن لا يمكن سحبه بعد إصداره. بقراءة الدور وحالة الحساب من قاعدة البيانات عند كل طلب، يسري الحظر وتغيير الصلاحيات **فوراً**، وتُلغى جلسات المحظور كلها. الثمن استعلام إضافي لكل طلب، وهو مقبول مقابل الأمان.
</details>

<details>
<summary><b>لماذا تُحجز الأموال بدل الخصم المباشر؟</b></summary>

لأن الجدّة لا تستحق المال قبل التسليم. الحجز يمنع الزبون من إنفاق الرصيد مرتين، ويجعل الإلغاء استرداداً بسيطاً. التسوية الفعلية (90% / 10%) تحدث مرة واحدة عند التسليم، داخل معاملة واحدة.
</details>

<details>
<summary><b>ماذا يحدث لو ضغط زبونان على آخر قطعة بنفس اللحظة؟</b></summary>

الخصم تحديث شرطي (`stock >= quantity`) داخل معاملة `Serializable`، فينجح واحد فقط والثاني يأخذ `409`. وإن تعارضت المعاملتان تعيد الخدمة المحاولة تلقائياً حتى 3 مرات.
</details>

<details>
<summary><b>كيف تمنعون تكرار الطلب عند انقطاع الشبكة وإعادة الإرسال؟</b></summary>

`idempotencyKey` (UUID) في جسم الطلب مع بصمة SHA-256 للمحتوى. نفس المفتاح مع نفس الجسم يعيد الطلب الأول، ومع جسم مختلف يعيد `409`، وقيد فريد في قاعدة البيانات يغطي حالة التزامن.
</details>

<details>
<summary><b>لماذا يُخزَّن هاش الـ Refresh Token بـ SHA-256 وليس bcrypt؟</b></summary>

لأن `bcrypt` يقرأ أول 72 بايتاً فقط، والـ JWT أطول من ذلك بكثير، فيصبح التمييز بين توكنين ممكناً بالخطأ. SHA-256 يغطي التوكن كاملاً، والمقارنة بـ `timingSafeEqual`.
</details>

<details>
<summary><b>ماذا لو سُرق Refresh Token قديم؟</b></summary>

كل تجديد يُصدر توكناً جديداً ويُبطل القديم. إن استُخدم توكن قديم (سليم التوقيع لكنه دُوِّر) يعدّه النظام إعادة استخدام ويُلغي **الجلسة كلها**، فيضطر الطرفان لتسجيل الدخول من جديد.
</details>

<details>
<summary><b>كيف تتجنبون فوترة الاشتراك مرتين؟</b></summary>

قبل إنشاء الفاتورة «يحجز» المؤقّت الاشتراك بتحديث مشروط على موعد الفوترة القديم؛ من ينجح بالتحديث وحده يفوتر. وعلم `running` يمنع تداخل تشغيلين، وعند الفشل يؤجَّل الموعد ليوم ويُرسل إشعار.
</details>

<details>
<summary><b>ماذا لو تعطّل Redis؟</b></summary>

الكاش اختياري للأداء فقط: لكل عملية مهلة 300ms، وعند الفشل تُقرأ البيانات مباشرة من PostgreSQL ويُسجَّل تحذير، فلا يفشل الطلب.
</details>

<details>
<summary><b>لماذا تعيد محاولة الوصول لمورد غيرك 404 وليس 403؟</b></summary>

حتى لا نكشف وجود المورد لغير صاحبه. الاستعلام نفسه يقيّد `where { id, ownerId }` فلا يجد المورد أصلاً.
</details>

---

## 🔭 حدود الإصدار الحالي

نذكرها بصراحة لأنها خارج نطاق هذا الإصدار:

- **بوابة دفع حقيقية:** دفع البطاقة يُسجَّل يدوياً من المدير بمرجع العملية، وشحن الرصيد تسجيل مباشر. الخطوة التالية ربط مزوّد دفع عبر Webhook.
- **البريد الإلكتروني:** متغيرات `MAIL_*` مهيّأة في الإعدادات والإرسال الفعلي غير مفعّل؛ الإشعارات الحالية لحظية عبر WebSocket.
- **سلسلة التبريد** تُحدَّد من خيار الطلب، ويمكن ربطها لاحقاً بخاصية على مستوى المنتج.
- **نسبة العمولة (10%)** ثابتة في الكود، ويمكن نقلها إلى إعدادات يعدّلها المدير.
- **التوثيق والاختبار:** إضافة Swagger/OpenAPI واختبارات وحدة إلى جانب الـ E2E.

---

## 📎 ملفات التوثيق المرافقة

| الملف | المحتوى |
|---|---|
| `mouneh-erd.drawio` | مخطط الكيانات والعلاقات (ERD) |
| `mouneh-usecase.pdf` | مخطط حالات الاستخدام (UML) للأدوار الثلاثة |
| `Mouneh_E2E_Scenario_Guide.md` | سيناريو الاختبار الشامل بالتفصيل |
| `Mouneh.postman_collection.json` · `Mouneh.postman_environment.json` | مجموعة الاختبار وبيئتها |
