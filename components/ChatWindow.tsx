
import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, Bot, User, Loader2, Info, ChevronDown, CheckCircle, 
  Database, ChevronRight, FileText, Search, ExternalLink, 
  Library, Layers, X, BookOpen, Clock, Hash
} from 'lucide-react';
import { Message, MessageRole, Source, Document } from '../types';

interface ChatWindowProps {
  messages: Message[];
  isThinking: boolean;
  onSendMessage: (text: string) => void;
  activeDocs: Document[];
}

const ChatWindow: React.FC<ChatWindowProps> = ({ messages, isThinking, onSendMessage, activeDocs }) => {
  const [input, setInput] = useState('');
  const [showSources, setShowSources] = useState(false);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isThinking]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isThinking) {
      onSendMessage(input.trim());
      setInput('');
    }
  };

  return (
    <div className="flex h-full bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative">
      
      {/* Master Document Viewer Modal */}
      {isViewerOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-10 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-5xl h-full max-h-[85vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-100">
                  <BookOpen size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Master Document Repository</h2>
                  <p className="text-sm text-slate-500 font-medium">Viewing {activeDocs.length} local knowledge resources</p>
                </div>
              </div>
              <button 
                onClick={() => setIsViewerOpen(false)}
                className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all flex items-center justify-center"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-8 space-y-12 chat-scrollbar bg-slate-50/30">
              {activeDocs.map((doc, idx) => (
                <div key={doc.id} className="relative">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-bold">
                      0{idx + 1}
                    </span>
                    <h3 className="text-lg font-bold text-slate-800">{doc.title}</h3>
                    <div className="flex items-center gap-4 ml-auto text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <div className="flex items-center gap-1.5">
                        <Hash size={12} />
                        {doc.id}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock size={12} />
                        {new Date(doc.uploadDate).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative group">
                    <div className="absolute top-4 right-4 px-2 py-1 rounded bg-slate-50 border border-slate-100 text-[10px] font-mono text-slate-400">
                      RAW_TEXT_STREAM
                    </div>
                    <pre className="text-sm text-slate-600 leading-relaxed font-mono whitespace-pre-wrap break-words">
                      {doc.content}
                    </pre>
                  </div>
                  
                  <div className="mt-4 flex gap-6 px-2">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Word Count</span>
                      <span className="text-sm font-bold text-slate-700">{doc.content.split(/\s+/).length}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Index Segments</span>
                      <span className="text-sm font-bold text-slate-700">{doc.chunkCount}</span>
                    </div>
                  </div>
                  
                  {idx < activeDocs.length - 1 && (
                    <div className="mt-12 border-t border-slate-200 border-dashed w-full opacity-50"></div>
                  )}
                </div>
              ))}
            </div>

            {/* Modal Footer */}
            <div className="p-6 bg-white border-t border-slate-100 flex justify-end">
              <button 
                onClick={() => setIsViewerOpen(false)}
                className="px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-all active:scale-95 shadow-lg shadow-slate-200"
              >
                Close Repository
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 border-r border-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white/80 backdrop-blur-md z-10 sticky top-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-100">
              <Bot size={22} className="text-white" />
            </div>
            <div>
              <h2 className="font-bold text-slate-800 text-sm">NLP Engine Intelligence</h2>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Local Processing Mode</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-slate-600">
              <Database size={12} />
              <span className="text-[10px] font-bold uppercase tracking-tighter">
                {activeDocs.length} Resources Online
              </span>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-8 chat-scrollbar">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center p-10">
              <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center mb-6 border border-indigo-100 rotate-3">
                <Library size={36} className="text-indigo-500" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 italic">"The Knowledge is Ready"</h3>
              <p className="text-sm text-slate-500 max-w-sm mt-3 leading-relaxed">
                I have indexed your {activeDocs.length} documents. Ask me anything about their content, and I will synthesize a response locally.
              </p>
              
              <div className="mt-8 grid grid-cols-1 gap-4 w-full max-w-xs">
                {activeDocs.slice(0, 3).map((doc, idx) => (
                  <button 
                    key={idx} 
                    onClick={() => setIsViewerOpen(true)}
                    className="flex items-center gap-3 p-3 bg-white border border-slate-100 rounded-xl shadow-sm hover:border-indigo-200 hover:shadow-md transition-all text-left"
                  >
                    <FileText size={16} className="text-slate-400" />
                    <span className="text-xs font-semibold text-slate-700 truncate flex-1">{doc.title}</span>
                    <ChevronRight size={14} className="text-slate-300" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-4 ${msg.role === MessageRole.USER ? 'flex-row-reverse' : ''}`}>
              <div className={`w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center shadow-sm ${
                msg.role === MessageRole.USER ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {msg.role === MessageRole.USER ? <User size={20} /> : <Bot size={20} />}
              </div>
              
              <div className={`flex flex-col max-w-[85%] ${msg.role === MessageRole.USER ? 'items-end' : 'items-start'}`}>
                <div className={`px-5 py-4 rounded-3xl ${
                  msg.role === MessageRole.USER 
                  ? 'bg-indigo-600 text-white rounded-tr-none shadow-lg shadow-indigo-100' 
                  : 'bg-white text-slate-800 border border-slate-200 rounded-tl-none shadow-sm'
                }`}>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  <div className={`text-[10px] mt-3 font-medium opacity-60 ${msg.role === MessageRole.USER ? 'text-right' : ''}`}>
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-4 w-full bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <div className="px-4 py-2 bg-slate-100/50 border-b border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Search size={14} className="text-indigo-500" />
                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">Indexed Sources Detected</span>
                      </div>
                      {msg.confidence && (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 uppercase">
                          {Math.round(msg.confidence * 100)}% Local Match
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-2">
                      {msg.sources.map((src, i) => (
                        <div key={i} className="text-[11px] text-slate-600 bg-white p-3 rounded-xl border border-slate-200 group hover:border-indigo-300 transition-all cursor-pointer" onClick={() => setIsViewerOpen(true)}>
                          <div className="flex items-center gap-2 mb-1.5">
                            <FileText size={12} className="text-slate-400" />
                            <span className="font-bold text-slate-800 uppercase tracking-tighter">{src.docTitle}</span>
                          </div>
                          <p className="italic text-slate-500 leading-normal line-clamp-2">"{src.snippet}"</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex gap-4 animate-pulse">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center">
                <Bot size={20} />
              </div>
              <div className="bg-white border border-slate-200 rounded-3xl rounded-tl-none px-5 py-4 flex items-center gap-3 shadow-sm">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-bounce"></span>
                </div>
                <span className="text-sm text-slate-500 font-medium">Scanning resources showcase...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="p-4 bg-slate-50 border-t border-slate-100">
          <form onSubmit={handleSubmit} className="flex gap-3 max-w-4xl mx-auto">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Query the uploaded resources..."
              className="flex-1 bg-white border border-slate-200 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm"
              disabled={isThinking}
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              className="bg-slate-900 text-white rounded-2xl px-6 py-4 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-xl shadow-slate-100 flex items-center justify-center active:scale-95"
            >
              <Send size={20} />
            </button>
          </form>
        </div>
      </div>

      {/* Resource Showcase Sidebar (Right Panel) */}
      <div className="hidden lg:flex w-80 flex-col bg-slate-50/50">
        <div className="p-5 border-b border-slate-100 flex items-center gap-2">
          <Library size={18} className="text-indigo-600" />
          <h3 className="font-bold text-slate-800 text-sm">Resource Showcase</h3>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-4 chat-scrollbar">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-2">Knowledge Inventory</p>
          
          {activeDocs.length === 0 ? (
            <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl text-slate-400">
              <Database size={32} className="mx-auto mb-2 opacity-20" />
              <p className="text-xs">No resources uploaded.</p>
            </div>
          ) : (
            activeDocs.map((doc) => (
              <button 
                key={doc.id} 
                onClick={() => setIsViewerOpen(true)}
                className="w-full text-left bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-indigo-400 hover:shadow-md transition-all group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ExternalLink size={14} className="text-indigo-500" />
                </div>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <FileText size={16} />
                    </div>
                    <div className="min-w-0 pr-4">
                      <p className="text-xs font-bold text-slate-800 truncate">{doc.title}</p>
                      <p className="text-[10px] text-slate-400 font-medium">{(doc.content.length / 1024).toFixed(1)} KB</p>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-500 font-medium">Segments</span>
                    <span className="text-slate-800 font-bold">{doc.chunkCount}</span>
                  </div>
                  <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500" style={{ width: '100%' }}></div>
                  </div>
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Live for Retrieval</span>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-white">
          <div className="p-3 rounded-xl bg-slate-900 text-white">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Index</span>
              <Layers size={14} className="text-indigo-400" />
            </div>
            <p className="text-lg font-bold">
              {activeDocs.reduce((acc, d) => acc + d.chunkCount, 0)} <span className="text-xs font-medium text-slate-400">Segments</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;
