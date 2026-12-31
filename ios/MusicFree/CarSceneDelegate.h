#import <Foundation/Foundation.h>
#import <CarPlay/CarPlay.h>

@interface CarSceneDelegate : UIResponder <CPTemplateApplicationSceneDelegate>
@property (strong, nonatomic) CPInterfaceController *interfaceController;
@property (strong, nonatomic) CPListTemplate *fallbackTemplate;
@end
