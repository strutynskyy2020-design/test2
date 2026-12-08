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
import calendar
import hashlib
import hmac
import json
import logging
import math
import os
import random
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
reactions = db.koloniya_reactions   # лайки / дизлайки міст: хто кому (бачить лише адмін, гравцям — лише кількість)
visits = db.koloniya_visits         # статистика: скільки разів і як довго людина була в кожному розділі (за місяць)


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
    await reactions.create_index([("season", 1), ("to", 1)])
    await visits.create_index("month")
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


CITY_T = re.compile(r"^[a-z]{2,16}$")


def city_summary(data):
    """Коротке місто з особистого прогресу: назва, ділянки [тип, рівень], найкраща стадія, сезон."""
    c = ((data.get("modules") or {}).get("city")) if isinstance(data, dict) else None
    if not isinstance(c, dict) or not isinstance(c.get("plots"), list):
        return None
    plots = []
    for p in c["plots"][:48]:
        ok = isinstance(p, dict) and CITY_T.match(str(p.get("t") or "")) and isinstance(p.get("l"), int) and 1 <= p["l"] <= 3
        plots.append([p["t"], p["l"]] if ok else None)
    best = c.get("stageBest")
    return {"name": re.sub(r"[\x00-\x1f<>]", "", str(c.get("name") or ""))[:24], "plots": plots,
            "best": best if isinstance(best, int) and 0 <= best <= 3 else 0, "season": str(c.get("seasonKey") or "")[:7], "at": now()}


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
    cs = city_summary(data)
    if cs:
        fields["city"] = cs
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
    if "name" in b:   # ПІБ (як у таблиці Excel) — змінює адмін
        nm = clean_name(b.get("name"))
        if not 2 <= len(nm) <= 60:
            return fail(400, "bad_name", "ПІБ — від 2 до 60 символів", field="name")
        parts = nm.split(" ")
        first, last = parts[0], " ".join(parts[1:])
        upd.update({"name": nm, "first_name": first, "last_name": last, "avatar_initials": ((first[:1] + last[:1]) or nm[:2]).upper()})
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


# ────────────────────────────────────────────────────────────────────────
# Спільний відділ
#   Один спільний стан гри (колекція koloniya_dept, _id 'main') + склад із акаунтів і команд (users, teams).
#   GET  /api/dept           → склад, команди, «я», чи можу я записувати, спільний стан (data)
#   PUT  /api/dept           → лише керівники / адміни / заступники: повний спільний стан з версією (409 — новіша)
#   POST /api/dept/act       → дії операторів, які сервер перевіряє сам: spend, gift, income, request, bid, buy
#   POST /api/admin/dept     → адмін: команда й роль людини у відділі
# ────────────────────────────────────────────────────────────────────────
from zoneinfo import ZoneInfo

dept = db.koloniya_dept
SLOTS = [("sokoly", "ТМ6", "#f59e0b"), ("vovky", "ТМ1", "#38bdf8"), ("vedmedi", "ТМ3", "#22c55e"), ("tyhry", "ТМ7", "#ec4899")]
KINDS = ("operator", "activator", "manager", "admin", "none")   # активатор — оператор, чиї бали з таблиці × 0,65
WRITER_ROLES = ("deputy", "manager", "admin")
try:
    KYIV = ZoneInfo("Europe/Kyiv")
except Exception:  # старі бази часових поясів
    KYIV = ZoneInfo("Europe/Kiev")

PRIZES = {
    "break10": ("☕", "+10 хв до перерви"), "break15": ("🍵", "+15 хв до перерви"), "break20": ("🧃", "+20 хв до перерви"),
    "break30": ("🛋️", "+30 хв до перерви"), "break45": ("🌤️", "+45 хв до перерви"), "break60": ("🏝️", "+60 хв до перерви"),
    "exchange": ("🤝", "Обмін досвідом з іншим оператором"), "fixed_dayoff": ("📅", "Місяць без змін вихідного дня"),
    "no_late": ("🌙", "Місяць без змін до 20:00"), "title": ("🏆", "Звання «Команда місяця»"),
}
CFG_DEF = {
    "gifts.on": True, "gifts.min": 10, "gifts.day": 100, "gifts.month": 300, "gifts.team": False,
    "city.thanks": 20, "schedule.close": "18:30",
    "auc.stepPct": 10, "auc.stepMin": 10, "auc.buyWeek": 1, "auc.buy.break10": 100, "auc.buy.break15": 140,
    "auc.accEff": 100, "auc.accDays": 5, "auc.elite": 10,
}


def kyiv_now():
    return datetime.now(KYIV)


def cfgv(data, key):
    c = data.get("cfg") or {}
    return c[key] if key in c else CFG_DEF.get(key)


def gz(text: str) -> Binary:
    z = zlib.compressobj(6, zlib.DEFLATED, 16 + zlib.MAX_WBITS)
    return Binary(z.compress(text.encode("utf-8")) + z.flush())


def ungz(blob) -> str:
    return zlib.decompress(bytes(blob), 16 + zlib.MAX_WBITS).decode("utf-8")


def ms() -> int:
    return int(time.time() * 1000)


def short_name(name: str) -> str:
    p = str(name or "").split()
    return f"{p[0]} {p[1][0]}." if len(p) > 1 else (p[0] if p else "")


def team_key(name) -> str:
    """'TM 7', 'тм7', 'ТМ-7' → 'ТМ7' (латинські T/M — як кириличні)."""
    x = str(name or "").upper().replace("T", "Т").replace("M", "М")
    return re.sub(r"[\s\-_.№#]+", "", x)


