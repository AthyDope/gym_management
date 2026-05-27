import React, { forwardRef } from 'react';

export const Input = forwardRef(({ label, error, icon: Icon, className = '', ...props }, ref) => {
  return (
    <div className={`w-full ${className}`}>
      {label && <label className="block text-sm font-medium text-textSecondary mb-1.5">{label}</label>}
      <div className="relative">
        {Icon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-textSecondary">
            <Icon size={18} />
          </div>
        )}
        <input
          ref={ref}
          className={`w-full bg-white border rounded-xl px-4 py-2.5 text-sm text-textPrimary placeholder:text-gray-400 focus:outline-none focus:ring-2 transition-all
            ${Icon ? 'pl-10' : ''} 
            ${error ? 'border-error focus:ring-error/20' : 'border-border focus:border-primary focus:ring-primary/20'}
          `}
          {...props}
        />
      </div>
      {error && <p className="mt-1.5 text-xs text-error animate-fade-in">{error}</p>}
    </div>
  );
});

Input.displayName = 'Input';
