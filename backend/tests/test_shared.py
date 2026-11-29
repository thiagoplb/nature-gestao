import json
import logging

from app.shared import logging as app_logging
from app.shared.config import Settings
from app.shared.database import create_engine, create_session_factory
from app.shared.layouts import LAYOUTS


def test_settings_database_url():
    settings = Settings(
        postgres_host="localhost",
        postgres_port=5432,
        postgres_db="nature",
        postgres_user="nature",
        postgres_password="secret",
    )
    assert settings.database_url == "postgresql+asyncpg://nature:secret@localhost:5432/nature"


def test_session_factory_creation():
    settings = Settings(postgres_host="localhost")
    engine = create_engine(settings)
    factory = create_session_factory(engine)
    assert factory is not None


def test_json_formatter_fields():
    formatter = app_logging.JsonFormatter()
    record = logging.LogRecord("test", logging.INFO, __file__, 1, "import.started", None, None)
    record.event = "import.started"
    record.import_id = "abc"
    output = json.loads(formatter.format(record))
    assert output["event"] == "import.started"
    assert output["import_id"] == "abc"
    assert output["level"] == "INFO"


def test_setup_logging_sets_level():
    app_logging.setup_logging("WARNING")
    assert logging.getLogger().level == logging.WARNING
    app_logging.setup_logging("INFO")


def test_layouts_shape():
    assert len(LAYOUTS) == 2
    for item in LAYOUTS:
        assert set(item) == {"code", "label"}
