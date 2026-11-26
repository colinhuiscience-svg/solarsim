#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 5 ]]; then
  echo "Usage: $0 PHOTO_1 PHOTO_2 PHOTO_3 PHOTO_4 PHOTO_5 [PHOTO_N ...]" >&2
  exit 2
fi

API_BASE="${SOL_API_BASE:-http://127.0.0.1:5000}"
curl_args=()
for photo in "$@"; do
  [[ -f "$photo" ]] || { echo "Photo not found: $photo" >&2; exit 2; }
  curl_args+=( -F "images=@$photo" )
done
response="$(curl -fsS -X POST "$API_BASE/api/webodm/scan" "${curl_args[@]}")"
printf 'Queued response:\n%s\n' "$response"

task_id="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["taskId"])' <<<"$response")"
if [[ -z "$task_id" || "$task_id" == "None" ]]; then
  echo "Sol did not return a WebODM task ID." >&2
  exit 1
fi

for attempt in $(seq 1 600); do
  sleep 3
  status_response="$(curl -fsS "$API_BASE/api/webodm/scan/$task_id")"
  status="$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("status", "unknown"))' <<<"$status_response")"
  printf 'Check %s: %s\n' "$attempt" "$status"
  case "$status" in
    completed)
      printf 'Completed site model:\n%s\n' "$status_response"
      exit 0
      ;;
    failed|cancelled)
      printf 'WebODM task failed:\n%s\n' "$status_response" >&2
      exit 1
      ;;
  esac
done

echo "WebODM task is still running after 30 minutes: $task_id" >&2
exit 1
