import test from 'node:test';
import assert from 'node:assert/strict';
import { loadOrderSnapshot, loadAccountsSnapshot } from './loadOrderSnapshot.js';

function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

function harness(overrides = {}) {
    let generation = 0;
    let mounted = true;
    let state = null;
    const commits = [];
    const services = {
        getPedidoById: async id => ({ id }),
        getCuentasByPedido: async id => [{ id: id * 10, pedidoId: id }],
        getDetallesByCuenta: async id => [{ cuentaId: id }],
        getAllProductos: async () => [], getAllCategorias: async () => [],
        getAllMesas: async () => [], getAllPedidos: async () => [],
        ...overrides,
    };
    return {
        services, commits,
        get state() { return state; },
        unmount() { mounted = false; ++generation; },
        async load(id) {
            const gen = ++generation;
            const isActive = () => mounted && gen === generation;
            const snapshot = await loadOrderSnapshot(id, services, isActive);
            if (!isActive() || !snapshot) return;
            state = snapshot;
            commits.push(snapshot);
        },
    };
}

function assertOrderTwo(loader) {
    assert.equal(loader.state.pedido.id, 2);
    assert.deepEqual(loader.state.cuentas, [{ id: 20, pedidoId: 2 }]);
    assert.deepEqual(loader.state.detalles, { 20: [{ cuentaId: 20 }] });
    assert.equal(loader.commits.length, 1);
}

test('delayed pedido 1 cannot overwrite a completed pedido 2 snapshot', async () => {
    const first = deferred();
    const loader = harness({ getPedidoById: id => id === 1 ? first.promise : Promise.resolve({ id }) });
    const stale = loader.load(1);
    await loader.load(2);
    first.resolve({ id: 1 });
    await stale;
    assertOrderTwo(loader);
});

test('delayed accounts for pedido 1 cannot attach to pedido 2', async () => {
    const first = deferred();
    const started = deferred();
    const loader = harness({ getCuentasByPedido: id => {
        if (id === 1) { started.resolve(); return first.promise; }
        return Promise.resolve([{ id: 20, pedidoId: 2 }]);
    } });
    const stale = loader.load(1);
    await started.promise;
    assert.equal(loader.state, null, 'no partial pedido is published while accounts are loading');
    await loader.load(2);
    first.resolve([{ id: 10, pedidoId: 1 }]);
    await stale;
    assertOrderTwo(loader);
});

test('unmount while details are pending discards the complete response', async () => {
    const detail = deferred();
    const started = deferred();
    const loader = harness({ getDetallesByCuenta: () => { started.resolve(); return detail.promise; } });
    const pending = loader.load(1);
    await started.promise;
    loader.unmount();
    detail.resolve([{ cuentaId: 10 }]);
    await pending;
    assert.equal(loader.state, null);
    assert.equal(loader.commits.length, 0);
});

test('standalone account refresh checks ownership after detail requests', async () => {
    const detail = deferred();
    const started = deferred();
    let active = true;
    const loader = harness({ getDetallesByCuenta: () => { started.resolve(); return detail.promise; } });
    const pending = loadAccountsSnapshot(1, loader.services, () => active);
    await started.promise;
    active = false;
    detail.resolve([{ cuentaId: 10 }]);
    assert.equal(await pending, null);
});
