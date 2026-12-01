import React, { useState } from 'react';
import { Minus, Plus, Send, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import type { CartItem, CurrencyCode, StoreSettings } from '../types';
import { supabase } from '../lib/supabase';
import { SmartImage } from './SmartImage';
import {
  buildOrderWhatsAppUrl,
  formatMn,
  formatUsd,
  generateOrderCode,
  toUsdPrice,
} from '../lib/formatters';

interface CartDrawerProps {
  items: CartItem[];
  settings: StoreSettings;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onClose: () => void;
  onOrderCreated: (orderCode: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  items,
  settings,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onClose,
  onOrderCreated,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [paymentCurrency, setPaymentCurrency] = useState<CurrencyCode>('USD');
  const [paymentMethod, setPaymentMethod] = useState<'efectivo' | 'transferencia'>('efectivo');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const subtotalUsd = items.reduce(
    (acc, it) => acc + toUsdPrice(it.product, settings.usd_to_mn_rate) * it.quantity,
    0
  );
  const subtotalMn = Math.round(subtotalUsd * (settings.usd_to_mn_rate || 350));

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!customerName.trim() || customerName.trim().length < 2) {
      setErrorMsg('Por favor escribe tu nombre.');
      return;
    }
    if (!deliveryAddress.trim() || deliveryAddress.trim().length < 4) {
      setErrorMsg('Ingresa tu dirección para el servicio a domicilio.');
      return;
    }

    if (!navigator.onLine) {
      setErrorMsg('Necesitas conexión a internet para enviar tu pedido. Tu bolsa se conservará.');
      return;
    }
    setSubmitting(true);
    const orderCode = generateOrderCode();

    try {
      const payloadItems = items.map((it) => ({
        sku: it.product.sku,
        title: it.product.title,
        size: it.size,
        color: it.color,
        quantity: it.quantity,
        unit_price_usd: toUsdPrice(it.product, settings.usd_to_mn_rate),
        image_url: it.product.image_url,
      }));

      const { error } = await supabase.from('orders').insert({
        order_code: orderCode,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        delivery_address: deliveryAddress.trim(),
        municipality: municipality.trim(),
        payment_currency: paymentCurrency,
        payment_method: paymentMethod,
        items: payloadItems,
        subtotal_usd: subtotalUsd,
        subtotal_mn: subtotalMn,
        notes: notes.trim(),
        status: 'nuevo',
      });
      if (error) throw error;
    } catch {
      setSubmitting(false);
      setErrorMsg('No se pudo guardar el pedido. Comprueba tu conexión e inténtalo de nuevo; tu bolsa se conserva.');
      return;
    }

    const waUrl = buildOrderWhatsAppUrl({
      orderCode,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deliveryAddress: deliveryAddress.trim(),
      municipality: municipality.trim(),
      paymentCurrency,
      paymentMethod,
      notes: notes.trim(),
      items,
      subtotalUsd,
      subtotalMn,
      settings,
    });

    setSubmitting(false);
    onOrderCreated(orderCode);
    onClearCart();
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div
          style={{
            padding: '18px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={20} color="var(--maple-500)" />
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 19 }}>
              Mi Bolsa ({items.reduce((s, i) => s + i.quantity, 0)})
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} style={{ padding: 7 }}>
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 16px', color: 'var(--text-secondary)' }}>
              <ShoppingBag size={46} style={{ opacity: 0.3, marginBottom: 12 }} />
              <p style={{ fontSize: 15, fontWeight: 700, color: '#fff', margin: '0 0 6px' }}>
                Tu bolsa está vacía
              </p>
              <p style={{ fontSize: 13, margin: 0 }}>
                Explora nuestros vestidos, conjuntos, calzado y relojes para armar tu pedido a domicilio.
              </p>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                {items.map((item) => {
                  const unitUsd = toUsdPrice(item.product, settings.usd_to_mn_rate);
                  return (
                    <div
                      key={item.key}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '68px 1fr',
                        gap: 12,
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 14,
                        padding: 10,
                      }}
                    >
                      <div
                        style={{
                          width: 68,
                          height: 86,
                          borderRadius: 9,
                          overflow: 'hidden',
                          position: 'relative',
                          background: '#14141c',
                        }}
                      >
                        <SmartImage
                          src={item.product.image_url}
                          alt={item.product.title}
                          variant="thumb"
                          wrapperClassName="fill"
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                          <strong style={{ fontSize: 13, lineHeight: 1.3 }}>{item.product.title}</strong>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.key)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              padding: 2,
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                        <span style={{ fontSize: 11.5, color: 'var(--maple-300)', fontWeight: 700 }}>
                          Talla: {item.size}
                          {item.color ? ` · ${item.color}` : ''} · {item.product.sku}
                        </span>
                        <div
                          style={{
                            marginTop: 'auto',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <span style={{ fontWeight: 800, fontSize: 14 }}>
                            {formatUsd(unitUsd * item.quantity)}
                          </span>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, -1)}
                              style={{
                                width: 26,
                                height: 26,
                                borderRadius: 7,
                                border: '1px solid var(--border-strong)',
                                background: 'rgba(255,255,255,0.05)',
                                color: '#fff',
                                cursor: 'pointer',
                              }}
                            >
                              <Minus size={13} />
                            </button>
                            <span style={{ fontSize: 13, fontWeight: 800 }}>{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.key, 1)}
                              style={{
                                width: 26,
                                height: 26,
                                borderRadius: 7,
                                border: '1px solid var(--border-strong)',
                                background: 'rgba(255,255,255,0.05)',
                                color: '#fff',
                                cursor: 'pointer',
                              }}
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Home Delivery Checkout Form */}
              <form onSubmit={handleCheckout} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div
                  style={{
                    background: 'rgba(255, 106, 0, 0.1)',
                    border: '1px solid var(--maple-border)',
                    borderRadius: 12,
                    padding: '10px 12px',
                    fontSize: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    color: 'var(--maple-300)',
                    fontWeight: 700,
                  }}
                >
                  <Truck size={16} />
                  <span>Servicio exclusivo a domicilio · Pago en USD o MN</span>
                </div>

                <input
                  className="admin-input"
                  placeholder="Tu nombre completo *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                />
                <input
                  className="admin-input"
                  placeholder="Tu teléfono / WhatsApp (opcional)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
                <input
                  className="admin-input"
                  placeholder="Dirección exacta de entrega a domicilio *"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  required
                />
                <input
                  className="admin-input"
                  placeholder="Reparto / Municipio / Punto de referencia"
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div>
                    <label style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 700 }}>
                      Moneda de pago
                    </label>
                    <select
                      className="admin-select"
                      style={{ marginTop: 4 }}
                      value={paymentCurrency}
                      onChange={(e) => setPaymentCurrency(e.target.value as CurrencyCode)}
                    >
                      <option value="USD">Pagar en USD ($)</option>
                      <option value="MN">Pagar en MN (CUP)</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 700 }}>
                      Método
                    </label>
                    <select
                      className="admin-select"
                      style={{ marginTop: 4 }}
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as 'efectivo' | 'transferencia')
                      }
                    >
                      <option value="efectivo">Efectivo al recibir</option>
                      <option value="transferencia">Transferencia</option>
                    </select>
                  </div>
                </div>

                <textarea
                  className="admin-textarea"
                  rows={2}
                  placeholder="Nota adicional (horario preferido, color, etc.)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                {errorMsg && (
                  <div style={{ color: '#f87171', fontSize: 12.5, fontWeight: 700 }}>{errorMsg}</div>
                )}

                {/* Totals */}
                <div
                  style={{
                    background: '#0b0b11',
                    borderRadius: 14,
                    padding: '13px 15px',
                    border: '1px solid var(--border-strong)',
                    marginTop: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Total en USD:</span>
                    <strong style={{ fontSize: 18 }}>{formatUsd(subtotalUsd)}</strong>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 13,
                      marginTop: 4,
                      color: 'var(--maple-300)',
                    }}
                  >
                    <span>Equivalente en MN:</span>
                    <strong>{formatMn(subtotalMn)}</strong>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-maple"
                  style={{ width: '100%', padding: '14px 18px', fontSize: 15, marginTop: 4 }}
                >
                  <Send size={17} />
                  <span>{submitting ? 'Generando pedido...' : 'Confirmar Pedido por WhatsApp'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
