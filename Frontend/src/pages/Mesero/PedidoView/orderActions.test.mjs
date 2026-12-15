import test from 'node:test';
import assert from 'node:assert/strict';
import { createHookHarness, evaluateHook, deferred, settle } from '../../../../test/hookHarness.mjs';
import { loadAccountsSnapshot, loadOrderSnapshot } from './loadOrderSnapshot.js';
import { computeOccupiedMesas } from './occupiedMesas.js';

async function mountOrder(overrides = {}, realNotification = false) {
    const harness = createHookHarness();
    let orderId = '1';
    let canceled = 0;
    const notifications = [];
    const navigations = [];
    const confirmation = deferred();
    const notification = {
        toast: {}, confirm: {},
        showSuccess: text => notifications.push(text),
        showError: text => notifications.push(text),
        showConfirm: () => confirmation.promise,
        cancelConfirm: () => { ++canceled; },
    };
    const bindings = {
        ...harness.react,
        loadAccountsSnapshot, loadOrderSnapshot, computeOccupiedMesas,
        useParams: () => ({ id: orderId }),
        useNavigate: () => path => navigations.push(path),
        useLocation: () => ({ search: '', state: { from: '/orders' } }),
        getUserFromToken: () => null, getUserInfo: () => null,
        getQRUrl: () => 'qr',
        getPedidoById: async id => ({ id: Number(id) }),
        getCuentasByPedido: async id => [{ id: id * 10, total: 40, estado: { id: 1 } }],
        getDetallesByCuenta: async id => [{ id: id * 10, cuenta: { id }, cantidad: 2 }],
        getAllProductos: async () => [], getAllCategorias: async () => [],
        getAllMesas: async () => [], getAllPedidos: async () => [],
        useNotification: () => notification,
        ...overrides,
    };
    if (realNotification) bindings.useNotification = evaluateHook(new URL('../../../../hooks/useNotification.js', import.meta.url), 'useNotification', harness.react);
    const hook = evaluateHook(new URL('./usePedidoView.js', import.meta.url), 'usePedidoView', bindings);
    const render = () => harness.render(hook);
    render();
    await settle();
    return {
        harness, render, confirmation, notifications, navigations,
        get canceled() { return canceled; },
        async switchOrder() { orderId = '2'; render(); await settle(); },
    };
}

function dirtyOrder(fixture) {
    fixture.render().handleAddCuenta();
    assert.equal(fixture.render().hasUnsavedChanges, true);
}

for (const action of ['handleDeleteDetalle', 'handleCambiarCantidadDetalle']) {
    test(`${action}: edits attempted during a same-order save are blocked, then allowed after completion`, async () => {
        const save = deferred();
        const fixture = await mountOrder({
            getDetallesByCuenta: async () => [{ id: 100, cuenta: { id: 10 }, cantidad: 2, producto: { id: 1, precio: 20 }, subtotal: 40 }],
            syncPedidoDraft: () => save.promise,
        });
        await fixture.render().handleCambiarCantidadDetalle(100, 1);
        const beforeSave = fixture.render();
        const pending = beforeSave.handleGuardarCambios();
        assert.equal(fixture.render().saving, true);
        const draft = fixture.render().detallesPorCuenta;
        const writes = fixture.harness.writes;

        // Exercise callbacks captured both before and after React publishes saving=true.
        await beforeSave[action](100, 3);
        await fixture.render()[action](100, 3);
        assert.equal(fixture.harness.writes, writes);
        assert.deepEqual(fixture.render().detallesPorCuenta, draft);
        assert.equal(fixture.render().hasUnsavedChanges, true);

        save.resolve({ cuentas: [{ id: 10, total: 20 }], detallesPorCuenta: draft });
        await pending;
        assert.equal(fixture.render().saving, false);
        assert.equal(fixture.render().hasUnsavedChanges, false);
        assert.equal(fixture.render().detallesPorCuenta[10][0].cantidad, 1);

        await fixture.render().handleDeleteDetalle(100);
        assert.deepEqual(fixture.render().detallesPorCuenta[10], []);
        assert.equal(fixture.render().hasUnsavedChanges, true);
    });
}

