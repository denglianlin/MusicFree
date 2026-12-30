// CarPlay 入口：在 index.js 里 import './src/carplay'（仅 iOS 生效）
// MVP：车机显示当前播放队列，点选切歌并跳到正在播放页。
// fix4：手机端优先——本文件顶层不 import 任何原生库、不执行任何原生调用；
// 全部初始化延迟到 App 启动后、懒加载、全程 try/catch 吞错，
// CarPlay 任何失败都绝不影响手机 UI 启动。
import { Platform, NativeModules } from 'react-native';

if (Platform.OS === 'ios') {
  // 延迟初始化：等手机 UI 先起来，CarPlay 慢一点没关系
  setTimeout(() => {
    try {
      initCarPlay();
    } catch (e) {}
  }, 1000);
}

function initCarPlay() {
  // 原生模块不存在就直接放弃，绝不 require（require 时库会构造单例并调原生方法，可能抛错）
  if (!NativeModules || !NativeModules.RNCarPlay) return;

  let CarPlay: any;
  let ListTemplate: any;
  let NowPlayingTemplate: any;
  let TrackPlayer: any;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const carplayLib = require('react-native-carplay');
    CarPlay = carplayLib.CarPlay;
    ListTemplate = carplayLib.ListTemplate;
    NowPlayingTemplate = carplayLib.NowPlayingTemplate;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    TrackPlayer = require('react-native-track-player').default;
  } catch (e) {
    return;
  }
  if (!CarPlay || !ListTemplate || !TrackPlayer) return;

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

  try {
    CarPlay.registerOnConnect(() => {
      try {
        showRoot();
      } catch (e) {}
    });
  } catch (e) {}

  // 初始化时 CarPlay 可能已经连接（从车机点图标拉起 App）：补查一次
  try {
    if (CarPlay.connected) {
      showRoot();
    } else if (CarPlay.bridge && CarPlay.bridge.checkForConnection) {
      CarPlay.bridge.checkForConnection();
    }
  } catch (e) {}

  // 队列/当前曲目变化时刷新列表（用事件名字符串，避免命名导入差异）
  try {
    TrackPlayer.addEventListener('playback-active-track-changed', () => {
      try {
        if (CarPlay.connected) refreshQueue();
      } catch (e) {}
    });
  } catch (e) {}
}
