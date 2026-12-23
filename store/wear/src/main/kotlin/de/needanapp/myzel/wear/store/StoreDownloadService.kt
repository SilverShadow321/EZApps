/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import androidx.core.content.pm.PackageInfoCompat
import de.needanapp.myzel.wear.MainActivity
import de.needanapp.myzel.wear.R
import java.io.File
import java.net.HttpURLConnection
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class StoreDownloadService : Service() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private var job: Job? = null
  @Volatile private var systemTimedOut = false
  @Volatile private var connection: HttpURLConnection? = null
  private val manager get() = getSystemService(NotificationManager::class.java)

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == "cancel") {
      job?.cancel()
      // Disconnect may wait for an in-flight socket read: never do that on the UI thread.
      scope.launch { connection?.disconnect() }
      if (job == null) { StoreModel.finish("Download cancelled"); stopSelf() }
      return START_NOT_STICKY
    }
    if (job?.isActive == true) return START_NOT_STICKY
    manager.createNotificationChannel(NotificationChannel("wear-download", "Store downloads", NotificationManager.IMPORTANCE_LOW))
    startForeground(2401, notification("Preparing download", 0))
    val pkg = intent?.getStringExtra("package")
    job = scope.launch {
      val file = File(cacheDir, "wear-store-download.part")
      val lock = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "EZWearStore:download")
      try {
        lock.acquire(11 * 60_000L)
        val deadline = SystemClock.elapsedRealtime() + 10 * 60_000L
        val app = StoreModel.state.value.apps.firstOrNull { it.packageName == pkg } ?: error("Refresh the catalog and try again")
        require(packageManager.canRequestPackageInstalls()) { "Allow app installations before downloading" }
        require(app.incompatibility(android.os.Build.VERSION.SDK_INT, android.os.Build.SUPPORTED_ABIS.toList()) == null) {
          "This app is not compatible with your watch"
        }
        val installed = runCatching { PackageInfoCompat.getLongVersionCode(packageManager.getPackageInfo(app.packageName, 0)) }.getOrDefault(0)
        require(installed < app.versionCode) { "This version or a newer version is already installed" }
        require(cacheDir.usableSpace > app.bytes * 3 + 5 * 1024 * 1024) { "Not enough free storage" }
        StoreModel.operation(StoreOperation(app.packageName, app.name, StorePhase.DOWNLOADING, 0))
        val http = openRepositoryConnection(repositoryUrl(app.path))
        connection = http
        try {
          require(http.responseCode == 200) { "Download failed (HTTP ${http.responseCode})" }
          require(http.contentLengthLong < 0 || http.contentLengthLong == app.bytes) { "Download size does not match the catalog" }
          var count = 0L
          var shown = -1
          http.inputStream.use { input -> file.outputStream().use { output ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
              currentCoroutineContext().ensureActive()
              require(SystemClock.elapsedRealtime() < deadline) { "Download timed out. Check your connection and retry." }
              val read = input.read(buffer)
              if (read < 0) break
              count += read
              require(count <= app.bytes) { "Download is larger than expected" }
              output.write(buffer, 0, read)
              val progress = (count * 100 / app.bytes).toInt()
              if (progress != shown) {
                shown = progress
                StoreModel.operation(StoreOperation(app.packageName, app.name, StorePhase.DOWNLOADING, progress))
                manager.notify(2401, notification(app.name, progress))
              }
            }
          } }
          require(count == app.bytes && sha256(file) == app.sha256) { "Download verification failed. Nothing was installed." }
        } finally { connection = null; http.disconnect() }
        currentCoroutineContext().ensureActive()
        StoreModel.operation(StoreOperation(app.packageName, app.name, StorePhase.VERIFYING))
        val info = packageManager.getPackageArchiveInfo(file.path, PackageManager.GET_SIGNING_CERTIFICATES)
          ?: error("The downloaded file is not an Android app")
        require(info.packageName == app.packageName && PackageInfoCompat.getLongVersionCode(info) == app.versionCode) { "APK identity does not match the catalog" }
        val actualSigners = info.signingInfo?.apkContentsSigners?.map { sha256(it.toByteArray()) }.orEmpty()
        require(actualSigners.isNotEmpty() && actualSigners.all { it in app.signers }) { "APK signing identity does not match the catalog" }
        currentCoroutineContext().ensureActive()
        StoreInstaller.stage(this@StoreDownloadService, app, file)
      } catch (e: CancellationException) {
        reportCancellation()
      } catch (e: Exception) {
        // Disconnecting a blocked socket after Cancel may throw IOException, not CancellationException.
        if (!currentCoroutineContext().isActive) reportCancellation()
        else StoreModel.finish(e.message?.take(180) ?: "Download failed. Check your connection and retry.", true)
      } finally {
        connection?.disconnect(); connection = null
        file.delete()
        if (lock.isHeld) lock.release()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
      }
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    val active = connection
    if (active != null) CoroutineScope(Dispatchers.IO).launch { active.disconnect() }
    scope.cancel()
    super.onDestroy()
  }

  override fun onTimeout(startId: Int, fgsType: Int) {
    systemTimedOut = true
    job?.cancel()
    stopSelf()
  }

  private fun reportCancellation() {
    StoreModel.finish(if (systemTimedOut) "System download time limit reached. Open the store and retry." else "Download cancelled", systemTimedOut)
  }

  private fun notification(text: String, progress: Int): Notification {
    val open = PendingIntent.getActivity(this, 2401, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val cancel = PendingIntent.getService(this, 2401, Intent(this, StoreDownloadService::class.java).setAction("cancel"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    return Notification.Builder(this, "wear-download").setSmallIcon(R.drawable.ic_notification)
      .setContentTitle("EZ Wear Store").setContentText(text).setContentIntent(open).setOngoing(true)
      .setProgress(100, progress, progress == 0).addAction(Notification.Action.Builder(null, "Cancel", cancel).build()).build()
  }
}
