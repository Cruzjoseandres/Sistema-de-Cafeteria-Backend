import { readFileSync } from 'node:fs';

// Execute the actual hook source with controlled React primitives and API boundaries.
// Effects, refs, callbacks and state survive renders; no browser or timer races required.
export function evaluateHook(url, name, bindings) {
    const source = readFileSync(url, 'utf8')
        .replace(/^import .*;\r?\n/gm, '')
        .replace(/export (const|function) /g, '$1 ');
    return new Function(...Object.keys(bindings), `${source}\nreturn ${name};`)(...Object.values(bindings));
}

export function createHookHarness() {
    const slots = [];
    let cursor = 0;
    let pendingEffects = [];
    let writes = 0;
    const changed = (previous, next) => !previous || !next || previous.length !== next.length || next.some((value, i) => !Object.is(value, previous[i]));
    const react = {
        useState(initial) {
            const index = cursor++;
            if (!slots[index]) {
                const slot = { value: typeof initial === 'function' ? initial() : initial };
                slot.set = update => { ++writes; slot.value = typeof update === 'function' ? update(slot.value) : update; };
                slots[index] = slot;
            }
            return [slots[index].value, slots[index].set];
        },
        useRef(initial) {
            const index = cursor++;
            slots[index] ??= { current: initial };
            return slots[index];
        },
        useCallback(callback, deps) {
            const index = cursor++;
            if (!slots[index] || changed(slots[index].deps, deps)) slots[index] = { callback, deps };
            return slots[index].callback;
        },
        useEffect(effect, deps) {
            const index = cursor++;
            if (!slots[index] || changed(slots[index].deps, deps)) {
                const previous = slots[index];
                const slot = { deps };
                slots[index] = slot;
                pendingEffects.push(() => { previous?.cleanup?.(); slot.cleanup = effect(); });
            }
        },
    };
    return {
        react,
        get writes() { return writes; },
        render(hook) {
            cursor = 0;
            const result = hook();
            const effects = pendingEffects;
            pendingEffects = [];
            effects.forEach(run => run());
            return result;
        },
        unmount() { slots.forEach(slot => slot?.cleanup?.()); },
    };
}

export function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

export const settle = () => new Promise(resolve => setImmediate(resolve));
