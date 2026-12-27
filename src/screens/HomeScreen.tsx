import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import type { RootStackParamList } from '../navigation/types';

const FEATURES = [
  { route: 'VideoFolders', icon: 'film-outline', title: 'Video', text: 'Phone ke saare videos' },
  { route: 'AudioList', icon: 'musical-notes-outline', title: 'Audio', text: 'Gaane aur playlist' },
  { route: 'Transfer', icon: 'swap-horizontal-outline', title: 'Transfer', text: 'Bina internet files bhejo' },
] as const;

export default function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
    >
      <View style={styles.header}>
        <Text style={styles.title}>MyPlayer</Text>
        <Pressable
          hitSlop={12}
          accessibilityLabel="About"
          onPress={() => navigation.navigate('About')}
        >
          <Ionicons name="information-circle-outline" size={28} color={colors.muted} />
        </Pressable>
      </View>

      {FEATURES.map((item) => (
        <Pressable
          key={item.route}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          onPress={() => navigation.navigate(item.route)}
        >
          <Ionicons name={item.icon} size={32} color={colors.primary} />
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardText}>{item.text}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: { color: colors.text, fontSize: 30, fontWeight: '800' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  pressed: { opacity: 0.7 },
  cardBody: { flex: 1 },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  cardText: { color: colors.muted, fontSize: 13, marginTop: 2 },
});