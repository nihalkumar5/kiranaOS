'use client';

import React, { useState, useEffect, useRef, useMemo, useDeferredValue, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { playSuccessSound, playErrorSound } from '@/lib/sounds';
import { io } from 'socket.io-client';
import Sidebar from '@/components/Sidebar';
import CustomerPicker from '@/components/pos/CustomerPicker';
import BillSuccess from '@/components/pos/BillSuccess';
import Modal, { fieldLabel, fieldInput, btnPrimary, btnSecondary } from '@/components/ui/Modal';
import BillCustomerPanel from '@/components/pos/BillCustomerPanel';
import CameraScanner from '@/components/pos/CameraScanner';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import {
  Scan,
  User,
  Search,
  Trash2,
  Plus,
  Minus,
  Printer,
  Share2,
  Clock,
  ShoppingCart,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  XCircle,
  X,
  Sparkles,
  ShoppingBag,
  Zap,
  QrCode as QrCodeIcon,
  Check,
  Receipt,
  LayoutGrid,
  Keyboard,
  MapPin,
  ChevronDown,
  Bike,
  ShieldCheck,
  Tag,
  Phone,
  Barcode,
  CornerDownLeft,
  Banknote,
  Smartphone,
  BookOpen,
  CreditCard,
  ScanLine,
  RefreshCw,
  PackageCheck,
} from 'lucide-react';

interface Product {
  id: string;
  barcode: string | null;
  name: string;
  image: string | null;
  purchasePrice: string;
  sellingPrice: string;
  stock: string;
  unit: string;
  brand: string | null;
  gst: string;
  category?: {
    id: string;
    name: string;
  };
}

interface CartItem {
  product: Product;
  quantity: number;
}

interface Customer {
  id: string;
  name: string;
  mobile: string;
  creditBalance?: number;
  creditLimit?: number;
}

interface OnlineOrder {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'READY' | 'PICKED_UP' | 'CANCELLED';
  totalAmount: string;
  paymentMode: string;
  createdAt: string;
  customer: {
    name: string;
    mobile: string;
  };
  items: {
    id: string;
    quantity: string;
    price: string;
    product: {
      name: string;
      unit: string;
    };
  }[];
}

const CATEGORY_ITEMS = [
  { id: 'ALL', name: 'All Items', icon: '/icons/kirana/basket.png', tint: 'bg-brand-50' },
  { id: 'Dairy, Bread & Eggs', name: 'Dairy & Eggs', icon: '/icons/kirana/milk.png', tint: 'bg-sky-50' },
  { id: 'Atta, Rice & Dal', name: 'Atta, Rice & Dal', icon: '/icons/kirana/wheat.png', tint: 'bg-amber-50' },
  { id: 'Oil, Ghee & Masala', name: 'Oil & Masala', icon: '/icons/kirana/oil.png', tint: 'bg-lime-50' },
  { id: 'Snacks & Munchies', name: 'Snacks & Biscuits', icon: '/icons/kirana/chips.png', tint: 'bg-orange-50' },
  { id: 'Cold Drinks & Juices', name: 'Drinks & Juices', icon: '/icons/kirana/soda.png', tint: 'bg-rose-50' },
  { id: 'Instant & Frozen Food', name: 'Instant Food', icon: '/icons/kirana/noodles.png', tint: 'bg-yellow-50' },
  { id: 'Cleaning Essentials', name: 'Cleaning & Bath', icon: '/icons/kirana/soap.png', tint: 'bg-cyan-50' },
  { id: 'Personal Care', name: 'Personal Care', icon: '/icons/kirana/lotion.png', tint: 'bg-violet-50' },
  { id: 'Paan Corner', name: 'Paan Corner', icon: '/icons/kirana/leaf.png', tint: 'bg-green-50' },
];

const POPULAR_SEARCH_CHIPS = [
  { label: 'Milk (Doodh)', query: 'milk' },
  { label: 'Atta', query: 'atta' },
  { label: 'Cooking Oil', query: 'oil' },
  { label: 'Chai Patti', query: 'tea' },
  { label: 'Biscuits', query: 'biscuit' },
  { label: 'Maggi', query: 'maggi' },
  { label: 'Namkeen', query: 'namkeen' },
  { label: 'Soap (Sabun)', query: 'soap' },
  { label: 'Bread', query: 'bread' },
  { label: 'Tata Salt', query: 'salt' },
  { label: 'Rice (Chawal)', query: 'rice' },
  { label: 'Dal', query: 'dal' },
];

const HINGLISH_MAP: Record<string, string[]> = {
  doodh: ['milk', 'amul', 'dairy', 'chaas', 'cow'],
  dudh: ['milk', 'amul', 'dairy'],
  milk: ['doodh', 'milk', 'dairy', 'amul'],
  aata: ['atta', 'flour', 'aashirvaad', 'wheat', 'chakki'],
  atta: ['atta', 'aata', 'flour', 'aashirvaad', 'wheat', 'chakki'],
  flour: ['atta', 'aata', 'maida', 'besan'],
  maida: ['flour', 'maida'],
  besan: ['gram flour', 'besan'],
  tel: ['oil', 'fortune', 'mustard', 'refined', 'safola', 'dhara', 'sunflower', 'sarson'],
  tail: ['oil', 'fortune', 'mustard', 'refined'],
  sarson: ['mustard', 'oil', 'tel', 'sarso'],
  oil: ['oil', 'tel', 'fortune', 'mustard', 'refined'],
  cheeni: ['sugar', 'madhur', 'shakar', 'chini'],
  chini: ['sugar', 'madhur', 'shakar', 'cheeni'],
  shakar: ['sugar', 'jaggery', 'gud'],
  gud: ['jaggery', 'gud', 'sugar'],
  sugar: ['sugar', 'cheeni', 'chini', 'madhur'],
  namak: ['salt', 'tata salt', 'sendha'],
  salt: ['salt', 'namak', 'tata'],
  chai: ['tea', 'chai', 'red label', 'tata tea', 'wagh bakri', 'taj mahal'],
  chay: ['tea', 'chai', 'red label', 'tata tea'],
  tea: ['tea', 'chai', 'chay', 'red label', 'tata tea'],
  coffee: ['coffee', 'nescafe', 'bru'],
  biskut: ['biscuit', 'parle', 'good day', 'marie', 'oreo', 'monaco', 'bounce', 'bourbon', 'cookies', 'krackjack'],
  biscuit: ['biscuit', 'parle', 'good day', 'marie', 'oreo'],
  biscut: ['biscuit', 'parle', 'good day'],
  cookie: ['biscuit', 'cookies'],
  daal: ['dal', 'toor', 'moong', 'chana', 'urad', 'masoor', 'pulses', 'arhar'],
  dal: ['dal', 'daal', 'toor', 'moong', 'chana', 'urad', 'masoor'],
  chawal: ['rice', 'basmati', 'kolam', 'daawat', 'india gate', 'sona masoori'],
  rice: ['rice', 'chawal', 'basmati', 'kolam'],
  sabun: ['soap', 'dettol', 'lifebuoy', 'dove', 'lux', 'pears', 'cinthol', 'godrej'],
  soap: ['soap', 'sabun', 'dettol', 'lux', 'dove'],
  surf: ['detergent', 'surf excel', 'tide', 'ariel', 'rin', 'wheel', 'ghadi', 'powder'],
  detergent: ['detergent', 'surf', 'tide', 'ariel', 'rin'],
  dahi: ['curd', 'yogurt', 'dahi'],
  curd: ['curd', 'dahi'],
  makkhan: ['butter', 'amul butter', 'butter'],
  butter: ['butter', 'makkhan', 'amul'],
  paneer: ['paneer', 'cottage cheese'],
  ghee: ['ghee', 'amul ghee', 'ananda', 'patanjali', 'gowardhan'],
  masala: ['masala', 'spices', 'mdh', 'everest', 'catch', 'haldi', 'mirch', 'dhaniya', 'garam masala'],
  haldi: ['turmeric', 'haldi'],
  mirch: ['chilli', 'mirch', 'red chilli'],
  namkeen: ['bhujia', 'namkeen', 'haldiram', 'bikaji', 'mixture', 'sev'],
  bhujia: ['bhujia', 'namkeen', 'haldiram', 'bikaji'],
  chips: ['chips', 'lays', 'kurkure', 'bingo', 'wafer', 'potato'],
  kurkure: ['kurkure', 'chips', 'snacks', 'namkeen'],
  paani: ['water', 'bisleri', 'kinley', 'aquafina'],
  pani: ['water', 'bisleri', 'kinley', 'aquafina'],
  water: ['water', 'bisleri', 'kinley', 'aquafina'],
  colddrink: ['drink', 'coke', 'pepsi', 'sprite', 'thums up', 'frooti', 'maaza', 'limca', 'fanta', 'beverage', 'cola'],
  drink: ['coke', 'pepsi', 'sprite', 'frooti', 'drink'],
  shampoo: ['shampoo', 'clinic plus', 'head & shoulders', 'sunsilk', 'dove', 'pantene'],
  toothpaste: ['colgate', 'close up', 'pepsodent', 'sensodyne', 'dant kanti', 'paste'],
  paste: ['toothpaste', 'colgate', 'close up'],
  maggi: ['maggi', 'noodles', 'yippee'],
  noodles: ['maggi', 'noodles', 'yippee'],
  bread: ['bread', 'pav', 'brown bread', 'white bread'],
  pav: ['pav', 'bread'],
  anda: ['egg', 'eggs'],
  ande: ['egg', 'eggs'],
  egg: ['egg', 'eggs', 'anda'],
};

function formatProductName(name: string) {
  if (!name) return '';
  return name
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ''))
    .join(' ');
}

