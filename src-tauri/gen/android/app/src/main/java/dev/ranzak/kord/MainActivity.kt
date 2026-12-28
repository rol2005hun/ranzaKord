package dev.ranzak.kord

import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.content.Intent
import android.provider.Settings
import android.util.Log
import androidx.activity.enableEdgeToEdge
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    val url = intent?.data?.toString()
    if (url != null) {
    }

    if (android.os.Build.VERSION.SDK_INT >= 33) {
        if (androidx.core.content.ContextCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            androidx.core.app.ActivityCompat.requestPermissions(this, arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 101)
        }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    val url = intent.data?.toString()
    if (url != null) {
      val root = window.decorView.rootView
      val webView = findWebView(root)
      if (webView != null) {
        val js = "javascript:window.dispatchEvent(new CustomEvent('android_intent', { detail: '${url}' }));"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
      }
    }
  }

  private var isInterfaceAdded = false

  override fun onResume() {
      super.onResume()
      if (!isInterfaceAdded) {
          val root = window.decorView.rootView
          val webView = findWebView(root)
          if (webView != null) {
              webView.addJavascriptInterface(MediaInterface(this), "AndroidMedia")
              webView.addJavascriptInterface(UpdaterInterface(this, webView), "AndroidUpdater")
              MediaService.webViewRef = java.lang.ref.WeakReference(webView)
              isInterfaceAdded = true
          }
      }
  }

  private fun findWebView(view: android.view.View): android.webkit.WebView? {
      if (view is android.webkit.WebView) return view
      if (view is android.view.ViewGroup) {
          for (i in 0 until view.childCount) {
              val child = view.getChildAt(i)
              val wv = findWebView(child)
              if (wv != null) return wv
          }
      }
      return null
  }

  class MediaInterface(private val context: android.content.Context) {
      @android.webkit.JavascriptInterface
      fun updateState(isPlaying: Boolean, title: String, artist: String, imageUrl: String) {
          val intent = Intent(context, MediaService::class.java).apply {
              action = MediaService.ACTION_UPDATE_STATE
              putExtra("IS_PLAYING", isPlaying)
              putExtra("TITLE", title)
              putExtra("ARTIST", artist)
              putExtra("IMAGE_URL", imageUrl)
          }
          if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
              context.startForegroundService(intent)
          } else {
              context.startService(intent)
          }
      }

      @android.webkit.JavascriptInterface
      fun stopService() {
          val intent = Intent(context, MediaService::class.java).apply {
              action = MediaService.ACTION_STOP
          }
          if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
              context.startForegroundService(intent)
          } else {
              context.startService(intent)
          }
      }
  }

  class UpdaterInterface(
      private val context: android.content.Context,
      private val webView: android.webkit.WebView
  ) {
      private val webViewRef = java.lang.ref.WeakReference(webView)

      private fun emitEvent(name: String, detailJson: String = "{}") {
          val wv = webViewRef.get() ?: return
          val js = "window.dispatchEvent(new CustomEvent('$name', { detail: $detailJson }));"
          wv.post {
              wv.evaluateJavascript(js, null)
          }
      }

      private fun followRedirects(startUrl: String, maxRedirects: Int = 6): HttpURLConnection {
          var currentUrl = startUrl
          var redirects = 0
          while (redirects < maxRedirects) {
              val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                  instanceFollowRedirects = false
                  connectTimeout = 15000
                  readTimeout = 30000
                  setRequestProperty("User-Agent", "ranzaKord-Android-Updater")
              }
              val code = conn.responseCode
              if (code in 300..399) {
                  val location = conn.getHeaderField("Location")
                  conn.disconnect()
                  if (location.isNullOrBlank()) {
                      throw IllegalStateException("Redirect missing Location header")
                  }
                  currentUrl = URL(URL(currentUrl), location).toString()
                  redirects++
                  continue
              }
              if (code !in 200..299) {
                  conn.disconnect()
                  throw IllegalStateException("HTTP $code")
              }
              return conn
          }
          throw IllegalStateException("Too many redirects")
      }

      @android.webkit.JavascriptInterface
      fun downloadAndInstall(url: String) {
          Thread {
              try {
                  val apkFile = File(context.cacheDir, "update.apk")
                  if (apkFile.exists()) {
                      apkFile.delete()
                  }

                  val conn = followRedirects(url)
                  val totalBytes = conn.contentLengthLong
                  var downloadedBytes = 0L
                  var lastEmitTime = 0L

                  conn.inputStream.use { input ->
                      FileOutputStream(apkFile).use { output ->
                          val buffer = ByteArray(16384)
                          var read: Int
                          while (input.read(buffer).also { read = it } != -1) {
                              output.write(buffer, 0, read)
                              downloadedBytes += read
                              val now = System.currentTimeMillis()
                              if (now - lastEmitTime >= 150L || (totalBytes > 0 && downloadedBytes >= totalBytes)) {
                                  lastEmitTime = now
                                  val detail = JSONObject()
                                      .put("progress", downloadedBytes)
                                      .put("total", if (totalBytes > 0) totalBytes else downloadedBytes)
                                      .toString()
                                  emitEvent("android_update_progress", detail)
                              }
                          }
                          output.flush()
                      }
                  }
                  conn.disconnect()

                  launchInstaller(apkFile)
              } catch (e: Exception) {
                  val detail = JSONObject()
                      .put("message", e.message ?: "Download failed")
                      .toString()
                  emitEvent("android_update_error", detail)
              }
          }.start()
      }

      @android.webkit.JavascriptInterface
      fun installPendingApk() {
          try {
              val apkFile = File(context.cacheDir, "update.apk")
              if (!apkFile.exists()) {
                  val detail = JSONObject()
                      .put("message", "APK file not found")
                      .toString()
                  emitEvent("android_update_error", detail)
                  return
              }
              launchInstaller(apkFile)
          } catch (e: Exception) {
              val detail = JSONObject()
                  .put("message", e.message ?: "Install failed")
                  .toString()
              emitEvent("android_update_error", detail)
          }
      }

      private fun launchInstaller(apkFile: File) {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
              val settingsIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                  data = Uri.parse("package:${context.packageName}")
                  addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
              }
              context.startActivity(settingsIntent)
              emitEvent("android_update_permission_required")
              return
          }

          val apkUri = FileProvider.getUriForFile(
              context,
              "${context.packageName}.fileprovider",
              apkFile
          )
          val installIntent = Intent(Intent.ACTION_VIEW).apply {
              setDataAndType(apkUri, "application/vnd.android.package-archive")
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
              addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          }
          context.startActivity(installIntent)
          emitEvent("android_update_ready")
      }
  }
}
