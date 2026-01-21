import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { mockApi } from '../services/api';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import Loading from '../components/common/Loading';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import toast from 'react-hot-toast';

export default function Orders() {
  const queryClient = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    amount: '',
    merchant: '',
  });

  const { data: orders, isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => mockApi.getOrders(),
  });

  const createMutation = useMutation({
    mutationFn: mockApi.createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries(['orders']);
      queryClient.invalidateQueries(['mock-orders']);
      setShowCreateModal(false);
      setFormData({ amount: '', merchant: '' });
      toast.success('Order created successfully');
    },
    onError: (error) => toast.error(error.message),
  });

  const resetMutation = useMutation({
    mutationFn: mockApi.reset,
    onSuccess: () => {
      queryClient.invalidateQueries(['orders']);
      queryClient.invalidateQueries(['mock-orders']);
      toast.success('Order book reset');
    },
    onError: (error) => toast.error(error.message),
  });

  const handleCreate = (e) => {
    e.preventDefault();
    createMutation.mutate({
      amount: parseFloat(formData.amount),
      merchant: formData.merchant,
    });
  };

  if (isLoading) {
    return <Loading text="Loading orders..." />;
  }

  const getOrderStatusColor = (status) => {
    const colors = {
      pending: 'status-pending',
      funded: 'status-active',
      completed: 'status-completed',
      cancelled: 'status-rejected',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Mock Order Book</h1>
          <p className="text-gray-500 text-sm mt-1">
            Simulated PSP order book for testing loan requests
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => resetMutation.mutate()}
            className="btn btn-secondary"
          >
            Reset Order Book
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary"
          >
            Create Order
          </button>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          <strong>Development Mode:</strong> This is a mock order book that simulates PSP orders.
          In production, this would be replaced with a real PSP API integration.
          Create orders here, then use them when requesting loans.
        </p>
      </div>

      {/* Orders Table */}
      <div className="card">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr>
                <th className="table-header px-6 py-3">Order ID</th>
                <th className="table-header px-6 py-3">Merchant</th>
                <th className="table-header px-6 py-3">Amount</th>
                <th className="table-header px-6 py-3">Status</th>
                <th className="table-header px-6 py-3">Created</th>
                <th className="table-header px-6 py-3">Funded At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {orders?.data?.map((order) => (
                <tr key={order.orderId} className="hover:bg-gray-50">
                  <td className="table-cell font-mono">{order.orderId}</td>
                  <td className="table-cell">{order.merchant}</td>
                  <td className="table-cell">{formatCurrency(order.amountDisplay || order.amount / 1e6)}</td>
                  <td className="table-cell">
                    <span className={`status-badge ${getOrderStatusColor(order.status)}`}>
                      {order.status}
                    </span>
                  </td>
                  <td className="table-cell text-gray-500">
                    {formatDateTime(order.createdAt)}
                  </td>
                  <td className="table-cell text-gray-500">
                    {order.fundedAt ? formatDateTime(order.fundedAt) : '-'}
                  </td>
                </tr>
              ))}
              {(!orders?.data || orders.data.length === 0) && (
                <tr>
                  <td colSpan="6" className="table-cell text-center text-gray-500">
                    No orders in the book
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <p className="text-sm text-gray-500">Total Orders</p>
          <p className="text-2xl font-semibold">{orders?.data?.length || 0}</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Pending</p>
          <p className="text-2xl font-semibold text-yellow-600">
            {orders?.data?.filter(o => o.status === 'pending').length || 0}
          </p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Funded</p>
          <p className="text-2xl font-semibold text-green-600">
            {orders?.data?.filter(o => o.status === 'funded').length || 0}
          </p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Completed</p>
          <p className="text-2xl font-semibold text-blue-600">
            {orders?.data?.filter(o => o.status === 'completed').length || 0}
          </p>
        </div>
      </div>

      {/* Create Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create Mock Order"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label">Merchant Name</label>
            <input
              type="text"
              className="input"
              value={formData.merchant}
              onChange={(e) => setFormData({ ...formData, merchant: e.target.value })}
              placeholder="e.g., ABC Electronics"
              required
            />
          </div>

          <div>
            <label className="label">Amount (USDC)</label>
            <input
              type="number"
              className="input"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              placeholder="10000"
              min="100"
              required
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="btn btn-primary"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Order'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
