# BookStack S3 Proxy

**Публичные медиафайлы BookStack без публикации самого S3-хранилища.**

[English](README.md) · [Документация](docs/README.md) · [Безопасность](SECURITY.md)

Специализированный read-only шлюз для самостоятельных инсталляций BookStack с S3-совместимым хранилищем. Сервис получает объекты из фиксированного бакета и префикса, передаёт их потоково и использует Nginx для кэширования и ограничения частоты запросов.

Независимый open-source проект [Flamy Studio](https://flamy.studio), не официальный компонент BookStack.

- GET и HEAD, разрешённые префиксы, неизменяемый клиентом S3 endpoint.
- HTTP Range, ETag, Last-Modified и условные запросы.
- Отдельные liveness и readiness, Docker Compose и дисковый edge-cache.
- Исходная инсталляция работала с SeaweedFS; совместимость других реализаций S3 проверяется отдельно.

**Важное ограничение:** шлюз не проверяет права на книги, страницы или вложения в BookStack. Публичный URL открывает объект любому, кто его знает. Используйте только предназначенные для этой аудитории изображения; приватные вложения оставляйте под авторизацией BookStack.

## Запуск

Подготовьте Docker-сети `internet_proxy` и `s3_internal`, подключите к ним внешний reverse proxy и S3 соответственно.

```bash
cp .env.example .env
chmod 600 .env
# Заполните endpoint, бакет, read-only credentials и префикс ключей.
docker compose up -d --build
docker compose exec bookstack-media-nginx wget -qO- http://127.0.0.1/health
docker compose exec bookstack-media-nginx wget -qO- http://127.0.0.1/ready
```

Внешний HTTPS reverse proxy направляет запросы на `bookstack-media-nginx:80`. Хостовые порты по умолчанию не публикуются.

Подробности: [архитектура](docs/architecture.md), [развёртывание](docs/deployment.md), [ENV](docs/configuration.md), [BookStack](docs/bookstack-integration.md), [безопасность](docs/security.md), [тестирование](docs/testing.md), [аудит](docs/audit.md).

## Статус

Исходники 1.1.0 подготовлены как кандидат в публичный выпуск. Зависимости обновлены, локальная сборка и 41 тест пройдены; оба npm-аудита не выявили известных уязвимостей. Для stable остаются CI и проверка развёртывания. Результаты исторической эксплуатации не означают приёмку новой сборки.

Лицензия: Apache-2.0. Исходное уведомление MIT сохранено в [docs/LICENSE-MIT-original.txt](docs/LICENSE-MIT-original.txt).
