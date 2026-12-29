interface Props {
  size?: number;
  className?: string;
}

export function LeadHunterLogo({ size = 34, className = "" }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="LeadHunter Logo"
    >
      <rect width="64" height="64" rx="14" fill="#3D2C22" />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="12.5"
        stroke="#EFE4D2"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />
      <path
        d="M16 25V18C16 16.8954 16.8954 16 18 16H25"
        stroke="#EFE4D2"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M48 39V46C48 47.1046 47.1046 48 46 48H39"
        stroke="#EFE4D2"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M23 21V42C23 43.1046 23.8954 44 25 44H42"
        stroke="#EFE4D2"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M34 30L46 18M46 18H37.5M46 18V26.5"
        stroke="#FF5A4E"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="31.5" cy="32.5" r="3.5" fill="#FF5A4E" />
    </svg>
  );
}
