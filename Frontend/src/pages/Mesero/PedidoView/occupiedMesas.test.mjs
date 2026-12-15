import test from 'node:test';
import assert from 'node:assert/strict';
import { computeOccupiedMesas } from './occupiedMesas.js';

test('both active state IDs and normalized names occupy tables', () => {
  const states = [{ id: 1 }, { id: 2 }, { nombre: ' activo ' }, { nombre: ' en proceso ' }];
  const orders = states.map((estado, index) => ({ id: index + 1, estado, mesa: { id: index + 10, numero: 1 } }));
  assert.deepEqual([...computeOccupiedMesas(orders, 99)], [10, 11, 12, 13]);
});

test('closed, current, takeaway and joined tables are excluded', () => {
  const orders = [
    { id: 1, estado: { id: 3 }, mesa: { id: 10, numero: 1 } },
    { id: 2, estado: { id: 2 }, mesa: { id: 11, numero: 1 } },
    { id: 3, estado: { id: 2 }, mesa: { id: 12, numero: 0 } },
    { id: 4, estado: { id: 2 }, mesa: { id: 13, numero: 1, es_juntada: true } },
  ];
  assert.deepEqual([...computeOccupiedMesas(orders, 2)], []);
});
