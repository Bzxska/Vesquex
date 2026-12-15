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
      className="fixed inset-0 z-50 flex justify-end bg-[#121211]/55 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false);
      }}
    >
      <div className="w-full max-w-md bg-[#F7F6F3] h-full flex flex-col border-l border-[#DCDAD3]">
        <div className="px-6 py-4 border-b border-[#DCDAD3] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#121211]">Shopping Bag</h2>
            <p className="text-xs text-[#5E5C56] font-mono tabular-nums">
              {cart.reduce((s, i) => s + i.quantity, 0)} items
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close shopping bag"
            className="p-2 text-[#121211] hover:bg-[#EAE8E1] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping indicator */}
        {cart.length > 0 && (
          <div className="px-6 py-3 bg-[#EFECE6] border-b border-[#DCDAD3] text-xs text-[#4A4843]">
            {totals.freeShippingRemaining > 0 ? (
              <span>
                Add{' '}
                <strong className="font-mono text-[#121211] tabular-nums">
                  {formatMnt(totals.freeShippingRemaining)}
                </strong>{' '}
                more for free Ulaanbaatar & nationwide shipping.
              </span>
            ) : (
              <span className="font-medium text-[#121211]">
                Complimentary shipping unlocked on this order.
              </span>
            )}
          </div>
        )}

        {/* Line items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 flex flex-col divide-y divide-[#DCDAD3]">
          {cart.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center gap-3">
              <p className="text-sm font-medium text-[#121211]">Your shopping bag is empty.</p>
              <p className="text-xs text-[#5E5C56] max-w-xs">
                Explore the latest Vesquex Ulaanbaatar capsule and add your size to begin checkout.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/collection');
                }}
                className="mt-2 px-5 py-2.5 bg-[#121211] text-[#F7F6F3] text-xs font-medium hover:bg-[#2A2A27] cursor-pointer"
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
                  <div className="w-20 aspect-[4/3] bg-[#EAE8E1] border border-[#DCDAD3] overflow-hidden shrink-0">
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
                      <p className="text-sm font-semibold text-[#121211] truncate">{item.name}</p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.size)}
                        aria-label={`Remove ${item.name} size ${item.size}`}
                        className="text-[#727069] hover:text-[#B8292F] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-xs text-[#5E5C56] font-mono mt-0.5">
                      Size {item.size} · {item.sku}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-[#DCDAD3] bg-[#FFFFFF]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.name} size ${item.size}`}
                          onClick={() =>
                            updateCartQuantity(item.productId, item.size, item.quantity - 1)
                          }
                          className="p-1.5 text-[#121211] hover:bg-[#EFECE6] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${item.name} size ${item.size}`}
                          disabled={item.quantity >= maxStock}
                          onClick={() =>
                            updateCartQuantity(item.productId, item.size, item.quantity + 1)
                          }
                          className="p-1.5 text-[#121211] hover:bg-[#EFECE6] disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="font-mono text-sm font-medium text-[#121211] tabular-nums">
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
          <div className="px-6 py-5 border-t border-[#DCDAD3] bg-[#FFFFFF] flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5E5C56]">Subtotal</span>
              <span className="font-mono font-semibold text-[#121211] tabular-nums">
                {formatMnt(totals.subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-[#5E5C56]">
              <span>Estimated Shipping</span>
              <span className="font-mono tabular-nums">
                {totals.shippingFee === 0 ? 'Free' : formatMnt(totals.shippingFee)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                setCheckoutOpen(true);
              }}
              className="mt-1 w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-[#121211] text-[#F7F6F3] text-sm font-semibold hover:bg-[#2A2A27] transition-colors cursor-pointer"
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
