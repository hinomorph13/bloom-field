const tg = window.Telegram.WebApp;
tg.expand();

// Определяем, чье поле открыто (из ссылки ?owner=123 или берем ID самого пользователя)
const urlParams = new URLSearchParams(window.location.search);
const currentUser = tg.initDataUnsafe?.user;
const ownerId = urlParams.get("owner") || currentUser?.id || 12345;
const senderName = currentUser?.first_name || "Друг";

async function loadField() {
    const res = await fetch(`/api/field/${ownerId}`);
    const data = await res.json();
    const fieldEl = document.getElementById("field");
    const titleEl = document.getElementById("title");
    
    fieldEl.innerHTML = "";
    
    if (data.flowers.length === 0) {
        titleEl.innerText = "Земля сухая. Полей ее первым 🌱";
        document.body.classList.remove("blooming");
    } else {
        titleEl.innerText = `Поле оживает! Цветов: ${data.flowers.length}`;
        document.body.classList.add("blooming");
        
        data.flowers.forEach(f => {
            const span = document.createElement("span");
            span.className = "flower";
            span.innerText = f.flower_type;
            span.onclick = () => {
                document.getElementById("note-box").innerText = `«${f.message}» — ${f.sender_name}`;
                if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred("light");
            };
            fieldEl.appendChild(span);
        });
    }
}

async function sendWater() {
    const msgInput = document.getElementById("msg");
    const text = msgInput.value;
    if (!text.trim()) return;

    const res = await fetch("/api/water", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            owner_id: Number(ownerId),
            sender_name: senderName,
            message: text
        })
    });

    if (res.ok) {
        msgInput.value = "";
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
        await loadField();
    } else {
        const err = await res.json();
        alert(err.detail || "Ошибка отправки");
    }
}

loadField();
