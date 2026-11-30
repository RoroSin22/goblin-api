import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const prisma = new PrismaClient();

const GENRES = [
    { slug: 'classics', label: 'Классика', description: 'Книги, которые пережили своих авторов и продолжают переживать нас.' },
    { slug: 'mystic', label: 'Мистика', description: 'Когда реальность даёт трещину и в неё заглядывает что-то ещё.' },
    { slug: 'poetry', label: 'Поэзия', description: 'Строки, которые помнятся телом, а не головой.' },
    { slug: 'dystopia', label: 'Антиутопия', description: 'Предупреждения, замаскированные под вымысел.' },
    { slug: 'fantasy', label: 'Фэнтези', description: 'Миры, куда можно уйти и вернуться другим человеком.' },
];

const TAGS = [
    { slug: 'bestseller', label: 'Бестселлер' },
    { slug: 'school', label: 'Школьная программа' },
    { slug: 'gift', label: 'В подарок' },
    { slug: 'long-read', label: 'Долгое чтение' },
];

const BOOKS = [
    {
        slug: 'war-and-peace', title: 'Война и мир', author: 'Лев Толстой', genre: 'classics',
        price: 800, year: 1869, pages: 1300, inStock: 4, tags: ['school', 'long-read'],
        description: 'Эпопея о судьбах людей на фоне большой истории: балы и сражения, поиски смысла и тихое счастье.',
    },
    {
        slug: 'master-margarita', title: 'Мастер и Маргарита', author: 'Михаил Булгаков', genre: 'mystic',
        price: 650, year: 1967, pages: 480, inStock: 7, tags: ['bestseller', 'school'],
        description: 'Дьявол гуляет по Москве, а где-то рядом пишут роман о Понтии Пилате. Любовь, сатира и немного магии.',
    },
    {
        slug: 'crime-punishment', title: 'Преступление и наказание', author: 'Фёдор Достоевский', genre: 'classics',
        price: 500, year: 1866, pages: 672, inStock: 5, tags: ['school', 'long-read'],
        description: 'Петербург, жара и один страшный вопрос: всё ли позволено? Роман, который не отпускает до последней страницы.',
    },
    {
        slug: 'onegin', title: 'Евгений Онегин', author: 'Александр Пушкин', genre: 'poetry',
        price: 400, year: 1833, pages: 224, inStock: 9, tags: ['school', 'gift'],
        description: 'Роман в стихах о любви, дружбе и упущенном времени. Читается за вечер, помнится всю жизнь.',
    },
    {
        slug: '1984', title: '1984', author: 'Джордж Оруэлл', genre: 'dystopia',
        price: 550, year: 1949, pages: 320, inStock: 6, tags: ['bestseller', 'school'],
        description: 'Мир, где Большой Брат смотрит на тебя даже со страницы. Самая честная антиутопия XX века.',
    },
    {
        slug: 'hp-stone', title: 'Гарри Поттер и философский камень', author: 'Дж. К. Роулинг', genre: 'fantasy',
        price: 700, year: 1997, pages: 432, inStock: 12, tags: ['bestseller', 'gift'],
        description: 'Мальчик, который выжил, и первый год в Хогвартсе. Та самая книга, с которой начинается магия.',
    },
];

const ABOUT = {
    name: 'Лавка гоблина',
    tagline: 'Маленькая лавка с большими историями',
    foundedYear: 2021,
    story: [
        '«Лавка гоблина» — маленькая лавка с большими историями. Мы отбираем книги вручную и продаём их по честным ценам, без наценки за красивую витрину.',
        'Работаем с 2021 года: начинали с одной полки в сорок книг, сегодня отправляем заказы по всей России. Каждая книга на сайте прочитана кем-то из команды — случайных книг у нас не бывает.',
    ],
    howWeWork: [
        { title: 'Отбираем вручную', text: 'Читаем, прежде чем поставить на полку. В каталоге только то, что советуем друзьям.' },
        { title: 'Бережно отправляем', text: 'Крафт, бумажная лента и закладка в каждом заказе. Отправка в течение двух дней.' },
        { title: 'Помогаем выбрать', text: 'Не знаете, с чего начать? Напишите нам — подберём книгу под настроение.' },
    ],
    contacts: {
        address: 'г. Заселье, ул. Торба-на-Круче, 7',
        hours: 'Пн–сб, 10:00–19:00',
        phone: '+7 (999) 451-19-84',
        phoneHref: 'tel:+79994511984',
        email: 'some_example@shop.ru',
        pickupNote: 'Самовывоз с чашкой чая за счёт лавки',
    },
    stats: [
        { value: '2021', label: 'год открытия лавки' },
        { value: '40', label: 'книг на первой полке' },
        { value: 'вся Россия', label: 'география отправок' },
    ],
};

