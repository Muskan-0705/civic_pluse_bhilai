import React from 'react';

const SectionHeading = ({ children, align = "center" }) => (
    <h2 className={`text-3xl md:text-5xl font-bold text-white mb-6 ${align === "left" ? "text-left" : "text-center"}`}>
        {children}
    </h2>
);

export default SectionHeading;
