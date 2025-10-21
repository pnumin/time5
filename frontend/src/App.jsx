import React, { useState } from 'react';
import LandingPage from './LandingPage';
import Dashboard from './components/Dashboard';
import './App.css';

function App() {
  const [showDashboard, setShowDashboard] = useState(false);

  const handleStart = () => {
    setShowDashboard(true);
  };

  const handleGoHome = () => {
    setShowDashboard(false);
  };

  return (
    <>
      {showDashboard ? <Dashboard onGoHome={handleGoHome} /> : <LandingPage onStart={handleStart} />}
    </>
  );
}

export default App;
