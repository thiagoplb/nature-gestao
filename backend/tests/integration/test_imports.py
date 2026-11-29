from tests.integration.conftest import seed_product, seed_supplier, unique, upload_pdf

SAMPLES = "../samples"
F1 = f"{SAMPLES}/Fornecedor_1.pdf"
F1_V2 = f"{SAMPLES}/Fornecedor_1_v2.pdf"
F1_V3 = f"{SAMPLES}/Fornecedor_1_v3.pdf"
F2 = f"{SAMPLES}/Fornecedor_2.pdf"
F2_V2 = f"{SAMPLES}/Fornecedor_2_v2.pdf"
LAYOUT_ERRADO = f"{SAMPLES}/Fornecedor_layout_errado.pdf"


async def seed_catalog(client, created, layout="supplier_1_ref_unit_bale"):
    supplier = await seed_supplier(client, created, layout_code=layout)
    acu = await seed_product(client, created, name="Açúcar de coco", unit="KG")
    ado = await seed_product(client, created, name="Adoçante stevia 40g", unit="UN")
    cha = await seed_product(client, created, name="Chá de hibisco 100g", unit="UN")
    cam = await seed_product(client, created, name="Camomila 50g", unit="UN")
    return supplier, {"ACU": acu, "ADO": ado, "CHA": cha, "CAM": cam}


def item_by(body, reference, presentation):
    return next(
        item
        for item in body["items"]
        if item["supplier_reference"] == reference and item["presentation"] == presentation
    )


async def test_upload_registers_review_with_suggestion(api):
    client, created = api
    supplier, products = await seed_catalog(client, created)
    response = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    assert response.status_code == 201
    body = response.json()
    assert body["status"] == "AWAITING_REVIEW"
    assert body["reference_date"] == "2026-11-01"
    assert body["item_count"] == 4
    assert body["pending_count"] == 4
    first = item_by(body, "1076", "UNIDADE")
    assert first["status"] == "PENDING"
    assert first["issues"] == ["unlinked"]
    assert first["suggested_product_id"] == products["ACU"]["id"]
    assert first["comparison"] is None


async def test_suggestion_by_exact_code(api):
    client, created = api
    supplier = await seed_supplier(client, created)
    product = await seed_product(client, created, code="1077", name="Outro produto")
    response = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    assert response.status_code == 201
    by_ref = item_by(response.json(), "1077", "UNIDADE")
    assert by_ref["suggested_product_id"] == product["id"]


async def test_upload_supplier_not_found(api):
    client, _ = api
    response = await upload_pdf(client, [], 999999999, F1, "2026-11-01")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


async def test_upload_bad_reference_date(api):
    client, created = api
    supplier, _ = await seed_catalog(client, created)
    response = await upload_pdf(client, created, supplier["id"], F1, "01-11-2026")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


