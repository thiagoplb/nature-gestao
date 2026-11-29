import json
import logging
import sys
from datetime import UTC, datetime


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "event": getattr(record, "event", record.getMessage()),
            "import_id": getattr(record, "import_id", None),
            "supplier_id": getattr(record, "supplier_id", None),
            "file_name": getattr(record, "file_name", None),
            "reason": getattr(record, "reason", None),
            "item_count": getattr(record, "item_count", None),
            "pending_count": getattr(record, "pending_count", None),
        }
        return json.dumps(payload, default=str)


def setup_logging(level: str = "INFO") -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(level.upper())
