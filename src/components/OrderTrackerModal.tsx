import React, { useMemo, useState } from 'react';
import { Check, Clock, Edit3, LogIn, LogOut, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MONGOLIAN_BANKS } from '../data/mongoliaLocations';
import {
  lookupOrdersByPhoneRemote,
  updateCustomerTransferMetadata,
} from '../lib/firestoreService';
import type { AppLanguage, Order, OrderStatus, OrderStatusLookup } from '../types/vesquex';
import {
  formatMnt,
  isValidInstagramUsername,
  isValidMongolianPhone,
  normalizeInstagramUsername,
  normalizePhone,
} from '../utils/commerce';
import { formatLocalizedDateTime, localizeSeedText, tx } from '../utils/i18n';

const STEPS: { status: OrderStatus; key: string; mn: string; en: string }[] = [
  {
    status: 'pending_verification',
    key: 'statusPendingLabel',
    mn: 'Шилжүүлэг шалгаж байна',
    en: 'Pending Verification',
  },
  {
    status: 'verified',
    key: 'statusVerifiedLabel',
    mn: 'Төлбөр баталгаажсан',
    en: 'Payment Verified',
  },
  {
    status: 'shipped',
    key: 'statusShippedLabel',
    mn: 'Хүргэлтэнд гарсан',
    en: 'Shipped',
  },
];

function getStatusLabel(
  status: OrderStatus,
  siteContent: Record<string, string>,
  lang: AppLanguage,
): string {
  if (status === 'pending_verification') {
    return siteContent.statusPendingLabel || tx(lang, 'Шилжүүлэг шалгаж байна', 'Pending Verification');
  }
  if (status === 'verified') {
    return siteContent.statusVerifiedLabel || tx(lang, 'Төлбөр баталгаажсан', 'Payment Verified');
  }
  if (status === 'shipped') {
    return siteContent.statusShippedLabel || tx(lang, 'Хүргэлтэнд гарсан', 'Shipped');
  }
  return siteContent.statusCancelledLabel || tx(lang, 'Цуцлагдсан', 'Cancelled');
}

