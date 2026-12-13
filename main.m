#import <Cocoa/Cocoa.h>
#import <QuartzCore/QuartzCore.h>
#import <WebKit/WebKit.h>
#include <arpa/inet.h>
#include <dlfcn.h>
#include <unistd.h>

// NDI sender ABI. Only load a runtime already installed on this Mac.
typedef struct {
  const char *name, *groups;
  bool video, audio;
} Config;
typedef struct {
  int w, h, format, num, den;
  float aspect;
  int scan;
  int64_t tc;
  void *data;
  int stride;
  const char *meta;
  int64_t stamp;
} Frame;
static void *(*createSender)(Config *);
static int (*getConnections)(void *, uint32_t);
static void (*destroySender)(void *), (*sendFrame)(void *, Frame *);
static BOOL loadRuntime(void) {
  for (
      NSString *path in @[
        @"/usr/local/lib/libndi.dylib",
        @"/Library/NDI SDK for Apple/lib/macOS/libndi.dylib",
        @"/Applications/Resolume Arena/libndi.dylib",
        @"/Applications/Countdown.app/Contents/Resources/app.asar.unpacked/node_modules/grandiose/build/Release/libndi.dylib"
      ]) {
    void *lib = dlopen(path.fileSystemRepresentation, RTLD_LOCAL | RTLD_NOW);
    if (!lib)
      continue;
    bool (*init)(void) = dlsym(lib, "NDIlib_initialize");
    createSender = dlsym(lib, "NDIlib_send_create");
    destroySender = dlsym(lib, "NDIlib_send_destroy");
    sendFrame = dlsym(lib, "NDIlib_send_send_video_v2");
    getConnections = dlsym(lib, "NDIlib_send_get_no_connections");
    if (init && createSender && destroySender && sendFrame && init())
      return YES;
    dlclose(lib);
  }
  return NO;
}
static NSWindow *window(NSString *title, int w, int h) {
  NSWindow *win = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, w, h)
                                              styleMask:15
                                                backing:NSBackingStoreBuffered
                                                  defer:NO];
  win.title = title;
  win.releasedWhenClosed = NO;
  win.backgroundColor = NSColor.blackColor;
  [win center];
  return win;
}
@interface Desk : NSObject <NSApplicationDelegate, WKScriptMessageHandler,
                            WKUIDelegate, NSWindowDelegate>
