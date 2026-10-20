using System;
using System.Windows;

namespace ScoopPlus
{
    public partial class App : Application
    {
        protected override void OnStartup(StartupEventArgs e)
        {
            // Set WebView2 default background color to transparent before any controllers are created
            Environment.SetEnvironmentVariable("WEBVIEW2_DEFAULT_BACKGROUND_COLOR", "00FFFFFF");

            // Disable unnecessary Chromium features to minimize memory footprint
            Environment.SetEnvironmentVariable("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", 
                "--disable-background-networking --disable-features=Translate,OptimizationHints,MediaRouter --enable-features=OverlayScrollbar");

            base.OnStartup(e);
        }
    }
}
