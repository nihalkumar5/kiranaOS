'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Search, X, UserPlus, Phone, BookOpen, MessageCircle, RefreshCw, Footprints, AlertTriangle, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';

export interface PanelCustomer {
  id: string;
  name: string;
  mobile: string;
  creditBalance?: number;
  creditLimit?: number;
  visits?: number;
  lastVisit?: string | null;
  lastBill?: number | null;
}

interface Props {
  customer: PanelCustomer | null;
  paymentMode: string;
  onAttach: (c: PanelCustomer) => void;
  onDetach: () => void;
  onOpenPicker: () => void;
  onOpenKhata: () => void;
}

const initials = (n: string) => n.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

function ago(iso?: string | null) {
  if (!iso) return null;
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d} days ago`;
  return `${Math.floor(d / 30)} mahine pehle`;
}

export default function BillCustomerPanel({ customer, paymentMode, onAttach, onDetach, onOpenPicker, onOpenKhata }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PanelCustomer[]>([]);
  const [recent, setRecent] = useState<PanelCustomer[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  // Recent customers for one-tap chips (refresh whenever the bill goes back to walk-in)
  useEffect(() => {
    if (customer) return;
    api.get('/customers').then((r) => setRecent((r.data?.data || []).slice(0, 5))).catch(() => {});
  }, [customer]);

  useEffect(() => {
    const q = query.trim();
    if (!q) { setResults([]); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await api.get(`/customers?q=${encodeURIComponent(q)}`);
        setResults((r.data?.data || []).slice(0, 5));
        setActive(0);
      } catch { setResults([]); } finally { setLoading(false); }
    }, 160);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (c: PanelCustomer) => { onAttach(c); setQuery(''); setOpen(false); };

  // ─── Attached: profile card ───
  if (customer) {
    const due = Number(customer.creditBalance || 0);
    const limit = Number(customer.creditLimit || 5000);
    const used = Math.min(100, Math.round((due / Math.max(limit, 1)) * 100));
    const visits = customer.visits ?? 0;
    const last = ago(customer.lastVisit);
    const wa = `https://wa.me/91${customer.mobile}`;
    return (
      <section aria-label="Customer" className="rounded-3xl bg-white ring-1 ring-slate-200/80 shadow-card overflow-hidden">
        <div className="relative bg-aurora px-4 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 shrink-0 rounded-2xl bg-white text-night-800 flex items-center justify-center text-base font-extrabold shadow-[0_8px_20px_-8px_rgba(0,0,0,0.5)]">
              {initials(customer.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-extrabold tracking-tight truncate">{customer.name}</p>
              <p className="flex items-center gap-1.5 text-xs text-brand-200/85 tabular-nums">
                <Phone className="w-3 h-3" /> +91 {customer.mobile}
                <span className="text-brand-200/40">•</span>
                {visits > 0 ? `${visits} ${visits === 1 ? 'visit' : 'visits'}${last ? ` · last ${last}` : ''}` : 'First visit'}
              </p>
            </div>
            <button onClick={onOpenPicker} title="Change customer (F4)" aria-label="Change customer"
              className="h-9 w-9 rounded-xl flex items-center justify-center text-brand-100 hover:bg-white/10 cursor-pointer">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={onDetach} title="Remove customer" aria-label="Remove customer"
              className="h-9 w-9 rounded-xl flex items-center justify-center text-brand-100 hover:bg-white/10 hover:text-rose-300 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100">
          <div className="px-4 py-3">
            <p className="text-[11px] text-slate-500">Credit due</p>
            <p className={`text-[17px] font-extrabold tabular-nums ${due > 0 ? 'text-rose-600' : 'text-green-600'}`}>{due > 0 ? inr(due) : 'Clear'}</p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] text-slate-500">Credit limit</p>
            <p className="text-[17px] font-extrabold text-slate-900 tabular-nums">{inr(limit)}</p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] text-slate-500">Last bill</p>
            <p className="text-[17px] font-extrabold text-slate-900 tabular-nums">{customer.lastBill != null ? inr(customer.lastBill) : '—'}</p>
          </div>
        </div>

        <div className="px-4 py-3 space-y-3">
          <div>
            <div className="flex justify-between text-[11px] font-semibold text-slate-500 mb-1">
              <span>Credit limit used</span><span className="tabular-nums">{used}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full rounded-full ${used >= 80 ? 'bg-rose-500' : used >= 50 ? 'bg-amber-500' : 'bg-brand-500'}`} style={{ width: `${Math.max(used, 2)}%` }} />
            </div>
          </div>
          {paymentMode === 'CREDIT' && used >= 80 && (
            <p className="flex items-center gap-2 text-xs font-semibold text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /> Credit limit almost reached. Think twice before giving more credit.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <a href={wa} target="_blank" rel="noreferrer"
              className="h-10 rounded-xl bg-green-50 text-green-700 ring-1 ring-green-200 hover:bg-green-100 text-xs font-bold flex items-center justify-center gap-1.5">
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </a>
            <button onClick={onOpenKhata}
              className="h-10 rounded-xl bg-slate-50 text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <BookOpen className="w-4 h-4" /> View ledger
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ─── Walk-in: inline search + recent chips ───
  const list = query.trim() ? results : [];
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, list.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); if (list[active]) pick(list[active]); else if (query.trim()) onOpenPicker(); }
    if (e.key === 'Escape') { setOpen(false); (e.target as HTMLInputElement).blur(); }
  };

  return (
    <section aria-label="Customer" className="rounded-3xl bg-white ring-1 ring-slate-200/80 shadow-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center"><Footprints className="w-4 h-4" /></span>
          <div>
            <p className="text-[14px] font-extrabold text-slate-900 leading-tight">Walk-in bill</p>
            <p className="text-[11px] text-slate-500">{paymentMode === 'CREDIT' ? 'Pick a customer to bill on credit' : 'Add a customer to send the bill on WhatsApp'}</p>
          </div>
        </div>
        <button onClick={onOpenPicker} className="h-9 px-3 rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
          <UserPlus className="w-3.5 h-3.5" /> New <kbd className="font-mono text-[10px] text-brand-400">F4</kbd>
        </button>
      </div>

      <div ref={boxRef} className="relative mt-3">
        <label className="relative flex items-center">
          <Search className="absolute left-3.5 w-4 h-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKey}
            placeholder="Search customer by name or mobile"
            aria-label="Search customer"
            className={`w-full h-11 pl-10 pr-10 rounded-2xl bg-slate-50 ring-1 outline-none text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-brand-500 transition ${paymentMode === 'CREDIT' ? 'ring-amber-300' : 'ring-slate-200'}`}
          />
          {loading && <Loader2 className="absolute right-3.5 w-4 h-4 text-brand-500 animate-spin" />}
        </label>

        {open && query.trim() && (
          <div className="absolute z-20 left-0 right-0 mt-2 rounded-2xl bg-white ring-1 ring-slate-200 shadow-lift overflow-hidden">
            {list.length === 0 && !loading ? (
              <button onClick={onOpenPicker} className="w-full px-4 py-3 text-left text-sm hover:bg-brand-50 cursor-pointer">
                <span className="font-bold text-brand-700">+ Add “{query.trim()}” as a new customer</span>
              </button>
            ) : (
              list.map((c, i) => (
                <button key={c.id} onMouseEnter={() => setActive(i)} onClick={() => pick(c)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer ${i === active ? 'bg-brand-50/80' : ''}`}>
                  <span className="h-9 w-9 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center text-xs font-extrabold">{initials(c.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-slate-900 truncate">{c.name}</span>
                    <span className="block text-xs text-slate-500 tabular-nums">{c.mobile}</span>
                  </span>
                  {Number(c.creditBalance || 0) > 0 && <span className="text-[11px] font-bold text-rose-600 tabular-nums">{inr(Number(c.creditBalance))} due</span>}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {recent.length > 0 && (
        <div className="mt-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-2">Recent customers</p>
          <div className="flex flex-wrap gap-2">
            {recent.map((c) => (
              <button key={c.id} onClick={() => pick(c)}
                className="h-9 pl-1 pr-3 rounded-full bg-white ring-1 ring-slate-200 hover:ring-brand-300 hover:bg-brand-50/50 flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                <span className="h-7 w-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-[10px] font-extrabold">{initials(c.name)}</span>
                {c.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
