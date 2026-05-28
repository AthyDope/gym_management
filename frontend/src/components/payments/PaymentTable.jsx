import React from 'react';
import { Download } from 'lucide-react';
import { downloadInvoice } from '../../services/api';
import { TableWrapper, Table, THead, TBody, Tr, Th, Td, EmptyTableState } from '../ui/Table';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { formatCurrency } from '../../finance/currency';

export default function PaymentTable({ payments }) {
  return (
    <TableWrapper>
      <Table>
        <THead>
          <Th>Invoice #</Th>
          <Th>Member</Th>
          <Th>Amount</Th>
          <Th>Package</Th>
          <Th>Method</Th>
          <Th>Status</Th>
          <Th>Date</Th>
          <Th className="text-right">Action</Th>
        </THead>
        <TBody>
          {payments.length === 0 ? (
            <EmptyTableState colSpan="8" message="No payments found." />
          ) : (
            payments.map((p) => (
              <Tr key={p.id}>
                <Td className="text-textSecondary font-mono">{p.invoice_number || 'N/A'}</Td>
                <Td>
                  <div className="font-medium text-textPrimary">{p.member_name}</div>
                  <div className="text-xs text-textSecondary">{p.member_code}</div>
                </Td>
                <Td className="font-semibold">{formatCurrency(p.amount)}</Td>
                <Td className="text-textSecondary">{p.package_name || '-'}</Td>
                <Td>
                  <span className="bg-background px-2.5 py-1 rounded-md border border-border text-xs font-medium">
                    {p.payment_method}
                  </span>
                </Td>
                <Td>
                  <Badge variant={p.payment_status === 'Paid' ? 'success' : 'warning'}>
                    {p.payment_status}
                  </Badge>
                </Td>
                <Td className="text-textSecondary">{p.payment_date}</Td>
                <Td className="text-right">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    icon={Download} 
                    onClick={() => downloadInvoice(p.id)}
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
