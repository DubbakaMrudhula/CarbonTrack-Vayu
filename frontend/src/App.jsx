import React, { useEffect } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import AppRouter from './routes/AppRouter';

function RouteLanguageSync() {
  const location = useLocation();
  const { language, reapplyLanguage } = useLanguage();

  useEffect(() => {
    if (language === 'en') return undefined;
    const timer = setTimeout(() => {
      reapplyLanguage();
    }, 250);
    return () => clearTimeout(timer);
  }, [location.pathname, language, reapplyLanguage]);

  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <RouteLanguageSync />
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </BrowserRouter>
      </LanguageProvider>
    </ThemeProvider>
  );
}
