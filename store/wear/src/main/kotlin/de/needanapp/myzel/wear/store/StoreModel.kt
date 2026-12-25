/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

import android.annotation.SuppressLint
import android.content.Context
import android.content.BroadcastReceiver
import android.content.IntentFilter
import android.content.Intent
import java.io.File
import androidx.core.content.ContextCompat
import androidx.core.content.pm.PackageInfoCompat
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class StorePhase(val label: String, val installerStage: Boolean = false) {
  STARTING("Starting download"), DOWNLOADING("Downloading"), VERIFYING("Verifying app"),
  PREPARING_INSTALL("Preparing installation", true), OPENING_INSTALLER("Opening Android installer", true),
  INSTALLING("Installing", true), NEEDS_CONFIRMATION("Android approval needed", true)
}
data class StoreOperation(val packageName: String, val name: String, val phase: StorePhase, val percent: Int? = null)
data class StoreState(
  val apps: List<WatchApp> = emptyList(),
  val loading: Boolean = true,
  val refreshing: Boolean = false,
  val checkedAt: Long = 0,
  val catalogError: String? = null,
  val installed: Map<String, InstalledAppVersion> = emptyMap(),
  val operation: StoreOperation? = null,
  val notice: String? = null,
  val noticeIsError: Boolean = false,
  val resumeToken: Int = 0,
)

@SuppressLint("StaticFieldLeak") // application context only
object StoreModel {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val refreshing = AtomicBoolean(false)
  private val installing = AtomicBoolean(false)
  private val mutable = MutableStateFlow(StoreState())
  val state = mutable.asStateFlow()
  private lateinit var context: Context
  private lateinit var repository: StoreRepository
  private var timestamp = 0L

  fun init(app: Context) {
    context = app.applicationContext
    repository = StoreRepository(context)
    val packages = IntentFilter().apply {
      addAction(Intent.ACTION_PACKAGE_ADDED)
      addAction(Intent.ACTION_PACKAGE_REPLACED)
      addAction(Intent.ACTION_PACKAGE_REMOVED)
      addDataScheme("package")
    }
    ContextCompat.registerReceiver(context, object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) { scope.launch { updateInstalled() } }
    }, packages, ContextCompat.RECEIVER_NOT_EXPORTED)
    if (File(context.cacheDir, "wear-store-download.part").delete()) {
      notice("Previous download was interrupted. Select the app to retry.", true)
    }
    StoreInstaller.restore(context)
    refreshing.set(true)
    scope.launch {
      runCatching { repository.loadSaved() }.onSuccess { catalog ->
        timestamp = catalog.timestamp
        mutable.update { it.copy(apps = catalog.apps, loading = false, checkedAt = repository.checkedAt()) }
        updateInstalled()
      }.onFailure { mutable.update { it.copy(loading = false, catalogError = "Saved catalog unavailable. Connect and refresh.") } }
      refreshing.set(false)
      refresh()
    }
  }

  fun onResume() {
    mutable.update { it.copy(resumeToken = it.resumeToken + 1) }
    scope.launch { updateInstalled() }
    StoreInstaller.reconcile(context)
    if (!state.value.loading && System.currentTimeMillis() - state.value.checkedAt > 5 * 60_000) refresh()
  }

  fun refresh() {
    if (!refreshing.compareAndSet(false, true)) return
    mutable.update { it.copy(refreshing = true, catalogError = null) }
    scope.launch {
      try {
        val catalog = repository.refresh(timestamp)
        timestamp = catalog.timestamp
        mutable.update { it.copy(apps = catalog.apps, checkedAt = repository.checkedAt(), catalogError = null) }
        updateInstalled()
      } catch (e: Exception) {
        mutable.update { it.copy(catalogError = "Could not refresh. Check your connection and try again. Saved apps remain available.") }
      } finally {
        refreshing.set(false)
        mutable.update { it.copy(refreshing = false, loading = false) }
      }
    }
  }

  fun install(app: WatchApp) {
    if (!installing.compareAndSet(false, true)) return
    mutable.update { it.copy(operation = StoreOperation(app.packageName, app.name, StorePhase.STARTING), notice = null) }
    try {
      ContextCompat.startForegroundService(context, Intent(context, StoreDownloadService::class.java)
        .putExtra("package", app.packageName))
    } catch (e: Exception) { finish("Could not start download. Keep the store open and retry.", true) }
  }

  fun cancel() {
    val active = state.value.operation ?: return
    if (active.phase.installerStage) StoreInstaller.cancel(context)
    else runCatching {
      context.startService(Intent(context, StoreDownloadService::class.java).setAction("cancel"))
    }.onFailure {
      notice("Could not cancel yet. Keep the store open and retry.", true)
    }
  }

  fun operation(value: StoreOperation) {
    installing.set(true)
    mutable.update { it.copy(operation = value) }
  }

  fun finish(message: String, error: Boolean = false) {
    installing.set(false)
    mutable.update { it.copy(operation = null, notice = message, noticeIsError = error) }
    scope.launch { updateInstalled() }
  }

  fun notice(message: String, error: Boolean = false) {
    mutable.update { it.copy(notice = message, noticeIsError = error) }
  }

  private fun updateInstalled() {
    val versions = state.value.apps.mapNotNull { app ->
      runCatching {
        val info = context.packageManager.getPackageInfo(app.packageName, 0)
        app.packageName to InstalledAppVersion(PackageInfoCompat.getLongVersionCode(info), info.versionName)
      }.getOrNull()
    }.toMap()
    mutable.update { it.copy(installed = versions) }
  }
}
