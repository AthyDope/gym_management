import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import DashboardLayout from './layouts/DashboardLayout';
import Dashboard from './pages/Dashboard';
import Members from './pages/Members';
import AddMember from './pages/AddMember';
import MemberDetails from './pages/MemberDetails';
import ExpiringMembers from './pages/ExpiringMembers';
import Payments from './pages/Payments';
import Attendance from './pages/Attendance';
import Reports from './pages/Reports';
import InvoiceManagement from './pages/InvoiceManagement';
import DownloadCenter from './pages/DownloadCenter';

function App() {
  return (
    <Router>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/" element={<DashboardLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="members" element={<Members />} />
          <Route path="members/:id" element={<MemberDetails />} />
          <Route path="add-member" element={<AddMember />} />
          <Route path="expiring" element={<ExpiringMembers />} />
          <Route path="payments" element={<Payments />} />
          <Route path="invoices" element={<InvoiceManagement />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="reports" element={<Reports />} />
          <Route path="downloads" element={<DownloadCenter />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
