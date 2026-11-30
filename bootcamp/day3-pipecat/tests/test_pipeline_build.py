"""Offline construction tests: build the full pipeline with fake keys and no network.

The transport is built exactly as the dev runner builds it for a browser session.
Services only connect to Deepgram, Gemini and ElevenLabs when a pipeline starts,
and these tests never start one.
"""

import asyncio
import json
import os
import re
import subprocess
import sys
import warnings
from datetime import date
from pathlib import Path
from types import SimpleNamespace

import pipecat
import pytest
from conftest import FAKE_SETTINGS
from loguru import logger
from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.frames.frames import LLMRunFrame
from pipecat.runner.types import SmallWebRTCRunnerArguments
from pipecat.runner.utils import create_transport
from pipecat.transports.smallwebrtc.connection import SmallWebRTCConnection
from pipecat.turns.user_mute import MuteUntilFirstBotCompleteUserMuteStrategy

import bot
import bot_solution

PROJECT_DIR = Path(__file__).resolve().parents[1]
OUR_FILES = {str(PROJECT_DIR / name) for name in ("bot.py", "bot_solution.py", "booking_db.py")}
PIPECAT_DIR = str(Path(pipecat.__file__).resolve().parent)

PIPELINE_STAGES = [
    "PipelineSource",
    "SmallWebRTCInputTransport",
    "DeepgramSTTService",
    "LLMUserAggregator",
    "GoogleLLMService",
    "ElevenLabsTTSService",
    "SmallWebRTCOutputTransport",
    "LLMAssistantAggregator",
    "PipelineSink",
]

BUILDS = {
    "bot.py": (bot, lambda transport: bot.build_pipeline(transport)),
    "bot_solution.py inbound": (
        bot_solution,
        lambda transport: bot_solution.build_pipeline(transport, bot_solution.PERSONAS["inbound"]),
    ),
    "bot_solution.py outbound": (
        bot_solution,
        lambda transport: bot_solution.build_pipeline(transport, bot_solution.PERSONAS["outbound"]),
    ),
}

EXPECTED_TOOLS = {
    "bot.py": ["check_available_slots", "book_appointment"],
    "bot_solution.py inbound": ["check_available_slots", "book_appointment", "cancel_booking"],
    "bot_solution.py outbound": ["end_call"],
}


def build_offline(name):
    """Return (pipeline, context, deprecation warnings) for one of BUILDS."""
    module, build = BUILDS[name]

    async def main():
        connection = SmallWebRTCConnection()
        runner_args = SmallWebRTCRunnerArguments(webrtc_connection=connection)
        try:
            transport = await create_transport(runner_args, module.TRANSPORT_PARAMS)
            return build(transport)
        finally:
            await connection.disconnect()

    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        pipeline, context = asyncio.run(main())
    return pipeline, context, deprecations_from_us_or_pipecat(caught)


def deprecations_from_us_or_pipecat(caught):
    return [
        f"{w.filename}:{w.lineno}: {w.message}"
        for w in caught
        if issubclass(w.category, DeprecationWarning)
        and (w.filename in OUR_FILES or w.filename.startswith(PIPECAT_DIR))
    ]


def stage(pipeline, class_name):
    return next(p for p in pipeline.processors if type(p).__name__ == class_name)


# --- the pipeline ------------------------------------------------------------
@pytest.mark.parametrize("name", BUILDS)
def test_pipeline_has_every_stage_in_order(name):
    pipeline, _, deprecations = build_offline(name)
    assert [type(p).__name__ for p in pipeline.processors] == PIPELINE_STAGES
    assert deprecations == []


@pytest.mark.parametrize("name", BUILDS)
def test_services_use_the_planned_settings(name):
    pipeline, _, _ = build_offline(name)
    stt = stage(pipeline, "DeepgramSTTService")
    llm = stage(pipeline, "GoogleLLMService")
    tts = stage(pipeline, "ElevenLabsTTSService")
    user_aggregator = stage(pipeline, "LLMUserAggregator")

    assert (stt._settings.model, stt._settings.language) == ("nova-3", "multi")
    assert llm._settings.model == "gemini-3.5-flash-lite"
    assert tts._settings.model == "eleven_flash_v2_5"
    assert tts._settings.voice == FAKE_SETTINGS["ELEVENLABS_VOICE_ID"]
    assert isinstance(user_aggregator._params.vad_analyzer, SileroVADAnalyzer)


@pytest.mark.parametrize("name", BUILDS)
def test_only_the_outbound_greeting_cannot_be_interrupted(name):
    pipeline, _, _ = build_offline(name)
    strategies = stage(pipeline, "LLMUserAggregator")._params.user_mute_strategies
    expected = [MuteUntilFirstBotCompleteUserMuteStrategy] if "outbound" in name else []
    assert [type(strategy) for strategy in strategies] == expected


