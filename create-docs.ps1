$ErrorActionPreference = 'Stop'
$root = 'C:\Users\rezbo\WebstormProjects\goblin-api'
$enc  = New-Object System.Text.UTF8Encoding($false)
New-Item -ItemType Directory -Force -Path (Join-Path $root 'docs') | Out-Null

$spec = @'
openapi: 3.0.3
info:
  title: Лавка гоблина API
  version: 2.0.0
  description: 'REST API книжной лавки. Node.js + Express + TypeScript + PostgreSQL + Prisma. Успех — { data, meta? }, ошибка — { error: { status, message, details? } }. Мутации справочников требуют роль ADMIN. Токен передаётся заголовком Authorization: Bearer <token>.'
servers:
  - { url: 'http://127.0.0.1:3000', description: 'Локально / Docker' }
tags:
  - { name: Служебные }
  - { name: Аутентификация }
  - { name: Книги }
  - { name: Авторы }
  - { name: Жанры }
  - { name: Теги }
  - { name: Отзывы }
  - { name: Заказы }
  - { name: Страницы }
  - { name: Настройки }
  - { name: Пользователи }

components:
  securitySchemes:
    bearer: { type: http, scheme: bearer, bearerFormat: JWT }
  parameters:
    Page: { name: page, in: query, schema: { type: integer, minimum: 1, default: 1 }, description: 'Номер страницы' }
    Limit: { name: limit, in: query, schema: { type: integer, minimum: 1, maximum: 100, default: 12 }, description: 'Элементов на странице' }
    Id: { name: id, in: path, required: true, schema: { type: string }, description: 'Числовой id или slug' }
    Slug: { name: slug, in: path, required: true, schema: { type: string }, example: about }
    Key: { name: key, in: path, required: true, schema: { type: string }, example: shipping }
    Number: { name: number, in: path, required: true, schema: { type: string }, example: GB-100001 }
  schemas:
    Meta:
      type: object
      properties:
        total: { type: integer }
        page: { type: integer }
        limit: { type: integer }
        pages: { type: integer }
    Error:
      type: object
      properties:
        error:
          type: object
          properties:
            status: { type: integer }
            message: { type: string }
            details:
              type: array
              items:
                type: object
                properties:
                  field: { type: string }
                  message: { type: string }
            path: { type: string }
    Book:
      type: object
      properties:
        id: { type: string, example: onegin }
        numericId: { type: integer }
        slug: { type: string }
        title: { type: string }
        author: { type: string }
        authorId: { type: integer }
        genre: { type: string }
        genreSlug: { type: string }
        genreId: { type: integer }
        price: { type: integer, example: 400 }
        year: { type: integer }
        pages: { type: integer }
        inStock: { type: integer }
        cover: { type: string }
        description: { type: string }
        tags: { type: array, items: { type: string } }
        rating: { type: number, nullable: true }
        reviewsCount: { type: integer }
    BookInput:
      type: object
      required: [slug, title, price, year, pages, description, authorId, genreId]
      properties:
        slug: { type: string, example: dune }
        title: { type: string, example: Дюна }
        price: { type: integer, minimum: 0, example: 900 }
        year: { type: integer, example: 1965 }
        pages: { type: integer, minimum: 1, example: 704 }
        inStock: { type: integer, minimum: 0, default: 0 }
        description: { type: string }
        cover: { type: string }
        authorId: { type: integer }
        genreId: { type: integer }
        tags: { type: array, items: { type: string }, example: [gift] }
    AuthorInput:
      type: object
      required: [name]
      properties:
        name: { type: string, minLength: 2, example: Фрэнк Герберт }
        bio: { type: string, nullable: true }
    GenreInput:
      type: object
      required: [slug, label]
      properties:
        slug: { type: string, example: scifi }
        label: { type: string, example: Фантастика }
        description: { type: string, nullable: true }
    TagInput:
      type: object
      required: [slug, label]
      properties:
        slug: { type: string, example: gift }
        label: { type: string, example: В подарок }
    ReviewInput:
      type: object
      required: [bookId, rating, text]
      properties:
        bookId: { type: integer }
        rating: { type: integer, minimum: 1, maximum: 5 }
        text: { type: string, minLength: 3 }
    ReviewPatch:
      type: object
      properties:
        rating: { type: integer, minimum: 1, maximum: 5 }
        text: { type: string, minLength: 3 }
    OrderInput:
      type: object
      required: [customer, items]
      properties:
        customer:
          type: object
          required: [name, phone, email]
          properties:
            name: { type: string, minLength: 2, example: Иван Петров }
            phone: { type: string, example: '+7 (999) 451-19-84' }
            email: { type: string, format: email }
        method: { type: string, enum: [pickup, delivery], default: pickup }
        payment: { type: string, enum: [card, cash], default: card }
        address: { type: string, description: 'Обязателен при method=delivery, минимум 8 символов' }
        comment: { type: string }
        items:
          type: array
          minItems: 1
          items:
            type: object
            required: [id, qty]
            properties:
              id: { type: string, example: onegin }
              qty: { type: integer, minimum: 1, maximum: 99 }
    OrderStatusInput:
      type: object
      required: [status]
      properties:
        status: { type: string, enum: [pending, accepted, shipped, delivered, cancelled] }
    Credentials:
      type: object
      required: [email, password]
      properties:
        email: { type: string, format: email, example: admin@shop.ru }
        password: { type: string, minLength: 6, example: admin12345 }
    RegisterInput:
      type: object
      required: [email, name, password]
      properties:
        email: { type: string, format: email }
        name: { type: string, minLength: 2 }
        password: { type: string, minLength: 6 }
    PageInput:
      type: object
      required: [slug, title, content]
      properties:
        slug: { type: string, example: delivery }
        title: { type: string }
        content: { type: object, additionalProperties: true }
    SettingInput:
      type: object
      required: [value]
      properties:
        value: { type: object, example: { freeFrom: 1500, cost: 250, dispatchDays: 2 } }
    RoleInput:
      type: object
      required: [role]
      properties:
        role: { type: string, enum: [USER, ADMIN] }
  responses:
    NotFound: { description: 'Ресурс не найден', content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } } }
    Unauthorized: { description: 'Нет или недействителен токен', content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } } }
    Forbidden: { description: 'Недостаточно прав', content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } } }
    Conflict: { description: 'Конфликт уникальности или целостности', content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } } }
    Invalid: { description: 'Ошибка валидации, список полей в details', content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } } }
    NoContent: { description: 'Удалено, тела нет' }

