'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, UserPlus, ArrowLeft, Phone, Footprints, Check, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';

export interface PickerCustomer {
  id: string;
  name: string;
  mobile: string;
  creditBalance?: number;
  creditLimit?: number;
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
const AVATAR = ['bg-brand-100 text-brand-700', 'bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700', 'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-700', 'bg-teal-50 text-teal-600'];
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
    if (newName.trim().length < 2) return setError('Naam kam se kam 2 akshar ka ho.');
    if (!/^\d{10}$/.test(newMobile)) return setError('Mobile number 10 digit ka hona chahiye.');
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/customers', { name: newName.trim(), mobile: newMobile });
      onSelect(res.data.data);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Customer save nahi hua. Dobara try karein.');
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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-night-900/55 backdrop-blur-sm no-print"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          role="dialog" aria-modal="true" aria-labelledby="cp-title"
        >
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 16, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 340 }}
            className="w-full sm:max-w-[460px] bg-white rounded-t-3xl sm:rounded-3xl shadow-[0_30px_80px_-20px_rgba(15,14,51,0.55)] overflow-hidden flex flex-col max-h-[88vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
              <div className="flex items-center gap-2">
                {mode === 'create' && (
                  <button onClick={() => setMode('search')} aria-label="Back to search" className="h-9 w-9 -ml-1 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <div>
                  <h3 id="cp-title" className="text-[17px] font-extrabold tracking-tight text-slate-900">
                    {mode === 'search' ? 'Grahak chuniye' : 'Naya grahak'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {mode === 'search' ? 'Naam ya mobile se dhoondhein, bill unke khate mein judega.' : 'Ek baar save karein, agli baar sirf naam likhein.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {mode === 'search' && (
                  <button onClick={startCreate} className="h-9 px-3 rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <UserPlus className="w-3.5 h-3.5" /> Naya
                  </button>
                )}
                <button onClick={onClose} aria-label="Close" className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {mode === 'search' ? (
              <>
                <div className="px-5">
                  <label className="relative flex items-center">
                    <Search className="absolute left-3.5 w-4 h-4 text-slate-400" />
                    <input
                      ref={searchRef}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={onSearchKey}
                      placeholder="Naam ya mobile number"
                      aria-label="Search customers"
                      className="w-full h-12 pl-10 pr-10 rounded-2xl bg-slate-50 ring-1 ring-slate-200 focus:ring-2 focus:ring-brand-500 focus:bg-white outline-none text-[15px] text-slate-900 placeholder:text-slate-400 transition"
                    />
                    {loading && <Loader2 className="absolute right-3.5 w-4 h-4 text-brand-500 animate-spin" />}
                  </label>
                </div>

                <div className="mt-3 px-3 pb-2 overflow-y-auto min-h-[220px]">
                  {!loading && results.length === 0 ? (
                    <div className="flex flex-col items-center text-center py-8 px-6">
                      <div className="w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mb-3">
                        <UserPlus className="w-6 h-6 text-brand-600" />
                      </div>
                      <p className="text-sm font-bold text-slate-900">{query ? `"${query}" naam ka koi grahak nahi mila` : 'Abhi koi grahak save nahi hai'}</p>
                      <p className="text-xs text-slate-500 mt-1">Naya grahak jodein, ya bina naam ke bill banayein.</p>
                      <button onClick={startCreate} className="mt-4 h-10 px-4 rounded-xl bg-brand-gradient text-white text-xs font-bold shadow-[0_10px_24px_-12px_rgba(74,74,228,0.9)] cursor-pointer">
                        + {query ? `"${query}" ko jodein` : 'Naya grahak jodein'}
                      </button>
                    </div>
                  ) : (
                    <ul className="space-y-0.5" role="listbox" aria-label="Customers">
                      {!query && <li className="px-2 pt-1 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Haal hi ke grahak</li>}
                      {results.map((c, i) => {
                        const selected = c.id === currentId;
                        const due = Number(c.creditBalance || 0);
                        return (
                          <li key={c.id} role="option" aria-selected={selected}>
                            <button
                              onClick={() => onSelect(c)}
                              onMouseEnter={() => setActive(i)}
                              className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-2xl text-left transition-colors cursor-pointer ${i === active ? 'bg-brand-50/70' : 'hover:bg-slate-50'}`}
                            >
                              <span className={`h-11 w-11 shrink-0 rounded-2xl flex items-center justify-center text-sm font-extrabold ${avatarTone(c.id)}`}>{initials(c.name)}</span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[14px] font-bold text-slate-900 truncate">{c.name}</span>
                                <span className="flex items-center gap-1 text-xs text-slate-500 tabular-nums"><Phone className="w-3 h-3" />{c.mobile}</span>
                              </span>
                              {due > 0 ? (
                                <span className="shrink-0 rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-200 px-2 py-0.5 text-[11px] font-bold tabular-nums">₹{due} udhaar</span>
                              ) : (
                                <span className="shrink-0 rounded-full bg-green-50 text-green-700 ring-1 ring-green-200 px-2 py-0.5 text-[11px] font-bold">Clear</span>
                              )}
                              {selected && <Check className="w-4 h-4 text-brand-600 shrink-0" />}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="border-t border-slate-100 px-5 py-3.5 flex items-center justify-between gap-3 bg-slate-50/60">
                  <span className="text-[11px] text-slate-500 hidden sm:block">
                    <kbd className="px-1.5 py-0.5 rounded bg-white ring-1 ring-slate-200 font-mono text-[10px]">↑↓</kbd> chuniye ·{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-white ring-1 ring-slate-200 font-mono text-[10px]">Enter</kbd> jodiye
                  </span>
                  <button onClick={onWalkIn} className="h-10 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-slate-700 text-xs font-bold flex items-center gap-2 cursor-pointer ml-auto">
                    <Footprints className="w-4 h-4 text-slate-400" /> Bina naam ke (Walk-in)
                  </button>
                </div>
              </>
            ) : (
              <form
                className="px-5 pb-5 pt-1 space-y-4"
                onSubmit={(e) => { e.preventDefault(); save(); }}
              >
                <div className="flex items-center gap-3 rounded-2xl bg-slate-50 ring-1 ring-slate-100 p-3">
                  <span className="h-12 w-12 rounded-2xl bg-brand-gradient text-white flex items-center justify-center font-extrabold">{initials(newName || '?')}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{newName || 'Grahak ka naam'}</p>
                    <p className="text-xs text-slate-500 tabular-nums">{newMobile ? `+91 ${newMobile}` : 'Mobile number'}</p>
                  </div>
                </div>

                <div>
                  <label htmlFor="cp-mobile" className="block text-xs font-semibold text-slate-600 mb-1.5">Mobile number</label>
                  <div className="flex items-center h-12 rounded-2xl bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500">
                    <span className="pl-3.5 pr-2 text-sm font-semibold text-slate-400">+91</span>
                    <input
                      id="cp-mobile" type="tel" inputMode="numeric" maxLength={10}
                      value={newMobile} onChange={(e) => setNewMobile(e.target.value.replace(/\D/g, ''))}
                      placeholder="98765 43210"
                      className="flex-1 h-full bg-transparent outline-none text-[15px] text-slate-900 tabular-nums tracking-wide"
                    />
                    <span className={`pr-3.5 text-[11px] font-semibold tabular-nums ${newMobile.length === 10 ? 'text-green-600' : 'text-slate-400'}`}>{newMobile.length}/10</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="cp-name" className="block text-xs font-semibold text-slate-600 mb-1.5">Naam</label>
                  <input
                    id="cp-name" ref={nameRef}
                    value={newName} onChange={(e) => setNewName(e.target.value)}
                    placeholder="jaise Ramesh Kumar"
                    className="w-full h-12 px-3.5 rounded-2xl bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-brand-500 outline-none text-[15px] text-slate-900"
                  />
                </div>

                {error && <p role="alert" className="text-xs font-semibold text-rose-600 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3 py-2">{error}</p>}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button type="button" onClick={() => setMode('search')} className="h-11 rounded-xl bg-white ring-1 ring-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer">Cancel</button>
                  <button type="submit" disabled={saving} className="h-11 rounded-xl bg-brand-gradient text-white text-sm font-bold shadow-[0_10px_24px_-12px_rgba(74,74,228,0.9)] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save & jodein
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
