import { Composition } from "remotion";
import { LaceDemo } from "./LaceDemo";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="LaceDemo"
    component={LaceDemo}
    durationInFrames={481}
    fps={30}
    width={1920}
    height={1080}
  />
);
