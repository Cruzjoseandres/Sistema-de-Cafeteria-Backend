import test from 'node:test';
import assert from 'node:assert/strict';
import { comparePendingDeliveryOrders, getPendingSinceTimestamp } from './pendingDeliverySort.js';

test('an extra item joins the queue after orders already waiting', () => {
    const order1 = {
        id: 1,
        fecha_apertura: '2026-12-26T10:00:00Z',
        primera_entrega_pendiente_at: '2026-12-26T10:25:00Z',
    };
    const order2 = {
        id: 2,
        fecha_apertura: '2026-12-26T10:15:00Z',
        primera_entrega_pendiente_at: '2026-12-26T10:15:00Z',
    };

    assert.deepEqual([order1, order2].sort(comparePendingDeliveryOrders).map(({ id }) => id), [2, 1]);
});

test('falls back to opening time and then creation time', () => {
    const opened = { id: 1, primera_entrega_pendiente_at: null, fecha_apertura: '2026-12-26T10:10:00Z', created_at: '2026-12-26T10:00:00Z' };
    const created = { id: 2, created_at: '2026-12-26T10:20:00Z' };

    assert.equal(getPendingSinceTimestamp(opened), Date.parse(opened.fecha_apertura));
    assert.deepEqual([created, opened].sort(comparePendingDeliveryOrders).map(({ id }) => id), [1, 2]);
});

test('breaks timestamp ties by numeric order ID', () => {
    const sameTime = '2026-12-26T10:15:00Z';
    const orders = [{ id: 20, fecha_apertura: sameTime }, { id: 3, fecha_apertura: sameTime }];

    assert.deepEqual(orders.sort(comparePendingDeliveryOrders).map(({ id }) => id), [3, 20]);
});
