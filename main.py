import os
import aiosqlite
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from aiogram import Bot, Dispatcher, types
from aiogram.filters import CommandStart
from aiogram.types import WebAppInfo, InlineKeyboardMarkup, InlineKeyboardButton

BOT_TOKEN = os.getenv("BOT_TOKEN", "")
WEBAPP_URL = os.getenv("WEBAPP_URL", "").rstrip("/")
DB_PATH = "garden.db"

bot = Bot(token=BOT_TOKEN)
dp = Dispatcher()

# Простой фильтр от токсичности (позже можно заменить на ИИ)
BAD_WORDS = ["дурак", "ненавижу", "умри", "спам", "лох"]

async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS flowers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                owner_id INTEGER NOT NULL,
                sender_name TEXT,
                message TEXT NOT NULL,
                flower_type TEXT NOT NULL
            )
        """)
        await db.commit()

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    if BOT_TOKEN and WEBAPP_URL:
        await bot.set_webhook(url=f"{WEBAPP_URL}/webhook", drop_pending_updates=True)
    yield
    await bot.session.close()

app = FastAPI(lifespan=lifespan)

# Команда /start в Telegram-боте
@dp.message(CommandStart())
async def cmd_start(message: types.Message):
    args = message.text.split()
    # Если перешли по ссылке друга (?start=field_12345) — открываем поле этого друга
    if len(args) > 1 and args[1].startswith("field_"):
        target_id = args[1].replace("field_", "")
        url = f"{WEBAPP_URL}?owner={target_id}"
        btn_text = "💧 Полить поле друга"
        msg_text = "Друг поделился с тобой своим тихим полем.\nНапиши ему пару теплых слов — и на его земле расцветет живой цветок!"
    else:
        url = f"{WEBAPP_URL}?owner={message.from_user.id}"
        btn_text = "🌱 Открыть мое поле"
        msg_text = (
            "Привет! Это твое тихое поле.\n"
            "Когда тебе тяжело — нажми «Позвать» внутри поля и отправь ссылку близким. "
            "Каждое теплое слово превратится здесь в живой цветок."
        )

    kb = InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text=btn_text, web_app=WebAppInfo(url=url))
    ]])
    await message.answer(msg_text, reply_markup=kb)

        "Привет! Это твое тихое поле.\n"
        "Когда тебе тяжело — поделись ссылкой на него с близкими. "
        "Каждое теплое слово превратится здесь в живой цветок.",
        reply_markup=kb
    )

# Прием обновлений от Telegram (Webhook)
@app.post("/webhook")
async def telegram_webhook(request: Request):
    update = types.Update.model_validate(await request.json(), context={"bot": bot})
    await dp.feed_update(bot, update)
    return {"ok": True}

# Проверка работы сервера (для пинга, чтобы Render не засыпал)
@app.get("/health")
async def health_check():
    return {"status": "alive"}

# Модель данных при отправке поддержки
class WaterRequest(BaseModel):
    owner_id: int
    sender_name: str
    message: str

# Получить состояние поля
@app.get("/api/field/{owner_id}")
async def get_field(owner_id: int):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT id, sender_name, message, flower_type FROM flowers WHERE owner_id = ?",
            (owner_id,)
        )
        rows = await cursor.fetchall()
        flowers = [dict(row) for row in rows]
        return {"owner_id": owner_id, "flowers": flowers}

# Полить поле (отправить слово поддержки)
@app.post("/api/water")
async def water_field(data: WaterRequest):
    text = data.message.strip()
    if len(text) < 2:
        raise HTTPException(status_code=400, detail="Напишите хотя бы пару теплых слов")
    
    if any(word in text.lower() for word in BAD_WORDS):
        raise HTTPException(status_code=400, detail="Пожалуйста, используйте только бережные слова")

    # Чем длиннее сообщение, тем пышнее растение
    flower_type = "🌸" if len(text) < 30 else ("🌻" if len(text) < 80 else "🌳")

    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO flowers (owner_id, sender_name, message, flower_type) VALUES (?, ?, ?, ?)",
            (data.owner_id, data.sender_name or "Добрый прохожий", text, flower_type)
        )
        await db.commit()

    # Уведомляем владельца поля в Telegram
    try:
        await bot.send_message(
            chat_id=data.owner_id,
            text=f"💧 Кто-то полил твое поле теплыми словами! Вырос новый росток {flower_type}"
        )
    except Exception:
        pass

    return {"status": "ok", "flower_type": flower_type}

# Отдача фронтенда
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def serve_index():
    return FileResponse("static/index.html")
