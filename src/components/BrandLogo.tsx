import React from 'react';

interface BrandLogoProps {
  className?: string;
  size?: number;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '', size = 36 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Shield base */}
      <path
        d="M20 3L6 8.5V19.2C6 27.9 11.9 35.6 20 38C28.1 35.6 34 27.9 34 19.2V8.5L20 3Z"
        fill="#0F2544"
        stroke="#0D9488"
        strokeWidth="2"
      />
      {/* Medical Cross */}
      <rect x="17.2" y="10" width="5.6" height="14" rx="1.2" fill="#FFFFFF" />
      <rect x="13" y="14.2" width="14" height="5.6" rx="1.2" fill="#FFFFFF" />
      {/* Financial Audit Checkmark Badge */}
      <circle cx="28" cy="27.5" r="7.5" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.6" />
      <path
        d="M24.6 27.5L26.9 29.8L31.6 25"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
