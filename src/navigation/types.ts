import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Videos: undefined;
  Music: undefined;
  TransferTab: undefined;
  Me: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  VideoList: { folderId: string; title: string };
  Player: { videoId: string; external?: { uri: string; name: string }; queue?: string[] };
  Playlist: { kind: 'video' | 'audio'; playlistId: string; title: string };
  Transfer: undefined;
  About: undefined;
  Laptop: undefined;
  Private: undefined;
  NowPlaying: undefined;
};