import React, { useMemo, useState } from 'react';
import { Download, Printer, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { deleteOrderAdmin, updateOrderStatusAdmin } from '../../lib/firestoreService';
import type { Order, OrderStatus } from '../../types/vesquex';
import { exportOrdersToCsv, formatMnt, normalizePhone } from '../../utils/commerce';

const STATUS_OPTIONS: { id: 'all' | OrderStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pending_verification', label: 'Pending' },
  { id: 'verified', label: 'Verified' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function OrdersTab() {
  const { adminOrders, user } = useStore();
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [search, setSearch] = useState('');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('pending_verification');
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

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
      );
      const stockMsg =
        res.stockAction === 'deducted'
          ? 'Stock atomically deducted from catalog.'
          : res.stockAction === 'restored'
            ? 'Stock atomically restored to catalog.'
            : 'Stock unchanged.';
      setFeedback(`Order ${activeOrder.orderNumber} updated to "${nextStatus}". ${stockMsg}`);
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setSaving(true);
    try {
      await deleteOrderAdmin(orderId);
      setActiveOrderId(null);
      setConfirmDeleteId(null);
      setFeedback('Order deleted.');
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Failed to delete order.');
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
          <h2 className="font-display text-2xl font-semibold text-[#121211]">
            Order Reconciliation
          </h2>
          <p className="text-xs text-[#5E5C56]">
            Verify bank transfers with atomic per-size stock deduction/restoration.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#121211] text-[#F7F6F3] text-xs font-semibold hover:bg-[#2A2A27] cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV ({filteredOrders.length})</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#FFFFFF] p-1 border border-[#DCDAD3] overflow-x-auto">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                statusFilter === opt.id
                  ? 'bg-[#121211] text-[#F7F6F3]'
                  : 'text-[#5E5C56] hover:text-[#121211]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[260px]">
          <Search className="w-4 h-4 text-[#727069] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, phone, customer, bank, ref..."
            aria-label="Search orders"
            className="w-full pl-9 pr-3 py-2 bg-[#FFFFFF] border border-[#DCDAD3] text-xs focus:outline-none focus:border-[#121211]"
          />
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-[#EFECE6] border border-[#DCDAD3] text-xs font-medium text-[#121211]">
          {feedback}
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-[#FFFFFF] border border-[#DCDAD3] overflow-x-auto">
        {filteredOrders.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#5E5C56]">No orders match your filters.</p>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCDAD3] text-[#5E5C56] bg-[#F7F6F3]">
                <th className="py-2.5 px-4">Order #</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Transfer</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE8E1]">
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-[#F7F6F3]">
                  <td className="py-3 px-4 font-mono font-semibold text-[#121211]">
                    <div>{order.orderNumber}</div>
                    <div className="text-[10px] font-normal text-[#727069]">
                      {new Date(order.createdAtMs).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-[#121211]">{order.customerName}</div>
                    <div className="font-mono text-[11px] text-[#5E5C56]">
                      {order.customerPhone} · {order.city}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-[#121211]">{order.senderBankName}</div>
                    <div className="font-mono text-[11px] text-[#5E5C56] truncate max-w-[180px]">
                      {order.bankTransferRef}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    <span
                      className={
                        order.status === 'verified' || order.status === 'shipped'
                          ? 'text-[#15803D] font-semibold'
                          : order.status === 'cancelled'
                            ? 'text-[#B8292F] font-semibold'
                            : 'text-[#D97706] font-semibold'
                      }
                    >
                      {order.status}
                    </span>
                    {order.stockDeducted && (
                      <div className="text-[10px] text-[#727069]">stock deducted</div>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono text-right font-semibold tabular-nums">
                    {formatMnt(order.total)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(order)}
                      className="px-3 py-1.5 border border-[#DCDAD3] bg-[#FFFFFF] text-[#121211] font-medium hover:border-[#121211] cursor-pointer"
                    >
                      Inspect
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
          className="fixed inset-0 z-50 flex justify-end bg-[#121211]/55"
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${activeOrder.orderNumber}`}
        >
          <div className="w-full max-w-xl bg-[#F7F6F3] h-full overflow-y-auto border-l border-[#DCDAD3] p-6 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCDAD3]">
              <div>
                <p className="font-mono text-lg font-semibold text-[#121211]">
                  {activeOrder.orderNumber}
                </p>
                <p className="text-xs text-[#5E5C56]">
                  Placed {new Date(activeOrder.createdAtMs).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DCDAD3] bg-[#FFFFFF] text-xs font-medium hover:border-[#121211] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Packing Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveOrderId(null)}
                  aria-label="Close order details"
                  className="p-1.5 hover:bg-[#EAE8E1] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Packing Slip Block */}
            <div
              id="packing-slip-printable"
              className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-3 text-xs"
            >
              <div className="flex justify-between items-start border-b border-[#EAE8E1] pb-3">
                <div>
                  <p className="font-display text-lg font-bold tracking-wider text-[#121211]">
                    VESQUEX — PACKING SLIP
                  </p>
                  <p className="font-mono text-[#5E5C56]">{activeOrder.orderNumber}</p>
                </div>
                <div className="text-right font-mono">
                  <p>{new Date(activeOrder.createdAtMs).toLocaleDateString()}</p>
                  <p className="uppercase">{activeOrder.status}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="font-semibold text-[#121211]">Recipient</p>
                  <p>{activeOrder.customerName}</p>
                  <p className="font-mono">{activeOrder.customerPhone}</p>
                  <p>{activeOrder.customerEmail}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#121211]">Delivery Address</p>
                  <p>{activeOrder.shippingAddress}</p>
                  <p className="font-mono text-[#5E5C56]">
                    {activeOrder.city} · {activeOrder.postalCode}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#EAE8E1]">
                <p className="font-semibold text-[#121211] mb-1.5">Items ({activeOrder.itemsCount})</p>
                {activeOrder.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between py-1 border-b border-[#F2F0EA]">
                    <span>
                      {item.quantity}x {item.name} · Size {item.size} ({item.sku})
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatMnt(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="mt-2 flex flex-col gap-1 font-mono tabular-nums">
                  <div className="flex justify-between text-[#5E5C56]">
                    <span>Subtotal</span>
                    <span>{formatMnt(activeOrder.subtotal)}</span>
                  </div>
                  {activeOrder.discountAmount ? (
                    <div className="flex justify-between text-[#15803D]">
                      <span>Discount ({activeOrder.promoCode})</span>
                      <span>-{formatMnt(activeOrder.discountAmount)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-[#5E5C56]">
                    <span>Shipping</span>
                    <span>{formatMnt(activeOrder.shippingFee)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-sm text-[#121211] pt-1 border-t border-[#DCDAD3]">
                    <span>Total</span>
                    <span>{formatMnt(activeOrder.total)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Transfer Verification Metadata */}
            <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-4 text-xs flex flex-col gap-1.5">
              <p className="font-semibold text-[#121211]">Bank Transfer Metadata</p>
              <p>Bank: {activeOrder.senderBankName}</p>
              <p>Account Holder: {activeOrder.senderAccountName}</p>
              <p className="font-mono">Transfer Ref: {activeOrder.bankTransferRef}</p>
              {activeOrder.transferNote && <p>Customer Note: {activeOrder.transferNote}</p>}
              {activeOrder.verifiedBy && (
                <p className="text-[#5E5C56]">Last verified by: {activeOrder.verifiedBy}</p>
              )}
            </div>

            {/* Repeat-Customer History */}
            <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-4 text-xs flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-[#121211]">
                  Customer History ({customerHistory.orders.length} orders)
                </p>
                <span className="font-mono text-[#5E5C56] tabular-nums">
                  Lifetime: {formatMnt(customerHistory.lifetimeSpend)} · Verified:{' '}
                  {formatMnt(customerHistory.verifiedSpend)}
                </span>
              </div>
              <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
                {customerHistory.orders.map((ho) => (
                  <div key={ho.id} className="flex justify-between text-[11px] font-mono">
                    <span>
                      {ho.orderNumber} ({ho.status})
                    </span>
                    <span>{formatMnt(ho.total)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Status Update Form */}
            <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-4 flex flex-col gap-3">
              <p className="text-xs font-semibold text-[#121211]">Update Status & Atomic Stock</p>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                aria-label="Next order status"
                className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3] text-xs"
              >
                <option value="pending_verification">pending_verification</option>
                <option value="verified">verified (deducts stock)</option>
                <option value="shipped">shipped (deducts stock)</option>
                <option value="cancelled">cancelled (restores stock if deducted)</option>
              </select>
              <textarea
                rows={2}
                maxLength={300}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Internal admin notes (max 300 chars)..."
                className="px-3 py-2 bg-[#F7F6F3] border border-[#DCDAD3] text-xs"
              />
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleUpdateStatus()}
                  className="px-4 py-2 bg-[#121211] text-[#F7F6F3] text-xs font-semibold hover:bg-[#2A2A27] cursor-pointer"
                >
                  {saving ? 'Updating...' : 'Save Status Update'}
                </button>

                {confirmDeleteId === activeOrder.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDeleteOrder(activeOrder.id)}
                      className="px-3 py-1.5 bg-[#B8292F] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 border border-[#DCDAD3] text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeOrder.id)}
                    className="inline-flex items-center gap-1 text-xs text-[#B8292F] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Order</span>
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
