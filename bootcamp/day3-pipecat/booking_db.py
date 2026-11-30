"""Booking store for the Riverside Demo School helpdesk (fictional, for practice).

The bot's functions call this module. It keeps appointment slots and bookings
in a small SQLite database file, bookings.db, next to this file. The file is
created the first time it is needed, and it always holds slots for the next
14 days:

    Monday to Friday   10:00, 11:00, 12:00 and 15:00
    Saturday           10:00 and 11:00
    Sunday             no slots

Each slot can be booked once for a 'campus visit' and once for a
'parent-teacher meeting'.

When a request breaks a rule (a past date, a Sunday, a slot that is taken),
the functions raise BookingError with a short, friendly message. The bot sends
that message to the LLM, which explains it to the caller.

See all bookings:  python booking_db.py
"""

import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

DB_PATH = Path(os.getenv("BOOKINGS_DB_PATH") or Path(__file__).with_name("bookings.db"))

INDIA_TIME = timezone(timedelta(hours=5, minutes=30), "IST")  # India has no daylight saving
BOOKING_WINDOW_DAYS = 14
APPOINTMENT_TYPES = ("campus visit", "parent-teacher meeting")
WEEKDAY_SLOTS = ("10:00", "11:00", "12:00", "15:00")
SATURDAY_SLOTS = ("10:00", "11:00")
BOOKING_ID_PREFIX = "RDS-"
BOOKING_ID_OFFSET = 1000  # the first booking is RDS-1001

SCHEMA = """
CREATE TABLE IF NOT EXISTS slots (
    date             TEXT NOT NULL,   -- YYYY-MM-DD
    time             TEXT NOT NULL,   -- HH:MM, 24-hour clock
    appointment_type TEXT NOT NULL,
    PRIMARY KEY (date, time, appointment_type)
);
CREATE TABLE IF NOT EXISTS bookings (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             TEXT NOT NULL,
    date             TEXT NOT NULL,
    time             TEXT NOT NULL,
    appointment_type TEXT NOT NULL,
    status           TEXT NOT NULL DEFAULT 'booked',   -- 'booked' or 'cancelled'
    created_at       TEXT NOT NULL
);
-- A slot can have only one active booking. This stops double booking even
-- when two bot sessions try to book the same slot at the same moment.
CREATE UNIQUE INDEX IF NOT EXISTS one_booking_per_slot
    ON bookings (date, time, appointment_type) WHERE status = 'booked';
"""

FREE_SLOTS_SQL = """
SELECT time, appointment_type FROM slots
WHERE date = :date
  AND (:kind IS NULL OR appointment_type = :kind)
  AND NOT EXISTS (
      SELECT 1 FROM bookings
      WHERE bookings.date = slots.date
        AND bookings.time = slots.time
        AND bookings.appointment_type = slots.appointment_type
        AND bookings.status = 'booked')
ORDER BY time, appointment_type
"""


class BookingError(Exception):
    """A request that breaks a booking rule. The message is safe to say to the caller."""


# ---------------------------------------------------------------------------
# Dates and the booking window
# ---------------------------------------------------------------------------
def now_in_india() -> datetime:
    return datetime.now(INDIA_TIME)


def describe_date(day: date) -> str:
    """For example: Monday, 30 November 2026."""
    return f"{day:%A}, {day.day} {day:%B} {day.year}"


def bookable_dates(today: date | None = None) -> list[date]:
    """Today and the next 13 days. Without a date, today is the date in India now."""
    today = today or now_in_india().date()
    return [today + timedelta(days=offset) for offset in range(BOOKING_WINDOW_DAYS)]


def slot_times_for(day: date) -> tuple[str, ...]:
    weekday = day.weekday()  # Monday is 0, Saturday is 5, Sunday is 6
    if weekday == 6:
        return ()
    if weekday == 5:
        return SATURDAY_SLOTS
    return WEEKDAY_SLOTS


