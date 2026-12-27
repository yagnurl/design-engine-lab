import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import track from "../public/footage-wiper/track.json";

/**
 * The wiper piece as if recorded from a phone: the captured frames, a touch dot
 * where the finger is, and one gentle push in while the wiper works.
 */
export const WiperDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { x, y, opacity, down } = track[Math.min(frame, track.length - 1)];
  const size = down ? 40 : 50;

  return (
    <AbsoluteFill style={{ backgroundColor: "#f4f3f0" }}>
      <AbsoluteFill
        style={{
          transformOrigin: "50% 52%",
          scale: interpolate(frame, [5.9 * fps, 7 * fps, 8 * fps, 9.2 * fps], [1, 1.16, 1.16, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.inOut(Easing.ease),
          }),
        }}
      >
        {/* Shot at twice the size. */}
        <Img
          src={staticFile(`footage-wiper/f${String(frame).padStart(4, "0")}.jpg`)}
          style={{ width: "100%", height: "100%" }}
        />
        <div
          style={{
            position: "absolute",
            left: x - size / 2,
            top: y - size / 2,
            width: size,
            height: size,
            borderRadius: "50%",
            opacity,
            background: down ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.45)",
            border: "2px solid rgba(255,255,255,0.95)",
            boxShadow: "0 0 0 1px rgba(20,22,30,0.3), 0 6px 16px rgba(10,12,30,0.3)",
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