for (const action of ['handleCancelarCambios', 'handleDeleteCuenta']) {
    test(`${action}: confirmation opened before save cannot mutate its pending draft`, async () => {
        const save = deferred();
        const fixture = await mountOrder({ syncPedidoDraft: () => save.promise });
        dirtyOrder(fixture);
        const newCuenta = fixture.render().cuentas.find(c => c.isNew);
        const confirmation = fixture.render()[action](newCuenta.id);
        const draft = fixture.render().cuentas;
        const details = fixture.render().detallesPorCuenta;
        const pending = fixture.render().handleGuardarCambios();
        fixture.confirmation.resolve(true);
        await confirmation;
        assert.deepEqual(fixture.render().cuentas, draft);
        assert.equal(fixture.render().hasUnsavedChanges, true);
        save.resolve({ cuentas: draft, detallesPorCuenta: details });
        await pending;
        assert.deepEqual(fixture.render().cuentas, draft);
    });
}

test('stale Discard confirmation cannot overwrite order 2 draft or clear its dirty flag', async () => {
    const fixture = await mountOrder();
    dirtyOrder(fixture);
    const discard = fixture.render().handleCancelarCambios();
    await fixture.switchOrder();
    dirtyOrder(fixture);
    const draft = fixture.render().cuentas;
    const details = fixture.render().detallesPorCuenta;
    const writes = fixture.harness.writes;
    fixture.confirmation.resolve(true);
    await discard;
    assert.equal(fixture.render().pedido.id, 2);
    assert.deepEqual(fixture.render().cuentas, draft);
    assert.deepEqual(fixture.render().detallesPorCuenta, details);
    assert.equal(fixture.render().hasUnsavedChanges, true);
    assert.equal(fixture.harness.writes, writes);
    assert.equal(fixture.canceled, 2, 'each new order load dismisses confirmations');
});

test('new order load dismisses the real notification and an old callback cannot close a new dialog', async () => {
    const fixture = await mountOrder({}, true);
    dirtyOrder(fixture);
    const discard = fixture.render().handleCancelarCambios();
    const oldConfirm = fixture.render().confirm.onConfirm;
    assert.equal(fixture.render().confirm.show, true);
    await fixture.switchOrder();
    await discard;
    assert.equal(fixture.render().confirm.show, false);
    dirtyOrder(fixture);
    const nextDiscard = fixture.render().handleCancelarCambios();
    const currentConfirm = fixture.render().confirm.onConfirm;
    oldConfirm(true);
    assert.equal(fixture.render().confirm.show, true);
    assert.equal(fixture.render().hasUnsavedChanges, true);
    currentConfirm(false);
    await nextDiscard;
});

for (const action of ['handleCancelarPedido', 'handleTerminarPedido', 'navigateBack', 'handleDeleteCuenta', 'handleCambiarCantidadDetalle']) {
    test(`${action}: old confirmation cannot mutate or navigate after changing orders`, async () => {
        const fixture = await mountOrder({ getUserInfo: () => ({ rol: 'ADMINISTRADOR' }) });
        dirtyOrder(fixture);
        const args = action === 'handleDeleteCuenta' ? [10] : action === 'handleCambiarCantidadDetalle' ? [100, 0] : [];
        const pending = fixture.render()[action](...args);
        await fixture.switchOrder();
        const writes = fixture.harness.writes;
        fixture.confirmation.resolve(true);
        await pending;
        assert.equal(fixture.harness.writes, writes);
        assert.deepEqual(fixture.navigations, []);
    });
}

