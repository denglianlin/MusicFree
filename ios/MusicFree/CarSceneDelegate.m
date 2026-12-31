#import "CarSceneDelegate.h"
#import "RNCarPlay.h"

// fix6：
// - 同时实现旧签名 didConnectInterfaceController: 与 iOS 15+ 新签名
//   didConnectInterfaceController:toWindow:，任一被系统调用都走同一入口
//   （音频类官方用旧签名，但双写可排除签名不被调用的可能；防重复执行）。
// - scene:willConnectToSession: 里也尝试设保底（scene.interfaceController）。
// - 强引用 interfaceController 与保底模板，防止被提前释放。
// - 保底文案带 fix6，用于确认装的是新包；setRootTemplate 失败时把错误码
//   写进条目副标题并重试一次，车机上可见。
@implementation CarSceneDelegate {
  BOOL _connected;
}

- (void)showFallbackOn:(CPInterfaceController *)interfaceController
                window:(CPWindow *)window {
  if (interfaceController == nil) return;
  self.interfaceController = interfaceController;

  CPListItem *item = [[CPListItem alloc] initWithText:@"正在连接 MusicFree… (fix6)"
                                             detailText:@"请先在手机上打开 MusicFree 并播放一首歌"];
  CPListSection *section = [[CPListSection alloc] initWithItems:@[item]];
  CPListTemplate *fallback = [[CPListTemplate alloc] initWithTitle:@"MusicFree fix6"
                                                           sections:@[section]];
  self.fallbackTemplate = fallback;

  __weak typeof(self) weakSelf = self;
  [interfaceController setRootTemplate:fallback
                              animated:NO
                            completion:^(BOOL done, NSError * _Nullable error) {
                              NSLog(@"[CarPlay fix6] native fallback done=%d error=%@", done, error);
                              if (!done && error != nil) {
                                item.detailText = [NSString stringWithFormat:@"setRootTemplate 失败 %@ %ld",
                                                   error.domain, (long)error.code];
                                [weakSelf.interfaceController setRootTemplate:weakSelf.fallbackTemplate
                                                                     animated:YES
                                                                   completion:nil];
                              }
                            }];

  if (!_connected) {
    _connected = YES;
    [RNCarPlay connectWithInterfaceController:interfaceController window:window];
  }
}

- (void)scene:(UIScene *)scene
    willConnectToSession:(UISceneSession *)session
                 options:(UISceneConnectionOptions *)connectionOptions {
  if ([scene isKindOfClass:[CPTemplateApplicationScene class]]) {
    CPTemplateApplicationScene *carScene = (CPTemplateApplicationScene *)scene;
    [self showFallbackOn:carScene.interfaceController window:carScene.carWindow];
  }
}

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
    didConnectInterfaceController:(CPInterfaceController *)interfaceController {
  [self showFallbackOn:interfaceController window:templateApplicationScene.carWindow];
}

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
    didConnectInterfaceController:(CPInterfaceController *)interfaceController
                        toWindow:(CPWindow *)window {
  [self showFallbackOn:interfaceController window:window];
}

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
    didDisconnectInterfaceController:(CPInterfaceController *)interfaceController {
  _connected = NO;
  self.interfaceController = nil;
  self.fallbackTemplate = nil;
  [RNCarPlay disconnect];
}

- (void)templateApplicationScene:(CPTemplateApplicationScene *)templateApplicationScene
    didDisconnectInterfaceController:(CPInterfaceController *)interfaceController
                        fromWindow:(CPWindow *)window {
  _connected = NO;
  self.interfaceController = nil;
  self.fallbackTemplate = nil;
  [RNCarPlay disconnect];
}

@end
