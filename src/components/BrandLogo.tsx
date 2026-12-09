import React from "react";

export interface BrandLogoProps {
  className?: string;
  alt?: string;
}

/**
 * Renders the Goal Recall brand mark from `/logo.png`.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = "w-8 h-8 rounded-[6px]",
  alt = "Goal Recall",
}) => {
  return (
    <img
      src="/logo.png"
      alt={alt}
      className={`object-cover shrink-0 select-none ${className}`}
      draggable={false}
    />
  );
};
