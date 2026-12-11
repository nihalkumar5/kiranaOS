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
  ChevronRight,
  LogOut,
  X,
  Keyboard
} from 'lucide-react';
import Logo from '@/components/Logo';

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, store, logout } = useAuth();
  const [showShortcuts, setShowShortcuts] = useState(false);

  const menuItems = [
    { icon: <LayoutDashboard className="w-[18px] h-[18px]" />, label: 'Dashboard', path: '/dashboard' },
    { icon: <Zap className="w-[18px] h-[18px]" />, label: 'POS Billing', path: '/pos', badge: 'FAST' },
    { icon: <BookOpen className="w-[18px] h-[18px]" />, label: 'Udhaar Khata', path: '/credit', badgeColor: 'bg-amber-100 text-amber-800' },
    { icon: <Boxes className="w-[18px] h-[18px]" />, label: 'Inventory', path: '/inventory' },
    { icon: <BarChart2 className="w-[18px] h-[18px]" />, label: 'Reports', path: '/reports' },
    { icon: <Globe className="w-[18px] h-[18px]" />, label: 'Online Store', path: '/storefront-builder' },
    { icon: <Settings className="w-[18px] h-[18px]" />, label: 'Settings', path: '/settings' },
  ];

  const shortcuts = [
    { key: 'F2', desc: 'Barcode / Item Search Focus' },
    { key: 'F4', desc: 'Customer Mobile Lookup' },
    { key: 'F8', desc: 'Hold / Park Active Cart' },
    { key: 'F9', desc: 'Quick Pay (Cash)' },
    { key: 'F10', desc: 'Quick Pay (UPI QR)' },
    { key: 'Esc', desc: 'Clear Current Cart' },
    { key: 'Space', desc: 'Hold to Speak (Voice AI)' },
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
                      ? 'bg-white text-night-800 shadow-[0_8px_24px_-8px_rgba(124,92,255,0.65)]'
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
          {/* Quick Voice Prompt Trigger */}
          <button
            onClick={() => {
              window.dispatchEvent(new CustomEvent('kirana_toggle_voice'));
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold shadow-[0_10px_24px_-10px_rgba(124,92,255,0.9)] ring-1 ring-white/20 hover:brightness-110 transition-all group cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
              <span>Bol Kar Kaam Karein</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 opacity-70 group-hover:translate-x-0.5 transition-transform" />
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
                {item.label.replace('Online Store', 'Store').replace('POS Billing', 'POS').replace('Udhaar Khata', 'Khata')}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Command className="w-4 h-4 text-emerald-600" />
                <h3 className="font-black text-sm text-slate-900 m-0">POS Keyboard Shortcuts</h3>
              </div>
              <button
                onClick={() => setShowShortcuts(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 divide-y divide-slate-100">
              {shortcuts.map((sc) => (
                <div key={sc.key} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{sc.desc}</span>
                  <kbd className="px-2.5 py-1 bg-slate-100 border border-slate-300 rounded-lg font-mono font-black text-slate-900 shadow-2xs">
                    {sc.key}
                  </kbd>
                </div>
              ))}
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
              <p className="text-[11px] text-slate-500 font-medium m-0">
                Press any function key anytime in POS for instant lightning speed.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
