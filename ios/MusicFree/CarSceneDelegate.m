#import "CarSceneDelegate.h"
#import "RNCarPlay.h"

// fix5：连接时先由原生侧同步设一个保底根模板，再交给 RNCarPlay。
// 这样车机永远不会空白；JS 侧初始化成功后会用播放队列模板替换它。
// 诊断意义：车机显示「正在连接 MusicFree…」但不变成队列 = 原生通、JS 没跑到 setRootTemplate；
// 仍是空白 = 本 delegate 根本没被调用（场景/类名问题）。
@implementation CarSceneDelegate

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
    didConnectInterfaceController:(CPInterfaceController *)interfaceController {
  CPListItem *item = [[CPListItem alloc] initWithText:@"正在连接 MusicFree…"
                                             detailText:@"请先在手机上打开 MusicFree 并播放一首歌"];
  CPListSection *section = [[CPListSection alloc] initWithItems:@[item]];
  CPListTemplate *fallback = [[CPListTemplate alloc] initWithTitle:@"MusicFree"
                                                           sections:@[section]];
  [interfaceController setRootTemplate:fallback
                              animated:NO
                            completion:^(BOOL done, NSError * _Nullable error) {
                              NSLog(@"[CarPlay fix5] native fallback root done=%d error=%@", done, error);
                            }];
  [RNCarPlay connectWithInterfaceController:interfaceController
                                     window:templateApplicationScene.carWindow];
}

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
    didDisconnectInterfaceController:(CPInterfaceController *)interfaceController {
  [RNCarPlay disconnect];
}

@end
