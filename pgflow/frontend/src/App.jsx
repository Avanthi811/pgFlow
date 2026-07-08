import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  Building2, 
  Users, 
  Receipt, 
  AlertCircle, 
  BarChart3, 
  Bot, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  MessageSquare, 
  Clipboard, 
  Send, 
  RefreshCw, 
  X, 
  Check, 
  QrCode,
  Phone,
  FileText,
  Home,
  CheckCircle,
  HelpCircle,
  Clock,
  LogOut,
  Lock,
  User,
  Upload,
  ArrowRight,
  Eye
} from 'lucide-react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { api } from './api';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const triggerConfetti = async () => {
  try {
    const confetti = (await import('canvas-confetti')).default;
    confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.6 }
    });
  } catch (err) {
    console.error('Confetti failed to load', err);
  }
};

export default function App() {
  // Session / Authentication state
  const [session, setSession] = useState(() => {
    const saved = localStorage.getItem('pgflow_session');
    return saved ? JSON.parse(saved) : null;
  });

  // Login form state
  const [loginRole, setLoginRole] = useState('owner'); // 'owner' or 'tenant'
  const [ownerUsername, setOwnerUsername] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');

  // App Navigation State (Owner vs. Tenant tabs differ)
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Database States
  const [pgs, setPgs] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [payments, setPayments] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filtering States (Owner only)
  const [selectedPgFilter, setSelectedPgFilter] = useState('all');

  // Modals & Slideovers
  const [showPgModal, setShowPgModal] = useState(false);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [showTenantModal, setShowTenantModal] = useState(false);
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [showPaymentHistoryModal, setShowPaymentHistoryModal] = useState(false);
  const [selectedTenantForHistory, setSelectedTenantForHistory] = useState(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceData, setInvoiceData] = useState(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [showReviewReceiptModal, setShowReviewReceiptModal] = useState(false);
  const [receiptReviewData, setReceiptReviewData] = useState(null); // payment + tenant object
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const [uploadedFilenames, setUploadedFilenames] = useState(() => {
    const saved = localStorage.getItem('pgflow_uploaded_filenames');
    return saved ? JSON.parse(saved) : {};
  });
  const [tempScreenshotFile, setTempScreenshotFile] = useState(null);
  const [tempScreenshotPreview, setTempScreenshotPreview] = useState(null);

  // Form Data
  const [newPg, setNewPg] = useState({ name: '', address: '' });
  const [newRoom, setNewRoom] = useState({ pgId: '', roomNumber: '', capacity: '', rent: '' });
  const [newTenant, setNewTenant] = useState({
    name: '', phone: '', aadhaar: '', joiningDate: new Date().toISOString().split('T')[0],
    pgId: '', roomId: '', rentAmount: '', deposit: '', dueDate: '5'
  });
  const [newComplaint, setNewComplaint] = useState({ tenantId: '', title: '', description: '' });

  // AI Assistant Chat States
  const [aiInput, setAiInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [aiTyping, setAiTyping] = useState(false);
  const chatEndRef = useRef(null);

  // Toast
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Fetch data
  const fetchAllData = async () => {
    try {
      setLoading(true);
      const [pgsData, roomsData, tenantsData, paymentsData, complaintsData] = await Promise.all([
        api.getPGs(),
        api.getRooms(),
        api.getTenants(),
        api.getPayments(),
        api.getComplaints()
      ]);
      setPgs(pgsData);
      setRooms(roomsData);
      setTenants(tenantsData);
      setPayments(paymentsData);
      setComplaints(complaintsData);
      
      // Defaults for modals
      if (pgsData.length > 0) {
        setNewRoom(prev => ({ ...prev, pgId: pgsData[0].id || pgsData[0]._id }));
        setNewTenant(prev => ({ ...prev, pgId: pgsData[0].id || pgsData[0]._id }));
      }
      if (tenantsData.length > 0) {
        setNewComplaint(prev => ({ ...prev, tenantId: tenantsData[0].id || tenantsData[0]._id }));
      }
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Connection to backend failed. Please confirm the servers are running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Sync Room list in Tenant Form
  useEffect(() => {
    if (newTenant.pgId) {
      const filtered = rooms.filter(r => r.pgId.toString() === newTenant.pgId.toString() && r.occupied < r.capacity);
      if (filtered.length > 0) {
        setNewTenant(prev => ({ 
          ...prev, 
          roomId: filtered[0].id || filtered[0]._id,
          rentAmount: filtered[0].rent 
        }));
      } else {
        setNewTenant(prev => ({ ...prev, roomId: '', rentAmount: '' }));
      }
    }
  }, [newTenant.pgId, rooms]);

  const handleTenantRoomChange = (roomId) => {
    const selectedRoom = rooms.find(r => (r.id || r._id).toString() === roomId.toString());
    if (selectedRoom) {
      setNewTenant(prev => ({ 
        ...prev, 
        roomId: roomId,
        rentAmount: selectedRoom.rent
      }));
    }
  };

  // Scroll Chat to Bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, aiTyping]);

  // Sync Chat History based on Session role
  useEffect(() => {
    if (session) {
      if (session.role === 'owner') {
        setChatHistory([
          { role: 'assistant', content: 'Welcome back, Owner! Ask me about outstanding payments, PG occupancies, or monthly revenues.' }
        ]);
      } else {
        const tenant = tenants.find(t => (t.id || t._id).toString() === session.tenantId.toString());
        const tName = tenant ? tenant.name : 'Tenant';
        setChatHistory([
          { role: 'assistant', content: `Hello ${tName}! I am your PGFlow Tenant Assistant. Ask me about your room details, rent status, or active complaints.` }
        ]);
      }
    }
  }, [session, tenants]);

  // LOGIN ACTIONS
  const handleLogin = (e) => {
    e.preventDefault();
    if (loginRole === 'owner') {
      if (ownerUsername === 'owner' && ownerPassword === 'password') {
        const newSession = { role: 'owner' };
        localStorage.setItem('pgflow_session', JSON.stringify(newSession));
        setSession(newSession);
        setActiveTab('dashboard');
        showToast('Logged in as PG Owner!');
      } else {
        showToast('Invalid Owner credentials!', 'error');
      }
    } else {
      // Find tenant by phone
      const t = tenants.find(tenant => tenant.phone === tenantPhone.trim());
      if (t) {
        const newSession = { role: 'tenant', tenantId: t.id || t._id };
        localStorage.setItem('pgflow_session', JSON.stringify(newSession));
        setSession(newSession);
        setActiveTab('dashboard');
        showToast(`Logged in as tenant ${t.name}!`);
      } else {
        showToast('No tenant found with this phone number!', 'error');
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('pgflow_session');
    setSession(null);
    setOwnerUsername('');
    setOwnerPassword('');
    setTenantPhone('');
    showToast('Logged out successfully');
  };

  const handleDemoTenantLogin = (t) => {
    const newSession = { role: 'tenant', tenantId: t.id || t._id };
    localStorage.setItem('pgflow_session', JSON.stringify(newSession));
    setSession(newSession);
    setActiveTab('dashboard');
    showToast(`Logged in as tenant ${t.name}!`);
  };

  // CRUD ACTIONS
  const handleResetDB = async () => {
    if (window.confirm('Reset database to seed defaults? All uploads and edits will be lost.')) {
      try {
        setLoading(true);
        await api.resetDatabase();
        await fetchAllData();
        showToast('Database reset successfully!');
        if (session) {
          handleLogout();
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleAddPg = async (e) => {
    e.preventDefault();
    try {
      await api.addPG(newPg);
      setShowPgModal(false);
      setNewPg({ name: '', address: '' });
      await fetchAllData();
      showToast('PG added successfully!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddRoom = async (e) => {
    e.preventDefault();
    try {
      await api.addRoom({
        ...newRoom,
        capacity: Number(newRoom.capacity),
        rent: Number(newRoom.rent)
      });
      setShowRoomModal(false);
      setNewRoom(prev => ({ ...prev, roomNumber: '', capacity: '', rent: '' }));
      await fetchAllData();
      showToast('Room added successfully!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddTenant = async (e) => {
    e.preventDefault();
    if (!newTenant.roomId) {
      showToast('Select an available room first!', 'error');
      return;
    }
    try {
      await api.addTenant({
        ...newTenant,
        rentAmount: Number(newTenant.rentAmount),
        deposit: Number(newTenant.deposit || 0)
      });
      setShowTenantModal(false);
      setNewTenant({
        name: '', phone: '', aadhaar: '', joiningDate: new Date().toISOString().split('T')[0],
        pgId: pgs[0]?.id || pgs[0]?._id || '', roomId: '', rentAmount: '', deposit: '', dueDate: '5'
      });
      await fetchAllData();
      showToast('Tenant registered successfully!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteTenant = async (id) => {
    if (window.confirm('Delete tenant? This clears all payment records.')) {
      try {
        await api.deleteTenant(id);
        await fetchAllData();
        showToast('Tenant deleted successfully');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  };

  const handleAddComplaint = async (e) => {
    e.preventDefault();
    try {
      // If tenant, lock tenantId
      const tenantId = session.role === 'tenant' ? session.tenantId : newComplaint.tenantId;
      await api.addComplaint({ ...newComplaint, tenantId });
      setShowComplaintModal(false);
      setNewComplaint(prev => ({ ...prev, title: '', description: '' }));
      await fetchAllData();
      showToast('Complaint logged successfully!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateComplaintStatus = async (id, status) => {
    try {
      await api.updateComplaintStatus(id, status);
      await fetchAllData();
      showToast(`Status updated to ${status}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // SCREENSHOT UPLOAD FLOW (Tenant)
  const handleScreenshotUpload = async (paymentId, e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please upload an image file!', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setLoading(true);
        const base64Str = reader.result;
        await api.uploadScreenshot(paymentId, base64Str);
        
        const newNames = { ...uploadedFilenames, [paymentId]: file.name };
        setUploadedFilenames(newNames);
        localStorage.setItem('pgflow_uploaded_filenames', JSON.stringify(newNames));

        await fetchAllData();
        setShowQrModal(false);
        showToast('Payment receipt uploaded! Awaiting owner review.');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // OWNER VERIFICATION ACTIONS
  const handleApprovePayment = async (paymentId, amount, tenantName) => {
    try {
      await api.updatePaymentStatus(paymentId, 'Paid');
      setShowReviewReceiptModal(false);
      setReceiptReviewData(null);
      setIsImageZoomed(false);
      await fetchAllData();
      showToast(`Receipt approved! Rent of ₹${amount} received from ${tenantName}!`);
      triggerConfetti();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRejectPayment = async (paymentId, tenantName) => {
    try {
      await api.updatePaymentStatus(paymentId, 'Pending'); // Resets status and clears screenshot
      setShowReviewReceiptModal(false);
      setReceiptReviewData(null);
      setIsImageZoomed(false);
      await fetchAllData();
      showToast(`Receipt rejected for ${tenantName}. Status reset to Pending.`, 'error');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // OWNER REVIEW SHORTCUT (confirms paid directly)
  const handleMarkPaidDirect = async (paymentId, amount, tenantName) => {
    try {
      await api.updatePaymentStatus(paymentId, 'Paid');
      await fetchAllData();
      showToast(`Rent payment of ₹${amount} cleared for ${tenantName}!`);
      triggerConfetti();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // CHAT SEND
  const handleSendAIChat = async (text = null) => {
    const message = text || aiInput;
    if (!message.trim()) return;

    setChatHistory(prev => [...prev, { role: 'user', content: message }]);
    if (!text) setAiInput('');
    setAiTyping(true);

    try {
      const tenantId = session.role === 'tenant' ? session.tenantId : null;
      const response = await api.askAI(message, tenantId);
      setChatHistory(prev => [...prev, { role: 'assistant', content: response.reply }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { role: 'assistant', content: `Error: ${err.message}. Confirm the backend server is online.` }]);
    } finally {
      setAiTyping(false);
    }
  };

  // Reminder generators
  const copyReminderText = async (tenant, payment) => {
    try {
      const now = new Date();
      const dateString = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      const timeString = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      const reminderTimestamp = `${dateString} at ${timeString}`;

      await api.remindPayment(payment.id || payment._id, reminderTimestamp);

      const pg = pgs.find(p => (p.id || p._id).toString() === tenant.pgId.toString());
      const message = `Hello ${tenant.name}! Friendly reminder that your rent for ${payment.month} of ₹${payment.amount} is due. Please scan the QR in your dashboard and upload the receipt screenshot. - ${pg ? pg.name : 'PG'}`;
      navigator.clipboard.writeText(message);
      
      showToast('Reminder saved & text copied!');
      await fetchAllData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Lookups & mappings
  const pgMap = new Map(pgs.map(p => [(p.id || p._id).toString(), p.name]));
  const roomMap = new Map(rooms.map(r => [(r.id || r._id).toString(), r]));
  const tenantMap = new Map(tenants.map(t => [(t.id || t._id).toString(), t]));

  const getDisplayStatus = (p) => {
    if (!p) return 'Pending';
    if (p.status === 'Paid' || p.status === 'Under Review') return p.status;
    return p.month === 'July 2026' ? 'Pending' : 'Overdue';
  };

  // TENANT LOGIN SCOPE GETTERS
  const getLoggedInTenant = () => {
    if (!session || session.role !== 'tenant') return null;
    return tenants.find(t => (t.id || t._id).toString() === session.tenantId.toString());
  };

  const getTenantRoommates = (tenant) => {
    if (!tenant) return [];
    return tenants.filter(t => t.roomId.toString() === tenant.roomId.toString() && (t.id || t._id).toString() !== (tenant.id || tenant._id).toString());
  };

  // Context Filtration based on Session role & selected PG filters
  const getFilteredData = () => {
    if (!session) return { rooms: [], tenants: [], payments: [], complaints: [] };
    
    if (session.role === 'tenant') {
      const tId = session.tenantId.toString();
      const t = tenants.find(t => (t.id || t._id).toString() === tId);
      if (!t) return { rooms: [], tenants: [], payments: [], complaints: [] };
      return {
        rooms: rooms.filter(r => (r.id || r._id).toString() === t.roomId.toString()),
        tenants: [t],
        payments: payments.filter(p => p.tenantId.toString() === tId),
        complaints: complaints.filter(c => c.tenantId.toString() === tId)
      };
    } else {
      // Owner Filtered context
      const filteredR = rooms.filter(r => selectedPgFilter === 'all' || r.pgId.toString() === selectedPgFilter);
      const filteredT = tenants.filter(t => selectedPgFilter === 'all' || t.pgId.toString() === selectedPgFilter);
      const filteredP = payments.filter(p => {
        const tenant = tenantMap.get(p.tenantId.toString());
        return tenant && (selectedPgFilter === 'all' || tenant.pgId.toString() === selectedPgFilter);
      });
      const filteredC = complaints.filter(c => {
        const tenant = tenantMap.get(c.tenantId.toString());
        return tenant && (selectedPgFilter === 'all' || tenant.pgId.toString() === selectedPgFilter);
      });
      return { rooms: filteredR, tenants: filteredT, payments: filteredP, complaints: filteredC };
    }
  };

  const filteredData = getFilteredData();

  // Metric summaries (July 2026 stats)
  const totalPGsCount = selectedPgFilter === 'all' ? pgs.length : 1;
  const totalRoomsCount = filteredData.rooms.length;
  const occupiedBeds = filteredData.rooms.reduce((sum, r) => sum + r.occupied, 0);
  const totalBeds = filteredData.rooms.reduce((sum, r) => sum + r.capacity, 0);
  const vacantBeds = totalBeds - occupiedBeds;

  const julyPayments = filteredData.payments.filter(p => p.month === 'July 2026');
  const totalJulyRevenue = julyPayments.filter(p => p.status === 'Paid').reduce((sum, p) => sum + p.amount, 0);
  const totalJulyPending = julyPayments.filter(p => p.status !== 'Paid' && p.status !== 'Under Review').reduce((sum, p) => sum + p.amount, 0);
  const totalJulyUnderReview = julyPayments.filter(p => p.status === 'Under Review').reduce((sum, p) => sum + p.amount, 0);

  const juneOverdues = filteredData.payments.filter(p => p.month === 'June 2026' && p.status === 'Overdue').reduce((sum, p) => sum + p.amount, 0);
  const totalOutstanding = totalJulyPending + juneOverdues;

  // Chart configuration helpers (Owner only)
  const getRevenueByPGChartData = () => {
    const dataMap = {};
    pgs.forEach(pg => { dataMap[pg.name] = 0; });

    payments.filter(p => p.month === 'July 2026' && p.status === 'Paid').forEach(p => {
      const tenant = tenantMap.get(p.tenantId.toString());
      if (tenant) {
        const pgName = pgMap.get(tenant.pgId.toString());
        if (pgName && dataMap[pgName] !== undefined) {
          dataMap[pgName] += p.amount;
        }
      }
    });

    return {
      labels: Object.keys(dataMap),
      datasets: [
        {
          label: 'Revenue (₹)',
          data: Object.values(dataMap),
          backgroundColor: 'rgba(139, 92, 246, 0.6)',
          borderColor: '#8b5cf6',
          borderWidth: 2,
          borderRadius: 8,
        }
      ]
    };
  };

  const getOccupancyByPGChartData = () => {
    const labels = [];
    const rates = [];

    pgs.forEach(pg => {
      const pgIdStr = (pg.id || pg._id).toString();
      const pgRooms = rooms.filter(r => r.pgId.toString() === pgIdStr);
      const total = pgRooms.reduce((sum, r) => sum + r.capacity, 0);
      const occupied = pgRooms.reduce((sum, r) => sum + r.occupied, 0);
      const rate = total > 0 ? Math.round((occupied / total) * 100) : 0;
      
      labels.push(pg.name);
      rates.push(rate);
    });

    return {
      labels,
      datasets: [
        {
          label: 'Occupancy Rate (%)',
          data: rates,
          backgroundColor: 'rgba(16, 185, 129, 0.6)',
          borderColor: '#10b981',
          borderWidth: 2,
          borderRadius: 8,
        }
      ]
    };
  };

  const getPaymentStatusChartData = () => {
    const july = payments.filter(p => p.month === 'July 2026');
    const paid = july.filter(p => p.status === 'Paid').length;
    const pending = july.filter(p => p.status === 'Pending').length;
    const review = july.filter(p => p.status === 'Under Review').length;
    const overdue = july.filter(p => p.status === 'Overdue').length;

    return {
      labels: ['Paid', 'Pending', 'Under Review', 'Overdue'],
      datasets: [
        {
          data: [paid, pending, review, overdue],
          backgroundColor: ['rgba(16, 185, 129, 0.7)', 'rgba(245, 158, 11, 0.7)', 'rgba(99, 102, 241, 0.7)', 'rgba(239, 68, 68, 0.7)'],
          borderColor: ['#10b981', '#f59e0b', '#6366f1', '#ef4444'],
          borderWidth: 1
        }
      ]
    };
  };

  const getMonthlyRevenueTrendData = () => {
    const months = ['April 2026', 'May 2026', 'June 2026', 'July 2026'];
    const revenueByMonth = months.map(m => {
      return payments
        .filter(p => p.month === m && p.status === 'Paid')
        .reduce((sum, p) => sum + p.amount, 0);
    });

    return {
      labels: ['April', 'May', 'June', 'July'],
      datasets: [
        {
          label: 'Monthly Income (₹)',
          data: revenueByMonth,
          borderColor: '#6366f1',
          backgroundColor: 'rgba(99, 102, 241, 0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#6366f1',
          pointBorderColor: '#fff',
        }
      ]
    };
  };

  // --- RENDERING ROUTER ---

  // 1. NOT LOGGED IN - LOGIN SCREEN
  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden bg-slate-950">
        {/* Glow Spheres */}
        <div className="absolute top-[-10%] left-[-10%] h-[50vh] w-[50vh] bg-indigo-600/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-10%] right-[-10%] h-[50vh] w-[50vh] bg-brand-600/10 rounded-full blur-3xl"></div>
        
        <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-8 z-10">
          
          {/* Brand Introduction */}
          <div className="md:col-span-6 flex flex-col justify-center space-y-6 text-left">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-brand-600 rounded-xl flex items-center justify-center shadow-lg shadow-brand-500/20">
                <span className="text-2xl font-bold text-white">⚡</span>
              </div>
              <h1 className="text-3xl font-extrabold text-white tracking-wider glow-text">PGFlow</h1>
            </div>
            
            <h2 className="text-4xl font-black text-white leading-tight">
              Digitize & Automate your PG business operations.
            </h2>
            <p className="text-slate-400 text-sm max-w-md leading-relaxed">
              Ditch paper ledgers and chaotic chats. Track rent clearances, receive UPI screenshots, review transactions, manage maintenance tickets, and consult our Gemini AI Copilot all in one hub.
            </p>

            <div className="border-t border-slate-800 pt-6 space-y-3 max-w-md">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">System Demonstration Utilities:</span>
              <button 
                onClick={handleResetDB}
                className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold py-2 px-4 rounded-xl text-xs border border-slate-800 transition-colors cursor-pointer"
              >
                <RefreshCw size={13} />
                <span>Reset Demo Seed Data</span>
              </button>
            </div>
          </div>

          {/* Login Interface Panel */}
          <div className="md:col-span-6 flex flex-col">
            <div className="glass-panel p-8 w-full flex flex-col justify-between">
              
              {/* Tab Selector */}
              <div>
                <div className="flex bg-slate-950/60 p-1.5 rounded-xl border border-slate-850 mb-6">
                  <button 
                    onClick={() => { setLoginRole('owner'); setTenantPhone(''); }}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      loginRole === 'owner' ? 'bg-brand-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Lock size={12} />
                    Owner Portal
                  </button>
                  <button 
                    onClick={() => { setLoginRole('tenant'); setOwnerUsername(''); setOwnerPassword(''); }}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      loginRole === 'tenant' ? 'bg-brand-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <User size={12} />
                    Tenant Portal
                  </button>
                </div>

                <h3 className="text-lg font-bold text-white mb-2">
                  {loginRole === 'owner' ? 'Owner Authorization' : 'Tenant Check-In'}
                </h3>
                <p className="text-xs text-slate-500 mb-6">
                  {loginRole === 'owner' ? 'Please log in with owner admin credentials.' : 'Verify your account using your registered phone.'}
                </p>

                <form onSubmit={handleLogin} className="space-y-4">
                  {loginRole === 'owner' ? (
                    <>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Username</label>
                        <input 
                          type="text"
                          value={ownerUsername}
                          onChange={(e) => setOwnerUsername(e.target.value)}
                          required
                          placeholder="e.g. owner"
                          className="glass-input text-sm"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Password</label>
                        <input 
                          type="password"
                          value={ownerPassword}
                          onChange={(e) => setOwnerPassword(e.target.value)}
                          required
                          placeholder="••••••••"
                          className="glass-input text-sm"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Phone Number</label>
                      <input 
                        type="text"
                        maxLength="10"
                        value={tenantPhone}
                        onChange={(e) => setTenantPhone(e.target.value)}
                        required
                        placeholder="Enter 10-digit number"
                        className="glass-input text-sm"
                      />
                    </div>
                  )}

                  <button 
                    type="submit" 
                    className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 rounded-xl text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>Authenticate</span>
                    <ArrowRight size={15} />
                  </button>
                </form>
              </div>

              {/* DEMO SIDEBAR FOR HACKATHONS */}
              <div className="mt-8 border-t border-slate-800/80 pt-6 space-y-4">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-brand-400 block">✨ HACKATHON DEMO ACCOUNTS</span>
                
                {loginRole === 'owner' ? (
                  <div 
                    onClick={() => { setOwnerUsername('owner'); setOwnerPassword('password'); }}
                    className="p-3 bg-slate-900/40 hover:bg-slate-900/80 border border-slate-800 rounded-xl flex items-center justify-between cursor-pointer transition-all"
                  >
                    <div>
                      <span className="text-xs font-bold text-white block">Auto-Fill Owner</span>
                      <span className="text-[10px] text-slate-500">Username: owner / Password: password</span>
                    </div>
                    <ArrowRight size={13} className="text-brand-400" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <span className="text-[9px] text-slate-500 font-semibold block">Click to instantly login as:</span>
                    <div className="max-h-36 overflow-y-auto pr-1 space-y-2 custom-scrollbar">
                      <div className="grid grid-cols-2 gap-2">
                        {tenants.map(t => (
                          <button
                            key={t.id || t._id}
                            onClick={() => handleDemoTenantLogin(t)}
                            className="p-2 bg-slate-900/40 hover:bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-xl text-left text-xs transition-all cursor-pointer truncate"
                            title={`Login as ${t.name}`}
                          >
                            <span className="font-bold text-slate-200 block truncate">{t.name}</span>
                            <span className="text-[9px] text-slate-500">{t.phone}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>

        </div>

        {/* Toast */}
        {toast && (
          <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl border shadow-lg flex items-center gap-2 animate-slide-in ${
            toast.type === 'error' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
          }`}>
            {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle size={16} />}
            <span className="text-xs font-bold">{toast.message}</span>
          </div>
        )}
      </div>
    );
  }

  // 2. LOGGED IN AS TENANT
  if (session.role === 'tenant') {
    const loggedInTenant = getLoggedInTenant();
    if (!loggedInTenant) {
      return (
        <div className="h-full flex items-center justify-center">
          <button onClick={handleLogout} className="bg-brand-600 text-white px-4 py-2 rounded-xl">Session Error. Logout</button>
        </div>
      );
    }
    const r = roomMap.get(loggedInTenant.roomId.toString());
    const rNum = r ? r.roomNumber : 'N/A';
    const pgName = pgMap.get(loggedInTenant.pgId.toString()) || 'Unknown PG';
    const roommates = getTenantRoommates(loggedInTenant);
    
    // Find July payment record
    const julyPayment = filteredData.payments.find(p => p.month === 'July 2026') || { status: 'Pending', id: '' };
    const activeReminders = filteredData.payments.filter(p => p.status !== 'Paid' && p.reminderTimestamp);

    // Past unpaid helpers
    const pastUnpaid = filteredData.payments.filter(p => p.month !== 'July 2026' && p.status !== 'Paid');
    const isPastUnpaidExist = pastUnpaid.length > 0;
    const monthOrder = { 'April 2026': 1, 'May 2026': 2, 'June 2026': 3, 'July 2026': 4 };
    const sortedPastUnpaid = [...pastUnpaid].sort((a, b) => (monthOrder[a.month] || 0) - (monthOrder[b.month] || 0));
    const oldestUnpaid = sortedPastUnpaid[0] || null;
    const isJulyLocked = oldestUnpaid && oldestUnpaid.status === 'Under Review';

    return (
      <div className="h-full flex overflow-hidden bg-slate-950">
        
        {/* TENANT SIDEBAR */}
        <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0">
          <div className="flex flex-col overflow-y-auto">
            {/* Logo */}
            <div className="flex items-center gap-3 px-6 py-6 border-b border-slate-800">
              <div className="h-10 w-10 bg-brand-600 rounded-xl flex items-center justify-center shadow-lg shadow-brand-500/20">
                <span className="text-xl font-bold text-white">⚡</span>
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-wider glow-text">PGFlow</h1>
                <span className="text-xs font-semibold text-slate-500">TENANT HUB</span>
              </div>
            </div>

            {/* Profile Brief */}
            <div className="px-6 py-5 border-b border-slate-800/60 bg-slate-950/20 flex flex-col gap-1">
              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Logged In Tenant</span>
              <span className="text-sm font-extrabold text-white truncate">{loggedInTenant.name}</span>
              <span className="text-[10px] text-brand-400 font-semibold">{pgName} | Room {rNum}</span>
            </div>

            {/* Tenant Navigation */}
            <nav className="px-3 pt-6 space-y-1">
              <button 
                onClick={() => setActiveTab('dashboard')}
                className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                  activeTab === 'dashboard' 
                    ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <LayoutDashboard size={18} />
                <span>Dashboard</span>
              </button>

              <button 
                onClick={() => setActiveTab('history')}
                className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                  activeTab === 'history' 
                    ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <Receipt size={18} />
                <span>Bills & Payments</span>
              </button>

              <button 
                onClick={() => setActiveTab('complaints')}
                className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                  activeTab === 'complaints' 
                    ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <AlertCircle size={18} />
                <span>My Complaints</span>
                {filteredData.complaints.filter(c => c.status !== 'Resolved').length > 0 && (
                  <span className="ml-auto bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {filteredData.complaints.filter(c => c.status !== 'Resolved').length}
                  </span>
                )}
              </button>
            </nav>
          </div>

          {/* Logout Action */}
          <div className="p-4 border-t border-slate-800/80">
            <button 
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 active:bg-slate-850 text-slate-200 font-bold py-2.5 px-3 rounded-xl text-xs transition-colors cursor-pointer border border-slate-700/60"
            >
              <LogOut size={13} />
              <span>Log Out Portal</span>
            </button>
          </div>
        </aside>

        {/* TENANT CONTENT VIEWPORT */}
        <main className="flex-1 flex flex-col min-w-0 bg-slate-950/40 overflow-hidden">
          
          <header className="h-16 border-b border-slate-800/80 flex items-center justify-between px-8 bg-slate-900/20 backdrop-blur">
            <h2 className="text-lg font-bold text-white tracking-wide">
              {activeTab === 'dashboard' && 'Dashboard Home'}
              {activeTab === 'history' && 'My Invoices & Ledgers'}
              {activeTab === 'complaints' && 'Maintenance Ticket Desk'}
            </h2>
            <div className="text-sm font-semibold text-indigo-400">
              {pgName} | Room #{rNum}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-8">
            <div className="animate-slide-in space-y-8">
              
              {/* TENANT DASHBOARD */}
              {activeTab === 'dashboard' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  
                  {/* Left stats & details */}
                  <div className="lg:col-span-2 space-y-8">
                    
                    {/* Welcome Banner */}
                    <div className="glass-panel p-6 border-brand-500/10 relative overflow-hidden">
                      <div className="absolute top-0 right-0 h-32 w-32 bg-brand-500/5 rounded-full blur-2xl"></div>
                      <h3 className="text-xl font-bold text-white">Welcome back, {loggedInTenant.name}!</h3>
                      <p className="text-xs text-slate-400 mt-1">Review your room details, pending invoices, or update structural issues below.</p>
                      
                      <div className="grid grid-cols-2 gap-4 mt-6 pt-6 border-t border-slate-800/60">
                        <div>
                          <span className="text-[9px] font-bold text-slate-500 uppercase block">Monthly Rent</span>
                          <span className="text-lg font-extrabold text-white font-mono">₹{loggedInTenant.rentAmount}</span>
                        </div>
                        <div>
                          <span className="text-[9px] font-bold text-slate-500 uppercase block">Caution Deposit</span>
                          <span className="text-lg font-extrabold text-white font-mono">₹{loggedInTenant.deposit}</span>
                        </div>
                      </div>
                    </div>

                    {/* NEW SECTION: Owner Reminder Notification Alert */}
                    {activeReminders.length > 0 && (
                      <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl flex flex-col gap-3 animate-pulse">
                        <div className="flex items-start gap-3">
                          <span className="text-xl mt-0.5">🔔</span>
                          <div className="space-y-1 flex-1">
                            <p className="text-xs font-bold text-amber-200">Owner Reminder Alert</p>
                            <p className="text-[11px] text-slate-350">
                              The PG Owner has sent you payment reminders for the following bills:
                            </p>
                            <div className="space-y-1.5 mt-2">
                              {activeReminders.map(r => (
                                <div key={r.id || r._id} className="text-xs bg-slate-950/60 p-2 rounded-lg border border-slate-905 flex justify-between items-center">
                                  <div>
                                    <span className="font-bold text-white block">{r.month}</span>
                                    <span className="text-[9px] text-slate-400">Reminded: {r.reminderTimestamp}</span>
                                  </div>
                                  <span className="font-mono font-bold text-brand-400">₹{r.amount}</span>
                                </div>
                              ))}
                            </div>
                            <p className="text-[10px] text-slate-400 font-medium mt-2">Please clear your dues as soon as possible.</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Roommates card */}
                    <div className="glass-panel p-6 space-y-4">
                      <h4 className="text-sm font-bold text-white">👥 Room Details & Roommates</h4>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-xl space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Assigned Room</span>
                          <h5 className="text-2xl font-black text-white">Room {rNum}</h5>
                          <span className="text-xs text-slate-400">Total capacity: {r ? r.capacity : 'N/A'} beds</span>
                        </div>

                        <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-xl flex flex-col justify-between">
                          <span className="text-[9px] font-bold text-slate-500 uppercase mb-2">My Roommates</span>
                          <div className="space-y-1.5">
                            {roommates.map(mate => (
                              <div key={mate.id || mate._id} className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                                {mate.name}
                              </div>
                            ))}
                            {roommates.length === 0 && (
                              <span className="text-xs text-slate-500 italic block">No roommates yet. Single room layout.</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Right: Payment Action Widget */}
                  <div className="space-y-8">
                    
                    {/* Bill widget */}
                    <div className="glass-panel p-6 space-y-4">
                      <h4 className="text-sm font-bold text-white">💳 Monthly Rent Statement</h4>
                      
                      <div className="p-5 bg-slate-950/60 border border-slate-800 rounded-xl text-center space-y-4">
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Monthly Rent Dues</span>
                          <h5 className="text-3xl font-black text-white font-mono">₹{loggedInTenant.rentAmount}</h5>
                        </div>

                        <div className="flex justify-center">
                          <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                            julyPayment.status === 'Paid'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : julyPayment.status === 'Under Review'
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          }`}>
                            ● Status: {getDisplayStatus(julyPayment)}
                          </span>
                        </div>

                        {julyPayment.status === 'Paid' ? (
                          <button 
                            onClick={() => { setInvoiceData({ tenant: loggedInTenant, payment: julyPayment, pg: pgs.find(p => (p.id || p._id).toString() === loggedInTenant.pgId.toString()) }); setShowInvoiceModal(true); }}
                            className="w-full bg-slate-800 hover:bg-slate-700 text-slate-250 border border-slate-700/60 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <FileText size={14} />
                            <span>Download Bill Invoice</span>
                          </button>
                        ) : julyPayment.status === 'Under Review' ? (
                          <div className="p-3 bg-slate-900/30 rounded-xl text-[10px] text-slate-400 space-y-1">
                            <p className="font-semibold text-emerald-400">✓ Uploaded</p>
                            <p className="font-mono text-[9px] truncate" title={uploadedFilenames[julyPayment.id || julyPayment._id]}>
                              File: {uploadedFilenames[julyPayment.id || julyPayment._id] || 'receipt_screenshot.png'}
                            </p>
                            <p className="text-[9px] mt-1 text-slate-500">Awaiting owner verification</p>
                          </div>
                        ) : isJulyLocked ? (
                          <div className="space-y-2">
                            <div className="p-3 bg-amber-505/5 border border-amber-500/10 rounded-xl text-left bg-slate-950/40">
                              <p className="text-[10px] text-amber-400 font-bold">⚠️ Previous Rent Under Review</p>
                              <p className="text-[9px] text-slate-450 mt-0.5">Your payment for {oldestUnpaid.month} is awaiting owner verification. You can pay July rent once it is approved.</p>
                            </div>
                            <button 
                              disabled
                              className="w-full bg-slate-800 text-slate-600 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-not-allowed border border-slate-800/80"
                            >
                              <Lock size={14} />
                              <span>July Rent Locked</span>
                            </button>
                          </div>
                        ) : (
                          <button 
                            onClick={() => { 
                              setQrData({ tenant: loggedInTenant, payment: isPastUnpaidExist ? oldestUnpaid : julyPayment }); 
                              setShowQrModal(true); 
                              setTempScreenshotFile(null);
                              setTempScreenshotPreview(null);
                            }}
                            className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-brand-500/10 transition-colors"
                          >
                            <QrCode size={14} />
                            <span>{isPastUnpaidExist ? `Pay ${oldestUnpaid.month.split(' ')[0]} Rent` : 'Pay July Rent'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick Complaint summary */}
                    <div className="glass-panel p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-white">🔧 Complaints</h4>
                        <button onClick={() => setActiveTab('complaints')} className="text-xs text-brand-400 hover:text-brand-300 font-semibold cursor-pointer">Log Issue</button>
                      </div>
                      
                      <div className="space-y-3">
                        {filteredData.complaints.slice(0, 2).map(c => (
                          <div key={c.id || c._id} className="p-3 bg-slate-950/40 border border-slate-850 rounded-xl flex items-center justify-between text-xs">
                            <div>
                              <span className="font-bold text-slate-200 block">{c.title}</span>
                              <span className="text-[10px] text-slate-500">Filed: {c.createdAt}</span>
                            </div>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              c.status === 'Resolved' ? 'bg-emerald-500/10 text-emerald-400' : c.status === 'In Progress' ? 'bg-amber-500/10 text-amber-400' : 'bg-rose-500/10 text-rose-400'
                            }`}>
                              {c.status}
                            </span>
                          </div>
                        ))}
                        {filteredData.complaints.length === 0 && (
                          <p className="text-xs text-slate-500 italic text-center py-4">No logged complaints.</p>
                        )}
                      </div>
                    </div>

                  </div>

                </div>
              )}

              {/* TENANT BILL HISTORY */}
              {activeTab === 'history' && (
                <div className="space-y-6">
                  <h3 className="text-sm font-bold text-white">Bill Payment History</h3>
                  
                  <div className="glass-panel overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="custom-table text-sm">
                        <thead>
                          <tr>
                            <th>Month</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th>Paid On Date</th>
                            <th className="text-right">Invoice Document</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredData.payments.map(p => (
                            <tr key={p.id || p._id}>
                              <td className="font-semibold text-slate-200">{p.month}</td>
                              <td className="font-mono text-slate-200">₹{p.amount}</td>
                              <td>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${
                                  getDisplayStatus(p) === 'Paid' 
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                    : getDisplayStatus(p) === 'Under Review' 
                                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse' 
                                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                }`}>
                                  {getDisplayStatus(p)}
                                </span>
                                {p.status === 'Under Review' && (
                                  <span className="block text-[9px] text-slate-500 font-mono mt-1 max-w-[120px] truncate" title={uploadedFilenames[p.id || p._id]}>
                                    File: {uploadedFilenames[p.id || p._id] || 'receipt.png'}
                                  </span>
                                )}
                              </td>
                              <td className="text-xs text-slate-400">{p.paymentDate || 'Pending'}</td>
                              <td className="text-right">
                                {p.status === 'Paid' ? (
                                  <button 
                                    onClick={() => { setInvoiceData({ tenant: loggedInTenant, payment: p, pg: pgs.find(pgObj => (pgObj.id || pgObj._id).toString() === loggedInTenant.pgId.toString()) }); setShowInvoiceModal(true); }}
                                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                  >
                                    Get Invoice PDF
                                  </button>
                                ) : (
                                  <span className="text-xs text-slate-500 italic">Bill Unpaid</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* NEW SECTION: Tenant Uploaded Receipts Gallery */}
                  {filteredData.payments.filter(p => p.screenshotUrl).length > 0 && (
                    <div className="mt-8 space-y-4">
                      <h4 className="text-sm font-bold text-white flex items-center gap-1.5">📷 My Uploaded Receipts</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredData.payments
                          .filter(p => p.screenshotUrl)
                          .map(p => (
                            <div key={p.id || p._id} className="p-4 bg-slate-900 border border-slate-800 rounded-xl flex flex-col gap-3">
                              <div className="flex justify-between items-start">
                                <div>
                                  <span className="text-xs font-bold text-slate-200 block">{p.month}</span>
                                  <span className="text-[9px] text-slate-500 font-mono block truncate max-w-[150px]" title={uploadedFilenames[p.id || p._id]}>
                                    File: {uploadedFilenames[p.id || p._id] || 'receipt_proof.png'}
                                  </span>
                                </div>
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                  getDisplayStatus(p) === 'Paid' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400 animate-pulse'
                                }`}>
                                  {getDisplayStatus(p)}
                                </span>
                              </div>
                              
                              <div className="bg-slate-950 border border-slate-850 h-28 rounded-lg overflow-hidden flex items-center justify-center">
                                <img 
                                  src={p.screenshotUrl} 
                                  alt="Receipt Proof" 
                                  className="max-h-full max-w-full object-contain"
                                />
                              </div>
                              
                              <div className="text-[10px] text-slate-400 flex justify-between font-medium">
                                <span>Amount:</span>
                                <span className="font-mono text-slate-200">₹{p.amount}</span>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                </div>
              )}

              {/* TENANT COMPLAINTS */}
              {activeTab === 'complaints' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white">Maintenance Desk</h3>
                      <p className="text-xs text-slate-500">File issues concerning wifi, water, cleanliness or electric plugs</p>
                    </div>
                    <button 
                      onClick={() => setShowComplaintModal(true)}
                      className="bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus size={14} />
                      <span>Log New Complaint</span>
                    </button>
                  </div>

                  <div className="glass-panel overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="custom-table text-sm">
                        <thead>
                          <tr>
                            <th>Filed Date</th>
                            <th>Category</th>
                            <th>Description</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredData.complaints.map(c => (
                            <tr key={c.id || c._id}>
                              <td className="text-xs text-slate-400">{c.createdAt}</td>
                              <td className="font-bold text-slate-200">{c.title}</td>
                              <td className="text-xs text-slate-400">{c.description}</td>
                              <td>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${
                                  c.status === 'Resolved' 
                                    ? 'bg-emerald-500/10 text-emerald-400' 
                                    : c.status === 'In Progress' 
                                    ? 'bg-amber-500/10 text-amber-400' 
                                    : 'bg-rose-500/10 text-rose-400'
                                }`}>
                                  {c.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                          {filteredData.complaints.length === 0 && (
                            <tr>
                              <td colSpan="4" className="py-12 text-center text-slate-500 italic">
                                No complaints filed yet. Click "Log New Complaint" to file a ticket.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}



            </div>
          </div>
        </main>

        {/* Confetti & Invoice Modals for Tenant (Rendered below main) */}
        {toast && (
          <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl border shadow-lg flex items-center gap-2 animate-slide-in ${
            toast.type === 'error' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
          }`}>
            {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle size={16} />}
            <span className="text-xs font-bold">{toast.message}</span>
          </div>
        )}

        {/* COMPLAINT MODAL (Tenant version) */}
        {showComplaintModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-panel w-full max-w-md p-6 relative">
              <button onClick={() => setShowComplaintModal(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300">
                <X size={18} />
              </button>
              <h3 className="text-base font-bold text-white mb-4">File Maintenance Ticket</h3>
              <form onSubmit={handleAddComplaint} className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Complaint Category</label>
                  <select 
                    value={newComplaint.title}
                    onChange={(e) => setNewComplaint(prev => ({ ...prev, title: e.target.value }))}
                    required
                    className="glass-input text-sm cursor-pointer"
                  >
                    <option value="">-- Choose Category --</option>
                    <option value="Water Issue">Water Issue</option>
                    <option value="WiFi Issue">WiFi Issue</option>
                    <option value="Electricity Issue">Electricity Issue</option>
                    <option value="Cleaning Issue">Cleaning Issue</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Describe the Issue</label>
                  <textarea 
                    value={newComplaint.description}
                    onChange={(e) => setNewComplaint(prev => ({ ...prev, description: e.target.value }))}
                    required
                    rows="4"
                    placeholder="e.g. WiFi is down in Room 102 since 10:00 AM."
                    className="glass-input text-sm resize-none"
                  />
                </div>
                <button 
                  type="submit" 
                  className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Submit Complaint Ticket
                </button>
              </form>
            </div>
          </div>
        )}

        {/* UPI QR & SCREENSHOT UPLOAD MODAL */}
        {showQrModal && qrData && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-panel w-full max-w-md p-6 relative text-center">
              <button 
                onClick={() => { setShowQrModal(false); setTempScreenshotFile(null); setTempScreenshotPreview(null); }} 
                className="absolute top-4 right-4 text-slate-500 hover:text-slate-300"
              >
                <X size={18} />
              </button>
              <h3 className="text-base font-bold text-white mb-1">{qrData.payment.month} Rent Payment Gateway</h3>
              <p className="text-xs text-slate-400 mb-4">Rent Bed Amount: ₹{qrData.payment.amount}</p>
              
              <div className="bg-white p-2.5 rounded-2xl inline-block shadow-md mb-4">
                <img 
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                    `upi://pay?pa=pgflow@upi&pn=PGFlowRent&am=${qrData.payment.amount}&cu=INR&tn=${encodeURIComponent(`${qrData.tenant.name} ${qrData.payment.month} Rent`)}`
                  )}`} 
                  alt="UPI QR Code" 
                  className="w-36 h-36"
                />
              </div>

              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-[10px] text-slate-400 mb-6">
                <p className="font-semibold text-slate-300">Scan code, pay rent, then upload proof below.</p>
                <p className="font-mono mt-0.5">VPA: pgflow@upi</p>
              </div>

              {/* Upload & Preview Actions */}
              {tempScreenshotPreview ? (
                <div className="space-y-4">
                  <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden h-48 flex items-center justify-center relative">
                    <img 
                      src={tempScreenshotPreview} 
                      alt="Selected Screenshot Preview" 
                      className="max-h-full max-w-full object-contain"
                    />
                    <span className="absolute bottom-2 left-2 bg-slate-950/80 text-[8px] text-slate-400 px-1.5 py-0.5 rounded font-mono truncate max-w-[200px]">
                      {tempScreenshotFile?.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button 
                      type="button"
                      onClick={() => { setTempScreenshotFile(null); setTempScreenshotPreview(null); }}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-bold py-2 rounded-xl text-xs transition-colors cursor-pointer"
                    >
                      Reupload
                    </button>
                    <button 
                      type="button"
                      onClick={async () => {
                        try {
                          setLoading(true);
                          const tenantObj = getLoggedInTenant();
                          if (!tenantObj) throw new Error('Tenant session not found');
                          
                          // FIFO check: find all payments for this tenant and sort them by month order
                          const tenantPayments = payments.filter(p => {
                            if (!p || !p.tenantId) return false;
                            const pTenantId = typeof p.tenantId === 'object' ? (p.tenantId._id || p.tenantId.id || p.tenantId) : p.tenantId;
                            return pTenantId.toString() === (tenantObj.id || tenantObj._id).toString();
                          });

                          const monthOrder = { 'April 2026': 1, 'May 2026': 2, 'June 2026': 3, 'July 2026': 4 };
                          const pendingPayments = tenantPayments
                            .filter(p => p.status === 'Pending' || p.status === 'Overdue')
                            .sort((a, b) => (monthOrder[a.month] || 0) - (monthOrder[b.month] || 0));

                          // Apply to the oldest pending payment, fallback to current QR payment if none
                          const targetPayment = pendingPayments[0] || qrData.payment;
                          const targetPaymentId = targetPayment.id || targetPayment._id;

                          await api.uploadScreenshot(targetPaymentId, tempScreenshotPreview);
                          
                          const newNames = { ...uploadedFilenames, [targetPaymentId]: tempScreenshotFile.name };
                          setUploadedFilenames(newNames);
                          localStorage.setItem('pgflow_uploaded_filenames', JSON.stringify(newNames));

                          await fetchAllData();
                          setShowQrModal(false);
                          setTempScreenshotFile(null);
                          setTempScreenshotPreview(null);
                          showToast(`Payment receipt uploaded for ${targetPayment.month}! Awaiting owner review.`);
                        } catch (err) {
                          showToast(err.message, 'error');
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="bg-brand-600 hover:bg-brand-700 text-white font-bold py-2 rounded-xl text-xs transition-colors cursor-pointer shadow-lg shadow-brand-500/10"
                    >
                      Submit
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border-2 border-dashed border-slate-800 hover:border-brand-500 p-4 rounded-xl transition-colors relative cursor-pointer">
                  <input 
                    type="file" 
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (!file) return;
                      if (!file.type.startsWith('image/')) {
                        showToast('Please upload an image file!', 'error');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        setTempScreenshotFile(file);
                        setTempScreenshotPreview(reader.result);
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center justify-center space-y-1">
                    <Upload size={22} className="text-brand-400" />
                    <span className="text-xs font-bold text-slate-200">Upload Receipt Screenshot</span>
                    <span className="text-[9px] text-slate-500">Supports PNG, JPG, JPEG</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* INVOICE MODAL */}
        {showInvoiceModal && invoiceData && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-panel w-full max-w-lg p-8 relative" id="printable-invoice">
              <button onClick={() => setShowInvoiceModal(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 no-print">
                <X size={18} />
              </button>
              
              <div className="space-y-6">
                <div className="flex justify-between border-b border-slate-800 pb-4">
                  <div>
                    <h4 className="text-lg font-bold text-white glow-text">PGFlow Rent Bill</h4>
                    <p className="text-xs text-slate-400">{invoiceData.pg ? invoiceData.pg.name : 'PG Property'}</p>
                    <p className="text-[10px] text-slate-500">{invoiceData.pg ? invoiceData.pg.address : ''}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-brand-400 block uppercase">Paid Clean Receipt</span>
                    <span className="text-xs text-slate-400 font-semibold block mt-1">Invoice #: INV-{invoiceData.payment.id?.substring(0,6) || '1035'}</span>
                    <span className="text-[10px] text-slate-500">Date: {invoiceData.payment.paymentDate || '2026-07-06'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs text-slate-300">
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 block">TENANT DETAILS:</span>
                    <span className="font-bold text-white block mt-0.5">{invoiceData.tenant.name}</span>
                    <span>Ph: {invoiceData.tenant.phone}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-500 block">ACCOMMODATION:</span>
                    <span className="font-bold text-white block mt-0.5">Room #{roomMap.get(invoiceData.tenant.roomId.toString())?.roomNumber}</span>
                    <span>Joined: {invoiceData.tenant.joiningDate}</span>
                  </div>
                </div>

                <div className="border border-slate-800 rounded-xl overflow-hidden text-xs">
                  <div className="grid grid-cols-3 bg-slate-900/60 p-3 font-bold text-slate-400">
                    <span>Description</span>
                    <span className="text-center">Billing Month</span>
                    <span className="text-right">Amount</span>
                  </div>
                  <div className="grid grid-cols-3 p-3 text-slate-200 border-t border-slate-850">
                    <span>Monthly PG Bed Rent Charge</span>
                    <span className="text-center">{invoiceData.payment.month}</span>
                    <span className="text-right font-mono font-bold">₹{invoiceData.payment.amount}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-sm font-extrabold border-t border-slate-800 pt-4 text-white">
                  <span>TOTAL CHARGES CLEAR:</span>
                  <span className="text-emerald-400 font-mono text-base">₹{invoiceData.payment.amount}</span>
                </div>

                <div className="flex gap-2 pt-2 no-print">
                  <button 
                    onClick={() => window.print()}
                    className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-colors cursor-pointer text-center"
                  >
                    Print / Save PDF
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    );
  }

  // 3. LOGGED IN AS OWNER
  // Find all payments that are currently 'Under Review'
  const reviewQueue = payments.filter(p => p.status === 'Under Review');

  return (
    <div className="h-full flex overflow-hidden">
      
      {/* OWNER SIDEBAR */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0">
        <div className="flex flex-col overflow-y-auto">
          {/* Logo */}
          <div className="flex items-center gap-3 px-6 py-6 border-b border-slate-800">
            <div className="h-10 w-10 bg-brand-600 rounded-xl flex items-center justify-center shadow-lg shadow-brand-500/20">
              <span className="text-xl font-bold text-white">⚡</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-wider glow-text">PGFlow</h1>
              <span className="text-xs font-semibold text-slate-500">OWNER CONSOLE</span>
            </div>
          </div>

          {/* Quick Filters */}
          <div className="px-4 pt-6">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-2 block mb-2">FILTER BY PROPERTY</label>
            <select 
              value={selectedPgFilter} 
              onChange={(e) => setSelectedPgFilter(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 focus:border-brand-500 rounded-xl px-3 py-2 text-sm text-slate-200 outline-none transition-all cursor-pointer"
            >
              <option value="all">All PG Properties</option>
              {pgs.map(p => (
                <option key={p.id || p._id} value={p.id || p._id}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* Nav Links */}
          <nav className="px-3 pt-6 space-y-1">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                activeTab === 'dashboard' 
                  ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <LayoutDashboard size={18} />
              <span>Dashboard</span>
            </button>

            <button 
              onClick={() => setActiveTab('pgs')}
              className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                activeTab === 'pgs' 
                  ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Building2 size={18} />
              <span>PGs & Rooms</span>
            </button>

            <button 
              onClick={() => setActiveTab('tenants')}
              className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                activeTab === 'tenants' 
                  ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Users size={18} />
              <span>Tenants</span>
            </button>

            <button 
              onClick={() => setActiveTab('tracker')}
              className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                activeTab === 'tracker' 
                  ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Receipt size={18} />
              <span>Rent Tracker</span>
              {reviewQueue.length > 0 && (
                <span className="ml-auto bg-brand-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full" title={`${reviewQueue.length} payment screenshots pending review`}>
                  {reviewQueue.length} Review
                </span>
              )}
            </button>

            <button 
              onClick={() => setActiveTab('complaints')}
              className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                activeTab === 'complaints' 
                  ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <AlertCircle size={18} />
              <span>Complaints</span>
              {complaints.filter(c => c.status !== 'Resolved').length > 0 && (
                <span className="ml-auto bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {complaints.filter(c => c.status !== 'Resolved').length}
                </span>
              )}
            </button>

            <button 
              onClick={() => setActiveTab('reports')}
              className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                activeTab === 'reports' 
                  ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <BarChart3 size={18} />
              <span>Reports & Charts</span>
            </button>

            <button 
              onClick={() => setActiveTab('ai')}
              className={`w-full flex items-center gap-3.5 px-4 py-3 text-sm font-medium rounded-xl transition-all ${
                activeTab === 'ai' 
                  ? 'bg-brand-600/10 text-brand-400 border-l-4 border-brand-500 pl-3' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Bot size={18} />
              <span>AI Copilot</span>
              <span className="ml-auto bg-brand-500 text-white text-[9px] font-bold px-2 py-0.5 rounded">GEMINI</span>
            </button>
          </nav>
        </div>

        {/* Demo reset & Logout */}
        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <button 
            onClick={handleResetDB}
            className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium py-2 px-3 rounded-xl text-xs transition-colors cursor-pointer border border-slate-700/60"
          >
            <RefreshCw size={12} />
            <span>Reset Demo Seed Data</span>
          </button>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 bg-slate-950 hover:bg-slate-900 text-slate-400 font-medium py-2 px-3 rounded-xl text-xs transition-colors cursor-pointer border border-slate-800"
          >
            <LogOut size={12} />
            <span>Log Out Portal</span>
          </button>
        </div>
      </aside>

      {/* OWNER CONTENT VIEWPORT */}
      <main className="flex-1 flex flex-col min-w-0 bg-slate-950/40 overflow-hidden">
        
        <header className="h-16 border-b border-slate-800/80 flex items-center justify-between px-8 bg-slate-900/20 backdrop-blur">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-white tracking-wide">
              {activeTab === 'dashboard' && 'Dashboard Overview'}
              {activeTab === 'pgs' && 'Property & Room Configurations'}
              {activeTab === 'tenants' && 'Tenant Registers'}
              {activeTab === 'tracker' && 'Rent Ledger (July 2026)'}
              {activeTab === 'complaints' && 'Maintenance Ticket Desk'}
              {activeTab === 'reports' && 'Business Analytics & Reports'}
              {activeTab === 'ai' && 'AI Assistant Console'}
            </h2>
            {selectedPgFilter !== 'all' && (
              <span className="text-xs bg-brand-500/10 text-brand-400 border border-brand-500/20 px-2 py-0.5 rounded-full font-medium">
                {pgMap.get(selectedPgFilter)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm font-medium text-slate-400">
              Today: <span className="text-slate-200">July 6, 2026</span>
            </div>
            <div className="h-8 w-8 bg-slate-800 border border-slate-700 rounded-full flex items-center justify-center text-xs font-bold text-brand-400">
              OP
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8">
          {loading && (
            <div className="h-96 flex flex-col items-center justify-center gap-3">
              <RefreshCw className="animate-spin text-brand-500" size={32} />
              <p className="text-slate-400 text-sm">Syncing PGFlow state...</p>
            </div>
          )}

          {!loading && error && (
            <div className="glass-panel p-6 border-rose-500/20 max-w-xl mx-auto mt-12 text-center">
              <AlertCircle className="text-rose-500 mx-auto mb-3" size={40} />
              <h3 className="text-lg font-bold text-white mb-2">Connection Error</h3>
              <p className="text-slate-400 text-sm mb-4">{error}</p>
              <button onClick={fetchAllData} className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-xl text-sm font-semibold">Retry Connection</button>
            </div>
          )}

          {!loading && !error && (
            <div className="animate-slide-in space-y-8">
              
              {/* --- OWNER DASHBOARD --- */}
              {activeTab === 'dashboard' && (
                <>
                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="glass-panel p-6 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Properties Managed</span>
                        <h3 className="text-3xl font-extrabold text-white glow-text">{totalPGsCount}</h3>
                        <span className="text-[10px] text-slate-500 font-semibold block mt-1">PG Units Active</span>
                      </div>
                      <div className="h-12 w-12 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-center justify-center text-indigo-400">
                        <Building2 size={24} />
                      </div>
                    </div>

                    <div className="glass-panel p-6 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Room Occupancy</span>
                        <h3 className="text-3xl font-extrabold text-white glow-text">
                          {totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0}%
                        </h3>
                        <span className="text-[10px] text-slate-400 font-semibold block mt-1">
                          {occupiedBeds} occupied / {vacantBeds} vacant
                        </span>
                      </div>
                      <div className="h-12 w-12 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400">
                        <Users size={24} />
                      </div>
                    </div>

                    <div className="glass-panel p-6 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">July Collected Revenue</span>
                        <h3 className="text-3xl font-extrabold text-emerald-400 font-mono">₹{totalJulyRevenue.toLocaleString('en-IN')}</h3>
                        <span className="text-[10px] text-slate-500 font-semibold block mt-1">Rent payments cleared</span>
                      </div>
                      <div className="h-12 w-12 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400">
                        <Receipt size={24} />
                      </div>
                    </div>

                    <div className="glass-panel p-6 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Total Rent Pending</span>
                        <h3 className="text-3xl font-extrabold text-rose-500 font-mono">₹{totalOutstanding.toLocaleString('en-IN')}</h3>
                        <span className="text-[10px] text-rose-400 font-semibold block mt-1">
                          {totalJulyUnderReview > 0 ? `₹${totalJulyUnderReview} awaiting approval` : 'No reviews pending'}
                        </span>
                      </div>
                      <div className="h-12 w-12 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-center text-rose-400">
                        <AlertCircle size={24} />
                      </div>
                    </div>
                  </div>

                  {/* PENDING APPROVAL SCREENSHOTS QUEUE ⭐ */}
                  {reviewQueue.length > 0 && (
                    <div className="glass-panel p-6 border-brand-500/25 bg-brand-500/5 relative overflow-hidden">
                      <div className="absolute top-0 right-0 h-32 w-32 bg-brand-500/10 rounded-full blur-2xl"></div>
                      
                      <div className="flex items-center gap-2 text-brand-400 mb-4">
                        <Clock size={16} className="animate-spin" />
                        <span className="text-xs font-extrabold uppercase tracking-widest">Pending Reviews ({reviewQueue.length})</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {reviewQueue.map(p => {
                          const tenant = tenantMap.get(p.tenantId.toString());
                          if (!tenant) return null;
                          const r = roomMap.get(tenant.roomId.toString());
                          const pgName = pgMap.get(tenant.pgId.toString());

                          return (
                            <div key={p.id || p._id} className="p-4 bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-xl flex flex-col gap-3 transition-all duration-300">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h4 className="text-xs font-bold text-slate-100">{tenant.name}</h4>
                                  <p className="text-[10px] text-indigo-400 font-semibold">{p.month}</p>
                                  <p className="text-[9px] text-slate-500">{pgName} | Room {r ? r.roomNumber : 'N/A'} | Ph: {tenant.phone}</p>
                                </div>
                                <span className="text-xs font-mono font-black text-brand-400 bg-brand-600/10 border border-brand-500/20 px-2 py-0.5 rounded-lg">₹{p.amount}</span>
                              </div>

                              {p.screenshotUrl ? (
                                <div 
                                  onClick={() => { setReceiptReviewData({ payment: p, tenant }); setShowReviewReceiptModal(true); }}
                                  className="bg-slate-900 border border-slate-850 h-32 rounded-lg overflow-hidden flex items-center justify-center cursor-zoom-in relative group"
                                  title="Click to view full screen & zoom"
                                >
                                  <img 
                                    src={p.screenshotUrl} 
                                    alt="Receipt Preview" 
                                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                                  />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                    <span className="text-[9px] bg-slate-950/80 px-2 py-1 rounded text-slate-200 font-bold uppercase tracking-wider">Expand & Zoom</span>
                                  </div>
                                </div>
                              ) : (
                                <div className="bg-slate-900 border border-slate-850 h-32 rounded-lg flex items-center justify-center text-xs text-slate-500 italic">
                                  No receipt image uploaded
                                </div>
                              )}

                              <div className="grid grid-cols-2 gap-2 mt-1">
                                <button 
                                  onClick={() => handleRejectPayment(p.id || p._id, tenant.name)}
                                  className="bg-rose-600/10 hover:bg-rose-600/20 text-rose-500 border border-rose-500/20 font-semibold py-1.5 rounded-lg text-[10px] transition-colors cursor-pointer text-center"
                                >
                                  Reject
                                </button>
                                <button 
                                  onClick={() => handleApprovePayment(p.id || p._id, p.amount, tenant.name)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1.5 rounded-lg text-[10px] transition-colors cursor-pointer text-center shadow-md shadow-emerald-500/10"
                                >
                                  Approve & Mark Paid
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Dashboard Splits */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    
                    {/* Pending Payments Table */}
                    <div className="glass-panel p-6 lg:col-span-2">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-base font-bold text-white">⚠️ Pending Rent Payments</h3>
                        <button onClick={() => setActiveTab('tracker')} className="text-xs text-brand-400 hover:text-brand-300 font-semibold cursor-pointer">View Tracker</button>
                      </div>
                      
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                              <th className="pb-3">Tenant</th>
                              <th className="pb-3">Room</th>
                              <th className="pb-3">Month</th>
                              <th className="pb-3">Amount</th>
                              <th className="pb-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/40 text-sm">
                            {filteredData.payments
                              .filter(p => p.status !== 'Paid')
                              .slice(0, 5)
                              .map(p => {
                                const tenant = tenantMap.get(p.tenantId.toString());
                                if (!tenant) return null;
                                const r = roomMap.get(tenant.roomId.toString());
                                const rNum = r ? r.roomNumber : 'N/A';
                                const isJuneOverdue = p.month === 'June 2026';
                                
                                return (
                                  <tr key={p.id || p._id} className="hover:bg-slate-900/10">
                                    <td className="py-3 font-semibold text-slate-200">{tenant.name}</td>
                                    <td className="py-3 text-slate-400">Room {rNum}</td>
                                    <td className="py-3">
                                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                        getDisplayStatus(p) === 'Under Review'
                                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse'
                                          : getDisplayStatus(p) === 'Overdue' 
                                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                                          : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                                      }`}>
                                        {p.month} ({getDisplayStatus(p)})
                                      </span>
                                    </td>
                                    <td className="py-3 font-mono font-bold text-slate-300">₹{p.amount}</td>
                                    <td className="py-3 text-right">
                                      {p.status === 'Under Review' ? (
                                        <button 
                                          onClick={() => { setReceiptReviewData({ payment: p, tenant }); setShowReviewReceiptModal(true); }}
                                          className="bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-3 py-1 rounded-lg transition-colors cursor-pointer"
                                        >
                                          Review Receipt
                                        </button>
                                      ) : (
                                        <button 
                                          onClick={() => handleMarkPaidDirect(p.id || p._id, p.amount, tenant.name)}
                                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1 rounded-lg transition-colors cursor-pointer"
                                        >
                                          Mark Paid
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            {filteredData.payments.filter(p => p.status !== 'Paid').length === 0 && (
                              <tr>
                                <td colSpan="5" className="py-8 text-center text-slate-500 text-sm">
                                  🎉 No pending payments! All dues are clear.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Active Complaints */}
                    <div className="glass-panel p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-base font-bold text-white">🔧 Live Complaints</h3>
                        <button onClick={() => setActiveTab('complaints')} className="text-xs text-brand-400 hover:text-brand-300 font-semibold cursor-pointer">Manage Tickets</button>
                      </div>
                      
                      <div className="space-y-4">
                        {filteredData.complaints
                          .filter(c => c.status !== 'Resolved')
                          .slice(0, 4)
                          .map(c => {
                            const tenant = tenantMap.get(c.tenantId.toString());
                            const r = tenant ? roomMap.get(tenant.roomId.toString()) : null;
                            const rNum = r ? r.roomNumber : 'N/A';
                            
                            return (
                              <div key={c.id || c._id} className="p-3 bg-slate-950/40 border border-slate-800 rounded-xl space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-slate-200 truncate pr-2">{c.title}</span>
                                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                    c.status === 'Open' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                  }`}>
                                    {c.status}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-400 line-clamp-2">{c.description}</p>
                                <div className="text-[10px] text-slate-500 flex justify-between">
                                  <span>{tenant ? tenant.name : 'Unknown'} (Room {rNum})</span>
                                  <span>{c.createdAt}</span>
                                </div>
                                
                                {/* Quick status change actions for Owner convenience */}
                                {c.status === 'Open' ? (
                                  <button 
                                    onClick={() => handleUpdateComplaintStatus(c.id || c._id, 'In Progress')}
                                    className="w-full mt-2 bg-amber-600/10 hover:bg-amber-600/20 text-amber-400 border border-amber-500/20 text-[10px] py-1 rounded-lg transition-colors cursor-pointer text-center"
                                  >
                                    Move to In-Progress
                                  </button>
                                ) : c.status === 'In Progress' ? (
                                  <button 
                                    onClick={() => handleUpdateComplaintStatus(c.id || c._id, 'Resolved')}
                                    className="w-full mt-2 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-[10px] py-1 rounded-lg transition-colors cursor-pointer text-center"
                                  >
                                    Mark Resolved
                                  </button>
                                ) : null}
                              </div>
                            );
                          })}
                        {filteredData.complaints.filter(c => c.status !== 'Resolved').length === 0 && (
                          <div className="py-8 text-center text-slate-500 text-sm">
                            🧼 No active maintenance complaints!
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                </>
              )}

              {/* --- PGS & ROOMS TAB --- */}
              {activeTab === 'pgs' && (
                <div className="space-y-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-white">PG Properties ({pgs.length})</h3>
                      <p className="text-xs text-slate-500">Configure PGs and specify room dimensions</p>
                    </div>
                    <div className="flex gap-3">
                      <button 
                        onClick={() => setShowPgModal(true)}
                        className="bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Plus size={14} />
                        <span>Add New PG</span>
                      </button>
                      <button 
                        onClick={() => setShowRoomModal(true)}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 font-semibold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Plus size={14} />
                        <span>Add Room</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {pgs.map(pg => {
                      const pgIdStr = (pg.id || pg._id).toString();
                      const pgRooms = rooms.filter(r => r.pgId.toString() === pgIdStr);
                      const totalBeds = pgRooms.reduce((sum, r) => sum + r.capacity, 0);
                      const occupiedBeds = pgRooms.reduce((sum, r) => sum + r.occupied, 0);
                      
                      return (
                        <div key={pg.id || pg._id} className="glass-panel p-6 space-y-4">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="text-base font-bold text-white">{pg.name}</h4>
                              <p className="text-xs text-slate-400 mt-1">{pg.address}</p>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-3 gap-2 bg-slate-950/60 p-3 rounded-xl text-center">
                            <div>
                              <span className="text-[9px] font-bold text-slate-500 uppercase">Rooms</span>
                              <p className="text-base font-extrabold text-slate-200">{pgRooms.length}</p>
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-slate-500 uppercase">Beds</span>
                              <p className="text-base font-extrabold text-slate-200">{totalBeds}</p>
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-slate-500 uppercase">Occupancy</span>
                              <p className="text-base font-extrabold text-emerald-400">
                                {totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0}%
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Room Lists */}
                  <div className="space-y-6">
                    <h3 className="text-base font-bold text-white">Room Registers</h3>
                    {pgs.map(pg => {
                      const pgIdStr = (pg.id || pg._id).toString();
                      const pgRooms = rooms.filter(r => r.pgId.toString() === pgIdStr);
                      
                      return (
                        <div key={pg.id || pg._id} className="glass-panel p-6 space-y-4">
                          <h4 className="text-sm font-extrabold text-brand-400 border-b border-slate-800 pb-2">{pg.name}</h4>
                          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                            {pgRooms.map(room => {
                              const available = room.capacity - room.occupied;
                              const isFull = available === 0;
                              return (
                                <div 
                                  key={room.id || room._id} 
                                  className={`p-4 rounded-xl border flex flex-col justify-between h-28 transition-all ${
                                    isFull ? 'bg-rose-500/5 border-rose-500/10' : 'bg-slate-900/40 border-slate-800 hover:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-400">Room</span>
                                    <span className="text-sm font-black text-white">{room.roomNumber}</span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-slate-500 font-medium block">Rent: ₹{room.rent}/bed</span>
                                    <div className="flex items-center justify-between mt-1">
                                      <span className="text-[10px] font-bold text-slate-400">Beds:</span>
                                      <span className={`text-xs font-bold ${isFull ? 'text-rose-500' : 'text-emerald-400'}`}>
                                        {room.occupied}/{room.capacity}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="w-full bg-slate-800 rounded-full h-1 mt-1">
                                    <div 
                                      className={`h-full rounded-full ${isFull ? 'bg-rose-500' : 'bg-emerald-500'}`} 
                                      style={{ width: `${Math.round((room.occupied / room.capacity) * 100)}%` }}
                                    ></div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* --- TENANTS TAB --- */}
              {activeTab === 'tenants' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-white">Registered Tenants ({filteredData.tenants.length})</h3>
                      <p className="text-xs text-slate-500">Add, remove, and review tenant assignments</p>
                    </div>
                    <button 
                      onClick={() => setShowTenantModal(true)}
                      className="bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus size={14} />
                      <span>Add New Tenant</span>
                    </button>
                  </div>

                  <div className="glass-panel overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="custom-table text-sm">
                        <thead>
                          <tr>
                            <th>Tenant Details</th>
                            <th>PG / Room No.</th>
                            <th>Contact</th>
                            <th>Aadhaar</th>
                            <th>Assigned Rent</th>
                            <th>Deposit Status</th>
                            <th>Joining Date</th>
                            <th className="text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredData.tenants.map(t => {
                            const pgName = pgMap.get(t.pgId.toString()) || 'N/A';
                            const r = roomMap.get(t.roomId.toString());
                            const rNum = r ? r.roomNumber : 'N/A';
                            return (
                              <tr key={t.id || t._id}>
                                <td className="font-semibold text-slate-100">{t.name}</td>
                                <td>
                                  <div className="text-xs font-semibold text-indigo-400">{pgName}</div>
                                  <div className="text-[10px] text-slate-400">Room {rNum}</div>
                                </td>
                                <td>
                                  <a href={`tel:${t.phone}`} className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200">
                                    <Phone size={10} />
                                    {t.phone}
                                  </a>
                                </td>
                                <td className="text-xs text-slate-400">{t.aadhaar || 'Not Uploaded'}</td>
                                <td className="font-mono text-xs font-bold text-slate-200">₹{t.rentAmount}</td>
                                <td>
                                  <div className="text-xs text-slate-300 font-medium">₹{t.deposit}</div>
                                  <div className="text-[9px] text-emerald-500 font-bold flex items-center gap-0.5">
                                    <Check size={8} /> Received
                                  </div>
                                </td>
                                <td className="text-xs text-slate-400">{t.joiningDate}</td>
                                <td className="text-right">
                                  <button 
                                    onClick={() => handleDeleteTenant(t.id || t._id)}
                                    className="text-rose-500 hover:text-rose-400 p-1.5 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* --- RENT TRACKER TAB (Owner View) --- */}
              {activeTab === 'tracker' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-base font-bold text-white">Rent Tracking Ledger</h3>
                    <p className="text-xs text-slate-500">Verify tenant payment screenshots, clear balances, or download invoices</p>
                  </div>

                  {/* PENDING APPROVAL SCREENSHOTS QUEUE ⭐ */}
                  {reviewQueue.length > 0 && (
                    <div className="glass-panel p-6 border-brand-500/25 bg-brand-500/5 relative overflow-hidden">
                      <div className="absolute top-0 right-0 h-32 w-32 bg-brand-500/10 rounded-full blur-2xl"></div>
                      
                      <div className="flex items-center gap-2 text-brand-400 mb-4">
                        <Clock size={16} className="animate-spin" />
                        <span className="text-xs font-extrabold uppercase tracking-widest">Pending Review Queue ({reviewQueue.length})</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {reviewQueue.map(p => {
                          const tenant = tenantMap.get(p.tenantId.toString());
                          if (!tenant) return null;
                          const r = roomMap.get(tenant.roomId.toString());
                          const pgName = pgMap.get(tenant.pgId.toString());

                          return (
                            <div key={p.id || p._id} className="p-4 bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-xl flex flex-col gap-3 transition-all duration-300">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h4 className="text-xs font-bold text-slate-100">{tenant.name}</h4>
                                  <p className="text-[10px] text-indigo-400 font-semibold">{p.month}</p>
                                  <p className="text-[9px] text-slate-500">{pgName} | Room {r ? r.roomNumber : 'N/A'} | Ph: {tenant.phone}</p>
                                </div>
                                <span className="text-xs font-mono font-black text-brand-400 bg-brand-600/10 border border-brand-500/20 px-2 py-0.5 rounded-lg">₹{p.amount}</span>
                              </div>

                              {p.screenshotUrl ? (
                                <div 
                                  onClick={() => { setReceiptReviewData({ payment: p, tenant }); setShowReviewReceiptModal(true); }}
                                  className="bg-slate-900 border border-slate-850 h-32 rounded-lg overflow-hidden flex items-center justify-center cursor-zoom-in relative group"
                                  title="Click to view full screen & zoom"
                                >
                                  <img 
                                    src={p.screenshotUrl} 
                                    alt="Receipt Preview" 
                                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                                  />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                    <span className="text-[9px] bg-slate-950/80 px-2 py-1 rounded text-slate-200 font-bold uppercase tracking-wider">Expand & Zoom</span>
                                  </div>
                                </div>
                              ) : (
                                <div className="bg-slate-900 border border-slate-850 h-32 rounded-lg flex items-center justify-center text-xs text-slate-500 italic">
                                  No receipt image uploaded
                                </div>
                              )}

                              <div className="grid grid-cols-2 gap-2 mt-1">
                                <button 
                                  onClick={() => handleRejectPayment(p.id || p._id, tenant.name)}
                                  className="bg-rose-600/10 hover:bg-rose-600/20 text-rose-500 border border-rose-500/20 font-semibold py-1.5 rounded-lg text-[10px] transition-colors cursor-pointer text-center"
                                >
                                  Reject
                                </button>
                                <button 
                                  onClick={() => handleApprovePayment(p.id || p._id, p.amount, tenant.name)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-1.5 rounded-lg text-[10px] transition-colors cursor-pointer text-center shadow-md shadow-emerald-500/10"
                                >
                                  Approve & Mark Paid
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="glass-panel overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="custom-table text-sm">
                        <thead>
                          <tr>
                            <th>Tenant</th>
                            <th>PG & Room</th>
                            <th>Rent Amount</th>
                            <th>Last Rent Paid</th>
                            <th>Status (July)</th>
                            <th className="text-center font-bold">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredData.tenants.map(t => {
                            const tPayments = payments.filter(p => {
                              if (!p || !p.tenantId) return false;
                              const pTenantId = typeof p.tenantId === 'object' ? (p.tenantId._id || p.tenantId.id || p.tenantId) : p.tenantId;
                              return pTenantId.toString() === (t.id || t._id).toString();
                            });
                            const julyPayment = tPayments.find(p => p.month === 'July 2026') || { status: 'Pending', id: '' };
                            const r = t.roomId ? roomMap.get(t.roomId.toString()) : null;
                            const rNum = r ? r.roomNumber : 'N/A';
                            const pgName = t.pgId ? (pgMap.get(t.pgId.toString()) || 'N/A') : 'N/A';

                            // Compute Last Rent Paid date
                            const paidPayments = tPayments.filter(p => p.status === 'Paid' && p.paymentDate);
                            paidPayments.sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate));
                            const lastPaidPayment = paidPayments[0];
                            const lastPaidStr = lastPaidPayment ? `${lastPaidPayment.month} (${lastPaidPayment.paymentDate})` : 'Never';

                            const unpaidPayments = tPayments.filter(p => p.status !== 'Paid');
                            const unpaidMonths = unpaidPayments.map(p => p.month || 'Unknown');

                            return (
                              <tr key={t.id || t._id}>
                                <td>
                                  <div className="font-semibold text-slate-100">{t.name}</div>
                                  <div className="text-[10px] text-slate-500">{t.phone}</div>
                                  {unpaidMonths.length >= 2 && (
                                    <span className="inline-block mt-1 text-[9px] bg-rose-500/10 text-rose-450 border border-rose-500/20 font-bold px-1.5 py-0.5 rounded animate-pulse">
                                      ⚠️ Defaulter: {unpaidMonths.length} Months Unpaid ({unpaidMonths.join(', ')})
                                    </span>
                                  )}
                                </td>
                                <td>
                                  <div className="text-xs font-bold text-slate-300">{pgName}</div>
                                  <div className="text-[10px] text-slate-500">Room {rNum}</div>
                                </td>
                                <td>
                                  <span className="font-mono text-xs font-bold text-slate-200">₹{t.rentAmount}</span>
                                </td>
                                <td className="text-xs text-slate-300">{lastPaidStr}</td>
                                <td>
                                  {unpaidPayments.length === 0 ? (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full inline-block bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                                      ● Paid (All)
                                    </span>
                                  ) : (
                                    <div className="space-y-1">
                                      {unpaidPayments.map(p => (
                                        <div key={p.id || p._id} className="flex items-center gap-1">
                                          <span className="text-[9px] font-bold text-slate-400 uppercase font-mono">{p.month.split(' ')[0].substring(0, 3)}:</span>
                                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded inline-block ${
                                            getDisplayStatus(p) === 'Under Review' 
                                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/25 animate-pulse'
                                              : getDisplayStatus(p) === 'Overdue' 
                                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/25' 
                                              : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/25'
                                          }`}>
                                            {getDisplayStatus(p)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3">
                                  <div className="flex flex-col gap-1.5 items-stretch min-w-[160px]">
                                    {unpaidPayments.length === 0 ? (
                                      <div className="flex gap-1.5 justify-center">
                                        <div className="text-xs text-emerald-500 font-bold flex items-center gap-0.5 pr-1">
                                          <CheckCircle2 size={13} /> Approved
                                        </div>
                                        <button 
                                          onClick={() => { 
                                            const latest = tPayments[tPayments.length - 1];
                                            setInvoiceData({ tenant: t, payment: latest, pg: pgs.find(pgObj => (pgObj.id || pgObj._id).toString() === t.pgId.toString()) }); 
                                            setShowInvoiceModal(true); 
                                          }}
                                          className="bg-slate-800 hover:bg-slate-700 text-slate-350 border border-slate-700 text-[10px] font-semibold px-2 py-0.5 rounded cursor-pointer animate-fade-in"
                                        >
                                          Invoice
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="space-y-1">
                                        {unpaidPayments.map(p => (
                                          <div key={p.id || p._id} className="flex items-center justify-between gap-2 bg-slate-950/40 p-1 rounded-lg border border-slate-900">
                                            <span className="text-[9px] font-bold text-slate-450 font-mono pl-1">{p.month.split(' ')[0].substring(0, 3)}</span>
                                            <div className="flex gap-1">
                                              {getDisplayStatus(p) === 'Under Review' ? (
                                                <button 
                                                  onClick={() => { setReceiptReviewData({ payment: p, tenant: t }); setShowReviewReceiptModal(true); }}
                                                  className="bg-brand-600 hover:bg-brand-700 text-white text-[9px] font-bold px-2 py-0.5 rounded transition-colors cursor-pointer"
                                                >
                                                  Review
                                                </button>
                                              ) : (
                                                <>
                                                  <button 
                                                    onClick={() => handleMarkPaidDirect(p.id || p._id, p.amount, t.name)}
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-semibold px-2 py-0.5 rounded cursor-pointer"
                                                  >
                                                    Mark Paid
                                                  </button>
                                                  <button 
                                                    onClick={() => copyReminderText(t, p)}
                                                    className={`text-[9px] font-semibold px-1 py-0.5 rounded cursor-pointer transition-all ${
                                                      p.reminderTimestamp 
                                                        ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' 
                                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-350 border border-slate-700'
                                                    }`}
                                                    title={p.reminderTimestamp ? `Reminded on ${p.reminderTimestamp}` : 'Send Reminder'}
                                                  >
                                                    {p.reminderTimestamp ? 'Reminded!' : 'Remind'}
                                                  </button>
                                                </>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                    <button 
                                      onClick={() => { setSelectedTenantForHistory(t); setShowPaymentHistoryModal(true); }}
                                      className="w-full bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 text-[10px] font-semibold py-1 rounded-lg cursor-pointer"
                                    >
                                      History & Ledgers
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* --- COMPLAINTS TAB (Owner Kanban) --- */}
              {activeTab === 'complaints' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-white">Maintenance Desk</h3>
                      <p className="text-xs text-slate-500">Acknowledge structural or service complaints</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Open Column */}
                    <div className="glass-panel p-5 space-y-4 border-t-4 border-t-rose-500">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-rose-500 flex items-center gap-1.5">
                        Open ({filteredData.complaints.filter(c => c.status === 'Open').length})
                      </span>
                      <div className="space-y-3">
                        {filteredData.complaints.filter(c => c.status === 'Open').map(c => {
                          const t = tenantMap.get(c.tenantId.toString());
                          const roomObj = t ? roomMap.get(t.roomId.toString()) : null;
                          return (
                            <div key={c.id || c._id} className="p-4 bg-slate-950/50 border border-slate-800/80 rounded-xl space-y-3">
                              <div>
                                <h4 className="text-sm font-bold text-slate-200">{c.title}</h4>
                                <p className="text-xs text-slate-400 mt-1">{c.description}</p>
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Tenant: {t ? t.name : 'Unknown'} (Room {roomObj ? roomObj.roomNumber : 'N/A'})
                              </div>
                              <button 
                                onClick={() => handleUpdateComplaintStatus(c.id || c._id, 'In Progress')}
                                className="w-full bg-amber-600/10 hover:bg-amber-600/20 text-amber-400 border border-amber-500/20 text-xs py-1 rounded-lg cursor-pointer"
                              >
                                Move to In-Progress
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* In Progress Column */}
                    <div className="glass-panel p-5 space-y-4 border-t-4 border-t-amber-500">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                        In Progress ({filteredData.complaints.filter(c => c.status === 'In Progress').length})
                      </span>
                      <div className="space-y-3">
                        {filteredData.complaints.filter(c => c.status === 'In Progress').map(c => {
                          const t = tenantMap.get(c.tenantId.toString());
                          const roomObj = t ? roomMap.get(t.roomId.toString()) : null;
                          return (
                            <div key={c.id || c._id} className="p-4 bg-slate-950/50 border border-slate-800/80 rounded-xl space-y-3">
                              <div>
                                <h4 className="text-sm font-bold text-slate-200">{c.title}</h4>
                                <p className="text-xs text-slate-400 mt-1">{c.description}</p>
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Tenant: {t ? t.name : 'Unknown'} (Room {roomObj ? roomObj.roomNumber : 'N/A'})
                              </div>
                              <button 
                                onClick={() => handleUpdateComplaintStatus(c.id || c._id, 'Resolved')}
                                className="w-full bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-xs py-1 rounded-lg cursor-pointer"
                              >
                                Mark Resolved
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Resolved Column */}
                    <div className="glass-panel p-5 space-y-4 border-t-4 border-t-emerald-500">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
                        Resolved ({filteredData.complaints.filter(c => c.status === 'Resolved').length})
                      </span>
                      <div className="space-y-3">
                        {filteredData.complaints.filter(c => c.status === 'Resolved').map(c => {
                          const t = tenantMap.get(c.tenantId.toString());
                          const roomObj = t ? roomMap.get(t.roomId.toString()) : null;
                          return (
                            <div key={c.id || c._id} className="p-4 bg-slate-900/10 border border-slate-800/40 rounded-xl space-y-2 opacity-60">
                              <h4 className="text-sm font-bold text-slate-200 line-through">{c.title}</h4>
                              <p className="text-xs text-slate-400">{c.description}</p>
                              <div className="text-[10px] text-slate-550">
                                Tenant: {t ? t.name : 'Unknown'} (Room {roomObj ? roomObj.roomNumber : 'N/A'})
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {/* --- OWNER REPORTS --- */}
              {activeTab === 'reports' && (
                <div className="space-y-8">
                  <h3 className="text-base font-bold text-white">Business Analytics</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="glass-panel p-6">
                      <h4 className="text-sm font-bold text-slate-300 mb-4">Revenue Stream (April - July)</h4>
                      <div className="h-64"><Line data={getMonthlyRevenueTrendData()} options={{ responsive: true, maintainAspectRatio: false }} /></div>
                    </div>
                    <div className="glass-panel p-6">
                      <h4 className="text-sm font-bold text-slate-300 mb-4">Revenue by Property (July 2026)</h4>
                      <div className="h-64"><Bar data={getRevenueByPGChartData()} options={{ responsive: true, maintainAspectRatio: false }} /></div>
                    </div>
                    <div className="glass-panel p-6">
                      <h4 className="text-sm font-bold text-slate-300 mb-4">Occupancy Rates per Property (%)</h4>
                      <div className="h-64"><Bar data={getOccupancyByPGChartData()} options={{ responsive: true, maintainAspectRatio: false }} /></div>
                    </div>
                    <div className="glass-panel p-6">
                      <h4 className="text-sm font-bold text-slate-300 mb-4">July Bill Status Breakdown</h4>
                      <div className="h-64"><Doughnut data={getPaymentStatusChartData()} options={{ responsive: true, maintainAspectRatio: false }} /></div>
                    </div>
                  </div>
                </div>
              )}

              {/* --- OWNER AI ASSISTANT --- */}
              {activeTab === 'ai' && (
                <div className="glass-panel h-[calc(100vh-12rem)] flex flex-col overflow-hidden relative border-brand-500/20">
                  <div className="absolute top-0 right-0 h-40 w-40 bg-brand-500/5 rounded-full blur-3xl -z-10 animate-pulse-slow"></div>
                  
                  <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 bg-brand-600/10 border border-brand-500/30 rounded-xl flex items-center justify-center text-brand-400">
                        <Bot size={20} />
                      </div>
                      <div>
                        <h4 className="text-sm font-extrabold text-white">Owner AI Assistant</h4>
                        <span className="text-[10px] text-slate-500 font-bold block uppercase tracking-wider">Gemini 2.5 Flash</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-950/20">
                    {chatHistory.map((chat, idx) => (
                      <div key={idx} className={`flex gap-3 max-w-[85%] ${chat.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
                        <div className={`h-8 w-8 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold ${
                          chat.role === 'user' ? 'bg-slate-800 border border-slate-700 text-brand-400' : 'bg-brand-600/20 border border-brand-500/30 text-brand-400'
                        }`}>
                          {chat.role === 'user' ? 'OP' : 'AI'}
                        </div>
                        <div className={`p-4 rounded-2xl text-sm border shadow-md leading-relaxed whitespace-pre-line ${
                          chat.role === 'user' ? 'bg-brand-600 text-white border-brand-700 rounded-tr-none' : 'bg-slate-900/60 border-slate-800 text-slate-200 rounded-tl-none'
                        }`}>
                          {chat.content}
                        </div>
                      </div>
                    ))}
                    {aiTyping && (
                      <div className="flex gap-3 max-w-[80%]">
                        <div className="h-8 w-8 rounded-lg shrink-0 bg-brand-600/20 border border-brand-500/30 text-brand-400 flex items-center justify-center text-xs font-bold font-mono">AI</div>
                        <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-2xl rounded-tl-none flex items-center gap-1">
                          <span className="h-2 w-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                          <span className="h-2 w-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                          <span className="h-2 w-2 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <div className="px-6 py-2 border-t border-slate-800/40 bg-slate-900/10 flex flex-wrap gap-2">
                    <button onClick={() => handleSendAIChat("Who hasn't paid rent this month?")} className="bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 text-xs px-3 py-1.5 rounded-full cursor-pointer">Who hasn't paid rent this month?</button>
                    <button onClick={() => handleSendAIChat("Which PG has the highest occupancy?")} className="bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 text-xs px-3 py-1.5 rounded-full cursor-pointer">Which PG has the highest occupancy?</button>
                    <button onClick={() => handleSendAIChat("Generate a reminder message for tenants with pending rent.")} className="bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 text-xs px-3 py-1.5 rounded-full cursor-pointer">Generate reminders</button>
                    <button onClick={() => handleSendAIChat("Summarize this month's revenue.")} className="bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 text-xs px-3 py-1.5 rounded-full cursor-pointer">Summarize revenue</button>
                  </div>

                  <div className="p-4 border-t border-slate-800/80 bg-slate-900/40">
                    <form onSubmit={(e) => { e.preventDefault(); handleSendAIChat(); }} className="flex gap-2">
                      <input 
                        type="text" 
                        value={aiInput}
                        onChange={(e) => setAiInput(e.target.value)}
                        placeholder="Ask the PGFlow Assistant..."
                        className="flex-1 bg-slate-950/80 border border-slate-800 focus:border-brand-500 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none"
                        disabled={aiTyping}
                      />
                      <button type="submit" disabled={aiTyping || !aiInput.trim()} className="bg-brand-600 hover:bg-brand-700 text-white p-3 rounded-xl cursor-pointer"><Send size={18} /></button>
                    </form>
                  </div>

                </div>
              )}

            </div>
          )}

        </div>

      </main>

      {/* --- OWNER MODALS --- */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl border shadow-lg flex items-center gap-2 animate-slide-in ${
          toast.type === 'error' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
        }`}>
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle size={16} />}
          <span className="text-xs font-bold">{toast.message}</span>
        </div>
      )}

      {/* OWNER: REVIEW RECEIPT MODAL ⭐ */}
      {showReviewReceiptModal && receiptReviewData && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 relative">
            <button 
              onClick={() => { setShowReviewReceiptModal(false); setReceiptReviewData(null); setIsImageZoomed(false); }} 
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-300"
            >
              <X size={18} />
            </button>
            <h3 className="text-base font-bold text-white mb-1">Review Receipt</h3>
            <p className="text-xs text-slate-400 mb-4">
              Tenant: {receiptReviewData.tenant.name} | Month: {receiptReviewData.payment.month}
            </p>

            <div className="space-y-4">
              {/* Screenshot display box with premium zoom interaction */}
              <div className={`bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-center h-64 relative bg-slate-900/30 select-none ${
                isImageZoomed ? 'overflow-visible' : 'overflow-hidden'
              }`}>
                {receiptReviewData.payment.screenshotUrl ? (
                  <img 
                    src={receiptReviewData.payment.screenshotUrl} 
                    alt="Receipt Uploaded by Tenant" 
                    onClick={() => setIsImageZoomed(!isImageZoomed)}
                    className={`max-h-full max-w-full object-contain transition-all duration-300 z-10 ${
                      isImageZoomed ? 'scale-[1.8] shadow-2xl cursor-zoom-out' : 'scale-100 hover:scale-105 cursor-zoom-in'
                    }`}
                  />
                ) : (
                  <span className="text-xs text-slate-500 italic">No image file found</span>
                )}
                {receiptReviewData.payment.screenshotUrl && (
                  <span className="absolute bottom-2 right-2 bg-slate-900/80 text-[9px] text-slate-400 px-1.5 py-0.5 rounded pointer-events-none uppercase font-bold tracking-wider z-20">
                    {isImageZoomed ? 'Click to minimize' : 'Click to zoom'}
                  </span>
                )}
              </div>

              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-850 text-xs text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>Assigned Monthly Rent:</span>
                  <span className="font-mono font-bold text-slate-200">₹{receiptReviewData.payment.amount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tenant Phone:</span>
                  <span className="font-mono">{receiptReviewData.tenant.phone}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button 
                  onClick={() => handleRejectPayment(receiptReviewData.payment.id || receiptReviewData.payment._id, receiptReviewData.tenant.name)}
                  className="bg-rose-600/10 hover:bg-rose-600/20 text-rose-500 border border-rose-500/20 font-bold py-2.5 rounded-xl text-xs transition-colors cursor-pointer text-center"
                >
                  Reject Receipt
                </button>
                <button 
                  onClick={() => handleApprovePayment(receiptReviewData.payment.id || receiptReviewData.payment._id, receiptReviewData.payment.amount, receiptReviewData.tenant.name)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs transition-colors cursor-pointer text-center shadow-lg shadow-emerald-500/10"
                >
                  Approve & Mark Paid
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PG MODAL */}
      {showPgModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 relative">
            <button onClick={() => setShowPgModal(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300"><X size={18} /></button>
            <h3 className="text-base font-bold text-white mb-4">Add PG Property</h3>
            <form onSubmit={handleAddPg} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Property Name</label>
                <input type="text" value={newPg.name} onChange={(e) => setNewPg(prev => ({ ...prev, name: e.target.value }))} required placeholder="e.g. Green Nest PG" className="glass-input text-sm" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Address Location</label>
                <input type="text" value={newPg.address} onChange={(e) => setNewPg(prev => ({ ...prev, address: e.target.value }))} required placeholder="Address details" className="glass-input text-sm" />
              </div>
              <button type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2.5 rounded-xl text-xs cursor-pointer">Save Property</button>
            </form>
          </div>
        </div>
      )}

      {/* ROOM MODAL */}
      {showRoomModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 relative">
            <button onClick={() => setShowRoomModal(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300"><X size={18} /></button>
            <h3 className="text-base font-bold text-white mb-4">Configure New Room</h3>
            <form onSubmit={handleAddRoom} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Select PG</label>
                <select value={newRoom.pgId} onChange={(e) => setNewRoom(prev => ({ ...prev, pgId: e.target.value }))} required className="glass-input text-sm cursor-pointer">
                  {pgs.map(pg => <option key={pg.id || pg._id} value={pg.id || pg._id}>{pg.name}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Room Number</label>
                <input type="text" value={newRoom.roomNumber} onChange={(e) => setNewRoom(prev => ({ ...prev, roomNumber: e.target.value }))} required placeholder="e.g. 101" className="glass-input text-sm" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Capacity (Beds)</label>
                <input type="number" min="1" max="10" value={newRoom.capacity} onChange={(e) => setNewRoom(prev => ({ ...prev, capacity: e.target.value }))} required placeholder="e.g. 2" className="glass-input text-sm" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">Rent (per Bed in ₹)</label>
                <input type="number" value={newRoom.rent} onChange={(e) => setNewRoom(prev => ({ ...prev, rent: e.target.value }))} required placeholder="e.g. 8000" className="glass-input text-sm" />
              </div>
              <button type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2.5 rounded-xl text-xs cursor-pointer">Save Room</button>
            </form>
          </div>
        </div>
      )}

      {/* TENANT MODAL */}
      {showTenantModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-xl p-6 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setShowTenantModal(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300"><X size={18} /></button>
            <h3 className="text-base font-bold text-white mb-4">Register Tenant</h3>
            <form onSubmit={handleAddTenant} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Full Name</label>
                  <input type="text" value={newTenant.name} onChange={(e) => setNewTenant(prev => ({ ...prev, name: e.target.value }))} required placeholder="Amit Kumar" className="glass-input text-sm" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Contact Number</label>
                  <input type="text" value={newTenant.phone} onChange={(e) => setNewTenant(prev => ({ ...prev, phone: e.target.value }))} required maxLength="10" placeholder="10-digit number" className="glass-input text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Aadhaar (Optional)</label>
                  <input type="text" value={newTenant.aadhaar} onChange={(e) => setNewTenant(prev => ({ ...prev, aadhaar: e.target.value }))} placeholder="Aadhaar number" className="glass-input text-sm" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Joining Date</label>
                  <input type="date" value={newTenant.joiningDate} onChange={(e) => setNewTenant(prev => ({ ...prev, joiningDate: e.target.value }))} required className="glass-input text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">PG Property</label>
                  <select value={newTenant.pgId} onChange={(e) => setNewTenant(prev => ({ ...prev, pgId: e.target.value }))} required className="glass-input text-sm cursor-pointer">
                    {pgs.map(pg => <option key={pg.id || pg._id} value={pg.id || pg._id}>{pg.name}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Room Assignment</label>
                  <select value={newTenant.roomId} onChange={(e) => handleTenantRoomChange(e.target.value)} required className="glass-input text-sm cursor-pointer">
                    <option value="">-- Choose Available Room --</option>
                    {rooms.filter(r => r.pgId.toString() === newTenant.pgId.toString() && r.occupied < r.capacity).map(r => (
                      <option key={r.id || r._id} value={r.id || r._id}>Room {r.roomNumber} (Available: {r.capacity - r.occupied})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Rent Amount (₹)</label>
                  <input type="number" value={newTenant.rentAmount} onChange={(e) => setNewTenant(prev => ({ ...prev, rentAmount: e.target.value }))} required className="glass-input text-sm" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">Security Deposit (₹)</label>
                  <input type="number" value={newTenant.deposit} onChange={(e) => setNewTenant(prev => ({ ...prev, deposit: e.target.value }))} required className="glass-input text-sm" />
                </div>
              </div>
              <button type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2.5 rounded-xl text-xs cursor-pointer">Complete Registration</button>
            </form>
          </div>
        </div>
      )}

      {/* PAYMENT HISTORY MODAL */}
      {showPaymentHistoryModal && selectedTenantForHistory && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 relative">
            <button onClick={() => setShowPaymentHistoryModal(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300"><X size={18} /></button>
            <h3 className="text-base font-bold text-white mb-1">Payment History</h3>
            <p className="text-xs text-slate-400 mb-4">{selectedTenantForHistory.name}</p>
            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {payments
                .filter(p => p.tenantId.toString() === (selectedTenantForHistory.id || selectedTenantForHistory._id).toString())
                .map(p => (
                  <div key={p.id || p._id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-200">{p.month}</span>
                      <p className="text-[10px] text-slate-500">Paid: {p.paymentDate || 'Pending'}</p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      p.status === 'Paid' ? 'bg-emerald-500/10 text-emerald-400' : p.status === 'Under Review' ? 'bg-amber-500/10 text-amber-400 animate-pulse' : 'bg-rose-500/10 text-rose-400'
                    }`}>{p.status}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* INVOICE MODAL */}
      {showInvoiceModal && invoiceData && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-8 relative" id="printable-invoice">
            <button onClick={() => setShowInvoiceModal(false)} className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 no-print"><X size={18} /></button>
            <div className="space-y-6">
              <div className="flex justify-between border-b border-slate-800 pb-4">
                <div>
                  <h4 className="text-lg font-bold text-white glow-text">PGFlow Invoice</h4>
                  <p className="text-xs text-slate-400">{invoiceData.pg?.name}</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-brand-400 block uppercase">Paid cleared bill</span>
                  <span className="text-xs text-slate-450 block mt-1">Invoice #: INV-{invoiceData.payment.id?.substring(0,6)}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 text-xs text-slate-300">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 block">BILLED TO:</span>
                  <span className="font-bold text-white block mt-0.5">{invoiceData.tenant.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-500 block">ROOM:</span>
                  <span className="font-bold text-white block mt-0.5">Room #{roomMap.get(invoiceData.tenant.roomId.toString())?.roomNumber}</span>
                </div>
              </div>
              <div className="border border-slate-800 rounded-xl overflow-hidden text-xs">
                <div className="grid grid-cols-3 bg-slate-900/60 p-3 font-bold text-slate-400">
                  <span>Description</span>
                  <span className="text-center">Billing Month</span>
                  <span className="text-right">Amount</span>
                </div>
                <div className="grid grid-cols-3 p-3 text-slate-200 border-t border-slate-850">
                  <span>Monthly PG Bed Rent Charge</span>
                  <span className="text-center">{invoiceData.payment.month}</span>
                  <span className="text-right font-mono font-bold">₹{invoiceData.payment.amount}</span>
                </div>
              </div>
              <div className="flex justify-between items-center text-sm font-extrabold border-t border-slate-800 pt-4 text-white">
                <span>TOTAL REVENUE COLLECTED:</span>
                <span className="text-emerald-400 font-mono text-base">₹{invoiceData.payment.amount}</span>
              </div>
              <button onClick={() => window.print()} className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-2 rounded-xl text-xs cursor-pointer text-center no-print">Print / Save PDF</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
