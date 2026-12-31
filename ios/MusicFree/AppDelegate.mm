#import "AppDelegate.h"

#import <React/RCTBundleURLProvider.h>
#import <CarPlay/CarPlay.h>
#import "CarSceneDelegate.h"
#import "PhoneSceneDelegate.h"

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  self.moduleName = @"MusicFree";
  self.initialProps = @{};

  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

// fix6：按 session role 显式路由场景配置，不再只依赖 Info.plist 查表。
// CarPlay role -> CarSceneDelegate + CPTemplateApplicationScene；
// 其余（手机）-> PhoneSceneDelegate + UIWindowScene。
- (UISceneConfiguration *)application:(UIApplication *)application
    configurationForConnectingSceneSession:(UISceneSession *)connectingSceneSession
                                   options:(UISceneConnectionOptions *)options
{
  if ([connectingSceneSession.role isEqualToString:CPTemplateApplicationSceneSessionRoleApplication]) {
    UISceneConfiguration *config =
        [UISceneConfiguration configurationWithName:@"CarPlay"
                                        sessionRole:connectingSceneSession.role];
    config.sceneClass = [CPTemplateApplicationScene class];
    config.delegateClass = [CarSceneDelegate class];
    return config;
  }
  UISceneConfiguration *config =
      [UISceneConfiguration configurationWithName:@"Phone"
                                      sessionRole:connectingSceneSession.role];
  config.sceneClass = [UIWindowScene class];
  config.delegateClass = [PhoneSceneDelegate class];
  return config;
}

- (void)application:(UIApplication *)application
    didDiscardSceneSessions:(NSSet<UISceneSession *> *)sceneSessions
{
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge
{
  return [self bundleURL];
}

- (NSURL *)bundleURL
{
#if DEBUG
  return [[RCTBundleURLProvider sharedSettings] jsBundleURLForBundleRoot:@".expo/.virtual-metro-entry"];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

@end
