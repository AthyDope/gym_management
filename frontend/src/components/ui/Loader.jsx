import React from 'react';
import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

export function Spinner({ size = 'md', className = '' }) {
  const sizes = {
    sm: 16,
    md: 24,
    lg: 32,
    xl: 48
  };
  
  return (
    <Loader2 
      size={sizes[size] || sizes.md} 
      className={`animate-spin text-primary ${className}`} 
    />
  );
}

export function PageLoader() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-[400px]">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Spinner size="lg" />
      </motion.div>
      <p className="text-textSecondary mt-4 text-sm animate-pulse">Loading data...</p>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return (
    <div className={`bg-gray-200 animate-pulse rounded-md ${className}`} />
  );
}
