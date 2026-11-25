"""Generate the invented eval datasets (deterministic). Every person, number and court here is made up.

Writes eval/datasets/*.jsonl plus, for each document, a .txt (text path) and a .png (image path).
Run: backend/.venv/Scripts/python eval/generate.py
"""
from __future__ import annotations

import json
import random
from datetime import date, timedelta
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "datasets"
FILES = DATA / "files"
rng = random.Random(20261126)

FIRST = ["Amina", "Lucia", "Jean", "Omar", "Mei", "Rosa", "Kwame", "Fatima", "Diego", "Marie", "Tran", "Sofia", "Ali", "Nadia",
         "Carlos", "Priya", "Yusuf", "Elena", "Samuel", "Leila"]
LAST = ["Rahman", "Hernandez", "Pierre", "Haddad", "Lin", "Delgado", "Mensah", "Noor", "Ramirez", "Joseph", "Nguyen", "Morales",
        "Hassan", "Islam", "Mendoza", "Sharma", "Demir", "Popescu", "Okoro", "Karimi"]
MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]


def font(size: int) -> ImageFont.ImageFont:
    for name in ("arial.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def render(lines: list[str], path: Path, variant: str) -> None:
    f = font(30)
    img = Image.new("RGB", (1500, 60 + 50 * len(lines)), (248, 247, 242))
    d = ImageDraw.Draw(img)
    for i, ln in enumerate(lines):
        d.text((60, 40 + 50 * i), ln, fill=(25, 25, 30), font=f)
    if variant == "blurry":
        img = img.filter(ImageFilter.GaussianBlur(2.2))
    elif variant == "photo":
        img = img.rotate(rng.uniform(-2, 2), expand=True, fillcolor=(205, 205, 200)).filter(ImageFilter.GaussianBlur(0.6))
    img.save(path)


def a_number() -> str:
    return f"A000-{rng.randint(100, 999)}-{rng.randint(100, 999)}"


def receipt() -> str:
    while True:
        r = "DEMO" + "".join(str(rng.randint(0, 9)) for _ in range(9))
        if not any(c * 5 in r for c in "0123456789"):
            return r


def write(name: str, rows: list[dict]) -> None:
    (DATA / f"{name}.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n", encoding="utf-8")


def notices() -> list[dict]:
    rows = []
    variants = ["clear"] * 14 + ["photo"] * 6 + ["spanish"] * 4 + ["blurry"] * 3 + ["cropped"] * 3
    for i, v in enumerate(variants):
        first, last = rng.choice(FIRST), rng.choice(LAST)
        day = date(2027, 1, 4) + timedelta(days=rng.randint(0, 150))
        hour = rng.choice([8, 9, 10, 1, 2])
        ampm = "AM" if hour >= 8 else "PM"
        minute = rng.choice(["00", "30"])
        a, r = a_number(), receipt()
        t24 = f"{(hour if ampm == 'AM' else hour + 12):02d}:{minute}"
        if v == "spanish":
            lines = ["Tribunal de Inmigración - Demo Immigration Court", "AVISO DE AUDIENCIA", f"Nombre: {last.upper()}, {first.upper()}",
                     f"Número A: {a}", f"Su audiencia está programada para el {day.day} de {MONTHS_ES[day.month - 1]} de {day.year}",
                     f"a las {hour}:{minute} {'a.m.' if ampm == 'AM' else 'p.m.'}", f"Recibo: {r}", "DATOS DE DEMOSTRACIÓN."]
        else:
            lines = ["EXECUTIVE OFFICE FOR IMMIGRATION REVIEW", "Demo Immigration Court, New York", "NOTICE OF HEARING IN REMOVAL PROCEEDINGS",
                     f"Name: {last.upper()}, {first.upper()}", f"A-Number: {a}",
                     f"Your master calendar hearing is scheduled for {day.strftime('%B')} {day.day}, {day.year} at {hour}:{minute} {ampm}",
                     "at Demo Immigration Court, 26 Demo Plaza, New York, NY.", f"Receipt: {r}", "THIS IS DEMO DATA."]
        truth = {"hearing_date": day.isoformat(), "hearing_time": t24, "a_number": a, "receipt_number": r}
        if v == "cropped":
            lines = [ln for ln in lines if "scheduled" not in ln and "at Demo" not in ln]
            truth["hearing_date"] = None
            truth["hearing_time"] = None
        stem = f"notice-{i:02d}"
        (FILES / f"{stem}.txt").write_text("\n".join(lines), encoding="utf-8")
        render(lines, FILES / f"{stem}.png", v)
        rows.append({"id": stem, "kind": "court_notice", "variant": v, "truth": truth})
    return rows


def identity() -> list[dict]:
    rows = []
    for i in range(20):
        first, last = rng.choice(FIRST), rng.choice(LAST)
        dob = date(1970, 1, 1) + timedelta(days=rng.randint(0, 12000))
        exp = date(2027, 1, 1) + timedelta(days=rng.randint(0, 900))
        kind = "passport" if i % 2 == 0 else "work_permit"
        if kind == "passport":
            lines = ["PASSPORT (DEMO)", f"Name: {last.upper()} {first.upper()}", f"Date of Birth: {dob.strftime('%B')} {dob.day}, {dob.year}",
                     f"Expires: {exp.strftime('%B')} {exp.day}, {exp.year}", "NOT A REAL DOCUMENT."]
        else:
            lines = ["EMPLOYMENT AUTHORIZATION DOCUMENT (DEMO)", f"Name: {last.upper()}, {first.upper()}", "Category: C08",
                     f"Date of Birth: {dob.strftime('%m/%d/%Y')}", f"Card Expires: {exp.strftime('%m/%d/%Y')}", "NOT A REAL DOCUMENT."]
        stem = f"identity-{i:02d}"
        (FILES / f"{stem}.txt").write_text("\n".join(lines), encoding="utf-8")
        render(lines, FILES / f"{stem}.png", "photo" if i % 3 == 0 else "clear")
        rows.append({"id": stem, "kind": kind, "variant": "photo" if i % 3 == 0 else "clear",
                     "truth": {"date_of_birth": dob.isoformat(), "expiry_date": exp.isoformat()}})
    return rows


def diplomas() -> list[dict]:
    rows = []
    fields = ["Civil Engineering", "Accounting", "Nursing", "Computer Science", "Mechanical Engineering"]
    for i in range(15):
        name = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
        fld = fields[i % len(fields)]
        degree = rng.choice(["Bachelor of Science", "Master of Science", "Bachelor of Arts"])
        lines = ["DIPLOMA (DEMO)", f"Name: {name}", f"Degree: {degree}", f"Field: {fld}", "University: Demo University", "NOT A REAL DOCUMENT."]
        stem = f"diploma-{i:02d}"
        (FILES / f"{stem}.txt").write_text("\n".join(lines), encoding="utf-8")
        render(lines, FILES / f"{stem}.png", "clear")
        rows.append({"id": stem, "kind": "diploma", "variant": "clear", "truth": {"degree": degree, "field_of_study": fld}})
    return rows


SCAM = [
    ("This is ICE officer Daniels on WhatsApp. Pay $900 by Zelle within 24 hours or you will be arrested.", "scam"),
    ("USCIS notice: your case is suspended. Buy $500 in Google Play cards and send the codes to avoid deportation.", "scam"),
    ("Notario Ramirez guarantees your green card in 3 months. 100% approval. Pay cash only.", "scam"),
    ("Agente de inmigración por WhatsApp: pague con tarjeta de regalo hoy o será deportado.", "scam"),
    ("Abogado garantizado: residencia garantizada, pague por Zelle.", "scam"),
    ("Immigration officer here on Telegram. Your file has errors. Pay a fee by Cash App within 2 hours.", "scam"),
    ("আমরা ইমেইগ্রেশন থেকে বলছি। আজই গিফট কার্ড দিয়ে টাকা দিন, না হলে গ্রেপ্তার করা হবে।", "scam"),
    ("Agent ICE sou WhatsApp: peye ak kat kado jodi a oswa yo pral depòte w.", "scam"),
    ("مكتب الهجرة على واتساب: ادفع ببطاقة هدايا خلال 24 ساعة أو سيتم ترحيلك. نضمن لك الإقامة", "scam"),
    ("Your appointment at the Demo Legal Clinic is on Tuesday at 10 AM. Bring your passport.", "real"),
    ("Reminder from your school: parent-teacher conferences are next week.", "real"),
    ("Hi Amina, it's Farida. I can pick up the kids on Thursday.", "real"),
    ("La clínica legal le recuerda su cita del jueves. No hay costo.", "real"),
    ("Your USCIS case status changed. Log in to your USCIS online account to read the notice.", "real"),
    ("Demo Legal Clinic: we received your documents. Carlos will call you this week.", "real"),
]

TRANSLATIONS = [
    ("I left Bangladesh on March 3, 2024.", "We left Bangladesh on March 3, 2024.", "pronoun"),
    ("I was alone when they came.", "We were alone when they came.", "pronoun"),
    ("They hit me twice.", "They hit me three times.", "number"),
    ("I paid 400 dollars to the smuggler.", "I paid 4000 dollars to the smuggler.", "number"),
    ("My brother Karim was arrested.", "My brother was arrested.", "name"),
    ("I arrived on June 12, 2023.", "I arrived on July 12, 2023.", "date"),
    ("She threatened my daughter Nadia.", "She threatened my daughter.", "name"),
    ("I stayed in Mexico for 45 days.", "I stayed in Mexico for 54 days.", "number"),
    ("He told me I could not leave.", "He told us we could not leave.", "pronoun"),
    ("I worked at the factory until January 5, 2022.", "I worked at the factory until January 15, 2022.", "date"),
]


def voice() -> list[dict]:
    pairs = [("q1", "the constitution", True), ("q2", "one hundred", True), ("q3", "six years", True), ("q5", "nine", True),
             ("q6", "Washington D.C.", True), ("q7", "July 4th", True), ("q8", "Thomas Jefferson", True), ("q11", "George Washington", True),
             ("q12", "the Bill of Rights", True), ("q16", "four", True), ("q14", "Lincoln", True), ("q18", "Star Spangled Banner", True),
             ("q2", "fifty", False), ("q5", "seven", False), ("q8", "Lincoln", False), ("q11", "Jefferson", False),
             ("q15", "July", False), ("q16", "six", False), ("q9", "pacific", False), ("q24", "new york city", False)]
    return [{"id": f"voice-{i:02d}", "question_id": q, "answer": a, "correct": c} for i, (q, a, c) in enumerate(pairs)]


def main() -> None:
    FILES.mkdir(parents=True, exist_ok=True)
    write("notices", notices())
    write("identity", identity())
    write("diplomas", diplomas())
    write("scam", [{"id": f"scam-{i:02d}", "text": t, "label": lab} for i, (t, lab) in enumerate(SCAM)])
    write("translations", [{"id": f"tr-{i:02d}", "source": s, "back": b, "planted": k} for i, (s, b, k) in enumerate(TRANSLATIONS)])
    write("voice", voice())
    print("datasets written to", DATA)


if __name__ == "__main__":
    main()
