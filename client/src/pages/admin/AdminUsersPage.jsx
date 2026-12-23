import React, { useEffect, useState } from 'react';
import { UserPlus, Loader2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';
import { adminAPI } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'agent', company: '' });

  const loadUsers = () => {
    setLoading(true);
    adminAPI
      .listUsers({ role: roleFilter || undefined })
      .then(({ data }) => setUsers(data.users || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const { data } = await adminAPI.createUser(form);
      setUsers((prev) => [data.user, ...prev]);
      setModalOpen(false);
      setForm({ name: '', email: '', password: '', role: 'agent', company: '' });
      showToast('User created', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not create user', 'error');
    }
  };

  const handleToggleActive = async (user) => {
    try {
      const { data } = await adminAPI.updateUser(user._id, { isActive: !user.isActive });
      setUsers((prev) => prev.map((u) => (u._id === user._id ? data.user : u)));
      showToast('User status updated', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Update failed', 'error');
    }
  };

  return (
    <DashboardLayout
      title="User Management"
      subtitle="Manage customer accounts, support agents, and administrators."
      actions={
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
        >
          <UserPlus className="w-4 h-4" /> Add Agent / User
        </button>
      }
    >
      <div className="mb-5 flex gap-3">
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
        >
          <option value="">All Roles</option>
          <option value="customer">Customers</option>
          <option value="agent">Support Agents</option>
          <option value="admin">Administrators</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading users...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Name</th>
                <th className="px-5 py-3.5 font-medium">Email</th>
                <th className="px-5 py-3.5 font-medium">Role</th>
                <th className="px-5 py-3.5 font-medium">Company</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50">
                  <td className="px-5 py-4 font-medium text-slate-900">{u.name}</td>
                  <td className="px-5 py-4 text-slate-600">{u.email}</td>
                  <td className="px-5 py-4"><Badge value={u.role} /></td>
                  <td className="px-5 py-4 text-slate-500">{u.company || '—'}</td>
                  <td className="px-5 py-4">
                    <Badge value={u.isActive ? 'completed' : 'failed'} label={u.isActive ? 'Active' : 'Disabled'} />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      onClick={() => handleToggleActive(u)}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      {u.isActive ? 'Disable' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create User / Support Agent">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            >
              <option value="agent">Support Agent</option>
              <option value="admin">Administrator</option>
              <option value="customer">Customer</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium">
              Create User
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
