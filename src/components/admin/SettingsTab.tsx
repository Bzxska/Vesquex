import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Plus, Save, Trash2, Type, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  fetchPromoUsageMapAdmin,
  mapStoreConfigDoc,
  saveStoreConfigAdmin,
} from '../../lib/firestoreService';
import type { BottomSizeRow, PromoCode, StoreConfig, TopSizeRow } from '../../types/vesquex';
import { formatMnt } from '../../utils/commerce';
import { formatLocalizedDateTime, tx } from '../../utils/i18n';

function serializeConfig(cfg: StoreConfig): string {
  const { updatedAtMs: _ignored, ...rest } = cfg;
  void _ignored;
  return JSON.stringify(rest);
}

function getConfigValidationError(cfg: StoreConfig, lang: 'mn' | 'en'): string | null {
  if (cfg.bankName.trim().length < 2) {
    return tx(lang, 'Банкны нэрийг дор хаяж 2 тэмдэгтээр оруулна уу.', 'Bank name must be at least 2 characters.');
  }
  if (cfg.accountHolder.trim().length < 2) {
    return tx(lang, 'Данс эзэмшигчийн нэрийг дор хаяж 2 тэмдэгтээр оруулна уу.', 'Account holder must be at least 2 characters.');
  }
  if (cfg.accountNumber.trim().length < 4) {
    return tx(lang, 'Дансны дугаарыг дор хаяж 4 тэмдэгтээр оруулна уу.', 'Account number must be at least 4 characters.');
  }
  if (cfg.transferInstructions.trim().length < 5) {
    return tx(
      lang,
      'Шилжүүлгийн зааврыг дор хаяж 5 тэмдэгтээр оруулна уу.',
      'Transfer instructions must be at least 5 characters.',
    );
  }
  if ((cfg.currency || 'MNT').trim().length < 3) {
    return tx(lang, 'Валютын код дор хаяж 3 тэмдэгт байх ёстой.', 'Currency code must be at least 3 characters.');
  }
  return null;
}

