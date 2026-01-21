import { ethers } from 'ethers';

const SEPOLIA_CHAIN_ID = 11155111;

class Web3Service {
  constructor() {
    this.provider = null;
    this.signer = null;
    this.address = null;
  }

  async connect() {
    if (!window.ethereum) {
      throw new Error('Please install MetaMask');
    }

    // Request account access
    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts',
    });

    this.provider = new ethers.BrowserProvider(window.ethereum);
    this.signer = await this.provider.getSigner();
    this.address = accounts[0];

    // Check network
    const network = await this.provider.getNetwork();
    if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
      await this.switchToSepolia();
    }

    return this.address;
  }

  async switchToSepolia() {
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0xaa36a7' }], // 11155111 in hex
      });
    } catch (error) {
      if (error.code === 4902) {
        // Chain not added, add it
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: '0xaa36a7',
            chainName: 'Sepolia Test Network',
            nativeCurrency: {
              name: 'Sepolia ETH',
              symbol: 'ETH',
              decimals: 18,
            },
            rpcUrls: ['https://sepolia.infura.io/v3/'],
            blockExplorerUrls: ['https://sepolia.etherscan.io/'],
          }],
        });
      } else {
        throw error;
      }
    }
  }

  disconnect() {
    this.provider = null;
    this.signer = null;
    this.address = null;
  }

  isConnected() {
    return !!this.address;
  }

  getAddress() {
    return this.address;
  }

  getSigner() {
    return this.signer;
  }

  getProvider() {
    return this.provider;
  }

  async getBalance() {
    if (!this.address) return '0';
    const balance = await this.provider.getBalance(this.address);
    return ethers.formatEther(balance);
  }

  formatAddress(address) {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  // Listen for account changes
  onAccountsChanged(callback) {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts) => {
        if (accounts.length === 0) {
          this.disconnect();
          callback(null);
        } else {
          this.address = accounts[0];
          callback(accounts[0]);
        }
      });
    }
  }

  // Listen for network changes
  onChainChanged(callback) {
    if (window.ethereum) {
      window.ethereum.on('chainChanged', (chainId) => {
        callback(parseInt(chainId, 16));
      });
    }
  }
}

export const web3Service = new Web3Service();
export default web3Service;