// Ultra-fast memoized Product Card for Blinkit Grid
const ProductGridCard = React.memo(
  function ProductGridCard({
    product: p,
    cartQty,
    onTap,
    onUpdateQty,
    soldWeek = 0,
  }: {
    product: Product;
    cartQty: number;
    soldWeek?: number;
    onTap: (p: Product) => void;
    onUpdateQty: (key: string, qty: number) => void;
  }) {
    const price = Number(p.sellingPrice);
    const mrp = Math.max(Number(p.purchasePrice || 0), Math.ceil((price * 1.2) / 5) * 5);
    const discountPercent = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
    const hot = soldWeek >= 5;

    return (
      <div
        onClick={() => onTap(p)}
        className="bg-white rounded-2xl ring-1 ring-slate-200/70 hover:ring-brand-300 shadow-card hover:shadow-lift p-2.5 flex flex-col justify-between transition-shadow duration-200 group relative cursor-pointer select-none"
      >
        {/* Product photo: fills the stage; white photo backgrounds blend into the tint */}
        <div className="relative w-full aspect-[5/4] rounded-xl overflow-hidden bg-[#f5f3ee] flex items-center justify-center">
          {p.image ? (
            <img
              src={p.image}
              alt={p.name}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain p-2.5 mix-blend-multiply transition-transform duration-300 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex flex-col items-center gap-1.5 px-3 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-2xl font-semibold text-brand-700 ring-1 ring-slate-200" style={{ fontFamily: 'var(--font-heading, Georgia), serif' }}>
                {p.name.trim().charAt(0).toUpperCase()}
              </span>
              <span className="text-[11px] font-medium text-slate-400 line-clamp-1">{p.brand || 'No photo yet'}</span>
            </div>
          )}

          {discountPercent > 0 && (
            <span className="absolute left-2 top-2 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-sm">
              {discountPercent}% OFF
            </span>
          )}
          {hot && (
            <span className="absolute left-2 bottom-2 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-brand-800 ring-1 ring-slate-200">
              Best seller
            </span>
          )}
        </div>

        {/* Product Name & Pack */}
        <div className="flex-1 flex flex-col justify-end mt-2.5 px-0.5">
          {p.brand && (
            <span className="text-[10px] font-bold uppercase tracking-wide text-brand-600 block mb-0.5 truncate">
              {p.brand}
            </span>
          )}
          <h4 className="text-[13px] sm:text-sm font-semibold text-slate-900 leading-[1.3] line-clamp-2 min-h-[34px] tracking-tight">
            {formatProductName(p.name)}
          </h4>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <span>{p.unit || '1 unit'}</span>
            <span className="h-0.5 w-0.5 rounded-full bg-slate-300" />
            <span className={soldWeek > 0 ? 'text-slate-600' : 'text-slate-400'}>{soldWeek > 0 ? `${Number(soldWeek.toFixed(1))} sold this week` : 'No sale this week'}</span>
          </div>
        </div>

        {/* Bottom Price Row & Iconic Blinkit ADD Button */}
        <div className="flex items-center justify-between mt-3">
          {/* Price & MRP */}
          <div className="flex flex-col">
            <span className="text-[17px] font-extrabold text-slate-900 leading-none tabular-nums">
              ₹{price.toFixed(0)}
            </span>
            {mrp > price && (
              <span className="text-[11px] text-slate-400 line-through mt-1 leading-none tabular-nums">
                ₹{mrp.toFixed(0)}
              </span>
            )}
          </div>

          {/* BLINKIT FAMOUS ADD BUTTON / STEPPER */}
          <div onClick={(e) => e.stopPropagation()}>
            {cartQty > 0 ? (
              <div className="flex items-center bg-brand-gradient text-white rounded-xl h-9 px-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateQty(p.barcode || p.id, cartQty - 1);
                  }}
                  className="w-6 h-6 flex items-center justify-center hover:bg-brand-700 rounded-lg text-white font-bold cursor-pointer transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-black text-xs px-2.5 text-white">
                  {cartQty}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateQty(p.barcode || p.id, cartQty + 1);
                  }}
                  className="w-6 h-6 flex items-center justify-center hover:bg-brand-700 rounded-lg text-white font-bold cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTap(p);
                }}
                className="h-9 px-4 bg-brand-50 hover:bg-brand-600 text-brand-700 hover:text-white ring-1 ring-brand-200 hover:ring-brand-600 rounded-xl text-xs font-extrabold tracking-wider transition-colors cursor-pointer"
              >
                ADD
              </button>
            )}
          </div>
        </div>
      </div>
    );
  },
  (prev, next) => {
    return (
      prev.cartQty === next.cartQty &&
      prev.soldWeek === next.soldWeek &&
      prev.product.id === next.product.id &&
      prev.product.sellingPrice === next.product.sellingPrice &&
      prev.product.stock === next.product.stock &&
      prev.product.name === next.product.name &&
      prev.product.image === next.product.image
    );
  }
);

