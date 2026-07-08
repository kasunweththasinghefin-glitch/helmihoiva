import React from 'react';

interface LogoProps {
  className?: string;
  src?: string | null;
}

const Logo: React.FC<LogoProps> = ({ className = "w-8 h-8", src }) => {
  const [error, setError] = React.useState(false);

  if (src && !error) {
    return (
      <img 
        src={src} 
        alt="Helmi Hoiva & Kotiapu Logo" 
        className={`${className} object-contain rounded-lg`}
        referrerPolicy="no-referrer"
        onError={() => setError(true)}
      />
    );
  }

  // Default SVG Logo with a heart and a plus sign
  return (
    <div className={`${className} relative flex items-center justify-center bg-emerald-600 rounded-xl shadow-sm overflow-hidden`}>
      <svg 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="2" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        className="w-3/4 h-3/4 text-white opacity-20 absolute -right-1 -bottom-1 rotate-12"
      >
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
      <svg 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="3" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        className="w-1/2 h-1/2 text-white relative z-10"
      >
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    </div>
  );
};

export default Logo;
