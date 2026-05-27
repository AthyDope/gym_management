import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';

export default function ExportButton({ onClick, label = "Export", icon: Icon = Download, variant = "primary" }) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await onClick();
    } finally {
      // Small timeout to show the loading state for visual feedback on fast exports
      setTimeout(() => setLoading(false), 800);
    }
  };

  const baseClasses = "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-70 disabled:cursor-not-allowed";
  
  const variants = {
    primary: "bg-primary text-white hover:bg-primaryHover focus:ring-primary/50 shadow-soft",
    secondary: "bg-white text-textPrimary border border-border hover:bg-background focus:ring-border shadow-sm",
    success: "bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-500/50 shadow-soft",
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className={`${baseClasses} ${variants[variant]}`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Icon className="h-4 w-4" />
      )}
      {label}
    </button>
  );
}
