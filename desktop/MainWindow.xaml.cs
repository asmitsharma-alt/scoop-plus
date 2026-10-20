using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using LibVLCSharp.Shared;
using Microsoft.Web.WebView2.Core;

namespace ScoopPlus
{
    public class BridgePayload
    {
        public string? type { get; set; }
        public string? url { get; set; }
        public string? title { get; set; }
        public double? time { get; set; }
        public float? rate { get; set; }
        public int? volume { get; set; }
        public int? trackId { get; set; }
        public bool? fullscreen { get; set; }
    }

    public partial class MainWindow : Window
    {
        private LibVLC? _libVLC;
        private MediaPlayer? _mediaPlayer;
        private bool _isFullscreen = false;
        private WindowState _savedWindowState = WindowState.Normal;
        private double _pendingSeekTime = -1;

        public MainWindow()
        {
            InitializeComponent();
            Loaded += MainWindow_Loaded;
            Closing += MainWindow_Closing;
            StateChanged += MainWindow_StateChanged;
        }

        private void MainWindow_StateChanged(object? sender, EventArgs e)
        {
            if (_isFullscreen) return;

            if (WindowState == WindowState.Maximized)
            {
                BtnMaximize.Visibility = Visibility.Collapsed;
                BtnRestore.Visibility = Visibility.Visible;
                WindowBorder.BorderThickness = new Thickness(0);
                RootGrid.Margin = new Thickness(7);
            }
            else if (WindowState == WindowState.Normal)
            {
                BtnMaximize.Visibility = Visibility.Visible;
                BtnRestore.Visibility = Visibility.Collapsed;
                WindowBorder.BorderThickness = new Thickness(1);
                RootGrid.Margin = new Thickness(0);
            }
        }

        private void BtnMinimize_Click(object sender, RoutedEventArgs e)
        {
            WindowState = WindowState.Minimized;
        }

        private void BtnMaximize_Click(object sender, RoutedEventArgs e)
        {
            WindowState = (WindowState == WindowState.Maximized) ? WindowState.Normal : WindowState.Maximized;
        }

        private void BtnClose_Click(object sender, RoutedEventArgs e)
        {
            Close();
        }

        private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
        {
            try
            {
                // 1. Initialize LibVLC Native Engine
                var baseDir = AppDomain.CurrentDomain.BaseDirectory;
                var vlcDir = Path.Combine(baseDir, "libvlc", Environment.Is64BitProcess ? "win-x64" : "win-x86");
                if (Directory.Exists(vlcDir))
                {
                    Core.Initialize(vlcDir);
                }
                else
                {
                    Core.Initialize();
                }

                _libVLC = new LibVLC(
                    "--no-osd",
                    "--avcodec-hw=any",
                    "--network-caching=2000",
                    "--file-caching=1500",
                    "--clock-jitter=0"
                );

                _mediaPlayer = new MediaPlayer(_libVLC);
                VlcPlayer.MediaPlayer = _mediaPlayer;

                // Wire LibVLC player events to WebView2
                AttachLibVlcEvents();

                // 2. Initialize Microsoft Edge WebView2
                var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Path.GetTempPath(), "ScoopPlus_WebView2_Data"));
                await WebBrowser.EnsureCoreWebView2Async(env);

                // Configure WebView2 properties
                WebBrowser.CoreWebView2.Settings.IsStatusBarEnabled = false;
                WebBrowser.CoreWebView2.Settings.AreDevToolsEnabled = true;
                WebBrowser.CoreWebView2.Settings.IsSwipeNavigationEnabled = false;
                WebBrowser.CoreWebView2.WebMessageReceived += OnWebMessageReceived;

