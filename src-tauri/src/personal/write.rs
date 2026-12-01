use super::{models::*, validation as valid, Failure};
use rusqlite::{params, Connection, Params};

fn identify(
    id: Option<String>,
    exists: impl FnOnce(&str) -> rusqlite::Result<bool>,
) -> Result<String, Failure> {
    if let Some(id) = id {
        valid::text(&id, "记录编号", 256)?;
        if !exists(&id)? {
            return Err(Failure::Missing);
        }
        return Ok(id);
    }
    Ok(uuid::Uuid::new_v4().to_string())
}

fn id_for(db: &Connection, id: Option<String>, sql: &str) -> Result<String, Failure> {
    identify(id, |id| db.query_row(sql, [id], |row| row.get(0)))
}

fn affected(db: &Connection, sql: &str, params: impl Params) -> Result<(), Failure> {
    if db.execute(sql, params)? == 1 {
        Ok(())
    } else {
        Err(Failure::Missing)
    }
}

fn delete(db: &Connection, sql: &str, id: String) -> Result<String, Failure> {
    affected(db, sql, [&id])?;
    Ok(id)
}

fn save_profile(
    db: &Connection,
    id: Option<String>,
    input: ProfileInput,
    now: &str,
) -> Result<String, Failure> {
    let name = valid::text(&input.display_name, "显示名称", 240)?;
    let bio = valid::optional(&input.bio, "个人简介", 40_000)?;
    if input.items.len() > 200 || input.removed_item_ids.len() > 200 {
        return Err(Failure::invalid("档案字段最多可保存 200 项。"));
    }
    if id.is_none()
        && db.query_row("SELECT EXISTS(SELECT 1 FROM profile)", [], |row| {
            row.get::<_, bool>(0)
        })?
    {
        return Err(Failure::invalid("个人档案已存在，请刷新后编辑。"));
    }
    let id = id_for(db, id, "SELECT EXISTS(SELECT 1 FROM profile WHERE id = ?1)")?;
    db.execute(
        "INSERT INTO profile (id, display_name, bio, updated_at) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(id) DO UPDATE SET display_name = excluded.display_name, bio = excluded.bio, updated_at = excluded.updated_at",
        params![id, name, bio, now],
    )?;
    for item_id in input.removed_item_ids {
        affected(
            db,
            "DELETE FROM profile_items WHERE id = ?1 AND profile_id = ?2",
            params![item_id, id],
        )?;
    }
    for item in input.items {
        let section = valid::text(&item.section, "字段分组", 100)?;
        let label = valid::text(&item.label, "字段名称", 240)?;
        let value = valid::text(&item.value, "字段内容", 24_000)?;
        valid::choice(
            &item.sensitivity,
            &["ordinary", "private", "high"],
            "无效的敏感级别。",
        )?;
        let item_id = identify(item.id, |item_id| {
            db.query_row(
                "SELECT EXISTS(SELECT 1 FROM profile_items WHERE id = ?1 AND profile_id = ?2)",
                params![item_id, id],
                |row| row.get(0),
            )
        })?;
        db.execute(
            "INSERT INTO profile_items (id, profile_id, section, label, value, sensitivity, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT(id) DO UPDATE SET
             section = excluded.section, label = excluded.label, value = excluded.value,
             sensitivity = excluded.sensitivity, updated_at = excluded.updated_at",
            params![item_id, id, section, label, value, item.sensitivity, now],
        )?;
    }
    Ok(id)
}

