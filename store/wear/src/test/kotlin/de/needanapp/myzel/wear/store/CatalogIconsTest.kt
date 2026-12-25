package de.needanapp.myzel.wear.store

import java.io.File
import java.nio.ByteBuffer
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class CatalogIconsTest {
  @get:Rule val temporary = TemporaryFolder()
  private fun png(width: Int = 466, height: Int = 466): ByteArray = ByteArray(33).apply {
    byteArrayOf(-119,80,78,71,13,10,26,10).copyInto(this)
    ByteBuffer.wrap(this).apply { putInt(8,13); putInt(12,0x49484452); putInt(16,width); putInt(20,height) }
  }
  private fun icon(bytes: ByteArray) = CatalogIcon("/new-app/en-US/icon_new=.png", sha256(bytes), bytes.size.toLong())

  @Test fun iconsDoNotRequireABundledPackageAllowlist() = runBlocking {
    val bytes = png()
    var calls = 0
    val result = loadCatalogIcon(icon(bytes), temporary.root) { url, limit ->
      assertEquals("$REPO_URL/new-app/en-US/icon_new=.png", url)
      assertEquals(MAX_ICON_BYTES, limit); calls++; bytes
    }
    assertArrayEquals(bytes, result); assertEquals(1, calls)
  }
  @Test fun verifiedCacheWorksWithoutNetwork() = runBlocking {
    val bytes = png(); val icon = icon(bytes)
    loadCatalogIcon(icon, temporary.root) { _, _ -> bytes }
    assertArrayEquals(bytes, loadCatalogIcon(icon, temporary.root) { _, _ -> error("Offline") })
  }
  @Test fun changedSignedHashLoadsANewImage() = runBlocking {
    val before = png(); val after = png(256,256)
    loadCatalogIcon(icon(before), temporary.root) { _, _ -> before }
    assertArrayEquals(after, loadCatalogIcon(icon(after), temporary.root) { _, _ -> after })
  }
  @Test fun corruptedCacheIsNeverDisplayed() = runBlocking {
    val bytes = png(); val icon = icon(bytes)
    File(temporary.root, "${icon.sha256}.png").writeBytes(byteArrayOf(1,2,3))
    assertArrayEquals(bytes, loadCatalogIcon(icon, temporary.root) { _, _ -> bytes })
  }
  @Test fun wrongHashAndSizeAreRejected() {
    val bytes = png()
    assertThrows(Exception::class.java) { verifyCatalogIcon(icon(bytes), bytes + 0) }
    assertThrows(Exception::class.java) { verifyCatalogIcon(icon(bytes), bytes.copyOf().apply { this[32] = 1 }) }
  }
  @Test fun hugeDimensionsAndNonPngAreRejected() {
    for (bytes in listOf(png(100_000,100_000), ByteArray(33))) {
      assertThrows(Exception::class.java) { verifyCatalogIcon(icon(bytes), bytes) }
    }
  }
  @Test fun iconMetadataMustStayInsidePinnedRepositoryAndLimits() {
    val bytes = png()
    for (path in listOf("../icon.png", "https://other.test/icon.png", "icon.png?x=y")) {
      assertThrows(Exception::class.java) { CatalogIcon(path, sha256(bytes), 33) }
    }
    assertThrows(Exception::class.java) { CatalogIcon("icon.png", "bad", 33) }
    assertThrows(Exception::class.java) { CatalogIcon("icon.png", sha256(bytes), MAX_ICON_BYTES.toLong()+1) }
  }
}
