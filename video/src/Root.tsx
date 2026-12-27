import { Composition } from "remotion";
import { LaceDemo } from "./LaceDemo";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="LaceDemo"
    component={LaceDemo}
    durationInFrames={526}
    fps={30}
    width={1920}
    height={1080}
  />
);
