import React, { useMemo, useState } from 'react';
import { Check, Edit3, LogIn, LogOut, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MONGOLIAN_BANKS } from '../data/mongoliaLocations';
import {
  lookupOrderStatusRemote,
  updateCustomerTransferMetadata,
} from '../lib/firestoreService';
import type { Order, OrderStatus, OrderStatusLookup } from '../types/vesquex';
import { formatMnt, normalizePhone } from '../utils/commerce';

const STEPS: { status: OrderStatus; key: string; fallback: string }[] = [
  { status: 'pending_verification', key: 'statusPendingLabel', fallback: 'Pending Verification' },
  { status: 'verified', key: 'statusVerifiedLabel', fallback: 'Payment Verified' },
  { status: 'shipped', key: 'statusShippedLabel', fallback: 'Shipped' },
];

function getStatusLabel(status: OrderStatus, siteContent: Record<string, string>): string {
  if (status === 'pending_verification') {
    return siteContent.statusPendingLabel || 'Шилжүүлэг шалгаж байна';
  }
  if (status === 'verified') {
    return siteContent.statusVerifiedLabel || 'Төлбөр баталгаажсан';
  }
  if (status === 'shipped') {
    return siteContent.statusShippedLabel || 'Хүргэлтэнд гарсан';
  }
  return siteContent.statusCancelledLabel || 'Цуцлагдсан';
}