export default function PosPage() {
  const { user, store, logout, loading: authLoading } = useAuth();
  const router = useRouter();

  // Cart State
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [isCartLoaded, setIsCartLoaded] = useState(false);

  // Load cart from localStorage
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem('kos_cart');
      if (savedCart) {
        setCart(JSON.parse(savedCart));
      }
    } catch (e) {
      console.error('Failed to load cart', e);
    }
    setIsCartLoaded(true);
  }, []);

  // Save cart to localStorage (debounced)
  useEffect(() => {
    if (!isCartLoaded) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem('kos_cart', JSON.stringify(cart));
      } catch (e) {
        console.error('Failed to save cart', e);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [cart, isCartLoaded]);

  // Input states & filters
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [visibleCount, setVisibleCount] = useState(48);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CARD' | 'CREDIT'>('CASH');
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string | null>(null);
  const [cashTendered, setCashTendered] = useState<number | null>(null);
  const [heldCarts, setHeldCarts] = useState<Array<{ id: string; time: string; customerName?: string; cart: Record<string, CartItem>; total: number }>>([]);

  // Customer states
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [isGuest, setIsGuest] = useState(true);

  // Blinkit Cart Drawer Toggle (visible on desktop side-by-side or mobile bottom sheet)
  const [showCartDrawer, setShowCartDrawer] = useState(false);

  // Two-tab POS: false = "Saamaan" (products), true = "Bill" (cart + payment)
  const billViewRef = useRef(false);
  // On desktop the Bill panel is a tab, not a slide-over: no slide animation, no stacking above the header
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    billViewRef.current = showCartDrawer;
    document.body.dataset.posView = showCartDrawer ? 'bill' : 'items';
    return () => { delete document.body.dataset.posView; };
  }, [showCartDrawer]);

  // UI state
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [lastOrder, setLastOrder] = useState<any | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [whatsappSent, setWhatsappSent] = useState(false);

  // Online Orders Drawer State
  const [onlineOrders, setOnlineOrders] = useState<OnlineOrder[]>([]);
  const [salesWeek, setSalesWeek] = useState<Record<string, number>>({});
  const fetchSalesWeek = useCallback(async () => {
    try {
      const res = await api.get('/products/sales-week');
      setSalesWeek(res.data?.data || {});
    } catch {
      /* the cards simply show no sales figure */
    }
  }, []);
  useEffect(() => {
    fetchSalesWeek();
  }, [fetchSalesWeek]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [showOnlineDrawer, setShowOnlineDrawer] = useState(false);
  const [activeOrderTab, setActiveOrderTab] = useState<'online' | 'recent'>('online');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Quick Add Item State
  const [showQuickAddModal, setShowQuickAddModal] = useState(false);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [quickAddBarcode, setQuickAddBarcode] = useState('');
  const [quickAddName, setQuickAddName] = useState('');
  const [quickAddPrice, setQuickAddPrice] = useState('');
  const [quickAddBuyPrice, setQuickAddBuyPrice] = useState('');
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  // Refs for Autofocus & click outside
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const discountInputRef = useRef<HTMLInputElement>(null);
  const customerMobileRef = useRef<HTMLInputElement>(null);

  // Search Dropdown state
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [searchSelectedIndex, setSearchSelectedIndex] = useState(-1);
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // Close search dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSearchDropdown(false);
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load products list (with instant hydration from sessionStorage)
  useEffect(() => {
    try {
      const cached = sessionStorage.getItem('kos_products_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setProductsList(parsed);
        }
      }
    } catch (e) {}

    fetchProducts();
    fetchOnlineOrders();

    const handleVoiceUpdate = (e: any) => {
      const updated = e.detail;
      if (updated && updated.id) {
        setProductsList((prev: Product[]) =>
          prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p))
        );
      } else {
        fetchProducts();
      }
    };
    window.addEventListener('kiranaos:product-updated', handleVoiceUpdate);
    return () => window.removeEventListener('kiranaos:product-updated', handleVoiceUpdate);
  }, []);

  // Autofocus on barcode input
  useEffect(() => {
    const focusTimer = setTimeout(() => {
      if (typeof window !== "undefined" && window.innerWidth >= 1024) { 
        searchInputRef.current?.focus(); 
      }
    }, 100);
    return () => clearTimeout(focusTimer);
  }, []);

  // WebSockets real-time sync for online orders
  useEffect(() => {
    if (!store?.id || !user) return;
    if (typeof window === 'undefined') return;

    try {
      const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || '';
      if (!SOCKET_URL) return;

      const socket = io(SOCKET_URL, {
        query: { storeId: store.id },
        transports: ['websocket', 'polling'],
        autoConnect: false,
      });

      socket.connect();

      socket.on('new-online-order', (onlineOrder: OnlineOrder) => {
        playSuccessSound();
        showToast(`New Online Order from ${onlineOrder.customer.name}!`, 'success');
        setOnlineOrders((prev) => [onlineOrder, ...prev]);
      });

      return () => {
        socket.disconnect();
      };
    } catch (e) {
      console.warn('Socket connection skipped in serverless mode');
    }
  }, [store, user]);

  // Cart Calculations
  const cartTotals = useMemo(() => {
    let subtotal = 0; 
    let totalTax = 0; 
    let totalItemsPrice = 0; 
    let itemCount = 0;
    let totalMrp = 0;

    Object.values(cart).forEach(({ product, quantity }) => {
      const price = Number(product.sellingPrice);
      const gstRate = Number(product.gst || 0);
      const mrp = Math.max(Number(product.purchasePrice || 0), Math.ceil((price * 1.2) / 5) * 5);

      const itemTotal = price * quantity;
      const basePrice = price / (1 + gstRate / 100);
      const itemGst = (price - basePrice) * quantity;
      const itemSubtotal = itemTotal - itemGst;

      subtotal += itemSubtotal;
      totalTax += itemGst;
      totalItemsPrice += itemTotal;
      totalMrp += mrp * quantity;
      itemCount += quantity;
    });

    const finalTotal = Math.max(0, totalItemsPrice - discount);
    const totalSavings = Math.max(0, totalMrp - finalTotal);

    return {
      subtotal,
      totalTax,
      totalItemsPrice,
      totalMrp,
      totalSavings,
      finalTotal,
      itemCount
    };
  }, [cart, discount]);

  // Dynamic UPI QR Code
  useEffect(() => {
    if (paymentMode === 'UPI' && cartTotals.finalTotal > 0) {
      const upiId = store?.upiId || 'kiranaos@okhdfcbank';
      const storeName = store?.name || 'Kirana Store';
      const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(storeName)}&am=${cartTotals.finalTotal.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Bill Payment')}`;
      QRCode.toDataURL(upiUrl, { width: 200, margin: 1, color: { dark: '#b87806', light: '#ffffff' } })
        .then((url) => setUpiQrDataUrl(url))
        .catch((e) => console.error('QR code generation error', e));
    } else {
      setUpiQrDataUrl(null);
    }
  }, [paymentMode, cartTotals.finalTotal, store]);

  // Voice Billing listener
  useEffect(() => {
    const handleVoiceAddToCart = (event: any) => {
      const { product, quantity = 1 } = event.detail || {};
      if (!product) return;
      const key = product.barcode || product.id;
      setCart((prevCart) => {
        const existing = prevCart[key];
        playSuccessSound();
        if (existing) {
          return {
            ...prevCart,
            [key]: { ...existing, quantity: existing.quantity + quantity },
          };
        } else {
          return {
            ...prevCart,
            [key]: { product, quantity },
          };
        }
      });
      setShowCartDrawer(true);
      showToast(`🛒 ${quantity}x ${product.name} added!`, 'success');
    };

    window.addEventListener('kirana_add_to_cart', handleVoiceAddToCart as any);
    return () => window.removeEventListener('kirana_add_to_cart', handleVoiceAddToCart as any);
  }, []);

  // Keyboard shortcuts listener
  const handleCheckoutRef = useRef<() => void>(() => {});
  useEffect(() => {
    handleCheckoutRef.current = handleCheckout;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchFocused(true);
        setShowSearchDropdown(true);
        showToast('Search & Scanner Focused [F2]', 'success');
      } else if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchFocused(true);
        setShowSearchDropdown(true);
      } else if (e.key === 'F3') {
        e.preventDefault();
        setQuickAddBarcode('');
        setShowQuickAddModal(true);
      } else if (e.key === 'F4') {
        e.preventDefault();
        setShowCustomerModal(true);
      } else if (e.key === 'F8') {
        e.preventDefault();
        discountInputRef.current?.focus();
      } else if (e.key === 'F9') {
        e.preventDefault();
        setPaymentMode('CASH');
        showToast('Mode: CASH [F9]', 'success');
      } else if (e.key === 'F10') {
        e.preventDefault();
        setPaymentMode('UPI');
        showToast('Mode: UPI QR [F10]', 'success');
      } else if (e.key === 'F12') {
        e.preventDefault();
        if (!billViewRef.current) setShowCartDrawer(true);
        else handleCheckoutRef.current();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setSearchQuery('');
        setShowSearchDropdown(false);
        setShowCustomerModal(false);
        setShowQuickAddModal(false);
        setShowReceipt(false);
        setCashTendered(null);
        if (typeof window !== "undefined" && window.innerWidth >= 1024) { 
          searchInputRef.current?.focus(); 
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchProducts = async (query = '') => {
    try {
      const response = await api.get(`/products?search=${query}`);
      const list = response.data.data || [];
      setProductsList(list);
      if (!query && list.length > 0) {
        try {
          sessionStorage.setItem('kos_products_cache', JSON.stringify(list));
        } catch (e) {}
      }
    } catch (e) {
      console.error('Failed to load products', e);
    }
  };

  const fetchOnlineOrders = async () => {
    try {
      const response = await api.get('/online-orders');
      setOnlineOrders(response.data.data || []);
    } catch (e) {
      console.error('Failed to fetch online orders', e);
    }
  };

  const fetchRecentOrders = async () => {
    try {
      const response = await api.get('/orders');
      const d = response.data.data;
      setRecentOrders(Array.isArray(d) ? d : d?.orders || []);
    } catch (e) {
      console.error('Failed to fetch recent orders', e);
    }
  };

  useEffect(() => {
    if (showOnlineDrawer) {
      if (activeOrderTab === 'online') fetchOnlineOrders();
      else fetchRecentOrders();
    }
  }, [showOnlineDrawer, activeOrderTab]);

  const handleUpdateOnlineStatus = async (orderId: string, newStatus: string) => {
    setUpdatingOrderId(orderId);
    try {
      await api.put(`/online-orders/${orderId}/status`, { status: newStatus });
      const done: Record<string, string> = { APPROVED: 'Order accepted. Stock updated.', READY: 'Marked ready for pickup.', PICKED_UP: 'Order handed over and paid.', CANCELLED: 'Order cancelled.' };
      showToast(done[newStatus] || 'Order updated', 'success');
      playSuccessSound();
      fetchOnlineOrders();
      fetchProducts();
    } catch (err: any) {
      playErrorSound();
      showToast(err.response?.data?.message || 'Failed to update order status', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Camera scanner: find the product by barcode and add it. Returns its name, or null when unknown.
  const productsRef = useRef<Product[]>([]);
  productsRef.current = productsList;
  const addByBarcode = async (code: string): Promise<string | null> => {
    let product: Product | undefined = productsRef.current.find((p) => p.barcode === code);
    if (!product) {
      try {
        const res = await api.get('/products', { params: { barcode: code } });
        const d = res.data?.data;
        product = (Array.isArray(d) ? d : d?.products || [])[0];
      } catch {
        product = undefined;
      }
    }
    if (!product) {
      playErrorSound();
      return null;
    }
    handleGridProductTap(product);
    return product.name;
  };

  const handleGridProductTap = useCallback((product: Product) => {
    const key = product.barcode || product.id;
    setCart((prevCart) => {
      const existing = prevCart[key];
      playSuccessSound();
      if (existing) {
        return {
          ...prevCart,
          [key]: { ...existing, quantity: existing.quantity + 1 },
        };
      } else {
        return {
          ...prevCart,
          [key]: { product, quantity: 1 },
        };
      }
    });
  }, []);

  const updateQuantity = useCallback((key: string, newQty: number) => {
    setCart((prevCart) => {
      if (newQty <= 0) {
        const next = { ...prevCart };
        delete next[key];
        return next;
      }
      return {
        ...prevCart,
        [key]: { ...prevCart[key], quantity: newQty },
      };
    });
  }, []);

  const clearCart = () => {
    setCart({});
    setDiscount(0);
    setCashTendered(null);
    localStorage.removeItem('kos_cart');
    setShowCartDrawer(false);
    showToast('Cart cleared', 'success');
    if (typeof window !== "undefined" && window.innerWidth >= 1024) { 
      searchInputRef.current?.focus(); 
    }
  };

  // Customer handlers
  const handleCustomerMobileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, '');
    setCustomerMobile(val);

    if (val.length === 10) {
      try {
        const res = await api.get(`/customers/mobile/${val}`);
        if (res.data?.data) {
          setCustomer(res.data.data);
          setCustomerName(res.data.data.name);
          setIsNewCustomer(false);
          setIsGuest(false);
          showToast(`Customer: ${res.data.data.name} selected!`, 'success');
        } else {
          setCustomer(null);
          setIsNewCustomer(true);
          setIsGuest(false);
        }
      } catch (err) {
        setCustomer(null);
        setIsNewCustomer(true);
        setIsGuest(false);
      }
    } else {
      setCustomer(null);
      setIsNewCustomer(false);
    }
  };

  const attachCustomer = (c: Customer) => {
    setCustomer(c);
    setCustomerName(c.name);
    setCustomerMobile(c.mobile);
    setIsNewCustomer(false);
    setIsGuest(false);
    setShowCustomerModal(false);
    setShowCartDrawer(true);
    showToast(`${c.name} added to bill`, 'success');
  };

  const detachCustomer = (silent = false) => {
    setCustomer(null);
    setCustomerName('');
    setCustomerMobile('');
    setIsNewCustomer(false);
    setIsGuest(true);
    if (!silent) showToast('Customer removed — walk-in bill', 'success');
  };

  const handleCreateCustomer = async () => {
    if (!customerMobile || !customerName) return;
    try {
      const res = await api.post('/customers', {
        mobile: customerMobile,
        name: customerName,
      });
      setCustomer(res.data.data);
      setIsNewCustomer(false);
      setIsGuest(false);
      showToast('Customer saved successfully', 'success');
      setShowCustomerModal(false);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to create customer', 'error');
    }
  };

  const handleQuickAddProduct = async () => {
    if (!quickAddName || !quickAddPrice) {
      showToast('Name and Selling Price are required', 'error');
      return;
    }
    setIsQuickAdding(true);
    try {
      const payload = {
        name: quickAddName,
        barcode: quickAddBarcode || null,
        sellingPrice: quickAddPrice,
        purchasePrice: quickAddBuyPrice || quickAddPrice,
        stock: '100',
        unit: 'pc',
        gst: '0',
        storeId: store?.id
      };
      const res = await api.post('/products', payload);
      const newProduct = res.data.data;
      
      showToast('Product added successfully!', 'success');
      playSuccessSound();
      setShowQuickAddModal(false);
      setQuickAddName('');
      setQuickAddPrice('');
      setQuickAddBuyPrice('');
      setQuickAddBarcode('');
      
      fetchProducts();
      handleGridProductTap(newProduct);
    } catch (err: any) {
      playErrorSound();
      showToast(err.response?.data?.message || 'Failed to add product', 'error');
    } finally {
      setIsQuickAdding(false);
    }
  };

  // Checkout submission
  const handleCheckout = async () => {
    const cartItemsList = Object.values(cart);
    if (cartItemsList.length === 0) {
      showToast('Cart is empty! Add items first.', 'error');
      playErrorSound();
      return;
    }

    if (paymentMode === 'CREDIT' && !customer && !customerMobile) {
      showToast('Add a customer to bill on credit.', 'error');
      playErrorSound();
      setShowCustomerModal(true);
      return;
    }

    setCheckingOut(true);
    try {
      let finalCustomerId = customer?.id || null;
      if (isNewCustomer && customerMobile && customerName) {
        const custRes = await api.post('/customers', {
          mobile: customerMobile,
          name: customerName,
        });
        finalCustomerId = custRes.data.data.id;
      }

      const orderPayload = {
        customerId: finalCustomerId,
        customerName: customerName || (customer ? customer.name : undefined),
        customerMobile: customerMobile || (customer ? customer.mobile : undefined),
        discount,
        paymentMode,
        subtotal: cartTotals.subtotal,
        gstAmount: cartTotals.totalTax,
        totalAmount: cartTotals.finalTotal,
        items: cartItemsList.map((item) => {
          const price = Number(item.product.sellingPrice);
          const gstRate = Number(item.product.gst || 0);
          const basePrice = price / (1 + gstRate / 100);
          const itemGst = (price - basePrice) * item.quantity;
          
          return {
            productId: item.product.id,
            quantity: item.quantity,
            price: price,
            gstRate: gstRate,
            gstAmount: itemGst
          };
        }),
      };

      const res = await api.post('/orders', orderPayload);
      const order = res.data.data;
      order.guestMobile = customerMobile;
      order.customerName = customer?.name || customerName || undefined;

      playSuccessSound();
      setLastOrder(order);
      fetchSalesWeek();
      setShowReceipt(true);
      setWhatsappSent(false);

      clearCart();
      detachCustomer(true);
      showToast('Order placed', 'success');
      fetchProducts();
    } catch (err: any) {
      playErrorSound();
      showToast(err.response?.data?.message || 'Checkout failed', 'error');
    } finally {
      setCheckingOut(false);
    }
  };

  const triggerPrintReceipt = () => {
    window.print();
  };

  const triggerWhatsAppBill = () => {
    if (!lastOrder) return;
    const phone = lastOrder.customer?.mobile || lastOrder.guestMobile;
    if (!phone) {
      showToast('No customer phone attached', 'error');
      return;
    }

    try {
      const storeName = store?.name || 'KiranaOS';
      let message = `*🧾 Bill from ${storeName}*\n\n`;
      message += `Order ID: #${lastOrder.id.slice(0, 8)}\n`;
      message += `Date: ${new Date(lastOrder.createdAt).toLocaleDateString()}\n\n`;
      message += `*Items:*\n`;
      
      lastOrder.items.forEach((item: any) => {
        message += `• ${item.product?.name || 'Item'} (x${item.quantity}) - ₹${item.price * item.quantity}\n`;
      });
      
      const finalAmount = lastOrder.totalAmount - (lastOrder.discount || 0);
      message += `\n*Total: ₹${lastOrder.totalAmount}*`;
      if (lastOrder.discount && lastOrder.discount > 0) {
         message += `\nDiscount: ₹${lastOrder.discount}`;
         message += `\n*Final Amount: ₹${finalAmount}*`;
      }
      message += `\n\nThank you for shopping with us! 🙏`;

      const encodedMessage = encodeURIComponent(message);
      let finalPhone = phone.replace(/[^0-9]/g, '');
      if (finalPhone.length === 10) {
        finalPhone = `91${finalPhone}`;
      }
      
      const waUrl = `https://wa.me/${finalPhone}?text=${encodedMessage}`;
      window.open(waUrl, '_blank');
      
      showToast(`Opening WhatsApp for +${finalPhone}`, 'success');
      setWhatsappSent(true);
    } catch (e) {
      showToast('WhatsApp transmission failed', 'error');
    }
  };

  // Smart Hinglish & Fuzzy Filter for products (non-blocking with deferred query)
  const filteredProducts = useMemo(() => {
    const rawQuery = deferredSearchQuery.trim().toLowerCase();

    const categoryFilter = (p: Product) => {
      if (selectedCategory === 'ALL') return true;
      const catName = (p.category?.name || '').toLowerCase();
      const sel = selectedCategory.toLowerCase();
      return catName.includes(sel) || sel.includes(catName);
    };

    if (!rawQuery) {
      return productsList.filter(categoryFilter);
    }

    const queryTokens = rawQuery.split(/\s+/).filter(Boolean);

    // Expand search terms with Hinglish synonyms
    const expandedTokens = new Set<string>();
    queryTokens.forEach((token) => {
      expandedTokens.add(token);
      if (HINGLISH_MAP[token]) {
        HINGLISH_MAP[token].forEach((syn) => expandedTokens.add(syn.toLowerCase()));
      }
    });

    const scored = productsList
      .filter(categoryFilter)
      .map((p) => {
        const name = p.name.toLowerCase();
        const brand = (p.brand || '').toLowerCase();
        const barcode = (p.barcode || '').toLowerCase();
        const category = (p.category?.name || '').toLowerCase();

        let score = 0;

        // Exact barcode match gets highest priority
        if (barcode === rawQuery) {
          score += 1000;
        } else if (barcode.includes(rawQuery)) {
          score += 500;
        }

        // Exact name match
        if (name === rawQuery) {
          score += 600;
        } else if (name.startsWith(rawQuery)) {
          score += 300;
        } else if (name.includes(rawQuery)) {
          score += 200;
        }

        // Direct token matches
        for (const token of queryTokens) {
          if (name.includes(token)) score += 80;
          if (brand.includes(token)) score += 60;
          if (category.includes(token)) score += 40;
        }

        // Hinglish / Synonym matches
        for (const syn of expandedTokens) {
          if (!queryTokens.includes(syn)) {
            if (name.includes(syn)) score += 70;
            if (brand.includes(syn)) score += 40;
            if (category.includes(syn)) score += 20;
          }
        }

        return { product: p, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.product);

    return scored;
  }, [productsList, deferredSearchQuery, selectedCategory]);

  // Reset pagination chunk when query/category changes
  useEffect(() => {
    setVisibleCount(48);
  }, [deferredSearchQuery, selectedCategory]);

  const handleSearchKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    const currentValue = e.currentTarget.value;
    const cleanQuery = currentValue.trim();

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchSelectedIndex((prev) =>
        prev < Math.min(filteredProducts.length, 10) - 1 ? prev + 1 : prev
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();

      if (!cleanQuery) {
        setShowSearchDropdown(false);
        setIsSearchFocused(false);
        return;
      }

      // Barcode auto-scanner case (digits 6+)
      const isBarcode = /^\d{6,}$/.test(cleanQuery);
      if (isBarcode) {
        const exactBarcodeProduct = productsList.find((p) => p.barcode === cleanQuery);
        if (exactBarcodeProduct) {
          handleGridProductTap(exactBarcodeProduct);
          setSearchQuery('');
          setShowSearchDropdown(false);
          setSearchSelectedIndex(-1);
          return;
        }

        try {
          const res = await api.get('/products', { params: { barcode: cleanQuery } });
          const d = res.data?.data;
          const found = (Array.isArray(d) ? d : d?.products || [])[0];
          if (found) {
            handleGridProductTap(found);
            setSearchQuery('');
            setShowSearchDropdown(false);
            setSearchSelectedIndex(-1);
            return;
          }
        } catch (err) {}

        playErrorSound();
        setQuickAddBarcode(cleanQuery);
        setShowQuickAddModal(true);
        setSearchQuery('');
        setShowSearchDropdown(false);
        return;
      }

      // Enter adds the highlighted result (the first one when nothing was picked with the arrows)
      const pickIndex = searchSelectedIndex >= 0 ? searchSelectedIndex : 0;
      if (pickIndex < filteredProducts.length) {
        const picked = filteredProducts[pickIndex];
        handleGridProductTap(picked);
        showToast(`${picked.name} added to bill`, 'success');
        setSearchQuery('');
        setSearchSelectedIndex(-1);
        return;
      }

      // Regular text search: close dropdown, keep grid filtered to view products
      setShowSearchDropdown(false);
      setIsSearchFocused(false);
      setSearchSelectedIndex(-1);
    } else if (e.key === 'Escape') {
      setShowSearchDropdown(false);
      setIsSearchFocused(false);
      setSearchSelectedIndex(-1);
    }
  };

  const pendingOnlineCount = onlineOrders.filter((o) => o.status === 'PENDING').length;

  if (authLoading || !user) {
    return (
      <div className="flex-1 min-h-screen flex items-center justify-center bg-brand-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 border-4 border-black/20 border-t-brand-600 rounded-full animate-spin" />
          <span className="text-xs font-black text-slate-900">Loading Blinkit KiranaOS...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#f5f6fb] text-[#1c1c1c] font-sans antialiased overflow-hidden selection:bg-brand-600 selection:text-white">
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main Blinkit Layout */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Toast Notification */}
        {toast && (
          <div className={`fixed bottom-6 right-6 z-[160] px-4 py-3 rounded-2xl border text-xs font-black shadow-2xl flex items-center gap-2.5 transition-all transform animate-in slide-in-from-bottom-5 duration-200 ${
              toast.type === 'success' 
                ? 'bg-slate-900 text-emerald-400 border-emerald-500/30' 
                : 'bg-rose-950 text-rose-200 border-rose-500/40'
            }`}
          >
            {toast.type === 'success' ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-rose-400" />}
            <span>{toast.message}</span>
          </div>
        )}

        {/* BLINKIT POS TOP BAR */}
        <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/70 px-3 sm:px-4 lg:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 flex-shrink-0 z-30 no-print">
          {/* Store Status Pill */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex flex-col">
              <span className="text-[11px] font-semibold text-slate-400">POS Billing</span>
              <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 truncate max-w-[220px]">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                {store?.name || 'Counter 01'}
              </span>
            </div>
            {/* Mobile Store Badge */}
            <div className="sm:hidden flex items-center gap-1.5 bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200 text-emerald-800 text-xs font-black">
              <span className="w-2 h-2 rounded-full bg-brand-600 animate-pulse" />
              <span>POS</span>
            </div>
          </div>

          {/* Blinkit Big Search Bar & Barcode Scanner Omnibox */}
          <div ref={searchContainerRef} className="flex-1 min-w-0 max-w-2xl relative">
            <div className={`relative flex items-center bg-slate-100/80 hover:bg-slate-100 rounded-2xl border transition-all duration-150 ${
              isSearchFocused 
                ? 'bg-white border-brand-600 ring-3 ring-brand-600/15 shadow-sm' 
                : 'border-slate-200/80 hover:border-slate-300'
            }`}>
              {/* Left Icon: Live Barcode or Search */}
              <div className="pl-3.5 pr-2 flex items-center pointer-events-none shrink-0">
                {/^\d+$/.test(searchQuery.trim()) ? (
                  <Barcode className="w-4 h-4 text-brand-600 animate-pulse" />
                ) : (
                  <Search className={`w-4 h-4 transition-colors ${isSearchFocused ? 'text-brand-600' : 'text-slate-400'}`} />
                )}
              </div>

              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => {
                  setIsSearchFocused(true);
                  setShowSearchDropdown(true);
                }}
                onClick={() => {
                  setIsSearchFocused(true);
                  setShowSearchDropdown(true);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchDropdown(true);
                  setSearchSelectedIndex(-1);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search products, brands, or scan barcode..."
                className="w-full bg-transparent py-2.5 pr-2 text-xs sm:text-[13px] text-slate-800 placeholder-slate-400 font-medium outline-none"
              />

              {/* Right Indicators: Clear button & F2 Shortcut pill */}
              <div className="flex items-center gap-1.5 pr-3 shrink-0">
                {searchQuery.trim() !== '' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchSelectedIndex(-1);
                      searchInputRef.current?.focus();
                    }}
                    className="p-1 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <span className="hidden sm:inline-flex items-center text-[10px] font-mono font-bold bg-white text-slate-400 border border-slate-200/90 px-1.5 py-0.5 rounded-md shadow-2xs">
                  F2
                </span>
              </div>
            </div>

            {/* Dropdown Suggestions & Quick Staples */}
            <AnimatePresence>
              {showSearchDropdown && (isSearchFocused || searchQuery.trim() !== '') && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.99 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-200/90 overflow-hidden z-50 divide-y divide-slate-100"
                >
                  {/* State 1: Search is Empty -> Show Clean Trending Kirana Staples */}
                  {searchQuery.trim() === '' ? (
                    <div>
                      <div className="px-4 pt-4 pb-3">
                        <div className="flex items-baseline justify-between">
                          <p className="text-sm font-semibold text-slate-900">Common items</p>
                          <p className="text-xs text-slate-400">Type a name, or scan a barcode</p>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-1 sm:grid-cols-3">
                          {POPULAR_SEARCH_CHIPS.map((chip) => (
                            <button
                              key={chip.label}
                              type="button"
                              onClick={() => {
                                setSearchQuery(chip.query);
                                setShowSearchDropdown(false);
                                setIsSearchFocused(false);
                                setSearchSelectedIndex(-1);
                              }}
                              className="group flex h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-left text-sm text-slate-700 transition-colors duration-150 hover:bg-brand-50 hover:text-slate-900"
                            >
                              <Search className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-brand-600" aria-hidden />
                              <span className="truncate">{chip.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-sm">
                        <span className="flex items-center gap-2 text-slate-600">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: '#16a34a' }} aria-hidden />
                          Barcode scanner ready
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowSearchDropdown(false);
                            setQuickAddBarcode('');
                            setShowQuickAddModal(true);
                          }}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-slate-800 transition-colors duration-150 hover:bg-white"
                        >
                          <Plus className="h-4 w-4 text-brand-700" aria-hidden />
                          Add a new item
                          <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200">F3</kbd>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* State 2: Query has text */}
                      {/* Barcode scanner banner if digits */}
                      {/^\d{6,}$/.test(searchQuery.trim()) && (
                        <div className="px-3.5 py-2 bg-emerald-50/90 border-b border-emerald-100 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 text-emerald-900 font-bold">
                            <Barcode className="w-4 h-4 text-brand-600" />
                            <span>Barcode detected: <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-emerald-200">{searchQuery.trim()}</code></span>
                          </div>
                          <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                            Press <kbd className="font-mono bg-white px-1.5 py-0.5 rounded border border-emerald-200 shadow-2xs">Enter ↵</kbd> to add
                          </span>
                        </div>
                      )}

                      {/* Omnibox Result Counter & Keyboard Hints */}
                      <div className="px-4 py-2 bg-slate-50/80 flex items-center justify-between text-[11px] text-slate-500 font-semibold border-b border-slate-100">
                        <span>{filteredProducts.length} items found for "{searchQuery}"</span>
                        <span className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
                          <span>↑↓ navigate</span> • <span>Enter to add</span> • <span>Esc close</span>
                        </span>
                      </div>

                      {/* Products List */}
                      {filteredProducts.length > 0 ? (
                        <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
                          {filteredProducts.slice(0, 10).map((product, index) => {
                            const inCartQty = cart[product.barcode || product.id]?.quantity || 0;
                            const isSelected = searchSelectedIndex === index || (searchSelectedIndex === -1 && index === 0);

                            return (
                              <div
                                key={product.id}
                                onMouseEnter={() => setSearchSelectedIndex(index)}
                                onClick={() => {
                                  handleGridProductTap(product);
                                  showToast(`${product.name} added to bill`, 'success');
                                  setSearchQuery('');
                                  setSearchSelectedIndex(-1);
                                  searchInputRef.current?.focus();
                                }}
                                className={`flex items-center justify-between px-4 py-3 cursor-pointer transition-colors ${
                                  isSelected ? 'bg-emerald-50/80 border-l-2 border-brand-600' : 'hover:bg-slate-50'
                                }`}
                              >
                                {/* Left: Product Thumbnail & Meta */}
                                <div className="flex items-center gap-3 min-w-0 pr-3">
                                  <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center font-bold text-xs text-slate-700 shrink-0 overflow-hidden">
                                    {product.image ? (
                                      <img src={product.image} alt={product.name} className="w-full h-full object-contain p-0.5" />
                                    ) : (
                                      <span className="text-slate-500 font-mono font-bold">{product.name.slice(0, 2).toUpperCase()}</span>
                                    )}
                                  </div>

                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="text-xs font-bold text-slate-900 truncate leading-snug">{formatProductName(product.name)}</p>
                                      {product.brand && (
                                        <span className="text-[9px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                                          {product.brand}
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium mt-0.5">
                                      <span>{product.unit || 'unit'}</span>
                                      <span>•</span>
                                      <span className="text-slate-600 font-semibold">{salesWeek[product.id] ? `${Number(salesWeek[product.id].toFixed(1))} sold this week` : 'No sale this week'}</span>
                                      {product.barcode && (
                                        <>
                                          <span>•</span>
                                          <span className="font-mono text-slate-400">#{product.barcode}</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Right: Price & One-click + ADD Button */}
                                <div className="flex items-center gap-3 shrink-0">
                                  <div className="text-right">
                                    <span className="text-sm font-mono font-black text-brand-600">
                                      ₹{Number(product.sellingPrice).toFixed(0)}
                                    </span>
                                    {Number(product.purchasePrice) > Number(product.sellingPrice) && (
                                      <p className="text-[10px] text-slate-400 line-through">
                                        ₹{Number(product.purchasePrice).toFixed(0)}
                                      </p>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleGridProductTap(product);
                                      searchInputRef.current?.focus();
                                    }}
                                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                      inCartQty > 0
                                        ? 'bg-brand-600 text-white shadow-xs hover:bg-brand-700'
                                        : 'bg-emerald-50 hover:bg-brand-600 text-brand-600 hover:text-white border border-emerald-200 hover:border-brand-600'
                                    }`}
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>{inCartQty > 0 ? `${inCartQty} in Cart` : 'ADD'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-6 text-center">
                          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-2 text-slate-400">
                            <Search className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-bold text-slate-800">No product found for "{searchQuery}"</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Try Hinglish alias like "doodh", "atta", "tel", or add item</p>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAddName(searchQuery);
                              setShowSearchDropdown(false);
                              setShowQuickAddModal(true);
                            }}
                            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add "{searchQuery}" to Store [F3]</span>
                          </button>
                        </div>
                      )}

                      {/* Dropdown Footer */}
                      {filteredProducts.length > 0 && (
                        <div className="px-4 py-2.5 bg-slate-50/80 flex items-center justify-between text-xs text-slate-500 font-medium border-t border-slate-100">
                          <span>Don't see your item?</span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAddName(searchQuery);
                              setShowSearchDropdown(false);
                              setShowQuickAddModal(true);
                            }}
                            className="text-brand-600 hover:underline font-bold text-xs cursor-pointer"
                          >
                            + Quick Add "{searchQuery}" [F3]
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Quick Actions & Blinkit Green Cart Button */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              onClick={() => {
                setQuickAddBarcode('');
                setShowQuickAddModal(true);
              }}
              className="hidden md:flex items-center gap-1.5 px-3 py-2 bg-[#f5f6fb] hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold border border-gray-200 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-brand-600" />
              <span>Add Item [F3]</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCameraScanner(true)}
              aria-label="Scan barcode with camera"
              title="Scan with camera"
              className="flex items-center gap-1.5 p-2 md:px-3 bg-night-900 hover:bg-night-800 text-white rounded-xl transition-colors cursor-pointer"
            >
              <ScanLine className="w-4 h-4" />
              <span className="hidden md:inline text-xs font-bold">Scan</span>
            </button>

            <button
              onClick={() => {
                fetchOnlineOrders();
                setShowOnlineDrawer(true);
              }}
              className="relative p-2 bg-[#f5f6fb] hover:bg-gray-200 text-gray-700 rounded-xl border border-gray-200 transition-colors cursor-pointer"
              title="Store orders"
              aria-label={pendingOnlineCount > 0 ? `Store orders, ${pendingOnlineCount} new` : 'Store orders'}
            >
              <ShoppingBag className="w-4 h-4 text-gray-700" />
              {pendingOnlineCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                  {pendingOnlineCount}
                </span>
              )}
            </button>

            {/* Saamaan | Bill tabs (tablet & desktop) */}
            <div role="tablist" aria-label="POS view" className="hidden md:flex items-center gap-1 rounded-2xl bg-slate-100 p-1.5 ring-1 ring-slate-200/80">
              <button
                role="tab" aria-selected={!showCartDrawer}
                onClick={() => setShowCartDrawer(false)}
                className={`h-12 px-5 rounded-xl text-[15px] font-extrabold flex items-center gap-2.5 transition-colors cursor-pointer ${!showCartDrawer ? 'bg-brand-gradient text-white' : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'}`}
              >
                <LayoutGrid className="w-5 h-5" /> Products
              </button>
              <button
                role="tab" aria-selected={showCartDrawer}
                onClick={() => setShowCartDrawer(true)}
                className={`h-12 pl-5 pr-3 rounded-xl text-[15px] font-extrabold flex items-center gap-2.5 transition-colors cursor-pointer ${showCartDrawer ? 'bg-brand-gradient text-white' : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'}`}
              >
                <Receipt className="w-5 h-5" /> Bill
                {cartTotals.itemCount > 0 ? (
                  <span className={`rounded-lg px-2 py-1 text-sm font-extrabold tabular-nums ${showCartDrawer ? 'bg-white text-brand-700' : 'bg-brand-gradient text-white'}`}>
                    {cartTotals.itemCount} · ₹{cartTotals.finalTotal.toFixed(0)}
                  </span>
                ) : (
                  <span className={`rounded-lg px-2 py-1 text-xs font-bold ${showCartDrawer ? 'bg-white/20 text-white' : 'bg-white text-slate-400'}`}>empty</span>
                )}
                <kbd className={`hidden xl:inline rounded-md px-1.5 py-0.5 font-mono text-[11px] ${showCartDrawer ? 'bg-white/15 text-white/80' : 'bg-white text-slate-400 ring-1 ring-slate-200'}`}>F12</kbd>
              </button>
            </div>

            {/* Mobile cart button */}
            <button
              onClick={() => setShowCartDrawer(!showCartDrawer)}
              aria-label="Open bill"
              className="md:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-brand-gradient text-white cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="tabular-nums">{cartTotals.itemCount}</span>
            </button>
          </div>
        </header>

        {/* Mobile Horizontal Category Rail (Swipeable Chips) */}
        <div className="md:hidden bg-white border-b border-gray-200/90 px-2.5 py-2 overflow-x-auto hide-scrollbar flex items-center gap-1.5 shrink-0 select-none">
          {CATEGORY_ITEMS.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 transition-all font-bold ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'bg-slate-100/90 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <img src={cat.icon} alt="" className="w-4 h-4" />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>

        {/* 2-COLUMN MAIN CONTENT (Categories Rail for Desktop + Product Grid + Slide Cart) */}
        <div className="flex-1 flex overflow-hidden no-print relative">
          {/* 1. LEFT CATEGORY RAIL (Desktop Only) */}
          <aside className={`hidden md:flex ${showCartDrawer ? 'lg:hidden' : ''} w-60 bg-[#fdf4d8] border-r border-[#ecdcae] overflow-y-auto flex-shrink-0 flex-col gap-1 p-3 select-none hide-scrollbar`}>
            <span className="px-2 pt-1 pb-2 text-sm font-semibold text-[#7a5a17]">Categories</span>
            {CATEGORY_ITEMS.map((cat) => {
              const isActive = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`flex items-center gap-3 px-2 py-2 rounded-xl text-left transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-white text-slate-900 ring-1 ring-[#e3c873]'
                      : 'text-[#5b4a2a] hover:bg-white/60 hover:text-slate-900'
                  }`}
                >
                  <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg ${isActive ? 'bg-[#fdf4d8]' : 'bg-white/70'}`}>
                    <img src={cat.icon} alt="" className="h-7 w-7" />
                  </span>
                  <span className={`text-[14px] leading-tight truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* 2. CENTER PRODUCT CATALOG FEED */}
          <main className={`flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6 bg-[#f5f6fb] ${showCartDrawer ? 'lg:hidden' : ''}`}>
            {/* Category Title & Product Count (Clean Header without redundant banners) */}
            {selectedCategory === 'ALL' && !searchQuery && (
              <button
                type="button"
                onClick={() => setShowCameraScanner(true)}
                className="md:hidden mb-4 w-full rounded-2xl bg-night-900 text-white px-4 py-3.5 flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
              >
                <span className="h-11 w-11 shrink-0 rounded-xl bg-white/10 flex items-center justify-center"><ScanLine className="w-5 h-5" /></span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-bold">Scan items with camera</span>
                  <span className="block text-[12px] text-white/70">Keep scanning, each pack goes into the bill</span>
                </span>
                <ArrowRight className="w-5 h-5 text-white/70" />
              </button>
            )}
            {selectedCategory === 'ALL' && !searchQuery && (
              <div className="relative mb-5 overflow-hidden rounded-2xl hidden md:block bg-[#fdf4d8] ring-1 ring-[#ecdcae] px-6 py-5 text-slate-900">
                <div className="relative z-10 flex items-center justify-between gap-6">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-600">Counter live</p>
                    <h2 className="mt-1 text-xl font-extrabold tracking-tight">Ready to bill, {user?.name?.split(' ')[0] || 'there'}</h2>
                    <p className="mt-1 text-[13px] text-slate-600">Scan a barcode, press F2 to search, or tap a product below.</p>
                  </div>
                  <div className="hidden lg:flex items-center gap-3">
                    {[
                      { k: 'Products', v: productsList.length },
                      { k: 'Sold this week', v: Number(Object.values(salesWeek).reduce((a, b) => a + b, 0).toFixed(0)) },
                      { k: 'In cart', v: cartTotals.itemCount },
                    ].map((t) => (
                      <div key={t.k} className="min-w-[92px] rounded-2xl bg-white/80 px-4 py-2.5 ring-1 ring-[#ecdcae] ">
                        <div className="text-[11px] font-medium text-slate-600">{t.k}</div>
                        <div className="text-xl font-extrabold tabular-nums">{t.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <img src="/icons/kirana/basket.png" alt="" className="pointer-events-none absolute -right-4 -bottom-6 h-32 w-32 opacity-20 lg:hidden" />
              </div>
            )}
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
                <span>{CATEGORY_ITEMS.find((c) => c.id === selectedCategory)?.name || 'Products'}</span>
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">{filteredProducts.length} items</span>
              </h3>
            </div>

            {/* BLINKIT PRODUCT CARDS GRID */}
            {filteredProducts.length === 0 ? (
              <div className="h-72 flex flex-col items-center justify-center bg-white rounded-2xl border border-dashed border-brand-200 p-8 text-center">
                <div className="w-20 h-20 rounded-2xl bg-brand-50 flex items-center justify-center mb-3">
                  <img src={CATEGORY_ITEMS.find((c) => c.id === selectedCategory)?.icon || '/icons/kirana/basket.png'} alt="" className="w-12 h-12" />
                </div>
                <h4 className="text-[15px] font-bold text-slate-900">Nothing on this shelf yet</h4>
                <p className="text-[13px] text-slate-500 mt-1">Add your first product and it will show up here.</p>
                <button
                  onClick={() => {
                    setQuickAddBarcode('');
                    setShowQuickAddModal(true);
                  }}
                  className="mt-4 px-5 py-2.5 bg-brand-gradient text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  + Add Product Now
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-3.5 pb-32 md:pb-28">
                  {filteredProducts.slice(0, visibleCount).map((p) => {
                    const cartQty = cart[p.barcode || p.id]?.quantity || 0;
                    return (
                      <ProductGridCard
                        key={p.id}
                        product={p}
                        cartQty={cartQty}
                        onTap={handleGridProductTap}
                        onUpdateQty={updateQuantity}
                        soldWeek={salesWeek[p.id] || 0}
                      />
                    );
                  })}
                </div>

                {filteredProducts.length > visibleCount && (
                  <div className="flex justify-center pb-36 md:pb-8">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + 48)}
                      className="px-6 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-300 hover:border-brand-600 text-slate-800 text-xs font-bold shadow-xs transition-all cursor-pointer select-none"
                    >
                      Load More Items ({filteredProducts.length - visibleCount} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </main>

          {/* 3. BLINKIT SLIDE-IN CART & BILLING REGISTER (Desktop Side Panel / Mobile Bottom Sheet) */}
          <AnimatePresence>
            {showCartDrawer && (
              <>
                {/* Mobile Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setShowCartDrawer(false)}
                  className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-[95]"
                />

                <motion.aside
                  initial={isDesktop ? false : { x: '100%' }}
                  animate={isDesktop ? undefined : { x: 0 }}
                  exit={isDesktop ? undefined : { x: '100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 300 }}
                  className="fixed inset-y-0 right-0 z-[100] lg:z-auto lg:!transform-none w-full sm:max-w-md lg:static lg:max-w-none lg:flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:grid-rows-[auto_auto_minmax(0,1fr)] bg-white flex flex-col h-full overflow-y-auto lg:overflow-visible pb-28 lg:pb-0 shadow-2xl lg:shadow-none"
                >
                  {/* Cart Drawer Header */}
                  <div className="sticky top-0 z-10 lg:static p-3.5 sm:p-4 lg:px-6 border-b border-slate-100 flex items-center justify-between bg-white shrink-0 lg:col-span-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setShowCartDrawer(false)}
                        className="lg:hidden p-1.5 -ml-1 hover:bg-slate-100 rounded-xl text-slate-700 transition-colors cursor-pointer"
                        title="Back to products"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <h3 className="text-lg lg:text-2xl font-extrabold text-slate-900 tracking-tight">Current bill</h3>
                      <span className="text-xs lg:text-sm font-bold bg-brand-50 text-brand-700 ring-1 ring-brand-100 px-2.5 py-1 rounded-full tabular-nums">
                        {cartTotals.itemCount} {cartTotals.itemCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={clearCart}
                        disabled={cartTotals.itemCount === 0}
                        className="h-10 px-3.5 flex items-center gap-1.5 text-sm font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer rounded-xl transition-colors"
                      >
                        <Trash2 className="w-4 h-4" /> Clear
                      </button>
                      <button
                        onClick={() => setShowCartDrawer(false)}
                        className="hidden lg:flex items-center gap-2 h-10 px-4 rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100 text-sm font-bold cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" /> Add more items
                      </button>
                    </div>
                  </div>

                <div className="lg:col-start-1 lg:row-start-2 px-4 pt-4 lg:px-6 lg:pt-5">
                  <BillCustomerPanel
                    customer={customer}
                    paymentMode={paymentMode}
                    onAttach={attachCustomer}
                    onDetach={() => detachCustomer()}
                    onOpenPicker={() => setShowCustomerModal(true)}
                    onOpenKhata={() => router.push('/credit')}
                  />
                </div>
                {/* Cart Items List */}
                <div className="shrink-0 lg:flex-1 lg:overflow-y-auto p-4 lg:px-6 space-y-2.5 lg:col-start-1 lg:row-start-3">
                  {Object.keys(cart).length > 0 && (
                    <button type="button" onClick={() => setShowCameraScanner(true)} className="lg:hidden w-full h-11 rounded-xl ring-1 ring-dashed ring-slate-300 text-[13px] font-semibold text-slate-700 flex items-center justify-center gap-2 cursor-pointer">
                      <ScanLine className="w-4 h-4" /> Scan more items
                    </button>
                  )}
                  {Object.keys(cart).length > 0 && (
                    <p className="text-xs font-bold text-slate-500 px-1 pt-1">Items in this bill · {cartTotals.itemCount}</p>
                  )}
                  {Object.keys(cart).length === 0 ? (
                    <div className="rounded-2xl bg-white ring-1 ring-slate-200/70 p-6 lg:p-8">
                      <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
                        <span className="w-20 h-20 shrink-0 rounded-2xl bg-[radial-gradient(circle_at_50%_35%,#ffffff_0%,#e6e9ff_80%)] ring-1 ring-brand-100 flex items-center justify-center"><img src="/icons/kirana/basket.png" alt="" className="w-12 h-12" /></span>
                        <div className="flex-1">
                          <p className="text-xl font-extrabold text-slate-900 tracking-tight">This bill is empty</p>
                          <p className="text-sm text-slate-500 mt-1">Scan a barcode, search with <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600 ring-1 ring-slate-200">F2</kbd>, or tap a popular item below.</p>
                        </div>
                        <button onClick={() => setShowCartDrawer(false)} className="h-12 px-5 rounded-2xl bg-brand-gradient text-white text-sm font-extrabold hover:brightness-110 flex items-center gap-2 cursor-pointer transition"><LayoutGrid className="w-4 h-4" /> Browse products</button>
                      </div>

                      <p className="mt-7 mb-3 text-xs font-bold text-slate-500">Quick add · popular items</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3">
                        {productsList.filter((p) => Number(p.stock) > 0).slice(0, 8).map((p) => (
                          <button
                            key={p.id}
                            onClick={() => handleGridProductTap(p)}
                            className="group flex items-center gap-3 rounded-2xl bg-slate-50 hover:bg-brand-50 ring-1 ring-slate-100 hover:ring-brand-200 p-2.5 pr-3 text-left cursor-pointer transition-colors"
                          >
                            <span className="h-12 w-12 shrink-0 rounded-xl bg-white ring-1 ring-slate-100 flex items-center justify-center">
                              {p.image ? <img src={p.image} alt="" className="h-8 w-8 object-contain" /> : <ShoppingBag className="w-5 h-5 text-slate-400" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-bold text-slate-900 truncate">{p.name}</span>
                              <span className="block text-sm font-extrabold text-brand-700 tabular-nums">₹{Number(p.sellingPrice).toFixed(0)}</span>
                            </span>
                            <span className="h-8 w-8 shrink-0 rounded-lg bg-white ring-1 ring-slate-200 group-hover:bg-brand-gradient group-hover:ring-0 group-hover:text-white text-brand-700 flex items-center justify-center transition-colors"><Plus className="w-4 h-4" /></span>
                          </button>
                        ))}
                      </div>

                      <div className="mt-7 grid grid-cols-2 2xl:grid-cols-4 gap-3">
                        {[
                          { k: 'F2', t: 'Search products', i: Search },
                          { k: 'Scan', t: 'Barcode scanner', i: ScanLine },
                          { k: 'F4', t: 'Add customer', i: User },
                          { k: 'F12', t: 'Place order', i: Receipt },
                        ].map(({ k, t, i: Icon }) => (
                          <div key={k} className="flex items-center gap-3 rounded-2xl ring-1 ring-dashed ring-slate-200 px-3.5 py-3">
                            <Icon className="w-5 h-5 text-brand-600 shrink-0" />
                            <span className="min-w-0 flex-1 text-sm font-semibold text-slate-700 truncate">{t}</span>
                            <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-600 ring-1 ring-slate-200">{k}</kbd>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    Object.entries(cart).map(([key, item]) => {
                      const price = Number(item.product.sellingPrice);
                      const itemTotal = price * item.quantity;

                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-3 p-2.5 pr-3 bg-white rounded-2xl ring-1 ring-slate-200/70 hover:ring-brand-200 transition-shadow"
                        >
                          {/* Photo / Thumbnail */}
                          <div className="w-14 h-14 rounded-xl bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,#eef1ff_75%)] flex items-center justify-center overflow-hidden shrink-0 p-2">
                            {item.product.image ? (
                              <img
                                src={item.product.image}
                                alt={item.product.name}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <div className="w-full h-full rounded-lg bg-emerald-50 text-brand-600 font-bold text-xs flex items-center justify-center font-mono">
                                {item.product.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>

                          {/* Product Info */}
                          <div className="min-w-0 flex-1">
                            <h5 className="text-[13px] lg:text-sm font-bold text-slate-900 truncate leading-snug">
                              {item.product.name}
                            </h5>
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 tabular-nums">
                              <span>₹{price.toFixed(0)}</span>
                              {item.product.unit && (
                                <>
                                  <span>•</span>
                                  <span>{item.product.unit}</span>
                                </>
                              )}
                              {item.quantity > 1 && (
                                <span className="text-[10px] font-mono text-gray-400">
                                  (×{item.quantity})
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Stepper & Total Price */}
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center bg-brand-gradient text-white rounded-xl h-9 px-1">
                              <button
                                type="button"
                                onClick={() => updateQuantity(key, item.quantity - 1)}
                                className="w-7 h-7 flex items-center justify-center hover:bg-white/15 rounded-lg text-white cursor-pointer transition-colors"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="font-mono font-black text-xs px-2 text-white">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(key, item.quantity + 1)}
                                className="w-7 h-7 flex items-center justify-center hover:bg-white/15 rounded-lg text-white cursor-pointer transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <div className="min-w-[56px] text-right">
                              <span className="font-mono font-black text-sm text-gray-900 block leading-tight">
                                ₹{itemTotal.toFixed(0)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Payment panel */}
                {(Object.keys(cart).length > 0 || isDesktop) && (() => {
                  const empty = Object.keys(cart).length === 0;
                  const modes = [
                    { id: 'CASH', label: 'Cash', key: 'F9', icon: Banknote },
                    { id: 'UPI', label: 'UPI', key: 'F10', icon: Smartphone },
                    { id: 'CREDIT', label: 'Credit', key: '', icon: BookOpen },
                    { id: 'CARD', label: 'Card', key: '', icon: CreditCard },
                  ];
                  return (
                  <div className="p-4 lg:p-6 bg-slate-50/80 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col gap-4 shrink-0 lg:col-start-2 lg:row-start-2 lg:row-span-2 lg:overflow-y-auto">
                    {/* Total card */}
                    <div className="rounded-2xl bg-[#fdf4d8] ring-1 ring-[#ecdcae] text-slate-900 p-5">
                      <p className="text-xs font-bold text-slate-600">Amount to pay</p>
                      <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight">₹{cartTotals.finalTotal.toFixed(0)}</p>
                      <div className="mt-4 space-y-1.5 text-sm text-slate-600">
                        <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">₹{cartTotals.subtotal.toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>GST (included)</span><span className="tabular-nums">₹{cartTotals.totalTax.toFixed(2)}</span></div>
                        {discount > 0 && <div className="flex justify-between text-green-300 font-bold"><span>Discount [F8]</span><span className="tabular-nums">-₹{discount.toFixed(2)}</span></div>}
                      </div>
                    </div>

                    {/* Payment modes */}
                    <div>
                      <p className="mb-2 text-xs font-bold text-slate-500">Payment method</p>
                      <div className="grid grid-cols-2 gap-2">
                        {modes.map((m) => {
                          const on = paymentMode === m.id;
                          const credit = m.id === 'CREDIT';
                          return (
                            <button
                              key={m.id}
                              type="button"
                              disabled={empty}
                              onClick={() => { setPaymentMode(m.id as any); setCashTendered(null); }}
                              className={`h-14 px-3.5 rounded-2xl flex items-center gap-2.5 text-[15px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                                on
                                  ? credit ? 'bg-rose-600 text-white' : 'bg-brand-gradient text-white'
                                  : 'bg-white ring-1 ring-slate-200 text-slate-700 hover:ring-brand-300 hover:text-slate-900'
                              }`}
                            >
                              <m.icon className="w-5 h-5" />
                              <span className="flex-1 text-left">{m.label}</span>
                              {m.key && <kbd className={`hidden lg:inline rounded-md px-1.5 py-0.5 font-mono text-[10px] ${on ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>{m.key}</kbd>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {!empty && paymentMode === 'UPI' && (
                      <div className="p-4 bg-white rounded-2xl ring-1 ring-green-200 flex items-center gap-4">
                        <div className="bg-white p-1.5 rounded-xl shrink-0 ring-1 ring-slate-100">
                          {upiQrDataUrl ? <img src={upiQrDataUrl} alt="UPI QR" className="w-24 h-24 object-contain" /> : <QrCodeIcon className="w-24 h-24 text-slate-800" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-green-700">Scan with any UPI app</p>
                          <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">₹{cartTotals.finalTotal.toFixed(0)}</p>
                          <p className="text-sm text-slate-500 truncate">{store?.upiId || 'kiranaos@okhdfcbank'}</p>
                        </div>
                      </div>
                    )}

                    {!empty && paymentMode === 'CASH' && (
                      <div className="p-4 bg-white rounded-2xl ring-1 ring-slate-200 space-y-3">
                        <p className="text-xs font-bold text-slate-500">Cash received</p>
                        <div className="grid grid-cols-4 gap-2">
                          {[100, 200, 500].map((amt) => (
                            <button key={amt} type="button" onClick={() => setCashTendered(amt)}
                              className={`h-11 rounded-xl text-sm font-bold tabular-nums transition-colors cursor-pointer ${cashTendered === amt ? 'bg-night-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>₹{amt}</button>
                          ))}
                          <button type="button" onClick={() => setCashTendered(cartTotals.finalTotal)}
                            className={`h-11 rounded-xl text-sm font-bold transition-colors cursor-pointer ${cashTendered === cartTotals.finalTotal ? 'bg-night-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>Exact</button>
                        </div>
                        {cashTendered !== null && cashTendered > cartTotals.finalTotal && (
                          <div className="px-4 py-3 bg-green-50 ring-1 ring-green-200 rounded-xl flex items-center justify-between">
                            <span className="text-sm font-bold text-green-900">Return change</span>
                            <span className="text-xl font-extrabold text-green-700 tabular-nums">₹{(cashTendered - cartTotals.finalTotal).toFixed(0)}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {!empty && paymentMode === 'CREDIT' && !customer && (
                      <div className="px-4 py-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200 text-sm font-semibold text-amber-900">Add a customer to put this bill on credit.</div>
                    )}

                    <button
                      onClick={handleCheckout}
                      disabled={checkingOut || empty}
                      className="max-lg:fixed max-lg:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:left-3 max-lg:right-3 max-lg:w-auto max-lg:z-20 max-lg:shadow-[0_12px_30px_-10px_rgba(60,40,0,0.55)] mt-auto w-full h-16 rounded-2xl bg-brand-gradient hover:brightness-110 disabled:opacity-40 disabled:hover:brightness-100 disabled:cursor-not-allowed text-white text-lg font-extrabold flex items-center justify-between px-6 cursor-pointer transition"
                    >
                      <span className="tabular-nums">₹{cartTotals.finalTotal.toFixed(0)}</span>
                      <span className="flex items-center gap-2">
                        {checkingOut ? 'Placing order…' : empty ? 'Add items to bill' : 'Place order'}
                        {!empty && !checkingOut && <kbd className="hidden lg:inline rounded-md bg-white/20 px-1.5 py-0.5 font-mono text-xs">F12</kbd>}
                        <ArrowRight className="w-5 h-5" />
                      </span>
                    </button>
                  </div>
                  );
                })()}
              </motion.aside>
              </>
            )}
          </AnimatePresence>

          {/* Mobile Sticky Blinkit Floating Cart Pill */}
          {cartTotals.itemCount > 0 && !showCartDrawer && (
            <div className="fixed bottom-[74px] left-3 right-3 md:absolute md:bottom-5 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[min(560px,calc(100%-2rem))] z-[85] animate-in slide-in-from-bottom-3 duration-200">
              <button
                onClick={() => setShowCartDrawer(true)}
                className="w-full bg-[#fdf4d8] ring-1 ring-[#ecdcae] text-slate-900 p-2.5 pl-3 rounded-2xl ring-1 ring-[#ecdcae] flex items-center justify-between transition-shadow cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white ring-1 ring-[#ecdcae] flex items-center justify-center font-black text-xs shrink-0">
                    {cartTotals.itemCount}
                  </div>
                  <div className="text-left">
                    <span className="text-[11px] font-medium text-slate-600 block leading-tight">
                      {cartTotals.itemCount} {cartTotals.itemCount === 1 ? 'item' : 'items'} · {customer ? customer.name : 'Walk-in'}
                    </span>
                    <span className="text-sm sm:text-base font-mono font-black block leading-tight">
                      ₹{cartTotals.finalTotal.toFixed(0)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 font-bold text-xs bg-white text-night-800 px-3.5 py-2.5 rounded-xl shrink-0">
                  <span>View bill</span>
                  <kbd className="hidden lg:inline font-mono text-[10px] text-slate-400">F12</kbd>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CUSTOMER PICKER */}
      <CustomerPicker
        open={showCustomerModal}
        currentId={customer?.id}
        onClose={() => setShowCustomerModal(false)}
        onSelect={attachCustomer}
        onWalkIn={() => { detachCustomer(true); setShowCustomerModal(false); }}
      />

      {/* QUICK ADD MODAL */}
      <Modal open={showQuickAddModal} onClose={() => setShowQuickAddModal(false)} title="Add new product" subtitle="It will be added to the cart once saved" icon={Plus}
        footer={<div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setShowQuickAddModal(false)} className={btnSecondary}>Cancel</button>
          <button type="button" onClick={handleQuickAddProduct} disabled={isQuickAdding || !quickAddName || !quickAddPrice} className={btnPrimary}><Check className="w-4 h-4" /> {isQuickAdding ? 'Adding…' : 'Save & add to cart'}</button>
        </div>}>
        <form onSubmit={(e) => { e.preventDefault(); if (quickAddName && quickAddPrice) handleQuickAddProduct(); }} className="space-y-4">
          <div>
            <label className={fieldLabel}>Product name *</label>
            <input value={quickAddName} onChange={(e) => setQuickAddName(e.target.value)} placeholder="e.g. Amul Butter 500g" className={fieldInput} autoFocus />
          </div>
          <div>
            <label className={fieldLabel}>Barcode <span className="font-normal text-slate-400">(optional)</span></label>
            <input value={quickAddBarcode} onChange={(e) => setQuickAddBarcode(e.target.value)} placeholder="Scan or type" className={`${fieldInput} font-mono`} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={fieldLabel}>Selling price *</label>
              <div className="flex items-center h-12 rounded-2xl bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500"><span className="pl-4 pr-1.5 font-bold text-slate-400">₹</span><input type="number" min="0" value={quickAddPrice} onChange={(e) => setQuickAddPrice(e.target.value)} placeholder="275" className="flex-1 h-full bg-transparent outline-none text-[15px] tabular-nums" /></div>
            </div>
            <div>
              <label className={fieldLabel}>Cost price</label>
              <div className="flex items-center h-12 rounded-2xl bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500"><span className="pl-4 pr-1.5 font-bold text-slate-400">₹</span><input type="number" min="0" value={quickAddBuyPrice} onChange={(e) => setQuickAddBuyPrice(e.target.value)} placeholder="250" className="flex-1 h-full bg-transparent outline-none text-[15px] tabular-nums" /></div>
            </div>
          </div>
          <button type="submit" className="hidden" />
        </form>
      </Modal>

      {/* ONLINE ORDERS DRAWER */}
      {showOnlineDrawer && (
        <div className="fixed inset-0 z-[140] bg-night-900/65 backdrop-blur-md flex justify-end no-print" onMouseDown={(e) => e.target === e.currentTarget && setShowOnlineDrawer(false)}>
          <div role="dialog" aria-modal="true" aria-label="Store orders" className="w-full max-w-lg bg-white h-full flex flex-col shadow-2xl sm:rounded-l-[28px] overflow-hidden animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <span className="h-11 w-11 shrink-0 rounded-2xl bg-brand-gradient flex items-center justify-center"><ShoppingBag className="w-5 h-5" /></span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-bold tracking-tight text-slate-900">Store orders</h3>
                  <p className="text-[13px] text-slate-500">
                    {pendingOnlineCount > 0 ? `${pendingOnlineCount} new ${pendingOnlineCount === 1 ? 'order needs' : 'orders need'} your answer` : 'Online pickup orders and today\'s counter bills'}
                  </p>
                </div>
                <button type="button" onClick={() => (activeOrderTab === 'online' ? fetchOnlineOrders() : fetchRecentOrders())} aria-label="Refresh orders" title="Refresh" className="h-10 w-10 rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors"><RefreshCw className="w-4 h-4" /></button>
                <button type="button" onClick={() => setShowOnlineDrawer(false)} aria-label="Close" className="h-10 w-10 rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer transition-colors"><X className="w-5 h-5" /></button>
              </div>

              <div role="tablist" aria-label="Order type" className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                {([
                  ['online', 'Online orders', onlineOrders.length],
                  ['recent', 'Counter bills', recentOrders.length],
                ] as const).map(([key, label, count]) => (
                  <button key={key} type="button" role="tab" aria-selected={activeOrderTab === key} onClick={() => setActiveOrderTab(key)}
                    className={`h-9 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${activeOrderTab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
                    {label}
                    <span className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${activeOrderTab === key ? 'bg-brand-100 text-brand-800' : 'bg-slate-200 text-slate-600'}`}>{count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
              {activeOrderTab === 'online' ? (
                onlineOrders.length === 0 ? (
                  <div className="flex flex-col items-center text-center px-8 py-16">
                    <span className="h-14 w-14 rounded-2xl bg-white ring-1 ring-slate-200 flex items-center justify-center mb-4"><ShoppingBag className="w-6 h-6 text-slate-400" /></span>
                    <p className="text-[15px] font-semibold text-slate-900">No online orders yet</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-slate-500">When a customer orders from your online store, it shows up here. You accept it, pack it, and hand it over.</p>
                  </div>
                ) : (
                  [...onlineOrders]
                    .sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING') || +new Date(b.createdAt) - +new Date(a.createdAt))
                    .map((o) => {
                      const meta: Record<string, { label: string; cls: string }> = {
                        PENDING: { label: 'New', cls: 'bg-amber-100 text-amber-800 ring-amber-200' },
                        APPROVED: { label: 'Packing', cls: 'bg-sky-100 text-sky-800 ring-sky-200' },
                        READY: { label: 'Ready for pickup', cls: 'bg-emerald-100 text-emerald-800 ring-emerald-200' },
                        PICKED_UP: { label: 'Completed', cls: 'bg-slate-100 text-slate-600 ring-slate-200' },
                        CANCELLED: { label: 'Cancelled', cls: 'bg-rose-50 text-rose-700 ring-rose-200' },
                      };
                      const m = meta[o.status] || meta.PENDING;
                      const busy = updatingOrderId === o.id;
                      const mins = Math.max(0, Math.round((Date.now() - +new Date(o.createdAt)) / 60000));
                      const ago = mins < 1 ? 'just now' : mins < 60 ? `${mins} min ago` : mins < 1440 ? `${Math.round(mins / 60)} hr ago` : new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                      const items = o.items || [];
                      const muted = o.status === 'PICKED_UP' || o.status === 'CANCELLED';
                      return (
                        <article key={o.id} className={`bg-white rounded-2xl ring-1 p-4 transition-shadow ${o.status === 'PENDING' ? 'ring-amber-300 shadow-[0_8px_24px_-14px_rgba(180,120,0,0.5)]' : 'ring-slate-200'} ${muted ? 'opacity-75' : ''}`}>
                          <div className="flex items-start gap-3">
                            <span className="h-10 w-10 shrink-0 rounded-full bg-slate-100 text-slate-700 font-semibold flex items-center justify-center">
                              {(o.customer?.name || 'C').trim().charAt(0).toUpperCase()}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-[15px] font-semibold text-slate-900 truncate">{o.customer?.name || 'Online customer'}</p>
                              <p className="text-[12px] text-slate-500 flex items-center gap-1.5">
                                <Clock className="w-3 h-3" /> {ago}
                                {o.customer?.mobile && (<><span aria-hidden>·</span><a href={`tel:${o.customer.mobile}`} className="hover:text-brand-700 tabular-nums">{o.customer.mobile}</a></>)}
                              </p>
                            </div>
                            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${m.cls}`}>{m.label}</span>
                          </div>

                          {items.length > 0 && (
                            <ul className="mt-3 divide-y divide-slate-100 rounded-xl bg-slate-50 px-3">
                              {items.slice(0, 4).map((it) => (
                                <li key={it.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                                  <span className="text-slate-700 truncate"><span className="font-semibold text-slate-900 tabular-nums">{Number(it.quantity)}×</span> {it.product?.name}</span>
                                  <span className="text-slate-600 tabular-nums">₹{(Number(it.price) * Number(it.quantity)).toFixed(0)}</span>
                                </li>
                              ))}
                              {items.length > 4 && <li className="py-2 text-[12px] text-slate-500">+ {items.length - 4} more items</li>}
                            </ul>
                          )}

                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-[12px] text-slate-500">{items.length} {items.length === 1 ? 'item' : 'items'} · {o.paymentMode === 'UPI' ? 'Paid by UPI' : 'Pay at shop'}</span>
                            <span className="text-lg font-bold text-slate-900 tabular-nums">₹{Number(o.totalAmount).toFixed(0)}</span>
                          </div>

                          {!muted && (
                            <div className="mt-3 flex gap-2">
                              {o.status === 'PENDING' && (
                                <>
                                  <button type="button" disabled={busy} onClick={() => handleUpdateOnlineStatus(o.id, 'APPROVED')} className="flex-1 h-10 rounded-xl bg-brand-gradient text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">
                                    <Check className="w-4 h-4" /> {busy ? 'Accepting…' : 'Accept order'}
                                  </button>
                                  <button type="button" disabled={busy} onClick={() => handleUpdateOnlineStatus(o.id, 'CANCELLED')} className="h-10 px-4 rounded-xl ring-1 ring-slate-200 text-[13px] font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:ring-rose-200 cursor-pointer transition-colors disabled:opacity-60">
                                    Decline
                                  </button>
                                </>
                              )}
                              {o.status === 'APPROVED' && (
                                <button type="button" disabled={busy} onClick={() => handleUpdateOnlineStatus(o.id, 'READY')} className="flex-1 h-10 rounded-xl bg-slate-900 text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">
                                  <PackageCheck className="w-4 h-4" /> {busy ? 'Saving…' : 'Packed, ready for pickup'}
                                </button>
                              )}
                              {o.status === 'READY' && (
                                <button type="button" disabled={busy} onClick={() => handleUpdateOnlineStatus(o.id, 'PICKED_UP')} className="flex-1 h-10 rounded-xl bg-emerald-600 text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">
                                  <CheckCircle className="w-4 h-4" /> {busy ? 'Saving…' : `Handed over, ₹${Number(o.totalAmount).toFixed(0)} received`}
                                </button>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })
                )
              ) : recentOrders.length === 0 ? (
                <div className="flex flex-col items-center text-center px-8 py-16">
                  <span className="h-14 w-14 rounded-2xl bg-white ring-1 ring-slate-200 flex items-center justify-center mb-4"><Receipt className="w-6 h-6 text-slate-400" /></span>
                  <p className="text-[15px] font-semibold text-slate-900">No bills yet</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-slate-500">Bills you make at the counter appear here, newest first.</p>
                </div>
              ) : (
                recentOrders.map((r: any) => {
                  const n = (r.items || []).length;
                  return (
                    <div key={r.id} className="bg-white px-4 py-3 rounded-2xl ring-1 ring-slate-200 flex items-center gap-3">
                      <span className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 flex items-center justify-center"><Receipt className="w-4 h-4 text-slate-500" /></span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-semibold text-slate-900 truncate">
                          Bill #{r.billNumber || r.id.slice(0, 6)}
                          {r.customer?.name && <span className="font-normal text-slate-500"> · {r.customer.name}</span>}
                        </p>
                        <p className="text-[12px] text-slate-500">
                          {new Date(r.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                          {n > 0 && ` · ${n} ${n === 1 ? 'item' : 'items'}`}
                          {r.paymentMode && ` · ${r.paymentMode}`}
                        </p>
                      </div>
                      <span className="text-[15px] font-bold text-slate-900 tabular-nums">₹{Number(r.totalAmount).toFixed(0)}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <CameraScanner
        open={showCameraScanner}
        onClose={() => setShowCameraScanner(false)}
        onCode={addByBarcode}
        billCount={cartTotals.itemCount}
        billTotal={cartTotals.finalTotal}
      />

      {/* BILL SUCCESS */}
      <BillSuccess
        open={showReceipt}
        order={lastOrder}
        onPrint={triggerPrintReceipt}
        onWhatsApp={triggerWhatsAppBill}
        onNewBill={() => {
          setShowReceipt(false);
          setShowCartDrawer(false);
          if (typeof window !== 'undefined' && window.innerWidth >= 1024) searchInputRef.current?.focus();
        }}
      />

      {/* Styled Printable Receipt */}
      {lastOrder && (
        <div className="print-only hidden p-6 text-black bg-white font-mono text-xs w-[80mm] leading-tight space-y-4">
          <div className="text-center">
            <h2 className="text-base font-extrabold">{store?.name || 'KiranaOS Store'}</h2>
            <p>{store?.address}</p>
            {store?.phone && <p>Tel: +91 {store.phone}</p>}
            {store?.gstin && <p>GSTIN: {store.gstin}</p>}
            <p className="border-t border-dashed border-black mt-2 pt-2">TAX INVOICE</p>
          </div>
          <div className="space-y-1">
            <p><b>Bill No:</b> {lastOrder.billNumber}</p>
            <p><b>Date:</b> {new Date(lastOrder.createdAt).toLocaleString()}</p>
            <p><b>Billed By:</b> {lastOrder.user?.name || user.name}</p>
            {lastOrder.customer && (
              <div className="border-t border-dashed border-black mt-1 pt-1">
                <p><b>Cust Mobile:</b> {lastOrder.customer.mobile}</p>
                <p><b>Cust Name:</b> {lastOrder.customer.name}</p>
              </div>
            )}
          </div>
          <table className="w-full border-t border-b border-dashed border-black my-2 py-2">
            <thead>
              <tr className="text-left font-bold border-b border-black">
                <th>Item</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Rate</th>
                <th className="text-right">Amt</th>
              </tr>
            </thead>
            <tbody>
              {lastOrder.items?.map((item: any) => (
                <tr key={item.id}>
                  <td>{item.product?.name}</td>
                  <td className="text-right">{Number(item.quantity)}</td>
                  <td className="text-right">₹{Number(item.price).toFixed(2)}</td>
                  <td className="text-right">₹{(Number(item.price) * Number(item.quantity)).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="space-y-1 text-right">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>₹{Number(lastOrder.subtotal).toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>GST (Incl):</span>
              <span>₹{Number(lastOrder.gstAmount).toFixed(2)}</span>
            </div>
            {Number(lastOrder.discount) > 0 && (
              <div className="flex justify-between">
                <span>Discount:</span>
                <span>-₹{Number(lastOrder.discount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm border-t border-black pt-1">
              <span>Total Paid:</span>
              <span>₹{Number(lastOrder.totalAmount).toFixed(2)}</span>
            </div>
          </div>
          <div className="text-center border-t border-dashed border-black mt-4 pt-4 space-y-1">
            <p>Payment Mode: <b>{lastOrder.paymentMode}</b></p>
            <p className="font-bold text-xs mt-2">Thank you! Visit again.</p>
            <p className="text-[9px] text-gray-600">Powered by KiranaOS</p>
          </div>
        </div>
      )}

      <style jsx global>{`
        @media print {
          .no-print { display: none !important; }
          .print-only {
            display: block !important;
            margin: 0; padding: 0;
            background: white !important; color: black !important;
            width: 80mm !important; max-width: 80mm !important;
          }
          body, html { background: white !important; color: black !important; }
        }
      `}</style>
    </div>
  );
}
