import React from 'react';

interface LogoProps {
  size?: number;
  label?: string;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 36,
  label = 'Qist Khata',
  className = '',
}) => {
  const src = size > 192 ? '/icons/icon-512.png' : '/icons/icon-192.png';

  return (
    <img
      src={src}
      width={size}
      height={size}
      alt={label}
      draggable={false}
      className={`block object-cover rounded-[22%] ${className}`.trim()}
    />
  );
};
