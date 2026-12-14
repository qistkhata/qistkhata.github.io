import React from 'react';

interface LogoProps {
  size?: number;
  label?: string;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 36,
  label = 'Qist Khata',
  className,
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      role="img"
      aria-label={label}
      className={className}
    >
      <rect width="512" height="512" rx="112" fill="#0B5D46" />
      <rect x="120" y="128" width="272" height="264" rx="36" fill="#F7F3E8" />
      <path d="M120 164a36 36 0 0 1 36-36h200a36 36 0 0 1 36 36v34H120z" fill="#C9E4D6" />
      <rect x="186" y="104" width="22" height="52" rx="11" fill="#E9B44C" />
      <rect x="304" y="104" width="22" height="52" rx="11" fill="#E9B44C" />
      <rect x="160" y="236" width="140" height="16" rx="8" fill="#C9E4D6" />
      <rect x="160" y="274" width="104" height="16" rx="8" fill="#C9E4D6" />
      <rect x="160" y="312" width="72" height="16" rx="8" fill="#C9E4D6" />
      <circle cx="338" cy="334" r="50" fill="#E9B44C" />
      <path
        d="M314 334l17 17 33-36"
        fill="none"
        stroke="#0B5D46"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
