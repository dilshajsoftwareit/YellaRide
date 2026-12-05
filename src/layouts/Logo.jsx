// src/layouts/Logo.jsx
// White rounded badge with a peacock "Y" and a feather-eye dot.
export default function Logo({ size = 42 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="YellaRide"
    >
      <rect width="48" height="48" rx="13" fill="#ffffff" />
      <path
        d="M13 13 L24 27 L35 13 M24 27 V37"
        fill="none"
        stroke="#0a7c8c"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="35" cy="13" r="3.4" fill="#1fa37a" stroke="#ffffff" strokeWidth="1.5" />
    </svg>
  );
}