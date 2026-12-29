import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

type Props = {
  canAskAgain: boolean;
  onRequest: () => void;
};

export default function PermissionView({ canAskAgain, onRequest }: Props) {
  return (
    <View style={styles.box}>
      <Ionicons name="lock-closed-outline" size={48} color={colors.primary} />
      <Text style={styles.title}>Allow access to your videos</Text>
      <Text style={styles.text}>
        Your videos are read only on this phone. Nothing is uploaded.
      </Text>
      <Pressable
        style={styles.button}
        onPress={canAskAgain ? onRequest : () => Linking.openSettings()}
      >
        <Text style={styles.buttonText}>
          {canAskAgain ? 'Allow access' : 'Open settings'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
    backgroundColor: colors.background,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '600' },
  text: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  button: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: colors.primary,
  },
  buttonText: { color: colors.onPrimary, fontWeight: '700' },
});