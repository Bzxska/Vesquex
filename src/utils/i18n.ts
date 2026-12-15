import type { AppLanguage, Product, StoreConfig } from '../types/vesquex';

export function tx(lang: AppLanguage, mn: string, en: string): string {
  return lang === 'en' ? en : mn;
}

const MN_TO_EN_PAIRS: [string, string][] = [
  // StoreConfig bank & instructions
  ['Хаан Банк (Khan Bank)', 'Khan Bank'],
  ['Vesquex Студио ХХК', 'Vesquex Studio LLC'],
  [
    'Гүйлгээний утга дээр өөрийн нэр болон 8 оронтой утасны дугаараа заавал бичнэ үү. Захиалга нь банкны шилжүүлэг орж ирсний дараа баталгаажих ба удирдлагын хэсгээс шалгаж баталгаажуулна. Хүргэлт 4-10 хоногийн хугацаанд хийгдэнэ. Мэдээлэл авах бол @Vesquex инстаграм хуудсаар холбогдоно уу.',
    'Include your Full Name and 8-digit phone number in the transfer memo. Orders are confirmed once bank transfer is received and verified through management. Delivery ranges from 4-10 days. Contact Instagram @Vesquex for inquiries.',
  ],

  // Categories
  ['Гадуур хувцас', 'Outerwear'],
  ['Хүди', 'Hoodies'],
  ['Футболк', 'Tees'],
  ['Өмд', 'Bottoms'],
  ['Малгай & Хэрэгсэл', 'Accessories'],

  // Accessory sizing chart
  ['Нэг хэмжээ (OS)', 'One Size (OS)'],
  ['55–61 см тохируулгатай / бүх толгойд таарна', '55–61 cm adjustable crown / universal fit'],
  [
    'Vesquex-ийн бүх малгай нь нарийн тохируулагч түгжээтэй эсвэл хэлбэрээ алдахгүй 4 талын уян нэхээстэй.',
    'All Vesquex headwear features micro-adjustable hardware or ribbed 4-way recovery knit.',
  ],

  // Site Content
  ['Капсул 04', 'Capsule 04'],
  ['Улаанбаатар Алпийн Зузаан Цуврал', 'Ulaanbaatar Alpine Heavyweight Drop'],
  ['Загварууд үзэх', 'Shop Capsule'],
  [
    'Капсул 04 худалдаанд гарлаа — Улаанбаатарын студиэс хязгаарлагдмал тоогоор.',
    'Capsule 04 is now live — limited Ulaanbaatar studio run.',
  ],
  ['Шилжүүлэг шалгаж байна', 'Pending Verification'],
  ['Төлбөр баталгаажсан', 'Payment Verified'],
  ['Хүргэлтэнд гарсан', 'Shipped'],
  ['Цуцлагдсан', 'Cancelled'],
  ['Буцаалт болон солих боломжгүй (No Refund Policy)', 'No Refund Policy'],
  [
    'Бүтээгдэхүүний буцаалт хийгдэхгүй (No refund policy). Захиалга 4-10 хоногийн хугацаанд хүргэгдэнэ. Банкны шилжүүлэг орж ирж удирдлагын хэсгээс баталгаажсанаар захиалга албан ёсоор баталгаажина. Дэлгэрэнгүй мэдээлэл авахыг хүсвэл @Vesquex инстаграм хуудсаар холбогдоно уу.',
    'Strictly no refund policy. Orders range from 4-10 days for delivery. Orders are confirmed once bank transfer is received and verified in management. Contact Instagram @Vesquex for any information or inquiries.',
  ],
  ['Улаанбаатар Студи · Өвлийн Капсул', 'Ulaanbaatar Studio · Winter Capsule'],
  ['Тал нутагт зориулсан зузаан хийц.', 'Architectural weight built for the steppe.'],
  [
    'Хүнд жингийн хөвөн цамц, 3 давхар салхи борооны хүрэм, чөлөөтэй эсгүүрийн карго өмд — цөөн тоогоор бүтээв.',
    'Direct-to-consumer heavyweight fleece, 3-layer storm shells, and articulated cargos engineered in small numbered runs.',
  ],

  // Seed Products: drop tags
  ['Хязгаарлагдмал', 'Limited Run'],
  ['Үндсэн цуврал', 'Core Archive'],
  ['Цөөн үлдсэн', 'Low Stock'],

  // Seed Product 1: Obsidian Hoodie
  ['Обсидиан 520г Бокси Хүди', 'Obsidian 520gsm Boxy Hoodie'],
  [
    'Энзим угаалгатай 520 г/м² зузаан гогцоот хөвөн даавуу, давхар бүтэцтэй малгай, унжсан мөртэй архитектур оёдол бүхий загвар.',
    'Enzyme-washed heavyweight 520gsm loop-back cotton fleece with double-layer structured hood, dropped shoulders, and architectural panel seaming.',
  ],
  [
    '100% Самнасан хүнд хөвөн · 520 Г/М² · Энзим угаалгатай',
    '100% Combed Heavy Cotton · 520 GSM · Enzyme Stone Wash',
  ],

  // Seed Product 2: Steppe Shell
  ['Тал 3 Давхар Салхины Хүрэм', 'Steppe 3L Weatherproof Shell'],
  [
    'Салхи, ус нэвтэрдэггүй 3 давхар матте техникийн хүрэм. Шуурганы давхар хаалт, нугалсан тохойн эсгүүр, нууц энгэрийн цахилгаан болон улаан татагчтай.',
    'Matte 3-layer windproof and water-repellent technical shell with storm placket, articulated elbow darts, concealed chest utility zip, and crimson pull-tab.',
  ],
  [
    '3 давхар матте рипстоп нейлон · 15,000мм усны хамгаалалт · Наалттай оёдол',
    '3-Layer Matte Ripstop Nylon · 15,000mm DWR · Seam-Taped',
  ],

  // Seed Product 3: Basalt Cargo
  ['Базальт Чөлөөт Карго Өмд', 'Basalt Articulated Cargo Trouser'],
  [
    'Өргөн эсгүүрийн рипстоп карго өмд. Өвдөгний хөдөлгөөний чөлөөт эсгүүр, матте хар түгжээтэй халаас болон шуумаг чангалагчтай.',
    'Wide-leg technical ripstop cargo engineered with gusseted knee articulation, matte-black buckle bellows pockets, and cinch hem toggles.',
  ],
  [
    'Нягт хөвөн-нейлон рипстоп · 280 Г/М² · Матте тоноглол',
    'High-Density Cotton-Nylon Ripstop · 280 GSM · Matte Hardware',
  ],

  // Seed Product 4: Monolith Tee
  ['Монолит 310г Принт Футболк', 'Monolith 310gsm Reticle Tee'],
  [
    'Нягт 310 г/м² хөвөн даавуугаар унжсан мөртэй бокси эсгүүрээр оёсон цайвар ясан цагаан өнгийн футболк, зузаан зах болон цээжний график хэвлэлтэй.',
    'Bone-white drop-shoulder boxy tee cut from dense dry-hand 310gsm jersey with mock-rib collar and crisp matte reticle chest graphic.',
  ],
  [
    '100% Нягт хуурай хөвөн · 310 Г/М² · Агшилтгүй боловсруулалт',
    '100% Carded Dry-Hand Cotton · 310 GSM · Pre-Shrunk',
  ],

  // Seed Product 5: Nomad Cap
  ['Нүүдэл 6-Хэсэгт Техникийн Малгай', 'Nomad 6-Panel Technical Cap'],
  [
    'Хэлбэрээ хадгалах матте нейлон 6 хэсэгт малгай. Ижил өнгийн 3D хатгамал сүлд, хөлс шингээх дотор тууз болон аноджуулсан түгжээтэй.',
    'Structured low-crown matte nylon 6-panel cap featuring tonal 3D crest embroidery, moisture-wicking sweatband, and anodized slide buckle.',
  ],
  [
    'Усны хамгаалалттай матте нейлон · Нягт 3D хатгамал',
    'Water-Repellent Matte Nylon Twill · Tonal High-Density Stitch',
  ],

  // Seed Product 6: Altai Beanie
  ['Алтай Мерино Ноосон Малгай', 'Altai Ribbed Merino Beanie'],
  [
    'Хүйтэн цаг агаарт зориулсан нарийн ноосон хольцоор Улаанбаатарт сүлжсэн давхар эргүүлэгтэй өвлийн малгай.',
    'Double-cuff fisherman watch beanie knitted in Ulaanbaatar from extra-fine cold-climate wool blend with subtle tonal orb woven label.',
  ],
  [
    '80% Монгол мерино ноос / 20% нейлон · 7-р зэргийн сүлжээс',
    '80% Mongolian Merino Wool / 20% Nylon · 7-Gauge Rib Knit',
  ],
];

