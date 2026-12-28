<!-- مسودة لاعتماد المالك — لا تُنشر قبل نجاح اختبار التثبيت. -->
# open-mena-mcp

[English](README.md) · [العربية](README.ar.md)

> سيرفرات MCP للنص العربي وخدمات منطقة الشرق الأوسط وشمال أفريقيا — مواقيت الصلاة، المدفوعات، والشحن — تعمل مع Claude Desktop وClaude Code وأي عميل MCP عبر stdio.

معظم سيرفرات MCP تستهدف خدمات أمريكية وأوروبية. مشروع **open-mena-mcp** مجموعة
صغيرة مفتوحة المصدر (MIT) من سيرفرات [Model Context Protocol](https://modelcontextprotocol.io)
للخدمات التي يستخدمها الناس في منطقتنا يومياً. سيرفران منهما **بدون أي مفتاح API** —
جرّبهما في أقل من دقيقة.

## جرّب في 60 ثانية (بدون مفتاح)

يتطلب Node.js 20+. أمر واحد لكل سيرفر — بدون نسخ أو بناء:

```bash
npx -y @open-mena-mcp/arabic-tools   # أدوات النص العربي، تعمل دون اتصال
npx -y @open-mena-mcp/aladhan        # مواقيت الصلاة والتاريخ الهجري والقبلة
```

هذه سيرفرات MCP عبر stdio: تشغيلها مباشرة ينتظر عميل MCP، فأضفها إلى عميلك:

**Claude Code**

```bash
claude mcp add arabic-tools -- npx -y @open-mena-mcp/arabic-tools
claude mcp add aladhan -- npx -y @open-mena-mcp/aladhan
```

**Claude Desktop** (ملف `claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "arabic-tools": { "command": "npx", "args": ["-y", "@open-mena-mcp/arabic-tools"] },
    "aladhan": { "command": "npx", "args": ["-y", "@open-mena-mcp/aladhan"] }
  }
}
```

أعد تشغيل العميل ثم اسأل: «طبّع هذا النص: ٱلسَّلَامُ عَلَيْكُمْ» أو «ما مواقيت الصلاة اليوم في القاهرة؟»

> ملحوظة التثبيت: الحزم TypeScript/Node، فالمسار المدعوم بأمر واحد هو `npx`.
> لا توجد صورة Docker ولا حزمة PyPI/uvx.

## السيرفرات

| الحزمة | الأدوات | المصادقة | الوصف |
| --- | --- | --- | --- |
| `@open-mena-mcp/arabic-tools` | 5 | بدون مفتاح، دون اتصال | تطبيع النص العربي، إزالة التشكيل، تحويل الأرقام (غربية/مشرقية/فارسية)، التحويل بين الهجري والميلادي (أم القرى)، تنظيف نصوص RTL |
| `@open-mena-mcp/aladhan` | 4 | بدون مفتاح | مواقيت الصلاة بالمدينة أو الإحداثيات، التحويل الهجري، اتجاه القبلة (واجهة AlAdhan العامة) |
| `@open-mena-mcp/moyasar` | 5 | `MOYASAR_SECRET_KEY` | جلب المدفوعات والفواتير وإنشاء فاتورة (إجراء كتابة صريح — انظر التحذير) |
| `@open-mena-mcp/bosta` | 4 | `BOSTA_API_KEY` | تتبع الشحنات والبحث عنها وأماكن الاستلام وتقدير أسعار الشحن (قراءة فقط) |

إضافة إلى `@open-mena-mcp/core` (أخطاء وتحديد معدل وتسجيل ومساعدات Zod مشتركة)
و`@open-mena-mcp/cli` (أمر `pnpm new-server <name>` لتوليد سيرفر جديد).

### السيرفرات ذات المفاتيح

```bash
claude mcp add moyasar -e MOYASAR_SECRET_KEY=sk_test_... -- npx -y @open-mena-mcp/moyasar
claude mcp add bosta -e BOSTA_API_KEY=... -- npx -y @open-mena-mcp/bosta
```

> ⚠️ **أداة `create_invoice` إجراء كتابة:** تنشئ فاتورة Moyasar حقيقية (ليست
> مسودة) وتعيد رابط دفع يمكن لأي شخص الدفع عبره، ولا يستطيع هذا السيرفر حذفها
> بعد ذلك. الفرق بين التجريبي والحي يحدده مفتاحك (`sk_test_` / `sk_live_`).
> بقية أدوات المشروع للقراءة فقط.

لا تضع مفاتيح API في المستودع أبداً.

## موصى به: المحتوى الإسلامي الرسمي

لترجمات القرآن والحديث والمواد الإسلامية، نوصي ببوابة المطوّرين الرسمية للمحتوى الإسلامي بدلاً من تكرار السيرفر الرسمي هنا: [dev.islamiccontent.org](https://dev.islamiccontent.org/). المحتوى من IslamHouse.com وQuranEnc.com وHadeethEnc.com. وعند عرض أي نص، يُبقى نسب المصدر معه: "Source: QuranEnc.com" مع اسم الترجمة ورقم إصدارها، و"Source: HadeethEnc.com" مع كل حديث، ورابط صفحة المادة لمحتوى IslamHouse.com. تُعرض النصوص كما نُشرت تماماً وتبقى مجانية للمستخدم.

## المساهمة

```bash
git clone https://github.com/Dinaelsayed99/open-mena-mcp.git
cd open-mena-mcp
pnpm install && pnpm build && pnpm test
pnpm new-server <name>
```

مهام Wave 1 (`good first issue`) مواصفات لسيرفرات جديدة (Tap Payments وTabby
وMyFatoorah وSalla وZid وغيرها) — هي مواصفات للمساهمين وليست سيرفرات منشورة بعد.
راجع [CONTRIBUTING.md](CONTRIBUTING.md).

## الترخيص

MIT — راجع [LICENSE](LICENSE).
