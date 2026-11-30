"""VPDK BONUS («Колонія») — API для Render (FastAPI + MongoDB).

• Вхід через пошту й пароль. Акаунти — у колекції `users` (та сама, що в попередній версії VPDK Bonus:
  поля id / email / password_hash (bcrypt) / name / role / approved), тож старі паролі працюють.
• Реєстрація: заявка чекає підтвердження адміна (як і раніше); з кодом запрошення INVITE_CODE — одразу.
• Сесії — випадковий токен (у базі лише SHA-256), 30 днів, ковзні. Колекція `koloniya_sessions`.
• Прогрес гри кожного акаунта — стиснутий JSON з версією (захист від перезапису з двох пристроїв),
  колекція `koloniya_states`.
• Адмін (role = admin або пошта з ADMIN_EMAIL / ADMIN_EMAILS): список акаунтів, підтвердження заявок,
  тимчасовий пароль, блокування, права адміна, видалення.

Змінні середовища (Render → Environment): MONGO_URL, DB_NAME, CORS_ORIGINS, ADMIN_EMAIL, ADMIN_PASSWORD,
необовʼязково: ADMIN_EMAILS, INVITE_CODE, REGISTRATION_APPROVAL (true/false), SESSION_DAYS.
Старт: uvicorn server:app --host 0.0.0.0 --port $PORT   (папка backend/)
"""
from pathlib import Path

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import time
import uuid
import zlib
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import bcrypt
from bson import Binary
from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse, PlainTextResponse, Response
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.gzip import GZipMiddleware

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("koloniya-api")


# ────────────────────────────────────────────────────────────────────────
# Налаштування
# ────────────────────────────────────────────────────────────────────────
def env(*names, default=""):
    for n in names:
        v = os.environ.get(n)
        if v is not None and v.strip():
            return v.strip()
    return default


def env_list(*names):
    out = []
    for n in names:
        out += [s.strip() for s in os.environ.get(n, "").split(",") if s.strip()]
    return out


def env_bool(name, default):
    v = os.environ.get(name)
    return default if v is None or not v.strip() else v.strip().lower() in {"1", "true", "yes", "on"}


MONGO_URL = env("MONGO_URL", "MONGODB_URI")
DB_NAME = env("DB_NAME", "MONGODB_DB", default="koloniya")
ADMIN_EMAILS = {e.lower() for e in env_list("ADMIN_EMAIL", "ADMIN_EMAILS")}
ADMIN_EMAIL = env("ADMIN_EMAIL").lower()
ADMIN_PASSWORD = env("ADMIN_PASSWORD")
INVITE_CODE = env("INVITE_CODE")
REGISTRATION_APPROVAL = env_bool("REGISTRATION_APPROVAL", True)
SESSION_DAYS = int(env("SESSION_DAYS", default="30"))
CORS_ORIGINS = [o.rstrip("/") for o in env_list("CORS_ORIGINS")] or ["*"]
MAX_STATE_BYTES = 4 * 1024 * 1024
MAX_BODY = 64 * 1024

if not MONGO_URL:
    raise SystemExit("Не задано MONGO_URL — рядок підключення MongoDB (Render → Environment).")

client = AsyncIOMotorClient(MONGO_URL, serverSelectionTimeoutMS=15000, appname="koloniya-api")
db = client[DB_NAME]
users = db.users
sessions = db.koloniya_sessions
states = db.koloniya_states


# ────────────────────────────────────────────────────────────────────────
# Допоміжне
# ────────────────────────────────────────────────────────────────────────
def now() -> datetime:
    return datetime.now(timezone.utc)


def now_iso() -> str:
    return now().isoformat()


def iso(v):
    if isinstance(v, datetime):
        return (v if v.tzinfo else v.replace(tzinfo=timezone.utc)).isoformat()
    return v or None


def fail(status: int, error: str, message: str, **extra) -> JSONResponse:
    return JSONResponse({"error": error, "message": message, **extra}, status_code=status)


EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


def norm_email(v) -> str:
    return str(v or "").strip().lower()


def email_ok(e: str) -> bool:
    return len(e) <= 254 and bool(EMAIL_RE.match(e))


def clean_name(v) -> str:
    s = re.sub(r"[\x00-\x1f\x7f<>]", "", str(v or ""))
    return re.sub(r"\s+", " ", s).strip()


