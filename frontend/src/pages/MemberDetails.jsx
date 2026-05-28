import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getMemberById, renewMembership, getMemberRenewals } from '../services/api';
import { ArrowLeft, User, Phone, Mail, MapPin, Calendar, CheckCircle, QrCode } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'react-hot-toast';
import QRCard from '../components/attendance/QRCard';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Loader';
import { TableWrapper, Table, THead, TBody, Tr, Th, Td, EmptyTableState } from '../components/ui/Table';
import { motion } from 'framer-motion';
import { formatCurrency } from '../finance/currency';

export default function MemberDetails() {
  const { id } = useParams();
  const [member, setMember] = useState(null);
  const [renewals, setRenewals] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showRenewModal, setShowRenewModal] = useState(false);
  const [showQrCard, setShowQrCard] = useState(false);
  const [renewData, setRenewData] = useState({ duration_months: 1, payment_amount: 1000, payment_method: 'UPI' });
  const [isRenewing, setIsRenewing] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const data = await getMemberById(id);
      setMember(data);
      const history = await getMemberRenewals(id);
      setRenewals(history);
    } catch (error) {
      console.error("Failed to load member:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleRenew = async () => {
    setIsRenewing(true);
    try {
      await renewMembership(id, { member_id: parseInt(id), ...renewData });
      toast.success('Membership renewed successfully!');
      setShowRenewModal(false);
      loadData();
    } catch (error) {
      toast.error('Failed to renew membership');
    } finally {
      setIsRenewing(false);
    }
  };

  if (isLoading) return <PageLoader />;
  if (!member) return <div className="p-8 text-center text-error">Member not found.</div>;

  return (
    <div className="max-w-5xl mx-auto pb-12 relative">
      {/* QR Card Modal */}
      {showQrCard && member && (
        <QRCard member={member} onClose={() => setShowQrCard(false)} />
      )}

      {/* Renew Modal */}
      <Modal 
        isOpen={showRenewModal} 
        onClose={() => setShowRenewModal(false)}
        title="Renew Membership"
        size="md"
      >
        <div className="space-y-4 pt-4">
          <div>
            <label className="block text-sm font-medium text-textSecondary mb-1.5">Duration</label>
            <select 
              className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-textPrimary outline-none focus:ring-2 focus:ring-primary/20"
              value={renewData.duration_months}
              onChange={(e) => setRenewData({...renewData, duration_months: parseInt(e.target.value)})}
            >
              <option value={1}>1 Month</option>
              <option value={3}>3 Months</option>
              <option value={6}>6 Months</option>
              <option value={12}>1 Year</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-textSecondary mb-1.5">Amount (INR)</label>
            <input 
              type="number"
              className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-textPrimary outline-none focus:ring-2 focus:ring-primary/20"
              value={renewData.payment_amount}
              onChange={(e) => setRenewData({...renewData, payment_amount: parseFloat(e.target.value)})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-textSecondary mb-1.5">Payment Method</label>
            <select 
              className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-textPrimary outline-none focus:ring-2 focus:ring-primary/20"
              value={renewData.payment_method}
              onChange={(e) => setRenewData({...renewData, payment_method: e.target.value})}
            >
              <option>Cash</option>
              <option>UPI</option>
              <option>Card</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button variant="ghost" onClick={() => setShowRenewModal(false)}>Cancel</Button>
            <Button loading={isRenewing} onClick={handleRenew}>Confirm Renewal</Button>
          </div>
        </div>
      </Modal>

      <Link to="/members" className="inline-flex items-center text-sm font-medium text-textSecondary hover:text-primary mb-6 transition-colors group">
        <ArrowLeft className="h-4 w-4 mr-2 group-hover:-translate-x-1 transition-transform" /> Back to Members
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <Card animate delay={0.05} className="flex flex-col items-center text-center">
          <div className="h-32 w-32 rounded-2xl overflow-hidden mb-4 border-4 border-background shadow-soft">
            {member.profile_photo ? (
              <img src={`http://localhost:8000${member.profile_photo}`} className="h-full w-full object-cover" alt="Profile" />
            ) : (
              <div className="h-full w-full bg-primary/5 flex items-center justify-center text-primary">
                <User className="h-12 w-12" />
              </div>
            )}
          </div>
          <h2 className="text-xl font-bold text-textPrimary">{member.full_name}</h2>
          <p className="text-textSecondary font-medium text-sm mt-1">{member.member_id}</p>
          <div className="mt-4">
            <Badge variant={member.dynamic_status === 'Active' ? 'success' : member.dynamic_status === 'Expired' ? 'error' : 'warning'}>
              {member.dynamic_status}
            </Badge>
          </div>
          <div className="w-full mt-8 space-y-3">
            <Button 
              className="w-full justify-center" 
              icon={CheckCircle} 
              onClick={() => setShowRenewModal(true)}
            >
              Renew Membership
            </Button>
            <Button
              variant="secondary"
              className="w-full justify-center"
              icon={QrCode}
              onClick={() => setShowQrCard(true)}
            >
              View QR Card
            </Button>
          </div>
        </Card>

        {/* Info Cards */}
        <div className="lg:col-span-2 space-y-6">
          <Card animate delay={0.1}>
            <CardHeader title="Contact Information" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-4 mt-6">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-primary/10 text-primary rounded-lg shrink-0"><Phone size={18} /></div>
                <div>
                  <p className="text-xs text-textSecondary font-medium uppercase tracking-wider">Phone Number</p>
                  <p className="font-medium text-textPrimary mt-0.5">{member.phone_number}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-2 bg-primary/10 text-primary rounded-lg shrink-0"><Mail size={18} /></div>
                <div>
                  <p className="text-xs text-textSecondary font-medium uppercase tracking-wider">Email Address</p>
                  <p className="font-medium text-textPrimary mt-0.5">{member.email || 'N/A'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 sm:col-span-2">
                <div className="p-2 bg-primary/10 text-primary rounded-lg shrink-0"><MapPin size={18} /></div>
                <div>
                  <p className="text-xs text-textSecondary font-medium uppercase tracking-wider">Address</p>
                  <p className="font-medium text-textPrimary mt-0.5">{member.address || 'N/A'}</p>
                </div>
              </div>
            </div>
          </Card>

          <Card animate delay={0.15}>
            <CardHeader title="Membership Details" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-6 p-4 bg-background border border-border rounded-xl">
              <div>
                <p className="text-xs text-textSecondary font-medium uppercase tracking-wider mb-1">Plan</p>
                <p className="font-medium text-primary">{member.membership_plan}</p>
              </div>
              <div>
                <p className="text-xs text-textSecondary font-medium uppercase tracking-wider mb-1">Joining Date</p>
                <p className="font-medium text-textPrimary flex items-center gap-1.5">
                  <Calendar size={14} className="text-textSecondary" />
                  {format(new Date(member.joining_date), 'MMM dd, yyyy')}
                </p>
              </div>
              <div>
                <p className="text-xs text-textSecondary font-medium uppercase tracking-wider mb-1">Expiry Date</p>
                <p className={`font-medium flex items-center gap-1.5 ${member.dynamic_status === 'Active' ? 'text-textPrimary' : 'text-error'}`}>
                  <Calendar size={14} className={member.dynamic_status === 'Active' ? 'text-textSecondary' : 'text-error'} />
                  {format(new Date(member.expiry_date), 'MMM dd, yyyy')}
                </p>
              </div>
            </div>
          </Card>

          {/* Renewal History Table */}
          <Card animate delay={0.2}>
            <CardHeader title="Renewal History" />
            <div className="mt-4">
              <TableWrapper>
                <Table>
                  <THead>
                    <Th>Date</Th>
                    <Th>Duration</Th>
                    <Th>Amount</Th>
                    <Th>New Expiry</Th>
                  </THead>
                  <TBody>
                    {renewals.length === 0 ? (
                      <EmptyTableState colSpan="4" message="No past renewals found." icon={Calendar} />
                    ) : (
                      renewals.map(r => (
                        <Tr key={r.id}>
                          <Td className="text-textPrimary font-medium">{format(new Date(r.renewal_date), 'MMM dd, yyyy')}</Td>
                          <Td className="text-textSecondary">{r.duration_months} Months</Td>
                          <Td className="text-textSecondary">{formatCurrency(r.payment_amount)}</Td>
                          <Td className="text-success font-medium">{format(new Date(r.new_expiry_date), 'MMM dd, yyyy')}</Td>
                        </Tr>
                      ))
                    )}
                  </TBody>
                </Table>
              </TableWrapper>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