fn save_project(
    db: &Connection,
    id: Option<String>,
    input: ProjectInput,
    now: &str,
) -> Result<String, Failure> {
    let title = valid::text(&input.title, "项目名称", 320)?;
    let summary = valid::optional(&input.summary, "项目简介", 12_000)?;
    let local_path = valid::optional(&input.local_path, "本地目录", 4096)?;
    let external_url = valid::optional(&input.external_url, "外部链接", 4096)?;
    valid::choice(
        &input.category,
        &["research", "learning", "personal", "open_source", "other"],
        "无效的项目分类。",
    )?;
    valid::choice(
        &input.status,
        &["planned", "active", "paused", "completed", "archived"],
        "无效的项目状态。",
    )?;
    valid::day(input.started_on.as_deref())?;
    if input.body_markdown.len() > 2 * 1024 * 1024 || input.body_markdown.contains('\0') {
        return Err(Failure::invalid("项目正文须为文本，大小上限为 2 MiB。"));
    }
    if local_path.is_some_and(|path| !valid::project_path(path)) {
        return Err(Failure::invalid(
            "本地目录须为绝对路径，例如 D:\\Projects\\MyProject。",
        ));
    }
    if external_url.is_some_and(|url| !valid::project_url(url)) {
        return Err(Failure::invalid(
            "请输入有效且不含账号凭据的 HTTP 或 HTTPS 链接。",
        ));
    }
    let id = id_for(
        db,
        id,
        "SELECT EXISTS(SELECT 1 FROM projects WHERE id = ?1)",
    )?;
    db.execute(
        "INSERT INTO projects (id, title, category, status, summary, started_on, local_path, external_url, body_markdown, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) ON CONFLICT(id) DO UPDATE SET
         title = excluded.title, category = excluded.category, status = excluded.status, summary = excluded.summary,
         started_on = excluded.started_on, local_path = excluded.local_path, external_url = excluded.external_url,
         body_markdown = excluded.body_markdown, updated_at = excluded.updated_at",
        params![id, title, input.category, input.status, summary, input.started_on, local_path, external_url, input.body_markdown, now],
    )?;
    Ok(id)
}

fn save_log(
    db: &Connection,
    id: Option<String>,
    project: &str,
    input: LogInput,
    now: &str,
) -> Result<String, Failure> {
    valid::day(Some(&input.date))?;
    let kind = valid::text(&input.kind, "日志类型", 160)?;
    let content = valid::text(&input.content, "日志内容", 128_000)?;
    let id = identify(id, |id| {
        db.query_row(
            "SELECT EXISTS(SELECT 1 FROM project_logs WHERE id = ?1 AND project_id = ?2)",
            params![id, project],
            |row| row.get(0),
        )
    })?;
    db.execute(
        "INSERT INTO project_logs (id, project_id, date, kind, content, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(id) DO UPDATE SET date = excluded.date, kind = excluded.kind, content = excluded.content",
        params![id, project, input.date, kind, content, now],
    )?;
    Ok(id)
}

fn save_milestone(
    db: &Connection,
    id: Option<String>,
    project: &str,
    input: MilestoneInput,
) -> Result<String, Failure> {
    let title = valid::text(&input.title, "里程碑名称", 320)?;
    valid::choice(
        &input.status,
        &["pending", "completed"],
        "无效的里程碑状态。",
    )?;
    valid::day(input.due_on.as_deref())?;
    let id = identify(id, |id| {
        db.query_row(
            "SELECT EXISTS(SELECT 1 FROM milestones WHERE id = ?1 AND project_id = ?2)",
            params![id, project],
            |row| row.get(0),
        )
    })?;
    db.execute(
        "INSERT INTO milestones (id, project_id, title, status, due_on, completed_on)
         VALUES (?1, ?2, ?3, ?4, ?5, CASE WHEN ?4 = 'completed' THEN date('now', 'localtime') END)
         ON CONFLICT(id) DO UPDATE SET title = excluded.title, status = excluded.status, due_on = excluded.due_on,
         completed_on = CASE WHEN excluded.status = 'completed' THEN coalesce(milestones.completed_on, excluded.completed_on) END",
        params![id, project, title, input.status, input.due_on],
    )?;
    Ok(id)
}

