import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Text, TextInput } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { checkPin, hasPin, savePin } from '../utils/pinStore';

type Step = 'loading' | 'check' | 'new' | 'confirm';

const TITLES: Record<Step, string> = {
  loading: '',
  check: 'Enter your PIN',
  new: 'Set a new PIN (4 to 6 digits)',
  confirm: 'Enter the new PIN again',
};

export default function PinGate({ change, onDone }: { change?: boolean; onDone: () => void }) {
  const [step, setStep] = useState<Step>('loading');
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState('');
  const [error, setError] = useState('');
  const busy = useRef(false);

  useEffect(() => {
    hasPin()
      .then((exists) => setStep(exists ? 'check' : 'new'))
      .catch(() => setError('Could not read the PIN. Close the app and try again.'));
  }, []);

  const submit = async () => {
    if (busy.current || pin.length < 4 || step === 'loading') return;
    busy.current = true;
    setError('');
    try {
      if (step === 'check') {
        const result = await checkPin(pin);
        if (result === 0) {
          if (change) setStep('new');
          else onDone();
        } else {
          setError(result < 0 ? 'Wrong PIN' : `Too many wrong tries. Wait ${result} seconds.`);
        }
      } else if (step === 'new') {
        setFirst(pin);
        setStep('confirm');
      } else if (pin === first) {
        await savePin(pin);
        onDone();
      } else {
        setError('PINs do not match. Start again.');
        setStep('new');
      }
    } catch {
      setError('Something went wrong. Try again.');
    } finally {
      setPin('');
      busy.current = false;
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Ionicons name="lock-closed-outline" size={56} color={colors.primary} />
      <Text style={styles.title}>{TITLES[step]}</Text>
      <TextInput
        style={styles.input}
        value={pin}
        onChangeText={(value) => setPin(value.replace(/\D/g, ''))}
        onSubmitEditing={submit}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
        autoFocus
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={styles.button} onPress={submit}>
        <Text style={styles.buttonText}>Continue</Text>
      </Pressable>
      <Text style={styles.warning}>
        There is no PIN recovery. If you forget your PIN, these files cannot be opened in the app.
        {'\n\n'}Uninstalling the app or using "Clear data" permanently deletes all private files.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { alignItems: 'center', gap: 16, padding: 24 },
  title: { color: colors.text, fontSize: 16, fontWeight: '600' },
  input: {
    width: 200,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    color: colors.text,
    fontSize: 24,
    textAlign: 'center',
    letterSpacing: 8,
  },
  error: { color: '#FF7B7B', textAlign: 'center' },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 40,
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  buttonText: { color: colors.onPrimary, fontWeight: '700' },
  warning: { color: '#F5C26B', fontSize: 13, lineHeight: 19, textAlign: 'center' },
});
