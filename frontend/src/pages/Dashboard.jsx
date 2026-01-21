import { useQuery } from '@tanstack/react-query';
import { dashboardApi, loanApi } from '../services/api';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import Loading from '../components/common/Loading';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const { data: overview, isLoading: loadingOverview } = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: () => dashboardApi.getOverview(),
  });

  const { data: recentLoans, isLoading: loadingLoans } = useQuery({
    queryKey: ['recent-loans'],
    queryFn: () => loanApi.getAll(),
  });

  const { data: alerts } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => dashboardApi.getAlerts(),
  });

  if (loadingOverview) {
    return <Loading text="Loading dashboard..." />;
  }

  const stats = overview?.data;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <button
          onClick={() => dashboardApi.sync()}
          className="btn btn-secondary text-sm"
        >
          Sync All Pools
        </button>
      </div>

      {/* Alerts */}
      {alerts?.data?.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h3 className="font-medium text-yellow-800 mb-2">Alerts</h3>
          {alerts.data.map((alert, i) => (
            <p key={i} className="text-sm text-yellow-700">{alert.message}</p>
          ))}
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Deposited"
          value={formatCurrency(stats?.financials?.totalDeposited || 0)}
          icon="💰"
        />
        <StatCard
          title="Active Loans"
          value={formatCurrency(stats?.financials?.totalLoaned || 0)}
          subtitle={`${stats?.loans?.active || 0} loans`}
          icon="📊"
        />
        <StatCard
          title="Total Yield Earned"
          value={formatCurrency(stats?.financials?.totalYieldEarned || 0)}
          icon="📈"
        />
        <StatCard
          title="Utilization Rate"
          value={stats?.financials?.utilizationRate || '0%'}
          icon="⚡"
        />
      </div>

      {/* Pools & Loans Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pools Summary */}
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Pools Overview</h2>
            <Link to="/pools" className="text-blue-600 text-sm hover:underline">
              View All
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">{stats?.pools?.active || 0}</p>
              <p className="text-sm text-gray-500">Active</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-yellow-600">{stats?.pools?.shutdownPending || 0}</p>
              <p className="text-sm text-gray-500">Shutdown Pending</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-gray-600">{stats?.pools?.finalized || 0}</p>
              <p className="text-sm text-gray-500">Finalized</p>
            </div>
          </div>
        </div>

        {/* Loans Summary */}
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Loans Overview</h2>
            <Link to="/loans" className="text-blue-600 text-sm hover:underline">
              View All
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">{stats?.loans?.active || 0}</p>
              <p className="text-sm text-gray-500">Active</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-blue-600">{stats?.loans?.repaid || 0}</p>
              <p className="text-sm text-gray-500">Repaid</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-red-600">{stats?.loans?.rejected || 0}</p>
              <p className="text-sm text-gray-500">Rejected</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Loans */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Recent Loan Activity</h2>
        {loadingLoans ? (
          <Loading />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="table-header px-6 py-3">Loan ID</th>
                  <th className="table-header px-6 py-3">Pool</th>
                  <th className="table-header px-6 py-3">Amount</th>
                  <th className="table-header px-6 py-3">Status</th>
                  <th className="table-header px-6 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {recentLoans?.data?.slice(0, 5).map((loan) => (
                  <tr key={loan.id} className="hover:bg-gray-50">
                    <td className="table-cell font-mono">{loan.loanId}</td>
                    <td className="table-cell">{loan.pool?.name || '-'}</td>
                    <td className="table-cell">{formatCurrency(loan.amount)}</td>
                    <td className="table-cell">
                      <StatusBadge status={loan.status} />
                    </td>
                    <td className="table-cell text-gray-500">
                      {formatDate(loan.requestedAt)}
                    </td>
                  </tr>
                ))}
                {(!recentLoans?.data || recentLoans.data.length === 0) && (
                  <tr>
                    <td colSpan="5" className="table-cell text-center text-gray-500">
                      No loans yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
