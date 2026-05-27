import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { getMembers } from '../services/api';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { TableWrapper, Table, THead, TBody, Tr, Th, Td, EmptyTableState } from '../components/ui/Table';
import { PageLoader } from '../components/ui/Loader';
import { motion } from 'framer-motion';

export default function ExpiringMembers() {
  const [members, setMembers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchExpiring = async () => {
      setIsLoading(true);
      try {
        const soon = await getMembers('', 'Expiring Soon');
        const expired = await getMembers('', 'Expired');
        setMembers([...soon, ...expired]);
      } catch (error) {
        console.error("Error:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchExpiring();
  }, []);

  return (
    <div className="max-w-7xl mx-auto pb-12">
      <motion.div 
        initial={{ opacity: 0, y: -10 }} 
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold text-textPrimary flex items-center gap-2">
            <AlertCircle className="h-6 w-6 text-error" />
            Expiring Members
          </h1>
          <p className="text-textSecondary mt-1">Members whose plans are expired or expiring within 7 days.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="error">{members.filter(m => m.dynamic_status === 'Expired').length} Expired</Badge>
          <Badge variant="warning">{members.filter(m => m.dynamic_status === 'Expiring Soon').length} Expiring Soon</Badge>
        </div>
      </motion.div>

      {isLoading ? (
        <PageLoader />
      ) : (
        <TableWrapper>
          <Table>
            <THead>
              <Th>Member</Th>
              <Th>Phone</Th>
              <Th>Expiry Date</Th>
              <Th>Status</Th>
              <Th className="text-right">Action</Th>
            </THead>
            <TBody>
              {members.length === 0 ? (
                <EmptyTableState colSpan="5" message="🎉 No expiring memberships this week!" icon={AlertCircle} />
              ) : (
                members.map((member, i) => (
                  <Tr key={member.id}>
                    <Td className="font-medium text-textPrimary">{member.full_name}</Td>
                    <Td className="text-textSecondary">{member.phone_number}</Td>
                    <Td className="text-textSecondary">{format(new Date(member.expiry_date), 'MMM dd, yyyy')}</Td>
                    <Td>
                      <Badge variant={member.dynamic_status === 'Expired' ? 'error' : 'warning'}>
                        {member.dynamic_status}
                      </Badge>
                    </Td>
                    <Td className="text-right">
                      <Link to={`/members/${member.id}`}>
                        <Button variant="secondary" size="sm" icon={RefreshCw}>
                          Renew Now
                        </Button>
                      </Link>
                    </Td>
                  </Tr>
                ))
              )}
            </TBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
