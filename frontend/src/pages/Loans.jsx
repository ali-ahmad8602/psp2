import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { loanApi, poolApi, mockApi } from '../services/api';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import Loading from '../components/common/Loading';
import { formatCurrency, formatDate, formatAddress } from '../utils/formatters';
import toast from 'react-hot-toast';

export default function Loans() {
  const queryClient = useQueryClient();
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [formData, setFormData] = useState({
    poolAddress: '',
    pspWallet: '',
    orderReference: '',
    amount: '',
  });

  const { data: loans, isLoading } = useQuery({
    queryKey: ['loans', statusFilter],
    queryFn: () => loanApi.getAll(statusFilter ? { status: statusFilter } : {}),
  });

  const { data: pools } = useQuery({
    queryKey: ['pools-active'],
    queryFn: () => poolApi.getAll({ status: 'active' }),
  });

  const { data: orders } = useQuery({
    queryKey: ['mock-orders'],
    queryFn: () => mockApi.getOrders({ status: 'pending' }),
  });

  const requestMutation = useMutation({
    mutationFn: loanApi.request,
    onSuccess: (result) => {
      queryClient.invalidateQueries(['loans']);
      queryClient.invalidateQueries(['mock-orders']);
      setShowRequestModal(false);
      setFormData({ poolAddress: '', pspWallet: '', orderReference: '', amount: '' });
      if (result.success) {
        toast.success('Loan disbursed successfully');
      } else {
        toast.error(`Loan rejected: ${result.error}`);
      }
    },
    onError: (error) => toast.error(error.message),
  });

  const repayMutation = useMutation({
    mutationFn: (loanId) => loanApi.repay(loanId),
    onSuccess: () => {
      queryClient.invalidateQueries(['loans']);
      toast.success('Loan repaid successfully');
    },
    onError: (error) => toast.error(error.message),
  });

  const handlePoolChange = (contractAddress) => {
    const pool = pools?.data?.find(p => p.contractAddress === contractAddress);
    setFormData({
      ...formData,
      poolAddress: contractAddress,
      pspWallet: pool?.psp?.walletAddress || '',
    });
  };

  const handleOrderChange = (orderId) => {
    const order = orders?.data?.find(o => o.orderId === orderId);
    setFormData({
      ...formData,
      orderReference: orderId,
      amount: order ? (order.amountDisplay || order.amount / 1e6).toString() : '',
    });
  };

  const handleRequest = (e) => {
    e.preventDefault();
    requestMutation.mutate({
      ...formData,
      amount: parseFloat(formData.amount),
    });
  };

  if (isLoading) {
    return <Loading text="Loading loans..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Loans</h1>
        <button
          onClick={() => setShowRequestModal(true)}
          className="btn btn-primary"
        >
          Request Loan
        </button>
      </div>

      {/* Filters */}
      <div className="flex space-x-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input w-48"
        >
          <option value="">All Statuses</option>
          <option value="pending_validation">Pending</option>
          <option value="approved">Approved</option>
          <option value="disbursed">Disbursed</option>
          <option value="repaid">Repaid</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Loans Table */}
      <div className="card">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr>
                <th className="table-header px-6 py-3">Loan ID</th>
                <th className="table-header px-6 py-3">Pool</th>
                <th className="table-header px-6 py-3">Amount</th>
                <th className="table-header px-6 py-3">Status</th>
                <th className="table-header px-6 py-3">Days</th>
                <th className="table-header px-6 py-3">Total Due</th>
                <th className="table-header px-6 py-3">Date</th>
                <th className="table-header px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loans?.data?.map((loan) => (
                <tr key={loan.id} className="hover:bg-gray-50">
                  <td className="table-cell font-mono">
                    <Link to={`/loans/${loan.loanId}`} className="text-blue-600 hover:underline">
                      {loan.loanId}
                    </Link>
                  </td>
                  <td className="table-cell">{loan.pool?.name || '-'}</td>
                  <td className="table-cell">{formatCurrency(loan.amount)}</td>
                  <td className="table-cell">
                    <StatusBadge status={loan.status} />
                  </td>
                  <td className="table-cell">{loan.daysOutstanding || '-'}</td>
                  <td className="table-cell">
                    {loan.status === 'disbursed'
                      ? formatCurrency(loan.totalDue)
                      : loan.status === 'repaid'
                        ? formatCurrency(loan.principalRepaid + loan.yieldPaid)
                        : '-'}
                  </td>
                  <td className="table-cell text-gray-500">
                    {formatDate(loan.disbursedAt || loan.requestedAt)}
                  </td>
                  <td className="table-cell">
                    {loan.status === 'disbursed' && (
                      <button
                        onClick={() => {
                          if (confirm(`Repay ${formatCurrency(loan.totalDue)}?`)) {
                            repayMutation.mutate(loan.loanId);
                          }
                        }}
                        disabled={repayMutation.isPending}
                        className="btn btn-success text-xs py-1 px-2"
                      >
                        Repay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {(!loans?.data || loans.data.length === 0) && (
                <tr>
                  <td colSpan="8" className="table-cell text-center text-gray-500">
                    No loans found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Request Loan Modal */}
      <Modal
        isOpen={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        title="Request Loan"
      >
        <form onSubmit={handleRequest} className="space-y-4">
          <div>
            <label className="label">Pool</label>
            <select
              className="input"
              value={formData.poolAddress}
              onChange={(e) => handlePoolChange(e.target.value)}
              required
            >
              <option value="">Select Pool</option>
              {pools?.data?.map((pool) => (
                <option key={pool.id} value={pool.contractAddress}>
                  {pool.name} - {formatCurrency(pool.availableLiquidity)} available
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">PSP Wallet</label>
            <input
              type="text"
              className="input bg-gray-50"
              value={formData.pspWallet}
              readOnly
              placeholder="Auto-filled from pool"
            />
          </div>

          <div>
            <label className="label">Order Reference</label>
            <select
              className="input"
              value={formData.orderReference}
              onChange={(e) => handleOrderChange(e.target.value)}
              required
            >
              <option value="">Select Order</option>
              {orders?.data?.map((order) => (
                <option key={order.orderId} value={order.orderId}>
                  {order.orderId} - {formatCurrency(order.amountDisplay || order.amount / 1e6)} ({order.merchant})
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Select from pending orders in the PSP order book
            </p>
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
              onClick={() => setShowRequestModal(false)}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={requestMutation.isPending}
              className="btn btn-primary"
            >
              {requestMutation.isPending ? 'Processing...' : 'Request Loan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
