import React, { useState } from 'react';
import {
  createNavigationContainerRef,
  DarkTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import VideoListScreen from '../screens/VideoListScreen';
import PlayerScreen from '../screens/PlayerScreen';
import NowPlayingScreen from '../screens/NowPlayingScreen';
import TransferScreen from '../screens/TransferScreen';
import AboutScreen from '../screens/AboutScreen';
import PlaylistScreen from '../screens/PlaylistScreen';
import PrivateScreen from '../screens/PrivateScreen';
import LaptopScreen from '../screens/LaptopScreen';
import { miniPlayerLayout } from '../components/MiniPlayer';
import { colors } from '../theme/colors';
import Tabs from './Tabs';
import type { RootStackParamList } from './types';
import { useOpenFiles } from './useOpenFiles';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.border,
    primary: colors.primary,
  },
};

export default function RootNavigator() {
  const [ready, setReady] = useState(false);
  useOpenFiles(navigationRef, ready);

  return (
    <NavigationContainer ref={navigationRef} theme={theme} onReady={() => setReady(true)}>
      <Stack.Navigator screenLayout={miniPlayerLayout}>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen
          name="VideoList"
          component={VideoListScreen}
          options={({ route }) => ({ title: route.params.title })}
        />
        <Stack.Screen
          name="Player"
          component={PlayerScreen}
          options={{ headerShown: false, statusBarHidden: true, navigationBarHidden: true }}
        />
        <Stack.Screen name="NowPlaying" component={NowPlayingScreen} options={{ title: 'Ab chal raha hai' }} />
        <Stack.Screen name="Transfer" component={TransferScreen} options={{ title: 'Transfer' }} />
        <Stack.Screen name="About" component={AboutScreen} options={{ title: 'About' }} />
        <Stack.Screen name="Private" component={PrivateScreen} options={{ title: 'Private folder' }} />
        <Stack.Screen name="Laptop" component={LaptopScreen} options={{ title: 'Laptop se jodo' }} />
        <Stack.Screen
          name="Playlist"
          component={PlaylistScreen}
          options={({ route }) => ({ title: route.params.title })}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}