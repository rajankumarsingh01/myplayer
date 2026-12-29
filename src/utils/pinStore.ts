import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

// Only a salted hash is stored, never the PIN. There is no recovery.
const PIN = 'private_pin';
const FAILS = 'private_fails';

const hash = (salt: string, pin: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

export const hasPin = async () => !!(await SecureStore.getItemAsync(PIN));

export async function savePin(pin: string) {
  const salt = Crypto.randomUUID();
  await SecureStore.setItemAsync(PIN, `${salt}:${await hash(salt, pin)}`);
}

// Returns 0 when correct, -1 when wrong, or the seconds left to wait.
export async function checkPin(pin: string): Promise<number> {
  const [count = 0, until = 0] = ((await SecureStore.getItemAsync(FAILS)) ?? '')
    .split(':')
    .filter(Boolean)
    .map(Number);
  const wait = Math.ceil((until - Date.now()) / 1000);
  if (wait > 0) return wait;
  const [salt, saved] = ((await SecureStore.getItemAsync(PIN)) ?? ':').split(':');
  if (saved === (await hash(salt, pin))) {
    await SecureStore.deleteItemAsync(FAILS);
    return 0;
  }
  // From the 5th wrong try: 30s, 60s, 120s ... up to 1 hour
  const fails = count + 1;
  const delay = fails < 5 ? 0 : Math.min(30 * 2 ** (fails - 5), 3600);
  await SecureStore.setItemAsync(FAILS, `${fails}:${Date.now() + delay * 1000}`);
  return delay || -1;
}
