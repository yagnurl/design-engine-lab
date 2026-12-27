import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import track from "../public/footage-like/track.json";
import { Pointer } from "./Pointer";

/** A screen recording of the like piece: the captured frames and the pointer that clicks the heart. */
export const LikeDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { x, y, opacity, down } = track[Math.min(frame, track.length - 1)];

  return (
    <AbsoluteFill style={{ backgroundColor: "#fff" }}>
      <Img src={staticFile(`footage-like/f${String(frame).padStart(4, "0")}.jpg`)} />
      <AbsoluteFill style={{ opacity }}>
        <Pointer x={x} y={y} icon="arrow" scale={down ? 0.85 : 1} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
