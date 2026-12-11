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

const MODE_LABEL: Record<string, string> = { CASH: 'Cash', UPI: 'UPI / QR', CARD: 'Card', CREDIT: 'Udhaar (Khata)' };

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

  return (
    <AnimatePresence>
      {open && order && (
        <motion.div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-night-900/60 backdrop-blur-sm no-print"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          role="dialog" aria-modal="true" aria-labelledby="bs-title"
        >
          <motion.div
            initial={{ y: 20, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 10, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 300 }}
            className="w-full max-w-[400px] rounded-[28px] bg-white overflow-hidden shadow-[0_30px_80px_-20px_rgba(15,14,51,0.6)]"
          >
            {/* Hero */}
            <div className="relative bg-aurora px-6 pt-7 pb-6 text-center text-white">
              <motion.div
                initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.1, type: 'spring', stiffness: 260, damping: 14 }}
                className="mx-auto w-16 h-16 rounded-full bg-green-400 flex items-center justify-center shadow-[0_0_0_8px_rgba(74,222,128,0.18),0_12px_30px_-8px_rgba(74,222,128,0.8)]"
              >
                <Check className="w-8 h-8 text-night-900" strokeWidth={3} />
              </motion.div>
              <h3 id="bs-title" className="mt-4 text-lg font-extrabold tracking-tight">{isCredit ? 'Udhaar khate mein jud gaya' : 'Bill ban gaya'}</h3>
              <p className="mt-0.5 text-xs text-brand-200/80 font-mono">Bill #{order.billNumber || order.id?.slice(0, 8)}</p>
              <p className="mt-3 text-4xl font-extrabold tabular-nums tracking-tight">₹{total.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</p>
              <span className="mt-2 inline-flex items-center rounded-full bg-white/10 ring-1 ring-white/20 px-3 py-1 text-[11px] font-semibold">
                {MODE_LABEL[order.paymentMode] || order.paymentMode}
              </span>
            </div>

            {/* Summary */}
            <div className="px-5 pt-4 pb-5 space-y-3">
              <div className="flex items-center gap-3 rounded-2xl bg-slate-50 ring-1 ring-slate-100 p-3">
                <span className={`h-10 w-10 rounded-xl flex items-center justify-center ${name ? 'bg-brand-100 text-brand-700' : 'bg-slate-200/70 text-slate-500'}`}>
                  {name ? <User className="w-4 h-4" /> : <Footprints className="w-4 h-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">{name || 'Walk-in grahak'}</p>
                  <p className="text-xs text-slate-500 tabular-nums">{mobile ? `+91 ${mobile}` : 'Bina mobile ke'}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900 tabular-nums">{qty}</p>
                  <p className="text-[11px] text-slate-500">{items.length} item{items.length === 1 ? '' : 's'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button onClick={onPrint} className="h-11 rounded-xl bg-white ring-1 ring-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer">
                  <Printer className="w-4 h-4" /> Print
                </button>
                <button onClick={onWhatsApp} className="h-11 rounded-xl bg-[#25D366] hover:bg-[#1fbd5a] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer">
                  <Share2 className="w-4 h-4" /> WhatsApp
                </button>
              </div>

              <button
                autoFocus
                onClick={onNewBill}
                className="w-full h-12 rounded-2xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(74,74,228,0.95)] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Agla bill
                <kbd className="ml-1 rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-mono">Enter</kbd>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