function StatusProgression({
  status,
  siteContent,
}: {
  status: OrderStatus;
  siteContent: Record<string, string>;
}) {
  if (status === 'cancelled') {
    return (
      <div className="p-3 bg-[#FDF2F2] border border-[#E8B4B6] text-xs font-medium text-[#B8292F]">
        Статус: {getStatusLabel('cancelled', siteContent)}
      </div>
    );
  }

  const currentIdx = STEPS.findIndex((s) => s.status === status);

  return (
    <div className="grid grid-cols-3 gap-2">
      {STEPS.map((step, idx) => {
        const completed = idx <= currentIdx;
        return (
          <div
            key={step.status}
            className={`p-3 border text-xs ${
              completed
                ? 'border-[#121211] bg-[#121211] text-[#F7F6F3]'
                : 'border-[#DCDAD3] bg-[#F7F6F3] text-[#727069]'
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <span>0{idx + 1}</span>
              {completed && <Check className="w-3 h-3" aria-hidden="true" />}
            </div>
            <p className="mt-1 font-medium leading-snug">
              {siteContent[step.key] || step.fallback}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function OrderTrackerModal() {
  const {
    isTrackerOpen,
    setTrackerOpen,
    storeConfig,
    user,
    authError,
    signInWithGoogle,
    signOutUser,
    customerOrders,
    guestSessionOrders,
  } = useStore();

  const [tab, setTab] = useState<'lookup' | 'history'>('lookup');
  const [orderNumberInput, setOrderNumberInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<OrderStatusLookup | null>(null);

  const [phoneFilter, setPhoneFilter] = useState('');
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editBank, setEditBank] = useState('');
  const [editAccount, setEditAccount] = useState('');
  const [editRef, setEditRef] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editMessage, setEditMessage] = useState<string | null>(null);

  const mergedOrders = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of [...customerOrders, ...guestSessionOrders]) {
      map.set(o.id, o);
    }
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [customerOrders, guestSessionOrders]);

  const filteredHistory = useMemo(() => {
    const cleanFilter = normalizePhone(phoneFilter);
    if (!cleanFilter) return mergedOrders;
    return mergedOrders.filter((o) => normalizePhone(o.customerPhone).includes(cleanFilter));
  }, [mergedOrders, phoneFilter]);

  if (!isTrackerOpen) return null;

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    setLookupLoading(true);
    try {
      const res = await lookupOrderStatusRemote(orderNumberInput, phoneInput, mergedOrders);
      if (!res) {
        setLookupError('Захиалгын дугаар болон утасны дугаарт тохирох мэдээлэл олдсонгүй.');
      } else {
        setLookupResult(res);
      }
    } catch (err: unknown) {
      setLookupError(err instanceof Error ? err.message : 'Хайлт хийхэд алдаа гарлаа.');
    } finally {
      setLookupLoading(false);
    }
  };

  const startEditTransfer = (order: Order) => {
    setEditingOrderId(order.id);
    setEditBank(order.senderBankName);
    setEditAccount(order.senderAccountName);
    setEditRef(order.bankTransferRef);
    setEditNote(order.transferNote || '');
    setEditMessage(null);
  };

  const handleSaveTransfer = async (orderId: string) => {
    setEditSaving(true);
    setEditMessage(null);
    try {
      await updateCustomerTransferMetadata(orderId, {
        senderBankName: editBank,
        senderAccountName: editAccount,
        bankTransferRef: editRef,
        transferNote: editNote,
      });
      setEditingOrderId(null);
      setEditMessage('Шилжүүлгийн мэдээлэл шинэчлэгдлээ.');
    } catch (err: unknown) {
      setEditMessage(err instanceof Error ? err.message : 'Шинэчлэхэд алдаа гарлаа.');
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121211]/60 backdrop-blur-[2px] p-0 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracker-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) setTrackerOpen(false);
      }}
    >
      <div className="bg-[#F7F6F3] border border-[#DCDAD3] w-full max-w-2xl max-h-[100dvh] sm:max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 px-6 py-4 bg-[#F7F6F3] border-b border-[#DCDAD3] flex items-center justify-between">
          <div>
            <h2 id="tracker-heading" className="font-display text-2xl font-semibold text-[#121211]">
              Order Tracking
            </h2>
            <p className="text-xs text-[#5E5C56]">
              Cross-device guest lookup or signed-in order history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTrackerOpen(false)}
            aria-label="Close order tracker"
            className="p-2 text-[#121211] hover:bg-[#EAE8E1] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 flex items-center gap-1 border-b border-[#DCDAD3]" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lookup'}
            onClick={() => setTab('lookup')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'lookup'
                ? 'border-[#B8292F] text-[#121211]'
                : 'border-transparent text-[#5E5C56] hover:text-[#121211]'
            }`}
          >
            Guest Lookup
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            onClick={() => setTab('history')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'history'
                ? 'border-[#B8292F] text-[#121211]'
                : 'border-transparent text-[#5E5C56] hover:text-[#121211]'
            }`}
          >
            My Orders ({mergedOrders.length})
          </button>
        </div>

        <div className="p-6 flex flex-col gap-6">
          {tab === 'lookup' ? (
            <>
              <form onSubmit={handleLookupSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 flex flex-col gap-1">
                  <label htmlFor="trk-order-num" className="text-xs font-semibold text-[#121211]">
                    Order Number
                  </label>
                  <input
                    id="trk-order-num"
                    type="text"
                    required
                    value={orderNumberInput}
                    onChange={(e) => setOrderNumberInput(e.target.value)}
                    placeholder="ZYV-261214-A7K2"
                    className="px-3 py-2.5 bg-[#FFFFFF] border border-[#DCDAD3] font-mono text-xs uppercase focus:outline-none focus:border-[#121211]"
                  />
                </div>
                <div className="sm:col-span-4 flex flex-col gap-1">
                  <label htmlFor="trk-phone" className="text-xs font-semibold text-[#121211]">
                    Phone (8 digits)
                  </label>
                  <input
                    id="trk-phone"
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="99112233"
                    className="px-3 py-2.5 bg-[#FFFFFF] border border-[#DCDAD3] font-mono text-xs focus:outline-none focus:border-[#121211]"
                  />
                </div>
                <div className="sm:col-span-3 flex items-end">
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="w-full py-2.5 px-4 bg-[#121211] text-[#F7F6F3] text-xs font-semibold hover:bg-[#2A2A27] disabled:bg-[#9E9B92] cursor-pointer"
                  >
                    {lookupLoading ? 'Checking...' : 'Check Status'}
                  </button>
                </div>
              </form>

              {lookupError && (
                <p role="alert" className="text-xs font-medium text-[#B8292F]">
                  {lookupError}
                </p>
              )}

              {lookupResult && (
                <div className="bg-[#FFFFFF] border border-[#DCDAD3] p-5 flex flex-col gap-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono text-[#5E5C56]">Order Reference</p>
                      <p className="font-mono text-lg font-semibold text-[#121211]">
                        {lookupResult.orderNumber}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-mono text-[#5E5C56]">Total</p>
                      <p className="font-mono text-base font-semibold text-[#121211] tabular-nums">
                        {formatMnt(lookupResult.total)}
                      </p>
                    </div>
                  </div>

                  <StatusProgression
                    status={lookupResult.status}
                    siteContent={storeConfig.siteContent}
                  />

                  <div className="pt-3 border-t border-[#EAE8E1] flex flex-col gap-1.5">
                    <p className="text-xs font-semibold text-[#121211]">
                      Items ({lookupResult.itemsCount})
                    </p>
                    <ul className="text-xs text-[#4A4843] flex flex-col gap-1">
                      {lookupResult.itemsSummary.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[11px] font-mono text-[#727069]">
                      Last Updated: {new Date(lookupResult.updatedAtMs).toLocaleString()}
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Google Auth Panel */}
              <div className="p-4 bg-[#FFFFFF] border border-[#DCDAD3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {user ? (
                  <>
                    <div className="text-xs">
                      <p className="font-semibold text-[#121211]">{user.displayName || user.email}</p>
                      <p className="font-mono text-[#5E5C56]">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DCDAD3] text-xs font-medium text-[#121211] hover:bg-[#EFECE6] cursor-pointer self-start sm:self-auto"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-[#5E5C56]">
                      Sign in with Google to sync all verified orders linked to your account.
                    </p>
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#121211] text-[#F7F6F3] text-xs font-semibold hover:bg-[#2A2A27] cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign in with Google</span>
                    </button>
                  </>
                )}
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3 bg-[#FDF2F2] border border-[#E8B4B6] text-xs text-[#B8292F]"
                >
                  {authError}
                </div>
              )}

              {editMessage && (
                <p className="text-xs font-medium text-[#121211]">{editMessage}</p>
              )}

              {/* Phone Filter */}
              {mergedOrders.length > 0 && (
                <div className="relative">
                  <Search className="w-4 h-4 text-[#727069] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phoneFilter}
                    onChange={(e) => setPhoneFilter(e.target.value)}
                    placeholder="Filter by phone (e.g. +976 9911-2233)"
                    aria-label="Filter order history by phone"
                    className="w-full pl-9 pr-3 py-2 bg-[#FFFFFF] border border-[#DCDAD3] font-mono text-xs focus:outline-none focus:border-[#121211]"
                  />
                </div>
              )}

              {filteredHistory.length === 0 ? (
                <div className="py-10 text-center bg-[#FFFFFF] border border-[#DCDAD3] text-xs text-[#5E5C56]">
                  No orders found in this session or account. Use Guest Lookup above to check any
                  order by Order Number + Phone.
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {filteredHistory.map((order) => {
                    const canOwnerEdit =
                      Boolean(user && user.emailVerified && order.userId === user.uid) &&
                      order.status === 'pending_verification';
                    const isEditing = editingOrderId === order.id;

                    return (
                      <div
                        key={order.id}
                        className="bg-[#FFFFFF] border border-[#DCDAD3] p-4 flex flex-col gap-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-mono text-sm font-semibold text-[#121211]">
                              {order.orderNumber}
                            </p>
                            <p className="text-[11px] text-[#5E5C56] font-mono">
                              {new Date(order.createdAtMs).toLocaleString()} · {order.customerPhone}
                            </p>
                          </div>
                          <span className="font-mono text-sm font-semibold text-[#121211] tabular-nums">
                            {formatMnt(order.total)}
                          </span>
                        </div>

                        <StatusProgression
                          status={order.status}
                          siteContent={storeConfig.siteContent}
                        />

                        <div className="text-xs text-[#4A4843] flex flex-col gap-1">
                          {order.items.map((item, idx) => (
                            <p key={idx}>
                              {item.quantity}x {item.name} ({item.size}) —{' '}
                              <span className="font-mono">{formatMnt(item.unitPrice)}</span>
                            </p>
                          ))}
                        </div>

                        <div className="pt-2 border-t border-[#EAE8E1] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5C56]">
                          <span>
                            Transfer: {order.senderBankName} / {order.senderAccountName} (
                            {order.bankTransferRef})
                          </span>
                          {canOwnerEdit && !isEditing && (
                            <button
                              type="button"
                              onClick={() => startEditTransfer(order)}
                              className="inline-flex items-center gap-1 text-[#121211] font-medium hover:text-[#B8292F] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Transfer Info</span>
                            </button>
                          )}
                        </div>

                        {isEditing && (
                          <div className="pt-3 border-t border-[#DCDAD3] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <select
                              value={editBank}
                              onChange={(e) => setEditBank(e.target.value)}
                              className="px-2.5 py-2 bg-[#F7F6F3] border border-[#DCDAD3] text-xs"
                            >
                              {MONGOLIAN_BANKS.map((b) => (
                                <option key={b} value={b}>
                                  {b}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={editAccount}
                              onChange={(e) => setEditAccount(e.target.value)}
                              placeholder="Sender account name"
                              className="px-2.5 py-2 bg-[#F7F6F3] border border-[#DCDAD3] text-xs"
                            />
                            <input
                              type="text"
                              value={editRef}
                              onChange={(e) => setEditRef(e.target.value)}
                              placeholder="Transfer memo / ref"
                              className="px-2.5 py-2 bg-[#F7F6F3] border border-[#DCDAD3] font-mono text-xs"
                            />
                            <input
                              type="text"
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                              placeholder="Optional note"
                              className="px-2.5 py-2 bg-[#F7F6F3] border border-[#DCDAD3] text-xs"
                            />
                            <div className="sm:col-span-2 flex items-center gap-2">
                              <button
                                type="button"
                                disabled={editSaving}
                                onClick={() => void handleSaveTransfer(order.id)}
                                className="px-3.5 py-1.5 bg-[#121211] text-[#F7F6F3] text-xs font-medium cursor-pointer"
                              >
                                {editSaving ? 'Saving...' : 'Save Changes'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingOrderId(null)}
                                className="px-3.5 py-1.5 border border-[#DCDAD3] text-xs cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
