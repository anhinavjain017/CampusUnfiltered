export function BrandMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" className="fill-[#0B132B] dark:fill-[#2563EB]" />
      <path
        d="M11 24V12.5C11 11.67 11.67 11 12.5 11H23.5"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M16.5 24V17.5C16.5 16.67 17.17 16 18 16H24.5"
        stroke="#60A5FA"
        className="dark:stroke-[#DBEAFE]"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="24" cy="23" r="2.5" fill="white" />
    </svg>
  );
}
