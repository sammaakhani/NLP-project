
import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Trash2, Plus, FileText, AlertCircle, ShieldAlert, Key, Lock, Activity, Library, Database, Layers, Search, Eye } from 'lucide-react';
import { AppState, Message, MessageRole, Document } from './types';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';

// API Configuration for Local Python Backend
const API_BASE = 'http://localhost:8000';

const INITIAL_DOCS: Document[] = [
  {
    id: 'doc-1',
    title: 'IQRA UNIVERSITY FAQ 2025',
    content: `GENERAL POLICY & ADMISSIONS POLICY 2025
    
    Announcement: Admission campaigns are officially announced through the University’s website and social media platforms.
    
    Equal Opportunity: Applications are considered without discrimination on the basis of race, gender, age, religion, marital status, physical disability, or national origin.
    
    Merit-Based Selection: Admissions at Iqra University are strictly merit-based. Applicants must:
    1. Pass the admission test.
    2. Appear in and qualify the interview.
    3. Meet the eligibility criteria of the respective program.
    4. Submit all required credentials, which will be carefully reviewed.
    
    Application Submission: All admission documents must be uploaded through the online admission portal: iqra.edu.pk.
    
    Policy Rights: The University reserves the right to revise its admission policy at any time without prior notice.
    
    ADMISSIONS TIMELINE:
    Admissions in offered programs are announced two months prior to the commencement of classes:
    - Spring Semester (March to June): Admission starts in November.
    - Summer Semester (July to September): Admission starts in April.
    - Fall Semester (October to February): Admission starts in August.`,
    uploadDate: Date.now() - 86400000,
    chunkCount: 12
  }
];

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('chat');
  const [state, setState] = useState<AppState>({
    messages: [],
    documents: INITIAL_DOCS,
    isThinking: false,
    logs: [`[${new Date().toLocaleTimeString()}] System initializing in API-independent mode...`],
    cache: {}
  });

  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocContent, setNewDocContent] = useState('');

  const addLog = (message: string) => {
    setState(prev => ({
      ...prev,
      logs: [`[${new Date().toLocaleTimeString()}] ${message}`, ...prev.logs.slice(0, 49)]
    }));
  };

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/health`);
        if (res.ok) {
          const data = await res.json();
          addLog(`Server Status: ONLINE`);
          addLog(`LLM Engine: ${data.llm} running on ${data.device}`);
          addLog(`Embeddings: ${data.embeddings}`);
          
          // Sync initial docs to backend
          for (const doc of state.documents) {
            await syncDocument(doc);
          }
        }
      } catch (e) {
        addLog("CRITICAL: Python Backend Offline. Please run 'python main.py' to enable local RAG.");
      }
    };
    checkBackend();
  }, []);

  const syncDocument = async (doc: Document) => {
    try {
      const res = await fetch(`${API_BASE}/api/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: doc.id, title: doc.title, content: doc.content })
      });
      const data = await res.json();
      addLog(`Indexed: "${doc.title}" (${data.chunks} vector segments).`);
      return data.chunks;
    } catch (e) {
      addLog(`Index Error for ${doc.title}`);
      return 0;
    }
  };

  const handleSendMessage = async (text: string) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      role: MessageRole.USER,
      content: text,
      timestamp: Date.now()
    };

    setState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      isThinking: true
    }));

    addLog(`Local Search & Gen Request: "${text.slice(0, 20)}..."`);

    try {
      const response = await fetch(`${API_BASE}/api/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text })
      });

      if (!response.ok) {
         const errData = await response.json();
         throw new Error(errData.detail || "Server error");
      }

      const data = await response.json();

      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: MessageRole.ASSISTANT,
        content: data.answer,
        timestamp: Date.now(),
        sources: data.sources,
        confidence: data.confidence
      };

      setState(prev => ({
        ...prev,
        messages: [...prev.messages, botMessage],
        isThinking: false
      }));
      
      addLog(`Response generated via local LLM. Match Score: ${Math.round(data.confidence * 100)}%`);

    } catch (error: any) {
      addLog(`Inference Error: ${error.message}`);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: MessageRole.ASSISTANT,
        content: `Error: ${error.message}. Ensure the local Python server is running with the required model weights.`,
        timestamp: Date.now()
      };
      setState(prev => ({ ...prev, messages: [...prev.messages, errorMessage], isThinking: false }));
    }
  };

  const handleAddDocument = async () => {
    if (!newDocTitle.trim() || !newDocContent.trim()) return;
    
    const newDoc: Document = {
      id: `doc-${Date.now()}`,
      title: newDocTitle,
      content: newDocContent,
      uploadDate: Date.now(),
      chunkCount: 0
    };

    setState(prev => ({
      ...prev,
      documents: [...prev.documents, newDoc]
    }));

    addLog(`Syncing to Local Index: "${newDocTitle}"...`);
    const chunks = await syncDocument(newDoc);
    
    setState(prev => ({
      ...prev,
      documents: prev.documents.map(d => d.id === newDoc.id ? { ...d, chunkCount: chunks } : d)
    }));

    setNewDocTitle('');
    setNewDocContent('');
  };

  const handleDeleteDocument = (id: string) => {
    setState(prev => ({
      ...prev,
      documents: prev.documents.filter(d => d.id !== id)
    }));
    addLog(`Purged from UI. (Vector index on server persists until restart).`);
  };

  const totalChars = state.documents.reduce((acc, doc) => acc + doc.content.length, 0);
  const totalChunks = state.documents.reduce((acc, doc) => acc + (doc.chunkCount || 0), 0);

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        docCount={state.documents.length} 
      />

      <main className="flex-1 flex flex-col min-w-0 h-full p-6">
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
            <header className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold text-slate-800">Local Knowledge Index</h2>
                <p className="text-slate-500 text-sm">Managing resources indexed on your local Python server.</p>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 text-[10px] font-bold uppercase">
                Privacy Mode: Active
              </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-900 rounded-xl p-4 text-white shadow-lg flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase opacity-80 mb-1">Local Repository</p>
                  <p className="text-2xl font-bold">{state.documents.length} Items</p>
                </div>
                <Library size={32} className="opacity-40" />
              </div>
              <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Vector Segments</p>
                  <p className="text-2xl font-bold text-slate-800">{totalChunks}</p>
                </div>
                <Layers size={32} className="text-slate-100" />
              </div>
              <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">On-Device Volume</p>
                  <p className="text-2xl font-bold text-slate-800">{(totalChars / 1024).toFixed(1)} KB</p>
                </div>
                <Activity size={32} className="text-slate-100" />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 overflow-hidden">
              <div className="lg:col-span-2 overflow-y-auto space-y-4 pr-2 chat-scrollbar">
                {state.documents.length === 0 ? (
                  <div className="bg-white border-2 border-dashed border-slate-200 rounded-2xl h-64 flex flex-col items-center justify-center text-slate-400">
                    <Database size={48} className="mb-4 opacity-20" />
                    <p className="font-medium">No knowledge indexed yet.</p>
                  </div>
                ) : (
                  state.documents.map(doc => (
                    <div key={doc.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-200 transition-all group">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-slate-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-50 transition-colors">
                            <FileText size={24} />
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-800 text-lg">{doc.title}</h3>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[11px] font-medium text-slate-400">Synced {new Date(doc.uploadDate).toLocaleDateString()}</span>
                              <span className="text-slate-200">•</span>
                              <span className="text-[11px] font-bold text-emerald-500 uppercase tracking-tighter">Zero-API Secure</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => handleDeleteDocument(doc.id)} className="p-2 text-slate-400 hover:text-red-500 transition-colors">
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                      
                      <div className="bg-slate-50/50 rounded-xl p-4 border border-slate-100 mb-4">
                        <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed italic">
                          "{doc.content}"
                        </p>
                      </div>

                      <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        <span>Chunks: {doc.chunkCount || 0}</span>
                        <span className="text-emerald-500">Searchable Offline</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-fit sticky top-0">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600/10 text-indigo-600 flex items-center justify-center">
                    <Plus size={20} />
                  </div>
                  <h3 className="font-bold text-slate-800">Local Ingestion</h3>
                </div>
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase ml-1">Document Title</label>
                    <input 
                      type="text" 
                      value={newDocTitle}
                      onChange={(e) => setNewDocTitle(e.target.value)}
                      placeholder="e.g. Admission Criteria"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 uppercase ml-1">Content</label>
                    <textarea 
                      rows={8}
                      value={newDocContent}
                      onChange={(e) => setNewDocContent(e.target.value)}
                      placeholder="Paste text for local processing..."
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-sm resize-none"
                    />
                  </div>
                  <button 
                    onClick={handleAddDocument}
                    className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg active:scale-[0.98]"
                  >
                    Ingest to Local LLM
                  </button>
                  <p className="text-[10px] text-center text-slate-400 px-4 mt-2">
                    Processed by sentence-transformers & stored in RAM.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="flex-1 flex flex-col gap-6 overflow-hidden">
             <header>
              <h2 className="text-2xl font-bold text-slate-800">Inference Terminal</h2>
              <p className="text-slate-500 text-sm">Monitoring local RAG pipeline and CPU generation events.</p>
            </header>
            <div className="flex-1 bg-slate-900 rounded-2xl p-6 font-mono text-xs overflow-y-auto chat-scrollbar text-slate-400">
              {state.logs.map((log, i) => (
                <div key={i} className="mb-2">
                  <span className="text-indigo-400">➜</span> {log}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-8 overflow-y-auto pr-2 chat-scrollbar">
            <h2 className="text-2xl font-bold text-slate-800">Hardware Performance</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {[
                { label: 'Local Queries', value: state.messages.length.toString(), color: 'bg-indigo-600', icon: Activity },
                { label: 'Indexed Assets', value: `${state.documents.length}`, color: 'bg-emerald-500', icon: Library },
                { label: 'CPU Usage', value: 'Low', color: 'bg-amber-500', icon: AlertCircle },
                { label: 'API Calls', value: '0', color: 'bg-red-600', icon: Lock },
              ].map((stat, i) => (
                <div key={i} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl ${stat.color} flex items-center justify-center text-white shadow-lg`}>
                    <stat.icon size={24} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase">{stat.label}</p>
                    <p className="text-xl font-bold text-slate-800">{stat.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
