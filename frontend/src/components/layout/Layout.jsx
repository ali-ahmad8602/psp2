import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { web3Service } from '../../services/web3';
import { formatAddress } from '../../utils/formatters';
import toast from 'react-hot-toast';

const navItems = [
  { path: '/', label: 'Dashboard', icon: '📊' },
  { path: '/pools', label: 'Pools', icon: '💰' },
  { path: '/loans', label: 'Loans', icon: '📝' },
  { path: '/psps', label: 'PSPs', icon: '🏢' },
  { path: '/orders', label: 'Order Book', icon: '📋' },
];

export default function Layout({ children }) {
  const location = useLocation();
  const [walletAddress, setWalletAddress] = useState(web3Service.getAddress());
  const [connecting, setConnecting] = useState(false);

  const connectWallet = async () => {
    setConnecting(true);
    try {
      const address = await web3Service.connect();
      setWalletAddress(address);
      toast.success('Wallet connected');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setConnecting(false);
    }
  };

  const disconnectWallet = () => {
    web3Service.disconnect();
    setWalletAddress(null);
    toast.success('Wallet disconnected');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link to="/" className="text-xl font-bold text-blue-600">
                PSP Prefunding
              </Link>
            </div>

            <div className="flex items-center space-x-4">
              {walletAddress ? (
                <div className="flex items-center space-x-3">
                  <span className="text-sm text-gray-600">
                    {formatAddress(walletAddress)}
                  </span>
                  <button
                    onClick={disconnectWallet}
                    className="btn btn-secondary text-sm"
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <button
                  onClick={connectWallet}
                  disabled={connecting}
                  className="btn btn-primary"
                >
                  {connecting ? 'Connecting...' : 'Connect Wallet'}
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className="w-64 min-h-screen bg-white border-r border-gray-200">
          <nav className="p-4 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center px-4 py-3 rounded-lg transition-colors ${
                  location.pathname === item.path
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <span className="mr-3">{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>

        {/* Main content */}
        <main className="flex-1 p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
