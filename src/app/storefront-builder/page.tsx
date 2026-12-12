'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Globe, Save, Palette, Image as ImageIcon, Copy, Check, ExternalLink, QrCode, Smartphone, Laptop,
  ShoppingBag, Store, AlertCircle, CheckCircle2, Search, Plus, Phone, Wallet, Download, Loader2, Power, Type
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import Modal, { btnPrimary, btnSecondary } from '@/components/ui/Modal';
import { api } from '@/lib/api';
import QRCode from 'qrcode';

const COLOR_PRESETS = [
  { name: 'Saffron Gold', hex: '#b87806' },
  { name: 'Forest', hex: '#15803d' },
  { name: 'Royal Blue', hex: '#1d4ed8' },
  { name: 'Plum', hex: '#7e22ce' },
  { name: 'Crimson', hex: '#be123c' },
  { name: 'Charcoal', hex: '#1c1917' },
];

const BANNER_PRESETS = [
  { name: 'Fresh kirana', url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Fruits & veggies', url: 'https://images.unsplash.com/photo-1610348725531-843dff563e2c?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Supermarket', url: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=1200&q=80' },
];

const isUrl = (v: string) => !v || /^(https?:\/\/|\/)[^\s]+$/.test(v.trim());
const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

const Field = ({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) => (
  <div>
    <label className="block text-sm font-semibold text-slate-800 mb-2">{label}</label>
    {children}
    {error ? <p className="mt-1.5 text-xs font-semibold text-rose-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
  </div>
);
const inputCls = (err?: string) => `w-full h-12 px-4 rounded-2xl bg-white ring-1 ${err ? 'ring-rose-300 focus:ring-rose-500' : 'ring-slate-200 focus:ring-brand-500'} focus:ring-2 outline-none text-[15px] text-slate-900 placeholder:text-slate-400 transition`;
const Section = ({ icon: Icon, title, sub, children }: { icon: any; title: string; sub: string; children: React.ReactNode }) => (
  <section className="rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card p-6">
    <div className="flex items-start gap-3 mb-5">
      <span className="h-10 w-10 shrink-0 rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100 flex items-center justify-center"><Icon className="w-5 h-5" /></span>
      <div>
        <h2 className="text-base font-extrabold tracking-tight text-slate-900">{title}</h2>
        <p className="text-sm text-slate-500">{sub}</p>
      </div>
    </div>
    <div className="space-y-5">{children}</div>
  </section>
);


export default function StorefrontBuilder() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [storeId, setStoreId] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [savedJson, setSavedJson] = useState('');
  const [previewCat, setPreviewCat] = useState('All');

  const [formData, setFormData] = useState({
    name: '',
    storefrontEnabled: false,
    themeColor: '#b87806',
    logoUrl: '',
    bannerUrl: '',
    tagline: '',
    description: '',
    phone: '',
    upiId: ''
  });

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    fetchStoreSettings();
    api.get('/products').then((r) => setProducts(r.data?.data || [])).catch(() => setProducts([]));
  }, []);

  const fetchStoreSettings = async () => {
    try {
      setLoading(true);
      const res = await api.get('/stores');
      if (res.data?.data) {
        const data = res.data.data;
        setStoreId(data.id);
        const next = {
          name: data.name || '',
          storefrontEnabled: Boolean(data.storefrontEnabled),
          themeColor: data.themeColor || '#b87806',
          logoUrl: data.logoUrl || '',
          bannerUrl: data.bannerUrl || '',
          tagline: data.tagline || '',
          description: data.description || '',
          phone: data.phone || '',
          upiId: data.upiId || ''
        };
        setFormData(next);
        setSavedJson(JSON.stringify(next));
      }
    } catch (err) {
      console.error('Failed to fetch store settings', err);
      showToast('Could not load storefront settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  const errors = {
    name: formData.name.trim().length < 2 ? 'Store name must be at least 2 characters.' : '',
    themeColor: !isHex(formData.themeColor) ? 'Use a hex colour like #b87806.' : '',
    logoUrl: !isUrl(formData.logoUrl) ? 'Enter a full image link starting with https://' : '',
    bannerUrl: !isUrl(formData.bannerUrl) ? 'Enter a full image link starting with https://' : '',
    phone: formData.phone && !/^\d{10}$/.test(formData.phone) ? 'Phone must be 10 digits.' : '',
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const dirty = savedJson !== '' && JSON.stringify(formData) !== savedJson;
  const set = (k: keyof typeof formData, v: any) => setFormData((f) => ({ ...f, [k]: v }));

  const handleSave = async (override?: Partial<typeof formData>) => {
    const payload = { ...formData, ...override };
    if (hasErrors) { showToast('Fix the highlighted fields first', 'error'); return; }
    setSaving(true);
    try {
      const res = await api.patch('/stores', payload);
      setSavedJson(JSON.stringify(payload));
      
      if (res.data?.data) {
        const currentStore = JSON.parse(localStorage.getItem('kos_store') || '{}');
        const updatedStore = { ...currentStore, ...res.data.data };
        localStorage.setItem('kos_store', JSON.stringify(updatedStore));
        window.dispatchEvent(new Event('kiranaos:store-updated'));
      }

      showToast(override?.storefrontEnabled !== undefined ? (override.storefrontEnabled ? 'Store is now live' : 'Store is now offline') : 'Storefront saved', 'success');
    } catch (err: any) {
      console.error('Failed to save settings', err);
      showToast(err.response?.data?.message || 'Could not save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const publicUrl = typeof window !== 'undefined' 
    ? `${window.location.origin}/store/${storeId}` 
    : `/store/${storeId}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    showToast('Store link copied', 'success');
  };

  const handleOpenQrModal = async () => {
    try {
      const dataUrl = await QRCode.toDataURL(publicUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: '#1c1917',
          light: '#ffffff',
        },
      });
      setQrCodeDataUrl(dataUrl);
      setQrModalOpen(true);
    } catch (err) {
      showToast('Could not generate the QR code', 'error');
    }
  };

  const toggleLive = () => {
    const v = !formData.storefrontEnabled;
    setFormData((f) => ({ ...f, storefrontEnabled: v }));
    handleSave({ storefrontEnabled: v });
  };

  const downloadQr = () => {
    if (!qrCodeDataUrl) return;
    const a = document.createElement('a');
    a.href = qrCodeDataUrl;
    a.download = `${(formData.name || 'store').replace(/\s+/g, '-').toLowerCase()}-qr.png`;
    a.click();
  };

  const theme = isHex(formData.themeColor) ? formData.themeColor : '#b87806';
  const cats = ['All', ...Array.from(new Set(products.map((p) => p.category?.name).filter(Boolean))).slice(0, 4)] as string[];
  const previewProducts = products.filter((p) => previewCat === 'All' || p.category?.name === previewCat).slice(0, previewDevice === 'mobile' ? 6 : 8);

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#f7f6f2]">
        <Sidebar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
        </div>
      </div>
    );
  }

  // Live preview of the customer-facing store
  const renderPreview = () => (
    <div className="relative h-full flex flex-col bg-[#f8f8f6] text-slate-900 overflow-hidden">
      <div className="relative shrink-0 text-white" style={{ background: `linear-gradient(135deg, ${theme}, ${theme}cc)` }}>
        {formData.bannerUrl && isUrl(formData.bannerUrl) && (
          <img src={formData.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        )}
        <div className={`relative flex items-center gap-3 ${previewDevice === 'mobile' ? 'px-4 pt-8 pb-5' : 'px-8 py-8'}`}>
          <span className="h-11 w-11 shrink-0 rounded-xl bg-white flex items-center justify-center overflow-hidden shadow">
            {formData.logoUrl && isUrl(formData.logoUrl) ? <img src={formData.logoUrl} alt="" className="h-full w-full object-cover" /> : <Store className="w-5 h-5" style={{ color: theme }} />}
          </span>
          <div className="min-w-0">
            <p className={`${previewDevice === 'mobile' ? 'text-sm' : 'text-xl'} font-extrabold truncate`}>{formData.name || 'Your store name'}</p>
            <p className="text-xs text-white/85 truncate">{formData.tagline || 'Add a tagline for your store'}</p>
          </div>
        </div>
      </div>
      <div className={`${previewDevice === 'mobile' ? 'px-3' : 'px-8'} pt-3 shrink-0`}>
        <div className="flex items-center gap-2 h-9 rounded-xl bg-white ring-1 ring-slate-200 px-3 text-xs text-slate-400"><Search className="w-3.5 h-3.5" /> Search products…</div>
        <div className="mt-2.5 flex gap-1.5 overflow-x-auto">
          {cats.map((c) => (
            <button key={c} onClick={() => setPreviewCat(c)} className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ring-1"
              style={previewCat === c ? { background: theme, color: '#fff', borderColor: theme } : { background: '#fff', color: '#475569' }}>{c}</button>
          ))}
        </div>
      </div>
      <div className={`flex-1 overflow-y-auto ${previewDevice === 'mobile' ? 'px-3 grid-cols-2' : 'px-8 grid-cols-4'} py-3 grid gap-2.5 content-start`}>
        {previewProducts.length === 0 && <p className="col-span-full py-10 text-center text-xs text-slate-400">Add products in Inventory to show them here.</p>}
        {previewProducts.map((p) => (
          <div key={p.id} className="rounded-xl bg-white ring-1 ring-slate-100 p-2 flex flex-col">
            <div className="aspect-square rounded-lg bg-slate-50 flex items-center justify-center">
              {p.image ? <img src={p.image} alt="" className="h-3/5 w-3/5 object-contain" /> : <ShoppingBag className="w-6 h-6 text-slate-300" />}
            </div>
            <p className="mt-1.5 text-[11px] font-bold leading-tight line-clamp-2 min-h-[28px]">{p.name}</p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xs font-extrabold">₹{Number(p.sellingPrice).toFixed(0)}</span>
              <span className="h-5 w-5 rounded-md text-white flex items-center justify-center" style={{ background: theme }}><Plus className="w-3 h-3" /></span>
            </div>
          </div>
        ))}
      </div>
      {!formData.storefrontEnabled && (
        <div className="absolute inset-x-0 bottom-0 bg-night-900/90 text-white text-center text-xs font-semibold py-2.5">Store is offline — customers can't order yet</div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f7f6f2] text-slate-900 font-sans antialiased">
      <Sidebar />

      {toast && (
        <div className={`fixed bottom-6 right-6 z-[160] px-4 py-3 rounded-2xl text-sm font-bold shadow-2xl flex items-center gap-2.5 ${toast.type === 'success' ? 'bg-night-900 text-white' : 'bg-rose-600 text-white'}`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <AlertCircle className="w-4 h-4" />} {toast.message}
        </div>
      )}

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="shrink-0 bg-[#f7f6f2]/90 backdrop-blur-md border-b border-slate-200/70 px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight">Online store</h1>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${formData.storefrontEnabled ? 'bg-green-50 text-green-700 ring-green-200' : 'bg-slate-100 text-slate-600 ring-slate-200'}`}>
                <span className={`h-2 w-2 rounded-full ${formData.storefrontEnabled ? 'bg-green-500 animate-pulse' : 'bg-slate-400'}`} /> {formData.storefrontEnabled ? 'Live' : 'Offline'}
              </span>
              {dirty && <span className="rounded-full bg-amber-50 text-amber-800 ring-1 ring-amber-200 px-2.5 py-1 text-xs font-bold">Unsaved changes</span>}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">Let customers browse your products and order from their phone.</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleOpenQrModal} disabled={!storeId} className="h-11 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-sm font-bold flex items-center gap-2 cursor-pointer transition"><QrCode className="w-4 h-4 text-brand-700" /> QR code</button>
            <button onClick={() => window.open(publicUrl, '_blank')} disabled={!storeId} className="h-11 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-sm font-bold flex items-center gap-2 cursor-pointer transition"><ExternalLink className="w-4 h-4 text-brand-700" /> View store</button>
            <button onClick={() => handleSave()} disabled={saving || !dirty} className="h-11 px-5 rounded-xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(184,120,6,0.95)] hover:brightness-110 disabled:opacity-50 disabled:hover:brightness-100 flex items-center gap-2 cursor-pointer transition">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {saving ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
            </button>
          </div>
        </header>

        <div className="flex-1 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] overflow-hidden">
          {/* Settings */}
          <div className="overflow-y-auto px-6 lg:px-8 py-6 space-y-6">
            {/* Status + link */}
            <section className="rounded-3xl bg-aurora text-white p-6 shadow-[0_24px_50px_-24px_rgba(13,11,8,0.8)]">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className={`h-11 w-11 rounded-xl flex items-center justify-center ${formData.storefrontEnabled ? 'bg-green-400/20 text-green-300' : 'bg-white/10 text-brand-100'}`}><Power className="w-5 h-5" /></span>
                  <div>
                    <p className="text-base font-extrabold">{formData.storefrontEnabled ? 'Your store is live' : 'Your store is offline'}</p>
                    <p className="text-sm text-brand-100/75">{formData.storefrontEnabled ? 'Customers can place orders from your link.' : 'Turn it on to start taking online orders.'}</p>
                  </div>
                </div>
                <button role="switch" aria-checked={formData.storefrontEnabled} aria-label="Store live" onClick={toggleLive} disabled={saving}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition-colors cursor-pointer ${formData.storefrontEnabled ? 'bg-green-500' : 'bg-white/20'}`}>
                  <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${formData.storefrontEnabled ? 'left-7' : 'left-1'}`} />
                </button>
              </div>
              <div className="mt-5 flex items-center gap-2 rounded-2xl bg-white/[0.07] ring-1 ring-white/15 p-1.5 pl-4">
                <Globe className="w-4 h-4 text-brand-200 shrink-0" />
                <span className="flex-1 min-w-0 truncate font-mono text-[13px] text-brand-100">{publicUrl}</span>
                <button onClick={handleCopyLink} className="h-9 px-3.5 rounded-xl bg-white text-slate-900 text-sm font-bold flex items-center gap-1.5 cursor-pointer hover:bg-brand-50 transition-colors">
                  {copiedLink ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />} {copiedLink ? 'Copied' : 'Copy'}
                </button>
              </div>
            </section>

            <Section icon={Type} title="Store details" sub="What customers see at the top of your store">
              <Field label="Store name" error={errors.name}>
                <input value={formData.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Sharma Kirana Store" className={inputCls(errors.name)} />
              </Field>
              <Field label="Tagline" hint="One short line, like your delivery promise.">
                <input value={formData.tagline} onChange={(e) => set('tagline', e.target.value)} maxLength={60} placeholder="e.g. Fresh groceries, delivered in 30 minutes" className={inputCls()} />
              </Field>
              <Field label="About your store" hint="Timings, delivery area, minimum order…">
                <textarea value={formData.description} onChange={(e) => set('description', e.target.value)} rows={3} placeholder="Open 7 AM – 10 PM. Free delivery above ₹299 within 3 km."
                  className="w-full px-4 py-3 rounded-2xl bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-brand-500 outline-none text-[15px] text-slate-900 placeholder:text-slate-400 resize-none transition" />
              </Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Phone for orders" error={errors.phone}>
                  <div className="relative"><Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input value={formData.phone} onChange={(e) => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" placeholder="98765 43210" className={`${inputCls(errors.phone)} pl-10`} /></div>
                </Field>
                <Field label="UPI ID for payments">
                  <div className="relative"><Wallet className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input value={formData.upiId} onChange={(e) => set('upiId', e.target.value.trim())} placeholder="store@okhdfcbank" className={`${inputCls()} pl-10`} /></div>
                </Field>
              </div>
            </Section>

            <Section icon={Palette} title="Brand colour" sub="Used for buttons, highlights and the store header">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {COLOR_PRESETS.map((p) => {
                  const on = formData.themeColor.toLowerCase() === p.hex;
                  return (
                    <button key={p.hex} onClick={() => set('themeColor', p.hex)} aria-pressed={on} className={`rounded-2xl p-2 ring-1 text-center cursor-pointer transition ${on ? 'ring-2 ring-slate-900 bg-slate-50' : 'ring-slate-200 hover:ring-slate-300'}`}>
                      <span className="mx-auto h-10 w-full rounded-xl flex items-center justify-center" style={{ background: p.hex }}>{on && <Check className="w-4 h-4 text-white" />}</span>
                      <span className="mt-1.5 block text-xs font-semibold text-slate-700 truncate">{p.name}</span>
                    </button>
                  );
                })}
              </div>
              <Field label="Custom colour" error={errors.themeColor}>
                <div className="flex items-center gap-3">
                  <input type="color" value={theme} onChange={(e) => set('themeColor', e.target.value)} className="h-12 w-14 rounded-xl ring-1 ring-slate-200 cursor-pointer bg-white p-1" aria-label="Pick colour" />
                  <input value={formData.themeColor} onChange={(e) => set('themeColor', e.target.value)} className={`${inputCls(errors.themeColor)} font-mono max-w-[180px]`} />
                </div>
              </Field>
            </Section>

            <Section icon={ImageIcon} title="Logo & banner" sub="Paste image links, or pick a ready banner">
              <Field label="Logo image link" error={errors.logoUrl} hint="A square image works best.">
                <input value={formData.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} placeholder="https://example.com/logo.png" className={`${inputCls(errors.logoUrl)} font-mono text-sm`} />
              </Field>
              <Field label="Banner image link" error={errors.bannerUrl}>
                <input value={formData.bannerUrl} onChange={(e) => set('bannerUrl', e.target.value)} placeholder="https://images.unsplash.com/…" className={`${inputCls(errors.bannerUrl)} font-mono text-sm`} />
              </Field>
              <div className="grid grid-cols-3 gap-3">
                {BANNER_PRESETS.map((b) => {
                  const on = formData.bannerUrl === b.url;
                  return (
                    <button key={b.url} onClick={() => set('bannerUrl', on ? '' : b.url)} aria-pressed={on} className={`group relative overflow-hidden rounded-2xl ring-1 cursor-pointer text-left ${on ? 'ring-2 ring-slate-900' : 'ring-slate-200'}`}>
                      <img src={b.url} alt="" className="h-20 w-full object-cover group-hover:scale-105 transition-transform" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2.5 py-1.5 text-xs font-bold text-white flex items-center gap-1">{on && <Check className="w-3 h-3" />}{b.name}</span>
                    </button>
                  );
                })}
              </div>
            </Section>
          </div>

          {/* Preview */}
          <div className="hidden lg:flex flex-col items-center border-l border-slate-200/70 bg-[radial-gradient(circle_at_50%_30%,#fffaeb_0%,#efece4_70%)] px-6 py-6 overflow-y-auto">
            <div className="flex items-center gap-1 rounded-2xl bg-white ring-1 ring-slate-200 p-1 shadow-card">
              {[{ id: 'mobile', label: 'Phone', icon: Smartphone }, { id: 'desktop', label: 'Desktop', icon: Laptop }].map((d) => (
                <button key={d.id} onClick={() => setPreviewDevice(d.id as any)} className={`h-10 px-4 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors ${previewDevice === d.id ? 'bg-night-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}>
                  <d.icon className="w-4 h-4" /> {d.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs font-semibold text-slate-500">Live preview · updates as you type</p>
            <div className="flex-1 w-full flex items-center justify-center py-6">
              {previewDevice === 'mobile' ? (
                <div className="w-[320px] h-[640px] rounded-[44px] bg-night-900 p-3 shadow-[0_40px_80px_-30px_rgba(13,11,8,0.6)]">
                  <div className="relative h-full rounded-[34px] overflow-hidden">
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 h-5 w-24 rounded-full bg-night-900" />
                    {renderPreview()}
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-[720px] rounded-2xl bg-white ring-1 ring-slate-200 shadow-[0_40px_80px_-30px_rgba(13,11,8,0.5)] overflow-hidden">
                  <div className="h-9 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 px-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /><span className="h-2.5 w-2.5 rounded-full bg-green-400" />
                    <span className="ml-3 flex-1 truncate rounded-md bg-white px-2.5 py-0.5 text-[11px] font-mono text-slate-500">{publicUrl}</span>
                  </div>
                  <div className="h-[480px]">{renderPreview()}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* QR modal */}
      <Modal open={qrModalOpen} onClose={() => setQrModalOpen(false)} title="Store QR code" subtitle={formData.name || 'Your store'} icon={QrCode} size="sm"
        footer={<div className="grid grid-cols-2 gap-3">
          <button onClick={handleCopyLink} className={btnSecondary}>{copiedLink ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />} {copiedLink ? 'Copied' : 'Copy link'}</button>
          <button onClick={downloadQr} className={btnPrimary}><Download className="w-4 h-4" /> Download</button>
        </div>}>
        <div className="text-center">
          <div className="mx-auto w-fit rounded-[28px] p-3" style={{ background: `linear-gradient(135deg, ${theme}, ${theme}aa)` }}>
            {qrCodeDataUrl && <img src={qrCodeDataUrl} alt="Store QR code" className="w-60 h-60 rounded-2xl bg-white" />}
          </div>
          <p className="mt-4 text-lg font-extrabold">Scan to order online</p>
          <p className="text-sm text-slate-500">Print it and stick it on your counter or share it on WhatsApp.</p>
          {!formData.storefrontEnabled && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">Your store is offline — turn it on so customers can order.</p>}
        </div>
      </Modal>
    </div>
  );
}
