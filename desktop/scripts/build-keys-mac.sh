#!/bin/sh
# Builds keys-mac, the macOS key helper, as one universal (Apple silicon + Intel) binary. Runs on macOS.
set -e
cd "$(dirname "$0")/.."
for arch in arm64 x86_64; do swiftc -O -target "$arch-apple-macos11" keys-mac.swift -o "keys-mac-$arch"; done
lipo -create keys-mac-arm64 keys-mac-x86_64 -output keys-mac
rm keys-mac-arm64 keys-mac-x86_64
codesign --force --sign - keys-mac
lipo -info keys-mac
