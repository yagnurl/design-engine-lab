import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import track from "../public/footage/track.json";
import { Pointer, type PointerIcon } from "./Pointer";

/**
 * A screen recording of the lace piece: the captured frames, with the pointer
 * drawn back on top. See README.md for how the footage is made.
 */
export const LaceDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { x, y, icon } = track[Math.min(frame, track.length - 1)];

  return (
    <AbsoluteFill style={{ backgroundColor: "#f4f3f0" }}>
      <Img src={staticFile(`footage/f${String(frame).padStart(4, "0")}.jpg`)} />
      <Pointer
        x={x}
        y={y}
        icon={icon as PointerIcon}
        // Leaves before the camera starts moving in.
        opacity={interpolate(frame, [7.6 * fps, 8 * fps], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })}
      />
    </AbsoluteFill>
  );
};
