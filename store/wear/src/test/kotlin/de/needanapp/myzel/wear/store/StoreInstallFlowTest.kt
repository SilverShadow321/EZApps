package de.needanapp.myzel.wear.store

import org.junit.Assert.*
import org.junit.Test

class StoreInstallFlowTest {
  @Test fun onlyExplicitUpgradesOnSupportedAndroidRequestNoExtraDialog() {
    assertTrue(requestUnattendedUpdate(31, 1, 2))
    assertTrue(requestUnattendedUpdate(36, 54, 55))
    assertFalse(requestUnattendedUpdate(30, 1, 2))
    assertFalse(requestUnattendedUpdate(36, null, 2))
    assertFalse(requestUnattendedUpdate(36, 0, 2))
    assertFalse(requestUnattendedUpdate(36, 2, 2))
    assertFalse(requestUnattendedUpdate(36, 3, 2))
  }

  @Test fun restartDuringUnattendedInstallationDoesNotInventConfirmation() {
    assertEquals(StorePhase.INSTALLING, restoredInstallPhase("INSTALLING", false))
    assertEquals(StorePhase.PREPARING_INSTALL, restoredInstallPhase("PREPARING_INSTALL", false))
    assertEquals(StorePhase.PREPARING_INSTALL, restoredInstallPhase(null, false))
    assertEquals(StorePhase.PREPARING_INSTALL, restoredInstallPhase("DOWNLOADING", false))
  }

  @Test fun recoveryActionExistsOnlyWhenAndroidHasSuppliedAnInstallerIntent() {
    for (phase in listOf(null, "OPENING_INSTALLER", "INSTALLING", "NEEDS_CONFIRMATION")) {
      assertEquals(StorePhase.NEEDS_CONFIRMATION, restoredInstallPhase(phase, true))
    }
    assertEquals(StorePhase.INSTALLING, restoredInstallPhase("OPENING_INSTALLER", false))
    assertEquals(StorePhase.INSTALLING, restoredInstallPhase("NEEDS_CONFIRMATION", false))
  }
}
