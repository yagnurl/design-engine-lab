export type PointerIcon = "arrow" | "open" | "closed";

const SIZE = 42;

const jsx = {
  arrow: { hot: [5, 3], shape: <path d="M5 3 L5 25 L10.5 20 L14 28 L18 26.3 L14.6 18.6 L22 18.4 Z" fill="#111" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"/> },
  open: { hot: [16, 16], shape: <path fill="#fff" stroke="#111" strokeWidth="1.6" strokeLinejoin="round" d="M10 29 C7 25 4 20 3.5 17.5 C3.2 15.5 5.6 15 7 16.8 L9.5 19.5 L9 8 C9 5.6 12.4 5.6 12.6 8 L13.2 15 L13.6 5.4 C13.7 3 17.1 3 17.2 5.4 L17.4 15 L18.6 6.6 C19 4.3 22.2 4.7 22.1 7 L21.4 16 L23.6 10.6 C24.5 8.5 27.4 9.5 26.8 11.8 L24.6 21 C24 25 23 27 21.5 29 Z"/> },
  closed: { hot: [16, 16], shape: <path fill="#fff" stroke="#111" strokeWidth="1.6" strokeLinejoin="round" d="M10 29 C8 26 6.5 23 6.5 20 C6.3 17 8 15.5 9.5 16.5 L9.5 13 C9.6 10.8 12.8 10.8 13 13 C13.1 10.3 16.8 10.3 17 13 C17.2 10.8 20.6 11 20.8 13.4 C21.2 11.6 24.4 12 24.3 14.6 L24 21 C23.6 25 22.6 27 21.5 29 Z"/> },
};

export const Pointer: React.FC<{ x: number; y: number; icon: PointerIcon; scale: number }> = ({
  x,
  y,
  icon,
  scale,
}) => {
  const { hot, shape } = jsx[icon];
  const size = SIZE * scale;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      style={{
        position: "absolute",
        left: x - (hot[0] * size) / 32,
        top: y - (hot[1] * size) / 32,
        filter: "drop-shadow(0 2px 3px rgba(0,0,0,.35))",
      }}
    >
      {shape}
    </svg>
  );
};
