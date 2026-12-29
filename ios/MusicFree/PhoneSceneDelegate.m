#import "PhoneSceneDelegate.h"
#import "AppDelegate.h"

@implementation PhoneSceneDelegate

- (void)scene:(UIScene *)scene
    willConnectToSession:(UISceneSession *)session
                 options:(UISceneConnectionOptions *)connectionOptions {
  [self attachToScene:(UIWindowScene *)scene attempt:0];
}

- (void)attachToScene:(UIWindowScene *)windowScene attempt:(NSInteger)attempt {
  AppDelegate *appDelegate = (AppDelegate *)UIApplication.sharedApplication.delegate;
  UIViewController *rootViewController = appDelegate.window.rootViewController;

  if (rootViewController == nil && attempt < 20) {
    // Expo/RCTAppDelegate may not have built its window yet; retry briefly
    // instead of putting up a blank placeholder window (which stays black).
    __weak typeof(self) weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.1 * NSEC_PER_SEC)),
                   dispatch_get_main_queue(), ^{
      [weakSelf attachToScene:windowScene attempt:attempt + 1];
    });
    return;
  }

  // The AppDelegate window was created without a window scene (scene-based
  // lifecycle makes such a window invisible). Move its root view controller
  // into a fresh window bound to this scene.
  UIWindow *window = [[UIWindow alloc] initWithWindowScene:windowScene];
  window.rootViewController = rootViewController ?: [[UIViewController alloc] init];
  self.window = window;
  appDelegate.window = window;
  [window makeKeyAndVisible];
}

@end
