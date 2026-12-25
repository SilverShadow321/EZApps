/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

import android.content.Context
import android.util.AtomicFile
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive

class StoreRepository(private val context: Context) {
  private val cache = AtomicFile(File(context.filesDir, "wear-catalog.zip"))
  private val prefs = context.getSharedPreferences("wear-store", Context.MODE_PRIVATE)
  private val scratch get() = File(context.cacheDir, "verify-catalog.jar")
  private var bundled = false

  fun loadSaved(): Catalog {
    bundled = false
    val bytes = runCatching { unpackCatalog(cache.openRead().use { it.readBounded(MAX_INDEX_BYTES + 2 * 1024 * 1024) }) }
      .getOrNull()
    if (bytes != null) {
      runCatching { decodeCatalog(bytes, scratch, context.packageName) }.getOrNull()?.let { return it }
    }
    bundled = true
    val fallback = CatalogBytes(context.assets.open("catalog/entry.jar").use { it.readBounded(1024 * 1024) },
      context.assets.open("catalog/index-v2.json").use { it.readBounded(MAX_INDEX_BYTES) })
    return decodeCatalog(fallback, scratch, context.packageName)
  }

  suspend fun refresh(minimumTimestamp: Long): Catalog {
    val entry = fetch(repositoryUrl("entry.jar"), 1024 * 1024)
    val index = fetch(repositoryUrl("index-v2.json"), MAX_INDEX_BYTES)
    val files = CatalogBytes(entry, index)
    val parsed = decodeCatalog(files, scratch, context.packageName)
    require(parsed.timestamp >= maxOf(minimumTimestamp, prefs.getLong("catalogTimestamp", 0))) {
      "The server returned an older catalog. Try again later."
    }
    var stream: java.io.FileOutputStream? = null
    try {
      stream = cache.startWrite()
      stream.write(packCatalog(files))
      cache.finishWrite(stream)
    } catch (e: Exception) { stream?.let { cache.failWrite(it) }; throw e }
    prefs.edit().putLong("catalogTimestamp", parsed.timestamp).putLong("checkedAt", System.currentTimeMillis()).apply()
    bundled = false
    return parsed
  }

  fun checkedAt(): Long = if (bundled) 0 else prefs.getLong("checkedAt", 0)

  suspend fun iconBytes(icon: CatalogIcon): ByteArray =
    loadCatalogIcon(icon, File(context.cacheDir, "catalog-icons")) { url, limit -> fetch(url, limit) }

  private suspend fun fetch(url: String, limit: Int): ByteArray {
    currentCoroutineContext().ensureActive()
    val connection = openRepositoryConnection(url)
    try {
      require(connection.responseCode == 200) { "Server returned HTTP ${connection.responseCode}" }
      require(connection.contentLengthLong <= limit) { "Catalog is too large" }
      return connection.inputStream.use { it.readBounded(limit) }
    } finally { connection.disconnect() }
  }
}

fun openRepositoryConnection(url: String): HttpURLConnection {
  require(url.startsWith("$REPO_URL/"))
  return (URL(url).openConnection() as HttpURLConnection).apply {
    connectTimeout = 15_000
    readTimeout = 20_000
    instanceFollowRedirects = false
    useCaches = false
    setRequestProperty("Accept-Encoding", "identity")
    setRequestProperty("Cache-Control", "no-cache")
    setRequestProperty("User-Agent", "EZ-Wear-Store/0.1.0")
  }
}
