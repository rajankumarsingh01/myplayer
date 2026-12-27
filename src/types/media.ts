export type VideoItem = {
  id: string;
  uri: string;
  filename: string;
  duration: number;
  date: number;
  folderId: string;
  folderName: string;
};

export type VideoFolder = {
  id: string;
  name: string;
  count: number;
};