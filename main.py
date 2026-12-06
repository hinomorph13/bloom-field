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

BAD_WORDS = ["дурак", "ненавижу", "умри", "спам", "лох"]

async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS flowers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                owner_id INTEGER NOT NULL,
                sender_name TEXT,
                message TEXT NOT NULL,
                flower_type TEXT NOT NULL,
                pos_x INTEGER DEFAULT 50
            )
        """)
        # Мягкая миграция для существующей базы, если колонки pos_x еще нет
        try:
            await db.execute("ALTER TABLE flowers ADD COLUMN pos_x INTEGER DEFAULT 50")
        except Exception:
            pass
        await db.commit()

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    if BOT_TOKEN and WEBAPP_URL:
        await bot.set_webhook(url=f"{WEBAPP_URL}/webhook", drop_pending_updates=True)
    yield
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
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT id, sender_name, message, flower_type, pos_x FROM flowers WHERE owner_id = ?",
            (owner_id,)
        )
        rows = await cursor.fetchall()
        flowers = [dict(row) for row in rows]
        return {"owner_id": owner_id, "flowers": flowers}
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
    req.message = validate_warm_message(req.message)  
    text = data.message.strip()
    if len(text) < 2:
        raise HTTPException(status_code=400, detail="Напишите хотя бы пару теплых слов")

    if any(word in text.lower() for word in BAD_WORDS):
        raise HTTPException(status_code=400, detail="Пожалуйста, используйте только бережные слова")

    flower_type = "🌸" if len(text) < 30 else ("🌻" if len(text) < 80 else "🌳")
    safe_pos_x = max(12, min(88, data.pos_x))

    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO flowers (owner_id, sender_name, message, flower_type, pos_x) VALUES (?, ?, ?, ?, ?)",
            (data.owner_id, data.sender_name or "Добрый прохожий", text, flower_type, safe_pos_x)
        )
        await db.commit()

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
