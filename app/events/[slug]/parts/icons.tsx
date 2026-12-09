// The line icons used by the event page design.
import type { SVGProps } from "react";

type P = { size?: number; sw?: number } & SVGProps<SVGSVGElement>;
const Line = ({ size = 16, sw = 2, children, ...rest }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>{children}</svg>
);

export const CalendarIcon = (p: P) => <Line {...p}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></Line>;
export const CalendarAddIcon = (p: P) => <Line {...p}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5" /></Line>;
export const ClockIcon = (p: P) => <Line {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Line>;
export const PinIcon = (p: P) => <Line {...p}><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></Line>;
export const HouseIcon = (p: P) => <Line {...p}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></Line>;
export const ExternalIcon = (p: P) => <Line {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></Line>;
export const ArrowIcon = (p: P) => <Line {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Line>;
export const HeartIcon = (p: P) => <Line {...p}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></Line>;
export const ShareIcon = (p: P) => <Line {...p}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" /></Line>;
export const ShieldIcon = (p: P) => <Line {...p}><path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></Line>;
export const CheckIcon = (p: P) => <Line sw={2.6} {...p}><path d="m5 12 4.5 4.5L19 7" /></Line>;

export const PlayIcon = () => <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg>;
export const SoundIcon = ({ muted }: { muted: boolean }) => (
  <Line size={16}>
    <path d="M11 5 6 9H3v6h3l5 4z" />
    <path d={muted ? "m16 9 5 6M21 9l-5 6" : "M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"} />
  </Line>
);
export const SparkIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" /><circle cx="19" cy="4.5" r="1.4" /></svg>;
export const StarIcon = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>;
export const VerifiedIcon = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="#3d9bff" aria-hidden="true"><path d="M12 1l2.6 2.2 3.4-.4.9 3.3 3 1.7-1.3 3.2 1.3 3.2-3 1.7-.9 3.3-3.4-.4L12 23l-2.6-2.2-3.4.4-.9-3.3-3-1.7L3.4 12 2.1 8.8l3-1.7.9-3.3 3.4.4z" /><path d="m8 12 3 3 5-6" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

// Decorative barcode on the ticket stub: [x, width] pairs.
const BARS: [number, number][] = [[0,2],[4,3],[8,1],[10,2],[13,1],[15,1],[19,3],[23,1],[25,3],[29,1],[32,1],[36,1],[39,1],[42,2],[47,1],[49,2],[53,1],[56,2],[59,1],[61,1],[65,3],[70,3],[76,2],[80,1],[83,1],[85,2],[90,2],[95,2],[98,1],[102,1],[105,1],[109,3],[113,1],[116,2],[120,3],[126,1],[128,2],[133,1],[135,2],[140,2],[145,2],[148,3],[153,1],[155,3],[159,1],[162,1],[165,3],[171,3],[175,1],[179,3],[184,1],[188,2],[193,2],[198,1]];
export const Barcode = () => (
  <svg viewBox="0 0 200 34" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">
    {BARS.map(([x, w]) => <rect key={x} x={x} width={w} height="34" />)}
  </svg>
);
