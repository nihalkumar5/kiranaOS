'use client';

import React, { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  Zap,
  Boxes,
  BookOpen,
  BarChart2,
  Globe,
  Settings,
  Sparkles,
  Command,
  Store,
  LogOut,
  X,
  Keyboard
} from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Logo from '@/components/Logo';

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, store, logout } = useAuth();
  const [showShortcuts, setShowShortcuts] = useState(false);

  const menuItems = [
    { icon: <LayoutDashboard className="w-[18px] h-[18px]" />, label: 'Dashboard', path: '/dashboard' },
    { icon: <Zap className="w-[18px] h-[18px]" />, label: 'POS Billing', path: '/pos', badge: 'FAST' },
    { icon: <BookOpen className="w-[18px] h-[18px]" />, label: 'Credit Ledger', path: '/credit', badgeColor: 'bg-amber-100 text-amber-800' },
    { icon: <Boxes className="w-[18px] h-[18px]" />, label: 'Inventory', path: '/inventory' },
    { icon: <BarChart2 className="w-[18px] h-[18px]" />, label: 'Reports', path: '/reports' },
    { icon: <Globe className="w-[18px] h-[18px]" />, label: 'Online Store', path: '/storefront-builder' },
    { icon: <Settings className="w-[18px] h-[18px]" />, label: 'Settings', path: '/settings' },
  ];

  const shortcuts = [
    { key: 'F2', desc: 'Search products' },
    { key: 'F3', desc: 'Add a new product' },
    { key: 'F4', desc: 'Select customer' },
    { key: 'F9', desc: 'Pay by cash' },
    { key: 'F10', desc: 'Pay by UPI' },
    { key: 'F12', desc: 'Open bill / place order' },
    { key: 'Enter', desc: 'Add highlighted search result' },
    { key: 'V', desc: 'Open Kirana AI' },
    { key: 'Esc', desc: 'Close popup' },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col flex-shrink-0 sticky top-0 bg-aurora text-white h-screen w-[256px] p-4 justify-between z-30 select-none overflow-hidden">
        {/* Top: Logo & Store Header */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between px-2 pt-1">
            <Logo size="md" dark />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] px-2 py-0.5 rounded-full bg-white/10 text-brand-200 ring-1 ring-white/15">
              Pro
            </span>
          </div>

          {/* Active Store Card */}
          <div className="bg-white/[0.07] ring-1 ring-white/10 backdrop-blur-sm rounded-2xl p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-[0_6px_16px_-6px_rgba(0,0,0,0.5)] flex-shrink-0">
              <img src="/icons/kirana/basket.png" alt="" className="w-7 h-7" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-[13px] font-bold text-white truncate m-0">
                {store?.name || 'Kirana Supermart'}
              </h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_8px_#4ade80] flex-shrink-0" />
                <span className="text-[11px] font-medium text-brand-200/80 truncate">
                  Counter Active
                </span>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1 mt-2">
            <span className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-200/50">Menu</span>
            {menuItems.map((item) => {
              const isActive = pathname === item.path || (item.path !== '/' && pathname.startsWith(item.path + '/'));
              return (
                <button
                  key={item.label}
                  onClick={() => router.push(item.path)}
                  className={`relative flex items-center justify-between px-3 py-2.5 rounded-xl text-[13.5px] font-semibold transition-colors duration-150 text-left cursor-pointer ${
                    isActive
                      ? 'bg-white text-night-800 shadow-[0_8px_24px_-8px_rgba(220,152,12,0.65)]'
                      : 'text-brand-100/75 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${isActive ? 'bg-brand-gradient text-white' : 'bg-white/[0.06] text-brand-200'}`}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[9.5px] font-extrabold tracking-wide px-1.5 py-0.5 rounded-md ${isActive ? 'bg-brand-50 text-brand-700' : 'bg-white/10 text-brand-200'}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom: Voice Assistant Banner, Shortcuts & User Card */}
        <div className="flex flex-col gap-2.5 pt-3 border-t border-white/10">
          {/* Kirana AI copilot */}
          <button
            onClick={() => window.dispatchEvent(new CustomEvent('kirana_toggle_voice'))}
            aria-label="Open Kirana AI"
            title="Kirana AI (V)"
            className="group w-full flex items-center gap-3 p-2 pr-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] ring-1 ring-white/15 shadow-[0_14px_30px_-16px_rgba(220,152,12,0.9)] transition-colors cursor-pointer text-left"
          >
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient ring-1 ring-white/25">
              <Sparkles className="w-[18px] h-[18px] text-white" />
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-green-400 ring-2 ring-night-800" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[13px] font-bold text-white">Kirana AI</span>
              <span className="block text-[11px] text-brand-200/80">Ask or speak</span>
            </span>
            <kbd className="rounded-md bg-white/10 ring-1 ring-white/15 px-1.5 py-0.5 text-[10px] font-mono text-brand-100">V</kbd>
          </button>

          {/* Shortcuts Trigger */}
          <button
            onClick={() => setShowShortcuts(true)}
            className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-brand-200/70 hover:text-white hover:bg-white/[0.06] text-xs font-medium transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Keyboard className="w-3.5 h-3.5" />
              <span>Keyboard Shortcuts</span>
            </div>
            <span className="text-[10px] bg-white/10 text-brand-100 px-1.5 py-0.5 rounded font-mono font-bold">?</span>
          </button>

          {/* User Profile / Logout */}
          <div className="flex items-center justify-between p-2 rounded-xl bg-white/[0.06] ring-1 ring-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-brand-gradient text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                {user?.name ? user.name.slice(0, 1).toUpperCase() : 'A'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate m-0 leading-tight">
                  {user?.name || 'Admin Cashier'}
                </p>
                <p className="text-[10px] font-semibold text-brand-300 uppercase tracking-wider m-0">
                  {user?.role || 'ADMIN'}
                </p>
              </div>
            </div>
            <button
              onClick={() => logout()}
              title="Logout"
              aria-label="Logout"
              className="p-1.5 rounded-lg text-brand-200/70 hover:text-rose-300 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-[90] flex items-center justify-around px-2 py-2 pb-safe shadow-[0_-4px_24px_rgba(0,0,0,0.04)]">
        {menuItems.map((item) => {
          const isActive = pathname === item.path || (item.path !== '/' && pathname.startsWith(item.path + '/'));
          return (
            <button
              key={item.label}
              onClick={() => router.push(item.path)}
              className={`flex flex-col items-center justify-center gap-1 w-full py-1 rounded-xl transition-all duration-200 ${
                isActive ? 'text-emerald-700 -translate-y-1' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div className={`p-2 rounded-xl ${isActive ? 'bg-emerald-100 shadow-sm border border-emerald-200/60' : 'p-1.5'}`}>
                {React.cloneElement(item.icon as React.ReactElement<{ className?: string }>, {
                  className: isActive ? 'w-5 h-5 stroke-[2.5px]' : 'w-5 h-5',
                })}
              </div>
              <span className={`text-[10px] tracking-tight ${isActive ? 'font-black' : 'font-semibold'}`}>
                {item.label.replace('Online Store', 'Store').replace('POS Billing', 'POS').replace('Credit Ledger', 'Credit')}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Keyboard Shortcuts Modal */}
      <Modal open={showShortcuts} onClose={() => setShowShortcuts(false)} title="Keyboard shortcuts" subtitle="Bill faster without the mouse" icon={Command} size="sm">
        <ul className="space-y-1">
          {shortcuts.map((sc) => (
            <li key={sc.key} className="flex items-center justify-between rounded-2xl px-3 py-2.5 hover:bg-slate-50">
              <span className="text-[15px] font-semibold text-slate-800">{sc.desc}</span>
              <kbd className="min-w-[44px] text-center rounded-lg bg-slate-100 ring-1 ring-slate-200 px-2.5 py-1 font-mono text-sm font-bold text-slate-900 shadow-[0_2px_0_#cbd5e1]">{sc.key}</kbd>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
