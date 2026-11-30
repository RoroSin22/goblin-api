import test from 'node:test';
import assert from 'node:assert/strict';
import { calcShipping, DEFAULT_SHIPPING, isShippingRules } from '../src/utils/shipping.ts';
import { meta, skip } from '../src/utils/pagination.ts';
import { parse } from '../src/utils/validate.ts';
import { bookCreate, orderCreate } from '../src/schemas.ts';
import { HttpError } from '../src/utils/http-error.ts';
import { signToken, verifyToken } from '../src/utils/jwt.ts';

test('самовывоз всегда бесплатный', () => {
    assert.equal(calcShipping('pickup', 100), 0);
});

test('доставка платная ниже порога', () => {
    assert.equal(calcShipping('delivery', 800), 250);
});

test('доставка бесплатна от порога', () => {
    assert.equal(calcShipping('delivery', 1500), 0);
    assert.equal(calcShipping('delivery', 2100), 0);
});

test('правила доставки можно переопределить', () => {
    assert.equal(calcShipping('delivery', 900, { freeFrom: 1000, cost: 400, dispatchDays: 3 }), 400);
    assert.equal(DEFAULT_SHIPPING.freeFrom, 1500);
});

test('isShippingRules отсекает мусор', () => {
    assert.equal(isShippingRules({ freeFrom: 1, cost: 2, dispatchDays: 3 }), true);
    assert.equal(isShippingRules({ freeFrom: 'x' }), false);
    assert.equal(isShippingRules(null), false);
});

test('пагинация считает страницы и смещение', () => {
    assert.deepEqual(meta(6, 2, 2), { total: 6, page: 2, limit: 2, pages: 3 });
    assert.equal(skip(3, 12), 24);
    assert.equal(meta(0, 1, 12).pages, 1);
});

test('валидация книги возвращает 422 со списком полей', () => {
    try {
        parse(bookCreate, { title: '' });
        assert.fail('должно было бросить');
    } catch (error) {
        assert.ok(error instanceof HttpError);
        assert.equal(error.status, 422);
        assert.ok(Array.isArray(error.details));
    }
});

test('заказ с доставкой требует адрес', () => {
    const base = {
        customer: { name: 'Иван', phone: '+79994511984', email: 'a@b.ru' },
        method: 'delivery',
        items: [{ id: 'onegin', qty: 1 }],
    };
    assert.throws(() => parse(orderCreate, base), HttpError);
    assert.ok(parse(orderCreate, { ...base, address: 'г. Заселье, ул. Торба-на-Круче, 7' }));
});

test('JWT подписывается и проверяется', () => {
    const token = signToken({ sub: 7, role: 'ADMIN' });
    const payload = verifyToken(token);
    assert.equal(payload.sub, 7);
    assert.equal(payload.role, 'ADMIN');
});

test('битый JWT даёт 401', () => {
    try {
        verifyToken('not-a-token');
        assert.fail('должно было бросить');
    } catch (error) {
        assert.ok(error instanceof HttpError);
        assert.equal(error.status, 401);
    }
});