function isoToDatetimeLocal(iso: string | undefined): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SettingsTab() {
  const { lang, storeConfig, canEditAdmin, enterTextEditMode } = useStore();
  const [draft, setDraft] = useState<StoreConfig>(storeConfig);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'pending' | 'saving' | 'saved' | 'invalid' | 'error'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const lastSyncedJsonRef = useRef<string>(serializeConfig(storeConfig));
  const isDirtyRef = useRef<boolean>(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const chartTabLabels: Record<'tops' | 'tees' | 'bottoms' | 'accessories', string> = {
    tops: tx(lang, 'Дээд хувцас', 'Tops'),
    tees: tx(lang, 'Футболк', 'Tees'),
    bottoms: tx(lang, 'Өмд', 'Bottoms'),
    accessories: tx(lang, 'Хэрэгсэл', 'Accessories'),
  };

  // Promo creation form (blank by default)
  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed'>('percent');
  const [promoValue, setPromoValue] = useState('');
  const [promoMin, setPromoMin] = useState('');
  const [promoStartsAt, setPromoStartsAt] = useState('');
  const [promoExpiresAt, setPromoExpiresAt] = useState('');
  const [promoMaxUses, setPromoMaxUses] = useState('');
  const [promoPerCustomer, setPromoPerCustomer] = useState('');
  const [promoUsageMap, setPromoUsageMap] = useState<Record<string, number>>({});

  // Chart sub-tab
  const [chartTab, setChartTab] = useState<'tops' | 'tees' | 'bottoms' | 'accessories'>('tops');
  // Page copy sub-tab
  const [contentTab, setContentTab] = useState<'home' | 'collection' | 'sizing' | 'chrome' | 'status'>('home');

  useEffect(() => {
    const incomingJson = serializeConfig(storeConfig);
    if (!isDirtyRef.current && incomingJson !== lastSyncedJsonRef.current) {
      lastSyncedJsonRef.current = incomingJson;
      setDraft(storeConfig);
    }
  }, [storeConfig]);

  const persistConfig = useCallback(
    async (cfg: StoreConfig, showToastMessage = false) => {
      if (!canEditAdmin) return false;
      const validationErr = getConfigValidationError(cfg, lang);
      if (validationErr) {
        setSaveStatus('invalid');
        setFeedback(validationErr);
        return false;
      }
      const nextJson = serializeConfig(cfg);
      setSaving(true);
      setSaveStatus('saving');
      try {
        await saveStoreConfigAdmin(cfg);
        lastSyncedJsonRef.current = nextJson;
        isDirtyRef.current = false;
        setSaveStatus('saved');
        if (showToastMessage) {
          setFeedback(
            tx(
              lang,
              'Дэлгүүрийн тохиргоо, дроп тоолуур, промо болон хэмжээний хүснэгт хадгалагдлаа.',
              'Saved store settings, countdown, promos, and global size charts.',
            ),
          );
        } else {
          setFeedback((prev) => (prev ? null : prev));
        }
        return true;
      } catch (err: unknown) {
        setSaveStatus('error');
        setFeedback(
          err instanceof Error
            ? err.message
            : tx(lang, 'Тохиргоо хадгалахад алдаа гарлаа.', 'Failed to save settings.'),
        );
        return false;
      } finally {
        setSaving(false);
      }
    },
    [canEditAdmin, lang],
  );

  // Debounced auto-save whenever draft diverges from last persisted Firestore state
  useEffect(() => {
    if (!canEditAdmin) {
      isDirtyRef.current = false;
      return;
    }
    const draftJson = serializeConfig(draft);
    if (draftJson === lastSyncedJsonRef.current) {
      isDirtyRef.current = false;
      return;
    }

    isDirtyRef.current = true;
    const validationErr = getConfigValidationError(draft, lang);
    if (validationErr) {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      setSaveStatus('invalid');
      setFeedback(validationErr);
      return;
    }

    setSaveStatus('pending');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      void persistConfig(draft, false);
    }, 1200);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [canEditAdmin, draft, lang, persistConfig]);

  const promoCodesKey = draft.promoCodes.map((p) => p.code).join(',');
  useEffect(() => {
    const codes = promoCodesKey ? promoCodesKey.split(',') : [];
    if (codes.length === 0) return;
    let cancelled = false;
    void fetchPromoUsageMapAdmin(codes).then((usage) => {
      if (!cancelled) setPromoUsageMap(usage);
    });
    return () => {
      cancelled = true;
    };
  }, [promoCodesKey]);

  const setContentKey = (key: string, value: string) => {
    setDraft((prev) => ({
      ...prev,
      siteContent: { ...prev.siteContent, [key]: value },
    }));
  };

  const applyDropPresetHours = (hours: number) => {
    const iso = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    setContentKey('dropBannerTargetIso', iso);
  };

  const handleAddPromo = () => {
    const clean = promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
    if (clean.length < 2) {
      setFeedback(
        tx(
          lang,
          'Промо код 2–32 тэмдэгттэй (A-Z, 0-9, _, -) байх ёстой.',
          'Promo code must be 2–32 chars (A-Z, 0-9, _, -).',
        ),
      );
      return;
    }
    if (draft.promoCodes.length >= 20) {
      setFeedback(
        tx(
          lang,
          'Хамгийн ихдээ 20 промо код хадгалах боломжтой.',
          'Maximum 20 promo codes allowed.',
        ),
      );
      return;
    }
    const parsedStart = promoStartsAt ? Date.parse(promoStartsAt) : NaN;
    const parsedEnd = promoExpiresAt ? Date.parse(promoExpiresAt) : NaN;
    if (Number.isFinite(parsedStart) && Number.isFinite(parsedEnd) && parsedEnd <= parsedStart) {
      setFeedback(
        tx(
          lang,
          'Дуусах хугацаа нь эхлэх хугацаанаас хойш байх ёстой.',
          'Promo expiration must be after start time.',
        ),
      );
      return;
    }
    const parsedValue = Number(promoValue);
    if (promoValue.trim() === '' || !Number.isFinite(parsedValue) || parsedValue <= 0) {
      setFeedback(
        tx(lang, 'Хөнгөлөлтийн хэмжээг эерэг тоогоор оруулна уу.', 'Enter a positive discount value.'),
      );
      return;
    }
    const parsedMin = promoMin.trim() === '' ? 0 : Number(promoMin);
    const maxUsesNum = Number(promoMaxUses);
    const perCustNum = Number(promoPerCustomer);
    const nextPromo: PromoCode = {
      code: clean,
      type: promoType,
      value: parsedValue,
      minSubtotal: Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : undefined,
      startsAtMs: Number.isFinite(parsedStart) ? parsedStart : undefined,
      expiresAtMs: Number.isFinite(parsedEnd) ? parsedEnd : undefined,
      maxUses: Number.isFinite(maxUsesNum) && maxUsesNum > 0 ? Math.floor(maxUsesNum) : undefined,
      perCustomerLimit:
        Number.isFinite(perCustNum) && perCustNum > 0 ? Math.floor(perCustNum) : undefined,
      active: true,
    };
    setDraft((prev) => ({
      ...prev,
      promoCodes: [...prev.promoCodes.filter((p) => p.code !== clean), nextPromo],
    }));
    setPromoCode('');
    setPromoValue('');
    setPromoMin('');
    setPromoStartsAt('');
    setPromoExpiresAt('');
    setPromoMaxUses('');
    setPromoPerCustomer('');
  };

  const updateTopRow = (
    which: 'tops' | 'tees',
    idx: number,
    field: keyof TopSizeRow,
    val: string,
  ) => {
    setDraft((prev) => {
      const rows = [...prev.sizeCharts[which]];
      rows[idx] = { ...rows[idx], [field]: val };
      return {
        ...prev,
        sizeCharts: { ...prev.sizeCharts, [which]: rows },
      };
    });
  };

  const updateBottomRow = (idx: number, field: keyof BottomSizeRow, val: string) => {
    setDraft((prev) => {
      const rows = [...prev.sizeCharts.bottoms];
      rows[idx] = { ...rows[idx], [field]: val };
      return {
        ...prev,
        sizeCharts: { ...prev.sizeCharts, bottoms: rows },
      };
    });
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    await persistConfig(draft, true);
  };

  const handleExportConfig = () => {
    const { updatedAtMs: _ignored, ...exportData } = draft;
    void _ignored;
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vesquex-store-config.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setFeedback(
      tx(
        lang,
        'Тохиргоо, бичвэр болон байршлын нөөц файл татагдлаа (vesquex-store-config.json).',
        'Downloaded config, copy, and layout backup (vesquex-store-config.json).',
      ),
    );
  };

  const handleImportConfig = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(tx(lang, 'Буруу JSON файл байна.', 'Invalid JSON configuration file.'));
      }
      const mapped = mapStoreConfigDoc(parsed as Record<string, unknown>);
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      isDirtyRef.current = true;
      setDraft(mapped);
      const ok = await persistConfig(mapped, false);
      if (ok) {
        setFeedback(
          tx(
            lang,
            'Нөөц файлаас бүх бичвэр, байршил, тохиргоо сэргээгдэж өгөгдлийн санд хадгалагдлаа.',
            'Imported and saved all copy, layouts, and settings to the database.',
          ),
        );
      }
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Файл уншихад алдаа гарлаа.', 'Failed to import configuration file.'),
      );
    }
  };

  const contentFieldGroups: Record<
    'home' | 'collection' | 'sizing' | 'chrome' | 'status',
    { key: string; label: string; textarea?: boolean; full?: boolean }[]
  > = {
    home: [
      { key: 'heroEyebrow', label: tx(lang, 'Эхний дээд жижиг гарчиг (Eyebrow)', 'Hero Eyebrow'), full: true },
      { key: 'heroHeadline', label: tx(lang, 'Нүүр хуудасны том үндсэн гарчиг', 'Hero Main Headline'), full: true },
      { key: 'heroSubcopy', label: tx(lang, 'Том гарчгийн доорх тайлбар', 'Hero Subcopy'), textarea: true, full: true },
      { key: 'heroPrimaryCta', label: tx(lang, 'Үндсэн товчны бичвэр (тоо автоматаар нэмэгдэнэ)', 'Hero Primary CTA') },
      { key: 'featuredEyebrow', label: tx(lang, 'Онцлох хэсгийн дээд шошго', 'Featured Eyebrow') },
      { key: 'featuredHeading', label: tx(lang, 'Онцлох хэсгийн гарчиг', 'Featured Heading') },
      { key: 'featuredShippingText', label: tx(lang, 'Хүргэлтийн хугацааны бичвэр', 'Shipping Window Copy') },
      { key: 'featuredExploreLink', label: tx(lang, 'Бүх загварыг үзэх линк', 'Featured Explore Link') },
      { key: 'sizingSectionEyebrow', label: tx(lang, 'Эсгүүрийн хэсгийн дээд шошго', 'Sizing Section Eyebrow') },
      { key: 'sizingSectionHeading', label: tx(lang, 'Эсгүүрийн хэсгийн гарчиг', 'Sizing Section Heading') },
      { key: 'sizingSectionBody', label: tx(lang, 'Эсгүүрийн хэсгийн тайлбар', 'Sizing Section Body'), textarea: true, full: true },
      { key: 'sizingSectionCta', label: tx(lang, 'Эсгүүрийн товчны бичвэр', 'Sizing Section CTA'), full: true },
      { key: 'card02Eyebrow', label: tx(lang, 'Карт 01: Дээд шошго (Хүргэлт)', 'Card 01 Eyebrow (Shipping)') },
      {
        key: 'card02Title',
        label: tx(lang, 'Карт 01: Гарчиг (хоосон = автомат дүн)', 'Card 01 Title (blank = auto threshold)'),
      },
      {
        key: 'card02Body',
        label: tx(lang, 'Карт 01: Тайлбар (хоосон = автомат хүргэлтийн үнэ)', 'Card 01 Body (blank = auto flat fee)'),
        textarea: true,
        full: true,
      },
      { key: 'card03Eyebrow', label: tx(lang, 'Карт 02: Дээд шошго (Буцаалтын нөхцөл)', 'Card 02 Eyebrow (Return Policy)'), full: true },
    ],
    collection: [
      { key: 'collectionEyebrow', label: tx(lang, 'Хуудасны дээд шошго (Eyebrow)', 'Collection Eyebrow') },
      { key: 'collectionHeading', label: tx(lang, 'Хуудасны үндсэн гарчиг', 'Collection Heading') },
      { key: 'collectionSearchPlaceholder', label: tx(lang, 'Хайлтын талбарын бичвэр', 'Search Placeholder') },
      { key: 'collectionFilterBtnLabel', label: tx(lang, 'Шүүлтүүр товчны бичвэр', 'Filter Button Label') },
      { key: 'collectionEmptyTitle', label: tx(lang, 'Илэрц олдоогүй үеийн гарчиг', 'Empty State Title'), full: true },
      { key: 'collectionEmptyBody', label: tx(lang, 'Илэрц олдоогүй үеийн тайлбар', 'Empty State Body'), textarea: true, full: true },
    ],
    sizing: [
      { key: 'sizingPageEyebrow', label: tx(lang, 'Хуудасны дээд шошго (Eyebrow)', 'Sizing Page Eyebrow'), full: true },
      { key: 'sizingPageHeading', label: tx(lang, 'Хуудасны үндсэн гарчиг', 'Sizing Page Heading'), full: true },
      { key: 'sizingCardTitle', label: tx(lang, 'Тооцоолуурын картын гарчиг', 'Calculator Card Title'), full: true },
      { key: 'sizingCardSubtitle', label: tx(lang, 'Тооцоолуурын картын тайлбар', 'Calculator Card Subtitle'), textarea: true, full: true },
    ],
    chrome: [
      { key: 'navHomeLabel', label: tx(lang, 'Цэс: Нүүр', 'Nav: Home') },
      { key: 'navCollectionLabel', label: tx(lang, 'Цэс: Бүх загвар', 'Nav: Collection') },
      { key: 'navSizingLabel', label: tx(lang, 'Цэс: Хэмжээ', 'Nav: Sizing') },
      { key: 'navTrackOrderLabel', label: tx(lang, 'Цэс: Захиалга шалгах', 'Nav: Track Order') },
      { key: 'bagButtonLabel', label: tx(lang, 'Сагсны товчны нэр', 'Bag Button Label') },
      { key: 'instagramHandle', label: tx(lang, 'Instagram хаяг', 'Instagram Handle') },
      { key: 'instagramUrl', label: tx(lang, 'Instagram холбоос', 'Instagram URL'), full: true },
      { key: 'footerDescription', label: tx(lang, 'Хөл хэсэг: Брэндийн тайлбар', 'Footer Brand Description'), textarea: true, full: true },
      { key: 'footerNavTitle', label: tx(lang, 'Хөл хэсэг: Цэсийн гарчиг', 'Footer Navigation Title') },
      { key: 'footerAccountTitle', label: tx(lang, 'Хөл хэсэг: Бүртгэлийн гарчиг', 'Footer Account Title') },
      { key: 'footerAccountDesc', label: tx(lang, 'Хөл хэсэг: Нэвтрэх тайлбар', 'Footer Account Description'), textarea: true, full: true },
      { key: 'footerCopyright', label: tx(lang, 'Хөл хэсэг: Зохиогчийн эрх', 'Footer Copyright') },
      { key: 'footerTagline', label: tx(lang, 'Хөл хэсэг: Баруун доод бичвэр', 'Footer Right Tagline') },
    ],
    status: [
      { key: 'statusPendingLabel', label: tx(lang, 'Төлөв: Хүлээгдэж буй шошго', 'Status Pending Label') },
      { key: 'statusVerifiedLabel', label: tx(lang, 'Төлөв: Баталгаажсан шошго', 'Status Verified Label') },
      { key: 'statusShippedLabel', label: tx(lang, 'Төлөв: Илгээгдсэн шошго', 'Status Shipped Label') },
      { key: 'statusCancelledLabel', label: tx(lang, 'Төлөв: Цуцлагдсан шошго', 'Status Cancelled Label') },
      { key: 'returnPolicyTitle', label: tx(lang, 'Буцаалтын нөхцөлийн гарчиг', 'Return Policy Title'), full: true },
      { key: 'returnPolicyBody', label: tx(lang, 'Буцаалтын нөхцөлийн тайлбар (дээд тал нь 400 тэмдэгт)', 'Return Policy Body (max 400 chars)'), textarea: true, full: true },
    ],
  };

  return (
    <form
      onSubmit={(e) => {
        if (!canEditAdmin) {
          e.preventDefault();
          return;
        }
        void handleSaveAll(e);
      }}
      className="flex flex-col gap-6 text-xs text-[#F2F3F7]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#FFFFFF]">
            {tx(lang, 'Дэлгүүрийн тохиргоо, Дроп & Бичвэр', 'Storefront Settings, Drops & Copy')}
          </h2>
          <p className="text-xs text-[#9D9FAA]">
            {tx(
              lang,
              'Төлбөр, хүргэлт, дроп тоолуур болон сайтын бичвэрийг шууд шинэчилнэ.',
              'Updates payment accounts, delivery fees, countdown, and site copy live.',
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {saveStatus !== 'idle' && (
            <span
              className={`px-2.5 py-1 text-[11px] font-mono border ${
                saveStatus === 'saved'
                  ? 'border-[#1F4A33] bg-[#0E1A14] text-[#34D399]'
                  : saveStatus === 'error' || saveStatus === 'invalid'
                    ? 'border-[#52222A] bg-[#1D0E12] text-[#FF6B78]'
                    : 'border-white/15 bg-white/[0.04] text-[#C8CAD6]'
              }`}
            >
              {saveStatus === 'saving'
                ? tx(lang, 'Хадгалж байна...', 'Saving...')
                : saveStatus === 'pending'
                  ? tx(lang, 'Автоматаар хадгалагдана...', 'Unsaved changes...')
                  : saveStatus === 'saved'
                    ? tx(lang, 'Өгөгдлийн санд хадгалагдсан', 'Saved to database')
                    : saveStatus === 'invalid'
                      ? tx(lang, 'Шаардлагатай талбар дутуу', 'Required fields missing')
                      : tx(lang, 'Хадгалахад алдаа', 'Save error')}
            </span>
          )}
          <button
            type="button"
            onClick={handleExportConfig}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-white/20 bg-white/[0.04] text-xs text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Экспорт (JSON)', 'Export JSON')}</span>
          </button>
          {canEditAdmin && (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-white/20 bg-white/[0.04] text-xs text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{tx(lang, 'Импорт (JSON)', 'Import JSON')}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleImportConfig(file);
                }}
              />
              <button
                type="submit"
                disabled={saving}
                className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold transition-all cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {saving ? tx(lang, 'Хадгалж байна...', 'Saving...') : tx(lang, 'Тохиргоо хадгалах', 'Save Settings')}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-white/[0.06] border border-white/20 font-medium text-[#FFFFFF]">
          {feedback}
        </div>
      )}

      <fieldset disabled={!canEditAdmin} className="contents">
      {/* 1. Bank & Shipping */}
      <section className="bg-[#0E0E14] border border-[#232330] p-5 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[#F2F3F7]">
          {tx(lang, 'Банкны данс & Хүргэлтийн төлбөр', 'Bank Account & Shipping Fees')}
        </h3>
         <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">{tx(lang, 'Банкны нэр', 'Bank Name')}</span>
            <input
              type="text"
              required
              value={draft.bankName}
              onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">
              {tx(lang, 'Данс эзэмшигч', 'Account Holder')}
            </span>
            <input
              type="text"
              required
              value={draft.accountHolder}
              onChange={(e) => setDraft({ ...draft, accountHolder: e.target.value })}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">
              {tx(lang, 'Дансны дугаар', 'Account Number')}
            </span>
            <input
              type="text"
              required
              value={draft.accountNumber}
              onChange={(e) => setDraft({ ...draft, accountNumber: e.target.value })}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
        </div>


        <label className="flex flex-col gap-1">
          <span className="font-semibold text-[#9899A6]">
            {tx(
              lang,
              'Шилжүүлгийн заавар (дээд тал нь 400 тэмдэгт)',
              'Transfer Instructions (max 400 chars)',
            )}
          </span>
          <textarea
            rows={2}
            maxLength={400}
            value={draft.transferInstructions}
            onChange={(e) => setDraft({ ...draft, transferInstructions: e.target.value })}
            className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
          />
        </label>


        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">
              {tx(lang, 'Үнэгүй хүргэлтийн босго (₮)', 'Free Shipping Threshold (MNT)')}
            </span>
            <input
              type="number"
              min={0}
              max={50000000}
              value={draft.freeShippingThreshold}
              onChange={(e) =>
                setDraft({ ...draft, freeShippingThreshold: Number(e.target.value) })
              }
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">
              {tx(lang, 'Хүргэлтийн суурь төлбөр (₮)', 'Flat Shipping Fee (MNT)')}
            </span>
            <input
              type="number"
              min={0}
              max={1000000}
              value={draft.flatShippingFee}
              onChange={(e) => setDraft({ ...draft, flatShippingFee: Number(e.target.value) })}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">
              {tx(lang, 'Нөөцлөх хугацаа (цаг · 1–168)', 'Stock Reservation Window (hrs · 1–168)')}
            </span>
            <input
              type="number"
              min={1}
              max={168}
              value={draft.reservationWindowHours ?? 24}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  reservationWindowHours: Math.min(168, Math.max(1, Number(e.target.value) || 24)),
                })
              }
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
        </div>
      </section>

      {/* 2. Limited Drop Countdown */}
      <section className="bg-[#0E0E14] border border-[#232330] p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F2F3F7]">
            {tx(lang, 'Хязгаартай дроп тоолуур', 'Limited Drop Countdown')}
          </h3>
          <label className="inline-flex items-center gap-2 font-semibold text-[#F2F3F7] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.siteContent.dropBannerEnabled === 'true'}
              onChange={(e) =>
                setContentKey('dropBannerEnabled', e.target.checked ? 'true' : 'false')
              }
              className="accent-[#FFFFFF]"
            />
            <span>{tx(lang, 'Тоолуур идэвхтэй', 'Countdown Enabled')}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#9D9FAA]">{tx(lang, 'Хурдан сонголт:', 'Quick presets:')}</span>
          {[
            { label: tx(lang, '+24 цаг', '+24h'), hours: 24 },
            { label: tx(lang, '+72 цаг', '+72h'), hours: 72 },
            { label: tx(lang, '+7 хоног', '+7d'), hours: 168 },
          ].map((p) => (
            <button
              key={p.hours}
              type="button"
              onClick={() => applyDropPresetHours(p.hours)}
              className="px-2.5 py-1 border border-white/20 bg-white/[0.04] font-mono text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setContentKey('dropBannerTargetIso', '')}
            className="px-2.5 py-1 border border-white/15 bg-transparent font-mono text-[#A2A4B0] hover:border-[#FF4D5A] hover:text-[#FF8590] cursor-pointer"
          >
            {tx(lang, 'Огноогүй (Нуух)', 'No Date (Hide)')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">
              {tx(lang, 'Товлосон огноо & цаг', 'Target Date & Time')}
            </span>
            <input
              type="datetime-local"
              value={isoToDatetimeLocal(draft.siteContent.dropBannerTargetIso)}
              onChange={(e) => {
                if (!e.target.value) {
                  setContentKey('dropBannerTargetIso', '');
                  return;
                }
                const ms = Date.parse(e.target.value);
                if (Number.isFinite(ms)) {
                  setContentKey('dropBannerTargetIso', new Date(ms).toISOString());
                }
              }}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">{tx(lang, 'Шошгоны текст', 'Badge Text')}</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerBadge || ''}
              onChange={(e) => setContentKey('dropBannerBadge', e.target.value)}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">{tx(lang, 'Товчны текст', 'CTA Label')}</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerCtaLabel || ''}
              onChange={(e) => setContentKey('dropBannerCtaLabel', e.target.value)}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="font-semibold text-[#9899A6]">{tx(lang, 'Хямдралын гарчиг', 'Sale Headline')}</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerTitle || ''}
              onChange={(e) => setContentKey('dropBannerTitle', e.target.value)}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">
              {tx(lang, 'Дууссаны дараах бичвэр', 'Expired Copy')}
            </span>
            <input
              type="text"
              value={draft.siteContent.dropBannerExpiredText || ''}
              onChange={(e) => setContentKey('dropBannerExpiredText', e.target.value)}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
        </div>
      </section>

      {/* 3. Promo Codes CRUD */}
      <section className="bg-[#0E0E14] border border-[#232330] p-5 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[#F2F3F7]">
          {tx(lang, 'Промо кодууд', 'Promo Codes')} ({draft.promoCodes.length}/20)
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder={tx(lang, 'КОД', 'CODE')}
            className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono placeholder:text-[#6B6C7A] focus:outline-none focus:border-[#FFFFFF]"
          />
          <select
            value={promoType}
            onChange={(e) => setPromoType(e.target.value as 'percent' | 'fixed')}
            className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
          >
            <option value="percent">{tx(lang, 'Хувь (%)', 'Percent (%)')}</option>
            <option value="fixed">{tx(lang, 'Тогтмол (₮)', 'Fixed (₮)')}</option>
          </select>
          <input
            type="number"
            min={0}
            value={promoValue}
            onChange={(e) => setPromoValue(e.target.value)}
            placeholder={tx(lang, 'Хэмжээ', 'Value')}
            className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono placeholder:text-[#6B6C7A] focus:outline-none focus:border-[#FFFFFF]"
          />
          <input
            type="number"
            min={0}
            value={promoMin}
            onChange={(e) => setPromoMin(e.target.value)}
            placeholder={tx(lang, 'Доод дүн', 'Min subtotal')}
            className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono placeholder:text-[#6B6C7A] focus:outline-none focus:border-[#FFFFFF]"
          />
          <button
            type="button"
            onClick={handleAddPromo}
            className="y2k-chamfer y2k-chrome-btn inline-flex items-center justify-center gap-1 px-3 py-2 font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Нэмэх', 'Add')}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[#7D7F8E]">
              {tx(lang, 'Эхлэх хугацаа (сонголттой)', 'Starts At (optional)')}
            </span>
            <input
              type="datetime-local"
              value={promoStartsAt}
              onChange={(e) => setPromoStartsAt(e.target.value)}
              className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[#7D7F8E]">
              {tx(lang, 'Дуусах хугацаа (сонголттой)', 'Expires At (optional)')}
            </span>
            <input
              type="datetime-local"
              value={promoExpiresAt}
              onChange={(e) => setPromoExpiresAt(e.target.value)}
              className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[#7D7F8E]">
              {tx(lang, 'Нийт ашиглах хязгаар', 'Max Total Uses')}
            </span>
            <input
              type="number"
              min={1}
              value={promoMaxUses}
              onChange={(e) => setPromoMaxUses(e.target.value)}
              placeholder={tx(lang, 'Хязгааргүй', 'Unlimited')}
              className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono placeholder:text-[#6B6C7A] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[#7D7F8E]">
              {tx(lang, '1 хэрэглэгчийн хязгаар', 'Per-Customer Limit')}
            </span>
            <input
              type="number"
              min={1}
              value={promoPerCustomer}
              onChange={(e) => setPromoPerCustomer(e.target.value)}
              placeholder={tx(lang, 'Хязгааргүй', 'Unlimited')}
              className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono placeholder:text-[#6B6C7A] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
        </div>

        <div className="divide-y divide-white/10 border border-white/15">
          {draft.promoCodes.map((p) => {
            const liveUsed = promoUsageMap[p.code] ?? p.usedCount ?? 0;
            return (
              <div
                key={p.code}
                className="px-3 py-2.5 bg-[#06060A] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex flex-col gap-1">
                  <div className="font-mono text-[#9D9FAA] flex flex-wrap items-center gap-2">
                    <strong className="text-[#FFFFFF]">{p.code}</strong>
                    <span>· {p.type === 'percent' ? `${p.value}%` : formatMnt(p.value)}</span>
                    {p.minSubtotal ? (
                      <span>
                        · {tx(lang, 'доод дүн', 'min')} {formatMnt(p.minSubtotal)}
                      </span>
                    ) : null}
                    <span className="px-1.5 py-0.5 text-[10px] border border-white/15 bg-white/[0.04] text-[#FFFFFF]">
                      {tx(lang, 'Ашиглалт:', 'Uses:')} {liveUsed} / {p.maxUses ?? '∞'}
                    </span>
                    {p.perCustomerLimit ? (
                      <span className="text-[11px] text-[#7D7F8E]">
                        ({tx(lang, `1 хүнд ≤${p.perCustomerLimit}`, `≤${p.perCustomerLimit}/customer`)})
                      </span>
                    ) : null}
                  </div>
                  {(p.startsAtMs || p.expiresAtMs) && (
                    <div className="font-mono text-[10px] text-[#7D7F8E] flex flex-wrap gap-3">
                      {p.startsAtMs && (
                        <span>
                          {tx(lang, 'Эхлэх:', 'Starts:')} {formatLocalizedDateTime(p.startsAtMs, lang)}
                        </span>
                      )}
                      {p.expiresAtMs && (
                        <span className={p.expiresAtMs <= Date.now() ? 'text-[#FF6B78]' : ''}>
                          {tx(lang, 'Дуусах:', 'Expires:')} {formatLocalizedDateTime(p.expiresAtMs, lang)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        promoCodes: prev.promoCodes.map((x) =>
                          x.code === p.code ? { ...x, active: !x.active } : x,
                        ),
                      }))
                    }
                    className={`px-2 py-0.5 font-mono border cursor-pointer ${
                      p.active
                        ? 'border-[#1F4A33] bg-[#0E1A14] text-[#34D399]'
                        : 'border-white/15 text-[#7D7F8E]'
                    }`}
                  >
                    {p.active ? tx(lang, 'Идэвхтэй', 'Active') : tx(lang, 'Идэвхгүй', 'Inactive')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        promoCodes: prev.promoCodes.filter((x) => x.code !== p.code),
                      }))
                    }
                    className="p-1 text-[#FF6B78] hover:bg-[#1D0E12] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Global Size Charts Editor */}
      <section className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#FFFFFF]">
            {tx(lang, 'Хэмжээний ерөнхий хүснэгт', 'Global Size Charts')}
          </h3>
          <div className="flex gap-1 bg-[#06060A] p-1 border border-white/15">
            {(['tops', 'tees', 'bottoms', 'accessories'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setChartTab(t)}
                className={`px-2.5 py-1 cursor-pointer ${
                  chartTab === t
                    ? 'y2k-chrome-btn font-bold'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                {chartTabLabels[t]}
              </button>
            ))}
          </div>
        </div>

        {chartTab === 'accessories' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold text-[#9899A6]">
                {tx(lang, 'Хэрэгслийн хэмжээний тэмдэг', 'Accessory Size Label')}
              </span>
              <input
                type="text"
                value={draft.sizeCharts.accessorySizeLabel}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    sizeCharts: { ...draft.sizeCharts, accessorySizeLabel: e.target.value },
                  })
                }
                className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold text-[#9899A6]">{tx(lang, 'Хэмжээний хүрээ', 'Fit Range')}</span>
              <input
                type="text"
                value={draft.sizeCharts.accessoryRange}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    sizeCharts: { ...draft.sizeCharts, accessoryRange: e.target.value },
                  })
                }
                className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7]"
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-semibold text-[#9899A6]">
                {tx(lang, 'Хэрэгслийн тайлбар', 'Accessory Spec Note')}
              </span>
              <input
                type="text"
                value={draft.sizeCharts.accessoryNote}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    sizeCharts: { ...draft.sizeCharts, accessoryNote: e.target.value },
                  })
                }
                className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7]"
              />
            </label>
          </div>
        ) : chartTab === 'bottoms' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono">
              <thead>
                <tr className="border-b border-[#232330] text-[#6B6C7A]">
                  <th className="py-1.5 pr-2">{tx(lang, 'Хэмжээ', 'Size')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Өндөр', 'Height')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Жин', 'Weight')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Бэлхүүс', 'Waist')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Урт', 'Length')}</th>
                  <th className="py-1.5">{tx(lang, 'Гуя', 'Thigh')}</th>
                </tr>
              </thead>
              <tbody>
                {draft.sizeCharts.bottoms.map((row, idx) => (
                  <tr key={idx} className="border-b border-[#181822]">
                    {(['size', 'heightRange', 'weightRange', 'waistCm', 'lengthCm', 'thighCm'] as const).map(
                      (field) => (
                        <td key={field} className="py-1.5 pr-2">
                          <input
                            type="text"
                            value={row[field]}
                            onChange={(e) => updateBottomRow(idx, field, e.target.value)}
                            className="w-20 px-1.5 py-1 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                          />
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono">
              <thead>
                <tr className="border-b border-[#232330] text-[#6B6C7A]">
                  <th className="py-1.5 pr-2">{tx(lang, 'Хэмжээ', 'Size')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Өндөр', 'Height')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Жин', 'Weight')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Цээж', 'Chest')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Мөр', 'Shoulder')}</th>
                  <th className="py-1.5 pr-2">{tx(lang, 'Урт', 'Length')}</th>
                  <th className="py-1.5">{tx(lang, 'Ханцуй', 'Sleeve')}</th>
                </tr>
              </thead>
              <tbody>
                {draft.sizeCharts[chartTab].map((row, idx) => (
                  <tr key={idx} className="border-b border-[#181822]">
                    {(
                      [
                        'size',
                        'heightRange',
                        'weightRange',
                        'chestCm',
                        'shoulderCm',
                        'lengthCm',
                        'sleeveCm',
                      ] as const
                    ).map((field) => (
                      <td key={field} className="py-1.5 pr-2">
                        <input
                          type="text"
                          value={row[field]}
                          onChange={(e) => updateTopRow(chartTab, idx, field, e.target.value)}
                          className="w-20 px-1.5 py-1 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5. Page-by-Page Site Content Copy Editor */}
      <section className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#FFFFFF]">
              {tx(
                lang,
                'Хуудас бүрийн бичвэр засах',
                'Page-by-Page Storefront Copy',
              )}
            </h3>
            <p className="text-[11px] text-[#9D9FAA] mt-0.5">
              {tx(
                lang,
                'Хуудас сонгон тухайн хэсгийн гарчиг, тайлбар, товчны үгийг өөрчилнө үү (нэг талбар дээд тал нь 400 тэмдэгт).',
                'Select a page below to edit headings, descriptions, and buttons (max 400 chars per field).',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEditAdmin && (
              <button
                type="button"
                onClick={() =>
                  enterTextEditMode(
                    contentTab === 'collection'
                      ? '/collection'
                      : contentTab === 'sizing'
                        ? '/sizing'
                        : '/',
                  )
                }
                className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
              >
                <Type className="w-3.5 h-3.5" />
                <span>{tx(lang, 'Шууд вэб дээр засах', 'Edit Live on Site')}</span>
              </button>
            )}
            <div className="flex flex-wrap gap-1 bg-[#06060A] p-1 border border-white/15">
            {(
              [
                { id: 'home', label: tx(lang, 'Нүүр хуудас', 'Home') },
                { id: 'collection', label: tx(lang, 'Бүх загвар', 'Collection') },
                { id: 'sizing', label: tx(lang, 'Хэмжээ', 'Sizing') },
                { id: 'chrome', label: tx(lang, 'Цэс & Хөл', 'Header & Footer') },
                { id: 'status', label: tx(lang, 'Төлөв & Буцаалт', 'Status & Policy') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setContentTab(tab.id)}
                className={`px-2.5 py-1 cursor-pointer transition-colors ${
                  contentTab === tab.id
                    ? 'y2k-chrome-btn font-bold'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {contentFieldGroups[contentTab].map((item) => (
            <label
              key={item.key}
              className={`flex flex-col gap-1 ${item.full ? 'sm:col-span-2' : ''}`}
            >
              <span className="font-semibold text-[#9899A6]">{item.label}</span>
              {item.textarea ? (
                <textarea
                  rows={2}
                  maxLength={400}
                  value={draft.siteContent[item.key] ?? ''}
                  placeholder=""
                  onChange={(e) => setContentKey(item.key, e.target.value)}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] placeholder:text-[#525464] focus:outline-none focus:border-[#FFFFFF]"
                />
              ) : (
                <input
                  type="text"
                  maxLength={400}
                  value={draft.siteContent[item.key] ?? ''}
                  placeholder=""
                  onChange={(e) => setContentKey(item.key, e.target.value)}
                  className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] placeholder:text-[#525464] focus:outline-none focus:border-[#FFFFFF]"
                />
              )}
            </label>
          ))}
        </div>

        {canEditAdmin && (
          <div className="pt-2 flex justify-end border-t border-white/10">
            <button
              type="submit"
              disabled={saving}
              className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold transition-all cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving ? tx(lang, 'Хадгалж байна...', 'Saving...') : tx(lang, 'Өөрчлөлтийг хадгалах', 'Save Changes')}
              </span>
            </button>
          </div>
        )}
      </section>
      </fieldset>
    </form>
  );
}
