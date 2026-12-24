import React, { useMemo, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import type { AppLanguage } from '../../types/vesquex';
import {
  computeAdminAnalytics,
  formatMnt,
  type AnalyticsDateRange,
} from '../../utils/commerce';
import { localizeSeedText, tx } from '../../utils/i18n';
import { Activity, AlertTriangle, ArrowUpRight, CheckCircle2, DollarSign, Package, TrendingUp, Zap } from 'lucide-react';
import { renderCategoryLabel } from '../CategoryLabel';

function DeltaLabel({ delta, lang }: { delta: number | null; lang: AppLanguage }) {
  if (delta === null) {
    return (
      <span className="text-[11px] font-mono text-[#6B6C7A]">
        {tx(lang, 'Нийт хугацааны нийлбэр', 'All-time total')}
      </span>
    );
  }
  const positive = delta >= 0;
  return (
    <span
      className={`text-[11px] font-mono tabular-nums inline-flex items-center gap-1 ${
        positive ? 'text-[#34D399]' : 'text-[#FF4D5E]'
      }`}
    >
      <ArrowUpRight className={`w-3 h-3 ${positive ? '' : 'rotate-90'}`} />
      <span>{positive ? '+' : ''}{delta}%</span>
      <span className="text-[#6B6C7A]">{tx(lang, 'өмнөх үеэс', 'vs prior')}</span>
    </span>
  );
}

export function AnalyticsTab() {
  const { lang, adminOrders, products, storeConfig } = useStore();
  const [range, setRange] = useState<AnalyticsDateRange>('30d');

  const ranges: { id: AnalyticsDateRange; label: string }[] = [
    { id: 'today', label: tx(lang, 'Өнөөдөр', 'Today') },
    { id: '7d', label: tx(lang, '7 хоног', '7D') },
    { id: '30d', label: tx(lang, '30 хоног', '30D') },
    { id: 'month', label: tx(lang, 'Энэ сар', 'This Month') },
    { id: 'all', label: tx(lang, 'Бүх үе', 'All Time') },
  ];

  const analytics = useMemo(
    () => computeAdminAnalytics(adminOrders, products, range),
    [adminOrders, products, range],
  );

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of storeConfig.categories) {
      map.set(c.id, c.label);
    }
    return map;
  }, [storeConfig.categories]);

  const maxBucketRev = Math.max(1, ...analytics.revenueBuckets.map((b) => b.revenue));
  const unitSuffix = tx(lang, 'ш', 'units');

  // Brand Momentum Health Calculations
  const totalUnitsSold = analytics.topProducts.reduce((acc, p) => acc + p.units, 0);
  const totalOrdersCount = adminOrders.filter((o) => o.status !== 'cancelled').length;
  const healthScore = Math.min(100, Math.max(40, Math.round(Number(analytics.verificationRate) * 0.7 + (analytics.lowStockAlerts.length === 0 ? 30 : 15))));

  return (
    <div className="flex flex-col gap-6">
      {/* Brand Momentum Pulse Banner */}
      <div className="y2k-space-panel border border-[#FF4D5A]/40 bg-gradient-to-r from-[#18080C] via-[#0E0E14] to-[#0A0A0F] p-5 relative overflow-hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="absolute top-0 right-0 w-96 h-full bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#FF4D5A]/15 via-transparent to-transparent pointer-events-none" />
        <div className="flex items-center gap-4 relative z-10">
          <div className="w-12 h-12 y2k-chamfer y2k-chrome-btn flex items-center justify-center shrink-0">
            <Activity className="w-6 h-6 text-[#FF4D5A]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#FF4D5A]/20 border border-[#FF4D5A]/50 font-mono text-[10px] text-[#FF8590] uppercase tracking-wider">
                <Zap className="w-3 h-3" />
                {tx(lang, 'Брэндийн импульс', 'Brand Momentum')}
              </span>
              <span className="font-mono text-xs text-[#34D399] font-semibold">
                {healthScore}/100 {tx(lang, 'Төвөггүй өсөлт', 'Growth Index')}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#FFFFFF] mt-1">
              {tx(lang, 'Vesquex Студийн гүйцэтгэл', 'Vesquex Studio Performance')}
            </h2>
            <p className="text-xs text-[#9D9FAA]">
              {tx(
                lang,
                `Нийт ${totalOrdersCount} захиалга · ${totalUnitsSold} хувцас зарагдсан · Баталгаажилт ${analytics.verificationRate}%`,
                `${totalOrdersCount} total orders · ${totalUnitsSold} units sold · ${analytics.verificationRate}% verification rate`,
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 relative z-10 shrink-0">
          <div className="flex items-center gap-1 y2k-space-panel p-1 border border-white/15 overflow-x-auto">
            {ranges.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  range === r.id
                    ? 'y2k-chrome-btn font-bold'
                    : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-1 relative overflow-hidden">
          <div className="flex items-center justify-between text-[#9D9FAA] mb-1">
            <span className="text-xs">{tx(lang, 'Нийт орлого', 'Gross Revenue')}</span>
            <DollarSign className="w-4 h-4 text-[#FF4D5A]" />
          </div>
          <span className="font-mono text-2xl font-semibold text-[#FFFFFF] tabular-nums">
            {formatMnt(analytics.grossRevenue.current)}
          </span>
          <DeltaLabel delta={analytics.grossRevenue.percentDelta} lang={lang} />
        </div>

        <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-1 relative overflow-hidden">
          <div className="flex items-center justify-between text-[#9D9FAA] mb-1">
            <span className="text-xs">{tx(lang, 'Баталгаажсан орлого', 'Verified Revenue')}</span>
            <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
          </div>
          <span className="font-mono text-2xl font-semibold text-[#FFFFFF] tabular-nums">
            {formatMnt(analytics.verifiedRevenue.current)}
          </span>
          <DeltaLabel delta={analytics.verifiedRevenue.percentDelta} lang={lang} />
        </div>

        <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-1 relative overflow-hidden">
          <div className="flex items-center justify-between text-[#9D9FAA] mb-1">
            <span className="text-xs">{tx(lang, 'Хүлээгдэж буй орлого', 'Pending Verification')}</span>
            <Activity className="w-4 h-4 text-[#FBBF24]" />
          </div>
          <span className="font-mono text-2xl font-semibold text-[#FBBF24] tabular-nums">
            {formatMnt(analytics.pendingRevenue)}
          </span>
          <span className="text-[11px] font-mono text-[#7D7F8E] tabular-nums">
            {analytics.countsByStatus.pending_verification}{' '}
            {tx(lang, 'захиалга шалгагдаж байна', 'orders awaiting check')}
          </span>
        </div>

        <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-1 relative overflow-hidden">
          <div className="flex items-center justify-between text-[#9D9FAA] mb-1">
            <span className="text-xs">{tx(lang, 'Дундаж сагсны дүн', 'Average Order Value')}</span>
            <TrendingUp className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <span className="font-mono text-2xl font-semibold text-[#FFFFFF] tabular-nums">
            {formatMnt(analytics.averageOrderValue.current)}
          </span>
          <DeltaLabel delta={analytics.averageOrderValue.percentDelta} lang={lang} />
        </div>
      </div>

      {/* Visual Brand Insights & Summary Card */}
      <div className="y2k-space-panel border border-white/15 p-5 grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#08080C]">
        <div className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/10">
          <div className="p-2.5 bg-[#34D399]/10 text-[#34D399]">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-mono text-[#9D9FAA]">{tx(lang, 'Борлуулалтын хөрвөлт', 'Conversion Health')}</p>
            <p className="text-sm font-semibold text-[#FFFFFF] mt-0.5">
              {analytics.verificationRate}% {tx(lang, 'Баталгаажсан', 'Verified')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/10">
          <div className="p-2.5 bg-[#60A5FA]/10 text-[#60A5FA]">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-mono text-[#9D9FAA]">{tx(lang, 'Хүргэлтийн хурд', 'Fulfillment Rate')}</p>
            <p className="text-sm font-semibold text-[#FFFFFF] mt-0.5">
              {analytics.fulfillmentRate}% {tx(lang, 'Хүргэгдсэн', 'Fulfilled')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/10">
          <div className="p-2.5 bg-[#FF4D5A]/10 text-[#FF4D5A]">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-mono text-[#9D9FAA]">{tx(lang, 'Үлдэгдлийн анхааруулга', 'Stock Alerts')}</p>
            <p className="text-sm font-semibold text-[#FFFFFF] mt-0.5">
              {analytics.lowStockAlerts.length} {tx(lang, 'бараа дуусаж байна', 'low stock items')}
            </p>
          </div>
        </div>
      </div>

      {/* Status Counts & Revenue Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
          <h3 className="text-sm font-semibold text-[#FFFFFF]">
            {tx(lang, 'Захиалгын урсгал & Төлөв', 'Order Funnel & Status')}
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-[#06060A] border border-white/10">
              <p className="text-[#9D9FAA]">{tx(lang, 'Хүлээгдэж буй', 'Pending')}</p>
              <p className="font-mono text-lg font-semibold text-[#FBBF24] tabular-nums">
                {analytics.countsByStatus.pending_verification}
              </p>
            </div>
            <div className="p-3 bg-[#06060A] border border-white/10">
              <p className="text-[#9D9FAA]">{tx(lang, 'Баталгаажсан', 'Verified')}</p>
              <p className="font-mono text-lg font-semibold text-[#34D399] tabular-nums">
                {analytics.countsByStatus.verified}
              </p>
            </div>
            <div className="p-3 bg-[#06060A] border border-white/10">
              <p className="text-[#9D9FAA]">{tx(lang, 'Илгээгдсэн', 'Shipped')}</p>
              <p className="font-mono text-lg font-semibold text-[#FFFFFF] tabular-nums">
                {analytics.countsByStatus.shipped}
              </p>
            </div>
            <div className="p-3 bg-[#06060A] border border-white/10">
              <p className="text-[#9D9FAA]">{tx(lang, 'Цуцлагдсан', 'Cancelled')}</p>
              <p className="font-mono text-lg font-semibold text-[#FF6B78] tabular-nums">
                {analytics.countsByStatus.cancelled}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#1E1E29] flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#9899A6]">{tx(lang, 'Баталгаажилт', 'Verification Rate')}</span>
                <span className="font-mono text-[#34D399] font-semibold">{analytics.verificationRate}%</span>
              </div>
              <div className="h-1.5 w-full bg-white/10">
                <div className="h-full bg-[#34D399]" style={{ width: `${Math.min(100, Number(analytics.verificationRate))}%` }} />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#9899A6]">{tx(lang, 'Хүргэлтийн хувь', 'Fulfillment Rate')}</span>
                <span className="font-mono text-[#60A5FA] font-semibold">{analytics.fulfillmentRate}%</span>
              </div>
              <div className="h-1.5 w-full bg-white/10">
                <div className="h-full bg-[#60A5FA]" style={{ width: `${Math.min(100, Number(analytics.fulfillmentRate))}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Revenue Trend Bar Chart */}
        <div className="lg:col-span-7 y2k-space-panel border border-white/15 p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#FFFFFF]">
              {tx(lang, 'Орлогын хандлага (Визуаль)', 'Revenue Trend (Visual)')}
            </h3>
            <span className="text-[11px] font-mono text-[#7D7F8E]">
              {tx(lang, 'MNT (₮) хугацааны хуваарилалт', 'MNT (₮) timeline distribution')}
            </span>
          </div>
          <div className="h-48 flex items-end gap-2 pt-4 px-2 bg-[#040407] border border-white/10">
            {analytics.revenueBuckets.map((b) => {
              const heightPct = Math.max(6, Math.round((b.revenue / maxBucketRev) * 100));
              return (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                  <div className="w-full flex flex-col items-center justify-end flex-1">
                    <div
                      title={`${b.label}: ${formatMnt(b.revenue)} (${b.orders} ${tx(lang, 'захиалга', 'orders')})`}
                      className={`w-full max-w-[48px] transition-all duration-300 ${
                        b.revenue > 0
                          ? 'bg-gradient-to-t from-[#B91C1C] via-[#FF4D5A] to-[#FFFFFF] group-hover:brightness-125 shadow-[0_0_15px_rgba(255,77,90,0.4)]'
                          : 'bg-white/5'
                      }`}
                      style={{ height: `${b.revenue > 0 ? heightPct : 4}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[#9D9FAA] truncate max-w-full pb-1">
                    {b.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top Products & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 y2k-space-panel border border-white/15 p-5">
          <h3 className="text-sm font-semibold text-[#FFFFFF] mb-3">
            {tx(lang, 'Шилдэг бүтээгдэхүүн', 'Top Products')}
          </h3>
          {analytics.topProducts.length === 0 ? (
            <p className="text-xs text-[#9D9FAA] py-6">
              {tx(lang, 'Энэ хугацаанд бүртгэгдсэн захиалга алга.', 'No orders recorded in this range.')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/15 text-[#7D7F8E]">
                    <th className="py-2 pr-3">{tx(lang, 'Бүтээгдэхүүн', 'Product')}</th>
                    <th className="py-2 pr-3">{tx(lang, 'Код (SKU)', 'SKU')}</th>
                    <th className="py-2 pr-3 text-right">{tx(lang, 'Тоо ш', 'Units')}</th>
                    <th className="py-2 text-right">{tx(lang, 'Орлого', 'Revenue')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {analytics.topProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className="py-2.5 pr-3 font-medium text-[#FFFFFF]">
                        {localizeSeedText(p.name, lang)}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#9D9FAA]">{p.sku}</td>
                      <td className="py-2.5 pr-3 font-mono text-right text-[#FFFFFF] tabular-nums">
                        {p.units}
                      </td>
                      <td className="py-2.5 font-mono text-right font-semibold text-[#FFFFFF] tabular-nums">
                        {formatMnt(p.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 y2k-space-panel border border-white/15 p-5">
          <h3 className="text-sm font-semibold text-[#FFFFFF] mb-3">
            {tx(lang, 'Ангиллын задаргаа', 'Category Breakdown')}
          </h3>
          {analytics.categoryBreakdown.length === 0 ? (
            <p className="text-xs text-[#9D9FAA] py-6">
              {tx(lang, 'Энэ хугацаанд ангиллын борлуулалт алга.', 'No category sales in this range.')}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {analytics.categoryBreakdown.map((c) => (
                <div key={c.category} className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#FFFFFF]">
                      {renderCategoryLabel(categoryLabelMap.get(c.category) ?? c.category)} ({c.units} {unitSuffix})
                    </span>
                    <span className="font-mono text-[#9D9FAA] tabular-nums">
                      {formatMnt(c.revenue)} · {c.sharePercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-[#FF4D5A] to-[#FFFFFF]"
                      style={{ width: `${Math.min(100, c.sharePercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Size Demand vs Stock & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 y2k-space-panel border border-white/15 p-5">
          <h3 className="text-sm font-semibold text-[#FFFFFF] mb-3">
            {tx(lang, 'Хэмжээний эрэлт & Үлдэгдэл', 'Size Demand vs Stock')}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-white/15 text-[#7D7F8E] font-sans">
                  <th className="py-2 pr-3">{tx(lang, 'Хэмжээ', 'Size')}</th>
                  <th className="py-2 pr-3 text-right">{tx(lang, 'Захиалагдсан', 'Ordered')}</th>
                  <th className="py-2 text-right">{tx(lang, 'Одоогийн үлдэгдэл', 'Current Stock')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-[#F5F6FA]">
                {analytics.sizeDemand.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2 pr-3 font-semibold">{row.size}</td>
                    <td className="py-2 pr-3 text-right text-[#9D9FAA]">{row.orderedUnits}</td>
                    <td className="py-2 text-right font-semibold text-[#FFFFFF]">{row.currentStock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 y2k-space-panel border border-white/15 p-5">
          <h3 className="text-sm font-semibold text-[#F2F3F7] mb-3">
            {tx(lang, 'Бага үлдэгдлийн анхааруулга (≤ 3 ш)', 'Low-Stock Alerts (≤ 3 units)')} ·{' '}
            {analytics.lowStockAlerts.length}
          </h3>
          {analytics.lowStockAlerts.length === 0 ? (
            <p className="text-xs text-[#9899A6] py-4">
              {tx(
                lang,
                'Бүх идэвхтэй хэмжээний үлдэгдэл хангалттай байна.',
                'All active product sizes are well stocked.',
              )}
            </p>
          ) : (
            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#232330] text-[#6B6C7A]">
                    <th className="py-2 pr-2">{tx(lang, 'Бүтээгдэхүүн', 'Product')}</th>
                    <th className="py-2 pr-2">{tx(lang, 'Хэмжээ', 'Size')}</th>
                    <th className="py-2 text-right">{tx(lang, 'Үлдэгдэл', 'Stock')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#181822]">
                  {analytics.lowStockAlerts.map((a) => (
                    <tr key={`${a.productId}-${a.size}`}>
                      <td className="py-2 pr-2 font-medium text-[#F2F3F7]">
                        {localizeSeedText(a.productName, lang)}
                      </td>
                      <td className="py-2 pr-2 font-mono text-[#9899A6]">{a.size}</td>
                      <td
                        className={`py-2 text-right font-mono font-semibold tabular-nums ${
                          a.stock === 0 ? 'text-[#FF4D5E]' : 'text-[#FBBF24]'
                        }`}
                      >
                        {a.stock}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
