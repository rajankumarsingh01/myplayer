import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import TransferScreen from '../screens/TransferScreen';
import {
  BottomTabBar,
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import Watermark from '../components/Watermark';
import { colors } from '../theme/colors';
import MiniPlayer from '../components/MiniPlayer';
import AudioListScreen from '../screens/AudioListScreen';
import MeScreen from '../screens/MeScreen';
import VideosScreen from '../screens/VideosScreen';
import type { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();

const icon =
  (name: ComponentProps<typeof Ionicons>['name']) =>
  ({ color, size }: { color: any; size: number }) =>
    <Ionicons name={name} color={color} size={size} />;

function TabBar(props: BottomTabBarProps) {
  return (
    <View>
      <MiniPlayer
        bottomInset={false}
        onOpen={() => props.navigation.navigate('NowPlaying' as never)}
      />
      <Watermark />
      <BottomTabBar {...props} />
    </View>
  );
}

// Leaving the tab unmounts the screen, which stops any server or transfer
function TransferTab() {
  return useIsFocused() ? <TransferScreen /> : <View style={{ flex: 1 }} />;
}

export default function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarStyle: { backgroundColor: colors.card, borderTopWidth: 0 },
        tabBarInactiveTintColor: colors.muted,
        headerStyle: { backgroundColor: colors.background, elevation: 0 },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { fontSize: 30, fontFamily: 'Outfit_700Bold' },
      }}
      tabBar={(props) => <TabBar {...props} />}>
      <Tab.Screen
        name="Videos"
        component={VideosScreen}
        options={{ title: 'MyPlayer', tabBarLabel: 'Videos', tabBarIcon: icon('film-outline') }}
      />
      <Tab.Screen
        name="Music"
        component={AudioListScreen}
        options={{ title: 'Music', tabBarIcon: icon('musical-notes-outline') }}
      />
      <Tab.Screen
        name="TransferTab"
        component={TransferTab}
        options={{ title: 'Transfer', tabBarIcon: icon('swap-horizontal-outline') }}
      />
      <Tab.Screen
        name="Me"
        component={MeScreen}
        options={{ title: 'Me', tabBarIcon: icon('person-outline') }}
      />
    </Tab.Navigator>
  );
}