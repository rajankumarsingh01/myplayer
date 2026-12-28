import { useState, type ComponentProps } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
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
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
    </Pressable>
  );
}

export default function MeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  useIsFocused(); // tab par aate hi ginti update ho
  const [, setVersion] = useState(0);
  const count = getHistory().length;

  const confirmClear = () =>
    Alert.alert('History saaf karein?', 'Videos delete nahi hongi.', [
      { text: 'Nahi', style: 'cancel' },
      {
        text: 'Saaf karo',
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
        text="Screen lock se"
        onPress={() => navigation.navigate('Private')}
      />
      <Row
        icon="time-outline"
        title="History saaf karo"
        text={`${count} video`}
        onPress={confirmClear}
      />
      <Row
        icon="information-circle-outline"
        title="About"
        text="Privacy, feedback"
        onPress={() => navigation.navigate('About')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  title: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  text: { color: colors.muted, fontSize: 12 },
});