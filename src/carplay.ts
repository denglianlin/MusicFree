// CarPlay 入口：在 index.js 里 import './src/carplay'（仅 iOS 生效）
// MVP：车机显示当前播放队列，点选切歌并跳到正在播放页。
// fix3：连接时先同步设保底模板，再异步刷新队列；所有 await 都有 try/catch，
// 避免 getQueue 抛错（播放器未初始化等）导致根模板从未设置、车机空白。
import { Platform } from 'react-native';
import TrackPlayer, { Event } from 'react-native-track-player';

if (Platform.OS === 'ios') {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { CarPlay, ListTemplate, NowPlayingTemplate } = require('react-native-carplay');

  let queueTemplate: any = null;
  let refreshing = false;

  function fallbackSections(text: string) {
    return [{ header: text, items: [{ text, detailText: '' }] }];
  }

  async function refreshQueue() {
    if (!queueTemplate || refreshing) return;
    refreshing = true;
    try {
      const queue = await TrackPlayer.getQueue();
      let activeIndex: number | undefined;
      try {
        activeIndex = await TrackPlayer.getActiveTrackIndex();
      } catch (e) {
        activeIndex = undefined;
      }
      let maxItems = 50;
      try {
        const m = await queueTemplate.getMaximumListItemCount();
        if (m && m > 0) maxItems = Math.min(m, 100);
      } catch (e) {}
      const items = (queue || []).slice(0, maxItems).map((t: any, i: number) => ({
        text: (t && t.title) || '未知歌曲',
        detailText: (t && t.artist) || '',
        isPlaying: i === activeIndex,
      }));
      queueTemplate.updateSections([
        {
          header: items.length ? `共 ${(queue || []).length} 首` : '队列为空，先在手机上点一首歌',
          items: items.length ? items : [{ text: '队列为空，先在手机上点一首歌', detailText: '' }],
        },
      ]);
    } catch (e) {
      try {
        queueTemplate.updateSections(fallbackSections('先在手机上打开 MusicFree 播一首歌'));
      } catch (e2) {}
    } finally {
      refreshing = false;
    }
  }

  function showRoot() {
    try {
      if (!queueTemplate) {
        queueTemplate = new ListTemplate({
          title: '播放队列',
          sections: fallbackSections('正在加载播放队列…'),
          async onItemSelect({ index }: { index: number }) {
            try {
              await TrackPlayer.skip(index);
              await TrackPlayer.play();
            } catch (e) {}
            try {
              CarPlay.pushTemplate(new NowPlayingTemplate({}), true);
            } catch (e) {}
          },
        });
      }
      CarPlay.setRootTemplate(queueTemplate, true);
    } catch (e) {}
    refreshQueue();
  }

  CarPlay.registerOnConnect(() => {
    showRoot();
  });

  // JS 加载时 CarPlay 可能已经连接（从车机点图标拉起 App）：补查一次，
  // 并在已连接状态下直接设根模板，避免错过 didConnect 事件。
  try {
    if (CarPlay.connected) {
      showRoot();
    } else if (CarPlay.bridge && CarPlay.bridge.checkForConnection) {
      CarPlay.bridge.checkForConnection();
    }
  } catch (e) {}

  // 队列/当前曲目变化时刷新列表（失败不影响根模板）
  try {
    TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, () => {
      if (CarPlay.connected) refreshQueue();
    });
  } catch (e) {}
}
