FROM php:8.4-cli

RUN apt-get update && apt-get install -y \
    libpq-dev \
    libcurl4-openssl-dev \
    && docker-php-ext-install pdo_pgsql curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY . .

EXPOSE 10000

CMD ["sh", "-c", "php setup.php && php -S 0.0.0.0:${PORT:-10000} -t public router.php"]
