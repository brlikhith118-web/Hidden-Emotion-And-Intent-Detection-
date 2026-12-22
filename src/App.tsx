import React, { useState, useEffect } from 'react';
import { ActiveView, Navbar } from './components/layout/Navbar';
import { DocumentAnalyzer } from './components/analyzer/DocumentAnalyzer';
import { OverviewDashboard } from './components/dashboard/OverviewDashboard';
import { DocumentRepository } from './components/repository/DocumentRepository';
import { AdminPortal } from './components/admin/AdminPortal';
import { AuthModal } from './components/auth/AuthModal';
import { INITIAL_HISTORICAL_RESULTS } from './data/mockData';
import { AnalysisResult } from './types';
import { User, getCurrentSession, logout } from './services/authService';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('workspace');
  const [documents, setDocuments] = useState<AnalysisResult[]>(INITIAL_HISTORICAL_RESULTS);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisResult | null>(null);
  
  // Theme state with localStorage persistence
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sentimentai_theme') === 'dark';
    } catch {
      return false;
    }
  });

  // User Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const session = getCurrentSession();
    return session ? session.user : null;
  });

  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');

  // Synchronize darkMode class on html root element
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('sentimentai_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('sentimentai_theme', 'light');
    }
  }, [darkMode]);

  const handleSelectDocument = (doc: AnalysisResult) => {
    setCurrentAnalysis(doc);
    setActiveView('workspace');
  };

  const handleAnalysisComplete = (newResult: AnalysisResult | null) => {
    setCurrentAnalysis(newResult);
  };

  const handleSaveToRepository = (newResult: AnalysisResult) => {
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === newResult.id);
      if (exists) {
        return prev.map((d) => (d.id === newResult.id ? newResult : d));
      }
      return [newResult, ...prev];
    });
  };

  const handleOpenAuth = (mode: 'login' | 'signup' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = (user: User) => {
    setCurrentUser(user);
    setAuthModalOpen(false);
  };

  const handleLogout = () => {
    logout();
    setCurrentUser(null);
  };

  return (
    <div className={`min-h-screen ${darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} antialiased font-sans flex flex-col transition-colors duration-200`}>
      {/* Top Navbar */}
      <Navbar
        activeView={activeView}
        onSelectView={setActiveView}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        currentUser={currentUser}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      {/* Main View Area */}
      <main className="flex-1 pb-16">
        {activeView === 'workspace' && (
          <DocumentAnalyzer
            currentAnalysis={currentAnalysis}
            onAnalysisComplete={handleAnalysisComplete}
            onSaveToRepository={handleSaveToRepository}
            onClearAnalysis={() => setCurrentAnalysis(null)}
          />
        )}

        {activeView === 'analytics' && (
          <OverviewDashboard
            onSelectDocument={handleSelectDocument}
            recentDocuments={documents}
            onNavigateToAnalyzer={() => setActiveView('workspace')}
          />
        )}

        {activeView === 'history' && (
          <DocumentRepository
            documents={documents}
            onSelectDocument={handleSelectDocument}
          />
        )}

        {activeView === 'admin' && (
          <AdminPortal
            currentUser={currentUser}
            onOpenAuth={() => handleOpenAuth('login')}
          />
        )}
      </main>

      {/* Authentication Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        initialMode={authModalMode}
      />
    </div>
  );
}
