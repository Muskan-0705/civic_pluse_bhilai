import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ChevronDown } from 'lucide-react';

const Hero = ({ onNavigate }) => {
    return (
        <section className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4 text-center">
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, delay: 0.2 }}
                className="space-y-8 max-w-4xl"
            >
                <div className="inline-flex items-center gap-2 px-3 py-1 mb-4 border rounded-full border-teal-500/20 bg-teal-500/5 backdrop-blur-md">
                    <span className="w-1.5 h-1.5 bg-teal-400 rounded-full" />
                    <span className="text-xs font-medium tracking-wide text-teal-300 uppercase">System Operational</span>
                </div>

                <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white to-slate-400 pb-2">
                    A Smarter Way to <br /> Listen to a City.
                </h1>

                <p className="text-lg md:text-xl text-slate-400 font-light max-w-2xl mx-auto leading-relaxed">
                    Connecting citizens and civic authorities through intelligent technology.
                    Real-time insights for a responsive Bhilai.
                </p>

                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.8 }}
                    className="pt-8"
                >
                    <button
                        onClick={() => onNavigate('signup')}
                        className="group relative inline-flex items-center justify-center px-8 py-4 bg-white text-slate-950 rounded-full font-semibold text-lg tracking-wide overflow-hidden transition-all hover:scale-105 active:scale-95 shadow-[0_0_40px_-10px_rgba(255,255,255,0.3)]"
                    >
                        <span className="relative z-10 flex items-center gap-2">
                            Get Started <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                        </span>
                        <div className="absolute inset-0 bg-gradient-to-r from-teal-200 to-blue-200 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    </button>
                </motion.div>
            </motion.div>

            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2, duration: 1 }}
                className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-slate-600 text-xs tracking-widest uppercase"
            >
                <span>Scroll to Explore</span>
                <ChevronDown className="w-4 h-4" />
            </motion.div>
        </section>
    );
};

export default Hero;
