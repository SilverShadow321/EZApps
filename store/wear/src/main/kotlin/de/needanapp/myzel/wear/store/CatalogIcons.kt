/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

import java.io.File
import java.nio.ByteBuffer
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import kotlinx.coroutines.CancellationException

const val MAX_ICON_BYTES = 512 * 1024
const val MAX_ICON_DIMENSION = 1024

/** Icon identity is taken only from the already verified signed index. */
data class CatalogIcon(val path: String, val sha256: String, val bytes: Long) {
  init {
    repositoryUrl(path)
    require(path.endsWith(".png") && sha256.matches(Regex("[a-f0-9]{64}")))
    require(bytes in 1..MAX_ICON_BYTES.toLong())
  }
}

fun verifyCatalogIcon(icon: CatalogIcon, bytes: ByteArray): ByteArray {
  require(bytes.size.toLong() == icon.bytes && sha256(bytes) == icon.sha256) { "Icon checksum/size mismatch" }
  val signature = byteArrayOf(-119, 80, 78, 71, 13, 10, 26, 10)
  require(bytes.size >= 33 && bytes.copyOfRange(0, 8).contentEquals(signature)) { "Expected PNG icon" }
  val header = ByteBuffer.wrap(bytes)
  require(header.getInt(8) == 13 && header.getInt(12) == 0x49484452) { "Invalid PNG header" }
  require(header.getInt(16) in 1..MAX_ICON_DIMENSION && header.getInt(20) in 1..MAX_ICON_DIMENSION) {
    "Icon dimensions exceed allowed size"
  }
  return bytes
}

/** Content-addressed cache: refreshed catalog hashes invalidate stale icons automatically. */
suspend fun loadCatalogIcon(icon: CatalogIcon, directory: File,
  fetch: suspend (String, Int) -> ByteArray): ByteArray {
  val target = File(directory, "${icon.sha256}.png")
  val cached = runCatching {
    target.inputStream().use { verifyCatalogIcon(icon, it.readBounded(MAX_ICON_BYTES)) }
  }.getOrNull()
  if (cached != null) return cached
  val bytes = verifyCatalogIcon(icon, fetch(repositoryUrl(icon.path), MAX_ICON_BYTES))
  // A cache failure must not hide an otherwise verified downloaded icon.
  runCatching {
    directory.mkdirs()
    val temporary = File.createTempFile("icon-", ".tmp", directory)
    try {
      temporary.writeBytes(bytes)
      Files.move(temporary.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING)
      // This directory contains only disposable, verified public icon cache files.
      val files = directory.listFiles { file -> file.extension == "png" }.orEmpty()
      files.sortedByDescending { it.lastModified() }.drop(48).forEach { it.delete() }
    } finally { temporary.delete() }
  }.onFailure { if (it is CancellationException) throw it }
  return bytes
}
