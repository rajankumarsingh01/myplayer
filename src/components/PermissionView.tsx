import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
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
      <Text style={styles.title}>Videos ki permission chahiye</Text>
      <Text style={styles.text}>
        Videos sirf aapke phone par padhi jaati hain. Kahin upload nahi hoti.
      </Text>
      <Pressable
        style={styles.button}
        onPress={canAskAgain ? onRequest : () => Linking.openSettings()}
      >
        <Text style={styles.buttonText}>
          {canAskAgain ? 'Permission do' : 'Settings kholo'}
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
  buttonText: { color: colors.background, fontWeight: '700' },
});