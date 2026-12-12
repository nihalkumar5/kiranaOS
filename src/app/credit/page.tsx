'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import Sidebar from '@/components/Sidebar';
import Modal, { fieldLabel, fieldInput, btnPrimary, btnSecondary } from '@/components/ui/Modal';
import { playChimeSound, playErrorSound, speakHindi } from '@/lib/sounds';
import QRCode from 'qrcode';
import {
  BookOpen,
  Plus,
  Search,
  Phone,
  MessageSquare,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Trash2,
  X,
  Share2,
  User,
  Clock,
  ExternalLink,
  ChevronRight,
  ArrowLeft,
  Printer,
  QrCode,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Copy,
  Check,
  Edit3,
  Sliders,
  DollarSign,
  Send,
  HelpCircle,
  Wallet,
  Users,
  TrendingUp,
  Loader2,
  Banknote,
  Smartphone,
  Landmark
} from 'lucide-react';

interface CustomerSummary {
  id: string;
  name: string;
  mobile: string;
  creditLimit: number;
  totalGave: number;
  totalGot: number;
  balance: number;
  hasOverdue: boolean;
  lastTransaction: {
    id: string;
    type: 'GIVE_CREDIT' | 'PAYMENT_RECEIVED';
    amount: number;
    description: string | null;
    createdAt: string;
  } | null;
  transactionCount: number;
  whatsappUrl: string | null;
  reminderMsg: string | null;
}

interface TransactionItem {
  id: string;
  type: 'GIVE_CREDIT' | 'PAYMENT_RECEIVED';
  amount: number;
  description: string | null;
  dueDate: string | null;
  createdAt: string;
  order?: {
    billNumber: string;
    totalAmount: string | number;
  } | null;
}

