import React from 'react';
import { motion } from 'framer-motion';
import { Target, Zap } from 'lucide-react';

const About = () => {
    return (
        <section className="relative z-10 min-h-screen flex items-center py-32 px-6 md:px-20 max-w-7xl mx-auto">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
                className="relative w-full overflow-hidden rounded-[2.5rem] border border-white/10 bg-slate-900/40 backdrop-blur-md"
            >
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-teal-500 via-blue-500 to-teal-500 opacity-50" />
                <div className="grid lg:grid-cols-5 gap-10 p-8 md:p-14 items-center">
                    <div className="lg:col-span-3 space-y-8">
                        <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight leading-tight">
                            More Than Just an App. <br />
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-blue-400">
                                A Civic Engagement Ecosystem.
                            </span>
                        </h2>
                        <div className="space-y-6">
                            <p className="text-lg md:text-xl text-slate-300 leading-relaxed font-light">
                                <span className="font-semibold text-white">CivicPulse Bhilai</span> is a technology-driven civic engagement platform.
                            </p>
                            <p className="text-lg text-slate-400 leading-relaxed font-light">
                                It provides a structured, transparent, and location-aware way for communities to raise everyday civic concerns.
                            </p>
                        </div>
                    </div>
                    <div className="lg:col-span-2 space-y-4">
                        <div className="p-6 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors duration-300 group">
                            <h3 className="text-teal-400 font-semibold mb-3 flex items-center gap-2 group-hover:text-teal-300 transition-colors">
                                <Target className="w-5 h-5" /> Smart-City Mindset
                            </h3>
                            <p className="text-slate-400 text-sm leading-relaxed">Built with a focus on accountability and real-time insights.</p>
                        </div>
                        <div className="p-6 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors duration-300 group">
                            <h3 className="text-blue-400 font-semibold mb-3 flex items-center gap-2 group-hover:text-blue-300 transition-colors">
                                <Zap className="w-5 h-5" /> Actionable Intelligence
                            </h3>
                            <p className="text-slate-400 text-sm leading-relaxed">We transform raw citizen feedback into organized tasks.</p>
                        </div>
                    </div>
                </div>
            </motion.div>
        </section>
    );
};

export default About;
