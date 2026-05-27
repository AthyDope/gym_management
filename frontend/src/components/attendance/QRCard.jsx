import React from 'react';
import { Download } from 'lucide-react';
import { API_BASE_URL } from '../../services/api';

export default function QRCard({ member, onClose }) {
  if (!member) return null;
  
  const qrUrl = `${API_BASE_URL}/attendance/qr/${member.member_id}`;

  return (
    <div className="fixed inset-0 bg-textPrimary/20 backdrop-blur-sm flex justify-center items-center z-50 p-4">
      <div className="bg-card w-full max-w-sm rounded-2xl shadow-2xl border border-border overflow-hidden flex flex-col relative animate-fadein">
        
        {/* Header Ribbon */}
        <div className="h-24 bg-gradient-to-r from-primary to-blue-600 relative flex justify-center pt-6">
          <button onClick={onClose} className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors">
             ✕
          </button>
          <h2 className="text-white font-bold tracking-widest text-lg uppercase">GYMFLOW ID</h2>
        </div>
        
        {/* Profile Avatar overlapping header */}
        <div className="absolute top-12 left-1/2 -translate-x-1/2 w-20 h-20 bg-white rounded-full p-1 shadow-md">
          <div className="w-full h-full rounded-full bg-background flex justify-center items-center overflow-hidden">
            {member.profile_photo ? (
               <img src={member.profile_photo} alt="Profile" className="w-full h-full object-cover" />
            ) : (
               <span className="text-2xl font-bold text-textSecondary">{member.full_name.charAt(0)}</span>
            )}
          </div>
        </div>

        {/* Card Body */}
        <div className="pt-12 pb-6 px-6 flex flex-col items-center text-center">
          <h3 className="text-xl font-bold text-textPrimary">{member.full_name}</h3>
          <p className="text-sm font-mono text-textSecondary mt-1">{member.member_id}</p>
          
          <div className="mt-4 px-4 py-1.5 bg-background border border-border rounded-full text-xs font-medium text-textPrimary flex gap-2">
             <span>Plan: <span className="font-semibold text-primary">{member.membership_plan || 'Standard'}</span></span>
          </div>
          
          <div className="mt-8 border-2 border-dashed border-border rounded-xl p-3 bg-white w-48 h-48 flex justify-center items-center relative group">
             <img src={qrUrl} alt="QR Code" className="w-full h-full object-contain" />
             
             {/* Download Overlay */}
             <a href={qrUrl} download={`GYM_ID_${member.member_id}.png`} target="_blank" rel="noreferrer" 
                className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex flex-col items-center justify-center text-white cursor-pointer backdrop-blur-[2px]">
               <Download size={24} className="mb-2" />
               <span className="text-xs font-medium">Download QR</span>
             </a>
          </div>
          
          <p className="text-xs text-textSecondary mt-6">Valid until: <span className="font-medium">{member.expiry_date}</span></p>
        </div>
      </div>
    </div>
  );
}
