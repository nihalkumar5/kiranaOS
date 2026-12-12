'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { playSuccessSound } from '@/lib/sounds';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap,
  TrendingUp,
  CreditCard,
  Coins,
  Receipt,
  BookOpen,
  Boxes,
  AlertTriangle,
  ArrowUpRight,
  ArrowRight,
  ShoppingBag,
  Sparkles,
  Store,
  ChevronRight,
  Clock,
  Package,
  Layers,
  BarChart3,
  ExternalLink,
  TrendingDown,
  Banknote,
  Smartphone,
  Users
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';

interface BestSeller {
  name: string;
  brand: string;
  unit: string;
  price: string;
  quantitySold: number;
}

interface CategorySales {
  name: string;
  value: number;
}

interface LowStockItem {
  id: string;
  name: string;
  stock: string;
  unit: string;
}

interface DashboardStats {
  todaySales: number;
  billsCount: number;
  cashSales: number;
  upiSales: number;
  cardSales: number;
  creditSales?: number;
  yesterdaySales?: number;
  last7Days?: { date: string; label: string; value: number; bills: number }[];
  recentOrders?: { id: string; billNumber: string; createdAt: string; customer: string | null; amount: number; paymentMode: string; items: number }[];
  totalCreditDue?: number;
  bestSellers: BestSeller[];
  categorySales: CategorySales[];
  lowStock: {
    count: number;
    items: LowStockItem[];
  };
}

