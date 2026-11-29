"""The designed (HTML) side of an email, in the website's colours (frontend/app/globals.css, light theme).

Mail programs ignore stylesheets and web fonts, so this is tables and inline styles, with no images to block.
The plain-text body stays the source of truth: every line of it appears here, escaped.
"""
from __future__ import annotations

import re
from html import escape

from app.config import settings

PAPER, CARD, INK, SOFT, RULE = "#f3f6f5", "#ffffff", "#101820", "#3a4a55", "#dce3e1"
NEEL, HARBOUR, HARBOUR_INK, HARBOUR_STITCH = "#1d4e6b", "#0b2233", "#f3f6f5", "#a9d2ea"
FONT = "'Instrument Sans','Segoe UI',Helvetica,Arial,sans-serif"
URL = re.compile(r"https?://[^\s<>\"']+[^\s<>\"'.,)]")

# heading for each kind of message, then: button, link hint, footer
COPY = {
    "en": {"password_reset": "Reset your password", "reminder": "Your court reminder", "alert": "Emergency alert",
           "update": "An update on your case", "set": "Set a new password", "open": "Open Rootline",
           "copy": "Or copy this link:", "footer": "Rootline is not a law firm and does not give legal advice."},
    "es": {"password_reset": "Cambie su contraseña", "reminder": "Su recordatorio del tribunal", "alert": "Alerta de emergencia",
           "update": "Novedad sobre su caso", "set": "Crear una contraseña nueva", "open": "Abrir Rootline",
           "copy": "O copie este enlace:", "footer": "Rootline no es un bufete de abogados y no da asesoría legal."},
    "bn": {"password_reset": "আপনার পাসওয়ার্ড বদলান", "reminder": "আপনার আদালতের রিমাইন্ডার", "alert": "জরুরি সতর্কতা",
           "update": "আপনার মামলার খবর", "set": "নতুন পাসওয়ার্ড দিন", "open": "Rootline খুলুন",
           "copy": "অথবা এই লিংকটি কপি করুন:", "footer": "Rootline কোনো আইনি প্রতিষ্ঠান নয় এবং আইনি পরামর্শ দেয় না।"},
    "ht": {"password_reset": "Chanje modpas ou", "reminder": "Rapèl tribinal ou", "alert": "Alèt ijans",
           "update": "Nouvèl sou dosye ou", "set": "Mete yon nouvo modpas", "open": "Louvri Rootline",
           "copy": "Oswa kopye lyen sa a:", "footer": "Rootline pa yon biwo avoka epi li pa bay konsèy legal."},
    "ar": {"password_reset": "أعد تعيين كلمة المرور", "reminder": "تذكير المحكمة", "alert": "تنبيه طوارئ",
           "update": "تحديث بشأن قضيتك", "set": "تعيين كلمة مرور جديدة", "open": "افتح Rootline",
           "copy": "أو انسخ هذا الرابط:", "footer": "Rootline ليس مكتب محاماة ولا يقدم استشارات قانونية."},
}


def heading(kind: str, locale: str) -> str:
    words = COPY.get(locale, COPY["en"])
    if kind.endswith("_alert"):
        return words["alert"]
    return words[kind] if kind in ("password_reset", "reminder") else words["update"]


def _linked(line: str) -> str:
    """Escape a line and turn any address in it into a link."""
    out, last = [], 0
    for found in URL.finditer(line):
        url = escape(found.group(), quote=True)
        out += [escape(line[last:found.start()]), f'<a href="{url}" style="color:{NEEL};word-break:break-all">{url}</a>']
        last = found.end()
    return "".join(out) + escape(line[last:])


def render(body: str, kind: str, locale: str) -> str:
    locale = locale if locale in COPY else "en"
    words = COPY[locale]
    side, direction = ("right", "rtl") if locale == "ar" else ("left", "ltr")
    lines = [re.sub(r"^Rootline(?: alert)?:\s*", "", line.strip()) for line in body.splitlines() if line.strip()]
    # a line that is only an address becomes the button; reset mails use theirs, others open the site
    own = next((line for line in lines if URL.fullmatch(line)), None)
    target = own or f"{settings.web_origin}/{locale}" + ("/home" if kind == "reminder" else "")
    label = words["set"] if kind == "password_reset" else words["open"]
    text = "".join(f'<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:{SOFT}">{_linked(line)}</p>'
                   for line in lines if line != own)
    href = escape(target, quote=True)
    fallback = (f'<p style="margin:22px 0 0;font-size:13px;line-height:1.5;color:{SOFT}">{words["copy"]}<br>'
                f'<a dir="ltr" href="{href}" style="color:{NEEL};word-break:break-all">{href}</a></p>') if own else ""
    title = escape(heading(kind, locale))
    return (
        f"""<!doctype html>
<html lang="{locale}" dir="{direction}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">"""
        f"""<meta name="color-scheme" content="light"><title>{title}</title></head>
<body style="margin:0;padding:0;background:{PAPER};font-family:{FONT};color:{INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{PAPER}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="{direction}"""
        f"""\" style="max-width:560px;background:{CARD};border:1px solid {RULE};border-radius:20px;overflow:hidden">
<tr><td bgcolor="{HARBOUR}" style="background:{HARBOUR};background-image:linear-gradient(150deg,#133753,"""
        f"""{HARBOUR} 55%,#081a27);padding:28px 32px;text-align:{side}">
<div style="font-size:24px;font-weight:700;color:{HARBOUR_INK}">Rootline</div>
<div style="display:inline-block;width:72px;border-top:3px dashed {HARBOUR_STITCH};margin-top:8px;font-size:0;line-height:0">&nbsp;</div>
</td></tr>
<tr><td style="padding:32px;text-align:{side}">
<h1 style="margin:0 0 18px;font-size:26px;line-height:1.25;color:{INK}">{title}</h1>
{text}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:8px"><tr>
<td bgcolor="{NEEL}" style="background:{NEEL};border-radius:10px">
<a href="{href}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none">"""
        f"""{escape(label)}</a>
</td></tr></table>
{fallback}
</td></tr>
<tr><td style="padding:18px 32px 26px;border-top:1px solid {RULE};text-align:{side};font-size:13px;line-height:1.5;color:{SOFT}">"""
        f"""{escape(words["footer"])}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>"""
    )
