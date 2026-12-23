import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        height: '100vh', background: 'var(--sh-bg, #131c2e)',
      }}>
        <div style={{
          width: 36, height: 36,
          border: '3px solid rgba(147,133,255,0.2)',
          borderTopColor: '#7C5CFC',
          borderRadius: '50%',
          animation: 'spin 0.75s linear infinite',
        }} />
      </div>
    );
  }

  // If already logged in, redirect straight to dashboard — no "already logged in" page
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export default PublicRoute;