for (const bulk of [false, true]) {
    for (const fails of [false, true]) {
        test(`${bulk ? 'bulk' : 'individual'} payment ${fails ? 'failure' : 'success'} cannot close order 2 payment modal`, async () => {
            const payment = deferred();
            const fixture = await mountOrder({ updateCuenta: () => payment.promise, cobrarTodoPedido: () => payment.promise });
            fixture.render().handleOpenPaymentModal(bulk ? 'ALL' : 10);
            fixture.render().handlePaymentDataChange('tipo_pago', 'QR');
            const pending = fixture.render().handleProcessPayment();
            await fixture.switchOrder();
            fixture.render().handleOpenPaymentModal(20);
            const writes = fixture.harness.writes;
            if (fails) payment.reject({ response: { status: 409 } });
            else payment.resolve({});
            await pending;
            assert.equal(fixture.harness.writes, writes);
            assert.equal(fixture.render().showPaymentModal, true);
            assert.equal(fixture.render().paymentData.cuentaId, 20);
        });
    }
}

for (const fails of [false, true]) {
    test(`secondary occupancy lookup after table ${fails ? 'failure' : 'success'} cannot publish for another order`, async () => {
        const lookup = deferred();
        let request = 0;
        const fixture = await mountOrder({
            updatePedido: async () => { if (fails) throw new Error('table unavailable'); return { id: 1 }; },
            getAllPedidos: () => ++request === 2 ? lookup.promise : Promise.resolve([]),
            console: { error() {} },
        });
        const pending = fixture.render().handleChangeMesa(1);
        await settle();
        await fixture.switchOrder();
        const writes = fixture.harness.writes;
        lookup.resolve([{ id: 99, estado: { id: 1 }, mesa: { id: 7 } }]);
        await pending;
        assert.equal(fixture.harness.writes, writes);
        assert.deepEqual([...fixture.render().occupiedMesaIds], []);
    });
}

test('payment waiting for draft save cannot charge or replace a newer order draft', async () => {
    const save = deferred();
    let charges = 0;
    const fixture = await mountOrder({
        syncPedidoDraft: () => save.promise,
        cobrarTodoPedido: async () => { ++charges; },
    });
    dirtyOrder(fixture);
    fixture.render().handleOpenPaymentModal('ALL');
    fixture.render().handlePaymentDataChange('tipo_pago', 'QR');
    const pending = fixture.render().handleProcessPayment();
    await fixture.switchOrder();
    dirtyOrder(fixture);
    const writes = fixture.harness.writes;
    save.resolve({ cuentas: [{ id: 10 }], detallesPorCuenta: { 10: [] } });
    await pending;
    assert.equal(charges, 0);
    assert.equal(fixture.harness.writes, writes);
    assert.equal(fixture.render().hasUnsavedChanges, true);
});

test('finish request completing after navigation cannot redirect the new order', async () => {
    const finish = deferred();
    const fixture = await mountOrder({
        getCuentasByPedido: async id => [{ id: id * 10, total: 40, estado: { id: 3 } }],
        updatePedido: () => finish.promise,
    });
    const pending = fixture.render().handleTerminarPedido();
    fixture.confirmation.resolve(true);
    await settle();
    await fixture.switchOrder();
    const writes = fixture.harness.writes;
    finish.resolve({});
    await pending;
    assert.equal(fixture.harness.writes, writes);
    assert.deepEqual(fixture.navigations, []);
    assert.deepEqual(fixture.notifications, []);
});

test('delete request completing after navigation cannot change the new order UI', async () => {
    const deletion = deferred();
    const fixture = await mountOrder({ deletePedido: () => deletion.promise });
    fixture.render().setJustificativoText('cancelar pedido');
    const pending = fixture.render().confirmCancelarPedido();
    await fixture.switchOrder();
    const writes = fixture.harness.writes;
    deletion.resolve({});
    await pending;
    assert.equal(fixture.harness.writes, writes);
    assert.deepEqual(fixture.navigations, []);
    assert.deepEqual(fixture.notifications, []);
});
