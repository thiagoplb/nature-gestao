from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


def error_body(code: str, message: str, details: dict | None = None):
    return {"error": {"code": code, "message": message, "details": details or {}}}


def _field_message(error: dict) -> str:
    error_type = error.get("type", "")
    ctx = error.get("ctx") or {}
    if error_type == "missing":
        return "Campo obrigatório."
    if error_type == "string_too_short":
        minimum = ctx.get("min_length", 1)
        noun = "caractere" if minimum == 1 else "caracteres"
        return f"Deve ter ao menos {minimum} {noun}."
    if error_type == "string_too_long":
        maximum = ctx.get("max_length", 0)
        noun = "caractere" if maximum == 1 else "caracteres"
        return f"Deve ter no máximo {maximum} {noun}."
    if error_type == "enum":
        return "Valor inválido."
    if error_type == "value_error":
        if str(ctx.get("error", "")) == "empty decimal":
            return "Campo obrigatório."
        return "Deve ser um número válido."
    return "Valor inválido."


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_handler(_: Request, exc: RequestValidationError):
        fields: dict[str, str] = {}
        for error in exc.errors():
            name = ".".join(str(part) for part in error["loc"] if part != "body")
            fields.setdefault(name, _field_message(error))
        return JSONResponse(
            status_code=422,
            content=error_body(
                "validation_error",
                "Dados inválidos.",
                {"fields": fields},
            ),
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_handler(_: Request, exc: StarletteHTTPException):
        if exc.status_code == 404:
            return JSONResponse(
                status_code=404,
                content=error_body("not_found", "Recurso não encontrado."),
            )
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body("http_error", str(exc.detail)),
        )
