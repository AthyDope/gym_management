import React from 'react';

export function Badge({ children, variant = 'info', className = '' }) {
  const variants = {
    success: "bg-successLight text-success border border-success/20",
    warning: "bg-warningLight text-warning border border-warning/20",
    error: "bg-errorLight text-error border border-error/20",
    info: "bg-indigo-50 text-indigo-600 border border-indigo-100",
    neutral: "bg-gray-100 text-gray-600 border border-gray-200",
  };

  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}