@pytest.fixture
def log_lines():
    """Collect what the bot logs at INFO and above, as the students' terminal shows it."""
    lines = []
    sink = logger.add(lambda message: lines.append(message.record["message"]), level="INFO")
    yield lines
    logger.remove(sink)


@pytest.mark.parametrize("name", BUILDS)
def test_terminal_shows_what_the_caller_and_the_bot_said(name, log_lines):
    pipeline, _, _ = build_offline(name)
    user = stage(pipeline, "LLMUserAggregator")
    assistant = stage(pipeline, "LLMAssistantAggregator")
    log_lines.clear()  # keep only the lines from the two handlers below

    async def main():
        for handler in our_handlers(user, "on_user_turn_message_added"):
            await handler(user, SimpleNamespace(content="Kal koi slot hai?"))
        for handler in our_handlers(assistant, "on_assistant_turn_stopped"):
            await handler(assistant, SimpleNamespace(content="Haan, kal 10 baje slot hai."))
            await handler(assistant, SimpleNamespace(content=""))  # a turn with only a function

    asyncio.run(main())
    assert log_lines == ["Caller said: Kal koi slot hai?", "Bot said: Haan, kal 10 baje slot hai."]


@pytest.mark.parametrize("name", BUILDS)
def test_tools_are_advertised_to_gemini(name):
    pipeline, context, _ = build_offline(name)
    llm = stage(pipeline, "GoogleLLMService")
    gemini_tools = llm.get_llm_adapter().to_provider_tools_format(context.tools)
    names = [declaration["name"] for declaration in gemini_tools[0]["function_declarations"]]
    assert names == EXPECTED_TOOLS[name]
    assert all(llm.has_function(tool) for tool in names)


@pytest.mark.parametrize("model_setting", ["gemini-3.8-flash", ""])
def test_gemini_model_comes_from_env(monkeypatch, model_setting):
    monkeypatch.setenv("GEMINI_MODEL", model_setting)
    pipeline, _, _ = build_offline("bot.py")
    expected = model_setting or "gemini-3.5-flash-lite"  # blank falls back to the default
    assert stage(pipeline, "GoogleLLMService")._settings.model == expected


# --- the prompts -------------------------------------------------------------
@pytest.mark.parametrize("name", BUILDS)
def test_prompt_knows_today_and_keeps_the_guardrails(name):
    pipeline, _, _ = build_offline(name)
    prompt = stage(pipeline, "GoogleLLMService")._settings.system_instruction
    assert "Today is Monday, 30 November 2026 (2026-11-30)" in prompt
    assert "Tue 2026-12-01" in prompt and "Sat 2026-12-12" in prompt  # the next 14 days
    for guardrail in ("Aadhaar", "OTP", "112", "AI assistant", "spoken aloud", "Devanagari"):
        assert guardrail in prompt


@pytest.mark.parametrize("build_prompt", [bot.build_system_prompt, bot_solution.inbound_prompt])
def test_prompt_lists_the_14_days_from_the_date_it_is_given(build_prompt):
    prompt = build_prompt(date(2027, 1, 4))  # the clock in the tests says 30 November 2026
    assert "Today is Monday, 4 January 2027 (2027-01-04)" in prompt
    assert "Mon 2027-01-04" in prompt and "Sun 2027-01-17" in prompt
    assert "2026-11-30" not in prompt


def test_outbound_prompt_follows_the_fee_reminder_script():
    prompt = bot_solution.outbound_prompt(bot_solution.booking_db.now_in_india().date())
    for fact in ("Term 2", "12,500 rupees", "15 December 2026", "school office", "school app"):
        assert fact in prompt
    for answer in ("Already paid", "call later", "Wrong person", "end_call"):
        assert answer in prompt
    first_message = bot_solution.OUTBOUND_FIRST_MESSAGE
    assert "AI assistant" in first_message and "Riverside Demo School" in first_message


@pytest.mark.parametrize(
    ("setting", "persona"),
    [(None, "inbound"), ("inbound", "inbound"), (" OUTBOUND ", "outbound"), ("sales", "inbound")],
)
def test_agent_mode_picks_the_persona(setting, persona):
    assert bot_solution.choose_persona(setting) is bot_solution.PERSONAS[persona]


def test_starter_has_three_todos_and_the_solution_has_them_done():
    starter = (PROJECT_DIR / "bot.py").read_text(encoding="utf-8")
    solution = (PROJECT_DIR / "bot_solution.py").read_text(encoding="utf-8")
    for number in (1, 2, 3):
        assert f"TODO {number}:" in starter
        assert f"TODO {number} (done)" in solution
    assert re.findall(r"TODO(?! \d \(done\))", solution) == []


# --- the bot entry point: the bot speaks first --------------------------------------
class FakeWorkerRunner:
    """Stands in for WorkerRunner so run_bot() builds everything but does not start it."""

    def __init__(self, handle_sigint=False):
        self.workers = []
        self.cancelled = False
        FakeWorkerRunner.latest = self

    async def add_workers(self, *workers):
        self.workers.extend(workers)

    async def run(self):
        pass

    async def cancel(self):
        self.cancelled = True


