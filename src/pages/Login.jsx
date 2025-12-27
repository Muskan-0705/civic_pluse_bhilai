import React, { useState } from 'react';
import { User, Lock, ArrowRight } from 'lucide-react';
import logo from '../assets/logo.jpg';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';

const Login = ({ onNavigate }) => {
    const [role, setRole] = useState('citizen');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    const { login } = useAuth();

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const userCredential = await login(email, password);
            const user = userCredential.user;
            let userRole = 'citizen';

            setSuccess(true);
            setLoading(false);

            try {
                // Special Admin Access Check
                if (user.email === 'deepakkumar84142005@gmail.com') {
                    await updateDoc(doc(db, "users", user.uid), {
                        role: 'admin'
                    });
                    userRole = 'admin';
                    console.log("Admin privileges granted locally.");
                } else {
                    // Fetch user role from Firestore
                    const userDoc = await getDoc(doc(db, "users", user.uid));
                    if (userDoc.exists()) {
                        const userData = userDoc.data();
                        if (userData.role) {
                            userRole = userData.role;
                        }
                    }
                }
            } catch (fetchErr) {
                console.log("Could not fetch/update user role, proceeding with default.", fetchErr);
            }

            setTimeout(() => {
                setSuccess(false);
                if (userRole === 'admin') {
                    onNavigate('admin');
                } else {
                    onNavigate('dashboard');
                }
            }, 1000);

        } catch (err) {
            console.error(err);
            if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
                alert('Login Failed: Account not found or incorrect password.\n\nPlease check your email/password or create an account if you haven\'t yet.');
            } else {
                alert('Failed to login: ' + err.message);
            }
            setLoading(false);
        }
    };

    return (
        <div className="relative min-h-screen flex items-center justify-center p-4">
            <div className="map-bg"></div>

            <div className="w-full max-w-md animate-float relative z-10">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-24 h-24 rounded-2xl bg-gradient-to-br from-sky-500 to-teal-500 mb-4 shadow-lg shadow-sky-500/20 overflow-hidden">
                        <img src={logo} alt="CivicPulse Logo" className="w-full h-full object-cover" />
                    </div>
                    <h1 className="text-3xl font-bold text-white tracking-tight">CivicPulse <span className="text-sky-400">Bhilai</span></h1>
                    <p className="text-slate-400 mt-2 text-sm">Report and track local civic issues easily</p>
                </div>

                <div className="glass-card rounded-3xl p-8">
                    <div className="flex p-1 bg-slate-900/50 rounded-xl mb-8 border border-slate-800">
                        <button
                            onClick={() => setRole('citizen')}
                            className={`flex-1 py-2 text-sm font-medium rounded-lg border border-transparent transition-all ${role === 'citizen' ? 'active role-toggle-btn' : 'text-slate-400 hover:text-white'}`}
                        >
                            Citizen
                        </button>
                        <button
                            onClick={() => setRole('admin')}
                            className={`flex-1 py-2 text-sm font-medium rounded-lg border border-transparent transition-all ${role === 'admin' ? 'active role-toggle-btn' : 'text-slate-400 hover:text-white'}`}
                        >
                            Admin
                        </button>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider ml-1">Email Address</label>
                            <div className="input-group relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <User className="input-icon w-5 h-5 text-slate-500 transition-colors" />
                                </div>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="Enter your email"
                                    className="w-full bg-slate-900/50 border border-slate-700 text-white pl-11 pr-4 py-3 rounded-xl focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all placeholder:text-slate-600"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider ml-1">Password</label>
                            <div className="input-group relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="input-icon w-5 h-5 text-slate-500 transition-colors" />
                                </div>
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full bg-slate-900/50 border border-slate-700 text-white pl-11 pr-4 py-3 rounded-xl focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all placeholder:text-slate-600"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-sm">
                            <label className="flex items-center space-x-2 cursor-pointer group">
                                <input type="checkbox" className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-sky-500 focus:ring-sky-500 focus:ring-offset-slate-900" />
                                <span className="text-slate-400 group-hover:text-slate-300 transition-colors">Remember me</span>
                            </label>
                            <a href="#" className="text-sky-400 hover:text-sky-300 font-medium transition-colors">Forgot password?</a>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || success}
                            className={`btn-gradient w-full py-3.5 rounded-xl text-white font-bold shadow-lg shadow-sky-500/10 flex items-center justify-center space-x-2 ${success ? 'bg-green-500 from-green-500 to-emerald-500' : ''}`}
                        >
                            {loading ? (
                                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                            ) : success ? (
                                'Access Granted'
                            ) : (
                                <>
                                    <span>Login to Dashboard</span>
                                    <ArrowRight className="w-5 h-5" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-8 text-center">
                        <p className="text-slate-500 text-sm">
                            Don’t have an account? <button onClick={() => onNavigate('signup')} className="text-teal-400 hover:text-teal-300 font-semibold transition-colors">Sign Up</button>
                        </p>
                    </div>
                </div>

                <div className="mt-8 text-center space-y-2">
                    <p className="text-slate-500 text-[10px] uppercase tracking-[0.2em]">Official Smart City Initiative</p>
                    <div className="flex justify-center space-x-4">
                        <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                        <span className="text-slate-400 text-xs">Live System Status: Normal</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Login;
