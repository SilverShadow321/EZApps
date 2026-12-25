/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.text.format.DateUtils
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.text.HtmlCompat
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.CircularProgressIndicator
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import java.text.DateFormat
import java.util.Date
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private val Blue = Color(0xFFA9CEFF)
private val Dim = Color(0xFFB3BCCB)
private val Green = Color(0xFF9ED5AC)
private val Red = Color(0xFFFFB4AB)

@Composable
fun StoreScreen(onPhoneLink: () -> Unit) {
  val context = LocalContext.current
  val state by StoreModel.state.collectAsState()
  var selected by rememberSaveable { mutableStateOf<String?>(null) }
  var settings by rememberSaveable { mutableStateOf(false) }
  var installAfterPermission by remember { mutableStateOf<WatchApp?>(null) }
  val notificationPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
    installAfterPermission?.let { StoreModel.install(it) }; installAfterPermission = null
  }
  val app = state.apps.firstOrNull { it.packageName == selected }
  val canInstall = remember(state.resumeToken) { context.packageManager.canRequestPackageInstalls() }
  val version = remember { context.packageManager.getPackageInfo(context.packageName, 0).versionName.orEmpty() }
  val page = if (settings) "settings" else app?.packageName ?: "home"
  BackHandler(settings || app != null) { settings = false; selected = null }

  fun install(target: WatchApp) {
    if (!context.packageManager.canRequestPackageInstalls()) { openInstallPermission(context); return }
    if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
      installAfterPermission = target
      notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
    } else StoreModel.install(target)
  }

  AppScaffold {
    key(page) {
      val listState = rememberTransformingLazyColumnState()
      val spec = rememberTransformationSpec()
      var expanded by rememberSaveable { mutableStateOf(false) }
      LaunchedEffect(state.operation?.packageName) {
        if (app != null && state.operation?.packageName == app.packageName) listState.scrollToItem(0)
      }
      ScreenScaffold(scrollState = listState) { padding ->
        TransformingLazyColumn(
          state = listState,
          contentPadding = padding,
          modifier = Modifier.fillMaxSize(),
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(if (app != null) 2.dp else 4.dp),
        ) {
          item {
            if (app != null) {
              Text(app.name, Modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 2.dp)
                .semantics { heading() }.transformedHeight(this, spec), color = Blue, fontSize = 17.sp,
                lineHeight = 21.sp, textAlign = TextAlign.Center)
            } else {
              // The scaffold already supplies round-screen/time-text insets. A ListHeader
              // adds another 28dp of vertical padding around this two-line heading.
              Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 2.dp)
                .transformedHeight(this, spec), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(if (settings) "Store settings" else "EZ Wear Store", Modifier.semantics { heading() },
                  color = Blue, fontSize = 19.sp, lineHeight = 23.sp, textAlign = TextAlign.Center)
                if (page == "home") {
                  Text("v$version · ${state.apps.size} watch apps", color = Dim, fontSize = 10.sp, lineHeight = 13.sp)
                  if (state.refreshing) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                      CircularProgressIndicator(Modifier.size(12.dp))
                      Text("Refreshing...", color = Dim, fontSize = 12.sp, lineHeight = 15.sp)
                    }
                  } else Text(if (state.checkedAt > 0) "Checked ${catalogCheckTime(context, state.checkedAt)}"
                    else "Bundled catalog · connect to refresh", color = Dim, fontSize = 12.sp,
                    lineHeight = 15.sp, textAlign = TextAlign.Center)
                }
              }
            }
          }
          state.notice?.let { notice -> item {
            StoreNote(notice, if (state.noticeIsError) Red else Green, Modifier.transformedHeight(this, spec))
          } }
          state.operation?.let { op -> item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 4.dp).transformedHeight(this, spec),
              verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              if (op.phase != StorePhase.NEEDS_CONFIRMATION) CircularProgressIndicator(Modifier.size(20.dp))
              Text("${if (app?.packageName == op.packageName) "" else op.name + "\n"}${op.phase.label}${op.percent?.let { " $it%" } ?: ""}",
                Modifier.weight(1f), color = Blue, fontSize = 12.sp, lineHeight = 15.sp, textAlign = TextAlign.Center)
            }
          } }
          state.operation?.let { active ->
            if (active.phase == StorePhase.NEEDS_CONFIRMATION) item {
              // Recovery only: normal foreground installs open Android directly.
              StoreButton("Open Android installer", Modifier.transformedHeight(this, spec)) { StoreInstaller.confirm(context) }
            }
            item {
              StoreButton("Cancel", Modifier.transformedHeight(this, spec)) {
                // A completion broadcast can arrive before this click is dispatched.
                // Never dereference a now-cleared operation from a stale composition.
                StoreModel.cancel()
              }
            }
          }
          when {
            settings -> {
              item { StoreNote(if (canInstall) "App installation is allowed" else "App installation needs permission", if (canInstall) Green else Red, Modifier.transformedHeight(this, spec)) }
              item { StoreButton("Install permission", Modifier.transformedHeight(this, spec)) { openInstallPermission(context) } }
              item { StoreButton("Phone link", Modifier.transformedHeight(this, spec), enabled = state.operation == null, onClick = onPhoneLink) }
              item { StoreNote("Phone link is optional; this watch can download apps directly.", modifier = Modifier.transformedHeight(this, spec)) }
              item { StoreButton(if (expanded) "Hide help" else "About & help", Modifier.transformedHeight(this, spec)) { expanded = !expanded } }
              if (expanded) {
                item { StoreNote("EZ Wear Store v$version\nSigned EZ Apps catalog\nGPL-3.0-or-later", modifier = Modifier.transformedHeight(this, spec)) }
                item { StoreNote("First-time installation permission may need setup from your phone or computer.", modifier = Modifier.transformedHeight(this, spec)) }
                item { StoreNote("Website & source:\nsilvershadow321.github.io/EZApps", modifier = Modifier.transformedHeight(this, spec)) }
              }
            }
            app != null -> {
              val versions = AppVersions(state.installed[app.packageName], app.version, app.versionCode)
              val incompatible = app.incompatibility(Build.VERSION.SDK_INT, Build.SUPPORTED_ABIS.toList())
              item {
                Column(Modifier.fillMaxWidth().transformedHeight(this, spec), horizontalAlignment = Alignment.CenterHorizontally) {
                  versions.installedLine?.let { StoreNote(it, Green) }
                  if (versions.relation != VersionRelation.CURRENT) StoreNote("${versions.availableLine} · ${formatApkSize(app.bytes)}")
                  if (versions.relation == VersionRelation.CURRENT || versions.relation == VersionRelation.NEWER)
                    StoreNote(versions.statusLine, Green)
                }
              }
              incompatible?.let { reason -> item { StoreNote(reason, Red, Modifier.transformedHeight(this, spec)) } }
              if (versions.relation == VersionRelation.NOT_INSTALLED || versions.relation == VersionRelation.UPDATE) {
                if (state.operation?.packageName != app.packageName) item {
                  StoreButton(if (!canInstall) "Allow installs" else if (versions.installed != null) "Update" else "Install",
                    Modifier.transformedHeight(this, spec), state.operation == null && incompatible == null) { install(app) }
                }
              } else {
                if (!app.isFace) item {
                  StoreButton("Open app", Modifier.transformedHeight(this, spec)) {
                    val intent = context.packageManager.getLaunchIntentForPackage(app.packageName)
                    if (intent == null) StoreModel.notice("This app has no launcher screen", true)
                    else runCatching { context.startActivity(intent) }.onFailure { StoreModel.notice("Could not open this app", true) }
                  }
                }
              }
              item { StoreNote(app.summary, modifier = Modifier.transformedHeight(this, spec)) }
              if (app.isFace) item {
                StoreNote("After installing: long-press your watch face and add this face in the picker. It is not selected automatically.", modifier = Modifier.transformedHeight(this, spec))
              }
              item { StoreButton(if (expanded) "Hide details" else "Details", Modifier.transformedHeight(this, spec)) { expanded = !expanded } }
              if (expanded) item {
                StoreNote(remember(app.description) {
                  if (Regex("<[A-Za-z][^>]*>").containsMatchIn(app.description))
                    HtmlCompat.fromHtml(app.description, HtmlCompat.FROM_HTML_MODE_LEGACY).toString().trim()
                  else app.description
                }, modifier = Modifier.transformedHeight(this, spec))
              }
            }
            else -> {
              state.catalogError?.let { error -> item { StoreNote(error, Red, Modifier.transformedHeight(this, spec)) } }
              state.apps.forEach { target -> item(key = target.packageName) {
                val versions = AppVersions(state.installed[target.packageName], target.version, target.versionCode)
                FilledTonalButton(
                  onClick = { selected = target.packageName },
                  modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp).heightIn(min = 56.dp).transformedHeight(this, spec),
                ) {
                  Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StoreIcon(target)
                    Column(Modifier.weight(1f)) {
                      Text(target.name, fontSize = 13.sp, lineHeight = 17.sp, maxLines = 2)
                      Text(versions.installedLine ?: versions.availableLine, fontSize = 10.sp,
                        lineHeight = 13.sp, color = if (versions.installed != null) Green else Blue)
                      if (versions.relation == VersionRelation.UPDATE || versions.relation == VersionRelation.NEWER)
                        Text(versions.availableLine, fontSize = 10.sp, lineHeight = 13.sp, color = Blue)
                    }
                  }
                }
              } }
              item { StoreButton("Refresh", Modifier.transformedHeight(this, spec), !state.refreshing && !state.loading) { StoreModel.refresh() } }
              item { StoreButton("Settings", Modifier.transformedHeight(this, spec)) { settings = true } }
            }
          }
          if (page != "home") item {
            StoreButton("Back to apps", Modifier.transformedHeight(this, spec)) { settings = false; selected = null }
          }
        }
      }
    }
  }
}

