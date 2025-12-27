import React, { useState } from 'react';
import { User, Mail, Phone, Lock, CheckCircle, ArrowRight } from 'lucide-react';
import logo from '../assets/logo.jpg';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';

const Signup = ({ onNavigate }) => {
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [formData, setFormData] = useState({
        fullname: '',
        email: '',
        mobile: '',
        password: '',
        confirmPassword: ''
    });

    const { signup } = useAuth();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.id]: e.target.value });
    };

    const handleSignup = async (e) => {
        e.preventDefault();

        if (formData.password !== formData.confirmPassword) {
            alert("Passwords do not match!");
            return;
        }

        if (formData.password.length < 6) {
            alert("Password must be at least 6 characters long.");
            return;
        }

        setLoading(true);

        try {
            // 1. Create User in Firebase Auth
            const userCredential = await signup(formData.email, formData.password);
            const user = userCredential.user;

            // 2. Save User Details to Firestore
            let role = 'citizen';
            if (formData.email === 'deepakkumar84142005@gmail.com') {
                role = 'admin';
            }

            await setDoc(doc(db, "users", user.uid), {
                uid: user.uid,
                fullname: formData.fullname,
                email: formData.email,
                mobile: formData.mobile,
                role: role,
                joinedAt: new Date().toISOString()
            });

            setSuccess(true);
            setLoading(false);

            setTimeout(() => {
                onNavigate('login');
            }, 1000);

        } catch (err) {
            console.error(err);
            alert('Failed to create an account: ' + err.message);
            setLoading(false);
        }
    };

    return (
        <div className="relative min-h-screen flex items-center justify-center p-4">
            {/* Background - using map-bg class from index.css */}
            <div className="map-bg"></div>

            <div className="w-full max-w-lg animate-float relative z-10">
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-24 h-24 rounded-2xl bg-gradient-to-br from-sky-500 to-teal-500 mb-4 shadow-lg shadow-sky-500/20 overflow-hidden">
                        <img src={logo} alt="CivicPulse Logo" className="w-full h-full object-cover" />
                    </div>
                    <h1 className="text-3xl font-bold text-white tracking-tight">Join <span className="text-sky-400">CivicPulse</span></h1>
                    <p className="text-slate-400 mt-2 text-sm">Create an account to report issues in Bhilai</p>
                </div>

                <div className="glass-card rounded-3xl p-8">
                    <form onSubmit={handleSignup} className="space-y-4">
                        {/* Full Name */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider ml-1">Full Name</label>
                            <div className="input-group relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <User className="input-icon w-5 h-5 text-slate-500 transition-colors" />
                                </div>
                                <input
                                    type="text"
                                    id="fullname"
                                    value={formData.fullname}
                                    onChange={handleChange}
                                    required
                                    placeholder="John Doe"
                                    className="w-full bg-slate-900/50 border border-slate-700 text-white pl-11 pr-4 py-3 rounded-xl focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all placeholder:text-slate-600"
                                />
                            </div>
                        </div>

                        {/* Email & Mobile Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider ml-1">Email</label>
                                <div className="input-group relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <Mail className="input-icon w-5 h-5 text-slate-500 transition-colors" />
                                    </div>
                                    <input
                                        type="email"
                                        id="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        required
                                        placeholder="john@example.com"
                                        className="w-full bg-slate-900/50 border border-slate-700 text-white pl-11 pr-4 py-3 rounded-xl focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all placeholder:text-slate-600"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider ml-1">Mobile</label>
                                <div className="input-group relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <Phone className="input-icon w-5 h-5 text-slate-500 transition-colors" />
                                    </div>
                                    <input
                                        type="tel"
                                        id="mobile"
                                        value={formData.mobile}
                                        onChange={handleChange}
                                        required
                                        placeholder="+91 XXXXX XXXXX"
                                        className="w-full bg-slate-900/50 border border-slate-700 text-white pl-11 pr-4 py-3 rounded-xl focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all placeholder:text-slate-600"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Password */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider ml-1">Password</label>
                            <div className="input-group relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Lock className="input-icon w-5 h-5 text-slate-500 transition-colors" />
                                </div>
                                <input
                                    type="password"
                                    id="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    required
                                    placeholder="Create a password"
                                    className="w-full bg-slate-900/50 border border-slate-700 text-white pl-11 pr-4 py-3 rounded-xl focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all placeholder:text-slate-600"
                                />
                            </div>
                        </div>

                        {/* Confirm Password */}
                        <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider ml-1">Confirm Password</label>
                            <div className="input-group relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <CheckCircle className="input-icon w-5 h-5 text-slate-500 transition-colors" />
                                </div>
                                <input
                                    type="password"
                                    id="confirmPassword"
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                    required
                                    placeholder="Repeat password"
                                    className="w-full bg-slate-900/50 border border-slate-700 text-white pl-11 pr-4 py-3 rounded-xl focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all placeholder:text-slate-600"
                                />
                            </div>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading || success}
                            className={`btn-gradient w-full py-3.5 mt-2 rounded-xl text-white font-bold shadow-lg shadow-sky-500/10 flex items-center justify-center space-x-2 ${success ? 'bg-green-500 from-green-500 to-emerald-500' : ''}`}
                        >
                            {loading ? (
                                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                            ) : success ? (
                                'Account Created!'
                            ) : (
                                <>
                                    <span>Create Account</span>
                                    <ArrowRight className="w-5 h-5" />
                                </>
                            )}
                        </button>
                    </form>

                    {/* Login Footer */}
                    <div className="mt-6 text-center">
                        <p className="text-slate-500 text-sm">
                            Already have an account?{' '}
                            <button onClick={() => onNavigate('login')} className="text-teal-400 hover:text-teal-300 font-semibold transition-colors">
                                Login Here
                            </button>
                        </p>
                    </div>
                </div>

                {/* Secondary Info */}
                <div className="mt-8 text-center space-y-2">
                    <p className="text-slate-500 text-[10px] uppercase tracking-[0.2em]">Secure Registration System</p>
                </div>
            </div>
        </div>
    );
};

export default Signup;
