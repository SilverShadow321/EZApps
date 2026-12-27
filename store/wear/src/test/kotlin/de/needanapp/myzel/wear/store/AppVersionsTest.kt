package de.needanapp.myzel.wear.store

import org.junit.Assert.*
import org.junit.Test

class AppVersionsTest {
  @Test fun notInstalledShowsAvailableVersion() {
    val versions = AppVersions(null, "2.0", 20)
    assertEquals(VersionRelation.NOT_INSTALLED, versions.relation)
    assertNull(versions.installedLine)
    assertEquals("v2.0", versions.availableLine)
    assertEquals("Not installed", versions.statusLine)
  }
  @Test fun updateShowsActualInstalledAndTargetVersions() {
    val versions = AppVersions(InstalledAppVersion(10, "1.0"), "2.0", 20)
    assertEquals(VersionRelation.UPDATE, versions.relation)
    assertEquals("Installed v1.0", versions.installedLine)
    assertEquals("Update v2.0", versions.availableLine)
    assertEquals("Update available", versions.statusLine)
  }
  @Test fun matchingCodeIsCurrentEvenWhenDisplayNamesDiffer() {
    val versions = AppVersions(InstalledAppVersion(20, "2.0-local"), "2.0", 20)
    assertEquals(VersionRelation.CURRENT, versions.relation)
    assertEquals("Installed v2.0-local", versions.installedLine)
    assertNull(versions.availableLine)
    assertEquals("Up to date", versions.statusLine)
  }
  @Test fun sameDisplayNameDoesNotHideAnUpdate() {
    assertEquals(VersionRelation.UPDATE,
      AppVersions(InstalledAppVersion(19, "2.0"), "2.0", 20).relation)
  }
  @Test fun newerInstalledIsNotOfferedADowngrade() {
    val versions = AppVersions(InstalledAppVersion(21, "2.1"), "2.0", 20)
    assertEquals(VersionRelation.NEWER, versions.relation)
    assertEquals("Installed v2.1", versions.installedLine)
    assertNull(versions.availableLine)
    assertEquals("Newer version installed", versions.statusLine)
  }
  @Test fun absentVersionNameUsesRealCodeNotCatalogName() {
    for (name in listOf(null, "", "  ")) {
      assertEquals("Installed code 10", AppVersions(InstalledAppVersion(10, name), "2.0", 20).installedLine)
    }
  }
}