async def dept_teams(doc):
    """Команди з колекції teams (як у попередній версії) → 4 ігрові слоти (свої кольори й кораблі).
    Порядок: команда з такою ж назвою, як слот (ТМ6/ТМ1/ТМ3/ТМ7, будь-яке написання) → її слот;
    далі команди, в яких є люди (більші — першими); порожні команди слот не займають.
    Якщо команд немає зовсім — створюємо 4 стандартні."""
    teams = [t async for t in db.teams.find({}, {"_id": 0, "id": 1, "name": 1, "color": 1, "leader_id": 1})]
    teams = [t for t in teams if t.get("id")]
    if not teams:
        teams = [{"id": str(uuid.uuid4()), "name": n, "description": "", "color": c, "department": "", "leader_id": None, "created_at": now_iso()} for _, n, c in SLOTS]
        await db.teams.insert_many([dict(t) for t in teams])
    counts = {}
    async for g in users.aggregate([{"$match": {"team_id": {"$ne": None}, "disabled": {"$ne": True}}}, {"$group": {"_id": "$team_id", "n": {"$sum": 1}}}]):
        counts[g["_id"]] = g["n"]
    for t in teams:
        if t.get("leader_id"):
            counts[t["id"]] = counts.get(t["id"], 0) + 1
    prev = dict((doc or {}).get("slots") or {})
    by_key = {team_key(n): sl for sl, n, _ in SLOTS}
    order = [sl for sl, _, _ in SLOTS]
    slots, used = {}, set()
    # 1) назва збігається зі слотом
    for t in teams:
        sl = by_key.get(team_key(t.get("name")))
        if sl and sl not in used:
            slots[t["id"]] = sl
            used.add(sl)
    # 2) уже мали слот і в них є люди — лишаємо той самий
    for t in sorted(teams, key=lambda x: -counts.get(x["id"], 0)):
        sl = prev.get(t["id"])
        if t["id"] not in slots and sl in order and sl not in used and counts.get(t["id"], 0) > 0:
            slots[t["id"]] = sl
            used.add(sl)
    # 3) решта команд з людьми — у вільні слоти
    for t in sorted(teams, key=lambda x: (-counts.get(x["id"], 0), str(x.get("name") or ""))):
        if t["id"] in slots or counts.get(t["id"], 0) <= 0:
            continue
        free = [sl for sl in order if sl not in used]
        if not free:
            break
        slots[t["id"]] = free[0]
        used.add(free[0])
    # 4) людей ще ніде немає (новий відділ) — команди за назвою
    if not any(counts.get(t["id"], 0) for t in teams):
        for t in sorted(teams, key=lambda x: str(x.get("name") or "")):
            free = [sl for sl in order if sl not in used]
            if t["id"] in slots or not free:
                continue
            slots[t["id"]] = free[0]
            used.add(free[0])
    if slots != prev:
        await dept.update_one({"_id": "main"}, {"$set": {"slots": slots}}, upsert=True)
    out = [{"slot": slots[t["id"]], "id": t["id"], "name": t.get("name") or "", "color": t.get("color") or ""} for t in teams if t["id"] in slots]
    out.sort(key=lambda x: order.index(x["slot"]))
    return teams, out, slots


def legacy_balance(v) -> int:
    try:
        return max(0, int(float(str(v)))) if v is not None and not isinstance(v, bool) else 0
    except (TypeError, ValueError):
        return 0


def new_op() -> dict:
    return {"coins": 0, "reserved": 0, "pts": 0, "allPts": 0, "earned": 0, "issues": 0, "worked": 0, "streak": 0, "best": 0, "hist": []}


def migrate_legacy(ctx) -> bool:
    """Бали зі старої версії ÷10 (7563 → 756) — один раз на людину, щойно вона є в складі відділу.
    Позначка data.legacy[uid]; старий balance у users не змінюється."""
    data = ctx["data"]
    if not data:
        return False
    legacy = data.setdefault("legacy", {})
    ops = data.setdefault("ops", {})
    changed = False
    for p in ctx["roster"]:
        uid = p["uid"]
        if uid not in ops:
            ops[uid] = new_op()
            changed = True
        if uid in legacy:
            continue
        bal = int(p.get("legacy") or 0)
        to = bal // 10
        legacy[uid] = {"from": bal, "to": to, "date": data.get("date")}
        changed = True
        if to <= 0:
            continue
        ops[uid]["coins"] = int(ops[uid].get("coins") or 0) + to
        data.setdefault("journal", []).insert(0, {"id": "j" + secrets.token_hex(4), "at": ms(), "date": data.get("date"), "by": "Система", "byRole": "admin",
                                                  "kind": "coins", "icon": "🎉", "text": f"Перенесено зі старої версії: {p['name']} {bal} → {to} Point",
                                                  "reason": "Нова версія гри", "opId": uid})
        del data["journal"][300:]
        add_mail(data, uid, "🎉", f"Нова версія гри! Ваші {bal} балів перенесено як {to} Point. Заробляйте далі у звичайному темпі.", "Бали перенесено", "wallet")
    return changed


def person_kind(u: dict, leaders: set, slots: dict) -> str:
    k = u.get("koloniya_kind")
    if k in KINDS:
        return k
    if is_admin(u):
        return "admin"
    if u.get("is_team_leader") or u.get("id") in leaders:
        return "manager"
    return "operator" if slots.get(u.get("team_id")) else "none"


async def dept_people(teams, slots):
    leaders = {t.get("leader_id") for t in teams if t.get("leader_id")}
    led = {t.get("leader_id"): t["id"] for t in teams if t.get("leader_id")}
    proj = {"_id": 0, "id": 1, "name": 1, "email": 1, "role": 1, "team_id": 1, "is_team_leader": 1, "koloniya_kind": 1,
            "balance": 1, "approved": 1, "disabled": 1, "created_at": 1}
    people = []
    async for u in users.find({"id": {"$exists": True}, "approved": {"$ne": False}, "disabled": {"$ne": True}}, proj):
        kind = person_kind(u, leaders, slots)
        team = slots.get(u.get("team_id")) or slots.get(led.get(u["id"]))
        people.append({"uid": u["id"], "name": u.get("name") or u.get("email", ""), "kind": kind, "team": team,
                       "legacy": legacy_balance(u.get("balance"))})
    people.sort(key=lambda p: p["name"])
    # Гравці: оператори з командою + керівники й адміни з командою (staff — грають, але не в рейтингах і стрічці)
    roster = [dict({"uid": p["uid"], "name": p["name"], "team": p["team"], "legacy": p["legacy"]},
                   **({"staff": True} if p["kind"] in ("manager", "admin") else {}), **({"activator": True} if p["kind"] == "activator" else {}))
              for p in people if p["team"] and p["kind"] in ("operator", "activator", "manager", "admin")]
    staff = [{"uid": p["uid"], "name": p["name"], "kind": p["kind"], "team": p["team"]} for p in people if p["kind"] in ("manager", "admin")]
    return people, roster, staff


def can_write(u: dict, kind: str, data, today: str) -> bool:
    if kind in ("manager", "admin") or is_admin(u):
        return True
    r = ((data or {}).get("roles") or {}).get(u["id"])
    return bool(r and r.get("role") in WRITER_ROLES and (not r.get("until") or r["until"] >= today))


