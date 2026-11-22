import React from "react";

export function TrustWalletLogo({ className = "w-10 h-10" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center flex-shrink-0 ${className}`}>
      <svg viewBox="0 0 48 48" className="w-full h-full">
        <defs>
          <linearGradient id="twg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0500ff" />
            <stop offset="1" stopColor="#3375ff" />
          </linearGradient>
        </defs>
        <path
          fill="url(#twg)"
          d="M24 3.5c5.4 4.3 11.2 6.3 17.5 6.3v15.2c0 9.6-6.9 16.4-17.5 19.9C13.4 41.4 6.5 34.6 6.5 25V9.8C12.8 9.8 18.6 7.8 24 3.5z"
        />
        <path
          fill="#fff"
          d="M24 10.2c3.6 2.7 7.4 4.1 11.2 4.4v10.2c0 6.1-4.3 10.6-11.2 13.2-6.9-2.6-11.2-7.1-11.2-13.2V14.6c3.8-.3 7.6-1.7 11.2-4.4z"
          opacity=".96"
        />
        <path
          fill="url(#twg)"
          d="M24 15.6c2.2 1.6 4.4 2.5 6.6 2.8v6.7c0 3.7-2.5 6.4-6.6 8-4.1-1.6-6.6-4.3-6.6-8v-6.7c2.2-.3 4.4-1.2 6.6-2.8z"
        />
      </svg>
    </div>
  );
}

