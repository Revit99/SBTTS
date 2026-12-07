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
    completion = {"actual_completion_date": "2026-12-06"}
    late_url = f"/api/tasks/{tasks[1]}/completion"
    assert client.patch(late_url, headers=other, json=completion).status_code == 404
    assert client.patch(late_url, headers=admin, json=completion).status_code == 403
    assert client.patch(late_url, headers=employee, json={**completion, "description": "Changed"}).status_code == 422
    assert client.patch(late_url, headers=employee, json={"actual_completion_date": "2026-12-02"}).status_code == 422
    assert client.patch(late_url, headers=employee, json=completion).json()["efficiency"] == 96
    assert client.patch(f"/api/tasks/{tasks[0]}/completion", headers=employee,
                        json={"actual_completion_date": "2026-12-05"}).json()["efficiency"] == 100
    assert client.get("/api/reports/employees", headers=employee).status_code == 403
    summary = client.get("/api/tasks/my-summary", headers=employee).json()
    assert (summary["assigned"], summary["completed"], summary["on_time"], summary["late"], summary["pending"]) == (3, 2, 1, 1, 1)
    assert (summary["efficiency"], summary["rating"]) == (98.0, 4.9)
    summaries = client.get("/api/reports/employees", headers=admin).json()
    assert summaries[0] == summary
    assert summaries[1]["rating"] is None
    report = client.get(f"/api/reports/employees/{employee_id}", headers=admin).json()
    assert len(report["tasks"]) == 3