fn save_event(
    db: &Connection,
    id: Option<String>,
    input: EventInput,
    now: &str,
) -> Result<String, Failure> {
    let title = valid::text(&input.title, "事件标题", 320)?;
    let description = valid::optional(&input.description, "事件描述", 128_000)?;
    valid::choice(
        &input.category,
        &[
            "education",
            "research",
            "travel",
            "career",
            "achievement",
            "personal",
            "other",
        ],
        "无效的事件分类。",
    )?;
    valid::choice(&input.status, &["occurred", "planned"], "无效的事件状态。")?;
    valid::range(
        &input.date_precision,
        input.date_start.as_deref(),
        input.date_end.as_deref(),
    )?;
    if input.project_ids.len() > 200 || input.place_ids.len() > 200 {
        return Err(Failure::invalid("每种关联最多可选择 200 条记录。"));
    }
    let id = id_for(
        db,
        id,
        "SELECT EXISTS(SELECT 1 FROM timeline_events WHERE id = ?1)",
    )?;
    db.execute(
        "INSERT INTO timeline_events (id, title, category, date_start, date_end, date_precision, status, description, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9) ON CONFLICT(id) DO UPDATE SET
         title = excluded.title, category = excluded.category, date_start = excluded.date_start, date_end = excluded.date_end,
         date_precision = excluded.date_precision, status = excluded.status, description = excluded.description, updated_at = excluded.updated_at",
        params![id, title, input.category, input.date_start, input.date_end, input.date_precision, input.status, description, now],
    )?;
    db.execute("DELETE FROM event_projects WHERE event_id = ?1", [&id])?;
    db.execute("DELETE FROM event_places WHERE event_id = ?1", [&id])?;
    for project in input.project_ids {
        db.execute(
            "INSERT INTO event_projects VALUES (?1, ?2) ON CONFLICT DO NOTHING",
            params![id, project],
        )?;
    }
    for place in input.place_ids {
        db.execute(
            "INSERT INTO event_places VALUES (?1, ?2) ON CONFLICT DO NOTHING",
            params![id, place],
        )?;
    }
    Ok(id)
}

fn save_place(
    db: &Connection,
    id: Option<String>,
    input: PlaceInput,
    now: &str,
) -> Result<String, Failure> {
    let city = valid::text(&input.city, "城市名称", 240)?;
    let country = valid::text(&input.country_name, "国家或地区名称", 240)?;
    let code = input.country_code.trim().to_ascii_uppercase();
    if code.len() != 2 || !code.bytes().all(|byte| byte.is_ascii_uppercase()) {
        return Err(Failure::invalid("国家或地区代码须为两个英文字母。"));
    }
    if !(-90.0..=90.0).contains(&input.latitude) || !(-180.0..=180.0).contains(&input.longitude) {
        return Err(Failure::invalid(
            "纬度须在 −90 至 90 之间，经度须在 −180 至 180 之间。",
        ));
    }
    let id = id_for(db, id, "SELECT EXISTS(SELECT 1 FROM places WHERE id = ?1)")?;
    let duplicate = db.query_row(
        "SELECT EXISTS(SELECT 1 FROM places WHERE id != ?1 AND country_code = ?2 AND city = ?3 COLLATE NOCASE
         AND abs(latitude - ?4) < 0.08 AND min(abs(longitude - ?5), 360 - abs(longitude - ?5)) < 0.08)",
        params![id, code, city, input.latitude, input.longitude], |row| row.get::<_, bool>(0),
    )?;
    if duplicate {
        return Err(Failure::invalid(
            "已保存这个城市。请打开现有城市新增到访记录。",
        ));
    }
    db.execute(
        "INSERT INTO places (id, city, country_code, country_name, latitude, longitude, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT(id) DO UPDATE SET
         city = excluded.city, country_code = excluded.country_code, country_name = excluded.country_name,
         latitude = excluded.latitude, longitude = excluded.longitude, updated_at = excluded.updated_at",
        params![id, city, code, country, input.latitude, input.longitude, now],
    )?;
    Ok(id)
}

