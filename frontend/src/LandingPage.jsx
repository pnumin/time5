import React from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import Features from './components/Features';
import Footer from './components/Footer';

const LandingPage = ({ onStart }) => {
  return (
    <div>
      <Header onStart={onStart} />
      <main>
        <Hero onStart={onStart} />
        <Features />
      </main>
      <Footer />
    </div>
  );
};

export default LandingPage;
