'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Accent for the icon chip in the header */
  accent?: 'gold' | 'green' | 'rose' | 'slate';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const SIZES = { sm: 'sm:max-w-[420px]', md: 'sm:max-w-[540px]', lg: 'sm:max-w-[720px]' };
const ACCENTS = {
  gold: 'bg-brand-gradient text-white',
  green: 'bg-green-500 text-white',
  rose: 'bg-rose-500 text-white',
  slate: 'bg-white/15 text-white',
};

/** Shared premium dialog: dark gold header, scrollable body, sticky footer. Esc and backdrop close it. */
export default function Modal({ open, onClose, title, subtitle, icon: Icon, accent = 'gold', size = 'md', children, footer }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-night-900/65 backdrop-blur-md no-print"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          role="dialog" aria-modal="true" aria-label={title}
        >
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 16, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className={`w-full ${SIZES[size]} max-h-[92vh] flex flex-col bg-white rounded-t-[28px] sm:rounded-[28px] overflow-hidden shadow-[0_40px_100px_-24px_rgba(13,11,8,0.7)]`}
          >
            <div className="relative shrink-0 bg-aurora px-6 py-5 text-white flex items-center gap-4">
              {Icon && (
                <span className={`h-12 w-12 shrink-0 rounded-2xl flex items-center justify-center shadow-[0_10px_24px_-10px_rgba(220,152,12,0.8)] ${ACCENTS[accent]}`}>
                  <Icon className="w-6 h-6" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-extrabold tracking-tight truncate">{title}</h3>
                {subtitle && <p className="mt-0.5 text-sm text-brand-100/75 truncate">{subtitle}</p>}
              </div>
              <button onClick={onClose} aria-label="Close" className="h-10 w-10 shrink-0 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
            {footer && <div className="shrink-0 border-t border-slate-100 bg-slate-50/60 px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Shared form styles so every popup field looks the same. */
export const fieldLabel = 'block text-sm font-semibold text-slate-800 mb-2';
export const fieldInput = 'w-full h-12 px-4 rounded-2xl bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-brand-500 outline-none text-[15px] text-slate-900 placeholder:text-slate-400 transition';
export const btnPrimary = 'h-12 px-5 rounded-2xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(184,120,6,0.95)] hover:brightness-110 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer transition';
export const btnSecondary = 'h-12 px-5 rounded-2xl bg-white ring-1 ring-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition';
