import { NativeModule, requireNativeModule } from 'expo';

export type OpenedFile = {
  uri: string;
  name: string;
  kind: 'video' | 'audio';
};

type OpenEvents = {
  onOpen: (file: OpenedFile) => void;
};

declare class OpenModule extends NativeModule<OpenEvents> {
  takeInitial(): OpenedFile | null;
  videoShape(uri: string): Promise<'landscape' | 'portrait' | null>;
}

export default requireNativeModule<OpenModule>('Open');