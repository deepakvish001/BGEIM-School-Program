"""Unit tests for booking_db.py. The clock is fixed at Monday 30 November 2026, 9:00 am."""

import sqlite3
from contextlib import closing
from datetime import timedelta

import pytest

import booking_db
from booking_db import BookingError

TODAY = "2026-11-30"  # Monday
TUESDAY = "2026-12-01"
SATURDAY = "2026-12-05"
SUNDAY = "2026-12-06"
LAST_SATURDAY = "2026-12-12"  # the last bookable day; Sunday 13 December has no slots
AFTER_WINDOW = "2026-12-14"


def times(slots, appointment_type=None):
    return [s["time"] for s in slots if appointment_type in (None, s["appointment_type"])]


def query(db_path, sql):
    with closing(sqlite3.connect(db_path)) as db:
        return db.execute(sql).fetchall()


# --- seeding ---------------------------------------------------------------
def test_database_file_is_created_and_seeded_for_14_days(fresh_db):
    assert not fresh_db.exists()
    booking_db.check_available_slots(TUESDAY)
    assert fresh_db.exists()

    rows = query(fresh_db, "SELECT date, time, appointment_type FROM slots")
    dates = sorted({row[0] for row in rows})

    # 14 days minus 2 Sundays = 12 days; 10 weekdays x 4 slots + 2 Saturdays x 2 slots,
    # and each slot exists once for each of the 2 appointment types.
    assert len(dates) == 12
    assert dates[0] == TODAY and dates[-1] == LAST_SATURDAY
    assert SUNDAY not in dates and "2026-12-13" not in dates
    assert len(rows) == (10 * 4 + 2 * 2) * 2


def test_weekday_has_four_slots_for_each_type():
    slots = booking_db.check_available_slots(TUESDAY)
    for kind in booking_db.APPOINTMENT_TYPES:
        assert times(slots, kind) == ["10:00", "11:00", "12:00", "15:00"]


def test_saturday_has_two_slots():
    slots = booking_db.check_available_slots(SATURDAY, "parent-teacher meeting")
    assert slots == [
        {"time": "10:00", "appointment_type": "parent-teacher meeting"},
        {"time": "11:00", "appointment_type": "parent-teacher meeting"},
    ]


def test_filter_by_type_accepts_loose_spelling():
    slots = booking_db.check_available_slots(TUESDAY, "Parent Teacher Meeting")
    assert {s["appointment_type"] for s in slots} == {"parent-teacher meeting"}
    assert len(slots) == 4


def test_seeding_moves_forward_with_the_calendar(clock):
    clock.now = clock.now + timedelta(days=7)  # Monday 7 December
    assert times(booking_db.check_available_slots("2026-12-19", "campus visit")) == [
        "10:00",
        "11:00",
    ]
    with pytest.raises(BookingError, match="already passed"):
        booking_db.check_available_slots(TUESDAY)


# --- date and type validation ---------------------------------------------------
def test_sunday_is_rejected():
    with pytest.raises(BookingError, match="Sunday, 6 December 2026 is a Sunday"):
        booking_db.check_available_slots(SUNDAY)


def test_past_date_is_rejected():
    with pytest.raises(BookingError, match="has already passed. Today is Monday, 30 November"):
        booking_db.check_available_slots("2026-11-29")


def test_date_after_the_window_is_rejected():
    # The window ends on Sunday 13 December, which has no slots, so the message names
    # the last day that does.
    with pytest.raises(BookingError, match="open only until Saturday, 12 December 2026"):
        booking_db.check_available_slots(AFTER_WINDOW)


def test_bookable_dates_can_start_from_a_given_day():
    days = booking_db.bookable_dates(booking_db.date(2027, 1, 4))
    assert len(days) == 14
    assert (days[0].isoformat(), days[-1].isoformat()) == ("2027-01-04", "2027-01-17")
    assert booking_db.bookable_dates()[0].isoformat() == TODAY  # default: today in India


@pytest.mark.parametrize("bad_date", ["tomorrow", "30-11-2026", "2026/12/01", "kal", "", None])
def test_date_must_be_yyyy_mm_dd(bad_date):
    with pytest.raises(BookingError, match="YYYY-MM-DD"):
        booking_db.check_available_slots(bad_date)


def test_unknown_appointment_type_is_rejected():
    with pytest.raises(BookingError, match="'exam' is not an appointment type"):
        booking_db.check_available_slots(TUESDAY, "exam")


def test_slots_that_passed_today_are_hidden(clock):
    clock.now = clock.now.replace(hour=11, minute=30)
    assert times(booking_db.check_available_slots(TODAY, "campus visit")) == ["12:00", "15:00"]


# --- booking ---------------------------------------------------------------
def test_book_returns_the_booking_with_an_id():
    booking = booking_db.book_appointment("Priya", TUESDAY, "10:00", "campus visit")
    assert booking == {
        "booking_id": "RDS-1001",
        "name": "Priya",
        "date": TUESDAY,
        "day": "Tuesday",
        "time": "10:00",
        "appointment_type": "campus visit",
        "status": "booked",
    }
    second = booking_db.book_appointment("Rahul", TUESDAY, "11:00", "campus visit")
    assert second["booking_id"] == "RDS-1002"


def test_booked_slot_is_no_longer_free_for_that_type_only():
    booking_db.book_appointment("Priya", TUESDAY, "10:00", "campus visit")
    slots = booking_db.check_available_slots(TUESDAY)
    assert times(slots, "campus visit") == ["11:00", "12:00", "15:00"]
    assert times(slots, "parent-teacher meeting") == ["10:00", "11:00", "12:00", "15:00"]


