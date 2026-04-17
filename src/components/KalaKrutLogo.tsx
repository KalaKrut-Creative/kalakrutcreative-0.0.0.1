import React from 'react';

const KalaKrutLogo = ({ className = 'w-32 h-32' }: { className?: string }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <defs>
      <linearGradient
        id="logo_grad"
        x1="0"
        y1="0"
        x2="200"
        y2="200"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0%" stopColor="#06b6d4" />
        <stop offset="50%" stopColor="#8b5cf6" />
        <stop offset="100%" stopColor="#ec4899" />
      </linearGradient>
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="5" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>

    {/* Abstract Art Circle */}
    <circle
      cx="100"
      cy="100"
      r="90"
      stroke="url(#logo_grad)"
      strokeWidth="8"
      fill="#0f172a"
      opacity="0.8"
    />
    <circle
      cx="100"
      cy="100"
      r="70"
      stroke="white"
      strokeWidth="1"
      fill="none"
      opacity="0.2"
      strokeDasharray="4 4"
    />

    {/* Central Swirls representing Creativity */}
    <path
      d="M60 100 Q 100 20, 140 100 T 60 100"
      stroke="white"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
      filter="url(#glow)"
    >
      <animate
        attributeName="stroke-opacity"
        values="1;0.4;1"
        dur="3s"
        repeatCount="indefinite"
      />
    </path>
    <path
      d="M60 100 Q 100 180, 140 100"
      stroke="url(#logo_grad)"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
      opacity="0.8"
    >
      <animate
        attributeName="stroke-opacity"
        values="0.4;1;0.4"
        dur="3s"
        repeatCount="indefinite"
      />
    </path>

    {/* Core Dot */}
    <circle cx="100" cy="100" r="12" fill="white">
      <animate
        attributeName="r"
        values="12;14;12"
        dur="2s"
        repeatCount="indefinite"
      />
    </circle>
    <circle cx="100" cy="100" r="6" fill="#0f172a" />

    {/* Orbiting Satellite (Tech/Web3) */}
    <circle cx="100" cy="20" r="6" fill="#06b6d4">
      <animateTransform
        attributeName="transform"
        type="rotate"
        from="0 100 100"
        to="360 100 100"
        dur="10s"
        repeatCount="indefinite"
      />
    </circle>
  </svg>
);

export default KalaKrutLogo;
