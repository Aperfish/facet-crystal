# SPDX-License-Identifier: GPL-3.0-only
# Modified 2026-12-05: prepare a separate personal build with the original pixels.
"""Prepare a new local Facet directory using art from an existing local build."""

import argparse
from pathlib import Path
from shutil import copy2, copytree, ignore_patterns


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="existing local Facet directory")
    parser.add_argument("destination", type=Path, help="new directory outside the checkout")
    args = parser.parse_args()
    checkout = Path(__file__).resolve().parents[1]
    source = args.source.resolve()
    destination = args.destination.resolve()
    if destination.exists() or destination.is_relative_to(checkout):
        parser.error("destination must be a new directory outside this checkout")

    pixels = source / "hooks" / "prism-pixels.js"
    if not pixels.is_file():
        parser.error(f"original Facet pixels not found at {pixels}")
    art = pixels.read_text(encoding="utf-8-sig")
    if "export const PIXEL_CLIPS" not in art or "export const PIXEL_PALETTE" not in art:
        parser.error("the original file must export PIXEL_CLIPS and PIXEL_PALETTE")

    mode_path = Path("hooks/pet-mode.js")
    mode = (checkout / mode_path).read_text(encoding="utf-8")
    marker = "export const LOCAL_PRISM_PETS = false"
    if mode.count(marker) != 1:
        parser.error("run this command from the shared Facet checkout")

    destination.mkdir(parents=True)
    for name in (".claude-plugin", "hooks", "tools", "types"):
        copytree(checkout / name, destination / name, ignore=ignore_patterns("__pycache__"))
    for name in ("LICENSE", "NOTICE", "README.md", "THIRD_PARTY_NOTICES.md", "tsconfig.json"):
        copy2(checkout / name, destination / name)

    (destination / "hooks/local-pet-pixels.js").write_text(art, encoding="utf-8")
    (destination / mode_path).write_text(
        mode.replace(marker, "export const LOCAL_PRISM_PETS = true"), encoding="utf-8"
    )
    print(destination)


if __name__ == "__main__":
    main()
