import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement, Suspense } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { createHookHarness, evaluateHook, deferred, settle } from '../../test/hookHarness.mjs';
import { evaluateJsx } from '../../test/evaluateJsx.mjs';

async function mountSession(initialUser, getProfile, pathname = '/mesero/mesas') {
    const harness = createHookHarness();
    let user = initialUser;
    let removals = 0;
    let csrf;
    const storage = {
        getUserInfo: () => user,
        removeAccessToken: () => { ++removals; user = null; },
        saveUserInfo: value => { user = value; },
        saveCsrfToken: value => { csrf = value; },
    };
    const hook = evaluateHook(new URL('./useSessionVerification.js', import.meta.url), 'useSessionVerification', {
        ...harness.react, ...storage, getProfile,
        window: { location: { pathname } },
        setInterval: () => 1, clearInterval: () => {},
    });
    const Navigate = ({ to }) => createElement('span', { 'data-redirect': to });
    const PageSkeleton = () => createElement('span', null, 'loading');
    const { ProtectedRoute } = await evaluateJsx(new URL('../components/ProtectedRoute.jsx', import.meta.url), ['ProtectedRoute'], { ...storage, Navigate });
    const gates = await evaluateJsx(new URL('../components/SessionGate.jsx', import.meta.url), ['StaffRoute', 'DefaultHomeRedirect'], { ...storage, Navigate, PageSkeleton, ProtectedRoute });
    const render = () => harness.render(hook);
    render();
    await settle();
    const staffElement = () => createElement(gates.StaffRoute, { ...render(), allowedRoles: ['MESERO'] }, 'protected children');
    return {
        ...gates, render, storage, Navigate, PageSkeleton, staffElement,
        staffMarkup: () => renderToStaticMarkup(staffElement()),
        get removals() { return removals; }, get csrf() { return csrf; },
    };
}

test('cached identity with profile 503 renders protected children without clearing metadata', async () => {
    const fixture = await mountSession({ rol: 'MESERO' }, async () => { throw { response: { status: 503 } }; });
    assert.equal(fixture.render().sessionStatus, 'ready');
    assert.equal(fixture.staffMarkup(), 'protected children');
    assert.equal(fixture.removals, 0);
});

for (const failure of [{ response: { status: 503 } }, new Error('Network Error')]) {
    test(`uncached identity with ${failure.response ? '503' : 'network failure'} offers retry and recovers without login`, async () => {
        let recovered = false;
        const recovery = deferred();
        const fixture = await mountSession(null, async () => {
            if (!recovered) throw failure;
            return recovery.promise;
        });
        assert.equal(fixture.render().sessionStatus, 'unavailable');
        const markup = fixture.staffMarkup();
        assert.match(markup, /Reintentar/);
        assert.doesNotMatch(markup, /data-redirect/);
        assert.equal(fixture.removals, 0);

        // Follow the actual retry button's callback in the production gate.
        const gate = fixture.StaffRoute(fixture.render());
        const card = gate.type(gate.props);
        const button = card.props.children.props.children.find(child => child.type === 'button');
        recovered = true;
        const pending = button.props.onClick();
        assert.equal(fixture.render().sessionStatus, 'loading');
        recovery.resolve({ userId: 7, username: 'mesero', rol: 'MESERO', csrf_token: 'csrf' });
        await pending;
        assert.equal(fixture.render().sessionStatus, 'ready');
        assert.equal(fixture.staffMarkup(), 'protected children');
        assert.equal(fixture.csrf, 'csrf');
        assert.equal(fixture.removals, 0);
    });
}

test('confirmed profile 401 clears metadata and redirects protected routes to login and home to menu', async () => {
    const fixture = await mountSession({ rol: 'MESERO' }, async () => { throw { response: { status: 401 } }; });
    assert.equal(fixture.render().sessionStatus, 'ready');
    assert.equal(fixture.removals, 1);
    assert.match(fixture.staffMarkup(), /data-redirect="\/login"/);
    assert.match(renderToStaticMarkup(createElement(fixture.DefaultHomeRedirect, fixture.render())), /data-redirect="\/menu"/);
});

for (const sessionStatus of ['loading', 'unavailable']) {
    for (const path of ['/menu', '/producto/42', '/login']) {
        test(`${path} renders immediately while session is ${sessionStatus}`, async () => {
            const fixture = await mountSession(null, () => new Promise(() => {}));
            const stub = () => createElement('span', null, 'public content');
            const { App } = await evaluateJsx(new URL('../App.jsx', import.meta.url), ['App'], {
                Router: ({ children }) => createElement(MemoryRouter, { initialEntries: [path] }, children),
                Routes, Route, Outlet, useLocation, Suspense, Navigate: fixture.Navigate,
                lazy: () => stub, useTheme: () => {}, useViewMode: () => {},
                useSessionVerification: () => ({ sessionStatus, retrySession: () => {} }),
                getUserInfo: fixture.storage.getUserInfo,
                StaffRoute: fixture.StaffRoute, DefaultHomeRedirect: fixture.DefaultHomeRedirect,
                PageSkeleton: fixture.PageSkeleton,
                Header: () => null, BottomTabBar: () => null, AdminLayout: () => null,
                FormLogin: stub, MenuPublico: stub, ProductoDetalle: stub,
            });
            const markup = renderToStaticMarkup(createElement(App));
            assert.match(markup, /public content/);
            assert.doesNotMatch(markup, /Reintentar|loading|data-redirect/);
        });
    }
}
