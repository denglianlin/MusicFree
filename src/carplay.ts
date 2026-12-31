// CarPlay 入口：在 index.js 里 import './src/carplay'（仅 iOS 生效）
// MVP：车机显示当前播放队列，点选切歌并跳到正在播放页。
// fix6：基于 fix5，模板标题/保底文案带 fix6 标记以区分包新旧；
// 原生侧已设保底页，本文件成功后替换为队列。
// fix5：
// - 不再用 setTimeout 延迟初始化（App 被车机拉起/在后台时 JS 定时器可能不触发）；
//   改为同步 try/catch 懒加载，失败只吞错、绝不影响手机 UI。
// - 不再用 NativeModules.RNCarPlay 把关静默 return（模块名经核对无误，
//   但把关一旦误判就永远不初始化）；直接 require 并捕获异常。
// - 注册 onConnect 后主动 checkForConnection，并轮询 connected 状态兜底
//   （didConnect 事件可能在 JS 加载前发出而丢失）。
// - 原生侧 CarSceneDelegate 已先设保底根模板，本文件成功后替换为队列。
import { Platform } from 'react-native';

if (Platform.OS === 'ios') {
  try {
    initCarPlay();
  } catch (e) {}
}

function initCarPlay() {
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
  let rootShown = false;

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
          title: '播放队列 fix6',
          emptyViewTitleVariants: ['队列为空 fix6'],
          emptyViewSubtitleVariants: ['先在手机上点一首歌'],
          sections: fallbackSections('正在加载播放队列… (fix6)'),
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
      rootShown = true;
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

  // 已连接时补触发：构造单例时库已调过一次 checkForConnection，
  // 但那时回调还没注册；这里再查一次，并轮询兜底事件丢失。
  try {
    if (CarPlay.connected) {
      showRoot();
    } else if (CarPlay.bridge && CarPlay.bridge.checkForConnection) {
      CarPlay.bridge.checkForConnection();
    }
  } catch (e) {}

  let polls = 0;
  const timer = setInterval(() => {
    polls += 1;
    try {
      if (CarPlay.connected && !rootShown) {
        showRoot();
      } else if (!CarPlay.connected && CarPlay.bridge && CarPlay.bridge.checkForConnection) {
        CarPlay.bridge.checkForConnection();
      }
    } catch (e) {}
    if (polls >= 30) {
      clearInterval(timer);
    }
  }, 2000);

  // 队列/当前曲目变化时刷新列表（用事件名字符串，避免命名导入差异）
  try {
    TrackPlayer.addEventListener('playback-active-track-changed', () => {
      try {
        if (CarPlay.connected) {
          if (!rootShown) showRoot();
          else refreshQueue();
        }
      } catch (e) {}
    });
  } catch (e) {}
}
