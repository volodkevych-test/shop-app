#!/usr/bin/env bash
# Prints the git tree hash of HEAD: the content-addressed artifact key.
# Identical content yields the same key however the commit on main was created.
set -euo pipefail
git rev-parse 'HEAD^{tree}'
