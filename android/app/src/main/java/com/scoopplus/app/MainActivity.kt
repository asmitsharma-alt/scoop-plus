package com.scoopplus.app

import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import com.scoopplus.app.databinding.ActivityMainBinding

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var assetLoader: WebViewAssetLoader
    private lateinit var nativePlayer: NativeVlcPlayer
    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var backPressedTime: Long = 0

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        // Initialize LibVLC Native Player for high-performance in-app multi-audio decoding
        nativePlayer = NativeVlcPlayer(this, binding.vlcVideoLayout, binding.webView)

        // Set status and navigation bar styling
        WindowCompat.setDecorFitsSystemWindows(window, true)
        val insetsController = WindowCompat.getInsetsController(window, window.decorView)
        insetsController.isAppearanceLightStatusBars = false
        insetsController.isAppearanceLightNavigationBars = false

        // Enable Chrome DevTools remote debugging
        WebView.setWebContentsDebuggingEnabled(true)

        // Setup local offline assets loader mapping root "/" directly to assets/
        assetLoader = WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        setupWebView()

        // Handle hardware and gesture back button
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customView != null) {
                    // Exit fullscreen video
                    hideCustomView()
                } else {
                    binding.webView.evaluateJavascript("window.handleAndroidBack ? window.handleAndroidBack() : false") { result ->
                        if (result != null && (result == "true" || result == "\"true\"")) {
                            // Back was handled by in-app player or menu
                            return@evaluateJavascript
                        }
                        if (binding.webView.canGoBack()) {
                            binding.webView.goBack()
                        } else {
                            val currentTime = System.currentTimeMillis()
                            if (currentTime - backPressedTime < 2000) {
                                isEnabled = false
                                onBackPressedDispatcher.onBackPressed()
                            } else {
                                backPressedTime = currentTime
                                Toast.makeText(this@MainActivity, "Press back again to exit Scoop+", Toast.LENGTH_SHORT).show()
                            }
                        }
                    }
                }
            }
        })

        // Load the bundled React web app
        binding.webView.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        binding.webView.apply {
            setBackgroundColor(android.graphics.Color.TRANSPARENT)

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = true
                allowContentAccess = true
                useWideViewPort = true
                loadWithOverviewMode = true
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                cacheMode = WebSettings.LOAD_DEFAULT
                userAgentString = "${settings.userAgentString} ScoopPlusApp/2.0.0"
            }

            // Expose native Android bridge to React JavaScript with NativeVlcPlayer support
            addJavascriptInterface(AndroidBridge(this@MainActivity, nativePlayer), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun onReceivedSslError(
                    view: WebView?,
                    handler: android.webkit.SslErrorHandler?,
                    error: android.net.http.SslError?
                ) {
                    handler?.proceed()
                }

                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val response = assetLoader.shouldInterceptRequest(request.url)
                    if (response == null) {
                        Log.d("ScoopPlusWeb", "Network/External request: ${request.url}")
                    }
                    return response
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    super.onReceivedError(view, request, error)
                    Log.e("ScoopPlusWeb", "Failed loading ${request?.url}: ${error?.description} (code ${error?.errorCode})")
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val url = request.url.toString()

                    // Handle Android Intent URLs (e.g. from External Player button)
                    if (url.startsWith("intent://") || url.startsWith("vlc://")) {
                        try {
                            val intent = Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                            if (intent != null) {
                                if (intent.resolveActivity(packageManager) != null) {
                                    startActivity(intent)
                                    return true
                                }
                                // Check for fallback URL
                                val fallbackUrl = intent.getStringExtra("browser_fallback_url")
                                if (fallbackUrl != null) {
                                    view.loadUrl(fallbackUrl)
                                    return true
                                }
                            }
                        } catch (e: Exception) {
                            Toast.makeText(this@MainActivity, "Player not installed", Toast.LENGTH_SHORT).show()
                        }
                        return true
                    }

                    // Keep app navigation inside the WebView
                    return false
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                    Log.d("ScoopPlusJS", "[${consoleMessage?.messageLevel()}] ${consoleMessage?.message()} -- line ${consoleMessage?.lineNumber()} of ${consoleMessage?.sourceId()}")
                    return true
                }

                override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                    showCustomView(view, callback)
                }

                override fun onHideCustomView() {
                    hideCustomView()
                }

                override fun getDefaultVideoPoster(): Bitmap? {
                    return Bitmap.createBitmap(10, 10, Bitmap.Config.ARGB_8888)
                }
            }
        }
    }

    private fun showCustomView(view: View?, callback: WebChromeClient.CustomViewCallback?) {
        if (customView != null) {
            callback?.onCustomViewHidden()
            return
        }

        customView = view
        customViewCallback = callback

        binding.webView.visibility = View.GONE
        binding.customViewContainer.apply {
            visibility = View.VISIBLE
            addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        }

        // Switch to landscape orientation and immersive mode
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    private fun hideCustomView() {
        if (customView == null) return

        binding.customViewContainer.apply {
            visibility = View.GONE
            removeView(customView)
        }
        binding.webView.visibility = View.VISIBLE

        customViewCallback?.onCustomViewHidden()
        customView = null
        customViewCallback = null

        // Restore orientation and system bars
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.show(WindowInsetsCompat.Type.systemBars())
    }

    override fun onDestroy() {
        nativePlayer.release()
        binding.webView.destroy()
        super.onDestroy()
    }
}
