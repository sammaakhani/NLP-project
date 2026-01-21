
import React from 'react';
import { MessageSquare, Library, BarChart3, ShieldCheck, Database, Terminal } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  docCount: number;
}

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, docCount }) => {
  const menuItems = [
    { id: 'chat', label: 'AI Assistant', icon: MessageSquare },
    { id: 'docs', label: 'Knowledge Base', icon: Library, badge: docCount },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'logs', label: 'System Logs', icon: Terminal },
    { id: 'security', label: 'Security', icon: ShieldCheck },
  ];

  return (
    <div className="w-64 flex flex-col h-full bg-slate-900 text-slate-300">
      <div className="p-6 flex items-center gap-3 border-b border-slate-800">
        <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center">
          <Database size={18} className="text-white" />
        </div>
        <h1 className="text-lg font-bold text-white tracking-tight">NLPAssist<span className="text-indigo-400">+</span></h1>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-2">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-sm font-medium ${
              activeTab === item.id 
                ? 'bg-slate-800 text-white shadow-sm' 
                : 'hover:bg-slate-800 hover:text-white'
            }`}
          >
            <item.icon size={18} className={activeTab === item.id ? 'text-indigo-400' : 'text-slate-500'} />
            <span className="flex-1 text-left">{item.label}</span>
            {item.badge !== undefined && (
              <span className="bg-indigo-500/20 text-indigo-400 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="p-4 bg-slate-950/50 border-t border-slate-800">
        <div className="flex items-center gap-3 p-2 bg-slate-800/40 rounded-lg">
          <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center overflow-hidden">
            <img src="https://picsum.photos/32/32" alt="Avatar" />
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-bold text-white truncate">Administrator</p>
            <p className="text-[10px] text-slate-500 truncate">BS AI - FEST</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
