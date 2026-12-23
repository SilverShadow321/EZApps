package de.needanapp.myzel.watch

import android.content.ContextWrapper
import java.io.File
import kotlin.test.assertTrue
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment

@RunWith(RobolectricTestRunner::class)
class WatchStoreAtomicTest {
  @get:Rule val folder = TemporaryFolder()

  @Test fun failedPersistenceDoesNotPublishUnsavedHiddenDevices() {
    val blocker = folder.newFile("not-a-directory")
    val context = object : ContextWrapper(RuntimeEnvironment.getApplication()) {
      override fun getNoBackupFilesDir(): File = blocker
    }
    val store = WatchStore(context)
    store.hideDevice(HiddenDevice("synthetic-device", "Test"))
    assertTrue(store.hiddenDevices.value.isEmpty())
  }

  @Test fun delayedMetadataUpdateDoesNotRestoreAReplacedWatchProfile() {
    val directory = folder.newFolder("profile-race")
    val context = object : ContextWrapper(RuntimeEnvironment.getApplication()) {
      override fun getNoBackupFilesDir(): File = directory
    }
    val store = WatchStore(context)
    val first = PairedWatch("First", "first", "synthetic-first", "synthetic-key", "test.wear", 34, 1)
    val second = first.copy(name = "Second", serial = "second", bluetoothAddress = "synthetic-second")
    assertTrue(store.save(first))
    val lock = WatchStore::class.java.getDeclaredField("writeLock").apply { isAccessible = true }.get(store)
    val updater = Thread { store.updateWatch(35, 2) }
    synchronized(lock) {
      updater.start()
      val deadline = System.nanoTime() + 5_000_000_000L
      while (updater.state != Thread.State.BLOCKED && System.nanoTime() < deadline) Thread.sleep(5)
      assertEquals(Thread.State.BLOCKED, updater.state)
      assertTrue(store.save(second))
    }
    updater.join(10_000)
    assertFalse(updater.isAlive)
    assertEquals("second", store.watch.value?.serial)
    assertEquals(35, store.watch.value?.sdk)
    assertEquals("second", WatchStore(context).watch.value?.serial)
  }
}
