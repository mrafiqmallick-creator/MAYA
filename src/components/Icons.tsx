export function MayaLogo({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <path
        d="M16 2C16.95 10.65 21.35 15.05 30 16C21.35 16.95 16.95 21.35 16 30C15.05 21.35 10.65 16.95 2 16C10.65 15.05 15.05 10.65 16 2Z"
        fill="var(--accent)"
      />
    </svg>
  );
}
