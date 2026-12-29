import { StyleSheet } from 'react-native';
import { Text } from './Text';
import { colors } from '../theme/colors';

export default function Watermark() {
  return (
    <Text style={styles.text}>
      Made by <Text style={styles.name}>Rajan Kumar Singh</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    color: colors.muted,
    fontSize: 11,
    textAlign: 'center',
    paddingVertical: 4,
    backgroundColor: colors.card,
  },
  name: { color: colors.primary, fontWeight: '700' },
});