function StatusProgression({
  status,
  siteContent,
  lang,
}: {
  status: OrderStatus;
  siteContent: Record<string, string>;
  lang: AppLanguage;
}) {
  if (status === 'cancelled') {
    return (
      <div className="p-3 bg-[#1C0F12] border border-[#FF4D5E]/40 text-xs font-medium text-[#FF8590]">
        {tx(lang, 'Төлөв', 'Status')}: {getStatusLabel('cancelled', siteContent, lang)}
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
                ? 'border-[#FF4D5A] bg-gradient-to-b from-[#FF4D5A]/20 to-white/[0.03] text-[#FFFFFF]'
                : 'border-white/12 bg-[#06060A] text-[#6E7080]'
            }`}
          >
            <div className={`flex items-center gap-1.5 font-mono text-[10px] ${completed ? 'text-[#FF6B74]' : ''}`}>
              <span>0{idx + 1}</span>
              {completed && <Check className="w-3 h-3" aria-hidden="true" />}
            </div>
            <p className={`mt-1 font-medium leading-snug ${completed ? 'text-[#FFFFFF]' : 'text-[#6E7080]'}`}>
              {siteContent[step.key] || tx(lang, step.mn, step.en)}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function OrderTrackerModal() {
  const {
    lang,
    nowMs,
    isTrackerOpen,
    setTrackerOpen,
    storeConfig,
    user,
    isAdmin,
    authError,
    signInWithGoogle,
    signOutUser,
    customerOrders,
    guestSessionOrders,
    adminOrders,
  } = useStore();

  const [tab, setTab] = useState<'lookup' | 'history'>('lookup');
  const [igInput, setIgInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResults, setLookupResults] = useState<OrderStatusLookup[]>([]);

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
    setLookupResults([]);

    const cleanPhone = normalizePhone(phoneInput);
    if (!isValidMongolianPhone(cleanPhone)) {
      setLookupError(
        tx(
          lang,
          'Утасны дугаар яг 8 оронтой тоо байх ёстой (Жишээ: 99112233).',
          'Please enter a valid 8-digit phone number (e.g. 99112233).',
        ),
      );
      return;
    }

    const hasIg = igInput.trim().length > 0;
    const cleanIg = hasIg ? normalizeInstagramUsername(igInput) : '';
    if (hasIg && !isValidInstagramUsername(cleanIg)) {
      setLookupError(
        tx(
          lang,
          'Хүчинтэй Instagram хэрэглэгчийн нэр оруулна уу (1–30 латин үсэг, тоо, цэг, доогуур зураас).',
          'Please enter a valid Instagram username (1–30 letters, numbers, dots, or underscores).',
        ),
      );
      return;
    }

    setLookupLoading(true);
    try {
      const fallbackPool = isAdmin ? [...mergedOrders, ...adminOrders] : mergedOrders;
      const results = await lookupOrdersByPhoneRemote(cleanPhone, fallbackPool, lang, cleanIg);
      if (results.length === 0) {
        setLookupError(
          hasIg
            ? tx(
                lang,
                'Энэ утасны дугаар болон Instagram хаягт тохирох захиалга олдсонгүй.',
                'No matching orders were found for that phone number and Instagram username.',
              )
            : tx(
                lang,
                'Энэ утасны дугаарт бүртгэлтэй захиалга олдсонгүй.',
                'No orders found for this phone number.',
              ),
        );
      } else {
        setLookupResults(results);
      }
    } catch (err: unknown) {
      setLookupError(
        err instanceof Error ? err.message : tx(lang, 'Хайлт хийхэд алдаа гарлаа.', 'Order lookup failed.'),
      );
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
      setEditMessage(tx(lang, 'Шилжүүлгийн мэдээлэл шинэчлэгдлээ.', 'Transfer details updated.'));
    } catch (err: unknown) {
      setEditMessage(
        err instanceof Error ? err.message : tx(lang, 'Шинэчлэхэд алдаа гарлаа.', 'Could not update transfer details.'),
      );
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040406]/80 backdrop-blur-sm p-0 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracker-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) setTrackerOpen(false);
      }}
    >
      <div className="y2k-space-panel border border-white/15 w-full max-w-2xl max-h-[100dvh] sm:max-h-[90vh] overflow-y-auto text-[#F5F6FA]">
        <div className="sticky top-0 z-10 px-6 py-4 bg-[#07070B]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 id="tracker-heading" className="font-display text-2xl font-bold text-[#FFFFFF]">
              {tx(lang, 'Захиалга шалгах', 'Track Order')}
            </h2>
            <p className="text-xs text-[#9D9FAA]">
              {tx(
                lang,
                'Утасны дугаараараа эсвэл Google бүртгэлээрээ захиалгын явцаа шалгана уу.',
                'Check order status with your phone number or signed-in Google account.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTrackerOpen(false)}
            aria-label={tx(lang, 'Захиалга шалгах цонх хаах', 'Close order tracker')}
            className="p-2 text-[#F5F6FA] hover:bg-white/10 border border-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 flex items-center gap-1 border-b border-white/10" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lookup'}
            onClick={() => setTab('lookup')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'lookup'
                ? 'border-[#FF4D5A] text-[#FFFFFF]'
                : 'border-transparent text-[#9D9FAA] hover:text-[#FFFFFF]'
            }`}
          >
            {tx(lang, 'Дугаараар хайх', 'Order Lookup')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            onClick={() => setTab('history')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'history'
                ? 'border-[#FF4D5A] text-[#FFFFFF]'
                : 'border-transparent text-[#9D9FAA] hover:text-[#FFFFFF]'
            }`}
          >
            {tx(lang, 'Миний захиалга', 'My Orders')} ({mergedOrders.length})
          </button>
        </div>

        <div className="p-6 flex flex-col gap-6">
          {tab === 'lookup' ? (
            <>
              <form onSubmit={handleLookupSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 flex flex-col gap-1">
                  <label htmlFor="trk-phone" className="text-xs font-semibold text-[#FFFFFF]">
                    {tx(lang, 'Утасны дугаар (8 оронтой) *', 'Phone Number (8 digits) *')}
                  </label>
                  <input
                    id="trk-phone"
                    type="tel"
                    required
                    maxLength={14}
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="99112233"
                    className="px-3 py-2.5 bg-[#040407] border border-white/15 font-mono text-xs text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FF4D5A]"
                  />
                </div>
                <div className="sm:col-span-4 flex flex-col gap-1">
                  <label htmlFor="trk-ig" className="text-xs font-semibold text-[#9D9FAA]">
                    {tx(lang, 'Instagram хаяг (заавал биш)', 'Instagram Username (optional)')}
                  </label>
                  <div className="flex items-center bg-[#040407] border border-white/15 focus-within:border-[#FF4D5A]">
                    <span className="pl-3 pr-1 font-mono text-xs text-[#7D7F8E] select-none">@</span>
                    <input
                      id="trk-ig"
                      type="text"
                      maxLength={31}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={igInput}
                      onChange={(e) => setIgInput(e.target.value)}
                      placeholder={tx(lang, 'хэрэглэгчийн_нэр', 'username')}
                      className="w-full py-2.5 pr-3 bg-transparent font-mono text-xs text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="sm:col-span-3 flex items-end">
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="w-full py-2.5 px-4 y2k-chrome-btn text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    {lookupLoading
                      ? tx(lang, 'Шалгаж байна...', 'Checking...')
                      : tx(lang, 'Төлөв шалгах', 'Check Status')}
                  </button>
                </div>
              </form>

              {lookupError && (
                <p role="alert" className="text-xs font-medium text-[#FF6B78]">
                  {lookupError}
                </p>
              )}

              {lookupResults.length > 0 && (
                <div className="flex flex-col gap-4">
                  {lookupResults.map((item) => (
                    <div
                      key={item.orderId || item.orderNumber}
                      className="bg-[#06060A] border border-white/15 p-5 flex flex-col gap-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-mono text-[#9D9FAA]">
                            {tx(lang, 'Захиалгын код', 'Order Code')}
                          </p>
                          <p className="font-mono text-lg font-semibold text-[#FFFFFF]">
                            {item.orderNumber}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] font-mono text-[#9D9FAA]">
                            {tx(lang, 'Нийт дүн', 'Total')}
                          </p>
                          <p className="font-mono text-base font-semibold text-[#FFFFFF] tabular-nums">
                            {formatMnt(item.total)}
                          </p>
                        </div>
                      </div>

                      <StatusProgression
                        status={item.status}
                        siteContent={storeConfig.siteContent}
                        lang={lang}
                      />

                      {item.status === 'pending_verification' && item.expiresAtMs && (
                        <div
                          className={`p-3 border text-xs flex items-center gap-2 ${
                            item.expiresAtMs <= nowMs
                              ? 'bg-[#1C0F12] border-[#FF4D5E]/40 text-[#FF8590]'
                              : 'bg-[#090A0F] border-white/12 text-[#C8CAD6]'
                          }`}
                        >
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>
                            {item.expiresAtMs <= nowMs
                              ? tx(
                                  lang,
                                  'Бараа хадгалах хугацаа дууссан байна.',
                                  'Payment reservation window has expired.',
                                )
                              : tx(
                                  lang,
                                  `Бараа хадгалах хугацаа: ${formatLocalizedDateTime(item.expiresAtMs, lang)} хүртэл`,
                                  `Stock reserved until ${formatLocalizedDateTime(item.expiresAtMs, lang)}`,
                                )}
                          </span>
                        </div>
                      )}

                      <div className="pt-3 border-t border-[#1E1E29] flex flex-col gap-1.5">
                        <p className="text-xs font-semibold text-[#F2F3F7]">
                          {tx(lang, 'Бараа', 'Items')} ({item.itemsCount})
                        </p>
                        <ul className="text-xs text-[#C8C9D4] flex flex-col gap-1">
                          {item.itemsSummary.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                        <p className="mt-2 text-[11px] font-mono text-[#6B6C7A]">
                          {tx(lang, 'Сүүлд шинэчлэгдсэн', 'Last updated')}:{' '}
                          {formatLocalizedDateTime(item.updatedAtMs, lang)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Google Auth Panel */}
              <div className="p-4 bg-[#09090D] border border-[#232330] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {user ? (
                  <>
                    <div className="text-xs">
                      <p className="font-semibold text-[#F2F3F7]">{user.displayName || user.email}</p>
                      <p className="font-mono text-[#9899A6]">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#282936] bg-[#12121A] text-xs font-medium text-[#F2F3F7] hover:border-[#F2F3F7] cursor-pointer self-start sm:self-auto"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{tx(lang, 'Гарах', 'Sign Out')}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-[#9899A6]">
                      {tx(
                        lang,
                        'Бүртгэлтэй бүх захиалгаа синк хийж харах бол Google хаягаар нэвтэрнэ үү.',
                        'Sign in with Google to view all orders synced to your account.',
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 y2k-chrome-btn text-xs font-bold cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{tx(lang, 'Google-ээр нэвтрэх', 'Sign in with Google')}</span>
                    </button>
                  </>
                )}
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3 bg-[#1C0F12] border border-[#FF4D5E]/40 text-xs text-[#FF8590]"
                >
                  {authError}
                </div>
              )}

              {editMessage && (
                <p className="text-xs font-medium text-[#FFFFFF]">{editMessage}</p>
              )}

              {/* Phone Filter */}
              {mergedOrders.length > 0 && (
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B6C7A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phoneFilter}
                    onChange={(e) => setPhoneFilter(e.target.value)}
                    placeholder={tx(
                      lang,
                      'Утасны дугаараар шүүх (Жишээ: 99112233)',
                      'Filter by phone number (e.g. 99112233)',
                    )}
                    aria-label={tx(lang, 'Утасны дугаараар шүүх', 'Filter orders by phone')}
                    className="w-full pl-9 pr-3 py-2 bg-[#040407] border border-white/15 font-mono text-xs text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FFFFFF]"
                  />
                </div>
              )}

              {filteredHistory.length === 0 ? (
                <div className="py-10 text-center bg-[#06060A] border border-white/12 text-xs text-[#9D9FAA]">
                  {tx(
                    lang,
                    'Энэ сесс болон бүртгэлд захиалга олдсонгүй. Дээрх "Дугаараар хайх" хэсгээс утасны дугаараараа шалгана уу.',
                    'No orders found for this session or account. Use "Order Lookup" above with your phone number.',
                  )}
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
                        className="bg-[#06060A] border border-white/12 p-4 flex flex-col gap-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-mono text-sm font-semibold text-[#FFFFFF]">
                              {order.orderNumber}
                            </p>
                            <p className="text-[11px] text-[#9D9FAA] font-mono">
                              {formatLocalizedDateTime(order.createdAtMs, lang)} · {order.customerPhone}
                            </p>
                          </div>
                          <span className="font-mono text-sm font-semibold text-[#FFFFFF] tabular-nums">
                            {formatMnt(order.total)}
                          </span>
                        </div>

                        <StatusProgression
                          status={order.status}
                          siteContent={storeConfig.siteContent}
                          lang={lang}
                        />

                        {order.status === 'pending_verification' && order.expiresAtMs && (
                          <div
                            className={`px-3 py-2 border text-[11px] flex items-center gap-2 ${
                              order.expiresAtMs <= nowMs
                                ? 'bg-[#1C0F12] border-[#FF4D5E]/40 text-[#FF8590]'
                                : 'bg-[#090A0F] border-white/10 text-[#C8CAD6]'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {order.expiresAtMs <= nowMs
                                ? tx(
                                    lang,
                                    'Бараа хадгалах хугацаа дууссан.',
                                    'Reservation deadline expired.',
                                  )
                                : tx(
                                    lang,
                                    `Хадгалах хугацаа: ${formatLocalizedDateTime(order.expiresAtMs, lang)}`,
                                    `Reserved until ${formatLocalizedDateTime(order.expiresAtMs, lang)}`,
                                  )}
                            </span>
                          </div>
                        )}

                        <div className="text-xs text-[#C8CAD6] flex flex-col gap-1">
                          {order.items.map((item, idx) => (
                            <p key={idx}>
                              {item.quantity}x {localizeSeedText(item.name, lang)} ({item.size}) —{' '}
                              <span className="font-mono text-[#FFFFFF]">{formatMnt(item.unitPrice)}</span>
                            </p>
                          ))}
                        </div>

                        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9D9FAA]">
                          <span>
                            {tx(lang, 'Шилжүүлэг', 'Transfer')}: {order.senderBankName} / {order.senderAccountName} (
                            {order.bankTransferRef})
                          </span>
                          {canOwnerEdit && !isEditing && (
                            <button
                              type="button"
                              onClick={() => startEditTransfer(order)}
                              className="inline-flex items-center gap-1 text-[#FFFFFF] font-medium hover:underline cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{tx(lang, 'Шилжүүлэг засах', 'Edit Transfer Info')}</span>
                            </button>
                          )}
                        </div>

                        {isEditing && (
                          <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <select
                              value={editBank}
                              onChange={(e) => setEditBank(e.target.value)}
                              className="px-2.5 py-2 bg-[#040407] border border-white/15 text-xs text-[#FFFFFF]"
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
                              placeholder={tx(lang, 'Шилжүүлэгчийн дансны нэр', 'Sender Account Name')}
                              className="px-2.5 py-2 bg-[#040407] border border-white/15 text-xs text-[#FFFFFF]"
                            />
                            <input
                              type="text"
                              value={editRef}
                              onChange={(e) => setEditRef(e.target.value)}
                              placeholder={tx(lang, 'Гүйлгээний утга / код', 'Transfer Reference')}
                              className="px-2.5 py-2 bg-[#040407] border border-white/15 font-mono text-xs text-[#FFFFFF]"
                            />
                            <input
                              type="text"
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                              placeholder={tx(lang, 'Нэмэлт тэмдэглэл', 'Transfer Note')}
                              className="px-2.5 py-2 bg-[#040407] border border-white/15 text-xs text-[#FFFFFF]"
                            />
                            <div className="sm:col-span-2 flex items-center gap-2">
                              <button
                                type="button"
                                disabled={editSaving}
                                onClick={() => void handleSaveTransfer(order.id)}
                                className="px-3.5 py-1.5 y2k-chrome-btn text-xs font-bold cursor-pointer"
                              >
                                {editSaving
                                  ? tx(lang, 'Хадгалж байна...', 'Saving...')
                                  : tx(lang, 'Өөрчлөлт хадгалах', 'Save Changes')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingOrderId(null)}
                                className="px-3.5 py-1.5 border border-white/20 text-xs text-[#F5F6FA] cursor-pointer"
                              >
                                {tx(lang, 'Болих', 'Cancel')}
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