fn save_visit(
    db: &Connection,
    id: Option<String>,
    place: &str,
    input: VisitInput,
) -> Result<String, Failure> {
    valid::choice(
        &input.status,
        &["visited", "planned", "remote"],
        "无效的到访状态。",
    )?;
    valid::range(
        &input.date_precision,
        input.date_start.as_deref(),
        input.date_end.as_deref(),
    )?;
    let purpose = valid::optional(&input.purpose, "到访目的", 1000)?;
    let notes = valid::optional(&input.notes, "到访备注", 24_000)?;
    let id = identify(id, |id| {
        db.query_row(
            "SELECT EXISTS(SELECT 1 FROM visits WHERE id = ?1 AND place_id = ?2)",
            params![id, place],
            |row| row.get(0),
        )
    })?;
    db.execute(
        "INSERT INTO visits (id, place_id, date_start, date_end, date_precision, status, purpose, notes, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT(id) DO UPDATE SET
         date_start = excluded.date_start, date_end = excluded.date_end, date_precision = excluded.date_precision,
         status = excluded.status, purpose = excluded.purpose, notes = excluded.notes, updated_at = excluded.updated_at",
        params![id, place, input.date_start, input.date_end, input.date_precision, input.status, purpose, notes, crate::assets::now()],
    )?;
    Ok(id)
}

pub fn apply(db: &Connection, change: Change) -> Result<String, Failure> {
    let now: String = db.query_row("SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now')", [], |row| {
        row.get(0)
    })?;
    match change {
        Change::SaveProfile { id, input } => save_profile(db, id, input, &now),
        Change::DeleteProfile { id } => delete(db, "DELETE FROM profile WHERE id = ?1", id),
        Change::SaveProject { id, input } => save_project(db, id, input, &now),
        Change::ArchiveProject { id } => {
            affected(
                db,
                "UPDATE projects SET status = 'archived', updated_at = ?2 WHERE id = ?1",
                params![id, now],
            )?;
            Ok(id)
        }
        Change::DeleteProject { id } => {
            db.execute("DELETE FROM event_projects WHERE project_id = ?1", [&id])?;
            delete(db, "DELETE FROM projects WHERE id = ?1", id)
        }
        Change::SaveLog {
            id,
            project_id,
            input,
        } => save_log(db, id, &project_id, input, &now),
        Change::DeleteLog { id, project_id } => {
            affected(
                db,
                "DELETE FROM project_logs WHERE id = ?1 AND project_id = ?2",
                params![id, project_id],
            )?;
            Ok(id)
        }
        Change::SaveMilestone {
            id,
            project_id,
            input,
        } => save_milestone(db, id, &project_id, input),
        Change::DeleteMilestone { id, project_id } => {
            affected(
                db,
                "DELETE FROM milestones WHERE id = ?1 AND project_id = ?2",
                params![id, project_id],
            )?;
            Ok(id)
        }
        Change::SaveEvent { id, input } => save_event(db, id, input, &now),
        Change::DeleteEvent { id } => delete(db, "DELETE FROM timeline_events WHERE id = ?1", id),
        Change::SavePlace { id, input } => save_place(db, id, input, &now),
        Change::DeletePlace { id } => {
            db.execute("DELETE FROM event_places WHERE place_id = ?1", [&id])?;
            db.execute("DELETE FROM visits WHERE place_id = ?1", [&id])?;
            delete(db, "DELETE FROM places WHERE id = ?1", id)
        }
        Change::SaveVisit {
            id,
            place_id,
            input,
        } => save_visit(db, id, &place_id, input),
        Change::DeleteVisit { id, place_id } => {
            affected(
                db,
                "DELETE FROM visits WHERE id = ?1 AND place_id = ?2",
                params![id, place_id],
            )?;
            Ok(id)
        }
    }
}
