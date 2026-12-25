/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.net.URI
import java.security.MessageDigest
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream
import java.util.zip.ZipEntry
import org.fdroid.index.IndexParser
import org.fdroid.index.v2.EntryVerifier
import org.fdroid.index.v2.PackageVersionV2

const val REPO_URL = "https://silvershadow321.github.io/EZApps/repo"
const val REPO_PIN = "7476e695b4236d0dfd21da3846c729fcf606aef08cd7facaf3bf7e569e7e57ff"
const val MAX_INDEX_BYTES = 20 * 1024 * 1024
const val MAX_APK_BYTES = 100L * 1024 * 1024

data class WatchApp(
  val packageName: String,
  val name: String,
  val summary: String,
  val description: String,
  val version: String,
  val versionCode: Long,
  val minSdk: Int,
  val maxSdk: Int?,
  val abis: List<String>,
  val path: String,
  val sha256: String,
  val bytes: Long,
  val signers: List<String>,
  val icon: CatalogIcon? = null,
) {
  val isFace: Boolean get() = packageName.startsWith("com.silvershadow.ezwatchface")
  fun incompatibility(sdk: Int, supportedAbis: List<String>): String? = when {
    sdk < minSdk -> "Requires Android API $minSdk or newer"
    maxSdk != null && sdk > maxSdk -> "Not compatible with this system version"
    abis.isNotEmpty() && abis.none { it in supportedAbis } -> "Not compatible with this watch CPU"
    else -> null
  }
}

data class Catalog(val timestamp: Long, val apps: List<WatchApp>)
data class CatalogBytes(val entry: ByteArray, val index: ByteArray)

/** Filter by device before comparing codes: the paired phone APK has a higher code. */
internal fun newestWatchVersion(versions: Collection<PackageVersionV2>): PackageVersionV2? =
  versions.filter { v -> v.manifest.features.any { it.name == "android.hardware.type.watch" } &&
    v.releaseChannels.isEmpty() && !v.hasKnownVulnerability }.maxByOrNull { it.versionCode }

fun formatApkSize(bytes: Long): String = when {
  bytes < 1024 -> "$bytes B"
  bytes < 1024 * 1024 -> "${(bytes + 1023) / 1024} KB"
  else -> String.format(java.util.Locale.getDefault(), "%.1f MB", bytes / 1048576.0)
}

/** All downloads stay inside the pinned HTTPS repository, including metadata-supplied paths. */
fun repositoryUrl(path: String): String {
  require(path.isNotBlank() && path.length < 1024)
  val relative = path.removePrefix("/")
  require(relative.matches(Regex("[A-Za-z0-9_./=+\\-]+"))) { "Invalid repository file path" }
  require(relative.split('/').none { it == "." || it == ".." || it.isEmpty() })
  val result = URI("$REPO_URL/").resolve(relative).normalize()
  require(result.toString().startsWith("$REPO_URL/"))
  return result.toString()
}

