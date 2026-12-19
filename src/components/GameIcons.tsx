import React from 'react';

interface IconProps {
  className?: string;
}

export const CoinIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="14" fill="#F59E0B" stroke="#92400E" strokeWidth="2.5" />
    <circle cx="16" cy="16" r="10.5" fill="#FDE047" stroke="#D97706" strokeWidth="1.5" />
    <path d="M13 10h4.5a3.5 3.5 0 0 1 0 7H13v5M11 19h7" stroke="#92400E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

export const EnergyIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M18.5 2L6 18h8.5L12.5 30 26 13.5h-8.5L18.5 2z" fill="#FACC15" stroke="#92400E" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M16.5 6.5L10 15.5h5.5" stroke="#FEF9C3" strokeWidth="1.8" strokeLinecap="round" fill="none" />
  </svg>
);

export const PokeBallIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="14" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.6" />
    <path d="M2.2 16A13.8 13.8 0 0 1 29.8 16z" fill="#EF4444" stroke="#1E293B" strokeWidth="2.4" />
    <line x1="2" y1="16" x2="30" y2="16" stroke="#1E293B" strokeWidth="2.8" />
    <circle cx="16" cy="16" r="4.6" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.6" />
    <circle cx="16" cy="16" r="1.8" fill="#CBD5E1" />
  </svg>
);

export const ShieldIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M16 3L5 7.5v8.5c0 6.8 4.7 11.8 11 14 6.3-2.2 11-7.2 11-14V7.5L16 3z" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M16 6.5v20c4.5-1.8 7.5-5.6 7.5-10.5V9.6L16 6.5z" fill="#0284C7" opacity="0.45" />
    <path d="M17.2 9.5l-4.7 7h3.5l-1.2 6 4.7-7h-3.5l1.2-6z" fill="#FEF08A" />
  </svg>
);

export const SwordIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M26 4l-3 9-11 11-4-4L19 9l7-5z" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M6 21l5 5M4 28l4-4" stroke="#B45309" strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);

export const GymIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M4 13L16 4l12 9v15H4V13z" fill="#F59E0B" stroke="#78350F" strokeWidth="2.4" strokeLinejoin="round" />
    <rect x="8" y="15" width="16" height="13" fill="#FFFBEB" stroke="#78350F" strokeWidth="2" />
    <rect x="13" y="20" width="6" height="8" rx="1" fill="#B45309" />
    <circle cx="16" cy="11" r="3" fill="#FEF08A" stroke="#78350F" strokeWidth="1.8" />
  </svg>
);

export const BondIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M16 3l3.6 8.2 8.9.9-6.7 5.8 2 8.7L16 22l-7.8 4.6 2-8.7-6.7-5.8 8.9-.9L16 3z" fill="#F472B6" stroke="#831843" strokeWidth="2.4" strokeLinejoin="round" />
    <circle cx="16" cy="16" r="3.2" fill="#FEF08A" />
  </svg>
);

export const DiceIcon: React.FC<IconProps> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <rect x="4" y="4" width="28" height="28" rx="7" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.8" />
    <circle cx="12" cy="12" r="2.6" fill="#1E293B" />
    <circle cx="24" cy="12" r="2.6" fill="#1E293B" />
    <circle cx="18" cy="18" r="3.2" fill="#EF4444" />
    <circle cx="12" cy="24" r="2.6" fill="#1E293B" />
    <circle cx="24" cy="24" r="2.6" fill="#1E293B" />
  </svg>
);

export const CrownIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M4 23L7 9l6 6 3-8 3 8 6-6 3 14H4z" fill="#FACC15" stroke="#92400E" strokeWidth="2.4" strokeLinejoin="round" />
    <rect x="5" y="23" width="22" height="4" rx="1.5" fill="#F59E0B" stroke="#92400E" strokeWidth="2" />
  </svg>
);
