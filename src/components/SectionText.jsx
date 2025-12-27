import React from 'react';

const SectionText = ({ children, align = "center" }) => (
    <p className={`text-slate-400 text-lg md:text-xl leading-relaxed max-w-2xl ${align === "left" ? "text-left" : "text-center mx-auto"}`}>
        {children}
    </p>
);

export default SectionText;
