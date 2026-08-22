/// The handful of Material Icons the Flutter app uses, drawn as inline SVGs
/// (24x24 viewBox, Material Symbols paths).
interface IconProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

function svg(path: string, { size = 24, className, style }: IconProps = {}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

export function ErrorOutlineIcon(props: IconProps) {
  return svg(
    "M11 15h2v2h-2v-2zm0-8h2v6h-2V7zm.99-5C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z",
    props,
  );
}

export function WifiOffIcon(props: IconProps) {
  return svg(
    "M23.64 7c-.45-.34-4.93-4-11.64-4-1.5 0-2.89.19-4.15.48L18.18 13.8 23.64 7zm-6.6 8.22L3.27 1.44 2 2.72l2.05 2.06C1.91 5.76.59 6.82.36 7l11.63 14.49.01.01.01-.01 3.9-4.86 3.32 3.32 1.27-1.27-3.46-3.46z",
    props,
  );
}

export function MoreVertIcon(props: IconProps) {
  return svg(
    "M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
    props,
  );
}

export function ArrowBackIosIcon(props: IconProps) {
  return svg("M11.67 3.87L9.9 2.1 0 12l9.9 9.9 1.77-1.77L3.54 12z", props);
}

export function CloseIcon(props: IconProps) {
  return svg(
    "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    props,
  );
}

export function PersonIcon(props: IconProps) {
  return svg(
    "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
    props,
  );
}

export function RefreshIcon(props: IconProps) {
  return svg(
    "M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
    props,
  );
}

export function CheckCircleOutlineIcon(props: IconProps) {
  return svg(
    "M16.59 7.58L10 14.17l-2.59-2.58L6 13l4 4 8-8zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z",
    props,
  );
}

export function CheckBoxIcon(props: IconProps) {
  return svg(
    "M19 3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z",
    props,
  );
}

export function CheckBoxOutlineBlankIcon(props: IconProps) {
  return svg(
    "M19 5v14H5V5h14m0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z",
    props,
  );
}

export function KeyboardArrowRightSharpIcon(props: IconProps) {
  return svg("M8 4l9 8-9 8V4z", props);
}

export function ArrowDropDownIcon(props: IconProps) {
  return svg("M7 10l5 5 5-5z", props);
}
