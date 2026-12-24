/* EZ Wear Store additions. Copyright 2026 Silver Shadow. GPL-3.0-or-later. */
package de.needanapp.myzel.wear.store

data class InstalledAppVersion(val code: Long, val name: String?) {
  val label: String get() = name?.trim()?.takeIf { it.isNotEmpty() }?.let { "v$it" } ?: "code $code"
}

enum class VersionRelation { NOT_INSTALLED, UPDATE, CURRENT, NEWER }

data class AppVersions(val installed: InstalledAppVersion?, val availableName: String, val availableCode: Long) {
  val relation: VersionRelation get() = when {
    installed == null -> VersionRelation.NOT_INSTALLED
    installed.code < availableCode -> VersionRelation.UPDATE
    installed.code == availableCode -> VersionRelation.CURRENT
    else -> VersionRelation.NEWER
  }
  val installedLine: String? get() = installed?.let { "Installed ${it.label}" }
  val availableLine: String get() = when (relation) {
    VersionRelation.UPDATE -> "Update v$availableName"
    VersionRelation.NEWER -> "Catalog v$availableName"
    else -> "v$availableName"
  }
  val statusLine: String get() = when (relation) {
    VersionRelation.NOT_INSTALLED -> "Not installed"
    VersionRelation.UPDATE -> "Update available"
    VersionRelation.CURRENT -> "Up to date"
    VersionRelation.NEWER -> "Newer version installed"
  }
}
