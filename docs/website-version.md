# Website releases

After editing the header, layout, page copy, translations, scripts, styles or website artwork, run
`python scripts/site_version.py`. Commit `store/website.json` and the updated HTML with the site edit.
Repeat runs on identical content keep the same version. The publishing workflow rejects stale labels.

The signed catalog builder runs this automatically. Changes to app versions, catalog listings, screenshots,
app icons, APKs, source archives, repository data and generated installer links do not bump the website.
The web version is independent of the phone and watch store version numbers.
