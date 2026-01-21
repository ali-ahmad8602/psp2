import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { poolApi, pspApi } from '../services/api';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import Loading from '../components/common/Loading';
import { formatCurrency, formatAddress, bpsToAnnualPercent } from '../utils/formatters';
import toast from 'react-hot-toast';

export default function Pools() {
  const queryClient = useQueryClient();
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    pspId: '',
    creditLimit: '',
    yieldBps: '5',
    gracePeriodDays: '30',
  });

  const { data: pools, isLoading } = useQuery({
    queryKey: ['pools'],
    queryFn: () => poolApi.getAll(),
  });

  const { data: psps } = useQuery({
    queryKey: ['psps'],
    queryFn: () => pspApi.getAll(),
  });

  const deployMutation = useMutation({
    mutationFn: poolApi.deploy,
    onSuccess: () => {
      queryClient.invalidateQueries(['pools']);
      setShowDeployModal(false);
      setFormData({ name: '', pspId: '', creditLimit: '', yieldBps: '5', gracePeriodDays: '30' });
      toast.success('Pool deployment initiated');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleDeploy = (e) => {
    e.preventDefault();
    deployMutation.mutate({
      ...formData,
      creditLimit: parseFloat(formData.creditLimit),
      yieldBps: parseInt(formData.yieldBps),
      gracePeriodDays: parseInt(formData.gracePeriodDays),
    });
  };

  if (isLoading) {
    return <Loading text="Loading pools..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Prefunding Pools</h1>
        <button
          onClick={() => setShowDeployModal(true)}
          className="btn btn-primary"
        >
          Deploy New Pool
        </button>
      </div>

      {/* Pools Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {pools?.data?.map((pool) => (
          <Link
            key={pool.id}
            to={`/pools/${pool.id}`}
            className="card hover:shadow-md transition-shadow"
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-semibold text-lg">{pool.name}</h3>
                <p className="text-sm text-gray-500">{pool.psp?.name}</p>
              </div>
              <StatusBadge status={pool.status} />
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Credit Limit</span>
                <span className="font-medium">{formatCurrency(pool.creditLimit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Available</span>
                <span className="font-medium">{formatCurrency(pool.availableLiquidity)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Total Loaned</span>
                <span className="font-medium">{formatCurrency(pool.totalLoaned)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Yield (APR)</span>
                <span className="font-medium text-green-600">
                  {bpsToAnnualPercent(pool.yieldBps)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Active Loans</span>
                <span className="font-medium">{pool.activeLoansCount}</span>
              </div>
            </div>

            {/* Utilization Bar */}
            <div className="mt-4">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>Utilization</span>
                <span>
                  {pool.creditLimit > 0
                    ? ((pool.totalLoaned / pool.creditLimit) * 100).toFixed(1)
                    : 0}%
                </span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full"
                  style={{
                    width: `${pool.creditLimit > 0 ? (pool.totalLoaned / pool.creditLimit) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </Link>
        ))}

        {(!pools?.data || pools.data.length === 0) && (
          <div className="col-span-full text-center py-12 text-gray-500">
            No pools deployed yet. Click "Deploy New Pool" to create one.
          </div>
        )}
      </div>

      {/* Deploy Modal */}
      <Modal
        isOpen={showDeployModal}
        onClose={() => setShowDeployModal(false)}
        title="Deploy New Pool"
      >
        <form onSubmit={handleDeploy} className="space-y-4">
          <div>
            <label className="label">Pool Name</label>
            <input
              type="text"
              className="input"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., PSP Alpha Pool"
              required
            />
          </div>

          <div>
            <label className="label">PSP</label>
            <select
              className="input"
              value={formData.pspId}
              onChange={(e) => setFormData({ ...formData, pspId: e.target.value })}
              required
            >
              <option value="">Select PSP</option>
              {psps?.data?.map((psp) => (
                <option key={psp.id} value={psp.id}>
                  {psp.name} ({formatAddress(psp.walletAddress)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Credit Limit (USDC)</label>
            <input
              type="number"
              className="input"
              value={formData.creditLimit}
              onChange={(e) => setFormData({ ...formData, creditLimit: e.target.value })}
              placeholder="100000"
              min="1000"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Yield (bps/day)</label>
              <input
                type="number"
                className="input"
                value={formData.yieldBps}
                onChange={(e) => setFormData({ ...formData, yieldBps: e.target.value })}
                min="1"
                max="100"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                {bpsToAnnualPercent(formData.yieldBps || 0)}% APR
              </p>
            </div>
            <div>
              <label className="label">Grace Period (days)</label>
              <input
                type="number"
                className="input"
                value={formData.gracePeriodDays}
                onChange={(e) => setFormData({ ...formData, gracePeriodDays: e.target.value })}
                min="1"
                max="90"
                required
              />
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setShowDeployModal(false)}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deployMutation.isPending}
              className="btn btn-primary"
            >
              {deployMutation.isPending ? 'Deploying...' : 'Deploy Pool'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
