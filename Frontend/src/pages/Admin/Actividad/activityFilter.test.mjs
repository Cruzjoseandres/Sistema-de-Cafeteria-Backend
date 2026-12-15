import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesActivityStatus } from './activityFilter.js';

test('En Proceso belongs to Pendientes in current and legacy payloads', () => {
    for (const item of [{ status: 'En Proceso', statusCode: 'PENDIENTE' }, { status: 'En Proceso' }]) {
        assert.equal(matchesActivityStatus(item, 'Pendientes'), true);
        assert.equal(matchesActivityStatus(item, 'Completados'), false);
        assert.equal(matchesActivityStatus(item, 'Eliminados'), false);
    }
});

test('stable status codes take precedence and legacy categories remain supported', () => {
    assert.equal(matchesActivityStatus({ status: 'Activo', statusCode: 'ELIMINADO' }, 'Pendientes'), false);
    for (const [status, filter] of [['ACTIVO', 'Pendientes'], ['Pagado', 'Completados'], ['ELIMINADO', 'Eliminados']]) {
        assert.equal(matchesActivityStatus({ status }, filter), true);
        assert.equal(matchesActivityStatus({ status }, 'Todos'), true);
    }
});