def password_problem(p) -> str | None:
    if not isinstance(p, str) or len(p) < 8:
        return "Пароль — щонайменше 8 символів"
    if len(p.encode("utf-8")) > 72:
        return "Пароль задовгий (до 72 байт: ~70 латинських або ~36 кириличних символів)"
    return None


def sha256(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def safe_equal(a, b) -> bool:
    return hmac.compare_digest(sha256(str(a)), sha256(str(b)))


async def hash_password(pw: str) -> str:
    return (await asyncio.to_thread(bcrypt.hashpw, pw.encode("utf-8"), bcrypt.gensalt())).decode()


def _check(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


async def verify_password(pw, hashed) -> bool:
    return await asyncio.to_thread(_check, pw if isinstance(pw, str) else "", hashed or DUMMY_HASH)


# Для неіснуючої пошти теж рахуємо bcrypt — щоб за часом відповіді не вгадати, чи є акаунт
DUMMY_HASH = bcrypt.hashpw(secrets.token_hex(8).encode(), bcrypt.gensalt()).decode()


def temp_password() -> str:
    abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    s = "".join(secrets.choice(abc) for _ in range(12))
    return f"{s[:4]}-{s[4:8]}-{s[8:]}"


def is_admin(u: dict) -> bool:
    return u.get("role") == "admin"


def public_user(u: dict) -> dict:
    return {
        "id": u["id"],
        "email": u.get("email", ""),
        "name": u.get("name") or u.get("email", ""),
        "role": "admin" if is_admin(u) else "user",
        "mustChange": bool(u.get("must_change")),
        "createdAt": iso(u.get("created_at")),
    }


def blocked_reason(u: dict) -> tuple[str, str] | None:
    if u.get("disabled"):
        return "disabled", "Акаунт заблоковано. Зверніться до адміністратора."
    if u.get("approved") is False:
        return "pending", "Акаунт ще не підтвердив адміністратор. Спробуйте пізніше."
    return None


async def read_json(request: Request, limit: int = MAX_BODY):
    """JSON-тіло; підтримує gzip (гра стискає прогрес). Ліміт — на розпакований розмір."""
    if int(request.headers.get("content-length") or 0) > limit + 1024:
        raise ValueError("too_big")
    raw = await request.body()
    if request.headers.get("content-encoding", "").lower() == "gzip":
        d = zlib.decompressobj(16 + zlib.MAX_WBITS)
        try:
            raw = d.decompress(raw, limit + 1)
        except zlib.error:
            raise ValueError("bad_json")
        if d.unconsumed_tail:
            raise ValueError("too_big")
    if len(raw) > limit:
        raise ValueError("too_big")
    try:
        return json.loads(raw or b"null")
    except (ValueError, UnicodeDecodeError):
        raise ValueError("bad_json")


def body_error(e: ValueError) -> JSONResponse:
    if str(e) == "too_big":
        return fail(413, "too_big", "Завеликий запит")
    return fail(400, "bad_json", "Некоректний запит")


# ── Обмеження спроб (у памʼяті; на Render — один екземпляр) ──
_hits: dict[str, list] = {}


def allow(key: str, limit: int, window: float) -> bool:
    t = time.monotonic()
    h = _hits.get(key)
    if not h or h[1] < t:
        h = [0, t + window]
        _hits[key] = h
    h[0] += 1
    if len(_hits) > 20000:
        for k in [k for k, v in _hits.items() if v[1] < t]:
            _hits.pop(k, None)
    return h[0] <= limit


def too_many(key: str) -> JSONResponse:
    h = _hits.get(key)
    wait = max(1, int(h[1] - time.monotonic())) if h else 60
    r = fail(429, "too_many", "Забагато спроб. Спробуйте за кілька хвилин.")
    r.headers["Retry-After"] = str(wait)
    return r


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() if fwd else (request.client.host if request.client else "?")


# ── Сесії ──
async def create_session(u: dict, request: Request) -> str:
    token = secrets.token_urlsafe(32)
    t = now()
    await sessions.insert_one({
        "token_hash": sha256(token), "user_id": u["id"], "created_at": t, "seen_at": t,
        "expires_at": t + timedelta(days=SESSION_DAYS), "ua": request.headers.get("user-agent", "")[:200],
    })
    return token


BEARER = re.compile(r"^Bearer\s+([A-Za-z0-9_-]{20,100})$")


async def current(request: Request):
    """→ (user, session) або JSONResponse 401."""
    m = BEARER.match(request.headers.get("authorization", ""))
    if not m:
        return fail(401, "unauthorized", "Потрібно увійти")
    t = now()
    s = await sessions.find_one({"token_hash": sha256(m.group(1)), "expires_at": {"$gt": t}})
    u = s and await users.find_one({"id": s["user_id"]}, {"_id": 0})
    if not u or blocked_reason(u):
        return fail(401, "unauthorized", "Сесія завершилась — увійдіть ще раз")
    seen = s["seen_at"] if s["seen_at"].tzinfo else s["seen_at"].replace(tzinfo=timezone.utc)
    if t - seen > timedelta(days=1):  # ковзний термін: активна людина не вилітає
        await sessions.update_one({"_id": s["_id"]}, {"$set": {"seen_at": t, "expires_at": t + timedelta(days=SESSION_DAYS)}})
    return u, s


# ────────────────────────────────────────────────────────────────────────
# Старт: індекси, адмін за ADMIN_EMAIL / ADMIN_PASSWORD
# ────────────────────────────────────────────────────────────────────────
def new_user_doc(email: str, name: str, password_hash: str, approved: bool, role: str = "employee") -> dict:
    parts = name.split(" ")
    first, last = parts[0], " ".join(parts[1:])
    # Поля сумісні з попередньою версією VPDK Bonus (на випадок повернення до неї)
    return {
        "id": str(uuid.uuid4()), "email": email, "password_hash": password_hash, "auth_version": 0,
        "name": name, "first_name": first, "last_name": last, "role": role,
        "department": "", "position": "Оператор",
        "avatar_initials": ((first[:1] + last[:1]) or name[:2]).upper(), "avatar_color": "#FFB800", "avatar_url": None,
        "balance": 0, "total_earned": 0, "total_xp": 0, "streak": 0, "last_active_date": None,
        "team_id": None, "is_team_leader": False, "approved": approved, "created_at": now_iso(),
        "must_change": False, "disabled": False, "last_login_at": None,
    }


async def startup():
    await client.admin.command("ping")
    try:
        await users.create_index("email")
        await users.create_index("id")
    except Exception as e:  # у старій базі вже можуть бути індекси з іншими опціями — це не страшно
        log.info("users indexes: %s", e)
    await sessions.create_index("token_hash", unique=True)
    await sessions.create_index("user_id")
    await sessions.create_index("expires_at", expireAfterSeconds=0)
    if ADMIN_EMAIL and ADMIN_PASSWORD and email_ok(ADMIN_EMAIL) and not await users.find_one({"email": ADMIN_EMAIL}):
        doc = new_user_doc(ADMIN_EMAIL, "Адміністратор", await hash_password(ADMIN_PASSWORD), True, "admin")
        await users.insert_one(doc)
        log.info("Створено акаунт адміністратора %s", ADMIN_EMAIL)
    log.info("VPDK BONUS API готовий · база %s", DB_NAME)


@asynccontextmanager
async def lifespan(app_):
    try:
        await startup()
    except Exception as e:
        log.error("Не вдалося підключитися до MongoDB (%s). Перевірте MONGO_URL і Network Access в Atlas (0.0.0.0/0).", e)
        raise
    yield
    client.close()


app = FastAPI(title="VPDK BONUS API", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
api = APIRouter(prefix="/api")


@app.middleware("http")
async def security_headers(request: Request, call_next):
    try:
        resp = await call_next(request)
    except Exception:  # помилка всередині — відповідаємо JSON (з CORS-заголовками, щоб браузер показав текст)
        log.exception("API error %s %s", request.method, request.url.path)
        resp = fail(500, "server", "Помилка сервера. Спробуйте ще раз.")
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["X-Frame-Options"] = "DENY"
    if request.url.path.startswith("/api"):
        resp.headers["Cache-Control"] = "no-store"
    return resp


# ────────────────────────────────────────────────────────────────────────
# Службове
# ────────────────────────────────────────────────────────────────────────
@app.get("/", include_in_schema=False)
async def root():
    return PlainTextResponse("VPDK BONUS API працює. Перевірка: /api/health")


@api.get("/health")
async def health():
    return {"ok": True, "status": "ok", "invite": bool(INVITE_CODE), "approval": REGISTRATION_APPROVAL, "time": now_iso()}


# ────────────────────────────────────────────────────────────────────────
# Акаунт
# ────────────────────────────────────────────────────────────────────────
@api.post("/auth/register")
async def register(request: Request):
    ip_key = "reg:" + client_ip(request)
    if not allow(ip_key, 10, 3600):
        return too_many(ip_key)
    try:
        b = await read_json(request) or {}
    except ValueError as e:
        return body_error(e)
    email, name, password = norm_email(b.get("email")), clean_name(b.get("name")), b.get("password")
    if not email_ok(email):
        return fail(400, "bad_email", "Перевірте адресу пошти", field="email")
    if not 2 <= len(name) <= 60:
        return fail(400, "bad_name", "Вкажіть імʼя та прізвище (2–60 символів)", field="name")
    pp = password_problem(password)
    if pp:
        return fail(400, "bad_password", pp, field="password")
    invite = str(b.get("invite") or "").strip()
    if INVITE_CODE and invite and not safe_equal(invite, INVITE_CODE):
        return fail(403, "bad_invite", "Невірний код запрошення — спитайте його в керівника", field="invite")
    if await users.find_one({"email": email}, {"_id": 1}):
        return fail(409, "email_taken", "Ця пошта вже зареєстрована — увійдіть", field="email")
    admin = email in ADMIN_EMAILS
    approved = admin or not REGISTRATION_APPROVAL or bool(INVITE_CODE and invite)
    doc = new_user_doc(email, name, await hash_password(password), approved, "admin" if admin else "employee")
    try:
        await users.insert_one(doc)
    except DuplicateKeyError:
        return fail(409, "email_taken", "Ця пошта вже зареєстрована — увійдіть", field="email")
    if not approved:
        return JSONResponse({"pending": True, "message": "Заявку надіслано. Увійти можна, щойно адміністратор підтвердить акаунт."}, status_code=202)
    doc["last_login_at"] = now_iso()
    await users.update_one({"id": doc["id"]}, {"$set": {"last_login_at": doc["last_login_at"]}})
    return JSONResponse({"token": await create_session(doc, request), "user": public_user(doc)}, status_code=201)


@api.post("/auth/login")
async def login(request: Request):
    try:
        b = await read_json(request) or {}
    except ValueError as e:
        return body_error(e)
    email = norm_email(b.get("email"))
    ip_key, em_key = "login-ip:" + client_ip(request), "login:" + email
    if not allow(ip_key, 40, 900):
        return too_many(ip_key)
    if not allow(em_key, 10, 900):
        return too_many(em_key)
    u = await users.find_one({"email": email}, {"_id": 0}) if email_ok(email) else None
    ok = await verify_password(b.get("password"), u.get("password_hash") if u else None)
    if not u or not ok:
        return fail(401, "bad_credentials", "Невірна пошта або пароль")
    br = blocked_reason(u)
    if br:
        return fail(403, br[0], br[1])
    upd = {"last_login_at": now_iso()}
    if not u.get("id"):  # дуже старі записи без id
        upd["id"] = u["id"] = str(uuid.uuid4())
    if email in ADMIN_EMAILS and not is_admin(u):
        upd["role"] = u["role"] = "admin"
    await users.update_one({"email": email}, {"$set": upd})
    return {"token": await create_session(u, request), "user": public_user(u)}


@api.get("/auth/me")
async def me(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    return {"user": public_user(r[0])}


@api.post("/auth/logout")
async def logout(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    await sessions.delete_one({"_id": r[1]["_id"]})
    return Response(status_code=204)


@api.post("/auth/password")
async def change_password(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    u, s = r
    key = "pass:" + u["id"]
    if not allow(key, 10, 900):
        return too_many(key)
    try:
        b = await read_json(request) or {}
    except ValueError as e:
        return body_error(e)
    if not await verify_password(b.get("current"), u.get("password_hash")):
        return fail(400, "bad_current", "Поточний пароль невірний", field="current")
    pp = password_problem(b.get("next"))
    if pp:
        return fail(400, "bad_password", pp, field="next")
    if b.get("next") == b.get("current"):
        return fail(400, "same_password", "Новий пароль має відрізнятися від поточного", field="next")
    await users.update_one({"id": u["id"]}, {"$set": {"password_hash": await hash_password(b["next"]), "must_change": False}, "$inc": {"auth_version": 1}})
    await sessions.delete_many({"user_id": u["id"], "_id": {"$ne": s["_id"]}})
    u["must_change"] = False
    return {"ok": True, "user": public_user(u)}


# ────────────────────────────────────────────────────────────────────────
# Прогрес гри
#   GET  /api/state         → {version, updatedAt, data}   (data: null — ще не зберігали)
#   GET  /api/state?meta=1  → {version, updatedAt}
#   PUT  /api/state  {version, data, force?} → {version, updatedAt} | 409, якщо на сервері новіша версія
#   DELETE /api/state       → почати з нуля
# ────────────────────────────────────────────────────────────────────────
@api.get("/state")
async def get_state(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    uid = r[0]["id"]
    meta = "meta" in request.query_params
    doc = await states.find_one({"_id": uid}, {"version": 1, "updated_at": 1} if meta else None)
    if not doc:
        return {"version": 0, "updatedAt": None} if meta else {"version": 0, "updatedAt": None, "data": None}
    if meta:
        return {"version": doc["version"], "updatedAt": iso(doc.get("updated_at"))}
    text = zlib.decompress(bytes(doc["blob"]), 16 + zlib.MAX_WBITS).decode("utf-8")
    body = '{"version":%d,"updatedAt":%s,"data":%s}' % (doc["version"], json.dumps(iso(doc.get("updated_at"))), text)
    return Response(content=body, media_type="application/json")


@api.put("/state")
async def put_state(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    uid = r[0]["id"]
    try:
        b = await read_json(request, MAX_STATE_BYTES + 1024)
    except ValueError as e:
        return body_error(e)
    data = b.get("data") if isinstance(b, dict) else None
    if not isinstance(data, dict):
        return fail(400, "bad_state", "Немає даних гри")
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    raw = text.encode("utf-8")
    if len(raw) > MAX_STATE_BYTES:
        return fail(413, "too_big", "Завеликий обсяг прогресу")
    z = zlib.compressobj(6, zlib.DEFLATED, 16 + zlib.MAX_WBITS)
    blob = Binary(z.compress(raw) + z.flush())
    t = now()
    fields = {"blob": blob, "bytes": len(raw), "updated_at": t}
    if b.get("force") is True:
        d = await states.find_one_and_update({"_id": uid}, {"$set": fields, "$inc": {"version": 1}}, upsert=True,
                                             return_document=ReturnDocument.AFTER, projection={"version": 1})
        return {"version": d["version"], "updatedAt": iso(t)}
    base = b.get("version")
    base = base if isinstance(base, int) and not isinstance(base, bool) and base >= 0 else -1
    if base == 0:
        try:
            await states.insert_one({"_id": uid, "version": 1, **fields})
            return {"version": 1, "updatedAt": iso(t)}
        except DuplicateKeyError:
            pass
    elif base > 0:
        d = await states.find_one_and_update({"_id": uid, "version": base}, {"$set": fields, "$inc": {"version": 1}},
                                             return_document=ReturnDocument.AFTER, projection={"version": 1})
        if d:
            return {"version": d["version"], "updatedAt": iso(t)}
    cur = await states.find_one({"_id": uid}, {"version": 1, "updated_at": 1})
    return fail(409, "conflict", "Прогрес змінено на іншому пристрої",
                version=cur["version"] if cur else 0, updatedAt=iso(cur.get("updated_at")) if cur else None)


@api.delete("/state")
async def delete_state(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    await states.delete_one({"_id": r[0]["id"]})
    return Response(status_code=204)


# ────────────────────────────────────────────────────────────────────────
# Адмін: акаунти
# ────────────────────────────────────────────────────────────────────────
async def current_admin(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    if not is_admin(r[0]):
        return fail(403, "forbidden", "Лише для адміністратора")
    return r


def admin_view(u: dict, st: dict | None) -> dict:
    return {
        **public_user(u),
        "disabled": bool(u.get("disabled")),
        "pending": u.get("approved") is False,
        "lastLoginAt": iso(u.get("last_login_at")) or u.get("last_active_date"),
        "savedAt": iso(st.get("updated_at")) if st else None,
        "bytes": st.get("bytes", 0) if st else 0,
    }


@api.get("/admin/users")
async def admin_users(request: Request):
    r = await current_admin(request)
    if isinstance(r, Response):
        return r
    proj = {"_id": 0, "id": 1, "email": 1, "name": 1, "role": 1, "approved": 1, "disabled": 1, "must_change": 1,
            "created_at": 1, "last_login_at": 1, "last_active_date": 1}
    us = [u async for u in users.find({"id": {"$exists": True}}, proj)]
    st = {s["_id"]: s async for s in states.find({}, {"version": 1, "updated_at": 1, "bytes": 1})}
    # Спершу заявки, що чекають підтвердження, далі — за датою реєстрації
    us.sort(key=lambda u: (u.get("approved") is not False, str(u.get("created_at") or "")))
    return {"users": [admin_view(u, st.get(u["id"])) for u in us]}


async def target(user_id: str):
    return await users.find_one({"id": str(user_id)[:64]}, {"_id": 0})


@api.post("/admin/users/{user_id}/reset-password")
async def admin_reset_password(user_id: str, request: Request):
    r = await current_admin(request)
    if isinstance(r, Response):
        return r
    u = await target(user_id)
    if not u:
        return fail(404, "not_found", "Акаунт не знайдено")
    pw = temp_password()
    await users.update_one({"id": u["id"]}, {"$set": {"password_hash": await hash_password(pw), "must_change": True}, "$inc": {"auth_version": 1}})
    await sessions.delete_many({"user_id": u["id"]})
    return {"password": pw}


@api.patch("/admin/users/{user_id}")
async def admin_update(user_id: str, request: Request):
    r = await current_admin(request)
    if isinstance(r, Response):
        return r
    try:
        b = await read_json(request) or {}
    except ValueError as e:
        return body_error(e)
    u = await target(user_id)
    if not u:
        return fail(404, "not_found", "Акаунт не знайдено")
    upd = {}
    if isinstance(b.get("disabled"), bool):
        upd["disabled"] = b["disabled"]
    if b.get("approved") is True:
        upd["approved"] = True
    if b.get("role") in ("admin", "user"):
        upd["role"] = "admin" if b["role"] == "admin" else "employee"
    if not upd:
        return fail(400, "nothing", "Нічого змінювати")
    if u["id"] == r[0]["id"] and ("disabled" in upd or "role" in upd):
        return fail(400, "self", "Свій акаунт так змінити не можна")
    d = await users.find_one_and_update({"id": u["id"]}, {"$set": upd}, return_document=ReturnDocument.AFTER, projection={"_id": 0, "password_hash": 0})
    if upd.get("disabled"):
        await sessions.delete_many({"user_id": u["id"]})
    return {"user": admin_view(d, None)}


@api.delete("/admin/users/{user_id}")
async def admin_delete(user_id: str, request: Request):
    r = await current_admin(request)
    if isinstance(r, Response):
        return r
    u = await target(user_id)
    if not u:
        return fail(404, "not_found", "Акаунт не знайдено")
    if u["id"] == r[0]["id"]:
        return fail(400, "self", "Свій акаунт видалити не можна")
    await users.delete_one({"id": u["id"]})
    await sessions.delete_many({"user_id": u["id"]})
    await states.delete_one({"_id": u["id"]})
    return Response(status_code=204)


@api.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False)
async def api_404(path: str):
    return fail(404, "not_found", "Немає такого запиту")


app.include_router(api)


# Порядок: CORS — найзовнішній (відповідає на preflight), далі стиснення відповідей
app.add_middleware(GZipMiddleware, minimum_size=1024)
_wild = [o for o in CORS_ORIGINS if "*" in o and o != "*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if "*" in CORS_ORIGINS else [o for o in CORS_ORIGINS if "*" not in o],
    allow_origin_regex="|".join("^" + re.escape(o).replace(r"\*", "[a-z0-9-]+") + "$" for o in _wild) or None,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Content-Encoding"],
    allow_credentials=False,
    max_age=86400,
)
