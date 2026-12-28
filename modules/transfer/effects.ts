import { NativeModule, requireNativeModule } from 'expo';
import type { VideoPlayer } from 'expo-video';

declare class EffectsModule extends NativeModule {
  apply(player: VideoPlayer, boost: number, gains: number[]): Promise<boolean>;
}

export default requireNativeModule<EffectsModule>('Effects');