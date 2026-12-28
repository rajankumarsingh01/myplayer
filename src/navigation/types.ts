export type RootStackParamList = {
  Home: undefined;
  VideoFolders: undefined;
  VideoList: { folderId: string; title: string };
  Player: { videoId: string; external?: { uri: string; name: string } };
  AudioList: undefined;
  Transfer: undefined;
  About: undefined;
  NowPlaying: undefined;
  ComingSoon: { title: string; phase: number };
};