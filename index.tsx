import React, { useState, useEffect, useMemo, createContext, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  LayoutDashboard, 
  FileText, 
  CreditCard, 
  PieChart, 
  Users, 
  Settings, 
  Plus, 
  Download, 
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Banknote, 
  Briefcase,
  Menu,
  X,
  Save,
  Building,
  Mail,
  Phone,
  MapPin,
  CheckCircle,
  Trash2,
  Calculator,
  Eye,
  Printer,
  Calendar,
  Database
} from 'lucide-react';

// --- Constants ---
const CURRENCY = 'Rs ';
const CURRENCY_CODE = 'PKR';

// --- Types & Interfaces ---

type AccountType = 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';

interface Account {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  balance: number; 
}

interface JournalEntryLine {
  accountId: string;
  debit: number;
  credit: number;
}

interface JournalEntry {
  id: string;
  date: string;
  description: string;
  referenceId?: string; 
  referenceType?: 'Invoice' | 'Expense' | 'Payment';
  lines: JournalEntryLine[];
}

interface InvoiceItem {
  id: string; 
  description: string; 
  quantity: number;
  rate: number;
  amount: number; // Qty * Rate (Base Amount)
  gst: number;    // 18% of Amount
  netAmount: number; // Amount + GST
}

interface Invoice {
  id: string; 
  invoiceNumber: string; 
  customerId: string;
  customerName: string; 
  companyName: string; 
  date: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number; 
  taxTotal: number; 
  total: number; 
  status: 'Draft' | 'Sent' | 'Paid';
}

interface Expense {
  id: string;
  vendorId: string;
  vendorName: string;
  accountId: string; 
  date: string;
  amount: number;
  description: string;
}

interface BusinessProfile {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  taxId: string;
  currency: string;
}

// --- Global Types ---
declare global {
  interface Window {
    html2pdf: any;
  }
}

// --- Mock Data & Initialization ---

const INITIAL_CHART_OF_ACCOUNTS: Account[] = [
  { id: '1000', code: '1000', name: 'Cash on Hand', type: 'Asset', balance: 0 },
  { id: '1200', code: '1200', name: 'Accounts Receivable', type: 'Asset', balance: 0 },
  { id: '2000', code: '2000', name: 'Accounts Payable', type: 'Liability', balance: 0 },
  { id: '2100', code: '2100', name: 'GST Payable', type: 'Liability', balance: 0 },
  { id: '3000', code: '3000', name: 'Owner Equity', type: 'Equity', balance: 0 },
  { id: '4000', code: '4000', name: 'Sales Revenue', type: 'Revenue', balance: 0 },
  { id: '4100', code: '4100', name: 'Service Income', type: 'Revenue', balance: 0 },
  { id: '5000', code: '5000', name: 'Office Expenses', type: 'Expense', balance: 0 },
  { id: '5100', code: '5100', name: 'Rent Expense', type: 'Expense', balance: 0 },
  { id: '5200', code: '5200', name: 'Software Subscriptions', type: 'Expense', balance: 0 },
];

const INITIAL_BUSINESS_PROFILE: BusinessProfile = {
  name: "My Business Inc.",
  email: "admin@company.com",
  phone: "+92 300 1234567",
  address: "123 Business Park, Gulberg",
  city: "Lahore",
  state: "Punjab",
  zip: "54000",
  taxId: "GST-123456789",
  currency: "PKR"
};

// --- Service Layer (Simulating Backend/DB Logic) ---

class AccountingService {
  private get<T>(key: string, defaultVal: T): T {
    try {
      const stored = localStorage.getItem(`qb_clone_${key}`);
      return stored ? JSON.parse(stored) : defaultVal;
    } catch (e) {
      return defaultVal;
    }
  }

  private set(key: string, value: any) {
    try {
      localStorage.setItem(`qb_clone_${key}`, JSON.stringify(value));
    } catch (e) {
      console.error("Storage failed", e);
    }
  }

  getAccounts(): Account[] {
    return this.get<Account[]>('accounts', INITIAL_CHART_OF_ACCOUNTS);
  }

  getJournal(): JournalEntry[] {
    return this.get<JournalEntry[]>('journal', []);
  }

  getBusinessProfile(): BusinessProfile {
    return this.get<BusinessProfile>('businessProfile', INITIAL_BUSINESS_PROFILE);
  }

  updateBusinessProfile(profile: BusinessProfile) {
    this.set('businessProfile', profile);
  }

  postJournalEntry(entry: JournalEntry) {
    const journal = this.getJournal();
    const accounts = this.getAccounts();

    const totalDebit = entry.lines.reduce((sum, line) => sum + line.debit, 0);
    const totalCredit = entry.lines.reduce((sum, line) => sum + line.credit, 0);

    if (Math.abs(totalDebit - totalCredit) > 0.05) {
      console.error("Transaction not balanced!", totalDebit, totalCredit);
      throw new Error(`Transaction is not balanced. Debits (${totalDebit.toFixed(2)}) must equal Credits (${totalCredit.toFixed(2)}).`);
    }

    const newAccounts = accounts.map(acc => {
      let balanceChange = 0;
      entry.lines.forEach(line => {
        if (line.accountId === acc.id) {
          if (['Asset', 'Expense'].includes(acc.type)) {
            balanceChange += (line.debit - line.credit);
          } else {
            balanceChange += (line.credit - line.debit);
          }
        }
      });
      return { ...acc, balance: acc.balance + balanceChange };
    });

    this.set('journal', [...journal, entry]);
    this.set('accounts', newAccounts);
  }

  createInvoice(invoice: Invoice) {
    const invoices = this.get<Invoice[]>('invoices', []);
    this.set('invoices', [...invoices, invoice]);

    // Debit AR, Credit Revenue, Credit GST
    const lines: JournalEntryLine[] = [
      { accountId: '1200', debit: invoice.total, credit: 0 }, 
      { accountId: '4000', debit: 0, credit: invoice.subtotal } 
    ];

    if (invoice.taxTotal > 0) {
      lines.push({ accountId: '2100', debit: 0, credit: invoice.taxTotal });
    }

    const entry: JournalEntry = {
      id: Math.random().toString(36).substr(2, 9),
      date: invoice.date,
      description: `Invoice #${invoice.invoiceNumber} - ${invoice.customerName}`,
      referenceId: invoice.id,
      referenceType: 'Invoice',
      lines: lines
    };
    this.postJournalEntry(entry);
  }

