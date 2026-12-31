/** Two sides of a door, and the measure across the opening. */
export const Symbol = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path d="M2 3H8V29H2ZM24 3H30V29H24Z" fill="currentColor" />
    <path d="M10 16L15 10.5V14H17V10.5L22 16L17 21.5V18H15V21.5Z" fill="var(--paint, #c2185b)" />
  </svg>
);
export const Logo = () => <span className="logo"><Symbol size={30} /><span>Clearwidth</span></span>;
