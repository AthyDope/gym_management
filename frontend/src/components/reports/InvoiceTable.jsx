import React from 'react';
import { FileText, Download } from 'lucide-react';
import { API_BASE_URL } from '../../services/api';
import { TableWrapper, Table, THead, TBody, Tr, Th, Td, EmptyTableState } from '../ui/Table';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { PageLoader } from '../ui/Loader';
import { formatCurrency } from '../../finance/currency';

export default function InvoiceTable({ invoices, loading }) {
  if (loading) return <PageLoader />;

  return (
    <TableWrapper>
      <Table>
        <THead>
          <Th>Invoice #</Th>
          <Th>Date</Th>
          <Th>Member</Th>
          <Th>Amount</Th>
          <Th>Status</Th>
          <Th className="text-right">Action</Th>
        </THead>
        <TBody>
          {!invoices || invoices.length === 0 ? (
            <EmptyTableState colSpan="6" message="No invoices found matching your criteria." icon={FileText} />
          ) : (
            invoices.map((inv) => (
              <Tr key={inv.id}>
                <Td className="font-mono font-medium text-primary">{inv.invoice_number}</Td>
                <Td className="text-textSecondary">{inv.payment_date}</Td>
                <Td>
                  <div className="font-medium text-textPrimary">{inv.member_name}</div>
                  <div className="text-xs text-textSecondary">{inv.member_code}</div>
                </Td>
                <Td className="font-bold text-textPrimary">{formatCurrency(inv.amount)}</Td>
                <Td>
                  <Badge variant={inv.payment_status === 'Paid' ? 'success' : 'warning'}>
                    {inv.payment_status}
                  </Badge>
                </Td>
                <Td className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Download}
                    onClick={() => window.open(`${API_BASE_URL}/payments/${inv.id}/invoice`, '_blank')}
                  >
                    PDF
                  </Button>
                </Td>
              </Tr>
            ))
          )}
        </TBody>
      </Table>
    </TableWrapper>
  );
}
