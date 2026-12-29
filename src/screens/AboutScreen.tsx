import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

const APP_VERSION = '1.2.0';
const PRIVACY_URL = 'https://github.com/rajankumarsingh01';
const CONTACT_EMAIL = 'rajankrsingh200@gmail.com';

type LinkRowProps = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  url: string;
};

function LinkRow({ icon, label, url }: LinkRowProps) {
  return (
    <Pressable style={styles.row} onPress={() => Linking.openURL(url).catch(() => {})}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <Text style={styles.rowText}>{label}</Text>
      <Ionicons name="open-outline" size={18} color={colors.muted} />
    </Pressable>
  );
}

export default function AboutScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Ionicons name="play-circle" size={72} color={colors.primary} />
        <Text style={styles.title}>MyPlayer</Text>
        <Text style={styles.muted}>Version {APP_VERSION}</Text>
        <Text style={styles.muted}>No ads. No account.</Text>
        <Text style={styles.muted}>Made by Rajan Kumar Singh</Text>
      </View>

      <LinkRow icon="shield-checkmark-outline" label="Privacy Policy" url={PRIVACY_URL} />
      <LinkRow icon="mail-outline" label="Send feedback" url={`mailto:${CONTACT_EMAIL}`} />

      <View style={styles.box}>
        <Text style={styles.boxTitle}>Open source</Text>
        <Text style={styles.muted}>
          Built with React Native, Expo and ZXing. QR scanning uses Google code scanner. Some videos play with libVLC by VideoLAN (LGPL).
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  header: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  title: { color: colors.text, fontSize: 24, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  rowText: { flex: 1, color: colors.text, fontSize: 16 },
  box: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    gap: 6,
  },
  boxTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
});