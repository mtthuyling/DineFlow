import React from 'react';

interface DineFlowLogoProps {
  size?: number;
  rounded?: 'circle' | 'rounded';
  withShadow?: boolean;
}

/**
 * Logo chính thức của toàn hệ thống DineFlow (Nắp úp thức ăn kèm nĩa âm bản)
 */
export const DineFlowLogo: React.FC<DineFlowLogoProps> = ({
  size = 38,
  rounded = 'rounded',
  withShadow = true,
}) => {
  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: rounded === 'circle' ? '50%' : `${Math.round(size * 0.26)}px`,
        background: '#FCF9EA',
        border: '1px solid #e4dfd0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
        boxShadow: withShadow ? '0 3px 10px rgba(212, 51, 38, 0.16)' : 'none',
      }}
    >
      <img
        src="/dineflow-logo.svg"
        alt="Logo DineFlow"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
        }}
      />
    </div>
  );
};

