import React, { useMemo, useState } from 'react';
import { Clock, Download, Printer, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  backfillPhoneOrderLookupsAdmin,
  deleteOrderAdmin,
  releaseExpiredReservationsAdmin,
  updateOrderStatusAdmin,
} from '../../lib/firestoreService';
import type { Order, OrderStatus } from '../../types/vesquex';
import { exportOrdersToCsv, formatMnt, normalizePhone } from '../../utils/commerce';
import {
  formatLocalizedDate,
  formatLocalizedDateTime,
  localizeSeedText,
  tx,
} from '../../utils/i18n';

export function OrdersTab() {
  const { lang, nowMs, adminOrders, user } = useStore();
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [search, setSearch] = useState('');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('pending_verification');
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const expiredPendingCount = useMemo(
    () =>
      adminOrders.filter(
        (o) =>
          o.status === 'pending_verification' &&
          typeof o.expiresAtMs === 'number' &&
          o.expiresAtMs <= nowMs,
      ).length,
    [adminOrders, nowMs],
  );

  const statusOptions: { id: 'all' | OrderStatus; label: string }[] = [
    { id: 'all', label: tx(lang, 'Бүгд', 'All') },
    { id: 'pending_verification', label: tx(lang, 'Шалгаж буй', 'Pending') },
    { id: 'verified', label: tx(lang, 'Баталгаажсан', 'Verified') },
    { id: 'shipped', label: tx(lang, 'Илгээгдсэн', 'Shipped') },
    { id: 'cancelled', label: tx(lang, 'Цуцлагдсан', 'Cancelled') },
  ];

  const statusLabels: Record<OrderStatus, string> = {
    pending_verification: tx(lang, 'Шалгаж байна', 'Pending Verification'),
    verified: tx(lang, 'Баталгаажсан', 'Verified'),
    shipped: tx(lang, 'Илгээгдсэн', 'Shipped'),
    cancelled: tx(lang, 'Цуцлагдсан', 'Cancelled'),
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = normalizePhone(search);
    return adminOrders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.bankTransferRef.toLowerCase().includes(q) ||
        o.senderBankName.toLowerCase().includes(q) ||
        (qDigits.length >= 3 && normalizePhone(o.customerPhone).includes(qDigits))
      );
    });
  }, [adminOrders, statusFilter, search]);

  const activeOrder: Order | null = useMemo(
    () => adminOrders.find((o) => o.id === activeOrderId) ?? null,
    [adminOrders, activeOrderId],
  );

  // Repeat-customer history matched by normalized phone or lowercase email
  const customerHistory = useMemo(() => {
    if (!activeOrder) return { orders: [] as Order[], lifetimeSpend: 0, verifiedSpend: 0 };
    const phone = normalizePhone(activeOrder.customerPhone);
    const email = activeOrder.customerEmail.trim().toLowerCase();
    const matches = adminOrders.filter(
      (o) =>
        (phone && normalizePhone(o.customerPhone) === phone) ||
        (email && o.customerEmail.trim().toLowerCase() === email),
    );
    const nonCancelled = matches.filter((o) => o.status !== 'cancelled');
    const lifetimeSpend = nonCancelled.reduce((s, o) => s + o.total, 0);
    const verifiedSpend = nonCancelled
      .filter((o) => o.status === 'verified' || o.status === 'shipped')
      .reduce((s, o) => s + o.total, 0);
    return { orders: matches, lifetimeSpend, verifiedSpend };
  }, [activeOrder, adminOrders]);

  const openOrder = (order: Order) => {
    setActiveOrderId(order.id);
    setNextStatus(order.status);
    setAdminNotes(order.adminNotes || '');
    setFeedback(null);
    setConfirmDeleteId(null);
  };

  const handleUpdateStatus = async () => {
    if (!activeOrder || !user?.email) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await updateOrderStatusAdmin(
        activeOrder.id,
        nextStatus,
        user.email,
        adminNotes,
        lang,
      );
      const stockMsg =
        res.stockAction === 'deducted'
          ? tx(lang, 'Үлдэгдлээс хасагдлаа.', 'Stock deducted.')
          : res.stockAction === 'restored'
            ? tx(lang, 'Үлдэгдлийг сэргээлээ.', 'Stock restored.')
            : tx(lang, 'Үлдэгдэл өөрчлөгдөөгүй.', 'Stock unchanged.');
      setFeedback(
        lang === 'mn'
          ? `${activeOrder.orderNumber} захиалга "${statusLabels[nextStatus]}" төлөвт орлоо. ${stockMsg}`
          : `Order ${activeOrder.orderNumber} updated to "${statusLabels[nextStatus]}". ${stockMsg}`,
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Төлөв шинэчлэхэд алдаа гарлаа.', 'Failed to update status.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setSaving(true);
    try {
      const res = await deleteOrderAdmin(orderId, lang);
      setActiveOrderId(null);
      setConfirmDeleteId(null);
      setFeedback(
        res.stockRestored
          ? tx(
              lang,
              'Захиалга устгагдаж, нөөцлөгдсөн үлдэгдэл сэргээгдлээ.',
              'Order deleted and reserved stock restored.',
            )
          : tx(lang, 'Захиалга устгагдлаа.', 'Order deleted.'),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Захиалга устгаж чадсангүй.', 'Could not delete order.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReleaseExpired = async () => {
    if (!user?.email) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await releaseExpiredReservationsAdmin(user.email, lang);
      setFeedback(
        res.cancelledCount > 0
          ? tx(
              lang,
              `Хугацаа дууссан ${res.cancelledCount} захиалгыг цуцалж үлдэгдлийг сэргээлээ.`,
              `Cancelled ${res.cancelledCount} expired order(s) and restored inventory.`,
            )
          : tx(
              lang,
              'Хугацаа дууссан төлөгдөөгүй захиалга одоогоор алга байна.',
              'No expired unpaid reservations found.',
            ),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Хугацаа дууссан захиалга цэвэрлэхэд алдаа гарлаа.', 'Failed to release expired reservations.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSyncPhoneLookup = async () => {
    if (adminOrders.length === 0) {
      setFeedback(tx(lang, 'Синк хийх захиалга алга байна.', 'No orders available to sync.'));
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const syncedPhones = await backfillPhoneOrderLookupsAdmin(adminOrders);
      setFeedback(
        tx(
          lang,
          `${syncedPhones} утасны дугаарын захиалгын хайлтыг шинэчиллээ.`,
          `Synced phone lookup index for ${syncedPhones} phone number(s).`,
        ),
      );
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error
          ? err.message
          : tx(lang, 'Утасны хайлт шинэчлэхэд алдаа гарлаа.', 'Failed to sync phone lookup.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const csv = exportOrdersToCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vesquex-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F2F3F7]">
            {tx(lang, 'Захиалга баталгаажуулалт', 'Order Verification')}
          </h2>
          <p className="text-xs text-[#9899A6]">
            {tx(
              lang,
              'Захиалга үүсэх үед хэмжээ тус бүрийн үлдэгдэл түр нөөцлөгдөнө. Цуцлах эсвэл устгахад автоматаар сэргээгдэнэ.',
              'Orders reserve per-size stock on placement; cancelling or deleting automatically restores inventory.',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={saving || adminOrders.length === 0}
            onClick={() => void handleSyncPhoneLookup()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-white/20 bg-white/[0.04] text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{tx(lang, 'Утасны хайлт синк', 'Sync Phone Lookup')}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleReleaseExpired()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 border text-xs font-medium transition-colors cursor-pointer ${
              expiredPendingCount > 0
                ? 'border-[#FF4D5A] bg-[#1D0E12] text-[#FF8A95] hover:bg-[#2A1319]'
                : 'border-white/20 bg-white/[0.04] text-[#FFFFFF] hover:border-[#FFFFFF]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>
              {tx(lang, 'Хугацаа дууссаныг цуцлах', 'Release Expired Stock')}
              {expiredPendingCount > 0 ? ` (${expiredPendingCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="y2k-chamfer y2k-chrome-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {tx(lang, 'CSV татах', 'Export CSV')} ({filteredOrders.length})
            </span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 y2k-space-panel p-1 border border-white/15 overflow-x-auto">
          {statusOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === opt.id
                  ? 'y2k-chrome-btn font-bold'
                  : 'text-[#9D9FAA] hover:text-[#FFFFFF]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[260px]">
          <Search className="w-4 h-4 text-[#7D7F8E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(
              lang,
              'Захиалгын #, утас, нэр, банк, утга...',
              'Order #, phone, name, bank, memo...',
            )}
            aria-label={tx(lang, 'Захиалга хайх', 'Search orders')}
            className="w-full pl-9 pr-3 py-2 bg-[#040407] border border-white/15 text-xs text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
          />
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-white/[0.06] border border-white/20 text-xs font-medium text-[#FFFFFF]">
          {feedback}
        </div>
      )}

      {/* Orders Table */}
      <div className="y2k-space-panel border border-white/15 overflow-x-auto">
        {filteredOrders.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#9D9FAA]">
            {tx(lang, 'Хайлтад тохирох захиалга олдсонгүй.', 'No orders match the current filters.')}
          </p>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/15 text-[#7D7F8E] bg-[#06060A]">
                <th className="py-2.5 px-4">{tx(lang, 'Захиалга #', 'Order #')}</th>
                <th className="py-2.5 px-3">{tx(lang, 'Захиалагч', 'Customer')}</th>
                <th className="py-2.5 px-3">{tx(lang, 'Шилжүүлэг', 'Transfer')}</th>
                <th className="py-2.5 px-3">{tx(lang, 'Төлөв', 'Status')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Нийт дүн', 'Total')}</th>
                <th className="py-2.5 px-4 text-right">{tx(lang, 'Үйлдэл', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-white/[0.04] transition-colors">
                  <td className="py-3 px-4 font-mono font-semibold text-[#FFFFFF]">
                    <div>{order.orderNumber}</div>
                    <div className="text-[10px] font-normal text-[#7D7F8E]">
                      {formatLocalizedDate(order.createdAtMs, lang)}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-[#FFFFFF]">{order.customerName}</div>
                    <div className="font-mono text-[11px] text-[#9D9FAA]">
                      {order.customerPhone} · {order.city}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-[#FFFFFF]">{order.senderBankName}</div>
                    <div className="font-mono text-[11px] text-[#9D9FAA] truncate max-w-[180px]">
                      {order.bankTransferRef}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    <span
                      className={
                        order.status === 'verified' || order.status === 'shipped'
                          ? 'text-[#34D399] font-semibold'
                          : order.status === 'cancelled'
                            ? 'text-[#FF6B78] font-semibold'
                            : 'text-[#FBBF24] font-semibold'
                      }
                    >
                      {statusLabels[order.status]}
                    </span>
                    {order.stockDeducted && (
                      <div className="text-[10px] text-[#7D7F8E]">
                        {tx(lang, 'үлдэгдэл нөөцөлсөн', 'stock reserved')}
                      </div>
                    )}
                    {order.status === 'pending_verification' && order.expiresAtMs && (
                      <div
                        className={`text-[10px] ${
                          order.expiresAtMs <= nowMs ? 'text-[#FF6B78] font-semibold' : 'text-[#9D9FAA]'
                        }`}
                      >
                        {order.expiresAtMs <= nowMs
                          ? tx(lang, 'Хугацаа дууссан', 'Expired')
                          : `${tx(lang, 'Хүчинтэй:', 'Until')} ${formatLocalizedDateTime(order.expiresAtMs, lang)}`}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono text-right font-semibold text-[#FFFFFF] tabular-nums">
                    {formatMnt(order.total)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(order)}
                      className="px-3 py-1.5 border border-white/20 bg-white/[0.04] text-[#FFFFFF] font-medium hover:border-[#FFFFFF] hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {tx(lang, 'Шалгах', 'Inspect')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Detail Drawer / Modal */}
      {activeOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#070709]/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`${tx(lang, 'Захиалга', 'Order')} ${activeOrder.orderNumber}`}
        >
          <div className="w-full max-w-xl y2k-space-panel h-full overflow-y-auto border-l border-white/15 p-6 flex flex-col gap-5 text-[#F5F6FA]">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <p className="font-mono text-lg font-semibold text-[#FFFFFF]">
                  {activeOrder.orderNumber}
                </p>
                <p className="text-xs text-[#9D9FAA]">
                  {tx(lang, 'Огноо:', 'Placed:')} {formatLocalizedDateTime(activeOrder.createdAtMs, lang)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/20 bg-white/[0.04] text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{tx(lang, 'Баглааны хуудас', 'Packing Slip')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveOrderId(null)}
                  aria-label={tx(lang, 'Захиалгын дэлгэрэнгүйг хаах', 'Close order detail')}
                  className="p-1.5 text-[#9D9FAA] hover:bg-white/10 hover:text-[#FFFFFF] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Packing Slip Block (forced pure B&W on print via index.css) */}
            <div
              id="packing-slip-printable"
              className="bg-[#06060A] border border-white/15 p-5 flex flex-col gap-3 text-xs text-[#F5F6FA]"
            >
              <div className="flex justify-between items-start border-b border-white/10 pb-3">
                <div>
                  <p className="font-display text-lg font-bold tracking-wider text-[#FFFFFF]">
                    {tx(lang, 'VESQUEX — БАГЛААНЫ ХУУДАС', 'VESQUEX — PACKING SLIP')}
                  </p>
                  <p className="font-mono text-[#9D9FAA]">{activeOrder.orderNumber}</p>
                </div>
                <div className="text-right font-mono">
                  <p>{formatLocalizedDate(activeOrder.createdAtMs, lang)}</p>
                  <p className="uppercase text-[#FFFFFF] font-semibold">
                    {statusLabels[activeOrder.status]}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="font-semibold text-[#FFFFFF]">{tx(lang, 'Хүлээн авагч', 'Recipient')}</p>
                  <p className="text-[#9D9FAA]">{activeOrder.customerName}</p>
                  <p className="font-mono text-[#9D9FAA]">{activeOrder.customerPhone}</p>
                  <p className="text-[#9D9FAA]">{activeOrder.customerEmail}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#FFFFFF]">{tx(lang, 'Хүргэлтийн хаяг', 'Shipping Address')}</p>
                  <p className="text-[#9D9FAA]">{activeOrder.shippingAddress}</p>
                  <p className="font-mono text-[#7D7F8E]">
                    {activeOrder.city} · {activeOrder.postalCode}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10">
                <p className="font-semibold text-[#FFFFFF] mb-1.5">
                  {tx(lang, 'Бараа', 'Items')} ({activeOrder.itemsCount})
                </p>
                {activeOrder.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between py-1 border-b border-white/10">
                    <span className="text-[#F5F6FA]">
                      {item.quantity}x {localizeSeedText(item.name, lang)} ·{' '}
                      {item.color ? `${item.color} · ` : ''}
                      {tx(lang, 'Хэмжээ', 'Size')} {item.size} ({item.sku})
                    </span>
                    <span className="font-mono tabular-nums text-[#FFFFFF]">
                      {formatMnt(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="mt-2 flex flex-col gap-1 font-mono tabular-nums">
                  <div className="flex justify-between text-[#9D9FAA]">
                    <span>{tx(lang, 'Дүн', 'Subtotal')}</span>
                    <span>{formatMnt(activeOrder.subtotal)}</span>
                  </div>
                  {activeOrder.discountAmount ? (
                    <div className="flex justify-between text-[#34D399]">
                      <span>
                        {tx(lang, 'Хямдрал', 'Discount')} ({activeOrder.promoCode})
                      </span>
                      <span>-{formatMnt(activeOrder.discountAmount)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-[#9D9FAA]">
                    <span>{tx(lang, 'Хүргэлт', 'Shipping')}</span>
                    <span>{formatMnt(activeOrder.shippingFee)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-sm text-[#FFFFFF] pt-1 border-t border-white/15">
                    <span>{tx(lang, 'Нийт', 'Total')}</span>
                    <span>{formatMnt(activeOrder.total)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Transfer Verification Metadata */}
            <div className="bg-[#06060A] border border-white/15 p-4 text-xs flex flex-col gap-1.5 text-[#9D9FAA]">
              <p className="font-semibold text-[#FFFFFF]">
                {tx(lang, 'Шилжүүлгийн мэдээлэл', 'Transfer Metadata')}
              </p>
              <p>
                {tx(lang, 'Банк:', 'Bank:')} {activeOrder.senderBankName}
              </p>
              <p>
                {tx(lang, 'Данс эзэмшигч:', 'Account Holder:')} {activeOrder.senderAccountName}
              </p>
              <p className="font-mono text-[#FFFFFF]">
                {tx(lang, 'Гүйлгээний утга:', 'Memo:')} {activeOrder.bankTransferRef}
              </p>
              {activeOrder.transferNote && (
                <p>
                  {tx(lang, 'Тэмдэглэл:', 'Note:')} {activeOrder.transferNote}
                </p>
              )}
              {activeOrder.status === 'pending_verification' && activeOrder.expiresAtMs && (
                <p
                  className={
                    activeOrder.expiresAtMs <= nowMs
                      ? 'font-mono text-[#FF6B78] font-semibold'
                      : 'font-mono text-[#FBBF24]'
                  }
                >
                  {tx(lang, 'Нөөцлөлтийн хугацаа:', 'Reservation Deadline:')}{' '}
                  {formatLocalizedDateTime(activeOrder.expiresAtMs, lang)}
                  {activeOrder.expiresAtMs <= nowMs
                    ? ` (${tx(lang, 'Дууссан', 'Expired')})`
                    : ''}
                </p>
              )}
              {activeOrder.verifiedBy && (
                <p className="text-[#7D7F8E]">
                  {tx(lang, 'Сүүлд шалгасан:', 'Last checked by:')} {activeOrder.verifiedBy}
                </p>
              )}
            </div>

            {/* Repeat-Customer History */}
            <div className="bg-[#06060A] border border-white/15 p-4 text-xs flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="font-semibold text-[#FFFFFF]">
                  {tx(lang, 'Хэрэглэгчийн түүх', 'Customer History')} ({customerHistory.orders.length}{' '}
                  {tx(lang, 'захиалга', 'orders')})
                </p>
                <span className="font-mono text-[#9D9FAA] tabular-nums">
                  {tx(lang, 'Нийт:', 'Lifetime:')} {formatMnt(customerHistory.lifetimeSpend)} ·{' '}
                  {tx(lang, 'Баталгаажсан:', 'Verified:')} {formatMnt(customerHistory.verifiedSpend)}
                </span>
              </div>
              <div className="flex flex-col gap-1 max-h-32 overflow-y-auto text-[#9D9FAA]">
                {customerHistory.orders.map((ho) => (
                  <div key={ho.id} className="flex justify-between text-[11px] font-mono">
                    <span>
                      {ho.orderNumber} ({statusLabels[ho.status]})
                    </span>
                    <span className="text-[#FFFFFF]">{formatMnt(ho.total)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Status Update Form */}
            <div className="bg-[#06060A] border border-white/15 p-4 flex flex-col gap-3">
              <p className="text-xs font-semibold text-[#FFFFFF]">
                {tx(lang, 'Төлөв ба үлдэгдэл шинэчлэх', 'Status & Stock Update')}
              </p>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                aria-label={tx(lang, 'Шинэ захиалгын төлөв', 'New order status')}
                className="px-3 py-2 bg-[#040407] border border-white/15 text-xs text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
              >
                <option value="pending_verification">
                  {tx(lang, 'Шалгаж байна (үлдэгдэл нөөцөлнө)', 'Pending Verification (reserves stock)')}
                </option>
                <option value="verified">
                  {tx(lang, 'Баталгаажсан (нөөцлөлт баталгаажна)', 'Verified (confirms deduction)')}
                </option>
                <option value="shipped">
                  {tx(lang, 'Илгээгдсэн', 'Shipped')}
                </option>
                <option value="cancelled">
                  {tx(lang, 'Цуцлагдсан (үлдэгдэл сэргээнэ)', 'Cancelled (restores stock)')}
                </option>
              </select>
              <textarea
                rows={2}
                maxLength={300}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder={tx(
                  lang,
                  'Дотоод админ тэмдэглэл (дээд тал нь 300 тэмдэгт)...',
                  'Internal admin notes (max 300 chars)...',
                )}
                className="px-3 py-2 bg-[#040407] border border-white/15 text-xs text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
              />
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleUpdateStatus()}
                  className="y2k-chamfer y2k-chrome-btn px-4 py-2 text-xs font-bold transition-all cursor-pointer"
                >
                  {saving
                    ? tx(lang, 'Шинэчилж байна...', 'Updating...')
                    : tx(lang, 'Төлөв хадгалах', 'Save Status')}
                </button>

                {confirmDeleteId === activeOrder.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDeleteOrder(activeOrder.id)}
                      className="px-3 py-1.5 bg-[#FF4D5E] text-[#070709] text-xs font-semibold cursor-pointer"
                    >
                      {tx(lang, 'Устгахыг батлах', 'Confirm Delete')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 border border-[#232330] text-xs text-[#9899A6] cursor-pointer"
                    >
                      {tx(lang, 'Болих', 'Cancel')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeOrder.id)}
                    className="inline-flex items-center gap-1 text-xs text-[#FF4D5E] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {activeOrder.stockDeducted
                        ? tx(lang, 'Устгах (үлдэгдэл сэргээнэ)', 'Delete Order (restores stock)')
                        : tx(lang, 'Захиалга устгах', 'Delete Order')}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
