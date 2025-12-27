import React from 'react';
import Hero from '../components/Hero';
import FeatureSection from '../components/FeatureSection';

const Home = ({ onNavigate }) => {
    return (
        <>
            <Hero onNavigate={onNavigate} />
            <FeatureSection />
        </>
    );
};

export default Home;
