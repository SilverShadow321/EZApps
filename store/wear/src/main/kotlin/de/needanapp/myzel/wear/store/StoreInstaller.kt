/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Bundle
import androidx.core.content.IntentCompat
import androidx.core.content.pm.PackageInfoCompat
import de.needanapp.myzel.wear.R
import de.needanapp.myzel.wear.WatchLink
import java.io.File
import kotlinx.coroutines.ensureActive

private const val CHANNEL = "wear-store-install"
private const val NOTIFICATION = 2402

object StoreInstaller {
  private fun prefs(context: Context) = context.getSharedPreferences("wear-store-install", Context.MODE_PRIVATE)

  suspend fun stage(context: Context, app: WatchApp, apk: File) {
    val manager = context.packageManager.packageInstaller
    val installed = runCatching {
      PackageInfoCompat.getLongVersionCode(context.packageManager.getPackageInfo(app.packageName, 0))
    }.getOrNull()
    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
      setAppPackageName(app.packageName)
      setSize(apk.length())
      // Update was explicitly requested by the user. Let Android skip its extra dialog
      // only where its ownership, permission and target-SDK rules allow this update.
      // First installs always request approval; all updates retain the system fallback.
      if (android.os.Build.VERSION.SDK_INT >= 31) setRequireUserAction(
        if (requestUnattendedUpdate(android.os.Build.VERSION.SDK_INT, installed, app.versionCode))
          PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED
        else PackageInstaller.SessionParams.USER_ACTION_REQUIRED)
    }
    val id = manager.createSession(params)
    var committed = false
    try {
      check(prefs(context).edit().putInt("session", id).putString("package", app.packageName)
        .putString("name", app.name).putLong("version", app.versionCode)
        .putString("phase", StorePhase.PREPARING_INSTALL.name).commit()) { "Could not save installation state" }
      manager.openSession(id).use { session ->
        apk.inputStream().use { input ->
          session.openWrite("base.apk", 0, apk.length()).use { output ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
              kotlinx.coroutines.currentCoroutineContext().ensureActive()
              val count = input.read(buffer)
              if (count < 0) break
              output.write(buffer, 0, count)
            }
            session.fsync(output)
          }
        }
        val callback = Intent(context, StoreInstallReceiver::class.java)
          .setData(Uri.parse("ezwearstore://install/$id")).putExtra("session", id)
        val sender = PendingIntent.getBroadcast(context, id, callback,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE).intentSender
        kotlinx.coroutines.currentCoroutineContext().ensureActive()
        // A UI cancel may have abandoned this session while its bytes were being copied.
        synchronized(this) {
          check(prefs(context).getInt("session", -1) == id) { "Installation cancelled" }
          setPhase(context, id, StorePhase.INSTALLING)
          session.commit(sender)
          committed = true
        }
      }
    } finally {
      if (!committed) {
        runCatching { manager.abandonSession(id) }
        if (prefs(context).getInt("session", -1) == id) clear(context)
      }
    }
  }

  fun onStatus(context: Context, intent: Intent) {
    val p = prefs(context)
    val id = intent.getIntExtra("session", -1)
    if (id < 0 || p.getInt("session", -2) != id) return
    val name = p.getString("name", "App")!!
    when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
      PackageInstaller.STATUS_PENDING_USER_ACTION -> {
        val confirm = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_INTENT, Intent::class.java)
        if (confirm == null) { fail(context, "Installation confirmation is unavailable. Try again."); return }
        val open = PendingIntent.getActivity(context, id, confirmationIntent(context, id).putExtra("confirm", confirm),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val openNow = WatchLink.inForeground
        // Never render a second confirmation button immediately before opening Android.
        setPhase(context, id, if (openNow) StorePhase.OPENING_INSTALLER else StorePhase.NEEDS_CONFIRMATION)
        val notifications = context.getSystemService(NotificationManager::class.java)
        notifications.createNotificationChannel(NotificationChannel(CHANNEL, "App installation", NotificationManager.IMPORTANCE_HIGH))
        notifications.notify(NOTIFICATION, Notification.Builder(context, CHANNEL)
          .setSmallIcon(R.drawable.ic_notification).setContentTitle("Install $name")
          .setContentText("Open Android installer to approve").setContentIntent(open).setAutoCancel(false).build())
        if (openNow) openInstaller(context, id, open)
      }
      PackageInstaller.STATUS_SUCCESS -> {
        clear(context)
        StoreModel.finish("$name installed")
      }
      else -> {
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        val message = when (status) {
          PackageInstaller.STATUS_FAILURE_ABORTED -> "Installation cancelled"
          PackageInstaller.STATUS_FAILURE_STORAGE -> "Not enough free storage"
          PackageInstaller.STATUS_FAILURE_BLOCKED -> "Installation blocked. Check install permission."
          PackageInstaller.STATUS_FAILURE_CONFLICT -> "Installed app has a different signing identity. It was not replaced."
          PackageInstaller.STATUS_FAILURE_INCOMPATIBLE -> "This app is not compatible with your watch"
          else -> "Installation failed. Try again."
        }
        fail(context, message)
      }
    }
  }

  fun confirm(context: Context) {
    val id = prefs(context).getInt("session", -1)
    val open = if (id >= 0) PendingIntent.getActivity(context, id, confirmationIntent(context, id),
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE) else null
    if (open == null) StoreModel.notice("Confirmation is not ready. Wait briefly, or cancel and retry.", true)
    else openInstaller(context, id, open)
  }

  private fun openInstaller(context: Context, id: Int, open: PendingIntent) {
    if (!setPhase(context, id, StorePhase.OPENING_INSTALLER)) return
    runCatching { open.send() }.onFailure { installerUnavailable(context, id) }
  }

  @Synchronized private fun setPhase(context: Context, id: Int, phase: StorePhase): Boolean {
    val p = prefs(context)
    if (id < 0 || p.getInt("session", -1) != id) return false
    p.edit().putString("phase", phase.name).commit()
    StoreModel.operation(StoreOperation(p.getString("package", "")!!, p.getString("name", "App")!!, phase))
    return true
  }

  fun installerOpened(context: Context, id: Int): Boolean = setPhase(context, id, StorePhase.INSTALLING)

  fun installerUnavailable(context: Context, id: Int) {
    if (setPhase(context, id, StorePhase.NEEDS_CONFIRMATION))
      StoreModel.notice("Could not open Android installer. Open it below, or cancel and retry.", true)
  }

  @Synchronized fun cancel(context: Context) {
    val id = prefs(context).getInt("session", -1)
    if (id >= 0) runCatching { context.packageManager.packageInstaller.abandonSession(id) }
    clear(context)
    StoreModel.finish("Installation cancelled")
  }

  fun restore(context: Context) {
    // A self-update can replace this process before its success callback runs.
    // Reconcile first so a completed session never flashes a recovery action.
    reconcile(context)
    val p = prefs(context)
    val id = p.getInt("session", -1)
    if (id >= 0) {
      val canOpen = PendingIntent.getActivity(context, id, confirmationIntent(context, id),
        PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE) != null
      setPhase(context, id, restoredInstallPhase(p.getString("phase", null), canOpen))
    }
  }

  fun reconcile(context: Context) {
    val p = prefs(context)
    val id = p.getInt("session", -1)
    if (id < 0) return
    val pkg = p.getString("package", "")!!
    val installed = runCatching { PackageInfoCompat.getLongVersionCode(context.packageManager.getPackageInfo(pkg, 0)) }.getOrDefault(0)
    if (installed >= p.getLong("version", Long.MAX_VALUE)) {
      val name = p.getString("name", "App")!!
      runCatching { context.packageManager.packageInstaller.abandonSession(id) }
      clear(context); StoreModel.finish("$name installed")
    } else if (context.packageManager.packageInstaller.getSessionInfo(id) == null) {
      clear(context); StoreModel.finish("Previous installation did not finish. Try again.", true)
    }
  }

  private fun fail(context: Context, message: String) {
    val id = prefs(context).getInt("session", -1)
    if (id >= 0) runCatching { context.packageManager.packageInstaller.abandonSession(id) }
    clear(context); StoreModel.finish(message, true)
  }

  private fun clear(context: Context) {
    val id = prefs(context).getInt("session", -1)
    if (id >= 0) PendingIntent.getActivity(context, id, confirmationIntent(context, id),
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)?.cancel()
    prefs(context).edit().clear().commit()
    context.getSystemService(NotificationManager::class.java).cancel(NOTIFICATION)
  }

  private fun confirmationIntent(context: Context, id: Int) = Intent(context, StoreConfirmActivity::class.java)
    .setData(Uri.parse("ezwearstore://confirm/$id")).putExtra("session", id)
}

class StoreInstallReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = StoreInstaller.onStatus(context, intent)
}

/** Not exported: only our system-held PendingIntent can deliver a confirmation intent here. */
class StoreConfirmActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val id = intent.getIntExtra("session", -1)
    val confirm = IntentCompat.getParcelableExtra(intent, "confirm", Intent::class.java)
    if (confirm != null && StoreInstaller.installerOpened(this, id)) runCatching { startActivity(confirm) }
      .onFailure { StoreInstaller.installerUnavailable(this, id) }
    else if (confirm == null) StoreInstaller.installerUnavailable(this, id)
    finish()
  }
}
