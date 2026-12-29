import { useState, type ComponentProps } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { clearHistory, getHistory } from '../utils/historyStore';

type RowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text: string;
  onPress: () => void;
};

function Row({ icon, title, text, onPress }: RowProps) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <Ionicons name={icon} size={24} color={colors.primary} />
      <View style={styles.info}>
        <Text style={styles.label}>{title}</Text>
        <Text style={styles.text}>{text}</Text>
      </View>
    </Pressable>
  );
}

export default function MeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  useIsFocused(); // refresh the count when the tab opens
  const [, setVersion] = useState(0);
  const count = getHistory().length;

  const confirmClear = () =>
    Alert.alert('Clear history?', 'Your videos will not be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          clearHistory();
          setVersion((n) => n + 1);
        },
      },
    ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Row
        icon="lock-closed-outline"
        title="Private folder"
        text="Opens with your PIN"
        onPress={() => navigation.navigate('Private')}
      />
      <Row
        icon="time-outline"
        title="Watch history"
        text={`${count} ${count === 1 ? 'video' : 'videos'}. Tap to clear`}
        onPress={confirmClear}
      />
      <Row
        icon="information-circle-outline"
        title="About MyPlayer"
        text="Version 1.2.0, privacy, feedback"
        onPress={() => navigation.navigate('About')}
      />
      <View style={styles.owner}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>RK</Text>
        </View>
        <View style={styles.title}>
          <Text style={styles.name}>Rajan Kumar Singh</Text>
          <Text style={styles.text}>Designed and developed MyPlayer</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  owner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.card,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  initials: { color: colors.onPrimary, fontSize: 18, fontWeight: '700' },
  name: { color: colors.text, fontSize: 18, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: 22,
    backgroundColor: colors.card,
  },
  info: { flex: 1, gap: 2 },
  label: { color: colors.text, fontSize: 17, fontWeight: '600' },
  title: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  text: { color: colors.muted, fontSize: 12 },
});