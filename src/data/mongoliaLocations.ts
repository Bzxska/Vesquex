export interface MongoliaSubdivision {
  name: string;
  unitsLabel: 'Хороо' | 'Баг';
  units: string[];
}

export interface MongoliaRegion {
  id: string;
  name: string;
  isCapital: boolean;
  subdivisions: MongoliaSubdivision[];
}

function makeNumberedUnits(count: number, suffix: 'Хороо' | 'Баг'): string[] {
  const label = suffix === 'Хороо' ? '-р хороо' : '-р баг';
  return Array.from({ length: count }, (_, idx) => `${idx + 1}${label}`);
}

function makeAimagsSubdivisions(soums: string[], defaultBags = 6): MongoliaSubdivision[] {
  return soums.map((soum) => ({
    name: soum,
    unitsLabel: 'Баг',
    units: makeNumberedUnits(defaultBags, 'Баг'),
  }));
}

export const MONGOLIA_REGIONS: MongoliaRegion[] = [
  {
    id: 'ulaanbaatar',
    name: 'Улаанбаатар',
    isCapital: true,
    subdivisions: [
      { name: 'Баянгол дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(34, 'Хороо') },
      { name: 'Баянзүрх дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(43, 'Хороо') },
      { name: 'Сүхбаатар дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(20, 'Хороо') },
      { name: 'Чингэлтэй дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(24, 'Хороо') },
      { name: 'Хан-Уул дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(25, 'Хороо') },
      { name: 'Сонгинохайрхан дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(43, 'Хороо') },
      { name: 'Налайх дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(8, 'Хороо') },
      { name: 'Багануур дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(5, 'Хороо') },
      { name: 'Багахангай дүүрэг', unitsLabel: 'Хороо', units: makeNumberedUnits(2, 'Хороо') },
    ],
  },
  {
    id: 'arkhangai',
    name: 'Архангай',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Эрдэнэбулган (Цэцэрлэг)', 'Батцэнгэл', 'Булган', 'Жаргалант', 'Ихтамир', 'Өгийнуур',
      'Өлзийт', 'Өндөр-Улаан', 'Тариат', 'Төвшрүүлэх', 'Хайрхан', 'Хангай', 'Хашаат',
      'Хотонт', 'Цахир', 'Цэнхэр', 'Цэцэрлэг', 'Чулуут', 'Эрдэнэмандал',
    ]),
  },
  {
    id: 'bayan-olgii',
    name: 'Баян-Өлгий',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Өлгий', 'Алтай', 'Алтанцөгц', 'Баяннуур', 'Бугат', 'Булган', 'Буянт',
      'Дэлүүн', 'Ногооннуур', 'Сагсай', 'Толбо', 'Улаанхус', 'Цэнгэл',
    ]),
  },
  {
    id: 'bayankhongor',
    name: 'Баянхонгор',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Баянхонгор', 'Баацагаан', 'Баянбулаг', 'Баянговь', 'Баянлиг', 'Баян-Овоо', 'Баян-Өндөр',
      'Баянцагаан', 'Богд', 'Бөмбөгөр', 'Бууцагаан', 'Галуут', 'Гурванбулаг', 'Жаргалант',
      'Жинст', 'Заг', 'Өлзийт', 'Хүрээмарал', 'Шинэжинст', 'Эрдэнэцогт',
    ]),
  },
  {
    id: 'bulgan',
    name: 'Булган',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Булган', 'Баян-Агт', 'Баяннуур', 'Бүрэгхангай', 'Гурванбулаг', 'Дашинчилэн', 'Могод',
      'Орхон', 'Рашаант', 'Сайхан', 'Сэлэнгэ', 'Тэшиг', 'Хангал', 'Хишиг-Өндөр', 'Хутаг-Өндөр', 'Бугат',
    ]),
  },
  {
    id: 'govi-altai',
    name: 'Говь-Алтай',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Есөнбулаг (Алтай)', 'Алтай', 'Баян-Уул', 'Бигэр', 'Бугат', 'Дарви', 'Дэлгэр',
      'Жаргалан', 'Тайшир', 'Тонхил', 'Төгрөг', 'Халиун', 'Хөхморьт', 'Цогт', 'Цээл',
      'Чандмань', 'Шарга', 'Эрдэнэ',
    ]),
  },
  {
    id: 'govisumber',
    name: 'Говьсүмбэр',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions(['Сүмбэр (Чойр)', 'Баянтал', 'Шивээговь']),
  },
  {
    id: 'darkhan-uul',
    name: 'Дархан-Уул',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions(['Дархан', 'Орхон', 'Хонгор', 'Шарын гол'], 16),
  },
  {
    id: 'dornogovi',
    name: 'Дорноговь',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Сайншанд', 'Айраг', 'Алтанширээ', 'Даланжаргалан', 'Дэлгэрэх', 'Замын-Үүд', 'Иххэт',
      'Мандах', 'Өргөн', 'Сайхандулаан', 'Улаанбадрах', 'Хатанбулаг', 'Хөвсгөл', 'Эрдэнэ',
    ]),
  },
  {
    id: 'dornod',
    name: 'Дорнод',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Хэрлэн (Чойбалсан)', 'Баяндун', 'Баянтүмэн', 'Баян-Уул', 'Булган', 'Гурванзагал',
      'Дашбалбар', 'Матад', 'Сэргэлэн', 'Халхгол', 'Хөлөнбуйр', 'Цагаан-Овоо', 'Чойбалсан', 'Чулуунхороот',
    ]),
  },
  {
    id: 'dundgovi',
    name: 'Дундговь',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Сайнцагаан (Мандалговь)', 'Адаацаг', 'Баянжаргалан', 'Говь-Угтаал', 'Гурвансайхан',
      'Дэлгэрхангай', 'Дэлгэрцогт', 'Дэрэн', 'Луус', 'Өлзийт', 'Өндөршил', 'Сайхан-Овоо',
      'Хулд', 'Цагаандэлгэр', 'Эрдэнэдалай',
    ]),
  },
  {
    id: 'zavkhan',
    name: 'Завхан',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Улиастай', 'Алдархаан', 'Асгат', 'Баянтэс', 'Баянхайрхан', 'Дөрвөлжин', 'Завханмандал',
      'Идэр', 'Их-Уул', 'Нөмрөг', 'Отгон', 'Сантмаргац', 'Сонгино', 'Тосонцэнгэл', 'Түдэвтэй',
      'Тэлмэн', 'Тэс', 'Ургамал', 'Цагаанхайрхан', 'Цагаанчулуут', 'Цэцэн-Уул', 'Шилүүстэй',
      'Эрдэнэхайрхан', 'Яруу',
    ]),
  },
  {
    id: 'orkhon',
    name: 'Орхон',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions(['Баян-Өндөр (Эрдэнэт)', 'Жаргалант'], 22),
  },
  {
    id: 'uvurkhangai',
    name: 'Өвөрхангай',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Арвайхээр', 'Баруунбаян-Улаан', 'Бат-Өлзий', 'Баянгол', 'Баян-Өндөр', 'Богд', 'Бүрд',
      'Гучин-Ус', 'Есөнзүйл', 'Зүүнбаян-Улаан', 'Нарийнтээл', 'Өлзийт', 'Сант', 'Тарагт',
      'Төгрөг', 'Уянга', 'Хайрхандулаан', 'Хархорин', 'Хужирт',
    ]),
  },
  {
    id: 'umnugovi',
    name: 'Өмнөговь',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Даланзадгад', 'Баяндалай', 'Баян-Овоо', 'Булган', 'Гурвантэс', 'Мандал-Овоо', 'Манлай',
      'Ноён', 'Номгон', 'Сэврэй', 'Ханбогд', 'Ханхонгор', 'Хүрмэн', 'Цогт-Овоо', 'Цогтцэций',
    ]),
  },
  {
    id: 'sukhbaatar',
    name: 'Сүхбаатар',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Баруун-Урт', 'Асгат', 'Баяндэлгэр', 'Дарьганга', 'Мөнххаан', 'Наран', 'Онгон',
      'Сүхбаатар', 'Түвшинширээ', 'Түмэнцогт', 'Уулбаян', 'Халзан', 'Эрдэнэцагаан',
    ]),
  },
  {
    id: 'selenge',
    name: 'Сэлэнгэ',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Сүхбаатар', 'Алтанбулаг', 'Баруунбүрэн', 'Баянгол', 'Ерөө', 'Жавхлант', 'Зүүнбүрэн',
      'Мандал', 'Орхон', 'Орхонтуул', 'Сайхан', 'Сант', 'Түшиг', 'Хушаат', 'Хүдэр', 'Цагааннуур', 'Шаамар',
    ]),
  },
  {
    id: 'tuv',
    name: 'Төв',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Зуунмод', 'Алтанбулаг', 'Аргалант', 'Архуст', 'Батсүмбэр', 'Баян', 'Баяндэлгэр',
      'Баянжаргалан', 'Баян-Өнжүүл', 'Баянхангай', 'Баянцагаан', 'Баянцогт', 'Баянчандмань',
      'Борнуур', 'Бүрэн', 'Дэлгэрхаан', 'Жаргалант', 'Заамар', 'Лүн', 'Мөнгөнморьт',
      'Өндөрширээт', 'Сэргэлэн', 'Сүмбэр', 'Угтаалцайдам', 'Цээл', 'Эрдэнэ', 'Эрдэнэсант',
    ]),
  },
  {
    id: 'uvs',
    name: 'Увс',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Улаангом', 'Баруунтуруун', 'Бөхмөрөн', 'Давст', 'Завхан', 'Зүүнговь', 'Зүүнхангай',
      'Малчин', 'Наранбулаг', 'Өлгий', 'Өмнөговь', 'Өндөрхангай', 'Сагил', 'Тариалан',
      'Түргэн', 'Тэс', 'Ховд', 'Хяргас', 'Цагаанхайрхан',
    ]),
  },
  {
    id: 'khovd',
    name: 'Ховд',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Жаргалант (Ховд)', 'Алтай', 'Булган', 'Буянт', 'Дарви', 'Дөргөн', 'Дуут',
      'Зэрэг', 'Манхан', 'Мөнххайрхан', 'Мөст', 'Мянгад', 'Үенч', 'Ховд', 'Цэцэг', 'Чандмань', 'Эрдэнэбүрэн',
    ]),
  },
  {
    id: 'khuvsgul',
    name: 'Хөвсгөл',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Мөрөн', 'Алаг-Эрдэнэ', 'Арбулаг', 'Баянзүрх', 'Бүрэнтогтох', 'Галт', 'Жаргалант',
      'Их-Уул', 'Рашаант', 'Рэнчинлхүмбэ', 'Тариалан', 'Тосонцэнгэл', 'Төмөрбулаг', 'Түнэл',
      'Улаан-Уул', 'Ханх', 'Цагааннуур', 'Цагаан-Уул', 'Цагаан-Үүр', 'Цэцэрлэг', 'Чандмань-Өндөр',
      'Шинэ-Идэр', 'Эрдэнэбулган',
    ]),
  },
  {
    id: 'khentii',
    name: 'Хэнтий',
    isCapital: false,
    subdivisions: makeAimagsSubdivisions([
      'Хэрлэн (Чингис)', 'Батноров', 'Батширээт', 'Баян-Адрага', 'Баянмөнх', 'Баян-Овоо',
      'Баянхутаг', 'Биндэр', 'Галшар', 'Дадал', 'Дархан', 'Дэлгэрхаан', 'Жаргалтхаан',
      'Мөрөн', 'Норовлин', 'Өмнөдэлгэр', 'Цэнхэрмандал',
    ]),
  },
];

export const MONGOLIAN_BANKS: string[] = [
  'Хаан Банк (Khan Bank)',
  'Голомт Банк (Golomt Bank)',
  'Худалдаа Хөгжлийн Банк (TDB)',
  'Хас Банк (XacBank)',
  'Төрийн Банк (State Bank)',
  'Капитрон Банк (Capitron Bank)',
  'Богд Банк (Bogd Bank)',
  'Ариг Банк (Arig Bank)',
  'Тээвэр Хөгжлийн Банк (TransBank)',
  'М Банк (M Bank)',
  'Чингис Хаан Банк (Chinggis Khaan Bank)',
  'ҮХОБ (NIBank)',
];

export const OTHER_BANK_VALUE = '__other__';
