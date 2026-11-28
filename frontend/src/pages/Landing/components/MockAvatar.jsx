import React from "react";

const PALETTE = [
    { bg: "#DCE8FB", skin: "#E8B48F", hair: "#1F2937", shirt: "#0F2447" },
    { bg: "#FDE9D2", skin: "#C98B62", hair: "#111827", shirt: "#2563EB" },
    { bg: "#E2F3E6", skin: "#F0C4A0", hair: "#3B2A1E", shirt: "#334155" },
    { bg: "#EADFF7", skin: "#8D5A3C", hair: "#0B0B0B", shirt: "#1D68FE" },
];

export const MockAvatar = ({ variant = 0, size = 24, className = "" }) => {
    const c = PALETTE[variant % PALETTE.length];
    return (
        <svg width={size} height={size} viewBox="0 0 40 40" className={`shrink-0 rounded-full ${className}`} aria-hidden="true">
            <rect width="40" height="40" fill={c.bg} />
            <path d="M5 40c1-9 7-13 15-13s14 4 15 13z" fill={c.shirt} />
            <rect x="17" y="21" width="6" height="7" rx="2" fill={c.skin} />
            <circle cx="20" cy="16" r="7.2" fill={c.skin} />
            <path d="M12.6 15.5c0-5 3.2-8 7.6-8s7.2 3 7.2 8c-1.6-2.4-3.8-3.6-7.2-3.6s-5.6 1.2-7.6 3.6z" fill={c.hair} />
        </svg>
    );
};

export default MockAvatar;
