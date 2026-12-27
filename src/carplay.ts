// CarPlay 入口：在 index.js 里 import './src/carplay'（仅 iOS 生效）
// MVP：车机显示当前播放队列，点选切歌并跳到正在播放页。
import { Platform } from 'react-native';
import TrackPlayer from 'react-native-track-player';

if (Platform.OS === 'ios') {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { CarPlay, ListTemplate, NowPlayingTemplate } = require('react-native-carplay');

  async function buildQueueTemplate() {
    const queue = await TrackPlayer.getQueue();
    const activeIndex = await TrackPlayer.getActiveTrackIndex();
    return new ListTemplate({
      title: '播放队列',
      sections: [{
        header: queue.length ? `共 ${queue.length} 首` : '队列为空，先在手机上点一首歌',
        items: queue.slice(0, 100).map((t: any, i: number) => ({
          text: t.title || '未知歌曲',
          detailText: t.artist || '',
          isPlaying: i === activeIndex,
        })),
      }],
      async onItemSelect({ index }: { index: number }) {
        await TrackPlayer.skip(index);
        await TrackPlayer.play();
        CarPlay.pushTemplate(new NowPlayingTemplate({}), true);
      },
    });
  }

  CarPlay.registerOnConnect(async () => {
    CarPlay.setRootTemplate(await buildQueueTemplate(), true);
  });
}
