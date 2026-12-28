import React, { useState } from 'react';
import {
  createNavigationContainerRef,
  DarkTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../screens/HomeScreen';
import ComingSoonScreen from '../screens/ComingSoonScreen';
import VideoFoldersScreen from '../screens/VideoFoldersScreen';
import VideoListScreen from '../screens/VideoListScreen';
import PlayerScreen from '../screens/PlayerScreen';
import AudioListScreen from '../screens/AudioListScreen';
import NowPlayingScreen from '../screens/NowPlayingScreen';
import TransferScreen from '../screens/TransferScreen';
import AboutScreen from '../screens/AboutScreen';
import { miniPlayerLayout } from '../components/MiniPlayer';
import { colors } from '../theme/colors';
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
        <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="VideoFolders" component={VideoFoldersScreen} options={{ title: 'Videos' }} />
        <Stack.Screen
          name="VideoList"
          component={VideoListScreen}
          options={({ route }) => ({ title: route.params.title })}
        />
        <Stack.Screen
          name="ComingSoon"
          component={ComingSoonScreen}
          options={({ route }) => ({ title: route.params.title })}
        />
        <Stack.Screen
          name="Player"
          component={PlayerScreen}
          options={{ headerShown: false, statusBarHidden: true, navigationBarHidden: true }}
        />
        <Stack.Screen name="AudioList" component={AudioListScreen} options={{ title: 'Audio' }} />
        <Stack.Screen name="NowPlaying" component={NowPlayingScreen} options={{ title: 'Ab chal raha hai' }} />
        <Stack.Screen name="Transfer" component={TransferScreen} options={{ title: 'Transfer' }} />
        <Stack.Screen name="About" component={AboutScreen} options={{ title: 'About' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}