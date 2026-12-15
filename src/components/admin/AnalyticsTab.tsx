import React, { useMemo, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import {
  computeAdminAnalytics,
  formatMnt,
  type AnalyticsDateRange,
} from '../../utils/commerce';

const RANGES: { id: AnalyticsDateRange; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Time' },
];

function DeltaLabel({ delta }: { delta: number | null }) {
  if (delta === null) {
    return <span className="text-[11px] font-mono text-[#727069]">All-time cumulative</span>;
  }
  const positive = delta >= 0;
  return (
    <span
      className={`text-[11px] font-mono tabular-nums ${
        positive ? 'text-[#15803D]' : 'text-[#B8292F]'
      }`}
    >
      {positive ? '+' : ''}
      {delta}% vs prev period
    </span>
  );
}

export function AnalyticsTab() {
  const { adminOrders, products } = useStore();
  const [range, setRange] = useState<AnalyticsDateRange>('30d');

  const analytics = useMemo(
    () => computeAdminAnalytics(adminOrders, products, range),
    [adminOrders, products, range],
  );

  const maxBucketRev = Math.max(1, ...analytics.revenueBuckets.map((b) => b.revenue));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#121211]">
            Sales & Inventory Analytics
          </h2>
          <p className="text-xs text-[#5E5C56]">
            Revenue metrics exclude cancelled orders. Low-stock threshold set to ≤ 3 units.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#FFFFFF] p-1 border border-[#DCDAD3] overflow-x-auto">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                range === r.id
                  ? 'bg-[#121211] text-[#F7F6F3]'
                  : 'text-[#5E5C56] hover:text-[#121211]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-1">
          <span className="text-xs text-[#5E5C56]">Gross Revenue</span>
          <span className="font-mono text-2xl font-semibold text-[#121211] tabular-nums">
            {formatMnt(analytics.grossRevenue.current)}
          </span>
          <DeltaLabel delta={analytics.grossRevenue.percentDelta} />
        </div>

        <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-1">
          <span className="text-xs text-[#5E5C56]">Verified Revenue (Verified + Shipped)</span>
          <span className="font-mono text-2xl font-semibold text-[#121211] tabular-nums">
            {formatMnt(analytics.verifiedRevenue.current)}
          </span>
          <DeltaLabel delta={analytics.verifiedRevenue.percentDelta} />
        </div>

        <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-1">
          <span className="text-xs text-[#5E5C56]">Pending Verification Revenue</span>
          <span className="font-mono text-2xl font-semibold text-[#121211] tabular-nums">
            {formatMnt(analytics.pendingRevenue)}
          </span>
          <span className="text-[11px] font-mono text-[#727069] tabular-nums">
            {analytics.countsByStatus.pending_verification} orders awaiting check
          </span>
        </div>

        <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-1">
          <span className="text-xs text-[#5E5C56]">Average Order Value</span>
          <span className="font-mono text-2xl font-semibold text-[#121211] tabular-nums">
            {formatMnt(analytics.averageOrderValue.current)}
          </span>
          <DeltaLabel delta={analytics.averageOrderValue.percentDelta} />
        </div>
      </div>

      {/* Status Counts & Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-4">
          <h3 className="text-sm font-semibold text-[#121211]">Order Funnel & Status</h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-[#F7F6F3] border border-[#E2E0D8]">
              <p className="text-[#5E5C56]">Pending</p>
              <p className="font-mono text-lg font-semibold text-[#D97706] tabular-nums">
                {analytics.countsByStatus.pending_verification}
              </p>
            </div>
            <div className="p-3 bg-[#F7F6F3] border border-[#E2E0D8]">
              <p className="text-[#5E5C56]">Verified</p>
              <p className="font-mono text-lg font-semibold text-[#16A34A] tabular-nums">
                {analytics.countsByStatus.verified}
              </p>
            </div>
            <div className="p-3 bg-[#F7F6F3] border border-[#E2E0D8]">
              <p className="text-[#5E5C56]">Shipped</p>
              <p className="font-mono text-lg font-semibold text-[#121211] tabular-nums">
                {analytics.countsByStatus.shipped}
              </p>
            </div>
            <div className="p-3 bg-[#F7F6F3] border border-[#E2E0D8]">
              <p className="text-[#5E5C56]">Cancelled</p>
              <p className="font-mono text-lg font-semibold text-[#B8292F] tabular-nums">
                {analytics.countsByStatus.cancelled}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#EAE8E1] grid grid-cols-3 gap-2 text-xs">
            <div>
              <p className="text-[#5E5C56]">Verification</p>
              <p className="font-mono font-semibold text-[#121211] tabular-nums">
                {analytics.verificationRate}%
              </p>
            </div>
            <div>
              <p className="text-[#5E5C56]">Fulfillment</p>
              <p className="font-mono font-semibold text-[#121211] tabular-nums">
                {analytics.fulfillmentRate}%
              </p>
            </div>
            <div>
              <p className="text-[#5E5C56]">Cancellation</p>
              <p className="font-mono font-semibold text-[#B8292F] tabular-nums">
                {analytics.cancellationRate}%
              </p>
            </div>
          </div>
        </div>

        {/* Revenue Trend Bar Chart */}
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#121211]">Revenue Trend</h3>
            <span className="text-[11px] font-mono text-[#727069]">MNT (₮) per bucket</span>
          </div>
          <div className="h-44 flex items-end gap-2 pt-4">
            {analytics.revenueBuckets.map((b) => {
              const heightPct = Math.max(4, Math.round((b.revenue / maxBucketRev) * 100));
              return (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="w-full flex flex-col items-center justify-end flex-1">
                    <div
                      title={`${b.label}: ${formatMnt(b.revenue)} (${b.orders} orders)`}
                      className="w-full max-w-[44px] bg-[#121211] hover:bg-[#B8292F] transition-colors"
                      style={{ height: `${b.revenue > 0 ? heightPct : 3}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-[#5E5C56] truncate max-w-full">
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
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#DCDAD3] p-5">
          <h3 className="text-sm font-semibold text-[#121211] mb-3">Top Products</h3>
          {analytics.topProducts.length === 0 ? (
            <p className="text-xs text-[#5E5C56] py-6">No completed orders in this period yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCDAD3] text-[#5E5C56]">
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3 text-right">Units</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE8E1]">
                  {analytics.topProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className="py-2.5 pr-3 font-medium text-[#121211]">{p.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-[#5E5C56]">{p.sku}</td>
                      <td className="py-2.5 pr-3 font-mono text-right tabular-nums">{p.units}</td>
                      <td className="py-2.5 font-mono text-right font-medium tabular-nums">
                        {formatMnt(p.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#DCDAD3] p-5">
          <h3 className="text-sm font-semibold text-[#121211] mb-3">Category Breakdown</h3>
          {analytics.categoryBreakdown.length === 0 ? (
            <p className="text-xs text-[#5E5C56] py-6">No category sales in this period.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {analytics.categoryBreakdown.map((c) => (
                <div key={c.category} className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#121211]">
                      {c.category} ({c.units} units)
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatMnt(c.revenue)} · {c.sharePercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFECE6]">
                    <div
                      className="h-full bg-[#121211]"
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
        <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#DCDAD3] p-5">
          <h3 className="text-sm font-semibold text-[#121211] mb-3">Size Demand vs Current Stock</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-[#DCDAD3] text-[#5E5C56] font-sans">
                  <th className="py-2 pr-3">Size</th>
                  <th className="py-2 pr-3 text-right">Ordered Units</th>
                  <th className="py-2 text-right">Live Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE8E1]">
                {analytics.sizeDemand.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2 pr-3 font-semibold text-[#121211]">{row.size}</td>
                    <td className="py-2 pr-3 text-right">{row.orderedUnits}</td>
                    <td className="py-2 text-right">{row.currentStock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#DCDAD3] p-5">
          <h3 className="text-sm font-semibold text-[#121211] mb-3">
            Low Stock Alerts (≤ 3 units) · {analytics.lowStockAlerts.length}
          </h3>
          {analytics.lowStockAlerts.length === 0 ? (
            <p className="text-xs text-[#5E5C56] py-4">All active sizes are well stocked.</p>
          ) : (
            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCDAD3] text-[#5E5C56]">
                    <th className="py-2 pr-2">Product</th>
                    <th className="py-2 pr-2">Size</th>
                    <th className="py-2 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE8E1]">
                  {analytics.lowStockAlerts.map((a) => (
                    <tr key={`${a.productId}-${a.size}`}>
                      <td className="py-2 pr-2 font-medium text-[#121211]">{a.productName}</td>
                      <td className="py-2 pr-2 font-mono">{a.size}</td>
                      <td
                        className={`py-2 text-right font-mono font-semibold tabular-nums ${
                          a.stock === 0 ? 'text-[#B8292F]' : 'text-[#D97706]'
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
