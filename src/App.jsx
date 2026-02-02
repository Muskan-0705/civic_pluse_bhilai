import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import FeatureSection from './components/FeatureSection';
import Footer from './components/Footer';
import AnimatedBackground from './components/AnimatedBackground';
import Login from './pages/Login';
import Signup from './pages/Signup';
import About from './pages/About';
import UserDashboard from './pages/UserDashboard';
import AdminDashboard from './pages/AdminDashboard'; // Import AdminDashboard

import { useAuth } from './context/AuthContext';

function App() {
  // Initialize from LocalStorage or default to 'home'
  const [currentPage, setCurrentPage] = useState(() => {
    return localStorage.getItem('civic_page') || 'home';
  });

  const { currentUser, loading } = useAuth();

  // Persist Page State
  React.useEffect(() => {
    localStorage.setItem('civic_page', currentPage);
  }, [currentPage]);

  // Auth Protection & Redirects
  React.useEffect(() => {
    if (!loading) {
      if (!currentUser && (currentPage === 'dashboard' || currentPage === 'admin')) {
        setCurrentPage('login');
      }
    }
  }, [currentUser, loading, currentPage]);

  const renderPage = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center min-h-screen bg-slate-950 text-white">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cyan-500"></div>
        </div>
      );
    }

    switch (currentPage) {
      case 'home':
        return (
          <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Hero onNavigate={setCurrentPage} />
            <FeatureSection />
          </motion.div>
        );
      case 'about':
        return (
          <motion.div key="about" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <About />
          </motion.div>
        );
      case 'login':
        return (
          <motion.div key="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Login onNavigate={setCurrentPage} />
          </motion.div>
        );
      case 'signup':
        return (
          <motion.div key="signup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Signup onNavigate={setCurrentPage} />
          </motion.div>
        );
      case 'dashboard':
        return (currentUser ? (
          <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <UserDashboard onNavigate={setCurrentPage} />
          </motion.div>
        ) : null);
      case 'admin':
        return (currentUser ? (
          <motion.div key="admin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AdminDashboard onNavigate={setCurrentPage} />
          </motion.div>
        ) : null);
      default:
        return <Hero onNavigate={setCurrentPage} />;
    }
  };

  return (
    <div className="relative min-h-screen text-white overflow-hidden font-sans selection:bg-cyan-500/30">
      {currentPage !== 'login' && currentPage !== 'signup' && currentPage !== 'dashboard' && currentPage !== 'admin' && <AnimatedBackground />}

      {currentPage !== 'login' && currentPage !== 'signup' && currentPage !== 'dashboard' && currentPage !== 'admin' && <Navbar onNavigate={setCurrentPage} />}

      <AnimatePresence mode="wait">
        {renderPage()}
      </AnimatePresence>

      {currentPage !== 'login' && currentPage !== 'signup' && currentPage !== 'dashboard' && currentPage !== 'admin' && <Footer />}
    </div>
  );
}

export default App;
