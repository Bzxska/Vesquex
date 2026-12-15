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
    <form onSubmit={handleSaveAll} className="flex flex-col gap-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#121211]">
            Store Config, Drop & Content
          </h2>
          <p className="text-xs text-[#5E5C56]">
            Updates `/storeConfig/main` while preserving legacy optional fields.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#121211] text-[#F7F6F3] text-xs font-semibold hover:bg-[#2A2A27] cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 bg-[#EFECE6] border border-[#DCDAD3] font-medium text-[#121211]">
          {feedback}
        </div>
      )}

      {/* 1. Bank & Shipping */}
      <section className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[#121211]">Bank Account & Shipping Fees</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Bank Name</span>
            <input
              type="text"
              required
              value={draft.bankName}
              onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Account Holder</span>
            <input
              type="text"
              required
              value={draft.accountHolder}
              onChange={(e) => setDraft({ ...draft, accountHolder: e.target.value })}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Account Number</span>
            <input
              type="text"
              required
              value={draft.accountNumber}
              onChange={(e) => setDraft({ ...draft, accountNumber: e.target.value })}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-semibold">Transfer Instructions (max 400 chars)</span>
          <textarea
            rows={2}
            maxLength={400}
            value={draft.transferInstructions}
            onChange={(e) => setDraft({ ...draft, transferInstructions: e.target.value })}
            className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Free Shipping Threshold (MNT)</span>
            <input
              type="number"
              min={0}
              max={50000000}
              value={draft.freeShippingThreshold}
              onChange={(e) =>
                setDraft({ ...draft, freeShippingThreshold: Number(e.target.value) })
              }
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Flat Shipping Fee (MNT)</span>
            <input
              type="number"
              min={0}
              max={1000000}
              value={draft.flatShippingFee}
              onChange={(e) => setDraft({ ...draft, flatShippingFee: Number(e.target.value) })}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono"
            />
          </label>
        </div>
      </section>

      {/* 2. Limited Drop Countdown */}
      <section className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#121211]">Limited Drop Countdown</h3>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={draft.siteContent.dropBannerEnabled === 'true'}
              onChange={(e) =>
                setContentKey('dropBannerEnabled', e.target.checked ? 'true' : 'false')
              }
              className="accent-[#121211]"
            />
            <span>Banner Enabled</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#5E5C56]">Quick Target Presets:</span>
          {[
            { label: '+24h', hours: 24 },
            { label: '+72h', hours: 72 },
            { label: '+7d', hours: 168 },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyDropPresetHours(p.hours)}
              className="px-2.5 py-1 border border-[#DCDAD3] bg-[#F7F6F3] font-mono hover:border-[#121211] cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Target Date & Time</span>
            <input
              type="datetime-local"
              value={isoToDatetimeLocal(draft.siteContent.dropBannerTargetIso)}
              onChange={(e) => {
                const ms = Date.parse(e.target.value);
                if (Number.isFinite(ms)) {
                  setContentKey('dropBannerTargetIso', new Date(ms).toISOString());
                }
              }}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Badge Label</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerBadge || ''}
              onChange={(e) => setContentKey('dropBannerBadge', e.target.value)}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">CTA Label</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerCtaLabel || ''}
              onChange={(e) => setContentKey('dropBannerCtaLabel', e.target.value)}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
            />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="font-semibold">Banner Title</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerTitle || ''}
              onChange={(e) => setContentKey('dropBannerTitle', e.target.value)}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Expired Message</span>
            <input
              type="text"
              value={draft.siteContent.dropBannerExpiredText || ''}
              onChange={(e) => setContentKey('dropBannerExpiredText', e.target.value)}
              className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
            />
          </label>
        </div>
      </section>

      {/* 3. Promo Codes CRUD */}
      <section className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-[#121211]">
          Promo Codes ({draft.promoCodes.length}/20)
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder="CODE (e.g. ZYV15)"
            className="px-2.5 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono"
          />
          <select
            value={promoType}
            onChange={(e) => setPromoType(e.target.value as 'percent' | 'fixed')}
            className="px-2.5 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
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
            className="px-2.5 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono"
          />
          <input
            type="number"
            min={0}
            value={promoMin}
            onChange={(e) => setPromoMin(Number(e.target.value))}
            placeholder="Min subtotal"
            className="px-2.5 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono"
          />
          <button
            type="button"
            onClick={handleAddPromo}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#121211] text-[#F7F6F3] font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        <div className="divide-y divide-[#EAE8E1] border border-[#EAE8E1]">
          {draft.promoCodes.map((p) => (
            <div key={p.code} className="px-3 py-2 flex items-center justify-between gap-2">
              <div className="font-mono">
                <strong className="text-[#121211]">{p.code}</strong> ·{' '}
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
                      ? 'border-[#15803D] text-[#15803D]'
                      : 'border-[#DCDAD3] text-[#727069]'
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
                  className="p-1 text-[#B8292F] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Global Size Charts Editor */}
      <section className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#121211]">Global Size Charts</h3>
          <div className="flex gap-1 bg-[#F7F6F3] p-1 border border-[#DCDAD3]">
            {(['tops', 'tees', 'bottoms', 'accessories'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setChartTab(t)}
                className={`px-2.5 py-1 capitalize cursor-pointer ${
                  chartTab === t ? 'bg-[#121211] text-[#F7F6F3]' : 'text-[#5E5C56]'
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
              <span className="font-semibold">Accessory Size Label</span>
              <input
                type="text"
                value={draft.sizeCharts.accessorySizeLabel}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    sizeCharts: { ...draft.sizeCharts, accessorySizeLabel: e.target.value },
                  })
                }
                className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Accessory Range</span>
              <input
                type="text"
                value={draft.sizeCharts.accessoryRange}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    sizeCharts: { ...draft.sizeCharts, accessoryRange: e.target.value },
                  })
                }
                className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-semibold">Accessory Note</span>
              <input
                type="text"
                value={draft.sizeCharts.accessoryNote}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    sizeCharts: { ...draft.sizeCharts, accessoryNote: e.target.value },
                  })
                }
                className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
              />
            </label>
          </div>
        ) : chartTab === 'bottoms' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono">
              <thead>
                <tr className="border-b border-[#DCDAD3] text-[#5E5C56]">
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
                  <tr key={idx} className="border-b border-[#EAE8E1]">
                    {(['size', 'heightRange', 'weightRange', 'waistCm', 'lengthCm', 'thighCm'] as const).map(
                      (field) => (
                        <td key={field} className="py-1.5 pr-2">
                          <input
                            type="text"
                            value={row[field]}
                            onChange={(e) => updateBottomRow(idx, field, e.target.value)}
                            className="w-20 px-1.5 py-1 bg-[#F7F6F3] border border-[#DCDAD3]"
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
                <tr className="border-b border-[#DCDAD3] text-[#5E5C56]">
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
                  <tr key={idx} className="border-b border-[#EAE8E1]">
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
                          className="w-20 px-1.5 py-1 bg-[#F7F6F3] border border-[#DCDAD3]"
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
      <section className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-[#121211]">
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
              <span className="font-semibold">{item.label}</span>
              <input
                type="text"
                maxLength={400}
                value={draft.siteContent[item.key] || ''}
                onChange={(e) => setContentKey(item.key, e.target.value)}
                className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
              />
            </label>
          ))}
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Return Policy Body (max 400 chars)</span>
          <textarea
            rows={2}
            maxLength={400}
            value={draft.siteContent.returnPolicyBody || ''}
            onChange={(e) => setContentKey('returnPolicyBody', e.target.value)}
            className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3]"
          />
        </label>
      </section>
    </form>
  );
}
