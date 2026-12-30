"""Regression checks for phone and watch store branding (prepared source)."""
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / ".private/myzel-upstream"
ANDROID = "{http://schemas.android.com/apk/res/android}"


class BrandingTests(unittest.TestCase):
    def test_phone_edition_defaults_and_controls(self):
        ui = WORK / "app/src/main/kotlin/de/needanapp/myzel/ui"
        theme = (ui / "MyzelTheme.kt").read_text(encoding="utf-8")
        self.assertIn("val MyzelAccent = AccentPreset.SAPPHIRE.color", theme)
        self.assertIn("preset = AccentPreset.SAPPHIRE,", theme)
        self.assertIn("watchCatalog.withoutWatchOnly(db.getAppDao().getNewAppsFlow())",
                      (ui / "apps/AppBadges.kt").read_text(encoding="utf-8"))
        for path in ui.rglob("*.kt"):
            if "categories" in path.parts:
                continue
            source = path.read_text(encoding="utf-8")
            for control in ("WatchPage", "WatchGroup(", "Icons.Rounded.Watch,",
                            "Icons.Outlined.Watch,", "OnWatchAction(", "WatchCard(",
                            "CategoryList(", "R.string.main_menu__categories"):
                self.assertNotIn(control, source, str(path.relative_to(ui)))


    def test_watch_launcher_and_own_listing_use_watch_artwork(self):
        wear = WORK / "myzel/wear/src/main"
        app = ET.parse(wear / "AndroidManifest.xml").find("application")
        self.assertEqual(app.get(ANDROID + "icon"), "@drawable/ic_ez_wear")
        icon = ET.parse(wear / "res/drawable/ic_ez_wear.xml").getroot()
        paths = list(icon.iter("path"))
        self.assertEqual([node.get(ANDROID + "fillColor") for node in paths],
                         ["#FFFFFF", "#000000", "#4779AD", "#4779AD", "#FFFFFF", "@android:color/transparent"])
        self.assertEqual(paths[-1].get(ANDROID + "strokeColor"), "#4779AD")
        self.assertEqual(icon.find("group/clip-path").get(ANDROID + "pathData"), paths[-1].get(ANDROID + "pathData"))
        screen = (wear / "kotlin/de/needanapp/myzel/wear/store/StoreScreen.kt").read_text(encoding="utf-8")
        self.assertIn("R.drawable.ic_ez_wear", screen)

    def test_all_user_facing_product_strings(self):
        for folder in ["values", "values-de"]:
            for base, name in [("app/src/main/res", "myzel_strings.xml"),
                               ("app/src/myzel/res", "strings.xml")]:
                tree = ET.parse(WORK / base / folder / name)
                for node in tree.getroot().findall("string"):
                    if node.get("name") in {"about_text", "myzel_by"}:
                        continue  # Keep explicit upstream attribution.
                    self.assertNotIn("Myzel", node.text or "", node.get("name"))
                    self.assertNotEqual("myzel", node.text, node.get("name"))
        text = (WORK / "app/src/main/res/values/myzel_strings.xml").read_text(encoding="utf-8")
        self.assertIn('name="myzel_wordmark" translatable="false">App Store<', text)

    def test_internal_logo_renderers_use_ez(self):
        logo = ET.parse(WORK / "app/src/main/res/drawable/myzel_logo.xml").getroot()
        self.assertIn("M83,84H207", "".join(n.get(ANDROID + "pathData", "") for n in logo.iter("path")))
        kotlin = (WORK / "app/src/main/kotlin/de/needanapp/myzel/ui/MyzelLogo.kt").read_text(encoding="utf-8")
        self.assertIn("R.drawable.myzel_logo", kotlin)
        symbol = ET.parse(WORK / "app/src/ez/res/drawable/ez_symbol.xml").getroot()
        self.assertEqual(1, len(symbol.findall("group/path")), "Tinted symbol must have letters only")
        for relative in ["ui/nav/BottomBar.kt", "favorites/FavoritesScreen.kt"]:
            caller = (WORK / "app/src/main/kotlin/de/needanapp/myzel" / relative).read_text(encoding="utf-8")
            self.assertIn("R.drawable.ez_symbol", caller)
            self.assertNotIn("R.drawable.myzel_logo", caller, "Tinted badge would hide letters")
        self.assertNotIn("MyzelGeometry", kotlin)
        about = (WORK / "app/src/main/kotlin/de/needanapp/myzel/ui/About.kt").read_text(encoding="utf-8")
        self.assertIn("painterResource(R.drawable.myzel_logo)", about)

    def test_normal_round_adaptive_themed_and_fallback_icons(self):
        manifest = ET.parse(WORK / "app/src/myzel/AndroidManifest.xml").getroot().find("application")
        for key in ["icon", "roundIcon"]:
            self.assertEqual("@mipmap/ic_ez_apps", manifest.get(ANDROID + key))
        adaptive = ET.parse(WORK / "app/src/ez/res/mipmap-anydpi-v26/ic_ez_apps.xml").getroot()
        self.assertEqual("@drawable/ic_launcher_monochrome", adaptive.find("monochrome").get(ANDROID + "drawable"))
        for name in ["ic_launcher_foreground", "ic_launcher_monochrome", "ic_notification"]:
            icon = ET.parse(WORK / ("app/src/myzel/res/drawable/" + name + ".xml")).getroot()
            path = icon.find(".//path")
            self.assertIn("M83,84H207", path.get(ANDROID + "pathData"))
        fallback = ET.parse(WORK / "app/src/ez/res/mipmap-anydpi/ic_ez_apps.xml").getroot()
        self.assertEqual("vector", fallback.tag)
        for artwork in [fallback, ET.parse(WORK / "app/src/myzel/res/drawable/ic_launcher_foreground.xml").getroot()]:
            row = 262
            tiles = next(node for node in artwork.iter('path') if f'M151,{row}' in node.get(ANDROID + 'pathData', ''))
            if artwork is fallback:
                self.assertIn("A63,63", artwork.find("group/clip-path").get(ANDROID + "pathData"))
            else:
                group = next(g for g in artwork.iter('group') if tiles in g)
                center = float(group.get(ANDROID + 'translateY')) + 303 * float(group.get(ANDROID + 'scaleY'))
                self.assertAlmostEqual(center, (220 + 308) / 2)
            self.assertEqual("#FFFFFF", tiles.get(ANDROID + "fillColor"))
            self.assertEqual(4, tiles.get(ANDROID + "pathData").count("M"))
        self.assertFalse(any(ANDROID + "strokeColor" in path.attrib for path in artwork.iter("path")), "Let Android mask the adaptive icon")
        for folder in ["values", "values-night"]:
            color = ET.parse(WORK / ("app/src/myzel/res/" + folder + "/ic_launcher_background.xml")).getroot()
            self.assertEqual("#FFFFFF", color.find("color").text)

    def test_upstream_credits_remain(self):
        about = (WORK / "app/src/myzel/res/values/strings.xml").read_text(encoding="utf-8")
        self.assertIn("Myzel is made by needanapp.de", about)
        self.assertTrue((WORK / "LICENSE").is_file())

    def test_alphabetical_defaults_and_upgrade_are_scoped(self):
        constants = (WORK / "app/src/main/kotlin/org/fdroid/settings/SettingsConstants.kt").read_text(encoding="utf-8")
        self.assertIn('PREF_DEFAULT_APP_LIST_SORT_ORDER = "name"', constants)
        app = (WORK / "app/src/main/kotlin/org/fdroid/App.kt").read_text(encoding="utf-8")
        self.assertIn('getBoolean("ezAlphabeticalListsV1", false)', app)
        self.assertIn('.putString("appListSortOrder", "name")', app)
        self.assertNotIn('.clear()', app)
        for relative in ["org/fdroid/ui/discover/DiscoverPresenter.kt",
                         "de/needanapp/myzel/ui/discover/DiscoverSnapshot.kt"]:
            source = (WORK / "app/src/main/kotlin" / relative).read_text(encoding="utf-8")
            self.assertIn("it.name.lowercase(java.util.Locale.ROOT)", source)

    def test_android10_compatibility_guards(self):
        self.assertIn("minSdk 29", (WORK / "app/myzel.gradle").read_text())
        for module in ["design", "link"]:
            self.assertIn("minSdk = 29", (WORK / f"myzel/{module}/build.gradle.kts").read_text())
        self.assertIn("minSdk = 30", (WORK / "myzel/wear/build.gradle.kts").read_text())
        theme = (WORK / "myzel/needanapp-design/design/src/main/kotlin/de/needanapp/design/theme/NeedanappTheme.kt").read_text()
        self.assertIn("AccentSource.DYNAMIC -> if (Build.VERSION.SDK_INT >= 31)", theme)
        self.assertIn("if (Build.VERSION.SDK_INT >= 31 && settings.accentSource", theme)
        badges = (WORK / "app/src/main/kotlin/de/needanapp/myzel/ui/apps/AppBadges.kt").read_text()
        self.assertIn("private val Grayscale = if (Build.VERSION.SDK_INT >= 31)", badges)
        installed = (WORK / "app/src/main/kotlin/de/needanapp/myzel/diagnose/InstalledAppInfo.kt").read_text()
        self.assertIn("if (Build.VERSION.SDK_INT >= 30) pm.getInstallSourceInfo", installed)
        self.assertIn("context.packageManager.getInstallerPackageName(packageName)", installed)
        dialogs = (WORK / "app/src/main/kotlin/de/needanapp/myzel/ui/details/AppDetailsDialogs.kt").read_text()
        self.assertIn("if (Build.VERSION.SDK_INT >= 30) it.attributes", dialogs)
        permissions = (WORK / "app/src/main/kotlin/de/needanapp/myzel/watch/ui/WatchScreen.kt").read_text()
        self.assertIn("else if (SDK_INT >= 31) arrayOf(BLUETOOTH_CONNECT)", permissions)
        self.assertIn("else emptyArray()", permissions)
        manifest = ET.parse(WORK / "app/src/myzel/AndroidManifest.xml").getroot()
        legacy = {p.get(ANDROID + "name"):p.get(ANDROID + "maxSdkVersion") for p in manifest.findall("uses-permission")}
        for permission in ["BLUETOOTH", "BLUETOOTH_ADMIN"]:
            self.assertEqual("30", legacy["android.permission." + permission])


if __name__ == "__main__":
    unittest.main()
