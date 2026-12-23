# Website domain and catalog publishing

The short website address is `https://ezapp.store/`. The domain is registered at
IONOS; GitHub Pages serves the generated website without a PC server or paid
website-hosting plan. Domain renewal remains with IONOS.

## One source, two deployments

`SilverShadow321/EZApps` remains the maintainer repository. Its reviewed `public/`
directory contains the website, APKs, corresponding sources and signed catalog.
`SilverShadow321/EZAppsSite` deploys that same directory from an exact published
EZApps commit. It does not maintain another editable catalog or rebuild APKs.

Keep the original Pages site and its canonical update endpoint working:

`https://silvershadow321.github.io/EZApps/repo`

Do not attach the custom domain to the original repository or redirect that feed.
Existing clients depend on its address and may reject redirects. Both deployments
retain the same repository certificate, APK bytes and package/signing identities.

After any reviewed manual store/site/catalog push, run:

```powershell
./scripts/Sync-CustomSite.ps1 -Wait
```

`Publish-App.ps1` queues the second deployment automatically after its normal
catalog push. Check both repositories' Pages runs and live download hashes before
declaring publication complete. A queued deployment is not verified live delivery.
No IONOS login or DNS change is needed for ordinary future app updates.

## DNS and ownership

The custom domain is configured only on `SilverShadow321/EZAppsSite`. GitHub
account-level domain verification is enabled; retain its DNS TXT challenge.

IONOS apex (`@`) records:

| Type | Values |
| --- | --- |
| A | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| AAAA | 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153 |

`www` is a CNAME to `silvershadow321.github.io` (without a project path).
Only IONOS's unused Default Site parking records were replaced. Mail MX, SPF,
DKIM, DMARC, autodiscover and Domain Connect records were preserved. Do not add
wildcards or buy an IONOS SSL product for this GitHub Pages deployment.

GitHub provisions the TLS certificate after DNS validation. Enable Enforce HTTPS
once its certificate is available, then verify the real certificate and both
addresses without ignoring certificate errors. Cached DNS can temporarily retain
the old parking-page address. Consult GitHub's official [custom-domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
and [HTTPS troubleshooting](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
before changing a previously working setup.
