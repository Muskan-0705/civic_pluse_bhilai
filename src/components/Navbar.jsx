import React, { useState } from 'react';
import logo from '../assets/logo.jpg';
import { useAuth } from '../context/AuthContext';
import { LogOut } from 'lucide-react';

const Navbar = ({ onNavigate }) => {
    const { currentUser, logout } = useAuth();
    const [error, setError] = useState("");

    const handleLogout = async () => {
        try {
            await logout();
            onNavigate('home');
        } catch {
            setError("Failed to log out");
        }
    };

    return (
        <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-8 py-6 backdrop-blur-md bg-slate-950/50 border-b border-white/5">
            <button
                onClick={() => onNavigate('home')}
                className="flex items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none"
            >
                <img src={logo} alt="CivicPulse Logo" className="w-8 h-8 rounded-full object-cover shadow-[0_0_10px_#2dd4bf]" />
                <span className="text-sm font-semibold tracking-widest text-slate-300 uppercase">CivicPulse Bhilai</span>
            </button>

            <div className="flex items-center gap-8 text-sm font-medium text-slate-400">
                <button onClick={() => onNavigate('about')} className="hover:text-white transition-colors">About</button>
                {currentUser ? (
                    <button onClick={handleLogout} className="flex items-center gap-2 hover:text-white transition-colors text-red-400">
                        <LogOut size={16} /> Logout
                    </button>
                ) : (
                    <button onClick={() => onNavigate('login')} className="hover:text-white transition-colors">Login</button>
                )}
            </div>
        </nav>
    );
};

export default Navbar;
