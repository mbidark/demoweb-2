FROM php:8.3-apache

ENV PORT=10000
ENV PATHSHALA_DATA_DIR=/var/www/storage/data
ENV PATHSHALA_BACKUP_DIR=/var/www/storage/backups
ENV PATHSHALA_UPLOAD_DIR=/var/www/storage/uploads

COPY render-entrypoint.sh /usr/local/bin/render-entrypoint.sh
COPY render-apache.conf /etc/apache2/conf-available/render-app.conf
COPY . /var/www/html/

RUN a2enmod rewrite headers \
    && a2enconf render-app \
    && printf 'upload_max_filesize=8M\npost_max_size=10M\n' > /usr/local/etc/php/conf.d/uploads.ini \
    && php -m | grep -iq '^fileinfo$' \
    && mkdir -p /var/www/storage \
    && chown www-data:www-data /var/www/storage \
    && chmod 0755 /usr/local/bin/render-entrypoint.sh

EXPOSE 10000

CMD ["sh", "/usr/local/bin/render-entrypoint.sh"]