paths:
  /health:
    get:
      tags: [Служебные]
      summary: 'Состояние сервиса и БД'
      responses:
        '200': { description: 'Всё работает' }
        '503': { description: 'База недоступна' }
  /api/v1:
    get:
      tags: [Служебные]
      summary: 'Список доступных эндпоинтов'
      responses:
        '200': { description: OK }

  /api/v1/auth/register:
    post:
      tags: [Аутентификация]
      summary: 'Регистрация пользователя'
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/RegisterInput' } } } }
      responses:
        '201': { description: 'Создан, возвращает пользователя и токен' }
        '409': { $ref: '#/components/responses/Conflict' }
        '422': { $ref: '#/components/responses/Invalid' }
  /api/v1/auth/login:
    post:
      tags: [Аутентификация]
      summary: 'Вход, выдача JWT'
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/Credentials' } } } }
      responses:
        '200': { description: 'Токен и профиль' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '422': { $ref: '#/components/responses/Invalid' }
  /api/v1/auth/me:
    get:
      tags: [Аутентификация]
      summary: 'Текущий пользователь'
      security: [{ bearer: [] }]
      responses:
        '200': { description: OK }
        '401': { $ref: '#/components/responses/Unauthorized' }
  /api/v1/auth/password-reset:
    post:
      tags: [Аутентификация]
      summary: 'Запрос сброса пароля (демо)'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email]
              properties:
                email: { type: string, format: email }
      responses:
        '202': { description: 'Запрос принят' }
        '422': { $ref: '#/components/responses/Invalid' }

  /api/v1/books:
    get:
      tags: [Книги]
      summary: 'Список книг с фильтрами, сортировкой и пагинацией'
      parameters:
        - { $ref: '#/components/parameters/Page' }
        - { $ref: '#/components/parameters/Limit' }
        - { name: q, in: query, schema: { type: string }, description: 'Поиск по названию, описанию и автору' }
        - { name: genre, in: query, schema: { type: string }, description: 'Слаг жанра' }
        - { name: authorId, in: query, schema: { type: integer } }
        - { name: tag, in: query, schema: { type: string }, description: 'Слаг тега' }
        - { name: minPrice, in: query, schema: { type: integer } }
        - { name: maxPrice, in: query, schema: { type: integer } }
        - { name: inStock, in: query, schema: { type: string, enum: ['true', 'false'] } }
        - { name: sort, in: query, schema: { type: string, enum: [price_asc, price_desc, title, year, newest], default: price_asc } }
      responses:
        '200':
          description: 'Список книг'
          content:
            application/json:
              schema:
                type: object
                properties:
                  data: { type: array, items: { $ref: '#/components/schemas/Book' } }
                  meta: { $ref: '#/components/schemas/Meta' }
    head:
      tags: [Книги]
      summary: 'Количество книг в заголовке X-Total-Count, без тела'
      responses:
        '200':
          description: 'Без тела'
          headers:
            X-Total-Count: { schema: { type: integer }, description: 'Всего книг' }
    post:
      tags: [Книги]
      summary: 'Создать книгу'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/BookInput' } } } }
      responses:
        '201': { description: 'Создана, заголовок Location' }
        '401': { $ref: '#/components/responses/Unauthorized' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '409': { $ref: '#/components/responses/Conflict' }
        '422': { $ref: '#/components/responses/Invalid' }
  /api/v1/books/stats:
    get:
      tags: [Книги]
      summary: 'Агрегаты каталога: количество, минимальная, максимальная и средняя цена'
      responses:
        '200': { description: OK }
  /api/v1/books/{id}:
    parameters: [{ $ref: '#/components/parameters/Id' }]
    get:
      tags: [Книги]
      summary: 'Одна книга по slug или числовому id'
      responses:
        '200': { description: OK }
        '404': { $ref: '#/components/responses/NotFound' }
    head:
      tags: [Книги]
      summary: 'Проверка существования без тела'
      responses:
        '200': { description: 'Существует' }
        '404': { description: 'Не найдена' }
    put:
      tags: [Книги]
      summary: 'Полная замена книги'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/BookInput' } } } }
      responses:
        '200': { description: 'Заменена' }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
        '422': { $ref: '#/components/responses/Invalid' }
    patch:
      tags: [Книги]
      summary: 'Частичное изменение книги'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/BookInput' } } } }
      responses:
        '200': { description: 'Изменена' }
        '404': { $ref: '#/components/responses/NotFound' }
    delete:
      tags: [Книги]
      summary: 'Удалить книгу'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }
        '404': { $ref: '#/components/responses/NotFound' }

  /api/v1/authors:
    get:
      tags: [Авторы]
      summary: 'Список авторов'
      parameters: [{ $ref: '#/components/parameters/Page' }, { $ref: '#/components/parameters/Limit' }]
      responses:
        '200': { description: OK }
    head:
      tags: [Авторы]
      summary: 'Количество в X-Total-Count'
      responses:
        '200': { description: 'Без тела' }
    post:
      tags: [Авторы]
      summary: 'Создать автора'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/AuthorInput' } } } }
      responses:
        '201': { description: 'Создан' }
        '409': { $ref: '#/components/responses/Conflict' }
  /api/v1/authors/{id}:
    parameters: [{ $ref: '#/components/parameters/Id' }]
    get:
      tags: [Авторы]
      summary: 'Автор по id'
      responses:
        '200': { description: OK }
        '404': { $ref: '#/components/responses/NotFound' }
    put:
      tags: [Авторы]
      summary: 'Заменить автора'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/AuthorInput' } } } }
      responses:
        '200': { description: 'Заменён' }
    patch:
      tags: [Авторы]
      summary: 'Изменить автора частично'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/AuthorInput' } } } }
      responses:
        '200': { description: 'Изменён' }
    delete:
      tags: [Авторы]
      summary: 'Удалить автора'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }
        '409': { description: 'Есть связанные книги' }

  /api/v1/genres:
    get:
      tags: [Жанры]
      summary: 'Список жанров со счётчиками книг'
      parameters: [{ $ref: '#/components/parameters/Page' }, { $ref: '#/components/parameters/Limit' }]
      responses:
        '200': { description: OK }
    head:
      tags: [Жанры]
      summary: 'Количество в X-Total-Count'
      responses:
        '200': { description: 'Без тела' }
    post:
      tags: [Жанры]
      summary: 'Создать жанр'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/GenreInput' } } } }
      responses:
        '201': { description: 'Создан' }
  /api/v1/genres/{id}:
    parameters: [{ $ref: '#/components/parameters/Id' }]
    get:
      tags: [Жанры]
      summary: 'Жанр по id'
      responses:
        '200': { description: OK }
        '404': { $ref: '#/components/responses/NotFound' }
    put:
      tags: [Жанры]
      summary: 'Заменить жанр'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/GenreInput' } } } }
      responses:
        '200': { description: 'Заменён' }
    patch:
      tags: [Жанры]
      summary: 'Изменить жанр частично'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/GenreInput' } } } }
      responses:
        '200': { description: 'Изменён' }
    delete:
      tags: [Жанры]
      summary: 'Удалить жанр'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }

  /api/v1/tags:
    get:
      tags: [Теги]
      summary: 'Список тегов'
      responses:
        '200': { description: OK }
    head:
      tags: [Теги]
      summary: 'Количество в X-Total-Count'
      responses:
        '200': { description: 'Без тела' }
    post:
      tags: [Теги]
      summary: 'Создать тег'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/TagInput' } } } }
      responses:
        '201': { description: 'Создан' }
  /api/v1/tags/{id}:
    parameters: [{ $ref: '#/components/parameters/Id' }]
    get:
      tags: [Теги]
      summary: 'Тег по id'
      responses:
        '200': { description: OK }
        '404': { $ref: '#/components/responses/NotFound' }
    put:
      tags: [Теги]
      summary: 'Заменить тег'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/TagInput' } } } }
      responses:
        '200': { description: 'Заменён' }
    patch:
      tags: [Теги]
      summary: 'Изменить тег частично'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/TagInput' } } } }
      responses:
        '200': { description: 'Изменён' }
    delete:
      tags: [Теги]
      summary: 'Удалить тег'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }

  /api/v1/reviews:
    get:
      tags: [Отзывы]
      summary: 'Список отзывов'
      parameters:
        - { $ref: '#/components/parameters/Page' }
        - { $ref: '#/components/parameters/Limit' }
        - { name: book, in: query, schema: { type: string }, description: 'Slug или id книги' }
        - { name: rating, in: query, schema: { type: integer, minimum: 1, maximum: 5 } }
      responses:
        '200': { description: OK }
    head:
      tags: [Отзывы]
      summary: 'Количество в X-Total-Count'
      responses:
        '200': { description: 'Без тела' }
    post:
      tags: [Отзывы]
      summary: 'Оставить отзыв (один на книгу от пользователя)'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/ReviewInput' } } } }
      responses:
        '201': { description: 'Создан' }
        '409': { $ref: '#/components/responses/Conflict' }
        '422': { $ref: '#/components/responses/Invalid' }
  /api/v1/reviews/{id}:
    parameters: [{ $ref: '#/components/parameters/Id' }]
    get:
      tags: [Отзывы]
      summary: 'Отзыв по id'
      responses:
        '200': { description: OK }
        '404': { $ref: '#/components/responses/NotFound' }
    put:
      tags: [Отзывы]
      summary: 'Заменить свой отзыв'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/ReviewInput' } } } }
      responses:
        '200': { description: 'Заменён' }
        '403': { $ref: '#/components/responses/Forbidden' }
    patch:
      tags: [Отзывы]
      summary: 'Изменить свой отзыв частично'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/ReviewPatch' } } } }
      responses:
        '200': { description: 'Изменён' }
    delete:
      tags: [Отзывы]
      summary: 'Удалить свой отзыв'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }

  /api/v1/orders:
    get:
      tags: [Заказы]
      summary: 'Список заказов: ADMIN видит все, USER только свои'
      security: [{ bearer: [] }]
      parameters:
        - { $ref: '#/components/parameters/Page' }
        - { $ref: '#/components/parameters/Limit' }
        - { name: status, in: query, schema: { type: string, enum: [pending, accepted, shipped, delivered, cancelled] } }
        - { name: mine, in: query, schema: { type: string, enum: ['true', 'false'] } }
      responses:
        '200': { description: OK }
    head:
      tags: [Заказы]
      summary: 'Количество в X-Total-Count'
      security: [{ bearer: [] }]
      responses:
        '200': { description: 'Без тела' }
    post:
      tags: [Заказы]
      summary: 'Оформить заказ (гость или пользователь), списывает склад'
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/OrderInput' } } } }
      responses:
        '201':
          description: 'Создан'
          headers:
            Location: { schema: { type: string } }
        '409': { description: 'Товара не хватает на складе' }
        '422': { $ref: '#/components/responses/Invalid' }
  /api/v1/orders/{number}:
    parameters: [{ $ref: '#/components/parameters/Number' }]
    get:
      tags: [Заказы]
      summary: 'Заказ по номеру (свой или ADMIN)'
      security: [{ bearer: [] }]
      responses:
        '200': { description: OK }
        '403': { $ref: '#/components/responses/Forbidden' }
        '404': { $ref: '#/components/responses/NotFound' }
    delete:
      tags: [Заказы]
      summary: 'Удалить заказ'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }
  /api/v1/orders/{number}/status:
    parameters: [{ $ref: '#/components/parameters/Number' }]
    put:
      tags: [Заказы]
      summary: 'Сменить статус; cancelled возвращает товар на склад'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/OrderStatusInput' } } } }
      responses:
        '200': { description: 'Статус обновлён' }
        '403': { $ref: '#/components/responses/Forbidden' }

  /api/v1/pages:
    get:
      tags: [Страницы]
      summary: 'Список страниц'
      responses:
        '200': { description: OK }
    post:
      tags: [Страницы]
      summary: 'Создать страницу'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/PageInput' } } } }
      responses:
        '201': { description: 'Создана' }
  /api/v1/pages/{slug}:
    parameters: [{ $ref: '#/components/parameters/Slug' }]
    get:
      tags: [Страницы]
      summary: 'Страница по слагу, например about'
      responses:
        '200': { description: OK }
        '404': { $ref: '#/components/responses/NotFound' }
    head:
      tags: [Страницы]
      summary: 'Проверка существования'
      responses:
        '200': { description: 'Существует' }
    put:
      tags: [Страницы]
      summary: 'Заменить страницу'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/PageInput' } } } }
      responses:
        '200': { description: 'Заменена' }
    patch:
      tags: [Страницы]
      summary: 'Изменить страницу частично'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/PageInput' } } } }
      responses:
        '200': { description: 'Изменена' }
    delete:
      tags: [Страницы]
      summary: 'Удалить страницу'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }

  /api/v1/shop/shipping:
    get:
      tags: [Настройки]
      summary: 'Правила доставки и способы оплаты'
      responses:
        '200': { description: OK }
  /api/v1/settings:
    get:
      tags: [Настройки]
      summary: 'Все настройки'
      responses:
        '200': { description: OK }
  /api/v1/settings/{key}:
    parameters: [{ $ref: '#/components/parameters/Key' }]
    get:
      tags: [Настройки]
      summary: 'Настройка по ключу'
      responses:
        '200': { description: OK }
        '404': { $ref: '#/components/responses/NotFound' }
    put:
      tags: [Настройки]
      summary: 'Создать или заменить настройку'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/SettingInput' } } } }
      responses:
        '200': { description: 'Сохранено' }
        '422': { $ref: '#/components/responses/Invalid' }
    delete:
      tags: [Настройки]
      summary: 'Удалить настройку'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }

  /api/v1/users:
    get:
      tags: [Пользователи]
      summary: 'Список пользователей'
      security: [{ bearer: [] }]
      parameters: [{ $ref: '#/components/parameters/Page' }, { $ref: '#/components/parameters/Limit' }]
      responses:
        '200': { description: OK }
        '403': { $ref: '#/components/responses/Forbidden' }
  /api/v1/users/{id}:
    parameters: [{ $ref: '#/components/parameters/Id' }]
    get:
      tags: [Пользователи]
      summary: 'Пользователь по id'
      security: [{ bearer: [] }]
      responses:
        '200': { description: OK }
        '404': { $ref: '#/components/responses/NotFound' }
    delete:
      tags: [Пользователи]
      summary: 'Удалить пользователя'
      security: [{ bearer: [] }]
      responses:
        '204': { $ref: '#/components/responses/NoContent' }
  /api/v1/users/{id}/role:
    parameters: [{ $ref: '#/components/parameters/Id' }]
    put:
      tags: [Пользователи]
      summary: 'Сменить роль'
      security: [{ bearer: [] }]
      requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/RoleInput' } } } }
      responses:
        '200': { description: 'Роль обновлена' }
'@

[System.IO.File]::WriteAllText((Join-Path $root 'docs\openapi.yaml'), $spec, $enc)
Write-Host 'docs\openapi.yaml создан' -ForegroundColor Green