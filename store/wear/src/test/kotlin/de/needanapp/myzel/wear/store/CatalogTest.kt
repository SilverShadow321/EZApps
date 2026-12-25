package de.needanapp.myzel.wear.store

import java.io.ByteArrayInputStream
import java.io.File
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class CatalogTest {
  @get:Rule val temporary = TemporaryFolder()
  private fun fixture(name: String) = javaClass.getResourceAsStream("/catalog/$name")!!.use { it.readBytes() }
  private fun files() = CatalogBytes(fixture("entry.jar"), fixture("index-v2.json"))
  private fun decode(files: CatalogBytes = files()) = decodeCatalog(files, File(temporary.root, "entry.jar"), "com.silvershadow.ezappsstore")

  private fun expectedPackages() = fixture("expected-watch-packages.txt").toString(Charsets.UTF_8).trim().lines().sorted()

  @Test fun signedCatalogContainsExactlyThePublishedWatchApps() {
    val apps = decode().apps
    assertEquals(expectedPackages(), apps.map { it.packageName }.sorted())
    assertTrue(apps.all { it.bytes > 0 && it.signers.isNotEmpty() })
  }
  @Test fun checksumMismatchIsRejected() {
    val original = files()
    assertThrows(Exception::class.java) { decode(CatalogBytes(original.entry, original.index + 0)) }
  }
  @Test fun signedCatalogCarriesIconsForNewWatchFaces() {
    val face = decode().apps.first { it.packageName == "com.silvershadow.ezwatchface3" }
    assertNotNull(face.icon)
    assertTrue(face.icon!!.path.contains(face.packageName))
    assertEquals(64, face.icon!!.sha256.length)
  }
  @Test fun selfUpdateSelectsWatchVariantNotHigherPhoneVersion() {
    val version = org.fdroid.index.IndexParser.parseV2(fixture("index-v2.json").toString(Charsets.UTF_8))
      .packages.getValue("com.silvershadow.ezappsstore").versions.values.first()
    val phone = version.copy(manifest = version.manifest.copy(versionCode = 1051, features = emptyList()))
    val watch = version.copy(manifest = version.manifest.copy(versionCode = 50,
      features = listOf(org.fdroid.index.v2.FeatureV2("android.hardware.type.watch"))))
    assertEquals(50L, newestWatchVersion(listOf(phone, watch))!!.versionCode)
    assertNull(newestWatchVersion(listOf(phone)))
  }
  @Test fun missingRepositorySignatureIsRejected() {
    assertThrows(Exception::class.java) { decode(CatalogBytes(byteArrayOf(1, 2, 3), fixture("index-v2.json"))) }
  }
  @Test fun atomicCacheRoundTripPreservesVerification() {
    val original = files()
    val result = unpackCatalog(packCatalog(original))
    assertArrayEquals(original.entry, result.entry)
    assertArrayEquals(original.index, result.index)
    assertEquals(expectedPackages(), decode(result).apps.map { it.packageName }.sorted())
  }
  @Test fun malformedCacheIsRejected() { assertThrows(Exception::class.java) { unpackCatalog(byteArrayOf(0)) } }
  @Test fun pathStaysInsidePinnedRepository() {
    assertEquals("$REPO_URL/EZWatchMonitor-0.5.5.apk", repositoryUrl("/EZWatchMonitor-0.5.5.apk"))
  }
  @Test fun traversalAndRemotePathsAreRejected() {
    for (path in listOf("../x.apk", "a/../../x.apk", "//other.test/x.apk", "https://other.test/x.apk", "%2e%2e/x", "x?token=y", "x#y", "", "/")) {
      assertThrows("Accepted unsafe path: $path", Exception::class.java) { repositoryUrl(path) }
    }
  }
  @Test fun boundedReadRejectsOversizedResponse() {
    assertThrows(Exception::class.java) { ByteArrayInputStream(ByteArray(11)).readBounded(10) }
    assertEquals(10, ByteArrayInputStream(ByteArray(10)).readBounded(10).size)
  }
  @Test fun facesRemainVisibleButAreIncompatibleOnOlderWatches() {
    val face = decode().apps.first { it.isFace }
    assertTrue(face.isFace)
    assertNotNull(face.incompatibility(30, listOf("arm64-v8a")))
    assertNull(face.incompatibility(36, listOf("arm64-v8a")))
  }
  @Test fun appListIsAlphabeticalWithoutFacePriority() {
    val names = decode().apps.map { it.name.lowercase(java.util.Locale.ROOT) }
    assertEquals(names.sorted(), names)
    assertEquals("DevSwitch Wear", decode().apps.first().name)
  }
  @Test fun nativeArchitectureIsChecked() {
    val app = decode().apps.last().copy(abis = listOf("arm64-v8a"))
    assertNotNull(app.incompatibility(36, listOf("x86_64")))
    assertNull(app.incompatibility(36, listOf("arm64-v8a")))
  }
  @Test fun maximumSdkIsChecked() {
    assertNotNull(decode().apps.first().copy(maxSdk = 34).incompatibility(36, listOf("arm64-v8a")))
  }
  @Test fun hashIsStableAcrossFileAndMemory() {
    val bytes = fixture("entry.jar")
    val path = File(temporary.root, "hash.jar").apply { writeBytes(bytes) }
    assertEquals(sha256(bytes), sha256(path))
  }
  @Test fun smallApksNeverDisplayAsZeroMegabytes() {
    assertEquals("999 B", formatApkSize(999))
    assertEquals("1 KB", formatApkSize(1024))
    assertEquals("24 KB", formatApkSize(24_000))
    assertTrue(formatApkSize(2 * 1048576).endsWith(" MB"))
  }
}
