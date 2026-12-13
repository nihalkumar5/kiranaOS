'use client';

import React, { useEffect, useState } from 'react';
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
  Keyboard,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  FileDown
} from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Logo from '@/components/Logo';

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, store, logout } = useAuth();
  const [showShortcuts, setShowShortcuts] = useState(false);
  // collapsed = icon-only rail; remembered on this device
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => { setCollapsed(localStorage.getItem('kos_sidebar_collapsed') === '1'); }, []);
  const toggleCollapsed = () => setCollapsed(c => { localStorage.setItem('kos_sidebar_collapsed', c ? '0' : '1'); return !c; });

  const menuItems = [
    { icon: <LayoutDashboard className="w-[18px] h-[18px]" />, label: 'Dashboard', path: '/dashboard' },
    { icon: <Zap className="w-[18px] h-[18px]" />, label: 'POS Billing', path: '/pos' },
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
      <aside className={`hidden md:flex flex-col flex-shrink-0 sticky top-0 h-screen justify-between border-r border-slate-200 bg-[#fbfaf6] text-slate-700 z-30 select-none overflow-hidden transition-[width] duration-200 ease-out ${collapsed ? 'w-[72px] px-3 py-4' : 'w-[248px] p-4'}`}>
        {/* Top: logo, store, menu */}
        <div className="flex flex-col gap-5">
          <div className={`flex items-center pt-1 ${collapsed ? 'flex-col gap-3' : 'justify-between px-2'}`}>
            {collapsed ? <img src="/icons/kirana/basket.png" alt="KiranaOS" className="h-8 w-8" /> : <Logo size="md" />}
            <button
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="cursor-pointer rounded-lg p-2 text-slate-400 transition-colors duration-150 hover:bg-white hover:text-slate-800"
            >
              {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
            </button>
          </div>

          <div className={`flex items-center gap-3 rounded-xl bg-white p-2.5 ring-1 ring-slate-200 ${collapsed ? 'hidden' : ''}`}>
            <img src="/icons/kirana/basket.png" alt="" className="h-9 w-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="m-0 truncate text-[13px] font-semibold text-slate-900">{store?.name || 'Kirana Supermart'}</h2>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: '#16a34a' }} />
                <span className="truncate text-[11px] text-slate-500">Counter open</span>
              </div>
            </div>
          </div>

          <nav className="flex flex-col gap-0.5" aria-label="Main">
            {menuItems.map((item) => {
              const isActive = pathname === item.path || (item.path !== '/' && pathname.startsWith(item.path + '/'));
              return (
                <button
                  key={item.label}
                  onClick={() => router.push(item.path)}
                  aria-current={isActive ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  className={`relative flex items-center rounded-lg py-2 text-left ${collapsed ? 'justify-center px-0' : 'justify-between px-3'} text-[14px] transition-colors duration-150 cursor-pointer ${
                    isActive ? 'bg-white font-semibold text-slate-900 ring-1 ring-slate-200' : 'font-medium text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={isActive ? 'text-brand-700' : 'text-slate-400'}>{item.icon}</span>
                    {collapsed ? null : item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom: Kirana AI, shortcuts, user */}
        <div className="flex flex-col gap-1 border-t border-slate-200 pt-3">
          <a
            href="/slides/index.html"
            target="_blank"
            rel="noopener"
            aria-label="Open project slides"
            title="Project slides (DVA presentation)"
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg py-2 text-left transition-colors duration-150 hover:bg-white ${collapsed ? 'justify-center px-0' : 'px-3'}`}
          >
            <Presentation className="h-[18px] w-[18px] shrink-0 text-slate-400" />
            <span className={`min-w-0 flex-1 leading-tight ${collapsed ? 'hidden' : ''}`}>
              <span className="block text-[14px] font-semibold text-slate-900">Project slides</span>
              <span className="block text-[12px] text-slate-500">KiranaLens · DVA</span>
            </span>
          </a>

          <a
            href="/slides/KiranaLens_Research_Paper.pdf"
            download
            aria-label="Download research paper (PDF)"
            title="Download research paper (PDF)"
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg py-2 text-left transition-colors duration-150 hover:bg-white ${collapsed ? 'justify-center px-0' : 'px-3'}`}
          >
            <FileDown className="h-[18px] w-[18px] shrink-0 text-slate-400" />
            <span className={`min-w-0 flex-1 leading-tight ${collapsed ? 'hidden' : ''}`}>
              <span className="block text-[14px] font-semibold text-slate-900">Research paper</span>
              <span className="block text-[12px] text-slate-500">Download PDF</span>
            </span>
          </a>

          <button
            onClick={() => window.dispatchEvent(new CustomEvent('kirana_toggle_voice'))}
            aria-label="Open Kirana AI"
            title="Kirana AI (V)"
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg py-2 text-left transition-colors duration-150 hover:bg-white ${collapsed ? 'justify-center px-0' : 'px-3'}`}
          >
            <Sparkles className="h-[18px] w-[18px] shrink-0 text-brand-700" />
            <span className={`min-w-0 flex-1 leading-tight ${collapsed ? 'hidden' : ''}`}>
              <span className="block text-[14px] font-semibold text-slate-900">Kirana AI</span>
              <span className="block text-[12px] text-slate-500">Ask or speak</span>
            </span>
            {collapsed ? null : <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200">V</kbd>}
          </button>

          <button
            onClick={() => setShowShortcuts(true)}
            title="Keyboard shortcuts"
            aria-label="Keyboard shortcuts"
            className={`flex w-full cursor-pointer items-center rounded-lg py-2 ${collapsed ? 'justify-center px-0' : 'justify-between px-3'} text-[13px] text-slate-600 transition-colors duration-150 hover:bg-white hover:text-slate-900`}
          >
            <span className="flex items-center gap-3"><Keyboard className="h-[18px] w-[18px] text-slate-400" />{collapsed ? null : 'Keyboard shortcuts'}</span>
            {collapsed ? null : <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200">?</kbd>}
          </button>

          <div className={`mt-2 flex items-center rounded-xl bg-white p-2 ring-1 ring-slate-200 ${collapsed ? 'flex-col gap-2' : 'justify-between'}`}>
            <div className="flex min-w-0 items-center gap-2.5" title={collapsed ? user?.name || 'Admin Cashier' : undefined}>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">
                {user?.name ? user.name.slice(0, 1).toUpperCase() : 'A'}
              </div>
              <div className={`min-w-0 ${collapsed ? 'hidden' : ''}`}>
                <p className="m-0 truncate text-[13px] font-semibold leading-tight text-slate-900">{user?.name || 'Admin Cashier'}</p>
                <p className="m-0 text-[11px] text-slate-500">{(user?.role || 'ADMIN').charAt(0) + (user?.role || 'ADMIN').slice(1).toLowerCase()}</p>
              </div>
            </div>
            <button
              onClick={() => logout()}
              title="Log out"
              aria-label="Log out"
              className="cursor-pointer rounded-lg p-2 text-slate-400 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-700"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-[90] flex items-center justify-around px-2 py-2 pb-safe">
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