async def dept_context(u: dict):
    doc = await dept.find_one({"_id": "main"})
    teams, tl, slots = await dept_teams(doc)
    people, roster, staff = await dept_people(teams, slots)
    mep = next((p for p in people if p["uid"] == u["id"]), None)
    kind = mep["kind"] if mep else ("admin" if is_admin(u) else "none")
    data = json.loads(ungz(doc["blob"])) if doc and doc.get("blob") else None
    now = kyiv_now()
    today = now.strftime("%Y-%m-%d")
    me = {"uid": u["id"], "name": u.get("name") or u.get("email", ""), "kind": kind,
          "team": mep["team"] if mep else None, "operator": kind in ("operator", "activator") and bool(mep and mep["team"]),
          "player": bool(mep and mep["team"] and kind in ("operator", "activator", "manager", "admin"))}
    return {"doc": doc, "data": data, "teams": tl, "roster": roster, "staff": staff, "me": me, "today": today,
            "hm": now.strftime("%H:%M"), "writer": can_write(u, kind, data, today)}


def dept_body(ctx, version, updated, data_text) -> str:
    meta = {"version": version, "updatedAt": iso(updated), "today": ctx["today"], "now": kyiv_now().isoformat(),
            "me": ctx["me"], "writer": ctx["writer"], "teams": ctx["teams"], "roster": ctx["roster"], "staff": ctx["staff"]}
    head = json.dumps(meta, ensure_ascii=False)
    return head[:-1] + ',"data":' + data_text + "}"


