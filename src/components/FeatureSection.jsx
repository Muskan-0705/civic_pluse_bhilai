import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Users, Shield } from 'lucide-react';
import SectionHeading from './SectionHeading';
import SectionText from './SectionText';
import logo from '../assets/logo.jpg';

const FeatureSection = () => {
    return (
        <div className="relative z-10 space-y-32 py-20 px-6 md:px-20 max-w-7xl mx-auto">
            <motion.section
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.8 }}
                className="grid md:grid-cols-2 gap-16 items-center"
            >
                <div>
                    <div className="w-20 h-20 mb-8 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-900/50 overflow-hidden">
                        <img src={logo} alt="CivicPulse Logo" className="w-full h-full object-cover" />
                    </div>
                    <SectionHeading align="left">Why CivicPulse Exists</SectionHeading>
                    <SectionText align="left">
                        Urban management relies on accurate, timely data. CivicPulse bridges the gap between the administration and the people of Bhilai.
                    </SectionText>
                </div>
                <div className="relative h-[400px] bg-slate-900/50 rounded-3xl border border-white/5 overflow-hidden backdrop-blur-sm group">
                    <div className="absolute inset-0 bg-gradient-to-tr from-slate-900 via-transparent to-slate-900 z-10" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3/4 h-3/4">
                        <div className="w-full h-full border border-dashed border-slate-700 rounded-full animate-[spin_60s_linear_infinite]" />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                            <span className="block text-4xl font-bold text-slate-700 mb-2">98%</span>
                            <span className="text-xs text-slate-600 uppercase tracking-widest">Efficiency</span>
                        </div>
                    </div>
                </div>
            </motion.section>

            <motion.section
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.8 }}
                className="text-center"
            >
                <SectionHeading>Synchronized Governance</SectionHeading>
                <SectionText>A seamless flow of information from the street to the control room.</SectionText>
                <div className="grid md:grid-cols-3 gap-8 mt-16">
                    {[
                        { title: "Report", desc: "Citizens capture issues instantly via geo-tagged inputs.", icon: Users },
                        { title: "Analyze", desc: "AI sorts and prioritizes requests for the correct department.", icon: Activity },
                        { title: "Resolve", desc: "Authorities act efficiently, updating status in real-time.", icon: Shield },
                    ].map((item, idx) => (
                        <div key={idx} className="p-8 rounded-3xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all backdrop-blur-sm">
                            <item.icon className="w-8 h-8 text-teal-400 mx-auto mb-6" />
                            <h3 className="text-xl font-semibold text-white mb-3">{item.title}</h3>
                            <p className="text-slate-400 text-sm leading-relaxed">{item.desc}</p>
                        </div>
                    ))}
                </div>
            </motion.section>
        </div>
    );
};

export default FeatureSection;
