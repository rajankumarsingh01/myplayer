import { NativeModule, requireNativeModule } from 'expo';

type WebEvents = {
  onApprove: (event: { ip: string }) => void;
  onProgress: (event: { name: string; done: number; total: number }) => void;
  onFile: (event: { name: string; ok: boolean; sent?: boolean }) => void;
  onStopped: (event: { message: string }) => void;
};

export type WebSession = { urls: string[]; pin: string; fingerprint?: string; error?: string };

declare class WebModule extends NativeModule<WebEvents> {
  start(): Promise<WebSession>;
  respond(allow: boolean): void;
  stop(): void;
  share(uris: string[]): number;
}

export default requireNativeModule<WebModule>('Web');