def test_double_booking_is_rejected_and_lists_free_slots():
    booking_db.book_appointment("Priya", TUESDAY, "10:00", "campus visit")
    with pytest.raises(BookingError) as error:
        booking_db.book_appointment("Rahul", TUESDAY, "10:00", "campus visit")
    message = str(error.value)
    assert "10:00 on Tuesday, 1 December 2026 is already booked for a campus visit" in message
    assert "Free campus visit slots that day: 11:00, 12:00 and 15:00." in message


def test_double_booking_when_the_day_is_full():
    booking_db.book_appointment("Priya", SATURDAY, "10:00", "campus visit")
    booking_db.book_appointment("Rahul", SATURDAY, "11:00", "campus visit")
    with pytest.raises(BookingError, match="no other free campus visit slots"):
        booking_db.book_appointment("Meera", SATURDAY, "11:00", "campus visit")


@pytest.mark.parametrize(
    ("spoken", "expected"),
    [
        ("15:00", "15:00"),
        ("3 pm", "15:00"),
        ("3:00 PM", "15:00"),
        ("10:00 a.m.", "10:00"),
        ("12", "12:00"),
    ],
)
def test_common_time_formats_are_understood(spoken, expected):
    assert booking_db.book_appointment("Priya", TUESDAY, spoken, "campus visit")["time"] == expected


def test_time_that_is_not_a_slot_is_rejected():
    with pytest.raises(BookingError, match="10:30 is not a slot on Tuesday"):
        booking_db.book_appointment("Priya", TUESDAY, "10:30", "campus visit")
    with pytest.raises(BookingError, match="The slots on Saturday are 10:00 and 11:00"):
        booking_db.book_appointment("Priya", SATURDAY, "15:00", "campus visit")


def test_time_in_words_is_rejected():
    with pytest.raises(BookingError, match="HH:MM"):
        booking_db.book_appointment("Priya", TUESDAY, "after lunch", "campus visit")


def test_time_that_passed_today_cannot_be_booked(clock):
    clock.now = clock.now.replace(hour=11, minute=30)
    with pytest.raises(BookingError, match="today has already passed"):
        booking_db.book_appointment("Priya", TODAY, "10:00", "campus visit")
    assert (
        booking_db.book_appointment("Priya", TODAY, "12:00", "campus visit")["status"] == "booked"
    )


def test_booking_needs_an_appointment_type():
    with pytest.raises(BookingError, match="not an appointment type"):
        booking_db.book_appointment("Priya", TUESDAY, "10:00", None)


def test_sunday_and_past_dates_cannot_be_booked():
    with pytest.raises(BookingError, match="is a Sunday"):
        booking_db.book_appointment("Priya", SUNDAY, "10:00", "campus visit")
    with pytest.raises(BookingError, match="already passed"):
        booking_db.book_appointment("Priya", "2026-11-27", "10:00", "campus visit")


@pytest.mark.parametrize("empty_name", ["", "   ", None])
def test_booking_needs_a_first_name(empty_name):
    with pytest.raises(BookingError, match="first name"):
        booking_db.book_appointment(empty_name, TUESDAY, "10:00", "campus visit")


def test_booking_refuses_numbers_in_the_name():
    with pytest.raises(BookingError, match="only the caller's first name"):
        booking_db.book_appointment("Priya 9876543210", TUESDAY, "10:00", "campus visit")


# --- cancelling ------------------------------------------------------------
def test_cancel_frees_the_slot():
    booking = booking_db.book_appointment("Priya", TUESDAY, "10:00", "campus visit")
    result = booking_db.cancel_booking(booking["booking_id"])
    assert result == {
        "booking_id": "RDS-1001",
        "date": TUESDAY,
        "day": "Tuesday",
        "time": "10:00",
        "appointment_type": "campus visit",
        "status": "cancelled",
    }
    assert "10:00" in times(booking_db.check_available_slots(TUESDAY), "campus visit")


@pytest.mark.parametrize("spoken_id", ["RDS-1001", "rds 1001", "1001", "R D S 1 0 0 1"])
def test_cancel_understands_how_the_id_was_said(spoken_id):
    booking_db.book_appointment("Priya", TUESDAY, "10:00", "campus visit")
    assert booking_db.cancel_booking(spoken_id)["booking_id"] == "RDS-1001"


def test_cancel_unknown_id():
    with pytest.raises(BookingError, match="no booking with the id RDS-9999"):
        booking_db.cancel_booking("RDS-9999")
    with pytest.raises(BookingError, match="Please give the booking id"):
        booking_db.cancel_booking("")


def test_cancel_with_a_very_long_number_is_a_friendly_error():
    with pytest.raises(BookingError, match="is not a booking id"):
        booking_db.cancel_booking("RDS-" + "9" * 25)  # too big for SQLite


def test_cancel_twice():
    booking_db.book_appointment("Priya", TUESDAY, "10:00", "campus visit")
    booking_db.cancel_booking("RDS-1001")
    with pytest.raises(BookingError, match="RDS-1001 is already cancelled"):
        booking_db.cancel_booking("RDS-1001")


def test_slot_can_be_booked_again_after_cancelling():
    booking_db.book_appointment("Priya", TUESDAY, "10:00", "campus visit")
    booking_db.cancel_booking("RDS-1001")
    rebooked = booking_db.book_appointment("Rahul", TUESDAY, "10:00", "campus visit")
    assert rebooked["booking_id"] == "RDS-1002"


def test_bookings_are_saved_in_the_database_file(fresh_db):
    booking_db.book_appointment("Priya", TUESDAY, "10:00", "campus visit")
    rows = query(fresh_db, "SELECT name, date, time, appointment_type, status FROM bookings")
    assert rows == [("Priya", TUESDAY, "10:00", "campus visit", "booked")]
