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

function App() {
  const [currentPage, setCurrentPage] = useState('home'); // home, about, login, signup, dashboard, admin

  const renderPage = () => {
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
        return (
          <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <UserDashboard onNavigate={setCurrentPage} />
          </motion.div>
        );
      case 'admin':
        return (
          <motion.div key="admin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AdminDashboard onNavigate={setCurrentPage} />
          </motion.div>
        );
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
