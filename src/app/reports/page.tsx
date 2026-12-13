'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import Sidebar from '@/components/Sidebar';
import BasketLab from '@/components/BasketLab';
import Modal, { fieldLabel, fieldInput, btnPrimary, btnSecondary } from '@/components/ui/Modal';
import {
  Calendar, Download, DollarSign, FileText, AlertTriangle, Scale, Plus, History,
  TrendingUp, TrendingDown, Activity, Award, Clock, CheckCircle, LayoutDashboard,
  Zap, Package, BarChart2, Coins, Search, Check, X, Globe, ShoppingBag, ArrowUpRight, ArrowDownRight,
  RefreshCw, CheckCircle2, ChevronRight, Layers, PieChart, Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface AnalyticsData {
  timeframe: string;
  currentRevenue: number;
  prevRevenue: number;
  trendPercent: number;
  billsCount: number;
  topSellers: any[];
  categoryBreakdown: any[];
  buyMore: any[];
  buyLess: any[];
  notSelling: any[];
  notSellingCount: number;
}

interface CashTally {
  id: string;
  tallyDate: string;
  expectedAmount: string;
  actualAmount: string;
  difference: string;
  notes: string;
  createdAt: string;
  user: {
    name: string;
  };
}

export default function ReportsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'overview' | 'insights' | 'inventory' | 'cash' | 'basket'>('overview');
  const [timeframe, setTimeframe] = useState<'today' | 'last7days' | 'thisMonth'>('last7days');
  
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [tallies, setTallies] = useState<CashTally[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Cash Tally Modal States
  const [showTallyModal, setShowTallyModal] = useState(false);
  const [actualAmount, setActualAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingTally, setSubmittingTally] = useState(false);
  const [cashToday, setCashToday] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Deep link: /reports?tab=basket opens the DVA tab directly (handy for the demo)
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && ['overview', 'insights', 'inventory', 'cash', 'basket'].includes(t)) setActiveTab(t as any);
  }, []);

  const switchTab = (t: typeof activeTab) => {
    setActiveTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', t);
    url.hash = '';
    scrollRef.current?.scrollTo({ top: 0 });
    window.history.replaceState(null, '', url.toString());
  };

  const openTally = async () => {
    setShowTallyModal(true);
    setCashToday(null);
    try {
      const r = await api.get('/dashboard');
      setCashToday(Number(r.data?.data?.cashSales ?? 0));
    } catch { setCashToday(null); }
  };

  // Access check
  useEffect(() => {
    if (!authLoading && user && user.role !== 'ADMIN') {
      router.push('/pos');
    }
  }, [user, authLoading, router]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      fetchAnalyticsData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, timeframe]);

  async function fetchAnalyticsData() {
    setLoading(true);
    try {
      const [analyticsRes, tallRes] = await Promise.all([
        api.get(`/reports/analytics?timeframe=${timeframe}`),
        api.get('/reports/cash-tally')
      ]);

      setAnalytics(analyticsRes.data.data);
      setTallies(tallRes.data.data || []);
    } catch (err) {
      console.error('Failed to load analytics data', err);
      showToast('Could not load reports. Please retry.', 'error');
    } finally {
      setLoading(false);
    }
  }

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      let sd = new Date();
      if (timeframe === 'today') sd.setDate(sd.getDate());
      else if (timeframe === 'last7days') sd.setDate(sd.getDate() - 7);
      else sd.setDate(1);

      const startDate = sd.toISOString().split('T')[0];
      const endDate = new Date().toISOString().split('T')[0];

      const res = await api.get(`/reports/export?startDate=${startDate}&endDate=${endDate}`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `kirana_sales_${startDate}_to_${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      showToast('CSV report downloaded', 'success');
    } catch (err) {
      showToast('CSV export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleTallySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actualAmount) return;

    setSubmittingTally(true);
    try {
      await api.post('/reports/cash-tally', {
        actualAmount: Number(actualAmount),
        notes: notes || undefined
      });
      showToast('Cash count saved', 'success');
      setShowTallyModal(false);
      setActualAmount('');
      setNotes('');
      fetchAnalyticsData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not save the cash count', 'error');
    } finally {
      setSubmittingTally(false);
    }
  };

  if (authLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen bg-[#f7f6f2] flex items-center justify-center">
        <div className="w-9 h-9 border-2 border-brand-500/30 border-t-brand-600 rounded-full animate-spin" />
      </div>
    );
  }

  const inr = (n: number, d = 0) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
  const storeTabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'insights', label: 'Products', icon: Award },
    { id: 'inventory', label: 'What to buy', icon: Package },
    { id: 'cash', label: 'Cash tally', icon: Scale },
  ] as const;
  const isBasket = activeTab === 'basket';
  const tfLabel = { today: 'Today', last7days: 'Last 7 days', thisMonth: 'This month' }[timeframe];
  const avgBill = analytics && analytics.billsCount > 0 ? analytics.currentRevenue / analytics.billsCount : 0;
  const unitsSold = analytics ? analytics.topSellers.reduce((s, t) => s + Number(t.quantity || 0), 0) : 0;
  const topRevenue = analytics ? Math.max(1, ...analytics.topSellers.map((t) => Number(t.revenue || 0))) : 1;
  const card = 'rounded-2xl bg-white ring-1 ring-slate-200/70 shadow-card';
  const CAT_COLORS = ['#b87806', '#0f766e', '#475569', '#be123c', '#7c3aed', '#0369a1', '#a16207', '#64748b'];

  return (
    <div className="flex min-h-screen bg-[#f7f6f2] font-sans antialiased text-slate-900">
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[170] px-4 py-3 rounded-2xl text-sm font-bold shadow-2xl flex items-center gap-2.5 ${toast.type === 'success' ? 'bg-night-900 text-white' : 'bg-rose-600 text-white'}`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <AlertTriangle className="w-4 h-4" />} {toast.message}
        </div>
      )}

      <Sidebar />

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="shrink-0 bg-[#f7f6f2]/90 backdrop-blur-md border-b border-slate-200/70 px-6 lg:px-8 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-[1.75rem] font-medium leading-tight tracking-[-0.01em]">Reports</h1>
              <p className="text-sm text-slate-500 mt-0.5">{isBasket ? 'Data & visual analytics on 34 lakh real grocery orders' : 'Sales, products, stock and cash for your store'}</p>
            </div>
            {!isBasket && (
              <div className="flex items-center gap-2">
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-white ring-1 ring-slate-200 p-1">
                  {(['today', 'last7days', 'thisMonth'] as const).map((t) => (
                    <button key={t} onClick={() => setTimeframe(t)} className={`h-9 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${timeframe === t ? 'bg-night-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}>
                      {{ today: 'Today', last7days: '7 days', thisMonth: 'Month' }[t]}
                    </button>
                  ))}
                </div>
                <button onClick={handleExportCSV} disabled={exporting} className="h-11 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50">
                  {exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-brand-700" />} Export CSV
                </button>
              </div>
            )}
          </div>

          {/* Tabs */}
          <nav className="mt-4 flex items-end gap-1 overflow-x-auto hide-scrollbar" aria-label="Report sections">
            <span className="hidden md:block self-center mr-2 text-[11px] font-bold text-slate-400">Your store</span>
            {storeTabs.map((t) => (
              <button key={t.id} onClick={() => switchTab(t.id)} className={`h-11 px-4 flex items-center gap-2 text-sm font-bold border-b-2 cursor-pointer transition-colors whitespace-nowrap ${activeTab === t.id ? 'border-brand-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                <t.icon className={`w-4 h-4 ${activeTab === t.id ? 'text-brand-600' : ''}`} /> {t.label}
              </button>
            ))}
            <span className="mx-3 mb-3 h-5 w-px bg-slate-300" />
            <button onClick={() => switchTab('basket')} className={`mb-1.5 h-9 px-4 rounded-xl flex items-center gap-2 text-sm font-extrabold cursor-pointer transition whitespace-nowrap ${isBasket ? 'bg-brand-gradient text-white' : 'bg-brand-50 text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100'}`}>
              <Sparkles className="w-4 h-4" /> Basket Lab · DVA
            </button>
          </nav>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 lg:px-8 py-6">
          {isBasket ? (
            <div className="max-w-[1320px] mx-auto pb-20"><BasketLab /></div>
          ) : loading ? (
            <div className="max-w-[1320px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-5">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-36 rounded-2xl bg-white ring-1 ring-slate-200/70 animate-pulse" />)}
              <div className="md:col-span-4 h-72 rounded-2xl bg-white ring-1 ring-slate-200/70 animate-pulse" />
            </div>
          ) : !analytics ? (
            <div className={`${card} max-w-md mx-auto p-8 text-center`}>
              <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
              <h2 className="mt-3 text-lg font-extrabold">Reports could not load</h2>
              <p className="text-sm text-slate-500 mt-1">Check your connection and try again.</p>
              <button onClick={fetchAnalyticsData} className={`${btnPrimary} mx-auto mt-5`}><RefreshCw className="w-4 h-4" /> Try again</button>
            </div>
          ) : (
            <div className="max-w-[1320px] mx-auto space-y-6 pb-20">
              {/* OVERVIEW */}
              {activeTab === 'overview' && (
                <>
                  {/* headline figures: one strip, not three look-alike cards */}
                  <section className={`${card} grid grid-cols-1 divide-y divide-slate-100 md:grid-cols-[1.4fr_1fr_1fr] md:divide-x md:divide-y-0`}>
                    <div className="p-6">
                      <p className="text-sm text-slate-600">Revenue, {tfLabel.toLowerCase()}</p>
                      <p className="mt-1 text-[2.75rem] font-semibold leading-none tabular-nums tracking-tight text-slate-900">{inr(analytics.currentRevenue)}</p>
                      <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-600">
                        {analytics.prevRevenue > 0 ? (
                          <>
                            <span className="inline-flex items-center gap-1 font-semibold" style={{ color: analytics.trendPercent >= 0 ? '#15803d' : '#b91c1c' }}>
                              {analytics.trendPercent >= 0 ? <TrendingUp className="w-4 h-4" aria-hidden /> : <TrendingDown className="w-4 h-4" aria-hidden />}
                              {analytics.trendPercent >= 0 ? 'Up' : 'Down'} {Math.abs(analytics.trendPercent).toFixed(1)}%
                            </span>
                            from {inr(analytics.prevRevenue)} the period before
                          </>
                        ) : 'No sales in the period before, so nothing to compare yet'}
                      </p>
                    </div>
                    <div className="p-6">
                      <p className="text-sm text-slate-600">Bills</p>
                      <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{analytics.billsCount}</p>
                      <p className="mt-3 text-sm text-slate-500">{inr(avgBill)} per bill on average</p>
                    </div>
                    <div className="p-6">
                      <p className="text-sm text-slate-600">Units sold</p>
                      <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{unitsSold.toLocaleString('en-IN')}</p>
                      <p className="mt-3 text-sm text-slate-500">across {analytics.topSellers.length} products</p>
                    </div>
                  </section>

                  <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                    <section className={`${card} p-6`}>
                      <h3 className="font-display text-xl font-medium text-slate-900">Revenue by category</h3>
                      <p className="mt-0.5 text-sm text-slate-500">Which shelves bring in the money, {analytics.categoryBreakdown.length} categories</p>
                      {analytics.categoryBreakdown.length > 0 ? (
                        <>
                          <div className="mt-5 flex h-3 gap-[2px] overflow-hidden rounded-full" aria-hidden>
                            {analytics.categoryBreakdown.map((c, i) => (
                              <div key={i} title={`${c.name}: ${inr(c.amount)}`} style={{ width: `${(c.amount / Math.max(1, analytics.currentRevenue)) * 100}%`, background: CAT_COLORS[i % CAT_COLORS.length] }} />
                            ))}
                          </div>
                          <ul className="mt-4 divide-y divide-slate-100">
                            {analytics.categoryBreakdown.map((c, i) => {
                              const p = (c.amount / Math.max(1, analytics.currentRevenue)) * 100;
                              return (
                                <li key={i} className="grid grid-cols-[minmax(0,1fr)_5rem_3.5rem] items-center gap-3 py-2.5 text-sm">
                                  <span className="flex min-w-0 items-center gap-2.5 text-slate-800"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: CAT_COLORS[i % CAT_COLORS.length] }} /><span className="truncate">{c.name}</span></span>
                                  <span className="text-right font-semibold tabular-nums text-slate-900">{inr(c.amount)}</span>
                                  <span className="text-right tabular-nums text-slate-500">{p.toFixed(1)}%</span>
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      ) : <p className="py-14 text-center text-sm text-slate-500">No sales in this period yet.</p>}
                    </section>

                    <div className="space-y-6">
                      <section className={`${card} p-6`}>
                        <div className="flex items-baseline justify-between">
                          <h3 className="font-display text-xl font-medium text-slate-900">Top sellers</h3>
                          <button onClick={() => switchTab('insights')} className="flex cursor-pointer items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">See all <ChevronRight className="w-4 h-4" aria-hidden /></button>
                        </div>
                        <ol className="mt-3 divide-y divide-slate-100">
                          {analytics.topSellers.slice(0, 5).map((t, i) => (
                            <li key={i} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto_4.5rem] items-center gap-3 py-2.5 text-sm">
                              <span className="tabular-nums text-slate-400">{i + 1}</span>
                              <span className="truncate font-medium text-slate-900">{t.product?.name}</span>
                              <span className="tabular-nums text-slate-500">{t.quantity} sold</span>
                              <span className="text-right font-semibold tabular-nums text-slate-900">{inr(t.revenue)}</span>
                            </li>
                          ))}
                          {analytics.topSellers.length === 0 && <li className="py-6 text-center text-sm text-slate-500">No sales yet.</li>}
                        </ol>
                      </section>
                      <button onClick={() => switchTab('basket')} className="group w-full cursor-pointer rounded-2xl bg-[#fdf4d8] p-6 text-left ring-1 ring-[#ecdcae] transition-colors duration-200 hover:bg-[#fbeec6]">
                        <p className="text-sm text-[#7a5a17]">Basket Lab, the DVA analysis</p>
                        <p className="mt-1.5 font-display text-xl font-medium leading-snug text-slate-900">What do 34 lakh grocery orders say about your customers?</p>
                        <p className="mt-1.5 text-sm text-slate-600">Rush hours, items bought together, customer types and a reorder prediction model.</p>
                        <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-800">Open the analysis <ArrowUpRight className="w-4 h-4" aria-hidden /></span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* PRODUCTS */}
              {activeTab === 'insights' && (
                <section className={`${card} overflow-hidden`}>
                  <div className="p-6 flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-extrabold">Best-selling products</h3>
                      <p className="text-sm text-slate-500">Top 10 by units sold · {tfLabel.toLowerCase()}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-[56px_minmax(0,1fr)_120px_minmax(0,220px)_120px] gap-3 px-6 py-3 bg-slate-50 border-y border-slate-100 text-xs font-bold text-slate-500">
                    <span>Rank</span><span>Product</span><span className="text-right">Units</span><span>Share of top-10 revenue</span><span className="text-right">Revenue</span>
                  </div>
                  {analytics.topSellers.map((t, i) => (
                    <div key={i} className="grid grid-cols-[56px_minmax(0,1fr)_120px_minmax(0,220px)_120px] gap-3 items-center px-6 py-3.5 border-b border-slate-100 hover:bg-[#fffbf0]">
                      <span className={`h-9 w-9 rounded-xl flex items-center justify-center text-sm font-extrabold ${i === 0 ? 'bg-brand-gradient text-white' : i < 3 ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-600'}`}>{i + 1}</span>
                      <div className="min-w-0">
                        <p className="text-[15px] font-bold truncate">{t.product?.name}</p>
                        <p className="text-xs text-slate-500">{t.product?.unit || 'unit'} · ₹{Number(t.product?.sellingPrice || 0).toFixed(0)} each</p>
                      </div>
                      <span className="text-right text-[15px] font-extrabold tabular-nums">{t.quantity}</span>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-brand-gradient" style={{ width: `${(Number(t.revenue) / topRevenue) * 100}%` }} /></div>
                      <span className="text-right text-[15px] font-extrabold tabular-nums">{inr(t.revenue)}</span>
                    </div>
                  ))}
                  {analytics.topSellers.length === 0 && <p className="py-16 text-center text-sm text-slate-500">No sales in this period yet.</p>}
                </section>
              )}

              {/* WHAT TO BUY (sales based) */}
              {activeTab === 'inventory' && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className={`${card} p-6`}>
                      <ArrowUpRight className="w-5 h-5 text-emerald-600" />
                      <p className="mt-4 text-sm font-semibold text-slate-500">Buy more</p>
                      <p className="text-3xl font-extrabold tabular-nums text-emerald-700">{analytics.buyMore.length}</p>
                      <p className="text-xs text-slate-500 mt-1">Selling the same or more than before</p>
                    </div>
                    <div className={`${card} p-6`}>
                      <ArrowDownRight className="w-5 h-5 text-rose-600" />
                      <p className="mt-4 text-sm font-semibold text-slate-500">Buy less</p>
                      <p className="text-3xl font-extrabold tabular-nums text-rose-600">{analytics.buyLess.length}</p>
                      <p className="text-xs text-slate-500 mt-1">Sales dropped compared with before</p>
                    </div>
                    <div className="rounded-2xl bg-[#fdf4d8] ring-1 ring-[#ecdcae] text-slate-900 p-6">
                      <Clock className="w-5 h-5 text-slate-500" />
                      <p className="mt-4 text-sm font-semibold text-slate-600">Not selling</p>
                      <p className="text-3xl font-extrabold tabular-nums">{analytics.notSellingCount}</p>
                      <p className="text-xs text-slate-600 mt-1">No sale in this period or the one before. Skip on the next order.</p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-500 -mt-1">Based only on what sold ({tfLabel.toLowerCase()}) against the period before it. Stock counts are not used.</p>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {[
                      { title: 'Buy more of these', sub: 'Order at least the suggested quantity next time', list: analytics.buyMore, up: true, empty: 'No sales yet in this period.' },
                      { title: 'Buy less of these', sub: 'Sales are falling; order only what sold', list: analytics.buyLess, up: false, empty: 'Nothing is selling less than before.' },
                    ].map((g) => (
                      <section key={g.title} className={`${card} p-6`}>
                        <h3 className="text-lg font-extrabold">{g.title}</h3>
                        <p className="text-sm text-slate-500">{g.sub}</p>
                        <ul className="mt-4 space-y-2">
                          {g.list.map((m: any, i: number) => (
                            <li key={i} className="flex items-center gap-3 rounded-2xl px-3 py-3 ring-1 ring-slate-100 hover:bg-slate-50">
                              <span className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${g.up ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'}`}>
                                {g.up ? <ArrowUpRight className="w-[18px] h-[18px]" /> : <ArrowDownRight className="w-[18px] h-[18px]" />}
                              </span>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold truncate">{m.product?.name}</p>
                                <p className="text-xs text-slate-500 tabular-nums">
                                  {m.qtySold} sold · {m.prevQty} before
                                  {m.prevQty > 0 && <span className={g.up ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}> · {m.change > 0 ? '+' : ''}{m.change}%</span>}
                                </p>
                              </div>
                              <span className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${g.up ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
                                {m.suggestQty > 0 ? `Order ~${m.suggestQty}` : 'Skip'}
                              </span>
                            </li>
                          ))}
                          {g.list.length === 0 && <li className="py-10 text-center"><CheckCircle2 className="w-7 h-7 text-green-500 mx-auto" /><p className="mt-2 text-sm font-semibold text-slate-600">{g.empty}</p></li>}
                        </ul>
                      </section>
                    ))}
                  </div>
                </>
              )}

              {/* CASH TALLY */}
              {activeTab === 'cash' && (
                <section className={`${card} overflow-hidden`}>
                  <div className="p-6 flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-extrabold">Cash tally</h3>
                      <p className="text-sm text-slate-500">Count the cash drawer and compare it with today's cash bills.</p>
                    </div>
                    <button onClick={openTally} className={btnPrimary}><Plus className="w-4 h-4" /> Count cash</button>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_120px_120px_140px_minmax(0,1fr)] gap-3 px-6 py-3 bg-slate-50 border-y border-slate-100 text-xs font-bold text-slate-500">
                    <span>Date</span><span>Counted by</span><span className="text-right">Expected</span><span className="text-right">Counted</span><span className="text-right">Difference</span><span>Note</span>
                  </div>
                  {tallies.map((t) => {
                    const diff = Number(t.difference);
                    return (
                      <div key={t.id} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_120px_120px_140px_minmax(0,1fr)] gap-3 items-center px-6 py-3.5 border-b border-slate-100 text-sm">
                        <span className="font-semibold">{new Date(t.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} <span className="text-slate-500 font-normal">{new Date(t.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span></span>
                        <span className="truncate">{t.user?.name || 'Staff'}</span>
                        <span className="text-right tabular-nums text-slate-600">{inr(Number(t.expectedAmount))}</span>
                        <span className="text-right tabular-nums font-extrabold">{inr(Number(t.actualAmount))}</span>
                        <span className="text-right">
                          <span className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${diff === 0 ? 'bg-green-50 text-green-700' : diff < 0 ? 'bg-rose-50 text-rose-700' : 'bg-sky-50 text-sky-800'}`}>
                            {diff === 0 ? 'Matched' : `${diff < 0 ? 'Short' : 'Extra'} ${inr(Math.abs(diff))}`}
                          </span>
                        </span>
                        <span className="truncate text-slate-500" title={t.notes || ''}>{t.notes || '—'}</span>
                      </div>
                    );
                  })}
                  {tallies.length === 0 && (
                    <div className="py-16 text-center">
                      <Scale className="w-9 h-9 text-slate-300 mx-auto" />
                      <p className="mt-2 font-bold">No cash counts yet</p>
                      <p className="text-sm text-slate-500">Count your drawer at closing time to catch mistakes early.</p>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </main>

      <Modal open={showTallyModal} onClose={() => setShowTallyModal(false)} title="Count cash" subtitle="Compare the drawer with today's cash bills" icon={Scale} size="sm"
        footer={<div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setShowTallyModal(false)} className={btnSecondary}>Cancel</button>
          <button type="submit" form="tally-form" disabled={submittingTally || !actualAmount} className={btnPrimary}><Check className="w-4 h-4" /> {submittingTally ? 'Saving…' : 'Save count'}</button>
        </div>}>
        <form id="tally-form" onSubmit={handleTallySubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-50 ring-1 ring-slate-100 p-4">
              <p className="text-xs font-semibold text-slate-500">Cash bills today</p>
              <p className="text-2xl font-extrabold tabular-nums">{cashToday === null ? '…' : inr(cashToday)}</p>
            </div>
            <div className={`rounded-2xl p-4 ring-1 ${actualAmount === '' || cashToday === null ? 'bg-slate-50 ring-slate-100' : Number(actualAmount) - cashToday === 0 ? 'bg-green-50 ring-green-100' : Number(actualAmount) < cashToday ? 'bg-rose-50 ring-rose-100' : 'bg-sky-50 ring-sky-100'}`}>
              <p className="text-xs font-semibold text-slate-500">Difference</p>
              <p className="text-2xl font-extrabold tabular-nums">{actualAmount === '' || cashToday === null ? '—' : `${Number(actualAmount) - cashToday >= 0 ? '+' : '−'}${inr(Math.abs(Number(actualAmount) - cashToday))}`}</p>
            </div>
          </div>
          <div>
            <label className={fieldLabel}>Cash in drawer *</label>
            <div className="flex items-center h-16 rounded-2xl bg-white ring-2 ring-brand-200 focus-within:ring-brand-500">
              <span className="pl-5 pr-2 text-2xl font-extrabold text-slate-400">₹</span>
              <input autoFocus value={actualAmount} onChange={(e) => setActualAmount(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="0" className="flex-1 h-full bg-transparent outline-none text-3xl font-extrabold tabular-nums" />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {[10, 50, 100, 200, 500].map((v) => (
                <button key={v} type="button" onClick={() => setActualAmount(String((Number(actualAmount) || 0) + v))} className="h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-bold tabular-nums cursor-pointer">+₹{v}</button>
              ))}
              <button type="button" onClick={() => setActualAmount('')} className="h-9 px-3.5 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-100 cursor-pointer">Clear</button>
            </div>
          </div>
          <div>
            <label className={fieldLabel}>Note</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. ₹50 given as change from wallet" className={fieldInput} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
