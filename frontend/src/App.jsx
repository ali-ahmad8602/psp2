import { Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Dashboard from './pages/Dashboard';
import Pools from './pages/Pools';
import PoolDetail from './pages/PoolDetail';
import Loans from './pages/Loans';
import PSPs from './pages/PSPs';
import Orders from './pages/Orders';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/pools" element={<Pools />} />
        <Route path="/pools/:id" element={<PoolDetail />} />
        <Route path="/loans" element={<Loans />} />
        <Route path="/psps" element={<PSPs />} />
        <Route path="/orders" element={<Orders />} />
      </Routes>
    </Layout>
  );
}
