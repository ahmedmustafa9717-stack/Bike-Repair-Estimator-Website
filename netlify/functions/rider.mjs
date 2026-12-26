import { getStore } from "@netlify/blobs";
import { randomBytes, createHash } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { repairs } from "../../dist/shop.mjs";

const token = () => randomBytes(32).toString("base64url");
const digest = (value) => createHash("sha256").update(value).digest("hex");
const cookie = (name, value, age) =>
  "__Host-" +
  name +
  "=" +
  value +
  "; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=" +
  age;
const json = (data, status = 200, cookies = []) => {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const value of cookies) headers.append("Set-Cookie", value);
  return Response.json(data, { status, headers });
};
const deny = () => json({ error: "Not authorized" }, 401);
const profile = (record) => json({ signedIn: true, ids: record.ids });

// Passkeys are discoverable. No email, password or biometric data is stored.
export async function handle(req, store) {
  const { origin, hostname } = new URL(req.url);
  if (
    req.method !== "POST" ||
    req.headers.get("origin") !== origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return json({}, 403);
  const raw = await req.text();
  if (raw.length > 32768) return json({}, 413);
  const { action, credential, ids } = JSON.parse(raw);
  const cookies = req.headers.get("cookie") || "";
  const read = (name) =>
    cookies.match(
      new RegExp("(?:^|; *)__Host-" + name + "=([a-zA-Z0-9_-]{43})(?:;|$)"),
    )?.[1];
  const get = (key) => store.get(key, { type: "json" });
  const session = read("session");
  const sessionKey = session && "sessions/" + digest(session);
  if (action === "logout") {
    if (sessionKey) await store.delete(sessionKey);
    return json({ signedIn: false }, 200, [cookie("session", "", 0)]);
  }
  if (action === "me" || action === "save") {
    const login = sessionKey && (await get(sessionKey));
    if (!login || login.expires <= Date.now() || login.origin !== origin)
      return action === "me" ? json({ signedIn: false }) : deny();
    const record = await store.getWithMetadata(login.key, { type: "json" });
    if (!record) return deny();
    if (action === "me") return profile(record.data);
    if (
      !Array.isArray(ids) ||
      ids.length > repairs.length ||
      !ids.every((id) => repairs.some((r) => r.id === id))
    )
      return json({}, 400);
    const value = { ...record.data, ids: [...new Set(ids)] };
    const result = await store.setJSON(login.key, value, {
      onlyIfMatch: record.etag,
    });
    return result.modified ? profile(value) : json({}, 409);
  }
  if (action === "create" || action === "signin") {
    const nonce = token();
    const opts =
      action === "create"
        ? await generateRegistrationOptions({
            rpName: "Halsted Cycles",
            rpID: hostname,
            userName: "Rider " + nonce.slice(0, 6),
            authenticatorSelection: {
              residentKey: "required",
              userVerification: "required",
            },
            attestationType: "none",
          })
        : await generateAuthenticationOptions({
            rpID: hostname,
            userVerification: "required",
          });
    const key = "challenges/" + digest(nonce);
    await store.setJSON(key, {
      action,
      origin,
      challenge: opts.challenge,
      expires: Date.now() + 300000,
    });
    return json(opts, 200, [cookie("challenge", nonce, 300)]);
  }
  const nonce = read("challenge");
  if (
    action !== "verify" ||
    !nonce ||
    !credential?.id ||
    !/^[a-zA-Z0-9_-]+$/.test(credential.id)
  )
    return deny();
  const key = "challenges/" + digest(nonce);
  const state = await store.getWithMetadata(key, { type: "json" });
  if (
    !state ||
    state.data.origin !== origin ||
    state.data.expires <= Date.now()
  )
    return deny();
  const used = await store.setJSON(
    key,
    { expires: 0 },
    { onlyIfMatch: state.etag },
  );
  if (!used.modified) return deny();
  await store.delete(key);
  const params = {
    response: credential,
    expectedOrigin: origin,
    expectedRPID: hostname,
    expectedChallenge: state.data.challenge,
    requireUserVerification: true,
  };
  const account = "riders/" + digest(origin + "|" + credential.id);
  let record;
  if (state.data.action === "create") {
    const registration = await verifyRegistrationResponse(params);
    if (!registration.verified) return deny();
    const c = registration.registrationInfo.credential;
    if (c.id !== credential.id) return deny();
    record = {
      publicKey: Buffer.from(c.publicKey).toString("base64url"),
      counter: c.counter,
      ids: [],
    };
    if (!(await store.setJSON(account, record, { onlyIfNew: true })).modified)
      return deny();
  } else {
    const current = await store.getWithMetadata(account, { type: "json" });
    if (!current) return deny();
    record = current.data;
    const check = await verifyAuthenticationResponse({
      ...params,
      credential: {
        id: credential.id,
        publicKey: new Uint8Array(Buffer.from(record.publicKey, "base64url")),
        counter: record.counter,
      },
    });
    if (!check.verified) return deny();
    record.counter = check.authenticationInfo.newCounter;
    if (
      !(await store.setJSON(account, record, { onlyIfMatch: current.etag }))
        .modified
    )
      return deny();
  }
  const newSession = token(),
    age = 86400 * 7;
  if (sessionKey) await store.delete(sessionKey);
  await store.setJSON("sessions/" + digest(newSession), {
    key: account,
    origin,
    expires: Date.now() + age * 1000,
  });
  return json({ signedIn: true, ids: record.ids }, 200, [
    cookie("session", newSession, age),
    cookie("challenge", "", 0),
  ]);
}
export default async function rider(req) {
  try {
    return await handle(
      req,
      getStore({ name: "riders-v1", consistency: "strong" }),
    );
  } catch {
    return json({ error: "Request failed" }, 400);
  }
}
