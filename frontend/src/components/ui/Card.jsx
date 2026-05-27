import React from 'react';
import { motion } from 'framer-motion';

export function Card({ children, className = '', animate = false, delay = 0 }) {
  const baseStyle = `bg-card rounded-2xl border border-border shadow-card p-6 ${className}`;
  
  if (animate) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay }}
        className={baseStyle}
      >
        {children}
      </motion.div>
    );
  }
  
  return <div className={baseStyle}>{children}</div>;
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="flex justify-between items-start mb-5">
      <div>
        <h3 className="text-lg font-semibold text-textPrimary">{title}</h3>
        {subtitle && <p className="text-sm text-textSecondary mt-1">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
