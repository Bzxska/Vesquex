import React from 'react';
import { AlertTriangle, ArrowRight, Minus, Package, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  calculateCheckoutTotals,
  formatMnt,
  getCartItemKey,
  getOrderableSizeLimit,
  getSizeStock,
  isSizePreorder,
} from '../utils/commerce';
import { localizeSeedText, tx } from '../utils/i18n';
import { GarmentVisual } from './GarmentVisual';

export function CartDrawer() {
  const {
    lang,
    isCartOpen,
    setCartOpen,
    setCheckoutOpen,
    cart,
    cartSubtotal,
    bundleSummary,
    cartNotices,
    blockedCartKeys,
    clearCartNotices,
    products,
    storeConfig,
    updateCartQuantity,
    removeFromCart,
    setSelectedBundle,
    setSelectedProduct,
    navigate,
  } = useStore();

  if (!isCartOpen) return null;

  const totals = calculateCheckoutTotals(cartSubtotal, bundleSummary.discountAmount, storeConfig);
  const nextPartialBundle = bundleSummary.partialBundles[0] ?? null;
  const totalCount = cart.reduce((s, i) => s + i.quantity, 0);
  const hasBlockedItems = blockedCartKeys.length > 0;
  const exceedsLineLimit = cart.length > 10;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#040406]/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={tx(lang, 'Худалдан авалтын сагс', 'Shopping Bag')}
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false);
      }}
    >
      <div className="w-full max-w-md y2k-space-panel h-full flex flex-col border-l border-white/15">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#FFFFFF]">
              {tx(lang, 'Сагс', 'Bag')}
            </h2>
            <p className="text-xs text-[#9D9FAA] font-mono tabular-nums">
              {tx(lang, `${totalCount} ширхэг`, `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label={tx(lang, 'Сагс хаах', 'Close shopping bag')}
            className="p-2 text-[#F5F6FA] hover:bg-white/10 border border-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart sync / price / stock change notices */}
        {cartNotices.length > 0 && (
          <div className="px-6 py-3 bg-[#1C0F12] border-b border-[#FF4D5E]/40 text-xs text-[#FF8590] flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 font-semibold text-[#FFB3BA]">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {tx(lang, 'Сагсны мэдээлэл шинэчлэгдлээ', 'Your bag was updated')}
                </span>
              </span>
              {!hasBlockedItems && (
                <button
                  type="button"
                  onClick={clearCartNotices}
                  className="text-[11px] underline text-[#FFB3BA] hover:text-white cursor-pointer"
                >
                  {tx(lang, 'Хаах', 'Dismiss')}
                </button>
              )}
            </div>
            <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
              {cartNotices.map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Free shipping indicator */}
        {cart.length > 0 && (
          <div className="px-6 py-3 bg-[#090A0F] border-b border-white/10 text-xs text-[#A2A4B2]">
            {totals.freeShippingRemaining > 0 ? (
              lang === 'mn' ? (
                <span>
                  Үнэгүй хүргэлт авахын тулд{' '}
                  <strong className="font-mono text-[#FFFFFF] tabular-nums">
                    {formatMnt(totals.freeShippingRemaining)}
                  </strong>{' '}
                  нэмж захиалаарай.
                </span>
              ) : (
                <span>
                  Add{' '}
                  <strong className="font-mono text-[#FFFFFF] tabular-nums">
                    {formatMnt(totals.freeShippingRemaining)}
                  </strong>{' '}
                  more for free nationwide shipping.
                </span>
              )
            ) : (
              <span className="font-medium text-[#34D399]">
                {tx(
                  lang,
                  'Энэ захиалга Улаанбаатар болон орон нутгийн үнэгүй хүргэлтэнд багтлаа.',
                  'This order qualifies for free UB & nationwide shipping.',
                )}
              </span>
            )}
          </div>
        )}

        {/* Line items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col divide-y divide-white/10">
          {cart.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center gap-3">
              <p className="text-sm font-medium text-[#FFFFFF]">
                {tx(lang, 'Таны сагс хоосон байна.', 'Your bag is empty.')}
              </p>
              <p className="text-xs text-[#9D9FAA] max-w-xs">
                {tx(
                  lang,
                  'Vesquex-ийн шинэ загваруудаас сонгож, өөрийн хэмжээг сагсанд нэмээрэй.',
                  'Explore Vesquex silhouettes and select your studio size to add items.',
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/collection');
                }}
                className="mt-2 px-5 py-2.5 y2k-chrome-btn text-xs font-bold cursor-pointer"
              >
                {tx(lang, 'Бүх загвар үзэх', 'Shop Collection')}
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const liveProduct = products.find((p) => p.id === item.productId);
              const maxStock = liveProduct ? getOrderableSizeLimit(liveProduct, item.size) : item.quantity;
              const onHandStock = liveProduct ? getSizeStock(liveProduct, item.size) : item.quantity;
              const isPreorderItem = Boolean(
                liveProduct &&
                  !liveProduct.unlimitedStock &&
                  liveProduct.allowPreorder &&
                  (isSizePreorder(liveProduct, item.size) || item.quantity > onHandStock),
              );
              const itemName = localizeSeedText(item.name, lang);
              const key = getCartItemKey(item.productId, item.size, item.color);
              const isBlocked = blockedCartKeys.includes(key);
              const itemSpec = item.color ? `${item.color} / ${item.size}` : item.size;

              return (
                <div
                  key={key}
                  className={`py-4 flex items-start gap-4 ${isBlocked ? 'opacity-75' : ''}`}
                >
                  <div className="w-20 aspect-[4/3] bg-white border border-white/25 overflow-hidden shrink-0">
                    <GarmentVisual
                      imageUrl={item.imageUrl}
                      name={itemName}
                      sku={item.sku}
                      garmentType={item.garmentType}
                      motifType={item.motifType}
                      compact
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#F2F3F7] truncate">{itemName}</p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.size, item.color)}
                        aria-label={tx(lang, `${itemName} (${itemSpec}) хасах`, `Remove ${itemName} (${itemSpec})`)}
                        className="text-[#6B6C7A] hover:text-[#FF4D5E] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-xs text-[#9899A6] font-mono mt-0.5">
                      {item.color ? `${item.color} · ` : ''}
                      {tx(lang, 'Хэмжээ', 'Size')} {item.size}
                      {isPreorderItem && (
                        <span className="ml-1.5 text-[#FF8A95]">
                          ·{' '}
                          {onHandStock > 0
                            ? tx(
                                lang,
                                `${onHandStock} бэлэн, ${item.quantity - onHandStock} урьдчилсан`,
                                `${onHandStock} in stock, ${item.quantity - onHandStock} pre-order`,
                              )
                            : tx(lang, 'Урьдчилсан захиалга', 'Pre-order')}
                        </span>
                      )}
                    </p>

                    {isBlocked ? (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono px-2 py-0.5 border border-[#FF4D5E]/50 bg-[#1C0F12] text-[#FF8590]">
                          {tx(lang, 'Дууссан / Боломжгүй', 'Unavailable / Sold Out')}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId, item.size, item.color)}
                          className="text-[11px] underline text-[#FF8590] hover:text-white cursor-pointer"
                        >
                          {tx(lang, 'Хасах', 'Remove')}
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center border border-[#232330] bg-[#070709]">
                          <button
                            type="button"
                            aria-label={tx(
                              lang,
                              `${itemName} (${itemSpec}) тоо хасах`,
                              `Decrease ${itemName} (${itemSpec}) quantity`,
                            )}
                            onClick={() =>
                              updateCartQuantity(item.productId, item.size, item.quantity - 1, item.color)
                            }
                            className="p-1.5 text-[#F2F3F7] hover:bg-[#161620] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs tabular-nums text-[#F2F3F7]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={tx(
                              lang,
                              `${itemName} (${itemSpec}) тоо нэмэх`,
                              `Increase ${itemName} (${itemSpec}) quantity`,
                            )}
                            disabled={item.quantity >= maxStock}
                            onClick={() =>
                              updateCartQuantity(item.productId, item.size, item.quantity + 1, item.color)
                            }
                            className="p-1.5 text-[#F2F3F7] hover:bg-[#161620] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="font-mono text-sm font-medium text-[#F2F3F7] tabular-nums">
                          {formatMnt(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Partial Bundle Upsell Hint */}
        {nextPartialBundle && (() => {
          const missingItems = nextPartialBundle.missingProductIds
            .map((id) => products.find((p) => p.id === id))
            .filter((p): p is NonNullable<typeof p> => Boolean(p));
          const missingNames = missingItems
            .map((p) => localizeSeedText(p.name, lang))
            .join(', ');
          return (
            <div className="px-6 py-3 bg-[#140A0E] border-t border-[#D91E36]/40 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0 flex items-start gap-2.5">
                <Package className="w-4 h-4 text-[#FF6B74] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-semibold text-[#FFFFFF] truncate">
                    {nextPartialBundle.bundle.name}
                  </p>
                  <p className="text-[11px] text-[#C8CAD6] leading-snug">
                    {tx(
                      lang,
                      `Нэмээд ${missingNames} авбал ${formatMnt(nextPartialBundle.savings)} хэмнэнэ.`,
                      `Add ${missingNames} to save ${formatMnt(nextPartialBundle.savings)}.`,
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  if (missingItems.length === 1) {
                    setSelectedProduct(missingItems[0]);
                  } else {
                    setSelectedBundle(nextPartialBundle.bundle);
                  }
                }}
                className="px-2.5 py-1.5 bg-[#D91E36] hover:bg-[#FF3349] text-white font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 cursor-pointer transition-colors"
              >
                {missingItems.length === 1
                  ? tx(lang, 'Үзэх', 'View')
                  : tx(lang, 'Багц', 'Bundle')}
              </button>
            </div>
          );
        })()}

        {/* Footer Checkout CTA */}
        {cart.length > 0 && (
          <div className="px-6 py-5 border-t border-white/12 bg-[#06060A] flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#9D9FAA]">{tx(lang, 'Нийлбэр дүн', 'Subtotal')}</span>
              <span className="font-mono font-semibold text-[#FFFFFF] tabular-nums">
                {formatMnt(totals.subtotal)}
              </span>
            </div>
            {bundleSummary.appliedBundles.map((b) => (
              <div key={b.id} className="flex items-center justify-between text-xs text-[#34D399]">
                <span className="truncate pr-2">
                  {tx(lang, 'Багц', 'Bundle')}: {b.count > 1 ? `${b.count}x ` : ''}
                  {b.name}
                </span>
                <span className="font-mono font-semibold tabular-nums shrink-0">
                  -{formatMnt(b.savings * b.count)}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between text-xs text-[#9D9FAA]">
              <span>{tx(lang, 'Хүргэлтийн төлбөр', 'Shipping')}</span>
              <span className="font-mono tabular-nums">
                {totals.shippingFee === 0 ? (
                  <span className="text-[#34D399]">{tx(lang, 'Үнэгүй', 'Free')}</span>
                ) : (
                  formatMnt(totals.shippingFee)
                )}
              </span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-sm font-semibold text-[#FFFFFF]">
                <span>{tx(lang, 'Төлөх дүн', 'Estimated Total')}</span>
                <span className="font-mono tabular-nums">{formatMnt(totals.total)}</span>
              </div>
            )}
            {(hasBlockedItems || exceedsLineLimit) && (
              <p className="text-[11px] text-[#FF8590]">
                {hasBlockedItems
                  ? tx(
                      lang,
                      'Үргэлжлүүлэхийн өмнө дууссан эсвэл боломжгүй барааг сагснаас хасна уу.',
                      'Remove unavailable or sold-out items before continuing.',
                    )
                  : tx(
                      lang,
                      'Нэг захиалгад хамгийн ихдээ 10 мөр багтах тул илүү мөрийг цөөлнө үү.',
                      'Maximum 10 distinct line items allowed per order.',
                    )}
              </p>
            )}
            <button
              type="button"
              disabled={hasBlockedItems || exceedsLineLimit}
              onClick={() => {
                setCartOpen(false);
                setCheckoutOpen(true);
              }}
              className="y2k-chamfer y2k-chrome-btn mt-1 w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 text-sm font-bold disabled:opacity-40 transition-all cursor-pointer"
            >
              <span>{tx(lang, 'Захиалга хийх', 'Proceed to Checkout')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
