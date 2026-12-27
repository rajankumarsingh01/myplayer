import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors } from '../theme/colors';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ComingSoon'>;

export default function ComingSoonScreen({ route }: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.text}>Phase {route.params.phase} mein aayega</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  text: { color: colors.muted, fontSize: 16 },
});