@Composable
private fun StoreIcon(app: WatchApp) {
  val context = LocalContext.current
  if (app.packageName == context.packageName) {
    Image(painterResource(de.needanapp.myzel.wear.R.drawable.ic_ez_wear), null, Modifier.size(32.dp))
    return
  }
  val image by produceState<ImageBitmap?>(null, app.packageName, app.icon?.sha256) {
    // Bundled icons remain an immediate offline fallback; loading/decoding never blocks UI.
    value = withContext(Dispatchers.IO) {
      runCatching { context.assets.open("watch-icons/${app.packageName}.png").use {
        BitmapFactory.decodeStream(it)?.asImageBitmap()
      } }.getOrNull()
    }
    val icon = app.icon ?: return@produceState
    val downloaded = try {
      withContext(Dispatchers.IO) {
        val bytes = StoreRepository(context).iconBytes(icon)
        val options = BitmapFactory.Options().apply {
          inJustDecodeBounds = true
          BitmapFactory.decodeByteArray(bytes, 0, bytes.size, this)
          require(outWidth in 1..MAX_ICON_DIMENSION && outHeight in 1..MAX_ICON_DIMENSION)
          inJustDecodeBounds = false
          inSampleSize = 1
          while (outWidth / inSampleSize.coerceAtLeast(1) > 128 || outHeight / inSampleSize.coerceAtLeast(1) > 128) {
            inSampleSize = inSampleSize.coerceAtLeast(1) * 2
          }
        }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)?.asImageBitmap()
      }
    } catch (cancelled: CancellationException) { throw cancelled }
    catch (_: Exception) { null }
    if (downloaded != null) value = downloaded
  }
  val displayedImage = image
  if (displayedImage != null) Image(displayedImage, null, Modifier.size(32.dp))
  else Box(Modifier.size(32.dp).background(MaterialTheme.colorScheme.surfaceContainer, CircleShape), contentAlignment = Alignment.Center) {
    Text(app.name.take(2), color = Blue, fontSize = 12.sp)
  }
}

@Composable
private fun StoreNote(text: String, color: Color = Dim, modifier: Modifier = Modifier) {
  Text(text, modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 2.dp), color = color,
    fontSize = 12.sp, lineHeight = 15.sp, textAlign = TextAlign.Center)
}

@Composable
private fun StoreButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
  FilledTonalButton(onClick = onClick, enabled = enabled,
    modifier = modifier.fillMaxWidth().padding(horizontal = 12.dp).heightIn(min = 48.dp)) {
    Text(text, fontSize = 13.sp, lineHeight = 17.sp, maxLines = 2, textAlign = TextAlign.Center)
  }
}

private fun catalogCheckTime(context: Context, checkedAt: Long): String =
  if (DateUtils.isToday(checkedAt)) android.text.format.DateFormat.getTimeFormat(context).format(Date(checkedAt))
  else DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(Date(checkedAt))

private fun openInstallPermission(context: Context) {
  try {
    context.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}")))
  } catch (e: Exception) {
    StoreModel.notice("This watch hides install permission. Use EZ Apps Store on your phone for one-time watch setup, or the setup instructions on our website.", true)
  }
}