async function main(): Promise<void> {
    for (const genre of GENRES) {
        await prisma.genre.upsert({ where: { slug: genre.slug }, update: genre, create: genre });
    }
    for (const tag of TAGS) {
        await prisma.tag.upsert({ where: { slug: tag.slug }, update: tag, create: tag });
    }

    for (const book of BOOKS) {
        const author = await prisma.author.upsert({
            where: { name: book.author },
            update: {},
            create: { name: book.author },
        });
        const genre = await prisma.genre.findUniqueOrThrow({ where: { slug: book.genre } });

        const saved = await prisma.book.upsert({
            where: { slug: book.slug },
            update: {
                title: book.title, price: book.price, year: book.year, pages: book.pages,
                inStock: book.inStock, description: book.description,
                cover: `/images/cover-${book.slug}.svg`,
                authorId: author.id, genreId: genre.id,
            },
            create: {
                slug: book.slug, title: book.title, price: book.price, year: book.year,
                pages: book.pages, inStock: book.inStock, description: book.description,
                cover: `/images/cover-${book.slug}.svg`,
                authorId: author.id, genreId: genre.id,
            },
        });

        for (const slug of book.tags) {
            const tag = await prisma.tag.findUniqueOrThrow({ where: { slug } });
            await prisma.bookTag.upsert({
                where: { bookId_tagId: { bookId: saved.id, tagId: tag.id } },
                update: {},
                create: { bookId: saved.id, tagId: tag.id },
            });
        }
    }

    const rounds = Number.parseInt(process.env.BCRYPT_ROUNDS ?? '10', 10);
    const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@shop.ru';
    const adminPassword = process.env.ADMIN_PASSWORD ?? 'admin12345';
    await prisma.user.upsert({
        where: { email: adminEmail },
        update: { role: 'ADMIN' },
        create: {
            email: adminEmail,
            name: 'Хозяин лавки',
            passwordHash: await bcrypt.hash(adminPassword, rounds),
            role: 'ADMIN',
        },
    });

    const readerEmail = 'reader@example.ru';
    const reader = await prisma.user.upsert({
        where: { email: readerEmail },
        update: {},
        create: {
            email: readerEmail,
            name: 'Читатель',
            passwordHash: await bcrypt.hash('reader12345', rounds),
            role: 'USER',
        },
    });

    const onegin = await prisma.book.findUniqueOrThrow({ where: { slug: 'onegin' } });
    await prisma.review.upsert({
        where: { bookId_userId: { bookId: onegin.id, userId: reader.id } },
        update: {},
        create: { bookId: onegin.id, userId: reader.id, rating: 5, text: 'Читается за вечер, помнится всю жизнь. Проверено.' },
    });

    await prisma.page.upsert({
        where: { slug: 'about' },
        update: { title: 'О нас', content: ABOUT },
        create: { slug: 'about', title: 'О нас', content: ABOUT },
    });

    await prisma.setting.upsert({
        where: { key: 'shipping' },
        update: {},
        create: { key: 'shipping', value: { freeFrom: 1500, cost: 250, dispatchDays: 2 } },
    });

    const subtotal = onegin.price * 2;
    await prisma.order.upsert({
        where: { number: 'GB-100001' },
        update: {},
        create: {
            number: 'GB-100001', status: 'accepted', userId: reader.id,
            customerName: reader.name, customerPhone: '+7 (999) 451-19-84', customerEmail: reader.email,
            method: 'pickup', payment: 'card', comment: 'Демонстрационный заказ',
            subtotal, shipping: 0, total: subtotal,
            items: { create: [{ bookId: onegin.id, title: onegin.title, price: onegin.price, qty: 2, sum: subtotal }] },
        },
    });

    console.log('Seed выполнен: жанры, теги, 6 книг, 2 пользователя, отзыв, страница, настройки, заказ.');
}

main()
    .catch((error) => { console.error(error); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());