export default function DashboardPage() {
  const { user, store, loading: authLoading } = useAuth();
  const router = useRouter();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  const [orderAlert, setOrderAlert] = useState<{
    billNumber: string;
    totalAmount: string;
    paymentMode: string;
    cashier: string;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && user && user.role !== 'ADMIN') {
      router.push('/pos');
    }
  }, [user, authLoading, router]);

  const fetchStats = async () => {
    try {
      const response = await api.get('/dashboard');
      setStats(response.data.data);
    } catch (e) {
      console.error('Failed to load stats', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      fetchStats();
    }
  }, [user]);

  useEffect(() => {
    if (!store?.id || !user || user.role !== 'ADMIN') return;

    const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || '';
    if (!SOCKET_URL) return;

    const socket = io(SOCKET_URL, {
      query: { storeId: store.id },
      transports: ['websocket', 'polling'],
      autoConnect: false,
    });

    socket.connect();

    socket.on('new-order', (order: any) => {
      playSuccessSound();
      setOrderAlert({
        billNumber: order.billNumber,
        totalAmount: Number(order.totalAmount).toFixed(0),
        paymentMode: order.paymentMode,
        cashier: order.user?.name || 'Cashier',
      });
      setTimeout(() => setOrderAlert(null), 5000);
      fetchStats();
    });

    return () => { socket.disconnect(); };
  }, [store]);

  if (authLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="flex-1 min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
      </div>
    );
  }

  const todaySales = stats?.todaySales || 0;
  const billsCount = stats?.billsCount || 0;
  const totalCreditDue = stats?.totalCreditDue || 0;
  const yesterday = stats?.yesterdaySales || 0;
  const avgBill = billsCount > 0 ? Math.round(todaySales / billsCount) : 0;
  const delta = yesterday > 0 ? Math.round(((todaySales - yesterday) / yesterday) * 100) : null;
  const week = stats?.last7Days || [];
  const weekMax = Math.max(1, ...week.map((d) => d.value));
  const weekTotal = week.reduce((a, d) => a + d.value, 0);

  const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const split = [
    { key: 'Cash', value: stats?.cashSales || 0, color: '#b87806', icon: Banknote },
    { key: 'UPI', value: stats?.upiSales || 0, color: '#0f766e', icon: Smartphone },
    { key: 'Card', value: stats?.cardSales || 0, color: '#475569', icon: CreditCard },
    { key: 'Credit', value: stats?.creditSales || 0, color: '#e11d48', icon: BookOpen },
  ];
  const maxCategorySales = stats?.categorySales.reduce((max, cat) => Math.max(max, cat.value), 1) || 1;
  const modeStyle: Record<string, string> = {
    CASH: 'bg-brand-50 text-brand-800 ring-brand-200',
    UPI: 'bg-teal-50 text-teal-800 ring-teal-200',
    CARD: 'bg-slate-100 text-slate-700 ring-slate-200',
    CREDIT: 'bg-rose-50 text-rose-700 ring-rose-200',
  };

  const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
    <section className={`rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card ${className}`}>{children}</section>
  );
  const CardHead = ({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) => (
    <div className="flex items-start justify-between gap-3 px-6 pt-5">
      <div>
        <h2 className="text-base font-extrabold tracking-tight text-slate-900">{title}</h2>
        {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      </div>
      {action}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f7f6f2] font-sans antialiased text-slate-900">
      {/* Live Order Push Toast */}
      <AnimatePresence>
        {orderAlert && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed bottom-6 right-6 z-50 bg-slate-950 text-white p-4 rounded-2xl shadow-2xl border border-slate-800 flex items-center gap-3.5 max-w-sm"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 fill-current animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                  New Order • {orderAlert.paymentMode}
                </span>
                <span className="text-xs font-mono font-black text-white">
                  ₹{orderAlert.totalAmount}
                </span>
              </div>
              <p className="text-xs text-slate-300 font-medium truncate m-0 mt-0.5">
                Bill #{orderAlert.billNumber} • {orderAlert.cashier}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Sidebar />

      <div className="flex-1 flex flex-col h-screen overflow-y-auto pb-24 md:pb-12">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-[#f7f6f2]/85 backdrop-blur-md border-b border-slate-200/70 px-6 lg:px-10 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-500">{today}</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {greeting}, {user?.name?.split(' ')[0] || 'there'}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-white ring-1 ring-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600">
              <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" /> {store?.name || 'Store'} · Live
            </span>
            <button onClick={() => router.push('/credit')} className="h-11 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-sm font-bold text-slate-800 flex items-center gap-2 cursor-pointer transition">
              <BookOpen className="w-4 h-4 text-brand-700" /> Credit ledger
            </button>
            <button onClick={() => router.push('/pos')} className="h-11 px-5 rounded-xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(184,120,6,0.95)] hover:brightness-110 flex items-center gap-2 cursor-pointer transition">
              <Zap className="w-4 h-4" /> Open POS <kbd className="rounded-md bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">F2</kbd>
            </button>
          </div>
        </header>

        <main className="px-6 lg:px-10 py-8 max-w-[1440px] w-full mx-auto space-y-6">
          {loading && !stats ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-48 rounded-3xl bg-white ring-1 ring-slate-200/70 animate-pulse" />)}
            </div>
          ) : (
            <>
              {/* Row 1: hero + side stats */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <section className="xl:col-span-2 rounded-3xl bg-aurora text-white p-7 shadow-[0_30px_60px_-30px_rgba(13,11,8,0.8)] grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-8">
                  <div className="flex flex-col">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-200/80">Today's revenue</p>
                    <p className="mt-2 text-6xl font-extrabold tabular-nums tracking-tight">{inr(todaySales)}</p>
                    <div className="mt-3 flex items-center gap-2 text-sm">
                      {delta === null ? (
                        <span className="text-brand-100/70">No sales yesterday to compare</span>
                      ) : (
                        <>
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${delta >= 0 ? 'bg-green-400/15 text-green-300' : 'bg-rose-400/15 text-rose-300'}`}>
                            {delta >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />} {delta >= 0 ? '+' : ''}{delta}%
                          </span>
                          <span className="text-brand-100/70">vs yesterday ({inr(yesterday)})</span>
                        </>
                      )}
                    </div>
                    <div className="mt-auto pt-8 grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-4">
                        <p className="text-xs text-brand-100/70">Bills today</p>
                        <p className="mt-1 text-2xl font-extrabold tabular-nums">{billsCount}</p>
                      </div>
                      <div className="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-4">
                        <p className="text-xs text-brand-100/70">Average bill</p>
                        <p className="mt-1 text-2xl font-extrabold tabular-nums">{inr(avgBill)}</p>
                      </div>
                    </div>
                  </div>

                  {/* 7-day bars */}
                  <div className="flex flex-col">
                    <div className="flex items-baseline justify-between">
                      <p className="text-sm font-bold text-white">Last 7 days</p>
                      <p className="text-sm text-brand-100/70 tabular-nums">{inr(weekTotal)} total</p>
                    </div>
                    <div className="mt-4 flex-1 min-h-[180px] flex items-end gap-2" role="img" aria-label="Revenue for the last 7 days">
                      {week.map((d, i) => {
                        const isToday = i === week.length - 1;
                        const h = Math.max(4, Math.round((d.value / weekMax) * 100));
                        return (
                          <div key={d.date} className="group relative flex-1 h-full flex flex-col items-center justify-end gap-2">
                            <div className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-10">
                              {inr(d.value)} · {d.bills} bills
                            </div>
                            <div className="w-full flex-1 flex items-end">
                              <div
                                className={`w-full rounded-t-[4px] transition-colors ${isToday ? 'bg-[linear-gradient(180deg,#fbc94a,#dc980c)]' : 'bg-white/15 group-hover:bg-white/30'}`}
                                style={{ height: `${h}%` }}
                              />
                            </div>
                            <span className={`text-xs font-semibold ${isToday ? 'text-brand-300' : 'text-brand-100/60'}`}>{isToday ? 'Today' : d.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-6">
                  <button onClick={() => router.push('/credit')} className="text-left rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card p-6 hover:ring-brand-300 transition cursor-pointer group">
                    <div className="flex items-center justify-between">
                      <span className="h-11 w-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center"><BookOpen className="w-5 h-5" /></span>
                      <ArrowUpRight className="w-5 h-5 text-slate-300 group-hover:text-brand-600 transition-colors" />
                    </div>
                    <p className="mt-5 text-sm font-semibold text-slate-500">Credit outstanding</p>
                    <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight text-slate-900">{inr(totalCreditDue)}</p>
                    <p className="mt-1 text-sm text-slate-500">Money customers owe you</p>
                  </button>
                  <button onClick={() => router.push('/inventory')} className="text-left rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card p-6 hover:ring-brand-300 transition cursor-pointer group">
                    <div className="flex items-center justify-between">
                      <span className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center"><AlertTriangle className="w-5 h-5" /></span>
                      <ArrowUpRight className="w-5 h-5 text-slate-300 group-hover:text-brand-600 transition-colors" />
                    </div>
                    <p className="mt-5 text-sm font-semibold text-slate-500">Low stock</p>
                    <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight text-slate-900">{stats?.lowStock.count || 0} <span className="text-lg font-bold text-slate-400">items</span></p>
                    <p className="mt-1 text-sm text-slate-500">5 or fewer units left</p>
                  </button>
                </div>
              </div>

              {/* Row 2: payment split · categories · low stock */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card>
                  <CardHead title="Payment split" sub="How customers paid today" />
                  <div className="px-6 pb-6 pt-5">
                    <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Payment split bar">
                      {split.filter((x) => x.value > 0).map((x) => (
                        <div key={x.key} style={{ width: `${(x.value / Math.max(todaySales, 1)) * 100}%`, background: x.color }} title={`${x.key}: ${inr(x.value)}`} />
                      ))}
                    </div>
                    <ul className="mt-5 space-y-3">
                      {split.map((x) => {
                        const pct = todaySales > 0 ? Math.round((x.value / todaySales) * 100) : 0;
                        return (
                          <li key={x.key} className="flex items-center gap-3">
                            <span className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ background: `${x.color}14`, color: x.color }}><x.icon className="w-[18px] h-[18px]" /></span>
                            <span className="flex-1 text-[15px] font-semibold text-slate-800">{x.key}</span>
                            <span className="text-sm text-slate-500 tabular-nums w-10 text-right">{pct}%</span>
                            <span className="text-[15px] font-extrabold text-slate-900 tabular-nums w-20 text-right">{inr(x.value)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </Card>

                <Card>
                  <CardHead title="Top categories" sub="Revenue by category today" />
                  <div className="px-6 pb-6 pt-5 space-y-4">
                    {(stats?.categorySales || []).length === 0 && <p className="py-10 text-center text-sm text-slate-500">No sales yet today.</p>}
                    {(stats?.categorySales || []).slice(0, 5).map((c) => (
                      <div key={c.name}>
                        <div className="flex items-baseline justify-between text-sm">
                          <span className="font-semibold text-slate-800 truncate pr-3">{c.name}</span>
                          <span className="font-extrabold text-slate-900 tabular-nums">{inr(c.value)}</span>
                        </div>
                        <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${(c.value / maxCategorySales) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="flex flex-col">
                  <CardHead
                    title="Restock soon"
                    sub="Items running low"
                    action={<span className="rounded-full bg-rose-50 text-rose-700 ring-1 ring-rose-200 px-2.5 py-1 text-xs font-bold">{stats?.lowStock.count || 0} alerts</span>}
                  />
                  <ul className="px-3 pt-3 flex-1">
                    {(stats?.lowStock.items || []).length === 0 && <li className="py-10 text-center text-sm text-slate-500">All items are well stocked.</li>}
                    {(stats?.lowStock.items || []).slice(0, 5).map((it) => (
                      <li key={it.id} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-slate-50">
                        <span className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center"><Package className="w-[18px] h-[18px]" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold text-slate-900 truncate">{it.name}</span>
                          <span className="block text-sm text-rose-600 font-medium">{Number(it.stock)} left</span>
                        </span>
                        <button onClick={() => router.push('/inventory')} className="h-9 px-3.5 rounded-xl bg-brand-50 text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100 text-sm font-bold cursor-pointer transition-colors">Restock</button>
                      </li>
                    ))}
                  </ul>
                  <button onClick={() => router.push('/inventory')} className="mx-6 mb-5 mt-2 pt-4 border-t border-slate-100 flex items-center justify-between text-sm font-bold text-brand-700 hover:text-brand-800 cursor-pointer">
                    Go to inventory <ArrowRight className="w-4 h-4" />
                  </button>
                </Card>
              </div>

              {/* Row 3: best sellers · recent bills */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                <Card className="lg:col-span-2">
                  <CardHead title="Best sellers" sub="Most sold items today" />
                  <ul className="px-3 pt-3 pb-4">
                    {(stats?.bestSellers || []).length === 0 && <li className="py-10 text-center text-sm text-slate-500">No sales yet today.</li>}
                    {(stats?.bestSellers || []).map((p, i) => (
                      <li key={p.name} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-slate-50">
                        <span className={`h-9 w-9 rounded-xl flex items-center justify-center text-sm font-extrabold ${i === 0 ? 'bg-brand-gradient text-white' : 'bg-slate-100 text-slate-600'}`}>{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold text-slate-900 truncate">{p.name}</span>
                          <span className="block text-sm text-slate-500">{inr(Number(p.price))} · {p.unit}</span>
                        </span>
                        <span className="text-sm font-extrabold text-slate-900 tabular-nums">{p.quantitySold} sold</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card className="lg:col-span-3 overflow-hidden">
                  <CardHead
                    title="Recent bills"
                    sub="Latest orders from the counter"
                    action={<button onClick={() => router.push('/reports')} className="text-sm font-bold text-brand-700 hover:text-brand-800 flex items-center gap-1 cursor-pointer">All reports <ArrowRight className="w-4 h-4" /></button>}
                  />
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-[0.12em] text-slate-500 border-y border-slate-100 bg-slate-50/70">
                          <th className="px-6 py-3 font-bold">Bill</th>
                          <th className="px-3 py-3 font-bold">Customer</th>
                          <th className="px-3 py-3 font-bold">Payment</th>
                          <th className="px-3 py-3 font-bold">Time</th>
                          <th className="px-6 py-3 font-bold text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(stats?.recentOrders || []).length === 0 && (
                          <tr><td colSpan={5} className="px-6 py-10 text-center text-slate-500">No bills yet today.</td></tr>
                        )}
                        {(stats?.recentOrders || []).map((o) => (
                          <tr key={o.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                            <td className="px-6 py-3.5 font-mono text-[13px] font-semibold text-slate-700">#{o.billNumber}</td>
                            <td className="px-3 py-3.5">
                              <span className="flex items-center gap-2 font-semibold text-slate-800">
                                <span className="h-7 w-7 rounded-full bg-slate-100 flex items-center justify-center text-[11px] font-bold text-slate-500">{o.customer ? o.customer.split(' ').map((w) => w[0]).join('').slice(0, 2) : <Users className="w-3.5 h-3.5" />}</span>
                                {o.customer || 'Walk-in'}
                              </span>
                            </td>
                            <td className="px-3 py-3.5"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${modeStyle[o.paymentMode] || modeStyle.CARD}`}>{o.paymentMode === 'CREDIT' ? 'Credit' : o.paymentMode === 'CASH' ? 'Cash' : o.paymentMode === 'CARD' ? 'Card' : 'UPI'}</span></td>
                            <td className="px-3 py-3.5 text-slate-500 tabular-nums">{new Date(o.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</td>
                            <td className="px-6 py-3.5 text-right font-extrabold text-slate-900 tabular-nums">{inr(o.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
