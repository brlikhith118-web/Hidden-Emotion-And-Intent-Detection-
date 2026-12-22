import React from 'react';
import { CheckCircle2, Cpu, Server, User, Key, Users, ShieldAlert, LogIn } from 'lucide-react';
import { User as UserType, getAllUsers } from '../../services/authService';

interface AdminPortalProps {
  currentUser: UserType | null;
  onOpenAuth: () => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ currentUser, onOpenAuth }) => {
  const users = getAllUsers();

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              SYSTEM CONSOLE
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
              Admin & User Access Management
            </h2>
          </div>
          <div className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 rounded-full px-3 py-1 text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>All Services Operational</span>
          </div>
        </div>

        {/* 3 Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
              <Cpu className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>NLP Inference Models</span>
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex justify-between">
                <span>Emotion Engine:</span>
                <span className="font-mono text-slate-900 dark:text-white font-medium">DistilRoBERTa</span>
              </div>
              <div className="flex justify-between">
                <span>Intent Classifier:</span>
                <span className="font-mono text-slate-900 dark:text-white font-medium">all-MiniLM-L6</span>
              </div>
              <div className="flex justify-between">
                <span>Context Engine:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">Sliding Window (250w)</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
              <Server className="w-4 h-4 text-fuchsia-600 dark:text-fuchsia-400" />
              <span>Database & Storage</span>
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex justify-between">
                <span>Engine:</span>
                <span className="font-mono text-slate-900 dark:text-white font-medium">MongoDB / Local JSON</span>
              </div>
              <div className="flex justify-between">
                <span>Total Documents:</span>
                <span className="font-mono text-slate-900 dark:text-white font-medium">14,820</span>
              </div>
              <div className="flex justify-between">
                <span>Uptime:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">99.98%</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
              <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Current Session</span>
            </div>
            {currentUser ? (
              <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex justify-between">
                  <span>Logged in as:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{currentUser.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Username:</span>
                  <span className="font-mono text-slate-900 dark:text-white font-medium">@{currentUser.username}</span>
                </div>
                <div className="flex justify-between">
                  <span>Role:</span>
                  <span className="font-mono text-blue-600 dark:text-blue-400 font-bold uppercase">{currentUser.role}</span>
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <div className="text-xs text-slate-500 mb-2">No active user session</div>
                <button
                  onClick={onOpenAuth}
                  className="px-3 py-1 bg-fuchsia-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Registered Users List */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Registered Application Accounts ({users.length})
              </h3>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">User</th>
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4">Assigned Role</th>
                  <th className="py-2.5 px-4">Joined Date</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-[10px] font-bold">
                          {u.avatarInitials}
                        </div>
                        <span>{u.name}</span>
                        <span className="text-slate-400 font-mono text-[11px]">(@{u.username})</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                      {u.email}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        u.role === 'admin' ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300' :
                        u.role === 'analyst' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' :
                        'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-400">
                      {u.createdAt}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[11px]">
                        Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
