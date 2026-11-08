#!/bin/sh
set -eu
# The helper encodes arbitrary password characters. Do not enable shell tracing.
DATABASE_URL="$(node /app/deployment/database-url.mjs)"
export DATABASE_URL
exec "$@"
