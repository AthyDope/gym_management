import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, User, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { getMembers } from '../services/api';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { TableWrapper, Table, THead, TBody, Tr, Th, Td, EmptyTableState } from '../components/ui/Table';
import { PageLoader } from '../components/ui/Loader';

export default function Members() {
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchMembers = async () => {
      setIsLoading(true);
      try {
        const data = await getMembers(search, statusFilter);
        setMembers(data);
      } catch (error) {
        console.error("Error fetching members:", error);
      } finally {
        setIsLoading(false);
      }
    };
    
    const timeoutId = setTimeout(fetchMembers, 300);
    return () => clearTimeout(timeoutId);
  }, [search, statusFilter]);

  return (
    <div className="max-w-7xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Members</h1>
          <p className="text-textSecondary mt-1">Manage and view all enrolled gym members.</p>
        </div>
        <Link to="/add-member">
          <Button icon={Plus}>Add Member</Button>
        </Link>
      </div>

      <div className="bg-card rounded-2xl shadow-soft border border-border overflow-hidden">
        {/* Table Header/Controls */}
        <div className="p-6 border-b border-border flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="w-full sm:w-96">
            <Input 
              icon={Search}
              placeholder="Search by name or ID..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-3 w-full sm:w-auto">
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 bg-background border border-border rounded-xl text-sm text-textPrimary focus:outline-none focus:ring-2 focus:ring-primary/20 w-full sm:w-auto transition-all"
            >
              <option value="All Status">All Status</option>
              <option value="Active">Active</option>
              <option value="Expiring Soon">Expiring Soon</option>
              <option value="Expired">Expired</option>
            </select>
          </div>
        </div>

        {/* Table Content */}
        <TableWrapper>
          <Table>
            <THead>
              <Th>Member</Th>
              <Th>ID</Th>
              <Th>Plan</Th>
              <Th>Expiry Date</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </THead>
            <TBody>
              {isLoading ? (
                <tr><td colSpan="6" className="py-12"><PageLoader /></td></tr>
              ) : members.length === 0 ? (
                <EmptyTableState colSpan="6" message="No members found matching your search." />
              ) : (
                members.map((member) => {
                  let badgeVariant = 'success';
                  if (member.dynamic_status === 'Expired') badgeVariant = 'error';
                  if (member.dynamic_status === 'Expiring Soon') badgeVariant = 'warning';

                  return (
                    <Tr key={member.id}>
                      <Td>
                        <div className="flex items-center">
                          {member.profile_photo ? (
                            <img src={`http://localhost:8000${member.profile_photo}`} alt="" className="h-10 w-10 rounded-full object-cover mr-3 border border-border shadow-sm" />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary mr-3 shadow-sm">
                              <User className="h-5 w-5" />
                            </div>
                          )}
                          <div>
                            <div className="font-medium text-textPrimary">{member.full_name}</div>
                            <div className="text-xs text-textSecondary">{member.phone_number}</div>
                          </div>
                        </div>
                      </Td>
                      <Td className="font-mono text-textSecondary">{member.member_id}</Td>
                      <Td className="text-textSecondary">{member.membership_plan}</Td>
                      <Td className="text-textSecondary">{format(new Date(member.expiry_date), 'MMM dd, yyyy')}</Td>
                      <Td>
                        <Badge variant={badgeVariant}>{member.dynamic_status}</Badge>
                      </Td>
                      <Td className="text-right">
                        <Link to={`/members/${member.id}`}>
                          <Button variant="ghost" size="sm" icon={Eye}>View</Button>
                        </Link>
                      </Td>
                    </Tr>
                  );
                })
              )}
            </TBody>
          </Table>
        </TableWrapper>
      </div>
    </div>
  );
}
