import React from 'react';
import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

export function Button({ 
  children, 
  onClick, 
  variant = 'primary', 
  size = 'md', 
  loading = false, 
  disabled = false, 
  icon: Icon,
  className = '',
  type = 'button'
}) {
  const baseClasses = "inline-flex items-center justify-center font-medium transition-all focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed";
  
  const variants = {
    primary: "bg-primary text-white hover:bg-primaryHover shadow-soft shadow-primary/20",
    secondary: "bg-white text-textPrimary border border-border hover:bg-gray-50 shadow-sm",
    danger: "bg-error text-white hover:bg-red-600 shadow-soft shadow-error/20",
    ghost: "text-textSecondary hover:text-textPrimary hover:bg-gray-100",
  };
  
  const sizes = {
    sm: "text-xs px-3 py-1.5 rounded-lg gap-1.5",
    md: "text-sm px-4 py-2 rounded-xl gap-2",
    lg: "text-base px-6 py-3 rounded-xl gap-2",
  };

  return (
    <motion.button
      whileTap={!disabled && !loading ? { scale: 0.97 } : {}}
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {loading ? (
        <Loader2 className="animate-spin" size={size === 'sm' ? 14 : 18} />
      ) : Icon ? (
        <Icon size={size === 'sm' ? 14 : 18} />
      ) : null}
      {children}
    </motion.button>
  );
}