@api.get("/dept")
async def get_dept(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    ctx = await dept_context(r[0])
    doc = ctx["doc"]
    version = (doc or {}).get("version", 0) if doc and doc.get("blob") else 0
    moved = bool(doc and doc.get("blob")) and migrate_legacy(ctx)
    ticked = bool(doc and doc.get("blob")) and auction_tick(ctx)
    if moved or ticked:
        text = json.dumps(ctx["data"], ensure_ascii=False, separators=(",", ":"))
        t = now()
        d = await dept.find_one_and_update({"_id": "main", "version": version},
                                           {"$set": {"blob": gz(text), "bytes": len(text), "updated_at": t}, "$inc": {"version": 1}},
                                           return_document=ReturnDocument.AFTER, projection={"version": 1})
        if d:   # інакше хтось записав раніше — перенесемо при наступному запиті
            return Response(content=dept_body(ctx, d["version"], t, text), media_type="application/json")
    since = request.query_params.get("since")
    if since is not None and since.isdigit() and int(since) == version and version > 0:
        return Response(content=dept_body(ctx, version, doc.get("updated_at"), '"same"'), media_type="application/json")
    text = ungz(doc["blob"]) if doc and doc.get("blob") else "null"
    return Response(content=dept_body(ctx, version, (doc or {}).get("updated_at"), text), media_type="application/json")


@api.put("/dept")
async def put_dept(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    u = r[0]
    try:
        b = await read_json(request, MAX_STATE_BYTES + 1024)
    except ValueError as e:
        return body_error(e)
    data = b.get("data") if isinstance(b, dict) else None
    if not isinstance(data, dict) or not isinstance(data.get("ops"), dict):
        return fail(400, "bad_state", "Немає даних відділу")
    ctx = await dept_context(u)
    if not ctx["writer"]:
        return fail(403, "forbidden", "Записувати дані відділу можуть керівники й адміни")
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    if len(text.encode("utf-8")) > MAX_STATE_BYTES:
        return fail(413, "too_big", "Завеликий обсяг даних")
    t = now()
    fields = {"blob": gz(text), "bytes": len(text), "updated_at": t, "by": u["id"]}
    base = b.get("version")
    base = base if isinstance(base, int) and not isinstance(base, bool) and base >= 0 else -1
    if base == 0:
        res = await dept.update_one({"_id": "main", "blob": {"$exists": False}}, {"$set": {**fields, "version": 1}}, upsert=False)
        if res.modified_count:
            return {"version": 1, "updatedAt": iso(t)}
        try:
            await dept.insert_one({"_id": "main", "version": 1, **fields})
            return {"version": 1, "updatedAt": iso(t)}
        except DuplicateKeyError:
            pass
    elif base > 0:
        d = await dept.find_one_and_update({"_id": "main", "version": base}, {"$set": fields, "$inc": {"version": 1}},
                                           return_document=ReturnDocument.AFTER, projection={"version": 1})
        if d:
            return {"version": d["version"], "updatedAt": iso(t)}
    cur = await dept.find_one({"_id": "main"}, {"version": 1})
    return fail(409, "conflict", "Дані відділу щойно змінили", version=(cur or {}).get("version", 0))


# ── Дії операторів ──
def week_start(d: str) -> str:
    x = datetime.strptime(d, "%Y-%m-%d")
    return (x - timedelta(days=x.weekday())).strftime("%Y-%m-%d")


def ranking(data, roster_ids):
    ops = data.get("ops") or {}
    ids = [i for i in roster_ids if i in ops]
    ids.sort(key=lambda i: (-(ops[i].get("pts") or 0), i))
    return ids


def elite_ids(data, roster_ids):
    top = int(cfgv(data, "auc.elite") or 10)
    season = data.get("season")
    entered = len([d for d in (data.get("days") or {}) if d[:7] == season])
    seasons = data.get("seasons") or []
    if entered < 3 and seasons:
        return (seasons[-1].get("top") or [])[:top]
    return ranking(data, roster_ids)[:top]


def access_ok(data, uid):
    """Ставки — усім (бали вносяться напряму, відсотків від норми немає); елітні лоти — топ сезону."""
    return True


def access_ok_old(data, uid):
    n = int(cfgv(data, "auc.accDays") or 5)
    need = (cfgv(data, "auc.accEff") or 100) / 100
    h = ((data.get("ops") or {}).get(uid) or {}).get("hist") or []
    h = h[-n:]
    avg = sum(x.get("eff") or 0 for x in h) / len(h) if h else 0
    return len(h) >= 3 and avg >= need


def reserve_map(auction):
    need = {}
    for lot in auction.get("lots") or []:
        if lot.get("count") and lot.get("leader"):
            need[lot["leader"]] = need.get(lot["leader"], 0) + int(lot.get("price") or 0)
    return need


def sync_reserved(data):
    need = reserve_map(((data.get("modules") or {}).get("auction")) or {})
    for oid, st in (data.get("ops") or {}).items():
        st["reserved"] = need.get(oid, 0)


def add_mail(data, uid, icon, text, title="", go=None):
    box = data.setdefault("mail", {}).setdefault(uid, [])
    box.insert(0, {"id": "m" + secrets.token_hex(4), "icon": icon, "text": text, "title": title, "go": go, "date": data.get("date"), "at": ms()})
    del box[30:]


def add_feed(data, icon, text, **kw):
    feed = data.setdefault("feed", [])
    feed.insert(0, {"id": "f" + secrets.token_hex(4), "icon": icon, "text": text, "date": data.get("date"), "at": ms(), "team": kw.get("team"),
                    "kind": kw.get("kind", "info"), "opId": kw.get("opId"), "act": kw.get("act"), "val": kw.get("val"), "title": kw.get("title")})
    del feed[80:]


def add_request(data, uid, prize, source, note):
    icon, title = PRIZES.get(prize, ("🎁", prize))
    req = {"id": "r" + secrets.token_hex(4), "opId": uid, "prizeId": prize, "title": title, "icon": icon, "source": source,
           "note": str(note or "")[:120], "status": "pending", "date": data.get("date"), "at": ms()}
    reqs = data.setdefault("requests", [])
    reqs.insert(0, req)
    del reqs[200:]
    return req


THANKS_DAY = 5   # подяк за місто на день від однієї людини

# Дохідні будівлі міста (як у city.js): максимум копій і дохід на рівнях 1–3. Адмін може змінити це в налаштуваннях
CITY_INC = {"house": (2, (1, 2, 3)), "garden": (2, (1, 2, 3)), "workshop": (1, (1, 2, 3)), "market": (1, (2, 3, 4)),
            "greenhouse": (1, (2, 3, 5)), "mine": (1, (2, 4, 5))}


def city_day_max(data) -> int:
    """Найбільший можливий дохід міста за робочий день: усі дохідні будівлі на максимумі + найбільший бонус стадії."""
    def num(key, d):
        try:
            return float(cfgv(data, key) if cfgv(data, key) is not None else d)
        except (TypeError, ValueError):
            return float(d)
    bonus = max(num(f"city.stage.{i}.bonus", (5, 10, 15)[i - 1]) for i in (1, 2, 3)) / 100
    total = 0
    for t, (mx, inc) in CITY_INC.items():
        top = max(num(f"city.b.{t}.inc.{i}", inc[i]) for i in range(3))
        total += int(num(f"city.b.{t}.max", mx)) * math.ceil(top * (1 + bonus))
    return max(1, int(total))

# ────────────────────────────────────────────────────────────────────────
# Аукціон веде сервер (а не пристрій керівника, який може бути закритий):
#   • лот закривається у свій час (closeDate + closeTime, за Києвом): лідер платить, запит на приз — керівнику;
#     закриті лоти лишаються в results — гра показує їх з переможцем до кінця дня;
#   • звичайні лоти (перерви, обмін) — з першим запитом після 00:00: auc.lots штук, до auc.close (16:00) того ж дня;
#   • лоти команд («Місяць без змін…») — по одному на команду й приз за сезон, до auc.teamDay о auc.teamTime.
# Виконується на кожному GET /api/dept і дії оператора (auction_tick), тож нічого не залежить від того, хто онлайн.
# ────────────────────────────────────────────────────────────────────────
REG_PRIZES = ("break20", "break30", "break45", "break60", "exchange")
TEAM_PRIZES = ("fixed_dayoff", "no_late")
LOT_START = {"break20": 50, "break30": 70, "break45": 100, "break60": 140, "exchange": 80, "fixed_dayoff": 150, "no_late": 150}
HM_RE = re.compile(r"^\d\d:\d\d$")


def hm_cfg(data, key, default):
    v = str(cfgv(data, key) or "")
    return v if HM_RE.match(v) else default


def lot_close_time(data, lot):
    t = str(lot.get("closeTime") or "")
    return t if HM_RE.match(t) else hm_cfg(data, "schedule.close", "18:30")


def prize_on(data, p):
    v = cfgv(data, "auc.on." + p)
    return v is None or bool(v)


def int_cfg(data, key, default, lo, hi):
    try:
        return max(lo, min(hi, int(cfgv(data, key) or default)))
    except (TypeError, ValueError):
        return default


def team_close_date(data, season):
    y, m = int(season[:4]), int(season[5:7])
    last = calendar.monthrange(y, m)[1]
    return f"{season}-{int_cfg(data, 'auc.teamDay', 28, 1, last):02d}"


def make_lot(data, au, prize, today, close_date, close_time, team=None):
    nums = [int(str(x.get("id"))[1:]) for x in (au.get("lots") or []) + (au.get("results") or [])
            if isinstance(x, dict) and str(x.get("id") or "")[1:].isdigit()]
    seq = max([int(au.get("seq") or 100)] + [n + 1 for n in nums])   # seq — наступний вільний номер (як у гри)
    au["seq"] = seq + 1
    start = int_cfg(data, "auc.start." + prize, LOT_START[prize], 1, 100000)
    lot = {"id": f"L{seq}", "prize": prize, "elite": prize in TEAM_PRIZES, "start": start, "price": start, "leader": None, "count": 0,
           "myBid": 0, "bids": [], "bots": [], "openDate": today, "closeDate": close_date, "closeTime": close_time, "createdAt": ms()}
    if team:
        lot["team"] = team
    return lot


def close_lot(data, au, lot, names):
    res = {"id": lot.get("id"), "prize": lot.get("prize"), "elite": bool(lot.get("elite")), "winner": None, "price": 0,
           "count": int(lot.get("count") or 0), "myBid": 0, "closeDate": lot.get("closeDate"), "closeTime": lot.get("closeTime"),
           "reqId": None, "refunded": False, "failed": False}
    if lot.get("team"):
        res["team"] = lot["team"]
    ops = data.get("ops") or {}
    leader = lot.get("leader") if lot.get("count") else None
    if not leader or leader not in ops:
        return res
    st, price = ops[leader], int(lot.get("price") or 0)
    if int(st.get("coins") or 0) < price:
        res["failed"] = True
        return res
    st["coins"] = int(st.get("coins") or 0) - price
    add_spent(st, "auction", price)
    title = PRIZES.get(lot.get("prize"), ("", lot.get("prize")))[1]
    req = add_request(data, leader, lot.get("prize"), "auction", f"Аукціон · {price} Point")
    res.update({"winner": leader, "price": price, "reqId": req["id"]})
    p = names.get(leader) or {}
    who = short_name(p.get("name") or "")
    add_feed(data, "🔨", f"{who} — виграш на аукціоні: «{title}» за {price} Point", team=p.get("team"), kind="auction", opId=leader,
             act=f"Виграш на аукціоні: «{title}»", val=f"{price} Point")
    add_mail(data, leader, "🏆", f"Ви виграли «{title}» за {price} Point. Запит — у керівника.", "Аукціон", "prizes")
    prices = au.setdefault("prices", [])
    prices.append({"p": lot.get("prize"), "v": price, "d": lot.get("closeDate")})
    del prices[:-240]
    return res


def auction_tick(ctx) -> bool:
    data = ctx.get("data")
    if not isinstance(data, dict):
        return False
    today, hm = ctx["today"], ctx["hm"]
    au = data.setdefault("modules", {}).setdefault("auction", {})
    changed = False
    if not au.get("v"):
        au["v"] = 3          # версія стану аукціону в грі (без неї гра вважає стан старим і очищає)
        au.setdefault("seeded", True)
        changed = True
    if not isinstance(au.get("lots"), list):
        au["lots"] = []
    if not isinstance(au.get("results"), list):
        au["results"] = []
    # 1. Закрити лоти, чий час настав
    due = [x for x in au["lots"] if isinstance(x, dict) and (str(x.get("closeDate") or "") < today or (x.get("closeDate") == today and hm >= lot_close_time(data, x)))]
    if due:
        gone = {id(x) for x in due}
        au["lots"] = [x for x in au["lots"] if id(x) not in gone]
        names = {p["uid"]: p for p in ctx["roster"]}
        for lot in sorted(due, key=lambda x: (str(x.get("closeDate") or ""), lot_close_time(data, x))):
            au["results"].insert(0, close_lot(data, au, lot, names))
        del au["results"][120:]
        sync_reserved(data)
        changed = True
    # 2. Звичайні лоти на сьогодні — з першим запитом після 00:00 (після часу закриття вже не створюємо)
    reg_t = hm_cfg(data, "auc.close", "16:00")
    if au.get("regDay") != today:
        au["regDay"] = today
        changed = True
        if hm < reg_t:
            pool = [p for p in REG_PRIZES if prize_on(data, p)]
            busy = {x.get("prize") for x in au["lots"] if not x.get("team")}
            recent = {r.get("prize") for r in au["results"][:3]}
            fresh = [p for p in pool if p not in busy and p not in recent]
            rest = [p for p in pool if p not in busy and p in recent]
            random.shuffle(fresh)
            random.shuffle(rest)
            for p in (fresh + rest)[:int_cfg(data, "auc.lots", 3, 1, 8)]:
                au["lots"].append(make_lot(data, au, p, today, today, reg_t))
    # 3. Лоти команд — раз на сезон (після закриття сезону на 1-ше число)
    season = data.get("season")
    if season and today[:7] == season:
        close = team_close_date(data, season)
        team_t = hm_cfg(data, "auc.teamTime", "16:00")
        if today < close or (today == close and hm < team_t):
            tm = au.get("teamMade")
            if not isinstance(tm, dict) or tm.get("season") != season or not isinstance(tm.get("keys"), list):
                tm = {"season": season, "keys": []}
                au["teamMade"] = tm
                changed = True
            for t in ctx["teams"]:
                for p in TEAM_PRIZES:
                    key = f"{t['slot']}:{p}"
                    if not prize_on(data, p) or key in tm["keys"]:
                        continue
                    tm["keys"].append(key)
                    au["lots"].append(make_lot(data, au, p, today, close, team_t, team=t["slot"]))
                    changed = True
    return changed


def spend_cat(reason) -> str:
    r = str(reason or "")
    if r.startswith("Місто"):
        return "city"
    if r.startswith("Купити зараз"):
        return "buy"
    if r.startswith("Аукціон"):
        return "auction"
    return "other"


def add_spent(st, cat, n):
    """Куди людина витратила Point цього місяця: місто, аукціон, «Купити зараз», подарунки, подяки."""
    sp = st.get("spent") if isinstance(st.get("spent"), dict) else {}
    sp[cat] = int(sp.get(cat) or 0) + int(n)
    st["spent"] = sp


def apply_act(data, uid, b, ctx):
    """Змінює data (id — справжні). Повертає текст помилки або None."""
    ops = data.get("ops") or {}
    st = ops.get(uid)
    names = {p["uid"]: p for p in ctx["roster"]}
    if st is None or uid not in names:
        return "Вас ще немає у складі відділу"
    me = names[uid]
    t = b.get("type")
    avail = int(st.get("coins") or 0) - int(st.get("reserved") or 0)

    def amount_of(key="amount", lo=1, hi=100000):
        v = b.get(key)
        return int(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and lo <= v <= hi else None

    if t == "spend":
        n = amount_of()
        if n is None:
            return "Некоректна сума"
        if avail < n:
            return "Не вистачає вільних Point"
        st["coins"] -= n
        add_spent(st, spend_cat(b.get("reason")), n)
        return None

    if t == "income":
        key = str(b.get("date") or "")
        imp = next((i for i in data.get("imports") or [] if i.get("id") == key), None)   # дохід за завантаження з Excel
        if imp is not None:
            got = (imp.get("ops") or {}).get(uid) or 0
            e = {"coins": got, "pts": got} if got > 0 else None
        else:
            day = (data.get("days") or {}).get(key)
            e = day and (day.get("entries") or {}).get(uid)
        n = amount_of(lo=0)
        if not e or n is None:
            return "Немає результату за це нарахування"
        paid = data.setdefault("cityPaid", {}).setdefault(uid, [])
        if key in paid:
            return None
        # Ліміту від власних балів немає. Лише захист від підробки: не більше, ніж повне місто дає за ці робочі дні
        days = (imp.get("days") or {}).get(uid) if imp is not None and isinstance(imp.get("days"), dict) else 1
        days = days if isinstance(days, int) and days > 0 else (1 if imp is None or not isinstance(imp.get("days"), dict) else 0)
        n = min(n, days * city_day_max(data)) if (e.get("pts") or 0) > 0 else 0
        paid.append(key)
        del paid[:-20]
        st["coins"] = int(st.get("coins") or 0) + n
        st["earned"] = int(st.get("earned") or 0) + n
        return None

    if t == "gift":
        to = str(b.get("to") or "")
        n = amount_of()
        note = re.sub(r"\s+", " ", str(b.get("note") or "")).strip()[:60]
        if not cfgv(data, "gifts.on"):
            return "Подарунки вимкнено"
        if to not in names or to not in ops:
            return "Немає такого оператора"
        if to == uid:
            return "Собі дарувати не можна"
        if cfgv(data, "gifts.team") and names[to]["team"] != me["team"]:
            return "Дарувати можна лише своїй команді"
        if n is None or n < int(cfgv(data, "gifts.min")):
            return f"Мінімум — {cfgv(data, 'gifts.min')} Point"
        gifts = data.setdefault("gifts", [])
        sent = sum(g.get("amount", 0) for g in gifts if not g.get("undone") and g.get("from") == uid and g.get("date") == data.get("date"))
        got = sum(g.get("amount", 0) for g in gifts if not g.get("undone") and g.get("to") == to and str(g.get("date", ""))[:7] == data.get("season"))
        if sent + n > int(cfgv(data, "gifts.day")):
            return f"Сьогодні можна подарувати ще {max(0, int(cfgv(data, 'gifts.day')) - sent)} Point"
        if got + n > int(cfgv(data, "gifts.month")):
            return f"{short_name(names[to]['name'])} може отримати цього місяця ще {max(0, int(cfgv(data, 'gifts.month')) - got)} Point"
        if avail < n:
            return "Не вистачає вільних Point"
        st["coins"] -= n
        add_spent(st, "gift", n)
        ops[to]["coins"] = int(ops[to].get("coins") or 0) + n
        g = {"id": "g" + secrets.token_hex(4), "from": uid, "to": to, "amount": n, "note": note, "date": data.get("date"), "at": ms()}
        gifts.insert(0, g)
        del gifts[300:]
        fs, ts = short_name(me["name"]), short_name(names[to]["name"])
        data.setdefault("journal", []).insert(0, {"id": "j" + secrets.token_hex(4), "at": ms(), "date": data.get("date"), "by": me["name"], "byRole": "operator",
                                                  "kind": "gift", "icon": "🎁", "text": f"{me['name']} → {names[to]['name']}: {n} Point", "reason": note,
                                                  "undo": {"type": "gift", "gid": g["id"]}})
        del data["journal"][300:]
        add_feed(data, "🎁", f"{fs} → {ts}: подарунок {n} Point" + (f" · «{note}»" if note else ""), team=me["team"], kind="gift", opId=uid,
                 act=f"Подарунок для {ts}" + (f" · «{note}»" if note else ""), val=f"+{n}")
        add_mail(data, to, "🎁", f"{fs} дарує вам {n} Point" + (f": «{note}»" if note else ""), "Подарунок", "wallet")
        return None

    # Подяка за місто: N Point (city.thanks) з балансу того, хто дякує, — власнику міста. Раз на день кожному, до 5 на день
    if t == "thanks":
        to = str(b.get("to") or "")
        n = int(cfgv(data, "city.thanks") or 0)
        if n <= 0:
            return "Подяки вимкнено"
        if to not in names or to not in ops:
            return "Немає такого гравця"
        if to == uid:
            return "Собі дякувати не можна"
        tl = data.setdefault("thanks", [])
        day = data.get("date")
        mine = [x for x in tl if x.get("from") == uid and x.get("date") == day]
        if any(x.get("to") == to for x in mine):
            return f"Сьогодні ви вже дякували {short_name(names[to]['name'])}"
        if len(mine) >= THANKS_DAY:
            return f"Подякувати можна до {THANKS_DAY} разів на день"
        if avail < n:
            return "Не вистачає вільних Point"
        st["coins"] -= n
        add_spent(st, "thanks", n)
        ops[to]["coins"] = int(ops[to].get("coins") or 0) + n
        tl.insert(0, {"id": "t" + secrets.token_hex(4), "from": uid, "to": to, "amount": n, "date": day, "at": ms()})
        del tl[400:]
        fs, ts = short_name(me["name"]), short_name(names[to]["name"])
        add_feed(data, "🙏", f"{fs} дякує {ts} за місто (+{n} Point)", team=me["team"], kind="gift", opId=uid, act=f"Подяка за місто — {ts}", val=f"+{n}")
        add_mail(data, to, "🙏", f"{fs} дякує за ваше місто: +{n} Point", "Подяка за місто", "city")
        return None

    # Подія міста у стрічці активності (нова стадія, усе місто збудовано) — лише про себе, до 6 на день
    if t == "feed":
        act = re.sub(r"[\x00-\x1f<>]", "", re.sub(r"\s+", " ", str(b.get("act") or ""))).strip()[:100]
        if not act:
            return "Порожня подія"
        icon = str(b.get("icon") or "🏙️")[:4]
        today_n = len([f for f in data.get("feed") or [] if f.get("opId") == uid and f.get("kind") == "city" and f.get("date") == data.get("date")])
        if today_n >= 6:
            return None
        val = re.sub(r"[\x00-\x1f<>]", "", str(b.get("val") or ""))[:12] or None
        add_feed(data, icon, f"{short_name(me['name'])}: {act}", team=me["team"], kind="city", opId=uid, act=act, val=val)
        return None

    if t == "request":
        prize, source = str(b.get("prize") or ""), str(b.get("source") or "")
        if prize not in PRIZES or prize == "title" or source not in ("city", "team", "shop"):
            return "Цей приз так запросити не можна"
        today_n = len([q for q in data.get("requests") or [] if q.get("opId") == uid and q.get("date") == data.get("date") and q.get("source") == source])
        if today_n >= 3:
            return "Забагато запитів за сьогодні"
        add_request(data, uid, prize, source, b.get("note"))
        return None

    auction = data.setdefault("modules", {}).setdefault("auction", {})
    roster_ids = [i for i, p in names.items() if not p.get("staff")]   # керівники не в рейтингу й еліті
    if t == "bid":
        lot = next((l for l in auction.get("lots") or [] if l.get("id") == b.get("lot")), None)
        if not lot:
            return "Цей лот уже закрито"
        # У кожного лота свій час закриття (перерви — 16:00 того ж дня, лоти команд — 28-го о 16:00; адмін може посунути)
        close = str(lot.get("closeTime") or "")
        if not re.fullmatch(r"\d\d:\d\d", close):
            close = str(cfgv(data, "schedule.close") or "18:30")
        if lot.get("closeDate", "") < ctx["today"] or (lot.get("closeDate") == ctx["today"] and ctx["hm"] >= close):
            return f"Лот закрився о {close}"
        if lot.get("team"):
            if me.get("team") != lot.get("team"):
                return "Цей лот — лише для іншої команди"
        elif lot.get("elite"):
            if uid not in elite_ids(data, roster_ids):
                return f"Елітні лоти — лише для топ-{cfgv(data, 'auc.elite')} сезону"
        elif not access_ok(data, uid):
            return f"Ставки — від {cfgv(data, 'auc.accEff')}% за {cfgv(data, 'auc.accDays')} змін"
        if lot.get("count") and lot.get("leader") == uid:
            return "Ви вже лідируєте на цьому лоті"
        price = int(lot.get("price") or 0)
        step = max(int(cfgv(data, "auc.stepMin")), math.ceil(price * int(cfgv(data, "auc.stepPct")) / 100 / 10) * 10)
        mn = price + step if lot.get("count") else int(lot.get("start") or price)
        n = amount_of()
        if n is None or n < mn:
            return f"Мінімальна ставка — {mn} Point"
        free = int(st.get("coins") or 0) - reserve_map(auction).get(uid, 0)
        if n > free:
            return f"Не вистачає Point: потрібно {n}"
        prev = lot.get("leader") if lot.get("count") else None
        lot["price"], lot["leader"], lot["count"] = n, uid, int(lot.get("count") or 0) + 1
        lot.setdefault("bids", []).append({"who": uid, "amount": n, "date": ctx["today"], "at": ms()})
        del lot["bids"][:-40]
        sync_reserved(data)
        if prev and prev != uid:
            title = PRIZES.get(lot.get("prize"), ("", lot.get("prize")))[1]
            add_mail(data, prev, "💔", f"Вас перебили на «{title}» — тепер {n} Point", "Аукціон", "auction")
        return None

    if t == "buy":
        prize = str(b.get("prize") or "")
        week = int(cfgv(data, "auc.buyWeek") or 0)
        price = cfgv(data, "auc.buy." + prize) if prize in ("break10", "break15") else None
        if not price or week <= 0:
            return "Немає такого призу"
        if not access_ok(data, uid):
            return f"Купувати можна з результатом ≥ {cfgv(data, 'auc.accEff')}% за {cfgv(data, 'auc.accDays')} змін"
        buys = auction.setdefault("buys", [])
        wk = week_start(ctx["today"])
        if len([x for x in buys if x.get("who") == uid and x.get("prize") == prize and not x.get("refunded") and week_start(x.get("date") or ctx["today"]) == wk]) >= week:
            return "Цього тижня вже куплено"
        if avail < int(price):
            return f"Не вистачає Point: потрібно {price}"
        st["coins"] -= int(price)
        add_spent(st, "buy", int(price))
        req = add_request(data, uid, prize, "auction", f"Аукціон · Купити зараз · {price} Point")
        buys.insert(0, {"id": "B" + secrets.token_hex(4), "prize": prize, "price": int(price), "date": ctx["today"], "reqId": req["id"], "refunded": False, "who": uid})
        del buys[60:]
        return None

    return "Невідома дія"


@api.post("/dept/act")
async def dept_act(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    u = r[0]
    key = "act:" + u["id"]
    if not allow(key, 120, 60):
        return too_many(key)
    try:
        b = await read_json(request) or {}
    except ValueError as e:
        return body_error(e)
    if not isinstance(b, dict):
        return fail(400, "bad_json", "Некоректний запит")
    for _ in range(6):
        ctx = await dept_context(u)
        doc, data = ctx["doc"], ctx["data"]
        if not data:
            return fail(409, "not_started", "Відділ ще не запущено")
        auction_tick(ctx)
        err = apply_act(data, u["id"], b, ctx)
        if err:
            return fail(400, "rejected", err)
        text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        t = now()
        d = await dept.find_one_and_update({"_id": "main", "version": doc["version"]},
                                           {"$set": {"blob": gz(text), "bytes": len(text), "updated_at": t, "by": u["id"]}, "$inc": {"version": 1}},
                                           return_document=ReturnDocument.AFTER, projection={"version": 1})
        if d:
            return Response(content=dept_body(ctx, d["version"], t, text), media_type="application/json")
        await asyncio.sleep(0.05)
    return fail(409, "busy", "Сервер зайнятий — спробуйте ще раз")


# ── Адмін: команда й роль у відділі ──
@api.get("/admin/dept")
async def admin_dept(request: Request):
    r = await current_admin(request)
    if isinstance(r, Response):
        return r
    doc = await dept.find_one({"_id": "main"}, {"slots": 1})
    teams, tl, slots = await dept_teams(doc)
    people, _, _ = await dept_people(teams, slots)
    hidden = [t.get("name") or "" for t in teams if t["id"] not in slots]
    return {"teams": tl, "hidden": hidden, "people": {p["uid"]: {"kind": p["kind"], "team": p["team"]} for p in people}}


@api.patch("/admin/users/{user_id}/dept")
async def admin_set_dept(user_id: str, request: Request):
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
    if "kind" in b:
        if b["kind"] not in KINDS:
            return fail(400, "bad_kind", "Невідома роль у відділі")
        upd["koloniya_kind"] = b["kind"]
    if "team" in b:
        doc = await dept.find_one({"_id": "main"}, {"slots": 1})
        _, tl, _ = await dept_teams(doc)
        team = next((t for t in tl if t["slot"] == b["team"]), None)
        if b["team"] and not team:
            return fail(400, "bad_team", "Немає такої команди")
        upd["team_id"] = team["id"] if team else None
    if not upd:
        return fail(400, "nothing", "Нічого змінювати")
    if u["id"] == r[0]["id"] and upd.get("koloniya_kind") not in (None, "admin") and is_admin(u):
        return fail(400, "self", "Свою роль адміна змінює інший адмін")
    await users.update_one({"id": u["id"]}, {"$set": upd})
    return {"ok": True}


# ────────────────────────────────────────────────────────────────────────
# Міста гравців і реакції
#   GET  /api/cities                 → міста всіх гравців відділу + лайки / дизлайки (лише кількість) + подяки
#   POST /api/cities/{uid}/react     {kind: like | dislike | none} — анонімно: хто поставив, бачить лише адмін
# Статистика
#   POST /api/track                  {v: {розділ: заходів}, ms: {розділ: мс}, s: сесій} — гра надсилає раз на хвилину
#   GET  /api/admin/stats?month=     → заходи, витрати Point, лайки й подяки (лише адмін)
# ────────────────────────────────────────────────────────────────────────
async def city_counts(season: str, ids: list, me_id: str):
    cnt, mine = {}, {}
    async for x in reactions.find({"season": season, "to": {"$in": ids}}, {"to": 1, "from": 1, "kind": 1}):
        c = cnt.setdefault(x["to"], {"like": 0, "dislike": 0})
        if x.get("kind") in c:
            c[x["kind"]] += 1
        if x.get("from") == me_id:
            mine[x["to"]] = x.get("kind")
    return cnt, mine


def thanks_of(data, season: str):
    return [x for x in (data or {}).get("thanks") or [] if str(x.get("date") or "")[:7] == season]


@api.get("/cities")
async def get_cities(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    u = r[0]
    ctx = await dept_context(u)
    data = ctx["data"] or {}
    season = data.get("season") or ctx["today"][:7]
    ids = [p["uid"] for p in ctx["roster"]]
    docs = {d["_id"]: d.get("city") async for d in states.find({"_id": {"$in": ids}}, {"city": 1})}
    cnt, mine = await city_counts(season, ids, u["id"])
    th = thanks_of(data, season)
    day = data.get("date") or ctx["today"]
    out = []
    for p in ctx["roster"]:
        c = docs.get(p["uid"])
        stale = not c or (c.get("season") and c.get("season") != season)   # цього місяця ще не заходив — місто з нуля
        n = cnt.get(p["uid"], {})
        out.append({"uid": p["uid"], "city": None if stale else {"name": c.get("name") or "", "plots": c.get("plots") or [], "best": c.get("best") or 0},
                    "likes": n.get("like", 0), "dislikes": n.get("dislike", 0), "mine": mine.get(p["uid"]),
                    "thanks": len([x for x in th if x.get("to") == p["uid"]]),
                    "thankedToday": any(x.get("from") == u["id"] and x.get("to") == p["uid"] and x.get("date") == day for x in th)})
    return {"season": season, "cities": out, "thanks": int(cfgv(data, "city.thanks") or 0), "thanksDay": THANKS_DAY,
            "thanksLeft": max(0, THANKS_DAY - len([x for x in th if x.get("from") == u["id"] and x.get("date") == day]))}


@api.post("/cities/{to}/react")
async def react_city(to: str, request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    u = r[0]
    key = "react:" + u["id"]
    if not allow(key, 60, 60):
        return too_many(key)
    try:
        b = await read_json(request) or {}
    except ValueError as e:
        return body_error(e)
    kind = b.get("kind") if isinstance(b, dict) else None
    if kind not in ("like", "dislike", "none"):
        return fail(400, "bad_kind", "Невідома реакція")
    ctx = await dept_context(u)
    to = str(to)[:64]
    if to not in {p["uid"] for p in ctx["roster"]}:
        return fail(404, "not_found", "Немає такого гравця")
    if to == u["id"]:
        return fail(400, "self", "Своє місто оцінювати не можна")
    season = (ctx["data"] or {}).get("season") or ctx["today"][:7]
    rid = f"{season}:{u['id']}:{to}"
    if kind == "none":
        await reactions.delete_one({"_id": rid})
    else:
        await reactions.update_one({"_id": rid}, {"$set": {"season": season, "from": u["id"], "to": to, "kind": kind, "at": now()}}, upsert=True)
    cnt, mine = await city_counts(season, [to], u["id"])
    n = cnt.get(to, {})
    return {"uid": to, "likes": n.get("like", 0), "dislikes": n.get("dislike", 0), "mine": mine.get(to)}


VIEW_ID = re.compile(r"^[a-z]{2,16}$")


@api.post("/track")
async def track(request: Request):
    r = await current(request)
    if isinstance(r, Response):
        return r
    u = r[0]
    key = "track:" + u["id"]
    if not allow(key, 30, 60):
        return too_many(key)
    try:
        b = await read_json(request) or {}
    except ValueError as e:
        return body_error(e)
    if not isinstance(b, dict):
        return fail(400, "bad_json", "Некоректний запит")
    inc = {}
    for field, cap in (("v", 500), ("ms", 3_600_000)):
        src = b.get(field) if isinstance(b.get(field), dict) else {}
        for k, v in list(src.items())[:24]:
            if VIEW_ID.match(str(k)) and isinstance(v, (int, float)) and not isinstance(v, bool) and 0 < v <= cap:
                inc[f"{'views' if field == 'v' else 'ms'}.{k}"] = int(v)
    s = b.get("s")
    if isinstance(s, int) and not isinstance(s, bool) and 0 < s <= 20:
        inc["sessions"] = s
    if inc:
        month = kyiv_now().strftime("%Y-%m")
        await visits.update_one({"_id": f"{u['id']}:{month}"}, {"$inc": inc, "$set": {"uid": u["id"], "month": month, "last": now()}}, upsert=True)
    return Response(status_code=204)


@api.get("/admin/stats")
async def admin_stats(request: Request):
    r = await current_admin(request)
    if isinstance(r, Response):
        return r
    ctx = await dept_context(r[0])
    data = ctx["data"] or {}
    month = str(request.query_params.get("month") or kyiv_now().strftime("%Y-%m"))
    if not re.fullmatch(r"\d{4}-\d{2}", month):
        return fail(400, "bad_month", "Місяць — у форматі РРРР-ММ")
    vis = [d async for d in visits.find({"month": month}, {"_id": 0})]
    reacts = [d async for d in reactions.find({"season": month}, {"_id": 0, "from": 1, "to": 1, "kind": 1, "at": 1})]
    th = thanks_of(data, month)
    uids = {d["uid"] for d in vis} | {x["from"] for x in reacts} | {x["to"] for x in reacts} | {x.get("from") for x in th} | {x.get("to") for x in th}
    uids |= {p["uid"] for p in ctx["roster"]}
    names = {x["id"]: x.get("name") or x.get("email", "") async for x in users.find({"id": {"$in": [i for i in uids if i]}}, {"id": 1, "name": 1, "email": 1})}
    team = {p["uid"]: p["team"] for p in ctx["roster"]}
    staff = {p["uid"] for p in ctx["roster"] if p.get("staff")}
    who = lambda i: {"uid": i, "name": names.get(i, "—"), "team": team.get(i), "staff": i in staff}
    spent = []
    if data.get("season") == month:
        for i, st in (data.get("ops") or {}).items():
            if i in team:
                spent.append(dict(who(i), spent=st.get("spent") if isinstance(st.get("spent"), dict) else {}, coins=int(st.get("coins") or 0), pts=int(st.get("pts") or 0)))
    arch = next((s for s in data.get("seasons") or [] if s.get("season") == month), None)
    return {"month": month, "season": data.get("season"),
            "visits": [dict(who(d["uid"]), views=d.get("views") or {}, ms=d.get("ms") or {}, sessions=d.get("sessions") or 0, last=iso(d.get("last"))) for d in vis],
            "spent": spent, "spentTotal": (arch or {}).get("spent"),
            "reactions": [{"from": who(x["from"]), "to": who(x["to"]), "kind": x.get("kind"), "at": iso(x.get("at"))} for x in reacts],
            "thanks": [{"from": who(x.get("from")), "to": who(x.get("to")), "amount": x.get("amount"), "date": x.get("date")} for x in th]}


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
