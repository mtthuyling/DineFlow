#!/bin/sh
set -eu

# Keys and database credentials are supplied at runtime, never baked into images.
if [ -z "${APP_KEY:-}" ]; then
    echo 'Missing APP_KEY. Set a persistent Laravel key in Render Environment.' >&2
    exit 1
fi
case "${PORT:-10000}" in
    ''|*[!0-9]*) echo 'PORT must be a number.' >&2; exit 1 ;;
esac
sed -i "s/^Listen .*/Listen ${PORT:-10000}/" /etc/apache2/ports.conf
php artisan config:cache

# Explicit opt-in: only forward migrations; never reset or seed live data.
if [ "${DINEFLOW_RUN_MIGRATIONS:-false}" = 'true' ]; then
    php artisan migrate --force --no-interaction
fi
exec apache2-foreground
