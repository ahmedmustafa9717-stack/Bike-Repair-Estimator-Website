import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateKeyPairSync,
  createHash,
  randomBytes,
  sign,
} from "node:crypto";
import { isoCBOR } from "@simplewebauthn/server/helpers";
import { handle } from "./netlify/functions/rider.mjs";
import { rider } from "./site-worker.mjs";
const origin = "https://halsted-cycles.netlify.app";
function post(body, headers = {}) {
  return new Request(origin + "/api/rider", {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
test("Hosted rider lists are private and accept only valid repairs", async () => {
  const map = new Map(),
    env = {
      BUCKET: {
        put: (k, v) => map.set(k, v),
        delete: (k) => map.delete(k),
        get: (k) => (map.has(k) ? new Response(map.get(k)) : null),
      },
    };
  const call = (id, action, ids) =>
    rider(
      post(
        { action, ids },
        {
          "oai-authenticated-user-id": id,
          "oai-authenticated-user-email": id + "@example.org",
        },
      ),
      env,
    );
  assert.equal((await call("", "save", ["flat"])).status, 401);
  assert.equal((await call("a", "save", ["bad"])).status, 400);
  await call("a", "save", ["tune", "brakes"]);
  assert.deepEqual((await (await call("b", "me")).json()).ids, []);
  assert.deepEqual((await (await call("a", "me")).json()).ids, [
    "tune",
    "brakes",
  ]);
  await call("a", "save", []);
  assert.equal(map.size, 0);
});
test("Passkey registration, save, logout, sign-in and single-use challenges", async () => {
  const map = new Map();
  let version = 0;
  const store = {
    get: (k) => map.get(k)?.data,
    getWithMetadata: (k) => structuredClone(map.get(k)),
    delete: (k) => map.delete(k),
    setJSON(k, data, opt = {}) {
      if (
        (opt.onlyIfNew && map.has(k)) ||
        (opt.onlyIfMatch && map.get(k)?.etag !== opt.onlyIfMatch)
      )
        return { modified: false };
      map.set(k, { data, etag: String(++version) });
      return { modified: true };
    },
  };
  const call = (action, cookie = "", body = {}) =>
    handle(post({ action, ...body }, { cookie }), store);
  const cookie = (res) => res.headers.getSetCookie()[0].split(";")[0];
  const hash = (data) => createHash("sha256").update(data).digest();
  const b64 = (data) => Buffer.from(data).toString("base64url");
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const { x, y } = publicKey.export({ format: "jwk" });
  const cose = new Map([
    [1, 2],
    [3, -7],
    [-1, 1],
    [-2, Buffer.from(x, "base64url")],
    [-3, Buffer.from(y, "base64url")],
  ]);
  const raw = randomBytes(32),
    id = b64(raw);
  const rp = hash(new URL(origin).hostname);
  async function authenticate(create) {
    const start = await call(create ? "create" : "signin");
    const { challenge } = await start.json();
    const client = Buffer.from(
      JSON.stringify({
        type: create ? "webauthn.create" : "webauthn.get",
        challenge,
        origin,
        crossOrigin: false,
      }),
    );
    const response = { clientDataJSON: b64(client) };
    if (create) {
      const authData = Buffer.concat([
        rp,
        Buffer.from([69, 0, 0, 0, 0]),
        Buffer.alloc(16),
        Buffer.from([0, 32]),
        raw,
        isoCBOR.encode(cose),
      ]);
      response.attestationObject = b64(
        isoCBOR.encode(
          new Map([
            ["fmt", "none"],
            ["attStmt", new Map()],
            ["authData", authData],
          ]),
        ),
      );
    } else {
      const data = Buffer.concat([rp, Buffer.from([5, 0, 0, 0, 1])]);
      response.authenticatorData = b64(data);
      response.signature = b64(
        sign("sha256", Buffer.concat([data, hash(client)]), privateKey),
      );
    }
    const verify = () =>
      call("verify", cookie(start), {
        credential: {
          id,
          rawId: id,
          type: "public-key",
          response,
          clientExtensionResults: {},
        },
      });
    const result = await verify();
    assert.equal(result.status, 200);
    assert.equal((await verify()).status, 401);
    return result;
  }
  const session = cookie(await authenticate(true));
  assert.equal((await call("save", session, { ids: ["flat"] })).status, 200);
  await call("logout", session);
  assert.equal((await call("save", session, { ids: [] })).status, 401);
  assert.deepEqual((await (await authenticate(false)).json()).ids, ["flat"]);
});
