import React from 'react';
import { FruitWeaponId } from '../game/types';

export const FruitWeaponSvg: React.FC<{
  id: FruitWeaponId | 'durian';
  className?: string;
}> = ({ id, className = 'w-7 h-7' }) => {
  switch (id) {
    case 'jeruk':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Leaf */}
          <path
            d="M18 8 C20 3, 27 3, 26 8 C23 10, 20 10, 18 8 Z"
            fill="#4ade80"
            stroke="#14532d"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Body */}
          <circle cx="18" cy="20" r="11.5" fill="#fb923c" stroke="#7c2d12" strokeWidth="2.4" />
          {/* Shine */}
          <ellipse cx="13.5" cy="15.5" rx="3.5" ry="2" transform="rotate(-25 13.5 15.5)" fill="#ffedd5" opacity="0.85" />
          {/* Cute face */}
          <circle cx="14.5" cy="20" r="1.4" fill="#431407" />
          <circle cx="21.5" cy="20" r="1.4" fill="#431407" />
          <path d="M16 23 Q18 25 20 23" fill="none" stroke="#431407" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'semangka':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Outer green rind */}
          <path
            d="M4 13 A14 14 0 0 0 32 13 Z"
            fill="#22c55e"
            stroke="#14532d"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Light rind ring */}
          <path d="M6.5 13 A11.5 11.5 0 0 0 29.5 13 Z" fill="#bbf7d0" />
          {/* Juicy red flesh */}
          <path d="M8 13 A10 10 0 0 0 28 13 Z" fill="#f43f5e" />
          {/* Cute eyes & seeds */}
          <circle cx="14" cy="17" r="1.3" fill="#1e293b" />
          <circle cx="22" cy="17" r="1.3" fill="#1e293b" />
          <path d="M16.5 19.5 Q18 21 19.5 19.5" fill="none" stroke="#1e293b" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="11" cy="15" r="1" fill="#1e293b" />
          <circle cx="25" cy="15" r="1" fill="#1e293b" />
        </svg>
      );
    case 'pisang':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M7 24 C14 29, 27 23, 29 9 C24 14, 15 17, 10 15 C7 18, 6 22, 7 24 Z"
            fill="#fde047"
            stroke="#854d0e"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="27" y="6" width="3.5" height="4" rx="1" fill="#713f12" />
          <path d="M12 22 C17 23, 22 20, 24 15" fill="none" stroke="#fef9c3" strokeWidth="2" strokeLinecap="round" />
          <circle cx="15" cy="20" r="1.2" fill="#713f12" />
          <circle cx="20" cy="18.5" r="1.2" fill="#713f12" />
        </svg>
      );
    case 'nanas':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Leafy crown */}
          <path
            d="M11 12 L14 4 L18 9 L22 4 L25 12 Z"
            fill="#4ade80"
            stroke="#14532d"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Body */}
          <ellipse cx="18" cy="22" rx="9" ry="10.5" fill="#facc15" stroke="#854d0e" strokeWidth="2.4" />
          <path d="M12 18 L24 25 M12 25 L24 18" stroke="#ca8a04" strokeWidth="1.5" opacity="0.6" />
          {/* Cute eyes */}
          <circle cx="15" cy="21" r="1.3" fill="#422006" />
          <circle cx="21" cy="21" r="1.3" fill="#422006" />
          <path d="M16.5 24 Q18 25.5 19.5 24" fill="none" stroke="#422006" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'durian':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M18 4 L21 9 L27 7 L26 13 L31 16 L27 21 L29 27 L23 27 L20 32 L18 28 L14 32 L12 27 L6 27 L9 21 L5 16 L10 13 L9 7 L15 9 Z"
            fill="#a3e635"
            stroke="#365314"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18.5" r="6.5" fill="#d9f99d" opacity="0.65" />
          <circle cx="15.5" cy="18" r="1.3" fill="#1a2e05" />
          <circle cx="20.5" cy="18" r="1.3" fill="#1a2e05" />
          <path d="M16.5 21 Q18 22.5 19.5 21" fill="none" stroke="#1a2e05" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
};

export const HeartIconSvg: React.FC<{ filled: boolean; className?: string }> = ({
  filled,
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 20.5 C12 20.5 3.5 15 3.5 8.8 C3.5 5.8 5.8 3.5 8.5 3.5 C10.2 3.5 11.4 4.4 12 5.6 C12.6 4.4 13.8 3.5 15.5 3.5 C18.2 3.5 20.5 5.8 20.5 8.8 C20.5 15 12 20.5 12 20.5 Z"
      fill={filled ? '#fb7185' : '#292524'}
      stroke={filled ? '#9f1239' : '#57534e'}
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {filled && (
      <ellipse cx="8" cy="8" rx="2" ry="1.2" transform="rotate(-30 8 8)" fill="#ffe4e6" opacity="0.85" />
    )}
  </svg>
);

export const ShieldCoconutSvg: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 3 L19.5 6 V12 C19.5 16.5 16 19.8 12 21 C8 19.8 4.5 16.5 4.5 12 V6 L12 3 Z"
      fill="#34d399"
      stroke="#064e3b"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="11.5" r="3" fill="#ecfdf5" opacity="0.85" />
  </svg>
);

export const StarScoreSvg: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 2.5 L14.9 8.4 L21.4 9.3 L16.7 13.9 L17.8 20.4 L12 17.3 L6.2 20.4 L7.3 13.9 L2.6 9.3 L9.1 8.4 Z"
      fill="#fde047"
      stroke="#a16207"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);