# ---------------------------------------------------------------------------
# The three functions the bot uses
# ---------------------------------------------------------------------------
def check_available_slots(date: str, appointment_type: str | None = None) -> list[dict]:
    """Free slots on one date: [{"time": "10:00", "appointment_type": "campus visit"}, ...]."""
    day = _parse_bookable_date(date)
    kind = _parse_appointment_type(appointment_type) if appointment_type else None
    with _open_db() as db:
        return _free_slots(db, day, kind)


def book_appointment(name: str, date: str, time: str, appointment_type: str) -> dict:
    """Book one free slot and return the booking, including its id (for example RDS-1001)."""
    first_name = _parse_name(name)
    day = _parse_bookable_date(date)
    slot_time = _parse_time(time)
    kind = _parse_appointment_type(appointment_type)

    with _open_db() as db:
        rows = db.execute(
            "SELECT time FROM slots WHERE date = ? AND appointment_type = ? ORDER BY time",
            (day.isoformat(), kind),
        )
        slot_times = [row["time"] for row in rows]
        if slot_time not in slot_times:
            raise BookingError(
                f"{slot_time} is not a slot on {day:%A}. "
                f"The slots on {day:%A} are {_join(slot_times)}."
            )
        if _has_passed(day, slot_time):
            raise BookingError(f"{slot_time} today has already passed. Please choose a later slot.")
        try:
            cursor = db.execute(
                "INSERT INTO bookings (name, date, time, appointment_type, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (first_name, day.isoformat(), slot_time, kind, now_in_india().isoformat()),
            )
        except sqlite3.IntegrityError:  # raised by the one_booking_per_slot index
            raise BookingError(_already_booked_message(db, day, slot_time, kind)) from None

    return {
        "booking_id": _booking_id(cursor.lastrowid),
        "name": first_name,
        "date": day.isoformat(),
        "day": f"{day:%A}",
        "time": slot_time,
        "appointment_type": kind,
        "status": "booked",
    }


def cancel_booking(booking_id: str) -> dict:
    """Cancel a booking by its id, for example RDS-1001. The slot becomes free again."""
    row_id = _parse_booking_id(booking_id)
    display_id = _booking_id(row_id)
    with _open_db() as db:
        booking = db.execute("SELECT * FROM bookings WHERE id = ?", (row_id,)).fetchone()
        if booking is None:
            raise BookingError(f"There is no booking with the id {display_id}. Please check it.")
        if booking["status"] == "cancelled":
            raise BookingError(f"Booking {display_id} is already cancelled.")
        db.execute("UPDATE bookings SET status = 'cancelled' WHERE id = ?", (row_id,))

    day = datetime.strptime(booking["date"], "%Y-%m-%d").date()
    return {
        "booking_id": display_id,
        "date": booking["date"],
        "day": f"{day:%A}",
        "time": booking["time"],
        "appointment_type": booking["appointment_type"],
        "status": "cancelled",
    }


# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------
@contextmanager
def _open_db():
    """Open a new connection for every call, so each bot session and thread gets its own."""
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    try:
        db.executescript(SCHEMA)
        _seed_slots(db)
        db.commit()
        yield db
        db.commit()
    finally:
        db.close()


def _seed_slots(db: sqlite3.Connection) -> None:
    """Add slots for every day in the booking window. Existing slots are left alone."""
    rows = [
        (day.isoformat(), slot_time, kind)
        for day in bookable_dates()
        for slot_time in slot_times_for(day)
        for kind in APPOINTMENT_TYPES
    ]
    db.executemany(
        "INSERT OR IGNORE INTO slots (date, time, appointment_type) VALUES (?, ?, ?)", rows
    )


def _free_slots(db: sqlite3.Connection, day: date, kind: str | None) -> list[dict]:
    rows = db.execute(FREE_SLOTS_SQL, {"date": day.isoformat(), "kind": kind})
    return [
        {"time": row["time"], "appointment_type": row["appointment_type"]}
        for row in rows
        if not _has_passed(day, row["time"])
    ]


def _already_booked_message(db: sqlite3.Connection, day: date, slot_time: str, kind: str) -> str:
    message = f"Sorry, {slot_time} on {describe_date(day)} is already booked for a {kind}."
    free_times = [slot["time"] for slot in _free_slots(db, day, kind)]
    if free_times:
        return f"{message} Free {kind} slots that day: {_join(free_times)}."
    return f"{message} There are no other free {kind} slots that day."


