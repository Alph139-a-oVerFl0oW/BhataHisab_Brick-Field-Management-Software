/** The mark: an open khata whose two pages are laid in brick courses, with the kiln chimney standing at its spine. */
export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="mark">
      <path className="m-smoke" d="M33 13c0-5 7-4 7-9 5 5 1 11-4 12z" />
      <path className="m-stack" d="M28 17h8l2 39H26z" />
      <path className="m-band" d="M27.8 22h8.4l.2 3.5h-8.8z" />
      <g className="m-page">
        <path d="M4 28l9 1.6v7L4 35zM15 30l9 1.6v7L15 37zM4 38l5 .9v7L4 45zM11 39.300l13 2.300v7l-13-2.300zM4 48l9 1.600v7L4 55zM15 50l9 1.600v7L15 57z" />
        <path d="M60 28l-9 1.600v7l9-1.600zM49 30l-9 1.600v7l9-1.600zM60 38l-5 .9v7l5-.9zM53 39.300l-13 2.300v7l13-2.300zM60 48l-9 1.600v7l9-1.600zM49 50l-9 1.600v7l9-1.600z" />
      </g>
    </svg>
  );
}

/** The name is always written the same way, in every language. */
export const Wordmark = () => <span className="wordmark" aria-label="BhataHishab"><b aria-hidden="true">Bhata</b><i aria-hidden="true">Hishab</i></span>;
