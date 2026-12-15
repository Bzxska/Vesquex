import React from 'react';
import { ArrowRight, Minus, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateCheckoutTotals, formatMnt, getSizeStock } from '../utils/commerce';
import { GarmentVisual } from './GarmentVisual';

export function CartDrawer() {
  const {
    isCartOpen,
    setCartOpen,
    setCheckoutOpen,
    cart,
    cartSubtotal,
    products,
    storeConfig,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useStore();

  if (!isCartOpen) return null;

  const totals = calculateCheckoutTotals(cartSubtotal, 0, storeConfig);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#040406]/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false);
      }}
    >
      <div className="w-full max-w-md y2k-space-panel h-full flex flex-col border-l border-white/15">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#FFFFFF]">Shopping Bag</h2>
            <p className="text-xs text-[#9D9FAA] font-mono tabular-nums">
              {cart.reduce((s, i) => s + i.quantity, 0)} items
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close shopping bag"
            className="p-2 text-[#F5F6FA] hover:bg-white/10 border border-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping indicator */}
        {cart.length > 0 && (
          <div className="px-6 py-3 bg-[#090A0F] border-b border-white/10 text-xs text-[#A2A4B2]">
            {totals.freeShippingRemaining > 0 ? (
              <span>
                Add{' '}
                <strong className="font-mono text-[#FFFFFF] tabular-nums">
                  {formatMnt(totals.freeShippingRemaining)}
                </strong>{' '}
                more for free Ulaanbaatar & nationwide shipping.
              </span>
            ) : (
              <span className="font-medium text-[#34D399]">
                Complimentary shipping unlocked on this order.
              </span>
            )}
          </div>
        )}

        {/* Line items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col divide-y divide-white/10">
          {cart.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center gap-3">
              <p className="text-sm font-medium text-[#FFFFFF]">Your shopping bag is empty.</p>
              <p className="text-xs text-[#9D9FAA] max-w-xs">
                Explore the latest Vesquex Ulaanbaatar capsule and add your size to begin checkout.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/collection');
                }}
                className="mt-2 px-5 py-2.5 y2k-chrome-btn text-xs font-bold cursor-pointer"
              >
                Browse Collection
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const liveProduct = products.find((p) => p.id === item.productId);
              const maxStock = liveProduct ? getSizeStock(liveProduct, item.size) : item.quantity;

              return (
                <div
                  key={`${item.productId}-${item.size}`}
                  className="py-4 flex items-start gap-4"
                >
                  <div className="w-20 aspect-[4/3] bg-[#101016] border border-[#232330] overflow-hidden shrink-0">
                    <GarmentVisual
                      imageUrl={item.imageUrl}
                      name={item.name}
                      sku={item.sku}
                      garmentType={item.garmentType}
                      motifType={item.motifType}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#F2F3F7] truncate">{item.name}</p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.size)}
                        aria-label={`Remove ${item.name} size ${item.size}`}
                        className="text-[#6B6C7A] hover:text-[#FF4D5E] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-xs text-[#9899A6] font-mono mt-0.5">
                      Size {item.size} · {item.sku}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-[#232330] bg-[#070709]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.name} size ${item.size}`}
                          onClick={() =>
                            updateCartQuantity(item.productId, item.size, item.quantity - 1)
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
                          aria-label={`Increase quantity for ${item.name} size ${item.size}`}
                          disabled={item.quantity >= maxStock}
                          onClick={() =>
                            updateCartQuantity(item.productId, item.size, item.quantity + 1)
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
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Checkout CTA */}
        {cart.length > 0 && (
          <div className="px-6 py-5 border-t border-white/12 bg-[#06060A] flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#9D9FAA]">Subtotal</span>
              <span className="font-mono font-semibold text-[#FFFFFF] tabular-nums">
                {formatMnt(totals.subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-[#9D9FAA]">
              <span>Estimated Shipping</span>
              <span className="font-mono tabular-nums">
                {totals.shippingFee === 0 ? (
                  <span className="text-[#34D399]">Free</span>
                ) : (
                  formatMnt(totals.shippingFee)
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                setCheckoutOpen(true);
              }}
              className="y2k-chamfer y2k-chrome-btn mt-1 w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 text-sm font-bold transition-all cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