fun sha256(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256")
  .digest(bytes).joinToString("") { "%02x".format(it) }

fun sha256(file: File): String {
  val digest = MessageDigest.getInstance("SHA-256")
  file.inputStream().use { input ->
    val buffer = ByteArray(64 * 1024)
    while (true) {
      val read = input.read(buffer)
      if (read < 0) break
      digest.update(buffer, 0, read)
    }
  }
  return digest.digest().joinToString("") { "%02x".format(it) }
}

fun InputStream.readBounded(limit: Int): ByteArray {
  val out = ByteArrayOutputStream()
  val buffer = ByteArray(16 * 1024)
  while (true) {
    val read = read(buffer)
    if (read < 0) break
    require(out.size().toLong() + read <= limit) { "Download exceeds allowed size" }
    out.write(buffer, 0, read)
  }
  return out.toByteArray()
}

/** Uses F-Droid's existing verifier; an unsigned or differently signed entry is never accepted. */
fun decodeCatalog(files: CatalogBytes, work: File, ownPackage: String): Catalog {
  require(files.entry.size <= 1024 * 1024 && files.index.size <= MAX_INDEX_BYTES)
  work.parentFile?.mkdirs()
  work.writeBytes(files.entry)
  val entryText = try {
    EntryVerifier(work, null, REPO_PIN).getStreamAndVerify {
      it.readBounded(1024 * 1024).toString(Charsets.UTF_8)
    }.second
  } finally { work.delete() }
  val entry = IndexParser.parseEntry(entryText)
  require(entry.index.size == files.index.size.toLong()) { "Catalog size mismatch" }
  require(entry.index.sha256.equals(sha256(files.index), true)) { "Catalog checksum mismatch" }
  require(repositoryUrl(entry.index.name) == "$REPO_URL/index-v2.json")
  val index = IndexParser.parseV2(files.index.toString(Charsets.UTF_8))
  require(index.repo.address.trimEnd('/') == REPO_URL) { "Unexpected repository" }
  require(entry.timestamp == index.repo.timestamp && entry.timestamp > 0) { "Invalid catalog timestamp" }
  fun text(values: Map<String, String>?, fallback: String = "") =
    values?.get("en-US") ?: values?.get("en") ?: values?.values?.firstOrNull() ?: fallback
  val apps = index.packages.mapNotNull { (pkg, item) ->
    val version = newestWatchVersion(item.versions.values) ?: return@mapNotNull null
    require(pkg.matches(Regex("[A-Za-z][A-Za-z0-9_]*(\\.[A-Za-z0-9_]+)+")))
    val size = version.file.size ?: error("Missing APK size")
    require(size in 1..MAX_APK_BYTES && version.versionCode > 0)
    require(version.file.sha256.matches(Regex("[a-fA-F0-9]{64}")))
    val signers = version.signer?.sha256.orEmpty()
    require(signers.isNotEmpty() && signers.all { it.matches(Regex("[a-fA-F0-9]{64}")) })
    repositoryUrl(version.file.name)
    val self = pkg == ownPackage
    val iconFiles = item.metadata.icon
    val iconFile = iconFiles?.get("en-US") ?: iconFiles?.get("en") ?: iconFiles?.values?.firstOrNull()
    val icon = iconFile?.let { file -> runCatching {
      CatalogIcon(file.name, file.sha256?.lowercase() ?: error("Missing icon hash"), file.size ?: error("Missing icon size"))
    }.getOrNull() }
    WatchApp(pkg, if (self) "EZ Wear Store" else text(item.metadata.name, pkg),
      if (self) "Browse, install and update apps on this watch." else text(item.metadata.summary),
      if (self) "The watch edition of EZ Apps Store. Updates preserve settings. Android may ask for confirmation. The store may close while it updates; reopen it afterward."
      else text(item.metadata.description), version.versionName, version.versionCode,
      version.manifest.minSdkVersion ?: 30, version.manifest.maxSdkVersion,
      version.manifest.nativecode, version.file.name, version.file.sha256.lowercase(), size,
      signers.map { it.lowercase() }, icon)
  }.sortedWith(compareBy<WatchApp> { it.name.lowercase(java.util.Locale.ROOT) }.thenBy { it.packageName })
  return Catalog(entry.timestamp, apps)
}

/** A single atomic cache contains both signed entry and matching index. */
fun packCatalog(files: CatalogBytes): ByteArray = ByteArrayOutputStream().use { bytes ->
  ZipOutputStream(bytes).use { zip ->
    for ((name, data) in listOf("entry.jar" to files.entry, "index-v2.json" to files.index)) {
      zip.putNextEntry(ZipEntry(name)); zip.write(data); zip.closeEntry()
    }
  }
  bytes.toByteArray()
}

fun unpackCatalog(bytes: ByteArray): CatalogBytes {
  val files = mutableMapOf<String, ByteArray>()
  ZipInputStream(ByteArrayInputStream(bytes)).use { zip ->
    while (true) {
      val entry = zip.nextEntry ?: break
      require(entry.name in setOf("entry.jar", "index-v2.json") && entry.name !in files)
      files[entry.name] = zip.readBounded(if (entry.name == "entry.jar") 1024 * 1024 else MAX_INDEX_BYTES)
    }
  }
  return CatalogBytes(files.getValue("entry.jar"), files.getValue("index-v2.json"))
}