const MN_TO_EN_MAP = new Map<string, string>(MN_TO_EN_PAIRS);
const EN_TO_MN_MAP = new Map<string, string>(MN_TO_EN_PAIRS.map(([mn, en]) => [en, mn]));

export function localizeSeedText(raw: string | undefined, lang: AppLanguage): string {
  const value = String(raw ?? '');
  if (!value) return '';
  if (lang === 'en') {
    return MN_TO_EN_MAP.get(value) ?? value;
  }
  return EN_TO_MN_MAP.get(value) ?? value;
}

export function localizeProduct(product: Product, lang: AppLanguage): Product {
  if (lang === 'en') {
    return {
      ...product,
      name: product.nameEn || localizeSeedText(product.name, 'en'),
      description: product.descriptionEn || localizeSeedText(product.description, 'en'),
      fabricSpec: product.fabricSpecEn || localizeSeedText(product.fabricSpec, 'en'),
      dropTag: product.dropTagEn || (product.dropTag ? localizeSeedText(product.dropTag, 'en') : undefined),
      customSizeChart: product.customSizeChart
        ? {
            ...product.customSizeChart,
            accessorySizeLabel: product.customSizeChart.accessorySizeLabel
              ? localizeSeedText(product.customSizeChart.accessorySizeLabel, 'en')
              : undefined,
            accessoryRange: product.customSizeChart.accessoryRange
              ? localizeSeedText(product.customSizeChart.accessoryRange, 'en')
              : undefined,
            accessoryNote: product.customSizeChart.accessoryNote
              ? localizeSeedText(product.customSizeChart.accessoryNote, 'en')
              : undefined,
          }
        : undefined,
    };
  }
  return product;
}

