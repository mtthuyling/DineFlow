FROM php:8.3-apache-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    libonig-dev libzip-dev libsodium-dev unzip \
    && docker-php-ext-install -j$(nproc) pdo_mysql mbstring zip sodium opcache \
    && a2enmod rewrite \
    && (getent group 1000 || groupadd --gid 1000 render-secrets) \
    && usermod -aG 1000 www-data \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/html
COPY . .
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader \
    && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
    && chown -R www-data:www-data storage bootstrap/cache

COPY deploy/apache.conf /etc/apache2/sites-available/000-default.conf
COPY deploy/start.sh /usr/local/bin/dineflow-start
RUN sed -i 's/\r$//' /usr/local/bin/dineflow-start && chmod +x /usr/local/bin/dineflow-start
ENV PORT=10000
EXPOSE 10000
CMD ["dineflow-start"]
