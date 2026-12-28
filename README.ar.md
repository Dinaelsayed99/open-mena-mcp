# open-mena-mcp

[English](README.md) · [العربية](README.ar.md)

> مشروع مفتوح المصدر يضم سيرفرات MCP (Model Context Protocol) لأدوات عربية وخدمات منطقة الشرق الأوسط وشمال أفريقيا — يعمل مع Claude Desktop وClaude Code وn8n.

معظم سيرفرات MCP تستهدف خدمات أمريكية وأوروبية. مشروع **open-mena-mcp** يبني سيرفرات موثّقة وبجودة إنتاجية للخدمات التي يستخدمها المطورون والشركات في منطقتنا يومياً: أدوات النص العربي، مواقيت الصلاة، المدفوعات، والشحن — مع أداة CLI لتوليد سيرفر جديد في دقائق.

## السيرفرات

| الحزمة                        | الأدوات | المصادقة      | الوصف                                                                                         |
| ----------------------------- | ------- | ------------- | --------------------------------------------------------------------------------------------- |
| `@open-mena-mcp/arabic-tools` | 5       | بدون مفتاح    | تطبيع النص العربي، إزالة التشكيل، تحويل الأرقام، التحويل بين الهجري والميلادي، تنظيف نصوص RTL |
| `@open-mena-mcp/aladhan`      | 4       | بدون مفتاح    | مواقيت الصلاة بالمدينة أو الإحداثيات، التحويل الهجري، اتجاه القبلة                            |
| `@open-mena-mcp/moyasar`      | 5       | مفتاح Moyasar | جلب المدفوعات والفواتير وإنشاء فاتورة (إجراء كتابة صريح)                                      |
| `@open-mena-mcp/bosta`        | 4       | مفتاح Bosta   | تتبع الشحنات، البحث عن الشحنات، أماكن الاستلام، تقدير أسعار الشحن                             |

كل الحزم منشورة على npm تحت `@open-mena-mcp/*` ومرخّصة MIT.

## البدء السريع

أضف السيرفرات التي لا تحتاج مفتاحاً إلى إعدادات Claude Desktop:

```json
{
  "mcpServers": {
    "arabic-tools": {
      "command": "npx",
      "args": ["-y", "@open-mena-mcp/arabic-tools"]
    },
    "aladhan": {
      "command": "npx",
      "args": ["-y", "@open-mena-mcp/aladhan"]
    }
  }
}
```

للتثبيت من المصدر:

```bash
git clone https://github.com/Dinaelsayed99/open-mena-mcp.git
cd open-mena-mcp
pnpm install
pnpm build
pnpm test
```

## موصى به: المحتوى الإسلامي الرسمي

لترجمات القرآن والحديث والمواد الإسلامية، نوصي ببوابة المطوّرين الرسمية للمحتوى الإسلامي بدلاً من تكرار السيرفر الرسمي هنا: [dev.islamiccontent.org](https://dev.islamiccontent.org/). المحتوى من IslamHouse.com وQuranEnc.com وHadeethEnc.com. وعند عرض أي نص، يُبقى نسب المصدر معه: "Source: QuranEnc.com" مع اسم الترجمة ورقم إصدارها، و"Source: HadeethEnc.com" مع كل حديث، ورابط صفحة المادة لمحتوى IslamHouse.com. تُعرض النصوص كما نُشرت تماماً وتبقى مجانية للمستخدم.

## المساهمة

نرحب بالمساهمين، خاصة لأول مرة. توجد 12 مهمة `good first issue` جاهزة في Wave 1: سيرفرات جديدة (Tap Payments, Tabby, MyFatoorah, Salla, Zid, Al Quran Cloud, Bahrain Open Data, Qatar Open Data) و4 مهام تحسين وتوثيق. راجع [CONTRIBUTING.md](CONTRIBUTING.md) للبدء في 5 دقائق، أو شغّل `pnpm new-server <name>` لتوليد سيرفر جديد.

## الترخيص

MIT — راجع [LICENSE](LICENSE).
