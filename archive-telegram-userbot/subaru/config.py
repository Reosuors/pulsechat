# -*- coding: utf-8 -*-
"""
إعدادات سورس سوبارو
حط بياناتك هنا، أو حطها في ملف .env
"""
import os

# python-dotenv اختياري: إذا مش مثبّت (مثل Pydroid) بنقرأ ملف .env يدوياً
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    try:
        _env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
        if os.path.exists(_env_path):
            with open(_env_path, encoding="utf-8") as _f:
                for _line in _f:
                    _line = _line.strip()
                    if not _line or _line.startswith("#") or "=" not in _line:
                        continue
                    _k, _v = _line.split("=", 1)
                    os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))
    except Exception:
        pass

# من موقع https://my.telegram.org/apps
API_ID = int(os.getenv("API_ID", "0") or 0)
API_HASH = os.getenv("API_HASH", "")

SESSION_NAME = os.getenv("SESSION_NAME", "subaru")

# توكن البوت من @BotFather — اعمل بوت جديد بأمر /newbot وانسخ التوكن هنا
# إذا تركته فاضي، اليوزربوت بيشتغل عادي بدون بوت
BOT_TOKEN = os.getenv("BOT_TOKEN", "")

# القناة الرئيسية للسورس — أول ما يشتغل السورس حسابك بينضم لها تلقائياً
MAIN_CHANNEL = os.getenv("MAIN_CHANNEL", "https://t.me/subaru_surce")

# ── الأمان: هالإعدادات بتحمي حسابك من الحظر، لا تنقصها ──
# النقل: التأخير بين كل عضو وعضو بالثواني (10 ثواني + عشوائي حتى 5 ثواني إضافية)
# تيليجرام بيحظر الحسابات اللي بتضيف أعضاء بسرعة، فلا تنقصه عن 10 أبداً
TRANSFER_DELAY = max(10, int(os.getenv("TRANSFER_DELAY", "10") or 10))

# العدد الافتراضي للنقل إذا ما كتبت عدد
DEFAULT_LIMIT = int(os.getenv("DEFAULT_LIMIT", "20"))

# أقصى عدد مسموح بنقله بأمر واحد
MAX_LIMIT = int(os.getenv("MAX_LIMIT", "50"))

# أقصى عدد أعضاء تنقلهم باليوم كامل (حماية من الحظر)
DAILY_TRANSFER_LIMIT = int(os.getenv("DAILY_TRANSFER_LIMIT", "100"))

# الوضع الآمن: True = يفرض كل حدود الأمان حتى لو حاولت تغيرها بالأوامر
SAFE_MODE = os.getenv("SAFE_MODE", "true").lower() in ("true", "1", "yes")

if API_ID == 0 or not API_HASH:
    print("⚠️  تنبيه: لازم تحط API_ID و API_HASH في config.py أو ملف .env")
    print("   جيبهم من: https://my.telegram.org/apps")
