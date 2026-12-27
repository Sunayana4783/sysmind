"""
Group Quiz Routes (Python AI Backend)
======================================
POST /api/groups/cron-activate   — called by GitHub Actions cron
     Finds groups transitioning lobby→active, triggers question pre-generation
     via the Node.js backend's internal endpoint (or directly in Python if needed).

This endpoint acts as a scheduler backup — the Node.js route already handles
generation lazily on first access, so this cron is a belt-and-suspenders guarantee
that all groups have questions ready BEFORE their quiz starts.

Secured by X-Cron-Secret header (same secret as weekly quiz cron).
"""
from __future__ import annotations
import os
import asyncio
from datetime import datetime, timezone
from fastapi import APIRouter, Request, HTTPException
import httpx
from motor.motor_asyncio import AsyncIOMotorClient

router = APIRouter(prefix="/api/groups", tags=["groups"])

MONGO_URI     = os.getenv("MONGO_URI", "")
CRON_SECRET   = os.getenv("CRON_SECRET", "")
NODE_API_URL  = os.getenv("NODE_BACKEND_URL", "https://sysmind-backend.onrender.com")
NODE_API_KEY  = os.getenv("NODE_INTERNAL_KEY", "")  # optional internal key

def _get_db():
    client = AsyncIOMotorClient(MONGO_URI)
    return client["authlogin"]


@router.post("/cron-activate")
async def cron_activate(request: Request):
    """
    Called once daily (or more frequently during testing).
    1. Finds all groups in 'lobby' status where lobbyEndsAt <= now
    2. For each such group, calls the Node.js backend to trigger generation
       (Node.js generateAllDays runs from the question bank — no AI call needed)
    3. Returns a summary of groups activated.
    """
    # Verify cron secret
    secret = request.headers.get("X-Cron-Secret", "")
    if CRON_SECRET and secret != CRON_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized")

    db = _get_db()
    now = datetime.now(timezone.utc)

    # Find groups that should transition lobby → active
    groups_col = db["groups"]
    due_groups = await groups_col.find({
        "status": "lobby",
        "lobbyEndsAt": { "$lte": now },
    }).to_list(length=100)

    activated = []
    errors = []

    async with httpx.AsyncClient(timeout=30.0) as client:
        for g in due_groups:
            group_id = str(g["_id"])
            try:
                # Call Node.js health/trigger endpoint — the Node.js GET /api/groups/:id
                # route already calls syncGroupStatus which triggers generateAllDays.
                # We just need to wake it up with a lightweight call.
                # Using the internal trigger endpoint we'll add to Node.js:
                resp = await client.post(
                    f"{NODE_API_URL}/api/groups/{group_id}/internal-activate",
                    headers={
                        "X-Internal-Key": NODE_API_KEY,
                        "Content-Type":   "application/json",
                    },
                    json={}
                )
                if resp.status_code in (200, 201):
                    activated.append(group_id)
                else:
                    errors.append({ "group": group_id, "status": resp.status_code, "body": resp.text[:200] })
            except Exception as e:
                errors.append({ "group": group_id, "error": str(e) })

    # Also find active groups that should be marked completed
    await groups_col.update_many(
        { "status": "active", "quizEndsAt": { "$lte": now } },
        { "$set": { "status": "completed" } }
    )

    return {
        "ran_at":   now.isoformat(),
        "activated": len(activated),
        "errors":   len(errors),
        "detail":   { "activated": activated, "errors": errors },
    }


@router.head("/ping")
@router.get("/ping")
async def ping():
    return {"status": "ok", "service": "group-quiz-cron"}
