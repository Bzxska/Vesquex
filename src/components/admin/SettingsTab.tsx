import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { saveStoreConfigAdmin } from '../../lib/firestoreService';
import type { BottomSizeRow, PromoCode, StoreConfig, TopSizeRow } from '../../types/vesquex';
import { formatMnt } from '../../utils/commerce';

function isoToDatetimeLocal(iso: string | undefined): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SettingsTab() {
  const { storeConfig } = useStore();
  const [draft, setDraft] = useState<StoreConfig>(storeConfig);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Promo creation form
  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed'>('percent');
  const [promoValue, setPromoValue] = useState(10);
  const [promoMin, setPromoMin] = useState(0);

  // Chart sub-tab
  const [chartTab, setChartTab] = useState<'tops' | 'tees' | 'bottoms' | 'accessories'>('tops');

  useEffect(() => {
    setDraft(storeConfig);
  }, [storeConfig]);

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
      setFeedback('Promo code must be 2–32 characters (A-Z, 0-9, _, -).');
      return;
    }
    if (draft.promoCodes.length >= 20) {
      setFeedback('Maximum 20 promo codes allowed.');
      return;
    }
    const nextPromo: PromoCode = {
      code: clean,
      type: promoType,
      value: promoValue,
      minSubtotal: promoMin > 0 ? promoMin : undefined,
      active: true,
    };
    setDraft((prev) => ({
      ...prev,
      promoCodes: [...prev.promoCodes.filter((p) => p.code !== clean), nextPromo],
    }));
    setPromoCode('');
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
    setSaving(true);
    setFeedback(null);
    try {
      await saveStoreConfigAdmin(draft);
      setFeedback('Store configuration, drop countdown, promos, and size charts saved.');
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save store configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveAll} className="flex flex-col gap-6 text-xs text-[#F2F3F7]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#FFFFFF]">
            Store Config, Drop & Content
          </h2>
          <p className="text-xs text-[#9D9FAA]">
            Updates `/storeConfig/main` while preserving legacy optional fields.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold transition-all cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 bg-white/[0.06] border border-white/20 font-medium text-[#FFFFFF]">
          {feedback}
        </div>
      )}

      {/* 1. Bank & Shipping */}
      <section className="bg-[#0E0E14] border border-[#232330] p-5 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[#F2F3F7]">Bank Account & Shipping Fees</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">Bank Name</span>
            <input
              type="text"
              required
              value={draft.bankName}
              onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">Account Holder</span>
            <input
              type="text"
              required
              value={draft.accountHolder}
              onChange={(e) => setDraft({ ...draft, accountHolder: e.target.value })}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">Account Number</span>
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
          <span className="font-semibold text-[#9899A6]">Transfer Instructions (max 400 chars)</span>
          <textarea
            rows={2}
            maxLength={400}
            value={draft.transferInstructions}
            onChange={(e) => setDraft({ ...draft, transferInstructions: e.target.value })}
            className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">Free Shipping Threshold (MNT)</span>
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
            <span className="font-semibold text-[#9899A6]">Flat Shipping Fee (MNT)</span>
            <input
              type="number"
              min={0}
              max={1000000}
              value={draft.flatShippingFee}
              onChange={(e) => setDraft({ ...draft, flatShippingFee: Number(e.target.value) })}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
        </div>
      </section>

      {/* 2. Limited Drop Countdown */}
      <section className="bg-[#0E0E14] border border-[#232330] p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F2F3F7]">Limited Drop Countdown</h3>
          <label className="inline-flex items-center gap-2 font-semibold text-[#F2F3F7] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.siteContent.dropBannerEnabled === 'true'}
              onChange={(e) =>
                setContentKey('dropBannerEnabled', e.target.checked ? 'true' : 'false')
              }
              className="accent-[#FFFFFF]"
            />
            <span>Banner Enabled</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#9D9FAA]">Quick Target Presets:</span>
          {[
            { label: '+24h', hours: 24 },
            { label: '+72h', hours: 72 },
            { label: '+7d', hours: 168 },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyDropPresetHours(p.hours)}
              className="px-2.5 py-1 border border-white/20 bg-white/[0.04] font-mono text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">Target Date & Time</span>
            <input
              type="datetime-local"
              value={isoToDatetimeLocal(draft.siteContent.dropBannerTargetIso)}
              onChange={(e) => {
                const ms = Date.parse(e.target.value);
                if (Number.isFinite(ms)) {
                  setContentKey('dropBannerTargetIso', new Date(ms).toISOString());
                }
              }}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">Badge Label</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerBadge || ''}
              onChange={(e) => setContentKey('dropBannerBadge', e.target.value)}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">CTA Label</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerCtaLabel || ''}
              onChange={(e) => setContentKey('dropBannerCtaLabel', e.target.value)}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="font-semibold text-[#9899A6]">Banner Title</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerTitle || ''}
              onChange={(e) => setContentKey('dropBannerTitle', e.target.value)}
              className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-[#9899A6]">Expired Message</span>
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
          Promo Codes ({draft.promoCodes.length}/20)
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder="CODE (e.g. ZYV15)"
            className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono placeholder:text-[#6B6C7A] focus:outline-none focus:border-[#FFFFFF]"
          />
          <select
            value={promoType}
            onChange={(e) => setPromoType(e.target.value as 'percent' | 'fixed')}
            className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
          >
            <option value="percent">Percent (%)</option>
            <option value="fixed">Fixed (MNT)</option>
          </select>
          <input
            type="number"
            min={0}
            value={promoValue}
            onChange={(e) => setPromoValue(Number(e.target.value))}
            placeholder="Value"
            className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
          />
          <input
            type="number"
            min={0}
            value={promoMin}
            onChange={(e) => setPromoMin(Number(e.target.value))}
            placeholder="Min subtotal"
            className="px-2.5 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] font-mono focus:outline-none focus:border-[#FFFFFF]"
          />
          <button
            type="button"
            onClick={handleAddPromo}
            className="y2k-chamfer y2k-chrome-btn inline-flex items-center justify-center gap-1 px-3 py-2 font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        <div className="divide-y divide-white/10 border border-white/15">
          {draft.promoCodes.map((p) => (
            <div key={p.code} className="px-3 py-2 bg-[#06060A] flex items-center justify-between gap-2">
              <div className="font-mono text-[#9D9FAA]">
                <strong className="text-[#FFFFFF]">{p.code}</strong> ·{' '}
                {p.type === 'percent' ? `${p.value}%` : formatMnt(p.value)}
                {p.minSubtotal ? ` · min ${formatMnt(p.minSubtotal)}` : ''}
              </div>
              <div className="flex items-center gap-2">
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
                  {p.active ? 'Active' : 'Inactive'}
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
          ))}
        </div>
      </section>

      {/* 4. Global Size Charts Editor */}
      <section className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#FFFFFF]">Global Size Charts</h3>
          <div className="flex gap-1 bg-[#06060A] p-1 border border-white/15">
            {(['tops', 'tees', 'bottoms', 'accessories'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setChartTab(t)}
                className={`px-2.5 py-1 capitalize cursor-pointer ${
                  chartTab === t
                    ? 'y2k-chrome-btn font-bold'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {chartTab === 'accessories' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-semibold text-[#9899A6]">Accessory Size Label</span>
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
              <span className="font-semibold text-[#9899A6]">Accessory Range</span>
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
              <span className="font-semibold text-[#9899A6]">Accessory Note</span>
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
                  <th className="py-1.5 pr-2">Size</th>
                  <th className="py-1.5 pr-2">Height</th>
                  <th className="py-1.5 pr-2">Weight</th>
                  <th className="py-1.5 pr-2">Waist</th>
                  <th className="py-1.5 pr-2">Length</th>
                  <th className="py-1.5">Thigh</th>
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
                  <th className="py-1.5 pr-2">Size</th>
                  <th className="py-1.5 pr-2">Height</th>
                  <th className="py-1.5 pr-2">Weight</th>
                  <th className="py-1.5 pr-2">Chest</th>
                  <th className="py-1.5 pr-2">Shoulder</th>
                  <th className="py-1.5 pr-2">Length</th>
                  <th className="py-1.5">Sleeve</th>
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

      {/* 5. Site Content Copy Keys */}
      <section className="bg-[#0E0E14] border border-[#232330] p-5 flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-[#F2F3F7]">
          Storefront Copy, Status Labels & Social
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { key: 'statusPendingLabel', label: 'Status: Pending Label' },
            { key: 'statusVerifiedLabel', label: 'Status: Verified Label' },
            { key: 'statusShippedLabel', label: 'Status: Shipped Label' },
            { key: 'statusCancelledLabel', label: 'Status: Cancelled Label' },
            { key: 'instagramHandle', label: 'Instagram Handle' },
            { key: 'instagramUrl', label: 'Instagram URL' },
            { key: 'returnPolicyTitle', label: 'Return Policy Title' },
            { key: 'heroHeadline', label: 'Hero Headline' },
          ].map((item) => (
            <label key={item.key} className="flex flex-col gap-1">
              <span className="font-semibold text-[#9899A6]">{item.label}</span>
              <input
                type="text"
                maxLength={400}
                value={draft.siteContent[item.key] || ''}
                onChange={(e) => setContentKey(item.key, e.target.value)}
                className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
              />
            </label>
          ))}
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-[#9899A6]">Return Policy Body (max 400 chars)</span>
          <textarea
            rows={2}
            maxLength={400}
            value={draft.siteContent.returnPolicyBody || ''}
            onChange={(e) => setContentKey('returnPolicyBody', e.target.value)}
            className="px-3 py-2 bg-[#070709] border border-[#232330] text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
          />
        </label>
      </section>
    </form>
  );
}
