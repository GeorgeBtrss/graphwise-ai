export function Brand() {
  return (
    <strong className="brand">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        aria-hidden="true"
        fill="var(--accent)"
      >
        <path
          d="M4 16 16 4 28 16 16 28Z M4 16H28"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
        />
        <circle cx="4" cy="16" r="4" />
        <circle cx="28" cy="16" r="4" />
        <circle cx="16" cy="4" r="4" />
        <circle cx="16" cy="28" r="4" />
      </svg>
      Graphwise
    </strong>
  );
}