export function localizeStoreConfig(config: StoreConfig, lang: AppLanguage): StoreConfig {
  if (lang === 'en') {
    const localizedSiteContent: Record<string, string> = {};
    for (const [k, v] of Object.entries(config.siteContent)) {
      localizedSiteContent[k] = config.siteContentEn?.[k] || localizeSeedText(v, 'en');
    }

    return {
      ...config,
      bankName: config.bankNameEn || localizeSeedText(config.bankName, 'en'),
      accountHolder: config.accountHolderEn || localizeSeedText(config.accountHolder, 'en'),
      transferInstructions: config.transferInstructionsEn || localizeSeedText(config.transferInstructions, 'en'),
      categories: config.categories.map((cat) => ({
        id: cat.id,
        label: cat.labelEn || localizeSeedText(cat.label, 'en') || localizeSeedText(cat.id, 'en'),
      })),
      sizeCharts: {
        ...config.sizeCharts,
        accessorySizeLabel: localizeSeedText(config.sizeCharts.accessorySizeLabel, 'en'),
        accessoryRange: localizeSeedText(config.sizeCharts.accessoryRange, 'en'),
        accessoryNote: localizeSeedText(config.sizeCharts.accessoryNote, 'en'),
      },
      siteContent: localizedSiteContent,
    };
  }
  return config;
}

export function formatLocalizedDateTime(ms: number, lang: AppLanguage): string {
  try {
    return new Date(ms).toLocaleString(lang === 'mn' ? 'mn-MN' : 'en-US');
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export function formatLocalizedDate(ms: number, lang: AppLanguage): string {
  try {
    return new Date(ms).toLocaleDateString(lang === 'mn' ? 'mn-MN' : 'en-US');
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}
