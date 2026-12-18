/** Simple SVG shapes for the 404 / error pages. */
export function ErrorArt({ kind }: { kind: "404" | "error" }) {
  return (
    <svg aria-hidden viewBox="0 0 320 200" className="mx-auto w-72 max-w-full">
      <circle cx="160" cy="100" r="86" className="fill-primary-soft" />
      <circle cx="248" cy="48" r="14" className="fill-bid" />
      <circle cx="64" cy="150" r="9" className="fill-brand-400" />
      <rect x="92" y="62" width="136" height="92" rx="16" className="fill-card stroke-brand-600" strokeWidth="3" />
      <rect x="108" y="78" width="44" height="34" rx="8" className="fill-brand-100" />
      <rect x="162" y="80" width="50" height="7" rx="3.5" className="fill-brand-300" />
      <rect x="162" y="96" width="34" height="7" rx="3.5" className="fill-brand-100" />
      {kind === "404" ? (
        <g className="stroke-brand-700" strokeWidth="5" strokeLinecap="round" fill="none">
          <circle cx="146" cy="130" r="13" className="fill-card" />
          <path d="M156 140l16 16" />
        </g>
      ) : (
        <g className="stroke-danger" strokeWidth="5" strokeLinecap="round" fill="none">
          <circle cx="160" cy="132" r="16" className="fill-card" />
          <path d="M160 124v10M160 140v1" />
        </g>
      )}
    </svg>
  );
}
