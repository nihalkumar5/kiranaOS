'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Printer, Share2, Plus, User, Footprints } from 'lucide-react';

interface Props {
  order: any | null;
  open: boolean;
  onPrint: () => void;
  onWhatsApp: () => void;
  onNewBill: () => void;
}

const MODE_LABEL: Record<string, string> = { CASH: 'Cash', UPI: 'UPI / QR', CARD: 'Card', CREDIT: 'Credit' };

export default function BillSuccess({ order, open, onPrint, onWhatsApp, onNewBill }: Props) {
  // Enter = next bill, so the counter never needs the mouse
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); onNewBill(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onNewBill]);

  const items: any[] = order?.items || [];
  const qty = items.reduce((a, it) => a + Number(it.quantity || 0), 0);
  const name = order?.customer?.name || order?.customerName;
  const mobile = order?.customer?.mobile || order?.guestMobile;
  const total = Number(order?.totalAmount || 0);
  const isCredit = order?.paymentMode === 'CREDIT';

  const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const shown = items.slice(0, 5);
  const more = items.length - shown.length;

  return (
    <AnimatePresence>
      {open && order && (
        <motion.div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 sm:p-6 bg-night-900/65 backdrop-blur-md no-print"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          role="dialog" aria-modal="true" aria-labelledby="bs-title"
        >
          <motion.div
            initial={{ y: 24, scale: 0.95, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 12, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 280 }}
            className="w-full max-w-[860px] max-h-[92vh] overflow-y-auto rounded-[32px] bg-white shadow-[0_40px_100px_-24px_rgba(13,11,8,0.7)] grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
          >
            {/* Left: hero */}
            <div className="relative bg-aurora px-8 py-10 md:py-12 text-white flex flex-col items-center justify-center text-center">
              <motion.div
                initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.1, type: 'spring', stiffness: 260, damping: 14 }}
                className="w-24 h-24 rounded-full bg-green-400 flex items-center justify-center shadow-[0_0_0_12px_rgba(74,222,128,0.16),0_0_0_24px_rgba(74,222,128,0.07),0_16px_40px_-8px_rgba(74,222,128,0.8)]"
              >
                <Check className="w-12 h-12 text-night-900" strokeWidth={3} />
              </motion.div>
              <h3 id="bs-title" className="mt-7 text-3xl font-extrabold tracking-tight">{isCredit ? 'Added to credit' : 'Payment successful'}</h3>
              <p className="mt-1.5 text-sm text-brand-200/80 font-mono">Bill #{order.billNumber || order.id?.slice(0, 8)}</p>
              <p className="mt-6 text-6xl font-extrabold tabular-nums tracking-tight">{inr(total)}</p>
              <span className={`mt-4 inline-flex items-center rounded-full px-4 py-1.5 text-sm font-bold ring-1 ${isCredit ? 'bg-amber-400/15 text-amber-200 ring-amber-300/30' : 'bg-white/10 text-white ring-white/20'}`}>
                {MODE_LABEL[order.paymentMode] || order.paymentMode}
              </span>

              <div className="mt-8 w-full flex items-center gap-3 rounded-2xl bg-white/[0.07] ring-1 ring-white/15 p-4 text-left">
                <span className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center ${name ? 'bg-brand-400/30 text-white' : 'bg-white/10 text-brand-100'}`}>
                  {name ? <User className="w-5 h-5" /> : <Footprints className="w-5 h-5" />}
                </span>
                <div className="min-w-0">
                  <p className="text-base font-bold truncate">{name || 'Walk-in customer'}</p>
                  <p className="text-sm text-brand-200/80 tabular-nums">{mobile ? `+91 ${mobile}` : 'No mobile number'}</p>
                </div>
              </div>
            </div>

            {/* Right: items + actions */}
            <div className="p-6 sm:p-8 flex flex-col">
              <div className="flex items-baseline justify-between">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Items</p>
                <p className="text-sm font-semibold text-slate-500 tabular-nums">{items.length} item · {qty} qty</p>
              </div>

              <ul className="mt-4 divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-100 bg-slate-50/60">
                {shown.map((it, i) => {
                  const q = Number(it.quantity || 0); const pr = Number(it.price || 0);
                  return (
                    <li key={it.id || i} className="flex items-center gap-3 px-4 py-3">
                      <span className="h-11 w-11 shrink-0 rounded-xl bg-white ring-1 ring-slate-100 flex items-center justify-center overflow-hidden">
                        {it.product?.image ? <img src={it.product.image} alt="" className="h-8 w-8 object-contain" /> : <span className="text-sm font-bold text-slate-400">{(it.product?.name || '?')[0]}</span>}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-bold text-slate-900 truncate">{it.product?.name || 'Item'}</p>
                        <p className="text-sm text-slate-500 tabular-nums">{q} × {inr(pr)}</p>
                      </div>
                      <p className="text-base font-extrabold text-slate-900 tabular-nums">{inr(q * pr)}</p>
                    </li>
                  );
                })}
                {more > 0 && <li className="px-4 py-2.5 text-sm font-semibold text-brand-700">+ {more} more</li>}
              </ul>

              <div className="mt-4 flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3.5 ring-1 ring-brand-100">
                <span className="text-base font-bold text-slate-700">Total</span>
                <span className="text-2xl font-extrabold text-brand-700 tabular-nums">{inr(total)}</span>
              </div>

              <div className="mt-auto pt-6 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={onPrint} className="h-14 rounded-2xl bg-white ring-1 ring-slate-200 hover:bg-slate-50 text-slate-800 text-base font-bold flex items-center justify-center gap-2.5 cursor-pointer transition-colors">
                    <Printer className="w-5 h-5" /> Print
                  </button>
                  <button onClick={onWhatsApp} className="h-14 rounded-2xl bg-[#25D366] hover:bg-[#1fbd5a] text-white text-base font-bold flex items-center justify-center gap-2.5 cursor-pointer transition-colors">
                    <Share2 className="w-5 h-5" /> WhatsApp
                  </button>
                </div>
                <button
                  autoFocus
                  onClick={onNewBill}
                  className="w-full h-16 rounded-2xl bg-brand-gradient text-white text-lg font-extrabold shadow-[0_16px_36px_-14px_rgba(184,120,6,0.95)] hover:brightness-110 flex items-center justify-center gap-2.5 cursor-pointer transition"
                >
                  <Plus className="w-6 h-6" /> New bill
                  <kbd className="ml-1 rounded-lg bg-white/20 px-2 py-1 text-xs font-mono">Enter</kbd>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
