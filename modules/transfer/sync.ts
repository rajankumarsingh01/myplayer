import { NativeModule, requireNativeModule } from 'expo';

type SyncEvents = {
  onPeers: (event: { count: number }) => void;
  onMessage: (event: { data: string }) => void;
  onClosed: (event: { message: string }) => void;
};

declare class SyncModule extends NativeModule<SyncEvents> {
  startHost(): Promise<{ qr: string }>;
  join(ip: string, token: string, fp: string): Promise<void>;
  broadcast(data: string): void;
  stop(): void;
}

export default requireNativeModule<SyncModule>('Sync');