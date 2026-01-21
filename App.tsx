
import React, { useState, useEffect, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Trash2, Plus, FileText, AlertCircle, ShieldAlert, Key, Lock, Activity, Library, Database, Layers, Search, Eye, Wifi, WifiOff, RefreshCcw, Download } from 'lucide-react';
import { AppState, Message, MessageRole, Document } from './types';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';

const API_BASE = 'http://localhost:8000';

const INITIAL_DOCS: Document[] = [
  {
    id: 'doc-1',
    title: 'IQRA UNIVERSITY FAQ 2025',
    content: `GENERAL POLICY & ADMISSIONS POLICY 2025. Admissions are strictly merit-based. Applicants must pass the admission test and qualify the interview. All documents must be uploaded through the online portal: iqra.edu.pk.`,
    uploadDate: Date.now() - 86400000,
    chunkCount: 12
  }
];

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('chat');
  const [backendStatus, setBackendStatus] = useState<'offline' | 'loading' | 'online'>('offline');
  const [state, setState] = useState<AppState>({
    messages: [],
    documents: INITIAL_DOCS,
    isThinking: false,
    logs: [`[${new Date().toLocaleTimeString()}] UI Started. Waiting for Python server...`],
    cache: {}
  });

  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocContent, setNewDocContent] = useState('');

  const addLog = useCallback((message: string) => {
    setState(prev => ({
      ...prev,
      logs: [`[${new Date().toLocaleTimeString()}] ${message}`, ...prev.logs.slice(0, 49)]
    }));
  }, []);

  const syncDocument = async (doc: Document) => {
    try {
      const res = await fetch(`${API_BASE}/api/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: doc.id, title: doc.title, content: doc.content })
      });
      if (res.ok) {
        const data = await res.json();
        addLog(`Backend Sync: Indexed "${doc.title}"`);
        return data.chunks;
      }
    } catch (e) {}
    return 0;
  };

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) {
        const data = await res.json();
        if (data.ready) {
          if (backendStatus !== 'online') {
            setBackendStatus('online');
            addLog(`System Status: FULLY OPERATIONAL (Local CPU Mode)`);
            for (const doc of state.documents) await syncDocument(doc);
          }
        } else {
          setBackendStatus('loading');
          if (backendStatus !== 'loading') addLog(`Server Linked: Downloading local model weights...`);
        }
      } else {
        setBackendStatus('offline');
      }
    } catch (e) {
      setBackendStatus('offline');
    }
  }, [backendStatus, state.documents, addLog]);

  useEffect(() => {
    checkHealth();
    const interval = setInterval(() => checkHealth(), 4000);
    return () => clearInterval(interval);
  }, [checkHealth]);

  const handleSendMessage = async (text: string) => {
    if (backendStatus !== 'online') {
      addLog(`Action Blocked: LLM is ${backendStatus}. Please wait.`);
      return;
    }

    const userMsg: Message = { id: Date.now().toString(), role: MessageRole.USER, content: text, timestamp: Date.now() };
    setState(prev => ({ ...prev, messages: [...prev.messages, userMsg], isThinking: true }));

    try {
      const res = await fetch(`${API_BASE}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text })
      });
      const data = await res.json();
      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: MessageRole.ASSISTANT,
        content: data.answer,
        timestamp: Date.now(),
        sources: data.sources,
        confidence: data.confidence
      };
      setState(prev => ({ ...prev, messages: [...prev.messages, botMsg], isThinking: false }));
      if (data.cached) addLog("Performance: Result retrieved from local cache.");
    } catch (e: any) {
      addLog(`Error: ${e.message}`);
      setState(prev => ({ ...prev, isThinking: false }));
    }
  };

  const handleAddDocument = async () => {
    if (!newDocTitle.trim() || !newDocContent.trim()) return;
    const newDoc: Document = { id: `doc-${Date.now()}`, title: newDocTitle, content: newDocContent, uploadDate: Date.now(), chunkCount: 0 };
    setState(prev => ({ ...prev, documents: [...prev.documents, newDoc] }));
    const chunks = await syncDocument(newDoc);
    setState(prev => ({ ...prev, documents: prev.documents.map(d => d.id === newDoc.id ? { ...d, chunkCount: chunks } : d) }));
    setNewDocTitle(''); setNewDocContent('');
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden">
      <div className="flex flex-col w-64 bg-slate-900">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} docCount={state.documents.length} />
        
        <div className="px-4 py-4 bg-slate-800/50 mt-auto border-t border-slate-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Local Node</span>
            <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full ${
              backendStatus === 'online' ? 'bg-emerald-500/10 text-emerald-400' : 
              backendStatus === 'loading' ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'
            }`}>
              {backendStatus === 'online' ? <Wifi size={10} /> : backendStatus === 'loading' ? <Download size={10} className="animate-bounce" /> : <WifiOff size={10} />}
              <span className="text-[9px] font-bold uppercase">{backendStatus}</span>
            </div>
          </div>
          {backendStatus === 'offline' && <p className="text-[9px] text-slate-500">Run 'python main.py' to start.</p>}
          {backendStatus === 'loading' && <p className="text-[9px] text-amber-500/70">Downloading weights (2.5GB)...</p>}
        </div>
      </div>

      <main className="flex-1 flex flex-col h-full p-6 overflow-hidden">
        {activeTab === 'chat' && (
          <ChatWindow 
            messages={state.messages} 
            isThinking={state.isThinking} 
            onSendMessage={handleSendMessage}
            activeDocs={state.documents}
          />
        )}

        {activeTab === 'docs' && (
          <div className="flex-1 flex flex-col gap-6 overflow-hidden">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold">Knowledge Base</h2>
                <p className="text-slate-500 text-sm">Indexed locally on your CPU.</p>
              </div>
              <button onClick={() => checkHealth()} className="p-2 bg-white border border-slate-200 rounded-lg"><RefreshCcw size={18} /></button>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 overflow-hidden">
              <div className="lg:col-span-2 overflow-y-auto space-y-4 pr-2 chat-scrollbar">
                {state.documents.map(doc => (
                  <div key={doc.id} className="bg-white p-5 rounded-2xl border border-slate-200">
                    <div className="flex justify-between mb-4">
                      <h3 className="font-bold text-slate-800">{doc.title}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${doc.chunkCount > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
                        {doc.chunkCount > 0 ? 'SYNCED' : 'PENDING'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 italic line-clamp-2">"{doc.content}"</p>
                  </div>
                ))}
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 h-fit">
                <h3 className="font-bold mb-4">Add Asset</h3>
                <input type="text" placeholder="Title" value={newDocTitle} onChange={e => setNewDocTitle(e.target.value)} className="w-full mb-3 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm" />
                <textarea rows={6} placeholder="Content..." value={newDocContent} onChange={e => setNewDocContent(e.target.value)} className="w-full mb-4 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm resize-none" />
                <button onClick={handleAddDocument} disabled={backendStatus !== 'online'} className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold disabled:opacity-50">Sync Locally</button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="flex-1 flex flex-col gap-4 overflow-hidden">
            <h2 className="text-2xl font-bold">System Logs</h2>
            <div className="flex-1 bg-slate-900 rounded-2xl p-6 font-mono text-xs overflow-y-auto chat-scrollbar text-indigo-300">
              {state.logs.map((log, i) => <div key={i} className="mb-1">{log}</div>)}
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Performance</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <p className="text-xs font-bold text-slate-400 uppercase mb-2">Backend</p>
                <p className={`text-xl font-bold ${backendStatus === 'online' ? 'text-emerald-500' : 'text-amber-500'}`}>{backendStatus.toUpperCase()}</p>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <p className="text-xs font-bold text-slate-400 uppercase mb-2">Queries</p>
                <p className="text-xl font-bold">{state.messages.filter(m => m.role === MessageRole.USER).length}</p>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <p className="text-xs font-bold text-slate-400 uppercase mb-2">API Usage</p>
                <p className="text-xl font-bold">0% (Safe)</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
