
import React, { useState, useEffect, useMemo } from 'react';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import ReceiptForm from './components/ReceiptForm';
import ReceiptPrintView from './components/ReceiptPrintView';
import ClientManagement from './components/ClientManagement';
import SupplierManagement from './components/SupplierManagement';
import UserManagement from './components/UserManagement';
import Settings from './components/Settings';
import Login from './components/Login';
import { Receipt, Client, Supplier, User, AppState, AppSettings } from './types';
import { formatCurrency, formatDate } from './utils/helpers';
import { supabase } from './services/supabase';
import { Session } from '@supabase/supabase-js';

const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const [state, setState] = useState<AppState>({
    receipts: [],
    clients: [],
    suppliers: [],
    users: [],
    currentUser: null,
    companyLogo: undefined,
    settings: {
      defaultIssuerName: 'Empresa Principal Ltda',
      defaultIssuerDocument: '00.000.000/0001-00',
      defaultLocation: 'São Paulo, SP'
    },
    currentReceipt: null,
    view: 'dashboard'
  });

  const [printReceipt, setPrintReceipt] = useState<Receipt | null>(null);
  const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null);
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');

  // Inicialização e Auth Listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchData(session.user.id);
      else setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        fetchData(session.user.id);
      } else {
        setState(prev => ({ ...prev, currentUser: null, receipts: [], clients: [], suppliers: [] }));
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchData = async (userId: string) => {
    setLoading(true);
    try {
      // 1. Fetch Profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      const currentUser: User = profile ? {
        id: profile.id,
        name: profile.name,
        email: session?.user.email || '',
        role: profile.role as any,
        active: profile.active,
        avatar: profile.avatar_url
      } : {
        id: userId,
        name: session?.user.user_metadata.name || 'Usuário',
        email: session?.user.email || '',
        role: 'operator',
        active: true
      };

      // 2. Fetch Data in parallel
      const [receiptsRes, clientsRes, suppliersRes, profilesRes] = await Promise.all([
        supabase.from('receipts').select('*').order('created_at', { ascending: false }),
        supabase.from('clients').select('*').order('name'),
        supabase.from('suppliers').select('*').order('name'),
        supabase.from('profiles').select('*').order('name')
      ]);

      setState(prev => ({
        ...prev,
        currentUser,
        settings: profile?.settings || prev.settings,
        receipts: receiptsRes.data?.map(mapReceiptFromDB) || [],
        clients: clientsRes.data?.map(mapClientFromDB) || [],
        suppliers: suppliersRes.data?.map(mapSupplierFromDB) || [],
        users: profilesRes.data?.map(p => ({
          id: p.id,
          name: p.name,
          email: '', // Per SP, email is only in auth.users, we might need a workaround or just show names
          role: p.role as any,
          active: p.active,
          avatar: p.avatar_url
        })) || [],
        view: prev.view === 'dashboard' ? 'dashboard' : prev.view // Maintain view if possible
      }));

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Mappers (DB SnakeCase to App CamelCase)
  const mapReceiptFromDB = (r: any): Receipt => ({
    id: r.id,
    receiptNumber: r.receipt_number,
    date: r.date,
    amount: r.amount,
    payerName: r.payer_name,
    payerDocument: r.payer_document,
    receiverName: r.receiver_name,
    receiverDocument: r.receiver_document,
    description: r.description,
    detailedInfo: r.detailed_info,
    category: r.category,
    paymentMethod: r.payment_method as any,
    location: r.location,
    createdAt: new Date(r.created_at).getTime()
  });

  const mapClientFromDB = (c: any): Client => ({
    id: c.id,
    name: c.name,
    document: c.document,
    email: c.email,
    phone: c.phone,
    address: c.address,
    createdAt: new Date(c.created_at).getTime()
  });

  const mapSupplierFromDB = (s: any): Supplier => ({
    id: s.id,
    name: s.name,
    document: s.document,
    email: s.email,
    phone: s.phone,
    address: s.address,
    category: s.category,
    createdAt: new Date(s.created_at).getTime()
  });

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const saveReceipt = async (receipt: Receipt) => {
    if (!state.currentUser) return;

    try {
      const dbReceipt = {
        user_id: state.currentUser.id,
        date: receipt.date,
        amount: receipt.amount,
        payer_name: receipt.payerName,
        payer_document: receipt.payerDocument,
        receiver_name: receipt.receiverName,
        receiver_document: receipt.receiverDocument,
        description: receipt.description,
        detailed_info: receipt.detailedInfo,
        category: receipt.category,
        payment_method: receipt.paymentMethod,
        location: receipt.location
      };

      if (editingReceipt) {
        const { error } = await supabase
          .from('receipts')
          .update(dbReceipt)
          .eq('id', editingReceipt.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('receipts')
          .insert(dbReceipt);

        if (error) throw error;
      }

      await fetchData(state.currentUser.id);
      setEditingReceipt(null);
      setState(prev => ({ ...prev, view: 'list' }));

    } catch (error) {
      console.error('Error saving receipt:', error);
      alert('Erro ao salvar recibo.');
    }
  };

  const deleteReceipt = async (id: string) => {
    if (confirm('Tem certeza que deseja excluir este recibo?')) {
      try {
        const { error } = await supabase.from('receipts').delete().eq('id', id);
        if (error) throw error;

        setState(prev => ({
          ...prev,
          receipts: prev.receipts.filter(r => r.id !== id)
        }));
      } catch (error) {
        console.error('Error deleting receipt:', error);
        alert('Erro ao excluir recibo.');
      }
    }
  };

  const filteredReceipts = useMemo(() => {
    return state.receipts.filter(receipt => {
      const receiptDate = receipt.date;
      if (filterStartDate && receiptDate < filterStartDate) return false;
      if (filterEndDate && receiptDate > filterEndDate) return false;
      return true;
    });
  }, [state.receipts, filterStartDate, filterEndDate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  // Se não estiver logado, mostra Login
  if (!session || !state.currentUser) {
    return <Login onLogin={() => { }} onRegister={() => { }} />;
  }

  const renderContent = () => {
    switch (state.view) {
      case 'dashboard':
        return <Dashboard receipts={state.receipts} />;
      case 'create':
        return (
          <ReceiptForm
            onSave={saveReceipt}
            clients={state.clients}
            suppliers={state.suppliers}
            settings={state.settings}
            initialData={editingReceipt || undefined}
            lastReceiptNumber={state.receipts.length > 0 ? Math.max(...state.receipts.map(r => r.receiptNumber)) : 0}
          />
        );
      case 'clients':
        return <ClientManagement
          clients={state.clients}
          onAdd={async (c) => {
            // Implementação rápida para ClientManagement
            // Idealmente mover lógica para dentro do componente ou passar func async
            const { error } = await supabase.from('clients').insert({
              name: c.name, document: c.document, email: c.email, phone: c.phone, address: c.address, user_id: state.currentUser?.id
            });
            if (!error) fetchData(state.currentUser!.id);
          }}
          onDelete={async (id) => {
            await supabase.from('clients').delete().eq('id', id);
            fetchData(state.currentUser!.id);
          }}
        />;
      case 'suppliers':
        return <SupplierManagement
          suppliers={state.suppliers}
          onAdd={async (s) => {
            const { error } = await supabase.from('suppliers').insert({
              name: s.name, document: s.document, email: s.email, phone: s.phone, address: s.address, category: s.category, user_id: state.currentUser?.id
            });
            if (!error) fetchData(state.currentUser!.id);
          }}
          onDelete={async (id) => {
            await supabase.from('suppliers').delete().eq('id', id);
            fetchData(state.currentUser!.id);
          }}
        />;
      case 'users':
        return (
          <UserManagement
            users={state.users}
            onAdd={(u) => { alert('Para adicionar novos usuários, utilize o fluxo de Registro do sistema.'); }}
            onUpdate={(u) => { }}
            onDelete={async (id) => {
              if (confirm('Remover acesso deste usuário?')) {
                await supabase.from('profiles').delete().eq('id', id);
                fetchData(state.currentUser!.id);
              }
            }}
          />
        );
      case 'settings':
        return (
          <Settings
            settings={state.settings}
            onUpdate={async (ns) => {
              if (state.currentUser) {
                const { error } = await supabase.from('profiles').update({ settings: ns }).eq('id', state.currentUser.id);
                if (!error) setState(prev => ({ ...prev, settings: ns }));
                else alert('Erro ao salvar configurações.');
              }
            }}
            onImport={(data) => { }} // Import local desabilitado ou precisa ser adaptado
            onClearAll={() => { }} // Desabilitado
            appState={state}
          />
        );
      case 'list':
        return (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 no-print flex flex-col md:flex-row gap-4 items-end">
              <div className="flex-1 grid grid-cols-2 gap-4 w-full">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Data Início</label>
                  <input type="date" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 border border-transparent focus:border-emerald-500 outline-none text-sm font-medium" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Data Fim</label>
                  <input type="date" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 border border-transparent focus:border-emerald-500 outline-none text-sm font-medium" />
                </div>
              </div>
              <div className="flex space-x-2 w-full md:w-auto">
                <button onClick={() => { setFilterStartDate(''); setFilterEndDate(''); }} className="flex-1 md:flex-none px-6 py-2.5 text-sm font-bold text-slate-500 hover:text-slate-800 transition-colors">Limpar</button>
                <button onClick={() => setState(p => ({ ...p, view: 'create' }))} className="flex-1 md:flex-none px-8 py-2.5 bg-emerald-600 text-white rounded-2xl text-sm font-bold shadow-lg shadow-emerald-500/20 hover:bg-emerald-700">+ Novo Recibo</button>
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100">
                      <th className="p-6 font-bold text-slate-400 text-xs uppercase tracking-widest">Recibo</th>
                      <th className="p-6 font-bold text-slate-400 text-xs uppercase tracking-widest">Pagador</th>
                      <th className="p-6 font-bold text-slate-400 text-xs uppercase tracking-widest">Data / Categoria</th>
                      <th className="p-6 font-bold text-slate-400 text-xs uppercase tracking-widest text-right">Valor</th>
                      <th className="p-6 font-bold text-slate-400 text-xs uppercase tracking-widest text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReceipts.map(r => (
                      <tr key={r.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="p-6">
                          <span className="font-black text-slate-800 text-sm">#{String(r.receiptNumber).padStart(4, '0')}</span>
                        </td>
                        <td className="p-6">
                          <div className="font-bold text-slate-800">{r.payerName}</div>
                        </td>
                        <td className="p-6">
                          <div className="text-sm font-medium text-slate-600">{formatDate(r.date)}</div>
                          <div className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">{r.category}</div>
                        </td>
                        <td className="p-6 text-right">
                          <div className="font-black text-slate-800">{formatCurrency(r.amount)}</div>
                        </td>
                        <td className="p-6">
                          <div className="flex justify-center space-x-2">
                            <button onClick={() => setPrintReceipt(r)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-xl transition-all" title="Ver / Imprimir">👁️</button>
                            <button onClick={() => { setEditingReceipt(r); setState(p => ({ ...p, view: 'create' })); }} className="p-2 text-amber-500 hover:bg-amber-50 rounded-xl transition-all" title="Editar">✏️</button>
                            <button onClick={() => deleteReceipt(r.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all" title="Excluir">🗑️</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      default:
        return <Dashboard receipts={state.receipts} />;
    }
  };

  return (
    <Layout
      activeView={state.view}
      setView={(v) => setState(prev => ({ ...prev, view: v }))}
      currentUser={state.currentUser}
      onLogout={handleLogout}
      companyLogo={state.companyLogo}
      onLogoUpload={(logo) => setState(prev => ({ ...prev, companyLogo: logo }))}
      isEditing={!!editingReceipt}
    >
      {renderContent()}
      {printReceipt && <ReceiptPrintView receipt={printReceipt} onClose={() => setPrintReceipt(null)} companyLogo={state.companyLogo} />}
    </Layout>
  );
};

export default App;
