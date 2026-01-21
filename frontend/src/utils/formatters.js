export const formatCurrency = (value, decimals = 2) => {
  if (value === null || value === undefined) return '-';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

export const formatNumber = (value, decimals = 2) => {
  if (value === null || value === undefined) return '-';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
};

export const formatPercent = (value, decimals = 2) => {
  if (value === null || value === undefined) return '-';
  return `${formatNumber(value, decimals)}%`;
};

export const formatDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateTime = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatAddress = (address) => {
  if (!address) return '-';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};

export const formatTxHash = (hash) => {
  if (!hash) return '-';
  return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
};

export const getStatusColor = (status) => {
  const colors = {
    active: 'status-active',
    disbursed: 'status-active',
    approved: 'status-pending',
    pending_validation: 'status-pending',
    shutdown_pending: 'status-pending',
    repaid: 'status-completed',
    finalized: 'status-completed',
    rejected: 'status-rejected',
    suspended: 'status-rejected',
  };
  return colors[status] || 'bg-gray-100 text-gray-800';
};

export const getEtherscanLink = (hash, type = 'tx') => {
  const baseUrl = 'https://sepolia.etherscan.io';
  if (type === 'tx') return `${baseUrl}/tx/${hash}`;
  if (type === 'address') return `${baseUrl}/address/${hash}`;
  return baseUrl;
};

export const bpsToPercent = (bps) => {
  return (bps / 100).toFixed(2);
};

export const bpsToAnnualPercent = (bps) => {
  return ((bps * 365) / 100).toFixed(2);
};
