import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';

import CustomerDashboard from './pages/customer/CustomerDashboard';
import AIChatPage from './pages/customer/AIChatPage';
import ConversationHistoryPage from './pages/customer/ConversationHistoryPage';
import CustomerTicketsPage from './pages/customer/CustomerTicketsPage';
import CustomerOrdersPage from './pages/customer/CustomerOrdersPage';
import ProfilePage from './pages/customer/ProfilePage';

import AgentDashboardPage from './pages/agent/AgentDashboardPage';
import AgentTicketsPage from './pages/agent/AgentTicketsPage';
import AgentConversationDetailPage from './pages/agent/AgentConversationDetailPage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminKnowledgePage from './pages/admin/AdminKnowledgePage';
import AdminTicketsPage from './pages/admin/AdminTicketsPage';
import AdminConversationsPage from './pages/admin/AdminConversationsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminAISettingsPage from './pages/admin/AdminAISettingsPage';

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading SupportAI...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'admin' ? '/admin' : user.role === 'agent' ? '/agent' : '/customer';
    return <Navigate to={fallback} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Public */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Customer */}
            <Route
              path="/customer"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/chat"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <AIChatPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/chat/:id"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <AIChatPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/conversations"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <ConversationHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/tickets"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CustomerTicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/orders"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CustomerOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/profile"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Support Agent */}
            <Route
              path="/agent"
              element={
                <ProtectedRoute allowedRoles={['agent', 'admin']}>
                  <AgentDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/agent/tickets"
              element={
                <ProtectedRoute allowedRoles={['agent', 'admin']}>
                  <AgentTicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/agent/conversations/:id"
              element={
                <ProtectedRoute allowedRoles={['agent', 'admin']}>
                  <AgentConversationDetailPage />
                </ProtectedRoute>
              }
            />

            {/* Admin */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/knowledge"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminKnowledgePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/tickets"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminTicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/conversations"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminConversationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminAISettingsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
