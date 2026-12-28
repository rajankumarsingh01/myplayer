import { NativeModule, requireNativeModule } from 'expo';

type Kind = 'video' | 'audio';

export type PrivateFile = {
  name: string;
  uri: string;
  kind: Kind;
  size: number;
};

declare class ToolsModule extends NativeModule {
  trim(id: string, name: string, startMs: number, endMs: number): Promise<string | null>;
  extractAudio(id: string, name: string): Promise<string | null>;
  hide(id: string, kind: Kind, name: string): Promise<string | null>;
  exists(id: string, kind: Kind): Promise<boolean>;
  privateList(): Promise<PrivateFile[]>;
  removePrivate(kind: Kind, name: string): Promise<boolean>;
  restore(kind: Kind, name: string): Promise<boolean>;
}

export default requireNativeModule<ToolsModule>('Tools');