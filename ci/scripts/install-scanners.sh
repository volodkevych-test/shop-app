#!/usr/bin/env bash
# Installs pinned security scanners into /usr/local/bin (CodeBuild, Linux x86_64).
export SCRIPT_NAME="install-scanners"; source "$(dirname "$0")/lib.sh"
require_env GITLEAKS_VERSION OSV_SCANNER_VERSION TRIVY_VERSION SEMGREP_VERSION
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

fetch_verified() { # <url> <checksums_url> <file>
  curl -fsSL -o "$tmp/$3" "$1"
  curl -fsSL -o "$tmp/checksums.txt" "$2"
  (cd "$tmp" && grep " $3\$" checksums.txt | sha256sum -c -) || die "checksum mismatch for $3"
}

gl="gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz"
fetch_verified "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/$gl" \
  "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_checksums.txt" "$gl"
tar -xzf "$tmp/$gl" -C /usr/local/bin gitleaks

osv="osv-scanner_linux_amd64"
fetch_verified "https://github.com/google/osv-scanner/releases/download/v${OSV_SCANNER_VERSION}/$osv" \
  "https://github.com/google/osv-scanner/releases/download/v${OSV_SCANNER_VERSION}/osv-scanner_SHA256SUMS" "$osv"
install -m 0755 "$tmp/$osv" /usr/local/bin/osv-scanner

tv="trivy_${TRIVY_VERSION}_Linux-64bit.tar.gz"
fetch_verified "https://github.com/aquasecurity/trivy/releases/download/v${TRIVY_VERSION}/$tv" \
  "https://github.com/aquasecurity/trivy/releases/download/v${TRIVY_VERSION}/trivy_${TRIVY_VERSION}_checksums.txt" "$tv"
tar -xzf "$tmp/$tv" -C /usr/local/bin trivy

pip3 install --quiet --disable-pip-version-check "semgrep==${SEMGREP_VERSION}"
log "installed: $(gitleaks version) | $(osv-scanner --version | head -1) | $(trivy --version | head -1) | semgrep $(semgrep --version)"
