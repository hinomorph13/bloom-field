import re
import os
import asyncpg
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from aiogram import Bot, Dispatcher, types
from aiogram.filters import CommandStart
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton, WebAppInfo

BOT_TOKEN = os.getenv("BOT_TOKEN", "")
WEBAPP_URL = os.getenv("WEBAPP_URL", "")
DATABASE_URL = os.getenv("DATABASE_URL", "")

bot = Bot(token=BOT_TOKEN) if BOT_TOKEN else None
dp = Dispatcher()
db_pool = None

BAD_WORDS = ["дурак", "ненавижу", "умри", "спам", "лох"]

async def init_db():
    global db_pool
    if not DATABASE_URL:
        return
    clean_url = DATABASE_URL.split("?")[0]
    db_pool = await asyncpg.create_pool(clean_url, ssl="require")
    async with db_pool.acquire() as conn:
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS flowers (
                id SERIAL PRIMARY KEY,
                owner_id BIGINT NOT NULL,
                sender_name TEXT NOT NULL,
                message TEXT NOT NULL,
                flower_type TEXT DEFAULT 'daisy',
                pos_x INTEGER DEFAULT 50,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        await conn.execute("ALTER TABLE flowers ADD COLUMN IF NOT EXISTS flower_type TEXT DEFAULT 'daisy'")



@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    if BOT_TOKEN and WEBAPP_URL:
        await bot.set_webhook(url=f"{WEBAPP_URL.rstrip('/')}/webhook", drop_pending_updates=True)
    yield
    if db_pool:
        await db_pool.close()
    if bot:
        await bot.session.close()


app = FastAPI(lifespan=lifespan)

@dp.message(CommandStart())
async def cmd_start(message: types.Message):
    args = message.text.split()
    if len(args) > 1 and args[1].startswith("field_"):
        raw = args[1].replace("field_", "", 1)
        parts = raw.split("__", 1)
        target_id = parts[0]
        owner_name = parts[1].replace("_", "%") if len(parts) > 1 else ""
        url = f"{WEBAPP_URL}?owner={target_id}&name={owner_name}"
        btn_text = "🌱 Полить грядку друга"
        msg_text = "Друг поделился с тобой своей теплой грядкой.\nНапиши ему пару добрых слов — и на его земле расцветет 3D-цветок!"
    else:
        url = f"{WEBAPP_URL}?owner={message.from_user.id}"
        btn_text = "🌱 Открыть мою грядку"
        msg_text = (
            "Привет! Это твоя тихая ферма тепла.\n"
            "Когда тебе тяжело — нажми «Позвать» и отправь ссылку близким. "
            "Каждое теплое слово превратится здесь в живой цветок."
        )


    kb = InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text=btn_text, web_app=WebAppInfo(url=url))
    ]])
    await message.answer(msg_text, reply_markup=kb)

@app.post("/webhook")
async def telegram_webhook(request: Request):
    update = types.Update.model_validate(await request.json(), context={"bot": bot})
    await dp.feed_update(bot, update)
    return {"ok": True}

@app.get("/health")
async def health_check():
    return {"status": "alive"}

class WaterRequest(BaseModel):
    owner_id: int
    sender_name: str
    message: str
    pos_x: int = 50

@app.get("/api/field/{owner_id}")
async def get_field(owner_id: int):
    if not db_pool:
        return {"owner_id": owner_id, "flowers": []}
    async with db_pool.acquire() as conn:
        rows = await conn.fetch(
            "SELECT id, sender_name, message, flower_type, pos_x FROM flowers WHERE owner_id = $1 ORDER BY id ASC",
            owner_id
        )
    return {"owner_id": owner_id, "flowers": [dict(r) for r in rows]}

import re
from fastapi import HTTPException

WARM_ROOTS = (
    "рядом", "держ", "люб", "обним", "верю", "сил", "тепл", "свет", "хорош",
    "справ", "получит", "береж", "спасиб", "поддерж", "радост", "счаст",
    "улыб", "вдохнов", "горж", "цен", "дорог", "друг", "родн", "солнц",
    "спокой", "мир", "добр", "нежн", "ласк", "побед", "верн", "надежд",
    "помог", "помощ", "здоров", "уют", "гре", "согре", "лучш", "молод",
    "умниц", "прекрасн", "чудес", "замечательн", "классн", "крут", "верь",
    "не груст", "не сдавай", "все будет", "всё будет", "ты сможеш", "ты не од",
    "поруч", "трима", "коха", "обійм", "вірю", "щир", "дяку", "підтрим",
    "love", "hug", "care", "support", "proud", "strong", "believe", "warm", "here for you"
)

def validate_warm_message(text: str) -> str:
    clean = " ".join(text.strip().split())
    letters = re.findall(r"[а-яА-ЯёЁіІїЇєЄa-zA-Z]", clean)

    if len(letters) < 4:
        raise HTTPException(
            status_code=400,
            detail="Напиши хотя бы несколько настоящих слов поддержки 🌱"
        )

    if re.search(r"(.)\1{3,}", clean.lower()):
        raise HTTPException(
            status_code=400,
            detail="Похоже на случайный набор букв — поделись искренним теплом 💛"
        )

    low = clean.lower()
    if not any(root in low for root in WARM_ROOTS):
        raise HTTPException(
            status_code=400,
            detail="Добавь в сообщение немного тепла, заботы или слов поддержки ✨"
        )

    return clean

@app.post("/api/water")
async def water_field(data: WaterRequest):
    data.message = validate_warm_message(data.message) 
    text = data.message.strip()
    if len(text) < 2:
        raise HTTPException(status_code=400, detail="Напишите хотя бы пару теплых слов")

    if any(word in text.lower() for word in BAD_WORDS):
        raise HTTPException(status_code=400, detail="Пожалуйста, используйте только бережные слова")

    flower_type = "🌸" if len(text) < 30 else ("🌻" if len(text) < 80 else "🌳")
    safe_pos_x = max(12, min(88, data.pos_x))

    if not db_pool:
        raise HTTPException(status_code=500, detail="База данных не подключена")
    async with db_pool.acquire() as conn:
        await conn.execute(
            "INSERT INTO flowers (owner_id, sender_name, message, flower_type, pos_x) VALUES ($1, $2, $3, $4, $5)",
            data.owner_id, data.sender_name or "Добрый прохожий", text, flower_type, safe_pos_x
        )


    try:
        await bot.send_message(
            chat_id=data.owner_id,
            text=f"💧 Кто-то полил твою грядку теплыми словами! Вырос новый росток {flower_type}"
        )
    except Exception:
        pass

    return {"status": "ok", "flower_type": flower_type}

app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def serve_index():
    return FileResponse("static/index.html")
