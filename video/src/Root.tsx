import { Composition } from "remotion";
import { LaceDemo } from "./LaceDemo";
import { LikeDemo } from "./LikeDemo";
import { WiperDemo } from "./WiperDemo";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="LaceDemo"
      component={LaceDemo}
      durationInFrames={481}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="WiperDemo"
      component={WiperDemo}
      durationInFrames={457}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="LikeDemo"
      component={LikeDemo}
      durationInFrames={336}
      fps={30}
      width={1920}
      height={1080}
    />
  </>
);