                // 3. Locate compiled React assets (dist/)
                var distDir = FindDistDirectory();
                if (Directory.Exists(distDir))
                {
                    WebBrowser.CoreWebView2.SetVirtualHostNameToFolderMapping(
                        "scoop.local",
                        distDir,
                        CoreWebView2HostResourceAccessKind.Allow
                    );
                    WebBrowser.CoreWebView2.Navigate("https://scoop.local/index.html");
                }
                else
                {
                    // Fallback to live production web app if local dist is not yet built
                    WebBrowser.CoreWebView2.Navigate("https://scoop-plus.vercel.app");
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Failed to initialize Scoop+: {ex.Message}", "Startup Error", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }

        private string FindDistDirectory()
        {
            var baseDir = AppDomain.CurrentDomain.BaseDirectory;
            // Case 1: In the published app folder
            var candidate1 = Path.Combine(baseDir, "dist");
            if (Directory.Exists(candidate1)) return candidate1;

            // Case 2: In the Maestro project root (during dotnet run)
            var candidate2 = Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "dist"));
            if (Directory.Exists(candidate2)) return candidate2;

            // Case 3: Fixed known location
            var candidate3 = @"C:\Users\admin\Documents\Maestro\dist";
            if (Directory.Exists(candidate3)) return candidate3;

            return candidate1;
        }

        private void AttachLibVlcEvents()
        {
            if (_mediaPlayer == null) return;

            _mediaPlayer.TimeChanged += (s, e) =>
            {
                PostToReact(new
                {
                    type = "TIME_UPDATE",
                    currentTime = e.Time / 1000.0,
                    duration = _mediaPlayer.Length > 0 ? _mediaPlayer.Length / 1000.0 : 0
                });
            };

            _mediaPlayer.Buffering += (s, e) =>
            {
                PostToReact(new
                {
                    type = "BUFFERING",
                    percent = e.Cache,
                    isBuffering = e.Cache < 100.0f
                });
            };

            _mediaPlayer.Playing += (s, e) =>
            {
                PostToReact(new { type = "PLAYING" });

                // Once media starts playing, extract native audio & subtitle tracks
                Task.Delay(300).ContinueWith(_ =>
                {
                    Dispatcher.InvokeAsync(BroadcastTrackDescriptions);
                    if (_pendingSeekTime > 0)
                    {
                        var seekMs = (long)(_pendingSeekTime * 1000);
                        _pendingSeekTime = -1;
                        if (_mediaPlayer != null) _mediaPlayer.Time = seekMs;
                    }
                });
            };

            _mediaPlayer.Paused += (s, e) =>
            {
                PostToReact(new { type = "PAUSED" });
            };

            _mediaPlayer.Stopped += (s, e) =>
            {
                PostToReact(new { type = "STOPPED" });
            };

            _mediaPlayer.EndReached += (s, e) =>
            {
                PostToReact(new { type = "ENDED" });
            };

            _mediaPlayer.EncounteredError += (s, e) =>
            {
                PostToReact(new { type = "ERROR", message = "Playback error occurred in native engine" });
            };
        }

        private void BroadcastTrackDescriptions()
        {
            if (_mediaPlayer == null) return;

            // Audio tracks
            var audioTracks = _mediaPlayer.AudioTrackDescription
                .Where(t => t.Id != -1) // Exclude "Disable" track
                .Select(t => new
                {
                    id = t.Id,
                    label = CleanTrackLabel(t.Name)
                })
                .ToList();

            var currentAudio = _mediaPlayer.AudioTrack;

            // Subtitle tracks
            var subTracks = _mediaPlayer.SpuDescription
                .Where(t => t.Id != -1)
                .Select(t => new
                {
                    id = t.Id,
                    label = t.Name
                })
                .ToList();

            var currentSub = _mediaPlayer.Spu;

            PostToReact(new
            {
                type = "AUDIO_TRACKS",
                tracks = audioTracks,
                currentTrack = currentAudio,
                subtitles = subTracks,
                currentSubtitle = currentSub
            });
        }

        private string CleanTrackLabel(string rawName)
        {
            if (string.IsNullOrWhiteSpace(rawName)) return "Audio Track";
            var label = rawName.Trim();
            // Enhance track descriptions for readability
            if (label.Contains("Track 1") && label.Contains("eac3")) return "Japanese (Original - EAC3)";
            if (label.Contains("Track 2") && (label.Contains("ac3") || label.Contains("mp3"))) return "Hindi (Dub)";
            return label;
        }

        private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                var payload = JsonSerializer.Deserialize<BridgePayload>(e.WebMessageAsJson);
                if (payload == null || _mediaPlayer == null || _libVLC == null) return;

