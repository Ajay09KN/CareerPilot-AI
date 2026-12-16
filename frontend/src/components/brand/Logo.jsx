import { useId } from 'react';
import { Link } from 'react-router-dom';
import { WORDMARK, PLANE_PATH } from './paths';

/**
 * CareerPilot logo.
 *  - variant="full": the wordmark; the dot of the "i" in "Pilot" is a small airplane that flies out along a dashed flight path.
 *  - variant="icon": an open "C" with the airplane leaving through its opening.
 * Letters are outlined paths (no font dependency); "Career" uses currentColor so it adapts to light/dark themes.
 */
export function Logo({ variant = 'full', className = 'h-9', to, title = 'CareerPilot AI' }) {
  const id = useId().replace(/:/g, '');
  const gradient = (
    <defs>
      <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8B5CF6" />
        <stop offset="1" stopColor="#22D3EE" />
      </linearGradient>
    </defs>
  );

  const svg =
    variant === 'icon' ? (
      // <svg viewBox="0 0 64 64" className={`${className} relative top-[4px]`} role="img" aria-label={title}>
      //   {gradient}
      //   <rect width="64" height="64" rx="16" fill="#0F0A1F" />
      //   <rect x="1" y="1" width="62" height="62" rx="15" fill="none" stroke={`url(#g${id})`} strokeOpacity=".55" strokeWidth="2" />
      //   <path d="M45.6 40.6A15.5 15.5 0 1 1 37 23.4" fill="none" stroke={`url(#g${id})`} strokeWidth="5.2" strokeLinecap="round" />
      //   <g transform="translate(43.5 21.5) rotate(45) scale(1.22) translate(-12 -12)">
      //     <path d={PLANE_PATH} fill={`url(#g${id})`} />
      //   </g>
      // </svg>
      <img
        src="/careerPilotLogo.png"
        className={`${className} relative top-[4px] drop-shadow-[0_0_6px_rgba(34,211,238,0.30)]`}
        alt={title}
      />
    ) : (
      <svg viewBox={WORDMARK.viewBox} className={className} role="img" aria-label={title}>
        {gradient}
        <path d={WORDMARK.trailD} fill="none" stroke="rgb(var(--accent))" strokeWidth="3.2" strokeLinecap="round" strokeDasharray="1 8" />
        <path d={WORDMARK.careerD} fill="currentColor" />
        <path d={WORDMARK.pilotD} fill={`url(#g${id})`} />
        <g transform={WORDMARK.planeTransform}>
          <path d={PLANE_PATH} fill={`url(#g${id})`} />
        </g>
      </svg>
    );

  if (to) {
    return (
      <Link to={to} className="inline-flex items-center rounded-lg text-ink" aria-label={`${title} home`}>
        {svg}
      </Link>
    );
  }
  return <span className="inline-flex items-center text-ink">{svg}</span>;
}
