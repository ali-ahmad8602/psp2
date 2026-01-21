import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { pspApi } from '../services/api';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import Loading from '../components/common/Loading';
import { formatAddress, formatDate } from '../utils/formatters';
import toast from 'react-hot-toast';

export default function PSPs() {
  const queryClient = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    walletAddress: '',
  });

  const { data: psps, isLoading } = useQuery({
    queryKey: ['psps'],
    queryFn: () => pspApi.getAll(),
  });

  const createMutation = useMutation({
    mutationFn: pspApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries(['psps']);
      setShowCreateModal(false);
      setFormData({ name: '', walletAddress: '' });
      toast.success('PSP registered successfully');
    },
    onError: (error) => toast.error(error.message),
  });

  const suspendMutation = useMutation({
    mutationFn: (id) => pspApi.suspend(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['psps']);
      toast.success('PSP suspended');
    },
    onError: (error) => toast.error(error.message),
  });

  const activateMutation = useMutation({
    mutationFn: (id) => pspApi.activate(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['psps']);
      toast.success('PSP activated');
    },
    onError: (error) => toast.error(error.message),
  });

  const handleCreate = (e) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  if (isLoading) {
    return <Loading text="Loading PSPs..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Payment Service Providers</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn btn-primary"
        >
          Register PSP
        </button>
      </div>

      {/* PSPs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {psps?.data?.map((psp) => (
          <div key={psp.id} className="card">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-semibold text-lg">{psp.name}</h3>
                <p className="text-sm text-gray-500 font-mono">
                  {formatAddress(psp.walletAddress)}
                </p>
              </div>
              <StatusBadge status={psp.status} />
            </div>

            <div className="space-y-2 text-sm mb-4">
              <div className="flex justify-between">
                <span className="text-gray-500">Credit Score</span>
                <span className="font-medium">{psp.creditScore}/100</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Registered</span>
                <span>{formatDate(psp.createdAt)}</span>
              </div>
            </div>

            <div className="flex space-x-2">
              {psp.status === 'active' ? (
                <button
                  onClick={() => suspendMutation.mutate(psp.id)}
                  className="btn btn-danger text-sm py-1 flex-1"
                >
                  Suspend
                </button>
              ) : (
                <button
                  onClick={() => activateMutation.mutate(psp.id)}
                  className="btn btn-success text-sm py-1 flex-1"
                >
                  Activate
                </button>
              )}
            </div>
          </div>
        ))}

        {(!psps?.data || psps.data.length === 0) && (
          <div className="col-span-full text-center py-12 text-gray-500">
            No PSPs registered yet. Click "Register PSP" to add one.
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Register New PSP"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label">PSP Name</label>
            <input
              type="text"
              className="input"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., PayFast Inc"
              required
            />
          </div>

          <div>
            <label className="label">Wallet Address</label>
            <input
              type="text"
              className="input font-mono"
              value={formData.walletAddress}
              onChange={(e) => setFormData({ ...formData, walletAddress: e.target.value })}
              placeholder="0x..."
              pattern="^0x[a-fA-F0-9]{40}$"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              The Ethereum address where loans will be sent
            </p>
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
              {createMutation.isPending ? 'Registering...' : 'Register PSP'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