@property(atomic, copy) NSData *pixels, *state;
@property(atomic) BOOL live;
@end
@implementation Desk {
  NSWindow *desk, *stage;
  NSImageView *screen;
  WKWebView *panel;
  BOOL api, ndi;
  id activity;
}
- (void)run:(NSString *)script {
  [panel evaluateJavaScript:script completionHandler:nil];
}
- (void)applicationDidFinishLaunching:(NSNotification *)n {
  activity = [NSProcessInfo.processInfo
      beginActivityWithOptions:NSActivityUserInitiated
                        reason:@"Stage clock"];
  NSApp.appearance = [NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
  NSMenu *bar = [NSMenu new];
  NSApp.mainMenu = bar;
  for (NSString *name in @[ @"CueStage", @"Edit" ]) {
    NSMenu *menu = [[NSMenu alloc] initWithTitle:name];
    [bar addItemWithTitle:name action:nil keyEquivalent:@""].submenu = menu;
    if ([name isEqual:@"Edit"]) {
      for (NSString *cmd in @[ @"Cut", @"Copy", @"Paste", @"SelectAll" ]) {
        [menu addItemWithTitle:cmd
                        action:NSSelectorFromString([@{
                          @"Cut" : @"cut",
                          @"Copy" : @"copy",
                          @"Paste" : @"paste",
                          @"SelectAll" : @"selectAll"
                        }[cmd] stringByAppendingString:@":"])
                 keyEquivalent:@{
                   @"Cut" : @"x",
                   @"Copy" : @"c",
                   @"Paste" : @"v",
                   @"SelectAll" : @"a"
                 }[cmd]];
      }
    } else
      [menu addItemWithTitle:@"Quit CueStage"
                      action:@selector(terminate:)
               keyEquivalent:@"q"];
  }
  desk = window(@"CueStage", 1220, 746);
  desk.delegate = self;
  desk.contentMinSize = NSMakeSize(916, 556);
  stage = window(@"CueStage • Program", 960, 540);
  screen = [NSImageView new];
  screen.imageScaling = NSImageScaleProportionallyUpOrDown;
  stage.contentView = screen;
  WKWebViewConfiguration *cfg = [WKWebViewConfiguration new];
  [cfg.userContentController addScriptMessageHandler:self name:@"desk"];
  panel = [[WKWebView alloc] initWithFrame:desk.contentView.bounds
                             configuration:cfg];
  panel.UIDelegate = self;
  desk.contentView = panel;
  ndi = loadRuntime();
  api = [self listen];
  NSURL *url = [NSBundle.mainBundle URLForResource:@"panel"
                                     withExtension:@"html"];
  [panel loadFileURL:url
      allowingReadAccessToURL:[url URLByDeletingLastPathComponent]];
  [desk makeKeyAndOrderFront:nil];
  [NSApp activateIgnoringOtherApps:YES];
}
- (void)windowWillClose:(NSNotification *)n {
  [NSApp terminate:nil];
}
- (void)webView:(WKWebView *)w
    runJavaScriptConfirmPanelWithMessage:(NSString *)m
                        initiatedByFrame:(WKFrameInfo *)frame
                       completionHandler:(void (^)(BOOL))done {
  NSAlert *a = [NSAlert new];
  a.messageText = m;
  [a addButtonWithTitle:@"OK"];
  [a addButtonWithTitle:@"Cancel"];
  done(a.runModal == NSAlertFirstButtonReturn);
}
- (void)userContentController:(WKUserContentController *)c
      didReceiveScriptMessage:(WKScriptMessage *)m {
  NSDictionary *d = m.body;
  if (d[@"ready"]) {
    NSString *saved =
        [NSUserDefaults.standardUserDefaults stringForKey:@"show"] ?: @"null";
    [self run:[NSString stringWithFormat:@"boot(%d,%d,%@)", api, ndi, saved]];
  }
  if (d[@"save"])
    [NSUserDefaults.standardUserDefaults setObject:d[@"save"] forKey:@"show"];
  if (d[@"state"])
    self.state = [d[@"state"] dataUsingEncoding:NSUTF8StringEncoding];
  if (d[@"stage"])
    [stage makeKeyAndOrderFront:nil];
  if (d[@"ndi"] && ndi)
    [self setNDIEnabled:[d[@"ndi"] boolValue]];
  if (d[@"frame"]) {
    NSData *png = [[NSData alloc] initWithBase64EncodedString:d[@"frame"]
                                                      options:0];
    NSImage *image = [[NSImage alloc] initWithData:png];
    screen.image = image;
    NSMutableData *buf = [NSMutableData dataWithLength:1920 * 1080 * 4];
    CGColorSpaceRef cs = CGColorSpaceCreateDeviceRGB();
    CGContextRef ctx = CGBitmapContextCreate(
        buf.mutableBytes, 1920, 1080, 8, 7680, cs,
        kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
    CGContextDrawImage(ctx, CGRectMake(0, 0, 1920, 1080),
                       [image CGImageForProposedRect:NULL
                                             context:nil
                                               hints:nil]);
    CGContextRelease(ctx);
    CGColorSpaceRelease(cs);
    self.pixels = buf;
  }
}
- (void)reportNDI:(NSString *)status receivers:(int)receivers {
  dispatch_async(dispatch_get_main_queue(), ^{
    [self run:[NSString
                  stringWithFormat:@"ndiStatus('%@',%d)", status, receivers]];
  });
}
- (void)setNDIEnabled:(BOOL)enabled {
  if (enabled == self.live)
    return;
  self.live = enabled;
  if (!enabled)
    return;

  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    Config config = {"CueStage", NULL, true, false};
    void *sender = createSender(&config);
    if (!sender) {
      self.live = NO;
      [self reportNDI:@"failed" receivers:0];
      return;
    }

    [self reportNDI:@"on" receivers:0];
    int previousReceivers = 0;
    CFTimeInterval nextPoll = 0;
    while (self.live) {
      @autoreleasepool {
        __attribute__((objc_precise_lifetime)) NSData *bytes = self.pixels;
        if (!bytes) {
          usleep(40000);
          continue;
        }
        Frame frame = {
            1920, 1080,      0x41424752,          25,   1,    16.0 / 9,
            1,    INT64_MAX, (void *)bytes.bytes, 7680, NULL, 0};
        sendFrame(sender, &frame);
        CFTimeInterval time = CACurrentMediaTime();
        if (getConnections && time >= nextPoll) {
          int count = getConnections(sender, 0);
          if (count >= 0 && count != previousReceivers) {
            [self reportNDI:@"on" receivers:count];
            previousReceivers = count;
          }
          nextPoll = time + 0.5;
        }
      }
    }
    destroySender(sender);
    [self reportNDI:@"off" receivers:0];
  });
}
// Loopback only. Reject browser-originated requests and unknown commands.
- (BOOL)listen {
  int fd = socket(AF_INET, SOCK_STREAM, 0), yes = 1;
  setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof yes);
  struct sockaddr_in addr = {
      sizeof addr, AF_INET, htons(47822), {htonl(INADDR_LOOPBACK)}};
  if (bind(fd, (void *)&addr, sizeof addr) || listen(fd, 12)) {
    close(fd);
    return NO;
  }
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    for (;;)
      @autoreleasepool {
        int client = accept(fd, NULL, NULL);
        if (client < 0)
          break;
        struct timeval timeout = {1, 0};
        setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof timeout);
        setsockopt(client, SOL_SOCKET, SO_NOSIGPIPE, &yes, sizeof yes);
        char buf[8192] = {0};
        int used = 0;
        while (used < 8191 && !strstr(buf, "\r\n\r\n")) {
          ssize_t count = read(client, buf + used, 8191 - used);
          if (count <= 0)
            break;
          used += count;
        }
        NSString *req = [[NSString stringWithUTF8String:buf] lowercaseString];
        NSArray *parts = [req componentsSeparatedByString:@" "];
        NSString *body = nil;
        if (parts.count >= 3 &&
            [req containsString:@"\r\nhost: 127.0.0.1:47822\r\n"] &&
            ![req containsString:@"\r\norigin:"] && strstr(buf, "\r\n\r\n")) {
          if ([parts[0] isEqual:@"get"] && [parts[1] isEqual:@"/state"] &&
              self.state)
            body = [[NSString alloc] initWithData:self.state
                                         encoding:NSUTF8StringEncoding];
          if ([parts[0] isEqual:@"post"] && [@[
                @"/start", @"/pause", @"/reset", @"/next", @"/prev", @"/plus",
                @"/minus", @"/clear", @"/black", @"/toggle", @"/take"
              ] containsObject:parts[1]]) {
            NSString *cmd = [parts[1] substringFromIndex:1];
            dispatch_async(dispatch_get_main_queue(), ^{
              [self run:[NSString stringWithFormat:@"act('%@')", cmd]];
            });
            body = @"{\"accepted\":true}";
          }
        }
        NSData *response = [[NSString
            stringWithFormat:@"HTTP/1.1 %@\r\nContent-Type: "
                             @"application/json\r\nConnection: close\r\n\r\n%@",
                             body ? @"200 OK" : @"400 Bad Request",
                             body ?: @"{}"]
            dataUsingEncoding:NSUTF8StringEncoding];
        write(client, response.bytes, response.length);
        close(client);
      }
  });
  return YES;
}
@end
int main() {
  @autoreleasepool {
    NSApplication *app = NSApplication.sharedApplication;
    __attribute__((objc_precise_lifetime)) Desk *delegate = [Desk new];
    app.delegate = delegate;
    [app setActivationPolicy:NSApplicationActivationPolicyRegular];
    [app run];
    (void)delegate;
  }
  return 0;
}
