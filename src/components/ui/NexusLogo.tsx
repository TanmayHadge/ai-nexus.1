import React from 'react';

interface NexusLogoProps {
    size?: number;
}

export const NexusLogo: React.FC<NexusLogoProps> = ({ size = 34 }) => {
    const iconSize = Math.round(size * 0.62);
    const radius = Math.round(size * 0.28);

    return (
        <div
            aria-hidden="true"
            style={{
                width: size,
                height: size,
                borderRadius: radius,
                flexShrink: 0,
                background: 'linear-gradient(160deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.02) 100%), #121214',
                border: '1px solid rgba(255,255,255,0.18)',
                boxShadow: '0 4px 14px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.22)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <svg
                width={iconSize}
                height={iconSize}
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
            >
                <path d="M2 2H16.2L13.4 4.8H2V2Z" fill="#E4E4E7" />
                <path d="M22 2V16.2L19.2 13.4V2H22Z" fill="#E4E4E7" />
                <path d="M22 22H7.8L10.6 19.2H22V22Z" fill="#E4E4E7" />
                <path d="M2 22V7.8L4.8 10.6V22H2Z" fill="#E4E4E7" />
                <path d="M12 7.5L16.5 12L12 16.5L7.5 12Z" fill="#FFFFFF" />
            </svg>
        </div>
    );
};
