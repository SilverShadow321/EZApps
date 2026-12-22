"""Reject a personal identity in the commit being deployed."""
import subprocess
from public_privacy import PUBLIC_NAME, PUBLIC_EMAIL

identity = subprocess.check_output(["git", "show", "-s", "--format=%an%n%ae%n%cn%n%ce", "HEAD"], text=True).splitlines()
if identity != [PUBLIC_NAME, PUBLIC_EMAIL, PUBLIC_NAME, PUBLIC_EMAIL]:
    raise SystemExit("Public Git identity check failed. Use the documented alias/no-reply identity; do not publish personal author details.")
print("PASS: public alias and no-reply commit identity")