export default function CreditKhataPage() {
  const { user, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [summary, setSummary] = useState({
    totalMarketDue: 0,
    collectedToday: 0,
    customersWithDueCount: 0,
    totalCustomers: 0,
  });
  const [storeInfo, setStoreInfo] = useState<any>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'dues' | 'all' | 'overdue' | 'settled'>('dues');

  // Selected Customer Ledger
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerDetails, setCustomerDetails] = useState<any>(null);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [modalType, setModalType] = useState<'GIVE_CREDIT' | 'PAYMENT_RECEIVED'>('GIVE_CREDIT');
  const [targetCustomerId, setTargetCustomerId] = useState('');
  const [customerNameInput, setCustomerNameInput] = useState('');
  const [customerMobileInput, setCustomerMobileInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [dueDateInput, setDueDateInput] = useState('');
  const [paymentMethodInput, setPaymentMethodInput] = useState<'CASH' | 'UPI' | 'BANK'>('CASH');
  const [submitting, setSubmitting] = useState(false);

  // QR Modal
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);

  // Reminder Sheet Modal
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [selectedReminderTone, setSelectedReminderTone] = useState<'gentle' | 'firm' | 'detailed'>('gentle');
  const [customReminderText, setCustomReminderText] = useState('');
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [reminderLang, setReminderLang] = useState<'hi' | 'en'>('hi');
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Customer Edit Limit Modal
  const [showEditCustomerModal, setShowEditCustomerModal] = useState(false);
  const [editLimitInput, setEditLimitInput] = useState('');
  const [editNameInput, setEditNameInput] = useState('');

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Fetch summary & customers
  const fetchKhataData = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/credit?filter=${activeTab}&q=${encodeURIComponent(searchQuery)}`);
      if (res.data.success) {
        setCustomers(res.data.data.customers || []);
        setSummary(res.data.data.summary || {
          totalMarketDue: 0,
          collectedToday: 0,
          customersWithDueCount: 0,
          totalCustomers: 0,
        });
        setStoreInfo(res.data.data.store || null);

        // Auto select first customer if none selected on desktop
        if (!selectedCustomerId && res.data.data.customers?.length > 0 && typeof window !== 'undefined' && window.innerWidth >= 768) {
          setSelectedCustomerId(res.data.data.customers[0].id);
        }
      }
    } catch (err: any) {
      console.error('Fetch Khata Error:', err);
      showToast('Could not load the credit ledger', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKhataData();
  }, [activeTab]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchKhataData();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch selected customer detail
  const fetchCustomerDetails = async (id: string) => {
    try {
      setLoadingDetails(true);
      const res = await api.get(`/credit/${id}`);
      if (res.data.success) {
        setCustomerDetails(res.data.data.customer);
        setTransactions(res.data.data.transactions || []);
      }
    } catch (err: any) {
      console.error('Customer details error:', err);
      showToast('Could not load customer history', 'error');
    } finally {
      setLoadingDetails(false);
    }
  };

  useEffect(() => {
    if (selectedCustomerId) {
      fetchCustomerDetails(selectedCustomerId);
    } else {
      setCustomerDetails(null);
      setTransactions([]);
    }
  }, [selectedCustomerId]);

  // Listen for global AI updates
  useEffect(() => {
    const handleGlobalCreditUpdate = () => {
      fetchKhataData();
      if (selectedCustomerId) {
        fetchCustomerDetails(selectedCustomerId);
      }
    };

    window.addEventListener('kiranaos:credit-updated', handleGlobalCreditUpdate);
    return () => window.removeEventListener('kiranaos:credit-updated', handleGlobalCreditUpdate);
  }, [selectedCustomerId]);

  // Generate UPI QR Code
  const handleOpenQrModal = async (balance: number, name: string) => {
    if (balance <= 0) {
      showToast('This customer has no dues.', 'success');
      return;
    }

    if (!storeInfo?.upiId) {
      showToast('Add your UPI ID in Online Store to show a payment QR', 'error');
      return;
    }
    const upiId = storeInfo.upiId;
    const storeName = storeInfo?.name || 'Kirana Store';
    const cleanAmt = Math.round(balance);
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(storeName)}&am=${cleanAmt}&cu=INR&tn=${encodeURIComponent('Khata payment by ' + name)}`;

    try {
      const dataUrl = await QRCode.toDataURL(upiUri, {
        width: 320,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });
      setQrCodeDataUrl(dataUrl);
      setShowQrModal(true);
    } catch (err) {
      console.error('QR code generation error:', err);
      showToast('Could not generate the QR code', 'error');
    }
  };

  const buildReminder = (c: any, tone: 'gentle' | 'firm' | 'detailed', lang: 'hi' | 'en') => {
    const storeName = storeInfo?.name || 'our store';
    const upiText = storeInfo?.upiId ? `\n📲 UPI: ${storeInfo.upiId}` : '';
    const balance = Math.round(c.balance);
    if (lang === 'en') {
      if (tone === 'gentle') return `🙏 Hello ${c.name}!\n\nHope you're doing well. Your pending balance at ${storeName} is ₹${balance}.\nPlease pay whenever convenient.${upiText}\n\nThank you! 🙏`;
      if (tone === 'firm') return `⚠️ Hello ${c.name},\n\nYour balance of ₹${balance} at ${storeName} has been pending for a while.\nPlease clear it today by UPI or at the store.${upiText}\n\nThank you.`;
      return `🧾 Hello ${c.name}!\n\n${storeName} — account statement\n• Customer: ${c.name}\n• Balance due: ₹${balance}\n• Pay by: Cash / PhonePe / GPay${upiText}\n\nThank you for shopping with us! 🙏`;
    }
    if (tone === 'gentle') return `🙏 नमस्ते ${c.name} जी!\n\nआशा है आप सकुशल हैं। ${storeName} से आपका कुल बकाया हिसाब ₹${balance} है।\nकृपया सुविधानुसार भुगतान कर दें।${upiText}\n\nधन्यवाद! 🙏`;
    if (tone === 'firm') return `⚠️ नमस्ते ${c.name} जी!\n\nकृपया ध्यान दें: ${storeName} पर आपका ₹${balance} का उधार हिसाब काफी समय से बकाया है।\nकृपया आज ही ऑनलाइन UPI या दुकान पर आकर हिसाब चुकता करें।${upiText}\n\nधन्यवाद! 🙏`;
    return `🧾 नमस्ते ${c.name} जी!\n\n${storeName} खाता ब्योरा:\n• ग्राहक: ${c.name}\n• कुल बकाया: ₹${balance}\n• भुगतान मोड: Cash / PhonePe / GPay${upiText}\n\nकृपया समय पर भुगतान करके सेवा का लाभ लें। धन्यवाद! 🙏`;
  };

  const handleOpenReminderModal = (customer: any) => {
    setCustomReminderText(buildReminder(customer, selectedReminderTone, reminderLang));
    setShowReminderModal(true);
  };

  useEffect(() => {
    if (showReminderModal && customerDetails) setCustomReminderText(buildReminder(customerDetails, selectedReminderTone, reminderLang));
  }, [selectedReminderTone, reminderLang]);

  // Send WhatsApp
  const handleLaunchWhatsApp = () => {
    if (!customerDetails) return;
    const cleanMobile = customerDetails.mobile.replace(/\D/g, '').slice(-10);
    const url = `https://wa.me/91${cleanMobile}?text=${encodeURIComponent(customReminderText)}`;
    window.open(url, '_blank');
    setShowReminderModal(false);
    showToast('WhatsApp opened with your reminder', 'success');
  };

  // Copy reminder text
  const handleCopyReminder = () => {
    navigator.clipboard.writeText(customReminderText);
    setCopiedReminder(true);
    setTimeout(() => setCopiedReminder(false), 2000);
    showToast('Reminder copied', 'success');
  };

  // Print Statement / Passbook
  const handlePrintStatement = () => {
    window.print();
  };

  // Open Add modal with presets
  const handleOpenAddModal = (
    type: 'GIVE_CREDIT' | 'PAYMENT_RECEIVED',
    presetCustomer?: CustomerSummary | null
  ) => {
    setModalType(type);
    if (presetCustomer) {
      setTargetCustomerId(presetCustomer.id);
      setCustomerNameInput(presetCustomer.name);
      setCustomerMobileInput(presetCustomer.mobile);
    } else if (customerDetails && selectedCustomerId) {
      setTargetCustomerId(customerDetails.id);
      setCustomerNameInput(customerDetails.name);
      setCustomerMobileInput(customerDetails.mobile);
    } else {
      setTargetCustomerId('');
      setCustomerNameInput('');
      setCustomerMobileInput('');
    }
    setAmountInput('');
    setNotesInput(type === 'GIVE_CREDIT' ? 'Groceries' : 'Payment received');
    setDueDateInput('');
    setPaymentMethodInput('CASH');
    setShowAddModal(true);
  };

  // Submit transaction
  const handleSubmitTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amountInput);
    if (isNaN(amt) || amt <= 0) {
      showToast('Enter a valid amount', 'error');
      playErrorSound();
      return;
    }

    if (!targetCustomerId && (!customerMobileInput || customerMobileInput.trim().length < 10)) {
      showToast('A 10-digit mobile number is required', 'error');
      playErrorSound();
      return;
    }

    setSubmitting(true);
    try {
      const descSuffix = modalType === 'PAYMENT_RECEIVED' ? ` (${paymentMethodInput})` : '';
      const payload = {
        customerId: targetCustomerId || undefined,
        customerName: customerNameInput.trim() || undefined,
        customerMobile: customerMobileInput.trim() || undefined,
        type: modalType,
        amount: amt,
        description: (notesInput.trim() || (modalType === 'GIVE_CREDIT' ? 'Groceries on credit' : 'Payment received')) + descSuffix,
        dueDate: dueDateInput ? new Date(dueDateInput).toISOString() : undefined,
      };

      const res = await api.post('/credit', payload);
      if (res.data.success) {
        playChimeSound();
        const actionText = modalType === 'GIVE_CREDIT' ? 'उधार' : 'जमा';
        speakHindi(`${customerNameInput || 'Grahak'} ke khate me ${amt} rupaye ${actionText} darj ho gaya`);

        showToast(
          modalType === 'GIVE_CREDIT'
            ? `₹${amt} credit recorded`
            : `₹${amt} payment recorded`,
          'success'
        );
        setShowAddModal(false);
        const updatedCustId = res.data.data.customer?.id;
        if (updatedCustId) {
          setSelectedCustomerId(updatedCustId);
        }
        fetchKhataData();
        if (updatedCustId) {
          fetchCustomerDetails(updatedCustId);
        }

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('kiranaos:credit-updated'));
        }
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not save the entry', 'error');
      playErrorSound();
    } finally {
      setSubmitting(false);
    }
  };

  // Delete single transaction
  const handleDeleteTransaction = async (txId: string) => {
    if (!selectedCustomerId) return;
    if (!confirm('Delete this entry? The balance will be recalculated.')) return;

    try {
      const res = await api.delete(`/credit/${selectedCustomerId}?transactionId=${txId}`);
      if (res.data.success) {
        showToast('Entry deleted and balance updated', 'success');
        fetchCustomerDetails(selectedCustomerId);
        fetchKhataData();
      }
    } catch (err: any) {
      showToast('Could not delete the entry', 'error');
    }
  };

  // Quick preset amount buttons helper
  const addQuickAmount = (val: number) => {
    const current = parseFloat(amountInput) || 0;
    setAmountInput(String(current + val));
  };

  // Quick preset due date helper
  const setQuickDueDate = (days: number) => {
    const target = new Date();
    target.setDate(target.getDate() + days);
    setDueDateInput(target.toISOString().split('T')[0]);
  };

  // Credit limit usage percentage
  const limitPercentage = useMemo(() => {
    if (!customerDetails || !customerDetails.creditLimit || customerDetails.creditLimit <= 0) return 0;
    const pct = Math.min(100, Math.max(0, (customerDetails.balance / customerDetails.creditLimit) * 100));
    return Math.round(pct);
  }, [customerDetails]);

  const inr = (n: number) => `₹${Math.round(Math.abs(n)).toLocaleString('en-IN')}`;
  const initials = (n: string) => n.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  const ago = (iso?: string | null) => {
    if (!iso) return '';
    const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;
  };
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const tabs: { id: typeof activeTab; label: string }[] = [
    { id: 'dues', label: 'With dues' }, { id: 'overdue', label: 'Overdue' }, { id: 'settled', label: 'Settled' }, { id: 'all', label: 'All' },
  ];
  const isGive = modalType === 'GIVE_CREDIT';
  // Running balance, oldest → newest, then shown newest first
  const withRunning = (() => {
    const asc = [...transactions].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
    let bal = 0;
    const rows = asc.map((t) => { bal += t.type === 'GIVE_CREDIT' ? Number(t.amount) : -Number(t.amount); return { ...t, running: bal }; });
    return rows.reverse();
  })();

  const saveCustomer = async () => {
    if (!customerDetails) return;
    if (editNameInput.trim().length < 2) { showToast('Name must be at least 2 characters', 'error'); return; }
    const lim = Number(editLimitInput);
    if (editLimitInput !== '' && (isNaN(lim) || lim < 0)) { showToast('Enter a valid credit limit', 'error'); return; }
    setSavingCustomer(true);
    try {
      await api.post('/customers', { mobile: customerDetails.mobile, name: editNameInput.trim(), ...(editLimitInput !== '' && { creditLimit: lim }) });
      showToast('Customer updated', 'success');
      setShowEditCustomerModal(false);
      fetchCustomerDetails(customerDetails.id);
      fetchKhataData();
    } catch {
      showToast('Could not update the customer', 'error');
    } finally {
      setSavingCustomer(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#f7f6f2] font-sans antialiased text-slate-900">
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[170] px-4 py-3 rounded-2xl text-sm font-bold shadow-2xl flex items-center gap-2.5 no-print ${toast.type === 'success' ? 'bg-night-900 text-white' : 'bg-rose-600 text-white'}`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <AlertCircle className="w-4 h-4" />} {toast.message}
        </div>
      )}

      <Sidebar />

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="shrink-0 bg-[#f7f6f2]/90 backdrop-blur-md border-b border-slate-200/70 px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4 no-print">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Credit ledger</h1>
            <p className="text-sm text-slate-500 mt-0.5">Track who owes you, record payments and send reminders.</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => handleOpenAddModal('PAYMENT_RECEIVED', null)} className="h-11 px-4 rounded-xl bg-white ring-1 ring-slate-200 hover:ring-green-300 text-sm font-bold text-green-700 flex items-center gap-2 cursor-pointer transition">
              <ArrowDownLeft className="w-4 h-4" /> Payment received
            </button>
            <button onClick={() => handleOpenAddModal('GIVE_CREDIT', null)} className="h-11 px-5 rounded-xl bg-brand-gradient text-white text-sm font-extrabold shadow-[0_12px_28px_-12px_rgba(184,120,6,0.95)] hover:brightness-110 flex items-center gap-2 cursor-pointer transition">
              <Plus className="w-4 h-4" /> Give credit
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-hidden flex flex-col px-6 lg:px-8 py-6 gap-6">
          {/* KPIs */}
          <div className="shrink-0 grid grid-cols-1 md:grid-cols-4 gap-5 no-print">
            <div className="md:col-span-2 rounded-3xl bg-aurora text-white p-6 shadow-[0_24px_50px_-24px_rgba(13,11,8,0.8)] flex items-center justify-between gap-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-200/80">Total outstanding</p>
                <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight">{inr(summary.totalMarketDue)}</p>
                <p className="mt-2 text-sm text-brand-100/75">{summary.customersWithDueCount} customers owe you money</p>
              </div>
              <span className="hidden sm:flex h-16 w-16 rounded-3xl bg-white/[0.08] ring-1 ring-white/15 items-center justify-center"><Wallet className="w-8 h-8 text-brand-300" /></span>
            </div>
            <div className="rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card p-6">
              <span className="h-11 w-11 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center"><TrendingUp className="w-5 h-5" /></span>
              <p className="mt-4 text-sm font-semibold text-slate-500">Collected today</p>
              <p className="text-3xl font-extrabold tabular-nums text-green-700">{inr(summary.collectedToday)}</p>
            </div>
            <div className="rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card p-6">
              <span className="h-11 w-11 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center"><Users className="w-5 h-5" /></span>
              <p className="mt-4 text-sm font-semibold text-slate-500">Customers</p>
              <p className="text-3xl font-extrabold tabular-nums">{summary.totalCustomers}</p>
            </div>
          </div>

          {/* Workspace */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)] gap-6">
            {/* Customer list */}
            <section className={`min-h-0 flex-col rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card overflow-hidden no-print ${selectedCustomerId ? 'hidden lg:flex' : 'flex'}`}>
              <div className="p-4 space-y-3 border-b border-slate-100">
                <label className="relative flex items-center">
                  <Search className="absolute left-4 w-5 h-5 text-slate-400" />
                  <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search name or mobile"
                    className="w-full h-12 pl-12 pr-10 rounded-2xl bg-slate-50 ring-1 ring-slate-200 focus:bg-white focus:ring-2 focus:ring-brand-500 outline-none text-[15px] placeholder:text-slate-400 transition" />
                  {searchQuery && <button onClick={() => setSearchQuery('')} aria-label="Clear search" className="absolute right-3 h-7 w-7 rounded-lg text-slate-400 hover:bg-slate-200 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>}
                </label>
                <div className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1">
                  {tabs.map((t) => (
                    <button key={t.id} onClick={() => setActiveTab(t.id)} className={`h-9 rounded-xl text-xs font-bold cursor-pointer transition-colors ${activeTab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{t.label}</button>
                  ))}
                </div>
              </div>
              <ul className="flex-1 overflow-y-auto p-2">
                {loading && customers.length === 0 && [0, 1, 2, 3].map((i) => <li key={i} className="m-1 h-16 rounded-2xl bg-slate-100 animate-pulse" />)}
                {!loading && customers.length === 0 && (
                  <li className="py-14 px-6 text-center">
                    <p className="font-bold text-slate-900">No customers here</p>
                    <p className="text-sm text-slate-500 mt-1">{searchQuery ? 'Try another name or number.' : 'Give credit to a customer to see them here.'}</p>
                  </li>
                )}
                {customers.map((c) => {
                  const active = c.id === selectedCustomerId;
                  return (
                    <li key={c.id}>
                      <button onClick={() => setSelectedCustomerId(c.id)} className={`w-full flex items-center gap-3 rounded-2xl px-3 py-3 text-left cursor-pointer transition-colors ring-1 ${active ? 'bg-brand-50 ring-brand-200' : 'ring-transparent hover:bg-slate-50'}`}>
                        <span className={`h-12 w-12 shrink-0 rounded-2xl flex items-center justify-center text-base font-extrabold ${c.balance > 0 ? 'bg-rose-50 text-rose-700' : 'bg-green-50 text-green-700'}`}>{initials(c.name)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-[15px] font-bold text-slate-900 truncate">{c.name}{c.hasOverdue && <span className="rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Overdue</span>}</span>
                          <span className="block text-xs text-slate-500 truncate">{c.lastTransaction ? `${c.lastTransaction.type === 'GIVE_CREDIT' ? 'Credit' : 'Paid'} ${inr(c.lastTransaction.amount)} · ${ago(c.lastTransaction.createdAt)}` : `+91 ${c.mobile}`}</span>
                        </span>
                        <span className="text-right shrink-0">
                          <span className={`block text-base font-extrabold tabular-nums ${c.balance > 0 ? 'text-rose-600' : 'text-green-600'}`}>{c.balance > 0 ? inr(c.balance) : 'Settled'}</span>
                          {c.balance > 0 && <span className="block text-[11px] font-semibold text-rose-500">due</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Passbook */}
            <section className={`min-h-0 flex-col rounded-3xl bg-white ring-1 ring-slate-200/70 shadow-card overflow-hidden print-statement ${selectedCustomerId ? 'flex' : 'hidden lg:flex'}`}>
              {!selectedCustomerId || !customerDetails ? (
                <div className="m-auto text-center px-6 py-16">
                  {loadingDetails ? <Loader2 className="w-8 h-8 text-brand-600 animate-spin mx-auto" /> : (
                    <>
                      <span className="mx-auto h-16 w-16 rounded-3xl bg-brand-50 ring-1 ring-brand-100 flex items-center justify-center"><BookOpen className="w-7 h-7 text-brand-700" /></span>
                      <p className="mt-4 text-lg font-extrabold">Select a customer</p>
                      <p className="text-sm text-slate-500 mt-1">Their full passbook will appear here.</p>
                    </>
                  )}
                </div>
              ) : (
                <>
                  {/* Profile */}
                  <div className="shrink-0 p-6 border-b border-slate-100">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <button onClick={() => setSelectedCustomerId(null)} aria-label="Back to list" className="lg:hidden h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center cursor-pointer no-print"><ArrowLeft className="w-5 h-5" /></button>
                        <span className="h-16 w-16 shrink-0 rounded-3xl bg-brand-gradient text-white flex items-center justify-center text-xl font-extrabold">{initials(customerDetails.name)}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="text-2xl font-extrabold tracking-tight truncate">{customerDetails.name}</h2>
                            <button onClick={() => { setEditNameInput(customerDetails.name); setEditLimitInput(String(customerDetails.creditLimit || '')); setShowEditCustomerModal(true); }} aria-label="Edit customer" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center cursor-pointer no-print"><Edit3 className="w-4 h-4" /></button>
                          </div>
                          <div className="flex items-center gap-3 text-sm text-slate-500">
                            <a href={`tel:${customerDetails.mobile}`} className="flex items-center gap-1 hover:text-brand-700"><Phone className="w-3.5 h-3.5" /> +91 {customerDetails.mobile}</a>
                            <span>· {transactions.length} entries</span>
                          </div>
                        </div>
                      </div>
                      <div className={`rounded-2xl px-5 py-3 text-right ring-1 ${customerDetails.balance > 0 ? 'bg-rose-50 ring-rose-100' : 'bg-green-50 ring-green-100'}`}>
                        <p className={`text-xs font-bold uppercase tracking-wider ${customerDetails.balance > 0 ? 'text-rose-600' : 'text-green-700'}`}>{customerDetails.balance > 0 ? 'Balance due' : customerDetails.balance < 0 ? 'Advance paid' : 'All settled'}</p>
                        <p className={`text-3xl font-extrabold tabular-nums ${customerDetails.balance > 0 ? 'text-rose-600' : 'text-green-700'}`}>{inr(customerDetails.balance)}</p>
                      </div>
                    </div>

                    {customerDetails.creditLimit > 0 && (
                      <div className="mt-5">
                        <div className="flex justify-between text-xs font-semibold text-slate-500 mb-1.5">
                          <span>Credit limit used · {inr(customerDetails.balance > 0 ? customerDetails.balance : 0)} of {inr(customerDetails.creditLimit)}</span>
                          <span className="tabular-nums">{limitPercentage}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className={`h-full rounded-full ${limitPercentage >= 80 ? 'bg-rose-500' : limitPercentage >= 50 ? 'bg-amber-500' : 'bg-brand-gradient'}`} style={{ width: `${limitPercentage}%` }} />
                        </div>
                      </div>
                    )}

                    <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2.5 no-print">
                      <button onClick={() => handleOpenAddModal('GIVE_CREDIT')} className="col-span-1 sm:col-span-1 h-12 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"><ArrowUpRight className="w-4 h-4" /> Give credit</button>
                      <button onClick={() => handleOpenAddModal('PAYMENT_RECEIVED')} className="col-span-1 h-12 rounded-2xl bg-green-600 hover:bg-green-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"><ArrowDownLeft className="w-4 h-4" /> Got payment</button>
                      <button onClick={() => handleOpenReminderModal(customerDetails)} disabled={customerDetails.balance <= 0} className="h-12 rounded-2xl bg-[#25D366] hover:bg-[#1fbd5a] disabled:opacity-40 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"><MessageSquare className="w-4 h-4" /> Remind</button>
                      <button onClick={() => handleOpenQrModal(customerDetails.balance, customerDetails.name)} disabled={customerDetails.balance <= 0} className="h-12 rounded-2xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 disabled:opacity-40 text-slate-800 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"><QrCode className="w-4 h-4 text-brand-700" /> UPI QR</button>
                      <button onClick={handlePrintStatement} className="h-12 rounded-2xl bg-white ring-1 ring-slate-200 hover:ring-slate-300 text-slate-800 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"><Printer className="w-4 h-4 text-brand-700" /> Print</button>
                    </div>
                  </div>

                  {/* Entries */}
                  <div className="flex-1 overflow-y-auto">
                    <div className="sticky top-0 z-10 grid grid-cols-[minmax(0,1fr)_110px_110px_110px_44px] gap-2 px-6 py-3 bg-slate-50 border-b border-slate-100 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                      <span>Entry</span><span className="text-right text-rose-600">Credit</span><span className="text-right text-green-700">Paid</span><span className="text-right">Balance</span><span />
                    </div>
                    {loadingDetails && transactions.length === 0 && <div className="py-14 text-center"><Loader2 className="w-6 h-6 text-brand-600 animate-spin mx-auto" /></div>}
                    {!loadingDetails && transactions.length === 0 && <p className="py-14 text-center text-sm text-slate-500">No entries yet.</p>}
                    {withRunning.map((tx) => {
                      const give = tx.type === 'GIVE_CREDIT';
                      const overdue = give && tx.dueDate && new Date(tx.dueDate) < new Date() && customerDetails.balance > 0;
                      return (
                        <div key={tx.id} className="group grid grid-cols-[minmax(0,1fr)_110px_110px_110px_44px] gap-2 items-center px-6 py-3.5 border-b border-slate-100 hover:bg-[#fffbf0]">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${give ? 'bg-rose-50 text-rose-600' : 'bg-green-50 text-green-600'}`}>{give ? <ArrowUpRight className="w-[18px] h-[18px]" /> : <ArrowDownLeft className="w-[18px] h-[18px]" />}</span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">{tx.description || (give ? 'Credit given' : 'Payment received')}</p>
                              <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                                {fmtDate(tx.createdAt)} · {fmtTime(tx.createdAt)}
                                {tx.order?.billNumber && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">#{tx.order.billNumber}</span>}
                                {tx.dueDate && give && <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${overdue ? 'bg-rose-600 text-white' : 'bg-amber-50 text-amber-800'}`}>Due {fmtDate(tx.dueDate)}</span>}
                              </p>
                            </div>
                          </div>
                          <span className="text-right text-[15px] font-extrabold tabular-nums text-rose-600">{give ? inr(tx.amount) : ''}</span>
                          <span className="text-right text-[15px] font-extrabold tabular-nums text-green-700">{!give ? inr(tx.amount) : ''}</span>
                          <span className={`text-right text-sm font-bold tabular-nums ${tx.running > 0 ? 'text-slate-900' : 'text-green-700'}`}>{inr(tx.running)}{tx.running < 0 ? ' adv' : ''}</span>
                          <button onClick={() => handleDeleteTransaction(tx.id)} aria-label="Delete entry" className="h-9 w-9 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 focus:opacity-100 flex items-center justify-center cursor-pointer transition no-print"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="shrink-0 grid grid-cols-3 border-t border-slate-100 bg-slate-50/70 text-center">
                    <div className="py-3.5"><p className="text-xs text-slate-500">Total credit</p><p className="text-base font-extrabold text-rose-600 tabular-nums">{inr(customerDetails.totalGave)}</p></div>
                    <div className="py-3.5 border-x border-slate-100"><p className="text-xs text-slate-500">Total paid</p><p className="text-base font-extrabold text-green-700 tabular-nums">{inr(customerDetails.totalGot)}</p></div>
                    <div className="py-3.5"><p className="text-xs text-slate-500">Balance</p><p className="text-base font-extrabold tabular-nums">{inr(customerDetails.balance)}</p></div>
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Give credit / Payment received */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={isGive ? 'Give credit' : 'Record payment'}
        subtitle={targetCustomerId ? customerNameInput : isGive ? 'Add an amount to a customer’s ledger' : 'Reduce a customer’s balance'}
        icon={isGive ? ArrowUpRight : ArrowDownLeft}
        accent={isGive ? 'rose' : 'green'}
        footer={
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setShowAddModal(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" form="credit-form" disabled={submitting} className={`h-12 rounded-2xl text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors ${isGive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-green-600 hover:bg-green-700'}`}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} {isGive ? 'Save credit' : 'Save payment'}
            </button>
          </div>
        }
      >
        <form id="credit-form" onSubmit={handleSubmitTransaction} className="space-y-5">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
            <button type="button" onClick={() => { setModalType('GIVE_CREDIT'); setNotesInput('Groceries'); }} className={`h-11 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${isGive ? 'bg-rose-600 text-white shadow' : 'text-slate-600'}`}><ArrowUpRight className="w-4 h-4" /> Credit given</button>
            <button type="button" onClick={() => { setModalType('PAYMENT_RECEIVED'); setNotesInput('Payment received'); }} className={`h-11 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${!isGive ? 'bg-green-600 text-white shadow' : 'text-slate-600'}`}><ArrowDownLeft className="w-4 h-4" /> Payment received</button>
          </div>

          {targetCustomerId ? (
            <div className="flex items-center gap-3 rounded-2xl bg-slate-50 ring-1 ring-slate-100 p-3.5">
              <span className="h-11 w-11 rounded-xl bg-brand-gradient text-white flex items-center justify-center font-extrabold">{initials(customerNameInput)}</span>
              <div className="min-w-0 flex-1"><p className="font-bold truncate">{customerNameInput}</p><p className="text-sm text-slate-500">+91 {customerMobileInput}</p></div>
              <button type="button" onClick={() => { setTargetCustomerId(''); setCustomerNameInput(''); setCustomerMobileInput(''); }} className="text-sm font-bold text-brand-700 cursor-pointer">Change</button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={fieldLabel}>Mobile number</label>
                <div className="flex items-center h-12 rounded-2xl bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500">
                  <span className="pl-4 pr-2 text-sm font-semibold text-slate-400">+91</span>
                  <input value={customerMobileInput} onChange={(e) => setCustomerMobileInput(e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" placeholder="98765 43210" className="flex-1 h-full bg-transparent outline-none text-[15px] tabular-nums" />
                </div>
              </div>
              <div>
                <label className={fieldLabel}>Customer name</label>
                <input value={customerNameInput} onChange={(e) => setCustomerNameInput(e.target.value)} placeholder="e.g. Ramesh Kumar" className={fieldInput} />
              </div>
              <p className="sm:col-span-2 -mt-2 text-xs text-slate-500">New numbers are saved as new customers automatically.</p>
            </div>
          )}

          <div>
            <label className={fieldLabel}>Amount</label>
            <div className={`flex items-center h-16 rounded-2xl ring-2 ${isGive ? 'ring-rose-200 focus-within:ring-rose-500' : 'ring-green-200 focus-within:ring-green-500'} bg-white`}>
              <span className="pl-5 pr-2 text-2xl font-extrabold text-slate-400">₹</span>
              <input autoFocus value={amountInput} onChange={(e) => setAmountInput(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="0" className="flex-1 h-full bg-transparent outline-none text-3xl font-extrabold tabular-nums" />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {[50, 100, 200, 500, 1000].map((v) => (
                <button key={v} type="button" onClick={() => addQuickAmount(v)} className="h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-bold tabular-nums cursor-pointer">+₹{v}</button>
              ))}
              {!isGive && customerDetails && targetCustomerId === customerDetails.id && customerDetails.balance > 0 && (
                <button type="button" onClick={() => setAmountInput(String(customerDetails.balance))} className="h-9 px-3.5 rounded-xl bg-green-50 text-green-700 ring-1 ring-green-200 text-sm font-bold cursor-pointer">Full {inr(customerDetails.balance)}</button>
              )}
            </div>
          </div>

          {!isGive && (
            <div>
              <label className={fieldLabel}>Paid by</label>
              <div className="grid grid-cols-3 gap-2">
                {([['CASH', 'Cash', Banknote], ['UPI', 'UPI', Smartphone], ['BANK', 'Bank', Landmark]] as const).map(([k, l, Ic]) => (
                  <button key={k} type="button" onClick={() => setPaymentMethodInput(k)} className={`h-12 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ring-1 transition ${paymentMethodInput === k ? 'bg-night-900 text-white ring-night-900' : 'bg-white ring-slate-200 text-slate-700 hover:ring-slate-300'}`}><Ic className="w-4 h-4" /> {l}</button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className={fieldLabel}>Note</label>
            <input value={notesInput} onChange={(e) => setNotesInput(e.target.value)} placeholder={isGive ? 'What was bought?' : 'Optional note'} className={fieldInput} />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(isGive ? ['Groceries', 'Milk & dairy', 'Monthly ration', 'Cash loan'] : ['Payment received', 'Part payment', 'Full settlement']).map((n) => (
                <button key={n} type="button" onClick={() => setNotesInput(n)} className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${notesInput === n ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{n}</button>
              ))}
            </div>
          </div>

          {isGive && (
            <div>
              <label className={fieldLabel}>Due date <span className="font-normal text-slate-400">(optional)</span></label>
              <div className="flex flex-wrap items-center gap-2">
                <input type="date" value={dueDateInput} onChange={(e) => setDueDateInput(e.target.value)} className={`${fieldInput} max-w-[200px]`} />
                {[[7, '1 week'], [15, '15 days'], [30, '1 month']].map(([d, l]) => (
                  <button key={d} type="button" onClick={() => setQuickDueDate(d as number)} className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">{l}</button>
                ))}
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* UPI QR */}
      <Modal open={showQrModal && !!qrCodeDataUrl && !!customerDetails} onClose={() => setShowQrModal(false)} title="Collect by UPI" subtitle={customerDetails ? `${customerDetails.name} · ${inr(customerDetails.balance)} due` : ''} icon={QrCode} size="sm"
        footer={<div className="grid grid-cols-2 gap-3">
          <button onClick={() => setShowQrModal(false)} className={btnSecondary}>Close</button>
          <button onClick={() => { setShowQrModal(false); handleOpenAddModal('PAYMENT_RECEIVED'); setPaymentMethodInput('UPI'); if (customerDetails) setAmountInput(String(customerDetails.balance)); }} className={btnPrimary}><Check className="w-4 h-4" /> Mark as paid</button>
        </div>}>
        <div className="text-center">
          {qrCodeDataUrl && <img src={qrCodeDataUrl} alt="UPI payment QR code" className="mx-auto w-60 h-60 rounded-3xl ring-1 ring-slate-200 p-2" />}
          <p className="mt-4 text-4xl font-extrabold tabular-nums">{customerDetails ? inr(customerDetails.balance) : ''}</p>
          <p className="mt-1 text-sm text-slate-500">Ask the customer to scan with any UPI app</p>
          <p className="mt-3 inline-flex rounded-full bg-slate-100 px-3 py-1 font-mono text-xs text-slate-600">{storeInfo?.upiId}</p>
        </div>
      </Modal>

      {/* WhatsApp reminder */}
      <Modal open={showReminderModal && !!customerDetails} onClose={() => setShowReminderModal(false)} title="Send reminder" subtitle={customerDetails ? `${customerDetails.name} · +91 ${customerDetails.mobile}` : ''} icon={MessageSquare} accent="green" size="md"
        footer={<div className="grid grid-cols-2 gap-3">
          <button onClick={handleCopyReminder} className={btnSecondary}>{copiedReminder ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />} {copiedReminder ? 'Copied' : 'Copy text'}</button>
          <button onClick={handleLaunchWhatsApp} className="h-12 rounded-2xl bg-[#25D366] hover:bg-[#1fbd5a] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors"><Send className="w-4 h-4" /> Open WhatsApp</button>
        </div>}>
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 flex-1 min-w-[260px]">
              {([['gentle', 'Gentle'], ['firm', 'Firm'], ['detailed', 'Statement']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setSelectedReminderTone(k)} className={`h-10 rounded-xl text-sm font-bold cursor-pointer transition-colors ${selectedReminderTone === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>{l}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
              {([['hi', 'हिन्दी'], ['en', 'English']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setReminderLang(k)} className={`h-10 px-3 rounded-xl text-sm font-bold cursor-pointer transition-colors ${reminderLang === k ? 'bg-night-900 text-white' : 'text-slate-500'}`}>{l}</button>
              ))}
            </div>
          </div>
          <div className="rounded-3xl bg-[#e7ddd3] p-4">
            <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] p-3 shadow-sm">
              <textarea value={customReminderText} onChange={(e) => setCustomReminderText(e.target.value)} rows={8} className="w-full bg-transparent outline-none resize-none text-sm leading-relaxed text-slate-900" aria-label="Reminder message" />
            </div>
          </div>
          <p className="text-xs text-slate-500">You can edit the message before sending.</p>
        </div>
      </Modal>

      {/* Edit customer */}
      <Modal open={showEditCustomerModal && !!customerDetails} onClose={() => setShowEditCustomerModal(false)} title="Edit customer" subtitle={customerDetails ? `+91 ${customerDetails.mobile}` : ''} icon={Edit3} size="sm"
        footer={<div className="grid grid-cols-2 gap-3">
          <button onClick={() => setShowEditCustomerModal(false)} className={btnSecondary}>Cancel</button>
          <button onClick={saveCustomer} disabled={savingCustomer} className={btnPrimary}>{savingCustomer ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save</button>
        </div>}>
        <div className="space-y-5">
          <div>
            <label className={fieldLabel}>Name</label>
            <input value={editNameInput} onChange={(e) => setEditNameInput(e.target.value)} className={fieldInput} />
          </div>
          <div>
            <label className={fieldLabel}>Credit limit</label>
            <div className="flex items-center h-12 rounded-2xl bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500">
              <span className="pl-4 pr-2 font-bold text-slate-400">₹</span>
              <input value={editLimitInput} onChange={(e) => setEditLimitInput(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="5000" className="flex-1 h-full bg-transparent outline-none text-[15px] tabular-nums" />
            </div>
            <div className="mt-2.5 flex gap-2">
              {[1000, 2000, 5000, 10000].map((v) => <button key={v} type="button" onClick={() => setEditLimitInput(String(v))} className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer tabular-nums">{inr(v)}</button>)}
            </div>
            <p className="mt-2 text-xs text-slate-500">You'll be warned at the counter when this customer gets close to the limit.</p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
