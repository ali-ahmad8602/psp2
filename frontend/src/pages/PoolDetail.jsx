import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { poolApi } from '../services/api';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import Loading from '../components/common/Loading';
import {
  formatCurrency,
  formatAddress,
  formatDate,
  formatDateTime,
  formatTxHash,
  getEtherscanLink,
  bpsToAnnualPercent,
} from '../utils/formatters';
import toast from 'react-hot-toast';

export default function PoolDetail() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [amount, setAmount] = useState('');

  const { data: pool, isLoading } = useQuery({
    queryKey: ['pool', id],
    queryFn: () => poolApi.getById(id),
  });

  const { data: stats } = useQuery({
    queryKey: ['pool-stats', id],
    queryFn: () => poolApi.getStats(id),
  });

  const { data: loans } = useQuery({
    queryKey: ['pool-loans', id],
    queryFn: () => poolApi.getLoans(id),
  });

  const { data: ledger } = useQuery({
    queryKey: ['pool-ledger', id],
    queryFn: () => poolApi.getLedger(id, { limit: 20 }),
  });

  const depositMutation = useMutation({
    mutationFn: (amount) => poolApi.deposit(id, amount),
    onSuccess: () => {
      queryClient.invalidateQueries(['pool', id]);
      queryClient.invalidateQueries(['pool-stats', id]);
      setShowDepositModal(false);
      setAmount('');
      toast.success('Deposit successful');
    },
    onError: (error) => toast.error(error.message),
  });

  const withdrawMutation = useMutation({
    mutationFn: (amount) => poolApi.withdraw(id, amount),
    onSuccess: () => {
      queryClient.invalidateQueries(['pool', id]);
      queryClient.invalidateQueries(['pool-stats', id]);
      setShowWithdrawModal(false);
      setAmount('');
      toast.success('Withdrawal successful');
    },
    onError: (error) => toast.error(error.message),
  });

  const shutdownMutation = useMutation({
    mutationFn: () => poolApi.shutdown(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['pool', id]);
      toast.success('Shutdown initiated');
    },
    onError: (error) => toast.error(error.message),
  });

  if (isLoading) {
    return <Loading text="Loading pool..." />;
  }

  const poolData = pool?.data;
  const statsData = stats?.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center space-x-3">
            <Link to="/pools" className="text-gray-500 hover:text-gray-700">
              ← Back
            </Link>
            <h1 className="text-2xl font-bold">{poolData?.name}</h1>
            <StatusBadge status={poolData?.status} />
          </div>
          <p className="text-gray-500 mt-1 font-mono text-sm">
            {poolData?.contractAddress}
          </p>
        </div>
        <div className="flex space-x-3">
          {poolData?.status === 'active' && (
            <>
              <button
                onClick={() => setShowDepositModal(true)}
                className="btn btn-primary"
              >
                Deposit
              </button>
              <button
                onClick={() => setShowWithdrawModal(true)}
                className="btn btn-secondary"
              >
                Withdraw
              </button>
              <button
                onClick={() => {
                  if (confirm('Are you sure you want to initiate shutdown?')) {
                    shutdownMutation.mutate();
                  }
                }}
                className="btn btn-danger"
              >
                Shutdown
              </button>
            </>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Available Liquidity"
          value={formatCurrency(statsData?.balances?.availableLiquidity || 0)}
          icon="💰"
        />
        <StatCard
          title="Total Loaned"
          value={formatCurrency(statsData?.balances?.totalLoaned || 0)}
          subtitle={`${statsData?.loanMetrics?.activeLoans || 0} active`}
          icon="📊"
        />
        <StatCard
          title="Yield Earned"
          value={formatCurrency(statsData?.loanMetrics?.totalYieldCollected || 0)}
          icon="📈"
        />
        <StatCard
          title="Utilization"
          value={statsData?.balances?.utilizationRate || '0%'}
          icon="⚡"
        />
      </div>

      {/* Configuration & Loans */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Configuration */}
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Configuration</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Credit Limit</span>
              <span>{formatCurrency(statsData?.configuration?.creditLimit)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Available Credit</span>
              <span>{formatCurrency(statsData?.balances?.availableCredit)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Daily Yield</span>
              <span>{statsData?.configuration?.yieldBps} bps</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Annual Yield</span>
              <span className="text-green-600">{statsData?.configuration?.yieldAnnualized}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Grace Period</span>
              <span>{statsData?.configuration?.gracePeriodDays} days</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">PSP</span>
              <span>{statsData?.pool?.psp}</span>
            </div>
          </div>
        </div>

        {/* Loan Metrics */}
        <div className="card lg:col-span-2">
          <h2 className="text-lg font-semibold mb-4">Loan Metrics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-gray-500">Total Loans</p>
              <p className="text-xl font-semibold">{statsData?.loanMetrics?.totalLoans || 0}</p>
            </div>
            <div>
              <p className="text-gray-500">Total Disbursed</p>
              <p className="text-xl font-semibold">{formatCurrency(statsData?.loanMetrics?.totalDisbursed)}</p>
            </div>
            <div>
              <p className="text-gray-500">Outstanding Yield</p>
              <p className="text-xl font-semibold text-orange-600">{formatCurrency(statsData?.loanMetrics?.outstandingYield)}</p>
            </div>
            <div>
              <p className="text-gray-500">Avg Duration</p>
              <p className="text-xl font-semibold">{statsData?.loanMetrics?.avgLoanDuration}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Active Loans */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Loans</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr>
                <th className="table-header px-6 py-3">Loan ID</th>
                <th className="table-header px-6 py-3">Amount</th>
                <th className="table-header px-6 py-3">Status</th>
                <th className="table-header px-6 py-3">Days</th>
                <th className="table-header px-6 py-3">Yield</th>
                <th className="table-header px-6 py-3">Date</th>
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
                  <td className="table-cell">{formatCurrency(loan.amount)}</td>
                  <td className="table-cell">
                    <StatusBadge status={loan.status} />
                  </td>
                  <td className="table-cell">{loan.daysOutstanding || '-'}</td>
                  <td className="table-cell">
                    {loan.status === 'disbursed'
                      ? formatCurrency(loan.accruedYield)
                      : loan.yieldPaid
                        ? formatCurrency(loan.yieldPaid)
                        : '-'}
                  </td>
                  <td className="table-cell text-gray-500">
                    {formatDate(loan.disbursedAt || loan.requestedAt)}
                  </td>
                </tr>
              ))}
              {(!loans?.data || loans.data.length === 0) && (
                <tr>
                  <td colSpan="6" className="table-cell text-center text-gray-500">
                    No loans yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ledger */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Transaction Ledger</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr>
                <th className="table-header px-6 py-3">Type</th>
                <th className="table-header px-6 py-3">Amount</th>
                <th className="table-header px-6 py-3">Balance</th>
                <th className="table-header px-6 py-3">Tx Hash</th>
                <th className="table-header px-6 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {ledger?.data?.entries?.map((entry) => (
                <tr key={entry.id} className="hover:bg-gray-50">
                  <td className="table-cell capitalize">{entry.type.replace('_', ' ')}</td>
                  <td className={`table-cell ${entry.isInflow ? 'text-green-600' : 'text-red-600'}`}>
                    {entry.isInflow ? '+' : '-'}{formatCurrency(entry.amount)}
                  </td>
                  <td className="table-cell">{formatCurrency(entry.poolBalance)}</td>
                  <td className="table-cell">
                    {entry.txHash ? (
                      <a
                        href={getEtherscanLink(entry.txHash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline font-mono"
                      >
                        {formatTxHash(entry.txHash)}
                      </a>
                    ) : '-'}
                  </td>
                  <td className="table-cell text-gray-500">
                    {formatDateTime(entry.createdAt)}
                  </td>
                </tr>
              ))}
              {(!ledger?.data?.entries || ledger.data.entries.length === 0) && (
                <tr>
                  <td colSpan="5" className="table-cell text-center text-gray-500">
                    No transactions yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deposit Modal */}
      <Modal
        isOpen={showDepositModal}
        onClose={() => setShowDepositModal(false)}
        title="Deposit Liquidity"
      >
        <form onSubmit={(e) => { e.preventDefault(); depositMutation.mutate(parseFloat(amount)); }}>
          <div className="mb-4">
            <label className="label">Amount (USDC)</label>
            <input
              type="number"
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="10000"
              min="1"
              required
            />
          </div>
          <div className="flex justify-end space-x-3">
            <button type="button" onClick={() => setShowDepositModal(false)} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={depositMutation.isPending} className="btn btn-primary">
              {depositMutation.isPending ? 'Depositing...' : 'Deposit'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Withdraw Modal */}
      <Modal
        isOpen={showWithdrawModal}
        onClose={() => setShowWithdrawModal(false)}
        title="Withdraw Liquidity"
      >
        <form onSubmit={(e) => { e.preventDefault(); withdrawMutation.mutate(parseFloat(amount)); }}>
          <div className="mb-4">
            <label className="label">Amount (USDC)</label>
            <input
              type="number"
              className="input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="10000"
              min="1"
              max={statsData?.balances?.availableLiquidity || 0}
              required
            />
            <p className="text-sm text-gray-500 mt-1">
              Available: {formatCurrency(statsData?.balances?.availableLiquidity || 0)}
            </p>
          </div>
          <div className="flex justify-end space-x-3">
            <button type="button" onClick={() => setShowWithdrawModal(false)} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={withdrawMutation.isPending} className="btn btn-primary">
              {withdrawMutation.isPending ? 'Withdrawing...' : 'Withdraw'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
