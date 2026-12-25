/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

/** Android, not the store, makes the final ownership/target-SDK eligibility decision. */
internal fun requestUnattendedUpdate(sdk: Int, installed: Long?, available: Long): Boolean =
  sdk >= 31 && installed != null && installed > 0 && available > installed

/** A restarted process may need to reopen a system dialog; normal resumes never do. */
internal fun restoredInstallPhase(saved: String?, canOpenInstaller: Boolean): StorePhase {
  val phase = StorePhase.entries.firstOrNull { it.name == saved && it.installerStage }
    ?: StorePhase.PREPARING_INSTALL
  return if (canOpenInstaller) StorePhase.NEEDS_CONFIRMATION else when (phase) {
    StorePhase.OPENING_INSTALLER, StorePhase.NEEDS_CONFIRMATION -> StorePhase.INSTALLING
    else -> phase
  }
}
