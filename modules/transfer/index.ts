import { NativeModule, requireNativeModule } from 'expo';

export type Progress = {
  phase: 'check' | 'send' | 'receive';
  name: string;
  index: number;
  count: number;
  done: number;
  total: number;
  moved: number;
};

export type IncomingRequest = {
  from: string;
  names: string[];
  count: number;
  size: number;
};

export type ReceiveResult = {
  received: number;
  skipped: number;
  failed: number;
};

export type SendResult = { sent: number; skipped: number; failed: number };

export type Pairing = {
  ip: string;
  token: string;
  fp: string;
  ssid?: string;
  pass?: string;
};

type TransferEvents = {
  onRequest: (event: IncomingRequest) => void;
  onProgress: (event: Progress) => void;
  onReceived: (event: ReceiveResult) => void;
  onReceiveError: (event: { message: string }) => void;
};

declare class TransferModule extends NativeModule<TransferEvents> {
  startReceiving(direct: boolean): Promise<{ ip: string; qr: string }>;
  stopReceiving(): void;
  respond(accept: boolean): void;
  scanQr(): Promise<string | null>;
  send(uris: string[], pairing: Pairing): Promise<SendResult>;
  cancelSend(): void;
}

export default requireNativeModule<TransferModule>('Transfer');