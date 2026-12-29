import type { ComponentProps } from 'react';
import { View } from 'react-native';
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

// Transfer poori screen par khulta hai, taaki bahar aate hi server band ho
function Empty() {
  return null;
}

export default function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarStyle: { backgroundColor: colors.card, borderTopWidth: 0 },
        tabBarInactiveTintColor: colors.muted,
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
        component={Empty}
        options={{ title: 'Transfer', tabBarIcon: icon('swap-horizontal-outline') }}
        listeners={({ navigation }) => ({
          tabPress: (event) => {
            event.preventDefault();
            navigation.navigate('Transfer' as never);
          },
        })}
      />
      <Tab.Screen
        name="Me"
        component={MeScreen}
        options={{ title: 'Me', tabBarIcon: icon('person-outline') }}
      />
    </Tab.Navigator>
  );
}