def our_handlers(pipecat_object, event_name):
    """The event handlers our bot file added (Pipecat adds some of its own as well)."""
    handlers = pipecat_object._event_handlers[event_name].handlers
    ours = [h for h in handlers if h.__code__.co_filename in OUR_FILES]
    assert len(ours) == 1, f"expected one {event_name} handler in our code, found {len(ours)}"
    return ours


@pytest.mark.parametrize(
    ("module", "agent_mode", "first_message"),
    [
        (bot, None, bot.FIRST_MESSAGE),
        (bot_solution, "inbound", bot_solution.INBOUND_FIRST_MESSAGE),
        (bot_solution, "outbound", bot_solution.OUTBOUND_FIRST_MESSAGE),
    ],
)
def test_bot_greets_first_and_stops_when_the_caller_leaves(
    monkeypatch, capsys, restore_loguru, module, agent_mode, first_message
):
    if agent_mode:
        monkeypatch.setenv("AGENT_MODE", agent_mode)
    monkeypatch.setattr(module, "WorkerRunner", FakeWorkerRunner)
    built = {}
    original_build_pipeline = module.build_pipeline

    def recording_build_pipeline(transport, *persona):
        built["transport"] = transport
        built["pipeline"], built["context"] = original_build_pipeline(transport, *persona)
        return built["pipeline"], built["context"]

    monkeypatch.setattr(module, "build_pipeline", recording_build_pipeline)

    async def main():
        connection = SmallWebRTCConnection()
        try:
            await module.bot(SmallWebRTCRunnerArguments(webrtc_connection=connection))
            runner = FakeWorkerRunner.latest
            worker = runner.workers[0]
            queued = []

            async def record_frames(frames):
                queued.extend(frames)

            monkeypatch.setattr(worker, "queue_frames", record_frames)
            for handler in our_handlers(worker.rtvi, "on_client_ready"):
                await handler(worker.rtvi)

            transport = built["transport"]
            for handler in our_handlers(transport, "on_client_disconnected"):
                await handler(transport, None)
            return runner, queued
        finally:
            await connection.disconnect()

    runner, queued = asyncio.run(main())

    greeting = built["context"].get_messages()[-1]
    assert greeting["role"] == "developer"
    assert first_message in greeting["content"]
    assert [type(frame) for frame in queued] == [LLMRunFrame]
    assert runner.cancelled

    # bot() turns the runner's DEBUG logging down to INFO, so the students' own lines
    # (function calls, "Caller said", "Bot said") are easy to find.
    logger.debug("a DEBUG detail from inside Pipecat")
    logger.info("an INFO line from the bot")
    terminal = capsys.readouterr().err
    assert "an INFO line from the bot" in terminal
    assert "a DEBUG detail" not in terminal


@pytest.fixture
def restore_loguru():
    yield
    logger.remove()  # bot() replaced loguru's handlers; put back a plain one
    logger.add(sys.__stderr__)


# --- no deprecated Pipecat API anywhere, including at import time -------------------
IMPORT_AND_BUILD_SCRIPT = """
import asyncio, json, warnings
warnings.simplefilter("always")
with warnings.catch_warnings(record=True) as caught:
    warnings.simplefilter("always")
    import bot, bot_solution
    from pipecat.runner.types import SmallWebRTCRunnerArguments
    from pipecat.runner.utils import create_transport
    from pipecat.transports.smallwebrtc.connection import SmallWebRTCConnection

    async def main():
        builds = [
            lambda t: bot.build_pipeline(t),
            lambda t: bot_solution.build_pipeline(t, bot_solution.PERSONAS["inbound"]),
            lambda t: bot_solution.build_pipeline(t, bot_solution.PERSONAS["outbound"]),
        ]
        for build in builds:
            connection = SmallWebRTCConnection()
            args = SmallWebRTCRunnerArguments(webrtc_connection=connection)
            build(await create_transport(args, bot.TRANSPORT_PARAMS))
            await connection.disconnect()

    asyncio.run(main())
print(json.dumps([
    [w.filename, w.lineno, str(w.message)]
    for w in caught if issubclass(w.category, DeprecationWarning)
]))
"""


def test_no_deprecation_warnings_from_our_code_or_pipecat(tmp_path):
    env = {**os.environ, **FAKE_SETTINGS, "BOOKINGS_DB_PATH": str(tmp_path / "bookings.db")}
    completed = subprocess.run(
        [sys.executable, "-c", IMPORT_AND_BUILD_SCRIPT],
        cwd=PROJECT_DIR,
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=180,
    )
    assert completed.returncode == 0, completed.stderr[-3000:]
    warnings_seen = json.loads(completed.stdout.strip().splitlines()[-1])
    ours = [w for w in warnings_seen if w[0] in OUR_FILES or w[0].startswith(PIPECAT_DIR)]
    assert ours == []