  createExpense(expense: Expense) {
    const expenses = this.get<Expense[]>('expenses', []);
    this.set('expenses', [...expenses, expense]);

    const entry: JournalEntry = {
      id: Math.random().toString(36).substr(2, 9),
      date: expense.date,
      description: `Expense: ${expense.description} - ${expense.vendorName}`,
      referenceId: expense.id,
      referenceType: 'Expense',
      lines: [
        { accountId: expense.accountId, debit: expense.amount, credit: 0 },
        { accountId: '1000', debit: 0, credit: expense.amount },
      ]
    };
    this.postJournalEntry(entry);
  }

  getInvoices() { return this.get<Invoice[]>('invoices', []); }
  getExpenses() { return this.get<Expense[]>('expenses', []); }
  
  exportData() {
    const data = {
      accounts: this.getAccounts(),
      journal: this.getJournal(),
      invoices: this.getInvoices(),
      expenses: this.getExpenses(),
      businessProfile: this.getBusinessProfile()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quickbooks_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

const api = new AccountingService();

// --- Context ---

interface AppState {
  accounts: Account[];
  invoices: Invoice[];
  expenses: Expense[];
  journal: JournalEntry[];
  businessProfile: BusinessProfile;
  refreshData: () => void;
  updateProfile: (profile: BusinessProfile) => void;
  exportData: () => void;
}

const AppContext = createContext<AppState>({} as AppState);

// --- Helper Components ---

const FormatMoney = ({ amount }: { amount: number }) => (
  <span className="font-mono tracking-tight whitespace-nowrap">
    {CURRENCY}{amount.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
  </span>
);

const MobileHeader = ({ onMenuClick }: { onMenuClick: () => void }) => (
  <div className="md:hidden bg-slate-900 text-white p-4 flex items-center justify-between sticky top-0 z-40 shadow-md print:hidden">
    <div className="flex items-center gap-2">
       <div className="w-8 h-8 bg-emerald-500 rounded flex items-center justify-center font-bold text-white shadow-lg shadow-emerald-500/20">Q</div>
       <span className="font-bold text-lg tracking-wide">QuickBooks</span>
    </div>
    <button onClick={onMenuClick} className="p-2 active:bg-slate-800 rounded-lg"><Menu size={24} /></button>
  </div>
);

const Sidebar = ({ activePage, setPage, isOpen, onClose }: { activePage: string, setPage: (p: string) => void, isOpen: boolean, onClose: () => void }) => {
  const menuItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'invoices', icon: FileText, label: 'Invoices' },
    { id: 'expenses', icon: CreditCard, label: 'Expenses' },
    { id: 'reports', icon: PieChart, label: 'Reports' },
    { id: 'accounting', icon: Briefcase, label: 'Accounting' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  const handleNav = (id: string) => {
    setPage(id);
    onClose();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm print:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <div className={`
        fixed left-0 top-0 h-screen w-72 bg-slate-900 text-white flex flex-col z-50 shadow-2xl transition-transform duration-300 ease-in-out print:hidden
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        md:translate-x-0
      `}>
        <div className="p-8 pb-4 flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-3 text-emerald-400">
              <div className="w-10 h-10 bg-emerald-500 rounded-lg flex items-center justify-center text-white text-xl font-bold shadow-lg shadow-emerald-500/20">
                Q
              </div>
              <span>QuickBooks</span>
            </h1>
            <div className="text-xs text-slate-500 mt-2 uppercase tracking-widest font-semibold ml-1">Enterprise Edition</div>
          </div>
          <button onClick={onClose} className="md:hidden text-slate-400 hover:text-white p-1"><X size={24} /></button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto custom-scrollbar">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all duration-200 group ${
                activePage === item.id 
                  ? 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shadow-lg shadow-emerald-900/50 translate-x-1' 
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white hover:translate-x-1'
              }`}
            >
              <item.icon size={22} className={`${activePage === item.id ? 'text-white' : 'text-slate-500 group-hover:text-emerald-400'}`} />
              <span className="font-medium tracking-wide">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-6 border-t border-slate-800 bg-slate-900/50">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-slate-700 to-slate-600 flex items-center justify-center shadow-inner border border-slate-600">
              <Users size={20} className="text-slate-300" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">Admin User</div>
              <div className="text-xs text-slate-500">admin@company.com</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

// --- Pages ---

const Dashboard = () => {
  const { invoices, expenses, accounts } = useContext(AppContext);

  const totalRevenue = accounts.find(a => a.code === '4000')?.balance || 0;
  const totalExpenses = accounts.filter(a => a.type === 'Expense').reduce((acc, curr) => acc + curr.balance, 0);
  const netIncome = totalRevenue - totalExpenses;
  const outstandingInvoices = invoices.filter(i => i.status !== 'Paid').reduce((acc, i) => acc + i.total, 0);

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 animate-in fade-in duration-500 max-w-[1600px] mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">Overview</h2>
          <p className="text-slate-500 mt-1 text-sm md:text-base">Financial summary for {new Date().toLocaleDateString('en-PK', { month: 'long', year: 'numeric' })}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {[
          { label: 'Net Income', amount: netIncome, icon: PieChart, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Total Expenses', amount: totalExpenses, icon: CreditCard, color: 'text-red-600', bg: 'bg-red-50' },
          { label: 'Outstanding Invoices', amount: outstandingInvoices, icon: FileText, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'Cash on Hand', amount: (accounts.find(a => a.code === '1000')?.balance || 0), icon: Banknote, color: 'text-blue-600', bg: 'bg-blue-50' }
        ].map((card, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100 hover:border-slate-300 transition-all duration-300">
            <div className="flex justify-between items-start mb-4">
              <div className={`w-12 h-12 rounded-xl ${card.bg} flex items-center justify-center ${card.color}`}>
                <card.icon size={24} />
              </div>
              <span className="text-xs font-bold px-2 py-1 bg-slate-100 rounded text-slate-500">YTD</span>
            </div>
            <div className="text-slate-500 text-sm font-medium">{card.label}</div>
            <div className="text-2xl md:text-3xl font-bold text-slate-900 mt-1"><FormatMoney amount={card.amount} /></div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        <div className="lg:col-span-2 bg-white p-6 md:p-8 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-8 flex items-center gap-2">
            <ArrowUpRight className="text-emerald-500" /> Revenue Flow
          </h3>
          <div className="h-64 flex items-end justify-between gap-2 md:gap-6 px-2 md:px-4">
            {[65, 45, 75, 55, 85, 70].map((h, i) => (
              <div key={i} className="w-full flex flex-col justify-end h-full gap-3 group cursor-pointer">
                <div className="flex gap-2 h-full items-end justify-center relative">
                   <div className="hidden md:block absolute -top-8 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 text-white text-xs py-1 px-2 rounded">
                    Week {i+1}
                   </div>
                  <div style={{height: `${h}%`}} className="w-full max-w-[40px] bg-emerald-500 rounded-t-lg opacity-90 group-hover:opacity-100 transition-all shadow-sm"></div>
                  <div style={{height: `${h * 0.6}%`}} className="w-full max-w-[40px] bg-slate-200 rounded-t-lg group-hover:bg-slate-300 transition-all"></div>
                </div>
                <div className="text-[10px] md:text-xs font-medium text-center text-slate-400">Wk {i + 1}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Recent Activity</h3>
          <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
            {invoices.length === 0 && expenses.length === 0 && (
              <div className="text-center text-slate-400 py-8 text-sm">No recent activity</div>
            )}
            {invoices.slice(-3).reverse().map(inv => (
              <div key={inv.id} className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-xl transition-colors border border-transparent hover:border-slate-100 group">
                <div className="flex items-center gap-3 md:gap-4">
                  <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform flex-shrink-0">
                    <FileText size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 text-sm truncate">{inv.customerName}</div>
                    <div className="text-xs text-slate-500 truncate">Invoice #{inv.invoiceNumber}</div>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="font-bold text-slate-800 text-sm">+<FormatMoney amount={inv.total} /></div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">{inv.status}</div>
                </div>
              </div>
            ))}
             {expenses.slice(-3).reverse().map(exp => (
              <div key={exp.id} className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-xl transition-colors border border-transparent hover:border-slate-100 group">
                <div className="flex items-center gap-3 md:gap-4">
                  <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center group-hover:scale-110 transition-transform flex-shrink-0">
                    <CreditCard size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 text-sm truncate">{exp.vendorName}</div>
                    <div className="text-xs text-slate-500 truncate">{exp.description}</div>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="font-bold text-slate-800 text-sm">-<FormatMoney amount={exp.amount} /></div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Expense</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Invoice Detail Modal for Viewing & Printing ---
const InvoiceDetailsModal = ({ invoice, onClose, businessProfile }: { invoice: Invoice, onClose: () => void, businessProfile: BusinessProfile }) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (window.html2pdf) {
      setIsDownloading(true);
      const element = document.getElementById('printable-content');
      const opt = {
        margin: [10, 10, 10, 10], // top, left, bottom, right
        filename: `Invoice_${invoice.invoiceNumber}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      try {
        await window.html2pdf().set(opt).from(element).save();
      } catch (err) {
        console.error("PDF download error:", err);
        alert("Failed to generate PDF. Falling back to print.");
        window.print();
      } finally {
        setIsDownloading(false);
      }
    } else {
      window.print();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-[100] p-4 print:p-0 print:bg-white print:fixed print:inset-0 print:z-[9999]">
      <style>
        {`
          @media print {
            body * { visibility: hidden; }
            #printable-modal, #printable-modal * { visibility: visible; }
            #printable-modal { 
              position: absolute; 
              left: 0; 
              top: 0; 
              width: 100%; 
              margin: 0; 
              padding: 0; 
              height: auto; 
              overflow: visible !important; 
              max-height: none !important;
              background: white; 
            }
            .no-print { display: none !important; }
            /* Hide scrollbars during print */
            ::-webkit-scrollbar { display: none; }
          }
        `}
      </style>

      <div id="printable-modal" className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header - No Print */}
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 no-print">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <FileText size={20} className="text-emerald-600"/> 
            Invoice Preview
          </h3>
          <div className="flex gap-2">
            <button 
              onClick={handlePrint} 
              className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium"
            >
              <Printer size={16} /> Print
            </button>
            <button 
              onClick={handleDownload} 
              disabled={isDownloading}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors text-sm font-medium shadow-sm disabled:opacity-50"
            >
              {isDownloading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/>
              ) : (
                <Download size={16} />
              )}
              {isDownloading ? 'Generating...' : 'Download PDF'}
            </button>
            <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full text-slate-500">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Printable Content */}
        <div id="printable-content" className="p-8 md:p-12 overflow-y-auto bg-white flex-1 text-slate-900 print:overflow-visible print:h-auto">
          {/* Invoice Header */}
          <div className="flex justify-between items-start mb-12">
            <div>
              <div className="w-12 h-12 bg-emerald-500 rounded-lg flex items-center justify-center text-white text-xl font-bold mb-4">Q</div>
              <h1 className="text-xl font-bold text-slate-900">{businessProfile.name}</h1>
              <div className="text-sm text-slate-500 mt-1 leading-relaxed">
                {businessProfile.address}<br/>
                {businessProfile.city}, {businessProfile.state} {businessProfile.zip}<br/>
                {businessProfile.phone}<br/>
                {businessProfile.email}
              </div>
            </div>
            <div className="text-right">
              <h2 className="text-4xl font-extrabold text-slate-900 tracking-tight text-slate-200">INVOICE</h2>
              <div className="mt-2 font-mono text-slate-600">#{invoice.invoiceNumber}</div>
              <div className={`mt-4 inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${
                invoice.status === 'Paid' 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                  : 'bg-blue-50 text-blue-700 border-blue-200'
              }`}>
                {invoice.status}
              </div>
            </div>
          </div>

          {/* Bill To & Dates */}
          <div className="flex justify-between border-t border-slate-100 pt-8 mb-12">
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Bill To</div>
              <div className="text-lg font-bold text-slate-900">{invoice.customerName}</div>
              {invoice.companyName && <div className="text-slate-600">{invoice.companyName}</div>}
            </div>
            <div className="text-right space-y-4">
              <div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Date Issued</div>
                <div className="font-medium text-slate-900">{new Date(invoice.date).toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
              </div>
              <div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Due Date</div>
                <div className="font-medium text-slate-900">Due on Receipt</div>
              </div>
            </div>
          </div>

          {/* Items Table */}
          <table className="w-full mb-12">
            <thead>
              <tr className="border-b-2 border-slate-100">
                <th className="text-left py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Description</th>
                <th className="text-right py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Qty</th>
                <th className="text-right py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Rate</th>
                <th className="text-right py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Amount</th>
                <th className="text-right py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">GST (18%)</th>
                <th className="text-right py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((item, i) => (
                <tr key={i}>
                  <td className="py-4 font-medium text-slate-800">{item.description}</td>
                  <td className="py-4 text-right text-slate-600 font-mono">{item.quantity}</td>
                  <td className="py-4 text-right text-slate-600 font-mono">{CURRENCY}{item.rate.toLocaleString('en-PK')}</td>
                  <td className="py-4 text-right text-slate-600 font-mono">{CURRENCY}{item.amount.toLocaleString('en-PK')}</td>
                  <td className="py-4 text-right text-slate-400 font-mono">{CURRENCY}{item.gst.toLocaleString('en-PK')}</td>
                  <td className="py-4 text-right font-bold text-slate-900 font-mono">{CURRENCY}{item.netAmount.toLocaleString('en-PK')}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-64 space-y-3">
              <div className="flex justify-between text-slate-500 text-sm">
                <span>Subtotal</span>
                <span className="font-mono text-slate-900">{CURRENCY}{invoice.subtotal.toLocaleString('en-PK', {minimumFractionDigits: 2})}</span>
              </div>
              <div className="flex justify-between text-slate-500 text-sm">
                <span>GST (18%)</span>
                <span className="font-mono text-slate-900">{CURRENCY}{invoice.taxTotal.toLocaleString('en-PK', {minimumFractionDigits: 2})}</span>
              </div>
              <div className="border-t-2 border-slate-900 pt-3 flex justify-between font-bold text-lg text-slate-900 align-bottom">
                <span>Total</span>
                <span className="font-mono text-emerald-600">{CURRENCY}{invoice.total.toLocaleString('en-PK', {minimumFractionDigits: 2})}</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-16 pt-8 border-t border-slate-100 text-center text-xs text-slate-400">
            <p>Thank you for your business!</p>
          </div>
        </div>
      </div>
    </div>
  );
};

const InvoicesPage = () => {
  const { invoices, refreshData, businessProfile } = useContext(AppContext);
  const [showForm, setShowForm] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  
  // State for new invoice
  const [newInv, setNewInv] = useState<Partial<Invoice>>({
    invoiceNumber: `INV-${Math.floor(Math.random() * 10000)}`,
    customerName: '',
    companyName: '',
    date: new Date().toISOString().split('T')[0],
    items: [{ id: '1', description: '', quantity: 1, rate: 0, amount: 0, gst: 0, netAmount: 0 }],
  });

  const handleAddItem = () => {
    setNewInv(prev => ({
      ...prev,
      items: [
        ...(prev.items || []), 
        { id: Math.random().toString(36), description: '', quantity: 1, rate: 0, amount: 0, gst: 0, netAmount: 0 }
      ]
    }));
  };

  const handleRemoveItem = (index: number) => {
    const updatedItems = [...(newInv.items || [])];
    if (updatedItems.length > 1) {
      updatedItems.splice(index, 1);
      setNewInv({ ...newInv, items: updatedItems });
    }
  };

  const handleUpdateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    const updatedItems = [...(newInv.items || [])];
    const item = { ...updatedItems[index] };

    if (field === 'description') {
      item.description = value;
    } else {
      // Logic for Quantity/Rate updates
      const qty = field === 'quantity' ? parseFloat(value) || 0 : item.quantity;
      const rate = field === 'rate' ? parseFloat(value) || 0 : item.rate;
      
      item.quantity = qty;
      item.rate = rate;
      
      // Real-time Math
      item.amount = qty * rate; // Base Amount
      item.gst = item.amount * 0.18; // 18% GST Fixed
      item.netAmount = item.amount + item.gst; // Total
    }

    updatedItems[index] = item;
    setNewInv({ ...newInv, items: updatedItems });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if(!newInv.items || newInv.items.length === 0) return;

    // Recalculate totals just to be safe
    const subtotal = newInv.items.reduce((acc, item) => acc + item.amount, 0);
    const taxTotal = newInv.items.reduce((acc, item) => acc + item.gst, 0);
    const total = newInv.items.reduce((acc, item) => acc + item.netAmount, 0);

    const finalInvoice: Invoice = {
      id: Math.random().toString(36).substr(2, 9),
      invoiceNumber: newInv.invoiceNumber || 'DRAFT',
      customerId: 'CUST-GENERIC',
      customerName: newInv.customerName || 'Cash Customer',
      companyName: newInv.companyName || '',
      date: newInv.date || new Date().toISOString(),
      dueDate: newInv.date || '',
      items: newInv.items,
      subtotal,
      taxTotal,
      total,
      status: 'Sent'
    };
    
    api.createInvoice(finalInvoice);
    refreshData();
    setShowForm(false);
    
    // Reset Form
    setNewInv({
      invoiceNumber: `INV-${Math.floor(Math.random() * 10000)}`,
      customerName: '',
      companyName: '',
      date: new Date().toISOString().split('T')[0],
      items: [{ id: '1', description: '', quantity: 1, rate: 0, amount: 0, gst: 0, netAmount: 0 }],
    });
  };

  // Running totals for the form
  const formSubtotal = newInv.items?.reduce((acc, item) => acc + item.amount, 0) || 0;
  const formGst = newInv.items?.reduce((acc, item) => acc + item.gst, 0) || 0;
  const formTotal = newInv.items?.reduce((acc, item) => acc + item.netAmount, 0) || 0;

  return (
    <div className="p-4 md:p-8 max-w-[1600px] mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 md:mb-8 gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">Invoices</h2>
          <p className="text-slate-500 text-sm md:text-base">Manage client billing and receivables</p>
        </div>
        <button 
          onClick={() => setShowForm(true)}
          className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-lg flex items-center justify-center gap-2 font-semibold shadow-lg shadow-emerald-200 transition-all"
        >
          <Plus size={20} /> Create New Invoice
        </button>
      </div>

      {selectedInvoice && (
        <InvoiceDetailsModal 
          invoice={selectedInvoice} 
          onClose={() => setSelectedInvoice(null)} 
          businessProfile={businessProfile} 
        />
      )}

      {showForm && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200 flex flex-col">
            
            {/* Modal Header */}
            <div className="p-4 md:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 sticky top-0 backdrop-blur-md z-10">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-100 p-2 rounded-lg text-emerald-700">
                  <FileText size={24} />
                </div>
                <h3 className="text-lg md:text-xl font-bold text-slate-800">New Invoice</h3>
              </div>
              <button onClick={() => setShowForm(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition-colors">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 p-4 md:p-8 space-y-6 md:space-y-8">
              {/* Top Section */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Customer Details</label>
                    <input 
                      required
                      type="text" 
                      className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all bg-white text-slate-900"
                      placeholder="Client Name"
                      value={newInv.customerName}
                      onChange={(e) => setNewInv({...newInv, customerName: e.target.value})}
                    />
                  </div>
                  <div>
                    <input 
                      type="text" 
                      className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all bg-white text-slate-900"
                      placeholder="Company Name (Optional)"
                      value={newInv.companyName}
                      onChange={(e) => setNewInv({...newInv, companyName: e.target.value})}
                    />
                  </div>
                </div>

                <div className="md:col-start-3 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Invoice #</label>
                      <input 
                        required
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg p-3 text-sm font-mono focus:ring-2 focus:ring-emerald-500 outline-none bg-white text-slate-900"
                        value={newInv.invoiceNumber}
                        onChange={(e) => setNewInv({...newInv, invoiceNumber: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Date</label>
                      <input 
                        type="date" 
                        className="w-full border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none bg-white text-slate-900"
                        value={newInv.date}
                        onChange={(e) => setNewInv({...newInv, date: e.target.value})}
                      />
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Line Items */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden overflow-x-auto">
                <table className="w-full text-sm text-left min-w-[800px]">
                  <thead className="bg-slate-100 text-slate-600 font-bold text-xs uppercase tracking-wider">
                    <tr>
                      <th className="p-4 w-[30%]">Product / Service</th>
                      <th className="p-4 w-[10%]">Qty</th>
                      <th className="p-4 w-[15%]">Rate ({CURRENCY})</th>
                      <th className="p-4 w-[15%] text-right">Amount</th>
                      <th className="p-4 w-[15%] text-right">GST (18%)</th>
                      <th className="p-4 w-[15%] text-right">Net</th>
                      <th className="p-4 w-[5%]"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {newInv.items?.map((item, idx) => (
                      <tr key={item.id || idx} className="bg-white group hover:bg-slate-50/50 transition-colors">
                        <td className="p-3">
                          <input 
                            type="text" 
                            className="w-full border-none bg-transparent p-2 focus:ring-0 font-medium placeholder:text-slate-300 text-slate-900" 
                            placeholder="Description"
                            value={item.description}
                            onChange={(e) => handleUpdateItem(idx, 'description', e.target.value)}
                          />
                        </td>
                        <td className="p-3">
                          <input 
                            type="number" 
                            min="1"
                            className="w-full border border-slate-200 rounded bg-white p-2 text-center focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900" 
                            value={item.quantity}
                            onChange={(e) => handleUpdateItem(idx, 'quantity', e.target.value)}
                          />
                        </td>
                        <td className="p-3">
                          <input 
                            type="number" 
                            min="0"
                            className="w-full border border-slate-200 rounded bg-white p-2 text-right focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900" 
                            value={item.rate}
                            onChange={(e) => handleUpdateItem(idx, 'rate', e.target.value)}
                          />
                        </td>
                        <td className="p-3 text-right text-slate-600 font-mono">
                          {CURRENCY}{item.amount.toFixed(2)}
                        </td>
                         <td className="p-3 text-right text-slate-500 font-mono text-xs">
                          {CURRENCY}{item.gst.toFixed(2)}
                        </td>
                         <td className="p-3 text-right font-bold text-slate-800 font-mono">
                          {CURRENCY}{item.netAmount.toFixed(2)}
                        </td>
                        <td className="p-3 text-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            type="button" 
                            onClick={() => handleRemoveItem(idx)}
                            className="text-slate-300 hover:text-red-500 p-1 rounded hover:bg-red-50"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="p-3 bg-white border-t border-slate-200">
                  <button type="button" onClick={handleAddItem} className="text-sm flex items-center gap-2 text-emerald-600 font-bold hover:text-emerald-700 px-2 py-1 rounded hover:bg-emerald-50 transition-colors">
                    <Plus size={16} /> Add Line Item
                  </button>
                </div>
              </div>

              {/* Footer Summary */}
              <div className="flex justify-end">
                <div className="w-full md:w-80 bg-slate-50 p-6 rounded-xl space-y-4 border border-slate-100">
                   <div className="flex justify-between text-sm text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-mono">{CURRENCY}{formSubtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>GST (18%)</span>
                    <span className="font-mono">{CURRENCY}{formGst.toFixed(2)}</span>
                  </div>
                  <div className="h-px bg-slate-200 my-2"></div>
                  <div className="flex justify-between text-lg font-bold text-slate-800">
                    <span>Grand Total</span>
                    <span className="font-mono text-emerald-600">{CURRENCY}{formTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col-reverse md:flex-row justify-end gap-4 pt-4 border-t border-slate-100 sticky bottom-0 bg-white p-4 z-10">
                <button type="button" onClick={() => setShowForm(false)} className="px-6 py-3 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold transition-colors w-full md:w-auto">Cancel</button>
                <button type="submit" className="px-8 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-bold shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 transition-transform active:scale-95 w-full md:w-auto">
                  <CheckCircle size={18} /> Save Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice List Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[1000px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Invoice #</th>
              <th className="p-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Customer</th>
              <th className="p-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Date</th>
              <th className="p-5 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Amount</th>
              <th className="p-5 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">GST</th>
              <th className="p-5 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Total</th>
              <th className="p-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
              <th className="p-5 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.length === 0 && (
              <tr><td colSpan={8} className="p-12 text-center text-slate-400">No invoices found. Create your first one to get started!</td></tr>
            )}
            {invoices.map(inv => (
              <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors group cursor-default">
                <td className="p-5 font-mono text-sm font-medium text-emerald-600">{inv.invoiceNumber}</td>
                <td className="p-5">
                  <div className="font-semibold text-slate-800">{inv.customerName}</div>
                  {inv.companyName && <div className="text-xs text-slate-400 mt-0.5">{inv.companyName}</div>}
                </td>
                <td className="p-5 text-sm text-slate-500">{new Date(inv.date).toLocaleDateString('en-PK')}</td>
                <td className="p-5 text-right text-sm text-slate-500 font-mono"><FormatMoney amount={inv.subtotal} /></td>
                <td className="p-5 text-right text-sm text-slate-500 font-mono"><FormatMoney amount={inv.taxTotal} /></td>
                <td className="p-5 text-right font-bold text-slate-800 font-mono"><FormatMoney amount={inv.total} /></td>
                <td className="p-5">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${
                    inv.status === 'Paid' 
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}>
                    {inv.status}
                  </span>
                </td>
                <td className="p-5 text-center">
                  <button 
                    onClick={() => setSelectedInvoice(inv)}
                    className="text-slate-400 hover:text-emerald-600 p-2 rounded-full hover:bg-emerald-50 transition-colors" 
                    title="View & Download"
                  >
                    <Download size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// --- Missing Pages Implementation ---

const ReportsPage = () => {
  const { accounts, businessProfile } = useContext(AppContext);
  const [activeReport, setActiveReport] = useState<'PL' | 'BS'>('PL');
  const [isDownloading, setIsDownloading] = useState(false);

  const getGroupTotal = (type: AccountType) => accounts.filter(a => a.type === type).reduce((sum, a) => sum + a.balance, 0);

  // Profit & Loss Data
  const revenue = getGroupTotal('Revenue');
  const expenses = getGroupTotal('Expense');
  const netIncome = revenue - expenses;

  // Balance Sheet Data
  const assets = getGroupTotal('Asset');
  const liabilities = getGroupTotal('Liability');
  const equity = getGroupTotal('Equity') + netIncome; // Retained Earnings included

  const handleDownloadPDF = async () => {
    if (window.html2pdf) {
      setIsDownloading(true);
      const element = document.getElementById('printable-report-container');
      const opt = {
        margin: [10, 10, 10, 10],
        filename: `${activeReport === 'PL' ? 'Profit_Loss' : 'Balance_Sheet'}_${new Date().toISOString().split('T')[0]}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      try {
        await window.html2pdf().set(opt).from(element).save();
      } catch (e) {
        console.error(e);
        window.print();
      } finally {
        setIsDownloading(false);
      }
    } else {
      window.print();
    }
  };

  const ReportRow = ({ label, amount, isTotal = false, indent = false }: any) => (
    <div className={`flex justify-between py-3 border-b border-slate-100 ${isTotal ? 'font-bold text-slate-900 bg-slate-50 px-2 -mx-2 rounded' : 'text-slate-600'} ${indent ? 'pl-6' : ''}`}>
      <span>{label}</span>
      <span className="font-mono"><FormatMoney amount={amount} /></span>
    </div>
  );

  return (
    <div className="p-4 md:p-8 max-w-[1200px] mx-auto">
      <style>
        {`
          @media print {
            body * { visibility: hidden; }
            #printable-report-container, #printable-report-container * { visibility: visible; }
            #printable-report-container { 
              position: absolute; 
              left: 0; 
              top: 0; 
              width: 100%; 
              background: white; 
              padding: 20px;
            }
            .no-print { display: none !important; }
          }
        `}
      </style>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 no-print">
        <div>
           <h2 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">Financial Reports</h2>
           <p className="text-slate-500 text-sm">Real-time financial position</p>
        </div>
        <div className="flex gap-4">
          <div className="bg-slate-100 p-1 rounded-lg flex">
            <button 
              onClick={() => setActiveReport('PL')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeReport === 'PL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
            >
              Profit & Loss
            </button>
            <button 
              onClick={() => setActiveReport('BS')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeReport === 'BS' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
            >
              Balance Sheet
            </button>
          </div>
          <button 
            onClick={handleDownloadPDF} 
            disabled={isDownloading}
            className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors font-medium shadow-sm disabled:opacity-50"
          >
             {isDownloading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/>
              ) : (
                <Download size={18} />
              )}
            Download PDF
          </button>
        </div>
      </div>

      <div id="printable-report-container" className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 md:p-12 print:shadow-none print:border-none">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold text-slate-900 uppercase tracking-wide">{businessProfile.name}</h2>
          <h3 className="text-lg text-emerald-600 font-medium mt-1">{activeReport === 'PL' ? 'Profit and Loss Statement' : 'Balance Sheet'}</h3>
          <p className="text-slate-400 text-sm mt-2">As of {new Date().toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>

        {activeReport === 'PL' ? (
          <div className="space-y-8 max-w-2xl mx-auto">
            <div>
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Income</h4>
              {accounts.filter(a => a.type === 'Revenue').map(a => (
                <ReportRow key={a.id} label={a.name} amount={a.balance} />
              ))}
              <ReportRow label="Total Income" amount={revenue} isTotal />
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Expenses</h4>
              {accounts.filter(a => a.type === 'Expense').map(a => (
                <ReportRow key={a.id} label={a.name} amount={a.balance} />
              ))}
              <ReportRow label="Total Expenses" amount={expenses} isTotal />
            </div>

            <div className="pt-4 border-t-2 border-slate-900">
               <div className="flex justify-between text-xl font-bold text-slate-900">
                  <span>Net Income</span>
                  <FormatMoney amount={netIncome} />
               </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8 max-w-2xl mx-auto">
            <div>
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Assets</h4>
              {accounts.filter(a => a.type === 'Asset').map(a => (
                <ReportRow key={a.id} label={a.name} amount={a.balance} />
              ))}
              <ReportRow label="Total Assets" amount={assets} isTotal />
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 border-b border-slate-200 pb-2">Liabilities & Equity</h4>
              {accounts.filter(a => a.type === 'Liability').map(a => (
                <ReportRow key={a.id} label={a.name} amount={a.balance} />
              ))}
              <ReportRow label="Total Liabilities" amount={liabilities} isTotal />

              <div className="mt-6"></div>
              {accounts.filter(a => a.type === 'Equity').map(a => (
                <ReportRow key={a.id} label={a.name} amount={a.balance} />
              ))}
              <ReportRow label="Net Income (Retained Earnings)" amount={netIncome} />
              <ReportRow label="Total Equity" amount={equity} isTotal />
            </div>

             <div className="pt-4 border-t-2 border-slate-900">
               <div className="flex justify-between text-xl font-bold text-slate-900">
                  <span>Total Liabilities & Equity</span>
                  <FormatMoney amount={liabilities + equity} />
               </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ExpensesPage = () => {
  const { expenses, refreshData, accounts } = useContext(AppContext);
  const [showForm, setShowForm] = useState(false);
  const [newExp, setNewExp] = useState<Partial<Expense>>({
    date: new Date().toISOString().split('T')[0],
    amount: 0,
    description: '',
    vendorName: '',
    accountId: '5000'
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExp.amount || !newExp.description) return;

    api.createExpense({
      id: Math.random().toString(36).substr(2, 9),
      vendorId: 'VEN-GEN',
      vendorName: newExp.vendorName || 'General Vendor',
      accountId: newExp.accountId || '5000',
      date: newExp.date || new Date().toISOString(),
      amount: Number(newExp.amount),
      description: newExp.description || ''
    });

    refreshData();
    setShowForm(false);
    setNewExp({ date: new Date().toISOString().split('T')[0], amount: 0, description: '', vendorName: '', accountId: '5000' });
  };

  const expenseAccounts = accounts.filter(a => a.type === 'Expense');

  return (
    <div className="p-4 md:p-8 max-w-[1200px] mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-800 tracking-tight">Expenses</h2>
          <p className="text-slate-500">Track company spending</p>
        </div>
        <button 
          onClick={() => setShowForm(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-lg flex items-center gap-2 font-semibold shadow-lg shadow-emerald-200 transition-all"
        >
          <Plus size={20} /> Record Expense
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-xl font-bold text-slate-800">Record Expense</h3>
              <button onClick={() => setShowForm(false)}><X className="text-slate-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Payee / Vendor</label>
                <input 
                  type="text" 
                  required
                  className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
                  value={newExp.vendorName}
                  onChange={e => setNewExp({...newExp, vendorName: e.target.value})}
                  placeholder="e.g. Office Depot, Landlord"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                  <input 
                    type="date" 
                    required
                    className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
                    value={newExp.date}
                    onChange={e => setNewExp({...newExp, date: e.target.value})}
                  />
                </div>
                <div>
                   <label className="block text-sm font-medium text-slate-700 mb-1">Amount</label>
                   <input 
                    type="number" 
                    required
                    min="0"
                    step="0.01"
                    className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
                    value={newExp.amount || ''}
                    onChange={e => setNewExp({...newExp, amount: parseFloat(e.target.value)})}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                <select 
                  className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
                  value={newExp.accountId}
                  onChange={e => setNewExp({...newExp, accountId: e.target.value})}
                >
                  {expenseAccounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                <textarea 
                  className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-emerald-500 bg-white text-slate-900"
                  rows={3}
                  value={newExp.description}
                  onChange={e => setNewExp({...newExp, description: e.target.value})}
                  placeholder="Notes about this expense..."
                />
              </div>
              <div className="pt-4">
                <button type="submit" className="w-full bg-emerald-600 text-white py-3 rounded-lg font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200">
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto">
        <table className="w-full text-left min-w-[800px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Date</th>
              <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Payee</th>
              <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Category</th>
              <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Description</th>
              <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
             {expenses.length === 0 && (
              <tr><td colSpan={5} className="p-8 text-center text-slate-400">No expenses recorded yet.</td></tr>
            )}
            {expenses.map(exp => (
              <tr key={exp.id} className="hover:bg-slate-50">
                <td className="p-4 text-slate-600 text-sm">{new Date(exp.date).toLocaleDateString('en-PK')}</td>
                <td className="p-4 font-medium text-slate-800">{exp.vendorName}</td>
                <td className="p-4">
                  <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-medium border border-slate-200">
                    {accounts.find(a => a.id === exp.accountId)?.name}
                  </span>
                </td>
                <td className="p-4 text-slate-500 text-sm max-w-xs truncate">{exp.description}</td>
                <td className="p-4 text-right font-bold text-slate-800 font-mono"><FormatMoney amount={exp.amount} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const SettingsPage = () => {
  const { businessProfile, updateProfile, exportData } = useContext(AppContext);
  const [formData, setFormData] = useState(businessProfile);
  const [saved, setSaved] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile(formData);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="p-4 md:p-8 max-w-[1200px] mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-800 tracking-tight">Business Profile</h2>
          <p className="text-slate-500">Manage your company details and branding</p>
        </div>
        <button onClick={exportData} className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium transition-colors">
          <Database size={18} /> Export Data
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <form onSubmit={handleSubmit} className="p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Building size={18} className="text-emerald-500" /> Company Details
              </h3>
              
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Company Name</label>
                <input name="name" value={formData.name} onChange={handleChange} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" />
              </div>
              
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Tax ID / GST Number</label>
                <input name="taxId" value={formData.taxId} onChange={handleChange} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" />
              </div>
            </div>

            <div className="space-y-6">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
                <MapPin size={18} className="text-emerald-500" /> Address & Contact
              </h3>
              
              <div className="grid grid-cols-2 gap-4">
                 <div className="col-span-2">
                  <label className="block text-sm font-bold text-slate-700 mb-1">Street Address</label>
                  <input name="address" value={formData.address} onChange={handleChange} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">City</label>
                  <input name="city" value={formData.city} onChange={handleChange} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Postal Code</label>
                  <input name="zip" value={formData.zip} onChange={handleChange} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Email</label>
                  <input name="email" value={formData.email} onChange={handleChange} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Phone</label>
                  <input name="phone" value={formData.phone} onChange={handleChange} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 focus:bg-white transition-colors outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
            {saved ? (
              <span className="text-emerald-600 font-bold flex items-center gap-2 animate-in fade-in">
                <CheckCircle size={20} /> Settings Saved Successfully
              </span>
            ) : <span></span>}
            <button type="submit" className="bg-emerald-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all flex items-center gap-2">
              <Save size={18} /> Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AccountingPage = () => {
  const { accounts, journal } = useContext(AppContext);
  const [activeTab, setActiveTab] = useState<'COA' | 'Journal'>('COA');

  return (
    <div className="p-4 md:p-8 max-w-[1200px] mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-800 tracking-tight">Accounting</h2>
          <p className="text-slate-500">General Ledger and Chart of Accounts</p>
        </div>
        <div className="bg-white p-1 rounded-lg border border-slate-200 flex">
          <button 
            onClick={() => setActiveTab('COA')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'COA' ? 'bg-slate-100 text-emerald-600' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Chart of Accounts
          </button>
          <button 
            onClick={() => setActiveTab('Journal')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'Journal' ? 'bg-slate-100 text-emerald-600' : 'text-slate-500 hover:text-slate-800'}`}
          >
            General Ledger
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden overflow-x-auto">
        {activeTab === 'COA' ? (
          <table className="w-full text-left min-w-[600px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Code</th>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Account Name</th>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Type</th>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.sort((a,b) => a.code.localeCompare(b.code)).map(acc => (
                <tr key={acc.id} className="hover:bg-slate-50">
                  <td className="p-4 font-mono text-slate-500 text-sm">{acc.code}</td>
                  <td className="p-4 font-bold text-slate-800">{acc.name}</td>
                  <td className="p-4"><span className="px-2 py-1 bg-slate-100 rounded text-xs text-slate-600 font-medium">{acc.type}</span></td>
                  <td className="p-4 text-right font-mono font-medium text-slate-800"><FormatMoney amount={acc.balance} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left min-w-[800px]">
             <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Date</th>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Description</th>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider">Account</th>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-right">Debit</th>
                <th className="p-4 font-bold text-slate-500 text-xs uppercase tracking-wider text-right">Credit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {journal.length === 0 && (
                <tr><td colSpan={5} className="p-8 text-center text-slate-400">No journal entries recorded yet.</td></tr>
              )}
              {journal.slice().reverse().map(entry => (
                <React.Fragment key={entry.id}>
                  {entry.lines.map((line, idx) => (
                    <tr key={`${entry.id}-${idx}`} className={`hover:bg-slate-50 ${idx === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                      <td className="p-4 text-sm text-slate-500">{idx === 0 ? new Date(entry.date).toLocaleDateString('en-PK') : ''}</td>
                      <td className="p-4 text-sm font-medium text-slate-800">{idx === 0 ? entry.description : ''}</td>
                      <td className="p-4 text-sm text-slate-600">
                        {accounts.find(a => a.id === line.accountId)?.name} 
                        <span className="text-slate-400 text-xs ml-2">({line.accountId})</span>
                      </td>
                      <td className="p-4 text-right font-mono text-sm text-slate-600">{line.debit > 0 ? <FormatMoney amount={line.debit} /> : '-'}</td>
                      <td className="p-4 text-right font-mono text-sm text-slate-600">{line.credit > 0 ? <FormatMoney amount={line.credit} /> : '-'}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50/50 border-b border-slate-100"><td colSpan={5} className="h-2"></td></tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// --- Main App Component ---

const App = () => {
  const [activePage, setActivePage] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  // App State
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(INITIAL_BUSINESS_PROFILE);

  const loadData = () => {
    setAccounts(api.getAccounts());
    setInvoices(api.getInvoices());
    setExpenses(api.getExpenses());
    setJournal(api.getJournal());
    setBusinessProfile(api.getBusinessProfile());
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateProfile = (profile: BusinessProfile) => {
    api.updateBusinessProfile(profile);
    loadData();
  };

  const exportData = () => {
    api.exportData();
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard': return <Dashboard />;
      case 'invoices': return <InvoicesPage />;
      case 'expenses': return <ExpensesPage />;
      case 'reports': return <ReportsPage />;
      case 'settings': return <SettingsPage />;
      case 'accounting': return <AccountingPage />;
      default: return <Dashboard />;
    }
  };

  return (
    <AppContext.Provider value={{ 
      accounts, 
      invoices, 
      expenses, 
      journal, 
      refreshData: loadData,
      businessProfile,
      updateProfile,
      exportData
    }}>
      <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
        <Sidebar 
          activePage={activePage} 
          setPage={setActivePage} 
          isOpen={sidebarOpen} 
          onClose={() => setSidebarOpen(false)} 
        />
        
        <div className="flex-1 flex flex-col h-screen overflow-hidden md:ml-72 transition-all duration-300">
          <MobileHeader onMenuClick={() => setSidebarOpen(true)} />
          <main className="flex-1 overflow-y-auto">
            {renderPage()}
          </main>
        </div>
      </div>
    </AppContext.Provider>
  );
};

// --- Entry Point ---

const root = createRoot(document.getElementById('root')!);
root.render(<App />);