from io import BytesIO

from openpyxl import load_workbook


def login(client, email):
    response = client.post("/api/auth/login", json={"email": email, "password": "test-password"})
    assert response.status_code == 200, response.text
    return {"Authorization": "Bearer " + response.json()["access_token"]}


def add_employee(client, admin, name, email):
    response = client.post("/api/auth/employees", headers=admin, json={
        "name": name, "email": email, "password": "test-password",
    })
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_tasks_roles_and_rating(client):
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/tasks").status_code == 401
    admin = login(client, "admin@example.com")
    employee_id = add_employee(client, admin, "Employee", "worker@example.com")
    add_employee(client, admin, "Other", "other@example.com")
    employee = login(client, "worker@example.com")
    other = login(client, "other@example.com")
    task_fields = {
        "project": "Station", "discipline": "Architecture", "sub_discipline": "Interiors",
        "level": "01", "description": "Review layout", "start_date": "2026-12-03",
        "end_date": "2026-12-05", "employee_id": employee_id,
    }
    assert client.post("/api/tasks", headers=employee, json=task_fields).status_code == 403
    assert client.post("/api/tasks", headers=admin, json={**task_fields, "end_date": "2026-12-02"}).status_code == 422
    tasks = []
    for _ in range(3):
        response = client.post("/api/tasks", headers=admin, json=task_fields)
        assert response.status_code == 201, response.text
        tasks.append(response.json()["id"])
    assert client.put(f"/api/tasks/{tasks[0]}", headers=admin, json={**task_fields, "level": "02"}).json()["level"] == "02"
    assert client.get("/api/tasks", headers=other).json() == []
    completion = {"actual_workdays": ["2026-12-03", "2026-12-04"], "actual_completion_date": "2026-12-06", "actual_completion_session": "Forenoon"}
    late_url = f"/api/tasks/{tasks[1]}/completion"
    assert client.patch(late_url, headers=other, json=completion).status_code == 404
    assert client.patch(late_url, headers=admin, json=completion).status_code == 403
    assert client.patch(late_url, headers=employee, json={**completion, "description": "Changed"}).status_code == 422
    assert client.patch(late_url, headers=employee, json={"actual_completion_date": "2026-12-06"}).status_code == 422
    assert client.patch(late_url, headers=employee, json={**completion, "actual_completion_date": "2026-12-02"}).status_code == 422
    completed_task = client.patch(late_url, headers=employee, json=completion)
    assert completed_task.status_code == 200
    assert completed_task.json()["efficiency"] == 75
    assert completed_task.json()["actual_completion_session"] == "Forenoon"
    assert client.patch(late_url, headers=employee, json=completion).status_code == 409
    assert client.patch(f"/api/tasks/{tasks[0]}/completion", headers=employee,
                        json={**completion, "actual_completion_date": "2026-12-05"}).json()["efficiency"] == 100
    assert client.get("/api/reports/employees", headers=employee).status_code == 403
    summary = client.get("/api/tasks/my-summary", headers=employee).json()
    assert (summary["assigned"], summary["completed"], summary["on_time"], summary["late"], summary["pending"]) == (3, 2, 1, 1, 1)
    assert (summary["efficiency"], summary["rating"]) == (87.5, 4.38)
    summaries = client.get("/api/reports/employees", headers=admin).json()
    assert summaries[0] == summary
    assert summaries[1]["rating"] is None
    report = client.get(f"/api/reports/employees/{employee_id}", headers=admin).json()
    assert len(report["tasks"]) == 3

    task_with_details = {
        **task_fields, "description": "", "building": "Building A", "start_session": "Forenoon",
        "end_session": "Afternoon", "task_type": "Sheet creation", "sheet_count": 4,
    }
    assert client.post("/api/tasks", headers=admin, json={**task_with_details, "sheet_count": None}).status_code == 422
    corrected = client.put(f"/api/tasks/{tasks[1]}", headers=admin, json={
        **task_with_details, "actual_completion_date": "2026-12-07", "actual_completion_session": "Afternoon",
    })
    assert corrected.status_code == 200, corrected.text
    assert corrected.json()["actual_completion_date"] == "2026-12-07"
    assert corrected.json()["actual_completion_session"] == "Afternoon"
    assert corrected.json()["efficiency"] == 60
    assert corrected.json()["sheet_count"] == 4
    delay_url = f"/api/tasks/{tasks[1]}/delay"
    delay = {"delay_reason": "ACC issue", "delay_remark": "See support email"}
    assert client.patch(delay_url, headers=employee, json=delay).status_code == 403
    productivity_delay = client.patch(
        delay_url, headers=admin, json={**delay, "delay_reason": "Less productivity by the resource"},
    )
    assert productivity_delay.json()["efficiency"] == 60
    recorded = client.patch(delay_url, headers=admin, json=delay)
    assert recorded.status_code == 200
    assert recorded.json()["efficiency"] == 100
    assert recorded.json()["actual_completion_date"] == "2026-12-07"
    assert recorded.json()["actual_completion_session"] == "Afternoon"
    admin_tasks = client.get("/api/tasks", headers=admin).json()
    assert admin_tasks[1]["delay_reason"] == "ACC issue"
    assert admin_tasks[1]["delay_remark"] == "See support email"
    employee_tasks = client.get("/api/tasks", headers=employee).json()
    assert employee_tasks[1]["delay_remark"] is None
    third_completion = {**completion, "actual_completion_date": "2026-12-07"}
    third_url = f"/api/tasks/{tasks[2]}"
    assert client.patch(third_url + "/completion", headers=employee, json=third_completion).status_code == 200
    assert client.patch(third_url + "/delay", headers=admin, json={
        "delay_reason": "Less productivity by the resource", "delay_remark": "",
    }).json()["efficiency"] == 60
    filtered = "/api/reports/employees?from_date=2026-12-05&to_date=2026-12-05&sort=efficiency"
    rows = client.get(filtered, headers=admin).json()
    assert rows[0]["late"] == 2
    assert rows[0]["efficiency"] == 86.67
    assert rows[0]["rating"] == 4.33
    outside_period = client.get(f"/api/reports/employees/{employee_id}?from_date=2026-12-06", headers=admin).json()
    assert outside_period["tasks"] == []
    assert client.get("/api/reports/employees?from_date=2026-12-07&to_date=2026-12-05", headers=admin).status_code == 422
    export = client.get(filtered.replace("/employees?", "/employees.xlsx?"), headers=admin)
    assert export.status_code == 200
    assert export.headers["content-disposition"] == 'attachment; filename="employee-summaries.xlsx"'
    sheet = load_workbook(BytesIO(export.content)).active
    assert sheet["A1"].value == "Employee Efficiency Report"
    assert sheet["A2"].value == "From date"
    assert sheet["A3"].value == "To date"
    assert sheet["B2"].value.date().isoformat() == "2026-12-05"
    assert sheet["B3"].value.date().isoformat() == "2026-12-05"
    assert sheet["A6"].value == "Employee"
    assert sheet["C5"].value == "Rating out of 5"
    assert sheet["D5"].value == "Efficiency"
    assert sheet["C6"].value == 4.33
    assert sheet["D6"].value == 0.8667
    assert sheet["J6"].value == 1
    assert sheet["N6"].value == 1
    assert sheet["P6"].value == 4
    assert sheet["Q6"].value == 0
    assert sheet.auto_filter.ref == "A5:S7"
    reversed_rows = client.get("/api/reports/employees?sort=sheet_creation:asc", headers=admin).json()
    assert [row["sheet_creation"] for row in reversed_rows] == [0, 4]
    exported_sort = client.get("/api/reports/employees.xlsx?sort=sheet_creation:asc", headers=admin)
    assert load_workbook(BytesIO(exported_sort.content)).active["P6"].value == 0
    assert sheet.auto_filter.ref.startswith("A5:")
    unfiltered = client.get("/api/reports/employees.xlsx", headers=admin)
    unfiltered_sheet = load_workbook(BytesIO(unfiltered.content)).active
    assert unfiltered_sheet["B2"].value == "No start limit"
    assert unfiltered_sheet["B3"].value == "No end limit"
    assert client.get("/api/reports/employees.xlsx", headers=employee).status_code == 403

