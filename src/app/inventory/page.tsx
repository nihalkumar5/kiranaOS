'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import Sidebar from '@/components/Sidebar';
import Modal, { fieldLabel, fieldInput, btnPrimary, btnSecondary } from '@/components/ui/Modal';
import {
  Plus,
  History,
  Search,
  AlertTriangle,
  Boxes,
  DollarSign,
  TrendingUp,
  Camera,
  Image as ImageIcon,
  Trash2,
  Edit2,
  FileSpreadsheet,
  CheckCircle,
  X,
  ArrowRight,
  Filter,
  Package,
  Layers,
  Sparkles,
  ChevronDown,
  Upload,
  ClipboardCheck,
  PackagePlus,
  Wallet,
  ArrowDownRight,
  ArrowUpRight,
  Barcode
} from 'lucide-react';

interface Category {
  id: string;
  name: string;
}

interface Product {
  id: string;
  barcode: string | null;
  name: string;
  image: string | null;
  categoryId: string | null;
  category?: Category | null;
  purchasePrice: string | number;
  sellingPrice: string | number;
  stock: string | number;
  unit: string;
  brand: string | null;
  gst: string | number;
}

interface InventoryLog {
  id: string;
  type: 'PURCHASE' | 'SALE' | 'AUDIT_ADJUSTMENT' | 'RETURN';
  quantity: string | number;
  beforeStock: string | number;
  afterStock: string | number;
  description: string | null;
  createdAt: string;
  product: {
    name: string;
    barcode: string | null;
    unit: string;
  };
  user: {
    name: string;
  };
}

