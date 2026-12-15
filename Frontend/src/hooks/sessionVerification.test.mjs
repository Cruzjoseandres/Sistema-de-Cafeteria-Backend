import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement, Suspense } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { createHookHarness, evaluateHook, deferred, settle } from '../../test/hookHarness.mjs';
import { evaluateJsx } from '../../test/evaluateJsx.mjs';

const userA = { id: 1, username: 'A', rol: 'MESERO' };
const userB = { id: 2, username: 'B', rol: 'ADMINISTRADOR' };
const profileA = { userId: 1, username: 'A', rol: 'MESERO', csrf_token: 'csrf-A' };

async function mountAuthRace(t, initialUser = userA, profileRequest = deferred()) {
    const values = new Map();
    let removals = 0;
    const sessionStorage = {
        setItem: (key, value) => values.set(key, value),
        getItem: key => values.get(key) ?? null,
        removeItem: key => { ++removals; values.delete(key); },
    };
    // Evaluate the production module in an isolated browser storage environment.
    const source = readFileSync(new URL('../../utils/TokenUtilities.js', import.meta.url), 'utf8')
        .replace(/export \{/, 'return {');
    const tokens = new Function('sessionStorage', 'localStorage', 'document', source)(
        sessionStorage, { removeItem() {} }, { cookie: '' },
    );
    tokens.saveUserInfo(initialUser);
    tokens.saveCsrfToken(initialUser ? 'csrf-A' : null);
    removals = 0;
    const sessionHarness = createHookHarness();
    const authHarness = createHookHarness();
    const location = { pathname: '/mesero/mesas', href: '/mesero/mesas' };
    const navigations = [];
    const loginRequest = deferred();
    const logoutRequest = deferred();
    const getProfile = () => profileRequest.promise;
    const sessionHook = evaluateHook(new URL('./useSessionVerification.js', import.meta.url), 'useSessionVerification', {
        ...sessionHarness.react, ...tokens, getProfile, window: { location },
        setInterval: () => 1, clearInterval() {},
    });
    const { useAuthentication } = await evaluateJsx(new URL('../../hooks/useAuthentication.jsx', import.meta.url), ['useAuthentication'], {
        ...authHarness.react, ...tokens, getProfile,
        login: () => loginRequest.promise, logout: () => logoutRequest.promise,
        useNavigate: () => path => { navigations.push(path); location.pathname = path; location.href = path; },
    });
    const session = () => sessionHarness.render(sessionHook);
    const auth = () => authHarness.render(useAuthentication);
    session();
    auth();
    t.after(() => { sessionHarness.unmount(); authHarness.unmount(); });
    return { tokens, session, auth, profileRequest, loginRequest, logoutRequest, location, navigations,
        get removals() { return removals; } };
}

for (const caller of ['verification', 'authentication']) {
    for (const scenario of ['logout-success', 'login-401', 'login-success']) {
        test(`${caller}: stale profile ${scenario} cannot mutate the new session`, async t => {
            const fixture = await mountAuthRace(t);
            const pending = caller === 'authentication' ? fixture.auth().fetchUserInfo() : null;
            if (scenario === 'logout-success') {
                const logout = fixture.auth().doLogout();
                fixture.logoutRequest.resolve();
                await logout;
                assert.equal(fixture.location.href, '/login');
            } else {
                const login = fixture.auth().doLogin({ username: 'B', password: 'secret' });
                fixture.loginRequest.resolve({ usuario: userB, csrf_token: 'csrf-B' });
                assert.equal(await login, true);
            }
            const removals = fixture.removals;
            const status = fixture.session().sessionStatus;
            if (scenario === 'login-401') fixture.profileRequest.reject({ response: { status: 401 } });
            else fixture.profileRequest.resolve(profileA);
            await pending;
            await settle();
            assert.equal(fixture.removals, removals, 'stale result must not clear storage');
            assert.equal(fixture.session().sessionStatus, status);
            if (scenario === 'logout-success') {
                assert.equal(fixture.tokens.getUserInfo(), null);
                assert.equal(fixture.tokens.getCsrfToken(), null);
                assert.equal(fixture.auth().userInfo, null);
                assert.deepEqual(fixture.navigations, ['/login']);
            } else {
                assert.deepEqual(fixture.tokens.getUserInfo(), userB);
                assert.equal(fixture.tokens.getCsrfToken(), 'csrf-B');
                assert.deepEqual(fixture.auth().userInfo, { ...userB, persona: undefined });
                assert.deepEqual(fixture.navigations, ['/admin']);
                assert.equal(fixture.location.href, '/admin');
            }
        });
    }
}

for (const action of ['login', 'logout']) {
    test(`${action} invalidates a profile immediately before the auth request completes`, async t => {
        const fixture = await mountAuthRace(t);
        const pendingProfile = fixture.auth().fetchUserInfo();
        const epoch = fixture.tokens.getSessionEpoch();
        const pendingAuth = action === 'login' ? fixture.auth().doLogin({}) : fixture.auth().doLogout();
        assert.ok(fixture.tokens.getSessionEpoch() > epoch);
        fixture.profileRequest.resolve({ ...profileA, username: 'stale', csrf_token: 'stale' });
        await pendingProfile;
        await settle();
        assert.deepEqual(fixture.tokens.getUserInfo(), userA);
        assert.equal(fixture.tokens.getCsrfToken(), 'csrf-A');
        if (action === 'login') fixture.loginRequest.resolve({ usuario: userB, csrf_token: 'csrf-B' });
        else fixture.logoutRequest.resolve();
        await pendingAuth;
        assert.ok(fixture.tokens.getSessionEpoch() > epoch + 1);
    });
}

for (const action of ['login', 'logout']) {
    test(`${action} recovers an unavailable session gate`, async t => {
        const fixture = await mountAuthRace(t, null);
        fixture.profileRequest.reject({ response: { status: 503 } });
        await settle();
        assert.equal(fixture.session().sessionStatus, 'unavailable');
        const pending = action === 'login' ? fixture.auth().doLogin({}) : fixture.auth().doLogout();
        if (action === 'login') fixture.loginRequest.resolve({ usuario: userB, csrf_token: 'csrf-B' });
        else fixture.logoutRequest.resolve();
        await pending;
        assert.equal(fixture.session().sessionStatus, 'ready');
        assert.equal(fixture.tokens.getUserInfo()?.id ?? null, action === 'login' ? 2 : null);
    });
}

test('unmount unsubscribes from session transitions and ignores pending profile completion', async t => {
    const fixture = await mountAuthRace(t);
    // A separate harness checks writes after cleanup using the production hook.
    const harness = createHookHarness();
    const request = deferred();
    const hook = evaluateHook(new URL('./useSessionVerification.js', import.meta.url), 'useSessionVerification', {
        ...harness.react, ...fixture.tokens, getProfile: () => request.promise,
        window: { location: fixture.location }, setInterval: () => 1, clearInterval() {},
    });
    harness.render(hook);
    harness.unmount();
    const writes = harness.writes;
    fixture.tokens.bumpSessionEpoch();
    request.resolve(profileA);
    await settle();
    assert.equal(harness.writes, writes);
});

async function mountSession(initialUser, getProfile, pathname = '/mesero/mesas') {
    const harness = createHookHarness();
    let user = initialUser;
    let removals = 0;
    let csrf;
    const storage = {
        getSessionEpoch: () => 0,
        subscribeSessionEpoch: () => () => {},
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
