/**
 * Official institutional crest logo for Aditya Institute of Technology and Management (AITAM).
 */
export default function AitamLogo({ size = 44, variant = 'light', className = '' }) {
  const isDarkBg = variant === 'dark';

  return (
    <span
      className={`aitam-logo-frame ${isDarkBg ? 'is-dark-surface' : 'is-light-surface'} ${className}`.trim()}
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
      }}
      role="img"
      aria-label="AITAM Official Logo"
    >
      <img
        src="/images/aitam-logo.jpg"
        alt="AITAM — Aditya Institute of Technology and Management"
        className="aitam-logo-img"
      />
    </span>
  );
}
