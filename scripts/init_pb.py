#!/usr/bin/env python3
"""
初始化 PocketBase 集合（幂等，可重复执行）
依赖：Python 3.8+ 标准库即可，无需安装任何第三方包

用法：
  1. 先启动 PocketBase（docker compose up -d），并访问 http://<host>:8090/_/ 创建管理员账号
  2. 运行：
       PB_URL=http://127.0.0.1:8090 PB_EMAIL=admin@example.com PB_PASSWORD=yourpass python scripts/init_pb.py

会创建 / 更新：
  users(内置，开放注册) / children / lessons / records / rewards
"""
import json
import os
import sys
import urllib.error
import urllib.request

PB_URL = os.environ.get("PB_URL", "http://127.0.0.1:8090").rstrip("/")
PB_EMAIL = os.environ.get("PB_EMAIL", "")
PB_PASSWORD = os.environ.get("PB_PASSWORD", "")


def api(method, path, token=None, data=None):
    url = PB_URL + path
    body = json.dumps(data).encode("utf-8") if data is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = token
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {path} -> HTTP {e.code}: {raw}") from None


def main():
    if not PB_EMAIL or not PB_PASSWORD:
        print("请设置环境变量 PB_EMAIL / PB_PASSWORD（PocketBase 超级管理员账号）")
        sys.exit(1)

    print(f"[1/5] 登录超级管理员 {PB_URL} ...")
    auth = api(
        "POST",
        "/api/collections/_superusers/auth-with-password",
        data={"identity": PB_EMAIL, "password": PB_PASSWORD},
    )
    token = auth["token"]

    print("[2/5] 读取现有集合 ...")
    listed = api("GET", "/api/collections?perPage=200", token=token)
    existing = {c["name"]: c for c in listed.get("items", [])}

    # ---- users：开放注册，限制仅本人读写 ----
    if "users" in existing:
        users_id = existing["users"]["id"]
        api(
            "PATCH",
            f"/api/collections/{users_id}",
            token=token,
            data={
                "listRule": "id = @request.auth.id",
                "viewRule": "id = @request.auth.id",
                "createRule": "",
                "updateRule": "id = @request.auth.id",
                "deleteRule": "id = @request.auth.id",
            },
        )
        print("  users: 已更新规则（开放注册，仅本人读写）")
    else:
        raise RuntimeError("未找到内置 users 集合，请确认 PocketBase 版本 >= 0.23")

    # ---- 集合定义 ----
    def relation(name, collection_id, required=True, cascade=True):
        return {
            "name": name,
            "type": "relation",
            "required": required,
            "collectionId": collection_id,
            "maxSelect": 1,
            "cascadeDelete": cascade,
        }

    def text(name, required=False, max_len=100):
        return {"name": name, "type": "text", "required": required, "max": max_len}

    def number(name, required=False):
        return {"name": name, "type": "number", "required": required, "onlyInt": True}

    def json_field(name, max_size=1048576):
        return {"name": name, "type": "json", "required": False, "maxSize": max_size}

    def select(name, values, required=True):
        return {"name": name, "type": "select", "required": required, "maxSelect": 1, "values": values}

    children_def = {
        "name": "children",
        "type": "base",
        "fields": [
            relation("parent_id", users_id),
            text("name", False, 50),
            text("grade_term", False, 16),
            number("stars"),
            number("daily_limit_min"),
            json_field("state", 5242880),
        ],
        "listRule": "parent_id = @request.auth.id",
        "viewRule": "parent_id = @request.auth.id",
        "createRule": '@request.auth.id != "" && parent_id = @request.auth.id',
        "updateRule": "parent_id = @request.auth.id",
        "deleteRule": "parent_id = @request.auth.id",
    }

    lessons_def = {
        "name": "lessons",
        "type": "base",
        "fields": [
            text("grade_term", True, 16),
            select("subject", ["math", "chinese", "english"]),
            text("module", False, 50),
            text("unit", False, 100),
            json_field("content", 2097152),
            {
                "name": "audio_files",
                "type": "file",
                "required": False,
                "maxSelect": 10,
                "maxSize": 52428800,
                "mimeTypes": ["audio/mpeg"],
            },
        ],
        "listRule": "",
        "viewRule": "",
        "createRule": None,
        "updateRule": None,
        "deleteRule": None,
    }

    rewards_def = {
        "name": "rewards",
        "type": "base",
        "fields": [
            relation("parent_id", users_id),
            text("title", True, 100),
            number("cost", True),
            json_field("redeemed_history", 1048576),
        ],
        "listRule": "parent_id = @request.auth.id",
        "viewRule": "parent_id = @request.auth.id",
        "createRule": '@request.auth.id != "" && parent_id = @request.auth.id',
        "updateRule": "parent_id = @request.auth.id",
        "deleteRule": "parent_id = @request.auth.id",
    }

    created_or_skip = {}
    print("[3/5] 创建集合 children / lessons ...")
    for definition in (children_def, lessons_def):
        name = definition["name"]
        if name in existing:
            coll_id = existing[name]["id"]
            api(
                "PATCH",
                f"/api/collections/{coll_id}",
                token=token,
                data={
                    "listRule": definition["listRule"],
                    "viewRule": definition["viewRule"],
                    "createRule": definition["createRule"],
                    "updateRule": definition["updateRule"],
                    "deleteRule": definition["deleteRule"],
                },
            )
            print(f"  {name}: 已存在，规则已更新（字段结构未改动）")
        else:
            rec = api("POST", "/api/collections", token=token, data=definition)
            coll_id = rec["id"]
            print(f"  {name}: 已创建")
        created_or_skip[name] = coll_id

    print("[4/5] 创建集合 records / rewards ...")
    records_def = {
        "name": "records",
        "type": "base",
        "fields": [
            relation("child_id", created_or_skip["children"]),
            text("date", True, 10),
            select("subject", ["math", "chinese", "english"]),
            number("correct_count"),
            number("wrong_count"),
            json_field("mistakes", 1048576),
        ],
        "listRule": "child_id.parent_id = @request.auth.id",
        "viewRule": "child_id.parent_id = @request.auth.id",
        "createRule": '@request.auth.id != "" && child_id.parent_id = @request.auth.id',
        "updateRule": "child_id.parent_id = @request.auth.id",
        "deleteRule": "child_id.parent_id = @request.auth.id",
    }
    for definition in (records_def, rewards_def):
        name = definition["name"]
        if name in existing:
            coll_id = existing[name]["id"]
            api(
                "PATCH",
                f"/api/collections/{coll_id}",
                token=token,
                data={
                    "listRule": definition["listRule"],
                    "viewRule": definition["viewRule"],
                    "createRule": definition["createRule"],
                    "updateRule": definition["updateRule"],
                    "deleteRule": definition["deleteRule"],
                },
            )
            print(f"  {name}: 已存在，规则已更新（字段结构未改动）")
        else:
            api("POST", "/api/collections", token=token, data=definition)
            print(f"  {name}: 已创建")

    print("[5/5] 完成！集合列表：")
    listed = api("GET", "/api/collections?perPage=200", token=token)
    for c in listed.get("items", []):
        if c["name"] in ("users", "children", "lessons", "records", "rewards"):
            print(f"  - {c['name']} ({c['type']})")
    print("现在可在前端登录页展开「自建 PocketBase 服务器配置」填入域名，即可使用云端账号。")


if __name__ == "__main__":
    main()
