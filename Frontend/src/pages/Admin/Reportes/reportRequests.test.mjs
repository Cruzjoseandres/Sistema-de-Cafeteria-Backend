import test from 'node:test';
import assert from 'node:assert/strict';
import { createHookHarness, evaluateHook, deferred, settle } from '../../../../test/hookHarness.mjs';

const reports = [
    ['VentasGenerales', 'getVentasGenerales'],
    ['VentasProducto', 'getVentasProducto'],
    ['RendimientoPersonal', 'getRendimientoPersonal'],
];

function mountReport(name, api, overrides = {}) {
    const harness = createHookHarness();
    const useLatestRequest = evaluateHook(new URL('./useLatestRequest.js', import.meta.url), 'useLatestRequest', harness.react);
    const hook = evaluateHook(new URL(`./${name}/use${name}.js`, import.meta.url), `use${name}`, {
        ...harness.react, useLatestRequest, usePagination: () => ({}),
        [api]: overrides.fetch ?? (async () => []),
        getPedidosMeseroRendimiento: overrides.detail ?? (async () => []),
    });
    const render = () => harness.render(hook);
    render();
    return { harness, render };
}

for (const [name, api] of reports) {
    test(`${name}: failure followed by success clears error and restores data`, async () => {
        let fail = true;
        const data = [{ total_ventas: 20 }];
        const { render } = mountReport(name, api, { fetch: async () => {
            if (fail) throw new Error('offline');
            return data;
        } });
        await settle();
        assert.ok(render().error);
        fail = false;
        const retry = render().fetchData('2026-12-01', '2026-12-15');
        assert.equal(render().error, null, 'retry clears error immediately');
        await retry;
        assert.equal(render().error, null);
        assert.equal(render().loading, false);
        assert.deepEqual(render().data, data);
    });

    for (const staleFails of [false, true]) {
        test(`${name}: superseded ${staleFails ? 'failure' : 'success'} cannot publish data, error or loading`, async () => {
            let request = 0;
            const old = deferred(), latest = deferred();
            const { render, harness } = mountReport(name, api, { fetch: () => {
                ++request;
                return request === 1 ? Promise.resolve([]) : request === 2 ? old.promise : latest.promise;
            } });
            await settle();
            const first = render().fetchData('old');
            const second = render().fetchData('new');
            const writes = harness.writes;
            if (staleFails) old.reject(new Error('old failure'));
            else old.resolve([{ total_ventas: 99 }]);
            await first;
            assert.equal(harness.writes, writes);
            assert.equal(render().loading, true);
            latest.resolve([{ total_ventas: 20 }]);
            await second;
            assert.equal(render().error, null);
            assert.deepEqual(render().data, [{ total_ventas: 20 }]);
        });
    }

    test(`${name}: unmount invalidates pending requests`, async () => {
        const pending = deferred();
        const { harness } = mountReport(name, api, { fetch: () => pending.promise });
        harness.unmount();
        const writes = harness.writes;
        pending.resolve([]);
        await settle();
        assert.equal(harness.writes, writes);
    });
}

test('waiter detail failure remains in its modal and a successful retry clears it', async () => {
    let fail = true;
    const { render } = mountReport('RendimientoPersonal', 'getRendimientoPersonal', {
        fetch: async () => [{ mesero: 'Ana' }],
        detail: async () => { if (fail) throw new Error('offline'); return [{ id: 7 }]; },
    });
    await settle();
    await render().fetchPedidosMesero(1, 'Ana');
    assert.equal(render().error, null);
    assert.ok(render().detailError);
    assert.equal(render().showModal, true);
    assert.deepEqual(render().data, [{ mesero: 'Ana' }]);
    fail = false;
    await render().fetchPedidosMesero(1, 'Ana');
    assert.equal(render().detailError, null);
    assert.deepEqual(render().pedidosMesero, [{ id: 7 }]);
});

test('closing waiter modal or refreshing report invalidates pending detail', async () => {
    for (const close of [true, false]) {
        const pending = deferred();
        const { render, harness } = mountReport('RendimientoPersonal', 'getRendimientoPersonal', { detail: () => pending.promise });
        await settle();
        const request = render().fetchPedidosMesero(1, 'Ana');
        if (close) render().closeModal();
        else await render().fetchData('new');
        const writes = harness.writes;
        pending.resolve([{ id: 7 }]);
        await request;
        assert.equal(harness.writes, writes);
        assert.equal(render().showModal, false);
        assert.deepEqual(render().pedidosMesero, []);
    }
});
