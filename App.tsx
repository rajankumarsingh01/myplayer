import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { VideoLibraryProvider } from './src/context/VideoLibraryContext';
import RootNavigator from './src/navigation/RootNavigator';
import { AudioPlayerProvider } from './src/context/AudioPlayerContext';

function Main() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
    <AudioPlayerProvider>
<VideoLibraryProvider>
          <StatusBar style="light" />
          <RootNavigator />
     </VideoLibraryProvider>
</AudioPlayerProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
export default function App() {
  const [loaded, error] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });
  return loaded || error ? <Main /> : null;
}
