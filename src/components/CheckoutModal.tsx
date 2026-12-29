import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Clock, Copy, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  MONGOLIA_REGIONS,
  MONGOLIAN_BANKS,
  OTHER_BANK_VALUE,
} from '../data/mongoliaLocations';
import { createBankTransferOrder, fetchPromoUsageSnapshot } from '../lib/firestoreService';
import type { Order } from '../types/vesquex';
import {
  calculateCheckoutTotals,
  formatMnt,
  formatShippingAddress,
  isValidInstagramUsername,
  isValidMongolianPhone,
  normalizeInstagramUsername,
  normalizePhone,
  validateAndApplyPromo,
} from '../utils/commerce';
import { formatLocalizedDateTime, localizeSeedText, tx } from '../utils/i18n';

export function CheckoutModal() {
  const {
    lang,
    isCheckoutOpen,
    setCheckoutOpen,
    setTrackerOpen,
    cart,
    cartSubtotal,
    cartNotices,
    blockedCartKeys,
    products,
    storeConfig,
    user,
    clearCart,
    addGuestSessionOrder,
  } = useStore();

  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [instagramUsername, setInstagramUsername] = useState('');

  // Structured Mongolian Address
  const [regionId, setRegionId] = useState(MONGOLIA_REGIONS[0].id);
  const [subdivisionName, setSubdivisionName] = useState(
    MONGOLIA_REGIONS[0].subdivisions[0].name,
  );
  const [unitName, setUnitName] = useState(MONGOLIA_REGIONS[0].subdivisions[0].units[0]);
  const [building, setBuilding] = useState('');
  const [apartment, setApartment] = useState('');
  const [extraNote, setExtraNote] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Bank Transfer
  const [selectedBank, setSelectedBank] = useState(MONGOLIAN_BANKS[0]);
  const [customBankName, setCustomBankName] = useState('');
  const [senderAccountName, setSenderAccountName] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [memoConfirmed, setMemoConfirmed] = useState(false);

  // Promo code
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | undefined>(undefined);
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  const currentRegion = useMemo(
    () => MONGOLIA_REGIONS.find((r) => r.id === regionId) || MONGOLIA_REGIONS[0],
    [regionId],
  );

  const currentSubdivision = useMemo(
    () =>
      currentRegion.subdivisions.find((s) => s.name === subdivisionName) ||
      currentRegion.subdivisions[0],
    [currentRegion, subdivisionName],
  );

  const totals = useMemo(
    () => calculateCheckoutTotals(cartSubtotal, appliedDiscount, storeConfig),
    [cartSubtotal, appliedDiscount, storeConfig],
  );

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
    if (user?.email && !customerEmail) {
      setCustomerEmail(user.email);
    }
  }, [user, customerName, customerEmail]);

  const [promoChecking, setPromoChecking] = useState(false);

  useEffect(() => {
    if (isCheckoutOpen && !receiptOrder) {
      setFormError(null);
    }
  }, [isCheckoutOpen, receiptOrder]);

  // Automatically re-evaluate an applied promo when cart subtotal, config, or customer contact changes
  useEffect(() => {
    if (!appliedPromoCode || !isCheckoutOpen || receiptOrder) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const snap = await fetchPromoUsageSnapshot(appliedPromoCode, customerPhone, customerEmail);
      if (cancelled) return;
      const res = validateAndApplyPromo(
        appliedPromoCode,
        cartSubtotal,
        storeConfig.promoCodes,
        lang,
        snap,
      );
      if (!res.valid) {
        setAppliedPromoCode(undefined);
        setAppliedDiscount(0);
        setPromoFeedback({ ok: false, text: res.message });
      } else {
        setAppliedDiscount(res.discountAmount);
        setPromoFeedback({ ok: true, text: res.message });
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    appliedPromoCode,
    cartSubtotal,
    storeConfig.promoCodes,
    customerPhone,
    customerEmail,
    lang,
    isCheckoutOpen,
    receiptOrder,
  ]);

  if (!isCheckoutOpen) return null;

  const suggestedMemo = `${customerName.trim() || tx(lang, 'Нэр', 'Name')} ${normalizePhone(customerPhone) || '99000000'}`;
  const reservationHours = storeConfig.reservationWindowHours ?? 24;
  const hasBlockedItems = blockedCartKeys.length > 0;

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleRegionChange = (nextId: string) => {
    setRegionId(nextId);
    const nextReg = MONGOLIA_REGIONS.find((r) => r.id === nextId) || MONGOLIA_REGIONS[0];
    setSubdivisionName(nextReg.subdivisions[0].name);
    setUnitName(nextReg.subdivisions[0].units[0]);
  };

  const handleSubdivisionChange = (nextSub: string) => {
    setSubdivisionName(nextSub);
    const sub =
      currentRegion.subdivisions.find((s) => s.name === nextSub) || currentRegion.subdivisions[0];
    setUnitName(sub.units[0]);
  };

  const handleApplyPromo = async () => {
    setPromoChecking(true);
    try {
      const snap = await fetchPromoUsageSnapshot(promoInput, customerPhone, customerEmail);
      const res = validateAndApplyPromo(promoInput, cartSubtotal, storeConfig.promoCodes, lang, snap);
      if (!res.valid) {
        setAppliedPromoCode(undefined);
        setAppliedDiscount(0);
        setPromoFeedback({ ok: false, text: res.message });
        return;
      }
      setAppliedPromoCode(res.code);
      setAppliedDiscount(res.discountAmount);
      setPromoFeedback({ ok: true, text: res.message });
    } finally {
      setPromoChecking(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (cart.length === 0) {
      setFormError(tx(lang, 'Таны сагс хоосон байна.', 'Your bag is empty.'));
      return;
    }
    if (hasBlockedItems) {
      setFormError(
        tx(
          lang,
          'Дууссан эсвэл захиалах боломжгүй барааг сагснаас хассаны дараа үргэлжлүүлнэ үү.',
          'Please remove unavailable or sold-out items from your bag before submitting.',
        ),
      );
      return;
    }

    const cleanName = customerName.trim();
    const cleanEmail = customerEmail.trim();
    const cleanPhone = normalizePhone(customerPhone);
    const hasInstagram = instagramUsername.trim().length > 0;
    const cleanInstagram = hasInstagram ? normalizeInstagramUsername(instagramUsername) : '';
    const resolvedBank =
      selectedBank === OTHER_BANK_VALUE ? customBankName.trim() : selectedBank.trim();
    const cleanSenderAccount = senderAccountName.trim();
    const formattedAddress = formatShippingAddress({
      region: currentRegion.name,
      subdivision: currentSubdivision.name,
      unit: unitName,
      building,
      apartment,
      extraNote,
    });

    if (cleanName.length < 2 || cleanName.length > 100) {
      setFormError(
        tx(
          lang,
          'Захиалагчийн нэр 2–100 тэмдэгт байх ёстой.',
          'Customer name must be 2–100 characters.',
        ),
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError(tx(lang, 'Хүчинтэй и-мэйл хаяг оруулна уу.', 'Please enter a valid email address.'));
      return;
    }
    if (!isValidMongolianPhone(cleanPhone)) {
      setFormError(
        tx(
          lang,
          'Утасны дугаар яг 8 оронтой тоо байх ёстой (Жишээ: 99112233).',
          'Phone number must be exactly 8 Mongolian digits (e.g. 99112233).',
        ),
      );
      return;
    }
    if (hasInstagram && !isValidInstagramUsername(cleanInstagram)) {
      setFormError(
        tx(
          lang,
          'Хүчинтэй Instagram хэрэглэгчийн нэр оруулна уу (1–30 латин үсэг, тоо, цэг, доогуур зураас).',
          'Please enter a valid Instagram username (1–30 letters, numbers, dots, or underscores).',
        ),
      );
      return;
    }
    if (!building.trim() || formattedAddress.length < 5) {
      setFormError(
        tx(
          lang,
          'Хүргэлтийн хаягийн байр/гудамж мэдээллийг бүрэн оруулна уу.',
          'Please enter a complete street or building address.',
        ),
      );
      return;
    }
    if (resolvedBank.length < 2) {
      setFormError(
        tx(
          lang,
          'Шилжүүлэг хийсэн банк эсвэл цахим хэтэвчийн нэрийг оруулна уу.',
          'Please enter the bank or wallet name you transferred from.',
        ),
      );
      return;
    }
    if (cleanSenderAccount.length < 2) {
      setFormError(
        tx(
          lang,
          'Шилжүүлэг хийсэн данс эзэмшигчийн нэрийг оруулна уу.',
          'Please enter the sender account holder name.',
        ),
      );
      return;
    }
    if (!memoConfirmed) {
      setFormError(
        tx(
          lang,
          'Гүйлгээний утга дээр Нэр + Утасны дугаар бичсэн гэдгээ баталгаажуулна уу.',
          'Please confirm you included your Full Name + Phone Number in the transfer memo.',
        ),
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createBankTransferOrder({
        user,
        customerName: cleanName,
        customerEmail: cleanEmail,
        customerPhone: cleanPhone,
        instagramUsername: cleanInstagram || undefined,
        shippingAddress: formattedAddress,
        city: currentRegion.name,
        postalCode: postalCode.trim() || '00000',
        items: cart.map((c) => ({
          productId: c.productId,
          sku: c.sku,
          name: c.name,
          category: c.category,
          size: c.size,
          ...(c.color ? { color: c.color } : {}),
          unitPrice: c.unitPrice,
          quantity: c.quantity,
        })),
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount > 0 ? totals.discountAmount : undefined,
        promoCode: appliedPromoCode,
        shippingFee: totals.shippingFee,
        total: totals.total,
        bankTransferRef: `${cleanName} ${cleanPhone}`,
        senderBankName: resolvedBank,
        senderAccountName: cleanSenderAccount,
        transferNote: transferNote.trim() || undefined,
        liveProducts: products,
        storeConfig,
        lang,
      });

      clearCart();
      if (!user || !user.emailVerified) {
        addGuestSessionOrder(created);
      }
      setReceiptOrder(created);
    } catch (err: unknown) {
      let msg = tx(lang, 'Захиалга үүсгэхэд алдаа гарлаа.', 'Could not place order.');
      if (err instanceof Error && err.message) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          msg = parsed?.error
            ? `${tx(lang, 'Захиалга хадгалахад алдаа гарлаа', 'Order error')}: ${parsed.error}`
            : err.message;
        } catch {
          msg = err.message;
        }
      }
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setReceiptOrder(null);
    setFormError(null);
    setCheckoutOpen(false);
  };

  const unitFieldLabel =
    lang === 'en'
      ? currentSubdivision.unitsLabel === 'Хороо'
        ? 'Khoroo'
        : currentSubdivision.unitsLabel === 'Баг'
          ? 'Bag'
          : 'Unit'
      : currentSubdivision.unitsLabel;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040406]/80 backdrop-blur-sm p-0 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-heading"
    >
      <div className="relative y2k-space-panel border border-white/15 w-full max-w-[1060px] max-h-[100dvh] sm:max-h-[92vh] overflow-y-auto text-[#F5F6FA]">
        <div className="sticky top-0 z-20 px-6 py-4 bg-[#07070B]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 id="checkout-heading" className="font-display text-2xl font-bold text-[#FFFFFF]">
              {receiptOrder
                ? tx(lang, 'Захиалга бүртгэгдлээ', 'Order Submitted')
                : tx(lang, 'Банкны шилжүүлгээр захиалах', 'Bank Transfer Checkout')}
            </h2>
            <p className="text-xs text-[#9D9FAA]">
              {receiptOrder
                ? tx(
                    lang,
                    'Баталгаажилт болон хүргэлтийг аль ч төхөөрөмжөөс утасны дугаараараа шалгах боломжтой.',
                    'Check verification and shipping progress from any device using your phone number.',
                  )
                : tx(
                    lang,
                    'Монгол дахь хүргэлтийн хаяг болон банкны шилжүүлгийн мэдээллээ бөглөнө үү.',
                    'Complete your Mongolian delivery details and confirm your bank transfer reference.',
                  )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={tx(lang, 'Захиалгын цонх хаах', 'Close checkout')}
            className="p-2 text-[#F5F6FA] hover:bg-white/10 border border-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Post-Submission Receipt View */}
        {receiptOrder ? (
          <div className="p-6 sm:p-10 max-w-2xl mx-auto flex flex-col gap-6">
            <div className="p-6 bg-[#06060A] border border-white/15">
              <p className="text-xs font-mono text-[#9D9FAA]">
                {tx(lang, 'Захиалгын дугаар', 'Order Number')}
              </p>
              <div className="mt-1 flex items-center justify-between gap-4">
                <p
                  data-testid="receipt-order-number"
                  className="font-mono text-2xl sm:text-3xl font-semibold text-[#FFFFFF] tracking-tight"
                >
                  {receiptOrder.orderNumber}
                </p>
                <button
                  type="button"
                  onClick={() => copyText('orderNumber', receiptOrder.orderNumber)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/20 bg-white/[0.04] text-xs font-medium text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
                >
                  {copiedKey === 'orderNumber' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#34D399]" />
                      <span>{tx(lang, 'Хуулагдлаа', 'Copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{tx(lang, 'Хуулах', 'Copy')}</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-3 text-sm text-[#C8CAD6]">
                {tx(lang, 'Төлөв', 'Status')}:{' '}
                <strong className="text-[#FFFFFF]">
                  {storeConfig.siteContent.statusPendingLabel ||
                    tx(lang, 'Шилжүүлэг шалгаж байна', 'Pending Verification')}
                </strong>
              </p>
              {receiptOrder.expiresAtMs && (
                <div className="mt-3 px-3 py-2 bg-[#0B0C12] border border-white/12 text-xs text-[#C8CAD6] inline-flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#FF6B74] shrink-0" />
                  <span>
                    {tx(
                      lang,
                      `Үлдэгдэл хадгалах хугацаа: ${formatLocalizedDateTime(receiptOrder.expiresAtMs, lang)} хүртэл`,
                      `Stock reserved until ${formatLocalizedDateTime(receiptOrder.expiresAtMs, lang)}`,
                    )}
                  </span>
                </div>
              )}
              <p className="mt-2 text-xs text-[#9D9FAA] leading-relaxed">
                {lang === 'mn' ? (
                  <>
                    Та ямар ч төхөөрөмжөөс <strong className="text-[#FFFFFF]">Захиалга шалгах</strong> хэсэгт зөвхөн{' '}
                    <span className="font-mono text-[#FFFFFF]">{receiptOrder.customerPhone}</span> утасны дугаараа
                    оруулж (захиалгын дугааргүй байсан ч) баталгаажилт болон хүргэлтийн явцаа шалгах боломжтой.
                  </>
                ) : (
                  <>
                    Enter your phone number{' '}
                    <span className="font-mono text-[#FFFFFF]">{receiptOrder.customerPhone}</span> inside{' '}
                    <strong className="text-[#FFFFFF]">Track Order</strong> on any device (no order number required) to follow payment verification and dispatch.
                  </>
                )}
              </p>
            </div>

            <div className="p-6 bg-[#06060A] border border-white/15 flex flex-col gap-3 text-sm">
              <p className="font-semibold text-[#FFFFFF]">
                {tx(lang, 'Захиалгын дэлгэрэнгүй', 'Order Summary')}
              </p>
              {receiptOrder.items.map((item) => (
                <div
                  key={`${item.productId}-${item.size}-${item.color || ''}`}
                  className="flex items-center justify-between text-xs text-[#C8CAD6]"
                >
                  <span>
                    {item.quantity}x {localizeSeedText(item.name, lang)} (
                    {item.color ? `${item.color} / ${item.size}` : item.size})
                  </span>
                  <span className="font-mono tabular-nums text-[#FFFFFF]">
                    {formatMnt(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
              <div className="pt-3 border-t border-white/10 flex items-center justify-between font-semibold text-[#FFFFFF]">
                <span>
                  {tx(lang, 'Нийт дүн', 'Total')} ({receiptOrder.senderBankName})
                </span>
                <span className="font-mono tabular-nums text-[#FFFFFF]">{formatMnt(receiptOrder.total)}</span>
              </div>
              <p className="text-xs text-[#9D9FAA]">
                {tx(lang, 'Хүргэлтийн хаяг', 'Delivery Address')}: {receiptOrder.shippingAddress}
              </p>
              {receiptOrder.instagramUsername && (
                <p className="text-xs text-[#9D9FAA]">
                  Instagram:{' '}
                  <span className="font-mono text-[#FFFFFF]">@{receiptOrder.instagramUsername}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  setTrackerOpen(true);
                }}
                className="y2k-chamfer y2k-chrome-btn px-5 py-2.5 text-sm font-bold cursor-pointer"
              >
                {tx(lang, 'Захиалга шалгах', 'Track Order')}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2.5 border border-white/20 bg-white/[0.04] text-sm font-medium text-[#FFFFFF] hover:border-[#FFFFFF] cursor-pointer"
              >
                {tx(lang, 'Дэлгүүр лүү буцах', 'Return to Store')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Customer, Address & Bank Transfer Form */}
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col gap-6 border-b lg:border-b-0 lg:border-r border-[#1E1E29]">
              {cartNotices.length > 0 && (
                <div className="p-3.5 bg-[#1C0F12] border border-[#FF4D5E]/40 text-xs text-[#FF8590] flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 font-semibold text-[#FFB3BA]">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {tx(lang, 'Сагсны мэдээлэл шинэчлэгдлээ', 'Your bag was updated')}
                    </span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    {cartNotices.map((msg, i) => (
                      <li key={i}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 1. Contact Info */}
              <fieldset className="flex flex-col gap-4">
                <legend className="font-display text-lg font-bold text-[#F2F3F7] mb-1">
                  {tx(lang, '01. Холбоо барих мэдээлэл', '01. Contact Information')}
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-name" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Овог, нэр *', 'Full Name *')}
                    </label>
                    <input
                      id="co-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={tx(lang, 'Бат-Эрдэнэ', 'Bat-Erdene')}
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-phone" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Утасны дугаар (8 оронтой) *', 'Phone Number (8 digits) *')}
                    </label>
                    <input
                      id="co-phone"
                      type="tel"
                      required
                      maxLength={14}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="99112233"
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] font-mono text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-email" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'И-мэйл хаяг *', 'Email Address *')}
                    </label>
                    <input
                      id="co-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="name@example.mn"
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-instagram" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Instagram хаяг (заавал биш)', 'Instagram Username (optional)')}
                    </label>
                    <div className="flex items-center bg-[#070709] border border-[#232330] focus-within:border-[#FFFFFF]">
                      <span className="pl-3 pr-1 font-mono text-sm text-[#7D7F8E] select-none">@</span>
                      <input
                        id="co-instagram"
                        type="text"
                        maxLength={31}
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={instagramUsername}
                        onChange={(e) => setInstagramUsername(e.target.value)}
                        placeholder={tx(lang, 'хэрэглэгчийн_нэр', 'username')}
                        className="w-full py-2.5 pr-3 bg-transparent font-mono text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </fieldset>

              {/* 2. Structured Mongolian Delivery Address */}
              <fieldset className="flex flex-col gap-4 pt-4 border-t border-[#1E1E29]">
                <legend className="font-display text-lg font-bold text-[#F2F3F7] mb-1">
                  {tx(lang, '02. Хүргэлтийн хаяг', '02. Delivery Address')}
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-region" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Хот / Аймаг *', 'City / Aimag *')}
                    </label>
                    <select
                      id="co-region"
                      value={regionId}
                      onChange={(e) => handleRegionChange(e.target.value)}
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                    >
                      {MONGOLIA_REGIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-sub" className="text-xs font-semibold text-[#F2F3F7]">
                      {currentRegion.isCapital
                        ? tx(lang, 'Дүүрэг *', 'District *')
                        : tx(lang, 'Сум *', 'Soum *')}
                    </label>
                    <select
                      id="co-sub"
                      value={currentSubdivision.name}
                      onChange={(e) => handleSubdivisionChange(e.target.value)}
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                    >
                      {currentRegion.subdivisions.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-unit" className="text-xs font-semibold text-[#F2F3F7]">
                      {unitFieldLabel} *
                    </label>
                    <select
                      id="co-unit"
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                    >
                      {currentSubdivision.units.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-building" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Байр / Гудамж *', 'Building / Street *')}
                    </label>
                    <input
                      id="co-building"
                      type="text"
                      required
                      value={building}
                      onChange={(e) => setBuilding(e.target.value)}
                      placeholder={tx(lang, '45-р байр', 'Building 45')}
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-apt" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Тоот / Хаалга', 'Apartment / Unit')}
                    </label>
                    <input
                      id="co-apt"
                      type="text"
                      value={apartment}
                      onChange={(e) => setApartment(e.target.value)}
                      placeholder="12"
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-postal" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Шуудангийн код (Заавал биш)', 'Postal Code (Optional)')}
                    </label>
                    <input
                      id="co-postal"
                      type="text"
                      maxLength={24}
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="14200"
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] font-mono text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="co-note" className="text-xs font-semibold text-[#F2F3F7]">
                    {tx(lang, 'Нэмэлт тайлбар (Орцны код, чиглэл)', 'Delivery Note (Entrance code, landmark)')}
                  </label>
                  <input
                    id="co-note"
                    type="text"
                    maxLength={140}
                    value={extraNote}
                    onChange={(e) => setExtraNote(e.target.value)}
                    placeholder={tx(lang, '2-р орц, код #4820', 'Entrance 2, door code #4820')}
                    className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                  />
                </div>
              </fieldset>

              {/* 3. Bank Transfer Sender Info */}
              <fieldset className="flex flex-col gap-4 pt-4 border-t border-[#1E1E29]">
                <legend className="font-display text-lg font-bold text-[#F2F3F7] mb-1">
                  {tx(lang, '03. Банкны шилжүүлэг баталгаажуулах', '03. Bank Transfer Verification')}
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-bank" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Шилжүүлэг хийсэн банк *', 'Sender Bank / Wallet *')}
                    </label>
                    <select
                      id="co-bank"
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] focus:outline-none focus:border-[#FFFFFF]"
                    >
                      {MONGOLIAN_BANKS.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                      <option value={OTHER_BANK_VALUE}>
                        {tx(lang, 'Бусад банк / Цахим хэтэвч', 'Other Bank / Wallet')}
                      </option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-sender-name" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Шилжүүлэгчийн дансны нэр *', 'Sender Account Holder *')}
                    </label>
                    <input
                      id="co-sender-name"
                      type="text"
                      required
                      value={senderAccountName}
                      onChange={(e) => setSenderAccountName(e.target.value)}
                      placeholder={tx(lang, 'Бат-Эрдэнэ Дорж', 'Bat-Erdene Dorj')}
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                </div>

                {selectedBank === OTHER_BANK_VALUE && (
                  <div className="flex flex-col gap-1">
                    <label htmlFor="co-custom-bank" className="text-xs font-semibold text-[#F2F3F7]">
                      {tx(lang, 'Банк / Хэтэвчийн нэр *', 'Bank / Wallet Name *')}
                    </label>
                    <input
                      id="co-custom-bank"
                      type="text"
                      required
                      value={customBankName}
                      onChange={(e) => setCustomBankName(e.target.value)}
                      placeholder="SocialPay / QPay / MonPay"
                      className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <label htmlFor="co-transfer-note" className="text-xs font-semibold text-[#F2F3F7]">
                    {tx(lang, 'Нэмэлт тэмдэглэл (Заавал биш)', 'Transfer Note (Optional)')}
                  </label>
                  <input
                    id="co-transfer-note"
                    type="text"
                    maxLength={300}
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder={tx(
                      lang,
                      'Шаардлагатай бол гүйлгээний нэмэлт мэдээлэл',
                      'Any additional transfer details if needed',
                    )}
                    className="px-3 py-2.5 bg-[#070709] border border-[#232330] text-sm text-[#F2F3F7] placeholder:text-[#5B5C6B] focus:outline-none focus:border-[#FFFFFF]"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#C8CAD6] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={memoConfirmed}
                    onChange={(e) => setMemoConfirmed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#FF4D5A] cursor-pointer"
                  />
                  <span>
                    {lang === 'mn' ? (
                      <>
                        Гүйлгээний утга дээр өөрийн <strong className="text-[#FFFFFF]">Нэр + 8 оронтой утасны дугаар</strong> (
                        <span className="font-mono text-[#FF6B74]">{suggestedMemo}</span>) бичсэн гэдгээ баталгаажуулж байна.
                      </>
                    ) : (
                      <>
                        I confirm I included my <strong className="text-[#FFFFFF]">Full Name + 8-digit phone number</strong> (
                        <span className="font-mono text-[#FF6B74]">{suggestedMemo}</span>) in the bank transfer memo.
                      </>
                    )}
                  </span>
                </label>
              </fieldset>

              {formError && (
                <div
                  role="alert"
                  className="p-3 bg-[#1C0F12] border border-[#FF4D5E]/40 text-xs font-medium text-[#FF8590]"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center gap-2 text-[11px] text-[#9D9FAA]">
                <Clock className="w-3.5 h-3.5 text-[#FF6B74] shrink-0" />
                <span>
                  {tx(
                    lang,
                    `Захиалга илгээснээр барааны үлдэгдэл ${reservationHours} цагийн турш таны нэр дээр хадгалагдана.`,
                    `Items are reserved exclusively for ${reservationHours} hours upon order submission.`,
                  )}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || hasBlockedItems || cart.length > 10}
                className="y2k-chamfer y2k-chrome-btn w-full py-3.5 px-6 text-sm font-bold disabled:opacity-40 transition-all cursor-pointer"
              >
                {submitting
                  ? tx(lang, 'Захиалга илгээж байна...', 'Submitting order...')
                  : tx(
                      lang,
                      `Захиалга баталгаажуулах · ${formatMnt(totals.total)}`,
                      `Submit Order · ${formatMnt(totals.total)}`,
                    )}
              </button>
            </div>

            {/* Right: Receiving Bank Instructions, Promo Code & Summary */}
            <div className="lg:col-span-5 p-6 sm:p-8 bg-[#06060A] flex flex-col gap-6">
              {/* Receiving Account Info */}
              <div className="bg-[#0B0C12] border border-white/12 p-5 flex flex-col gap-3">
                <p className="text-xs font-mono text-[#9D9FAA] uppercase tracking-wider">
                  {tx(lang, 'Хүлээн авах данс', 'Receiving Account')}
                </p>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-[#9D9FAA]">{tx(lang, 'Банк', 'Bank')}</span>
                  <span className="font-semibold text-[#FFFFFF]">{storeConfig.bankName}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-[#9D9FAA]">{tx(lang, 'Данс эзэмшигч', 'Account Holder')}</span>
                  <button
                    type="button"
                    onClick={() => copyText('holder', storeConfig.accountHolder)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#FFFFFF] hover:opacity-75 cursor-pointer"
                  >
                    <span>{storeConfig.accountHolder}</span>
                    {copiedKey === 'holder' ? (
                      <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#7B7D8C]" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-[#9D9FAA]">{tx(lang, 'Дансны дугаар', 'Account Number')}</span>
                  <button
                    type="button"
                    onClick={() => copyText('acct', storeConfig.accountNumber)}
                    className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#FFFFFF] hover:opacity-75 cursor-pointer"
                  >
                    <span>{storeConfig.accountNumber}</span>
                    {copiedKey === 'acct' ? (
                      <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#7B7D8C]" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-sm pt-2 border-t border-white/10">
                  <span className="text-[#9D9FAA]">{tx(lang, 'Гүйлгээний утга', 'Transfer Memo')}</span>
                  <button
                    type="button"
                    onClick={() => copyText('memo', suggestedMemo)}
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#FF6B74] cursor-pointer"
                  >
                    <span>{suggestedMemo}</span>
                    {copiedKey === 'memo' ? (
                      <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <p className="text-xs text-[#9D9FAA] leading-relaxed pt-1">
                  {storeConfig.transferInstructions}
                </p>
              </div>

              {/* Promo Code */}
              <div className="bg-[#0B0C12] border border-white/12 p-5 flex flex-col gap-2.5">
                <label htmlFor="co-promo" className="text-xs font-semibold text-[#FFFFFF]">
                  {tx(lang, 'Промо код', 'Promo Code')}
                </label>
                <div className="flex gap-2">
                  <input
                    id="co-promo"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="ZYV10"
                    className="flex-1 px-3 py-2 bg-[#040407] border border-white/15 font-mono text-xs uppercase text-[#FFFFFF] placeholder:text-[#686A78] focus:outline-none focus:border-[#FF4D5A]"
                  />
                  <button
                    type="button"
                    disabled={promoChecking}
                    onClick={() => void handleApplyPromo()}
                    className="px-4 py-2 y2k-chrome-btn text-xs font-bold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    {promoChecking ? '...' : tx(lang, 'Хэрэглэх', 'Apply')}
                  </button>
                </div>
                {promoFeedback && (
                  <p
                    className={`text-xs ${
                      promoFeedback.ok ? 'text-[#34D399]' : 'text-[#FF6B78]'
                    }`}
                  >
                    {promoFeedback.text}
                  </p>
                )}
              </div>

              {/* Totals Summary */}
              <div className="bg-[#0B0C12] border border-white/12 p-5 flex flex-col gap-2.5 text-sm">
                <p className="text-xs font-mono text-[#9D9FAA] pb-1">
                  {tx(lang, 'Захиалгын бараа', 'Order Items')} ({cart.reduce((s, i) => s + i.quantity, 0)})
                </p>
                {cart.map((c) => (
                  <div
                    key={`${c.productId}-${c.size}`}
                    className="flex items-center justify-between text-xs text-[#C8CAD6]"
                  >
                    <span className="truncate pr-2">
                      {c.quantity}x {localizeSeedText(c.name, lang)} (
                      {c.color ? `${c.color} / ${c.size}` : c.size})
                    </span>
                    <span className="font-mono tabular-nums text-[#FFFFFF] shrink-0">
                      {formatMnt(c.unitPrice * c.quantity)}
                    </span>
                  </div>
                ))}

                <div className="pt-3 mt-1 border-t border-white/10 flex flex-col gap-1.5 text-xs">
                  <div className="flex justify-between text-[#9D9FAA]">
                    <span>{tx(lang, 'Нийлбэр', 'Subtotal')}</span>
                    <span className="font-mono tabular-nums text-[#FFFFFF]">
                      {formatMnt(totals.subtotal)}
                    </span>
                  </div>
                  {totals.discountAmount > 0 && (
                    <div className="flex justify-between text-[#34D399]">
                      <span>
                        {tx(lang, 'Хөнгөлөлт', 'Discount')} ({appliedPromoCode})
                      </span>
                      <span className="font-mono tabular-nums">
                        -{formatMnt(totals.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#9D9FAA]">
                    <span>{tx(lang, 'Хүргэлт', 'Shipping')}</span>
                    <span className="font-mono tabular-nums text-[#FFFFFF]">
                      {totals.shippingFee === 0
                        ? tx(lang, 'Үнэгүй', 'Free')
                        : formatMnt(totals.shippingFee)}
                    </span>
                  </div>
                  <div className="pt-2 mt-1 border-t border-white/15 flex justify-between text-base font-semibold text-[#FFFFFF]">
                    <span>{tx(lang, 'Шилжүүлэх нийт дүн', 'Total Transfer')}</span>
                    <span className="font-mono tabular-nums text-[#FFFFFF]">
                      {formatMnt(totals.total)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Return Policy */}
              <div className="text-xs text-[#9D9FAA] leading-relaxed">
                <p className="font-semibold text-[#FFFFFF]">
                  {storeConfig.siteContent.returnPolicyTitle ||
                    tx(lang, 'Буцаалт ба солих нөхцөл', 'Return & Exchange Policy')}
                </p>
                <p className="mt-1">{storeConfig.siteContent.returnPolicyBody}</p>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
