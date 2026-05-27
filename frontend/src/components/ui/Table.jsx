import React from 'react';
import { Database } from 'lucide-react';
import { motion } from 'framer-motion';

export function TableWrapper({ children }) {
  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
      <div className="overflow-x-auto no-scrollbar">
        {children}
      </div>
    </div>
  );
}

export function Table({ children, className = '' }) {
  return (
    <table className={`w-full text-left text-sm whitespace-nowrap ${className}`}>
      {children}
    </table>
  );
}

export function THead({ children }) {
  return (
    <thead className="bg-background/80 backdrop-blur-sm border-b border-border text-textSecondary sticky top-0 z-10">
      <tr>{children}</tr>
    </thead>
  );
}

export function TBody({ children }) {
  return <tbody className="divide-y divide-border">{children}</tbody>;
}

export function Th({ children, className = '' }) {
  return <th className={`px-6 py-4 font-semibold uppercase tracking-wider text-xs ${className}`}>{children}</th>;
}

export function Td({ children, className = '' }) {
  return <td className={`px-6 py-4 ${className}`}>{children}</td>;
}

export function Tr({ children, onClick, className = '' }) {
  return (
    <motion.tr
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`transition-colors ${onClick ? 'cursor-pointer hover:bg-background/80' : 'hover:bg-background/40'} ${className}`}
      onClick={onClick}
    >
      {children}
    </motion.tr>
  );
}

export function EmptyTableState({ colSpan, message = "No records found.", icon: Icon = Database }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-16 text-center text-textSecondary">
        <Icon className="h-12 w-12 mx-auto mb-3 opacity-20" />
        <p>{message}</p>
      </td>
    </tr>
  );
}
