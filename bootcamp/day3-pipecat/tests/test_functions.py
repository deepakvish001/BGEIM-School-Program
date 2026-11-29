"""Function handler tests for bot.py and bot_solution.py.

Each handler is taken from the real llm.register_function(...) call and run with a
fake params object, the way Pipecat runs it. We check what it sends back through
params.result_callback, because that is exactly what the LLM sees.
"""

import asyncio
import json
from pathlib import Path
from types import ModuleType, SimpleNamespace

import pytest
from pipecat.frames.frames import EndWorkerFrame, TTSSpeakFrame
from pipecat.services.google.llm import GoogleLLMService

import bot
import bot_solution

PROJECT_DIR = Path(__file__).resolve().parents[1]
TUESDAY = "2026-12-01"
SUNDAY = "2026-12-06"


class FakeLLM:
    def __init__(self):
        self.pushed_frames = []

    async def push_frame(self, frame, direction=None):
        self.pushed_frames.append(frame)


class Call:
    """The result of running one handler once."""

    def __init__(self, handler, arguments):
        self.callbacks = []
        self.llm = FakeLLM()

        async def result_callback(result, *, properties=None):
            self.callbacks.append((result, properties))

        params = SimpleNamespace(arguments=arguments, result_callback=result_callback, llm=self.llm)
        asyncio.run(handler(params))
        assert len(self.callbacks) == 1, "a handler must call result_callback exactly once"
        self.result, self.properties = self.callbacks[0]
        json.dumps(self.result)  # the result goes to the LLM, so it must be plain JSON


@pytest.fixture
def registered(monkeypatch):
    """Record every llm.register_function(name, handler) call, then let it run as normal."""
    handlers = {}
    original = GoogleLLMService.register_function

    def spy(self, function_name, handler, **options):
        handlers[function_name] = handler
        return original(self, function_name, handler, **options)

    monkeypatch.setattr(GoogleLLMService, "register_function", spy)
    return handlers


def starter_functions(registered):
    bot.build_services()
    return registered


def solution_functions(registered, mode):
    bot_solution.build_services(bot_solution.PERSONAS[mode])
    return registered


@pytest.fixture(params=["bot.py", "bot_solution.py inbound"])
def booking_functions(request, registered):
    if request.param == "bot.py":
        return starter_functions(registered)
    return solution_functions(registered, "inbound")


# --- what each bot registers -------------------------------------------------
def test_starter_registers_check_and_book(registered):
    assert set(starter_functions(registered)) == {"check_available_slots", "book_appointment"}


def test_solution_inbound_also_registers_cancel(registered):
    assert set(solution_functions(registered, "inbound")) == {
        "check_available_slots",
        "book_appointment",
        "cancel_booking",
    }


def test_solution_outbound_registers_only_end_call(registered):
    assert set(solution_functions(registered, "outbound")) == {"end_call"}


# --- check_available_slots and book_appointment (both bots) ---------------------------
def test_check_available_slots_returns_free_slots(booking_functions):
    call = Call(booking_functions["check_available_slots"], {"date": TUESDAY})
    assert call.result["date"] == TUESDAY
    assert len(call.result["free_slots"]) == 8
    assert call.result["free_slots"][0] == {"time": "10:00", "appointment_type": "campus visit"}


def test_check_available_slots_filters_by_type(booking_functions):
    call = Call(
        booking_functions["check_available_slots"],
        {"date": TUESDAY, "appointment_type": "parent-teacher meeting"},
    )
    assert [slot["time"] for slot in call.result["free_slots"]] == [
        "10:00",
        "11:00",
        "12:00",
        "15:00",
    ]


def test_rule_breaks_come_back_as_an_error_message(booking_functions):
    call = Call(booking_functions["check_available_slots"], {"date": SUNDAY})
    assert set(call.result) == {"error"}
    assert "closed on Sundays" in call.result["error"]


def test_missing_arguments_come_back_as_an_error_message(booking_functions):
    assert "YYYY-MM-DD" in Call(booking_functions["check_available_slots"], {}).result["error"]
    assert "first name" in Call(booking_functions["book_appointment"], {}).result["error"]


def test_book_appointment_then_double_booking(booking_functions):
    details = {
        "name": "Priya",
        "date": TUESDAY,
        "time": "11:00",
        "appointment_type": "campus visit",
    }
    first = Call(booking_functions["book_appointment"], details)
    assert first.result["booking_id"] == "RDS-1001"
    assert first.result["status"] == "booked"

    again = Call(booking_functions["book_appointment"], {**details, "name": "Rahul"})
    assert "already booked" in again.result["error"]


