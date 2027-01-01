import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Lock,
  Package,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { OrderStatus } from '../../types/vesquex';
import {
  computeAdminProfitSummary,
  formatMnt,
  type AnalyticsDateRange,
} from '../../utils/commerce';
import { formatLocalizedDateTime, tx } from '../../utils/i18n';

type ProductSortKey = 'profit' | 'margin' | 'inventoryProfit' | 'units';

export function ProfitTab({ onOpenCatalog }: { onOpenCatalog?: () => void }) {
  const { lang, adminOrders, products, productCosts } = useStore();
  const [range, setRange] = useState<AnalyticsDateRange>('30d');
  const [sortBy, setSortBy] = useState<ProductSortKey>('profit');

  const ranges: { id: AnalyticsDateRange; label: string }[] = [
    { id: 'today', label: tx(lang, 'Өнөөдөр', 'Today') },
    { id: '7d', label: tx(lang, '7 хоног', '7D') },
    { id: '30d', label: tx(lang, '30 хоног', '30D') },
    { id: 'month', label: tx(lang, 'Энэ сар', 'This Month') },
    { id: 'all', label: tx(lang, 'Бүх үе', 'All Time') },
  ];

  const summary = useMemo(
    () => computeAdminProfitSummary(adminOrders, products, productCosts, range),
    [adminOrders, products, productCosts, range],
  );

  const sortedProductRows = useMemo(() => {
    const copy = [...summary.productRows];
    copy.sort((a, b) => {
      if (sortBy === 'margin') return b.marginPercent - a.marginPercent || b.unitProfit - a.unitProfit;
      if (sortBy === 'inventoryProfit') return b.inventoryProfit - a.inventoryProfit;
      if (sortBy === 'units') return b.unitsSold - a.unitsSold || b.profit - a.profit;
      return b.profit - a.profit || b.inventoryProfit - a.inventoryProfit;
    });
    return copy;
  }, [summary.productRows, sortBy]);

  const statusBadge = (status: OrderStatus) => {
    if (status === 'shipped') {
      return {
        label: tx(lang, 'Хүргэгдсэн', 'Shipped'),
        cls: 'border-[#1E3A5F] bg-[#0B1626] text-[#60A5FA]',
      };
    }
    if (status === 'verified') {
      return {
        label: tx(lang, 'Баталгаажсан', 'Verified'),
        cls: 'border-[#1F4A33] bg-[#0E1A14] text-[#34D399]',
      };
    }
    return {
      label: tx(lang, 'Хүлээгдэж буй', 'Pending'),
      cls: 'border-[#4A3B12] bg-[#1C1609] text-[#FBBF24]',
    };
  };

  const isPositiveNet = summary.netProfit >= 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Header Banner */}
      <div className="y2k-space-panel border border-[#34D399]/35 bg-gradient-to-r from-[#0A1812] via-[#0E0E14] to-[#0A0A0F] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 y2k-chamfer bg-[#0E1A14] border border-[#34D399]/40 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6 text-[#34D399]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#34D399]/15 border border-[#34D399]/40 font-mono text-[10px] text-[#34D399] uppercase tracking-wider">
                <Lock className="w-2.5 h-2.5" />
                {tx(lang, 'Зөвхөн админ', 'Admin Private')}
              </span>
              <span className="font-mono text-xs text-[#9D9FAA]">
                {tx(lang, 'Маржин', 'Margin')}:{' '}
                <strong className={isPositiveNet ? 'text-[#34D399]' : 'text-[#FF4D5E]'}>
                  {summary.marginPercent}%
                </strong>
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#FFFFFF] mt-1">
              {tx(lang, 'Ашиг ба Өртгийн тайлан', 'Profit & Cost Overview')}
            </h2>
            <p className="text-xs text-[#9D9FAA]">
              {tx(
                lang,
                `${summary.nonCancelledOrdersCount} захиалга · ${summary.totalUnitsSold} ш зарагдсан · Хүргэлтийн хураамж болон цуцлагдсан захиалгыг хассан.`,
                `${summary.nonCancelledOrdersCount} orders · ${summary.totalUnitsSold} units sold · Excludes shipping fees and cancelled orders.`,
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 y2k-space-panel p-1 border border-white/15 overflow-x-auto shrink-0">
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

      {/* Missing Cost Warning */}
      {summary.missingCostProductIds.length > 0 && (
        <div className="p-4 border border-[#FBBF24]/40 bg-[#1C1609] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-[#FDE68A]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FBBF24]" />
            <div>
              <p className="font-semibold">
                {tx(
                  lang,
                  `${summary.missingCostProductIds.length} бүтээгдэхүүнд өртөг үнэ оруулаагүй байна.`,
                  `${summary.missingCostProductIds.length} product(s) do not have a cost price set yet.`,
                )}
              </p>
              <p className="text-[#D6C38E] mt-0.5">
                {tx(
                  lang,
                  'Өртөггүй бүтээгдэхүүнийг 0₮ гэж тооцож байгаа тул ашиг өндөр харагдаж болзошгүй. Каталог хэсэгт засаж оруулна уу.',
                  'Products without a cost price are currently treated as 0 MNT, which may overstate profit. Set them in Catalog.',
                )}
              </p>
            </div>
          </div>
          {onOpenCatalog && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="px-3 py-1.5 border border-[#FBBF24]/60 bg-[#FBBF24]/10 text-[#FDE68A] hover:bg-[#FBBF24]/20 font-medium whitespace-nowrap cursor-pointer"
            >
              {tx(lang, 'Каталог руу очих', 'Go to Catalog')}
            </button>
          )}
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[#9D9FAA] mb-1">
            <span className="text-xs">{tx(lang, 'Цэвэр ашиг', 'Net Profit')}</span>
            {isPositiveNet ? (
              <TrendingUp className="w-4 h-4 text-[#34D399]" />
            ) : (
              <TrendingDown className="w-4 h-4 text-[#FF4D5E]" />
            )}
          </div>
          <span
            className={`font-mono text-2xl font-semibold tabular-nums ${
              isPositiveNet ? 'text-[#34D399]' : 'text-[#FF4D5E]'
            }`}
          >
            {isPositiveNet ? '+' : ''}
            {formatMnt(summary.netProfit)}
          </span>
          <span className="text-[11px] font-mono text-[#7D7F8E] tabular-nums">
            {tx(lang, 'Ашгийн хувь', 'Profit Margin')}: {summary.marginPercent}%
          </span>
        </div>

        <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[#9D9FAA] mb-1">
            <span className="text-xs">{tx(lang, 'Баталгаажсан ашиг', 'Verified Profit')}</span>
            <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
          </div>
          <span className="font-mono text-2xl font-semibold text-[#FFFFFF] tabular-nums">
            {formatMnt(summary.verifiedProfit)}
          </span>
          <span className="text-[11px] font-mono text-[#FBBF24] tabular-nums">
            {tx(lang, 'Хүлээгдэж буй', 'Pending')}: {formatMnt(summary.pendingProfit)}
          </span>
        </div>

        <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[#9D9FAA] mb-1">
            <span className="text-xs">{tx(lang, 'Нийт өртөг (COGS)', 'Total Cost (COGS)')}</span>
            <Wallet className="w-4 h-4 text-[#FF6B78]" />
          </div>
          <span className="font-mono text-2xl font-semibold text-[#FFFFFF] tabular-nums">
            {formatMnt(summary.totalCost)}
          </span>
          <span className="text-[11px] font-mono text-[#7D7F8E] tabular-nums">
            {tx(lang, 'Хөнгөлөлт', 'Discounts')}: {formatMnt(summary.totalDiscounts)}
          </span>
        </div>

        <div className="y2k-space-panel border border-white/15 p-5 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[#9D9FAA] mb-1">
            <span className="text-xs">{tx(lang, 'Үлдэгдлийн төсөөлөл ашиг', 'Projected Stock Profit')}</span>
            <Package className="w-4 h-4 text-[#60A5FA]" />
          </div>
          <span className="font-mono text-2xl font-semibold text-[#60A5FA] tabular-nums">
            {formatMnt(summary.projectedInventoryProfit)}
          </span>
          <span className="text-[11px] font-mono text-[#7D7F8E] tabular-nums">
            {formatMnt(summary.inventoryValue)} − {formatMnt(summary.inventoryCost)}
          </span>
        </div>
      </div>

      {/* P&L Equation Summary Bar */}
      <div className="y2k-space-panel border border-white/15 p-4 bg-[#08080C] grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-white/[0.03] border border-white/10">
          <p className="text-[#9D9FAA]">{tx(lang, 'Барааны нийт борлуулалт', 'Merchandise Subtotal')}</p>
          <p className="font-mono text-base font-semibold text-[#FFFFFF] mt-1 tabular-nums">
            {formatMnt(summary.merchandiseRevenue)}
          </p>
        </div>
        <div className="p-3 bg-white/[0.03] border border-white/10">
          <p className="text-[#9D9FAA]">− {tx(lang, 'Багцын хөнгөлөлт', 'Bundle Discounts')}</p>
          <p className="font-mono text-base font-semibold text-[#FBBF24] mt-1 tabular-nums">
            {formatMnt(summary.totalDiscounts)}
          </p>
        </div>
        <div className="p-3 bg-white/[0.03] border border-white/10">
          <p className="text-[#9D9FAA]">− {tx(lang, 'Зарагдсан барааны өртөг', 'Cost of Goods Sold')}</p>
          <p className="font-mono text-base font-semibold text-[#FF6B78] mt-1 tabular-nums">
            {formatMnt(summary.totalCost)}
          </p>
        </div>
        <div className="p-3 bg-[#0E1A14] border border-[#1F4A33]">
          <p className="text-[#34D399]">= {tx(lang, 'Цэвэр ашиг', 'Net Profit')}</p>
          <p
            className={`font-mono text-base font-semibold mt-1 tabular-nums ${
              isPositiveNet ? 'text-[#34D399]' : 'text-[#FF4D5E]'
            }`}
          >
            {isPositiveNet ? '+' : ''}
            {formatMnt(summary.netProfit)}
          </p>
        </div>
      </div>

      {/* Per-Product Profit Breakdown */}
      <div className="y2k-space-panel border border-white/15 overflow-hidden">
        <div className="p-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#FFFFFF]">
              {tx(lang, 'Бүтээгдэхүүн тус бүрийн ашиг', 'Profit by Product')}
            </h3>
            <p className="text-[11px] text-[#7D7F8E]">
              {tx(
                lang,
                'Нэгжийн зарах үнэ, өртөг, цэвэр ашиг болон үлдэгдлээс олох боломжит ашиг.',
                'Unit selling price, cost, profit, realized margin, and potential stock profit.',
              )}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#7D7F8E]" />
            {(
              [
                { id: 'profit', label: tx(lang, 'Ашиг', 'Profit') },
                { id: 'margin', label: tx(lang, 'Маржин %', 'Margin %') },
                { id: 'units', label: tx(lang, 'Тоо ширхэг', 'Sold') },
                { id: 'inventoryProfit', label: tx(lang, 'Үлдэгдэл ашиг', 'Stock Profit') },
              ] as { id: ProductSortKey; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`px-2 py-1 border cursor-pointer transition-colors ${
                  sortBy === opt.id
                    ? 'border-[#34D399]/60 bg-[#0E1A14] text-[#34D399] font-semibold'
                    : 'border-white/15 text-[#9D9FAA] hover:text-[#FFFFFF]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#232330] bg-[#09090D] text-[#6B6C7A]">
                <th className="py-2.5 px-3">{tx(lang, 'Бүтээгдэхүүн', 'Product')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Өртөг / ш', 'Cost / u')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Зарах / ш', 'Sell / u')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Ашиг / ш', 'Profit / u')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Маржин', 'Margin')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Зарагдсан', 'Sold')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Нийт ашиг', 'Total Profit')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Үлдэгдэл ашиг', 'Stock Profit')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181822]">
              {sortedProductRows.map((row) => (
                <tr key={row.productId} className="hover:bg-[#13131B] transition-colors">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#F2F3F7]">{row.name}</div>
                    {(!row.hasCost || !row.active) && (
                      <div className="font-mono text-[10px] text-[#6B6C7A] flex items-center gap-2 mt-0.5">
                        {!row.hasCost && (
                          <span className="text-[#FBBF24]">
                            {tx(lang, 'Өртөг оруулаагүй', 'No cost set')}
                          </span>
                        )}
                        {!row.active && (
                          <span className="text-[#7D7F8E]">
                            {!row.hasCost ? '· ' : ''}
                            {tx(lang, 'Идэвхгүй', 'Inactive')}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#9D9FAA]">
                    {row.hasCost ? formatMnt(row.costPrice) : '—'}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#F2F3F7]">
                    {formatMnt(row.sellingPrice)}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-mono text-right tabular-nums ${
                      row.unitProfit >= 0 ? 'text-[#34D399]' : 'text-[#FF4D5E]'
                    }`}
                  >
                    {row.unitProfit >= 0 ? '+' : ''}
                    {formatMnt(row.unitProfit)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#F2F3F7]">
                    {row.marginPercent}%
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#9D9FAA]">
                    {row.unitsSold} {tx(lang, 'ш', 'u')}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-mono text-right font-semibold tabular-nums ${
                      row.profit >= 0 ? 'text-[#34D399]' : 'text-[#FF4D5E]'
                    }`}
                  >
                    {row.profit >= 0 ? '+' : ''}
                    {formatMnt(row.profit)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#60A5FA]">
                    {row.active ? (
                      row.unlimitedStock ? (
                        <span
                          className="text-[#7D7F8E]"
                          title={tx(lang, 'Үлдэгдэл тоогүй (хязгааргүй)', 'No stock number (unlimited)')}
                        >
                          ∞
                        </span>
                      ) : (
                        <>
                          {formatMnt(row.inventoryProfit)}{' '}
                          <span className="text-[10px] text-[#6B6C7A]">({row.currentStock})</span>
                        </>
                      )
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
              {sortedProductRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#6B6C7A]">
                    {tx(lang, 'Бүтээгдэхүүн байхгүй байна.', 'No products found.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order-by-Order Profit Table */}
      <div className="y2k-space-panel border border-white/15 overflow-hidden">
        <div className="p-4 border-b border-white/10">
          <h3 className="text-sm font-semibold text-[#FFFFFF]">
            {tx(lang, 'Захиалга тус бүрийн ашиг', 'Profit by Order')} ({summary.orderRows.length})
          </h3>
          <p className="text-[11px] text-[#7D7F8E]">
            {tx(
              lang,
              'Цуцлагдаагүй захиалгуудын барааны дүнгээс хөнгөлөлт ба өртгийг хассан цэвэр ашиг.',
              'Net profit per non-cancelled order after bundle discounts and cost of goods.',
            )}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#232330] bg-[#09090D] text-[#6B6C7A]">
                <th className="py-2.5 px-3">{tx(lang, 'Захиалга', 'Order')}</th>
                <th className="py-2.5 px-3">{tx(lang, 'Төлөв', 'Status')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Дүн', 'Subtotal')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Хөнгөлөлт', 'Discount')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Өртөг', 'Cost')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Ашиг', 'Profit')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Маржин', 'Margin')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181822]">
              {summary.orderRows.slice(0, 30).map((ord) => {
                const badge = statusBadge(ord.status);
                return (
                  <tr key={ord.orderId} className="hover:bg-[#13131B] transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-mono text-[#F2F3F7] font-semibold">
                        {ord.orderNumber}
                        {ord.hasMissingCost && (
                          <span
                            className="ml-1.5 text-[#FBBF24]"
                            title={tx(lang, 'Өртөг дутуу бараатай', 'Contains item missing cost')}
                          >
                            *
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#6B6C7A]">
                        {formatLocalizedDateTime(ord.createdAtMs, lang)} · {ord.itemsCount}{' '}
                        {tx(lang, 'ш', 'u')}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 text-[10px] font-mono border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#F2F3F7]">
                      {formatMnt(ord.subtotal)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#FBBF24]">
                      {ord.discount > 0 ? `−${formatMnt(ord.discount)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#FF6B78]">
                      {formatMnt(ord.cost)}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-mono text-right font-semibold tabular-nums ${
                        ord.profit >= 0 ? 'text-[#34D399]' : 'text-[#FF4D5E]'
                      }`}
                    >
                      {ord.profit >= 0 ? '+' : ''}
                      {formatMnt(ord.profit)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right tabular-nums text-[#9D9FAA]">
                      {ord.marginPercent}%
                    </td>
                  </tr>
                );
              })}
              {summary.orderRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#6B6C7A]">
                    {tx(lang, 'Энэ хугацаанд захиалга алга.', 'No orders in this range.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
