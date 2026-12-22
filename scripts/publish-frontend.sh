#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "Usage: $0 <dist-dir> <bucket> <distribution-id>" >&2
  exit 2
}

[[ $# -eq 3 ]] || usage
dist_dir=${1%/}
bucket=$2
distribution_id=$3
[[ -d "$dist_dir" && -f "$dist_dir/index.html" ]] || { echo "dist directory must contain index.html" >&2; exit 1; }
[[ "$bucket" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ ]] || { echo "invalid S3 bucket name" >&2; exit 1; }
[[ "$distribution_id" =~ ^[A-Z0-9]+$ ]] || { echo "invalid CloudFront distribution ID" >&2; exit 1; }
command -v aws >/dev/null || { echo "AWS CLI is required" >&2; exit 1; }

# Keep previously published hashed assets in S3 so cached HTML and rollback builds remain usable.
if [[ -d "$dist_dir/assets" ]]; then
  aws s3 cp "$dist_dir/assets/" "s3://$bucket/assets/" --recursive --no-follow-symlinks \
    --cache-control 'public,max-age=31536000,immutable'
fi

# Publish remaining files with explicit media types and revalidation; index.html is last.
while IFS= read -r -d '' file; do
  rel=${file#"$dist_dir"/}
  [[ "$rel" == index.html || "$rel" == assets/* ]] && continue
  case "${file##*.}" in
    js|mjs) mime='text/javascript; charset=utf-8' ;;
    css) mime='text/css; charset=utf-8' ;;
    json|map) mime='application/json' ;;
    svg) mime='image/svg+xml' ;;
    png) mime='image/png' ;;
    jpg|jpeg) mime='image/jpeg' ;;
    webp) mime='image/webp' ;;
    ico) mime='image/x-icon' ;;
    woff) mime='font/woff' ;;
    woff2) mime='font/woff2' ;;
    txt) mime='text/plain; charset=utf-8' ;;
    *) mime='application/octet-stream' ;;
  esac
  aws s3 cp "$file" "s3://$bucket/$rel" --content-type "$mime" --cache-control 'no-cache,no-store,must-revalidate'
done < <(find "$dist_dir" -type f -print0)

aws s3 cp "$dist_dir/index.html" "s3://$bucket/index.html" \
  --content-type 'text/html; charset=utf-8' \
  --cache-control 'no-cache,no-store,must-revalidate'
invalidation_id=$(aws cloudfront create-invalidation \
  --distribution-id "$distribution_id" --paths '/*' --query 'Invalidation.Id' --output text)
aws cloudfront wait invalidation-completed --distribution-id "$distribution_id" \
  --id "$invalidation_id"
