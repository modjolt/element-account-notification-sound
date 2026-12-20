// A tiny stand-in for a Matrix homeserver, only for these checks: one user, one room, account data,
// media upload and download, and a way to deliver a message. It also serves the built Element app.
// Everything stays on 127.0.0.1; nothing here talks to the internet.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

export async function startFakeHomeserver({ appDir, accountData = {} }) {
    const USER = "@alice:localhost";
    const ROOM = "!team:localhost";
    const state = {
        accountData: { ...accountData }, // type -> content
        roomAccountData: {},
        media: new Map(), // id -> { type, body }
        requests: [], // "METHOD path" of every homeserver request
        puts: [], // { type, content } account data writes
        pendingTimeline: [],
        batch: 1,
        waiters: [],
        deviceKeys: null,
        crossSigning: {},
    };
    const json = (res, code, body) => {
        res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" });
        res.end(JSON.stringify(body));
    };
    const readBody = (req) => new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });
    const wake = () => { const w = state.waiters.splice(0); w.forEach((f) => f()); };
    const member = (u, name) => ({ type: "m.room.member", state_key: u, sender: u, content: { membership: "join", displayname: name }, event_id: "$m" + name, origin_server_ts: 1 });
    const roomState = () => [
        { type: "m.room.create", state_key: "", sender: "@bob:localhost", content: { room_version: "10", creator: "@bob:localhost" }, event_id: "$create", origin_server_ts: 1 },
        member("@bob:localhost", "Bob"),
        member(USER, "Alice"),
        { type: "m.room.name", state_key: "", sender: "@bob:localhost", content: { name: "Team" }, event_id: "$name", origin_server_ts: 1 },
        { type: "m.room.power_levels", state_key: "", sender: "@bob:localhost", content: { users: { "@bob:localhost": 100 } }, event_id: "$pl", origin_server_ts: 1 },
    ];
    const pushRules = {
        global: {
            override: [{ rule_id: ".m.rule.master", default: true, enabled: false, conditions: [], actions: [] }], content: [], room: [], sender: [],
            underride: [{ rule_id: ".m.rule.message", default: true, enabled: true, conditions: [{ kind: "event_match", key: "type", pattern: "m.room.message" }], actions: ["notify", { set_tweak: "sound", value: "default" }] }],
        },
    };
    const sync = (initial) => {
        const out = { next_batch: "s" + state.batch, account_data: { events: [] }, rooms: { join: {} }, presence: { events: [] }, to_device: { events: [] }, device_one_time_keys_count: { signed_curve25519: 50 }, device_unused_fallback_key_types: ["signed_curve25519"] };
        if (initial) {
            out.account_data.events = Object.entries(state.accountData).map(([type, content]) => ({ type, content }));
            out.account_data.events.push({ type: "m.push_rules", content: pushRules });
            out.rooms.join[ROOM] = { state: { events: roomState() }, timeline: { events: [], limited: false, prev_batch: "p0" }, account_data: { events: Object.entries(state.roomAccountData).map(([type, content]) => ({ type, content })) }, ephemeral: { events: [] }, unread_notifications: { notification_count: 0, highlight_count: 0 }, summary: { "m.joined_member_count": 2, "m.heroes": ["@bob:localhost"] } };
        } else {
            out.account_data.events = state.changed.map((type) => ({ type, content: state.accountData[type] }));
            if (state.pendingTimeline.length) out.rooms.join[ROOM] = { timeline: { events: state.pendingTimeline.splice(0), limited: false }, unread_notifications: { notification_count: 1, highlight_count: 0 } };
        }
        state.changed = [];
        state.batch++;
        return out;
    };
    state.changed = [];
    let port;
    const server = http.createServer(async (req, res) => {
        const url = new URL(req.url, "http://x");
        const p = decodeURIComponent(url.pathname);
        if (req.method === "OPTIONS") return json(res, 200, {});
        if (/^\/config(\.[^/]+)?\.json$/.test(p)) {
            // Element's config: this server is the homeserver, and nothing reaches the internet
            return json(res, 200, { default_server_config: { "m.homeserver": { base_url: `http://127.0.0.1:${port}`, server_name: "localhost" } }, disable_custom_urls: true, disable_guests: true, brand: "Element", show_labs_settings: false, setting_defaults: { "UIFeature.registration": false, "UIFeature.passwordReset": false }, element_call: { use_exclusively: false }, map_style_url: "", privacy_policy_url: "", bug_report_endpoint_url: null, posthog: null, embedded_pages: { login_for_welcome: true } });
        }
        if (!p.startsWith("/_matrix") && !p.startsWith("/.well-known")) {
            // the app
            let f = path.join(appDir, p === "/" ? "index.html" : p);
            if (!f.startsWith(appDir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(appDir, "index.html");
            const ext = path.extname(f);
            const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".png": "image/png" };
            state.requests.push("APP " + p);
            res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
            return fs.createReadStream(f).pipe(res);
        }
        state.requests.push(req.method + " " + p);
        const body = ["POST", "PUT"].includes(req.method) ? await readBody(req) : null;
        if (p === "/_matrix/client/versions") return json(res, 200, { versions: ["r0.6.1", "v1.1", "v1.2", "v1.3", "v1.4", "v1.5", "v1.6", "v1.7", "v1.8", "v1.9", "v1.10", "v1.11", "v1.12"], unstable_features: {} });
        if (p.endsWith("/login") && req.method === "GET") return json(res, 200, { flows: [{ type: "m.login.password" }] });
        if (p.endsWith("/login")) return json(res, 200, { user_id: USER, access_token: "token-alice", device_id: "CHECKDEVICE", home_server: "localhost" });
        if (p.endsWith("/account/whoami")) return json(res, 200, { user_id: USER, device_id: "CHECKDEVICE" });
        if (p.endsWith("/capabilities")) return json(res, 200, { capabilities: {} });
        if (p.endsWith("/pushrules/")) return json(res, 200, pushRules);
        if (/\/user\/[^/]+\/filter$/.test(p)) return json(res, 200, { filter_id: "f1" });
        if (/\/user\/[^/]+\/filter\//.test(p)) return json(res, 200, {});
        if (p.endsWith("/sync")) {
            const initial = !url.searchParams.get("since");
            if (!initial && !state.pendingTimeline.length && !state.changed.length) {
                const t = Math.min(Number(url.searchParams.get("timeout") || 0), 5000);
                await new Promise((r) => { const timer = setTimeout(r, t); state.waiters.push(() => { clearTimeout(timer); r(); }); });
            }
            return json(res, 200, sync(initial));
        }
        let m = p.match(/\/user\/[^/]+\/rooms\/([^/]+)\/account_data\/(.+)$/);
        if (m) { if (req.method === "PUT") { state.roomAccountData[m[2]] = JSON.parse(body); return json(res, 200, {}); } return state.roomAccountData[m[2]] ? json(res, 200, state.roomAccountData[m[2]]) : json(res, 404, { errcode: "M_NOT_FOUND" }); }
        m = p.match(/\/user\/[^/]+\/account_data\/(.+)$/);
        if (m) {
            if (req.method === "PUT") { const content = JSON.parse(body); state.accountData[m[1]] = content; state.puts.push({ type: m[1], content }); state.changed.push(m[1]); wake(); return json(res, 200, {}); }
            return state.accountData[m[1]] ? json(res, 200, state.accountData[m[1]]) : json(res, 404, { errcode: "M_NOT_FOUND", error: "not found" });
        }
        if (/\/profile\//.test(p)) return json(res, 200, { displayname: "Alice" });
        if (p.endsWith("/media/config")) return json(res, 200, { "m.upload.size": 50 * 1024 * 1024 });
        if (/\/media\/v3\/upload$/.test(p)) { const id = "sound" + (state.media.size + 1); state.media.set(id, { type: req.headers["content-type"], body }); return json(res, 200, { content_uri: "mxc://localhost/" + id }); }
        m = p.match(/\/media\/(?:v3|r0)?\/?download\/localhost\/([^/]+)/) || p.match(/\/v1\/media\/download\/localhost\/([^/]+)/);
        if (m && state.media.has(m[1])) { const f = state.media.get(m[1]); res.writeHead(200, { "content-type": f.type || "application/octet-stream", "access-control-allow-origin": "*" }); return res.end(f.body); }
        if (p.endsWith("/keys/upload")) {
            const b = JSON.parse(body || "{}");
            if (b.device_keys) state.deviceKeys = b.device_keys;
            return json(res, 200, { one_time_key_counts: { signed_curve25519: 50 } });
        }
        if (p.endsWith("/keys/device_signing/upload")) { Object.assign(state.crossSigning, JSON.parse(body || "{}")); return json(res, 200, {}); }
        if (p.endsWith("/keys/query")) {
            const cs = state.crossSigning;
            return json(res, 200, {
                device_keys: { [USER]: state.deviceKeys ? { CHECKDEVICE: state.deviceKeys } : {}, "@bob:localhost": {} },
                master_keys: cs.master_key ? { [USER]: cs.master_key } : {},
                self_signing_keys: cs.self_signing_key ? { [USER]: cs.self_signing_key } : {},
                user_signing_keys: cs.user_signing_key ? { [USER]: cs.user_signing_key } : {},
                failures: {},
            });
        }
        if (p.endsWith("/keys/claim")) return json(res, 200, { one_time_keys: {}, failures: {} });
        if (p.endsWith("/keys/signatures/upload")) return json(res, 200, { failures: {} });
        if (p.endsWith("/room_keys/version") && req.method === "GET") return json(res, 404, { errcode: "M_NOT_FOUND", error: "No backup" });
        if (p.endsWith("/room_keys/version")) return json(res, 200, { version: "1" });
        if (/\/rooms\/[^/]+\/members$/.test(p)) return json(res, 200, { chunk: roomState().filter((e) => e.type === "m.room.member") });
        if (/\/rooms\/[^/]+\/messages$/.test(p)) return json(res, 200, { chunk: [], start: "p0" });
        if (p.endsWith("/devices")) return json(res, 200, { devices: [{ device_id: "CHECKDEVICE", display_name: "Check" }] });
        if (p.endsWith("/pushers")) return json(res, 200, { pushers: [] });
        if (p.endsWith("/account/3pid")) return json(res, 200, { threepids: [] });
        if (p.endsWith("/thirdparty/protocols")) return json(res, 200, {});
        if (p.endsWith("/voip/turnServer")) return json(res, 200, {});
        if (p.endsWith("/joined_rooms")) return json(res, 200, { joined_rooms: [ROOM] });
        if (req.method === "GET") return json(res, 404, { errcode: "M_UNRECOGNIZED", error: "not in the fake homeserver" });
        return json(res, 200, {});
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    port = server.address().port;
    return {
        port, USER, ROOM, state,
        url: `http://127.0.0.1:${port}`,
        /** a message from Bob in the room, delivered on the next sync */
        deliverMessage(text) {
            state.pendingTimeline.push({ type: "m.room.message", sender: "@bob:localhost", content: { msgtype: "m.text", body: text }, event_id: "$msg" + Date.now() + Math.random(), origin_server_ts: Date.now(), unsigned: { age: 1 } });
            wake();
        },
        close: () => server.close(),
    };
}