def test_modelling_days(client):
    admin = login(client, "admin@example.com")
    uid = add_employee(client, admin, "Model Engineer", "model@example.com")
    worker = login(client, "model@example.com")
    fields = {
        "project": "Station", "discipline": "Architecture", "sub_discipline": "Interiors",
        "level": "01", "start_date": "2026-12-04", "start_session": "Afternoon",
        "end_date": "2026-12-07", "end_session": "Afternoon", "employee_id": uid, "task_type": "Modelling",
    }
    task = client.post("/api/tasks", headers=admin, json=fields).json()
    assert task["assigned_days"] == 1.5 and task["actual_days"] is None
    assert client.patch(f"/api/tasks/{task['id']}/completion", headers=worker, json={
        "actual_workdays": ["2026-12-04", "2026-12-07"], "actual_completion_date": "2026-12-07", "actual_completion_session": "Forenoon",
    }).status_code == 200
    assert client.post("/api/tasks", headers=admin, json=fields).status_code == 201
    assert client.post("/api/tasks", headers=admin, json={**fields, "task_type": "Sheet creation", "sheet_count": 6}).status_code == 201
    url = "/api/reports/employees"
    delay_path = f"/api/tasks/{task['id']}/delay"
    revision = {"delay_reason": "ACC issue", "delay_remark": "Site email", "revised_target_date": "2026-12-08"}
    assert client.patch(delay_path, headers=worker, json=revision).status_code == 403
    assert client.patch(delay_path, headers=admin, json={**revision, "delay_reason": "Less productivity by the resource"}).status_code == 422
    assert client.patch(delay_path, headers=admin, json=revision).status_code == 200
    detail = client.get(url + "/" + str(fields["employee_id"]), headers=admin).json()["tasks"][0]
    assert detail["revised_target_date"] == "2026-12-08"
    assert detail["end_date"] == "2026-12-07"
    assert detail["assigned_days"] == 1.5 and detail["actual_days"] == 1
    for key in ("modelling_assigned", "modelling_taken"):
        data = client.get(url + "?sort=" + key + ":desc", headers=admin).json()[0]
        assert (data["modelling_assigned"], data["modelling_taken"]) == (3, 1)
    sheet = load_workbook(BytesIO(client.get(url + ".xlsx", headers=admin).content)).active
    assert (sheet["R6"].value, sheet["S6"].value) == (3, 1)
    assert sheet.auto_filter.ref == "A5:S6"


