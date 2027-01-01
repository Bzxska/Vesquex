import React, { useMemo, useState } from 'react';
import { Calendar, Check, Clock, Download, Printer, RefreshCw, Search, Trash2, Truck, X } from 'lucide-react';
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
  const {
    lang,
    nowMs,
    adminOrders,
    hasMoreOrders,
    loadingMoreOrders,
    loadMoreOrders,
    refreshAdminOrder,
    removeAdminOrderLocal,
    user,
    canEditAdmin,
  } = useStore();
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkProgress, setBulkProgress] = useState<string | null>(null);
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

    let minMs = -Infinity;
    let maxMs = Infinity;
    if (datePreset === 'today') {
      const start = new Date(nowMs);
      start.setHours(0, 0, 0, 0);
      minMs = start.getTime();
    } else if (datePreset === '7d') {
      minMs = nowMs - 7 * 24 * 60 * 60 * 1000;
    } else if (datePreset === '30d') {
      minMs = nowMs - 30 * 24 * 60 * 60 * 1000;
    }
    if (dateFrom) {
      const parsedFrom = Date.parse(`${dateFrom}T00:00:00`);
      if (Number.isFinite(parsedFrom)) minMs = Math.max(minMs, parsedFrom);
    }
    if (dateTo) {
      const parsedTo = Date.parse(`${dateTo}T23:59:59.999`);
      if (Number.isFinite(parsedTo)) maxMs = parsedTo;
    }

    return adminOrders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (o.createdAtMs < minMs || o.createdAtMs > maxMs) return false;
      if (!q) return true;
      const qHandle = q.replace(/^@+/, '');
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        (Boolean(o.instagramUsername) && qHandle.length >= 1 && o.instagramUsername!.toLowerCase().includes(qHandle)) ||
        o.bankTransferRef.toLowerCase().includes(q) ||
        o.senderBankName.toLowerCase().includes(q) ||
        (qDigits.length >= 3 && normalizePhone(o.customerPhone).includes(qDigits))
      );
    });
  }, [adminOrders, statusFilter, datePreset, dateFrom, dateTo, nowMs, search]);

  const selectedOrders = useMemo(
    () => filteredOrders.filter((o) => selectedIds.has(o.id)),
    [filteredOrders, selectedIds],
  );

  const allFilteredSelected =
    filteredOrders.length > 0 && filteredOrders.every((o) => selectedIds.has(o.id));

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      if (allFilteredSelected) {
        const next = new Set(prev);
        for (const o of filteredOrders) next.delete(o.id);
        return next;
      }
      const next = new Set(prev);
      for (const o of filteredOrders) next.add(o.id);
      return next;
    });
  };

  const toggleSelectOne = (orderId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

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
    if (!canEditAdmin || !activeOrder || !user?.email) return;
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
      await refreshAdminOrder(activeOrder.id);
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

  const handleBulkStatus = async (targetStatus: 'verified' | 'shipped') => {
    if (!canEditAdmin || !user?.email || selectedOrders.length === 0) return;
    const eligible = selectedOrders.filter((o) => {
      if (o.status === 'cancelled') return false;
      if (targetStatus === 'verified') return o.status === 'pending_verification';
      return o.status !== 'shipped';
    });
    const skipped = selectedOrders.length - eligible.length;
    if (eligible.length === 0) {
      setFeedback(
        tx(
          lang,
          'Сонгосон захиалгуудад шилжүүлэх боломжтой захиалга алга (цуцлагдсан эсвэл аль хэдийн энэ төлөвт байна).',
          'No eligible orders to update (already updated or cancelled).',
        ),
      );
      return;
    }

    setSaving(true);
    setFeedback(null);
    let updatedCount = 0;
    let failedCount = 0;
    try {
      for (let i = 0; i < eligible.length; i += 1) {
        const order = eligible[i];
        setBulkProgress(`${i + 1}/${eligible.length}`);
        try {
          await updateOrderStatusAdmin(
            order.id,
            targetStatus,
            user.email,
            order.adminNotes || '',
            lang,
          );
          await refreshAdminOrder(order.id);
          updatedCount += 1;
        } catch {
          failedCount += 1;
        }
      }
      setSelectedIds(new Set());
      setFeedback(
        lang === 'mn'
          ? `${updatedCount} захиалга "${statusLabels[targetStatus]}" төлөвт орлоо.${skipped > 0 ? ` ${skipped} алгассан.` : ''}${failedCount > 0 ? ` ${failedCount} алдаа гарсан.` : ''}`
          : `Updated ${updatedCount} order(s) to "${statusLabels[targetStatus]}".${skipped > 0 ? ` ${skipped} skipped.` : ''}${failedCount > 0 ? ` ${failedCount} failed.` : ''}`,
      );
    } finally {
      setBulkProgress(null);
      setSaving(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!canEditAdmin) return;
    setSaving(true);
    try {
      const res = await deleteOrderAdmin(orderId, lang);
      removeAdminOrderLocal(orderId);
      setSelectedIds((prev) => {
        if (!prev.has(orderId)) return prev;
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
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
    if (!canEditAdmin || !user?.email) return;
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
    if (!canEditAdmin) return;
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

  const handleExportCsv = (rows: Order[] = filteredOrders) => {
    const csv = exportOrdersToCsv(rows);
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
          {canEditAdmin && (
            <>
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
            </>
          )}

          <button
            type="button"
            onClick={() => handleExportCsv(filteredOrders)}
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
              'Захиалгын #, утас, @instagram, нэр, банк...',
              'Order #, phone, @instagram, name, bank...',
            )}
            aria-label={tx(lang, 'Захиалга хайх', 'Search orders')}
            className="w-full pl-9 pr-3 py-2 bg-[#040407] border border-white/15 text-xs text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
          />
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 y2k-space-panel border border-white/15 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#7D7F8E] mr-1" />
          {(
            [
              { id: 'all', label: tx(lang, 'Бүх огноо', 'All dates') },
              { id: 'today', label: tx(lang, 'Өнөөдөр', 'Today') },
              { id: '7d', label: tx(lang, '7 хоног', '7 days') },
              { id: '30d', label: tx(lang, '30 хоног', '30 days') },
            ] as const
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setDatePreset(preset.id);
                if (preset.id !== 'all') {
                  setDateFrom('');
                  setDateTo('');
                }
              }}
              className={`px-2.5 py-1 text-[11px] font-medium border cursor-pointer transition-colors ${
                datePreset === preset.id && !dateFrom && !dateTo
                  ? 'border-[#FFFFFF] bg-white/15 text-[#FFFFFF] font-semibold'
                  : 'border-white/10 text-[#9D9FAA] hover:text-[#FFFFFF]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <label className="inline-flex items-center gap-1.5 text-[#9D9FAA]">
            <span>{tx(lang, 'Эхлэх', 'From')}</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setDatePreset('all');
              }}
              className="px-2 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 text-[#9D9FAA]">
            <span>{tx(lang, 'Дуусах', 'To')}</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setDatePreset('all');
              }}
              className="px-2 py-1 bg-[#040407] border border-white/15 text-[#FFFFFF] font-mono focus:outline-none focus:border-[#FFFFFF]"
            />
          </label>
          {(datePreset !== 'all' || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDatePreset('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="px-2 py-1 border border-white/15 text-[#9D9FAA] hover:text-[#FFFFFF] cursor-pointer"
            >
              {tx(lang, 'Цэвэрлэх', 'Clear')}
            </button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedOrders.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#0E1A14] border border-[#1F4A33] text-xs">
          <span className="font-semibold text-[#34D399]">
            {tx(
              lang,
              `${selectedOrders.length} захиалга сонгосон`,
              `${selectedOrders.length} order(s) selected`,
            )}
            {bulkProgress ? ` · ${bulkProgress}` : ''}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {canEditAdmin && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleBulkStatus('verified')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#040407] font-bold hover:bg-[#E5E7EB] disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{tx(lang, 'Баталгаажсан болгох', 'Mark Verified')}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleBulkStatus('shipped')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#34D399]/60 bg-[#0A1510] text-[#34D399] font-semibold hover:bg-[#13291F] disabled:opacity-50 cursor-pointer"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>{tx(lang, 'Илгээгдсэн болгох', 'Mark Shipped')}</span>
                </button>
              </>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleExportCsv(selectedOrders)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/25 bg-white/[0.04] text-[#FFFFFF] hover:border-[#FFFFFF] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tx(lang, 'Сонгосон CSV', 'Export Selected')}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setSelectedIds(new Set())}
              className="px-2.5 py-1.5 text-[#9D9FAA] hover:text-[#FFFFFF] cursor-pointer"
            >
              {tx(lang, 'Болих', 'Clear')}
            </button>
          </div>
        </div>
      )}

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
                <th className="py-2.5 pl-4 pr-2 w-8">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    aria-label={tx(lang, 'Бүх шүүсэн захиалга сонгох', 'Select all filtered orders')}
                    className="w-3.5 h-3.5 accent-[#FFFFFF] cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3">{tx(lang, 'Захиалга #', 'Order #')}</th>
                <th className="py-2.5 px-3">{tx(lang, 'Захиалагч', 'Customer')}</th>
                <th className="py-2.5 px-3">{tx(lang, 'Шилжүүлэг', 'Transfer')}</th>
                <th className="py-2.5 px-3">{tx(lang, 'Төлөв', 'Status')}</th>
                <th className="py-2.5 px-3 text-right">{tx(lang, 'Нийт дүн', 'Total')}</th>
                <th className="py-2.5 px-4 text-right">{tx(lang, 'Үйлдэл', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredOrders.map((order) => (
                <tr
                  key={order.id}
                  className={`transition-colors ${
                    selectedIds.has(order.id) ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <td className="py-3 pl-4 pr-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(order.id)}
                      onChange={() => toggleSelectOne(order.id)}
                      aria-label={`${tx(lang, 'Захиалга сонгох', 'Select order')} ${order.orderNumber}`}
                      className="w-3.5 h-3.5 accent-[#FFFFFF] cursor-pointer"
                    />
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-[#FFFFFF]">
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
                    {order.instagramUsername && (
                      <div className="font-mono text-[11px] text-[#C8C2FF]">
                        @{order.instagramUsername}
                      </div>
                    )}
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

      {hasMoreOrders && (
        <div className="flex items-center justify-center">
          <button
            type="button"
            disabled={loadingMoreOrders}
            onClick={() => void loadMoreOrders()}
            className="px-5 py-2.5 border border-white/20 bg-white/[0.04] text-xs font-semibold text-[#FFFFFF] hover:border-[#FFFFFF] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loadingMoreOrders
              ? tx(lang, 'Хуучин захиалга ачаалж байна...', 'Loading older orders...')
              : tx(lang, 'Өмнөх / хуучин захиалгууд татах', 'Load Older Orders')}
          </button>
        </div>
      )}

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
                  {activeOrder.instagramUsername && (
                    <p className="font-mono">
                      <a
                        href={`https://instagram.com/${encodeURIComponent(activeOrder.instagramUsername)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#C8C2FF] hover:underline"
                      >
                        @{activeOrder.instagramUsername}
                      </a>
                    </p>
                  )}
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
                      {tx(lang, 'Хэмжээ', 'Size')} {item.size}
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
                        {activeOrder.appliedBundles && activeOrder.appliedBundles.length > 0
                          ? `${tx(lang, 'Багц', 'Bundle')} (${activeOrder.appliedBundles
                              .map((b) => (b.count > 1 ? `${b.count}x ${b.name}` : b.name))
                              .join(', ')})`
                          : tx(lang, 'Хөнгөлөлт', 'Discount')}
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
            {canEditAdmin ? (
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
            ) : (
              <div className="bg-[#06060A] border border-white/15 p-4 flex flex-col gap-2 text-xs">
                <p className="font-semibold text-[#FFFFFF]">
                  {tx(lang, 'Төлөв ба тэмдэглэл (зөвхөн үзэх)', 'Status & Notes (Read-only)')}
                </p>
                <p className="text-[#C8CAD6] font-mono">{statusLabels[activeOrder.status]}</p>
                {activeOrder.adminNotes && (
                  <p className="text-[#9D9FAA] whitespace-pre-wrap">{activeOrder.adminNotes}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