                switch (payload.type)
                {
                    case "PLAY":
                        if (!string.IsNullOrEmpty(payload.url))
                        {
                            var media = new Media(_libVLC, new Uri(payload.url));
                            _mediaPlayer.Play(media);
                            if (payload.time.HasValue && payload.time.Value > 0)
                            {
                                _pendingSeekTime = payload.time.Value;
                            }
                        }
                        else
                        {
                            _mediaPlayer.SetPause(false);
                        }
                        break;

                    case "PAUSE":
                        _mediaPlayer.SetPause(true);
                        break;

                    case "RESUME":
                        _mediaPlayer.SetPause(false);
                        break;

                    case "SEEK":
                        if (payload.time.HasValue)
                        {
                            _mediaPlayer.Time = (long)(payload.time.Value * 1000);
                        }
                        break;

                    case "SET_AUDIO_TRACK":
                        if (payload.trackId.HasValue)
                        {
                            _mediaPlayer.SetAudioTrack(payload.trackId.Value);
                            BroadcastTrackDescriptions();
                        }
                        break;

                    case "QUERY_TRACKS":
                        BroadcastTrackDescriptions();
                        break;

                    case "SET_SUBTITLE_TRACK":
                        if (payload.trackId.HasValue)
                        {
                            _mediaPlayer.SetSpu(payload.trackId.Value);
                        }
                        break;

                    case "SET_VOLUME":
                        if (payload.volume.HasValue)
                        {
                            _mediaPlayer.Volume = Math.Clamp(payload.volume.Value, 0, 100);
                        }
                        break;

                    case "SET_RATE":
                        if (payload.rate.HasValue)
                        {
                            _mediaPlayer.SetRate(payload.rate.Value);
                        }
                        break;

                    case "STOP":
                        _mediaPlayer.Stop();
                        break;

                    case "TOGGLE_FULLSCREEN":
                        SetFullscreen(payload.fullscreen ?? !_isFullscreen);
                        break;

                    case "MINIMIZE":
                        WindowState = WindowState.Minimized;
                        break;

                    case "MAXIMIZE":
                        WindowState = (WindowState == WindowState.Maximized) ? WindowState.Normal : WindowState.Maximized;
                        break;

                    case "RESTORE":
                        WindowState = WindowState.Normal;
                        break;

                    case "CLOSE":
                        Close();
                        break;
                }
            }
            catch (Exception ex)
            {
                System.Diagnostics.Debug.WriteLine($"Bridge error: {ex.Message}");
            }
        }

        private void SetFullscreen(bool enable)
        {
            if (enable && !_isFullscreen)
            {
                _savedWindowState = WindowState;
                CustomTitleBar.Visibility = Visibility.Collapsed;
                WindowBorder.BorderThickness = new Thickness(0);
                RootGrid.Margin = new Thickness(0);
                WindowState = WindowState.Maximized;
                _isFullscreen = true;
            }
            else if (!enable && _isFullscreen)
            {
                CustomTitleBar.Visibility = Visibility.Visible;
                WindowState = _savedWindowState;
                MainWindow_StateChanged(null, EventArgs.Empty);
                _isFullscreen = false;
            }

            PostToReact(new
            {
                type = "FULLSCREEN_CHANGED",
                isFullscreen = _isFullscreen
            });
        }

        private void PostToReact(object data)
        {
            Dispatcher.InvokeAsync(() =>
            {
                try
                {
                    if (WebBrowser?.CoreWebView2 != null)
                    {
                        var json = JsonSerializer.Serialize(data);
                        WebBrowser.CoreWebView2.PostWebMessageAsJson(json);
                    }
                }
                catch
                {
                    // Ignore transient dispatches during navigation/destruction
                }
            });
        }

        private void MainWindow_Closing(object? sender, System.ComponentModel.CancelEventArgs e)
        {
            try
            {
                _mediaPlayer?.Stop();
                _mediaPlayer?.Dispose();
                _libVLC?.Dispose();
            }
            catch
            {
                // Clean teardown
            }
        }
    }
}
