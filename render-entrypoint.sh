#!/bin/sh
set -eu

PORT="${PORT:-10000}"
case "$PORT" in
    ''|*[!0-9]*)
        echo "PORT must be a numeric TCP port." >&2
        exit 1
        ;;
esac

mkdir -p /var/www/storage/data /var/www/storage/backups /var/www/storage/uploads
chown www-data:www-data /var/www/storage /var/www/storage/data /var/www/storage/backups /var/www/storage/uploads

for seed in /var/www/html/data/*.json; do
    filename="$(basename "$seed")"
    destination="/var/www/storage/data/$filename"
    if [ ! -e "$destination" ]; then
        cp "$seed" "$destination"
        chown www-data:www-data "$destination"
    fi
done

sed -i "s/^Listen 80$/Listen $PORT/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \\*:80>/<VirtualHost *:$PORT>/" /etc/apache2/sites-available/000-default.conf
exec apache2-foreground