def test_employee_drawing_limits(client):
    admin = login(client, "admin@example.com")
    employee_id = add_employee(client, admin, "Employee", "worker@example.com")
    add_employee(client, admin, "Other", "other@example.com")
    employee = login(client, "worker@example.com")
    other = login(client, "other@example.com")
    task_fields = {
        "project": "Station", "discipline": "Architecture", "sub_discipline": "Interiors",
        "level": "01", "description": "Review layout", "start_date": "2026-12-03",
        "end_date": "2026-12-05", "employee_id": employee_id,
    }
    task = client.post("/api/tasks", headers=admin, json=task_fields).json()
    task_with_details = task_fields
    for kind in ("Sheet creation", "Sheet revision"):
        assigned = client.put(f"/api/tasks/{task['id']}", headers=admin, json={**task_with_details, "task_type": kind, "sheet_count": 5})
        assert assigned.status_code == 200
        path = f"/api/tasks/{task['id']}/drawings"
        numbers = {"drawing_numbers": ["A-01", "A-02", "A-03", "A-04", "A-05"]}
        assert client.patch(path, headers=other, json=numbers).status_code == 404
        assert client.patch(path, headers=admin, json=numbers).status_code == 403
        assert client.patch(path, headers=employee, json={"drawing_numbers": numbers["drawing_numbers"] + ["A-06"]}).status_code == 422
        assert client.patch(path, headers=employee, json={**numbers, "sheet_count": 6}).status_code == 422
        assert client.patch(path, headers=employee, json=numbers).json()["drawing_numbers"] == numbers["drawing_numbers"]
        duplicate = {"drawing_numbers": ["A-01", " a-01 ", "", "", ""]}
        assert client.patch(path, headers=employee, json=duplicate).status_code == 422
    assert client.put(f"/api/tasks/{task['id']}", headers=admin, json={**task_with_details, "task_type": "Sheet revision", "sheet_count": 5}).status_code == 200
    assert client.patch(f"/api/tasks/{task['id']}/completion", headers=employee, json={
        "actual_workdays": ["2026-12-07"], "actual_completion_date": "2026-12-07", "actual_completion_session": "Afternoon",
    }).status_code == 200
    assert client.patch(path, headers=employee, json=numbers).status_code == 409

def test_selected_workdays(client):
    admin = login(client, "admin@example.com")
    uid = add_employee(client, admin, "Engineer", "engineer@example.com")
    worker = login(client, "engineer@example.com")
    days = ["2027-01-02", "2027-01-04", "2027-01-05", "2027-01-06"]
    fields = dict(project="Test", discipline="A", sub_discipline="B", level="01", employee_id=uid,
                  start_date="2027-01-02", end_date="2027-01-06", planned_workdays=days,
                  start_session="Forenoon", end_session="Afternoon", task_type="Modelling")
    task = client.post("/api/tasks", headers=admin, json=fields).json()
    assert task["assigned_days"] == 4
    url = f"/api/tasks/{task['id']}/completion"
    payload = dict(actual_completion_date="2027-01-06", actual_completion_session="Forenoon")
    for invalid in ([], ["2027-01-01"], ["2027-01-07"], days + days):
        assert client.patch(url, headers=worker, json={**payload, "actual_workdays": invalid}).status_code == 422
    worked = [days[0], days[2], days[3]]
    saved = client.patch(url, headers=worker, json={**payload, "actual_workdays": worked}).json()
    assert saved["actual_days"] == 2.5
    assert client.get("/api/tasks/my-summary", headers=worker).json()["modelling_taken"] == 2.5

    sunday = "2027-01-03"
    extra = client.post("/api/tasks", headers=admin, json={
        **fields, "planned_workdays": [sunday], "end_date": sunday,
    }).json()
    assert extra["assigned_days"] == 1
    result = client.patch(f"/api/tasks/{extra['id']}/completion", headers=worker, json={
        "actual_workdays": [sunday], "actual_completion_date": sunday, "actual_completion_session": "Forenoon",
    })
    assert result.status_code == 200
    assert result.json()["actual_days"] == 0.5
    assert client.get("/api/tasks/my-summary", headers=worker).json()["modelling_taken"] == 3
