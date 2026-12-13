import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading, role } = useAuth();
  if (isLoading) return (
    <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:'100vh', background:'#FAF9FC' }}>
      <div style={{ width:36, height:36, border:'4px solid #EEE9FF', borderTopColor:'#7C5CFC', borderRadius:'50%', animation:'spin 0.75s linear infinite' }}/>
    </div>
  );
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

export default AdminRoute;