# ---------------------------------------------------------------------------
# Checking what the LLM sends us
# ---------------------------------------------------------------------------
def _parse_bookable_date(text: str | None) -> date:
    if not text:
        raise BookingError("Please give a date in YYYY-MM-DD format, for example 2026-12-01.")
    try:
        day = datetime.strptime(str(text).strip(), "%Y-%m-%d").date()
    except ValueError:
        raise BookingError(
            f"'{text}' is not a date in YYYY-MM-DD format, for example 2026-12-01."
        ) from None

    today = now_in_india().date()
    last_open_day = max(d for d in bookable_dates(today) if slot_times_for(d))  # not a Sunday
    if day < today:
        raise BookingError(
            f"{describe_date(day)} has already passed. Today is {describe_date(today)}."
        )
    if day > last_open_day:
        raise BookingError(
            f"Bookings are open only until {describe_date(last_open_day)}. "
            "Please choose an earlier day."
        )
    if day.weekday() == 6:
        raise BookingError(
            f"{describe_date(day)} is a Sunday. The school is closed on Sundays, so there are "
            "no slots. Please choose a day from Monday to Saturday."
        )
    return day


def _parse_time(text: str | None) -> str:
    """Accept '15:00', '15', '3 pm' or '3:00 p.m.' and return '15:00'."""
    cleaned = " ".join(str(text or "").upper().replace(".", "").split())
    for time_format in ("%H:%M", "%H", "%I:%M %p", "%I %p", "%I:%M%p", "%I%p"):
        try:
            return datetime.strptime(cleaned, time_format).strftime("%H:%M")
        except ValueError:
            continue
    raise BookingError(f"'{text}' is not a time I understand. Please use HH:MM, for example 15:00.")


def _parse_appointment_type(text: str | None) -> str:
    wanted = str(text or "").strip().lower().replace("-", " ")
    for kind in APPOINTMENT_TYPES:
        if wanted == kind.replace("-", " "):
            return kind
    raise BookingError(
        f"'{text}' is not an appointment type. Please choose 'campus visit' or "
        "'parent-teacher meeting'."
    )


def _parse_name(text: str | None) -> str:
    name = " ".join(str(text or "").split())
    if not name:
        raise BookingError("Please ask the caller for their first name.")
    if len(name) > 40 or any(character.isdigit() for character in name):
        raise BookingError("Please give only the caller's first name, with no numbers.")
    return name


def _parse_booking_id(text: str | None) -> int:
    digits = re.sub(r"\D", "", str(text or ""))  # 'RDS-1001', 'rds 1001' and '1001' all work
    if not digits:
        raise BookingError("Please give the booking id, for example RDS-1001.")
    if len(digits) > 9:  # a number this long is not an id, and SQLite cannot store it
        raise BookingError(f"'{text}' is not a booking id. A booking id looks like RDS-1001.")
    return int(digits) - BOOKING_ID_OFFSET


def _booking_id(row_id: int) -> str:
    return f"{BOOKING_ID_PREFIX}{row_id + BOOKING_ID_OFFSET}"


def _has_passed(day: date, slot_time: str) -> bool:
    now = now_in_india()
    return day == now.date() and slot_time <= now.strftime("%H:%M")


def _join(items: list[str]) -> str:
    """['10:00', '11:00', '12:00'] becomes '10:00, 11:00 and 12:00'."""
    if len(items) <= 1:
        return "".join(items) or "none"
    return ", ".join(items[:-1]) + " and " + items[-1]


if __name__ == "__main__":
    with _open_db() as connection:
        bookings = connection.execute("SELECT * FROM bookings ORDER BY id").fetchall()
    print(f"Database: {DB_PATH}")
    if not bookings:
        print("No bookings yet.")
    for row in bookings:
        print(
            f"{_booking_id(row['id'])}  {row['date']} {row['time']}  "
            f"{row['appointment_type']:<23} {row['name']:<15} {row['status']}"
        )
