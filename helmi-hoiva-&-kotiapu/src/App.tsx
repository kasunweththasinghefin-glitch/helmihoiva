/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import React, { Component } from 'react';
import { AuthProvider } from './hooks/useAuth';
import { LanguageProvider } from './hooks/useLanguage';
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import Home from './pages/Home';
import Booking from './pages/Booking';
import MyBookings from './pages/MyBookings';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import StaffDashboard from './pages/StaffDashboard';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: any;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  props: ErrorBoundaryProps;
  state: ErrorBoundaryState = { hasError: false, error: null };

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.props = props;
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center flex flex-col items-center justify-center min-h-screen bg-white">
          <div className="max-w-md w-full p-8 bg-red-50 border-2 border-red-100 rounded-[2rem] shadow-xl">
            <h1 className="text-3xl font-black text-red-600 mb-4 tracking-tight">Something went wrong.</h1>
            <p className="text-gray-600 mb-6">The application failed to load. This might be due to a configuration or runtime error.</p>
            <div className="w-full p-4 bg-white/50 border border-red-100 rounded-xl overflow-auto text-left mb-8 font-mono text-xs max-h-48 whitespace-pre-wrap">
              {this.state.error?.message || this.state.error?.toString() || "Unknown error"}
            </div>
            <button 
              onClick={() => {
                try {
                  localStorage.clear();
                } catch (e) {
                  console.warn("Could not clear localStorage", e);
                }
                window.location.reload();
              }}
              className="w-full px-6 py-4 bg-red-600 text-white rounded-full font-bold hover:bg-red-700 transition-all shadow-lg active:scale-95"
            >
              Reset & Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <Router>
              <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
                <Header />
                <main>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/booking" element={<Booking />} />
                    <Route path="/login" element={<Login />} />
                    
                    <Route path="/my-bookings" element={<MyBookings />} />
                    
                    <Route 
                      path="/admin" 
                      element={
                        <ProtectedRoute role="admin">
                          <AdminDashboard />
                        </ProtectedRoute>
                      } 
                    />
                    
                    <Route 
                      path="/staff" 
                      element={
                        <ProtectedRoute role="staff">
                          <StaffDashboard />
                        </ProtectedRoute>
                      } 
                    />
                  </Routes>
                </main>
              </div>
            </Router>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
