'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, UserPlus, ArrowLeft, Phone, Footprints, Check, Loader2, Receipt, CalendarDays, Wallet, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';

export interface PickerCustomer {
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
  open: boolean;
  currentId?: string | null;
  onClose: () => void;
  onSelect: (c: PickerCustomer) => void;
  onWalkIn: () => void;
}

const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

// Stable pastel per customer so the same person always gets the same avatar colour.
const AVATAR = ['bg-brand-100 text-brand-800', 'bg-teal-100 text-teal-800', 'bg-rose-100 text-rose-700', 'bg-orange-100 text-orange-800', 'bg-lime-100 text-lime-800', 'bg-stone-200 text-stone-700'];
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
function ago(iso?: string | null) {
  if (!iso) return '—';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;
}
const avatarTone = (id: string) => AVATAR[[...id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVATAR.length];

export default function CustomerPicker({ open, currentId, onClose, onSelect, onWalkIn }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PickerCustomer[]>([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'search' | 'create'>('search');
  const [newName, setNewName] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Reset every time the sheet opens
  useEffect(() => {
    if (!open) return;
    setQuery(''); setMode('search'); setNewName(''); setNewMobile(''); setError(''); setActive(0);
    setTimeout(() => searchRef.current?.focus(), 50);
  }, [open]);

  // Debounced search (name or mobile)
  useEffect(() => {
    if (!open || mode !== 'search') return;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const q = query.trim();
        const res = await api.get(`/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`);
        setResults(res.data?.data || []);
        setActive(0);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [query, open, mode]);

  const startCreate = () => {
    const digits = query.replace(/\D/g, '');
    setNewMobile(digits.length >= 6 ? digits.slice(0, 10) : '');
    setNewName(digits.length >= 6 ? '' : query.trim());
    setError('');
    setMode('create');
    setTimeout(() => (digits.length >= 6 ? nameRef.current?.focus() : document.getElementById('cp-mobile')?.focus()), 50);
  };

  const save = async () => {
    if (newName.trim().length < 2) return setError('Name must be at least 2 characters.');
    if (!/^\d{10}$/.test(newMobile)) return setError('Mobile number must be 10 digits.');
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/customers', { name: newName.trim(), mobile: newMobile });
      onSelect(res.data.data);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Could not save the customer. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (results[active]) onSelect(results[active]);
      else if (query.trim()) startCreate();
    }
    if (e.key === 'Escape') onClose();
  };

  const focus = results[active];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-night-900/65 backdrop-blur-md no-print"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          role="dialog" aria-modal="true" aria-labelledby="cp-title"
        >
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 16, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className={`w-full ${mode === 'search' ? 'sm:max-w-[880px]' : 'sm:max-w-[520px]'} bg-white rounded-t-[28px] sm:rounded-[28px] shadow-[0_40px_100px_-24px_rgba(13,11,8,0.7)] overflow-hidden flex flex-col max-h-[90vh]`}
          >
            {/* Header */}
            <div className="relative bg-aurora px-6 pt-6 pb-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {mode === 'create' && (
                    <button onClick={() => setMode('search')} aria-label="Back to search" className="h-10 w-10 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors">
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                  )}
                  <div>
                    <h3 id="cp-title" className="text-2xl font-extrabold tracking-tight">{mode === 'search' ? 'Select customer' : 'New customer'}</h3>
                    <p className="mt-0.5 text-sm text-brand-100/75">{mode === 'search' ? 'The bill is saved to their ledger and can be sent on WhatsApp.' : 'Save once — next time just type their name.'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {mode === 'search' && (
                    <button onClick={startCreate} className="h-10 px-4 rounded-xl bg-brand-gradient text-white text-sm font-bold flex items-center gap-2 shadow-[0_10px_24px_-10px_rgba(220,152,12,0.9)] hover:brightness-110 cursor-pointer transition">
                      <UserPlus className="w-4 h-4" /> New customer
                    </button>
                  )}
                  <button onClick={onClose} aria-label="Close" className="h-10 w-10 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {mode === 'search' && (
                <label className="mt-5 relative flex items-center">
                  <Search className="absolute left-4 w-5 h-5 text-slate-400" />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={onSearchKey}
                    placeholder="Search by name or mobile number"
                    aria-label="Search customers"
                    className="w-full h-14 pl-12 pr-12 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 text-base font-medium outline-none ring-2 ring-transparent focus:ring-brand-400 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)] transition"
                  />
                  {loading && <Loader2 className="absolute right-4 w-5 h-5 text-brand-600 animate-spin" />}
                </label>
              )}
            </div>

            {mode === 'search' ? (
              <>
                <div className="grid sm:grid-cols-[minmax(0,1fr)_300px] min-h-[360px] overflow-hidden">
                  {/* List */}
                  <div className="overflow-y-auto px-3 py-3 max-h-[52vh]">
                    {!loading && results.length === 0 ? (
                      <div className="flex flex-col items-center text-center py-12 px-6">
                        <div className="w-16 h-16 rounded-2xl bg-brand-50 ring-1 ring-brand-100 flex items-center justify-center mb-4">
                          <UserPlus className="w-7 h-7 text-brand-700" />
                        </div>
                        <p className="text-lg font-extrabold text-slate-900">{query ? `No customer found for "${query}"` : 'No saved customers yet'}</p>
                        <p className="text-sm text-slate-500 mt-1">Add them as a new customer, or continue as walk-in.</p>
                        <button onClick={startCreate} className="mt-5 h-12 px-5 rounded-2xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(184,120,6,0.95)] cursor-pointer">
                          + {query ? `Add "${query}"` : 'Add new customer'}
                        </button>
                      </div>
                    ) : (
                      <ul className="space-y-1" role="listbox" aria-label="Customers">
                        <li className="px-3 pt-1 pb-2 flex items-center justify-between text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                          <span>{query ? 'Results' : 'Recent customers'}</span>
                          <span className="tabular-nums normal-case tracking-normal font-semibold text-slate-400">{results.length} found</span>
                        </li>
                        {results.map((c, i) => {
                          const selected = c.id === currentId;
                          const due = Number(c.creditBalance || 0);
                          const isActive = i === active;
                          return (
                            <li key={c.id} role="option" aria-selected={isActive}>
                              <button
                                onClick={() => onSelect(c)}
                                onMouseEnter={() => setActive(i)}
                                className={`w-full flex items-center gap-3.5 px-3 py-3 rounded-2xl text-left transition-colors cursor-pointer ring-1 ${isActive ? 'bg-brand-50 ring-brand-200' : 'ring-transparent hover:bg-slate-50'}`}
                              >
                                <span className={`h-12 w-12 shrink-0 rounded-2xl flex items-center justify-center text-base font-extrabold ${avatarTone(c.id)}`}>{initials(c.name)}</span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center gap-2 text-base font-bold text-slate-900 truncate">{c.name}{selected && <span className="rounded-md bg-brand-gradient px-1.5 py-0.5 text-[10px] font-bold text-white">On bill</span>}</span>
                                  <span className="flex items-center gap-1.5 text-sm text-slate-500 tabular-nums"><Phone className="w-3.5 h-3.5" />+91 {c.mobile}</span>
                                </span>
                                {due > 0 ? (
                                  <span className="shrink-0 text-right">
                                    <span className="block text-base font-extrabold text-rose-600 tabular-nums">{inr(due)}</span>
                                    <span className="block text-xs font-semibold text-rose-500">due</span>
                                  </span>
                                ) : (
                                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-green-50 text-green-700 ring-1 ring-green-200 px-2.5 py-1 text-xs font-bold"><Check className="w-3 h-3" /> No dues</span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Preview */}
                  <aside className="hidden sm:flex flex-col border-l border-slate-100 bg-slate-50/70 p-5">
                    {focus ? (
                      <>
                        <div className="flex flex-col items-center text-center">
                          <span className={`h-20 w-20 rounded-3xl flex items-center justify-center text-2xl font-extrabold ${avatarTone(focus.id)}`}>{initials(focus.name)}</span>
                          <p className="mt-3 text-lg font-extrabold text-slate-900">{focus.name}</p>
                          <p className="text-sm text-slate-500 tabular-nums">+91 {focus.mobile}</p>
                        </div>
                        <div className="mt-5 space-y-2.5">
                          {[
                            { icon: Wallet, label: 'Credit due', value: Number(focus.creditBalance || 0) > 0 ? inr(Number(focus.creditBalance)) : 'None', tone: Number(focus.creditBalance || 0) > 0 ? 'text-rose-600' : 'text-green-600' },
                            { icon: Receipt, label: 'Last bill', value: focus.lastBill ? inr(Number(focus.lastBill)) : '—', tone: 'text-slate-900' },
                            { icon: CalendarDays, label: 'Last visit', value: ago(focus.lastVisit), tone: 'text-slate-900' },
                          ].map((r) => (
                            <div key={r.label} className="flex items-center gap-3 rounded-2xl bg-white ring-1 ring-slate-200/70 px-3.5 py-3">
                              <r.icon className="w-4 h-4 text-brand-700" />
                              <span className="flex-1 text-sm text-slate-600">{r.label}</span>
                              <span className={`text-sm font-extrabold tabular-nums ${r.tone}`}>{r.value}</span>
                            </div>
                          ))}
                          <p className="text-center text-xs text-slate-400">{focus.visits ? `${focus.visits} ${focus.visits === 1 ? 'visit' : 'visits'} so far` : 'No visits yet'}</p>
                        </div>
                        <button onClick={() => onSelect(focus)} className="mt-auto h-12 rounded-2xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(184,120,6,0.95)] hover:brightness-110 flex items-center justify-center gap-2 cursor-pointer transition">
                          Add to bill <kbd className="rounded-md bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd> <ArrowRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <div className="m-auto text-center text-sm text-slate-400">Pick a customer to see their details</div>
                    )}
                  </aside>
                </div>

                <div className="border-t border-slate-100 px-6 py-4 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 hidden sm:flex items-center gap-1.5">
                    <kbd className="px-1.5 py-0.5 rounded-md bg-slate-100 ring-1 ring-slate-200 font-mono text-[11px]">↑↓</kbd> move
                    <kbd className="ml-2 px-1.5 py-0.5 rounded-md bg-slate-100 ring-1 ring-slate-200 font-mono text-[11px]">Enter</kbd> add
                    <kbd className="ml-2 px-1.5 py-0.5 rounded-md bg-slate-100 ring-1 ring-slate-200 font-mono text-[11px]">Esc</kbd> close
                  </span>
                  <button onClick={onWalkIn} className="h-11 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-slate-700 text-sm font-bold flex items-center gap-2 cursor-pointer ml-auto transition">
                    <Footprints className="w-4 h-4 text-slate-400" /> Continue as walk-in
                  </button>
                </div>
              </>
            ) : (
              <form className="px-6 pb-6 pt-5 space-y-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
                <div className="flex items-center gap-4 rounded-2xl bg-slate-50 ring-1 ring-slate-100 p-4">
                  <span className="h-14 w-14 rounded-2xl bg-brand-gradient text-white flex items-center justify-center text-lg font-extrabold">{initials(newName || '?')}</span>
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900 truncate">{newName || 'Customer name'}</p>
                    <p className="text-sm text-slate-500 tabular-nums">{newMobile ? `+91 ${newMobile}` : 'Mobile number'}</p>
                  </div>
                </div>

                <div>
                  <label htmlFor="cp-mobile" className="block text-sm font-semibold text-slate-700 mb-2">Mobile number</label>
                  <div className="flex items-center h-14 rounded-2xl bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500">
                    <span className="pl-4 pr-2 text-base font-semibold text-slate-400">+91</span>
                    <input
                      id="cp-mobile" type="tel" inputMode="numeric" maxLength={10}
                      value={newMobile} onChange={(e) => setNewMobile(e.target.value.replace(/\D/g, ''))}
                      placeholder="98765 43210"
                      className="flex-1 h-full bg-transparent outline-none text-base text-slate-900 tabular-nums tracking-wide"
                    />
                    <span className={`pr-4 text-xs font-semibold tabular-nums ${newMobile.length === 10 ? 'text-green-600' : 'text-slate-400'}`}>{newMobile.length}/10</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="cp-name" className="block text-sm font-semibold text-slate-700 mb-2">Name</label>
                  <input
                    id="cp-name" ref={nameRef}
                    value={newName} onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full h-14 px-4 rounded-2xl bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-brand-500 outline-none text-base text-slate-900"
                  />
                </div>

                {error && <p role="alert" className="text-sm font-semibold text-rose-600 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3.5 py-2.5">{error}</p>}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button type="button" onClick={() => setMode('search')} className="h-12 rounded-2xl bg-white ring-1 ring-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer">Cancel</button>
                  <button type="submit" disabled={saving} className="h-12 rounded-2xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(184,120,6,0.95)] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save & add to bill
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