def test_booked_slot_disappears_from_check(booking_functions):
    details = {
        "name": "Priya",
        "date": TUESDAY,
        "time": "10:00",
        "appointment_type": "campus visit",
    }
    Call(booking_functions["book_appointment"], details)
    check = Call(
        booking_functions["check_available_slots"],
        {"date": TUESDAY, "appointment_type": "campus visit"},
    )
    assert [slot["time"] for slot in check.result["free_slots"]] == ["11:00", "12:00", "15:00"]


# --- cancel_booking (solution) ---------------------------------------------------
def test_solution_cancel_booking(registered):
    functions = solution_functions(registered, "inbound")
    details = {
        "name": "Priya",
        "date": TUESDAY,
        "time": "10:00",
        "appointment_type": "campus visit",
    }
    Call(functions["book_appointment"], details)

    cancelled = Call(functions["cancel_booking"], {"booking_id": "RDS-1001"})
    assert cancelled.result["status"] == "cancelled"
    assert "name" not in cancelled.result  # we never read a name back on a cancel

    again = Call(functions["cancel_booking"], {"booking_id": "RDS-1001"})
    assert again.result == {"error": "Booking RDS-1001 is already cancelled."}

    unknown = Call(functions["cancel_booking"], {"booking_id": "RDS-4242"})
    assert "no booking with the id RDS-4242" in unknown.result["error"]


# --- TODO 2 in the starter, done the way the README describes ---------------------------
def starter_with_todo_2_done() -> ModuleType:
    source = (PROJECT_DIR / "bot.py").read_text(encoding="utf-8")
    start = source.index("# cancel_booking_schema = FunctionSchema(")
    end = source.index("TOOLS = [")
    uncommented = "\n".join(
        line[2:] if line.startswith("# ") else line.lstrip("#")
        for line in source[start:end].splitlines()
    )
    filled_in = (
        uncommented.replace(
            "WRITE one sentence: what this function does and when to use it",
            "Cancel an existing booking by its id.",
        )
        .replace("WRITE what an id looks like", "The booking id, for example RDS-1001.")
        .replace("result = ...", "result = booking_db.cancel_booking(booking_id)")
    )
    source = source[:start] + filled_in + "\n" + source[end:]
    source = source.replace(
        "TOOLS = [check_slots_schema, book_appointment_schema]",
        "TOOLS = [check_slots_schema, book_appointment_schema, cancel_booking_schema]",
    )
    source = source.replace(
        '    llm.register_function("book_appointment", handle_book_appointment)\n',
        '    llm.register_function("book_appointment", handle_book_appointment)\n'
        '    llm.register_function("cancel_booking", handle_cancel_booking)\n',
    )
    module = ModuleType("bot_with_todo_2_done")
    module.__file__ = str(PROJECT_DIR / "bot.py")
    exec(compile(source, "bot_with_todo_2_done.py", "exec"), module.__dict__)
    return module


def test_todo_2_scaffold_works_once_completed(registered):
    student_bot = starter_with_todo_2_done()
    student_bot.build_services()
    assert [schema.name for schema in student_bot.TOOLS][-1] == "cancel_booking"

    details = {
        "name": "Priya",
        "date": TUESDAY,
        "time": "10:00",
        "appointment_type": "campus visit",
    }
    Call(registered["book_appointment"], details)
    cancelled = Call(registered["cancel_booking"], {"booking_id": "RDS-1001"})
    assert cancelled.result["status"] == "cancelled"


# --- end_call (solution, outbound) ------------------------------------------------
def test_end_call_speaks_the_goodbye_then_ends_the_worker(registered):
    functions = solution_functions(registered, "outbound")
    goodbye = "आपके समय के लिए धन्यवाद। Goodbye!"
    call = Call(functions["end_call"], {"reason": "finished", "goodbye": goodbye})

    assert call.result == {"status": "call ended"}
    assert call.properties.run_llm is False  # the LLM must not reply after the goodbye
    assert [type(frame) for frame in call.llm.pushed_frames] == [TTSSpeakFrame, EndWorkerFrame]
    assert call.llm.pushed_frames[0].text == goodbye
    assert bot_solution.end_call_schema.required == ["reason", "goodbye"]


@pytest.mark.parametrize("arguments", [{"reason": "finished"}, {"reason": "x", "goodbye": " "}])
def test_end_call_without_a_goodbye_still_says_one(registered, arguments):
    functions = solution_functions(registered, "outbound")
    call = Call(functions["end_call"], arguments)
    assert [type(frame) for frame in call.llm.pushed_frames] == [TTSSpeakFrame, EndWorkerFrame]
    assert call.llm.pushed_frames[0].text == bot_solution.FALLBACK_GOODBYE