export default function InventoryPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  // Data states
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);

  // Add/Edit Product Form state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodBarcode, setProdBarcode] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState('');
  const [prodPurchasePrice, setProdPurchasePrice] = useState('');
  const [prodSellingPrice, setProdSellingPrice] = useState('');
  const [prodStock, setProdStock] = useState('0');
  const [prodUnit, setProdUnit] = useState('pcs');
  const [prodGst, setProdGst] = useState('0');
  const [prodImage, setProdImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Restock / Audit forms state
  const [selectedProductId, setSelectedProductId] = useState('');
  const [purchaseQty, setPurchaseQty] = useState('');
  const [newPurchasePrice, setNewPurchasePrice] = useState('');
  const [actualStock, setActualStock] = useState('');
  const [auditReason, setAuditReason] = useState('');

  // Filtering states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');

  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      fetchInventoryData();
    }
  }, [user]);

  // Voice AI auto-update listener
  useEffect(() => {
    const handleVoiceUpdate = () => {
      fetchInventoryData();
    };
    window.addEventListener('kiranaos:product-updated', handleVoiceUpdate);
    return () => window.removeEventListener('kiranaos:product-updated', handleVoiceUpdate);
  }, []);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  async function fetchInventoryData() {
    setLoading(true);
    try {
      const [prodRes, logRes, lowRes, catRes] = await Promise.all([
        api.get('/products'),
        api.get('/inventory/history'),
        api.get('/inventory/low-stock'),
        api.get('/categories'),
      ]);

      setProducts(prodRes.data.data || []);
      setLogs(logRes.data.data || []);
      setLowStock(lowRes.data.data || []);
      setCategories(catRes.data.data || []);
    } catch (e) {
      console.error('Failed to load inventory data', e);
      showToast('Could not load data. Please refresh.', 'error');
    } finally {
      setLoading(false);
    }
  }

  // Handle Image Upload with Client-Side Compression
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 400;
        const MAX_HEIGHT = 400;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.6);
        setProdImage(compressedBase64);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Submit Add or Edit Product
  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodSellingPrice) {
      showToast('Product name and selling price are required', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: prodName.trim(),
        barcode: prodBarcode.trim() || undefined,
        brand: prodBrand.trim() || undefined,
        categoryId: prodCategoryId || undefined,
        purchasePrice: prodPurchasePrice ? Number(prodPurchasePrice) : 0,
        sellingPrice: Number(prodSellingPrice),
        stock: prodStock ? Number(prodStock) : 0,
        unit: prodUnit,
        gst: prodGst ? Number(prodGst) : 0,
        image: prodImage || undefined,
      };

      if (editingProductId) {
        await api.put(`/products/${editingProductId}`, payload);
        showToast('Product updated', 'success');
      } else {
        await api.post('/products', payload);
        showToast('Product added', 'success');
      }

      setShowAddProductModal(false);
      clearProductForm();
      fetchInventoryData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Error aa raha hai, check karein', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdName(p.name);
    setProdBarcode(p.barcode || '');
    setProdBrand(p.brand || '');
    setProdCategoryId(p.categoryId || '');
    setProdPurchasePrice(p.purchasePrice ? String(p.purchasePrice) : '');
    setProdSellingPrice(String(p.sellingPrice));
    setProdStock(String(p.stock));
    setProdUnit(p.unit || 'pcs');
    setProdGst(p.gst ? String(p.gst) : '0');
    setProdImage(p.image || null);
    setShowAddProductModal(true);
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;

    try {
      await api.delete(`/products/${id}`);
      showToast(`${name} delete ho gaya`, 'success');
      fetchInventoryData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Delete nahi ho paya', 'error');
    }
  };

  const clearProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdBarcode('');
    setProdBrand('');
    setProdCategoryId('');
    setProdPurchasePrice('');
    setProdSellingPrice('');
    setProdStock('0');
    setProdUnit('pcs');
    setProdGst('0');
    setProdImage(null);
  };

  // Submit Restock Purchase
  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !purchaseQty) return;

    setSubmitting(true);
    try {
      await api.post('/inventory/purchase', {
        productId: selectedProductId,
        quantity: Number(purchaseQty),
        purchasePrice: newPurchasePrice ? Number(newPurchasePrice) : undefined,
      });

      showToast('Stock added', 'success');
      setShowPurchaseModal(false);
      clearRestockForm();
      fetchInventoryData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Error aa raha hai', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Audit override
  const handleAuditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !actualStock) return;

    setSubmitting(true);
    try {
      await api.post('/inventory/audit', {
        productId: selectedProductId,
        actualStock: Number(actualStock),
        reason: auditReason || undefined,
      });

      showToast('Stock count saved', 'success');
      setShowAuditModal(false);
      clearRestockForm();
      fetchInventoryData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Error aa raha hai', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const clearRestockForm = () => {
    setSelectedProductId('');
    setPurchaseQty('');
    setNewPurchasePrice('');
    setActualStock('');
    setAuditReason('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const XLSX = await import('xlsx');
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const data = new Uint8Array(event.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const json = XLSX.utils.sheet_to_json(worksheet) as any[];

          const mapped = json.map((row) => ({
            name: row['Item Name'] || row['Product Name'] || row['name'] || '',
            barcode: row['Barcode'] || row['barcode'] ? String(row['Barcode'] || row['barcode']) : undefined,
            purchasePrice: Number(row['Cost Price'] || row['Purchase Price'] || row['purchasePrice'] || 0),
            sellingPrice: Number(row['Selling Price'] || row['MRP'] || row['sellingPrice'] || 0),
            stock: Number(row['Current Stock'] || row['Stock'] || row['stock'] || 0),
            unit: row['Unit'] || row['unit'] || 'pcs',
            brand: row['Brand'] || row['brand'] || undefined,
          })).filter((r) => r.name && r.sellingPrice > 0);

          if (mapped.length === 0) {
            showToast('No valid products found in this file', 'error');
            setLoading(false);
            return;
          }

          await api.post('/products/bulk', { products: mapped });
          showToast(`${mapped.length} products imported`, 'success');
          fetchInventoryData();
        } catch (err: any) {
          showToast(err.response?.data?.message || 'Import failed', 'error');
        } finally {
          setLoading(false);
        }
      };
      reader.readAsArrayBuffer(file);
    } catch (err) {
      showToast('Failed to load excel parser', 'error');
      setLoading(false);
    }
    e.target.value = '';
  };

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesQuery =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.barcode && p.barcode.includes(searchQuery)) ||
        (p.brand && p.brand.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCat =
        selectedCategoryFilter === 'all' || p.categoryId === selectedCategoryFilter;

      const st = Number(p.stock);
      const matchesStock = stockFilter === 'all' || (stockFilter === 'low' ? st > 0 && st <= 5 : st <= 0);
      return matchesQuery && matchesCat && matchesStock;
    });
  }, [products, searchQuery, selectedCategoryFilter, stockFilter]);

  // Derived stats
  const stats = useMemo(() => {
    let totalStockItems = 0;
    let totalStockValue = 0;
    let totalSalesValue = 0;

    products.forEach((p) => {
      const stockVal = Number(p.stock);
      const buyPrice = Number(p.purchasePrice);
      const sellPrice = Number(p.sellingPrice);

      totalStockItems += stockVal;
      totalStockValue += buyPrice * stockVal;
      totalSalesValue += sellPrice * stockVal;
    });

    return {
      totalStockItems,
      totalStockValue,
      potentialProfit: totalSalesValue - totalStockValue,
    };
  }, [products]);

  if (authLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="flex-1 min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-900 border-t-emerald-500 rounded-full animate-spin" />
      </div>
    );
  }

  const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const outCount = products.filter((p) => Number(p.stock) <= 0).length;
  const lowCount = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length;
  const usedCats = categories.map((c) => ({ ...c, count: products.filter((p) => p.categoryId === c.id).length })).filter((c) => c.count > 0);
  const logMeta: Record<string, { label: string; cls: string }> = {
    SALE: { label: 'Sold', cls: 'bg-slate-100 text-slate-700' },
    PURCHASE: { label: 'Stock in', cls: 'bg-green-50 text-green-700' },
    AUDIT_ADJUSTMENT: { label: 'Audit fix', cls: 'bg-amber-50 text-amber-800' },
    RETURN: { label: 'Return', cls: 'bg-teal-50 text-teal-800' },
  };

  return (
    <div className="flex min-h-screen bg-[#f7f6f2] font-sans antialiased text-slate-900">
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[160] px-4 py-3 rounded-2xl text-sm font-bold shadow-2xl flex items-center gap-2.5 ${toast.type === 'success' ? 'bg-night-900 text-white' : 'bg-rose-600 text-white'}`}>
          {toast.type === 'success' ? <CheckCircle className="w-4 h-4 text-green-400" /> : <AlertTriangle className="w-4 h-4" />} {toast.message}
        </div>
      )}

      <Sidebar />

      <div className="flex-1 flex flex-col h-screen overflow-y-auto pb-24 md:pb-12">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-[#f7f6f2]/90 backdrop-blur-md border-b border-slate-200/70 px-6 lg:px-10 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight">Inventory</h1>
              <span className="rounded-full bg-white ring-1 ring-slate-200 px-2.5 py-1 text-xs font-bold text-slate-600 tabular-nums">{products.length} products</span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">Track stock, prices and margins. Every sale updates stock automatically.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <label className="h-11 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-sm font-bold text-slate-800 flex items-center gap-2 cursor-pointer transition">
              <Upload className="w-4 h-4 text-brand-700" /> Import Excel
              <input type="file" accept=".xlsx, .xls, .csv" className="hidden" onChange={handleImportFile} />
            </label>
            <button onClick={() => { clearRestockForm(); setShowAuditModal(true); }} className="h-11 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-sm font-bold text-slate-800 flex items-center gap-2 cursor-pointer transition">
              <ClipboardCheck className="w-4 h-4 text-brand-700" /> Stock count
            </button>
            <button onClick={() => { clearRestockForm(); setShowPurchaseModal(true); }} className="h-11 px-4 rounded-xl bg-night-900 hover:bg-night-800 text-white text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors">
              <PackagePlus className="w-4 h-4 text-brand-300" /> Stock in
            </button>
            <button onClick={() => { clearProductForm(); setShowAddProductModal(true); }} className="h-11 px-5 rounded-xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(184,120,6,0.95)] hover:brightness-110 flex items-center gap-2 cursor-pointer transition">
              <Plus className="w-4 h-4" /> Add product
            </button>
          </div>
        </header>

        <div className="px-6 lg:px-10 py-8 max-w-[1440px] w-full mx-auto space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            <div className="sm:col-span-2 rounded-3xl bg-aurora text-white p-6 shadow-[0_24px_50px_-24px_rgba(13,11,8,0.8)] flex items-center justify-between gap-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-200/80">Stock value (at cost)</p>
                <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight">{inr(stats.totalStockValue)}</p>
                <p className="mt-2 text-sm text-brand-100/75">{Math.round(stats.totalStockItems).toLocaleString('en-IN')} units on shelves</p>
              </div>
              <div className="rounded-2xl bg-white/[0.07] ring-1 ring-white/15 px-5 py-4 text-right">
                <p className="text-xs text-brand-100/70">Profit if all sold</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-green-300">+{inr(stats.potentialProfit)}</p>
              </div>
            </div>
            <button onClick={() => setStockFilter(stockFilter === 'low' ? 'all' : 'low')} className={`text-left rounded-3xl bg-white ring-1 shadow-card p-6 cursor-pointer transition ${stockFilter === 'low' ? 'ring-2 ring-amber-400' : 'ring-slate-200/70 hover:ring-amber-300'}`}>
              <span className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center"><AlertTriangle className="w-5 h-5" /></span>
              <p className="mt-4 text-sm font-semibold text-slate-500">Low stock</p>
              <p className="text-3xl font-extrabold tabular-nums">{lowCount} <span className="text-base font-bold text-slate-400">items</span></p>
              <p className="text-xs text-slate-500 mt-0.5">5 or fewer left · tap to filter</p>
            </button>
            <button onClick={() => setStockFilter(stockFilter === 'out' ? 'all' : 'out')} className={`text-left rounded-3xl bg-white ring-1 shadow-card p-6 cursor-pointer transition ${stockFilter === 'out' ? 'ring-2 ring-rose-400' : 'ring-slate-200/70 hover:ring-rose-300'}`}>
              <span className="h-11 w-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center"><Package className="w-5 h-5" /></span>
              <p className="mt-4 text-sm font-semibold text-slate-500">Out of stock</p>
              <p className="text-3xl font-extrabold tabular-nums">{outCount} <span className="text-base font-bold text-slate-400">items</span></p>
              <p className="text-xs text-slate-500 mt-0.5">Can't be sold · tap to filter</p>
            </button>
          </div>

          <div className="grid grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
            {/* Catalogue */}
            <section className="rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card overflow-hidden">
              <div className="p-5 space-y-4 border-b border-slate-100">
                <div className="flex flex-col sm:flex-row gap-3">
                  <label className="relative flex-1 flex items-center">
                    <Search className="absolute left-4 w-5 h-5 text-slate-400" />
                    <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search by name, brand or barcode"
                      className="w-full h-12 pl-12 pr-4 rounded-2xl bg-slate-50 ring-1 ring-slate-200 focus:bg-white focus:ring-2 focus:ring-brand-500 outline-none text-[15px] placeholder:text-slate-400 transition" />
                  </label>
                  <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1">
                    {([['all', 'All'], ['low', 'Low'], ['out', 'Out']] as const).map(([k, l]) => (
                      <button key={k} onClick={() => setStockFilter(k)} className={`h-10 px-4 rounded-xl text-sm font-bold cursor-pointer transition-colors ${stockFilter === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button onClick={() => setSelectedCategoryFilter('all')} className={`shrink-0 h-9 px-3.5 rounded-xl text-sm font-bold cursor-pointer transition-colors ${selectedCategoryFilter === 'all' ? 'bg-night-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>All <span className="opacity-60 tabular-nums">{products.length}</span></button>
                  {usedCats.map((c) => (
                    <button key={c.id} onClick={() => setSelectedCategoryFilter(c.id)} className={`shrink-0 h-9 px-3.5 rounded-xl text-sm font-bold cursor-pointer transition-colors ${selectedCategoryFilter === c.id ? 'bg-night-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{c.name} <span className="opacity-60 tabular-nums">{c.count}</span></button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.12em] text-slate-500 bg-slate-50/70 border-b border-slate-100">
                      <th className="px-5 py-3 font-bold">Product</th>
                      <th className="px-3 py-3 font-bold text-right">Cost</th>
                      <th className="px-3 py-3 font-bold text-right">Price</th>
                      <th className="px-3 py-3 font-bold text-right">Margin</th>
                      <th className="px-3 py-3 font-bold">Stock</th>
                      <th className="px-5 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && products.length === 0 && (
                      <tr><td colSpan={6} className="px-5 py-14 text-center text-slate-400">Loading products…</td></tr>
                    )}
                    {!loading && filteredProducts.length === 0 && (
                      <tr><td colSpan={6} className="px-5 py-14 text-center">
                        <p className="font-bold text-slate-900">No products match</p>
                        <p className="text-slate-500 mt-1">Try another search or filter.</p>
                      </td></tr>
                    )}
                    {filteredProducts.map((p) => {
                      const cost = Number(p.purchasePrice), price = Number(p.sellingPrice), st = Number(p.stock);
                      const margin = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;
                      const status = st <= 0 ? 'out' : st <= 5 ? 'low' : 'ok';
                      const bar = Math.min(100, Math.round((st / 40) * 100));
                      return (
                        <tr key={p.id} className="group border-b border-slate-100 last:border-0 hover:bg-[#fffbf0]">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3.5">
                              <span className="h-12 w-12 shrink-0 rounded-2xl bg-[radial-gradient(circle_at_50%_35%,#ffffff_0%,#f4f1e8_80%)] ring-1 ring-slate-100 flex items-center justify-center overflow-hidden">
                                {p.image ? <img src={p.image} alt="" className="h-8 w-8 object-contain" /> : <Package className="w-5 h-5 text-slate-300" />}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[15px] font-bold text-slate-900 truncate">{p.name}</p>
                                <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                                  {p.brand && <span>{p.brand}</span>}
                                  {p.brand && <span className="text-slate-300">·</span>}
                                  <span>{p.unit}</span>
                                  {p.barcode && <><span className="text-slate-300">·</span><Barcode className="w-3 h-3" /><span className="font-mono">{p.barcode}</span></>}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right text-slate-500 tabular-nums">₹{cost.toFixed(0)}</td>
                          <td className="px-3 py-3 text-right font-extrabold text-slate-900 tabular-nums">₹{price.toFixed(0)}</td>
                          <td className="px-3 py-3 text-right">
                            <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${margin >= 20 ? 'bg-green-50 text-green-700' : margin >= 10 ? 'bg-brand-50 text-brand-800' : 'bg-rose-50 text-rose-700'}`}>{margin}%</span>
                          </td>
                          <td className="px-3 py-3 min-w-[150px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-[15px] font-extrabold tabular-nums ${status === 'out' ? 'text-rose-600' : status === 'low' ? 'text-amber-600' : 'text-slate-900'}`}>{st}</span>
                              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status === 'out' ? 'bg-rose-50 text-rose-700' : status === 'low' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{status === 'out' ? 'Out' : status === 'low' ? 'Low' : 'In stock'}</span>
                            </div>
                            <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div className={`h-full rounded-full ${status === 'out' ? 'bg-rose-500' : status === 'low' ? 'bg-amber-500' : 'bg-brand-gradient'}`} style={{ width: `${Math.max(bar, st > 0 ? 4 : 0)}%` }} />
                            </div>
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <button onClick={() => { clearRestockForm(); setSelectedProductId(p.id); setShowPurchaseModal(true); }} title="Add stock" aria-label={`Add stock for ${p.name}`}
                                className={`h-9 px-3 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${status !== 'ok' ? 'bg-brand-gradient text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                                <Plus className="w-3.5 h-3.5" /> Stock
                              </button>
                              <button onClick={() => handleEditProduct(p)} title="Edit" aria-label={`Edit ${p.name}`} className="h-9 w-9 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors"><Edit2 className="w-4 h-4" /></button>
                              <button onClick={() => handleDeleteProduct(p.id, p.name)} title="Delete" aria-label={`Delete ${p.name}`} className="h-9 w-9 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer transition-colors"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-100 text-sm text-slate-500">Showing <b className="text-slate-900">{filteredProducts.length}</b> of {products.length} products</div>
            </section>

            {/* Stock activity */}
            <section className="rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card 2xl:sticky 2xl:top-28">
              <div className="px-5 pt-5 pb-3">
                <h2 className="text-base font-extrabold tracking-tight flex items-center gap-2"><History className="w-4 h-4 text-brand-700" /> Stock activity</h2>
                <p className="text-sm text-slate-500">Logged automatically from sales, stock-in and counts</p>
              </div>
              <ul className="px-3 pb-3 max-h-[640px] overflow-y-auto grid sm:grid-cols-2 2xl:grid-cols-1 gap-x-2 content-start">
                {logs.length === 0 && <li className="py-12 text-center text-sm text-slate-500">No stock activity yet.</li>}
                {logs.slice(0, 20).map((log) => {
                  const q = Number(log.quantity);
                  const meta = logMeta[log.type] || logMeta.SALE;
                  return (
                    <li key={log.id} className="flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-slate-50">
                      <span className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${q > 0 ? 'bg-green-50 text-green-600' : 'bg-rose-50 text-rose-600'}`}>
                        {q > 0 ? <ArrowUpRight className="w-[18px] h-[18px]" /> : <ArrowDownRight className="w-[18px] h-[18px]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 truncate">{log.product?.name || 'Item'}</p>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5">
                          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${meta.cls}`}>{meta.label}</span>
                          {new Date(log.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-sm font-extrabold tabular-nums ${q > 0 ? 'text-green-600' : 'text-rose-600'}`}>{q > 0 ? '+' : ''}{q.toFixed(0)}</p>
                        <p className="text-[11px] text-slate-400 tabular-nums">{Number(log.beforeStock)} → {Number(log.afterStock)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      </div>

      {/* Add / edit product */}
      <Modal
        open={showAddProductModal}
        onClose={() => { setShowAddProductModal(false); clearProductForm(); }}
        title={editingProductId ? 'Edit product' : 'Add product'}
        subtitle={editingProductId ? prodName : 'It will be available in POS right away'}
        icon={editingProductId ? Edit2 : PackagePlus}
        size="lg"
        footer={<div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => { setShowAddProductModal(false); clearProductForm(); }} className={btnSecondary}>Cancel</button>
          <button type="submit" form="product-form" disabled={submitting} className={btnPrimary}><CheckCircle className="w-4 h-4" /> {submitting ? 'Saving…' : editingProductId ? 'Save changes' : 'Add product'}</button>
        </div>}
      >
        <form id="product-form" onSubmit={handleProductSubmit} className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-6">
          <div>
            <label className={fieldLabel}>Photo</label>
            <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full aspect-square rounded-3xl bg-[radial-gradient(circle_at_50%_35%,#ffffff_0%,#f4f1e8_80%)] ring-1 ring-dashed ring-slate-300 hover:ring-brand-400 flex flex-col items-center justify-center gap-2 overflow-hidden cursor-pointer transition">
              {prodImage ? <img src={prodImage} alt="" className="h-3/4 w-3/4 object-contain" /> : <><Camera className="w-7 h-7 text-slate-400" /><span className="text-xs font-semibold text-slate-500">Upload photo</span></>}
            </button>
            <input type="file" ref={fileInputRef} onChange={handleImageFileChange} accept="image/*" className="hidden" />
            <input value={prodImage && !prodImage.startsWith('data:') ? prodImage : ''} onChange={(e) => setProdImage(e.target.value || null)} placeholder="or paste image link" className="mt-2 w-full h-10 px-3 rounded-xl bg-white ring-1 ring-slate-200 focus:ring-2 focus:ring-brand-500 outline-none text-xs" />
            {prodImage && <button type="button" onClick={() => setProdImage(null)} className="mt-2 w-full text-xs font-bold text-rose-600 cursor-pointer">Remove photo</button>}
          </div>
          <div className="space-y-4">
            <div>
              <label className={fieldLabel}>Product name *</label>
              <input value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="e.g. Fortune Kachi Ghani Oil 1L" className={fieldInput} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={fieldLabel}>Barcode</label>
                <input value={prodBarcode} onChange={(e) => setProdBarcode(e.target.value)} placeholder="Scan or type" className={`${fieldInput} font-mono`} />
              </div>
              <div>
                <label className={fieldLabel}>Brand</label>
                <input value={prodBrand} onChange={(e) => setProdBrand(e.target.value)} placeholder="e.g. Amul" className={fieldInput} />
              </div>
            </div>
            <div>
              <label className={fieldLabel}>Category</label>
              <select value={prodCategoryId} onChange={(e) => setProdCategoryId(e.target.value)} className={`${fieldInput} cursor-pointer`}>
                <option value="">Choose a category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={fieldLabel}>Cost price</label>
                <input value={prodPurchasePrice} onChange={(e) => setProdPurchasePrice(e.target.value)} type="number" min="0" step="0.01" placeholder="₹ 0" className={fieldInput} />
              </div>
              <div>
                <label className={fieldLabel}>Selling price *</label>
                <input value={prodSellingPrice} onChange={(e) => setProdSellingPrice(e.target.value)} type="number" min="0" step="0.01" placeholder="₹ 0" className={fieldInput} required />
              </div>
            </div>
            {Number(prodSellingPrice) > 0 && Number(prodPurchasePrice) > 0 && (
              <p className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${Number(prodSellingPrice) > Number(prodPurchasePrice) ? 'bg-green-50 text-green-800' : 'bg-rose-50 text-rose-700'}`}>
                Margin: ₹{(Number(prodSellingPrice) - Number(prodPurchasePrice)).toFixed(2)} per unit ({Math.round(((Number(prodSellingPrice) - Number(prodPurchasePrice)) / Number(prodSellingPrice)) * 100)}%)
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={fieldLabel}>Stock</label>
                <input value={prodStock} onChange={(e) => setProdStock(e.target.value)} type="number" min="0" className={fieldInput} />
              </div>
              <div>
                <label className={fieldLabel}>Unit / pack size</label>
                <input value={prodUnit} onChange={(e) => setProdUnit(e.target.value)} list="unit-options" placeholder="pcs, 1 kg, 500 ml" className={fieldInput} />
                <datalist id="unit-options">{['pcs', 'kg', 'packet', 'l', 'box', '500 g', '1 kg', '1 L', '500 ml'].map((u) => <option key={u} value={u} />)}</datalist>
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Stock in */}
      <Modal
        open={showPurchaseModal}
        onClose={() => { setShowPurchaseModal(false); clearRestockForm(); }}
        title="Add stock"
        subtitle="Record new stock that arrived"
        icon={PackagePlus}
        footer={<div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => { setShowPurchaseModal(false); clearRestockForm(); }} className={btnSecondary}>Cancel</button>
          <button type="submit" form="purchase-form" disabled={submitting} className={btnPrimary}><Plus className="w-4 h-4" /> {submitting ? 'Saving…' : 'Add to stock'}</button>
        </div>}
      >
        {(() => {
          const sel = products.find((p) => p.id === selectedProductId);
          const after = sel ? Number(sel.stock) + (Number(purchaseQty) || 0) : 0;
          return (
            <form id="purchase-form" onSubmit={handlePurchaseSubmit} className="space-y-5">
              <div>
                <label className={fieldLabel}>Product *</label>
                <select value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} className={`${fieldInput} cursor-pointer`} required>
                  <option value="">Choose a product</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} — {Number(p.stock)} in stock</option>)}
                </select>
              </div>
              {sel && (
                <div className="flex items-center gap-3 rounded-2xl bg-slate-50 ring-1 ring-slate-100 p-3.5">
                  <span className="h-12 w-12 rounded-xl bg-white ring-1 ring-slate-100 flex items-center justify-center">{sel.image ? <img src={sel.image} alt="" className="h-8 w-8 object-contain" /> : <Package className="w-5 h-5 text-slate-300" />}</span>
                  <div className="flex-1 min-w-0"><p className="font-bold truncate">{sel.name}</p><p className="text-sm text-slate-500">{sel.unit} · cost ₹{Number(sel.purchasePrice).toFixed(0)}</p></div>
                  <div className="text-right"><p className="text-xs text-slate-500">Stock</p><p className="text-lg font-extrabold tabular-nums">{Number(sel.stock)}{Number(purchaseQty) > 0 && <span className="text-green-600"> → {after}</span>}</p></div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={fieldLabel}>Quantity *</label>
                  <input value={purchaseQty} onChange={(e) => setPurchaseQty(e.target.value)} type="number" min="1" placeholder="e.g. 24" className={fieldInput} required autoFocus />
                </div>
                <div>
                  <label className={fieldLabel}>New cost price</label>
                  <input value={newPurchasePrice} onChange={(e) => setNewPurchasePrice(e.target.value)} type="number" min="0" step="0.01" placeholder="Optional" className={fieldInput} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {[6, 12, 24, 48].map((q) => <button key={q} type="button" onClick={() => setPurchaseQty(String(q))} className="h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-bold cursor-pointer">+{q}</button>)}
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Stock count */}
      <Modal
        open={showAuditModal}
        onClose={() => { setShowAuditModal(false); clearRestockForm(); }}
        title="Stock count"
        subtitle="Fix stock to match what's on the shelf"
        icon={ClipboardCheck}
        footer={<div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => { setShowAuditModal(false); clearRestockForm(); }} className={btnSecondary}>Cancel</button>
          <button type="submit" form="audit-form" disabled={submitting} className={btnPrimary}><CheckCircle className="w-4 h-4" /> {submitting ? 'Saving…' : 'Save count'}</button>
        </div>}
      >
        {(() => {
          const sel = products.find((p) => p.id === selectedProductId);
          const diff = sel && actualStock !== '' ? Number(actualStock) - Number(sel.stock) : 0;
          return (
            <form id="audit-form" onSubmit={handleAuditSubmit} className="space-y-5">
              <div>
                <label className={fieldLabel}>Product *</label>
                <select value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} className={`${fieldInput} cursor-pointer`} required>
                  <option value="">Choose a product</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} — system shows {Number(p.stock)}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl bg-slate-50 ring-1 ring-slate-100 p-4">
                  <p className="text-xs font-semibold text-slate-500">System stock</p>
                  <p className="text-3xl font-extrabold tabular-nums">{sel ? Number(sel.stock) : '—'}</p>
                </div>
                <div>
                  <label className={fieldLabel}>Counted on shelf *</label>
                  <input value={actualStock} onChange={(e) => setActualStock(e.target.value)} type="number" min="0" placeholder="How many are there?" className={`${fieldInput} h-14 text-xl font-bold`} required />
                </div>
              </div>
              {sel && actualStock !== '' && diff !== 0 && (
                <p className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${diff > 0 ? 'bg-green-50 text-green-800' : 'bg-rose-50 text-rose-700'}`}>Stock will change by {diff > 0 ? '+' : ''}{diff}</p>
              )}
              <div>
                <label className={fieldLabel}>Reason</label>
                <input value={auditReason} onChange={(e) => setAuditReason(e.target.value)} placeholder="e.g. damaged, expired, miscount" className={fieldInput} />
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {['Damaged', 'Expired', 'Miscount', 'Theft'].map((r) => <button key={r} type="button" onClick={() => setAuditReason(r)} className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${auditReason === r ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{r}</button>)}
                </div>
              </div>
            </form>
          );
        })()}
      </Modal>
    </div>
  );
}
