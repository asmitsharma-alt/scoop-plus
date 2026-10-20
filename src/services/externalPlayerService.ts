/**
 * External Player Service
 * Directly launches media streams in the user's default video player, prioritizing VLC Media Player.
 * Zero pop-ups / modals — triggers immediate playback on click across Android, iOS, Windows, and Mac.
 */

export interface ExternalPlayerLaunchResult {
  success: boolean;
  method: string;
}

export function openInExternalPlayer(streamUrl: string, title: string = 'Stream'): ExternalPlayerLaunchResult {
  if (!streamUrl) {
    return { success: false, method: 'none' };
  }

  const cleanUrl = streamUrl.trim();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);

  // 1. Silent clipboard copy so the user has the direct stream URL ready if needed
  try {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(cleanUrl).catch(() => {});
    } else {
      const tempInput = document.createElement('input');
      tempInput.value = cleanUrl;
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      document.body.removeChild(tempInput);
    }
  } catch (_) {}

  // 2. Android: Priority VLC, fallback to default video player / stream URL
  if (isAndroid) {
    // If running inside Scoop+ native Android App, call direct native bridge
    if (typeof (window as any).AndroidBridge?.openInExternalPlayer === 'function') {
      (window as any).AndroidBridge.openInExternalPlayer(cleanUrl, title);
      return { success: true, method: 'android_bridge_vlc' };
    }

    const noProto = cleanUrl.replace(/^https?:\/\//, '');

    // Priority 1: Android Intent targeting VLC specifically
    // S.browser_fallback_url ensures seamless fallback to the stream URL without errors if VLC is missing
    const vlcIntentUrl = `intent://${noProto}#Intent;action=android.intent.action.VIEW;scheme=https;type=video/*;package=org.videolan.vlc;S.browser_fallback_url=${encodeURIComponent(cleanUrl)};end;`;

    window.location.href = vlcIntentUrl;

    // Priority 2 Fallback: If page remains active (VLC not installed), launch generic video intent for default player (MX Player, Just Player, etc.)
    setTimeout(() => {
      if (!document.hidden) {
        const genericIntentUrl = `intent://${noProto}#Intent;action=android.intent.action.VIEW;scheme=https;type=video/*;end;`;
        window.location.href = genericIntentUrl;
      }
    }, 1200);

    return { success: true, method: 'android_intent_vlc' };
  }

  // 3. iOS: VLC x-callback protocol
  if (isIOS) {
    const vlcUrl = `vlc-x-callback://x-callback-url/stream?url=${encodeURIComponent(cleanUrl)}`;
    window.location.href = vlcUrl;

    setTimeout(() => {
      if (!document.hidden) {
        window.location.href = `vlc://${cleanUrl}`;
      }
    }, 800);

    return { success: true, method: 'ios_vlc' };
  }

  // 4. Desktop (Windows / Mac / Linux):
  // Priority: VLC Protocol Handler -> Default Player via .M3U Playlist File
  const safeFilename = title.replace(/[^a-zA-Z0-9_\-]/g, '_') + '.m3u';
  const m3uContent = `#EXTM3U\n#EXTINF:-1,${title}\n${cleanUrl}\n`;
  const blob = new Blob([m3uContent], { type: 'audio/x-mpegurl;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  // Attempt vlc:// protocol in hidden iframe (launches VLC if registered)
  try {
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = `vlc://${cleanUrl}`;
    document.body.appendChild(iframe);
    setTimeout(() => {
      try {
        document.body.removeChild(iframe);
      } catch (_) {}
    }, 2000);
  } catch (_) {}

  // Trigger .m3u playlist download/open (opens in VLC or default media player on Windows/Mac)
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = safeFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

  return { success: true, method: 'desktop_vlc_m3u' };
}