async def test_unsupported_type_and_too_large(api):
    client, created = api
    supplier, _ = await seed_catalog(client, created)
    response = await client.post(
        "/api/imports",
        data={"supplier_id": str(supplier["id"])},
        files={"file": ("notas.txt", b"conteudo", "text/plain")},
    )
    assert response.status_code == 415
    assert response.json()["error"]["code"] == "unsupported_file_type"
    response = await client.post(
        "/api/imports",
        data={"supplier_id": str(supplier["id"])},
        files={"file": ("grande.pdf", b"x" * (10 * 1024 * 1024 + 1), "application/pdf")},
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "file_too_large"


async def test_duplicate_file_is_rejected_but_recorded(api):
    client, created = api
    supplier, _ = await seed_catalog(client, created)
    first = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    assert first.status_code == 201
    second = await upload_pdf(client, [], supplier["id"], F1, "2026-11-01")
    assert second.status_code == 409
    body = second.json()
    assert body["error"]["code"] == "duplicate_file"
    assert body["error"]["details"]["existing_import_id"] == first.json()["id"]
    attempt_id = body["error"]["details"]["import_id"]
    created["imports"].append(attempt_id)
    attempt = await client.get(f"/api/imports/{attempt_id}")
    assert attempt.json()["status"] == "FAILED"
    assert attempt.json()["error_code"] == "duplicate_file"


async def test_reference_date_before_last_is_rejected(api):
    client, created = api
    supplier, products = await seed_catalog(client, created)
    first = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    first_id = first.json()["id"]
    for reference in ("1076", "1077"):
        for presentation in ("UNIDADE", "FARDO"):
            item = item_by(first.json(), reference, presentation)
            product_id = products["ACU"]["id"] if reference == "1076" else products["ADO"]["id"]
            await client.patch(
                f"/api/imports/{first_id}/items/{item['id']}", json={"product_id": product_id}
            )
    await client.post(f"/api/imports/{first_id}/confirm")
    response = await upload_pdf(client, created, supplier["id"], F1_V3, "2026-10-01")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "reference_date_before_last_import"
    created["imports"].append(response.json()["error"]["details"]["import_id"])


async def test_layout_mismatch_and_unreadable_are_recorded(api):
    client, created = api
    supplier, _ = await seed_catalog(client, created)
    response = await upload_pdf(client, created, supplier["id"], LAYOUT_ERRADO, "2026-11-01")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "layout_mismatch"
    created["imports"].append(response.json()["error"]["details"]["import_id"])
    response = await upload_pdf(
        client, created, supplier["id"], "../backend/tests/fixtures/pdfs/textless.pdf", "2026-11-01"
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "pdf_without_text"
    created["imports"].append(response.json()["error"]["details"]["import_id"])


async def test_patch_accept_suggestion_and_confirm(api):
    client, created = api
    supplier, products = await seed_catalog(client, created)
    uploaded = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    import_id = uploaded.json()["id"]
    for reference in ("1076", "1077"):
        for presentation in ("UNIDADE", "FARDO"):
            item = item_by(uploaded.json(), reference, presentation)
            product_id = products["ACU"]["id"] if reference == "1076" else products["ADO"]["id"]
            response = await client.patch(
                f"/api/imports/{import_id}/items/{item['id']}", json={"product_id": product_id}
            )
            assert response.status_code == 200
            assert response.json()["status"] == "VALID"
    response = await client.post(f"/api/imports/{import_id}/confirm")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "COMPLETED"
    assert body["valid_count"] == 4
    for item in body["items"]:
        assert item["recorded"] is True
        assert item["comparison"]["classification"] == "NEW"
        assert item["comparison"]["variation_percent"] is None


async def test_patch_errors(api):
    client, created = api
    supplier, products = await seed_catalog(client, created)
    uploaded = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    import_id = uploaded.json()["id"]
    item = item_by(uploaded.json(), "1076", "UNIDADE")
    response = await client.patch(
        f"/api/imports/{import_id}/items/{item['id']}", json={"product_id": 999999999}
    )
    assert response.status_code == 404
    response = await client.patch(f"/api/imports/{import_id}/items/999999999", json={"price": "10"})
    assert response.status_code == 404
    response = await client.patch(
        f"/api/imports/{import_id}/items/{item['id']}", json={"product_id": products["ACU"]["id"]}
    )
    assert response.status_code == 200
    response = await client.post(f"/api/imports/{import_id}/confirm")
    assert response.status_code == 200
    response = await client.patch(
        f"/api/imports/{import_id}/items/{item['id']}", json={"price": "99"}
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "invalid_status"
    response = await client.post(f"/api/imports/{import_id}/confirm")
    assert response.status_code == 409


async def test_get_import_not_found(api):
    client, _ = api
    response = await client.get("/api/imports/00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404


async def test_list_imports_filters_by_supplier(api):
    client, created = api
    first, _ = await seed_catalog(client, created)
    second, _ = await seed_catalog(client, created)
    await upload_pdf(client, created, first["id"], F1, "2026-11-01")
    response = await client.get("/api/imports", params={"supplier_id": second["id"]})
    assert response.status_code == 200
    assert response.json() == []
    response = await client.get("/api/imports", params={"supplier_id": first["id"]})
    assert len(response.json()) == 1


async def test_full_flow_with_absences_and_resolve(api):
    client, created = api
    supplier, products = await seed_catalog(client, created)
    first = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    first_id = first.json()["id"]
    for reference in ("1076", "1077"):
        for presentation in ("UNIDADE", "FARDO"):
            item = item_by(first.json(), reference, presentation)
            product_id = products["ACU"]["id"] if reference == "1076" else products["ADO"]["id"]
            await client.patch(
                f"/api/imports/{first_id}/items/{item['id']}", json={"product_id": product_id}
            )
    confirmed = await client.post(f"/api/imports/{first_id}/confirm")
    assert confirmed.json()["status"] == "COMPLETED"

    second = await upload_pdf(client, created, supplier["id"], F1_V2, "2026-11-15")
    second_id = second.json()["id"]
    assert second.json()["status"] == "AWAITING_REVIEW"
    auto = item_by(second.json(), "1076", "UNIDADE")
    assert auto["status"] == "VALID"
    assert auto["product_id"] == products["ACU"]["id"]
    assert auto["auto_linked"] is True
    pending_fardo = item_by(second.json(), "1078", "FARDO")
    assert pending_fardo["issues"] == ["missing_price", "unlinked"]
    assert pending_fardo["comparison"] is None
    to_fix = item_by(second.json(), "1078", "UNIDADE")
    assert to_fix["suggested_product_id"] == products["CHA"]["id"]
    response = await client.patch(
        f"/api/imports/{second_id}/items/{to_fix['id']}",
        json={"product_id": products["CHA"]["id"]},
    )
    assert response.json()["status"] == "VALID"
    confirmed = await client.post(f"/api/imports/{second_id}/confirm")
    body = confirmed.json()
    assert body["status"] == "PARTIAL"
    assert body["valid_count"] == 5
    assert body["pending_count"] == 3
    pending_fardo = item_by(body, "1078", "FARDO")
    assert pending_fardo["comparison"] == {
        "classification": "PENDING",
        "previous_price": None,
        "current_price": None,
        "difference": None,
        "variation_percent": None,
    }
    increased = item_by(body, "1076", "UNIDADE")
    assert increased["comparison"]["classification"] == "INCREASED"
    assert increased["comparison"]["difference"] == "3.00"
    assert increased["comparison"]["variation_percent"] == "9.38"
    decreased = item_by(body, "1076", "FARDO")
    assert decreased["comparison"]["variation_percent"] == "-6.25"

    pending_unidade = item_by(body, "1079", "UNIDADE")
    response = await client.patch(
        f"/api/imports/{second_id}/items/{pending_unidade['id']}",
        json={"price": "20.00", "product_id": products["CAM"]["id"]},
    )
    assert response.json()["status"] == "VALID"
    resolved = await client.post(f"/api/imports/{second_id}/items/{pending_unidade['id']}/resolve")
    assert resolved.json()["status"] == "PARTIAL"
    item = item_by(resolved.json(), "1079", "UNIDADE")
    assert item["comparison"]["classification"] == "NEW"
    assert item["recorded"] is True

    response = await client.post(f"/api/imports/{second_id}/items/{pending_unidade['id']}/resolve")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "item_not_valid"

    third = await upload_pdf(client, created, supplier["id"], F1_V3, "2026-11-29")
    third_id = third.json()["id"]
    for presentation in ("UNIDADE", "FARDO"):
        item = item_by(third.json(), "1076", presentation)
        assert item["status"] == "VALID"
    confirmed = await client.post(f"/api/imports/{third_id}/confirm")
    body = confirmed.json()
    assert body["status"] == "COMPLETED"
    assert len(body["absent_items"]) == 4
    absent_prices = sorted(item["last_price"] for item in body["absent_items"])
    assert absent_prices == ["14.00", "20.00", "78.00", "78.00"]
    history = await client.get("/api/price-history", params={"product_id": products["ACU"]["id"]})
    assert len(history.json()) == 6

    response = await client.post(f"/api/imports/{first_id}/items/1/resolve")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "invalid_status"


async def test_resolve_superseded(api):
    client, created = api
    supplier, products = await seed_catalog(client, created)
    older = await upload_pdf(client, created, supplier["id"], F1_V2, "2026-11-15")
    older_id = older.json()["id"]
    fix = item_by(older.json(), "1078", "UNIDADE")
    await client.patch(
        f"/api/imports/{older_id}/items/{fix['id']}",
        json={"product_id": products["CHA"]["id"]},
    )
    await client.post(f"/api/imports/{older_id}/confirm")
    newer = await upload_pdf(client, created, supplier["id"], F1_V3, "2026-11-20")
    newer_id = newer.json()["id"]
    for presentation in ("UNIDADE", "FARDO"):
        row = item_by(newer.json(), "1076", presentation)
        await client.patch(
            f"/api/imports/{newer_id}/items/{row['id']}",
            json={"product_id": products["ACU"]["id"]},
        )
    await client.post(f"/api/imports/{newer_id}/confirm")
    late = item_by(older.json(), "1076", "UNIDADE")
    await client.patch(
        f"/api/imports/{older_id}/items/{late['id']}",
        json={"product_id": products["ACU"]["id"]},
    )
    response = await client.post(f"/api/imports/{older_id}/items/{late['id']}/resolve")
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "superseded_by_later_import"


async def test_history_filters(api):
    client, created = api
    supplier, products = await seed_catalog(client, created)
    uploaded = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    import_id = uploaded.json()["id"]
    item = item_by(uploaded.json(), "1076", "UNIDADE")
    await client.patch(
        f"/api/imports/{import_id}/items/{item['id']}",
        json={"product_id": products["ACU"]["id"]},
    )
    await client.post(f"/api/imports/{import_id}/confirm")
    response = await client.get("/api/price-history", params={"product_id": products["ACU"]["id"]})
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["price"] == "32.00"
    response = await client.get(
        "/api/price-history", params={"supplier_id": supplier["id"], "import_id": import_id}
    )
    assert len(response.json()) == 1
    response = await client.get("/api/price-history", params={"product_id": 999999999})
    assert response.json() == []


async def test_logs_cover_started_failed_confirmed_resolved(api, capsys):
    from app.shared.logging import setup_logging

    setup_logging()
    client, created = api
    supplier, products = await seed_catalog(client, created)
    failed = await upload_pdf(client, created, supplier["id"], LAYOUT_ERRADO, "2026-11-01")
    created["imports"].append(failed.json()["error"]["details"]["import_id"])
    uploaded = await upload_pdf(client, created, supplier["id"], F1, "2026-11-01")
    import_id = uploaded.json()["id"]
    for reference in ("1076", "1077"):
        for presentation in ("UNIDADE", "FARDO"):
            row = item_by(uploaded.json(), reference, presentation)
            product_id = products["ACU"]["id"] if reference == "1076" else products["ADO"]["id"]
            await client.patch(
                f"/api/imports/{import_id}/items/{row['id']}", json={"product_id": product_id}
            )
    await client.post(f"/api/imports/{import_id}/confirm")
    out = capsys.readouterr().out
    started = [line for line in out.splitlines() if '"event": "import.started"' in line]
    assert any(f'"import_id": "{import_id}"' in line for line in started)
    assert '"event": "import.failed"' in out
    assert '"reason": "layout_mismatch"' in out
    assert '"event": "import.extracted"' in out
    assert '"event": "import.confirmed"' in out
    assert uploaded.json()["id"] in out


async def test_unique_names_do_not_collide(api):
    client, created = api
    name = unique("Fornecedor")
    first = await seed_supplier(client, created, name=name)
    assert first["name"] == name


async def test_supplier_2_flow(api):
    client, created = api
    supplier, products = await seed_catalog(client, created, layout="supplier_2_wholesale_retail")
    uploaded = await upload_pdf(client, created, supplier["id"], F2, "2026-11-01")
    assert uploaded.status_code == 201
    assert len(uploaded.json()["items"]) == 4
    for item in uploaded.json()["items"]:
        product_id = (
            products["ACU"]["id"] if "ACUCAR" in item["description"] else products["ADO"]["id"]
        )
        await client.patch(
            f"/api/imports/{uploaded.json()['id']}/items/{item['id']}",
            json={"product_id": product_id},
        )
    confirmed = await client.post(f"/api/imports/{uploaded.json()['id']}/confirm")
    assert confirmed.json()["status"] == "COMPLETED"
    second = await upload_pdf(client, created, supplier["id"], F2_V2, "2026-11-15")
    assert item_by(second.json(), None, "ATACADO")["status"] == "VALID"
    await client.post(f"/api/imports/{second.json()['id']}/confirm")
    history = await client.get("/api/price-history", params={"product_id": products["ACU"]["id"]})
    assert len(history.json()) == 4
